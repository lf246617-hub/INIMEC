const {
  app,
  BrowserWindow,
  session,
  ipcMain,
  dialog,
  shell,
  safeStorage
} = require('electron');
const path = require('node:path');
const {
  operations,
  createLocalBackend,
  publicError
} = require('./services/backend');
const { createRemoteBackend } = require('./services/remote-backend');
const { createVault } = require('./auth/vault');
const { createSessionClient } = require('./auth/session-client');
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
      const scope =
        apiUrl ||
        `mariadb:${process.env.INIMEC_DB_HOST || '127.0.0.1'}:${process.env.INIMEC_DB_PORT || 3306}/${process.env.INIMEC_DB_NAME || 'reportes_b31_3'}`;
      const client = createSessionClient(
        backend,
        createVault(safeStorage, app.getPath('userData')),
        scope
      );
      const secureIpc = createSecureIpc(
        ipcMain,
        () => win?.webContents,
        () => client.call('status')
      );
      const facade = Object.fromEntries(
        Object.keys(operations).map(method => [
          method,
          (...args) => client.call(method, args)
        ])
      );
      require('./ipc/report-handlers')(facade, secureIpc);
      require('./ipc/catalog-handlers')(facade, secureIpc);
      const {createFormulaSettings, registerFormulaSettings} = require('./services/formula-settings');
      const formulaSettings = createFormulaSettings(app.getPath('userData'));
      registerFormulaSettings(secureIpc, formulaSettings, async write => {
        const {user} = await client.call('status');
        if (write && user.role !== 'ADMIN') throw new Error('FORBIDDEN: Solo Administrador puede guardar fórmulas.');
      });
      const exportSettings = require('./services/export-settings').createExportSettings(app.getPath('userData'));
      secureIpc.handle('settings:excel-folder', async () => {
        await client.call('status');
        return exportSettings.getFolder();
      });
      secureIpc.handle('settings:choose-excel-folder', async () => {
        await client.call('status');
        const choice = await dialog.showOpenDialog(win, {
          title: 'Carpeta predeterminada para Excel',
          properties: ['openDirectory', 'createDirectory']
        });
        await client.call('status');
        if (choice.canceled || !choice.filePaths[0]) return null;
        return exportSettings.setFolder(choice.filePaths[0]);
      });
      secureIpc.handle('settings:clear-excel-folder', async () => {
        await client.call('status');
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
        authorize: reportId => client.call('authorizeExport', [reportId]),
        afterExport: reportId => client.call('updateReportWorkflow', [{reportId,event:'exported'}])
      });
      secureIpc.handle('auth:restore', () => client.restore());
      secureIpc.handle('auth:login', (_event, data) => {
        exportState.clearSession();
        return client.login(data);
      });
      secureIpc.handle('auth:logout', () => {
        exportState.clearSession();
        return client.logout();
      });
      secureIpc.handle('auth:requestPasswordReset', (_event, data) =>
        client.call('requestPasswordReset', [data])
      );
      secureIpc.handle('auth:redeemInvitation', (_event, data) =>
        client.call('redeemInvitation', [data])
      );
      for (const method of [
        'status',
        'activity',
        'changePassword',
        'saveProfile',
        'listUsers',
        'saveUser',
        'resetPassword',
        'inviteUser',
        'resendInvitation',
        'resetUserAccess',
        'deleteUser',
        'listSessions',
        'revokeSession'
      ])
        secureIpc.handle(`auth:${method}`, (_event, ...args) =>
          client.call(method, args)
        );
      secureIpc.handle('auth:connection-info', async () => {
        await client.call('testConnection');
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
