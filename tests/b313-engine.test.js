const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadDomainContext } = require('./helpers/renderer-source');
const engine = loadDomainContext().calculateB313Element;
const parameters = { pressure: 14.69693589, pressureKg: 1.0333, lastDate: '2026-10-23', buildDate: 2000, eDefault: 1, w: 1, y: 0.4 };
const values = { nps: '2', od: 2.375, smys: 20000, current: 0.1, initial: 0.154, previous: 0.12, previousYear: 2020, e: 1 };

test('El motor calcula presión, corrosión y vida útil sin redondear los resultados internos', () => {
  const result = engine(values, parameters);
  assert.equal(result.tb, parameters.pressure * values.od / (2 * values.smys + parameters.y * parameters.pressure));
  assert.equal(result.vcS, (0.12 - 0.1) / 6);
  assert.equal(result.vcL, (0.154 - 0.1) / 26);
  assert.equal(result.struct, 0.05);
  assert.equal(result.tRequired, 0.05);
  assert.equal(result.life, (0.1 - 0.05) / result.vcUsed);
  assert.equal(result.computedVerdict, 'CUMPLE');
  assert.match(result.nextDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(values.struct, undefined, 'La función no debe modificar los datos de entrada');
});

test('Un espesor por debajo del requerido conserva cálculos independientes y NO CUMPLE', () => {
  const result = engine({ ...values, current: 0.04, previous: 'NE' }, parameters);
  assert.equal(result.vcS, 0.00625);
  assert.equal(result.computedVerdict, 'NO CUMPLE');
  assert(Number.isFinite(result.tb));
  assert(Number.isFinite(result.pmpo));
  assert(result.life < 0);
});

test('NPS fuera del catálogo no inventa espesor estructural ni vida útil', () => {
  const result = engine({ ...values, nps: '5' }, parameters);
  assert(Number.isNaN(result.struct));
  assert(Number.isNaN(result.life));
  assert(Number.isFinite(result.tb));
  assert.equal(result.computedVerdict, 'PENDIENTE');
});

test('Entradas incompletas dejan los resultados pendientes', () => {
  const result = engine({ ...values, current: NaN }, parameters);
  assert(Number.isNaN(result.tb));
  assert(Number.isNaN(result.pmpo));
  assert.equal(result.nextDate, '—');
  assert.equal(result.computedVerdict, 'PENDIENTE');
});

test('Cada fila utiliza su año de construcción para calcular LT y vida remanente', () => {
  const first = engine({ ...values, previous: NaN, initial: 0.25, buildYear: 1990 }, parameters);
  const second = engine({ ...values, previous: NaN, initial: 0.25, buildYear: 2010 }, parameters);
  assert.equal(first.buildYear, 1990);
  assert.equal(second.buildYear, 2010);
  assert.equal(first.longYears, 36);
  assert.equal(second.longYears, 16);
  assert.equal(first.vcL, (0.25 - 0.1) / 36);
  assert.equal(second.vcL, (0.25 - 0.1) / 16);
  assert.notEqual(first.life, second.life);
});

test('E y años explícitos de la fila tienen prioridad sobre valores generales distintos', () => {
  const row = { ...values, e: 0.8, previousYear: 2024, buildYear: 2010 };
  const result = engine(row, { ...parameters, eDefault: 0.3, previousYear: 2015, buildDate: 1980 });
  assert.equal(result.e, 0.8);
  assert.equal(result.previousYear, 2024);
  assert.equal(result.buildYear, 2010);
  assert.equal(result.shortYears, 2);
  assert.equal(result.longYears, 16);
  assert.equal(result.denTb, 2 * row.smys * row.e + parameters.y * parameters.pressure);
});

test('Un valor explícito vacío o inválido no se sustituye por el general', () => {
  for (const invalid of [NaN, null, undefined, 0]) {
    const result = engine({ ...values, e: invalid, previousYear: invalid, buildYear: invalid }, { ...parameters, previousYear: 2020 });
    assert(Number.isNaN(result.e), 'E inválido en la fila no debe heredar E general');
    assert(Number.isNaN(result.previousYear), 'Año previo inválido en la fila no debe heredar el general');
    assert(Number.isNaN(result.buildYear), 'Año de construcción inválido en la fila no debe heredar el general');
    assert(Number.isNaN(result.tb));
    assert(Number.isNaN(result.vcL));
    assert(Number.isNaN(result.life));
  }
});

test('Los datos antiguos sin propiedades por fila pueden heredar los generales', () => {
  const legacy = { ...values };
  delete legacy.e;
  delete legacy.previousYear;
  const result = engine(legacy, { ...parameters, previousYear: 2020 });
  assert.equal(result.e, 1);
  assert.equal(result.previousYear, 2020);
  assert.equal(result.buildYear, 2000);
  assert.equal(result.shortYears, 6);
  assert.equal(result.longYears, 26);
});
