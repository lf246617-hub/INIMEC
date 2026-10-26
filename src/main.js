const {
  app,
  BrowserWindow,
  session,
  ipcMain,
  dialog,
  shell
} = require('electron');
const path = require('node:path');
require('./config/load-env')();
const db = require('./database/index.js');
require('./ipc/report-handlers')(db);
require('./ipc/catalog-handlers')(db);
require('./ipc/export-handlers').registerExportHandlers({
  ipcMain,
  dialog,
  BrowserWindow,
  app,
  shell
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1050,
    minHeight: 700,
    backgroundColor: '#f4f7f9',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });
  // Esta aplicación utiliza únicamente archivos locales y la API del preload.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.loadFile(path.join(__dirname, 'render', 'views', 'index.html'));
}
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler(
    (_contents, _permission, callback) => callback(false)
  );
  session.defaultSession.setPermissionCheckHandler(() => false);
  createWindow();
});
app.on('activate', () => {
  if (app.isReady() && BrowserWindow.getAllWindows().length === 0)
    createWindow();
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
