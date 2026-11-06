const { operations } = require('./backend');
function validateLocalConfig(env) {
  if (env.INIMEC_API_URL) throw new Error('Esta variante solo admite MariaDB local. Retira INIMEC_API_URL.');
  if (!['127.0.0.1','localhost','::1'].includes(env.INIMEC_DB_HOST || '127.0.0.1')) throw new Error('Prueba sin login: usa MariaDB local (127.0.0.1).');
  if ((env.INIMEC_DB_NAME || 'reportes_b31_3_prueba') === 'reportes_b31_3') throw new Error('Selecciona una copia de ensayo, por ejemplo reportes_b31_3_prueba.');
}
function createLocalTestFacade(db) {
  const facade = Object.fromEntries(Object.keys(operations).map(method => [method, (...args) => db[method](...args)]));
  facade.saveReport = async data => {
    const id = data.report?.id_reporte;
    const previous = id ? await db.getReport(id) : null;
    if (id && !previous) throw new Error('Reporte no encontrado.');
    return db.saveReport({...data, report:{...data.report, autor_usuario_id:previous?.report.autor_usuario_id ?? null, creado_por:previous?.report.creado_por ?? null}});
  };
  return facade;
}
module.exports = {createLocalTestFacade,validateLocalConfig};
