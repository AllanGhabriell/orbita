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
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&window.ORBITA_VERSION==="5.73"&&!!window.OrbitaAgenda&&!!window.OrbitaCouncilExport&&!!window.OrbitaStage7,{timeout:20000});
 await page.evaluate(()=>{const C=window.OrbitaCore;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));C.save();C.render();});
 const click=async selector=>{await page.waitForSelector(selector,{visible:true});await page.click(selector);};
 const area=()=>page.$eval("#view",e=>e.dataset.area);

 await page.waitForFunction(()=>!!window.OrbitaOrganize);
 await page.evaluate(()=>{const S=window.OrbitaStage3.inspect;const c=S.saveCycle({title:"ENEM",area:"ENEM",defaultMin:90});S.saveSubject({cycleId:c.id,title:"Física",targetSessions:1});window.OrbitaCore.save();});
 await click('.nav-button[data-nav="organizar"]');assert.equal(await area(),"organizar");
 await click('[data-org="newFolder"]');await page.type("#org-folder-name","Formação");await click("#org-study-form [type=submit]");
 assert.match(await page.$eval(".org-folder-card",n=>n.innerText),/Formação/);
 const folder=await page.$eval(".org-folder-card",n=>n.dataset.id),cycle=await page.$eval(".org-cycle-card",n=>n.dataset.id);
 await page.evaluate(()=>{const c=document.querySelector(".org-cycle-card"),f=document.querySelector(".org-folder-card"),dt=new DataTransfer();c.dispatchEvent(new DragEvent("dragstart",{bubbles:true,dataTransfer:dt}));f.dispatchEvent(new DragEvent("dragover",{bubbles:true,cancelable:true,dataTransfer:dt}));f.dispatchEvent(new DragEvent("drop",{bubbles:true,cancelable:true,dataTransfer:dt}));});
 assert.equal(await page.evaluate(id=>window.OrbitaStage3.inspect.cycle(id).folderId,cycle),folder);
 assert.equal(await page.$(".org-cycle-card"),null);
 await click('[data-org="folderOpen"]');assert.ok(await page.$(".org-cycle-card"));
 await click('.org-cycle-card [data-org="menu"]');await click('#org-context [data-org="copyCycle"]');await click("#org-study-form [type=submit]");
 assert.equal(await page.$$eval(".org-cycle-card",nodes=>nodes.length),2);
 await click('[data-org="folderBack"]');await page.type("#org-query","Física");assert.equal(await page.$$eval(".org-cycle-card",nodes=>nodes.length),2);
 await page.$eval("#org-query",n=>{n.value="";n.dispatchEvent(new Event("input",{bubbles:true}));});
 await click('.org-folder-card [data-org="menu"]');await click('#org-context [data-org="deleteFolder"]');await click("#org-study-form [type=submit]");
 assert.equal(await page.$(".org-folder-card"),null);assert.equal(await page.$$eval(".org-cycle-card",nodes=>nodes.length),2);
 await click('#toast [data-action="undoToast"]');
 assert.equal(await page.evaluate(id=>!!window.OrbitaStage3.inspect.folder(id),folder),true);
 assert.equal(await page.evaluate(id=>window.OrbitaStage3.inspect.cycle(id).folderId,cycle),folder);
 await click('.org-folder-card [data-org="menu"]');await click('#org-context [data-org="deleteFolder"]');await click("#org-study-form [type=submit]");
 await page.keyboard.down("Control");await page.keyboard.press("z");await page.keyboard.up("Control");
 assert.equal(await page.evaluate(id=>!!window.OrbitaStage3.inspect.folder(id),folder),true);
 await page.setViewport({width:390,height:844});assert.ok(await page.$eval(".org-panel",n=>n.scrollWidth<=n.clientWidth+2));
 await click('.mobile-link[data-nav="inicio"]');assert.equal(await page.$(".org-folder-card"),null);assert.equal(await page.$("[data-org=newFolder]"),null);
 console.log("5.73 Chromium: criação, arraste, cópia, busca, exclusão não destrutiva e largura mobile.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
