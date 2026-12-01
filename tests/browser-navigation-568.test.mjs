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
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&window.ORBITA_VERSION==="5.72"&&!!window.OrbitaAgenda&&!!window.OrbitaCouncilExport&&!!window.OrbitaStage7,{timeout:20000});
 await page.evaluate(()=>{const C=window.OrbitaCore;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));C.save();C.render();});
 const click=async selector=>{await page.waitForSelector(selector,{visible:true});await page.click(selector);};
 const area=()=>page.$eval("#view",e=>e.dataset.area);

 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const val=()=>page.$eval("#s3-plan-go-date",n=>n.value);
 const hint=()=>page.$eval("#view",n=>n.dataset.agendaHint||"");
 const level=()=>page.$eval("#view",n=>n.dataset.agendaLevel);
 const active=()=>page.$eval(".orb-area-tab.is-active",n=>n.innerText);
 await page.evaluate(()=>{const C=window.OrbitaCore;const monday=window.OrbitaStage3.inspect.planWeekStart(C.today());C.state.firstAccess=C.addDays(monday,2);C.state.date=C.state.firstAccess;C.save();C.go("inicio");});
 const first=await page.evaluate(()=>window.OrbitaCore.state.firstAccess);
 await page.evaluate(()=>{window.__scrolls=[];const old=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(options){if(this.dataset.planDate)window.__scrolls.push({date:this.dataset.planDate,behavior:options?.behavior});return old.call(this,options);};});
 await click('[data-s3="configureTodayStudies"]');await page.waitForFunction(()=>window.__scrolls.length>0);
 assert.equal(await val(),first);assert.equal(await page.evaluate(()=>window.__scrolls.at(-1).date),first);assert.equal(await page.evaluate(()=>window.__scrolls.at(-1).behavior),"smooth");
 assert.equal(await page.$eval('[data-s3="planPrevWeek"]',n=>n.disabled),true);
 assert.equal(await page.$$eval(".study-plan-day.is-unavailable",n=>n.length),2);
 assert.equal(await page.$$eval(".study-plan-day.is-unavailable button",n=>n.length),0);
 await page.evaluate(()=>window.OrbitaStage3.inspect.actions.planPrevWeek());assert.equal(await val(),first);
 await page.$eval("#s3-plan-go-date",(n,d)=>{n.value=d;n.dispatchEvent(new Event("change",{bubbles:true}));},await page.evaluate(d=>window.OrbitaCore.addDays(d,-1),first));assert.equal(await val(),first);
 await click('[data-s3="planNextWeek"]');await click('[data-s3="planPrevWeek"]');assert.equal(await val(),first);
 assert.equal(await hint(),"");await page.keyboard.press("ArrowLeft");assert.equal(await val(),first);
 await page.keyboard.press("ArrowUp");assert.equal(await level(),"0");assert.equal(await hint(),"true");await wait(1150);assert.equal(await hint(),"");
 await page.keyboard.press("ArrowDown");assert.equal(await level(),"1");assert.equal(await hint(),"true");
 await page.evaluate(()=>{const v=document.getElementById("view");v.scrollTop=0;});
 await page.keyboard.down("ArrowDown");await wait(650);await page.keyboard.up("ArrowDown");const down=await page.$eval("#view",n=>n.scrollTop);assert.ok(down>0);assert.equal(await level(),"1");assert.equal(await hint(),"");await wait(130);assert.equal(await page.$eval("#view",n=>n.scrollTop),down);
 await page.keyboard.down("ArrowUp");await wait(650);await page.keyboard.up("ArrowUp");assert.ok(await page.$eval("#view",n=>n.scrollTop)<down);assert.equal(await level(),"1");
 await click('.orb-area-tabs [data-section-route="planejamento"]');assert.equal(await hint(),"");
 await page.evaluate(d=>{const C=window.OrbitaCore;C.state.date=d;C.render();},first);
 assert.equal(await page.$eval('[data-agenda="period"][data-step="-1"]',n=>n.disabled),true);
 await click('.nav-button[data-nav="organizar"]');assert.equal(await active(),"Estudos");assert.deepEqual(await page.$$eval(".orb-area-tab",n=>n.map(b=>b.innerText)),["Estudos","Modalidades","Atividades"]);
 await page.keyboard.press("ArrowRight");assert.equal(await active(),"Modalidades");await page.keyboard.press("ArrowRight");assert.equal(await active(),"Atividades");await page.keyboard.press("ArrowLeft");assert.equal(await active(),"Modalidades");
 await click('.nav-button[data-nav="perfil"]');assert.equal(await active(),"Objetivos");await page.keyboard.press("ArrowRight");assert.equal(await active(),"Orientador");await page.keyboard.press("ArrowRight");assert.equal(await active(),"Estatísticas");await page.keyboard.press("ArrowLeft");assert.equal(await active(),"Orientador");await page.keyboard.press("ArrowUp");assert.equal(await hint(),"true");await wait(1150);assert.equal(await hint(),"");
 await click('.nav-button[data-nav="inicio"]');assert.equal(await page.$(".orb-area-tabs"),null);assert.equal(await hint(),"");
 console.log("5.72: limites, navegação, fade, rolagem contínua e atalho animado no Chromium.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
