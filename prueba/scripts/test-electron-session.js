const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const directory = fs.mkdtempSync(
  path.join(os.tmpdir(), 'inimec-electron-session-')
);
try {
  for (const phase of ['write', 'read']) {
    const result = spawnSync(
      require('electron'),
      [path.resolve(__dirname, '../tests/electron/session-smoke.js')],
      {
        env: {
          ...process.env,
          INIMEC_SMOKE_DIR: directory,
          INIMEC_SMOKE_PHASE: phase
        },
        stdio: 'inherit',
        timeout: 30000
      }
    );
    if (
      result.status !== 0 ||
      !fs.existsSync(path.join(directory, phase + '.ok'))
    )
      throw new Error(
        'No se completó la prueba nativa de sesión: ' +
          (result.error?.message || result.signal || result.status)
      );
  }
  console.log(
    'Sesión restaurada tras reiniciar Electron con el almacén nativo.'
  );
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}
