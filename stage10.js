/* Órbita 5.59 — Diário com folhas paginadas. */
(function(){
"use strict";
const C=window.OrbitaCore;if(!C)return;
const e=C.esc,a=C.attr,day=C.today;
const validDate=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(C.parse(d).valueOf())&&C.iso(C.parse(d))===d&&d>=C.state.firstAccess;
const validScore=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=10&&Number.isInteger(x*2);
const journal=()=>C.state.planner?.dayJournal||{};
const record=d=>journal()[d]||{};
const short=d=>d.split("-").reverse().slice(0,2).join("/");
const hours=n=>C.hoursLabel(Number(n||0)/60);
const known=x=>x!==null&&x!==undefined&&x!==""&&Number.isFinite(Number(x));
function put(d,patch){
 if(!validDate(d))throw Error("Data inválida.");
 const prev=record(d),next={...prev,...patch};
 if(next.score!=null&&(!validScore(next.score)||d>day()))throw Error("Nota inválida.");
 for(const key of ["note","comment"]){if(typeof next[key]!=="string")next[key]="";next[key]=next[key].trim().slice(0,4000);}
 if(next.score==null){delete next.score;next.comment="";}
 const p=C.state.planner,old=p.dayJournal;
 p.dayJournal={...journal()};
 if(next.note||next.score!=null||next.title||next.notes?.length)p.dayJournal[d]={...next,updatedAt:new Date().toISOString()};else delete p.dayJournal[d];
 if(C.save()===false){if(old===undefined)delete p.dayJournal;else p.dayJournal=old;throw Error("Não foi possível salvar.");}
 return record(d);
}
function days(d){return Array.from({length:7},(_,i)=>C.addDays(C.firstDayOfWeek(d),i));}
function rowsOn(d){return window.OrbitaStage2?.inspect?.allOn(d)||[];}
function weekly(d){
 return days(d).map(date=>{
  const av=C.state.evolution?.closed?.[date]?.availability||C.resolveAvailability(date);
  const v=window.OrbitaStage3?.inspect?.loadFor(date)||{};
  const rest=av?.mode==="rest"||!!C.state.planner?.dayPauses?.[date];
  return {date,study:Number(v.studyPlanned)||0,other:Number(v.otherPlanned)||0,available:av?Number(v.available)||0:null,rest,conflicts:v.overlap?.length||0};
 });
}
function history(d,type){
 const dates=days(d).filter(x=>x>=C.state.firstAccess&&x<=day());
 const entries=new Map((C.state.planner?.entries||[]).filter(x=>x.type===type).map(x=>[x.id,{id:x.id,title:x.title,createdAt:x.createdAt,archivedAt:x.archivedAt,estimatedMin:x.estimatedMin,dates:[]}]));
 for(const date of dates)for(const r of rowsOn(date).filter(x=>x.type===type)){
  if(!entries.has(r.id))entries.set(r.id,{id:r.id,title:r.displayTitle||r.title,createdAt:r.createdAt,estimatedMin:r.estimatedMin,dates:[]});
  const status=r.status==="done"?"Concluída":r.status==="notdone"?"Não realizada":r.status==="moved"?"Remanejada":r.status==="progress"?"Em andamento":C.state.evolution?.closed?.[date]?"Sem registro":"Pendente";
  entries.get(r.id).dates.push({date,status,actualMin:r.record?.actualMin??r.actualMin??null});
 }
 return [...entries.values()].sort((x,y)=>String(y.createdAt||"").localeCompare(String(x.createdAt||"")));
}
function mentor(d){
 const api=window.OrbitaStage4?.inspect;if(!api)return null;
 const snap=C.state.evolution?.closed?.[d],rating=snap?.reviewRating||api.reviewTone(snap||api.capture(d),!!snap);
 return known(rating?.rate)?Number(rating.rate)/10:null;
}
function scoreLabel(x){return validScore(x)?x.toLocaleString("pt-BR",{maximumFractionDigits:1}):"—";}
function comparison(d){
 const r=record(d);if(d>=day()||r.score==null)return "";
 const m=mentor(d);
 return '<section class="card agenda-compare"><h2>Avaliação do dia</h2><div class="agenda-inline"><span>Pessoal <strong>'+e(scoreLabel(r.score))+'</strong><small> / 10</small></span><span>Orientador <strong>'+e(m===null?"—":m.toLocaleString("pt-BR",{maximumFractionDigits:1}))+'</strong><small> / 10</small></span></div>'+(r.comment?'<p class="agenda-text">'+e(r.comment)+'</p>':"")+'</section>';
}

const labels={focus:"Focos",task:"Secundárias",habit:"Rotinas"};
const statusLabel={done:"Concluída",notdone:"Não realizada",progress:"Em andamento",moved:"Remanejada",pending:"Pendente"};
const settingsKey="orbita:agenda-ui:v1",defaults={load:true,done:true,focus:true,task:true,habit:true,habitsInAll:false,writingEffect:true,bookSound:true,bookDark:false};
let prefs={...defaults};try{const raw=JSON.parse(localStorage.getItem(settingsKey)||"{}");for(const k of Object.keys(defaults))if(typeof raw?.[k]==="boolean")prefs[k]=raw[k];}catch{}
let mode="week",page=0,scope="all",searchState={q:"",type:"all",sort:"recent",filter:"all",archive:"active",from:"",to:"",page:0};
const savePrefs=()=>{try{localStorage.setItem(settingsKey,JSON.stringify(prefs));}catch{}};
const stampDate=x=>{if(typeof x!=="string"||!x)return "";if(/^\d{4}-\d{2}-\d{2}$/.test(x))return x;const d=new Date(x);return Number.isFinite(+d)?C.iso(d):"";};
const dateText=d=>d?d.split("-").reverse().join("/"):"—";
const monthName=d=>C.parse(d).toLocaleDateString("pt-BR",{month:"long"});
const monthStart=d=>d.slice(0,7)+"-01";
const shortMonth=d=>C.parse(d).toLocaleDateString("pt-BR",{month:"short"}).replace(".","");
function periodTitle(d,view=mode){
 if(view==="day")return C.parse(d).toLocaleDateString("pt-BR",{day:"numeric",month:"long",year:"numeric"});
 if(view==="month")return C.parse(d).toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
 const start=C.firstDayOfWeek(d),end=C.addDays(start,6),n=x=>Number(x.slice(-2));
 return start.slice(0,7)===end.slice(0,7)?n(start)+"–"+n(end)+" de "+monthName(end)+" de "+end.slice(0,4):n(start)+" "+shortMonth(start)+(start.slice(0,4)!==end.slice(0,4)?" "+start.slice(0,4):"")+" – "+n(end)+" "+shortMonth(end)+" "+end.slice(0,4);
}
function range(d){return mode==="day"?[d]:mode==="month"?Array.from({length:42},(_,i)=>C.addDays(C.firstDayOfWeek(monthStart(d)),i)):days(d);}
function stepDate(d,n,view=mode){
 if(view==="month"){const t=C.parse(d),y=t.getFullYear(),m=t.getMonth()+n,last=new Date(y,m+1,0,12).getDate();return C.iso(new Date(y,m,Math.min(t.getDate(),last),12));}
 return C.addDays(d,n*(view==="week"?7:1));
}
function canPrevious(d,view=mode){const first=C.state.firstAccess;return view==="week"?C.firstDayOfWeek(d)>C.firstDayOfWeek(first):view==="month"?monthStart(d)>monthStart(first):d>first;}
function loadOn(d){
 const snap=C.state.evolution?.closed?.[d],av=snap?snap.availability:C.resolveAvailability(d),v=window.OrbitaStage3?.inspect?.loadFor(d)||{};
 return {study:Number(v.studyPlanned)||0,other:Number(v.otherPlanned)||0,available:av?Number(v.available)||0:null,rest:!!(snap?.pause||C.state.planner?.dayPauses?.[d]||av?.mode==="rest"),conflicts:v.overlap?.length||0};
}
const usageKey="orbita:usage:v1";
let usage={start:day(),days:{}};try{const raw=JSON.parse(localStorage.getItem(usageKey)||"null");if(raw?.start&&raw.days&&typeof raw.days==="object")usage=raw;}catch{}
function usageLevel(d){if(d>day()||d<usage.start)return "unknown";const v=usage.days[d];if(!v)return "0";const n=Math.max(0,Number(v.seconds)||0);return n<60?"1":n<300?"2":n<900?"3":"4";}
function usageLabel(d){const l=usageLevel(d);if(l==="unknown")return d>day()?"Futuro":"Sem medição";if(l==="0")return "Sem acesso neste aparelho";return Math.floor((usage.days[d].seconds||0)/60)+" min de uso ativo neste aparelho";}
let lastInteraction=Date.now(),lastTick=Date.now();
function usageTick(){
 const now=Date.now(),d=day(),elapsed=Math.max(0,Math.min(15,(now-lastTick)/1000));lastTick=now;
 if(document.hidden||now-lastInteraction>60000)return;
 const row=usage.days[d]||{seconds:0};row.seconds=Math.round(Math.max(0,Number(row.seconds)||0)+elapsed);usage.days[d]=row;
 try{localStorage.setItem(usageKey,JSON.stringify(usage));}catch{}
}
if(typeof window.setInterval==="function"){
 for(const event of ["pointerdown","keydown","touchstart","wheel"])document.addEventListener(event,()=>{lastInteraction=Date.now();},{passive:true});
 document.addEventListener("visibilitychange",()=>{lastTick=Date.now();if(!document.hidden){lastInteraction=Date.now();usageTick();}});
 if(!document.hidden)usageTick();window.setInterval(usageTick,15000);
}
function calendar(d){
 const dates=range(d),max=Math.max(1,...dates.map(x=>{const l=loadOn(x);return Math.max(l.study+l.other,l.available||0);}));
 const names=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"],weekStart=C.parse(dates[0]).getDay();
 const heads=mode==="month"?'<div class="agenda-weekdays">'+Array.from({length:7},(_,i)=>'<span>'+names[(weekStart+i)%7]+'</span>').join("")+'</div>':"";
 return heads+'<div class="'+(mode==="month"?"month-grid":mode==="day"?"agenda-single-day":"week-grid")+' agenda-calendar">'+dates.map(x=>{
 const l=loadOn(x),r=record(x),today=x===day(),selected=x===d,items=rowsOn(x).filter(y=>y.type!=="task"||y.sourceDate===x||y.date===x),ss=C.state.evolution?.closed?.[x]?.studies||(C.state.studies?.sessions||[]).filter(y=>y.date===x&&!y.archived);
 const meta=[l.rest?"Descanso":"",items.length?items.length+" ativ.":"",ss.length?ss.length+" est.":""].filter(Boolean).join(" · ");
 const description=C.dateLabel(x,true)+" · "+hours(l.study)+" estudos · "+hours(l.other)+" atividades"+(l.available!==null?" · "+hours(l.available)+" disponíveis":"")+(l.rest?" · Descanso":"")+(r.note||r.notes?.length||r.title?" · Diário":"")+(r.score!=null?" · Avaliação "+scoreLabel(r.score):"");
 const cls=(mode==="month"?"month-day usage-"+usageLevel(x):"day-tile")+(selected?" selected":"")+(today?" today":"")+(mode==="month"&&x.slice(0,7)!==d.slice(0,7)?" outside":"");
 return '<div class="agenda-date-cell"><button type="button" class="'+cls+'" data-agenda="date" data-date="'+a(x)+'" aria-label="'+a(description+(mode==="month"?" · "+usageLabel(x):""))+'" title="'+a(description+(mode==="month"?" · "+usageLabel(x):""))+'" aria-pressed="'+selected+'" '+(x<C.state.firstAccess?"disabled":"")+'><span class="agenda-date-top">'+(mode!=="month"?'<span class="dow">'+names[C.parse(x).getDay()]+'</span>':"")+'<strong class="day-number">'+Number(x.slice(-2))+'</strong>'+'</span><span class="day-meta">'+e(meta||" ")+'</span>'+(prefs.load?'<span class="agenda-track"><i style="width:'+100*l.study/max+'%"></i><b style="width:'+100*l.other/max+'%"></b>'+(l.available!==null?'<em style="left:'+Math.min(100,100*l.available/max)+'%"></em>':"")+'</span>':"")+'</button>'+(diaryNotes(x).length?iconBtn("book","Abrir diário de "+dateText(x),"diary",'data-date="'+a(x)+'"'):"")+'</div>';
 }).join("")+'</div>';
}
/* Retenção limitada a entradas sem conteúdo em snapshots/vínculos protegidos. */
function erasedMap(){return C.state.planner?.erasedEntries||{};}
function containsId(value,id){if(value===id)return true;if(!value||typeof value!=="object")return false;return Object.entries(value).some(([k,v])=>k===id||containsId(v,id));}
function entryFor(id){return (C.state.planner?.entries||[]).find(x=>x.id===id);}
function pinned(id){return C.state.planner?.registryPinned?.[id]===true;}
function writeMap(key,id,value){
 const p=C.state.planner,old=p[key];
 p[key]={...(old||{})};if(value===undefined)delete p[key][id];else p[key][id]=value;
 if(C.save()===false){if(old===undefined)delete p[key];else p[key]=old;throw Error("Não foi possível salvar.");}
 return value;
}
function setPinned(id,value){if(!registry().some(r=>r.id===id))return false;writeMap("registryPinned",id,!!value);return true;}
function erasureBlock(id){
 if(pinned(id))return "Retire o destaque antes de excluir.";
 const s=C.state,p=s.planner||{},x=entryFor(id);
 if(!x||!["task","focus"].includes(x.type)||!id||["@","__proto__","constructor","prototype"].includes(id)||id.includes("@"))return "Registro indisponível.";
 if(x.recurrence?.kind&&x.recurrence.kind!=="none")return "Use Arquivar para atividades recorrentes.";
 if(containsId(s.evolution,id)||containsId(p.closedDays,id))return "Registro associado ao histórico definitivo. Use Arquivar.";
 if(containsId(s.studies,id)||containsId(s.reminders,id)||containsId(s.extension,id)||containsId(s.timing,id))return "Registro vinculado a outro item. Use Arquivar.";
 if(Object.keys(p.overrides||{}).some(k=>k.startsWith(id+"@")))return "Registro com alterações de ocorrência. Use Arquivar.";
 if((p.entries||[]).some(y=>y.id!==id&&containsId(y,id)))return "Registro vinculado a outra atividade. Use Arquivar.";
 if((p.events||[]).some(y=>containsId(y,id)&&!["entry_created","status_change","entry_deleted"].includes(y.kind)))return "Registro com histórico de alterações. Use Arquivar.";
 if(!validDate(x.date))return "Data do registro inválida.";
 return "";
}
const safeMin=v=>v!=null&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
function eraseEntry(id){
 const reason=erasureBlock(id);if(reason)throw Error(reason);
 const p=C.state.planner,x=entryFor(id),d=day(),at=new Date().toISOString(),records={};
 for(const [k,r] of Object.entries(p.records||{}))if(k.startsWith(id+"@")){
  const date=k.slice(id.length+1);if(!validDate(date)||date>d)continue;
  records[date]={status:["done","notdone","pending","progress","moved"].includes(r.status)?r.status:"pending",actualMin:safeMin(r.actualMin),actualTime:/^\d{2}:\d{2}$/.test(r.actualTime||"")?r.actualTime:"",markedAt:typeof r.markedAt==="string"&&Number.isFinite(+new Date(r.markedAt))?r.markedAt:""};
 }
 const fact={id,type:x.type,date:x.date,createdAt:typeof x.createdAt==="string"&&Number.isFinite(+new Date(x.createdAt))?x.createdAt:"",removedDate:d,removedAt:at,priority:["high","medium","low"].includes(x.priority)?x.priority:"medium",dueDate:validDate(x.dueDate)?x.dueDate:"",estimatedMin:safeMin(x.estimatedMin),startTime:/^\d{2}:\d{2}$/.test(x.startTime||"")?x.startTime:"",records};
 const prior={entries:p.entries,records:p.records,events:p.events,erasedEntries:p.erasedEntries,registryArchive:p.registryArchive};
 p.entries=p.entries.filter(y=>y.id!==id);
 p.records=Object.fromEntries(Object.entries(p.records||{}).filter(([k])=>!k.startsWith(id+"@")));
 p.events=(p.events||[]).filter(y=>!containsId(y,id)).concat({kind:"entry_deleted",id,date:x.date,at,scope:"all"});
 p.erasedEntries={...erasedMap(),[id]:fact};
 p.registryArchive=Object.fromEntries(Object.entries(p.registryArchive||{}).filter(([k])=>k!==id));
 if(C.save()===false){for(const [k,v] of Object.entries(prior)){if(v===undefined)delete p[k];else p[k]=v;}throw Error("Não foi possível salvar.");}
 return fact;
}
function evidenceRows(date){
 const out=[];
 for(const x of Object.values(erasedMap())){
  if(!x||date<x.date||date>x.removedDate||x.type==="focus"&&date!==x.date)continue;
  const done=Object.keys(x.records||{}).filter(d=>x.records[d]?.status==="done").sort()[0];
  if(x.type==="task"&&done&&done<date)continue;
  const r=x.records?.[date]||{};
  out.push({id:x.id,type:x.type,date:x.date,sourceDate:x.date,displayTitle:"Atividade removida",title:"Atividade removida",priority:x.priority,dueDate:x.dueDate,estimatedMin:x.estimatedMin,startTime:x.startTime,status:r.status||"pending",record:r,recurrence:{kind:"none"},removedEvidence:true});
 }
 return out;
}
function retentionMonths(){const n=C.state.planner?.retentionMonths;return Number.isInteger(n)&&n>=2&&n<=12?n:0;}
function setRetention(n){
 if(n!==0&&(!Number.isInteger(n)||n<2||n>12))return false;
 const p=C.state.planner,old=p.retentionMonths;p.retentionMonths=n;
 if(C.save()===false){if(old===undefined)delete p.retentionMonths;else p.retentionMonths=old;return false;}return true;
}
function retentionCandidates(reference=day(),months=retentionMonths()){
 if(!validDate(reference)||!Number.isInteger(months)||months<2||months>12)return [];
 const cutoff=stepDate(reference,-months,"month"),p=C.state.planner||{};
 const latest=new Map();for(const [k,r] of Object.entries(p.records||{})){const i=k.lastIndexOf("@"),id=k.slice(0,i),d=k.slice(i+1);if(validDate(d)&&d<=reference&&(!latest.has(id)||latest.get(id).date<d))latest.set(id,{date:d,status:r.status});}
 return (p.entries||[]).filter(x=>x.type==="task"&&latest.get(x.id)?.status==="done"&&latest.get(x.id).date<=cutoff&&!erasureBlock(x.id)).map(x=>x.id);
}
function runRetention(){
 let count=0;for(const id of retentionCandidates()){try{eraseEntry(id);count++;}catch{break;}}return count;
}
function retentionModal(){
 const n=retentionMonths(),options=[["0","Nunca excluir"],...Array.from({length:11},(_,i)=>[String(i+2),i===10?"1 ano":(i+2)+" meses"])];
 C.openModal("Retenção",'<div class="section-stack"><div class="field"><label>Secundárias concluídas</label><select id="agenda-retention-months">'+opts(options,String(n))+'</select></div><small>Nunca excluir mantém as secundárias concluídas até exclusão manual. Os demais prazos removem somente registros elegíveis; o histórico definitivo permanece protegido.</small><div class="modal-footer">'+button("Salvar","saveRetention","","btn primary")+'</div></div>');
}
function confirmErasure(id){
 const x=entryFor(id),why=erasureBlock(id);if(why){C.notify(why);return;}
 C.openModal("Excluir atividade",'<p>'+e(x.title)+'</p><p class="note">O conteúdo será removido dos registros editáveis. O histórico de execução será preservado.</p><div class="modal-footer"><button class="btn ghost" data-action="closeModal">Cancelar</button>'+button("Excluir","eraseConfirmed",'data-id="'+a(id)+'"',"btn danger")+'</div>');
}
function archiveMap(){return C.state.planner?.registryArchive||{};}
function setArchived(id,value){
 if(typeof id!=="string"||!registry().some(r=>r.id===id))return false;
 const p=C.state.planner,old=p.registryArchive;p.registryArchive={...archiveMap(),[id]:!!value};
 if(C.save()===false){if(old===undefined)delete p.registryArchive;else p.registryArchive=old;return false;}
 return true;
}
function registry(){
 const p=C.state.planner||{},map=new Map();
 const ensure=(id,x={})=>{if(!map.has(id))map.set(id,{id,title:x.displayTitle||x.title||"Sem título",type:x.type||"",created:stampDate(x.createdAt),estimatedMin:x.estimatedMin,priority:x.priority,archived:archiveMap()[id]===true,pinned:pinned(id),occurrences:[]});return map.get(id);};
 for(const x of p.entries||[])if(x.id&&labels[x.type])ensure(x.id,x);
 for(const [date,snap] of Object.entries(C.state.evolution?.closed||{}))for(const x of snap.activities||[]){if(!x.id||!labels[x.type]||x.removedEvidence||Object.hasOwn(erasedMap(),x.id))continue;const r=ensure(x.id,x);r.occurrences.push({date,status:x.status||"pending",actualMin:x.actualMin,recorded:stampDate(x.recordedAt)});}
 for(const [key,x] of Object.entries(p.records||{})){const j=key.lastIndexOf("@"),id=key.slice(0,j),date=key.slice(j+1),r=map.get(id);if(!r||!validDate(date)||r.occurrences.some(y=>y.date===date))continue;r.occurrences.push({date,status:x.status||"pending",actualMin:x.actualMin,recorded:stampDate(x.markedAt)});}
 for(const r of map.values()){r.occurrences.sort((a,b)=>b.date.localeCompare(a.date));r.completed=r.occurrences.filter(x=>x.status==="done").map(x=>x.recorded||x.date).sort().at(-1)||"";}
 return [...map.values()];
}
function dayEvents(d,records=registry()){
 return {created:records.filter(r=>r.created===d),completed:records.filter(r=>r.occurrences.some(x=>x.status==="done"&&(x.recorded||x.date)===d))};
}
const norm=x=>String(x||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR");
function words(x){return norm(x).match(/[\p{L}\p{N}]+/gu)||[];}
function distance(a,b){
 const m=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i===0?j:j===0?i:0));
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){m[i][j]=Math.min(m[i-1][j]+1,m[i][j-1]+1,m[i-1][j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])m[i][j]=Math.min(m[i][j],m[i-2][j-2]+1);}
 return m[a.length][b.length];
}
function exactMatch(title,q){const t=typeof window==="undefined"?null:window.OrbitaText;const query=String(q||"").trim();if(t&&query&&(/[√⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉≠≤≥±∞∈∉∪∩]/u.test(query)||t.hasNotation(query))){if(t.searchText(title).includes(t.searchText(query)))return true;if(!words(query).length)return false;}return words(q).every(w=>norm(title).includes(w));}
function similarMatch(title,q){const target=words(title);return words(q).every(w=>norm(title).includes(w)||w.length>=4&&w.length<=60&&target.some(t=>Math.abs(t.length-w.length)<=2&&distance(t,w)<=(w.length>=7?2:1)));}
function matchTextRows(rows,q,label){const exact=rows.filter(r=>exactMatch(label(r),q));if(exact.length||!words(q).length)return {list:exact,similar:false};const list=rows.filter(r=>similarMatch(label(r),q));return {list,similar:!!list.length};}
function searchRecords(records,s){
 const dateIn=x=>!!x&&(!s.from||x>=s.from)&&(!s.to||x<=s.to);
 const results=records.filter(r=>(!s.archive||s.archive==="all"||(s.archive==="archived"?r.archived:!r.archived))&&(s.type==="all"||r.type===s.type)&&(!s.pinnedOnly||r.pinned)&&(!s.q||exactMatch(r.title,s.q))&&(s.filter==="created"?dateIn(r.created):s.filter==="completed"?r.occurrences.some(x=>x.status==="done"&&dateIn(x.recorded||x.date)):(!s.from&&!s.to||dateIn(r.created)||r.occurrences.some(x=>dateIn(x.date)||dateIn(x.recorded)))));
 return results.sort((a,b)=>s.sort==="alpha"?a.title.localeCompare(b.title,"pt-BR")||a.id.localeCompare(b.id):s.sort==="completed"?(b.completed||"").localeCompare(a.completed||"")||a.title.localeCompare(b.title,"pt-BR"):!a.created&&!b.created?a.title.localeCompare(b.title,"pt-BR"):!a.created?1:!b.created?-1:s.sort==="old"?a.created.localeCompare(b.created)||a.title.localeCompare(b.title,"pt-BR"):b.created.localeCompare(a.created)||a.title.localeCompare(b.title,"pt-BR"));
}
function searchResult(records,s){const exact=searchRecords(records,s);if(exact.length||!words(s.q).length)return {list:exact,similar:false};const pool=searchRecords(records,{...s,q:""});const list=pool.filter(r=>similarMatch(r.title,s.q));return {list,similar:!!list.length};}
function button(label,act,extra="",cls="btn small ghost"){return '<button type="button" class="'+cls+'" data-agenda="'+act+'" '+extra+'>'+e(label)+'</button>';}
const glyphs={search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',filter:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="var(--bg2)"/><circle cx="15" cy="12" r="2" fill="var(--bg2)"/><circle cx="10" cy="17" r="2" fill="var(--bg2)"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',sort:'<path d="M7 4v16m-3-3 3 3 3-3M13 6h7m-7 5h5m-5 5h3"/>',book:'<path d="M12 6c-3-3-6-3-9-2v15c3-1 6-1 9 2 3-3 6-3 9-2V4c-3-1-6-1-9 2v15"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-3-5.5 3 1-6.2L3 9.6l6.2-.9z"/>'};
function iconBtn(icon,label,act,extra=""){return '<button type="button" class="btn square agenda-icon" data-agenda="'+act+'" '+extra+' title="'+a(label)+'" aria-label="'+a(label)+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyphs[icon]+'</svg></button>';}
function diaryNotes(d){
 const r=record(d),notes=Array.isArray(r.notes)?r.notes:[];
 return [...(r.note?[{id:"legacy",title:"",text:r.note,images:[],format:"plain"}]:[]),...notes.filter(n=>n&&n.id&&typeof n.text==="string")];
}
function bookDates(){return Object.keys(journal()).filter(d=>validDate(d)&&diaryNotes(d).length>0).sort();}
function journalDates(q=""){return Object.keys(journal()).filter(d=>validDate(d)&&(diaryNotes(d).length||record(d).title||record(d).score!=null)&&(!q||exactMatch([record(d).title,record(d).comment,...diaryNotes(d).flatMap(n=>[n.title,n.text])].filter(Boolean).join(" "),q))).sort().reverse();}
const diaryId=()=>typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():"note-"+Date.now()+"-"+Math.random().toString(36).slice(2);
function safeDiaryImage(x){return !!x&&typeof x.src==="string"&&x.src.length<=240000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(x.src);}
function saveDiaryNote(d,id,data){
 if(!validDate(d))throw Error("Data inválida.");
 const r=record(d),title=String(data.title||"").trim().slice(0,120),text=String(data.text||"").trim(),images=data.images||[],rich=data.format==="rich"?cleanRich(data.html||""):"",background=safeColor(data.background)||"";
 if(text.length>12000||rich.length>100000||!Array.isArray(images)||images.length>4||!images.every(safeDiaryImage)||(!title&&!text&&!images.length))throw Error("Preencha a nota e respeite os limites dos anexos.");
 const before=diaryNotes(d),existing=id?before.find(x=>x.id===id):null;
 if(id&&!existing)throw Error("Nota indisponível.");
 if(!existing&&before.length>=100)throw Error("Limite de notas para este dia.");
 const key=id&&id!=="legacy"?id:diaryId(),note={id:key,title,text,format:data.format==="rich"?"rich":"markdown",...(data.format==="rich"?{html:rich,background}:{}),images:images.map(x=>({id:String(x.id||diaryId()),name:String(x.name||"Imagem").slice(0,120),src:x.src})),createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
 const list=[...(r.notes||[])];const index=list.findIndex(x=>x.id===key);if(index>=0)list[index]=note;else if(id==="legacy")list.unshift(note);else list.push(note);
 const patch={notes:list,...(id==="legacy"?{note:""}:{})};
 const candidate={...journal(),[d]:{...r,...patch}};
 const imageTotal=Object.values(candidate).flatMap(x=>x.notes||[]).flatMap(x=>x.images||[]).reduce((n,x)=>n+String(x.src||"").length,0);
 if(imageTotal>1000000)throw Error("Espaço de imagens do diário esgotado.");
 if(typeof TextEncoder!=="undefined"&&new TextEncoder().encode(JSON.stringify({...C.state,planner:{...C.state.planner,dayJournal:candidate}})).length>4500000)throw Error("Espaço de armazenamento próximo do limite. Exporte uma cópia antes de liberar espaço.");
 put(d,patch);return note;
}
function removeDiaryNote(d,id){
 if(!diaryNotes(d).some(n=>n.id===id))return false;
 if(id==="legacy")put(d,{note:""});else put(d,{notes:(record(d).notes||[]).filter(x=>x.id!==id)});return true;
}
function setDiaryTitle(d,title){return put(d,{title:String(title||"").trim().slice(0,120)});}
function inlineFormat(x){return e(x).replace(/\*\*([^*\n]+)\*\*/g,"<strong>$1</strong>").replace(/\*([^*\n]+)\*/g,"<em>$1</em>").replace(/__([^_\n]+)__/g,"<u>$1</u>");}
function safeColor(value){
 const s=String(value||"").trim();if(/^#[0-9a-f]{6}$/i.test(s))return s.toLowerCase();
 const m=s.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
 return m&&m.slice(1).every(x=>Number(x)<=255)?"#"+m.slice(1).map(x=>Number(x).toString(16).padStart(2,"0")).join(""):"";
}
const richFonts=["Arial","Georgia","Verdana","Times New Roman","Courier New","Trebuchet MS","Tahoma"];
function cleanRich(html){
 if(typeof document.createElement!=="function")throw Error("Editor indisponível.");
 const tpl=document.createElement("template");tpl.innerHTML=String(html||"").slice(0,150000);
 const allowed=new Set(["A","P","DIV","BR","B","STRONG","I","EM","U","S","STRIKE","SPAN","FONT","H1","H2","H3","UL","OL","LI","BLOCKQUOTE","SUB","SUP"]);
 const drop=new Set(["SCRIPT","STYLE","IFRAME","OBJECT","EMBED","SVG","MATH","IMG","VIDEO","AUDIO","LINK","META","FORM","INPUT","BUTTON","TEMPLATE"]);
 function renderNode(n){
  if(n.nodeType===3)return e(n.nodeValue||"");if(n.nodeType!==1)return "";
  if(n.matches?.(".katex,math")){const source=n.querySelector("annotation[encoding=\"application/x-tex\"]")?.textContent;if(source)return e("\\("+source+"\\)");}
  if(drop.has(n.tagName.toUpperCase()))return "";
  const body=Array.from(n.childNodes).map(renderNode).join("");if(!allowed.has(n.tagName))return body;
  if(n.tagName==="A"){const href=window.OrbitaText?.safeURL(n.getAttribute("href")||"");return href?'<a href="'+a(href)+'" target="_blank" rel="noopener noreferrer">'+body+'</a>':body;}
  const tag=n.tagName==="FONT"?"span":n.tagName.toLowerCase();if(tag==="br")return "<br>";
  const st=n.style||{},styles=[];
  for(const k of ["color","backgroundColor"]){const v=safeColor(st[k]||(k==="color"?n.getAttribute("color"):""));if(v)styles.push((k==="color"?"color":"background-color")+":"+v);}
  const font=String(st.fontFamily||n.getAttribute("face")||"").replace(/['"]/g,"").trim();if(richFonts.includes(font))styles.push("font-family:"+font);
  const size=String(st.fontSize||"");if(/^\d{1,2}px$/.test(size)&&parseInt(size)>=10&&parseInt(size)<=48)styles.push("font-size:"+size);
  else if(n.tagName==="FONT"&&/^[1-7]$/.test(n.getAttribute("size")||""))styles.push("font-size:"+[10,12,14,18,24,32,48][Number(n.getAttribute("size"))-1]+"px");
  const align=st.textAlign||n.getAttribute("align");if(["left","right","center","justify"].includes(align))styles.push("text-align:"+align);
  if(["bold","700","600"].includes(st.fontWeight))styles.push("font-weight:bold");
  if(st.fontStyle==="italic")styles.push("font-style:italic");
  const deco=String(st.textDecorationLine||st.textDecoration||"").split(/\s+/).filter(x=>["underline","line-through"].includes(x));if(deco.length)styles.push("text-decoration:"+deco.join(" "));
  return "<"+tag+(styles.length?' style="'+a(styles.join(";"))+'"':"")+">"+body+"</"+tag+">";
 }
 return Array.from(tpl.content.childNodes).map(renderNode).join("");
}
function noteMarkup(n){return n.format==="rich"?cleanRich(n.html||""):diaryMarkup(n.text,n.format);}
function noteStyle(n){const bg=safeColor(n.background);if(!bg)return "";const v=parseInt(bg.slice(1),16),light=((v>>16)*299+((v>>8)&255)*587+(v&255)*114)/1000>145;return ' style="background:'+a(bg)+';color:'+(light?"#202020":"#f5f5f5")+'"';}
function diaryMarkup(text,format="markdown"){
 if(format==="plain")return '<p class="diary-plain">'+e(text)+'</p>';
 return String(text||"").split("\n").map(line=>line.startsWith("## ")?'<h3>'+inlineFormat(line.slice(3))+'</h3>':line.startsWith("- ")?'<p class="diary-bullet">• '+inlineFormat(line.slice(2))+'</p>':'<p>'+inlineFormat(line||" ")+'</p>').join("");
}
let diaryDate="",diaryQuery="",diaryOnly=true,diaryPage=0,diaryDraft=null;
function diaryList(){
 const dates=journalDates(diaryQuery),pages=Math.max(1,Math.ceil(dates.length/12));diaryPage=Math.min(diaryPage,pages-1);
 return '<div class="agenda-diary-dates">'+dates.slice(diaryPage*12,diaryPage*12+12).map(d=>button(dateText(d),"diaryDate",'data-date="'+a(d)+'" aria-pressed="'+(d===diaryDate)+'"')).join("")+'</div>'+(dates.length?"":'<p class="note">Nenhum registro.</p>')+(pages>1?'<div class="agenda-pager">'+button("‹","diaryPage",'data-step="-1" '+(diaryPage===0?"disabled":""))+'<small>'+(diaryPage+1)+' / '+pages+'</small>'+button("›","diaryPage",'data-step="1" '+(diaryPage+1===pages?"disabled":""))+'</div>':"");
}
function diaryDraftActive(){return !!document.getElementById("agenda-diary-editor");}
function diaryCanLeave(){
 if(!diaryDraftActive()||!diaryDraft)return true;
 if(diaryDraft.busy)return false;
 const ed=richEditor(),title=document.querySelector('#agenda-diary-editor [name="title"]')?.value||"";
 const changed=title!==diaryDraft.initialTitle||ed?.innerHTML!==diaryDraft.initialHtml||diaryDraft.background!==diaryDraft.initialBackground||JSON.stringify(diaryDraft.images)!==diaryDraft.initialImages;
 return !changed||window.confirm("Descartar alterações não salvas?");
}
function diaryModal(d=C.state.date,reset=false){
 if(!diaryCanLeave())return;
 if(reset)window.OrbitaStage7?.inspect?.playEffect?.("bookOpen");
 diaryDraft=null;richRange=null;
 if(reset){diaryQuery="";diaryPage=0;}
 diaryDate=validDate(d)?d:day();
 C.openModal("Diário",diaryView());
}
function noteArticle(n,d,reading=false){
 return '<article class="diary-note"'+noteStyle(n)+'><div class="diary-note-head">'+(n.title?'<h2>'+e(n.title)+'</h2>':'<span></span>')+(reading?"":button("⋯","diaryNoteMenu",'data-id="'+a(n.id)+'" data-date="'+a(d)+'" aria-label="Opções da nota"'))+'</div><div class="diary-formatted">'+noteMarkup(n)+'</div><div class="diary-images">'+(n.images||[]).filter(safeDiaryImage).map(x=>'<img loading="lazy" src="'+a(x.src)+'" alt="'+a(x.name||"Imagem")+'">').join("")+'</div></article>';
}
function diaryView(){
 if(!validDate(diaryDate))diaryDate=C.state.date;
 const d=diaryDate,r=record(d),notes=diaryNotes(d);
 return '<div class="diary-modal-content"><header class="diary-paper-head"><div><small>'+e(C.dateLabel(d,true))+'</small><h1>'+e(r.title||"Diário do dia")+'</h1></div><div class="diary-paper-actions">'+button("⋯","diaryTitle",'data-date="'+a(d)+'" aria-label="Editar título"')+iconBtn("book","Ler como livro","diaryBook",'data-date="'+a(d)+'"')+'</div></header><div class="diary-paper-actions">'+button("+ Nota","diaryNew",'data-date="'+a(d)+'"',"btn primary")+'</div><div class="diary-paper">'+notes.map(n=>noteArticle(n,d)).join("")+(notes.length?"":'<p class="diary-empty">Nenhuma nota.</p>')+'</div><details class="diary-index"><summary>Outros diários</summary><div class="field"><input id="agenda-diary-query" aria-label="Pesquisar diários" value="'+a(diaryQuery)+'" placeholder="Pesquisar"></div><div id="agenda-diary-list">'+diaryList()+'</div></details></div>';
}
let bookDate="",bookIndex=0,bookPages=[],bookResizeTimer=null,bookAudio=null;
function bookMove(dates,date,index,count,direction){
 const i=dates.indexOf(date);
 if(i<0||![1,-1].includes(direction))return null;
 if(index+direction>=0&&index+direction<count)return {date,index:index+direction};
 const next=dates[i+direction];return next?{date:next,index:direction<0?-1:0}:null;
}
function paperSound(){
 if(window.OrbitaStage7?.inspect?.playEffect){if(prefs.bookSound)window.OrbitaStage7.inspect.playEffect("page");return;}
 if(!prefs.bookSound)return;
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  bookAudio||=new Audio();const ctx=bookAudio;
  const play=()=>{
   if(!prefs.bookSound||ctx.state!=="running")return;
   const duration=.43,buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate),samples=buffer.getChannelData(0);
   let smooth=0;
   for(let i=0;i<samples.length;i++){const t=i/samples.length,w=Math.random()*2-1;smooth=.79*smooth+.21*w;const envelope=Math.sin(Math.PI*t)**1.25;const flutter=.72+.28*Math.sin(t*37);samples[i]=(w*.45+smooth*.55)*envelope*flutter;}
   const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=buffer;filter.type="bandpass";filter.frequency.value=1750;filter.Q.value=.65;gain.gain.value=.10;source.connect(filter);filter.connect(gain);gain.connect(ctx.destination);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};source.start();
  };
  if(ctx.state==="suspended")ctx.resume().then(play).catch(()=>{});else play();
 }catch{}
}
function bookFragment(node,n){
 const wrap=document.createElement("div");wrap.className="book-fragment";
 const bg=safeColor(n.background);if(bg){wrap.classList.add("book-colored");wrap.setAttribute("style",noteStyle(n).slice(8,-1));}
 wrap.append(node.cloneNode(true));return wrap;
}
function bookBlocks(d){
 const blocks=[];
 for(const n of diaryNotes(d)){
  if(n.title){const h=document.createElement("h2");h.className="book-note-title";h.textContent=n.title;window.OrbitaText?.enhance(h);blocks.push({node:h,n});}
  const tpl=document.createElement("template");tpl.innerHTML=noteMarkup(n);
  window.OrbitaText?.enhance(tpl.content,{markdown:true});
  for(const node of Array.from(tpl.content.childNodes)){
   if(node.nodeType===3){if(!node.nodeValue)continue;const p=document.createElement("p");p.textContent=node.nodeValue;blocks.push({node:p,n});}
   else if(node.nodeType===1){blocks.push({node,n});}
  }
  for(const x of (n.images||[]).filter(safeDiaryImage)){
   const figure=document.createElement("figure");figure.className="book-image";const img=document.createElement("img");img.src=x.src;img.alt=x.name||"Imagem";img.decoding="async";figure.append(img);blocks.push({node:figure,n});
  }
 }
 return blocks;
}
// Map Unicode code points and line breaks to DOM boundaries, retaining nested formatting.
function bookBoundaries(root){
 const out=[],walker=document.createTreeWalker(root,5);
 while(walker.nextNode()){
  const node=walker.currentNode;
  if(node.nodeType===3&&!node.parentElement?.closest("[data-orb-source]")){let offset=0;for(const ch of (typeof Intl.Segmenter==="function"?Array.from(new Intl.Segmenter("pt",{granularity:"grapheme"}).segment(node.nodeValue||""),item=>item.segment):Array.from(node.nodeValue||""))){offset+=ch.length;out.push({node,offset,ch});}}
  else if(node.nodeType===1&&node.hasAttribute("data-orb-source")&&!node.parentElement?.closest("[data-orb-source]")){const parent=node.parentNode;out.push({node:parent,offset:Array.prototype.indexOf.call(parent.childNodes,node)+1,ch:""});}
  else if(node.tagName==="BR"){const parent=node.parentNode;out.push({node:parent,offset:Array.prototype.indexOf.call(parent.childNodes,node)+1,ch:"\n"});}
 }
 return out;
}
function bookSlice(root,boundary,first){
 const range=document.createRange();range.selectNodeContents(root);
 if(first)range.setEnd(boundary.node,boundary.offset);else range.setStart(boundary.node,boundary.offset);
 const copy=root.cloneNode(false);copy.append(range.cloneContents());return copy;
}
function paginateBook(content,d){
 const pages=[],fits=()=>content.scrollHeight<=content.clientHeight+1;
 const flush=()=>{if(content.childNodes.length){pages.push(content.innerHTML);content.replaceChildren();}};
 const append=(node,n)=>{const wrap=bookFragment(node,n);content.append(wrap);return wrap;};
 content.replaceChildren();content.style.visibility="hidden";
 try{
  for(const block of bookBlocks(d)){
   let node=block.node;
   while(node){
    let fragment=append(node,block.n);
    if(fits())break;
    fragment.remove();
    const points=bookBoundaries(node);
    if(points.length>1){
     let lo=1,hi=points.length-1,best=0;
     while(lo<=hi){const mid=(lo+hi)>>1;fragment=append(bookSlice(node,points[mid-1],true),block.n);const ok=fits();fragment.remove();if(ok){best=mid;lo=mid+1;}else hi=mid-1;}
     if(best){
      // Prefer a nearby word boundary, without dropping any characters.
      let cut=best;for(let k=best;k>Math.max(1,best-36,Math.floor(best*.7));k--)if(/\s/u.test(points[k-1].ch)){cut=k;break;}
      append(bookSlice(node,points[cut-1],true),block.n);node=bookSlice(node,points[cut-1],false);flush();continue;
     }
    }
    if(content.childNodes.length){flush();continue;}
    // Exceptional atomic content must remain readable rather than being clipped.
    // Images have a bounded height; this fallback is for unusual browser/layout combinations.
    fragment=append(node,block.n);
    if(!fits()){const ratio=Math.min(1,(content.clientHeight-3)/Math.max(1,content.scrollHeight));fragment.style.zoom=String(Math.max(.05,ratio));}
    flush();node=null;
   }
  }
  flush();return pages.length?pages:[""];
 }finally{content.style.visibility="";}
}
function bookElements(){const root=document.querySelector(".diary-book");return root?{root,sheet:root.querySelector(".book-page"),content:root.querySelector(".book-content"),frame:root.querySelector(".book-frame")}:null;}
function bookControls(){
 const parts=bookElements();if(!parts)return;
 const {root}=parts,dates=bookDates();
 root.querySelector(".book-count").textContent=(bookIndex+1)+" / "+bookPages.length;
 root.querySelector('[data-step="-1"]').disabled=!bookMove(dates,bookDate,bookIndex,bookPages.length,-1);
 root.querySelector('[data-step="1"]').disabled=!bookMove(dates,bookDate,bookIndex,bookPages.length,1);
 root.querySelector(".book-page-number").textContent=String(bookIndex+1);
 root.dataset.bookDate=bookDate;root.dataset.bookIndex=String(bookIndex);root.dataset.bookPages=String(bookPages.length);
}
function bookShow(index,turn=0,old=null){
 const parts=bookElements();if(!parts)return;
 const {frame,content}=parts;frame.querySelector(".book-turning")?.remove();
 bookIndex=index<0?bookPages.length-1:Math.max(0,Math.min(index,bookPages.length-1));
 content.innerHTML=bookPages[bookIndex]||"";bookControls();
 if(turn&&old&&!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches){
  old.classList.add("book-turning",turn>0?"turn-forward":"turn-back");old.removeAttribute("tabindex");old.setAttribute("aria-hidden","true");
  frame.append(old);old.addEventListener("animationend",()=>old.remove(),{once:true});setTimeout(()=>old.remove(),750);
 }
}
function bookStep(n){
 const parts=bookElements();if(!parts)return;
 const move=bookMove(bookDates(),bookDate,bookIndex,bookPages.length,n);if(!move)return;
 const old=parts.sheet.cloneNode(true);paperSound();
 if(move.date===bookDate)bookShow(move.index,n,old);else bookModal(move.date,move.index,n,old);
}
function bookModal(d,index=0,turn=0,old=null){
 const dates=bookDates();if(!dates.length){C.notify("Nenhum diário para leitura.");return;}
 bookDate=dates.includes(d)?d:dates.find(x=>x>=d)||dates.at(-1);const r=record(bookDate);
 C.openModal("Diário",'<div class="diary-book '+(prefs.bookDark?"book-dark":"")+'"><div class="book-tools"><div>'+button(prefs.bookDark?"Papel claro":"Papel escuro","bookTheme")+button("♪","bookSound",'title="'+(prefs.bookSound?"Silenciar virada de página":"Ativar som da página")+'" aria-label="Som da página" aria-pressed="'+prefs.bookSound+'"')+'</div>'+button("Editar","diaryDate",'data-date="'+a(bookDate)+'" title="Editar diário desta data"')+'</div><div class="book-frame"><div class="book-page" tabindex="0" aria-label="Página do diário"><header class="book-heading"><div class="book-date">'+e(C.dateLabel(bookDate,true))+'</div><h1>'+e(r.title||"Diário do dia")+'</h1><div class="book-rule">◆</div></header><div class="book-content"></div><footer class="book-page-number"></footer></div></div><div class="book-nav">'+button("‹","bookStep",'data-step="-1" aria-label="Página anterior"')+'<small class="book-count" aria-live="polite"></small>'+button("›","bookStep",'data-step="1" aria-label="Próxima página"')+'</div></div>');
 const parts=bookElements();if(!parts)return;
 bookPages=paginateBook(parts.content,bookDate);bookShow(index,turn,old);
}
if(typeof window.addEventListener==="function")window.addEventListener("resize",()=>{
 if(!bookElements())return;clearTimeout(bookResizeTimer);
 bookResizeTimer=setTimeout(()=>{const parts=bookElements();if(!parts)return;const old=bookIndex;bookPages=paginateBook(parts.content,bookDate);bookShow(old);},120);
});
function diaryTitleModal(d){
 C.openModal("Título do diário",'<form id="agenda-diary-title-form" data-date="'+a(d)+'" class="section-stack"><div class="field"><label>Título</label><input name="title" maxlength="120" value="'+a(record(d).title||"")+'" placeholder="Diário do dia"></div><button type="submit" class="btn primary">Salvar</button></form>');
}
function diaryNoteMenu(d,id){
 C.openModal("Nota",'<div class="orb-menu-modal" data-orb-compact>'+button("Editar","diaryEdit",'data-date="'+a(d)+'" data-id="'+a(id)+'"',"orb-menu-action")+button("Excluir","diaryDelete",'data-date="'+a(d)+'" data-id="'+a(id)+'"',"orb-menu-action orb-menu-danger")+'</div>');
}
function draftImages(){
 return (diaryDraft?.images||[]).map((x,i)=>'<div><img src="'+a(x.src)+'" alt="'+a(x.name||"Imagem")+'">'+button("×","diaryRemoveImage",'data-index="'+i+'" aria-label="Remover imagem"')+'</div>').join("");
}
let richRange=null;
function diarySourceText(ed){
 const math=ed.querySelectorAll(".katex, math");if(!math.length)return ed.innerText;
 const clone=ed.cloneNode(true);for(const n of clone.querySelectorAll(".katex, math")){if(n.parentElement?.closest(".katex, math"))continue;const source=n.querySelector('annotation[encoding="application/x-tex"]')?.textContent;if(source)n.replaceWith(document.createTextNode("\\("+source+"\\)"));}
 const wrapper=document.createElement("div");wrapper.style.cssText="position:absolute;left:-10000px;opacity:0;pointer-events:none";wrapper.append(clone);document.body.append(wrapper);try{return clone.innerText;}finally{wrapper.remove();}
}
function richEditor(){return document.getElementById("agenda-diary-note");}
function rememberRange(){const ed=richEditor(),sel=window.getSelection?.();if(ed&&sel?.rangeCount&&ed.contains(sel.anchorNode)&&ed.contains(sel.focusNode))richRange=sel.getRangeAt(0).cloneRange();}
function restoreRange(){const ed=richEditor();if(!ed)return null;ed.focus();const sel=window.getSelection();if(richRange&&ed.contains(richRange.commonAncestorContainer)){sel.removeAllRanges();sel.addRange(richRange);}return ed;}
function diaryEditor(d,id=""){
 const n=id?diaryNotes(d).find(x=>x.id===id):null;if(id&&!n)return;
 if(!id)window.OrbitaStage7?.inspect?.playEffect?.("newNote");
 richRange=null;diaryDraft={d,id,images:[...(n?.images||[])].filter(safeDiaryImage),busy:false,background:safeColor(n?.background)||""};
 const controls=[["B","bold","Negrito"],["I","italic","Itálico"],["U","underline","Sublinhado"],["S","strikeThrough","Tachado"],["Aa","upper","Maiúsculas"],["aa","lower","Minúsculas"],["≡","justifyLeft","Alinhar à esquerda"],["≡","justifyCenter","Centralizar"],["≡","justifyRight","Alinhar à direita"],["☰","justifyFull","Justificar"],["•","insertUnorderedList","Lista"],["1.","insertOrderedList","Lista numerada"],["↶","undo","Desfazer"],["↷","redo","Refazer"]];
 C.openModal(id?"Editar nota":"Nova nota",'<form id="agenda-diary-editor" class="section-stack diary-editor" data-date="'+a(d)+'" data-id="'+a(id)+'"><div class="field"><input name="title" class="diary-title-input" aria-label="Título da nota" maxlength="120" placeholder="Título" value="'+a(n?.title||"")+'"></div><div class="diary-format-tools rich-tools"><select data-rich="fontName" aria-label="Fonte">'+richFonts.map(x=>'<option>'+e(x)+'</option>').join("")+'</select><select data-rich="fontSize" aria-label="Tamanho">'+[10,12,14,18,24,32,48].map((x,i)=>'<option value="'+(i+1)+'" '+(i===2?"selected":"")+'>'+x+'</option>').join("")+'</select>'+controls.map(([label,act,hint])=>button(label,"diaryFormat",'data-format="'+act+'" title="'+hint+'" aria-label="'+hint+'"')).join("")+'<select data-rich="formatBlock" aria-label="Parágrafo"><option value="p">Texto</option><option value="h1">Título 1</option><option value="h2">Título 2</option><option value="h3">Título 3</option><option value="blockquote">Citação</option></select><label class="rich-color" title="Cor do texto">A<input type="color" data-rich="foreColor" aria-label="Cor do texto" value="#b8a7ee"></label><label class="rich-color" title="Marca-texto">▰<input type="color" data-rich="hiliteColor" aria-label="Marca-texto" value="#efcc70"></label><label class="rich-color" title="Fundo da nota">▣<input type="color" data-rich="background" aria-label="Fundo da nota" value="'+a(diaryDraft.background||"#ffffff")+'"></label>'+button("Tema","diaryResetBg",'title="Usar fundo do tema"')+button("✧","diaryEffect",'title="Efeito de escrita" aria-label="Efeito de escrita" aria-pressed="'+prefs.writingEffect+'"')+button("Imagem","diaryAttach")+'<input id="agenda-diary-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden></div><div id="agenda-diary-note" class="rich-paper diary-formatted" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Texto da nota" data-placeholder="Comece a escrever…"'+noteStyle({background:diaryDraft.background})+'>'+(n?noteMarkup(n):"")+'</div><div id="agenda-diary-images" class="diary-edit-images">'+draftImages()+'</div><div class="modal-footer">'+button("Voltar","diaryDate",'data-date="'+a(d)+'"')+'<button type="submit" class="btn primary">Salvar</button></div></form>');
 diaryDraft.initialTitle=n?.title||"";diaryDraft.initialHtml=richEditor()?.innerHTML||"";diaryDraft.initialBackground=diaryDraft.background;diaryDraft.initialImages=JSON.stringify(diaryDraft.images);
}
function diaryFormat(kind,value){
 const ed=restoreRange();if(!ed)return;
 const sel=window.getSelection();
 if(kind==="upper"||kind==="lower"){
  if(!sel.rangeCount||sel.isCollapsed)return;
  const frag=sel.getRangeAt(0).cloneContents(),walker=document.createTreeWalker(frag,4);
  while(walker.nextNode()){const n=walker.currentNode;n.nodeValue=kind==="upper"?n.nodeValue.toLocaleUpperCase("pt-BR"):n.nodeValue.toLocaleLowerCase("pt-BR");}
  const box=document.createElement("div");box.appendChild(frag);document.execCommand("insertHTML",false,cleanRich(box.innerHTML));
 }else if(kind==="background"){diaryDraft.background=safeColor(value);const bg=diaryDraft.background;ed.removeAttribute("style");if(bg){ed.setAttribute("style",noteStyle({background:bg}).slice(8,-1));}}
 else {const allowed=["bold","italic","underline","strikeThrough","justifyLeft","justifyCenter","justifyRight","justifyFull","insertUnorderedList","insertOrderedList","undo","redo","fontName","fontSize","formatBlock","foreColor","hiliteColor"];if(allowed.includes(kind))document.execCommand(kind,false,value??null);}
 rememberRange();ed.dispatchEvent(new Event("input",{bubbles:true}));
}
async function attachDiary(files){
 const draft=diaryDraft,form=document.getElementById("agenda-diary-editor"),api=window.OrbitaStage8?.inspect;
 if(!draft||draft.busy||!form||!api?.imageData)return;
 draft.busy=true;const submit=form.querySelector('[type="submit"]');if(submit)submit.disabled=true;
 try{for(const file of files){if(draft.images.length>=4){C.notify("Até quatro imagens por nota.");break;}const x=await api.imageData(file);if(diaryDraft!==draft||!form.isConnected)return;draft.images.push(x);}
 }catch(err){C.notify(err.message);}finally{draft.busy=false;if(form.isConnected&&diaryDraft===draft){if(submit)submit.disabled=false;document.getElementById("agenda-diary-images").innerHTML=draftImages();}}
}
function balanceModal(d){
 const snap=C.state.evolution?.closed?.[d],api=window.OrbitaStage4?.inspect;
 if(!snap||!api?.visualSummary)return;
 const r=record(d);
 C.openModal("Balanço · "+dateText(d),'<div class="section-stack agenda-balance">'+api.visualSummary(snap,true)+(r.score!=null?'<div class="card"><strong>Nota pessoal: '+e(scoreLabel(r.score))+' / 10</strong><p class="agenda-text">'+e(r.comment||"")+'</p></div>':"")+'<div class="modal-footer">'+button("Diário","diaryDate",'data-date="'+a(d)+'"')+button("Avaliar","diaryScore",'data-date="'+a(d)+'"')+'</div></div>');
}
function exceptions(id){return C.state.planner?.routineExceptions?.[id]||[];}
function addException(id,from,to){
 const x=entryFor(id),p=C.state.planner;
 if(x?.type!=="habit"||!validDate(from)||!validDate(to)||from<=day()||to<from||to>C.addDays(from,3650))throw Error("Escolha um período futuro válido.");
 if(Object.keys(p.records||{}).some(k=>k.startsWith(id+"@")&&k.slice(id.length+1)>=from&&k.slice(id.length+1)<=to)||Object.keys(C.state.evolution?.closed||{}).some(d=>d>=from&&d<=to))throw Error("O período contém registros protegidos.");
 const ranges=[...exceptions(id),{from,to}].sort((x,y)=>x.from.localeCompare(y.from)),merged=[];
 for(const r of ranges){const last=merged.at(-1);if(last&&r.from<=C.addDays(last.to,1)){if(r.to>last.to)last.to=r.to;}else merged.push({...r});}
 return writeMap("routineExceptions",id,merged);
}
function removeException(id,from,to){
 const old=exceptions(id),range=old.find(r=>r.from===from&&r.to===to);
 if(!range||range.to<=day())throw Error("Período já encerrado.");
 const next=old.filter(r=>r!==range);if(range.from<=day())next.push({from:range.from,to:day()});
 return writeMap("routineExceptions",id,next.sort((x,y)=>x.from.localeCompare(y.from)));
}
function routineModal(id){
 const x=entryFor(id);if(x?.type!=="habit")return;
 const tomorrow=C.addDays(day(),1),start=C.state.date>tomorrow?C.state.date:tomorrow;
 C.openModal("Configurar rotina",'<div class="section-stack"><strong>'+e(x.title)+'</strong><button class="btn ghost" data-s2="editEntry" data-id="'+a(id)+'" data-date="'+a(start)+'">Editar repetição</button><h3>Exceções</h3><form class="section-stack" id="agenda-exception-form" data-id="'+a(id)+'"><div class="form-grid"><div class="field"><label>De</label><input type="date" name="from" min="'+a(tomorrow)+'" value="'+a(start)+'" required></div><div class="field"><label>Até</label><input type="date" name="to" min="'+a(tomorrow)+'" value="'+a(start)+'" required></div></div><button type="submit" class="btn primary">Bloquear período</button></form>'+exceptions(id).map(r=>'<div class="agenda-detail-line"><span>'+e(dateText(r.from))+(r.from!==r.to?" – "+e(dateText(r.to)):"")+'</span>'+(r.to>day()?button("Liberar","releaseException",'data-id="'+a(id)+'" data-from="'+a(r.from)+'" data-to="'+a(r.to)+'"'):"")+'</div>').join("")+'</div>');
}
function copyModal(id){
 const r=registry().find(x=>x.id===id);if(!r)return;
 C.openModal("Copiar atividade",'<form id="agenda-copy-form" data-id="'+a(id)+'" class="section-stack"><strong>'+e(r.title)+'</strong><div class="field"><label>Data de destino</label><input type="date" name="date" min="'+a(day())+'" value="'+a(C.state.date>=day()?C.state.date:C.addDays(day(),1))+'" required></div>'+(r.type==="habit"&&entryFor(id)?.recurrence?.kind&&entryFor(id).recurrence.kind!=="none"?'<label class="checkline"><input type="checkbox" name="repeat" checked> Manter repetição</label>':"")+'<div class="modal-footer"><button class="btn primary" type="submit">Copiar</button></div></form>');
}
const messages=()=>C.state.planner?.futureMessages||{};
function saveMessage(data,id=""){
 const text=String(data.text||"").trim(),date=data.date,display=data.display,old=id?messages()[id]:null;
 if(!text||text.length>4000||!validDate(date)||date<day()||!["modal","discrete","fixed"].includes(display)||id&&(!old||old.deliveredAt))throw Error("Preencha uma mensagem e uma data válida.");
 const key=id||(typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():"msg-"+Date.now()+"-"+Math.random().toString(36).slice(2));
 return writeMap("futureMessages",key,{id:key,text,date,display,createdAt:old?.createdAt||new Date().toISOString(),deliveredAt:""});
}
function dueMessages(reference=day()){return Object.values(messages()).filter(x=>!x.deliveredAt&&x.date<=reference).sort((a,b)=>a.date.localeCompare(b.date)||a.createdAt.localeCompare(b.createdAt));}
function acknowledge(id,keep=false){
 const m=messages()[id];if(!m||m.deliveredAt||m.date>day())return false;
 const p=C.state.planner,oldM=p.futureMessages,oldJ=p.dayJournal;
 if(keep){
  const r=record(day());if(diaryNotes(day()).length>=100)throw Error("Limite de notas para este dia.");const note={id:diaryId(),title:"Mensagem de "+dateText(stampDate(m.createdAt)),text:m.text,format:"plain",images:[],createdAt:new Date().toISOString()};
  p.dayJournal={...journal(),[day()]:{...r,notes:[...(r.notes||[]),note],updatedAt:new Date().toISOString()}};
 }
 p.futureMessages={...messages(),[id]:{...m,deliveredAt:new Date().toISOString()}};
 if(C.save()===false){p.futureMessages=oldM;if(oldJ===undefined)delete p.dayJournal;else p.dayJournal=oldJ;throw Error("Não foi possível salvar.");}return true;
}
let messagePage=0;
function messagesModal(){
 const list=Object.values(messages()).sort((a,b)=>Number(!!a.deliveredAt)-Number(!!b.deliveredAt)||a.date.localeCompare(b.date)),pages=Math.max(1,Math.ceil(list.length/10));messagePage=Math.min(messagePage,pages-1);
 C.openModal("Mensagens para o futuro",'<div class="section-stack">'+button("+ Mensagem","newMessage","","btn primary")+list.slice(messagePage*10,messagePage*10+10).map(m=>'<details class="agenda-result"><summary><div><strong>'+e(dateText(m.date))+'</strong><small>'+e(m.deliveredAt?"Recebida":"Agendada")+'</small></div><span>›</span></summary><p class="agenda-text">'+e(m.text)+'</p>'+(!m.deliveredAt?'<div class="agenda-result-actions">'+button("Editar","editMessage",'data-id="'+a(m.id)+'"')+button("Cancelar","cancelMessage",'data-id="'+a(m.id)+'"')+'</div>':"")+'</details>').join("")+(list.length?"":'<p class="note">Nenhuma mensagem.</p>')+(pages>1?'<div class="agenda-pager">'+button("‹","messagePage",'data-step="-1" '+(messagePage===0?"disabled":""))+'<small>'+(messagePage+1)+' / '+pages+'</small>'+button("›","messagePage",'data-step="1" '+(messagePage+1===pages?"disabled":""))+'</div>':"")+'</div>');
}
function messageEditor(id=""){
 const m=id?messages()[id]:null;if(id&&(!m||m.deliveredAt))return;
 const date=m?.date>=day()?m.date:C.state.date>day()?C.state.date:day();
 C.openModal("Mensagem para o futuro",'<form id="agenda-message-form" class="section-stack" data-id="'+a(id)+'"><div class="field"><label>Mensagem</label><textarea name="text" required rows="5" maxlength="4000">'+e(m?.text||"")+'</textarea></div><div class="field"><label>Data de entrega</label><input type="date" name="date" min="'+a(day())+'" value="'+a(date)+'" required></div><div class="field"><label>Apresentação</label><select name="display">'+opts([["modal","Janela ao iniciar o dia"],["discrete","Aviso discreto"],["fixed","Mensagem fixada"]],m?.display||"discrete")+'</select></div><div class="modal-footer"><button type="submit" class="btn primary">Agendar</button></div></form>');
}
let shownMessages=new Set(),deliveryTimer=null;
function homeMessages(){
 if(C.state.date!==day())return "";
 const due=dueMessages();if(!due.length)return "";
 const fixed=due.filter(m=>m.display==="fixed").slice(0,3);
 const others=due.filter(m=>m.display!=="fixed");
 return '<div class="agenda-delivery">'+fixed.map(m=>'<section class="card agenda-message-card"><strong>Mensagem do passado</strong><p class="agenda-text">'+e(m.text)+'</p><div class="row">'+button("Guardar no diário","keepMessage",'data-id="'+a(m.id)+'"')+button("Fechar","ackMessage",'data-id="'+a(m.id)+'"')+'</div></section>').join("")+(others.length||due.length>fixed.length+others.length?'<div class="agenda-message-alert">'+iconBtn("mail","Mensagens recebidas","openDelivery")+'</div>':"")+'</div>';
}
function deliveryModal(id=""){
 const m=id?messages()[id]:dueMessages()[0];if(!m||m.deliveredAt||m.date>day())return;
 shownMessages.add(m.id);C.openModal("Mensagem do passado",'<div class="section-stack"><small>Escrita em '+e(dateText(stampDate(m.createdAt)))+'</small><p class="agenda-text">'+e(m.text)+'</p><div class="modal-footer">'+button("Guardar no diário","keepMessage",'data-id="'+a(m.id)+'"')+button("Fechar","ackMessage",'data-id="'+a(m.id)+'"',"btn primary")+'</div></div>');
}
function afterRender(route){paintNav();
 if(deliveryTimer!==null){clearTimeout(deliveryTimer);deliveryTimer=null;}
 if(route!=="inicio"||C.state.date!==day())return;
 const m=dueMessages().find(x=>x.display==="modal"&&!shownMessages.has(x.id));if(!m)return;
 deliveryTimer=setTimeout(()=>{deliveryTimer=null;if(document.getElementById("view")?.dataset.route==="inicio"&&C.state.date===day()&&!document.getElementById("modal-host")?.innerHTML)deliveryModal(m.id);},100);
}
function journalInline(d){
 const r=record(d);
 return '<div class="agenda-journal"><div class="agenda-journal-controls">'+button(diaryNotes(d).length?diaryNotes(d).length+" nota(s)":"+ Nota","diary")+(d<=day()?button(r.score==null?"Avaliar":"Nota "+scoreLabel(r.score),"score"):"")+'</div>'+(diaryNotes(d).length?'<button class="agenda-note-preview" type="button" data-agenda="diary" title="Abrir diário">'+e(diaryNotes(d).at(-1).title||diaryNotes(d).at(-1).text)+'</button>':"")+(r.comment?'<button class="agenda-note-preview" type="button" data-agenda="score" title="Abrir avaliação">'+e(r.comment)+'</button>':"")+'</div>';
}
function daily(d){
 const l=loadOn(d),ev=dayEvents(d),closed=!!C.state.evolution?.closed?.[d]||(C.state.planner?.closedDays||[]).includes(d),all=rowsOn(d);
 const filtered=all.filter(x=>(scope==="all"?prefs[x.type]!==false&&x.type!=="habit":x.type===scope)&&(prefs.done||x.status!=="done"));
 const habits=all.filter(x=>x.type==="habit"&&(prefs.done||x.status!=="done"));
 const ordered=[...filtered].sort((x,y)=>({focus:0,task:1,habit:2}[x.type]??3)-({focus:0,task:1,habit:2}[y.type]??3)||(x.startTime||"99:99").localeCompare(y.startTime||"99:99")||String(x.title||"").localeCompare(String(y.title||""),"pt-BR"));
 const total=ordered.length,pages=Math.max(1,Math.ceil(total/8));page=Math.min(page,pages-1);
 const row=x=>'<div class="agenda-task"><div><strong>'+(pinned(x.id)?'★ ':"")+e(x.displayTitle||x.title||"Sem título")+'</strong><small>'+e([labels[x.type],x.startTime,x.estimatedMin!=null?hours(x.estimatedMin):"",statusLabel[x.status]||"Pendente"].filter(Boolean).join(" · "))+'</small></div>'+button("⋯","recordMenu",'data-id="'+a(x.id)+'" aria-label="Opções de '+a(x.displayTitle||x.title)+'"')+'</div>';
 const rows=ordered.slice(page*8,page*8+8).map(row).join("");
 const routineGroup=scope==="all"&&habits.length?'<details class="agenda-routine-group" '+(prefs.habitsInAll?"open":"")+'><summary>Rotinas <small>'+habits.length+'</small></summary>'+habits.map(row).join("")+'</details>':"";
 const ss=C.state.evolution?.closed?.[d]?.studies||(C.state.studies?.sessions||[]).filter(x=>x.date===d&&!x.archived);
 const busy=window.OrbitaStage6?.inspect?.occupied?.(d)||[];
 return '<div class="agenda-day-layout"><section class="card agenda-day-panel"><div class="agenda-day-head"><div><h2>'+e(C.dateLabel(d,true))+'</h2><small>'+e(l.rest?"Descanso":l.available==null?"Disponibilidade —":hours(l.available)+" livres")+(l.conflicts?' · '+l.conflicts+' conflitos':'')+'</small></div>'+button("⋯","menu",'aria-label="Opções do dia" data-date="'+a(d)+'"')+'</div><div class="agenda-metrics agenda-load"><span>Estudos <b>'+e(hours(l.study))+'</b></span><span>Atividades <b>'+e(hours(l.other))+'</b></span><span>Disponível <b>'+e(l.rest?"Descanso":l.available==null?"—":hours(l.available))+'</b></span></div>'+'<div class="agenda-list-head"><div class="agenda-filters">'+["all","focus","task","habit"].map(t=>button(t==="all"?"Tudo":labels[t],"scope",'data-type="'+t+'" aria-pressed="'+(scope===t)+'"')).join("")+'</div>'+(!closed?button("+ Adicionar","addMenu"):"")+'</div><div class="agenda-tasks">'+(rows||(!routineGroup?'<p class="agenda-empty">Sem atividades</p>':""))+'</div>'+(pages>1?'<div class="agenda-pager">'+button("‹","page",'data-step="-1" '+(page===0?"disabled":""))+'<small>'+(page+1)+' / '+pages+'</small>'+button("›","page",'data-step="1" '+(page+1>=pages?"disabled":""))+'</div>':"")+routineGroup+(busy.length?'<details class="agenda-day-detail"><summary>Compromissos <small>'+busy.length+'</small></summary>'+busy.map(x=>'<div class="agenda-detail-line">'+e(x.title)+'<small>'+e(x.start+"–"+x.end)+'</small></div>').join("")+'</details>':"")+'</section><section class="card agenda-side"><div class="agenda-side-head"><h2>Dia</h2>'+iconBtn("book","Abrir diário","diary")+'</div>'+journalInline(d)+(C.state.evolution?.closed?.[d]?button("Balanço do dia","balance",'data-date="'+a(d)+'"'):"")+'<div class="agenda-record-links">'+button("Criadas "+ev.created.length,"daySearch",'data-filter="created"')+button("Concluídas "+ev.completed.length,"daySearch",'data-filter="completed"')+'</div>'+button("Consultar registros","search")+button("Outros diários","diary",'data-date="'+a(d)+'"')+(ss.length?'<section class="agenda-side-summary"><h3>Estudos</h3>'+ss.slice(0,4).map(x=>'<div class="agenda-detail-line">'+e(x.discipline||window.OrbitaStage3?.inspect?.plannerLabel?.(x)||"Sessão")+'<small>'+e(hours(x.plannedMin))+'</small></div>').join("")+(ss.length>4?'<details class="agenda-day-detail"><summary>Mais '+(ss.length-4)+' sessões</summary>'+ss.slice(4).map(x=>'<div class="agenda-detail-line">'+e(x.discipline||window.OrbitaStage3?.inspect?.plannerLabel?.(x)||"Sessão")+'<small>'+e(hours(x.plannedMin))+'</small></div>').join("")+'</details>':"")+'</section>':"")+'</section></div>';
}
function toolbar(d){
 return '<div class="agenda-toolbar"><div class="agenda-nav"><div class="date-nav">'+button("‹","period",'aria-label="Período anterior" data-step="-1" '+(!canPrevious(d)?"disabled":""),"btn square")+'<button class="btn date-button" data-action="jumpDate" title="Escolher data">'+e(periodTitle(d))+' ▾</button>'+button("›","period",'aria-label="Próximo período" data-step="1"',"btn square")+'</div>'+button("Hoje","today")+'</div><div class="agenda-tools">'+iconBtn("search","Buscar","search")+iconBtn("filter","Exibição","settings")+iconBtn("mail","Mensagens para o futuro","messages")+'<select class="agenda-view-select" aria-label="Visualização" data-agenda-view><option value="day" '+(mode==="day"?"selected":"")+'>Dia</option><option value="week" '+(mode==="week"?"selected":"")+'>Semana</option><option value="month" '+(mode==="month"?"selected":"")+'>Mês</option></select></div></div>';
}
function decorate(route,base){
 if(route==="inicio")return homeMessages()+base+comparison(C.state.date);
 if(route==="diario")route="planejamento";
 if(route!=="planejamento")return base;
 const d=C.state.date;
 return '<div class="agenda-shell">'+toolbar(d)+calendar(d)+daily(d)+'</div>';
}
function selectDate(d){if(!validDate(d))return false;if(C.state.date!==d){C.state.date=d;C.save();}page=0;scope="all";C.render();return true;}
function currentWeek(render=true){mode="week";runRetention();if(render)selectDate(day());else{page=0;scope="all";if(C.state.date!==day()){C.state.date=day();C.save();}}}
function shiftDate(n){return selectDate(C.addDays(C.state.date,n));}
let navLevel=2,navArea="",navUntil=0,navTimer=null;
function hideNav(){navUntil=0;clearTimeout(navTimer);navTimer=null;const v=document.getElementById("view");if(v)delete v.dataset.agendaHint;}
function paintNav(){
 const v=document.getElementById("view");if(!v)return;
 const area=v.dataset.area;
 if(!["planejamento","organizar","perfil"].includes(area)){hideNav();delete v.dataset.agendaLevel;navArea="";return;}
 if(area!==navArea){hideNav();navArea=area;navLevel=area==="planejamento"?2:0;}
 if(area==="planejamento")navLevel=Math.min(v.dataset.route==="estudos"?1:2,navLevel);else navLevel=0;
 v.dataset.agendaLevel=String(navLevel);
 if(navUntil>Date.now())v.dataset.agendaHint="true";else delete v.dataset.agendaHint;
}
function showNav(){navUntil=Date.now()+850;clearTimeout(navTimer);paintNav();navTimer=setTimeout(hideNav,850);}
document.addEventListener("pointerdown",hideNav,{passive:true});
function navigateKey(key,route){
 if(["agenda-context","s3-plan-context","org-context"].some(id=>{const el=document.getElementById(id);return el&&!el.hidden&&el.getClientRects?.().length>0;}))return false;
 const v=document.getElementById("view"),area=v?.dataset.area;
 if(!["planejamento","organizar","perfil"].includes(area))return false;
 paintNav();const study=route==="estudos"&&area==="planejamento";
 if(key==="ArrowUp"||key==="ArrowDown"){if(area==="planejamento")navLevel=Math.min(study?1:2,Math.max(0,navLevel+(key==="ArrowUp"?-1:1)));showNav();return true;}
 const n=key==="ArrowRight"?1:-1;
 if(navLevel===0||area!=="planejamento"){
  const tabs=Array.from(v.querySelectorAll(".orb-area-tabs .orb-area-tab")),index=tabs.findIndex(b=>b.classList.contains("is-active"));
  const next=tabs[index+n];if(next&&index>=0)next.click();paintNav();return true;
 }
 if(study){document.querySelector('[data-s3="'+(n<0?"planPrevWeek":"planNextWeek")+'"]')?.click();paintNav();return true;}
 if(navLevel===1){if(n>0||canPrevious(C.state.date)){const next=stepDate(C.state.date,n);selectDate(next<C.state.firstAccess?C.state.firstAccess:next);}}else shiftDate(n);paintNav();return true;
}
let agendaMenuAnchor=null;
function menuClose(restore=false){const menu=document.getElementById("agenda-context");if(!menu)return false;menu.remove();if(restore&&agendaMenuAnchor?.isConnected)agendaMenuAnchor.focus?.({preventScroll:true});agendaMenuAnchor=null;return true;}
function actionMarkup(d,onlyAdd=false){
 const closed=!!C.state.evolution?.closed?.[d]||(C.state.planner?.closedDays||[]).includes(d);
 const create=closed?"":['focus','task','habit'].map(t=>'<button type="button" data-s2="newEntry" data-type="'+t+'">+ '+({focus:"Foco",task:"Tarefa",habit:"Rotina"}[t])+'</button>').join("");
 if(onlyAdd)return create;
 const group=C.compactGroup||((l,h)=>h);return button("Diário","diary","","")+(d<=day()?button("Avaliar dia","score","",""):"")+'<button type="button" data-s2="copyPlan">Copiar planejamento</button>'+button("Registros do dia","daySearch",'data-filter="all"',"")+(!closed?group("Criar",create)+group("Configurar",'<button type="button" data-s2="pause" data-date="'+a(d)+'">Descanso / pausa</button><button type="button" data-action="editThisAvailability">Disponibilidade</button>'):"");
}
function openMenu(d,x,y,onlyAdd=false,anchor=null){
 if(!editing()||!validDate(d))return;
 if(C.state.date!==d)selectDate(d);
 menuClose();const menu=document.createElement("div");menu.id="agenda-context";menu.className="agenda-context orb-menu-popup";menu.setAttribute("data-orb-compact","");menu.setAttribute("role","group");menu.setAttribute("aria-label","Opções da data");menu.innerHTML=actionMarkup(d,onlyAdd);
 document.body.appendChild(menu);agendaMenuAnchor=anchor?.isConnected?anchor:null;menu.style.left=Math.max(8,Math.min(x,window.innerWidth-menu.offsetWidth-8))+"px";menu.style.top=Math.max(8,Math.min(y,window.innerHeight-menu.offsetHeight-8))+"px";menu.querySelector("button")?.focus();
}
function resultHtml(records,s){
 const result=searchResult(records,s),list=s.from&&s.from===s.to&&s.type==="all"?[...result.list].sort((a,b)=>Number(a.type==="habit")-Number(b.type==="habit")):result.list,pages=Math.max(1,Math.ceil(list.length/10));s.page=Math.max(0,Math.min(s.page,pages-1));
 return (result.similar?'<p class="note">Nenhum resultado exato. Resultados semelhantes:</p>':"")+'<div class="agenda-results-head"><small>'+list.length+' registros</small><div class="agenda-pager">'+button("‹","searchPage",'data-step="-1" '+(s.page===0?"disabled":""))+'<small>'+(s.page+1)+' / '+pages+'</small>'+button("›","searchPage",'data-step="1" '+(s.page+1===pages?"disabled":""))+'</div></div>'+list.slice(s.page*10,s.page*10+10).map(r=>'<details class="agenda-result"><summary><div><strong>'+(r.pinned?'★ ':"")+e(r.title)+'</strong><small>'+e(labels[r.type]||"Atividade")+' · Criada: '+e(dateText(r.created))+(r.completed?' · Concluída: '+e(dateText(r.completed)):"")+'</small></div><span>›</span></summary><div class="agenda-result-body"><div class="agenda-result-actions">'+button("⋯","recordMenu",'data-id="'+a(r.id)+'" aria-label="Opções do registro"')+'</div>'+(r.type==="habit"?'<small>'+r.occurrences.filter(x=>x.status==="done").length+' realizadas · '+r.occurrences.filter(x=>x.status==="notdone").length+' não realizadas</small>':"")+(r.occurrences.length?r.occurrences.slice(0,15).map(x=>'<div class="agenda-detail-line"><span>'+e(dateText(x.date))+'</span><small>'+e(statusLabel[x.status]||"Sem registro")+(x.actualMin!=null?" · "+e(hours(x.actualMin)):"")+'</small></div>').join(""):'<small>Sem registros de execução</small>')+(r.occurrences.length>15?'<button type="button" data-agenda="fullHistory" data-id="'+a(r.id)+'" class="btn small ghost">Histórico completo</button>':"")+'</div></details>').join("")+(!list.length?'<p class="agenda-empty">Nenhum resultado</p>':"");
}
let searchCache=[];
const opts=(items,sel)=>items.map(([v,l])=>'<option value="'+a(v)+'" '+(v===sel?"selected":"")+'>'+e(l)+'</option>').join("");
function searchModal(filter="all",date="",keep=false){
 if(!keep)searchState={q:"",type:"all",sort:"recent",filter,archive:"active",from:date,to:date,page:0,pinnedOnly:false};searchCache=registry();
 C.openModal("Registros",'<div class="agenda-search"><div class="agenda-search-bar"><input id="agenda-query" data-search="q" value="'+a(searchState.q)+'" placeholder="Pesquisar registros" aria-label="Pesquisar" autocomplete="off">'+iconBtn("filter","Filtros","toggleFilters")+'</div><div id="agenda-search-controls" hidden><div class="agenda-search-filters"><select data-search="type" aria-label="Tipo">'+opts([["all","Tudo"],["focus","Focos"],["task","Secundárias"],["habit","Rotinas"]],searchState.type)+'</select><select data-search="sort" aria-label="Ordenar">'+opts([["recent","Mais recentes"],["old","Mais antigas"],["alpha","A–Z"],["completed","Conclusão"]],searchState.sort)+'</select><select data-search="filter" aria-label="Registros">'+opts([["all","Todos"],["created","Criadas"],["completed","Concluídas"]],searchState.filter)+'</select><select data-search="archive" aria-label="Arquivo">'+opts([["active","Não arquivadas"],["archived","Arquivadas"],["all","Todas"]],searchState.archive)+'</select></div><div class="agenda-search-dates"><label>De <input type="date" data-search="from" value="'+a(searchState.from)+'"></label><label>Até <input type="date" data-search="to" value="'+a(searchState.to)+'"></label></div><label class="checkline"><input type="checkbox" id="agenda-pinned-only" '+(searchState.pinnedOnly?"checked":"")+'> Destacadas</label></div><div id="agenda-results">'+resultHtml(searchCache,searchState)+'</div></div>');
 document.getElementById("agenda-query")?.focus();
}
function recordMenu(id){
 const r=registry().find(x=>x.id===id);if(!r)return;
 const attrs='data-id="'+a(id)+'"',item=(label,act,tone="")=>button(label,act,attrs,"orb-menu-action "+tone),group=C.compactGroup||((l,h)=>h);
 C.openModal(r.title,'<div class="orb-menu-modal" data-orb-compact>'+
 (entryFor(id)&&!C.state.evolution?.closed?.[C.state.date]?'<button type="button" class="orb-menu-action" data-s2="moreEntry" data-id="'+a(id)+'" data-date="'+a(C.state.date)+'">Gerenciar atividade</button>':"")+
 item("Histórico","fullHistory")+item("Copiar","copyRecord")+item(r.archived?"Desarquivar":"Arquivar","archiveRecord")+(entryFor(id)?item("Excluir","eraseRecord","orb-menu-danger"):"")+
 group("Organizar",item(r.pinned?"Retirar destaque":"Destacar","pinRecord")+(entryFor(id)?.type==="habit"?item("Configurar rotina","routine"):""))+item("Voltar","backSearch")+'</div>');
}

function updateSearch(){const r=document.getElementById("agenda-results");if(r)r.innerHTML=resultHtml(searchCache,searchState);}
function settingsModal(){
 C.openModal("Exibição",'<div class="agenda-settings">'+[["load","Carga no calendário"],["done","Concluídas"],["focus","Focos"],["task","Secundárias"],["habit","Rotinas"],["habitsInAll","Expandir rotinas em Tudo"]].map(([k,l])=>'<label class="checkline"><span>'+l+'</span><input type="checkbox" data-agenda-pref="'+k+'" '+(prefs[k]?"checked":"")+'></label>').join("")+'</div><div class="modal-footer">'+button("Retenção","retention","","btn ghost")+'</div>');
}
function editing(){return document.getElementById("view")?.dataset.route==="planejamento";}
function modal(kind,d=C.state.date,returnDiary=false){
 const r=record(d),score=kind==="score";
 if(!editing()||!validDate(d)||score&&d>day())return;
 C.openModal(score?"Avaliação":"Nota do dia",'<form id="agenda-journal-form" class="section-stack" data-kind="'+kind+'" data-date="'+a(d)+'" '+(returnDiary?'data-return="diary"':"")+' >'+(score?'<div class="field"><label for="agenda-score">Nota (0–10)</label><div class="agenda-score-control"><output id="agenda-score-value">'+(r.score==null?"—":scoreLabel(r.score))+'</output><input id="agenda-score" type="range" min="0" max="10" step="0.5" value="'+a(r.score??5)+'" aria-label="Nota de 0 a 10"><input type="hidden" id="agenda-score-saved" name="score" value="'+a(r.score??"")+'"><div class="score-ends"><span>0</span><span>10</span></div>'+'</div></div>':"")+'<div class="field"><label for="agenda-comment">'+(score?"Comentário (opcional)":"Nota")+'</label><textarea id="agenda-comment" name="text" rows="4" maxlength="4000">'+e(score?r.comment||"":r.note||"")+'</textarea></div><div class="modal-footer"><button type="button" class="btn ghost" data-agenda="clear" data-kind="'+kind+'" data-date="'+a(d)+'">Limpar</button><button type="submit" class="btn primary">Salvar</button></div></form>');
}

document.addEventListener("selectionchange",rememberRange);
document.addEventListener("pointerup",ev=>{if(ev.target?.id==="agenda-score")ev.target.dispatchEvent(new Event("input",{bubbles:true}));});
document.addEventListener("keydown",ev=>{if(ev.target?.id==="agenda-score"&&(ev.key==="Enter"||ev.key===" ")){ev.preventDefault();ev.target.dispatchEvent(new Event("input",{bubbles:true}));}});
document.addEventListener("pointerdown",ev=>{if(ev.target.closest?.(".rich-tools button")){rememberRange();ev.preventDefault();}else if(ev.target.closest?.(".rich-tools select,.rich-tools input"))rememberRange();},true);
document.addEventListener("paste",ev=>{if(ev.target.closest?.("#agenda-diary-note")){ev.preventDefault();const files=Array.from(ev.clipboardData?.files||[]);if(files.length){void attachDiary(files);return;}document.execCommand("insertText",false,ev.clipboardData?.getData("text/plain")||"");}});
document.addEventListener("drop",ev=>{if(ev.target.closest?.("#agenda-diary-note")){ev.preventDefault();const files=Array.from(ev.dataTransfer?.files||[]);if(files.length)void attachDiary(files);else document.execCommand("insertText",false,ev.dataTransfer?.getData("text/plain")||"");}});
document.addEventListener("contextmenu",ev=>{
 const b=ev.target.closest?.('[data-agenda="date"]');if(!b||!editing()||b.disabled)return;
 ev.preventDefault();ev.stopPropagation();openMenu(b.dataset.date,ev.clientX,ev.clientY,false,b);
},true);
document.addEventListener("keydown",ev=>{
 if(C.handleCompactKey?.(ev))return;
 if(!editing())return;
 if(document.querySelector?.(".diary-book")&&["ArrowLeft","ArrowRight"].includes(ev.key)&&!ev.ctrlKey&&!ev.altKey&&!ev.metaKey){ev.preventDefault();ev.stopImmediatePropagation();bookStep(ev.key==="ArrowRight"?1:-1);return;}
 if(ev.key==="Escape"&&document.getElementById("agenda-context")){menuClose();ev.preventDefault();ev.stopImmediatePropagation();return;}
 const target=ev.target;if(ev.defaultPrevented||ev.isComposing||ev.ctrlKey||ev.altKey||ev.metaKey||document.getElementById("modal-host")?.innerHTML||target?.closest?.("input,textarea,select,[contenteditable]"))return;
 if((ev.key==="ContextMenu"||ev.key==="F10"&&ev.shiftKey)&&target?.matches?.('[data-agenda="date"]')&&!target.disabled){ev.preventDefault();const r=target.getBoundingClientRect();openMenu(target.dataset.date,r.left,r.bottom,false,target);return;}
 if(ev.shiftKey||ev.repeat||document.getElementById("view")?.dataset.route==="diario")return;
 if(ev.key==="/"){ev.preventDefault();searchModal();}
 if(ev.key.toLowerCase()==="h"){ev.preventDefault();selectDate(day());}
 if(ev.key.toLowerCase()==="g"){ev.preventDefault();document.querySelector('#view .agenda-toolbar [data-action="jumpDate"]')?.click();}
},true);
document.addEventListener("click",ev=>{
 const b=ev.target.closest?.("[data-agenda]"),inMenu=!!ev.target.closest?.("#agenda-context");
 if(!inMenu&&!b)menuClose();
 if(inMenu&&!b){setTimeout(menuClose,0);return;}
 if(!b)return;
 const act=b.dataset.agenda;
 if(!editing()){
  if(document.getElementById("view")?.dataset.route!=="inicio"||!["openDelivery","ackMessage","keepMessage"].includes(act))return;
  ev.preventDefault();try{if(act==="openDelivery")deliveryModal(dueMessages().find(m=>m.display!=="fixed")?.id||"");else if(acknowledge(b.dataset.id,act==="keepMessage")){C.closeModal();C.render();}}catch(err){C.notify(err.message);}return;
 }
 if(act==="menu"||act==="addMenu"){ev.preventDefault();const rect=b.getBoundingClientRect();openMenu(C.state.date,rect.left,rect.bottom,act==="addMenu",b);return;}
 menuClose();ev.preventDefault();
 if(act==="date"){navLevel=2;selectDate(b.dataset.date);}
 else if(act==="period"){navLevel=1;const n=Number(b.dataset.step);if(n<0&&!canPrevious(C.state.date))return;const next=stepDate(C.state.date,n);selectDate(next<C.state.firstAccess?C.state.firstAccess:next);}
 else if(act==="today")selectDate(day());
 else if(act==="scope"){scope=b.dataset.type;page=0;C.render();}
 else if(act==="page"){page=Math.max(0,page+Number(b.dataset.step));C.render();}
 else if(act==="search")searchModal();
 else if(act==="toggleFilters"){const n=document.getElementById("agenda-search-controls");if(n)n.hidden=!n.hidden;}
 else if(act==="recordMenu")recordMenu(b.dataset.id);
 else if(act==="pinRecord"){try{const r=registry().find(x=>x.id===b.dataset.id);if(r){setPinned(r.id,!r.pinned);searchModal("all","",true);}}catch(err){C.notify(err.message);}}
 else if(act==="copyRecord")copyModal(b.dataset.id);
 else if(act==="routine")routineModal(b.dataset.id);
 else if(act==="releaseException"){try{removeException(b.dataset.id,b.dataset.from,b.dataset.to);routineModal(b.dataset.id);C.render();}catch(err){C.notify(err.message);}}
 else if(act==="diary")diaryModal(b.dataset.date||C.state.date,true);
 else if(act==="diaryBook")bookModal(b.dataset.date||C.state.date);
 else if(act==="bookStep")bookStep(Number(b.dataset.step));
 else if(act==="bookTheme"){prefs.bookDark=!prefs.bookDark;savePrefs();bookModal(bookDate,bookIndex);}
 else if(act==="bookSound"){prefs.bookSound=!prefs.bookSound;savePrefs();b.setAttribute("aria-pressed",String(prefs.bookSound));b.title=prefs.bookSound?"Silenciar virada de página":"Ativar som da página";}
 else if(act==="diaryResetBg"){if(diaryDraft){diaryDraft.background="";richEditor()?.removeAttribute("style");}}
 else if(act==="diaryEffect"){prefs.writingEffect=!prefs.writingEffect;savePrefs();b.setAttribute("aria-pressed",String(prefs.writingEffect));}
 else if(act==="diaryTitle")diaryTitleModal(b.dataset.date);
 else if(act==="diaryNew"||act==="diaryEdit")diaryEditor(b.dataset.date,b.dataset.id||"");
 else if(act==="diaryNoteMenu")diaryNoteMenu(b.dataset.date,b.dataset.id);
 else if(act==="diaryDelete"){if(window.confirm("Excluir esta nota?"))try{removeDiaryNote(b.dataset.date,b.dataset.id);C.render();diaryModal(b.dataset.date);}catch(err){C.notify(err.message);}}
 else if(act==="diaryFormat")diaryFormat(b.dataset.format);
 else if(act==="diaryAttach")document.getElementById("agenda-diary-file")?.click();
 else if(act==="diaryRemoveImage"){if(diaryDraft&&!diaryDraft.busy){diaryDraft.images.splice(Number(b.dataset.index),1);document.getElementById("agenda-diary-images").innerHTML=draftImages();}}
 else if(act==="toggleHabits"){prefs.habitsInAll=!prefs.habitsInAll;savePrefs();page=0;C.render();}
 else if(act==="diaryDate"){diaryModal(b.dataset.date);}
 else if(act==="diaryPage"){diaryPage=Math.max(0,diaryPage+Number(b.dataset.step));const n=document.getElementById("agenda-diary-list");if(n)n.innerHTML=diaryList();}
 else if(act==="diaryScore"){if(diaryCanLeave())modal("score",b.dataset.date,true);}
 else if(act==="balance"){if(diaryCanLeave())balanceModal(b.dataset.date);}
 else if(act==="messages")messagesModal();
 else if(act==="messagePage"){messagePage=Math.max(0,messagePage+Number(b.dataset.step));messagesModal();}
 else if(act==="newMessage")messageEditor();
 else if(act==="editMessage")messageEditor(b.dataset.id);
 else if(act==="cancelMessage"){try{const m=messages()[b.dataset.id];if(m&&!m.deliveredAt&&window.confirm("Cancelar mensagem?")){writeMap("futureMessages",m.id,undefined);messagesModal();}}catch(err){C.notify(err.message);}}
 else if(act==="daySearch")searchModal(b.dataset.filter||"all",C.state.date);
 else if(act==="retention")retentionModal();
 else if(act==="saveRetention"){const n=Number(document.getElementById("agenda-retention-months")?.value);if(setRetention(n)){const count=runRetention();C.closeModal();C.render();C.notify(count?count+" registro(s) removido(s).":"Preferência salva.");}else C.notify("Não foi possível salvar.");}
 else if(act==="eraseRecord")confirmErasure(b.dataset.id);
 else if(act==="eraseConfirmed"){try{eraseEntry(b.dataset.id);C.closeModal();C.render();C.notify("Atividade excluída.");}catch(err){C.notify(err.message);}}
 else if(act==="archiveRecord"){const r=registry().find(x=>x.id===b.dataset.id);if(r&&setArchived(r.id,!r.archived)){searchModal("all","",true);}else C.notify("Não foi possível salvar.");}
 else if(act==="searchPage"){searchState.page+=Number(b.dataset.step);updateSearch();}
 else if(act==="fullHistory"){const r=registry().find(x=>x.id===b.dataset.id);if(r){C.openModal(r.title,'<div class="agenda-full-history">'+r.occurrences.map(x=>'<div class="agenda-detail-line">'+e(dateText(x.date))+'<small>'+e(statusLabel[x.status]||"Sem registro")+'</small></div>').join("")+'</div><button type="button" class="btn small ghost" data-agenda="backSearch">Voltar</button>');}}
 else if(act==="backSearch"){searchModal("all","",true);}
 else if(act==="settings")settingsModal();
 else if(act==="scoreSelect"){const n=document.getElementById("agenda-score");if(n){document.getElementById("agenda-score-saved").value=n.value;document.getElementById("agenda-score-value").textContent=scoreLabel(Number(n.value));b.remove();}}
 else if(act==="note")diaryModal(C.state.date);
 else if(act==="score")modal(act);
 else if(act==="clear"){try{put(b.dataset.date,b.dataset.kind==="score"?{score:null,comment:""}:{note:""});C.closeModal();C.render();}catch(err){C.notify(err.message);}}
});
document.addEventListener("input",ev=>{if(!editing())return;const type=String(ev.inputType||"");if(!ev.isComposing&&(ev.target?.id==="agenda-diary-note"||ev.target?.matches?.('#agenda-diary-editor [name="title"]'))){if(type.startsWith("delete"))window.OrbitaStage7?.inspect?.playEffect?.("erase");else if(["insertText","insertCompositionText","insertLineBreak","insertParagraph"].includes(type))window.OrbitaStage7?.inspect?.playEffect?.("write");}if(ev.target?.id==="agenda-diary-note"){const n=ev.target;if(prefs.writingEffect){n.classList.remove("writing");void n.offsetWidth;n.classList.add("writing");}rememberRange();return;}if(ev.target?.id==="agenda-score"){const out=document.getElementById("agenda-score-value");if(out)out.textContent=scoreLabel(Number(ev.target.value));const hidden=document.getElementById("agenda-score-saved");if(hidden)hidden.value=ev.target.value;document.querySelector('[data-agenda="scoreSelect"]')?.remove();return;}if(ev.target?.id==="agenda-diary-query"){diaryQuery=ev.target.value;diaryPage=0;const n=document.getElementById("agenda-diary-list");if(n)n.innerHTML=diaryList();return;}const k=ev.target?.dataset?.search;if(k==="q"){searchState.q=ev.target.value;searchState.page=0;updateSearch();}});
document.addEventListener("focusout",ev=>{if(ev.target?.id==="agenda-diary-note"||ev.target?.matches?.('#agenda-diary-editor [name="title"]'))window.OrbitaStage7?.inspect?.stopDiaryEffect?.();});
document.addEventListener("change",ev=>{
 if(!editing())return;const t=ev.target,k=t?.dataset?.search,p=t?.dataset?.agendaPref;
 if(t?.dataset?.rich){diaryFormat(t.dataset.rich,t.value);return;}
 if(t?.id==="agenda-diary-file"){void attachDiary(Array.from(t.files||[]));t.value="";return;}
 if(t?.id==="agenda-diary-date"){if(validDate(t.value)&&diaryCanLeave())diaryModal(t.value);else t.value=diaryDate;return;}
 else if(t?.id==="agenda-diary-only"){diaryOnly=t.checked;const n=document.getElementById("agenda-diary-list");if(n)n.hidden=!diaryOnly;return;}
 else if(t?.id==="agenda-pinned-only"){searchState.pinnedOnly=t.checked;searchState.page=0;updateSearch();return;}
 else if(t?.hasAttribute?.("data-agenda-view")&&["day","week","month"].includes(t.value)){mode=t.value;page=0;C.render();}
 else if(k&&k!=="q"&&Object.hasOwn(searchState,k)){searchState[k]=t.value;searchState.page=0;updateSearch();}
 else if(Object.hasOwn(defaults,p)){prefs[p]=!!t.checked;savePrefs();C.render();}
});
document.addEventListener("submit",ev=>{
 const f=ev.target;
 if(editing()&&["agenda-diary-editor","agenda-diary-title-form"].includes(f.id)){
  ev.preventDefault();const fd=new FormData(f);
  try{if(f.id==="agenda-diary-title-form")setDiaryTitle(f.dataset.date,fd.get("title"));else{if(!diaryDraft||diaryDraft.busy)return;const ed=richEditor();saveDiaryNote(f.dataset.date,f.dataset.id,{title:fd.get("title"),text:diarySourceText(ed),html:ed.innerHTML,format:"rich",background:diaryDraft.background,images:diaryDraft.images});diaryDraft=null;}C.render();diaryModal(f.dataset.date);}catch(err){C.notify(err.message);}return;
 }
 if(editing()&&["agenda-exception-form","agenda-copy-form","agenda-message-form"].includes(f.id)){
  ev.preventDefault();const fd=new FormData(f);
  try{if(f.id==="agenda-exception-form"){addException(f.dataset.id,String(fd.get("from")),String(fd.get("to")));routineModal(f.dataset.id);C.render();}
   else if(f.id==="agenda-copy-form"){window.OrbitaStage2.inspect.copyToDate(f.dataset.id,String(fd.get("date")),fd.has("repeat"));C.closeModal();C.render();C.notify("Atividade copiada.");}
   else {saveMessage({text:fd.get("text"),date:fd.get("date"),display:fd.get("display")},f.dataset.id);messagesModal();C.render();}}
  catch(err){C.notify(err.message);}return;
 }
 if(f.id!=="agenda-journal-form")return;
 ev.preventDefault();if(!editing())return;
 const data=new FormData(f),raw=String(data.get("score")??"");
 try{put(f.dataset.date,f.dataset.kind==="score"?{score:raw===""?null:Number(raw),comment:String(data.get("text")||"")}:{note:String(data.get("text")||"")});if(f.dataset.return==="diary")diaryModal(f.dataset.date);else C.closeModal();C.render();}catch(err){C.notify(err.message);}
});
window.OrbitaAgenda={openDiary(){diaryModal(C.state.date);},release:"20261218-v6-30-cronometro-bastidores",decorate,currentWeek,shiftDate,navigateKey,hideNav,afterRender,diaryDraftActive,diaryCanLeave,dismissOverlay:()=>menuClose(true),inspect:{put,record,weekly,history,comparison,validScore,periodTitle,stepDate,canPrevious,registry,dayEvents,searchRecords,setArchived,eraseEntry,erasureBlock,evidenceRows,retentionMonths,setRetention,retentionCandidates,runRetention,setPinned,pinned,searchResult,matchTextRows,distance,addException,removeException,exceptions,journalDates,diaryNotes,saveDiaryNote,removeDiaryNote,setDiaryTitle,diaryMarkup,bookDates,bookMove,safeColor,usageLevel,saveMessage,dueMessages,acknowledge}};
C.render();
})();