const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('inimec', {
  sessionStatus: () => ipcRenderer.invoke('local:status'),
  connectionInfo: () => ipcRenderer.invoke('local:connection-info'),
  listSignerCatalog: () => ipcRenderer.invoke('signers:list'),
  saveSignerPerson: person => ipcRenderer.invoke('signers:save', person),
  deleteSignerPerson: id => ipcRenderer.invoke('signers:delete', id),
  exportReport: payload => ipcRenderer.invoke('report:export', payload),
  openExportedFile: kind => ipcRenderer.invoke('report:open-export', kind),
  testConnection: () => ipcRenderer.invoke('db:status'),
  listReports: term => ipcRenderer.invoke('report:list', term),
  getReport: id => ipcRenderer.invoke('report:get', id),
  saveReport: data => ipcRenderer.invoke('report:save', data),
  deleteReport: id => ipcRenderer.invoke('report:delete', id),
  getElements: id => ipcRenderer.invoke('report:elements', id),
  saveElements: data => ipcRenderer.invoke('report:save-elements', data),
  saveB313Averages: data =>
    ipcRenderer.invoke('report:save-b313-averages', data),
  listReportB313Catalog: id =>
    ipcRenderer.invoke('b313:report-catalog-list', id),
  saveReportB313Catalog: payload =>
    ipcRenderer.invoke('b313:report-catalog-save', payload),
  getReportB313Draft: id => ipcRenderer.invoke('report:b313-draft-get', id),
  saveReportB313Draft: payload =>
    ipcRenderer.invoke('report:b313-draft-save', payload),
  listB313Catalog: () => ipcRenderer.invoke('b313:catalog-list'),
  saveB313Catalog: rows => ipcRenderer.invoke('b313:catalog-save', rows),
  deleteB313Catalog: id => ipcRenderer.invoke('b313:catalog-delete', id),
  getB313Diameter: nps => ipcRenderer.invoke('b313:diameter', nps)
});
