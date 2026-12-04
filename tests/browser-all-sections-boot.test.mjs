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
const address=server.address();let browser;
try{
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});

 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const page=await browser.newPage();await page.setViewport(viewport);
  let held=null,delay=true;await page.setRequestInterception(true);
  page.on("request",req=>{if(delay&&new URL(req.url()).pathname==="/stage11.js"){held=req;return;}void req.continue();});
  await page.evaluateOnNewDocument(()=>{
   window.framesSeen=[];const inspect=()=>{const v=document.getElementById("view");if(!v)return;window.framesSeen.push({ready:window.OrbitaBootState,load:v.dataset.appLoad,area:v.dataset.area,html:v.innerHTML.slice(0,300),legacy:!!v.querySelector(".orb-area-tabs,.study-library-section,.agenda-shell,.profile-goals,.dashboard-panels")});};
   new MutationObserver(inspect).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:["data-area","data-app-load"]});
  });
  await page.goto("http://127.0.0.1:"+address.port+"/index.html#organizar",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.OrbitaCore&&document.querySelector("#view")?.dataset.appLoad==="loading",{timeout:20000});
  for(let i=0;!held&&i<200;i++)await new Promise(r=>setTimeout(r,50));assert.ok(held,"Organizar atrasado propositalmente");
  for(const route of ["inicio","planejamento","perfil","configuracoes","organizar"]){
   await page.evaluate(route=>{const C=window.OrbitaCore;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));C.go(route);C.render();C.render();},route);
   assert.equal(await page.$eval("#view",n=>n.dataset.appLoad),"loading");assert.equal(await page.$("#view .orb-area-tabs"),null);assert.equal(await page.$eval("#view",n=>n.getAttribute("aria-busy")),"true");
  }
  delay=false;await held.continue();
  await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!document.querySelector("#view .org-panel"),{timeout:20000});
  const observed=await page.evaluate(()=>window.framesSeen);
  assert.ok(observed.some(x=>x.ready==="loading"&&x.load==="loading"));
  assert.ok(observed.filter(x=>x.ready!=="ready").every(x=>!x.legacy&&(!x.html||x.load==="loading")),JSON.stringify(observed.filter(x=>x.ready!=="ready"&&x.legacy)));
  assert.equal(await page.$eval("#view",n=>n.hasAttribute("aria-busy")),false);
  const click=async sel=>{await page.waitForSelector(sel,{visible:true});await page.click(sel);};
  const nav=viewport.width<760?".mobile-link":".nav-button";
  await click(nav+'[data-nav="inicio"]');assert.ok(await page.$(".study-home-panel"));
  await click(nav+'[data-nav="planejamento"]');assert.ok(await page.$(".agenda-shell"));
  await click('.orb-area-tabs [data-s3="openPlanner"]');assert.ok(await page.$(".study-plan-week"));
  await click(nav+'[data-nav="organizar"]');assert.ok(await page.$(".study-library-section"));
  await click('.orb-area-tabs [data-s3="openMethods"]');assert.ok(await page.$(".org-panel"));
  await click('.orb-area-tabs [data-section-route="organizar"]');assert.ok(await page.$(".org-panel"));
  await click(nav+'[data-nav="perfil"]');assert.ok(await page.$(".profile-goals"));
  // Real rendering of the feedback centre and explicit read acknowledgement.
  await page.evaluate(()=>{
   const C=window.OrbitaCore,m=C.state.evolution.mentor,week=C.addDays(C.firstDayOfWeek(C.today()),7);
   const goal=(target,t)=>({target,weekStart:week,weekEnd:C.addDays(week,6),profile:"firm",scoringVersion:5,createdAt:C.today()+"T"+t+":00Z"});
   const a=goal(85,"08:00"),b=goal(80,"09:00");m.goal=b;m.goalHistory={first:a,second:b};C.state.evolution.settings.mentorEnabled=true;C.state.evolution.settings.strictness="firm";C.save();C.go("evolucao");
  });
  await page.waitForSelector(".s4-feedback-center[open] .s4-feedback-speech",{visible:true});
  assert.ok(await page.$(".s4-feedback-heading .s4-boss-robot"));
  assert.equal(await page.$(".evo-mentor-long-feedback"),null);
  const readBefore=await page.evaluate(()=>Object.keys(window.OrbitaCore.state.evolution.mentor.feedbackRead||{}).length);
  await click('.s4-feedback-tab[data-key="commitment"]');
  assert.match(await page.$eval(".s4-feedback-speech",n=>n.textContent),/compromisso/i);
  assert.doesNotMatch(await page.$eval(".s4-feedback-speech",n=>n.textContent),/85%|80%/);
  await click('[data-s4="mentorFeedbackRead"]');
  assert.equal(await page.evaluate(()=>Object.keys(window.OrbitaCore.state.evolution.mentor.feedbackRead||{}).length),readBefore+1);
  assert.match(await page.$eval(".s4-feedback-read",n=>n.textContent),/Consultada/);
  await page.evaluate(()=>window.OrbitaCore.render());
  assert.match(await page.$eval(".s4-feedback-read",n=>n.textContent),/Consultada/);
  await click(".s4-feedback-center>summary");assert.equal(await page.$eval(".s4-feedback-center",n=>n.open),false);
  await click(".s4-feedback-center>summary");assert.equal(await page.$eval(".s4-feedback-center",n=>n.open),true);

  await click('.orb-area-tabs [data-s4="viewStats"]');assert.ok(await page.$("#evo-boss-statistics"));
  await click('.orb-area-tabs [data-s3="studyStats"]');assert.ok(await page.$(".study-profile-panel"));
  assert.equal(await page.$eval("#view",n=>n.dataset.appLoad||""),"");
  await click(nav+'[data-nav="configuracoes"]');
  for(const section of ["appearance","mentor","timer","about"]){await page.keyboard.press("ArrowRight");assert.equal(await page.$eval(".orb-area-tab.is-active",n=>n.dataset.prefSection),section);}
  await page.keyboard.press("ArrowRight");assert.equal(await page.$eval(".orb-area-tab.is-active",n=>n.dataset.prefSection),"about");
  await page.keyboard.press("ArrowLeft");assert.equal(await page.$eval(".orb-area-tab.is-active",n=>n.dataset.prefSection),"timer");
  await click('[data-pref-section="about"]');await click(".pref-root>summary");assert.ok(await page.$(".pref-root[open] .pref-topic .pref-chevron"));
  await click(nav+'[data-nav="planejamento"]');await click('.orb-area-tabs [data-s3="openPlanner"]');
  assert.equal(await page.$eval(".study-plan-day.is-today",n=>getComputedStyle(n).borderTopColor),"rgb(188, 145, 60)");
  await page.close();
 }
 console.log("5.77 Chromium: inicialização retardada e navegação definitiva em desktop e mobile, sem conteúdo legado.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
