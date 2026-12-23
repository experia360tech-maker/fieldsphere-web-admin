import {useEffect,useRef,useState} from 'react';
import {point,type Point} from './places';
import {Address} from './LocationLabel';

type Row=Record<string,unknown>;
type Stop={label:string;position:Point|null;time?:unknown};
function timestamp(value:unknown){
  const date=new Date(String(value));
  return value&&Number.isFinite(date.getTime())?date.toLocaleString('en-IN',{
    timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'
  }):'';
}

// A punch has no editable marker. Both events may share exactly the same GPS fix.
export function PunchMap({stops,focus,accuracy}:{stops:Stop[];focus:number;accuracy?:number}){
  const host=useRef<HTMLDivElement>(null);
  const [error,setError]=useState('');
  const mapRef=useRef<import('leaflet').Map>();
  const signature=JSON.stringify(stops.map(({label,position})=>[label,position?.lat,position?.lng]));
  useEffect(()=>{
    let active=true;
    let observer:ResizeObserver|undefined;
    setError('');
    import('leaflet').then(L=>{
      if(!active||!host.current)return;
      const map=L.map(host.current,{scrollWheelZoom:false});
      mapRef.current=map;
      const pins:import('leaflet').LatLng[]=[];
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
        maxZoom:19,attribution:'© OpenStreetMap contributors'
      }).on('tileerror',()=>{if(active)setError('Map tiles unavailable. Check your connection.')}).addTo(map);
      for(const {position,label} of stops){
        if(!position)continue;
        const p=L.latLng(position.lat,position.lng);
        const same=stops.length===2&&stops.every(s=>s.position?.lat===p.lat&&s.position.lng===p.lng);
        if(same&&pins.length)continue;
        pins.push(p);
        const title=same?'Check-in & check-out':label;
        const icon=L.divIcon({className:'fs-punch-pin',iconSize:[22,22],
          html:'<span class="'+(label==='Check-out'?'out':'in')+'"></span>'});
        L.marker(p,{title,icon}).bindTooltip(title,{direction:'top',offset:[0,-12]}).addTo(map);
        if(accuracy&&Number.isFinite(accuracy))L.circle(p,{radius:accuracy,color:'#6353de',weight:1,fillOpacity:.09}).addTo(map);
      }
      if(!pins.length)return;
      if(pins.length===1)map.setView(pins[0],18);
      else map.fitBounds(L.latLngBounds(pins),{padding:[35,35],maxZoom:19});
      observer=new ResizeObserver(()=>map.invalidateSize({pan:false}));
      observer.observe(host.current);
    }).catch(()=>{if(active)setError('Unable to load the map.')});
    return ()=>{active=false;observer?.disconnect();mapRef.current?.remove();mapRef.current=undefined};
  },[signature,accuracy]);
  useEffect(()=>{
    const map=mapRef.current;
    const p=stops[focus]?.position;
    if(!map||!p)return;
    const target:[number,number]=[p.lat,p.lng];
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)map.setView(target,19,{animate:false});
    else map.flyTo(target,19,{duration:.7});
  },[focus]);
  return <div>{error&&<small role="status">{error}</small>}
    <div ref={host} className="fs-live-map fs-coordinate-map" aria-label="Recorded GPS location"/>
  </div>;
}

export function AttendanceMap({rows}:{rows:Row[]}){
  const [id,select]=useState('');
  const [focus,setFocus]=useState(-1);
  const row=rows.find(r=>String(r.id)===id)??rows[0];
  if(!row)return null;
  const stops:Stop[]=['check_in','check_out'].map((key,i)=>({
    label:i?'Check-out':'Check-in',time:row[key+'_at'],
    position:point(row,key+'_')??(row[key+'_location_label'] as Point|undefined)??null
  }));
  return <section className="fs-panel fs-attendance-map">
    <h2>Attendance locations</h2>
    {rows.length>1&&<select aria-label="Attendance session" value={String(row.id)}
      onChange={e=>{select(e.target.value);setFocus(-1)}}>
      {rows.map(r=><option key={String(r.id)} value={String(r.id)}>{timestamp(r.check_in_at)}{r.check_out_at?'':' · On shift'}</option>)}
    </select>}
    <div className="fs-punch-events">
      {stops.map(({label,time,position},i)=><button type="button" key={label}
        disabled={!position} aria-pressed={focus===i} onClick={()=>setFocus(i)}>
        <strong>{label}</strong> {timestamp(time)}
        {position?<Address position={position}/>:<small>{time?'GPS not recorded':'Pending'}</small>}
      </button>)}
    </div>
    {stops.some(s=>s.position)&&<PunchMap stops={stops} focus={focus}/>}
  </section>;
}
