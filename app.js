(function(){
"use strict";
const STORAGE="orbita:stage1:v1";
const DAYS=["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
const SHORT=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
const PAGES={inicio:["SEU ESPAÇO","Meu dia"],planejamento:["CALENDÁRIO","Planejamento"],diario:["CALENDÁRIO","Diário"],organizar:["SUAS ÁREAS","Organizar"],perfil:["SEU HISTÓRICO","Perfil e evolução"],disponibilidade:["SEU TEMPO","Disponibilidade"],configuracoes:["PREFERÊNCIAS","Configurações"],estudos:["ESTUDOS","Ciclos de estudo"],evolucao:["ANÁLISES","Minha evolução"],fechamento:["REGISTROS","Fechamento do dia"]};
const $=(id)=>document.getElementById(id);
const iso=(d)=>{const y=d.getFullYear();const m=String(d.getMonth()+1).padStart(2,"0");const day=String(d.getDate()).padStart(2,"0");return y+"-"+m+"-"+day;};
const parse=(s)=>{const a=String(s).split("-").map(Number);return new Date(a[0],a[1]-1,a[2],12);};
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return iso(d);};
const today=()=>iso(new Date());
const esc=(value)=>String(value==null?"":value).replace(/[&<>"']/g,(x)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
const attr=esc;
const hoursLabel=(v)=>{const minutes=Math.round(Number(v||0)*60);return Math.floor(minutes/60)+"h"+(minutes%60?String(minutes%60).padStart(2,"0"):"");};
const dateLabel=(d,withYear)=>parse(d).toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long",...(withYear?{year:"numeric"}:{})});
const shortDate=(d)=>parse(d).toLocaleDateString("pt-BR",{day:"numeric",month:"short"});
const uid=()=>((typeof crypto!=="undefined"&&crypto.randomUUID)?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
const fresh=()=>({schema:1,firstAccess:today(),date:today(),settings:{theme:"dark",motion:true,weekStart:0},availability:{weekly:[null,null,null,null,null,null,null],overrides:{}},goals:[],primaryGoalId:null});
let state;
try{const existing=JSON.parse(localStorage.getItem(STORAGE)||"null");state=existing&&existing.schema===1?existing:fresh();}
catch(e){state=fresh();}
if(!Array.isArray(state.goals))state.goals=[];
if(!state.availability)state.availability={weekly:[null,null,null,null,null,null,null],overrides:{}};
if(!Array.isArray(state.availability.weekly))state.availability.weekly=Array(7).fill(null);
if(!state.availability.overrides)state.availability.overrides={};
if(!state.settings)state.settings={theme:"dark",motion:true,weekStart:0};
if(!state.firstAccess)state.firstAccess=today();
// A data escolhida anteriormente serve para consulta, não para definir o dia inicial da próxima abertura.
state.date=today()>=state.firstAccess?today():state.firstAccess;
let route=location.hash==="#diario"?"planejamento":PAGES[location.hash.slice(1)]?location.hash.slice(1):"inicio";
let modalReturnFocus=null,modalEdited=false;
let glowTarget={x:-400,y:-400},glowAt={x:-400,y:-400},glowFrame=0,glowIsActive=false;
let toastTimer,toastUndo=null;
let displayedCalendarDay=today();
let datePress=null,suppressDateClick=false,keyDatePress=null,verticalPress=null;
function refreshCalendarDay(){
 const current=today();if(current===displayedCalendarDay)return;
 displayedCalendarDay=current;stopDatePress();stopKeyDatePress();
 const target=current>=state.firstAccess?current:state.firstAccess;
 if(state.date!==target){state.date=target;save();}
 render();
}
function save(){const dot=$("storage-indicator");try{window.OrbitaUndo?.prepare();const json=JSON.stringify(state);localStorage.setItem(STORAGE,json);dot.dataset.storageError="false";if(!window.OrbitaStage5){dot.dataset.sync="signedout";dot.dataset.persistent="true";dot.removeAttribute?.("title");dot.setAttribute?.("aria-label","Salvo somente neste dispositivo · detalhes da conexão");const flag=$("s5-status-flag");if(flag)flag.textContent="Deslogado";}if(window.OrbitaStorage?.onSave)window.OrbitaStorage.onSave(json);window.OrbitaUndo?.saved(json);return true;}catch(e){window.OrbitaUndo?.invalidate();dot.dataset.storageError="true";dot.dataset.sync="storage-error";dot.removeAttribute?.("title");dot.setAttribute?.("aria-label","Não foi possível salvar · detalhes da conexão");window.OrbitaStage5?.afterRender?.();notify("Erro ao salvar. Verifique o armazenamento do navegador.");return false;}}
function notify(message,undo=null){const el=$("toast"),history=window.OrbitaUndo;history?.note(message);if(history&&(!history.mobile()||undo!==history.mobileUndo))undo=null;const undoMs=history?10000:15000;toastUndo=typeof undo==="function"?{run:undo,expires:Date.now()+undoMs}:null;el.textContent=message;if(toastUndo){el.innerHTML='<span>'+esc(message)+'</span><button type="button" class="btn small ghost" data-action="undoToast">Desfazer</button>';el.classList.add("has-undo");}else el.classList.remove("has-undo");el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toastUndo=null;el.classList.remove("show","has-undo");el.textContent="";},toastUndo?undoMs:3500);}
function dismissUndoToast(){if(!toastUndo)return;toastUndo=null;clearTimeout(toastTimer);const el=$("toast");el.classList.remove("show","has-undo");el.textContent="";}
function runToastUndo(){const undo=toastUndo;if(!undo||Date.now()>undo.expires)return false;toastUndo=null;try{undo.run();notify("Ação desfeita.");}catch(err){notify(err.message||"Não foi possível desfazer.");}return true;}
function availabilityReady(){return state.availability.weekly.some(Boolean)||Object.keys(state.availability.overrides).length>0||(state.availability.periods||[]).length>0;}
function resolveAvailability(date){
 const closed=state.evolution?.closed?.[date];
 if(closed&&Object.hasOwn(closed,"availability"))return closed.availability;
 const weekday=parse(date).getDay();
 const period=(state.availability.periods||[]).find(p=>p.from<=date&&p.to>=date&&p.days.includes(weekday));
 return state.availability.overrides[date]||period?.entry||state.availability.weekly[weekday]||null;
}
function availabilityPeriods(){return (state.availability.periods||[]).filter(p=>p&&p.to>=today()).sort((a,b)=>a.from.localeCompare(b.from));}
function validAvailabilityDate(d){return /^\d{4}-\d{2}-\d{2}$/.test(d)&&iso(parse(d))===d;}
function saveAvailabilityPeriod(id,title,from,to,days,entry){
 const old=(state.availability.periods||[]).find(p=>p.id===id),current=today();
 if(!title||title.length>90||!validAvailabilityDate(from)||!validAvailabilityDate(to)||to<from||to<current)throw Error("Confira o nome e o período.");
 if(from<current&&(!old||from!==old.from))throw Error("Escolha uma data a partir de hoje.");
 if(!days.length)throw Error("Selecione os dias da semana.");
 const effective=from<current?current:from;
 const others=(state.availability.periods||[]).filter(p=>p.id!==id);
 if(others.some(p=>p.from<=to&&effective<=p.to&&days.some(d=>p.days.includes(d))))throw Error("Já existe outro período para esses dias. Ajuste as datas.");
 if(old&&old.from<current)others.push({...old,id:uid(),to:addDays(current,-1)});
 state.availability.periods=[...others,{id:id||uid(),title,from:effective,to,days,entry:structuredClone(entry)}];
}
function removeAvailabilityPeriod(id){
 const current=today(),old=(state.availability.periods||[]).find(p=>p.id===id);
 state.availability.periods=(state.availability.periods||[]).filter(p=>p.id!==id);
 if(old&&old.from<current)state.availability.periods.push({...old,to:addDays(current,-1)});
}
function availabilityMinutes(a){if(!a||a.mode==="rest")return 0;if(a.mode==="slots")return (a.slots||[]).reduce((sum,s)=>sum+(toMinutes(s.end)-toMinutes(s.start)),0);return Math.round(Number(a.hours||0)*60);}
function availabilityText(a){if(!a)return "Não configurado";if(a.mode==="rest")return "Descanso";if(a.mode==="slots")return hoursLabel(availabilityMinutes(a)/60)+" disponíveis";if(a.mode==="broad")return "Dia livre · "+hoursLabel(a.hours);return hoursLabel(a.hours)+" disponíveis";}
function toMinutes(t){const v=String(t||"").split(":").map(Number);return v[0]*60+v[1];}
function activeGoal(){return state.goals.find(g=>g.id===state.primaryGoalId&&!g.archived)||null;}
function applyTheme(){const light=state.settings.theme==="light"||state.settings.theme==="system"&&window.matchMedia?.("(prefers-color-scheme: light)")?.matches;document.body.dataset.theme=light?"light":"dark";document.body.dataset.visibilityControls=document.body?.dataset?.orbMobile==="true"||state.settings.visibilityControls==="always"?"always":"hover";document.body.classList.toggle("motion-off",state.settings.motion===false);$("theme-switch").textContent=light?"☀":"☾";document.querySelector('meta[name="theme-color"]').content=light?"#f3f5fc":"#080913";}
function btn(label,action,cls,extra){if(action==="goToday"&&route==="inicio"&&!extra)extra='title="Hoje" aria-keyshortcuts="H"';return '<button type="button" class="btn '+(cls||"")+'" data-action="'+action+'" '+(extra||"")+'>'+label+"</button>";}
function tag(text,cls){return '<span class="status '+(cls||"")+'">'+esc(text)+"</span>";}
function empty(icon,title,text,button){return '<section class="card empty-state"><div class="empty-symbol" aria-hidden="true">'+icon+'</div><h2>'+esc(title)+'</h2><p>'+esc(text)+'</p>'+ (button||"")+"</section>";}
function page(content){return '<div class="view-inner">'+content+'</div>';}
const preferenceTabs=["data","appearance","mentor","timer","about"];
let preferenceSection="data";
function openPreferences(section="data"){if(preferenceTabs.includes(section))preferenceSection=section;go("configuracoes");}
function stepPreference(key){
 const next=preferenceTabs[preferenceTabs.indexOf(preferenceSection)+(key==="ArrowRight"?1:-1)];
 if(next){openPreferences(next);document.querySelector?.('.orb-area-tabs [data-pref-section="'+next+'"]')?.focus?.({preventScroll:true});}
 return true;
}
function activeArea(){if(route==="diario")return "planejamento";if(route==="estudos")return window.OrbitaStage3?.area?.()||"organizar";if(route==="evolucao"||route==="fechamento")return "perfil";return route;}
function sectionNavigation(area){
 const study=window.OrbitaStage3?.section?.(),evolution=window.OrbitaStage4?.section?.();
 const tabs=(items,current)=>'<nav class="orb-area-tabs" aria-label="Seções de '+esc(PAGES[area][1])+'">'+items.map(([key,label,attrs])=>'<button type="button" class="orb-area-tab'+(key===current?" is-active":"")+'" '+attrs+' aria-current="'+(key===current?"page":"false")+'">'+esc(label)+'</button>').join("")+'</nav>';
 if(area==="planejamento"&&window.OrbitaStage3?.area)return tabs([["agenda","Agenda",'data-section-route="planejamento"'],["planner","Estudos",'data-s3="openPlanner"']],route==="planejamento"?"agenda":study);
 if(area==="organizar"&&window.OrbitaStage3?.area)return tabs([["library","Estudos",'data-s3="openStudies"'],["methods","Modalidades",'data-s3="openMethods"'],["activities","Atividades",'data-section-route="organizar"']],route==="organizar"?"activities":study==="methods"?"methods":"library");
 if(area==="perfil"&&window.OrbitaStage4?.section)return tabs([["goals","Objetivos",'data-section-route="perfil"'],["mentor","Orientador",'data-s4="mentorOpen"'],["stats","Estatísticas",'data-s4="viewStats"'],["studyStats","Estudos",'data-s3="studyStats"'],["timing","Cronômetro",'data-s4="viewTiming"']],route==="perfil"?"goals":route==="estudos"?"studyStats":route==="fechamento"?"":evolution);
 if(area==="configuracoes"&&window.OrbitaStage4?.section)return tabs([["data","Dados",'data-pref-section="data"'],["appearance","Interface",'data-pref-section="appearance"'],["mentor","Orientador",'data-pref-section="mentor"'],["timer","Cronômetro",'data-pref-section="timer"'],["about","Sobre",'data-pref-section="about"']],preferenceSection);
 return "";
}
function go(name){cancelVertical();if(name==="diario")name="planejamento";if(!PAGES[name])return;window.OrbitaOrganize?.dismissOverlay?.();window.OrbitaAgenda?.dismissOverlay?.();window.OrbitaStage3?.dismissOverlay?.();route=name;history.replaceState(null,"","#"+name);render();$("view").scrollTop=0;}
function updateDate(date){if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(parse(date).getTime()))return notify("Data inválida.");if(date<state.firstAccess)return notify("Você só pode voltar até o primeiro acesso.");state.date=date;save();render();}
function render(){if(route!=="inicio"){stopDatePress();stopKeyDatePress();}applyTheme();const area=activeArea();document.querySelectorAll("[data-nav]").forEach(x=>{x.classList.toggle("active",x.dataset.nav===area);if(x.dataset.nav===area)x.setAttribute("aria-current","page");else x.removeAttribute("aria-current");});$("top-eyebrow").textContent=PAGES[area][0];$("top-title").textContent=PAGES[area][1];
const production=!!window.OrbitaBootReady,planning=area==="planejamento";
const view=$("view");
// Never publish a legacy or partially decorated view during boot, on any route.
if(production&&(window.OrbitaBootState!=="ready"||window.OrbitaAgenda?.release!==window.OrbitaRelease||window.OrbitaStage3?.release!==window.OrbitaRelease||window.OrbitaOrganize?.release!==window.OrbitaRelease)){
 view.dataset.route=route;view.dataset.area=area;
 const failed=window.OrbitaBootState==="error",phase=failed?"error":"loading";
 if(planning)view.dataset.planningLoad=phase;else delete view.dataset.planningLoad;
 if(view.dataset.appLoad!==phase){
  view.dataset.appLoad=phase;
  view.innerHTML=failed?page('<section class="card" role="status"><p class="note">Não foi possível carregar o aplicativo. Atualize a página.</p></section>'):'<div class="orb-boot-loader" role="status" aria-label="Carregando"><div class="orb-boot-system" aria-hidden="true"><span class="orb-boot-planet"></span><span class="orb-boot-orbit"></span></div><span>Carregando…</span></div>';
 }
 if(failed)view.removeAttribute("aria-busy");else view.setAttribute("aria-busy","true");
 return;
}
delete view.dataset.appLoad;delete view.dataset.planningLoad;view.removeAttribute?.("aria-busy");
window.OrbitaStage7?.inspect?.configurationRoute?.(route==="configuracoes");
const sectionKey=[route,route==="estudos"?window.OrbitaStage3?.section?.():route==="evolucao"?window.OrbitaStage4?.section?.():route==="configuracoes"?preferenceSection:""].join(":");
const scrollTop=route!=="inicio"&&view.dataset.renderSection===sectionKey?view.scrollTop:0;
let content="";
if(["planejamento","diario"].includes(route)&&(production||window.OrbitaAgenda)){
 content=window.OrbitaAgenda.decorate(route,"");
}else{
if(route==="inicio")content=renderHome();
else if(route==="planejamento"&&!production)content=renderWeek();
else if(route==="organizar")content=renderOrganize();
else if(route==="perfil")content=renderProfile();
else if(route==="disponibilidade")content=renderAvailability();
else content=renderSettings();
if(window.OrbitaStage2&&typeof window.OrbitaStage2.decorate==="function")content=window.OrbitaStage2.decorate(route,content);
if(window.OrbitaStage3&&typeof window.OrbitaStage3.decorate==="function")content=window.OrbitaStage3.decorate(route,content);
if(window.OrbitaStage4&&typeof window.OrbitaStage4.decorate==="function")content=window.OrbitaStage4.decorate(route,content);
if(window.OrbitaStage5&&typeof window.OrbitaStage5.decorate==="function")content=window.OrbitaStage5.decorate(route,content);
if(window.OrbitaStage6&&typeof window.OrbitaStage6.decorate==="function")content=window.OrbitaStage6.decorate(route,content);
 if(window.OrbitaStage7&&typeof window.OrbitaStage7.decorate==="function")content=window.OrbitaStage7.decorate(route,content);
 if(window.OrbitaStage8&&typeof window.OrbitaStage8.decorate==="function")content=window.OrbitaStage8.decorate(route,content);
if(window.OrbitaAIExport?.decorate)content=window.OrbitaAIExport.decorate(route,content);
 if(window.OrbitaAgenda?.decorate)content=window.OrbitaAgenda.decorate(route,content);
 if(window.OrbitaOrganize?.decorate)content=window.OrbitaOrganize.decorate(route,content);
}
view.dataset.route=route;view.dataset.area=area;view.dataset.renderSection=sectionKey;view.innerHTML=page((route==="inicio"?"":sectionNavigation(area))+content);if(scrollTop)view.scrollTop=scrollTop;if(route==="inicio")for(const control of document.querySelectorAll('#view [data-action="goToday"]')){control.title="Hoje";control.setAttribute("aria-keyshortcuts","H");}window.OrbitaStage8?.afterRender?.(route);window.OrbitaStage4?.afterRender?.(route);window.OrbitaStage5?.afterRender?.(route);window.OrbitaAgenda?.afterRender?.(route);window.OrbitaMobile?.afterRender?.(route);}
function dateNavigator(){const current=state.date===today();return '<div class="date-nav"><button type="button" class="btn square" data-action="prevDay" '+(addDays(state.date,-1)<state.firstAccess?"disabled":"")+' aria-label="Dia anterior" title="Dia anterior" aria-keyshortcuts="ArrowLeft">‹</button><button type="button" class="btn date-button" data-action="jumpDate" title="Escolher data"'+(current?' aria-current="date"':'')+'><span class="'+(current?'date-label is-today':'date-label')+'">'+esc(shortDate(state.date))+'</span> ▾</button><button type="button" class="btn square" data-action="nextDay" aria-label="Próximo dia" title="Próximo dia" aria-keyshortcuts="ArrowRight">›</button></div>';}
/* Keep capture on the stable view, never on a button removed by render(). */
function stopDatePress(pointerId){
 const p=datePress;if(!p||(pointerId!==undefined&&pointerId!==p.id))return;
 datePress=null;clearTimeout(p.timer);
 // Native release/cancellation ends capture; no click should add another date.
}
function stepDatePress(p){
 if(datePress!==p||route!=="inicio"||document.hidden||$("modal-host").innerHTML){stopDatePress(p.id);return false;}
 const next=addDays(state.date,p.direction);
 if(next<state.firstAccess){stopDatePress(p.id);return false;}
 updateDate(next);
 if(p.direction<0&&state.date<=state.firstAccess)stopDatePress(p.id);
 return datePress===p;
}
function repeatDatePress(p){
 if(stepDatePress(p))p.timer=setTimeout(()=>repeatDatePress(p),150);
}
document.addEventListener("pointerdown",e=>{
 if(e.isPrimary===false||e.button!==0)return;
 stopDatePress();stopKeyDatePress();suppressDateClick=false;
 if(route!=="inicio"||$("modal-host").innerHTML)return;
 const button=e.target.closest?.('.date-nav [data-action="prevDay"], .date-nav [data-action="nextDay"]');
 if(!button||button.disabled)return;
 const p={id:e.pointerId,direction:button.dataset.action==="prevDay"?-1:1,timer:null};
 datePress=p;suppressDateClick=true;
 // Capture BEFORE changing the date: the arrow will be replaced by the next render.
 e.preventDefault?.();
 try{$("view").setPointerCapture?.(p.id);}catch{}
 if(stepDatePress(p))p.timer=setTimeout(()=>repeatDatePress(p),300);
},true);
document.addEventListener("pointermove",e=>{
 const p=datePress;if(p&&p.id===e.pointerId&&e.pointerType==="mouse"&&e.buttons===0)stopDatePress(e.pointerId);
},true);
document.addEventListener("pointerup",e=>stopDatePress(e.pointerId),true);
document.addEventListener("pointercancel",e=>stopDatePress(e.pointerId),true);
document.addEventListener("lostpointercapture",e=>{if(e.target===$("view"))stopDatePress(e.pointerId);},true);
// Window-level release also handles a pointer released outside the content area.
window.addEventListener("pointerup",e=>stopDatePress(e.pointerId),true);
window.addEventListener("pointercancel",e=>stopDatePress(e.pointerId),true);
document.addEventListener("contextmenu",e=>{if(datePress||e.target.closest?.('.date-nav [data-action="prevDay"], .date-nav [data-action="nextDay"]'))e.preventDefault();},true);
window.addEventListener("blur",()=>stopDatePress());
window.addEventListener("pagehide",()=>stopDatePress());
function renderHome(){
const goal=activeGoal(),a=resolveAvailability(state.date),ready=availabilityReady();
let out='<section class="hero-row"><div><div class="overline">SEU PLANEJAMENTO</div><h1>'+esc(dateLabel(state.date,true))+'</h1></div><div class="row">'+dateNavigator()+(state.date!==today()?btn("Hoje","goToday","ghost small"):"")+'</div></section>';
if(goal)out+='<section class="card hero-goal"><div class="orbital-icon">◎</div><div class="hero-content"><div class="overline">OBJETIVO PRINCIPAL</div><h2>'+esc(goal.title)+'</h2></div>'+btn("Ver objetivos","openProfile","small ghost")+'</section>';
else if(ready)out+='<div class="action-strip"><span class="icon">◎</span><p>Você ainda não definiu um objetivo principal.</p>'+btn("Adicionar objetivo","addGoal","small")+'</div>';
if(!ready){
out+=empty("◷","Primeiro, sua disponibilidade","Defina seus horários livres. O restante do planejamento será organizado a partir deles.",btn("Definir disponibilidade","openAvailability","primary"));
return out+'<div class="grid-2 dashboard-panels">'+moduleCard("Focos do dia","Ainda não há atividades.","target",false)+moduleCard("Ciclos de estudo","Configure sua disponibilidade antes de criar ciclos.","cycles",true)+'</div>';
}
if(!a)out+='<div class="action-strip"><span class="icon">◷</span><p>A disponibilidade desta data ainda não está configurada.</p>'+btn("Definir","editThisAvailability","small")+'</div>';
else out+='<div class="action-strip"><span class="icon">'+(a.mode==="rest"?"☾":"◷")+'</span><p>'+esc(availabilityText(a))+' neste dia · previsão definida por você, não um tempo obrigatório.</p>'+btn("Ajustar","editThisAvailability","small ghost")+'</div>';
out+='<div class="grid-2 dashboard-panels">'+moduleCard("Focos do dia","Nenhum foco cadastrado para esta data.","target",false)+moduleCard("Ciclos de estudo","Nenhum ciclo cadastrado.","cycles",false)+'</div>';
out+='<div class="grid-2 dashboard-panels">'+moduleCard("Tarefas secundárias","Nenhuma tarefa cadastrada.","tasks",false)+moduleCard("Rotinas e hábitos","Nenhuma rotina cadastrada.","habits",false)+'</div>';
out+='<div class="row-between"><span class="note">Sua estrutura inicial está pronta. Crie suas atividades nas próximas etapas.</span>'+btn("Objetivos","openProfile","small")+'</div>';
return out;}
function moduleCard(title,description,module,locked){return '<section class="card module"><div class="card-head"><h2>'+esc(title)+'</h2><span class="module-icon" aria-hidden="true">'+(locked?"⌑":module==="cycles"?"◉":module==="tasks"?"☷":module==="habits"?"◷":"◇")+'</span></div><p class="module-empty">'+esc(description)+'</p><div class="module-foot">'+tag(locked?"Disponibilidade necessária":"Etapa futura",locked?"warn":"")+'<button type="button" data-action="moduleHelp" data-module="'+module+'" class="btn small ghost">Detalhes ↗</button></div></section>';}
function firstDayOfWeek(date){const day=parse(date).getDay();return addDays(date,-((day-Number(state.settings.weekStart||0)+7)%7));}
function renderWeek(){
const start=firstDayOfWeek(state.date),end=addDays(start,6);
let out='<div class="hero-row"><div><div class="overline">VISÃO SEMANAL</div><h1>'+esc(shortDate(start))+' — '+esc(shortDate(end))+'</h1><p class="kicker">Selecione um dia para consultar sua disponibilidade.</p></div><div class="row">'+btn("‹ Semana","prevWeek","small")+btn("Hoje","goToday","small ghost")+btn("Próxima ›","nextWeek","small")+'</div></div>';
out+='<div class="week-grid">';
for(let i=0;i<7;i++){const d=addDays(start,i),a=resolveAvailability(d);out+='<button class="day-tile'+(d===state.date?" selected":"")+(d===today()?" today":"")+'" data-action="selectDay" data-date="'+d+'" aria-label="'+esc(dateLabel(d,true))+'"><span class="dow">'+SHORT[parse(d).getDay()]+'</span><span class="day-number">'+parse(d).getDate()+'</span><span class="day-meta">'+esc(a?a.mode==="rest"?"Descanso":hoursLabel(availabilityMinutes(a)/60):"—")+'</span></button>';}
out+='</div>';
const a=resolveAvailability(state.date),exception=!!state.availability.overrides[state.date];
out+='<section class="card"><div class="card-head"><div><h2>'+esc(dateLabel(state.date,true))+'</h2><small>'+ (exception?"Disponibilidade excepcional":"Planejamento do dia")+'</small></div>'+btn("Editar disponibilidade","editThisAvailability","small")+'</div><div class="row-between"><div><div class="overline">TEMPO DISPONÍVEL</div><h2 style="margin:6px 0">'+esc(availabilityText(a))+'</h2></div>'+tag(a?a.mode==="rest"?"Descanso":"Configurado":"Não definido",a?"good":"warn")+'</div></section>';
out+='<section class="card"><div class="card-head"><h2>Compromissos do dia</h2>'+tag("Etapa 2")+'</div><p class="note">O calendário de atividades, a cópia de semanas e as repetições serão ativados na etapa de Planejamento e Organização.</p></section>';
return out;}
function renderOrganize(){
const ready=availabilityReady();
const blocks=[["◫","Blocos e pastas","Organize compromissos por áreas, com cores e prioridades.","Etapa 2"],["◇","Tarefas e rotinas","Criação, edição, exclusão, recorrência e horários.","Etapa 2"],["◉","Ciclos de estudo","Sequência de matérias, sessões, reforços e modalidades.",ready?"Etapa 3":"Disponibilidade necessária"],["◎","Objetivos","Defina e gerencie seu objetivo principal e os secundários.","Disponível"]];
let out='<div class="hero-row"><div><div class="overline">SUAS ÁREAS</div><h1>Organize do seu jeito</h1><p class="kicker">As áreas serão criadas por você. Nada será cadastrado automaticamente.</p></div></div>';
out+='<div class="grid-2">';
blocks.forEach((b,i)=>{out+='<section class="card module"><div class="card-head"><h2>'+b[1]+'</h2><span class="module-icon">'+b[0]+'</span></div><p class="module-empty">'+b[2]+'</p><div class="module-foot">'+tag(b[3],i===3?"good":"")+'<button type="button" class="btn small" data-action="'+(i===3?"openProfile":"moduleHelp")+'"'+(i===3?"":' data-module="'+(i===2?"cycles":i===1?"tasks":"folders")+'"')+'>'+(i===3?"Gerenciar":"Ver detalhes")+'</button></div></section>';});
out+='</div>';return out;}
function renderProfile(){
if(window.OrbitaOrganize?.profileGoals)return window.OrbitaOrganize.profileGoals();
const primary=activeGoal(),active=state.goals.filter(g=>!g.archived),archived=state.goals.filter(g=>g.archived);
const hideCompleted=state.settings.hideCompletedGoals===true,visible=active.filter(g=>!hideCompleted||!g.completedAt);
let out='<section class="hero-row"><div><div class="overline">OBJETIVOS E EVOLUÇÃO</div><h1>Seu perfil</h1><p class="kicker">Resultados só aparecem depois que você tiver registros reais.</p></div>'+btn("+ Novo objetivo","addGoal","primary")+'</section>';
out+='<section class="card"><div class="card-head"><h2>Objetivo principal</h2>'+btn(primary?"Alterar":"Definir","addGoal","small ghost")+'</div>'+(primary?'<div class="hero-goal profile-primary-goal" style="padding:0;background:none;box-shadow:none"><div class="orbital-icon">◎</div><div class="hero-content"><h2>'+esc(primary.title)+'</h2><p class="kicker">'+esc(primary.description||"Sem descrição")+'</p></div></div>':'<p class="note">Nenhum objetivo principal definido.</p>')+'</section>';
out+='<section class="card"><div class="card-head"><h2>Meus objetivos</h2><div class="row">'+tag(active.length+" ativos")+'<button type="button" class="btn small ghost" data-action="toggleCompletedGoals" title="'+(hideCompleted?'Mostrar':'Ocultar')+' objetivos concluídos" aria-label="'+(hideCompleted?'Mostrar':'Ocultar')+' objetivos concluídos" aria-pressed="'+hideCompleted+'">'+'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'+(hideCompleted?'<path d="m3 3 18 18"/>':'')+'</svg>'+'</button></div></div><div class="simple-list">'+(visible.length?visible.map(goalEntry).join(""):'<p class="note">'+(active.length?'Nenhum objetivo pendente para exibir.':'Nenhum objetivo criado.')+'</p>')+'</div></section>';
if(archived.length)out+='<section class="card"><div class="card-head"><h2>Arquivados</h2>'+tag(archived.length)+'</div><div class="simple-list">'+archived.map(goalEntry).join("")+'</div></section>';
if(!window.OrbitaStage4)out+='<section class="card"><div class="card-head"><h2>Estatísticas</h2>'+tag("Aguardando dados")+'</div><p class="note">Análises disponíveis após os primeiros registros.</p></section>';return out;}
function goalEntry(g){return '<div class="list-entry goal-accent goal-list-entry"><div class="list-main"><strong>'+esc(g.title)+'</strong><small>'+esc(g.area||"Objetivo pessoal")+(g.deadline?" · até "+esc(shortDate(g.deadline)):"")+(g.archived?" · arquivado":"")+(g.completedAt?" · concluído":"")+(state.primaryGoalId===g.id?" · principal":"")+'</small></div><div class="row goal-actions">'+(!g.archived&&state.primaryGoalId!==g.id?'<button class="btn small ghost" data-action="makePrimary" data-id="'+attr(g.id)+'">Principal</button>':"")+'<button class="btn small ghost" data-action="editGoal" data-id="'+attr(g.id)+'">Editar</button><button class="btn small ghost" data-action="duplicateGoal" data-id="'+attr(g.id)+'">Copiar</button><button class="btn small ghost" data-action="'+(g.archived?"restoreGoal":"archiveGoal")+'" data-id="'+attr(g.id)+'">'+(g.archived?"Reativar":"Arquivar")+'</button><button class="btn small danger" data-action="deleteGoal" data-id="'+attr(g.id)+'" aria-label="Excluir objetivo">Excluir</button></div></div>';}
function renderAvailability(){
 const order=Array.from({length:7},(_,i)=>(Number(state.settings.weekStart||0)+i)%7);
 let out='<section class="hero-row"><div><h1>Minha disponibilidade</h1></div>'+btn("ⓘ","availabilityHelp","small ghost",'aria-label="Sobre a disponibilidade"')+'</section>';
 out+='<section class="card availability-week"><div class="card-head"><h2>Tempo livre semanal</h2>'+btn("Editar dias","editAvailBatch","small ghost")+'</div><div class="availability-grid">';
 const week=firstDayOfWeek(today());
 for(const i of order){const date=addDays(week,(i-Number(state.settings.weekStart||0)+7)%7),a=window.OrbitaCore?.resolveAvailability(date)||resolveAvailability(date);out+='<button type="button" class="availability-day" data-action="editAvailDay" data-day="'+i+'" aria-label="Editar '+esc(DAYS[i])+'"><small>'+esc(SHORT[i])+'</small><strong>'+esc(a?.mode==="rest"?"Descanso":a?hoursLabel(availabilityMinutes(a)/60):"—")+'</strong>'+(a?.mode==="slots"?'<small>'+a.slots.map(s=>esc(s.start)+"–"+esc(s.end)).join(" · ")+'</small>':"")+'</button>';}
 out+='</div><p class="note">Semana atual · Editar dias ajusta a rotina habitual.</p></section>';
 const periods=availabilityPeriods();
 out+='<section class="card availability-exceptions"><div class="card-head"><h2>Períodos</h2>'+btn("+ Período","newAvailPeriod","small ghost")+'</div>'+(periods.length?'<div class="simple-list availability-list">'+periods.map(p=>'<div class="list-entry"><div class="list-main"><strong>'+esc(p.title)+'</strong><small>'+esc(dateLabel(p.from))+' – '+esc(dateLabel(p.to))+' · '+p.days.map(d=>esc(SHORT[d])).join(", ")+' · '+esc(availabilityText(p.entry))+'</small></div><div class="row">'+btn("Editar","editAvailPeriod","small ghost",'data-id="'+attr(p.id)+'"')+btn("Excluir","removeAvailPeriod","small ghost",'data-id="'+attr(p.id)+'"')+'</div></div>').join("")+'</div>':'<p class="note">Sem alterações temporárias.</p>')+'</section>';
 const overrides=Object.entries(state.availability.overrides).sort((a,b)=>a[0].localeCompare(b[0]));
 out+='<section class="card availability-exceptions"><div class="card-head"><h2>Exceções</h2>'+btn("+ Data","newException","small ghost")+'</div>'+(overrides.length?'<div class="simple-list availability-list">'+overrides.map(([d,a])=>'<div class="list-entry"><div class="list-main"><strong>'+esc(dateLabel(d,true))+'</strong><small>'+esc(availabilityText(a))+'</small></div><div class="row"><button class="btn small ghost" data-action="editException" data-date="'+d+'">Editar</button><button class="btn small danger" data-action="removeException" data-date="'+d+'">Excluir</button></div></div>').join("")+'</div>':'<p class="note">Nenhuma exceção.</p>')+'</section>';
 return out;
}
function prefSwitch(id,label,checked){return '<label class="s7-switch pref-switch" for="'+attr(id)+'"><input id="'+attr(id)+'" type="checkbox" aria-label="'+attr(label)+'" '+(checked?"checked":"")+'><span class="s7-switch-track" aria-hidden="true"></span></label>';}
function prefRow(label,control){return '<div class="setting-row pref-row"><strong>'+esc(label)+'</strong><div class="pref-control">'+control+'</div></div>';}
function prefSelect(id,options,current,label){return '<select class="pref-select" id="'+attr(id)+'" aria-label="'+attr(label)+'">'+options.map(([v,t])=>'<option value="'+attr(v)+'" '+(String(v)===String(current)?"selected":"")+'>'+esc(t)+'</option>').join("")+'</select>';}
function prefOpen(label,action){return '<button type="button" class="pref-link" data-action="'+attr(action)+'"><span>'+esc(label)+'</span><span aria-hidden="true">›</span></button>';}
const prefGuideSections=[["Sobre o Órbita","Organize sua rotina para aprender e evoluir, sem transformar o planejamento em mais uma obrigação.",[["Constância","Comece com uma carga realista. Aumente o ritmo aos poucos, quando a rotina estiver sustentável. Um dia excepcional não define sua trajetória."],["Primeiros passos","Configure seu tempo livre, defina objetivos, organize ciclos e planeje algumas sessões. Ajuste o plano conforme a experiência."]]],["Início","Execute o que planejou e registre o que realmente aconteceu.",[["Focos do dia","Reserve para atividades importantes de uma data específica. Não transforme toda tarefa em compromisso inegociável."],["Tarefas secundárias","Organize pendências flexíveis por prioridade. Use os focos apenas quando houver necessidade de uma data definida."],["Rotinas e hábitos","Cadastre hábitos realistas e frequentes; pratique-os de forma regular antes de acrescentar outros."],["Estudos de hoje","Escolha uma sessão, defina o que pretende aprender e registre seu tempo efetivo. Quantidade não substitui compreensão."],["Lembretes","Guarde ideias e observações. Converta em atividade quando surgir um compromisso concreto."],["Descanso e imprevistos","Adapte o dia quando necessário. Descanso não impede estudo voluntário; não tente compensar o cansaço com uma carga excessiva."]]],["Planejamento","Distribua atividades e sessões antes de executá-las.",[["Agenda","Visualize a semana e reserve espaço para compromissos e imprevistos."],["Estudos","Distribua teoria, exercícios e revisões. Retome assuntos em dias diferentes, evitando concentrar todo o esforço na véspera."],["Diário","Registre reflexões e acontecimentos úteis para compreender sua trajetória."]]],["Organizar","Estruture os elementos da rotina para que o planejamento seja fácil.",[["Ciclos e pastas","Agrupe matérias de acordo com seus objetivos. Um ciclo permite alternar conteúdos sem depender de horários rígidos."],["Matérias e assuntos","Separe conteúdos em unidades que possam ser estudadas e revisadas."],["Modalidades","Diferencie teoria, exercícios, revisão e outras formas de aprendizagem; escolha a modalidade que faz sentido para a sessão."],["Atividades","Revise compromissos e hábitos; arquive o que deixou de fazer parte da rotina."]]],["Perfil e evolução","Observe a trajetória, não apenas o resultado de um dia.",[["Objetivos","Defina o que deseja alcançar e acompanhe etapas concretas."],["Orientador","Use as orientações para refletir sobre sua rotina e testar melhorias sustentáveis."],["Estatísticas","Compare períodos, considere os acontecimentos e acompanhe a qualidade e a constância dos estudos."],["Cronômetro","Consulte registros reais de estudo e pausas para ajustar sua organização."]]],["Disponibilidade","Informe o tempo realmente livre, não o número de horas que pretende estudar.",[["Tempo livre","Considere compromissos, deslocamentos e necessidades pessoais. Informe as horas ou faixas de horário disponíveis."],["Horários ocupados","Registre compromissos para visualizar melhor sua rotina."],["Descansos e exceções","Reserve descanso e ajuste datas excepcionais sem reconstruir a rotina semanal."]]],["Aprender a estudar","Estudar bem é compreender, recuperar e aplicar o conhecimento.",[["Estudo ativo e passivo","Aulas e leituras introduzem conteúdos. Depois, tente lembrar sem consultar, resolver questões e explicar com suas palavras. Confira e corrija os erros."],["Recuperação ativa","Feche o material e escreva ou fale o que lembra. Use perguntas e exercícios com correção posterior."],["Repetição espaçada","Retome assuntos em diferentes dias. Planeje revisões no Órbita e ajuste o intervalo conforme a dificuldade."],["Prática intercalada","Após aprender os fundamentos, misture problemas relacionados para praticar a escolha do método adequado."],["Autoexplicação","Explique por que cada etapa de uma resolução funciona. Ao encontrar uma lacuna, volte à fonte."],["Sessões produtivas","Defina um objetivo pequeno, estude, aplique o conteúdo e reserve um momento para revisar erros. Registre o tempo real."],["Descanso e sono","Faça pausas quando precisar recuperar a atenção; preserve o sono. Pausas curtas podem reduzir a fadiga, mas não garantem maior desempenho em toda situação."],["Ferramentas","Use Anki ou AnkiDroid para perguntas curtas e revisão espaçada; utilize bancos de questões para aplicar o conhecimento. O Órbita organiza sua rotina, não substitui essas ferramentas."],["Professor Pier","A palestra Como Aumentar a Inteligência — Dicas Para Estudar Com Eficiência é uma inspiração para refletir sobre hábitos de estudo. Consulte também as pesquisas científicas da biblioteca."]]]];
const prefReferences=[["Métodos de aprendizagem",[["Improving Students’ Learning With Effective Learning Techniques","Dunlosky et al. · 2013 · Inglês · Revisão","Compara técnicas de estudo e destaca testes práticos e prática distribuída.","https://doi.org/10.1177/1529100612453266"],["Teaching the science of learning","Weinstein, Madan e Sumeracki · 2018 · Inglês · Artigo","Explica seis estratégias e exemplos para a educação.","https://doi.org/10.1186/s41235-017-0087-y"],["A Meta-Analysis of Ten Learning Techniques","2021 · Inglês · Meta-análise","Compara resultados de dez técnicas de aprendizagem.","https://doi.org/10.3389/feduc.2021.581216"],["The Shuffling of Mathematics Practice Problems Boosts Learning","Rohrer e Taylor · 2007 · Inglês · Experimento","Investiga a alternância entre tipos de problemas matemáticos.","https://digitalcommons.usf.edu/psy_facpub/1767/"],["Aquisição de L2 e identidade: uma reflexão teórica sobre a (re)construção da identidade cultural do falante-aprendiz","Luana Anastácia Santos de Lima · 2020 · Português · Anais do CONEDU","Discute a relação entre aquisição de uma segunda língua e identidade cultural.","https://www.editorarealize.com.br/artigo/visualizar/67987"],["Variação linguística e o trabalho do professor: breve reflexão acerca das vozes docentes sob a ótica do ISD e da sociolinguística","Luana Anastácia Santos de Lima · 2016 · Português · Anais do CONEDU","Analisa concepções docentes sobre variedades linguísticas no ensino público.","https://www.editorarealize.com.br/artigo/visualizar/22438"]]],["Memória e revisão",[["Test-Enhanced Learning: Taking Memory Tests Improves Long-Term Retention","Roediger e Karpicke · 2006 · Inglês · Experimento","Investiga a vantagem de recuperar informações da memória.","https://pubmed.ncbi.nlm.nih.gov/16507066/"],["The science of effective learning with spacing and retrieval practice","Carpenter et al. · 2022 · Inglês · Revisão","Síntese sobre prática espaçada e recuperação.","https://www.nature.com/articles/s44159-022-00089-1"],["A autorregulação, avaliação e promoção da aprendizagem por meio da prática de recuperação da memória","2018 · Brasil · Português · Artigo","Discute como a recuperação da memória pode apoiar a autonomia do estudante.","https://www.scielo.br/j/pee/a/jQZfmHL5v3PqLpw8kNG8FtM/?lang=pt"]]],["Hábitos e organização",[["How are habits formed: Modelling habit formation in the real world","Lally et al. · 2010 · Inglês · Pesquisa","Investiga a formação gradual de hábitos em contextos cotidianos.","https://doi.org/10.1002/ejsp.674"],["The nature of procrastination","Steel · 2007 · Inglês · Meta-análise","Analisa fatores associados à procrastinação e autorregulação.","https://pubmed.ncbi.nlm.nih.gov/17201571/"],["Does time management work? A meta-analysis","Aeon et al. · 2021 · Inglês · Meta-análise","Examina relações entre gestão do tempo, desempenho e bem-estar.","https://pubmed.ncbi.nlm.nih.gov/33428644/"],["Metodo di studio: organizzarsi e affrontare gli esami","Università di Bologna · Italiano · Guia universitário","Orientações sobre organização do estudo e preparação para exames.","https://www.unibo.it/it/ateneo/organizzazione-e-sedi/servizi-di-ateneo/servizi-di-orientamento/metodo-di-studio-organizzarsi-e-affrontare-gli-esami"]]],["Descanso e recuperação",[["Give me a break! A systematic review and meta-analysis on the efficacy of micro-breaks","Albulescu et al. · 2022 · Inglês · Meta-análise","Pausas breves podem reduzir fadiga; não houve ganho geral significativo de desempenho.","https://doi.org/10.1371/journal.pone.0272460"],["About sleep's role in memory","Rasch e Born · 2013 · Inglês · Revisão","Analisa o papel do sono na consolidação da memória.","https://pubmed.ncbi.nlm.nih.gov/23589831/"]]],["Autorregulação e autonomia",[["Estratégias de autorregulação da aprendizagem e formação de professores","2022 · Brasil · Português · Revisão sistemática","Reúne estudos sobre estratégias e desenvolvimento da autonomia.","https://www.scielo.br/j/pp/a/jpmfkDMrH3shnFhYY8LR9Lz/?lang=pt"],["Estrategias de autorregulación del aprendizaje: una revisión sistemática","2024 · Espanhol · Revisão sistemática","Analisa estratégias de autorregulação em diferentes níveis educacionais.","https://www.scielo.cl/scielo.php?pid=S0718-07052024000100377&script=sci_arttext"],["Strategie di autoregolazione ed emozioni legate allo studio","Mega, Meneghetti e De Beni · 2008 · Italiano · Pesquisa universitária","Relaciona estratégias, emoções e habilidades de estudo.","https://research.unipd.it/handle/11577/2463075"]]],["Ferramentas e palestras",[["Anki","Inglês · Ferramenta","Flashcards com revisão espaçada.","https://apps.ankiweb.net/"],["AnkiDroid","Português · Ferramenta Android","Cliente Android para cartões de revisão.","https://play.google.com/store/apps/details?hl=pt-BR&id=com.ichi2.anki"],["Como Aumentar a Inteligência – Dicas Para Estudar Com Eficiência","Pierluigi Piazzi · Português · Palestra","Material de inspiração educacional, distinto de evidência experimental.","https://www.youtube.com/watch?v=opMgrJyHP9k"],["El cerebro y sus conexiones: aprender a aprender","Héctor Ruiz Martín · Espanhol · Divulgação","Apresentação sobre aprendizagem e técnicas de estudo.","https://aprendemosjuntos.bbva.com/especial/el-cerebro-y-sus-conexiones-aprender-a-aprender-hector-ruiz/"],["O uso da tecnologia a favor do engajamento nas aulas remotas de LI","Humberto dos Santos Melo, Leônidas José da Silva Junior, Liniker Leoni S. Marinho e Luana Anastácia Santos de Lima · 2022 · Português · Anais de evento","Pesquisa qualitativa sobre tecnologias e engajamento no ensino remoto de língua inglesa.","https://www.editorarealize.com.br/artigo/visualizar/85229"]]]];
function prefDetails(title,body,extra=""){return '<details class="pref-details '+extra+'"><summary><span class="pref-summary-label">'+esc(title)+'</span><svg class="pref-chevron" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m7 4 6 6-6 6"/></svg></summary><div class="pref-detail-body">'+body+'</div></details>';}
function prefGuideContent(){return prefGuideSections.map(([title,intro,items])=>prefDetails(title,'<p>'+esc(intro)+'</p>'+items.map(([name,body])=>prefDetails(name,'<p>'+esc(body)+'</p>',"pref-subtopic")).join(""),"pref-topic")).join("");}
function prefReferencesContent(){return '<p class="note">Pesquisas, guias e ferramentas. As referências orientam a aprendizagem, não descrevem os cálculos do aplicativo.</p>'+prefReferences.map(([title,items])=>prefDetails(title,items.map(([name,meta,desc,url])=>'<article class="pref-reference"><strong>'+esc(name)+'</strong><small>'+esc(meta)+'</small><p>'+esc(desc)+'</p><a class="btn small ghost" href="'+attr(url)+'" target="_blank" rel="noopener noreferrer">Consultar fonte ↗</a></article>').join(""),"pref-topic")).join("");}
const shortcutRoutes={"1":"inicio","2":"planejamento","3":"organizar","4":"perfil","5":"disponibilidade","6":"configuracoes","i":"inicio"};
const shortcutGroups=[["Navegação",[["1 ou I","Início"],["2","Planejamento"],["3","Organizar"],["4","Perfil e evolução"],["5","Disponibilidade"],["6","Preferências"],["H","Hoje (Início e Planejamento)"],["G","Escolher data (Início e Agenda)"],["← / →","Dias ou abas, inclusive Preferências"],["↑ / ↓","Navegação e rolagem nas áreas de planejamento, organização e perfil"]]],["Cronômetro",[["Enter","Iniciar sessão pendente no Início; escolher quando houver várias"],["Espaço","Pausar ou retomar no Início"],["P","Acrescentar 5 minutos à pausa"],["Shift + Espaço","Pausa temporizada no Início"],["F","Opções de finalização"],["M","Silenciar ou reativar alarme"],["T","Localizar cronômetro ativo"]]],["Criação rápida",[["Shift + F","Novo foco"],["Shift + T","Nova tarefa secundária"],["Shift + R","Nova rotina"],["Shift + L","Novo lembrete"],["Shift + E","Adicionar estudo"],["Shift + D","Diário"]]],["Comandos gerais",[["L","Abrir ou fechar lembretes no Início"],["Esc","Fechar menus"],["Ctrl + Z","Desfazer exclusão recente, quando disponível"],["/","Buscar na Agenda"]]]];
function shortcutsMarkup(){return shortcutGroups.map(([title,items])=>prefDetails(title,items.map(([key,label])=>'<div class="setting-row pref-key-row"><strong>'+esc(label)+'</strong><kbd>'+esc(key)+'</kbd></div>').join(""),"pref-topic")).join("");}
function renderSettings(){
 const header='<div class="hero-row"><div><h1>Preferências</h1></div></div>';
 if(!window.OrbitaStage4?.section||preferenceSection==="appearance")return header+'<section class="card pref-card"><div class="card-head"><h2>Aparência</h2></div>'+
 prefRow("Tema",prefSelect("setting-theme",[["dark","Escuro"],["light","Claro"],["system","Sistema"]],state.settings.theme||"dark","Tema"))+
 prefRow("Efeitos de movimento",prefSwitch("setting-motion","Efeitos de movimento",state.settings.motion!==false))+
 prefDetails("Notificações",prefRow("Novidades dos Bastidores",prefSwitch("setting-backstage-notices","Novidades dos Bastidores",state.settings.backstageNotices!==false)),"pref-topic")+
 prefRow("Destacar tempo corrigido",prefSwitch("setting-corrected-time","Destacar tempo corrigido",state.settings.showCorrectedTime!==false))+
 (document.body?.dataset?.orbMobile==="true"?"":prefRow("Controles de visibilidade",prefSelect("setting-visibility-controls",[["hover","Ao passar o mouse"],["always","Sempre visíveis"]],state.settings.visibilityControls||"hover","Controles de visibilidade")))+
 prefRow("Início da semana",prefSelect("setting-weekstart",[[0,"Domingo"],[1,"Segunda"]],state.settings.weekStart||0,"Início da semana"))+
 '</section>'+(document.body?.dataset?.orbMobile==="true"?"":'<section class="card pref-card"><div class="card-head"><h2>Utilização</h2></div>'+prefDetails("Atalhos de teclado",shortcutsMarkup(),"pref-root")+'</section>');
 if(preferenceSection==="about")return header+'<section class="card pref-card pref-about"><img src="./assets/orbita.svg" alt="" width="54" height="54"><h2>Órbita</h2><span class="status">v'+esc(window.ORBITA_VERSION||"5.98")+'</span><p>O Órbita foi idealizado por Allan Ghabriell, estudante que buscava organizar estudos, tarefas e compromissos de forma prática, rápida e intuitiva. Nasceu para simplificar a rotina e dar mais espaço ao que realmente importa: a evolução.</p></section><section class="card pref-card">'+prefDetails("Guia de utilização",prefGuideContent(),"pref-root")+prefDetails("Referências",prefReferencesContent(),"pref-root")+prefDetails("História do projeto",'<p>Idealizado por Allan Ghabriell a partir da necessidade de organizar estudos e compromissos com rapidez e clareza. O projeto busca favorecer a constância e a evolução, sem tornar a organização um fim em si mesma.</p>',"pref-root")+prefDetails("Histórico de versões",'<p>Versão atual: '+esc(window.ORBITA_VERSION||"")+'</p><a class="btn small ghost" href="https://github.com/AllanGhabriell/orbita/commits/main/" target="_blank" rel="noopener noreferrer">Consultar histórico ↗</a>',"pref-root")+prefDetails("Enviar feedback",feedbackForm(true),"pref-root")+prefOpen("Verificar atualizações","prefUpdate")+'</section>';
 return header;
}
function feedbackForm(inline=false){return '<form id="orb-feedback" class="section-stack"><div class="field"><label for="feedback-category">Categoria</label>'+prefSelect("feedback-category",[["suggestion","Ideia de atualização"],["improvement","Sugestão de melhoria"],["bug","Relatar bug"],["positive","Elogio"],["other","Outro"]],"suggestion","Categoria")+'</div><div class="field"><label for="feedback-subject">Título</label><input id="feedback-subject" name="subject" required maxlength="120"></div><div class="field"><label for="feedback-message">Mensagem</label><textarea id="feedback-message" name="message" required maxlength="2000" rows="5"></textarea></div><p class="note">Por enquanto, o envio é concluído no seu aplicativo de e-mail.</p><div class="modal-footer">'+(inline?"":'<button type="button" class="btn ghost" data-action="closeModal">Cancelar</button>')+'<button class="btn primary" type="submit">Abrir e-mail</button></div></form>';}
function feedbackModal(){openModal("Enviar feedback",feedbackForm());}
document.addEventListener("submit",e=>{if(e.target?.getAttribute?.("id")!=="orb-feedback")return;e.preventDefault();const title=$("feedback-subject").value.trim(),message=$("feedback-message").value.trim(),category=$("feedback-category");if(!title||!message)return notify("Preencha título e mensagem.");const subject="[Órbita] "+category.options[category.selectedIndex].text+" — "+title;const body=message+"\n\nVersão: "+(window.ORBITA_VERSION||"");window.location.href="mailto:allanghabriell8@gmail.com?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body);});
function openModal(title,body,footer){window.OrbitaStage7?.inspect?.configurationModal?.(/data-s7-editor|id="s7-(?:edit-start|edit-totals|edit-pause|move-record)"/.test(body)||["Gerenciar cronometragem","Gerenciar pausas"].includes(title));cancelVertical();modalEdited=false;stopDatePress();stopKeyDatePress();modalReturnFocus=document.activeElement;const host=$("modal-host");host.innerHTML='<div class="modal-layer"><div role="dialog" aria-modal="true" aria-labelledby="modal-title" class="modal-card"><div class="modal-head"><h2 id="modal-title">'+esc(title)+'</h2><button class="icon-button" type="button" data-action="closeModal" aria-label="Fechar">×</button></div><div class="modal-body">'+body+'</div>'+(footer?'<div class="modal-footer">'+footer+'</div>':"")+'</div></div>';const layer=host.querySelector(".modal-layer"),reminder=!!host.querySelector("#s8-note-form");let backdropPress=false;
 // A seleção de texto pode começar no campo e terminar fora do cartão. O click resultante tem o fundo como alvo.
 if(reminder){layer.addEventListener("pointerdown",e=>{backdropPress=e.target===layer&&e.isPrimary&&e.button===0;});layer.addEventListener("pointercancel",()=>{backdropPress=false;});}
 layer.addEventListener("click",e=>{const intentional=backdropPress;backdropPress=false;if(e.target!==layer)return;if(reminder){if(intentional)dismissTopLayer();}else closeModal();});const first=host.querySelector("input,select,textarea,button");if(first)first.focus();}
function closeModal(){if(window.OrbitaAgenda?.diaryDraftActive?.()&&!window.OrbitaAgenda.diaryCanLeave())return;modalEdited=false;const diaryOpen=!!document.querySelector?.(".diary-modal-content,.diary-book,#agenda-diary-editor");window.OrbitaStage7?.inspect?.stopDiaryEffect?.();$("modal-host").innerHTML="";window.OrbitaStage7?.inspect?.configurationModal?.(false);if(diaryOpen)window.OrbitaStage7?.inspect?.playEffect?.("bookClose");if(modalReturnFocus&&modalReturnFocus.isConnected)modalReturnFocus.focus();}
function goalModal(id){const g=state.goals.find(x=>x.id===id)||{};const body='<form id="goal-form" class="section-stack"><input type="hidden" name="id" value="'+attr(g.id||"")+'"><div class="field"><label for="goal-title">Objetivo</label><input required maxlength="130" id="goal-title" name="title" placeholder="Qual é seu objetivo?" value="'+attr(g.title||"")+'"></div><div class="field"><label for="goal-area">Área (opcional)</label><input id="goal-area" name="area" maxlength="60" placeholder="Estudos, pessoal, profissional..." value="'+attr(g.area||"")+'"></div><div class="field"><label for="goal-description">Descrição (opcional)</label><textarea maxlength="900" id="goal-description" name="description" placeholder="O que você pretende alcançar?">'+esc(g.description||"")+'</textarea></div><div class="field"><label for="goal-deadline">Prazo (opcional)</label><input id="goal-deadline" type="date" name="deadline" value="'+attr(g.deadline||"")+'"></div><label class="checkline"><input type="checkbox" name="primary" '+(state.primaryGoalId===g.id?"checked":"")+'> Destacar como objetivo principal</label><label class="checkline"><input type="checkbox" name="completed" '+(g.completedAt?'checked':'')+'> Objetivo concluído</label><div class="modal-footer"><button type="button" data-action="closeModal" class="btn ghost">Cancelar</button><button class="btn primary" type="submit">Salvar objetivo</button></div></form>';
openModal(g.id?"Editar objetivo":"Novo objetivo",body,"");}
function dateModal(){openModal("Escolher data",'<form id="date-form" class="section-stack"><div class="field"><label for="jump-date">Data</label><input id="jump-date" type="date" name="date" min="'+state.firstAccess+'" value="'+state.date+'" required></div><p class="note">Você pode consultar datas desde o seu primeiro acesso.</p><div class="modal-footer"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn primary" type="submit">Ir para a data</button></div></form>',"");}
function chooseMode(mode){const hours=$("hours-area"),slots=$("slots-area");for(const [el,hide] of [[hours,mode!=="hours"&&mode!=="broad"],[slots,mode!=="slots"]])if(el){el.hidden=hide;for(const input of el.querySelectorAll?.("input")||[])input.disabled=hide;}}
function slotRow(start,end){return '<div class="slot-row"><div class="field"><label>Início</label><input type="time" name="slotStart" value="'+attr(start||"08:00")+'" required></div><div class="field"><label>Fim</label><input type="time" name="slotEnd" value="'+attr(end||"12:00")+'" required></div><button class="btn small danger" type="button" data-action="removeSlot" aria-label="Remover intervalo">×</button></div>';}
function availabilityModal(day,date,period=null){
if(date&&(state.evolution?.closed?.[date]||state.planner?.closedDays?.includes(date)))return notify("A disponibilidade desse dia já finalizado não pode ser alterada.");
const exception=!!date,batch=day===-1;const a=period?period.entry:exception?state.availability.overrides[date]:state.availability.weekly[day];const mode=a?a.mode:"hours";let body='<form id="availability-form" class="section-stack availability-form"><input type="hidden" name="day" value="'+(exception?"":day)+'"><input type="hidden" name="exception" value="'+(exception?"yes":"no")+'">';
if(period)body+='<input type="hidden" name="period" value="yes"><input type="hidden" name="periodId" value="'+attr(period.id||"")+'"><div class="field"><label>Nome</label><input name="periodTitle" maxlength="90" required value="'+attr(period.title||"")+'" placeholder="Ex.: Férias"></div><div class="form-grid"><div class="field"><label>De</label><input type="date" name="periodFrom" value="'+attr(period.from||today())+'" required></div><div class="field"><label>Até</label><input type="date" name="periodTo" value="'+attr(period.to||today())+'" required></div></div>';
if(exception)body+='<div class="field"><label>Data da exceção</label><input type="date" name="exceptionDate" min="'+state.firstAccess+'" value="'+attr(date)+'" required></div>';
body+='<div class="field"><span class="label">Como é sua disponibilidade?</span><div class="mode-grid">';
[["hours","Horas livres"],["slots","Faixas de horário"],["broad","Dia amplamente livre"],["rest","Descanso"]].forEach(([key,label])=>{body+='<label class="mode-card"><input type="radio" name="mode" value="'+key+'" '+(mode===key?"checked":"")+'>'+label+'</label>';});
body+='</div></div><div id="hours-area" class="field" '+(mode==="slots"||mode==="rest"?"hidden":"")+'><label>Horas livres</label><input type="number" name="hours" min="0.25" max="23.75" step="0.25" value="'+attr(a&&a.hours?a.hours:"")+'" placeholder="Ex.: 8"></div>';
body+='<div id="slots-area" class="section-stack" '+(mode!=="slots"?"hidden":"")+'><div class="row-between"><span class="label">Intervalos livres</span><button type="button" class="btn small" data-action="addSlot">+ Intervalo</button></div><div id="slot-list" class="section-stack">'+((a&&a.slots&&a.slots.length?a.slots:[{start:"08:00",end:"12:00"}]).map(s=>slotRow(s.start,s.end)).join(""))+'</div></div>';
if(!exception){
 body+='<div class="field"><span class="label">'+(batch?"Dias da semana":"Aplicar também")+'</span><div class="availability-day-presets">'+btn("Seg–sex","availBusiness","small ghost")+btn("Todos","availAll","small ghost")+btn("Limpar","availNone","small ghost")+'</div><div class="availability-day-picker">';
 DAYS.forEach((d,i)=>{if(i!==day)body+='<label class="availability-choice"><input type="checkbox" name="copyDay" value="'+i+'" '+(period?.days?.includes(i)?"checked":"")+'><span>'+esc(SHORT[i])+'</span></label>';});
 body+='</div></div>';
}
body+='<div class="modal-footer"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button>'+(!exception&&a?'<button type="button" class="btn danger" data-action="clearAvailDay" data-day="'+day+'">Limpar dia</button>':"")+'<button type="submit" class="btn primary">Salvar disponibilidade</button></div></form>';
openModal(period?"Disponibilidade temporária":exception?"Exceção por data":batch?"Editar dias":DAYS[day],body,"");chooseMode(mode);
}
function exceptionDateModal(){openModal("Adicionar exceção",'<form id="exception-date-form" class="section-stack"><div class="field"><label>Escolha uma data</label><input type="date" name="date" min="'+state.firstAccess+'" value="'+(state.date>=state.firstAccess?state.date:today())+'" required></div><p class="note">A exceção terá prioridade sobre a disponibilidade habitual daquele dia.</p><div class="modal-footer"><button class="btn ghost" type="button" data-action="closeModal">Cancelar</button><button class="btn primary" type="submit">Continuar</button></div></form>',"");}
function moduleModal(kind){const dictionary={target:["Focos do dia","Compromissos obrigatórios, remanejamentos e histórico serão implementados na etapa 2."],tasks:["Tarefas secundárias","Prioridades, tarefas flexíveis, conclusão e repetição serão implementadas na etapa 2."],habits:["Rotinas e hábitos","Horário-alvo, frequência e pontualidade serão implementados na etapa 2."],folders:["Blocos e pastas","Agrupamentos com cores, cópias e organização serão implementados na etapa 2."],cycles:["Ciclos de estudo","Sessões, matérias, reforços e estudos complementares serão implementados na etapa 3. A disponibilidade será necessária."]};
const [title,message]=dictionary[kind]||["Próxima etapa","Esta função será disponibilizada em uma etapa futura."];
openModal(title,'<p class="note">'+esc(message)+'</p><p class="note">O escopo completo está registrado nos documentos do repositório. Esta função não será marcada como concluída antes de funcionar.</p>',btn("Fechar","closeModal","primary"));}
function confirmModal(title,message,onConfirm,deletion=false){const id="confirm-action";openModal(title,'<p class="note">'+esc(message)+'</p><div class="modal-footer"><button type="button" class="btn ghost" data-action="closeModal">Cancelar</button><button type="button" class="btn danger" id="'+id+'" '+(deletion?'data-orb-delete="true"':"")+ '>Confirmar</button></div>',"");$(id).addEventListener("click",()=>{onConfirm();closeModal();save();render();});}
function handleAction(action,button){const id=button.dataset.id,date=button.dataset.date;
switch(action){
case "closeBackdrop":case "closeModal":closeModal();break;
case "undoToast":runToastUndo();break;
case "prefUpdate":if(navigator.onLine===false)return notify("Conecte-se para verificar atualizações.");window.location.reload();break;
case "prevDay":updateDate(addDays(state.date,-1));break;
case "nextDay":updateDate(addDays(state.date,1));break;
case "goToday":updateDate(today());break;
case "prevWeek":updateDate(addDays(state.date,-7));break;
case "nextWeek":updateDate(addDays(state.date,7));break;
case "selectDay":updateDate(date);break;
case "jumpDate":dateModal();break;
case "openAvailability":go("disponibilidade");break;
case "openProfile":go("perfil");break;
case "addGoal":goalModal();break;
case "toggleCompletedGoals":state.settings.hideCompletedGoals=!state.settings.hideCompletedGoals;save();render();break;
case "editGoal":goalModal(id);break;
case "duplicateGoal":{const original=state.goals.find(x=>x.id===id);if(original){const copy={...original,id:uid(),title:original.title+" (cópia)",archived:false,completedAt:null,createdAt:new Date().toISOString()};state.goals.push(copy);save();render();notify("Objetivo copiado.");}break;}
case "makePrimary":state.primaryGoalId=id;save();render();notify("Objetivo principal atualizado.");break;
case "archiveGoal":{const g=state.goals.find(x=>x.id===id);if(g){g.archived=true;if(state.primaryGoalId===id)state.primaryGoalId=null;save();render();notify("Objetivo arquivado.");}break;}
case "restoreGoal":{const g=state.goals.find(x=>x.id===id);if(g){g.archived=false;save();render();notify("Objetivo reativado.");}break;}
case "deleteGoal":confirmModal("Excluir objetivo","O objetivo será removido deste dispositivo. Esta ação não pode ser desfeita.",()=>{state.goals=state.goals.filter(g=>g.id!==id);if(state.primaryGoalId===id)state.primaryGoalId=null;notify("Objetivo excluído.");},true);break;
case "editAvailDay":availabilityModal(Number(button.dataset.day),null);break;
case "editAvailBatch":availabilityModal(-1,null);break;
case "newAvailPeriod":availabilityModal(-1,null,{});break;
case "editAvailPeriod":{const p=availabilityPeriods().find(x=>x.id===id);if(p)availabilityModal(-1,null,p);break;}
case "removeAvailPeriod":confirmModal("Encerrar período","A rotina habitual volta a valer a partir de hoje. Os dias anteriores serão preservados.",()=>{removeAvailabilityPeriod(id);notify("Período removido.");});break;
case "availabilityHelp":openModal("Tempo livre",'<p class="note">Informe o tempo livre da sua rotina. Não é uma meta nem uma obrigação de estudo. Em dias de descanso, você também pode estudar.</p>',btn("Fechar","closeModal","ghost"));break;
case "availBusiness":case "availAll":case "availNone":{const days=action==="availBusiness"?[1,2,3,4,5]:action==="availAll"?[0,1,2,3,4,5,6]:[];for(const input of document.querySelectorAll('#availability-form input[name="copyDay"]'))input.checked=days.includes(Number(input.value));break;}
case "clearAvailDay":{const d=Number(button.dataset.day);confirmModal("Limpar disponibilidade","O dia voltará ao estado não configurado. Esta ação não remove outras datas.",()=>{state.availability.weekly[d]=null;notify("Disponibilidade limpa.");});break;}
case "editThisAvailability":availabilityModal(null,state.date);break;
case "newException":exceptionDateModal();break;
case "editException":availabilityModal(null,date);break;
case "removeException":confirmModal("Excluir exceção","Esta data voltará a usar a disponibilidade habitual da semana.",()=>{delete state.availability.overrides[date];notify("Exceção excluída.");},true);break;
case "addSlot":{const list=$("slot-list");if(list&&list.children.length<8)list.insertAdjacentHTML("beforeend",slotRow("13:00","17:00"));else notify("Máximo de 8 intervalos por dia.");break;}
case "removeSlot":{const row=button.closest(".slot-row");if(row&&row.parentElement.children.length>1)row.remove();else notify("Mantenha pelo menos um intervalo.");break;}
case "moduleHelp":moduleModal(button.dataset.module);break;
}}
document.addEventListener("click",(event)=>{if(handleCompactClick(event))return;if(suppressDateClick&&event.detail!==0){suppressDateClick=false;event.preventDefault?.();event.stopImmediatePropagation?.();return;}const section=event.target.closest("[data-section-route]");if(section){go(section.dataset.sectionRoute);window.OrbitaStage7?.inspect?.playEffect?.("navigation");return;}const pref=event.target.closest("[data-pref-section]");if(pref){openPreferences(pref.dataset.prefSection);window.OrbitaStage7?.inspect?.playEffect?.("navigation");return;}const nav=event.target.closest("[data-nav]");if(nav){window.OrbitaStage7?.inspect?.playEffect?.("navigation");if(nav.dataset.nav==="planejamento"&&window.OrbitaAgenda){window.OrbitaAgenda.currentWeek(false);go("planejamento");}else if(nav.dataset.nav==="organizar"&&window.OrbitaStage3?.inspect?.actions?.openStudies)window.OrbitaStage3.inspect.actions.openStudies();else if(nav.dataset.nav==="configuracoes")openPreferences("data");else go(nav.dataset.nav);return;}const act=event.target.closest("[data-action]");if(act)handleAction(act.dataset.action,act);});
document.addEventListener("submit",(event)=>{
const form=event.target;
const formId=form?.getAttribute?.("id")||form?.id;
// Evita acessar form.id diretamente: um campo name="id" pode sobrescrevê-lo.
if(!["goal-form","date-form","exception-date-form","availability-form"].includes(formId))return;
event.preventDefault();const data=new FormData(form);
if(formId==="goal-form"){
const title=String(data.get("title")||"").trim();if(!title)return notify("Informe o nome do objetivo.");
const id=String(data.get("id")||"")||uid();let g=state.goals.find(x=>x.id===id);
if(!g){g={id,archived:false,createdAt:new Date().toISOString()};state.goals.push(g);}
g.title=title;g.area=String(data.get("area")||"").trim();g.description=String(data.get("description")||"").trim();g.deadline=String(data.get("deadline")||"");g.completedAt=data.has("completed")?(g.completedAt||new Date().toISOString()):null;
if(data.has("primary")){g.archived=false;state.primaryGoalId=id;}else if(state.primaryGoalId===id)state.primaryGoalId=null;
save();closeModal();render();notify("Objetivo salvo.");return;
}
if(formId==="date-form"){const date=String(data.get("date")||"");closeModal();updateDate(date);return;}
if(formId==="exception-date-form"){const date=String(data.get("date")||"");if(date<state.firstAccess)return notify("Data anterior ao primeiro acesso.");closeModal();availabilityModal(null,date);return;}
if(formId==="availability-form"){
const mode=String(data.get("mode")||"hours");let entry={mode};
if(mode==="hours"||mode==="broad"){
const hours=Number(data.get("hours"));if(!Number.isFinite(hours)||hours<=0||hours>=24)return notify("Informe horas válidas, entre 0,25 e 23,75.");entry.hours=hours;
}else if(mode==="slots"){
const starts=data.getAll("slotStart"),ends=data.getAll("slotEnd"),slots=[];
if(!starts.length)return notify("Adicione um intervalo.");
for(let i=0;i<starts.length;i++){const start=String(starts[i]),end=String(ends[i]);if(!start||!end||toMinutes(end)<=toMinutes(start))return notify("O fim de cada intervalo deve ser posterior ao início.");slots.push({start,end});}
slots.sort((a,b)=>a.start.localeCompare(b.start));for(let i=1;i<slots.length;i++)if(toMinutes(slots[i].start)<toMinutes(slots[i-1].end))return notify("Os intervalos não podem se sobrepor.");
entry.slots=slots;
}
if(data.get("period")==="yes"){
const selected=[...new Set(data.getAll("copyDay").map(Number))].filter(i=>Number.isInteger(i)&&i>=0&&i<=6);
try{saveAvailabilityPeriod(String(data.get("periodId")||""),String(data.get("periodTitle")||"").trim(),String(data.get("periodFrom")||""),String(data.get("periodTo")||""),selected,entry);}catch(e){return notify(e.message);}
}else if(data.get("exception")==="yes"){
const date=String(data.get("exceptionDate")||"");if(!date||date<state.firstAccess)return notify("Selecione uma data válida.");if(state.evolution?.closed?.[date]||state.planner?.closedDays?.includes(date))return notify("Esse dia já foi finalizado.");
state.availability.overrides[date]=entry;
}else{
const day=Number(data.get("day"));if(day< -1||day>6||!Number.isInteger(day))return notify("Dia inválido.");
const selected=[...new Set([...(day===-1?[]:[day]),...data.getAll("copyDay").map(Number)])].filter(i=>Number.isInteger(i)&&i>=0&&i<=6);
if(!selected.length)return notify("Selecione os dias.");
for(const i of selected)state.availability.weekly[i]=structuredClone(entry);
}
save();closeModal();render();notify("Disponibilidade atualizada.");return;
}
});
document.addEventListener("change",(event)=>{
const t=event.target;
if(t.name==="mode"){chooseMode(t.value);return;}
if(t.id==="setting-theme"){state.settings.theme=t.value;save();render();return;}
if(t.id==="setting-corrected-time"){state.settings.showCorrectedTime=t.checked;save();render();return;}
 if(t.id==="setting-backstage-notices"){state.settings.backstageNotices=t.checked;save();render();const details=$("setting-backstage-notices")?.closest?.("details");if(details)details.open=true;return;}
 if(t.id==="setting-motion"){state.settings.motion=t.type==="checkbox"?t.checked:t.value==="yes";save();render();return;}
if(t.id==="setting-visibility-controls"){if(!["hover","always"].includes(t.value))return;state.settings.visibilityControls=t.value;save();render();return;}
if(t.id==="setting-weekstart"){state.settings.weekStart=Number(t.value);save();render();return;}
});
$("theme-switch").addEventListener("click",()=>{state.settings.theme=document.body.dataset.theme==="dark"?"light":"dark";save();render();});
// Only active overlays and controls that consume typing/navigation block shortcuts.
function shortcutBlocked(target,allowMural=false){
 if($("modal-host").innerHTML)return true;
 const overlays=document.querySelectorAll?.("#s8-image-viewer, #s8-context, #s2-status-menu, #agenda-context, #s3-plan-context, #org-context, .s7-flyout:not([hidden]), #s5-status-details:not([hidden]), [role='dialog']")||[];
 if(Array.from(overlays).some(el=>!el.hidden&&el.getClientRects?.().length>0))return true;
 return !!(target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], [role="textbox"], [role="dialog"]')||(!allowMural&&target?.closest?.("#s8-floating-root"))||window.getSelection?.()?.toString());
}
// Short vertical press changes navigation level; hold scrolls without changing it.
function cancelVertical(){const p=verticalPress;if(!p)return;verticalPress=null;clearTimeout(p.timer);if(p.frame!=null&&typeof cancelAnimationFrame==="function")cancelAnimationFrame(p.frame);}
function verticalAllowed(){return ["planejamento","organizar","perfil"].includes(activeArea())&&!document.hidden&&!shortcutBlocked(document.activeElement)&&!Array.from(document.querySelectorAll?.("#agenda-context, #s3-plan-context, #org-context")||[]).some(el=>!el.hidden&&el.getClientRects?.().length>0);}
function startVertical(key){
 if(verticalPress||!verticalAllowed())return;
 const p={key,route,area:activeArea(),held:false,timer:null,frame:null,last:null};verticalPress=p;
 p.timer=setTimeout(()=>{
  if(verticalPress!==p||route!==p.route||!verticalAllowed()){cancelVertical();return;}
  p.held=true;window.OrbitaAgenda?.hideNav?.();
  const tick=t=>{
   if(verticalPress!==p||route!==p.route||activeArea()!==p.area||!verticalAllowed()){cancelVertical();return;}
   const dt=p.last===null?16:Math.min(50,Math.max(0,t-p.last));p.last=t;
   const view=$("view");view.scrollTop+=(p.key==="ArrowDown"?1:-1)*dt*.85;
   p.frame=requestAnimationFrame(tick);
  };
  p.frame=requestAnimationFrame(tick);
 },280);
}
function releaseVertical(key){
 const p=verticalPress;if(!p||p.key!==key)return;
 const tap=!p.held&&p.route===route&&verticalAllowed();cancelVertical();
 if(tap)window.OrbitaAgenda?.navigateKey?.(key,route);
}
function stopKeyDatePress(key){
 const p=keyDatePress;if(!p||(key&&p.key!==key))return;
 keyDatePress=null;clearTimeout(p.timer);
}
function keyDateStep(p){
 if(keyDatePress!==p||route!=="inicio"||document.hidden||shortcutBlocked(document.activeElement)){stopKeyDatePress();return;}
 const next=addDays(state.date,p.direction);
 if(next<state.firstAccess){stopKeyDatePress();return;}
 updateDate(next);
 if(keyDatePress!==p)return;
 if(p.direction<0&&state.date<=state.firstAccess){stopKeyDatePress();return;}
 const elapsed=Date.now()-p.started;
 p.timer=setTimeout(()=>keyDateStep(p),elapsed<1000?250:elapsed<2000?150:elapsed<3000?100:elapsed<4000?67:elapsed<5000?45:elapsed<6000?33:25);
}
function dismissTopLayer(){
 if($("modal-host").innerHTML){
  if(window.OrbitaStage8?.draftBusy?.())return true;
  if(window.OrbitaAgenda?.diaryDraftActive?.()){closeModal();return true;}
  if((modalEdited||window.OrbitaStage8?.draftChanged?.())&&!window.confirm("Fechar sem salvar as alterações?"))return true;
  closeModal();return true;
 }
 if(window.OrbitaOrganize?.dismissOverlay?.())return true;
 if(window.OrbitaAgenda?.dismissOverlay?.())return true;
 if(window.OrbitaStage3?.dismissOverlay?.())return true;
 if(window.OrbitaStage8?.dismissContext?.())return true;
 if(window.OrbitaStage2?.dismissOverlay?.())return true;
 if(window.OrbitaStage7?.dismissOverlay?.())return true;
 if(window.OrbitaStage5?.dismissOverlay?.())return true;
 if(window.OrbitaStage8?.dismissPanel?.())return true;
 return false;
}
for(const type of ["input","change"])$("modal-host").addEventListener(type,e=>{if(e.target?.closest?.("form"))modalEdited=true;},true);
function fixedShortcut(e){
 if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||document.hidden||shortcutBlocked(e.target))return false;
 if(window.OrbitaBootReady&&window.OrbitaBootState!=="ready")return false;
 const key=String(e.key).toLowerCase(),timer=window.OrbitaStage7;
 if(e.repeat)return false;
 const interactive=e.target?.closest?.('button,a,summary,[role="button"],[role="checkbox"],[tabindex="0"]');
 const alarm=document.getElementById("s7-alarm-host");
 if(alarm?.hidden===false&&alarm.querySelector?.(".s7-alarm-card")&&!["m","t","p"].includes(key))return false;
 if(e.shiftKey){
  const create={f:"focus",t:"task",r:"habit"}[key];
  if(create&&window.OrbitaStage2?.openEntry){window.OrbitaStage2.openEntry(create);return true;}
  if(key==="l"&&window.OrbitaStage8?.inspect?.edit){if(route!=="inicio")go("inicio");window.OrbitaStage8.inspect.edit();return true;}
  if(key==="e"&&window.OrbitaStage3?.inspect?.actions?.planAdd){window.OrbitaStage3.inspect.actions.planAdd({dataset:{date:state.date}});return true;}
  if(key==="d"&&window.OrbitaAgenda?.openDiary){window.OrbitaAgenda.openDiary();return true;}
  if(key===" "&&route==="inicio"&&!interactive)return !!timer?.keyboard?.("timed");
  return false;
 }
 if(Object.hasOwn(shortcutRoutes,key)){
  const dest=shortcutRoutes[key];
  if(dest==="configuracoes")openPreferences("data");
  else if(dest==="organizar"&&window.OrbitaStage3?.inspect?.actions?.openStudies)window.OrbitaStage3.inspect.actions.openStudies();
  else if(route!==dest)go(dest);
  return true;
 }
 if(key==="g"&&route==="inicio"){dateModal();return true;}
 if(["p","f","m","t"].includes(key))return !!timer?.keyboard?.(key);
 if(route==="inicio"&&!interactive&&["enter"," "].includes(key))return !!timer?.keyboard?.(key==="enter"?"start":"toggle");
 return false;
}
document.addEventListener("keydown",(e)=>{
 if(handleCompactKey(e))return;
 if(fixedShortcut(e)){e.preventDefault();stopDatePress();stopKeyDatePress();cancelVertical();return;}
 if(!window.OrbitaUndo&&(e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&!e.repeat&&!e.isComposing&&!e.defaultPrevented&&String(e.key).toLowerCase()==="z"&&toastUndo&&!shortcutBlocked(e.target)){if(runToastUndo())e.preventDefault();return;}
 if(e.key==="Escape"){
  if(e.defaultPrevented||e.isComposing)return;
  stopDatePress();stopKeyDatePress();cancelVertical();
  if(e.repeat){e.preventDefault();e.stopImmediatePropagation?.();return;}
  if(dismissTopLayer()){e.preventDefault();e.stopImmediatePropagation?.();}
  return;
 }
 if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey){stopKeyDatePress();cancelVertical();return;}
 const key=String(e.key).toLowerCase(),arrow=["ArrowLeft","ArrowRight"].includes(e.key);
 if(route==="configuracoes"&&arrow&&!shortcutBlocked(e.target)&&(!window.OrbitaBootReady||window.OrbitaBootState==="ready")){
  e.preventDefault();if(!e.repeat)stepPreference(e.key);return;
 }
 if(["planejamento","organizar","perfil"].includes(activeArea())&&/^Arrow(Left|Right|Up|Down)$/.test(e.key)&&!shortcutBlocked(e.target)&&verticalAllowed()){if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();if(!e.repeat)startVertical(e.key);return;}if(!verticalPress&&window.OrbitaAgenda?.navigateKey?.(e.key,route)){e.preventDefault();return;}}
 if(route==="inicio"&&key==="l"&&!e.repeat&&!shortcutBlocked(e.target,true)&&window.OrbitaStage8?.togglePanel){e.preventDefault();stopDatePress();stopKeyDatePress();window.OrbitaStage8.togglePanel();return;}
 if(!(route==="inicio"&&(key==="h"||arrow))&&!(route!=="inicio"&&key==="i"))return;
 if(shortcutBlocked(e.target))return;
 e.preventDefault();stopDatePress();
 if(!arrow){stopKeyDatePress();if(e.repeat)return;if(key==="i"){go("inicio");return;}if(state.date!==today())updateDate(today());return;}
 if(e.repeat)return; // use our own progressive repeat, not OS repeat
 stopKeyDatePress();
 const p={key:e.key,direction:e.key==="ArrowLeft"?-1:1,started:Date.now(),timer:null};
 keyDatePress=p;keyDateStep(p);
});
document.addEventListener("keyup",e=>{stopKeyDatePress(e.key);releaseVertical(e.key);},true);
document.addEventListener("focusin",e=>{if(shortcutBlocked(e.target)){stopKeyDatePress();cancelVertical();}});
window.addEventListener("blur",()=>{stopKeyDatePress();cancelVertical();window.OrbitaAgenda?.hideNav?.();});
window.addEventListener("pagehide",()=>{stopKeyDatePress();cancelVertical();});
window.addEventListener("hashchange",()=>{const next=location.hash==="#diario"?"planejamento":location.hash.slice(1);if(PAGES[next]){cancelVertical();route=next;render();}});
// Se o app ficou aberto durante a virada do dia, voltar ao calendário atual ao retornar.
document.addEventListener("visibilitychange",()=>{if(document.hidden){stopDatePress();stopKeyDatePress();cancelVertical();}else refreshCalendarDay();});
window.addEventListener("focus",refreshCalendarDay);
window.addEventListener("pageshow",refreshCalendarDay);
// Atualiza também enquanto a página permanece aberta durante a meia-noite.
function scheduleCalendarRefresh(){
 const current=new Date(),next=new Date(current.getFullYear(),current.getMonth(),current.getDate()+1,0,0,0,100);
 setTimeout(()=>{refreshCalendarDay();scheduleCalendarRefresh();},Math.max(100, next.getTime()-current.getTime()));
}
scheduleCalendarRefresh();
function glowLoop(){const el=$("cursor-glow");if(!el)return;glowAt.x+=(glowTarget.x-glowAt.x)*.13;glowAt.y+=(glowTarget.y-glowAt.y)*.13;el.style.transform="translate3d("+glowAt.x+"px,"+glowAt.y+"px,0)";glowFrame=requestAnimationFrame(glowLoop);}
if(window.matchMedia&&window.matchMedia("(hover:hover) and (pointer:fine)").matches&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
document.addEventListener("pointermove",(e)=>{if(state.settings.motion===false)return;glowTarget.x=e.clientX-135;glowTarget.y=e.clientY-135;if(!glowIsActive){glowIsActive=true;$("cursor-glow").classList.add("active");if(!glowFrame)glowFrame=requestAnimationFrame(glowLoop);}},{passive:true});
document.addEventListener("pointerleave",()=>{$("cursor-glow").classList.remove("active");});
}
// Menus compactos: grupos opcionais, independentes dos dados.
function compactGroup(label,items){
 if(!items)return "";
 return '<div class="orb-menu-group"><button type="button" class="orb-menu-group-trigger" data-orb-menu-group aria-expanded="false">'+esc(label)+'<span aria-hidden="true">›</span></button><div class="orb-menu-sub" hidden>'+items+'</div></div>';
}
function compactClose(root){for(const g of root.querySelectorAll(".orb-menu-group")){g.querySelector("[data-orb-menu-group]")?.setAttribute("aria-expanded","false");const p=g.querySelector(".orb-menu-sub");if(p){p.hidden=true;p.style.cssText="";p.classList.remove("orb-menu-side");}}}
function compactPosition(root,x,y){root.style.left=Math.max(8,Math.min(x,window.innerWidth-root.offsetWidth-8))+"px";root.style.top=Math.max(8,Math.min(y,window.innerHeight-root.offsetHeight-8))+"px";}
function compactToggle(root,b,focus=false){
 const group=b.closest(".orb-menu-group"),p=group?.querySelector(".orb-menu-sub");if(!p)return;
 const was=!p.hidden;compactClose(root);if(was)return;
 p.hidden=false;b.setAttribute("aria-expanded","true");
 if(root.classList.contains("orb-menu-popup")&&window.innerWidth>=760&&window.innerHeight>=421&&!window.matchMedia?.("(pointer: coarse)")?.matches){
  p.classList.add("orb-menu-side");const rr=root.getBoundingClientRect(),br=b.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight;
  if(rr.right+5+w<=window.innerWidth-8||rr.left-w-5>=8){p.style.left=(rr.right+5+w<=window.innerWidth-8?rr.right+5:rr.left-w-5)+"px";p.style.top=Math.max(8,Math.min(br.top,window.innerHeight-h-8))+"px";}else{p.classList.remove("orb-menu-side");compactPosition(root,rr.left,rr.top);}
 }else if(root.classList.contains("orb-menu-popup")){const r=root.getBoundingClientRect();compactPosition(root,r.left,r.top);}
 if(focus)p.querySelector("button:not(:disabled)")?.focus();
}
function handleCompactClick(ev){const b=ev.target?.closest?.("[data-orb-menu-group]"),root=b?.closest?.("[data-orb-compact]");if(!root)return false;ev.preventDefault();ev.stopImmediatePropagation();compactToggle(root,b);return true;}
function handleCompactKey(ev){
 if(ev.defaultPrevented||ev.isComposing||ev.altKey||ev.ctrlKey||ev.metaKey||ev.shiftKey)return;
 const b=ev.target?.closest?.("button"),root=b?.closest?.("[data-orb-compact]");if(!root)return false;
 const panel=b.closest(".orb-menu-sub"),group=b.closest(".orb-menu-group"),opened=root.querySelector('.orb-menu-group-trigger[aria-expanded="true"]'),key=ev.key;let target=null;
 if((key==="Escape"||key==="ArrowLeft")&&opened){if(key==="Escape"&&ev.repeat){ev.preventDefault();ev.stopImmediatePropagation();return true;}compactClose(root);target=opened;}
 else if(key==="ArrowRight"&&b.hasAttribute("data-orb-menu-group")){if(b.getAttribute("aria-expanded")!=="true")compactToggle(root,b,true);target=group.querySelector(".orb-menu-sub button:not(:disabled)")||b;}
 else if(["ArrowDown","ArrowUp","Home","End"].includes(key)){
  const buttons=Array.from((panel||root).querySelectorAll("button:not(:disabled)")).filter(n=>!n.closest("[hidden]")&&(panel||!n.closest(".orb-menu-sub")));const i=buttons.indexOf(b);if(i<0||!buttons.length)return;
  target=buttons[key==="Home"?0:key==="End"?buttons.length-1:(i+(key==="ArrowDown"?1:-1)+buttons.length)%buttons.length];
 }if(target){ev.preventDefault();ev.stopImmediatePropagation();target.focus({preventScroll:true});return true;}return false;
}
window.matchMedia?.("(prefers-color-scheme: light)")?.addEventListener?.("change",()=>{if(state.settings.theme==="system")render();});
window.addEventListener("resize",()=>{for(const root of document.querySelectorAll(".orb-menu-popup[data-orb-compact]")){const r=root.getBoundingClientRect(),opened=root.querySelector('.orb-menu-group-trigger[aria-expanded="true"]');if(opened){compactClose(root);opened.focus?.({preventScroll:true});}compactPosition(root,r.left,r.top);}});
window.OrbitaCore={prefSwitch,prefRow,prefSelect,compactGroup,compactPosition,handleCompactKey,release:"20261230-v6-36-lembretes",get state(){return state},get preferenceSection(){return preferenceSection},openPreferences,save,render,go,openModal,closeModal,notify,dismissUndoToast,dateLabel,iso,parse,addDays,today,esc,attr,tag,btn,hoursLabel,resolveAvailability,availabilityMinutes,availabilityReady,activeGoal,firstDayOfWeek,dateNavigator,refreshCalendarDay};
save();render();
})();