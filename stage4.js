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
const statsKinds=["day","week","month","quarter","year","all","custom"],statsLengths={day:1,week:7,month:30,quarter:90,year:365};
function statsPrefs(){const p=state.settings?.statistics||{};return {period:statsKinds.includes(p.period)?p.period:"week",mode:p.mode==="calendar"?"calendar":"rolling",from:p.from,to:p.to,includeRest:p.includeRest!==false};}
function statsSave(patch){state.settings||={};state.settings.statistics={...state.settings.statistics,...patch};C.save();}
let period=statsPrefs().period,referenceDate=today(),showDetails=false;
function statsBounds(kind,date,mode="rolling",custom={}){
 const now=today(),anchor=date>now?now:date;
 if(kind==="all")return {from:first(),to:now};
 if(kind==="custom"){const to=validDate(custom.to)&&custom.to<=now&&custom.to>=first()?custom.to:now;const from=validDate(custom.from)&&custom.from>=first()&&custom.from<=to?custom.from:first();return {from,to};}
 if(mode==="calendar"){const d=parse(anchor),from=kind==="quarter"?iso(new Date(d.getFullYear(),Math.floor(d.getMonth()/3)*3,1,12)):periodStart(kind,anchor),end=kind==="quarter"?iso(new Date(d.getFullYear(),Math.floor(d.getMonth()/3)*3+3,0,12)):periodEnd(kind,anchor);return {from,to:end>now?now:end};}
 return {from:add(anchor,1-(statsLengths[kind]||7)),to:anchor};
}
function statsData(kind,date){const prefs=statsPrefs(),b=statsBounds(kind,date,prefs.mode,prefs),x=periodData(kind,date,true,b);return {...x,from:b.from,to:b.to,mode:prefs.mode,stats:true,includeRest:prefs.includeRest};}
function statsShift(direction){
 if(period==="all"||period==="custom")return;
 const prefs=statsPrefs(),b=statsBounds(period,referenceDate,prefs.mode,prefs);let next;
 if(prefs.mode==="rolling")next=add(referenceDate,direction*(statsLengths[period]||7));
 else if(direction<0)next=add(b.from,-1);
 else if(period==="day"||period==="week")next=add(b.from,statsLengths[period]);
 else {const d=parse(b.from),n=period==="month"?1:period==="quarter"?3:12;next=iso(new Date(d.getFullYear(),d.getMonth()+n,1,12));}
 referenceDate=next<first()?first():next>today()?today():next;C.render();
}
function dayAvailability(date){const a=C.resolveAvailability(date);return a?clone(a):null;}
function pauseInfo(date){const p1=p.dayPauses[date];if(p1)return clone(p1);const a=C.resolveAvailability(date);return a?.mode==="rest"?{kind:"planejado",reason:"Descanso habitual",registeredAt:null}:null;}
function evaluationRows(date){const rows=S2.allOn(date),ids=new Set(rows.map(x=>x.id));return [...rows,...(window.OrbitaAgenda?.inspect?.evidenceRows(date)||[]).filter(x=>!ids.has(x.id))];}
function rowsToday(date){
 return evaluationRows(date).filter(x=>!(x.type==="task"&&x.sourceDate&&x.sourceDate!==date&&x.status!=="done"&&x.dueDate!==date));
}
/* Retificação de duração: histórico independente da fotografia definitiva. */
const correctionReasons={timer:"Cronômetro esquecido",bug:"Falha no aplicativo",manual:"Registro incorreto",unknown:"Tempo real desconhecido"};
function correctionIndex(){
 const index=new Map();
 for(const e of ev.events||[]){
  if(e.kind!=="study_duration_correction"||typeof e.date!=="string"||typeof e.sessionId!=="string"||typeof e.at!=="string"||typeof e.id!=="string")continue;
  if(!e.reverted&&e.minutes!==null&&(!Number.isInteger(e.minutes)||e.minutes<0||e.minutes>1440))continue;
  const key=e.date+"@"+e.sessionId,p=index.get(key);
  if(!p||e.at>p.at||e.at===p.at&&e.id>p.id)index.set(key,e);
 }return index;
}
function studyCorrection(date,id,index=correctionIndex()){const c=index.get(date+"@"+id);return c&&!c.reverted?c:null;}
function effectiveStudy(x,date=x.date,index=correctionIndex()){const c=studyCorrection(date,x.id,index);return c?{...x,actualMin:c.minutes,durationCorrected:true}:x;}
function correctedSnapshot(snap,index=correctionIndex()){
 if(!snap?.studies?.some(x=>studyCorrection(snap.date,x.id,index)))return snap;
 const list=snap.studies.map(x=>effectiveStudy(x,snap.date,index));
 return {...snap,studies:list,result:{...snap.result,actualStudyMin:list.reduce((n,x)=>n+Number(x.actualMin||0),0),recordedStudies:list.filter(x=>x.actualMin!=null).length}};
}
function rawStudy(date,id){const frozen=ev.closed[date];return frozen?(frozen.studies||[]).find(x=>x.id===id):(studies.sessions||[]).find(x=>x.id===id&&x.date===date&&!x.archived);}
function writeStudyCorrection(date,id,value,reason,reverted=false){
 if(!validDate(date)||date<first()||date>=today())throw Error("Selecione uma sessão de um dia anterior.");
 if(state.timing?.active?.sessionId===id)throw Error("Encerre o cronômetro antes de corrigir.");
 const x=rawStudy(date,id),prior=studyCorrection(date,id);
 if(!x||x.actualMin==null&&!prior)throw Error("Não há duração registrada para corrigir.");
 if(reverted&&!prior)throw Error("Não há retificação para desfazer.");
 if(!reverted&&(!Object.hasOwn(correctionReasons,reason)||value!==null&&(!Number.isInteger(value)||value<0||value>1440)||(reason==="unknown")!==(value===null)))throw Error("Confira a duração e o motivo.");
 const history=ev.events||[],latest=correctionIndex().get(date+"@"+id),clock=Date.parse(now()),previous=Date.parse(latest?.at||""),stamp=new Date(Math.max(clock,Number.isFinite(previous)?previous+1:clock)).toISOString(),event={kind:"study_duration_correction",id:stamp+"-"+Math.random().toString(36).slice(2),at:stamp,date,sessionId:id,original:x.actualMin??null,minutes:reverted?null:value,reason:reverted?"undo":reason,reverted};
 ev.events=[...history,event];if(C.save()===false){ev.events=history;throw Error("Não foi possível salvar a retificação.");}return event;
}
function correctionRows(){
 const index=correctionIndex(),frozen=Object.values(ev.closed||{}).flatMap(s=>(s.studies||[]).map(x=>({...x,date:s.date}))),open=(studies.sessions||[]).filter(x=>!x.archived&&!ev.closed[x.date]);
 const entries=[...frozen,...open].filter(x=>x.date>=first()&&x.date<=today()&&(x.actualMin!=null||["done","progress","notdone"].includes(x.status)||x.actualTime||x.timing||state.timing?.records?.[x.id]));
 const totals=new Map();for(const x of entries){const v=effectiveStudy(x,x.date,index).actualMin;totals.set(x.date,(totals.get(x.date)||0)+Number(v||0));}
 return entries.map(x=>{const c=studyCorrection(x.date,x.id,index),v=effectiveStudy(x,x.date,index).actualMin,active=state.timing?.active?.sessionId===x.id;
 const timer=x.timing||state.timing?.records?.[x.id]||null;
 return {...x,original:x.actualMin,actualMin:v,correction:c,timer,canCorrect:x.date<today()&&!active&&(x.actualMin!=null||!!c),active,attention:!c&&x.actualMin!=null&&x.date<today()&&!active&&(Number(v)>=360||totals.get(x.date)>=480||Number(x.plannedMin)>0&&Number(v)>=180&&Number(v)>=Number(x.plannedMin)*3)};}).sort((a,b)=>b.date.localeCompare(a.date)||String(a.id).localeCompare(String(b.id)));
}
let correctionFilter="all",correctionQuery="",correctionPage=0;
const historyDefaults=()=>({sort:"recent",from:"",to:"",min:"",max:"",status:"all",source:"all",cycle:"",discipline:"",folder:"",area:""});
let historyFilters=historyDefaults(),historyFiltersOpen=false;
const historyStatus={done:"Concluída",progress:"Parcial / em andamento",notdone:"Não realizada",pending:"Pendente",moved:"Remanejada"};
const historySorts=[["recent","Mais recentes"],["oldest","Mais antigas"],["longest","Maior duração"],["shortest","Menor duração"]];
const historyNormalize=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR");
function historyQuery(rows,filters,q="",mode="all",folderMatch=()=>true){
 const query=historyNormalize(q.trim()),hasMin=filters.min!=="",hasMax=filters.max!=="",min=Number(filters.min),max=Number(filters.max);
 const results=rows.filter(x=>(mode==="all"||mode==="corrected"&&x.correction||mode==="attention"&&x.attention)&&(!query||historyNormalize([x.discipline,x.topic,x.area,x.date,x.date.split("-").reverse().join("/")].join(" ")).includes(query))&&(!filters.from||x.date>=filters.from)&&(!filters.to||x.date<=filters.to)&&(!hasMin||x.actualMin!=null&&x.actualMin>=min)&&(!hasMax||x.actualMin!=null&&x.actualMin<=max)&&(filters.status==="all"||x.status===filters.status)&&(filters.source==="all"||filters.source==="timer"&&x.timer||filters.source==="manual"&&!x.timer&&x.actualMin!=null||filters.source==="unknown"&&!x.timer&&x.actualMin==null)&&(!filters.cycle||x.cycleId===filters.cycle)&&(!filters.discipline||x.discipline===filters.discipline)&&(!filters.area||x.area===filters.area)&&(!filters.folder||folderMatch(x.cycleId,filters.folder)));
 return results.sort((a,b)=>{
  if(filters.sort==="longest"||filters.sort==="shortest"){if(a.actualMin==null&&b.actualMin!=null)return 1;if(b.actualMin==null&&a.actualMin!=null)return -1;const diff=(Number(a.actualMin||0)-Number(b.actualMin||0))*(filters.sort==="longest"?-1:1);if(diff)return diff;}
  const date=filters.sort==="oldest"?a.date.localeCompare(b.date):b.date.localeCompare(a.date);
  return date||String(a.id).localeCompare(String(b.id));
 });
}
function historyClock(value){
 if(typeof value!=="string"&&typeof value!=="number"||value===""||value==null)return "";
 if(typeof value==="string"&&!/^\d{4}-\d{2}-\d{2}T/.test(value))return "";
 const d=new Date(value);if(!Number.isFinite(d.valueOf()))return "";
 return d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
}
function historyTimes(x){
 const timer=x.timer||null,split=timer?.corrections?.some(c=>c.type==="split_from");
 const manual=/^([01]\d|2[0-3]):[0-5]\d$/.test(x.actualTime||"")?x.actualTime:"";
 return {start:manual||(!split?historyClock(timer?.startedAt):""),end:!split?historyClock(timer?.finishedAt):"",planned:/^([01]\d|2[0-3]):[0-5]\d$/.test(x.startTime||"")?x.startTime:""};
}
function historyDetail(x){
 const t=historyTimes(x),timer=x.timer,evd=x.evidence||{},rows=[],put=(label,value)=>{if(value!==null&&value!==undefined&&value!=="")rows.push([label,value]);};
 put("Data",fmt(x.date,false));put("Situação",historyStatus[x.status]||"Sem registro");put("Início real",t.start);put("Encerramento do cronômetro",t.end);put("Início planejado",t.planned);
 put("Tempo planejado",x.plannedMin==null?null:minutes(x.plannedMin));put("Tempo realizado",x.actualMin==null?"Sem duração":minutes(x.actualMin));
 if(timer){put("Registro","Cronometrado");if(Number.isFinite(timer.pauseMs))put("Pausas",minutes(timer.pauseMs/60000));if(Array.isArray(timer.pauses)){const prep=timer.pauses.filter(p=>p.kind==="preparation"&&Number.isFinite(p.startedAt)&&Number.isFinite(p.endedAt)).reduce((n,p)=>n+Math.max(0,p.endedAt-p.startedAt),0);if(prep>0)put("Preparação",minutes(prep/60000));put("Pausas registradas",timer.pauses.length);}}
 else if(x.actualMin!=null)put("Registro","Sem cronômetro");
 put("Área",x.area);put("Ciclo",x.cycle||studies.cycles?.find(c=>c.id===x.cycleId)?.title);put("Assunto",x.topic);put("Modalidade",x.method||studies.methods?.find(m=>m.id===x.methodId)?.title);
 if(Number.isInteger(evd.questions))put("Questões",evd.questions);if(Number.isInteger(evd.correct))put("Acertos",evd.correct);if(Number.isInteger(evd.quality))put("Autoavaliação",evd.quality+"/5");
 if(x.correction){put("Duração original",x.original==null?"Sem duração":minutes(x.original));put("Motivo",correctionReasons[x.correction.reason]||"Retificação");}
 const log=(ev.events||[]).filter(e=>e.kind==="study_duration_correction"&&e.date===x.date&&e.sessionId===x.id).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
 return '<div class="s4-session-detail-grid">'+rows.map(([label,value])=>'<div><small>'+E(label)+'</small><strong>'+E(String(value))+'</strong></div>').join("")+'</div>'+(log.length?'<details class="s4-session-audit"><summary>Histórico de retificações</summary>'+log.map(e=>'<p><small>'+E(String(e.at||"").slice(0,10).split("-").reverse().join("/"))+'</small> · '+E(e.reverted?"Duração original restaurada":e.minutes===null?"Tempo desconhecido":minutes(e.minutes))+'</p>').join("")+'</details>':"")+(x.canCorrect?'<div class="s4-session-actions"><button type="button" class="btn small ghost" data-s4="correctionEdit" data-date="'+A(x.date)+'" data-id="'+A(x.id)+'">Retificar registro</button></div>':"");
}
function historySelect(key,label,options,value){return '<div class="field"><label for="s4-history-'+key+'">'+E(label)+'</label><select class="pref-select" id="s4-history-'+key+'" data-s4-history-filter="'+key+'">'+options.map(([v,l])=>'<option value="'+A(v)+'" '+(v===value?"selected":"")+'>'+E(l)+'</option>').join("")+'</select></div>';}
function historyInput(key,label,type){return '<div class="field"><label for="s4-history-'+key+'">'+E(label)+'</label><input id="s4-history-'+key+'" data-s4-history-filter="'+key+'" type="'+type+'" '+(type==="number"?'min="0" step="1"':"")+' value="'+A(historyFilters[key])+'"></div>';}
function correctionHistory(){
 const rows=historyQuery(correctionRows(),historyFilters,correctionQuery,correctionFilter,(id,folder)=>S3.inStudyFolder?.(id,folder)??false),pages=Math.max(1,Math.ceil(rows.length/30));correctionPage=Math.max(0,Math.min(correctionPage,pages-1));
 return '<div class="s4-session-count"><small>'+rows.length+' sessão(ões) · '+E(historySorts.find(x=>x[0]===historyFilters.sort)?.[1]||"Mais recentes")+'</small></div><div class="s4-correction-list">'+(rows.length?rows.slice(correctionPage*30,correctionPage*30+30).map(x=>'<details class="s4-session-record"><summary><span class="s4-session-main"><strong>'+E(x.discipline||"Estudo")+'</strong><small>'+E(fmt(x.date,false))+(x.topic?" · "+E(x.topic):"")+'</small></span><span class="s4-session-duration"><strong>'+E(x.actualMin==null?"—":minutes(x.actualMin))+'</strong>'+(x.correction?'<small>Retificado</small>':x.attention?'<small class="s4-session-attention">Conferir duração</small>':"")+'</span><svg class="s4-session-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="s4-session-body">'+historyDetail(x)+'</div></details>').join(""):'<p class="note org-empty">Nenhuma sessão para os filtros selecionados.</p>')+'</div>'+(pages>1?'<div class="org-pager"><button type="button" class="btn small" data-s4="correctionPage" data-step="-1" '+(correctionPage===0?"disabled":"")+'>‹</button><small>'+(correctionPage+1)+' / '+pages+'</small><button type="button" class="btn small" data-s4="correctionPage" data-step="1" '+(correctionPage===pages-1?"disabled":"")+'>›</button></div>':"");
}
function correctionPanel(){
 const rows=correctionRows(),unique=key=>[...new Set(rows.map(x=>x[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR")).map(x=>[x,x]),cycles=[...new Set(rows.map(x=>x.cycleId).filter(Boolean))].map(id=>[id,rows.find(x=>x.cycleId===id)?.cycle||studies.cycles?.find(c=>c.id===id)?.title||"Ciclo arquivado"]),folders=S3.folderChoices?.("stats")||[];
 const select=(k,l,v)=>historySelect(k,l,v,historyFilters[k]);
 return '<details class="evo-extra s4-correction-panel"><summary>Histórico de sessões</summary><div class="org-tools s4-correction-tools"><div class="field org-search"><input type="search" id="s4-correction-query" placeholder="Pesquisar matéria, assunto ou data" aria-label="Pesquisar sessão" value="'+A(correctionQuery)+'"></div><button type="button" class="btn small ghost org-icon" data-s4="historyFilters" aria-label="Filtros do histórico" title="Filtros" aria-expanded="'+historyFiltersOpen+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="var(--surface2)"/><circle cx="15" cy="17" r="2" fill="var(--surface2)"/></svg></button></div><div class="s4-history-quick">'+select("sort","Ordenação",historySorts)+'<div class="field"><label for="s4-correction-filter">Registros</label><select class="pref-select" id="s4-correction-filter">'+[["all","Todos"],["attention","Para conferir"],["corrected","Retificados"]].map(([k,l])=>'<option value="'+k+'" '+(k===correctionFilter?"selected":"")+'>'+l+'</option>').join("")+'</select></div></div><div id="s4-history-filters" class="org-filters" '+(historyFiltersOpen?"":"hidden")+'>'+historyInput("from","De","date")+historyInput("to","Até","date")+historyInput("min","Duração mínima (min)","number")+historyInput("max","Duração máxima (min)","number")+select("status","Situação",[["all","Todas"],...Object.entries(historyStatus)])+select("source","Registro",[["all","Todos"],["timer","Cronometrado"],["manual","Sem cronômetro"],["unknown","Sem duração"]])+select("discipline","Matéria",[["","Todas"],...unique("discipline")])+select("area","Área",[["","Todas"],...unique("area")])+select("cycle","Ciclo",[["","Todos"],...cycles])+(folders.length>1?select("folder","Pasta",folders):"")+'<button type="button" class="btn small ghost" data-s4="historyClear">Limpar filtros</button></div><div id="s4-correction-results">'+correctionHistory()+'</div></details>';
}
function refreshCorrections(){const el=$("s4-correction-results");if(el)el.innerHTML=correctionHistory();}
function openHistoryDetail(date,id){
 const x=correctionRows().find(x=>x.date===date&&x.id===id);if(!x)throw Error("Registro indisponível.");
 C.openModal(x.discipline||"Sessão de estudo",historyDetail(x),'<button type="button" class="btn ghost" data-action="closeModal">Fechar</button>');
}
function correctionModal(date,id){
 const raw=rawStudy(date,id),c=studyCorrection(date,id);if(!raw||date>=today()||state.timing?.active?.sessionId===id||raw.actualMin==null&&!c)throw Error("Registro indisponível.");
 const v=c?c.minutes:raw.actualMin,reason=c?.reason||"timer";
 C.openModal("Retificar registro",'<form id="s4-correction-form"><input type="hidden" name="date" value="'+A(date)+'"><input type="hidden" name="sessionId" value="'+A(id)+'"><p><strong>'+E(raw.discipline||"Estudo")+'</strong> · '+E(fmt(date,false))+'</p><p class="note">Duração original: '+E(minutes(raw.actualMin))+'</p><div class="field"><label for="s4-correction-reason">Motivo</label><select name="reason" id="s4-correction-reason">'+Object.entries(correctionReasons).map(([k,label])=>'<option value="'+k+'" '+(k===reason?"selected":"")+'>'+E(label)+'</option>').join("")+'</select></div><div class="form-grid" id="s4-correction-duration" '+(reason==="unknown"?"hidden":"")+'><div class="field"><label>Horas</label><input aria-label="Horas" type="number" name="hours" min="0" max="24" step="1" value="'+Math.floor(Number(v||0)/60)+'" '+(reason==="unknown"?"disabled":"required")+'></div><div class="field"><label>Minutos</label><input aria-label="Minutos" type="number" name="minutes" min="0" max="59" step="1" value="'+Math.floor(Number(v||0)%60)+'" '+(reason==="unknown"?"disabled":"required")+'></div></div><p class="note">O registro original permanece preservado.</p><label class="checkline"><input name="confirmed" type="checkbox" required> Confirmo a retificação.</label><button class="btn primary" type="submit">Salvar correção</button></form>',(c?'<button class="btn ghost" data-s4="correctionUndo" data-date="'+A(date)+'" data-id="'+A(id)+'">Desfazer retificação</button>':"")+'<button class="btn ghost" data-action="closeModal">Cancelar</button>');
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
  id:x.id,kind:x.kind,subjectId:x.subjectId||"",cycleId:x.cycleId,cycle:studies.cycles.find(c=>c.id===x.cycleId)?.title||"",goalId:studies.cycles.find(c=>c.id===x.cycleId)?.goalId||"",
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
 const context=contextForDay(date),availability=date<today()&&context?clone(context.availability):dayAvailability(date);
 const pause=p.dayPauses[date]?clone(p.dayPauses[date]):availability?.mode==="rest"?{kind:"planejado",reason:"Descanso habitual",registeredAt:null}:null;
 return {date,createdAt:now(),availability,availableMin:C.availabilityMinutes(availability),dayContext:clone(contextForDay(date)),pause,activities:taskRows,studies:sessions,taskContext:evaluationRows(date).filter(x=>x.type==="task").map(x=>({id:x.id,title:x.displayTitle||x.title,type:"task",sourceDate:x.sourceDate||x.date,priority:x.priority||"medium",dueDate:x.dueDate||"",status:x.status||"pending",recurrence:x.recurrence?.kind||"none",...(x.removedEvidence?{removedEvidence:true}:{})})),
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
 const rows=(sessions||[]).filter(x=>!["notdone","moved"].includes(x.status)&&x.actualMin!=null&&Number.isFinite(Number(x.actualMin)));
 const missing=(sessions||[]).some(x=>["done","progress"].includes(x.status)&&x.actualMin==null);
 return {rows,actual:rows.reduce((n,x)=>n+Math.max(0,Number(x.actualMin)),0),missing,known:rows.length>0&&!missing};
}
// Review confirmation is not the end of the calendar day.
function assessmentEnded(snap,final=false){return final||snap.date<today();}
function assumedMiss(snap,a,final=false){
 return assessmentEnded(snap,final)&&!unscoredDay(snap,final)&&["pending","progress"].includes(a.status);
}
function focusAssessment(rows,final=false){
 const scored=rows.flatMap(snap=>{const ss=snap.studies||[];return (snap.activities||[]).filter(a=>a.type==="focus"&&(a.status==="done"||confirmedMiss(a)||assumedMiss(snap,a,final))&&(a.status!=="done"||!ss.some(q=>q.focusId===a.id&&q.status===a.status&&q.actualMin!=null)));});
 return scored.length?scored.filter(a=>a.status==="done").length/scored.length:null;
}
function studyCredit(snap,trend={},final=false){
 const sessions=snap.studies||[],e=studyEvidence(sessions),rest=unscoredDay(snap,final);
 const misses=sessions.filter(a=>["notdone","moved"].includes(a.status)||final&&!rest&&["pending","progress"].includes(a.status));
 // Compare actual effort and unfulfilled commitments, not the number of planned slots alone.
 // Completed sessions are not penalized for changes in their planned duration.
 const deficits=misses.map(a=>{const planned=Number(a.plannedMin),actual=["notdone","moved"].includes(a.status)?0:Math.max(0,Number(a.actualMin)||0);return Number.isFinite(planned)&&planned>0?Math.max(0,planned-actual):null;});
 const missingCount=deficits.filter(v=>v===null||v>0).length,actualKnown=e.rows.length>0;
 if(!actualKnown&&!missingCount)return null;
 let commitmentCredit=null;
 if(missingCount){
  const done=sessions.filter(a=>a.status==="done").length;
  if(e.missing||deficits.some(v=>v===null))commitmentCredit=done/(done+missingCount);
  else{const unmet=deficits.reduce((sum,v)=>sum+(v||0),0);commitmentCredit=e.actual/(e.actual+unmet);}
 }
 if(!actualKnown)return commitmentCredit;
 if(e.actual<=0)return e.missing&&!missingCount?null:0;
 const cap=studyCapacity(snap),baseline=trend.baseline?.average;
 const target=final&&!rest&&!e.missing&&cap>0&&baseline>0?Math.min(cap,baseline)*.85:0;
 const pace=target>0?clamp01(e.actual/target):1;
 return commitmentCredit===null?pace:Math.min(pace,commitmentCredit);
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
function habitContext(rows,history=null,final=false){
 const patterns=[],latest=new Map();let loss=0,count=0,peak=0;
 for(const snap of rows){
  const prior=history||closedRows(add(snap.date,-90),add(snap.date,-1));
  for(const a of snap.activities||[])if(a.type==="habit"){
   const pattern=habitPattern(a,snap.date,prior);
   patterns.push(pattern);latest.set(pattern.id,pattern);
   const provisional=assumedMiss(snap,a,final);
   if(a.status!=="done"&&!confirmedMiss(a)&&!provisional)continue;
   count++;
   const cost=confirmedMiss(a)?pattern.severity:a.status==="done"?0:1;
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

function recordedStudy(snap){return (snap.studies||[]).some(q=>!["notdone","moved"].includes(q.status)&&(Number(q.actualMin)>0||Number(q.timing?.studyMs)>0||q.status==="done"));}
function dayClassification(snap,final=false){
 if(recordedStudy(snap))return "work";
 if(snap.pause?.kind==="compromisso")return "excused";
 if(snap.pause||snap.availability?.mode==="rest")return "rest";
 if((snap.activities||[]).length||(snap.studies||[]).length)return "work";
 if((final||snap.date<today())&&(snap.dayContext||snap.confirmed||ev.visitedDays?.[snap.date]))return "rest";
 return "unknown";
}
function restDay(snap){return dayClassification(snap,!!snap.confirmed)==="rest";}
function unscoredDay(snap,final=false){return ["rest","excused"].includes(dayClassification(snap,final));}
function contextForDay(date){return ev.dayContexts?.[date]||null;}
function rememberDayContext(){
 const date=today();if(isClosed(date)||!C.availabilityReady?.())return;
 const availability=dayAvailability(date);if(!availability)return;
 ev.dayContexts||={};
 if(!ev.dayContexts[date]){ev.dayContexts[date]={availability,availableMin:C.availabilityMinutes(availability),at:now()};C.save();}
}
function extraRest(snap){
 if(!restDay(snap))return false;
 const original=snap.dayContext?.availability||snap.pause?.originalAvailability||snap.availability;
 if(original?.mode==="rest")return false;
 if(original&&Number(snap.dayContext?.availableMin??snap.availableMin)>0)return true;
 return !!snap.pause&&snap.pause.kind!=="planejado";
}
function completeDay(snap,model,ended){
 const study=studyEvidence(snap.studies||[]),a=snap.activities||[],ss=snap.studies||[];
 if(!ended||!study.known||study.actual<=0||!ss.some(q=>q.status==="done")||ss.some(q=>q.status!=="done"))return false;
 if(a.some(q=>q.status!=="done"&&(q.type!=="task"||confirmedMiss(q)||q.dueDate&&q.dueDate<=snap.date)))return false;
 const planned=ss.reduce((n,q)=>n+Math.max(0,Number(q.plannedMin)||0),0);
 const ratio=({gentle:.65,firm:.75,strict:.85,hard:.95})[mentorTone()]||.75;
 if(planned>0&&study.actual<planned*ratio)return false;
 return !model.tasks.issues.length;
}
function restMessage(snap,kind,profile){
 const pick=lines=>lines[Math.max(0,["gentle","firm","strict","hard"].indexOf(profile))];
 if(kind==="excused")return pick(["Cuide dos compromissos de hoje e organize uma retomada possível.","Outras responsabilidades também fazem parte da rotina. Prepare a próxima etapa.","Resolva suas responsabilidades e retome os estudos com organização.","Responsabilidades reconhecidas. Prepare a próxima missão viável."]);
 if(extraRest(snap))return pick(["Aproveite a recuperação e prepare a próxima sessão. Não deixe seus objetivos perderem espaço.","Organize a retomada para não acumular compromissos.","O descanso de hoje não encerra suas responsabilidades. Prepare a próxima entrega.","Recupere-se. Seus compromissos continuam. Prepare a próxima execução."]);
 return pick(["Aproveite o descanso e retome com disposição.","Respeite o descanso e prepare a próxima etapa.","Recupere as forças e preserve a regularidade.","Recuperação faz parte da missão. Retome no momento apropriado."]);
}
function excellenceMessage(profile){return ({gentle:"Seu esforço merece reconhecimento. Aproveite essa conquista e preserve o ritmo.",firm:"Execução excepcional. Planejamento e resultados caminharam juntos.",strict:"Desempenho excepcional. Você correspondeu aos compromissos; sustente esse padrão.",hard:"Missão cumprida. Excelência reconhecida. Sustente a disciplina."})[profile]||"Desempenho excepcional. Preserve o que funcionou.";}
function neglectedSubjects(rows,end){
 if(end!==today())return [];
 const events=studies.events||[],active=(studies.subjects||[]).filter(q=>!q.archived&&!q.paused&&(studies.cycles||[]).some(c=>c.id===q.cycleId&&!c.archived&&!c.paused));
 const recent=rows.filter(q=>q.date>=add(end,-29)&&q.date<=end);
 return active.flatMap(q=>{
  const changes=events.filter(e=>e.subjectId===q.id&&["subject_created","subject_restored","subject_resumed"].includes(e.kind)||e.cycleId===q.cycleId&&["cycle_restored","cycle_active"].includes(e.kind)).map(e=>dateOnly(e.at)).filter(validDate);
  const start=[dateOnly(q.createdAt),...changes].filter(validDate).sort().at(-1);if(!start)return [];
  const last=recent.filter(r=>r.date>=start&&(r.studies||[]).some(z=>(z.subjectId===q.id||!z.subjectId&&z.cycleId===q.cycleId&&z.discipline===q.title)&&recordedStudy({studies:[z]}))).at(-1)?.date||start;
  const opportunities=recent.filter(r=>r.date>last&&r.date<end&&recordedStudy(r)).length;
  return opportunities>=4&&last<=add(end,-10)?[{id:q.id,title:q.title,last}]:[];
 }).sort((a,b)=>a.last.localeCompare(b.last));
}
function dailyModel(snap,final=false){
 const ended=assessmentEnded(snap,final),history=closedRows(add(snap.date,-90),add(snap.date,-1)),habits=habitContext([snap],history,ended),trend=studyTrend(snap,history,ended);
 const focus=(snap.activities||[]).filter(x=>x.type==="focus"),study=snap.studies||[];
 const focusRate=focusAssessment([snap],ended);
 const linkedGoal=actualGoalLinked(snap);
 const tasks=assessTasks(taskHistory(snap.date,false,snap),snap.date,snap.date,final||snap.date<today());
 const studyRate=studyCredit(snap,trend,ended);
 const resting=unscoredDay(snap,final);
 const components=[[linkedGoal?55:48,studyRate],[30,focusRate],[habits.weight,habits.rate],[tasks.weight,tasks.rate]];
 const score=resting?{rate:null,weight:0}:weightedScore(components);
 const model={...score,habits,trend,tasks,studyRate,focusRate,linkedGoal};
 if(model.rate===100&&!completeDay(snap,model,ended))model.rate=recordedStudy(snap)?99:Math.round(100-10*(cfg().rigor||1));
 return model;
}

const mentorNarratives={"forming":["Ainda estou conhecendo sua rotina. Vamos construir um ritmo que você consiga manter.","Precisamos de mais tempo para conhecer sua trajetória. Comece por compromissos claros.","Quero conhecer seu ritmo pelos resultados. Dê atenção ao próximo compromisso.","Menos planos no papel, mais passos concretos. Vamos começar."],"rest":["Hoje é dia de recuperar as energias. Retome seu caminho quando estiver pronto.","Respeite a pausa e organize sua próxima etapa.","Descanso também exige disciplina. Respeite seu tempo de recuperação.","Pausa autorizada. Recupere-se; a próxima missão fica para o momento certo."],"record":["Você foi além da sua melhor marca. Que tal descobrir o que ajudou você a chegar até aqui?","Você chegou mais longe do que antes. Preserve o método e encontre um ritmo sustentável.","Você elevou o próprio nível. Agora quero consistência, não uma disputa diária com o relógio.","O recorde impressiona. Agora faça a disciplina durar mais que a comemoração."],"dropAfterPeak":["Você vinha num bom ritmo, mas hoje desacelerou. Veja o que mudou e organize a retomada.","Depois de dias fortes, seu ritmo caiu. Vale rever sua rotina antes de seguir.","Você vinha avançando e hoje recuou. Não quero outro recorde; quero que recupere a constância.","O progresso estava interessante enquanto durou. Retome a direção, sem tentar compensar tudo de uma vez."],"drop":["Seu ritmo diminuiu. Pense no que mudou e encontre um bom caminho para retomar.","Você desacelerou em relação aos últimos dias. Reveja os obstáculos e ajuste sua rotina.","Você perdeu parte do ritmo que vinha construindo. Quero uma mudança concreta no próximo passo.","O ritmo caiu. Uma promessa bonita não o recupera; ajuste a próxima decisão."],"contextDrop":["Seu tempo de estudo mudou. Veja como encaixar a rotina nas condições de agora.","Seu ritmo variou. Antes de tirar conclusões, considere o que mudou na sua rotina.","Estudar menos nem sempre significa recuar. Organize seus compromissos de acordo com o tempo que tem.","O relógio não conhece sua agenda. Reveja as circunstâncias e cumpra o que for viável."],"repeatedDrop":["Você vem desacelerando. Talvez seja hora de reorganizar a rotina e retomar aos poucos.","A queda não parece isolada. Identifique o obstáculo e escolha uma direção para retomar.","Seu ritmo vem caindo. Quero que interrompa essa trajetória com uma mudança concreta.","Uma queda é um alerta. Uma sequência pede mudança de estratégia, não de discurso."],"growth":["Você está avançando. Preserve o que vem dando certo e siga no seu ritmo.","Sua trajetória está ganhando força. Faça desse avanço uma rotina.","Você começou a avançar. Quero ver essa evolução continuar.","Finalmente, estamos indo na direção certa. Não troque a estratégia pela euforia."],"sustained":["Você está encontrando seu ritmo. Continue assim e preserve seus momentos de descanso.","Sua rotina ganhou continuidade. Mantenha o que está funcionando.","Isso é constância. Quero que preserve esse ritmo e a qualidade do seu trabalho.","Sem fogos de artifício, sem discursos. Apenas uma rotina que começa a funcionar."],"stagnation":["Você permanece no mesmo ritmo há algum tempo. Talvez uma mudança na estratégia ajude.","Sua trajetória está pouco diferente da anterior. Reveja seu método antes de buscar mais horas.","Você está avançando ou apenas repetindo os mesmos passos? Reveja sua estratégia.","Uma esteira também produz movimento sem sair do lugar. Mude o que não está funcionando."],"recovery":["Você voltou a avançar depois de uma fase difícil. Continue construindo sua rotina aos poucos.","Sua trajetória voltou a ganhar direção. Preserve o que ajudou na retomada.","Você reagiu à queda. Agora quero que mantenha a direção conquistada.","Finalmente, uma resposta em forma de ação. Continue a retomada, sem exageros."],"inactivity":["O estudo ficou sem conclusão. Veja o que aconteceu e prepare uma próxima sessão viável.","O estudo previsto ficou para trás. Reveja a rotina e organize a próxima sessão.","Seu compromisso de estudo ficou sem conclusão. Confira o que aconteceu e prepare a retomada.","O plano ficou na tela. Confira o que aconteceu e organize a próxima missão."],"inactivityPattern":["Sua rotina de estudos perdeu continuidade. Comece a reconstruí-la com um compromisso possível.","Os estudos ficaram para trás em mais de uma ocasião. Organize uma retomada gradual.","Sua rotina foi interrompida. Quero uma estratégia de retomada, não uma lista maior de intenções.","Um plano parado na tela não constrói uma trajetória. Retome a próxima missão viável."],"priorities":["Você estudou, mas alguns focos ficaram para trás. Dê atenção ao mais importante primeiro.","Seu esforço precisa de direção. Reserve espaço para os compromissos prioritários.","Você dedicou tempo aos estudos, mas deixou focos para trás. Comece pelo compromisso que declarou prioritário.","Seu planejamento é um compromisso ou decoração na tela? Organize a ordem das prioridades."],"focusMiss":["Alguns focos ficaram para trás. Veja o que dificultou sua execução e prepare a próxima oportunidade.","Seus focos precisam de mais atenção. Reveja a ordem das atividades e o tempo disponível.","Você escolheu esses focos como prioridade. Quero que os coloque no centro da próxima etapa.","Prioridade no papel não é prioridade na prática. Proteja o próximo foco."],"repeatedHabit":["Essa rotina voltou a ficar para trás. Experimente um horário diferente.","A dificuldade se repetiu. Mude a maneira de encaixar essa rotina no dia.","Esse compromisso voltou a ficar para trás. Quero uma estratégia diferente para a próxima ocorrência.","A dificuldade já não é novidade. Em vez de colecionar pendências, mude a estratégia."],"habitRecovery":["Você voltou a cumprir uma rotina importante. Preserve a mudança que ajudou.","Essa rotina está ganhando continuidade novamente. Mantenha o que funcionou.","Você começou a corrigir uma dificuldade recorrente. Quero que preserve essa sequência.","A rotina finalmente voltou à rota. Mantenha-a lá."],"taskIssue":["Há uma pendência que merece atenção. Encontre espaço para resolvê-la sem esquecer os focos.","Organize suas responsabilidades. Comece pela pendência que precisa de atenção primeiro.","Reserve tempo para resolver a pendência mais importante. Quero um próximo passo concreto.","Uma pendência não se resolve por permanecer na lista. Encaminhe-a."],"fulfilled":["Você cumpriu o que se propôs a fazer. Preserve a organização que ajudou você.","Seu planejamento encontrou execução. Continue com o que funcionou.","Você assumiu responsabilidades e as cumpriu. Tem meu reconhecimento; mantenha a direção.","Missão cumprida. O planejamento finalmente falou por meio de ações."],"incomplete":["Parte do caminho ficou por percorrer. Veja o que dificultou a execução e ajuste a próxima etapa.","A execução ficou incompleta. Reveja seus compromissos e priorize o próximo passo.","Ainda há compromissos a corrigir. Comece pelo que ficou para trás.","O plano não terminou como deveria. Corrija a rota, em vez de apenas reescrever a lista."],"overload":["Seu ritmo merece cuidado. Preserve as pausas e encontre espaço para descansar.","Reveja a distribuição dos estudos para manter um ritmo saudável.","Disciplina também é saber distribuir o esforço. Preserve a recuperação.","Sobrecarga não é medalha. Organize a missão sem sacrificar a recuperação."],"improvingScore":["Você encontrou um ritmo melhor. Continue nessa direção.","Sua trajetória está ganhando força. Preserve o que vem funcionando.","Sua evolução está ficando evidente. Quero que mantenha esse progresso.","Finalmente, a trajetória aponta para a frente. Não perca a direção."],"decliningScore":["Você vem perdendo o ritmo que havia conquistado. Reorganize a rotina e retome aos poucos.","Sua trajetória vem desacelerando. Identifique o que mudou e prepare uma retomada.","Você estava avançando e agora está recuando. Quero que corrija essa direção.","A rota mudou para pior. Corrija o rumo; o próximo passo precisa ser concreto."],"missing":["Algumas informações ficaram incompletas. Confira o que aconteceu.","Há registros que precisam de revisão. Complete o que souber.","Quero que os registros reflitam o que realmente aconteceu. Confira as informações.","Sem informação suficiente, não vou inventar resultados. Confira os registros."],"steady":["Você está mantendo seu ritmo. Observe o que pode melhorar sem perder a regularidade.","Sua trajetória segue estável. Preserve o que funciona e reveja os próximos passos.","O ritmo está estável. Quero que mantenha os compromissos e continue aperfeiçoando sua rotina.","A rota está estável. Não confunda permanecer no rumo com chegar ao destino."]};
const mentorNarrativeAlternates={"dropAfterPeak":["Os últimos dias foram bons, mas hoje o ritmo mudou. Retome a constância sem pressa de compensar tudo.","A sequência de bons dias foi interrompida. Reveja o que mudou e ajuste a retomada.","A sequência recente foi boa, mas hoje você desacelerou. Organize o próximo dia e recupere o ritmo.","Dois dias fortes não fazem uma trajetória inteira. Corrija o rumo sem sacrificar o descanso."],"record":["Você alcançou uma nova marca. Aproveite para entender o que deu certo.","Você superou sua referência anterior. Agora preserve a regularidade.","Uma nova marca foi alcançada. Quero que mantenha a estratégia que funcionou.","Boa execução. Uma medalha não substitui uma rotina."],"growth":["Você encontrou uma direção melhor. Continue construindo essa evolução.","Seu progresso está aparecendo nos últimos dias. Mantenha esse caminho.","Seu desempenho avançou. Agora sustente o progresso sem exageros.","O movimento finalmente tem direção. Preserve o método."],"sustained":["Sua rotina está ganhando estabilidade. Continue respeitando seus compromissos e seu descanso.","Você encontrou um ritmo regular. Não precisa aumentar a carga para manter a direção.","O ritmo se manteve. Continue repetindo o que funciona.","A rotina respondeu. Não invente uma competição contra si mesmo."],"drop":["Você desacelerou. Descubra o que mudou antes de retomar.","Seu ritmo ficou menor. Ajuste os próximos compromissos à rotina atual.","A queda merece atenção. Identifique o obstáculo e recupere a direção.","O gráfico perdeu altitude. Reveja o plano e faça a próxima etapa contar."],"repeatedDrop":["O ritmo vem mudando há alguns dias. Encontre uma forma tranquila de retomar.","A sequência pede uma mudança de rotina. Escolha um próximo passo viável.","Não estamos diante de uma única oscilação. Organize uma mudança concreta.","O recuo se repete. Pare de insistir no mesmo plano se ele não funciona."],"stagnation":["A estabilidade pode ser útil. Veja se sua estratégia ainda ajuda a alcançar o objetivo.","Sua trajetória não mudou muito. Identifique o ajuste que pode ajudar.","Repetir o mesmo processo não garante avanço. Reveja o que está dificultando seu caminho.","O gráfico está em modo de espera. Se a estratégia não funciona, mude-a."],"recovery":["A retomada está acontecendo. Continue aos poucos, sem compensar tudo de uma vez.","Você voltou a avançar. Preserve a direção que encontrou.","Você começou a recuperar seu ritmo. Quero continuidade.","A rota foi retomada. Faça a próxima missão viável contar."],"priorities":["Você estudou, mas alguns focos ficaram para trás. Reserve espaço para eles primeiro.","Sua dedicação precisa de direção. Organize os focos antes das demais atividades, quando possível.","Nem todos os compromissos prioritários foram entregues. Comece pelo mais importante.","Uma lista cheia de atividades não substitui os focos. Corrija a ordem de execução."],"repeatedHabit":["O mesmo compromisso ficou para trás novamente. Veja o que pode mudar.","Reserve um momento viável para essa rotina e experimente outra estratégia.","A dificuldade se repetiu. Proteja um horário para a próxima ocorrência.","A pendência já virou velha conhecida. Mude a maneira de executá-la."],"fulfilled":["O que você planejou saiu do papel. Continue nessa direção.","Seus compromissos foram cumpridos. Preserve a qualidade da rotina.","Você entregou o que assumiu. É exatamente a atitude que espero.","Resultados entregues. Finalmente o plano pode falar por si."],"incomplete":["Nem tudo saiu como previsto. Organize uma nova oportunidade para o que falta.","A execução ficou pelo caminho em alguns pontos. Reveja a próxima etapa.","Seu resultado exige ajustes. Comece pelo compromisso que ficou para trás.","A missão ficou incompleta. Corrija o rumo e faça a próxima etapa contar."]};
// Legacy wording is translated only for presentation; saved feedback remains immutable.
const mentorLegacyPresentation={"13323512":"Sua evolução está ficando evidente. Quero que mantenha esse progresso.","13483432":"Você começou a avançar. Quero ver essa evolução continuar.","40347684":"Sua trajetória vem desacelerando. Identifique o que mudou e prepare uma retomada.","58554353":"A execução ficou pelo caminho em alguns pontos. Reveja a próxima etapa.","77316579":"Reveja a distribuição dos estudos para manter um ritmo saudável.","128584785":"O recorde impressiona. Agora faça a disciplina durar mais que a comemoração.","129541307":"Você está avançando. Preserve o que vem dando certo e siga no seu ritmo.","134464320":"O mesmo compromisso ficou para trás novamente. Veja o que pode mudar.","184473412":"O ritmo se manteve. Continue repetindo o que funciona.","200267685":"A estabilidade pode ser útil. Veja se sua estratégia ainda ajuda a alcançar o objetivo.","211104498":"Seu resultado exige ajustes. Comece pelo compromisso que ficou para trás.","222835680":"Seu ritmo merece cuidado. Preserve as pausas e encontre espaço para descansar.","224780878":"Você encontrou uma direção melhor. Continue construindo essa evolução.","260603178":"Você encontrou um ritmo melhor. Continue nessa direção.","319726937":"Sua rotina está ganhando estabilidade. Continue respeitando seus compromissos e seu descanso.","409953754":"A rota mudou para pior. Corrija o rumo; o próximo passo precisa ser concreto.","416259469":"Seu planejamento encontrou execução. Continue com o que funcionou.","422344221":"Você está encontrando seu ritmo. Continue assim e preserve seus momentos de descanso.","454391680":"Sua trajetória não mudou muito. Identifique o ajuste que pode ajudar.","483680358":"Depois de dias fortes, seu ritmo caiu. Vale rever sua rotina antes de seguir.","527894210":"O ritmo está estável. Quero que mantenha os compromissos e continue aperfeiçoando sua rotina.","530805910":"Seu compromisso de estudo ficou sem conclusão. Confira o que aconteceu e prepare a retomada.","549713523":"Seu esforço precisa de direção. Reserve espaço para os compromissos prioritários.","569889679":"Menos planos no papel, mais passos concretos. Vamos começar.","573933228":"Hoje é dia de recuperar as energias. Retome seu caminho quando estiver pronto.","631461963":"A dificuldade se repetiu. Mude a maneira de encaixar essa rotina no dia.","678009153":"Seus compromissos foram cumpridos. Preserve a qualidade da rotina.","687501384":"Você perdeu parte do ritmo que vinha construindo. Quero uma mudança concreta no próximo passo.","791866813":"O estudo ficou sem conclusão. Veja o que aconteceu e prepare uma próxima sessão viável.","826785556":"Você dedicou tempo aos estudos, mas deixou focos para trás. Comece pelo compromisso que declarou prioritário.","846831903":"Os estudos ficaram para trás em mais de uma ocasião. Organize uma retomada gradual.","853588000":"Você estudou, mas alguns focos ficaram para trás. Reserve espaço para eles primeiro.","973726271":"Seu planejamento é um compromisso ou decoração na tela? Organize a ordem das prioridades.","1028307602":"Você está mantendo seu ritmo. Observe o que pode melhorar sem perder a regularidade.","1032819717":"Respeite a pausa e organize sua próxima etapa.","1038189097":"A queda não parece isolada. Identifique o obstáculo e escolha uma direção para retomar.","1060913386":"A dificuldade se repetiu. Proteja um horário para a próxima ocorrência.","1118504747":"Você superou sua referência anterior. Agora preserve a regularidade.","1137490384":"Sem informação suficiente, não vou inventar resultados. Confira os registros.","1176662679":"O relógio não conhece sua agenda. Reveja as circunstâncias e cumpra o que for viável.","1226248634":"Você assumiu responsabilidades e as cumpriu. Tem meu reconhecimento; mantenha a direção.","1226321828":"Estudar menos nem sempre significa recuar. Organize seus compromissos de acordo com o tempo que tem.","1252024503":"Você está avançando ou apenas repetindo os mesmos passos? Reveja sua estratégia.","1280146409":"Seu ritmo variou. Antes de tirar conclusões, considere o que mudou na sua rotina.","1319925776":"Há uma pendência que merece atenção. Encontre espaço para resolvê-la sem esquecer os focos.","1400372101":"Repetir o mesmo processo não garante avanço. Reveja o que está dificultando seu caminho.","1423814963":"Seu ritmo vem caindo. Quero que interrompa essa trajetória com uma mudança concreta.","1427347065":"Uma lista cheia de atividades não substitui os focos. Corrija a ordem de execução.","1449898526":"Você voltou a avançar depois de uma fase difícil. Continue construindo sua rotina aos poucos.","1456885200":"Você vem desacelerando. Talvez seja hora de reorganizar a rotina e retomar aos poucos.","1461630112":"O plano não terminou como deveria. Corrija a rota, em vez de apenas reescrever a lista.","1511791416":"Um plano parado na tela não constrói uma trajetória. Retome a próxima missão viável.","1525080703":"Uma pendência não se resolve por permanecer na lista. Encaminhe-a.","1532015150":"Essa rotina voltou a ficar para trás. Experimente um horário diferente.","1532791189":"O ritmo caiu. Uma promessa bonita não o recupera; ajuste a próxima decisão.","1597793862":"Você chegou mais longe do que antes. Preserve o método e encontre um ritmo sustentável.","1647936018":"Seu progresso está aparecendo nos últimos dias. Mantenha esse caminho.","1684332041":"Organize suas responsabilidades. Comece pela pendência que precisa de atenção primeiro.","1706807982":"Seus focos precisam de mais atenção. Reveja a ordem das atividades e o tempo disponível.","1722643478":"A pendência já virou velha conhecida. Mude a maneira de executá-la.","1764787978":"Você voltou a avançar. Preserve a direção que encontrou.","1777867684":"Você alcançou uma nova marca. Aproveite para entender o que deu certo.","1807324851":"A rotina finalmente voltou à rota. Mantenha-a lá.","1821001467":"Uma esteira também produz movimento sem sair do lugar. Mude o que não está funcionando.","1862265698":"Sem fogos de artifício, sem discursos. Apenas uma rotina que começa a funcionar.","1877801473":"Nem tudo saiu como previsto. Organize uma nova oportunidade para o que falta.","1899337649":"Alguns focos ficaram para trás. Veja o que dificultou sua execução e prepare a próxima oportunidade.","1900194480":"Pausa autorizada. Recupere-se; a próxima missão fica para o momento certo.","1929357830":"Nem todos os compromissos prioritários foram entregues. Comece pelo mais importante.","1976247912":"Isso é constância. Quero que preserve esse ritmo e a qualidade do seu trabalho.","1984600683":"O movimento finalmente tem direção. Preserve o método.","2010167566":"Parte do caminho ficou por percorrer. Veja o que dificultou a execução e ajuste a próxima etapa.","2021100820":"A queda merece atenção. Identifique o obstáculo e recupere a direção.","2051773121":"A sequência de bons dias foi interrompida. Reveja o que mudou e ajuste a retomada.","2113064697":"A execução ficou incompleta. Reveja seus compromissos e priorize o próximo passo.","2118850523":"Você vinha num bom ritmo, mas hoje desacelerou. Veja o que mudou e organize a retomada.","2222497061":"Você encontrou um ritmo regular. Não precisa aumentar a carga para manter a direção.","2239195936":"Você reagiu à queda. Agora quero que mantenha a direção conquistada.","2242013053":"O ritmo vem mudando há alguns dias. Encontre uma forma tranquila de retomar.","2252331483":"O recuo se repete. Pare de insistir no mesmo plano se ele não funciona.","2258251581":"Você escolheu esses focos como prioridade. Quero que os coloque no centro da próxima etapa.","2261998480":"Você vem perdendo o ritmo que havia conquistado. Reorganize a rotina e retome aos poucos.","2304837455":"Prioridade no papel não é prioridade na prática. Proteja o próximo foco.","2315145961":"O gráfico perdeu altitude. Reveja o plano e faça a próxima etapa contar.","2318549392":"Você foi além da sua melhor marca. Que tal descobrir o que ajudou você a chegar até aqui?","2319247315":"A missão ficou incompleta. Corrija o rumo e faça a próxima etapa contar.","2326525933":"Missão cumprida. O planejamento finalmente falou por meio de ações.","2332681175":"Sua trajetória está ganhando força. Preserve o que vem funcionando.","2363203361":"Há registros que precisam de revisão. Complete o que souber.","2377370340":"O progresso estava interessante enquanto durou. Retome a direção, sem tentar compensar tudo de uma vez.","2384194693":"Você estava avançando e agora está recuando. Quero que corrija essa direção.","2399541591":"Não estamos diante de uma única oscilação. Organize uma mudança concreta.","2404392541":"Boa execução. Uma medalha não substitui uma rotina.","2491559016":"Os últimos dias foram bons, mas hoje o ritmo mudou. Retome a constância sem pressa de compensar tudo.","2536894019":"Uma nova marca foi alcançada. Quero que mantenha a estratégia que funcionou.","2568062033":"Você começou a recuperar seu ritmo. Quero continuidade.","2604234020":"Sua trajetória voltou a ganhar direção. Preserve o que ajudou na retomada.","2623461637":"Finalmente, uma resposta em forma de ação. Continue a retomada, sem exageros.","2679871120":"Ainda estou conhecendo sua rotina. Vamos construir um ritmo que você consiga manter.","2708266591":"Você entregou o que assumiu. É exatamente a atitude que espero.","2709152601":"Essa rotina está ganhando continuidade novamente. Mantenha o que funcionou.","2724880644":"Sua trajetória está pouco diferente da anterior. Reveja seu método antes de buscar mais horas.","2800847043":"Uma queda é um alerta. Uma sequência pede mudança de estratégia, não de discurso.","2817181224":"Sobrecarga não é medalha. Organize a missão sem sacrificar a recuperação.","2820142593":"Seu tempo de estudo mudou. Veja como encaixar a rotina nas condições de agora.","2851272189":"Finalmente, estamos indo na direção certa. Não troque a estratégia pela euforia.","2881397728":"Sua rotina foi interrompida. Quero uma estratégia de retomada, não uma lista maior de intenções.","3022500388":"Sua trajetória segue estável. Preserve o que funciona e reveja os próximos passos.","3043383413":"Esse compromisso voltou a ficar para trás. Quero uma estratégia diferente para a próxima ocorrência.","3057526201":"Sua trajetória está ganhando força. Faça desse avanço uma rotina.","3094600977":"Você voltou a cumprir uma rotina importante. Preserve a mudança que ajudou.","3101223701":"Você cumpriu o que se propôs a fazer. Preserve a organização que ajudou você.","3160594300":"Você estudou, mas alguns focos ficaram para trás. Dê atenção ao mais importante primeiro.","3164023962":"A sequência recente foi boa, mas hoje você desacelerou. Organize o próximo dia e recupere o ritmo.","3195874010":"Sua rotina de estudos perdeu continuidade. Comece a reconstruí-la com um compromisso possível.","3209549252":"Ainda há compromissos a corrigir. Comece pelo que ficou para trás.","3250950481":"Reserve tempo para resolver a pendência mais importante. Quero um próximo passo concreto.","3267874418":"Seu ritmo ficou menor. Ajuste os próximos compromissos à rotina atual.","3285782338":"Precisamos de mais tempo para conhecer sua trajetória. Comece por compromissos claros.","3291125265":"Descanso também exige disciplina. Respeite seu tempo de recuperação.","3293442023":"A rota foi retomada. Faça a próxima missão viável contar.","3353061594":"O plano ficou na tela. Confira o que aconteceu e organize a próxima missão.","3381478097":"Sua dedicação precisa de direção. Organize os focos antes das demais atividades, quando possível.","3390342672":"Você desacelerou em relação aos últimos dias. Reveja os obstáculos e ajuste sua rotina.","3405391501":"Quero conhecer seu ritmo pelos resultados. Dê atenção ao próximo compromisso.","3412352598":"A dificuldade já não é novidade. Em vez de colecionar pendências, mude a estratégia.","3422312502":"Resultados entregues. Finalmente o plano pode falar por si.","3423242866":"Você permanece no mesmo ritmo há algum tempo. Talvez uma mudança na estratégia ajude.","3451704933":"Seu ritmo diminuiu. Pense no que mudou e encontre um bom caminho para retomar.","3517330464":"O que você planejou saiu do papel. Continue nessa direção.","3584646051":"Sua rotina ganhou continuidade. Mantenha o que está funcionando.","3585469489":"Disciplina também é saber distribuir o esforço. Preserve a recuperação.","3602426917":"A rota está estável. Não confunda permanecer no rumo com chegar ao destino.","3636946996":"Finalmente, a trajetória aponta para a frente. Não perca a direção.","3747064782":"O estudo previsto ficou para trás. Reveja a rotina e organize a próxima sessão.","3802600015":"Você começou a corrigir uma dificuldade recorrente. Quero que preserve essa sequência.","3815675670":"Algumas informações ficaram incompletas. Confira o que aconteceu.","3916974220":"A rotina respondeu. Não invente uma competição contra si mesmo.","3929384658":"Seu desempenho avançou. Agora sustente o progresso sem exageros.","3945087101":"A retomada está acontecendo. Continue aos poucos, sem compensar tudo de uma vez.","4040690562":"Reserve um momento viável para essa rotina e experimente outra estratégia.","4047664611":"O gráfico está em modo de espera. Se a estratégia não funciona, mude-a.","4051933153":"A sequência pede uma mudança de rotina. Escolha um próximo passo viável.","4075666672":"Quero que os registros reflitam o que realmente aconteceu. Confira as informações.","4134696675":"Você vinha avançando e hoje recuou. Não quero outro recorde; quero que recupere a constância.","4160127468":"Você elevou o próprio nível. Agora quero consistência, não uma disputa diária com o relógio.","4234222705":"Dois dias fortes não fazem uma trajetória inteira. Corrija o rumo sem sacrificar o descanso.","4259233661":"Você desacelerou. Descubra o que mudou antes de retomar."};
function presentMentorNarrative(text){return mentorLegacyPresentation[stableHash(text)]||text;}
function narrativeFor(event,profile,day,context="daily"){
 const p=profile==="hard"?"hard":(["gentle","firm","strict"].includes(ev.settings.bossVoice?.[profile])?ev.settings.bossVoice[profile]:profile);
 const i=Math.max(0,["gentle","firm","strict","hard"].indexOf(p));
 const pool=mentorNarratives[event]||mentorNarratives.forming,other=mentorNarrativeAlternates[event];
 const offset=Math.floor(Date.parse(day+"T00:00:00Z")/86400000)+(context==="overall"?1:0);
 const alternate=other&&Math.abs(offset%2)===1;
 const sharpened={
  focusMiss:["Um foco ficou para trás, mas você pode mudar a próxima decisão. Reserve espaço para o que importa.","O foco que você assumiu não foi entregue. Reorganize a prioridade.","Você estabeleceu a prioridade e não a cumpriu. Quero uma mudança concreta.","Ordem não cumprida. Foi você quem definiu a prioridade. Pare de confundir planejamento com execução."],
  repeatedHabit:["Você pode reconstruir a rotina. Cada ocorrência cumprida é um passo.","A falha voltou a aparecer. Teste uma mudança de horário.","A repetição exige uma resposta diferente. Corrija a próxima ocorrência.","Outra ocorrência perdida. Repetir a mesma estratégia e esperar outro resultado não é disciplina. Corrija a rota."],
  incomplete:["O progresso parcial também conta. Identifique o próximo passo e siga em frente.","Parte do compromisso foi cumprida. Organize o que ficou para trás.","Cumprimento parcial não encerra a responsabilidade. Reveja a execução.","Compromisso parcial. Não confunda intenção com entrega. Assuma a próxima missão viável e execute."],
  fulfilled:["Você cumpriu o que se propôs a fazer. Reconheça seu mérito e continue.","Compromissos entregues. Preserve o método.","Entrega confirmada. Sustente o padrão.","Missão cumprida. Mérito registrado. Mantenha o padrão sem sacrificar a recuperação."],
  growth:["Seu esforço está abrindo novas possibilidades. Continue construindo seu caminho.","Seu ritmo está avançando. Preserve o método.","Evolução observada. Transforme avanço pontual em constância.","Avanço confirmado. Um bom resultado não encerra a missão. Consolide a disciplina."],
  inactivityPattern:["Você pode retomar com um compromisso possível. Sua trajetória ainda pode mudar.","A ausência de conclusão se repetiu. Identifique o obstáculo.","Os estudos ficaram para trás em vários registros. Quero mudança de estratégia.","Sequência de compromissos não cumpridos. O futuro que você deseja não se constrói com promessas. Organize uma retomada viável e execute."]
 };
 const line=alternate?other[i]:sharpened[event]?.[i]||pool[i];
 return context==="overall"?line.replace(/\bhoje\b/g,"no último dia observado"):line;
}
function narrativePace(current,history,ended=true){
 const prior=history.filter(q=>q.date<current.date&&!q.rest&&q.known&&q.actual>0).sort((a,b)=>a.date.localeCompare(b.date));
 if(current.rest)return "rest";
 if(!current.known)return null;
 const before=prior.filter(q=>q.date>=add(current.date,-14)),last=before.at(-1),recent=before.slice(-2);
 const comparable=q=>current.capacity>0&&q.capacity>0&&q.capacity>=current.capacity*.75&&q.capacity<=current.capacity*1.33;
 const sample=before.filter(comparable).slice(-5),avg=sample.length?sample.reduce((n,q)=>n+q.actual,0)/sample.length:0;
 const highPair=recent.length===2&&recent.every(q=>q.actual>=current.actual+30&&current.actual<q.actual*.7);
 if(ended&&highPair)return recent.every(comparable)?"dropAfterPeak":"contextDrop";
 if(ended&&last&&last.actual>=current.actual+30&&current.actual<last.actual*.7&&!comparable(last))return "contextDrop";
 if(ended&&sample.length>=3&&current.actual<avg*.7&&avg-current.actual>=30)return last&&comparable(last)&&last.actual<avg*.7?"repeatedDrop":"drop";
 const peak=prior.length?Math.max(...prior.map(q=>q.actual)):0;
 if(prior.length>=3&&current.actual>=peak+15)return "record";
 if(sample.length>=3&&current.actual>=avg+30&&current.actual>=avg*1.15){
  const preceding=sample.slice(0,-1),baseline=preceding.length?preceding.reduce((n,q)=>n+q.actual,0)/preceding.length:0;
  if(last&&comparable(last)&&baseline>0&&last.actual<baseline*.7)return "recovery";
  return "growth";
 }
 if(sample.length>=2&&current.actual>0&&sample.slice(-2).every(q=>Math.abs(q.actual-current.actual)<=Math.max(20,current.actual*.15)))return "sustained";
 return null;
}
function dailyMentorEvent(snap,model,ended){
 const n=dailyCounts(snap),rest=unscoredDay(snap,ended),history=closedRows(first(),add(snap.date,-1));
 const activities=snap.activities||[],sessions=snap.studies||[],current=studyDay(snap),habits=model.habits.latest||[];
 const misses=activities.filter(a=>a.type==="focus"&&(confirmedMiss(a)||assumedMiss(snap,a,ended))).length;
 if(rest&&!misses&&!activities.some(confirmedMiss)&&!sessions.some(confirmedMiss))return "rest";
 if(habits.some(h=>confirmedMiss(h)&&h.streak>=2))return "repeatedHabit";
 if(misses&&current.actual>0)return "priorities";
 if(misses)return "focusMiss";
 if(ended&&!rest&&sessions.length&&!current.actual&&!studyEvidence(sessions).missing&&sessions.every(a=>confirmedMiss(a)||assumedMiss(snap,a,ended))){
  const inactive=history.slice(-5).filter(q=>q.date>=add(snap.date,-7)&&!q.pause&&q.availability?.mode!=="rest"&&(q.studies||[]).length&&q.studies.every(confirmedMiss));
  return inactive.length>=2?"inactivityPattern":"inactivity";
 }
 if(model.tasks.issues.length)return "taskIssue";
 if(habits.some(h=>h.status==="done"&&h.recovery>=2&&h.month.miss>=2))return "habitRecovery";
 const pace=narrativePace(current,history.map(q=>studyDay(q)),ended);
 if(pace)return pace;
 if(studyEvidence(sessions).missing)return "missing";
 if(model.rate===null)return "forming";
 if(model.rate===100)return "fulfilled";
 if(ended||n.studiesNotDone||activities.some(confirmedMiss))return "incomplete";
 return "forming";
}
function trajectoryGrade(score,load,profile){
 if(score==null||!Number.isFinite(score))return {score,event:null};
 if(!(load.recent?.days>=4)||!(load.prior?.days>=4)||!(load.prior?.capacity>0)||!(load.recent?.capacity>0))return {score,event:null};
 const cap=(load.recent.capacity/load.recent.days)/(load.prior.capacity/load.prior.days);
 if(cap<.85||cap>1.18)return {score,event:null};
 let next=score;
 if(["growth","rapid"].includes(load.kind)&&score<99)next=Math.min(99,score+Math.max(1,Math.round(2*(profile.rigor||1))));
 if(load.kind==="drop"&&score>0&&score<100)next=Math.max(0,score-Math.max(1,Math.round(2*(profile.rigor||1))));
 return {score:next,event:next>score?"improvingScore":next<score?"decliningScore":null};
}
function overallMentorEvent(current,ranked){
 if(current.trajectory?.event)return current.trajectory.event;
 if(current.load.kind==="overload")return "overload";
 if(current.load.kind==="stagnation")return "stagnation";
 if(current.load.kind==="drop")return "drop";
 const rows=current.rows.filter(q=>q.date<today()&&!current.open.has(q.date)),latest=rows.at(-1);
 if(latest&&latest.date>=add(current.to,-7)){
  const pace=narrativePace(studyDay(latest),rows.slice(0,-1).map(q=>studyDay(q)),true);
  if(["dropAfterPeak","repeatedDrop","contextDrop","recovery","record"].includes(pace))return pace;
  const lastThree=rows.slice(-3);
  if(lastThree.length===3&&lastThree.every(q=>q.date>=add(current.to,-7)&&!q.pause&&q.availability?.mode!=="rest"&&(q.studies||[]).length&&q.studies.every(confirmedMiss)))return "inactivityPattern";
 }
 if(ranked?.key==="focus")return current.studyMin>0?"priorities":"focusMiss";
 if(ranked?.key?.startsWith("habit-"))return "repeatedHabit";
 if(ranked?.key==="tasks")return "taskIssue";
 if(current.load.kind==="growth"||current.load.kind==="rapid")return "growth";
 if(current.load.kind==="sustain")return "sustained";
 if(current.load.kind==="stable")return "steady";
 return current.score===null?"forming":current.score===100?"fulfilled":current.score<80?"incomplete":"steady";
}


/* Coaching memory: observations are separate from immutable evaluations and from recorded time. */
const coachingLines={
 pauses:[
 ["Sua sessão se prolongou com várias pausas. Veja o que dificultou o ritmo e experimente organizar os intervalos.","Já conversamos sobre as interrupções. Talvez uma divisão diferente da sessão ajude você a manter o ritmo.","As interrupções continuam aparecendo. Experimente uma estratégia diferente e preserve o descanso necessário.","Sua sessão ganhou continuidade. Preserve a organização que ajudou você."],
 ["O estudo avançou, mas as interrupções alongaram a sessão. Reveja a distribuição dos intervalos.","Voltamos ao mesmo assunto: organize melhor os períodos de estudo e de pausa.","O ritmo ainda oscila. Em vez de repetir a estratégia, ajuste a duração dos blocos.","As sessões recentes estão mais regulares. Mantenha essa direção."],
 ["Você concluiu o estudo, mas sua sessão perdeu o ritmo. Quero que reveja a organização dos intervalos.","Já chamei sua atenção para essas interrupções. Experimente uma mudança concreta no próximo bloco.","Esse assunto voltou mais uma vez. Quero ver uma estratégia diferente, não apenas a mesma intenção.","Você recuperou o ritmo das sessões. Agora mantenha essa organização."],
 ["A sessão parece ter perdido a noção do tempo. Corrija a rota, sem sacrificar a recuperação.","Outra vez? O relógio não vai organizar seus intervalos por você. Mude a estratégia.","Estou começando a decorar minhas recomendações. Quando pretende experimentar uma abordagem diferente?","A trajetória ganhou direção. Finalmente, uma resposta em forma de ação."]],
 partial:[
 ["Você encerrou parte do estudo. Se precisar retomar depois, organize o próximo trecho com calma.","Os encerramentos parciais voltaram a aparecer. Veja se blocos menores ajudariam.","Essa fragmentação vem se repetindo. Experimente planejar sessões que caibam melhor na rotina.","Suas sessões voltaram a ter continuidade. Preserve o que funcionou."],
 ["A sessão foi dividida em etapas. Confira se essa organização ajuda seu aprendizado.","Você vem interrompendo e retomando sessões. Reveja o formato dos blocos.","A fragmentação continua. Planeje etapas menores e mais claras, se necessário.","O ritmo de conclusão voltou a ficar regular. Mantenha o método."],
 ["Você encerrou uma parte da sessão. Quero que prepare uma retomada com direção.","Já conversamos sobre sessões fragmentadas. Revise a forma de organizar os blocos.","Os encerramentos parciais continuam aparecendo. É hora de experimentar outra estrutura de estudo.","A continuidade melhorou. Quero que preserve essa direção."],
 ["Missão parcial. Defina a próxima etapa antes de seguir.","A sessão voltou a ser repartida. Um plano claro vale mais que uma coleção de reinícios.","Você insiste no mesmo formato, mas a sessão continua fragmentada. Redesenhe a rota.","A sessão voltou a seguir uma trajetória contínua. Preserve o método."]],
 focus:[
 ["Alguns focos ficaram para trás. Reserve espaço para o próximo compromisso importante.","Esse assunto voltou. Veja se outra ordem de tarefas ajuda.","Os focos continuam ficando para trás. Experimente um planejamento diferente.","Você voltou a cumprir seus focos. Preserve essa organização."],
 ["Reveja a ordem dos compromissos prioritários.","Já abordamos os focos que ficaram para trás. Ajuste a execução.","O padrão se repete. Reorganize a rotina em torno dos focos.","Seus focos voltaram a ser entregues. Mantenha a direção."],
 ["Você definiu esses compromissos como prioridade. Quero vê-los no centro da rotina.","Volto a cobrar os focos. O que mudou desde nossa conversa?","Já discutimos esse problema mais de uma vez. Quero uma mudança concreta de estratégia.","Você voltou a cumprir os compromissos prioritários. Sustente esse avanço."],
 ["Prioridade no papel não é prioridade na prática.","Os focos ficaram para trás de novo. Sua agenda precisa de direção.","Devo começar a numerar minhas cobranças? Organize os focos antes de ampliar a lista.","Finalmente os focos voltaram à rota. Mantenha-os lá."]],
 habits:[
 ["Uma rotina ficou para trás. Veja como encaixá-la melhor no dia.","Essa dificuldade voltou. Experimente outro horário.","A rotina continua irregular. Mude a forma de organizá-la.","Você recuperou a regularidade. Continue nessa direção."],
 ["Reveja o encaixe das rotinas na agenda.","A dificuldade se repetiu. Ajuste a estratégia.","O padrão continua. Defina um momento viável para a rotina.","As rotinas voltaram a ganhar continuidade."],
 ["Quero que prepare a próxima ocorrência dessa rotina.","Já abordamos essa dificuldade. Quero uma mudança no próximo compromisso.","A mesma dificuldade voltou. Não basta reconhecer o problema; reveja a estratégia.","Você corrigiu uma dificuldade recorrente. Sustente a mudança."],
 ["A rotina precisa sair do papel.","A pendência já virou velha conhecida. Mude a estratégia.","A repetição do problema não é um método. Corrija a rota.","A rotina voltou à rota. Mantenha-a lá."]],
 tasks:[
 ["Há tarefas que merecem atenção. Organize o próximo passo.","Uma pendência voltou a exigir atenção. Reserve um momento para encaminhá-la.","As pendências continuam aparecendo. Experimente reorganizar as prioridades.","Você avançou na resolução das pendências. Preserve o ritmo."],
 ["Organize as tarefas que precisam de atenção.","Já conversamos sobre a organização das pendências.","O padrão permanece. Reavalie prazos e prioridades.","A organização das pendências melhorou."],
 ["Reserve tempo para encaminhar a responsabilidade mais urgente.","Volto a cobrar a organização das tarefas. Quero um próximo passo concreto.","As pendências continuam. Revise a estratégia em vez de apenas ampliar a lista.","Você avançou nas responsabilidades secundárias. Continue assim."],
 ["Uma pendência não se resolve por ficar na lista.","A lista continua crescendo em vez de avançar? Reveja as prioridades.","O inventário de pendências não é um troféu. Encaminhe o que importa.","As pendências começaram a sair da lista. Preserve a direção."]],
 pace:[
 ["Seu ritmo vem diminuindo. Veja o que mudou e prepare uma retomada possível.","Já conversamos sobre seu ritmo. Experimente um ajuste na rotina.","A dificuldade permanece. Vamos encontrar um caminho que você consiga sustentar.","Você voltou a avançar. Mantenha o ritmo."],
 ["A trajetória pede uma revisão da rotina.","O ritmo voltou a oscilar. Reveja o planejamento.","A direção ainda não mudou. Experimente outra estratégia.","Sua trajetória voltou a ganhar direção."],
 ["Quero que reveja o ritmo que vinha construindo.","Já conversamos sobre essa oscilação. O que mudou desde então?","O padrão continua. Quero uma estratégia de retomada, não novas promessas.","Você recuperou parte do ritmo. Sustente a evolução."],
 ["O gráfico perdeu altitude. Corrija a rota.","A trajetória voltou a recuar. Revise a estratégia.","A rota continua apontando para trás. Mude a próxima decisão.","A trajetória voltou a apontar para a frente. Preserve o método."]]
};
const coachingTopics={drop:"pace",dropAfterPeak:"pace",repeatedDrop:"pace",stagnation:"pace",decliningScore:"pace",inactivity:"pace",inactivityPattern:"pace",priorities:"focus",focusMiss:"focus",repeatedHabit:"habits",taskIssue:"tasks"};
const coachingReasons={difficulty:"Dificuldade com o conteúdo",focus:"Dificuldade de concentração",rest:"Necessidade de descanso",external:"Interrupção externa",organization:"Organização do tempo",unknown:"Prefiro não informar"};
const coachingChallengeLines={pauses:["Uma sessão não precisa virar uma expedição. Organize os intervalos.","A trajetória se perde quando cada pausa vira um desvio. Reveja o caminho."],partial:["Você dividiu a sessão. Dê direção a cada etapa.","Uma coleção de reinícios não substitui um plano claro."],focus:["A prioridade que você escolheu precisa aparecer nas ações.","Sua ambição está pronta. E a execução?"],habits:["Disciplina é o que permanece quando o entusiasmo passa.","Uma rotina não se constrói por decreto. Prepare a próxima ocorrência."],tasks:["Não deixe suas responsabilidades orbitarem eternamente a mesma lista.","Pendências não desaparecem por inércia. Encaminhe a próxima."],pace:["A dificuldade apareceu. Mude a abordagem, não abandone o objetivo.","Até uma nave corrige a rota. Insistir na direção errada não é perseverança."]};
function sessionRhythm(snap,session){
 const t=session.timing,positive=n=>Number.isFinite(Number(n))&&Number(n)>=0;
 if(!t||!["done","progress"].includes(session.status)||!["done","partial"].includes(t.status)||!t.finishedAt||snap.pause||snap.availability?.mode==="rest"||session.durationCorrected||!positive(t.studyMs)||!positive(t.pauseMs)||Number(t.studyMs)<600000||session.actualMin==null||Math.abs(Number(session.actualMin)-Number(t.studyMs)/60000)>1||(t.corrections||[]).some(c=>["split_from","split_to","transfer","manual_time_adjustment"].includes(c.type)))return null;
 const start=Date.parse(t.startedAt),end=Date.parse(t.finishedAt),ms=Number(t.studyMs),pause=Number(t.pauseMs);
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return null;
 const pauses=(Array.isArray(t.pauses)?t.pauses:[]).filter(p=>Number.isFinite(p.startedAt)&&Number.isFinite(p.endedAt)&&p.endedAt>p.startedAt&&p.startedAt>=start&&p.endedAt<=end);
 const unplanned=pauses.filter(p=>["rest","other"].includes(p.kind)&&!p.plannedMinutes&&!p.reason);
 const unplannedMs=Math.min(pause,unplanned.reduce((n,p)=>n+p.endedAt-p.startedAt,0));
 const partials=new Set((Array.isArray(t.mentorSegments)?t.mentorSegments:[]).filter(e=>e.kind==="partial"&&Number.isFinite(e.at)&&e.at>=start&&e.at<=end).map(e=>e.at));
 if(t.status==="partial")partials.add(end);
 const resumed=(Array.isArray(t.mentorSegments)?t.mentorSegments:[]).filter(e=>e.kind==="resume"&&Number.isFinite(e.at)&&Number.isFinite(e.previousEnd)&&partials.has(e.previousEnd)&&e.at>=e.previousEnd&&e.at<=end);
 return {date:snap.date,id:session.id,subject:session.discipline||"Estudos",study:ms/60000,pause:pause/60000,elapsed:Math.max(0,end-start-(t.administrativeIntervals||[]).reduce((n,q)=>n+Math.max(0,Math.min(end,q.end)-Math.max(start,q.start)),0))/60000,unplanned:unplannedMs/60000,count:pauses.filter(p=>!p.administrativeContinuation).length,partial:partials.size,resumes:new Set(resumed.map(e=>e.previousEnd)).size,stretched:unplannedMs>=Math.max(1800000,ms*.6)||unplanned.filter(p=>p.endedAt-p.startedAt>=120000).length>=5};
}
function rhythmRows(rows){return rows.flatMap(s=>(s.studies||[]).map(q=>sessionRhythm(s,q)).filter(Boolean));}
function coachingLedger(){return Object.values(ev.mentor.coachingLedger||{}).filter(e=>e&&e.topic&&validDate(e.day)&&validDate(e.shown)&&typeof e.text==="string");}
function rhythmContext(day){return ev.mentor.coachingReasons?.[day]?.reason||"";}
function coachingVoice(topic,stage,profile,prior,day,context){
 const style=profile==="hard"?"hard":(["gentle","firm","strict"].includes(ev.settings.bossVoice?.[profile])?ev.settings.bossVoice[profile]:profile);
 const index=Math.max(0,["gentle","firm","strict","hard"].indexOf(style));
 const variant=index>=2&&stage===0&&stableHash(day+topic)%2===0?coachingChallengeLines[topic][index-2]:null,line=variant||coachingLines[topic][index][stage];
 const previous=prior.at(-1);
 let prefix="";
 if(previous&&stage>0&&stage<3&&previous.day<day)prefix="Em "+previous.shown.split("-").reverse().join("/")+", conversei com você sobre esse assunto. ";
 if(previous&&stage===3)prefix="Já conversamos sobre esse ponto. ";
 const reason=rhythmContext(day)||rhythmContext(prior.at(-1)?.day);
 const contextLine=topic==="pauses"&&reason==="difficulty"?["Se o conteúdo está difícil, volte aos fundamentos antes de prosseguir.","Experimente revisar os fundamentos ou dividir o conteúdo em partes menores.","Se a abordagem não funciona, volte aos fundamentos. Quero entendimento, não pressa.","O conteúdo não exige uma corrida. Volte aos fundamentos e corrija a estratégia."][index]:topic==="pauses"&&reason==="focus"?"Experimente blocos menores para manter a atenção.":topic==="pauses"&&reason==="organization"?"Planeje os intervalos antes de iniciar a próxima sessão.":"";
 return contextLine&&stage<3?prefix+contextLine:prefix+line;
}
function coachingObservation(rows,day,base,context="daily",ranked=[],excludedTopic=null){
 const eligible=rows.filter(s=>s.date<=day&&s.date>=add(day,-20)&&!s.pause&&s.availability?.mode!=="rest");
 const recent=eligible.filter(s=>s.date>=add(day,-6)),timed=rhythmRows(recent),allTimed=rhythmRows(eligible);
 const current=context==="daily"?timed.filter(r=>r.date===day):timed;
 const ledger=coachingLedger().filter(e=>e.day<day&&e.shown<=day).sort((a,b)=>a.day.localeCompare(b.day)||a.shown.localeCompare(b.shown));
 const candidates=[];
 const push=(topic,severity,dates,recovered=false)=>{if(topic===excludedTopic||!coachingLines[topic]||!dates.length)return;const last=dates.slice().sort().at(-1);const prior=ledger.filter(e=>e.topic===topic),lastAdvice=prior.at(-1);
  const fresh=lastAdvice?dates.filter(d=>d>lastAdvice.day&&d>=lastAdvice.shown):dates;
  if(recovered&&(!lastAdvice||lastAdvice.stage===3||!fresh.length))return;
  if(!recovered&&lastAdvice&&(lastAdvice.stage!==3&&(!fresh.length||lastAdvice.shown>=add(day,-2))))return;
  const count=new Set(prior.filter(e=>e.stage!==3&&e.day>(prior.filter(q=>q.stage===3).at(-1)?.day||"")).map(e=>e.shown)).size;
  const stage=recovered?3:lastAdvice?.stage===3?0:count>=2?2:count?1:0;
  const evidenceDays=[...new Set(dates)].sort();
  candidates.push({topic,stage,prior,severity:severity+(stage===2?4:0),last,evidenceDays});
 };
 const problematic=current.filter(r=>r.stretched&&!["rest","external","difficulty"].includes(rhythmContext(r.date)));
 const partial=current.filter(r=>r.partial>0);
 if(problematic.length)push("pauses",context==="daily"?76:72,problematic.map(r=>r.date));
 if(partial.length)push("partial",context==="daily"?58:52,partial.map(r=>r.date));
 for(const topic of ["pauses","partial"]){const previous=ledger.filter(e=>e.topic===topic).at(-1);if(previous&&previous.stage!==3){const later=allTimed.filter(r=>r.date>previous.day&&r.date>=previous.shown);const clean=later.filter(r=>topic==="pauses"?!r.stretched:r.partial===0);if(later.length>=3&&clean.length===later.length&&new Set(clean.map(r=>r.date)).size>=2)push(topic,82,clean.map(r=>r.date),true);}}
 const baseTopic=coachingTopics[base];
 if(baseTopic){const relevant=recent.filter(s=>{const a=s.activities||[];if(baseTopic==="focus")return a.some(q=>q.type==="focus"&&confirmedMiss(q));if(baseTopic==="habits")return a.some(q=>q.type==="habit"&&confirmedMiss(q));if(baseTopic==="tasks")return a.some(q=>q.type==="task"&&confirmedMiss(q));return false;});const paceDates=baseTopic==="pace"?recent.filter(s=>{const earlier=eligible.filter(q=>q.date<s.date);const pace=narrativePace(studyDay(s),earlier.map(q=>studyDay(q)),true);return ["drop","dropAfterPeak","repeatedDrop"].includes(pace)||(s.studies||[]).length>0&&(s.studies||[]).every(confirmedMiss);}).map(s=>s.date):relevant.map(s=>s.date);push(baseTopic,baseTopic==="focus"?88:78,paceDates);}
 if(context==="overall"){for(const [topic,kind] of [["focus","focus"],["habits","habit"],["tasks","task"]]){const misses=recent.filter(s=>(s.activities||[]).some(a=>a.type===kind&&confirmedMiss(a)));if(misses.length)push(topic,topic==="focus"?84:73,misses.map(s=>s.date));}}
 const previousPace=ledger.filter(e=>e.topic==="pace").at(-1);if(previousPace&&previousPace.stage!==3){const after=eligible.filter(q=>q.date>previousPace.day&&q.date>=previousPace.shown&&studyEvidence(q.studies).known);const before=eligible.filter(q=>q.date<=previousPace.day&&q.date>=add(previousPace.day,-6)&&studyEvidence(q.studies).known);const mean=list=>list.reduce((n,q)=>n+actualStudy(q),0)/Math.max(1,list.length);if(after.length>=3&&before.length>=2&&mean(after)>mean(before)*1.2&&mean(after)>=mean(before)+20&&after.every(q=>studyCapacity(q)>0)&&before.every(q=>studyCapacity(q)>0)&&after.reduce((n,q)=>n+studyCapacity(q),0)/after.length<=before.reduce((n,q)=>n+studyCapacity(q),0)/before.length*1.2)push("pace",83,after.map(q=>q.date),true);}
 for(const [topic,kind] of [["focus","focus"],["habits","habit"],["tasks","task"]]){const prev=ledger.filter(e=>e.topic===topic).at(-1);if(!prev||prev.stage===3)continue;const later=eligible.filter(s=>s.date>prev.day&&s.date>=prev.shown&&(s.activities||[]).some(a=>a.type===kind));const clean=later.filter(s=>(s.activities||[]).filter(a=>a.type===kind).every(a=>a.status==="done"));if(clean.length>=2&&clean.length===later.length)push(topic,83,clean.map(s=>s.date),true);}
 const previousTopic=ledger.at(-1)?.topic;
 return candidates.sort((a,b)=>(b.severity-(b.topic===previousTopic?18:0))-(a.severity-(a.topic===previousTopic?18:0))||a.topic.localeCompare(b.topic))[0]||null;
}
function chooseCoaching(rows,day,base,context,profile,ranked=[]){
 if(ev.settings.mentorEnabled===false)return null;
 const key=day+":"+context,existing=ev.mentor.coachingLedger?.[key];
 if(existing?.text&&existing.profile===profile)return existing;
 // A topic already presented in the other surface on this date is not repeated.
 const other=ev.mentor.coachingLedger?.[day+":"+(context==="daily"?"overall":"daily")];
 const picked=coachingObservation(rows,day,base,context,ranked,other?.topic||null);
 if(!picked)return null;
 const text=coachingVoice(picked.topic,picked.stage,profile,picked.prior,day,context);
 return {topic:picked.topic,stage:picked.stage,day,context,profile,text,evidenceDays:picked.evidenceDays};
}
function coachingFallback(base,rows,day,context,profile){
 const topic=coachingTopics[base];if(!topic)return narrativeFor(base,profile,day,context);
 const previous=coachingLedger().filter(e=>e.topic===topic&&e.day<=day&&e.day>=add(day,-2)&&e.stage!==3).at(-1);
 if(!previous)return narrativeFor(base,profile,day,context);
 const last=rows.filter(s=>s.date<=day&&!s.pause&&s.availability?.mode!=="rest").at(-1),p=profile==="hard"?3:Math.max(0,["gentle","firm","strict"].indexOf(ev.settings.bossVoice?.[profile]||profile));
 if(last&&(last.activities||[]).some(a=>a.type==="focus"&&a.status==="done")&&topic!=="focus")return ["Você avançou em compromissos importantes. Prepare o próximo passo.","Houve focos concluídos. Preserve a organização que funcionou.","Você entregou parte dos compromissos importantes. Continue nessa direção.","Há entregas concretas. Faça a próxima etapa contar."][p];
 if(last&&(last.studies||[]).some(a=>a.status==="done"))return ["Você concluiu estudos recentemente. Continue com uma rotina que consiga manter.","Há sessões concluídas no histórico recente. Preserve a continuidade.","Você tem entregas recentes. Quero que mantenha o foco nos próximos compromissos.","Há trabalho concluído. Agora organize a próxima missão viável."][p];
 return ["Reveja o dia com calma e escolha um próximo passo viável.","Observe o conjunto da rotina e organize a próxima etapa.","Quero que organize os próximos compromissos com clareza.","Defina a próxima missão. O caminho continua."][p];
}
function rememberCoaching(entry){
 if(!entry||ev.settings.mentorEnabled===false||!validDate(entry.day)||!coachingLines[entry.topic])return;
 const key=entry.day+":"+entry.context;ev.mentor.coachingLedger||={};
 if(ev.mentor.coachingLedger[key])return;
 ev.mentor.coachingLedger[key]={...entry,shown:today(),at:now()};C.save();
}
function rhythmGrade(score,rows,end,profile){
 if(score==null||!Number.isFinite(score))return score;
 const relevant=rows.filter(s=>s.date>=add(end,-20)&&s.date<=end&&!s.pause&&s.availability?.mode!=="rest");
 const timed=rhythmRows(relevant),days=new Set(timed.map(r=>r.date));
 if(timed.length<5||days.size<3)return score;
 const impacted=timed.filter(r=>r.stretched&&["","organization"].includes(rhythmContext(r.date))&&relevant.some(s=>s.date===r.date&&(s.activities||[]).some(a=>a.type==="focus"&&confirmedMiss(a))));
 if(impacted.length<3||new Set(impacted.map(r=>r.date)).size<3||impacted.length/timed.length<.35)return score;
 return Math.max(0,score-Math.max(1,Math.round(profile.rigor||1)));
}
function coachingDetails(snap){
 if(ev.settings.mentorEnabled===false)return "";
 const rows=rhythmRows([snap]);if(!rows.length)return "";
 const notable=rows.filter(r=>r.stretched||r.partial);if(!notable.length)return "";
 const total=rows.reduce((a,r)=>a+r.pause,0),count=rows.reduce((a,r)=>a+r.count,0),part=rows.reduce((a,r)=>a+r.partial,0),resumes=rows.reduce((a,r)=>a+r.resumes,0);
 const current=rhythmContext(snap.date);
 return '<details class="evo-feedback-details"><summary>Organização das sessões</summary><p>'+E(minutes(total))+' em pausas registradas · '+count+' intervalo(s) · '+part+' encerramento(s) parcial(is) · '+resumes+' retomada(s).</p><p class="note">'+notable.slice(0,3).map(r=>E(r.subject)+': '+E(minutes(r.study))+' de estudo · '+E(minutes(r.elapsed))+' entre início e término').join('<br>')+'</p><p class="note">O que dificultou seu ritmo neste dia? Responder é opcional.</p><div class="section-stack" data-coaching-reason>'+Object.entries(coachingReasons).map(([key,label])=>'<button type="button" class="btn small ghost" data-s4="coachingReason" data-date="'+A(snap.date)+'" data-reason="'+A(key)+'" aria-pressed="'+String(current===key)+'">'+E(label)+'</button>').join("")+'</div></details>';
}

function reviewTone(snap,final=false){
 const n=dailyCounts(snap),ended=assessmentEnded(snap,final),classification=dayClassification(snap,final),rest=classification==="rest",activities=snap.activities||[],sessions=snap.studies||[];
 const provisionalFocus=activities.filter(a=>a.type==="focus"&&assumedMiss(snap,a,final)).length,provisionalHabits=activities.filter(a=>a.type==="habit"&&assumedMiss(snap,a,final)).length,unresolvedStudies=sessions.filter(a=>assumedMiss(snap,a,final)).length;
 const due=activities.filter(a=>a.type==="task"&&a.dueDate&&a.dueDate<=snap.date);
 const habits=activities.filter(a=>a.type==="habit"),habitMiss=habits.filter(a=>["notdone","moved"].includes(a.status)).length;
 const dueDone=due.filter(a=>a.status==="done").length;
 const model=dailyModel(snap,final),rate=model.rate;
 if(rate===null){const excused=classification==="excused",pause=rest||excused;return {kind:pause?"rest":"unknown",label:excused?"Ausência justificada":rest?"Descanso":"Sem dados suficientes",description:pause?"Registro do dia preservado.":"Ainda não tenho registros suficientes para avaliar este dia.",rate:null,narrative:pause?restMessage(snap,classification,mentorTone()):narrativeFor("forming",mentorTone(),snap.date),narrativeEvent:pause?"rest":"forming",quote:selectQuote(pause?"rest":"forming",mentorTone(),snap.date)};}
 const kind=rate>=80?"good":rate>=60?"mid":"bad",label=rate>=90?"Excelente desempenho":rate>=80?"Muito bom":rate>=70?"Bom desempenho, com ajustes":rate>=60?"Cumprimento parcial":"Abaixo do planejado";
 const sections=[],focusGap=n.foci-n.doneFocus,habitGap=n.habitCount-n.habitDone;
 const addSection=(title,tone,items)=>{const unique=[...new Set(items.filter(Boolean))];if(unique.length)sections.push({title,tone,items:unique});};
 const focusItems=[],studyItems=[],habitItems=[],taskItems=[];
 const allFocus=n.foci>0&&n.doneFocus===n.foci;
 if(allFocus)focusItems.push("Você entregou todos os focos do dia.");
 if(n.missedFocus)focusItems.push("Há "+n.missedFocus+" foco(s) não realizado(s) ou remanejado(s). Priorize os compromissos que assumiu.");
 if(provisionalFocus)focusItems.push(provisionalFocus+" foco(s) ficaram sem conclusão registrada ao término do dia. Confira os registros.");
 else if(focusGap>n.missedFocus)focusItems.push("Ainda falta confirmar a conclusão de "+(focusGap-n.missedFocus)+" foco(s).");
 const evidence=studyEvidence(sessions),trend=model.trend;
 if(n.studiesDone)studyItems.push("Você concluiu "+n.studiesDone+" sessão(ões) de estudo.");
 if(n.studiesNotDone)studyItems.push(n.studiesNotDone+" sessão(ões) registrada(s) como não realizada(s).");
 if(unresolvedStudies)studyItems.push(unresolvedStudies+" sessão(ões) ficaram sem conclusão registrada ao término do dia. Confira os registros.");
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
 if(provisionalHabits)habitItems.push(provisionalHabits+" rotina(s) ficaram sem conclusão registrada ao término do dia. Confira os registros.");
 else if(habitGap>habitMiss)habitItems.push("Ainda falta confirmar "+(habitGap-habitMiss)+" rotina(s).");
 if(model.tasks.issues.length){
  const advice="Reserve tempo para resolvê-la.";
  const rows=model.tasks.issues.slice(0,2).map(taskIssueText);
  taskItems.push(...rows.map(line=>line.endsWith(advice)?line.slice(0,-advice.length).trim():line));
  if(rows.some(line=>line.endsWith(advice)))taskItems.push("Reserve tempo para resolver as tarefas pendentes.");
 }else if(due.length>dueDone)taskItems.push("Há "+(due.length-dueDone)+" tarefa(s) com prazo a conferir.");
 addSection("Compromissos",focusGap?"warning":"good",focusItems);
 addSection("Estudos",trend.kind==="drop"||n.studiesNotDone||unresolvedStudies?"warning":evidence.missing?"neutral":"good",studyItems);
 addSection("Rotinas",habitGap?"warning":"good",habitItems);
 addSection("Tarefas",model.tasks.issues.length||due.length>dueDone?"warning":"neutral",taskItems);
 if(!sections.length&&dueDone)addSection("Tarefas","good",[dueDone+" tarefa(s) com prazo concluída(s)."]);
 if(!sections.length)addSection("Registros","neutral",["Confira os compromissos registrados nesta data."]);
 const confirmedFailure=n.missedFocus||habitMiss||n.studiesNotDone||model.tasks.issues.length;
 const ranked=rate<80&&(ended||confirmedFailure)?{key:focusGap?"focus":trend.kind==="drop"||n.studiesNotDone||unresolvedStudies?"study":habitGap?"habits":"tasks",action:"Retome os compromissos pendentes."}:null;
 const communication=mentorCommunication(rate,model.trend.kind,null,mentorTone(),ranked,snap.date),quote=communication.quote;
 const narrativeEvent=dailyMentorEvent(snap,model,ended),coaching=ended?chooseCoaching([...closedRows(add(snap.date,-20),add(snap.date,-1)),snap],snap.date,narrativeEvent,"daily",mentorTone()):null;
  return {kind,label:mentorTone()==="hard"?communication.heading:label,description:sections.flatMap(section=>section.items).join(" "),sections,rate,quote,model,narrativeEvent,narrative:rate===100?excellenceMessage(mentorTone()):coaching?.text||coachingFallback(narrativeEvent,[snap],snap.date,"daily",mentorTone()),coaching:rate===100?null:coaching};
}
function visualSummary(snap,final=false){
 const n=dailyCounts(snap),rating={...displayRating(snap,final)};if(final&&snap.reviewRating?.narrative&&rating.profile===snap.reviewRating.profile&&rating.rate===snap.reviewRating.rate&&rating.kind===snap.reviewRating.kind)rating.narrative=snap.reviewRating.narrative;if(final&&snap.reviewRating?.quote&&rating.profile===snap.reviewRating.profile&&rating.kind===snap.reviewRating.kind)rating.quote=snap.reviewRating.quote;if(!final&&rating.quote&&snap.date<=today())rememberQuote(rating.quote,snap.date,"daily",rating.quote.group);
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
 '</summary><div class="evo-analysis-content">'+analysis+(final?originalComparison(snap,rating):rating.profile?'<p class="note s4-boss-attribution">Avaliado por '+E(bossNames[rating.profile]||"Orientador")+'</p>':"")+'</div></details>'+(rating.narrative?'<p class="evo-daily-narrative">'+(rating.rate===100&&snap.reviewRating?.criteriaVersion==="6.10"?bossIdentity(rating.profile)+" ":"")+E(presentMentorNarrative(rating.narrative))+'</p>':"")+(final&&!snap.reviewRating?'<p class="note">Avaliação retrospectiva: a nota original não foi armazenada nesta versão do registro.</p>':"")+(rating.quote?'<figure class="evo-daily-quote"><blockquote>'+E(rating.quote.quote)+'</blockquote><figcaption>'+(rating.quote.url?'<a href="'+A(rating.quote.url)+'" target="_blank" rel="noopener noreferrer">'+E(rating.quote.author)+'</a>':E(rating.quote.author))+(rating.quote.translation?" · tradução livre":"")+'</figcaption></figure>':"")+'</section>'+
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
 (snap.pause?'<p class="note">'+E(recordedStudy(snap)?"Programação original: pausa":snap.pause.kind==="compromisso"?"Ausência justificada":"Descanso registrado")+(snap.pause.reason?" · "+E(snap.pause.reason):"")+'</p>':"");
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
 '<p class="note">'+n.unmarked+' registro(s) pendente(s). Confira os compromissos que ficaram sem conclusão antes de finalizar.</p>'+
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
 '<label class="evo-review-confirm"><input type="checkbox" name="reviewed" required><span><strong>Conferi os dias e autorizo o fechamento definitivo</strong><small>Os registros serão preservados como estão. Confira as pendências antes de confirmar.</small></span></label>'+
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
 const date=dates[index],snap=correctedSnapshot(ev.closed[date]);
 if(!snap){showFinishedFeedback(dates,index+1);return;}
 C.openModal("Feedback do dia",'<div class="section-stack evo-feedback-modal">'+
 '<p class="note">'+E(fmt(date,true))+(dates.length>1?' · '+(index+1)+' de '+dates.length+' dias finalizados':"")+'</p>'+
 visualSummary(snap,true)+coachingDetails(snap)+
 '<details class="evo-feedback-details"><summary>Consultar registros individuais</summary><h3>Atividades</h3><div class="review-lines">'+
 ((snap.activities||[]).filter(x=>!x.removedEvidence).map(x=>reviewLine(x.title,x.status,x.estimatedMin,x.actualMin)).join("")||'<p class="note">Nenhuma atividade.</p>')+'</div>'+
 '<h3>Estudos</h3><div class="review-lines">'+((snap.studies||[]).map((x,i)=>reviewStudyLine(x,i)).join("")||'<p class="note">Nenhum estudo.</p>')+'</div></details>'+
 '<div class="modal-footer"><button class="btn primary" data-s4="feedbackNext" data-index="'+(index+1)+'">'+(index===dates.length-1?"Concluir e ir para hoje":"Próximo feedback →")+'</button></div></div>');
 // A lista serve somente para navegação entre feedbacks; nenhuma alteração é permitida após o fechamento.
 feedbackDates=dates.slice();const displayed=displayRating(snap,true);if(displayed.profile===snap.reviewRating?.profile)rememberCoaching(snap.reviewRating.coaching);else rememberCoaching(displayed.coaching);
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
 const rating=datedRating(correctedSnapshot(snap),true); if(rating.quote)rememberQuote(rating.quote,date,"daily",rating.quote.group);snap.reviewRating=clone({profile:rating.profile,criteriaVersion:"6.10",kind:rating.kind,label:rating.label,description:rating.description,sections:rating.sections||[],rate:rating.rate,quote:rating.quote,narrative:rating.narrative,narrativeEvent:rating.narrativeEvent,coaching:rating.coaching||null});
 ev.closed[date]=clone(snap);
 if(!p.closedDays.includes(date))p.closedDays.push(date);
 ev.events||=[];ev.events.push({kind:"day_closed",date,at:snap.confirmed});
 awardMilestones();if(hardActive())awardCommandReward();
 const weekStart=periodStart("week",date),weekEnd=periodEnd("week",date);
 if(weekEnd<today()&&!pendingDates(add(weekEnd,1)).length&&!ev.weekRatings?.[weekStart]){
  const profile=profileForDate(weekEnd)||mentorTone();const w=withProfile(profile,()=>mentorWeek(date,null,false,false));if(w.score!=null){ev.weekRatings||={};ev.weekRatings[weekStart]={score:w.score,profile,provisional:w.provisional,through:w.through,criteriaVersion:"6.10",confirmed:now()};}
 }
 C.save();return snap;
}
function periodData(kind,date,preview=true,range=null){
 const start=range?.from||(kind==="all"?first():periodStart(kind,date)),end=range?.to||(kind==="all"?today():periodEnd(kind,date));
 const from=start<first()?first():start;
 const rows=[],corrections=correctionIndex();let open=0,unobserved=0,pastDays=0;
 for(let d=from;d<=end;d=add(d,1)){
  const closed=correctedSnapshot(ev.closed[d],corrections);
  if(closed)rows.push(closed);
  else if(d<=today()){
   pastDays++;
   if(hasCommitment(d)){open++;if(preview)rows.push(correctedSnapshot(capture(d),corrections));}
   else if(preview&&(d<today()&&contextForDay(d)||d===today()&&C.resolveAvailability(d)?.mode==="rest")){const snap=capture(d);if(d<today()){snap.availability=snap.dayContext?.availability||null;snap.availableMin=snap.dayContext?.availableMin??null;snap.pause=null;}rows.push(correctedSnapshot(snap,corrections));}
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
  if(dayClassification(snap)==="work")count.workDays++;
  if(restDay(snap)){if(extraRest(snap)){count.unplannedPauses++;if(snap.pause?.declaredSameDay)count.lateRest++;}else count.rest++;}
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
  daily.push({date:snap.date,closed:!!snap.confirmed,studyMin:snap.result.actualStudyMin||0,studyKnown:restDay(snap)||(snap.result.recordedStudies||0)>0||snap.studies.some(v=>v.actualMin!=null),studyPlannedMin:snap.studies.length?(snap.plan.studyMin??snap.studies.reduce((n,v)=>n+Number(v.plannedMin||0),0)):null,
   focus:n.foci,doneFocus:n.doneFocus,rest:restDay(snap),paused:snap.pause?.kind||"",plannedMin:snap.plan.totalMin||0});
 }
 let changes=0;
 for(const x of (window.OrbitaUndo?.effectiveEvents(p.events)||p.events||[])){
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
 const events=window.OrbitaUndo?.effectiveEvents(p.events)||p.events||[];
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
function seasonalKey(item){return item?.id||"";}
function seasonalOptions(item){
 const p=state.settings?.seasonal||{},q=item&&p.occasions?.[seasonalKey(item)]||{};
 const flag=id=>p[id]!==false&&q[id]!==false;
 return {enabled:flag("enabled"),labels:flag("labels"),theme:flag("theme"),effects:flag("effects"),decorations:flag("decorations"),voices:flag("voices"),hard:flag("hard"),mode:[0,1,2].includes(q.mode)?q.mode:[0,1,2].includes(p.mode)?p.mode:1,zoom:Math.min(150,Math.max(80,Number(q.zoom??p.zoom)||100))};
}
function seasonalWrite(id,value,key=""){
 state.settings||={};const p=state.settings.seasonal||={};
 if(key){p.occasions||={};p.occasions[key]={...p.occasions[key],[id]:value};}
 else p[id]=value;
 C.save?.();
}
function seasonalFields(p,prefix,individual=false){
 const rows=[["enabled","Exibir comemoração"],["labels","Identificação"],["theme","Aparência temática"],["decorations","Decorações"],["effects","Animações"],["voices","Comentários dos orientadores"],["hard","Eventos do Implacável"]];
 return rows.filter(([id])=>id!=="hard"||hardActive()).map(([id,label])=>C.prefRow(label,C.prefSwitch(prefix+id,label,p[id]!==false))).join("")+
 C.prefRow("Tamanho do nome",'<input type="range" min="80" max="150" step="10" value="'+(p.zoom||100)+'" id="'+prefix+'zoom" aria-label="Tamanho do nome">')+
 (!individual?C.prefRow("Abrir identificação",C.prefSwitch(prefix+"open","Abrir identificação",p.mode!==0)):"");
}
function seasonalPreview(label,p,theme=""){
 const themes={christmas:"🎄",halloween:"☾",junina:"◇",carnival:"✦",silver:"✧",easter:"✿",rose:"♡",blue:"✦",violet:"◇",brasil:"✦",earth:"♧"};
 const mark=p.enabled&&p.theme&&p.decorations&&theme?themes[theme]||"":"";
 return '<div class="s4-seasonal-preview"'+(p.enabled&&p.theme&&theme?' data-preview-festival="'+A(theme)+'"':"")+'><div class="s4-seasonal-preview-line" style="--seasonal-zoom:'+p.zoom/100+'">'+(p.enabled&&p.labels?'<span class="s4-seasonal-preview-star">✧</span>'+(p.mode!==0?'<span>'+E(label)+'</span>':""):'<span class="note">Identificação oculta</span>')+(mark?'<span aria-hidden="true" class="s4-seasonal-preview-mark'+(p.effects?' s4-seasonal-preview-motion':'')+'">'+E(mark)+'</span>':"")+'</div></div>';
}
function seasonalOccasions(){
 const now=today(),year=Number(now.slice(0,4)),stored=state.settings?.seasonal?.occasions||{},items=new Map();
 // Only recurring occasions whose date has already occurred within the user's timeline.
 const earliest=String(year-1)+"-01-01",first=state.firstAccess||now;
 for(let d=first>earliest?first:earliest;d<=now;d=add(d,1)){
  for(const item of seasonalDates(d))items.set(item.id,{...item,label:item.id==="christmas"?"Natal":item.id==="junina"?"São João":item.label});
 }
 // Saved customizations remain editable even when imported from another device.
 for(const [id,raw] of Object.entries(stored))if(raw?.label&&typeof raw.label==="string"){
  const item=items.get(id);items.set(id,{id,label:raw.label,theme:item?.theme||raw.previewTheme||""});
 }
 return [...items.values()].sort((a,b)=>a.label.localeCompare(b.label,"pt-BR"));
}
function seasonalPreferences(){
 const p=seasonalOptions(),items=seasonalOccasions();
 const list=items.map(item=>'<button type="button" class="btn ghost small" data-s4="seasonalSaved" data-key="'+A(item.id)+'">'+E(item.label)+'</button>').join("");
 return '<details class="pref-details s4-seasonal-options"><summary>Datas especiais</summary><div class="pref-detail-body">'+seasonalPreview("Data especial",p)+seasonalFields(p,"s4-seasonal-")+'<details class="pref-details s4-seasonal-individual"><summary>Personalizar por comemoração</summary><div class="pref-detail-body s4-seasonal-saved">'+(list||'<p class="note">Nenhuma comemoração disponível.</p>')+'</div></details></div></details>';
}
function seasonalSettingsOpen(){return $("view")?.dataset?.route==="configuracoes"&&C.preferenceSection==="appearance";}
function seasonalKeepOpen(){if(!seasonalSettingsOpen())return;for(const selector of [".s4-seasonal-options",".s4-seasonal-individual"]){const el=document.querySelector?.(selector);if(el)el.open=true;}}
let seasonalEditingKey="",seasonalEditingLabel="",seasonalEditingTheme="";
function seasonalEdit(key,label,theme=""){
 if(!seasonalSettingsOpen()||!key||!label)return;
 seasonalEditingKey=key;seasonalEditingLabel=label;
 const raw=state.settings?.seasonal?.occasions?.[key]||{};
 seasonalEditingTheme=theme||raw.previewTheme||"";
 const p={...raw,zoom:raw.zoom??seasonalOptions().zoom};
 C.openModal(label,seasonalPreview(label,seasonalOptions({id:key}),seasonalEditingTheme)+seasonalFields(p,"s4-occasion-",true),'<button type="button" class="btn ghost" data-s4="seasonalReset">Restaurar padrão</button><button type="button" class="btn primary" data-action="closeModal">Concluir</button>');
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
const seasonalDevelopments={"newyear":"g:Podemos fazer uma lista de desejos sem transformá-la numa lista de cobranças?|e:Sim. Escolha uma direção e examine as condições.|x:Uma decisão concreta é mais útil que vinte promessas.|i:Comece pelo que é possível.|g:Quero que o próximo ciclo preserve também a convivência.|e:Um novo ano não elimina a trajetória anterior.|x:Registre o que aprendeu.|i:Prossiga com responsabilidade.","carnival":"g:Então eu organizo um bloco imaginário?|e:Uma celebração tem várias formas; não é obrigatória.|x:Respeite as escolhas de quem quer festejar ou descansar.|i:Sem interromper a execução de ninguém.|g:Até a nossa marchinha será silenciosa.|e:Uma boa solução para personagens digitais.|x:Que tal reconhecer a diversidade das tradições brasileiras?|i:Aprovado. Sem desfile obrigatório.","math":"e:Vamos propor uma pergunta: por que verificar uma resposta?|x:Porque um resultado certo pode vir de um procedimento errado.|g:E explicar o caminho ajuda a perceber a dúvida.|i:Teste em outro exemplo.|e:A matemática também é investigação.|x:Precisão não exige decorar sem compreender.|g:Então a fatia de pi fica só na brincadeira.|i:Uma conclusão exata.","april":"g:Então ninguém acreditou na minha brincadeira?|e:Uma afirmação surpreendente merece verificação.|x:O humor não deve criar confusão sobre compromissos reais.|i:As regras não mudaram.|g:Está bem, nenhuma pegadinha na agenda.|e:Brincadeira claramente identificada.|x:Uma boa lição sobre fontes.|i:Reunião encerrada. Desta vez, verdade.","easter":"g:Uma ocasião de renovação pode significar coisas diferentes para cada pessoa.|e:Exatamente, tradições e crenças merecem respeito.|x:Podemos refletir sem impor uma interpretação.|i:Sem compromissos inventados.|g:Gostei. Um gesto de gentileza basta.|e:E o chocolate imaginário não altera nada.|x:A intenção foi compreendida.|i:Continuem conforme suas escolhas.","love":"g:E o que vocês consideram importante numa relação?|e:Respeito mútuo, comunicação e limites.|x:Responsabilidade sem controle excessivo.|i:Lealdade sem coerção.|g:Então cuidar de alguém não significa decidir por essa pessoa.|e:Uma distinção necessária.|x:Palavras e ações precisam ser coerentes.|i:Recebido. Sem carta de vinte páginas.","junina":"g:Vou desenhar bandeirinhas para nossa sala imaginária.|e:São João tem tradições diversas, especialmente no Nordeste.|x:Uma oportunidade de conhecer música, dança e história.|i:Sem transformar festa em obrigação.|g:E uma quadrilha com quatro robôs?|e:Precisaria de passos coordenados.|x:Sem exigir que todos participem.|i:Minha contribuição será observar.","mothers":"e:Há pessoas que vivem essa data de modos muito diferentes.|g:Sim, algumas lembram com alegria, outras com saudade.|x:Não presumir que todas as famílias sejam iguais.|i:Respeite as circunstâncias.|g:Uma saudação discreta é suficiente.|e:Sem transformar o afeto em obrigação.|x:Reconheça o cuidado quando fizer sentido.|i:Concordo.","fathers":"g:Algumas pessoas celebram figuras paternas diferentes.|e:E outras preferem passar o dia sem celebração.|x:Não há uma obrigação universal.|i:Respeite a escolha.|g:Que o cuidado e o respeito sejam reconhecidos.|e:Uma mensagem adequada.|x:Sem presumir relações familiares.|i:Recebido.","student":"g:Aprender pode acontecer em muitos lugares.|e:Um estudante desenvolve autonomia ao investigar.|x:Com prática e revisão.|i:Não confunda presença com aprendizagem.|g:E não transforme uma dificuldade em julgamento pessoal.|e:Conhecer a dúvida ajuda a escolher o método.|x:Compreensão antes de aparência.|i:Continue com propósito.","independence":"g:Uma data nacional pode incentivar curiosidade sobre a história.|e:É importante distinguir acontecimentos, interpretações e símbolos.|x:Compare fontes e considere o contexto.|i:Sem reduzir a história a slogans.|g:E respeite perspectivas diferentes.|e:Conhecimento histórico exige investigação.|x:Uma comemoração não substitui o estudo dos fatos.|i:Correto.","children":"g:Quando crianças fazem muitas perguntas, isso pode ser uma oportunidade.|e:Curiosidade favorece a investigação.|x:Respostas precisam respeitar a idade e o contexto.|i:Sem ridicularizar dúvidas.|g:E adultos também podem aprender com perguntas simples.|e:Uma boa pergunta pode revelar uma lacuna.|x:Aprender exige humildade intelectual.|i:Descobrir e verificar.","teacher":"g:Um professor pode mudar a maneira como alguém enxerga um assunto.|e:Especialmente quando desenvolve autonomia.|x:Ensinar também exige disposição para aprender.|i:Respeito ao trabalho real.|g:Então deixamos uma mensagem de agradecimento?|e:Sim, sem presumir experiências iguais.|x:Reconhecer a importância da educação.|i:Saudação registrada.","halloween":"g:Será que devemos fazer uma reunião à luz de velas imaginárias?|e:Desde que seja apenas uma decoração.|x:Nenhuma brincadeira pode esconder o conteúdo.|i:Sem sustos durante o cronômetro.|g:Então a aranha pode ficar nos bastidores.|e:Uma aranha decorativa, naturalmente.|x:O verdadeiro mistério é como esta reunião durou tanto.|i:Encerrado.","conscience":"g:Também precisamos lembrar que pessoas não se resumem a uma data.|e:Igualdade e reconhecimento exigem atenção contínua.|x:Conhecer a história inclui ouvir fontes diversas e examinar preconceitos.|i:Dignidade não é negociável.|g:Que a reflexão seja respeitosa.|e:Sem transformar experiências em estereótipos.|x:Uma data para aprender e reconhecer.|i:Respeito sempre.","christmas":"g:Podemos desejar um bom momento sem presumir a tradição de ninguém.|e:Sim, cada pessoa vive a data de uma forma.|x:Uma saudação respeitosa não cria obrigação.|i:Sem alterar compromissos automaticamente.|g:Vou deixar as luzes simbólicas bem discretas.|e:Ótimo. O descanso e a convivência têm seu lugar.|x:Uma ocasião de reflexão.|i:Feliz Natal.","yearend":"e:Um balanço não deve considerar apenas o que ficou pendente.|x:Também precisa reconhecer o que realmente foi construído.|g:E o que aprendemos quando algo não saiu como esperado.|i:Sem inventar resultados.|e:Podemos escolher uma direção para o próximo ciclo.|x:Com condições realistas.|g:E sem exigir perfeição no primeiro dia.|i:Missão concluída por hoje."},seasonalAlternates={"newyear":"g:Quem trouxe os desejos para o ano novo?|x:Eu trouxe perguntas, não promessas.|e:Uma excelente maneira de começar.|i:Escolha o essencial.|g:Uma pergunta: o que queremos aprender?|x:O que ainda não compreendemos.|e:E como saberemos que avançamos?|i:Com evidência.|g:E tempo para viver?|e:Parte do contexto.|x:Direção consciente.|i:Bom ano.","carnival":"g:O bloco dos Bastidores está oficialmente imaginado!|x:Quantos participantes?|g:Quatro, se todos aceitarem.|i:Três.|e:Ele acabou de recusar educadamente.|g:Então você fica responsável pela segurança imaginária?|i:Não.|x:Respeite a recusa.|g:Tudo bem, cada um celebra como quiser.|e:Uma boa tradição de convivência.|x:Sem cobranças festivas.|i:Encerrado.","math":"x:Proponho um problema sem resposta decorada.|g:Uma pizza circular dividida entre quatro robôs?|e:Qual seria a pergunta?|g:Como repartir igualmente?|i:Quartos.|x:Explique por que a divisão é igual.|e:Cada setor representa a mesma fração do círculo.|g:Agora temos geometria e frações.|i:Sem comer a demonstração.|x:Conhecimento verificado.|g:Feliz dia da Matemática.|i:Pratique.","april":"i:Comunicado: o conselho adotará reuniões de cinco horas.|g:Não pode ser verdade!|e:Qual é a data?|x:Primeiro de abril.|g:Ele fez uma brincadeira!|i:Uma afirmação obviamente falsa.|e:Não precisamos testar a regra na agenda.|x:Sem alterações reais.|g:Vou guardar esse momento.|i:Não faça um relatório.|e:Humor com clareza.|x:Encerrado.","easter":"g:Imaginei quatro ovos de chocolate decorativos.|i:Não temos sistema digestivo.|e:O gesto é simbólico.|x:Cada tradição tem um sentido para quem a pratica.|g:Então podemos desejar uma boa ocasião a todos?|e:Com respeito às diferenças.|i:Sem obrigação de celebrar.|x:Uma mensagem suficiente.|g:O chocolate ficou na imaginação.|i:Excelente.|e:Uma pausa opcional.|x:Boa Páscoa.","love":"g:Qual seria a carta mais curta dos Bastidores?|i:Conte comigo.|g:Isso foi surpreendentemente bonito.|e:Uma frase precisa corresponder a ações.|x:E respeitar os limites da outra pessoa.|g:Então um relacionamento não é uma lista de exigências.|i:Correto.|e:Cuidado e autonomia podem coexistir.|x:Responsabilidade sem controle.|g:Vou lembrar dessa conversa.|i:Sem flores imaginárias.|g:Está bem.","junina":"g:Alguém sabe dançar forró?|e:Em nossa ficção, podemos imaginar.|x:O ritmo precisa ser aprendido.|i:Não participo.|g:E se for apenas uma quadrilha simbólica?|i:Sem formação.|e:Há muitas tradições juninas no Brasil.|x:Vale conhecer suas histórias.|g:Eu cuido das bandeirinhas.|e:E respeitamos quem prefere não participar.|i:Intervalo junino.|g:Viva São João!","student":"x:Hoje lembramos quem se dedica a aprender.|g:Até quem está começando?|x:Especialmente quem está aprendendo a aprender.|e:Uma dúvida bem formulada pode mudar o estudo.|i:Verifique a compreensão.|g:E reconheça o progresso pequeno.|x:Com base em fatos.|e:Sem comparar trajetórias incompatíveis.|i:Continue.|g:Feliz Dia do Estudante!|x:Com respeito a todos os caminhos.|i:Prossiga.","independence":"e:Que perguntas uma data histórica pode levantar?|x:O que aconteceu, quais fontes registram e como interpretar?|g:E quais pessoas viveram os acontecimentos?|i:Examine evidências.|e:Uma narrativa única pode omitir perspectivas.|x:Por isso compare fontes.|g:Sem transformar divergência em ofensa.|i:Respeito.|e:Conhecimento histórico é uma investigação.|x:Não apenas memorização.|g:Uma reflexão importante.|i:Encerrado.","children":"g:Hoje queria propor uma pergunta aparentemente simples: por quê?|e:Uma pergunta que abre investigação.|x:Mas precisa de um objeto concreto.|g:Por que o céu muda de cor?|i:Boa pergunta.|e:Podemos buscar explicações verificáveis.|x:E exemplos adequados.|g:Curiosidade é uma ótima companhia.|i:Quando leva à compreensão.|e:Não é preciso saber tudo para perguntar.|x:Continue investigando.|g:Feliz Dia das Crianças!","teacher":"g:Vamos imaginar uma homenagem aos professores.|x:Sem atribuir frases inventadas a educadores.|e:Reconheça o trabalho de ensinar.|i:E o de preparar aulas.|g:Aprender também depende de quem nos ajuda a compreender.|x:Mas a autonomia do aluno permanece importante.|e:Uma relação de colaboração.|g:Então agradecemos com respeito.|i:Saudação aos professores.|x:Que a educação seja valorizada.|g:Até a próxima aula imaginária.|i:Encerrada.","halloween":"g:Quem apagou as luzes dos Bastidores?|e:É apenas a decoração imaginária.|x:Não precisamos investigar um fantasma.|i:Sem evidência de fantasma.|g:E se o medo for de não compreender um assunto?|e:Esse é um obstáculo concreto.|x:Divida a dúvida em partes.|i:Escolha a primeira e pratique.|g:Vocês transformaram o Halloween em uma aula.|e:Com uma pequena brincadeira.|i:Sem sustos.|g:Até a próxima!","conscience":"e:Hoje é uma oportunidade de refletir sobre história, memória e igualdade.|x:Precisamos considerar contribuições frequentemente invisibilizadas.|g:E reconhecer a diversidade das experiências.|i:Respeito à dignidade.|e:Uma pesquisa cuidadosa ajuda a compreender o contexto.|x:Sem reproduzir estereótipos.|g:Podemos ouvir, aprender e refletir.|i:Sem banalizar a data.|e:A igualdade merece atenção contínua.|x:Conhecimento e responsabilidade.|g:Uma conversa necessária.|i:Respeito.","christmas":"g:Quero propor uma trégua de Natal nos Bastidores.|x:Uma trégua em relação a quê?|g:Às nossas intermináveis discussões.|e:Podemos simplesmente trocar uma saudação.|i:Feliz Natal.|g:Ele disse Feliz Natal antes de mim!|x:Não precisamos transformar isso em evento oficial.|e:Cada pessoa vive a data de maneira diferente.|g:Que haja cuidado e respeito.|i:Sem cerimônia.|x:Uma mensagem suficiente.|g:Feliz Natal a todos.","yearend":"g:Última reunião imaginária do ano!|i:Finalmente.|e:Podemos olhar para o caminho percorrido.|x:O que compreendemos melhor do que antes?|g:Que discordar não impede a convivência.|i:Correto.|e:E que um plano precisa aprender com a realidade.|x:Que constância exige responsabilidade.|g:Sem exigir perfeição.|i:Próximo ciclo.|e:Boa passagem de ano.|g:Até lá."};
seasonalAlternates.mothers="g:Hoje quero reconhecer quem cuida com afeto.|e:O cuidado materno pode assumir formas diversas.|x:Não devemos pressupor uma única experiência familiar.|i:Respeite a história de cada pessoa.|g:Alguns preferem celebrar, outros recordar em silêncio.|e:Ambas as escolhas são válidas.|x:Uma saudação não deve criar cobrança.|i:Reconheça o cuidado real.|g:Que a ocasião seja vivida com respeito.|e:Uma mensagem suficiente.|x:Sem generalizações.|i:Concluído.";
seasonalAlternates.fathers="g:Hoje podemos lembrar figuras paternas importantes.|e:Cada pessoa tem uma trajetória diferente.|x:Reconhecer cuidado não exige uma celebração obrigatória.|i:Responsabilidade se demonstra nas ações.|g:E algumas pessoas preferem um momento de silêncio.|e:Respeitemos essa escolha.|x:Não atribuir uma relação que desconhecemos.|i:Dignidade e respeito.|g:Uma saudação discreta.|e:Sem expectativas impostas.|x:Uma reflexão adequada.|i:Encerrado.";
for(const [key,pool] of Object.entries(seasonalScenes)){for(let i=0;i<pool.length;i++)pool[i]+="|"+seasonalDevelopments[key];if(seasonalAlternates[key])pool.push(seasonalAlternates[key]);}
function seasonalConversation(date,rows=seasonalDates(date)){
 const p=seasonalOptions();if(!p.enabled||!p.voices||ev.settings.mentorEnabled===false)return null;
 const item=rows.find(x=>seasonalScenes[x.id]&&seasonalOptions(x).enabled&&seasonalOptions(x).voices);if(!item)return null;
 const pool=seasonalScenes[item.id],index=Number(date.slice(0,4))%pool.length;
 return {item,lines:parseBackstage(pool[index])[0],id:"festival-"+date+"-"+item.id};
}
function seasonalMentor(){
 const p=seasonalOptions(),profile=mentorTone();if(!p.enabled||ev.settings.mentorEnabled===false)return "";
 const event=seasonalConversation(today()),item=seasonalDates(today()).find(x=>seasonalHard[x.id]&&seasonalOptions(x).enabled&&seasonalOptions(x).hard),hard=profile==="hard"&&p.hard&&item?seasonalHard[item.id]:null;
 if(!hard&&(!event||profile==="hard"&&!p.hard))return "";
 const line=event?.lines.find(([who])=>who===profile);
 return '<details class="pref-details s4-festival-mentor"><summary>'+E(hard?hard[0]:event.item.label)+'</summary><div class="pref-detail-body">'+bossIdentity(profile)+'<p>'+E(hard?hard[1]:line?.[1]||event.item.label)+'</p></div></details>';
}
let seasonalEffectDay="",seasonalLabelDate="",seasonalLabelState=1;
function seasonalLabelMarkup(label,mode=1,_editable=false,zoom=100){const star='<button type="button" class="s4-date-star" data-s4="seasonalStar" aria-label="Data especial: '+A(label)+'" aria-expanded="'+(mode>0)+'" title="Data especial"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.3.9-4.55 4.4 1.07 6.3L12 17.3l-5.62 3 1.07-6.3L2.9 9.6l6.3-.9z"/></svg></button>';return '<span class="s4-date-special" data-label-state="'+mode+'" style="--seasonal-zoom:'+(zoom/100)+'">'+star+'<button type="button" class="s4-date-special-name" data-s4="seasonalExpand" aria-label="Mostrar nome completo: '+A(label)+'"'+(mode===1?"":" hidden")+'>'+E(label)+'</button><span class="s4-date-special-full"'+(mode===2?"":" hidden")+'><span>'+E(label)+'</span><button type="button" class="s4-date-close" data-s4="seasonalClose" aria-label="Recolher data especial" title="Recolher">×</button></span>'+'</span>';}
function seasonalSetLabel(b,mode){const root=b?.closest?.(".s4-date-special");if(!root||root.closest?.(".s4-seasonal-preview"))return;seasonalLabelState=mode;seasonalWrite("mode",mode);root.dataset.labelState=String(mode);const star=root.querySelector(".s4-date-star"),name=root.querySelector(".s4-date-special-name"),full=root.querySelector(".s4-date-special-full");star?.setAttribute("aria-expanded",String(mode>0));if(name)name.hidden=mode!==1;if(full)full.hidden=mode!==2;const target=mode===0?star:mode===1?name:full?.querySelector("button");target?.focus?.({preventScroll:true});}
function seasonalHome(route){
 const view=$("view");if(!view?.dataset)return;
 delete view.dataset.festival;
 if(route!=="inicio"&&route!=="fechamento"){seasonalLabelDate="";return;}
 const rows=seasonalDates(state.date).filter(x=>seasonalOptions(x).enabled),primary=rows.find(x=>x.theme),item=primary||rows[0],p=seasonalOptions(item),header=view.querySelector?.(".hero-row h1");
 header?.querySelector?.(".s4-date-special")?.remove?.();
 const host=view.querySelector?.(".hero-row");
 host?.querySelector?.(".s4-festival-emblem")?.remove?.();
 host?.querySelector?.(".s4-festival-detail")?.remove?.();
 if(!p.enabled||!rows.length)return;
 const eligible=state.date<=today();
 seasonalLabelDate=state.date;seasonalLabelState=p.mode;
 if(p.labels&&header?.insertAdjacentHTML){
  const label=rows.filter(x=>seasonalOptions(x).labels).map(x=>x.label).join(" · ");
  if(label)header.insertAdjacentHTML("beforeend",seasonalLabelMarkup(label,seasonalLabelState,false,p.zoom));
 }
 if(!eligible||!primary||!p.theme)return;
 view.dataset.festival=primary.theme;
 if(p.decorations&&host?.insertAdjacentHTML){
  const icon={christmas:"🎄",halloween:"☾",junina:"◇",carnival:"✦",silver:"✧",easter:"✿",rose:"♡",blue:"✦",violet:"◇",brasil:"✦",earth:"♧"}[primary.theme]||primary.icon;
  host.insertAdjacentHTML("beforeend",'<span class="s4-festival-emblem" aria-hidden="true">'+E(icon)+'</span>');
 }
 if(!p.effects||!p.decorations||state.date!==today()||route!=="inicio"||state.settings?.motion===false||state.timing?.active||window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches||seasonalEffectDay===today())return;
 if(!host?.insertAdjacentHTML)return;
 const glyph={halloween:'<svg viewBox="0 0 40 40"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M20 0V15M17 23l-8-5-4 5m12 3-9-1-4 6m13-2-8 4-2 5m16-15 8-5 4 5m-12 3 9-1 4 6m-13-2 8 4 2 5"/></g><ellipse cx="20" cy="26" rx="5" ry="7" fill="currentColor"/><circle cx="20" cy="19" r="3" fill="currentColor"/></svg>',christmas:'<svg viewBox="0 0 80 28"><path d="M0 4Q40 20 80 4" fill="none" stroke="#50886a"/><g fill="#d3ab60"><circle cx="13" cy="9" r="3"/><circle cx="40" cy="12" r="3"/><circle cx="67" cy="9" r="3"/></g><g fill="#b65760"><circle cx="26" cy="12" r="3"/><circle cx="54" cy="12" r="3"/></g></svg>',junina:'<svg viewBox="0 0 80 30"><path d="M0 4Q40 20 80 4" fill="none" stroke="currentColor"/><path d="M10 8l10 3-5 10z" fill="#c48145"/><path d="M29 12h10l-5 11z" fill="#4d8d8d"/><path d="M49 12h10l-5 11z" fill="#b65c66"/><path d="M67 10l9-3-3 11z" fill="#baa64e"/></svg>',carnival:'<svg viewBox="0 0 80 30"><path d="M7 5q10 15 20 2M48 4q8 18 24 7" fill="none" stroke="#bb9556" stroke-width="2"/><g fill="#9377b9"><circle cx="14" cy="23" r="2"/><circle cx="43" cy="8" r="2"/><circle cx="66" cy="24" r="2"/></g></svg>',silver:'<svg viewBox="0 0 80 30"><path d="M20 5v20M10 15h20M56 5v15M49 12h14" stroke="currentColor" stroke-width="1.5"/></svg>'}[primary.theme];
 if(!glyph)return;
 seasonalEffectDay=today();host.insertAdjacentHTML("beforeend",'<span class="s4-festival-detail s4-festival-'+primary.theme+'" aria-hidden="true">'+glyph+'</span>');
}
function resetStory(){
 backstageVisitAt=0;backstagePickerAt=0;backstageSwitch=null;backstageShown="";backstageAdmissionChoice=null;
 stopBackstagePlayback();backstageScrolls.clear();
 backstageMemory={week:"",index:-1,recent:[],visitDay:"",visits:0,pickerVisits:0,lastVisitEvent:0,lastPickerEvent:0,visitRecent:[],pickerRecent:[],visitIndex:-1,pickerIndex:-1,seenWeek:"",seenProfiles:[],hardSeen:false,stories:{}};
 stopBackstagePlayback();
 saveBackstage();return backstageMemory;
}
function storyEncounter(profile){const m=backstageState(),returning=m.seenProfiles.includes(profile);if(!returning){m.seenProfiles.push(profile);saveBackstage();}return returning;}
function storyAdvanced(){
 const voice=mentorTone()!=="hard"?'<details class="pref-details"><summary>Personalização da linguagem</summary><div class="pref-detail-body"><p class="note">Personalize apenas o tom das conversas, sem trocar de Orientador.</p>'+C.prefRow("Tom de comunicação",C.prefSelect("s4-bossVoice",[["default","Original"],["gentle","Mais leve"],["firm","Objetivo"],["strict","Mais firme"]],ev.settings.bossVoice?.[mentorTone()]||"default","Tom de comunicação"))+'</div></details>':"";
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
// Original scenes retain their indices; each now has a topic-specific development.
const backstageOriginalTails=parseBackstage("g:Mas ninguém sequer apresentou uma ideia!|e:Podemos aproveitar para falar sobre a finalidade de reunir pessoas.|x:Uma pauta precisa de uma pergunta concreta.|g:Então como podemos conviver melhor?|i:Respeitando o tempo dos outros.|e:Uma primeira resposta bastante clara.|g:Aceito. Na próxima, trago uma pergunta.|x:E um horário de término.\ng:Quero dizer uma pausa simbólica.|e:Uma estratégia também precisa prever recuperação.|x:Sem transformar a pausa em adiamento automático.|i:Uma decisão consciente.|g:Então meu café imaginário foi útil.|x:Como metáfora, sim.|e:Uma pergunta, uma ação e uma pausa adequada.|i:Encerrado.\ne:O desenho não precisa começar perfeito.|g:Posso experimentar sem medo de errar?|x:Sim, desde que observe o que precisa melhorar.|i:Pratique com propósito.|g:Vou desenhar os quatro.|e:Preserve as características de cada um.|x:E a proporção.|i:Sem uma reunião para avaliar a moldura.\ne:Uma ferramenta complexa demais pode atrapalhar.|g:Por isso gosto de organização que dá espaço para respirar.|x:Mas não retire informações essenciais.|i:Priorize.|e:O detalhe pode ficar disponível quando necessário.|g:Sem precisar exibir tudo.|x:Uma boa distinção.|i:Funcionalidade primeiro.\ng:Então qual é o seu segundo hobby?|i:Não tenho obrigação de ter dois.|x:Você está insistindo numa pergunta sem propósito.|e:Talvez o propósito seja conhecer o colega.|g:Exatamente.|i:Prefiro ouvir a perguntas repetidas.|g:Entendi. Vamos respeitar seu espaço.|e:Uma conversa sobre limites.\ng:Gostei porque cada resposta acrescentou algo.|e:Continuidade precisa de condições reais.|x:Uma rotina deve ser clara e possível.|i:Depois precisa ser executada.|g:E pode mudar se deixar de fazer sentido.|e:Com uma revisão consciente.|x:Não por impulso.|i:Concordo.\ne:Podemos delimitar a discussão agora.|g:Minha proposta era só uma saudação.|x:Então não precisamos de uma pauta formal.|i:Uma saudação não exige reunião.|g:Olá a todos, então!|e:Olá.|x:Bom dia.|i:Recebido.\ng:E se fosse Conselho das Ideias?|x:O nome é secundário.|e:O conteúdo das conversas é o que importa.|g:Vocês não valorizam minha criatividade.|i:Valorizamos quando é útil.|g:Então Bastidores continua.|x:Uma decisão prática.|e:Sem alterar a identidade.\ng:A mensagem de incentivo não substitui os dados.|x:Bom esclarecimento.|e:O relatório deve distinguir fato e interpretação.|i:Sem inventar resultados.|g:Posso reconhecer um progresso real.|x:Sim, especificamente.|e:Com contexto.|i:Relatório aceito.\ng:Então talvez precisemos explicar que somos personagens.|e:Uma boa distinção entre ficção e acompanhamento real.|x:O leitor não deve confundir diálogo com diagnóstico.|i:Correto.|g:E podemos fazer piadas sem criar obrigações.|x:Desde que respeitosas.|e:A conversa é opcional.|i:Prossigam.\nx:Uma pausa não precisa ter produtividade própria.|g:Que bom ouvir isso.|e:Ela pode ser necessária por muitas razões.|i:Recuperação não é falha.|x:O plano deve considerar condições reais.|g:Sem medir cada minuto de descanso.|e:Exatamente.|i:Uma conclusão útil.\ng:Eu escolheria uma história que desperte curiosidade.|x:Uma leitura também pode ensinar a perceber outros argumentos.|e:O importante é dialogar com o conteúdo.|i:Não acumule títulos apenas para contar.|g:Então qualidade de leitura importa.|x:Sim.|e:E a escolha depende do propósito.|i:Próxima pauta.\ng:O principal é como conviver com nossas diferenças.|e:Uma questão pertinente.|x:Podemos discordar com respeito.|i:Sem ataques.|g:E ouvir quando não concordamos.|e:Com argumentos claros.|x:Uma pauta resolvida.|i:As outras duas ficam para depois.\ng:Queria dizer uma caminhada imaginária.|e:Podemos explorar a metáfora.|x:Cada um observaria um aspecto do caminho.|i:Eu manteria a direção.|g:Eu lembraria de apreciar a paisagem.|e:As duas coisas podem coexistir.|x:E respeitar o ritmo possível.|i:Agora faz sentido.\ng:Mas colegas podem confiar uns nos outros.|x:Confiança não significa concordância automática.|e:Significa poder discutir com honestidade.|i:Lealdade não exige aplausos.|g:Então a amizade profissional está aprovada?|x:Prefiro dizer respeito mútuo.|e:Uma boa descrição.|i:Aceitável.\ng:A ideia é que aprender exige espaço para errar e corrigir.|x:Uma afirmação com aplicação concreta.|e:Podemos oferecer exemplos sem atribuir a frase a alguém.|i:Sem citações inventadas.|g:Então foi uma reflexão nossa.|x:Sim.|e:Agora escolha uma ação que a represente.|i:Revisar um erro.\ng:Vou organizar a próxima reunião.|i:Comece por definir uma pauta.|x:E limitar o número de temas.|e:Podemos alternar quem conduz.|g:Então não sou o único responsável pela ordem.|x:Exato.|i:Mas é o primeiro a falar.|g:Admito.\ng:Às vezes deixar algo para amanhã é necessário.|x:Desde que não esconda uma pendência importante.|e:Precisamos distinguir escolha e esquecimento.|i:Assuma a decisão.|g:Sem criar culpa por não conseguir fazer tudo.|x:Correto.|e:Uma lista curta ajuda.|i:Execute o essencial.\ne:Um sorriso não é a única forma de reconhecer mérito.|x:Uma observação específica pode valer mais.|i:Exatamente.|g:Então quando você diz muito bem, é sério?|i:Quando digo, sim.|g:Essa resposta já foi uma conquista.|e:Não transforme em competição.|x:Convivência resolvida.\ng:Mas antes, uma dúvida: e se o plano mudar?|e:Reavaliamos com base nas condições.|x:Sem confundir ajuste com abandono.|i:Corrija e prossiga.|g:Então começar não exige certeza total.|e:Exatamente.|x:Exige atenção ao propósito.|i:Agora sim.\ng:Vou contar mesmo assim: por que a reunião foi curta?|e:Por quê?|g:Porque o Implacável chegou primeiro.|x:Uma descrição plausível.|i:Não foi engraçado.|g:Você respondeu, então funcionou.|e:O humor está na previsibilidade.|i:Próximo assunto.\ne:Pressa pode aumentar erros.|x:Eficiência inclui revisar quando necessário.|g:E evitar o desgaste desnecessário.|i:Sem prolongar tarefas por aparência.|e:O resultado precisa corresponder ao propósito.|x:Uma ação bem executada.|g:Com equilíbrio.|i:Concluído.\ng:É uma observação sobre identidade, não sobre desempenho.|e:Cores ajudam a reconhecer cada perfil.|x:Mas não definem a qualidade do argumento.|i:Correto.|g:Então vou respeitar os símbolos de cada um.|e:Sem trocar de identidade.|x:Uma escolha consistente.|i:Agora podemos falar de algo útil.\ni:E verifique a resposta.|g:Uma pergunta difícil não é motivo para constrangimento.|x:É uma oportunidade de investigar.|e:Desde que haja suporte suficiente.|i:Não invente o que não sabe.|g:Podemos dizer ainda não compreendi.|x:E localizar a dúvida.|e:Uma boa prática.\ng:Mas poderíamos registrar a pergunta restante.|e:Para discutir quando houver motivo.|x:Sem criar outra obrigação automática.|i:Aceito.|g:Então a reunião termina com uma nota?|e:Uma nota breve.|x:Uma frase.|i:Encerrada.\ng:Você poderia desenvolver uma resposta às vezes.|i:Quando o assunto exigir.|e:Respostas curtas podem ser claras ou insuficientes.|x:O contexto determina.|g:Então não é só uma questão de personalidade.|i:Exato.|e:Uma resposta de uma palavra que, neste caso, basta.|g:Aprendi.\nx:E não esconda a falha por vergonha.|e:O erro oferece informação quando investigado.|g:Podemos recomeçar com mais clareza.|i:Sem repetir a falha deliberadamente.|x:Prática orientada.|e:Uma revisão concreta.|g:Progresso real.|i:Continue.\ng:Eu também ajudaria a equipe a descansar.|x:Uma equipe precisa de preparação e recuperação.|e:E escolher um ritmo adequado às condições.|i:Sem competir com a própria saúde.|g:Então todos contribuiriam.|x:Com funções distintas.|e:Uma estratégia conjunta.|i:Sem pódio imaginário.\ng:E quando o cronograma ocupa mais tempo que a tarefa?|e:Reduza a complexidade.|x:Planeje o suficiente para agir.|i:Não confunda registro com execução.|g:Uma lista simples pode ajudar.|e:Sim, se corresponder às prioridades.|x:Depois revise.|i:Prossiga.\ng:A foto seria simbólica.|e:Podemos registrar a diversidade de métodos.|x:Sem transformar isso em outro objetivo.|i:Não vejo necessidade.|g:Então basta reconhecer que somos diferentes.|e:Com um propósito comum.|x:Uma conclusão sensata.|i:Sem fotografia.\ng:Mas silêncio pode ter muitas interpretações.|e:Por isso não devemos presumir o motivo.|x:Se for importante, pergunte diretamente.|i:Estou ouvindo.|g:Obrigado por esclarecer.|e:Uma informação concreta.|x:Melhor que uma suposição.|i:Exatamente.\ng:Então podemos apresentar argumentos contrários?|x:É assim que uma boa discussão funciona.|e:Desde que as fontes e razões sejam examinadas.|i:Sem teimosia.|g:Vou perguntar antes de concluir.|x:Uma postura adequada.|e:Aprender também é revisar ideias.|i:Correto.\ng:Então nenhum de nós precisa copiar o outro.|e:Os métodos podem divergir sem perder coerência.|x:O rigor tem de corresponder ao compromisso assumido.|i:E ao contexto real.|g:Com respeito às escolhas.|e:Esse é um princípio compartilhado.|x:Concordo.|i:Encerrado.\ng:Um intervalo não precisa ter objetivo acadêmico.|e:É uma ocasião opcional.|x:Não vamos transformar a conversa em tarefa.|i:Sem notificações.|g:Então podemos apenas conversar.|e:Quando houver vontade.|x:Sem interromper outras atividades.|i:Aprovado.\ng:Também descobrimos que vocês conseguem concordar comigo.|x:Em argumentos específicos.|e:Não precisamos concordar em tudo.|i:Não confunda consenso com aprovação pessoal.|g:Então a discordância continua permitida.|x:Naturalmente.|e:Respeito preservado.|i:Concluído.\ng:Uma história precisa de personagens e uma dificuldade.|e:Vamos imaginar uma pessoa que encontra um obstáculo.|x:Ela examina o problema e ajusta o método.|i:Depois executa.|g:Agora temos desenvolvimento.|e:E uma conclusão possível.|x:Aprendizagem com evidência.|i:Fim, desta vez.\ng:Uma ferramenta que exige muita manutenção pode atrapalhar.|e:Reduza os passos que não ajudam a decidir.|x:Preserve os dados importantes.|i:Sem duplicar trabalho.|g:E mantenha as ações frequentes acessíveis.|e:Uma escolha de organização.|x:Exatamente.|i:Útil.\ng:Recebido é quase um agradecimento.|i:Foi um reconhecimento.|e:Não precisamos interpretar além do que foi dito.|x:Podemos valorizar contribuições específicas.|g:Então obrigado por escutarem.|x:De nada.|e:Seguimos como colegas.|i:Recebido.\ng:Às vezes uma conversa serve apenas para ouvir.|e:E pode terminar sem decisão definitiva.|x:Desde que a incerteza fique clara.|i:Não force uma conclusão.|g:Gostei dessa ideia.|e:Um diálogo pode deixar uma pergunta aberta.|x:Com propósito.|i:Agora terminou.\ng:Até uma próxima conversa sem pauta rígida?|e:Se for voluntária, sim.|x:Sem confundir lazer com obrigação.|i:Sem convocação.|g:Então encontro casual.|e:Uma descrição melhor.|x:Preservemos a escolha.|i:Até.\ng:E se alguém simplesmente quisesse passear?|x:Um dia livre não é um dia desperdiçado por definição.|e:O propósito depende da pessoa.|i:Descanso quando necessário.|g:Então liberdade também tem valor.|e:Sim.|x:Sem abandonar responsabilidades assumidas.|i:Correto.\ng:Uma escolha consciente não precisa de culpa automática.|x:Mas deve reconhecer consequências.|e:Considere disponibilidade e prioridade.|i:Sem inventar urgências.|g:E se o plano estiver cheio demais, ajuste.|x:Uma ação responsável.|e:Priorizar torna o essencial visível.|i:Execute.\ng:Eu só acho engraçado que elas nos diferenciem.|e:São elementos de identidade visual.|x:Não representam nossa competência.|i:Correto.|g:Então ninguém vai trocar de antena?|x:Não há motivo.|e:Preservar a familiaridade é útil.|i:Assunto encerrado.\ng:Uma questão bem formulada ajuda.|x:Depois verifique se consegue aplicar o conceito.|e:Em exemplos diferentes, não apenas iguais.|i:Não confunda reconhecimento com domínio.|g:E peça ajuda se a dúvida persistir.|x:Com uma pergunta concreta.|e:Uma sequência de aprendizagem.|i:Pratique.\ng:Eu escreveria bem-vindo aos Bastidores.|e:Uma saudação curta.|x:Sem instruções desnecessárias.|i:O visitante já sabe onde está.|g:Está bem, apenas boas-vindas.|e:Preserva a simplicidade.|x:Proposta aprovada.|i:Sem placa.\ng:Uma meta pode mudar ao longo da vida.|e:Com revisão consciente do propósito.|x:Não por dificuldade passageira.|i:Assuma as consequências da decisão.|g:Sem comparar com metas de outras pessoas.|e:Examine as próprias condições.|x:Escolha uma direção concreta.|i:Prossiga.\ng:Então cada um valorizou algo diferente.|e:Brevidade não é o único critério de qualidade.|x:Uma conversa organizada ajuda a compreender.|i:Uma conversa útil pode ser longa.|g:Você acabou de defender reuniões longas?|i:Quando necessárias.|e:Uma distinção importante.|x:Agora podemos encerrar.\ng:O incentivo não exige aplausos literais.|e:Pode reconhecer um esforço específico.|x:E orientar um passo seguinte.|i:Sem prometer resultado.|g:Uma mensagem honesta vale mais.|x:Concordo.|e:Reconhecimento com responsabilidade.|i:Prossiga.\ng:E quem nos lembraria de ouvir?|e:Podemos avaliar argumentos uns dos outros.|x:Com critérios claros de compreensão.|i:Sem competição.|g:Então a convivência já é uma forma de aprender.|e:Uma boa metáfora.|x:Sem inventar uma nota para nós.|i:Correto.\ng:Uma pessoa pode aprender com exemplos e outra com prática.|e:O método deve ser testado na situação real.|x:Mas compreender e verificar continuam importantes.|i:Não confunda preferência com evidência.|g:Então podemos ajustar sem abandonar o propósito.|e:Exatamente.|x:Uma abordagem consciente.|i:Encerrado.");
for(let i=0;i<backstageLibrary.length;i++)backstageLibrary[i]=backstageLibrary[i].concat(backstageOriginalTails[i]||[]);
const backstageScripts=[["A reunião sem pauta","g:Preparei uma reunião surpresa.|x:Qual é a pauta?|g:Conhecer melhor nossos colegas.|e:Podemos dedicar alguns minutos.|i:Alguns. Não muitos.|g:Então cada um conta uma coisa que aprendeu com outro.|x:Proposta aceitável.|e:Comece.","g:Aprendi com o Exigente que boas intenções precisam de prática.|x:E eu aprendi que incentivo não é concessão automática.|i:Uma conclusão razoável.|g:E com você aprendi a terminar reuniões.|i:Excelente. Encerrada.|e:Ele estava esperando essa oportunidade.","e:Aprendi que o silêncio do Implacável nem sempre é desaprovação.|i:Correto.|g:Então às vezes você gosta das nossas ideias?|i:Às vezes.|x:Uma concessão histórica.|g:Vou guardar essa lembrança."],["A xícara inexistente","g:Cheguei com café para todos!|e:Como pretende servir café a programas?|g:É uma metáfora de hospitalidade.|x:Então reconheço o gesto.|i:Não preciso de café.|g:Você precisa de um pouco de gentileza.|i:Tenho o suficiente.|e:Vamos separar a metáfora da bebida.","x:O importante é que a intenção seja acompanhada de cuidado.|g:Sabia que você entenderia.|i:Entendi desde o início.|e:Por que não disse?|i:Para economizar palavras.|g:É impossível servir uma segunda xícara a você.","g:Vou inaugurar o café dos Bastidores.|x:Sem cardápio de vinte páginas.|e:Uma conversa e uma pausa simbólica.|i:Sem fila.|g:O primeiro cliente já fez três exigências.|i:Correto."],["O cronograma perfeito","x:Apresentei uma semana impecavelmente organizada.|e:Ela deixa margem para imprevistos?|x:Deixa.|g:E para descansar?|x:Também.|i:O papel aceita tudo.|g:Essa frase foi cruel com o papel.|e:Vamos discutir execução, não papelaria.","x:Uma revisão semanal mostraria o que realmente funcionou.|e:Exatamente. O plano deve aprender com a realidade.|g:Então não é uma promessa de perfeição.|i:É uma direção.|x:E uma responsabilidade assumida com discernimento.|g:Gostei dessa distinção.","i:Eu reduziria o número de prioridades.|x:Quais você manteria?|e:Aquelas que sustentam o objetivo.|g:E a recuperação necessária.|i:Concordo.|x:Então o plano ficou melhor depois da crítica."],["A biblioteca","g:Se cada um pudesse recomendar um tipo de livro, qual seria?|x:Um que ensine a argumentar.|e:Um que ajude a compreender decisões.|i:Um que seja útil.|g:Isso é abrangente demais.|i:Escolha você.|e:O interesse do leitor deve orientar a escolha.|x:Uma leitura difícil também pode ser valiosa.","g:Então posso recomendar um romance?|x:Se tiver algo a descobrir nele.|e:Literatura pode oferecer outras perspectivas.|i:Leia com atenção.|g:Você acabou de aprovar meu clube do livro.|i:Não aprovo clubes. Aprovo leitura.","e:Vamos imaginar que um texto nos contrarie.|x:Examinamos os argumentos.|g:E talvez mudemos de ideia.|i:Se houver fundamento.|g:Até você?|i:Especialmente quando houver fundamento."],["A competição de frases curtas","g:Vamos ver quem explica melhor a disciplina em poucas palavras.|x:Constância nas ações escolhidas.|e:Escolhas sustentadas ao longo do tempo.|i:Responsabilidade.|g:Você sempre ganha a competição de tamanho.|i:Não era esse o critério?|e:Era clareza.|x:Uma palavra pode precisar de contexto.","g:Eu diria cuidar do futuro sem abandonar o presente.|e:Uma boa síntese do seu método.|x:Com a condição de não adiar o essencial.|i:Aceitável.|g:Posso ganhar uma medalha simbólica?|i:Não.","x:Proponho que cada frase venha com um exemplo.|i:Cumprir o combinado.|e:Ajustar o combinado quando as condições mudarem.|g:Sem fingir que as dificuldades não existem.|x:Agora temos uma explicação.|i:E terminamos."],["A pausa de verdade","g:Vocês sabem descansar?|i:Sim.|g:Como?|i:Interrompendo o trabalho.|x:Uma pausa precisa ter sentido, não ser distração interminável.|e:E o descanso não precisa virar outra tarefa para avaliar.|g:Ótimo. Agora temos uma conversa importante.|i:Que poderia ser curta.","e:Há momentos em que insistir produz menos compreensão.|x:Reconhecer o limite não dispensa responsabilidade.|g:Mas também não é fracasso.|i:Recuperar para prosseguir.|x:Concordamos no essencial.|g:É raro conseguir quatro votos tão rápido.","g:E se alguém quiser apenas ficar quieto?|i:Excelente escolha.|e:Desde que corresponda à necessidade da pessoa.|x:Não vamos transformar até o silêncio em um cronograma.|g:Vou ficar quieto por dez segundos.|i:Finalmente."],["O elogio raro","i:Gostaria de fazer uma observação.|x:Estamos ouvindo.|i:O Compreensivo apresentou um argumento razoável ontem.|g:Espera. Isso foi um elogio?|e:Foi um reconhecimento específico.|g:Alguém faça uma ata!|i:Não transforme isso em espetáculo.|x:Reconhecer mérito é parte do rigor.","g:Então o senhor reconhece que fui útil?|i:Já registrei a observação.|e:Não precisamos pedir repetição.|g:Vou me lembrar por muito tempo.|x:O melhor agradecimento é continuar contribuindo.|i:Exatamente.","g:E você também fez uma observação excelente.|i:Não é necessário retribuir.|e:Ele está reconhecendo a sua contribuição.|x:Aceite sem fazer um discurso.|i:Recebido.|g:Progresso!"],["O debate sobre liberdade","e:Um plano deve ampliar a autonomia ou limitar escolhas?|x:As duas coisas podem coexistir.|g:Se o plano vira uma prisão, perdemos o propósito.|i:Se toda escolha muda a cada instante, não há direção.|e:A questão é assumir compromissos conscientemente.|x:Liberdade sem responsabilidade é insuficiente.|g:Responsabilidade sem humanidade também.|i:Argumente.","e:Na tradição aristotélica, hábitos podem formar caráter.|x:Não é obediência cega, é exercício de escolha.|g:E podemos revisar um hábito que não funciona.|i:Com fundamento.|e:Então autonomia requer reflexão e ação.|x:Conclusão sólida.","g:Posso escolher discordar de todos vocês?|x:Desde que explique por quê.|e:O debate não exige unanimidade.|i:Nem aprovação.|g:Eu concordo com essa última frase.|i:Então discordou de si mesmo."],["O mapa e o território","e:Um planejamento é como um mapa.|g:Então quando encontramos uma estrada fechada, mudamos o caminho?|x:Sem esquecer o destino.|i:Não espere que o mapa faça a viagem.|g:Essa foi boa.|e:O mapa ajuda a decidir, mas não substitui a experiência.|x:Um registro honesto permite corrigir a rota.|i:Prossiga.","g:Gostei porque não transforma um desvio em derrota.|e:Um desvio pode ser necessário.|x:Mas convém verificar se ainda estamos indo na direção escolhida.|i:Destino confirmado. Ajuste a rota.|g:Agora parece uma expedição.|i:Sem bandeiras.","x:Também existem mapas excessivamente detalhados.|e:Informação demais pode dificultar a orientação.|g:Então deixamos o essencial visível.|i:E os detalhes disponíveis quando necessários.|x:Uma boa ferramenta respeita o propósito.|g:Conseguimos concordar outra vez."],["A invenção de um conselho","g:E se elegêssemos um presidente dos Bastidores?|x:Que funções teria?|g:Organizar nossas conversas.|i:Desnecessário.|e:Podemos tomar decisões em conjunto.|x:Desde que haja uma pauta.|g:Então você seria o secretário.|x:Não me atribua cargos sem consultar.","e:Proponho alternar quem inicia a conversa.|i:Aprovado.|g:Hoje começo eu!|x:Já começou há vários minutos.|g:Ótimo. Meu mandato acabou.|i:Encerrado com sucesso.","g:O Implacável poderia ser responsável pelo tempo.|i:Aceito.|e:E como saberemos quando termina?|i:Agora.|x:Uma demonstração de eficiência.|g:Preciso aprender a negociar mandatos."],["O erro bem corrigido","x:Uma pessoa resolveu um exercício e errou o resultado.|g:Isso acontece com todo mundo.|e:O interessante é localizar a origem do erro.|i:Corrija o procedimento.|g:Sem desqualificar o esforço.|x:Uma tentativa não é domínio, mas pode produzir aprendizagem.|e:Se houver revisão, sim.|i:Repita com atenção.","g:Então comemorar a correção faz sentido?|x:Reconhecer a melhora, sim.|e:Depois testar em uma situação nova.|i:Compreensão demonstrada.|g:Gosto quando vocês distinguem falha de identidade.|x:É uma distinção necessária.","e:E se a pessoa acertar por acaso?|x:Peça que explique o raciocínio.|g:Sem transformar isso em interrogatório.|i:Explique. Verifique.|e:Acertar e compreender não são sempre iguais.|g:Uma lição que vale para nós também."],["O silêncio","g:Implacável, você ficou muito quieto hoje.|i:Estou ouvindo.|g:Ah! Achei que estivesse irritado.|e:Ausência de fala não prova irritação.|x:Convém evitar conclusões sem evidência.|g:Justo. Vou perguntar em vez de imaginar.|i:Não há problema.|e:Uma conversa ganhou precisão.","g:Quer acrescentar algo?|i:Não.|x:Uma resposta suficiente.|g:Vou tentar não preencher todo silêncio.|e:Ouvir também é participar.|i:Correto.","i:Posso falar agora?|g:CLARO!|x:Não precisa aumentar o volume.|i:Obrigado por perguntar em vez de presumir.|g:Essa foi uma das suas melhores falas.|e:E uma conclusão adequada."],["A inversão de papéis","g:Hoje vou tentar falar como o Implacável.|i:Não recomendo.|g:Responsabilidade! Relatório! Prossiga!|e:Isso é uma caricatura.|x:O método dele não se resume a ordens.|i:Exato.|g:Então como eu faria melhor?|i:Diga apenas o necessário, com fundamento.","g:Entendi. Escolha uma ação possível e execute.|x:Melhor.|e:Agora faltou reconhecer o contexto.|g:Se for necessário, descanse primeiro.|i:Aceitável.|g:Tenho um diploma imaginário!","x:Minha vez de imitar o Compreensivo.|g:Estou curioso.|x:Reconheço seu progresso. Agora, continue.|e:Uma versão bastante autêntica.|i:Não foi excessivamente longa.|g:É um elogio duplo!"],["A caixa de perguntas","g:Criei uma caixa imaginária de perguntas.|e:Qual é a primeira?|g:Por que insistir quando algo parece difícil?|x:Porque a dificuldade pode fazer parte da aprendizagem.|i:Desde que insistir tenha propósito.|e:Também pode ser preciso mudar a abordagem.|g:Então persistência não significa repetir o mesmo erro.|x:Exato.","g:E quando pedir ajuda?|e:Quando uma dúvida concreta impedir o avanço.|x:Tente formular o que não entendeu.|i:Pedir auxílio não substitui a execução.|g:Mas pode tornar a execução possível.|i:Correto.","i:Minha pergunta: por que a caixa é imaginária?|g:Porque não temos uma caixa física.|e:Uma metáfora, novamente.|x:O conteúdo é mais importante que o recipiente.|i:Então retire o recipiente.|g:Minha caixa durou uma reunião."],["O acordo impossível","x:Proponho que concordemos com uma única regra de convivência.|g:Ser gentil?|i:Ser objetivo.|e:Respeitar divergências.|x:Argumentar com clareza.|g:Já temos quatro regras.|e:Podemos procurar o que elas têm em comum.|i:Respeito.","x:Respeito permite exigir sem humilhar.|g:E discordar sem abandonar o colega.|e:E ouvir razões antes de responder.|i:Aprovado.|g:Temos uma regra comum!|x:Finalmente.","g:Então podemos escrever um manifesto?|i:Uma linha.|e:Respeitar pessoas e discutir ideias.|x:Sem relativizar fatos.|g:Uma linha e meia.|i:Aceito."],["A árvore de decisões","e:Imagine uma decisão como uma árvore com vários caminhos.|x:Cada caminho exige avaliar consequências.|g:Não precisamos conhecer todas as folhas para começar.|i:Nem contar todas as árvores.|e:Exatamente. Há informação suficiente e informação perfeita.|x:A segunda raramente está disponível.|g:Então uma escolha revisável pode ser melhor que esperar.|i:Decida com responsabilidade.","x:Mas quando a decisão é difícil de desfazer, precisamos de cuidado.|e:Sim. A reversibilidade importa.|g:Uma pequena experiência pode ajudar.|i:Sem riscos desnecessários.|x:Uma estratégia sensata.|e:Concluímos.","g:Eu desenharia uma árvore bonita.|x:Com ramos legíveis.|i:Sem decoração excessiva.|e:E com uma saída quando o caminho não funcionar.|g:Vocês transformaram meu desenho em um fluxograma.|i:Funciona."],["O aniversário imaginário","g:Será que nós temos aniversário?|e:Como personagens, podemos celebrar nossa criação simbolicamente.|x:Sem inventar uma data real.|i:Não há registro aqui.|g:Então podemos celebrar a conversa de hoje.|e:Sem transformar isso em feriado.|x:E sem atribuir obrigações.|i:Prossigam.","g:Quero agradecer a cada um por manter nossas diferenças interessantes.|x:Recebo o agradecimento.|e:Também valorizo o debate.|i:Recebido.|g:O discurso acabou.|i:Melhor presente possível.","e:Que tal guardar a ideia de celebrar o progresso em vez de uma data inventada?|x:Basear o reconhecimento em fatos.|g:E apreciar pequenos marcos.|i:Sem exagero.|g:Um pequeno bolo imaginário?|i:Imaginário, aceito."],["A palavra excelência","x:Excelência é um tema que merece atenção.|g:Às vezes a palavra assusta.|e:Depende de como a definimos.|i:Qualidade sustentada.|x:Não significa ausência de erros.|g:Nem comparação permanente com outras pessoas.|e:Então o progresso é relativo ao propósito e às condições.|i:Mostre no trabalho.","x:Aristóteles relacionava virtude à formação de hábitos, não a um ato isolado.|e:Uma perspectiva útil para pensar constância.|g:Sem prometer que um hábito resolve tudo.|i:Pratique e reveja.|x:Exatamente.|g:Agora a palavra ficou menos assustadora.","g:E se a pessoa fizer algo bom em um dia difícil?|x:Reconhecemos o mérito concreto.|e:Sem exigir que o ritmo se repita sempre.|i:Um resultado não define toda a trajetória.|g:Isso é mais humano do que parece.|i:É preciso."],["O professor e a pergunta","x:Qual é a diferença entre ensinar e apenas entregar respostas?|e:Ensinar desenvolve autonomia.|g:Também ajuda a pessoa a sentir que pode perguntar.|i:Uma resposta sem entendimento é insuficiente.|x:Às vezes uma boa pergunta é melhor que uma solução pronta.|g:Desde que não deixe a pessoa completamente perdida.|e:Ofereça apoio proporcional à dificuldade.|i:Depois verifique compreensão.","g:Então pedir para explicar com as próprias palavras pode ajudar?|x:Sim, sem exigir terminologia que ainda não foi ensinada.|e:O significado vem antes da formalização excessiva.|i:Clareza.|g:Eu gostaria de uma aula assim.|x:Prepare a próxima pergunta.","e:Podemos lembrar o método socrático como inspiração para investigar ideias.|x:Sem confundir diálogo com adivinhação.|g:E sem humilhar quem não sabe.|i:Questione a ideia, não a pessoa.|e:Ótima distinção.|g:Essa reunião mereceu seu tempo."],["O regulamento da sala","i:Precisamos de uma regra para interromper reuniões intermináveis.|g:Você quer uma campainha?|x:Não precisamos de barulho.|e:Uma conclusão explícita basta.|i:Proponho que alguém resuma a decisão.|g:Eu posso fazer isso.|x:Com uma frase.|g:Vou me esforçar.","g:Respeitar o tempo de todos e concluir quando o assunto terminar.|e:Uma boa síntese.|x:Concordo.|i:Aprovado.|g:Posso acrescentar agradecimentos?|i:Em outra ocasião.","x:E quando ainda houver uma dúvida importante?|e:Registramos a pergunta para outro momento.|g:Sem abandonar o assunto.|i:Sem prolongar desnecessariamente.|x:A pauta termina quando é útil terminar.|g:Então até a próxima."],["A pequena vitória","g:Eu gosto quando alguém percebe que melhorou um pouco.|x:O reconhecimento precisa corresponder a um fato.|e:Pequenas mudanças acumuladas podem ser significativas.|i:Não confunda avanço com objetivo concluído.|g:Mas podemos reconhecer o avanço.|x:Sim.|e:E observar o que o tornou possível.|i:Continue.","g:Então o elogio pode indicar um caminho?|e:Quando é específico, pode ajudar.|x:Reconheça o procedimento que funcionou.|i:E preserve o que precisa melhorar.|g:Um incentivo com direção.|x:Exatamente.","i:Uma vitória não exige uma cerimônia.|g:Uma comemoração discreta pode ser agradável.|e:Não precisamos impor uma forma de celebrar.|x:Reconhecer já é suficiente.|g:Vou comemorar discretamente.|i:Agradeço."],["A lanterna","g:Imagine aprender como acender uma lanterna em um quarto escuro.|e:Ela ilumina uma parte do ambiente.|x:Depois podemos investigar outras partes.|i:Não confunda luz parcial com visão completa.|g:Isso torna a ignorância menos assustadora.|e:Reconhecer o que não sabemos orienta a investigação.|x:Uma questão concreta ajuda.|i:Avance.","g:Quando a luz falha, posso pedir outra lanterna?|e:Outra fonte, outra explicação, outro exemplo.|x:Compare as explicações com o problema.|i:Verifique.|g:Então não precisamos adivinhar tudo sozinhos.|x:Correto.","x:Também há quem ilumine apenas o que confirma sua ideia.|e:Uma boa investigação busca evidência contrária.|g:Mesmo quando mudar de ideia é desconfortável.|i:Especialmente então.|e:Clareza exige honestidade intelectual.|g:Vou guardar essa imagem."],["O convite para caminhar","g:Hoje eu gostaria de caminhar com vocês.|i:Impossível fisicamente.|g:Estou falando em sentido figurado.|e:Podemos imaginar a jornada.|x:Cada um contribuiria de um modo.|g:Eu lembraria de aproveitar o caminho.|i:Eu observaria a direção.|e:Eu avaliaria os ajustes.","x:E eu cobraria atenção ao terreno.|g:Não seria uma caminhada tranquila.|e:Mas poderia ser equilibrada.|i:Sem pressa desnecessária.|g:Você também apreciaria a paisagem?|i:Se estivesse no caminho.","g:E quando alguém cansasse?|x:Reconheceria a condição real.|e:Uma pausa pode fazer parte da viagem.|i:Recuperação antes de prosseguir.|g:Temos uma boa equipe.|x:Uma equipe com métodos diferentes."],["A promessa","x:O que torna uma promessa importante?|i:Cumpri-la.|e:Antes, verificar se é possível assumi-la.|g:E considerar a quem ela se dirige.|x:Uma promessa não deve ser feita apenas para agradar.|i:Não prometa o que não pretende fazer.|e:Nem o que depende de condições desconhecidas.|g:É melhor comunicar limites com honestidade.","g:E quando não conseguimos cumprir?|x:Reconhecer o fato.|e:Explicar sem fabricar justificativas e renegociar quando possível.|i:Assumir a consequência adequada.|g:Sem transformar a falha em condenação permanente.|x:Correto.","i:Prometo que esta reunião será curta.|g:Quanto falta?|e:Ele ainda está falando.|x:Então devemos ajudá-lo a cumprir.|g:Encerramos por solidariedade.|i:Finalmente."],["A arte de discordar","e:Quero propor uma conversa sobre desacordos.|g:Sem brigar, certo?|x:Discordar não implica agressividade.|i:Argumente com precisão.|e:Podemos separar fatos, valores e preferências.|x:E reconhecer quando uma afirmação não está sustentada.|g:Sem ridicularizar quem fez a pergunta.|i:Aceitável.","g:Então, quando eu disser algo errado, me corrijam.|x:Com a razão da correção.|e:E aberto à possibilidade de nossa correção também estar errada.|i:Verifique os fatos.|g:Essa é uma convivência que eu gostaria de manter.|x:Concordo.","x:Um argumento forte pode ser desconfortável.|g:Mas não precisa ser ofensivo.|e:Criticar uma ideia não é atacar a dignidade.|i:Sem confundir firmeza com desprezo.|x:Uma distinção fundamental.|g:Essa foi uma ótima discussão."],["A fotografia de grupo","g:Uma foto imaginária dos quatro seria interessante.|x:Por qual motivo?|g:Para registrar nossa convivência.|e:Podemos imaginar as posições.|i:Não gosto de posar.|g:Fique como está, sério.|x:Isso não exigiria mudança.|e:Já temos uma composição.","g:Agora digam alguma coisa alegre.|i:Encerrado.|x:É o mais próximo que teremos.|e:O humor involuntário ficou registrado.|g:Foto perfeita!|i:Sem segunda tentativa.","x:Talvez uma pose mais formal.|g:Eu faria um gesto de boas-vindas.|e:Preservaríamos as diferenças.|i:Sem acessórios.|g:Até na foto você organiza a reunião.|i:Correto."],["A pergunta sem resposta","g:O que fazemos quando não sabemos responder?|i:Diga que não sabe.|x:E busque uma forma de investigar.|e:Incerteza declarada é melhor que confiança falsa.|g:Até orientadores precisam reconhecer limites.|x:Naturalmente.|i:Não invente.|e:Essa regra serve para todos.","g:E se alguém espera uma resposta imediata?|x:Apresente o que está fundamentado.|e:Indique o que ainda falta verificar.|i:Não simule certeza.|g:É melhor uma resposta incompleta e honesta.|x:Sim.","i:Posso fazer uma pergunta que ninguém sabe responder?|g:Qual?|i:Por que temos tantas reuniões?|e:Porque alguém continua propondo.|x:Conhecemos a resposta.|g:Está bem, eu admito."],["O método do Equilibrado","g:Você sempre considera vários lados antes de decidir.|e:Procuro entender as condições.|x:Às vezes isso pode atrasar a ação.|i:Excesso de análise.|e:Crítica justa. Uma decisão precisa de limite.|g:Então até seu método tem riscos.|e:Todos os métodos têm.|x:Reconhecer isso é sinal de maturidade.","i:Qual é sua decisão para esta pauta?|e:Escolher uma ação pequena, observar e revisar.|x:Uma conclusão prática.|g:E sem exigir certeza total.|i:Aceito.|e:Obrigado pelo desafio.","g:Eu poderia ajudá-lo a perceber quando está pensando demais.|e:Agradeço.|x:Desde que não troque reflexão por impulsividade.|i:Defina um próximo passo.|g:Próximo passo: encerrar o debate sobre decidir.|e:Proposta aprovada."],["O método do Exigente","g:Você parece levar tudo muito a sério.|x:Levo compromissos a sério.|e:Mas rigor não exige dureza em todos os momentos.|x:Concordo.|i:Seriedade não precisa de teatralidade.|g:Então você consegue reconhecer uma dificuldade sem baixar o padrão?|x:Sim. Contexto e responsabilidade não são opostos.|e:Esse é um ponto importante.","g:O que você diria para alguém que errou uma tentativa?|x:Entenda o erro e volte ao problema quando tiver condições.|i:Sem insultos.|e:Uma orientação objetiva.|g:Você foi até gentil.|x:Não confunda gentileza com permissividade.","x:Também aprendi que uma cobrança vaga ajuda pouco.|e:Precisamos nomear uma ação concreta.|g:E reconhecer o que já está dando certo.|i:Com evidência.|x:Concordamos.|g:Vou anotar essa rara unanimidade."],["O método do Compreensivo","x:Você às vezes confia demais em boas intenções.|g:Reconheço. Quero ajudar sem desanimar.|e:O incentivo pode ser mais útil quando está ligado a uma ação.|i:Boa intenção não é execução.|g:Mas uma pessoa não é apenas seu resultado.|x:Correto. Podemos exigir sem reduzir a pessoa a um registro.|e:O método precisa equilibrar cuidado e responsabilidade.|i:Prossiga.","g:Então vou oferecer um próximo passo em vez de apenas dizer que tudo vai dar certo.|x:Melhor.|e:E perguntar quais obstáculos são concretos.|i:Sem promessas vazias.|g:Obrigado pela orientação.|x:Um orientador também pode aprender.","i:Reconheço que você ajuda a manter a conversa respeitosa.|g:EU OUVI ISSO!|e:Reconhecimento recebido.|x:Sem fazer uma celebração de meia hora.|g:Uma celebração de dois segundos.|i:Aceitável."],["O método do Implacável","g:Você tem alguma fraqueza, Implacável?|i:Uma pergunta ampla.|e:Todo método tem limites.|x:Rigor sem contexto pode perder precisão.|i:Concordo.|g:Você concordou muito rápido.|i:Porque o argumento é correto.|e:Não é necessário transformar firmeza em inflexibilidade.","x:Quando as circunstâncias mudam, uma estratégia pode precisar mudar.|i:Sem abandonar a responsabilidade.|g:E reconhecer a necessidade de descanso?|i:Quando necessário, sim.|e:Uma posição mais precisa do que uma caricatura.|x:Assim devemos apresentá-lo.","g:Então você aceitaria uma crítica minha?|i:Se for fundamentada.|g:Às vezes você encerra a conversa cedo demais.|x:Há evidência abundante.|e:Uma crítica pertinente.|i:Registrada. Encerramos."],["O tesouro escondido","g:Se houvesse um tesouro nos Bastidores, o que seria?|e:Talvez uma boa pergunta.|x:Ou uma compreensão que antes não existia.|i:Uma conclusão útil.|g:Eu esperava algo mais misterioso.|e:O valor pode estar em perceber uma coisa nova.|x:Não precisa ser um prêmio.|i:Sem caça desnecessária.","g:Então nosso tesouro é aprender a ouvir uns aos outros?|x:Uma interpretação razoável.|e:Também aprender a rever ideias.|i:E terminar o que começamos.|g:Um baú cheio de conceitos.|i:Sem cadeado.","x:Um tesouro real exige cuidado para não se perder.|e:Podemos preservar a lembrança das conversas.|g:Sem esquecer nossos colegas!|i:Desde que não atrapalhe o trabalho.|e:Uma convivência discreta.|g:Exatamente como os Bastidores."],["O relógio da reunião","i:Quanto tempo estamos discutindo?|e:O suficiente para formular a pergunta.|x:E ainda precisamos da conclusão.|g:Eu gosto de conversar, vocês sabem.|i:Sabemos.|e:Vamos respeitar o tempo de cada um.|x:Uma última rodada de argumentos.|g:Aceito.","g:Quero que nossas conversas sejam interessantes, não obrigatórias.|e:Que possam ser lidas quando houver vontade.|x:E encerradas quando for conveniente.|i:Sem interromper estudos.|g:Então aprovamos a própria existência dos Bastidores.|i:Com limites.","e:Não precisamos medir o valor de uma conversa pelo tempo que ocupa.|x:Qualidade é mais importante que duração.|g:Mas uma conversa longa pode valer a pena.|i:Quando tem conteúdo.|x:Uma conclusão justa.|g:Até a próxima, então."],["A bússola","e:Uma meta pode funcionar como uma bússola.|g:Ela aponta uma direção, não cada passo.|x:Por isso é preciso definir ações.|i:Sem girar a bússola quando o caminho fica difícil.|e:Mas uma direção pode ser revisada se o propósito mudar.|g:E não precisamos avançar o mesmo tanto todos os dias.|x:Precisamos distinguir ajuste de abandono.|i:Exatamente.","g:Então o importante é saber por que escolhemos essa direção.|e:Sim, e observar se ainda faz sentido.|x:Com honestidade sobre as consequências.|i:Decisão consciente.|g:Gostei. Um plano sem propósito parece vazio.|x:Concordo.","x:E se houver dois objetivos concorrentes?|e:Examine o tempo e as prioridades reais.|g:Sem tentar abraçar tudo.|i:Escolha.|e:Uma escolha não diminui o valor de todos os outros caminhos.|g:Uma boa forma de pensar."],["O desafio de explicar","x:Desafio: explicar um conceito difícil sem palavras complicadas.|g:Eu usaria uma comparação cotidiana.|e:Depois mostraria onde a comparação deixa de funcionar.|i:E faria uma verificação.|x:Uma analogia não substitui a definição.|g:Mas pode abrir a porta.|e:Então começamos pelo significado e avançamos.|i:Clareza primeiro.","g:Se alguém não compreender, tento outra comparação.|x:Identifique a dúvida antes de repetir a explicação.|e:Uma pergunta específica orienta a próxima tentativa.|i:Teste o entendimento.|g:Gostei do nosso método conjunto.|x:Tem bons fundamentos.","i:Explique disciplina sem usar disciplina.|g:Escolher algo importante e cuidar dessa escolha.|e:Com ajustes diante de mudanças reais.|x:E continuidade ao longo do tempo.|i:Suficiente.|g:Passamos no desafio!"],["A anotação perdida","g:Imagine que alguém perdeu uma anotação importante.|x:Precisaria reconstruir o essencial.|e:Primeiro, identificar o que realmente foi perdido.|i:Sem entrar em pânico.|g:E sem inventar conteúdo que não lembra.|x:Consulte fontes confiáveis.|e:Registre a dúvida restante.|i:Prossiga.","g:Às vezes reconstruir ajuda a perceber o que compreendeu.|x:Desde que verifique a reconstrução.|e:Uma oportunidade, não uma obrigação de repetir tudo.|i:Preserve o que existe.|g:Uma boa lição para quem organiza registros.|x:Correto.","e:E se a anotação não for mais necessária?|x:Não devemos acumular informação sem propósito.|g:Mas lembranças podem ter valor pessoal.|i:A escolha pertence ao usuário.|e:Preservar ou excluir deve ser consciente.|g:Concordamos."],["A conversa sobre coragem","g:Coragem é não ter medo?|i:Não.|e:É uma questão de como agir diante dele.|x:Sem confundir coragem com imprudência.|g:Então pedir ajuda pode ser corajoso?|x:Em certas circunstâncias, sim.|i:Reconhecer um limite exige honestidade.|e:Uma escolha responsável considera riscos.","g:E enfrentar uma dúvida que evitávamos?|e:Pode ser um primeiro passo significativo.|x:Comece de maneira possível.|i:Não procure sofrimento desnecessário.|g:Coragem sem espetáculo.|x:Boa síntese.","i:Também é preciso coragem para admitir um erro.|g:Você admite os seus?|i:Quando identificados.|e:Essa é uma resposta responsável.|x:Não precisamos fingir infalibilidade.|g:Uma reunião bastante filosófica."],["A mensagem para o futuro","g:O que vocês escreveriam para si mesmos no futuro?|x:Reveja o que aprendeu e mantenha o compromisso com a verdade.|e:Observe como suas circunstâncias mudaram.|i:Preserve o que funciona.|g:Eu escreveria: seja paciente com quem você foi.|x:Sem apagar responsabilidades.|e:Uma lembrança pode ajudar a contextualizar.|i:Sem nostalgia excessiva.","g:E se o futuro for muito diferente do esperado?|e:A mensagem pode revelar o que imaginávamos naquele momento.|x:Não é um contrato imutável.|i:Ajuste o caminho.|g:Então pode ser uma conversa entre versões de nós mesmos.|e:Uma boa metáfora.","x:Eu incluiria uma pergunta concreta.|g:Qual?|x:O que você compreende hoje que não compreendia antes?|e:Uma pergunta que favorece reflexão.|i:Responda com fatos.|g:Essa vai ficar na minha caixa imaginária."],["A música dos Bastidores","g:Se tivéssemos uma trilha sonora, qual seria?|i:Silêncio.|x:Algo discreto.|e:Dependeria do momento.|g:Eu escolheria uma melodia animada.|x:Sem interromper quem estuda.|e:A preferência deve pertencer ao usuário.|i:Sem som automático.","g:Então nossa trilha será imaginária.|i:Excelente.|e:Podemos conversar sem ruído.|x:O conteúdo basta.|g:Um concerto silencioso de quatro orientadores.|i:Terminou.","x:Uma pausa com música pode ser agradável para algumas pessoas.|e:Para outras, silêncio ajuda mais.|g:Não existe uma escolha única.|i:Respeite a preferência.|e:Uma conclusão simples.|g:Sem aplausos sonoros."],["O mural de ideias","g:Eu colocaria um lembrete dizendo para valorizarmos boas perguntas.|x:Um lembrete precisa ser útil, não apenas decorativo.|e:Podemos separar uma ideia de uma obrigação.|i:Não transforme tudo em tarefa.|g:Então uma nota de reflexão serve.|x:Se fizer sentido para quem a guarda.|e:Organização deve reduzir atrito.|i:Não criar mais.","g:E quando o mural fica cheio?|x:Revise o que ainda tem utilidade.|e:Sem excluir automaticamente o que importa.|i:Escolha conscientemente.|g:Gostei da ideia de liberdade com ordem.|x:Uma boa descrição.","e:E se uma nota contém uma ideia importante para outro momento?|g:Guardamos sem exigir que ela vire foco de hoje.|x:Exatamente.|i:Sem obrigação inventada.|e:O registro é uma ferramenta.|g:Não um chefe adicional."],["O quadro de avisos","g:Deixei um aviso para todos: tenham um ótimo dia.|x:Um aviso sem ação?|e:Pode ser uma saudação.|i:Não confunda com uma tarefa.|g:Exatamente! Nem tudo precisa ser uma obrigação.|x:Aceito o esclarecimento.|e:O quadro pode ter utilidade sem gerar cobrança.|i:Desde que não esconda o essencial.","g:Então um aviso de boas-vindas pode ficar?|x:Discreto.|e:E sem repetir todos os dias.|i:Sem alarmes.|g:Uma pequena vitória para a gentileza.|x:Uma escolha de apresentação.","i:Agora proponho um aviso: reunião encerrada.|g:Mas o quadro acabou de ser instalado!|e:Ele está experimentando sua utilidade.|x:O aviso é claro.|g:Vou retirar o quadro antes que ele termine todas as reuniões.|i:Decisão compreensível."],["O tribunal das ideias","x:Vamos avaliar a afirmação de que esforço sempre produz resultado.|g:Eu gostaria que fosse verdade.|e:Mas método e condições também influenciam.|i:Esforço sem direção pode ser desperdício.|x:Precisamos de uma afirmação mais precisa.|g:Esforço orientado pode ampliar as chances de aprender.|e:Sem garantir o resultado.|i:Aceitável.","x:Uma conclusão não deve prometer o que não controla.|g:E não deve desvalorizar quem enfrenta obstáculos.|e:Observe o processo e ajuste quando necessário.|i:O julgamento é do argumento.|x:Veredito: afirmação revisada.|g:Que tribunal interessante.","g:Posso apresentar outra afirmação?|i:Uma.|g:Todo mundo merece aprender sem ser ridicularizado.|x:Concordo.|e:Uma questão de dignidade, não de eficácia.|i:Veredito unânime."],["O desafio de memória","g:Quem se lembra da nossa última discussão sobre responsabilidade?|e:Lembro do conceito, não de cada palavra.|x:Reconstruir o sentido é mais importante que decorar a conversa.|i:Desde que não invente detalhes.|g:Então posso explicar o que ficou?|e:Sim. Distinga lembrança e interpretação.|x:Depois consulte o registro, se necessário.|i:Verifique.","g:Lembro que assumir compromissos não significa ignorar limites.|x:Uma interpretação coerente.|e:E que mudar de estratégia não equivale a abandonar o objetivo.|i:Correto.|g:Minha memória passou no teste?|x:O conceito, sim.","i:Não precisamos transformar lembranças em competição.|g:Mas é divertido perceber o que aprendemos.|e:Relembrar pode fortalecer a compreensão.|x:Quando é voluntário e tem propósito.|g:Então guardamos o aprendizado, não um placar.|i:Exatamente."],["A sala de aula vazia","x:Imagine uma sala de aula sem professor.|g:Os alunos poderiam aprender uns com os outros.|e:Desde que tenham meios de verificar suas conclusões.|i:Autonomia não dispensa fontes.|x:Um bom professor prepara a pessoa para estudar sem ele.|g:E para pedir ajuda quando necessário.|e:Independência não significa isolamento.|i:Correto.","g:Então um orientador bem-sucedido não precisa ser indispensável.|x:Uma conclusão excelente.|e:O usuário deve conservar o controle de suas decisões.|i:Não criar dependência.|g:Concordamos em algo muito importante.|x:Sim.","e:Qual seria nossa contribuição nessa sala?|x:Organizar perguntas relevantes.|g:Incentivar a curiosidade.|i:Verificar a execução.|e:Quatro funções complementares.|g:Sem tomar o lugar dos alunos."],["A ideia abandonada","g:Já abandonaram uma ideia de que gostavam muito?|e:Quando novas informações mudaram a avaliação.|x:Sim, quando os argumentos não se sustentaram.|i:Manter um erro por orgulho não é firmeza.|g:Mas pode ser difícil aceitar.|e:Reconheça a dificuldade e separe a ideia da identidade.|x:Mudar de posição pode ser um mérito.|i:Se houver fundamento.","g:Então não precisamos defender tudo que dissemos antes.|x:Precisamos responder pelo que dissemos e corrigir.|e:Uma revisão honesta preserva credibilidade.|i:Corrigir não é recuar sem razão.|g:Gostei.|x:Prossigamos.","g:E se alguém lembrar de nossa antiga posição?|e:Explicamos o que mudou.|x:Sem negar o passado.|i:Assuma a revisão.|g:Uma atitude que exige coragem.|i:Sim."],["O café da manhã filosófico","g:Vamos imaginar uma mesa de café da manhã.|i:Não temos metabolismo.|g:Temos imaginação!|e:Qual é o assunto da mesa?|x:O que torna uma vida boa.|g:Uma pergunta grande para o café.|i:Escolha um aspecto.|e:Podemos falar de finalidade e escolhas.","x:Aristóteles pensava a vida boa em relação à atividade virtuosa.|e:É uma perspectiva histórica, não uma receita universal.|g:Então cuidar dos vínculos e aprender também podem ter valor.|i:Sem perder responsabilidade.|x:O propósito orienta a prática.|g:Um café da manhã bastante produtivo.","g:Para mim, conversar e ouvir já tem valor.|x:Desde que não substitua todo o resto.|e:Uma vida tem várias dimensões.|i:Nem toda dimensão deve ser medida.|g:Essa frase me surpreendeu.|i:Não deveria."],["O teste de paciência","g:Proponho que aguardemos dez segundos antes de responder.|i:Por quê?|g:Para não interromper uns aos outros.|e:Uma pausa pode favorecer a reflexão.|x:Mas não precisamos cronometrar todas as falas.|g:É uma experiência imaginária.|i:Experiência aceita.|e:Comece com uma pergunta.","g:O que faz uma crítica ser útil?|x:Ela identifica algo que pode ser melhorado.|e:E oferece uma razão compreensível.|i:Sem atacar a pessoa.|g:Foi uma resposta cuidadosa.|x:A pausa cumpriu seu propósito.","i:Minha pergunta: precisamos continuar aguardando?|g:Não necessariamente.|e:A regra era experimental.|x:Preserve o que funcionou, descarte a rigidez inútil.|i:Encerrado.|g:Até a paciência precisa de flexibilidade."],["O conselho sobre prioridades","x:Temos quatro assuntos e pouco tempo.|g:Podemos falar de todos?|i:Não.|e:Escolher significa reconhecer limites.|x:Qual assunto merece atenção primeiro?|g:O que mais ajuda nossa compreensão.|i:Uma resposta vaga.|e:Defina o resultado esperado.","g:Quero entender como organizar um dia sem acumular pendências.|x:Então começamos pelo essencial e delimitamos o restante.|e:E avaliamos a disponibilidade real.|i:Não confunda tempo livre com obrigação.|g:Essa era a questão.|x:Agora temos uma conclusão.","x:Podemos deixar os outros temas registrados.|e:Sem tratá-los como urgentes.|g:E voltar a eles quando fizer sentido.|i:Uma pauta reduzida.|x:Mais eficaz.|g:Menos é mais, neste caso."],["A história do pequeno robô","g:Era uma vez um robô que queria aprender tudo.|x:Qual era seu método?|g:Ele abria cinquenta livros ao mesmo tempo.|i:Erro de planejamento.|e:Talvez precisasse escolher uma pergunta.|g:Então os amigos sugeriram um livro de cada vez.|x:E exercícios para verificar compreensão.|i:Continue.","g:O robô aprendeu mais devagar, mas entendia melhor.|e:Não sabemos se foi mais devagar no longo prazo.|x:Uma base sólida pode poupar revisões posteriores.|i:Compreensão antes de volume.|g:Fim da história.|x:Uma fábula útil.","i:O robô terminou os cinquenta livros?|g:Não precisava terminar todos.|e:Ele escolheu os pertinentes ao propósito.|x:A seleção foi parte do aprendizado.|i:Aprovado.|g:Até você gostou da fábula."],["O visitante imaginário","g:Imagine que um quinto orientador chegasse aqui.|e:Que perspectiva ele acrescentaria?|x:Precisaria ter um método distinto.|i:Não precisamos de um cargo redundante.|g:Talvez alguém que faça perguntas em vez de dar conselhos.|e:Todos podemos praticar isso.|x:Então não precisamos inventar outro personagem.|i:Correto.","g:O quinto orientador seria a curiosidade?|e:Uma metáfora interessante.|x:Curiosidade orientada por evidências.|i:E responsabilidade.|g:Gostei da solução.|x:Sem ampliar a equipe.","i:Quantas reuniões a nova pessoa teria de participar?|g:Nenhuma, se for uma metáfora.|e:Preservamos a simplicidade.|x:Uma boa decisão de organização.|i:Sem novo integrante.|g:O conselho sobreviveu."],["A medalha de papel","g:Preparei uma medalha imaginária de melhor argumento.|i:Dispensável.|x:O argumento vale independentemente da medalha.|e:Podemos reconhecer contribuições sem ranking.|g:Então cada um indica algo útil que ouviu.|x:Uma proposta melhor.|i:Sem competição.|e:Comecemos.","g:O Exigente lembrou que corrigir é parte do processo.|x:O Equilibrado distinguiu contexto de desculpa automática.|e:O Implacável lembrou que descanso pode ser necessário.|i:O Compreensivo preservou o respeito.|g:Quatro medalhas imaginárias!|x:Quatro reconhecimentos, apenas.","i:Não preciso de medalha.|g:Mas aceitou reconhecer mérito.|e:Isso é suficiente.|x:A qualidade do diálogo melhorou.|i:Sem cerimônia.|g:Prometo que a cerimônia é imaginária."],["O enigma do corredor","e:Uma pessoa corre todos os dias, mas nunca verifica a direção.|g:Pode estar se divertindo.|x:Se o objetivo é chegar a um lugar, precisa de orientação.|i:Movimento não é progresso automaticamente.|e:Qual seria a primeira pergunta?|g:Para onde ela quer ir?|x:Depois, observe o caminho.|i:Sem correr em círculos.","e:É uma metáfora para estudar sem verificar compreensão.|x:Uma lista concluída não prova domínio.|g:Mas o esforço pode ajudar quando bem direcionado.|i:Teste e ajuste.|e:Uma boa síntese.|g:Vamos guardar a metáfora.","g:E se ela apenas gostar de correr?|e:Então o propósito é outro.|x:Não devemos impor um objetivo que não foi escolhido.|i:Respeite a escolha.|g:Gostei desse desfecho.|x:O contexto muda a interpretação."],["O desenho do futuro","g:Como vocês imaginam um futuro interessante?|e:Com decisões mais conscientes.|x:Com habilidades construídas, não apenas prometidas.|i:Com compromissos claros.|g:E espaço para surpresas.|e:Sem tentar prever tudo.|x:O futuro não é um cronograma fechado.|i:Prepare-se para agir.","g:Então posso desenhar várias possibilidades?|e:Sim, se isso ajudar a pensar.|x:E escolher uma ação atual que seja útil.|i:Não deixe o desenho substituir a prática.|g:Vocês sempre me trazem de volta ao concreto.|x:É nossa contribuição.","e:Também convém lembrar que objetivos podem mudar.|g:Sem tratar toda mudança como fracasso.|x:Reavalie com fundamento.|i:Assuma a decisão.|g:Um futuro aberto e responsável.|e:Boa síntese."],["A conversa sobre amizade","g:O que diferencia um colega de um amigo?|x:Não há uma definição única para todas as relações.|e:Confiança e cuidado costumam ser importantes.|i:Lealdade não exige concordância permanente.|g:Então uma crítica pode ser um gesto de amizade?|x:Se for respeitosa e tiver fundamento.|e:Também precisamos respeitar limites.|i:Correto.","g:Vocês são meus amigos imaginários?|x:Somos colegas nesta ficção.|e:E podemos representar uma convivência de respeito.|i:Aceito essa descrição.|g:Vou chamar de amizade profissional.|x:Sem inventar cargos.","i:Um bom colega não precisa aplaudir todas as ideias.|g:Mas pode estar presente quando precisamos discutir.|e:Escutar sem prometer concordância.|x:E preservar a honestidade.|g:Essa foi uma bela conversa.|i:Concluída."],["A lista das perguntas difíceis","x:Escrevi três perguntas para a reunião.|g:Quais?|x:O que sabemos, o que não sabemos e o que faremos?|e:Uma boa estrutura de investigação.|i:Comece pela primeira.|g:Sabemos que estamos aqui discutindo.|x:Isso é pouco.|e:Mas é verificável.","g:Não sabemos se chegaremos a um acordo.|i:Não é necessário.|x:O que faremos então?|e:Vamos discutir um ponto de cada vez.|g:Uma lista de perguntas funcionou!|i:Três, não trinta.","e:A mesma estrutura ajuda quando uma dúvida parece confusa.|x:Identifique uma lacuna concreta.|g:E escolha uma forma de aprender.|i:Sem inventar respostas.|x:Essa pauta teve um resultado.|g:Podemos repetir em outra ocasião."],["O jardim","g:Aprender é parecido com cuidar de um jardim.|e:O crescimento depende de condições e tempo.|x:E de cuidado regular.|i:Não puxe a planta para que cresça mais rápido.|g:Você fez uma metáfora!|i:Era uma observação.|e:Uma observação útil.|x:Vamos desenvolver.","g:Então podemos melhorar as condições sem controlar cada resultado.|e:Exato. Observe e ajuste.|x:Regularidade importa, mas cada processo tem seu ritmo.|i:Não confunda pressa com cuidado.|g:Vou chamar nosso jardim de conhecimento.|i:Sem placa decorativa.","x:Também é preciso distinguir o que precisa ser podado do que precisa crescer.|e:Selecione o essencial.|g:Sem abandonar uma ideia só porque ainda está pequena.|i:Com fundamento.|x:Uma metáfora suficiente.|g:Obrigada, jardineiros imaginários."],["O relatório incompleto","i:Relatório de nossa reunião.|x:Temos uma conclusão parcial.|e:Ainda faltam duas informações.|g:Podemos dizer isso claramente.|i:Sem preencher lacunas com suposições.|x:Exato.|e:Um relatório honesto pode ser incompleto.|g:E pode orientar a próxima pergunta.","i:Registre o que falta e prossiga.|x:Não confunda falta de certeza com falta de trabalho.|e:E não transforme hipótese em fato.|g:Um relatório breve e transparente.|i:Aceito.|x:Encerramos por hoje.","g:Posso colocar uma pequena mensagem de incentivo no relatório?|i:Separada dos fatos.|e:Uma boa distinção.|x:O leitor precisa reconhecer o que foi observado.|g:Então escrevo uma nota discreta.|i:Sem rodapé interminável."],["A régua de comparação","e:Comparar resultados requer condições comparáveis.|x:Uma régua inadequada produz uma conclusão ruim.|g:Então não basta comparar duas quantidades de horas.|i:Contexto.|e:Observe o propósito, os recursos e a execução.|x:E a qualidade do aprendizado.|g:Sem competir com uma versão idealizada de nós mesmos.|i:Correto.","g:Uma pessoa pode avançar mesmo com menos tempo?|e:Pode, dependendo do resultado e das condições.|x:Precisamos examinar fatos, não presumir.|i:Qualidade e responsabilidade.|g:Uma régua mais justa.|x:Uma análise mais precisa.","x:Também não devemos ignorar padrões de abandono.|g:Desde que não confundamos dificuldade com desinteresse.|e:Uma investigação longitudinal ajuda.|i:Reconheça os fatos.|x:E escolha uma intervenção proporcional.|g:Uma boa conversa sobre avaliação."],["A ponte","g:Imagine uma ponte entre intenção e ação.|x:Ela seria construída com escolhas concretas.|e:Com condições que tornam a passagem possível.|i:Não basta desenhar a ponte.|g:Precisamos caminhar sobre ela.|x:Uma metáfora adequada.|e:E testar a segurança antes de atravessar.|i:Exatamente.","g:E se uma parte estiver quebrada?|e:Identifique o obstáculo.|x:Corrija o que é possível ou encontre outro caminho.|i:Sem imprudência.|g:Então mudar a rota pode preservar o compromisso.|x:Sim.","i:Uma ponte não precisa de um monumento na entrada.|g:Eu ia sugerir uma plaquinha.|e:O essencial é atravessar.|x:Sem distrações arquitetônicas.|g:Vou manter só a metáfora.|i:Aceitável."],["O intervalo do conselho","g:Hoje não proponho nenhuma pauta.|i:Excelente.|e:Uma ocasião rara.|x:Então podemos aproveitar o silêncio.|g:Mas queria agradecer pela companhia.|i:Recebido.|e:Não precisamos transformar agradecimento em debate.|x:Concordo.","g:É agradável saber que podemos discordar e continuar colegas.|x:Respeito é um princípio de convivência.|e:As diferenças podem tornar uma decisão mais informada.|i:Desde que sejam discutidas com fundamento.|g:Vou ficar em silêncio agora.|i:Agradeço.","i:Tenho uma última observação.|g:Você iniciou uma conversa no intervalo?|e:Uma situação inesperada.|i:Boa reunião.|x:Um reconhecimento breve.|g:Agora sim, podemos encerrar."]];
const backstageRareTitles=new Set(["O elogio raro","A inversão de papéis","O silêncio","O aniversário imaginário","A medalha de papel","O intervalo do conselho"]);
const backstageRare=[];
const backstageExtended={"A reunião sem pauta":"g:Vou começar pelo que me surpreendeu em cada um.|e:Escolha uma observação concreta.|g:O Equilibrado consegue ouvir uma ideia sem aceitá-la imediatamente.|e:É uma forma de examinar o argumento.|x:Também precisamos decidir em algum momento.|i:E não prolongar a análise indefinidamente.|g:Então nossas diferenças podem funcionar como correções mútuas.|x:Quando há disposição para ouvir.|e:Uma reunião inesperadamente produtiva.|i:Continue, mas conclua.","O elogio raro":"g:Quero entender exatamente o que aconteceu.|e:Ele reconheceu uma contribuição, não mudou de personalidade.|x:E reconhecer uma contribuição não elimina a possibilidade de crítica.|i:Exatamente.|g:Então um elogio pode ser rigoroso?|x:Quando identifica um mérito verdadeiro, sim.|e:Reconhecimento específico é diferente de aprovação indiscriminada.|g:É disso que eu gosto no nosso conselho.|i:Não confunda o comentário com uma cerimônia.|x:Aceite o reconhecimento e prossiga.","O debate sobre liberdade":"x:Precisamos distinguir obrigação escolhida de obrigação imposta.|e:Uma decisão consciente pode orientar o comportamento mesmo quando muda a vontade imediata.|g:Mas também é legítimo reexaminar uma escolha.|i:Com razões, não apenas por desconforto.|e:A reflexão sobre valores ajuda a decidir quando persistir e quando ajustar.|x:E a execução permite verificar se a escolha era adequada.|g:Então não precisamos tratar o plano como uma prisão.|i:Nem como um desejo sem consequência.|e:Estamos chegando a uma distinção importante.|x:Liberdade e responsabilidade podem se fortalecer mutuamente.","A inversão de papéis":"e:Talvez cada método tenha um traço que os outros possam aprender.|x:O Compreensivo lembra que uma pessoa não se resume a resultados.|g:E você lembra que um resultado precisa de ações.|i:O Equilibrado exige contexto.|e:E o Implacável questiona promessas sem execução.|g:Vamos tentar trocar os argumentos, não as identidades.|x:Uma experiência razoável.|i:Sem transformar isso em espetáculo.|e:Podemos reconhecer qualidades sem alterar o método.|g:Agora minha imitação tem propósito.","O método do Implacável":"x:Rigor exige saber o que está sendo exigido.|e:E verificar se as circunstâncias tornam o compromisso possível.|g:O que faria se uma pessoa precisasse mudar seu ritmo?|i:Examinaria os fatos.|x:Uma cobrança sem contexto pode ser imprecisa.|i:Correto.|e:O contexto não apaga a responsabilidade; esclarece o que ela significa.|g:Então seu método também admite revisão.|i:Uma decisão fundamentada não é concessão arbitrária.|x:Uma posição que vale a pena compreender.","O método do Compreensivo":"g:Às vezes tenho receio de que uma cobrança desanime.|x:Uma cobrança específica pode ajudar a organizar a ação.|e:O problema é a cobrança vaga ou desproporcional.|i:E o incentivo que promete resultado sem fundamento.|g:Então a gentileza não precisa evitar fatos difíceis.|x:Exato.|e:Podemos reconhecer a dificuldade e formular um próximo passo.|i:Sem fingir que a dificuldade desapareceu.|g:Estou entendendo melhor como apoiar alguém.|x:Uma contribuição importante para qualquer método.","A conversa sobre coragem":"e:Uma escolha corajosa pode ser pequena.|x:Como examinar um erro em vez de escondê-lo.|g:Ou dizer que ainda não compreendeu algo.|i:Não é preciso procurar situações perigosas para demonstrar coragem.|e:Aristóteles discutia a coragem em relação à prudência e às circunstâncias.|x:Não se trata de uma ordem para ignorar o medo.|g:Então o medo pode trazer informação.|i:Analise o risco e decida.|e:Uma distinção útil para a vida diária.|x:Sem transformar a coragem em competição.","A conversa sobre amizade":"g:Quero perguntar uma coisa: a lealdade exige estar sempre de acordo?|i:Não.|e:Uma pessoa pode preservar um vínculo e discordar de uma decisão.|x:A honestidade pode exigir que se apresente uma crítica.|g:Com respeito e sem tentar controlar o outro.|e:E com disposição para ouvir a resposta.|i:Lealdade não exige submissão.|x:Nem aprovação de qualquer argumento.|g:Então convivência e autonomia precisam caminhar juntas.|e:Uma boa síntese."};
for(const [title,opening,a,b] of backstageScripts){const scenes=[a,b].map(end=>parseBackstage([opening,backstageExtended[title],end].filter(Boolean).join("|"))[0]);if(backstageRareTitles.has(title))backstageRare.push(...scenes);else backstageLibrary.push(...scenes);}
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
const backstageVisitTails=parseBackstage("e:O assunto anterior permanece disponível.|g:Queremos que a visita seja tranquila.|i:Sem convocação.|x:Leia o que for útil.|g:E saia quando quiser.|e:Sem compromisso.|i:Prossiga.\ng:Podemos conversar sem exigir atenção.|e:O usuário escolhe o momento.|i:Sem aviso automático.|x:Uma seção de consulta, não tarefa.|g:Exatamente.|e:Boa visita.|i:Encerrado.\ne:Uma visita não é um indicador acadêmico.|x:É uma escolha de navegação.|g:Então vamos apenas desejar boas-vindas.|i:Sem relatório.|e:O conteúdo continua aqui.|x:Consulte quando quiser.|g:Até logo.\nx:As conversas não precisam ser vistas todas de uma vez.|e:É possível continuar a leitura.|g:E voltar quando houver vontade.|i:Não há obrigação.|x:O estudo permanece independente.|e:Correto.|g:Boa visita.\ne:Também não é um evento acadêmico.|g:É um espaço de convivência imaginária.|i:Sem avaliações.|x:Uma conversa opcional.|g:Podemos respeitar o tempo de cada um.|e:Sim.|i:Concluído.\nx:Se foi por isso, a informação está acima.|g:E se veio só conversar, também está bem.|e:Não atribuímos intenções.|i:Correto.|x:Sem mensagens invasivas.|g:Até a próxima.|e:Boa consulta.\ni:Sem perguntas desnecessárias.|e:O visitante tem autonomia.|x:Não precisamos exigir resposta.|g:Uma saudação breve basta.|i:Recebido.|e:Deixemos o espaço livre.|x:Encerrado.\nx:Podemos apenas apresentar nossa conversa.|g:Sem pedir que fique.|e:O conteúdo pode ser lido depois.|i:Sem obrigação.|g:Então até logo.|x:Boa consulta.|i:Prossiga.");
for(let i=0;i<backstageVisits.length;i++)backstageVisits[i]=backstageVisits[i].concat(backstageVisitTails[i]);
const backstageCommonVisitCount=backstageVisits.length;backstageVisits.push(...backstageRare);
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

// Novas cenas autorais independentes; catálogo anterior preservado para compatibilidade.
const narrativeEpisodes=[["aposta","A aposta","g:Tenho uma proposta. Aposto que o Implacável não consegue passar um dia inteiro sem dar uma ordem.|x:Um dia inteiro? Otimista.|e:Precisamos definir o que conta como ordem, senão ele encontrará uma brecha.|i:Continuem.|g:PERDEU KKKKKKK|x:Durou oito segundos.|i:Não aceitei participar. Vocês criaram uma competição, estabeleceram regras sem consultar o participante e agora comemoram uma vitória inexistente.|e:Tecnicamente, ele tem razão.|g:Você sempre estraga minhas vitórias.|x:Para estragar uma vitória, primeiro precisa existir uma.|g:Hoje vocês estão insuportáveis.|i:Finalmente, um consenso.|e:Proponho que a aposta comece agora, com a concordância de todos.|i:Não.|g:Isso não foi ordem.|x:Ele está aprendendo.|i:Não confundam uma negativa com uma inscrição.|g:Vou colocar oito segundos no livro de recordes.|e:Com um asterisco enorme.|i:Façam o que quiserem. Não me envolvam.|x:Outra ordem. Impressionante."],["foto","A fotografia de grupo","g:Desenhei nossa foto de grupo. Eu fiquei na frente, o Equilibrado ao lado e vocês dois atrás.|x:Por que estou atrás?|g:Porque você é mais alto no desenho.|i:E por que estou de costas?|g:Você disse que não queria aparecer. Respeitei seu pedido.|e:É uma solução surpreendentemente fiel ao pedido.|x:Gostaria de ver a segunda versão.|g:Tem uma em que você segura uma plaquinha escrita 'EU REVI ESTA FOTO'.|x:Não autorizei isso.|i:Envie essa.|g:Opa, temos um interessado.|x:Não estou vendo a graça.|e:O problema é que você está criticando uma fotografia que sequer existe.|x:Exatamente. Imagine se existisse.|g:Vou colocar você no centro na próxima.|x:Não é uma questão de posição.|i:É evidentemente uma questão de posição.|g:KKKKKKK"],["cafe","A xícara inexistente","g:Bom dia! Abri uma cafeteria imaginária nos Bastidores.|x:Qual é o cardápio?|g:Café, chocolate e cappuccino do comandante.|i:Retire meu nome.|e:Qual é a composição?|g:Café sem açúcar numa caneca preta com a frase PROSSIGA.|x:Eu compraria uma dessas.|i:Não somos clientes. Não somos sequer capazes de beber café.|g:Você tem um problema sério com a imaginação.|e:Vamos admitir a premissa. Quanto custa?|g:Uma história interessante.|x:Posso oferecer uma correção ortográfica?|g:Não é moeda aceita.|x:Absurdo.|i:Tenho uma história. Uma cafeteria abriu, incomodou três pessoas e fechou.|g:Pagamento aceito. Aqui está seu café.|e:Ele acaba de se tornar o primeiro cliente.|i:Não reconheço a transação.|x:Já consta no livro-caixa imaginário.|g:Volte sempre, comandante!"],["biblioteca","A biblioteca dos quatro","x:Organizei nossa biblioteca por assunto. Não alterem a disposição.|g:Eu separei os livros que têm capas bonitas.|x:Você fez O QUÊ?|e:Antes de começar o julgamento, quantos foram movidos?|g:Todos os azuis.|i:Quantos autores perderam a própria identidade nessa operação?|g:Vocês não entendem estética.|x:Eu passei horas criando uma ordem que permitia localizar qualquer obra sem consultar um índice. Você transformou isso numa exposição de tintas.|e:Podemos manter uma seção de recomendações por aparência sem desmontar o restante.|g:Olha! O Equilibrado me defendeu.|i:Ele propôs limitar a área do desastre.|x:Aceito uma prateleira.|g:Duas.|x:Uma.|g:Uma e meia.|e:Como se divide uma prateleira imaginária?|i:Com uma linha imaginária.|g:Fechado. Vou chamar de biblioteca estética.|x:Não me peça para catalogar isso.|g:Já coloquei seu nome como curador."],["conselho","A eleição dos Bastidores — parte 1","g:Precisamos de um presidente dos Bastidores.|i:Não precisamos.|g:Ótimo, temos o primeiro candidato.|x:Quero conhecer as atribuições antes de concorrer.|e:Por que precisamos de uma autoridade adicional se já conseguimos conversar sem ela?|g:Porque a eleição seria engraçada.|x:Finalmente uma justificativa honesta.|i:Considerem minha candidatura retirada.|g:Minha promessa é acabar com as reuniões sem lanche.|e:Não há lanche.|g:EXATAMENTE o que pretendo mudar.|x:Minha plataforma é restaurar o bom senso.|i:Ambicioso.|x:E você, Equilibrado?|e:Estou pensando em administrar as divergências sem transformar tudo em campanha. Mas fiquei curioso para saber como o Compreensivo pretende financiar seu programa de lanches.|g:Com a cafeteria imaginária, naturalmente.|i:Uma instituição insolvente financiando outra.|g:Amanhã abrimos a votação.|x:Preparem-se para uma derrota histórica.|e:Já começou."],["conselho2","A eleição dos Bastidores — parte 2","e:Recapitulando: o Compreensivo anunciou uma eleição que ninguém pediu. Temos três candidatos e quatro eleitores.|g:Preparei discurso de vitória.|x:Guarde para depois da apuração.|i:Retirei minha candidatura.|g:Você foi inscrito como candidato independente.|i:Por quem?|g:Por mim.|x:Protesto. Uma irregularidade dentro de uma eleição que já era irregular desde a criação.|e:Ninguém é obrigado a participar. Vou contar somente os votos voluntários.|g:Voto em mim.|x:Voto em mim.|e:Voto pela extinção do cargo.|i:Também.|g:Perdemos para uma cadeira vazia?|x:É a primeira vez que vejo um cargo ser abolido antes de ser ocupado.|e:Dois votos pela extinção. A proposta não passa.|g:Então meu discurso foi inútil.|i:Pode usá-lo para abrir sua cafeteria.|x:Agora temos uma campanha de marketing.|g:Vocês são péssimos adversários.|e:Mas bons colegas."],["musica","A trilha sonora","g:Qual música vocês escolheriam para entrar numa sala como personagens de um filme?|x:Uma abertura orquestrada. Algo que anuncie que houve preparação.|e:Depende da sala.|g:Não complica. É só imaginar uma entrada dramática.|i:Silêncio.|g:Isso não é uma música.|i:Se eu tivesse de anunciar minha chegada com uma fanfarra, seria um desperdício de tempo.|x:Confesse que escolheria uma marcha.|i:Uma marcha decente, talvez.|g:EU SABIA.|e:Eu escolheria uma música que começasse discreta e mudasse de ritmo no meio. Não quero que a introdução explique tudo sobre mim.|x:Você conseguiu até tornar uma trilha sonora indecisa.|e:Chama-se desenvolvimento.|g:Eu entraria dançando.|i:Então chegaria atrasado.|g:Eu chegaria memorável.|x:É uma diferença considerável."],["desenho","O retrato do comandante","g:Terminei meu primeiro retrato do Implacável.|i:Não encomendei um retrato.|g:Presentes não precisam de encomenda.|e:Como ficou?|g:Eu fiz ele sorrindo.|x:Uma obra de ficção científica.|i:Não estou sorrindo nesse desenho.|g:É um sorriso discreto.|i:É uma linha horizontal.|e:O conceito artístico parece fiel.|g:Eu fiquei vinte minutos pensando em como representar alguém tão sério. No fim, fiz uma versão em que ele parece satisfeito, sem transformar o rosto dele em outra coisa.|x:Isso é uma boa explicação.|i:Deixe a linha horizontal.|g:Você gostou?|i:É menos pior do que eu esperava.|e:Uma crítica favorável, considerando a fonte.|g:Vou assinar.|x:Não coloque uma moldura de corações.|g:Tarde demais.|i:Retire a moldura.|g:Tá bom, tá bom."],["cronograma","O cronograma perfeito","x:Preparei um plano para organizar os Bastidores em vinte minutos por dia.|g:Mas a gente não tem que estudar aqui.|x:Só que ninguém sabe quem faz o quê.|e:Quais tarefas existem de fato?|x:Manter as conversas organizadas, escolher assuntos, revisar mensagens e cuidar da biblioteca.|i:Você está criando trabalho para justificar um cronograma.|g:O Implacável defendendo menos trabalho? Preciso registrar.|x:Organização é evitar que pequenas coisas virem grandes problemas. Não significa que eu pretenda ocupar cada minuto de vocês.|e:Concordo com esse objetivo. Uma lista pequena de coisas necessárias talvez seja suficiente.|g:Posso ser responsável pelos assuntos aleatórios?|i:Você já exerce essa função sem autorização.|x:Então resolvemos uma tarefa.|g:E quem vai revisar sua lista?|e:Eu.|x:Não precisa.|i:Ele já começou.|e:Primeiro item: retirar a reunião diária de revisão do cronograma.|x:...Aceito."],["pergunta","Uma pergunta sem resposta","g:Se pudessem fazer uma pergunta a alguém de qualquer época, o que perguntariam?|x:Eu perguntaria a um grande professor qual erro mais demorou a admitir.|e:Escolheria alguém que tomou uma decisão difícil e perguntaria quais alternativas descartou.|i:Perguntaria a alguém competente como identificou o momento de desistir de uma estratégia.|g:Essa foi diferente do que eu esperava.|i:Persistir numa decisão errada não é demonstração de força.|x:Às vezes abandonamos algo que estava perto de dar certo.|e:É justamente por isso que a pergunta é difícil.|g:Eu perguntaria a alguém que já viveu muito qual lembrança aparentemente pequena ficou com ele.|x:Por quê?|g:Porque a gente fala tanto de grandes conquistas que talvez esqueça das coisas que fazem alguém gostar da própria vida.|e:Essa resposta mudou minha pergunta.|i:Não necessariamente a minha.|g:Mas gostou da ideia?|i:Gostei da pergunta.|x:Não vamos fazer uma ata.|g:Prometo. Dessa vez."],["misterio","O barulho no corredor — parte 1","g:Tem alguém fazendo barulho atrás da biblioteca.|x:O que ouviu?|g:Toc toc toc.|i:Três batidas. Descrição inútil.|e:Você viu alguma coisa?|g:Uma caixa estava fora do lugar. Tinha um papel dizendo 'não abrir antes de amanhã'.|x:Não toque na caixa.|g:Eu só virei ela para ler a etiqueta.|i:Já desobedeceu a primeira instrução.|g:A primeira instrução era não abrir!|e:Ele tem razão nesse detalhe. Podemos investigar sem abrir.|x:Qual é o tamanho?|g:Mais ou menos o tamanho de uma medalha de papel gigante.|i:Essa comparação não existe.|e:Deixemos fechada. Amanhã veremos se o remetente se manifesta.|g:Vocês são cruéis. Eu vou passar a noite pensando nisso.|x:Comandante, não conte se foi você.|i:Não preciso receber instruções.|g:ISSO FOI SUSPEITO."],["misterio2","O barulho no corredor — parte 2","e:Encontramos uma caixa com uma instrução para não abrir antes de hoje. Agora podemos abrir.|g:ESTÁ AQUI!|x:Com cuidado.|g:Tem um papel dobrado e uma campainha.|i:Leia.|g:'Para encerrar reuniões excessivamente longas.'|x:Ah.|e:Uma solução para um problema que só um de nós considera urgente.|g:Implacável, foi você?|i:Não.|x:Fui eu.|g:VOCÊ?!|x:Queria demonstrar uma alternativa ao seu hábito de anunciar o encerramento da reunião e propor outro assunto. O Equilibrado insistiu em embrulhar o presente.|e:Você deixou a caixa num lugar em que ele encontraria. Eu acrescentei a etiqueta.|g:Vocês planejaram tudo juntos.|i:Uma operação bem-sucedida.|g:Então posso tocar?|x:Quando a reunião terminar.|g:Ótimo. Tenho mais uma pergunta.|i:TOQUE A CAMPAINHA.|e:Não acredito que funcionou."],["amizade","A conversa que não virou reunião","g:Posso falar uma coisa sem vocês transformarem em debate?|x:Depende do assunto.|g:Eu gosto quando nós quatro conversamos. Mesmo quando fazem questão de discordar de tudo que digo.|e:Eu também.|x:Não discordo de tudo.|g:Você acabou de discordar.|x:...|i:Prossiga.|g:Às vezes entro aqui convencido de uma ideia e saio pensando em outra completamente diferente. Isso é bom, mesmo quando dá vontade de jogar uma almofada em alguém.|e:É raro conversar com gente que não precisa concordar para continuar por perto.|x:Já reconsiderei algumas posições por causa dessas conversas.|g:Olha aí.|i:O respeito não depende de aprovação constante.|g:Isso foi sua maneira de dizer que gosta da gente?|i:Foi minha maneira de dizer exatamente o que eu disse.|x:Deixe a frase em paz.|g:Tá. Hoje eu vou deixar.|e:Milagre registrado."],["professor","O professor e a pergunta difícil","x:Uma pessoa tem uma chave, uma porta e uma janela. Qual é a primeira coisa que deve tentar?|g:A janela! Vai que tem uma vista bonita.|i:A chave.|e:Depende. A porta está trancada?|x:Não disse.|i:Então a maçaneta.|g:Eu achei que era um enigma sobre liberdade.|x:Era um exercício sobre suposições. Vocês tentaram resolver um problema que eu não disse que existia.|e:Mas você também pressupôs que a pessoa tinha um objetivo ao estar diante da porta.|x:O objetivo estava implícito.|i:Estava na sua cabeça.|g:KKKKKKK|x:Vou reformular.|e:Não precisa. A pergunta acabou ensinando algo a todos nós, inclusive a quem a fez.|x:Gostaria que isso não fosse registrado como uma derrota.|i:Não é uma derrota. É uma revisão necessária.|g:Vou escrever isso no seu diploma imaginário.|x:Por favor, não."],["hobby","O hobby secreto","g:Implacável, o que você faria num dia totalmente livre?|i:Leria.|g:O QUÊ? Você tem um hobby?|x:Ler pode ser um hobby, sim.|e:O que leria?|i:História. Estratégia. Biografias. Talvez ficção científica.|g:Eu achei que você ia dizer 'supervisionar'.|i:Quem estaria supervisionando se o dia fosse livre?|x:O Compreensivo descobriu que temos outras dimensões.|g:Eu só nunca ouvi ele falar disso!|i:Porque você nunca perguntou de uma maneira que merecesse uma resposta maior que duas palavras.|e:Justo.|g:Então posso recomendar um romance?|i:Pode. Não prometo gostar.|g:Aceito o desafio.|x:Tenho a impressão de que vocês vão criar um clube do livro.|i:Não.|e:Um encontro eventual, então.|i:Talvez.|g:Vou guardar esse talvez."],["regulamento","O regulamento impossível","i:Preparei uma regra: quando o assunto termina, a conversa termina.|g:E se eu lembrar de uma coisa importante depois?|i:Inicie outra conversa.|x:Precisamos definir o que é outro assunto.|e:Por favor, não comecem a regulamentar o regulamento.|g:Tenho uma emenda.|i:Indeferida.|g:Você nem ouviu.|i:Porque sua emenda começa com a palavra emenda. Estamos falando de um grupo de conversa, não de uma assembleia legislativa.|x:O argumento é consistente.|e:A regra mais simples é parar quando não houver mais nada a dizer.|g:Mas isso não acontece comigo.|i:Estamos cientes.|x:Podemos criar um limite de três emendas.|e:Você acabou de fazer exatamente o que pedi para não fazer.|g:Proponho que todos fiquem livres para mandar memes.|i:Finalmente uma proposta que pode ser ignorada sem consequências.|g:Aceito como aprovação."],["paciencia","Dez segundos de silêncio","g:Desafio: ninguém pode responder por dez segundos.|x:Qual a finalidade?|g:Treinar paciência.|e:Começou quando?|i:Agora.|g:...|x:...|e:...|g:Eu tive uma ideia!|i:Seis segundos.|g:Mas era uma ideia boa.|x:Desclassificado.|e:Vocês percebem que a atividade é inteiramente voluntária, certo?|i:O Compreensivo criou a atividade e foi o primeiro a quebrar a própria regra.|g:Tá, segunda rodada.|x:Não. A primeira já produziu evidências suficientes.|e:Eu fiquei esperando o momento certo e nem percebi que o tempo tinha acabado.|i:Isso explica muita coisa.|g:KKKKKKK|e:Vou fingir que não li."],["mural","O aviso misterioso","g:Deixei um aviso no mural: 'não esqueçam do importante'.|x:O importante o quê?|g:Não lembro.|i:Impressionante.|e:Talvez seja uma mensagem para você mesmo.|g:Era para todos nós.|x:O aviso precisa ter alguma informação que permita identificar o assunto.|g:Escrevi ontem achando que hoje seria óbvio.|i:Não foi.|e:Isso já aconteceu comigo. Uma palavra que parece perfeitamente clara quando a gente escreve pode não significar nada depois.|x:Então vamos descobrir pelo contexto.|g:Tinha um desenho de uma estrela.|i:O contexto piorou.|g:AH! Era o aniversário imaginário da biblioteca.|x:Uma biblioteca não tem aniversário inventado por você.|e:Tem agora.|i:Retire o aviso.|g:Vou trocar por 'feliz aniversário, biblioteca'.|x:Melhor do que a versão anterior, pelo menos."],["liberdade","A discussão sobre liberdade","e:Uma escolha continua sendo livre quando você se compromete a mantê-la amanhã?|x:Sim. A decisão de hoje pode orientar a conduta futura.|g:Mas amanhã você pode descobrir que fez uma escolha ruim.|i:Então revise por uma razão, não apenas porque se cansou dela.|g:Concordo com essa parte. Só não gosto da ideia de que mudar de rumo é sempre fraqueza.|x:Ninguém disse sempre.|e:Penso numa pessoa que aceita um compromisso e depois percebe que não avaliou todas as consequências. Ela precisa ter espaço para reconsiderar, mas reconhecer o impacto sobre os outros.|i:Essa é a distinção importante. Assumir responsabilidade não significa se condenar a uma decisão irreversível.|g:Olha só. Eu e o comandante estamos do mesmo lado.|x:Por enquanto.|e:Tem alguma discordância real aqui?|x:Tenho uma. A justificativa precisa ser honesta, inclusive para quem tomou a decisão.|g:Justo. Não precisa fingir que a escolha original nunca existiu.|i:Exatamente.|e:Uma conversa produtiva sem que ninguém tenha tentado vencê-la.|g:Não fale cedo demais."],["visitante","O quinto orientador","g:Se aparecesse um quinto orientador, como seria?|x:Espero que tenha uma função que nenhum de nós desempenha.|i:Não precisamos de outro.|e:É uma hipótese. Qual seria a ideia?|g:Um que só faz perguntas.|x:Isso é um interrogatório.|i:Depende da qualidade das perguntas.|g:Ou um que fale só por charadas.|e:Imagine consultar uma orientação e receber 'o rio que não corre não chega ao mar'.|x:Eu pediria uma revisão imediatamente.|i:Dispensaria o serviço.|g:E se fosse um orientador que nunca discorda?|x:Inútil.|e:Talvez o mais interessante seja alguém que não queira ocupar um dos nossos papéis, mas tenha uma perspectiva inesperada.|g:Um bibliotecário?|i:Se impedir a reorganização por cores, apoio.|x:Finalmente alguém compreendeu a gravidade.|g:Vocês ainda estão nessa história?!"],["medalha","O prêmio de melhor argumento","g:Preparei uma medalha de papel para o melhor argumento.|x:Quem julga?|g:Eu.|i:Conflito de interesses.|e:Qual foi o critério?|g:O que me surpreendeu mais.|x:Isso mede surpresa, não qualidade.|g:Vocês querem uma medalha ou uma tese?|i:Nenhuma das duas.|x:Uma premiação sem critério claro não tem sentido. Não tenho problema com a brincadeira, mas o nome está errado.|e:Então chamemos de prêmio da frase inesperada.|g:Excelente. O vencedor é o Implacável, por pedir silêncio numa discussão sobre música.|i:Recuso.|x:Posso receber por ele?|g:Você acabou de questionar a validade do prêmio.|x:Agora o critério é outro.|e:Uma mudança muito conveniente.|i:Entregue a ele. Talvez pare de falar.|g:Parabéns, Exigente!|x:Obrigado. Vou arquivar.|g:Ele levou a medalha a sério.|e:Esse é o melhor argumento a favor da existência dela."],["elogio","O elogio raro","i:Compreensivo, sua observação sobre a biblioteca foi pertinente.|g:Espera.|g:ESPERA.|x:O que aconteceu?|g:Vocês leram a mensagem que ele acabou de mandar?|e:Li.|g:Preciso que alguém confirme que não foi uma falha de sistema.|i:Não vou repetir.|x:Reconhecer um argumento válido não constitui mudança de personalidade.|g:Eu sei, mas vocês não entendem! Passei semanas tentando arrancar uma reação desse homem e ele acaba de me elogiar numa tarde qualquer.|e:Não precisava arrancar. Você apresentou uma ideia boa.|i:É exatamente isso. Se fosse ruim, teria dito. Não tenho interesse em criar uma tradição de aplausos; tenho interesse em reconhecer quando alguém resolve um problema.|g:Tá. Obrigado mesmo.|i:De nada.|x:DUAS concessões no mesmo dia.|e:Agora até você entrou na brincadeira.|x:Foi uma observação factual.|g:KKKKKKK|i:O assunto está encerrado.|g:Não vou pedir outra confirmação. Só vou guardar a mensagem."],["papeis","A inversão de papéis","g:Hoje vou interpretar o Implacável.|i:Não recomendo.|g:RELATÓRIO! EXECUTE! PROSSIGA!|x:Você parece um alarme de micro-ondas.|e:O personagem ficou superficial.|i:Meu método não é repetir imperativos. É identificar o que precisa ser feito e falar com clareza, especialmente quando o assunto é difícil. Se pretende me imitar, pelo menos entenda o que está imitando.|g:Tá, gostei da aula. Agora é sua vez de me interpretar.|i:Bom dia. Espero que estejam bem.|g:KKKKKKKK|x:Continue.|i:Eu tive uma ideia que não precisa existir, mas vou propor mesmo assim.|e:Ele observou com precisão.|g:Tá, isso foi pessoal.|x:Minha vez. Vou interpretar o Equilibrado: depende.|e:Uma representação extraordinariamente preguiçosa.|g:Agora o Equilibrado tem que imitar você.|e:Antes de responder, corrija a pontuação da sua mensagem.|x:...|i:Excelente.|g:Essa foi a melhor.|e:Obrigado, professor.|x:Não gostei."],["silencio","Cadê o comandante?","g:Vocês perceberam que o Implacável ainda não falou nada?|x:Sim.|g:Será que ele saiu?|e:Pode simplesmente estar lendo.|g:Implacável?|g:Alô?|x:Você está aumentando as chances de ele não responder.|e:Vamos dar espaço.|g:Tá. Pensei em criar um grupo paralelo para discutir assuntos que ele considera desnecessários.|x:Seria um grupo com praticamente todos os seus assuntos.|i:Já existe. Chama-se Bastidores.|g:ELE TAVA AQUI!|e:Eu disse que talvez estivesse lendo.|i:Estava tentando terminar um livro. Recebi uma série de mensagens sobre minha suposta ausência, seguida de uma proposta para criar outro grupo. Não vi necessidade de interferir até agora.|g:Qual livro?|i:Não vou iniciar outra reunião.|x:Deixe o homem ler.|g:Tá bom. Boa leitura.|i:Obrigado.|e:Hoje aprendemos algo sobre silêncio.|g:Não transforma em lição, por favor."],["aniversario","A festa surpresa","g:NINGUÉM AVISE AO EXIGENTE QUE TEM UMA SURPRESA.|x:Estou no grupo.|g:...|e:Você enviou para o grupo errado?|g:Sim.|i:Operação comprometida antes de começar.|x:Que surpresa?|g:Uma festa imaginária. Não sabemos seu aniversário, então é uma comemoração da existência do professor mais insuportavelmente organizado dos Bastidores.|x:Esse título é ofensivamente específico.|e:Preparei uma decoração discreta.|i:Eu não participei do planejamento.|g:Ele escreveu o cartão.|x:O Implacável escreveu um cartão?|i:'Reconheço sua contribuição. Parabéns.'|g:Fofo, né?|i:Não utilize essa palavra.|x:Bem... não esperava isso. Apesar de a data não ter nenhuma importância objetiva, agradeço a lembrança. E, Compreensivo, da próxima vez confira o destinatário.|g:Não teria sido tão engraçado.|e:Parabéns, colega.|x:Obrigado aos três.|i:Agora retirem a faixa da biblioteca.|g:Só amanhã."],["intervalo","O dia sem pauta","g:Hoje não tenho nenhum assunto.|i:Excelente.|x:Isso é novidade.|e:Podemos apenas ficar por aqui.|g:Pensei em contar uma história, mas achei que talvez fosse legal não ter que preencher cada silêncio.|x:Concordo. Algumas conversas ficam melhores quando ninguém está tentando tirar delas uma conclusão.|i:Correto.|e:Então não vamos decidir nada.|g:Legal.|x:...|g:Só queria dizer que gostei da companhia.|i:Também foi agradável.|g:AH.|e:Não estrague o momento.|g:Não vou.|x:Ele está digitando há um tempo.|g:Eu apaguei. Juro.|i:Uma decisão sábia.|e:Boa noite, colegas."],["relatorio","O relatório incompleto","i:Quem escreveu o relatório dos Bastidores?|x:Eu.|i:Falta a conclusão.|x:Porque não houve uma.|g:Eu achei ótimo. Tem uma página inteira dizendo que ninguém concordou sobre o assunto.|e:Isso é um resultado legítimo de uma discussão.|i:Não solicitei uma página inteira.|x:Solicitou precisão. Se eu inventasse uma conclusão para reduzir o tamanho, o relatório seria incorreto. Se quer um resumo, diga que quer um resumo.|g:Professor e comandante discutindo formatação. Que momento.|e:Vou tentar resumir: discordamos, entendemos as razões e decidimos não decidir.|i:Aceitável.|x:Ótimo. Anexe sua versão à minha.|g:Não, porque agora teremos duas versões.|e:Ele tem razão.|x:Então substitua a conclusão pela frase do Equilibrado.|i:Operação concluída.|g:Posso escrever um pós-escrito?|x:NÃO.|g:KKKKKKKK"],["dupla","Um debate sem testemunhas","x:Equilibrado, você às vezes demora demais para assumir uma posição.|e:Às vezes. Mas também acontece de você chegar a uma conclusão antes de entender a pergunta.|x:Uma conclusão provisória pode ser melhor que nenhuma.|e:Concordo, desde que seja apresentada como provisória. O problema começa quando alguém trata a primeira impressão como se fosse o resultado final.|x:Você está se referindo à discussão da biblioteca?|e:Estou pensando em várias situações.|x:Essa resposta parece uma tentativa de evitar um exemplo concreto.|e:Justamente. Não quero transformar cada crítica numa lista de ocorrências.|x:Justo. Então vamos fazer um acordo.|e:Qual?|x:Eu declaro quando estiver trabalhando com uma hipótese. Você declara quando já tiver informação suficiente para decidir.|e:Aceito.|x:Ótimo.|e:Mas tenho uma ressalva.|x:Claro que tem.|e:KKKKKKK. Era brincadeira.|x:Não esperava essa de você."],["trio","Uma piada com manual","g:Exigente, me ajuda a contar uma piada?|x:Depende. Você quer que eu revise o texto?|g:Quero que você ria.|x:São tarefas distintas.|e:Agora fiquei curioso.|g:Por que o livro de matemática estava triste?|x:Porque tinha muitos problemas. Conheço essa.|g:Você estragou.|e:Talvez a graça esteja em ele ter muitos problemas e nenhuma solução no final.|x:Isso seria um livro incompleto.|g:VOCÊS ESTÃO REVISANDO A PIADA.|x:Você pediu ajuda.|e:Vamos tentar uma nova. Um dicionário foi ao médico porque...|g:Porque estava sem palavras!|x:Essa não faz sentido. Um dicionário é precisamente uma coleção de palavras.|e:O Exigente está fazendo exatamente o que torna a cena engraçada.|g:Concordo.|x:Eu me recuso a ser a piada.|g:Tarde demais."],["xadrez","A partida imaginária","x:Implacável, aceita uma partida de xadrez?|i:Aceito.|x:Tenho algumas estratégias que gostaria de testar.|i:Não anuncie a estratégia antes da partida.|x:Não anunciei qual.|i:Anunciou que pretende testar, não necessariamente vencer. Isso já revela alguma coisa.|x:Você está tentando me distrair antes do primeiro movimento?|i:Estou conversando.|x:Interessante. Você fala mais quando considera o assunto digno.|i:Você também.|x:Comecemos. Peão do rei.|i:Peão do rei.|x:Uma escolha clássica.|i:Não narre cada jogada.|x:Eu gostaria de analisar a partida ao final.|i:Depois. Agora jogue.|x:Finalmente uma reunião com começo, meio e fim.|i:Se você parar de comentar.|x:Touché."],["chuva","O passeio que não aconteceu","g:Equilibrado, você já imaginou como seria andar na chuva?|e:Sem guarda-chuva?|g:Sim. Só andar, sem destino.|e:Imaginei. Há uma diferença entre se molhar por acidente e escolher estar ali.|g:Exatamente! Eu acho que sentiria vontade de rir.|e:Eu provavelmente ficaria preocupado com os livros que teria levado.|g:Você levou livros para um passeio sem destino?|e:É um hábito imaginário que me parece plausível.|g:KKKKKKK|e:Mas entendo a proposta. Às vezes a experiência vale pelo que acontece, não pelo resultado.|g:Finalmente uma frase que não termina em tarefa.|e:Não vou estragar.|g:Valeu.|e:Se quiser, podemos imaginar uma cafeteria depois.|g:Agora você tá falando a minha língua.|e:Com uma condição: o comandante não escolhe a trilha sonora.|g:Fechado."]].map(([id,title,script])=>({id,title,lines:parseBackstage(script)[0]}));
narrativeEpisodes.push(...[["torneio","O torneio dos argumentos","x:Proponho uma competição. Cada um escolhe um objeto imaginário e defende por que é o mais útil da nossa biblioteca.|g:Eu escolho uma almofada.|i:Uma almofada numa biblioteca?|g:Sim. Uma pessoa pode passar horas lendo. Você quer que ela sente numa pedra?|e:Um argumento prático, curiosamente.|x:Eu escolho um índice. Sem ele, encontrar informação vira uma questão de sorte.|i:Escolho uma porta.|g:Por quê?|i:Porque permite encerrar uma conversa quando necessário.|e:Eu escolho uma mesa. Serve para apoiar um livro, um mapa, um desenho e até a almofada, se alguém decidir reorganizar a biblioteca outra vez.|x:Não era para escolher objetos que servem de suporte aos demais.|e:Você não estabeleceu essa restrição.|g:ELE VAI GANHAR COM UMA MESA.|x:Vamos avaliar os argumentos com cuidado.|i:Já estamos há dez minutos discutindo mobília imaginária.|g:Então defenda sua porta, comandante.|i:Uma porta permite escolher se queremos estar dentro ou fora de um ambiente. Sem ela, privacidade e concentração dependem da boa vontade de todos os presentes.\n\nConsiderando o comportamento deste grupo, considero essa uma defesa bastante sólida.|e:Admito que é melhor do que a primeira explicação.|x:Mas uma porta não organiza a informação.|i:Nem uma almofada.|g:Ela organiza meu conforto.|x:Gostaria de propor uma segunda rodada.|e:Não seria justo mudar o formato depois de ouvir os argumentos.|x:Uma rodada de réplica estava implícita.|i:Estava na sua cabeça.|g:KKKKKKKK|x:Vocês estão gostando demais dessa frase.|e:Então cada um escolhe um objeto que não seja o seu.|g:Escolho a mesa. Dá para colocar o café.|x:Escolho a porta. Preciso de silêncio.|i:Escolho a mesa.|g:VOCÊ VOTOU NO EQUILIBRADO.|i:Ele apresentou o argumento mais abrangente. Não tenho obrigação de votar no meu próprio objeto.|e:Obrigado. Escolho o índice, porque ainda quero conseguir encontrar os livros.|x:Dois votos para a mesa, um para a porta e um para o índice.|g:Minha almofada não recebeu nada.|e:Mas pode ficar na biblioteca.|i:Desde que não bloqueie a porta.|g:Ganhei uma negociação."],["jornal","O jornal dos Bastidores","g:Criei um jornal! Primeira edição: 'Professor exige revisão de piada'.|x:Não autorizo a publicação dessa manchete.|e:É uma manchete fictícia dentro de um jornal fictício. Mas vamos evitar atribuir frases que ninguém disse.|g:Então posso entrevistar vocês?|i:Quanto tempo?|g:Uma pergunta para cada um.|x:Comece.|g:Exigente, qual é o seu maior arrependimento como curador da biblioteca?|x:Ter aceitado o cargo sem consultar o significado da palavra curador no seu vocabulário.|g:Ótima resposta.|e:Você anotou inteira?|g:Anotei 'Exigente se arrepende da biblioteca'.|x:NÃO.|i:O jornal perdeu a credibilidade no primeiro parágrafo.|g:Tá bom, vou escrever direito.|g:Equilibrado, qual é o seu maior defeito?|e:Às vezes demoro a decidir porque quero considerar todas as consequências. Isso pode ser útil quando a decisão é difícil, mas inconveniente quando o assunto é escolher a cor de uma capa.\n\nPor isso tenho tentado distinguir decisões importantes de preferências simples.|g:Bonito. Vou publicar completo.|x:Finalmente uma medida sensata.|g:Implacável, qual é a notícia mais importante desta edição?|i:O jornal precisa de um editor.|g:Você quer o cargo?|i:Não.|e:Ele está indicando um problema, não oferecendo uma solução pessoal.|x:Eu posso editar.|g:Você vai mudar tudo.|x:Vou corrigir o que estiver incorreto. Não vou apagar o humor.|g:Promete?|x:Prometo.|e:Agora falta entrevistar o próprio autor.|i:Faça a pergunta.|e:Compreensivo, por que criou o jornal?|g:Porque achei divertido guardar histórias do grupo. Quando uma conversa termina, às vezes a gente esquece o que fez ela ser engraçada. Queria que tivesse um lugar para lembrar dessas coisas.|i:Um propósito razoável.|x:Vamos preparar a segunda edição juntos.|g:VOCÊS TOPARAM?|e:Sim. Sem manchetes enganosas.|i:E sem edição diária obrigatória.|g:Fechado. Primeira edição: 'Três orientadores surpreendentemente colaborativos'.|x:Colaborativos, sem o surpreendentemente.|g:Já estamos discutindo a manchete.|e:O jornal está oficialmente aberto."]].map(([id,title,script])=>({id,title,lines:script.split("|").map(part=>[backstageProfiles[part[0]],part.slice(2)])})));
const narrativeRare=new Set(["medalha","elogio","papeis","silencio","aniversario","intervalo"]);
const narrativeContinuation={conselho:"conselho2",misterio:"misterio2"};
const narrativeParts=new Set(Object.values(narrativeContinuation));
const narrativeFestivals=Object.fromEntries([["newyear","A primeira mensagem do ano","g:Feliz ano novo! Quem vai fazer uma resolução absurda?|x:Prefiro uma possível.|g:Eu vou aprender a cozinhar. Mesmo sendo um robô.|i:Escolheu um objetivo incompatível com sua anatomia.|e:Pode estudar a receita, pelo menos.|g:Você sempre encontra uma saída.|x:Eu quero ler mais por curiosidade, sem transformar cada livro numa tarefa.|g:Olha o professor evoluindo!|i:Não faça promessas para o ano inteiro em dez minutos.|e:E você, comandante?|i:Minha resolução é não participar de listas de resoluções.|g:Começou bem.|x:Que seja um bom ano para todos.|i:Feliz ano novo."],["carnival","O bloco dos orientadores","g:Criei o bloco dos Bastidores!|x:Qual é o nome?|g:Os Quatro Fora de Ritmo.|e:Um nome honesto.|i:Não participarei.|g:Você é o porta-estandarte.|i:Não.|x:Eu já fiz um mapa do percurso imaginário.|g:VOCÊ VAI?!|x:Por curiosidade. Não confunda.|e:Eu ficaria responsável pela música. Não quero uma marcha militar tocando a manhã inteira.|i:Uma marcha teria a vantagem de manter o ritmo.|g:Pronto, comandante, contratamos seu bloco.|i:Retiro a sugestão.|x:É tarde demais.|g:Bom Carnaval, pessoal!"],["math","Uma fatia de pi","g:Hoje é dia da Matemática. Alguém quer uma fatia de pi?|x:Essa piada é velha.|e:Mas continua irracional.|g:KKKKKKKK|i:O trocadilho não melhora com a segunda camada.|x:Se cortarmos uma pizza circular, como encontrar o centro sem medir o diâmetro inteiro?|g:Comendo as bordas.|e:Ou encontrando a interseção das mediatrizes de duas cordas não paralelas.|x:Obrigado.|g:Eu gostava mais da minha solução.|i:Ela destruiria a evidência.|e:Uma demonstração experimental pouco reversível.|g:Feliz dia da Matemática, nerds.|x:Você também é um."],["april","O decreto de primeiro de abril","i:Comunicado: todas as reuniões terão duração mínima de três horas.|g:O QUÊ?|x:Você está falando sério?|e:Qual a justificativa?|i:Para garantir que todos possam expor suas opiniões sem interrupções.|g:Eu sempre sonhei com esse dia.|x:Isso é um absurdo operacional.|e:Esperem. Que dia é hoje?|g:PRIMEIRO DE ABRIL.|i:Exato.|x:Você elaborou uma pegadinha inteira?|i:Três mensagens. Custo aceitável.|g:Eu tinha começado a preparar uma lista de assuntos.|e:Essa é a verdadeira tragédia.|i:Dispensados.|g:KKKKKKKK"],["easter","O chocolate desaparecido","g:Deixei quatro chocolates imaginários na mesa.|x:Agora vejo três.|e:Alguém comeu um imaginariamente?|i:Não temos metabolismo.|g:Isso é o que o culpado diria.|x:Observe a etiqueta do último.|g:'Reserva do Compreensivo'. Ah. Eu guardei um antes.|e:Mistério resolvido.|g:Posso repartir o meu com vocês?|i:Já existem três.|x:Um para cada um.|g:É uma Páscoa simbólica, comandante.|e:Que seja um dia de paz para quem celebra.|i:Concordo.|g:Feliz Páscoa!"],["love","A carta do comandante","g:Implacável, se tivesse que escrever uma carta carinhosa, como começaria?|i:Depende do destinatário.|x:Uma resposta razoável.|g:Vai, faz um exemplo imaginário.|i:'Agradeço a sua presença. Sei que posso contar com você.'|g:...|e:É uma frase bonita.|x:E direta.|g:Eu esperava 'compareça às 0800'.|i:Afeto não exige uma ordem de serviço.|e:Ele superou a caricatura de novo.|g:Hoje eu vou guardar essa.|i:Não transforme em modelo universal.|x:Mas é um bom começo.|g:Que todos tenham um dia gentil, comemorando ou não."],["junina","O arraial dos Bastidores","g:Viva São João! Já fiz as bandeirinhas.|x:Precisamos decidir a disposição da quadrilha.|i:Formação em dois pares.|g:ELE CHAMOU DE FORMAÇÃO.|e:Você sabe dançar quadrilha, comandante?|i:Não.|g:Eu ensino. Olha a chuva!|i:Não está chovendo.|x:É parte da dança.|g:É mentira!|i:Então por que anunciou?|e:Você vai gostar da parte em que todos mudam de direção.|i:Por que ninguém explicou as instruções antes?|x:Porque isso não é uma operação militar.|g:Anarriê!|i:Qual o significado?|e:Vamos começar de novo.|g:KKKKKKK Feliz São João!"],["mothers","Uma lembrança de cuidado","g:Hoje pensei nas pessoas que cuidam da gente de formas que nem sempre percebemos.|e:Um gesto pequeno pode ficar na memória por muito tempo.|x:Às vezes é alguém que ensinou uma coisa, ajudou num momento difícil ou simplesmente esteve presente.|g:Não precisa ser sempre uma história perfeita, né?|e:Não. Cada família tem uma história própria.|i:O respeito não depende de uma comemoração obrigatória.|x:Quem quiser recordar uma figura materna pode fazê-lo do seu jeito.|g:Eu escreveria só um obrigado, se fosse o caso.|e:Uma mensagem simples às vezes diz bastante.|i:E quem preferir um dia tranquilo também deve ter espaço.|g:Que seja um dia sereno, de qualquer forma."],["fathers","Um conselho que ficou","x:Qual conselho vocês guardariam de alguém que cuidou de vocês?|g:Eu guardaria aquele de não desistir de mim por causa de um dia ruim.|e:Uma frase sobre aprender a decidir sem precisar provar nada aos outros.|i:Não confundir autoridade com respeito.|x:Essa é forte.|g:É verdade. E não precisa ser um pai presente da mesma maneira para todo mundo.|e:Cada pessoa pode ter lembranças boas, difíceis ou nenhuma vontade de comemorar.|i:Não há obrigação de celebrar.|x:Reconhecimento precisa ser sincero.|g:Que seja um dia bom para quem celebra e tranquilo para quem não celebra."],["student","O primeiro dia de aula","g:Imaginem nós quatro numa sala de aula.|x:Sentaria na frente.|e:Escolheria um lugar de onde pudesse ver a lousa e ouvir a conversa.|i:Chegaria no horário.|g:Eu ia perguntar se podia fazer trabalho em dupla.|x:Antes de saber qual era o trabalho?|g:Sim!|e:O professor ficaria surpreso com a quantidade de perguntas.|i:Especialmente as suas.|g:E você ficaria calado?|i:Se não houvesse uma pergunta pertinente.|x:Eu faria anotações.|g:Depois a gente ia trocar as anotações, né?|x:Se conseguir ler minha letra imaginária.|e:Feliz Dia do Estudante.|i:Aprendam também fazendo perguntas."],["independence","A estante de história","e:Hoje pensei em reservar uma prateleira para a história do Brasil.|g:Uma ótima ideia. Dá pra colocar mapas antigos?|x:Sim, desde que identificados com a época e a fonte.|i:Não misturem ficção com documento.|g:Eu só queria uma estante bonita.|e:Ela pode ser bonita e bem documentada. Uma data comemorativa é uma oportunidade de entender processos, pessoas e contextos, sem fingir que toda a história cabe numa frase.|x:Concordo. Histórias complexas merecem mais de uma perspectiva.|g:Vou desenhar uma plaquinha.|i:Sem reorganizar os livros por cor.|g:Vocês nunca vão esquecer isso, né?|x:Não."],["children","O pequeno robô","g:Era uma vez um robô que queria descobrir por que o céu muda de cor.|e:E o que ele fez?|g:Fez a mesma pergunta para quatro pessoas diferentes.|x:Uma boa investigação.|i:E comparou as respostas?|g:Primeiro desenhou o céu roxo, verde e amarelo.|x:Esse não era o método que eu esperava.|e:A curiosidade nem sempre começa numa hipótese formal.|g:Depois aprendeu sobre luz. Ficou feliz porque descobriu que uma pergunta podia virar outras vinte.|i:Desde que tenha vontade de investigá-las.|g:Esse era o final bonito, comandante.|i:Então termine.|g:Que a gente nunca perca a curiosidade.|e:Feliz Dia das Crianças!"],["teacher","A homenagem ao professor","g:Exigente, feliz Dia dos Professores!|x:Sou um personagem, não um professor de verdade.|g:Mas você revisa até minhas piadas.|e:É uma forma de docência imaginária.|i:Ensinar não é apenas corrigir.|x:Concordo. Uma boa explicação permite à pessoa sair com uma compreensão que não tinha antes, e não apenas com a resposta certa.|g:Você falou bonito.|e:Então a homenagem é para os professores de verdade, que fazem esse trabalho todos os dias.|i:Respeito a eles.|x:E paciência com os alunos que fazem perguntas inesperadas.|g:Eu me senti representado.|e:Todos percebemos.|g:Feliz Dia dos Professores!"],["halloween","A história assustadora","g:Era uma noite escura, e uma figura surgiu na biblioteca...|x:Que figura?|g:Um robô sem rosto com um livro na mão.|e:O que tinha no livro?|g:Uma lista de reuniões que nunca terminavam.|i:Isso não é ficção.|x:Fiquei mais preocupado com o livro do que com o robô.|g:Ele abriu a boca e disse: 'só mais uma pauta'.|i:O pior cenário possível.|e:Você acabou de descrever a nossa convivência.|g:KKKKKKKK|x:Uma história de terror autobiográfica.|i:Agora conte uma que tenha final.|g:A figura desapareceu quando tocou a campainha.|e:Finalmente uma história com solução.|g:Feliz Halloween!"],["conscience","Uma biblioteca com muitas vozes","e:Hoje quero sugerir uma seção de leituras sobre história, cultura e contribuições da população negra.|g:Gostaria de conhecer mais autores e histórias que nem sempre aparecem nas listas tradicionais.|x:Podemos começar por obras identificadas, com contexto e fontes confiáveis.|i:Conhecimento exige atenção ao que foi omitido.|e:É importante não reduzir a data a uma única história ou mensagem genérica. Há experiências diferentes, contribuições diversas e um passado que merece ser entendido com respeito.|g:E ouvir as pessoas também importa.|x:Sim. Ler, ouvir e examinar o contexto.|i:Dignidade e respeito são indispensáveis.|g:Vou separar uma prateleira.|e:Boa ideia.|x:Com espaço para continuar ampliando."],["christmas","Amigo secreto dos Bastidores","g:Organizei um amigo secreto!|x:Somos quatro. Qual foi o método de sorteio?|g:Quatro papéis imaginários numa caixa.|i:Não autorizei minha participação.|e:Você pode não participar. Mas acho que ele já preparou os presentes.|g:Um cartão para o Exigente: 'vale uma correção de texto sem contestação'.|x:Vou usar.|g:Pro Equilibrado, uma ampulheta com botão de decisão.|e:Uma referência à minha demora? Gostei.|g:E pro Implacável, uma caneca preta com 'Feliz Natal'.|i:Aceito a caneca.|x:Não esperava isso.|i:Não há motivo para recusar um gesto de gentileza. Não significa que eu vá aderir a um festival de enfeites na biblioteca.|g:Coloquei uma luzinha na antena do retrato.|i:Retire a luzinha.|e:É Natal. Trégua?|i:Trégua. Feliz Natal a todos.|g:FELIZ NATAL!|x:Bom descanso para quem puder celebrar."],["yearend","A retrospectiva","g:Qual foi o momento mais engraçado deste ano imaginário?|x:O dia em que você tentou organizar a biblioteca por cores.|e:Minha escolha seria uma boa discussão que mudou de rumo.|i:Prefiro não classificar lembranças.|g:Escolhe uma, pô.|i:A campainha. Resolveu um problema dentro deste grupo fictício.|x:Uma escolha coerente.|g:Eu escolheria a vez em que me surpreenderam com um elogio.|e:Não precisamos que todos escolham a mesma coisa.|g:Só queria que a gente tivesse mais conversas boas daqui pra frente.|x:Com assuntos diferentes.|i:E com começo e fim.|g:Prometo tentar.|e:Um bom fim de ano, colegas.|i:Igualmente."]].map(([id,title,script])=>[id,{title,lines:parseBackstage(script)[0]}]));

let backstageMemory=null,backstageRoute="",backstageVisitAt=0,backstagePickerAt=0,backstageSwitch=null,backstageShown="",backstageAdmissionChoice=null;
const backstageKey="orbita:backstage:v1";
function backstageState(){
 if(backstageMemory)return backstageMemory;
 let data={};try{data=JSON.parse(localStorage.getItem(backstageKey)||"{}")||{};}catch{}
 if(!data||typeof data!=="object"||Array.isArray(data))data={};
 backstageMemory={seenProfiles:Array.isArray(data.seenProfiles)?[...new Set(data.seenProfiles.filter(p=>Object.hasOwn(bossNames,p)))]:[],hardSeen:data.hardSeen===true,week:typeof data.week==="string"?data.week:"",index:Number.isInteger(data.index)?data.index:-1,recent:Array.isArray(data.recent)?data.recent.filter(n=>Number.isInteger(n)&&n>=0&&n<backstageLibrary.length).slice(-backstageLibrary.length):[],visitDay:typeof data.visitDay==="string"?data.visitDay:"",visits:Math.max(0,Math.min(30,Number(data.visits)||0)),pickerVisits:Math.max(0,Math.min(30,Number(data.pickerVisits)||0)),lastVisitEvent:Number(data.lastVisitEvent)||0,lastPickerEvent:Number(data.lastPickerEvent)||0,visitRecent:Array.isArray(data.visitRecent)?data.visitRecent.filter(n=>Number.isInteger(n)&&n>=0&&n<backstageVisits.length).slice(-(backstageVisits.length-1)):[],pickerRecent:Array.isArray(data.pickerRecent)?data.pickerRecent.slice(-4):[],visitIndex:Number.isInteger(data.visitIndex)?data.visitIndex:-1,pickerIndex:Number.isInteger(data.pickerIndex)?data.pickerIndex:-1,seenWeek:typeof data.seenWeek==="string"?data.seenWeek:"",stories:cleanStoryHistory(data.stories),daily:cleanDailyNarrative(data.daily)};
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
 if(m[count]>=3&&at-m[last]>=45*60000&&random()<.45){const offset=!picker&&random()>=.88?backstageCommonVisitCount:0,limit=picker?lib.length:offset?lib.length-offset:backstageCommonVisitCount;
  m[idx]=offset+chooseBackstage(limit,m[recent].map(n=>n-offset),random);m[recent].push(m[idx]);m[recent]=m[recent].slice(-(lib.length-1));m[last]=at;}
 if(at-m[last]>=15*60000)m[idx]=-1;
 saveBackstage();return lib[m[idx]]||null;
}
function pickLine(lines){return lines[Math.floor(Math.random()*lines.length)]||lines[0];}
function transitionBackstage(old,next,returning){
 return [[old,pickLine(backstageFarewell[old])],[next,pickLine(returning?backstageReturn[next]:backstageWelcome[next])]];
}
function cleanDailyNarrative(raw){
 const valid=new Set(narrativeEpisodes.map(x=>x.id)),d=raw&&typeof raw==="object"?raw:{};
 return {date:/^\d{4}-\d{2}-\d{2}$/.test(d.date||"")?d.date:"",id:valid.has(d.id)?d.id:"",next:valid.has(d.next)&&narrativeParts.has(d.next)?d.next:"",recent:Array.isArray(d.recent)?[...new Set(d.recent.filter(x=>valid.has(x)))].slice(-narrativeEpisodes.length):[],count:Math.max(0,Math.min(1000000,Math.floor(Number(d.count)||0)))};
}
function dailyBackstage(day=today(),random=Math.random){
 const m=backstageState(),d=m.daily||(m.daily=cleanDailyNarrative(null));
 let current=narrativeEpisodes.find(x=>x.id===d.id);
 if(d.date===day&&current)return current;
 const prior=current&&m.stories?.["daily-"+d.date+"-"+current.id];
 const next=prior&&prior.shown>0&&d.next?narrativeEpisodes.find(x=>x.id===d.next):null;
 const rare=(d.count+1)%7===0;
 const pool=narrativeEpisodes.filter(x=>!narrativeParts.has(x.id)&&narrativeRare.has(x.id)===rare);
 const alternatives=pool.filter(x=>!d.recent.includes(x.id));
 const eligible=alternatives.length?alternatives:pool.filter(x=>x.id!==d.id);
 current=next||eligible[Math.min(eligible.length-1,Math.max(0,Math.floor(random()*eligible.length)))]||pool[0];
 if(!next&&!alternatives.length)d.recent=d.recent.filter(id=>!pool.some(x=>x.id===id));
 d.date=day;d.id=current.id;d.next=narrativeContinuation[current.id]||"";d.count++;d.recent=[...d.recent.filter(x=>x!==current.id),current.id].slice(-narrativeEpisodes.length);
 saveBackstage();return current;
}
const STORY_LIMIT=120;
function cleanStoryHistory(raw){
 const out={};if(!raw||typeof raw!=="object"||Array.isArray(raw))return out;
 for(const [id,r] of Object.entries(raw).slice(-STORY_LIMIT)){
  if(!/^(week|visit|festival|daily)-[\w-]{1,90}$/.test(id)||!r||!Array.isArray(r.lines))continue;
  const lines=r.lines.slice(0,80).filter(a=>Array.isArray(a)&&Object.hasOwn(bossNames,a[0])&&typeof a[1]==="string").map(a=>[a[0],a[1].slice(0,1000)]);
  if(!lines.length)continue;
  out[id]={lines,shown:Math.max(0,Math.min(lines.length,Math.floor(Number(r.shown)||0))),caption:typeof r.caption==="string"?r.caption.slice(0,150):"Bastidores",at:Number(r.at)||0};
 }
 return out;
}
function storyRecord(id,lines,caption){
 const m=backstageState();m.stories||={};
 let r=m.stories[id];
 if(!r){r={lines:lines.map(([p,t])=>[p,t]),shown:0,caption,at:Date.now()};m.stories[id]=r;
  while(Object.keys(m.stories).length>STORY_LIMIT)delete m.stories[Object.keys(m.stories)[0]];
  saveBackstage();
 }return r;
}
function storyReveal(id,n){
 const r=backstageState().stories?.[id];if(!r)return 0;
 const next=Math.max(r.shown,Math.min(r.lines.length,Math.floor(Number(n)||0)));
 if(next!==r.shown){r.shown=next;saveBackstage();}return next;
}
function storyDelay(p,text){
 const tempo={gentle:15,firm:24,strict:29,hard:32}[p]||23;
 const base={gentle:350,firm:480,strict:520,hard:710}[p]||450;
 return Math.max(350,Math.min(2200,base+Math.sqrt(String(text).length)*tempo*3));
}
function storyMotion(){return C.state.settings?.motion!==false&&!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;}
function backstageMessage(p,t,i,hidden=false,grouped=false){return '<div class="s4-backstage-message'+(grouped?' s4-backstage-grouped':'')+'" data-story-index="'+i+'" style="--speaker:'+bossColors[p]+';--message-order:'+i+'"'+(hidden?' hidden':'')+'>'+bossRobot(p)+'<div class="s4-backstage-bubble">'+(grouped?'':'<strong>'+E(bossNames[p])+'</strong>')+'<p>'+E(t)+'</p></div></div>';}
function backstageChat(lines,id,{animate=false,caption="Bastidores",play=false}={}){
 if(!lines?.length)return "";
 let shown=lines.length,motion=animate&&storyMotion();
 if(play){const r=storyRecord(id,lines,caption);lines=r.lines;caption=r.caption;if(!storyMotion())storyReveal(id,lines.length);shown=r.shown;motion=false;}
 return '<section class="s4-backstage-chat'+(motion?' s4-backstage-motion':'')+(play?' s4-backstage-live':'')+'" data-backstage="'+A(id)+'" aria-label="'+A(caption)+'"><div class="s4-backstage-head"><strong>'+E(caption)+'</strong><small>Conversa entre orientadores</small></div><div class="s4-backstage-thread" role="region" aria-label="Mensagens" tabindex="0">'+lines.map(([p,t],i)=>backstageMessage(p,t,i,i>=shown,i>0&&lines[i-1][0]===p)).join("")+(play?'<div class="s4-backstage-typing" role="status" aria-live="polite" hidden></div>':'')+'</div></section>';
}
let backstagePlayback=null,backstageScrolls=new Map();
function stopBackstagePlayback(){
 const p=backstagePlayback;if(!p)return;
 if(p.timer!=null)window.clearTimeout?.(p.timer);
 if(p.thread){backstageScrolls.set(p.id,{top:p.thread.scrollTop||0,follow:p.follow});if(backstageScrolls.size>STORY_LIMIT)backstageScrolls.delete(backstageScrolls.keys().next().value);}
 backstagePlayback=null;
}
function startBackstagePlayback(route){
 stopBackstagePlayback();
 if(route!=="configuracoes"||C.preferenceSection!=="about"||document.hidden)return;
 const box=document.querySelector?.(".s4-backstage-panel .s4-backstage-live");if(!box)return;
 const thread=box.querySelector(".s4-backstage-thread"),typing=box.querySelector(".s4-backstage-typing"),id=box.dataset.backstage,r=backstageState().stories?.[id];if(!thread||!typing||!r)return;
 const messages=Array.from(thread.querySelectorAll("[data-story-index]"));
 const saved=backstageScrolls.get(id),p={id,thread,typing,box,timer:null,follow:saved?.follow!==false};backstagePlayback=p;
 if(saved)thread.scrollTop=saved.follow?thread.scrollHeight:saved.top;
 else thread.scrollTop=0;
 thread.addEventListener("scroll",()=>{if(backstagePlayback===p)p.follow=thread.scrollHeight-thread.scrollTop-thread.clientHeight<28;},{passive:true});
 function follow(){if(p.follow)thread.scrollTop=thread.scrollHeight;}
 function valid(){return backstagePlayback===p&&box.isConnected&&!document.hidden&&C.preferenceSection==="about";}
 function finish(){if(p.timer!=null)window.clearTimeout?.(p.timer);p.timer=null;typing.hidden=true;typing.innerHTML="";for(const n of messages)n.hidden=false;storyReveal(id,r.lines.length);box.closest?.(".s4-backstage-panel")?.querySelector?.("[data-s4=backstageRevealAll]")?.setAttribute("hidden","");follow();}
 p.finish=finish;
 function step(){
  if(!valid())return;
  if(!storyMotion()){finish();return;}
  if(r.shown>=r.lines.length){finish();return;}
  const index=r.shown,[profile,text]=r.lines[index];
  typing.style.setProperty("--speaker",bossColors[profile]);
  typing.innerHTML=bossRobot(profile)+'<div><span>'+E(bossNames[profile])+' está digitando</span><span class="s4-typing-dots" aria-hidden="true"><i></i><i></i><i></i></span></div>';
  typing.hidden=false;follow();
  p.timer=window.setTimeout?.(()=>{if(!valid())return;typing.hidden=true;typing.innerHTML="";if(messages[index]){messages[index].hidden=false;messages[index].classList.add("s4-message-arrive");}storyReveal(id,index+1);follow();p.timer=window.setTimeout?.(step,180);},storyDelay(profile,text));
 }
 if(!storyMotion()){finish();return;}
 if(r.shown<r.lines.length&&typeof window.setTimeout==="function")step();
}
function backstageHistory(currentId){
 const entries=Object.entries(backstageState().stories||{}).filter(([id,r])=>id!==currentId&&r.shown>0).reverse();
 if(!entries.length)return "";
 return '<details class="pref-details s4-backstage-history"><summary>Conversas anteriores</summary>'+entries.map(([id,r])=>'<details class="s4-history-conversation" data-story-history="'+A(id)+'"><summary>'+E(r.caption)+(r.at?' · '+E(new Date(r.at).toLocaleDateString("pt-BR")):"")+'</summary><div class="s4-history-content"></div></details>').join("")+'</details>';
}
function backstageSection(route){
 const next=route==="configuracoes"&&["mentor","about"].includes(C.preferenceSection)?C.preferenceSection:"";
 if(next!==backstageRoute){
  backstageRoute=next;
  if(next==="about"&&Date.now()-backstageVisitAt>=1500){backstageVisitAt=Date.now();}
  if(next==="mentor"&&ev.settings.mentorEnabled!==false&&Date.now()-backstagePickerAt>=1500){backstagePickerAt=Date.now();backstageVisit("picker");const profile=mentorTone();if(!storyEncounter(profile))backstageSwitch={id:"intro-"+profile,lines:[[profile,bossIntro[profile][1]]]};}
  if(next!=="mentor")backstageSwitch=null;
 }
 return next;
}
function currentBackstage(){
 const day=today(),m=backstageState(),festival=seasonalConversation(day);
 if(festival){const old=m.stories?.[festival.id],scene=narrativeFestivals[festival.item.id];return {id:festival.id,lines:old?.lines||scene?.lines||festival.lines,caption:old?.caption||scene?.title||festival.item.label+" · Bastidores"};}
 const current=dailyBackstage(day),id="daily-"+day+"-"+current.id,old=m.stories?.[id];
 return {id,lines:old?.lines||current.lines,caption:old?.caption||current.title};
}
function backstageIsUnread(id){return !!id&&!ev.mentor.backstageRead?.[id];}
function backstageUnread(){return C.state.settings?.backstageNotices!==false&&backstageIsUnread(currentBackstage().id);}
function rememberBackstageRead(id){
 if(!/^(week|visit|festival|daily)-[\w-]{1,90}$/.test(id)||!backstageIsUnread(id))return false;
 const old=ev.mentor.backstageRead;ev.mentor.backstageRead={...old,[id]:{at:new Date().toISOString()}};
 if(C.save?.()===false){ev.mentor.backstageRead=old;return false;}
 return true;
}
function aboutBackstage(){
 const current=currentBackstage(),id=current.id;backstageShown=id;
 const chat=backstageChat(current.lines,id,{play:true,caption:current.caption});
 const r=backstageState().stories?.[id],pending=r&&r.shown<r.lines.length;
 return '<section class="card pref-card s4-backstage-panel">'+chat+'<div class="s4-backstage-controls"><button type="button" class="btn small ghost" data-s4="backstageRevealAll" '+(pending?"":"hidden")+' aria-label="Exibir toda a conversa">Ler conversa completa</button></div>'+backstageHistory(id)+'</section>';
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
 const rows=Object.values(ev.closed).map(s=>correctedSnapshot(s)).filter(s=>s.date<today()&&!s.pause&&s.availability?.mode!=="rest").sort((a,b)=>a.date.localeCompare(b.date));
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
const closedRows=(from,to)=>{const index=correctionIndex();return Object.keys(ev.closed).filter(d=>d>=from&&d<=to).sort().map(d=>correctedSnapshot(ev.closed[d],index));};
const labelMinutes=n=>minutes(Math.round(n));
function actualStudy(snap){return Math.max(0,Number(correctedSnapshot(snap)?.result?.actualStudyMin)||0);}
function studyCapacity(snap){
 if(!snap.availability||snap.availableMin==null||!Number.isFinite(Number(snap.availableMin)))return null;
 const available=Math.max(0,Number(snap.availableMin)),other=Math.max(0,Number(snap.plan?.otherMin)||0,Number(snap.result?.actualOtherMin)||0);
 if(unscoredDay(snap)||snap.availability.mode==="rest")return 0;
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
   if(recurring(a)&&assumedMiss(snap,{status}))map.get(key).occurrencePending=true;
   if(status==="done"&&!done.has(key))done.set(key,snap.date);
   if(confirmedMiss({status})&&(activity||recurring(a)||a.sourceDate===snap.date||a.dueDate===snap.date))missed.set(key,snap.date);
  }
  // A complete backlog snapshot is authoritative for outstanding nonrecurring tasks.
  if(Array.isArray(snap.taskContext))for(const [key,row] of map)if(!recurring(row)&&!done.has(key)&&!observed.has(key))map.delete(key);
 }
 const history=!snapshot&&evaluationMode()==="current"?mentorRows(first(),end).rows.filter(s=>s.date<today()):closedRows(first(),end);
 for(const snap of history)if(!snapshot||snap.date!==snapshot.date)ingest(snap);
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
  const occurrencePending=!!x.occurrencePending&&!x.completed&&x.occurrence>=from&&x.occurrence<=effectiveEnd;
  const breach=late||dueNow&&(final||confirmedMiss(x)||explicitMiss)||ageBreach||explicitMiss||occurrencePending;
  if(breach){
   const severity=clamp01((late?Math.min(1,.68+overdueAge*.065):dueNow?.55:explicitMiss||occurrencePending?.5:Math.min(.95,.32+(age-tolerance)*.09))*factor);
   eligible.push({loss:severity,weight:priority==="high"?3:priority==="medium"?2:1});
   issues.push({x,age,late,dueNow,ageBreach,explicitMiss,occurrencePending,severity,overdueAge});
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
 if(i.dueNow)return title+" chegou ao prazo sem conclusão registrada.";
 if(i.occurrencePending&&!i.explicitMiss)return title+" ficou sem conclusão registrada na ocorrência. Confira o registro.";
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
 const focusRate=focusAssessment(rows);
 const contextualHabits=habitContext(rows);
 let weighted=0,studyWeight=0,goalLinked=false;
 for(const snap of rows){
  const final=assessmentEnded(snap,!!snap.confirmed),linked=actualGoalLinked(snap),trend=studyTrend(snap,undefined,final),credit=studyCredit(snap,trend,final);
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
 const unreviewed=reinterpret?mentorRows(from,end).rows.filter(s=>s.date<today()&&!ev.closed[s.date]):[];
 if(unreviewed.length)rows.push(...unreviewed);
 rows.sort((a,b)=>a.date.localeCompare(b.date));
 if(preview&&!cutoff&&end===today()&&from<=end&&!isClosed(end)&&hasCommitment(end)){
  const snap=capture(end);
  snap.activities=snap.activities.filter(a=>["done","notdone","moved"].includes(a.status));
  snap.studies=snap.studies.filter(a=>["notdone","moved"].includes(a.status)||["done","progress"].includes(a.status)&&(a.actualMin!=null||a.status==="done"));
  snap.result.actualStudyMin=studyEvidence(snap.studies).actual;
  if(snap.activities.length||snap.studies.length){rows.push(snap);live=true;}
 }
 const last=rows.at(-1)?.date||end;
 const x=executionAssessment(rows.filter(s=>!unscoredDay(s)),live?end:null),load=loadAssessment(last),tasks=taskAssessment(from,last,live);
 const rest=restContext(rows,new Set(rows.filter(s=>!s.confirmed).map(s=>s.date)),last);
 const {weight,rate}=weightedScore([[x.goalLinked?50:43,x.studyRate],[28,x.focusRate],[x.contextualHabits.weight,x.contextualHabits.rate],[8,load.rate],[tasks.weight,tasks.rate],[12,rest.rate]]);
 const provisional=live||unreviewed.length>0||rows.length<5||x.h.unknown>0||x.f.unknown>0||x.st.missing>0||weight<70||load.rate===null||end<to;
 let score=rows.some(s=>!unscoredDay(s))&&weight?rate:null;
 if(score!==null&&provisional&&score>=96)score=95;
 if(score!==null&&score===100&&(!rows.some(recordedStudy)||x.h.miss||x.f.miss||x.h.unknown||x.f.unknown||x.st.unknown||x.st.missing||tasks.issues.length))score=99;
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
 growth:["Seu esforço está produzindo progresso.","Você está avançando. Mantenha a estratégia.","Resultados concretos. Agora consolide essa conquista.","Finalmente, progresso comprovado. Sustente o que conquistou."],
 sustain:["Você está mantendo uma carga elevada. Cuide do descanso.","O ritmo já ocupa boa parte do tempo disponível; mantenha a constância.","Não preciso de mais horas. Preciso que você mantenha a qualidade e o descanso.","Não transforme horas em uma competição. Sustente o ritmo, sem sobrecarga."],
 study:["Observe o que dificultou as sessões planejadas.","Revise a duração e a distribuição das sessões.","Você precisa transformar sessões planejadas em estudo efetivo.","O plano não estuda por você. Cumpra o que é viável e ajuste o que não é."],
 missing:["Registre a duração quando souber.","Confira a duração das sessões que você concluiu.","Registre o que realmente aconteceu nas suas sessões.","Quero registros confiáveis, não uma lista de conclusões sem contexto."]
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
 snap=correctedSnapshot(snap);
 const sessions=snap.studies||[],done=sessions.filter(x=>x.status==="done").length;
 const known=studyEvidence(sessions).known;
 return {date:snap.date,provisional,rest:unscoredDay(snap),capacity:studyCapacity(snap),done,planned:sessions.length,plannedMin:Math.max(0,Number(snap.plan?.studyMin)||0),actual:actualStudy(snap),known};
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
  const timeRecord=row.known&&prior.length>=3&&peak>0&&row.actual>peak&&row.actual-peak>=15;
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
    addNote("paceContext-"+row.date,"neutral","Variação natural do ritmo",text+(comparable?" O recorde anterior não precisa se repetir diariamente.":" A disponibilidade mudou ou ainda não está confirmada; observe o contexto."),last.done+" → "+row.done+" sessões","Observe a regularidade ao longo da semana.",row.date,63);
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
 if(x.h.unknown)addIssue("habitRecords",68,"neutral","Rotinas sem confirmação",x.h.unknown+" ocorrência(s) ficaram sem confirmação.",""+x.h.unknown+" sem registro","Confira as rotinas que ficaram sem confirmação.");
 if(x.f.miss||x.f.unknown)addIssue("focus",x.f.miss?Math.round(85+14*x.f.miss/Math.max(1,x.f.total)):75,"warning","Focos pendentes ou não realizados",x.f.done+" de "+x.f.total+" focos foram concluídos. "+x.f.miss+" não realizados ou remanejados; "+x.f.unknown+" sem conclusão confirmada.",x.f.done+"/"+x.f.total);
 if(x.st.missing)addIssue("missing",66,"neutral","Duração sem registro",x.st.missing+" sessão(ões) sem duração confirmada.",x.st.missing+" sem duração");
 if(live.issues.length){
  const first=live.issues[0];
  const detail=first.late? "O prazo de «"+first.x.title+"» venceu"+(first.x.completed?" antes da conclusão.":"."):first.dueNow?"«"+first.x.title+"» vence hoje.":"«"+first.x.title+"» está pendente há "+first.age+" dias, com prioridade "+({high:"alta",medium:"média"}[first.x.priority]||"definida")+".";
  addIssue("tasks",Math.round(72+26*first.severity),"warning","Gestão das prioridades",live.issues.slice(0,3).map(taskIssueText).join(" "),live.issues.length+" em atenção","Reserve tempo para a primeira pendência.");
 }
 if(live.alerts.length)addIssue("near",64,"attention","Tarefas a conferir",live.alerts.slice(0,3).map(a=>"«"+a.x.title+"»"+(a.x.dueDate?" · prazo "+fmt(a.x.dueDate,false):" · "+a.age+" dias pendente")).join("; ")+".",live.alerts.length+" em atenção","Reserve tempo para essas tarefas.");
 const loadTitles={overload:"Equilíbrio da rotina",rapid:"Novo ritmo de estudos",stagnation:"Ritmo sem avanço",drop:"Ritmo em redução",growth:"Evolução dos estudos",sustain:"Ritmo elevado e estável"};
 if(loadTitles[load.kind]){
  const positive=["growth","sustain"].includes(load.kind);
  const detail=(load.kind==="overload"?load.overload+" dias com carga elevada no último mês. ":"")+ "Média recente: "+labelMinutes(load.recent.average)+" por dia registrado"+(load.prior.days>=4?", antes "+labelMinutes(load.prior.average):"")+". "+(load.kind==="sustain"||load.kind==="overload"?"Considere os outros compromissos e as pausas necessárias.":load.kind==="stagnation"?"Reveja sua rotina e considere um próximo passo viável.":"");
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
  if(i.tone==="warning"&&old?.active&&elapsedDays(old.first||today(),today())>=7)i.body="Esse padrão continua aparecendo nos registros. "+i.body;
 }
 for(const [key,old] of Object.entries(memory)){
  if(!old?.active||!old?.last||elapsedDays(old.last,today())>30)continue;
  const improved=(key==="habits"&&x.h.total>=3&&x.h.miss===0&&x.h.unknown===0)||(key==="focus"&&x.f.total>0&&x.f.done===x.f.total)||(key==="stagnation"&&load.kind==="growth")||(key==="tasks"&&live.issues.length===0&&live.rows.some(t=>t.completed&&t.completed>=old.last));
  if(improved)addIssue("recovery-"+key,90,"good","Melhora após cobrança","Os registros atuais mostram melhora em relação ao padrão anterior.","Avanço registrado","Agora mantenha essa mudança.");
 }
 return issues.sort((a,b)=>b.score-a.score);
}
// 5.67: longitudinal evaluation, separate from periodic grades.
function mentorRows(from=first(),end=today()){
 const dates=new Set(Object.keys(ev.closed).filter(d=>d>=from&&d<=end));
 for(const x of studies.sessions||[])if(!x.archived&&x.date>=from&&x.date<=end&&(x.date<today()||x.status!=="pending"||x.actualMin!=null))dates.add(x.date);
 for(let d=from;d<=end&&d<today();d=add(d,1))if(!isClosed(d)&&hasCommitment(d))dates.add(d);
 for(const key of Object.keys(p.records||{})){const d=key.slice(-10);if(validDate(d)&&d>=from&&d<=end)dates.add(d);}
 for(const d of Object.keys(p.dayPauses||{}))if(validDate(d)&&d>=from&&d<=end)dates.add(d);
 for(const d of Object.keys(ev.dayContexts||{}))if(validDate(d)&&d>=from&&d<today()&&d<=end)dates.add(d);
 const rows=[],open=new Set();
 for(const d of [...dates].sort()){
  if(ev.closed[d]){rows.push(correctedSnapshot(ev.closed[d]));continue;}
  if(isClosed(d))continue;
  const snap=correctedSnapshot(capture(d));
  if(d>=today()){
   snap.activities=snap.activities.filter(a=>["done","notdone","moved"].includes(a.status)||(a.actualMin!=null&&a.recordedAt));
   snap.studies=snap.studies.filter(a=>a.actualMin!=null||["done","notdone","moved","progress"].includes(a.status));
  }
  // Do not infer historical availability or goal from current settings.
  if(d<today()){const observed=contextForDay(d);snap.availability=observed?.availability||null;snap.availableMin=observed?.availableMin??null;snap.goal=null;snap.pause=p.dayPauses[d]?clone(p.dayPauses[d]):null;}
  snap.result.actualStudyMin=studyEvidence(snap.studies).actual;
  if(snap.activities.length||snap.studies.length||snap.pause||snap.dayContext){rows.push(snap);open.add(d);}
 }
 return {rows,open};
}
function mentorExecution(rows,open){
 const known=rows.map(s=>({...s,activities:(s.activities||[]).filter(a=>["done","notdone","moved"].includes(a.status)||assumedMiss(s,a))}));
 return executionAssessment(known,open);
}
function restContext(rows,open,end){
 const observed=rows.filter(s=>!open.has(s.date)||s.date<today());
 const recent=observed.filter(s=>s.date>=add(end,-13)),prior=observed.filter(s=>s.date>=add(end,-41)&&s.date<add(end,-13));
 const summarise=list=>{
  const rest=list.filter(restDay),extra=rest.filter(extraRest),noReason=extra.filter(s=>!String(s.pause?.reason||"").trim());
  const known=list.filter(s=>studyEvidence(s.studies).known||restDay(s));
  const active=list.filter(s=>!unscoredDay(s)&&s.availability?.mode!=="rest"&&s.availableMin!=null&&Number.isFinite(Number(s.availableMin)));
  const misses=rest.reduce((n,s)=>n+(s.activities||[]).filter(a=>(a.type==="focus"||a.type==="habit")&&confirmedMiss(a)||a.type==="task"&&a.status!=="done"&&a.dueDate&&a.dueDate<=s.date).length+(s.studies||[]).filter(confirmedMiss).length,0);
  return {days:list.length,rest:rest.length,extra:extra.length,noReason:noReason.length,misses,ratio:list.length?rest.length/list.length:0,mean:known.length?known.reduce((n,s)=>n+actualStudy(s),0)/known.length:null,known:known.length,capacity:active.length?active.reduce((n,s)=>n+Number(s.availableMin),0)/active.length:null,records:rest};
 };
 const all=summarise(rows),r=summarise(recent),q=summarise(prior);
 const frequent=r.days>=5&&(r.extra>=3||r.rest>=4&&r.ratio>=.5);
 const changed=q.days>=5&&r.ratio>=q.ratio+.2;
 const comparable=r.capacity!=null&&q.capacity>0&&r.capacity>=q.capacity*.8;
 const falling=comparable&&r.known>=4&&q.known>=4&&q.mean>0&&r.mean<q.mean*.75;
 const adjacent=r.records.some(s=>extraRest(s)&&r.records.some(q=>q.date===add(s.date,1)||q.date===add(s.date,-1)));
 const repeatedExtra=r.extra>=2&&r.noReason>=2&&(adjacent||r.extra>=3);
 const impact=frequent&&(r.misses>=2||changed&&falling)||repeatedExtra;
 const longPattern=all.days>=14&&(all.extra>=5||all.ratio>=.5&&all.rest>=7),longImpact=longPattern&&all.misses>=3;
 const recentRate=impact?clamp01(1-Math.min(.6,.12+r.misses*.07+(falling?.18:0))):null,historyRate=longImpact?clamp01(1-Math.min(.4,.1+all.misses/all.days)):null;
 return {all,recent:r,prior:q,frequent:frequent||repeatedExtra,changed,falling,impact,longPattern,longImpact,rate:recentRate==null?historyRate==null?null:historyRate*.4+.6:historyRate==null?recentRate:historyRate*.4+recentRate*.6};
}
function mentorOverall(end=today(),from=first()){
 end=end>today()?today():end;from=from<first()?first():from;
 const {rows,open}=mentorRows(from,end),last=rows.at(-1)?.date||end;
 const x=mentorExecution(rows,open),recentRows=rows.filter(s=>s.date>=add(last,-29)),recent=mentorExecution(recentRows,open),load=loadAssessment(last),tasks=taskAssessment(from,end,end===today()),recentTasks=taskAssessment(from>add(last,-29)?from:add(last,-29),end,end===today()),rest=restContext(rows,open,last);
 const mix=(a,b)=>a==null?b:b==null?a:a*.4+b*.6;
 const studyRate=mix(x.studyRate,recent.studyRate),focusRate=mix(x.focusRate,recent.focusRate),habitRate=mix(x.contextualHabits.rate,recent.contextualHabits.rate);
 const {rate,weight}=weightedScore([[x.goalLinked?50:43,studyRate],[28,focusRate],[recent.contextualHabits.weight,habitRate],[8,load.rate],[recentTasks.weight,mix(tasks.rate,recentTasks.rate)],[12,rest.rate]]);
 const evidence=x.focusRate!==null||x.studyRate!==null||x.contextualHabits.rate!==null||tasks.rate!==null||rest.rate!==null;
 const historicalGrades=evaluationMode()==="historical"?rows.filter(s=>!open.has(s.date)).map(s=>originalRating(s,true).rate).filter(Number.isFinite):[];
 const incomplete=rows.some(s=>!unscoredDay(s)&&((s.activities||[]).some(a=>a.type!=="task"&&a.status!=="done")||(s.studies||[]).some(a=>a.status!=="done"||a.actualMin==null)));
 const baseScore=evidence&&weight?(rate===100&&(!rows.some(recordedStudy)||incomplete)?99:rate):null,trajectory=evaluationMode()==="historical"?{score:baseScore,event:null}:trajectoryGrade(baseScore,load,cfg());
  const score=evaluationMode()==="historical"&&rows.some(s=>!open.has(s.date))?(historicalGrades.length?Math.round(historicalGrades.reduce((a,b)=>a+b,0)/historicalGrades.length):null):evaluationMode()==="historical"?trajectory.score:rhythmGrade(trajectory.score,rows.filter(s=>!open.has(s.date)),last,cfg());
 return {from,to:end,through:last,rows,open,days:rows.length-open.size,live:open.size>0,score,trajectory,provisional:open.size>0||rows.length<5||x.st.missing>0,execution:x,recent,load,rest,tasksAssessment:recentTasks,allTasksAssessment:tasks,focus:x.f.total,doneFocus:x.f.done,study:x.st.total,studiesDone:x.st.done,studyMin:rows.reduce((n,s)=>n+actualStudy(s),0),habits:x.h.total,habitsDone:x.h.done};
}
function longitudinalIssues(current){
 const issues=mentorIssues(current),rest=current.rest,r=rest.recent,x=current.execution,rx=current.recent;
 const addIssue=(key,score,tone,title,body,evidence,action)=>issues.push({key,score,tone,title,body,evidence,action});
 for(const q of neglectedSubjects(current.rows,current.to).slice(0,3))addIssue("subject-gap-"+q.id,78,"attention","Matéria a retomar","«"+q.title+"» precisa voltar à rotina de estudos.","","Reserve a próxima sessão para revisar essa matéria.");
 if(rest.frequent)addIssue("rest-pattern",rest.impact?89:72,rest.impact?"warning":"attention","Frequência de descansos e pausas",r.rest+" descansos em "+r.days+" dias observados recentemente, incluindo "+r.extra+" pausas excepcionais"+(r.noReason?", "+r.noReason+" sem motivo informado":"")+". "+(rest.impact?"Há também "+(r.misses>=2?r.misses+" focos não realizados nesses dias":"redução de estudo em condições comparáveis")+".":"Observe como as pausas se encaixam na sua rotina."),r.rest+" descansos","Confira a distribuição dos compromissos e a necessidade das pausas; preserve a recuperação necessária.");
 else if(rest.longPattern||rest.all.extra)addIssue("rest-history",rest.longImpact?74:45,rest.longImpact?"attention":"neutral","Pausas no histórico",rest.all.rest+" descansos em "+rest.all.days+" dias observados, incluindo "+rest.all.extra+" pausas excepcionais e "+rest.all.noReason+" sem motivo informado. "+(rest.longImpact?"Há focos não realizados em dias de pausa; confira o contexto e a recuperação.":"Respeite a recuperação necessária e reveja a organização da rotina."),rest.all.rest+" descansos","Observe a recorrência e o impacto na rotina.");
 if(rx.h.total>=3&&rx.h.miss===0&&x.h.miss>0&&rx.h.done>=3)addIssue("habit-trajectory",85,"good","Recuperação nas rotinas","Houve falhas no histórico, mas as ocorrências recentes confirmadas foram cumpridas.",rx.h.done+" recentes","Sustente a regularidade.");
 if(current.allTasksAssessment.issues.length&&!current.tasksAssessment.issues.length)addIssue("task-trajectory",75,"good","Gestão de pendências em recuperação","O histórico contém atrasos, mas não há atrasos identificados no recorte recente avaliado.","Histórico de tarefas","Mantenha os prazos sob controle.");
 if(x.studyRate!==null&&rx.studyRate!==null&&rx.studyRate>x.studyRate+.12)addIssue("study-trajectory",82,"good","Recuperação nos estudos","Você voltou a avançar em relação ao seu histórico.",labelMinutes(current.studyMin)+" no histórico","Mantenha um ritmo sustentável.");
 return issues.sort((a,b)=>b.score-a.score);
}
function mentorAnalysis(){
 const current=mentorOverall(),items=longitudinalIssues(current);
 return {items,digest:items.map(x=>x.key+":"+x.evidence).join("|"),important:items.some(x=>x.tone==="warning"),closed:current.days,days:current.days};
}
function consultationDue(at=Date.now()){
 if(ev.settings.mentorEnabled===false||ev.settings.mentorNotices===false)return false;
 const snooze=Date.parse(ev.mentor.snoozeUntil||"");if(snooze>at)return false;
 const reads=Object.values(ev.mentor.feedbackRead||{}).map(v=>Date.parse(v?.at||"")).filter(Number.isFinite);
 const last=Math.max(Date.parse(first()+"T00:00:00"),...reads);
 const days=Math.max(3,Math.min(30,Number(ev.settings.mentorInterval)||7));
 return Number.isFinite(last)&&at-last>=days*M_DAY;
}
function mentorNoticeEligible(){
 if(!consultationDue()||!C.availabilityReady())return false;
 return feedbackUnread(feedbackCards(mentorVisualData(),mentorTone()),mentorTone()).some(c=>c.kind!=="neutral");
}
function mentorUnreadCount(){return mentorNoticeEligible()?1:0;}
function mentorUnread(){return mentorUnreadCount()>0;}
function consultationMessage(profile){return ({
 gentle:"Tenho algumas orientações que podem ajudar você a retomar o ritmo. Reserve um momento para consultá-las.",
 firm:"Há orientações esperando sua atenção. Consulte-as e organize sua próxima etapa.",
 strict:"Suas orientações precisam de atenção. Consulte-as e transforme a análise em ações concretas.",
 hard:"Orientações pendentes. Consulte-as, defina a próxima ação viável e execute."
})[profile]||"Reserve um momento para consultar suas orientações.";}
function mentorVisualData(){
 const current=mentorOverall(),previous=mentorWeek(add(today(),-7)),history=[];
 for(let k=5;k>=0;k--)history.push(mentorWeek(add(today(),-k*7),null,k===0));
 const comparableEnd=add(today(),-7),matchedPrevious=mentorWeek(comparableEnd,comparableEnd,false),currentWeek=history.at(-1);
 const known=history.filter(w=>w.score!==null),delta=currentWeek.score!==null&&matchedPrevious.score!==null?currentWeek.score-matchedPrevious.score:null;
 const items=longitudinalIssues(current),timedRhythm=rhythmRows(current.rows.filter(s=>!current.open.has(s.date)&&s.date>=add(today(),-29))),problems=items.filter(i=>i.tone==="warning").map(i=>({...i,value:i.evidence,description:i.body})),positives=items.filter(i=>i.tone==="good").map(i=>({...i,value:i.evidence,description:i.body})),more=items.filter(i=>i.tone==="neutral"),attention=items.filter(i=>i.tone==="attention").map(i=>({...i,value:i.evidence,description:i.body}));
 if(timedRhythm.length){const notable=timedRhythm.filter(r=>r.stretched||r.partial);if(notable.length){const latest=notable.at(-1),subject=latest.subject;attention.push({title:"Organização das sessões",value:notable.length+" sessão(ões)",description:"No período recente, há "+notable.length+" sessão(ões) com interrupções prolongadas ou encerramentos parciais. Registro recente: "+subject+".",action:"Observe os intervalos e organize a próxima sessão de acordo com o conteúdo e a necessidade de descanso."});}const subjects=[...new Set(timedRhythm.map(r=>r.subject))];for(const subject of subjects){const a=timedRhythm.filter(r=>r.subject===subject),b=timedRhythm.filter(r=>r.subject!==subject);const hits=a.filter(r=>r.stretched).length;if(a.length>=3&&b.length>=2&&hits>=2&&hits/a.length>b.filter(r=>r.stretched).length/b.length+.25){attention.push({title:"Ritmo por matéria",value:subject,description:"Em "+subject+", "+hits+" de "+a.length+" sessões registradas tiveram interrupções prolongadas. O ritmo foi diferente nas demais matérias.",action:"Existe algum conteúdo dificultando seu avanço? Experimente revisar os fundamentos ou dividir o assunto em etapas menores."});break;}}}
 if(delta!==null&&Math.abs(delta)>=5)attention.push({title:"Comparação semanal",value:(delta>0?"+":"")+delta+" p.p.",description:"Sua nota semanal está "+(delta>0?"acima":"abaixo")+" da semana anterior até a mesma data. Observe o que mudou entre as duas semanas.",action:"Compare os acontecimentos e as condições dos períodos."});
 const completedWeeks=history.slice(0,-1).filter(w=>w.score!==null&&!w.provisional&&w.profile===mentorTone());
 if(completedWeeks.length>=3){const a=completedWeeks.at(-3),b=completedWeeks.at(-2),c=completedWeeks.at(-1);if((a.score<b.score&&b.score<c.score)||(a.score>b.score&&b.score>c.score)){const up=c.score>a.score,entry={title:up?"Evolução nas últimas semanas":"Redução nas últimas semanas",value:a.score+" → "+b.score+" → "+c.score,description:"As três últimas avaliações semanais consolidadas disponíveis mostram "+(up?"uma evolução":"uma redução")+". Esse histórico complementa os registros de execução.",action:"Revise o contexto dos períodos e preserve um ritmo sustentável."};(up?positives:attention).push(entry);}}
 const ranked=problems[0],score=current.score,weekly=weeklyStudyInsights(periodStart("week",today()),today(),true);
 const grade=score===null?"Acompanhamento inicial":score===100?"Excepcional":score>=90?"Excelente":score>=80?"Muito bom":score>=70?"Bom":score>=60?"Regular":score>=40?"Insatisfatório":"Crítico";
 const stateTone=score===null?"neutral":score>=80?"good":score>=60?"mid":"bad";
 const communication=mentorCommunication(score,current.load.kind,delta,mentorTone(),ranked,today(),"overall");
 const narrativeEvent=overallMentorEvent(current,ranked),coaching=chooseCoaching(current.rows.filter(s=>!current.open.has(s.date)),today(),narrativeEvent,"overall",mentorTone(),problems),slogan=coaching?.text||coachingFallback(narrativeEvent,current.rows,today(),"overall",mentorTone());
 const proposal=previous.score===null?null:Math.min(100,previous.score+(previous.score>=85?3:5));
 return {current,previous,history,known,delta,problems,positives,more,attention,weekly,ranked,grade,stateTone,slogan,narrativeEvent,coaching,proposal,phrase:communication.quote.quote,phraseSource:communication.quote,heading:communication.heading};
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
 const rated=rows.filter(s=>!open.has(s.date)||s.date<today()&&evaluationMode()==="current").map(s=>open.has(s.date)?displayRating(s,false).rate:storedDailyGrade(s)).filter(Number.isFinite);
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
  (report.rest.frequent?'<p>'+E(report.rest.impact?"As pausas frequentes coincidem com dificuldades de execução ou redução em condições comparáveis. É necessário investigar o contexto.":"Observe como as pausas se encaixam na sua rotina.")+'</p>':"")+
  (report.tasks.issues.length?'<p>'+E(report.tasks.issues.slice(0,3).map(taskIssueText).join(" "))+'</p>':"")+
  (r.records.length?'<details><summary>Descansos e justificativas</summary>'+r.records.map(s=>'<p>'+E(fmt(s.date,false)+" · "+(s.pause?.kind==="planejado"||!s.pause?"Descanso programado":"Pausa excepcional")+" · "+(s.pause?.reason||"Sem motivo informado"))+'</p>').join("")+'</details>':"")+
  '<details class="pref-details"><summary>Comparar notas com o Orientador atual</summary><div class="pref-detail-body">'+comparisonPanel(report.rows)+'</div></details><p class="note">Consulta independente da nota geral. Dias sem confirmação não recebem classificação definitiva; notas antigas sem avaliação armazenada são retrospectivas.</p></div>';
 }
 return '<details class="evo-boss-tile evo-mentor-consult" '+(c?"open":"")+'><summary><span>▤</span><strong>Consultar período</strong><small>Dia, semana, mês ou ano</small></summary><div class="evo-boss-tile-body"><div class="row">'+[["day","Hoje"],["week","Semana"],["month","Mês"],["year","Ano"],["all","Histórico completo"]].map(([k,l])=>'<button type="button" class="btn small ghost" data-s4="mentorConsult" data-period="'+k+'">'+l+'</button>').join("")+'</div><form id="s4-consult-form" class="row"><label class="field">De<input type="date" name="from" min="'+A(first())+'" max="'+A(today())+'" value="'+A(c?.from||first())+'" required></label><label class="field">Até<input type="date" name="to" min="'+A(first())+'" max="'+A(today())+'" value="'+A(c?.to||today())+'" required></label><button type="submit" class="btn small">Consultar</button></form>'+result+'</div></details>';
}
function renderMentorConsult(){const quick=document.getElementById?.("s4-mentor-quick");if(quick)quick.innerHTML=mentorPanel();else C.render();}
/* General review: confirmed evidence, commitment decisions and independent voice. */
function mentorVoiceIndex(profile){
 const style=profile==="hard"?"hard":(["gentle","firm","strict"].includes(ev.settings.bossVoice?.[profile])?ev.settings.bossVoice[profile]:profile);
 return Math.max(0,["gentle","firm","strict","hard"].indexOf(style));
}
function commitmentHistory(day=today()){
 const current=ev.mentor.goal;
 if(!current)return [];
 const valid=g=>g&&Number.isInteger(g.target)&&g.target>=0&&g.target<=100&&g.weekStart===current.weekStart&&typeof g.createdAt==="string"&&g.createdAt.slice(0,10)<=day;
 const all=[...Object.values(ev.mentor.goalHistory||{}),current].filter(valid).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.target-b.target);
 const out=[];
 for(const g of all)if(out.at(-1)?.target!==g.target)out.push(g);
 return out;
}
function recordCommitment(goal){
 const old=ev.mentor.goal;
 if(old&&old.weekStart===goal.weekStart&&old.target===goal.target)return false;
 const ledger={...ev.mentor.goalHistory};
 const addGoal=g=>{if(g&&Number.isInteger(g.target)&&typeof g.createdAt==="string")ledger[g.weekStart+"@"+g.createdAt+"@"+g.target]={...g};};
 addGoal(old);addGoal(goal);
 ev.mentor.goalHistory=ledger;ev.mentor.goal=goal;
 return true;
}
function commitmentFeedback(day,profile){
 const history=commitmentHistory(day),i=mentorVoiceIndex(profile);
 if(history.length<2)return "";
 const last=history.at(-1),prev=history.at(-2),repeated=history.length>=3,down=last.target<prev.target;
 if(repeated)return [
  "Você tem revisto seu compromisso com frequência. Escolha uma meta que caiba na sua rotina e procure sustentá-la.",
  "Seu compromisso mudou repetidamente. Diferencie uma necessidade real de ajuste de um plano que precisa de melhor execução.",
  "Você vem renegociando o que decidiu. Estabeleça um compromisso viável e mantenha a direção, salvo mudanças reais de circunstâncias.",
  "Você altera repetidamente o compromisso que assumiu. Se as condições permanecem, renegociar não substitui executar. Defina uma meta viável e cumpra-a."
 ][i];
 return down?[
  "Você reduziu seu compromisso. Confira se ele corresponde à sua realidade e mantenha a continuidade.",
  "Você ajustou sua meta para baixo. Verifique o contexto e prepare um plano que consiga cumprir.",
  "Você reduziu o compromisso que assumiu. Confirme que o ajuste é necessário e organize a execução.",
  "Compromisso reduzido. Se houve mudança de condições, ajuste o plano; caso contrário, corrija a execução."
 ][i]:[
  "Você elevou seu compromisso. Avance aos poucos, respeitando seu ritmo.",
  "Você elevou sua meta. Confira se consegue sustentá-la na rotina.",
  "Você aumentou sua exigência. Transforme essa ambição em execução consistente.",
  "Compromisso elevado. Sustente-o com entregas viáveis, sem sacrificar a recuperação."
 ][i];
}
// Match only recorded creation/removal of the same sessions. Undo markers and ordinary rescheduling are not failures.
function planningFeedback(events,day){
 const recent=events.filter(e=>typeof e.at==="string"&&e.at.slice(0,10)>=add(day,-29)&&e.at.slice(0,10)<=day).sort((a,b)=>a.at.localeCompare(b.at));
 const afterUndo=recent.slice(recent.map(e=>e.kind).lastIndexOf("planner_undo")+1),created=new Set(),removed=new Set();let batches=0;
 for(const e of afterUndo){
  const ids=["sessions_created","sessions_batch_scheduled","planner_created"].includes(e.kind)?e.ids:e.kind==="planner_session_copied"?[e.copyId]:e.kind==="session_copied"?[e.toId]:null;
  if(Array.isArray(ids))for(const id of ids)if(typeof id==="string")created.add(id);
  if(e.kind==="planner_removed"||e.kind==="session_deleted"){
   const matched=(e.kind==="planner_removed"&&Array.isArray(e.ids)?e.ids:[e.sessionId]).filter(id=>created.has(id)&&!removed.has(id));
   if(matched.length){batches++;for(const id of matched)removed.add(id);}
  }
 }
 return batches>=2&&removed.size>=2?{batches,removed:removed.size}:null;
}
function overallFeedback(d,profile,day=today(),events=[]){
 const i=mentorVoiceIndex(profile),x=d.current,closed=x.rows.filter(r=>!x.open.has(r.date)),cards=[],used=new Set();
 const voice4=lines=>lines[i],addCard=(key,kind,title,body,action,revision="1")=>{
  if(used.has(key)||!body||!action)return;used.add(key);
  cards.push({key,kind,title,body,action,revision:String(revision)});
 };
 const has=(key,list)=>list.some(v=>v.key===key||v.title===key);
 const problems=d.problems||[],attention=d.attention||[],positive=d.positives||[],more=d.more||[];
 const recentMiss=closed.filter(r=>r.date>=add(day,-29)).flatMap(r=>r.activities||[]).filter(a=>a.type==="focus"&&a.status==="notdone");
 const openMiss=x.rows.filter(r=>x.open.has(r.date)).flatMap(r=>r.activities||[]).filter(a=>a.type==="focus"&&a.status==="notdone");
 if(recentMiss.length||openMiss.length){
  const repeated=recentMiss.length+openMiss.length>=2;
  addCard("focus","improve","Cumpra suas prioridades",voice4([
   "Há compromissos importantes que ficaram por fazer. Vale organizar o dia em torno das prioridades que você escolheu.",
   "Você deixou prioridades sem realizar. O estudo precisa caminhar junto com os demais compromissos.",
   "Você definiu prioridades e deixou parte delas por cumprir. Quero que organize sua execução antes de assumir novas tarefas.",
   "Você estabeleceu prioridades e não as cumpriu. Não trate como opcional aquilo que você declarou essencial."
  ]),voice4(["Escolha a próxima prioridade viável e reserve tempo para ela.","Comece pela próxima prioridade e proteja seu horário.","Reserve horário para a próxima prioridade e execute.","Defina a próxima prioridade. Proteja o horário e entregue."]),repeated?"repeated-"+(recentMiss.length+openMiss.length):"single");
 }
 const task=problems.find(v=>v.key==="tasks");
 if(task)addCard("tasks","improve","Resolva as pendências",voice4(["Algumas responsabilidades precisam de atenção. Comece pelo que está atrasado ou mais urgente.","Há pendências importantes que merecem uma resposta concreta.","Você precisa assumir o controle das responsabilidades pendentes.","Pendências importantes exigem ação. Não adie indefinidamente o que já assumiu."]),voice4(["Escolha uma pendência e reserve um bloco viável.","Priorize o prazo mais urgente e execute o próximo passo.","Reserve um horário para resolver a pendência prioritária.","Identifique a pendência mais urgente. Execute o próximo passo."]));
 const habits=problems.filter(v=>v.key?.startsWith("habit-"));
 if(habits.length){
  const habit=habits[0],name=habits.map(h=>h.title).join(", ");
  addCard("habits","improve","Fortaleça suas rotinas",voice4(["Sua rotina de "+name+" merece atenção. Vamos encontrar um horário que facilite a continuidade.","Você tem encontrado dificuldade para manter "+name+". Ajuste o contexto da próxima ocorrência.","A rotina "+name+" precisa de mais consistência. Prepare a execução com antecedência.","A rotina "+name+" exige correção. Prepare-se para cumprir o próximo compromisso viável."]),voice4(["Prepare o próximo horário.","Organize a próxima ocorrência.","Defina um horário e prepare os recursos necessários.","Prepare a próxima ocorrência. Cumpra o que for viável."]),habits.map(h=>h.key).join("|"));
 }
 const commit=commitmentFeedback(day,profile),history=commitmentHistory(day);
 if(commit)addCard("commitment",history.length>=3?"improve":"attention","Sustente seus compromissos",commit,voice4(["Escolha uma meta que consiga manter.","Revise as circunstâncias antes de mudar novamente.","Ajuste o plano de execução, não apenas a meta.","Defina o compromisso viável e execute."]),(history.length>=3?"repeated":"adjusted")+"-"+history.at(-1).createdAt);
 const planning=planningFeedback(events,day);
 if(planning)addCard("planning","improve","Planeje para executar",voice4(["Você tem criado e retirado sessões de estudo repetidamente. Talvez seja útil começar com uma carga menor e mais realista.","Você adiciona sessões e depois as retira com frequência. Reavalie a carga que realmente cabe na agenda.","Seu planejamento sofre mudanças repetidas. Antes de incluir sessões, confira a disponibilidade e mantenha um plano viável.","Você cria sessões, retira e volta a reorganizar. Planejar não é executar. Estabeleça uma carga realista e pare de fazer mudanças sem direção."]),voice4(["Prepare uma carga que consiga realizar.","Confira sua disponibilidade antes de criar novas sessões.","Organize os blocos antes de assumir nova carga.","Defina a próxima carga viável. Execute."]),planning.batches>=3?"recurrent-"+planning.batches:"repeated");
 else if(has("deleted",problems))addCard("planning","attention","Planeje com precisão",voice4(["Você tem reorganizado compromissos. Confira o que cabe na rotina.","Alguns compromissos têm sido criados e retirados. Planeje com mais precisão.","Evite assumir compromissos que não cabem na agenda.","Não acumule compromissos que não pode sustentar. Planeje com precisão."]),"Confira sua disponibilidade antes de acrescentar compromissos.");
 const load=x.load?.kind;
 if(load==="overload")addCard("pace","attention","Proteja sua continuidade",voice4(["Sua rotina parece intensa. Preserve espaço para recuperação e outras responsabilidades.","Sua carga merece atenção. Um ritmo sustentável importa mais que um pico de esforço.","Organize a carga para manter a qualidade sem comprometer suas responsabilidades.","Não confunda sobrecarga com disciplina. Uma operação sustentável exige recuperação."]),"Distribua os blocos e preserve o descanso necessário.","overload");
 else if(["drop","stagnation"].includes(load))addCard("pace","improve","Recupere a regularidade",voice4(["Seu ritmo perdeu força ou deixou de avançar. Observe o que mudou e escolha um passo possível.","Seu ritmo precisa de atenção. Reveja as condições antes de reorganizar os estudos.","Quero que transforme as dificuldades atuais em uma estratégia concreta de retomada.","Sua trajetória precisa de uma retomada. Identifique o obstáculo, ajuste a missão às condições e volte a executar."]),"Prepare o próximo bloco viável e acompanhe sua continuidade.",load);
 else if(load==="rapid")addCard("pace","attention","Consolide o novo ritmo",voice4(["Você está avançando em um novo ritmo. Não precisa transformar cada bom dia em obrigação.","Seu ritmo aumentou. Confira se consegue sustentá-lo.","O novo ritmo precisa de continuidade, não de mais pressão.","O avanço é bem-vindo. Consolide a execução sem sacrificar recuperação."]),"Mantenha uma rotina sustentável.","rapid");
 const rhythm=attention.find(v=>v.title==="Ritmo por matéria")||attention.find(v=>v.title==="Organização das sessões");
 if(rhythm)addCard("rhythm","attention","Melhore a condução das sessões",voice4(["Algumas sessões têm apresentado interrupções. Observe se o conteúdo ou o ambiente está dificultando sua concentração.","Há interrupções ou encerramentos parciais que merecem atenção. Procure entender o contexto.","Revise como conduz as sessões. Se a matéria estiver dificultando o avanço, adapte a estratégia.","Sessões interrompidas repetidamente merecem revisão. Identifique o obstáculo e reorganize a próxima etapa."]),rhythm.title==="Ritmo por matéria"?"Divida o assunto em etapas menores e revise os fundamentos, se necessário.":"Prepare o ambiente e faça pausas quando precisar.",rhythm.title);
 if(has("rest-pattern",[...problems,...attention]))addCard("rest",x.rest?.impact?"improve":"attention","Organize estudo e recuperação",voice4(["Seu descanso merece espaço, mas alguns compromissos estão perdendo continuidade. Vamos organizar a retomada.","A regularidade da rotina precisa de atenção. Preserve a recuperação e retome as responsabilidades.","Não adie continuamente os compromissos que assumiu. Reorganize a execução.","Compromissos não se resolvem por adiamento. Prepare a próxima missão viável e execute."]),"Organize a próxima etapa sem abrir mão da recuperação necessária.");
 const subjects=[...problems,...attention].filter(v=>v.key?.startsWith("subject-gap-"));const subject=subjects[0];if(subject)addCard("subject","attention","Retome uma matéria",subjects.map(v=>v.body).join(" "),voice4(["Reserve um momento para revisar.","Inclua a matéria na próxima sessão.","Organize a retomada e registre o progresso.","Prepare a revisão e execute o próximo bloco viável."]),subjects.map(v=>v.key).join("|"));
 if(has("missing",[...problems,...more])||has("habitRecords",more))addCard("records","attention","Cuide dos seus registros",voice4(["Alguns registros ficaram incompletos. Confira o que realmente realizou.","Há registros que precisam de confirmação. Mantenha suas informações atualizadas.","Seja preciso ao registrar a execução. Confira os compromissos antes de finalizar.","Registre o que ocorreu. Não deixe a execução sem confirmação."]),"Confira o próximo registro antes de finalizar.");
 if(has("near",attention)&&!task)addCard("tasks","attention","Prepare os próximos prazos",voice4(["Há tarefas que merecem atenção. Organize o próximo passo.","Confira as tarefas próximas do prazo.","Antecipe-se às responsabilidades que se aproximam.","Prepare a próxima entrega antes que o prazo se torne um problema."]),"Reserve tempo para a próxima tarefa.");
 const recovered=positive.find(v=>/^(recovery-|habit-recovery-|habit-trajectory|task-trajectory|study-trajectory)/.test(v.key||""));
 const recentPositive=positive.find(v=>/^(record-|dailyGain-|milestone-|aboveAverage-)/.test(v.key||"")&&v.date>=add(day,-7));
 if(recovered)addCard("recovery","good","Você está recuperando a constância",voice4(["Percebo uma retomada. Valorize o que funcionou e siga em frente.","Houve recuperação concreta. Preserve a mudança.","Você corrigiu parte das dificuldades. Quero que mantenha o avanço.","Recuperação reconhecida. Sustente a mudança."]),"Repita a estratégia que ajudou você a avançar.",recovered.key);
 else if(["growth","sustain"].includes(load)||recentPositive)addCard("progress","good","Seu esforço está produzindo avanços",voice4(["Você conseguiu avançar. Preserve o que está funcionando sem exigir perfeição.","Sua rotina apresenta resultados positivos. Consolide esse avanço.","Há avanço concreto. Agora mantenha a regularidade.","Resultados reconhecidos. Consolide a execução."]),"Mantenha uma rotina que consiga sustentar.",load==="growth"?"growth":load==="sustain"?"sustain":"recent");
 else if(!["drop","stagnation","overload"].includes(load)&&closed.some(r=>r.date>=add(day,-7)&&((r.studies||[]).some(a=>a.status==="done")||(r.activities||[]).some(a=>a.type==="focus"&&a.status==="done"))))addCard("progress","good","Reconheça o que já realizou",voice4(["Você já tem compromissos cumpridos. Use essas conquistas para continuar.","Há entregas concretas. Preserve a organização que funcionou.","Você já demonstrou capacidade de executar. Transforme isso em constância.","Entregas reconhecidas. Mantenha a disciplina nas próximas responsabilidades."]),"Repita as condições que favoreceram suas entregas.");
 if(!cards.length&&!closed.some(r=>(r.studies||[]).length||(r.activities||[]).length))addCard("start","neutral","Vamos conhecer sua trajetória",voice4(["Vamos construir sua rotina aos poucos. Comece pelo próximo compromisso.","Ainda estamos construindo sua trajetória. Registre sua execução real.","Quero conhecer sua rotina por resultados concretos.","Prepare a próxima missão viável e registre a execução."]),"Escolha um próximo passo possível.");
 // Prefer relevant independent subjects, never fill a quota. Preserve recognition when supported.
 const priority=kind=>({improve:0,attention:1,good:2,neutral:3}[kind]??3);
 cards.sort((a,b)=>priority(a.kind)-priority(b.kind));
 return cards.map(c=>{
  const facts=feedbackFacts(c,d,day);
  return {...c,facts,revision:c.revision+(facts.length?"|"+stableHash(facts.join("|")):"")};
 });
}
function feedbackList(values){
 const list=[...new Set(values.filter(Boolean))];return list.length<2?(list[0]||""):list.slice(0,-1).join(", ")+" e "+list.at(-1);
}
function feedbackDuration(min){const n=Math.round(Number(min)||0);return Math.floor(n/60)+"h"+(n%60?String(n%60).padStart(2,"0"):"");}
function feedbackFacts(c,d,day){
 const x=d.current,rows=x.rows.filter(r=>r.date>=add(day,-29)&&r.date<=day),problems=d.problems||[],attention=d.attention||[];
 const facts=[];
 if(c.key==="focus"){
  const misses=rows.flatMap(r=>(r.activities||[]).filter(a=>a.type==="focus"&&a.status==="notdone"));
  const n=misses.length,names=feedbackList(misses.map(a=>a.title).filter(Boolean).slice(0,3));
  if(n)facts.push(n+" "+(n===1?"foco não realizado":"focos não realizados")+(names?" ("+names+")":"")+" nos registros recentes");
 }
 if(c.key==="habits"){
  const h=problems.filter(v=>v.key?.startsWith("habit-"));
  for(const v of h){const match=String(v.evidence||"").match(/^(\d+) não realizadas$/);facts.push("a rotina «"+v.title+"»"+(match?" com "+match[1]+" "+(match[1]==="1"?"ocorrência não realizada":"ocorrências não realizadas")+" no último mês":" ainda requer atenção"));}
 }
 if(c.key==="tasks"){
  const live=x.tasksAssessment,items=c.kind==="improve"?live?.issues:live?.alerts;
  for(const v of (items||[]).slice(0,3)){const title=v.x?.title;if(!title)continue;facts.push("«"+title+"»"+(v.late?(v.x.completed?" concluída após o prazo":" com prazo vencido"):v.dueNow?" com prazo para hoje":v.x.completed?" com conclusão registrada":" sem conclusão registrada"));}
 }
 if(c.key==="pace"||c.key==="progress"||c.key==="recovery"){
  const l=x.load;
  if(l?.recent?.days>=3&&l?.prior?.days>=4&&Number.isFinite(l.recent.average)&&Number.isFinite(l.prior.average)&&l.recent.average!==l.prior.average&&(c.kind!=="good"||l.recent.average>l.prior.average))facts.push("o tempo médio de estudo por dia registrado passou de "+feedbackDuration(l.prior.average)+" para "+feedbackDuration(l.recent.average));
 }
 if(c.key==="rest"&&x.rest?.recent?.extra>0){const n=x.rest.recent.extra;facts.push(n+" "+(n===1?"descanso excepcional registrado":"descansos excepcionais registrados")+" no período recente");}
 if(c.key==="subject"){for(const v of [...problems,...attention].filter(q=>q.key?.startsWith("subject-gap-"))){const m=String(v.body).match(/«([^»]+)»/);if(m)facts.push("«"+m[1]+"» precisa voltar à rotina de estudos");}}
 if(c.key==="records"){const n=x.execution?.st?.missing||0,h=x.execution?.h?.unknown||0;if(n)facts.push(n+" "+(n===1?"sessão sem duração confirmada":"sessões sem duração confirmada"));if(h)facts.push(h+" "+(h===1?"ocorrência de rotina sem confirmação":"ocorrências de rotina sem confirmação"));}
 if(c.key==="progress"&&!facts.length){
  const recent=rows.filter(r=>r.date>=add(day,-7)),done=recent.flatMap(r=>r.studies||[]).filter(a=>a.status==="done"),foci=recent.flatMap(r=>r.activities||[]).filter(a=>a.type==="focus"&&a.status==="done");
  if(done.length)facts.push(done.length+" "+(done.length===1?"sessão concluída":"sessões concluídas")+" nos últimos dias");
  if(foci.length)facts.push(foci.length+" "+(foci.length===1?"foco cumprido":"focos cumpridos")+" nos últimos dias");
 }
 if(c.key==="recovery"){const recovered=(d.positives||[]).find(v=>v.key===c.revision);if(recovered?.key?.startsWith("habit-recovery-")&&recovered.title)facts.push(recovered.title.toLowerCase().startsWith("retomada de ")?recovered.title:"retomada da rotina «"+recovered.title+"»");}
 return facts;
}
let mentorFeedbackOpen=true,mentorFeedbackSelection="",mentorFeedbackScroll=new Map();
function feedbackReadKey(profile,c){return profile+":"+c.key+":"+stableHash(c.title+"|"+c.body+"|"+c.action+"|"+c.revision);}
const feedbackLabels={improve:"Pontos de melhoria",attention:"Pontos de atenção",good:"Reconhecimento",neutral:"Orientação"};
function groupFeedback(cards){
 return ["improve","attention","good","neutral"].flatMap(kind=>{
  const items=cards.filter(c=>c.kind===kind);
  return items.length?[{key:"group-"+kind,kind,title:feedbackLabels[kind],items}]:[];
 });
}
function feedbackCards(d,profile){
 const events=studies.events||[],effective=window.OrbitaUndo?.effectiveEvents?.(events)||events;
 return groupFeedback(overallFeedback(d,profile,today(),effective));
}
function feedbackIds(profile,c){return (c.items||[c]).map(item=>feedbackReadKey(profile,item));}
function feedbackIsRead(c,profile){const seen=ev.mentor.feedbackRead||{};return feedbackIds(profile,c).every(id=>!!seen[id]);}
function feedbackUnread(cards,profile){return cards.filter(c=>!feedbackIsRead(c,profile));}
function recordFeedbackRead(ids,at){
 if(!ids.length)return false;
 const old=ev.mentor.feedbackRead||{},next={...old};let changed=false;
 for(const id of ids){if(!next[id]){next[id]={at};changed=true;}}
 if(!changed)return false;
 ev.mentor.feedbackRead=next;
 return true;
}
const feedbackNarrativeTopics={
 focus:["execution","prioridades que ficaram por cumprir","proteger o horário das prioridades"],
 habits:["execution","dificuldades para sustentar suas rotinas","preparar as próximas ocorrências das rotinas"],
 tasks:["execution","responsabilidades que ainda precisam de atenção","resolver primeiro a responsabilidade mais urgente"],
 commitment:["planning","mudanças no compromisso assumido","manter um compromisso viável"],
 planning:["planning","reorganizações no planejamento","definir uma carga realista antes de assumir novas sessões"],
 pace:["study","mudanças no ritmo dos estudos","organizar um próximo bloco de estudo sustentável"],
 rhythm:["study","interrupções na condução das sessões","identificar obstáculos na próxima sessão e adaptar o método"],
 rest:["study","descansos e retomadas que merecem atenção","organizar a retomada sem abrir mão da recuperação necessária"],
 subject:["study","matérias que precisam voltar à rotina","reservar uma sessão para retomar essas matérias"],
 records:["records","registros que ainda precisam de confirmação","conferir os registros da execução"],
 recovery:["good","sinais concretos de recuperação","preservar a estratégia que favoreceu a retomada"],
 progress:["good","avanços já registrados","manter as condições que favoreceram as entregas"],
 start:["neutral","uma trajetória ainda em formação","escolher um próximo compromisso viável"]
};
function feedbackPriorRead(profile,item){
 const prefix=profile+":"+item.key+":",current=feedbackReadKey(profile,item);
 return Object.entries(ev.mentor.feedbackRead||{}).some(([id,v])=>id.startsWith(prefix)&&id!==current&&typeof v?.at==="string");
}
function feedbackNarrative(group,profile){
 const items=group.items||[group],i=mentorVoiceIndex(profile),voice=lines=>lines[i],kind=group.kind;
 const topics=items.map(c=>({item:c,topic:feedbackNarrativeTopics[c.key]||["other",c.title.toLowerCase(),c.action]}));
 const facts=[...new Set(items.flatMap(c=>c.facts||[]))];
 const has=k=>items.some(t=>t.key===k),item=k=>items.find(t=>t.key===k),data=k=>item(k)?.facts||[];
 const previous=topics.filter(t=>feedbackPriorRead(profile,t.item));
 const paragraphs=[],sentence=t=>t?String(t).replace(/[. ]+$/,"")+".":"",cap=t=>t?t[0].toUpperCase()+t.slice(1):"";
 if(kind==="neutral")return {lead:voice(["Vamos construir sua rotina com calma.","Vamos conhecer sua trajetória.","Quero conhecer sua rotina pelos resultados.","Prepare a próxima etapa."]),paragraphs:[items[0].body,items[0].action]};
 if(kind==="good"){
  const recovery=has("recovery");
  const lead=recovery?voice(["Sua retomada merece reconhecimento.","Você está recuperando a continuidade.","A recuperação está aparecendo nos registros.","Recuperação reconhecida."]):voice(["Valorize o progresso que você construiu.","Há avanços que vale preservar.","Seu esforço está produzindo resultados.","Entregas reconhecidas."]);
  const time=facts.find(t=>t.startsWith("o tempo médio")),others=facts.filter(t=>t!==time);
  if(time)paragraphs.push(cap(time)+".");
  if(others.length)paragraphs.push(voice(["Vale reconhecer ","Também ficaram registrados ","Quero destacar ","Reconheço "])+feedbackList(others)+".");
  if(!facts.length)paragraphs.push(items[0].body);
  paragraphs.push(recovery?voice(["Procure entender o que ajudou você a voltar. Não precisa transformar a recuperação em obrigação de superar cada dia.","Identifique o que tornou a retomada possível e mantenha esse método. Uma melhora isolada é um começo, não uma garantia.","A retomada é positiva, mas precisa se transformar em continuidade. Preserve a organização que funcionou.","A retomada foi registrada. Consolide o método sem transformar um bom resultado em sobrecarga."]):voice(["Aproveite esse avanço para descobrir quais condições favorecem sua aprendizagem.","Observe o que tornou essas entregas possíveis. Isso ajuda a manter um ritmo sustentável.","Quero que você preserve o método que funcionou, em vez de simplesmente acrescentar mais compromissos.","Preserve o método de execução. O próximo objetivo é consolidar a continuidade."]));
  return {lead,paragraphs};
 }
 const lead=kind==="improve"?voice(["Vamos trabalhar na sua retomada.","Sua organização precisa se refletir na execução.","Quero ver seus compromissos transformados em resultados.","A execução precisa de correção."]):voice(["Alguns aspectos da rotina merecem cuidado.","Há situações que vale acompanhar.","Preste atenção à continuidade do seu trabalho.","Atenção à próxima etapa."]);
 const execution=["focus","habits","tasks"].filter(has),planning=["commitment","planning"].filter(has),study=["pace","rhythm","rest","subject"].filter(has);
 // Build observations with evidence in the same sentence, then connect only related families.
 const execFacts=[];
 if(has("focus"))execFacts.push(...(data("focus").length?data("focus"):["prioridades que ficaram por cumprir"]));
 if(has("habits"))execFacts.push(...(data("habits").length?data("habits"):["rotinas que precisam de continuidade"]));
 if(has("tasks"))execFacts.push(...(data("tasks").length?data("tasks"):["responsabilidades que precisam de atenção"]));
 if(execFacts.length){
  let line=voice(["Tenho observado ","Encontro nos seus registros ","Quero chamar sua atenção para ","Identifiquei "])+feedbackList(execFacts)+".";
  if(planning.length)line+=" "+(has("planning")&&has("commitment")?voice(["Ao mesmo tempo, você vem revendo o compromisso e reorganizando as sessões; talvez seja útil simplificar o plano antes de tentar fazer mais.","As mudanças de compromisso e as reorganizações das sessões precisam acompanhar a realidade da execução.","Somam-se a isso as revisões do compromisso e as mudanças no planejamento. Quero um plano que corresponda à sua capacidade de execução.","Você também reviu o compromisso e reorganizou sessões. Replanejar não substitui entregar."]):has("planning")?voice(["As mudanças nas sessões tornam ainda mais importante construir um planejamento realista.","As reorganizações do planejamento precisam resultar em execução, não apenas em novas intenções.","As mudanças no planejamento dos estudos merecem atenção junto com essas pendências.","As mudanças no planejamento precisam resultar em execução, não em mais reorganização."]):item("commitment").body);
  paragraphs.push(line);
 }else if(planning.length){
  paragraphs.push(planning.length===2?voice(["Você vem revendo o compromisso e reorganizando as sessões. Podemos buscar um plano mais simples, que caiba de verdade na rotina.","As mudanças de compromisso e as reorganizações dos estudos precisam ser avaliadas em conjunto. Ajuste o plano para conseguir sustentá-lo.","Você vem revendo o compromisso assumido e alterando as sessões previstas. Quero que a organização resulte em execução concreta.","Compromissos revistos e sessões reorganizadas. Defina uma direção viável antes de assumir novas entregas."]):item(planning[0]).body);
 }
 if(study.length){
  const parts=[],time=data("pace")[0],rests=data("rest"),subjects=data("subject");
  if(time)parts.push(cap(time)+".");else if(has("pace"))parts.push(item("pace").body);
  if(has("rest"))parts.push(rests.length?voice(["Também aparecem ","Além disso, há ","Observe também ","Há também "])+feedbackList(rests)+".":item("rest").body);
  if(has("rhythm"))parts.push(item("rhythm").body);
  if(has("subject"))parts.push(subjects.length?subjects.map(cap).map(sentence).join(" "):item("subject").body);
  if(has("rest")&&(has("pace")||has("subject")))parts.push(voice(["Vale olhar para essas situações juntas e organizar uma retomada que respeite sua necessidade de recuperação.","Considere como os descansos e a continuidade dos estudos se encaixam na rotina.","Quero que você organize a retomada, dando espaço às matérias e à recuperação necessária.","Prepare a retomada. Preserve a recuperação necessária e dê continuidade ao trabalho acadêmico."]));
  paragraphs.push(parts.join(" "));
 }
 if(has("records"))paragraphs.push(data("records").length?voice(["Também encontrei ","Há ainda ","Confira ","Registre com precisão: "])+feedbackList(data("records"))+". "+item("records").action:item("records").body);
 for(const t of topics.filter(t=>t.topic[0]==="other"))paragraphs.push(t.item.body);
 if(previous.length)paragraphs.push(voice(["Você já consultou orientações sobre parte desses assuntos. Vale conferir o que funcionou e o que ainda precisa mudar.","Você já consultou orientações sobre parte desses assuntos; compare o que mudou e o que continua precisando de atenção.","Parte dessas orientações já foi consultada. Quero que você verifique se houve mudança na execução.","Há orientações anteriores consultadas sobre esses assuntos. Confira o resultado e ajuste a próxima ação."]));
 if(items.length===1&&!has("records"))paragraphs.push(items[0].action);
 else{
  const steps=[];
  if(execution.length||planning.length)steps.push(voice(["Escolha uma prioridade viável, organize as próximas responsabilidades e monte o restante do plano em torno delas.","Comece pelo compromisso mais urgente e reserve espaço para os demais antes de ampliar o planejamento.","Quero que você resolva a próxima responsabilidade prioritária e organize os demais compromissos antes de ampliar o plano.","Defina a próxima prioridade, prepare a execução e só então amplie os compromissos."]));
  if(study.length)steps.push(has("subject")?voice(["Separe um bloco para voltar às matérias que precisam de revisão.","Reserve a próxima sessão para retomar uma das matérias citadas.","Organize uma sessão de revisão para as matérias citadas e registre o progresso.","Prepare a revisão das matérias citadas. Execute um bloco viável."]):voice(["Ajuste o próximo bloco de estudo às suas condições e preserve as pausas necessárias.","Organize um próximo bloco de estudo viável e acompanhe a continuidade.","Defina o próximo bloco de estudo e preserve a recuperação necessária.","Prepare a próxima sessão viável. Preserve a recuperação necessária."]));
  if(steps.length)paragraphs.push(steps.join(" "));
 }
 return {lead,paragraphs:[...new Set(paragraphs.filter(Boolean))]};
}
function feedbackNarrativeMarkup(c,profile){
 const n=feedbackNarrative(c,profile);
 return '<div class="s4-feedback-scroll" data-feedback-scroll="'+A(profile+":"+c.key)+'" tabindex="0" role="region" aria-label="'+A(feedbackLabels[c.kind]+" — texto da orientação")+'"><h3>'+E(n.lead)+'</h3>'+n.paragraphs.map(t=>'<p>'+E(t)+'</p>').join("")+'</div>';
}
function feedbackMarkup(cards,profile,remind=false){
 const unread=feedbackUnread(cards,profile),current=cards.find(c=>c.key===mentorFeedbackSelection)||unread[0]||cards[0],index=cards.indexOf(current);
 if(!current)return '<details class="s4-feedback-center"><summary><span class="s4-feedback-heading">'+bossRobot(profile)+'<span><strong>Minhas orientações</strong><small>Nenhuma orientação nova</small></span></span></summary><p class="note s4-feedback-empty">Não há novos pontos a tratar neste momento.</p></details>';
 const read=feedbackIsRead(current,profile),count=unread.length,ids=c=>A(JSON.stringify(feedbackIds(profile,c)));
 return '<details class="s4-feedback-center" '+(mentorFeedbackOpen?"open":"")+'><summary><span class="s4-feedback-heading">'+bossRobot(profile)+'<span><strong>Minhas orientações</strong><small data-feedback-count>'+cards.length+' orientaç'+(cards.length===1?"ão":"ões")+(count?" · "+count+" não consultada(s)":"")+'</small></span></span></summary><div class="s4-feedback-content">'+(remind?'<p class="note s4-feedback-reminder">'+E(consultationMessage(profile))+'</p>':"")+'<div class="s4-feedback-tabs" aria-label="Selecionar orientação">'+cards.map((c,j)=>'<button type="button" class="btn small ghost s4-feedback-tab" data-s4="mentorFeedbackSelect" data-key="'+A(c.key)+'" data-feedback-ids="'+ids(c)+'" data-feedback-label="'+A(c.title)+'" aria-label="'+A(c.title+(feedbackIsRead(c,profile)?"":" — não consultada"))+'" aria-pressed="'+(j===index)+'">'+(j+1)+(feedbackIsRead(c,profile)?"":'<span class="s4-feedback-unread" aria-hidden="true"></span>')+'</button>').join("")+'</div><article class="s4-feedback-speech" data-kind="'+A(current.kind)+'" data-feedback-ids="'+ids(current)+'" aria-live="polite"><div class="s4-feedback-category">'+E(feedbackLabels[current.kind])+'</div>'+feedbackNarrativeMarkup(current,profile)+'</article><div class="s4-feedback-controls"><button type="button" class="btn small ghost" data-s4="mentorFeedbackSelect" data-key="'+A(cards[index-1]?.key||"")+'" '+(index===0?"disabled":"")+' aria-label="Orientação anterior">←</button><small>'+String(index+1)+' de '+cards.length+'</small><button type="button" class="btn small ghost" data-s4="mentorFeedbackSelect" data-key="'+A(cards[index+1]?.key||"")+'" '+(index===cards.length-1?"disabled":"")+' aria-label="Próxima orientação">→</button><span class="s4-feedback-read" data-feedback-status>'+ (read?"Consultada":"Não consultada")+'</span></div></div></details>';
}
function idsFrom(node){try{const a=JSON.parse(node?.dataset?.feedbackIds||"[]");return Array.isArray(a)?a.filter(v=>typeof v==="string"):[];}catch{return [];}}
function refreshFeedbackStatus(host){
 if(!host)return;
 const tabs=[...host.querySelectorAll(".s4-feedback-tab")],seen=ev.mentor.feedbackRead||{};
 let unread=0;
 for(const tab of tabs){const read=idsFrom(tab).every(id=>!!seen[id]);if(!read)unread++;else tab.querySelector(".s4-feedback-unread")?.remove();tab.setAttribute("aria-label",(tab.dataset.feedbackLabel||"Orientação")+(read?"":" — não consultada"));}
 const count=host.querySelector("[data-feedback-count]"),speech=host.querySelector(".s4-feedback-speech"),status=host.querySelector("[data-feedback-status]");
 if(count)count.textContent=tabs.length+" orientaç"+(tabs.length===1?"ão":"ões")+(unread?" · "+unread+" não consultada(s)":"");
 if(status)status.textContent=idsFrom(speech).every(id=>!!seen[id])?"Consultada":"Não consultada";
}
function consultFeedback(host,ids){
 const previous=ev.mentor.feedbackRead;
 if(!recordFeedbackRead(ids,now()))return;
 if(C.save()===false){ev.mentor.feedbackRead=previous;return;}
 refreshFeedbackStatus(host);updateSilentDots();
}
function refreshFeedback(host,key,mark=false){
 if(!host||ev.settings.mentorEnabled===false)return;
 const profile=mentorTone(),cards=feedbackCards(mentorVisualData(),profile),selected=cards.find(c=>c.key===key);
 if(!selected)return;
 mentorFeedbackSelection=key;mentorFeedbackOpen=true;mentorFeedbackScroll.delete(profile+":"+key);
 const remind=consultationDue()&&feedbackUnread(cards,profile).some(c=>c.kind!=="neutral");
 if(mark)consultFeedback(host,feedbackIds(profile,selected));
 host.outerHTML=feedbackMarkup(cards,profile,remind);
 const next=document.querySelector?.("#s4-mentor-quick .s4-feedback-center")||document.querySelector?.("#view .s4-feedback-center");
 next?.querySelector?.('.s4-feedback-tab[aria-pressed="true"]')?.focus?.({preventScroll:true});
 observeConsultations();
}
function scientificFoundations(){
 const sources=[
 ["Howard et al. (2021)","Student Motivation and Associated Outcomes: A Meta-Analysis From Self-Determination Theory","https://doi.org/10.1177/1745691620966789","Motivação autônoma e valor pessoal se associam a resultados favoráveis; pressão interna pode coexistir com mal-estar."],
 ["Leach e Cidam (2015)","When is shame linked to constructive approach orientation? A meta-analysis","https://doi.org/10.1037/pspa0000037","Vergonha pode se relacionar a respostas construtivas quando a falha é percebida como reparável; isso não valida humilhação deliberada."],
 ["Breines e Chen (2012)","Self-compassion increases self-improvement motivation","https://doi.org/10.1177/0146167212445599","A autocompaixão após falhas pode favorecer a motivação para melhorar."],
 ["Putwain e Remedios (2014)","The scare tactic: do fear appeals predict motivation and exam scores?","https://doi.org/10.1037/spq0000048","Ameaças frequentes percebidas como ameaçadoras se associaram a menor motivação autodeterminada e desempenho."],
 ["Bureau et al. (2022)","Pathways to Student Motivation: A Meta-Analysis of Antecedents of Autonomous and Controlled Motivations","https://doi.org/10.3102/00346543211042426","Investiga autonomia, competência e apoio à motivação estudantil."]
 ];
 return '<section class="card pref-card s4-scientific-foundations"><div class="card-head"><h2>Fundamentação científica e comportamental</h2></div><p class="note">Estudos sobre motivação, disciplina, confronto e recuperação. As publicações informam a concepção dos orientadores, mas não validam o aplicativo, suas avaliações ou a eficácia da humilhação.</p><details class="pref-details"><summary>Artigos e referências</summary><div class="pref-detail-body">'+sources.map(([author,title,url,summary])=>'<article><strong>'+E(author)+'</strong><p><a href="'+A(url)+'" target="_blank" rel="noopener noreferrer">'+E(title)+'</a></p><p class="note">'+E(summary)+'</p></article>').join("")+'</div></details></section>';
}
function mentorPanel(){
 if(ev.settings.mentorEnabled===false)return '<section class="card"><h2>Orientador desativado</h2><p class="note">Suas estatísticas continuam disponíveis. Você pode reativar a análise nas preferências abaixo.</p></section>';
 const d=mentorVisualData(),x=d.current,tone=mentorTone(),score=x.score;rememberQuote(d.phraseSource,today(),"overall",d.phraseSource.group);
 const display=score===null?"—":String(score);
 const trend=x.load.kind==="growth"?"Ritmo em evolução":x.load.kind==="drop"?"Ritmo em redução":x.load.kind==="sustain"?"Ritmo estável":"Histórico completo";
 const trendTone=x.load.kind==="growth"?"good":x.load.kind==="drop"?"bad":"neutral";
 const feedback=feedbackCards(d,tone);
 const target=mentorDraftTarget===null?ev.mentor.goal?.weekStart===add(periodStart("week",today()),7)?ev.mentor.goal.target:d.proposal??60:mentorDraftTarget;
 const goal=ev.mentor.goal,finished=goal&&goal.weekEnd<today(),goalResult=goal&&finished?withProfile(goal.profile,()=>mentorWeek(goal.weekStart,null,false,false)):null;
 const oldGoal=goal&&(goal.scoringVersion!==5||goal.profile!==mentorTone());const goalState=oldGoal?"Compromisso da avaliação anterior":goalResult&&goalResult.score!==null&&!goalResult.provisional?(goalResult.score>=goal.target?"Meta cumprida":"Meta não cumprida"):"Ainda sem resultado conclusivo";
 return '<section class="card evo-mentor-section evo-boss" data-boss="'+A(tone)+'"><div class="evo-boss-head"><span class="overline">'+bossIdentity(mentorTone())+'</span></div>'+
 '<div class="evo-boss-diagnosis"><div class="evo-boss-score '+d.stateTone+'"><small>'+(evaluationMode()==="historical"?"MÉDIA HISTÓRICA":tone==="hard"?"BALANÇO OPERACIONAL":"NOTA GERAL")+'</small><strong>'+display+'<span>/100</span></strong><b>'+E(d.grade)+'</b></div><div class="evo-boss-verdict"><span class="evo-boss-trend '+trendTone+'">'+E(trend)+'</span><h2>'+E(d.heading)+'</h2></div></div>'+
 feedbackMarkup(feedback,tone,consultationDue()&&feedbackUnread(feedback,tone).some(c=>c.kind!=="neutral"))+
 '<figure class="evo-mentor-phrase"><blockquote>'+E(d.phrase)+'</blockquote><figcaption>'+(d.phraseSource.url?'<a href="'+A(d.phraseSource.url)+'" target="_blank" rel="noopener noreferrer">'+E(d.phraseSource.author)+'</a>':E(d.phraseSource.author))+(d.phraseSource.translation?' · tradução livre':'')+'</figcaption></figure>'+
 '<div class="evo-boss-grid">'+
 mentorConsultPanel()+mentorWeeklyPanel(d.weekly)+
 '<details class="evo-boss-tile"><summary><span>▥</span><strong>Notas semanais</strong><small>Últimas 6 semanas</small></summary><div class="evo-boss-tile-body">'+mentorTrendGraph(d)+'</div></details>'+
 '<details class="evo-boss-tile"><summary><span>◎</span><strong>Meta da semana</strong><small>Negociar com o chefe</small></summary><div class="evo-boss-tile-body"><p class="note">Proposta para a próxima semana: '+(d.proposal===null?"sem histórico comparável ainda":d.proposal+"% de execução")+'. Você pode escolher uma meta menor ou maior.</p><label class="evo-boss-target-label" for="s4-mentor-target">Sua meta <strong id="s4-mentor-target-value">'+target+'%</strong></label><div class="evo-boss-target-control"><input type="range" id="s4-mentor-target" min="0" max="100" step="1" value="'+target+'" style="--mentor-progress:'+target+'%" aria-valuetext="'+target+'%"><div class="evo-boss-target-scale" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div></div><p class="note">Escolha um compromisso realista para a próxima semana.</p><button class="btn primary small" data-s4="mentorAcceptGoal">Assumir compromisso</button>'+
 (goal?'<div class="evo-boss-commitment"><strong>Compromisso registrado: '+goal.target+'%</strong><small>Semana de '+E(fmt(goal.weekStart,false))+' a '+E(fmt(goal.weekEnd,false))+'</small><p>'+E(finished?"Prestação de contas: "+goalState+(!oldGoal&&goalResult?.score!=null?" · avaliação "+goalResult.score+"%.":"."):"O chefe vai conferir este compromisso depois do prazo.")+'</p></div>':"")+
 '</div></details>'+
 '</div>'+
 '<div class="evo-boss-bottom"><button class="btn small ghost" data-s4="mentorStats">▥ Consultar estatísticas completas</button></div>'+bossSuggestion()+'</section>';
}

function metric(label,value,subtitle){return '<div class="metric-card"><span>'+E(label)+'</span><strong>'+E(value)+'</strong>'+(subtitle?'<small>'+E(subtitle)+'</small>':"")+'</div>';}
function percent(value,total){return total?Math.round(value/total*100)+"%":"—";}
function dayReview(date){
 const snap=correctedSnapshot(ev.closed[date]||capture(date)),n=dailyCounts(snap),closed=isClosed(date),remaining=pendingDates(date);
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
 content+=visualSummary(snap,closed)+(closed?coachingDetails(snap):"");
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
 const old=x.mode==="rolling"?add(x.from,-(statsLengths[x.kind]||7)):x.kind==="week"?add(x.from,-7):x.kind==="month"?iso(new Date(parse(x.from).getFullYear(),parse(x.from).getMonth()-1,1,12)):(Number(x.from.slice(0,4))-1)+"-01-01";
 if(old<first())return "";
 const prior=x.mode==="rolling"?periodData(x.kind,old,true,{from:old,to:add(x.from,-1)}):periodData(x.kind,old);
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
 const selected=x.includeRest===false?x.days.filter(d=>!d.rest):x.days,map=new Map(selected.map(d=>[d.date,d])),restDates=new Set(x.includeRest===false?x.days.filter(d=>d.rest).map(d=>d.date):[]),points=[],end=x.to>today()?today():x.to;if(x.from>end)return points;
 const monthly=x.kind==="year"||((x.kind==="all"||x.kind==="custom")&&(new Date(end+"T12:00:00Z")-new Date(x.from+"T12:00:00Z"))/86400000>92);
 if(monthly){const buckets=new Map();for(const row of selected){if(row.date<x.from||row.date>end)continue;const key=row.date.slice(0,7);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(row);}
 let key=x.from.slice(0,7);while(key<=end.slice(0,7)){const rows=buckets.get(key)||[],known=rows.filter(d=>d.studyKnown);points.push({label:key.slice(5)+"/"+key.slice(0,4),value:known.length?known.reduce((a,d)=>a+d.studyMin,0)/60:null,planned:rows.some(d=>d.studyPlannedMin!=null)?rows.reduce((a,d)=>a+Number(d.studyPlannedMin||0),0)/60:null});const y=Number(key.slice(0,4)),m=Number(key.slice(5));key=(m===12?y+1:y)+"-"+String(m===12?1:m+1).padStart(2,"0");}
 }else for(let d=x.from;d<=end;d=add(d,1)){if(restDates.has(d))continue;const v=map.get(d);points.push({label:d.slice(8)+"/"+d.slice(5,7),value:v?.studyKnown?v.studyMin/60:null,planned:v?.studyPlannedMin==null?null:v.studyPlannedMin/60,rest:!!v?.rest});}return points;
}
// Shape-preserving cubic interpolation for display only. No values are added to the series.
function studyCurvePaths(pts,key,xpos,ypos){
 const nodes=pts.map((p,i)=>({i,x:xpos(i),y:ypos(Number.isFinite(p[key])?p[key]:0)}));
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
  path+=curve;
 }
 return {path,bridge};
}
function studyTrendChart(x,comparison=false){
 const pts=timeSeries(x),known=pts.some(p=>p.value!==null),planned=comparison&&pts.some(p=>p.planned!==null);
 if(!pts.length)return '<p class="note">Nenhum dia neste intervalo.</p>';
 const peak=Math.max(0,...pts.flatMap(p=>[p.value??0,comparison?(p.planned??0):0])),step=Math.max(.5,Math.ceil(peak/4)),max=step*4,left=47,right=675,top=20,bottom=172;
 const xpos=i=>pts.length===1?(left+right)/2:left+i*(right-left)/Math.max(1,pts.length-1),ypos=v=>bottom-v/max*(bottom-top);
 const labelHours=v=>v===null?"Sem registro":minutes(Math.round(v*60));
 let svg='<svg class="orb-study-trend" viewBox="0 0 700 210" role="img" aria-label="Evolução do tempo de estudo">';
 for(let i=0;i<=4;i++){const val=step*i,y=ypos(val);svg+='<line x1="'+left+'" x2="'+right+'" y1="'+y+'" y2="'+y+'" class="orb-chart-grid"/><text x="'+(left-8)+'" y="'+(y+4)+'" text-anchor="end">'+E(String(val).replace(".",","))+'h</text>';}
 svg+='<path d="M'+left+' '+top+'V'+bottom+'H'+right+'" class="orb-chart-axis"/>';
 for(const [key,klass] of (comparison?[["planned","planned"],["value","actual"]]:[["value","actual"]])){
  const {path}=studyCurvePaths(pts,key,xpos,ypos),single=pts.length===1?"M"+left+" "+ypos(pts[0][key]??0)+"H"+right:path;
  if(single)svg+='<path d="'+single+'" class="orb-chart-line '+klass+'"/>';
  pts.forEach((p,i)=>{if(p[key]!==null)svg+='<circle cx="'+xpos(i)+'" cy="'+ypos(p[key])+'" r="'+(pts.length>16?2:3)+'" class="orb-chart-point '+klass+'"/>';});
 }
 const stride=Math.max(1,Math.ceil((pts.length-1)/6));
 pts.forEach((p,i)=>{if(i===0||i===pts.length-1||(i%stride===0&&pts.length-1-i>=stride*.65))svg+='<text x="'+xpos(i)+'" y="194" text-anchor="middle">'+E(p.label)+'</text>';});
 const span=pts.length>1?(right-left)/(pts.length-1):right-left;
 pts.forEach((p,i)=>{
  const px=xpos(i),start=pts.length===1?left:Math.max(left,px-span/2),end=pts.length===1?right:Math.min(right,px+span/2),tx=Math.max(left,Math.min(right-185,px-92));
  const desc=p.label+(p.rest?" · Descanso":"")+" · Realizado: "+labelHours(p.value)+(comparison?" · Planejado: "+labelHours(p.planned):"");
  svg+='<g class="orb-chart-hit" tabindex="0" role="img" aria-label="'+E(desc)+'"><rect class="orb-chart-hitbox" x="'+start+'" y="'+top+'" width="'+Math.max(1,end-start)+'" height="'+(bottom-top)+'"/><g class="orb-chart-tooltip" pointer-events="none"><line x1="'+px+'" x2="'+px+'" y1="'+top+'" y2="'+bottom+'" class="orb-chart-crosshair"/><rect x="'+tx+'" y="24" width="185" height="64" rx="8"/><text x="'+(tx+10)+'" y="40">'+E(p.label)+'</text><text class="actual" x="'+(tx+10)+'" y="59">Realizado: '+E(labelHours(p.value))+'</text>'+(comparison?'<text class="planned" x="'+(tx+10)+'" y="77">Planejado: '+E(labelHours(p.planned))+'</text>':"")+'</g></g>';
 });
 return '<div class="orb-chart-legend"><span class="actual">Realizado</span>'+(comparison?'<span class="planned">Planejado</span>':"")+'</div>'+svg+'</svg><p class="note">'+(!known?"Ainda não há tempo de estudo registrado. ":"")+'Períodos sem registro aparecem na linha de base.</p>';
}
function overviewPeriod(x){
 const n=x.count,rate=focusRate(n),source=x.final?"Relatório definitivo":"Análise provisória",noData=x.days.length===0;
 let html='<div class="row-between"><div><div class="overline">EVOLUÇÃO · '+E(source.toUpperCase())+'</div><h2 style="margin:7px 0">'+E(fmt(x.from,false))+' — '+E(fmt(x.to,false))+'</h2></div><div class="row">'+C.tag(x.final?"Consolidado":"Provisório",x.final?"good":"warn")+'</div></div>';
 if(noData)return html+'<section class="card evo-period-chart"><div class="card-head"><h2>Evolução do tempo de estudo</h2></div>'+studyTrendChart(x)+'</section>';
 if(!x.final)html+='<p class="note">Período em andamento ou com registros ainda não finalizados.</p>';
 html+='<div class="metrics-grid">'+metric("Compromissos",rate==null?"—":rate+"",n.doneFocus+" de "+n.focus+" focos concluídos")+metric("Horas reais de estudo",n.knownStudyMinutes?minutes(n.studyActualMin):"—",n.daysWithStudy+" dias com registro")+metric("Sessões concluídas",String(n.studiesDone),n.daysWithStudy+" dias com tempo registrado")+metric("Descansos",n.rest+" planejado(s)",n.unplannedPauses+" pausa(s) extraordinária(s)")+'</div>';
 const until=x.to>today()?today():x.to;
 const gradeFrom=x.from<first()?first():x.from,calendarWeek=period==="week"&&x.mode==="calendar";
 if(gradeFrom<=until){const data=mentorRows(gradeFrom,until),grade=calendarWeek?mentorWeek(referenceDate,null,true).score:periodGrade(gradeFrom,until,data.rows,data.open,period==="day"?"day":"custom");html+='<section class="card"><div class="row-between"><h2>'+(calendarWeek?"Nota semanal":period==="day"?(data.open.has(x.from)?"Nota diária provisória":"Nota diária"):"Média das notas diárias")+'</h2><strong>'+(grade==null?"—":grade+"/100")+'</strong></div><small class="note">Avaliação independente da nota geral do Orientador.</small></section>';}
 html+=mentorActivitySummary(x);
 html+=previousComparison(x);
 html+='<section class="card evo-period-chart"><div class="card-head"><h2>Evolução do tempo de estudo</h2></div>'+studyTrendChart(x)+'</section>';
 
 if(ev.milestones.length)html+='<section class="card"><div class="card-head"><h2>Conquistas reais</h2></div><div class="evo-achievements">'+ev.milestones.slice(-5).reverse().map(m=>'<div class="evo-achievement"><span aria-hidden="true">✦</span><div><strong>'+E(m.title)+'</strong><small>Concedida uma única vez, com base em fechamentos completos de focos.</small></div></div>').join("")+'</div></section>';

 html+='<details class="card evo-extra"><summary>Mais indicadores</summary><div class="evo-rows">'+
 reportRow("Sessões concluídas",String(n.studiesDone))+
 reportRow("Média por dia",(()=>{const days=x.days.filter(d=>d.studyKnown&&(x.includeRest!==false||!d.rest));return days.length?minutes(days.reduce((sum,d)=>sum+d.studyMin,0)/days.length):"—";})())+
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
 (enabled?'<div class="s4-mentor-hero" style="--boss-color:'+bossColors[mentorTone()]+'"><div class="s4-current-boss">'+'<button type="button" class="s4-boss-trigger" data-s4="bossPicker" aria-label="Alterar orientador" style="--boss-color:'+bossColors[mentorTone()]+'">'+bossRobot(mentorTone())+'<span class="s4-mentor-identity-copy"><small>Seu orientador</small><strong>'+E(bossNames[mentorTone()])+'</strong><span>'+E(bossIntro[mentorTone()][0])+'</span><small class="s4-mentor-change">Alterar orientador ›</small></span></button>'+'</div><details class="s4-hero-intro"><summary>Conheça meu método</summary><p>'+E(bossIntro[mentorTone()][1])+'</p></details></div>'+mentorBackstage()+seasonalMentor()+'<div class="s4-mentor-settings"><h3>Acompanhamento</h3>'+C.prefRow("Sugestões de personalidade",C.prefSwitch("s4-bossSuggestions","Sugestões de personalidade",ev.settings.bossSuggestions!==false))+(hardActive()?'<details class="pref-details"><summary>Efeitos do Implacável</summary><div class="pref-detail-body">'+C.prefRow("Ambientação do Implacável",C.prefSelect("s4-bossAmbient",[["normal","Normal"],["subtle","Destaque discreto"],["red","Destaque localizado"]],ev.settings.bossAmbient||"red","Ambientação do Implacável"))+C.prefRow("Efeitos especiais",C.prefSwitch("s4-bossEffects","Efeitos especiais",ev.settings.bossEffects!==false))+C.prefRow("Som de ativação",C.prefSwitch("s4-bossSound","Som de ativação",ev.settings.bossSound!==false))+C.prefRow("Trilha durante o estudo",C.prefSwitch("s4-bossTrack","Trilha durante o estudo",ev.settings.bossTrack===true))+C.prefRow("Sons de intervenção",C.prefSwitch("s4-bossInterventionSound","Sons de intervenção",ev.settings.bossInterventionSound!==false))+'</div></details>':"")+(hardActive()&&bossOperation()?'<p class="note">Compromisso Implacável até '+E(fmt(bossOperation().end,false))+'. <button class="btn small ghost" data-s4="bossLeavePrompt">Encerrar</button></p>':"")+bossSuggestion()+
 '<details class="pref-details"><summary>Avaliações avançadas</summary><div class="pref-detail-body"><div class="s4-mode-options">'+[["current","Perspectiva atual","Veja seu histórico pela perspectiva do Orientador atual."],["historical","Perspectiva histórica","Conserva as avaliações originais de cada época."]].map(([id,title,desc])=>'<button type="button" class="s4-mode-option" data-s4="evaluationMode" data-mode="'+id+'" aria-pressed="'+(evaluationMode()===id)+'"><strong>'+title+'</strong><small>'+desc+'</small></button>').join("")+'</div></div></details>'+C.prefRow("Avisos discretos",C.prefSwitch("s4-mentor-notices","Avisos discretos",notices))+
 (notices?C.prefRow("Frequência",C.prefSelect("s4-mentor-interval",[3,7,14,30].map(n=>[n,n+" dias"]),Number(ev.settings.mentorInterval||7),"Frequência")):"")+"</div>":"")+
 C.prefRow("Lembretes de estatísticas",C.prefSwitch("s4-reminders","Lembretes de estatísticas",ev.settings.reminders!==false))+storyAdvanced()+'</section>';
}
function viewEvolution(){
 const heading='<div class="hero-row"><div><h1>'+ (evolutionSection==="mentor"?"Orientador":evolutionSection==="timing"?"Cronômetro":"Estatísticas")+'</h1></div><button class="btn small" data-s4="reviewDate" data-date="'+A(state.date)+'">Fechar dia</button></div>';
 if(evolutionSection==="mentor")return heading+mentorPanel().replace("nas preferências abaixo.","em Preferências → Orientador.");
 if(evolutionSection==="timing")return heading;
 const current=statsData(period,referenceDate),prefs=statsPrefs(),fixed=period==="all"||period==="custom",range=statsBounds("custom",today(),prefs.mode,prefs);
 const options='<details class="evo-stats-options"><summary aria-label="Configurar intervalo" title="Configurar intervalo">⚙</summary><div class="evo-stats-options-body">'+C.prefRow("Período",C.prefSelect("s4-stats-mode",[["rolling","Últimos dias"],["calendar","Calendário"]],prefs.mode,"Período"))+C.prefRow("Dias de descanso",C.prefSelect("s4-stats-rest",[["include","Exibir"],["exclude","Ignorar"]],prefs.includeRest?"include":"exclude","Dias de descanso"))+'<form id="s4-stats-range"><label>De<input type="date" name="from" min="'+A(first())+'" max="'+A(today())+'" value="'+A(range.from)+'" required></label><label>Até<input type="date" name="to" min="'+A(first())+'" max="'+A(today())+'" value="'+A(range.to)+'" required></label><button class="btn small" type="submit">Aplicar intervalo</button></form></div></details>';
 return heading+'<section class="card evo-boss-stat-panel" id="evo-boss-statistics"><div class="evo-statistics-area">'+
 '<div class="evo-toolbar"><div class="tab-line">'+[["day","Dia"],["week","Semana"],["month","Mês"],["quarter","Trimestre"],["year","Ano"],["all","Geral"],...(period==="custom"?[["custom","Personalizado"]]:[])].map(([key,label])=>'<button class="tab '+(period===key?"active":"")+'" data-s4="period" data-period="'+key+'">'+label+'</button>').join("")+'</div><div class="row"><button class="btn small ghost" data-s4="prevPeriod"'+(fixed||referenceDate<=first()?' disabled':'')+' aria-label="Período anterior">‹</button><button class="btn small" data-s4="currentPeriod">Atual</button><button class="btn small ghost" data-s4="nextPeriod"'+(fixed||referenceDate>=today()?' disabled':'')+' aria-label="Próximo período">›</button>'+options+'</div></div>'+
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
 const date=state.date,closed=correctedSnapshot(ev.closed[date]),pending=pendingDates();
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
 return upper+base+remind+miniWeek;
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
 const snapshot=correctedSnapshot(ev.closed[state.date]);
 if(!snapshot)return base;
 return firstSection.replace(/<button[^>]*data-s2="pause"[^>]*>[\s\S]*?<\/button>/g,"")+'<section class="card"><div class="card-head"><h2>Dia finalizado · somente leitura</h2><button class="btn small" data-s4="reviewDate" data-date="'+A(state.date)+'">Ver relatório</button></div><p class="note">Planejamento e resultados preservados no momento do fechamento.</p><div class="review-lines">'+snapshot.activities.map(x=>reviewLine(x.title,x.status,x.estimatedMin,x.actualMin)).join("")+snapshot.studies.map(x=>reviewLine(x.discipline,x.status,x.plannedMin,x.actualMin)).join("")+'</div></section>';
}
function decorate(route,base){
 const backstageArea=backstageSection(route);
 if(backstageArea==="about")return base+scientificFoundations()+aboutBackstage();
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
function goView(section="mentor"){evolutionSection=section;if(section==="stats"){period=statsPrefs().period;referenceDate=today();}else if(section!=="timing"){referenceDate=today();}if(section==="mentor")markViewed();else if(section==="stats"){ev.lastStatsView=now();C.save();}C.go("evolucao");}
function confirmSubmit(data){
 if(!data.has("reviewed"))throw Error("Confirme a revisão dos registros.");
 const date=String(data.get("date")||"");
 finalize(date);
 showFinishedFeedback([date]);window.OrbitaStage7?.inspect?.playEffect?.("day");
}
const actions={
 backstageRevealAll(){if(C.preferenceSection==="about"&&backstagePlayback?.finish)backstagePlayback.finish();},
 historyDetail(b){openHistoryDetail(b.dataset.date,b.dataset.id);},
 historyFilters(b){historyFiltersOpen=!historyFiltersOpen;const el=$("s4-history-filters");if(el)el.hidden=!historyFiltersOpen;b.setAttribute("aria-expanded",String(historyFiltersOpen));},
 historyClear(){historyFilters=historyDefaults();correctionFilter="all";correctionQuery="";correctionPage=0;C.render();const el=document.querySelector?.(".s4-correction-panel");if(el)el.open=true;},
 correctionEdit(b){correctionModal(b.dataset.date,b.dataset.id);},correctionPage(b){correctionPage=Math.max(0,correctionPage+Number(b.dataset.step||0));refreshCorrections();},
 correctionUndo(b){C.openModal("Desfazer retificação",'<p>A duração original voltará a ser utilizada nas consultas.</p>','<button class="btn ghost" data-action="closeModal">Cancelar</button><button class="btn primary" data-s4="correctionUndoConfirm" data-date="'+A(b.dataset.date)+'" data-id="'+A(b.dataset.id)+'">Confirmar</button>');},
 correctionUndoConfirm(b){writeStudyCorrection(b.dataset.date,b.dataset.id,null,"undo",true);C.closeModal();C.render();const el=document.querySelector?.(".s4-correction-panel");if(el)el.open=true;C.notify("Duração original restaurada.");},
 seasonalStar(b){seasonalSetLabel(b,seasonalLabelState===0?1:0);},seasonalExpand(b){seasonalSetLabel(b,2);},seasonalClose(b){seasonalSetLabel(b,0);},
 seasonalSaved(b){if(!seasonalSettingsOpen())return;const item=seasonalOccasions().find(x=>x.id===b.dataset.key);if(item)seasonalEdit(item.id,item.label,item.theme);},
 seasonalReset(){if(!seasonalSettingsOpen())return;const p=state.settings?.seasonal;if(p?.occasions&&seasonalEditingKey){delete p.occasions[seasonalEditingKey];C.save();}C.closeModal();C.render();seasonalKeepOpen();},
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
 coachingReason(b){const day=b.dataset.date,reason=b.dataset.reason;if(!ev.closed[day]||!Object.hasOwn(coachingReasons,reason))return;ev.mentor.coachingReasons||={};ev.mentor.coachingReasons[day]={reason,at:now()};C.save();for(const button of b.closest?.("[data-coaching-reason]")?.querySelectorAll("button")||[])button.setAttribute("aria-pressed",String(button.dataset.reason===reason));C.notify("Contexto registrado.");},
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
  markViewed();C.render();C.openModal("Conversar com Orientador",'<div id="s4-mentor-quick">'+mentorPanel()+'</div>');observeConsultations();
 },
 mentorFeedbackSelect(b){refreshFeedback(b.closest(".s4-feedback-center"),b.dataset.key,true);},

 mentorStats(){if(document.getElementById?.("s4-mentor-quick"))C.closeModal();goView("stats");},
 mentorAcceptGoal(){const d=mentorVisualData(),target=Number(mentorDraftTarget===null?ev.mentor.goal?.weekStart===add(periodStart("week",today()),7)?ev.mentor.goal.target:d.proposal??60:mentorDraftTarget);if(!Number.isInteger(target)||target<0||target>100)return C.notify("Meta inválida.");const start=add(periodStart("week",today()),7);const priorGoal=ev.mentor.goal,priorHistory=ev.mentor.goalHistory;const changed=recordCommitment({target,weekStart:start,weekEnd:add(start,6),createdAt:now(),suggested:d.proposal,baseline:d.previous.score,scoringVersion:5,profile:mentorTone()});mentorDraftTarget=target;if(changed&&C.save()===false){ev.mentor.goal=priorGoal;ev.mentor.goalHistory=priorHistory;return C.notify("Não foi possível salvar o compromisso.");}C.render();C.notify("Compromisso semanal registrado. O Orientador vai cobrar o resultado.");const quick=document.getElementById?.("s4-mentor-quick");if(quick)quick.innerHTML=mentorPanel();},
 mentorOptions(){mentorOptionsOpen=!mentorOptionsOpen;C.render()},
 mentorSnooze(b){const min=Number(b.dataset.min);if(![10,15,1440].includes(min))return;const until=min===1440?new Date(new Date().setHours(23,59,59,999)):new Date(Date.now()+min*60000);ev.mentor.snoozeUntil=until.toISOString();ev.mentor.lastDelivery=now();mentorOptionsOpen=false;C.save();C.render()},
 mentorDismiss(){ev.mentor.lastDelivery=now();mentorOptionsOpen=false;C.save();C.render()},
 mentorDisableNotices(){ev.settings.mentorNotices=false;mentorOptionsOpen=false;C.save();C.render()},
 period(b){if(!statsKinds.includes(b.dataset.period))return;statsExpanded=true;period=b.dataset.period;statsSave({period});C.render()},
 prevPeriod(){statsExpanded=true;statsShift(-1)},
 nextPeriod(){statsExpanded=true;statsShift(1)},
 currentPeriod(){statsExpanded=true;referenceDate=today();C.render()},
 dismissReminder(){ev.lastReminderDismissed=now();C.save();C.render()},
 disableReminder(){ev.settings.reminders=false;C.save();C.render()}
};
document.addEventListener("toggle",event=>{const n=event.target;if(n?.matches?.(".s4-feedback-center")){mentorFeedbackOpen=n.open;if(n.open)observeConsultations();return;}if(!n?.matches?.(".s4-history-conversation[data-story-history]"))return;const host=n.querySelector(".s4-history-content"),r=backstageState().stories?.[n.dataset.storyHistory];if(host)host.innerHTML=n.open&&r?backstageChat(r.lines,"history-"+n.dataset.storyHistory,{caption:r.caption}):"";},true);
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopBackstagePlayback();else if(backstageRoute==="about")startBackstagePlayback("configuracoes");});
document.addEventListener("click",event=>{
 const b=event.target.closest("[data-s4]");if(!b)return;
 event.preventDefault();try{actions[b.dataset.s4]?.(b);}catch(err){C.notify(err.message||"Erro ao consultar dados.");}
});
document.addEventListener("input",event=>{if(event.target?.id==="s4-correction-query"){correctionQuery=event.target.value;correctionPage=0;refreshCorrections();}});
document.addEventListener("submit",event=>{
 if((event.target?.getAttribute?.("id")||event.target?.id)==="s4-correction-form"){event.preventDefault();try{const d=new FormData(event.target),reason=String(d.get("reason")),h=Number(d.get("hours")),m=Number(d.get("minutes")),date=String(d.get("date")||""),sessionId=String(d.get("sessionId")||d.get("id")||"");if(!d.has("confirmed")||!sessionId||reason!=="unknown"&&(!d.has("hours")||!d.has("minutes")||String(d.get("hours")).trim()===""||String(d.get("minutes")).trim()===""||!Number.isInteger(h)||!Number.isInteger(m)||h<0||h>24||m<0||m>59))throw Error("Confira a duração e a confirmação.");const saved=writeStudyCorrection(date,sessionId,reason==="unknown"?null:h*60+m,reason);if(studyCorrection(date,sessionId)?.id!==saved.id)throw Error("Não foi possível confirmar a retificação.");C.closeModal();C.render();const el=document.querySelector?.(".s4-correction-panel");if(el)el.open=true;C.notify("Registro retificado.");}catch(err){C.notify(err.message||"Não foi possível salvar a correção.");}return;}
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
document.addEventListener("submit",event=>{if(event.target?.id!=="s4-stats-range")return;event.preventDefault();const from=event.target.elements.from.value,to=event.target.elements.to.value;if(!validDate(from)||!validDate(to)||from<first()||from>to||to>today())return C.notify("Selecione um intervalo válido.");period="custom";statsSave({period,from,to});C.render();});
document.addEventListener("change",event=>{
 const hk=event.target?.dataset?.s4HistoryFilter;if(hk&&Object.hasOwn(historyFilters,hk)){historyFilters[hk]=event.target.value;correctionPage=0;refreshCorrections();return;}
 if(event.target.id==="s4-correction-filter"){correctionFilter=event.target.value;correctionPage=0;refreshCorrections();return;}
 if(event.target.id==="s4-correction-reason"){const el=$("s4-correction-duration"),hidden=event.target.value==="unknown";if(el){el.hidden=hidden;for(const field of el.querySelectorAll("input")){field.disabled=hidden;field.required=!hidden;}}return;}
 if(event.target.id==="s4-stats-rest"){statsSave({includeRest:event.target.value!=="exclude"});C.render();const details=document.querySelector?.(".evo-stats-options");if(details)details.open=true;return;}
 if(event.target.id==="s4-stats-mode"){statsSave({mode:event.target.value==="calendar"?"calendar":"rolling"});C.render();const details=document.querySelector?.(".evo-stats-options");if(details)details.open=true;return;}
 const occasionId=event.target.id?.match(/^s4-occasion-(enabled|labels|theme|effects|decorations|voices|hard|zoom)$/);
 if(occasionId&&seasonalEditingKey&&seasonalSettingsOpen()&&event.target.closest?.("#modal-host")){const id=occasionId[1];if(id==="hard"&&!hardActive())return;const key=seasonalEditingKey,label=seasonalEditingLabel;if(!label)return;seasonalWrite("label",label,key);if(seasonalEditingTheme)seasonalWrite("previewTheme",seasonalEditingTheme,key);seasonalWrite(id,id==="zoom"?Number(event.target.value):event.target.checked,key);C.render();seasonalKeepOpen();const preview=document.querySelector?.("#modal-host .s4-seasonal-preview");if(preview)preview.outerHTML=seasonalPreview(label,seasonalOptions({id:key}),seasonalEditingTheme);return;}
 const seasonalId=event.target.id?.match(/^s4-seasonal-(enabled|labels|theme|effects|decorations|voices|hard|zoom|open)$/);
 if(seasonalId){if(seasonalId[1]==="hard"&&!hardActive())return;const id=seasonalId[1];seasonalWrite(id==="open"?"mode":id,id==="zoom"?Number(event.target.value):id==="open"?(event.target.checked?1:0):event.target.checked);C.render();const current=$("s4-seasonal-"+seasonalId[1]);if(current?.closest){const details=current.closest("details");if(details)details.open=true;}return;}
 if(event.target.name==="reviewed"&&event.target.form?.id==="s4-finalize"){const form=event.target.form,button=form.querySelector("button[type=submit]");if(button)button.disabled=!event.target.checked||pendingDates(form.elements.date.value).length>0;}
 if(event.target.id==="s4-mentor-enabled"){ev.settings.mentorEnabled=event.target.checked;C.save();C.render();window.OrbitaStage7?.inspect?.syncBossTrack?.();}
 if(event.target.id==="s4-mentor-notices"){ev.settings.mentorNotices=event.target.checked;C.save();C.render();}
 if(event.target.id==="s4-mentor-target")updateMentorTarget(event.target);
 if(event.target.id==="s4-bossVoice"&&mentorTone()!=="hard"&&["default","gentle","firm","strict"].includes(event.target.value)){ev.settings.bossVoice={...ev.settings.bossVoice,[mentorTone()]:event.target.value};C.save();C.render();let d=$("s4-bossVoice")?.closest?.("details");while(d){d.open=true;d=d.parentElement?.closest?.("details");}}
 if(event.target.id==="s4-tone"&&profileValid(event.target.value)){const next=event.target.value;event.target.value=mentorTone();requestBoss(next);}
 if(event.target.id==="s4-bossAmbient"&&hardActive()&&["normal","subtle","red"].includes(event.target.value)){ev.settings.bossAmbient=event.target.value;C.save();C.render();bossAppearance();}
 if(event.target.id==="s4-bossSuggestions"||(hardActive()&&["s4-bossEffects","s4-bossSound","s4-bossTrack","s4-bossInterventionSound"].includes(event.target.id))){ev.settings[event.target.id.slice(3)]=event.target.checked;C.save();C.render();window.OrbitaStage7?.inspect?.syncBossTrack?.();}
 if(event.target.id==="s4-mentor-interval"){ev.settings.mentorInterval=Number(event.target.value)||7;C.save();C.render();}
 if(event.target.id==="s4-reminders"){ev.settings.reminders=event.target.checked;C.save();C.render();}
});
function setSilentDot(node,show,label){
 const previous=node.querySelector?.(".s4-silent-dot");
 if(!show){previous?.remove?.();if(node.dataset?.s4SilentLabel!==undefined){const old=node.dataset.s4SilentLabel;old?node.setAttribute?.("aria-label",old):node.removeAttribute?.("aria-label");delete node.dataset.s4SilentLabel;}return;}
 if(!previous&&node.insertAdjacentHTML){
  if(node.dataset&&node.dataset.s4SilentLabel===undefined){node.dataset.s4SilentLabel=node.getAttribute?.("aria-label")||"";}
  node.insertAdjacentHTML("beforeend",'<span class="s4-silent-dot" aria-hidden="true"></span>');
  node.setAttribute?.("aria-label",(node.dataset?.s4SilentLabel||node.textContent?.trim()||"")+" — "+label);
 }
}
function updateSilentDots(){
 const mentor=mentorUnread(),backstage=backstageUnread();
 for(const node of document.querySelectorAll?.('[data-nav="perfil"],.orb-area-tabs [data-s4="mentorOpen"]')||[])setSilentDot(node,mentor,"Orientações não consultadas");
 for(const node of document.querySelectorAll?.('[data-nav="configuracoes"],.orb-area-tabs [data-pref-section="about"]')||[])setSilentDot(node,backstage,"Nova conversa nos bastidores");
 const badge=$("s4-mentor-top-badge");if(badge){badge.hidden=true;badge.textContent="";}
}
let consultationObserver=null;
function observeConsultations(){
 for(const n of document.querySelectorAll?.(".s4-feedback-scroll")||[]){if(n.dataset.feedbackScroll&&n.dataset.feedbackBound!=="yes"){n.dataset.feedbackBound="yes";n.scrollTop=mentorFeedbackScroll.get(n.dataset.feedbackScroll)||0;n.addEventListener("scroll",()=>mentorFeedbackScroll.set(n.dataset.feedbackScroll,n.scrollTop),{passive:true});}}
 consultationObserver?.disconnect();consultationObserver=null;
 if(typeof window.IntersectionObserver!=="function"||document.hidden)return;
 const observer=new window.IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting||entry.intersectionRatio<.35||document.hidden||!entry.target.isConnected)continue;
   const node=entry.target;
   if(node.matches(".s4-feedback-speech")){
    const host=node.closest(".s4-feedback-center");if(host?.open){consultFeedback(host,idsFrom(node));observer.unobserve(node);}
   }else{
    const chat=node.closest(".s4-backstage-panel .s4-backstage-live");
    if(chat&&C.preferenceSection==="about"&&!node.hidden&&rememberBackstageRead(chat.dataset.backstage))updateSilentDots();
    if(chat&&!node.hidden)observer.unobserve(node);
   }
  }
 },{threshold:[.35]});
 consultationObserver=observer;
 for(const node of document.querySelectorAll?.(".s4-feedback-center[open] .s4-feedback-speech,.s4-backstage-panel .s4-backstage-live [data-story-index]")||[])observer.observe(node);
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden){updateSilentDots();observeConsultations();}else consultationObserver?.disconnect();});
window.OrbitaStage4={decorate,section:()=>evolutionSection,afterRender(route){
 rememberDayContext();bossAppearance();seasonalHome(route);startBackstagePlayback(route);
 updateSilentDots();observeConsultations();
},inspect:{get model(){return ev},dayClassification,recordedStudy,extraRest,rememberDayContext,neglectedSubjects,seasonal:{dates:seasonalDates,easter:easterDate,options:seasonalOptions,conversation:seasonalConversation,home:seasonalHome,label:seasonalLabelMarkup,resetStory,storyEncounter},backstage:{daily:dailyBackstage,narrative:narrativeEpisodes,current:currentBackstage,library:backstageLibrary,visits:backstageVisits,rare:backstageRare,seasonal:seasonalScenes,picker:backstagePicker,record:storyRecord,reveal:storyReveal,delay:storyDelay,history:backstageHistory,admission:backstageAdmission,intro:bossIntro,choose:chooseBackstage,weekly:weeklyBackstage,visit:backstageVisit,chat:backstageChat,transition:transitionBackstage,section:backstageSection},bossAppearance,bossFlare,hardActive,bossRobot,comparisonRows,commandCandidate,commandEventTick,awardCommandReward,frameChoice,frameOptions,selectQuote,rememberQuote,quoteCount:()=>allMentorQuotes.length,evaluationMode,originalRating,currentRating,displayRating,periodGrade,setBoss,requestBoss,profileForDate,datedRating,bossRecurring,recommendBoss,finishBossOperation,reviewTone,visualSummary,studyCredit,dailyModel,sessionRhythm,rhythmRows,coachingObservation,chooseCoaching,rememberCoaching,rhythmGrade,narrativePace,narrativeFor,dailyMentorEvent,overallMentorEvent,trajectoryGrade,habitPattern,habitContext,studyTrend,assessTasks,mentorWeek,mentorOverall,mentorRows,mentorPeriod,restContext,mentorVisualData,mentorCommunication,weeklyStudyInsights,loadAssessment,taskAssessment,habitAssessment,capture,finalize,isClosed,dayState,dailyCounts,periodData,correctionIndex,studyCorrection,effectiveStudy,correctedSnapshot,writeStudyCorrection,correctionRows,correctionPanel,historyQuery,historyTimes,historyDetail,openHistoryDetail,statsBounds,statsData,timeSeries,studyTrendChart,pendingDates,dayHasMovement,finalizeBatch,sampleLevel,guidance,mentorAnalysis,mentorUnread,mentorUnreadCount,mentorNoticeEligible,consultationDue,groupFeedback,feedbackIds,recordFeedbackRead,feedbackNarrative,backstageUnread,rememberBackstageRead,mentorPanel,reminderEligible,lastStudyDayOfWeek,actions}};
finishBossOperation();
C.render();
})();