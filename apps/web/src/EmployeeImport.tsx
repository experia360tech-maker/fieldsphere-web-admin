import {useState} from 'react';
import {Download,Upload,X} from 'lucide-react';
import {ApiError,request} from '@fieldsphere/api-client';
import {columns,readEmployees,type SheetRow} from './employeeSheet';
import './employeeImport.css';

type Issue={row:number;field:string;message:string};
type Validation={total:number;valid:number;invalid:number;errors:Issue[]};
type Result={imported:number;employees:{name:string;employee_code:string;id:number}[]};
const endpoint='/employees/import';
const template='data:text/csv;charset=utf-8,'+encodeURIComponent(columns.join(',')+'\r\n');

function fieldErrors(error:ApiError){
  const issues:Issue[]=[];
  for(const [key,messages] of Object.entries(error.fields)){
    const match=/^employees\.(\d+)(?:\.(.+))?$/.exec(key);
    if(match)for(const message of messages)
      issues.push({row:Number(match[1])+1,field:match[2]||'row',message});
  }
  return issues;
}

export function EmployeeImport({onClose,onDone}:{onClose:()=>void;onDone:()=>void}){
  const [rows,setRows]=useState<SheetRow[]>([]);
  const [issues,setIssues]=useState<Issue[]>([]);
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [result,setResult]=useState<Result>();
  const invalid=new Set(issues.map(e=>e.row)).size;

  async function choose(file:File){
    setBusy('Reading file…');setError('');setRows([]);setReady(false);setIssues([]);
    try{setRows(await readEmployees(file))}
    catch(e){setError(e instanceof Error?e.message:'Unable to read file.')}
    finally{setBusy('')}
  }
  async function submit(){
    if(!rows.length||busy||result)return;
    const employees=rows.map(r=>r.employee);
    setBusy(ready?'Importing employees…':'Validating rows…');
    setError('');setIssues([]);
    try{
      if(!ready){
        const data=await request(endpoint+'/validate','POST',{employees}) as Validation;
        if(data?.total!==rows.length||!Array.isArray(data.errors)||data.valid+data.invalid!==rows.length)
          throw Error('Unable to confirm validation. Please try again.');
        const errors=[...data.errors];
        employees.forEach((employee,index)=>{
          if(!employee.password.trim()&&!errors.some(e=>e.row===index+1&&e.field==='password'))
            errors.push({row:index+1,field:'password',message:'A password is required.'});
        });
        setIssues(errors);
        setReady(data.valid===rows.length&&data.invalid===0&&!errors.length);
        if(data.invalid&&!errors.length)setError('Some rows are invalid. Check the file before trying again.');
      }else{
        const data=await request(endpoint,'POST',{employees}) as Result;
        setRows([]);setReady(false);onDone();
        if(!Array.isArray(data?.employees)||data.imported!==data.employees.length)
          throw Error('Import submitted. Check Employees before retrying because the results could not be confirmed.');
        setResult(data);
      }
    }catch(e){
      setReady(false);
      const errors=e instanceof ApiError?fieldErrors(e):[];
      setIssues(errors);
      if(!errors.length)setError(ready&&e instanceof ApiError&&(!e.status||e.status>=500)
        ?'Import could not be confirmed. Check Employees before trying again.'
        :e instanceof Error?e.message:'Unable to complete the request.');
    }finally{setBusy('')}
  }

  return <div className="fs-drawer-backdrop">
    <section className="fs-drawer employee-import" role="dialog" aria-modal="true" aria-label="Bulk employee import">
      <header><h2>Bulk employee import</h2>
        <button className="fs-iconbutton" aria-label="Close" disabled={!!busy} onClick={onClose}><X size={18}/></button>
      </header>
      <div className="fs-drawer-scroll">
        {result?<>
          <p className="fs-success" role="status">Successfully imported {result.imported} {result.imported===1?'employee':'employees'}.</p>
          <div className="fs-table-scroll"><table className="fs-table">
            <thead><tr><th>Name</th><th>Employee code</th></tr></thead>
            <tbody>{result.employees.map(e=><tr key={e.id}><td>{e.name}</td><td>{e.employee_code}</td></tr>)}</tbody>
          </table></div>
          <button className="fs-btn fs-primary" onClick={onClose}>Done</button>
        </>:<>
          <a className="fs-btn fs-secondary" href={template} download="employee-template.csv"><Download size={16}/>Download CSV template</a>
          <p>Upload up to 100 employees. Use the first Excel sheet or a CSV with headings in row 1.</p>
          <p><strong>Name, email and password are required.</strong> Use a unique password of 8–72 characters for each person. Keep the file private and format passwords and codes as text.</p>
          <p>Leave employee codes blank for automatic numbering. Roles default to employee. Use YYYY-MM-DD for joining dates.</p>
          <label className="fs-field">Employee file (.xlsx or .csv)
            <input type="file" accept=".xlsx,.csv" disabled={!!busy} onChange={e=>{
              const file=e.target.files?.[0];
              e.target.value='';
              if(file)void choose(file);
            }}/>
          </label>
          {error&&<div className="fs-error" role="alert">{error}</div>}
          {busy&&<p role="status">{busy}</p>}
          {!!rows.length&&<>
            <h3 aria-live="polite">{rows.length} {rows.length===1?'employee':'employees'} · {ready?'Ready to import':invalid?invalid+' invalid':'Preview'}</h3>
            {invalid>0&&<div className="fs-error" role="alert">Correct the highlighted rows and upload the file again.</div>}
            <div className="fs-table-scroll" tabIndex={0} aria-label="Employee preview">
              <table className="fs-table"><thead><tr><th>Row</th><th>Employee</th><th>Role</th><th>Code</th></tr></thead>
                <tbody>{rows.map(({employee:e,line},i)=>{
                  const problems=issues.filter(issue=>issue.row===i+1);
                  return <tr key={line} className={problems.length?'import-invalid':''}>
                    <td>{line}</td><td><strong>{e.name||'—'}</strong><small>{e.email||'—'}</small>
                      {problems.map((problem,j)=><small className="import-issue" key={j}>{problem.field.replaceAll('_',' ')} · {problem.message}</small>)}
                    </td><td>{e.role||'employee'}</td><td>{e.employee_code||'Automatic'}</td>
                  </tr>
                })}</tbody>
              </table>
            </div>
            <button disabled={!!busy||!!invalid} className="fs-btn fs-primary" onClick={submit}>
              <Upload size={16}/>{ready?'Import employees':'Validate employees'}
            </button>
          </>}
        </>}
      </div>
    </section>
  </div>;
}
