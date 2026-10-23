const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname,'..');
const shell = fs.readFileSync(path.join(root,'src/render/views/shell.html'),'utf8');
const inicio = fs.readFileSync(path.join(root,'src/render/views/sections/inicio.html'),'utf8');
const core = fs.readFileSync(path.join(root,'src/render/js/modules/core.js'),'utf8');
const generated = fs.readFileSync(path.join(root,'src/render/views/index.html'),'utf8');
assert.ok(shell.indexOf('<header class="topbar"') < shell.indexOf('<!-- SECTIONS_INJECT_HERE -->'), 'El encabezado debe estar antes de las pantallas');
assert.equal((inicio.match(/id="startReport"/g)||[]).length,1,'Inicio debe tener un único botón Nuevo reporte');
assert.ok(!shell.includes('id="newReport"'), 'No debe existir botón Nuevo reporte repetido en la barra');
assert.ok(core.includes("$('#refreshPreview')?.addEventListener"), 'El controlador opcional no debe impedir registrar los siguientes botones');
assert.ok(core.includes("document.body.dataset.activeSection = name"));
assert.ok(generated.indexOf('<header class="topbar"') < generated.indexOf('id="section-inicio"'));
for (const id of ['startReport','generalesNext','continueB313','b313Finish','previewBack','printReport','searchButton']) {
  assert.ok(generated.includes(`id="${id}"`), `Falta botón funcional ${id}`);
}
assert.ok(core.includes("showSection('generales')"));
assert.ok(core.includes("$('#generalesNext')?.addEventListener"));
assert.ok(core.includes("$('#b313Finish')?.addEventListener"));
console.log('Navegación y jerarquía visual: OK');
