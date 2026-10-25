const assert = require('node:assert/strict');
const vm = require('node:vm');
const { test } = require('node:test');
const reference = require('./fixtures/table-d2a-reference.json');
const { loadDomainContext } = require('./helpers/renderer-source');
const context = loadDomainContext();

test('La tabla D.2a coincide con las 22 filas y 6 clases de la imagen recibida', () => {
  const actualNps = vm.runInContext('Object.keys(structuralThicknessTable)', context);
  const actualClasses = vm.runInContext('[...structuralPressureClasses]', context);
  assert.deepEqual(Array.from(actualNps).sort(), Object.keys(reference.rows).sort());
  assert.deepEqual(Array.from(actualClasses), reference.pressureClasses);
  let checked = 0;
  for (const [nps, thicknesses] of Object.entries(reference.rows)) {
    for (let i = 0; i < reference.pressureClasses.length; i++) {
      const pressure = reference.pressureClasses[i];
      const result = context.getStructuralThickness(nps, pressure);
      assert.equal(result.value, thicknesses[i], `NPS ${nps}, clase ${pressure}`);
      assert.equal(result.pressureClass, pressure);
      checked++;
    }
  }
  assert.equal(checked, 132);
});

test('Las presiones entre clases seleccionan la primera clase igual o superior', () => {
  for (const [nps, thicknesses] of Object.entries(reference.rows)) {
    assert.equal(context.getStructuralThickness(nps, 1).value, thicknesses[0]);
    for (let i = 1; i < reference.pressureClasses.length; i++) {
      const between = (reference.pressureClasses[i - 1] + reference.pressureClasses[i]) / 2;
      const result = context.getStructuralThickness(nps, between);
      assert.equal(result.value, thicknesses[i], `NPS ${nps}, presión ${between}`);
      assert.equal(result.pressureClass, reference.pressureClasses[i]);
    }
  }
  assert.equal(context.getStructuralThickness('1/4', 20.03).value, 0.05);
  assert.equal(context.getStructuralThickness('NPS 2.5', 52.03).value, 0.08);
  assert.equal(context.getStructuralThickness('3 1/2', 156.18).value, 0.135);
});

test('El modo de tabla no inventa espesores fuera de NPS o presión disponibles', () => {
  for (const [nps, pressure] of [['5', 20], ['2', 434], ['2', NaN], ['2', -1]]) {
    assert(Number.isNaN(context.getStructuralThickness(nps, pressure).value));
  }
});

test('La regla NE conserva Vc(ST)=0.00625', () => {
  const result = context.calculateB313Element(
    { nps: '2', od: 2.375, smys: 20000, current: 0.1, initial: 0.2, e: 1, previous: 'NE', previousYear: 2020 },
    { pressure: 14.69693589, pressureKg: 1.0333, lastDate: '2026-10-23', buildDate: 2000, eDefault: 1, w: 1, y: 0.4 }
  );
  assert.equal(result.vcS, 0.00625);
});
