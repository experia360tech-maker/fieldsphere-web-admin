import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

function moduleURL(path,imports={}){
  let src=readFileSync(path,'utf8').replace('import.meta.env.VITE_API_BASE_URL',"'https://example.invalid'");
  for(const [name,url] of Object.entries(imports))src=src.replace("'"+name+"'","'"+url+"'");
  const {outputText}=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});
  return 'data:text/javascript;base64,'+Buffer.from(outputText).toString('base64');
}
const {lookup,currentPosition,lookupError,locationLabel,locationText}=await import(moduleURL('apps/web/src/locationLookup.ts',{
  '@fieldsphere/api-client':moduleURL('packages/api-client/src/index.ts'),
  './places':moduleURL('apps/web/src/places.ts')
}));
globalThis.sessionStorage={getItem:()=> 'test-token'};
const calls=[];
globalThis.fetch=async (url,options)=>{
  assert.equal(options.headers.Authorization,'Bearer test-token');
  assert.equal(options.method,'GET');
  calls.push(url);
  return Response.json({data:[{latitude:28.7,longitude:77.3,address:'Delhi'}],attribution:'Provider'});
};
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{geolocation:{
  getCurrentPosition(resolve,reject,options){
    assert.equal(options.maximumAge,0);
    resolve({coords:{latitude:28.6,longitude:77.2,accuracy:10},timestamp:123});
  }
}}});
const gps=await currentPosition();
const nearby=await lookup('reverse',gps);
assert.equal(nearby.matches[0].address,'Delhi');
assert.equal(nearby.attribution,'Provider');
assert.equal(nearby.matches[0].lat,gps.lat);
assert.equal(nearby.matches[0].lng,gps.lng);
assert.equal(gps.lat,28.6);
assert.equal(gps.lng,77.2);
await lookup('autocomplete',' Del ');
await lookup('search','Delhi & NCR');
assert.deepEqual(calls.map(url=>url.replace('https://example.invalid/api/v1','')),[
  '/locations/reverse?latitude=28.6&longitude=77.2',
  '/locations/autocomplete?q=Del',
  '/locations/search?q=Delhi+%26+NCR'
]);
navigator.geolocation.getCurrentPosition=(_,fail)=>fail({code:1});
await assert.rejects(currentPosition(),/denied/);
globalThis.fetch=async()=>Response.json({data:[{address:'Address only'}]});
assert.equal((await lookup('reverse',gps)).matches[0].address,'Address only');
globalThis.fetch=async()=>Response.json({data:[]});
assert.deepEqual((await lookup('reverse',gps)).matches,[]);
globalThis.fetch=async()=>Response.json({},{status:429});
await assert.rejects(lookup('search','Delhi'),error=>lookupError(error).includes('minute'));
console.log('PASS authenticated lookup, original GPS, permission denial, empty results and rate limit');

async function match(row){
  globalThis.fetch=async()=>Response.json({
    data:[{latitude:19,longitude:73,confidence:null,...row}],attribution:null
  });
  const response=await lookup('reverse',gps);
  const fix=response.matches[0];
  assert.equal(fix.lat,gps.lat);
  assert.equal(fix.lng,gps.lng);
  assert.equal(fix.accuracy,gps.accuracy);
  assert.doesNotMatch(locationText(response),/undefined|null/);
  return locationLabel(fix);
}
const office=await match({source:'geofence',name:'Plan S Business Park',address:'Opposite DY Patil Stadium'});
assert.equal(office.badge,'Inside Registered Office');
assert.equal(office.label,'Plan S Business Park · Opposite DY Patil Stadium');
const client=await match({source:'client',name:'Acme',address:'Acme'});
assert.equal(client.badge,'Inside Client Location');
assert.equal(client.label,'Acme');
assert.equal((await match({source:'client',name:'Acme',address:'Acme, Nerul'})).label,'Acme, Nerul');
const provider={source:'geoapify',address:'Nerul',distance_m:304.77};
const nearbyAddress=await match(provider);
assert.equal(nearbyAddress.distance,'304.77 m away');
assert.match(nearbyAddress.warning,/Approximate/);
assert.equal((await match({...provider,distance_m:150})).warning,'');
assert.equal((await match({...provider,distance_m:0})).distance,'0 m away');
assert.equal((await match({...provider,distance_m:null})).distance,'');
console.log('PASS office, client, deduplication, nullable confidence and 150 m threshold');

navigator.geolocation.getCurrentPosition=()=>{};
const controller=new AbortController();
const pending=currentPosition(controller.signal);
controller.abort();
await assert.rejects(pending,{name:'AbortError'});
const realTimer=globalThis.setTimeout;
try{
  globalThis.setTimeout=(callback,ms)=>{
    assert.equal(ms,20000);
    return realTimer(callback,0);
  };
  await assert.rejects(currentPosition(),/No GPS response/);
}finally{globalThis.setTimeout=realTimer}
console.log('PASS cancelled and unresponsive device GPS requests');
