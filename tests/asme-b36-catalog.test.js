const assert=require('assert');const fs=require('fs');const path=require('path');
const rows=JSON.parse(fs.readFileSync(path.join(__dirname,'../docs/referencias/catalogo_asme_b36_10m_2004_nps_1_8_a_12.json'),'utf8'));
const expected=['0.125','0.25','0.375','0.5','0.75','1','1.25','1.5','2','2.5','3','3.5','4','5','6','8','10','12'];
assert(rows.length===233,`Esperadas 233 filas extraídas, hay ${rows.length}`);
for(const nps of expected)assert(rows.some(r=>r.nps===nps),`Falta NPS ${nps}`);
for(const r of rows){assert(Number.isFinite(r.wall_in)&&r.wall_in>0,`Espesor inválido ${JSON.stringify(r)}`);assert(Number.isFinite(r.od_in)&&r.od_in>0,`OD inválido ${JSON.stringify(r)}`);assert(Number.isFinite(r.wall_mm)&&r.wall_mm>0,`Espesor SI inválido ${JSON.stringify(r)}`);}
const nps4=rows.filter(r=>r.nps==='4').map(r=>r.wall_in.toFixed(3));
assert.deepStrictEqual(nps4,['0.083','0.109','0.120','0.125','0.141','0.156','0.172','0.188','0.203','0.219','0.237','0.250','0.281','0.312','0.337','0.438','0.531','0.674']);
for(const [nps,sch,wall] of [['0.125','40',0.068],['0.5','160',0.188],['1','80',0.179],['4','120',0.438],['8','160',0.906],['12','40',0.406]])assert(rows.some(r=>r.nps===nps&&String(r.schedule)===sch&&r.wall_in===wall),`Falta NPS ${nps} SCH ${sch}`);
console.log(`OK: ${rows.length} filas; 18 tamaños NPS de 1/8 a 12; espesores NPS 4 cotejados.`);
