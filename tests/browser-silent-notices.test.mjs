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
  const context=await browser.createBrowserContext(),page=await context.newPage();
  await page.setViewport({...viewport,isMobile:viewport.width<600,hasTouch:viewport.width<600});
  if(viewport.width<600)await page.setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/125.0.0.0 Mobile Safari/537.36");
  await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
  await page.waitForFunction(()=>window.OrbitaBootState==="ready",{timeout:20000});
  await page.evaluate(()=>{
   const C=window.OrbitaCore,V=window.OrbitaStage4.inspect,d=C.addDays(C.today(),-9);
   C.state.firstAccess=C.addDays(C.today(),-12);C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:6}));
   C.state.settings.motion=false;C.state.settings.backstageNotices=true;V.model.settings.mentorEnabled=true;V.model.settings.mentorNotices=true;
   V.model.settings.mentorInterval=7;V.model.mentor.feedbackRead={};V.model.mentor.backstageRead={};
   const snap=V.capture(d);snap.confirmed=d+"T23:00:00";snap.activities=[{id:"missed-focus",title:"Revisão",type:"focus",status:"notdone"}];snap.studies=[];snap.pause=null;snap.availability={mode:"hours",hours:6};snap.availableMin=360;
   V.model.closed[d]=snap;C.save();C.render();
  });
  await page.waitForSelector('[data-nav="configuracoes"] .s4-silent-dot');
  assert.equal(await page.evaluate(()=>!!document.querySelector(".evo-mentor-note")),false);
  await page.evaluate(()=>window.OrbitaCore.openPreferences("data"));
  assert.ok(await page.$('[data-pref-section="about"] .s4-silent-dot'));
  await page.evaluate(()=>window.OrbitaCore.openPreferences("about"));
  await page.waitForSelector(".s4-backstage-live [data-story-index]");
  assert.ok(await page.$('[data-pref-section="about"] .s4-silent-dot'),"abrir Sobre não equivale à consulta");
  assert.equal(await page.$("#setting-backstage-notices"),null);
  await page.$eval(".s4-backstage-live [data-story-index]",e=>e.scrollIntoView({block:"center"}));
  await page.waitForFunction(()=>!document.querySelector('[data-pref-section="about"] .s4-silent-dot'));
  assert.equal(await page.$('[data-nav="configuracoes"] .s4-silent-dot'),null);
  assert.ok(await page.evaluate(()=>Object.keys(window.OrbitaStage4.inspect.model.mentor.backstageRead).length>0));
  await page.evaluate(()=>window.OrbitaCore.openPreferences("appearance"));
  await page.$eval("#setting-backstage-notices",e=>e.closest("details").open=true);
  await page.click("#setting-backstage-notices");
  assert.equal(await page.evaluate(()=>window.OrbitaCore.state.settings.backstageNotices),false);
  await page.evaluate(()=>{const C=window.OrbitaCore,V=window.OrbitaStage4.inspect;V.model.mentor.backstageRead={};C.render();});
  assert.equal(await page.$('[data-nav="configuracoes"] .s4-silent-dot'),null);
  await page.evaluate(()=>window.OrbitaCore.go("perfil"));
  await page.waitForSelector('.orb-area-tabs [data-s4="mentorOpen"] .s4-silent-dot');
  await page.click('.orb-area-tabs [data-s4="mentorOpen"]');
  await page.waitForSelector(".s4-feedback-center");
  assert.ok((await page.$$eval(".s4-feedback-tab",e=>e.length))<=4);
  assert.equal(await page.$('[data-s4="mentorFeedbackRead"]'),null);
  await page.waitForSelector(".s4-feedback-scroll");assert.equal(await page.$(".s4-feedback-point"),null);
  const geometry=await page.$eval(".s4-feedback-scroll",e=>{const h=e.clientHeight;e.insertAdjacentHTML("beforeend","<p>"+("Texto de teste para validar rolagem. ".repeat(150))+"</p>");e.scrollTop=100;return {h,after:e.clientHeight,scroll:e.scrollHeight,top:e.scrollTop,overflow:getComputedStyle(e).overflowY};});assert.equal(geometry.h,geometry.after);assert.ok(geometry.scroll>geometry.h&&geometry.top>0);assert.equal(geometry.overflow,"auto");
  await page.click(".s4-feedback-tab");
  await page.waitForFunction(()=>document.querySelector("[data-feedback-status]")?.textContent==="Consultada");
  assert.ok(await page.evaluate(()=>Object.keys(window.OrbitaStage4.inspect.model.mentor.feedbackRead).length>0));
  assert.equal(await page.$('[data-nav="perfil"] .s4-silent-dot'),null);
  await context.close();
 }
 console.log("6.11: consulta por visibilidade, leitura automática, indicadores silenciosos e preferência em desktop/mobile.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
