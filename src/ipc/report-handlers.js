module.exports = function registerReportHandlers(db, ipcMain = require('electron').ipcMain) {
  ipcMain.handle('signers:default', (_e, data) => db.setDefaultSigner(data));
  ipcMain.handle('signers:list', () => db.listSignerCatalog());
  ipcMain.handle('signers:save', (_e, person) => db.saveSignerPerson(person));
  ipcMain.handle('signers:delete', (_e, id) => db.deleteSignerPerson(id));
  ipcMain.handle('db:status', () => db.testConnection());
  ipcMain.handle('report:trash', () => db.listDeletedReports());
  ipcMain.handle('report:restore', (_e, id) => db.restoreReport(Number(id)));
  ipcMain.handle('report:list', (_e, term) => db.listReports(term || ''));
  ipcMain.handle('report:get', (_e, id) => db.getReport(Number(id)));
  ipcMain.handle('report:workflow', (_e, data) => db.updateReportWorkflow(data));
  ipcMain.handle('report:save', (_e, payload) => db.saveReport(payload));
  ipcMain.handle('report:delete', (_e, id) => db.deleteReport(Number(id)));
  ipcMain.handle('report:elements', (_e, id) => db.getElements(Number(id)));
  ipcMain.handle('report:save-elements', (_e, payload) => db.saveElements(payload));
  ipcMain.handle('report:b313-draft-get', (_e, id) => db.getReportB313Draft(id));
  ipcMain.handle('report:b313-draft-save', (_e, payload) => db.saveReportB313Draft(payload));
  ipcMain.handle('report:save-b313-averages', (_e, payload) => db.saveB313Averages(payload));
};
