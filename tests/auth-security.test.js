const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { hashPassword, verifyPassword } = require('../src/auth/passwords');
const { createBackend, operations } = require('../src/services/backend');
const { createVault } = require('../src/auth/vault');
const { createSessionClient } = require('../src/auth/session-client');
const { createSecureIpc } = require('../src/ipc/security');
const { createRemoteBackend } = require('../src/services/remote-backend');

test('Argon2id usa sal aleatoria, parámetros mínimos y nunca acepta contraseñas antiguas sin hash', async () => {
  const password = 'Prueba-12345';
  const a = await hashPassword(password),
    b = await hashPassword(password);
  assert.match(a, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  assert.notEqual(a, b);
  assert(await verifyPassword(password, a));
  assert.equal(await verifyPassword('equivocada', a), false);
  assert.equal(await verifyPassword(password, password), false);
  await assert.rejects(hashPassword('corta'), /8 y 12/);
  await assert.rejects(hashPassword('a'.repeat(13)), /8 y 12/);
  assert(
    await verifyPassword('a'.repeat(8), await hashPassword('a'.repeat(8)))
  );
  assert(
    await verifyPassword('a'.repeat(12), await hashPassword('a'.repeat(12)))
  );
});
test('Todas las operaciones de datos pasan por autorización; no existe bootstrap público', async () => {
  let allowed = false;
  const checked = [];
  const executed = [];
  const auth = {
    validate: async (token, options) => {
      checked.push(options?.permission);
      if (!allowed) throw new Error('AUTH_REQUIRED');
      return { user: { id_usuario: 1, id_personal: 1, rol: 'ADMIN' } };
    }
  };
  const db = Object.fromEntries(
    Object.keys(operations).map(method => [
      method,
      async () => { executed.push(method); return method === 'getReport' ? {report: {id_reporte: 1, autor_usuario_id: 1}} : {}; }
    ])
  );
  db.getDeletedReport = db.getReport;
  const backend = createBackend(auth, db);
  for (const method of Object.keys(operations))
    await assert.rejects(backend.call(method, []), /AUTH_REQUIRED/);
  assert.equal(executed.length, 0);
  allowed = true;
  for (const method of Object.keys(operations))
    await backend.call(method, ['deleteReport','restoreReport'].includes(method) ? [1] : [{reportId:1}], 'token');
  assert.deepEqual(new Set(executed), new Set(Object.keys(operations)));
  await assert.rejects(backend.call('bootstrap', []), /FORBIDDEN/);
  await assert.rejects(backend.call('__proto__', []), /FORBIDDEN/);
  assert(
    checked.includes('admin') &&
      checked.includes('write') &&
      checked.includes('read')
  );
});
test('IPC rechaza otra ventana, subframe u origen; exportar también verifica sesión', async () => {
  const handlers = new Map();
  let auth = false,
    called = false;
  const frame = {
    url: pathToFileURL(
      path.resolve(__dirname, '../src/render/views/index.html')
    ).href,
    parent: null
  };
  const contents = {
    mainFrame: frame,
    isDestroyed: () => false,
    send: () => {}
  };
  const ipc = createSecureIpc(
    { handle: (name, fn) => handlers.set(name, fn) },
    () => contents,
    async () => {
      if (!auth) throw new Error('AUTH_REQUIRED');
    }
  );
  ipc.handle('report:export', async () => {
    called = true;
  });
  const handler = handlers.get('report:export');
  await assert.rejects(
    handler({ sender: contents, senderFrame: frame }),
    /AUTH_REQUIRED/
  );
  assert.equal(called, false);
  auth = true;
  await assert.rejects(
    handler({ sender: { ...contents }, senderFrame: frame }),
    /Origen/
  );
  await assert.rejects(
    handler({ sender: contents, senderFrame: { ...frame, parent: frame } }),
    /Origen/
  );
  await handler({ sender: contents, senderFrame: frame });
  assert.equal(called, true);
});
test('Bóveda usa cifrado del SO; no persiste si solo hay almacenamiento plaintext', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'inimec-vault-'));
  try {
    const calls = [];
    const secure = {
      isEncryptionAvailable: () => true,
      getSelectedStorageBackend: () => 'dpapi',
      encryptString: s => {
        calls.push(s);
        return Buffer.from('OS-ciphertext');
      },
      decryptString: () => calls.at(-1)
    };
    const vault = createVault(secure, directory);
    await vault.write({ token: 'secreto' });
    assert.equal((await vault.read()).token, 'secreto');
    assert(
      !(
        await fs.readFile(path.join(directory, 'session.enc'), 'utf8')
      ).includes('secreto')
    );
    secure.getSelectedStorageBackend = () => 'basic_text';
    assert.equal(await vault.write({ token: 'no-guardar' }), false);
    await assert.rejects(
      fs.readFile(path.join(directory, 'session.enc')),
      /ENOENT/
    );
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
test('Reapertura rota token sin exponerlo al renderer; logout sin servidor no restaura la sesión', async () => {
  let stored = {};
  let offline = false;
  const revoked = [];
  const vault = {
    read: async () => structuredClone(stored),
    write: async value => {
      stored = structuredClone(value);
      return true;
    }
  };
  const backend = {
    call: async (method, args, token) => {
      if (offline) throw new Error('AUTH_UNAVAILABLE');
      if (method === 'logout') {
        revoked.push(token);
        return;
      }
      if (method === 'login')
        return { token: 'a'.repeat(64), user: { id: 1 }, expiresAt: 100 };
      if (method === 'restore') {
        assert.equal(token, 'a'.repeat(64));
        return { token: 'b'.repeat(64), user: { id: 1 }, expiresAt: 100 };
      }
    }
  };
  const first = createSessionClient(backend, vault);
  await first.restore();
  const response = await first.login({});
  assert(!response.token);
  assert.equal(stored.token, 'a'.repeat(64));
  const second = createSessionClient(backend, vault);
  const restored = await second.restore();
  assert.equal(restored.expiresAt, 100);
  assert(!restored.token);
  assert.equal(stored.token, 'b'.repeat(64));
  offline = true;
  await second.logout();
  assert(!stored.token);
  assert.deepEqual(stored.pending, ['b'.repeat(64)]);
  offline = false;
  const third = createSessionClient(backend, vault);
  assert.equal((await third.restore()).user, null);
  assert.deepEqual(revoked, ['b'.repeat(64)]);
});
test('Un equipo distinto no hereda sesión y la API requiere HTTPS sin fallback a DB', async () => {
  const client = createSessionClient(
    {
      call: async () => {
        throw new Error('No debe contactar sin sesión');
      }
    },
    { read: async () => ({}), write: async () => true }
  );
  assert.equal((await client.restore()).user, null);
  assert.throws(() => createRemoteBackend('http://nas.local'), /HTTPS/);
  const remote = createRemoteBackend('https://nas.example', async () => {
    throw new TypeError('offline');
  });
  await assert.rejects(
    remote.call('listReports', [], 'a'.repeat(64)),
    /AUTH_UNAVAILABLE/
  );
});

test('API HTTP sin autenticación no ejecuta operaciones y devuelve errores sin SQL', async () => {
  const { createApiServer } = require('../src/server/api');
  const auth = {
    validate: async () => {
      throw new Error('AUTH_REQUIRED: Inicia sesión.');
    }
  };
  let called = false;
  const server = createApiServer(
    createBackend(auth, {
      saveReport: async () => {
        called = true;
      }
    })
  );
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/rpc`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          method: 'saveReport',
          args: [{ role: 'ADMIN' }]
        })
      }
    );
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /AUTH_REQUIRED/);
    assert.equal(called, false);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test('Recursos PNG/ICO tienen tamaños válidos y Builder excluye credenciales', async () => {
  const sharp = require('sharp');
  const root = path.resolve(__dirname, '..');
  const metadata = await sharp(
    path.join(root, 'assets/branding/icon.png')
  ).metadata();
  assert.equal(metadata.width, 256);
  assert.equal(metadata.height, 256);
  const ico = await fs.readFile(path.join(root, 'assets/branding/icon.ico'));
  assert.equal(ico.readUInt16LE(2), 1);
  assert(ico.readUInt16LE(4) >= 1);
  const config = await fs.readFile(
    path.join(root, 'electron-builder.yml'),
    'utf8'
  );
  assert.match(config, /!\*\*\/\.env/);
  assert.match(config, /installerIcon: assets\/branding\/icon.ico/);
  assert.match(config, /createDesktopShortcut: true/);
});

test('El prompt de CMD oculta la contraseña durante captura y confirma sin eco', async () => {
  const { PassThrough, Writable } = require('node:stream');
  const { ask } = require('../scripts/crear-admin');
  const input = new PassThrough();
  input.isTTY = true;
  input.setRawMode = () => {};
  let output = '';
  const sink = new Writable({
    write(chunk, _encoding, done) {
      output += chunk;
      done();
    }
  });
  const answer = ask('Contraseña: ', { secret: true, input, output: sink });
  input.write('Prueba-oculta-123\r');
  assert.equal(await answer, 'Prueba-oculta-123');
  assert(!output.includes('Prueba-oculta-123'));
  assert.match(output, /Contraseña:/);
  input.destroy();
});

test('SMTP prepara usuario y código, exige TLS y no incluye la contraseña personal', async () => {
  const { createMailer } = require('../src/auth/mailer');
  const nodemailer = require('nodemailer');
  let config, message;
  const mailer = createMailer(
    {
      INIMEC_SMTP_HOST: 'smtp.gmail.com',
      INIMEC_SMTP_PORT: '587',
      INIMEC_SMTP_USER: 'emisor@example.test',
      INIMEC_SMTP_PASSWORD: 'secreto-solo-de-prueba',
      INIMEC_SMTP_FROM: 'INIMEC <emisor@example.test>'
    },
    options => {
      config = options;
      const json = nodemailer.createTransport({ jsonTransport: true });
      return {
        close: () => json.close(),
        sendMail: async mail => {
          message = JSON.parse((await json.sendMail(mail)).message);
          return { accepted: ['destino@example.test'], rejected: [] };
        }
      };
    }
  );
  await mailer.sendInvitation({
    email: 'destino@example.test',
    username: 'nuevo.usuario',
    code: 'ABCD-1234-5678-9012'
  });
  assert.equal(config.requireTLS, true);
  assert.equal(config.tls.rejectUnauthorized, true);
  assert.match(message.text, /Usuario: nuevo.usuario/);
  assert.match(message.text, /Código: ABCD-1234-5678-9012/);
  assert.match(message.text, /24 horas/);
  assert(!JSON.stringify(message).includes('secreto-solo-de-prueba'));
  assert.equal(message.to[0].address, 'destino@example.test');
  assert.throws(() => createMailer({}).assertConfigured(), /Configura/);
  const failure = createMailer(
    {
      INIMEC_SMTP_HOST: 'smtp.gmail.com',
      INIMEC_SMTP_USER: 'test',
      INIMEC_SMTP_PASSWORD: 'test',
      INIMEC_SMTP_FROM: 'test@example.test'
    },
    () => ({
      sendMail: async () => {
        throw new Error('sensitive SMTP details');
      },
      close() {}
    })
  );
  await assert.rejects(
    failure.sendInvitation({
      email: 'test@example.test',
      username: 'test',
      code: 'test'
    }),
    error =>
      /No se pudo enviar/.test(error.message) &&
      !error.message.includes('sensitive')
  );
});

test('Una contraseña anterior de más de 12 caracteres sigue validándose sin truncarse', async () => {
  const { argon2id } = require('hash-wasm');
  const old = 'Anterior-mas-de-doce';
  const hash = await argon2id({
    password: old,
    salt: Buffer.alloc(16, 1),
    parallelism: 1,
    iterations: 2,
    memorySize: 19456,
    hashLength: 32,
    outputType: 'encoded'
  });
  assert(await verifyPassword(old, hash));
  assert.equal(await verifyPassword(old.slice(0, 12), hash), false);
  await assert.rejects(hashPassword(old), /8 y 12/);
});
