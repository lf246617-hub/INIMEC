// Comparación funcional del motor puro contra el cálculo recibido.
// No necesita Electron, red ni base de datos.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const fixture=fs.readFileSync(path.join(__dirname,'fixtures/original-b313-calculation.js'),'utf8');
const fields={b313_pressure_psi:{value:'14.69693589'},b313_pressure_kg:{value:'1.0333'},b313_prev_date:{value:'2020'},b313_last_date:{value:'2026-10-23'},b313_build_date:{value:'2000'},b313_e_default:{value:'1'},b313_w_default:{value:'1'},b313_y_default:{value:'0.4'},b313Summary:{},b313AuditRows:{}};
let row;
const old={console, document:{getElementById:id=>fields[id]}, $:selector=>fields[selector.slice(1)], $$:selector=>[row],setResult(){},updateVerdictStyle(){},fmt:(x,n=4)=>Number.isFinite(x)?x.toFixed(n):'—',fmtEnd:(x)=>x};
vm.createContext(old);vm.runInContext("function num(id){const v=Number(document.getElementById(id)?.value);return Number.isFinite(v)?v:0;}\n"+fixture,old);
const modern={};vm.createContext(modern);
for(const name of JSON.parse(fs.readFileSync(root+'/src/render/js/manifest.json','utf8')).filter(x=>/^data|^domain/.test(x)))vm.runInContext(fs.readFileSync(root+'/src/render/js/'+name,'utf8'),modern);
const numeric=['od','smys','current','e','initial','average','previousYear','struct'];
function run(values, p){
 for(const [k,v] of Object.entries(p))if(fields[k])fields[k].value=String(v);
 const inputs=Object.entries(values).map(([key,value])=>({dataset:{key},value:value==null?'':String(value),type:numeric.includes(key)?'number':'text'}));
 const verdict={value:'PENDIENTE'};
 row={dataset:{},querySelectorAll:()=>inputs,querySelector:selector=>{const key=selector.match(/data-key="(.*?)"/)?.[1];if(key==='verdict')return verdict;return inputs.find(i=>i.dataset.key===key)||null;}};
 const before=old.calculateB313()[0];
 const domainValues={};inputs.forEach(i=>{const key=i.dataset.key;domainValues[key]=key==='previous'?(i.value.trim().toUpperCase()==='NE'?'NE':i.value===''?NaN:Number(i.value)):(i.type==='number'||['initial','average'].includes(key))?(i.value===''?NaN:Number(i.value)):i.value;});
 const parameters={pressure:Number(fields.b313_pressure_psi.value),pressureKg:Number(fields.b313_pressure_kg.value),lastDate:fields.b313_last_date.value,buildDate:Number(fields.b313_build_date.value),eDefault:Number(fields.b313_e_default.value),w:Number(fields.b313_w_default.value),y:Number(fields.b313_y_default.value)};
 for(const mode of ['legacy','rowYear']) {
  const inputs=mode==='legacy'?domainValues:{...domainValues,buildYear:parameters.buildDate};
  const after=modern.calculateB313Element(inputs,parameters);
 for(const key of ['tb','tRequired','tAlert','vcS','vcL','vcUsed','life','pmpo','denTb','pdenPmpo','shortYears','longYears','lastYear','pressure','e','w','y','struct','nextDate','retireDate'])assert.equal(after[key],before[key],mode+' '+key+': '+JSON.stringify({values,p}));
 assert.equal(after.computedVerdict,before.verdict);
 }
}
let count=0;
for(const nps of ['2','4','5','NPS 12'])for(const current of [0,0.03,0.2,0.9])for(const previous of ['NE','',0.1,0.25])for(const pressure of [0,14.69693589,2000,8000]){
 run({no:'E-001',elemento:'Tubo',nps,od:4.5,smys:20000,e:1,initial:0.237,average:0.22,previous,current,previousYear:2020},{b313_pressure_psi:pressure,b313_pressure_kg:pressure/14.2233});count++;
}
console.log('Equivalencia exacta con cálculo original:',count,'casos × 2 modos (año general heredado/año explícito por fila) y 21 resultados (incluido dictamen).');
