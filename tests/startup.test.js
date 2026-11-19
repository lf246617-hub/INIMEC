const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {createRequire} = require('node:module');
const {pathToFileURL} = require('node:url');

test('Proceso principal registra el flujo directo sin sesión ni consultas de usuarios',async()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'inimec-startup-'));
  const filename=path.resolve(__dirname,'../src/main.js');
  const nativeRequire=createRequire(filename);
  const handlers=new Map(),calls=[],errors=[];
  let window,userData;
  class BrowserWindow {
    constructor(options) {
      window=this;this.options=options;
      const frame={url:pathToFileURL(path.resolve(__dirname,'../src/render/views/index.html')).href,parent:null};
      this.webContents={mainFrame:frame,isDestroyed:()=>false,on:()=>{},setWindowOpenHandler:()=>{}};
    }
    on() {}
    loadFile(file) {this.file=file;}
  }
  const electron={
    app:{setName(){},setPath(_name,value){userData=value;},getPath(name){return name==='appData'?directory:userData;},
      setAppUserModelId(){},requestSingleInstanceLock:()=>true,on(){},whenReady:()=>Promise.resolve(),quit(){errors.push('quit');}},
    BrowserWindow,ipcMain:{handle:(channel,fn)=>handlers.set(channel,fn)},
    session:{defaultSession:{setPermissionRequestHandler(){},setPermissionCheckHandler(){}}},
    dialog:{showErrorBox:(_title,message)=>errors.push(message)},shell:{}
  };
  const backend={call:async(method,args)=>{calls.push({method,args});return [];} };
  try {
    vm.runInNewContext(fs.readFileSync(filename,'utf8'),{
      __dirname:path.dirname(filename),process:{env:{},platform:process.platform},
      require:name=>{
        if(name==='electron')return electron;
        if(name==='./config/load-env')return ()=>{};
        if(name==='./services/backend')return {...nativeRequire(name),createLocalBackend:()=>backend};
        return nativeRequire(name);
      }
    },{filename});
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(errors,[]);
    assert.equal(path.basename(window.file),'index.html');
    assert.equal(window.options.webPreferences.contextIsolation,true);
    assert.equal(window.options.webPreferences.nodeIntegration,false);
    assert.equal(window.options.webPreferences.sandbox,true);
    assert.equal([...handlers.keys()].some(key=>key.startsWith('auth:')),false);
    assert.deepEqual(calls,[],'Abrir la ventana no consulta usuarios ni sesiones');
    const event={sender:window.webContents,senderFrame:window.webContents.mainFrame};
    await handlers.get('report:list')(event,'reporte');
    assert.deepEqual(JSON.parse(JSON.stringify(calls)),[{method:'listReports',args:['reporte']}]);
    const formulas=await handlers.get('formulas:get')(event);
    assert.equal(typeof formulas.tb,'string');
    const api={};
    vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/preload.js'),'utf8'),{
      require:()=>({contextBridge:{exposeInMainWorld:(_name,methods)=>Object.assign(api,methods)},ipcRenderer:{invoke(){}}})
    });
    for(const name of ['login','logout','restoreSession','sessionStatus','saveProfile','listUsers','inviteUser'])assert.equal(api[name],undefined);
    assert.equal(typeof api.saveReport,'function');
  } finally {fs.rmSync(directory,{recursive:true,force:true});}
});
