const {
  app,
  BrowserWindow,
  session,
  ipcMain,
  dialog,
  shell
} = require('electron');
const path = require('node:path');
const {
  operations,
  createLocalBackend,
  publicError
} = require('./services/backend');
const { createRemoteBackend } = require('./services/remote-backend');
const { createSecureIpc } = require('./ipc/security');
app.setName('INIMEC Reportes B31.3');
// Conserva el perfil y las preferencias de las versiones anteriores.
app.setPath('userData', path.join(app.getPath('appData'), 'reportes-b31-3'));
app.setAppUserModelId('com.inimec.reportes');
let win;
let exportState;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app
    .whenReady()
    .then(() => {
      require('./config/load-env')(
        app.isPackaged ? path.join(app.getPath('userData'), '.env') : undefined
      );
      const apiUrl = process.env.INIMEC_API_URL;
      const backend = apiUrl
        ? createRemoteBackend(apiUrl)
        : createLocalBackend();
      const secureIpc = createSecureIpc(ipcMain, () => win?.webContents);
      const facade = Object.fromEntries(
        Object.keys(operations).map(method => [method, (...args) => backend.call(method, args)])
      );
      require('./ipc/report-handlers')(facade, secureIpc);
      require('./ipc/catalog-handlers')(facade, secureIpc);
      const {createFormulaSettings, registerFormulaSettings} = require('./services/formula-settings');
      const formulaSettings = createFormulaSettings(app.getPath('userData'));
      registerFormulaSettings(secureIpc, formulaSettings);
      const exportSettings = require('./services/export-settings').createExportSettings(app.getPath('userData'));
      secureIpc.handle('settings:excel-folder', async () => {
        return exportSettings.getFolder();
      });
      secureIpc.handle('settings:choose-excel-folder', async () => {
        const choice = await dialog.showOpenDialog(win, {
          title: 'Carpeta predeterminada para Excel',
          properties: ['openDirectory', 'createDirectory']
        });
        if (choice.canceled || !choice.filePaths[0]) return null;
        return exportSettings.setFolder(choice.filePaths[0]);
      });
      secureIpc.handle('settings:clear-excel-folder', async () => {
        return exportSettings.setFolder('');
      });
      exportState = require('./ipc/export-handlers').registerExportHandlers({
        ipcMain: secureIpc,
        dialog,
        BrowserWindow,
        app,
        shell,
        getFormulas: () => formulaSettings.read(),
        getExportFolder: () => exportSettings.getFolder(),
        authorize: reportId => backend.call('authorizeExport', [reportId]),
        afterExport: reportId => backend.call('updateReportWorkflow', [{reportId,event:'exported'}])
      });
      secureIpc.handle('settings:connection-info', async () => {
        await backend.call('testConnection');
        return {
          mode: apiUrl ? 'API HTTPS' : 'MariaDB',
          server:
            apiUrl ||
            `${process.env.INIMEC_DB_HOST || '127.0.0.1'}:${process.env.INIMEC_DB_PORT || 3306}`
        };
      });
      session.defaultSession.setPermissionRequestHandler(
        (_contents, _permission, callback) => callback(false)
      );
      session.defaultSession.setPermissionCheckHandler(() => false);
      createWindow();
    })
    .catch(error => {
      dialog.showErrorBox('Configuración INIMEC', publicError(error));
      app.quit();
    });
}
function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1050,
    minHeight: 700,
    backgroundColor: '#f4f7f9',
    icon: path.join(__dirname, '../assets/branding/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });
  win.webContents.on('did-start-navigation', () => exportState.clearSession());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.on('closed', () => {
    win = null;
  });
  win.loadFile(path.join(__dirname, 'render/views/index.html'));
}
app.on('activate', () => {
  if (app.isReady() && BrowserWindow.getAllWindows().length === 0)
    createWindow();
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
