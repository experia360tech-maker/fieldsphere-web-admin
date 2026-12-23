import {Address,LocationLabel} from './LocationLabel';
import {PunchMap} from './AttendanceMap';
import {useEffect,useRef,useState} from 'react';
import {LocateFixed,Search} from 'lucide-react';
import type {Map as LeafletMap} from 'leaflet';
import {currentPosition,lookup,lookupError,type Position,type Lookup} from './locationLookup';
import './location.css';

function LocationMap({value,radius,choose}:{value:Position|null;radius:number;choose:(p:Position)=>void}){
  const host=useRef<HTMLDivElement>(null);
  const select=useRef(choose);
  select.current=choose;
  const [map,setMap]=useState<LeafletMap>();
  const [error,setError]=useState('');
  const lat=value?.lat,lng=value?.lng;
  useEffect(()=>{
    let active=true;
    let instance:LeafletMap|undefined;
    let resize:ResizeObserver|undefined;
    import('leaflet').then(L=>{
      if(!active||!host.current)return;
      instance=L.map(host.current,{scrollWheelZoom:false}).setView([20.59,78.96],4);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
        maxZoom:19,attribution:'© OpenStreetMap contributors'
      }).addTo(instance).on('tileerror',()=>{if(active)setError('Some map tiles could not load. You can still use search or GPS.')});
      instance.on('click',e=>select.current({...e.latlng.wrap(),address:''}));
      resize=new ResizeObserver(()=>instance?.invalidateSize({pan:false}));
      resize.observe(host.current);
      setMap(instance);
    }).catch(()=>{if(active)setError('Map unavailable. Use search or GPS.')});
    return ()=>{active=false;resize?.disconnect();instance?.remove()};
  },[]);
  useEffect(()=>{
    if(!map||lat===undefined||lng===undefined)return;
    let active=true;
    let cleanup=()=>{};
    import('leaflet').then(L=>{
      if(!active)return;
      const center=L.latLng(lat,lng);
      const layer=L.layerGroup().addTo(map);
      cleanup=()=>{layer.remove()};
      const pin=L.marker(center,{draggable:true,title:'Drag to change location',
        icon:L.divIcon({className:'fs-map-pin',html:'<span></span>',iconSize:[22,22],iconAnchor:[11,11]})
      }).addTo(layer);
      if(Number.isFinite(radius)&&radius>0){
        const circle=L.circle(center,{radius,color:'#6558f5',fillOpacity:.15}).addTo(layer);
        pin.on('drag',()=>circle.setLatLng(pin.getLatLng()));
        map.fitBounds(circle.getBounds(),{padding:[18,18],maxZoom:19,animate:false});
      }else map.setView(center,Math.max(15,map.getZoom()),{animate:false});
      pin.on('dragend',()=>select.current({...pin.getLatLng().wrap(),address:''}));
    });
    return ()=>{active=false;cleanup()};
  },[map,lat,lng,radius]);
  return <>
    <small>Click the map or drag the marker to adjust the location.</small>
    <div className="fs-live-map fs-coordinate-map" ref={host} aria-label="Select location"/>
    {error&&<small role="alert">{error}</small>}
  </>;
}

type Props={
  punch?:string;editable:boolean;auto:boolean;radius:number;value:Position|null;
  onChange:(p:Position|null)=>void; onBusy:(busy:boolean)=>void;
};

export function LocationField({punch,editable,auto,radius,value,onChange,onBusy}:Props){
  const [query,setQuery]=useState('');
  const [results,setResults]=useState<Lookup>();
  const [credit,setCredit]=useState('');
  const [message,setMessage]=useState('');
  const [locating,setLocating]=useState(false);
  const pending=useRef<AbortController>();
  const timer=useRef<number>();
  function cancel(){
    window.clearTimeout(timer.current);
    pending.current?.abort();
    pending.current=new AbortController();
    return pending.current.signal;
  }
  async function choose(p:Position,attribution=''){
    const signal=cancel();
    setQuery('');setResults(undefined);setCredit(attribution);
    onChange(p);
    setMessage('');
    if(p.address)return;
    setMessage('Finding address…');
    try{
      const response=await lookup('reverse',p,signal);
      if(signal.aborted)return;
      const match=response.matches[0];
      setCredit(response.attribution);
      if(match)onChange(match);
      setMessage(match?'':'No nearby address found. Location captured.');
    }catch(error){if(!signal.aborted)setMessage('Location captured. '+lookupError(error))}
  }
  async function locate(){
    const signal=cancel();
    setLocating(true);onBusy(true);setResults(undefined);setMessage('Getting your GPS location…');
    if(!editable)onChange(null);
    try{
      const p=await currentPosition();
      if(!signal.aborted)void choose(p);
    }catch(error){if(!signal.aborted)setMessage((error as Error).message)}
    finally{setLocating(false);onBusy(false)}
  }
  useEffect(()=>{
    // Defer the permission request until the mounted form is active.
    const start=window.setTimeout(()=>{if(auto)void locate()},0);
    return ()=>{window.clearTimeout(start);window.clearTimeout(timer.current);pending.current?.abort()};
  },[]);
  function search(text:string,explicit=false){
    const signal=cancel();
    setQuery(text);setResults(undefined);
    if(text.trim().length<3){setMessage(text?'Enter at least 3 characters.':'');return}
    setMessage('Searching…');
    timer.current=window.setTimeout(async()=>{
      try{
        const response=await lookup(explicit?'search':'autocomplete',text,signal);
        if(signal.aborted)return;
        setResults(response);
        setMessage(response.matches.length?'Choose an address below.':'No matching addresses.');
      }catch(error){if(!signal.aborted)setMessage(lookupError(error))}
    },explicit?0:500);
  }
  return <section className="fs-location">
    <strong>{editable?'Choose location':'Device location'}</strong>
    {editable&&<div className="fs-location-search">
      <input aria-label="Search addresses" placeholder="Search address or city" maxLength={200}
        disabled={locating} value={query} autoComplete="off" onChange={e=>search(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();search(query,true)}}}/>
      <button type="button" className="fs-btn fs-secondary" aria-label="Search" disabled={locating||query.trim().length<3}
        onClick={()=>search(query,true)}><Search size={18}/></button>
    </div>}
    <div role="status">{message}</div>
    {results?.matches.map((p,i)=><button type="button" key={i} className="fs-place-choice"
      onClick={()=>choose(p,results.attribution)}>{p.address}</button>)}
    <button type="button" className="fs-btn fs-secondary" disabled={locating} onClick={locate}>
      <LocateFixed size={17}/> Use My Current Location
    </button>
    {value&&<div aria-live="polite"><b>{editable?'Selected location':'GPS captured'}</b>
      {value.accuracy!=null&&' · ±'+Math.round(value.accuracy)+' m'}
      {value.address?<LocationLabel position={value}/>:auto&&!message&&<Address position={value}/>}</div>}
    {(results?.attribution||credit)&&<small>{results?.attribution||credit}</small>}
    {punch&&value&&<>
      <PunchMap stops={[{label:punch,position:value}]} focus={0} accuracy={value.accuracy}/>
      <small>The circle shows GPS accuracy. The pin stays at your GPS reading.</small>
    </>}
    {editable&&<LocationMap value={value} radius={radius} choose={p=>choose(p)}/>}
  </section>;
}
