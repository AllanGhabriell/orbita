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
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&window.ORBITA_VERSION==="5.75"&&!!window.OrbitaAgenda&&!!window.OrbitaCouncilExport&&!!window.OrbitaStage7,{timeout:20000});
 await page.evaluate(()=>{const C=window.OrbitaCore;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));C.save();C.render();});
 const click=async selector=>{await page.waitForSelector(selector,{visible:true});await page.click(selector);};
 const area=()=>page.$eval("#view",e=>e.dataset.area);
 assert.equal(await page.$("#view .orb-area-tabs"),null);

 await page.waitForFunction(()=>!!window.OrbitaOrganize);
 await page.evaluate(()=>{
  const C=window.OrbitaCore,p=C.state.planner,t=C.today(),s=window.OrbitaStage3.inspect;
  const date=C.addDays(t,1);
  p.entries.push(...Array.from({length:103},(_,i)=>({id:"org-"+i,type:"focus",title:i===0?"Devolver o quadro":"Atividade "+String(i).padStart(3,"0"),date,createdAt:t+"T12:00:00Z",priority:"medium",blockId:"",goalId:"",recurrence:{kind:"none"},archivedAt:i===102?t:""})));
  const c=s.saveCycle({title:"ENEM",area:"Natureza",defaultMin:90}),sub=s.saveSubject({cycleId:c.id,title:"Física",targetSessions:2});
  s.model.topics.push({id:"topic-test",subjectId:sub.id,title:"Termodinâmica",createdAt:t+"T12:00:00Z",archived:false});
  s.saveMethod({title:"Questões",description:"Resolver exercícios"});
  C.save();C.go("organizar");
 });
 assert.equal(await page.$$eval("#org-results .org-row",nodes=>nodes.length),40);
 assert.equal(await page.$eval("#org-filters",n=>n.hidden),true);
 assert.ok(await page.$eval(".org-scroll",n=>n.scrollHeight>n.clientHeight));
 await page.type("#org-query","quador");assert.match(await page.$eval("#org-results",n=>n.innerText),/Resultados semelhantes/);
 assert.equal(await page.$$eval("#org-results .org-row",nodes=>nodes.length),1);
 await page.click("#org-results .org-row",{button:"right"});assert.ok(await page.$('#org-context [data-s2="editEntry"]'));await page.keyboard.press("Escape");assert.equal(await page.$("#org-context"),null);
 await click('[data-org="selectMode"]');await click("[data-org-select]");assert.equal(await page.$eval("[data-org-select]",n=>getComputedStyle(n).appearance),"none");await click('[data-org="batchPin"][data-value="true"]');assert.equal(await page.evaluate(()=>window.OrbitaCore.state.planner.registryPinned["org-0"]),true);
 await click('[data-org="filters"]');assert.equal(await page.$eval("#org-filters",n=>n.hidden),false);
 await page.select("#org-archive","archived");assert.equal(await page.$$eval("#org-results .org-row",nodes=>nodes.length),0);
 await click('[data-org="clearFilters"]');assert.equal(await page.$$eval("#org-results .org-row",nodes=>nodes.length),40);
 await click('.orb-area-tabs [data-s3="openStudies"]');assert.ok(await page.$(".org-cycle-card"));await page.type("#org-query","termodinamica");assert.match(await page.$eval("#org-results",n=>n.innerText),/Termodinâmica/);
 await click('.org-cycle-card [data-org="menu"]');assert.ok(await page.$('#org-context [data-s3="editCycle"]'));await page.keyboard.press("Escape");
 await click('.orb-area-tabs [data-s3="openMethods"]');assert.match(await page.$eval("#org-results",n=>n.innerText),/Questões/);await page.type("#org-query","exercicios");assert.equal(await page.$$eval("#org-results .org-row",nodes=>nodes.length),1);
 await page.setViewport({width:390,height:844});assert.ok(await page.$eval(".org-panel",n=>n.scrollWidth<=n.clientWidth+2));
 console.log("Organizar: listas extensas, busca aproximada, filtros, seleção, menu contextual, estudos e modalidades.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
