const fsDefault = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { fileURLToPath } = require('node:url');
const {
  createReportWorkbook: workbookDefault
} = require('../export/excel-template');
const { convertWorkbookToPdf: pdfDefault } = require('../export/pdf-converter');

function safeFileName(value) {
  let name = String(value || 'INIMEC-B31-3')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/[. ]+$/g, '')
    .slice(0, 100);
  if (!name) name = 'INIMEC-B31-3';
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))
    name = '_' + name;
  return name;
}

function registerExportHandlers({
  ipcMain,
  dialog,
  BrowserWindow,
  app,
  shell,
  createReportWorkbook = workbookDefault,
  convertWorkbookToPdf = pdfDefault,
  fs = fsDefault
}) {
  const lastFiles = new Map();
  const busy = new Set();
  const observedSenders = new WeakSet();
  const viewPath = path.resolve(__dirname, '../render/views/index.html');
  function senderId(event) {
    try {
      if (
        !event.sender ||
        event.sender.isDestroyed() ||
        event.senderFrame?.parent ||
        path.resolve(fileURLToPath(event.senderFrame.url)) !== viewPath
      )
        throw new Error();
    } catch {
      throw new Error(
        'La exportación solo está disponible desde la ventana de INIMEC.'
      );
    }
    return event.sender.id;
  }
  async function exists(file) {
    try {
      await fs.access(file);
      return true;
    } catch (error) {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
  }
  async function atomicWrite(target, data) {
    const temporary = path.join(
      path.dirname(target),
      `.${path.basename(target)}.${randomUUID()}.tmp`
    );
    try {
      await fs.writeFile(temporary, data, { flag: 'wx' });
      await fs.rename(temporary, target);
    } finally {
      await fs.rm(temporary, { force: true }).catch(() => {});
    }
  }
  async function exportReport(event, payload) {
    const id = senderId(event);
    if (busy.has(id)) throw new Error('Ya hay una exportación en curso.');
    busy.add(id);
    try {
      // Validar y preparar la copia antes de solicitar un destino de guardado.
      const buffer = await createReportWorkbook(payload);
      const owner = BrowserWindow.fromWebContents(event.sender);
      const choice = await dialog.showSaveDialog(owner, {
        title: 'Guardar Excel editable y PDF',
        defaultPath: path.join(
          app.getPath('documents'),
          safeFileName(payload.report?.numero_reporte) + '.xlsx'
        ),
        filters: [{ name: 'Libro Excel editable', extensions: ['xlsx'] }],
        properties: ['createDirectory', 'showOverwriteConfirmation']
      });
      if (choice.canceled || !choice.filePath) return { canceled: true };
      let xlsxPath = choice.filePath;
      if (!path.extname(xlsxPath)) xlsxPath += '.xlsx';
      if (
        !path.isAbsolute(xlsxPath) ||
        path.extname(xlsxPath).toLowerCase() !== '.xlsx'
      )
        throw new Error('Selecciona una ruta de archivo con extensión .xlsx.');
      const pdfPath = xlsxPath.slice(0, -5) + '.pdf';
      if (await exists(pdfPath)) {
        const confirmation = await dialog.showMessageBox(owner, {
          type: 'question',
          title: 'Reemplazar PDF existente',
          message: 'También existe un PDF con este nombre.',
          detail: pdfPath,
          buttons: ['Reemplazar PDF', 'Cancelar'],
          defaultId: 1,
          cancelId: 1,
          noLink: true
        });
        if (confirmation.response !== 0) return { canceled: true };
      }
      await atomicWrite(xlsxPath, buffer);
      const files = { xlsxPath, pdfPath: null };
      lastFiles.set(id, files);
      if (!observedSenders.has(event.sender)) {
        observedSenders.add(event.sender);
        event.sender.once('destroyed', () => lastFiles.delete(id));
      }
      const result = { canceled: false, ...files };
      try {
        const converted = await convertWorkbookToPdf(xlsxPath, pdfPath, {
          overwrite: true
        });
        files.pdfPath = converted.pdfPath || pdfPath;
        result.pdfPath = files.pdfPath;
        result.pdfEngine = converted.engine;
      } catch (error) {
        result.pdfError =
          error.message ||
          'No se pudo generar el PDF. El Excel editable está guardado.';
      }
      if (payload.openAfterExport === true) {
        try {
          const error = await shell.openPath(xlsxPath);
          if (error) result.openError = error;
        } catch (error) {
          result.openError = error.message;
        }
      }
      return result;
    } finally {
      busy.delete(id);
    }
  }
  async function openExportedFile(event, kind) {
    const id = senderId(event);
    if (!['xlsx', 'pdf'].includes(kind))
      throw new Error('Tipo de archivo inválido.');
    const file = lastFiles.get(id)?.[kind === 'xlsx' ? 'xlsxPath' : 'pdfPath'];
    if (!file || !(await exists(file)))
      throw new Error('No hay un archivo generado disponible.');
    const error = await shell.openPath(file);
    if (error) throw new Error(error);
    return true;
  }
  ipcMain.handle('report:export', exportReport);
  ipcMain.handle('report:open-export', openExportedFile);
  return { exportReport, openExportedFile };
}
module.exports = { registerExportHandlers, safeFileName };
