// Solo bases de ensayo explícitas. Nunca apunta automáticamente a reportes_b31_3.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');
const { randomUUID } = require('node:crypto');
const { createAuthRepository } = require('../../src/auth/repository');
const { createAuthService } = require('../../src/auth/service');
const { createBackend } = require('../../src/services/backend');
const { run } = require('../../scripts/crear-admin');
let pool, auth, backend, admin;
const password = 'Admin-prueba-segura-123';
const workerPassword = 'Temporal-trabajador-123';
const enabled = Boolean(process.env.INIMEC_TEST_DB_PORT);
before(async () => {
  if (!enabled) return;
  const name = 'inimec_auth_test_' + randomUUID().replaceAll('-', '');
  const root = await mysql.createConnection({
    host: '127.0.0.1',
    port: Number(process.env.INIMEC_TEST_DB_PORT),
    user: process.env.INIMEC_TEST_DB_USER || 'root',
    password: process.env.INIMEC_TEST_DB_PASSWORD || '',
    multipleStatements: true
  });
  try {
    await root.query(
      'CREATE DATABASE `' +
        name +
        '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
    );
    await root.query('USE `' + name + '`');
    // Las tablas originales demuestran migración aditiva sobre datos existentes.
    const schema = await fs.readFile(
      path.join(__dirname, '../../database/instalacion_v1_7_0.sql'),
      'utf8'
    );
    await root.query(
      schema
        .replace(/CREATE DATABASE reportes_b31_3[^;]*;/, '')
        .replaceAll('USE reportes_b31_3;', '')
    );
    await root.query(
      "INSERT INTO reportes(numero_reporte,cliente) VALUES ('CONSERVAR-1','Cliente existente')"
    );
    await root.query(
      await fs.readFile(
        path.join(
          __dirname,
          '../../database/migracion_v1_8_0_autenticacion.sql'
        ),
        'utf8'
      )
    );
    assert.equal(
      (
        await root.query(
          'SELECT cliente FROM reportes WHERE numero_reporte=?',
          ['CONSERVAR-1']
        )
      )[0][0].cliente,
      'Cliente existente'
    );
    pool = mysql.createPool({
      host: '127.0.0.1',
      port: Number(process.env.INIMEC_TEST_DB_PORT),
      user: process.env.INIMEC_TEST_DB_USER || 'root',
      password: process.env.INIMEC_TEST_DB_PASSWORD || '',
      database: name,
      connectionLimit: 5
    });
    auth = createAuthService(createAuthRepository(pool));
    backend = createBackend(auth, {
      listReports: async () => ['reporte'],
      saveReport: async () => ({ saved: true })
    });
  } finally {
    await root.end();
  }
});
after(async () => {
  await pool?.end();
});
test(
  'MariaDB real: CMD, bootstrap único, credenciales Argon2id, sesiones, revocación y roles',
  { skip: !enabled },
  async () => {
    const answers = [
      'Administrador de prueba',
      'administrador',
      'admin@example.test',
      password,
      password
    ];
    await run({
      prompt: async () => answers.shift(),
      bootstrap: data => auth.bootstrap(data)
    });
    await assert.rejects(
      auth.bootstrap({
        name: 'Segundo',
        username: 'segundo',
        email: 'segundo@example.test',
        password
      }),
      /inicialización ya/
    );
    const hash = (
      await pool.query(
        "SELECT hash_contrasena FROM usuarios WHERE nombre_usuario='administrador'"
      )
    )[0][0].hash_contrasena;
    assert.match(hash, /^\$argon2id\$/);
    assert(!hash.includes(password));
    await assert.rejects(
      auth.login({
        username: 'administrador',
        password: 'incorrecta',
        device: 'PC-A'
      }),
      /LOGIN_FAILED/
    );
    admin = await auth.login({
      username: 'administrador',
      password,
      device: 'PC-A'
    });
    const other = await auth.login({
      username: 'administrador',
      password,
      device: 'PC-B'
    });
    assert.notEqual(admin.token, other.token);
    assert.equal((await auth.listSessions(admin.token)).length, 2);
    const reopened = await auth.restore(admin.token);
    assert.notEqual(reopened.token, admin.token);
    assert.equal(reopened.expiresAt, admin.expiresAt);
    await assert.rejects(auth.status(admin.token), /AUTH_EXPIRED/);
    admin = reopened;
    const otherSession = (await auth.listSessions(admin.token)).find(
      s => s.dispositivo === 'PC-B'
    );
    await auth.revokeSession(admin.token, { id: otherSession.id });
    await assert.rejects(auth.status(other.token), /AUTH_EXPIRED/);
    const worker = await auth.saveUser(admin.token, {
      name: 'Trabajador',
      username: 'trabajador',
      email: 'worker@example.test',
      password: workerPassword,
      role: 'CAPTURISTA',
      active: true
    });
    const first = await auth.login({
      username: 'trabajador',
      password: workerPassword,
      device: 'PC-C'
    });
    assert(first.user.mustChangePassword);
    await assert.rejects(
      backend.call('listReports', [], first.token),
      /PASSWORD_CHANGE_REQUIRED/
    );
    await auth.changePassword(first.token, {
      currentPassword: workerPassword,
      password: 'Definitiva-trabajador-123'
    });
    await assert.rejects(auth.status(first.token), /AUTH_EXPIRED/);
    const session = await auth.login({
      username: 'trabajador',
      password: 'Definitiva-trabajador-123',
      device: 'PC-C'
    });
    assert.deepEqual(await backend.call('saveReport', [{}], session.token), {
      saved: true
    });
    await assert.rejects(auth.listUsers(session.token), /FORBIDDEN/);
    await auth.saveUser(admin.token, {
      id: worker.id,
      name: 'Trabajador',
      username: 'trabajador',
      email: 'worker@example.test',
      role: 'LECTURA',
      active: true
    });
    assert.deepEqual(await backend.call('listReports', [], session.token), [
      'reporte'
    ]);
    await assert.rejects(
      backend.call('saveReport', [{ role: 'ADMIN' }], session.token),
      /FORBIDDEN/
    );
    await assert.rejects(
      backend.call('authorizeExport', [], session.token),
      /FORBIDDEN/
    );
    await auth.saveUser(admin.token, {
      id: worker.id,
      name: 'Trabajador',
      username: 'trabajador',
      email: 'worker@example.test',
      role: 'LECTURA',
      active: false
    });
    await assert.rejects(
      auth.status(session.token),
      /AUTH_EXPIRED|AUTH_REVOKED/
    );
    await assert.rejects(
      auth.login({
        username: 'trabajador',
        password: 'Definitiva-trabajador-123',
        device: 'PC-C'
      }),
      /LOGIN_FAILED/
    );
    await auth.saveUser(admin.token, {
      id: worker.id,
      name: 'Trabajador',
      username: 'trabajador',
      email: 'worker@example.test',
      role: 'CAPTURISTA',
      active: true
    });
    await auth.resetPassword(admin.token, {
      id: worker.id,
      password: workerPassword
    });
    assert(
      (
        await auth.login({
          username: 'trabajador',
          password: workerPassword,
          device: 'PC-C'
        })
      ).user.mustChangePassword
    );
    await assert.rejects(
      auth.saveUser(admin.token, {
        id: admin.user.id,
        name: 'Admin',
        username: 'administrador',
        email: 'admin@example.test',
        role: 'LECTURA',
        active: true
      }),
      /administrador activo/
    );
    await auth.logout(admin.token);
    await assert.rejects(auth.status(admin.token), /AUTH_EXPIRED/);
    assert(
      (await pool.query('SELECT COUNT(*) AS total FROM auth_accesos'))[0][0]
        .total >= 8
    );
    assert.equal(
      (
        await pool.query(
          "SELECT cliente FROM reportes WHERE numero_reporte='CONSERVAR-1'"
        )
      )[0][0].cliente,
      'Cliente existente'
    );
  }
);
test(
  'MariaDB real: estado/polling no renuevan inactividad ni duración máxima',
  { skip: !enabled },
  async () => {
    const session = await auth.login({
      username: 'administrador',
      password,
      device: 'PC-TIME'
    });
    const digest = require('node:crypto')
      .createHash('sha256')
      .update(session.token)
      .digest('hex');
    const before = (
      await pool.query('SELECT * FROM auth_sesiones WHERE token_hash=?', [
        digest
      ])
    )[0][0];
    await auth.status(session.token);
    await auth.status(session.token);
    const after = (
      await pool.query('SELECT * FROM auth_sesiones WHERE token_hash=?', [
        digest
      ])
    )[0][0];
    assert.equal(Number(after.actividad_ms), Number(before.actividad_ms));
    await pool.query(
      'UPDATE auth_sesiones SET actividad_ms=actividad_ms-1800001 WHERE token_hash=?',
      [digest]
    );
    await assert.rejects(auth.activity(session.token), /AUTH_EXPIRED/);
    const active = await auth.login({
      username: 'administrador',
      password,
      device: 'PC-MAX'
    });
    const hash = require('node:crypto')
      .createHash('sha256')
      .update(active.token)
      .digest('hex');
    await auth.activity(active.token);
    await pool.query(
      'UPDATE auth_sesiones SET expira_ms=0 WHERE token_hash=?',
      [hash]
    );
    await assert.rejects(auth.status(active.token), /AUTH_EXPIRED/);
    await assert.rejects(auth.restore(active.token), /AUTH_EXPIRED/);
  }
);
test(
  'MariaDB real: cambiar contraseña revoca todas las computadoras y bloqueo de intentos',
  { skip: !enabled },
  async () => {
    const first = await auth.login({
      username: 'administrador',
      password,
      device: 'PC-1'
    });
    const second = await auth.login({
      username: 'administrador',
      password,
      device: 'PC-2'
    });
    await auth.changePassword(first.token, {
      currentPassword: password,
      password: 'Nueva-admin-segura-456'
    });
    await assert.rejects(auth.status(first.token), /AUTH_EXPIRED/);
    await assert.rejects(auth.status(second.token), /AUTH_EXPIRED/);
    for (let n = 0; n < 5; n++)
      await assert.rejects(
        auth.login({
          username: 'administrador',
          password: 'erronea',
          device: 'PC-1'
        }),
        /LOGIN_FAILED/
      );
    await assert.rejects(
      auth.login({
        username: 'administrador',
        password: 'Nueva-admin-segura-456',
        device: 'PC-1'
      }),
      /Espera/
    );
  }
);
