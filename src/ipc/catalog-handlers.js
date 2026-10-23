const { ipcMain } = require('electron');
module.exports = function registerCatalogHandlers(db) {
  ipcMain.handle('b313:catalog-list', () => db.listB313Catalog());
  ipcMain.handle('b313:catalog-save', (_e, rows) => db.saveB313Catalog(rows));
  ipcMain.handle('b313:catalog-delete', (_e, id) => db.deleteB313Catalog(id));
  ipcMain.handle('b313:report-catalog-list', (_e, id) => db.listReportB313Catalog(id));
  ipcMain.handle('b313:report-catalog-save', (_e, payload) => db.saveReportB313Catalog(payload));
  ipcMain.handle('b313:diameter', (_e, nps) => db.getB313Diameter(nps));
};
