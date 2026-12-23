import {ApiError, request} from '@fieldsphere/api-client';
import {point, type Point} from './places';

export type Position = Point & {
  accuracy?:number; captured?:number;
  source?:string; name?:string; distance?:number; siteType?:string;
};

export type Lookup = {matches:Position[]; attribution:string};

export async function lookup(action:'autocomplete'|'search'|'reverse', input:string|Point, signal?:AbortSignal):Promise<Lookup> {
  const params = typeof input==='string'
    ? new URLSearchParams({q:input.trim()})
    : new URLSearchParams({latitude:String(input.lat),longitude:String(input.lng)});
  const result = await request('/locations/'+action+'?'+params,'GET',undefined,false,signal) as
    {data?:Record<string,unknown>[]; attribution?:string};
  if(!Array.isArray(result?.data))throw Error('Invalid address response.');
  // Reverse lookup supplies a label only. Keep the original GPS fix even
  // when the provider returns a different nearby point or omits coordinates.
  if(action==='reverse'&&typeof input!=='string'){
    const row=result.data[0];
    const name=typeof row?.name==='string'?row.name.trim():'';
    const address=typeof row?.address==='string'?row.address.trim():'';
    const source=String(row?.source??row?.result_type??'geoapify');
    const distance=typeof row?.distance_m==='number'&&Number.isFinite(row.distance_m)&&row.distance_m>=0
      ? row.distance_m:undefined;
    const match={...input,address:address||name,name,source,distance,siteType:String(row?.site_type??'')};
    return {matches:match.address?[match]:[],attribution:result.attribution||''};
  }
  const matches=result.data.map(row=>point(row)).filter((p):p is Point=>Boolean(p?.address));
  return {matches,attribution:result.attribution||''};
}

export function lookupError(error:unknown){
  if(error instanceof ApiError){
    if(error.status===403)return 'HTTP 403 · Your role does not allow address lookup.';
    if(error.status===429)return 'HTTP 429 · Too many address requests. Try again in a minute.';
    if(error.status===422)return 'HTTP 422 · Check the location or search and try again.';
    if(error.status)return 'HTTP '+error.status+' · Address lookup failed. Try again later.';
    return 'No response from the address service. Check your connection.';
  }
  return 'Address lookup unavailable. Try again later.';
}

export function currentPosition(signal?:AbortSignal):Promise<Position>{
  // A browser's GPS timeout may not cover time spent waiting for permission.
  let timer:ReturnType<typeof setTimeout>|undefined;
  let abort:()=>void;
  return new Promise<Position>((resolve,reject)=>{
    abort=()=>reject(new DOMException('Location cancelled','AbortError'));
    if(signal?.aborted)return abort();
    signal?.addEventListener('abort',abort,{once:true});
    timer=setTimeout(()=>reject(Error('No GPS response. Allow location access and check device location services.')),20000);
    if(!navigator.geolocation)return reject(Error('GPS unavailable. Use HTTPS and enable location services.'));
    navigator.geolocation.getCurrentPosition(({coords,timestamp})=>{
      const location=point({latitude:coords.latitude,longitude:coords.longitude});
      if(!location)return reject(Error('Invalid GPS reading. Please retry.'));
      resolve({...location,accuracy:coords.accuracy,captured:timestamp});
    },error=>{const issue=Error(error.code===1
      ? 'Location access denied. Allow location in your browser settings and retry.'
      : error.code===3?'GPS timed out. Move to an open area and retry.'
      :'GPS unavailable. Enable location services and retry.');
      if(error.code===1)issue.name='LocationPermissionDenied';
      reject(issue);
    },
    {enableHighAccuracy:true,timeout:15000,maximumAge:0});
  }).finally(()=>{
    clearTimeout(timer);
    signal?.removeEventListener('abort',abort);
  });
}

export function locationLabel(p:Position){
  const saved=p.source==='geofence'||p.source==='client';
  const name=saved?p.name?.trim():'';
  const address=p.address.trim();
  const label=name&&!address.toLowerCase().includes(name.toLowerCase())
    ? [name,address].filter(Boolean).join(' · '):address;
  const badge=p.source==='client'?'Inside Client Location':p.source==='geofence'
    ? p.siteType&&p.siteType!=='office'?'Inside Registered Site':'Inside Registered Office':'';
  const distance=!saved&&p.distance!==undefined?p.distance+' m away':'';
  const warning=!saved&&p.distance!==undefined&&p.distance>150?'Approximate location · address is more than 150 m from GPS':'';
  return {badge,label,distance,warning};
}

export function locationText(result:Lookup){
  if(!result.matches.length)return 'No nearby address found.';
  const {badge,label,distance,warning}=locationLabel(result.matches[0]);
  return [badge,label,distance,warning,result.attribution].filter(Boolean).join(' · ');
}
