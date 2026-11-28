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
const deviceSettings=["theme","motion","weekStart","visibilityControls","hideCompletedEntries","hideCompletedGoals"];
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
function cloudMeta(){
 try{return JSON.parse(localStorage.getItem(META)||"null")||{};}catch{return {};}
}
function setCloudMeta(value){localStorage.setItem(META,JSON.stringify(value));}
function boundMeta(){const meta=cloudMeta();return user&&meta.userId===user.id?meta:null;}
function setLastSync(doc,version){cloudVersion=version;setCloudMeta({userId:user.id,version,hash:checksum(doc),sharedHash:sharedHash(doc),at:new Date().toISOString()});if(sharedHash(currentDoc())===sharedHash(doc))Storage.markSynced?.();}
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
 dot.dataset.sync=state;dot.title=label;dot.setAttribute?.("aria-label",label+" · abrir Dados e sincronização");
 const node=$("s5-status");if(node&&mode==="ready")node.textContent=state==="synced"?"Sincronizado":state==="offline"?"Offline":"Aguardando sincronização";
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
async function create(){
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
 C.render();
}
function startRemoteTimer(){if(remoteTimer===null&&typeof setInterval==="function")remoteTimer=setInterval(()=>{checkRemoteUpdates().catch(err=>status("error",err));},2500);}
async function onSession(session,event){
 const next=session?.user||null;
 if(!next){
  user=null;cloudVersion=0;clearTimeout(saveTimer);
  if(remoteTimer!==null&&typeof clearInterval==="function")clearInterval(remoteTimer);remoteTimer=null;
  status(oauthReturnError?"error":isConfigured(readConfig())?"signedout":"guest",oauthReturnError||"");
  C.render();return;
 }
 if(user?.id===next.id)return;
 oauthReturnError=null;
 user=next;
 startRemoteTimer();status("loading");
 await initialReconcile();
 C.render();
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
 merged.planner=merged.planner||{version:2,entries:[],blocks:[],records:{},overrides:{},dayPauses:{},closedDays:[]};
 merged.planner.closedDays=Array.from(new Set([...(merged.planner.closedDays||[]),...(other?.planner?.closedDays||[]),...Object.keys(merged.evolution.closed)])).sort();
 if(other?.firstAccess&&(!merged.firstAccess||other.firstAccess<merged.firstAccess))merged.firstAccess=other.firstAccess;
 return merged;
}
function checkFrozenCompatibility(local,remote){
 const left=local?.evolution?.closed||{},right=remote?.evolution?.closed||{};
 for(const [date,record] of Object.entries(right)){
  if(!(date in left)||stringify(left[date])!==stringify(record))return false;
 }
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
 hydrateInPlace(C.state,normalized);
 await writing;
 if($("storage-indicator"))$("storage-indicator").dataset.storageError="false";
 if(user)setLastSync(doc,version);
 conflict=null;status(user?"ready":"signedout");C.render();
 if(user&&dirty())scheduleSync();
}
async function reconcileRemote(remote){
 if(remote.document&&!isValidDoc(remote.document)){status("error","O documento na nuvem tem estrutura inválida.");return;}
 const local=currentDoc(),meta=boundMeta(),stored=cloudMeta();
 // A different account's previously linked local document is never uploaded implicitly.
 const plan=stored.userId&&stored.userId!==user.id?"conflict":reconcilePlan(local,remote,meta);
 if(plan==="same"){if(mode!=="ready"||meta?.version!==remote.version||meta?.sharedHash!==sharedHash(remote.document))setLastSync(remote.document,remote.version);conflict=null;status("ready");return;}
 if(plan==="pull"){
  if(!checkFrozenCompatibility(remote.document,local)){conflict={remote,local};status("conflict");return;}
  await importState(remote.document,remote.version);return;
 }
 if(plan==="push"){cloudVersion=remote.version;status("ready");await push(local);return;}
 conflict={remote,local};status("conflict");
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
  setLastSync(doc,Number(data.version));status("ready");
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
 await Storage.clearDocument();
 localStorage.removeItem(META);
 window.location.reload();
}
function exportBackup(){
 const doc=currentDoc();
 const backup={format:"orbita-backup",version:1,exportedAt:new Date().toISOString(),content:doc};
 const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});
 const href=URL.createObjectURL(blob);
 const link=document.createElement("a");link.href=href;link.download="orbita-backup-"+C.today()+".json";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),4000);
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
 if(!window.confirm("Substituir seus dados locais por este backup? Exporte uma cópia atual antes de continuar."))return;
 if(user&&mode==="ready"&&!remoteCheckBusy&&!busy){
  // A gravação remota é verificada pelo CAS e pela proteção do banco.
  const existing=await fetchRemote();
  if(existing.version!==cloudVersion){conflict={remote:existing,local:incoming};status("conflict");throw Error("A nuvem mudou. Resolva o conflito antes de importar.");}
  const {data,error}=await client.rpc("orbita_commit",{p_expected_version:cloudVersion,p_document:incoming});
  if(error)throw error;
  if(data?.status!=="ok"){conflict={remote:await fetchRemote(),local:incoming};status("conflict");throw Error("Conflito de versões durante a importação.");}
  setLastSync(incoming,Number(data.version));
 }else if(user){
  throw Error("Para importar conectado, restabeleça a sincronização ou saia após exportar um backup.");
 }
 await importState(incoming,user?cloudVersion:0,false);
}
async function chooseRemote(){
 if(!conflict?.remote?.document)return notify("Nenhum documento disponível na nuvem.");
 if(!window.confirm("Usar a nuvem como base? Dias já finalizados neste dispositivo serão preservados. Outras edições locais podem ser perdidas; faça um backup antes."))return;
 const latest=await fetchRemote();
 if(latest.version!==conflict.remote.version){conflict.remote=latest;status("conflict");return notify("A nuvem mudou; confira novamente.");}
 const merged=mergeClosures(latest.document,currentDoc());
 if(checksum(merged)!==checksum(latest.document)){
  const {data,error}=await client.rpc("orbita_commit",{p_expected_version:latest.version,p_document:merged});
  if(error)throw error;
  if(data?.status!=="ok"){conflict.remote=await fetchRemote();status("conflict");return;}
  await importState(merged,Number(data.version));
 }else await importState(latest.document,latest.version);
}
async function chooseLocal(){
 if(!conflict||!user)return;
 if(!window.confirm("Enviar seus dados locais em substituição à nuvem? O servidor recusará alterações em dias finalizados. Exporte um backup da nuvem antes."))return;
 const remote=await fetchRemote();
 if(remote.version!==conflict.remote.version){conflict.remote=remote;status("conflict");return notify("A nuvem mudou novamente. Revise o conflito.");}
 const doc=mergeClosures(currentDoc(),remote.document);
 const {data,error}=await client.rpc("orbita_commit",{p_expected_version:remote.version,p_document:doc});
 if(error){status("conflict",error);return;}
 if(data?.status!=="ok"){conflict.remote=await fetchRemote();status("conflict");return;}
 setLastSync(doc,Number(data.version));conflict=null;status("ready");
 if(sharedHash(currentDoc())!==sharedHash(doc))await importState(doc,Number(data.version));
 else C.render();
 notify("Dados locais sincronizados.");
}
function settingsPanel(){
 const label=user?.user_metadata?.name||user?.email||"";
 return '<section class="card s5-panel"><div class="card-head"><h2>Dados e sincronização</h2><span class="status" id="s5-status">'+E({ready:dirty()?"Aguardando sincronização":"Sincronizado",syncing:"Enviando alterações",conflict:"Conflito de versões",loading:"Conectando",offline:"Offline",error:"Atenção",signedout:"Não conectado",unconfigured:"Não configurado"}[mode]||mode)+'</span></div>'+
 '<p class="note s5-auth-error" id="s5-error" role="alert" '+(!lastError?'hidden':'')+'>'+E(lastError)+'</p>'+
 '<p class="note" id="s5-last-sync"></p>'+
 (user?'<div class="s5-user"><div><strong>'+E(label)+'</strong><small>Dados sincronizados automaticamente entre dispositivos conectados à mesma conta.</small></div></div><div class="row"><button class="btn small" data-s5="sync">Sincronizar agora</button><button class="btn small" data-s5="logout">Sair da conta</button></div>':
 (client?'<div class="row"><button class="btn primary" data-s5="login">Continuar com Google</button><span class="note">Sem login, seus dados permanecem neste aparelho.</span></div>':'<p class="note">A conexão com o banco já está configurada no Órbita. Se o login não aparecer, confira sua conexão com a internet e atualize a página.</p>'))+
 '<div class="s5-conflict" id="s5-conflict-actions" '+(mode!=="conflict"?"hidden":"")+'><strong>Há duas versões dos seus dados.</strong><p class="note">Nada será sobrescrito automaticamente. Primeiro exporte um backup, depois escolha qual cópia utilizar. A proteção de dias finalizados é aplicada pelo banco.</p><div class="row"><button class="btn" data-s5="chooseRemote">Usar nuvem</button><button class="btn" data-s5="chooseLocal">Usar dispositivo</button></div></div>'+
 '<div class="row" style="margin-top:12px"><button class="btn" data-s5="export">Exportar backup JSON</button><button class="btn" data-s5="import">Importar backup JSON</button><input id="s5-import-file" type="file" accept=".json,application/json" hidden></div>'+
 '<p class="note">Armazenamento offline: '+(Storage.supportsIndexedDB?"IndexedDB com cópia compatível no navegador.":"armazenamento local de compatibilidade.")+' Se limpar dados do navegador, poderá perder registros ainda não sincronizados. Faça backups periódicos.</p></section>';
}
function decorate(route,base){
 if(route==="configuracoes")return base+settingsPanel();
 if(route==="perfil")return base+'<section class="card"><div class="card-head"><h2>Conta e backups</h2></div><p class="note">'+E(user?"Conectado a "+(user.email||"Google"):"Use os dados localmente ou conecte sua conta Google nas Preferências.")+'</p><button class="btn small" data-s5="openSettings">Gerenciar conta e backups</button></section>';
 return base;
}
async function handleAction(type){
 switch(type){
 case "login":await signIn();break;
 case "logout":await signOut();break;
 case "sync":await syncNow();break;
 case "export":exportBackup();break;
 case "import":$("s5-import-file")?.click();break;
 case "chooseRemote":await chooseRemote();break;
 case "chooseLocal":await chooseLocal();break;
 case "openSettings":C.go("configuracoes");$("s5-status")?.closest?.(".s5-panel")?.scrollIntoView?.({block:"start"});break;
 }
}
document.addEventListener("click",event=>{
 const target=event.target.closest("[data-s5]");if(!target)return;
 event.preventDefault();handleAction(target.dataset.s5).catch(err=>status("error",err));
});
document.addEventListener("change",event=>{
 if(event.target?.id!=="s5-import-file")return;
 receiveBackup(event.target.files?.[0]).catch(err=>{status(mode==="conflict"?"conflict":"error",err);notify(textError(err));});
});
window.addEventListener("online",()=>{syncIndicator();if(user&&mode!=="conflict"){clearTimeout(networkTimer);networkTimer=setTimeout(()=>checkRemoteUpdates(true).catch(err=>status("error",err)),600);}});
window.addEventListener("offline",()=>{if(user&&mode!=="conflict")status("offline");else syncIndicator();});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkRemoteUpdates(true).catch(err=>status("error",err));});
window.addEventListener("focus",()=>{checkRemoteUpdates(true).catch(err=>status("error",err));});
window.OrbitaStage5={decorate,afterRender:syncIndicator,inspect:{sharedHash,preserveDevice,reconcilePlan,syncPresentation,oauthCallback,clearOAuthCallback,explainOAuthError,checksum,isConfigured,meaningful,checkFrozenCompatibility,get mode(){return mode},get version(){return cloudVersion},get user(){return user},get client(){return client},mergeClosures,checkRemoteUpdates}};
C.render();
create();
})();