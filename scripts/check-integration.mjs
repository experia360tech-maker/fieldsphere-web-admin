import {readFileSync,existsSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const catalog=JSON.parse(readFileSync('apps/web/src/api-catalog.json','utf8'));
assert.equal(catalog.length,145,'All distinct discovered backend route-method templates must be present');
assert.equal(new Set(catalog.map(a=>a.id)).size,catalog.length);
const supported=['GET','POST','PUT','PATCH','DELETE'];
for(const op of catalog){
  assert.ok(supported.includes(op.method),op.id);
  assert.ok(op.path.startsWith('/') && !op.path.includes('{{'),op.id);
  assert.equal(op.id,op.method+' '+op.path,op.id);
  assert.ok(Array.isArray(op.roles)&&op.roles.length>0,op.id);
  assert.ok(Array.isArray(op.fields)&&Array.isArray(op.query),op.id);
}
for(const path of ['apps/web/src/mock-db.json','apps/web/src/store.ts','apps/web/src/Workflows.tsx','apps/web/src/Advanced.tsx','apps/web/src/api.ts','apps/web/src/Live.tsx','apps/web/src/Marketing.tsx','apps/web/src/Portals.tsx','apps/web/src/modules.ts'])assert.ok(!existsSync(path),`Mock workspace still present: ${path}`);
const src=readdirSync('apps/web/src').filter(x=>/\.(tsx?|json)$/.test(x)).map(x=>readFileSync('apps/web/src/'+x,'utf8')).join('\n');
assert.ok(!/Math\.random\s*\(|mock-db\.json|Simulate movement|Demo workspace/.test(src),'Frontend may not synthesize records');
assert.ok(src.includes('locations/history')&&src.includes('locations/live')&&src.includes('attendance/check-in'));
assert.ok(readFileSync('apps/web/.env.example','utf8').includes('recolor-camping-crisping.ngrok-free.dev'));
console.log(`PASS: ${catalog.length} API operations cataloged, no mock dataset or mock-record UI.`);
console.log('NOTE: Source coverage only; authenticated backend testing and browser QA are separate.');
