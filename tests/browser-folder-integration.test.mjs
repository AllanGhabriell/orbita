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
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&window.ORBITA_VERSION==="5.74"&&!!window.OrbitaAgenda&&!!window.OrbitaCouncilExport&&!!window.OrbitaStage7,{timeout:20000});
 await page.evaluate(()=>{const C=window.OrbitaCore;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));C.save();C.render();});
 const click=async selector=>{await page.waitForSelector(selector,{visible:true});await page.click(selector);};
 const area=()=>page.$eval("#view",e=>e.dataset.area);


 await page.waitForFunction(()=>!!window.OrbitaOrganize);
 const ids=await page.evaluate(()=>{const C=window.OrbitaCore,S=window.OrbitaStage3.inspect;const c=S.saveCycle({title:"ENEM",area:"ENEM",defaultMin:90});const x=S.saveSubject({cycleId:c.id,title:"Física",targetSessions:1});C.save();return {c:c.id,x:x.id};});
 await click('.nav-button[data-nav="planejamento"]');await click('.orb-area-tabs [data-s3="openPlanner"]');
 assert.equal(await page.$("#s3-plan-folder"),null);await click('[data-s3="planAdd"]');assert.equal(await page.$("#s3-quick-folder"),null);await click('[data-action="closeModal"]');
 const more=await page.evaluate(({c,x})=>{const C=window.OrbitaCore,S=window.OrbitaStage3.inspect,T=window.OrbitaStage7.inspect;const f=S.saveFolder("Formação"),empty=S.saveFolder("Vazia");S.moveCycle(c,f.id);const d=S.saveCycle({title:"Curso livre",area:"Curso",defaultMin:45});const y=S.saveSubject({cycleId:d.id,title:"Inglês",targetSessions:1});const r=S.planCreate({cycleId:c,subjectId:x,date:C.today(),mode:"specific",plannedMin:90,count:1})[0],q=S.planCreate({cycleId:d.id,subjectId:y.id,date:C.today(),mode:"specific",plannedMin:45,count:1})[0];S.setSessionStatus(r.id,"done",90,"");S.setSessionStatus(q.id,"done",45,"");for(const [a,m] of [[r,90],[q,45]])T.model.records[a.id]={sessionId:a.id,startedAt:new Date().toISOString(),studyMs:m*60000,pauseMs:0,pauses:[]};C.save();C.render();return {f:f.id,empty:empty.id,d:d.id,r:r.id,q:q.id};},ids);
 const {f,empty,d,r,q}=more;
 assert.ok(await page.$("#s3-plan-folder"));await page.select("#s3-plan-folder",f);assert.ok(await page.$('[data-plan-id="'+r+'"]'));assert.equal(await page.$('[data-plan-id="'+q+'"]'),null);
 await click('[data-s3="planAdd"]');assert.equal(await page.$eval("#s3-quick-folder",n=>n.value),f);assert.equal(await page.$eval("#s3-quick-cycle",n=>n.value),ids.c);
 await page.select("#s3-quick-folder",empty);assert.equal(await page.$eval("#s3-quick-cycle",n=>n.checkValidity()),false);assert.match(await page.$eval("#s3-quick-meta",n=>n.innerText),/Nenhum ciclo/);
 await page.select("#s3-quick-folder","@none");assert.equal(await page.$eval("#s3-quick-cycle",n=>n.value),d);assert.equal(await page.$eval('#s3-quick [name="plannedMin"]',n=>n.value),"45");
 await page.select("#s3-quick-folder","");assert.equal(await page.$$eval("#s3-quick-cycle option",n=>n.length),2);await click('[data-action="closeModal"]');
 await click('[data-s3="planBatch"]');assert.ok(await page.$("#s3-batch-folder"));await page.select("#s3-batch-folder","@none");assert.equal(await page.$eval('#s3-batch [name="cycleId"]',n=>n.value),d);await click('[data-action="closeModal"]');
 await click('.nav-button[data-nav="organizar"]');await page.type("#org-query","Física");assert.match(await page.$eval("#org-results",n=>n.innerText),/Formação/);await click('.org-cycle-card [data-org="menu"]');assert.equal(await page.$('#org-context [data-org="locateCycle"]'),null);await page.keyboard.press("Escape");await click('.org-folder-card[data-id="'+f+'"] [data-org="folderOpen"]');assert.match(await page.$eval(".org-folder-path",n=>n.innerText),/Formação/);
 await click('[data-org="folderBack"]');await click('.org-folder-card[data-id="'+f+'"] [data-org="menu"]');await click('#org-context [data-orb-menu-group]');await click('#org-context [data-org="folderPlanner"]');assert.equal(await area(),"planejamento");assert.equal(await page.$eval("#s3-plan-folder",n=>n.value),f);
 await click('.nav-button[data-nav="organizar"]');await click('.org-folder-card[data-id="'+f+'"] [data-org="menu"]');await click('#org-context [data-orb-menu-group]');await click('#org-context [data-org="folderStats"]');assert.equal(await area(),"perfil");assert.equal(await page.$eval('[data-profile-scope="study"][data-profile-filter="folder"]',n=>n.value),f);
 assert.match(await page.$eval("#profile-study-results",n=>n.innerText),/ENEM/);assert.doesNotMatch(await page.$eval("#profile-study-results",n=>n.innerText),/Curso livre/);
 await click('[data-profile-act="clearFolder"][data-profile-scope="study"]');assert.match(await page.$eval("#profile-study-results",n=>n.innerText),/Curso livre/);
 await click('.orb-area-tabs [data-s4="viewTiming"]');await click('[data-profile-act="filters"][data-profile-scope="timer"]');await page.select('[data-profile-scope="timer"][data-profile-filter="folder"]',f);assert.match(await page.$eval("#profile-timer-results",n=>n.innerText),/Física/);assert.doesNotMatch(await page.$eval("#profile-timer-results",n=>n.innerText),/Inglês/);
 await click('.nav-button[data-nav="organizar"]');await click('.org-folder-card[data-id="'+f+'"] [data-org="menu"]');await click('#org-context [data-org="deleteFolder"]');assert.equal(await page.$eval('input[name="deleteMode"][value="keep"]',n=>n.checked),true);await click('input[name="deleteMode"][value="all"]');await click("#org-study-form [type=submit]");
 assert.equal(await page.evaluate(({c,f,r,q})=>{const S=window.OrbitaStage3.inspect;return !S.folder(f)&&S.cycle(c).archived&&S.session(r)&&S.session(q)&&S.model.sessions.length===2;},{c:ids.c,f,r,q}),true);
 await click('.nav-button[data-nav="inicio"]');assert.equal(await page.$("#s3-plan-folder"),null);assert.equal(await page.$("[data-profile-filter=folder]"),null);
 console.log("5.74 Chromium: filtros opcionais, formulários, pesquisa, atalhos, estatísticas, cronômetro e exclusão protegida.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
