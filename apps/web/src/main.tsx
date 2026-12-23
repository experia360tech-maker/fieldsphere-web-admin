import React from 'react';
import {createRoot} from 'react-dom/client';
import {HashRouter, Navigate, Route, Routes} from 'react-router-dom';
import {AppProvider, Registration, Login, Workspace, Marketing, MarketingPage} from './product';
import './style.css';
function App(){return <AppProvider><HashRouter><Routes>
  <Route path="/" element={<Marketing/>}/>
  <Route path="/register" element={<Registration/>}/>
  <Route path="/login" element={<Login/>}/>
  <Route path="/public/login" element={<Navigate to="/login" replace/>}/>
  <Route path="/live" element={<Navigate to="/workspace" replace/>}/>
  <Route path="/workspace/:module?" element={<Workspace/>}/>
  <Route path="/public/:page" element={<MarketingPage/>}/>
  <Route path="/features/:slug" element={<MarketingPage/>}/>
  <Route path="*" element={<Navigate to="/" replace/>}/>
</Routes></HashRouter></AppProvider>}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
if('serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('message',event=>{
    if(event.data?.type==='fieldsphere:open'&&event.data.hash?.startsWith('#/workspace')){
      if(location.hash===event.data.hash)location.reload();
      else location.hash=event.data.hash;
    }
  });
  if(import.meta.env.PROD)navigator.serviceWorker.register(import.meta.env.BASE_URL+'sw.js').catch(()=>{});
}
import './marketing.css';
