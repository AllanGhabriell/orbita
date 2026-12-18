/* Órbita: bootstrap offline-first, sem dependência de servidor no primeiro uso. */
(async function(){
"use strict";
window.ORBITA_VERSION="6.30";
for(const node of document.querySelectorAll('[aria-label="Versão do Órbita"]'))node.textContent="v"+window.ORBITA_VERSION;
const RELEASE="20261218-v6-30-cronometro-bastidores";
window.OrbitaBootState="loading";
window.OrbitaRelease=RELEASE;
let bootReady;window.OrbitaBootReady=new Promise(resolve=>{bootReady=resolve;});
const KEY="orbita:stage1:v1",DB="orbita-offline-v1",STORE="documents";
let database=null;
let databaseReady;
function validLocal(value){try{const doc=JSON.parse(value);return !!(doc&&doc.schema===1&&doc.firstAccess&&doc.settings&&Array.isArray(doc.goals));}catch{return false;}}
function openDb(){
 return new Promise((resolve,reject)=>{
  if(!("indexedDB" in window))return reject(Error("IndexedDB indisponível"));
  const req=indexedDB.open(DB,1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE);};
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
  req.onblocked=()=>reject(Error("Armazenamento de recuperação bloqueado."));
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
 if(!database)return Promise.resolve(true);
 return new Promise(resolve=>{
  try{const tx=database.transaction(STORE,"readwrite");tx.objectStore(STORE).delete("current");tx.objectStore(STORE).delete("pending");tx.oncomplete=()=>resolve(true);tx.onerror=tx.onabort=()=>resolve(false);}catch{resolve(false);}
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
 putSync(...args){return databaseReady.then(()=>putSync(...args));},
 getSync(...args){return databaseReady.then(()=>getSync(...args));},
 clearSync(...args){return databaseReady.then(()=>clearSync(...args));},
 get ready(){return databaseReady;},
 get supportsIndexedDB(){return !!database;},
 markSynced(){return databaseReady.then(()=>markSynced());},
 get currentKey(){return KEY;},
 replaceDocument(doc){
  const serialized=JSON.stringify(doc);
  localStorage.setItem(KEY,serialized);
  return databaseReady.then(()=>writeDoc(serialized));
 },
 async clearDocument(){
  await databaseReady;
  if(!await deleteDoc())return false;
  localStorage.removeItem(KEY);
  return true;
 },
 onSave(json){
  void databaseReady.then(()=>writeDoc(json));
  if(typeof storage.onUserSave==="function")storage.onUserSave(json);
 },
 onUserSave:null,
 async persistNow(){await databaseReady;const s=localStorage.getItem(KEY);if(s)await writeDoc(s);}
};
window.OrbitaStorage=storage;
// A cópia principal válida é suficiente para inicializar. A recuperação IndexedDB
// só bloqueia quando é necessária; nenhuma cópia local válida é sobrescrita.
let localUsable=false;
try{localUsable=validLocal(localStorage.getItem(KEY));}catch{}
databaseReady=(async()=>{
 try{
  database=await openDb();
  const idb=await readDoc(),existing=localStorage.getItem(KEY);
  if(!localUsable&&!validLocal(existing)&&validLocal(idb))localStorage.setItem(KEY,idb);
  if(validLocal(existing)&&!validLocal(idb))await writeDoc(existing);
 }catch(err){console.warn("Órbita: usando armazenamento local de compatibilidade.",err);}
})();
if(!localUsable)await databaseReady;
function load(src){
 return new Promise((resolve,reject)=>{
  const script=document.createElement("script");script.src=src;script.onload=resolve;script.onerror=()=>reject(Error("Não foi possível carregar "+src));document.head.appendChild(script);
 });
}
function bootFailure(err){
 console.error(err);window.OrbitaBootState="error";
 // Never clear local documents or a prior working cache on startup failure.
 if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).catch(e=>console.warn("Atualização PWA indisponível:",e));
 const view=document.getElementById("view");
 if(view){view.dataset.appLoad="error";if(view.dataset.area==="planejamento")view.dataset.planningLoad="error";view.removeAttribute("aria-busy");
  view.textContent="";
  const title=document.createElement("h2");title.textContent="Não foi possível iniciar o Órbita.";
  const info=document.createElement("p");info.textContent="A abertura foi interrompida. Não limpe os dados do site: tente carregar a versão novamente.";
  const detail=document.createElement("p");detail.className="note";detail.textContent=/incompatível|incomplet/i.test(String(err?.message))?"A versão dos arquivos está incompleta ou incompatível.":"Um arquivo ou componente não pôde ser inicializado.";
  const retry=document.createElement("button");retry.type="button";retry.className="btn primary";retry.textContent="Tentar novamente sem apagar dados";retry.addEventListener("click",()=>location.reload());
  view.append(title,info,detail,retry);
 }
}
// Deferred boot runs after the render-blocking stylesheets. Fail closed if a release stylesheet is missing.
const styles=Array.from(document.querySelectorAll('link[rel="stylesheet"]'));
if(styles.some(link=>!link.sheet||!link.href.includes("?v="+RELEASE))){bootFailure(Error("Estilos da versão incompletos."));return;}
for(const file of ["config.js","smart-date.js","assets/katex/katex.js","assets/katex/mhchem.js","academic-text.js","app.js","stage2.js","stage3.js","stage4.js","stage5.js","stage6.js","stage7.js","stage8.js","stage9.js","stage10.js","stage11.js","mobile.js","undo.js"]){
 try{
  await load("./"+file+"?v="+RELEASE);
  if(file==="academic-text.js"&&window.OrbitaText?.release!==RELEASE)throw Error("Versão incompatível do editor.");
  if(file==="app.js"&&window.OrbitaCore?.release!==RELEASE)throw Error("Versão incompatível do núcleo.");
  if(file==="stage3.js"&&window.OrbitaStage3?.release!==RELEASE)throw Error("Versão incompatível de Estudos.");
  if(file==="stage10.js"&&window.OrbitaAgenda?.release!==RELEASE)throw Error("Versão incompatível da Agenda.");
  if(file==="stage11.js"&&window.OrbitaOrganize?.release!==RELEASE)throw Error("Versão incompatível de Organizar.");
  if(file==="mobile.js"&&window.OrbitaMobile?.release!==RELEASE)throw Error("Versão incompatível da interface móvel.");
 }catch(err){bootFailure(err);return;}
}
if(!window.OrbitaAgenda?.decorate||!window.OrbitaStage3?.decorate||!window.OrbitaOrganize?.decorate||!window.OrbitaCore?.render){bootFailure(Error("Interface incompleta."));return;}
try{
 window.OrbitaBootState="ready";
 window.OrbitaCore.render();
 window.OrbitaText.install();
 bootReady();
}catch(err){bootFailure(err);return;}
if("serviceWorker" in navigator&&location.protocol==="https:"){
 navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).catch(err=>console.warn("PWA indisponível:",err));
}
})();