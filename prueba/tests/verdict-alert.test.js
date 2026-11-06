const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({});
vm.runInContext(
  fs.readFileSync(
    require('node:path').join(
      __dirname,
      '../src/render/js/domain/b313-calculation.js'
    ),
    'utf8'
  ),
  context
);
const verdict = context.defaultB313Verdict;
test('Dictamen por defecto: TVR menor a 5 es Alerta, incluido cero o negativo, sin redondear el umbral', () => {
  for (const life of [-1, 0, 4.999999])
    for (const computedVerdict of ['CUMPLE', 'NO CUMPLE'])
      assert.equal(verdict({ life, computedVerdict }), 'Alerta');
  for (const life of [5, 5.000001, 10, 30])
    for (const computedVerdict of ['CUMPLE', 'NO CUMPLE'])
      assert.equal(verdict({ life, computedVerdict }), computedVerdict);
});
test('Alerta sustituye al dictamen pendiente; la política no cambia resultados ni fechas', () => {
  const result = {
    life: NaN,
    computedVerdict: 'PENDIENTE',
    tb: 0.05,
    pmpo: 1000,
    nextDate: '—'
  };
  const before = { ...result };
  assert.equal(verdict(result), 'Alerta');
  assert.deepEqual(result, before);
  assert.equal(verdict({ life: NaN, computedVerdict: 'CUMPLE' }), 'CUMPLE');
});
