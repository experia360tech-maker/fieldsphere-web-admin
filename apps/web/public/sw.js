// No offline caching of authenticated data, API traffic, photos or private exports.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});

// Use one push handler for foreground and background. The page supplies this
// registration to the Firebase SDK, so a second messaging worker isn't needed.
const destinations = {task:'tasks',leave:'leaves',expense:'expenses',attendance:'attendance',geofence:'tracking'};
self.addEventListener('push',event=>{
  let message;
  try{message=event.data.json()}catch{return}
  const {notification,data={}}=message||{};
  if(!notification?.title)return;
  const type=String(data.event||'').split('.')[0];
  const module=Object.hasOwn(destinations,type)?destinations[type]:'';
  const params=new URLSearchParams();
  for(const field of ['record_id','user_id','delivery_id']){
    if(/^\d+$/.test(data[field]))params.set(field,data[field]);
  }
  const path=module?'workspace/'+module+'?'+params:'workspace';
  const tag=data.delivery_id?'fieldsphere-'+data.delivery_id:undefined;
  event.waitUntil(self.registration.showNotification(notification.title,{
    body:notification.body||'',tag,data:{path}
  }));
});

self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const target=new URL(self.registration.scope);
  target.hash='/'+(event.notification.data?.path||'workspace');
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window'});
    const client=windows.find(item=>item.url.startsWith(self.registration.scope));
    if(!client)return self.clients.openWindow(target.href);
    await client.focus();
    client.postMessage({type:'fieldsphere:open',hash:target.hash});
  })());
});
