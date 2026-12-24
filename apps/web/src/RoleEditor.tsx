import React,{useState} from 'react';
import {X} from 'lucide-react';
import {request,ApiError} from '@fieldsphere/api-client';

const labels:Record<string,string>={
  directory:'Employees, teams & company', attendance:'Attendance & shifts', locations:'Live tracking & sites',
  tasks:'Tasks', leaves:'Leave', expenses:'Expenses', crm:'Customers & visits', beats:'Beat planning',
  sales:'Products & orders', targets:'Targets', reports:'Dashboard & reports', push:'Push notifications',
  payroll:'Payroll', inventory:'Inventory', leads:'Leads', travel:'Travel', helpdesk:'Internal Helpdesk'
};
const title=(key:string)=>labels[key]||key.replaceAll('_',' ');
type Row=Record<string,unknown>;
type List={items:Row[];modules:string[];busy:boolean;error:string};
type Props={op:{method:string;label:string;path:string};entity?:Row;roles:List;people:List;onClose:()=>void;onDone:()=>void};

export function PermissionSummary({permissions}:{permissions:unknown[]}){
  const group=(suffix:string)=>permissions.map(String).filter(p=>p.endsWith(suffix)).map(p=>title(p.split('.')[0])).join(', ');
  const view=group('.read'),edit=group('.write');
  return <div className="fs-access-summary">
    {edit&&<div><b>View & edit</b> {edit}</div>}
    {view&&<div><b>View only</b> {view}</div>}
    {!edit&&!view&&'No workspace access'}
  </div>;
}

export function RoleEditor({op,entity,roles,people,onClose,onDone}:Props){
  const assign=op.path.includes('{user}'), create=op.method==='POST', remove=op.method==='DELETE';
  const [id,setId]=useState(String(entity?.id??''));
  const [employee,setEmployee]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [saved,setSaved]=useState('');
  const selected=roles.items.find(r=>String(r.id)===id);
  const staff=people.items.filter(r=>r.role==='manager'||r.role==='employee');
  const person=staff.find(r=>String(r.id)===employee);
  const loading=roles.busy||(assign&&people.busy);
  const problem=roles.error||(assign&&people.error)||'';
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy||problem||loading)return;
    const form=new FormData(e.currentTarget);
    let body:Row|undefined;
    let message='';
    setError('');
    if(assign){
      if(!person||(!selected&&id!=='default'))return;
      body={custom_role_id:selected?Number(selected.id):null};
      message=selected?String(person.name)+' now has the '+selected.name+' role.':'Default access restored for '+person.name+'.';
    }else if(remove){
      if(!selected||!window.confirm('Delete the role “'+selected.name+'”?'))return;
      message='Role deleted.';
    }else{
      const name=String(form.get('name')||'').trim();
      if(!name)return setError('Enter a role name.');
      const permissions=roles.modules.flatMap(key=>{
        const level=form.get('access-'+key);
        return level?[key+'.'+level]:[];
      });
      if(!permissions.length&&!window.confirm('This role blocks all workspace modules. Only account access and sign out will remain. Continue?'))return;
      body={name,permissions};
      message=name+(create?' created. You can now assign it to an employee or manager.':' updated.');
    }
    setBusy(true);
    try{
      await request(op.path.replace('{id}',id).replace('{user}',employee),op.method,body);
      setSaved(message);
      onDone();
    }catch(err){
      setError(err instanceof ApiError&&err.status===409&&remove?'This role is still assigned. Change those employees’ roles before deleting it.':
        err instanceof ApiError?Object.values(err.fields).flat().join(' ')||err.message:'Could not save changes. Please try again.');
    }finally{setBusy(false)}
  }
  return <div className="fs-drawer-backdrop"><section role="dialog" aria-modal="true" aria-label={op.label} className="fs-drawer">
    <header><h2>{op.label}</h2><button type="button" className="fs-iconbutton" disabled={busy} aria-label="Close" onClick={onClose}><X size={18}/></button></header>
    <div className="fs-drawer-scroll">
      {saved?<><p role="status" className="fs-success">{saved}</p><button className="fs-btn fs-primary" onClick={onClose}>Done</button></>:
       loading?<p>Loading roles…</p>:problem?<p role="alert">{problem}</p>:
       <form className="fs-role-form" onSubmit={submit}>
        {assign&&<><p>Choose an employee or manager. Select default access to remove their custom role.</p>
          <label className="fs-field">Employee or manager<select required value={employee} onChange={e=>{setEmployee(e.target.value);setId('')}}>
            <option value="">Choose a person</option>
            {staff.map(r=><option key={String(r.id)} value={String(r.id)}>{String(r.name)} · {String(r.email||r.employee_code||r.role)}</option>)}
          </select></label></>}
        {!create&&<label className="fs-field">{assign?'Access to assign':'Choose a role'}
          <select required value={id} onChange={e=>{setId(e.target.value);setError('')}}>
            <option value="">Select a role</option>
            {assign&&<option value="default">Restore default access</option>}
            {roles.items.map(r=><option key={String(r.id)} value={String(r.id)}>{String(r.name)}</option>)}
          </select>
        </label>}
        {(assign||remove)&&selected&&Array.isArray(selected.permissions)&&<PermissionSummary permissions={selected.permissions}/>}
        {!assign&&!remove&&(create||selected)&&<fieldset key={id} className="fs-role-fields">
          <label className="fs-field">Role name<input required maxLength={100} name="name" placeholder="For example, Sales supervisor" defaultValue={String(selected?.name||'')}/></label>
          <div><h3>What can this person do?</h3>
          <p>Choose access for each area. View & edit includes making changes allowed by the person’s regular job role.</p>
          {!create&&<p>Saving changes affects everyone assigned this role.</p>}</div>
          {roles.modules.map(key=>{
            const permissions=Array.isArray(selected?.permissions)?selected.permissions:[];
            const value=permissions.includes(key+'.write')?'write':permissions.includes(key+'.read')?'read':'';
            return <label className="fs-role-row" key={key}><span>{title(key)}</span>
              <select name={'access-'+key} defaultValue={value}>
                <option value="">No access</option><option value="read">View only</option><option value="write">View & edit</option>
              </select></label>;
          })}
          {!roles.modules.length&&<p role="alert">Permissions could not be loaded. Reopen this form to try again.</p>}
        </fieldset>}
        {error&&<p className="fs-field-error" role="alert">{error}</p>}
        <button type="submit" className="fs-btn fs-primary" disabled={busy||(!assign&&!remove&&!roles.modules.length)||(!create&&!selected&&!(assign&&id==='default'))}>
          {busy?'Saving…':remove?'Delete role':assign?'Apply access':create?'Create role':'Save changes'}
        </button>
      </form>}
    </div>
  </section></div>;
}
