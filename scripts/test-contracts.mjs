import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const catalog=new Map(read('apps/web/src/api-catalog.json').map(o=>[o.id,o]));
const examples=read('tests/postman-contracts.json');
for(const e of examples){assert.ok(catalog.has(e.id),e.id);for(const q of e.query){if(q==='page')continue;assert.ok(catalog.get(e.id).query.some(f=>f.key===q),`${e.id}: ${q}`)}}
console.log(`PASS: ${examples.length} Postman examples matched by endpoint and query parameter.`);

const routes = {
  payroll: ['GET /payslips','GET /payslips/{id}','PUT /payslips','POST /payslips/{id}/publish'],
  inventory: ['GET /inventory/stock','GET /inventory/warehouses','POST /inventory/warehouses','PUT /inventory/threshold','POST /inventory/movements','GET /inventory/movements'],
  leads: ['GET /leads','POST /leads','GET /leads/pipeline','GET /leads/{id}','PATCH /leads/{id}','POST /leads/{id}/convert','POST /leads/{id}/follow-ups'],
  registration: ['POST /companies/register'],
  permissions: ['GET /me/permissions'],
  roles: ['GET /roles','POST /roles','PUT /roles/{id}','DELETE /roles/{id}','PUT /employees/{user}/custom-role'],
  travel: ['GET /travel','POST /travel','GET /travel/{id}','PATCH /travel/{id}/review','POST /travel/{id}/advance','POST /travel/{id}/settle','POST /travel/{id}/cancel'],
  'audit-logs': ['GET /audit-logs','GET /audit-logs/{id}'],
  helpdesk: ['GET /helpdesk/tickets','POST /helpdesk/tickets','GET /helpdesk/tickets/{id}','PATCH /helpdesk/tickets/{id}','POST /helpdesk/tickets/{id}/comments','PATCH /helpdesk/tickets/{id}/status']
};
for(const [module,ids] of Object.entries(routes)){
  for(const id of ids){
    const op=catalog.get(id);
    assert.equal(op?.module,module,id);
    assert.equal(op.roles.includes('public'), module==='registration',id);
    if(['roles','audit-logs'].includes(module))assert.deepEqual(op.roles,['admin']);
    if(op.method==='GET')assert.deepEqual(op.fields,[]);
  }
}
assert.deepEqual(catalog.get('PUT /payslips').fields.filter(f=>f.required).map(f=>f.key).sort(),
  ['base_paise','deductions_paise','hourly_rate_paise','incentives_paise','month','overtime_minutes','user_id','version']);
for(const [id,key] of [['PUT /employees/{user}/custom-role','custom_role_id'],['PUT /inventory/threshold','threshold'],['PATCH /helpdesk/tickets/{id}','assignee_id']]){
  assert.equal(catalog.get(id).fields.find(f=>f.key===key)?.type,'nullable');
}
console.log('PASS: 39 additional API contracts and selected field and access checks.');
import './test-access.mjs';
import './test-push.mjs';

const employeeFields=catalog.get('POST /employees').fields;
assert.equal(employeeFields.find(f=>f.key==='employee_code')?.required,false);
assert.equal(employeeFields.find(f=>f.key==='password')?.required,true);
assert.equal(catalog.get('POST /employees/import').fields.find(f=>f.key==='employees')?.required,true);
