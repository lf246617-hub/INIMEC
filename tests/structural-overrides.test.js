const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadDomainContext } = require('./helpers/renderer-source');
const engine = loadDomainContext().calculateB313Element;
const parameters = { pressure: 14.69693589, pressureKg: 1.0333, lastDate: '2026-10-23', buildDate: 2000, eDefault: 1, w: 1, y: 0.4 };
const values = { nps: '2', od: 2.375, smys: 20000, current: 0.1, initial: 0.154, previous: 'NE', previousYear: 2020, e: 1 };

test('El espesor manual tiene prioridad y actualiza requerido, alerta, vida y dictamen', () => {
  const automatic = engine(values, parameters);
  for (const flag of [true, '1']) {
    const result = engine({ ...values, struct: 0.12, manualStruct: flag }, parameters);
    assert.equal(result.structural.source, 'manual');
    assert.equal(result.structural.value, 0.12);
    assert.equal(result.struct, 0.12);
    assert.equal(result.tRequired, Math.max(result.tb, 0.12));
    assert.equal(result.tAlert, Math.max(result.tb, 0.12) + 0.02);
    assert.equal(result.life, (values.current - result.tRequired) / result.vcUsed);
    assert.equal(result.computedVerdict, 'NO CUMPLE');
    assert.equal(automatic.computedVerdict, 'CUMPLE');
    assert.notEqual(result.life, automatic.life);
    assert.equal(result.tb, automatic.tb, 'El modo estructural no cambia la ecuación de presión interna');
    assert.equal(result.pmpo, automatic.pmpo, 'El modo estructural no cambia PMPO');
    assert.equal(result.vcS, automatic.vcS);
    assert.equal(result.vcL, automatic.vcL);
  }
});

test('El modo automático ignora valores estructurales almacenados sin una edición manual explícita', () => {
  for (const flag of [undefined, false, '0']) {
    const result = engine({ ...values, struct: 9.99, manualStruct: flag }, parameters);
    assert.equal(result.structural.source, 'table');
    assert.equal(result.struct, 0.05);
    assert.equal(result.tRequired, Math.max(result.tb, 0.05));
    assert.equal(result.computedVerdict, 'CUMPLE');
  }
});

test('Un espesor manual vacío o inválido deja dependientes pendientes sin volver a la tabla', () => {
  for (const invalid of [NaN, null, undefined, '', 0, -0.1, Infinity]) {
    const result = engine({ ...values, struct: invalid, manualStruct: true }, parameters);
    assert.equal(result.structural.source, 'manual');
    assert(Number.isNaN(result.struct), `No debe inventar un te para ${String(invalid)}`);
    assert.equal(result.validRequired, false);
    assert(Number.isNaN(result.tRequired));
    assert(Number.isNaN(result.tAlert));
    assert(Number.isNaN(result.life));
    assert.equal(result.computedVerdict, 'PENDIENTE');
    assert(Number.isFinite(result.tb));
    assert(Number.isFinite(result.pmpo));
  }
});

test('Un valor manual positivo permite evaluar un NPS o presión fuera del catálogo', () => {
  for (const [nps, pressureKg] of [['5', 20], ['2', 434]]) {
    const local = { ...parameters, pressureKg };
    const automatic = engine({ ...values, nps }, local);
    const manual = engine({ ...values, nps, manualStruct: true, struct: 0.08 }, local);
    assert(Number.isNaN(automatic.struct));
    assert.equal(manual.struct, 0.08);
    assert.equal(manual.structural.source, 'manual');
    assert.equal(manual.validRequired, true);
    assert(Number.isFinite(manual.life));
    assert.equal(manual.computedVerdict, 'CUMPLE');
    assert.equal(manual.tb, automatic.tb);
    assert.equal(manual.pmpo, automatic.pmpo);
  }
});
