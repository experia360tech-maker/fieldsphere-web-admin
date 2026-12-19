import React from 'react';
import {shiftTimes} from './shift';

const hours=Array.from({length:24},(_,i)=>i);
const minutes=Array.from({length:60},(_,i)=>i);
const pad=(n:number)=>String(n).padStart(2,'0');

export function ShiftField({field,values,update}:{
  field:string;values:Record<string,string>;update:(value:string)=>void
}){
  const times=shiftTimes(values);
  if(field==='start'||field==='end'){
    return <label className="fs-field">
      <span>{field==='start'?'Start':'End'} time (IST) <i>*</i></span>
      <input required type="time" step={60} value={values[field]||''} onChange={e=>update(e.target.value)}/>
      {field==='end'&&times.ready&&<small aria-live="polite">
        {times.overnight?'Ends next day · ':''}Shift length {Math.floor(times.duration/60)} hr {times.duration%60} min
      </small>}
    </label>;
  }
  const full=field==='full_minutes';
  const label=full?'Full day':'Half day';
  const value=full?times.full:times.half;
  const h=Math.floor(value/60),m=value%60;
  return <div className="fs-field" role="group" aria-label={label}>
    <span>{label} · minimum time</span>
    <div className="fs-duration">
      <select aria-label={label+' hours'} disabled={times.duration<2} value={h}
        onChange={e=>update(String(Number(e.target.value)*60+m))}>
        {hours.map(n=><option key={n} value={n}>{n} hr</option>)}
      </select>
      <select aria-label={label+' minutes'} disabled={times.duration<2} value={m}
        onChange={e=>update(String(h*60+Number(e.target.value)))}>
        {minutes.map(n=><option key={n} value={n}>{pad(n)} min</option>)}
      </select>
    </div>
    {values[field]?<button className="fs-text-btn" type="button" onClick={()=>update('')}>Reset to automatic</button>
      :<small>{full?'Defaults to the shift length':'Defaults to half the full-day hours'}</small>}
    {!full&&times.error&&<small className="fs-field-error" role="alert">{times.error}</small>}
  </div>;
}
