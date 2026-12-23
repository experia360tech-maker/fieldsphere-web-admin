import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {ApiError,request} from '@fieldsphere/api-client';
import {currentPosition} from './locationLookup';
import {allows} from './access';
import './tracking.css';

type Status='Checking shift'|'Off duty'|'Locating'|'Tracking active'|'GPS blocked'|'Offline'|'Paused'|'Retrying'|'View only';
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
    let stopped=false,seconds=60,last=0,earliest=0,checked=false,denied=false;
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
      if(stopped)return;
      if(document.hidden){show('Paused','Updates resume when this tab is visible.');return}
      if(!navigator.onLine){show('Offline','Waiting for a connection.');return}
      controller=new AbortController();
      const signal=controller.signal;
      const current=controller;
      timeout=window.setTimeout(()=>current.abort('timeout'),45000);
      try{
        const settings=await request('/locations/settings','GET',undefined,false,signal) as {checked_in:boolean;location_interval_seconds:number};
        if(signal.aborted)return;
        seconds=Math.min(3600,Math.max(15,Number(settings.location_interval_seconds)||60));
        checked=settings.checked_in===true;
        if(!canSend){show('View only');schedule(seconds*1000);return}
        if(!checked){
          last=earliest=0;
          show('Off duty','Tracking starts automatically after check-in.');
          schedule(seconds*1000);
          return;
        }
        if(denied){
          show('GPS blocked','Allow location in your browser settings, then retry.');
          schedule(seconds*1000);
          return;
        }
        const due=Math.max(earliest,last+seconds*1000);
        if(due>Date.now()){
          show(last?'Tracking active':'Retrying','Waiting for the next sample interval.');
          schedule(due-Date.now());
          return;
        }
        if(!last)show('Locating');
        const fix=await currentPosition();
        if(signal.aborted||document.hidden)return;
        await request('/locations','POST',{latitude:fix.lat,longitude:fix.lng,accuracy_m:fix.accuracy},false,signal);
        if(signal.aborted)return;
        last=Date.now();
        earliest=0;
        show('Tracking active');
        schedule(seconds*1000);
      }catch(e){
        if(signal.aborted&&signal.reason!=='timeout')return;
        if(e instanceof ApiError&&e.status===401)return;
        if(e instanceof ApiError&&e.status===409){
          earliest=Date.now()+seconds*1000;
          show('Retrying',e.message);
          schedule(500);
          return;
        }
        denied=e instanceof Error&&e.name==='LocationPermissionDenied';
        show(denied?'GPS blocked':'Retrying',signal.aborted?'Location request timed out.':e instanceof Error?e.message:'Location unavailable.');
        schedule(denied?seconds*1000:Math.min(seconds,30)*1000);
      }finally{
        if(current===controller)window.clearTimeout(timeout);
      }
    }
    function shift(event:Event){
      const action=(event as CustomEvent).detail;
      cancel();
      if(action==='logout'){stopped=true;return}
      if(action==='out'){
        checked=false;last=earliest=0;
        show('Off duty','Tracking stopped at checkout.');
        schedule(seconds*1000);
        return;
      }
      if(action==='in'){last=earliest=0;show('Locating')}
      denied=false;
      void run();
    }
    function permissionChanged(){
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
