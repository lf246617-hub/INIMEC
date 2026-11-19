const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const { EventEmitter } = require('node:events');
const { registerExportHandlers, safeFileName } = require('../src/ipc/export-handlers');

const view = path.resolve(__dirname, '../src/render/views/index.html');
const request = { report: { numero_reporte: 'INI-001' }, elements: [{ no: 'E-1' }] };
async function fixture(run, changes = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'inimec-export-test-'));
  const xlsxPath = path.join(directory, 'reporte.xlsx');
  const pdfPath = path.join(directory, 'reporte.pdf');
  const calls = { workbook: [], converted: [], opened: [], dialogs: [], confirmations: [] };
  const callbacks = new Map();
  const handlers = new Map();
  const sender = Object.assign(new EventEmitter(), { id: 7, isDestroyed: () => false });
  const registerOnce = sender.once.bind(sender);
  sender.once = (name, callback) => { callbacks.set(name, callback); return registerOnce(name, callback); };
  const event = { sender, senderFrame: { url: pathToFileURL(view).href, parent: null } };
  const choices = { save: { canceled: false, filePath: xlsxPath }, response: 0 };
  const dependencies = {
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    dialog: {
      showSaveDialog: async (_owner, options) => { calls.dialogs.push(options); return choices.save; },
      showMessageBox: async (_owner, options) => { calls.confirmations.push(options); return { response: choices.response }; }
    },
    BrowserWindow: { fromWebContents: input => { assert.equal(input, sender); return { id: 1 }; } },
    app: { getPath: name => { assert.equal(name, 'documents'); return directory; } },
    shell: { openPath: async file => { calls.opened.push(file); return ''; } },
    createReportWorkbook: async payload => { calls.workbook.push(payload); return Buffer.from('Excel editable de prueba'); },
    convertWorkbookToPdf: async (source, destination, options) => {
      calls.converted.push({ source, destination, options });
      assert.equal(await fs.readFile(source, 'utf8'), 'Excel editable de prueba', 'El convertidor debe recibir el Excel recién guardado');
      await fs.writeFile(destination, '%PDF-1.4\nPDF de prueba desde XLSX\n%%EOF');
      return { engine: 'test-office', pdfPath: destination };
    },
    ...changes
  };
  const service = registerExportHandlers(dependencies);
  try { await run({ directory, xlsxPath, pdfPath, event, sender, calls, callbacks, handlers, choices, service, dependencies }); }
  finally { await fs.rm(directory, { recursive: true, force: true }); }
}

test('La exportación guarda únicamente el XLSX editable y permite abrir ese archivo', async () => {
  await fixture(async ({ service, event, xlsxPath, pdfPath, calls, handlers }) => {
    assert.equal(typeof handlers.get('report:export'), 'function');
    assert.equal(typeof handlers.get('report:open-export'), 'function');
    const result = await service.exportReport(event, { ...request, openAfterExport: true });
    assert.equal(result.canceled, false);
    assert.equal(result.xlsxPath, xlsxPath);
    assert.deepEqual(result, { canceled: false, xlsxPath });
    assert.equal(await fs.readFile(xlsxPath, 'utf8'), 'Excel editable de prueba');
    await assert.rejects(() => fs.access(pdfPath), { code: 'ENOENT' });
    assert.equal(calls.converted.length, 0);
    assert.deepEqual(calls.opened, [xlsxPath]);
    await assert.rejects(() => service.openExportedFile(event, 'pdf'), /Tipo de archivo/);
    assert.equal(await service.openExportedFile(event, 'xlsx'), true);
    assert.deepEqual(calls.opened, [xlsxPath, xlsxPath]);
    assert.equal(path.extname(calls.dialogs[0].defaultPath), '.xlsx');
    assert.equal(calls.dialogs[0].title, 'Guardar Excel editable');
  });
});

test('Cancelar el destino no escribe archivos ni inicia una conversión PDF', async () => {
  await fixture(async ({ service, event, choices, directory, calls }) => {
    choices.save = { canceled: true };
    assert.deepEqual(await service.exportReport(event, request), { canceled: true });
    assert.deepEqual(await fs.readdir(directory), []);
    assert.equal(calls.converted.length, 0);
    await assert.rejects(() => service.openExportedFile(event, 'xlsx'), /No hay un archivo/);
  });
});

test('Un PDF existente no solicita confirmación ni se modifica al exportar Excel', async () => {
  await fixture(async ({ service, event, choices, xlsxPath, pdfPath, calls }) => {
    await fs.writeFile(xlsxPath, 'Excel anterior');
    await fs.writeFile(pdfPath, 'PDF anterior');
    choices.response = 1;
    assert.deepEqual(await service.exportReport(event, request), { canceled: false, xlsxPath });
    assert.equal(await fs.readFile(xlsxPath, 'utf8'), 'Excel editable de prueba');
    assert.equal(await fs.readFile(pdfPath, 'utf8'), 'PDF anterior');
    assert.equal(calls.converted.length, 0);
    assert.equal(calls.confirmations.length, 0);
  });
});

test('Guardar Excel no requiere Office y no habilita un PDF anterior', async () => {
  await fixture(async ({ service, event, xlsxPath, pdfPath, calls }) => {
    await fs.writeFile(pdfPath, 'PDF anterior');
    const result = await service.exportReport(event, request);
    assert.equal(result.canceled, false);
    assert.equal(result.xlsxPath, xlsxPath);
    assert.equal(Object.hasOwn(result, 'pdfPath'), false);
    assert.equal(Object.hasOwn(result, 'pdfError'), false);
    assert.equal(await fs.readFile(xlsxPath, 'utf8'), 'Excel editable de prueba');
    assert.equal(await fs.readFile(pdfPath, 'utf8'), 'PDF anterior');
    assert.equal(calls.opened.length, 0);
    await assert.rejects(() => service.openExportedFile(event, 'pdf'), /Tipo de archivo/);
    assert.equal(await service.openExportedFile(event, 'xlsx'), true);
  }, { convertWorkbookToPdf: async () => { throw new Error('Office no disponible'); } });
});

test('Los mensajes desde frames externos o rutas de apertura arbitrarias no acceden al sistema de archivos', async () => {
  await fixture(async ({ service, event, calls, choices }) => {
    for (const senderFrame of [
      { url: 'https://example.invalid/index.html', parent: null },
      { url: pathToFileURL(view).href, parent: {} },
      { url: pathToFileURL(path.resolve(__dirname, '../README.md')).href, parent: null }
    ]) await assert.rejects(() => service.exportReport({ ...event, senderFrame }, request), /ventana de INIMEC/);
    assert.equal(calls.workbook.length, 0);
    assert.equal(calls.dialogs.length, 0);
    await assert.rejects(() => service.openExportedFile(event, '/etc/passwd'), /Tipo de archivo/);
    choices.save = { canceled: false, filePath: 'relativo.xlsx' };
    await assert.rejects(() => service.exportReport(event, request), /ruta.*xlsx/i);
  });
});

test('Una ventana no puede exportar dos veces en paralelo y sus archivos dejan de estar disponibles al cerrarse', async () => {
  let release;
  let entered;
  const waiting = new Promise(resolve => { entered = resolve; });
  await fixture(async ({ service, event, callbacks }) => {
    const first = service.exportReport(event, request);
    await waiting;
    await assert.rejects(() => service.exportReport(event, request), /exportación en curso/);
    release();
    await first;
    callbacks.get('destroyed')();
    await assert.rejects(() => service.openExportedFile(event, 'xlsx'), /No hay un archivo/);
  }, { createReportWorkbook: async () => { entered(); await new Promise(resolve => { release = resolve; }); return Buffer.from('Excel editable de prueba'); } });
});

test('Un fallo al guardar no reemplaza el Excel anterior y limpia el temporal', async () => {
  const renameFailure = Object.assign(new Error('No se pudo reemplazar el archivo'), { code: 'EACCES' });
  await fixture(async ({ service, event, xlsxPath, directory, calls }) => {
    await fs.writeFile(xlsxPath, 'No borrar este Excel');
    await assert.rejects(() => service.exportReport(event, request), /No se pudo reemplazar/);
    assert.equal(await fs.readFile(xlsxPath, 'utf8'), 'No borrar este Excel');
    assert.deepEqual(await fs.readdir(directory), ['reporte.xlsx']);
    assert.equal(calls.converted.length, 0);
  }, { fs: { ...fs, rename: async () => { throw renameFailure; } } });
});

test('Los nombres propuestos son válidos también en Windows', () => {
  assert.equal(safeFileName('CON'), '_CON');
  assert.equal(safeFileName('reporte/1:2?'), 'reporte_1_2_');
  assert.equal(safeFileName('  ...'), 'INIMEC-B31-3');
});


test('Varias exportaciones registran una sola limpieza por ventana real de EventEmitter', async () => {
  await fixture(async ({ service, event, sender, choices }) => {
    choices.response = 0;
    for (let index = 0; index < 12; index++) {
      const result = await service.exportReport(event, request);
      assert.equal(result.canceled, false);
    }
    assert.equal(sender.listenerCount('destroyed'), 1, 'No deben acumularse listeners en cada exportación');
    sender.emit('destroyed');
    assert.equal(sender.listenerCount('destroyed'), 0);
    await assert.rejects(() => service.openExportedFile(event, 'xlsx'), /No hay un archivo/);
  });
});

test('Un reporte retirado durante el diálogo impide escribir el Excel',async()=>{
 let checks=0;
 await fixture(async({service,event,xlsxPath,calls})=>{
  await assert.rejects(service.exportReport(event,request),/REPORT_UNAVAILABLE/);
  assert.equal(calls.dialogs.length,1);
  assert.equal(checks,2);
  await assert.rejects(fs.access(xlsxPath),/ENOENT/);
 },{authorize:async()=>{if(++checks===2)throw new Error('REPORT_UNAVAILABLE');}});
});
test('Exportación valida disponibilidad antes de generar y conserva el ID al abrir el archivo',async()=>{
 const ids=[];
 let allowed=false;
 await fixture(async({service,event,calls})=>{
  const payload={...request,report:{...request.report,id_reporte:17}};
  await assert.rejects(service.exportReport(event,payload),/FORBIDDEN/);
  assert.equal(calls.workbook.length,0);assert.equal(calls.dialogs.length,0);
  allowed=true;
  await service.exportReport(event,payload);
  await service.openExportedFile(event,'xlsx');
  assert.deepEqual(ids,[17,17,17,17]);
  allowed=false;
  await assert.rejects(service.openExportedFile(event,'xlsx'),/FORBIDDEN/);
  assert.equal(calls.opened.length,1);
 },{authorize:async id=>{ids.push(id);if(!allowed)throw new Error('FORBIDDEN');}});
});
test('Cerrar la ventana limpia el acceso al archivo generado',async()=>{
 await fixture(async({service,event})=>{
  await service.exportReport(event,request);service.clearSession();
  await assert.rejects(service.openExportedFile(event,'xlsx'),/No hay un archivo/);
 });
});

test('Carpeta predeterminada abre el selector y permite guardar en una subcarpeta o cancelar', async () => {
  let folder;
  await fixture(async ({directory,service,event,calls,choices}) => {
    folder=directory;
    const child=path.join(directory,'Cliente','2026');await fs.mkdir(child,{recursive:true});
    const target=path.join(child,'personalizado.xlsx');choices.save={canceled:false,filePath:target};
    assert.equal((await service.exportReport(event,request)).xlsxPath,target);
    assert.equal(calls.dialogs[0].defaultPath,path.join(directory,'INI-001.xlsx'));
    assert(calls.dialogs[0].properties.includes('showOverwriteConfirmation'));
    assert(calls.dialogs[0].properties.includes('createDirectory'));
    await fs.writeFile(target,'Anterior');choices.save={canceled:true};
    assert.deepEqual(await service.exportReport(event,request),{canceled:true});
    assert.equal(await fs.readFile(target,'utf8'),'Anterior');
    choices.save={canceled:false,filePath:target};await service.exportReport(event,request);
    assert.equal(await fs.readFile(target,'utf8'),'Excel editable de prueba');
    assert.equal(calls.dialogs.length,3);
  },{getExportFolder:async()=>folder});
});

test('Destino configurado no acepta ruta del renderer ni omite autorización; una carpeta ausente no usa otro destino', async () => {
  let folder;
  let permitted = true;
  await fixture(async ({directory, service, event, calls, xlsxPath}) => {
    folder = directory;
    const result = await service.exportReport(event, {...request, exportFolder:'/otro', xlsxPath:'/otro.xlsx'});
    assert.equal(result.xlsxPath, xlsxPath);
    assert.equal(calls.dialogs[0].defaultPath,path.join(directory, 'INI-001.xlsx'));
    permitted = false;
    await assert.rejects(service.exportReport(event, request), /REPORT_UNAVAILABLE/);
    permitted = true;
    folder = path.join(directory,'inexistente');
    await assert.rejects(service.exportReport(event, request), /ENOENT|disponible/);
    assert.equal(calls.dialogs.length, 1);
  }, {getExportFolder:async () => folder, authorize:async () => {if(!permitted)throw new Error('REPORT_UNAVAILABLE');}});
});

test('Preferencia de carpeta persiste al reabrir el servicio y permite volver al diálogo', async () => {
  const {createExportSettings} = require('../src/services/export-settings');
  const directory = await fs.mkdtemp(path.join(os.tmpdir(),'inimec-settings-'));
  try {
    const settings = createExportSettings(path.join(directory,'profile'));
    assert.equal(await settings.getFolder(), '');
    await settings.setFolder(directory);
    assert.equal(await createExportSettings(path.join(directory,'profile')).getFolder(),directory);
    await assert.rejects(settings.setFolder('relativa'), /absoluta/);
    await settings.setFolder('');
    assert.equal(await settings.getFolder(), '');
  } finally { await fs.rm(directory,{recursive:true,force:true}); }
});

test('Aprobación se registra solo después de guardar Excel; cancelar o fallar no aprueba',async()=>{
  const recorded=[];let xlsx;
  const payload={...request,report:{...request.report,id_reporte:42}};
  const afterExport=async id=>{assert.equal(await fs.readFile(xlsx,'utf8'),'Excel editable de prueba');recorded.push(id);return {estado:'APROBADO',estado_manual:0,paso_alcanzado:5};};
  await fixture(async({service,event,choices,xlsxPath})=>{
    xlsx=xlsxPath;choices.save={canceled:true};
    await service.exportReport(event,payload);assert.deepEqual(recorded,[]);
    choices.save={canceled:false,filePath:xlsxPath};
    const result=await service.exportReport(event,payload);
    assert.equal(result.workflow.estado,'APROBADO');assert.deepEqual(recorded,[42]);
  },{afterExport});
  await fixture(async({service,event})=>{
    await assert.rejects(service.exportReport(event,payload),/No se pudo escribir/);
    assert.deepEqual(recorded,[42]);
  },{afterExport,fs:{...fs,rename:async()=>{throw new Error('No se pudo escribir');}}});
  await fixture(async({service,event})=>{
    await assert.rejects(service.exportReport(event,payload),/FORBIDDEN/);
    assert.deepEqual(recorded,[42]);
  },{afterExport,authorize:async()=>{throw new Error('FORBIDDEN');}});
});
test('Si falla actualizar el estado, se conserva el Excel escrito y se devuelve un aviso preciso',async()=>{
  await fixture(async({service,event,xlsxPath})=>{
    const result=await service.exportReport(event,request);
    assert.equal(result.canceled,false);assert.equal(result.xlsxPath,xlsxPath);
    assert.match(result.workflowError,/Excel guardado.*no se pudo actualizar el estado/);
    assert.equal(result.workflow,undefined);
    assert.equal(await fs.readFile(xlsxPath,'utf8'),'Excel editable de prueba');
  },{afterExport:async()=>{throw new Error('Servidor no disponible');}});
});
