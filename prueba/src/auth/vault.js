const fs = require('node:fs/promises');
const path = require('node:path');
function createVault(safeStorage, directory) {
  const file = path.join(directory, 'session.enc');
  function available() {
    return (
      safeStorage.isEncryptionAvailable() &&
      safeStorage.getSelectedStorageBackend?.() !== 'basic_text'
    );
  }
  return {
    async read() {
      if (!available()) return {};
      try {
        return JSON.parse(safeStorage.decryptString(await fs.readFile(file)));
      } catch (error) {
        if (error.code === 'ENOENT') return {};
        await fs.rm(file, { force: true });
        return {};
      }
    },
    async write(state) {
      if (!available()) {
        await fs.rm(file, { force: true });
        return false;
      }
      await fs.mkdir(directory, { recursive: true, mode: 0o700 });
      const temporary = file + '.tmp';
      await fs.writeFile(
        temporary,
        safeStorage.encryptString(JSON.stringify(state)),
        { mode: 0o600 }
      );
      await fs.rename(temporary, file);
      return true;
    }
  };
}
module.exports = { createVault };
