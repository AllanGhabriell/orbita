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
 const ids=await page.evaluate(()=>{const C=window.OrbitaCore,S=window.OrbitaStage3.inspect;const f=S.saveFolder("Formação"),g=S.saveFolder("Outros");const c=S.saveCycle({title:"ENEM",area:"ENEM",defaultMin:90,folderId:f.id});S.saveSubject({cycleId:c.id,title:"Matemática",targetSessions:1});const d=S.saveCycle({title:"Eletrônica",area:"IFPB",defaultMin:60,folderId:f.id});S.saveSubject({cycleId:d.id,title:"Circuitos",targetSessions:1});C.save();C.render();return {f:f.id,g:g.id,c:c.id,d:d.id};});
 await click('.nav-button[data-nav="organizar"]');
 await click('.org-folder-card[data-id="'+ids.f+'"] [data-org="folderOpen"]');
 const trigger='.org-cycle-card[data-id="'+ids.c+'"] [data-org="menu"]';
 await click(trigger);
 const info=await page.$eval("#org-context",n=>({direct:[...n.children].filter(x=>x.tagName==="BUTTON").map(x=>x.textContent),groups:[...n.querySelectorAll("[data-orb-menu-group]")].map(x=>x.textContent.trim()),hidden:[...n.querySelectorAll(".orb-menu-sub")].every(x=>x.hidden),icons:n.querySelectorAll("svg").length,h:n.offsetHeight,w:n.offsetWidth}));
 assert.deepEqual(info.direct,["Editar","Copiar","Arquivar","Excluir"]);assert.equal(info.groups.length,2);assert.ok(info.hidden);assert.equal(info.icons,0);assert.ok(info.h<250,JSON.stringify(info));assert.ok(info.w<=260,JSON.stringify(info));
 assert.equal(await page.$('#org-context [data-org="locateCycle"]'),null);assert.equal(await page.$('#org-context [data-s3="addSubject"]'),null);
 assert.equal(await page.$('#org-context [data-org="orderCycle"][data-step="-1"]'),null);
 const organize='#org-context [data-orb-menu-group]';
 await click(organize);assert.equal(await page.$$eval("#org-context .orb-menu-sub:not([hidden])",x=>x.length),1);
 assert.equal(await page.$eval("#org-context .orb-menu-sub:not([hidden])",n=>getComputedStyle(n).position),"fixed");
 const fit=await page.$eval("#org-context .orb-menu-sub:not([hidden])",n=>{const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;});assert.ok(fit);
 await page.keyboard.press("ArrowRight");assert.equal(await page.evaluate(()=>document.activeElement.dataset.org),"moveCycle");
 await page.keyboard.press("Escape");assert.ok(await page.$("#org-context"));assert.equal(await page.$$eval("#org-context .orb-menu-sub:not([hidden])",x=>x.length),0);await page.keyboard.press("Escape");assert.equal(await page.$("#org-context"),null);assert.equal(await page.evaluate(()=>document.activeElement.dataset.org),"menu");
 await click(trigger);await click(organize);await click('#org-context [data-org="moveCycle"]');assert.ok(await page.$("#org-study-form"));await page.select("#org-folder-dest",ids.g);await click("#org-study-form [type=submit]");assert.equal(await page.evaluate(id=>window.OrbitaStage3.inspect.cycle(id).folderId,ids.c),ids.g);
 await click('[data-org="folderBack"]');await click('.org-folder-card[data-id="'+ids.g+'"] [data-org="folderOpen"]');
 await page.setViewport({width:390,height:844});await click(trigger);await click(organize);
 assert.ok(await page.$eval("#org-context .orb-menu-sub:not([hidden])",n=>getComputedStyle(n).position!=="fixed"));assert.ok(await page.$eval("#org-context",n=>{const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;}));
 await page.keyboard.press("Escape");await page.keyboard.press("Escape");
 console.log("5.73 Chromium: ações diretas, ausência de redundâncias, teclado, submenu lateral/inline, movimentação real e viewport mobile.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
