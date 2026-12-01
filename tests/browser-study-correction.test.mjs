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
 await page.waitForFunction(()=>window.OrbitaBootState==="ready",{timeout:20000});

 const seed=await page.evaluate(()=>{const C=window.OrbitaCore,T=window.OrbitaStage3.inspect,V=window.OrbitaStage4.inspect,d=C.addDays(C.today(),-1);C.state.firstAccess=d;C.state.date=d;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:10}));const x=T.addSessions({kind:"supplement",date:d,area:"ENEM",discipline:"Matemática",plannedMin:"90"})[0];T.setSessionStatus(x.id,"done",529,"08:00");V.finalize(d);C.save();C.go("perfil");return {date:d,id:x.id};});
 await page.click('.orb-area-tabs [data-s3="studyStats"]');
 const open=async()=>{await page.waitForSelector(".s4-correction-panel summary",{visible:true});await page.evaluate(()=>{document.querySelector(".s4-correction-panel").open=true;document.querySelector(".s4-session-record").open=true;});await page.click('[data-s4="correctionEdit"]');await page.waitForSelector("#s4-correction-form",{visible:true});};
 const check=async value=>{assert.equal(await page.evaluate(({date,id})=>window.OrbitaStage4.inspect.studyCorrection(date,id)?.minutes,seed),value);assert.equal(await page.evaluate(({date})=>window.OrbitaStage4.inspect.periodData("day",date).count.studyActualMin,seed),value??0);assert.equal(await page.evaluate(({date})=>window.OrbitaCore.state.evolution.closed[date].result.actualStudyMin,seed),529);};
 let navigations=0;page.on("framenavigated",frame=>{if(frame===page.mainFrame())navigations++;});
 await open();await page.$eval('#s4-correction-form [name="hours"]',n=>n.value="2");await page.$eval('#s4-correction-form [name="minutes"]',n=>n.value="15");await page.click('#s4-correction-form [name="confirmed"]');await page.click('#s4-correction-form [type="submit"]');await page.waitForFunction(()=>!document.querySelector("#s4-correction-form"));await check(135);assert.equal(navigations,0);
 await open();await page.select("#s4-correction-reason","unknown");await page.click('#s4-correction-form [name="confirmed"]');await page.click('#s4-correction-form [type="submit"]');await page.waitForFunction(()=>!document.querySelector("#s4-correction-form"));await check(null);assert.equal(navigations,0);
 await page.reload({waitUntil:"load"});await page.waitForFunction(()=>window.OrbitaBootState==="ready");await check(null);
 console.log("Retificação: clique real, primeiro envio, nova correção, persistência e ausência de recarga indevida.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
