import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {ApiError,request} from '@fieldsphere/api-client';
import {currentPosition} from './locationLookup';
import {allows} from './access';
import './tracking.css';

type Status='Checking shift'|'Off duty'|'Locating'|'Sending GPS'|'Tracking active'|'GPS blocked'|'Offline'|'Paused'|'Tracking error'|'View only';
type State={status:Status;seconds:number;last:number;note:string};
const initial:State={status:'Checking shift',seconds:60,last:0,note:''};
const Tracking=createContext(initial);
export const useTracking=()=>useContext(Tracking);
export function shiftChanged(action:'in'|'out'|'logout'|'refresh'){
  window.dispatchEvent(new CustomEvent('fieldsphere:shift',{detail:action}));
}

// One scheduler per authenticated session, outside the router's page lifecycle.
export function TrackingProvider({user,children}:{user:Record<string,unknown>|null;children:ReactNode}){
  const [state,set]=useState(initial);
  const canRead=allows(user,'/locations/settings');
  const canSend=allows(user,'/locations','POST');
  useEffect(()=>{
    set(initial);
    if(!canRead)return;
    let stopped=false,seconds=60,last=0,blocked=false,checked=false,denied=false;
    let timer:number|undefined,timeout:number|undefined,controller:AbortController|undefined;
    let permission:PermissionStatus|undefined;
    function show(status:Status,note=''){
      if(!stopped)set({status,seconds,last,note});
    }
    function cancel(){
      window.clearTimeout(timer);
      window.clearTimeout(timeout);
      controller?.abort();
    }
    function schedule(ms:number){
      window.clearTimeout(timer);
      timer=window.setTimeout(run,ms);
    }
    async function run(){
      cancel();
      if(stopped||blocked)return;
      if(document.hidden){show('Paused','Updates resume when this tab is visible.');return}
      if(!navigator.onLine){show('Offline','Waiting for a connection.');return}
      controller=new AbortController();
      const signal=controller.signal;
      const current=controller;
      let stage='Checking shift';
      timeout=window.setTimeout(()=>current.abort('timeout'),30000);
      try{
        const settings=await request('/locations/settings','GET',undefined,false,signal) as {checked_in:boolean;location_interval_seconds:number};
        if(signal.aborted)return;
        window.clearTimeout(timeout);
        seconds=Math.min(3600,Math.max(15,Number(settings.location_interval_seconds)||60));
        checked=settings.checked_in===true;
        if(!canSend){show('View only');schedule(seconds*1000);return}
        if(!checked){
          last=0;
          show('Off duty','Tracking starts automatically after check-in.');
          schedule(seconds*1000);
          return;
        }
        if(denied){
          show('GPS blocked','Allow location in your browser settings, then retry.');
          schedule(seconds*1000);
          return;
        }
        const due=last+seconds*1000;
        if(due>Date.now()){
          show('Tracking active','Waiting for the next sample interval.');
          schedule(due-Date.now());
          return;
        }
        stage='Getting GPS';
        show('Locating','Waiting for your device. Allow location access and keep this tab visible.');
        const fix=await currentPosition(signal);
        if(signal.aborted||document.hidden)return;
        stage='Sending GPS';
        show('Sending GPS','GPS captured. Waiting for the server to confirm.');
        timeout=window.setTimeout(()=>current.abort('timeout'),30000);
        await request('/locations','POST',{latitude:fix.lat,longitude:fix.lng,accuracy_m:fix.accuracy},false,signal);
        if(signal.aborted)return;
        last=Date.now();
        show('Tracking active');
        schedule(seconds*1000);
      }catch(e){
        if(signal.aborted&&signal.reason!=='timeout')return;
        if(e instanceof ApiError&&e.status===401)return;
        denied=e instanceof Error&&e.name==='LocationPermissionDenied';
        const http=e instanceof ApiError&&e.status?' (HTTP '+e.status+')':'';
        const reason=signal.aborted?'Request timed out.':e instanceof Error?e.message:'Location unavailable.';
        const endpoint=stage==='Sending GPS'?'POST /api/v1/locations':stage==='Checking shift'?'GET /api/v1/locations/settings':stage;
        const message=endpoint+http+' — '+reason;
        // Never replay an ambiguous or failed write. A manual retry takes a fresh fix.
        blocked=true;
        console.error('[Tracking]',message);
        show(denied?'GPS blocked':'Tracking error',message+' Automatic submissions paused.');
      }finally{
        if(current===controller)window.clearTimeout(timeout);
      }
    }
    function shift(event:Event){
      const action=(event as CustomEvent).detail;
      cancel();
      if(action==='logout'){stopped=true;return}
      blocked=false;
      if(action==='out'){
        checked=false;last=0;
        show('Off duty','Tracking stopped at checkout.');
        schedule(seconds*1000);
        return;
      }
      if(action==='in'){last=0;show('Checking shift')}
      denied=false;
      void run();
    }
    function permissionChanged(){
      if(denied&&permission?.state==='granted')blocked=false;
      denied=permission?.state==='denied';
      void run();
    }
    if(canSend&&navigator.permissions?.query){
      navigator.permissions.query({name:'geolocation'}).then(status=>{
        if(stopped)return;
        permission=status;
        denied=status.state==='denied';
        status.addEventListener('change',permissionChanged);
        if(denied&&checked)permissionChanged();
      }).catch(()=>{/* Geolocation itself reports denial on unsupported browsers. */});
    }
    window.addEventListener('fieldsphere:shift',shift);
    window.addEventListener('online',run);
    window.addEventListener('offline',run);
    document.addEventListener('visibilitychange',run);
    schedule(0);
    return ()=>{
      stopped=true;cancel();
      permission?.removeEventListener('change',permissionChanged);
      window.removeEventListener('fieldsphere:shift',shift);
      window.removeEventListener('online',run);
      window.removeEventListener('offline',run);
      document.removeEventListener('visibilitychange',run);
    };
  },[user?.id,canRead,canSend]);
  return <Tracking.Provider value={state}>{children}</Tracking.Provider>;
}

export function TrackingIndicator(){
  const {status,note}=useTracking();
  return <Link to="/workspace/tracking" className="gps-indicator" data-active={status==='Tracking active'} title={note||status}>
    <i/>{status}
  </Link>;
}
