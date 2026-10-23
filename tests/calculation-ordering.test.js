const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');const view=fs.readFileSync(path.join(root,'src/render/views/sections/b313.html'),'utf8');const js=fs.readFileSync(path.join(root,'src/render/js/modules/calculos.b313.js'),'utf8');const catalog=fs.readFileSync(path.join(root,'src/render/views/sections/catalogo.html'),'utf8');
for(const id of ['b313Sort','b313SortDirection','b313FilterMaterial','b313FilterVerdict','b313ResetFilters','b313VisibleCount'])assert.ok(view.includes(`id="${id}"`));
assert.ok(!catalog.includes('catalogSearch'),'El catálogo no debe tener buscador');assert.ok(!view.includes('type="search"'),'La plantilla no debe tener buscador');
for(const token of ['function b313SortRows','function updateB313Visibility','b313-drag-handle','dragstart','dragover','dragend','scheduleB313Save','function collectB313Draft'])assert.ok(js.includes(token),token);
console.log('OK: filtros sin buscador, ordenación y arrastre en la plantilla B31.3');
