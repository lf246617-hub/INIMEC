const fs = require('node:fs/promises');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const engine = require('../render/js/domain/formulas');
function createFormulaSettings(directory) {
  const file = path.join(directory, 'formulas.json');
  return {
    async read() {
      try { return {...engine.create(JSON.parse(await fs.readFile(file, 'utf8'))).values}; }
      catch (error) {
        if (error.code === 'ENOENT') return {...engine.defaults};
        throw new Error(`No se pudieron cargar las fórmulas guardadas: ${error.message}`);
      }
    },
    async save(values) {
      const validated = engine.create(values).values;
      await fs.mkdir(directory, {recursive:true});
      const temporary = `${file}.${randomUUID()}.tmp`;
      try {
        await fs.writeFile(temporary, JSON.stringify(validated), {flag:'wx',mode:0o600});
        await fs.rename(temporary, file);
      } finally { await fs.rm(temporary, {force:true}).catch(() => {}); }
      return {...validated};
    }
  };
}
function registerFormulaSettings(ipc, store, authorize) {
  ipc.handle('formulas:get', async () => { await authorize(false); return store.read(); });
  ipc.handle('formulas:save', async (_event, values) => { await authorize(true); return store.save(values); });
}
module.exports = {createFormulaSettings, registerFormulaSettings};
