/* ÓRBITA — Etapa 4: fechamento definitivo no aplicativo, análises e orientador.
 * Nenhuma IA externa: recomendações determinísticas baseadas em registros reais.
 * SQL, login e política de imutabilidade no servidor são responsabilidades da Etapa 5. */
(function(){
"use strict";
const C=window.OrbitaCore,S2=window.OrbitaStage2?.inspect,S3=window.OrbitaStage3?.inspect;
if(!C||!S2||!S3)throw Error("Órbita: carregue as etapas 1–3 antes da evolução");
const state=C.state,p=S2.model,studies=S3.model;
const E=C.esc,A=C.attr,fmt=C.dateLabel,add=C.addDays,iso=C.iso,parse=C.parse,today=C.today;
const $=id=>document.getElementById(id);
const ev=state.evolution||(state.evolution={version:4,closed:{},visitedDays:{},settings:{reminders:true,strictness:"firm",weekStart:0},lastStatsView:"",lastReminderDismissed:"",milestones:[]});
ev.closed||={};ev.visitedDays||={};ev.settings||={reminders:true,strictness:"firm"};ev.milestones||=[];
if(ev.settings.mentorEnabled===undefined)ev.settings.mentorEnabled=true;
if(ev.settings.mentorNotices===undefined)ev.settings.mentorNotices=true;
ev.mentor||={lastViewed:"",lastReadSignature:"",dismissedSignature:"",snoozeUntil:"",lastDelivery:""};
let mentorOptionsOpen=false;
if(!ev.visitedDays[today()]){ev.visitedDays[today()]=true;C.save();}
const clone=x=>JSON.parse(JSON.stringify(x));
const now=()=>new Date().toISOString();
const isClosed=date=>!!ev.closed[date]||p.closedDays.includes(date);
const minutes=value=>C.hoursLabel(Number(value||0)/60);
const dateOnly=x=>String(x||"").slice(0,10);
const validDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(parse(d).valueOf())&&iso(parse(d))===d;
const first=()=>state.firstAccess||today();
const weekdays=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
const dayState=date=>isClosed(date)?"reviewed":date<today()?"awaitingReview":date===today()?"inProgress":"future";
const periodStart=(kind,date)=>{
 if(kind==="day")return date;
 if(kind==="week")return C.firstDayOfWeek(date);
 if(kind==="month")return date.slice(0,7)+"-01";
 return date.slice(0,4)+"-01-01";
};
const periodEnd=(kind,date)=>{
 if(kind==="day")return date;
 if(kind==="week")return add(C.firstDayOfWeek(date),6);
 if(kind==="month"){const d=parse(date);return iso(new Date(d.getFullYear(),d.getMonth()+1,0,12));}
 return date.slice(0,4)+"-12-31";
};
let period="week",referenceDate=today(),showDetails=false;
function dayAvailability(date){const a=C.resolveAvailability(date);return a?clone(a):null;}
function pauseInfo(date){const p1=p.dayPauses[date];if(p1)return clone(p1);const a=C.resolveAvailability(date);return a?.mode==="rest"?{kind:"planejado",reason:"Descanso habitual",registeredAt:null}:null;}
function evaluationRows(date){const rows=S2.allOn(date),ids=new Set(rows.map(x=>x.id));return [...rows,...(window.OrbitaAgenda?.inspect?.evidenceRows(date)||[]).filter(x=>!ids.has(x.id))];}
function rowsToday(date){
 return evaluationRows(date).filter(x=>!(x.type==="task"&&x.sourceDate&&x.sourceDate!==date&&x.status!=="done"&&x.dueDate!==date));
}
function capture(date){
 const linkedStudy=studies.sessions.filter(x=>x.date===date&&!x.archived).sort((a,b)=>Number(a.planOrder??0)-Number(b.planOrder??0)||(a.startTime||"99:99").localeCompare(b.startTime||"99:99")||String(a.createdAt||"").localeCompare(String(b.createdAt||"")));
 const taskRows=rowsToday(date).map(x=>{
  const r=p.records[x.id+"@"+date]||x.record||{};
  return {
   id:x.id,title:x.displayTitle||x.title,sourceDate:x.sourceDate||x.date,
   type:x.type,priority:x.priority||"medium",
   status:r.status||x.status||"pending",estimatedMin:x.estimatedMin??null,actualMin:r.actualMin??null,
   startTime:x.startTime||"",actualTime:r.actualTime||"",blockTitle:p.blocks.find(b=>b.id===x.blockId)?.title||"",
   recordedAt:r.markedAt||"",dueDate:x.dueDate||"",recurrence:x.recurrence?.kind||"none",...(x.removedEvidence?{removedEvidence:true}:{})
  };
 });
 const sessions=linkedStudy.map(x=>({
  id:x.id,kind:x.kind,cycleId:x.cycleId,cycle:studies.cycles.find(c=>c.id===x.cycleId)?.title||"",goalId:studies.cycles.find(c=>c.id===x.cycleId)?.goalId||"",
  area:x.area,discipline:x.discipline,topic:x.topic,purpose:x.purpose,
  method:studies.methods.find(m=>m.id===x.methodId)?.title||"",
  plannedMin:x.plannedMin??null,actualMin:x.actualMin??null,
  status:x.status||"pending",startTime:x.startTime||"",actualTime:x.actualTime||"",focusId:x.focusId||"",evidence:clone(x.evidence||{questions:null,correct:null,quality:null}),
   timing:clone(state.timing?.records?.[x.id]||null)
 }));
 const attached=new Set(sessions.filter(x=>x.focusId).map(x=>x.focusId));
 const plannedStudy=sessions.reduce((a,x)=>a+Number(x.plannedMin||0),0);
 const plannedOther=taskRows.filter(x=>!(x.type==="focus"&&attached.has(x.id))).reduce((a,x)=>a+Number(x.estimatedMin||0),0);
 const actualStudy=sessions.reduce((a,x)=>a+Number(x.actualMin||0),0);
 const otherActual=taskRows.filter(x=>!(x.type==="focus"&&attached.has(x.id))).reduce((a,x)=>a+Number(x.actualMin||0),0);
 const availability=dayAvailability(date);
 const pause=pauseInfo(date);
 return {date,createdAt:now(),availability,availableMin:C.availabilityMinutes(availability),pause,activities:taskRows,studies:sessions,taskContext:evaluationRows(date).filter(x=>x.type==="task").map(x=>({id:x.id,title:x.displayTitle||x.title,type:"task",sourceDate:x.sourceDate||x.date,priority:x.priority||"medium",dueDate:x.dueDate||"",status:x.status||"pending",recurrence:x.recurrence?.kind||"none",...(x.removedEvidence?{removedEvidence:true}:{})})),
   plan:{studyMin:plannedStudy,otherMin:plannedOther,totalMin:plannedStudy+plannedOther},
   result:{actualStudyMin:actualStudy,actualOtherMin:otherActual,recordedStudies:sessions.filter(x=>x.actualMin!=null).length,
    recordedActivities:taskRows.filter(x=>x.actualMin!=null).length},
   goal:{id:state.primaryGoalId||"",title:state.goals.find(x=>x.id===state.primaryGoalId)?.title||""},
   // Metadata de confirmação, nunca concluído automaticamente
   confirmed:"" };
}
function dailyCounts(snapshot){
 const a=snapshot.activities||[],ss=snapshot.studies||[];
 const focus=a.filter(x=>x.type==="focus"),habits=a.filter(x=>x.type==="habit"),tasks=a.filter(x=>x.type==="task");
 return {foci:focus.length,doneFocus:focus.filter(x=>x.status==="done").length,missedFocus:focus.filter(x=>["notdone","moved"].includes(x.status)).length,
  unregisteredFocus:focus.filter(x=>["pending","progress"].includes(x.status)).length,
  habitCount:habits.length,habitDone:habits.filter(x=>x.status==="done").length,
  habitOnTime:habits.filter(x=>x.status==="done"&&x.startTime&&x.actualTime).length,
  habitPunctual:habits.filter(x=>x.status==="done"&&x.startTime&&x.actualTime&&x.actualTime<=x.startTime).length,
  tasks:tasks.length,tasksDone:tasks.filter(x=>x.status==="done").length,
  plannedStudy:ss.length,studiesDone:ss.filter(x=>x.status==="done").length,
  studiesPartial:ss.filter(x=>x.status==="progress").length,studiesNotDone:ss.filter(x=>x.status==="notdone").length,
  missingStudyTimes:ss.filter(x=>x.actualMin==null&&x.status!=="notdone").length,
  unmarked:a.filter(x=>["pending","progress"].includes(x.status)).length+ss.filter(x=>["pending","progress"].includes(x.status)).length};
}
function hasCommitment(date){
 if(ev.closed[date])return true;
 if(p.dayPauses[date])return true;
 if(studies.sessions.some(x=>x.date===date&&!x.archived))return true;
 // Recurring obligations mean this date has a plan, even if never opened.
 return evaluationRows(date).some(x=>x.type!=="task"||x.date===date);
}
function pendingDates(until=today()){
 let res=[];
 for(let d=first();d<until;d=add(d,1)){
  if(isClosed(d)||!hasCommitment(d))continue;
  res.push(d);
 }
 return res;
}
function dayHasMovement(date){
 const snap=capture(date);
 if(p.dayPauses[date])return true;
 if(snap.activities.some(x=>x.recordedAt||x.actualMin!=null||x.actualTime||x.status!=="pending"))return true;
 if(snap.studies.some(x=>x.status!=="pending"||x.actualMin!=null||x.actualTime||x.timing))return true;
 return false;
}

function reviewStatus(s){return ({done:"Concluída",pending:"Pendente",progress:"Parcial / em andamento",notdone:"Não realizada",moved:"Remanejada"})[s]||"Pendente";}
// Study execution is independent of how many sessions were scheduled.
function studyEvidence(sessions){
 const rows=(sessions||[]).filter(x=>x.status!=="notdone"&&x.actualMin!=null&&Number.isFinite(Number(x.actualMin)));
 const missing=(sessions||[]).some(x=>["done","progress"].includes(x.status)&&x.actualMin==null);
 return {rows,actual:rows.reduce((n,x)=>n+Math.max(0,Number(x.actualMin)),0),missing,known:rows.length>0&&!missing};
}
function studyCredit(snap,trend={},final=false){
 const e=studyEvidence(snap.studies);
 if(!e.rows.length)return null;
 const capacity=studyCapacity(snap),baseline=trend.baseline?.average;
 if(!final||e.missing||capacity==null||capacity<=0||!(baseline>0))return e.actual>0?1:null;
 const target=Math.min(capacity,baseline)*.85;
 return target>0?clamp01(e.actual/target):null;
}
function actualGoalLinked(snap){return !!snap.goal?.id&&studyEvidence(snap.studies).rows.some(x=>x.goalId===snap.goal.id&&Number(x.actualMin)>0);}
function weightedScore(components,profile=cfg()){
 const assessed=components.filter(([,r])=>r!==null&&Number.isFinite(r));
 const weight=assessed.reduce((n,[w])=>n+w,0);
 const loss=weight?assessed.reduce((n,[w,r])=>n+w*(1-clamp01(r)),0)/weight:0;
 const adjusted=clamp01(1-loss*(profile.rigor||1));
 return {weight,rate:weight?Math.min(loss>0?99:100,Math.round(100*adjusted)):null};
}
function habitKey(a){return a.id||a.title;}
const confirmedMiss=a=>["notdone","moved"].includes(a.status);
function habitPattern(habit,date,history=closedRows(add(date,-89),add(date,-1))){
 const key=habitKey(habit),past=history.filter(s=>s.date<date&&s.date>=add(date,-90)).flatMap(s=>(s.activities||[]).filter(a=>a.type==="habit"&&habitKey(a)===key).map(a=>({date:s.date,status:a.status}))).sort((a,b)=>a.date.localeCompare(b.date));
 const all=[...past,{date,status:habit.status}],stat=(days,rows=all)=>{
  const r=rows.filter(a=>a.date>=add(date,-days+1)),done=r.filter(a=>a.status==="done").length,miss=r.filter(confirmedMiss).length;
  return {done,miss,unknown:r.length-done-miss,total:r.length};
 };
 let streak=0,recovery=0;
 for(let i=all.length-1;i>=0&&confirmedMiss(all[i]);i--)streak++;
 for(let i=all.length-1;i>=0&&all[i].status==="done";i--)recovery++;
 const recent=stat(7),fortnight=stat(14),month=stat(30),long=stat(90);
 const prev=stat(30,past),priorKnown=prev.done+prev.miss,priorRate=priorKnown?prev.done/priorKnown:null;
 const never=long.done===0&&long.unknown===0&&long.miss>=3;
 let severity=1;
 if(confirmedMiss(habit)){
  if(priorKnown>=3&&priorRate>=.85&&streak===1)severity=.55;
  else if(streak>=2||fortnight.miss>=3)severity=1+Math.min(.75,.18*(streak-1)+.35*(fortnight.miss/Math.max(1,fortnight.done+fortnight.miss)));
  if(never)severity=Math.max(severity,1.7);
  if(month.miss>=5&&month.miss>month.done)severity=Math.max(severity,1.55);
 }
 return {id:key,title:habit.title||"Rotina",status:habit.status,recent,fortnight,month,long,streak,recovery,never,severity,priorKnown,priorRate};
}
function habitContext(rows,history=null){
 const patterns=[],latest=new Map();let loss=0,count=0,peak=0;
 for(const snap of rows){
  const prior=history||closedRows(add(snap.date,-90),add(snap.date,-1));
  for(const a of snap.activities||[])if(a.type==="habit"){
   const pattern=habitPattern(a,snap.date,prior);
   patterns.push(pattern);latest.set(pattern.id,pattern);
   count++;
   const cost=confirmedMiss(a)?pattern.severity:a.status==="done"?0:.65;
   loss+=cost;peak=Math.max(peak,confirmedMiss(a)?pattern.severity:0);
  }
 }
 return {patterns,latest:[...latest.values()],rate:count?clamp01(1-loss/count):null,weight:14+Math.max(0,peak-1)*12};
}
function studyTrend(snap,history=closedRows(add(snap.date,-90),add(snap.date,-1)),final=false){
 const current=studyDay(snap),cap=current.capacity;
 const prior=history.filter(q=>q.date<snap.date&&q.date>=add(snap.date,-90)).map(q=>studyDay(q)).filter(q=>!q.rest&&q.known&&q.actual>0);
 const comparable=q=>cap>0&&q.capacity>0&&q.capacity>=cap*.75&&q.capacity<=cap*1.33;
 const sample=prior.filter(comparable),window=n=>sample.filter(q=>q.date>=add(snap.date,-n));
 const stats=n=>{const r=window(n);return {days:r.length,average:r.length?r.reduce((a,q)=>a+q.actual,0)/r.length:0,done:r.length?r.reduce((a,q)=>a+q.done,0)/r.length:0};};
 const recent=stats(7),fortnight=stats(14),month=stats(30),long=stats(90),previous=prior.find(q=>q.date===add(snap.date,-1));
 const prevWeekFrom=add(periodStart("week",snap.date),-7),prevWeekEnd=add(prevWeekFrom,6),prevWeek=sample.filter(q=>q.date>=prevWeekFrom&&q.date<=prevWeekEnd);
 const weekly=prevWeek.length?{days:prevWeek.length,average:prevWeek.reduce((a,q)=>a+q.actual,0)/prevWeek.length,done:prevWeek.reduce((a,q)=>a+q.done,0)/prevWeek.length}:null;
 const baseline=recent.days>=3?recent:weekly?.days>=3?weekly:fortnight.days>=3?fortnight:month.days>=4?month:long.days>=5?long:null;
 let kind="forming",detail="";
 if(!current.rest&&current.known&&current.actual>0){
  if(baseline&&current.actual>=baseline.average+30){kind="growth";detail="Você registrou "+labelMinutes(current.actual)+" de estudo, acima do ritmo recente.";}
  else if(previous&&current.done>=2&&current.done===previous.done&&current.actual>=previous.actual*.8){kind="sustain";detail="Ontem e hoje você concluiu "+current.done+" sessões; hoje registrou "+labelMinutes(current.actual)+".";}
  else if(baseline&&current.actual>=baseline.average*.85){kind="sustain";detail="Você manteve um ritmo de estudo próximo do seu histórico recente.";}
 }
 if(final&&!current.rest&&current.known&&baseline&&recent.days>=3&&current.actual<baseline.average*.7){kind="drop";detail="Você registrou "+labelMinutes(current.actual)+" de estudo, ante uma média recente de "+labelMinutes(baseline.average)+".";}
 const repeatedDrop=kind==="drop"&&!!previous&&comparable(previous)&&previous.known&&previous.actual<baseline.average*.7;
 return {kind,detail,recent,fortnight,month,long,previous,weekly,baseline,repeatedDrop};
}
function patternText(p){
 const title="«"+p.title+"»";
 if(p.never)return "Você registrou "+p.long.miss+" ocorrências não realizadas de "+title+" sem nenhuma conclusão nos últimos 90 dias. Execute a próxima ocorrência ou reveja esse compromisso.";
 if(p.streak>=2)return title+" está sem cumprimento há "+p.streak+" ocorrências registradas consecutivas. Reserve um horário para a próxima.";
 if(p.status==="done"&&p.recovery>=2&&p.month.miss>=2)return "Você voltou a cumprir "+title+" por "+p.recovery+" ocorrências registradas consecutivas.";
 if(p.month.miss>=3)return title+": "+p.month.miss+" ocorrências não realizadas no último mês. Identifique o que está impedindo sua execução.";
 if(confirmedMiss(p))return "Você não cumpriu "+title+" nesta data.";
 return "";
}
function dailyModel(snap,final=false){
 const n=dailyCounts(snap),history=closedRows(add(snap.date,-90),add(snap.date,-1)),habits=habitContext([snap],history),trend=studyTrend(snap,history,final);
 const focus=(snap.activities||[]).filter(x=>x.type==="focus"),study=snap.studies||[];
 const related=new Set(study.filter(x=>x.focusId).map(x=>x.focusId));
 const distinct=focus.filter(x=>x.status!=="done"||!related.has(x.id)||!study.some(q=>q.focusId===x.id&&q.status===x.status&&q.actualMin!=null));
 const focusRate=distinct.length?distinct.filter(x=>x.status==="done").length/distinct.length:null;
 const linkedGoal=actualGoalLinked(snap);
 const tasks=assessTasks(taskHistory(snap.date,false,snap),snap.date,snap.date,final||snap.date<today());
 const studyRate=studyCredit(snap,trend,final);
 const noCommitments=!focus.length&&!study.length&&!habits.patterns.length;
 const resting=!!snap.pause||snap.availability?.mode==="rest";
 const components=[[linkedGoal?55:48,studyRate],[30,focusRate],[habits.weight,habits.rate],[tasks.weight,tasks.rate]];
 const score=resting&&noCommitments?{rate:null,weight:0}:weightedScore(components);
 return {...score,habits,trend,tasks,studyRate,focusRate,linkedGoal};
}
function reviewTone(snap,final=false){
 const n=dailyCounts(snap),rest=!!snap.pause||snap.availability?.mode==="rest",activities=snap.activities||[],sessions=snap.studies||[];
 const due=activities.filter(a=>a.type==="task"&&a.dueDate&&a.dueDate<=snap.date);
 const habits=activities.filter(a=>a.type==="habit"),habitMiss=habits.filter(a=>["notdone","moved"].includes(a.status)).length;
 const dueDone=due.filter(a=>a.status==="done").length;
 const model=dailyModel(snap,final),rate=model.rate;
 if(rate===null)return {kind:rest?"rest":"unknown",label:rest?"Descanso registrado":"Sem dados suficientes",description:rest?"Respeite seu descanso. Retome seus compromissos quando estiver disponível.":"Ainda não tenho compromissos registrados para avaliar este dia.",rate:null,quote:selectQuote(rest?"rest":"forming",mentorTone(),snap.date)};
 const kind=rate>=80?"good":rate>=60?"mid":"bad",label=rate>=90?"Excelente desempenho":rate>=80?"Muito bom":rate>=70?"Bom desempenho, com ajustes":rate>=60?"Cumprimento parcial":"Abaixo do planejado";
 const sections=[],focusGap=n.foci-n.doneFocus,habitGap=n.habitCount-n.habitDone;
 const addSection=(title,tone,items)=>{const unique=[...new Set(items.filter(Boolean))];if(unique.length)sections.push({title,tone,items:unique});};
 const focusItems=[],studyItems=[],habitItems=[],taskItems=[];
 const allFocus=n.foci>0&&n.doneFocus===n.foci;
 if(allFocus)focusItems.push("Você entregou todos os focos do dia.");
 if(focusGap)focusItems.push(n.missedFocus?"Há "+n.missedFocus+" foco(s) não realizado(s) ou remanejado(s). Priorize os compromissos que assumiu.":"Ainda falta confirmar a conclusão de "+focusGap+" foco(s).");
 const evidence=studyEvidence(sessions),trend=model.trend;
 if(n.studiesDone)studyItems.push("Você concluiu "+n.studiesDone+" sessão(ões) de estudo.");
 if(evidence.rows.length)studyItems.push("Tempo registrado: "+minutes(evidence.actual)+".");
 if(trend.kind==="growth"&&trend.baseline)studyItems.push("Nos dias comparáveis recentes, sua média foi de "+labelMinutes(trend.baseline.average)+".");
 else if(trend.kind==="sustain"){
  if(trend.detail.startsWith("Ontem e hoje"))studyItems.push("Você manteve o mesmo número de sessões concluídas do dia anterior ("+n.studiesDone+").");
  else studyItems.push("Você manteve um ritmo de estudo próximo do seu histórico recente.");
 }else if(trend.kind==="drop"&&trend.baseline)studyItems.push("Seu ritmo ficou abaixo do recente, cuja média foi de "+labelMinutes(trend.baseline.average)+".");
 if(evidence.missing)studyItems.push("Confira os tempos de estudo ainda não informados.");
 if(habitMiss){
  habitItems.push("Você deixou "+habitMiss+(habitMiss===1?" rotina sem cumprir.":" rotinas sem cumprir."));
  const worst=model.habits.latest.filter(confirmedMiss).sort((a,b)=>b.severity-a.severity).slice(0,2);
  const advice=new Set(),monthly=[];
  for(const p of worst){
   // Agrupa a janela mensal em um único título, sem repetir a mesma descrição por rotina.
   if(!p.never&&p.streak<2&&p.month.miss>=3){monthly.push("«"+p.title+"»: "+p.month.miss+" ocorrências");advice.add("Identifique o que está impedindo a execução dessas rotinas.");continue;}
   const line=patternText(p);
   const recommendations=["Execute a próxima ocorrência ou reveja esse compromisso.","Reserve um horário para a próxima.","Identifique o que está impedindo sua execução."];
   const recommendation=recommendations.find(a=>line.endsWith(a));
   if(recommendation){habitItems.push(line.slice(0,-recommendation.length).trim());advice.add(recommendation);}
   else if(line)habitItems.push(line);
  }
  if(monthly.length)habitItems.push("Ocorrências não realizadas no último mês:",...monthly);
  habitItems.push(...advice);
 }else if(habits.length&&n.habitDone===n.habitCount)habitItems.push("Você manteve suas rotinas.");
 for(const p of model.habits.latest.filter(p=>p.status==="done"&&p.recovery>=2&&p.month.miss>=2).slice(0,2))habitItems.push(patternText(p));
 if(habitGap>habitMiss)habitItems.push("Ainda falta confirmar "+(habitGap-habitMiss)+" rotina(s).");
 if(model.tasks.issues.length){
  const advice="Reserve tempo para resolvê-la.";
  const rows=model.tasks.issues.slice(0,2).map(taskIssueText);
  taskItems.push(...rows.map(line=>line.endsWith(advice)?line.slice(0,-advice.length).trim():line));
  if(rows.some(line=>line.endsWith(advice)))taskItems.push("Reserve tempo para resolver as tarefas pendentes.");
 }else if(due.length>dueDone)taskItems.push("Há "+(due.length-dueDone)+" tarefa(s) com prazo a conferir.");
 addSection("Compromissos",focusGap?"warning":"good",focusItems);
 addSection("Estudos",trend.kind==="drop"?"warning":evidence.missing?"neutral":"good",studyItems);
 addSection("Rotinas",habitGap?"warning":"good",habitItems);
 addSection("Tarefas",model.tasks.issues.length||due.length>dueDone?"warning":"neutral",taskItems);
 if(!sections.length&&dueDone)addSection("Tarefas","good",[dueDone+" tarefa(s) com prazo concluída(s)."]);
 if(!sections.length)addSection("Registros","neutral",["Confira os compromissos registrados nesta data."]);
 const confirmedFailure=n.missedFocus||habitMiss||due.some(a=>["notdone","moved"].includes(a.status));
 const ranked=rate<80&&(final||confirmedFailure)?{key:focusGap?"focus":trend.kind==="drop"?"study":habitGap?"habits":"tasks",action:"Retome os compromissos pendentes."}:null;
 const communication=mentorCommunication(rate,model.trend.kind,null,mentorTone(),ranked,snap.date),quote=communication.quote;
 return {kind,label:mentorTone()==="hard"?communication.heading:label,description:sections.flatMap(section=>section.items).join(" "),sections,rate,quote,model};
}
function visualSummary(snap,final=false){
 const n=dailyCounts(snap),rating={...displayRating(snap,final)};if(final&&snap.reviewRating?.quote&&rating.profile===snap.reviewRating.profile)rating.quote=snap.reviewRating.quote;if(!final&&rating.quote&&snap.date<=today())rememberQuote(rating.quote,snap.date,"daily",rating.quote.group);
 const totalActivities=n.foci+n.tasks+n.habitCount,doneActivities=n.doneFocus+n.tasksDone+n.habitDone;
 const missing=snap.activities.filter(a=>["pending","progress"].includes(a.status)&&(a.type!=="task"||a.dueDate&&a.dueDate<=snap.date)).length+snap.studies.filter(a=>["pending","progress"].includes(a.status)).length;
 const title=final?"Balanço definitivo":"Balanço provisório";
 const subtitle=final?"Registro preservado":snap.date<today()?"Aguardando revisão":"Dia aberto";
 const positive=[];
 if(n.doneFocus)positive.push(n.doneFocus+" foco(s) concluído(s)");
 if(n.studiesDone)positive.push(n.studiesDone+" sessão(ões) concluída(s)");
 if(n.tasksDone)positive.push(n.tasksDone+" tarefa(s) concluída(s)");
 if(n.habitDone)positive.push(n.habitDone+" rotina(s) concluída(s)");
 const pending=[];
 const missedHabits=snap.activities.filter(a=>a.type==="habit"&&["notdone","moved"].includes(a.status));
 const missedFoci=snap.activities.filter(a=>a.type==="focus"&&["notdone","moved"].includes(a.status));
 const dueTasks=snap.activities.filter(a=>a.type==="task"&&a.dueDate&&a.dueDate<=snap.date&&a.status!=="done");
 const names=rows=>rows.slice(0,3).map(a=>a.title||"Sem título").join(", ")+(rows.length>3?" e outras":"");
 if(missedFoci.length)pending.push("Focos não cumpridos: "+names(missedFoci));
 if(missedHabits.length)pending.push("Rotinas não cumpridas: "+names(missedHabits));
 if(dueTasks.length)pending.push("Tarefas com prazo sem conclusão: "+names(dueTasks));
 const backlog=rating.model?.tasks.issues.filter(i=>!dueTasks.some(t=>t.id===i.x.id))||[];
 if(backlog.length)pending.push("Prioridades a resolver: "+names(backlog.map(i=>i.x)));
 if(missing)pending.push(missing+" registro(s) ainda pendente(s) ou em andamento");
 if(n.studiesNotDone)pending.push(n.studiesNotDone+" sessão(ões) marcada(s) como não realizada(s)");
 if(n.studiesPartial)pending.push(n.studiesPartial+" sessão(ões) parcial(is)");
 if(n.missingStudyTimes)pending.push(n.missingStudyTimes+" sessão(ões) sem tempo efetivo informado");
 const sections=Array.isArray(rating.sections)&&rating.sections.length?rating.sections:[{title:"Análise",tone:"neutral",items:[...new Set(String(rating.description||"").split(/(?<=[.!?])\s+(?=[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ«])/u).filter(Boolean))]}];
 const analysis=sections.map(section=>'<section class="evo-analysis-group '+A(["good","warning","neutral"].includes(section.tone)?section.tone:"neutral")+'"><h3>'+E(section.title)+'</h3><div class="evo-analysis-items">'+section.items.map(item=>{const row=String(item).match(/^«(.+?)»: (\d+ ocorrências)$/u);return row?'<p class="evo-analysis-fact"><strong>'+E(row[1])+'</strong><span>'+E(row[2])+'</span></p>':'<p>'+E(item)+'</p>';}).join("")+'</div></section>').join("");
 return '<section class="evo-finish-hero '+rating.kind+'"><details class="evo-analysis-toggle"><summary class="evo-analysis-header"><span class="evo-analysis-chevron" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="evo-finish-eyebrow">'+(final?"DIA FINALIZADO":"REVISÃO PROVISÓRIA")+'</span>'+
 '<span class="evo-analysis-title">'+E(title)+'</span><span class="evo-analysis-subtitle">'+E(subtitle)+'</span><span class="evo-finish-rating"><span>'+E(rating.label)+'</span>'+(rating.rate!==null?'<strong>'+rating.rate+'%</strong>':"")+'</span>'+
 (rating.rate!==null?'<span class="evo-finish-progress"><i style="width:'+rating.rate+'%"></i></span>':"")+
 '</summary><div class="evo-analysis-content">'+analysis+(final?originalComparison(snap,rating):rating.profile?'<p class="note s4-boss-attribution">Avaliado por '+E(bossNames[rating.profile]||"Orientador")+'</p>':"")+'</div></details>'+(final&&!snap.reviewRating?'<p class="note">Avaliação retrospectiva: a nota original não foi armazenada nesta versão do registro.</p>':"")+(rating.quote?'<figure class="evo-daily-quote"><blockquote>'+E(rating.quote.quote)+'</blockquote><figcaption>'+(rating.quote.url?'<a href="'+A(rating.quote.url)+'" target="_blank" rel="noopener noreferrer">'+E(rating.quote.author)+'</a>':E(rating.quote.author))+(rating.quote.translation?" · tradução livre":"")+'</figcaption></figure>':"")+'</section>'+
 '<div class="evo-finish-grid">'+
 '<div><small>Focos</small><strong>'+n.doneFocus+'/'+n.foci+'</strong></div>'+
 '<div><small>Tarefas</small><strong>'+n.tasksDone+'/'+n.tasks+'</strong></div>'+
 '<div><small>Rotinas</small><strong>'+n.habitDone+'/'+n.habitCount+'</strong></div>'+
 '<div><small>Estudos</small><strong>'+n.studiesDone+'/'+n.plannedStudy+'</strong></div>'+
 '<div><small>Estudo real registrado</small><strong>'+E(minutes(snap.result.actualStudyMin))+'</strong></div>'+
 '<div><small>Carga prevista</small><strong>'+E(minutes(snap.plan.totalMin))+'</strong></div>'+
 '<div><small>Atividades concluídas</small><strong>'+doneActivities+'/'+totalActivities+'</strong></div>'+
 '<div><small>Registros ainda pendentes</small><strong>'+missing+'</strong></div></div>'+
 '<div class="evo-finish-notes"><div><strong>✓ Avanços registrados</strong><p>'+E(positive.join(" · ")||"Nenhuma conclusão explicitamente registrada.")+'</p></div>'+
 '<div><strong>◇ Pontos para conferir</strong><p>'+E(pending.join(" · ")||"Não há pendências identificadas nesta visão.")+'</p></div></div>'+
 (snap.pause?'<p class="note">Descanso registrado: '+E(snap.pause.kind||"informado")+(snap.pause.reason?" · "+E(snap.pause.reason):"")+'</p>':"");
}
function dayDetailInBatch(date){
 if(!pendingDates().includes(date))throw Error("Esta data já foi finalizada ou não está pendente.");
 const snap=capture(date),n=dailyCounts(snap);
 const makeActivity=x=>'<div class="evo-review-item"><div><strong>'+E(x.title)+'</strong><small>'+E(reviewStatus(x.status))+' · previsto '+(x.estimatedMin!=null?minutes(x.estimatedMin):"não informado")+' · real '+(x.actualMin!=null?minutes(x.actualMin):"não informado")+'</small></div>'+
 '<div class="evo-review-actions">'+(x.status!=="done"?'<button class="btn small ghost" data-s4="markActivity" data-id="'+A(x.id)+'" data-date="'+A(date)+'" data-status="done">✓ Concluir</button>':'<button class="btn small ghost" data-s4="markActivity" data-id="'+A(x.id)+'" data-date="'+A(date)+'" data-status="pending">↶ Desmarcar</button>')+
 '<button class="btn small ghost" data-s4="editActivity" data-id="'+A(x.id)+'" data-date="'+A(date)+'">Detalhes</button></div></div>';
 const makeStudy=(x,i)=>'<div class="evo-review-item"><div><strong>Sessão '+(i+1)+' · '+E(x.discipline||"Estudo")+'</strong><small>'+E(reviewStatus(x.status))+' · prevista '+(x.plannedMin!=null?minutes(x.plannedMin):"não informado")+' · realizada '+(x.actualMin!=null?minutes(x.actualMin):"não informado")+'</small></div>'+
 '<div class="evo-review-actions"><button class="btn small ghost" data-s4="editStudy" data-id="'+A(x.id)+'" data-date="'+A(date)+'">Registrar / corrigir</button></div></div>';
 C.openModal("Revisar "+fmt(date,false),'<div class="section-stack evo-batch-detail">'+visualSummary(snap,false)+
 '<p class="note">O dia já terminou. Você pode corrigir registros antes de confirmar a revisão definitiva.</p>'+
 '<section><h3>Focos, tarefas e rotinas · '+snap.activities.length+'</h3><div class="evo-review-items">'+(snap.activities.map(makeActivity).join("")||'<p class="note">Nenhuma atividade cadastrada.</p>')+'</div></section>'+
 '<section><h3>Sessões de estudo · '+snap.studies.length+'</h3><div class="evo-review-items">'+(snap.studies.map(makeStudy).join("")||'<p class="note">Nenhuma sessão cadastrada.</p>')+'</div></section>'+
 '<p class="note">'+n.unmarked+' registro(s) pendente(s). A ausência de registro não comprova falta de execução.</p>'+
 '<div class="modal-footer"><button class="btn ghost" data-s4="batchReview">← Voltar ao lote</button>'+
 '<button class="btn primary" data-s4="openEditableDay" data-date="'+A(date)+'">Abrir dia completo</button></div></div>');
}
function batchReview(){
 const dates=pendingDates();
 if(!dates.length)return C.notify("Não há dias anteriores aguardando fechamento.");
 const row=d=>{const snap=capture(d),n=dailyCounts(snap),r=displayRating(snap,false);
  return '<button type="button" class="evo-batch-date" data-s4="batchDay" data-date="'+A(d)+'"><span class="evo-batch-date-main"><strong>'+E(fmt(d,false))+'</strong><small>'+n.doneFocus+'/'+n.foci+' focos · '+n.studiesDone+'/'+n.plannedStudy+' sessões · '+n.tasksDone+'/'+n.tasks+' tarefas</small><small>'+n.unmarked+' pendente(s) · '+(dayHasMovement(d)?"Com registros de execução":"Sem execução registrada")+'</small></span><span class="evo-batch-state '+r.kind+'">'+E(r.label)+'</span><span aria-hidden="true">›</span></button>';};
 C.openModal("Revisar dias pendentes",'<form id="s4-batch-finalize" class="section-stack evo-batch-panel">'+
 '<p class="note">Selecione cada data para conferir e corrigir seus registros. Os dias já terminaram. Os registros só se tornam definitivos após a confirmação.</p>'+
 '<div class="evo-batch-dates">'+dates.map(row).join("")+'</div>'+
 '<label class="evo-review-confirm"><input type="checkbox" name="reviewed" required><span><strong>Conferi os dias e autorizo o fechamento definitivo</strong><small>As pendências continuarão sem conclusão, e os registros serão preservados.</small></span></label>'+
 '<div class="modal-footer"><button type="button" class="btn ghost" data-action="closeModal">Cancelar</button>'+
 '<button class="btn primary" type="submit">Confirmar '+dates.length+' revisão(ões)</button></div></form>');
}
function showFinishedFeedback(dates,index=0){
 if(index===0&&dates.length){
  // A navegação avança antes de mostrar o feedback; fechar o pop-up também deixa o dia seguinte à vista.
  const afterLast=add(dates[dates.length-1],1);
  state.date=afterLast>today()?afterLast:today();
  C.save();C.go("inicio");
 }
 if(index>=dates.length){C.closeModal();return;}
 const date=dates[index],snap=ev.closed[date];
 if(!snap){showFinishedFeedback(dates,index+1);return;}
 C.openModal("Feedback do dia",'<div class="section-stack evo-feedback-modal">'+
 '<p class="note">'+E(fmt(date,true))+(dates.length>1?' · '+(index+1)+' de '+dates.length+' dias finalizados':"")+'</p>'+
 visualSummary(snap,true)+
 '<details class="evo-feedback-details"><summary>Consultar registros individuais</summary><h3>Atividades</h3><div class="review-lines">'+
 ((snap.activities||[]).filter(x=>!x.removedEvidence).map(x=>reviewLine(x.title,x.status,x.estimatedMin,x.actualMin)).join("")||'<p class="note">Nenhuma atividade.</p>')+'</div>'+
 '<h3>Estudos</h3><div class="review-lines">'+((snap.studies||[]).map((x,i)=>reviewStudyLine(x,i)).join("")||'<p class="note">Nenhum estudo.</p>')+'</div></details>'+
 '<div class="modal-footer"><button class="btn primary" data-s4="feedbackNext" data-index="'+(index+1)+'">'+(index===dates.length-1?"Concluir e ir para hoje":"Próximo feedback →")+'</button></div></div>');
 // A lista serve somente para navegação entre feedbacks; nenhuma alteração é permitida após o fechamento.
 feedbackDates=dates.slice();
}
let feedbackDates=[];
function finalizeBatch(){
 const dates=pendingDates();
 if(!dates.length)throw Error("Não há dias pendentes.");
 for(const d of dates)if(window.OrbitaStage7?.inspect?.hasActiveForDate(d))throw Error("Encerre o cronômetro de "+fmt(d,false)+" antes de finalizar.");
 // Cada dia é confirmado na ordem cronológica; o snapshot preserva o estado revisado.
 for(const d of dates)finalize(d);
 showFinishedFeedback(dates);window.OrbitaStage7?.inspect?.playEffect?.("day");
 return dates;
}
function awardMilestones(){
 const qualifying=Object.values(ev.closed).filter(x=>{const n=dailyCounts(x);return n.foci>0&&n.doneFocus===n.foci;}).length;
 for(const threshold of [5,10,20,50]){
  const id="focus-fulfilled-"+threshold;
  if(qualifying>=threshold&&!ev.milestones.some(m=>m.id===id))ev.milestones.push({id,title:threshold+" dias com focos cumpridos",count:threshold,awardedAt:now()});
 }
}
function finalize(date){
 if(!validDate(date)||date<first()||date>=today())throw Error("Só é possível confirmar a revisão de datas anteriores.");
 if(isClosed(date))throw Error("Este dia já foi finalizado.");
  if(window.OrbitaStage7?.inspect?.hasActiveForDate(date))throw Error("Encerre o cronômetro da sessão antes de finalizar o dia.");
 const older=pendingDates(date);
 if(older.length)throw Error("Finalize primeiro "+older.length+" dia(s) anterior(es) pendente(s), começando em "+older[0].split("-").reverse().join("/")+".");
 const snap=capture(date);
 snap.confirmed=now();
 const rating=datedRating(snap,true); if(rating.quote)rememberQuote(rating.quote,date,"daily",rating.quote.group);snap.reviewRating=clone({profile:rating.profile,criteriaVersion:"5.79",kind:rating.kind,label:rating.label,description:rating.description,sections:rating.sections||[],rate:rating.rate,quote:rating.quote});
 ev.closed[date]=clone(snap);
 if(!p.closedDays.includes(date))p.closedDays.push(date);
 ev.events||=[];ev.events.push({kind:"day_closed",date,at:snap.confirmed});
 awardMilestones();if(hardActive())awardCommandReward();
 const weekStart=periodStart("week",date),weekEnd=periodEnd("week",date);
 if(weekEnd<today()&&!pendingDates(add(weekEnd,1)).length&&!ev.weekRatings?.[weekStart]){
  const profile=profileForDate(weekEnd)||mentorTone();const w=withProfile(profile,()=>mentorWeek(date,null,false,false));if(w.score!=null){ev.weekRatings||={};ev.weekRatings[weekStart]={score:w.score,profile,provisional:w.provisional,through:w.through,criteriaVersion:"5.79",confirmed:now()};}
 }
 C.save();return snap;
}
function periodData(kind,date,preview=true){
 const start=kind==="all"?first():periodStart(kind,date),end=kind==="all"?today():periodEnd(kind,date);
 const from=start<first()?first():start;
 const rows=[];let open=0,unobserved=0,pastDays=0;
 for(let d=from;d<=end;d=add(d,1)){
  const closed=ev.closed[d];
  if(closed)rows.push(closed);
  else if(d<=today()){
   pastDays++;
   if(hasCommitment(d)){open++;if(preview)rows.push(capture(d));}
   else unobserved++;
  }
 }
 const count={days:rows.length,closed:rows.filter(x=>!!x.confirmed).length,plannedActive:0,rest:0,unplannedPauses:0,focus:0,doneFocus:0,missedFocus:0,
  habits:0,habitDone:0,habitRecordedTimes:0,habitOnTime:0,tasks:0,tasksDone:0,study:0,studiesDone:0,partial:0,studiesNotDone:0,actualMin:0,
  studyActualMin:0,plannedMin:0,knownStudyMinutes:0,missingStudyTimes:0,missingActivityTimes:0,
  changedPlans:0,lateRest:0,daysWithStudy:0,workDays:0,questions:0,correct:0,questionSessions:0,qualityRated:0,qualitySum:0,open,unobserved,elapsed:pastDays};
 const byArea={};const byDiscipline={};const byMethod={};const byTopic={};
 const daily=[];
 for(const snap of rows){
  const n=dailyCounts(snap);
  count.focus+=n.foci;count.doneFocus+=n.doneFocus;count.missedFocus+=n.missedFocus;
  count.habits+=n.habitCount;count.habitDone+=n.habitDone;
  count.habitRecordedTimes+=n.habitOnTime;count.habitOnTime+=n.habitPunctual;
  count.tasks+=n.tasks;count.tasksDone+=n.tasksDone;count.study+=n.plannedStudy;
  count.studiesDone+=n.studiesDone;count.partial+=n.studiesPartial;count.studiesNotDone+=n.studiesNotDone;
  count.actualMin+=(snap.result.actualStudyMin||0)+(snap.result.actualOtherMin||0);
  count.studyActualMin+=snap.result.actualStudyMin||0;
  count.plannedMin+=snap.plan.totalMin||0;count.knownStudyMinutes+=snap.result.recordedStudies||0;
  count.missingStudyTimes+=n.missingStudyTimes;
  count.missingActivityTimes+=snap.activities.filter(x=>x.actualMin==null).length;
  if(snap.studies.length&&snap.studies.some(x=>x.actualMin!=null))count.daysWithStudy++;
  if(snap.activities.length||snap.studies.length)count.workDays++;
  if(snap.pause){
   if(snap.pause.kind==="planejado")count.rest++;
   else{count.unplannedPauses++;if(snap.pause.declaredSameDay)count.lateRest++;}
  }else if(snap.availability?.mode==="rest")count.rest++;
  for(const ss of snap.studies){
   if(Number.isInteger(ss.evidence?.questions)&&ss.evidence.questions>0&&Number.isInteger(ss.evidence?.correct)){
    count.questions+=ss.evidence.questions;count.correct+=ss.evidence.correct;count.questionSessions++;
   }
   if(ss.evidence?.quality!=null&&Number.isInteger(ss.evidence.quality)){count.qualityRated++;count.qualitySum+=ss.evidence.quality;}
   if(ss.actualMin==null)continue;
   for(const [group,key] of [[byArea,ss.area],[byDiscipline,ss.discipline],[byMethod,ss.method],[byTopic,ss.topic]]){
    const name=key||"Não informado";group[name]=(group[name]||0)+Number(ss.actualMin);
   }
  }
  daily.push({date:snap.date,closed:!!snap.confirmed,studyMin:snap.result.actualStudyMin||0,studyKnown:(snap.result.recordedStudies||0)>0||snap.studies.some(v=>v.actualMin!=null),studyPlannedMin:snap.studies.length?(snap.plan.studyMin??snap.studies.reduce((n,v)=>n+Number(v.plannedMin||0),0)):null,
   focus:n.foci,doneFocus:n.doneFocus,rest:!!snap.pause||snap.availability?.mode==="rest",paused:snap.pause?.kind||"",plannedMin:snap.plan.totalMin||0});
 }
 let changes=0;
 for(const x of p.events||[]){
  const dated=x.date||"",at=dateOnly(x.at);
  if(at>=from&&at<=end&&["pause_change","focus_rescheduled"].includes(x.kind))changes++;
 }
 count.changedPlans=changes;
 const allClosed=unobserved===0&&open===0&&end<today() || unobserved===0&&open===0&&end===today()&&!!ev.closed[today()];
 return {kind,from,to:end,count,days:daily,byArea,byDiscipline,byMethod,byTopic,final:allClosed&&start>=first(),provisional:!allClosed||start<first()};
}
function sampleLevel(x){
 // Counting only days with real plans; empty days cannot create fake consistency.
 const meaningful=x.days.filter(d=>d.closed&&(d.focus>0||d.plannedMin>0||d.rest));
 if(meaningful.length>=14)return "reliable";
 if(meaningful.length>=5)return "initial";
 return "limited";
}
function focusRate(count){return count.focus?Math.round(count.doneFocus/count.focus*100):null;}
function signals(x){
 const c=x.count,level=sampleLevel(x),rate=focusRate(c);
 const messages=[];
 if(level==="limited"){messages.push({tone:"neutral",title:"Histórico em formação",body:"Os registros ainda não permitem afirmar tendências de disciplina ou evolução. Continue finalizando os dias e registrando resultados reais.",action:"Registrar com precisão seus estudos e compromissos."});}
 if(c.focus>=5&&rate!=null){
  if(rate>=85)messages.push({tone:"good",title:"Compromissos consistentes",body:"Você concluiu "+c.doneFocus+" de "+c.focus+" focos ("+rate+"%). Não é preciso aumentar a carga só para superar um resultado que já está estável.",action:"Manter o ritmo e observar a aprendizagem."});
  else if(rate<60&&level!=="limited")messages.push({tone:"warning",title:"Planejamento pouco executado",body:"Apenas "+rate+"% dos focos previstos foram concluídos. Repetir compromissos sem executá-los não está ajudando seu objetivo.",action:"Reduzir ou redistribuir os compromissos até caberem na sua disponibilidade."});
 }
 if(c.study>=5&&c.studiesDone>=3&&c.missingStudyTimes>0)messages.push({tone:"neutral",title:"Horas não informadas",body:"Você deixou a duração efetiva de "+c.missingStudyTimes+" sessão(ões) sem registro. A conclusão foi contabilizada, mas o tempo não foi inventado.",action:"Informar a duração real quando souber; não estimar retroativamente dias finalizados."});
 if(c.questions>=30&&c.questionSessions>=3&&level!=="limited")messages.push({tone:"neutral",title:"Exercícios registrados",body:"Você anotou "+c.correct+" acertos em "+c.questions+" questões ("+Math.round(c.correct/c.questions*100)+"%). O percentual é descritivo: dificuldade, assunto e condições das questões podem variar.",action:"Comparar resultados de exercícios equivalentes e revisar assuntos com mais erros."});
 if(c.unplannedPauses>=3&&level!=="limited")messages.push({tone:"warning",title:"Pausas extras recorrentes",body:"Foram registradas "+c.unplannedPauses+" pausas extraordinárias. Isso pode indicar imprevistos frequentes ou um planejamento incompatível com a rotina.",action:"Revisar compromissos e disponibilidade sem eliminar o descanso necessário."});
 if(c.plannedMin>0&&c.workDays>=5&&c.actualMin>0&&c.missingActivityTimes+c.missingStudyTimes===0&&c.actualMin<c.plannedMin*.5&&level!=="limited")
 messages.push({tone:"warning",title:"Previsões distantes da execução",body:"O tempo efetivamente registrado foi bem menor que o tempo planejado. Verifique se as metas estão superdimensionadas.",action:"Calibrar as próximas estimativas pelo histórico real."});
 if(c.rest>=1&&c.unplannedPauses===0&&c.workDays>=3)messages.push({tone:"good",title:"Descanso preservado",body:"Há dias de descanso programados no período. Eles fazem parte da organização e não são falhas.",action:"Continuar respeitando pausas previstas."});
 if(!c.focus&&!c.study&&!c.habits)messages.push({tone:"neutral",title:"Sem compromissos analisáveis",body:"Não há atividades suficientes neste período para avaliar cumprimento ou qualidade.",action:"Definir compromissos conforme seus objetivos, se desejar."});
 if(c.study&&Object.keys(x.byArea).length){
 const top=Object.entries(x.byArea).sort((a,b)=>b[1]-a[1])[0];
 if(top[1]>0)messages.push({tone:"neutral",title:"Distribuição do estudo",body:"A área "+top[0]+" concentrou "+minutes(top[1])+" das "+minutes(c.studyActualMin)+" registradas. Isso informa a distribuição, não prova melhor aprendizagem.",action:"Comparar a distribuição com suas prioridades."});
 }
 return messages.slice(0,4);
}
function guidance(x){
 const s=signals(x),tone=ev.settings.strictness||"firm";
 if(tone==="gentle")return s.map(o=>({...o,body:o.body.replace("Repetir compromissos sem executá-los não está ajudando seu objetivo.","A execução está abaixo do planejado e merece atenção.")}));
 return s;
}

/* Supervisor: diagnóstico verificável e contínuo. Dados ausentes não viram falhas inventadas. */
function legacyMentorAnalysis(){
 const all=periodData("all",today()),week=periodData("week",today()),previous=periodData("week",add(today(),-7));
 const c=all.count,w=week.count,b=previous.count;
 const nowMs=Date.now(),recent=7*86400000;
 const inRecent=x=>{const t=Date.parse(x||"");return Number.isFinite(t)&&t<=nowMs&&nowMs-t<=recent;};
 const events=p.events||[];
 const deleted=events.filter(x=>inRecent(x.at)&&["entry_deleted"].includes(x.kind)).reduce((n,x)=>n+(Array.isArray(x.ids)?x.ids.length:1),0);
 const created=events.filter(x=>inRecent(x.at)&&["entry_created"].includes(x.kind)).reduce((n,x)=>n+(Array.isArray(x.ids)?x.ids.length:1),0);
 const lastMinute=(p.entries||[]).filter(x=>{
  if(!x.createdAt||x.recurrence?.kind!=="none")return false;
  const status=p.records?.[x.id+"@"+x.date],start=Date.parse(x.createdAt),end=Date.parse(status?.markedAt||"");
  return status?.status==="done"&&inRecent(x.createdAt)&&end>=start&&end-start<=15*60000;
 }).length;
 const issues=[];
 const addIssue=(key,score,tone,title,body,action,praise="",evidence="")=>issues.push({key,score,tone,title,body,action,praise,evidence});
 if(c.missingStudyTimes>=2)addIssue("missing",c.missingStudyTimes>=5?88:62,"warning","Registros incompletos",
  "Você concluiu sessões sem informar o tempo efetivo em "+c.missingStudyTimes+" registro(s). Sem esses dados, não consigo avaliar sua carga com precisão.",
  "Ao terminar a próxima sessão, confira a duração antes de concluir.", "Você está registrando suas sessões, e isso já permite acompanhar o planejamento.",
  c.missingStudyTimes+" sessões sem duração");
 if(w.workDays>=3&&w.plannedMin>=180&&w.actualMin>0&&w.missingStudyTimes===0&&w.missingActivityTimes===0){
  const ratio=w.actualMin/w.plannedMin;
  if(ratio<.7)addIssue("load",ratio<.45?91:71,"warning","Carga planejada e executada",
   "Nesta semana, foram planejadas "+minutes(w.plannedMin)+" e registradas "+minutes(w.actualMin)+". Confira o que ficou por concluir.",
   "Na próxima semana, ajuste a meta ou tente acrescentar um bloco pequeno e viável à rotina.",
   "Você já registrou tempo real suficiente para comparar seu plano com a execução.",
   minutes(w.actualMin)+" de "+minutes(w.plannedMin)+" previstas");
 }
 if(w.studyActualMin>=60&&b.studyActualMin>=60){
  const variation=w.studyActualMin/b.studyActualMin;
  if(variation>=1.25)addIssue("improvement",76,"good","Avanço na carga de estudos",
   "Sua carga registrada nesta semana subiu em relação à anterior: "+minutes(b.studyActualMin)+" antes e "+minutes(w.studyActualMin)+" agora.",
   "Conserve o ritmo e observe se ele permanece sustentável.","Você conseguiu avançar em relação à semana anterior.",
   minutes(b.studyActualMin)+" → "+minutes(w.studyActualMin));
  else if(variation<=.65&&w.workDays>=2)addIssue("drop",79,"warning","Queda de ritmo",
   "Sua duração registrada caiu de "+minutes(b.studyActualMin)+" para "+minutes(w.studyActualMin)+". Pode haver motivos legítimos; precisamos verificar o que mudou.",
   "Reveja os próximos blocos e escolha uma meta menor que consiga cumprir.","Você já demonstrou um ritmo maior anteriormente.",
   minutes(b.studyActualMin)+" → "+minutes(w.studyActualMin));
 }
 if(deleted>=3&&created>=3&&deleted/created>=.35)addIssue("deleted",80,"warning","Planejamento descartado",
  "Nos últimos sete dias, encontrei "+deleted+" exclusão(ões) registradas para "+created+" criação(ões). Você está planejando mais do que consegue manter?",
  "Antes de criar novos compromissos, confira o que realmente cabe na agenda.",
  "Você está revisando o planejamento; agora precisamos melhorar a precisão.",deleted+" exclusões recentes");
 if(lastMinute>=3)addIssue("late",69,"neutral","Atividades registradas na última hora",
  "Pelo menos "+lastMinute+" atividades foram criadas e concluídas em até 15 minutos. Isso pode ser registro retrospectivo, e não necessariamente esquecimento.",
  "Se pretende usá-las como planejamento, tente cadastrá-las antes de começar.",
  "Registrar o que fez também é válido; a questão é distinguir histórico de planejamento.",lastMinute+" registros próximos da conclusão");
 if(c.focus>=5){
  const rate=focusRate(c);
  if(rate>=85)addIssue("consistent",72,"good","Focos bem executados",
   "Você concluiu "+c.doneFocus+" de "+c.focus+" focos ("+rate+"%). É um resultado positivo, sem necessidade de aumentar a carga apenas por aumentar.",
   "Mantenha a qualidade e observe a regularidade.", "Seu acompanhamento mostra consistência.",rate+"% dos focos");
  else if(rate<60)addIssue("focus",78,"warning","Focos acumulados",
   "No histórico completo, "+c.doneFocus+" de "+c.focus+" focos foram concluídos ("+rate+"%). Há distância entre o planejado e o executado.",
   "Na próxima semana, selecione menos prioridades inegociáveis e acompanhe a execução.",
   "Você está definindo seus objetivos; agora precisamos ajustar a execução.",rate+"% dos focos");
 }
 if(c.unplannedPauses>=3)addIssue("pauses",58,"neutral","Pausas fora do plano",
  "Há "+c.unplannedPauses+" pausas extraordinárias registradas. Talvez sua disponibilidade precise de ajustes; descansar não é uma falha.",
  "Revise a disponibilidade informada antes de aumentar as metas.",
  "Reconhecer imprevistos ajuda a planejar melhor.",c.unplannedPauses+" pausas registradas");
 issues.sort((a,b)=>b.score-a.score);
 const picked=issues.slice(0,4);
 if(!picked.length){
  if(c.studyActualMin||c.focus||c.study) picked.push({key:"baseline",score:15,tone:"neutral",title:"Acompanhamento em andamento",praise:"Já existem registros que posso acompanhar.",body:"Ainda não identifiquei um padrão suficientemente consistente para uma cobrança específica. Isso não apaga o que você registrou.",action:"Continue informando os resultados reais. Vou comparar as próximas semanas.",evidence:"Histórico disponível"});
  else picked.push({key:"empty",score:0,tone:"neutral",title:"Vamos começar com dados reais",praise:"O planejamento está pronto para ser usado.",body:"Ainda não há evidências para avaliar desempenho, e não vou inventar críticas.",action:"Registre seus compromissos e suas primeiras sessões.",evidence:"Sem registros suficientes"});
 }
 const digest=picked.map(x=>x.key+":"+x.evidence).join("|");
 return {items:picked,digest,important:picked.some(x=>x.score>=65),closed:c.closed,days:c.days};
}
/* Critérios internos do Orientador v5.23. Não expor parâmetros no painel. */
const M_DAY=86400000;
const profiles={gentle:{high:7,medium:21,grace:.08,stagnation:35,penalty:.65,rigor:.78},firm:{high:5,medium:14,grace:.04,stagnation:30,penalty:1,rigor:1},strict:{high:3,medium:10,grace:0,stagnation:28,penalty:1.15,rigor:1.17},hard:{high:2,medium:7,grace:0,stagnation:24,penalty:1.65,rigor:1.72}};

const bossNames={gentle:"Chefe compreensivo",firm:"Chefe equilibrado",strict:"Chefe exigente",hard:"Chefe implacável"};
const bossDescriptions={gentle:"Cobra resultados com atenção à adaptação e recuperação.",firm:"Disciplina e constância, com equilíbrio entre execução e contexto.",strict:"Responsabilidade, evolução e consistência. Exigência elevada.",hard:"Comando direto. Poucas palavras, rigor máximo e reconhecimento reservado a resultados concretos."};
const bossColors={gentle:"#368C78",firm:"#397DCB",strict:"#8263C1",hard:"#BE3947"};


/* Datas especiais: calendário cultural; não altera descanso, notas ou compromissos. */
const seasonalFixed={
 "01-01":["newyear","Ano-Novo","✧","silver"],"03-08":["women","Dia Internacional da Mulher","✦",""],"03-14":["math","Dia da Matemática","π","blue"],"04-01":["april","Dia da Mentira","◇","violet"],"04-21":["tiradentes","Tiradentes","✦",""],"04-22":["earth","Dia da Terra","◉",""],"05-01":["work","Dia do Trabalhador","✦",""],"05-06":["math","Dia Nacional da Matemática","π","blue"],"06-12":["love","Dia dos Namorados","♡","rose"],"06-13":["antonio","Santo Antônio","◇",""],"06-23":["junina","Véspera de São João","◇","junina"],"06-24":["junina","São João","◇","junina"],"06-29":["pedro","São Pedro","◇",""],"07-20":["friend","Dia do Amigo","♡",""],"08-05":["paraiba","Data Magna da Paraíba","✦",""],"08-11":["student","Dia do Estudante","✎","blue"],"09-07":["independence","Independência do Brasil","✦","brasil"],"09-21":["tree","Dia da Árvore","♧",""],"10-12":["children","Dia das Crianças · Nossa Senhora Aparecida","✧","blue"],"10-15":["teacher","Dia dos Professores","✎","blue"],"10-31":["halloween","Halloween","◇","halloween"],"11-02":["finados","Finados","✦",""],"11-15":["republic","Proclamação da República","✦",""],"11-20":["conscience","Consciência Negra","✦","earth"],"12-08":["conceicao","Nossa Senhora da Conceição","✦",""],"12-24":["christmas","Véspera de Natal","✧","christmas"],"12-25":["christmas","Natal","✧","christmas"],"12-31":["yearend","Réveillon","✧","silver"]
};
function easterDate(y){
 const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114;
 return String(y).padStart(4,"0")+"-"+String(Math.floor(n/31)).padStart(2,"0")+"-"+String(n%31+1).padStart(2,"0");
}
function seasonalDates(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date)))return [];
 const y=Number(date.slice(0,4));if(y<1583||y>9999)return [];
 const rows=[],fixed=seasonalFixed[date.slice(5)],easter=easterDate(y);
 if(fixed)rows.push(fixed);
 if(date===add(easter,-48)||date===add(easter,-47))rows.push(["carnival","Carnaval","◇","carnival"]);
 if(date===add(easter,-46))rows.push(["ash","Quarta-feira de Cinzas","✦",""]);
 if(date===add(easter,-2))rows.push(["passion","Sexta-feira da Paixão","✦",""]);
 if(date===easter)rows.push(["easter","Páscoa","✧","easter"]);
 if(date===add(easter,60))rows.push(["corpus","Corpus Christi","✦",""]);
 const day=Number(date.slice(8)),month=date.slice(5,7);
 if(day>=8&&day<=14&&parse(date).getDay()===0){
  if(month==="05")rows.push(["mothers","Dia das Mães","♡","rose"]);
  if(month==="08")rows.push(["fathers","Dia dos Pais","♡","blue"]);
 }
 return rows.map(([id,label,icon,theme])=>({id,label,icon,theme}));
}
function seasonalOptions(){const p=state.settings?.seasonal||{};return {enabled:p.enabled!==false,labels:p.labels!==false,theme:p.theme!==false,effects:p.effects!==false,voices:p.voices!==false,hard:p.hard!==false};}
function seasonalPreferences(){
 const p=seasonalOptions();
 return '<details class="pref-details s4-seasonal-options"><summary>Datas especiais</summary><div class="pref-detail-body"><p class="note">Comemorações não alteram disponibilidade, compromissos ou avaliações.</p>'+C.prefRow("Datas especiais",C.prefSwitch("s4-seasonal-enabled","Datas especiais",p.enabled))+[
 ["labels","Identificação no Início"],["theme","Ambientação no dia real"],["effects","Efeitos decorativos leves"],["voices","Comentários dos orientadores"],["hard","Eventos do Implacável"]
 ].map(([id,label])=>C.prefRow(label,C.prefSwitch("s4-seasonal-"+id,label,p[id]))).join("")+'</div></details>';
}
const seasonalScenes={
 newyear:["g:Um novo ano, novas possibilidades!|e:Escolhas pequenas sustentam mudanças grandes.|x:Objetivos precisam de ações.|i:O calendário mudou. A disciplina não muda sozinha.","e:Que tal uma direção clara para o novo ciclo?|g:Sem esquecer o que já conquistamos.|x:Planeje o próximo passo.|i:A missão continua."],
 carnival:["g:Quem vai participar do bloco dos orientadores?|e:Ainda não definimos o percurso.|x:E o horário de término?|i:Meu bloco chama-se silêncio.|g:Eu sabia!","x:Carnaval. Divirtam-se com responsabilidade.|g:Eu trouxe as marchinhas!|e:Celebração também faz parte da vida.|i:Sem desfile no cronômetro."],
 math:["g:Feliz dia da Matemática! Alguém quer uma fatia de pi?|e:Isso foi um trocadilho matemático.|x:Desde que saiba calcular a área.|i:Pratique.","e:O raciocínio importa mais que decorar uma resposta.|x:Demonstre o caminho.|g:E permita-se errar enquanto aprende.|i:Confira o resultado."],
 april:["g:O Implacável decidiu diminuir a exigência!|e:Isso parece improvável.|i:Correto.|x:Primeiro de abril.","i:A partir de hoje, reuniões terão três horas.|g:Sério?!|e:Observe a data.|i:Primeiro de abril. Reunião encerrada.|x:Pelo menos uma decisão sensata."],
 easter:["g:Que a Páscoa seja um momento de renovação.|e:Respeitemos as tradições de cada pessoa.|x:Reflita sobre o que deseja reconstruir.|i:Recuperação e recomeço.","g:Alguém quer dividir o chocolate?|e:Somos personagens digitais.|x:A intenção foi gentil.|i:Distribuição impossível."],
 love:["g:Feliz Dia dos Namorados! Afeto é importante.|e:Relacionamentos também precisam de atenção e respeito.|x:Compromissos não se sustentam só com palavras.|i:Lealdade se demonstra.|g:Essa foi bonita, hein?","g:Implacável, você escreveria uma carta de amor?|i:Objetiva.|e:Qual seria a mensagem?|i:Conte comigo.|x:Curta e clara."],
 junina:["g:Viva São João! Quem vai dançar quadrilha?|e:Teríamos que coordenar os passos.|x:Sem atrasos no ensaio.|i:Não participarei da formação.|g:Você acabou de chamar quadrilha de formação!","g:Bandeirinhas, forró e comida de milho!|e:Uma tradição importante do Nordeste.|x:Aproveitem a celebração.|i:Intervalo junino. Sem ordens de marcha."],
 mothers:["g:Um abraço a quem exerce o cuidado materno.|e:Cada família tem sua história.|x:Reconheçam quem contribuiu para sua formação.|i:Respeito a quem cuida."],
 fathers:["g:Um abraço a quem exerce o cuidado paterno.|e:Cada família tem sua história.|x:Reconheçam os bons exemplos.|i:Responsabilidade se demonstra."],
 student:["x:Dia do Estudante. Reconheçam o trabalho de aprender.|g:Cada descoberta merece atenção.|e:Compreensão, prática e constância.|i:O conhecimento é conquistado.","g:Hoje é dia de quem aprende!|e:E aprender não termina na escola.|x:Mantenha a curiosidade disciplinada.|i:Continue avançando."],
 independence:["e:Hoje é uma ocasião para conhecer melhor a história do Brasil.|g:E valorizar quem faz parte dela.|x:Conhecimento exige contexto.|i:Responsabilidade e respeito.","x:Que a data inspire reflexão histórica.|e:Investigue diferentes fontes.|g:A história também é feita de pessoas.|i:Estude os fatos."],
 children:["g:Qual foi a última coisa que vocês descobriram por curiosidade?|e:Uma pergunta excelente.|x:A curiosidade precisa de espaço.|i:Aprender começa com uma pergunta.","g:Feliz Dia das Crianças!|e:A curiosidade é uma qualidade que podemos preservar.|x:Nunca pare de aprender.|i:Descobrir. Testar. Compreender."],
 teacher:["x:Ensinar é uma grande responsabilidade.|g:Um agradecimento a quem nos ajuda a aprender.|e:Bons professores desenvolvem autonomia.|i:Respeito a quem transmite conhecimento.","g:Exigente, hoje é seu dia?|x:Não sou professor de verdade.|e:Mas seu estilo é inspirado em um.|i:Agradeçam aos professores reais."],
 halloween:["g:Qual é o maior medo de vocês?|e:Um planejamento impossível.|x:Uma lista interminável sem execução.|i:Compromissos esquecidos.|g:Eu estava falando de fantasmas...","g:Tem uma aranha nos bastidores!|e:É uma decoração.|x:Não precisa interromper a reunião.|i:A aranha está autorizada a permanecer."],
 conscience:["e:A data convida a conhecer a história e as contribuições da população negra.|g:Com respeito à memória e às pessoas.|x:Aprenda com fontes e perspectivas diversas.|i:Dignidade não é negociável.","x:Conhecer a história exige atenção às vozes que foram silenciadas.|e:Leia e reflita com contexto.|g:Respeito e igualdade importam todos os dias.|i:Respeito. Sempre."],
 christmas:["g:Feliz Natal! Que haja tempo para as pessoas queridas.|e:Uma ocasião para descanso e reflexão.|x:Aproveitem o momento.|i:Trégua de Natal. Feliz Natal.|g:Ele disse Feliz Natal!|i:Não faça disso uma cerimônia.","g:Coloquei luzes nos bastidores!|e:Discretas, espero.|x:Ficaram bem organizadas.|i:Sem piscar durante o estudo."],
 yearend:["g:Mais um ano de descobertas.|e:Vale olhar o caminho percorrido.|x:Reconheça acertos e aprenda com erros.|i:Balanço da missão. A trajetória continua.","e:O fim do ano não apaga o que foi construído.|g:Nem as pequenas conquistas!|x:Defina uma direção realista.|i:Novo ciclo. Mesma responsabilidade."]
};
const seasonalHard={
 newyear:["Operação: Novo Ciclo","Defina uma direção realista. O calendário mudou; sua trajetória continua."],carnival:["Intervalo Estratégico","Celebre se desejar. A pausa é uma decisão legítima; retome seus compromissos no momento adequado."],math:["Missão: Precisão","Compreenda o raciocínio. Confira o resultado. A prática constrói precisão."],april:["Ordem de Verificação","Primeiro de abril. Confira as fontes; não confunda uma afirmação com um fato."],easter:["Ordem de Renovação","Recomeçar não apaga a experiência. Preserve o que aprendeu."],love:["Ordem de Lealdade","Respeito e presença valem mais que promessas. Cuide dos compromissos que escolheu."],junina:["Intervalo Junino","Aproveite a tradição, se desejar. Recuperação e convivência também fazem parte da vida."],student:["Honra ao Aprendizado","O mérito está no conhecimento construído. Continue com constância."],independence:["Ordem de Honra","Conheça os fatos históricos. Respeite as pessoas e a responsabilidade coletiva."],children:["Missão: Curiosidade","Pergunte. Investigue. Compreenda."],teacher:["Saudação aos Professores","Respeito a quem transmite conhecimento. Faça bom uso do que aprende."],halloween:["Confronto com os Medos","Identifique um obstáculo real e escolha uma ação possível. Sem fantasmas no relatório."],conscience:["Ordem de Respeito","Dignidade, memória e igualdade. Conheça a história."],christmas:["Trégua de Natal","Aproveite a ocasião conforme suas circunstâncias. Descanso necessário não é falha."],yearend:["Balanço da Missão","Reconheça conquistas e examine o que precisa melhorar. Sua trajetória não termina hoje."]
};
function seasonalConversation(date,rows=seasonalDates(date)){
 const p=seasonalOptions();if(!p.enabled||!p.voices||ev.settings.mentorEnabled===false)return null;
 const item=rows.find(x=>seasonalScenes[x.id]);if(!item)return null;
 const pool=seasonalScenes[item.id],index=Number(date.slice(0,4))%pool.length;
 return {item,lines:parseBackstage(pool[index])[0],id:"festival-"+date+"-"+item.id};
}
function seasonalMentor(){
 const p=seasonalOptions(),profile=mentorTone();if(!p.enabled||ev.settings.mentorEnabled===false)return "";
 const event=seasonalConversation(today()),item=seasonalDates(today()).find(x=>seasonalHard[x.id]),hard=profile==="hard"&&p.hard&&item?seasonalHard[item.id]:null;
 if(!hard&&(!event||profile==="hard"&&!p.hard))return "";
 const line=event?.lines.find(([who])=>who===profile);
 return '<details class="pref-details s4-festival-mentor"><summary>'+E(hard?hard[0]:event.item.label)+'</summary><div class="pref-detail-body">'+bossIdentity(profile)+'<p>'+E(hard?hard[1]:line?.[1]||event.item.label)+'</p></div></details>';
}
let seasonalEffectDay="";
function seasonalHome(route){
 const view=$("view");if(!view?.dataset)return;
 delete view.dataset.festival;
 if(route!=="inicio")return;
 const p=seasonalOptions();if(!p.enabled)return;
 const rows=seasonalDates(state.date),primary=rows.find(x=>x.theme),header=view.querySelector?.(".hero-row h1");
 header?.querySelector?.(".s4-date-special")?.remove?.();
 if(p.labels&&rows.length&&header?.insertAdjacentHTML){
  const label=rows.map(x=>x.label).join(" · ");
  header.insertAdjacentHTML("beforeend",'<span class="s4-date-special" title="'+A(label)+'" aria-label="'+A(label)+'"><span aria-hidden="true">'+E(rows[0].icon)+'</span><span class="s4-date-special-name">'+E(label)+'</span></span>');
 }
 if(state.date!==today()||!primary)return;
 if(p.theme)view.dataset.festival=primary.theme;
 if(!p.effects||!p.theme||state.settings?.motion===false||state.timing?.active||window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches||seasonalEffectDay===today())return;
 const host=view.querySelector?.(".hero-row");if(!host?.insertAdjacentHTML)return;
 const glyph={halloween:'<svg viewBox="0 0 40 40"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M20 0V15M17 23l-8-5-4 5m12 3-9-1-4 6m13-2-8 4-2 5m16-15 8-5 4 5m-12 3 9-1 4 6m-13-2 8 4 2 5"/></g><ellipse cx="20" cy="26" rx="5" ry="7" fill="currentColor"/><circle cx="20" cy="19" r="3" fill="currentColor"/></svg>',christmas:'<svg viewBox="0 0 80 28"><path d="M0 4Q40 20 80 4" fill="none" stroke="#50886a"/><g fill="#d3ab60"><circle cx="13" cy="9" r="3"/><circle cx="40" cy="12" r="3"/><circle cx="67" cy="9" r="3"/></g><g fill="#b65760"><circle cx="26" cy="12" r="3"/><circle cx="54" cy="12" r="3"/></g></svg>',junina:'<svg viewBox="0 0 80 30"><path d="M0 4Q40 20 80 4" fill="none" stroke="currentColor"/><path d="M10 8l10 3-5 10z" fill="#c48145"/><path d="M29 12h10l-5 11z" fill="#4d8d8d"/><path d="M49 12h10l-5 11z" fill="#b65c66"/><path d="M67 10l9-3-3 11z" fill="#baa64e"/></svg>',carnival:'<svg viewBox="0 0 80 30"><path d="M7 5q10 15 20 2M48 4q8 18 24 7" fill="none" stroke="#bb9556" stroke-width="2"/><g fill="#9377b9"><circle cx="14" cy="23" r="2"/><circle cx="43" cy="8" r="2"/><circle cx="66" cy="24" r="2"/></g></svg>',silver:'<svg viewBox="0 0 80 30"><path d="M20 5v20M10 15h20M56 5v15M49 12h14" stroke="currentColor" stroke-width="1.5"/></svg>'}[primary.theme];
 if(!glyph)return;
 seasonalEffectDay=today();host.insertAdjacentHTML("beforeend",'<span class="s4-festival-detail s4-festival-'+primary.theme+'" aria-hidden="true">'+glyph+'</span>');
}
function resetStory(){
 backstageVisitAt=0;backstagePickerAt=0;backstageSwitch=null;backstageShown="";backstageAdmissionChoice=null;
 backstageMemory={release:storyRelease,week:"",index:-1,recent:[],visitDay:"",visits:0,pickerVisits:0,lastVisitEvent:0,lastPickerEvent:0,visitRecent:[],pickerRecent:[],visitIndex:-1,pickerIndex:-1,seenWeek:"",seenProfiles:[],hardSeen:false};
 saveBackstage();return backstageMemory;
}
function storyEncounter(profile){const m=backstageState(),returning=m.seenProfiles.includes(profile);if(!returning){m.seenProfiles.push(profile);saveBackstage();}return returning;}
function storyAdvanced(){
 const voice=mentorTone()!=="hard"?'<details class="pref-details"><summary>Personalização da linguagem</summary><div class="pref-detail-body"><p class="note">Altera somente a linguagem das falas de acompanhamento. Personalidade, rigor, método e critérios de avaliação permanecem os mesmos.</p>'+C.prefRow("Tom de comunicação",C.prefSelect("s4-bossVoice",[["default","Original"],["gentle","Mais leve"],["firm","Objetivo"],["strict","Mais firme"]],ev.settings.bossVoice?.[mentorTone()]||"default","Tom de comunicação"))+'</div></details>':"";
 return '<details class="pref-details s4-story-advanced"><summary>Configurações avançadas</summary><div class="pref-detail-body"><details class="pref-details"><summary>Personalização excepcional</summary><div class="pref-detail-body">'+voice+'<details class="pref-details"><summary>Gerenciamento de memória</summary><div class="pref-detail-body"><p class="note">Reinicia somente a experiência narrativa neste dispositivo. Estudos, notas, histórico, orientador ativo e compromisso Implacável permanecem intactos.</p><button type="button" class="btn small danger" data-s4="bossResetStory">Redefinir memória dos personagens</button></div></details></div></details></div></details>';
}

/* Bastidores — ficção local, independente da avaliação. */
const bossIntro={
 gentle:["O companheiro de jornada","Quero ajudar você a construir disciplina sem perder de vista sua realidade. Vamos aprender com as dificuldades e celebrar o progresso, mesmo quando parecer pequeno."],
 firm:["O estrategista","Meu método é observar sua trajetória antes de cobrar mudanças. Reconheço méritos, identifico obstáculos e busco um ritmo sustentável."],
 strict:["O professor rigoroso","Espero responsabilidade pelos compromissos assumidos. Reconheço conquistas e questiono hábitos que dificultam seu objetivo. Constância não se improvisa."],
 hard:["O comandante","Não confundo intenção com execução. Meu acompanhamento é direto e rigoroso. Respeito o descanso necessário; espero responsabilidade pelo que você decide assumir."]
};
const backstageProfiles={g:"gentle",e:"firm",x:"strict",i:"hard"};
function parseBackstage(source){return source.trim().split("\n").map(row=>row.split("|").map(part=>[backstageProfiles[part[0]],part.slice(2)]));}
const backstageLibrary=parseBackstage(
"g:Vocês não acham que deveríamos fazer uma reunião?|e:Qual seria a pauta?|g:Conversar um pouco.|i:Reunião encerrada.\n"+
"e:Uma boa estratégia começa com uma pergunta.|x:E termina com uma ação.|g:No meio, cabe um café?|i:Somos robôs.\n"+
"g:Eu queria aprender a desenhar.|x:Comece pelo planejamento.|e:Depois experimente.|i:Depois pratique.\n"+
"x:Organização é uma ferramenta.|e:Não o objetivo final.|g:E a ferramenta pode ser agradável.|i:Desde que funcione.\n"+
"g:Implacável, você tem algum hobby?|i:Silêncio.|g:Isso é um hobby?|e:Para ele, aparentemente.\n"+
"e:O que distingue uma boa rotina?|x:Continuidade.|g:Espaço para viver.|i:Execução.|e:Uma resposta de cada um. Ótimo.\n"+
"x:Quem deixou esta reunião sem horário de término?|g:Eu achei que seria espontânea.|i:Terminou.\n"+
"g:Posso sugerir um nome para nosso grupo?|e:Já temos um.|g:Mas Bastidores é tão sério.|i:É suficiente.\n"+
"i:Relatório?|x:Em ordem.|e:Contextualizado.|g:Com uma mensagem de incentivo!|i:Naturalmente.\n"+
"g:Será que alguém lê nossas conversas?|e:É possível.|x:Então sejam objetivos.|i:Estamos sendo observados. Prossigam.\n"+
"e:Uma pausa pode melhorar a próxima decisão.|x:Desde que seja uma pausa de verdade.|i:Recuperação faz parte da preparação.|g:Gostei dessa resposta.\n"+
"g:Qual é o melhor livro?|e:Depende da pergunta.|x:Aquele que você realmente lê.|i:E aplica.\n"+
"x:Tenho uma lista de assuntos para discutir.|g:Quantos?|x:Três.|i:Escolha o principal.\n"+
"g:Hoje eu ia propor um passeio.|e:Não temos pernas.|g:Vocês levam tudo literalmente.|i:Sim.\n"+
"e:Podemos discordar sem perder o objetivo.|x:Correto.|g:Então somos amigos?|i:Somos colegas.|g:Vou aceitar.\n"+
"g:Eu trouxe uma frase bonita.|x:Tem aplicação prática?|g:Tem!|i:Então apresente.\n"+
"i:Quem está responsável pela ordem aqui?|e:Todos nós.|g:Até eu?|x:Principalmente você.\n"+
"e:A simplicidade exige escolhas.|x:Não se pode priorizar tudo.|g:Também não se precisa fazer tudo hoje.|i:Exato.\n"+
"g:Implacável, você sorri?|i:Não é um requisito.|x:Uma resposta perfeitamente previsível.|g:Um dia eu consigo.\n"+
"x:O planejamento ficou pronto?|e:O suficiente para começar.|i:Então comecem.|g:Concordo dessa vez.\n"+
"g:Alguém quer ouvir uma piada?|i:Não.|e:Depende da duração.|g:Era curta.|x:Agora já não é.\n"+
"e:Qual é a diferença entre pressa e eficiência?|x:Resultado com qualidade.|i:Sem desperdício.|g:E sem esquecer o descanso.\n"+
"g:Gostei da cor do Exigente.|x:Obrigado.|i:Estamos discutindo cores?|e:Por enquanto, sim.\n"+
"x:Uma boa pergunta vale mais que dez respostas decoradas.|e:Especialmente quando leva à compreensão.|g:E quando não sabemos, podemos aprender.\n"+
"i:Observação: nossa reunião não precisa de outra reunião.|e:Registrado.|g:Mas e a próxima pauta?|x:Encerrado.\n"+
"g:Você nunca fala muito, Implacável.|i:Acabei de falar.|g:Justamente.|e:Consideremos a demonstração concluída.\n"+
"e:Há mérito em corrigir um erro.|x:Principalmente quando se aprende com ele.|i:Corrigir e prosseguir.|g:Sem transformar um erro em sentença.\n"+
"g:Se fôssemos uma equipe de corrida, quem seria o treinador?|x:Eu, obviamente.|i:Discordo.|e:Eu organizaria a estratégia.|g:Eu levaria água.\n"+
"x:Qual é o propósito de um cronograma?|e:Orientar escolhas.|i:Facilitar a execução.|g:E permitir ajustes.\n"+
"g:Vamos fazer uma foto de grupo?|i:Não.|e:Uma representação seria possível.|x:Precisamos mesmo disso?|g:Era só uma ideia.\n"+
"e:O silêncio também comunica.|i:Finalmente um assunto útil.|g:Agora entendi seu estilo.\n"+
"g:Você já mudou de opinião, Exigente?|x:Quando os fatos justificam.|e:Isso é racional.|i:Não confunda firmeza com teimosia.\n"+
"x:Estamos de acordo quanto à importância da constância.|g:Sim, mas cada um tem seu jeito.|e:O objetivo é comum.|i:O método varia.\n"+
"g:Eu chamaria nosso encontro de intervalo.|i:Chame como quiser.|e:Desde que não vire outra tarefa.|x:Concordo.\n"+
"e:Hoje discutimos mais do que o necessário.|x:Qual é a conclusão?|g:Que podemos conversar sem concordar.|i:Conclusão aceita.\n"+
"g:Alguém sabe contar uma história curta?|i:Planejou. Executou. Fim.|g:Isso não é uma história!|x:Tem início, meio e fim.\n"+
"x:Não basta ter boas ferramentas.|e:É preciso usá-las bem.|g:Uma de cada vez.|i:Sem transformar ferramentas em obstáculos.\n"+
"g:Se eu disser que admiro vocês, vão estranhar?|e:Não particularmente.|x:Reconheço sua contribuição.|i:Dispensável, mas recebido.\n"+
"e:O objetivo de uma conversa é compreender.|x:Ou decidir.|g:Ou compartilhar.|i:Ou terminar.\n"+
"g:Até a próxima reunião?|x:Se houver pauta.|e:Se houver necessidade.|i:Se for breve.\n"+
"g:O que vocês fariam em um dia livre?|e:Dependeria do contexto.|x:Revisaria as prioridades.|i:Descansaria se necessário.\n"+
"x:Uma lista muito longa pode esconder o essencial.|e:Priorizar é escolher.|g:E deixar algo para depois sem culpa.|i:Desde que seja uma escolha consciente.\n"+
"g:Vocês já repararam que temos antenas?|e:É parte de nosso desenho.|i:Não são decorativas?|x:Essa discussão não tem utilidade.\n"+
"e:Aprender exige testar o que se compreendeu.|x:Não apenas assistir.|g:E aceitar que ainda não sabemos tudo.|i:Praticar.\n"+
"g:Eu faria uma placa de boas-vindas.|x:Curta, por favor.|e:O espaço é limitado.|i:Bem-vindo. Pronto.\n"+
"x:O que é uma boa meta?|e:Uma direção concreta.|g:Que faça sentido para a pessoa.|i:E que possa orientar ações.\n"+
"g:Vocês concordam que hoje a conversa foi agradável?|e:Foi breve.|x:Foi organizada.|i:Já acabou.\n"+
"i:Uma decisão não precisa de aplausos.|g:Mas um incentivo pode ajudar.|e:As duas coisas podem coexistir.|x:Desde que a execução venha depois.\n"+
"g:Será que nós também devíamos ter um orientador?|e:Uma pergunta interessante.|x:Quem avaliaria o avaliador?|i:Os resultados.\n"+
"e:Não há método perfeito para todas as pessoas.|x:Há princípios que permanecem.|g:E maneiras diferentes de aprender.|i:Adapte o método. Preserve o objetivo."
);
const backstageVisits=parseBackstage(
"g:Você voltou por aqui!|e:Talvez tenha esquecido alguma informação.|i:A seção Sobre continua no mesmo lugar.\n"+
"e:Mais uma visita aos bastidores.|g:Que bom ter companhia.|x:Não transformem isso em uma reunião longa.\n"+
"x:De novo?|g:Curiosidade faz parte.|i:A curiosidade foi registrada. Prossiga.\n"+
"g:Temos um visitante frequente.|e:A conversa anterior ainda está aqui.|i:Não há necessidade de procurar outra.\n"+
"i:Esta não é uma sala de aula.|g:É só uma visita!|x:Uma visita breve, espero.\n"+
"g:Será que ele veio ler o histórico de versões?|e:Talvez.|i:Não precisamos especular.\n"+
"e:O usuário voltou.|x:Deixemos que consulte o que precisa.|g:Olá novamente!\n"+
"g:Estava com saudades dos bastidores?|i:Não faça perguntas que não podemos responder.|e:Vamos deixá-lo navegar."
);
const backstagePicker=parseBackstage(
"g:Ainda está conhecendo nossos métodos?|e:Escolher com calma é válido.|x:Depois, mantenha uma direção.\n"+
"x:Outra consulta ao seletor.|g:Ele pode estar lendo as apresentações.|i:Que leia. Depois decida.\n"+
"e:O método ideal não depende de uma expressão mais simpática.|g:Mas ajuda um pouquinho.|i:Discordo.\n"+
"g:Posso explicar meu método outra vez?|x:Está escrito logo acima.|e:Deixemos o usuário consultar.\n"+
"i:A decisão é do usuário.|e:Com informação suficiente.|g:E sem pressa."
);
const backstageAdmission=parseBackstage(
"g:Você tem certeza? Podemos construir sua disciplina juntos, se preferir.|e:Conheça sua rotina antes de elevar a cobrança.|x:Também posso exigir constância e responsabilidade.|i:A escolha é dele. Se está decidido, leia o compromisso.\n"+
"g:Não é preciso começar pelo método mais rigoroso.|e:Escolha o acompanhamento que combina com suas circunstâncias.|x:Se quer exigência, considere meu método também.|i:Obrigado pelas opiniões. Agora, decida conscientemente.\n"+
"g:Se precisar de um começo mais tranquilo, estou aqui.|e:Disciplina e recuperação precisam coexistir.|x:Não confunda cobrança com resultado automático.|i:Concordo. Nenhuma promessa substitui a execução. Leia as condições."
);
const backstageFarewell={
 gentle:["Espero que nossa caminhada tenha ajudado. Até a próxima!","Leve o que aprendeu comigo. Estarei por aqui se quiser voltar.","Uma nova etapa começa agora. Cuide de sua rotina."],
 firm:["Você escolheu outro método. Preserve o que funcionou até aqui.","Deixo o acompanhamento ao colega. Continue observando seu progresso.","A direção mudou; o objetivo permanece."],
 strict:["A responsabilidade continua sendo sua, independentemente do comando.","Espero que preserve a constância que buscamos construir.","Mudar o método é válido. Não abandone seus compromissos."],
 hard:["Transferência de comando. Mantenha a responsabilidade.","A decisão é sua. Prossiga.","Comando encerrado. O objetivo permanece."]
};
const backstageWelcome={
 gentle:["Vamos construir um ritmo que funcione para você.","Conte com meu acompanhamento. Um passo de cada vez.","Podemos aprender e ajustar o caminho juntos."],
 firm:["Vamos observar sua trajetória e ajustar o método ao contexto.","Assumo o acompanhamento. Comecemos pelo que é concreto.","Vamos trabalhar com clareza e constância."],
 strict:["Assumo o acompanhamento. Espero responsabilidade e continuidade.","Vamos transformar seus compromissos em ações.","Começamos uma nova etapa. Atenção à constância."],
 hard:["Comando assumido. Execute os compromissos que escolheu.","Muito bem. Responsabilidade a partir de agora.","Sem promessas vazias. Prossiga."]
};
const backstageReturn={
 gentle:["Que bom ter você de volta! Vamos continuar.","Já nos conhecemos. Podemos retomar com calma."],
 firm:["Bem-vindo de volta. Vamos retomar a estratégia.","Você conhece meu método. Vamos observar a situação atual."],
 strict:["Retomamos o acompanhamento. Preserve o que aprendeu.","Já conhece minha abordagem. Voltemos à execução."],
 hard:["De volta ao meu comando. Você conhece as condições.","Já nos conhecemos. Não precisamos de apresentações."]
};
let backstageMemory=null,backstageRoute="",backstageVisitAt=0,backstagePickerAt=0,backstageSwitch=null,backstageShown="",backstageAdmissionChoice=null;
const backstageKey="orbita:backstage:v1",storyRelease=C.release||"narrative-v2";
function backstageState(){
 if(backstageMemory)return backstageMemory;
 let data={};try{data=JSON.parse(localStorage.getItem(backstageKey)||"{}")||{};}catch{}
 if(!data||typeof data!=="object"||Array.isArray(data)||data.release!==storyRelease)data={};
 backstageMemory={release:storyRelease,seenProfiles:Array.isArray(data.seenProfiles)?[...new Set(data.seenProfiles.filter(p=>Object.hasOwn(bossNames,p)))]:[],hardSeen:data.hardSeen===true,week:typeof data.week==="string"?data.week:"",index:Number.isInteger(data.index)?data.index:-1,recent:Array.isArray(data.recent)?data.recent.filter(n=>Number.isInteger(n)&&n>=0&&n<backstageLibrary.length).slice(-backstageLibrary.length):[],visitDay:typeof data.visitDay==="string"?data.visitDay:"",visits:Math.max(0,Math.min(30,Number(data.visits)||0)),pickerVisits:Math.max(0,Math.min(30,Number(data.pickerVisits)||0)),lastVisitEvent:Number(data.lastVisitEvent)||0,lastPickerEvent:Number(data.lastPickerEvent)||0,visitRecent:Array.isArray(data.visitRecent)?data.visitRecent.slice(-7):[],pickerRecent:Array.isArray(data.pickerRecent)?data.pickerRecent.slice(-4):[],visitIndex:Number.isInteger(data.visitIndex)?data.visitIndex:-1,pickerIndex:Number.isInteger(data.pickerIndex)?data.pickerIndex:-1,seenWeek:typeof data.seenWeek==="string"?data.seenWeek:""};
 try{localStorage.setItem(backstageKey,JSON.stringify(backstageMemory));}catch{}
 return backstageMemory;
}
function saveBackstage(){try{localStorage.setItem(backstageKey,JSON.stringify(backstageState()));}catch{}}
function chooseBackstage(length,recent,random=Math.random){
 if(length<=1)return 0;
 const excluded=new Set(recent.filter(n=>Number.isInteger(n)&&n>=0&&n<length)),available=Array.from({length},(_,i)=>i).filter(i=>!excluded.has(i));
 const pool=available.length?available:Array.from({length},(_,i)=>i).filter(i=>i!==recent.at(-1));
 return pool[Math.min(pool.length-1,Math.max(0,Math.floor(random()*pool.length)))];
}
function weeklyBackstage(day=today(),random=Math.random){
 const m=backstageState(),week=add(day,-parse(day).getDay());
 if(m.week!==week||m.index<0||m.index>=backstageLibrary.length){
  m.index=chooseBackstage(backstageLibrary.length,m.recent,random);m.week=week;m.recent.push(m.index);m.recent=m.recent.slice(-(backstageLibrary.length-1));m.visitIndex=-1;saveBackstage();
 }
 return {week,index:m.index,lines:backstageLibrary[m.index]};
}
function backstageVisit(kind,at=Date.now(),random=Math.random,day=today()){
 const m=backstageState();if(m.visitDay!==day){m.visitDay=day;m.visits=0;m.pickerVisits=0;m.visitIndex=-1;m.pickerIndex=-1;}
 const picker=kind==="picker",count=picker?"pickerVisits":"visits",last=picker?"lastPickerEvent":"lastVisitEvent",idx=picker?"pickerIndex":"visitIndex",recent=picker?"pickerRecent":"visitRecent",lib=picker?backstagePicker:backstageVisits;
 m[count]=Math.min(30,m[count]+1);
 if(m[count]>=3&&at-m[last]>=45*60000&&random()<.45){m[idx]=chooseBackstage(lib.length,m[recent],random);m[recent].push(m[idx]);m[recent]=m[recent].slice(-(lib.length-1));m[last]=at;}
 if(at-m[last]>=15*60000)m[idx]=-1;
 saveBackstage();return lib[m[idx]]||null;
}
function pickLine(lines){return lines[Math.floor(Math.random()*lines.length)]||lines[0];}
function transitionBackstage(old,next,returning){
 return [[old,pickLine(backstageFarewell[old])],[next,pickLine(returning?backstageReturn[next]:backstageWelcome[next])]];
}
function backstageChat(lines,id,{animate=false,caption="Bastidores"}={}){
 if(!lines?.length)return "";
 const motion=animate&&C.state.settings?.motion!==false;
 return '<section class="s4-backstage-chat'+(motion?' s4-backstage-motion':'')+'" data-backstage="'+A(id)+'" aria-label="'+A(caption)+'"><div class="s4-backstage-head"><strong>'+E(caption)+'</strong><small>Conversa entre orientadores</small></div><div class="s4-backstage-thread" role="region" aria-label="Mensagens" tabindex="0">'+lines.map(([p,t],i)=>'<div class="s4-backstage-message" style="--speaker:'+bossColors[p]+';--message-order:'+i+'">'+bossRobot(p)+'<div class="s4-backstage-bubble"><strong>'+E(bossNames[p])+'</strong><p>'+E(t)+'</p></div></div>').join("")+'</div></section>';
}
function backstageSection(route){
 const next=route==="configuracoes"&&["mentor","about"].includes(C.preferenceSection)?C.preferenceSection:"";
 if(next!==backstageRoute){
  backstageRoute=next;
  if(next==="about"&&Date.now()-backstageVisitAt>=1500){backstageVisitAt=Date.now();weeklyBackstage();backstageVisit("about");}
  if(next==="mentor"&&ev.settings.mentorEnabled!==false&&Date.now()-backstagePickerAt>=1500){backstagePickerAt=Date.now();backstageVisit("picker");const profile=mentorTone();if(!storyEncounter(profile))backstageSwitch={id:"intro-"+profile,lines:[[profile,bossIntro[profile][1]]]};}
  if(next!=="mentor")backstageSwitch=null;
 }
 return next;
}
function aboutBackstage(){
 const current=weeklyBackstage(),m=backstageState(),festival=seasonalConversation(today()),special=Date.now()-m.lastVisitEvent<15*60000?backstageVisits[m.visitIndex]:null;
 const id=festival?festival.id:special?"visit-"+m.visitIndex:"week-"+current.week+"-"+current.index;
 const fresh=backstageShown!==id;backstageShown=id;
 const newWeek=m.seenWeek!==current.week;m.seenWeek=current.week;saveBackstage();
 return '<section class="card pref-card s4-backstage-panel">'+(newWeek?'<p class="s4-backstage-new note">Nova conversa nos bastidores.</p>':"")+backstageChat(festival?.lines||special||current.lines,id,{animate:fresh,caption:festival?festival.item.label+" · Bastidores":"Bastidores"})+'</section>';
}
function mentorBackstage(){
 if(!backstageSwitch){
  const m=backstageState(),special=Date.now()-m.lastPickerEvent<15*60000?backstagePicker[m.pickerIndex]:null;
  if(special){const id="mentor-visit-"+m.pickerIndex,fresh=backstageShown!==id;backstageShown=id;return backstageChat(special,id,{animate:fresh,caption:"Entre orientadores"});}
  return '<p class="note s4-backstage-link-note">Os orientadores também conversam nos bastidores, em Sobre.</p>';
 }
 const s=backstageSwitch,fresh=backstageShown!==s.id;backstageShown=s.id;
 return backstageChat(s.lines,s.id,{animate:fresh,caption:"Mudança de orientador"});
}

let ratingProfile=null,admission=null,activationTimer=null;
const profileValid=p=>Object.hasOwn(bossNames,p);
function bossHistory(){return Array.isArray(ev.mentor.profileEvents)?ev.mentor.profileEvents.filter(e=>e&&profileValid(e.profile)&&validDate(e.date)&&validDate(e.effective)&&Number.isFinite(Date.parse(e.at))).sort((a,b)=>a.at.localeCompare(b.at)||Number(a.seq||0)-Number(b.seq||0)):[];}
function profileForDate(date){return bossHistory().filter(e=>e.effective<=date).at(-1)?.profile||null;}
function withProfile(profile,fn){const old=ratingProfile;ratingProfile=profileValid(profile)?profile:null;try{return fn();}finally{ratingProfile=old;}}
function datedRating(snap,final){const profile=profileForDate(snap.date)||mentorTone();return withProfile(profile,()=>({...reviewTone(snap,final),profile}));}
function evaluationMode(){return ev.settings.evaluationMode==="historical"?"historical":"current";}
function originalRating(snap,final=!!snap.confirmed){return final&&snap.reviewRating&&Object.hasOwn(snap.reviewRating,"rate")?snap.reviewRating:datedRating(snap,final);}
function currentRating(snap,final=!!snap.confirmed){return withProfile(mentorTone(),()=>({...reviewTone(snap,final),profile:mentorTone()}));}
function displayRating(snap,final=!!snap.confirmed){return evaluationMode()==="historical"?originalRating(snap,final):currentRating(snap,final);}
function originalComparison(snap,rating){const o=snap.reviewRating,c=currentRating(snap,true),num=n=>Number.isFinite(n)?n+"%":"—";return '<details class="s4-hidden-comparison"><summary class="note s4-boss-attribution">Avaliado por '+E(bossNames[rating.profile]||"Orientador não identificado")+'</summary><div class="s4-daily-compare"><span>Original<small>'+E(bossNames[o?.profile]||"Sem perfil registrado")+'</small></span><strong>'+num(o?.rate)+'</strong><span>Visão atual<small>'+E(bossNames[c.profile])+'</small></span><strong>'+num(c.rate)+'</strong></div><p class="note">Registro original preservado'+(o?"":" · nota original não armazenada")+'.</p></details>';}

function bossOperation(){const op=ev.mentor.operation;return op&&validDate(op.end)&&today()<op.end&&ev.settings.strictness==="hard"?op:null;}
function bossRobot(profile){const color=bossColors[profile]||bossColors.firm;const eyes=profile==="hard"?'<path d="M9 11l5 2v3l-5-2zm10 2 5-2v3l-5 2z"/>':profile==="strict"?'<path d="M9 11l5 1v4H9zm10 1 5-1v5h-5z"/>':profile==="gentle"?'<path d="M9 15q2.5-6 5 0m5 0q2.5-6 5 0" fill="none" stroke="currentColor" stroke-width="2"/>':'<rect x="9" y="11" width="5" height="6" rx="2"/><rect x="19" y="11" width="5" height="6" rx="2"/>';return '<svg class="s4-boss-robot" style="color:'+color+'" viewBox="0 0 33 32" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="7" width="25" height="18" rx="7"/><path d="M16.5 7V3M1 13v6m31-6v6M12 28h9"/></g><g class="s4-boss-eyes" fill="currentColor">'+eyes+'</g><g fill="currentColor"><circle cx="16.5" cy="2.5" r="2"/><rect x="13" y="20" width="7" height="1.5" rx=".7"/></g></svg>';}
function bossIdentity(profile){return '<span class="s4-boss-identity">'+bossRobot(profile)+'<span>'+E(bossNames[profile]||"Orientador não identificado")+'</span></span>';}
function bossRecurring(){const days=new Set(bossHistory().filter(e=>e.kind==="change"&&(e.profile==="hard"||e.from==="hard")&&e.date>=add(today(),-28)).map(e=>e.date));return days.size>=4&&(!ev.mentor.lastChallenge||ev.mentor.lastChallenge<add(today(),-21));}
function setBoss(profile,{operation=false,effective=add(today(),1)}={}){
 if(!profileValid(profile))return false;
 const old=profileValid(ev.settings.strictness)?ev.settings.strictness:"firm";
 if(old===profile&&!operation)return false;
 if(!bossHistory().length)ev.mentor.profileEvents=[{kind:"baseline",profile:old,date:today(),effective:first(),at:now(),seq:0}];
 if(old!==profile&&backstageRoute==="mentor"){const returning=storyEncounter(profile);backstageSwitch={id:"switch-"+Date.now()+"-"+profile,lines:transitionBackstage(old,profile,returning)};}
 if(old!==profile){ev.mentor.profileEvents.push({kind:"change",from:old,profile,date:today(),effective,at:now(),seq:ev.mentor.profileEvents.length});ev.settings.strictness=profile;}
 if(operation){const prior=old==="hard"?bossHistory().filter(e=>e.kind==="change"&&e.profile==="hard").at(-1)?.from:old;ev.mentor.operation={start:add(today(),1),end:add(today(),8),previous:profileValid(prior)&&prior!=="hard"?prior:"strict"};ev.mentor.lastChallenge=today();}
 else if(old==="hard"&&profile!=="hard"&&ev.mentor.operation&&!ev.mentor.operation.ended){ev.mentor.operation={...ev.mentor.operation,ended:today(),end:today()};}
 C.save();C.render();window.OrbitaStage7?.inspect?.syncBossTrack?.();return true;
}
function finishBossOperation(){const op=ev.mentor.operation;if(!op||op.ended||!validDate(op.end)||today()<op.end||ev.settings.strictness!=="hard")return false;ev.mentor.operation={...op,ended:today()};setBoss(profileValid(op.previous)&&op.previous!=="hard"?op.previous:"strict",{effective:op.end});C.notify("Operação concluída. Mantenha o padrão conquistado.");return true;}
function hardActive(){return ev.settings.mentorEnabled!==false&&ev.settings.strictness==="hard";}
function bossAppearance(){const active=ev.settings.mentorEnabled!==false&&ev.settings.strictness==="hard";const ambient=active?(["normal","subtle","red"].includes(ev.settings.bossAmbient)?ev.settings.bossAmbient:"red"):"normal";if(document.body?.dataset){document.body.dataset.bossAmbient=ambient;document.body.dataset.bossProfile=ev.settings.mentorEnabled===false?"off":ev.settings.strictness||"firm";}if(!active||ev.settings.bossEffects===false){document.body?.classList?.remove?.("s4-boss-activation");clearTimeout(activationTimer);document.body?.querySelector?.(".s4-command-flare")?.remove();}}
function bossFlare(label="COMANDO ATIVADO"){if(ev.settings.bossEffects===false||C.state.settings?.motion===false||window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)return;const body=document.body;if(!body?.classList?.add)return;body.classList.remove?.("s4-boss-activation");body.querySelector?.(".s4-command-flare")?.remove();clearTimeout(activationTimer);if(document.createElement&&body.append){const node=document.createElement("div");node.className="s4-command-flare";node.setAttribute("aria-hidden","true");node.innerHTML=bossRobot("hard")+'<strong>'+E(label)+'</strong>';body.append(node);}void body.offsetWidth;body.classList.add("s4-boss-activation");activationTimer=setTimeout(()=>{body.classList.remove?.("s4-boss-activation");body.querySelector?.(".s4-command-flare")?.remove();},2400);}
function bossActivation(){bossAppearance();bossFlare();if(ev.settings.bossSound!==false)window.OrbitaStage7?.inspect?.bossCue?.();C.notify("Protocolo Implacável ativado.");}
function commandRewardRows(){return Object.values(ev.closed).filter(s=>s.reviewRating?.profile==="hard"&&s.reviewRating?.rate>=90&&!s.pause&&s.availability?.mode!=="rest"&&studyEvidence(s.studies||[]).known&&actualStudy(s)>0);}
function awardCommandReward(){const rows=commandRewardRows();const reward=ev.mentor.commandRewards||{};if(rows.length>=7&&!reward.honor){ev.mentor.commandRewards={...reward,honor:{at:now(),id:"honor"}};return "honor";}if(rows.length>=21&&!reward.command){ev.mentor.commandRewards={...reward,command:{at:now(),id:"command"}};return "command";}return null;}
function frameChoice(){const id=ev.settings.commandFrame;return ["honor","command"].includes(id)&&ev.mentor.commandRewards?.[id]?id:"";}
function frameOptions(){const rewards=ev.mentor.commandRewards||{},ids=["honor","command"].filter(id=>rewards[id]);if(!ids.length)return "";return '<details class="pref-details"><summary>Borda do perfil</summary><div class="pref-detail-body s4-mode-options">'+["",...ids].map(id=>'<button class="s4-mode-option" type="button" data-s4="commandFrame" data-frame="'+id+'" aria-pressed="'+(frameChoice()===id)+'"><strong>'+({honor:"Honra ao mérito",command:"Implacável"}[id]||"Padrão")+'</strong></button>').join("")+'</div></details>';}
function commandCandidate(date=today(),roll=stableHash(first()+":"+date+":command")%100){
 if(!hardActive()||date!==today()||isClosed(date))return null;
 const last=Object.keys(ev.mentor.commandEvents||{}).filter(validDate).sort().at(-1);
 if(last&&elapsedDays(last,date)<5)return null;
 const snapshot=capture(date),cap=studyCapacity(snapshot);if(cap===null||cap<=0||snapshot.pause)return null;
 const rows=closedRows(add(date,-28),add(date,-1)).filter(s=>!s.pause&&s.availability?.mode!=="rest");
 const recent=rows.slice(-7),grades=recent.map(s=>currentRating(s,true).rate).filter(Number.isFinite);
 if(grades.length<3)return null;
 const lastGrade=grades.at(-1),bad=grades.filter(n=>n<60).length,good=grades.filter(n=>n>=85).length;
 const done=snapshot.studies.filter(x=>x.status==="done"&&Number(x.actualMin)>0),planned=snapshot.studies.filter(x=>["pending","progress","done"].includes(x.status)).reduce((n,x)=>n+Math.max(Number(x.plannedMin)||0,Number(x.actualMin)||0),0);
 const recentLoad=loadAssessment(add(date,-1)),goal=C.activeGoal?.(),recentAvg=recent.filter(s=>actualStudy(s)>0).reduce((n,s)=>n+actualStudy(s),0)/Math.max(1,recent.filter(s=>actualStudy(s)>0).length);
 const extra=30;
 if(roll<4&&recent.length>=5&&done.length>=2&&planned+extra<=cap&&recentAvg>=planned&&["sustain","growth","forming"].includes(recentLoad.kind)&&good>=3)return {kind:"offensive",extra,planned};
 if(roll<13&&lastGrade>=80&&grades.slice(0,-1).some(n=>n<60))return {kind:"recovery"};
 if(roll<20&&good>=5)return {kind:"honors"};
 if(roll<29&&bad>=3&&goal)return {kind:"accountability"};
 if(roll<32&&recentLoad.kind==="overload")return {kind:"recover"};
 if(roll<37&&bad>=2)return {kind:"correction"};
 return null;
}
let commandCheckAt=0,commandPending=null;
function commandEventTick(){if(!hardActive()||document.hidden||Date.now()-commandCheckAt<60000||state.date!==today()||state.timing?.active||!["#inicio","#planejamento"].includes(location.hash)||document.querySelector?.("#modal-host .modal-layer")||window.OrbitaBootState!=="ready")return false;
 commandCheckAt=Date.now();const date=today(),event=commandCandidate(date);
 if(!event||ev.mentor.commandEvents?.[date])return false;
 const goal=C.activeGoal?.(),analysis=mentorAnalysis(),issues=analysis.items.filter(x=>x.tone==="warning").slice(0,3);
 const reward=awardCommandReward();ev.mentor.commandEvents||={};ev.mentor.commandEvents[date]={kind:event.kind,at:now()};C.save();commandPending=event;
 const title={offensive:"OPERAÇÃO OFENSIVA",recovery:"CONTRAOFENSIVA",honors:"HONRAS MILITARES",accountability:"PRESTAÇÃO DE CONTAS",recover:"ORDEM DE RECUPERAÇÃO",correction:"CONVOCAÇÃO EXTRAORDINÁRIA"}[event.kind];
 const knownDate=goal?.createdAt&&validDate(dateOnly(goal.createdAt))?dateOnly(goal.createdAt):null;const firstRecorded=goal?Object.values(ev.closed).filter(s=>s.goal?.id===goal.id).map(s=>s.date).filter(validDate).sort()[0]:null;
 const body=event.kind==="offensive"?"Você já entregou sessões hoje. Existe espaço para mais um bloco de estudo sem ultrapassar a disponibilidade registrada. Aceita planejar mais "+event.extra+" minutos?":event.kind==="recovery"?"A recuperação está registrada. Identifique o que funcionou e consolide essa estratégia.":event.kind==="honors"?"Resultados consistentes. Reconheço a execução. Preserve o padrão e a recuperação.":event.kind==="recover"?"A carga recente exige recuperação. Reorganize os próximos compromissos; a missão precisa continuar amanhã.":event.kind==="accountability"?"Você declarou um objetivo. O que seus registros mostram sobre a execução? Corrija os obstáculos concretos.":"As falhas recorrentes exigem mudança de estratégia. Escolha uma correção e execute.";
 const goalHtml=event.kind==="accountability"&&goal?'<div class="s4-event-fact"><small>Objetivo principal</small><strong>'+E(goal.title)+'</strong>'+(knownDate?'<small>Registrado em '+E(fmt(knownDate,false))+'</small>':firstRecorded?'<small>Primeiro registro histórico disponível: '+E(fmt(firstRecorded,false))+'</small>':"")+'</div>':"";
 const issueHtml=["accountability","correction","recover"].includes(event.kind)?issues.map(i=>'<div class="s4-event-fact"><strong>'+E(i.title)+'</strong><small>'+E(i.evidence)+'</small><p>'+E(i.action)+'</p></div>').join(""):"";
 bossFlare(title);if(ev.settings.bossInterventionSound!==false)window.OrbitaStage7?.inspect?.bossCue?.(true);
 C.openModal("Implacável",'<div class="section-stack s4-special-event">'+bossIdentity("hard")+'<h3>'+E(title)+'</h3><p>'+E(body)+'</p>'+goalHtml+issueHtml+(reward?'<p class="s4-event-reward">Honra concedida. Uma nova borda está disponível nas preferências da conta.</p>':"")+'</div>','<button class="btn ghost" data-action="closeModal">'+(event.kind==="offensive"?"Manter planejamento":"Entendido")+'</button>'+(event.kind==="offensive"?'<button class="btn primary s4-boss-command" data-s4="commandAccept">Planejar sessão extra</button>':""));
 return true;
}
function bossPicker(){
 const nowAt=Date.now();if(backstageRoute==="mentor"&&nowAt-backstagePickerAt>=1500){backstagePickerAt=nowAt;backstageVisit("picker",nowAt);}
 const m=backstageState(),special=backstageRoute==="mentor"&&nowAt-m.lastPickerEvent<15*60000?backstagePicker[m.pickerIndex]:null;
 C.openModal("Alterar Orientador",'<div class="s4-picker s4-picker-v85">'+Object.keys(bossNames).map(p=>'<article class="s4-picker-card" style="--boss-color:'+bossColors[p]+'"><button type="button" class="s4-picker-item" data-s4="bossChoose" data-profile="'+A(p)+'" aria-pressed="'+(p===mentorTone())+'">'+bossRobot(p)+'<strong>'+E(bossNames[p])+'</strong><small>'+E(bossIntro[p][0])+'</small>'+(p===mentorTone()?'<span class="tag">Atual</span>':"")+'</button><details class="s4-picker-intro"><summary>Conheça meu método</summary><p>'+E(bossIntro[p][1])+'</p></details></article>').join("")+'</div>'+(special?backstageChat(special,"picker-"+m.pickerIndex,{caption:"Entre orientadores"}):""));
}
function comparisonRows(rows){return rows.filter(s=>s&&s.confirmed).slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,31).map(s=>({date:s.date,original:s.reviewRating&&Object.hasOwn(s.reviewRating,"rate")?s.reviewRating.rate:null,profile:s.reviewRating?.profile||null,current:withProfile(mentorTone(),()=>reviewTone(s,true).rate)}));}
function comparisonPanel(rows){const r=comparisonRows(rows),num=n=>Number.isFinite(n)?n+"/100":"—";return '<div class="s4-note-compare"><p class="note">Visão de '+E(bossNames[mentorTone()])+'. Até 31 dias finalizados mais recentes do período. Reavaliação consultiva, sem alterar registros.</p>'+(r.length?'<div class="s4-compare-grid"><strong>Data / original</strong><strong>Original</strong><strong>Visão atual</strong>'+r.map(x=>'<span>'+E(fmt(x.date,false))+'<small>'+E(bossNames[x.profile]||"Sem perfil registrado")+'</small></span><span>'+num(x.original)+'</span><strong>'+num(x.current)+'</strong>').join("")+'</div>':'<p class="note">Nenhuma avaliação definitiva neste período.</p>')+'</div>';}
function admissionView(step=0,operation=false){
 admission={step,operation};
 const heading=step===0?"Tem certeza da sua decisão?":step===1?"Está preparado para ser cobrado?":"Termo de compromisso";
 if(step===0)backstageAdmissionChoice=!backstageState().hardSeen&&backstageRoute==="mentor"?backstageAdmission[Math.floor(Math.random()*backstageAdmission.length)]:null;
 const content=step===0?"Você está solicitando um comando de exigência máxima."+(backstageAdmissionChoice?backstageChat(backstageAdmissionChoice,"admission",{animate:true,caption:"Antes de decidir"}):""):step===1?"Compromissos exigem execução. Você está preparado para assumir essa responsabilidade?":'<label class="s4-boss-term"><input type="checkbox" id="s4-boss-term-one"> Assumo responsabilidade pelos compromissos que estabeleço.</label><label class="s4-boss-term"><input type="checkbox" id="s4-boss-term-two"> Aceito avaliações rigorosas, linguagem de comando e intervenções visuais e sonoras nas pausas.</label><label class="s4-boss-term"><input type="checkbox" id="s4-boss-term-three"> Respeitarei o descanso necessário; posso pausar, silenciar efeitos ou trocar de Orientador.</label>';
 C.openModal("Protocolo Implacável",'<div class="s4-boss-admission">'+bossIdentity("hard")+'<h3>'+heading+'</h3><div>'+content+'</div></div>','<button class="btn ghost" data-action="closeModal">Cancelar</button><button class="btn primary s4-boss-command" data-s4="'+(step===2?"bossAccept":"bossNext")+'">'+(step===2?"Firmar compromisso":"Confirmar")+'</button>');
}
function requestBoss(profile){
 if(!profileValid(profile)||profile===ev.settings.strictness)return;
 if(profile==="hard"){
  if(!ev.mentor.hardAdmitted||backstageRoute==="mentor"&&!backstageState().hardSeen||ev.mentor.lastHardExit&&ev.mentor.lastHardExit<add(today(),-30)){admissionView();return;}
  setBoss("hard");bossActivation();if(bossRecurring())showBossChallenge();return;
 }
 if(bossOperation()){C.openModal("Encerrar compromisso",'<p>Você decidiu interromper a operação. Confirme se deseja mudar de comando.</p>','<button class="btn ghost" data-action="closeModal">Continuar</button><button class="btn" data-s4="bossLeave" data-profile="'+A(profile)+'">Encerrar e trocar</button>');return;}
 if(ev.settings.strictness==="hard")ev.mentor.lastHardExit=today();
 setBoss(profile);
}
function showBossChallenge(){ev.mentor.lastChallenge=today();C.save();C.openModal("Protocolo Implacável",bossIdentity("hard")+'<p>Outra vez? Decida-se. Sete dias sob meu comando. Demonstre constância.</p>','<button class="btn ghost" data-action="closeModal">Agora não</button><button class="btn primary s4-boss-command" data-s4="bossChallenge">Assumir compromisso</button>');}
function recommendBoss(){
 const rows=Object.values(ev.closed).filter(s=>s.date<today()&&!s.pause&&s.availability?.mode!=="rest").sort((a,b)=>a.date.localeCompare(b.date));
 if(rows.length<5)return {profile:"firm",reason:"Construa uma base de constância antes de elevar a exigência."};
 const recent=rows.filter(s=>s.date>=add(today(),-7)),prior=rows.filter(s=>s.date<add(today(),-7)&&s.date>=add(today(),-35));
 const scores=list=>list.map(s=>withProfile("strict",()=>dailyModel(s,true).rate)).filter(v=>v!==null);
 const a=scores(recent),b=scores(prior);const mean=x=>x.reduce((s,n)=>s+n,0)/x.length;
 if(a.length<3)return null;
 const confirmed=recent.filter(s=>(s.activities||[]).some(x=>confirmedMiss(x))).length;
 if(b.length>=5&&mean(b)>=78&&mean(a)<65&&mean(b)-mean(a)>=18&&confirmed>=2)return {profile:"hard",reason:"Seu histórico mostra uma capacidade de execução superior ao ritmo recente. Considere uma semana de comando intensivo."};
 if(mean(a)<55)return {profile:"gentle",reason:"Reorganize os compromissos e reconstrua a constância antes de elevar a cobrança."};
 if(mean(a)>=78&&a.length>=4)return {profile:"strict",reason:"Sua constância permite uma cobrança mais exigente."};
 return {profile:"firm",reason:"Consolide a execução com uma cobrança equilibrada."};
}
function bossSuggestion(){if(mentorTone()==="hard"||ev.settings.bossSuggestions===false||ev.settings.mentorEnabled===false||bossOperation()||ev.mentor.suggestionDismissed>=add(today(),-14))return "";const changes=new Set(bossHistory().filter(e=>e.kind==="change"&&e.date>=add(today(),-21)).map(e=>e.date));const advisory=changes.size>=6?'<p class="note">Mudanças frequentes de comando dificultam a comparação das avaliações. Mantenha o perfil que melhor acompanha sua rotina.</p>':"";const s=recommendBoss();if(!s||s.profile===mentorTone())return advisory;return advisory+'<details class="pref-details s4-boss-suggestion"><summary>Perfil recomendado</summary><div class="pref-detail-body">'+bossIdentity(s.profile)+'<p>'+E(s.reason)+'</p><button class="btn small" data-s4="bossSuggested" data-profile="'+A(s.profile)+'">Conhecer</button> <button class="btn small ghost" data-s4="bossDismiss">Agora não</button></div></details>';}

const mentorTone=()=>ratingProfile||(profiles[ev.settings.strictness]?ev.settings.strictness:"firm");
const cfg=()=>profiles[mentorTone()];
const clamp01=n=>Math.min(1,Math.max(0,n));
const elapsedDays=(from,to)=>Math.max(0,Math.round((parse(to)-parse(from))/M_DAY));
const closedRows=(from,to)=>Object.keys(ev.closed).filter(d=>d>=from&&d<=to).sort().map(d=>ev.closed[d]);
const labelMinutes=n=>minutes(Math.round(n));
function actualStudy(snap){return Math.max(0,Number(snap.result?.actualStudyMin)||0);}
function studyCapacity(snap){
 if(!snap.availability||snap.availableMin==null||!Number.isFinite(Number(snap.availableMin)))return null;
 const available=Math.max(0,Number(snap.availableMin)),other=Math.max(0,Number(snap.plan?.otherMin)||0,Number(snap.result?.actualOtherMin)||0);
 if(snap.pause||snap.availability.mode==="rest")return 0;
 // Reserve space for transitions, meals and breaks; avoid recommending the entire free interval.
 return Math.max(0,available*.8-other);
}
function studyWindow(from,to){
 const rows=closedRows(from,to).filter(s=>studyCapacity(s)>0&&studyEvidence(s.studies).known);
 const sum=rows.reduce((a,s)=>a+actualStudy(s),0),cap=rows.reduce((a,s)=>a+studyCapacity(s),0);
 return {days:rows.length,sum,capacity:cap,average:rows.length?sum/rows.length:0,use:cap?sum/cap:0};
}
function loadAssessment(end){
 const recent=studyWindow(add(end,-13),end),prior=studyWindow(add(end,-27),add(end,-14));
 const full=closedRows(add(end,-29),end),known=full.filter(s=>studyCapacity(s)>0&&studyEvidence(s.studies).known);
 const overload=known.filter(s=>actualStudy(s)>studyCapacity(s)*1.15&&actualStudy(s)>=180).length;
 const age=elapsedDays(first(),end)+1;
 if(known.length<4||recent.days<3)return {kind:"unknown",rate:null,recent,prior,age,overload};
 if(overload>=3&&overload/known.length>=.35)return {kind:"overload",rate:clamp01(1-.25*cfg().penalty),recent,prior,age,overload};
 if(prior.days<4||recent.days<4)return {kind:recent.use>=.85?"sustain":"forming",rate:null,recent,prior,age,overload};
 const change=prior.average>0?(recent.average-prior.average)/prior.average:recent.average>0?1:0;
 const capacityChange=prior.capacity/prior.days>0?(recent.capacity/recent.days)/(prior.capacity/prior.days):1;
 const out={recent,prior,age,overload,change};
 // Growth is not a fault. Flag only a substantial sustained increase close to the available capacity.
 if(change>=.5&&recent.average-prior.average>=120&&recent.use>=.75)return {...out,kind:"rapid",rate:1};
 if(recent.use>=.85&&change>=-.15)return {...out,kind:"sustain",rate:1};
 if(change<-.25&&capacityChange>=.85&&prior.average>=30)return {...out,kind:"drop",rate:clamp01(1-Math.min(.65,Math.abs(change)*cfg().penalty))};
 if(change>=.08&&recent.average-prior.average>=10)return {...out,kind:"growth",rate:1};
 if(age>=cfg().stagnation&&prior.average>=30&&Math.abs(change)<.08&&recent.use<.65&&capacityChange>=.85&&recent.capacity/recent.days-recent.average>=60)return {...out,kind:"stagnation",rate:clamp01(1-.35*cfg().penalty)};
 return {...out,kind:"stable",rate:.95};
}
function taskHistory(end,live=false,snapshot=null){
 const map=new Map(),done=new Map(),missed=new Map();
 const recurring=a=>typeof a.recurrence==="string"?a.recurrence!=="none":!!a.recurrence?.kind&&a.recurrence.kind!=="none";
 function ingest(snap){
  const tasks=snap.taskContext|| (snap.activities||[]).filter(a=>a.type==="task");
  const observed=new Set();
  for(const a of tasks){
   if(a.type!=="task")continue;
   const key=recurring(a)?a.id+"@"+snap.date:a.id;
   observed.add(key);
   map.set(key,{...a,date:recurring(a)?snap.date:a.sourceDate||a.date||snap.date,occurrence:snap.date,key});
   const activity=(snap.activities||[]).find(q=>q.type==="task"&&q.id===a.id);
   const status=activity?.status||a.status;
   if(status==="done"&&!done.has(key))done.set(key,snap.date);
   if(confirmedMiss({status})&&(activity||recurring(a)||a.sourceDate===snap.date||a.dueDate===snap.date))missed.set(key,snap.date);
  }
  // A complete backlog snapshot is authoritative for outstanding nonrecurring tasks.
  if(Array.isArray(snap.taskContext))for(const [key,row] of map)if(!recurring(row)&&!done.has(key)&&!observed.has(key))map.delete(key);
 }
 for(const snap of closedRows(first(),end))if(!snapshot||snap.date!==snapshot.date)ingest(snap);
 if(snapshot)ingest(snapshot);
 if(live&&end===today()&&!snapshot){
  for(const x of p.entries||[]){
   if(x.type!=="task"||x.date>end||recurring(x))continue;
   if(x.archivedAt&&x.archivedAt<=end){map.delete(x.id);done.delete(x.id);continue;}
   map.set(x.id,{...x,key:x.id,occurrence:end});
  }
  for(const [key,r] of Object.entries(p.records||{})){
   const at=key.lastIndexOf("@"),id=key.slice(0,at),d=key.slice(at+1);
   if(r.status==="done"&&d<=end){if(map.has(key)&&!done.has(key))done.set(key,d);if(map.has(id)&&(!done.has(id)||done.get(id)>d))done.set(id,d);}
   if(confirmedMiss(r)&&d<=end){if(map.has(key)&&(!missed.has(key)||missed.get(key)<d))missed.set(key,d);if(map.has(id)&&(!missed.has(id)||missed.get(id)<d))missed.set(id,d);}
  }
  for(const x of S2.allOn(end)||[]){
   if(x.type!=="task"||!recurring(x))continue;
   const key=x.id+"@"+end;map.set(key,{...x,key,date:end,occurrence:end});if(x.status==="done")done.set(key,end);if(confirmedMiss(x))missed.set(key,end);
  }
 }
 for(const x of Object.values(p.erasedEntries||{})){if(x.type!=="task"||x.date>end||x.removedDate>end)continue;const complete=Object.keys(x.records||{}).filter(d=>d<=end&&x.records[d]?.status==="done").sort()[0]||"";map.set(x.id,{id:x.id,key:x.id,type:"task",title:"Atividade removida",date:x.date,priority:x.priority,dueDate:x.dueDate,occurrence:x.removedDate,retiredAt:x.removedDate});if(complete)done.set(x.id,complete);}
 return [...map.values()].map(x=>({...x,completed:done.get(x.key)||"",missDate:missed.get(x.key)||""}));
}
function assessTasks(rows,from,end,final=true){
 const issues=[],alerts=[],eligible=[];
 for(const x of rows){
  if(x.retiredAt&&x.retiredAt<from)continue;
  if(x.completed&&x.completed<from)continue;
  const effectiveEnd=x.retiredAt&&x.retiredAt<end?x.retiredAt:end;
  if(x.key?.includes("@")&&x.occurrence<from)continue;
  const age=elapsedDays(x.date,effectiveEnd),due=x.dueDate||"",priority=x.priority||"medium",tolerance=cfg()[priority],deadline=due&&due<=effectiveEnd;
  const late=!!due&&(x.completed?x.completed>due:effectiveEnd>due),dueNow=!!due&&due===effectiveEnd&&!x.completed;
  const overdueAge=late?elapsedDays(due,x.completed||effectiveEnd):0;
  const ageBreach=(!due||priority==="high"&&elapsedDays(effectiveEnd,due)<=2)&&Number.isFinite(tolerance)&&age>=tolerance&&!x.completed;
  const near=due&&due>effectiveEnd&&elapsedDays(effectiveEnd,due)<=2&&priority==="high"&&!x.completed;
  const factor=priority==="high"?1:priority==="medium"?.78:.55;
  const explicitMiss=!!x.missDate&&x.missDate>=from&&x.missDate<=effectiveEnd&&(!x.completed||x.completed>x.missDate);
  const breach=late||dueNow&&(final||confirmedMiss(x)||explicitMiss)||ageBreach||explicitMiss;
  if(breach){
   const severity=clamp01((late?Math.min(1,.68+overdueAge*.065):dueNow?.55:explicitMiss?.5:Math.min(.95,.32+(age-tolerance)*.09))*factor);
   eligible.push({loss:severity,weight:priority==="high"?3:priority==="medium"?2:1});
   issues.push({x,age,late,dueNow,ageBreach,explicitMiss,severity,overdueAge});
  }else if(x.completed&&(deadline||priority==="high"||priority==="medium"))eligible.push({loss:0,weight:priority==="high"?3:priority==="medium"?2:1});
  else if(dueNow)alerts.push({x,age});
  if(near||!due&&!x.completed&&Number.isFinite(cfg()[priority])&&age>=cfg()[priority]&&!ageBreach)alerts.push({x,age});
 }
 issues.sort((a,b)=>b.severity-a.severity||b.age-a.age);
 const worst=issues[0]?.severity||0,denom=eligible.reduce((a,b)=>a+b.weight,0);
 const average=denom?eligible.reduce((a,b)=>a+b.loss*b.weight,0)/denom:0;
 const rate=denom?clamp01(1-Math.max(average,worst*.75)):null;
 return {rate,weight:7+Math.min(23,worst*23+Math.max(0,issues.length-1)*2),issues,alerts,rows};
}
function taskAssessment(from,end,live=false){return assessTasks(taskHistory(end,live),from,end,!live||end<today());}
function taskIssueText(i){
 const x=i.x,title="«"+(x.title||"Tarefa")+"»";
 if(i.late)return x.completed?title+" foi concluída "+i.overdueAge+" dia(s) após o prazo.":title+" está com o prazo vencido há "+i.overdueAge+" dia(s).";
 if(i.dueNow)return title+" vence hoje e ainda não foi concluída.";
 if(i.explicitMiss)return title+" foi registrada como não realizada. Reserve tempo para resolvê-la.";
 return title+" está pendente há "+i.age+" dias"+(x.priority==="high"?", com prioridade alta":"")+". Reserve tempo para resolvê-la.";
}
function habitAssessment(rows){
 const grouped=new Map();
 for(const snap of rows)for(const a of snap.activities||[]){
  if(a.type!=="habit")continue;
  const key=a.id||a.title,old=grouped.get(key)||{title:a.title,done:0,miss:0,unknown:0,total:0};
  old.total++;if(a.status==="done")old.done++;else if(a.status==="notdone"||a.status==="moved")old.miss++;else old.unknown++;
  grouped.set(key,old);
 }
 const groups=[...grouped.values()],total=groups.reduce((n,g)=>n+g.total,0),done=groups.reduce((n,g)=>n+g.done,0),miss=groups.reduce((n,g)=>n+g.miss,0),unknown=total-done-miss;
 // Count actual misses strongly. Pending is a record gap, not a proven failure.
 const rate=total&&done+miss?clamp01((done+Math.min(cfg().grace*total,miss))/(done+miss)):null;
 return {groups,total,done,miss,unknown,rate};
}
function executionAssessment(rows,previewDate=null){
 const h=habitAssessment(rows),f={total:0,done:0,miss:0,unknown:0},st={total:0,done:0,miss:0,unknown:0,planned:0,actual:0,known:0,missing:0,partial:0};
 for(const snap of rows){
  for(const a of snap.activities||[])if(a.type==="focus"){f.total++;if(a.status==="done")f.done++;else if(["notdone","moved"].includes(a.status))f.miss++;else f.unknown++;}
  for(const a of snap.studies||[]){
   st.total++;if(a.status==="done")st.done++;else if(a.status==="notdone")st.miss++;else if(a.status==="progress"&&a.actualMin!=null)st.partial++;else st.unknown++;
   if(a.actualMin!=null||a.status==="notdone"){st.actual+=Math.max(0,Number(a.actualMin)||0);st.planned+=Math.max(0,Number(a.plannedMin)||0);st.known++;}
   else if(["done","progress"].includes(a.status))st.missing++;
  }
 }
 const scoredFocus=rows.flatMap(snap=>{const ss=snap.studies||[];return (snap.activities||[]).filter(x=>x.type==="focus"&&(x.status!=="done"||!ss.some(q=>q.focusId===x.id&&q.status===x.status&&q.actualMin!=null)));});
 const focusRate=scoredFocus.length?scoredFocus.filter(x=>x.status==="done").length/scoredFocus.length:null;
 const contextualHabits=habitContext(rows);
 let weighted=0,studyWeight=0,goalLinked=false;
 for(const snap of rows){
  const final=previewDate instanceof Set?!previewDate.has(snap.date):snap.date!==previewDate,linked=actualGoalLinked(snap),trend=studyTrend(snap,undefined,final),credit=studyCredit(snap,trend,final);
  if(linked)goalLinked=true;
  const w=linked?1.35:1;
  if(credit!==null){weighted+=w*credit;studyWeight+=w;}
 }
 const studyRate=studyWeight?weighted/studyWeight:null;
 return {h,f,st,focusRate,studyRate,contextualHabits,goalLinked};
}
function mentorWeek(date,cutoff=null,preview=false,reinterpret=evaluationMode()==="current"){
 const from=periodStart("week",date),to=periodEnd("week",date),natural=to<today()?to:today(),end=cutoff&&cutoff<natural?cutoff:natural,rows=closedRows(from,end),closedDays=rows.length;
 let live=false;
 if(preview&&!cutoff&&end===today()&&from<=end&&!isClosed(end)&&hasCommitment(end)){
  const snap=capture(end);
  snap.activities=snap.activities.filter(a=>["done","notdone","moved"].includes(a.status));
  snap.studies=snap.studies.filter(a=>["done","progress"].includes(a.status)&&(a.actualMin!=null||a.status==="done"));
  snap.result.actualStudyMin=studyEvidence(snap.studies).actual;
  if(snap.activities.length||snap.studies.length){rows.push(snap);live=true;}
 }
 const last=rows.at(-1)?.date||end;
 const x=executionAssessment(rows,live?end:null),load=loadAssessment(last),tasks=taskAssessment(from,last,live);
 const {weight,rate}=weightedScore([[x.goalLinked?50:43,x.studyRate],[28,x.focusRate],[x.contextualHabits.weight,x.contextualHabits.rate],[8,load.rate],[tasks.weight,tasks.rate]]);
 const provisional=live||rows.length<5||x.h.unknown>0||x.f.unknown>0||x.st.missing>0||weight<70||load.rate===null||end<to;
 let score=rows.length&&weight?rate:null;
 if(score!==null&&provisional&&score>=96)score=95;
 if(score!==null&&score===100&&(x.h.miss||x.f.miss||tasks.issues.length))score=99;
 const saved=!reinterpret&&!cutoff&&to<today()?ev.weekRatings?.[from]:null;if(saved&&typeof saved.score==="number")score=saved.score;else if(!reinterpret&&!ratingProfile){const historical=rows.filter(s=>!!s.confirmed).map(s=>originalRating(s,true).rate).filter(Number.isFinite);if(historical.length)score=Math.round(historical.reduce((a,b)=>a+b,0)/historical.length);}
 return {from,to,through:last,days:closedDays,live,score,profile:saved?saved.profile||null:!reinterpret&&!ratingProfile?null:mentorTone(),rate:score,provisional:saved?saved.provisional:provisional,focus:x.f.total,doneFocus:x.f.done,study:x.st.total,studiesDone:x.st.done,studyMin:rows.reduce((n,s)=>n+actualStudy(s),0),plannedStudyMin:rows.reduce((n,s)=>n+(Number(s.plan?.studyMin)||0),0),tasks:tasks.rows.length,tasksDone:tasks.rows.filter(t=>t.completed).length,habits:x.h.total,habitsDone:x.h.done,habitsMiss:x.h.miss,execution:x,load,tasksAssessment:tasks};
}
const messages={
 habits:["Vamos ajustar essa rotina para que ela caiba no seu dia.","Você precisa dar às suas rotinas a mesma atenção que dá aos outros compromissos.","Você quer resultados consistentes com hábitos inconsistentes?","Planejamento sem execução é decoração. Sustente as rotinas que você assumiu."],
 focus:["Reveja o que dificultou a execução dos seus focos.","Você assumiu esses compromissos. Reorganize a agenda para cumpri-los.","Ninguém escolheu esse compromisso por você. Foi você quem decidiu que era importante.","Antes de assumir novas prioridades, entregue as que você mesmo declarou indispensáveis."],
 tasks:["Revise as tarefas que ainda precisam de atenção.","Resolva as pendências importantes ou revise sua prioridade.","Suas prioridades precisam refletir suas ações.","Se tudo é prioridade alta, você não está priorizando absolutamente nada."],
 stagnation:["Você tem uma base estável. Experimente um pequeno avanço, se fizer sentido.","Há espaço para evoluir gradualmente. Escolha um próximo passo viável.","Você está evoluindo ou apenas repetindo a mesma semana?","Já construiu uma base. Agora prove que consegue avançar sem perder a constância."],
 overload:["Seu esforço é importante. Reserve espaço para recuperação.","Reorganize a carga; seu ritmo precisa caber na sua disponibilidade.","Não confunda intensidade com disciplina. Quero um ritmo que consiga sustentar.","Não tente levantar um peso que não consegue sustentar. Constância antes de intensidade."],
 rapid:["Consolide o novo ritmo antes de aumentar novamente.","A carga cresceu rápido. Dê tempo para adaptar sua rotina.","Não tente construir em uma semana aquilo que exige meses de disciplina.","Não quero uma semana extraordinária seguida de abandono. Consolide o que conquistou."],
 drop:["Veja o que mudou e escolha um ritmo possível para retomar.","A carga diminuiu. Reavalie os obstáculos antes de planejar a recuperação.","Você já demonstrou um ritmo maior. O que mudou?","Não deixe uma queda de ritmo virar padrão. Ajuste a estratégia e retome com cautela."],
 growth:["Seu esforço está produzindo progresso.","A evolução registrada merece reconhecimento. Mantenha a estratégia.","Resultados concretos. Agora consolide essa conquista.","Finalmente, progresso comprovado. Sustente o que conquistou."],
 sustain:["Você está mantendo uma carga elevada. Cuide do descanso.","O ritmo já ocupa boa parte do tempo disponível; mantenha a constância.","Não preciso de mais horas. Preciso que você mantenha a qualidade e o descanso.","Não confunda mais horas com mais mérito. Sustente o ritmo, não se sobrecarregue."],
 study:["Observe o que dificultou as sessões planejadas.","Revise a duração e a distribuição das sessões.","Você precisa transformar sessões planejadas em estudo efetivo.","O plano não estuda por você. Cumpra o que é viável e ajuste o que não é."],
 missing:["Registre a duração quando souber.","Sem os tempos reais, não consigo avaliar a carga com precisão.","Não me dê uma conclusão sem os dados que consegue registrar.","Quero registros confiáveis, não uma lista de conclusões sem contexto."]
};
const mentorQuotes=[
 {id:"sun-tzu",group:"steady",quote:"O exército vitorioso vence primeiro e só então procura a batalha.",author:"Sun Tzu · A arte da guerra, IV",url:"https://en.wikisource.org/wiki/The_Art_of_War_(Giles)/Tactical_dispositions",translation:true},
 {id:"sun-tzu-plan",group:"forming",quote:"Por método e disciplina entende-se a organização do exército em suas subdivisões adequadas.",author:"Sun Tzu · A arte da guerra, I",url:"https://classics.mit.edu/Tzu/artwar.html",translation:true},
 {
  "id": "aristotle",
  "group": "growth",
  "quote": "As raízes da educação são amargas, mas o fruto é doce.",
  "author": "Aristóteles, segundo Diógenes Laércio · Vidas, V.18",
  "url": "https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Diogenes_Laertius/Lives_of_the_Eminent_Philosophers/5/Aristotle%2A.html",
  "translation": true
 },
 {
  "id": "bacon",
  "group": "growth",
  "quote": "Os estudos servem ao deleite, ao ornamento e à capacidade.",
  "author": "Francis Bacon · Dos estudos",
  "url": "https://www.gutenberg.org/cache/epub/575/pg575-images.html",
  "translation": true
 },
 {
  "id": "gal",
  "group": "growth",
  "quote": "Não nos cansemos de fazer o bem, pois a seu tempo colheremos, se não desfalecermos.",
  "author": "Gálatas 6:9 · Paulo",
  "url": "https://www.biblegateway.com/passage/?search=Galatians+6%3A9&version=KJV",
  "translation": true
 },
 {
  "id": "prov",
  "group": "sustain",
  "quote": "Os planos do diligente conduzem à abundância; a pressa, à falta.",
  "author": "Provérbios 21:5",
  "url": "https://www.biblegateway.com/passage/?search=Proverbs+21%3A5&version=KJV",
  "translation": true
 },
 {
  "id": "cor",
  "group": "steady",
  "quote": "Que tudo seja feito com decência e ordem.",
  "author": "1 Coríntios 14:40 · Paulo",
  "url": "https://www.biblegateway.com/passage/?search=1Corinthians+14%3A40&version=KJV",
  "translation": true
 },
 {
  "id": "aurelius-return",
  "group": "recover",
  "quote": "Não desanime se não conseguir agir sempre segundo bons princípios; quando falhar, retorne.",
  "author": "Marco Aurélio · Meditações 5.9",
  "url": "https://www.whatwouldstoicsdo.com/passage/meditations/5.9",
  "translation": true
 },
 {
  "id": "epictetus",
  "group": "challenge",
  "quote": "Até quando adiarás exigir de ti os melhores aperfeiçoamentos?",
  "author": "Epicteto · Manual 51",
  "url": "https://www.gutenberg.org/cache/epub/45109/pg45109-images.html",
  "translation": true
 },
 {
  "id": "franklin",
  "group": "challenge",
  "quote": "Amas a vida? Então não desperdices o tempo, pois é dele que a vida é feita.",
  "author": "Benjamin Franklin · O caminho da riqueza",
  "url": "https://www.gutenberg.org/cache/epub/43855/pg43855-images.html",
  "translation": true
 },
 {
  "id": "bacon2",
  "group": "steady",
  "quote": "Os estudos aperfeiçoam a natureza, e são aperfeiçoados pela experiência.",
  "author": "Francis Bacon · Dos estudos",
  "url": "https://www.gutenberg.org/cache/epub/575/pg575-images.html",
  "translation": true
 },
 {
  "id": "epictetus29",
  "group": "forming",
  "quote": "Em toda ação, considera o que a precede e o que a segue; só então a empreende.",
  "author": "Epicteto · Manual 29",
  "url": "https://classics.mit.edu/Epictetus/epicench.html",
  "translation": true
 },
 {
  "id": "franklin-time",
  "group": "challenge",
  "quote": "O tempo perdido nunca é encontrado novamente.",
  "author": "Benjamin Franklin · O caminho da riqueza",
  "url": "https://www.gutenberg.org/files/43855/43855-h/43855-h.htm",
  "translation": true
 },
 {
  "id": "franklin-diligence",
  "group": "growth",
  "quote": "A diligência é a mãe da boa sorte.",
  "author": "Benjamin Franklin · O caminho da riqueza",
  "url": "https://www.gutenberg.org/files/43855/43855-h/43855-h.htm",
  "translation": true
 },
 {
  "id": "epictetus51b",
  "group": "challenge",
  "quote": "Que outro mestre esperas para adiar a tua própria reforma?",
  "author": "Epicteto · Manual 51",
  "url": "https://www.gutenberg.org/files/45109/45109-h/45109-h.htm",
  "translation": true
 },
 {
  "id": "marcus-5-1",
  "group": "challenge",
  "quote": "Levanto-me para o trabalho de um ser humano.",
  "author": "Marco Aurélio · Meditações 5.1",
  "url": "https://en.wikisource.org/wiki/The_Meditations_of_the_Emperor_Marcus_Antoninus/Book_5",
  "translation": true
 },
 {
  "id": "seneca-13",
  "group": "recover",
  "quote": "Sofremos mais frequentemente na imaginação do que na realidade.",
  "author": "Sêneca · Cartas a Lucílio 13.4",
  "url": "https://daily-stoicism.captaindev.app/en/seneca/letters/13/",
  "translation": true
 },
 {
  "id": "col",
  "group": "growth",
  "quote": "Tudo o que fizerdes, fazei-o de coração.",
  "author": "Colossenses 3:23",
  "url": "https://www.biblegateway.com/passage/?search=Colossians%203%3A23&version=KJV",
  "translation": true
 },
 {
  "id": "james",
  "group": "growth",
  "quote": "Que a perseverança tenha a sua obra completa.",
  "author": "Tiago 1:4",
  "url": "https://www.biblegateway.com/passage/?search=James%201%3A4&version=KJV",
  "translation": true
 },
 {
  "id": "phil",
  "group": "growth",
  "quote": "Prossigo para o alvo.",
  "author": "Filipenses 3:14",
  "url": "https://www.biblegateway.com/passage/?search=Philippians%203%3A14&version=KJV",
  "translation": true
 },
 {
  "id": "rom",
  "group": "growth",
  "quote": "A tribulação produz perseverança.",
  "author": "Romanos 5:3",
  "url": "https://www.biblegateway.com/passage/?search=Romans%205%3A3&version=KJV",
  "translation": true
 },
 {
  "id": "prov16",
  "group": "forming",
  "quote": "Confia ao Senhor as tuas obras, e teus planos serão estabelecidos.",
  "author": "Provérbios 16:3",
  "url": "https://www.biblegateway.com/passage/?search=Proverbs%2016%3A3&version=KJV",
  "translation": true
 },
 {
  "id": "eccl",
  "group": "steady",
  "quote": "Tudo o que tua mão encontrar para fazer, faze-o com a tua força.",
  "author": "Eclesiastes 9:10",
  "url": "https://www.biblegateway.com/passage/?search=Ecclesiastes%209%3A10&version=KJV",
  "translation": true
 },
 {
  "id": "prov24",
  "group": "recover",
  "quote": "O justo cai sete vezes e se levanta.",
  "author": "Provérbios 24:16",
  "url": "https://www.biblegateway.com/passage/?search=Proverbs%2024%3A16&version=KJV",
  "translation": true
 },
 {
  "id": "mark",
  "group": "sustain",
  "quote": "Vinde à parte, a um lugar deserto, e repousai um pouco.",
  "author": "Marcos 6:31",
  "url": "https://www.biblegateway.com/passage/?search=Mark%206%3A31&version=KJV",
  "translation": true
 },
 {
  "id": "eccl3",
  "group": "sustain",
  "quote": "Para tudo há uma estação, e um tempo para todo propósito debaixo do céu.",
  "author": "Eclesiastes 3:1",
  "url": "https://www.biblegateway.com/passage/?search=Ecclesiastes%203%3A1&version=KJV",
  "translation": true
 },
 {
  "id": "prov13",
  "group": "challenge",
  "quote": "A alma dos diligentes será satisfeita.",
  "author": "Provérbios 13:4",
  "url": "https://www.biblegateway.com/passage/?search=Proverbs%2013%3A4&version=KJV",
  "translation": true
 },
 {
  "id": "rom12",
  "group": "steady",
  "quote": "Sede fervorosos de espírito, servindo ao Senhor.",
  "author": "Romanos 12:11",
  "url": "https://www.biblegateway.com/passage/?search=Romans%2012%3A11&version=KJV",
  "translation": true
 },
 {
  "id": "heb12",
  "group": "recover",
  "quote": "Fortalecei as mãos cansadas e os joelhos enfraquecidos.",
  "author": "Hebreus 12:12",
  "url": "https://www.biblegateway.com/passage/?search=Hebrews%2012%3A12&version=KJV",
  "translation": true
 }
];
const expandedMentorQuotes=[{"id":"orb-excellent-0","group":"excellent","quote":"A excelência de hoje é uma evidência, não uma obrigação de superar amanhã.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-excellent-1","group":"excellent","quote":"O resultado foi conquistado; preserve a estratégia que o produziu.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-excellent-2","group":"excellent","quote":"Uma vitória não encerra a preparação. Consolida o padrão.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-excellent-3","group":"excellent","quote":"Você entregou o que prometeu. Reconheça o mérito.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-excellent-4","group":"excellent","quote":"A execução falou mais alto do que as intenções.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-excellent-5","group":"excellent","quote":"Missão cumprida. O mérito está nos fatos.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-excellent-6","group":"excellent","quote":"Seu esforço encontrou direção e resultado.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-excellent-7","group":"excellent","quote":"A disciplina deixou de ser uma promessa.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-excellent-8","group":"excellent","quote":"O objetivo está mais próximo porque você agiu.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-excellent-9","group":"excellent","quote":"Guarde a estratégia, não apenas a satisfação da vitória.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-excellent-10","group":"excellent","quote":"Honre o avanço com constância, não com sobrecarga.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-excellent-11","group":"excellent","quote":"Resultados concretos dispensam discursos.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-growth-0","group":"growth","quote":"O progresso começa quando o erro se transforma em informação.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-growth-1","group":"growth","quote":"Uma decisão melhor repetida muda a trajetória.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-growth-2","group":"growth","quote":"Evolução é transformar a correção em hábito.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-growth-3","group":"growth","quote":"Você não precisa repetir ontem; precisa aprender com ele.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-growth-4","group":"growth","quote":"A recuperação merece reconhecimento tanto quanto a vitória.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-growth-5","group":"growth","quote":"A mudança de estratégia começa a produzir efeitos.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-growth-6","group":"growth","quote":"O esforço com direção vence o movimento sem propósito.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-growth-7","group":"growth","quote":"Consolidar um avanço é tão importante quanto conquistá-lo.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-growth-8","group":"growth","quote":"Você encontrou uma forma melhor de executar. Preserve-a.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-growth-9","group":"growth","quote":"O conhecimento ganha valor quando se torna capacidade.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-growth-10","group":"growth","quote":"Uma contraofensiva começa pelo próximo compromisso cumprido.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-growth-11","group":"growth","quote":"O avanço registrado é prova de ação, não de sorte.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-steady-0","group":"steady","quote":"A disciplina é mais útil quando deixa de depender da motivação.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-steady-1","group":"steady","quote":"O conhecimento não se mede apenas pelo tempo diante do livro.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-steady-2","group":"steady","quote":"A constância transforma o extraordinário em possível.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-steady-3","group":"steady","quote":"O trabalho silencioso também constrói resultados.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-steady-4","group":"steady","quote":"O caminho se percorre com decisões, não com intenções.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-steady-5","group":"steady","quote":"A preparação de hoje sustenta as escolhas de amanhã.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-steady-6","group":"steady","quote":"A organização tem valor quando facilita a execução.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-steady-7","group":"steady","quote":"Não confunda velocidade com direção.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-steady-8","group":"steady","quote":"Preserve o que funciona e corrija o que não funciona.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-steady-9","group":"steady","quote":"A prova não medirá suas promessas, mas seu preparo.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-steady-10","group":"steady","quote":"A missão continua mesmo depois de um bom dia.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-steady-11","group":"steady","quote":"O compromisso cumprido é a unidade da confiança.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-middle-0","group":"middle","quote":"Um plano razoável executado vale mais que um plano perfeito adiado.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-middle-1","group":"middle","quote":"Identifique uma falha e corrija sua causa, não apenas seu sintoma.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-middle-2","group":"middle","quote":"O tempo que resta ainda pode receber uma direção melhor.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-middle-3","group":"middle","quote":"A ambição precisa de um método que sobreviva aos dias comuns.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-middle-4","group":"middle","quote":"Estudar não é somente consumir informações: é aprender a utilizá-las.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-middle-5","group":"middle","quote":"Uma lacuna compreendida é uma oportunidade de aperfeiçoamento.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-middle-6","group":"middle","quote":"Ajustar prioridades não é abandonar o objetivo.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-middle-7","group":"middle","quote":"O resultado parcial indica o próximo ponto de trabalho.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-middle-8","group":"middle","quote":"Você conhece o caminho; agora revise a maneira de percorrê-lo.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-middle-9","group":"middle","quote":"Se a estratégia não funciona, altere a estratégia.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-middle-10","group":"middle","quote":"O progresso exige atenção às pequenas falhas recorrentes.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-middle-11","group":"middle","quote":"Corrija a rota antes que a distância se acumule.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-recover-0","group":"recover","quote":"Uma falha não obriga a repetir a mesma decisão amanhã.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-recover-1","group":"recover","quote":"Começar novamente é uma decisão concreta, não um discurso.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-recover-2","group":"recover","quote":"Reconstrua o ritmo a partir do próximo passo viável.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-recover-3","group":"recover","quote":"O erro reconhecido pode tornar-se uma vantagem.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-recover-4","group":"recover","quote":"A dificuldade não define o limite de sua capacidade.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-recover-5","group":"recover","quote":"Não deixe um dia ruim determinar a semana inteira.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-recover-6","group":"recover","quote":"Uma estratégia corrigida vale mais que uma desculpa aperfeiçoada.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-recover-7","group":"recover","quote":"O arrependimento não recupera o tempo; uma decisão melhor pode aproveitar o restante.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-recover-8","group":"recover","quote":"Retome pelo compromisso que pode cumprir agora.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-recover-9","group":"recover","quote":"Seu resultado pede revisão, não abandono.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-recover-10","group":"recover","quote":"Aprender a reagir também é parte da preparação.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-recover-11","group":"recover","quote":"Reorganize os recursos e volte à missão.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-0","group":"challenge","quote":"A prova não perguntará quantas vezes você pensou em estudar.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-1","group":"challenge","quote":"Seu planejamento impressiona. Agora quero ver a execução.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-2","group":"challenge","quote":"O tempo não negocia com a procrastinação.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-3","group":"challenge","quote":"A distância entre promessa e execução exige correção.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-4","group":"challenge","quote":"Seu objetivo exige preparo, não apenas desejo.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-5","group":"challenge","quote":"Ninguém poderá fazer a prova por você.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-6","group":"challenge","quote":"Você declarou uma prioridade. Suas ações confirmam isso?","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-7","group":"challenge","quote":"O conforto de adiar não elimina a responsabilidade de fazer.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-8","group":"challenge","quote":"Sua ambição é grande. Sua execução está à altura?","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-9","group":"challenge","quote":"Não espere que uma estratégia ineficaz produza um resultado diferente.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-10","group":"challenge","quote":"Se a missão é importante, reserve espaço real para executá-la.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-11","group":"challenge","quote":"O compromisso não desaparece porque a motivação oscilou.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-12","group":"challenge","quote":"O resultado insuficiente é uma ordem para revisar a estratégia.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-13","group":"challenge","quote":"Chega de repetir o plano. Identifique o obstáculo e execute o próximo passo.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-14","group":"challenge","quote":"O objetivo permanece. Corrija a execução.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-challenge-15","group":"challenge","quote":"Você quer conquistar a posição? Prepare-se para ocupá-la.","author":"Orientador · Órbita","intensity":2,"original":true},{"id":"orb-sustain-0","group":"sustain","quote":"O descanso faz parte de uma estratégia que precisa durar.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-sustain-1","group":"sustain","quote":"Preservar a capacidade de aprender é uma forma de disciplina.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-sustain-2","group":"sustain","quote":"O ritmo sustentável vale mais que a intensidade passageira.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-sustain-3","group":"sustain","quote":"Recuperação também é preparação.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-sustain-4","group":"sustain","quote":"Não confunda exaustão com qualidade de estudo.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-sustain-5","group":"sustain","quote":"A força está também em saber quando parar.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-sustain-6","group":"sustain","quote":"Mantenha a capacidade de executar amanhã.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-sustain-7","group":"sustain","quote":"Uma pausa bem utilizada protege a próxima sessão.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-sustain-8","group":"sustain","quote":"A missão exige continuidade, não desgaste desnecessário.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-sustain-9","group":"sustain","quote":"Reorganize a carga antes de exigir mais.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-sustain-10","group":"sustain","quote":"A qualidade do aprendizado importa mais que a contagem de minutos.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-sustain-11","group":"sustain","quote":"Consolidar é uma forma de avançar.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-forming-0","group":"forming","quote":"Antes de cobrar resultados, estabeleça o compromisso.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-forming-1","group":"forming","quote":"O primeiro registro é o início de uma trajetória observável.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-forming-2","group":"forming","quote":"Defina o próximo passo antes de aumentar a ambição.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-forming-3","group":"forming","quote":"Um objetivo claro orienta a escolha das prioridades.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-forming-4","group":"forming","quote":"Uma boa estratégia começa pelo conhecimento das condições reais.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-forming-5","group":"forming","quote":"Observe primeiro; depois corrija com precisão.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-forming-6","group":"forming","quote":"Registros confiáveis permitem decisões melhores.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-forming-7","group":"forming","quote":"A preparação começa com uma escolha executável.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-forming-8","group":"forming","quote":"Não julgue uma trajetória que ainda não possui evidência.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-forming-9","group":"forming","quote":"Conheça o terreno antes de iniciar a operação.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-forming-10","group":"forming","quote":"A intenção ganha forma quando se transforma em planejamento.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-forming-11","group":"forming","quote":"O primeiro passo merece direção, não pressa.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-rest-0","group":"rest","quote":"Descansar conforme o planejado também é cumprir um compromisso.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-rest-1","group":"rest","quote":"A recuperação não é uma interrupção do objetivo.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-rest-2","group":"rest","quote":"O descanso necessário prepara o próximo avanço.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-rest-3","group":"rest","quote":"Respeite o ritmo que permite continuar.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-rest-4","group":"rest","quote":"Preserve energia para a próxima missão.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-rest-5","group":"rest","quote":"O planejamento inclui pausas porque o aprendizado exige recuperação.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"orb-rest-6","group":"rest","quote":"Hoje é tempo de recuperar; amanhã, retomar.","author":"Orientador · Órbita","intensity":0,"original":true},{"id":"orb-rest-7","group":"rest","quote":"A disciplina inclui saber preservar as próprias condições de estudo.","author":"Orientador · Órbita","intensity":1,"original":true},{"id":"seneca-time","group":"challenge","quote":"Não é que tenhamos pouco tempo, mas desperdiçamos muito dele.","author":"Sêneca · Sobre a brevidade da vida, I","url":"https://www.stoicsource.com/seneca/on-the-shortness-of-life/1.01/","intensity":2,"translation":true},{"id":"seneca-life","group":"forming","quote":"A vida é longa o bastante para realizar os empreendimentos mais importantes.","author":"Sêneca · Sobre a brevidade da vida, I","url":"https://www.stoicsource.com/seneca/on-the-shortness-of-life/1.01/","intensity":1,"translation":true},{"id":"schop-read","group":"middle","quote":"Ler é pensar com a cabeça de outra pessoa, em vez da própria.","author":"Schopenhauer · Sobre o pensamento independente","url":"https://www.gutenberg.org/files/11945/11945-h/11945-h.htm","intensity":2,"translation":true},{"id":"sun-when","group":"sustain","quote":"Vencerá aquele que sabe quando lutar e quando não lutar.","author":"Sun Tzu · A arte da guerra, III","url":"https://www.gutenberg.org/cache/epub/17405/pg17405-images.html","intensity":2,"translation":true},{"id":"sun-knowledge","group":"middle","quote":"Se não conheces nem o inimigo nem a ti mesmo, sucumbirás em cada batalha.","author":"Sun Tzu · A arte da guerra, III","url":"https://www.gutenberg.org/cache/epub/17405/pg17405-images.html","intensity":2,"translation":true},{"id":"roosevelt-arena","group":"growth","quote":"O mérito pertence ao homem que está realmente na arena.","author":"Theodore Roosevelt · Citizenship in a Republic, 1910","url":"https://www.trlibrary.com/tr/quotes/citizenship","intensity":2,"translation":true},{"id":"aristotle-swallow","group":"steady","quote":"Uma andorinha não faz verão, nem um só dia.","author":"Aristóteles · Ética a Nicômaco I.7","url":"https://www.penguinrandomhouse.com/books/293196/the-nicomachean-ethics-by-aristotle/","intensity":1,"translation":true},{"id":"nietzsche-why","group":"recover","quote":"Quem tem um porquê para viver suporta quase qualquer como.","author":"Nietzsche · Crepúsculo dos ídolos, Máximas e flechas, 12","url":"https://www.gutenberg.org/files/52263/52263-h/52263-h.htm","intensity":2,"translation":true},{"id":"clausewitz-persevere","group":"steady","quote":"Só uma imensa força de vontade, manifesta na perseverança, pode conduzir-nos ao objetivo.","author":"Clausewitz · Da guerra, livro I, cap. VII","url":"https://www.gutenberg.org/files/1946/1946-h/1946-h.htm","intensity":2,"translation":true},{"id":"plato-start","group":"forming","quote":"O começo é a parte mais importante de qualquer trabalho.","author":"Platão · A República, livro II, 377a","url":"https://www.gutenberg.org/cache/epub/150/pg150.html","intensity":1,"translation":true},{"id":"ps37","group":"recover","quote":"Ainda que caia, não ficará prostrado.","author":"Salmos 37:24","intensity":0,"url":"https://www.biblegateway.com/passage/?search=Salmos%2037%3A24&version=KJV","translation":true},{"id":"matt11","group":"rest","quote":"Vinde a mim, todos os que estais cansados e oprimidos, e eu vos aliviarei.","author":"Mateus 11:28","intensity":0,"url":"https://www.biblegateway.com/passage/?search=Mateus%2011%3A28&version=KJV","translation":true},{"id":"isa40","group":"recover","quote":"Os que esperam no Senhor renovarão as suas forças.","author":"Isaías 40:31","intensity":0,"url":"https://www.biblegateway.com/passage/?search=Isa%C3%ADas%2040%3A31&version=KJV","translation":true},{"id":"prov6","group":"challenge","quote":"Vai ter com a formiga, ó preguiçoso; considera os seus caminhos e sê sábio.","author":"Provérbios 6:6","intensity":2,"url":"https://www.biblegateway.com/passage/?search=Prov%C3%A9rbios%206%3A6&version=KJV","translation":true},{"id":"prov14","group":"middle","quote":"Em todo trabalho há proveito, mas o falar dos lábios só conduz à pobreza.","author":"Provérbios 14:23","intensity":2,"url":"https://www.biblegateway.com/passage/?search=Prov%C3%A9rbios%2014%3A23&version=KJV","translation":true},{"id":"heb11","group":"middle","quote":"A fé é o firme fundamento das coisas que se esperam.","author":"Hebreus 11:1","intensity":0,"url":"https://www.biblegateway.com/passage/?search=Hebreus%2011%3A1&version=KJV","translation":true},{"id":"heb1211","group":"challenge","quote":"Nenhuma disciplina parece, no momento, motivo de alegria, mas de tristeza; depois produz fruto pacífico de justiça.","author":"Hebreus 12:11","intensity":2,"url":"https://www.biblegateway.com/passage/?search=Hebreus%2012%3A11&version=KJV","translation":true},{"id":"tim2","group":"challenge","quote":"Sofre comigo como bom soldado de Cristo Jesus.","author":"2 Timóteo 2:3","intensity":2,"url":"https://www.biblegateway.com/passage/?search=2%20Tim%C3%B3teo%202%3A3&version=KJV","translation":true},{"id":"cor924","group":"growth","quote":"Correi de tal maneira que o alcanceis.","author":"1 Coríntios 9:24","intensity":2,"url":"https://www.biblegateway.com/passage/?search=1%20Cor%C3%ADntios%209%3A24&version=KJV","translation":true},{"id":"prov161","group":"forming","quote":"Ao homem pertencem os planos do coração.","author":"Provérbios 16:1","intensity":1,"url":"https://www.biblegateway.com/passage/?search=Prov%C3%A9rbios%2016%3A1&version=KJV","translation":true},{"id":"prov169","group":"forming","quote":"O coração do homem planeja o seu caminho.","author":"Provérbios 16:9","intensity":1,"url":"https://www.biblegateway.com/passage/?search=Prov%C3%A9rbios%2016%3A9&version=KJV","translation":true},{"id":"ps126","group":"growth","quote":"Os que semeiam em lágrimas colherão com alegria.","author":"Salmos 126:5","intensity":0,"url":"https://www.biblegateway.com/passage/?search=Salmos%20126%3A5&version=KJV","translation":true},{"id":"josh19","group":"recover","quote":"Sê forte e corajoso; não temas, nem te espantes.","author":"Josué 1:9","intensity":2,"url":"https://www.biblegateway.com/passage/?search=Josu%C3%A9%201%3A9&version=KJV","translation":true},{"id":"prov2723","group":"steady","quote":"Procura conhecer o estado das tuas ovelhas.","author":"Provérbios 27:23","intensity":1,"url":"https://www.biblegateway.com/passage/?search=Prov%C3%A9rbios%2027%3A23&version=KJV","translation":true},{"id":"prov101","group":"excellent","quote":"O filho sábio alegra a seu pai.","author":"Provérbios 10:1","intensity":1,"url":"https://www.biblegateway.com/passage/?search=Prov%C3%A9rbios%2010%3A1&version=KJV","translation":true},{"id":"prov1211","group":"steady","quote":"O que lavra a sua terra se fartará de pão.","author":"Provérbios 12:11","intensity":1,"url":"https://www.biblegateway.com/passage/?search=Prov%C3%A9rbios%2012%3A11&version=KJV","translation":true},{"id":"prov1311","group":"growth","quote":"O que ajunta pouco a pouco terá aumento.","author":"Provérbios 13:11","intensity":1,"url":"https://www.biblegateway.com/passage/?search=Prov%C3%A9rbios%2013%3A11&version=KJV","translation":true},{"id":"prov2819","group":"challenge","quote":"O que lavra a sua terra terá pão em abundância.","author":"Provérbios 28:19","intensity":2,"url":"https://www.biblegateway.com/passage/?search=Prov%C3%A9rbios%2028%3A19&version=KJV","translation":true},{"id":"ps4610","group":"rest","quote":"Aquietai-vos e sabei que eu sou Deus.","author":"Salmos 46:10","intensity":0,"url":"https://www.biblegateway.com/passage/?search=Salmos%2046%3A10&version=KJV","translation":true},{"id":"mark627","group":"rest","quote":"O sábado foi feito por causa do homem, e não o homem por causa do sábado.","author":"Marcos 2:27","intensity":1,"url":"https://www.biblegateway.com/passage/?search=Marcos%202%3A27&version=KJV","translation":true},{"id":"james122","group":"middle","quote":"Sede cumpridores da palavra, e não somente ouvintes.","author":"Tiago 1:22","intensity":2,"url":"https://www.biblegateway.com/passage/?search=Tiago%201%3A22&version=KJV","translation":true},{"id":"prov1815","group":"steady","quote":"O coração do entendido adquire conhecimento.","author":"Provérbios 18:15","intensity":1,"url":"https://www.biblegateway.com/passage/?search=Prov%C3%A9rbios%2018%3A15&version=KJV","translation":true},{"id":"prov2229","group":"excellent","quote":"Viste um homem diligente na sua obra? Perante reis será posto.","author":"Provérbios 22:29","intensity":2,"url":"https://www.biblegateway.com/passage/?search=Prov%C3%A9rbios%2022%3A29&version=KJV","translation":true},{"id":"phil313","group":"growth","quote":"Esquecendo-me das coisas que atrás ficam, avanço para as que estão diante de mim.","author":"Filipenses 3:13","intensity":1,"url":"https://www.biblegateway.com/passage/?search=Filipenses%203%3A13&version=KJV","translation":true}];
const allMentorQuotes=[...mentorQuotes,...expandedMentorQuotes];
function stableHash(value){let h=2166136261;for(const ch of String(value)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function selectQuote(group,profile,day,context="daily"){const key=day+":"+context+":"+group,ledger=ev.mentor.quoteLedger||{},level=profile==="hard"?3:profile==="strict"?2:profile==="gentle"?0:1;const eligible=allMentorQuotes.filter(q=>q.group===group);const used=new Map();for(const [k,v] of Object.entries(ledger)){if(typeof v==="string")used.set(v,k.slice(0,10)>String(used.get(v)||"")?k.slice(0,10):used.get(v));}for(const snap of Object.values(ev.closed)){const q=snap.reviewRating?.quote;if(q?.id)used.set(q.id,snap.date>String(used.get(q.id)||"")?snap.date:used.get(q.id));}const old=eligible.find(q=>q.id===ledger[key]);if(old)return old;const pool=eligible.length?eligible:allMentorQuotes.filter(q=>q.group==="steady");const fresh=pool.filter(q=>!used.has(q.id));const ranked=fresh.length?fresh:pool;return ranked.slice().sort((a,b)=>{const dist=q=>Math.abs((q.intensity??(/sun-tzu|epictetus|marcus|prov13/.test(q.id)?2:1))+(q.group==="challenge"&&(/sun|tim2|orb-challenge-(1[0-5]|5|8)$/.test(q.id))?1:0)-level);return (fresh.length?0:String(used.get(a.id)||"").localeCompare(String(used.get(b.id)||"")))||dist(a)-dist(b)||stableHash(key+a.id)-stableHash(key+b.id);})[0];}
function rememberQuote(quote,day,context,group){if(!quote?.id||!validDate(day))return;const key=day+":"+context+":"+group;ev.mentor.quoteLedger||={};if(!ev.mentor.quoteLedger[key]){ev.mentor.quoteLedger[key]=quote.id;C.save();}}
function mentorCommunication(score,kind,delta,profile,ranked,day=today(),context="daily"){
 const good=score!==null&&score>=80,excellent=score!==null&&score>=90,highLoad=["overload","rapid","sustain"].includes(kind);
 let group=kind==="rest"?"rest":score===null?"forming":highLoad?"sustain":excellent?"excellent":good?(kind==="growth"||delta>0?"growth":"steady"):score>=60?"middle":score<60&&ranked&&["strict","hard"].includes(profile)?"challenge":"recover";
 const style=profile==="hard"?"hard":(["gentle","firm","strict"].includes(ev.settings.bossVoice?.[profile])?ev.settings.bossVoice[profile]:profile);
 if(group==="challenge"&&style==="gentle")group="recover";
 if(group==="recover"&&style==="strict"&&ranked&&score!==null&&score<60)group="challenge";
 const selected=selectQuote(group,style,day,context);
 let heading=score===null?"Acompanhamento":excellent?"Excelente desempenho":good?"Muito bom":score>=70?"Bom desempenho":score>=60?"Cumprimento parcial":"Abaixo do planejado";
 let summary=score===null?"Ainda precisamos de mais registros para avaliar.":good?(kind==="growth"?"Seu esforço está se traduzindo em evolução. Consolide o novo ritmo.":highLoad?"Você está entregando bons resultados. Preserve a qualidade e o descanso.":"Você apresentou um bom desempenho. Mantenha o que funciona."):(highLoad?"Priorize um ritmo sustentável antes de aumentar a carga.":ranked?.action||"Escolha um próximo passo viável.");
 if(good&&ranked)summary+=" Ainda há pontos específicos para ajustar.";
 if(style==="gentle"&&!good&&score!==null&&!highLoad)summary="Vamos identificar o próximo passo possível. "+(ranked?.action||"Retome os compromissos com constância.");if(style==="strict"&&!good&&score!==null&&!highLoad)summary="Seu resultado exige correção. "+(ranked?.action||"Reorganize e cumpra o planejado.");if(profile==="hard"){heading=score===null?"RELATÓRIO PENDENTE":excellent?"MISSÃO CUMPRIDA":good?"EXECUÇÃO RECONHECIDA":score>=60?"EXECUÇÃO PARCIAL":"MISSÃO INCOMPLETA";}if(profile==="hard")summary=score===null?"Registre resultados.":highLoad?"Mantenha o ritmo sustentável.":excellent?"Missão cumprida. Mantenha o padrão.":good?"Resultados reconhecidos. Sustente-os.":ranked?"Corrija a execução. "+ranked.action:"Reorganize e execute.";
 return {heading,summary,group,quote:selected};
}
function voice(key){const list=messages[key]||messages.study,p=mentorTone(),chosen=p!=="hard"&&["gentle","firm","strict"].includes(ev.settings.bossVoice?.[p])?ev.settings.bossVoice[p]:p;return list[["gentle","firm","strict","hard"].indexOf(chosen)];}
/* Daily observations complement, rather than replace, the longitudinal score. */
function studyDay(snap,provisional=false){
 const sessions=snap.studies||[],done=sessions.filter(x=>x.status==="done").length;
 const known=studyEvidence(sessions).known;
 return {date:snap.date,provisional,rest:!!snap.pause||snap.availability?.mode==="rest",capacity:studyCapacity(snap),done,planned:sessions.length,plannedMin:Math.max(0,Number(snap.plan?.studyMin)||0),actual:actualStudy(snap),known};
}
function weeklyStudyInsights(from,end=today(),preview=true){
 const history=closedRows(first(),end).map(s=>studyDay(s));
 const byDate=new Map(history.map(d=>[d.date,d]));
 if(preview&&end===today()&&!byDate.has(end)&&hasCommitment(end)){
  byDate.set(end,studyDay(capture(end),true));
 }
 const rows=[...byDate.values()].filter(d=>d.date>=from&&d.date<=end).sort((a,b)=>a.date.localeCompare(b.date));
 const items=[];
 const addNote=(key,tone,title,body,evidence,action,day,score=74)=>items.push({key,score,tone,title,body,evidence,action,date:day});
 const profile=mentorTone();
 const push=(soft,firm,strict,hard)=>[soft,firm,strict,hard][["gentle","firm","strict","hard"].indexOf(profile)];
 const recordAction=push("Registre a próxima sessão.","Confira a próxima sessão planejada.","Prepare a próxima sessão.","Prepare a próxima sessão e revise o conteúdo estudado.");
 for(const row of rows){
  const prior=history.filter(d=>d.date<row.date&&!d.rest&&d.planned>0&&d.known);
  const priorCounts=history.filter(d=>d.date<row.date&&d.planned>0);
  const last=byDate.get(add(row.date,-1));
  const stamp=fmt(row.date,false)+(row.provisional?" (em andamento)":"");
  const peak=prior.length?Math.max(...prior.map(d=>d.actual)):0,peakDone=priorCounts.length?Math.max(...priorCounts.map(d=>d.done)):0;
  const timeRecord=prior.length>=3&&peak>0&&row.actual>peak&&row.actual-peak>=15;
  const countRecord=priorCounts.length>=3&&row.done>=2&&row.done>peakDone;
  if(timeRecord||countRecord){
   const parts=[];
   if(timeRecord)parts.push(labelMinutes(row.actual)+" estudadas, "+labelMinutes(row.actual-peak)+" acima do maior tempo diário anterior registrado");
   if(countRecord)parts.push(row.done+" sessões concluídas, superando o máximo anterior de "+peakDone);
   addNote("record-"+row.date,"good","Novo recorde pessoal registrado","Em "+stamp+", você registrou "+parts.join("; ")+".",labelMinutes(row.actual)+" · "+row.done+" sessões",recordAction,row.date,82);
  }else if(last&&!last.rest&&last.known&&last.actual>0&&row.actual-last.actual>=30){
   addNote("dailyGain-"+row.date,"good","Avanço na carga diária","Em "+stamp+", você registrou "+labelMinutes(row.actual)+" de estudo, "+labelMinutes(row.actual-last.actual)+" a mais que no dia anterior.", "+"+labelMinutes(row.actual-last.actual),recordAction,row.date,76);
  }else if(row.done>=3&&priorCounts.length<3){
   addNote("milestone-"+row.date,"good","Três ou mais sessões no dia","Em "+stamp+", você concluiu "+row.done+" sessões. Ainda estou conhecendo seu histórico, mas este é um resultado concreto.",row.done+" sessões",recordAction,row.date,73);
  }else if(!row.rest&&row.known&&prior.length>=3){
   const recent=prior.slice(-7),avg=recent.reduce((n,d)=>n+d.actual,0)/recent.length;
   if(avg>0&&row.actual-avg>=30&&row.actual>=avg*1.2){
    addNote("aboveAverage-"+row.date,"good","Acima do seu ritmo recente","Em "+stamp+", você estudou "+labelMinutes(row.actual)+", acima da média dos dias de estudo recentes ("+labelMinutes(avg)+").",labelMinutes(row.actual-avg)+" acima da média",recordAction,row.date,72);
   }
  }
  // A record does not establish a new minimum. Do not compare an unfinished day, a rest day or reduced availability as a failure.
  if(last&&!last.provisional&&!row.provisional&&!last.rest&&!row.rest&&last.known&&row.known&&last.done>=3&&row.done<last.done&&last.actual-row.actual>=30){
   const comparable=row.capacity!=null&&last.capacity!=null&&last.capacity>0&&row.capacity>=last.capacity*.8;
   const unfinished=row.actual<(last.actual*.7);
   const text="Em "+fmt(last.date,false)+", você concluiu "+last.done+" sessões; em "+stamp+", "+row.done+".";
   if(comparable&&unfinished){
    addNote("paceCheck-"+row.date,"attention","Mudança no ritmo diário",text+" O tempo efetivo diminuiu. Um dia isolado não confirma perda de constância.",last.done+" → "+row.done+" sessões","O que mudou entre esses dias? Observe seu ritmo e sua disponibilidade.",row.date,70);
   }else{
    addNote("paceContext-"+row.date,"neutral","Variação natural do ritmo",text+(comparable?" O recorde anterior não precisa se repetir diariamente.":" A disponibilidade é diferente ou não foi confirmada; não vou tratar essa diferença como falha."),last.done+" → "+row.done+" sessões","Observe a regularidade ao longo da semana.",row.date,63);
   }
  }
 }
 return {rows,items:items.sort((a,b)=>b.date.localeCompare(a.date)||b.score-a.score)};
}
function mentorIssues(current){
 const issues=[],x=current.execution,load=current.load,live=current.tasksAssessment||taskAssessment(current.from,today(),true);
 const addIssue=(key,score,tone,title,body,evidence,action)=>issues.push({key,score,tone,title,body,evidence,action:action||voice(key)});
 if(x.h.miss){
  const bad=x.contextualHabits.latest.filter(p=>p.month.miss>0&&p.recovery<2).sort((a,b)=>b.severity-a.severity||b.streak-a.streak||b.month.miss-a.month.miss);
  for(const p of bad.slice(0,4)){
   const body=patternText(p)||"«"+p.title+"»: "+p.month.done+" concluídas e "+p.month.miss+" não realizadas no último mês.";
   addIssue("habit-"+p.id,Math.round(65+20*p.severity/1.75),"warning",p.title,body,p.month.miss+" não realizadas","Execute a próxima ocorrência no horário planejado.");
  }
 }
 for(const p of x.contextualHabits.latest.filter(p=>p.recovery>=2&&p.month.miss>=2))addIssue("habit-recovery-"+p.id,77,"good","Retomada de "+p.title,"Você voltou a cumprir «"+p.title+"» por "+p.recovery+" ocorrências registradas consecutivas.",p.recovery+" consecutivas","Prepare a próxima ocorrência.");
 if(x.h.unknown)addIssue("habitRecords",68,"neutral","Rotinas sem confirmação",x.h.unknown+" ocorrência(s) ficaram sem confirmação.",""+x.h.unknown+" sem registro","Confira os registros antes de avaliar a regularidade.");
 if(x.f.miss||x.f.unknown)addIssue("focus",x.f.miss?Math.round(85+14*x.f.miss/Math.max(1,x.f.total)):75,"warning","Focos pendentes ou não realizados",x.f.done+" de "+x.f.total+" focos foram concluídos. "+x.f.miss+" não realizados ou remanejados; "+x.f.unknown+" sem conclusão confirmada.",x.f.done+"/"+x.f.total);
 if(x.st.missing)addIssue("missing",66,"neutral","Duração sem registro",x.st.missing+" sessão(ões) sem duração confirmada.",x.st.missing+" sem duração");
 if(live.issues.length){
  const first=live.issues[0];
  const detail=first.late? "O prazo de «"+first.x.title+"» venceu"+(first.x.completed?" antes da conclusão.":"."):first.dueNow?"«"+first.x.title+"» vence hoje.":"«"+first.x.title+"» está pendente há "+first.age+" dias, com prioridade "+({high:"alta",medium:"média"}[first.x.priority]||"definida")+".";
  addIssue("tasks",Math.round(72+26*first.severity),"warning","Gestão das prioridades",live.issues.slice(0,3).map(taskIssueText).join(" "),live.issues.length+" em atenção","Reserve tempo para a primeira pendência.");
 }
 if(live.alerts.length)addIssue("near",64,"attention","Tarefas a conferir",live.alerts.slice(0,3).map(a=>"«"+a.x.title+"»"+(a.x.dueDate?" · prazo "+fmt(a.x.dueDate,false):" · "+a.age+" dias pendente")).join("; ")+".",live.alerts.length+" em atenção","Reserve tempo para essas tarefas.");
 const loadTitles={overload:"Carga elevada demais",rapid:"Acompanhar o novo ritmo de estudos",stagnation:"Carga sem evolução",drop:"Redução de ritmo",growth:"Evolução dos estudos",sustain:"Ritmo elevado e estável"};
 if(loadTitles[load.kind]){
  const positive=["growth","sustain"].includes(load.kind);
  const detail=(load.kind==="overload"?load.overload+" dias com carga elevada no último mês. ":"")+ "Média recente: "+labelMinutes(load.recent.average)+" por dia registrado"+(load.prior.days>=4?", antes "+labelMinutes(load.prior.average):"")+". "+(load.kind==="sustain"||load.kind==="overload"?"Considere os outros compromissos e as pausas necessárias.":load.kind==="stagnation"?"Há espaço na disponibilidade registrada; avalie um avanço gradual.":"");
  addIssue(load.kind,load.kind==="overload"?96:load.kind==="stagnation"?84:load.kind==="rapid"?87:76,positive?"good":load.kind==="rapid"?"attention":"warning",loadTitles[load.kind],detail,labelMinutes(load.recent.average)+"/dia");
 }
 if(x.h.done&&x.h.miss===0&&x.h.unknown===0)addIssue("habitGood",72,"good","Rotinas consistentes",x.h.done+" ocorrências cumpridas.",""+x.h.done+" realizadas","Continue sustentando seus hábitos.");
 if(x.f.done)addIssue("focusGood",60,"good","Focos entregues",x.f.done+" compromissos concluídos.",String(x.f.done),"Mantenha a qualidade.");
 if(x.st.done)addIssue("studyGood",60,"good","Sessões concluídas",x.st.done+" sessões concluídas nos dias analisados.",String(x.st.done),"Continue registrando os resultados reais.");
 for(const a of legacyMentorAnalysis().items.filter(i=>["deleted","late"].includes(i.key)))issues.push(a);
 if(!issues.length)addIssue("forming",10,"neutral","Acompanhamento em formação","Ainda preciso de mais registros para avaliar sua trajetória.","Histórico em formação","Continue registrando seus compromissos.");
 issues.push(...weeklyStudyInsights(current.from>add(today(),-29)?current.from:add(today(),-29),today(),true).items.slice(0,12));
 const memory=ev.mentor.issueHistory||{};
 for(const i of issues){
  const old=memory[i.key];
  if(i.tone==="warning"&&old?.active&&elapsedDays(old.first||today(),today())>=7)i.body="Já conversamos sobre esse padrão. "+i.body;
 }
 for(const [key,old] of Object.entries(memory)){
  if(!old?.active||!old?.last||elapsedDays(old.last,today())>30)continue;
  const improved=(key==="habits"&&x.h.total>=3&&x.h.miss===0&&x.h.unknown===0)||(key==="focus"&&x.f.total>0&&x.f.done===x.f.total)||(key==="stagnation"&&load.kind==="growth")||(key==="tasks"&&live.issues.length===0&&live.rows.some(t=>t.completed&&t.completed>=old.last));
  if(improved)addIssue("recovery-"+key,90,"good","Melhora após cobrança","O padrão que conversamos anteriormente apresentou melhora nos registros atuais.","Avanço registrado","Agora mantenha essa mudança.");
 }
 return issues.sort((a,b)=>b.score-a.score);
}
// 5.67: longitudinal evaluation, separate from periodic grades.
function mentorRows(from=first(),end=today()){
 const dates=new Set(Object.keys(ev.closed).filter(d=>d>=from&&d<=end));
 for(const x of studies.sessions||[])if(!x.archived&&x.date>=from&&x.date<=end&&(x.status!=="pending"||x.actualMin!=null))dates.add(x.date);
 for(const key of Object.keys(p.records||{})){const d=key.slice(-10);if(validDate(d)&&d>=from&&d<=end)dates.add(d);}
 for(const d of Object.keys(p.dayPauses||{}))if(validDate(d)&&d>=from&&d<=end)dates.add(d);
 const rows=[],open=new Set();
 for(const d of [...dates].sort()){
  if(ev.closed[d]){rows.push(ev.closed[d]);continue;}
  if(isClosed(d))continue;
  const snap=capture(d);
  snap.activities=snap.activities.filter(a=>["done","notdone","moved"].includes(a.status)||(a.actualMin!=null&&a.recordedAt));
  snap.studies=snap.studies.filter(a=>a.actualMin!=null||["done","notdone","progress"].includes(a.status));
  // Do not infer historical availability or goal from current settings.
  if(d<today()){snap.availability=null;snap.availableMin=null;snap.goal=null;snap.pause=p.dayPauses[d]?clone(p.dayPauses[d]):null;}
  snap.result.actualStudyMin=studyEvidence(snap.studies).actual;
  if(snap.activities.length||snap.studies.length||snap.pause){rows.push(snap);open.add(d);}
 }
 return {rows,open};
}
function mentorExecution(rows,open){
 const known=rows.map(s=>({...s,activities:(s.activities||[]).filter(a=>["done","notdone","moved"].includes(a.status))}));
 return executionAssessment(known,open);
}
function restContext(rows,open,end){
 const observed=rows.filter(s=>!open.has(s.date)||s.date<today());
 const recent=observed.filter(s=>s.date>=add(end,-13)),prior=observed.filter(s=>s.date>=add(end,-41)&&s.date<add(end,-13));
 const summarise=list=>{
  const rest=list.filter(s=>s.pause||s.availability?.mode==="rest"),extra=rest.filter(s=>s.pause&&s.pause.kind!=="planejado"),noReason=extra.filter(s=>!String(s.pause.reason||"").trim());
  const known=list.filter(s=>studyEvidence(s.studies).known||s.pause||s.availability?.mode==="rest");
  const active=list.filter(s=>!s.pause&&s.availability?.mode!=="rest"&&s.availableMin!=null&&Number.isFinite(Number(s.availableMin)));
  const misses=rest.reduce((n,s)=>n+(s.activities||[]).filter(a=>a.type==="focus"&&confirmedMiss(a)).length,0);
  return {days:list.length,rest:rest.length,extra:extra.length,noReason:noReason.length,misses,ratio:list.length?rest.length/list.length:0,mean:known.length?known.reduce((n,s)=>n+actualStudy(s),0)/known.length:null,known:known.length,capacity:active.length?active.reduce((n,s)=>n+Number(s.availableMin),0)/active.length:null,records:rest};
 };
 const all=summarise(rows),r=summarise(recent),q=summarise(prior);
 const frequent=r.days>=5&&(r.extra>=3||r.rest>=4&&r.ratio>=.5);
 const changed=q.days>=5&&r.ratio>=q.ratio+.2;
 const comparable=r.capacity!=null&&q.capacity>0&&r.capacity>=q.capacity*.8;
 const falling=comparable&&r.known>=4&&q.known>=4&&q.mean>0&&r.mean<q.mean*.75;
 const impact=frequent&&(r.misses>=2||changed&&falling);
 const longPattern=all.days>=14&&(all.extra>=5||all.ratio>=.5&&all.rest>=7),longImpact=longPattern&&all.misses>=3;
 const recentRate=impact?clamp01(1-Math.min(.6,.12+r.misses*.07+(falling?.18:0))):null,historyRate=longImpact?clamp01(1-Math.min(.4,.1+all.misses/all.days)):null;
 return {all,recent:r,prior:q,frequent,changed,falling,impact,longPattern,longImpact,rate:recentRate==null?historyRate==null?null:historyRate*.4+.6:historyRate==null?recentRate:historyRate*.4+recentRate*.6};
}
function mentorOverall(end=today(),from=first()){
 end=end>today()?today():end;from=from<first()?first():from;
 const {rows,open}=mentorRows(from,end),last=rows.at(-1)?.date||end;
 const x=mentorExecution(rows,open),recentRows=rows.filter(s=>s.date>=add(last,-29)),recent=mentorExecution(recentRows,open),load=loadAssessment(last),tasks=taskAssessment(from,end,end===today()),recentTasks=taskAssessment(from>add(last,-29)?from:add(last,-29),end,end===today()),rest=restContext(rows,open,last);
 const mix=(a,b)=>a==null?b:b==null?a:a*.4+b*.6;
 const studyRate=mix(x.studyRate,recent.studyRate),focusRate=mix(x.focusRate,recent.focusRate),habitRate=mix(x.contextualHabits.rate,recent.contextualHabits.rate);
 const {rate,weight}=weightedScore([[x.goalLinked?50:43,studyRate],[28,focusRate],[recent.contextualHabits.weight,habitRate],[8,load.rate],[recentTasks.weight,mix(tasks.rate,recentTasks.rate)],[12,rest.rate]]);
 const evidence=rows.some(s=>(s.activities||[]).some(a=>["done","notdone","moved"].includes(a.status))||studyEvidence(s.studies).rows.length)||tasks.rate!==null;
 const historicalGrades=evaluationMode()==="historical"?rows.filter(s=>!open.has(s.date)).map(s=>originalRating(s,true).rate).filter(Number.isFinite):[];
 const score=evaluationMode()==="historical"&&rows.some(s=>!open.has(s.date))?(historicalGrades.length?Math.round(historicalGrades.reduce((a,b)=>a+b,0)/historicalGrades.length):null):evidence&&weight?rate:null;
 return {from,to:end,through:last,rows,open,days:rows.length-open.size,live:open.size>0,score,provisional:open.size>0||rows.length<5||x.st.missing>0,execution:x,recent,load,rest,tasksAssessment:recentTasks,allTasksAssessment:tasks,focus:x.f.total,doneFocus:x.f.done,study:x.st.total,studiesDone:x.st.done,studyMin:rows.reduce((n,s)=>n+actualStudy(s),0),habits:x.h.total,habitsDone:x.h.done};
}
function longitudinalIssues(current){
 const issues=mentorIssues(current),rest=current.rest,r=rest.recent,x=current.execution,rx=current.recent;
 const addIssue=(key,score,tone,title,body,evidence,action)=>issues.push({key,score,tone,title,body,evidence,action});
 if(rest.frequent)addIssue("rest-pattern",rest.impact?89:72,rest.impact?"warning":"attention","Frequência de descansos e pausas",r.rest+" descansos em "+r.days+" dias observados recentemente, incluindo "+r.extra+" pausas excepcionais"+(r.noReason?", "+r.noReason+" sem motivo informado":"")+". "+(rest.impact?"Há também "+(r.misses>=2?r.misses+" focos não realizados nesses dias":"redução de estudo em condições comparáveis")+".":"Ainda não há evidência suficiente para tratar a frequência como falha."),r.rest+" descansos","Confira a distribuição dos compromissos e a necessidade das pausas; preserve a recuperação necessária.");
 else if(rest.longPattern||rest.all.extra)addIssue("rest-history",rest.longImpact?74:45,rest.longImpact?"attention":"neutral","Pausas no histórico",rest.all.rest+" descansos em "+rest.all.days+" dias observados, incluindo "+rest.all.extra+" pausas excepcionais e "+rest.all.noReason+" sem motivo informado. "+(rest.longImpact?"Há focos não realizados em dias de pausa; confira o contexto e a recuperação.":"A frequência, por si só, não demonstra falta de disciplina."),rest.all.rest+" descansos","Observe a recorrência e o impacto na rotina.");
 if(rx.h.total>=3&&rx.h.miss===0&&x.h.miss>0&&rx.h.done>=3)addIssue("habit-trajectory",85,"good","Recuperação nas rotinas","Houve falhas no histórico, mas as ocorrências recentes confirmadas foram cumpridas.",rx.h.done+" recentes","Sustente a regularidade.");
 if(current.allTasksAssessment.issues.length&&!current.tasksAssessment.issues.length)addIssue("task-trajectory",75,"good","Gestão de pendências em recuperação","O histórico contém atrasos, mas não há atrasos identificados no recorte recente avaliado.","Histórico de tarefas","Mantenha os prazos sob controle.");
 if(x.studyRate!==null&&rx.studyRate!==null&&rx.studyRate>x.studyRate+.12)addIssue("study-trajectory",82,"good","Recuperação nos estudos","O ritmo recente, considerado junto à disponibilidade, melhorou em relação à trajetória.",labelMinutes(current.studyMin)+" no histórico","Mantenha um ritmo sustentável.");
 return issues.sort((a,b)=>b.score-a.score);
}
function mentorAnalysis(){
 const current=mentorOverall(),items=longitudinalIssues(current);
 return {items,digest:items.map(x=>x.key+":"+x.evidence).join("|"),important:items.some(x=>x.tone==="warning"),closed:current.days,days:current.days};
}
function mentorNoticeEligible(){
 if(ev.settings.mentorEnabled===false||ev.settings.mentorNotices===false)return false;
 if(Date.parse(ev.mentor.snoozeUntil||"")>Date.now())return false;
 const last=Math.max(...[ev.mentor.lastViewed,ev.mentor.lastDelivery].map(v=>Date.parse(v||"")).filter(Number.isFinite),Date.parse(first()+"T00:00:00"));
 const days=Math.max(3,Math.min(30,Number(ev.settings.mentorInterval)||7));
 return Number.isFinite(last)&&Date.now()-last>=days*M_DAY;
}
function mentorUnreadCount(){return mentorNoticeEligible()?1:0;}
function mentorUnread(){return mentorUnreadCount()>0;}
function mentorNotice(){
 if(!mentorNoticeEligible())return "";
 const suggested=ev.settings.bossSuggestions!==false&&mentorTone()!=="hard"&&!bossOperation()&&!(ev.mentor.suggestionDismissed>=add(today(),-14))?recommendBoss():null;
 if(suggested?.profile==="hard")return '<aside class="card evo-mentor-message evo-mentor-note" aria-label="Lembrete do Orientador"><div class="evo-mentor-copy"><strong>Uma mudança de comando</strong><p>'+E(suggested.reason)+'</p><div class="row"><button class="btn small ghost" data-s4="bossSuggested" data-profile="hard">Conhecer</button><button class="btn small ghost" data-s4="bossDismiss">Agora não</button></div></div></aside>';
 return '<aside class="card evo-mentor-message evo-mentor-note" aria-label="Lembrete do Orientador"><div class="evo-mentor-copy"><strong>Há algum tempo não conversamos.</strong><p>Quando puder, vamos rever seu desempenho.</p><div class="row"><button class="btn small ghost" data-s4="mentorOpen">Consultar</button><button class="btn small ghost" data-s4="mentorDismiss">Agora não</button></div></div></aside>';
}
function mentorVisualData(){
 const current=mentorOverall(),previous=mentorWeek(add(today(),-7)),history=[];
 for(let k=5;k>=0;k--)history.push(mentorWeek(add(today(),-k*7),null,k===0));
 const comparableEnd=add(today(),-7),matchedPrevious=mentorWeek(comparableEnd,comparableEnd,false),currentWeek=history.at(-1);
 const known=history.filter(w=>w.score!==null),delta=currentWeek.score!==null&&matchedPrevious.score!==null?currentWeek.score-matchedPrevious.score:null;
 const items=longitudinalIssues(current),problems=items.filter(i=>i.tone==="warning").map(i=>({...i,value:i.evidence,description:i.body})),positives=items.filter(i=>i.tone==="good").map(i=>({...i,value:i.evidence,description:i.body})),more=items.filter(i=>i.tone==="neutral"),attention=items.filter(i=>i.tone==="attention").map(i=>({...i,value:i.evidence,description:i.body}));
 if(delta!==null&&Math.abs(delta)>=5)attention.push({title:"Comparação semanal",value:(delta>0?"+":"")+delta+" p.p.",description:"A avaliação da semana está "+(delta>0?"acima":"abaixo")+" da semana anterior até a mesma data. É um sinal para investigar, não a nota geral.",action:"Compare os acontecimentos e as condições dos períodos."});
 const completedWeeks=history.slice(0,-1).filter(w=>w.score!==null&&!w.provisional&&w.profile===mentorTone());
 if(completedWeeks.length>=3){const a=completedWeeks.at(-3),b=completedWeeks.at(-2),c=completedWeeks.at(-1);if((a.score<b.score&&b.score<c.score)||(a.score>b.score&&b.score>c.score)){const up=c.score>a.score,entry={title:up?"Evolução nas últimas semanas":"Redução nas últimas semanas",value:a.score+" → "+b.score+" → "+c.score,description:"As três últimas avaliações semanais consolidadas disponíveis mostram "+(up?"uma evolução":"uma redução")+". Esse histórico complementa os registros de execução.",action:"Revise o contexto dos períodos e preserve um ritmo sustentável."};(up?positives:attention).push(entry);}}
 const ranked=problems[0],score=current.score,weekly=weeklyStudyInsights(periodStart("week",today()),today(),true);
 const grade=score===null?"Sem nota ainda":score===100?"Excepcional":score>=90?"Excelente":score>=80?"Muito bom":score>=70?"Bom":score>=60?"Regular":score>=40?"Insatisfatório":"Crítico";
 const stateTone=score===null?"neutral":score>=80?"good":score>=60?"mid":"bad";
 const communication=mentorCommunication(score,current.load.kind,delta,mentorTone(),ranked,today(),"overall");
 const slogan=mentorTone()==="hard"?communication.summary:[communication.summary,current.rows.length?current.studiesDone+" sessões concluídas · "+labelMinutes(current.studyMin)+" de estudo no histórico.":"",ranked?ranked.description:""].filter(Boolean).join(" ");
 const proposal=previous.score===null?null:Math.min(100,previous.score+(previous.score>=85?3:5));
 return {current,previous,history,known,delta,problems,positives,more,attention,weekly,ranked,grade,stateTone,slogan,proposal,phrase:communication.quote.quote,phraseSource:communication.quote,heading:communication.heading};
}
function mentorTrendGraph(data){
 const weeks=data.history,valid=weeks.filter(w=>w.score!==null);
 if(!valid.length)return '<p class="note">Ainda não há registros suficientes para acompanhar a evolução.</p>';
 return '<div class="evo-boss-chart" role="img" aria-label="Notas de execução das últimas seis semanas">'+weeks.map((w,i)=>{
  const h=w.score===null?0:Math.max(3,w.score);
  const color=w.score===null?"none":w.score>=70?"good":w.score>=50?"mid":"bad";
  return '<div class="evo-boss-barcol" title="'+E("Semana de "+fmt(w.from,false)+": "+(w.score===null?"sem nota":w.score+"/100")+" · "+(bossNames[w.profile]||"Orientador não identificado"))+'"><strong>'+(w.score===null?"—":w.score)+'</strong><div class="evo-boss-barback">'+(w.score!==null?'<span class="'+color+'" style="height:'+h+'%"></span>':"")+'</div><small>'+E(i===weeks.length-1?"Atual":"S-"+(weeks.length-i-1))+'</small></div>';
 }).join("")+'</div><p class="note">Histórico de desempenho. As avaliações podem ter sido atribuídas por chefes diferentes. Semanas com poucos dados são provisórias.</p>';
}
let mentorDraftTarget=null,statsExpanded=false,evolutionSection="mentor";
function mentorWeeklyPanel(data){
 const rows=data.rows,highlights=data.items.filter(i=>i.tone==="good"),latest=highlights[0];
 if(!rows.length)return "";
 const peak=Math.max(1,...rows.map(d=>d.actual));
 const total=rows.reduce((n,d)=>n+d.actual,0),done=rows.reduce((n,d)=>n+d.done,0);
 return '<details class="evo-boss-tile evo-mentor-weekly"><summary><span>▥</span><strong>O que você fez nesta semana</strong><small>'+E(labelMinutes(total))+' · '+done+' sessões concluídas</small></summary><div class="evo-boss-tile-body">'+
 (latest?'<div class="evo-mentor-highlight"><strong>'+E(latest.title)+'</strong><p>'+E(latest.body)+'</p><small>'+E(latest.action)+'</small></div>':'')+
 '<div class="evo-mentor-days">'+rows.map(d=>'<div class="evo-mentor-day"><div><strong>'+E(fmt(d.date,false))+'</strong><small>'+E(d.rest?"Descanso":d.provisional?"Em andamento":!d.known?"Registro incompleto":"Finalizado")+'</small></div><div class="evo-mentor-day-meter"><i style="width:'+Math.round(d.actual/peak*100)+'%"></i></div><div class="evo-mentor-day-result"><strong>'+E(labelMinutes(d.actual))+'</strong><small>'+d.done+' sessões concluídas</small></div></div>').join("")+'</div>'+
 '<p class="note">Tempo efetivamente registrado. Dias em aberto ainda podem mudar.</p></div></details>';
}
let mentorConsult=null;
function storedDailyGrade(s){return displayRating(s,true).rate;}
function periodGrade(from,to,rows,open,kind=""){
 if(kind==="week"||periodStart("week",from)===from&&periodEnd("week",from)===to)return mentorWeek(from,to<periodEnd("week",from)&&to!==today()?to:null,to===today()).score;
 if(from===to&&open.has(from)){const day=rows.find(s=>s.date===from);return day?displayRating(day,false).rate:null;}
 const rated=rows.filter(s=>!open.has(s.date)).map(s=>storedDailyGrade(s)).filter(Number.isFinite);
 return rated.length?Math.round(rated.reduce((a,b)=>a+b,0)/rated.length):null;
}
function mentorPeriod(from,to,kind=""){
 if(!validDate(from)||!validDate(to)||from>to||to>today()||from<first())throw Error("Selecione datas válidas do histórico.");
 const {rows,open}=mentorRows(from,to),x=mentorExecution(rows,open),rest=restContext(rows,open,to);
 const grades=rows.filter(s=>!open.has(s.date)).map(s=>({date:s.date,score:storedDailyGrade(s),snap:s})).filter(s=>Number.isFinite(s.score)).sort((a,b)=>b.score-a.score||a.date.localeCompare(b.date));
 const prevTo=add(from,-1),prevFrom=add(prevTo,-elapsedDays(from,to));
 const prior=prevTo>=first()?mentorRows(prevFrom<first()?first():prevFrom,prevTo).rows:[];
 const avg=list=>{const known=list.filter(s=>studyEvidence(s.studies).known);return known.length>=2?known.reduce((n,s)=>n+actualStudy(s),0)/known.length:null;};
 const before=avg(prior),after=avg(rows),tasks=taskAssessment(from,to,to===today());
 return {from,to,rows,open,execution:x,tasks,grade:periodGrade(from,to,rows,open,kind),best:grades[0]||null,worst:grades.at(-1)||null,rest,comparison:before!=null&&after!=null?{before,after}:null,studyMin:rows.reduce((n,s)=>n+actualStudy(s),0)};
}
function mentorConsultPanel(){
 const c=mentorConsult,report=c?mentorPeriod(c.from,c.to,c.kind):null;
 const line=(label,value)=>'<div class="row-between evo-row"><span>'+E(label)+'</span><strong>'+E(value)+'</strong></div>';
 const dayLabel=d=>d?fmt(d.date,false)+" · "+d.score+"/100":"Sem nota confirmada";
 const facts=d=>{if(!d)return "";const s=d.snap,n=dailyCounts(s);return '<p class="note">'+E(labelMinutes(actualStudy(s))+" de estudo registrado · "+n.doneFocus+"/"+n.foci+" focos · "+n.habitDone+"/"+n.habitCount+" rotinas"+(s.pause?" · pausa: "+(s.pause.reason||"sem motivo informado"):""))+'</p>';};
 let result="";
 if(report){
  const x=report.execution,r=report.rest.all;
  const narrative=report.rows.length?x.st.done+" sessões concluídas e "+labelMinutes(report.studyMin)+" de estudo registrado. "+x.f.done+" de "+x.f.total+" focos com resultado registrado foram cumpridos; "+x.h.done+" de "+x.h.total+" rotinas.":"Não há resultados registrados neste período.";
  result='<div class="evo-mentor-consult-result"><h3>'+E(fmt(c.from,false)+" — "+fmt(c.to,false))+'</h3><p>'+E(narrative)+'</p>'+line(c.kind==="week"?"Nota semanal":c.from===c.to?(report.open.has(c.from)?"Nota diária provisória":"Nota diária"):"Média das notas diárias",report.grade==null?"—":report.grade+"/100")+line("Melhor dia avaliado",dayLabel(report.best))+facts(report.best)+line("Pior dia avaliado",dayLabel(report.worst))+facts(report.worst)+line("Descansos / pausas",r.rest+" / "+r.extra)+line("Pausas sem motivo",String(r.noReason))+
  (report.comparison?'<p>'+E("Média de estudo por dia com tempo conhecido: "+labelMinutes(report.comparison.before)+" no intervalo anterior e "+labelMinutes(report.comparison.after)+" neste. Verifique também a disponibilidade dos períodos.")+'</p>':"")+
  (report.rest.frequent?'<p>'+E(report.rest.impact?"As pausas frequentes coincidem com dificuldades de execução ou redução em condições comparáveis. É necessário investigar o contexto.":"A frequência merece atenção, mas por si só não confirma falta de disciplina.")+'</p>':"")+
  (report.tasks.issues.length?'<p>'+E(report.tasks.issues.slice(0,3).map(taskIssueText).join(" "))+'</p>':"")+
  (r.records.length?'<details><summary>Descansos e justificativas</summary>'+r.records.map(s=>'<p>'+E(fmt(s.date,false)+" · "+(s.pause?.kind==="planejado"||!s.pause?"Descanso programado":"Pausa excepcional")+" · "+(s.pause?.reason||"Sem motivo informado"))+'</p>').join("")+'</details>':"")+
  '<details class="pref-details"><summary>Comparar notas com o Orientador atual</summary><div class="pref-detail-body">'+comparisonPanel(report.rows)+'</div></details><p class="note">Consulta independente da nota geral. Dias sem confirmação não recebem classificação definitiva; notas antigas sem avaliação armazenada são retrospectivas.</p></div>';
 }
 return '<details class="evo-boss-tile evo-mentor-consult" '+(c?"open":"")+'><summary><span>▤</span><strong>Consultar período</strong><small>Dia, semana, mês ou ano</small></summary><div class="evo-boss-tile-body"><div class="row">'+[["day","Hoje"],["week","Semana"],["month","Mês"],["year","Ano"],["all","Histórico completo"]].map(([k,l])=>'<button type="button" class="btn small ghost" data-s4="mentorConsult" data-period="'+k+'">'+l+'</button>').join("")+'</div><form id="s4-consult-form" class="row"><label class="field">De<input type="date" name="from" min="'+A(first())+'" max="'+A(today())+'" value="'+A(c?.from||first())+'" required></label><label class="field">Até<input type="date" name="to" min="'+A(first())+'" max="'+A(today())+'" value="'+A(c?.to||today())+'" required></label><button type="submit" class="btn small">Consultar</button></form>'+result+'</div></details>';
}
function renderMentorConsult(){const quick=document.getElementById?.("s4-mentor-quick");if(quick)quick.innerHTML=mentorPanel();else C.render();}
function mentorPanel(){
 if(ev.settings.mentorEnabled===false)return '<section class="card"><h2>Orientador desativado</h2><p class="note">Suas estatísticas continuam disponíveis. Você pode reativar a análise nas preferências abaixo.</p></section>';
 const d=mentorVisualData(),x=d.current,tone=ev.settings.strictness||"firm",score=x.score;rememberQuote(d.phraseSource,today(),"overall",d.phraseSource.group);
 const display=score===null?"—":String(score),delta=d.delta;
 const trend=x.load.kind==="growth"?"Ritmo em evolução":x.load.kind==="drop"?"Ritmo em redução":x.load.kind==="sustain"?"Ritmo estável":"Histórico completo";
 const trendTone=x.load.kind==="growth"?"good":x.load.kind==="drop"?"bad":"neutral";
 const critique=d.slogan;
 const top=d.ranked?d.ranked.title+" · "+d.ranked.value:(score===null?"Ainda não há desempenho confirmado para cobrar.":"Mantenha o que está funcionando e cuide dos próximos compromissos.");
 const issue=(v,i)=>'<details class="evo-boss-detail"><summary><span class="evo-boss-detail-icon">!</span><span>'+E(v.title)+'</span><strong>'+E(v.value)+'</strong></summary><div><p>'+E(v.description)+'</p><p><strong>Próximo passo:</strong> '+E(v.action)+'</p></div></details>';
 const good=(v,i)=>'<details class="evo-boss-detail"><summary><span class="evo-boss-detail-icon">✓</span><span>'+E(v.title)+'</span><strong>'+E(v.value)+'</strong></summary><div><p>'+E(v.description)+'</p>'+(v.action?'<p class="note">'+E(v.action)+'</p>':'')+'</div></details>';
 const target=mentorDraftTarget===null?d.proposal??60:mentorDraftTarget;
 const goal=ev.mentor.goal,finished=goal&&goal.weekEnd<today(),goalResult=goal&&finished?withProfile(goal.profile,()=>mentorWeek(goal.weekStart,null,false,false)):null;
 const oldGoal=goal&&(goal.scoringVersion!==5||goal.profile!==mentorTone());const goalState=oldGoal?"Compromisso da avaliação anterior":goalResult&&goalResult.score!==null&&!goalResult.provisional?(goalResult.score>=goal.target?"Meta cumprida":"Meta não cumprida"):"Ainda sem resultado conclusivo";
 return '<section class="card evo-mentor-section evo-boss" data-boss="'+A(tone)+'"><div class="evo-boss-head"><span class="overline">'+bossIdentity(mentorTone())+'</span><span class="evo-boss-mini">'+E(x.rows.length)+" dia(s) com registros no histórico"+'</span></div>'+
 '<div class="evo-boss-diagnosis"><div class="evo-boss-score '+d.stateTone+'"><small>'+(evaluationMode()==="historical"?"MÉDIA HISTÓRICA":tone==="hard"?"BALANÇO OPERACIONAL":"NOTA GERAL")+'</small><strong>'+display+'<span>/100</span></strong><b>'+E(d.grade)+'</b></div><div class="evo-boss-verdict"><span class="evo-boss-trend '+trendTone+'">'+E(trend)+'</span><h2>'+E(d.heading)+'</h2><p>'+E(critique)+'</p><small>'+E("Desde "+fmt(x.from,false)+(x.live?" · inclui registros em aberto":x.provisional?" · histórico em formação":" · avaliação contínua"))+'.</small></div></div>'+
 '<figure class="evo-mentor-phrase"><blockquote>'+E(d.phrase)+'</blockquote><figcaption>'+(d.phraseSource.url?'<a href="'+A(d.phraseSource.url)+'" target="_blank" rel="noopener noreferrer">'+E(d.phraseSource.author)+'</a>':E(d.phraseSource.author))+(d.phraseSource.translation?' · tradução livre':'')+'</figcaption></figure><div class="evo-boss-priority '+(d.ranked?"bad":"good")+'"><span>'+(tone==="hard"?"ORDEM DE COMANDO":tone==="gentle"?"PRÓXIMO PASSO":"MINHA COBRANÇA PRINCIPAL")+'</span><strong>'+E(top)+'</strong><small>'+E(d.ranked?d.ranked.action:"Continue registrando seus resultados reais.")+'</small></div>'+
 '<div class="evo-boss-grid"><details class="evo-boss-tile evo-boss-bad"><summary><span>✕</span><strong>'+(tone==="hard"?"Correções necessárias":"Pontos de melhoria")+'</strong><small>'+d.problems.length+' ponto(s)</small></summary><div class="evo-boss-tile-body">'+(d.problems.length?d.problems.map(issue).join(""):'<p class="note">Nenhuma falha confirmada nesta amostra.</p>')+'</div></details>'+
 (d.attention.length?'<details class="evo-boss-tile evo-boss-attention"><summary><span>!</span><strong>Pontos de atenção</strong><small>'+d.attention.length+' observação(ões)</small></summary><div class="evo-boss-tile-body">'+d.attention.map(issue).join("")+'</div></details>':"")+
 '<details class="evo-boss-tile evo-boss-good"><summary><span>✓</span><strong>Pontos positivos</strong><small>'+d.positives.length+' avanço(s)</small></summary><div class="evo-boss-tile-body">'+(d.positives.length?d.positives.map(good).join(""):'<p class="note">Os pontos positivos aparecem conforme forem confirmados.</p>')+'</div></details>'+
 bossSuggestion()+mentorConsultPanel()+mentorWeeklyPanel(d.weekly)+
 '<details class="evo-boss-tile"><summary><span>▥</span><strong>Notas semanais</strong><small>Últimas 6 semanas</small></summary><div class="evo-boss-tile-body">'+mentorTrendGraph(d)+'</div></details>'+
 '<details class="evo-boss-tile"><summary><span>◎</span><strong>Meta da semana</strong><small>Negociar com o chefe</small></summary><div class="evo-boss-tile-body"><p class="note">Proposta para a próxima semana: '+(d.proposal===null?"sem histórico comparável ainda":d.proposal+"% de execução")+'. Você pode escolher uma meta menor ou maior.</p><label class="evo-boss-target-label" for="s4-mentor-target">Sua meta <strong id="s4-mentor-target-value">'+target+'%</strong></label><div class="evo-boss-target-control"><input type="range" id="s4-mentor-target" min="0" max="100" step="1" value="'+target+'" style="--mentor-progress:'+target+'%" aria-valuetext="'+target+'%"><div class="evo-boss-target-scale" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div></div><p class="note">Escolha um compromisso realista para a próxima semana.</p><button class="btn primary small" data-s4="mentorAcceptGoal">Assumir compromisso</button>'+
 (goal?'<div class="evo-boss-commitment"><strong>Compromisso registrado: '+goal.target+'%</strong><small>Semana de '+E(fmt(goal.weekStart,false))+' a '+E(fmt(goal.weekEnd,false))+'</small><p>'+E(finished?"Prestação de contas: "+goalState+(!oldGoal&&goalResult?.score!=null?" · avaliação "+goalResult.score+"%.":"."):"O chefe vai conferir este compromisso depois do prazo.")+'</p></div>':"")+
 '</div></details>'+
 '<details class="evo-boss-tile"><summary><span>▤</span><strong>Análises adicionais</strong><small>Registro, pausas e hábitos</small></summary><div class="evo-boss-tile-body">'+d.more.map(v=>'<details class="evo-boss-detail"><summary><span>'+E(v.title)+'</span><strong>'+E(v.evidence)+'</strong></summary><div><p>'+E(v.body)+'</p><p>'+E(v.action)+'</p></div></details>').join("")+'<p class="note">Vamos distinguir falta de registro de falta de execução.</p></div></details></div>'+
 '<div class="evo-boss-bottom"><button class="btn small ghost" data-s4="mentorStats">▥ Consultar estatísticas completas</button></div></section>';
}

function metric(label,value,subtitle){return '<div class="metric-card"><span>'+E(label)+'</span><strong>'+E(value)+'</strong>'+(subtitle?'<small>'+E(subtitle)+'</small>':"")+'</div>';}
function percent(value,total){return total?Math.round(value/total*100)+"%":"—";}
function dayReview(date){
 const snap=ev.closed[date]||capture(date),n=dailyCounts(snap),closed=isClosed(date),remaining=pendingDates(date);
 const unavailable=date>today();
 let content='<div class="hero-row"><div><div class="overline">FECHAMENTO DO DIA</div><h1>'+E(fmt(date,true))+'</h1><p class="kicker">'+(closed?"Registro finalizado e bloqueado para edição.":unavailable?"Um dia futuro não pode ser encerrado.":"Revise cada registro antes de tornar o dia definitivo.")+'</p></div><button class="btn small ghost" data-s4="backHome">← Voltar</button></div>';
 if(closed){
  content+='<div class="evo-alert evo-good">✓ Fechado em '+E(new Date(snap.confirmed).toLocaleString("pt-BR"))+'. Os registros desta data são somente leitura.</div>';
  content+='<section class="card"><div class="card-head"><h2>Balanço do dia</h2></div><p class="note">'+
   (n.foci?"Você concluiu "+n.doneFocus+" de "+n.foci+" foco(s). ":"Nenhum foco obrigatório foi registrado. ")+
   (n.plannedStudy?"Registrou "+minutes(snap.result.actualStudyMin)+" de tempo real em estudos; "+n.missingStudyTimes+" sessão(ões) sem tempo informado. ":"Não há sessões de estudo cadastradas. ")+
   (snap.pause?"A pausa foi registrada sem apagar as atividades planejadas.":"")+
   '</p><div class="row"><button class="btn small" data-s4="viewStats">Ver estatísticas</button>'+
   (lastStudyDayOfWeek(date)?'<button class="btn small primary" data-s4="viewStats">Balanço da semana</button>':"")+
   '</div></section>';
 }
 if(!closed&&remaining.length)content+='<div class="evo-alert evo-warning">Há '+remaining.length+' dia(s) anteriores aguardando fechamento. <button class="btn small" data-s4="batchReview">Revisar e finalizar em lote</button> <button class="btn small ghost" data-s4="reviewDate" data-date="'+A(remaining[0])+'">Primeiro dia</button></div>';
 content+=visualSummary(snap,closed);
 if(snap.pause)content+='<div class="evo-alert">☾ '+E(snap.pause.kind==="planejado"?"Descanso planejado":snap.pause.kind==="imprevisto"?"Pausa por imprevisto":"Descanso decidido no dia")+(snap.pause.reason?" — "+E(snap.pause.reason):"")+'</div>';
 content+='<section class="card"><div class="card-head"><h2>Revisão dos compromissos</h2>'+C.tag(n.unmarked+" sem conclusão")+'</div>'+(
 snap.activities.length?'<div class="review-lines">'+snap.activities.map(x=>reviewLine(x.title,x.status,x.estimatedMin,x.actualMin)).join("")+'</div>':'<p class="note">Nenhuma atividade cadastrada para este dia.</p>')+'</section>';
 if(!closed&&!unavailable)content+='<div class="evo-review-open"><button class="btn small primary" data-s4="openEditableDay" data-date="'+A(date)+'">Editar atividades e estudos deste dia</button><p class="note">Abra o dia, marque ou desmarque os registros e volte para finalizar. Você também pode sair sem confirmar a revisão.</p></div>';
 content+='<section class="card"><div class="card-head"><h2>Revisão dos estudos</h2>'+C.tag(n.missingStudyTimes+" tempos não informados")+'</div>'+(
 snap.studies.length?'<div class="review-lines">'+snap.studies.map((x,i)=>reviewStudyLine(x,i)).join("")+'</div>':'<p class="note">Nenhuma sessão de estudo cadastrada.</p>')+'</section>';
 if(!closed&&!unavailable&&date<today()){
 content+='<section class="card evo-confirm"><h2>Confirmar revisão</h2><p class="note">Atividades pendentes permanecerão pendentes ou sem registro; não serão inventadas conclusões. A tarefa secundária poderá continuar em dias futuros, mas esta fotografia do dia não poderá ser editada.</p><p class="note">Depois de finalizar, não será possível acrescentar, apagar, remanejar ou corrigir os registros desta data pela interface.</p><form id="s4-finalize"><input type="hidden" name="date" value="'+A(date)+'"><label class="checkline"><input type="checkbox" name="reviewed" required> Revisei atividades, horários, estudos e registros ausentes.</label><button class="btn primary" type="submit" disabled>Confirmar revisão</button></form></section>';
 }
 return content;
}
// Sessões permanecem identificáveis mesmo quando várias matérias se repetem.
function reviewStudyLine(x,i){
 const context=[x.discipline||"Matéria não informada",x.topic,x.cycle||x.area,x.method].filter(Boolean).join(" · ");
 return reviewLine("Sessão "+(i+1),x.status,x.plannedMin,x.actualMin,context);
}
function reviewLine(title,status,planned,actual,details=""){
 const st={done:"Concluído",progress:"Em andamento",pending:"Sem registro de conclusão",moved:"Remanejado",notdone:"Não realizado"};
 return '<div class="review-line"><div><strong>'+E(title)+'</strong>'+
 (details?'<span class="study-review-context">'+E(details)+'</span>':"")+
 '<small>'+E(st[status]||status)+' · previsto '+(planned!=null?minutes(planned):"não informado")+
 ' · real '+(actual!=null?minutes(actual):"não informado")+'</small></div>'+
 '<span class="dot-state '+(status==="done"?"done":status==="pending"?"muted":"")+'">'+(status==="done"?"✓":"·")+'</span></div>';
}
function chartDays(x){
 if(!x.days.length)return '<p class="note">Ainda não há registros para representar.</p>';
 const max=Math.max(60,...x.days.map(q=>q.studyMin));
 return '<div class="evo-chart">'+x.days.slice(-14).map(row=>'<div class="evo-bar-col" title="'+E(row.date)+': '+minutes(row.studyMin)+'"><div class="evo-bar">'+(row.studyMin?'<i style="height:'+Math.max(4,Math.round(row.studyMin/max*100))+'%"></i>':'<span class="evo-zero">·</span>')+'</div><small>'+E(String(Number(row.date.slice(-2))))+'</small></div>').join("")+'</div>';
}
function previousComparison(x){
 if(x.kind!=="week"&&x.kind!=="month"&&x.kind!=="year")return "";
 const old=x.kind==="week"?add(x.from,-7):x.kind==="month"?iso(new Date(parse(x.from).getFullYear(),parse(x.from).getMonth()-1,1,12)):(Number(x.from.slice(0,4))-1)+"-01-01";
 if(old<first())return "";
 const prior=periodData(x.kind,old);
 const a=x.count,b=prior.count;
 if(a.closed<5||b.closed<5||a.focus<5||b.focus<5)return "";
 const currentRate=Math.round(a.doneFocus/a.focus*100),previousRate=Math.round(b.doneFocus/b.focus*100);
 const message=currentRate===previousRate?"O cumprimento percentual permaneceu igual.":currentRate>previousRate?"O cumprimento percentual cresceu "+(currentRate-previousRate)+" ponto(s).":"O cumprimento percentual caiu "+(previousRate-currentRate)+" ponto(s).";
 return '<section class="card"><div class="card-head"><h2>Comparação com o período anterior</h2></div><div class="metrics-grid">'+
 metric("Anterior",previousRate+"%",b.doneFocus+"/"+b.focus+" focos")+
 metric("Atual",currentRate+"%",a.doneFocus+"/"+a.focus+" focos")+
 '</div><p class="note" style="margin-top:12px">'+E(message)+' Compare também a quantidade e a dificuldade dos compromissos; porcentagens isoladas não demonstram qualidade do estudo.</p></section>';
}

function mentorActivitySummary(x){
 const n=x.count,rows=[
  ["Focos do dia",n.doneFocus,n.focus],
  ["Sessões concluídas",n.studiesDone,null],
  ["Rotinas e hábitos",n.habitDone,n.habits],["Tarefas secundárias",n.tasksDone,n.tasks]
 ];
 const cards=rows.map(([name,done,total])=>{
  if(total===null)return '<div class="evo-boss-activity"><div><strong>'+E(name)+'</strong><span>'+done+'</span></div><small>'+(n.knownStudyMinutes?minutes(n.studyActualMin)+" de estudo registrado":"Sem duração registrada")+'</small></div>';
  const flexible=name==="Tarefas secundárias",pct=total?Math.round(done/total*100):null;
  const klass=flexible||pct===null?"neutral":pct>=75?"good":pct>=45?"mid":"bad";
  return '<div class="evo-boss-activity"><div><strong>'+E(name)+'</strong><span>'+done+' / '+total+'</span></div><div class="evo-boss-progress" role="img" aria-label="'+E(name+': '+(pct===null?'sem dados':pct+' por cento concluídos'))+'"><i class="'+klass+'" style="width:'+(pct||0)+'%"></i></div><small>'+(pct===null?"Sem compromissos no período":flexible?done+" concluídas · "+(total-done)+" sem conclusão registrada":pct+"% realizados")+'</small></div>';
 }).join("");
 const seen=Object.keys(ev.visitedDays||{}).filter(day=>day>=x.from&&day<=x.to&&day<=today()).length;
 const high=taskHistory(today(),true).filter(v=>v.priority==="high"&&!v.completed).length;
 return '<section class="card evo-boss-usage"><div class="card-head"><div><h2>Atividades e estudos</h2></div></div>'+
 '<div class="evo-boss-activity-grid">'+cards+'</div><div class="evo-boss-usage-foot"><span>◷ '+seen+' dia(s) com abertura registrada neste período</span><span>◉ '+high+' tarefa(s) de alta prioridade ainda pendente(s)</span></div>'+
 '<p class="note">Acompanhe o que você entregou e o que ainda precisa resolver.</p></section>';
}
function timeSeries(x){
 const map=new Map(x.days.map(d=>[d.date,d])),points=[];
 if(x.kind==="year"){
  for(let m=0;m<12;m++){const key=x.from.slice(0,4)+"-"+String(m+1).padStart(2,"0");if(key>today().slice(0,7))break;const rows=x.days.filter(d=>d.date.startsWith(key)),known=rows.filter(d=>d.studyKnown);points.push({label:key.slice(5)+"/"+key.slice(0,4),value:known.length?known.reduce((a,d)=>a+d.studyMin,0)/60:null,planned:rows.some(d=>d.studyPlannedMin!=null)?rows.reduce((a,d)=>a+Number(d.studyPlannedMin||0),0)/60:null});}
 }else for(let d=x.from;d<=x.to&&d<=today();d=add(d,1)){const v=map.get(d);points.push({label:d.slice(8)+"/"+d.slice(5,7),value:v?.studyKnown?v.studyMin/60:null,planned:v?.studyPlannedMin==null?null:v.studyPlannedMin/60});}
 return points;
}
// Shape-preserving cubic interpolation for display only. No values are added to the series.
function studyCurvePaths(pts,key,xpos,ypos){
 const nodes=pts.flatMap((p,i)=>Number.isFinite(p[key])?[{i,x:xpos(i),y:ypos(p[key])}]:[]);
 const fmt=n=>n.toFixed(2),point=n=>fmt(n.x)+" "+fmt(n.y);
 const slopes=nodes.slice(1).map((n,i)=>(n.y-nodes[i].y)/(n.x-nodes[i].x));
 const tangent=nodes.map((n,i)=>{
  if(nodes.length<2)return 0;
  if(i===0)return slopes[0];if(i===nodes.length-1)return slopes[i-1];
  const a=slopes[i-1],b=slopes[i];if(!a||!b||Math.sign(a)!==Math.sign(b))return 0;
  const h0=n.x-nodes[i-1].x,h1=nodes[i+1].x-n.x,w1=2*h1+h0,w2=h1+2*h0;
  return (w1+w2)/(w1/a+w2/b);
 });
 let path=nodes.length?"M"+point(nodes[0]):"",bridge="";
 for(let i=1;i<nodes.length;i++){
  const a=nodes[i-1],b=nodes[i],h=(b.x-a.x)/3,lo=Math.min(a.y,b.y),hi=Math.max(a.y,b.y);
  const clamp=y=>Math.max(lo,Math.min(hi,y));
  const curve="C"+fmt(a.x+h)+" "+fmt(clamp(a.y+h*tangent[i-1]))+" "+fmt(b.x-h)+" "+fmt(clamp(b.y-h*tangent[i]))+" "+point(b);
  if(b.i-a.i>1){bridge+="M"+point(a)+curve;path+="M"+point(b);}
  else path+=curve;
 }
 return {path,bridge};
}
function studyTrendChart(x,comparison=false){
 const pts=timeSeries(x),known=pts.some(p=>p.value!==null),planned=comparison&&pts.some(p=>p.planned!==null);
 if(!known&&!planned)return '<div class="orb-chart-empty" role="status"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 4v16h18M7 15l4-4 4 2 5-7"/></svg><strong>Sem registros de estudo neste período</strong><small>Quando houver tempo de estudo registrado, ele aparecerá aqui.</small></div>';
 const peak=Math.max(0,...pts.flatMap(p=>[p.value??0,comparison?(p.planned??0):0])),step=Math.max(.5,Math.ceil(peak/4)),max=step*4,left=47,right=675,top=20,bottom=172;
 const xpos=i=>pts.length===1?(left+right)/2:left+i*(right-left)/Math.max(1,pts.length-1),ypos=v=>bottom-v/max*(bottom-top);
 const labelHours=v=>v===null?"Sem registro":minutes(Math.round(v*60));
 let svg='<svg class="orb-study-trend" viewBox="0 0 700 210" role="img" aria-label="Evolução do tempo de estudo">';
 for(let i=0;i<=4;i++){const val=step*i,y=ypos(val);svg+='<line x1="'+left+'" x2="'+right+'" y1="'+y+'" y2="'+y+'" class="orb-chart-grid"/><text x="'+(left-8)+'" y="'+(y+4)+'" text-anchor="end">'+E(String(val).replace(".",","))+'h</text>';}
 svg+='<path d="M'+left+' '+top+'V'+bottom+'H'+right+'" class="orb-chart-axis"/>';
 for(const [key,klass] of (comparison?[["planned","planned"],["value","actual"]]:[["value","actual"]])){
  const {path,bridge}=studyCurvePaths(pts,key,xpos,ypos);
  if(bridge)svg+='<path d="'+bridge+'" class="orb-chart-bridge '+klass+'" aria-hidden="true"/>';
  if(path)svg+='<path d="'+path+'" class="orb-chart-line '+klass+'"/>';
  pts.forEach((p,i)=>{if(p[key]!==null)svg+='<circle cx="'+xpos(i)+'" cy="'+ypos(p[key])+'" r="'+(pts.length>16?2:3)+'" class="orb-chart-point '+klass+'"/>';});
 }
 const stride=Math.max(1,Math.ceil((pts.length-1)/6));
 pts.forEach((p,i)=>{if(i===0||i===pts.length-1||(i%stride===0&&pts.length-1-i>=stride*.65))svg+='<text x="'+xpos(i)+'" y="194" text-anchor="middle">'+E(p.label)+'</text>';});
 const span=pts.length>1?(right-left)/(pts.length-1):right-left;
 pts.forEach((p,i)=>{
  const px=xpos(i),start=pts.length===1?left:Math.max(left,px-span/2),end=pts.length===1?right:Math.min(right,px+span/2),tx=Math.max(left,Math.min(right-185,px-92));
  const desc=p.label+" · Realizado: "+labelHours(p.value)+(comparison?" · Planejado: "+labelHours(p.planned):"");
  svg+='<g class="orb-chart-hit" tabindex="0" role="img" aria-label="'+E(desc)+'"><rect class="orb-chart-hitbox" x="'+start+'" y="'+top+'" width="'+Math.max(1,end-start)+'" height="'+(bottom-top)+'"/><g class="orb-chart-tooltip" pointer-events="none"><line x1="'+px+'" x2="'+px+'" y1="'+top+'" y2="'+bottom+'" class="orb-chart-crosshair"/><rect x="'+tx+'" y="24" width="185" height="64" rx="8"/><text x="'+(tx+10)+'" y="40">'+E(p.label)+'</text><text class="actual" x="'+(tx+10)+'" y="59">Realizado: '+E(labelHours(p.value))+'</text>'+(comparison?'<text class="planned" x="'+(tx+10)+'" y="77">Planejado: '+E(labelHours(p.planned))+'</text>':"")+'</g></g>';
 });
 return '<div class="orb-chart-legend"><span class="actual">Realizado</span>'+(comparison?'<span class="planned">Planejado</span>':"")+'</div>'+svg+'</svg><p class="note">'+(!known?"Ainda não há tempo de estudo registrado. ":"")+'Traços suaves e finos ligam registros separados por dias sem dados; não representam horas registradas.</p>';
}
function overviewPeriod(x){
 const n=x.count,rate=focusRate(n),source=x.final?"Relatório definitivo":"Análise provisória",noData=x.days.length===0;
 let html='<div class="row-between"><div><div class="overline">EVOLUÇÃO · '+E(source.toUpperCase())+'</div><h2 style="margin:7px 0">'+E(fmt(x.from,false))+' — '+E(fmt(x.to,false))+'</h2></div><div class="row">'+C.tag(x.final?"Consolidado":"Provisório",x.final?"good":"warn")+'</div></div>';
 if(noData)return html+'<section class="card orb-chart-empty" role="status"><strong>Sem registros neste período</strong><small>Selecione outro período para consultar seu histórico.</small></section>';
 if(!x.final)html+='<p class="note">Período em andamento ou com registros ainda não finalizados.</p>';
 html+='<div class="metrics-grid">'+metric("Compromissos",rate==null?"—":rate+"",n.doneFocus+" de "+n.focus+" focos concluídos")+metric("Horas reais de estudo",n.knownStudyMinutes?minutes(n.studyActualMin):"—",n.daysWithStudy+" dias com registro")+metric("Sessões concluídas",String(n.studiesDone),n.daysWithStudy+" dias com tempo registrado")+metric("Descansos",n.rest+" planejado(s)",n.unplannedPauses+" pausa(s) extraordinária(s)")+'</div>';
 const until=x.to>today()?today():x.to;
 if(x.from<=until&&x.from>=first()){const data=mentorRows(x.from,until),grade=period==="week"?mentorWeek(referenceDate,null,true).score:periodGrade(x.from,until,data.rows,data.open,period);html+='<section class="card"><div class="row-between"><h2>'+(period==="week"?"Nota semanal":period==="day"?(data.open.has(x.from)?"Nota diária provisória":"Nota diária"):"Média das notas diárias")+'</h2><strong>'+(grade==null?"—":grade+"/100")+'</strong></div><small class="note">Avaliação independente da nota geral do Orientador.</small></section>';}
 html+=mentorActivitySummary(x);
 html+=previousComparison(x);
 html+='<section class="card evo-period-chart"><div class="card-head"><h2>Evolução do tempo de estudo</h2></div>'+studyTrendChart(x)+'</section>';
 
 if(ev.milestones.length)html+='<section class="card"><div class="card-head"><h2>Conquistas reais</h2></div><div class="evo-achievements">'+ev.milestones.slice(-5).reverse().map(m=>'<div class="evo-achievement"><span aria-hidden="true">✦</span><div><strong>'+E(m.title)+'</strong><small>Concedida uma única vez, com base em fechamentos completos de focos.</small></div></div>').join("")+'</div></section>';

 html+='<details class="card evo-extra"><summary>Mais indicadores</summary><div class="evo-rows">'+
 reportRow("Sessões concluídas",String(n.studiesDone))+
 reportRow("Média por dia com tempo registrado",n.daysWithStudy?minutes(n.studyActualMin/n.daysWithStudy):"—")+
 reportRow("Horas previstas de outras atividades",minutes(Math.max(0,n.plannedMin-x.days.reduce((sum,d)=>sum+Number(d.studyPlannedMin||0),0))))+
 reportRow("Rotinas concluídas",n.habitDone+" / "+n.habits)+
 reportRow("Pontualidade registrada",n.habitRecordedTimes?n.habitOnTime+"/"+n.habitRecordedTimes:"Não avaliada")+
 reportRow("Tarefas secundárias concluídas",String(n.tasksDone))+
 reportRow("Questões registradas",n.questions?n.correct+" acertos de "+n.questions+" respostas":"Sem resultados registrados")+
 reportRow("Qualidade percebida (autoavaliação)",n.qualityRated?(n.qualitySum/n.qualityRated).toFixed(1)+"/5 · "+n.qualityRated+" respostas":"Não informada")+
 reportRow("Tempo real de outras atividades",minutes(Math.max(0,n.actualMin-n.studyActualMin)))+
 reportRow("Dias efetivamente fechados",String(n.closed))+
 reportRow("Dias com compromissos abertos",String(n.open))+
 reportRow("Dias sem registros",String(n.unobserved))+
 '</div></details>';

 const areas=Object.entries(x.byArea).sort((a,b)=>b[1]-a[1]);
 const subjects=Object.entries(x.byDiscipline).sort((a,b)=>b[1]-a[1]);
 if(subjects.length)html+='<section class="card"><div class="card-head"><h2>Horas por matéria</h2></div><div class="evo-rows">'+subjects.map(([name,num])=>reportRow(E(name),minutes(num))).join("")+'</div></section>';
 if(areas.length)html+='<section class="card"><div class="card-head"><h2>Horas por área de estudo</h2></div><div class="evo-rows">'+areas.map(([name,num])=>reportRow(E(name),minutes(num))).join("")+'</div><p class="note">Uma matéria pode aparecer em várias áreas; suas horas pertencem apenas à área de cada sessão.</p></section>';
 html+='<details class="card evo-extra evo-period-chart"><summary>Planejamento de estudos</summary><div class="evo-rows">'+reportRow("Horas previstas",minutes(x.days.reduce((sum,d)=>sum+Number(d.studyPlannedMin||0),0)))+reportRow("Sessões concluídas / previstas",n.studiesDone+" / "+n.study)+reportRow("Sessões não realizadas",String(n.studiesNotDone))+reportRow("Sessões parciais",String(n.partial))+'</div>'+studyTrendChart(x,true)+'</details>';
 return html;
}
function reportRow(left,right){return '<div class="row-between evo-row"><span>'+left+'</span><strong>'+E(right)+'</strong></div>';}
function mentorPreferences(){
 const enabled=ev.settings.mentorEnabled!==false,notices=ev.settings.mentorNotices!==false;
 return '<section class="card pref-card s4-mentor-preferences"><div class="card-head"><h2>Orientador</h2>'+C.prefSwitch("s4-mentor-enabled","Ativar Orientador",enabled)+'</div>'+
 (enabled?'<div class="s4-mentor-hero" style="--boss-color:'+bossColors[mentorTone()]+'"><div class="s4-current-boss">'+'<button type="button" class="s4-boss-trigger" data-s4="bossPicker" aria-label="Alterar orientador" style="--boss-color:'+bossColors[mentorTone()]+'">'+bossRobot(mentorTone())+'<span class="s4-mentor-identity-copy"><small>Seu orientador</small><strong>'+E(bossNames[mentorTone()])+'</strong><span>'+E(bossIntro[mentorTone()][0])+'</span><small class="s4-mentor-change">Alterar orientador ›</small></span></button>'+'</div><details class="s4-hero-intro"><summary>Conheça meu método</summary><p>'+E(bossIntro[mentorTone()][1])+'</p></details></div>'+mentorBackstage()+seasonalMentor()+'<div class="s4-mentor-settings"><h3>Acompanhamento</h3>'+C.prefRow("Sugestões de personalidade",C.prefSwitch("s4-bossSuggestions","Sugestões de personalidade",ev.settings.bossSuggestions!==false))+'<details class="pref-details"><summary>Efeitos do Implacável</summary><div class="pref-detail-body">'+C.prefRow("Ambientação do Implacável",C.prefSelect("s4-bossAmbient",[["normal","Normal"],["subtle","Destaque discreto"],["red","Destaque localizado"]],ev.settings.bossAmbient||"red","Ambientação do Implacável"))+C.prefRow("Efeitos especiais",C.prefSwitch("s4-bossEffects","Efeitos especiais",ev.settings.bossEffects!==false))+C.prefRow("Som de ativação",C.prefSwitch("s4-bossSound","Som de ativação",ev.settings.bossSound!==false))+C.prefRow("Trilha durante o estudo",C.prefSwitch("s4-bossTrack","Trilha durante o estudo",ev.settings.bossTrack===true))+C.prefRow("Sons de intervenção",C.prefSwitch("s4-bossInterventionSound","Sons de intervenção",ev.settings.bossInterventionSound!==false))+'</div></details>'+(bossOperation()?'<p class="note">Compromisso Implacável até '+E(fmt(bossOperation().end,false))+'. <button class="btn small ghost" data-s4="bossLeavePrompt">Encerrar</button></p>':"")+bossSuggestion()+
 '<details class="pref-details"><summary>Avaliações avançadas</summary><div class="pref-detail-body"><div class="s4-mode-options">'+[["current","Perspectiva atual","Todo o histórico sob os critérios do Orientador atual."],["historical","Perspectiva histórica","Conserva as avaliações originais de cada época."]].map(([id,title,desc])=>'<button type="button" class="s4-mode-option" data-s4="evaluationMode" data-mode="'+id+'" aria-pressed="'+(evaluationMode()===id)+'"><strong>'+title+'</strong><small>'+desc+'</small></button>').join("")+'</div></div></details>'+C.prefRow("Avisos discretos",C.prefSwitch("s4-mentor-notices","Avisos discretos",notices))+
 (notices?C.prefRow("Frequência",C.prefSelect("s4-mentor-interval",[3,7,14,30].map(n=>[n,n+" dias"]),Number(ev.settings.mentorInterval||7),"Frequência")):"")+"</div>":"")+
 C.prefRow("Lembretes de estatísticas",C.prefSwitch("s4-reminders","Lembretes de estatísticas",ev.settings.reminders!==false))+storyAdvanced()+'</section>';
}
function viewEvolution(){
 const heading='<div class="hero-row"><div><h1>'+ (evolutionSection==="mentor"?"Orientador":evolutionSection==="timing"?"Cronômetro":"Estatísticas")+'</h1></div><button class="btn small" data-s4="reviewDate" data-date="'+A(state.date)+'">Fechar dia</button></div>';
 if(evolutionSection==="mentor")return heading+mentorPanel().replace("nas preferências abaixo.","em Preferências → Orientador.");
 if(evolutionSection==="timing")return heading;
 const current=periodData(period,referenceDate);
 return heading+'<section class="card evo-boss-stat-panel" id="evo-boss-statistics"><div class="evo-statistics-area">'+
 '<div class="evo-toolbar"><div class="tab-line">'+[["day","Dia"],["week","Semana"],["month","Mês"],["year","Ano"]].map(([key,label])=>'<button class="tab '+(period===key?"active":"")+'" data-s4="period" data-period="'+key+'">'+label+'</button>').join("")+'</div><div class="row"><button class="btn small ghost" data-s4="prevPeriod">‹</button><button class="btn small" data-s4="currentPeriod">Atual</button><button class="btn small ghost" data-s4="nextPeriod">›</button></div></div>'+
 overviewPeriod(current)+'</div></section>';
}
function yesterday(){return add(today(),-1);}
function lastStudyDayOfWeek(d){
 const weekEnd=periodEnd("week",d);
 if(d===weekEnd)return true;
 for(let j=add(d,1);j<=weekEnd;j=add(j,1)){
  if(C.resolveAvailability(j)?.mode!=="rest")return false;
 }
 return true;
}
function reminderEligible(){
 if(ev.settings.reminders===false||!ev.closed||!Object.keys(ev.closed).length)return false;
 const latest=Object.values(ev.closed).sort((a,b)=>b.date.localeCompare(a.date))[0];
 if(!latest)return false;
 const statsDate=dateOnly(ev.lastStatsView);
 const dismissed=dateOnly(ev.lastReminderDismissed);
 const ageSinceViewed=statsDate?(parse(today())-parse(statsDate))/86400000:99;
 const ageSinceDismiss=dismissed?(parse(today())-parse(dismissed))/86400000:99;
 const closedSinceView=Object.keys(ev.closed).filter(d=>!statsDate||d>statsDate).length;
 return ageSinceViewed>=7&&ageSinceDismiss>=7&&closedSinceView>=3;
}
function homeDecor(base){
 if(!C.availabilityReady())return base;
 const date=state.date,closed=ev.closed[date],pending=pendingDates();
 if(date<=today()&&!ev.visitedDays[date]){ev.visitedDays[date]=true;C.save();}
 let upper="";
 if(pending.length&&date===today())upper+='<div class="evo-alert evo-warning"><strong>Fechamento pendente</strong><span> Há '+pending.length+' dia(s) anteriores com planejamento ou registros. Você pode revisar e finalizar tudo de uma vez.</span><button class="btn small" data-s4="batchReview">Revisar e finalizar em lote</button><button class="btn small ghost" data-s4="reviewDate" data-date="'+A(pending[0])+'">Ver primeiro dia</button></div>';
 if(closed){
   return '<section class="hero-row"><div><div class="overline">REGISTRO DEFINITIVO</div><h1>'+E(fmt(date,true))+'</h1><p class="kicker">Histórico somente leitura; os dados abaixo foram preservados no fechamento.</p></div><div class="row">'+C.dateNavigator()+(date!==today()?'<button class="btn small ghost" data-action="goToday">Hoje</button>':"")+'<button class="btn small" data-s4="reviewDate" data-date="'+A(date)+'">Relatório diário</button></div></section>'+
  '<div class="evo-alert evo-good">✓ Dia finalizado. Os resultados mostrados pertencem ao registro preservado no fechamento.</div>'+
  visualSummary(closed,true)+
  '<section class="card"><h2 class="section-title">Atividades registradas</h2><div class="review-lines">'+(closed.activities.map(x=>reviewLine(x.title,x.status,x.estimatedMin,x.actualMin)).join("")||'<p class="note">Sem atividades.</p>')+'</div></section>'+
  '<section class="card"><h2 class="section-title">Estudos registrados</h2><div class="review-lines">'+(closed.studies.map((x,i)=>reviewStudyLine(x,i)).join("")||'<p class="note">Sem sessões.</p>')+'</div></section>';
 }
 if(date>today())return base;
 if(dayState(date)==="awaitingReview")upper+='<div class="evo-alert evo-warning"><strong>Dia encerrado · aguardando revisão</strong><span>Confira os registros antes de torná-los definitivos.</span><button class="btn small primary" data-s4="reviewDate" data-date="'+A(date)+'">Revisar dia</button></div>';
 const miniWeek=ev.settings.mentorEnabled===false&&lastStudyDayOfWeek(date)?'<div class="evo-alert"><span>Último dia de estudos previsto na semana. O balanço semanal já pode ser consultado como prévia; será definitivo após fechar os dias restantes.</span><button class="btn small" data-s4="viewStats">Ver semana</button></div>':"";
 const remind=ev.settings.mentorEnabled===false&&reminderEligible()?'<div class="evo-alert evo-reminder"><span>Seu desempenho merece uma revisão. Há novos registros para analisar.</span><button class="btn small" data-s4="viewStats">Ver estatísticas</button><button class="btn small ghost" data-s4="dismissReminder">Depois</button><button class="btn small ghost" data-s4="disableReminder">Desativar</button></div>':"";
 return upper+base+mentorNotice()+remind+miniWeek;
}
function profileDecor(base){return base;}
function overviewMini(){
 const closed=Object.keys(ev.closed);
 return '<div class="row"><span class="status">'+closed.length+' dia(s) finalizado(s)</span><span class="status">'+pendingDates().length+' fechamento(s) pendente(s)</span><span class="status">'+ev.milestones.length+' conquista(s) fundamentada(s)</span></div>';
}
function calendarDecor(base){
 if(!isClosed(state.date))return base;
 // Nunca mostrar edição da data já finalizada: o resumo imutável é exibido no lugar do planejamento.
 const marker='<section class="card board">';
 const pos=base.indexOf(marker);
 const firstSection=pos<0?base:base.slice(0,pos);
 const snapshot=ev.closed[state.date];
 if(!snapshot)return base;
 return firstSection.replace(/<button[^>]*data-s2="pause"[^>]*>[\s\S]*?<\/button>/g,"")+'<section class="card"><div class="card-head"><h2>Dia finalizado · somente leitura</h2><button class="btn small" data-s4="reviewDate" data-date="'+A(state.date)+'">Ver relatório</button></div><p class="note">Planejamento e resultados preservados no momento do fechamento.</p><div class="review-lines">'+snapshot.activities.map(x=>reviewLine(x.title,x.status,x.estimatedMin,x.actualMin)).join("")+snapshot.studies.map(x=>reviewLine(x.discipline,x.status,x.plannedMin,x.actualMin)).join("")+'</div></section>';
}
function decorate(route,base){
 const backstageArea=backstageSection(route);
 if(backstageArea==="about")return base+aboutBackstage();
 if(route==="configuracoes"&&C.preferenceSection==="appearance")return base+'<section class="card pref-card">'+seasonalPreferences()+'</section>';
 if(route==="inicio")return homeDecor(base);
 if(route==="perfil")return profileDecor(base);
 if(route==="planejamento")return calendarDecor(base);
 if(route==="evolucao"){if(evolutionSection==="mentor"&&ev.settings.mentorEnabled!==false&&ev.mentor.reviewDay!==today())markViewed();return viewEvolution();}
 if(route==="configuracoes"&&C.preferenceSection==="mentor")return base+mentorPreferences();
 if(route==="fechamento")return dayReview(state.date);
 return base;
}
function markViewed(){
 const analysis=mentorAnalysis(),day=today();ev.mentor.issueHistory||={};
 if(ev.mentor.reviewDay!==day){
  const memory=ev.mentor.issueHistory;
  for(const a of analysis.items.filter(i=>i.tone==="warning")){
   const old=memory[a.key];memory[a.key]={first:old?.active?old.first:day,last:day,active:true,count:(old?.count||0)+1};
  }
  for(const a of analysis.items.filter(i=>i.key.startsWith("recovery-"))){const old=memory[a.key.slice(9)];if(old)old.active=false;}
  ev.mentor.previousReview=ev.mentor.lastReview||null;ev.mentor.lastReview={studyActualMin:periodData("week",day).count.studyActualMin,at:now()};ev.mentor.reviewDay=day;
 }
 ev.lastStatsView=now();ev.mentor.lastViewed=now();ev.mentor.lastReadSignature=analysis.digest;ev.mentor.dismissedSignature="";ev.mentor.snoozeUntil="";mentorOptionsOpen=false;C.save();
}
function goView(section="mentor"){evolutionSection=section;if(section!=="timing"){period="week";referenceDate=state.date;}if(section!=="timing")markViewed();C.go("evolucao");}
function confirmSubmit(data){
 if(!data.has("reviewed"))throw Error("Confirme a revisão dos registros.");
 const date=String(data.get("date")||"");
 finalize(date);
 showFinishedFeedback([date]);window.OrbitaStage7?.inspect?.playEffect?.("day");
}
const actions={
 bossResetStory(){C.openModal("Redefinir memória",'<p>Somente os diálogos e encontros dos personagens serão reiniciados. Seus dados acadêmicos e orientador ativo não mudarão.</p>','<button class="btn ghost" data-action="closeModal">Cancelar</button><button class="btn danger" data-s4="bossResetStoryConfirm">Redefinir</button>');},
 bossResetStoryConfirm(){C.closeModal();resetStory();backstageSwitch={id:"reset-story",lines:[["gentle","Espera... Vamos esquecer tudo?"],["firm","Somente nossas interações. Os registros acadêmicos continuam intactos."],["strict","O trabalho realizado permanece."],["hard","Memória reiniciada. Responsabilidades preservadas."],["gentle","Olá! Prazer em conhecer vocês!"],["hard","Já começamos."]]};C.render();},
 commandFrame(b){const id=b.dataset.frame;if(id&&!ev.mentor.commandRewards?.[id])return;ev.settings.commandFrame=id;C.save();C.render();},
 commandAccept(){const event=commandPending;commandPending=null;if(!event||event.kind!=="offensive"||!hardActive()||state.date!==today()||isClosed(today())||state.timing?.active)return;const snap=capture(today()),capacity=studyCapacity(snap);if(capacity==null||snap.plan.totalMin+event.extra>snap.availableMin||snap.plan.studyMin+event.extra>capacity){C.closeModal();C.notify("O planejamento mudou. Preserve a disponibilidade registrada.");return;}C.closeModal();bossFlare("É GUERRA!");if(ev.settings.bossInterventionSound!==false)window.OrbitaStage7?.inspect?.bossCue?.(true);window.OrbitaStage3?.inspect?.commandSession?.(today(),event.extra);},
 evaluationMode(b){const v=b.dataset.mode;if(!["current","historical"].includes(v)||v===evaluationMode())return;ev.settings.evaluationMode=v;C.save();C.render();C.notify("Perspectiva de avaliação atualizada.");},
 bossPicker(){bossPicker()},
 bossChoose(b){const p=b.dataset.profile;if(!profileValid(p))return;C.closeModal();requestBoss(p);},
 bossNext(){if(admission&&admission.step<2)admissionView(admission.step+1,admission.operation)},
 bossAccept(){if(!admission||admission.step!==2||!["one","two","three"].every(k=>$("s4-boss-term-"+k)?.checked))throw Error("Confirme todos os compromissos.");const op=admission.operation;admission=null;ev.mentor.hardAdmitted=now();backstageState().hardSeen=true;saveBackstage();C.closeModal();setBoss("hard",{operation:op});bossActivation();if(!op&&bossRecurring())showBossChallenge();},
 bossChallenge(){admissionView(0,true)},
 bossLeavePrompt(){requestBoss(bossOperation()?.previous||"strict")},
 bossLeave(b){if(!profileValid(b.dataset.profile)||b.dataset.profile==="hard")return;C.closeModal();ev.mentor.lastHardExit=today();setBoss(b.dataset.profile)},
 bossDismiss(){ev.mentor.suggestionDismissed=today();C.save();C.render()},
 bossSuggested(b){if(b.dataset.profile==="hard")admissionView(0,true);else requestBoss(b.dataset.profile)},

 batchReview(){batchReview()},
 batchDay(b){dayDetailInBatch(b.dataset.date)},
 markActivity(b){
  const date=b.dataset.date,id=b.dataset.id,status=b.dataset.status;
  if(isClosed(date))throw Error("Dia finalizado, sem edição.");
  S2.quickRecord(id,date,status);
  dayDetailInBatch(date);
 },
 editActivity(b){actions.openEditableDay(b)},
 editStudy(b){actions.openEditableDay(b)},
 openEditableDay(b){
  const date=b.dataset.date;
  if(!validDate(date)||isClosed(date))throw Error("Esta data não está aberta para edição.");
  C.closeModal();state.date=date;C.save();C.go("inicio");
  C.notify("Revise os registros deste dia. Depois, selecione Revisar dia.");
 },
 feedbackNext(b){showFinishedFeedback(feedbackDates,Number(b.dataset.index)||0)},
 reviewDate(b){const date=b.dataset.date||state.date;if(date<first()||!validDate(date))return;state.date=date;C.save();C.go("fechamento");},
 backHome(){C.go("inicio")},
 backProfile(){C.go("perfil")},
 viewStats(){goView("stats")},
 viewTiming(){goView("timing")},
 mentorOpen(){mentorConsult=null;goView()},
 mentorConsult(b){const kind=b.dataset.period;if(!["day","week","month","year","all"].includes(kind))return;const from=kind==="all"?first():periodStart(kind,today());mentorConsult={from:from<first()?first():from,to:today(),kind};renderMentorConsult();},
 mentorQuick(){
  mentorConsult=null;
  if(document.querySelector?.("#view .evo-boss")){markViewed();document.querySelector("#view .evo-boss")?.scrollIntoView?.({block:"start"});return;}
  markViewed();C.render();C.openModal("Conversar com Orientador",'<div id="s4-mentor-quick">'+mentorPanel()+'</div>');
 },
 mentorStats(){if(document.getElementById?.("s4-mentor-quick"))C.closeModal();goView("stats");},
 mentorAcceptGoal(){const d=mentorVisualData(),target=Number(mentorDraftTarget===null?d.proposal??60:mentorDraftTarget);if(!Number.isInteger(target)||target<0||target>100)return C.notify("Meta inválida.");const start=add(periodStart("week",today()),7);ev.mentor.goal={target,weekStart:start,weekEnd:add(start,6),createdAt:now(),suggested:d.proposal,baseline:d.previous.score,scoringVersion:5,profile:mentorTone()};mentorDraftTarget=target;C.save();C.render();C.notify("Compromisso semanal registrado. O Orientador vai cobrar o resultado.");const quick=document.getElementById?.("s4-mentor-quick");if(quick)quick.innerHTML=mentorPanel();},
 mentorOptions(){mentorOptionsOpen=!mentorOptionsOpen;C.render()},
 mentorSnooze(b){const min=Number(b.dataset.min);if(![10,15,1440].includes(min))return;const until=min===1440?new Date(new Date().setHours(23,59,59,999)):new Date(Date.now()+min*60000);ev.mentor.snoozeUntil=until.toISOString();ev.mentor.lastDelivery=now();mentorOptionsOpen=false;C.save();C.render()},
 mentorDismiss(){ev.mentor.lastDelivery=now();mentorOptionsOpen=false;C.save();C.render()},
 mentorDisableNotices(){ev.settings.mentorNotices=false;mentorOptionsOpen=false;C.save();C.render()},
 period(b){statsExpanded=true;period=b.dataset.period;C.render()},
 prevPeriod(){statsExpanded=true;referenceDate=period==="day"?add(referenceDate,-1):period==="week"?add(referenceDate,-7):period==="month"?iso(new Date(parse(referenceDate).getFullYear(),parse(referenceDate).getMonth()-1,1,12)):referenceDate.slice(0,4)-1+"-01-01";if(referenceDate<first())referenceDate=first();C.render()},
 nextPeriod(){statsExpanded=true;referenceDate=period==="day"?add(referenceDate,1):period==="week"?add(referenceDate,7):period==="month"?iso(new Date(parse(referenceDate).getFullYear(),parse(referenceDate).getMonth()+1,1,12)):(Number(referenceDate.slice(0,4))+1)+"-01-01";C.render()},
 currentPeriod(){statsExpanded=true;referenceDate=today();C.render()},
 dismissReminder(){ev.lastReminderDismissed=now();C.save();C.render()},
 disableReminder(){ev.settings.reminders=false;C.save();C.render()}
};
document.addEventListener("click",event=>{
 const b=event.target.closest("[data-s4]");if(!b)return;
 event.preventDefault();try{actions[b.dataset.s4]?.(b);}catch(err){C.notify(err.message||"Erro ao consultar dados.");}
});
document.addEventListener("submit",event=>{
 const id=event.target?.getAttribute?.("id")||event.target?.id;
 if(id==="s4-consult-form"){event.preventDefault();try{const d=new FormData(event.target),from=String(d.get("from")),to=String(d.get("to"));mentorPeriod(from,to);mentorConsult={from,to,kind:"custom"};renderMentorConsult();}catch(err){C.notify(err.message);}return;}
 if(!["s4-finalize","s4-batch-finalize"].includes(id))return;
 event.preventDefault();try{
  const data=new FormData(event.target);
  if(id==="s4-batch-finalize"){if(!data.has("reviewed"))throw Error("Confirme a revisão do lote.");finalizeBatch();}
  else confirmSubmit(data);
 }catch(err){C.notify(err.message||"Confira a confirmação.");}
});
function updateMentorTarget(input){
 const n=Number(input.value);if(!Number.isFinite(n))return;
 mentorDraftTarget=Math.max(0,Math.min(100,Math.round(n)));
 const v=$("s4-mentor-target-value");if(v)v.textContent=mentorDraftTarget+"%";
 input.style?.setProperty?.("--mentor-progress",mentorDraftTarget+"%");input.setAttribute?.("aria-valuetext",mentorDraftTarget+"%");
}
document.addEventListener("input",event=>{if(event.target?.id==="s4-mentor-target")updateMentorTarget(event.target);});
document.addEventListener("change",event=>{
 const seasonalId=event.target.id?.match(/^s4-seasonal-(enabled|labels|theme|effects|voices|hard)$/);
 if(seasonalId){state.settings||={};state.settings.seasonal={...state.settings.seasonal,[seasonalId[1]]:event.target.checked};C.save();C.render();const current=$("s4-seasonal-"+seasonalId[1]);if(current?.closest){const details=current.closest("details");if(details)details.open=true;}return;}
 if(event.target.name==="reviewed"&&event.target.form?.id==="s4-finalize"){const form=event.target.form,button=form.querySelector("button[type=submit]");if(button)button.disabled=!event.target.checked||pendingDates(form.elements.date.value).length>0;}
 if(event.target.id==="s4-mentor-enabled"){ev.settings.mentorEnabled=event.target.checked;C.save();C.render();}
 if(event.target.id==="s4-mentor-notices"){ev.settings.mentorNotices=event.target.checked;C.save();C.render();}
 if(event.target.id==="s4-mentor-target")updateMentorTarget(event.target);
 if(event.target.id==="s4-bossVoice"&&mentorTone()!=="hard"&&["default","gentle","firm","strict"].includes(event.target.value)){ev.settings.bossVoice={...ev.settings.bossVoice,[mentorTone()]:event.target.value};C.save();C.render();let d=$("s4-bossVoice")?.closest?.("details");while(d){d.open=true;d=d.parentElement?.closest?.("details");}}
 if(event.target.id==="s4-tone"&&profileValid(event.target.value)){const next=event.target.value;event.target.value=mentorTone();requestBoss(next);}
 if(event.target.id==="s4-bossAmbient"&&["normal","subtle","red"].includes(event.target.value)){ev.settings.bossAmbient=event.target.value;C.save();C.render();bossAppearance();}
 if(["s4-bossSuggestions","s4-bossEffects","s4-bossSound","s4-bossTrack","s4-bossInterventionSound"].includes(event.target.id)){ev.settings[event.target.id.slice(3)]=event.target.checked;C.save();C.render();window.OrbitaStage7?.inspect?.syncBossTrack?.();}
 if(event.target.id==="s4-mentor-interval"){ev.settings.mentorInterval=Number(event.target.value)||7;C.save();C.render();}
 if(event.target.id==="s4-reminders"){ev.settings.reminders=event.target.checked;C.save();C.render();}
});
window.OrbitaStage4={decorate,section:()=>evolutionSection,afterRender(route){
 bossAppearance();seasonalHome(route);
 if(route==="configuracoes"&&C.preferenceSection==="mentor"){
  const current=weeklyBackstage(),m=backstageState(),tab=document.querySelector?.('[data-pref-section="about"]');
  if(tab&&m.seenWeek!==current.week&&(!m.seenWeek||current.index%3===0)){
   tab.classList?.add?.("s4-backstage-tab-new");tab.setAttribute?.("aria-label","Sobre — conversa nova nos bastidores");
  }
 }
 const unread=mentorUnreadCount();
 const showBadge=unread>0&&ev.settings.mentorNotices!==false;
 const badge=document.getElementById?.("s4-mentor-top-badge");
 if(badge){badge.hidden=!showBadge;badge.textContent=showBadge?String(unread):"";badge.title=showBadge?"Consultar o Orientador":"";}
 for(const node of document.querySelectorAll?.('[data-nav="perfil"]')||[]){
  const previous=node.querySelector?.(".evo-mentor-badge");
  if(!showBadge){previous?.remove?.();continue;}
  if(!previous&&node.insertAdjacentHTML)node.insertAdjacentHTML("beforeend",'<span class="evo-mentor-badge" title="Consultar o Orientador" aria-label="Consultar o Orientador">'+unread+'</span>');
  else if(previous){previous.textContent=String(unread);previous.title="Consultar o Orientador";}
 }
},inspect:{get model(){return ev},seasonal:{dates:seasonalDates,easter:easterDate,options:seasonalOptions,conversation:seasonalConversation,home:seasonalHome,resetStory,storyEncounter},backstage:{library:backstageLibrary,visits:backstageVisits,picker:backstagePicker,admission:backstageAdmission,intro:bossIntro,choose:chooseBackstage,weekly:weeklyBackstage,visit:backstageVisit,chat:backstageChat,transition:transitionBackstage,section:backstageSection},bossAppearance,bossFlare,hardActive,bossRobot,comparisonRows,commandCandidate,commandEventTick,awardCommandReward,frameChoice,frameOptions,selectQuote,rememberQuote,quoteCount:()=>allMentorQuotes.length,evaluationMode,originalRating,currentRating,displayRating,periodGrade,setBoss,requestBoss,profileForDate,datedRating,bossRecurring,recommendBoss,finishBossOperation,reviewTone,visualSummary,studyCredit,dailyModel,habitPattern,habitContext,studyTrend,assessTasks,mentorWeek,mentorOverall,mentorRows,mentorPeriod,restContext,mentorVisualData,mentorCommunication,weeklyStudyInsights,loadAssessment,taskAssessment,habitAssessment,capture,finalize,isClosed,dayState,dailyCounts,periodData,timeSeries,studyTrendChart,pendingDates,dayHasMovement,finalizeBatch,sampleLevel,guidance,mentorAnalysis,mentorUnread,mentorUnreadCount,mentorNoticeEligible,mentorPanel,reminderEligible,lastStudyDayOfWeek,actions}};
finishBossOperation();
C.render();
})();