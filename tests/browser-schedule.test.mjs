// Fluxo real de DOM/HTML5 no Chromium. Os testes de VM não executam validação nativa de formulários.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,stat} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {resolve,extname,sep} from "node:path";
import puppeteer from "puppeteer-core";

const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].map(name=>spawnSync("which",[name],{encoding:"utf8"})).find(r=>r.status===0)?.stdout.trim();
if(!chrome)throw Error("É necessário Chrome/Chromium para validar o clique real de salvamento.");
const root=resolve(new URL("../",import.meta.url).pathname);
const types={".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".html":"text/html; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webmanifest":"application/manifest+json"};
const server=createServer(async(req,res)=>{
 try{
  const path=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  // A conexão real com o Supabase não é necessária para verificar o formulário.
  if(path==="/stage5.js"){res.writeHead(200,{"Content-Type":"text/javascript"});return res.end("");}
  const dest=resolve(root,"."+path.replace(/\/$/,"/index.html"));
  if(!dest.startsWith(root+sep))throw Error("path invalid");
  const body=await readFile(dest);
  res.writeHead(200,{"Content-Type":types[extname(dest)]||"application/octet-stream"});
  res.end(body);
 }catch(err){res.writeHead(404);res.end(String(err));}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const address=server.address();
let browser;
try{
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 const page=await browser.newPage();
 const errors=[];
 page.on("pageerror",err=>errors.push(err.message));
 await page.goto("http://127.0.0.1:"+address.port+"/index.html#disponibilidade",{waitUntil:"load"});
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage6,{timeout:20000});
 await page.evaluate(()=>{const c=window.OrbitaCore;c.state.firstAccess=c.addDays(c.today(),-10);c.go("inicio");});
 const current=await page.evaluate(()=>window.OrbitaCore.today());
 const dateValue=()=>page.evaluate(()=>window.OrbitaCore.state.date);
 const dateDelta=n=>page.evaluate(({d,n})=>window.OrbitaCore.addDays(d,n),{d:current,n});
 const arrow=dir=>'.date-nav [data-action="'+dir+'Day"]';
 assert.ok(await page.$('.date-button[aria-current="date"] .is-today'));
 await page.click(arrow("next"));assert.equal(await dateValue(),await dateDelta(1));
 assert.equal(await page.$(".date-button .is-today"),null);
 await page.click(arrow("prev"));assert.equal(await dateValue(),current);
 async function holdArrow(dir,delta){
  const r=await page.$eval(arrow(dir),e=>{const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};});
  const target=await dateDelta(delta);
  await page.mouse.move(r.x,r.y);await page.mouse.down();
  await page.waitForFunction(({target,dir})=>dir==="next"?window.OrbitaCore.state.date>=target:window.OrbitaCore.state.date<=target,{timeout:5000}, {target,dir});
  await page.mouse.up();
  const stopped=await dateValue();await new Promise(r=>setTimeout(r,400));assert.equal(await dateValue(),stopped,"soltar interrompe a repetição");
 }
 await holdArrow("next",3);
 await holdArrow("prev",-2);
 await page.evaluate(()=>{const c=window.OrbitaCore;c.state.date=c.addDays(c.state.firstAccess,1);c.render();});
 await holdArrow("prev",-10);
 assert.equal(await dateValue(),await dateDelta(-10));
 await page.evaluate(()=>document.activeElement?.blur());
 await page.keyboard.press("h");assert.equal(await dateValue(),current);
 await page.evaluate(()=>{const c=window.OrbitaCore;c.state.availability.weekly[new Date().getDay()]={mode:"hours",hours:4};c.go("configuracoes");});
 await page.focus('[data-nav="configuracoes"]');await page.keyboard.press("i");await page.waitForSelector('.view[data-route="inicio"] .home-visibility-board');
 const focusEye='[data-s2="toggleDoneVisibility"][data-type="focus"]',taskEye='[data-s2="toggleDoneVisibility"][data-type="task"]';
 const opacity=selector=>page.$eval(selector,el=>Number(getComputedStyle(el).opacity));
 await page.mouse.move(1,1);await page.waitForFunction(sel=>Number(getComputedStyle(document.querySelector(sel)).opacity)===0,{},focusEye);
 await page.hover('.home-visibility-board:has([data-type="focus"]) h2');
 await page.waitForFunction(sel=>Number(getComputedStyle(document.querySelector(sel)).opacity)===1,{},focusEye);
 assert.equal(await opacity(taskEye),0);
 await page.mouse.move(1,1);await page.waitForFunction(sel=>Number(getComputedStyle(document.querySelector(sel)).opacity)===0,{},focusEye);
 await page.evaluate(()=>window.OrbitaCore.go("configuracoes"));
 await page.select("#setting-visibility-controls","always");
 await page.evaluate(()=>window.OrbitaCore.go("inicio"));
 await page.mouse.move(1,1);await page.waitForFunction(sel=>Number(getComputedStyle(document.querySelector(sel)).opacity)===1,{},focusEye);
 assert.equal(await opacity(taskEye),1);
 await page.evaluate(()=>{const c=window.OrbitaCore;c.state.settings.visibilityControls="hover";c.save();c.go("disponibilidade");});

 await page.waitForSelector('[data-s6="newBusy"]');
 await page.click('[data-s6="newBusy"]');
 await page.waitForSelector("#s6-busy-form");
 const initial=await page.evaluate(()=>{
  const form=document.getElementById("s6-busy-form");
  return {noValidate:form.noValidate,hiddenDateDisabled:document.getElementById("s6-busy-date").disabled};
 });
 assert.deepEqual(initial,{noValidate:true,hiddenDateDisabled:true},"não bloquear salvamento por data oculta");
 await page.$eval("#s6-busy-title",el=>{el.value="IFPB - ELETRÔNICA";el.dispatchEvent(new Event("input",{bubbles:true}));});
 await page.click('[data-s6="weekBusiness"]');
 await page.$eval("#s6-busy-start",el=>{el.value="18:20";el.dispatchEvent(new Event("input",{bubbles:true}));});
 await page.$eval("#s6-busy-end",el=>{el.value="21:30";el.dispatchEvent(new Event("input",{bubbles:true}));});
 const setup=await page.evaluate(()=>{
  const form=document.getElementById("s6-busy-form");
  const data=new FormData(form);
  return {valid:form.checkValidity(),weekdays:data.getAll("weekdays"),title:data.get("title"),start:data.get("start"),end:data.get("end")};
 });
 assert.equal(setup.valid,true);
 assert.equal(setup.weekdays.join(","),"1,2,3,4,5");
 await page.click('#s6-busy-form button[type="submit"]');
 console.log("BROWSER SUBMIT DIAGNOSTIC",JSON.stringify({details:await page.evaluate(()=>({
  modalOpen:!!document.getElementById("s6-busy-form"),
  errorMessage:document.getElementById("s6-form-error")?.textContent,
  toast:document.getElementById("toast")?.textContent,
  groups:window.OrbitaStage6?.inspect?.groupedWeekly?.().map(x=>({title:x.title,days:x.days}))||[],
  hasStorage:!!localStorage.getItem("orbita:stage1:v1"),
  route:document.getElementById("view")?.dataset?.route,
  validity:document.getElementById("s6-busy-form")?.checkValidity(),
  status:document.getElementById("storage-indicator")?.title
 })),errors}));
 await page.waitForFunction(()=>document.querySelector(".s6-busy-row")?.textContent.includes("IFPB - ELETRÔNICA"),{timeout:5000});
 assert.equal(await page.$eval(".s6-busy-row",el=>el.textContent.includes("Segunda a sexta")),true,"lista apresenta os cinco dias");
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem("orbita:stage1:v1")).extension.busyWeekly);
 assert.equal(stored.filter((a,i)=>i>=1&&i<=5).every(list=>list.some(x=>x.title==="IFPB - ELETRÔNICA")),true,"persistência real no navegador");
 assert.equal(stored[0].some(x=>x.title==="IFPB - ELETRÔNICA"),false);
 await page.reload({waitUntil:"load"});
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage6,{timeout:20000});
 await page.waitForFunction(()=>document.querySelector(".s6-busy-row")?.textContent.includes("IFPB - ELETRÔNICA"),{timeout:10000});
 await page.click('.s6-busy-row [data-s6="editBusy"]');
 await page.waitForSelector("#s6-busy-form");
 assert.equal(await page.$eval("#s6-busy-form",form=>new FormData(form).getAll("weekdays").join(",")),"1,2,3,4,5");
 await page.click("#s6-busy-advanced > summary");
 await page.click('[data-s6="addBusyException"]');
 const exceptionDate=await page.evaluate(()=>window.OrbitaCore.addDays(window.OrbitaCore.today(),2));
 await page.$eval('[name="ruleFrom"]',(el,date)=>{el.value=date;el.dispatchEvent(new Event("input",{bubbles:true}));},exceptionDate);
 await page.$eval('[name="ruleTo"]',(el,date)=>{el.value=date;el.dispatchEvent(new Event("input",{bubbles:true}));},exceptionDate);
 await page.click('#s6-busy-form button[type="submit"]');
 await page.waitForFunction(()=>!document.getElementById("s6-busy-form"));
 assert.equal(await page.evaluate(date=>window.OrbitaStage6.inspect.occupied(date).some(x=>x.title==="IFPB - ELETRÔNICA"),exceptionDate),false);
 await page.click('.s6-busy-row [data-s6="editBusy"]');
 await page.waitForSelector("#s6-busy-form");
 await page.click("#s6-busy-advanced > summary");
 assert.equal(await page.$eval('[name="ruleFrom"]',el=>el.value),exceptionDate);


 // Regressão visual: ações de modalidades com texto não podem sobrepor-se.
 await page.evaluate(()=>{
  window.OrbitaCore.closeModal();
  const methods=window.OrbitaStage3.inspect.model.methods;
  methods.splice(0,methods.length,
   {id:"m1",title:"ESTUDO PASSIVO",description:""},
   {id:"m2",title:"REVISÃO ATIVA",description:""},
   {id:"m3",title:"QUESTÕES",description:""},
   {id:"m4",title:"EXERCÍCIOS",description:""});
  window.OrbitaCore.go("organizar");
 });
 await page.waitForSelector('[data-s3="openMethods"]');
 await page.click('[data-s3="openMethods"]');
 await page.waitForSelector(".study-method-row");
 async function verifyMethods(width){
  await page.setViewport({width,height:850,deviceScaleFactor:1});
  const measurements=await page.evaluate(()=>{
   const rows=[...document.querySelectorAll(".study-method-row")];
   return rows.map(row=>{
    const parent=row.getBoundingClientRect();
    const buttons=[...row.querySelectorAll(".study-method-actions .btn")];
    const rects=buttons.map(btn=>btn.getBoundingClientRect());
    const overlap=rects.some((a,i)=>rects.slice(i+1).some(b=>
      Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
      Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1
    ));
    return {count:buttons.length,overlap,clipped:rects.some(r=>r.left<parent.left-1||r.right>parent.right+1||r.top<parent.top-1||r.bottom>parent.bottom+1),labels:buttons.map(x=>x.textContent.trim()),width:parent.width};
   });
  });
  assert.equal(measurements.length,4,"deve haver quatro modalidades");
  for(const row of measurements){
   assert.equal(row.count,4,"quatro ações por modalidade com "+width+"px");
   assert.equal(row.overlap,false,"nenhuma sobreposição com "+width+"px: "+JSON.stringify(row));
   assert.equal(row.clipped,false,"ações contidas na linha com "+width+"px: "+JSON.stringify(row));
   assert.equal(row.labels.join(","),"Editar,Copiar,Arquivar,Excluir");
  }
 }
 await verifyMethods(1440);
 await verifyMethods(900);
 await verifyMethods(390);
 console.log("Chromium: botões de modalidades sem sobreposição em 1440, 900 e 390px.");

 // Agendamento em lote e execução diária: validar ações no browser real.
 const testCycle=await page.evaluate(()=>{
  const C=window.OrbitaCore,T=window.OrbitaStage3.inspect;
  for(let i=0;i<7;i++)C.state.availability.weekly[i]={mode:"hours",hours:8};
  const cycle=T.saveCycle({title:"Meu ciclo ENEM",area:"ENEM",defaultMin:90});
  T.saveSubject({cycleId:cycle.id,title:"Matemática",targetSessions:3});
  T.saveSubject({cycleId:cycle.id,title:"Física",targetSessions:1});
  C.save();T.actions.backStudies();C.go("estudos");return cycle.id;
 });
 await page.waitForSelector('[data-s3="openPlanner"]');
 await page.click('[data-s3="openPlanner"]');
 await page.waitForSelector('[data-s3="planBatch"]');
 await page.click('[data-s3="planBatch"]');
 await page.waitForSelector("#s3-batch");
 await page.$eval('#s3-batch [name="cycleId"]',(el,id)=>{el.value=id},testCycle);
 await page.$eval('#s3-batch [name="toDate"]',(el)=>{el.value=document.querySelector('#s3-batch [name="fromDate"]').value});
 await page.$eval('#s3-batch [name="count"]',el=>{el.value="3"});
 await page.$eval('#s3-batch [name="plannedMin"]',el=>{el.value="90"});
 await page.$eval('#s3-batch [name="onlyAvailable"]',el=>{el.checked=true});
 await page.click('#s3-batch [type="submit"]');
 await page.waitForFunction(()=>!document.querySelector("#s3-batch"),{timeout:5000});
 let state=await page.evaluate(id=>{
  const C=window.OrbitaCore,T=window.OrbitaStage3.inspect;
  const sessions=T.model.sessions.filter(x=>x.cycleId===id&&x.date===C.state.date);
  return {sessions:sessions.length,minutes:T.loadFor(C.state.date).studyPlanned,curr:T.cycleState(T.cycle(id)).title};
 },testCycle);
 assert.equal(state.sessions,3,"três sessões foram criadas pelo formulário em lote");
 assert.equal(state.minutes,270,"três sessões somam 4h30");
 assert.equal(state.curr,"Matemática");
 await page.evaluate(()=>window.OrbitaCore.go("inicio"));
 await page.waitForSelector(".study-daily-entry");
 assert.equal(await page.evaluate(()=>document.querySelectorAll(".study-daily-entry").length),3);

 const sessionView=await page.evaluate(()=>({
  titles:[...document.querySelectorAll(".study-daily-entry .study-daily-number")].map(e=>e.getAttribute("aria-label").split(" · ")[0]),
  subjects:[...document.querySelectorAll(".study-daily-entry .study-daily-subject")].map(e=>e.textContent.trim()),
  progressBars:document.querySelectorAll(".study-session-progress").length,
  oldRails:document.querySelectorAll(".study-daily-track").length
 }));
 assert.deepEqual(sessionView.titles,["Sessão 1","Sessão 2","Sessão 3"],"o cartão destaca a sessão e sua ordem");
 assert.ok(sessionView.subjects.every(x=>x.includes("Matemática")),"matéria mantida como contexto");
 assert.equal(sessionView.progressBars,1,"progresso compacto por ciclo");
 assert.equal(sessionView.oldRails,0,"não duplicar matérias em trilha enorme");
 assert.ok(await page.$eval('.study-daily-summary',el=>["Planejadas","Concluídas","Parciais","Não realizadas","Registrado"].every(x=>el.textContent.includes(x))));
 assert.ok(await page.$eval('.study-daily-entry [data-s3="quickDone"]',el=>el.textContent.includes("Concluir")));
 assert.ok(await page.$eval('.study-daily-entry [data-s3="recordSession"]',el=>el.textContent.includes("Registrar")));
 // Mural: um único elemento móvel, controles mínimos e crescimento pela esquerda.
 await page.setViewport({width:1180,height:850,deviceScaleFactor:1});
 await page.click('.s8-trigger');
 await page.waitForSelector('#s8-panel');
 assert.equal(await page.$('.s8-trigger'),null,"ícone desaparece quando painel está aberto");
 assert.equal(await page.evaluate(()=>document.querySelectorAll('.s8-head-tools button').length),4);
 await page.evaluate(()=>{
  const R=window.OrbitaStage8.inspect;
  Object.assign(R.layout,{width:250,height:260,panelX:300,panelY:120,locked:false});
  window.OrbitaCore.render();
 });
 const getPanel=()=>page.$eval('#s8-panel',el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height,right:r.right};});
 const oldPanel=await getPanel();
 const handle=await page.$eval('.s8-edge-w',el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};});
 await page.mouse.move(handle.x,handle.y);await page.mouse.down();await page.mouse.move(handle.x-80,handle.y,{steps:8});await page.mouse.up();
 const bigger=await getPanel();
 assert.ok(bigger.width>=oldPanel.width+70,"redimensionamento esquerdo real no Chromium");
 assert.ok(Math.abs(bigger.right-oldPanel.right)<2,"borda oposta estável");
 const header=await page.$eval('[data-s8="movePanel"]',el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};});
 await page.mouse.move(header.x,header.y);await page.mouse.down();await page.mouse.move(header.x+35,header.y+45,{steps:8});await page.mouse.up();
 const moved=await getPanel();
 assert.ok(moved.left>bigger.left+25&&moved.top>bigger.top+35,"o painel inteiro se move");
 await page.$eval('#s8-zoom-slider',el=>{el.value="75";el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));});
 assert.equal(await page.evaluate(()=>window.OrbitaStage8.inspect.layout.zoom),75);

 await page.evaluate(()=>{const R=window.OrbitaStage8.inspect;R.saveNote({get:k=>({title:"Teste de mural",description:"Observação de teste",priority:"medium",linkScope:"none"}[k]??null)});});
 await page.click('[data-s8="selectMode"]');
 await page.click('.s8-note-title');
 assert.ok(await page.$('.s8-selected'));
 assert.equal(await page.$('.s8-select-note'),null);
 await page.click('[data-s8="selectMode"]');
 await page.click('.s8-fold');
 assert.ok(await page.$('.s8-observation'));
 await page.click('.s8-note [data-s8="noteMenu"].s8-mini');
 await page.waitForSelector('#s8-context');
 assert.ok(await page.$('#s8-context [data-s8="edit"]'));
 await page.keyboard.press("Escape");
 await page.click('[data-s8="close"]');
 await page.waitForSelector('.s8-trigger');
 assert.equal(await page.$('#s8-panel'),null,"fechar restaura apenas o ícone");
 await page.setViewport({width:390,height:850,deviceScaleFactor:1});


 for(let i=0;i<3;i++){
  await page.click('.study-daily-entry:nth-child('+(i+1)+') [data-s3="quickDone"]');
  await page.waitForFunction((n)=>[...document.querySelectorAll('.study-daily-entry.is-done')].length===n,{timeout:5000},i+1);
 }
 state=await page.evaluate(id=>{
  const T=window.OrbitaStage3.inspect;
  return {next:T.cycleState(T.cycle(id)).title,done:T.model.sessions.filter(x=>x.cycleId===id&&x.status==="done").length};
 },testCycle);
 assert.equal(state.done,3);
 assert.equal(state.next,"Física","concluir última sessão na tela inicial avança a matéria");
 await page.click('.study-daily-entry:nth-child(3) [data-s3="quickDone"]');
 await page.waitForFunction(()=>document.querySelectorAll(".study-daily-entry.is-done").length===2,{timeout:5000});
 assert.equal(await page.evaluate(id=>{
  const T=window.OrbitaStage3.inspect;return T.cycleState(T.cycle(id)).title;
 },testCycle),"Matemática","desfazer última conclusão reabre etapa anterior");

 await page.evaluate(()=>window.OrbitaCore.go("planejamento"));
 await page.waitForSelector(".day-tile.selected .day-meta");
 assert.match(await page.$eval(".day-tile.selected .day-meta",el=>el.textContent),/3 est\./,"calendário semanal conta sessões");
 await page.select('[data-agenda-view]',"month");
 await page.waitForSelector(".month-day.selected");
 assert.match(await page.$eval(".month-day.selected span",el=>el.textContent),/3 ses\./,"calendário mensal conta sessões");
 await page.evaluate(()=>window.OrbitaCore.go("inicio"));

 console.log("Chromium: planejamento 3x90min, três conclusões no Início, avanço e desfazer passaram.");

 // Nova agenda real: cadastro de assunto, planejamento por seleção e cópia de semana.
 await page.evaluate(()=>window.OrbitaStage3.inspect.actions.openPlanner());
 await page.waitForSelector(".study-plan-week");
 assert.equal(await page.evaluate(()=>document.querySelectorAll('.study-plan-day').length),7);
 assert.equal(await page.evaluate(()=>document.querySelectorAll('[data-s3="quickDone"],[data-s3="recordSession"]').length),0,
  "as telas de planejamento não podem executar sessões");
 await page.click('[data-s3="openLibrary"]');
 await page.waitForSelector(".study-library-section");
 const physicsId=await page.evaluate(id=>{
  const T=window.OrbitaStage3.inspect;
  return T.model.subjects.find(x=>x.cycleId===id&&x.title==="Física").id;
 },testCycle);
 await page.click('[data-s3="newTopic"][data-subject="'+physicsId+'"]');
 await page.waitForSelector("#s3-topic");
 await page.$eval('#s3-topic [name="title"]',el=>{el.value="Cinemática"});
 await page.click('#s3-topic [type="submit"]');
 await page.waitForFunction(()=>!document.querySelector("#s3-topic"));
 assert.equal(await page.evaluate(()=>window.OrbitaStage3.inspect.model.topics.some(x=>x.title==="Cinemática")),true);
 await page.click('[data-s3="openPlanner"]');
 await page.waitForSelector(".study-plan-week");
 // Layout regressivo: impedir nova página sem os estilos correspondentes.
 for(const [width,columns] of [[1796,3],[1180,2],[390,1]]){
  await page.setViewport({width,height:850,deviceScaleFactor:1});
  const visual=await page.evaluate(()=>{
   const grid=document.querySelector(".study-plan-week");
   const day=document.querySelector(".study-plan-day");
   const nav=document.querySelector(".study-plan-toolbar");
   const title=document.querySelector(".study-plan-day-title");
   const rect=grid.getBoundingClientRect();
   const dayStyle=getComputedStyle(day),gridStyle=getComputedStyle(grid);
   const firstTwo=[...grid.children].slice(0,2).map(x=>x.getBoundingClientRect());
   return {columns:gridStyle.gridTemplateColumns.split(" ").filter(Boolean).length,
    display:gridStyle.display,cardDisplay:dayStyle.display,cardRadius:dayStyle.borderRadius,
    cardBackground:dayStyle.backgroundColor,titleColor:getComputedStyle(title).color,
    toolbarDisplay:getComputedStyle(nav).display,width:rect.width,scrollWidth:grid.scrollWidth,
    cardWidth:firstTwo[0]?.width||0};
  });
  assert.equal(visual.display,"grid","estilo da grade semanal carregado com "+width+"px");
  assert.equal(visual.columns,columns,"colunas adaptativas em "+width+"px: "+JSON.stringify(visual));
  assert.equal(visual.cardDisplay,"flex","dias renderizados como cartões");
  assert.ok(parseFloat(visual.cardRadius)>=12,"cartões com bordas");
  assert.equal(visual.toolbarDisplay,"flex","barra de ações organizada");
  assert.ok(visual.cardWidth>180,"cartões legíveis e sem compressão");
  assert.ok(visual.scrollWidth<=visual.width+2,"grade sem transbordamento horizontal");
 }
 await page.setViewport({width:1180,height:850,deviceScaleFactor:1});
 await page.click('.study-plan-day.is-today [data-s3="planAdd"]');
 await page.waitForSelector("#s3-quick");
 await page.$eval('#s3-quick [name="cycleId"]',(el,id)=>{el.value=id;el.dispatchEvent(new Event("change",{bubbles:true}));},testCycle);
 await page.$eval('#s3-quick [name="mode"]',el=>{el.value="specific";el.dispatchEvent(new Event("change",{bubbles:true}));});
 await page.$eval('#s3-quick [name="subjectId"]',(el,id)=>{el.value=id;el.dispatchEvent(new Event("change",{bubbles:true}));},physicsId);
 const topicId=await page.evaluate(()=>window.OrbitaStage3.inspect.model.topics.find(x=>x.title==="Cinemática").id);
 await page.$eval('#s3-quick [name="topicId"]',(el,id)=>{el.value=id},topicId);
 await page.$eval('#s3-quick [name="plannedMin"]',el=>{el.value="45"});
 const quickData=await page.$eval("#s3-quick",el=>Object.fromEntries(new FormData(el).entries()));
 assert.equal(quickData.mode,"specific");
 assert.equal(quickData.subjectId,physicsId);
 assert.equal(quickData.topicId,topicId);
 await page.click('#s3-quick [type="submit"]');
 await page.waitForFunction(()=>!document.querySelector("#s3-quick"),{timeout:5000});
 const planned=await page.evaluate(id=>{
  const C=window.OrbitaCore,T=window.OrbitaStage3.inspect;
  const entries=T.model.sessions.filter(x=>x.cycleId===id&&x.date===C.state.date);
  return {count:entries.length,minutes:T.loadFor(C.state.date).studyPlanned,
   specific:entries.find(x=>x.subjectId===T.model.subjects.find(y=>y.title==="Física"&&y.cycleId===id)?.id&&x.kind==="reinforcement")?.id,
   next:T.cycleState(T.cycle(id)).title};
 },testCycle);
 assert.equal(planned.count,4,"nova sessão específica entra na agenda");
 assert.equal(planned.minutes,315,"três sessões de 90min mais 45min");
 assert.ok(planned.specific,"seleção por matéria salvou o vínculo");
 assert.equal(planned.next,"Matemática","exceção específica não avança o ciclo");
 assert.equal(await page.evaluate(()=>document.querySelectorAll(".study-plan-item").length>=4),true);

 assert.ok(await page.evaluate(()=>[...document.querySelectorAll(".study-plan-item-body > strong")].every(x=>/^Sessão \d+$/.test(x.textContent.trim()))),"planejamento destaca sessão, não matéria");
 const previewText=await page.$eval(".study-plan-preview",el=>el.textContent);
 assert.match(previewText,/Sessão 1/,"prévia também enumera sessões");
 assert.match(previewText,/Matemática|Física/,"conteúdo de cada sessão permanece visível");
 assert.equal(await page.evaluate(()=>[...document.querySelectorAll(".study-plan-status")].some(x=>x.textContent.trim()==="Avulsa")),false,"sessões do ciclo não são rotuladas como avulsas");

 await page.click('[data-plan-id="'+planned.specific+'"] .study-plan-more > summary');
 await page.click('[data-plan-id="'+planned.specific+'"] [data-s3="planDuplicate"]');
 assert.equal(await page.evaluate(id=>window.OrbitaStage3.inspect.model.sessions.filter(x=>x.cycleId===id&&x.status==="pending").length>=3,testCycle),true);
 await page.click('[data-s3="planUndo"]');
 assert.equal(await page.evaluate(id=>{
  const C=window.OrbitaCore,T=window.OrbitaStage3.inspect;
  return T.model.sessions.filter(x=>x.cycleId===id&&x.date===C.state.date).length;
 },testCycle),4,"desfazer duplicação reverte mudança");
 await page.click('[data-s3="planCopyWeek"]');
 await page.waitForSelector("#s3-plan-copy");
 await page.click('#s3-plan-copy [type="submit"]');
 await page.waitForFunction(()=>!document.querySelector("#s3-plan-copy"),{timeout:5000});
 assert.ok(await page.evaluate(id=>{
  const C=window.OrbitaCore,T=window.OrbitaStage3.inspect;
  const future=C.addDays(C.state.date,7);
  return T.model.sessions.some(x=>x.cycleId===id&&x.date===future&&x.status==="pending"&&x.actualMin===null);
 },testCycle),"cópia semanal não herda conclusão nem tempo estudado");
 await page.setViewport({width:390,height:860,deviceScaleFactor:1});
 assert.equal(await page.$eval(".study-plan-week",el=>getComputedStyle(el).gridTemplateColumns.split(" ").length),1,"no celular exibir um dia por coluna");
 assert.equal(await page.evaluate(()=>document.querySelectorAll('[data-s3="quickDone"],[data-s3="recordSession"]').length),0);
 console.log("Chromium: layout adaptativo 3/2/1 colunas, cards estilizados e botões agrupados passaram.");
 console.log("Chromium: Biblioteca, cadastro de assunto, sessão por seleção, duplicação/desfazer e cópia semanal passaram.");



 // Prioridades das tarefas secundárias: rótulo, cores e conclusão inalterada.
 await page.evaluate(()=>{
  const C=window.OrbitaCore,S=window.OrbitaStage2.inspect,date=C.state.date;
  for(const [key,label] of [["high","Alta"],["medium","Média"],["low","Baixa"]]){
   S.model.entries.push({
    id:"browser-priority-"+key,type:"task",title:"Tarefa "+label,date,
    createdAt:new Date().toISOString(),blockId:"",priority:key,
    goalId:"",startTime:"",estimatedMin:15,dueDate:"",
    recurrence:{kind:"none"},archivedAt:"",origin:null
   });
  }
  C.save();C.go("inicio");
 });
 await page.waitForSelector(".task-priority-high");
 const priorityBadges=await page.evaluate(()=>{
  return [...document.querySelectorAll(".task-priority")].map(el=>({
   label:el.textContent.trim(),
   color:getComputedStyle(el).color,
   dot:getComputedStyle(el.querySelector(".task-priority-dot")).backgroundColor,
   inTask:!!el.closest(".task-row"),
   title:el.getAttribute("title")
  }));
 });
 assert.equal(priorityBadges.length,3,"somente as três tarefas exibem prioridade");
 assert.deepEqual(priorityBadges.map(x=>x.label),["Alta","Média","Baixa"],"prioridades ordenadas e legíveis");
 assert.equal(new Set(priorityBadges.map(x=>x.color)).size,3,"baixa, média e alta têm cores distintas");
 assert.ok(priorityBadges.every(x=>x.inTask&&x.dot===x.color&&x.title==="Prioridade "+x.label),"cor, texto e dica acessível são consistentes");
 await page.click(".task-row:has(.task-priority-high) [data-s2='status'][data-value='done']");
 await page.waitForFunction(()=>document.querySelector(".task-priority-high")?.closest(".task-row")?.classList.contains("task-done"));
 assert.equal(await page.evaluate(()=>document.querySelector(".task-priority-high")?.closest(".task-row")?.querySelector("[data-value='pending']")!=null),true,"conclusão continua reversível");
 await page.click(".task-row:has(.task-priority-high) [data-s2='status'][data-value='pending']");
 await page.waitForFunction(()=>!document.querySelector(".task-priority-high")?.closest(".task-row")?.classList.contains("task-done"));
 await page.setViewport({width:390,height:850,deviceScaleFactor:1});
 const badgesOnMobile=await page.evaluate(()=>[...document.querySelectorAll(".task-priority")].map(el=>{
  const badge=el.getBoundingClientRect(),row=el.closest(".task-row").getBoundingClientRect();
  return {fits:badge.left>=row.left-1&&badge.right<=row.right+1,visible:badge.width>25&&badge.height>12};
 }));
 assert.ok(badgesOnMobile.every(x=>x.fits&&x.visible),"indicadores de prioridade legíveis no celular");
 console.log("Chromium: prioridade baixa/média/alta com cores distintas, conclusão e desfazer preservados no mobile.");


 // Regressão transversal: Organizar NÃO pode usar os 30px dos botões de ícone.
 await page.evaluate(()=>{
  const C=window.OrbitaCore,S=window.OrbitaStage2.inspect;
  const today=C.state.date;
  for(let i=0;i<5;i++)S.model.entries.push({
   id:"layout-focus-"+i,type:"focus",title:"FAZER O TRABALHO DE SISTEMAS ELÉTRICOS - IFPB "+i,
   date:today,createdAt:new Date().toISOString(),blockId:"",priority:"medium",
   goalId:"",startTime:"",estimatedMin:60,dueDate:"",recurrence:{kind:"none"},archivedAt:"",origin:null
  });
  S.model.entries.push({
   id:"layout-habit",type:"habit",title:"TREINAR OLIMPÍADAS",
   date:today,createdAt:new Date().toISOString(),blockId:"",priority:"medium",
   goalId:"",startTime:"",estimatedMin:30,dueDate:"",
   recurrence:{kind:"none"},archivedAt:"",origin:null
  });
  S.model.blocks.push({id:"layout-block",title:"IFPB / ELETRÔNICA",color:"#7d6ee3",archived:false});
  C.save();C.go("organizar");
 });
 await page.waitForSelector(".organize-row");
 const widths=[1366,1024,768,600,390,360,320];
 for(const theme of ["dark","light"]){
  await page.evaluate(value=>{
   const C=window.OrbitaCore;C.state.settings.theme=value;C.render();
  },theme);
  for(const type of ["focus","task","habit","block"]){
   await page.click('[data-s2="organizeTab"][data-type="'+type+'"]');
   await page.waitForSelector(".organize-row");
   for(const width of widths){
    await page.setViewport({width,height:850,deviceScaleFactor:1});
    const result=await page.evaluate(()=>{
     const items=[...document.querySelectorAll(".organize-row")];
     const view=document.getElementById("view");
     const details=items.map(row=>{
      const bounds=row.getBoundingClientRect();
      const actions=row.querySelector(".organize-actions");
      const buttons=[...actions.querySelectorAll("button")];
      const buttonsRects=buttons.map(button=>button.getBoundingClientRect());
      const intersects=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1
        &&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
      return {
       width:bounds.width,actionsDisplay:getComputedStyle(actions).display,
       labels:buttons.map(button=>button.textContent.trim()),
       overlap:buttonsRects.some((a,i)=>buttonsRects.slice(i+1).some(b=>intersects(a,b))),
       clipped:buttonsRects.some(r=>r.left<bounds.left-2||r.right>bounds.right+2||r.top<bounds.top-2||r.bottom>bounds.bottom+2),
       truncated:buttons.some(button=>button.scrollWidth>button.clientWidth+1),
       textVisible:buttons.every(button=>getComputedStyle(button).fontSize!=="0px")
      };
     });
     const bodyStyle=getComputedStyle(document.body);
     const cardStyle=getComputedStyle(document.querySelector(".organize-row"));
     return {rows:details,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,
      viewScroll:view.scrollWidth,viewClient:view.clientWidth,
      bodyColor:bodyStyle.color,theme:document.body.dataset.theme,
      cardBg:cardStyle.backgroundColor,scheme:bodyStyle.colorScheme};
    });
    assert.ok(result.rows.length,"Organizar deve exibir itens na aba "+type);
    for(const row of result.rows){
     assert.deepEqual(row.labels.map((x,i)=>i===2?"Ação de arquivar":x),["Editar","Copiar","Ação de arquivar","Excluir"],
      "quatro botões com texto na aba "+type);
     assert.ok(!row.overlap,"sem colisão "+theme+" "+type+" "+width+": "+JSON.stringify(row));
     assert.ok(!row.clipped,"sem recorte "+theme+" "+type+" "+width+": "+JSON.stringify(row));
     assert.ok(!row.truncated,"texto de botão completo "+theme+" "+type+" "+width+": "+JSON.stringify(row));
     assert.equal(row.actionsDisplay,"flex");
    }
    assert.ok(result.scrollWidth<=result.viewport+2,"sem rolagem horizontal global "+theme+" "+type+" "+width);
    assert.ok(result.viewScroll<=result.viewClient+2,"sem conteúdo cortado no Organizar "+theme+" "+type+" "+width);
    if(theme==="light"){
     assert.equal(result.scheme,"light","campos nativos respeitam o tema claro");
     assert.equal(result.bodyColor,"rgb(36, 41, 65)","texto principal escuro no tema claro");
    }
   }
  }
 }
 // O modo claro precisa manter a legibilidade em várias telas, inclusive modal.
 await page.setViewport({width:390,height:850,deviceScaleFactor:1});
 for(const route of ["inicio","planejamento","organizar","estudos","disponibilidade","perfil"]){
  await page.evaluate(r=>window.OrbitaCore.go(r),route);
  const result=await page.evaluate(()=>{
   const header=document.querySelector(".top-title strong");
   const main=document.querySelector(".main-shell");
   return {body:document.body.dataset.theme,text:getComputedStyle(header).color,
    bg:getComputedStyle(main).backgroundColor,
    viewW:document.getElementById("view").scrollWidth,
    viewClient:document.getElementById("view").clientWidth};
  });
  assert.equal(result.body,"light");
  assert.ok(result.viewW<=result.viewClient+2,"conteúdo adaptado no mobile: "+route);
  assert.equal(result.text,"rgb(36, 41, 65)","título contrastante no modo claro: "+route);
 }
 await page.evaluate(()=>window.OrbitaCore.go("organizar"));
 await page.click('[data-s2="organizeTab"][data-type="focus"]');
 await page.click(".hero-row [data-s2='newEntry']");
 await page.waitForSelector("#s2-entry");
 const formLight=await page.evaluate(()=>{
  const modal=document.querySelector(".modal-card"),input=document.querySelector("#s2-entry input[name='title']");
  return {bg:getComputedStyle(modal).backgroundColor,inputColor:getComputedStyle(input).color,
   inputBg:getComputedStyle(input).backgroundColor};
 });
 assert.equal(formLight.bg,"rgb(255, 255, 255)","modal legível no tema claro");
 assert.equal(formLight.inputBg,"rgb(255, 255, 255)","campo claro no tema claro");
 assert.equal(formLight.inputColor,"rgb(36, 41, 65)","entrada com texto escuro");
 await page.evaluate(()=>window.OrbitaCore.closeModal());
 console.log("Chromium: Organizar sem sobreposição, 4 abas, 7 tamanhos e 2 temas; telas mobile e modal no claro passaram.");

 assert.equal(errors.length,0,"nenhum erro JavaScript em fluxo de salvar e reabrir: "+errors.join("; "));
 console.log("Chromium: clique de salvar, cinco dias, persistência após recarga e edição passaram.");
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
