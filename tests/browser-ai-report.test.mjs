import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {resolve,extname,sep} from "node:path";
import puppeteer from "puppeteer-core";
const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].map(name=>spawnSync("which",[name],{encoding:"utf8"})).find(r=>r.status===0)?.stdout.trim();
if(!chrome)throw Error("Chromium necessário.");
const root=resolve(new URL("../",import.meta.url).pathname),types={".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".html":"text/html; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webmanifest":"application/manifest+json"};
const server=createServer(async(req,res)=>{try{
 const path=decodeURIComponent(new URL(req.url,"http://localhost").pathname),file=resolve(root,"."+path.replace(/\/$/,"/index.html"));
 if(!file.startsWith(root+sep))throw Error("path");
 if(path==="/stage5.js"){res.writeHead(200,{"Content-Type":"text/javascript"});return res.end("");}
 res.writeHead(200,{"Content-Type":types[extname(file)]||"application/octet-stream"});res.end(await readFile(file));
}catch(err){if(!res.headersSent)res.writeHead(404);res.end(String(err));}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
const address="http://127.0.0.1:"+server.address().port+"/index.html#inicio";
try{
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 for(const mobile of [false,true]){
  const context=await browser.createBrowserContext(),page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewport(mobile?{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2}:{width:1280,height:900});
  if(mobile)await page.setUserAgent("Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36");
  await page.goto(address,{waitUntil:"load"});await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaText&&!!window.katex);
  const today=await page.evaluate(()=>{
   const C=window.OrbitaCore,s=C.state,d=C.today();
   s.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:6}));
   s.firstAccess=C.addDays(d,-50);s.settings.weekStart=1;
   C.go("perfil");return d;
  });
  await page.click("#csa-export summary");
  await page.click('[data-csa="generate"]');
  const preview=()=>page.$eval("#csa-preview",n=>n.value||document.querySelector("#csa-status").textContent);
  assert.match(await preview(),/dados insuficientes/);
  await page.evaluate(()=>{
   const C=window.OrbitaCore,s=C.state,d=C.today();
   s.goals.push({id:"g",title:"Objetivo teste",steps:[{title:"Etapa teste",done:true}]});
   for(const [offset,actualMin] of [[-41,600],[-7,60],[0,120],[1,999]]){
    s.studies.sessions.push({id:String(offset),date:C.addDays(d,offset),status:"done",actualMin,plannedMin:90,discipline:offset===1?"Futuro":"Álgebra",topic:"Equações",evidence:{questions:10,correct:8}});
   }
  });
  await page.click('[data-csa="generate"]');
  const report=await preview();
  assert.match(report,/aumento no tempo registrado \(\+1,00 h\)/);
  assert.ok(report.includes("HOJE — "+today));
  assert.match(report,/Álgebra: 13,00 h/);
  assert.match(report,/8\/10 acertos/);
  assert.doesNotMatch(report,/Futuro|Conselho/);
  assert.match(report,/Objetivo teste/);
  assert.match(report,/Ritmo de estudo registrado: em evolução/);
  await page.evaluate(()=>{window.testDownload={};HTMLAnchorElement.prototype.click=function(){window.testDownload.name=this.download};URL.createObjectURL=b=>{window.testDownload.blob=b;return "blob:test"};});
  await page.click('[data-csa="download"]');
  assert.equal(await page.evaluate(()=>window.testDownload.name),"orbita-relatorio-ia-"+today+".txt");
  assert.equal(await page.evaluate(()=>window.testDownload.blob.text()),report);
  assert.match(report,/Etapa teste/);
  const variants=await page.evaluate(()=>{
   const C=window.OrbitaCore,s=C.state,V=window.OrbitaStage4.inspect,make=window.OrbitaAIExport.makeReport;
   const d=C.addDays(C.today(),-7),snap=V.capture(d);
   s.evolution.closed[d]=snap;
   s.studies.sessions.find(x=>x.date===d).actualMin=990;
   s.settings.weekStart=0;
   return [120,180,0,null].map(n=>{
    V.writeStudyCorrection(d,"-7",n,n==null?"unknown":"manual");
    const text=make();
    if(snap.studies[0].actualMin!==60)throw Error("snapshot alterado");
    return text.slice(0,1600);
   });
  });
  assert.match(variants[0],/estabilidade no tempo/);
  assert.match(variants[1],/queda no tempo/);
  assert.match(variants[2],/aumento no tempo registrado .*2,00 h/);
  assert.match(variants[3],/dados insuficientes/);
  assert.deepEqual(errors,[]);
  await context.close();
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
