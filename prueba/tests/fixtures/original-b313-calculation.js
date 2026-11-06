// Referencia de regresión extraída del ZIP recibido, sin editar fórmulas.
// Versión: INIMEC_REPORTES_B31_3_v1.2.9.2.16_ORGANIZACION_EN_CALCULOS.zip
// Ruta de origen: reportes_b31_3_inicio/src/render/js/modules/calculos.b313.js
// SHA-256 del archivo completo de origen: eb24853e3c03897f50d84e00d178df2c1ceea0a5ad8240aaf90b0e5aa1c39eb9
// Bloques preservados literalmente: tabla estructural/consulta y calculateB313.
// Solo para pruebas: no cargar este archivo en la aplicación.
// Si cambia una fórmula aprobada, revisar explícitamente esta referencia.

const structuralThicknessTable = {
 '0.5':[0.05,0.05,0.05,0.05,0.055,0.08],
 '0.75':[0.05,0.05,0.05,0.05,0.06,0.09],
 '1':[0.05,0.05,0.055,0.055,0.07,0.105],
 '1.5':[0.05,0.05,0.07,0.07,0.09,0.145],
 '2':[0.05,0.055,0.08,0.08,0.115,0.18],
 '3':[0.065,0.095,0.135,0.135,0.195,0.295],
 '4':[0.06,0.095,0.155,0.155,0.225,0.35],
 '6':[0.05,0.1,0.175,0.19,0.295,0.475],
 '8':[0.06,0.115,0.215,0.24,0.375,0.605],
 '10':[0.08,0.13,0.245,0.29,0.455,0.745],
 '12':[0.09,0.145,0.27,0.335,0.53,0.865],
 '14':[0.09,0.155,0.3,0.365,0.585,0.885],
 '16':[0.1,0.175,0.33,0.41,0.655,1.005],
 '18':[0.11,0.185,0.355,0.455,0.73,1.125],
 '20':[0.12,0.21,0.385,0.5,0.805,1.245],
 '24':[0.14,0.245,0.45,0.595,0.96,1.485]
};
const structuralPressureClasses=[20.03,52.02,104.04,156.18,260.33,433.89];
function normalizeNps(value){
 const raw=String(value??'').trim().toUpperCase().replace(/NPS/g,'').replace(/INCH(?:ES)?/g,'').replace(/\"/g,'').trim();
 const n=Number(raw.replace(',','.'));
 if(Number.isFinite(n))return String(n);const aliases={'1/8':'0.125','1/4':'0.25','3/8':'0.375','1/2':'0.5','3/4':'0.75','1 1/4':'1.25','1-1/4':'1.25','1 1/2':'1.5','1-1/2':'1.5','2 1/2':'2.5','2-1/2':'2.5','3 1/2':'3.5','3-1/2':'3.5'};return aliases[raw]||'';
}
function getStructuralThickness(nps,pressureKg){
 const key=normalizeNps(nps),values=structuralThicknessTable[key];
 if(!values||!Number.isFinite(pressureKg)||pressureKg<0)return {value:NaN,reason:!values?'NPS no encontrado en la tabla':'Presión no válida'};
 const idx=structuralPressureClasses.findIndex(limit=>pressureKg<=limit);
 if(idx<0)return {value:NaN,reason:'La presión supera la clase máxima de la tabla (433.89 kg/cm²)'};
 return {value:values[idx],pressureClass:structuralPressureClasses[idx],nps:key};
}

function calculateB313(){
 const pressure=num('b313_pressure_psi'),pressureKg=num('b313_pressure_kg'),prevDate=num('b313_prev_date'),lastDate=$('#b313_last_date').value,buildDate=num('b313_build_date'),lastYear=lastDate?Number(lastDate.slice(0,4)):NaN;
 let rows=[],issues=[];
 $$('#b313Rows tr').forEach((tr,idx)=>{
  const v={};tr.querySelectorAll('input[data-key],select[data-key]').forEach(i=>{if(i.dataset.key==='previous'){const raw=i.value.trim();v.previous=raw.toUpperCase()==='NE'?'NE':(raw===''?NaN:Number(raw));}else v[i.dataset.key]=(i.type==='number'||['initial','average'].includes(i.dataset.key))?(i.value===''?NaN:Number(i.value)):i.value;});
  const e=Number.isFinite(v.e)?v.e:num('b313_e_default'),w=num('b313_w_default'),y=num('b313_y_default'),rowPrevDate=Number.isFinite(v.previousYear)&&v.previousYear>0?v.previousYear:NaN;
  const structural=getStructuralThickness(v.nps,pressureKg),struct=structural.value;
  const structInput=tr.querySelector('input[data-key="struct"]');if(structInput)structInput.value=Number.isFinite(struct)?String(struct):'';v.struct=struct;
  // La disponibilidad del espesor estructural no debe bloquear los demás cálculos.
  // El dictamen es un campo de presentación y nunca participa en la validación matemática.
  const valid=[v.od,v.smys,v.current].every(x=>Number.isFinite(x)&&x>0)&&Number.isFinite(pressure)&&pressure>0&&e>0&&w>0;
  const validRequired=valid&&Number.isFinite(struct)&&struct>0;
  let tb=NaN,tAlert=NaN,pmpo=NaN,vcS=NaN,vcL=NaN,life=NaN,nextDate='—',retireDate='—',denTb=NaN,pdenPmpo=NaN,shortYears=0,longYears=0,vcUsed=NaN;
  if(valid){denTb=2*v.smys*e*w+y*pressure;if(denTb>0)tb=pressure*v.od/denTb;if(Number.isFinite(tb)&&Number.isFinite(struct))tAlert=Math.max(tb,struct)+0.02;pdenPmpo=v.od-(2*y*v.current);if(pdenPmpo>0)pmpo=(2*v.current*v.smys*e*w)/pdenPmpo;
   shortYears=(Number.isFinite(rowPrevDate)&&rowPrevDate>0&&Number.isFinite(lastYear)?lastYear-rowPrevDate:0);longYears=(Number.isFinite(buildDate)&&buildDate>0&&Number.isFinite(lastYear)?lastYear-buildDate:0);
   if(v.previous==='NE')vcS=0.00625;
   else if(Number.isFinite(v.previous)&&shortYears>0)vcS=(v.previous-v.current)/shortYears;
   if(Number.isFinite(v.initial)&&longYears>0)vcL=(v.initial-v.current)/longYears;
   const rates=[vcS,vcL].filter(x=>Number.isFinite(x)&&x>0),vc=rates.length?Math.max(...rates):NaN;vcUsed=vc;
   const tRequired=validRequired&&Number.isFinite(tb)?Math.max(tb,struct):NaN;if(Number.isFinite(vc)&&vc>0&&Number.isFinite(tRequired))life=(v.current-tRequired)/vc;
   if(Number.isFinite(life)&&lastDate){const nd=new Date(lastDate+'T00:00:00');const nextDays=Math.min(Math.max(0,life/2),5)*365;nd.setDate(nd.getDate()+Math.floor(nextDays));nextDate=nd.toISOString().slice(0,10);const rd=new Date(lastDate+'T00:00:00');rd.setDate(rd.getDate()+Math.max(0,Math.floor(life*365)));retireDate=rd.toISOString().slice(0,10);}
  } else {
   if(!Number.isFinite(struct))issues.push(`Fila ${idx+1}: se calcularon los resultados independientes; falta el espesor estructural para completar espesor requerido, alerta y dictamen automático. Revisa NPS y presión (máximo de tabla: 433.89 kg/cm²).`);
   if(!valid)issues.push(`Fila ${idx+1}: faltan valores válidos de Dext., S, espesor actual o presión; los resultados que dependen de ellos quedan pendientes.`);
  }
  const tRequired=validRequired&&Number.isFinite(tb)?Math.max(tb,struct):NaN,computedVerdict=Number.isFinite(tRequired)&&Number.isFinite(v.current)?(v.current>=tRequired?'CUMPLE':'NO CUMPLE'):'PENDIENTE';
  const verdictSelect=tr.querySelector('select[data-key="verdict"]');
  if(verdictSelect){if(tr.dataset.manualVerdict!=='1')verdictSelect.value=computedVerdict;updateVerdictStyle(verdictSelect);}
  const verdict=verdictSelect?.value||computedVerdict;
  setResult(tr,'tb',fmt(tb,3));setResult(tr,'tAlert',fmt(tAlert,3));setResult(tr,'vcShort',fmt(vcS,5));setResult(tr,'vcLong',fmt(vcL,5));setResult(tr,'life',fmt(life,2));setResult(tr,'nextDate',nextDate);setResult(tr,'retireDate',retireDate);setResult(tr,'pmpoPsi',fmt(pmpo,2));setResult(tr,'pmpoKg',fmt(pmpo/14.2233,2));
  setResult(tr,'verdict',verdict,verdict.startsWith('NO')?'calc-bad':verdict.startsWith('ALERTA')?'calc-warn':verdict.startsWith('CUMPLE')?'calc-good':'');v.elemento=tr.querySelector('input[data-key="elemento"]')?.value||'';
  rows.push({v,tb,tRequired,tAlert,vcS,vcL,vcUsed,life,pmpo,denTb,pdenPmpo,shortYears,longYears,lastYear,pressure,e,w,y,struct,nextDate,retireDate,verdict});
 });
 const complete=rows.filter(r=>Number.isFinite(r.tb));
 $('#b313Summary').innerHTML=`<div><small>Elementos calculados</small><strong>${complete.length} / ${rows.length}</strong></div><div><small>No cumplen</small><strong>${rows.filter(r=>r.verdict==='NO CUMPLE').length}</strong></div><div><small>Cumplen</small><strong>${rows.filter(r=>r.verdict==='CUMPLE').length}</strong></div><div><small>Presión de operación</small><strong>${fmt(pressure,2)} psi</strong></div>`+(issues.length?`<p class="calc-issues">${issues.join('<br>')}</p>`:'');
 const auditBody=$('#b313AuditRows');
 const escAudit=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 if(!rows.length){auditBody.innerHTML='<tr><td colspan="26">No hay elementos capturados.</td></tr>';}
 else auditBody.innerHTML=rows.map((r,i)=>{const v=r.v;const value=(x,n=5)=>fmt(x,n);const previous=v.previous==='NE'?'NE':value(v.previous);const element=tr=>tr.querySelector('input[data-key="elemento"]')?.value||'';const label=element($$('#b313Rows tr')[i]);const rowCls=r.verdict==='NO CUMPLE'?'calc-bad':r.verdict==='CUMPLE'?'calc-good':'';return `<tr><td>${escAudit(v.no||'')}</td><td>${escAudit(label)}</td><td>${value(r.pressure,3)}</td><td>${value(v.od)}</td><td>${value(v.smys,2)}</td><td>${value(r.e)}</td><td>${value(r.w)}</td><td>${value(r.y)}</td><td>${value(v.initial)}</td><td>${escAudit(previous)}</td><td>${value(v.current)}</td><td>${escAudit(fmtEnd(r.shortYears,'ST'))}</td><td>${escAudit(fmtEnd(r.longYears,'LT'))}</td><td>${value(r.denTb,8)}</td><td>${value(r.tb,3)}</td><td>${value(r.struct,3)}</td><td>${value(r.tAlert,3)}</td><td>${value(r.tRequired,3)}</td><td>${value(r.vcS,5)}</td><td>${value(r.vcL,5)}</td><td>${value(r.vcUsed,4)}</td><td>${value(r.life,2)}</td><td>${value(r.pdenPmpo,4)}</td><td>${value(r.pmpo,2)}</td><td>${value(r.pmpo/14.2233,2)}</td><td class="${rowCls}">${escAudit(r.verdict)}</td></tr>`;}).join('');
 return rows;
}
