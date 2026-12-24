const required=['name','email','password'];
export const columns=[...required,'employee_code','role','department','designation','phone','joining_date','team_id','manager_id','status'];
export type SheetRow={line:number;employee:Record<string,string>};

async function readCells(file:File):Promise<unknown[][]>{
  if(/\.xlsx$/i.test(file.name)){
    const {default:read}=await import('read-excel-file');
    try{return await read(file,{trim:false})}
    catch{throw Error('Could not read the workbook. Save it as an unprotected .xlsx file and try again.')}
  }
  if(!/\.csv$/i.test(file.name))throw Error('Choose an Excel (.xlsx) or CSV file.');
  const {default:csv}=await import('papaparse');
  const parsed=csv.parse<string[]>(await file.text(),{delimitersToGuess:[',',';','\t']});
  if(parsed.errors.some(e=>e.type==='Quotes'))throw Error('Check the quotation marks in the CSV file.');
  return parsed.data;
}

export async function readEmployees(file:File):Promise<SheetRow[]>{
  const [header,...rows]=await readCells(file);
  const keys=(header||[]).map(cell=>String(cell??'').trim().toLowerCase().replace(/\s+/g,'_'));
  const missing=required.filter(key=>!keys.includes(key));
  if(missing.length)throw Error('Missing required columns: '+missing.join(', ')+'. Use the template headers.');
  if(new Set(keys).size!==keys.length)throw Error('Remove duplicate column headings.');
  const unknown=keys.findIndex(key=>!columns.includes(key));
  if(unknown>=0)throw Error('Unexpected heading in column '+(unknown+1)+'. Use the template headers.');
  const result:SheetRow[]=[];
  rows.forEach((cells,i)=>{
    if(!cells.some(c=>String(c??'').trim()))return;
    const line=i+2;
    if(cells.length>keys.length)throw Error('Row '+line+' has extra columns. Check the separators.');
    const employee:Record<string,string>={};
    keys.forEach((key,j)=>{
      const cell=cells[j];
      if(key==='password'&&cell!=null&&typeof cell!=='string')
        throw Error('Row '+line+' has a non-text password. Format the password column as Text and re-enter it.');
      const raw=cell instanceof Date&&key==='joining_date'?cell.toISOString().slice(0,10):String(cell??'');
      const value=key==='password'?raw:raw.trim();
      if(value||required.includes(key))employee[key]=['role','status'].includes(key)?value.toLowerCase():value;
    });
    result.push({line,employee});
  });
  if(!result.length)throw Error('Add at least one employee below the headings.');
  if(result.length>100)throw Error('Import up to 100 employees at a time. Split this file into smaller batches.');
  return result;
}
