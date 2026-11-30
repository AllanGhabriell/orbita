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
 await page.waitForFunction(()=>window.ORBITA_VERSION==="5.70"&&window.OrbitaBootState==="ready",{timeout:20000});
 await page.evaluate(()=>{const C=window.OrbitaCore;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));C.state.goals.push(...Array.from({length:55},(_,i)=>({id:"testgoal-"+i,title:i===0?"Revisar eletrônica":"Objetivo "+i,area:"Estudos",description:"",deadline:"",archived:i===54,createdAt:C.today()+"T12:00:00Z"})));C.save();C.go("perfil");});
 const click=async sel=>{await page.waitForSelector(sel,{visible:true});await page.click(sel);};
 assert.equal(await page.$$eval(".profile-goals .org-row",n=>n.length),40);
 assert.ok(await page.$eval(".profile-goals .org-scroll",n=>n.scrollHeight>n.clientHeight));
 await page.type("#org-query","eletronica");assert.equal(await page.$$eval(".profile-goals .org-row",n=>n.length),1);assert.equal(await page.$(".s6-goal-panel"),null);await page.click(".profile-goal-toggle");assert.ok(await page.$('.profile-goal-details [data-s6="newStep"]'));await page.evaluate(()=>{window.OrbitaStage6.inspect.saveStep("testgoal-0","Etapa de teste");window.OrbitaCore.render();});assert.match(await page.$eval(".profile-goal-details",n=>n.innerText),/Etapa de teste/);await page.click('.profile-goal-details [data-s6="toggleStep"]');assert.match(await page.$eval(".profile-goal-toggle",n=>n.innerText),/1\/1/);
 await page.click(".profile-goals .org-row",{button:"right"});assert.ok(await page.$('#org-context [data-action="editGoal"]'));await page.keyboard.press("Escape");
 await click('.orb-area-tabs [data-s4="viewStats"]');
 assert.ok(await page.$(".orb-chart-empty"));assert.equal(await page.$(".orb-study-trend"),null);
 await page.evaluate(()=>{const C=window.OrbitaCore,V=window.OrbitaStage4.inspect;const host=document.querySelector(".orb-chart-empty");host.outerHTML='<section class="evo-period-chart">'+V.studyTrendChart({kind:"day",from:C.today(),to:C.today(),days:[{date:C.today(),studyKnown:true,studyMin:60,studyPlannedMin:90}]})+'</section>';});
 assert.equal(await page.$eval(".orb-chart-line.actual",n=>getComputedStyle(n).fill),"none");assert.equal(await page.$(".orb-chart-line.planned"),null);await page.$eval(".orb-chart-hit",n=>n.focus());assert.equal(await page.$eval(".orb-chart-hit",n=>document.activeElement===n),true);assert.equal(await page.$eval(".orb-chart-tooltip",n=>getComputedStyle(n).display),"block");
 await page.evaluate(()=>{const C=window.OrbitaCore,V=window.OrbitaStage4.inspect,t=C.today(),d=C.addDays(t,-4);document.querySelector(".evo-period-chart").innerHTML=V.studyTrendChart({kind:"week",from:d,to:t,days:[{date:d,studyKnown:true,studyMin:60,studyPlannedMin:120},{date:C.addDays(d,1),studyKnown:true,studyMin:120,studyPlannedMin:180},{date:t,studyKnown:true,studyMin:180,studyPlannedMin:60}]});});
 assert.ok(await page.$eval(".orb-chart-line.actual",n=>n.getAttribute("d").includes("C")));
 assert.ok(await page.$eval(".orb-chart-bridge.actual",n=>n.getAttribute("d").includes("C")));
 assert.equal(await page.$$eval(".orb-chart-point.actual",n=>n.length),3);
 assert.equal(await page.$eval(".orb-chart-bridge.actual",n=>getComputedStyle(n).strokeDasharray),"none");
 assert.ok(await page.$eval(".orb-chart-bridge.actual",n=>parseFloat(getComputedStyle(n).strokeWidth))<await page.$eval(".orb-chart-line.actual",n=>parseFloat(getComputedStyle(n).strokeWidth)));
 await page.$eval('.orb-chart-hit[aria-label*="Realizado: Sem registro"]',n=>n.focus());
 assert.match(await page.$eval('.orb-chart-hit[aria-label*="Realizado: Sem registro"]',n=>n.textContent),/Realizado: Sem registro/);
 assert.deepEqual(await page.evaluate(()=>[2235,3000,0,90].map(window.OrbitaOrganize.inspect.studyDuration)),["37h15","50h","0h","1h30"]);
 await click('.orb-area-tabs [data-s3="studyStats"]');assert.ok(await page.$(".study-profile-panel"));assert.equal(await page.$eval(".profile-study-plan",n=>n.open),false);await click('[data-profile-act="group"][data-value="topics"]');
 await click('[data-profile-act="filters"][data-profile-scope="study"]');assert.equal(await page.$eval('[data-profile-panel="study"]',n=>n.hidden),false);
 await click('.orb-area-tabs [data-s4="viewTiming"]');assert.ok(await page.$(".profile-timer"));await click('[data-profile-act="filters"][data-profile-scope="timer"]');assert.equal(await page.$eval('[data-profile-panel="timer"]',n=>n.hidden),false);
 await page.setViewport({width:390,height:844});assert.ok(await page.$eval(".s7-stats",n=>n.scrollWidth<=n.clientWidth+2));
 console.log("Perfil: objetivos paginados, busca, menu, SVG e filtros de estudos/cronômetro.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
