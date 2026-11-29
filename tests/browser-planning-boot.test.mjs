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

 // Delay the definitive Agenda module without changing any app code.
 await page.setRequestInterception(true);
 let held=null,delay=true;
 page.on("request",req=>{if(delay&&new URL(req.url()).pathname==="/stage10.js"){held=req;return;}void req.continue();});
 await page.evaluateOnNewDocument(()=>{
  window.planningFrames=[];
  function inspect(){
   const v=document.getElementById("view");if(v?.dataset.area!=="planejamento")return;
   window.planningFrames.push({ready:window.OrbitaBootState,loading:v.dataset.planningLoad,html:v.innerHTML,agenda:!!v.querySelector(".agenda-shell"),studies:!!v.querySelector(".study-plan-week")});
  }
  new MutationObserver(inspect).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:["data-area","data-planning-load"]});
 });
 await page.goto("http://127.0.0.1:"+address.port+"/index.html#planejamento",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>window.OrbitaCore&&document.querySelector("#view")?.dataset.planningLoad==="loading",{timeout:20000});
 assert.equal(await page.$(".agenda-shell"),null);
 assert.equal(await page.$("#view .orb-area-tabs"),null);
 assert.equal(await page.$eval("#view",n=>n.getAttribute("aria-busy")),"true");
 for(let i=0;!held&&i<200;i++)await new Promise(r=>setTimeout(r,50));
 assert.ok(held,"Agenda foi interceptada");
 await page.evaluate(()=>{window.OrbitaCore.render();window.OrbitaCore.render();});
 assert.equal(await page.$eval("#view",n=>n.dataset.planningLoad),"loading");
 delay=false;await held.continue();
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!document.querySelector(".agenda-shell"),{timeout:20000});
 const frames=await page.evaluate(()=>window.planningFrames);
 assert.ok(frames.some(x=>x.loading==="loading"));
 assert.ok(frames.some(x=>x.agenda));
 assert.ok(frames.every(x=>x.loading==="loading"||x.agenda||x.studies),"nenhuma interface legada foi renderizada");
 assert.ok(frames.filter(x=>x.ready!=="ready").every(x=>x.loading==="loading"&&!x.agenda));
 assert.equal(await page.$eval("#view",n=>n.hasAttribute("aria-busy")),false);
 await page.click('.orb-area-tabs [data-s3="openPlanner"]');await page.waitForSelector(".study-plan-week");
 await page.click('.orb-area-tabs [data-section-route="planejamento"]');await page.waitForSelector(".agenda-shell");
 // Also enter the route from Início before all modules are ready.
 delay=true;held=null;
 await page.goto("http://127.0.0.1:"+address.port+"/index.html?reload=1#inicio",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>!!window.OrbitaCore,{timeout:20000});
 await page.click('.sidebar [data-nav="planejamento"]');
 assert.equal(await page.$eval("#view",n=>n.dataset.planningLoad),"loading");
 for(let i=0;!held&&i<200;i++)await new Promise(r=>setTimeout(r,50));
 assert.ok(held);delay=false;await held.continue();
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!document.querySelector(".agenda-shell"),{timeout:20000});
 assert.ok((await page.evaluate(()=>window.planningFrames)).every(x=>x.loading==="loading"||x.agenda||x.studies));
 console.log("Planejamento: entrada direta e navegação a partir do Início com Agenda atrasada, sem renderização legada.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
