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
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&window.ORBITA_VERSION==="5.76"&&!!window.OrbitaAgenda&&!!window.OrbitaCouncilExport&&!!window.OrbitaStage7,{timeout:20000});
 await page.evaluate(()=>{const C=window.OrbitaCore;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));C.save();C.render();});
 const click=async selector=>{await page.waitForSelector(selector,{visible:true});await page.click(selector);};
 const area=()=>page.$eval("#view",e=>e.dataset.area);



 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaOrganize);
 const ids=await page.evaluate(()=>{const C=window.OrbitaCore,S=window.OrbitaStage3.inspect;const f=S.saveFolder("Preparação para Engenharia"),c=S.saveCycle({title:"ENEM",area:"ENEM",folderId:f.id,defaultMin:90});const x=S.saveSubject({cycleId:c.id,title:"Física",targetSessions:1});const d=S.saveCycle({title:"Eletrônica",area:"IFPB",folderId:f.id,defaultMin:60});S.saveSubject({cycleId:d.id,title:"Circuitos",targetSessions:1});C.save();C.render();return {f:f.id,c:c.id,d:d.id,x:x.id};});
 const options=sel=>page.$$eval(sel+" option",ns=>ns.map(n=>[n.value,n.textContent]));
 const none=async sel=>assert.ok(!(await options(sel)).some(x=>x[0]==="@none"),"Sem pasta ausente: "+sel);
 const has=async sel=>assert.ok((await options(sel)).some(x=>x[0]==="@none"),"Sem pasta presente: "+sel);
 await click('.nav-button[data-nav="planejamento"]');await click('.orb-area-tabs [data-s3="openPlanner"]');await none("#s3-plan-folder");
 await click('[data-s3="planAdd"]');await none("#s3-quick-folder");assert.deepEqual((await options("#s3-quick-folder")).map(x=>x[1]),["Todas","Preparação para Engenharia"]);await click('[data-action="closeModal"]');
 await click('[data-s3="planBatch"]');await none("#s3-batch-folder");await click('[data-action="closeModal"]');
 const loose=await page.evaluate(()=>{const C=window.OrbitaCore,S=window.OrbitaStage3.inspect;const c=S.saveCycle({title:"Curso livre",area:"Curso",defaultMin:45});S.saveSubject({cycleId:c.id,title:"Inglês",targetSessions:1});C.save();C.render();return c.id;});
 await has("#s3-plan-folder");await click('[data-s3="planAdd"]');await has("#s3-quick-folder");await page.select("#s3-quick-folder","@none");assert.equal(await page.$eval("#s3-quick-cycle",n=>n.value),loose);await click('[data-action="closeModal"]');
 await page.select("#s3-plan-folder","@none");await page.evaluate(({loose,f})=>{const C=window.OrbitaCore,S=window.OrbitaStage3.inspect;S.moveCycle(loose,f);C.save();C.render();},{loose,f:ids.f});
 await none("#s3-plan-folder");assert.equal(await page.$eval("#s3-plan-folder",n=>n.value),"");
 await click('[data-s3="planAdd"]');await none("#s3-quick-folder");assert.equal(await page.$eval("#s3-quick-folder",n=>n.value),"");assert.equal((await options("#s3-quick-cycle")).length,3);await click('[data-action="closeModal"]');
 const sessions=await page.evaluate(({c,x})=>{const C=window.OrbitaCore,S=window.OrbitaStage3.inspect,T=window.OrbitaStage7.inspect;const r=S.planCreate({cycleId:c,subjectId:x,date:C.today(),mode:"specific",plannedMin:90,count:1})[0];S.setSessionStatus(r.id,"done",90,"");const q={id:"independent-history",date:C.today(),kind:"supplement",cycleId:"",plannedMin:45,actualMin:45,status:"done",discipline:"Inglês independente",area:"Curso",archived:false,createdAt:new Date().toISOString()};S.model.sessions.push(q);for(const [a,m] of [[r,90],[q,45]])T.model.records[a.id]={sessionId:a.id,startedAt:new Date().toISOString(),studyMs:m*60000,pauseMs:0,pauses:[]};C.save();C.render();return {r:r.id,q:q.id};},ids);
 await has("#s3-plan-folder");await click('[data-s3="planAdd"]');await none("#s3-quick-folder");await click('[data-action="closeModal"]');
 await click('.nav-button[data-nav="perfil"]');await click('.orb-area-tabs [data-s3="studyStats"]');await click('[data-profile-act="filters"][data-profile-scope="study"]');
 await has('[data-profile-scope="study"][data-profile-filter="folder"]');await page.select('[data-profile-scope="study"][data-profile-filter="folder"]',"@none");assert.match(await page.$eval("#profile-study-results",n=>n.innerText),/Inglês independente/);
 await click('.orb-area-tabs [data-s4="viewTiming"]');await click('[data-profile-act="filters"][data-profile-scope="timer"]');await has('[data-profile-scope="timer"][data-profile-filter="folder"]');await page.select('[data-profile-scope="timer"][data-profile-filter="folder"]',"@none");assert.match(await page.$eval("#profile-timer-results",n=>n.innerText),/Inglês independente/);
 await page.evaluate(({q})=>{const C=window.OrbitaCore,S=window.OrbitaStage3.inspect,T=window.OrbitaStage7.inspect;S.model.sessions=S.model.sessions.filter(x=>x.id!==q);delete T.model.records[q];C.save();C.render();},{q:sessions.q});
 await none('[data-profile-scope="timer"][data-profile-filter="folder"]');assert.equal(await page.$eval('[data-profile-scope="timer"][data-profile-filter="folder"]',n=>n.value),"");assert.match(await page.$eval("#profile-timer-results",n=>n.innerText),/Física/);
 await click('.orb-area-tabs [data-s3="studyStats"]');await none('[data-profile-scope="study"][data-profile-filter="folder"]');assert.equal(await page.$eval('[data-profile-scope="study"][data-profile-filter="folder"]',n=>n.value),"");
 console.log("5.76 Chromium: filtro Sem pasta contextual, atualização de seleção, formulários e histórico independente.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
