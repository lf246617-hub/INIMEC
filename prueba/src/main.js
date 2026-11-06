const {
  app,
  BrowserWindow,
  session,
  ipcMain,
  dialog,
  shell
} = require('electron');
const path = require('node:path');
const { publicError } = require('./services/backend');
const {createLocalTestFacade,validateLocalConfig} = require('./services/local-test');
const { createSecureIpc } = require('./ipc/security');
app.setName('INIMEC Prueba Local');
app.setPath('userData', path.join(app.getPath('appData'), 'inimec-prueba-local'));
app.setAppUserModelId('com.inimec.prueba.local');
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
      validateLocalConfig(process.env);
      const facade = createLocalTestFacade(require('./database'));
      const secureIpc = createSecureIpc(ipcMain, () => win?.webContents, () => facade.testConnection());
      require('./ipc/report-handlers')(facade, secureIpc);
      require('./ipc/catalog-handlers')(facade, secureIpc);
      exportState = require('./ipc/export-handlers').registerExportHandlers({
        ipcMain:secureIpc, dialog, BrowserWindow, app, shell, authorize:() => facade.testConnection()
      });
      secureIpc.handle('local:status', () => facade.testConnection());
      secureIpc.handle('local:connection-info', async () => {
        const result = await facade.testConnection();
        return {mode:'MariaDB local',server:`${process.env.INIMEC_DB_HOST || '127.0.0.1'}:${process.env.INIMEC_DB_PORT || 3306}/${result.database}`};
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
