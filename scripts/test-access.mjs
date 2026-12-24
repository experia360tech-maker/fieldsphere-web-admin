import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const source = readFileSync('apps/web/src/access.ts','utf8');
const {outputText} = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});
const {groups,visible,available,allows,grantsFor,scopeFor} = await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
const ops = JSON.parse(readFileSync('apps/web/src/api-catalog.json','utf8'));
const ids = groups.flatMap(group=>group.ids);
const menu = user=>ids.filter(id=>visible(id,user,ops));
assert.equal(new Set(ids).size,29);
for(const [role,count] of Object.entries({admin:29,manager:21,employee:18})){
  const user={role,grants:grantsFor(role,{role,custom_role:null})};
  const links=menu(user);
  assert.equal(links.includes('devices'),false);
  assert.equal(visible('devices',user,ops),false);
  assert.equal(links.length,count,role);
  for(const hidden of ['products','categories','inventory','orders','sales'])assert(!links.includes(hidden));
  assert.equal(links.includes('support'),role==='admin');
  assert.equal(links.includes('people'),role!=='employee');
  for(const id of ['POST /employees','POST /employees/import']){
    assert.equal(available(user,ops.find(op=>op.id===id)),role==='admin');
  }
  for(const id of ['roles','audit-logs'])assert.equal(links.includes(id),role==='admin');
  for(const path of ['/tasks','/expenses','/visits','/leaves'])assert.equal(scopeFor(path,user),role==='employee'?'mine':'team');
  assert.equal(scopeFor('/targets',user),'');
  console.log('PASS',role,links.length,'sidebar entries');
}
const employee=(...permissions)=>({role:'employee',grants:grantsFor('employee',{role:'employee',custom_role:{permissions}})});
assert.deepEqual(menu(employee()),['permissions']);
assert.deepEqual(menu(employee('leads.read','inventory.write')),['leads','permissions']);
assert.deepEqual(grantsFor('employee',{}),[]);
assert.equal(allows(employee('leads.read'),'/leads','POST'),false);
assert.equal(allows(employee('leads.write'),'/leads/{id}/convert','POST'),false);
assert.equal(allows(employee('leads.write','crm.write'),'/leads/{id}/convert','POST'),true);
assert.equal(allows(employee('reports.read'),'/reports/sales'),false);
assert.equal(allows(employee('reports.read','sales.write'),'/reports/sales'),true);
assert.equal(available(employee('tasks.write'),ops.find(o=>o.id==='POST /tasks')),false);
assert.deepEqual(menu(employee('locations.read')),['tracking','site-stays','permissions']);
console.log('PASS custom role and scope checks');
