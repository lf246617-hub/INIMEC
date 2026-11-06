const {test}=require('node:test');const assert=require('node:assert/strict');
const {validateLocalConfig,createLocalTestFacade}=require('../src/services/local-test');
test('Solo local, sin API ni base original; nunca inventa autores ni administra usuarios',async()=>{
 validateLocalConfig({});
 for(const config of [{INIMEC_DB_HOST:'nas.local'},{INIMEC_API_URL:'https://nas.local'},{INIMEC_DB_NAME:'reportes_b31_3'}])assert.throws(()=>validateLocalConfig(config));
 const db={getReport:async()=>({report:{autor_usuario_id:8,creado_por:9}}),saveReport:async data=>data};
 const api=createLocalTestFacade(db);
 assert.equal(api.saveUser,undefined);
 const created=await api.saveReport({report:{autor_usuario_id:99,creado_por:99}});
 assert.equal(created.report.autor_usuario_id,null);assert.equal(created.report.creado_por,null);
 const edited=await api.saveReport({report:{id_reporte:1,autor_usuario_id:99}});assert.equal(edited.report.autor_usuario_id,8);
});
