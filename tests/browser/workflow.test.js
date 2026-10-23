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

async function openApp({ offline = false, viewport = { width: 1440, height: 1000 } } = {}) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(({ offline }) => {
    let nextId = 1;
    const reports = new Map(), catalogs = new Map(), drafts = new Map();
    const copy = value => JSON.parse(JSON.stringify(value));
    const connected = () => { if (offline) throw new Error('MySQL no disponible (prueba simulada)'); };
    window.__ipcCalls = [];
    window.inimec = {
      testConnection: async () => { connected(); return { connected: true, database: 'prueba_simulada' }; },
      listReports: async () => { connected(); return [...reports.values()].map(data => data.report); },
      saveReport: async data => {
        connected();
        const id = Number(data.report.id_reporte) || nextId++;
        reports.set(id, copy({ ...data, report: { ...data.report, id_reporte: id } }));
        window.__ipcCalls.push({ method: 'saveReport', id });
        return { id, numero_reporte: data.report.numero_reporte };
      },
      getReport: async id => copy(reports.get(Number(id)) || null),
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
      getB313Diameter: async nps => Number(nps) === 2 ? { diametro_exterior_pulg: 2.375 } : null
    };
  }, { offline });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(baseURL + '/src/render/views/index.html');
  await page.waitForFunction(() => document.querySelector('#statConnection').textContent !== '—');
  return { page, context, errors };
}
async function expectSection(page, name) {
  await page.waitForFunction(name => document.querySelector(`#section-${name}`)?.classList.contains('show'), name);
}
async function screenshot(page, name, fullPage = true) {
  fs.mkdirSync(path.join(root, 'test-results'), { recursive: true });
  await page.screenshot({ path: path.join(root, 'test-results', name + '.png'), fullPage, animations: 'disabled' });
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
    assert.match(await page.locator('#toast').innerText(), /Falló el guardado simulado/);
    await page.evaluate(() => { window.__failDraft = false; });
    await page.click('#b313Finish');
    await expectSection(page, 'preview');
    assert.equal(await page.locator('#pv_numero').innerText(), 'PRUEBA-001');
    assert.match(await page.locator('#previewCalcRows').innerText(), /Tramo de línea/);
    assert.match(await page.locator('#previewCalcRows').innerText(), /NO CUMPLE/);
    assert.equal(await page.locator('#previewCalcRows tr').first().locator('td').nth(8).innerText(), '0.1', 'El reporte final debe mostrar el espesor actual capturado');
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
    assert.equal(await page.locator('#statConnection').innerText(), 'Sin conexión');
    await page.click('#startReport');
    await page.fill('[name="numero_reporte"]', 'NO-GUARDADO');
    await page.click('#generalesNext');
    await expectSection(page, 'generales');
    assert.match(await page.locator('#toast').innerText(), /no disponible/);
    assert.equal(await page.evaluate(() => window.__ipcCalls.length), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

async function chooseTheme(page, theme) {
  await page.click('#toggleSidebar');
  await page.click('#openSettings');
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
    assert.equal(await page.locator('#b313_pressure_psi').inputValue(), String(Math.round(converted)), 'Psi debe mostrarse redondeado a un entero');
    let pressure = await page.evaluate(() => calculateB313().at(-1).pressure);
    assert(Math.abs(pressure - converted) < 1e-12, 'El motor debe usar la conversión completa antes del redondeo visual');
    const savedDraft = await page.evaluate(() => collectB313Draft());
    assert(Math.abs(Number(savedDraft.fields.b313_pressure_psi) - converted) < 1e-12, 'El borrador debe conservar la precisión de psi');
    await page.evaluate(draft => { resetB313Parameters(); applyB313Draft(draft); }, savedDraft);
    assert.equal(await page.locator('#b313_pressure_psi').inputValue(), String(Math.round(converted)));
    pressure = await page.evaluate(() => calculateB313().at(-1).pressure);
    assert(Math.abs(pressure - converted) < 1e-12, 'Restaurar un borrador no debe redondear el valor de cálculo');
    await page.fill('#b313_pressure_psi', '123.4567');
    await page.locator('#b313_pressure_psi').press('Tab');
    assert.equal(await page.locator('#b313_pressure_psi').inputValue(), '123');
    pressure = await page.evaluate(() => calculateB313().at(-1).pressure);
    assert(Math.abs(pressure - 123.4567) < 1e-12, 'La presión psi escrita manualmente conserva sus decimales para el motor');

    const sidebarBackgrounds = [];
    for (const theme of ['light', 'dark']) {
      await chooseTheme(page, theme);
      await page.click('#toggleSidebar');
      const sidebar = page.locator('#appSidebar');
      sidebarBackgrounds.push(await sidebar.evaluate(element => getComputedStyle(element).backgroundColor));
      const navColors = await renderedColors(sidebar.locator('.nav-item').first());
      assert(contrastRatio(navColors.foreground, navColors.background) >= 4.5, `El menú ${theme} debe tener contraste legible`);
      const activeColors = await renderedColors(sidebar.locator('.nav-item.active'));
      assert(contrastRatio(activeColors.foreground, activeColors.background) >= 4.5, `La sección activa del menú ${theme} debe ser legible`);
      await screenshot(page, `menu-${theme}`);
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
