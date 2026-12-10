/* ÓRBITA — Etapa 5: configuração pública Supabase, Auth Google, backups e sincronização segura. */
(function(){
"use strict";
const C=window.OrbitaCore,Storage=window.OrbitaStorage;
if(!C||!Storage)throw Error("Órbita: inicialização incompleta");
const META="orbita:cloud-meta-v1";
const VERSION=1;
const E=C.esc,A=C.attr;
const $=id=>document.getElementById(id);
let client=null,user=null,cloudVersion=0,mode="unconfigured",busy=false,initialized=false,saveTimer=null,networkTimer=null,lastError="",conflict=null,remoteCheckBusy=false,remoteTimer=null;
let cfg=null,retryAfter=0;
let authInitializing=true,oauthReturnError=null,authSnapshot=null;
function readConfig(){
 // Configuração publica do próprio Órbita; não depende de formulário/localStorage.
 const config=window.ORBITA_SUPABASE;
 return config?.url&&config?.key?config:null;
}
function currentDoc(){return JSON.parse(JSON.stringify(C.state));}
function stringify(doc){
 // JSONB do PostgreSQL normaliza a ordem das propriedades; comparar por ordem
 // de inserção gera conflitos falsos depois de login ou recarga da nuvem.
 function normalize(value){
  if(Array.isArray(value))return value.map(normalize);
  if(value&&typeof value==="object"){
   const obj={};
   for(const k of Object.keys(value).sort())obj[k]=normalize(value[k]);
   return obj;
  }
  return value;
 }
 return JSON.stringify(normalize(doc));
}
function checksum(doc){
 const str=stringify(doc);let hash=2166136261;
 for(let i=0;i<str.length;i++){hash^=str.charCodeAt(i);hash=Math.imul(hash,16777619);}
 return str.length.toString(36)+"-"+(hash>>>0).toString(36);
}
// Presentation preferences remain local; retain the legacy document schema for backups and old clients.
const deviceSettings=["theme","motion","weekStart","visibilityControls","hideCompletedEntries","hideCompletedGoals","accountPhoto"];
function sharedHash(doc){
 const copy={...doc,settings:{...(doc.settings||{})}};
 delete copy.date;delete copy.reminderUi;
 for(const key of deviceSettings)delete copy.settings[key];
 return checksum(copy);
}
function preserveDevice(doc,local){
 const copy=JSON.parse(JSON.stringify(doc));copy.settings||={};
 for(const key of deviceSettings){
  if(Object.hasOwn(local.settings||{},key))copy.settings[key]=JSON.parse(JSON.stringify(local.settings[key]));
  else delete copy.settings[key];
 }
 if(local.reminderUi)copy.reminderUi=JSON.parse(JSON.stringify(local.reminderUi));
 copy.date=local.date>=copy.firstAccess?local.date:C.today()>=copy.firstAccess?C.today():copy.firstAccess;
 return copy;
}
function matchesBase(doc,meta){return !!meta&&(meta.sharedHash?sharedHash(doc)===meta.sharedHash:checksum(doc)===meta.hash);}
function reconcilePlan(local,remote,meta){
 if(!remote.document)return meta?.version>0?"conflict":"push";
 if(sharedHash(local)===sharedHash(remote.document))return "same";
 if(matchesBase(remote.document,meta))return "push";
 if(matchesBase(local,meta))return "pull";
 if(!meaningful(local)&&!meta)return "pull";
 return "conflict";
}
// Merge only independently identifiable records. Unknown arrays are atomic, not guessed by position.
const MISSING=Symbol("missing"),cloneValue=v=>v===MISSING?MISSING:JSON.parse(JSON.stringify(v));
const eq=(a,b)=>a===MISSING||b===MISSING?a===b:stringify(a)===stringify(b);
const object=v=>v!==MISSING&&v!==null&&typeof v==="object"&&!Array.isArray(v);
const own=(o,k)=>object(o)&&Object.hasOwn(o,k)?o[k]:MISSING;
const recordLists=new Set(["goals","reminders","planner.entries","planner.blocks","studies.folders","studies.cycles","studies.subjects","studies.topics","studies.methods","studies.sessions","studies.templates","evolution.milestones","availability.periods"]);
const recordMaps=new Set(["planner.records","planner.overrides","planner.dayPauses","planner.dayJournal","availability.overrides","timing.records","extension.busyDates","extension.busyRules"]);
const recordNames={"goals":"Objetivo","reminders":"Lembrete","planner.entries":"Foco, tarefa ou rotina","planner.blocks":"Bloco","studies.folders":"Pasta de estudos","studies.topics":"Assunto","studies.cycles":"Ciclo de estudos","studies.subjects":"Matéria","studies.methods":"Método de estudo","studies.sessions":"Sessão de estudo","evolution.milestones":"Marco","planner.records":"Registro de execução","planner.overrides":"Alteração de ocorrência","planner.dayPauses":"Pausa do dia","planner.dayJournal":"Registro do dia","availability.overrides":"Disponibilidade","timing.records":"Cronometragem","extension.busyDates":"Compromissos","timing.active":"Cronômetro ativo"};
const laterStamp=(l,r)=>{const lt=typeof l==="string"?Date.parse(l):NaN,rt=typeof r==="string"?Date.parse(r):NaN;return Number.isFinite(lt)&&(!Number.isFinite(rt)||lt>rt)?l:r===MISSING?l:r;};
const viewFields=new Set(["lastViewed","lastReadSignature","dismissedSignature","snoozeUntil","lastDelivery","reviewDay","lastReview","previousReview","issueHistory"]);
function mergeMentorMetadata(l,r){
 const result={};
 const stamp=x=>Math.max(0,...["lastViewed","lastDelivery","reviewDay"].map(k=>Date.parse(x?.[k]||"")).filter(Number.isFinite));
 const latest=stamp(l)>stamp(r)?l:r,other=latest===l?r:l;
 const viewSource=Date.parse(l?.lastViewed||0)>Date.parse(r?.lastViewed||0)?l:r;
 const reviewSource=String(l?.reviewDay||"")>String(r?.reviewDay||"")?l:String(l?.reviewDay||"")<String(r?.reviewDay||"")?r:latest;
 for(const key of ["lastViewed","lastReadSignature","dismissedSignature"]){const value=own(viewSource,key);if(value!==MISSING)result[key]=cloneValue(value);}
 for(const key of ["snoozeUntil","lastDelivery"]){const value=key==="lastDelivery"?laterStamp(own(l,key),own(r,key)):own(latest,key);if(value!==MISSING)result[key]=cloneValue(value);}
 for(const key of ["reviewDay","lastReview","previousReview"]){const value=own(reviewSource,key);if(value!==MISSING)result[key]=cloneValue(value);}
 if(object(l?.issueHistory)||object(r?.issueHistory)){
  const history={};for(const k of new Set([...Object.keys(l?.issueHistory||{}),...Object.keys(r?.issueHistory||{})])){
   if(["__proto__","constructor","prototype"].includes(k))continue;
   const a=own(l?.issueHistory,k),b=own(r?.issueHistory,k);
   const v=a===MISSING?b:b===MISSING?a:String(a.last||"")>String(b.last||"")?a:String(a.last||"")<String(b.last||"")?b:reviewSource===l?a:b;
   history[k]=cloneValue(v);
  }result.issueHistory=history;
 }
 return result;
}
function mergeDocuments(local,remote,base=null,choices={}){
 const conflicts=[],blocked=[];
 const hasBase=!!base;
 function choose(l,r,b,path,label){
  if(eq(l,r))return cloneValue(l);
  if(hasBase&&eq(l,b))return cloneValue(r);
  if(hasBase&&eq(r,b))return cloneValue(l);
  if(!hasBase&&(l===MISSING||r===MISSING))return cloneValue(l===MISSING?r:l);
  const id=JSON.stringify(path);
  if(choices[id]==="local")return cloneValue(l);
  if(choices[id]==="remote")return cloneValue(r);
  conflicts.push({id,label,local:cloneValue(l),remote:cloneValue(r)});
  return cloneValue(r);
 }
 function mergeList(l,r,b,path,name){
  const valid=v=>Array.isArray(v)&&v.every(x=>object(x)&&typeof x.id==="string"&&x.id)&&new Set(v.map(x=>x.id)).size===v.length;
  if(!valid(l)||!valid(r)||(b!==MISSING&&!valid(b)))return choose(l,r,b,path,recordNames[name]||"Lista de registros");
  const lm=new Map(l.map(x=>[x.id,x])),rm=new Map(r.map(x=>[x.id,x])),bm=new Map((b===MISSING?[]:b).map(x=>[x.id,x]));
  const ids=[...new Set([...rm.keys(),...lm.keys(),...bm.keys()])],merged=new Map();
  for(const id of ids){const lv=lm.get(id)??MISSING,rv=rm.get(id)??MISSING,bv=bm.get(id)??MISSING;
   const item=lv===MISSING?rv:lv;
   const label=(recordNames[name]||"Registro")+(item?.title||item?.name?" · "+(item.title||item.name):item?.date?" · "+item.date:"");
   let val;
   // Movement metadata is independent of the cycle's rotation and execution.
   if(name==="studies.cycles"&&hasBase&&object(lv)&&object(rv)&&object(bv)){
    const split=x=>{const {folderId,orgOrder,...operational}=x;const organization={};if(Object.hasOwn(x,"folderId"))organization.folderId=folderId;if(Object.hasOwn(x,"orgOrder"))organization.orgOrder=orgOrder;return {operational,organization};};
    const L=split(lv),R=split(rv),B=split(bv);
    const operational=choose(L.operational,R.operational,B.operational,[...path,id],label);
    const organization=choose(L.organization,R.organization,B.organization,[...path,id,"$organization"],label+" · Organização");
    val={...operational,...organization};
   }else val=choose(lv,rv,bv,[...path,id],label);
   if(val!==MISSING)merged.set(id,val);
  }
  // Retain existing ordering; preserve a one-sided reorder of shared IDs.
  const common=new Set([...lm.keys()].filter(id=>rm.has(id)&&merged.has(id)));
  const order=a=>a.map(x=>x.id).filter(id=>common.has(id));
  const lo=order(l),ro=order(r),bo=b===MISSING?MISSING:order(b);
  const chosen=choose(lo,ro,bo,[...path,"$order"],(recordNames[name]||"Lista")+" · ordem");
  const out=[],seen=new Set();
  for(const id of [...chosen,...rm.keys(),...lm.keys()])if(merged.has(id)&&!seen.has(id)){seen.add(id);out.push(merged.get(id));}
  return out;
 }
 function walk(l,r,b,path){
  const name=path.join(".");
  if(name==="date"||name==="reminderUi"||(path[0]==="settings"&&deviceSettings.includes(path[1])))return cloneValue(l===MISSING?r:l);
  if(name==="firstAccess")return [l,r].filter(x=>typeof x==="string").sort()[0]||remote.firstAccess;
  if(name==="evolution.closed"){
   const out={};for(const k of new Set([...Object.keys(object(l)?l:{}),...Object.keys(object(r)?r:{})])){
    const lv=own(l,k),rv=own(r,k);if(lv!==MISSING&&rv!==MISSING&&!eq(lv,rv))blocked.push("Dia finalizado divergente: "+k);
    out[k]=cloneValue(rv===MISSING?lv:rv);
   }return out;
  }
  if(name==="planner.erasedEntries"||name==="evolution.weekRatings"){const out={};for(const k of new Set([...Object.keys(object(l)?l:{}),...Object.keys(object(r)?r:{})])){if(["__proto__","constructor","prototype"].includes(k))continue;const lv=own(l,k),rv=own(r,k);if(lv!==MISSING&&rv!==MISSING&&!eq(lv,rv))blocked.push("Registro definitivo divergente");out[k]=cloneValue(rv===MISSING?lv:rv);}return out;}
  if(["planner.registryArchive","planner.registryPinned","planner.routineExceptions","planner.futureMessages"].includes(name)){const out={};for(const k of new Set([...Object.keys(object(l)?l:{}),...Object.keys(object(r)?r:{}),...Object.keys(object(b)?b:{})])){if(["__proto__","constructor","prototype"].includes(k))continue;const v=choose(own(l,k),own(r,k),own(b,k),[...path,k],({"planner.registryArchive":"Arquivo de registro","planner.registryPinned":"Destaque","planner.routineExceptions":"Exceções de rotina","planner.futureMessages":"Mensagem agendada"})[name]);if(v!==MISSING)out[k]=v;}return out;}
   if(name==="planner.dayJournal"){const out={};for(const k of new Set([...Object.keys(object(l)?l:{}),...Object.keys(object(r)?r:{}),...Object.keys(object(b)?b:{})])){if(!/^\d{4}-\d{2}-\d{2}$/.test(k))continue;const v=choose(own(l,k),own(r,k),own(b,k),[...path,k],"Registro do dia · "+k);if(v!==MISSING)out[k]=v;}return out;}
  if(name==="planner.closedDays")return [...new Set([...(Array.isArray(l)?l:[]),...(Array.isArray(r)?r:[])])].sort();
  if((name.endsWith(".events")||name==="evolution.mentor.profileEvents")&&(Array.isArray(l)||Array.isArray(r))){
   const vals=[...(Array.isArray(r)?r:[]),...(Array.isArray(l)?l:[])];const unique=new Map();
   for(const x of vals)unique.set(stringify(x),x);
   return [...unique.values()].sort((a,b)=>String(a.at||"").localeCompare(String(b.at||"")));
  }
  if(name==="evolution.mentor.coachingReasons"){const out={};for(const k of new Set([...Object.keys(object(l)?l:{}),...Object.keys(object(r)?r:{})])){if(!/^\d{4}-\d{2}-\d{2}$/.test(k))continue;const a=own(l,k),b=own(r,k);out[k]=cloneValue(a===MISSING?b:b===MISSING?a:String(a.at||"")>=String(b.at||"")?a:b);}return out;}
  if(name==="evolution.mentor.quoteLedger"||name==="evolution.mentor.commandEvents"||name==="evolution.mentor.commandRewards"||name==="evolution.mentor.coachingLedger"||name==="evolution.mentor.goalHistory"||name==="evolution.mentor.feedbackRead"||name==="evolution.mentor.backstageRead"){const out={};for(const k of new Set([...Object.keys(object(l)?l:{}),...Object.keys(object(r)?r:{})])){if(["__proto__","constructor","prototype"].includes(k)||name==="evolution.mentor.backstageRead"&&k!=="egg-v2-observador"&&!/^(daily|festival)-v2-[\w-]{1,90}$/.test(k))continue;const a=own(l,k),b=own(r,k);out[k]=cloneValue(a===MISSING?b:b===MISSING?a:stringify(a)<=stringify(b)?a:b);}return out;}
  if(name==="evolution.visitedDays"&&object(l)&&object(r))return {...l,...r};
  if(name==="evolution.dayContexts"&&object(l)&&object(r)){const out={...l};for(const [d,v] of Object.entries(r))if(!out[d]||String(v?.at||"")<String(out[d]?.at||""))out[d]=v;return out;}
  if(name==="evolution.lastStatsView"||name==="evolution.lastReminderDismissed")return cloneValue(laterStamp(l,r));
  if(name==="evolution.mentor"&&object(l)&&object(r)){
   const out=mergeMentorMetadata(l,r);
   for(const k of new Set([...Object.keys(l),...Object.keys(r),...Object.keys(object(b)?b:{})])){
    if(viewFields.has(k)||["__proto__","constructor","prototype"].includes(k))continue;
    const v=k==="goal"?choose(own(l,k),own(r,k),own(b,k),[...path,k],"Meta semanal"):walk(own(l,k),own(r,k),own(b,k),[...path,k]);
    if(v!==MISSING)out[k]=v;
   }return out;
  }
  if(eq(l,r))return cloneValue(l);
  if((name==="studies.folders"||name==="availability.periods")&&(Array.isArray(l)||l===MISSING)&&(Array.isArray(r)||r===MISSING)&&(Array.isArray(b)||b===MISSING))return mergeList(l===MISSING?[]:l,r===MISSING?[]:r,b===MISSING?[]:b,path,name);
   if(recordLists.has(name)&&Array.isArray(l)&&Array.isArray(r))return mergeList(l,r,b,path,name);
  if(path.slice(0,-1).join(".")==="extension.busyDates"&&(Array.isArray(l)||l===MISSING)&&(Array.isArray(r)||r===MISSING)&&(Array.isArray(b)||b===MISSING)){const list=mergeList(l===MISSING?[]:l,r===MISSING?[]:r,b,path,"extension.busyDates");return list.length?list:MISSING;}
  if(recordMaps.has(path.slice(0,-1).join(".")))return choose(l,r,b,path,(recordNames[path.slice(0,-1).join(".")]||"Registro")+" · "+path.at(-1));
  if(name==="timing.active"||name==="timing.alarm"){if(!hasBase&&(l===null||r===null))return cloneValue(l??r);return choose(l,r,b,path,recordNames[name]||"Alarme");}
  if(name==="availability.weekly"&&Array.isArray(l)&&Array.isArray(r)&&l.length===7&&r.length===7)return l.map((v,i)=>!hasBase&&(v===null||r[i]===null)?cloneValue(v??r[i]):choose(v,r[i],Array.isArray(b)?b[i]:MISSING,[...path,i],"Disponibilidade semanal · "+["domingo","segunda","terça","quarta","quinta","sexta","sábado"][i]));
  if(name==="extension.busyWeekly"&&Array.isArray(l)&&Array.isArray(r)&&l.length===7&&r.length===7)return l.map((v,i)=>mergeList(v,r[i],Array.isArray(b)?b[i]:MISSING,[...path,i],"extension.busyDates"));
  if(object(l)&&object(r)&&(b===MISSING||object(b))){
   const out={};for(const k of new Set([...Object.keys(l),...Object.keys(r),...Object.keys(object(b)?b:{})])){
    if(["__proto__","constructor","prototype"].includes(k))continue;
    const v=walk(own(l,k),own(r,k),own(b,k),[...path,k]);if(v!==MISSING)out[k]=v;
   }return out;
  }
  return choose(l,r,b,path,recordNames[name]||("Configuração · "+path.join(" / ")));
 }
 const document=walk(local,remote,base||MISSING,[]);
 const erased=document.planner?.erasedEntries||{};
 if(Object.keys(erased).length){
  const ids=new Set(Object.keys(erased));
  document.planner.entries=(document.planner.entries||[]).filter(x=>!ids.has(x.id));
  document.planner.records=Object.fromEntries(Object.entries(document.planner.records||{}).filter(([k])=>!ids.has(k.slice(0,k.lastIndexOf("@")))));
  document.planner.overrides=Object.fromEntries(Object.entries(document.planner.overrides||{}).filter(([k])=>!ids.has(k.slice(0,k.lastIndexOf("@")))));
 }
 // Frozen snapshots cannot be removed even when an older base contained them.
 if(!checkFrozenCompatibility(document,local)||!checkFrozenCompatibility(document,remote))blocked.push("O histórico definitivo não pode ser substituído.");
 document.planner||={};document.planner.closedDays=[...new Set([...(document.planner.closedDays||[]),...Object.keys(document.evolution?.closed||{})])].sort();
 // Do not silently orphan a new session/record by concurrent removal of its parent.
 const validateRefs=(list,parents,key,label)=>{const ids=new Set((parents||[]).map(x=>x.id));for(const x of list||[])if(x[key]&& !ids.has(x[key]) && [local,remote].some(d=>(d.studies?.[key==="cycleId"?"cycles":key==="subjectId"?"subjects":"methods"]||[]).some(y=>y.id===x[key])))blocked.push(label+": "+(x.title||x.date||x.id));};
 validateRefs(document.studies?.sessions,document.studies?.cycles,"cycleId","Sessão vinculada a ciclo removido");
 validateRefs(document.studies?.sessions,document.studies?.subjects,"subjectId","Sessão vinculada a matéria removida");
 const folderIds=new Set((document.studies?.folders||[]).map(x=>x.id)),baseFolderIds=new Set((base?.studies?.folders||[]).map(x=>x.id));
 for(const c of document.studies?.cycles||[])if(c.folderId&&!folderIds.has(c.folderId)){
  // A confirmed deletion of a folder is not a deletion of a concurrently moved/created cycle.
  if(hasBase&&baseFolderIds.has(c.folderId)&&[local,remote].some(d=>!(d.studies?.folders||[]).some(f=>f.id===c.folderId))){c.folderId="";delete c.orgOrder;}
  else blocked.push("Ciclo vinculado a pasta removida: "+c.title);
 }
 return {document:preserveDevice(document,local),conflicts,blocked:[...new Set(blocked)]};
}
function cloudMeta(){
 try{return JSON.parse(localStorage.getItem(META)||"null")||{};}catch{return {};}
}
function setCloudMeta(value){localStorage.setItem(META,JSON.stringify(value));}
function boundMeta(){const meta=cloudMeta();return user&&meta.userId===user.id?meta:null;}
async function setLastSync(doc,version){
 const account=user.id;cloudVersion=version;
 setCloudMeta({userId:account,version,hash:checksum(doc),sharedHash:sharedHash(doc),at:new Date().toISOString()});
 await Storage.putSync?.("base",account,{version,document:doc});
 if(user?.id===account&&sharedHash(currentDoc())===sharedHash(doc))Storage.markSynced?.();
}
async function lastBase(meta,local,remote){
 if(!meta)return null;
 const saved=await Storage.getSync?.("base",user.id);
 if(saved&&saved.version===meta.version&&isValidDoc(saved.document)&&matchesBase(saved.document,meta))return saved.document;
 if(matchesBase(local,meta))return local;
 if(matchesBase(remote,meta))return remote;
 return null;
}
async function recovery(local,remote){
 if(!await Storage.putSync?.("recovery",user.id,{at:new Date().toISOString(),local,remote:remote.document,version:remote.version}))
  throw Error("Não foi possível criar a cópia de segurança neste navegador. Nenhum registro foi integrado. Exporte um backup e verifique o armazenamento.");
}

function dirty(){return !!user&&!matchesBase(currentDoc(),boundMeta());}
function syncPresentation(mode,hasUser,hasChanges,online,storageError=false){
 if(storageError)return ["storage-error","Não foi possível salvar neste dispositivo"];
 if(!online&&mode!=="conflict")return ["offline",hasUser?"Offline · dados locais":"Deslogado · offline · dados locais"];
 if(mode==="conflict")return ["conflict","Conflito de versões · confira Preferências"];
 if(mode==="error")return ["error","Falha de sincronização · confira Preferências"];
 if(mode==="loading"||mode==="syncing")return [mode,mode==="loading"?"Conectando à nuvem":"Enviando alterações à nuvem"];
 if(!hasUser)return ["signedout","Deslogado · dados salvos apenas neste dispositivo"];
 if(mode==="ready"&&!hasChanges)return ["synced","Dados sincronizados com a nuvem"];
 return ["pending","Alterações locais · aguardando sincronização"];
}
function syncIndicator(){
 const dot=$("storage-indicator");if(!dot)return;
 const [state,label]=syncPresentation(mode,!!user,dirty(),navigator.onLine!==false,dot.dataset.storageError==="true");
 dot.dataset.sync=state;dot.removeAttribute?.("title");dot.setAttribute?.("aria-label",label+" · detalhes da conexão");
 const offline=navigator.onLine===false||state==="offline",loggedOut=!user&&state!=="loading";
 dot.dataset.persistent=String(offline||loggedOut);
 const names={synced:"Ativo",pending:"Pendente",syncing:"Sincronizando",loading:"Conectando",offline:"Offline",signedout:"Deslogado",conflict:"Conflito",error:"Atenção","storage-error":"Falha ao salvar"};
 const messages={synced:"Conta conectada. Os registros foram confirmados na nuvem.",pending:"Há alterações aguardando confirmação. Não apague os dados do navegador.",syncing:"Enviando registros. Aguarde a confirmação antes de fechar ou limpar o armazenamento.",loading:"Verificando sua conta e os registros da nuvem.",offline:"Sem internet. As novas alterações ficam neste aparelho até a conexão voltar. Se apagar o armazenamento local antes de sincronizar, poderá perder registros.",signedout:"Nenhuma conta conectada. Os registros estão somente neste aparelho e podem ser perdidos se o armazenamento local for apagado.",conflict:"Existem divergências que precisam ser conferidas. Nenhuma versão conflitante será sobrescrita automaticamente.",error:"A sincronização não foi confirmada. Confira a conexão e as Preferências.", "storage-error":"Não foi possível confirmar o salvamento local. Exporte uma cópia de segurança."};
 const short=offline?"Offline":loggedOut?"Deslogado":names[state]||"Atenção";
 const flag=$("s5-status-flag");if(flag)flag.textContent=short;
 const title=$("s5-popover-status"),desc=$("s5-popover-desc");if(title){title.textContent=short;title.removeAttribute?.("title");}
 if(desc)desc.textContent=(offline&&loggedOut?"Sem internet e sem conta conectada. Seus registros permanecem somente neste aparelho e podem ser perdidos se apagar o armazenamento local.":messages[state]||label);
 const node=$("s5-status");if(node)node.textContent=({synced:"Sincronizado",pending:"Pendente",syncing:"Sincronizando",loading:"Conectando",offline:"Offline",signedout:"Desconectado",conflict:"Conflito",error:"Atenção","storage-error":"Falha ao salvar"})[state]||"Atenção";
 const last=$("s5-last-sync");if(last){const at=boundMeta()?.at;last.textContent=at?"Última sincronização confirmada: "+new Date(at).toLocaleString("pt-BR"):"Nenhuma sincronização confirmada neste dispositivo.";}
}
function meaningful(doc){
 return !!(doc?.goals?.length||doc?.reminders?.length||doc?.planner?.entries?.length||doc?.planner?.blocks?.length||
 doc?.extension?.busyWeekly?.some?.(arr=>arr?.length)||Object.values(doc?.extension?.busyDates||{}).some(arr=>arr?.length)||
 doc?.studies?.cycles?.length||doc?.studies?.sessions?.length||Object.keys(doc?.evolution?.closed||{}).length||Object.keys(doc?.planner?.records||{}).length||Object.keys(doc?.timing?.records||{}).length||doc?.availability?.weekly?.some?.(Boolean)||Object.keys(doc?.availability?.overrides||{}).length);
}
function textError(error){
 if(!navigator.onLine)return "Você está offline. Os dados continuam neste dispositivo.";
 const msg=String(error?.message||error||"Falha desconhecida");
 if(/permission|42501|403/i.test(msg))return "Acesso negado pelo Supabase. Verifique o SQL e a sessão.";
 if(/function.*not found|PGRST202|404/i.test(msg))return "A função orbita_commit não foi encontrada. Execute o SQL da migração.";
 if(/dia finalizado|finalizados|23514|snapshot/i.test(msg))return "O banco protege dias encerrados. O documento enviado contém alterações incompatíveis com o histórico. Exporte um backup e utilize a cópia da nuvem.";
 return msg.length>210?msg.slice(0,210)+"…":msg;
}
function status(newMode,error=""){
 mode=newMode;lastError=error?textError(error):"";retryAfter=["error","offline"].includes(mode)?Date.now()+12000:0;
 const text={unconfigured:"Não configurado",loading:"Conectando",guest:"Uso local",pending:"Aguardando sincronização",offline:"Offline · dados locais",ready:"Sincronização ativa",syncing:"Enviando alterações",conflict:"Conflito de versões",error:"Atenção à sincronização",signedout:"Conecte sua conta"}[mode]||mode;
 const node=$("s5-status");if(node)node.textContent=text;
 const p=$("s5-error");if(p){p.textContent=lastError;p.hidden=!lastError;}
 const controls=$("s5-conflict-actions");if(controls)controls.hidden=mode!=="conflict";syncIndicator();
}
function notify(message){C.notify(message);}
function isConfigured(config){
 if(!config||typeof config!=="object")return false;
 try{const url=new URL(String(config.url));return url.protocol==="https:"&&/\.supabase\.co$/.test(url.hostname)&&/^sb_publishable_[A-Za-z0-9_-]+$|^eyJ[A-Za-z0-9_.-]+$/.test(String(config.key||""))&&!String(config.key).startsWith("sb_secret_");}catch{return false;}
}
function oauthCallback(){
 const params=new URLSearchParams(window.location.search);
 return {code:params.get("code"),error:params.get("error"),
  description:params.get("error_description"),errorCode:params.get("error_code")};
}
function clearOAuthCallback(){
 // O código PKCE só pode ser trocado uma vez. Limpar ANTES de qualquer
 // recarregamento ou importação evita reutilizá-lo e derrubar a sessão.
 const url=new URL(window.location.href);
 for(const key of ["code","state","error","error_code","error_description"])url.searchParams.delete(key);
 const clean=url.pathname+(url.search||"")+(url.hash||"");
 window.history.replaceState(window.history.state||null,"",clean);
}
function explainOAuthError(err){
 const message=String(err?.message||err||"Erro desconhecido");
 if(/verifier|flow state|invalid.flow|pkce|code.*not.found/i.test(message))
  return "Não foi possível recuperar a verificação de segurança do login Google. Abra o Órbita e conclua o login na mesma aba e navegador. Detalhe: "+message;
 return "O retorno do Google não concluiu a autenticação. Detalhe: "+message;
}
function refreshAccountView(){
 // A mudança de conexão não substitui o DOM da tela em uso. Importações
 // efetivas continuam renderizando os dados através de importState/integrate.
 if($("view")?.dataset?.route==="configuracoes"&&(!C.preferenceSection||C.preferenceSection==="data")&&!$("modal-host")?.innerHTML)C.render();
}
async function create(){
 if(window.OrbitaBootReady)await window.OrbitaBootReady;
 cfg=readConfig();
 if(!isConfigured(cfg)){authInitializing=false;status("unconfigured");return;}
 status("loading");
 try{
  const {createClient}=await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.87.3/+esm");
  // O código de retorno será trocado explicitamente, uma única vez.
  // Não competir com a troca automática do SDK.
  client=createClient(cfg.url,cfg.key,{auth:{flowType:"pkce",detectSessionInUrl:false,autoRefreshToken:true,persistSession:true}});
  client.auth.onAuthStateChange((event,session)=>{
   if(authInitializing)return; // INITIAL_SESSION e SIGNED_IN durante a troca do código
   queueMicrotask(()=>{onSession(session,event).catch(err=>status("error",err));});
  });
  const callback=oauthCallback();
  if(callback.error){
   oauthReturnError=explainOAuthError(callback.description||callback.errorCode||callback.error);
   clearOAuthCallback();
  }else if(callback.code){
   try{
    const {data,error}=await client.auth.exchangeCodeForSession(callback.code);
    if(error)throw error;
    authSnapshot=data?.session||null;
    if(!authSnapshot?.user)throw Error("O Google retornou, mas não foi recebida uma sessão válida.");
    clearOAuthCallback();
   }catch(err){
    oauthReturnError=explainOAuthError(err);
    clearOAuthCallback();
   }
  }
  const {data,error}=await client.auth.getSession();
  if(error)throw error;
  authInitializing=false;
  const session=authSnapshot||data?.session||null;
  if(session?.user){
   oauthReturnError=null;
   await onSession(session,"initial");
  }else{
   user=null;
   status(oauthReturnError?"error":"signedout",oauthReturnError||"");
  }
  initialized=true;
  startRemoteTimer();
 }catch(err){
  authInitializing=false;
  oauthReturnError=explainOAuthError(err);
  status(navigator.onLine?"error":"offline",oauthReturnError);
 }
 refreshAccountView();
}
function startRemoteTimer(){if(remoteTimer===null&&typeof setInterval==="function")remoteTimer=setInterval(()=>{checkRemoteUpdates().catch(err=>status("error",err));},2500);}
async function onSession(session,event){
 const next=session?.user||null;
 if(!next){
  user=null;cloudVersion=0;clearTimeout(saveTimer);
  if(remoteTimer!==null&&typeof clearInterval==="function")clearInterval(remoteTimer);remoteTimer=null;
  status(oauthReturnError?"error":isConfigured(readConfig())?"signedout":"guest",oauthReturnError||"");
  refreshAccountView();return;
 }
 if(user?.id===next.id)return;
 oauthReturnError=null;
 user=next;
 startRemoteTimer();status("loading");
 refreshAccountView();
 await initialReconcile();
 refreshAccountView();
}
async function fetchRemote(){
 if(!client||!user)throw Error("Conecte sua conta Google.");
 const {data,error}=await client.from("orbita_documents").select("version,content").eq("user_id",user.id).maybeSingle();
 if(error)throw error;
 return data?{version:Number(data.version),document:data.content}:{version:0,document:null};
}
function isValidDoc(doc){return doc&&typeof doc==="object"&&!Array.isArray(doc)&&doc.schema===VERSION&&Array.isArray(doc.goals)&&doc.firstAccess&&doc.settings;}
function mergeClosures(preferred,other){
 const merged=JSON.parse(JSON.stringify(preferred));
 const primary=merged.evolution?.closed||{},secondary=other?.evolution?.closed||{};
 merged.evolution=merged.evolution||{};
 merged.evolution.closed=merged.evolution.closed||{};
 for(const [date,snapshot] of Object.entries(secondary)){
  if(date in primary&&stringify(primary[date])!==stringify(snapshot))
   throw Error("O mesmo dia foi finalizado com registros diferentes nos dispositivos: "+date+". Exporte os dois backups para conferir.");
  if(!(date in primary))merged.evolution.closed[date]=snapshot;
 }
 const events=[...(merged.evolution.events||[]),...(other?.evolution?.events||[]).filter(x=>x.kind==="study_duration_correction")];if(events.length)merged.evolution.events=[...new Map(events.map(x=>[stringify(x),x])).values()].sort((a,b)=>String(a.at||"").localeCompare(String(b.at||"")));
 merged.planner=merged.planner||{version:2,entries:[],blocks:[],records:{},overrides:{},dayPauses:{},closedDays:[]};
 merged.planner.closedDays=Array.from(new Set([...(merged.planner.closedDays||[]),...(other?.planner?.closedDays||[]),...Object.keys(merged.evolution.closed)])).sort();
 if(other?.firstAccess&&(!merged.firstAccess||other.firstAccess<merged.firstAccess))merged.firstAccess=other.firstAccess;
 return merged;
}
function checkFrozenCompatibility(local,remote){
 for(const [left,right] of [[local?.planner?.erasedEntries||{},remote?.planner?.erasedEntries||{}],[local?.evolution?.weekRatings||{},remote?.evolution?.weekRatings||{}]])for(const [id,value] of Object.entries(right))if(!Object.hasOwn(left,id)||stringify(left[id])!==stringify(value))return false;
 const left=local?.evolution?.closed||{},right=remote?.evolution?.closed||{};
 for(const [date,record] of Object.entries(right)){
  if(!(date in left)||stringify(left[date])!==stringify(record))return false;
 }
 const erased=local?.planner?.erasedEntries||{};
 if((local?.planner?.entries||[]).some(x=>Object.hasOwn(erased,x.id)))return false;
 if(Object.values(left).some(s=>[...(s.activities||[]),...(s.taskContext||[])].some(x=>Object.hasOwn(erased,x.id)&&!x.removedEvidence)))return false;
 return true;
}
function normalizeImportedDoc(doc){
 // Documentos antigos podem não possuir todos os módulos.
 // Nunca preencher lacunas com dados da pessoa que usava este navegador antes.
 const source=JSON.parse(JSON.stringify(doc));
 source.availability||={weekly:[null,null,null,null,null,null,null],overrides:{}};
 source.reminders=Array.isArray(source.reminders)?source.reminders:[];
 source.reminderUi=source.reminderUi&&typeof source.reminderUi==="object"&&!Array.isArray(source.reminderUi)?source.reminderUi:{x:null,y:null,width:340,height:430,locked:false};
 source.planner||={version:2,blocks:[],entries:[],records:{},overrides:{},dayPauses:{},closedDays:[],events:[]};
 source.studies||={version:3,cycles:[],subjects:[],methods:[],sessions:[],events:[]};
 source.evolution||={version:4,closed:{},visitedDays:{},settings:{reminders:true,strictness:"firm"},milestones:[]};
 source.extension||={version:6,busyWeekly:[[],[],[],[],[],[],[]],busyDates:{}};
  source.timing||={records:{},active:null,settings:{}};
 return source;
}
function hydrateInPlace(target,source){
 // O restante do Órbita guarda referências para planner, studies e evolution.
 // Substituir C.state diretamente deixaria esses módulos apontando para dados antigos.
 if(Array.isArray(target)&&Array.isArray(source)){
  target.splice(0,target.length,...source.map(x=>JSON.parse(JSON.stringify(x))));
  return;
 }
 if(target&&source&&typeof target==="object"&&typeof source==="object"&&
   !Array.isArray(target)&&!Array.isArray(source)){
  for(const key of Object.keys(target))if(!Object.prototype.hasOwnProperty.call(source,key))delete target[key];
  for(const [key,value] of Object.entries(source)){
   const old=target[key];
   if(old&&value&&typeof old==="object"&&typeof value==="object"&&
      Array.isArray(old)===Array.isArray(value))hydrateInPlace(old,value);
   else target[key]=JSON.parse(JSON.stringify(value));
  }
 }
}
async function importState(doc,version=0,keepDevice=true){
 if(!isValidDoc(doc))throw Error("Documento de nuvem inválido. Nenhum dado foi substituído.");
 const local=currentDoc(),normalized=normalizeImportedDoc(keepDevice?preserveDevice(doc,local):doc);
 if(!keepDevice)normalized.date=C.today()>=normalized.firstAccess?C.today():normalized.firstAccess;
 // Storage writes localStorage synchronously; preserve module references and do not rehydrate after awaiting IndexedDB.
 const writing=Storage.replaceDocument(normalized);
 hydrateInPlace(C.state,normalized);window.OrbitaUndo?.invalidate();
 await writing;
 if($("storage-indicator"))$("storage-indicator").dataset.storageError="false";
 if(user)await setLastSync(doc,version);
 conflict=null;status(user?"ready":"signedout");C.render();
 if(user&&dirty())scheduleSync();
}
async function reconcileRemote(remote){
 if(remote.document&&!isValidDoc(remote.document)){status("error","O documento na nuvem tem estrutura inválida.");return;}
 const local=currentDoc(),meta=boundMeta(),stored=cloudMeta();
 // A different account's previously linked local document is never uploaded implicitly.
 const plan=stored.userId&&stored.userId!==user.id?"conflict":reconcilePlan(local,remote,meta);
 if(plan==="same"){
  if(mode!=="ready"||meta?.version!==remote.version||meta?.sharedHash!==sharedHash(remote.document)||!await Storage.getSync?.("base",user.id))await setLastSync(remote.document,remote.version);
  conflict=null;status("ready");return;
 }
 if(stored.userId&&stored.userId!==user.id){showConflict({remote,local,blocked:["Os dados locais estavam vinculados a outra conta. Exporte o backup; não será feita integração entre contas."],conflicts:[]});return;}
 if(!remote.document){
  if(plan==="push"){const account=user.id;await recovery(local,remote);if(user?.id!==account)return;if(sharedHash(currentDoc())!==sharedHash(local)){status("pending");return;}cloudVersion=remote.version;status("ready");await push(local);return;}
  showConflict({remote,local,blocked:["A cópia esperada da nuvem não foi encontrada. Os dados locais foram preservados."],conflicts:[]});return;
 }
 if(plan==="push"&&checkFrozenCompatibility(local,remote.document)){if(mode==="loading"){const account=user.id;await recovery(local,remote);if(user?.id!==account)return;if(sharedHash(currentDoc())!==sharedHash(local)){status("pending");return;}}cloudVersion=remote.version;status("ready");await push(local);return;}
 const account=user.id,base=await lastBase(meta,local,remote.document);
 // Without a baseline, do not infer deletion; compare records present in both copies.
 const merged=plan==="pull"&&(!meaningful(local)||base&&matchesBase(local,meta))&&checkFrozenCompatibility(remote.document,local)?{document:preserveDevice(remote.document,local),conflicts:[],blocked:[]}:mergeDocuments(local,remote.document,base);
 if(user?.id!==account)return;if(sharedHash(currentDoc())!==sharedHash(local)){status("pending");return;}
 await recovery(local,remote);
 if(user?.id!==account||sharedHash(currentDoc())!==sharedHash(local)){status("pending");return;}
 if(merged.blocked.length||merged.conflicts.length){showConflict({remote,local,base,...merged});return;}
 await integrate(merged.document,remote,local);
}
async function integrate(doc,remote,local){
 const account=user.id;
 if(!checkFrozenCompatibility(doc,local)||!checkFrozenCompatibility(doc,remote.document||{}))throw Error("Histórico finalizado protegido.");
 if(sharedHash(currentDoc())!==sharedHash(local)){status("pending");return;}
 if(sharedHash(doc)===sharedHash(remote.document)){await importState(doc,remote.version);return;}
 // Persist the integrated document before the network write, so edits made during RPC remain local.
 const normalized=normalizeImportedDoc(preserveDevice(doc,currentDoc()));
 const writing=Storage.replaceDocument(normalized);hydrateInPlace(C.state,normalized);window.OrbitaUndo?.invalidate();await writing;
 if(user?.id!==account)return;
 cloudVersion=remote.version;conflict=null;status("ready");C.render();
 await push(currentDoc());
}
function showConflict(data){
 conflict=data;mergeUi=null;status("conflict");
 if($("view")?.dataset?.route==="configuracoes"&&!$("modal-host")?.innerHTML)C.render();
 else notify("Há registros a conferir na sincronização. Toque no indicador de conexão.");
}

async function initialReconcile(){
 if(remoteCheckBusy||busy||!user||!client)return;
 remoteCheckBusy=true;const account=user.id;
 try{const remote=await fetchRemote();if(user?.id===account)await reconcileRemote(remote);}
 catch(err){if(user?.id===account)status(navigator.onLine?"error":"offline",err);}
 finally{remoteCheckBusy=false;}
}
function scheduleSync(){
 syncIndicator();
 if(mode!=="ready"||!client||!user||!dirty())return;
 clearTimeout(saveTimer);
 saveTimer=setTimeout(()=>checkRemoteUpdates(true).catch(err=>status(navigator.onLine?"error":"offline",err)),250);
}
Storage.onUserSave=()=>scheduleSync();
async function push(doc){
 if(busy||!user||!client||mode==="conflict")return;
 busy=true;const account=user.id;status("syncing");
 try{
  const {data,error}=await client.rpc("orbita_commit",{p_expected_version:cloudVersion,p_document:doc});
  if(user?.id!==account)return;
  if(error)throw error;
  if(data?.status==="conflict"){
   // A later reconciliation reads the latest revision; never overwrite blindly.
   status("pending");return;
  }
  if(data?.status!=="ok")throw Error("Resposta desconhecida de sincronização.");
  await setLastSync(doc,Number(data.version));status("ready");
 }catch(err){if(user?.id===account)status(navigator.onLine?"error":"offline",err);}
 finally{busy=false;if(user?.id===account&&mode==="ready"&&dirty())scheduleSync();}
}
async function checkRemoteUpdates(force=false){
 if(remoteCheckBusy||busy||!user||!client||mode==="conflict"||mode==="loading"||document.hidden)return;
 if(!navigator.onLine){if(mode!=="offline")status("offline");return;}
 if(!force&&Date.now()<retryAfter)return;
 await initialReconcile();
}
async function syncNow(){
 if(!user)return notify("Entre com Google antes de sincronizar.");
 if(mode==="conflict")return notify("Resolva o conflito antes de sincronizar.");
 if(busy||remoteCheckBusy)return;
 await checkRemoteUpdates(true);
 notify(mode==="ready"&&!dirty()?"Sincronização concluída.":"Verifique o status da conexão.");
}
async function signIn(){
 if(!client)return notify("A conexão com o Supabase ainda está carregando. Aguarde um instante.");
 try{
  const local=currentDoc();
  if(meaningful(local)){
   if(!window.confirm("Entrar com Google? O Órbita fará uma cópia local e integrará registros não conflitantes. Se houver diferenças no mesmo registro, você decidirá o que manter."))return;
   if(!await Storage.putSync?.("prelogin","local",{at:new Date().toISOString(),local}))throw Error("Não foi possível guardar a cópia anterior ao login. Exporte seus dados e verifique o armazenamento antes de continuar.");
  }
  const redirectTo=window.location.origin+window.location.pathname;
  // URL exata autorizada no Supabase; descarta fragmentos e query antigas.
  const {error}=await client.auth.signInWithOAuth({provider:"google",options:{redirectTo}});
  if(error)throw error;
 }catch(err){status("error",err);}
}
async function signOut(){
 if(!client)return;
 if(busy||remoteCheckBusy||mode==="syncing"||mode==="loading")return notify("Aguarde o término da sincronização.");
 if(["conflict","error","offline","pending"].includes(mode)){
  if(!window.confirm("A sincronização não está confirmada. Exporte um backup antes de continuar. Sair mesmo assim apagará os dados locais deste dispositivo."))return;
  exportBackup();
 }
 if(user&&mode==="ready"){
  clearTimeout(saveTimer);
  if(dirty())await syncNow();
  if(mode!=="ready"||dirty())return notify("Não foi possível confirmar a sincronização. Exporte um backup antes de sair.");
 }
 if(!window.confirm("Sair da conta e limpar os dados deste navegador? Os dados sincronizados continuarão na nuvem."))return;
 // Evita que dados de uma conta apareçam para o próximo visitante do dispositivo.
 await Storage.persistNow();
 const {error}=await client.auth.signOut();
 if(error){status("error",error);return;}
 await Storage.clearSync?.(cloudMeta().userId);
 await Storage.clearDocument();
 localStorage.removeItem(META);
 window.location.reload();
}
function exportBackup(){downloadBackup(currentDoc(),"orbita-backup-"+C.today()+".json");}
function downloadBackup(doc,filename){
 const backup={format:"orbita-backup",version:1,exportedAt:new Date().toISOString(),content:doc};
 const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});
 const href=URL.createObjectURL(blob);
 const link=document.createElement("a");link.href=href;link.download=filename;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),4000);
 notify("Backup preparado. Guarde o arquivo com segurança.");
}
async function receiveBackup(file){
 if(!file)return;
 if(file.size>6000000)throw Error("O backup excede o limite de 6 MB.");
 const input=JSON.parse(await file.text());
 if(input.format!=="orbita-backup"||input.version!==1||!isValidDoc(input.content))throw Error("Este arquivo não é um backup Órbita compatível.");
 const local=currentDoc(),incoming=input.content;
 // Nenhum backup antigo pode apagar ou modificar dias já encerrados no dispositivo.
 if(!checkFrozenCompatibility(incoming,local))throw Error("O backup removeria ou alteraria dias finalizados. Importe uma cópia que preserve esse histórico.");
 const summary="Backup de "+(input.exportedAt?new Date(input.exportedAt).toLocaleString("pt-BR"):"data desconhecida")+"\nObjetivos: "+incoming.goals.length+" · Ciclos: "+(incoming.studies?.cycles?.length||0)+" · Sessões: "+(incoming.studies?.sessions?.length||0)+"\n\nSubstituir os dados? Exporte uma cópia atual antes de continuar.";
 if(!window.confirm(summary))return;
 if(user&&mode==="ready"&&!remoteCheckBusy&&!busy){
  // A gravação remota é verificada pelo CAS e pela proteção do banco.
  const existing=await fetchRemote();
  if(existing.version!==cloudVersion)throw Error("A nuvem mudou. Sincronize antes de importar; o backup original permanece intacto.");
  await recovery(local,existing);if(sharedHash(currentDoc())!==sharedHash(local))throw Error("Os dados locais mudaram durante a operação. Tente novamente.");
  const {data,error}=await client.rpc("orbita_commit",{p_expected_version:cloudVersion,p_document:incoming});
  if(error)throw error;
  if(data?.status!=="ok"){status("pending");throw Error("A nuvem mudou durante a importação. O backup original foi preservado.");}
  await setLastSync(incoming,Number(data.version));
 }else if(user){
  throw Error("Para importar conectado, restabeleça a sincronização ou saia após exportar um backup.");
 }
 await importState(incoming,user?cloudVersion:0,false);
}
// User-facing labels and values are deliberately allowlisted. Never show raw paths or internal IDs.
const displayFields={folderId:"Pasta",orgOrder:"Ordem",score:"Nota pessoal",comment:"Comentário",note:"Nota do dia",title:"Título",name:"Nome",description:"Descrição",text:"Texto",observation:"Observação",notes:"Notas",topic:"Assunto",discipline:"Disciplina",purpose:"Objetivo da sessão",defaultMin:"Duração padrão",plannedMin:"Tempo previsto",estimatedMin:"Tempo previsto",durationMin:"Duração",actualMin:"Tempo registrado",minutes:"Minutos",studyMs:"Tempo de estudo",pauseMs:"Tempo de pausa",targetSessions:"Sessões previstas",stepNo:"Etapa atual",currentSubjectId:"Matéria atual",subjectId:"Matéria",cycleId:"Ciclo",methodId:"Método",goalId:"Objetivo",blockId:"Bloco",focusId:"Foco",date:"Data",dueDate:"Prazo",returnDate:"Retorno",start:"Início",end:"Fim",startTime:"Horário",status:"Situação",priority:"Prioridade",type:"Tipo",kind:"Modalidade",archived:"Arquivado",archivedAt:"Arquivamento",paused:"Pausado",removed:"Exclusão",pinned:"Fixado",recurrence:"Repetição",reason:"Motivo",planOrder:"Ordem",color:"Cor",icon:"Ícone",link:"Vínculo",images:"Imagens da observação",titleImages:"Imagens do título",target:"Meta",weekStart:"Início da semana",weekEnd:"Fim da semana",profile:"Perfil",strictness:"Perfil do Orientador",mentorEnabled:"Orientador",mentorNotices:"Avisos do Orientador",mentorInterval:"Intervalo dos avisos",reminders:"Lembretes de revisão",mode:"Modo",hours:"Horas disponíveis",slots:"Horários disponíveis",volume:"Volume",pauseMinutes:"Duração da pausa",goalMin:"Meta de estudo",blockMin:"Duração do bloco",restMin:"Duração do descanso"};
const friendlyValues={high:"Alta",medium:"Média",low:"Baixa",done:"Concluída",pending:"Pendente",progress:"Em andamento",notdone:"Não realizada",moved:"Remanejada",focus:"Foco",task:"Tarefa",habit:"Rotina",none:"Sem repetição",daily:"Diária",weekly:"Semanal",monthly:"Mensal",cycle:"Ciclo",reinforcement:"Reforço",rotation:"Rotação",firm:"Chefe exigente",balanced:"Equilibrado",gentle:"Compreensivo",strict:"Chefe implacável",rest:"Descanso",slots:"Horários definidos",broad:"Dia livre",continuous:"Contínuo",pomodoro:"Pomodoro"};
const referenceLists={folderId:"studies.folders",currentSubjectId:"studies.subjects",subjectId:"studies.subjects",cycleId:"studies.cycles",methodId:"studies.methods",goalId:"goals",primaryGoalId:"goals",blockId:"planner.blocks",focusId:"planner.entries",sessionId:"studies.sessions"};
function lookupName(id,key,doc){
 const list=referenceLists[key]?.split(".").reduce((v,k)=>v?.[k],doc);
 const item=Array.isArray(list)?list.find(x=>x.id===id):null;
 return item?.title||item?.name||item?.discipline||item?.topic||"Registro vinculado";
}
const uuidLike=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function friendlyDate(v){return /^\d{4}-\d{2}-\d{2}$/.test(v)?v.split("-").reverse().join("/"):v;}
function displayValue(value,key,doc){
 if(value===MISSING||value===null||value==="")return "—";
 if(referenceLists[key])return lookupName(value,key,doc);
 if(typeof value==="boolean")return value?"Sim":"Não";
 if(key==="images"||key==="titleImages")return Array.isArray(value)?value.length+" imagem(ns)":"Sem imagens";
 if(["studyMs","pauseMs"].includes(key)&&typeof value==="number")return Math.round(value/60000)+" min";
 if(/Min$/.test(key)&&typeof value==="number")return value+" min";
 if(key==="target"&&typeof value==="number")return value+"%";
 if(key==="recurrence"&&object(value))return friendlyValues[value.kind]||"Personalizada";
 if(key==="slots"&&Array.isArray(value))return value.map(x=>[x.start,x.end].filter(Boolean).join("–")).join(", ")||"Sem horários";
 if(typeof value==="number")return String(value);
 if(typeof value==="string"){
  if(uuidLike.test(value))return "Registro vinculado";
  if(/^\d{4}-\d{2}-\d{2}/.test(value))return friendlyDate(value.slice(0,10))+(value.includes("T")?" "+new Date(value).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):"");
  return ["priority","status","type","kind","profile","strictness","mode"].includes(key)?friendlyValues[value]||"Personalizado":value;
 }
 return "Configuração diferente";
}
function conflictView(item,data){
 let path=[];try{path=JSON.parse(item.id);}catch{}
 const l=item.local,r=item.remote,ld=data.local,rd=data.remote?.document;
 const root=path.slice(0,2).join("."),last=path.at(-1);
 const record=object(l)?l:object(r)?r:null;
 const kind=root==="planner.entries"?friendlyValues[record?.type]||"Atividade":recordNames[root]||recordNames[path[0]]||recordNames[path.slice(0,-1).join(".")];
 let title=kind||"Preferência",detail="";
 if(root==="evolution.mentor"&&path.includes("goal"))title="Meta semanal";
 else if(root==="evolution.settings")title="Preferências do Orientador";
 else if(path[0]==="timing")title=kind||"Cronômetro";
 else if(path[0]==="availability")title="Disponibilidade";
 else if(root==="extension.busyWeekly"||root==="extension.busyDates"||root==="extension.busyRules")title="Compromisso";
 else if(path[0]==="settings")title="Preferência";
 if(root==="planner.records"||root==="planner.overrides"){
  const [id,date]=String(last||"").split("@");
  const entry=[...(ld?.planner?.entries||[]),...(rd?.planner?.entries||[])].find(x=>x.id===id);
  if(entry?.title)detail=entry.title;
  if(date&&/^\d{4}-\d{2}-\d{2}$/.test(date))detail+=(detail?" · ":"")+friendlyDate(date);
 }else if(root==="studies.cycles"&&last==="$organization"){detail=[...(ld?.studies?.cycles||[]),...(rd?.studies?.cycles||[])].find(c=>c.id===path[2])?.title||"";title+=" · Organização";}
 else if(record?.title||record?.name||record?.discipline||record?.topic)detail=record.title||record.name||record.discipline||record.topic;
 else if(record?.date&&/^\d{4}-\d{2}-\d{2}$/.test(record.date))detail=friendlyDate(record.date);
 else if(typeof last==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(last))detail=friendlyDate(last);
 if(last==="$order")return {title:title+" · Ordem",hint:"Ordem dos registros alterada",rows:[{label:"",local:"Ordem deste dispositivo",remote:"Ordem da nuvem"}]};
 if(l===MISSING||r===MISSING)return {title:title+(detail?" · "+detail:""),hint:"Registro presente em apenas uma versão",rows:[{label:"",local:l===MISSING?"Remover registro":"Manter registro",remote:r===MISSING?"Remover registro":"Manter registro"}]};
 const rows=[];
 if(object(l)&&object(r)){
  for(const [key,label] of Object.entries(displayFields)){
   const a=own(l,key),b=own(r,key);if(eq(a,b))continue;
   const local=displayValue(a,key,ld),remote=displayValue(b,key,rd);
   rows.push({label,local,remote});
  }
  const extra=Object.keys({...l,...r}).some(k=>!Object.hasOwn(displayFields,k)&&!["id","createdAt","updatedAt","lastLinkLabel"].includes(k)&&!eq(own(l,k),own(r,k)));
  if(extra&&rows.length)rows.push({label:"Outras alterações",local:"Versão deste dispositivo",remote:"Versão da nuvem"});
 }else{
  const label=displayFields[last]||(last==="primaryGoalId"?"Objetivo principal":"");
  if(label)rows.push({label,local:displayValue(l,last,ld),remote:displayValue(r,last,rd)});
 }
 if(!rows.length)rows.push({label:"",local:"Versão deste dispositivo",remote:"Versão da nuvem"});
 const hint=rows.length===1&&rows[0].label?rows[0].label+" alterado(a)":rows.length>1?"Informações alteradas":"Registro alterado";
 return {title:title+(detail?" · "+detail:""),hint,rows};
}
let mergeUi=null;
function uiFor(data){
 if(!mergeUi||mergeUi.data!==data)mergeUi={data,choices:data.conflicts.map(()=>"remote"),selected:new Set(),anchor:null};
 return mergeUi;
}
function selectMerge(ui,i,shift=false,ctrl=false){
 if(shift&&ui.anchor!==null){if(!ctrl)ui.selected.clear();for(let n=Math.min(i,ui.anchor);n<=Math.max(i,ui.anchor);n++)ui.selected.add(n);}
 else{if(!ctrl)ui.selected.clear();if(ctrl&&ui.selected.has(i))ui.selected.delete(i);else ui.selected.add(i);ui.anchor=i;}
}
function applyMergeSide(ui,side){const indices=ui.selected.size?[...ui.selected]:ui.choices.map((_,i)=>i);for(const i of indices)ui.choices[i]=side;}
function refreshMergeUi(){
 const form=$("s5-merge-form");if(!form||!conflict?.conflicts?.length||!form.querySelectorAll)return;
 const ui=uiFor(conflict);
 for(const el of form.querySelectorAll("[data-merge-row]")){
  const i=Number(el.dataset.mergeRow);el.classList.toggle("is-selected",ui.selected.has(i));
  el.querySelector("[data-merge-select]")?.setAttribute("aria-pressed",String(ui.selected.has(i)));
  for(const radio of el.querySelectorAll("input[type=radio]"))radio.checked=radio.value===ui.choices[i];
 }
 const count=$("s5-merge-count");if(count)count.textContent=ui.choices.filter(x=>x==="remote").length+" nuvem · "+ui.choices.filter(x=>x==="local").length+" dispositivo";
 const batch=$("s5-merge-batch");if(batch)batch.textContent=ui.selected.size?ui.selected.size+" selecionado(s)":"Todos os conflitos";
 const remote=$("s5-batch-remote"),local=$("s5-batch-local"),select=$("s5-select-all");
 if(remote)remote.textContent=ui.selected.size?"Selecionados: nuvem":"Tudo da nuvem";
 if(local)local.textContent=ui.selected.size?"Selecionados: dispositivo":"Tudo do dispositivo";
 if(select)select.textContent=ui.selected.size?"Limpar seleção":"Selecionar todos";
}
function conflictPanel(){
 const data=conflict;if(!data)return '<p class="note">Confira a conexão e tente novamente.</p>';
 if(data.blocked?.length)return '<strong>Integração protegida</strong>'+data.blocked.map(x=>'<p class="note">'+E(x)+'</p>').join("")+'<p class="note">Nenhum registro foi substituído. Exporte as duas cópias para análise.</p><button class="btn small" data-s5="reviewAgain">Verificar novamente</button>';
 const items=data.conflicts||[];
 if(!items.length)return '<p class="note">Os dados foram preservados. Verifique novamente antes de integrar.</p><button class="btn small" data-s5="reviewAgain">Verificar novamente</button>';
 const ui=uiFor(data);
 return '<div class="s5-merge-heading"><strong>Resolver divergências</strong><span>'+items.length+' registros</span></div><form id="s5-merge-form"><div class="s5-merge-toolbar"><div class="s5-merge-actions"><button type="button" class="btn small" id="s5-batch-remote" data-merge-batch="remote">Tudo da nuvem</button><button type="button" class="btn small" id="s5-batch-local" data-merge-batch="local">Tudo do dispositivo</button><button type="button" class="btn small ghost" id="s5-select-all" data-merge-select-all>Selecionar todos</button></div><span class="note" id="s5-merge-batch">Todos os conflitos</span></div><div class="s5-merge-scroll" tabindex="0" aria-label="Registros em conflito">'+items.map((item,i)=>{
  const v=conflictView(item,data);
  return '<fieldset class="s5-merge-record'+(ui.selected.has(i)?' is-selected':'')+'" data-merge-row="'+i+'"><legend><button type="button" class="s5-merge-select" data-merge-select="'+i+'" aria-pressed="'+ui.selected.has(i)+'" title="Selecionar registro · Ctrl: alternar · Shift: intervalo"><span class="s5-select-mark" aria-hidden="true"></span>'+E(v.title)+'</button></legend><p class="s5-merge-hint">'+E(v.hint)+'</p><div class="s5-merge-options">'+["remote","local"].map(side=>'<label class="s5-merge-option"><input required type="radio" name="merge-'+i+'" value="'+side+'" '+(ui.choices[i]===side?'checked':'')+'><span class="s5-merge-card"><span class="s5-merge-side">'+(side==="remote"?"Nuvem":"Dispositivo")+'<span class="s5-radio-mark" aria-hidden="true"></span></span>'+v.rows.map(row=>'<span class="s5-merge-value">'+(row.label?'<small>'+E(row.label)+'</small>':'')+'<b>'+E(row[side])+'</b></span>').join("")+'</span></label>').join("")+'</div></fieldset>';
 }).join("")+'</div><div class="s5-merge-footer"><span class="note" id="s5-merge-count">'+ui.choices.filter(x=>x==="remote").length+' nuvem · '+ui.choices.filter(x=>x==="local").length+' dispositivo</span><button class="btn primary" type="submit">Integrar registros</button></div><p class="note">Os demais registros serão preservados.</p></form>';
}
document.addEventListener("click",event=>{
 const form=event.target.closest?.("#s5-merge-form");if(!form||!conflict?.conflicts?.length)return;
 const ui=uiFor(conflict),batch=event.target.closest?.("[data-merge-batch]"),all=event.target.closest?.("[data-merge-select-all]"),select=event.target.closest?.("[data-merge-select]"),row=event.target.closest?.("[data-merge-row]");
 if(batch){event.preventDefault();applyMergeSide(ui,batch.dataset.mergeBatch);}
 else if(all){event.preventDefault();if(ui.selected.size){ui.selected.clear();ui.anchor=null;}else ui.choices.forEach((_,i)=>ui.selected.add(i));}
 else if(select||row&&(event.ctrlKey||event.metaKey||event.shiftKey)){event.preventDefault();selectMerge(ui,Number(row?.dataset.mergeRow??select.dataset.mergeSelect),event.shiftKey,event.ctrlKey||event.metaKey||!!select&&!event.shiftKey);}
 else return;
 refreshMergeUi();
});
document.addEventListener("change",event=>{
 const radio=event.target;if(!radio?.closest?.("#s5-merge-form")||!/^merge-\d+$/.test(radio.name)||!conflict?.conflicts?.length)return;
 const ui=uiFor(conflict);ui.choices[Number(radio.name.slice(6))]=radio.value;refreshMergeUi();
});
document.addEventListener("keydown",event=>{
 if(!event.target?.closest?.("#s5-merge-form")||!conflict?.conflicts?.length)return;
 const ui=uiFor(conflict);
 if((event.ctrlKey||event.metaKey)&&!event.altKey&&event.key.toLowerCase()==="a"){event.preventDefault();ui.choices.forEach((_,i)=>ui.selected.add(i));refreshMergeUi();}
 else if(event.key==="Escape"&&ui.selected.size){event.preventDefault();ui.selected.clear();ui.anchor=null;refreshMergeUi();}
});
async function resolveRecords(form){
 if(!conflict||busy||remoteCheckBusy||conflict.blocked?.length)return;
 const selected=conflict,choices={};
 for(let i=0;i<selected.conflicts.length;i++){const v=form.get("merge-"+i);if(!["local","remote"].includes(v))return notify("Escolha uma versão para cada divergência.");choices[selected.conflicts[i].id]=v;}
 remoteCheckBusy=true;const account=user.id;
 try{
  const remote=await fetchRemote(),local=currentDoc();
  if(user?.id!==account)return;
  if(remote.version!==selected.remote.version||sharedHash(local)!==sharedHash(selected.local)){status("pending");await reconcileRemote(remote);return;}
  const merged=mergeDocuments(local,remote.document,selected.base,choices);
  if(merged.blocked.length||merged.conflicts.length){showConflict({remote,local,base:selected.base,...merged});return;}
  await recovery(local,remote);
  if(user?.id!==account||sharedHash(currentDoc())!==sharedHash(local)){status("pending");return;}
  await integrate(merged.document,remote,local);
 }finally{remoteCheckBusy=false;}
}
async function reviewAgain(){if(busy||remoteCheckBusy||!user)return;status("pending");await initialReconcile();}
async function exportRecovery(side){
 const saved=user?await Storage.getSync?.("recovery",user.id):await Storage.getSync?.("prelogin","local");
 const doc=side==="remote"?(saved?.remote||conflict?.remote?.document):(saved?.local||conflict?.local||(await Storage.getSync?.("prelogin","local"))?.local);
 if(!doc)return notify("Nenhuma cópia disponível.");
 downloadBackup(doc,"orbita-recuperacao-"+side+"-"+C.today()+".json");
}
function accountPhoto(){
 const raw=user?.user_metadata?.avatar_url||user?.user_metadata?.picture||"";
 try{const u=new URL(raw);return u.protocol==="https:"&&/(^|\.)googleusercontent\.com$/.test(u.hostname)?u.href:"";}catch{return "";}
}
function settingsPanel(){
 const label=user?.user_metadata?.full_name||user?.user_metadata?.name||user?.email||"";
 const photo=accountPhoto(),localSize=((typeof TextEncoder==="function"?new TextEncoder().encode(JSON.stringify(currentDoc())).length:JSON.stringify(currentDoc()).length)/1024).toFixed(1);
 const action=(label,id)=>'<button type="button" class="pref-link" data-s5="'+A(id)+'"><span>'+E(label)+'</span><span aria-hidden="true">›</span></button>';
 return '<section class="card s5-panel pref-card"><div class="card-head"><h2>Minha conta</h2><span class="status" id="s5-status">'+E({ready:dirty()?"Pendente":"Sincronizado",syncing:"Sincronizando",conflict:"Conflito",loading:"Conectando",offline:"Offline",error:"Atenção",signedout:"Desconectado",guest:"Desconectado",unconfigured:"Desconectado"}[mode]||"Desconectado")+'</span></div>'+
 '<div class="pref-account">'+(user&&photo?'<img class="pref-avatar s4-frame-'+A(window.OrbitaStage4?.inspect?.frameChoice?.()||"none")+'" src="'+A(photo)+'" alt="" referrerpolicy="no-referrer">':'<div class="pref-avatar pref-avatar-placeholder s4-frame-'+A(window.OrbitaStage4?.inspect?.frameChoice?.()||"none")+'" aria-hidden="true">◎</div>')+
 '<div class="pref-account-copy"><strong>'+E(user?label:"Você não está conectado")+'</strong><small>'+E(user?(user.email||"Conta Google"):"Dados somente neste navegador")+'</small></div>'+
 (user?'<button type="button" class="btn ghost" data-s5="logout">Sair da conta</button>':client?'<button type="button" class="btn primary" data-s5="login">Continuar com Google</button>':'<button type="button" class="btn ghost" disabled>Google indisponível</button>')+'</div>'+
 (window.OrbitaStage4?.inspect?.frameOptions?.()||"")+
 (!user?'<p class="note">Proteja seu histórico: limpar o navegador ou trocar de aparelho pode fazer você perder registros locais.</p><details class="pref-details"><summary>Saiba mais</summary><div class="pref-detail-body"><p>Sem login, não há sincronização entre navegadores. Você pode entrar com Google ou guardar um backup manual.</p></div></details>':"")+
 '<div class="setting-row"><div><strong>Sincronização</strong><small id="s5-last-sync"></small></div>'+(user?'<button class="btn small ghost" data-s5="sync">Sincronizar</button>':"")+'</div>'+
 '<p class="note s5-auth-error" id="s5-error" role="alert" '+(!lastError?'hidden':'')+'>'+E(lastError)+'</p>'+
 '<div class="s5-conflict" id="s5-conflict-actions" '+(mode!=="conflict"?"hidden":"")+'>'+conflictPanel()+'</div></section>'+
 '<section class="card pref-card"><div class="card-head"><h2>Backups</h2></div>'+action("Exportar backup","export")+action("Importar backup","import")+
 '<input id="s5-import-file" type="file" accept=".json,application/json" hidden><details class="pref-details"><summary>Cópias de recuperação</summary><div class="pref-detail-body">'+action("Cópia anterior local","backupLocal")+action("Cópia anterior da nuvem","backupRemote")+'</div></details></section>'+
 '<section class="card pref-card"><div class="card-head"><h2>Armazenamento</h2><small class="note">'+E(localSize)+' KB em registros</small></div><details class="pref-details"><summary>Detalhes</summary><div class="pref-detail-body"><p class="note">Os dados são salvos neste navegador. Mantenha uma cópia de segurança.</p><details class="pref-details"><summary>Opções avançadas</summary><div class="pref-detail-body">'+action("Redefinição de dados","resetOptions")+'</div></details></div></details></section>';
}
function resetOptions(){
 C.openModal("Redefinição de dados",'<p class="note">Gerencie os registros deste navegador. A exclusão da nuvem não está disponível nesta versão.</p><div class="section-stack"><button class="btn ghost" data-s5="export">Exportar backup</button><button class="btn ghost" data-s5="resetLocal">Excluir registros locais</button></div>');
}
// Trechos breves dos cadernos ENEM 2026, música Maria, Maria — Milton Nascimento e Fernando Brant.
const resetPhrases=["É preciso ter sonho sempre.","Uma força que nos alerta."];
let lastResetPhrase="";
let resetPhrase="";
function resetLocal(){
 if(user||authInitializing||["loading","syncing","conflict","offline","error","pending"].includes(mode)||C.state.timing?.active)return notify("Saia da conta com segurança e encerre o cronômetro antes de redefinir.");
 const choices=resetPhrases.filter(x=>x!==lastResetPhrase);
 resetPhrase=choices[Math.floor(Math.random()*choices.length)];lastResetPhrase=resetPhrase;
 C.openModal("Excluir registros locais",'<form id="s5-reset-form" class="section-stack"><p>Seus registros locais serão apagados. Guarde um backup antes de continuar.</p><button type="button" class="btn ghost" data-s5="export">Exportar backup</button><div class="pref-enem"><small>Transcreva a frase abaixo</small><p class="pref-confirm-phrase">'+E(resetPhrase)+'</p><small>ENEM 2026 · Maria, Maria</small></div><div class="field"><label for="s5-reset-phrase">Transcreva a frase</label><input id="s5-reset-phrase" autocomplete="off" required></div><div class="modal-footer"><button type="button" class="btn ghost" data-action="closeModal">Cancelar</button><button type="submit" class="btn danger" id="s5-reset-confirm" disabled>Excluir registros</button></div></form>');
}
document.addEventListener("input",e=>{if(e.target?.id==="s5-reset-phrase"){const b=$("s5-reset-confirm");if(b)b.disabled=e.target.value.trim()!==resetPhrase;}});
document.addEventListener("submit",e=>{
 if(e.target?.getAttribute?.("id")!=="s5-reset-form")return;e.preventDefault();
 if(!resetPhrase||$("s5-reset-phrase")?.value.trim()!==resetPhrase||user||authInitializing||busy||remoteCheckBusy||C.state.timing?.active)return notify("Não foi possível confirmar a exclusão.");
 const b=$("s5-reset-confirm");if(b)b.disabled=true;
 (async()=>{try{await Storage.ready;if(Storage.supportsIndexedDB&&!await Storage.clearSync("local"))throw Error("Não foi possível limpar a recuperação local.");if(await Storage.clearDocument()===false)throw Error("Não foi possível limpar os registros.");localStorage.removeItem(META);resetPhrase="";window.location.reload();}catch(err){notify(err.message);if(b)b.disabled=false;}})();
});
function decorate(route,base){
 if(route==="configuracoes"&&(!C.preferenceSection||C.preferenceSection==="data"))return base+settingsPanel();
 return base;
}
function setStatusDetails(open,returnFocus=false){
 const panel=$("s5-status-details"),button=$("storage-indicator");if(!panel||!button)return;
 panel.hidden=!open;button.setAttribute?.("aria-expanded",String(open));
 if(returnFocus)button.focus?.();
}
async function handleAction(type){
 switch(type){
 case "resetOptions":resetOptions();break;
 case "resetLocal":resetLocal();break;
 case "login":await signIn();break;
 case "logout":await signOut();break;
 case "sync":await syncNow();break;
 case "export":exportBackup();break;
 case "import":$("s5-import-file")?.click();break;
 case "reviewAgain":await reviewAgain();break;
 case "backupLocal":await exportRecovery("local");break;
 case "backupRemote":await exportRecovery("remote");break;
 case "toggleDetails":setStatusDetails(!!$("s5-status-details")?.hidden);break;
 case "openSettings":setStatusDetails(false);if(C.openPreferences)C.openPreferences("data");else C.go("configuracoes");$("s5-status")?.closest?.(".s5-panel")?.scrollIntoView?.({block:"start"});break;
 }
}
document.addEventListener("click",event=>{
 if(!event.target.closest?.("#s5-indicator-wrap"))setStatusDetails(false);
 const target=event.target.closest("[data-s5]");if(!target)return;
 event.preventDefault();handleAction(target.dataset.s5).catch(err=>status("error",err));
});
document.addEventListener("keydown",event=>{
 if(!event.defaultPrevented&&event.key==="Escape"&&$("s5-status-details")?.hidden===false){event.preventDefault();setStatusDetails(false,true);}
});
window.addEventListener("hashchange",()=>setStatusDetails(false));
document.addEventListener("submit",event=>{if(event.target?.id!=="s5-merge-form")return;event.preventDefault();resolveRecords(new FormData(event.target)).catch(err=>{status("conflict",err);notify(textError(err));});});
document.addEventListener("change",event=>{
 if(event.target?.id!=="s5-import-file")return;
 receiveBackup(event.target.files?.[0]).catch(err=>{status(mode==="conflict"?"conflict":"error",err);notify(textError(err));});
});
window.addEventListener("online",()=>{syncIndicator();if(user&&mode!=="conflict"){clearTimeout(networkTimer);networkTimer=setTimeout(()=>checkRemoteUpdates(true).catch(err=>status("error",err)),600);}});
window.addEventListener("offline",()=>{if(user&&mode!=="conflict")status("offline");else syncIndicator();});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkRemoteUpdates(true).catch(err=>status("error",err));});
window.addEventListener("focus",()=>{checkRemoteUpdates(true).catch(err=>status("error",err));});
window.OrbitaStage5={dismissOverlay(){if($("s5-status-details")?.hidden===false){setStatusDetails(false,true);return true;}if($("s5-merge-form")&&mergeUi?.selected.size){mergeUi.selected.clear();mergeUi.anchor=null;refreshMergeUi();return true;}return false;},decorate,afterRender(){syncIndicator();refreshMergeUi();},inspect:{setStatusDetails,conflictView,selectMerge,applyMergeSide,mergeDocuments,sharedHash,preserveDevice,reconcilePlan,syncPresentation,oauthCallback,clearOAuthCallback,explainOAuthError,checksum,isConfigured,meaningful,checkFrozenCompatibility,get mode(){return mode},get version(){return cloudVersion},get user(){return user},get client(){return client},mergeClosures,checkRemoteUpdates}};
C.render();
create();
})();