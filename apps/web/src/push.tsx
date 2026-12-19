import React,{useEffect,useState} from 'react';
import {Bell,BellOff} from 'lucide-react';
import {ApiError,getToken,request} from '@fieldsphere/api-client';

const config={
  apiKey:'AIzaSyBB0YbBYhdH8asr74hQS2VmerVNvNQBNyo',
  authDomain:'fieldsphere-d6575.firebaseapp.com',
  projectId:'fieldsphere-d6575',
  storageBucket:'fieldsphere-d6575.firebasestorage.app',
  messagingSenderId:'948139915279',
  appId:'1:948139915279:web:75e291907c67e91f014b7a'
};
const vapidKey='BApfazn0zG3ji20a9DlMAHfPJoT3bkB8cRpHG7ZGMNPwlW9GuxhvpUg7L4kK7Py1q638dGAfsHlxXWz55jWsR5c';
const supported=()=>window.isSecureContext && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
const disabled='fieldsphere.push.disabled';
const registered='fieldsphere.push.registered';
const endpoint='/push/device';
let generation=0;
let pending:Promise<unknown>=Promise.resolve();

async function messaging(){
  const [app,fcm]=await Promise.all([import('firebase/app'),import('firebase/messaging')]);
  if(!await fcm.isSupported())throw Error('Messaging unavailable');
  const instance=fcm.getMessaging(app.initializeApp(config));
  const serviceWorkerRegistration=await navigator.serviceWorker.register(import.meta.env.BASE_URL+'sw.js');
  await navigator.serviceWorker.ready;
  return {fcm,instance,options:{vapidKey,serviceWorkerRegistration}};
}

async function remove(){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),5000);
  try{
    await request(endpoint,'DELETE',undefined,false,controller.signal);
    sessionStorage.removeItem(registered);
  }finally{clearTimeout(timer)}
}

export async function disconnectPush(){
  generation++;
  if(getToken() && sessionStorage.getItem(registered)){
    try{await remove()}catch{/* Laravel also deletes this device on logout. */}
  }
  sessionStorage.removeItem(registered);
}

export function PushControl(){
  const [enabled,setEnabled]=useState(false);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    if(!supported())return;
    const session=getToken();
    const version=++generation;
    const current=()=>generation===version && !!session && session===getToken();
    let previous='';
    async function sync(){
      if(!current())return;
      if(Notification.permission!=='granted'||localStorage.getItem(disabled)){
        previous='';
        if(sessionStorage.getItem(registered))await remove();
        if(current())setEnabled(false);
        return;
      }
      const {fcm,instance,options}=await messaging();
      if(!current())return;
      let token=await fcm.getToken(instance,options);
      if(!current()||!token||token===previous)return;
      try{await request(endpoint,'PUT',{token})}
      catch(e){
        if(!(e instanceof ApiError && e.status===422 && current()))throw e;
        await fcm.deleteToken(instance);
        if(!current())return;
        token=await fcm.getToken(instance,options);
        if(!current()||!token)return;
        await request(endpoint,'PUT',{token});
      }
      if(!current())return;
      previous=token;
      sessionStorage.setItem(registered,'1');
      setEnabled(true);
    }
    function schedule(){
      if(!current())return;
      setBusy(true);
      pending=pending.then(sync).then(()=>{if(current())setError('')})
        .catch(()=>{if(current())setError('Notification sync failed. Try again.')})
        .finally(()=>{if(current())setBusy(false)});
    }
    schedule();
    let permission:PermissionStatus|undefined;
    navigator.permissions?.query({name:'notifications'}).then(status=>{
      if(current()){permission=status;status.addEventListener('change',schedule)}
    }).catch(()=>{});
    const timer=window.setInterval(schedule,60*60*1000);
    window.addEventListener('focus',schedule);
    window.addEventListener('online',schedule);
    window.addEventListener('fieldsphere:push',schedule);
    return ()=>{
      generation++;
      permission?.removeEventListener('change',schedule);
      clearInterval(timer);
      window.removeEventListener('focus',schedule);
      window.removeEventListener('online',schedule);
      window.removeEventListener('fieldsphere:push',schedule);
    };
  },[]);
  if(!supported())return null;
  async function toggle(){
    if(enabled)localStorage.setItem(disabled,'1');
    else{
      const permission=await Notification.requestPermission();
      if(permission!=='granted'){
        setError('Allow notifications in browser settings to enable alerts.');
        return;
      }
      localStorage.removeItem(disabled);
    }
    window.dispatchEvent(new Event('fieldsphere:push'));
  }
  const label=enabled?'Disable notifications':'Enable notifications';
  return <span className="fs-push"><button type="button" className="fs-iconbutton" aria-label={label}
    title={label} disabled={busy} onClick={()=>toggle().catch(()=>setError('Notifications unavailable.'))}>
    {enabled?<Bell size={19}/>:<BellOff size={19}/>}</button>
    {error&&<small role="status" onClick={()=>setError('')}>{error}</small>}</span>;
}
