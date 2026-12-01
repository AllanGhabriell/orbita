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
 const page=await browser.newPage();await page.setViewport({width:1280,height:900});
 await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&window.ORBITA_VERSION==="5.81"&&!!window.OrbitaAgenda&&!!window.OrbitaCouncilExport&&!!window.OrbitaStage7,{timeout:20000});
 await page.evaluate(()=>{const C=window.OrbitaCore;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));C.save();C.render();});
 const click=async selector=>{await page.waitForSelector(selector,{visible:true});await page.click(selector);};
 const area=()=>page.$eval("#view",e=>e.dataset.area);
 assert.equal(await page.$("#view .orb-area-tabs"),null);
 await click('.sidebar [data-nav="planejamento"], .nav-button[data-nav="planejamento"]');
 assert.equal(await area(),"planejamento");
 await click('.orb-area-tabs [data-s3="openPlanner"]');assert.equal(await area(),"planejamento");assert.ok(await page.$(".study-plan-week"));const cards=await page.$$eval(".study-plan-day",nodes=>nodes.map(n=>({width:Math.round(n.getBoundingClientRect().width),height:Math.round(n.getBoundingClientRect().height),top:Math.round(n.getBoundingClientRect().top),overflow:getComputedStyle(n.querySelector(".study-plan-day-items")).overflowY})));assert.equal(cards.length,7);assert.equal(cards.filter(x=>x.top===cards[0].top).length,4);assert.ok(cards.every(x=>x.height===cards[0].height&&Math.abs(x.width-cards[0].width)<=1&&x.overflow==="auto"));await page.click(".study-plan-day[data-plan-date] .study-plan-day-head",{button:"right"});assert.ok(await page.$('#s3-plan-context [data-s3="planCopyDay"]'));await page.keyboard.press("Escape");assert.equal(await page.$("#s3-plan-context"),null);
 await click('.orb-area-tabs [data-section-route="planejamento"]');assert.ok(await page.$(".week-grid"));
 assert.ok(await page.$(".agenda-load"));assert.ok(await page.$(".agenda-journal"));assert.equal(await page.$(".agenda-history"),null);
 await page.click(".day-tile.selected",{button:"right"});assert.ok(await page.$("#agenda-context"));await page.keyboard.press("Escape");assert.equal(await page.$("#agenda-context"),null);
 await click('[data-agenda="search"]');assert.ok(await page.$("#agenda-query"));assert.equal(await page.$eval("#agenda-search-controls",n=>n.hidden),true);await click('[data-agenda="toggleFilters"]');assert.equal(await page.$eval("#agenda-search-controls",n=>n.hidden),false);await click('[data-action="closeModal"]');assert.equal(await page.$('#view [data-s2="status"]'),null);
 await click('[data-agenda="score"]');await page.$eval("#agenda-score",n=>{n.value="8";n.dispatchEvent(new Event("input",{bubbles:true}));});await page.type('#agenda-journal-form [name="text"]',"Avaliação teste");await click('#agenda-journal-form [type="submit"]');
 assert.equal(await page.evaluate(()=>window.OrbitaAgenda.inspect.record(window.OrbitaCore.today()).score),8);
 await click('[data-agenda="diary"]');assert.equal(await area(),"planejamento");assert.ok(await page.$(".diary-modal-content"));await click('[data-agenda="diaryNew"]');await page.type("#agenda-diary-note","Registro do navegador");await page.$eval("#agenda-diary-note",n=>{const r=document.createRange();r.selectNodeContents(n);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);});await click('[data-format="upper"]');assert.equal(await page.$eval("#agenda-diary-note",n=>n.innerText),"REGISTRO DO NAVEGADOR");await click('#agenda-diary-editor [type="submit"]');assert.equal(await page.evaluate(()=>window.OrbitaAgenda.inspect.diaryNotes(window.OrbitaCore.today())[0].text),"REGISTRO DO NAVEGADOR");await click('[data-agenda="diaryBook"]');assert.ok(await page.$(".book-page"));assert.equal(await page.$('.orb-area-tabs [data-section-route="diario"]'),null);await click('[data-action="closeModal"]');
 await click('[data-agenda="messages"]');await click('[data-agenda="newMessage"]');await page.type('#agenda-message-form [name="text"]',"Mensagem de teste");await page.select('#agenda-message-form [name="display"]',"discrete");await click('#agenda-message-form [type="submit"]');await click('[data-action="closeModal"]');
 await click('.nav-button[data-nav="inicio"]');await click('[data-agenda="openDelivery"]');await click('[data-agenda="keepMessage"]');assert.equal(await page.evaluate(()=>window.OrbitaAgenda.inspect.dueMessages().length),0);assert.match(await page.evaluate(()=>window.OrbitaAgenda.inspect.diaryNotes(window.OrbitaCore.today()).map(x=>x.text).join(" ")),/Mensagem de teste/);
 await click('.sidebar [data-nav="planejamento"], .nav-button[data-nav="planejamento"]');
 const before=await page.evaluate(()=>window.OrbitaCore.state.date);await page.keyboard.press("ArrowRight");assert.equal(await page.evaluate(()=>window.OrbitaCore.state.date),await page.evaluate(d=>window.OrbitaCore.addDays(d,1),before));assert.ok(await page.$(".agenda-journal"));await page.keyboard.press("ArrowLeft");assert.equal(await page.evaluate(()=>window.OrbitaCore.state.date),before);await page.keyboard.press("ArrowUp");await page.keyboard.press("ArrowRight");assert.equal(await page.evaluate(()=>window.OrbitaCore.state.date),await page.evaluate(d=>window.OrbitaCore.addDays(d,7),before));await page.keyboard.press("ArrowLeft");await page.keyboard.press("ArrowUp");await page.keyboard.press("ArrowRight");assert.ok(await page.$(".study-plan-week"));await click('.orb-area-tabs [data-section-route="planejamento"]');
 await page.evaluate(()=>{const C=window.OrbitaCore;C.state.date=C.addDays(C.today(),7);C.go("inicio");});await click('[data-s3="configureTodayStudies"]');assert.equal(await area(),"planejamento");assert.ok(await page.$(".study-plan-week"));assert.ok(await page.evaluate(()=>!!document.querySelector('.study-plan-day[data-plan-date="'+window.OrbitaCore.state.date+'"]')));await page.evaluate(()=>{const C=window.OrbitaCore;C.state.date=C.today();C.go("inicio");});
  await click('.nav-button[data-nav="organizar"]');await click('.orb-area-tabs [data-s3="openStudies"]');assert.equal(await area(),"organizar");assert.ok(await page.$(".study-library-section"));
 await click('.orb-area-tabs [data-s3="openMethods"]');assert.equal(await area(),"organizar");
 await click('.nav-button[data-nav="perfil"]');await click('.orb-area-tabs [data-s4="viewStats"]');assert.equal(await area(),"perfil");assert.ok(await page.$("#evo-boss-statistics"));assert.equal(await page.$("#view .evo-boss"),null);
 await click('.orb-area-tabs [data-s4="mentorOpen"]');assert.ok(await page.$("#view .evo-boss"));assert.match(await page.$eval(".evo-boss-score",n=>n.innerText),/NOTA GERAL/);await click(".evo-mentor-consult summary");await click('[data-s4="mentorConsult"][data-period="month"]');assert.ok(await page.$(".evo-mentor-consult-result"));assert.match(await page.$eval(".evo-boss-score",n=>n.innerText),/NOTA GERAL/);await click('.orb-area-tabs [data-s4="mentorOpen"]');assert.equal(await page.$(".evo-mentor-consult-result"),null);
 await click('.orb-area-tabs [data-s4="viewTiming"]');assert.ok(await page.$(".s7-stats"));
 await click('.orb-area-tabs [data-s3="studyStats"]');assert.equal(await area(),"perfil");assert.equal(await page.$(".s7-stats"),null);
 await page.evaluate(()=>window.OrbitaCore.openPreferences("mentor"));assert.ok(await page.$("[data-s4=\"bossPicker\"]"));
 await click('.orb-area-tabs [data-pref-section="timer"]');assert.ok(await page.$(".s7-settings"));assert.equal(await page.$("[data-s4=\"bossPicker\"]"),null);
 await click('.orb-area-tabs [data-pref-section="appearance"]');assert.ok(await page.$("#setting-theme"));
 assert.equal(await page.$eval("#setting-motion",el=>getComputedStyle(el).opacity),"0");
 await click('.orb-area-tabs [data-pref-section="about"]');
 assert.equal(await page.$$eval(".pref-root",els=>els.length),5);
 await page.click(".pref-root>summary");
 assert.ok(await page.$eval(".pref-root",el=>el.open));
 assert.equal(await page.$("#modal-host .modal-card"),null);
 assert.ok(await page.$$eval(".pref-reference a",els=>els.length>=20));
 await page.setViewport({width:390,height:844});
 assert.ok(await page.$eval(".pref-card",el=>el.scrollWidth<=el.clientWidth+2));
 await click('.nav-button[data-nav="inicio"]');assert.equal(await page.$("#view .orb-area-tabs"),null);assert.ok(await page.$(".study-home-panel"));
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
