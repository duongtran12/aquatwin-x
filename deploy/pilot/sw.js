// Only the generic shell is cached. No API responses, photos or credentials.
const cacheName = "aquatwin-offline-v3";
const files=["/offline.html","/offline.js","/offline.css","/vault.js"];
self.addEventListener("install", e => e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files))));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith("aquatwin-offline-")&&k!==cacheName)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==self.location.origin)return;
  if(files.includes(u.pathname)){
    e.respondWith(caches.open(cacheName).then(c=>c.match(u.pathname)).then(hit=>hit||fetch(e.request)));
  }else if(e.request.mode==="navigate"&&u.pathname==="/"){
    e.respondWith(fetch(e.request).catch(()=>caches.match("/offline.html")));
  }
});
self.addEventListener("push",e=>{
 const payload=e.data?.json()
 if(!/^[a-f0-9]{32}$/.test(payload?.case))return
 e.waitUntil(self.registration.showNotification("AquaTwin-X",{body:"Có cập nhật trong ca trực. Mở phiếu để kiểm tra.",tag:payload.id,data:payload.case,icon:"/water-192.png"}))
})
self.addEventListener("notificationclick",e=>{
 e.notification.close()
 e.waitUntil(clients.openWindow("/?case="+encodeURIComponent(e.notification.data)))
})
