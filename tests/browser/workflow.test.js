// UI integration uses an in-memory IPC substitute. It never connects to MySQL.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { test, before, after } = require('node:test');
const { chromium } = require('playwright-core');
const root = path.resolve(__dirname, '../..');
let browser, server, baseURL;

before(async () => {
  server = http.createServer((request, response) => {
    const file = path.resolve(root, '.' + new URL(request.url, 'http://localhost').pathname);
    if (!file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
    fs.readFile(file, (error, data) => {
      if (error) { response.writeHead(404).end(); return; }
      const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
      response.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
      response.end(data);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  baseURL = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({
    executablePath: process.env.INIMEC_CHROMIUM_PATH || undefined,
    headless: true
  });
});
after(async () => { await browser?.close(); if (server) await new Promise(resolve => server.close(resolve)); });

async function openApp({ offline = false, authRole = 'CAPTURISTA', signedIn = true, mustChangePassword = false, viewport = { width: 1440, height: 1000 } } = {}) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(({ offline, authRole, signedIn, mustChangePassword }) => {
    let nextId = 1;
    const reports = new Map(), catalogs = new Map(), drafts = new Map();
    const people = new Map(); let nextPerson = 1;
    const copy = value => JSON.parse(JSON.stringify(value));
    const connected = () => { if (offline) throw new Error('MySQL no disponible (prueba simulada)'); };
    window.__ipcCalls = [];
    const user = {id:1,name:'Usuario de prueba',username:'prueba',email:'prueba@example.test',position:'',specialty:'',certification:'',phone:'',role:authRole,active:true,mustChangePassword};
    let authenticated = sessionStorage.getItem('__mock_logout') ? false : signedIn;
    const status = async () => { connected(); if(!authenticated) throw new Error('AUTH_REQUIRED: Inicia sesión.'); return {user:copy(user)}; };
    window.inimec = {
      restoreSession: async () => { connected(); return {user:authenticated?copy(user):null}; },
      sessionStatus: status,
      sessionActivity: status,
      login: async data => {connected(); if(data.password!=='Prueba-12345')throw new Error('Usuario o contraseña incorrectos.'); authenticated=true;sessionStorage.removeItem('__mock_logout');return {user:copy(user)};},
      logout: async () => {authenticated=false;sessionStorage.setItem('__mock_logout','1');return {loggedOut:true};},
      saveProfile: async data => {window.__ipcCalls.push({method:'saveProfile',data:copy(data)});Object.assign(user,data);return {user:copy(user)};},
      changePassword: async () => {user.mustChangePassword=false;authenticated=false;sessionStorage.setItem('__mock_logout','1');return {changed:true};},
      listUsers: async () => [copy(user)],
      saveUser: async data => {window.__ipcCalls.push({method:'saveUser',data});return {id:data.id};},
      resetPassword: async () => ({reset:true}),
      deleteUser: async data => {window.__ipcCalls.push({method:'deleteUser',data});return {deleted:true};},
      resetUserAccess: async data => {window.__ipcCalls.push({method:'resetUserAccess',data});return {sent:true};},
      resendInvitation: async data => {window.__ipcCalls.push({method:'resendInvitation',data});return {sent:true};},
      inviteUser: async data => {window.__ipcCalls.push({method:'inviteUser',data});return {sent:true};},
      requestPasswordReset: async data => {window.__ipcCalls.push({method:'requestPasswordReset',data});return {message:'Si existe una cuenta habilitada, recibirás un código en su correo.'};},
      redeemInvitation: async data => {window.__ipcCalls.push({method:'redeemInvitation',data});return {activated:true};},
      listSessions: async () => [],
      revokeSession: async () => ({revoked:true}),
      getFormulas: async () => JSON.parse(localStorage.getItem('__formulas') || 'null') || {...FormulaEngine.defaults},
      saveFormulas: async values => { localStorage.setItem('__formulas',JSON.stringify(values)); return copy(values); },
      setDefaultSigner: async ({id,enabled}) => {const person=people.get(id);if(enabled)for(const other of people.values())if(other.rol===person.rol)other.predeterminado=0;person.predeterminado=Number(enabled);return copy(person);},
      getExcelFolder: async () => localStorage.getItem('__excelFolder') || '',
      chooseExcelFolder: async () => { localStorage.setItem('__excelFolder','C:\\Reportes'); return 'C:\\Reportes'; },
      clearExcelFolder: async () => { localStorage.removeItem('__excelFolder'); return ''; },
      connectionInfo: async () => ({mode:'MariaDB',server:'prueba'}),
      listSignerCatalog: async () => copy([...people.values()]),
      saveSignerPerson: async person => { if(Number(person.predeterminado) === 1) for (const old of people.values()) if(old.rol === person.rol) old.predeterminado = 0; const id = Number(person.id) || nextPerson++; people.set(id, {...copy(person),id}); return {id}; },
      deleteSignerPerson: async id => { people.delete(Number(id)); return {deleted:true}; },
      testConnection: async () => { connected(); return { connected: true, database: 'prueba_simulada' }; },
      listReports: async () => { connected(); return [...reports.values()].map(data => data.report).filter(report=>!report.eliminado_en); },
      saveReport: async data => {
        connected();
        const id = Number(data.report.id_reporte) || nextId++;
        const owner = reports.get(id)?.report.autor_usuario_id || user.id;
        const previous = reports.get(id)?.report;
        const workflow = previous ? {estado:previous.estado,estado_manual:previous.estado_manual,paso_alcanzado:previous.paso_alcanzado} : {estado:'BORRADOR',estado_manual:0,paso_alcanzado:2};
        reports.set(id, copy({ ...data, report: { ...data.report, ...workflow, id_reporte: id, autor_usuario_id: owner } }));
        window.__ipcCalls.push({ method: 'saveReport', id, data: copy(data) });
        return { id, workflow, numero_reporte: data.report.numero_reporte, autor_usuario_id:owner };
      },
      deleteReport: async id => {connected();reports.get(Number(id)).report.eliminado_en=new Date().toISOString();window.__ipcCalls.push({method:'deleteReport',id});return {deleted:true};},
      listDeletedReports: async () => {connected();return copy([...reports.values()].map(data=>data.report).filter(report=>report.eliminado_en));},
      restoreReport: async id => {connected();reports.get(Number(id)).report.eliminado_en=null;return {restored:true};},
      updateReportWorkflow: async ({reportId,event,status}) => {
        connected();const report=reports.get(Number(reportId)).report;
        if(event==='calculations')report.paso_alcanzado=Math.max(report.paso_alcanzado,3);
        if(event==='exported'){report.paso_alcanzado=5;report.estado_manual=0;}
        if(event==='manual'){report.estado=status;report.estado_manual=1;}
        if(event==='automatic')report.estado_manual=0;
        if(!report.estado_manual)report.estado=report.paso_alcanzado>=5?'APROBADO':report.paso_alcanzado>=3?'EN_REVISION':'BORRADOR';
        window.__ipcCalls.push({method:'updateReportWorkflow',reportId,event,status});
        return {estado:report.estado,estado_manual:report.estado_manual,paso_alcanzado:report.paso_alcanzado};
      },
      getReport: async id => copy(reports.get(Number(id))?.report.eliminado_en ? null : reports.get(Number(id)) || null),
      getElements: async () => [],
      saveElements: async () => [],
      saveB313Averages: async () => ({ updated: 0 }),
      listReportB313Catalog: async id => copy(catalogs.get(Number(id)) || []),
      saveReportB313Catalog: async ({ reportId, rows }) => {
        connected();
        const saved = rows.map((row, i) => ({ ...row, id_catalogo: i + 1 }));
        catalogs.set(Number(reportId), copy(saved));
        return copy(saved);
      },
      getReportB313Draft: async id => copy(drafts.get(Number(id)) || null),
      saveReportB313Draft: async ({ reportId, draft }) => {
        connected(); if (window.__failDraft) throw new Error('Falló el guardado simulado del borrador');
        drafts.set(Number(reportId), copy(draft));
        window.__ipcCalls.push({ method: 'saveDraft', id: Number(reportId), draft: copy(draft) });
        return { saved: true };
      },
      exportReport: async payload => {
        window.__ipcCalls.push({ method: 'exportReport', payload: copy(payload) });
        if (window.__exportFailure) throw new Error('Falló la exportación de prueba');
        const result=window.__exportResult || { canceled: false, xlsxPath: '/prueba/reporte.xlsx' };
        if(!result.canceled)result.workflow=await window.inimec.updateReportWorkflow({reportId:payload.report.id_reporte,event:'exported'});
        return result;
      },
      openExportedFile: async kind => { window.__ipcCalls.push({ method: 'openExportedFile', kind }); return true; },
      getB313Diameter: async nps => Number(nps) === 2 ? { diametro_exterior_pulg: 2.375 } : null
    };
  }, { offline, authRole, signedIn, mustChangePassword });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(baseURL + '/src/render/views/index.html');
  await page.waitForFunction(() => !document.querySelector('#loginForm').hidden || !document.body.classList.contains('auth-locked') || !document.querySelector('#passwordForm').hidden);
  return { page, context, errors };
}
async function expectSection(page, name) {
  await page.waitForFunction(name => document.querySelector(`#section-${name}`)?.classList.contains('show'), name);
}
async function screenshot(page, name, fullPage = true) {
  fs.mkdirSync(path.join(root, 'test-results'), { recursive: true });
  await page.screenshot({ path: path.join(root, 'test-results', name + '.png'), fullPage, animations: 'disabled' });
}

async function openColumnFilter(page, table, label) {
  await page.locator(`#${table} .column-filter-button[data-column-label=${JSON.stringify(label)}]`).click();
  return page.getByRole('dialog',{name:`Filtro: ${label}`,exact:true});
}
async function filterColumnText(page, table, label, query) {
  const popup = await openColumnFilter(page, table, label);
  await popup.getByRole('searchbox').fill(query);
  await popup.getByRole('searchbox').press('Enter');
}
async function filterColumnValue(page, table, label, value) {
  const popup = await openColumnFilter(page, table, label);
  await popup.getByLabel('Seleccionar todos los resultados',{exact:true}).uncheck();
  await popup.getByLabel(value,{exact:true}).check();
  await popup.getByRole('button',{name:'Aplicar',exact:true}).click();
}

test('Flujo de reporte: captura, catálogo, cálculo, dictamen manual, vista final y reporte independiente', async () => {
  const { page, context, errors } = await openApp();
  try {
    assert.match(await page.locator('#recentRows').innerText(), /Todavía no hay reportes/);
    await page.click('#toggleSidebar');
    await page.click('#openSettings');
    await page.selectOption('#themeSetting', 'light');
    await page.click('#applySettings');
    await page.keyboard.press('Escape');
    await screenshot(page, 'inicio-claro');
    await page.click('#startReport');
    await expectSection(page, 'generales');
    await page.fill('[name="numero_reporte"]', 'PRUEBA-001');
    await page.fill('[name="cliente"]', 'Cliente de prueba');
    await page.click('#generalesNext');
    await expectSection(page, 'catalogo');
    await page.click('#catalogAdd');
    const fields = { no_elemento: 'E-001', elemento: 'Tramo de línea', diametro_nominal_pulg: '2', especificacion_material: 'A-106 Gr. B and A-234 Gr. WPB' };
    for (const [key, value] of Object.entries(fields)) await page.fill(`#catalogTable [data-field="${key}"]`, value);
    await page.click('#continueB313');
    await expectSection(page, 'b313');
    await page.waitForSelector('#b313Rows tr');
    assert.equal(await page.locator('#b313_pressure_kg').inputValue(), '');
    assert.equal(await page.locator('#b313_pressure_psi').inputValue(), '');
    await page.fill('#b313_pressure_kg', '1.0333');
    await page.locator('#b313_pressure_kg').press('Tab');
    const first = page.locator('#b313Rows tr').first();
    for (const [key, value] of Object.entries({ od: '2.375', current: '0.1', average: '0.12', previous: 'NE', previousYear: '2020' })) {
      await first.locator(`[data-key="${key}"]`).fill(value);
    }
    await page.fill('#b313_build_date', '2000');
    await page.fill('#b313_last_date', '2026-10-23');
    await page.evaluate(() => calculateB313());
    assert.equal(await first.locator('[data-result="vcShort"]').innerText(), '0.00625');
    assert.equal(await first.locator('[data-result="tb"]').innerText(), '0.001');
    assert.equal(await first.locator('[data-key="smys"]').inputValue(), '20000');
    const verdict = first.locator('select[data-key="verdict"]');
    await verdict.selectOption('NO CUMPLE');
    await page.evaluate(() => calculateB313());
    assert.equal(await verdict.inputValue(), 'NO CUMPLE');
    assert.notEqual(await first.locator('[data-result="life"]').innerText(), '—', 'El dictamen manual no debe cancelar los cálculos');
    assert.equal(await page.locator('#b313AuditTable, #b313FormulaDetails').count(), 0, 'La verificación detallada ya no debe formar parte de la interfaz');
    assert.doesNotMatch(await page.locator('#section-b313').innerText(), /Verificación detallada de cálculos/);
    await page.click('#toggleSidebar');
    await page.click('#openSettings');
    await page.selectOption('#themeSetting', 'dark');
    await page.click('#applySettings');
    await page.keyboard.press('Escape');
    await screenshot(page, 'calculos-oscuro');
    await first.locator('.row-delete').click();
    assert.equal(await page.locator('#b313Rows tr').count(), 0);
    await page.locator('#section-b313 .secondary-menu summary').click();
    await page.click('#b313Undo');
    assert.equal(await page.locator('#b313Rows tr').count(), 1, 'Deshacer debe restaurar la fila');
    assert.equal(await first.locator('[data-key="current"]').inputValue(), '0.1');
    assert.equal(await verdict.inputValue(), 'NO CUMPLE');
    await page.click('#b313Save');
    await page.waitForFunction(() => window.__ipcCalls.some(call => call.method === 'saveDraft' && call.id === 1));
    await page.evaluate(() => { window.__failDraft = true; });
    await page.click('#b313Finish');
    await expectSection(page, 'b313');
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('Falló el guardado simulado'));
    assert.match(await page.locator('#toast').innerText(), /Falló el guardado simulado/);
    await page.evaluate(() => { window.__failDraft = false; });
    await page.click('#b313Finish');
    await page.click('#signersNext');
    await expectSection(page, 'preview');
    assert.equal(await page.locator('#pv_numero').innerText(), 'PRUEBA-001');
    assert.match(await page.locator('#previewCalcRows').innerText(), /Tramo de línea/);
    assert.match(await page.locator('#previewCalcRows').innerText(), /NO CUMPLE/);
    assert.equal(await page.locator('#reportPreview [data-excel-cell="O28"]').innerText(), '0.100', 'El reporte final debe mostrar el espesor actual en la celda original de Excel');
    await screenshot(page, 'reporte');
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.locator('.topbar').isVisible(), false);
    assert.equal(await page.locator('#section-preview').isVisible(), true);
    await page.emulateMedia({ media: 'screen' });
    await page.click('#toggleSidebar');
    await page.click('.nav-item[data-section="inicio"]');
    await page.click('#startReport');
    assert.equal(await page.locator('[name="numero_reporte"]').inputValue(), '');
    assert.equal(await page.locator('#b313_pressure_kg').inputValue(), '', 'Cada reporte debe iniciar sin presión precargada');
    assert.equal(await page.locator('#b313_pressure_psi').inputValue(), '');
    assert.equal(await page.locator('#b313Rows tr').count(), 0, 'Un nuevo reporte no debe copiar filas del anterior');
    assert.equal(await page.locator('#catalogTable tbody tr').count(), 0);
    assert.equal(await page.evaluate(() => b313UndoStack.length), 0, 'Deshacer no debe recuperar elementos de otro reporte');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('Tema persistente y navegación con teclado en ventana pequeña', async () => {
  const { page, context, errors } = await openApp({ viewport: { width: 768, height: 900 } });
  try {
    await page.click('#toggleSidebar');
    await page.click('#openSettings');
    await page.selectOption('#themeSetting', 'dark');
    await page.click('#applySettings');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await page.reload();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await page.click('#toggleSidebar');
    await page.click('#openSettings');
    await page.selectOption('#themeSetting', 'light');
    await page.click('#applySettings');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#toggleSidebar').getAttribute('aria-expanded'), 'false');
    await page.locator('#startReport').focus();
    await page.keyboard.press('Enter');
    await expectSection(page, 'generales');
    await screenshot(page, 'captura-768');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, 'La página no debe desbordar horizontalmente');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('La conexión fallida se informa y los datos no se presentan como guardados', async () => {
  const { page, context, errors } = await openApp({ offline: true });
  try {
    assert.equal(await page.locator('#loginForm').isVisible(),true);
    assert.equal(await page.locator('#startReport').isVisible(),false);
    assert.match(await page.locator('#authMessage').innerText(), /no disponible/);
    assert.equal(await page.evaluate(() => window.__ipcCalls.length), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

async function chooseTheme(page, theme) {
  await page.evaluate(() => showSection('configuracion'));
  await page.selectOption('#themeSetting', theme);
  await page.click('#applySettings');
  await page.keyboard.press('Escape');
}

function contrastRatio(foreground, background) {
  function luminance(color) {
    const components = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return components[0] * 0.2126 + components[1] * 0.7152 + components[2] * 0.0722;
  }
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

async function renderedColors(locator) {
  return locator.evaluate(element => {
    const foreground = getComputedStyle(element).color;
    let background = 'rgba(0, 0, 0, 0)';
    for (let node = element; node; node = node.parentElement) {
      background = getComputedStyle(node).backgroundColor;
      if (background !== 'rgba(0, 0, 0, 0)' && background !== 'transparent') break;
    }
    return { foreground, background };
  });
}

test('Autocompletado visible, tamaños uniformes, nominal seleccionable y presión con precisión independiente de la presentación', async () => {
  const { page, context, errors } = await openApp();
  try {
    await page.click('#startReport');
    await page.fill('[name="numero_reporte"]', 'AUTOCOMPLETADO-001');
    await page.click('#generalesNext');
    await expectSection(page, 'catalogo');
    await page.click('#catalogAdd');
    const catalog = { no_elemento: 'E-001', elemento: 'Tramo de línea', diametro_nominal_pulg: '2', especificacion_material: 'A-106 Gr. B and A-234 Gr. WPB' };
    for (const [key, value] of Object.entries(catalog)) await page.fill(`#catalogTable [data-field="${key}"]`, value);
    await page.click('#continueB313');
    await expectSection(page, 'b313');
    assert.equal(await page.locator('#b313_pressure_kg').inputValue(), '');
    assert.equal(await page.locator('#b313_pressure_psi').inputValue(), '');
    assert.equal(await page.locator('#b313AuditTable, #b313FormulaDetails').count(), 0);

    const singleRow = page.locator('#b313Rows tr').first();
    await singleRow.locator('.row-delete').click();
    await page.click('#b313AddRow');
    assert.equal(await page.locator('#b313Rows tr').count(), 1);
    await singleRow.locator('[data-key="no"]').focus();
    await page.keyboard.press('F2');
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('001');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#b313Rows tr [data-key="elemento"]')?.value === 'Tramo de línea');
    assert.equal(await singleRow.locator('[data-key="no"]').inputValue(), 'E-001', 'Enter debe confirmar y autocompletar No. incluso sin otra fila donde mover el foco');
    assert.equal(await page.locator('#b313Rows tr').count(), 1);

    await page.click('#b313AddRow');
    const row = page.locator('#b313Rows tr').last();
    await row.locator('[data-key="no"]').fill('001');
    await row.locator('[data-key="no"]').press('Tab');
    await page.waitForFunction(() => document.querySelector('#b313Rows tr:last-child [data-key="smys"]')?.value === '20000');
    const expected = { no: 'E-001', elemento: 'Tramo de línea', nps: '2', od: '2.375', smys: '20000' };
    for (const [key, value] of Object.entries(expected)) {
      const input = row.locator(`[data-key="${key}"]`);
      assert.equal(await input.inputValue(), value, `Debe autocompletar ${key} desde el catálogo`);
      await input.scrollIntoViewIfNeeded();
      const bounds = await input.boundingBox();
      assert(bounds && bounds.width >= 60 && Math.abs(bounds.height - 38) <= 1, `${key} debe tener espacio legible y altura de 38 px`);
      const cell = await input.locator('..').boundingBox();
      assert(bounds.x >= cell.x - 1 && bounds.x + bounds.width <= cell.x + cell.width + 1, `${key} debe permanecer dentro de su celda`);
    }
    for (const key of ['average', 'current']) await row.locator(`[data-key="${key}"]`).fill('0.1');
    await row.locator('[data-key="previous"]').fill('NE');
    await page.fill('#b313_build_date', '2000');
    await page.fill('#b313_last_date', '2026-10-23');
    await page.fill('#b313_pressure_kg', '1.0333');
    await page.locator('#b313_pressure_kg').press('Tab');
    const converted = 1.0333 * 14.2233;
    assert.equal(await page.locator('#b313_pressure_psi').inputValue(), converted.toFixed(2), 'Psi debe mostrarse siempre con dos decimales');
    let pressure = await page.evaluate(() => calculateB313().at(-1).pressure);
    assert(Math.abs(pressure - converted) < 1e-12, 'El motor debe usar la conversión completa antes del redondeo visual');
    const savedDraft = await page.evaluate(() => collectB313Draft());
    assert(Math.abs(Number(savedDraft.fields.b313_pressure_psi) - converted) < 1e-12, 'El borrador debe conservar la precisión de psi');
    await page.evaluate(draft => { resetB313Parameters(); applyB313Draft(draft); }, savedDraft);
    assert.equal(await page.locator('#b313_pressure_psi').inputValue(), converted.toFixed(2));
    pressure = await page.evaluate(() => calculateB313().at(-1).pressure);
    assert(Math.abs(pressure - converted) < 1e-12, 'Restaurar un borrador no debe redondear el valor de cálculo');
    await page.fill('#b313_pressure_psi', '123.4567');
    await page.locator('#b313_pressure_psi').press('Tab');
    assert.equal(await page.locator('#b313_pressure_psi').inputValue(), '123.46');
    pressure = await page.evaluate(() => calculateB313().at(-1).pressure);
    assert(Math.abs(pressure - 123.4567) < 1e-12, 'La presión psi escrita manualmente conserva sus decimales para el motor');

    await page.fill('#b313_pressure_kg', '2');
    await page.locator('#b313_pressure_kg').press('Tab');
    assert.equal(await page.locator('#b313_pressure_psi').inputValue(), '28.45');
    assert.equal(await page.evaluate(() => calculateB313().at(-1).pressure), 2 * 14.2233);
    await page.fill('#b313_pressure_psi', '1');
    await page.locator('#b313_pressure_psi').press('Tab');
    assert.equal(await page.locator('#b313_pressure_psi').inputValue(), '1.00');
    assert.equal(await page.evaluate(() => calculateB313().at(-1).pressure), 1);

    const sidebarBackgrounds = [];
    for (const theme of ['light', 'dark']) {
      await chooseTheme(page, theme);
      await page.click('#toggleSidebar');
      const sidebar = page.locator('#appSidebar');
      sidebarBackgrounds.push(await sidebar.evaluate(element => getComputedStyle(element).backgroundColor));
      const navColors = await renderedColors(sidebar.locator('.nav-item').first());
      assert(contrastRatio(navColors.foreground, navColors.background) >= 4.5, `El menú ${theme} debe tener contraste legible`);
      await page.evaluate(() => { showSection('configuracion'); setSidebarOpen(true); });
      const activeColors = await renderedColors(sidebar.locator('.nav-item.active'));
      assert(contrastRatio(activeColors.foreground, activeColors.background) >= 4.5, `La sección activa del menú ${theme} debe ser legible`);
      await screenshot(page, `menu-${theme}`);
      await page.evaluate(() => { showSection('b313'); setSidebarOpen(true); });
      await page.keyboard.press('Escape');

      const initial = row.locator('[data-key="initial"]');
      await initial.scrollIntoViewIfNeeded();
      const initialBounds = await initial.boundingBox();
      const toggle = row.locator('.b313-nominal-toggle');
      const toggleBounds = await toggle.boundingBox();
      assert(initialBounds.width > 60, 'El espesor nominal debe ser visible junto a la flecha');
      assert(Math.abs(initialBounds.height - 38) <= 1 && Math.abs(toggleBounds.height - 38) <= 1, 'Espesor y flecha deben tener una altura uniforme');
      assert(toggleBounds.x >= initialBounds.x + initialBounds.width - 1, 'La flecha debe estar al lado del campo nominal');
      assert(await page.locator('.b313-table-wrap').evaluate(element => element.scrollLeft > 0), 'La prueba debe abrir el nominal con la tabla desplazada horizontalmente');
      const result = row.locator('[data-result="tb"] .b313-cell-value');
      const resultBounds = await result.boundingBox();
      assert(resultBounds && Math.abs(resultBounds.height - initialBounds.height) <= 1, 'Los resultados deben tener la misma altura que los campos editables');
      assert.notEqual(await result.innerText(), '—');
      await toggle.click();
      const menu = row.locator('.b313-nominal-menu');
      await menu.waitFor({ state: 'visible' });
      assert(await menu.evaluate(element => element.matches(':popover-open')), 'El catálogo debe abrirse sobre el área desplazable');
      const menuBounds = await menu.boundingBox();
      const viewport = page.viewportSize();
      assert(menuBounds.x >= 0 && menuBounds.y >= 0 && menuBounds.x + menuBounds.width <= viewport.width + 1 && menuBounds.y + menuBounds.height <= viewport.height + 1, 'El catálogo nominal debe permanecer dentro de la ventana');
      await menu.locator('.b313-nominal-option').last().scrollIntoViewIfNeeded();
      assert(await menu.evaluate(element => element.scrollTop > 0 && element.matches(':popover-open')), 'Desplazar las opciones debe conservar el catálogo abierto');
      const searchBounds = await menu.locator('.b313-nominal-search').boundingBox();
      assert(searchBounds.y >= menuBounds.y - 1 && searchBounds.y < menuBounds.y + 50, 'El buscador debe permanecer visible al desplazar las opciones');
      const option = menu.locator('[data-nominal-value="0.218"]');
      await option.scrollIntoViewIfNeeded();
      const optionColors = await renderedColors(option);
      assert(contrastRatio(optionColors.foreground, optionColors.background) >= 4.5, `El catálogo nominal ${theme} debe tener contraste legible`);
      const onTop = await option.evaluate(element => {
        const bounds = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2));
      });
      assert(onTop, 'Las opciones deben quedar encima de la tabla y poder seleccionarse');
      await screenshot(page, `nominal-${theme}`, false);
      await option.click();
      assert.equal(await initial.inputValue(), '0.218');
      assert.equal(await menu.isVisible(), false, 'Elegir un espesor debe cerrar el catálogo');
    }
    assert.notEqual(sidebarBackgrounds[0], sidebarBackgrounds[1], 'El menú lateral debe cambiar de fondo según el tema');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

async function createCalculationReport(page, number, rows = 2) {
  await page.click('#startReport');
  await page.fill('[name="numero_reporte"]', number);
  await page.click('#generalesNext');
  await expectSection(page, 'catalogo');
  for (let i = 0; i < rows; i++) {
    await page.click('#catalogAdd');
    const row = page.locator('#catalogTable tbody tr').last();
    const fields = {
      no_elemento: `E-00${i + 1}`,
      elemento: `Tramo ${i + 1}`,
      diametro_nominal_pulg: '2',
      especificacion_material: i === 1 ? 'A-105' : 'A-106 Gr. B and A-234 Gr. WPB'
    };
    for (const [key, value] of Object.entries(fields)) await row.locator(`[data-field="${key}"]`).fill(value);
  }
  await page.click('#continueB313');
  await expectSection(page, 'b313');
  await page.waitForFunction(count => document.querySelectorAll('#b313Rows tr').length === count, rows);
}

async function fieldValues(row, keys) {
  const values = {};
  for (const key of keys) values[key] = await row.locator(`[data-key="${key}"]`).inputValue();
  return values;
}

test('Parámetros por fila: años independientes, prioridad sobre generales, vacíos y compatibilidad de borradores', async () => {
  const { page, context, errors } = await openApp();
  try {
    await createCalculationReport(page, 'ANIOS-POR-FILA');
    const rows = page.locator('#b313Rows tr');
    await page.fill('#b313_pressure_kg', '2');
    await page.fill('#b313_last_date', '2026-10-23');
    await page.fill('#b313_build_date', '2000');
    await page.fill('#b313_prev_date', '2020');
    await page.fill('#b313_e_default', '1');
    for (let i = 0; i < 2; i++) {
      const row = rows.nth(i);
      for (const [key, value] of Object.entries({ current: '0.1', average: '0.22', initial: '0.25', previous: '', buildYear: i ? '2010' : '1990' })) {
        await row.locator(`[data-key="${key}"]`).fill(value);
      }
    }
    let results = await page.evaluate(() => calculateB313().map(result => ({ e: result.e, buildYear: result.v.buildYear, previousYear: result.v.previousYear, vcL: result.vcL, life: result.life, longYears: result.longYears })));
    assert.equal(await page.locator('#b313_build_date').inputValue(), '2000', 'Los años de fila no deben cambiar el año general');
    assert.equal(results[0].longYears, 36);
    assert.equal(results[1].longYears, 16);
    assert.notEqual(results[0].vcL, results[1].vcL);
    assert.notEqual(results[0].life, results[1].life);
    const manualValues = [{ e: '1', previousYear: '2020', buildYear: '2000' }, { e: '0.9', previousYear: '2021', buildYear: '2010' }];
    for (let i = 0; i < 2; i++) {
      for (const [key, value] of Object.entries(manualValues[i])) await rows.nth(i).locator(`[data-key="${key}"]`).fill(value);
    }
    await page.fill('#b313_e_default', '0.7');
    await page.fill('#b313_prev_date', '2018');
    await page.fill('#b313_build_date', '2005');
    for (let i = 0; i < 2; i++) assert.deepEqual(await fieldValues(rows.nth(i), ['e', 'previousYear', 'buildYear']), manualValues[i]);
    results = await page.evaluate(() => calculateB313().map(result => ({ e: result.e, buildYear: result.v.buildYear, previousYear: result.v.previousYear })));
    assert.deepEqual(results, [{ e: 1, buildYear: 2000, previousYear: 2020 }, { e: 0.9, buildYear: 2010, previousYear: 2021 }], 'Editar manualmente un valor igual al general también debe proteger la fila');

    await rows.nth(0).locator('[data-key="e"]').fill('');
    await rows.nth(1).locator('[data-key="previousYear"]').fill('');
    await rows.nth(1).locator('[data-key="buildYear"]').fill('');
    await rows.nth(1).locator('[data-key="previous"]').fill('0.12');
    await page.fill('#b313_e_default', '0.6');
    await page.fill('#b313_prev_date', '2017');
    await page.fill('#b313_build_date', '2012');
    assert.equal(await rows.nth(0).locator('[data-key="e"]').inputValue(), '');
    assert.equal(await rows.nth(1).locator('[data-key="previousYear"]').inputValue(), '');
    assert.equal(await rows.nth(1).locator('[data-key="buildYear"]').inputValue(), '');
    const blankResults = await page.evaluate(() => calculateB313().map(result => ({ tbMissing: Number.isNaN(result.tb), ltMissing: Number.isNaN(result.vcL), stMissing: Number.isNaN(result.vcS), lifeMissing: Number.isNaN(result.life), longYears: result.longYears })));
    assert.equal(blankResults[0].tbMissing, true, 'E borrado no debe sustituirse silenciosamente');
    assert.equal(blankResults[1].ltMissing, false);
    assert.equal(blankResults[1].stMissing, false);
    assert.equal(blankResults[1].lifeMissing, false);
    assert.equal(blankResults[1].longYears, 14);
    const snapshot = await page.evaluate(() => collectB313Draft());
    assert.equal(snapshot.rows[0].manualE, true);
    assert.equal(snapshot.rows[1].manualPreviousYear, true);
    assert.equal(snapshot.rows[1].manualBuildYear, true);
    await page.click('#b313Save');
    await page.waitForFunction(() => window.__ipcCalls.some(call => call.method === 'saveDraft' && call.draft.rows[1]?.buildYear === ''));
    await page.evaluate(draft => applyB313Draft(draft), snapshot);
    assert.equal(await rows.nth(0).locator('[data-key="e"]').inputValue(), '');
    assert.deepEqual(await fieldValues(rows.nth(1), ['e', 'previousYear', 'buildYear']), { e: '0.9', previousYear: '', buildYear: '' });
    await rows.nth(1).locator('.row-delete').click();
    await page.locator('#section-b313 .secondary-menu summary').click();
    await page.click('#b313Undo');
    assert.deepEqual(await fieldValues(rows.nth(1), ['e', 'previousYear', 'buildYear']), { e: '0.9', previousYear: '', buildYear: '' });
    const restored = await page.evaluate(() => collectB313Draft());
    assert.equal(restored.rows[1].manualPreviousYear, true);
    assert.equal(restored.rows[1].manualBuildYear, true);

    const legacy = structuredClone(snapshot);
    for (const row of legacy.rows) {
      delete row.buildYear;
      delete row.manualBuildYear;
      delete row.manualE;
      delete row.manualPreviousYear;
    }
    legacy.rows[0].e = '0.8';
    legacy.rows[0].previousYear = '2019';
    await page.evaluate(draft => applyB313Draft(draft), legacy);
    assert.equal(await rows.nth(0).locator('[data-key="buildYear"]').inputValue(), '2012', 'Un borrador antiguo sin año de fila debe recibir el año general');
    await page.fill('#b313_build_date', '2001');
    await page.fill('#b313_e_default', '0.4');
    await page.fill('#b313_prev_date', '2015');
    assert.deepEqual(await fieldValues(rows.nth(0), ['e', 'previousYear', 'buildYear']), { e: '0.8', previousYear: '2019', buildYear: '2001' }, 'El año heredado sigue el general; los valores antiguos existentes se protegen');
    const inheritedYear = rows.nth(0).locator('[data-key="buildYear"]');
    await inheritedYear.scrollIntoViewIfNeeded();
    await inheritedYear.focus();
    await page.keyboard.press('F2');
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('1999');
    await page.keyboard.press('Escape');
    assert.equal(await inheritedYear.inputValue(), '2001', 'Cancelar la edición debe recuperar el año heredado');
    assert.equal(await page.evaluate(() => collectB313Draft().rows[0].manualBuildYear), false, 'Escape también debe restaurar el estado de herencia');
    await page.fill('#b313_build_date', '2010');
    assert.equal(await inheritedYear.inputValue(), '2010', 'La fila cancelada debe seguir recibiendo el año general');
    const panelPositions = await page.evaluate(() => ['b313GeneralPanel', 'b313SummaryPanel', 'b313ElementsPanel'].map(id => document.getElementById(id).getBoundingClientRect().top));
    assert(panelPositions[0] < panelPositions[1] && panelPositions[1] < panelPositions[2], 'El resumen debe quedar entre los parámetros y la tabla');
    await rows.nth(1).locator('[data-key="buildYear"]').scrollIntoViewIfNeeded();
    await screenshot(page, 'anios-por-fila');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

async function activeGridCell(page) {
  return page.evaluate(() => {
    const active = document.activeElement;
    const cell = active.closest('td[data-column]');
    return cell ? {
      row: [...cell.parentElement.parentElement.children].indexOf(cell.parentElement),
      column: cell.cellIndex,
      key: active.dataset.key || null,
      result: cell.dataset.result || null,
      editing: cell.classList.contains('is-cell-editing')
    } : null;
  });
}

async function expectActiveInput(page, row, key) {
  const current = await activeGridCell(page);
  assert(current, 'El foco debe permanecer en una celda de la tabla');
  assert.equal(current.row, row);
  assert.equal(current.key, key);
}

test('Navegación de hoja: flechas y Enter recorren celdas visibles, Tab recorre editables y F2 edita sin crear filas', async () => {
  const { page, context, errors } = await openApp();
  try {
    await createCalculationReport(page, 'TECLADO-HOJA', 3);
    const rows = page.locator('#b313Rows tr');
    await rows.nth(0).evaluate(row => { row.dataset.testRow = 'edited'; });
    const firstNo = page.locator('[data-test-row="edited"] [data-key="no"]');
    const manualDescription = 'Descripción manual conservada';
    await rows.nth(0).locator('[data-key="smys"]').fill('23000');
    await rows.nth(0).locator('[data-key="elemento"]').fill(manualDescription);
    await firstNo.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await rows.nth(0).locator('[data-key="smys"]').inputValue(), '23000', 'Navegar por No. no debe volver a aplicar S del catálogo');
    assert.equal(await rows.nth(0).locator('[data-key="elemento"]').inputValue(), manualDescription);
    await firstNo.focus();
    await page.keyboard.press('Tab');
    assert.equal(await rows.nth(0).locator('[data-key="smys"]').inputValue(), '23000');
    assert.equal(await rows.nth(0).locator('[data-key="elemento"]').inputValue(), manualDescription, 'Tab por No. debe conservar la descripción manual');
    await firstNo.focus();
    await page.keyboard.press('F2');
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('003');
    await page.keyboard.press('Escape');
    await page.keyboard.press('ArrowRight');
    assert.equal(await firstNo.inputValue(), 'E-001');
    assert.equal(await rows.nth(0).locator('[data-key="smys"]').inputValue(), '23000');
    assert.equal(await rows.nth(0).locator('[data-key="elemento"]').inputValue(), manualDescription, 'Cancelar la edición de No. también debe conservar el estado de consulta');
    await firstNo.focus();
    await page.keyboard.press('F2');
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('003');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('[data-test-row="edited"] [data-key="elemento"]')?.value === 'Tramo 3');
    assert.equal(await firstNo.inputValue(), 'E-003', 'Cambiar No. realmente debe seguir autocompletando');
    await firstNo.fill('E-001');
    await firstNo.press('Tab');
    assert.equal(await rows.nth(0).locator('[data-key="smys"]').inputValue(), '20000');
    await firstNo.focus();
    await page.keyboard.press('ArrowDown');
    await expectActiveInput(page, 1, 'no');
    await page.keyboard.press('ArrowUp');
    await expectActiveInput(page, 0, 'no');
    await page.keyboard.press('ArrowRight');
    await expectActiveInput(page, 0, 'elemento');
    await page.keyboard.press('ArrowLeft');
    await expectActiveInput(page, 0, 'no');
    await page.keyboard.press('Enter');
    await expectActiveInput(page, 1, 'no');
    await page.keyboard.press('Shift+Enter');
    await expectActiveInput(page, 0, 'no');
    await rows.nth(2).locator('[data-key="no"]').focus();
    await page.keyboard.press('Enter');
    await expectActiveInput(page, 2, 'no');
    assert.equal(await rows.count(), 3, 'Enter en la última fila no debe añadir filas');

    const previous = rows.nth(0).locator('[data-key="previous"]');
    await previous.focus();
    await page.keyboard.press('ArrowRight');
    const resultFocus = await activeGridCell(page);
    assert.equal(resultFocus.result, 'tb', 'La navegación horizontal incluye resultados de solo lectura');
    await page.keyboard.press('ArrowDown');
    assert.deepEqual(await activeGridCell(page), { ...resultFocus, row: 1 });
    await page.keyboard.press('ArrowUp');
    assert.equal((await activeGridCell(page)).row, 0);
    await previous.focus();
    await page.keyboard.press('Tab');
    await expectActiveInput(page, 0, 'current');
    await page.keyboard.press('Shift+Tab');
    await expectActiveInput(page, 0, 'previous');
    await rows.nth(0).locator('[data-key="buildYear"]').focus();
    await page.keyboard.press('Tab');
    await expectActiveInput(page, 1, 'no');
    await page.keyboard.press('Shift+Tab');
    await expectActiveInput(page, 0, 'buildYear');
    await rows.nth(2).locator('[data-key="buildYear"]').focus();
    await page.keyboard.press('Tab');
    assert.equal(await activeGridCell(page), null, 'Tab en el borde final debe salir de la tabla');
    await firstNo.focus();
    await page.keyboard.press('Shift+Tab');
    assert.equal(await activeGridCell(page), null, 'Shift+Tab en el borde inicial debe salir de la tabla');
    assert.equal(await rows.count(), 3);

    await filterColumnValue(page, 'b313Table', 'Espec. De Material', 'A-106 Gr. B and A-234 Gr. WPB');
    assert.equal(await rows.nth(1).isVisible(), false);
    await firstNo.focus();
    await page.keyboard.press('ArrowDown');
    await expectActiveInput(page, 2, 'no');
    await page.keyboard.press('ArrowUp');
    await expectActiveInput(page, 0, 'no');
    await page.click('#b313ResetFilters');

    const text = rows.nth(0).locator('[data-key="elemento"]');
    const original = await text.inputValue();
    await text.focus();
    await page.keyboard.press('F2');
    assert.equal((await activeGridCell(page)).editing, true);
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    await expectActiveInput(page, 0, 'elemento');
    assert.equal(await text.evaluate(element => element.selectionStart), 1, 'Las flechas en edición deben mover el cursor dentro del texto');
    await page.keyboard.insertText('X');
    await page.keyboard.press('Escape');
    assert.equal(await text.inputValue(), original, 'Escape cancela la edición sin cambiar la celda');
    assert.equal((await activeGridCell(page)).editing, false);
    await text.dblclick();
    assert.equal((await activeGridCell(page)).editing, true);
    await text.fill('Tramo editado');
    await page.keyboard.press('Enter');
    await expectActiveInput(page, 1, 'elemento');
    assert.equal(await text.inputValue(), 'Tramo editado');
    await text.focus();
    await page.keyboard.press('F2');
    await text.fill('Tramo confirmado con Tab');
    await page.keyboard.press('Tab');
    await expectActiveInput(page, 0, 'nps');
    assert.equal(await text.inputValue(), 'Tramo confirmado con Tab');

    const verdict = rows.nth(0).locator('select[data-key="verdict"]');
    await verdict.focus();
    const verdictBefore = await verdict.inputValue();
    await page.keyboard.press('ArrowDown');
    await expectActiveInput(page, 1, 'verdict');
    assert.equal(await verdict.inputValue(), verdictBefore, 'La flecha de navegación no debe cambiar el dictamen');
    await verdict.focus();
    await page.keyboard.press('F2');
    await page.keyboard.press(verdictBefore === 'NO CUMPLE' ? 'ArrowUp' : 'ArrowDown');
    await page.keyboard.press('Enter');
    assert.notEqual(await verdict.inputValue(), verdictBefore, 'El modo edición debe permitir cambiar el selector con teclado');
    await page.evaluate(() => calculateB313());
    assert.notEqual(await verdict.inputValue(), verdictBefore, 'El dictamen elegido con teclado debe conservarse tras calcular');

    const initial = rows.nth(0).locator('[data-key="initial"]');
    await initial.scrollIntoViewIfNeeded();
    await initial.focus();
    await page.keyboard.press('Alt+ArrowDown');
    const menu = rows.nth(0).locator('.b313-nominal-menu');
    await menu.waitFor({ state: 'visible' });
    const search = menu.locator('.b313-nominal-search');
    assert(await search.evaluate(element => element === document.activeElement), 'Abrir el catálogo con teclado debe enfocar su buscador');
    await page.keyboard.type('0.218');
    await page.keyboard.press('Tab');
    assert(await menu.evaluate(element => element.contains(document.activeElement)), 'Tab en el catálogo nominal debe recorrer sus controles, sin saltar a otra celda');
    await page.keyboard.press('Enter');
    assert.equal(await initial.inputValue(), '0.218', 'Enter debe seleccionar una opción del catálogo nominal');
    assert.equal(await menu.isVisible(), false);
    assert.equal(await rows.count(), 3);
    await initial.focus();
    await screenshot(page, 'navegacion-hoja');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('Espesor estructural D.2a completo, edición manual por elemento y recuperación del modo automático', async () => {
  const { page, context, errors } = await openApp();
  try {
    await createCalculationReport(page, 'ESTRUCTURAL-MANUAL', 1);
    const row = page.locator('#b313Rows tr').first();
    const structural = row.locator('[data-key="struct"]');
    const toggle = row.locator('.b313-struct-toggle');
    await page.fill('#b313_last_date', '2026-10-23');
    await page.fill('#b313_build_date', '2000');
    for (const [key, value] of Object.entries({ current: '0.1', initial: '0.2', previous: 'NE', previousYear: '2020' })) {
      await row.locator(`[data-key="${key}"]`).fill(value);
    }
    assert.equal(await structural.evaluate(input => input.readOnly), true);
    assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
    for (const [nps, pressure, expected] of [
      ['0.25', '260.33', 0.055], ['2.5', '104.04', 0.08], ['3.5', '156.18', 0.135],
      ['4.5', '260.33', 0.225], ['6.5', '156.18', 0.19], ['8.5', '433.89', 0.605]
    ]) {
      await row.locator('[data-key="nps"]').fill(nps);
      await page.fill('#b313_pressure_kg', pressure);
      assert.equal(Number(await structural.inputValue()), expected, `El nuevo NPS ${nps} debe usar su fila D.2a`);
    }
    await row.locator('[data-key="nps"]').fill('2.5');
    await page.fill('#b313_pressure_kg', '20.04');
    assert.equal(Number(await structural.inputValue()), 0.055);
    await structural.scrollIntoViewIfNeeded();
    const automatic = await page.evaluate(() => {
      const result = calculateB313()[0];
      return { tb: result.tb, pmpo: result.pmpo, life: result.life, verdict: result.verdict };
    });
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
    assert.equal(await structural.evaluate(input => input.readOnly), false);
    await structural.fill('0.12');
    let result = await page.evaluate(() => {
      const result = calculateB313()[0];
      return { struct: result.struct, required: result.tRequired, alert: result.tAlert, tb: result.tb, pmpo: result.pmpo, life: result.life, verdict: result.verdict };
    });
    assert.equal(result.struct, 0.12);
    assert.equal(result.required, Math.max(result.tb, 0.12));
    assert.equal(result.alert, Math.max(result.tb, 0.12) + 0.02);
    assert.equal(result.verdict, 'Alerta');
    assert.notEqual(result.life, automatic.life);
    assert.equal(result.tb, automatic.tb);
    assert.equal(result.pmpo, automatic.pmpo);

    await row.locator('[data-key="nps"]').fill('5');
    await page.fill('#b313_pressure_kg', '500');
    assert.equal(await structural.inputValue(), '0.12', 'El espesor manual debe sobrevivir al cambio de NPS y presión');
    assert.equal(await page.evaluate(() => calculateB313()[0].struct), 0.12);
    await row.locator('[data-key="nps"]').fill('2.5');
    await page.fill('#b313_pressure_kg', '20.04');
    for (const invalid of ['', '0']) {
      await structural.fill(invalid);
      assert.equal(await structural.getAttribute('aria-invalid'), 'true');
      assert.equal(await structural.inputValue(), invalid, 'Un manual vacío o inválido no debe volver silenciosamente al catálogo');
      const missing = await page.evaluate(() => {
        const result = calculateB313()[0];
        return { struct: Number.isNaN(result.struct), required: Number.isNaN(result.tRequired), alert: Number.isNaN(result.tAlert), life: Number.isNaN(result.life), tbFinite: Number.isFinite(result.tb), verdict: result.verdict };
      });
      assert.deepEqual(missing, { struct: true, required: true, alert: true, life: true, tbFinite: true, verdict: 'Alerta' });
      assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
    }
    await structural.fill('0.12');
    await structural.focus();
    await page.keyboard.press('F2');
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('0.18');
    assert.equal(await page.evaluate(() => calculateB313()[0].struct), 0.18);
    await page.keyboard.press('Escape');
    assert.equal(await structural.inputValue(), '0.12');
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
    assert.equal(await structural.evaluate(input => input.readOnly), false);

    await page.click('#b313Save');
    await page.waitForFunction(() => window.__ipcCalls.some(call => call.method === 'saveDraft' && call.draft.rows[0]?.manualStruct === true && call.draft.rows[0]?.struct === '0.12'));
    const persisted = await page.evaluate(() => window.inimec.getReportB313Draft(1));
    assert.equal(persisted.rows[0].manualStruct, true);
    assert.equal(persisted.rows[0].struct, '0.12');
    await toggle.click();
    assert.equal(await structural.evaluate(input => input.readOnly), true);
    assert.equal(Number(await structural.inputValue()), 0.055, 'Volver a Auto debe usar el NPS y la presión actuales');
    await page.evaluate(draft => applyB313Draft(draft), persisted);
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
    assert.equal(await structural.inputValue(), '0.12');
    assert.equal(await structural.evaluate(input => input.readOnly), false);
    await row.locator('.row-delete').click();
    assert.equal(await page.locator('#b313Rows tr').count(), 0);
    await page.locator('#section-b313 .secondary-menu summary').click();
    await page.click('#b313Undo');
    assert.equal(await page.locator('#b313Rows tr').count(), 1);
    assert.equal(await structural.inputValue(), '0.12');
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.evaluate(() => collectB313Draft().rows[0].manualStruct), true);

    for (const theme of ['light', 'dark']) {
      await chooseTheme(page, theme);
      await structural.scrollIntoViewIfNeeded();
      const bounds = await structural.boundingBox();
      const toggleBounds = await toggle.boundingBox();
      assert(Math.abs(bounds.height - 38) <= 1 && Math.abs(toggleBounds.height - 38) <= 1, 'La edición estructural debe conservar la geometría de las celdas');
      const colors = await renderedColors(structural);
      assert(contrastRatio(colors.foreground, colors.background) >= 4.5);
      await screenshot(page, `estructural-manual-${theme}`);
    }
    const legacy = structuredClone(persisted);
    delete legacy.rows[0].manualStruct;
    legacy.rows[0].struct = '9.99';
    await page.evaluate(draft => applyB313Draft(draft), legacy);
    assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
    assert.equal(await structural.evaluate(input => input.readOnly), true);
    assert.equal(Number(await structural.inputValue()), 0.055, 'Un borrador antiguo debe usar el catálogo y no su caché estructural');
    await structural.focus();
    await page.keyboard.press('Alt+ArrowDown');
    await page.waitForFunction(() => document.querySelector('#b313Rows tr:first-child .b313-struct-toggle')?.getAttribute('aria-pressed') === 'true');
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true', 'La opción manual debe ser accesible desde la celda mediante teclado');
    assert.equal(await structural.evaluate(input => input.readOnly), false);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

async function prepareExcelReport(page, count) {
  await page.click('#startReport');
  await page.fill('[name="numero_reporte"]', `XLSX-${count}`);
  await page.fill('[name="cliente"]', 'Cliente de exportación');
  await page.fill('[name="udc"]', 'UDC-EXCEL');
  await page.fill('[name="nombre_linea"]', 'LÍNEA-EXCEL');
  await page.fill('[name="fecha_reporte"]', '2026-10-26');
  await page.click('#generalesNext');
  await page.evaluate(count => {
    document.querySelector('#b313_pressure_kg').value = '2';
    displayPressurePsi(28.4466);
    document.querySelector('#b313_last_date').value = '2026-10-26';
    document.querySelector('#b313_build_date').value = '2000';
    document.querySelector('#b313Rows').replaceChildren();
    for (let index = 0; index < count; index++) {
      addB313Row({
        no: `E-${String(index + 1).padStart(3, '0')}`, elemento: `Elemento ${index + 1}`,
        nps: '2', od: '2.375', nivel: '1', material: 'A-106 Gr. B and A-234 Gr. WPB', smys: '20000',
        e: '1', initial: '0.154', previous: 'NE', current: '0.1', technique: 'ME',
        previousYear: '2020', buildYear: '2000',
        ...(index === 0 ? { manualStruct: true, struct: '0.12' } : {})
      });
    }
    calculateB313();
    showSection('b313');
    window.__htmlPrintCalls = 0;
    window.print = () => { window.__htmlPrintCalls++; };
  }, count);
}

test('La exportación envía todos los elementos y pagina la plantilla en grupos de 15, incluso con la tabla filtrada', async () => {
  const { page, context, errors } = await openApp();
  try {
    await prepareExcelReport(page, 25);
    await filterColumnValue(page, 'b313Table', 'DICTAMEN', 'Alerta');
    assert.equal(await page.locator('#b313Rows tr:visible').count(), 1);
    await page.evaluate(() => showSection('preview'));
    await expectSection(page, 'preview');
    assert.equal(await page.locator('#reportPreviewPages > article').count(), 2, '25 elementos deben distribuirse en dos copias de la plantilla');
    const pages = page.locator('#reportPreviewPages > article');
    for (let index = 0; index < 2; index++) {
      assert.equal(await pages.nth(index).locator('tr[data-element-row]').count(), 15);
      assert.equal(await pages.nth(index).locator('[data-excel-cell="O28"]').count(), 1, 'La vista conserva las direcciones de la plantilla original');
      assert.equal(await pages.nth(index).locator('[data-excel-cell="X28"]').getAttribute('colspan'), '2', 'El dictamen conserva la combinación X:Y de Excel');
    }
    assert.match(await pages.nth(0).innerText(), /E-015/);
    assert.doesNotMatch(await pages.nth(0).innerText(), /E-016/);
    assert.match(await pages.nth(1).innerText(), /E-016/);
    assert.match(await pages.nth(1).innerText(), /E-025/);
    await page.locator('#templateFields').evaluate(element => {
      const details = element.closest('details') || element.querySelector('details');
      if (details) details.open = true;
    });
    await page.fill('[data-template-field="orden_compra"]', 'OC-EXCEL-01');
    await page.locator('#templateFooterFields').evaluate(element => { element.open = true; });
    await page.evaluate(() => showSection('firmantes'));
    await page.evaluate(async () => { const {id} = await window.inimec.saveSignerPerson({nombre:'Ana de prueba',puesto:'Inspectora',empresa:'INIMEC',rol:'realizo'}); await loadSignerCatalog(); selectedSigners.realizo=id; renderSignerSelectors(); });
    await page.evaluate(async () => { await saveReportData(); showSection('preview'); });
    const draft = await page.evaluate(() => collectB313Draft());
    assert.equal(draft.template.orden_compra, 'OC-EXCEL-01');
    assert.equal(await page.evaluate(() => reportSignatures().realizo.name), 'Ana de prueba');
    await page.evaluate(draft => { applyB313Draft(draft); refreshPreview(); }, draft);
    assert.equal(await page.locator('[data-template-field="orden_compra"]').inputValue(), 'OC-EXCEL-01');
    await page.evaluate(() => showSection('b313'));
    await filterColumnValue(page, 'b313Table', 'DICTAMEN', 'Alerta');
    assert.equal(await page.locator('#b313Rows tr:visible').count(), 1);
    await page.evaluate(() => showSection('preview'));
    await page.click('#printReport');
    await page.waitForFunction(() => window.__ipcCalls.some(call => call.method === 'exportReport'));
    const exported = await page.evaluate(() => window.__ipcCalls.find(call => call.method === 'exportReport').payload);
    assert.equal(exported.elements.length, 25, 'Exportar no debe limitarse a las filas visibles por filtro');
    assert.deepEqual(exported.elements.map(element => element.no), Array.from({ length: 25 }, (_, index) => `E-${String(index + 1).padStart(3, '0')}`));
    assert.equal(exported.report.numero_reporte, 'XLSX-25');
    assert.equal(exported.report.cliente, 'Cliente de exportación');
    assert.equal(exported.report.udc, 'UDC-EXCEL');
    assert.equal(exported.report.orden_compra, 'OC-EXCEL-01');
    assert.equal(exported.signatures.realizo.name, 'Ana de prueba');
    assert.equal(exported.elements[0].struct, 0.12, 'El Excel recibe el espesor manual que realmente se calculó');
    assert.equal(exported.elements[0].current, 0.1);
    assert.equal(exported.elements[0].verdict, 'Alerta');
    assert(Number.isFinite(exported.elements[0].pmpo));
    assert.equal(Number(await page.locator('#reportPreview [data-excel-cell="J46"]').innerText()), Number(exported.elements[0].pmpoKg.toFixed(2)), 'La observación enlazada a W28 también debe verse en la celda J46 original');
    assert.equal(await page.evaluate(() => window.__htmlPrintCalls), 0, 'Guardar el Excel no debe imprimir ni generar PDF');
    assert.equal(await page.locator('#openExcel').isEnabled(), true);
    assert.equal(await page.locator('#openPdf').count(), 0);
    await page.click('#openExcel');
    assert.deepEqual(await page.evaluate(() => window.__ipcCalls.filter(call => call.method === 'openExportedFile').map(call => call.kind)), ['xlsx']);
    await page.evaluate(() => {
      document.querySelector('#b313Rows').replaceChildren();
      for (let index = 0; index < 45; index++) addB313Row({ no: `E-${index + 1}`, elemento: `Elemento ${index + 1}`, nps: '2', material: 'A-106 Gr. B and A-234 Gr. WPB', current: '0.1', previous: 'NE' });
      calculateB313();
      refreshPreview();
    });
    assert.equal(await page.locator('#reportPreviewPages > article').count(), 3, '45 elementos deben distribuirse en tres hojas');
    assert.equal(await page.locator('#reportPreviewPages > article').last().locator('tr[data-element-row]').count(), 15);
    await page.click('#printReport');
    await page.waitForFunction(() => window.__ipcCalls.filter(call => call.method === 'exportReport').length === 2);
    assert.equal(await page.evaluate(() => window.__ipcCalls.filter(call => call.method === 'exportReport').at(-1).payload.elements.length), 45);
    await page.click('#toggleSidebar');
    await page.click('.nav-item[data-section="inicio"]');
    await page.click('#startReport');
    assert.equal(await page.locator('[data-template-field="orden_compra"]').inputValue(), '', 'Los datos de Excel no deben pasar a otro reporte nuevo');
    assert.equal(await page.evaluate(() => reportSignatures().realizo.name), '');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('Cancelar, fallar y guardar el Excel se informan sin ofrecer PDF ni pedir conversores', async () => {
  const { page, context, errors } = await openApp();
  try {
    await prepareExcelReport(page, 1);
    await page.evaluate(() => showSection('preview'));
    await page.evaluate(() => { window.__exportResult = { canceled: true }; });
    await page.click('#printReport');
    await page.waitForFunction(() => /cancel/i.test(document.querySelector('#exportStatus').textContent));
    assert.equal(await page.locator('#openExcel').isEnabled(), false);
    assert.equal(await page.locator('#openPdf').count(), 0);
    await page.evaluate(() => { window.__exportFailure = true; });
    await page.click('#printReport');
    await page.waitForFunction(() => document.querySelector('#exportStatus').textContent.includes('Falló la exportación de prueba'));
    assert.equal(await page.locator('#openExcel').isEnabled(), false);
    await page.evaluate(() => {
      window.__exportFailure = false;
      window.__exportResult = { canceled: false, xlsxPath: '/prueba/reporte.xlsx' };
    });
    await page.click('#printReport');
    await page.waitForFunction(() => document.querySelector('#exportStatus').textContent.includes('/prueba/reporte.xlsx'));
    assert.equal(await page.locator('#openExcel').isEnabled(), true);
    assert.doesNotMatch(await page.locator('#exportStatus').innerText(), /PDF|LibreOffice|conversor/i);
    assert.equal(await page.evaluate(() => window.__htmlPrintCalls), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

const templateHeaderKeys = [
  'numero_reporte', 'fecha_reporte', 'cliente', 'orden_trabajo', 'udc',
  'norma_referencia', 'nombre_linea', 'orden_compra', 'instalacion',
  'localizacion', 'fluido_servicio', 'descripcion_obra', 'area_contractual',
  'diametro_nominal_nps', 'pressureKg', 'pressurePsi', 'temperatureC',
  'temperatureF', 'anio_construccion'
];

test('Datos generales y Completar datos de la plantilla comparten solo los campos del encabezado y se sincronizan', async () => {
  const { page, context, errors } = await openApp();
  try {
    await page.click('#startReport');
    const generalKeys = await page.locator('#reportForm [data-header-field]').evaluateAll(fields => fields.map(field => field.dataset.headerField));
    const correctionKeys = await page.locator('#templateFields [data-template-field]').evaluateAll(fields => fields.map(field => field.dataset.templateField));
    assert.deepEqual(generalKeys.slice().sort(), templateHeaderKeys.slice().sort());
    assert.deepEqual(correctionKeys.slice().sort(), generalKeys.slice().sort(), 'El desplegable debe permitir corregir todos los datos del encabezado');
    const captureNames = await page.locator('#reportForm input[name], #reportForm textarea[name], #reportForm select[name]').evaluateAll(fields => fields.filter(field => field.type !== 'hidden').map(field => field.name));
    assert.deepEqual(captureNames.slice().sort(), templateHeaderKeys.slice().sort(), 'No deben pedirse obra, contrato, TAG, fechas ajenas al encabezado ni firmas en Datos generales');
    const values = {
      numero_reporte: 'CABECERA-001', fecha_reporte: '2026-10-26', cliente: 'Cliente cabecera',
      orden_trabajo: 'OT-111', udc: 'UDC-111', norma_referencia: 'ASME B31.3',
      nombre_linea: 'LÍNEA DE ENSAYO', orden_compra: 'OC-222', instalacion: 'Instalación norte',
      localizacion: 'Área 2', descripcion_obra: 'Descripción del encabezado',
      area_contractual: 'AC-3', diametro_nominal_nps: '2', pressureKg: '2', temperatureC: '100',
      anio_construccion: '2000'
    };
    for (const [key, value] of Object.entries(values)) await page.fill(`#reportForm [data-header-field="${key}"]`, value);
    await page.locator('#reportForm [data-header-field="pressureKg"]').press('Tab');
    assert.equal(await page.locator('#reportForm [data-header-field="pressurePsi"]').inputValue(), '28.45');
    assert.equal(Number(await page.locator('#reportForm [data-header-field="temperatureF"]').inputValue()), 212);
    assert.equal(await page.locator('#b313_pressure_kg').inputValue(), '2');
    assert.equal(await page.locator('#b313_build_date').inputValue(), '2000');
    await page.click('#generalesNext');
    await expectSection(page, 'catalogo');
    await page.evaluate(() => showSection('preview'));
    await page.locator('#templateFields').evaluate(element => { element.open = true; });
    for (const key of templateHeaderKeys) {
      assert.equal(
        await page.locator(`#templateFields [data-template-field="${key}"]`).inputValue(),
        await page.locator(`#reportForm [data-header-field="${key}"]`).inputValue(),
        `El campo ${key} debe tener el mismo valor en ambas pantallas`
      );
    }
    assert.equal(await page.locator('#reportPreview [data-excel-cell="E8"]').innerText(), 'CABECERA-001');
    assert.equal(await page.locator('#reportPreview [data-excel-cell="D9"]').innerText(), 'Cliente cabecera');
    assert.equal(await page.locator('#reportPreview [data-excel-cell="T10"]').innerText(), 'OC-222');
    await page.fill('#templateFields [data-template-field="cliente"]', 'Cliente corregido');
    await page.fill('#templateFields [data-template-field="numero_reporte"]', 'CABECERA-EDITADA');
    await page.fill('#templateFields [data-template-field="orden_compra"]', '');
    await page.fill('#templateFields [data-template-field="pressureKg"]', String(100.12 / 14.2233));
    await page.fill('#templateFields [data-template-field="temperatureC"]', '80');
    assert.equal(await page.locator('#reportForm [data-header-field="cliente"]').inputValue(), 'Cliente corregido');
    assert.equal(await page.locator('#reportForm [data-header-field="numero_reporte"]').inputValue(), 'CABECERA-EDITADA');
    assert.equal(await page.locator('#reportForm [data-header-field="orden_compra"]').inputValue(), '');
    assert.equal(Number(await page.locator('#reportForm [data-header-field="temperatureC"]').inputValue()), 80);
    assert(Math.abs(Number(await page.locator('#reportForm [data-header-field="pressureKg"]').inputValue()) - 100.12 / 14.2233) < 1e-8);
    assert.equal(await page.locator('#reportPreview [data-excel-cell="D9"]').innerText(), 'Cliente corregido');
    assert.equal(await page.locator('#reportPreview [data-excel-cell="T10"]').innerText(), '');
    const payload = await page.evaluate(() => buildReportExportPayload());
    assert.equal(payload.report.numero_reporte, 'CABECERA-EDITADA');
    assert.equal(payload.report.orden_compra, '');
    assert.equal(payload.operation.fluido_servicio, '');
    assert(Math.abs(payload.parameters.pressurePsi - 100.12) < 1e-10);
    assert.equal(Number(payload.equipment.diametro_nominal_nps), 2);
    await screenshot(page, 'plantilla-excel-encabezado');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('Las correcciones del encabezado se recuperan del borrador sin borrar datos heredados del reporte', async () => {
  const { page, context, errors } = await openApp();
  try {
    const id = await page.evaluate(async () => {
      const result = await window.inimec.saveReport({
        report: {
          numero_reporte: 'HEREDADO-001', cliente: 'Cliente anterior', orden_servicio: 'OT-ANTIGUA',
          obra: 'Obra histórica', contrato_numero: 'CONTRATO-ANTERIOR', tag_sap: 'TAG-LEGADO',
          fecha_inspeccion_previa: '2020-01-01', estado: 'APROBADO',
          fecha_reporte: '2026-10-26', anio_construccion: '1990'
        },
        equipment: { identificador_equipo: 'EQ-LEGADO', especificacion_material: 'Material conservado' },
        operation: { notas: 'Notas conservadas', unidad_temperatura: 'C', temperatura_operacion: '25' }
      });
      await window.inimec.updateReportWorkflow({reportId:result.id,event:'exported'});
      await openReport(result.id);
      return result.id;
    });
    await expectSection(page, 'generales');
    assert.equal(await page.locator('#reportForm [data-header-field="orden_trabajo"]').inputValue(), 'OT-ANTIGUA');
    await page.fill('#reportForm [data-header-field="orden_compra"]', 'OC-NUEVA');
    await page.fill('#reportForm [data-header-field="instalacion"]', 'Instalación nueva');
    await page.fill('#reportForm [data-header-field="pressureKg"]', '3.5');
    await page.fill('#reportForm [data-header-field="anio_construccion"]', '2005');
    await page.click('#generalesNext');
    const firstSavedHeader = await page.evaluate(() => window.__ipcCalls.filter(call => call.method === 'saveDraft').at(-1).draft.template);
    assert.equal(firstSavedHeader.orden_compra, 'OC-NUEVA', 'Guardar Datos generales debe conservar inmediatamente los campos sin columna propia');
    await page.evaluate(() => showSection('preview'));
    await page.locator('#templateFields').evaluate(element => { element.open = true; });
    await page.fill('#templateFields [data-template-field="cliente"]', 'Cliente actualizado al final');
    await page.fill('#templateFields [data-template-field="orden_trabajo"]', '');
    await page.fill('#templateFields [data-template-field="localizacion"]', 'Localización final');
    await page.evaluate(async () => {
      const assertSaved = await saveReportData();
      if (!assertSaved) throw new Error('No se pudo guardar el reporte de prueba');
      await saveB313DraftToDatabase();
    });
    const saved = await page.evaluate(() => window.__ipcCalls.filter(call => call.method === 'saveReport').at(-1).data);
    assert.equal(saved.report.obra, 'Obra histórica');
    assert.equal(saved.report.contrato_numero, 'CONTRATO-ANTERIOR');
    assert.equal(saved.report.tag_sap, 'TAG-LEGADO');
    assert.equal(saved.report.fecha_inspeccion_previa, '2020-01-01');
    assert.equal(saved.report.estado, 'APROBADO');
    assert.equal(saved.equipment.especificacion_material, 'Material conservado');
    assert.equal(saved.operation.notas, 'Notas conservadas');
    // Simula columnas históricas: orden_compra y las claves de interfaz solo están en el JSON del borrador.
    await page.evaluate(() => {
      const originalGet = window.inimec.getReport;
      window.inimec.getReport = async reportId => {
        const data = await originalGet(reportId);
        for (const key of ['orden_compra', 'pressureKg', 'pressurePsi', 'temperatureC', 'temperatureF']) delete data.report[key];
        return data;
      };
    });
    await page.evaluate(async id => { await openReport(id); }, id);
    assert.equal(await page.locator('#reportForm [data-header-field="cliente"]').inputValue(), 'Cliente actualizado al final');
    assert.equal(await page.locator('#reportForm [data-header-field="orden_compra"]').inputValue(), 'OC-NUEVA');
    assert.equal(await page.locator('#reportForm [data-header-field="orden_trabajo"]').inputValue(), '', 'Un dato borrado no debe reaparecer desde el alias anterior');
    assert.equal(await page.locator('#reportForm [data-header-field="instalacion"]').inputValue(), 'Instalación nueva');
    assert.equal(await page.locator('#reportForm [data-header-field="localizacion"]').inputValue(), 'Localización final');
    assert.equal(await page.locator('#reportForm [data-header-field="pressureKg"]').inputValue(), '3.5');
    assert.equal(await page.locator('#reportForm [data-header-field="anio_construccion"]').inputValue(), '2005');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('Un reporte anterior sin borrador conserva la precisión de PSI al mostrar el encabezado', async () => {
  const { page, context, errors } = await openApp();
  try {
    await page.click('#startReport');
    await page.evaluate(() => {
      hydrateTemplateHeaderFromRecord({ numero_reporte: 'ANTERIOR-PSI' }, {}, { presion_operacion: '2', unidad_presion: 'kg/cm2', presion_operacion_psi: '28.4466' });
      applyB313Draft(null);
    });
    assert.equal(await page.locator('#reportForm [data-header-field="pressurePsi"]').inputValue(), '28.45');
    assert.equal(await page.evaluate(() => readPressurePsi()), 28.4466);
    assert.equal(await page.evaluate(() => buildReportExportPayload().parameters.pressurePsi), 28.4466);
    await page.fill('#reportForm [data-header-field="diametro_nominal_nps"]', '1 1/2');
    assert.equal(await page.evaluate(() => readEquipment().diametro_nominal_nps), 1.5, 'Las fracciones de NPS deben llegar como número al guardado existente');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('Menú de módulos, pasos directos, firmantes por reporte y filtros combinados sin modificar datos', async () => {
  const { page, context, errors } = await openApp();
  try {
    assert.deepEqual(await page.locator('#appSidebar .nav-item:not([hidden])').allTextContents(), ['Inicio', 'Firmantes', 'Ayuda', 'Configuración']);
    await prepareExcelReport(page, 3);
    await page.locator('#section-b313 [data-report-step="generales"]').click();
    await expectSection(page, 'generales');
    await page.locator('#section-generales [data-report-step="b313"]').click();
    await expectSection(page, 'b313');
    assert.equal(await page.locator('#section-b313 [data-report-step="b313"]').getAttribute('aria-current'), 'step');
    const before = await page.evaluate(() => ({ rows: collectB313Draft().rows, results: baseCalculateB313().map(r => [r.tb,r.vcS,r.vcL,r.life,r.nextDate,r.retireDate,r.pmpo,r.verdict]) }));
    const labels = ['No.', 'ELEMENTO', 'D (NPS, pulg.)'];
    const queries = ['E-00', 'eLeMeNtO 2', '2'];
    for(let i=0;i<labels.length;i++) await filterColumnText(page, 'b313Table', labels[i], queries[i]);
    assert.equal(await page.locator('#b313Rows tr:visible').count(), 1);
    assert.equal(await page.locator('#b313Rows tr:visible [data-key="no"]').inputValue(), 'E-002');
    const after = await page.evaluate(() => ({ rows: collectB313Draft().rows, results: baseCalculateB313().map(r => [r.tb,r.vcS,r.vcL,r.life,r.nextDate,r.retireDate,r.pmpo,r.verdict]) }));
    assert.deepEqual(after, before);
    await page.click('#b313ResetFilters');
    assert.equal(await page.locator('#b313Rows tr:visible').count(), 3);
    await page.click('#toggleSidebar'); await page.click('[data-section="firmantes"]');
    await page.evaluate(async () => {
      for (const role of signerRoles) { const {id}=await window.inimec.saveSignerPerson({nombre:`${role} nombre`,puesto:`${role} puesto`,empresa:`${role} empresa`,rol:role}); selectedSigners[role]=id; }
      await loadSignerCatalog(); await saveReportData();
    });
    await page.evaluate(async () => { await openReport(currentReportId); showSection('preview'); });
    for(const [col,role] of [['C','realizo'],['J','reviso'],['P','aprobo'],['U','recibe']]) {
      for(const [row,part] of [[54,'nombre'],[55,'puesto'],[56,'empresa']]) assert.equal(await page.locator(`#reportPreview [data-excel-cell="${col}${row}"]`).innerText(), `${role} ${part}`);
    }
    assert.equal(await page.locator('#reportPreview [data-excel-cell="P51"]').innerText(), 'APROBÓ:');
    await page.emulateMedia({media:'print'});
    assert.equal(await page.locator('#reportPreview [data-excel-cell="U56"]').isVisible(), true);
    await page.emulateMedia({media:'screen'});
    await page.evaluate(() => resetEditor());
    assert.equal(await page.evaluate(() => reportSignatures().realizo.name), '');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('Catálogo global CRUD, selección por rol y reporte independiente con HOJA en blanco', async () => {
  const {page,context,errors}=await openApp();
  try {
    await page.click('#toggleSidebar'); await page.click('[data-section="firmantes"]');
    assert.equal(await page.evaluate(()=>currentReportId), null);
    for (const [nombre,rol] of [['Ana','realizo'],['Beto','realizo'],['Celia','reviso']]) {
      await page.fill('#signerCatalogForm [name="nombre"]', nombre);
      await page.fill('#signerCatalogForm [name="puesto"]', 'Inspector');
      await page.fill('#signerCatalogForm [name="empresa"]', 'INIMEC');
      await page.selectOption('#signerCatalogForm [name="rol"]', rol);
      await page.click('#signerCatalogForm button[type="submit"]');
      await page.waitForFunction(n=>[...document.querySelectorAll('#signerCatalogRows td')].some(c=>c.textContent===n),nombre);
    }
    await page.click('[data-edit-person="1"]');
    await page.fill('#signerCatalogForm [name="nombre"]','Ana editada');
    await page.click('#signerCatalogForm button[type="submit"]');
    await page.waitForFunction(()=>document.querySelector('#signerCatalogRows').textContent.includes('Ana editada'));
    await page.evaluate(()=>showSection('inicio')); await prepareExcelReport(page,1);
    await page.click('#section-b313 [data-report-step="seleccion-firmantes"]');
    assert.equal(await page.locator('#section-b313 [data-report-step="seleccion-firmantes"]').getAttribute('aria-current'),'step');
    assert.equal(await page.locator('[data-signer-role="realizo"] option').count(),3);
    assert.equal(await page.locator('[data-signer-role="reviso"] option').count(),2);
    await page.selectOption('[data-signer-role="realizo"]','1');
    await page.evaluate(()=>signatureSaveQueue);
    await page.click('#signersNext'); await expectSection(page,'preview');
    assert.equal(await page.locator('#reportPreview [data-excel-cell="C54"]').innerText(),'Ana editada');
    assert.equal(await page.locator('#reportPreview [data-excel-cell="J54"]').innerText(),'');
    for(const cell of ['V8','Y8']) assert.equal(await page.locator(`#reportPreview [data-excel-cell="${cell}"]`).innerText(),'');
    await page.evaluate(async()=>{ await openReport(currentReportId); showSection('b313'); });
    assert.equal(await page.locator('[data-signer-role="realizo"]').inputValue(),'1');
    await page.evaluate(()=>showSection('firmantes'));
    page.once('dialog', dialog=>dialog.accept()); await page.click('[data-delete-person="1"]');
    await page.waitForFunction(()=>!document.querySelector('[data-delete-person="1"]'));
    await page.evaluate(()=>showSection('preview'));
    assert.equal(await page.locator('#reportPreview [data-excel-cell="C54"]').innerText(),'Ana editada');
    await page.evaluate(()=>resetEditor());
    assert.equal(await page.locator('[data-signer-role="realizo"]').inputValue(),'');
    const labels=await page.locator('#generalHeaderFields label:visible').evaluateAll(nodes=>nodes.map(n=>n.firstChild.textContent.trim()));
    assert.deepEqual(labels,['REPORTE No.:','CLIENTE:','NOMBRE DE LA LÍNEA:','INSTALACIÓN:','DESCRIPCIÓN DE LA OBRA:','DIÁMETRO NOMINAL:','ORDEN DE TRABAJO:','PRESIÓN MAX. DE OPERACIÓN:','LOCALIZACIÓN:','UDC:','TEMP. MAX. DE OPERACIÓN:','FECHA:','NORMA DE REFERENCIA:','ORDEN DE COMPRA:','AÑO DE CONSTRUCCIÓN:','ÁREA CONTRACTUAL:']);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
});

test('Ediciones de años recalculan solamente su fila, equivalen al cálculo completo y el orden es numérico',async()=>{
  const {page,context,errors}=await openApp();
  try {
    await prepareExcelReport(page,3);
    await page.fill('#b313_prev_date','2020');
    await page.locator('#b313_prev_date').press('Tab');
    await page.evaluate(()=>{ baseCalculateB313(); window.__originalEngine=calculateB313Element; window.__engineCalls=[]; calculateB313Element=(v,p)=>{window.__engineCalls.push(v.no);return window.__originalEngine(v,p);}; });
    const row=page.locator('#b313Rows tr').nth(1);
    const others=await page.evaluate(()=>[...document.querySelectorAll('#b313Rows tr')].filter((_,i)=>i!==1).map(row=>[...row.querySelectorAll('[data-result]')].map(cell=>cell.textContent)));
    for(const [key,value] of [['buildYear','1995'],['previousYear','2018'],['buildYear',''],['previousYear','']]) {
      await page.evaluate(()=>{window.__engineCalls=[];});
      await row.locator(`[data-key="${key}"]`).fill(value);
      const calls=await page.evaluate(()=>window.__engineCalls);
      assert(calls.length>0); assert(calls.every(no=>no==='E-002'),JSON.stringify(calls));
      const check=await page.evaluate(()=>{
        const row=document.querySelectorAll('#b313Rows tr')[1];
        const pick=r=>[r.tb,r.vcS,r.vcL,r.life,r.nextDate,r.retireDate,r.pmpo,r.verdict];
        const partial=pick(b313ResultCache.get(row).result);
        return {partial, full:pick(baseCalculateB313()[1])};
      });
      assert.deepEqual(check.partial,check.full);
    }
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#b313Rows tr')].filter((_,i)=>i!==1).map(row=>[...row.querySelectorAll('[data-result]')].map(cell=>cell.textContent))),others);
    await page.evaluate(()=>{calculateB313Element=window.__originalEngine; for(const no of ['E-10','E-9','E-7','E-4'])addB313Row({no});});
    const numbers=()=>page.locator('#b313Rows [data-key="no"]').evaluateAll(inputs=>inputs.map(i=>i.value));
    assert.deepEqual(await numbers(),['E-001','E-002','E-003','E-4','E-7','E-9','E-10']);
    await page.locator('#b313Rows tr').nth(4).evaluate(row=>{row.dataset.testRow='renumber';});
    await page.locator('[data-test-row="renumber"] [data-key="no"]').fill('E-2');
    assert.deepEqual(await numbers(),['E-001','E-002','E-2','E-003','E-4','E-9','E-10']);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
});

test('Filtros por columna: selección múltiple, Aplicar/Cancelar, teclado, vacíos y persistencia sin cambiar cálculos', async () => {
  const {page,context,errors}=await openApp({viewport:{width:1100,height:900}});
  try {
    await prepareExcelReport(page,3);
    const original=await page.evaluate(()=>JSON.stringify(collectB313Draft().rows));
    const toolbar=page.locator('[data-filter-table="b313Table"]');
    let popup=await openColumnFilter(page,'b313Table','No.');
    await popup.getByRole('searchbox').fill('E-002');
    assert.equal(await page.locator('#b313Rows tr:visible').count(),3,'Buscar en el menú todavía no cambia la tabla');
    await popup.getByRole('button',{name:'Cancelar',exact:true}).click();
    assert.equal(await page.locator('#b313Rows tr:visible').count(),3);
    popup=await openColumnFilter(page,'b313Table','No.');
    await popup.getByLabel('Seleccionar todos los resultados',{exact:true}).uncheck();
    await popup.getByLabel('E-001',{exact:true}).check();
    await popup.getByLabel('E-003',{exact:true}).check();
    await popup.getByRole('button',{name:'Aplicar',exact:true}).click();
    assert.equal(await page.locator('#b313Rows tr:visible').count(),2);
    assert.equal(await toolbar.locator('.filter-chip').count(),1);
    popup=await openColumnFilter(page,'b313Table','No.');
    await popup.getByRole('searchbox').fill('NO EXISTE');
    await popup.getByRole('searchbox').press('Escape');
    assert.equal(await page.locator('#b313Rows tr:visible').count(),2,'Escape cancela los cambios pendientes');
    await filterColumnText(page,'b313Table','No.','NO EXISTE');
    assert.equal(await toolbar.locator('.filter-empty').isVisible(),true);
    await toolbar.locator('[data-empty-clear]').click();
    assert.equal(await page.locator('#b313Rows tr:visible').count(),3);
    await filterColumnValue(page,'b313Table','No.','E-002');
    await page.evaluate(()=>showSection('inicio'));
    await page.evaluate(()=>showSection('b313'));
    assert.equal(await page.locator('#b313Rows tr:visible').count(),1);
    await toolbar.locator('.filter-chip').click();
    assert.equal(await page.locator('#b313Rows tr:visible').count(),3);
    assert.equal(await page.evaluate(()=>JSON.stringify(collectB313Draft().rows)),original);
    for (const theme of ['light','dark']) {
      await chooseTheme(page,theme);
      await page.evaluate(()=>showSection('b313'));
      await page.locator('[data-filter-table="b313Table"]').scrollIntoViewIfNeeded();
      const menu=await openColumnFilter(page,'b313Table','No.');
      await screenshot(page,`filtros-columna-${theme}`,false);
      await menu.getByRole('searchbox').press('Escape');
    }
    await page.evaluate(async()=>{
      showSection('catalogo');await loadB313Catalog();
      const body=document.querySelector('#catalogTable tbody');body.replaceChildren();
      for(const [no,name,nps,material] of [['E-1','Tubo',2,'Acero'],['E-2','tubo',2,''],['E-3','Codo',4,'Acero'],['E-4','Tubo',2,'Acero']])body.append(catalogRow({no_elemento:no,elemento:name,diametro_nominal_pulg:nps,especificacion_material:material}));
      updateCatalogCount();
    });
    await filterColumnValue(page,'catalogTable','Espec. de Material','(Vacías)');
    assert.equal(await page.locator('#catalogTable tbody tr:visible [data-field="no_elemento"]').inputValue(),'E-2');
    await page.click('#catalogResetFilters');
    for(const [label,query] of [['No.','e-'],['Elemento','TuBo'],['D (Pulg.)','2'],['Espec. de Material','acer']])await filterColumnText(page,'catalogTable',label,query);
    assert.equal(await page.locator('#catalogTable tbody tr:visible').count(),2);
    await page.locator('#catalogTable tbody tr:visible [data-field="elemento"]').first().focus();await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.closest('tr').querySelector('[data-field="no_elemento"]').value),'E-4');
    await page.click('#continueB313');
    assert.equal(await page.evaluate(()=>window.inimec.listReportB313Catalog(currentReportId).then(rows=>rows.length)),4);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
});

test('Login: contraseña visible/oculta, temas, errores y cierre sin reiniciar Electron',async()=>{
 const {page,context,errors}=await openApp({signedIn:false});
 try{
  assert.equal(await page.locator('#startReport').isVisible(),false);
  await page.fill('#loginForm [name="username"]','prueba');
  await page.fill('#loginPassword','incorrecta');
  await page.click('#togglePassword');assert.equal(await page.locator('#loginPassword').getAttribute('type'),'text');
  await page.click('#togglePassword');assert.equal(await page.locator('#loginPassword').getAttribute('type'),'password');
  await page.click('#loginForm button[type="submit"]');assert.match(await page.locator('#loginMessage').innerText(),/incorrectos/);
  await page.evaluate(()=>applyTheme('light'));await screenshot(page,'login-claro');
  await page.evaluate(()=>applyTheme('dark'));await screenshot(page,'login-oscuro');
  await page.fill('#loginPassword','Prueba-12345');await page.click('#loginForm button[type="submit"]');
  await expectSection(page,'inicio');assert.equal(await page.locator('#activeUserRole').innerText(),'CAPTURISTA');
  await page.evaluate(()=>window.__sameDocument=true);
  await page.locator('.user-menu summary').click();await page.click('#logoutButton');await page.click('#confirmLogout');
  await page.waitForFunction(()=>!document.querySelector('#loginForm').hidden);
  assert.equal(await page.locator('#startReport').isVisible(),false);
  assert.equal(await page.evaluate(()=>window.inimecUser),null);
  assert.equal(await page.evaluate(()=>window.__sameDocument),true,'Cerrar sesión no depende de una recarga');
  for(let i=0;i<2;i++){
    await page.fill('#loginForm [name="username"]','prueba');await page.fill('#loginPassword','Prueba-12345');
    await page.click('#loginForm button[type="submit"]');await expectSection(page,'inicio');
    await page.locator('.user-menu summary').click();await page.click('#logoutButton');await page.click('#confirmLogout');
    await page.waitForFunction(()=>!document.querySelector('#loginForm').hidden);
    assert.equal(await page.locator('#loginForm button[type="submit"]').isEnabled(),true);
  }
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(key=>/token|password|session/i.test(key))),false);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('Contraseña temporal bloquea módulos hasta el cambio obligatorio',async()=>{
 const {page,context,errors}=await openApp({mustChangePassword:true});
 try{
  assert.equal(await page.locator('#passwordForm').isVisible(),true);
  assert.equal(await page.locator('#startReport').isVisible(),false);
  assert.equal(await page.locator('#cancelPasswordChange').isVisible(),false);
  await page.fill('#passwordForm [name="currentPassword"]','Temp-12345');
  await page.fill('#passwordForm [name="password"]','Nueva-12345');
  await page.fill('#passwordForm [name="confirmation"]','Nueva-12345');
  await page.click('#passwordForm button[type="submit"]');
  await page.waitForFunction(()=>!document.querySelector('#loginForm').hidden);
  assert.match(await page.locator('#authMessage').innerText(),/actualizada/);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('ADMIN administra usuarios; LECTURA conserva filtros y consulta sin habilitar edición',async()=>{
 const {page,context,errors}=await openApp({authRole:'ADMIN'});
 try{
  await page.click('#toggleSidebar');await page.click('[data-section="usuarios"]');await expectSection(page,'usuarios');
  await page.waitForFunction(()=>document.querySelector('#userRows').children.length>0);
  await page.click('[data-edit-user="1"]');assert.equal(await page.locator('#userForm [name="username"]').inputValue(),'prueba');
  page.once('dialog', dialog => dialog.accept());
  await page.click('[data-reset-user="1"]');
  await page.waitForFunction(()=>window.__ipcCalls.some(c=>c.method==='resetUserAccess'));
  assert.equal(await page.locator('#resetAccessForm').count(),0);
  await page.evaluate(()=>showSection('inicio'));await prepareExcelReport(page,3);
  await page.evaluate(()=>{window.inimecUser.role='LECTURA';reportRecord.autor_usuario_id=99;applyPermissions();});
  assert.equal(await page.locator('#b313Rows [data-key="average"]').first().isDisabled(),true);
  assert.equal(await page.locator('#b313AddRow').isDisabled(),true);
  await filterColumnText(page,'b313Table','No.','E-002');assert.equal(await page.locator('#b313Rows tr:visible').count(),1);
  await page.evaluate(()=>showSection('preview'));assert.equal(await page.locator('#printReport').isDisabled(),true);
  assert.equal(await page.locator('[data-section="usuarios"]').isVisible(),false);
  const calls=await page.evaluate(()=>window.__ipcCalls.length);
  await page.evaluate(()=>{saveB313Draft();scheduleB313Save();});
  assert.equal(await page.evaluate(()=>window.__ipcCalls.length),calls);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Expiración devuelve al login y elimina datos del reporte de la interfaz',async()=>{
 const {page,context,errors}=await openApp();
 try{
  await prepareExcelReport(page,2);
  await page.evaluate(()=>{sessionStorage.setItem('__mock_logout','1');window.inimec.sessionStatus=async()=>{throw new Error('AUTH_EXPIRED');};refreshSession();});
  await page.waitForFunction(()=>!document.querySelector('#loginForm').hidden);
  assert.equal(await page.locator('#b313Rows tr').count(),0);
  assert.equal(await page.evaluate(()=>currentReportId),null);
  assert.match(await page.locator('#authMessage').innerText(),/expiró/);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Invitación desde ADMIN y activación desde login con contraseña de 8–12 caracteres',async()=>{
 const {page,context,errors}=await openApp({authRole:'ADMIN'});
 try {
  await page.evaluate(()=>showSection('usuarios'));
  await page.fill('#userForm [name="name"]','Nuevo usuario');
  await page.fill('#userForm [name="username"]','nuevo');
  await page.fill('#userForm [name="email"]','nuevo@example.test');
  await page.click('#inviteUserButton');
  await page.waitForFunction(()=>window.__ipcCalls.some(c=>c.method==='inviteUser'));
  const request=await page.evaluate(()=>window.__ipcCalls.find(c=>c.method==='inviteUser').data);
  assert.equal(request.username,'nuevo'); assert(!Object.hasOwn(request,'password'));
  await page.evaluate(()=>logout());
  await page.click('#openInvitation');
  await page.fill('#invitationForm [name="username"]','nuevo');
  await page.fill('#invitationForm [name="code"]','ABCD-1234-5678-9012');
  await page.fill('#invitationForm [name="password"]','Personal-12');
  await page.fill('#invitationForm [name="confirmation"]','distinta');
  await page.click('#invitationForm button[type="submit"]');assert.match(await page.locator('#authMessage').innerText(),/no coinciden/);
  await page.fill('#invitationForm [name="confirmation"]','Personal-12');
  await page.click('#invitationForm button[type="submit"]');
  await page.waitForFunction(()=>!document.querySelector('#loginForm').hidden);
  assert.match(await page.locator('#authMessage').innerText(),/Acceso confirmado/);
  assert.equal(await page.locator('#loginForm [name="username"]').inputValue(),'nuevo');
  assert.equal(await page.locator('#invitationForm [name="password"]').inputValue(),'');
  assert.deepEqual(errors,[]);
 } finally {await context.close();}
});

test('Una respuesta de actividad anterior no restaura el usuario después de cerrar sesión',async()=>{
 const {page,context,errors}=await openApp();
 try {
  await page.evaluate(()=>{
   const old=window.inimecUser;
   window.inimec.sessionActivity=()=>new Promise(resolve=>window.__finishActivity=()=>resolve({user:old}));
   refreshSession(true);
  });
  await page.evaluate(()=>logout());
  await page.evaluate(()=>window.__finishActivity());
  assert.equal(await page.evaluate(()=>window.inimecUser),null);
  assert.equal(await page.locator('#loginForm').isVisible(),true);
  assert.equal(await page.locator('#loginForm button[type="submit"]').isEnabled(),true);
  assert.deepEqual(errors,[]);
 } finally {await context.close();}
});

test('Usuarios: Nuevo cancela la edición sin arrastrar el ID; formulario sin estado ni contraseña temporal',async()=>{
 const {page,context,errors}=await openApp({authRole:'ADMIN'});
 try {
  await page.evaluate(()=>showSection('usuarios'));
  await page.waitForFunction(()=>document.querySelector('#userRows').children.length>0);
  assert.equal(await page.locator('#userForm [name="password"],#userForm [name="active"],#userForm [name="id"]').count(),0);
  assert.equal(await page.locator('#userForm button[type="submit"]').count(),1);
  await page.click('[data-edit-user="1"]');assert.equal(await page.locator('#inviteUserButton').innerText(),'Guardar cambios');
  await page.click('#userForm button[type="reset"]');
  await page.fill('#userForm [name="name"]','Persona nueva');
  await page.fill('#userForm [name="username"]','nueva');
  await page.fill('#userForm [name="email"]','nueva@example.test');
  await page.click('#inviteUserButton');
  await page.waitForFunction(()=>window.__ipcCalls.some(c=>c.method==='inviteUser'));
  const invitation=await page.evaluate(()=>window.__ipcCalls.find(c=>c.method==='inviteUser').data);
  assert.equal(invitation.username,'nueva');
  for(const key of ['id','active','password'])assert.equal(Object.hasOwn(invitation,key),false);
  assert.equal(await page.evaluate(()=>window.__ipcCalls.some(c=>c.method==='saveUser')),false);
  await page.click('[data-edit-user="1"]');
  await page.fill('#userForm [name="name"]','Nombre actualizado');
  await page.click('#inviteUserButton');
  await page.waitForFunction(()=>window.__ipcCalls.some(c=>c.method==='saveUser'));
  const edited=await page.evaluate(()=>window.__ipcCalls.find(c=>c.method==='saveUser').data);
  assert.equal(edited.id,1);assert.equal(edited.name,'Nombre actualizado');assert.equal(Object.hasOwn(edited,'active'),false);
  assert.deepEqual(errors,[]);
 } finally {await context.close();}
});
test('Usuarios muestra presencia y elimina el acceso elegido con confirmación conservando la edición de otro usuario',async()=>{
 const {page,context,errors}=await openApp({authRole:'ADMIN'});
 try {
  await page.evaluate(()=>{
   window.__managedUsers=[{...window.inimecUser,online:true,sessionCount:1},{id:2,name:'Trabajador',username:'trabajador',email:'worker@example.test',role:'CAPTURISTA',active:true,online:true,sessionCount:2}];
   window.inimec.listUsers=async()=>structuredClone(window.__managedUsers);
   window.inimec.deleteUser=async data=>{window.__ipcCalls.push({method:'deleteUser',data});window.__managedUsers=window.__managedUsers.filter(u=>u.id!==data.id);return {deleted:true};};
   showSection('usuarios');
  });
  await page.waitForFunction(()=>document.querySelector('#userRows').children.length===2);
  assert.match(await page.locator('#userRows').innerText(),/En línea · 2 sesiones/);
  assert.equal(await page.locator('[data-delete-user="1"]').count(),0);
  await page.click('[data-edit-user="1"]');await page.fill('#userForm [name="name"]','Cambio en curso');
  await page.evaluate(()=>{window.__managedUsers[1].online=false;window.__managedUsers[1].sessionCount=0;return loadUsers();});
  assert.match(await page.locator('#userRows').innerText(),/Sin sesión en línea/);
  assert.equal(await page.locator('#userForm [name="name"]').inputValue(),'Cambio en curso');
  page.once('dialog',dialog=>dialog.dismiss());await page.click('[data-delete-user="2"]');
  assert.equal(await page.evaluate(()=>window.__ipcCalls.some(c=>c.method==='deleteUser')),false);
  page.once('dialog',dialog=>dialog.accept());await page.click('[data-delete-user="2"]');
  await page.waitForFunction(()=>document.querySelector('#userRows').children.length===1);
  assert.equal(await page.evaluate(()=>window.__ipcCalls.find(c=>c.method==='deleteUser').data.id),2);
  assert.equal(await page.locator('#userForm [name="name"]').inputValue(),'Cambio en curso');
  await page.evaluate(async()=>{window.inimec.listUsers=async()=>{throw new Error('Sin conexión de ensayo');};await loadUsers().catch(()=>{});});
  assert.match(await page.locator('#userRows').innerText(),/Sin comprobar/);
  assert.deepEqual(errors,[]);
 } finally {await context.close();}
});

test('Menús: iconos, Configuración al pie, cierre fuera/al salir, perfil y logout con confirmación', async () => {
  const {page,context,errors}=await openApp();
  try {
    assert.equal(await page.locator('#statConnection,#dbStatus').count(),0);
    assert.equal(await page.locator('#section-inicio').innerText().then(s=>/conexión|conectado/i.test(s)),false);
    await page.click('#toggleSidebar');
    assert.equal(await page.locator('#appSidebar .nav-item:not([hidden]) svg').count(),4);
    const settings=await page.locator('#openSettings').boundingBox();
    const signers=await page.locator('#appSidebar [data-section="firmantes"]').boundingBox();
    assert(settings.y>signers.y+300,'Configuración queda fijada al pie');
    await page.locator('#appSidebar').hover();
    await page.mouse.move(900,600);
    assert.equal(await page.locator('#toggleSidebar').getAttribute('aria-expanded'),'false');
    await page.click('#toggleSidebar');
    await page.locator('#pageTitle').evaluate(el=>el.click());
    assert.equal(await page.locator('#toggleSidebar').getAttribute('aria-expanded'),'false');
    const menu=page.locator('.user-menu');
    await menu.locator('summary').click();
    assert.deepEqual(await menu.locator('button').allTextContents(),['Configuración del perfil','Cerrar sesión']);
    await page.mouse.move(900,600);
    assert.equal(await menu.getAttribute('open'),null);
    await menu.locator('summary').click();
    await page.locator('#pageTitle').evaluate(el=>el.click());
    assert.equal(await menu.getAttribute('open'),null);
    await menu.locator('summary').click();await page.click('#openProfile');
    await expectSection(page,'perfil');
    assert.equal(await page.locator('#profileName').inputValue(),'Usuario de prueba');
    await page.click('#openSessions');assert.equal(await page.locator('#sessionsDialog').isVisible(),true);
    await page.click('#closeSessions');
    await page.click('#openPasswordChange');
    for(const toggle of await page.locator('#passwordForm [data-password-toggle]').all()) {
      const input=page.locator('#'+await toggle.getAttribute('aria-controls'));
      await toggle.click();assert.equal(await input.getAttribute('type'),'text');
      await toggle.click();assert.equal(await input.getAttribute('type'),'password');
    }
    await page.click('#cancelPasswordChange');
    await menu.locator('summary').click();await page.click('#logoutButton');
    assert.equal(await page.locator('#logoutDialog').isVisible(),true);
    assert.equal(await page.evaluate(()=>Boolean(window.inimecUser)),true);
    await page.click('#cancelLogout');
    assert.equal(await page.evaluate(()=>Boolean(window.inimecUser)),true);
    await menu.locator('summary').click();await page.click('#logoutButton');
    await page.click('#confirmLogout');
    await page.waitForFunction(()=>!window.inimecUser&&!document.querySelector('#loginForm').hidden);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
});

test('Recuperación desde enlace tipográfico y toggles en activación sin avisos invasivos',async()=>{
 const {page,context,errors}=await openApp({signedIn:false});
 try {
  const link=page.locator('#openForgotPassword');
  assert.equal(await link.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  await link.click();
  await page.fill('#forgotPasswordForm input','prueba@example.test');
  await page.click('#forgotPasswordForm button[type="submit"]');
  assert.match(await page.locator('#forgotMessage').innerText(),/Si existe una cuenta/);
  const call=await page.evaluate(()=>window.__ipcCalls.find(c=>c.method==='requestPasswordReset'));
  assert.deepEqual(call.data,{identifier:'prueba@example.test'});
  await page.click('#forgotCode');
  for(const toggle of await page.locator('#invitationForm [data-password-toggle]').all()) {
    const input=page.locator('#'+await toggle.getAttribute('aria-controls'));
    await toggle.click();assert.equal(await input.getAttribute('type'),'text');
    await toggle.click();assert.equal(await input.getAttribute('type'),'password');
  }
  await page.click('#cancelInvitation');
  assert.equal(await page.locator('#loginForm').isVisible(),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Lector crea y exporta su reporte y agrega firmantes; abrir otro reporte bloquea cambios y Nuevo los restablece',async()=>{
 const {page,context,errors}=await openApp({authRole:'LECTURA'});
 try {
  await prepareExcelReport(page,2);
  assert.equal(await page.locator('#b313Save').isEnabled(),true);
  await page.click('#b313Save');
  const own=await page.evaluate(()=>currentReportId);
  await page.evaluate(async()=>{await openReport(currentReportId);showSection('b313');});
  assert.equal(await page.locator('#b313Rows [data-key="average"]').first().isEnabled(),true);
  await page.click('#b313Finish');await page.click('#signersNext');
  await page.click('#printReport');
  await page.waitForFunction(()=>window.__ipcCalls.some(c=>c.method==='exportReport'));
  assert.equal(await page.evaluate(()=>window.__ipcCalls.find(c=>c.method==='exportReport').payload.report.id_reporte),own);
  await page.evaluate(()=>showSection('firmantes'));
  await page.fill('#signerCatalogForm [name="nombre"]','Firmante de Lector');
  await page.click('#signerCatalogForm button[type="submit"]');
  await page.waitForSelector('#signerCatalogRows [data-edit-person]');
  assert.equal(await page.locator('#signerCatalogRows [data-edit-person]').isDisabled(),true);
  assert.equal(await page.locator('#signerCatalogRows [data-delete-person]').isDisabled(),true);
  await page.evaluate(async()=>{
    const original=window.inimec.getReport;
    window.inimec.getReport=async id=>{const data=await original(id);data.report.autor_usuario_id=42;return data;};
    await openReport(currentReportId);
  });
  assert.equal(await page.locator('#reportForm [name="cliente"]').isDisabled(),true);
  await page.evaluate(()=>showSection('inicio'));await page.click('#startReport');
  assert.equal(await page.locator('#reportForm [name="cliente"]').isEnabled(),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Perfil editable: guarda todos los datos, sincroniza encabezado y conserva ediciones durante sondeo',async()=>{
 const {page,context,errors}=await openApp();
 try {
  await page.evaluate(()=>showSection('perfil'));
  const fields={name:'Ana Pérez',username:'ana.perez',email:'ana@example.test',position:'Inspectora',specialty:'Integridad',certification:'CERT-12',phone:'+52 55 1234 5678'};
  for(const [key,value]of Object.entries(fields))await page.fill(`#profileForm [name="${key}"]`,value);
  await page.evaluate(()=>refreshSession());
  assert.equal(await page.locator('#profileName').inputValue(),fields.name,'El sondeo no pisa lo escrito');
  await page.click('#saveProfile');
  await page.waitForFunction(()=>document.querySelector('#profileStatus').textContent==='Perfil actualizado.');
  assert.equal(await page.locator('#activeUserName').innerText(),fields.name);
  const saved=await page.evaluate(()=>window.__ipcCalls.find(c=>c.method==='saveProfile').data);
  assert.deepEqual(saved,fields);
  await screenshot(page,'perfil-editable-oscuro');
  assert.equal(await page.locator('#profileForm [name="role"],#profileForm [name="active"]').count(),0);
  await page.evaluate(()=>{showSection('inicio');showSection('perfil');});
  for(const [key,value]of Object.entries(fields))assert.equal(await page.locator(`#profileForm [name="${key}"]`).inputValue(),value);
  await page.fill('#profileName','Cambios sin guardar');
  await page.click('#profileForm button[type="reset"]');
  assert.equal(await page.locator('#profileName').inputValue(),fields.name);
  await page.evaluate(()=>{window.inimec.saveProfile=async()=>{throw new Error('El usuario o correo ya está registrado.');};});
  await page.fill('#profileUsername','ocupado');await page.click('#saveProfile');
  await page.waitForFunction(()=>document.querySelector('#profileStatus').textContent.includes('ya está registrado'));
  assert.equal(await page.locator('#profileUsername').inputValue(),'ocupado');
  assert.equal(await page.locator('#saveProfile').isEnabled(),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Usuarios: búsqueda parcial por nombre y username, conservada al actualizar y exclusiva de ADMIN',async()=>{
 const {page,context,errors}=await openApp({authRole:'ADMIN'});
 try {
  await page.evaluate(()=>{window.inimec.listUsers=async()=>[
   {id:1,name:'Ana Flores',username:'aflores',email:'ana@example.test',role:'ADMIN'},
   {id:2,name:'Roberto López',username:'operador.02',email:'roberto@example.test',role:'CAPTURISTA'},
   {id:3,name:'Marta Flores',username:'marta',email:'marta@example.test',role:'LECTURA'}
  ];showSection('usuarios');});
  await page.waitForSelector('[data-edit-user="3"]');
  await page.fill('#userSearch','FLORES');await page.press('#userSearch','Enter');assert.equal(await page.locator('[data-edit-user]:visible').count(),2);
  await page.evaluate(()=>loadUsers());assert.equal(await page.locator('[data-edit-user]:visible').count(),2);
  await page.fill('#userSearch','rador.0');await page.press('#userSearch','Enter');assert.equal(await page.locator('[data-edit-user]:visible').count(),1);
  assert.match(await page.locator('#userRows').innerText(),/Roberto López/);
  await page.fill('#userSearch','sin coincidencia');await page.press('#userSearch','Enter');assert.equal(await page.locator('[data-filter-table="usersTable"] .filter-empty').isVisible(),true);
  await page.fill('#userSearch','');await page.press('#userSearch','Enter');assert.equal(await page.locator('[data-edit-user]:visible').count(),3);
  await page.evaluate(()=>{window.inimecUser.role='LECTURA';applyPermissions();showSection('inicio');showSection('usuarios');});
  await expectSection(page,'inicio');assert.equal(await page.locator('#userSearch').isVisible(),false);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Ayuda disponible y captura numérica con prefijo E- automático, sin alterar códigos guardados',async()=>{
 const {page,context,errors}=await openApp();
 try {
  await page.click('#toggleSidebar');await page.click('[data-section="ayuda"]');
  await expectSection(page,'ayuda');
  assert.match(await page.locator('#section-ayuda').innerText(),/Usuarios · Administrador/);
  await screenshot(page,'ayuda-oscuro');
  await page.locator('#section-ayuda summary').filter({hasText:'¿Cómo edito y filtro'}).click();
  assert.match(await page.locator('#section-ayuda details[open]').innerText(),/F2/);
  await page.evaluate(()=>showSection('inicio'));await page.click('#startReport');
  await page.fill('#reportForm [name="numero_reporte"]','PREFIJO');await page.fill('#reportForm [name="cliente"]','Cliente');
  await page.click('#generalesNext');await page.click('#catalogAdd');
  const code=page.locator('#catalogTable [data-field="no_elemento"]').first();
  assert.equal(await code.inputValue(),'E-');
  assert.deepEqual(await code.evaluate(el=>[document.activeElement===el,el.selectionStart,el.selectionEnd]),[true,2,2]);
  await page.keyboard.type('4');assert.equal(await code.inputValue(),'E-4');
  await page.fill('#catalogTable [data-field="elemento"]','Tramo');
  await page.click('#continueB313');
  await page.evaluate(async()=>{await openReport(currentReportId);showSection('catalogo');});
  assert.equal(await code.inputValue(),'E-4');
  await page.click('#catalogAdd');
  assert.equal(await page.locator('#catalogTable [data-field="no_elemento"]').last().inputValue(),'E-');
  await page.click('#continueB313');
  await expectSection(page,'b313');
  assert.equal(await page.evaluate(async()=> (await window.inimec.listReportB313Catalog(currentReportId)).length),1,'La fila vacía con prefijo no crea un elemento fantasma');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Alerta por TVR bajo y sustitución de Pendiente, edición manual, guardado y reapertura',async()=>{
 const {page,context,errors}=await openApp();
 try {
  await prepareExcelReport(page,1);
  const verdict=page.locator('#b313Rows select[data-key="verdict"]').first();
  assert.deepEqual(await verdict.locator('option').allTextContents(),['Alerta','CUMPLE','NO CUMPLE']);
  const setLife=async current=>page.evaluate(current=>{
    const tr=document.querySelector('#b313Rows tr');
    tr.dataset.manualStruct='1';delete tr.dataset.manualVerdict;
    for(const [key,value]of Object.entries({struct:0.05,current,previous:'NE',initial:0.05}))tr.querySelector(`[data-key="${key}"]`).value=value;
    return calculateB313()[0].life;
  },current);
  assert.equal(await setLife(0.08125),5);assert.equal(await verdict.inputValue(),'CUMPLE');
  assert(await setLife(0.0812499)<5);assert.equal(await verdict.inputValue(),'Alerta');
  await verdict.selectOption('CUMPLE');
  await page.locator('#b313Rows [data-key="current"]').first().fill('0.07');
  assert.equal(await verdict.inputValue(),'CUMPLE');
  await page.click('#b313Save');
  await page.evaluate(async()=>{await openReport(currentReportId);showSection('b313');});
  assert.equal(await verdict.inputValue(),'CUMPLE');
  assert.equal(await verdict.isEnabled(),true);
  await verdict.selectOption('Alerta');
  const exported=await page.evaluate(()=>buildReportExportPayload());assert.equal(exported.elements[0].verdict,'Alerta');
  assert.equal(await setLife(0.2)>10,true);
  const exact=await page.evaluate(()=>calculateB313()[0].life);
  await page.evaluate(()=>showSection('preview'));
  assert.equal(await page.locator('#reportPreview [data-excel-cell="S28"]').innerText(),'>10');
  assert.equal(await page.evaluate(()=>buildReportExportPayload().elements[0].life),exact);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Preferencia Excel, estrellas por rol y filtros de consulta conservan datos y selecciones históricas', async () => {
  const {page,context,errors} = await openApp();
  try {
    await page.evaluate(() => showSection('configuracion'));
    await page.click('#chooseExcelFolder');
    assert.equal(await page.locator('#excelFolder').textContent(), 'C:\\Reportes');
    await page.reload();
    await page.waitForFunction(() => !document.body.classList.contains('auth-locked'));
    await page.evaluate(() => showSection('configuracion'));
    await page.waitForFunction(() => document.querySelector('#excelFolder').textContent === 'C:\\Reportes');
    await page.click('#clearExcelFolder');
    assert.equal(await page.locator('#excelFolder').textContent(), 'Documentos');
    await page.evaluate(() => showSection('firmantes'));
    for (const [name,role,company] of [['Ana','realizo','INIMEC'],['Ana revisión','reviso','INIMEC'],['Beto','realizo','Otra']]) {
      await page.fill('#signerCatalogForm [name="nombre"]',name);
      await page.fill('#signerCatalogForm [name="empresa"]',company);
      await page.selectOption('#signerCatalogForm [name="rol"]',role);
      if (name === 'Ana') await page.click('#defaultSignerToggle');
      await page.click('#signerCatalogForm button[type="submit"]');
      await page.waitForFunction(name => [...document.querySelectorAll('#signerCatalogRows tr')].some(row => row.cells[0].textContent === name), name);
    }
    await page.fill('#signerSearch','aNA');
    await filterColumnText(page,'signerCatalogTable','Rol','real');
    await filterColumnText(page,'signerCatalogTable','Empresa','inimec');
    await filterColumnValue(page,'signerCatalogTable','Predeterminado','Sí');
    assert.equal(await page.locator('#signerCatalogRows tr:visible').count(),1);
    await page.click('#signerResetFilters');
    assert.equal(await page.locator('#signerCatalogRows tr:visible').count(),3);
    await page.evaluate(async () => {resetEditor(); await signerDefaultsReady;});
    assert.equal(await page.evaluate(() => selectedSigners.realizo),1);
    await page.fill('#reportForm [name="numero_reporte"]','PREFERIDO-1');
    await page.fill('#reportForm [name="cliente"]','Cliente A');
    await page.evaluate(() => saveReportData());
    const id = await page.evaluate(() => currentReportId);
    await page.evaluate(() => showSection('firmantes'));
    await page.click('[data-edit-person="3"]');
    await page.click('#defaultSignerToggle');
    await page.click('#signerCatalogForm button[type="submit"]');
    await page.waitForFunction(() => signerCatalog.find(person => person.id === 3).predeterminado === '1');
    await page.evaluate(async id => { await openReport(id); },id);
    assert.equal(await page.evaluate(() => Number(selectedSigners.realizo)),1);
    await page.evaluate(async () => {resetEditor();await signerDefaultsReady;});
    assert.equal(await page.evaluate(() => selectedSigners.realizo),3);
    await page.fill('#reportForm [name="numero_reporte"]','PREFERIDO-2');
    await page.fill('#reportForm [name="cliente"]','Cliente B');
    await page.evaluate(() => saveReportData());
    await page.evaluate(async () => {showSection('consultar');await loadReports();});
    assert.equal(await page.locator('#allReportRows tr:visible').count(),2);
    await filterColumnText(page,'reportsTable','N.º DE REPORTE','preferido');
    await filterColumnText(page,'reportsTable','CLIENTE','cliente a');
    await filterColumnText(page,'reportsTable','ESTADO','borrador');
    assert.equal(await page.locator('#allReportRows tr:visible').count(),1);
    await page.evaluate(() => loadReports());
    await page.waitForFunction(() => [...document.querySelectorAll('#allReportRows tr')].filter(row=>!row.hidden).length === 1);
    await page.click('#reportsResetFilters');
    await page.waitForFunction(() => [...document.querySelectorAll('#allReportRows tr')].filter(row=>!row.hidden).length === 2);
    assert.equal(await page.evaluate(() => window.inimec.listReports().then(rows=>rows.length)),2);
    assert.equal(await page.locator('.filter-toolbar').count(),5);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
});

test('Estrellas directas por rol, editor matemático explícito, validación, restauración y persistencia',async()=>{
 const {page,context,errors}=await openApp({authRole:'ADMIN'});
 try {
  await page.evaluate(async()=>{
   for(const [nombre,rol] of [['Ana','realizo'],['Beto','realizo'],['Celia','reviso']])await window.inimec.saveSignerPerson({nombre,rol,puesto:'Inspectora',empresa:'INIMEC'});
   showSection('firmantes');await loadSignerCatalog();
  });
  await page.click('[data-default-person="1"]');
  await page.waitForFunction(()=>document.querySelector('[data-default-person="1"]').getAttribute('aria-pressed')==='true');
  await page.click('[data-default-person="2"]');
  await page.waitForFunction(()=>document.querySelector('[data-default-person="2"]').getAttribute('aria-pressed')==='true');
  assert.equal(await page.locator('[data-default-person="1"]').getAttribute('aria-pressed'),'false');
  await page.click('[data-default-person="3"]');
  await page.waitForFunction(()=>document.querySelector('[data-default-person="3"]').getAttribute('aria-pressed')==='true');
  assert.equal(await page.locator('[data-default-person][aria-pressed="true"]').count(),2);
  assert.equal(await page.locator('[data-default-person="2"]').textContent(),'');
  await page.evaluate(()=>showSection('inicio'));
  await prepareExcelReport(page,1);
  const beforeTb = await page.evaluate(()=>baseCalculateB313()[0].tb);
  await page.evaluate(()=>showSection('configuracion'));
  assert.equal(await page.locator('[data-formula]').count(),0,'Editor poco usado se construye al abrir');
  await page.click('#formulasSection summary');
  await page.waitForSelector('#formula-tb');
  const original=await page.locator('#formula-tb').inputValue();
  await page.fill('#formula-tb','1 / (');
  assert.equal(await page.locator('#saveFormulas').isDisabled(),true);
  assert.equal(await page.locator('#formula-tb').getAttribute('aria-invalid'),'true');
  await page.fill('#formula-tb','P * D / denTb * 2');
  await page.fill('#formula-kgToPsi','value * 10');
  assert.equal(await page.evaluate(()=>FormulaEngine.current.values.tb),original);
  await page.click('#saveFormulas');
  await page.waitForFunction(()=>FormulaEngine.current.values.tb.endsWith('* 2'));
  assert.equal(await page.locator('#saveFormulas').isDisabled(),true);
  const customTb = await page.evaluate(()=>baseCalculateB313()[0].tb);
  assert.notEqual(customTb,beforeTb);
  const reportId = await page.evaluate(()=>currentReportId);
  await page.evaluate(async id=>{await openReport(id);},reportId);
  assert.equal(await page.evaluate(()=>readPressurePsi()),await page.evaluate(()=>readPressureField('b313_pressure_kg')*10));
  await page.reload();await page.waitForFunction(()=>!document.body.classList.contains('auth-locked'));
  assert.equal(await page.evaluate(()=>FormulaEngine.current.values.tb),'P * D / denTb * 2');
  await page.evaluate(()=>showSection('configuracion'));await page.click('#formulasSection summary');
  page.once('dialog',dialog=>dialog.dismiss());await page.click('#restoreFormulas');
  assert.equal(await page.locator('#formula-tb').inputValue(),'P * D / denTb * 2');
  page.once('dialog',dialog=>dialog.accept());await page.click('#restoreFormulas');
  assert.equal(await page.locator('#formula-tb').inputValue(),original);
  assert.equal(await page.evaluate(()=>FormulaEngine.current.values.tb),'P * D / denTb * 2');
  await page.click('#saveFormulas');await page.waitForFunction(()=>FormulaEngine.current.values.tb===FormulaEngine.defaults.tb);
  await screenshot(page,'formulas-configuracion',false);
  assert.deepEqual(errors,[]);
 } finally {await context.close();}
});

test('Estados de reporte: avance, exportación exitosa, edición manual y reapertura',async()=>{
  const {page,context,errors}=await openApp();
  try{
    await page.click('#startReport');
    await page.fill('[name="numero_reporte"]','ESTADO-001');
    await page.fill('[name="cliente"]','Cliente estados');
    await page.click('#generalesNext');
    await expectSection(page,'catalogo');
    const id=await page.evaluate(()=>currentReportId);
    const state=()=>page.evaluate(async id=>(await window.inimec.getReport(id)).report.estado,id);
    assert.equal(await state(),'BORRADOR');
    await page.evaluate(()=>showSection('inicio'));
    assert.equal(await page.locator('#recentRows [data-report-state]').inputValue(),'BORRADOR');
    await page.evaluate(()=>{
      document.querySelector('#b313_pressure_kg').value='2';displayPressurePsi(28.4466);
      document.querySelector('#b313_last_date').value='2026-10-26';document.querySelector('#b313_build_date').value='2000';
      addB313Row({no:'E-1',elemento:'Tubo',nps:'2',od:'2.375',nivel:'1',material:'A-106 Gr. B and A-234 Gr. WPB',smys:'20000',e:'1',initial:'0.154',previous:'NE',current:'0.1',technique:'ME',previousYear:'2020',buildYear:'2000'});
      calculateB313();
    });
    await page.evaluate(()=>showSection('catalogo'));
    await page.click('#section-catalogo [data-report-step="b313"]');
    await page.waitForFunction(()=>reportRecord.estado==='EN_REVISION');
    assert.equal(await state(),'EN_REVISION');
    await page.evaluate(()=>showSection('catalogo'));
    assert.equal(await state(),'EN_REVISION','Regresar al paso 2 no retrocede el estado');
    await page.evaluate(()=>{showSection('preview');window.__exportResult={canceled:true};});
    await page.click('#printReport');
    await page.waitForFunction(()=>document.querySelector('#exportStatus').textContent.includes('cancelada'));
    assert.equal(await state(),'EN_REVISION');
    await page.evaluate(()=>{window.__exportResult=null;window.__exportFailure=true;});
    await page.click('#printReport');
    await page.waitForFunction(()=>document.querySelector('#exportStatus').textContent.includes('Falló'));
    assert.equal(await state(),'EN_REVISION');
    await page.evaluate(()=>{window.__exportFailure=false;});
    await page.click('#printReport');
    await page.waitForFunction(()=>reportRecord.estado==='APROBADO');
    assert.equal(await state(),'APROBADO');
    await page.evaluate(async()=>{showSection('consultar');await loadReports();});
    await page.locator('#allReportRows [data-report-state]').selectOption('BORRADOR');
    await page.waitForFunction(()=>reportRecord.estado_manual===1 && reportRecord.estado==='BORRADOR');
    await page.evaluate(async()=>{showSection('b313');await saveReportData();});
    assert.equal(await state(),'BORRADOR','Guardar o navegar conserva el estado manual');
    await page.evaluate(id=>openReport(id),id);
    assert.equal(await page.evaluate(()=>reportRecord.estado_manual),1);
    await page.evaluate(async()=>{showSection('consultar');await loadReports();});
    await page.locator('#allReportRows [data-report-state]').selectOption('AUTO');
    await page.waitForFunction(()=>reportRecord.estado_manual===0 && reportRecord.estado==='APROBADO');
    assert.equal(await state(),'APROBADO');
    assert.deepEqual(errors,[]);
  }finally{await context.close();}
});

test('Eliminar reporte: confirmar, cancelar, limpiar editor y bloquear a Lector sobre reportes ajenos',async()=>{
  const {page,context,errors}=await openApp();
  try{
    await prepareExcelReport(page,2);
    const id=await page.evaluate(()=>currentReportId);
    await page.evaluate(async()=>{await saveB313Draft(false);showSection('consultar');await loadReports();});
    await page.evaluate(()=>{window.inimecUser.role='LECTURA';window.inimecUser.id=99;applyPermissions();});
    assert.equal(await page.locator('#allReportRows [data-delete-report]').isDisabled(),true);
    assert.equal(await page.locator('#allReportRows [data-report-state]').isDisabled(),true);
    assert.equal(await page.locator('#allReportRows .report-open').first().isDisabled(),false);
    await page.evaluate(()=>{window.inimecUser.id=1;applyPermissions();});
    assert.equal(await page.locator('#allReportRows [data-delete-report]').isDisabled(),false);
    page.once('dialog',dialog=>dialog.dismiss());
    await page.locator('#allReportRows [data-delete-report]').click();
    assert.equal(await page.evaluate(()=>window.inimec.listReports().then(rows=>rows.length)),1);
    page.once('dialog',dialog=>dialog.accept());
    await page.locator('#allReportRows [data-delete-report]').click();
    await expectSection(page,'inicio');
    await page.waitForFunction(()=>document.querySelector('#recentRows').textContent.includes('Todavía no hay reportes'));
    assert.equal(await page.evaluate(()=>currentReportId),null);
    assert.equal(await page.evaluate(id=>window.inimec.getReport(id),id),null);
    assert.notEqual(await page.evaluate(id=>window.inimec.getReportB313Draft(id),id),null,'La papelera conserva el borrador');
    assert.equal(await page.locator('#b313Rows tr').count(),0);
    assert.equal(await page.evaluate(()=>window.__ipcCalls.filter(call=>call.method==='deleteReport').length),1);
    const preserved=await page.evaluate(id=>window.inimec.getReportB313Draft(id),id);
    await page.evaluate(()=>showSection('consultar'));
    await page.click('#reportTrash summary');
    await page.waitForSelector('[data-restore-report]');
    await page.fill('#trashSearch','sin coincidencias');
    assert.equal(await page.locator('[data-restore-report]').count(),0);
    await page.press('#trashSearch','Escape');
    assert.equal(await page.locator('[data-restore-report]').count(),1);
    await page.evaluate(()=>{window.__restore=window.inimec.restoreReport;window.inimec.restoreReport=async()=>{throw new Error("TypeError: Cannot read value of undefined");};});
    await page.click('[data-restore-report]');
    await page.waitForFunction(()=>document.querySelector('#trashStatus').textContent.includes('No se pudo'));
    assert.doesNotMatch(await page.locator('#trashStatus').textContent(),/value|TypeError|undefined/);
    await page.evaluate(()=>{window.inimec.restoreReport=window.__restore;});
    await page.click('[data-restore-report]');
    await page.waitForFunction(()=>document.querySelector('#deletedReportRows').textContent.includes('No hay reportes'));
    assert.equal(await page.evaluate(()=>window.inimec.listReports().then(rows=>rows.length)),1);
    await page.locator('#allReportRows .report-open').click();
    await expectSection(page,'generales');
    assert.equal(await page.evaluate(()=>currentReportId),id);
    assert.equal(await page.evaluate(()=>reportRecord.estado),'EN_REVISION');
    assert.deepEqual(await page.evaluate(id=>window.inimec.getReportB313Draft(id),id),preserved);
    assert.equal(await page.locator('#b313Rows tr').count(),2);

    assert.deepEqual(errors,[]);
  }finally{await context.close();}
});

test('Exportación en Configuración muestra rutas completas; avisos de cálculo omiten valores internos',async()=>{
  const {page,context,errors}=await openApp({viewport:{width:850,height:900}});
  try {
    const folder='C:\\Reportes INIMEC\\Clientes\\Inspecciones y proyectos\\Reportes de tuberías\\2026\\Noviembre\\Resultados finales';
    await page.evaluate(folder=>{localStorage.setItem('__excelFolder',folder);showSection('configuracion');},folder);
    await page.waitForFunction(folder=>document.querySelector('#excelFolder').textContent===folder,folder);
    assert.equal(await page.locator('#excelFolder').textContent(),folder);
    const layout=await page.locator('#excelFolder').evaluate(el=>({scroll:el.scrollWidth,width:el.clientWidth,height:el.clientHeight}));
    assert(layout.scroll<=layout.width+1,'La ruta larga debe ajustarse al ancho disponible');
    assert(layout.height>25,'La ruta se muestra en varias líneas');
    for(const theme of ['light','dark']) {
      await page.evaluate(theme=>applyTheme(theme),theme);
      await screenshot(page,`configuracion-excel-${theme}`,false);
    }
    await page.evaluate(()=>{FormulaEngine.set(FormulaEngine.defaults);formulaValue('kgToPsi',{value:NaN});showFormulaErrors();});
    assert.equal(await page.locator('#formulaRuntimeStatus').getAttribute('hidden'),'');
    await page.evaluate(()=>{formulaValue('tb',{P:1,D:2,denTb:0});showFormulaErrors();});
    assert.match(await page.locator('#formulaRuntimeStatus').textContent(),/divisor igual a cero/);
    assert.doesNotMatch(await page.locator('#formulaRuntimeStatus').textContent(),/value|numérico|NaN/);
    await page.evaluate(()=>toast("Error invoking remote method 'test': Error: Falta un valor numérico válido para value.",true));
    assert.equal(await page.locator('#toast').textContent(),'Completa los datos necesarios para continuar.');
    assert.deepEqual(errors,[]);
  }finally{await context.close();}
});

test('Catálogo: números automáticos, errores en línea, normalización masiva segura y preferencia persistente',async()=>{
 const {page,context,errors}=await openApp();
 try {
  await page.click('#startReport');await page.fill('[name="numero_reporte"]','NUMERACION');await page.click('#generalesNext');
  await page.click('#catalogAdd');
  const first=page.locator('#catalogTable tbody tr').first();
  await first.locator('[data-field="no_elemento"]').fill(' 12 ');
  await first.locator('[data-field="elemento"]').fill('Tubo');
  assert.equal(await first.locator('[data-field="no_elemento"]').inputValue(),'E-12');
  await first.locator('[data-field="no_elemento"]').fill(' e-12 ');await first.locator('[data-field="elemento"]').focus();
  assert.equal(await first.locator('[data-field="no_elemento"]').inputValue(),'E-12');
  await page.click('#catalogAdd');
  const second=page.locator('#catalogTable tbody tr').nth(1);
  await second.locator('[data-field="no_elemento"]').fill('E-');await second.locator('[data-field="elemento"]').fill('Codo');
  assert.match(await second.locator('.catalog-number-error').textContent(),/Escribe el número/);
  await second.locator('[data-field="no_elemento"]').fill('012');await second.locator('[data-field="elemento"]').focus();
  assert.match(await second.locator('.catalog-number-error').textContent(),/ya está usado/);
  assert.equal(await page.evaluate(()=>saveB313CatalogAndContinue()),false);
  await second.locator('[data-field="no_elemento"]').fill('13');await second.locator('[data-field="elemento"]').focus();
  assert.equal(await page.evaluate(()=>saveB313CatalogAndContinue()),true);
  assert.deepEqual(await page.evaluate(async()=> (await window.inimec.listReportB313Catalog(currentReportId)).map(row=>row.no_elemento)),['E-12','E-13']);
  await page.evaluate(async()=>{
    clearTimeout(catalogSaveTimer);
    await window.inimec.saveReportB313Catalog({reportId:currentReportId,rows:[{no_elemento:'12',elemento:'Tubo'},{no_elemento:'E-13',elemento:'Codo'}]});
    await loadB313Catalog();
    addB313Row({no:'12',elemento:'Tubo',previous:'NE'});
  });
  assert.equal(await first.locator('[data-field="no_elemento"]').inputValue(),'E-12');
  await filterColumnText(page,'catalogTable','No.','E-');
  assert.equal(await page.locator('#catalogTable tbody tr:visible').count(),2);
  assert.equal(await page.evaluate(async()=>(await window.inimec.listReportB313Catalog(currentReportId))[0].no_elemento),'12');
  await page.check('#catalogPrefixAll');
  assert.equal(await page.locator('#catalogTable tbody tr:visible').count(),2);
  await page.click('#catalogResetFilters');
  assert.equal(await first.locator('[data-field="no_elemento"]').inputValue(),'E-12');
  assert.equal(await second.locator('[data-field="no_elemento"]').inputValue(),'E-13');
  assert.equal(await page.locator('#b313Rows [data-key="no"]').inputValue(),'E-12');
  for (const number of ['14','12']) {
    await first.locator('[data-field="no_elemento"]').fill(number);
    await first.locator('[data-field="elemento"]').focus();
  }
  await page.evaluate(()=>saveB313CatalogAndContinue());
  assert.equal(await page.locator('#b313Rows [data-key="no"]').inputValue(),'E-12','Renombrar y volver al número inicial no deja remapeos antiguos');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('inimec_settings')).catalogPrefixAll),true);
  await page.evaluate(()=>saveB313CatalogAndContinue());
  await page.evaluate(async()=>{await openReport(currentReportId);showSection('catalogo');await loadB313Catalog();});
  assert.equal(await first.locator('[data-field="no_elemento"]').inputValue(),'E-12');
  await page.uncheck('#catalogPrefixAll');
  await page.evaluate(async()=>{
    clearTimeout(catalogSaveTimer);
    await window.inimec.saveReportB313Catalog({reportId:currentReportId,rows:[{no_elemento:'12',elemento:'Tubo'},{no_elemento:'E-012',elemento:'Codo'}]});await loadB313Catalog();
  });
  await page.click('#catalogPrefixAll');
  assert.equal(await page.isChecked('#catalogPrefixAll'),false,'La colisión cancela la conversión completa');
  assert.equal(await first.locator('[data-field="no_elemento"]').inputValue(),'E-12');
  assert.match(await first.locator('.catalog-number-error').textContent(),/ya está usado/);
  await page.evaluate(()=>{clearTimeout(catalogSaveTimer);});
  await page.reload();await page.waitForFunction(()=>!document.body.classList.contains('auth-locked'));
  assert.equal(await page.isChecked('#catalogPrefixAll'),false);
  await page.evaluate(()=>localStorage.setItem('inimec_settings',JSON.stringify({...readSettings(),catalogPrefixAll:true})));
  await page.reload();await page.waitForFunction(()=>!document.body.classList.contains('auth-locked'));
  assert.equal(await page.isChecked('#catalogPrefixAll'),true);
  await page.click('#startReport');await page.fill('[name="numero_reporte"]','LEGADO');await page.click('#generalesNext');
  await page.evaluate(async()=>{await window.inimec.saveReportB313Catalog({reportId:currentReportId,rows:[{no_elemento:'007',elemento:'Tubo'}]});await loadB313Catalog();});
  assert.equal(await page.locator('#catalogTable [data-field="no_elemento"]').inputValue(),'E-007');
  assert.equal(await page.evaluate(async()=>(await window.inimec.listReportB313Catalog(currentReportId))[0].no_elemento),'007','Cargar no escribe la conversión en la base');
  await screenshot(page,'catalogo-prefijo',false);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Globales: exactamente dos campos con interruptores independientes y captura numérica',async()=>{
 const {page,context,errors}=await openApp();
 try {
  await prepareExcelReport(page,1);
  assert.equal(await page.locator('#b313GlobalsPanel .global-field').count(),2);
  assert.deepEqual(await page.locator('#b313GlobalsPanel label span').allTextContents(),['Espesor anterior (in)','Técnica con la que se encontró el TM']);
  assert.equal(await page.locator('#b313_global_nivel').count(),0);
  assert.equal(await page.locator('#b313GlobalsPanel [role="switch"]').count(),2);
  assert.equal(await page.isChecked('#b313_global_previous_toggle'),true);
  assert.equal(await page.inputValue('#b313_global_previous'),'NE');
  assert.equal(await page.locator('#b313_global_previous').evaluate(el=>el.readOnly),true);
  assert.equal(await page.isChecked('#b313_global_technique_toggle'),true);
  assert.deepEqual(await page.locator('#b313_global_technique option').allTextContents(),['ME','HR']);
  await page.uncheck('#b313_global_previous_toggle');
  assert.equal(await page.inputValue('#b313_global_previous'),'');
  assert.equal(await page.locator('#b313_global_previous').isEditable(),true);
  assert.equal(await page.getAttribute('#b313_global_previous','type'),'number');
  await page.fill('#b313_global_previous','0.25');
  await page.selectOption('#b313_global_technique','HR');
  assert.equal(await page.inputValue('#b313_global_previous'),'0.25');
  await page.uncheck('#b313_global_technique_toggle');
  assert.equal(await page.locator('#b313_global_technique').isVisible(),false);
  assert.equal(await page.locator('#b313_global_technique_number').isEditable(),true);
  assert.equal(await page.inputValue('#b313_global_technique_number'),'');
  await page.fill('#b313_global_technique_number','12');
  await page.check('#b313_global_previous_toggle');
  assert.equal(await page.inputValue('#b313_global_previous'),'NE');
  assert.equal(await page.inputValue('#b313_global_technique_number'),'12');
  await page.uncheck('#b313_global_previous_toggle');
  assert.equal(await page.inputValue('#b313_global_previous'),'');
  await page.check('#b313_global_technique_toggle');
  assert.equal(await page.inputValue('#b313_global_technique'),'ME');
  assert.equal(await page.locator('#b313_global_technique_number').isVisible(),false);
  assert.equal(await page.inputValue('#b313_global_previous'),'');
  await page.uncheck('#b313_global_technique_toggle');
  assert.equal(await page.inputValue('#b313_global_technique_number'),'');
  await page.evaluate(async()=>{await saveB313DraftToDatabase();await openReport(currentReportId);showSection('b313');});
  assert.equal(await page.isChecked('#b313_global_previous_toggle'),false);
  assert.equal(await page.isChecked('#b313_global_technique_toggle'),false);
  assert.equal(await page.inputValue('#b313_global_previous'),'');
  assert.equal(await page.inputValue('#b313_global_technique_number'),'');
  await page.fill('#b313_global_previous','0.3');await page.fill('#b313_global_technique_number','6');
  await page.evaluate(async()=>{await saveB313DraftToDatabase();await openReport(currentReportId);showSection('b313');});
  assert.equal(await page.inputValue('#b313_global_previous'),'0.3');
  assert.equal(await page.inputValue('#b313_global_technique_number'),'6');
  assert.equal(await page.isChecked('#b313_global_previous_toggle'),false);
  assert.equal(await page.isChecked('#b313_global_technique_toggle'),false);
  await page.evaluate(()=>{window.inimecUser.role='LECTURA';reportRecord.autor_usuario_id=999;applyPermissions();});
  for(const id of ['previous','previous_toggle','technique','technique_toggle','technique_number'])assert.equal(await page.locator('#b313_global_'+id).isDisabled(),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Globales conservan las filas existentes, permiten editar HR/NE y guardan las excepciones',async()=>{
 const {page,context,errors}=await openApp();
 const add=number=>page.evaluate(number=>addB313Row({...window.__levelSample,no:'E-'+number}),number);
 const values=()=>page.evaluate(()=>collectB313Draft().rows.map(row=>[row.no,row.previous,row.technique,row.nivel]));
 const results=()=>page.evaluate(()=>calculateB313().map(row=>[row.v.no,row.tb,row.vcS,row.vcL,row.life,row.pmpo]));
 try {
  await prepareExcelReport(page,1);
  await page.evaluate(()=>{
    window.__levelSample=collectB313Draft().rows[0];
    for(const key of ['nivel','previous','technique','manualNivel','manualPrevious','manualTechnique'])delete window.__levelSample[key];
  });
  const rows=page.locator('#b313Rows tr');
  await add(2);
  assert.equal(await rows.nth(1).locator('[data-key="technique"]').inputValue(),'ME');
  await page.selectOption('#b313_global_technique','HR');
  assert.equal(await rows.nth(1).locator('[data-key="technique"]').inputValue(),'ME','Elegir HR no reemplaza elementos ya capturados con ME');
  await add(3);
  assert.equal(await rows.nth(2).locator('[data-key="nivel"]').inputValue(),'HR');
  for(const key of ['previous','technique','nivel'])assert.equal(await rows.nth(2).locator(`[data-key="${key}"]`).isEditable(),true);
  await rows.nth(2).locator('[data-key="nivel"]').fill('8');
  await rows.nth(2).locator('[data-key="previous"]').fill('0.24');
  await page.evaluate(()=>calculateB313());
  assert.equal(await rows.nth(2).locator('[data-key="nivel"]').inputValue(),'8');
  assert.equal(await rows.nth(2).locator('[data-key="technique"]').inputValue(),'HR');
  await rows.nth(2).locator('[data-key="technique"]').fill('11');
  await add(4);
  const before=await values(), calculated=await results();
  await page.uncheck('#b313_global_previous_toggle');
  assert.deepEqual(await values(),before,'Apagar Espesor anterior no borra NE ni valores numéricos existentes');
  await page.uncheck('#b313_global_technique_toggle');
  assert.deepEqual(await values(),before,'Apagar Técnica conserva HR, ME y los niveles existentes');
  assert.deepEqual(await results(),calculated,'Los interruptores no cambian resultados de filas ya capturadas');
  await page.fill('#b313_global_previous','0.5');await page.fill('#b313_global_technique_number','7');
  assert.deepEqual(await values(),before,'Editar un global tampoco sobrescribe filas previas');
  await add(5);
  assert.equal(await rows.nth(4).locator('[data-key="previous"]').inputValue(),'0.5');
  assert.equal(await rows.nth(4).locator('[data-key="technique"]').inputValue(),'7');
  await page.check('#b313_global_previous_toggle');await page.check('#b313_global_technique_toggle');
  assert.deepEqual((await values()).slice(0,4),before,'Encender nuevamente no reemplaza lo guardado');
  assert.equal(await rows.nth(4).locator('[data-key="previous"]').inputValue(),'0.5');
  await add(6);
  assert.equal(await rows.nth(5).locator('[data-key="previous"]').inputValue(),'NE');
  assert.equal(await rows.nth(5).locator('[data-key="technique"]').inputValue(),'ME');
  assert.equal(await rows.nth(5).locator('[data-key="nivel"]').inputValue(),'');
  await rows.nth(3).locator('[data-key="nivel"]').fill('');
  await rows.nth(4).locator('[data-reset-global="previous"]').click();
  assert.equal(await rows.nth(4).locator('[data-key="previous"]').inputValue(),'NE','Usar global sigue siendo una acción explícita por campo');
  const snapshot=await page.evaluate(()=>collectB313Draft());
  await page.evaluate(async()=>{await saveB313DraftToDatabase();await openReport(currentReportId);showSection('b313');});
  const reopened=await page.evaluate(()=>collectB313Draft());
  assert.deepEqual(reopened.levelValues,snapshot.levelValues);
  const fields=row=>[row.no,row.nivel,row.previous,row.technique,row.manualNivel,row.manualPrevious,row.manualTechnique];
  assert.deepEqual(reopened.rows.map(fields),snapshot.rows.map(fields));
  assert.equal(await rows.count(),6);
  assert.equal(await rows.nth(3).locator('[data-key="nivel"]').inputValue(),'','Un Nivel borrado manualmente sigue vacío aunque la técnica sea HR');
  const exported=await page.evaluate(()=>buildReportExportPayload().elements.map(row=>[row.nivel,row.previous,row.technique]));
  assert.deepEqual(exported,[['1','NE','ME'],['','NE','ME'],['8',0.24,'11'],['','NE','HR'],['','NE','7'],['','NE','ME']]);
  await page.locator('#b313GlobalsPanel').scrollIntoViewIfNeeded();await screenshot(page,'globales-valores-conservados',false);
  await page.evaluate(()=>{window.inimecUser.role='LECTURA';reportRecord.autor_usuario_id=999;applyPermissions();});
  for(const key of ['previous','technique','nivel'])assert.equal(await rows.nth(3).locator(`[data-key="${key}"]`).isDisabled(),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Resumen sin comentarios rojos conserva resultados pendientes y dictámenes',async()=>{
 const {page,context,errors}=await openApp();
 try {
  await prepareExcelReport(page,1);
  await page.fill('#b313Rows [data-key="current"]','');
  const result=await page.evaluate(()=>{
    const rows=calculateB313();
    return {life:rows[0].life,issues:b313ResultCache.get(document.querySelector('#b313Rows tr')).issues.length};
  });
  assert(result.issues>0,'Se conserva el diagnóstico interno');
  assert.equal(Number.isFinite(result.life),false,'No se inventa un resultado para ocultar los avisos');
  assert.equal(await page.locator('#b313Summary .calc-issues').count(),0);
  assert.doesNotMatch(await page.locator('#b313Summary').innerText(),/Fila 1:|faltan valores|no hay espesor/);
  assert.equal(await page.locator('#b313Summary strong').count(),4);
  assert.equal(await page.locator('#b313Rows [data-key="verdict"]').count(),1);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Globales antiguos conservan nivel y técnica fuera del selector ME/HR al reabrir',async()=>{
 const {page,context,errors}=await openApp();
 try {
  await prepareExcelReport(page,1);
  await page.evaluate(()=>{
    const draft=collectB313Draft();
    draft.levelValues={all:{nivel:'8',previous:'NE',technique:'UT'},levels:{'1':{previous:'0.3'}}};
    draft.rows[0].manualPrevious=false;draft.rows[0].manualTechnique=false;draft.rows[0].manualNivel=false;
    applyB313Draft(draft);
  });
  assert.deepEqual(await page.locator('#b313_global_technique option').allTextContents(),['ME','HR']);
  assert.equal(await page.isChecked('#b313_global_technique_toggle'),false);
  assert.equal(await page.inputValue('#b313_global_technique_number'),'');
  assert.equal(await page.inputValue('#b313Rows [data-key="technique"]'),'UT');
  assert.equal(await page.inputValue('#b313Rows [data-key="nivel"]'),'8');
  assert.equal(await page.inputValue('#b313Rows [data-key="previous"]'),'0.3');
  await page.uncheck('#b313_global_previous_toggle');await page.fill('#b313_global_previous','0.4');
  assert.equal(await page.inputValue('#b313Rows [data-key="previous"]'),'0.3');
  await page.check('#b313_global_technique_toggle');await page.selectOption('#b313_global_technique','HR');
  assert.equal(await page.inputValue('#b313Rows [data-key="technique"]'),'UT');
  await page.locator('#b313Rows [data-reset-global="technique"]').click();
  assert.equal(await page.inputValue('#b313Rows [data-key="nivel"]'),'8','Restablecer técnica no sobrescribe el nivel manual');
  await page.evaluate(async()=>{await saveB313DraftToDatabase();await openReport(currentReportId);});
  assert.equal(await page.inputValue('#b313Rows [data-key="previous"]'),'0.3');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Prefijo anclado, pegado de listas y exportación de números históricos sin mutar el guardado',async()=>{
 const {page,context,errors}=await openApp();
 const paste=async(selector,text)=>page.locator(selector).first().evaluate((input,text)=>{
   input.focus();const clipboardData=new DataTransfer();clipboardData.setData('text',text);
   input.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData}));
 },text);
 try {
  await page.click('#startReport');await page.fill('[name="numero_reporte"]','PEGADO');await page.click('#generalesNext');await page.click('#catalogAdd');
  const code=page.locator('#catalogTable [data-field="no_elemento"]').first();
  await code.press('Backspace');assert.equal(await code.inputValue(),'E-');
  await code.press('Delete');assert.equal(await code.inputValue(),'E-');
  await code.fill('e-E-12');assert.equal(await code.inputValue(),'E-12');
  await code.press('Control+a');await code.press('Backspace');assert.equal(await code.inputValue(),'E-');
  await paste('#catalogTable [data-field="no_elemento"]','12, e-13,E-E-14');
  assert.deepEqual(await page.locator('#catalogTable [data-field="no_elemento"]').evaluateAll(inputs=>inputs.map(i=>i.value)),['E-12','E-13','E-14']);
  await paste('#catalogTable [data-field="no_elemento"]','12\tTubo\t2\ne-13\tCodo\t2\nE-14\tTubo\t2');
  assert.deepEqual(await page.locator('#catalogTable [data-field="no_elemento"]').evaluateAll(inputs=>inputs.map(i=>i.value)),['E-12','E-13','E-14']);
  await page.click('#continueB313');await expectSection(page,'b313');
  await paste('#b313Rows [data-key="no"]','21\tE-22\te-e-23');
  assert.deepEqual(await page.locator('#b313Rows [data-key="no"]').evaluateAll(inputs=>inputs.map(i=>i.value)),['E-21','E-22','E-23']);
  await paste('#b313Rows [data-key="no"]','31\nE-32\n33\n34');
  assert.deepEqual(await page.locator('#b313Rows [data-key="no"]').evaluateAll(inputs=>inputs.map(i=>i.value)),['E-31','E-32','E-33','E-34']);
  await page.evaluate(async()=>{await saveB313DraftToDatabase();await openReport(currentReportId);showSection('b313');});
  assert.deepEqual(await page.evaluate(()=>collectB313Draft().rows.map(row=>row.no)),['E-31','E-32','E-33','E-34']);
  await page.locator('#b313Rows [data-key="no"]').first().fill('x');
  assert.match(await page.locator('#b313Rows [data-number-error]').last().textContent(),/Escribe el número/);
  assert.match(await page.evaluate(async()=>{try {await saveB313DraftToDatabase();return '';} catch(error){return error.message;}}),/Revisa los números/);

  await page.evaluate(()=>applyB313Draft({rows:[{no:'12',nivel:'1',previous:'NE',technique:'ME'}]}));
  assert.equal(await page.inputValue('#b313Rows [data-key="no"]'),'E-12');
  assert.equal(await page.evaluate(()=>collectB313Draft().rows[0].no),'12');
  assert.equal(await page.evaluate(()=>buildReportExportPayload().elements[0].no),'E-12');
  await page.evaluate(()=>{renderTemplatePreview();showSection('preview');});
  assert.equal(await page.locator('[data-excel-cell="B28"]').first().textContent(),'E-12');
  await page.evaluate(()=>showSection('catalogo'));await page.check('#catalogPrefixAll');
  assert.equal(await page.evaluate(()=>collectB313Draft().rows[0].no),'E-12','El interruptor convierte también números de cálculo distintos al catálogo');

  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Paneles del reporte: plegado independiente con teclado, tablas visibles y datos intactos',async()=>{
 const {page,context,errors}=await openApp();
 try {
  await prepareExcelReport(page,2);
  const before=await page.evaluate(()=>({draft:collectB313Draft(),elements:buildReportExportPayload().elements}));
  const general=page.locator('#b313GeneralPanel');
  const expandedHeight=(await general.boundingBox()).height;
  await general.locator('summary').press('Enter');
  assert.equal(await general.evaluate(el=>el.open),false);
  assert((await general.boundingBox()).height<expandedHeight/2);
  assert.equal(await page.locator('#b313GlobalsPanel').evaluate(el=>el.open),true);
  await page.locator('#b313GlobalsPanel > summary').press('Space');
  await page.locator('#b313SummaryPanel > summary').click();
  await page.locator('#signatureSelection > summary').click();
  for(const id of ['b313GeneralPanel','b313GlobalsPanel','b313SummaryPanel','signatureSelection'])assert.equal(await page.locator('#'+id).evaluate(el=>el.open),false);
  assert.equal(await page.locator('#b313Table').isVisible(),true);
  assert.equal(await page.locator('#b313AddRow').isVisible(),true);
  assert.equal(await page.locator('#b313Finish').isVisible(),true);
  assert.equal(await page.locator('#signersNext').isVisible(),true);
  assert.equal(await page.locator('#b313Rows [data-key="previous"]').first().isEditable(),true);
  const after=await page.evaluate(()=>({draft:collectB313Draft(),elements:buildReportExportPayload().elements}));
  assert.deepEqual(after,before,'Plegar no debe cambiar datos, cálculos ni exportación');
  await page.evaluate(async()=>{await saveB313DraftToDatabase();await openReport(currentReportId);showSection('b313');});
  assert.equal(await general.evaluate(el=>el.open),false);
  assert.deepEqual(await page.evaluate(()=>buildReportExportPayload().elements),before.elements);
  for(const theme of ['light','dark']) {
    await page.evaluate(theme=>applyTheme(theme),theme);
    await general.scrollIntoViewIfNeeded();await screenshot(page,'paneles-plegados-'+theme,false);
  }
  await page.locator('#section-b313 [data-report-step="seleccion-firmantes"]').click();
  await page.waitForFunction(()=>document.querySelector('#signatureSelection').open);
  assert.equal(await general.evaluate(el=>el.open),false,'Ir a Firmantes solo abre su panel');
  await page.evaluate(()=>showSection('catalogo'));
  await page.locator('#catalogOptionsPanel > summary').click();
  assert.equal(await page.locator('#catalogTable').isVisible(),true);
  assert.equal(await page.locator('#continueB313').isVisible(),true);
  await page.evaluate(()=>showSection('elementos'));
  assert.equal(await page.locator('#elementsTable').isVisible(),true);
  for(const id of ['catalogTable','b313Table','elementsTable'])assert.equal(await page.locator('#'+id).evaluate(el=>el.closest('details')),null);
  await page.evaluate(()=>showSection('preview'));
  assert.equal(await page.locator('#reportPreviewPages table').first().isVisible(),true);
  assert.equal(await page.locator('#printReport').isVisible(),true);
  await page.click('#printReport');
  await page.waitForFunction(()=>window.__ipcCalls.some(call=>call.method==='exportReport'));
  assert.deepEqual(await page.evaluate(()=>window.__ipcCalls.filter(call=>call.method==='exportReport').at(-1).payload.elements),JSON.parse(JSON.stringify(before.elements)));
  await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem('inimec_report_panels')).b313GeneralPanel===false);
  await page.reload();await page.waitForFunction(()=>!document.body.classList.contains('auth-locked'));
  assert.equal(await general.evaluate(el=>el.open),false,'Se conserva la preferencia al recargar la misma ventana');
  await general.evaluate(el=>el.open=true);
  assert.equal(await page.locator('#b313GlobalsPanel').evaluate(el=>el.open),false,'Los paneles mantienen estados independientes');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Encabezado y equipo desplegables: validación abre el campo requerido sin perder datos',async()=>{
 const {page,context,errors}=await openApp();
 try {
  await page.click('#startReport');
  const header=page.locator('#reportHeaderPanel');
  await header.locator('summary').click();
  assert.equal(await page.locator('#generalesNext').isVisible(),true);
  await page.click('#generalesNext');
  assert.equal(await header.evaluate(el=>el.open),true);
  assert.equal(await page.locator('[name="numero_reporte"]').evaluate(el=>document.activeElement===el),true);
  await page.fill('[name="numero_reporte"]','DESPLEGABLE');await page.fill('[name="cliente"]','Cliente de prueba');
  await header.locator('summary').click();await page.click('#generalesNext');
  await expectSection(page,'catalogo');
  await page.evaluate(()=>showSection('generales'));
  assert.equal(await header.evaluate(el=>el.open),false);
  await header.locator('summary').press('Enter');
  assert.equal(await page.inputValue('[name="cliente"]'),'Cliente de prueba');
  await page.evaluate(()=>showSection('equipo'));
  await page.fill('#equipmentForm [name="identificador_equipo"]','EQ-20');
  await page.locator('#reportEquipmentPanel > summary').click();
  await page.locator('#reportOperationPanel > summary').click();
  assert.equal(await page.locator('#saveEquipment').isVisible(),true);
  assert.equal(await page.inputValue('#equipmentForm [name="identificador_equipo"]'),'EQ-20');
  assert.equal(await page.locator('details.report-panel').count(),10);
  await page.evaluate(()=>{window.inimecUser.role='LECTURA';reportRecord.autor_usuario_id=999;applyPermissions();});
  await page.locator('#reportEquipmentPanel > summary').click();
  assert.equal(await page.locator('#reportEquipmentPanel').evaluate(el=>el.open),true,'Lector puede desplegar para consultar');
  assert.equal(await page.locator('#equipmentForm [name="identificador_equipo"]').isDisabled(),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Prefijo en Configuración: guardado explícito, pegado, historial, conversión y exportación',async()=>{
 const {page,context,errors}=await openApp();
 const settings=async prefix=>{await page.evaluate(()=>showSection('configuracion'));await page.fill('#elementPrefixSetting',prefix);await page.click('#applySettings');};
 try {
  await page.click('#startReport');await page.fill('[name="numero_reporte"]','PREFIJO-CONFIG');await page.click('#generalesNext');
  await page.click('#catalogAdd');
  await page.fill('#catalogTable [data-field="no_elemento"]','1');await page.fill('#catalogTable [data-field="elemento"]','Tramo anterior');
  await page.evaluate(()=>showSection('configuracion'));
  await page.fill('#elementPrefixSetting','TUB-');
  assert.equal(await page.evaluate(()=>currentElementPrefix()),'E-');
  await page.fill('#elementPrefixSetting','12');await page.click('#applySettings');
  assert.match(await page.locator('#elementPrefixError').textContent(),/empieza con una letra/);
  await page.fill('#elementPrefixSetting','tub-');await page.click('#applySettings');await expectSection(page,'catalogo');
  assert.equal(await page.evaluate(()=>currentElementPrefix()),'TUB-');
  assert.equal(await page.inputValue('#catalogTable [data-field="no_elemento"]'),'E-1');
  await page.click('#catalogAdd');
  const code=page.locator('#catalogTable [data-field="no_elemento"]').nth(1);
  assert.equal(await code.inputValue(),'TUB-');
  assert.equal(await code.evaluate(el=>el.selectionStart),4);
  await code.press('Backspace');assert.equal(await code.inputValue(),'TUB-');
  await code.evaluate(input=>{
    const clipboardData=new DataTransfer();clipboardData.setData('text','2\nTUB-3\ne-4');
    input.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData}));
  });
  for(const field of (await page.locator('#catalogTable [data-field="elemento"]').all()).slice(1))await field.fill('Tubo');
  await page.click('#continueB313');await expectSection(page,'b313');
  assert.deepEqual(await page.locator('#b313Rows [data-key="no"]').evaluateAll(inputs=>inputs.map(i=>i.value)),['E-1','TUB-2','TUB-3','TUB-4']);
  await page.evaluate(async()=>{await saveB313DraftToDatabase();await openReport(currentReportId);showSection('b313');});
  assert.deepEqual(await page.evaluate(()=>buildReportExportPayload().elements.map(row=>row.no)),['E-1','TUB-2','TUB-3','TUB-4']);
  await page.evaluate(()=>{renderTemplatePreview();showSection('preview');});
  assert.equal(await page.locator('[data-excel-cell="B29"]').textContent(),'TUB-2');
  await page.evaluate(()=>showSection('catalogo'));await page.check('#catalogPrefixAll');
  assert.equal(await page.locator('#catalogTable [data-field="no_elemento"]').first().inputValue(),'TUB-1');
  assert.equal(await page.locator('#b313Rows [data-key="no"]').first().inputValue(),'TUB-1');
  await page.evaluate(()=>saveB313CatalogAndContinue());
  await settings('L2/');
  assert.equal(await page.isChecked('#catalogPrefixAll'),false,'Cambiar el prefijo no autoriza otra conversión automática');
  assert.equal(await page.locator('#b313Rows [data-key="no"]').first().inputValue(),'TUB-1');
  await page.evaluate(()=>showSection('b313'));await page.click('#b313AddRow');
  const newCode=page.locator('#b313Rows [data-key="no"][data-number-prefix="L2/"]');
  assert.equal(await newCode.inputValue(),'L2/');
  await newCode.fill('5');
  assert.equal(await newCode.inputValue(),'L2/5');
  await page.evaluate(()=>{clearTimeout(b313SaveTimer);clearTimeout(catalogSaveTimer);});
  await page.reload();await page.waitForFunction(()=>!document.body.classList.contains('auth-locked'));
  assert.equal(await page.evaluate(()=>currentElementPrefix()),'L2/');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Interruptores compactos y comentarios de interfaz solo en el código',async()=>{
 const {page,context,errors}=await openApp();
 try {
  await prepareExcelReport(page,1);
  for(const theme of ['light','dark']) {
    await page.evaluate(theme=>applyTheme(theme),theme);
    for(const id of ['b313_global_previous_toggle','b313_global_technique_toggle']) {
      const size=await page.locator('#'+id).boundingBox();assert.equal(size.width,28);assert.equal(size.height,16);
    }
    await page.locator('#b313GlobalsPanel').scrollIntoViewIfNeeded();await screenshot(page,'interruptores-minimos-'+theme,false);
  }
  assert.equal(await page.locator('#b313GridHelp,.report-panel-description,.excel-folder-help,.export-fields-note').count(),0);
  assert.doesNotMatch(await page.locator('#section-b313').innerText(),/Valores iniciales para nuevas filas|Flechas: moverse/);
  await page.locator('#b313_global_previous_toggle').press('Space');
  assert.equal(await page.inputValue('#b313_global_previous'),'');
  await page.evaluate(()=>showSection('preview'));
  const size=await page.locator('#openExcelAfterExport').boundingBox();assert.equal(size.width,28);assert.equal(size.height,16);
  assert(fs.readFileSync(path.join(root,'src/render/views/sections/b313.html'),'utf8').includes('<!-- Comentario de interfaz (no visible):'));
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
