import {useEffect,useState} from 'react';
import {locationLabel,lookup,lookupError,type Lookup,type Position} from './locationLookup';

export function LocationLabel({position}:{position:Position}){
  const {badge,label,distance,warning}=locationLabel(position);
  return <span className="fs-location-label">
    {badge&&<span className="fs-location-badge">{badge}</span>}
    <span>{label}</span>
    {distance&&<span>{distance}</span>}
    {warning&&<span className="fs-location-warning">{warning}</span>}
  </span>;
}

export function Address({position}:{position:Position}){
  const [result,setResult]=useState<Lookup|string>('Finding address…');
  const {lat,lng,address}=position;
  useEffect(()=>{
    if(address)return;
    const control=new AbortController();
    setResult('Finding address…');
    const timer=setTimeout(()=>{
      lookup('reverse',{lat,lng,address},control.signal).then(response=>{
        if(!control.signal.aborted)setResult(response.matches.length?response:'No nearby address found.');
      }).catch(error=>{if(!control.signal.aborted)setResult(lookupError(error))});
    },250);
    return ()=>{clearTimeout(timer);control.abort()};
  },[lat,lng,address]);
  if(address)return <LocationLabel position={position}/>;
  if(typeof result==='string')return <small>{result}</small>;
  return <span><LocationLabel position={result.matches[0]}/>{result.attribution&&<small>{result.attribution}</small>}</span>;
}
