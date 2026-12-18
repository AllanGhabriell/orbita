/* Órbita service worker: arquivos do app em cache; nunca intercepta dados da API Supabase. */
const CACHE="orbita-app-20261218-v6-30-cronometro-bastidores";
const RELEASE="20261218-v6-30-cronometro-bastidores";
const CORE=["./","./index.html","./boot.js?v=20261218-v6-30-cronometro-bastidores","./config.js?v=20261218-v6-30-cronometro-bastidores","./smart-date.js?v=20261218-v6-30-cronometro-bastidores","./assets/katex/katex.js?v=20261218-v6-30-cronometro-bastidores","./assets/katex/mhchem.js?v=20261218-v6-30-cronometro-bastidores","./academic-text.js?v=20261218-v6-30-cronometro-bastidores","./app.js?v=20261218-v6-30-cronometro-bastidores","./stage2.js?v=20261218-v6-30-cronometro-bastidores","./stage3.js?v=20261218-v6-30-cronometro-bastidores","./stage4.js?v=20261218-v6-30-cronometro-bastidores","./stage5.js?v=20261218-v6-30-cronometro-bastidores","./stage6.js?v=20261218-v6-30-cronometro-bastidores","./stage7.js?v=20261218-v6-30-cronometro-bastidores","./stage8.js?v=20261218-v6-30-cronometro-bastidores","./stage9.js?v=20261218-v6-30-cronometro-bastidores","./stage10.js?v=20261218-v6-30-cronometro-bastidores","./stage11.js?v=20261218-v6-30-cronometro-bastidores","./mobile.js?v=20261218-v6-30-cronometro-bastidores","./undo.js?v=20261218-v6-30-cronometro-bastidores","./styles.css?v=20261218-v6-30-cronometro-bastidores","./stage2.css?v=20261218-v6-30-cronometro-bastidores","./stage3.css?v=20261218-v6-30-cronometro-bastidores","./stage4.css?v=20261218-v6-30-cronometro-bastidores","./stage5.css?v=20261218-v6-30-cronometro-bastidores","./stage6.css?v=20261218-v6-30-cronometro-bastidores","./stage7.css?v=20261218-v6-30-cronometro-bastidores","./stage8.css?v=20261218-v6-30-cronometro-bastidores","./stage10.css?v=20261218-v6-30-cronometro-bastidores","./stage11.css?v=20261218-v6-30-cronometro-bastidores","./theme-light.css?v=20261218-v6-30-cronometro-bastidores","./mobile.css?v=20261218-v6-30-cronometro-bastidores","./manifest.webmanifest?v=20261218-v6-30-cronometro-bastidores","./assets/orbita.svg","./assets/orbita-alarm.wav","./assets/icon-192.png","./assets/icon-512.png","./assets/backstage/group-photo.svg","./assets/backstage/group-photo-revised.svg","./assets/backstage/portrait-commander.svg"];
const codePaths=new Set(CORE.filter(x=>x.includes("?v=")).map(x=>new URL(x,self.registration.scope).href));
const shellPaths=new Set(["./","./index.html"].map(x=>new URL(x,self.registration.scope).pathname));
self.addEventListener("install",event=>{
 // Reload bypasses the HTTP cache. Do not activate an incomplete release.
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE),scope=new URL(self.registration.scope);
  try{
   await cache.addAll(CORE.map(x=>new Request(new URL(x,scope),{cache:"reload"})));
   const shell=await cache.match(new URL("./index.html",scope));
   if(!shell||!(await shell.text()).includes("boot.js?v="+RELEASE))throw Error("HTML incompatível com a versão instalada.");
   const bootstrap=await cache.match(new URL("./boot.js?v="+RELEASE,scope));
   const source=bootstrap?await bootstrap.text():"";
   if(!source.includes('const RELEASE="'+RELEASE+'"'))throw Error("Inicializador incompatível.");
   const guarded=[...source.matchAll(/if\(file==="([^"]+)"&&window\.([A-Za-z0-9_]+)\?\.release!==RELEASE\)/g)];
   if(!guarded.length)throw Error("Não foi possível validar os módulos da versão.");
   for(const [,file,globalName] of guarded){
    const response=await cache.match(new URL("./"+file+"?v="+RELEASE,scope));
    const code=response?await response.text():"";
    const declaration=code.split("window."+globalName+"=").at(-1);
    if(!code.includes("window."+globalName+"=")||!declaration.includes('release:"'+RELEASE+'"'))throw Error("Módulo incompatível: "+file);
   }
  }catch(err){await caches.delete(CACHE);throw err;}
  await self.skipWaiting();
 })());
});
self.addEventListener("activate",event=>{
 // Preserve the immediate predecessor for open tabs, but never substitute a different release.
 event.waitUntil(caches.keys().then(keys=>{
  const old=keys.filter(x=>x.startsWith("orbita-app-")&&x!==CACHE).sort().reverse();
  return Promise.all(old.slice(1).map(x=>caches.delete(x)));
 }).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
 const req=event.request;if(req.method!=="GET")return;
 const url=new URL(req.url),scope=new URL(self.registration.scope);
 if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 const isShell=shellPaths.has(url.pathname);
 const isCode=/\.(?:js|css|webmanifest)$/.test(url.pathname);
 const isAsset=/\.(?:svg|png|wav)$/.test(url.pathname);
 if(!isShell&&!isCode&&!isAsset)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(isShell){
   // A new HTML release may reach an older worker: do not put it into that worker's release cache.
   try{
    const response=await fetch(req,{cache:"no-cache"});
    if(!response.ok)throw Error("HTML indisponível");
    if((await response.clone().text()).includes("boot.js?v="+RELEASE))await cache.put(new URL("./index.html",scope),response.clone());
    return response;
   }catch{return await cache.match(new URL("./index.html",scope))||Response.error();}
  }
  if(isCode){
   // Versioned files of an installed release are immutable. Match the exact URL only.
   if(codePaths.has(url.href)){
    const saved=await cache.match(req);if(saved)return saved;
    try{const response=await fetch(req,{cache:"reload"});if(response.ok)await cache.put(req,response.clone());return response;}catch{return Response.error();}
   }
   // A different release is allowed only on exact cache match or from the network.
   // Never fall back to an unversioned or older script.
   const exact=url.searchParams.has("v")?await caches.match(req):null;
   if(exact)return exact;
   try{return await fetch(req,{cache:"no-cache"});}catch{return Response.error();}
  }
  const saved=await cache.match(req);if(saved)return saved;
  try{const response=await fetch(req);if(response.ok)await cache.put(req,response.clone());return response;}catch{return Response.error();}
 })());
});
self.addEventListener("message",event=>{if(event.data?.type==="SKIP_WAITING")self.skipWaiting();});

/* Exibe avisos do dispositivo enquanto o aplicativo está em execução.
   Para entregar novos avisos com o site fechado, Web Push precisará de inscrição
   do dispositivo e serviço backend de agendamento. */
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const destination=new URL("./#inicio",self.registration.scope).href;
 event.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(async windows=>{
  const existing=windows.find(c=>c.url.startsWith(self.registration.scope));
  if(existing){await existing.focus();try{await existing.navigate(destination);}catch{}return;}
  if(clients.openWindow)await clients.openWindow(destination);
 }));
});
