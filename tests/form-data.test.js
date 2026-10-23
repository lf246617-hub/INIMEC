const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync('src/render/js/modules/core.js', 'utf8');
const start = code.indexOf('function formObject(form) {');
const end = code.indexOf('function setForm(', start);
assert(start >= 0 && end > start, 'No se encontraron las funciones de formulario');
class FakeForm {}
const context = {
  HTMLFormElement: FakeForm,
  FormData: class { constructor(form) { assert(form instanceof FakeForm); this.fields = form.fields; } forEach(cb) { Object.entries(this.fields).forEach(([k,v]) => cb(v,k)); } },
  $$: (selector, node) => node.controls || []
};
vm.createContext(context);
vm.runInContext(code.slice(start,end),context);
const fromForm = context.formObject(Object.assign(new FakeForm(), {fields:{numero_reporte:'INI-001'}}));
assert.equal(fromForm.numero_reporte,'INI-001');
const equipment = { controls: [{name:'identificador_equipo',value:'L-1',type:'text',defaultValue:''}, {name:'factor_junta_e',value:'0.85',type:'number',defaultValue:'1'}] };
assert.equal(context.formObject(equipment).factor_junta_e,'0.85');
context.resetFields(equipment);
assert.equal(equipment.controls[0].value,'');
assert.equal(equipment.controls[1].value,'1');
const operation = {controls:[{name:'unidad_presion',tagName:'SELECT', options:[{defaultSelected:true},{defaultSelected:false}],selectedIndex:1},{name:'presion_operacion',type:'number',value:'25',defaultValue:''}]};
assert.equal(context.formObject(operation).presion_operacion,'25');
context.resetFields(operation);
assert.equal(operation.controls[0].selectedIndex,0);
assert.equal(operation.controls[1].value,'');
assert.throws(() => context.formObject(null),/No se encontró/);
console.log('OK: FormData real, bloques DIV, y reinicio de controles');
