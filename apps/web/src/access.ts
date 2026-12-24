type Account = Record<string, unknown> | null;
type Action = {module:string; method:string; path:string; roles:string[]};

const resources:Record<string,string> = {
  employees:'directory', teams:'directory', company:'directory',
  clients:'crm', 'client-plans':'crm', visits:'crm',
  products:'sales', 'product-categories':'sales', orders:'sales',
  dashboard:'reports', payslips:'payroll'
};

// Mirror Laravel ModuleAccess. A missing or malformed response grants nothing.
export function grantsFor(role:unknown, response:unknown):string[] | null {
  const data = response as {role?:unknown; custom_role?:{permissions?:unknown}|null}|null;
  if (!data || data.role !== role) return [];
  if (data.custom_role === null) return null;
  const grants = data.custom_role?.permissions;
  return Array.isArray(grants) ? grants.filter(item=>typeof item==='string') : [];
}

export function allows(user:Account, path:string, method='GET'){
  if (!user) return false;
  if (path==='/me/permissions' || user.grants===null) return true;
  const grants=user.grants;
  if (!Array.isArray(grants)) return false;
  const has=(name:string,write=false)=>grants.includes(name+'.write') || (!write && grants.includes(name+'.read'));
  const resource=path.split('/')[1];
  return has(resources[resource] || resource, method!=='GET')
    && (path!=='/reports/sales' || has('sales'))
    && (path!=='/leads/{id}/convert' || has('crm',true));
}

export function available(user:Account, op:Action){
  return op.roles.includes(String(user?.role)) && allows(user,op.path,op.method);
}

export function scopeFor(path:string,user:Account){
  return ['/tasks','/leaves','/expenses','/visits','/tasks/report','/expenses/report','/dashboard'].includes(path)
    ? user?.role==='employee'?'mine':'team'
    : '';
}

// Navigation is a UX policy, not a replacement for Laravel authorization.
const employeeModules=new Set(['payroll','permissions','travel','helpdesk','leads','overview','attendance','corrections','tracking','tasks','clients','plans','visits','leaves','expenses','beats','categories','products','orders','sales','targets','site-stays']);
const managerModules=new Set([...employeeModules,'inventory','people','shifts','reports']);
export function visible(id:string,user:Account,operations:Action[]){if(id==='support')return user?.role==='admin';if(id==='devices')return false;const role=String(user?.role);return (role==='admin'||(role==='manager'&&managerModules.has(id))||(role==='employee'&&employeeModules.has(id)))&&(id==='overview'?allows(user,'/dashboard'):operations.some(op=>op.module===id&&available(user,op)));}
export const groups=[{name:"Workspace",ids:["overview","attendance","tasks","beats","tracking","clients","leads","visits","plans","travel","helpdesk","support"]},{name:"Business",ids:[
  // Temporarily hidden from the sidebar. Keep routes and permissions intact.
  // "products","categories","inventory","orders","sales",
  "targets","site-stays","reports"]},{name:"Operations",ids:["people","teams","shifts","geofences","corrections","leaves","leave-policies","expenses","expense-policies","payroll","company","roles","audit-logs","permissions"]}];
