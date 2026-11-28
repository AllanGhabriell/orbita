/* Órbita 5.52 — Agenda. */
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
 if(next.note||next.score!=null)p.dayJournal[d]={...next,updatedAt:new Date().toISOString()};else delete p.dayJournal[d];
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
function journalPanel(d){
 const r=record(d);return '<section class="card agenda-journal"><div class="card-head"><h2>Registro</h2><div class="row"><button class="btn small ghost" data-agenda="note">'+(r.note?"Nota":"+ Nota")+'</button>'+(d<=day()?'<button class="btn small ghost" data-agenda="score">'+(r.score==null?"Avaliar":"Nota "+e(scoreLabel(r.score)))+'</button>':"")+'</div></div>'+(r.note?'<p class="agenda-text">'+e(r.note)+'</p>':"")+(r.comment?'<p class="agenda-text">'+e(r.comment)+'</p>':"")+'</section>';
}
function loadPanel(d){
 const list=weekly(d),max=Math.max(1,...list.map(x=>Math.max(x.available||0,x.study+x.other)));
 return '<section class="card agenda-load"><div class="card-head"><h2>Carga semanal</h2><small>Estudos · Atividades / Disponível</small></div><div class="agenda-load-grid">'+list.map(x=>'<div class="agenda-load-row"><span>'+e(short(x.date))+'</span><div class="agenda-track" aria-label="'+a(hours(x.study)+" estudos, "+hours(x.other)+" atividades")+'"><i style="width:'+100*x.study/max+'%"></i><b style="width:'+100*x.other/max+'%"></b>'+(x.available!=null?'<em style="left:'+Math.min(100,100*x.available/max)+'%"></em>':"")+'</div><span>'+e(hours(x.study+x.other))+' / '+e(x.rest?"Descanso":x.available===null?"—":hours(x.available))+'</span></div>').join("")+'</div></section>';
}
let openSections=new Set();
function historyPanel(d,type,title){
 const rows=history(d,type);
 return '<details class="card agenda-history" data-agenda-section="'+type+'" '+(openSections.has(type)?"open":"")+'><summary><strong>'+title+'</strong><small>'+rows.length+'</small></summary><div class="agenda-history-list">'+(rows.length?rows.map(x=>'<details class="agenda-record"><summary><span>'+e(x.title||"Sem título")+'</span><small>'+x.dates.filter(z=>z.status==="Concluída").length+' / '+x.dates.length+'</small></summary><small>Criada: '+e(x.createdAt?x.createdAt.slice(0,10).split("-").reverse().join("/"):"—")+(known(x.estimatedMin)?" · "+e(hours(x.estimatedMin))+" previstos":"")+'</small>'+x.dates.map(z=>'<div class="agenda-history-date"><span>'+e(short(z.date))+'</span><span>'+e(z.status)+(known(z.actualMin)?" · "+e(hours(z.actualMin)):"")+'</span></div>').join("")+'</details>').join(""):'<small>Sem registros</small>')+'</div></details>';
}
function decorate(route,base){
 const d=C.state.date;
 if(route==="inicio")return base+comparison(d);
 if(route!=="planejamento")return base;
 const mark='<section class="card board">';
 return (base.includes(mark)?base.replace(mark,journalPanel(d)+loadPanel(d)+mark):base+journalPanel(d)+loadPanel(d))+historyPanel(d,"habit","Rotinas")+historyPanel(d,"task","Secundárias");
}
function editing(){return document.getElementById("view")?.dataset.route==="planejamento";}
function modal(kind){
 const d=C.state.date,r=record(d),score=kind==="score";
 if(!editing()||!validDate(d)||score&&d>day())return;
 C.openModal(score?"Avaliação":"Nota do dia",'<form id="agenda-journal-form" class="section-stack" data-kind="'+kind+'" data-date="'+a(d)+'">'+(score?'<label>Nota (0–10)<input name="score" type="number" min="0" max="10" step="0.5" value="'+a(r.score??"")+'"></label>':"")+'<label>'+ (score?"Comentário":"Nota")+'<textarea name="text" rows="4" maxlength="4000">'+e(score?r.comment||"":r.note||"")+'</textarea></label><div class="modal-footer"><button type="button" class="btn ghost" data-agenda="clear" data-kind="'+kind+'" data-date="'+a(d)+'">Limpar</button><button type="submit" class="btn primary">Salvar</button></div></form>');
}
document.addEventListener("click",ev=>{
 const b=ev.target.closest?.("[data-agenda]");if(!b||!editing())return;
 const act=b.dataset.agenda;
 if(act==="note"||act==="score"){ev.preventDefault();modal(act);}
 else if(act==="clear"){ev.preventDefault();try{put(b.dataset.date,b.dataset.kind==="score"?{score:null,comment:""}:{note:""});C.closeModal();C.render();}catch(err){C.notify(err.message);}}
});
document.addEventListener("submit",ev=>{
 const f=ev.target;if(f.id!=="agenda-journal-form")return;
 ev.preventDefault();if(!editing())return;
 const data=new FormData(f),raw=String(data.get("score")??"");
 try{put(f.dataset.date,f.dataset.kind==="score"?{score:raw===""?null:Number(raw),comment:String(data.get("text")||"")}:{note:String(data.get("text")||"")});C.closeModal();C.render();}catch(err){C.notify(err.message);}
});
document.addEventListener("toggle",ev=>{const k=ev.target?.dataset?.agendaSection;if(k){if(ev.target.open)openSections.add(k);else openSections.delete(k);}},true);
window.OrbitaAgenda={decorate,inspect:{put,record,weekly,history,comparison,validScore}};
C.render();
})();