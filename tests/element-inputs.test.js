const {test}=require('node:test');
const assert=require('node:assert/strict');
const inputs=require('../src/render/js/domain/element-inputs');
test('Número de elemento: prefijo único, espacios, mayúsculas, ceros y rechazo de números vacíos',()=>{
  for(const [value,expected] of [['12','E-12'],[' E-12 ','E-12'],['e- 001','E-001'],[' 0 ','E-0'],['E-e-12','E-12']])assert.equal(inputs.number(value),expected);
  for(const value of ['', 'E-', 'e-  ', '12.2', '-3', '12x', '1'.repeat(49)])assert.throws(()=>inputs.number(value));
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

test('Pegado de listas normaliza cada número sin duplicar el prefijo',()=>{
  for (const separator of ['\n','\r\n','\t',',']) assert.deepEqual(inputs.bulkNumbers([' 12 ','e-13','E-E-014'].join(separator)),['E-12','E-13','E-014']);
  assert.equal(inputs.bulkNumbers('12\tTubo'),null);
  assert.equal(inputs.bulkNumbers('12'),null);
  assert.equal(inputs.displayNumber('12'),'E-12');
  assert.equal(inputs.displayNumber('E-E-12'),'E-12');
  assert.equal(inputs.displayNumber(''),'');
});
test('Nivel, espesor y técnica heredan valores iniciales y respetan excepciones independientes',()=>{
  const globals={all:{nivel:'N2',previous:'0.3',technique:'HR'}};
  for(const [key,value] of Object.entries(inputs.defaults)) assert.equal(inputs.effective({},null,key),value);
  for(const [key,value] of Object.entries(globals.all)) {
    assert.equal(inputs.effective({},globals,key),value);
    assert.equal(inputs.effective({[key]:'', [inputs.flags[key]]:true},globals,key),'');
    assert.equal(inputs.effective({[key]:'anterior', [inputs.flags[key]]:false},globals,key),value);
    assert.equal(inputs.effective({[key]:'legado'},globals,key),'legado');
  }
});
