const {test} = require('node:test');
const assert = require('node:assert/strict');
const {nextReportWorkflow:next} = require('../src/services/report-workflow');
const draft = {estado:'BORRADOR',estado_manual:0,paso_alcanzado:2};

test('Estado automático: elementos es Borrador, cálculos En proceso y exportación Aprobado sin retroceder', () => {
  assert.deepEqual(next(draft,'automatic'),draft);
  const process=next(draft,'calculations');
  assert.deepEqual(process,{estado:'EN_REVISION',estado_manual:0,paso_alcanzado:3});
  const approved=next(process,'exported');
  assert.deepEqual(approved,{estado:'APROBADO',estado_manual:0,paso_alcanzado:5});
  assert.deepEqual(next(approved,'calculations'),approved);
});
test('Un estado manual persiste al navegar, puede restaurarse y una nueva exportación aprueba', () => {
  const manual=next(draft,'manual','BORRADOR');
  const process=next(manual,'calculations');
  assert.deepEqual(process,{estado:'BORRADOR',estado_manual:1,paso_alcanzado:3});
  assert.equal(next(process,'automatic').estado,'EN_REVISION');
  const approved=next(process,'exported');
  assert.equal(approved.estado_manual,0);
  const corrected=next(approved,'manual','EN_REVISION');
  assert.deepEqual(next(corrected,'calculations'),corrected);
  assert.equal(next(corrected,'automatic').estado,'APROBADO');
  assert.deepEqual(next(corrected,'exported'),approved);
});
test('Estados inválidos se rechazan; estados históricos manuales no se pierden al navegar', () => {
  for (const status of ['CERRADO','CANCELADO','ADMIN',null])assert.throws(()=>next(draft,'manual',status),/inválido/);
  assert.throws(()=>next(draft,'desconocido'),/inválida/);
  const legacy={estado:'CERRADO',estado_manual:1,paso_alcanzado:2};
  assert.equal(next(legacy,'calculations').estado,'CERRADO');
  assert.deepEqual(draft,{estado:'BORRADOR',estado_manual:0,paso_alcanzado:2});
});
