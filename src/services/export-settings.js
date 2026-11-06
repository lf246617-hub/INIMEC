const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

function createExportSettings(directory) {
  const file = path.join(directory, 'export-settings.json');
  return {
    async getFolder() {
      try {
        const { folder } = JSON.parse(await fs.readFile(file, 'utf8'));
        if (typeof folder !== 'string' || (folder && !path.isAbsolute(folder)))
          throw new Error('La carpeta de Excel guardada no es válida. Selecciónala en Configuración.');
        return folder;
      } catch (error) {
        if (error.code === 'ENOENT') return '';
        throw error;
      }
    },
    async setFolder(folder) {
      if (typeof folder !== 'string' || (folder && !path.isAbsolute(folder)))
        throw new Error('Selecciona una carpeta absoluta.');
      if (folder && !(await fs.stat(folder)).isDirectory())
        throw new Error('Selecciona una carpeta válida.');
      await fs.mkdir(directory, { recursive: true });
      const temporary = `${file}.${randomUUID()}.tmp`;
      try {
        await fs.writeFile(temporary, JSON.stringify({ folder }), { mode: 0o600, flag: 'wx' });
        await fs.rename(temporary, file);
      } finally { await fs.rm(temporary, {force: true}).catch(() => {}); }
      return folder;
    }
  };
}
module.exports = { createExportSettings };
