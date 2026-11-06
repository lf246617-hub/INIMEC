// Ejecutar con Electron; prueba aislada del almacén nativo en Windows.
const { app, safeStorage } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createVault } = require('../../src/auth/vault');
const { createSessionClient } = require('../../src/auth/session-client');
const directory = process.env.INIMEC_SMOKE_DIR;
if (!directory) throw new Error('Falta directorio aislado de prueba.');
app.setPath('userData', directory);
app
  .whenReady()
  .then(async () => {
    const vault = createVault(safeStorage, directory);
    const backend = {
      call: async (method, args, token) => {
        if (method === 'login')
          return { token: 'a'.repeat(64), user: { id: 1 }, expiresAt: 12345 };
        if (method === 'restore') {
          assert.equal(token, 'a'.repeat(64));
          return { token: 'b'.repeat(64), user: { id: 1 }, expiresAt: 12345 };
        }
        if (method === 'logout') return;
        throw new Error('Operación inesperada');
      }
    };
    const client = createSessionClient(backend, vault);
    if (process.env.INIMEC_SMOKE_PHASE === 'write') {
      await client.restore();
      const result = await client.login({});
      assert.equal(
        result.persistent,
        true,
        'Se necesita almacén seguro del SO'
      );
      const content = await fs.readFile(path.join(directory, 'session.enc'));
      assert(!content.includes(Buffer.from('a'.repeat(64))));
    } else {
      const result = await client.restore();
      assert.equal(result.user.id, 1);
      assert.equal(result.expiresAt, 12345);
      assert(!result.token);
      await client.logout();
      assert(!(await vault.read()).token);
    }
    await fs.writeFile(
      path.join(directory, process.env.INIMEC_SMOKE_PHASE + '.ok'),
      'OK'
    );
    app.quit();
  })
  .catch(error => {
    console.error(error.message);
    app.exit(1);
  });
