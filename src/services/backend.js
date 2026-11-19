const operations = {
  testConnection: true,
  listReports: true,
  listDeletedReports: true,
  restoreReport: true,
  getReport: true,
  getElements: true,
  saveReport: true,
  updateReportWorkflow: true,
  deleteReport: true,
  saveElements: true,
  saveB313Averages: true,
  listReportB313Catalog: true,
  saveReportB313Catalog: true,
  getReportB313Draft: true,
  saveReportB313Draft: true,
  listB313Catalog: true,
  saveB313Catalog: true,
  deleteB313Catalog: true,
  getB313Diameter: true,
  listSignerCatalog: true,
  setDefaultSigner: true,
  saveSignerPerson: true,
  deleteSignerPerson: true
};
const reportWrites = new Set([
  'restoreReport',
  'updateReportWorkflow',
  'saveReport',
  'deleteReport',
  'saveElements',
  'saveB313Averages',
  'saveReportB313Catalog',
  'saveReportB313Draft'
]);
function createBackend(db) {
  async function reportAccess(id, deleted = false) {
    if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0)
      throw new Error('Reporte inválido.');
    const stored = await (deleted ? db.getDeletedReport(Number(id)) : db.getReport(Number(id)));
    if (!stored) throw new Error('Reporte no disponible.');
    return stored.report;
  }
  return {
    async call(method, args = []) {
      if (!Array.isArray(args) || args.length > 3) throw new Error('Solicitud inválida.');
      if (method === 'authorizeExport') {
        await reportAccess(args[0]);
        return true;
      }
      if (!Object.hasOwn(operations, method)) throw new Error('Operación no permitida.');
      if (method === 'listDeletedReports') return db.listDeletedReports();
      if (method === 'saveReport') {
        const data = args[0] || {};
        const id = data.report?.id_reporte;
        const existing = id ? await reportAccess(id) : null;
        // La autoría histórica permanece intacta; no se inventa una cuenta local.
        const report = {...data.report,
          autor_usuario_id: existing?.autor_usuario_id ?? null,
          creado_por: existing?.creado_por ?? null
        };
        return db.saveReport({...data, report});
      }
      if (reportWrites.has(method)) {
        const id = ['deleteReport','restoreReport'].includes(method) ? args[0] : args[0]?.reportId;
        await reportAccess(id, method === 'restoreReport');
      }
      return db[method](...args);
    }
  };
}
function createLocalBackend() {
  return createBackend(require('../database'));
}
function publicError(error) {
  if (['ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR'].includes(error.code))
    return 'La base de datos necesita actualizarse. Solicita la actualización al administrador.';
  if (error.code === 'ER_DUP_ENTRY') {
    if (/reportes|uq_reportes_numero/i.test(`${error.sql || ''} ${error.sqlMessage || ''}`))
      return 'Ya existe un reporte con ese número. Revisa también la papelera.';
    return 'Ya existe un registro con esos datos.';
  }
  if (/ECONN|ETIMEDOUT|EHOST|ENOTFOUND|ER_ACCESS_DENIED/.test(error.code || ''))
    return 'No se puede conectar con el servidor. Revisa la red y la configuración de MariaDB.';
  if (error.sql || error.sqlMessage)
    return 'No se pudo completar la operación en MariaDB. Consulta al administrador.';
  return error.message || 'No se pudo completar la operación.';
}
module.exports = {createBackend, createLocalBackend, operations, publicError};
