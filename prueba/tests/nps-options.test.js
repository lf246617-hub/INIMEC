const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const core = fs.readFileSync(path.join(__dirname, '../src/render/js/modules/core.js'), 'utf8');
const moduleCode = require('./helpers/renderer-source').readRendererSource();
// La versión actual utiliza NPS editable y un catálogo contextual de espesores;
// no existe el antiguo selector <select> NPS que buscaba este test.
assert.match(core, /\[\s*'nps'\s*,\s*'D \(Pulg\.\)'\s*,\s*'text'\s*\]/, 'Falta la columna NPS editable.');
assert.ok(moduleCode.includes('function normalizeNps('), 'Falta normalización de NPS.');
assert.ok(moduleCode.includes('function catalogRowsForNps('), 'Falta filtro de catálogo por NPS.');
assert.ok(moduleCode.includes('function updateNominalThickness('), 'Falta catálogo de espesores nominales.');
assert.ok(moduleCode.includes('NPS no disponible') || moduleCode.includes('No se encontraron espesores en el catálogo'), 'Falta estado de catálogo sin coincidencias.');
console.log('OK: NPS editable con catálogo de espesores filtrado por NPS.');
