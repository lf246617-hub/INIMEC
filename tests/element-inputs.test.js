const {test}=require('node:test');
const assert=require('node:assert/strict');
const inputs=require('../src/render/js/domain/element-inputs');
test('Número de elemento: prefijo único, espacios, mayúsculas, ceros y rechazo de números vacíos',()=>{
  for(const [value,expected] of [['12','E-12'],[' E-12 ','E-12'],['e- 001','E-001'],[' 0 ','E-0']])assert.equal(inputs.number(value),expected);
  for(const value of ['', 'E-', 'e-  ', 'E-E-12', '12.2', '-3', '12x', '1'.repeat(49)])assert.throws(()=>inputs.number(value));
  assert.equal(inputs.numberKey('E-0012'),inputs.numberKey('12'));
});
test('Migración de números respeta legados desactivados y detecta colisiones sin modificar los datos',()=>{
  const rows=[{value:'12',original:'12'},{value:'E-13',original:'E-13'},{value:'e-014',original:'e-014'}];
  assert.deepEqual(inputs.numbers(rows).values,['12','E-13','E-014']);
  assert.deepEqual(inputs.numbers(rows,true).values,['E-12','E-13','E-014']);
  assert.equal(rows[0].value,'12');
  assert.equal(inputs.numbers([{value:'T-1',original:'T-1'}]).values[0],'T-1');
  assert.equal(Object.keys(inputs.numbers([{value:'T-1',original:'T-1'}],true).errors).length,1);
  assert.deepEqual(Object.keys(inputs.numbers([{value:'12'},{value:'E-012'}]).errors),['0','1']);
  assert.equal(inputs.numbers([{value:' 15 ',original:'12'}]).values[0],'E-15');
});
test('Valores globales: prioridad por nivel, excepción manual incluso vacía y herencia explícita',()=>{
  const globals={all:{previous:'NE',technique:'ME'},levels:{'1':{previous:'0.2'},'2':{technique:'UT'}}};
  assert.equal(inputs.effective({nivel:'1'},globals,'previous'),'0.2');
  assert.equal(inputs.effective({nivel:'1'},globals,'technique'),'ME');
  assert.equal(inputs.effective({nivel:'2'},globals,'previous'),'NE');
  assert.equal(inputs.effective({nivel:'2',previous:'',manualPrevious:true},globals,'previous'),'');
  assert.equal(inputs.effective({nivel:'1',previous:'0.3',manualPrevious:false},globals,'previous'),'0.2');
  assert.equal(inputs.effective({nivel:'2',technique:'RT'},globals,'technique'),'RT','Un borrador antiguo conserva su valor');
  assert.equal(inputs.effective({nivel:'',manualTechnique:false},globals,'technique'),'ME');
  const roundtrip=JSON.parse(JSON.stringify({globals,row:{nivel:'2',manualTechnique:false,technique:'ME'}}));
  assert.equal(inputs.effective(roundtrip.row,roundtrip.globals,'technique'),'UT');
});
