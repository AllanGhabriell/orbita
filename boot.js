/* Órbita: bootstrap offline-first, sem dependência de servidor no primeiro uso. */
(async function(){
"use strict";
window.ORBITA_VERSION="5.60";
for(const node of document.querySelectorAll('[aria-label="Versão do Órbita"]'))node.textContent="v"+window.ORBITA_VERSION;
let bootReady;window.OrbitaBootReady=new Promise(resolve=>{bootReady=resolve;});
const KEY="orbita:stage1:v1",DB="orbita-offline-v1",STORE="documents";
let database=null;
function openDb(){
 return new Promise((resolve,reject)=>{
  if(!("indexedDB" in window))return reject(Error("IndexedDB indisponível"));
  const req=indexedDB.open(DB,1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE);};
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
}
function writeDoc(value){
 if(!database)return Promise.resolve(false);
 return new Promise(resolve=>{
  try{const tx=database.transaction(STORE,"readwrite");tx.objectStore(STORE).put({value,at:Date.now()},"current");tx.objectStore(STORE).put({at:Date.now(),checksum:value.length},"pending");tx.oncomplete=()=>resolve(true);tx.onerror=()=>resolve(false);}catch{resolve(false);}
 });
}
function readDoc(){
 if(!database)return Promise.resolve(null);
 return new Promise(resolve=>{
  try{const req=database.transaction(STORE,"readonly").objectStore(STORE).get("current");req.onsuccess=()=>resolve(req.result?.value||null);req.onerror=()=>resolve(null);}catch{resolve(null);}
 });
}
function deleteDoc(){
 if(!database)return Promise.resolve(false);
 return new Promise(resolve=>{
  try{const tx=database.transaction(STORE,"readwrite");tx.objectStore(STORE).delete("current");tx.objectStore(STORE).delete("pending");tx.oncomplete=()=>resolve(true);tx.onerror=()=>resolve(false);}catch{resolve(false);}
 });
}
function markSynced(){
 if(!database)return Promise.resolve(false);
 return new Promise(resolve=>{
  try{const tx=database.transaction(STORE,"readwrite");tx.objectStore(STORE).delete("pending");tx.oncomplete=()=>resolve(true);tx.onerror=()=>resolve(false);}catch{resolve(false);}
 });
}
// Private device recovery records. Never send them to the cloud or GitHub.
function syncKey(kind,account){return "sync:"+kind+":"+String(account||"local");}
function putSync(kind,account,value){
 if(!database)return Promise.resolve(false);
 return new Promise(resolve=>{try{const tx=database.transaction(STORE,"readwrite");tx.objectStore(STORE).put(value,syncKey(kind,account));tx.oncomplete=()=>resolve(true);tx.onerror=tx.onabort=()=>resolve(false);}catch{resolve(false);}});
}
function getSync(kind,account){
 if(!database)return Promise.resolve(null);
 return new Promise(resolve=>{try{const req=database.transaction(STORE,"readonly").objectStore(STORE).get(syncKey(kind,account));req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>resolve(null);}catch{resolve(null);}});
}
function clearSync(account){
 if(!database)return Promise.resolve(false);
 return new Promise(resolve=>{try{const tx=database.transaction(STORE,"readwrite");const store=tx.objectStore(STORE);for(const kind of ["base","recovery"])store.delete(syncKey(kind,account));store.delete(syncKey("prelogin","local"));tx.oncomplete=()=>resolve(true);tx.onerror=tx.onabort=()=>resolve(false);}catch{resolve(false);}});
}
const storage={
 putSync,getSync,clearSync,
 get supportsIndexedDB(){return !!database;},
 markSynced,
 get currentKey(){return KEY;},
 replaceDocument(doc){
  const serialized=JSON.stringify(doc);
  localStorage.setItem(KEY,serialized);
  return writeDoc(serialized);
 },
 async clearDocument(){
  localStorage.removeItem(KEY);
  await deleteDoc();
 },
 onSave(json){
  writeDoc(json);
  if(typeof storage.onUserSave==="function")storage.onUserSave(json);
 },
 onUserSave:null,
 async persistNow(){const s=localStorage.getItem(KEY);if(s)await writeDoc(s);}
};
window.OrbitaStorage=storage;
try{
 database=await openDb();
 const existing=localStorage.getItem(KEY),idb=await readDoc();
 if(!existing&&idb)localStorage.setItem(KEY,idb); // resgate de configuração, não cria dados exemplo
 if(existing&&!idb)await writeDoc(existing);
}catch(err){console.warn("Órbita: usando armazenamento local de compatibilidade.",err);}
function load(src){
 return new Promise((resolve,reject)=>{
  const script=document.createElement("script");script.src=src;script.onload=resolve;script.onerror=()=>reject(Error("Não foi possível carregar "+src));document.head.appendChild(script);
 });
}
for(const file of ["config.js","smart-date.js","app.js","stage2.js","stage3.js","stage4.js","stage5.js","stage6.js","stage7.js","stage8.js","stage9.js","stage10.js","stage11.js"]){
 try{await load("./"+file+(file==="smart-date.js"?"?v=20261129-v5-60-organizar-r2":file==="stage2.js"?"?v=20261129-v5-60-organizar-r2":file==="stage3.js"?"?v=20261129-v5-60-organizar-r2":file==="stage4.js"?"?v=20261129-v5-60-organizar-r2":file==="stage7.js"?"?v=20261129-v5-60-organizar-r2":file==="stage8.js"?"?v=20261129-v5-60-organizar-r2":file==="app.js"?"?v=20261129-v5-60-organizar-r2":file==="stage5.js"?"?v=20261129-v5-60-organizar-r2":(file==="stage10.js"||file==="stage11.js")?"?v=20261129-v5-60-organizar-r2":file==="stage9.js"?"?v=20261121-daily-review-v5-14b":""));}catch(err){
  console.error(err);
  const view=document.getElementById("view");if(view)view.textContent="Não foi possível carregar o aplicativo. Verifique a conexão e atualize a página.";
  return;
 }
}
bootReady();
if("serviceWorker" in navigator&&location.protocol==="https:"){
 navigator.serviceWorker.register("./sw.js",{scope:"./"}).catch(err=>console.warn("PWA indisponível:",err));
}
})();