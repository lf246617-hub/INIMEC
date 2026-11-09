const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('inimec', {
  getFormulas: () => ipcRenderer.invoke('formulas:get'),
  saveFormulas: values => ipcRenderer.invoke('formulas:save', values),
  getExcelFolder: () => ipcRenderer.invoke('settings:excel-folder'),
  chooseExcelFolder: () => ipcRenderer.invoke('settings:choose-excel-folder'),
  clearExcelFolder: () => ipcRenderer.invoke('settings:clear-excel-folder'),
  saveProfile: data => ipcRenderer.invoke('auth:saveProfile', data),
  onAuthInvalid: callback => {
    const handler = (_event, message) => callback(message);
    ipcRenderer.on('auth:invalid', handler);
    return () => ipcRenderer.removeListener('auth:invalid', handler);
  },
  restoreSession: () => ipcRenderer.invoke('auth:restore'),
  login: data => ipcRenderer.invoke('auth:login', data),
  logout: () => ipcRenderer.invoke('auth:logout'),
  sessionStatus: () => ipcRenderer.invoke('auth:status'),
  sessionActivity: () => ipcRenderer.invoke('auth:activity'),
  changePassword: data => ipcRenderer.invoke('auth:changePassword', data),
  listUsers: () => ipcRenderer.invoke('auth:listUsers'),
  saveUser: data => ipcRenderer.invoke('auth:saveUser', data),
  resendInvitation: data => ipcRenderer.invoke('auth:resendInvitation', data),
  resetUserAccess: data => ipcRenderer.invoke('auth:resetUserAccess', data),
  deleteUser: data => ipcRenderer.invoke('auth:deleteUser', data),
  inviteUser: data => ipcRenderer.invoke('auth:inviteUser', data),
  requestPasswordReset: data =>
    ipcRenderer.invoke('auth:requestPasswordReset', data),
  redeemInvitation: data => ipcRenderer.invoke('auth:redeemInvitation', data),
  resetPassword: data => ipcRenderer.invoke('auth:resetPassword', data),
  listSessions: () => ipcRenderer.invoke('auth:listSessions'),
  revokeSession: data => ipcRenderer.invoke('auth:revokeSession', data),
  connectionInfo: () => ipcRenderer.invoke('auth:connection-info'),
  setDefaultSigner: data => ipcRenderer.invoke('signers:default', data),
  listSignerCatalog: () => ipcRenderer.invoke('signers:list'),
  saveSignerPerson: person => ipcRenderer.invoke('signers:save', person),
  deleteSignerPerson: id => ipcRenderer.invoke('signers:delete', id),
  exportReport: payload => ipcRenderer.invoke('report:export', payload),
  openExportedFile: kind => ipcRenderer.invoke('report:open-export', kind),
  testConnection: () => ipcRenderer.invoke('db:status'),
  listDeletedReports: () => ipcRenderer.invoke('report:trash'),
  restoreReport: id => ipcRenderer.invoke('report:restore', id),
  listReports: term => ipcRenderer.invoke('report:list', term),
  getReport: id => ipcRenderer.invoke('report:get', id),
  updateReportWorkflow: data => ipcRenderer.invoke('report:workflow', data),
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
