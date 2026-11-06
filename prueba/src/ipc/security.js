const path = require('node:path');
const { fileURLToPath } = require('node:url');
const { publicError } = require('../services/backend');
function trustedSender(event, contents) {
  try {
    return Boolean(
      contents &&
        event.sender === contents &&
        !contents.isDestroyed() &&
        event.senderFrame === contents.mainFrame &&
        !event.senderFrame.parent &&
        path.resolve(fileURLToPath(event.senderFrame.url)) ===
          path.resolve(__dirname, '../render/views/index.html')
    );
  } catch {
    return false;
  }
}
function createSecureIpc(ipcMain, getContents, authorizeExport) {
  return {
    handle(channel, handler) {
      ipcMain.handle(channel, async (event, ...args) => {
        if (!trustedSender(event, getContents()))
          throw new Error('FORBIDDEN: Origen IPC no autorizado.');
        try {
          if (['report:export', 'report:open-export'].includes(channel))
            await authorizeExport();
          return await handler(event, ...args);
        } catch (error) {
          const message = publicError(error);
          if (
            /AUTH_EXPIRED|AUTH_REVOKED|AUTH_REQUIRED|AUTH_UNAVAILABLE/.test(
              message
            )
          )
            event.sender.send('auth:invalid', message);
          throw new Error(message);
        }
      });
    }
  };
}
module.exports = { trustedSender, createSecureIpc };
