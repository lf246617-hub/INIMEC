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

test('Prueba local abre sin login, permite captura y tema; informa fallo de base sin sesión ficticia',async()=>{
 const context=await browser.newContext();
 await context.addInitScript(()=>{
  window.inimec={sessionStatus:async()=>({connected:true}),listReports:async()=>[],listSignerCatalog:async()=>[],
   saveReport:async data=>({id:1,numero_reporte:data.report.numero_reporte,autor_usuario_id:null}),
   saveReportB313Draft:async()=>({saved:true}),listReportB313Catalog:async()=>[],getReportB313Draft:async()=>null,
   connectionInfo:async()=>{throw new Error('Servidor local no disponible');}};
 });
 const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
 try {
  await page.goto(baseURL+'/src/render/views/index.html');
  await page.waitForFunction(()=>document.querySelector('#recentRows').textContent.includes('Todavía'));
  assert.equal(await page.locator('#loginForm,#authScreen,.user-menu,[data-section="usuarios"]').count(),0);
  await page.click('#startReport');
  await page.fill('[name="numero_reporte"]','PRUEBA-LOCAL');await page.fill('[name="cliente"]','Cliente de ensayo');
  await page.click('#generalesNext');await page.waitForSelector('#section-catalogo.show');
  await page.evaluate(()=>showSection('configuracion'));
  await page.selectOption('#themeSetting','light');await page.click('#applySettings');
  assert.equal(await page.locator('body').evaluate(el=>el.classList.contains('theme-light')),true);
  await page.evaluate(()=>showSection('configuracion'));await page.click('#testServerConnection');
  assert.match(await page.locator('#serverConnectionResult').innerText(),/no disponible/);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
