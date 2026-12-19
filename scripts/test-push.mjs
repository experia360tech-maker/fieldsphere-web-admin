import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import ts from 'typescript';

const handlers={},shown=[];
let clicked;
const worker={
  addEventListener:(name,callback)=>handlers[name]=callback,
  registration:{scope:'https://example.org/field-sphere/',showNotification:(title,opts)=>shown.push({title,...opts})},
  clients:{matchAll:async()=>[],openWindow:url=>clicked=url}
};
runInNewContext(readFileSync('apps/web/public/sw.js','utf8'),{self:worker,URL,URLSearchParams});
for(const [event,module] of Object.entries({'task.assigned':'tasks','attendance.check_in':'attendance','expense.approved':'expenses','leave.rejected':'leaves','geofence.exit':'tracking'})){
  let work;
  const waitUntil=p=>work=p;
  handlers.push({waitUntil,data:{json:()=>({notification:{title:'Test'},data:{event,delivery_id:'9',record_id:'3',user_id:'2'}})}});
  await work;
  const alert=shown.at(-1);
  assert.equal(alert.tag,'fieldsphere-9');
  handlers.notificationclick({notification:{...alert,close(){}},waitUntil});
  await work;
  assert.equal(clicked,'https://example.org/field-sphere/#/workspace/'+module+'?record_id=3&user_id=2&delivery_id=9');
}

const storage=new Map(),calls=[],listeners={};
const store={getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)};
let token='token1',cleanup;
const notification={permission:'default'};
const browser={Notification:notification,PushManager:{},isSecureContext:true,setInterval:()=>0,
  addEventListener:(name,fn)=>listeners[name]=fn,removeEventListener:()=>{}};
const libs={
  react:{useState:value=>[value,()=>{}],useEffect:fn=>cleanup=fn(),createElement:()=>null},
  'lucide-react':{},
  'firebase/app':{initializeApp:()=>({})},
  'firebase/messaging':{isSupported:async()=>true,getMessaging:()=>({}),getToken:async()=>token},
  '@fieldsphere/api-client':{getToken:()=> 'session',request:async(path,method,body)=>calls.push([path,method,body?.token])}
};
const source=readFileSync('apps/web/src/push.tsx','utf8').replaceAll('import.meta.env.BASE_URL',"'/field-sphere/'")+'\nexport const settled=()=>pending;';
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true,target:ts.ScriptTarget.ES2022}});
const api={};
runInNewContext(outputText,{exports:api,require:key=>libs[key],window:browser,Notification:notification,
  navigator:{serviceWorker:{register:async()=>({}),ready:Promise.resolve()}},localStorage:store,sessionStorage:store,
  AbortController,setTimeout,clearTimeout,clearInterval});
api.PushControl();
await api.settled();
assert.equal(calls.length,0);
notification.permission='granted';
for(const next of ['token1','token1','token2']){
  token=next;
  listeners.focus();
  await api.settled();
}
store.setItem('fieldsphere.push.disabled','1');
listeners.focus();
await api.settled();
store.removeItem('fieldsphere.push.disabled');
listeners.focus();
await api.settled();
await api.disconnectPush();
cleanup();
assert.deepEqual(calls,[
  ['/push/device','PUT','token1'],['/push/device','PUT','token2'],['/push/device','DELETE',undefined],
  ['/push/device','PUT','token2'],['/push/device','DELETE',undefined]
]);
console.log('PASS push permission, registration, rotation, opt-out, logout and five alert routes');
