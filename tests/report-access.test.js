const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createBackend, publicError} = require('../src/services/backend');
const {createSecureIpc} = require('../src/ipc/security');
const {createRemoteBackend} = require('../src/services/remote-backend');
const {createApiServer} = require('../src/server/api');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

function fixture() {
  const writes = [];
  const db = {
    getReport: async id => id === 1 ? {report:{id_reporte:1,autor_usuario_id:7,creado_por:4}} : null,
    getDeletedReport: async id => id === 2 ? {report:{id_reporte:2,autor_usuario_id:8,creado_por:5}} : null,
    listReports: async () => [{id_reporte:1}],
    listDeletedReports: async owner => {assert.equal(owner,undefined);return [{id_reporte:2}];}
  };
  for (const method of ['saveReport','updateReportWorkflow','deleteReport','restoreReport','saveElements','saveB313Averages','saveReportB313Catalog','saveReportB313Draft','saveSignerPerson','setDefaultSigner','deleteSignerPerson'])
    db[method] = async data => {writes.push({method,data});return data;};
  return {backend:createBackend(db), writes};
}
test('Acceso directo conserva autoría previa y crea reportes sin una cuenta ficticia',async()=>{
  const {backend,writes}=fixture();
  await backend.call('saveReport',[{report:{numero_reporte:'NUEVO',autor_usuario_id:99,creado_por:99}}]);
  assert.equal(writes[0].data.report.autor_usuario_id,null);
  assert.equal(writes[0].data.report.creado_por,null);
  await backend.call('saveReport',[{report:{id_reporte:1,numero_reporte:'ANTERIOR',autor_usuario_id:99,creado_por:99}}]);
  assert.equal(writes[1].data.report.autor_usuario_id,7);
  assert.equal(writes[1].data.report.creado_por,4);
  assert.deepEqual(await backend.call('listReports'),[{id_reporte:1}]);
});
test('Sin autenticación se conservan validaciones de existencia y papelera',async()=>{
  const {backend,writes}=fixture();
  for(const method of ['updateReportWorkflow','saveElements','saveB313Averages','saveReportB313Catalog','saveReportB313Draft']) {
    await assert.rejects(backend.call(method,[{reportId:2}]),/no disponible/);
    await backend.call(method,[{reportId:1}]);
  }
  await assert.rejects(backend.call('saveReport',[{report:{id_reporte:2}}]),/no disponible/);
  for(const id of [0,-1,'abc',null,1.5]) await assert.rejects(backend.call('authorizeExport',[id]),/inválido/);
  await assert.rejects(backend.call('authorizeExport',[2]),/no disponible/);
  assert.equal(await backend.call('authorizeExport',[1]),true);
  await assert.rejects(backend.call('deleteReport',[2]),/no disponible/);
  await backend.call('deleteReport',[1]);
  await assert.rejects(backend.call('restoreReport',[1]),/no disponible/);
  await backend.call('restoreReport',[2]);
  assert.deepEqual(await backend.call('listDeletedReports'),[{id_reporte:2}]);
  assert.equal(writes.length,7);
});
test('Catálogo de firmantes disponible y operaciones de cuentas retiradas',async()=>{
  const {backend,writes}=fixture();
  for(const method of ['saveSignerPerson','setDefaultSigner','deleteSignerPerson']) await backend.call(method,[{id:1}]);
  assert.equal(writes.length,3);
  for(const method of ['login','restore','status','activity','logout','saveUser','listUsers','inviteUser','saveProfile','changePassword','__proto__','constructor'])
    await assert.rejects(backend.call(method,[]),/no permitida/);
  await assert.rejects(backend.call('listReports',{}),/inválida/);
});
test('IPC conserva el aislamiento: rechaza ventanas y frames externos sin consultar sesiones',async()=>{
  const handlers=new Map();let calls=0;
  const frame={url:pathToFileURL(path.resolve(__dirname,'../src/render/views/index.html')).href,parent:null};
  const contents={mainFrame:frame,isDestroyed:()=>false};
  createSecureIpc({handle:(key,fn)=>handlers.set(key,fn)},()=>contents).handle('report:list',()=>{calls++;return [1];});
  const handler=handlers.get('report:list');
  assert.deepEqual(await handler({sender:contents,senderFrame:frame}),[1]);
  await assert.rejects(handler({sender:{},senderFrame:frame}),/Origen IPC/);
  await assert.rejects(handler({sender:contents,senderFrame:{...frame,parent:{}}}),/Origen IPC/);
  frame.url='https://example.test';
  await assert.rejects(handler({sender:contents,senderFrame:frame}),/Origen IPC/);
  assert.equal(calls,1);
});
test('API conserva HTTPS en cliente y comunica errores sin pedir inicio de sesión',async()=>{
  assert.throws(()=>createRemoteBackend('http://example.test'),/HTTPS/);
  const client=createRemoteBackend('https://example.test',async(_url,request)=>{
    assert.equal(request.headers.Authorization,undefined);
    assert.deepEqual(JSON.parse(request.body),{method:'listReports',args:[]});
    return {ok:true,json:async()=>({result:[1]})};
  });
  assert.deepEqual(await client.call('listReports'),[1]);
  const offline=createRemoteBackend('https://example.test',async()=>{throw new TypeError('offline');});
  await assert.rejects(offline.call('listReports'),/no está disponible/);
  assert.doesNotMatch(publicError({code:'ECONNREFUSED'}),/AUTH|sesión|contraseña/);
});
test('API local atiende reportes sin tokens y rechaza métodos retirados',async()=>{
  const {backend}=fixture();const server=createApiServer(backend);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    const request=method=>fetch(`http://127.0.0.1:${server.address().port}/rpc`,{method:'POST',body:JSON.stringify({method,args:[]})});
    const reports=await request('listReports');assert.equal(reports.status,200);
    assert.deepEqual(await reports.json(),{result:[{id_reporte:1}]});
    const login=await request('login');assert.equal(login.status,400);
    assert.match((await login.json()).error,/no permitida/);
  } finally {await new Promise(resolve=>server.close(resolve));}
});
