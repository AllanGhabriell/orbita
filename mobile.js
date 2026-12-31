/* Órbita mobile: apresentação e gestos sobre os mesmos dados e ações. */
(function(){
"use strict";
const C=window.OrbitaCore,KEY="orbita:mobile-mode:v1";
function classify(s){
 const ua=String(s.ua||""),tablet=/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)||(/Macintosh/i.test(ua)&&s.touch>1);
 const phone=s.hint===true||/iPhone|iPod|Android.*Mobile|Windows Phone|Opera Mini|Mobile Safari/i.test(ua);
 if(phone&&!tablet)return true;
 return !tablet&&s.touch>0&&s.coarse&&s.noHover&&s.short>0&&s.short<=600;
}
function signals(){
 const n=window.navigator||{},m=q=>!!window.matchMedia?.(q)?.matches,sc=window.screen||{};
 return {ua:n.userAgent,hint:n.userAgentData?.mobile,touch:Number(n.maxTouchPoints)||0,coarse:m("(pointer: coarse)")||m("(any-pointer: coarse)"),noHover:m("(hover: none)"),short:Math.min(sc.width||window.innerWidth||9999,sc.height||window.innerHeight||9999)};
}
let mode="auto";try{const v=localStorage.getItem(KEY);if(["auto","phone","desktop"].includes(v))mode=v;}catch{}
let mobile=false;
function applyMode(){
 const next=mode==="phone"||(mode==="auto"&&classify(signals()));mobile=next;
 if(next)document.body.dataset.orbMobile="true";else delete document.body.dataset.orbMobile;
 return next;
}
function $view(){return document.getElementById("view");}
const qs=(root,sel)=>Array.from(root?.querySelectorAll?.(sel)||[]);
function element(tag,cls,label){const n=document.createElement(tag);if(cls)n.className=cls;if(label)n.textContent=label;return n;}
function grip(kind,desc,label="⠿"){
 const n=element("button","orb-mobile-grip",label);n.type="button";n.dataset.mobileDrag=kind;n.setAttribute("aria-label",desc);n.title=desc;return n;
}
// Keep desktop labels and icons exactly as supplied by the shared renderer.
function compactTabs(view){
 for(const tabs of qs(view,".orb-area-tabs,.study-profile-panel .org-tabs")){
  const nodes=qs(tabs,".orb-area-tab,[data-profile-act=group]");
  if(!nodes.length)continue;
  tabs.dataset.mobileCount=String(nodes.length);
  tabs.style.setProperty("--mobile-tab-count",String(nodes.length));
 }
}
let expandedDate="",calendarIndex=-1,calendarSerial=0;
function calendarColumns(index){
 return Array.from({length:7},(_,i)=>i===index?"minmax(0,2.25fr)":"minmax(0,1fr)").join(" ");
}
function calendarExpansion(view){
 const cal=view.querySelector(".agenda-calendar.week-grid");if(!cal){expandedDate="";calendarIndex=-1;return;}
 const buttons=qs(cal,"[data-agenda=date]"),cells=qs(cal,".agenda-date-cell");
 if(buttons.length!==7||cells.length!==7)return;
 if(expandedDate!==C.state.date)expandedDate="";
 const index=buttons.findIndex(b=>b.dataset.date===expandedDate),previous=calendarIndex;
 calendarIndex=index;
 const serial=++calendarSerial,narrow=(cal.clientWidth||window.innerWidth)<330;
 cal.dataset.mobileExpanded=String(index>=0);
 cal.dataset.mobileNarrow=String(narrow);
 for(let i=0;i<buttons.length;i++){
  const b=buttons[i],cell=cells[i],active=i===index,meta=b.querySelector(".day-meta");
  b.setAttribute("aria-expanded",String(active));cell.dataset.mobileExpanded=String(active);
  if(meta&&active&&!meta.textContent.trim())meta.textContent="Sem registros";
 }
 // On very narrow screens keep seven equal hit areas; reveal details in a full-width strip.
 if(index>=0&&narrow){
  const strip=element("div","orb-mobile-date-detail",buttons[index].querySelector(".day-meta")?.textContent.trim()||"Sem registros");
  cal.append(strip);
 }
 const final=calendarColumns(narrow?-1:index);
 const animate=previous!==index&&!narrow&&C.state.settings?.motion!==false&&!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
 cal.style.gridTemplateColumns=animate?calendarColumns(previous):final;
 if(animate){void cal.offsetWidth;window.requestAnimationFrame(()=>{if(serial===calendarSerial&&cal.isConnected)cal.style.gridTemplateColumns=final;});}
}
function compactPlan(view){
 for(const day of qs(view,".study-plan-day")){
  const rows=qs(day,".study-plan-item");
  let prior="";
  for(const row of rows){
   const body=row.querySelector(".study-plan-item-body"),meta=body?.querySelector("small"),status=row.querySelector(".study-plan-status"),sub=body?.querySelector(".study-plan-item-subject"),number=body?.querySelector("strong");
   if(!body||!meta||!status||!sub||!number||row.dataset.mobileCompact)continue;
   row.dataset.mobileCompact="true";
   // Keep original metadata accessible, even when consecutive sessions share a cycle.
   const parts=meta.textContent.split(" · "),cycle=parts[0]||"";
   if(parts.length>=2&&cycle&&cycle===prior){meta.title=meta.textContent;meta.setAttribute("aria-label",meta.textContent);meta.textContent=parts.slice(1).join(" · ");}
   prior=cycle;
   status.classList.toggle("orb-mobile-cycle-status",status.textContent.trim()==="Previsão do ciclo");
   // Original handle, session title, subject and context button remain; no absolute overlay.
   const top=row.querySelector(".study-plan-item-top"),menu=row.querySelector(".study-plan-context-trigger");
   if(top&&menu)top.append(menu);
   body.append(status);
  }
 }
}
function mobileLabels(root){
 const pairs=[["Selecionar visíveis · Ctrl+A","Selecionar visíveis"],["Desmarcar todos · Esc","Desmarcar todos"],["Inverter seleção · Ctrl+Shift+A","Inverter seleção"],["Fechar mural (Esc ou L)","Fechar mural"],["Selecionar · botão direito para opções","Selecionar · segure para opções"],["Concluir · clique direito para escolher situação","Concluir · segure para escolher situação"],["Escreva ou cole uma imagem (Ctrl + V)…","Escreva ou adicione uma imagem…"]];
 for(const n of qs(root,"[title],[aria-label],[placeholder]")){
  for(const key of ["title","aria-label","placeholder"]){const v=n.getAttribute(key),p=pairs.find(x=>x[0]===v);if(p)n.setAttribute(key,p[1]);}
 }
}
const openFolds=new Set();
function fold(node,label,children){
 if(!node||node.querySelector(":scope > .orb-mobile-fold"))return;
 const d=element("details","orb-mobile-fold"),summary=element("summary","",label);d.open=openFolds.has(label);summary.addEventListener("click",()=>{if(d.open)openFolds.delete(label);else openFolds.add(label);});d.append(summary);
 for(const c of children)if(c)d.append(c);node.append(d);
}
function adapt(view){
 if(!mobile||!view)return;
 compactTabs(view);
 mobileLabels(view);
 if(view.dataset.route==="inicio"){
  const q=view.querySelector(".view-inner"),load=q?.querySelector(":scope > .study-load-panel");
  if(load){load.classList.add("orb-mobile-load-low");if(q.lastElementChild!==load)q.append(load);}
 }
 if(view.dataset.route==="planejamento"){
  calendarExpansion(view);
  const extra=view.querySelector(".agenda-day-head small");if(extra&&/^(?:\d+(?:h\d*| min|h) livres)$/.test(extra.textContent.trim()))extra.hidden=true;
  for(const b of qs(view,".agenda-calendar [data-agenda=date]")){
   // Full description is retained in aria-label; day counts are shown in the selected day.
   const meta=b.querySelector(".day-meta");
   if(meta&&/Descanso/.test(meta.textContent))b.dataset.mobileRest="true";
  }
  const side=view.querySelector(".agenda-side");
  if(side){const head=side.querySelector(".agenda-side-head");fold(side,"Registros e detalhes do dia",Array.from(side.children).filter(n=>n!==head&&!n.classList.contains("orb-mobile-fold")));}
  const add=view.querySelector('[data-agenda="addMenu"]');
  if(add){add.setAttribute("aria-label","Adicionar atividade");add.title="Adicionar atividade";}
 }
 if(view.dataset.route!=="planejamento"){expandedDate="";calendarIndex=-1;}
 if(view.dataset.route==="perfil"){
  const desc=view.querySelector(".profile-primary-goal .kicker");if(desc&&!desc.closest(".orb-mobile-fold"))fold(desc.parentElement,"Descrição do objetivo",[desc]);
 }
 if(view.dataset.route==="configuracoes"&&C.preferenceSection==="appearance")addPreference(view);
 const more=view.querySelector("#s7-trigger-more");if(more){more.textContent="⋯";more.setAttribute("aria-label","Mais opções");more.title="Mais opções";}
 for(const row of qs(view,'[data-home-movable="true"]')){
  if(row.querySelector("[data-mobile-drag]"))continue;
  const number=row.querySelector(".study-daily-number");if(!number)continue;
  const b=grip("home","Reorganizar sessão "+number.textContent.trim(),number.textContent.trim()+" ⠿");b.classList.add("study-daily-number");number.replaceWith(b);
 }
 for(const row of qs(view,".study-plan-item[data-plan-id]")){
  if(row.querySelector("[data-mobile-drag]"))continue;
  const old=row.querySelector(".study-plan-grip");if(!old)continue;
  const b=grip("plan","Mover ou copiar sessão");b.classList.add("study-plan-grip");old.replaceWith(b);row.draggable=false;
 }
 compactPlan(view);
 for(const row of qs(view,'#org-results [draggable="true"][data-kind][data-id]')){
  if(row.querySelector("[data-mobile-drag]"))continue;
  const b=grip("org","Reorganizar "+({folder:"pasta",cycle:"ciclo",subject:"matéria"}[row.dataset.kind]||"item"));row.append(b);row.draggable=false;
 }
 for(const card of qs(document,'#s8-panel [data-s8-card]:not(.s8-pinned):not([role="checkbox"])')){
  if(card.querySelector("[data-mobile-drag]"))continue;
  const tools=card.querySelector(".s8-note-tools");if(!tools)continue;
  const b=grip("note","Reorganizar lembrete");b.classList.add("s8-mini");tools.prepend(b);
 }
}
function addPreference(view){
 if(view.querySelector("#orb-mobile-mode"))return;
 const section=element("section","card pref-card orb-mobile-preferences");const d=element("details","pref-details"),summary=element("summary","","Adaptação do dispositivo"),body=element("div","pref-detail-body");
 body.innerHTML=C.prefRow("Apresentação neste aparelho",C.prefSelect("orb-mobile-mode",[["auto","Automática"],["phone","Celular"],["desktop","Layout padrão"]],mode,"Apresentação neste aparelho"))+'<p class="note">O layout padrão desativa apenas as adaptações extras deste aparelho. Use as setas para navegar; toque em um dia para revelar detalhes. Use os puxadores para reorganizar ou toque neles para abrir opções. Segure um dia ou cartão para consultar ações.</p>';
 d.append(summary,body);section.append(d);view.querySelector(".view-inner")?.append(section);
}
function afterRender(){
 if(drag&&!drag.source.isConnected)clearDrag();
 if(gesture&&!gesture.target.isConnected)cancelGesture();
 if(!applyMode()){
  // Allow a phone using the desktop override to restore automatic mode locally.
  if(classify(signals())&&C.preferenceSection==="appearance"&&$view()?.dataset.route==="configuracoes")addPreference($view());
  return;
 }
 document.body.dataset.visibilityControls="always";
 adapt($view());
}
document.addEventListener("change",ev=>{
 if(ev.target?.id!=="orb-mobile-mode"||!["auto","phone","desktop"].includes(ev.target.value))return;
 mode=ev.target.value;try{localStorage.setItem(KEY,mode);}catch{}applyMode();C.render();
});
let drag=null,gesture=null,suppress=null,frame=null;
const touch=ev=>mobile&&ev.pointerType==="touch"&&ev.isPrimary!==false;
const controls='input,textarea,select,a,[contenteditable],button,summary,[role="slider"],svg,.s8-float,.modal-layer,.orb-menu-popup,.agenda-context,.study-daily-controls,.study-plan-item,.study-plan-day-items,.org-row,.org-folder-card,.org-cycle-card,.s7-timer,.study-daily-entry';
function markSuppressed(target,x,y){suppress={target,x,y,until:Date.now()+500};}
function cancelGesture(){if(gesture?.timer)clearTimeout(gesture.timer);gesture=null;}
function clearDrag(){
 if(frame!==null){window.cancelAnimationFrame?.(frame);frame=null;}
 const d=drag;drag=null;if(!d)return null;
 d.source.classList.remove("orb-mobile-dragging");d.target?.classList.remove("orb-mobile-before","orb-mobile-after","orb-mobile-drop");d.ghost?.remove();
 try{d.handle.releasePointerCapture?.(d.pointer);}catch{}return d;
}
const sourceSelector={home:'[data-home-movable="true"]',plan:".study-plan-item",org:"[data-kind][data-id]",note:"[data-s8-card]"};
function noteValid(source,target){return target&&target!==source&&!target.classList.contains("s8-pinned")&&target.classList.contains("s8-priority-high")===source.classList.contains("s8-priority-high")&&target.getAttribute("role")!=="checkbox";}
function dragTarget(d,x,y){
 const hit=document.elementFromPoint?.(x,y);if(!hit)return null;
 if(d.kind==="home"){const n=hit.closest(sourceSelector.home);return n!==d.source&&n?.closest("[data-home-queue]")===d.source.closest("[data-home-queue]")?n:null;}
 if(d.kind==="plan"){const zone=hit.closest(".study-plan-day[data-plan-date]");if(!zone||zone.dataset.planDate<C.today()||zone.classList.contains("is-unavailable"))return null;const n=hit.closest(".study-plan-item");if(n===d.source)return null;return n||zone;}
 if(d.kind==="org")return window.OrbitaOrganize?.mobileStudyDrop?.(d.source,hit,false)||null;
 if(d.kind==="note"){const n=hit.closest("[data-s8-card]");return noteValid(d.source,n)?n:null;}
 return null;
}
function updateDrag(d,x,y){
 d.xNow=x;d.yNow=y;
 if(d.ghost)d.ghost.style.transform="translate3d("+Math.round(x-d.offsetX)+"px,"+Math.round(y-d.offsetY)+"px,0)";
 d.target?.classList.remove("orb-mobile-before","orb-mobile-after","orb-mobile-drop");
 d.target=dragTarget(d,x,y);if(!d.target)return;
 const r=d.target.getBoundingClientRect();d.after=y>r.top+r.height/2;
 d.target.classList.add(d.kind==="org"||d.target.matches(".study-plan-day")?"orb-mobile-drop":d.after?"orb-mobile-after":"orb-mobile-before");
}
function edgeTick(){
 frame=null;const d=drag;if(!d?.moved||!d.source.isConnected)return;
 const scroll=d.kind==="note"?document.querySelector("#s8-panel .s8-note-list"):$view();
 if(scroll){const r=scroll.getBoundingClientRect(),edge=Math.min(48,r.height*.19),y=d.yNow;
  const n=y<r.top+edge?-Math.min(14,Math.ceil((r.top+edge-y)/4)):y>r.bottom-edge?Math.min(14,Math.ceil((y-r.bottom+edge)/4)):0;
  if(n){scroll.scrollTop+=n;updateDrag(d,d.xNow,d.yNow);}
 }
 frame=window.requestAnimationFrame?.(edgeTick)??null;
}
function commitDrag(d){
 const target=d.target;if(!target||!target.isConnected||!d.source.isConnected)return;
 try{
  if(d.kind==="home")window.OrbitaStage3.inspect.homeMove(d.source.dataset.homeSession,target.dataset.homeSession,d.after);
  if(d.kind==="plan"){const zone=target.closest(".study-plan-day");window.OrbitaStage3.inspect.mobilePlanDrop(d.source.dataset.planId,zone.dataset.planDate,target.dataset.planId,d.after);}
  if(d.kind==="org")window.OrbitaOrganize.mobileStudyDrop(d.source,target,true);
  if(d.kind==="note")window.OrbitaStage8.inspect.moveNote(d.source.dataset.s8Card,target.dataset.s8Card,d.after);
 }catch(err){C.notify(err.message||"Não foi possível reorganizar.");}
}
function contextTarget(t){
 if(t.closest(".s3-quick-status,[data-s8='selectMode'],.orb-mobile-grip,[data-s8='toggle'],[data-s8='resize'],[data-s8='movePanel'],input,select,textarea,a,[contenteditable]"))return null;
 if(t.closest("[data-agenda='date']"))return t.closest("[data-agenda='date']");
 if(t.closest("[data-s7-context]"))return t.closest("[data-s7-context]");
 if(t.closest("button,summary"))return null;
 return t.closest(".study-plan-item,.study-plan-day-head,#org-results [data-kind][data-id],[data-s8-card]");
}
// No swipe navigation: only explicit buttons change dates or sections.
let navHold=null;
const navSelector='[data-agenda="period"],[data-s3="planPrevWeek"],[data-s3="planNextWeek"]';
function stopNavHold(id){const h=navHold;if(!h||(id!==undefined&&h.pointer!==id))return null;clearTimeout(h.timer);navHold=null;return h;}
function repeatNav(h){
 if(navHold!==h||document.hidden||$view()?.dataset.route!==h.route||document.querySelector("#modal-host .modal-layer,.orb-menu-popup,#s8-panel")){stopNavHold();return;}
 const b=$view()?.querySelector(h.selector);if(!b||b.disabled){stopNavHold();return;}
 h.fired=true;try{$view().setPointerCapture?.(h.pointer);}catch{}
 b.click();h.count++;h.timer=setTimeout(()=>repeatNav(h),h.count>4?130:240);
}
document.addEventListener("pointerdown",ev=>{
 if(!touch(ev)){if(mobile&&ev.pointerType==="touch"){cancelGesture();clearDrag();stopNavHold();}return;}
 cancelGesture();clearDrag();stopNavHold();
 suppress=null; // A new intentional touch must never be blocked by the previous drop.
 const t=ev.target,handle=t.closest?.("[data-mobile-drag]");
 if(handle){const kind=handle.dataset.mobileDrag,source=handle.closest(sourceSelector[kind]);if(!source)return;
  drag={kind,source,handle,pointer:ev.pointerId,x:ev.clientX,y:ev.clientY,xNow:ev.clientX,yNow:ev.clientY,moved:false,target:null};
  try{handle.setPointerCapture(ev.pointerId);}catch{}ev.stopPropagation();return;
 }
 if(t.closest?.("#modal-host,.orb-menu-popup,.agenda-context,.s8-gallery,.s8-observation"))return;
 const nav=t.closest?.(navSelector);if(nav&&!nav.disabled){const selector=nav.dataset.agenda?'[data-agenda="period"][data-step="'+nav.dataset.step+'"]':'[data-s3="'+nav.dataset.s3+'"]';const h={pointer:ev.pointerId,x:ev.clientX,y:ev.clientY,route:$view()?.dataset.route,selector,button:nav,count:0,fired:false};navHold=h;h.timer=setTimeout(()=>repeatNav(h),420);return;}
 const target=contextTarget(t);
 if(!target)return;
 const g={pointer:ev.pointerId,x:ev.clientX,y:ev.clientY,target:t,context:target,timer:null,fired:false};gesture=g;
 if(target)g.timer=setTimeout(()=>{
  if(gesture!==g||!target.isConnected)return;
  g.fired=true;markSuppressed(target);
  if(target.matches("[data-s8-card]"))target.querySelector('[data-s8="noteMenu"]')?.click();
  else target.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,clientX:g.x,clientY:g.y,button:2}));
 },540);
},true);
document.addEventListener("pointermove",ev=>{
 if(drag?.pointer===ev.pointerId){const d=drag;if(!d.source.isConnected){clearDrag();return;}
  if(!d.moved&&Math.hypot(ev.clientX-d.x,ev.clientY-d.y)<8)return;
  if(!d.moved){d.moved=true;const r=d.source.getBoundingClientRect();d.offsetX=d.x-r.left;d.offsetY=d.y-r.top;
   d.ghost=d.source.cloneNode(true);d.ghost.removeAttribute("id");for(const n of qs(d.ghost,"[id]"))n.removeAttribute("id");d.ghost.inert=true;d.ghost.setAttribute("aria-hidden","true");d.ghost.classList.add("orb-mobile-ghost");d.ghost.style.width=r.width+"px";document.body.append(d.ghost);d.source.classList.add("orb-mobile-dragging");frame=window.requestAnimationFrame?.(edgeTick)??null;}
  ev.preventDefault();ev.stopPropagation();updateDrag(d,ev.clientX,ev.clientY);return;
 }
 if(navHold?.pointer===ev.pointerId){if(Math.hypot(ev.clientX-navHold.x,ev.clientY-navHold.y)>12)stopNavHold();return;}
 const g=gesture;if(g?.pointer!==ev.pointerId||g.fired)return;
 const dx=ev.clientX-g.x,dy=ev.clientY-g.y;
 if(Math.hypot(dx,dy)>12)cancelGesture();
},{capture:true,passive:false});
document.addEventListener("pointerup",ev=>{
 if(drag?.pointer===ev.pointerId){const d=clearDrag();if(d.moved){markSuppressed(d.handle,ev.clientX,ev.clientY);ev.preventDefault();ev.stopPropagation();commitDrag(d);}return;}
 const h=stopNavHold(ev.pointerId);if(h?.fired){markSuppressed(h.button,ev.clientX,ev.clientY);ev.preventDefault();return;}
 const g=gesture;if(g?.pointer!==ev.pointerId)return;cancelGesture();
 if(g.fired){markSuppressed(g.context,ev.clientX,ev.clientY);ev.preventDefault();return;}

},true);
document.addEventListener("pointercancel",ev=>{if(drag?.pointer===ev.pointerId)clearDrag();if(gesture?.pointer===ev.pointerId)cancelGesture();stopNavHold(ev.pointerId);},true);
document.addEventListener("contextmenu",ev=>{
 if(!mobile)return;
 if((gesture?.context&&ev.isTrusted&&gesture.context.contains(ev.target))||ev.target.closest?.("[data-mobile-drag],"+navSelector)){ev.preventDefault();ev.stopImmediatePropagation();}
},true);
function reorderOptions(kind,source){
 let peers,id,selector;
 if(kind==="home"){selector='[data-home-movable="true"]';peers=qs(source.closest("[data-home-queue]"),selector);id=source.dataset.homeSession;}
 else {selector="[data-s8-card]";peers=qs(source.closest(".s8-note-list"),selector).filter(n=>n===source||noteValid(source,n));id=source.dataset.s8Card;}
 const at=peers.indexOf(source),options=[];
 if(at>0)options.push([peers[at-1],false,"Mover para cima"]);
 if(at<peers.length-1)options.push([peers[at+1],true,"Mover para baixo"]);
 if(!options.length){C.notify("Nenhuma outra posição disponível.");return;}
 C.openModal("Reorganizar",options.map(([n,after,label])=>'<button type="button" class="btn ghost orb-mobile-reorder-option" data-mobile-reorder="'+kind+'" data-source="'+C.attr(id)+'" data-target="'+C.attr(kind==="home"?n.dataset.homeSession:n.dataset.s8Card)+'" data-after="'+after+'">'+C.esc(label)+'</button>').join(""));
}
document.addEventListener("click",ev=>{
 if(!mobile)return;
 if(suppress&&Date.now()<suppress.until&&ev.detail>0&&(suppress.target===ev.target||suppress.target?.contains?.(ev.target)||(!suppress.target?.isConnected&&Number.isFinite(suppress.x)&&Math.hypot(ev.clientX-suppress.x,ev.clientY-suppress.y)<24))){ev.preventDefault();ev.stopImmediatePropagation();suppress=null;return;}
 const date=ev.target.closest?.(".agenda-calendar.week-grid [data-agenda=date]");if(date&&!date.disabled){expandedDate=expandedDate===date.dataset.date?"":date.dataset.date;}
 const b=ev.target.closest?.("[data-mobile-drag],[data-mobile-reorder]");if(!b)return;
 ev.preventDefault();ev.stopImmediatePropagation();
 const kind=b.dataset.mobileDrag;
 if(kind){const source=b.closest(sourceSelector[kind]);if(!source)return;
  if(kind==="plan")source.querySelector('[data-s3="planContext"]')?.click();
  else if(kind==="org")source.querySelector('[data-org="menu"]')?.click();
  else reorderOptions(kind,source);return;
 }
 const k=b.dataset.mobileReorder,id=b.dataset.source,target=b.dataset.target,after=b.dataset.after==="true";C.closeModal();
 try{if(k==="home")window.OrbitaStage3.inspect.homeMove(id,target,after);if(k==="note")window.OrbitaStage8.inspect.moveNote(id,target,after);}catch(err){C.notify(err.message);}
},true);
window.addEventListener("blur",()=>{clearDrag();cancelGesture();stopNavHold();});
window.addEventListener("pagehide",()=>stopNavHold());
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopNavHold();});
window.addEventListener("resize",()=>{const old=mobile;if(applyMode()!==old){clearDrag();cancelGesture();C.render();}});
window.OrbitaMobile={release:"20261230-v6-36-lembretes",afterRender,inspect:{classify,calendarColumns,get active(){return mobile}}};
applyMode();
})();
