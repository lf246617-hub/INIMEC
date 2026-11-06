const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const parser = require('../src/render/js/domain/expression-parser');
const engine = require('../src/render/js/domain/formulas');
const {loadDomainContext} = require('./helpers/renderer-source');
const {createFormulaSettings,registerFormulaSettings} = require('../src/services/formula-settings');
test('Parser: precedencia, potencia asociativa, funciones, variables y notación matemática', () => {
  for (const [expression,result] of [['2+3*4',14],['2^3^2',512],['-2^2',-4],['2^-2',0.25],['(2+3)×4÷2',10],['max(1,min(3,2))+sqrt(9)',5],['if(gte(2,1),3,1/0)',3],['2e-3 + .5',0.502]])
    assert.equal(parser.compile(expression)( {} ),result,expression);
  assert.equal(parser.compile('base * rate + fee',['base','rate','fee'])({base:10,rate:2,fee:1}),21);
});
test('Parser rechaza código, propiedades, funciones desconocidas y complejidad excesiva', () => {
  for (const expression of ['process.exit()', 'constructor(1)','x.y','x[0]','(()=>1)()','1;2','1=2','max()','sqrt(1,2)','unknown + 1','(1','1 2','('.repeat(60)+'1'+')'.repeat(60)])
    assert.throws(()=>parser.compile(expression,['x']),undefined,expression);
  assert.throws(()=>parser.compile('1'.repeat(513)));
  assert.throws(()=>parser.compile('1e999'));
  assert.throws(()=>engine.create(Object.create(engine.defaults)));
  assert.throws(()=>engine.create({...engine.defaults,...JSON.parse('{"__proto__":"1"}')}));
});
test('Errores de ejecución: cero, variables ausentes y dominio; no produce Infinity ni bloquea la aplicación', () => {
  assert.throws(()=>parser.compile('1 / 0')({}),/cero/);
  assert.throws(()=>parser.compile('x+1',['x'])({}),/Falta/);
  assert.throws(()=>parser.compile('sqrt(-1)')({}),/finito/);
  const errors=[];
  assert(Number.isNaN(engine.create({...engine.defaults,tb:'P/0'}).evaluate('tb',{P:1},errors)));
  assert.match(errors[0],/cero/);
});
test('Motor y parámetros personalizados se usan en espesor, corrosión, vida, fechas y conversiones sin cambiar valores por defecto', () => {
  const context=loadDomainContext();
  const values={od:2.375,smys:20000,e:1,current:.2,initial:.28,previous:.25,previousYear:2020,buildYear:2000,nps:'2'};
  const parameters={pressure:100,pressureKg:7,lastDate:'2026-01-01',previousYear:2020,buildDate:2000,eDefault:1,w:1,y:.4};
  const original=context.calculateB313Element(values,parameters);
  vm.runInContext("FormulaEngine.set({...FormulaEngine.defaults,tb:'P * D / denTb * 2',nextDays:'30',kgToPsi:'value * 10'})",context);
  const changed=context.calculateB313Element(values,parameters);
  assert.equal(changed.tb,original.tb*2);
  assert.equal(changed.nextDate,'2026-01-31');
  assert.equal(context.formulaValue('kgToPsi',{value:2}),20);
  vm.runInContext("FormulaEngine.set({...FormulaEngine.defaults,tb:'1 / 0'})",context);
  const invalid=context.calculateB313Element(values,parameters);
  assert(Number.isNaN(invalid.tb));assert.match(invalid.formulaErrors.join(' '),/cero/);
  vm.runInContext('FormulaEngine.set(FormulaEngine.defaults)',context);
  assert.deepEqual(context.calculateB313Element(values,parameters),original);
});
test('Guardado atómico y validación total; persiste al reabrir y nunca reemplaza con sintaxis inválida',async()=>{
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),'inimec-formulas-'));
  try {
    const store=createFormulaSettings(directory);
    assert.deepEqual(await store.read(),engine.defaults);
    const custom={...engine.defaults,tb:'P * D / denTb + .01'};
    await store.save(custom);
    assert.deepEqual(await createFormulaSettings(directory).read(),custom);
    await assert.rejects(store.save({...custom,tb:'P / ('}));
    assert.deepEqual(await store.read(),custom);
    await store.save(engine.defaults);
    assert.deepEqual(await store.read(),engine.defaults);
  } finally {await fs.rm(directory,{recursive:true,force:true});}
});
test('IPC de fórmulas exige autorización de lectura y escritura incluso desde llamadas directas',async()=>{
  const handlers=new Map();let allowed=false,writes=0;
  registerFormulaSettings({handle:(key,handler)=>handlers.set(key,handler)},
    {read:async()=>engine.defaults,save:async()=>{writes++;}},async write=>{if(!allowed)throw new Error(write?'ADMIN_REQUIRED':'AUTH_REQUIRED');});
  await assert.rejects(handlers.get('formulas:get')(),/AUTH_REQUIRED/);
  await assert.rejects(handlers.get('formulas:save')({},engine.defaults),/ADMIN_REQUIRED/);
  assert.equal(writes,0);allowed=true;
  await handlers.get('formulas:save')({},engine.defaults);assert.equal(writes,1);
});
