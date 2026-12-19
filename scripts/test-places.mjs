import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import ts from 'typescript';
const src=readFileSync('apps/web/src/places.ts','utf8').replace('import.meta.env.BASE_URL',"'apps/web/public/'");
const {outputText}=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});
const {displayRow,point,placeName}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
const prior=globalThis.fetch;
try {
 globalThis.fetch=async path=>{
  assert.match(path,/^apps\/web\/public\/places\/-?\d+_\d+\.json$/);
  return new Response(readFileSync(path));
 };
 const row={check_in_lat:'28.6139',check_in_lng:'77.2090',check_out_lat:null,check_out_lng:null};
 const formatted=displayRow(row);
 assert.deepEqual(Object.keys(formatted),['check_in_location_label']);
 assert.equal(row.check_in_lat,'28.6139');
 assert.equal(point({lat:91,lng:0}),null);
 assert.equal(point({lat:'',lng:'0'}),null);
 assert.equal(await placeName(point({latitude:0,longitude:0,address:'Main Road'})),'Main Road');
 for(const [lat,lng] of [[28.6139,77.209],[19.076,72.8777],[40.7128,-74.006],[-33.8688,151.2093]]){
  const label=await placeName(point({lat,lng}));
  console.log(label);
  assert.notEqual(label,'Location unavailable');
 }
} finally {globalThis.fetch=prior}
