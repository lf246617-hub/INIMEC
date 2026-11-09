const fsDefault = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { fileURLToPath } = require('node:url');
const workbookDefault = (...args) => require('../export/excel-template').createReportWorkbook(...args);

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
  fs = fsDefault,
  getExportFolder = async () => '',
  getFormulas = async () => require('../render/js/domain/formulas').defaults,
  afterExport = async () => null,
  authorize = async () => {}
}) {
  const lastFiles = new Map();
  let sessionRevision = 0;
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
    const revision = sessionRevision;
    if (busy.has(id)) throw new Error('Ya hay una exportación en curso.');
    busy.add(id);
    try {
      await authorize(payload.report?.id_reporte);
      const buffer = await createReportWorkbook({...payload, formulas:await getFormulas()});
      const owner = BrowserWindow.fromWebContents(event.sender);
      const folder = await getExportFolder();
      let xlsxPath;
      if (folder) {
        const available = path.isAbsolute(folder) && await fs.stat(folder).then(stat => stat.isDirectory(), () => false);
        if (!available) throw new Error('La carpeta de Excel no está disponible. Revísala en Configuración.');
        xlsxPath = path.join(folder, safeFileName(payload.report?.numero_reporte) + '.xlsx');
        if (await exists(xlsxPath)) {
          const answer = await dialog.showMessageBox(owner, {
            type: 'question', title: 'Reemplazar Excel',
            message: `Ya existe ${path.basename(xlsxPath)}. ¿Deseas reemplazarlo?`,
            buttons: ['Cancelar', 'Reemplazar'], defaultId: 0, cancelId: 0
          });
          if (answer.response !== 1) return { canceled: true };
        }
      } else {
        const choice = await dialog.showSaveDialog(owner, {
          title: 'Guardar Excel editable',
          defaultPath: path.join(app.getPath('documents'), safeFileName(payload.report?.numero_reporte) + '.xlsx'),
          filters: [{ name: 'Libro Excel editable', extensions: ['xlsx'] }],
          properties: ['createDirectory', 'showOverwriteConfirmation']
        });
        if (choice.canceled || !choice.filePath) return { canceled: true };
        xlsxPath = choice.filePath;
      }
      if (!path.extname(xlsxPath)) xlsxPath += '.xlsx';
      if (
        !path.isAbsolute(xlsxPath) ||
        path.extname(xlsxPath).toLowerCase() !== '.xlsx'
      )
        throw new Error('Selecciona una ruta de archivo con extensión .xlsx.');
      await authorize(payload.report?.id_reporte);
      if (revision !== sessionRevision)
        throw new Error('La sesión cambió. Inicia nuevamente la exportación.');
      await atomicWrite(xlsxPath, buffer);
      const files = { xlsxPath };
      lastFiles.set(id, { ...files, reportId: payload.report?.id_reporte });
      if (!observedSenders.has(event.sender)) {
        observedSenders.add(event.sender);
        event.sender.once('destroyed', () => lastFiles.delete(id));
      }
      const result = { canceled: false, ...files };
      try {
        const workflow = await afterExport(payload.report?.id_reporte);
        if (workflow) result.workflow = workflow;
      } catch (error) { result.workflowError = `Excel guardado, pero no se pudo actualizar el estado: ${error.message}`; }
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
    if (kind !== 'xlsx') throw new Error('Tipo de archivo inválido.');
    const file = lastFiles.get(id)?.xlsxPath;
    await authorize(lastFiles.get(id)?.reportId);
    if (!file || !(await exists(file)))
      throw new Error('No hay un archivo generado disponible.');
    const error = await shell.openPath(file);
    if (error) throw new Error(error);
    return true;
  }
  ipcMain.handle('report:export', exportReport);
  ipcMain.handle('report:open-export', openExportedFile);
  return {
    exportReport,
    openExportedFile,
    clearSession: () => {
      sessionRevision++;
      lastFiles.clear();
    }
  };
}
module.exports = { registerExportHandlers, safeFileName };
