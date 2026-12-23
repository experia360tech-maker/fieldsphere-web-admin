import {useEffect,useMemo,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {request} from '@fieldsphere/api-client';
import type {Map as LeafletMap,LayerGroup} from 'leaflet';
import {point,type Point} from './places';
import {lookup,lookupError,type Lookup} from './locationLookup';
import {LocationLabel} from './LocationLabel';
import {shiftChanged,useTracking} from './TrackingProvider';

type Ping={latitude:number;longitude:number;accuracy_m?:number|null;recorded_at:string;attendance_id:number;events?:{type:string;name:string}[]};
type Person={id:number;name:string;location:Ping|null};
type Stay={name:string;entered_at:string;last_inside_at:string;exited_at?:string;duration_seconds:number;end_reason?:string};
type Page<T>={data:T[];last_page:number};
type HistoryPage={timeline:Page<Ping>;distance_m:number};
const day=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
function time(raw?:string){
  if(!raw)return '—';
  const date=new Date(/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d(\.\d+)?$/.test(raw)?raw.replace(' ','T')+'Z':raw);
  return isNaN(date.getTime())?'—':date.toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'medium'});
}
function duration(n:number){
  return [n>=3600?Math.floor(n/3600)+'h':'',Math.floor(n%3600/60)+'m',Math.floor(n%60)+'s'].filter(Boolean).join(' ');
}
function accuracy(p:Ping){return p.accuracy_m==null?'Accuracy unknown':'±'+Math.round(p.accuracy_m)+' m'}
function errorText(e:unknown){return e instanceof Error?e.message:'Unable to load tracking data.'}
const get=<T,>(path:string,signal:AbortSignal)=>request(path,'GET',undefined,false,signal) as Promise<T>;
async function pages<T>(path:string,signal:AbortSignal){
  const rows:T[]=[];
  for(let page=1;;page++){
    const result=await get<Page<T>>(path+(path.includes('?')?'&':'?')+'page='+page,signal);
    rows.push(...result.data);
    if(page>=(result.last_page||1))return rows;
  }
}

type Cache=Map<string,{expires:number;value:Lookup}>;
function ReadableAddress({ping,cache}:{ping:Ping;cache:Cache}){
  const position=point(ping);
  const [result,set]=useState<Lookup|string>('Finding address…');
  const lat=position?.lat,lng=position?.lng;
  useEffect(()=>{
    if(lat==null||lng==null)return;
    const key=lat+','+lng;
    const hit=cache.get(key);
    if(hit&&hit.expires>Date.now()){set(hit.value);return}
    const controller=new AbortController();
    set('Finding address…');
    const timer=setTimeout(()=>{
      lookup('reverse',{lat,lng,address:''},controller.signal).then(value=>{
        if(controller.signal.aborted)return;
        if(cache.size>=200)cache.delete(cache.keys().next().value!);
        cache.set(key,{value,expires:Date.now()+600000});
        set(value);
      }).catch(e=>{if(!controller.signal.aborted)set(lookupError(e))});
    },350);
    return ()=>{controller.abort();clearTimeout(timer)};
  },[lat,lng,cache]);
  if(!position)return null;
  if(position.address)return <span>{position.address}</span>;
  if(typeof result==='string')return <small>{result}</small>;
  return result.matches[0]?<div><LocationLabel position={result.matches[0]}/><small>{result.attribution}</small></div>:<small>No address found.</small>;
}

type Marker={person:Person;position:Point};
function TrackingMap({markers,route,focus,select}:{markers?:Marker[];route?:Ping[];focus?:number;select?:(id:number)=>void}){
  const el=useRef<HTMLDivElement>(null);
  const [map,ready]=useState<LeafletMap>();
  const [fit,refit]=useState(0);
  const [error,showError]=useState('');
  const zoomed=useRef(false);
  const previousFocus=useRef<number>();
  const click=useRef(select);
  click.current=select;
  useEffect(()=>{
    let active=true;
    let instance:LeafletMap|undefined;
    let observer:ResizeObserver|undefined;
    import('leaflet').then(L=>{
      if(!active||!el.current)return;
      instance=L.map(el.current,{scrollWheelZoom:false}).setView([20.59,78.96],4);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'})
        .on('tileerror',()=>{if(active)showError('Some map tiles could not load.')}).addTo(instance);
      observer=new ResizeObserver(()=>instance?.invalidateSize({pan:false}));
      observer.observe(el.current);
      ready(instance);
    }).catch(()=>{if(active)showError('Unable to load map.')});
    return ()=>{active=false;observer?.disconnect();instance?.remove()};
  },[]);
  useEffect(()=>{
    if(!map)return;
    let active=true,layer:LayerGroup|undefined;
    import('leaflet').then(L=>{
      if(!active)return;
      const group=L.layerGroup().addTo(map);
      layer=group;
      const bounds=L.latLngBounds([]);
      function pin(p:Point,label:string,id?:number){
        const coords=L.latLng(p.lat,p.lng);
        bounds.extend(coords);
        const text=document.createElement('span');
        text.textContent=label;
        const icon=L.divIcon({className:'fs-map-pin',html:'<span></span>',iconSize:[22,22],iconAnchor:[11,11]});
        const marker=L.marker(coords,{icon,title:label}).bindTooltip(text).addTo(group);
        if(id!==undefined)marker.on('click',()=>click.current?.(id));
      }
      for(const {person,position} of markers||[])pin(position,person.name,person.id);
      let segment:import('leaflet').LatLng[]=[];
      const draw=()=>{if(segment.length>1)L.polyline(segment,{color:'#6252de',weight:4}).addTo(group)};
      route?.forEach((sample,i)=>{
        if(i&&route[i-1].attendance_id!==sample.attendance_id){draw();segment=[]}
        const p=point(sample);
        if(!p)return;
        const coords=L.latLng(p.lat,p.lng);
        segment.push(coords);bounds.extend(coords);
        L.circleMarker(coords,{radius:4,color:'#5141cb'}).bindTooltip(time(sample.recorded_at)).addTo(group);
        if(i===route.length-1)pin(p,time(sample.recorded_at));
      });
      draw();
      const target=markers?.find(m=>m.person.id===focus);
      if(target&&focus!==previousFocus.current)map.setView([target.position.lat,target.position.lng],16,{animate:false});
      else if(bounds.isValid()&&(!zoomed.current||route||previousFocus.current!==focus)){
        map.fitBounds(bounds,{padding:[30,30],maxZoom:17,animate:false});
        zoomed.current=true;
      }
      previousFocus.current=target?focus:undefined;
      if(target)zoomed.current=true;
      if(!bounds.isValid())zoomed.current=false;
    });
    return ()=>{active=false;layer?.remove()};
  },[map,markers,route,focus,fit]);
  return <div>{error&&<small role="alert">{error}</small>}<div className="fs-live-map" ref={el} aria-label={route?'Daily GPS route':'Live employee positions'}/>
    {!!markers?.length&&<button className="fs-text-btn" onClick={()=>{zoomed.current=false;refit(n=>n+1)}}>Fit all live positions</button>}
  </div>;
}

function History({person,cache}:{person:Person;cache:Cache}){
  const [date,setDate]=useState(day);
  const [data,setData]=useState<{points:Ping[];km:string;stays:Stay[];stayError:string}>();
  const [error,setError]=useState('');
  const [version,reload]=useState(0);
  const [playing,play]=useState(false),[index,seek]=useState(0);
  const [selected,choose]=useState<number>();
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    setData(undefined);setError('');play(false);seek(0);choose(undefined);
    if(!date)return;
    const params=new URLSearchParams({user_id:String(person.id),date,timezone:'Asia/Kolkata'});
    async function load(){
      const path='/locations/history?'+params;
      const first=await get<HistoryPage>(path,signal);
      const points=[...first.timeline.data];
      for(let page=2;page<=first.timeline.last_page;page++){
        const next=await get<HistoryPage>(path+'&page='+page,signal);
        points.push(...next.timeline.data);
      }
      let stays:Stay[]=[],stayError='';
      try{stays=await pages<Stay>('/locations/site-stays?user_id='+person.id+'&date='+date,signal)}
      catch(e){stayError=errorText(e)}
      if(!signal.aborted)setData({points,km:(first.distance_m/1000).toFixed(2),stays,stayError});
    }
    load().catch(e=>{if(!signal.aborted)setError(errorText(e))});
    return ()=>controller.abort();
  },[date,person.id,version]);
  useEffect(()=>{
    if(!playing||!data)return;
    if(index>=data.points.length){play(false);return}
    const timer=setTimeout(()=>seek(index+1),650);
    return ()=>clearTimeout(timer);
  },[playing,index,data]);
  const route=useMemo(()=>index?data?.points.slice(0,index):data?.points,[index,data]);
  return <section className="fs-panel track-history">
    <div className="track-tools"><h2>Location history · {person.name}</h2>
      <input type="date" aria-label="History date" value={date} onChange={e=>setDate(e.target.value)}/>
      <button className="fs-btn fs-secondary" onClick={()=>reload(n=>n+1)}>Reload</button></div>
    {error?<p role="alert">{error}</p>:!data?<p>{date?'Loading history…':'Choose a date.'}</p>:<>
      <div className="track-tools"><b>{data.km} km travelled</b><span>{data.points.length} GPS samples · India time</span>
        {data.points.length>1&&<button className="fs-btn fs-secondary" onClick={()=>{
          if(!index||index===data.points.length)seek(1);
          play(!playing);
        }}>{playing?'Pause':'Play route'}</button>}
      </div>
      {!!route?.length&&<TrackingMap route={route}/>}
      <h3>Time at registered sites</h3>
      {data.stayError?<p role="alert">{data.stayError}</p>:!data.stays.length?<p>No site visits started on this date.</p>:<>
        <small>Estimated from GPS samples. Overlapping sites count separately.</small>
        <div className="track-scroll">{data.stays.map((s,i)=><div className="track-event" key={i}>
          <b>{s.name} · {duration(s.duration_seconds)}</b>
          <span>{time(s.entered_at)} – {time(s.exited_at||s.last_inside_at)} · {s.end_reason?.replaceAll('_',' ')||'Open'}</span>
        </div>)}</div></>}
      <h3>Location timeline</h3>
      {!data.points.length?<p>No GPS samples for this date.</p>:<div className="track-scroll">
        {data.points.map((sample,i)=><div key={i} className="track-event">
          <button type="button" onClick={()=>choose(selected===i?undefined:i)} aria-expanded={selected===i}>
            {time(sample.recorded_at)} · {accuracy(sample)} · {selected===i?'Hide address':'Show address'}
          </button>
          {sample.events?.map((event,j)=><b key={j}>{event.type==='entry'?'Entered':'Exited'} {event.name}</b>)}
          {selected===i&&<ReadableAddress ping={sample} cache={cache}/>}
        </div>)}
      </div>}
    </>}
  </section>;
}

function Latest({id,cache}:{id:number;cache:Cache}){
  const [result,set]=useState<Ping|string>('Loading last known location…');
  useEffect(()=>{
    const controller=new AbortController();
    get<Ping|null>('/locations/latest?user_id='+id,controller.signal).then(value=>{
      if(!controller.signal.aborted)set(value&&point(value)?value:'No saved position.');
    }).catch(e=>{if(!controller.signal.aborted)set(errorText(e))});
    return ()=>controller.abort();
  },[id]);
  return typeof result==='string'?<small>{result}</small>:<>
    <b>Last known · Historical</b><span>{time(result.recorded_at)} · {accuracy(result)}</span>
    <ReadableAddress ping={result} cache={cache}/>
  </>;
}

export function TrackingDashboard({refreshId}:{refreshId:number}){
  const {status,seconds,last,note}=useTracking();
  const [people,setPeople]=useState<Person[]>([]);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  const [filter,setFilter]=useState('all'),[search,setSearch]=useState('');
  const [selected,select]=useState<number>();
  const cache=useRef<Cache>(new Map()).current;
  useEffect(()=>{
    let pending:AbortController|undefined;
    let timer:number|undefined,timeout:number|undefined;
    function cancel(){
      pending?.abort();
      window.clearTimeout(timer);
      window.clearTimeout(timeout);
    }
    async function poll(){
      cancel();
      if(document.hidden)return;
      if(!navigator.onLine){
        setPeople([]);setLoading(false);
        setError('Offline. Live positions will refresh when you reconnect.');
        return;
      }
      const controller=new AbortController();
      pending=controller;
      timeout=window.setTimeout(()=>controller.abort('timeout'),30000);
      try{
        const rows=await pages<Person>('/locations/live',controller.signal);
        if(controller.signal.aborted)return;
        setPeople(rows);
        setError('');
      }catch(e){
        if(controller.signal.aborted&&controller.signal.reason!=='timeout')return;
        setPeople([]);
        setError(controller.signal.aborted?'Live positions timed out. Retrying…':errorText(e));
      }
      window.clearTimeout(timeout);
      setLoading(false);
      timer=window.setTimeout(poll,seconds*1000);
    }
    document.addEventListener('visibilitychange',poll);
    window.addEventListener('online',poll);
    window.addEventListener('offline',poll);
    void poll();
    return ()=>{
      cancel();
      document.removeEventListener('visibilitychange',poll);
      window.removeEventListener('online',poll);
      window.removeEventListener('offline',poll);
    };
  },[refreshId,seconds,last]);
  const results=useMemo(()=>people.filter(p=>p.name.toLowerCase().includes(search.toLowerCase().trim())
    &&(filter==='all'||(filter==='live')===!!(p.location&&point(p.location)))),[people,filter,search]);
  const markers=useMemo(()=>results.flatMap(person=>{
    const position=person.location&&point(person.location);
    return position?[{person,position}]:[];
  }),[results]);
  const person=results.find(p=>p.id===selected)||results[0];
  return <>
    <div className="fs-sharing">
      <div><h3>{status} · {seconds}s interval</h3>
        <p role="status">{note} {last?'Last shared '+time(new Date(last).toISOString()):''}</p>
        <p>On duty, GPS is shared with your manager and admins while this app is visible. Locking your phone or switching apps can interrupt updates.</p>
      </div>
      {status==='Off duty'?<Link to="/workspace/attendance" className="fs-btn fs-secondary">Attendance</Link>:
        ['GPS blocked','Tracking error','Offline'].includes(status)&&<button className="fs-btn fs-secondary" onClick={()=>shiftChanged('refresh')}>Retry</button>}
    </div>
    <section className="fs-panel track-dashboard">
      <div className="track-tools"><h2>Live positions · {markers.length} of {results.length}</h2>
        <input type="search" placeholder="Search employees" aria-label="Search employees" value={search} onChange={e=>{setSearch(e.target.value);select(undefined)}}/>
        <select value={filter} aria-label="Location status" onChange={e=>{setFilter(e.target.value);select(undefined)}}>
          <option value="all">All statuses</option><option value="live">Live</option><option value="unavailable">Unavailable</option>
        </select>
      </div>
      {error&&<p role="alert">{error}</p>}
      {loading?<p>Loading positions…</p>:<>
        <div className="track-grid">
          <div className="track-scroll">{results.map(p=><button type="button" key={p.id} aria-pressed={person?.id===p.id}
            className="track-person" onClick={()=>select(p.id)}>
            <b>{p.name}</b>
            {p.location&&point(p.location)?<><span className="track-live">Live</span>
              <small>{time(p.location.recorded_at)} · {accuracy(p.location)}</small></>:<span>Unavailable</span>}
          </button>)}
          {!results.length&&!error&&<p>No matching employees.</p>}</div>
          <TrackingMap key={filter+":"+search} markers={markers} focus={person?.id===selected?selected:undefined} select={select}/>
        </div>
        {!markers.length&&!error&&<p>No recent GPS points. A location expires after {2*seconds} seconds or at checkout.</p>}
        {person&&<div className="track-current" key={person.id}>
          <strong>{person.name}</strong>
          {person.location&&point(person.location)?<>
            <span>Updated {time(person.location.recorded_at)} · {accuracy(person.location)}</span>
            <ReadableAddress ping={person.location} cache={cache}/>
          </>:<Latest id={person.id} cache={cache}/>}
        </div>}
      </>}
    </section>
    {person&&<History key={person.id} person={person} cache={cache}/>}
  </>;
}
