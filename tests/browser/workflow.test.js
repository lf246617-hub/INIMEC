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
async function screenshot(page, name) {
  fs.mkdirSync(path.join(root, 'test-results'), { recursive: true });
  await page.screenshot({ path: path.join(root, 'test-results', name + '.png'), fullPage: true, animations: 'disabled' });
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
    await page.evaluate(() => renderB313FormulaDetails(calculateB313()));
    const structuralValue = page.locator('[data-audit-value="0-3"]');
    await page.selectOption('[data-audit-round="0-3"]', 'round');
    assert.equal(await structuralValue.innerText(), '0', 'La auditoría debe redondear el espesor estructural de su propia fila');
    await page.selectOption('[data-audit-round="0-3"]', 'decimals');
    assert.equal(await structuralValue.innerText(), '0.05');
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
