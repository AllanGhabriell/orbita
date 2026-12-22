"use strict";
// Mobile recovery requires both an explicit deletion command and a persisted removal.
function deletionIntent(ev){
 const t=ev.target;
 if(ev.type==="keydown")return ev.key==="Delete"&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&!!t?.closest?.("#s8-panel");
 if(ev.type==="submit")return t?.getAttribute?.("id")==="org-study-form"&&t.dataset?.act==="deleteFolder";
 if(ev.type!=="click")return false;
 const d=t?.closest?.("button,[data-orb-delete]")?.dataset||{};
 return d.orbDelete==="true"||
  ["confirmDelete","confirmDeleteBlock","removePause"].includes(d.s2)||
  ["confirmDeleteCycle","confirmDeleteSubject","confirmDeleteTopic","confirmDeleteMethod","confirmDeleteSession","planConfirmRemove","planConfirmRemoveSelected"].includes(d.s3)||
  ["deleteStep","deleteBusy"].includes(d.s6)||
  ["deletePause","discard"].includes(d.s7)||
  d.s8==="remove"||
  ["diaryDelete","cancelMessage","eraseConfirmed"].includes(d.agenda);
}
function actualRemoval(changes, beforeAudit=[], afterAudit=[]){
 const decode=v=>v===undefined?undefined:JSON.parse(v);
 const ids=(x,out=new Set())=>{
  if(!x||typeof x!=="object")return out;
  if(typeof x.id==="string"&&x.id)out.add(x.id);
  for(const v of Object.values(x))ids(v,out);
  return out;
 };
 const removedKey=(a,b)=>!!a&&typeof a==="object"&&!Array.isArray(a)&&Object.keys(a).some(k=>!b||!Object.hasOwn(b,k));
 for(const c of changes){
  if(!/^(goals$|reminders$|availability\.(periods|overrides)$|extension\.busy(Weekly|Dates)$|planner\.(blocks|entries|dayPauses|dayJournal|futureMessages|overrides)$|studies\.(cycles|subjects|methods|sessions|topics|templates|folders)$|timing\.records$)/.test(c.path))continue;
  const a=decode(c.before),b=decode(c.after),old=ids(a),next=ids(b);
  if([...old].some(id=>!next.has(id)))return true;
  if(["availability.overrides","planner.dayPauses","planner.futureMessages","timing.records"].includes(c.path)&&removedKey(a,b))return true;
  if(c.path==="planner.dayJournal"&&Object.keys(a||{}).some(k=>a[k]?.note&&!b?.[k]?.note))return true;
  if(c.path==="timing.records"&&Object.keys(a||{}).some(k=>(a[k]?.pauses?.length||0)>(b?.[k]?.pauses?.length||0)))return true;
 }
 // Deleting only one/future recurring occurrence may leave the entity ID intact.
 const previous=JSON.parse(beforeAudit[0]||"[]"),current=JSON.parse(afterAudit[0]||"[]");
 return current.slice(previous.length).some(e=>e.kind==="entry_deleted"&&["one","future"].includes(e.scope));
}
function createHistory(root, persist, opts={}) {
 const paths=["goals","primaryGoalId","availability.weekly","availability.overrides","availability.periods","extension.busyWeekly","extension.busyDates","planner.blocks","planner.entries","planner.records","planner.overrides","planner.dayPauses","planner.routineExceptions","planner.futureMessages","planner.dayJournal","planner.registryArchive","planner.registryPinned","studies.cycles","studies.subjects","studies.methods","studies.sessions","studies.topics","studies.templates","studies.folders","timing.records","reminders","reminderUi.manualOrder","reminderUi.orderMode","reminderUi.width","reminderUi.height","reminderUi.zoom","reminderUi.locked","settings.theme","settings.motion","settings.visibilityControls","settings.seasonal"];
 const fixed=["planner.closedDays","planner.erasedEntries","evolution.closed","evolution.weekRatings","evolution.events"];
 const audit=["planner.events","studies.events"];
 const get=(o,path)=>path.split(".").reduce((v,k)=>v?.[k],o);
 const serialize=v=>JSON.stringify(v);
 const snapshot=o=>({fields:paths.map(p=>serialize(get(o,p))),fixed:fixed.map(p=>serialize(get(o,p))),audit:audit.map(p=>serialize(get(o,p)||[])),active:!!o.timing?.active,alarm:serialize(o.timing?.alarm),first:o.firstAccess});
 const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const guarded=(a,b)=>a.first===b.first&&equal(a.fixed,b.fixed);
 const copy=v=>v===undefined?undefined:JSON.parse(v);
 const plain=v=>v!==null&&typeof v==="object";
 function write(path,encoded){
  const keys=path.split("."),key=keys.pop();let target=root;
  for(const k of keys){if(!plain(target[k]))target[k]={};target=target[k];}
  const value=copy(encoded),prior=target[key];
  if(value===undefined){delete target[key];return;}
  if(Array.isArray(prior)&&Array.isArray(value)){prior.splice(0,prior.length,...value);return;}
  if(plain(prior)&&plain(value)&&!Array.isArray(prior)&&!Array.isArray(value)){
   for(const k of Object.keys(prior))if(!Object.hasOwn(value,k))delete prior[k];
   Object.assign(prior,value);return;
  }
  target[key]=value;
 }
 let last=snapshot(root),pending=null,replaying=false,undo=[],redo=[],serial=0;
 const now=opts.now||(()=>Date.now()),id=opts.id||(()=>globalThis.crypto?.randomUUID?.()||("undo-"+now()+"-"+Math.random().toString(36).slice(2)));
 const clear=()=>{undo=[];redo=[];};
 function invalidate(){if(replaying)return;pending=null;clear();last=snapshot(root);}
 function captureFinish(at){
  const active=root.timing?.active;
  if(!pending||!active||!Number.isFinite(at)||at<active.since)return;
  const session=root.studies.sessions.find(x=>x.id===active.sessionId);
  if(session?.status!=="progress")return;
  pending.before=snapshot(root);
  pending.timer={active:copy(serialize(active)),at,date:session.date};
 }
 function finish(){
  if(!pending)return null;
  const t=pending;pending=null;
  const before=t.before,after=t.after;
  if(!after)return null;
  const changes=paths.flatMap((path,i)=>before.fields[i]===after.fields[i]?[]:[{path,i,before:before.fields[i],after:after.fields[i]}]);
  const timer=t.timer,id=timer?.active.sessionId;
  const completion=timer&&before.active&&!after.active&&!root.timing.alarm&&
   root.timing.records[id]?.status==="done"&&root.studies.sessions.some(x=>x.id===id&&x.status==="done")&&
   changes.some(c=>c.path==="timing.records")&&changes.every(c=>["timing.records","studies.sessions","studies.cycles","studies.subjects","reminders"].includes(c.path));
  const unsafe=!completion&&changes.some(c=>c.path.startsWith("studies.")||c.path.startsWith("timing.")||c.path==="planner.records")&&(before.active||after.active||before.alarm!==after.alarm);
  if(!guarded(before,after)||unsafe){clear();return null;}
  if(!changes.length)return null;
  // Only append-only event changes are reversible; never remove protected evidence.
  const domains=[];
  for(let i=0;i<audit.length;i++){
   if(before.audit[i]===after.audit[i])continue;
   const a=JSON.parse(before.audit[i]),b=JSON.parse(after.audit[i]);
   if(a.length>b.length||a.some((v,j)=>serialize(v)!==serialize(b[j]))||b.slice(a.length).some(x=>x.undoActionId!==t.id)){clear();return null;}
   domains.push(audit[i]);
  }
  const size=changes.reduce((n,c)=>n+(c.before?.length||0)+(c.after?.length||0),completion?serialize(timer).length:0);
  if(size>6000000){clear();return null;}
  const entry={timer:completion?timer:null,id:t.id,changes,guard:after,domains,revision:0,at:now(),label:t.label||"Alteração realizada",deletion:t.deletionIntent&&actualRemoval(changes,before.audit,after.audit),size,serial:++serial};
  // Guard contains only immutable fields, not a full document or attachments.
  entry.guard={first:after.first,fixed:after.fixed};
  undo.push(entry);redo=[];
  while(undo.length>40||undo.reduce((n,x)=>n+x.size,0)>6000000)undo.shift();
  return entry;
 }
 function begin(deletion=false){finish();pending={before:last,after:null,id:id(),label:"",deletionIntent:deletion===true};}
 function prepare(){
  if(!pending||replaying)return;
  const current=snapshot(root);
  if(!guarded(pending.before,current))return;
  for(let i=0;i<audit.length;i++){
   const old=JSON.parse(last.audit[i]),list=get(root,audit[i]);
   if(!Array.isArray(list)||list.length<old.length||old.some((v,j)=>serialize(v)!==serialize(list[j])))continue;
   for(let j=old.length;j<list.length;j++)if(plain(list[j])&&!list[j].undoActionId)list[j].undoActionId=pending.id;
  }
 }
 function saved(json){
  const next=snapshot(typeof json==="string"?JSON.parse(json):root);
  if(!replaying){
   if(pending)pending.after=next;
   else if(!guarded(last,next)||!equal(last.fields,next.fields)||!equal(last.audit,next.audit))clear();
  }
  last=next;
 }
 function note(message){if(pending&&pending.after)pending.label=String(message||"");}
 // Accrue only up to the original click. The gap is administrative time.
 function reopen(timer){
  const {at}=timer,a=copy(serialize(timer.active)),r=root.timing.records[a.sessionId],end=now();
  if(end<at)throw Error("Relógio incompatível");
  const elapsed=at-a.since;
  if(a.phase==="running")r.studyMs+=elapsed;
  else if(a.phase==="paused"){
   const p=r.pauses.at(-1);
   if(!p||p.endedAt!==null)throw Error("Pausa incompatível");
   r.pauseMs+=elapsed;a.pauseCarryMs=(a.pauseCarryMs||0)+elapsed;
   if(at>p.startedAt){p.endedAt=at;r.pauses.push({...p,startedAt:end,endedAt:null,administrativeContinuation:true});}
   else p.startedAt=end;
  }else if(a.phase==="idle"){
   if(elapsed){const span={start:a.since,end:at};(r.excludedIntervals||=[]).push(span);
    (a.pendingIdleIntervals||=[]).push({...span});r.unaccountedMs=(r.unaccountedMs||0)+elapsed;}
  }else throw Error("Fase incompatível");
  if(end>at)(r.administrativeIntervals||=[]).push({start:at,end});
  delete a.configurationAt;a.since=end;a.lastInteractionAt=end;root.timing.active=a;
 }
 function step(direction,expected=null){
  finish();
  const from=direction==="undo"?undo:redo,to=direction==="undo"?redo:undo,entry=from.at(-1);
  if(!entry||expected!==null&&entry.id!==expected)return false;
  const current=snapshot(root),source=direction==="undo"?"after":"before",dest=direction==="undo"?"before":"after";
  const timer=entry.timer,live=root.timing?.active,redoTimer=timer&&direction==="redo";
  if(timer&&(opts.today?.()!==timer.date||root.timing.alarm||root.evolution?.closed?.[timer.date]||
    root.planner?.closedDays?.includes(timer.date)||(redoTimer?
    (!live||live.sessionId!==timer.active.sessionId||live.phase!==timer.active.phase||live.since!==timer.restoredAt):!!live))){invalidate();return false;}
  const originalRecords=timer?serialize(root.timing.records):null;
  if(!guarded(entry.guard,current)||!equal(last.fields,current.fields)||entry.changes.some(c=>!(redoTimer&&c.path==="timing.records")&&current.fields[c.i]!==c[source])||
    (current.active&&!redoTimer&&entry.changes.some(c=>c.path.startsWith("studies.")||c.path.startsWith("timing.")||c.path==="planner.records"))){invalidate();return false;}
  const backups=entry.domains.map(path=>[path,serialize(get(root,path))]);
  const revision=entry.revision+1;
  replaying=true;
  try{
   for(const c of entry.changes)write(c.path,c[dest]);
   if(timer){
    if(redoTimer)root.timing.active=null;
    else reopen(timer);
   }
   for(const path of entry.domains){
    const list=get(root,path);
    if(!Array.isArray(list))throw Error("Histórico indisponível");
    list.push({kind:direction==="undo"?"global_undo":"global_redo",actionRef:entry.id,revision,at:new Date(now()).toISOString()});
   }
   if(persist()===false)throw Error("Não foi possível salvar");
   if(timer&&!redoTimer){timer.restoredAt=root.timing.active.since;}
   last=snapshot(root);entry.revision=revision;from.pop();to.push(entry);return true;
  }catch(err){
   for(const c of entry.changes)write(c.path,c[source]);
   if(timer){root.timing.active=live;write("timing.records",originalRecords);}
   for(const [path,value] of backups)write(path,value);
   last=snapshot(root);return false;
  }finally{replaying=false;}
 }
 return {begin,captureFinish,prepare,saved,note,finish,invalidate,undo:expected=>step("undo",expected??null),redo:()=>step("redo"),get counts(){return [undo.length,redo.length]},get latest(){return undo.at(-1)||null}};
}
function effectiveEvents(events){
 const source=Array.isArray(events)?events:[],markers=new Map();
 for(const e of source)if((e?.kind==="global_undo"||e?.kind==="global_redo")&&typeof e.actionRef==="string"&&Number.isInteger(e.revision)){
  const old=markers.get(e.actionRef);if(!old||e.revision>old.revision)markers.set(e.actionRef,e);
 }
 return source.filter(e=>e?.kind!=="global_undo"&&e?.kind!=="global_redo"&&markers.get(e?.undoActionId)?.kind!=="global_undo");
}
function installUndo(window,document){
 const C=window.OrbitaCore;if(!C)return;
 const h=createHistory(C.state,()=>C.save(),{today:C.today});
 let timer=null,mobileTarget=null;
 const mobile=()=>window.OrbitaMobile?.inspect?.active===true||document.body?.dataset?.orbMobile==="true";
 const editable=target=>!!target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]');
 const blocked=target=>editable(target)||!!document.querySelector?.('#modal-host [role="dialog"],#modal-host .modal')||!!window.getSelection?.()?.toString();
 function mobileUndo(){
  const token=mobileTarget;mobileTarget=null;
  if(!mobile()||!token||Date.now()>token.until||h.latest?.deletion!==true||!h.undo(token.id))throw Error("Não foi possível desfazer esta alteração com segurança.");
  C.render();
 }
 function finish(){
  if(timer!==null){window.clearTimeout(timer);timer=null;}
  const entry=h.finish();
  if(mobileTarget&&(h.latest?.id!==mobileTarget.id||!mobile())){mobileTarget=null;C.dismissUndoToast?.();}
  if(entry?.deletion&&mobile()){
   mobileTarget={id:entry.id,until:Date.now()+10000};
   C.notify(entry.label==="Alteração realizada"?"Item excluído.":entry.label,mobileUndo);
  }
 }
 function invalidate(){if(timer!==null)window.clearTimeout(timer);timer=null;mobileTarget=null;C.dismissUndoToast?.();h.invalidate();}
 function replay(redo=false,expected=null){
  const prior=C.state.timing?.active;
  if(!(redo?h.redo():h.undo(expected)))return false;
  C.render();
  if(prior!==C.state.timing?.active)window.OrbitaStage7?.restoreFinishEffects?.();
  return true;
 }
 function undoCompletion(sessionId){
  const entry=h.latest;
  if(!entry)return false;
  // Only consume the last action when it completed this exact session.
  if(entry.timer){
   if(entry.timer.active.sessionId!==sessionId)return false;
  }else{
   const change=entry.changes.find(c=>c.path==="studies.sessions");
   if(!change)return false;
   const find=json=>JSON.parse(json||"[]")?.find(x=>x.id===sessionId);
   const before=find(change.before);
   if(!before||before.status==="done"||find(change.after)?.status!=="done")return false;
  }
  finish();
  if(!replay(false,entry.id))C.notify("Não foi possível desfazer a conclusão com segurança.");
  return true;
 }
 function capture(ev){
  if(window.OrbitaBootState!=="ready")return;
  if(ev.type==="keydown"){
   if(ev.isComposing||ev.defaultPrevented)return;
   const key=String(ev.key).toLowerCase();
   if((ev.ctrlKey||ev.metaKey)&&!ev.altKey&&key==="z"){
    if(mobile()||blocked(ev.target))return;
    finish();ev.preventDefault();ev.stopImmediatePropagation();
    if(ev.repeat)return;
    replay(ev.shiftKey);
    return;
   }
   if(editable(ev.target)||!["delete","backspace"].includes(key))return;
  }
  if(ev.type==="click"&&ev.target?.closest?.('[data-action="undoToast"],[data-nav],[data-section-route],[data-pref-section]')){finish();return;}
  if(ev.type==="click"&&!ev.target?.closest?.("button,[data-action],[data-s2],[data-s3],[data-s4],[data-s6],[data-s7],[data-s8],[data-agenda],[data-org]"))return;
  finish();h.begin(deletionIntent(ev));timer=window.setTimeout(finish,0);
 }
 const api={mobile,mobileUndo,undoCompletion,captureFinish:h.captureFinish,prepare:()=>h.prepare(),saved:json=>h.saved(json),note:m=>h.note(m),invalidate,effectiveEvents,inspect:h};
 window.OrbitaUndo=api;
 for(const name of ["click","submit","change","pointerup","drop","keydown","contextmenu"])window.addEventListener(name,capture,true);
 window.addEventListener("storage",ev=>{if(ev.key==="orbita:stage1:v1"||ev.key===null)invalidate();});
 window.OrbitaBootReady?.then(()=>invalidate());
}
if(typeof window!=="undefined"){window.OrbitaUndoFactory={createHistory,effectiveEvents,installUndo,deletionIntent,actualRemoval};installUndo(window,document);}
