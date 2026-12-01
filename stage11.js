/* Órbita 5.60 — Organizar: apresentação, consulta e configuração. */
(function(){
"use strict";
const C=window.OrbitaCore,S=window.OrbitaStage3?.inspect,A=window.OrbitaAgenda?.inspect;
if(!C||!S||!A)return;
const e=C.esc,a=C.attr,day=C.today;
const planner=()=>C.state.planner,db=()=>S.model;
const names={focus:"Focos",task:"Secundárias",habit:"Rotinas",block:"Blocos"};
const states={done:"Concluída",notdone:"Não realizada",pending:"Pendente",progress:"Em andamento",moved:"Remanejada",unknown:"Sem registro"};
const date=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}/.test(x)?x.slice(0,10):"";
const short=x=>date(x)?date(x).split("-").reverse().join("/"):"—";
const defaults=()=>({q:"",archive:"active",status:"all",priority:"all",block:"all",goal:"all",dateKind:"created",from:"",to:"",sort:"recent",page:0,filters:false});
const ui={activity:defaults(),study:{...defaults(),sort:"manual"},method:defaults(),block:defaults(),goal:{...defaults(),dateKind:"planned"}};
let folderId="",studyDrag=null;
let category="focus",cycleId="",subjectId="",selection=new Set(),selecting=false,contextTarget=null,viewMode="";
const byName=(x,y)=>String(x.title||"").localeCompare(String(y.title||""),"pt-BR",{sensitivity:"base"})||String(x.id).localeCompare(String(y.id));
const dateIn=(x,s)=>!!x&&(!s.from||x>=s.from)&&(!s.to||x<=s.to);
function queryRows(rows,s){
 const filtered=rows.filter(x=>{
  if(s.archive!=="all"&&(s.archive==="archived")!==!!x.archived)return false;
  if(s.status!=="all"&&x.status!==s.status)return false;
  if(s.priority!=="all"&&x.priority!==s.priority)return false;
  if(s.block!=="all"&&(x.blockId||"none")!==s.block)return false;
  if(s.goal!=="all"&&(x.goalId||"none")!==s.goal)return false;
  if(s.from||s.to){
   if(s.dateKind==="completed"){if(!(x.completedDates||[]).some(v=>dateIn(v,s)))return false;}
   else if(!dateIn(s.dateKind==="planned"?x.planned:x.created,s))return false;
  }
  return true;
 });
 const sort=(x,y)=>s.sort==="manual"?0:s.sort==="alpha"?byName(x,y):s.sort==="priority"?({high:0,medium:1,low:2}[x.priority]??3)-({high:0,medium:1,low:2}[y.priority]??3)||byName(x,y):s.sort==="completed"?String(y.completed||"").localeCompare(String(x.completed||""))||byName(x,y):!x.created&&!y.created?byName(x,y):!x.created?1:!y.created?-1:(s.sort==="old"?x.created.localeCompare(y.created):y.created.localeCompare(x.created))||byName(x,y);
 const result=A.matchTextRows(filtered,s.q,x=>x.searchText||x.title);
 return {list:result.list.sort(sort),similar:result.similar};
}
let activityCache=null;
function activityRows(){
 const p=planner();if(!activityCache)activityCache=new Map(A.registry().map(x=>[x.id,x]));const history=activityCache;
 return p.entries.filter(x=>x.type===category).map(x=>{
  const h=history.get(x.id),latest=h?.occurrences[0],completedDates=(h?.occurrences||[]).filter(o=>o.status==="done").map(o=>o.recorded||o.date);
  return {...x,created:h?.created||date(x.createdAt),planned:x.date,archived:!!x.archivedAt,status:latest?.status||"unknown",completed:h?.completed||"",completedDates,history:h};
 });
}
function blockRows(){const p=planner(),counts=new Map();for(const x of p.entries)if(x.blockId)counts.set(x.blockId,(counts.get(x.blockId)||0)+1);return p.blocks.map(x=>({...x,created:date(x.createdAt),count:counts.get(x.id)||0}));}
const folders=()=>db().folders||[];
const folderOf=c=>folders().some(f=>f.id===c?.folderId)?c.folderId:"";
function studyRows(){
 const model=db(),goals=C.state.goals||[],rows=[];
 for(const c of model.cycles){
  const f=folders().find(f=>f.id===c.folderId),hidden=!!f?.archived,archived=!!(hidden||c.archived&&!c.paused);
  const base={...c,archived,kind:"cycle",cycleId:c.id,created:date(c.createdAt),searchText:[f?.title,c.title,c.area,goals.find(g=>g.id===c.goalId)?.title].filter(Boolean).join(" "),status:c.paused?"paused":archived?"archived":"active"};
  rows.push(base);
  for(const x of model.subjects.filter(x=>x.cycleId===c.id)){
   const sub={...x,kind:"subject",cycleId:c.id,goalId:c.goalId,created:date(x.createdAt),archived:!!(archived||x.archived),status:archived||x.archived?"archived":x.paused||c.paused?"paused":"active",searchText:[f?.title,c.title,c.area,x.title].join(" ")};
   rows.push(sub);
   for(const t of model.topics.filter(t=>t.subjectId===x.id))rows.push({...t,kind:"topic",cycleId:c.id,subjectId:x.id,goalId:c.goalId,created:date(t.createdAt),archived:!!(archived||x.archived||t.archived),status:archived||x.archived||t.archived?"archived":x.paused||c.paused?"paused":"active",searchText:[f?.title,c.title,c.area,x.title,t.title].join(" ")});
  }
 }
 return rows;
}
function methodRows(){return db().methods.map(x=>({...x,created:date(x.createdAt),searchText:[x.title,x.description].filter(Boolean).join(" ")}));}
const btn=(label,act,attrs="",cls="btn small ghost")=>'<button type="button" class="'+cls+'" data-org="'+act+'" '+attrs+'>'+e(label)+'</button>';
const icon=(name,label,act,attrs="")=>'<button type="button" class="btn small ghost org-icon" data-org="'+act+'" aria-label="'+a(label)+'" title="'+a(label)+'" '+attrs+'><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+({filter:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="var(--surface2)"/><circle cx="15" cy="12" r="2" fill="var(--surface2)"/><circle cx="10" cy="17" r="2" fill="var(--surface2)"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>'}[name]||"")+'</svg></button>';
const opts=(arr,v)=>arr.map(([k,l])=>'<option value="'+a(k)+'" '+(k===v?"selected":"")+'>'+e(l)+'</option>').join("");
function select(label,key,values,s){return '<div class="field"><label for="org-'+key+'">'+e(label)+'</label><select id="org-'+key+'" data-org-filter="'+key+'">'+opts(values,s[key])+'</select></div>';}
function currentKey(){return viewMode==="activity"?(category==="block"?"block":"activity"):viewMode;}
function currentState(){return ui[currentKey()];}
function toolbar(s,kind){
 const act=kind==="activity",study=kind==="study",method=kind==="method",blocks=kind==="block";
 const archive=[["active","Ativos"],["archived","Arquivados"],["all","Todos"]];
 const sort=[...(study?[["manual","Manual"]]:[]),["recent","Recentes"],["old","Antigos"],["alpha","A–Z"],...(act?[["completed","Conclusão"],["priority","Prioridade"]]:[])];
 const dates=act?[["created","Criação"],["planned","Planejamento"],["completed","Conclusão"]]:[["created","Criação"]];
 const active=s.archive!=="active"||s.status!=="all"||s.priority!=="all"||s.block!=="all"||s.goal!=="all"||s.from||s.to||s.sort!==(study?"manual":"recent");
 return '<div class="org-tools"><div class="org-search field"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input id="org-query" data-org-filter="q" type="search" aria-label="Pesquisar" placeholder="'+(study?"Pasta, ciclo, matéria ou assunto":"Pesquisar")+'" value="'+a(s.q)+'" autocomplete="off"></div>'+icon("filter","Filtros","filters",'aria-expanded="'+s.filters+'" '+(active?'data-filter-active="true"':""))+(act?btn(selecting?"Cancelar seleção":"Selecionar","selectMode"):"")+'</div><div id="org-filters" class="org-filters" '+(s.filters?"":"hidden")+'>'+select("Arquivo","archive",archive,s)+select("Ordenação","sort",sort,s)+(act?select("Situação","status",[["all","Todas"],...Object.entries(states).map(([k,v])=>[k,v])],s)+select("Prioridade","priority",[["all","Todas"],["high","Alta"],["medium","Média"],["low","Baixa"]],s)+select("Bloco","block",[["all","Todos"],["none","Sem bloco"],...planner().blocks.map(x=>[x.id,x.title])],s):"")+(study?select("Situação","status",[["all","Todas"],["active","Ativos"],["paused","Pausados"],["archived","Arquivados"]],s):"")+((act||study)?select("Objetivo","goal",[["all","Todos"],["none","Sem objetivo"],...(C.state.goals||[]).map(g=>[g.id,g.title])],s):"")+select("Data","dateKind",dates,s)+'<div class="field"><label for="org-from">De</label><input id="org-from" type="date" data-org-filter="from" value="'+a(s.from)+'"></div><div class="field"><label for="org-to">Até</label><input id="org-to" type="date" data-org-filter="to" value="'+a(s.to)+'"></div>'+btn("Limpar","clearFilters")+'</div>';
}
function row(kind,x,main,meta,extra=""){
 const id=a(x.id),attrs='data-kind="'+kind+'" data-id="'+id+'"';
 return '<div class="org-row" '+attrs+(kind==="subject"?' draggable="true"':"")+' tabindex="0"><div class="org-row-main">'+main+(meta?'<small>'+meta+'</small>':"")+'</div>'+extra+icon("more","Opções","menu",attrs)+'</div>';
}
function primary(x){return '<strong>'+e(x.title)+'</strong>';}
function repeatLabel(x){const r=x.recurrence||{};return ({daily:"Diária",weekdays:"Dias da semana",interval:"A cada "+r.everyDays+" dias",monthday:"Mensal",none:"Pontual"})[r.kind]||"Pontual";}
function listPage(list,s,renderRow){
 const pages=Math.max(1,Math.ceil(list.length/40));s.page=Math.max(0,Math.min(s.page,pages-1));
 return '<div class="org-scroll">'+(list.length?list.slice(s.page*40,s.page*40+40).map(renderRow).join(""):'<p class="note org-empty">Nenhum resultado.</p>')+'</div>'+(pages>1?'<div class="org-pager">'+btn("‹","page",'data-step="-1" '+(s.page===0?"disabled":""))+'<small>'+(s.page+1)+' / '+pages+'</small>'+btn("›","page",'data-step="1" '+(s.page+1===pages?"disabled":""))+'</div>':"");
}
function notice(result){return result.similar?'<p class="note org-result-note">Nenhum resultado exato. Resultados semelhantes:</p>':"";}
function activityContent(){
 const block=category==="block",s=ui[block?"block":"activity"],result=queryRows(block?blockRows():activityRows(),s);
 const selectedCount=result.list.filter(x=>selection.has(x.id)).length;
 return notice(result)+(selecting&&!block?'<div class="org-selection">'+btn(selectedCount===result.list.length&&selectedCount?"Desmarcar resultados":"Selecionar resultados","selectAll")+'<small>'+selection.size+' selecionados</small>'+btn("Destacar","batchPin",'data-value="true" '+(!selection.size?"disabled":""))+btn("Retirar destaque","batchPin",'data-value="false" '+(!selection.size?"disabled":""))+'</div>':"")+listPage(result.list,s,x=>{
  if(block)return row("block",x,'<span class="org-dot" style="background:'+a(/^#[0-9a-f]{6}$/i.test(x.color||"")?x.color:"#9c84f7")+'"></span>'+primary(x),x.count+' atividades'+(x.archived?" · Arquivado":""),btn("Ver atividades","blockEntries",'data-id="'+a(x.id)+'"'));
  const b=planner().blocks.find(b=>b.id===x.blockId),pinned=planner().registryPinned?.[x.id]===true;
  const meta=[x.type==="habit"?repeatLabel(x):short(x.planned),x.archived?"Arquivada":states[x.status],x.type==="task"?({high:"Alta",medium:"Média",low:"Baixa"})[x.priority]:"",b?.title].filter(Boolean).join(" · ");
  return row("entry",x,(pinned?'<span class="org-star" aria-label="Destacada">★</span> ':"")+primary(x),e(meta),selecting?'<label class="org-check" title="Selecionar"><input type="checkbox" data-org-select="'+a(x.id)+'" aria-label="Selecionar '+a(x.title)+'" '+(selection.has(x.id)?"checked":"")+'></label>':"");
 });
}
function activityView(){
 const block=category==="block",s=ui[block?"block":"activity"];
 return '<section class="card org-panel"><div class="org-head"><h2>Atividades</h2><button class="btn primary" data-s2="'+(block?"newBlock":"newEntry")+'" '+(block?"":'data-type="'+category+'"')+'>+ '+(block?"Bloco":{focus:"Foco",task:"Secundária",habit:"Rotina"}[category])+'</button></div><div class="org-tabs">'+["focus","task","habit"].map(k=>btn(names[k],"category",'data-type="'+k+'" aria-pressed="'+(category===k)+'"')).join("")+btn("Blocos","category",'data-type="block" aria-pressed="'+block+'"')+'</div>'+toolbar(s,block?"block":"activity")+'<div id="org-results">'+activityContent()+'</div></section>';
}
function cycleProgress(c){
 const cur=db().subjects.find(x=>x.id===c.currentSubjectId&&!x.archived&&!x.paused)||db().subjects.filter(x=>x.cycleId===c.id&&!x.archived&&!x.paused).sort((a,b)=>a.order-b.order)[0];
 const sessions=cur?db().sessions.filter(x=>!x.archived&&x.kind==="cycle"&&x.cycleId===c.id&&x.stepNo===c.stepNo&&x.subjectId===cur.id):[];
 return {cur,count:sessions.filter(x=>x.status==="done").length,required:cur?Math.max(Number(cur.targetSessions)||1,sessions.length):0};
}
function folderGlyph(){return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h7l2 3h9v11H3z"/></svg>';}
function studyContent(){
 const s=ui.study,current=folders().find(f=>f.id===folderId);if(folderId&&!current)folderId="";
 const searching=!!s.q.trim(),result=queryRows(studyRows(),s),ids=new Set(result.list.map(x=>x.cycleId)),cycles=(s.sort==="manual"&&!searching&&S.orgCycles?S.orgCycles(folderId):db().cycles).filter(c=>ids.has(c.id)&&(searching||folderOf(c)===folderId)).sort((x,y)=>s.sort==="manual"?0:result.list.findIndex(r=>r.cycleId===x.id)-result.list.findIndex(r=>r.cycleId===y.id));
 const folderRows=folders().filter(f=>!folderId&&(s.archive==="all"||!!f.archived===(s.archive==="archived")||s.archive==="archived"&&db().cycles.some(c=>c.folderId===f.id&&ids.has(c.id)))&&(!searching||A.matchTextRows([{title:f.title}],s.q,x=>x.title).list.length||db().cycles.some(c=>c.folderId===f.id&&ids.has(c.id))));
 if(s.sort==="alpha")folderRows.sort(byName);else if(s.sort==="recent"||s.sort==="old")folderRows.sort((a,b)=>s.sort==="recent"?String(b.createdAt).localeCompare(String(a.createdAt)):String(a.createdAt).localeCompare(String(b.createdAt)));
 const nav=folderId?'<div class="org-folder-path" data-org-root-drop="true">'+btn("‹ Ciclos","folderBack")+'<strong>'+e(current?.title||"")+'</strong></div>':"";
 const folderCards=folderRows.length?'<div class="org-folder-grid">'+folderRows.map(f=>{const attrs='data-kind="folder" data-id="'+a(f.id)+'"';return '<div class="org-folder-card" draggable="true" '+attrs+'><button class="org-folder-pick" data-org="folderOpen" data-id="'+a(f.id)+'">'+folderGlyph()+'<span><strong>'+e(f.title)+'</strong><small>'+db().cycles.filter(c=>c.folderId===f.id).length+' ciclos'+(f.archived?" · Arquivada":"")+'</small></span></button>'+icon("more","Opções da pasta","menu",attrs)+'</div>';}).join("")+'</div>':"";
 if(!cycles.some(c=>c.id===cycleId)){cycleId=cycles[0]?.id||"";subjectId="";}
 const c=cycles.find(x=>x.id===cycleId),direct=new Set(result.list.map(x=>x.id)),filtered=!!(s.q.trim()||s.from||s.to||s.status!=="all");
 let subjects=c?db().subjects.filter(x=>x.cycleId===c.id&&(s.archive==="all"||s.archive==="archived"?(s.archive==="all"||c.archived||x.archived||db().topics.some(t=>t.subjectId===x.id&&t.archived)):!x.archived)).sort((a,b)=>a.order-b.order):[];
 if(filtered&&c&&!direct.has(c.id))subjects=subjects.filter(x=>direct.has(x.id)||result.list.some(t=>t.subjectId===x.id));
 if(subjectId&&!subjects.some(x=>x.id===subjectId))subjectId="";
 if(filtered&&!subjectId){const matches=subjects.filter(x=>result.list.some(t=>t.kind==="topic"&&t.subjectId===x.id));if(matches.length===1)subjectId=matches[0].id;}
 const sub=subjects.find(x=>x.id===subjectId);
 return notice(result)+nav+folderCards+'<div class="org-cycle-grid" data-org-cycle-drop="true">'+cycles.map(x=>{const pr=cycleProgress(x),attrs='data-kind="cycle" data-id="'+a(x.id)+'"';return '<article class="org-cycle-card '+(x.id===cycleId?"is-selected":"")+'" draggable="true" '+attrs+'><button type="button" class="org-cycle-pick" data-org="cycle" data-id="'+a(x.id)+'" aria-pressed="'+(x.id===cycleId)+'"><strong>'+e(x.title)+'</strong><small>'+e(x.area)+(x.paused?" · Pausado":x.archived?" · Arquivado":"")+(searching&&folderOf(x)?" · "+e(folders().find(f=>f.id===x.folderId)?.title):"")+'</small><span>'+e(pr.cur?.title||"Sem matéria ativa")+'</span><div class="study-progress"><div style="width:'+(pr.required?Math.min(100,100*pr.count/pr.required):0)+'%"></div></div><small>'+pr.count+'/'+pr.required+' sessões</small></button>'+icon("more","Opções do ciclo","menu",attrs)+'</article>';}).join("")+(cycles.length||folderRows.length?"":'<p class="note org-empty">Nenhum ciclo encontrado.</p>')+'</div>'+(c?'<div class="org-subject-panel"><div class="org-head"><h3>Matérias</h3><button class="btn small primary" data-s3="addSubject" data-cycle="'+a(c.id)+'">+ Matéria</button></div><div class="org-subject-scroll">'+subjects.map((x,i)=>row("subject",x,'<button class="org-subject-pick" data-org="subject" data-id="'+a(x.id)+'" aria-expanded="'+(x.id===subjectId)+'"><span class="org-order">'+(i+1)+'</span>'+primary(x)+'</button>',e((x.archived?"Arquivada":x.paused?"Pausada":x.id===c.currentSubjectId?"Atual":"")+" · "+x.targetSessions+" sessões").replace(/^ · /,"")+(searching?" · "+e([folders().find(f=>f.id===c.folderId)?.title,c.title].filter(Boolean).join(" › ")):""),"")).join("")+(subjects.length?"":'<p class="note org-empty">Nenhuma matéria.</p>')+'</div>'+(sub?'<div class="org-topic-panel"><div class="org-head"><h3>'+e(sub.title)+'</h3><button class="btn small ghost" data-s3="newTopic" data-subject="'+a(sub.id)+'">+ Assunto</button></div><div class="org-topic-scroll">'+db().topics.filter(t=>t.subjectId===sub.id&&(s.archive==="all"||s.archive==="archived"?s.archive==="all"||c.archived||sub.archived||t.archived:!t.archived)&&(!filtered||direct.has(c.id)||direct.has(sub.id)||direct.has(t.id))).map(t=>row("topic",t,primary(t),(t.archived?"Arquivado ":"")+(searching?e([folders().find(f=>f.id===c.folderId)?.title,c.title,sub.title].filter(Boolean).join(" › ")):""))).join("")+'</div></div>':"")+'</div>':"");
}
function studyView(){
 if(folderId&&!folders().some(x=>x.id===folderId))folderId="";
 return '<section class="card org-panel study-library-section"><div class="org-head"><h2>Ciclos de estudo</h2><div class="row org-study-actions">'+btn("+ Pasta","newFolder")+'<button class="btn primary" data-s3="newCycle" data-folder="'+a(folderId)+'">+ Ciclo</button></div></div>'+toolbar(ui.study,"study")+'<div id="org-results">'+studyContent()+'</div></section>';
}
function methodContent(){const s=ui.method,result=queryRows(methodRows(),s);return notice(result)+listPage(result.list,s,x=>row("method",x,primary(x),e(x.description||"")+(x.archived?" · Arquivada":"")));}
function methodView(){return '<section class="card org-panel"><div class="org-head"><h2>Modalidades</h2><button class="btn primary" data-s3="newMethod">+ Modalidade</button></div>'+toolbar(ui.method,"method")+'<div id="org-results">'+methodContent()+'</div></section>';}
function decorate(route,base){
 const mode=route==="perfil"?"goal":route==="organizar"?"activity":route==="estudos"&&window.OrbitaStage3.area()==="organizar"?(window.OrbitaStage3.section()==="methods"?"method":window.OrbitaStage3.section()==="cycle"?"":"study"):"";
 activityCache=null;if(!mode){viewMode="";return base;}
 if(viewMode!==mode){selection.clear();selecting=false;}viewMode=mode;
 return mode==="goal"?base:mode==="activity"?activityView():mode==="study"?studyView():methodView();
}
function refresh(){
 const n=document.getElementById("org-results");if(!n)return;
 const scroll=n.querySelector(".org-scroll"),top=scroll?.scrollTop||0;
 n.innerHTML=viewMode==="goal"?goalContent():viewMode==="activity"?activityContent():viewMode==="study"?studyContent():methodContent();
 if(n.querySelector(".org-scroll"))n.querySelector(".org-scroll").scrollTop=top;
}
function menuItem(label,module,act,attrs="",danger=false){return '<button type="button" data-'+module+'="'+act+'" '+attrs+(danger?' class="org-danger"':"")+'>'+e(label)+'</button>';}
function menuMarkup(kind,id){
 const attrs='data-id="'+a(id)+'"',it=(l,m,act,extra="",danger=false)=>menuItem(l,m,act,attrs+" "+extra,danger),group=C.compactGroup||((label,items)=>items),sep='<hr class="orb-menu-divider">';
 if(kind==="goal"){const g=C.state.goals.find(x=>x.id===id);if(!g)return "";return it("Editar","action","editGoal")+it("Copiar","action","duplicateGoal")+it(g.archived?"Reativar":"Arquivar","action",g.archived?"restoreGoal":"archiveGoal")+it("Excluir","action","deleteGoal","",true)+(!g.archived&&C.state.primaryGoalId!==id?sep+it("Definir como principal","action","makePrimary"):"");}
 if(kind==="entry"){
  const x=planner().entries.find(x=>x.id===id);if(!x)return "";
  const dated='data-date="'+a(x.date)+'"';
  return it("Editar","s2","editEntry",dated)+it("Copiar","org","copyEntry")+it(x.archivedAt?"Reativar":"Arquivar","s2","archiveEntry")+it("Excluir","s2","deleteEntry",dated,true)+sep+it("Histórico","org","history")+it(planner().registryPinned?.[id]?"Retirar destaque":"Destacar","org","pin");
 }
 if(kind==="block"){const x=planner().blocks.find(x=>x.id===id);return x?it("Editar","s2","editBlock")+it("Copiar","s2","duplicateBlock")+it(x.archived?"Reativar":"Arquivar","s2","archiveBlock")+it("Excluir","s2","deleteBlock","",true)+sep+it("Ver atividades","org","blockEntries"):"";}
 if(kind==="folder"){const x=folders().find(f=>f.id===id);if(!x)return "";const list=folders(),i=list.findIndex(f=>f.id===id);return it("Renomear","org","renameFolder")+it("Copiar","org","copyFolder")+it(x.archived?"Restaurar":"Arquivar","org","archiveFolder")+it("Excluir","org","deleteFolder","",true)+sep+group("Consultar",it("Planejamento","org","folderPlanner")+it("Estatísticas","org","folderStats"))+group("Organizar",(i>0?it("Mover para cima","org","orderFolder",'data-step="-1"'):"")+(i<list.length-1?it("Mover para baixo","org","orderFolder",'data-step="1"'):""));}
 if(kind==="cycle"){const x=db().cycles.find(x=>x.id===id);if(!x)return "";const list=S.orgCycles(folderOf(x)),i=list.findIndex(c=>c.id===id);return it("Editar","s3","editCycle")+it("Copiar","org","copyCycle")+it(x.archived&&!x.paused?"Reativar":"Arquivar","org","cycleState",'data-state="'+(x.archived&&!x.paused?"active":"archived")+'"')+it("Excluir","s3","deleteCycle","",true)+sep+group("Organizar",(folders().length?it("Mover para…","org","moveCycle"):"")+(i>0?it("Mover para cima","org","orderCycle",'data-step="-1"'):"")+(i<list.length-1?it("Mover para baixo","org","orderCycle",'data-step="1"'):""))+group("Estudos",it("Sequência e histórico","s3","selectCycle")+(!x.archived?it("Planejar sessões","s3","planForCycle",'data-cycle="'+a(id)+'"'):"")+(x.archived&&!x.paused?"":it(x.paused?"Reativar":"Pausar","org","cycleState",'data-state="'+(x.paused?"active":"paused")+'"')));}
 if(kind==="subject"){const x=db().subjects.find(x=>x.id===id);if(!x)return "";const list=db().subjects.filter(q=>q.cycleId===x.cycleId).sort((a,b)=>a.order-b.order),i=list.findIndex(q=>q.id===id);return it("Editar","s3","editSubject")+it("Copiar","org","copySubject")+it(x.archived?"Restaurar":"Arquivar","s3","archiveSubject")+it("Excluir","s3","deleteSubject","",true)+(!x.archived?sep+group("Sequência",(i>0?it("Subir","s3","moveSubject",'data-move="-1"'):"")+(i>=0&&i<list.length-1?it("Descer","s3","moveSubject",'data-move="1"'):"")+(!x.paused?it("Definir como próxima","s3","chooseNext"):"")+it(x.paused?"Reativar":"Pausar","s3",x.paused?"resumeSubject":"pauseSubject")):"");}
 if(kind==="topic")return it("Editar","s3","editTopic")+it("Copiar","org","copyTopic")+it("Excluir","s3","deleteTopic","",true);
 if(kind==="method"){const x=db().methods.find(x=>x.id===id);return x?it("Editar","s3","editMethod")+it("Copiar","s3","copyMethod")+it(x.archived?"Reativar":"Arquivar","s3","archiveMethod")+it("Excluir","s3","deleteMethod","",true):"";}
 return "";
}
function closeMenu(restore=false){
 const n=document.getElementById("org-context");if(!n)return false;n.remove();if(restore&&contextTarget?.isConnected)contextTarget.focus();contextTarget=null;return true;
}
function openMenu(kind,id,anchor,point){
 closeMenu();const html=menuMarkup(kind,id);if(!html)return;
 const n=document.createElement("div");n.id="org-context";n.className="agenda-context org-context orb-menu-popup";n.setAttribute("data-orb-compact","");n.setAttribute("role","group");n.setAttribute("aria-label","Opções");n.innerHTML=html;document.body.append(n);contextTarget=anchor;
 if(anchor.matches?.("[data-org=menu]"))anchor.removeAttribute?.("title");const r=anchor.getBoundingClientRect(),p=point||{x:r.left,y:r.bottom};n.style.left=Math.max(8,Math.min(p.x,window.innerWidth-n.offsetWidth-8))+"px";n.style.top=Math.max(8,Math.min(p.y,window.innerHeight-n.offsetHeight-8))+"px";n.querySelector("button")?.focus();
}
function copyModal(id){
 const x=planner().entries.find(x=>x.id===id);if(!x)return;
 C.openModal("Copiar atividade",'<form id="org-copy-form" class="section-stack" data-id="'+a(id)+'"><strong>'+e(x.title)+'</strong><div class="field"><label for="org-copy-date">Data de destino</label><input id="org-copy-date" type="date" name="date" min="'+a(day())+'" value="'+a(day())+'" required></div>'+(x.type==="habit"&&x.recurrence?.kind!=="none"?'<label class="checkline"><input type="checkbox" name="repeat"> Manter repetição</label>':"")+'<div class="modal-footer"><button type="button" data-action="closeModal" class="btn ghost">Cancelar</button><button type="submit" class="btn primary">Copiar</button></div></form>');
}
function historyModal(id){
 const x=A.registry().find(x=>x.id===id);if(!x)return;
 C.openModal(x.title,'<div class="section-stack org-history"><small>Criada: '+e(short(x.created))+'</small><div class="org-scroll">'+(x.occurrences.length?x.occurrences.map(o=>'<div class="org-row"><strong>'+e(short(o.date))+'</strong><small>'+e(states[o.status]||"Sem registro")+'</small></div>').join(""):'<p class="note">Sem registros de execução.</p>')+'</div></div>');
}
function setPins(ids,value){
 const p=planner(),old=p.registryPinned;const valid=new Set(p.entries.map(x=>x.id)),next={...(old||{})};
 for(const id of ids)if(valid.has(id))next[id]=!!value;
 p.registryPinned=next;if(C.save()===false){if(old===undefined)delete p.registryPinned;else p.registryPinned=old;throw Error("Não foi possível salvar.");}
}
function blockEntries(id){
 const first=planner().entries.find(x=>x.blockId===id&&!x.archivedAt)||planner().entries.find(x=>x.blockId===id);
 category=first?.type||"focus";const s=ui.activity;Object.assign(s,defaults(),{block:id,filters:true,archive:"all"});selection.clear();selecting=false;C.render();
}
function orgForm(title,body,act,id="",label="Salvar"){
 C.openModal(title,'<form id="org-study-form" class="section-stack" data-act="'+a(act)+'" data-id="'+a(id)+'">'+body+'<div class="modal-footer"><button type="button" class="btn ghost" data-action="closeModal">Cancelar</button><button type="submit" class="btn primary">'+e(label)+'</button></div></form>');
}
function folderOptions(value=""){return opts([["","Sem pasta"],...folders().map(f=>[f.id,f.title+(f.archived?" · Arquivada":"")])],value);}
function folderForm(id=""){const f=folders().find(x=>x.id===id);orgForm(f?"Renomear pasta":"Nova pasta",'<div class="field"><label for="org-folder-name">Nome</label><input id="org-folder-name" name="title" maxlength="100" required value="'+a(f?.title||"")+'"></div>',"saveFolder",id);}
function moveForm(id,copy=false){const c=db().cycles.find(x=>x.id===id);if(!c)return;orgForm(copy?"Copiar ciclo":"Mover ciclo",'<div class="field"><label for="org-folder-dest">Destino</label><select id="org-folder-dest" name="dest">'+folderOptions(folderOf(c))+'</select></div>'+ (copy?'<p class="note">Copia matérias, assuntos e configurações, sem sessões ou histórico.</p>':""),copy?"copyCycle":"moveCycle",id,copy?"Copiar":"Mover");}
function selectFolder(id){folderId=id;cycleId="";subjectId="";ui.study.q="";const f=folders().find(f=>f.id===id);if(f?.archived)ui.study.archive="all";C.render();}
function commitStudy(){if(C.save()===false)throw Error("Não foi possível salvar. Confira o armazenamento.");C.render();}
function orderStudy(kind,id,step){const list=kind==="folder"?folders():S.orgCycles(folderOf(db().cycles.find(c=>c.id===id)));const i=list.findIndex(x=>x.id===id),j=i+step;if(i<0||j<0||j>=list.length)return;const rest=list.filter(x=>x.id!==id);const before=rest[j]?.id||"";S.structureTransaction(()=>{if(kind==="folder")S.moveFolder(id,before);else S.moveCycle(id,folderOf(list[i]),before);});ui.study.sort="manual";C.render();}
document.addEventListener("click",ev=>{
 const b=ev.target.closest?.("[data-org]");
 if(!b){if(!ev.target.closest?.("#org-context"))closeMenu();return;}
 const act=b.dataset.org,s=currentState();if(!s)return;ev.preventDefault();
 if(act!=="menu")closeMenu();
 try{
  if(act==="category"){const block=ui.activity.block,archive=ui.activity.archive;category=b.dataset.type;Object.assign(ui.activity,defaults(),block!=="all"?{block,archive,filters:true}:{});selection.clear();selecting=false;C.render();}
  else if(act==="filters"){s.filters=!s.filters;const n=document.getElementById("org-filters");if(n)n.hidden=!s.filters;b.setAttribute("aria-expanded",String(s.filters));}
  else if(act==="clearFilters"){Object.assign(s,defaults(),{filters:true},viewMode==="study"?{sort:"manual"}:{});C.render();}
  else if(act==="page"){s.page+=Number(b.dataset.step);refresh();const n=document.querySelector("#org-results .org-scroll");if(n)n.scrollTop=0;}
  else if(act==="goalToggle"){const id=b.dataset.id;if(expandedGoals.has(id))expandedGoals.delete(id);else expandedGoals.add(id);refresh();Array.from(document.querySelectorAll(".profile-goal-toggle")).find(x=>x.dataset.id===id)?.focus({preventScroll:true});}
  else if(act==="menu")openMenu(b.dataset.kind,b.dataset.id,b);
  else if(act==="folderOpen")selectFolder(b.dataset.id);
  else if(act==="folderBack")selectFolder("");
  else if(act==="folderPlanner")S.openFolderPlanner(b.dataset.id);
  else if(act==="folderStats"){studyFilter.folder=S.rememberFolderFilter("stats",b.dataset.id);studyFilter.cycle="";studyFilter.q="";studyFilter.from="";studyFilter.to="";studyFilter.area="";studyFilter.group="cycles";studyFilter.filters=true;S.actions.studyStats();}
  else if(act==="locateCycle"){const c=db().cycles.find(x=>x.id===b.dataset.id);if(c){selectFolder(folderOf(c));cycleId=c.id;subjectId="";refresh();}}
  else if(act==="newFolder")folderForm();
  else if(act==="renameFolder")folderForm(b.dataset.id);
  else if(act==="archiveFolder"){S.archiveFolder(b.dataset.id);commitStudy();}
  else if(act==="deleteFolder"){const info=S.folderDeletionPreview(b.dataset.id),f=folders().find(x=>x.id===b.dataset.id);orgForm("Excluir pasta",'<strong>'+e(f?.title||"")+' · '+info.total+' ciclos</strong><div class="org-delete-options"><label class="checkline"><input type="radio" name="deleteMode" value="keep" checked> Excluir somente a pasta</label><small>Os ciclos ficam disponíveis fora dela.</small><label class="checkline"><input type="radio" name="deleteMode" value="all" '+(info.active?"disabled":"")+'> Excluir pasta e ciclos</label><small>'+(info.active?"Encerre o cronômetro antes de excluir os ciclos.":info.protected?info.protected+' ciclo(s) com registros ou vínculos serão arquivados; os demais serão excluídos.':"Remove a estrutura dos ciclos associados.")+'</small></div>',"deleteFolder",b.dataset.id,"Excluir");}
  else if(act==="copyFolder")orgForm("Copiar pasta",'<p class="note">Copia a estrutura dos ciclos, matérias e assuntos, sem sessões nem resultados.</p>',"copyFolder",b.dataset.id,"Copiar");
  else if(act==="moveCycle"||act==="copyCycle")moveForm(b.dataset.id,act==="copyCycle");
  else if(act==="orderFolder"||act==="orderCycle")orderStudy(act==="orderFolder"?"folder":"cycle",b.dataset.id,Number(b.dataset.step));
  else if(act==="cycleState"){S.setCycleState(b.dataset.id,b.dataset.state);commitStudy();}
  else if(act==="copyTopic"){const t=db().topics.find(q=>q.id===b.dataset.id);if(t)orgForm("Copiar assunto",'<div class="field"><label>Matéria de destino</label><select name="dest">'+opts(db().subjects.filter(s=>!s.archived).map(s=>[s.id,(db().cycles.find(c=>c.id===s.cycleId)?.title||"")+" · "+s.title]),t.subjectId)+'</select></div>',"copyTopic",t.id,"Copiar");}
  else if(act==="copySubject"){const x=db().subjects.find(q=>q.id===b.dataset.id);if(x)orgForm("Copiar matéria",'<div class="field"><label>Ciclo de destino</label><select name="dest">'+opts(db().cycles.map(c=>[c.id,c.title]),x.cycleId)+'</select></div>',"copySubject",x.id,"Copiar");}
  else if(act==="cycle"){cycleId=b.dataset.id;subjectId="";refresh();}
  else if(act==="subject"){subjectId=subjectId===b.dataset.id?"":b.dataset.id;refresh();}
  else if(act==="selectMode"){selecting=!selecting;selection.clear();C.render();}
  else if(act==="selectAll"){const list=queryRows(activityRows(),ui.activity).list,all=list.every(x=>selection.has(x.id));for(const x of list)all?selection.delete(x.id):selection.add(x.id);refresh();}
  else if(act==="pin"){setPins([b.dataset.id],!planner().registryPinned?.[b.dataset.id]);refresh();}
  else if(act==="batchPin"){setPins(selection,b.dataset.value==="true");selection.clear();selecting=false;C.render();}
  else if(act==="copyEntry")copyModal(b.dataset.id);
  else if(act==="history")historyModal(b.dataset.id);
  else if(act==="blockEntries")blockEntries(b.dataset.id);
 }catch(err){C.notify(err.message);}
});
function onFilter(ev){
 const t=ev.target,k=t?.dataset?.orgFilter,s=currentState();if(!s||!k||!(k in s))return;
 if(ev.type==="input"&&k!=="q"||ev.type==="change"&&k==="q")return;
 s[k]=t.value;s.page=0;selection.clear();refresh();
 const b=document.querySelector('[data-org="filters"]');if(b)b.dataset.filterActive=String(s.archive!=="active"||s.status!=="all"||s.priority!=="all"||s.block!=="all"||s.goal!=="all"||!!s.from||!!s.to||s.sort!==(viewMode==="study"?"manual":"recent"));
}
document.addEventListener("input",onFilter);
document.addEventListener("change",ev=>{onFilter(ev);const t=ev.target;if(t?.dataset?.orgSelect){t.checked?selection.add(t.dataset.orgSelect):selection.delete(t.dataset.orgSelect);refresh();}});
document.addEventListener("contextmenu",ev=>{if(!viewMode)return;const x=ev.target.closest?.("#org-results [data-kind][data-id]");if(!x)return;ev.preventDefault();openMenu(x.dataset.kind,x.dataset.id,x,{x:ev.clientX,y:ev.clientY});});
document.addEventListener("keydown",ev=>{
 if(C.handleCompactKey?.(ev))return;
 if(ev.key==="Escape"&&closeMenu(true)){ev.preventDefault();ev.stopImmediatePropagation();return;}
 if(!viewMode)return;
 const x=ev.target.closest?.("#org-results [data-kind][data-id]");if(x&&(ev.key==="ContextMenu"||ev.shiftKey&&ev.key==="F10")){ev.preventDefault();openMenu(x.dataset.kind,x.dataset.id,x);}
},true);
document.addEventListener("submit",ev=>{
 if(ev.target?.id!=="org-study-form")return;ev.preventDefault();
 try{const f=ev.target,fd=new FormData(f),id=f.dataset.id,act=f.dataset.act,dest=String(fd.get("dest")||"");
  if(act==="saveFolder")S.saveFolder(fd.get("title"),id);
  else if(act==="deleteFolder"){const undo=S.undoableStructure(()=>S.deleteFolder(id,fd.get("deleteMode")==="all"),"Pasta excluída.");if(folderId===id)folderId="";C.closeModal();C.render();undo.offer();return;}
  else if(act==="copyFolder")S.copyFolder(id);
  else if(act==="moveCycle"){S.structureTransaction(()=>S.moveCycle(id,dest));C.closeModal();C.render();return;}
  else if(act==="copyCycle")S.copyCycleStructure(id,dest);
  else if(act==="copySubject")S.copySubjectStructure(id,dest);
  else if(act==="copyTopic")S.copyTopicStructure(id,dest);
  else return;
  C.closeModal();commitStudy();
 }catch(err){C.notify(err.message);}
});
function dragDestination(ev){
 const el=ev.target.closest?.("#org-results [data-kind][data-id], #org-results [data-org-root-drop], #org-results [data-org-cycle-drop]");if(!el||!studyDrag)return null;
 const {kind,id}=studyDrag,t=el.dataset.kind,target=el.dataset.id;
 if(kind==="folder"&&t==="folder"&&id!==target)return {el,kind:"folder",before:target};
 if(kind==="cycle"){if(t==="folder")return {el,kind:"cycle",dest:target};if(t==="cycle"&&id!==target)return {el,kind:"cycle",dest:folderOf(db().cycles.find(x=>x.id===target)),before:target};if(el.dataset.orgRootDrop)return {el,kind:"cycle",dest:""};if(el.dataset.orgCycleDrop)return {el,kind:"cycle",dest:folderId};}
 if(kind==="subject"&&t==="subject"&&id!==target&&db().subjects.find(x=>x.id===id)?.cycleId===db().subjects.find(x=>x.id===target)?.cycleId)return {el,kind:"subject",before:target};
 return null;
}
// Resolve touch drops through the existing destination rules and transaction.
function mobileStudyDrop(source,target,commit=false){
 if(viewMode!=="study"||!source||!target||!source.isConnected||!target.isConnected)return null;
 const old=studyDrag;studyDrag={kind:source.dataset.kind,id:source.dataset.id};
 try{
  const d=dragDestination({target});if(!d)return null;
  if(!commit)return d.el;
  S.structureTransaction(()=>{if(d.kind==="folder")S.moveFolder(studyDrag.id,d.before);else if(d.kind==="cycle")S.moveCycle(studyDrag.id,d.dest,d.before);else S.reorderStudySubject(studyDrag.id,d.before);});
  ui.study.sort="manual";C.render();return true;
 }finally{studyDrag=old;}
}
function clearDrag(){studyDrag=null;for(const el of document.querySelectorAll?.(".org-drop-target")||[])el.classList.remove("org-drop-target");}
document.addEventListener("dragstart",ev=>{if(viewMode!=="study")return;const el=ev.target.closest?.("#org-results [draggable='true'][data-kind]");if(!el||!ev.dataTransfer)return;studyDrag={kind:el.dataset.kind,id:el.dataset.id};ev.dataTransfer.setData("application/x-orbita-study",studyDrag.id);ev.dataTransfer.effectAllowed="move";});
document.addEventListener("dragover",ev=>{const d=dragDestination(ev);if(!d)return;ev.preventDefault();ev.dataTransfer.dropEffect="move";for(const el of document.querySelectorAll(".org-drop-target"))if(el!==d.el)el.classList.remove("org-drop-target");d.el.classList.add("org-drop-target");});
document.addEventListener("drop",ev=>{const d=dragDestination(ev);if(!d)return;ev.preventDefault();try{S.structureTransaction(()=>{if(d.kind==="folder")S.moveFolder(studyDrag.id,d.before);else if(d.kind==="cycle")S.moveCycle(studyDrag.id,d.dest,d.before);else S.reorderStudySubject(studyDrag.id,d.before);});ui.study.sort="manual";clearDrag();C.render();}catch(err){clearDrag();C.notify(err.message);}});
document.addEventListener("dragend",clearDrag);
document.addEventListener("submit",ev=>{if(ev.target?.id!=="org-copy-form")return;ev.preventDefault();try{const fd=new FormData(ev.target);window.OrbitaStage2.inspect.copyToDate(ev.target.dataset.id,String(fd.get("date")),fd.has("repeat"));C.closeModal();C.render();C.notify("Atividade copiada.");}catch(err){C.notify(err.message);}});

function goalRows(){return C.state.goals.map(g=>({...g,created:date(g.createdAt),planned:g.deadline||"",completed:date(g.completedAt),completedDates:g.completedAt?[date(g.completedAt)]:[],status:g.completedAt?"done":"pending",searchText:[g.title,g.area,g.description].filter(Boolean).join(" ")}));}
const expandedGoals=new Set();
function goalContent(){
 const s=ui.goal,result=queryRows(goalRows(),s);
 return notice(result)+listPage(result.list,s,g=>{
  const open=expandedGoals.has(g.id),steps=Array.isArray(g.steps)?g.steps:[],done=steps.filter(x=>x.done).length,details=window.OrbitaStage6?.goalDetails;
  const toggle=details?'<button type="button" class="btn small ghost profile-goal-toggle" data-org="goalToggle" data-id="'+a(g.id)+'" aria-expanded="'+open+'" aria-controls="goal-details-'+a(g.id)+'">Etapas '+done+'/'+steps.length+' '+(open?'▴':'▾')+'</button>':"";
  return '<div class="profile-goal-item">'+row("goal",g,primary(g),e([g.area,g.deadline?"Até "+short(g.deadline):"",g.completedAt?"Concluído":"Em andamento",g.archived?"Arquivado":"",C.state.primaryGoalId===g.id?"Principal":""].filter(Boolean).join(" · ")),toggle)+(details?'<div id="goal-details-'+a(g.id)+'" '+(open?"":"hidden")+'>'+(open?details(g):"")+'</div>':"")+'</div>';
 });
}
function profileGoals(){
 const s=ui.goal,main=C.activeGoal();
 return '<section class="card org-panel"><div class="org-head"><h2>Objetivo principal</h2></div>'+(main?'<div class="hero-goal profile-primary-goal"><div class="orbital-icon">◎</div><div class="hero-content"><h2>'+e(main.title)+'</h2>'+(main.description?'<p class="kicker">'+e(main.description)+'</p>':"")+'</div></div>':'<p class="note">Nenhum objetivo principal definido.</p>')+'</section><section class="card org-panel profile-goals"><div class="org-head"><h2>Meus objetivos</h2><button class="btn primary" data-action="addGoal">+ Objetivo</button></div><div class="org-tools"><div class="field org-search"><input id="org-query" type="search" data-org-filter="q" aria-label="Pesquisar objetivos" placeholder="Pesquisar objetivos" value="'+a(s.q)+'"></div>'+icon("filter","Filtros","filters",'aria-expanded="'+s.filters+'"')+'</div><div class="org-filters" id="org-filters" '+(s.filters?"":"hidden")+'>'+select("Arquivo","archive",[["active","Ativos"],["archived","Arquivados"],["all","Todos"]],s)+select("Situação","status",[["all","Todas"],["pending","Em andamento"],["done","Concluídos"]],s)+select("Ordenação","sort",[["recent","Recentes"],["old","Antigos"],["alpha","A–Z"],["completed","Conclusão"]],s)+select("Data","dateKind",[["planned","Prazo"],["created","Criação"],["completed","Conclusão"]],s)+'<div class="field"><label>De</label><input type="date" data-org-filter="from" value="'+a(s.from)+'"></div><div class="field"><label>Até</label><input type="date" data-org-filter="to" value="'+a(s.to)+'"></div>'+btn("Limpar","clearFilters")+'</div><div id="org-results">'+goalContent()+'</div></section>';
}
const studyFilter={q:"",group:"disciplines",from:"",to:"",area:"",folder:S.readFolderFilter?.("stats")||"",cycle:"",sort:"minutes",filters:false};
const timerFilter={q:"",from:"",to:"",cycle:"",folder:S.readFolderFilter?.("timer")||"",discipline:"",limit:40,filters:false};
const dimensions=[["areas","Áreas"],["disciplines","Matérias"],["topics","Assuntos"],["methods","Modalidades"],["cycles","Ciclos"]];
const folderScope=scope=>scope==="study"?"stats":"timer";
function profileFolderField(scope,s){return folders().length?pfield(scope,"folder","Pasta",S.folderChoices(folderScope(scope)),s):"";}
function cleanProfileFolder(s){const scope=s===studyFilter?"stats":"timer",v=S.normalizedFolder?.(s.folder,scope)||"";if(v!==s.folder){s.folder=S.rememberFolderFilter(scope,v);s.cycle="";}if(s.cycle&&(!db().cycles.some(c=>c.id===s.cycle)||s.folder&&!S.inStudyFolder(s.cycle,s.folder)))s.cycle="";}
function profileFolderChip(scope,s){return s.folder?'<div class="org-folder-filter-chip"><span>'+e(S.folderChoices(folderScope(scope)).find(([id])=>id===s.folder)?.[1]||"")+'</span><button class="btn small ghost" data-profile-act="clearFolder" data-profile-scope="'+scope+'" aria-label="Limpar filtro de pasta">×</button></div>':"";}
function pfield(scope,k,label,choices,s){return '<div class="field"><label>'+e(label)+'</label><select data-profile-scope="'+scope+'" data-profile-filter="'+k+'">'+opts(choices,s[k])+'</select></div>';}
function pdates(scope,s){return ["from","to"].map((k,i)=>'<div class="field"><label>'+(i?"Até":"De")+'</label><input type="date" data-profile-scope="'+scope+'" data-profile-filter="'+k+'" value="'+a(s[k])+'"></div>').join("");}
function ptools(scope,s){return '<div class="org-tools"><div class="field org-search"><input type="search" data-profile-scope="'+scope+'" data-profile-filter="q" placeholder="Pesquisar" aria-label="Pesquisar" value="'+a(s.q)+'"></div><button class="btn small ghost org-icon" data-profile-act="filters" data-profile-scope="'+scope+'" aria-label="Filtros" title="Filtros" aria-expanded="'+s.filters+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="var(--surface2)"/><circle cx="15" cy="12" r="2" fill="var(--surface2)"/></svg></button></div>';}
function studyDuration(minutes){return C.hoursLabel(Number(minutes||0)/60);}
function profileStudiesResults(){
 const f=studyFilter;cleanProfileFolder(f);const v=S.summarize({from:f.from,to:f.to&&f.to<day()?f.to:day(),area:f.area,folder:f.folder,cycleId:f.cycle}),rows=Object.entries(v.groups[f.group==="cycles"&&folders().length?"cycleIdentities":f.group]||{}).map(([title,x])=>({title,...x})).filter(x=>x.recorded||x.completed),result=A.matchTextRows(rows,f.q,x=>[x.title,x.path].filter(Boolean).join(" "));
 const list=result.list.sort((x,y)=>f.sort==="alpha"?byName(x,y):f.sort==="completed"?y.completed-x.completed:y.minutes-x.minutes);
 const max=Math.max(1,...list.map(x=>x.minutes)),h=studyDuration;
 return '<div class="study-dashboard-grid">'+[['Horas reais',v.actualRecorded?h(v.actualMin):"—",v.actualRecorded+' sessões com tempo'],['Sessões concluídas',v.completed,''],['Média por dia de estudo',v.daysWithStudy?h(v.actualMin/v.daysWithStudy):"—",v.daysWithStudy+' dias']].map(([k,val,d])=>'<div class="study-stat"><span>'+e(k)+'</span><strong>'+e(val)+'</strong><small>'+e(d)+'</small></div>').join("")+'</div>'+notice(result)+'<div class="org-scroll profile-study-list">'+(list.length?list.map(x=>'<div class="org-row profile-study-row"><div class="org-row-main"><strong>'+e(x.title)+'</strong><small>'+(x.path?e(x.path)+' · ':'')+x.completed+' concluídas · '+x.recorded+' com tempo</small><div class="profile-meter"><i style="width:'+Math.min(100,100*x.minutes/max)+'%"></i></div></div><strong>'+e(x.recorded?h(x.minutes):"—")+'</strong></div>').join(""):'<p class="note org-empty">Nenhum registro para os filtros selecionados.</p>')+'</div><details class="evo-extra profile-study-plan"><summary>Planejamento de estudos</summary><div class="evo-rows"><div class="row-between evo-row"><span>Horas previstas</span><strong>'+e(h(v.plannedMin))+'</strong></div><div class="row-between evo-row"><span>Sessões concluídas / previstas</span><strong>'+v.completed+' / '+v.sessions+'</strong></div><div class="row-between evo-row"><span>Não realizadas</span><strong>'+v.notDone+'</strong></div></div></details>';
}
function profileStudies(){
 const s=studyFilter;cleanProfileFolder(s);if(!folders().length&&s.group==="folders")s.group="disciplines";const all=S.summarize({to:day()});
 return '<section class="card org-panel study-profile-panel"><div class="org-head"><h2>Estatísticas de estudo</h2></div><div class="org-tabs">'+[...dimensions,...(folders().length?[["folders","Pastas"]]:[])].map(([k,l])=>'<button class="btn small ghost" data-profile-act="group" data-value="'+k+'" aria-pressed="'+(s.group===k)+'">'+e(l)+'</button>').join("")+'</div>'+ptools("study",s)+profileFolderChip("study",s)+'<div class="org-filters" data-profile-panel="study" '+(s.filters?"":"hidden")+'>'+profileFolderField("study",s)+(folders().length?pfield("study","cycle","Ciclo",[["","Todos"],...db().cycles.filter(c=>S.inStudyFolder(c.id,s.folder)).map(c=>[c.id,c.title])],s):"")+pfield("study","area","Área",[["","Todas"],...Object.keys(all.groups.areas).map(x=>[x,x])],s)+pfield("study","sort","Ordenação",[["minutes","Tempo"],["completed","Conclusões"],["alpha","A–Z"]],s)+pdates("study",s)+'</div><div id="profile-study-results">'+profileStudiesResults()+'</div>'+(window.OrbitaStage4?.inspect?.correctionPanel?.()||"")+'</section>';
}
function profileTimer(){
 const s=timerFilter;cleanProfileFolder(s);const T=window.OrbitaStage7.inspect,rows=T.historyRows().filter(({x})=>!s.folder||S.inStudyFolder(x.cycleId,s.folder)),disc=[...new Set(rows.map(x=>x.x.discipline).filter(Boolean))],cycles=[...new Set(rows.map(x=>x.x.cycleId).filter(Boolean))];
 return '<div class="org-panel profile-timer"><h3>Histórico</h3>'+ptools("timer",s)+profileFolderChip("timer",s)+'<div class="org-filters" data-profile-panel="timer" '+(s.filters?"":"hidden")+'>'+profileFolderField("timer",s)+pfield("timer","cycle","Ciclo",[["","Todos"],...cycles.map(id=>[id,S.model.cycles.find(c=>c.id===id)?.title||"Ciclo arquivado"])],s)+pfield("timer","discipline","Matéria",[["","Todas"],...disc.map(x=>[x,x])],s)+pdates("timer",s)+'</div><div id="profile-timer-results">'+T.historyHtml(s)+'</div></div>';
}
function profileRefresh(scope){const n=document.getElementById("profile-"+scope+"-results");if(n)n.innerHTML=scope==="study"?profileStudiesResults():window.OrbitaStage7.inspect.historyHtml(timerFilter);}
function profileFilter(ev){
 const t=ev.target,k=t?.dataset?.profileFilter,scope=t?.dataset?.profileScope,s=scope==="study"?studyFilter:timerFilter;
 if(k&&k in s&&((k==="q"&&ev.type==="input")||(k!=="q"&&ev.type==="change"))){s[k]=t.value;if(scope==="timer")s.limit=40;if(k==="folder"){s.folder=S.rememberFolderFilter(scope==="study"?"stats":"timer",t.value);cleanProfileFolder(s);C.render();}else profileRefresh(scope);}
 const panel=t.closest?.(".s6-recommendations");if(!panel||!(t.hasAttribute?.("data-profile-tip-search")||t.hasAttribute?.("data-profile-tip-kind")))return;
 const q=panel.querySelector("[data-profile-tip-search]").value,kind=panel.querySelector("[data-profile-tip-kind]").value,rows=Array.from(panel.querySelectorAll(".s6-reco")),result=A.matchTextRows(rows.filter(x=>kind==="all"||x.dataset.recoKind===kind),q,x=>x.textContent);
 for(const row of rows)row.hidden=!result.list.includes(row);const empty=panel.querySelector("[data-tip-empty]");if(empty)empty.hidden=result.list.length>0;
}
document.addEventListener("input",profileFilter);
document.addEventListener("change",profileFilter);
document.addEventListener("click",ev=>{const b=ev.target.closest?.("[data-profile-act]");if(!b)return;ev.preventDefault();const scope=b.dataset.profileScope,s=scope==="study"?studyFilter:timerFilter;
 if(b.dataset.profileAct==="filters"){s.filters=!s.filters;const panel=document.querySelector('[data-profile-panel="'+scope+'"]');if(panel)panel.hidden=!s.filters;b.setAttribute("aria-expanded",String(s.filters));}
 else if(b.dataset.profileAct==="clearFolder"){s.folder=S.rememberFolderFilter(scope==="study"?"stats":"timer","");s.cycle="";C.render();}
 else if(b.dataset.profileAct==="group"){studyFilter.group=b.dataset.value;C.render();}
 else if(b.dataset.profileAct==="timerMore"){timerFilter.limit+=40;profileRefresh("timer");}
});
window.OrbitaOrganize={release:"20261201-v5-97-retificacao-estatisticas",decorate,profileGoals,profileStudies,profileTimer,mobileStudyDrop,dismissOverlay:()=>closeMenu(true),inspect:{queryRows,defaults,studyRows,setPins,goalRows,studyDuration}};
C.render();
})();
