/* Órbita — cronômetro de sessões, pausas, alertas e histórico no mesmo documento sincronizado. */
(function(){
"use strict";
const C=window.OrbitaCore,T=window.OrbitaStage3?.inspect,V=window.OrbitaStage4?.inspect;
if(!C||!T)throw Error("Órbita: ciclos de estudo indisponíveis");
const root=C.state;
const timing=root.timing&&typeof root.timing==="object"?root.timing:(root.timing={});
if(!timing.records||typeof timing.records!=="object"||Array.isArray(timing.records))timing.records={};
if(!timing.settings||typeof timing.settings!=="object")timing.settings={};
const defaults={mode:"continuous",goalMin:90,blockMin:25,restMin:5,pauseMinutes:10,repeatPause:true,finishSound:"orbita",pauseSound:"digital",volume:65,bossVolume:35,interactionSounds:false,interactionVolume:35,interactionPreset:"space",interactionTimer:true,interactionTasks:true,interactionHabits:true,interactionNavigation:false,diarySounds:true,diaryVolume:25,diaryWrite:true,diaryErase:true,diaryPages:true,pauseIntervalSeconds:20,visual:true,desktopNotifications:false,loopFinish:true,loopPause:true,alarmIdleMinutes:15,inactivityWarningMinutes:60,autoPauseMinutes:10,pauseReminderMode:"off"};
for(const [k,v] of Object.entries(defaults))if(timing.settings[k]===undefined)timing.settings[k]=v;
if(!timing.active||typeof timing.active!=="object")timing.active=null;
const E=C.esc,A=C.attr, $=id=>document.getElementById(id);
const clock=()=>Date.now();
const titleBase=document.title;
let audioContext=null,previousTitle="",flashTimeout=0,lastUndo=null,alarmAudio=null,alarmSource=null,alarmGain=null,demoAlarm=null,activityAt=clock(),inactivityPrompt=false,alarmTimeout=null,lastActivityPersist=0;
const uploadBusy={finish:false,pause:false},presetSound="./assets/orbita-alarm.wav";
let pauseReminderAudio=null,pauseReminderInterval=null,pauseReminderSilenced=false,pauseReminderSource=null,pauseReminderGain=null;
const iconLink=document.querySelector('link[rel="icon"]'),originalIcon=iconLink?.getAttribute("href")||"./assets/orbita.svg";
const alarmIcon="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#201535"/><path d="M17 45c5-5 6-10 6-19 0-13 18-13 18 0 0 9 1 14 6 19H17zm10 6h10" stroke="#fff" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" fill="none"/><circle cx="48" cy="15" r="9" fill="#f05f73"/></svg>');
const fmtMs=ms=>{const secs=Math.max(0,Math.floor(ms/1000));return String(Math.floor(secs/3600)).padStart(2,"0")+":"+String(Math.floor(secs%3600/60)).padStart(2,"0")+":"+String(secs%60).padStart(2,"0");};
const duration=ms=>{const min=Math.round(Math.max(0,ms)/60000);return Math.floor(min/60)+"h"+String(min%60).padStart(2,"0");};
const record=id=>timing.records[id]||null;
const session=id=>T.session(id);
const validTime=n=>Number.isFinite(n)&&n>0&&n<=clock();
function activeRecord(){return timing.active?record(timing.active.sessionId):null;}
function studyMs(r,at=timerNow()){if(timing.active?.sessionId===r.sessionId&&heldAt()!==null)at=Math.min(at,heldAt());return Math.max(0,Number(r.studyMs)||0)+(timing.active?.sessionId===r.sessionId&&timing.active.phase==="running"?Math.max(0,at-timing.active.since):0);}
function pauseMs(r,at=timerNow()){if(timing.active?.sessionId===r.sessionId&&heldAt()!==null)at=Math.min(at,heldAt());return Math.max(0,Number(r.pauseMs)||0)+(timing.active?.sessionId===r.sessionId&&timing.active.phase==="paused"?Math.max(0,at-timing.active.since):0);}

/* Editor de tempo: preservar registros, distinguir estudo, descanso e configuração. */
let configRoute=false,configModal=false,configHold=null,idleSelection=null;
function heldAt(){
 const a=timing.active;if(!a)return null;
 const n=configHold?.sessionId===a.sessionId?configHold.at:a.configurationAt;
 return Number.isFinite(n)?Math.min(clock(),n):null;
}
function timerNow(){return heldAt()??clock();}
function pausedElapsed(a,at=timerNow()){return Math.max(0,at-a.since)+(Number(a.pauseCarryMs)||0);}
function syncConfig(){
 const a=timing.active,r=activeRecord();if(!a||!r){configHold=null;return;}
 const at=heldAt();
 if(configRoute||configModal){
  if(at===null){configHold={sessionId:a.sessionId,at:clock()};a.configurationAt=configHold.at;stopPauseReminder();stopBossTrack();persist();}
  else configHold={sessionId:a.sessionId,at};
  return;
 }
 if(at===null)return;
 const end=clock(),recordStart=Date.parse(r.startedAt);
 if(a.phase==="running")r.studyMs=studyMs(r,at);
 else if(a.phase==="paused"){
  r.pauseMs=pauseMs(r,at);
  const p=r.pauses.at(-1);
  if(p&&p.endedAt===null){
   a.pauseCarryMs=pausedElapsed(a,at);
   const next={...p,startedAt:end,endedAt:null,administrativeContinuation:!!p.administrativeContinuation||at>p.startedAt};
   if(at>p.startedAt)p.endedAt=at;else r.pauses.pop();
   r.pauses.push(next);
  }
 }else if(a.phase==="idle"){
  const delta=Math.max(0,at-a.since);r.unaccountedMs=(Number(r.unaccountedMs)||0)+delta;
  if(delta){
    const span={start:a.since,end:at};
    (r.excludedIntervals||=[]).push(span);
    // A configuração interrompe a espera, mas não resolve a confirmação pendente.
    (a.pendingIdleIntervals||=[]).push({...span});
    a.idleStartedAt??=a.since;
   }
 }
 const begin=Number.isFinite(recordStart)?Math.max(at,recordStart):at;
 if(end>begin)(r.administrativeIntervals||=[]).push({start:begin,end});
 a.since=end;a.lastInteractionAt=end;delete a.configurationAt;configHold=null;persist();
 if(a.phase==="paused")startPauseReminder();
}
function configurationRoute(open){configRoute=!!open;syncConfig();}
function configurationModal(open){configModal=!!open;syncConfig();}
function localDateOf(at){const d=new Date(at);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function prevDateOf(isoDate){const [y,m,d]=String(isoDate).split("-").map(Number);const dt=new Date(y,m-1,d-1);return localDateOf(dt.getTime());}
function localMoment(at){const d=new Date(at);return new Date(at-d.getTimezoneOffset()*60000).toISOString().slice(0,19);}
function momentLabel(at){return localMoment(at).slice(11);}
function readMoment(value,edges=[]){
 const n=new Date(value).getTime();if(!Number.isFinite(n))return NaN;
 return edges.find(x=>Number.isFinite(x)&&Math.floor(x/1000)===Math.floor(n/1000))??n;
}
function findStartConflict(r,start,end){
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return null;
 for(const other of Object.values(timing.records)){
  if(other===r)continue;
  const begin=Date.parse(other.startedAt),otherEnd=timing.active?.sessionId===other.sessionId?timerNow():Date.parse(other.finishedAt);
  if(Number.isFinite(begin)&&Number.isFinite(otherEnd)&&otherEnd>begin&&start<otherEnd&&end>begin){
   const overlapMs=Math.min(end,otherEnd)-Math.max(start,begin);
   const ox=session(other.sessionId);
   const suggestedStart=Math.ceil(otherEnd/1000)*1000;
   return {other,session:ox,label:ox?.discipline||"Outra sessão",begin,end:otherEnd,overlapMs,suggestedStart};
  }
 }
 return null;
}
function conflictError(conflict){
 const msg='Conflito com "'+conflict.label+'" ('+momentLabel(conflict.begin)+" — "+momentLabel(conflict.end)+"). Sobreposição de "+fmtMs(conflict.overlapMs)+". Horário livre mais próximo: "+momentLabel(conflict.suggestedStart)+".";
 const err=Error(msg);err.conflict=conflict;return err;
}
function checkEarlierStart(id,start){
 const {x,r}=editableRecord(id,true),previous=Date.parse(r.startedAt);
 if(!Number.isFinite(start)||!Number.isFinite(previous)||start>=previous||start>timerNow())throw Error("Informe um início anterior ao horário registrado.");
 const date=localDateOf(start),prevDay=prevDateOf(x.date);
 if(date!==x.date&&date!==prevDay)throw Error("O início precisa ser no dia desta sessão ou na véspera (virada do dia).");
 const conflict=findStartConflict(r,start,previous);
 if(conflict)throw conflictError(conflict);
 return previous;
}
/* Editor interligado: uma única fonte de verdade entre início, estudo e pausas. */
function parseMinSec(minRaw,secRaw,label){
 const min=Number(minRaw??0),sec=Number(secRaw??0);
 if(!Number.isInteger(min)||min<0||!Number.isInteger(sec)||sec<0||sec>59)throw Error("Confira minutos e segundos de "+label+".");
 return min*60000+sec*1000;
}
function splitMinSec(ms){const s=Math.max(0,Math.floor(Math.max(0,Number(ms)||0)/1000));return {min:Math.floor(s/60),sec:s%60};}
function linkedEditContext(id){
 const isActive=timing.active?.sessionId===id;
 const {x,r}=editableRecord(id,isActive);
 const refEnd=isActive?timerNow():Date.parse(r.finishedAt);
 const start=Date.parse(r.startedAt);
 const curStudy=studyMs(r,refEnd),curPause=pauseMs(r,refEnd);
 const validEnd=Number.isFinite(refEnd)&&Number.isFinite(start)&&refEnd>=start?refEnd:timerNow();
 const span=Number.isFinite(start)?Math.max(0,validEnd-start):curStudy+curPause;
 const otherMs=Math.max(0,span-(curStudy+curPause));
 return {x,r,isActive,refEnd:validEnd,curStart:start,curStudy,curPause,otherMs,detailedPauseMs:allPauseMs(r),goalMs:Math.max(1,Number(r.goalMin)||Number(settings().goalMin)||90)*60000};
}
function linkedEditPlan(id,input={}){
 const ctx=linkedEditContext(id);
 const mode=["start","study","pause"].includes(input.mode)?input.mode:"study";
 const {x,r,refEnd,curStart,curStudy,curPause,otherMs,detailedPauseMs,goalMs}=ctx;
 const refStart=Number.isFinite(curStart)?curStart:refEnd-curStudy-curPause-otherMs;
 let nextStart=refStart,nextStudy=curStudy,nextPause=curPause;
 if(mode==="start"){
  nextStart=Number(input.start);
  if(!Number.isFinite(nextStart)||nextStart<=0||nextStart>refEnd)throw Error("Informe um horário de início válido até "+momentLabel(refEnd)+".");
  nextPause=input.pauseMs!==undefined?Math.max(0,Number(input.pauseMs)):curPause;
  if(!Number.isFinite(nextPause))throw Error("Tempo de pausa inválido.");
  nextStudy=refEnd-nextStart-nextPause-otherMs;
  if(nextStudy<0)throw Error("O início informado ("+momentLabel(nextStart)+") deixa tempo estudado negativo ao descontar pausas ("+fmtMs(nextPause)+").");
 }else if(mode==="study"){
  nextStudy=Number(input.studyMs);
  if(!Number.isFinite(nextStudy)||nextStudy<0||nextStudy>24*3600000)throw Error("Informe um tempo estudado válido.");
  nextPause=input.pauseMs!==undefined?Math.max(0,Number(input.pauseMs)):curPause;
  if(!Number.isFinite(nextPause))throw Error("Tempo de pausa inválido.");
  nextStart=refEnd-nextStudy-nextPause-otherMs;
  if(nextStart<=0)throw Error("O tempo estudado excede o período disponível.");
 }else{
  nextPause=Number(input.pauseMs);
  if(!Number.isFinite(nextPause)||nextPause<0||nextPause>24*3600000)throw Error("Informe um tempo de pausa válido.");
  nextStart=input.start!==undefined&&Number.isFinite(Number(input.start))?Number(input.start):refStart;
  nextStudy=refEnd-nextStart-nextPause-otherMs;
  if(nextStudy<0)throw Error("A pausa informada ("+fmtMs(nextPause)+") ultrapassa o período total desde "+momentLabel(nextStart)+".");
 }
 const date=localDateOf(nextStart),prevDay=prevDateOf(x.date);
 if(date!==x.date&&date!==prevDay)throw Error("O início calculado ("+localMoment(nextStart).replace("T"," ")+") sai do dia desta sessão ou da véspera.");
 const conflict=findStartConflict(r,nextStart,refEnd);
 const needsPauseConfirm=Math.floor(nextPause/1000)<Math.floor(detailedPauseMs/1000);
 const remainingMs=Math.max(0,goalMs-nextStudy),overtimeMs=Math.max(0,nextStudy-goalMs);
 return {
  ...ctx,mode,nextStart,nextStudy,nextPause,otherMs,remainingMs,overtimeMs,
  conflict,needsPauseConfirm,
  before:{startedAt:r.startedAt,studyMs:curStudy,pauseMs:curPause},
  after:{startedAt:new Date(nextStart).toISOString(),studyMs:nextStudy,pauseMs:nextPause}
 };
}
function trimDetailedPauses(r,targetMs){
 if(targetMs<=0){r.pauses=[];return;}
 let excess=Math.max(0,allPauseMs(r)-targetMs);
 if(!excess)return;
 for(let i=(r.pauses||[]).length-1;i>=0&&excess>0;i--){
  const p=r.pauses[i],dur=pauseDuration(p);
  if(dur<=excess){r.pauses.splice(i,1);excess-=dur;}
  else{p.endedAt=(Number(p.endedAt)||Number(p.startedAt))-excess;p.corrected=true;excess=0;}
 }
}
function applyLinkedEdit(id,input={}){
 const p=linkedEditPlan(id,input);
 if(p.conflict)throw conflictError(p.conflict);
 if(p.needsPauseConfirm&&!input.confirmPauses){
  throw Error("As pausas detalhadas somam "+fmtMs(p.detailedPauseMs)+" e o novo total é "+fmtMs(p.nextPause)+". Confirme o ajuste das pausas para salvar.");
 }
 const {x,r,isActive,refEnd}=p;
 const nextPhase=isActive?(["running","paused"].includes(input.nextPhase)?input.nextPhase:(timing.active.phase==="paused"?"paused":"running")):null;
 snapshotUndo([id]);
 if(p.needsPauseConfirm&&input.confirmPauses)trimDetailedPauses(r,p.nextPause);
 r.startedAt=new Date(p.nextStart).toISOString();
 r.studyMs=Math.round(p.nextStudy);
 r.pauseMs=Math.round(p.nextPause);
 if(isActive){
  const cur=timing.active;
  const openPause=r.pauses?.at(-1);
  if(openPause&&openPause.endedAt===null){
   if(p.nextPause===0)r.pauses.pop();
   else{openPause.endedAt=refEnd;openPause.corrected=true;}
  }
  if(cur.phase==="idle"){r.overtimeConfirmed=true;idleSelection=null;}
  if(nextPhase==="paused")r.pauses.push({startedAt:refEnd,endedAt:null,kind:openPause?.kind||"rest",corrected:true});
  timing.active={sessionId:id,phase:nextPhase,since:refEnd,lastInteractionAt:refEnd,alertIndex:0};
  if(heldAt()!==null){configHold={sessionId:id,at:refEnd};timing.active.configurationAt=refEnd;}
  if(timing.alarm)dismissAlarm();
 }else{
  updateActual(x,r);
 }
 noteEdit(r,"linked_time_edited",{mode:p.mode,before:p.before,after:p.after,creditedStudyMs:Math.max(0,r.studyMs-p.before.studyMs)});
 persist();C.closeModal();C.render();tick();
 C.notify("Tempo atualizado: "+fmtMs(r.studyMs)+" estudados · "+fmtMs(r.pauseMs)+" em pausas · início "+momentLabel(p.nextStart)+".");
 return p;
}
function linkedFormHtml(id){
 const ctx=linkedEditContext(id);
 const startVal=Number.isFinite(ctx.curStart)?ctx.curStart:ctx.refEnd-ctx.curStudy-ctx.curPause-ctx.otherMs;
 const st=splitMinSec(ctx.curStudy),pa=splitMinSec(ctx.curPause);
 const nextPhaseHtml=ctx.isActive?'<div class="field"><label for="s7-linked-next">Depois de salvar</label><select id="s7-linked-next" name="nextPhase"><option value="running" '+(timing.active.phase!=="paused"?"selected":"")+'>Estudando</option><option value="paused" '+(timing.active.phase==="paused"?"selected":"")+'>Pausado</option></select></div>':"";
 return '<form id="s7-linked-form" class="section-stack" data-mode="study">'+
 '<input type="hidden" name="sessionId" value="'+A(id)+'"><input type="hidden" name="editMode" value="study">'+
 '<p class="note">Altere qualquer campo e os demais serão recalculados automaticamente. Referência ('+(ctx.isActive?"agora":"fim")+'): <strong>'+E(momentLabel(ctx.refEnd))+'</strong>'+(ctx.otherMs>=1000?' · Admin/desconsiderado: '+E(fmtMs(ctx.otherMs)):"")+'.</p>'+
 '<div class="field"><label for="s7-linked-start">Horário de início</label><input id="s7-linked-start" name="linkedStart" type="datetime-local" step="1" value="'+A(localMoment(startVal))+'" required></div>'+
 '<div class="form-grid"><div class="field"><label>Tempo estudado</label><div class="s7-minsec"><input name="linkedStudyMin" type="number" inputmode="numeric" min="0" max="1440" step="1" value="'+st.min+'" aria-label="Minutos estudados" required><span>min</span><input name="linkedStudySec" type="number" inputmode="numeric" min="0" max="59" step="1" value="'+st.sec+'" aria-label="Segundos estudados" required><span>s</span></div></div>'+
 '<div class="field"><label>Tempo pausado</label><div class="s7-minsec"><input name="linkedPauseMin" type="number" inputmode="numeric" min="0" max="1440" step="1" value="'+pa.min+'" aria-label="Minutos pausados" required><span>min</span><input name="linkedPauseSec" type="number" inputmode="numeric" min="0" max="59" step="1" value="'+pa.sec+'" aria-label="Segundos pausados" required><span>s</span></div></div></div>'+
 (ctx.detailedPauseMs>=1000?'<p class="note">Pausas detalhadas registradas: <strong>'+E(fmtMs(ctx.detailedPauseMs))+'</strong>.</p>':"")+
 nextPhaseHtml+
 '<div class="s7-allocation-preview s7-linked-preview" data-s7-linked-preview role="status" aria-live="polite"></div>'+
 '<div class="s7-linked-conflict" data-s7-linked-conflict hidden></div>'+
 '<label class="s7-idle-choice s7-linked-confirm-wrap" data-s7-linked-confirm hidden><input type="checkbox" name="confirmPauses" value="1"> <span data-s7-linked-confirm-text>Confirmar ajuste das pausas detalhadas</span></label>'+
 '<div class="modal-footer"><button type="button" class="btn ghost" data-action="closeModal">Cancelar</button>'+(lastUndoAvailable(id)?'<button type="button" class="btn ghost" data-s7="undo">Desfazer</button>':"")+'<button type="submit" class="btn primary">Salvar correção</button></div></form>';
}
function readLinkedInput(form,changedField=""){
 const id=String(form.querySelector('[name="sessionId"]')?.value||"");
 const ctx=linkedEditContext(id);
 const startInput=form.querySelector('[name="linkedStart"]');
 const mode=changedField==="start"?"start":changedField==="pause"?"pause":changedField==="study"?"study":String(form.querySelector('[name="editMode"]')?.value||"study");
 const startEdges=[ctx.curStart,ctx.refEnd].filter(Number.isFinite);
 const start=startInput?readMoment(startInput.value,startEdges):ctx.curStart;
 const studyMsVal=parseMinSec(form.querySelector('[name="linkedStudyMin"]')?.value,form.querySelector('[name="linkedStudySec"]')?.value,"estudo");
 const pauseMsVal=parseMinSec(form.querySelector('[name="linkedPauseMin"]')?.value,form.querySelector('[name="linkedPauseSec"]')?.value,"pausa");
 return {id,mode,start,studyMs:studyMsVal,pauseMs:pauseMsVal,nextPhase:String(form.querySelector('[name="nextPhase"]')?.value||""),confirmPauses:!!form.querySelector('[name="confirmPauses"]')?.checked};
}
function syncLinkedForm(form,changedField=""){
 if(!form)return;
 const preview=form.querySelector("[data-s7-linked-preview]");
 const conflictBox=form.querySelector("[data-s7-linked-conflict]");
 const confirmWrap=form.querySelector("[data-s7-linked-confirm]");
 const confirmText=form.querySelector("[data-s7-linked-confirm-text]");
 const modeInput=form.querySelector('[name="editMode"]');
 try{
  const input=readLinkedInput(form,changedField);
  if(modeInput)modeInput.value=input.mode;
  const p=linkedEditPlan(input.id,input);
  if(changedField==="study"||changedField==="pause"){
   const el=form.querySelector('[name="linkedStart"]');
   if(el)el.value=localMoment(p.nextStart);
  }
  if(changedField==="start"||changedField==="pause"){
   const st=splitMinSec(p.nextStudy);
   const mEl=form.querySelector('[name="linkedStudyMin"]'),sEl=form.querySelector('[name="linkedStudySec"]');
   if(mEl)mEl.value=String(st.min);
   if(sEl)sEl.value=String(st.sec);
  }
  if(preview){
   const metaLabel=p.overtimeMs>0?'<span>Excedente <strong>+'+E(fmtMs(p.overtimeMs))+'</strong></span>':'<span>Restante <strong>'+E(fmtMs(p.remainingMs))+'</strong></span>';
   preview.innerHTML='<span>Início <strong>'+E(momentLabel(p.nextStart))+'</strong></span><span>Estudo <strong>'+E(fmtMs(p.nextStudy))+'</strong></span><span>Pausa <strong>'+E(fmtMs(p.nextPause))+'</strong></span>'+metaLabel;
  }
  if(conflictBox){
   if(p.conflict){
    conflictBox.hidden=false;
    conflictBox.innerHTML='<p class="note s7-conflict-text">'+E(conflictError(p.conflict).message)+'</p><button type="button" class="btn small ghost" data-s7="linkedUseStart" data-start="'+A(localMoment(p.conflict.suggestedStart))+'">Usar '+E(momentLabel(p.conflict.suggestedStart))+'</button>';
   }else{conflictBox.hidden=true;conflictBox.innerHTML="";}
  }
  if(confirmWrap){
   confirmWrap.hidden=!p.needsPauseConfirm;
   if(p.needsPauseConfirm&&confirmText)confirmText.textContent="Ajustar pausas detalhadas de "+fmtMs(p.detailedPauseMs)+" para "+fmtMs(p.nextPause)+" (estudo recalculado: "+fmtMs(p.nextStudy)+")";
  }
 }catch(e){
  if(preview)preview.textContent=e.message;
  if(conflictBox){conflictBox.hidden=true;conflictBox.innerHTML="";}
  if(confirmWrap)confirmWrap.hidden=true;
 }
}
function editorTotals(r,at=timerNow()){
 return {study:studyMs(r,at),pause:pauseMs(r,at),ignore:(Number(r.unaccountedMs)||0)+(timing.active?.sessionId===r.sessionId&&timing.active.phase==="idle"?Math.max(0,at-timing.active.since):0)};
}
// Somente os intervalos ainda pendentes desta interrupção podem ser recuperados.
function idleSpans(r,a=timing.active,at=timerNow()){
 if(!r||a?.phase!=="idle"||a.sessionId!==r.sessionId)return {saved:[],spans:[],total:0};
 const excluded=r.excludedIntervals||[],saved=[];
 for(const q of a.pendingIdleIntervals||[]){
  if(!Number.isFinite(q.start)||!Number.isFinite(q.end)||q.end<=q.start||q.end>a.since)continue;
  const found=excluded.find(e=>e.start===q.start&&e.end===q.end);
  if(found&&!saved.some(e=>q.start<e.end&&q.end>e.start))saved.push(found);
 }
 saved.sort((x,y)=>x.start-y.start);
 const spans=[...saved,...(at>a.since?[{start:a.since,end:at}]:[])];
 return {saved,spans,total:spans.reduce((n,q)=>n+q.end-q.start,0)};
}
function idlePlan(r,a,at,amount){
 const {saved,spans,total}=idleSpans(r,a,at);
 if(!Number.isFinite(amount)||amount<0||amount>total)throw Error("O tempo informado ultrapassa o período não contabilizado.");
 const totals=editorTotals(r,at),credited=[],excluded=[];
 if(amount>totals.ignore)throw Error("Não foi possível validar os intervalos desta interrupção.");
 let remaining=amount;
 // Correção parcial equivale à retomada mais recente, conforme o editor existente.
 for(const q of [...spans].reverse()){
  const length=q.end-q.start,credit=Math.min(length,remaining),cut=q.end-credit;
  if(credit)credited.unshift({start:cut,end:q.end});
  if(cut>q.start)excluded.unshift({start:q.start,end:cut});
  remaining-=credit;
 }
 totals.study+=amount;totals.ignore=Math.max(0,totals.ignore-amount);
 return {at,saved,credited,excluded,total,amount,totals,start:credited[0]?.start??at,end:credited.at(-1)?.end??at,idle:true};
}
function settleIdle(r,p,nextPhase){
 r.studyMs=p.totals.study;r.pauseMs=p.totals.pause;r.unaccountedMs=p.totals.ignore;
 r.excludedIntervals=[...(r.excludedIntervals||[]).filter(q=>!p.saved.includes(q)),...p.excluded];
 for(const q of p.credited)noteEdit(r,"interval_corrected",{start:q.start,end:q.end,from:"ignore",to:"study",phaseBefore:"idle",phaseAfter:nextPhase,creditedStart:q.start,creditedEnd:q.end});
 r.overtimeConfirmed=true;
}
function idleKey(a=timing.active){
 return a?.phase==="idle"?a.sessionId+":"+(a.idleStartedAt??a.since):null;
}
function idleIncluded(){const key=idleKey();return !!key&&idleSelection===key;}
function reviewIdle(){
 const a=timing.active;if(a?.phase!=="idle")return;
 const x=session(a.sessionId);if(x&&C.state.date!==x.date){C.state.date=x.date;persist();}
 dismissAlarm();C.go("inicio");document.querySelector?.(".s7-timer")?.scrollIntoView?.({block:"nearest"});
}
// Não inventar posições quando registros legados só possuem totais.
function editorTimeline(r,at=timerNow()){
 const a=timing.active?.sessionId===r.sessionId?timing.active:null,start=Date.parse(r.startedAt),end=a?at:Date.parse(r.finishedAt);
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return null;
 const spans=[],push=(kind,b,e,meta)=>{if(Number.isFinite(b)&&Number.isFinite(e)&&e>b)spans.push({kind,start:b,end:e,meta});};
 for(const p of r.pauses||[])push("pause",p.startedAt,p.endedAt??(a?.phase==="paused"?end:NaN),p);
 for(const q of r.administrativeIntervals||[])push("administrative",q.start,q.end);
 for(const q of r.excludedIntervals||[])push("ignore",q.start,q.end);
 for(const q of r.mentorSegments||[])if(q.kind==="resume")push("gap",q.previousEnd,q.at);
 if(a?.phase==="idle")push("ignore",a.since,end);
 spans.sort((x,y)=>x.start-y.start||x.end-y.end);
 let cursor=start;const out=[];
 for(const q of spans){if(q.start<cursor||q.end>end)return null;if(q.start>cursor)out.push({kind:"study",start:cursor,end:q.start});out.push(q);cursor=q.end;}
 if(cursor<end)out.push({kind:"study",start:cursor,end});
 const totals=editorTotals(r,at);
 for(const k of ["study","pause","ignore"]){const total=out.filter(q=>q.kind===k).reduce((n,q)=>n+q.end-q.start,0);if(Math.abs(total-totals[k])>1000)return null;}
 return out;
}
const editorLabels={study:"Estudo",pause:"Pausa",ignore:"Desconsiderado",administrative:"Configuração",gap:"Entre registros"};
function quickPlan(kind,minutes,seconds=0){
 const a=timing.active,r=activeRecord(),at=timerNow(),precise=a?.phase==="idle"&&kind==="resume";
 const sec=precise?Number(seconds||0):0,amount=Number(minutes)*60000+sec*1000;
 if(!a||!r||!Number.isInteger(Number(minutes))||Number(minutes)<0||!Number.isInteger(sec)||sec<0||sec>59||!Number.isFinite(amount)||amount<=0)throw Error(precise?"Informe o tempo que deseja corrigir.":"Informe os minutos que deseja corrigir.");
 editableRecord(a.sessionId,true);
 if(precise)return idlePlan(r,a,at,amount);
 const totals=editorTotals(r,at);
 if(kind==="start"){const end=Date.parse(r.startedAt),start=end-amount;checkEarlierStart(a.sessionId,start);totals.study+=amount;return {totals,start,end,at,to:"study"};}
 if(kind==="previousPause"){const p=[...r.pauses].reverse().find(q=>Number.isFinite(q.endedAt)&&q.endedAt>q.startedAt);if(!p||amount>p.endedAt-p.startedAt)throw Error("Confira o tempo da última pausa ou selecione um período em Avançado.");return {...rangePlan(p.endedAt-amount,p.endedAt,"study"),historical:true};}
 const from=a.phase==="running"?"study":a.phase==="paused"?"pause":"ignore",to=kind==="resume"?"study":kind==="pause"?"pause":kind==="ignore"?"ignore":null;
 if(!to||from===to)throw Error("Escolha um ajuste compatível com o período atual.");
 if(amount>at-a.since)throw Error("O tempo informado ultrapassa o período atual. Confira os horários em Avançado.");
 totals[from]-=amount;totals[to]+=amount;return {totals,start:at-amount,end:at,at,from,to};
}
function completeAdjustment(r,a,p,nextPhase){
 if(!["running","paused"].includes(nextPhase))throw Error("Escolha como continuar.");
 r.studyMs=p.totals.study;r.pauseMs=p.totals.pause;r.unaccountedMs=p.totals.ignore;
 noteEdit(r,"interval_corrected",{start:p.start,end:p.end,from:p.from,to:p.to,phaseBefore:a.phase,phaseAfter:nextPhase,...(p.to==="study"?{creditedStart:p.start,creditedEnd:p.end}:{})});
 if(a.phase==="idle"){r.overtimeConfirmed=true;idleSelection=null;}
 if(nextPhase==="paused")r.pauses.push({startedAt:p.at,endedAt:null,kind:"rest",corrected:true});
 timing.active={sessionId:a.sessionId,phase:nextPhase,since:p.at,alertIndex:0,lastInteractionAt:p.at};
 if(timing.alarm)dismissAlarm();
 persist();C.closeModal();C.render();tick();C.notify("Tempo corrigido.");
}
function quickAdjustment(kind,minutes,nextPhase,seconds=0){
 const a=timing.active,r=activeRecord(),p=quickPlan(kind,minutes,seconds);
 if(kind==="start")return editStart(a.sessionId,p.start);
 if(p.idle){
  if(!["running","paused"].includes(nextPhase))throw Error("Escolha como continuar.");
  snapshotUndo([a.sessionId]);
  settleIdle(r,p,nextPhase);
  if(nextPhase==="paused")r.pauses.push({startedAt:p.at,endedAt:null,kind:"rest",corrected:true});
  timing.active={sessionId:a.sessionId,phase:nextPhase,since:p.at,alertIndex:0,lastInteractionAt:p.at};
  idleSelection=null;
  if(timing.alarm)dismissAlarm();
  persist();C.closeModal();C.render();tick();C.notify("Tempo corrigido.");
  return;
 }
 if(p.historical)return reclassifyRange(p.start,p.end,"study",a.phase==="paused"?"paused":"running");
 if(!["running","paused"].includes(nextPhase))throw Error("Escolha como continuar.");
 const oldPause=p.from==="pause"?r.pauses.at(-1):null;
 if(p.from==="pause"&&(!oldPause||oldPause.endedAt!==null))throw Error("Pausa atual não encontrada.");
 snapshotUndo([a.sessionId]);
 if(oldPause){if(p.start<=oldPause.startedAt)r.pauses.pop();else{oldPause.endedAt=p.start;oldPause.corrected=true;}}
 if(p.from==="ignore"&&p.start>a.since)(r.excludedIntervals||=[]).push({start:a.since,end:p.start});
 if(p.to==="pause")r.pauses.push({startedAt:p.start,endedAt:p.end,kind:"rest",corrected:true});
 if(p.to==="ignore")(r.excludedIntervals||=[]).push({start:p.start,end:p.end});
 completeAdjustment(r,a,p,nextPhase);
}
function rangePlan(start,end,to){
 const a=timing.active,r=activeRecord(),at=timerNow();
 if(!a||!r||!["study","pause","ignore"].includes(to)||!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end>at)throw Error("Confira os horários e a classificação.");
 editableRecord(a.sessionId,true);
 const rows=editorTimeline(r,at);if(!rows)throw Error("Os horários antigos não permitem reconstruir os intervalos. Use a correção de totais.");
 const from=rows.find(q=>start>=q.start&&end<=q.end);
 if(!from||!["study","pause","ignore"].includes(from.kind))throw Error("Selecione um único intervalo de estudo, pausa ou tempo desconsiderado.");
 if(from.kind===to)throw Error("Escolha uma classificação diferente.");
 const totals=editorTotals(r,at),amount=end-start;
 if(totals[from.kind]+1000<amount)throw Error("O intervalo não corresponde ao tempo registrado.");
 totals[from.kind]=Math.max(0,totals[from.kind]-amount);totals[to]+=amount;
 const result=rows.flatMap(q=>q!==from?[q]:[...(q.start<start?[{...q,end:start}]:[]),{kind:to,start,end,meta:to==="pause"?{kind:"rest",corrected:true}:undefined},...(end<q.end?[{...q,start:end}]:[])]);
 return {at,start,end,to,from:from.kind,totals,result};
}
function reclassifyRange(start,end,to,nextPhase){
 const a=timing.active,r=activeRecord(),p=rangePlan(start,end,to);
 if(!["running","paused"].includes(nextPhase))throw Error("Escolha como continuar.");
 snapshotUndo([a.sessionId]);
 r.pauses=p.result.filter(q=>q.kind==="pause").map(q=>({...q.meta,kind:q.meta?.kind||"rest",startedAt:q.start,endedAt:q.end,corrected:q.meta?.corrected||q.start===start||q.end===end}));
 r.excludedIntervals=p.result.filter(q=>q.kind==="ignore").map(q=>({start:q.start,end:q.end}));
 completeAdjustment(r,a,p,nextPhase);
}
function correctedGradient(r,goal){
 if(root.settings?.showCorrectedTime===false)return "";
 const ranges=[];
 for(const c of r.corrections||[]){
  let start=c.creditedStart,end=c.creditedEnd;
  if(c.type==="actual_start_corrected"){start=Date.parse(c.actualStart);end=Date.parse(c.previousStart);}
  else if(c.type==="resume"){start=c.effectiveAt;end=c.previousExpectedAt;}
  else if(c.type==="simplified_rest"){end=c.registeredAt;start=end-c.studyAddedMs;}
  else if(c.type==="accidental_pause_cancelled"){end=c.registeredAt;start=end-c.durationMs;}
  if(Number.isFinite(start)&&Number.isFinite(end)&&end>start)ranges.push({start,end});
 }
 const rows=ranges.length?editorTimeline(r):null;if(!rows)return "";
 let progress=0;const marks=[];
 for(const q of rows)if(q.kind==="study"){
  for(const c of ranges){const begin=Math.max(q.start,c.start),end=Math.min(q.end,c.end);if(end>begin)marks.push([progress+begin-q.start,progress+end-q.start]);}
  progress+=q.end-q.start;
 }
 const merged=[];
 for(const q of marks.sort((x,y)=>x[0]-y[0])){const last=merged.at(-1);if(last&&q[0]<=last[1])last[1]=Math.max(last[1],q[1]);else merged.push([...q]);}
 const pct=v=>Math.min(100,Math.max(0,v/goal*100))+"%",stops=[],used=Math.min(goal,studyMs(r));let cursor=0;
 for(const q of merged){const b=Math.min(used,q[0]),e=Math.min(used,q[1]);if(e<=b)continue;if(b>cursor)stops.push("var(--s7-ring-color) "+pct(cursor)+" "+pct(b));stops.push("var(--s7-corrected-color,#4b8ce0) "+pct(b)+" "+pct(e));cursor=e;}
 if(!stops.length)return "";
 if(used>cursor)stops.push("var(--s7-ring-color) "+pct(cursor)+" "+pct(used));
 if(used<goal)stops.push("var(--s7-ring-track) "+pct(used)+" 100%");
 return "conic-gradient("+stops.join(",")+")";
}
function previewTotals(t){return '<span>Estudo <strong>'+E(fmtMs(t.study))+'</strong></span><span>Pausa <strong>'+E(fmtMs(t.pause))+'</strong></span>'+(t.ignore?'<span>Desconsiderado <strong>'+E(fmtMs(t.ignore))+'</strong></span>':"");}
function previewTimeline(rows){
 if(!rows||!rows.length)return "";
 const total=rows.reduce((n,q)=>n+q.end-q.start,0);
 return '<div class="s7-editor-timeline" aria-label="Linha do tempo">'+rows.map(q=>'<span data-kind="'+A(q.kind)+'" style="flex-grow:'+((q.end-q.start)/total)+'" title="'+A(editorLabels[q.kind]+" · "+momentLabel(q.start)+" — "+momentLabel(q.end))+'"></span>').join("")+'</div>';
}
function readRange(form){
 const d=new FormData(form),rows=editorTimeline(activeRecord())||[],edges=rows.flatMap(q=>[q.start,q.end]);return {start:readMoment(d.get("start"),edges),end:readMoment(d.get("end"),edges),kind:String(d.get("kind")),next:String(d.get("nextPhase"))};
}
function updateQuick(form){
 const target=form?.querySelector("[data-s7-quick-preview]");if(!target)return;
 try{const d=new FormData(form),p=quickPlan(String(d.get("kind")),d.get("minutes"),d.get("seconds"));target.innerHTML=previewTotals(p.totals)+(p.idle&&p.credited.length>1?"":'<small>'+E(momentLabel(p.start)+" — "+momentLabel(p.end))+'</small>');}
 catch(e){target.textContent=e.message;}
}
function updateRange(form){
 const target=form?.querySelector("[data-s7-range-preview]");if(!target)return;
 try{const d=readRange(form),p=rangePlan(d.start,d.end,d.kind);target.innerHTML=previewTimeline(p.result)+previewTotals(p.totals);}
 catch(e){target.textContent=e.message;}
}

function settings(){
 if(!timing.settings||typeof timing.settings!=="object")timing.settings={};
 for(const [key,value] of Object.entries(defaults))if(timing.settings[key]===undefined)timing.settings[key]=value;
 return timing.settings;
}
function persist(){C.save();}
function audioUnlock(){try{const AudioCtx=window.AudioContext||window.webkitAudioContext;if(AudioCtx){audioContext=!audioContext||audioContext.state==="closed"?new AudioCtx():audioContext;audioContext.resume?.().catch(()=>{});}}catch{}}

let bossSource=null,bossGain=null,bossCueSource=null,previewAudio=null,previewToneNodes=[];

/* Feedback curto, sem dependências ou gravações externas. Uma única voz de efeito. */
let effectSource=null,effectGain=null,effectLast=0,effectKind="",effectToken=0;
function stopEffect(){effectToken++;const s=effectSource,g=effectGain;effectSource=null;effectGain=null;try{s?.stop();s?.disconnect();g?.disconnect();}catch{}}
function effectAllowed(kind,preview=false){const q=settings();if(activeAlarm()&&!activeAlarm().silenced||pauseReminderAudio||pauseReminderSource||pauseReminderInterval!==null||bossCueSource||previewAudio||previewToneNodes.length)return false;
 const paper=["write","erase","page","bookOpen","bookClose","newNote"].includes(kind);
 if(paper)return Number(q.diaryVolume)>0&&(preview||q.diarySounds!==false&&(kind==="write"?q.diaryWrite!==false:kind==="erase"?q.diaryErase!==false:q.diaryPages!==false));
 return Number(q.interactionVolume)>0&&(preview||q.interactionSounds===true&&(kind==="navigation"?q.interactionNavigation===true:kind==="focus"?q.interactionTasks!==false:kind==="habit"?q.interactionHabits!==false:kind==="day"?q.interactionTasks!==false:q.interactionTimer!==false));}
function effectBuffer(ctx,kind,preset){const paper=["write","erase","page","bookOpen","bookClose","newNote"].includes(kind);const duration=kind==="write"?.16:kind==="erase"?.23:kind==="newNote"?.28:kind==="bookOpen"?.49:kind==="bookClose"?.34:paper?.43:kind==="day"?.36:.16;const rate=ctx.sampleRate||22050,b=ctx.createBuffer(1,Math.ceil(rate*duration),rate),d=b.getChannelData(0);let smooth=0,slow=0;const freqs={start:[392,587],pause:[494,330],resume:[440,660],finish:[523,784],focus:[660,880],habit:[523,660],day:[392,523,659],navigation:[440]}[kind]||[440];
 for(let i=0;i<d.length;i++){const t=i/rate,p=t/duration,env=Math.sin(Math.PI*p)**1.6;
 if(paper){const w=Math.random()*2-1;smooth=.76*smooth+.24*w;slow=.96*slow+.04*w;const scratch=kind==="write"?(w-smooth)*.42+smooth*.25:kind==="erase"?smooth*.8+slow*.7:(w*.32+smooth*.65);const texture=kind==="erase"?.45+.55*Math.abs(Math.sin(t*94)):kind==="write"?.55+.45*Math.sin(t*180+slow*2)**2:kind==="bookClose"?.4+.6*p:kind==="bookOpen"?.9-.4*p:.72+.28*Math.sin(t*37);d[i]=scratch*env*texture;}
 else{const j=Math.min(freqs.length-1,Math.floor(p*freqs.length)),f=freqs[j]*(preset==="soft"?.8:preset==="digital"?1.25:1),osc=Math.sin(2*Math.PI*f*t);d[i]=(preset==="digital"?osc*.65+Math.sin(2*Math.PI*f*2*t)*.18:preset==="space"?osc*.65+Math.sin(2*Math.PI*f*1.5*t)*.12:osc*.7)*env;}}
 return b;}
function playEffect(kind,preview=false){if(!effectAllowed(kind,preview))return false;const paper=["write","erase","page","bookOpen","bookClose","newNote"].includes(kind),at=clock();if(!preview&&effectKind===kind&&at-effectLast<(kind==="write"?115:kind==="erase"?145:90))return false;
 stopEffect();stopBossTrack();effectKind=kind;effectLast=at;const token=effectToken;audioUnlock();if(!audioContext)return false;const ctx=audioContext;const run=()=>{if(token!==effectToken||!effectAllowed(kind,preview)||clock()-at>300)return;try{const q=settings(),s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=effectBuffer(ctx,kind,q.interactionPreset);g.gain.value=(paper?.5:.32)*Number(paper?q.diaryVolume:q.interactionVolume)/100;s.connect(g);g.connect(ctx.destination);effectSource=s;effectGain=g;s.onended=()=>{try{s.disconnect();g.disconnect();}catch{}if(effectSource===s){effectSource=null;effectGain=null;}};s.start();}catch{}};
 if(ctx.state==="suspended")ctx.resume?.().then(run).catch(()=>{});else run();return true;}
function stopDiaryEffect(){if(["write","erase","page","bookOpen","bookClose","newNote"].includes(effectKind))stopEffect();}

function stopBossTrack(){try{bossSource?.stop();bossSource?.disconnect();bossGain?.disconnect();}catch{}bossSource=null;bossGain=null;}
function bossBuffer(loop){const rate=audioContext.sampleRate||22050,seconds=loop?8:2.4,b=audioContext.createBuffer(1,Math.round(rate*seconds),rate),d=b.getChannelData(0),notes=[130.81,130.81,196,155.56,130.81,196,174.61,130.81];for(let i=0;i<d.length;i++){const t=i/rate,beat=Math.floor(t/.5),p=t%.5,f=notes[beat%notes.length];d[i]=(.38*Math.sin(2*Math.PI*f*t)+.13*Math.sin(2*Math.PI*f*2*t))*Math.min(1,p*25)*Math.max(0,1-p/.43)+.12*Math.sin(2*Math.PI*65*t)*Math.max(0,1-p/.09);}return b;}
function stopBossCue(){const s=bossCueSource;bossCueSource=null;if(s)try{s.stop();s.disconnect();}catch{}}
function commandBuffer(){const rate=audioContext.sampleRate||22050,seconds=1.25,b=audioContext.createBuffer(1,Math.ceil(rate*seconds),rate),d=b.getChannelData(0);for(let i=0;i<d.length;i++){const t=i/rate,p=t/seconds,phase=2*Math.PI*(105*t+60*t*t+12*Math.sin(2*Math.PI*1.4*t));const env=Math.min(1,t*12)*Math.pow(Math.max(0,1-p),.8);const pulse=.65+.35*Math.sin(2*Math.PI*3*t);d[i]=(.45*Math.sin(phase)+.18*Math.sin(phase*2)+.12*Math.sin(2*Math.PI*58*t))*env*pulse;}return b;}
function bossCue(intervention=false){if(activeAlarm()||pauseReminderAudio||pauseReminderSource||pauseReminderInterval!==null||(!intervention&&timing.active?.phase==="paused"))return;stopEffect();stopPreview();audioUnlock();try{if(!audioContext)return;stopBossCue();stopBossTrack();const s=audioContext.createBufferSource(),g=audioContext.createGain();s.buffer=intervention?commandBuffer():bossBuffer(false);g.gain.value=.6*Number(settings().bossVolume)/100;s.connect(g);g.connect(audioContext.destination);bossCueSource=s;s.onended=()=>{try{s.disconnect();g.disconnect();}catch{}if(bossCueSource===s)bossCueSource=null;};s.start();}catch{}}
function syncBossTrack(){const e=root.evolution?.settings,enabled=heldAt()===null&&e?.mentorEnabled!==false&&e?.strictness==="hard"&&e?.bossTrack===true&&timing.active?.phase==="running"&&!activeAlarm()&&!bossCueSource&&!effectSource&&!previewAudio&&!previewToneNodes.length&&Number(settings().bossVolume)>0;if(!enabled){stopBossTrack();return;}if(bossSource){if(bossGain)bossGain.gain.value=.45*Number(settings().bossVolume)/100;return;}if(!audioContext||audioContext.state!=="running")return;try{bossSource=audioContext.createBufferSource();bossGain=audioContext.createGain();bossSource.buffer=bossBuffer(true);bossSource.loop=true;bossGain.gain.value=.45*Number(settings().bossVolume)/100;bossSource.connect(bossGain);bossGain.connect(audioContext.destination);bossSource.start();}catch{stopBossTrack();}}
function stopPreview(){if(previewAudio){try{previewAudio.pause();previewAudio.currentTime=0;}catch{}previewAudio=null;}for(const n of previewToneNodes){try{n.stop();n.disconnect();}catch{}}previewToneNodes=[];}
function previewSelected(which){if(activeAlarm())return C.notify("Dispense o alarme ativo antes de testar.");if(timing.active?.phase==="paused")return C.notify("Retome o estudo ou encerre a pausa antes de testar.");audioUnlock();stopEffect();stopPreview();stopBossTrack();stopBossCue();const q=settings(),selected=q[which+"Sound"];if(selected==="none")return C.notify("Som desativado.");const data=selected==="orbita"?presetSound:selected==="custom"?q[which+"Upload"]:null;if(data){const a=new Audio(data);previewAudio=a;a.volume=Math.max(0,Math.min(1,Number(q.volume)/100));a.addEventListener("ended",()=>{if(previewAudio===a)previewAudio=null;},{once:true});a.play()?.catch(()=>{if(previewAudio===a){stopPreview();C.notify("Áudio indisponível. Selecione outro arquivo ou toque novamente.");}});}else if(selected==="custom")C.notify("Importe um áudio para testar.");else tone(selected,true);}
function resetSound(which){const q=settings();for(const suffix of ["Upload","UploadName","UploadSeconds","UploadBytes"])delete q[which+suffix];q[which+"Sound"]=which==="finish"?"orbita":"digital";stopPreview();persist();C.render();}

function tone(kind,preview=false){
 if(kind==="none"||settings().volume===0)return;
 if(kind==="orbita"){try{const a=new Audio(presetSound);a.volume=Math.max(0,Math.min(1,Number(settings().volume)/100));a.play()?.catch(()=>{});}catch{}return;}
 const data=settings()[kind==="__pause"?"pauseUpload":"finishUpload"];
 if(kind==="custom"&&data){
  try{const audio=new Audio(data);audio.volume=Math.max(0,Math.min(1,Number(settings().volume)/100));audio.play().catch(()=>{});}catch{}return;
 }
 try{
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx)return;
  audioContext=audioContext||new AudioCtx();
  audioContext.resume?.().catch(()=>{});
  const now=audioContext.currentTime;
  const freqs=kind==="digital"?[784,784,784]:kind==="soft"?[440,554]:[523,659,784];
  freqs.forEach((freq,i)=>{
   const oscillator=audioContext.createOscillator(),gain=audioContext.createGain(),start=now+i*.18;
   oscillator.type=kind==="digital"?"square":"sine";
   oscillator.frequency.value=freq;
   gain.gain.setValueAtTime(.0001,start);
   gain.gain.exponentialRampToValueAtTime(Math.max(.001,Number(settings().volume)/100*.12),start+.025);
   gain.gain.exponentialRampToValueAtTime(.0001,start+.16);
   oscillator.connect(gain);gain.connect(audioContext.destination);if(preview)previewToneNodes.push(oscillator);oscillator.onended=()=>{try{oscillator.disconnect();gain.disconnect();}catch{}previewToneNodes=previewToneNodes.filter(n=>n!==oscillator);};oscillator.start(start);oscillator.stop(start+.18);
  });
 }catch{}
}
// Lembrete opt-in que acompanha a pausa, sem interferir no alarme de meta.
function stopPauseReminder(){
 if(pauseReminderSource){try{pauseReminderSource.stop();pauseReminderSource.disconnect();}catch{}pauseReminderSource=null;}
 if(pauseReminderGain){try{pauseReminderGain.disconnect();}catch{}pauseReminderGain=null;}
 if(pauseReminderInterval!==null){if(typeof clearInterval==="function")clearInterval(pauseReminderInterval);pauseReminderInterval=null;}
 if(pauseReminderAudio){try{pauseReminderAudio.pause();pauseReminderAudio.currentTime=0;}catch{}pauseReminderAudio=null;}
}
function pauseSynthLoop(manual=false){
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
 try{
  audioUnlock();audioContext=audioContext||new AC();
  const rate=audioContext.sampleRate||22050,buffer=audioContext.createBuffer(1,Math.round(rate*(manual?5:1.5)),rate),samples=buffer.getChannelData(0),selected=settings().pauseSound;
  const freq=selected==="soft"?440:selected==="bell"?659:784;
  for(let i=0;i<samples.length;i++){const t=i/rate,part=manual?t:t%0.5;if(part<.16)samples[i]=Math.sin(2*Math.PI*freq*t)*Math.min(1,part*60)*Math.max(0,1-part/.16)*.35;}
  pauseReminderSource=audioContext.createBufferSource();pauseReminderSource.buffer=buffer;pauseReminderSource.loop=true;
  pauseReminderGain=audioContext.createGain();pauseReminderGain.gain.value=Math.max(0,Math.min(1,Number(settings().volume)/100));
  pauseReminderSource.connect(pauseReminderGain);pauseReminderGain.connect(audioContext.destination);pauseReminderSource.start();return true;
 }catch{return false;}
}
function startPauseReminder(){
 stopPauseReminder();
 if(activeAlarm()&&!activeAlarm().silenced)return;
 if(heldAt()!==null||timing.active?.phase!=="paused"||pauseReminderSilenced||timing.active.pauseSoundSilenced)return;
 const mode=settings().pauseReminderMode;
 if(mode==="off"||Number(settings().volume)===0)return;
 stopEffect();stopBossTrack();stopBossCue();
 if(mode==="manual"){
  // Single short beep, then silence until the next five-second cycle.
  if(!pauseSynthLoop(true))C.notify("O navegador não disponibilizou o áudio do apito.");
  return;
 }
 if(mode==="interval"){
  tone("digital");
  pauseReminderInterval=setInterval(()=>{
   if(timing.active?.phase!=="paused"){stopPauseReminder();return;}
   tone("digital");
  },Math.max(5,Number(settings().pauseIntervalSeconds)||20)*1000);
  return;
 }
 if(mode==="continuous"){
  audioUnlock();
  if(["digital","soft","bell"].includes(settings().pauseSound)&&pauseSynthLoop())return;
  try{
   const source=settings().pauseSound==="custom"&&settings().pauseUpload?settings().pauseUpload:presetSound;
   const audio=new Audio(source);
   audio.loop=true;audio.volume=Math.max(0,Math.min(1,Number(settings().volume)/100));
   pauseReminderAudio=audio;
   audio.play()?.catch(()=>{if(pauseReminderAudio!==audio)return;pauseReminderAudio=null;if(!pauseSynthLoop())C.notify("O navegador bloqueou o som. Desative e reative no menu de pausa.");});
  }catch{C.notify("Não foi possível iniciar o lembrete sonoro da pausa.");}
 }
}
function silencePauseReminder(){
 pauseReminderSilenced=true;if(timing.active?.phase==="paused")timing.active.pauseSoundSilenced=true;
 stopPauseReminder();persist();C.render();C.notify("Lembrete silenciado. O cronômetro continua pausado.");
}
function replayPauseReminder(){
 pauseReminderSilenced=false;if(timing.active?.phase==="paused")timing.active.pauseSoundSilenced=false;
 audioUnlock();startPauseReminder();persist();C.render();
}
// Alarme persistente e independente da navegação: não ocupa espaço quando inativo.
function stopAlarmAudio(){
 if(alarmAudio){try{alarmAudio.pause();alarmAudio.currentTime=0;}catch{}alarmAudio=null;}
 if(alarmSource){try{alarmSource.stop();alarmSource.disconnect();}catch{}alarmSource=null;}
 if(alarmGain){try{alarmGain.disconnect();}catch{}alarmGain=null;}
}
function alarmIdleLimit(){return Math.max(0,Number(settings().alarmIdleMinutes)||0)*60000;}
function stopAlarmTimeout(){if(alarmTimeout!==null){clearTimeout(alarmTimeout);alarmTimeout=null;}}
function autoSilenceAlarm(){
 const a=activeAlarm(),limit=alarmIdleLimit();
 if(!a||a.silenced||!limit)return false;
 const reference=Math.max(Number(a.raisedAt)||0,Number(a.lastInteractionAt)||0);
 if(clock()-reference<limit)return false;
 stopAlarmAudio();stopAlarmTimeout();a.silenced=true;a.autoSilenced=true;
 if(!a.demo)persist();
 renderAlarm();return true;
}
function scheduleAlarmTimeout(){
 stopAlarmTimeout();
 const a=activeAlarm(),limit=alarmIdleLimit();
 if(!a||a.silenced||!limit)return;
 const reference=Math.max(Number(a.raisedAt)||clock(),Number(a.lastInteractionAt)||0);
 alarmTimeout=setTimeout(()=>{alarmTimeout=null;if(!autoSilenceAlarm())scheduleAlarmTimeout();},Math.max(0,limit-(clock()-reference))+10);
}
function autoPauseForInactivity(){
 const a=timing.active,r=activeRecord(),limit=Number(settings().autoPauseMinutes)*60000;
 if(!a||!r||heldAt()!==null||a.phase!=="running"||!limit||!Number.isFinite(limit)||r.overtimeConfirmed)return false;
 // A meta é um período protegido: a falta de cliques enquanto o usuário
 // estuda no caderno NÃO é inatividade que possa interromper a sessão.
 const goal=Math.max(1,Number(r.goalMin)||90)*60000;
 const accumulated=Math.max(0,Number(r.studyMs)||0);
 const remaining=Math.max(0,goal-accumulated);
 const goalAt=Number(a.since)+remaining;
 if(!Number.isFinite(goalAt)||clock()<goalAt+limit)return false;
 // Somente o excedente da meta pode ser interrompido. Interações posteriores
 // ao fim da meta reiniciam a tolerância de esquecimento.
 const last=Number(a.lastInteractionAt)||Number(a.since)||clock();
 const cutoff=Math.max(goalAt+limit,last+limit);
 if(clock()<cutoff)return false;
 r.studyMs=studyMs(r,cutoff);
 r.corrections||(r.corrections=[]);
 r.corrections.push({type:"auto_idle_pause",registeredAt:clock(),effectiveAt:cutoff});
 timing.active={sessionId:a.sessionId,phase:"idle",since:cutoff,idleStartedAt:cutoff,lastInteractionAt:last,alertIndex:0};
 idleSelection=null;
 // Uma aba suspensa pode saltar diretamente da meta à interrupção. Entregar
 // o aviso pendente sem recriar o alarme já dispensado ou silenciado.
 if(!r.goalNotified){
  r.goalNotified=true;persist();
  alertUser("Contagem interrompida após a meta. Confira o tempo adicional.","finish");
 }else if(timing.alarm)renderAlarm();
 persist();C.render();C.notify("Possível esquecimento após a meta: o excedente foi interrompido. O estudo planejado foi preservado.");
 return true;
}
function confirmOvertime(){
 const a=timing.active,r=activeRecord();
 if(a?.phase==="idle"){reviewIdle();return;}
 if(!a||!r||a.phase!=="running")return;
 r.overtimeConfirmed=true;
 r.corrections||(r.corrections=[]);
 r.corrections.push({type:"overtime_confirmed",registeredAt:clock()});
 persist();
 if(timing.alarm)dismissAlarm();
 C.render();
}
function resumeIdle(include=false){
 const a=timing.active,r=activeRecord();
 if(!a||!r||a.phase!=="idle")throw Error("Não existe interrupção automática para retomar.");
 editableRecord(a.sessionId,true);
 const at=timerNow(),p=idlePlan(r,a,at,include===true?idleSpans(r,a,at).total:0);
 settleIdle(r,p,"running");
 noteEdit(r,"auto_idle_resumed",{excludedMs:p.total-p.amount,creditedMs:p.amount});
 timing.active={sessionId:a.sessionId,phase:"running",since:at,lastInteractionAt:at,alertIndex:0};
 idleSelection=null;
 if(timing.alarm)dismissAlarm();
 persist();C.render();tick();
}
function noteActivity(){
 autoPauseForInactivity();
 activityAt=clock();inactivityPrompt=false;
 const active=timing.active;
 if(active?.phase==="running"){
  active.lastInteractionAt=activityAt;
  // Preservar o limite após recarga, sem salvar a cada tecla.
  if(activityAt-lastActivityPersist>=15000){lastActivityPersist=activityAt;persist();}
 }
 const a=activeAlarm();
 if(a&&!a.silenced){a.lastInteractionAt=activityAt;if(!a.demo)persist();scheduleAlarmTimeout();}
}
function alarmSound(which){
 const key=which==="pause"?"pauseSound":"finishSound";
 const selected=settings()[key];
 const loop=which==="pause"?settings().loopPause:settings().loopFinish;
 stopAlarmAudio();stopPreview();stopBossTrack();stopBossCue();stopEffect();stopPauseReminder();
 if(selected==="none"||Number(settings().volume)===0)return;
 if(selected==="custom"||selected==="orbita"){
  const data=selected==="orbita"?presetSound:settings()[which==="pause"?"pauseUpload":"finishUpload"];
  if(!data){tone("digital");return;}
  try{
   const audio=new Audio(data);
   // Não utilizar loop nativo infinito quando há limite de inatividade:
   // assim, mesmo que o navegador suspenda temporariamente timers, o áudio
   // para no fim do ciclo em vez de tocar durante horas.
   const bounded=alarmIdleLimit()>0;
   audio.loop=!!loop&&!bounded;
   if(loop&&bounded)audio.addEventListener("ended",()=>{
    if(alarmAudio!==audio)return;
    const active=activeAlarm(),limit=alarmIdleLimit();
    if(!active||active.silenced||!limit||clock()-Math.max(Number(active.raisedAt)||0,Number(active.lastInteractionAt)||0)>=limit){autoSilenceAlarm();return;}
    try{audio.currentTime=0;audio.play()?.catch(()=>{});}catch{}
   });
   audio.volume=Math.max(0,Math.min(1,Number(settings().volume)/100));
   alarmAudio=audio;
   const playing=audio.play();
   if(playing?.catch)playing.catch(()=>{if(alarmAudio===audio&&activeAlarm()&&!activeAlarm().silenced){stopAlarmAudio();C.notify("Não foi possível reproduzir o áudio. Toque em Reproduzir som no aviso.");}});
  }catch{C.notify("Não foi possível reproduzir o arquivo de áudio. Confira o formato.");}
  return;
 }
 if(!loop){tone(selected);return;}
 try{
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return;
  audioContext=audioContext||new AC();
  const rate=audioContext.sampleRate||22050,seconds=2.4;
  const buffer=audioContext.createBuffer(1,Math.round(rate*seconds),rate);
  const samples=buffer.getChannelData(0);
  const notes=selected==="digital"?[[0,784,.2],[.35,784,.2],[.7,784,.2]]:selected==="soft"?[[0,440,.29],[.35,554,.38]]:[[0,523,.3],[.34,659,.3],[.68,784,.45]];
  for(const [begin,freq,len] of notes){
   const start=Math.round(begin*rate),limit=Math.min(samples.length,Math.round((begin+len)*rate));
   for(let i=start;i<limit;i++){
    const elapsed=(i-start)/rate,decay=Math.pow(Math.max(0,1-elapsed/len),2),attack=Math.min(1,elapsed*85);
    const wave=selected==="digital"?Math.sign(Math.sin(2*Math.PI*freq*elapsed)):Math.sin(2*Math.PI*freq*elapsed);
    samples[i]+=wave*attack*decay*.45;
   }
  }
  alarmSource=audioContext.createBufferSource();
  alarmSource.buffer=buffer;alarmSource.loop=true;
  alarmGain=audioContext.createGain();
  alarmGain.gain.value=Math.max(0,Math.min(1,Number(settings().volume)/100))*.5;
  alarmSource.connect(alarmGain);alarmGain.connect(audioContext.destination);
  const source=alarmSource;
  source.start();
  if(alarmIdleLimit()>0){
   // Prazo de segurança no próprio motor de áudio, inclusive se a aba
   // suspender os timers JavaScript em segundo plano.
   source.onended=()=>{
    if(alarmSource!==source)return;
    alarmSource=null;
    if(autoSilenceAlarm())return;
    if(activeAlarm()?.silenced===false)alarmSound(which);
   };
   source.stop(audioContext.currentTime+alarmIdleLimit()/1000);
  }
  audioContext.resume?.().catch(()=>{if(timing.alarm&&!timing.alarm.silenced)C.notify("Toque em Reproduzir som para autorizar o alarme.");});
 }catch{stopAlarmAudio();tone(selected);}
}
function visualAlert(){
 if(!settings().visual||C.state.settings?.motion===false||window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)return;
 document.body.classList.remove("s7-completion");
 void document.body.offsetWidth;
 document.body.classList.add("s7-completion");
 clearTimeout(flashTimeout);flashTimeout=setTimeout(()=>document.body.classList.remove("s7-completion"),2200);
}
function activeAlarm(){return timing.alarm||demoAlarm;}
function updateTabIndicator(){
 const a=activeAlarm();
 if(a){
  document.title=(a.demo?"🔔 TESTE DE ALARME":a.which==="pause"?"🔔 PAUSA LONGA":"🔔 TEMPO CONCLUÍDO")+" — Órbita";
  if(iconLink&&iconLink.getAttribute("href")!==alarmIcon)iconLink.setAttribute("href",alarmIcon);
 }else{
  document.title=timing.active?(timing.active.phase==="paused"?"Ⅱ PAUSADO":timing.active.phase==="idle"?"ESTUDO INTERROMPIDO":"● EM ESTUDO")+" — Órbita":titleBase;
  if(iconLink&&iconLink.getAttribute("href")!==originalIcon)iconLink.setAttribute("href",originalIcon);
 }
}
function notificationTitle(which){return which==="test"?"Órbita · Teste de alarme":which==="pause"?"Órbita · Pausa prolongada":which==="block"?"Órbita · Bloco concluído":"Órbita · Tempo de estudo concluído";}
async function systemNotification(which,message){
 const N=window.Notification;
 if(!settings().desktopNotifications||!N||N.permission!=="granted")return false;
 const title=notificationTitle(which);
 const options={body:message,icon:"./assets/icon-192.png",badge:"./assets/icon-192.png",tag:"orbita-timer-"+which,renotify:true,requireInteraction:which==="finish"||which==="test",data:{which}};
 const direct=()=>{try{const n=new N(title,options);n.onclick=()=>{window.focus?.();C.go?.("inicio");n.close();};return true;}catch{return false;}};
 try{
  if(typeof navigator!=="undefined"&&navigator.serviceWorker?.getRegistration){
   const reg=await navigator.serviceWorker.getRegistration("./");
   if(reg?.active&&typeof reg.showNotification==="function"){
    try{await reg.showNotification(title,options);return true;}catch{return direct();}
   }
  }
  return direct();
 }catch{return direct();}
}
function renderAlarm(){
 const host=$("s7-alarm-host");
 if(!host)return;
 const a=activeAlarm(),active=timing.active;
 if(!a||(!a.demo&&(!active||a.sessionId!==active.sessionId))){
  host.hidden=true;host.innerHTML="";updateTabIndicator();return;
 }
 const isPause=a.which==="pause",demo=!!a.demo,idle=!demo&&active?.phase==="idle";
 const title=demo?"Teste de alarme":idle?"Estudo interrompido":isPause?(a.message?.startsWith("Sua pausa de ")?"Pausa programada concluída":"Pausa prolongada"):"Meta de estudo atingida";
 const x=!demo?session(a.sessionId):null,name=demo?"Órbita":x?.discipline||"Sessão de estudo";
 const silence=a.silenced?'<button class="btn small ghost" data-s7="alarmReplay">▶ Reproduzir som</button>':'<button class="btn small ghost" data-s7="alarmSilence">Silenciar alarme</button>';
 const actions=demo?'<button class="btn small primary" data-s7="alarmDismiss">Encerrar teste</button>':idle?'<button class="btn small primary" data-s7="alarmReviewIdle">Revisar tempo</button>':isPause?
  '<button class="btn small primary" data-s7="alarmResume">Retomar estudo</button><button class="btn small ghost" data-s7="alarmCorrect">Corrigir horário</button><button class="btn small ghost" data-s7="alarmDismiss">Continuar pausado</button>':
  '<button class="btn small primary" data-s7="alarmContinue">Continuar estudando</button><button class="btn small ghost" data-s7="alarmFinish">Finalizar sessão</button>';
 host.hidden=false;
 host.innerHTML='<section class="s7-alarm-card '+(isPause?"s7-alarm-pause":"s7-alarm-finish")+'" role="alertdialog" aria-label="'+A(title)+'" aria-describedby="s7-alarm-desc">'+
 '<div class="s7-alarm-header"><span class="s7-alarm-symbol" aria-hidden="true">'+(isPause?"◷":"◉")+'</span><div><small>'+E(name)+'</small><h2>'+E(title)+'</h2></div><button type="button" class="s7-alarm-close" data-s7="alarmDismiss" aria-label="Dispensar aviso">×</button></div>'+
 '<p id="s7-alarm-desc">'+E(idle?"Confira o tempo não contabilizado no cronômetro.":a.message)+'</p><div class="s7-alarm-actions">'+silence+actions+'</div>'+
 (a.silenced?'<small class="s7-alarm-note">'+(a.autoSilenced?"Som desligado automaticamente por inatividade. O cronômetro não foi alterado.":"Som silenciado.")+'</small>':"")+'</section>';
 updateTabIndicator();
}
function dismissAlarm(){
 stopAlarmAudio();stopAlarmTimeout();
 if(demoAlarm)demoAlarm=null;
 else if(timing.alarm){timing.alarm=null;persist();}
 renderAlarm();if(timing.active?.phase==="paused")startPauseReminder();
}
function silenceAlarm(){
 const a=activeAlarm();if(!a)return;
 stopAlarmAudio();stopAlarmTimeout();a.silenced=true;if(!a.demo)persist();renderAlarm();
}
function replayAlarm(){
 const a=activeAlarm();if(!a)return;
 audioUnlock();a.silenced=false;a.autoSilenced=false;a.lastInteractionAt=clock();if(!a.demo)persist();renderAlarm();alarmSound(a.which);scheduleAlarmTimeout();
}
function showDemoAlarm(which="test"){
 if(timing.alarm){C.notify("Há um alarme real em andamento. Resolva-o antes de testar.");return;}
 audioUnlock();stopAlarmAudio();
 demoAlarm={demo:true,which:which==="pause"?"pause":"test",message:which==="pause"?"Exemplo de pausa prolongada.":"Teste de som e notificação. Nenhuma sessão será alterada.",silenced:false,raisedAt:clock()};
 renderAlarm();alarmSound(demoAlarm.which);scheduleAlarmTimeout();
 if(!settings().desktopNotifications||window.Notification?.permission!=="granted"){
  C.notify("Aviso ativado no Órbita. Ative as notificações do dispositivo para receber também no Windows ou Android.");
 }else void systemNotification("test","Teste do alarme do Órbita.").then(ok=>{
  if(!ok)C.notify("O navegador não conseguiu entregar a notificação do dispositivo.");
 });
}
function alertUser(message,which){
 if(which==="block"){
  stopBossTrack();stopBossCue();stopPreview();stopEffect();C.notify(message);tone(settings().finishSound==="custom"?"bell":settings().finishSound);
  void systemNotification(which,message);return;
 }
 if(!timing.active)return;
 if(timing.alarm&&timing.alarm.sessionId===timing.active.sessionId&&timing.alarm.which===which)return;
 demoAlarm=null;stopAlarmAudio();
 timing.alarm={sessionId:timing.active.sessionId,which,message,raisedAt:clock(),silenced:false,lastInteractionAt:0};
 persist();renderAlarm();
 if(which==="finish")visualAlert();
 alarmSound(which);scheduleAlarmTimeout();
 void systemNotification(which,message);
}
function makeRecord(x){
 return timing.records[x.id]|| (timing.records[x.id]={sessionId:x.id,startedAt:new Date().toISOString(),studyMs:0,pauseMs:0,pauses:[],corrections:[],lastBlockAlert:0,goalNotified:false,overtimeConfirmed:false,mode:settings().mode,goalMin:Number(x.plannedMin)||Number(settings().goalMin)||90,finishedAt:null});
}
function parseSessionPreFill(x,now=clock()){
 if(!x||record(x.id))return null;
 const rawTime=typeof x.actualTime==="string"?x.actualTime.trim():"";
 const hasTime=/^([01]\d|2[0-3]):([0-5]\d)$/.test(rawTime);
 const hasMin=x.actualMin!=null&&Number.isFinite(Number(x.actualMin))&&Number(x.actualMin)>0;
 if(!hasTime&&!hasMin)return null;
 let startAt=null,studyFromMin=0;
 if(hasTime){
  const [hh,mm]=rawTime.split(":").map(Number);
  const [yy,mo,dd]=String(x.date||C.today()).split("-").map(Number);
  let candidate=new Date(yy,mo-1,dd,hh,mm,0,0).getTime();
  if(candidate>now)candidate=new Date(yy,mo-1,dd-1,hh,mm,0,0).getTime();
  if(Number.isFinite(candidate)&&candidate<=now)startAt=candidate;
 }
 if(hasMin)studyFromMin=Math.round(Number(x.actualMin)*60000);
 if(startAt===null&&studyFromMin<=0)return null;
 const effectiveStart=startAt!==null?startAt:Math.max(0,now-studyFromMin);
 const studyMsVal=Math.max(0,now-effectiveStart);
 const conflict=findStartConflict(null,effectiveStart,now);
 return {hasTime,hasMin,timeLabel:hasTime?rawTime:"",minLabel:hasMin?Number(x.actualMin):null,startAt:effectiveStart,studyMs:studyMsVal,conflict};
}
function confirmPreFilledStart(x,info){
 const conflictHtml=info.conflict?'<p class="note s7-conflict-text">'+E(conflictError(info.conflict).message)+'</p>':"";
 const details=[];
 if(info.timeLabel)details.push("Horário informado: "+info.timeLabel);
 if(info.minLabel)details.push("Tempo registrado: "+info.minLabel+" min");
 C.openModal("Iniciar cronômetro",'<div class="section-stack">'+
 '<p class="note"><strong>'+E(x.discipline||"Sessão")+'</strong> já possui registro prévio ('+E(details.join(" · "))+').</p>'+
 '<p class="note">Se usar o início informado (<strong>'+E(momentLabel(info.startAt))+'</strong>), o cronômetro começará com <strong>'+E(fmtMs(info.studyMs))+'</strong> já estudados.</p>'+
 conflictHtml+
 '<div class="modal-footer"><button type="button" class="btn ghost" data-action="closeModal">Cancelar</button>'+
 '<button type="button" class="btn ghost" data-s7="startFresh" data-id="'+A(x.id)+'">Iniciar de agora</button>'+
 '<button type="button" class="btn primary" data-s7="startFromPrefill" data-id="'+A(x.id)+'" '+(info.conflict?"disabled":"")+'>Usar '+E(info.timeLabel||fmtMs(info.studyMs))+'</button></div></div>');
}
function start(id,opts={}){
 const x=session(id);
 if(!x||x.archived||x.status==="done"||x.status==="notdone")throw Error("Escolha uma sessão pendente ou em andamento.");
 if(x.date!==C.today())throw Error("O cronômetro só inicia sessões da data atual. Selecione o dia de hoje.");
 if(V?.isClosed?.(x.date))throw Error("Este dia já foi finalizado.");
 if(timing.active)throw Error("Já existe uma sessão ativa. Finalize-a antes de iniciar outra.");
 const prefill=!opts.ignorePrefill&&!record(id)?parseSessionPreFill(x,clock()):null;
 if(prefill&&opts.fromUi&&!opts.usePrefill){confirmPreFilledStart(x,prefill);return;}
 if(prefill&&opts.usePrefill&&prefill.conflict)throw conflictError(prefill.conflict);
 audioUnlock();
 const beforeStatus=x.status,now=clock();
 T.setSessionStatus(id,"progress",x.actualMin,x.actualTime||"");
 const r=makeRecord(x);
 if(prefill&&opts.usePrefill){
  const prevStart=r.startedAt;
  r.startedAt=new Date(prefill.startAt).toISOString();
  r.studyMs=prefill.studyMs;
  noteEdit(r,"prefilled_start_applied",{previousStart:prevStart,actualStart:r.startedAt,creditedStudyMs:prefill.studyMs,sourceTime:prefill.timeLabel||null,sourceMin:prefill.minLabel});
 }
 if(r.originalStatus===undefined)r.originalStatus=beforeStatus;
 if(r.status==="partial"&&r.finishedAt){const previousEnd=Date.parse(r.finishedAt),at=now;if(Number.isFinite(previousEnd)&&at>=previousEnd){r.mentorSegments||=[];if(!r.mentorSegments.some(e=>e.kind==="partial"&&e.at===previousEnd))r.mentorSegments.push({kind:"partial",at:previousEnd});r.mentorSegments.push({kind:"resume",at,previousEnd});}}
 r.finishedAt=null;r.overtimeConfirmed=false;
 timing.active={sessionId:id,phase:"running",since:now,lastInteractionAt:now,alertIndex:0};
 persist();C.closeModal?.();C.render();tick();playEffect("start");
}
function timedPauseModal(){
 if(timing.active?.phase!=="running")return C.notify("Inicie ou retome o estudo para programar uma pausa.");
 C.openModal("Pausa com timer",'<form id="s7-timed-pause-form" class="section-stack"><p class="note">O estudo será pausado; o alarme avisará ao final. Retome quando estiver pronto.</p><div class="field"><label>Minutos de descanso</label><input name="minutes" type="number" inputmode="numeric" min="1" max="240" value="5" required></div><div class="field"><label>Motivo (opcional)</label><input name="reason" maxlength="180" placeholder="Ex.: descanso mental"></div><div class="modal-footer"><button type="button" class="btn ghost" data-action="closeModal">Cancelar</button><button type="submit" class="btn primary">Iniciar pausa</button></div></form>');
}
function startTimedPause(minutes,reason){
 const min=Number(minutes);
 if(!Number.isInteger(min)||min<1||min>240)throw Error("Defina de 1 a 240 minutos.");
 if(timing.active?.phase!=="running")throw Error("Nenhuma sessão em estudo.");
 pause("scheduled");
 const p=activeRecord()?.pauses?.at(-1);
 if(!p)throw Error("Não foi possível iniciar a pausa.");
 p.plannedMinutes=min;p.reason=String(reason||"").trim().slice(0,180);p.restNotified=false;
 persist();C.closeModal();C.render();tick();
}
let lastHardPausePrompt=-Infinity,hardPauseNoticeKey="";
function hardEnabled(){return root.evolution?.settings?.strictness==="hard"&&root.evolution.settings.mentorEnabled!==false;}
function hardPauseEligible(r,kind="rest"){if(!hardEnabled()||kind!=="rest"||!r)return false;const studied=studyMs(r),goal=Math.max(1,Number(r.goalMin)||90)*60000;const block=(r.mode==="pomodoro"?25:r.mode==="custom"?Number(settings().blockMin)||25:goal/60000)*60000;return studied<goal&&studied<block&&clock()-lastHardPausePrompt>=180000;}
function hardPauseFeedback(r){const a=timing.active;if(!a||a.phase!=="paused"||!hardEnabled())return;lastHardPausePrompt=clock();const studied=studyMs(r),goal=Math.max(1,Number(r.goalMin)||90)*60000,remaining=Math.max(0,goal-studied);const api=window.OrbitaStage4?.inspect;api?.bossFlare?.("MISSÃO INTERROMPIDA");if(root.evolution.settings.bossInterventionSound!==false)bossCue(true);C.openModal("Interrupção antecipada",'<div class="section-stack s4-pause-command"><span class="s4-boss-identity">'+(api?.bossRobot?.("hard")||"")+'Chefe implacável</span><h3>O objetivo ainda está à sua frente.</h3><p>Você realmente quer interromper agora? Você assumiu este compromisso. Não confunda falta de vontade com incapacidade.</p><div class="row-between"><span>Realizado <strong>'+E(duration(studied))+'</strong></span><span>Restante <strong>'+E(duration(remaining))+'</strong></span></div><div class="s4-pause-progress"><i style="width:'+Math.max(0,Math.min(100,studied/goal*100))+'%"></i></div><p class="note">Seu cronômetro já está pausado. Se precisar descansar, mantenha a pausa. Se estiver pronto, retome a missão.</p></div>','<button class="btn ghost" data-action="closeModal">Manter pausa</button><button class="btn primary s4-boss-command" data-s7="hardResume">Retomar missão</button>');}
function hardPauseTick(a,r){if(!hardEnabled()||a?.phase!=="paused"||!r||document.hidden)return false;const p=r.pauses?.at(-1);if(!p)return false;const planned=Number(p.plannedMinutes)||(r.mode==="pomodoro"?5:r.mode==="custom"?Number(settings().restMin)||5:Number(settings().pauseMinutes)||10);if(pausedElapsed(a)<(planned+5)*60000)return false;const key=a.sessionId+":"+a.since;if(hardPauseNoticeKey===key||p.hardNoticeAt)return false;hardPauseNoticeKey=key;p.hardNoticeAt=clock();persist();const api=window.OrbitaStage4?.inspect;api?.bossFlare?.("É GUERRA!");if(root.evolution.settings.bossInterventionSound!==false)bossCue(true);C.notify("É GUERRA! É GUERRA! É GUERRA! O tempo previsto passou. Retome a missão quando estiver pronto.");return true;}
function pause(kind="rest",intervene=false){
 const a=timing.active,r=activeRecord();
 if(!a||!r||a.phase!=="running")throw Error("Não há estudo em andamento.");
 const challenge=intervene&&hardPauseEligible(r,kind);const at=clock();r.studyMs=studyMs(r,at);
 r.pauses.push({startedAt:at,endedAt:null,kind,corrected:false});
 timing.active={sessionId:a.sessionId,phase:"paused",since:at,alertIndex:0};
 pauseReminderSilenced=false;audioUnlock();startPauseReminder();
 persist();C.render();tick();playEffect("pause");if(challenge)hardPauseFeedback(r);
}
function resume(){
 const a=timing.active,r=activeRecord();
 if(!a||!r||a.phase!=="paused")throw Error("Não há pausa para retomar.");
 stopBossCue();
 stopPauseReminder();pauseReminderSilenced=false;
 audioUnlock();
 const at=clock();r.pauseMs=pauseMs(r,at);
 if(r.pauses.length&&r.pauses.at(-1).endedAt===null)r.pauses.at(-1).endedAt=at;
 timing.active={sessionId:a.sessionId,phase:"running",since:at,lastInteractionAt:at,alertIndex:0};
 if(timing.alarm?.which==="pause")dismissAlarm();
 persist();C.render();tick();playEffect("resume");
}
// P adds five minutes without restarting the actual pause or recording study time.
function extendKeyboardPause(){
 const a=timing.active;
 if(!a||a.phase==="idle")return false;
 if(a.phase==="running"){startTimedPause(5,"");return true;}
 const p=activeRecord()?.pauses?.at(-1);if(!p||p.endedAt!==null)return false;
 const elapsed=Math.max(0,pausedElapsed(a)/60000);
 const next=Math.max(Number(p.plannedMinutes)||0,Math.ceil(elapsed))+5;
 if(next>240){C.notify("Limite de duração da pausa atingido.");return true;}
 p.kind="scheduled";p.plannedMinutes=next;p.restNotified=false;
 if(timing.alarm?.which==="pause")dismissAlarm();
 persist();C.render();tick();return true;
}
function keyboard(command){
 const a=timing.active;
 try{
 if(command==="m"){const alarm=activeAlarm();if(!alarm)return false;alarm.silenced?replayAlarm():silenceAlarm();return true;}
 if(command==="t"){if(!a)return false;const x=session(a.sessionId);if(x&&C.state.date!==x.date){C.state.date=x.date;C.save();}C.go("inicio");document.querySelector?.(".s7-timer")?.scrollIntoView?.({block:"nearest"});return true;}
 if(command==="p")return extendKeyboardPause();
 if(command==="f"){if(!a||a.phase==="idle")return false;finishChoices();return true;}
 if(command==="toggle"){if(!a)return false;if(a.phase==="idle")return false;a.phase==="paused"?resume():pause("rest",true);return true;}
 if(command==="timed"){if(a?.phase!=="running")return false;timedPauseModal();return true;}
 if(command==="start"){
  if(a||C.state.date!==C.today())return false;
  const buttons=Array.from(document.querySelectorAll?.('#view [data-s7="start"]:not([disabled])')||[]);
  const ids=[...new Set(buttons.map(b=>b.dataset.id))].filter(id=>{const x=session(id);return x&&x.date===C.today()&&!x.archived&&["pending","progress"].includes(x.status)&&!V?.isClosed?.(x.date);});
  if(ids.length===1){start(ids[0]);return true;}
  if(ids.length>1){C.openModal("Escolher sessão",'<div class="section-stack">'+ids.map(id=>'<button class="btn ghost" data-s7-key-start="'+A(id)+'">'+E(session(id)?.discipline||"Estudo")+(session(id)?.topic?' · '+E(session(id).topic):"")+'</button>').join("")+'</div>');return true;}
 }
 }catch(err){C.notify(err.message);return true;}
 return false;
}
document.addEventListener("click",e=>{const b=e.target?.closest?.("[data-s7-key-start]");if(!b)return;e.preventDefault();try{C.closeModal();start(b.dataset.s7KeyStart);}catch(err){C.notify(err.message);}});
function changePause(kind){
 if(timing.active?.phase!=="paused")return;
 const p=activeRecord()?.pauses?.at(-1);
 if(p&&p.endedAt===null){p.kind=kind;persist();C.render();}
}
function correction(timestamp){
 const a=timing.active,r=activeRecord(),at=Number(timestamp),now=timerNow();
 if(!a||!r||!["running","paused"].includes(a.phase)||!Number.isFinite(at)||at<a.since||at>now)throw Error("Escolha um horário entre a última mudança e o momento atual.");
 editableRecord(a.sessionId,true);snapshotUndo([a.sessionId]);
 if(a.phase==="paused"){
  r.pauseMs+=at-a.since;
  const p=r.pauses.at(-1);
  if(p&&p.endedAt===null){p.endedAt=at;p.corrected=true;}
  r.corrections.push({type:"resume",registeredAt:now,effectiveAt:at,previousExpectedAt:now});
  timing.active={sessionId:a.sessionId,phase:"running",since:at,lastInteractionAt:at,alertIndex:0};
 }else{
  r.studyMs+=at-a.since;
  r.pauses.push({startedAt:at,endedAt:null,kind:"other",corrected:true});
  r.corrections.push({type:"pause",registeredAt:now,effectiveAt:at,previousExpectedAt:now});
  timing.active={sessionId:a.sessionId,phase:"paused",since:at,alertIndex:0};
 }
 if(timing.alarm?.which==="pause"&&timing.active?.phase==="running")dismissAlarm();
 persist();C.closeModal();C.render();tick();C.notify("Horário corrigido. A alteração ficou registrada no histórico.");
}
function partialAvailable(r,at=timerNow()){return !!r&&studyMs(r,at)<Math.max(1,Number(r.goalMin)||90)*60000;}
function finish(done,correctedEnd=null,includeIdle=false,idleDecisionAt=null){
 const a=timing.active,r=activeRecord(),x=a&&session(a.sessionId);
 if(!a||!r||!x)throw Error("Sessão ativa não encontrada.");
 if(V?.isClosed?.(x.date))throw Error("O dia já está fechado.");
 autoPauseForInactivity();
 const current=timing.active;
 const at=correctedEnd===null?(current.phase==="idle"&&idleDecisionAt!==null?idleDecisionAt:timerNow()):Number(correctedEnd);
 if(!Number.isFinite(at)||at<current.since||at>timerNow())throw Error("Escolha um horário de encerramento no período atual.");
 const idle=current.phase==="idle"?idlePlan(r,current,at,includeIdle===true?idleSpans(r,current,at).total:0):null;
 const studied=idle?idle.totals.study:studyMs(r,at),paused=pauseMs(r,at);
 if(!done&&!partialAvailable(r,at))throw Error("Meta atingida. Conclua a sessão.");
 if(studied<1000&&!window.confirm("Menos de um segundo de estudo registrado. Encerrar mesmo assim?"))return;
 stopPauseReminder();pauseReminderSilenced=false;
 // Capture the live interval before the final status advances the cycle.
 if(done)window.OrbitaUndo?.captureFinish(correctedEnd===null?at:timerNow());
 // A etapa do ciclo somente avança após conclusão confirmada.
 T.setSessionStatus(x.id,done?"done":"progress",studied?Math.max(1,Math.round(studied/60000)):null,x.actualTime||"");
 r.studyMs=studied;r.pauseMs=paused;
 if(idle){settleIdle(r,idle,"finished");idleSelection=null;}
 if(a.phase==="paused"&&r.pauses.at(-1)?.endedAt===null)r.pauses.at(-1).endedAt=at;
 if(correctedEnd!==null)noteEdit(r,"end_corrected",{effectiveAt:at,previousExpectedAt:timerNow()});
 r.finishedAt=new Date(at).toISOString();r.status=done?"done":"partial";r.recordedActualMin=x.actualMin;
 if(!done){r.mentorSegments||=[];if(!r.mentorSegments.some(e=>e.kind==="partial"&&e.at===at))r.mentorSegments.push({kind:"partial",at});}
 timing.active=null;
 if(timing.alarm)dismissAlarm();
 persist();if(document.querySelector?.('#modal-host [data-s7="finish"],#modal-host [data-s7="finishIdle"]'))C.closeModal();C.render();tick();playEffect("finish");C.notify(done?"Sessão concluída e tempo registrado.":"Tempo parcial salvo; a etapa do ciclo não avançou.");
}
function correctRestMinutes(minutes,seconds=0){
 const a=timing.active,r=activeRecord();
 if(!a||!r||a.phase!=="paused")throw Error("É necessário estar com o cronômetro pausado.");
 const restMs=Math.round(Number(minutes)*60000+Number(seconds)*1000),at=timerNow(),elapsed=at-a.since;
 if(!Number.isFinite(restMs)||restMs<0||!Number.isInteger(Number(minutes))||!Number.isInteger(Number(seconds))||Number(seconds)<0||Number(seconds)>59||restMs>elapsed)throw Error("O descanso real não pode ultrapassar o tempo da pausa.");
 const studyAdded=elapsed-restMs,p=r.pauses?.at(-1);
 if(!p||p.endedAt!==null)throw Error("Não foi possível localizar a pausa atual.");
 r.pauseMs=(Number(r.pauseMs)||0)+restMs;
 r.studyMs=(Number(r.studyMs)||0)+studyAdded;
 p.endedAt=a.since+restMs;p.corrected=true;p.actualRestMs=restMs;
 r.corrections.push({type:"simplified_rest",registeredAt:at,originalPauseMs:elapsed,actualRestMs:restMs,studyAddedMs:studyAdded});
 timing.active={sessionId:a.sessionId,phase:"running",since:at,lastInteractionAt:at,alertIndex:0};
 if(timing.alarm?.which==="pause")dismissAlarm();
 persist();C.closeModal();C.render();tick();C.notify("Pausa corrigida: "+duration(restMs)+" de descanso e "+duration(studyAdded)+" transferidos para estudo.");
}
function allocationMs(minutes,seconds,label){
 const min=Number(minutes),sec=Number(seconds);
 if(!Number.isInteger(min)||min<0||!Number.isInteger(sec)||sec<0||sec>59)throw Error("Confira minutos e segundos de "+label+".");
 return min*60000+sec*1000;
}
function allocationRemaining(elapsed,study,rest){
 if(study<0||rest<0||study+rest>elapsed)throw Error("Estudo e descanso não podem ultrapassar o período registrado.");
 return elapsed-study-rest;
}
function reallocateCurrent(studyMinutes,studySeconds,restMinutes,restSeconds,nextPhase){
 const a=timing.active,r=activeRecord(),at=timerNow();
 if(!a||!r)throw Error("Não há cronômetro ativo.");
 const x=session(a.sessionId);
 if(!x||V?.isClosed?.(x.date)||root.evolution?.closed?.[x.date])throw Error("O dia já foi finalizado.");
 if(!["running","paused"].includes(nextPhase))throw Error("Escolha se o cronômetro continuará estudando ou pausado.");
 const elapsed=Math.max(0,at-a.since),studying=allocationMs(studyMinutes,studySeconds,"estudo"),resting=allocationMs(restMinutes,restSeconds,"descanso");
 const ignored=allocationRemaining(elapsed,studying,resting);
 const p=a.phase==="paused"?r.pauses?.at(-1):null;
 if(a.phase==="paused"&&(!p||p.endedAt!==null))throw Error("A pausa atual não foi encontrada.");
 snapshotUndo([a.sessionId]);
 if(a.phase==="paused"){
  if(resting===0)r.pauses.pop();
  else{p.endedAt=p.startedAt+resting;p.corrected=true;p.allocationOnly=true;}
 }else if(resting>0){
  const start=a.since+studying;
  r.pauses.push({startedAt:start,endedAt:start+resting,kind:"rest",corrected:true,allocationOnly:true});
 }
 r.studyMs=(Number(r.studyMs)||0)+studying;
 r.pauseMs=(Number(r.pauseMs)||0)+resting;
 r.unaccountedMs=(Number(r.unaccountedMs)||0)+ignored;
 r.corrections||(r.corrections=[]);
 r.corrections.push({type:"time_reallocated",registeredAt:at,phaseBefore:a.phase,phaseAfter:nextPhase,elapsedMs:elapsed,studyMs:studying,restMs:resting,unaccountedMs:ignored});
 if(nextPhase==="paused")r.pauses.push({startedAt:at,endedAt:null,kind:"rest",corrected:true});
 timing.active={sessionId:a.sessionId,phase:nextPhase,since:at,alertIndex:0};
 if(timing.alarm)dismissAlarm();
 persist();C.closeModal();C.render();tick();
 C.notify("Período corrigido. Estudo: "+fmtMs(studying)+"; descanso: "+fmtMs(resting)+"; desconsiderado: "+fmtMs(ignored)+".");
}
// Corrige os totais de toda a sessão, não apenas o último segmento.
function correctSessionTotals(studyMinutes,restMinutes,nextPhase){
 const a=timing.active,r=activeRecord(),at=timerNow();
 if(!a||!r)throw Error("Não há cronômetro ativo.");
 const x=session(a.sessionId);
 if(!x||V?.isClosed?.(x.date)||root.evolution?.closed?.[x.date])throw Error("Este dia já está finalizado.");
 if(!["running","paused"].includes(nextPhase))throw Error("Escolha como continuar o cronômetro.");
 const study=Number(studyMinutes),rest=Number(restMinutes);
 if(!Number.isInteger(study)||study<0||!Number.isInteger(rest)||rest<0)throw Error("Informe apenas minutos inteiros, sem valores negativos.");
 autoPauseForInactivity();
 const current=timing.active;
 const beforeStudy=studyMs(r,at),beforeRest=pauseMs(r,at),beforeIgnored=Math.max(0,Number(r.unaccountedMs)||0)+(current.phase==="idle"?Math.max(0,at-current.since):0);
 const beforeTotal=beforeStudy+beforeRest+beforeIgnored;
 const newTotal=(study+rest)*60000;
 // A interface arredonda os minutos: até 59s de diferença são tolerados.
 if(newTotal>beforeTotal+59999)throw Error("Os minutos informados ultrapassam o tempo total desta sessão.");
 const latest=a.phase==="paused"?r.pauses?.at(-1):null;
 if(a.phase==="paused"&&(!latest||latest.endedAt!==null))throw Error("Não foi possível localizar a pausa atual.");
 snapshotUndo([a.sessionId]);
 // Conserva os registros originais das pausas para auditoria; a correção manual
 // altera os totais oficiais, sem inventar intervalos retrospectivos.
 if(latest){latest.endedAt=at;latest.closedByTotalCorrection=true;}
 r.studyMs=study*60000;
 r.pauseMs=rest*60000;
 r.unaccountedMs=Math.max(0,beforeTotal-newTotal);
 r.corrections||(r.corrections=[]);
 r.corrections.push({type:"session_totals_corrected",registeredAt:at,before:{studyMs:beforeStudy,pauseMs:beforeRest,unaccountedMs:beforeIgnored},after:{studyMs:r.studyMs,pauseMs:r.pauseMs,unaccountedMs:r.unaccountedMs},phaseBefore:a.phase,phaseAfter:nextPhase});
 if(nextPhase==="paused")r.pauses.push({startedAt:at,endedAt:null,kind:latest?.kind||"rest",corrected:true});
 timing.active={sessionId:a.sessionId,phase:nextPhase,since:at,alertIndex:0};
 if(timing.alarm)dismissAlarm();
 persist();C.closeModal();C.render();tick();
 C.notify("Totais corrigidos: "+study+" min estudados, "+rest+" min de descanso. O restante foi desconsiderado.");
}

function correctModal(){
 const a=timing.active,r=activeRecord();if(!a||!r)return;
 autoPauseForInactivity();const current=timing.active,at=timerNow(),totals=editorTotals(r,at),tracked=totals.study+totals.pause+totals.ignore,maxMinutes=Math.max(1,Math.ceil(tracked/60000));
 const next=phase=>'<div class="field"><label>Depois da correção</label><select name="nextPhase"><option value="running" '+(phase!=="paused"?"selected":"")+'>Estudando</option><option value="paused" '+(phase==="paused"?"selected":"")+'>Pausado</option></select></div>';
 const rows=editorTimeline(r,at),editable=rows?.filter(q=>["study","pause","ignore"].includes(q.kind))||[],selected=editable.at(-1);
 const choices=current.phase==="paused"?[["resume","Esqueci de retomar"],["start","Esqueci de iniciar"],["ignore","Desconsiderar pausa"]]:current.phase==="running"?[["start","Esqueci de iniciar"],["pause","Esqueci de pausar"],["ignore","Desconsiderar período"]]:[["resume","Estudei durante a interrupção"],["start","Esqueci de iniciar"],["pause","Registrar pausa"]];
 if(current.phase==="running"&&editable.some(q=>q.kind==="pause"))choices.splice(1,0,["previousPause","Corrigir última pausa"]);
 const precise=current.phase==="idle",pending=precise?idleSpans(r,current,at).total:0;
 const start=Date.parse(r.startedAt),kind=choices[0][0],minutes=precise?Math.floor(pending/60000):kind==="start"?5:Math.max(1,Math.min(5,Math.floor((at-current.since)/60000)));
 const seconds=precise?Math.floor(pending%60000/1000):0;
 let initial=previewTotals(totals);try{const p=quickPlan(kind,minutes,seconds);initial=previewTotals(p.totals)+'<small>'+E(momentLabel(p.start)+" — "+momentLabel(p.end))+'</small>';}catch(e){initial=E(e.message);}
 C.openModal("Corrigir tempo do cronômetro",'<div class="section-stack" data-s7-editor>'+
 linkedFormHtml(a.sessionId)+
 '<details class="pref-root"><summary>Configurações avançadas</summary><div class="section-stack">'+
 '<details><summary>Ajuste rápido por etapa</summary><form id="s7-quick-form" class="section-stack"><div class="field"><label for="s7-quick-kind">Corrigir tempo</label><select name="kind" id="s7-quick-kind">'+choices.map(([v,l])=>option(v,l,kind)).join("")+'</select></div>'+
 '<div class="field"><label for="s7-quick-minutes">Minutos a corrigir</label><div class="s7-quick-adjust"><button type="button" class="btn small ghost" data-s7="quickDelta" data-minutes="-1" aria-label="Diminuir um minuto">−</button><input id="s7-quick-minutes" name="minutes" type="number" inputmode="numeric" min="'+(precise?0:1)+'" step="1" value="'+minutes+'" required><button type="button" class="btn small ghost" data-s7="quickDelta" data-minutes="1" aria-label="Acrescentar um minuto">+</button></div>'+(precise?'<div class="field s7-idle-seconds" data-s7-idle-seconds><label for="s7-quick-seconds">Segundos</label><input id="s7-quick-seconds" name="seconds" type="number" inputmode="numeric" min="0" max="59" step="1" value="'+seconds+'" required></div>':"")+'<div class="row">'+[1,5,10,15].map(n=>'<button type="button" class="btn small ghost" data-s7="quickPreset" data-minutes="'+n+'">'+n+' min</button>').join("")+'</div></div>'+
 '<div data-s7-quick-next '+(kind==="start"?"hidden":"")+'>'+next("running")+'</div>'+
 '<div class="s7-allocation-preview" data-s7-quick-preview role="status" aria-live="polite">'+initial+'</div><div class="modal-footer"><button type="button" class="btn ghost" data-action="closeModal">Cancelar</button><button type="submit" class="btn primary">Salvar ajuste rápido</button></div></form></details>'+
 '<details><summary>Horário de início</summary><form id="s7-edit-start" class="section-stack"><input name="sessionId" type="hidden" value="'+A(a.sessionId)+'"><div class="field"><label>Início real</label><input name="start" type="datetime-local" step="1" value="'+A(localMoment(start))+'" required></div><button type="submit" class="btn primary">Salvar início</button></form></details>'+
 (current.phase==="idle"?"":'<details><summary>Horário de '+(current.phase==="paused"?"retomada":"pausa")+'</summary><form id="s7-correction-form" class="section-stack"><div class="field"><label>Horário real</label><input name="moment" type="datetime-local" step="1" required min="'+A(localMoment(current.since))+'" max="'+A(localMoment(at))+'" value="'+A(localMoment(Math.max(current.since,at-60000)))+'"></div><button type="submit" class="btn primary">Salvar horário</button></form></details>')+
 '<details><summary>Períodos da sessão</summary>'+(selected?'<form id="s7-range-form" class="section-stack">'+previewTimeline(rows)+'<div class="field"><label>Intervalo registrado</label><select name="interval">'+editable.map((q,i)=>'<option value="'+i+'" data-start="'+A(localMoment(q.start))+'" data-end="'+A(localMoment(q.end))+'" '+(q===selected?"selected":"")+'>'+E(editorLabels[q.kind]+" · "+momentLabel(q.start)+" — "+momentLabel(q.end))+'</option>').join("")+'</select></div><div class="form-grid"><div class="field"><label>De</label><input name="start" type="datetime-local" step="1" value="'+A(localMoment(selected.start))+'" required></div><div class="field"><label>Até</label><input name="end" type="datetime-local" step="1" value="'+A(localMoment(selected.end))+'" required></div></div><div class="field"><label>Classificar como</label><select name="kind">'+["study","pause","ignore"].map(k=>option(k,editorLabels[k],selected.kind==="study"?"pause":"study")).join("")+'</select></div>'+next(current.phase)+'<div class="s7-allocation-preview" data-s7-range-preview role="status">'+previewTotals(totals)+'</div><button type="submit" class="btn primary">Salvar período</button></form>':'<p class="note">Horários detalhados indisponíveis neste registro. Corrija os totais abaixo.</p>')+'</details>'+
 '<details><summary>Totais da sessão</summary><form id="s7-correct-totals" class="section-stack"><p class="note">Corrija os totais de toda a sessão quando os horários exatos não estiverem disponíveis.</p><input type="hidden" name="trackedMinutes" value="'+(tracked/60000)+'"><div class="form-grid"><div class="field"><label>Estudo (minutos)</label><input name="studyMinutes" type="number" inputmode="numeric" min="0" max="'+maxMinutes+'" step="1" value="'+Math.round(totals.study/60000)+'" required></div><div class="field"><label>Descanso (minutos)</label><input name="restMinutes" type="number" inputmode="numeric" min="0" max="'+maxMinutes+'" step="1" value="'+Math.round(totals.pause/60000)+'" required></div></div><div class="s7-allocation-preview" role="status">Tempo desconsiderado: <strong data-s7-total-left>'+Math.max(0,Math.round(totals.ignore/60000))+' min</strong></div>'+next(current.phase)+'<button class="btn primary" type="submit">Salvar totais</button></form></details>'+
 '<details><summary>Encerramento</summary><form id="s7-end-form" class="section-stack"><div class="field"><label>Horário real de encerramento</label><input name="end" type="datetime-local" step="1" min="'+A(localMoment(current.since))+'" max="'+A(localMoment(at))+'" value="'+A(localMoment(at))+'" required></div><div class="field"><label>Situação</label><select name="status">'+(partialAvailable(r)?'<option value="partial">Parcial</option>':"")+'<option value="done">Concluída</option></select></div><button type="submit" class="btn primary">Encerrar sessão</button></form></details>'+
 (lastUndoAvailable(a.sessionId)?'<button type="button" class="btn small ghost" data-s7="undo">Desfazer última correção</button>':"")+'</div></details></div>');
 syncLinkedForm($("s7-linked-form"));updateQuick($("s7-quick-form"));updateRange($("s7-range-form"));
}
function updateTotalsPreview(form){
 if(!form||form.getAttribute?.("id")!=="s7-correct-totals")return;
 const data=new FormData(form),target=form.querySelector?.("[data-s7-total-left]");
 if(!target)return;
 const study=Number(data.get("studyMinutes")),rest=Number(data.get("restMinutes")),tracked=Number(data.get("trackedMinutes"));
 if(!Number.isInteger(study)||!Number.isInteger(rest)||study<0||rest<0||study+rest>tracked+0.9999833){target.textContent="Confira os valores";return;}
 target.textContent=Math.max(0,Math.round(tracked-study-rest))+" min";
}

function finishAsNotDone(){
 const a=timing.active,r=activeRecord(),x=a&&session(a.sessionId);
 if(!a||!r||!x)throw Error("Sessão ativa não encontrada.");
 if(V?.isClosed?.(x.date))throw Error("Dia finalizado.");
 autoPauseForInactivity();
 if(studyMs(r)>=1000||x.actualMin!=null)throw Error("A sessão já possui estudo registrado. Encerre como parcial, não como não realizada.");
 if(!window.confirm("Registrar esta sessão como não realizada? Nenhum tempo de estudo será contabilizado e o ciclo não avançará."))return;
 if(timing.alarm)dismissAlarm();
 stopPauseReminder();pauseReminderSilenced=false;
 timing.active=null;delete timing.records[x.id];
 T.setSessionStatus(x.id,"pending",null,"");
 T.setSessionStatus(x.id,"notdone",null,"");
 persist();C.closeModal();C.render();C.notify("Sessão marcada como não realizada. O ciclo não avançou.");
}
function finishChoices(){
 const a=timing.active;if(!a)return;
 const r=activeRecord(),x=session(a.sessionId),allowPartial=partialAvailable(r);
 C.openModal("Finalizar sessão",'<div class="section-stack"><p class="note">'+E(x?.discipline||"Estudo")+' · '+E(duration(r?studyMs(r):0))+' de estudo registrado.</p>'+
 '<p class="note" data-s7-partial-note>'+ (allowPartial?"Concluir avança o ciclo quando aplicável; encerrar parcial registra somente o tempo realizado.":"Concluir avança o ciclo quando aplicável.")+'</p>'+
 '<div class="modal-footer"><button type="button" class="btn ghost" data-action="closeModal">Cancelar</button>'+
 (r&&studyMs(r)<1000?'<button type="button" class="btn ghost" data-s7="finishNotDone">Não realizada</button>':"")+
 (allowPartial?'<button type="button" class="btn ghost" data-s7="partial">Encerrar parcial</button>':"")+
 '<button type="button" class="btn primary" data-s7="finish">Concluir sessão</button></div></div>');
}
function askFinish(done,includeIdle=false){
 const a=timing.active;if(!a)return;
 if(!done&&!partialAvailable(activeRecord()))return finishChoices();
 const idleDecisionAt=a.phase==="idle"?timerNow():null;
 if(!window.confirm(done?"Concluir a sessão e avançar o ciclo, quando aplicável?":"Encerrar e salvar o tempo parcial sem avançar o ciclo?"))return;
 finish(done,null,includeIdle,idleDecisionAt);
}

// Gerenciamento reversível: o planejamento nunca é apagado ao descartar a cronometragem.
const copy=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
function editableRecord(id,live=false){
 const x=session(id),r=record(id);
 if(!x||!r||x.archived)throw Error("Registro de cronometragem não encontrado.");
 if(V?.isClosed?.(x.date)||root.evolution?.closed?.[x.date])throw Error("Dia finalizado: não é possível modificar o histórico.");
 if(!live&&timing.active?.sessionId===id)throw Error("Encerre o cronômetro como parcial antes de editar seu histórico. Você pode zerar ou descartar enquanto ele está em andamento.");
 return {x,r};
}
function snapshotUndo(ids){
 const at=timerNow();
 lastUndo={at:clock(),snapshotAt:at,ids:[...ids],entries:ids.map(id=>{
  const r=record(id),x=session(id),saved=copy(r);
  if(saved&&timing.active?.sessionId===id){
   saved.studyMs=studyMs(r,at);saved.pauseMs=pauseMs(r,at);
   if(timing.active.phase==="idle"&&at>timing.active.since){
    const span={start:timing.active.since,end:at};
    saved.unaccountedMs=(Number(saved.unaccountedMs)||0)+span.end-span.start;
    (saved.excludedIntervals||=[]).push(span);
   }
   if(timing.active.phase==="paused"&&saved.pauses?.at(-1)?.endedAt===null)saved.pauses.at(-1).endedAt=at;
  }
  return {id,record:saved,actualMin:x?.actualMin??null};
 }),active:timing.active&&ids.includes(timing.active.sessionId)?copy(timing.active):null};
}
function undo(){
 if(!lastUndo||clock()-lastUndo.at>60000)throw Error("Não há alteração recente que possa ser desfeita.");
 if(lastUndo.ids.some(id=>!session(id)||V?.isClosed?.(session(id).date)))throw Error("Não é possível restaurar dados de um dia finalizado.");
 for(const item of lastUndo.entries){
  if(item.record)timing.records[item.id]=copy(item.record);
  else delete timing.records[item.id];
  session(item.id).actualMin=item.actualMin;
 }
 if(lastUndo.active){
  const a=lastUndo.active,at=timerNow();
  if(a.phase==="idle"&&lastUndo.snapshotAt>a.since){
   a.idleStartedAt??=a.since;
   (a.pendingIdleIntervals||=[]).push({start:a.since,end:lastUndo.snapshotAt});
  }
  if(a.phase==="idle"&&at>lastUndo.snapshotAt)(record(a.sessionId).administrativeIntervals||=[]).push({start:lastUndo.snapshotAt,end:at});
  timing.active={...a,since:at,lastInteractionAt:at,alertIndex:0};delete timing.active.configurationAt;
  idleSelection=null;
  if(a.phase==="paused")timing.records[a.sessionId]?.pauses?.push({startedAt:timerNow(),endedAt:null,kind:"other",corrected:true});
 }else if(timing.active&&lastUndo.ids.includes(timing.active.sessionId))timing.active=null;
 lastUndo=null;
 persist();C.closeModal();C.render();tick();C.notify("Última alteração desfeita.");
}
function lastUndoAvailable(id){return lastUndo?.ids?.includes(id)&&clock()-lastUndo.at<=60000;}
function trackTimeMatches(x,r){
 const reported=Number(x.actualMin);
 if(x.actualMin==null)return false;
 const recorded=r.recordedActualMin;
 return (recorded!=null&&reported===Number(recorded))||reported===Math.max(1,Math.round(studyMs(r)/60000));
}
function cancelAccidentalPause(){
 const a=timing.active,r=activeRecord();
 if(!a||!r||a.phase!=="paused")throw Error("Não há uma pausa ativa.");
 if(!window.confirm("A pausa foi acionada por engano e você continuou estudando? O intervalo da pausa atual será convertido em estudo efetivo."))return;
 snapshotUndo([a.sessionId]);
 const at=timerNow(),time=Math.max(0,at-a.since);
 r.studyMs+=time;
 if(r.pauses.at(-1)?.endedAt===null)r.pauses.pop();
 noteEdit(r,"accidental_pause_cancelled",{durationMs:time});
 timing.active={sessionId:a.sessionId,phase:"running",since:at,lastInteractionAt:at,alertIndex:0};
 persist();C.closeModal();C.render();tick();C.notify("Pausa acidental desfeita; intervalo contado como estudo conforme sua confirmação.");
}
function resetCurrentPause(){
 const a=timing.active,r=activeRecord();
 if(!a||!r||a.phase!=="paused")throw Error("Não há pausa ativa para zerar.");
 if(!window.confirm("Zerar somente o contador da pausa atual? O intervalo descartado não será convertido em estudo."))return;
 snapshotUndo([a.sessionId]);
 const at=clock();
 if(r.pauses.at(-1)?.endedAt===null)r.pauses.at(-1).startedAt=at;
 noteEdit(r,"active_pause_reset",{discardedMs:Math.max(0,at-a.since)});
 timing.active={sessionId:a.sessionId,phase:"paused",since:at,alertIndex:0};
 persist();C.closeModal();C.render();tick();C.notify("Contador da pausa atual zerado, sem acrescentar tempo de estudo.");
}
function resetTimer(id){
 const {x,r}=editableRecord(id,true);
 if(!window.confirm("Zerar todos os tempos e pausas desta cronometragem? A sessão planejada e a sua conclusão serão preservadas. Você poderá desfazer em até 60 segundos."))return;
 snapshotUndo([id]);
 if(trackTimeMatches(x,r))x.actualMin=null;
 const keptMode=r.mode,keptGoal=r.goalMin,originalStatus=r.originalStatus;
 timing.records[id]={sessionId:id,startedAt:new Date().toISOString(),studyMs:0,pauseMs:0,pauses:[],corrections:[],goalMin:keptGoal,mode:keptMode,originalStatus,lastBlockAlert:0,goalNotified:false,overtimeConfirmed:false,finishedAt:null,resetAt:new Date().toISOString()};
 if(timing.active?.sessionId===id){stopPauseReminder();pauseReminderSilenced=false;timing.active={sessionId:id,phase:"running",since:clock(),alertIndex:0};}
 if(timing.alarm?.sessionId===id)dismissAlarm();
 persist();C.closeModal();C.render();tick();C.notify("Cronômetro zerado. Use ⋯ para desfazer.");
}
function discardTimer(id){
 const {x,r}=editableRecord(id,true);
 if(!window.confirm("Descartar toda a cronometragem, incluindo pausas e correções? A sessão de estudo continuará cadastrada. A conclusão será preservada."))return;
 snapshotUndo([id]);
 if(trackTimeMatches(x,r))x.actualMin=null;
 delete timing.records[id];
 if(timing.active?.sessionId===id){stopPauseReminder();pauseReminderSilenced=false;timing.active=null;}
 if(timing.alarm?.sessionId===id)dismissAlarm();
 if(x.status==="progress"&&r.originalStatus==="pending"&&x.actualMin==null)T.setSessionStatus(x.id,"pending",null,x.actualTime||"");
 persist();C.closeModal();C.render();tick();C.notify("Cronometragem descartada. É possível desfazer pelo menu da sessão por 60 segundos.");
}
const pauseNames={rest:"Descanso",preparation:"Preparação de flashcards",scheduled:"Intervalo programado",other:"Interrupção"};
function pauseDuration(p){return Math.max(0,(Number(p.endedAt)||Number(p.startedAt))-Number(p.startedAt));}
function allPauseMs(r){return (r.pauses||[]).reduce((total,p)=>total+pauseDuration(p),0);}
function noteEdit(r,type,details){r.corrections||(r.corrections=[]);r.corrections.push({type,registeredAt:clock(),...details});}
function updateActual(x,r){x.actualMin=r.studyMs>0?Math.max(1,Math.round(r.studyMs/60000)):null;r.recordedActualMin=x.actualMin;}
function syncManualRecord(id,minutes){
 const r=record(id),x=session(id);
 if(!r||!x||timing.active?.sessionId===id||V?.isClosed?.(x.date))return;
 const valid=minutes==null||Number.isFinite(Number(minutes))&&Number(minutes)>=0&&Number(minutes)<=1440;
 if(!valid)return;
 const newMs=minutes==null?0:Math.round(Number(minutes)*60000);
 if(r.studyMs===newMs)return;
 noteEdit(r,"manual_time_adjustment",{beforeMs:r.studyMs,afterMs:newMs});
 r.studyMs=newMs;r.recordedActualMin=minutes;
 lastUndo=null;
}
function editTotalsModal(id){
 const {x,r}=editableRecord(id);
 C.openModal("Editar tempo de estudo",'<div class="section-stack" data-s7-editor><p class="note"><strong>'+E(x.discipline)+'</strong> · ajuste início, tempo estudado ou pausas. Alterar um campo recalcula os outros.</p>'+linkedFormHtml(id)+'<details class="pref-root"><summary>Editar somente totais (sem alterar início)</summary><form id="s7-edit-totals" class="section-stack">'+
 '<input name="id" type="hidden" value="'+A(id)+'"><p class="note">'+E(x.discipline)+' · duração efetivamente estudada e tempo total pausado. Alterar pausas não acrescenta estudo automaticamente.</p>'+
 '<div class="form-grid"><div class="field"><label>Tempo estudado (minutos)</label><input name="study" type="number" min="0" max="1440" step="0.01" required value="'+(studyMs(r)/60000).toFixed(2)+'"></div>'+
 '<div class="field"><label>Tempo pausado (minutos)</label><input name="paused" type="number" min="0" max="1440" step="0.01" required value="'+(pauseMs(r)/60000).toFixed(2)+'"></div></div>'+
 '<p class="note">As pausas detalhadas somam <strong>'+E(fmtMs(allPauseMs(r)))+'</strong>. Para reduzir o total abaixo disso, edite ou remova primeiro as pausas correspondentes ou use o editor interligado acima.</p>'+
 '<div class="field"><label>Motivo da correção (opcional)</label><input name="reason" maxlength="180" placeholder="Ex.: esqueci de retomar o cronômetro"></div>'+
 '<div class="modal-footer"><button type="button" class="btn ghost" data-s7="manage" data-id="'+A(id)+'">Voltar</button><button class="btn primary" type="submit">Salvar tempos</button></div></form></details></div>');
 syncLinkedForm($("s7-linked-form"));
}
function editTotals(id,newStudy,newPause,reason=""){
 const {x,r}=editableRecord(id);
 const valid=n=>Number.isFinite(n)&&n>=0&&n<=1440;
 if(!valid(newStudy)||!valid(newPause))throw Error("Informe tempos válidos entre 0 e 1440 minutos.");
 const study=Math.round(newStudy*60000),paused=Math.round(newPause*60000),detailed=allPauseMs(r);
 if(Math.floor(paused/1000)<Math.floor(detailed/1000))throw Error("O tempo pausado informado ("+fmtMs(paused)+") é menor que as pausas detalhadas ("+fmtMs(detailed)+"). Ajuste ou remova primeiro o histórico de pausas.");
 snapshotUndo([id]);
 const old={studyMs:r.studyMs,pauseMs:r.pauseMs};
 r.studyMs=study;r.pauseMs=paused;
 noteEdit(r,"totals_edited",{before:old,after:{studyMs:study,pauseMs:paused},reason:String(reason||"").slice(0,180)});
 updateActual(x,r);
 persist();C.closeModal();C.render();C.notify("Tempos corrigidos. A sessão e sua conclusão foram preservadas.");
}
function pausesModal(id){
 const {r,x}=editableRecord(id);
 const list=(r.pauses||[]).map((p,i)=>{
  const stillOpen=p.endedAt===null;
  return '<div class="s7-pause-line"><div><strong>'+E((i+1)+"ª pausa · "+(pauseNames[p.kind]||"Pausa"))+'</strong><small>'+E(fmtMs(stillOpen?clock()-p.startedAt:pauseDuration(p)))+' · '+(stillOpen?"Em andamento":"Registrada")+'</small></div>'+
   (stillOpen?'<span class="note">Retome antes de editar</span>':'<div class="row"><button type="button" class="btn small ghost" data-s7="editPause" data-id="'+A(id)+'" data-index="'+i+'">Editar</button><button type="button" class="btn small danger" data-s7="deletePause" data-id="'+A(id)+'" data-index="'+i+'">Excluir</button></div>')+'</div>';
 }).join("");
 C.openModal("Gerenciar pausas",'<div class="section-stack"><p class="note">'+E(x.discipline)+' · '+E(fmtMs(pauseMs(r)))+' no total. Excluir pausas reduz o tempo pausado, mas não aumenta o tempo estudado.</p>'+
 (list||'<p class="note">Nenhuma pausa registrada.</p>')+
 '<div class="modal-footer"><button class="btn ghost" data-s7="manage" data-id="'+A(id)+'">Voltar</button>'+
 '<button class="btn danger" data-s7="clearPauses" data-id="'+A(id)+'" '+(r.pauses?.some(p=>p.endedAt===null)?"disabled":"")+'>Zerar pausas</button></div></div>');
}
function editPauseModal(id,index){
 const {r}=editableRecord(id);
 const p=r.pauses?.[index];
 if(!p||p.endedAt===null)throw Error("Retome o cronômetro antes de editar esta pausa.");
 const local=date=>{const d=new Date(date);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
 C.openModal("Editar pausa "+(index+1),'<form id="s7-edit-pause" class="section-stack"><input type="hidden" name="id" value="'+A(id)+'"><input type="hidden" name="index" value="'+index+'">'+
 '<div class="field"><label>Categoria</label><select name="kind">'+Object.entries(pauseNames).map(([key,title])=>'<option value="'+key+'" '+(key===p.kind?"selected":"")+'>'+E(title)+'</option>').join("")+'</select></div>'+
 '<div class="form-grid"><div class="field"><label>Início da pausa</label><input name="start" type="datetime-local" required value="'+A(local(p.startedAt))+'"></div>'+
 '<div class="field"><label>Fim da pausa</label><input name="end" type="datetime-local" required value="'+A(local(p.endedAt))+'"></div></div>'+
 '<p class="note">Ajuste os horários reais. Intervalos sobrepostos não são permitidos.</p>'+
 '<div class="modal-footer"><button class="btn ghost" type="button" data-s7="pauses" data-id="'+A(id)+'">Voltar</button><button type="submit" class="btn primary">Salvar pausa</button></div></form>');
}
function editPause(id,index,start,end,kind){
 const {r}=editableRecord(id),p=r.pauses?.[index];
 if(!p||p.endedAt===null)throw Error("Pausa não encontrada ou ainda aberta.");
 if(!Object.hasOwn(pauseNames,kind))throw Error("Categoria inválida.");
 if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end||end>clock()||(r.finishedAt&&end>new Date(r.finishedAt).getTime()))throw Error("Informe horários válidos dentro do período da sessão.");
 if(start<new Date(r.startedAt).getTime())throw Error("A pausa não pode começar antes da sessão.");
 if(r.pauses.some((other,i)=>i!==index&&start<(other.endedAt??clock())&&end>other.startedAt))throw Error("Os horários não podem se sobrepor a outra pausa.");
 const delta=(end-start)-pauseDuration(p),newPause=r.pauseMs+delta;
 if(newPause<0||newPause>24*3600000)throw Error("A alteração geraria um tempo de pausa inválido.");
 snapshotUndo([id]);
 const before=copy(p);p.startedAt=start;p.endedAt=end;p.kind=kind;p.corrected=true;
 r.pauseMs=newPause;noteEdit(r,"pause_edited",{index,before,after:copy(p)});
 persist();pausesModal(id);C.render();C.notify("Pausa corrigida.");
}
function deletePause(id,index){
 const {r}=editableRecord(id),p=r.pauses?.[index];
 if(!p||p.endedAt===null)throw Error("Pausa não encontrada ou ainda aberta.");
 if(!window.confirm("Excluir esta pausa? O período será removido dos totais, sem ser convertido em estudo."))return;
 snapshotUndo([id]);
 const removed=r.pauses.splice(index,1)[0];
 r.pauseMs=Math.max(0,r.pauseMs-pauseDuration(removed));
 noteEdit(r,"pause_deleted",{index,durationMs:pauseDuration(removed)});
 persist();pausesModal(id);C.render();C.notify("Pausa excluída sem acrescentar tempo estudado.");
}
function clearPauses(id){
 const {r}=editableRecord(id);
 if(!window.confirm("Zerar todas as pausas e seus motivos? Isso não altera o tempo estudado."))return;
 snapshotUndo([id]);
 r.pauseMs=0;r.pauses=[];r.corrections=(r.corrections||[]).filter(e=>!["pause_edited","pause_deleted"].includes(e.type));noteEdit(r,"pauses_cleared",{});
 persist();C.closeModal();C.render();C.notify("Histórico de pausas zerado; estudo preservado.");
}
function choicesFor(id){
 const x=session(id);
 return (T.model.sessions||[]).filter(y=>y.id!==id&&!y.archived&&y.date===x?.date&&!record(y.id)&&y.status!=="done"&&y.actualMin==null&&!V?.isClosed?.(y.date));
}
function moveModal(id,split=false){
 const {r,x}=editableRecord(id);
 const options=choicesFor(id);
 if(!options.length)throw Error("Não há outra sessão aberta e sem registro de tempo nesta data.");
 const studied=studyMs(r),max=Math.floor(studied/60000)-1;
 if(split&&max<1)throw Error("São necessários pelo menos dois minutos de estudo para dividir entre sessões.");
 const title=split?"Dividir tempo entre sessões":"Transferir cronometragem";
 C.openModal(title,'<form id="s7-move-record" class="section-stack"><input type="hidden" name="id" value="'+A(id)+'"><input type="hidden" name="operation" value="'+(split?"split":"transfer")+'">'+
 '<p class="note">'+E(x.discipline)+' · '+E(duration(studied))+' estudados. Escolha outra sessão do mesmo dia, sem tempo registrado. A conclusão das matérias não será alterada automaticamente.</p>'+
 '<div class="field"><label>Sessão de destino</label><select name="target" required>'+options.map(y=>'<option value="'+A(y.id)+'">'+E(y.discipline||"Estudo")+' · '+E(y.kind||"Sessão")+'</option>').join("")+'</select></div>'+
 (split?'<div class="field"><label>Minutos de estudo transferidos</label><input name="minutes" type="number" min="1" max="'+max+'" step="1" required value="'+Math.max(1,Math.floor(max/2))+'"></div><p class="note">As pausas ficam na sessão original; só o tempo estudado é dividido.</p>':'<p class="note">Todas as pausas e correções acompanham o registro transferido.</p>')+
 '<div class="modal-footer"><button type="button" class="btn ghost" data-s7="manage" data-id="'+A(id)+'">Voltar</button><button type="submit" class="btn primary">'+(split?"Dividir":"Transferir")+'</button></div></form>');
}
function moveRecord(id,targetId,split,minutes=0){
 const {r,x}=editableRecord(id),target=choicesFor(id).find(y=>y.id===targetId);
 if(!target)throw Error("Selecione uma sessão válida na mesma data e sem tempo registrado.");
 const amount=Math.round(minutes*60000);
 if(split&&(!Number.isInteger(minutes)||minutes<1||amount>=r.studyMs-1000))throw Error("A divisão precisa deixar tempo positivo na sessão original.");
 if(!window.confirm(split?"Dividir o tempo estudado entre as duas sessões, sem duplicar pausas?":"Transferir o registro completo para a outra sessão?"))return;
 snapshotUndo([id,targetId]);
 if(split){
  r.studyMs-=amount;updateActual(x,r);
  timing.records[targetId]={sessionId:targetId,startedAt:r.startedAt,finishedAt:new Date().toISOString(),studyMs:amount,pauseMs:0,pauses:[],corrections:[{type:"split_from",sourceId:id,registeredAt:clock()}],mode:r.mode,goalMin:target.plannedMin||settings().goalMin,goalNotified:false,lastBlockAlert:0,status:"partial"};
  updateActual(target,timing.records[targetId]);
  noteEdit(r,"time_split",{to:targetId,studyMs:amount});
 }else{
  const matched=trackTimeMatches(x,r);
  delete timing.records[id];r.sessionId=targetId;r.status="partial";
  noteEdit(r,"transferred",{from:id,to:targetId});
  timing.records[targetId]=r;
  if(matched)x.actualMin=null;
  updateActual(target,r);
 }
 persist();C.closeModal();C.render();C.notify(split?"Tempo dividido sem duplicação.":"Cronometragem transferida para a outra sessão.");
}
function editStartModal(id){
 const x=session(id),r=record(id);
 if(!x||!r||x.archived||V?.isClosed?.(x.date)||root.evolution?.closed?.[x.date])throw Error("Sessão indisponível ou dia finalizado.");
 const at=new Date(r.startedAt);
 if(!Number.isFinite(at.getTime()))throw Error("Horário original indisponível.");
 const local=localMoment(at.getTime());
 C.openModal("Corrigir início do estudo",'<form id="s7-edit-start" class="section-stack"><input name="id" type="hidden" value="'+A(id)+'">'+
 '<p class="note">'+E(x.discipline)+' · indique o horário em que realmente começou, caso tenha iniciado o cronômetro com atraso.</p>'+
 '<div class="field"><label>Início real do estudo</label><input name="start" type="datetime-local" step="1" required value="'+A(local)+'"></div>'+
 '<p class="note">Somente o período anterior ao início registrado será adicionado como estudo. Nenhuma pausa será alterada.</p>'+
 '<div class="modal-footer"><button type="button" class="btn ghost" data-s7="manage" data-id="'+A(id)+'">Voltar</button><button class="btn primary" type="submit">Salvar horário</button></div></form>');
}
function editStart(id,start){
 const x=session(id),r=record(id),previous=checkEarlierStart(id,start),added=previous-start;
 snapshotUndo([id]);
 r.startedAt=new Date(start).toISOString();r.studyMs=(Number(r.studyMs)||0)+added;
 noteEdit(r,"actual_start_corrected",{previousStart:new Date(previous).toISOString(),actualStart:r.startedAt,creditedStudyMs:added});
 if(timing.active?.sessionId!==id)updateActual(x,r);
 persist();C.closeModal();C.render();tick();C.notify("Início corrigido; pausas preservadas.");
}
function manageGlyph(name){const paths={"clock":"<circle cx='12' cy='12' r='9'/><path d='M12 7v5l3 2'/>","edit":"<path d='m4 16 11-11 4 4L8 20H4z'/>","target":"<circle cx='12' cy='12' r='9'/><circle cx='12' cy='12' r='5'/><circle cx='12' cy='12' r='1'/>","swap":"<path d='M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4'/>","arrow":"<path d='M5 12h14m-6-6 6 6-6 6'/>","copy":"<rect x='8' y='8' width='12' height='12' rx='2'/><path d='M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2'/>","archive":"<path d='M4 4h16v4H4zM6 8v12h12V8m-9 4h6'/>","trash":"<path d='M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14'/>","pause":"<path d='M9 5v14m6-14v14'/>","undo":"<path d='M9 6 4 11l5 5M4 11h10a5 5 0 0 1 5 5'/>","reset":"<path d='M5 9a8 8 0 1 1 0 6M5 4v5h5'/>","split":"<path d='M12 20v-8m0 0L6 6m6 6 6-6M6 10V6h4m4 0h4v4'/>","pin":"<path d='m16 3 5 5-4 2-3 5-5-5 5-3zM9 15l-6 6'/>"};return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.clock)+'</svg>';}
function manageModal(id){
 const x=session(id),r=record(id);
 if(!x||V?.isClosed?.(x.date))throw Error("Sessão inexistente ou dia finalizado.");
 const undoButton=lastUndoAvailable(id)?'<button type="button" class="orb-menu-action" data-s7="undo">Desfazer última alteração</button>':"";
 if(!r){
  if(!undoButton)throw Error("Esta sessão não possui cronometragem.");
  return C.openModal("Gerenciar cronometragem",'<div class="orb-menu-modal" data-orb-compact><p>O registro foi descartado.</p>'+undoButton+'</div>');
 }
 const active=timing.active?.sessionId===id;
 const item=(act,label,hint="",disabled=false,tone="")=>'<button type="button" class="orb-menu-action '+tone+'" data-s7="'+act+'" data-id="'+A(id)+'" '+(disabled?'disabled title="Encerre como parcial para editar o histórico"':hint?'title="'+A(hint)+'"':"")+'>'+E(label)+'</button>';
 const group=C.compactGroup||((label,items)=>items);
 C.openModal("Gerenciar cronometragem",'<div class="orb-menu-modal" data-orb-compact><div class="orb-manage-context"><strong>'+E(x.discipline)+'</strong></div><div class="s7-manage-totals"><div><small>Tempo estudado</small><strong data-tone="study">'+E(fmtMs(studyMs(r)))+'</strong></div><div><small>Tempo de pausa</small><strong data-tone="pause">'+E(fmtMs(pauseMs(r)))+'</strong></div></div>'+
 (active?item("correct","Corrigir tempo","Ajustar estudo e descanso da sessão ativa"):item("editTotals","Editar tempos","Ajustar totais registrados"))+
 item("editStart","Corrigir início","Registrar o horário correto de início")+item("pauses","Gerenciar pausas","Consultar ou editar intervalos",active)+
 item("reset","Zerar cronometragem","Recomeçar a contagem",false,"orb-risk-warning")+item("discard","Descartar registro","Remover o registro de tempo",false,"orb-menu-danger")+undoButton+
 group("Reorganizar",item("transfer","Transferir para outra sessão","Mover o registro",active)+item("split","Dividir tempo entre sessões","Distribuir o estudo sem duplicar",active))+
 (active&&timing.active.phase==="paused"?group("Pausa atual",item("cancelAccidentalPause","Desfazer pausa acidental","Reclassificar intervalo como estudo")+item("resetCurrentPause","Zerar pausa atual","Reiniciar o contador do descanso")):"")+
 (active?'<p class="note">Para editar registros bloqueados, encerre a sessão como parcial.</p>':"")+'</div>');
}

function historicalStudyMs(r,index){const x=session(r.sessionId),c=x&&window.OrbitaStage4?.inspect?.studyCorrection?.(x.date,x.id,index);return c?Number(c.minutes||0)*60000:studyMs(r);}
function dayPauseMs(date){
 // A mesma fonte de pausas reais do cronômetro; períodos desconsiderados não entram.
 const frozen=root.evolution?.closed?.[date];
 if(frozen)return (frozen.studies||[]).reduce((n,x)=>n+Math.max(0,Number(x.timing?.pauseMs)||0),0);
 return Object.values(timing.records).reduce((n,r)=>{
  const x=session(r.sessionId);return n+(x?.date===date&&!x.archived?pauseMs(r):0);
 },0);
}
function metrics(filter){
 const entries=Object.values(timing.records).filter(r=>{
  const x=session(r.sessionId);return x&&(!filter||(!filter.from||x.date>=filter.from)&&(!filter.to||x.date<=filter.to));
 });
 const index=window.OrbitaStage4?.inspect?.correctionIndex?.(),study=entries.reduce((n,r)=>n+historicalStudyMs(r,index),0),paused=entries.reduce((n,r)=>n+pauseMs(r),0);
 const prep=entries.reduce((n,r)=>n+(r.pauses||[]).filter(p=>p.kind==="preparation").reduce((v,p)=>v+Math.max(0,(p.endedAt||((timing.active?.sessionId===r.sessionId&&timing.active?.phase==="paused")?clock():p.startedAt))-p.startedAt),0),0);
 return {count:entries.length,studyMs:study,pauseMs:paused,preparationMs:prep,ratio:study+paused?Math.round(100*study/(study+paused)):null};
}
function pauseSoundEnabled(){
 return settings().pauseReminderMode!=="off"&&!(timing.active?.phase==="paused"&&(pauseReminderSilenced||timing.active.pauseSoundSilenced));
}
function togglePauseSound(){
 const q=settings();
 if(pauseSoundEnabled()){q.lastPauseReminderMode=q.pauseReminderMode;q.pauseReminderMode="off";stopPauseReminder();}
 else{
  q.pauseReminderMode="manual";
  pauseReminderSilenced=false;
  if(timing.active?.phase==="paused"){timing.active.pauseSoundSilenced=false;audioUnlock();startPauseReminder();}
 }
 persist();C.render();
 C.notify(pauseSoundEnabled()?(timing.active?.phase==="paused"?"Som da pausa ativado.":"Som ativado para a próxima pausa."):"Som da pausa desativado.");
}
function hideTimerMenu(panel){
 if(!panel)return;
 try{if(typeof panel.hidePopover==="function"&&panel.matches(":popover-open"))panel.hidePopover();}catch{}
 panel.hidden=true;
 document.getElementById(panel.dataset.anchor)?.setAttribute("aria-expanded","false");
}
function closeTimerMenus(){for(const panel of document.querySelectorAll?.(".s7-flyout")||[])hideTimerMenu(panel);}
function openTimerMenu(name){
 const panel=document.getElementById("s7-flyout-"+name),anchor=document.getElementById("s7-trigger-"+name);
 if(!panel||!anchor)return;
 const wasOpen=typeof panel.showPopover==="function"?panel.matches(":popover-open"):!panel.hidden;
 closeTimerMenus();if(wasOpen)return;
 panel.hidden=false;if(typeof panel.showPopover==="function")panel.showPopover();
 const rect=anchor.getBoundingClientRect(),w=panel.offsetWidth,h=panel.offsetHeight;
 panel.style.left=Math.max(8,Math.min(rect.right-w,window.innerWidth-w-8))+"px";
 panel.style.top=(rect.bottom+h+8<=window.innerHeight?rect.bottom+6:Math.max(8,rect.top-h-6))+"px";
 anchor.setAttribute("aria-expanded","true");
}
function timerMenus(){
 const a=timing.active,r=activeRecord(),paused=a.phase==="paused",soundOn=pauseSoundEnabled();
 const pauseAction=(kind,label)=>'<button type="button" class="btn small ghost" data-s7="'+(paused?"pauseKind":"pause")+'" data-kind="'+kind+'">'+E(label)+(paused&&r.pauses.at(-1)?.kind===kind?' ✓':'')+'</button>';
 const button=(id,label,extra="")=>'<button type="button" class="btn ghost s7-menu-trigger '+extra+'" id="s7-trigger-'+id+'" data-s7-menu="'+id+'" aria-expanded="false" aria-controls="s7-flyout-'+id+'" '+(id==="pause"?'title="Modalidades de pausa" aria-label="Modalidades de pausa"':id==="more"&&document.body?.dataset?.orbMobile==="true"?'title="Mais opções" aria-label="Mais opções"':'')+'>'+label+'</button>';
 const panel=(id,body)=>'<div id="s7-flyout-'+id+'" class="s7-flyout'+(id==="more"?" orb-menu-timer":"")+'" '+(id==="more"?'data-orb-compact':"")+' popover="manual" hidden data-anchor="s7-trigger-'+id+'">'+body+'</div>';
 return '<div class="s7-primary-actions"><div class="s7-pause-split">'+
 (paused?'<button type="button" class="btn primary" data-s7="resume" data-s7-context>▶ Retomar estudo</button>':'<button type="button" class="btn primary" data-s7="pause" data-kind="rest" data-s7-context>Ⅱ Pausar estudo</button>')+button("pause","▾")+'</div>'+
 '<button type="button" class="btn ghost" data-s7="finishChoices">Finalizar sessão</button>'+
 button("more",document.body?.dataset?.orbMobile==="true"?"⋯":"⋯ Mais opções","s7-more")+'</div>'+
 panel("pause",'<strong class="s7-flyout-title">'+(paused?"Alterar motivo da pausa":"Modalidades de pausa")+'</strong>'+pauseAction("rest","Descanso livre")+pauseAction("preparation","Preparar flashcards")+
 '<button type="button" class="btn small ghost" data-s7="timedPause" '+(paused?'disabled title="Retome antes de programar uma nova pausa"':'')+'>◷ Pausa com timer</button>'+
 (r.mode!=="continuous"||paused?pauseAction("scheduled","Pausa programada"):"")+pauseAction("other","Interrupção")+'<hr class="s7-menu-divider">'+
 '<button type="button" class="btn small ghost s7-sound-toggle'+(soundOn?' is-on':'')+'" data-s7="togglePauseSound" aria-pressed="'+soundOn+'"><span aria-hidden="true">'+(soundOn?'♫':'♩')+'</span> Som durante a pausa: <strong>'+(soundOn?'Ligado':'Desligado')+'</strong></button>')+
 panel("more",'<button type="button" class="orb-menu-action" data-s7="correct">Corrigir tempo</button><button type="button" class="orb-menu-action" data-s7="manage" data-id="'+A(a.sessionId)+'">Gerenciar cronometragem</button>'+
 (lastUndoAvailable(a.sessionId)?'<button type="button" class="orb-menu-action" data-s7="undo">Desfazer última correção</button>':"")+
 (partialAvailable(r)?'<button type="button" class="orb-menu-action" data-s7="partial">Encerrar parcial</button>':""));
}
function ring(){
 const a=timing.active,r=activeRecord();
 if(!a||!r)return "";
 const goal=Math.max(1,Number(r.goalMin)||90)*60000;
 const studied=studyMs(r),paused=pauseMs(r),percent=Math.min(100,Math.max(0,studied/goal*100));
 const gradient=correctedGradient(r,goal);
 const stateLabel=a.phase==="idle"?"Interrompido por inatividade":a.phase==="paused"?"Pausado":"Em estudo";
 const idle=a.phase==="idle",pending=idle?idleSpans(r,a):null,ignored=Math.max(0,(Number(r.unaccountedMs)||0)-(pending?.saved.reduce((n,q)=>n+q.end-q.start,0)||0));
 return '<section class="card s7-timer '+(idle?"s7-idle":a.phase==="paused"?"s7-paused":"s7-running")+'"><div class="s7-head"><div><h2 title="Cronômetro da sessão">'+E(stateLabel)+'</h2></div><span class="status">'+E(session(a.sessionId)?.discipline||"Estudo")+'</span></div>'+
 '<div class="s7-main"><div class="s7-circle" id="s7-circle" style="--s7-progress:'+percent+'%'+(gradient?";--s7-corrected-gradient:"+A(gradient):"")+'"><div class="s7-circle-inner"><small>'+(idle?"NÃO CONTABILIZADO":a.phase==="paused"?"PAUSA ATUAL":"TEMPO RESTANTE")+'</small><strong data-s7-el="clock">'+fmtMs(idle?pending.total:a.phase==="paused"?pausedElapsed(a):Math.max(0,goal-studied))+'</strong><span>'+'Meta '+E(duration(goal))+'</span></div></div>'+
 '<div class="s7-controls"><div class="s7-quick"><span>Estudado: <strong data-s7-el="study">'+fmtMs(studied)+'</strong></span><span>Pausas: <strong data-s7-el="pause">'+fmtMs(paused)+'</strong></span>'+(ignored>0?'<span>Desconsiderado: <strong>'+fmtMs(ignored)+'</strong></span>':"")+'</div>'+(a.phase==="paused"&&r.pauses.at(-1)?.plannedMinutes?'<small class="note">Pausa programada · <span data-s7-el="pauseLeft">'+fmtMs(Math.max(0,r.pauses.at(-1).plannedMinutes*60000-pausedElapsed(a)))+'</span> restantes'+(r.pauses.at(-1).reason?' · '+E(r.pauses.at(-1).reason):"")+'</small>':"")+
 (idle?'<div class="s7-idle-alert"><label class="s7-idle-choice"><input type="checkbox" data-s7-idle-include '+(idleIncluded()?'checked':'')+'> Considerar tempo adicional</label><div class="s7-idle-actions"><button type="button" class="btn small primary" data-s7="resumeIdle">Continuar estudo</button><button type="button" class="btn small ghost" data-s7="finishIdle">Finalizar sessão</button><button type="button" class="btn small ghost" data-s7="correct">Corrigir tempo</button></div></div>':
 timerMenus())+
 '</div></div>' +
 (r.mode!=="continuous"?'<p class="note">Modo '+E(r.mode==="pomodoro"?"Pomodoro":"personalizado")+' · Blocos sugeridos de '+E(String(r.mode==="pomodoro"?25:settings().blockMin))+' min e descanso de '+E(String(r.mode==="pomodoro"?5:settings().restMin))+' min. Respeite suas pausas programadas.</p>':"")+
 '</section>';
}
function homeButtons(id){
 const x=session(id);
 if(!x||x.status==="done"||x.status==="notdone"||V?.isClosed?.(x.date)||x.date!==C.today())return "";
 if(timing.active?.sessionId===id)return "";
 return '<button class="btn small ghost" data-s7="start" data-id="'+A(id)+'" '+(timing.active?"disabled title=\"Outra sessão ativa\"":"")+'>◷ Cronometrar</button>';
}
function historyRows(){return Object.values(timing.records).map(r=>({r,x:session(r.sessionId)})).filter(row=>row.x).sort((a,b)=>(b.x.date||"").localeCompare(a.x.date||"")||(b.r.startedAt||"").localeCompare(a.r.startedAt||""));}
function historyHtml(filter={}){
 const eligible=historyRows().filter(({x})=>(!filter.from||x.date>=filter.from)&&(!filter.to||x.date<=filter.to)&&(!filter.cycle||x.cycleId===filter.cycle)&&(!filter.discipline||x.discipline===filter.discipline)&&(!filter.folder||T.inStudyFolder?.(x.cycleId,filter.folder)));
 const match=window.OrbitaAgenda?.inspect?.matchTextRows;
 const result=match?match(eligible,filter.q||"",({x})=>[x.discipline,x.topic,x.area,T.cycle?.(x.cycleId)?.title,T.folder?.(T.folderOf?.(T.cycle?.(x.cycleId)))?.title].filter(Boolean).join(" ")):{list:eligible,similar:false};
 const rows=result.list.slice(0,filter.limit||40);
 if(!rows.length)return '<p class="note">Ainda não há sessões cronometradas.</p>';
 return (result.similar?'<p class="note">Resultados semelhantes:</p>':"")+'<div class="s7-history"><strong>Histórico das sessões · '+result.list.length+'</strong>'+
 rows.map(({r,x})=>{
  const correction=window.OrbitaStage4?.inspect?.studyCorrection?.(x.date,x.id);
  const prep=(r.pauses||[]).filter(p=>p.kind==="preparation").reduce((n,p)=>n+Math.max(0,(p.endedAt||(timing.active?.sessionId===r.sessionId&&timing.active.phase==="paused"?clock():p.startedAt))-p.startedAt),0);
  return '<div class="s7-history-row"><div><strong>'+E(x.discipline||"Estudo")+'</strong><small>'+E(x.date||"")+' · '+E(x.status==="done"?"Concluída":"Parcial/em andamento")+'</small></div>'+
   '<div><span>Estudo '+E(correction?(correction.minutes===null?"Sem duração":duration(correction.minutes*60000)):duration(studyMs(r)))+(correction?" · retificado":"")+'</span><span>Pausado '+E(duration(pauseMs(r)))+'</span>'+(Number(r.unaccountedMs)>0?'<span>Desconsiderado '+E(duration(r.unaccountedMs))+'</span>':"")+'<small>Preparação '+E(duration(prep))+' · '+(r.pauses||[]).length+' pausa(s) registradas</small></div><button type="button" class="btn small ghost s7-history-detail" data-s4="historyDetail" data-date="'+A(x.date)+'" data-id="'+A(x.id)+'" aria-label="Detalhes da sessão" title="Detalhes">›</button></div>';
 }).join("")+'</div>'+(result.list.length>rows.length?'<button class="btn small ghost" data-profile-act="timerMore">Carregar mais</button>':"");
}

function removeDeletedSession(id){
 if(timing.active?.sessionId===id)throw Error("Encerre ou descarte o cronômetro antes de excluir a sessão.");
 if(record(id)){delete timing.records[id];lastUndo=null;}
 if(timing.alarm?.sessionId===id)dismissAlarm();
}
function sessionMenu(id){
 const x=session(id),r=record(id);
 const mayUndo=lastUndoAvailable(id);
 if(!x||(!r&&!mayUndo)||V?.isClosed?.(x.date))return "";
 return '<button class="btn small ghost s7-manage-trigger" aria-label="Gerenciar cronometragem" title="Gerenciar cronometragem" data-s7="manage" data-id="'+A(id)+'">⋯</button>';
}

function decorate(route,html){
 if(route==="inicio"){
  // The fixed control slots stay present even when there is no timer or menu.
  html=html.replace(/(<span class="study-control-(?:timer|menu)" data-s7-slot="(timer|manage)" data-id="([^"]+)">)<\/span>/g,(_all,open,kind,id)=>open+(kind==="timer"?homeButtons(id):sessionMenu(id))+"</span>");
  // Cronômetro dentro do próprio quadro de estudos (nunca no topo global).
  // Independent slot: collapsing study indicators must never hide a live timer.
  html=html.replace("<!--s7-study-timer-->",timing.active&&session(timing.active.sessionId)?.date===C.state.date?ring():"");
  return html;
 }
 if(route==="evolucao"&&(!window.OrbitaStage4?.section||window.OrbitaStage4.section()==="timing")){
  const m=metrics(),week=metrics({from:C.addDays(C.today(),-6),to:C.today()}),ratio=m.ratio===null?"—":m.ratio+"%";
  return html+'<section class="card s7-stats"><div class="card-head"><h2>Tempo de concentração e pausas</h2><span class="note">Registros do cronômetro</span></div><div class="s7-stat-grid"><div><small>Estudo efetivo</small><strong>'+E(duration(m.studyMs))+'</strong></div><div><small>Tempo pausado</small><strong>'+E(duration(m.pauseMs))+'</strong></div><div><small>Preparação de material</small><strong>'+E(duration(m.preparationMs))+'</strong></div><div><small>Parcela em estudo</small><strong>'+E(ratio)+'</strong></div></div><p class="note">A quantidade de pausas, isoladamente, não indica baixa produtividade. O orientador considera duração e contexto; tempo de estudo não prova aprendizagem.</p><p class="note">Últimos 7 dias: '+E(duration(week.studyMs))+' estudados e '+E(duration(week.pauseMs))+' em pausas.</p>'+(window.OrbitaOrganize?.profileTimer?window.OrbitaOrganize.profileTimer():historyHtml())+'</section>';
 }
 if(route==="configuracoes"&&(!C.preferenceSection||C.preferenceSection==="timer"))return html+settingsPanel();
 return html;
}
function option(value,label,selected){return '<option value="'+A(value)+'" '+(selected===value?"selected":"")+'>'+E(label)+'</option>';}
function soundOptions(value){return option("orbita","Alarme Órbita · som incluído",value)+option("bell","Sino de conclusão",value)+option("digital","Alarme digital",value)+option("soft","Aviso suave",value)+option("custom","Meu áudio",value)+option("none","Silencioso",value);}

function s7Switch(id,enabled,title){
 return '<label class="s7-switch" for="'+A(id)+'"><input id="'+A(id)+'" type="checkbox" aria-label="'+A(title)+'" '+(enabled?"checked":"")+'><span class="s7-switch-track" aria-hidden="true"></span></label>';
}
function s7SettingRow(title,control,hint="",extra=""){
 return '<div class="setting-row s7-setting-row '+extra+'"><div class="s7-setting-copy"><strong>'+E(title)+'</strong>'+(hint?'<details class="pref-hint"><summary aria-label="Mais informações">ⓘ</summary><small>'+E(hint)+'</small></details>':"")+'</div><div class="s7-setting-control">'+control+'</div></div>';
}
function s7AudioPicker(which,name){
 const id="s7-upload-"+which,saveName=settings()[which==="finish"?"finishUploadName":"pauseUploadName"];
 return '<div class="s7-audio-picker"><input class="s7-file-input" id="'+id+'" type="file" aria-label="Escolher '+A(name)+'" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac">'+
 '<label class="btn small ghost s7-file-action" for="'+id+'"><span aria-hidden="true">＋</span> Escolher áudio</label>'+
 '<span class="s7-file-status" role="status" id="s7-upload-status-'+which+'">'+E(saveName||"Nenhum arquivo enviado")+'</span></div>';
}
function effectSettings(q){const switchRow=(key,label)=>s7SettingRow(label,s7Switch("s7-setting-"+key,q[key],label));const volumeRow=(key,label)=>s7SettingRow(label,'<input type="range" id="s7-setting-'+key+'" aria-label="'+label+'" min="0" max="100" value="'+Number(q[key])+'">');return '<section class="s7-setting-group s7-setting-group-wide"><header class="s7-group-head"><div><h3>Sons de interação e Diário</h3><p>Personalize o feedback sonoro</p></div></header><details class="pref-details"><summary>Interações</summary><div class="pref-detail-body">'+switchRow("interactionSounds","Sons de interação")+s7SettingRow("Estilo",'<select class="pref-select" id="s7-setting-interactionPreset" aria-label="Estilo sonoro">'+[["space","Espacial"],["minimal","Minimalista"],["digital","Digital"],["soft","Suave"]].map(([v,t])=>option(v,t,q.interactionPreset)).join("")+'</select>')+volumeRow("interactionVolume","Volume de interação")+switchRow("interactionTimer","Cronômetro")+switchRow("interactionTasks","Focos, tarefas e fechamento")+switchRow("interactionHabits","Rotinas")+switchRow("interactionNavigation","Navegação")+'<button class="btn small ghost" data-s7="effectPreview" data-kind="start">Ouvir prévia</button></div></details><details class="pref-details"><summary>Diário</summary><div class="pref-detail-body">'+switchRow("diarySounds","Sons do Diário")+volumeRow("diaryVolume","Volume do Diário")+switchRow("diaryWrite","Escrita sobre papel")+switchRow("diaryErase","Borracha")+switchRow("diaryPages","Movimentação de páginas")+'<div class="s7-test-actions"><button class="btn small ghost" data-s7="effectPreview" data-kind="write">Escrita</button><button class="btn small ghost" data-s7="effectPreview" data-kind="erase">Borracha</button><button class="btn small ghost" data-s7="effectPreview" data-kind="page">Papel</button></div></div></details></section>';}
function settingsPanel(){
 const q=settings(),number=(id,value,min,max,suffix)=>'<div class="s7-numeric"><input id="s7-setting-'+id+'" type="number" inputmode="numeric" min="'+min+'" max="'+max+'" value="'+Number(value)+'" aria-label="'+A(id)+'">'+(suffix?'<span>'+E(suffix)+'</span>':"")+'</div>';
 return '<section class="card s7-settings" aria-label="Preferências do cronômetro">'+
 '<div class="card-head"><div><h2>Cronômetro e alarmes</h2><p class="s7-settings-intro">Ajuste o ritmo de estudo e os avisos.</p></div></div>'+
 '<div class="s7-settings-grid">'+
 '<section class="s7-setting-group" aria-labelledby="s7-study-heading">'+
 '<header class="s7-group-head"><span class="s7-group-icon" aria-hidden="true">◷</span><div><h3 id="s7-study-heading">Ritmo de estudo</h3><p>Contagem e intervalos</p></div></header>'+
 s7SettingRow("Método",'<select class="pref-select" id="s7-setting-mode" aria-label="Método de estudo">'+option("continuous","Contínuo",q.mode)+option("pomodoro","Pomodoro (25/5)",q.mode)+option("custom","Personalizado",q.mode)+'</select>')+
 s7SettingRow("Meta padrão",number("goalMin",q.goalMin,1,720,"min"))+
 (q.mode==="custom"?s7SettingRow("Bloco personalizado",number("blockMin",q.blockMin,1,180,"min"))+
 s7SettingRow("Descanso personalizado",number("restMin",q.restMin,1,90,"min")):"")+
 s7SettingRow("Avisar pausa prolongada",number("pauseMinutes",q.pauseMinutes,0,240,"min"),"0 para desativar")+
 s7SettingRow("Proteção após a meta",'<select class="pref-select" id="s7-setting-autoPauseMinutes" aria-label="Tolerância após a meta antes de interromper o excedente">'+[["0","Desativada"],["5","5 minutos"],["10","10 minutos (padrão)"],["15","15 minutos"],["30","30 minutos"]].map(([v,t])=>option(v,t,String(q.autoPauseMinutes))).join("")+'</select>',"Nunca pausa durante a meta. Após atingi-la, interrompe apenas o excedente sem interação; Continuar estudando confirma a extensão.")+
 s7SettingRow("Verificar possível esquecimento",'<select class="pref-select" id="s7-setting-inactivityWarningMinutes" aria-label="Aviso de possível esquecimento">'+[["0","Desativado"],["30","30 minutos"],["60","1 hora (padrão)"],["120","2 horas"]].map(([v,t])=>option(v,t,String(q.inactivityWarningMinutes))).join("")+'</select>',"Aviso discreto: não pausa nem encerra o estudo")+
 s7SettingRow("Repetir lembrete",s7Switch("s7-setting-repeatPause",q.repeatPause,"Repetir lembrete de pausa"))+
 '</section>'+
 '<section class="s7-setting-group" aria-labelledby="s7-sound-heading">'+
 '<header class="s7-group-head"><span class="s7-group-icon" aria-hidden="true">♫</span><div><h3 id="s7-sound-heading">Sons e efeitos</h3><p>Escolha como será avisado</p></div></header>'+
 s7SettingRow("Som de conclusão",'<select class="pref-select" id="s7-setting-finishSound" aria-label="Som de conclusão">'+soundOptions(q.finishSound)+'</select>')+
 s7SettingRow("Som de pausa",'<select class="pref-select" id="s7-setting-pauseSound" aria-label="Som de pausa">'+soundOptions(q.pauseSound)+'</select>')+
 s7SettingRow("Lembrete durante a pausa",'<select class="pref-select" id="s7-setting-pauseReminderMode" aria-label="Alarme durante toda a pausa">'+
 option("off","Desativado",q.pauseReminderMode)+option("continuous","Som contínuo até silenciar",q.pauseReminderMode)+option("interval","Apitos periódicos",q.pauseReminderMode)+option("manual","Apito manual a cada 5 segundos",q.pauseReminderMode)+'</select>',"Opcional: silenciar não encerra a pausa. Alguns celulares impedem áudio com a tela bloqueada.")+
 (q.pauseReminderMode==="interval"?s7SettingRow("Intervalo dos apitos",'<select class="pref-select" id="s7-setting-pauseIntervalSeconds" aria-label="Intervalo dos apitos">'+[5,10,20,30].map(n=>option(String(n),n+" segundos",String(q.pauseIntervalSeconds))).join("")+'</select>'):"")+
 s7SettingRow("Repetir som de conclusão",s7Switch("s7-setting-loopFinish",q.loopFinish,"Repetir som de conclusão"))+
 s7SettingRow("Repetir som de pausa",s7Switch("s7-setting-loopPause",q.loopPause,"Repetir som de pausa"))+
 s7SettingRow("Desligar som por inatividade",'<select class="pref-select" id="s7-setting-alarmIdleMinutes" aria-label="Tempo até desligar alarme">'+[["0","Não desligar automaticamente"],["5","5 minutos"],["10","10 minutos"],["15","15 minutos (padrão)"],["30","30 minutos"]].map(([v,t])=>option(v,t,String(q.alarmIdleMinutes))).join("")+'</select>',"O som é silenciado; a sessão e a pausa continuam")+
 s7SettingRow("Áudio próprio · conclusão",s7AudioPicker("finish","áudio de conclusão"),"Recorte e compressão automáticos","s7-setting-row-file")+
 s7SettingRow("Áudio próprio · pausa",s7AudioPicker("pause","áudio de pausa"),"Até 5 segundos de áudio salvo","s7-setting-row-file")+
 s7SettingRow("Prévia de áudio",'<div class="s7-test-actions"><button class="btn small ghost" data-s7="previewFinish">Conclusão</button><button class="btn small ghost" data-s7="previewPause">Pausa</button><button class="btn small ghost" data-s7="stopPreview">Parar</button></div>')+
 s7SettingRow("Restaurar sons",'<div class="s7-test-actions"><button class="btn small ghost" data-s7="resetFinish">Conclusão</button><button class="btn small ghost" data-s7="resetPause">Pausa</button></div>')+
 s7SettingRow("Volume",'<div class="s7-volume"><span aria-hidden="true">♪</span><input id="s7-setting-volume" aria-label="Volume do alarme" type="range" min="0" max="100" value="'+Number(q.volume)+'"></div>')+
 (hardEnabled()?s7SettingRow("Volume do Implacável",'<div class="s7-volume"><input id="s7-setting-bossVolume" aria-label="Volume do Implacável" type="range" min="0" max="100" value="'+Number(q.bossVolume)+'"></div>'):"")+
 s7SettingRow("Efeito visual ao concluir",s7Switch("s7-setting-visual",q.visual,"Efeito visual ao concluir"))+
 '</section>'+
 '<section class="s7-setting-group s7-setting-group-wide" aria-labelledby="s7-notification-heading">'+
 '<header class="s7-group-head"><span class="s7-group-icon" aria-hidden="true">◎</span><div><h3 id="s7-notification-heading">Notificações</h3><p>Windows, Android e avisos no Órbita</p></div></header>'+
 '<div class="s7-notification-grid">'+
 s7SettingRow("Notificações do dispositivo",'<button type="button" class="btn small '+(q.desktopNotifications?"ghost":"primary")+'" data-s7="notification">'+(q.desktopNotifications?"Desativar":"Ativar notificações")+'</button>',"Requer permissão do navegador")+
 s7SettingRow("Testar alarmes",'<div class="s7-test-actions"><button type="button" class="btn small ghost" data-s7="testNotification">Testar conclusão</button><button type="button" class="btn small ghost" data-s7="testPauseNotification">Testar pausa</button></div>')+
 '</div></section>'+effectSettings(q)+
 '</div></section>';
}
function tick(){
 window.OrbitaStage4?.inspect?.finishBossOperation?.();window.OrbitaStage4?.inspect?.commandEventTick?.();syncBossTrack();
 if(timing.active?.phase!=="paused"&&(pauseReminderAudio||pauseReminderSource||pauseReminderInterval!==null))stopPauseReminder();
 autoPauseForInactivity();
 autoSilenceAlarm();
 const a=timing.active,r=activeRecord();
 if(!a||!r){updateTabIndicator();return;}
 const x=session(a.sessionId),studied=studyMs(r),paused=pauseMs(r),goal=Math.max(1,Number(r.goalMin)||90)*60000;
 updateTabIndicator();
 const el=$('s7-circle');
 if(el){el.style.setProperty("--s7-progress",Math.min(100,studied/goal*100)+"%");const gradient=correctedGradient(r,goal);if(gradient)el.style.setProperty("--s7-corrected-gradient",gradient);else el.style.removeProperty?.("--s7-corrected-gradient");}
 const clockEl=document.querySelector('[data-s7-el="clock"]');
 if(clockEl)clockEl.textContent=fmtMs(a.phase==="idle"?idleSpans(r,a).total:a.phase==="paused"?pausedElapsed(a):Math.max(0,goal-studied));
 const dayPause=document.querySelector('[data-s7-el="dayPause"]');
 if(dayPause&&x?.date===C.state.date&&a.phase==="paused"){
  const label=C.hoursLabel?C.hoursLabel(dayPauseMs(x.date)/3600000):duration(dayPauseMs(x.date));
  if(dayPause.textContent!==label){dayPause.textContent=label;dayPause.parentElement?.setAttribute("aria-label","Pausas: "+label);}
 }
 const sEl=document.querySelector('[data-s7-el="study"]'),pEl=document.querySelector('[data-s7-el="pause"]');
 if(sEl)sEl.textContent=fmtMs(studied);
 if(pEl)pEl.textContent=fmtMs(paused);
 const pauseLeft=document.querySelector('[data-s7-el="pauseLeft"]'),currentPause=r.pauses.at(-1);
 if(pauseLeft&&a.phase==="paused"&&currentPause?.plannedMinutes)pauseLeft.textContent=fmtMs(Math.max(0,currentPause.plannedMinutes*60000-pausedElapsed(a)));
 if(studied>=goal){for(const b of document.querySelectorAll?.('[data-s7="partial"]')||[])b.remove();const note=document.querySelector('[data-s7-partial-note]');if(note)note.textContent="Concluir avança o ciclo quando aplicável.";}
 if(a.phase==="idle"||heldAt()!==null)return;
 if(!r.goalNotified&&studied>=goal){r.goalNotified=true;persist();alertUser("Você alcançou a meta de estudo. Pode continuar ou finalizar a sessão.","finish");}
 if(a.phase==="running"&&!inactivityPrompt&&Number(settings().inactivityWarningMinutes)>0&&clock()-activityAt>=Number(settings().inactivityWarningMinutes)*60000){
  inactivityPrompt=true;C.notify("O cronômetro continua estudando. Se esqueceu de pausar, use Corrigir tempo do cronômetro. Nenhum tempo foi alterado.");
 }
 if(a.phase==="running"&&!r.overtimeWarned&&studied>=goal+120*60000){r.overtimeWarned=true;persist();C.notify("O cronômetro está ativo há muito tempo. Se esqueceu de pausar, utilize Corrigir horário.");}
 if(a.phase==="paused"){
  hardPauseTick(a,r);
  const pp=r.pauses.at(-1);
  const threshold=Number(settings().pauseMinutes)*60000;
  if(threshold>0&&!pp?.plannedMinutes){
   const n=Math.floor(pausedElapsed(a)/threshold);
   if(n>=1&&n>a.alertIndex&&(settings().repeatPause||a.alertIndex===0)){
    a.alertIndex=n;persist();alertUser("O estudo continua pausado. Se você já retomou, corrija o horário no cronômetro.","pause");
   }
  }
  const restThreshold=pp?.plannedMinutes|| (r.mode==="pomodoro"?5:r.mode==="custom"?Number(settings().restMin):0);
  if(pp?.kind==="scheduled"&&restThreshold>0&&!pp.restNotified&&pausedElapsed(a)>=restThreshold*60000){
   pp.restNotified=true;persist();alertUser(pp.plannedMinutes?"Sua pausa de "+pp.plannedMinutes+" minuto(s) terminou. Retome quando estiver pronto.":"Sua pausa programada terminou. Retome quando estiver pronto.","pause");
  }
 }else if(r.mode!=="continuous"){
  const step=(r.mode==="pomodoro"?25:Number(settings().blockMin))*60000;
  const blocks=step>0?Math.floor(studied/step):0;
  if(blocks>r.lastBlockAlert&&studied<goal){r.lastBlockAlert=blocks;persist();alertUser("Bloco de concentração concluído. Você pode fazer uma pausa programada.","block");}
 }
}
// Compactação local. WAV PCM mono 11.025 kHz/16 bits; até 5 segundos ≈ 108 KB.
function compactWav(decoded){
 const rate=11025,seconds=Math.min(5,decoded.duration);
 if(!Number.isFinite(seconds)||seconds<=0||!decoded.numberOfChannels||!decoded.length)throw Error("Não foi possível encontrar áudio válido neste arquivo.");
 const count=Math.max(1,Math.min(rate*5,Math.floor(seconds*rate)));
 const bytes=new Uint8Array(44+count*2),view=new DataView(bytes.buffer);
 const ascii=(at,word)=>{for(let i=0;i<word.length;i++)view.setUint8(at+i,word.charCodeAt(i));};
 ascii(0,"RIFF");view.setUint32(4,bytes.length-8,true);ascii(8,"WAVE");ascii(12,"fmt ");
 view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
 view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);
 view.setUint16(34,16,true);ascii(36,"data");view.setUint32(40,count*2,true);
 const channels=Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i));
 for(let i=0;i<count;i++){
  const at=Math.min(decoded.length-1,i*decoded.sampleRate/rate),left=Math.floor(at),right=Math.min(decoded.length-1,left+1),fraction=at-left;
  let v=0;for(const ch of channels)v+=ch[left]*(1-fraction)+ch[right]*fraction;
  v=Math.max(-1,Math.min(1,v/channels.length));
  const t=i/rate,duration=count/rate,fade=Math.min(1,t/.006,Math.max(0,(duration-t)/.045));
  view.setInt16(44+i*2,Math.round(v*fade*32767),true);
 }
 let binary="";
 for(let i=0;i<bytes.length;i+=4096)binary+=String.fromCharCode(...bytes.subarray(i,i+4096));
 return {value:"data:audio/wav;base64,"+btoa(binary),bytes:bytes.length,seconds:count/rate};
}
async function upload(which,file){
 if(!file)return;
 if(uploadBusy[which])throw Error("Já existe um áudio sendo processado para este aviso.");
 if(file.size===0||file.size>40*1024*1024)throw Error("Selecione um áudio de até 40 MB. O Órbita irá reduzi-lo automaticamente.");
 if(file.type&&!file.type.startsWith("audio/")&&!/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name))throw Error("Selecione um arquivo de áudio válido.");
 const AC=window.AudioContext||window.webkitAudioContext;
 if(!AC)throw Error("Este navegador não oferece compactação de áudio.");
 uploadBusy[which]=true;
 const status=$("s7-upload-status-"+which);
 if(status)status.textContent="Preparando áudio...";
 try{
  audioContext=audioContext||new AC();
  const buffer=await file.arrayBuffer();
  let decoded;
  try{decoded=await audioContext.decodeAudioData(buffer);}catch{throw Error("Não foi possível decodificar este áudio. Tente MP3 ou WAV.");}
  const result=compactWav(decoded);
  if(result.bytes>120*1024||result.value.length>170000)throw Error("O áudio não coube no limite de armazenamento.");
  const q=settings(),prefix=which==="finish"?"finish":"pause",name=String(file.name||"Áudio personalizado").slice(0,100);
  const keys=[prefix+"Upload",prefix+"Sound",prefix+"UploadName",prefix+"UploadSeconds",prefix+"UploadBytes"];
  const prior=Object.fromEntries(keys.map(key=>[key,q[key]]));
  q[prefix+"Upload"]=result.value;q[prefix+"Sound"]="custom";
  q[prefix+"UploadName"]=name;q[prefix+"UploadSeconds"]=Number(result.seconds.toFixed(1));q[prefix+"UploadBytes"]=result.bytes;
  if(C.save()===false){for(const key of keys){if(prior[key]===undefined)delete q[key];else q[key]=prior[key];}throw Error("Não foi possível salvar. Verifique o armazenamento do navegador.");}
  C.render();
  C.notify('Áudio "'+name+'" salvo. '+result.seconds.toFixed(1)+' s · '+Math.round(result.bytes/1024)+' KB.');
 }finally{
  uploadBusy[which]=false;
  const current=$("s7-upload-status-"+which);
  if(current&&current.textContent==="Preparando áudio...")current.textContent="Selecione outro arquivo para tentar novamente.";
 }
}
const numeric={goalMin:[1,720],blockMin:[1,180],restMin:[1,90],pauseMinutes:[0,240],volume:[0,100],bossVolume:[0,100],interactionVolume:[0,100],diaryVolume:[0,100],pauseIntervalSeconds:[5,30],alarmIdleMinutes:[0,30],inactivityWarningMinutes:[0,120],autoPauseMinutes:[0,30]};
const strings={interactionPreset:["space","minimal","digital","soft"],mode:["continuous","pomodoro","custom"],finishSound:["orbita","bell","digital","soft","custom","none"],pauseSound:["orbita","bell","digital","soft","custom","none"],pauseReminderMode:["off","continuous","interval","manual"]};
// Evita dupla contabilização se a pessoa tentar concluir/registrar a sessão com o timer ainda aberto.
document.addEventListener("click",e=>{
 const b=e.target.closest?.('[data-s3="quickDone"],[data-s3="recordSession"]');
 if(!b||!timing.active||b.dataset.id!==timing.active.sessionId)return;
 e.preventDefault();e.stopImmediatePropagation();
 C.notify("Encerre o cronômetro para registrar ou concluir esta sessão.");
},true);
document.addEventListener("click",e=>{
 const b=e.target.closest?.("[data-s7]");if(!b||b.disabled)return;
 if(b.dataset.s7!=="togglePauseSound")closeTimerMenus();
 e.preventDefault();
 try{
  const act=b.dataset.s7;
  if(act==="start")start(b.dataset.id,{fromUi:true});
  else if(act==="startFromPrefill")start(b.dataset.id,{usePrefill:true});
  else if(act==="startFresh")start(b.dataset.id,{ignorePrefill:true});
  else if(act==="linkedUseStart"){const form=b.closest("#s7-linked-form"),input=form?.querySelector('[name="linkedStart"]');if(input&&b.dataset.start){input.value=b.dataset.start;syncLinkedForm(form,"start");}}
  else if(act==="timedPause")timedPauseModal();
  else if(act==="pause")pause(b.dataset.kind||"rest",true);
  else if(act==="hardResume"){C.closeModal();if(hardEnabled()&&timing.active?.phase==="paused")resume();}
   else if(act==="pauseKind")changePause(b.dataset.kind||"rest");
   else if(act==="togglePauseSound"){togglePauseSound();openTimerMenu("pause");}
  else if(act==="resume")resume();
  else if(act==="silencePauseReminder")silencePauseReminder();
  else if(act==="replayPauseReminder")replayPauseReminder();
  else if(act==="resumeIdle")resumeIdle(idleIncluded());
   else if(act==="finishIdle")askFinish(true,idleIncluded());
  else if(act==="finishNotDone")finishAsNotDone();
  else if(act==="finishChoices")finishChoices();
  else if(act==="finish")askFinish(true);
  else if(act==="partial")askFinish(false);
  else if(act==="correct")correctModal();
  else if(act==="quickDelta"||act==="quickPreset"){const form=b.closest("#s7-quick-form"),input=form?.querySelector('[name="minutes"]');if(input){input.value=String(Math.max(Number(input.min)||0,act==="quickPreset"?Number(b.dataset.minutes):Number(input.value)+Number(b.dataset.minutes)));if(act==="quickPreset"){const sec=form.querySelector('[name="seconds"]');if(sec)sec.value="0";}updateQuick(form);}}
  else if(act==="manage")manageModal(b.dataset.id);
  else if(act==="editTotals")editTotalsModal(b.dataset.id);
  else if(act==="editStart")editStartModal(b.dataset.id);
  else if(act==="pauses")pausesModal(b.dataset.id);
  else if(act==="editPause")editPauseModal(b.dataset.id,Number(b.dataset.index));
  else if(act==="deletePause")deletePause(b.dataset.id,Number(b.dataset.index));
  else if(act==="clearPauses")clearPauses(b.dataset.id);
  else if(act==="reset")resetTimer(b.dataset.id);
  else if(act==="discard")discardTimer(b.dataset.id);
  else if(act==="transfer")moveModal(b.dataset.id,false);
  else if(act==="split")moveModal(b.dataset.id,true);
  else if(act==="undo")undo();
  else if(act==="cancelAccidentalPause")cancelAccidentalPause();
  else if(act==="resetCurrentPause")resetCurrentPause();
  else if(act==="alarmSilence")silenceAlarm();
  else if(act==="alarmReplay")replayAlarm();
  else if(act==="alarmDismiss")dismissAlarm();
  else if(act==="alarmContinue")confirmOvertime();
   else if(act==="alarmReviewIdle")reviewIdle();
  else if(act==="alarmResume"){if(timing.active?.phase==="paused")resume();else dismissAlarm();}
  else if(act==="alarmCorrect")correctModal();
  else if(act==="alarmFinish"){if(timing.active?.phase==="idle")reviewIdle();else askFinish(true);}
  else if(act==="notification"){
   if(settings().desktopNotifications){settings().desktopNotifications=false;persist();C.render();C.notify("Notificações do dispositivo desativadas.");}
   else if(!window.Notification||!window.isSecureContext)C.notify("Notificações do dispositivo indisponíveis neste navegador.");
   else Promise.resolve(window.Notification.requestPermission()).then(p=>{
    settings().desktopNotifications=p==="granted";persist();C.render();
    C.notify(p==="granted"?"Notificações do dispositivo ativadas.":"Permissão não concedida. Verifique as configurações do navegador.");
   }).catch(()=>C.notify("Não foi possível solicitar permissão de notificações."));
  }
  else if(act==="effectPreview")playEffect(b.dataset.kind,true);
  else if(act==="previewFinish")previewSelected("finish");
  else if(act==="previewPause")previewSelected("pause");
  else if(act==="stopPreview")stopPreview();
  else if(act==="resetFinish")resetSound("finish");
  else if(act==="resetPause")resetSound("pause");
  else if(act==="testNotification")showDemoAlarm("test");
  else if(act==="testPauseNotification")showDemoAlarm("pause");
 }catch(err){C.notify(err.message||"Não foi possível controlar o cronômetro.");console.error(err);}
});
document.addEventListener("click",e=>{
 const trigger=e.target.closest?.("[data-s7-menu]");
 if(trigger){e.preventDefault();openTimerMenu(trigger.dataset.s7Menu);return;}
 if(!e.target.closest?.(".s7-flyout"))closeTimerMenus();
});
document.addEventListener("contextmenu",e=>{if(e.target.closest?.("[data-s7-context]")){e.preventDefault();openTimerMenu("pause");}});
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&!e.defaultPrevented)closeTimerMenus();
 if((e.key==="ContextMenu"||(e.shiftKey&&e.key==="F10"))&&e.target.closest?.("[data-s7-context]")){e.preventDefault();openTimerMenu("pause");}
});
window.addEventListener("resize",closeTimerMenus);

document.addEventListener("submit",e=>{
 // Um input name="id" pode sobrescrever form.id como propriedade nomeada do DOM.
 const id=e.target?.getAttribute?.("id")||e.target?.id;
 if(!["s7-linked-form","s7-quick-form","s7-range-form","s7-end-form","s7-correction-form","s7-correct-rest","s7-reallocate-form","s7-correct-totals","s7-timed-pause-form","s7-edit-totals","s7-edit-start","s7-edit-pause","s7-move-record"].includes(id))return;
 e.preventDefault();
 const data=new FormData(e.target);
 try{
  if(id==="s7-linked-form"){const input=readLinkedInput(e.target);applyLinkedEdit(input.id,input);}
  else if(id==="s7-quick-form")quickAdjustment(String(data.get("kind")),data.get("minutes"),String(data.get("nextPhase")||"running"),data.get("seconds"));
  else if(id==="s7-range-form"){const d=readRange(e.target);reclassifyRange(d.start,d.end,d.kind,d.next);}
  else if(id==="s7-end-form"){const a=timing.active;if(!a)throw Error("Cronômetro indisponível.");finish(data.get("status")==="done",readMoment(data.get("end"),[a.since,timerNow()]));if(!timing.active)C.closeModal();}
  else if(id==="s7-correction-form"){const a=timing.active;if(!a)throw Error("Cronômetro indisponível.");correction(readMoment(data.get("moment"),[a.since,timerNow()]));}
  else if(id==="s7-correct-rest")correctRestMinutes(data.get("minutes"),data.get("seconds"));
  else if(id==="s7-reallocate-form")reallocateCurrent(data.get("studyMin"),data.get("studySec"),data.get("restMin"),data.get("restSec"),String(data.get("nextPhase")||"running"));
  else if(id==="s7-correct-totals")correctSessionTotals(data.get("studyMinutes"),data.get("restMinutes"),String(data.get("nextPhase")||"running"));
   else if(id==="s7-timed-pause-form")startTimedPause(data.get("minutes"),data.get("reason"));
  else if(id==="s7-edit-totals")editTotals(String(data.get("id")),Number(data.get("study")),Number(data.get("paused")),String(data.get("reason")||""));
  else if(id==="s7-edit-start")editStart(String(data.get("sessionId")||data.get("id")),new Date(data.get("start")).getTime());
  else if(id==="s7-edit-pause")editPause(String(data.get("id")),Number(data.get("index")),new Date(data.get("start")).getTime(),new Date(data.get("end")).getTime(),String(data.get("kind")));
  else if(id==="s7-move-record")moveRecord(String(data.get("id")),String(data.get("target")),data.get("operation")==="split",Number(data.get("minutes")));
 }catch(err){C.notify(err.message||"Confira os valores informados.");}
});
document.addEventListener("input",e=>{const el=e.target,linked=el?.closest?.("#s7-linked-form"),totals=el?.closest?.("#s7-correct-totals"),quick=el?.closest?.("#s7-quick-form"),range=el?.closest?.("#s7-range-form");if(linked){const field=el.name==="linkedStart"?"start":el.name==="linkedStudyMin"||el.name==="linkedStudySec"?"study":el.name==="linkedPauseMin"||el.name==="linkedPauseSec"?"pause":"";syncLinkedForm(linked,field);}if(totals)updateTotalsPreview(totals);if(quick)updateQuick(quick);if(range)updateRange(range);});
document.addEventListener("change",e=>{const el=e.target,linked=el?.closest?.("#s7-linked-form"),quick=el?.closest?.("#s7-quick-form"),range=el?.closest?.("#s7-range-form");if(linked){const field=el.name==="linkedStart"?"start":el.name==="linkedStudyMin"||el.name==="linkedStudySec"?"study":el.name==="linkedPauseMin"||el.name==="linkedPauseSec"?"pause":"";syncLinkedForm(linked,field);}if(quick){if(el.name==="kind"){const sec=quick.querySelector("[data-s7-idle-seconds]"),min=quick.querySelector('[name="minutes"]');if(sec){sec.hidden=el.value!=="resume";sec.querySelector("input").disabled=sec.hidden;if(min){min.min=sec.hidden?"1":"0";if(sec.hidden&&Number(min.value)<1)min.value="1";}}const section=quick.querySelector("[data-s7-quick-next]");if(section)section.hidden=el.value==="start";const phase=quick.querySelector('[name="nextPhase"]');if(phase&&el.value==="resume")phase.value="running";}updateQuick(quick);}if(range){if(el.name==="interval"){const chosen=el.selectedOptions?.[0];if(chosen){range.querySelector('[name="start"]').value=chosen.dataset.start;range.querySelector('[name="end"]').value=chosen.dataset.end;}}updateRange(range);}});
for(const type of ["pointerdown","keydown","touchstart"]){document.addEventListener(type,noteActivity,{passive:true});}
document.addEventListener("change",e=>{
 const el=e.target;if(!el)return;
 if(el.hasAttribute?.("data-s7-idle-include")){idleSelection=el.checked?idleKey():null;return;}
 if(el.id==="s7-current-kind"){changePause(el.value);return;}
 if(el.id==="s7-upload-finish"||el.id==="s7-upload-pause"){
  const which=el.id==="s7-upload-finish"?"finish":"pause",file=el.files?.[0];
  el.value=""; // Permite selecionar o mesmo arquivo várias vezes.
  if(file)upload(which,file).catch(err=>{C.notify(err.message);const status=$("s7-upload-status-"+which);if(status)status.textContent=err.message;});
  return;
 }
 if(!el.id?.startsWith("s7-setting-"))return;
 const key=el.id.slice("s7-setting-".length);
 if(key==="bossVolume"&&!hardEnabled())return;
 if(key in numeric){
  const n=Number(el.value),[min,max]=numeric[key];
  if(!Number.isFinite(n)||n<min||n>max)return C.notify("Valor inválido.");
  if(key==="alarmIdleMinutes"&&![0,5,10,15,30].includes(n)||key==="inactivityWarningMinutes"&&![0,30,60,120].includes(n)||key==="autoPauseMinutes"&&![0,5,10,15,30].includes(n))return C.notify("Escolha um dos intervalos disponíveis.");
  if(key==="pauseIntervalSeconds"&&![5,10,20,30].includes(n))return;
  settings()[key]=n;
  if((key==="volume"||key==="pauseIntervalSeconds")&&timing.active?.phase==="paused"){startPauseReminder();}
  if(key==="volume"&&activeAlarm()&&!activeAlarm().silenced)alarmSound(activeAlarm().which);
  if(key==="bossVolume")syncBossTrack();
  if(key==="alarmIdleMinutes"){if(!autoSilenceAlarm())scheduleAlarmTimeout();}
  if(key==="inactivityWarningMinutes")inactivityPrompt=false;
  if(key==="autoPauseMinutes"&&n>0)autoPauseForInactivity();
 }else if(key in strings){
  if(!strings[key].includes(el.value))return;
  settings()[key]=el.value;
  if((key==="pauseReminderMode"||key==="pauseSound")&&timing.active?.phase==="paused"){pauseReminderSilenced=false;timing.active.pauseSoundSilenced=false;startPauseReminder();}
 }else if(["visual","repeatPause","loopFinish","loopPause","interactionSounds","interactionTimer","interactionTasks","interactionHabits","interactionNavigation","diarySounds","diaryWrite","diaryErase","diaryPages"].includes(key))settings()[key]=el.checked;
 else return;
 if(key.startsWith("interaction")||key.startsWith("diary"))stopEffect();
 persist();C.render();
});
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopEffect();tick();});
window.addEventListener("focus",tick);
setInterval(tick,1000);
function restoreFinishEffects(){
 lastUndo=null;idleSelection=null;configHold=null;pauseReminderSilenced=false;
 stopPauseReminder();stopAlarmAudio();stopAlarmTimeout();renderAlarm();
 if(timing.active?.phase==="paused")startPauseReminder();
 tick();
}
window.OrbitaStage7={restoreFinishEffects,keyboard,dismissOverlay(){const panel=Array.from(document.querySelectorAll?.('.s7-flyout:not([hidden])')||[]).find(p=>p.getClientRects?.().length);if(!panel)return false;closeTimerMenus();document.getElementById(panel.dataset.anchor)?.focus?.();return true;},decorate,inspect:{get model(){return timing},configurationRoute,configurationModal,findStartConflict,linkedEditContext,linkedEditPlan,applyLinkedEdit,parseSessionPreFill,quickPlan,quickAdjustment,editorTimeline,rangePlan,reclassifyRange,correctedGradient,editStart,hardPauseEligible,hardPauseTick,playEffect,stopDiaryEffect,effectAllowed,effectBuffer,bossCue,syncBossTrack,previewSelected,resetSound,tick,autoPauseForInactivity,resumeIdle,confirmOvertime,alertUser,silenceAlarm,dismissAlarm,replayAlarm,renderAlarm,showDemoAlarm,compactWav,upload,metrics,dayPauseMs,historyHtml,historyRows,studyMs,pauseMs,start,pause,resume,correction,correctRestMinutes,reallocateCurrent,correctSessionTotals,correctModal,editTotalsModal,autoSilenceAlarm,noteActivity,finish,finishChoices,finishAsNotDone,startPauseReminder,stopPauseReminder,togglePauseSound,silencePauseReminder,replayPauseReminder,resetTimer,discardTimer,cancelAccidentalPause,resetCurrentPause,syncManualRecord,removeDeletedSession,get activeSessionId(){return timing.active?.sessionId||null},editTotals,editPause,deletePause,clearPauses,moveRecord,undo,sessionMenu,hasActiveForDate:date=>timing.active&&session(timing.active.sessionId)?.date===date,fmtMs}};
C.render();renderAlarm();if(timing.active?.phase==="paused")startPauseReminder();if(timing.alarm&&!timing.alarm.silenced&&!autoSilenceAlarm()){alarmSound(timing.alarm.which);scheduleAlarmTimeout();}tick();
})();