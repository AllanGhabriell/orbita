/* Órbita — Diário com folhas paginadas. */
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
 if(rich.length>500000||!Array.isArray(images)||images.length>4||!images.every(safeDiaryImage)||(!title&&!text&&!images.length))throw Error("Preencha a nota e respeite os limites dos anexos.");
 const before=diaryNotes(d),existing=id?before.find(x=>x.id===id):null;
 if(id&&!existing)throw Error("Nota indisponível.");
 if(!existing&&before.length>=100)throw Error("Limite de notas para este dia.");
 const key=id&&id!=="legacy"?id:diaryId(),note={id:key,title,text,format:data.format==="rich"?"rich":"markdown",...(data.format==="rich"?{html:rich,background,paper:cleanPaper(data.paper)}:{}),images:images.map(x=>({id:String(x.id||diaryId()),name:String(x.name||"Imagem").slice(0,120),src:x.src,caption:String(x.caption||"").slice(0,160),scale:Number(x.scale)||100,align:x.align,round:!!x.round,border:!!x.border,wrap:!!x.wrap})),createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
 if(existing){
  const {versions,images,...previous}=existing;
  note.versions=[previous,...(versions||[])].slice(0,5);
 }
 const list=[...(r.notes||[])];const index=list.findIndex(x=>x.id===key);if(index>=0)list[index]=note;else if(id==="legacy")list.unshift(note);else list.push(note);
 const patch={notes:list,...(id==="legacy"?{note:""}:{})};
 const candidate={...journal(),[d]:{...r,...patch}};
 const imageTotal=Object.values(candidate).flatMap(x=>x.notes||[]).flatMap(x=>x.images||[]).reduce((n,x)=>n+String(x.src||"").length,0);
 if(imageTotal>2500000&&imageTotal>Object.values(journal()).flatMap(x=>x.notes||[]).flatMap(x=>x.images||[]).reduce((n,x)=>n+String(x.src||"").length,0))throw Error("Espaço de imagens do diário esgotado.");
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
const richFonts=["Arial","Georgia","Verdana","Times New Roman","Courier New","Trebuchet MS","Tahoma","Lora","Nunito","Caveat","JetBrains Mono","Cambria","Garamond","Palatino Linotype","Baskerville","Segoe UI","Calibri","Consolas","Lucida Handwriting","cursive","monospace"];
function cleanRich(html){
 if(typeof document.createElement!=="function")throw Error("Editor indisponível.");
 const tpl=document.createElement("template");tpl.innerHTML=String(html||"");
 const allowed=new Set(["A","P","DIV","BR","B","STRONG","I","EM","U","S","STRIKE","SPAN","FONT","H1","H2","H3","UL","OL","LI","BLOCKQUOTE","SUB","SUP","HR","TABLE","THEAD","TBODY","TR","TH","TD","PRE"]);
 const drop=new Set(["SCRIPT","STYLE","IFRAME","OBJECT","EMBED","SVG","MATH","IMG","VIDEO","AUDIO","LINK","META","FORM","INPUT","BUTTON","TEMPLATE"]);
 function renderNode(n){
  if(n.nodeType===3)return e(n.nodeValue||"");if(n.nodeType!==1)return "";
  if(n.matches?.(".katex,math")){const source=n.querySelector('annotation[encoding="application/x-tex"]')?.textContent;if(source)return e("\\("+source+"\\)");}
  if(n.tagName==="HR")return n.hasAttribute("data-break")?"<hr data-break>":"<hr>";
  if(n.tagName==="SPAN"&&n.hasAttribute("data-photo"))return '<span data-photo="'+a(n.dataset.photo)+'"></span>';
  if(n.tagName==="SPAN"&&n.hasAttribute("data-check"))return '<span data-check="'+(n.dataset.check==="1"?"1":"0")+'" contenteditable="false" role="checkbox" tabindex="0" aria-checked="'+(n.dataset.check==="1")+'"></span>';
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
  if(["double","wavy"].includes(st.textDecorationStyle))styles.push("text-decoration-style:"+st.textDecorationStyle);
  if(st.fontVariant==="small-caps")styles.push("font-variant:small-caps");
  if(["disc","square","circle","decimal","upper-roman","lower-alpha"].includes(st.listStyleType))styles.push("list-style-type:"+st.listStyleType);
  if(/^(1|1\.15|1\.5|1\.85|2|2\.5)$/.test(st.lineHeight))styles.push("line-height:"+st.lineHeight);
  for(const [key,css] of Object.entries({marginTop:"margin-top",marginBottom:"margin-bottom",marginRight:"margin-right",marginLeft:"margin-left",textIndent:"text-indent",letterSpacing:"letter-spacing"})){
   if(/^-?\d{1,2}px$/.test(st[key])&&parseInt(st[key])>=-1)styles.push(css+":"+st[key]);
  }
  if(st.borderStyle==="solid")styles.push("border:1px solid currentColor");
  const attrs=/^[0-7]$/.test(n.dataset.ink||"")?' data-ink="'+n.dataset.ink+'"':"";
  return "<"+tag+attrs+(styles.length?' style="'+a(styles.join(";"))+'"':"")+">"+body+"</"+tag+">";
 }
 return Array.from(tpl.content.childNodes).map(renderNode).join("");
}
const inks=["Automática","Azul","Verde","Vinho","Roxo","Dourado","Laranja","Cinza"];
const lightInk=["#252525","#204a87","#236344","#982d40","#67419b","#805a0d","#a34716","#545965"];
const darkInk=["#f1eee8","#93c5fd","#86dfb0","#fda4af","#c4b5fd","#f5d477","#fdba74","#d0d5df"];
const highlights=["#ffed9d","#bde9ff","#c0efd2","#f7c5d2","#ddcaff","#ffd3a8"];
const paperColors=["#ffffff","#f1e6ce","#f5efde","#e4efe8","#e6edf8","#252528","#1c2032"];
const cleanPaper=p=>({
 texture:["lines","grid","dots"].includes(p?.texture)?p.texture:"plain",
 margin:[8,16,24,32,44].includes(+p?.margin)?+p.margin:0,
 border:["solid","dashed","double"].includes(p?.border)?p.border:"none",
 line:safeColor(p?.line),opacity:[10,20,30,40].includes(+p?.opacity)?+p.opacity:20,
 gap:[20,24,28,32,36].includes(+p?.gap)?+p.gap:28,
 font:richFonts.includes(p?.font)?p.font:""
});
function paperCss(n){
 const bg=safeColor(n.background),p=cleanPaper(n.paper),css=[];
 if(bg){
  const fg=window.OrbitaStage8?.inspect?.contrastColor?.(bg)||"#000000";
  css.push("background-color:"+bg,"color:"+fg,"--ink-base:"+fg);
 }
 if(p.font)css.push("font-family:"+p.font);
 if(p.margin)css.push("padding:"+p.margin+"px");
 if(p.border!=="none")css.push("outline:2px "+p.border+" color-mix(in srgb,currentColor 30%,transparent)","outline-offset:-3px");
 if(p.texture!=="plain"){
  const line="color-mix(in srgb,"+(p.line||"currentColor")+" "+p.opacity+"%,transparent)",size=p.gap+"px";
  const rule="linear-gradient("+line+" 1px,transparent 1px)";
  css.push("background-size:"+size+" "+size,"background-image:"+(p.texture==="dots"?"radial-gradient("+line+" 1px,transparent 1.3px)":rule+(p.texture==="grid"?",linear-gradient(90deg,"+line+" 1px,transparent 1px)":"")));
 }
 return css.join(";");
}
function noteStyle(n){const css=paperCss(n);return css?' style="'+a(css)+'"':"";}
function adjustInk(root){
 if(!root)return;
 for(const mark of root.querySelectorAll("span[style],font[style]")){
  const bg=safeColor(mark.style.backgroundColor);
  if(bg&&highlights.includes(bg))mark.style.color="#20242c";
 }
 const rgb=s=>String(s).match(/[\d.]+/g)?.slice(0,3).map(Number);
 const lum=v=>v.map(x=>x/255).reduce((r,c,i)=>r+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)),0);
 for(const el of root.querySelectorAll("[data-ink]")){
  let bg;
  for(let p=el;p;p=p.parentElement){const color=getComputedStyle(p).backgroundColor;if(!color.endsWith(", 0)")){bg=rgb(color);break;}}
  const l=lum(bg||[255,255,255]),light=l>.179,i=Number(el.dataset.ink);
  const hex=(light?lightInk:darkInk)[i];if(!hex)continue;
  let v=hex.slice(1).match(/../g).map(x=>parseInt(x,16));
  for(let k=0;k<20;k++){
   const f=lum(v);if((Math.max(f,l)+.05)/(Math.min(f,l)+.05)>=4.5)break;
   v=v.map(x=>Math.round(x*.84+(light?0:40.8)));
  }
  el.style.color="rgb("+v.join(",")+")";
 }
}
function photoMarkup(x){
 const w=[25,50,75,100].includes(+x.scale)?+x.scale:100,align=["left","right","center"].includes(x.align)?x.align:"center";
 return '<span contenteditable="false" class="diary-photo '+align+(x.wrap?" wrap-photo":"")+'" data-photo="'+a(x.id)+'" style="width:'+w+'%"><img tabindex="0" role="button" alt="'+a(x.name||"Imagem")+'" src="'+a(x.src)+'" style="border-radius:'+(x.round?12:0)+'px;border:'+(x.border?"1px solid currentColor":"none")+'">'+(x.caption?'<small>'+e(x.caption)+'</small>':"")+'</span>';
}
function noteMarkup(n){
 let html=n.format==="rich"?cleanRich(n.html||""):diaryMarkup(n.text,n.format);
 for(const x of (n.images||[]).filter(safeDiaryImage)){
  const marker='<span data-photo="'+a(x.id)+'"></span>';
  if(html.includes(marker))html=html.replace(marker,()=>photoMarkup(x));else html+=photoMarkup(x);
 }
 return html;
}
const command=(label,op,title=label)=>button(label,"diaryFormat",'data-format="'+op+'" title="'+a(title)+'" aria-label="'+a(title)+'"');
function richSelect(name,label,items,current=""){
 return '<select aria-label="'+label+'" title="'+label+'" data-rich="'+name+'">'+items.map(x=>{
  const [v,t]=Array.isArray(x)?x:[x,x];return '<option value="'+a(v)+'" '+(String(v)===String(current)?"selected":"")+(name==="fontName"&&richFonts.includes(v)?' style="font-family:'+a(v)+'"':"")+'>'+e(t)+'</option>';
 }).join("")+'</select>';
}
function palette(label,kind,colors){
 return '<details class="diary-palette"><summary>'+label+'</summary><div>'+colors.map((c,i)=>button("","diaryColor",'data-kind="'+kind+'" data-value="'+c+'" title="'+(kind==="ink"?inks[i]:c)+'" aria-label="'+(kind==="ink"?inks[i]:c)+'" style="--chip:'+c+'"',"ink-chip")).join("")+
 '<label>Outra cor<input type="color" aria-label="'+label+'" data-rich="'+(kind==="ink"?"foreColor":kind)+'"></label><span class="recent-ink"></span></div></details>';
}
function tools(){
 const p=diaryDraft.paper;
 const favorites=localBook("favFonts")||[],recent=localBook("fonts")||[];
 const fonts=[...new Set([...favorites,...recent,...richFonts])].filter(f=>richFonts.includes(f));
 const basic=command("N","bold","Negrito")+command("I","italic","Itálico")+command("S","underline","Sublinhado");
 const groups=[
 ["Texto",richSelect("formatBlock","Estilo",[["p","Normal"],["h1","Título"],["h2","Subtítulo"],["h3","Seção"],["blockquote","Citação"],["pre","Código"],["hand","Manuscrito"],["caption","Legenda"],["emphasis","Ênfase"],["personal","Pessoal"]])+
 richSelect("fontName","Fonte",fonts,p.font||"Georgia")+'<input type="number" aria-label="Tamanho" data-rich="size" value="16" min="10" max="48">'+basic+command("ab","strikeThrough","Tachado")+palette("Cor","ink",lightInk)+palette("Realce","hiliteColor",highlights)+
 '<details class="more-type"><summary>Mais</summary><div>'+command("Favoritar fonte","favorite")+command("A−","shrink","Diminuir fonte")+command("A+","grow","Aumentar fonte")+command("x²","superscript","Sobrescrito")+command("x₂","subscript","Subscrito")+command("AA","upper","Maiúsculas")+command("aa","lower","Minúsculas")+command("Aa","capitalize","Iniciais maiúsculas")+command("Versalete","caps")+command("Duplo","doubleStrike")+command("Ondulado","wave")+richSelect("tracking","Espaço entre letras",[[0,"Normal"],[1,"Solto"],[2,"Amplo"],[-1,"Justo"]])+command("Pincel","brush")+command("Limpar","removeFormat")+'</div></details>'],
 ["Parágrafo",["Left","Center","Right","Full"].map((x,i)=>command(["Esquerda","Centro","Direita","Justificar"][i],"justify"+x)).join("")+command("Lista","insertUnorderedList")+command("Numerar","insertOrderedList")+command("Recuar","indent")+command("Reduzir","outdent")+
 richSelect("listStyle","Marcadores",[["","Marcador"],["disc","Disco"],["square","Quadrado"],["circle","Círculo"],["decimal","1, 2"],["upper-roman","I, II"],["lower-alpha","a, b"]])+
 richSelect("lineHeight","Entrelinhas",["","1","1.15","1.5","1.85","2","2.5"].map(v=>[v,v?"Linha "+v:"Entrelinhas"]))+
 ["marginTop","marginBottom","textIndent","marginRight"].map((k,i)=>richSelect(k,"Parágrafo",[["",["Antes","Depois","1ª linha","Direita"][i]],0,4,8,12,16,24,32,48])).join("")+command("Borda","frame")+palette("Fundo","paragraphBg",highlights)],
 ["Inserir",button("Imagem","diaryAttach")+["Link","Tabela","Símbolo","Equação","Data","Hora","Divisor","Quebra","Caixa"].map((t,i)=>command(t,["link","table","symbol","math","date","time","rule","break","box"][i])).join("")],
 ["Layout",palette("Papel","background",paperColors)+button("Tema","diaryResetBg")+richSelect("texture","Textura",[["plain","Lisa"],["lines","Pautada"],["grid","Quadriculada"],["dots","Pontilhada"]],p.texture)+richSelect("margin","Margens",[[0,"Margens"],[8,"Mínima"],[16,"Estreita"],[24,"Normal"],[32,"Larga"],[44,"Ampla"]],p.margin)+richSelect("border","Borda",[["none","Sem borda"],["solid","Simples"],["double","Dupla"],["dashed","Tracejada"]],p.border)+
 richSelect("gap","Espaço da pauta",[20,24,28,32,36].map(n=>[n,n+" px"]),p.gap)+richSelect("opacity","Intensidade",[10,20,30,40].map(n=>[n,n+"%"]),p.opacity)+'<label>Linhas <input type="color" data-rich="line" value="'+(p.line||"#998877")+'"></label>'+richSelect("font","Fonte do papel",[["","Do tema"],...richFonts],p.font)+command("Usar como padrão","defaultPaper")],
 ["Revisão",'<input placeholder="Localizar" aria-label="Localizar" id="journal-find"><input placeholder="Substituir por" aria-label="Substituir por" id="journal-replace">'+command("Próxima","find")+command("Substituir","replace")+command("Versões","history")+command("Ortografia","spell")],
 ["Exibir",command("Foco","focusMode")+command("Prévia","preview")+button("Efeito de escrita","diaryEffect",'aria-pressed="'+prefs.writingEffect+'"')+richSelect("pasteMode","Colagem",[["merge","Mesclar estilo"],["original","Manter estilo"],["text","Somente texto"]])],
 ["Imagem",""]
 ];
 return '<div class="rich-tools diary-format-tools"><div class="journal-tabs">'+groups.map(([name],i)=>button(name,"toolTab",'data-tab="'+i+'" aria-pressed="'+(!i)+'" '+(i===6?"hidden":""),"tool-tab")).join("")+command("↶","undo","Desfazer")+command("↷","redo","Refazer")+command("⌃","collapse","Recolher ferramentas")+'</div>'+groups.map(([,html],i)=>'<div class="tool-set" data-set="'+i+'" '+(i?"hidden":"")+'>'+html+'</div>').join("")+'<input id="agenda-diary-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden></div>';
}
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
 const changed=JSON.stringify(diaryDraft.paper)!==diaryDraft.initialPaper||title!==diaryDraft.initialTitle||ed?.innerHTML!==diaryDraft.initialHtml||diaryDraft.background!==diaryDraft.initialBackground||JSON.stringify(diaryDraft.images)!==diaryDraft.initialImages;
 if(changed&&!window.confirm("Descartar alterações não salvas?"))return false;clearRecovery();return true;
}
function diaryModal(d=C.state.date,reset=false){
 if(!diaryCanLeave())return;
 if(reset)window.OrbitaStage7?.inspect?.playEffect?.("bookOpen");
 diaryDraft=null;richRange=null;
 if(reset){diaryQuery="";diaryPage=0;}
 diaryDate=validDate(d)?d:day();
 C.openModal("Diário",diaryView());adjustInk(document.querySelector(".diary-paper"));
}
function noteArticle(n,d,reading=false){
 return '<article class="diary-note"'+noteStyle(n)+'><div class="diary-note-head">'+(n.title?'<h2>'+e(n.title)+'</h2>':'<span></span>')+(reading?"":button("⋯","diaryNoteMenu",'data-id="'+a(n.id)+'" data-date="'+a(d)+'" aria-label="Opções da nota"'))+'</div><div class="diary-formatted">'+noteMarkup(n)+'</div></article>';
}
function diaryView(){
 if(!validDate(diaryDate))diaryDate=C.state.date;
 const d=diaryDate,r=record(d),notes=diaryNotes(d);
 return '<div class="diary-modal-content"><header class="diary-paper-head"><div><small>'+e(C.dateLabel(d,true))+'</small><h1>'+e(r.title||"Diário do dia")+'</h1></div><div class="diary-paper-actions">'+button("⋯","diaryTitle",'data-date="'+a(d)+'" aria-label="Editar título"')+iconBtn("book","Ler como livro","diaryBook",'data-date="'+a(d)+'"')+'</div></header><div class="diary-paper-actions">'+button("Biblioteca","library",'data-date="'+a(d)+'"')+button("+ Nota","diaryNew",'data-date="'+a(d)+'"',"btn primary")+'</div><div class="diary-paper">'+notes.map(n=>noteArticle(n,d)).join("")+(notes.length?"":'<p class="diary-empty">Nenhuma nota.</p>')+'</div><details class="diary-index"><summary>Outros diários</summary><div class="field"><input id="agenda-diary-query" aria-label="Pesquisar diários" value="'+a(diaryQuery)+'" placeholder="Pesquisar"></div><div id="agenda-diary-list">'+diaryList()+'</div></details></div>';
}
const diaryKey=part=>"orbita:journal:"+ (window.OrbitaStage5?.inspect?.user?.id||"local")+":"+C.state.firstAccess+":"+part;
function localBook(part,value){
 try{
  const key=diaryKey(part);
  if(value!==undefined)localStorage.setItem(key,JSON.stringify(value));
  else return JSON.parse(localStorage.getItem(key)||"null");
 }catch{if(value!==undefined)C.notify("Não foi possível guardar a preferência.");}
}
const covers=["#434264","#295451","#6b394b","#594636","#344962"];
let fullBook=false,readingScope="",spread=false,bookZoom=100;
function readingDates(){return bookDates().filter(d=>d.startsWith(readingScope));}
function openReading(date,scope=date.slice(0,4),index=0){
 readingScope=scope;
 if(!readingDates().length)return library(date);
 bookModal(date,index);
}
function library(d){
 const now=day(),first=C.state.firstAccess.slice(0,4),last=now.slice(0,4);
 if(!/^\d{4}-\d{2}/.test(d)||d.slice(0,4)<first||d.slice(0,4)>last)d=now;
 const year=d.slice(0,4),month=d.slice(0,7),dates=bookDates().filter(x=>x.startsWith(year)),days=new Set(dates);
 const lastRead=localBook("last"+year),marks=localBook("marks"+year)||[],cover=covers[localBook("cover"+year)]||covers[0];
 const years=Array.from({length:Number(last)-Number(first)+1},(_,i)=>String(Number(last)-i));
 const noteCount=dates.reduce((n,x)=>n+diaryNotes(x).length,0);
 const read=(label,scope,list)=>button(label,"readScope",'data-scope="'+scope+'" '+(!list.length?"disabled":""),"btn small ghost");
 const names=Array.from({length:12},(_,i)=>year+"-"+String(i+1).padStart(2,"0"));
 const chapters=names.map(key=>{
  const count=dates.filter(x=>x.startsWith(key)).length;
  return '<button type="button" data-agenda="chapter" data-date="'+key+'" aria-pressed="'+(key===month)+'" '+(count?'class="written"':'')+'><span>'+e(monthName(key+"-01"))+'</span><small>'+ (count||"–")+'</small></button>';
 }).join("");
 const start=Number(C.state.settings.weekStart)||0,base=C.parse(month+"-01"),offset=(base.getDay()-start+7)%7;
 const weekdays=Array.from({length:7},(_,i)=>'<small>'+"DSTQQSS"[(i+start)%7]+'</small>').join("");
 const calendar=Array.from({length:new Date(+year,Number(month.slice(5)),0).getDate()},(_,i)=>{
  const date=month+"-"+String(i+1).padStart(2,"0"),has=days.has(date);
  return '<button type="button" data-agenda="readDay" data-date="'+date+'" aria-label="'+a(dateText(date)+(has?" · "+diaryNotes(date).length+" anotações":""))+'" '+(has?"":"disabled")+(date===now?' aria-current="date"':'')+'>'+(i+1)+'</button>';
 }).join("");
 C.openModal("Biblioteca",'<div class="journal-library"><div class="journal-cover" style="--cover:'+cover+'"><div><select aria-label="Diário do ano" id="journal-year">'+years.map(y=>'<option value="'+y+'" '+(y===year?"selected":"")+'>Diário de '+y+'</option>').join("")+'</select><small>'+dates.length+(dates.length===1?' dia':' dias')+' · '+noteCount+(noteCount===1?' anotação':' anotações')+'</small></div>'+button("Capa","cover",'data-date="'+month+'" title="Alternar cor da capa"')+'</div>'+
 '<div class="journal-actions">'+read("Ler ano",year,dates)+(days.has(lastRead?.date)?button("Continuar","resumeBook",'data-date="'+year+'"'):"")+button("Voltar","diaryDate",'data-date="'+a(diaryDate)+'"')+'</div>'+
 '<div class="journal-columns"><div class="chapters">'+chapters+'</div><div><div class="journal-actions"><strong>'+e(monthName(month+"-01"))+'</strong>'+read("Ler mês",month,dates.filter(x=>x.startsWith(month)))+'</div><div class="chapter-calendar">'+weekdays+'<i></i>'.repeat(offset)+calendar+'</div></div></div>'+
 '<input type="search" id="journal-search" placeholder="Pesquisar neste livro" aria-label="Pesquisar neste livro"><div class="journal-matches"></div></div>');
 bookMatches(year,"",marks);
}
function bookMatches(year,query,marks=localBook("marks"+year)||[]){
 const dates=query?journalDates(query):marks;
 document.querySelector(".journal-matches").innerHTML=dates.filter(x=>x.startsWith(year)&&diaryNotes(x).length).map(x=>button(dateText(x)+" · "+(record(x).title||diaryNotes(x)[0].title||"Anotações"),"readDay",'data-date="'+a(x)+'"')).join("")||(query?"Nenhuma anotação encontrada.":"");
}
function homeJournalControls(route){
 const title=document.getElementById("top-title")?.parentElement,theme=document.getElementById("theme-switch");
 if(!title||!theme)return;
 const date=C.state.date,home=route==="inicio";
 function control(action,visible,label,path,anchor,position){
  const selector='[data-agenda="'+action+'"]';
  let el=document.querySelector(selector);
  if(!visible){el?.remove();return;}
  if(!el){
   anchor.insertAdjacentHTML(position,'<button type="button" class="icon-button '+(action==="homeLeaf"?"journal-leaf":"journal-write")+'" data-agenda="'+action+'"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg></button>');
   el=document.querySelector(selector);
  }
  el.title=label+" · "+dateText(date);el.setAttribute("aria-label",el.title);
 }
 control("homeLeaf",home&&validDate(date)&&diaryNotes(date).length>0,"Ler diário","M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h4",title,"beforeend");
 control("homeWrite",home,"Escrever no diário","M12 3H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-7M9 15l1-4 8.5-8.5a1.4 1.4 0 0 1 2 0l1 1a1.4 1.4 0 0 1 0 2L13 14zM17 4l3 3",theme,"beforebegin");
}
function openLeaf(){
 const d=C.state.date,notes=diaryNotes(d);if(!notes.length)return;
 window.OrbitaStage7?.inspect?.playEffect?.("bookOpen");
 C.openModal("Diário",'<div class="diary-book day-leaf '+(prefs.bookDark?"book-dark":"")+'"><div class="book-page" tabindex="0"><div class="book-date">'+e(C.dateLabel(d,true))+'</div><h1>'+e(record(d).title||"Diário do dia")+'</h1>'+notes.map(n=>noteArticle(n,d,true)).join("")+'</div></div>');adjustInk(document.querySelector(".day-leaf"));
}
function readerOptions(){
 const year=bookDate.slice(0,4),marked=(localBook("marks"+year)||[]).includes(bookDate);
 return '<details class="reader-options"><summary aria-label="Opções de leitura">⋯</summary><div>'+
 button(marked?"Desmarcar data":"Marcar data","markBook")+button(spread?"Página única":"Duas páginas","spread")+
 button("Diminuir","zoomBook",'data-delta="-10"')+button("Ampliar","zoomBook",'data-delta="10"')+button("Tela cheia","fullBook")+'</div></details>';
}
function nextSheet(parts){
 const {frame,root}=parts;
 frame.querySelector(".second-page")?.remove();
 if(!root.classList.contains("spread")||!window.matchMedia("(min-width: 900px)").matches)return;
 const move=bookMove(readingDates(),bookDate,bookIndex,bookPages.length,1);if(!move)return;
 const sheet=parts.sheet.cloneNode(true);sheet.classList.add("second-page");frame.append(sheet);
 const body=sheet.querySelector(".book-content");
 if(move.date!==bookDate){
  sheet.querySelector(".book-date").textContent=C.dateLabel(move.date,true);
  sheet.querySelector("h1").textContent=record(move.date).title||"Diário do dia";
  body.innerHTML=paginateBook(body,move.date)[0];
 }else body.innerHTML=bookPages[move.index];
 sheet.querySelector(".book-page-number").textContent=String(move.index+1);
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
 if(n.background)wrap.classList.add("book-colored");wrap.style.cssText=paperCss(n);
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

 }
 return blocks;
}
// Map Unicode code points and line breaks to DOM boundaries, retaining nested formatting.
function bookBoundaries(root){
 const out=[],walker=document.createTreeWalker(root,5);
 while(walker.nextNode()){
  const node=walker.currentNode;
  if(node.nodeType===3&&!node.parentElement?.closest("[data-orb-source],[data-photo]")){let offset=0;for(const ch of (typeof Intl.Segmenter==="function"?Array.from(new Intl.Segmenter("pt",{granularity:"grapheme"}).segment(node.nodeValue||""),item=>item.segment):Array.from(node.nodeValue||""))){offset+=ch.length;out.push({node,offset,ch});}}
  else if(node.nodeType===1&&(node.hasAttribute("data-orb-source")||node.hasAttribute("data-photo"))&&!node.parentElement?.closest("[data-orb-source],[data-photo]")){const parent=node.parentNode;out.push({node:parent,offset:Array.prototype.indexOf.call(parent.childNodes,node)+1,ch:""});}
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
   let node=block.node;if(node.hasAttribute?.("data-break")){flush();continue;}
   while(node){
    let fragment=append(node,block.n);
    if(fits())break;
    fragment.remove();
    const points=node.hasAttribute?.("data-photo")?[]:bookBoundaries(node);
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
function bookElements(){const root=document.querySelector(".diary-book:not(.day-leaf)");return root?{root,sheet:root.querySelector(".book-page"),content:root.querySelector(".book-content"),frame:root.querySelector(".book-frame")}:null;}
function bookControls(){
 const parts=bookElements();if(!parts)return;
 const {root}=parts,dates=readingDates();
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
 content.innerHTML=bookPages[bookIndex]||"";bookControls();nextSheet(parts);adjustInk(parts.frame);
 localBook("last"+bookDate.slice(0,4),{date:bookDate,index:bookIndex,scope:readingScope});
 if(turn&&old&&!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches){
  old.classList.add("book-turning",turn>0?"turn-forward":"turn-back");old.removeAttribute("tabindex");old.setAttribute("aria-hidden","true");
  frame.append(old);old.addEventListener("animationend",()=>old.remove(),{once:true});setTimeout(()=>old.remove(),750);
 }
}
function bookStep(n){
 const parts=bookElements();if(!parts)return;
 const move=bookMove(readingDates(),bookDate,bookIndex,bookPages.length,n);if(!move)return;
 const old=parts.sheet.cloneNode(true);paperSound();
 if(move.date===bookDate)bookShow(move.index,n,old);else bookModal(move.date,move.index,n,old);
}
function bookModal(d,index=0,turn=0,old=null){
 const dates=readingDates();if(!dates.length){C.notify("Nenhum diário para leitura.");return;}
 bookDate=dates.includes(d)?d:dates.find(x=>x>=d)||dates.at(-1);const r=record(bookDate);
 C.openModal("Diário",'<div class="diary-book '+(fullBook?"full-book ":"")+(spread?"spread ":"")+(prefs.bookDark?"book-dark":"")+'" style="--read-zoom:'+bookZoom+'%"><div class="book-tools">'+button("Sumário","library",'data-date="'+bookDate+'"')+'<div>'+button(prefs.bookDark?"Papel claro":"Papel escuro","bookTheme")+button("♪","bookSound",'title="'+(prefs.bookSound?"Silenciar virada de página":"Ativar som da página")+'" aria-label="Som da página" aria-pressed="'+prefs.bookSound+'"')+'</div>'+readerOptions()+button("Editar","diaryDate",'data-date="'+a(bookDate)+'" title="Editar diário desta data"')+'</div><div class="book-frame"><div class="book-page" tabindex="0" aria-label="Página do diário"><header class="book-heading"><div class="book-date">'+e(C.dateLabel(bookDate,true))+'</div><h1>'+e(r.title||"Diário do dia")+'</h1><div class="book-rule">◆</div></header><div class="book-content"></div><footer class="book-page-number">1</footer></div></div><div class="book-nav">'+button("‹","bookStep",'data-step="-1" aria-label="Página anterior"')+'<small class="book-count" aria-live="polite"></small>'+button("›","bookStep",'data-step="1" aria-label="Próxima página"')+'</div></div>');
 const parts=bookElements();if(!parts)return;
 bookPages=paginateBook(parts.content,bookDate);bookShow(index,turn,old);
 if(document.fonts?.status==="loading")document.fonts.ready.then(()=>{
  if(parts.root.isConnected){bookPages=paginateBook(parts.content,bookDate);bookShow(bookIndex);}
 });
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
let richRange=null;
function diarySourceText(ed){
 const math=ed.querySelectorAll(".katex, math");if(!math.length)return ed.innerText;
 const clone=ed.cloneNode(true);for(const n of clone.querySelectorAll(".katex, math")){if(n.parentElement?.closest(".katex, math"))continue;const source=n.querySelector('annotation[encoding="application/x-tex"]')?.textContent;if(source)n.replaceWith(document.createTextNode("\\("+source+"\\)"));}
 const wrapper=document.createElement("div");wrapper.style.cssText="position:absolute;left:-10000px;opacity:0;pointer-events:none";wrapper.append(clone);document.body.append(wrapper);try{return clone.innerText;}finally{wrapper.remove();}
}
function richEditor(){return document.getElementById("agenda-diary-note");}
function rememberRange(){const ed=richEditor(),sel=window.getSelection?.();if(ed&&sel?.rangeCount&&ed.contains(sel.anchorNode)&&ed.contains(sel.focusNode))richRange=sel.getRangeAt(0).cloneRange();}
function restoreRange(){rememberRange();const ed=richEditor();if(!ed)return null;ed.focus();const sel=window.getSelection();if(richRange&&ed.contains(richRange.commonAncestorContainer)){sel.removeAllRanges();sel.addRange(richRange);}return ed;}
function diaryEditor(d,id=""){
 const n=id?diaryNotes(d).find(x=>x.id===id):null;if(id&&!n)return;
 if(!id)window.OrbitaStage7?.inspect?.playEffect?.("newNote");
 const preset=n||localBook("defaultPaper")||{};
 richRange=null;diaryDraft={d,id,images:(n?.images||[]).filter(safeDiaryImage).map(x=>({...x})),busy:false,background:safeColor(preset.background),paper:cleanPaper(preset.paper),versions:n?.versions||[],pasteMode:"merge"};
 C.openModal(id?"Editar nota":"Nova nota",'<form id="agenda-diary-editor" class="section-stack diary-editor" data-date="'+a(d)+'" data-id="'+a(id)+'"><div class="field"><input name="title" class="diary-title-input" aria-label="Título da nota" maxlength="120" placeholder="Título" value="'+a(n?.title||"")+'"></div>'+tools()+'<div id="agenda-diary-note" class="rich-paper diary-formatted" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="Texto da nota" data-placeholder="Comece a escrever…"'+noteStyle(diaryDraft)+'>'+(n?noteMarkup(n):"")+'</div><div class="mini-format rich-tools" hidden>'+command("N","bold","Negrito")+command("I","italic","Itálico")+command("S","underline","Sublinhado")+command("Link","link")+command("Cor","miniColor")+'</div><div class="journal-count"></div><div class="modal-footer">'+button("Voltar","diaryDate",'data-date="'+a(d)+'"')+'<button type="submit" class="btn primary">Salvar</button></div></form>');
 adjustInk(richEditor());diaryDraft.initialPaper=JSON.stringify(diaryDraft.paper);
 diaryDraft.initialTitle=n?.title||"";diaryDraft.initialHtml=richEditor()?.innerHTML||"";diaryDraft.initialBackground=diaryDraft.background;diaryDraft.initialImages=JSON.stringify(diaryDraft.images);initOffice();
}
function showSet(index){
 const form=richEditor()?.closest("form");if(!form)return;
 form.querySelectorAll("[data-tab]").forEach(t=>t.setAttribute("aria-pressed",String(+t.dataset.tab===index)));
 form.querySelectorAll("[data-set]").forEach(t=>t.hidden=+t.dataset.set!==index);
 form.querySelectorAll("details").forEach(t=>t.open=false);
}
function insertHTML(html){
 if(!restoreRange())return;
 document.execCommand("insertHTML",false,html);rememberRange();
}
function applyPaper(){
 const ed=richEditor();ed.style.cssText=paperCss(diaryDraft);adjustInk(ed);updateOffice();
}
function presentImages(){
 const ids=new Set(Array.from(richEditor().querySelectorAll("[data-photo]"),x=>x.dataset.photo));
 return diaryDraft.images.filter(x=>ids.has(String(x.id)));
}
function clearRecovery(){
 clearTimeout(diaryDraft?.timer);
 try{sessionStorage.removeItem(diaryDraft.key);}catch{}
}
function recoverable(){
 const ed=richEditor(),draft=diaryDraft;if(!ed||!draft)return;
 const title=ed.closest("form").elements.title.value;
 try{
  if(ed.innerHTML===draft.initialHtml&&title===draft.initialTitle&&draft.background===draft.initialBackground&&JSON.stringify(draft.paper)===draft.initialPaper)return;
  sessionStorage.setItem(draft.key,JSON.stringify({title,html:cleanRich(ed.innerHTML),images:presentImages(),paper:draft.paper,background:draft.background}));
 }catch{ed.closest("form").querySelector(".journal-count").textContent="Rascunho sem espaço. Salve a nota.";}
}
function updateOffice(){
 const ed=richEditor();if(!ed||!diaryDraft)return;
 const text=ed.innerText,form=ed.closest("form");
 form.querySelector(".journal-count").textContent=(text.match(/\S+/g)||[]).length+" palavras · "+Array.from(text).length+" caracteres";
 clearTimeout(diaryDraft.timer);
 diaryDraft.timer=setTimeout(()=>{if(ed.isConnected)recoverable();},450);
}
function restoreVersion(v){
 const ed=richEditor();if(!v||!ed)return;
 diaryDraft.paper=cleanPaper(v.paper);diaryDraft.background=safeColor(v.background);
 if(v.images)diaryDraft.images=v.images.filter(safeDiaryImage);
 ed.closest("form").elements.title.value=v.title||"";
 for(const el of ed.closest("form").querySelectorAll("[data-rich]"))if(Object.hasOwn(diaryDraft.paper,el.dataset.rich))el.value=diaryDraft.paper[el.dataset.rich];
 ed.innerHTML=noteMarkup({...v,format:v.format||"rich",images:diaryDraft.images});richRange=null;applyPaper();
}
function initOffice(){
 const ed=richEditor(),form=ed.closest("form"),draft=diaryDraft;
 draft.key=diaryKey("draft:"+draft.d+":"+draft.id);
 const recent=localBook("colors")||[];
 for(const group of form.querySelectorAll(".recent-ink"))group.innerHTML=recent.filter(safeColor).map(c=>button("","diaryColor",'data-kind="'+group.parentElement.querySelector("input").dataset.rich+'" data-value="'+c+'" aria-label="'+c+'" style="--chip:'+c+'"',"ink-chip")).join("");
 form.addEventListener("input",ev=>{if(ev.target===ed||ev.target.name==="title"){form.querySelector(".mini-format").hidden=true;updateOffice();}});
 form.addEventListener("keydown",ev=>{
  if(ev.key==="Enter"&&ev.target.closest(".rich-tools"))ev.preventDefault();
  if((ev.ctrlKey||ev.metaKey)&&["s","k","f","h"].includes(ev.key.toLowerCase())){
   ev.preventDefault();ev.stopPropagation();
   if(ev.key==="s")form.requestSubmit();else if(ev.key==="k")diaryFormat("link");
   else{showSet(4);form.querySelector("#journal-find").focus();}
  }
 });
 form.querySelector(".diary-format-tools").addEventListener("toggle",ev=>{
  if(ev.target.open)form.querySelectorAll("details").forEach(x=>{if(x!==ev.target)x.open=false;});
 },true);
 form.addEventListener("click",ev=>{
  if(!ev.target.closest("details"))form.querySelectorAll("details").forEach(t=>t.open=false);
  const b=ev.target.closest("[data-agenda]");if(!b)return;
  if(b.dataset.agenda==="toolTab")showSet(+b.dataset.tab);
  if(b.dataset.agenda==="diaryColor"){diaryFormat(b.dataset.kind,b.dataset.value);b.closest("details").open=false;}
 });
 ed.addEventListener("dragstart",ev=>{
  const img=ev.target.closest(".diary-photo");
  if(img){ev.dataTransfer.clearData();ev.dataTransfer.setData("application/x-orbita-photo",img.dataset.photo);ev.dataTransfer.effectAllowed="move";}
 });
 ed.addEventListener("dragover",ev=>{if(ev.dataTransfer.types.includes("application/x-orbita-photo"))ev.preventDefault();});
 ed.addEventListener("drop",ev=>{
  const id=ev.dataTransfer.getData("application/x-orbita-photo");if(!id)return;
  ev.preventDefault();ev.stopPropagation();
  const photo=ed.querySelector('[data-photo="'+CSS.escape(id)+'"]'),range=document.caretRangeFromPoint?.(ev.clientX,ev.clientY);
  if(!photo||!range||!ed.contains(range.startContainer)||photo.contains(range.startContainer))return;
  range.insertNode(photo);updateOffice();
 });
 ed.addEventListener("mouseup",()=>setTimeout(miniTools,0));
 ed.addEventListener("keyup",miniTools);
 ed.addEventListener("touchend",()=>setTimeout(miniTools,150));
 ed.addEventListener("scroll",()=>form.querySelector(".mini-format").hidden=true);
 try{
  const prior=JSON.parse(sessionStorage.getItem(draft.key)||"null");
  if(prior){if(window.confirm("Recuperar o rascunho não salvo desta nota?"))restoreVersion(prior);else clearRecovery();}
 }catch{}
 updateOffice();clearTimeout(draft.timer);
}
window.addEventListener?.("pagehide",()=>{if(diaryDraftActive()&&diaryDraft)recoverable();});
function miniTools(){
 const ed=richEditor();if(!ed)return;
 const mini=ed.closest("form").querySelector(".mini-format"),sel=window.getSelection();
 mini.hidden=true;
 if(!sel.rangeCount||sel.isCollapsed||!ed.contains(sel.anchorNode)||!ed.contains(sel.focusNode))return;
 rememberRange();
 const box=richRange.getBoundingClientRect();mini.hidden=false;
 const host=mini.offsetParent.getBoundingClientRect();
 mini.style.left=Math.max(0,Math.min(box.left-host.left,host.width-mini.offsetWidth))+"px";
 mini.style.top=(box.top-host.top-mini.offsetHeight-5)+"px";
}
function pasteOffice(data){
 const mode=diaryDraft.pasteMode,html=data?.getData("text/html");
 if(!html||mode==="text")return document.execCommand("insertText",false,data?.getData("text/plain")||"");
 const tpl=document.createElement("template");tpl.innerHTML=cleanRich(html);
 tpl.content.querySelectorAll("[data-photo]").forEach(n=>n.remove());
 if(mode==="merge")tpl.content.querySelectorAll("[style],[data-ink]").forEach(n=>{n.removeAttribute("style");n.removeAttribute("data-ink");});
 insertHTML(tpl.innerHTML);
}
function selectionSpan(style,ink=null){
 const sel=getSelection();if(!sel.rangeCount||sel.isCollapsed){C.notify("Selecione o texto.");return;}
 const box=document.createElement("span");box.style.cssText=style;
 if(ink!==null&&ink>=0)box.dataset.ink=String(ink);
 box.append(sel.getRangeAt(0).cloneContents());
 for(const n of box.querySelectorAll("span,font")){
  for(const key of box.style)n.style.removeProperty(key);
  if(ink!==null){n.removeAttribute("data-ink");n.removeAttribute("color");n.style.removeProperty("color");}
 }
 insertHTML(box.outerHTML);adjustInk(richEditor());
}
function editorPrompt(title,body,action){
 const dlg=document.createElement("dialog");dlg.className="journal-dialog";
 dlg.innerHTML='<form method="dialog" class="section-stack"><h3>'+e(title)+'</h3>'+body+'<div class="modal-footer"><button class="btn small ghost" value="cancel" formnovalidate>Cancelar</button><button value="ok" class="btn small primary">Aplicar</button></div></form>';
 document.body.append(dlg);
 dlg.onclose=()=>{const fd=new FormData(dlg.querySelector("form"));dlg.remove();if(dlg.returnValue==="ok"&&richEditor())action(fd);};
 dlg.showModal();
}
function officeCommand(kind,value,ed,sel){
 const form=ed.closest("form"),draft=diaryDraft,mini=form.querySelector(".mini-format");
 mini.hidden=true;
 if(Object.hasOwn(draft.paper,kind)){
  draft.paper=cleanPaper({...draft.paper,[kind]:value});applyPaper();return true;
 }
 if(["foreColor","background","hiliteColor","paragraphBg"].includes(kind)&&safeColor(value)){
  localBook("colors",[value,...(localBook("colors")||[]).filter(v=>v!==value)].slice(0,4));
 }
 const parent=sel.anchorNode?.nodeType===1?sel.anchorNode:sel.anchorNode?.parentElement;
 if(["marginTop","marginBottom","textIndent","marginRight","lineHeight","frame","paragraphBg"].includes(kind)){
  let block=parent?.closest("div,p,h1,h2,h3,blockquote,li");
  if(!block||block===ed||!ed.contains(block)){
   document.execCommand("formatBlock",false,"p");
   block=(sel.anchorNode?.nodeType===1?sel.anchorNode:sel.anchorNode?.parentElement)?.closest("p");
  }
  if(block&&ed.contains(block)&&block!==ed){
   if(kind==="paragraphBg")block.style.backgroundColor=value;
   else if(kind==="frame")block.style.border=block.style.border?"":"1px solid currentColor";
   else block.style[kind]=value?(kind==="lineHeight"?value:value+"px"):"";
  }
 }else switch(kind){
 case "formatBlock":{
  const styles={hand:"font-family:Caveat;font-size:24px",caption:"font-style:italic;font-size:13px",emphasis:"font-weight:bold;font-style:italic",personal:"font-family:Lora;font-size:18px"};
  if(!Object.hasOwn(styles,value))return false;
  selectionSpan(styles[value]);break;
 }
 case "pasteMode":draft.pasteMode=value;return true;
 case "defaultPaper":localBook("defaultPaper",{paper:draft.paper,background:draft.background});C.notify("Padrão para novas notas definido.");return true;
 case "background":draft.background=safeColor(value);applyPaper();return true;
 case "ink":if(sel.isCollapsed){insertHTML('<span data-ink="'+lightInk.indexOf(value)+'" style="color:'+value+'">\u200b</span>');adjustInk(ed);break;}
  selectionSpan("color:"+value,lightInk.indexOf(value));break;
 case "miniColor":showSet(0);form.querySelector(".diary-palette").open=true;return true;
 case "caps":selectionSpan("font-variant:small-caps");break;
 case "wave":selectionSpan("text-decoration:underline wavy");break;
 case "doubleStrike":selectionSpan("text-decoration:line-through double");break;
 case "tracking":selectionSpan("letter-spacing:"+value+"px");break;
 case "favorite":{
  const list=new Set(localBook("favFonts")||[]),font=form.querySelector('[data-rich="fontName"]').value;
  if(list.has(font))list.delete(font);else list.add(font);
  localBook("favFonts",[...list]);C.notify(list.has(font)?"Fonte favorita.":"Fonte removida das favoritas.");return true;
 }
 case "grow":case "shrink":{
  const input=form.querySelector('[data-rich="size"]');input.value=Math.min(48,Math.max(10,+input.value+(kind==="grow"?2:-2)));
  return officeCommand("size",input.value,ed,sel);
 }
 case "fontName":if(!richFonts.includes(value))return true;
  localBook("fonts",[value,...(localBook("fonts")||[]).filter(v=>v!==value)].slice(0,4));if(sel.isCollapsed)return false;selectionSpan("font-family:"+value);break;
 case "size":if(sel.isCollapsed){
   if(value<10||value>48)return true;
   insertHTML('<span style="font-size:'+Number(value)+'px">\u200b</span>');return true;
  }
  selectionSpan("font-size:"+Math.max(10,Math.min(48,Number(value)))+"px");break;
 case "brush":{
  if(!draft.brush){const s=getComputedStyle(parent||ed);draft.brush=["font-family","font-size","color","font-weight","font-style","text-decoration-line"].map(k=>k+":"+s.getPropertyValue(k)).join(";");C.notify("Selecione o destino e use o pincel novamente.");return true;}
  selectionSpan(draft.brush);draft.brush=null;break;
 }
 case "listStyle":{
  if(!value)return true;
  let list=parent?.closest("ol,ul");
  if(!list){document.execCommand(["disc","circle","square"].includes(value)?"insertUnorderedList":"insertOrderedList");list=sel.anchorNode?.parentElement?.closest("ol,ul");}
  if(list)list.style.listStyleType=value;break;
 }
 case "date":case "time":insertHTML(kind==="date"?dateText(draft.d):new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}));break;
 case "table":editorPrompt("Inserir tabela",'<label>Linhas <input name="rows" type="number" min="1" max="30" value="3" required></label><label>Colunas <input name="cols" type="number" min="1" max="8" value="2" required></label>',fd=>insertHTML("<table><tbody>"+("<tr>"+"<td><br></td>".repeat(+fd.get("cols"))+"</tr>").repeat(+fd.get("rows"))+"</tbody></table><p><br></p>"));return true;
 case "symbol":editorPrompt("Símbolo",'<select name="value">'+Array.from("±×÷≠≈≤≥∞√∑∏∫πΩαβθΔ°→⇒⇔∈∉∅∪∩ℕℤℚℝ").map(c=>"<option>"+c+"</option>").join("")+"</select>",fd=>insertHTML(e(fd.get("value"))));return true;
 case "math":editorPrompt("Equação",'<input name="math" placeholder="sqrt(x) ou x² + 2x" required>',fd=>insertHTML(e(fd.get("math"))));return true;
 case "foreColor":if(sel.isCollapsed)return false;selectionSpan("color:"+value,-1);break;
 case "link":{
  const text=sel.toString();
  editorPrompt("Inserir link",'<input placeholder="Texto" name="text" value="'+a(text)+'"><input placeholder="Endereço" name="url" required>',fd=>{
   const href=window.OrbitaText?.safeURL(fd.get("url").trim());if(!href)return C.notify("Endereço inválido.");
   insertHTML('<a href="'+a(href)+'">'+e(fd.get("text")||href)+'</a>');
  });return true;
 }
 case "rule":insertHTML("<hr><p><br></p>");break;
 case "break":insertHTML("<hr data-break><p><br></p>");break;
 case "box":insertHTML('<span contenteditable="false" role="checkbox" tabindex="0" aria-checked="false" data-check="0"></span>&nbsp;');break;
 case "spell":ed.spellcheck=!ed.spellcheck;C.notify(ed.spellcheck?"Ortografia ativada.":"Ortografia desativada.");return true;
 case "focusMode":form.closest(".modal-card").classList.toggle("office-focus");return true;
 case "collapse":showSet(-1);return true;
 case "find":case "replace":{
  const query=form.querySelector("#journal-find").value;if(!query)return true;
  if(kind==="replace"&&sel.toString()===query)document.execCommand("insertText",false,form.querySelector("#journal-replace").value);
  const it=document.createTreeWalker(ed,4),matches=[];
  while(it.nextNode()){
   const n=it.currentNode;if(n.parentElement.closest("[data-photo]"))continue;
   for(let i=n.data.indexOf(query);i>=0;i=n.data.indexOf(query,i+query.length))matches.push([n,i]);
  }
  if(!matches.length){C.notify("Nenhuma ocorrência.");return true;}
  const [n,i]=matches.find(([n,i])=>sel.rangeCount&&sel.getRangeAt(0).comparePoint(n,i)>0)||matches[0];
  sel.setBaseAndExtent(n,i,n,i+query.length);n.parentElement.scrollIntoView({block:"nearest"});rememberRange();return true;
 }
 case "history":{
  if(!draft.versions.length){C.notify("Sem versões anteriores.");return true;}
  editorPrompt("Recuperar texto",'<select name="version">'+draft.versions.map((v,i)=>'<option value="'+i+'">'+e(new Date(v.updatedAt||v.createdAt).toLocaleString("pt-BR")+" · "+v.title)+'</option>').join("")+"</select>",fd=>restoreVersion(draft.versions[+fd.get("version")]));return true;
 }
 case "preview":{
  const dlg=document.createElement("dialog");dlg.className="journal-dialog";
  dlg.innerHTML=noteArticle({...draft,images:presentImages(),title:form.elements.title.value,html:ed.innerHTML,format:"rich"},draft.d,true)+'<button class="btn small ghost">Fechar</button>';
  dlg.querySelector("button").onclick=()=>dlg.close();dlg.onclose=()=>dlg.remove();document.body.append(dlg);dlg.showModal();window.OrbitaText?.enhance(dlg);adjustInk(dlg);return true;
 }
 default:return false;
 }
 rememberRange();updateOffice();return true;
}
function photoMenu(photo){
 const draft=diaryDraft,x=draft.images.find(x=>String(x.id)===photo.dataset.photo);if(!x)return;
 const form=richEditor().closest("form"),panel=form.querySelector('[data-set="6"]');
 form.querySelector('[data-tab="6"]').hidden=false;
 showSet(6);
 const action=(op,name)=>'<button type="button" class="btn small ghost" data-photo-action="'+op+'">'+name+'</button>';
 panel.innerHTML='<input aria-label="Legenda" placeholder="Legenda" maxlength="160" value="'+a(x.caption||"")+'"><input aria-label="Largura" type="range" min="25" max="100" step="25" value="'+(Number(x.scale)||100)+'">'+
 ["Esquerda","Centro","Direita","Envolver","Borda","Cantos","Girar","Recortar","Ampliar","Remover"].map((v,i)=>action(["left","center","right","wrap","border","round","turn","crop","view","remove"][i],v)).join("");
 const refresh=()=>{
  if(!photo.isConnected)return;
  const t=document.createElement("template");t.innerHTML=photoMarkup(x);photo.replaceWith(t.content);photo=richEditor().querySelector('[data-photo="'+CSS.escape(x.id)+'"]');updateOffice();
 };
 panel.oninput=ev=>{if(ev.target.type==="range")x.scale=Number(ev.target.value);else x.caption=ev.target.value;refresh();};
 panel.onclick=ev=>{
  const op=ev.target.dataset.photoAction;if(!op||!photo.isConnected)return;
  if(op==="view")return enlarge(photo.querySelector("img"));
  if(op==="remove"){photo.remove();form.querySelector('[data-tab="6"]').hidden=true;showSet(0);updateOffice();return;}
  if(op==="turn"||op==="crop"){
   const img=photo.querySelector("img"),w=img.naturalWidth,h=img.naturalHeight;if(!w||!h)return;
   const change=(cut=0)=>{
    const canvas=document.createElement("canvas"),t=op==="turn";
    canvas.width=t?h:w*(1-2*cut);canvas.height=t?w:h*(1-2*cut);
    const ctx=canvas.getContext("2d");if(t){ctx.translate(h,0);ctx.rotate(Math.PI/2);}
    ctx.drawImage(img,-cut*w,-cut*h);
    const src=canvas.toDataURL("image/webp",.8);if(!safeDiaryImage({src}))return C.notify("Imagem muito grande para este ajuste.");
    x.src=src;refresh();
   };
   if(op==="turn")change();else editorPrompt("Recortar bordas",'<label>Percentual de cada lado<input name="cut" type="number" min="1" max="40" value="10" required></label>',fd=>change(+fd.get("cut")/100));return;
  }
  if(["left","center","right"].includes(op))x.align=op;else x[op]=!x[op];refresh();
 };
}
function enlarge(img){
 const dlg=document.createElement("dialog");dlg.className="journal-dialog";dlg.append(img.cloneNode());dlg.onclick=()=>dlg.close();dlg.onclose=()=>dlg.remove();document.body.append(dlg);dlg.showModal();
}
document.addEventListener("click",ev=>{
 const photo=ev.target.closest?.(".diary-photo");
 if(photo){if(photo.closest("#agenda-diary-note"))photoMenu(photo);else enlarge(photo.querySelector("img"));}
 const box=ev.target.closest?.("#agenda-diary-note [data-check]");
 if(box){box.dataset.check=box.dataset.check==="0"?"1":"0";box.setAttribute("aria-checked",String(box.dataset.check==="1"));updateOffice();}
});
document.addEventListener("keydown",ev=>{
 if(["Enter"," "].includes(ev.key)&&ev.target.matches?.(".diary-photo img,#agenda-diary-note [data-check]")){ev.preventDefault();ev.target.click();}
});
function diaryFormat(kind,value){
 const ed=restoreRange();if(!ed)return;
 const sel=window.getSelection();
 if(officeCommand(kind,value,ed,sel))return;
 if(kind==="upper"||kind==="lower"||kind==="capitalize"){
  if(!sel.rangeCount||sel.isCollapsed)return;
  const frag=sel.getRangeAt(0).cloneContents(),walker=document.createTreeWalker(frag,4);
  while(walker.nextNode()){const n=walker.currentNode;n.nodeValue=kind==="capitalize"?n.nodeValue.replace(/(?<!\p{L})\p{L}/gu,c=>c.toLocaleUpperCase("pt-BR")):kind==="upper"?n.nodeValue.toLocaleUpperCase("pt-BR"):n.nodeValue.toLocaleLowerCase("pt-BR");}
  const box=document.createElement("div");box.appendChild(frag);document.execCommand("insertHTML",false,cleanRich(box.innerHTML));
 }
 else {const allowed=["removeFormat","superscript","subscript","indent","outdent","bold","italic","underline","strikeThrough","justifyLeft","justifyCenter","justifyRight","justifyFull","insertUnorderedList","insertOrderedList","undo","redo","fontName","fontSize","formatBlock","foreColor","hiliteColor"];if(allowed.includes(kind))document.execCommand(kind,false,value??null);}
 adjustInk(ed);rememberRange();ed.dispatchEvent(new Event("input",{bubbles:true}));
}
async function attachDiary(files){
 const draft=diaryDraft,form=document.getElementById("agenda-diary-editor"),api=window.OrbitaStage8?.inspect;
 if(!draft||draft.busy||!form||!api?.imageData)return;
 draft.busy=true;const submit=form.querySelector('[type="submit"]');if(submit)submit.disabled=true;
 try{for(const file of files){if(presentImages().length>=4){C.notify("Até quatro imagens por nota.");break;}const x=await api.imageData(file);if(diaryDraft!==draft||!form.isConnected)return;draft.images.push(x);insertHTML(photoMarkup(x)+"&nbsp;");}
 }catch(err){C.notify(err.message);}finally{draft.busy=false;if(form.isConnected&&diaryDraft===draft){if(submit)submit.disabled=false;updateOffice();}}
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
function afterRender(route){paintNav();homeJournalControls(route);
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
function homeEditor(target){
 return document.getElementById("view")?.dataset.route==="inicio"&&!!target?.closest?.("#agenda-diary-editor");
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
document.addEventListener("pointerdown",ev=>{if(ev.target.closest?.(".rich-tools button,.rich-tools summary")){rememberRange();ev.preventDefault();}else if(ev.target.closest?.(".rich-tools select,.rich-tools input"))rememberRange();},true);
document.addEventListener("paste",ev=>{if(ev.target.closest?.("#agenda-diary-note")){ev.preventDefault();const files=Array.from(ev.clipboardData?.files||[]);if(files.length){void attachDiary(files);return;}pasteOffice(ev.clipboardData);}});
document.addEventListener("drop",ev=>{if(ev.target.closest?.("#agenda-diary-note")){ev.preventDefault();const files=Array.from(ev.dataTransfer?.files||[]);if(files.length)void attachDiary(files);else document.execCommand("insertText",false,ev.dataTransfer?.getData("text/plain")||"");}});
document.addEventListener("contextmenu",ev=>{
 const b=ev.target.closest?.('[data-agenda="date"]');if(!b||!editing()||b.disabled)return;
 ev.preventDefault();ev.stopPropagation();openMenu(b.dataset.date,ev.clientX,ev.clientY,false,b);
},true);
document.addEventListener("keydown",ev=>{
 if(ev.key==="Escape"&&document.querySelector?.(".journal-dialog[open]")){ev.stopImmediatePropagation();return;}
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
 if(homeEditor(b)&&act==="diaryDate"){ev.preventDefault();C.closeModal();return;}
 if(!editing()&&!homeEditor(b)){
  if(act==="homeWrite"&&document.getElementById("view")?.dataset.route==="inicio"){
   if(validDate(C.state.date)&&!diaryDraftActive())diaryEditor(C.state.date);
   return;
  }
  if(act==="homeLeaf"&&document.getElementById("view")?.dataset.route==="inicio")return openLeaf();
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
 else if(act==="diaryBook")openReading(b.dataset.date||C.state.date);
 else if(act==="library"||act==="chapter")library(b.dataset.date);
 else if(act==="cover"){const key="cover"+b.dataset.date.slice(0,4);localBook(key,((localBook(key)||0)+1)%covers.length);library(b.dataset.date);}
 else if(act==="readDay")openReading(b.dataset.date);
 else if(act==="readScope"){const scope=b.dataset.scope;openReading(bookDates().find(x=>x.startsWith(scope)),scope);}
 else if(act==="resumeBook"){const pos=localBook("last"+b.dataset.date);if(pos)openReading(pos.date,pos.scope,pos.index);}
 else if(act==="markBook"){
  const key="marks"+bookDate.slice(0,4),marks=new Set(localBook(key)||[]);
  if(marks.has(bookDate))marks.delete(bookDate);else marks.add(bookDate);
  localBook(key,[...marks].sort());b.closest("details").outerHTML=readerOptions();
 }
 else if(act==="spread"||act==="zoomBook"||act==="fullBook"){
  if(act==="spread")spread=!spread;
  if(act==="zoomBook")bookZoom=Math.min(160,Math.max(80,bookZoom+Number(b.dataset.delta)));
  if(act==="fullBook")fullBook=!fullBook;
  bookModal(bookDate,bookIndex);
 }
 else if(act==="bookStep")bookStep(Number(b.dataset.step));
 else if(act==="bookTheme"){prefs.bookDark=!prefs.bookDark;savePrefs();bookModal(bookDate,bookIndex);}
 else if(act==="bookSound"){prefs.bookSound=!prefs.bookSound;savePrefs();b.setAttribute("aria-pressed",String(prefs.bookSound));b.title=prefs.bookSound?"Silenciar virada de página":"Ativar som da página";}
 else if(act==="diaryResetBg"){if(diaryDraft){diaryDraft.background="";applyPaper();}}
 else if(act==="diaryEffect"){prefs.writingEffect=!prefs.writingEffect;savePrefs();b.setAttribute("aria-pressed",String(prefs.writingEffect));}
 else if(act==="diaryTitle")diaryTitleModal(b.dataset.date);
 else if(act==="diaryNew"||act==="diaryEdit")diaryEditor(b.dataset.date,b.dataset.id||"");
 else if(act==="diaryNoteMenu")diaryNoteMenu(b.dataset.date,b.dataset.id);
 else if(act==="diaryDelete"){if(window.confirm("Excluir esta nota?"))try{removeDiaryNote(b.dataset.date,b.dataset.id);C.render();diaryModal(b.dataset.date);}catch(err){C.notify(err.message);}}
 else if(act==="diaryFormat")diaryFormat(b.dataset.format);
 else if(act==="diaryAttach")document.getElementById("agenda-diary-file")?.click();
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
document.addEventListener("input",ev=>{if(!editing()&&!homeEditor(ev.target))return;if(ev.target.id==="journal-search")return bookMatches(document.getElementById("journal-year").value,ev.target.value);const type=String(ev.inputType||"");if(!ev.isComposing&&(ev.target?.id==="agenda-diary-note"||ev.target?.matches?.('#agenda-diary-editor [name="title"]'))){if(type.startsWith("delete"))window.OrbitaStage7?.inspect?.playEffect?.("erase");else if(["insertText","insertCompositionText","insertLineBreak","insertParagraph"].includes(type))window.OrbitaStage7?.inspect?.playEffect?.("write");}if(ev.target?.id==="agenda-diary-note"){const n=ev.target;if(prefs.writingEffect){n.classList.remove("writing");void n.offsetWidth;n.classList.add("writing");}rememberRange();return;}if(ev.target?.id==="agenda-score"){const out=document.getElementById("agenda-score-value");if(out)out.textContent=scoreLabel(Number(ev.target.value));const hidden=document.getElementById("agenda-score-saved");if(hidden)hidden.value=ev.target.value;document.querySelector('[data-agenda="scoreSelect"]')?.remove();return;}if(ev.target?.id==="agenda-diary-query"){diaryQuery=ev.target.value;diaryPage=0;const n=document.getElementById("agenda-diary-list");if(n)n.innerHTML=diaryList();return;}const k=ev.target?.dataset?.search;if(k==="q"){searchState.q=ev.target.value;searchState.page=0;updateSearch();}});
document.addEventListener("focusout",ev=>{if(ev.target?.id==="agenda-diary-note"||ev.target?.matches?.('#agenda-diary-editor [name="title"]'))window.OrbitaStage7?.inspect?.stopDiaryEffect?.();});
document.addEventListener("change",ev=>{
 if(!editing()&&!homeEditor(ev.target))return;const t=ev.target,k=t?.dataset?.search,p=t?.dataset?.agendaPref;
 if(t?.id==="journal-year"){library(t.value+"-01");return;}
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
 const fromHome=homeEditor(f);
 if(fromHome||editing()&&["agenda-diary-editor","agenda-diary-title-form"].includes(f.id)){
  ev.preventDefault();const fd=new FormData(f);
  try{if(f.id==="agenda-diary-title-form")setDiaryTitle(f.dataset.date,fd.get("title"));else{if(!diaryDraft||diaryDraft.busy)return;const ed=richEditor();saveDiaryNote(f.dataset.date,f.dataset.id,{title:fd.get("title"),text:diarySourceText(ed),html:ed.innerHTML,format:"rich",background:diaryDraft.background,paper:diaryDraft.paper,images:presentImages()});clearRecovery();diaryDraft=null;}C.render();if(fromHome)C.closeModal();else diaryModal(f.dataset.date);}catch(err){C.notify(err.message);}return;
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
window.OrbitaAgenda={openDiary(){diaryModal(C.state.date);},release:"20261225-v6-35-editor-cronometro",decorate,currentWeek,shiftDate,navigateKey,hideNav,afterRender,diaryDraftActive,diaryCanLeave,dismissOverlay:()=>menuClose(true),inspect:{put,record,weekly,history,comparison,validScore,periodTitle,stepDate,canPrevious,registry,dayEvents,searchRecords,setArchived,eraseEntry,erasureBlock,evidenceRows,retentionMonths,setRetention,retentionCandidates,runRetention,setPinned,pinned,searchResult,matchTextRows,distance,addException,removeException,exceptions,journalDates,diaryNotes,saveDiaryNote,removeDiaryNote,setDiaryTitle,diaryMarkup,bookDates,bookMove,safeColor,usageLevel,saveMessage,dueMessages,acknowledge}};
C.render();
})();