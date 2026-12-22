import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {spawnSync} from "node:child_process";
import puppeteer from "puppeteer-core";

for(const mode of ["Ctrl+Z","botão","toque"])test(mode+" restaura sessão e ciclo, inclusive em pausa",async()=>{
 const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].map(name=>spawnSync("which",[name],{encoding:"utf8"})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome)throw Error("Chromium não encontrado");
 const root=resolve(new URL("../",import.meta.url).pathname);
 const types={".js":"text/javascript",".css":"text/css",".html":"text/html",".svg":"image/svg+xml",".png":"image/png",".wav":"audio/wav",".webmanifest":"application/manifest+json"};
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,"http://localhost"),path=url.pathname;
   if(path==="/stage5.js"){res.writeHead(200,{"Content-Type":"text/javascript"});return res.end("");}
   const location=resolve(root,"."+path.replace(/\/$/,"/index.html"));
   if(!location.startsWith(root+sep))throw Error("Fora do diretório");
   const content=await readFile(location);
   res.writeHead(200,{"Content-Type":types[extname(location)]||"application/octet-stream"});
   res.end(content);
  }catch(err){if(!res.headersSent)res.writeHead(404);res.end(String(err));}
 });
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 let browser;
 try{
  browser=await puppeteer.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
  const page=await browser.newPage(),errors=[];
  if(mode==="toque"){
   await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
   await page.setUserAgent("Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36");
  }
  page.on("pageerror",err=>errors.push(err.message));
  await page.goto("http://127.0.0.1:"+server.address().port+"/index.html#inicio",{waitUntil:"load"});
  await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage7,{timeout:20000});
  await page.evaluate(()=>{
   const c=window.OrbitaCore,t=window.OrbitaStage3.inspect,date=c.today();
   c.state.date=date;
   c.state.availability.weekly[new Date().getDay()]={mode:"hours",hours:4};
   t.model.cycles.push({id:"c",title:"Ciclo",currentSubjectId:"a",stepNo:1,history:[]});
   for(const id of ["a","b"])t.model.subjects.push({id,title:id,cycleId:"c",targetSessions:1,order:id==="a"?0:1});
   t.model.sessions.push({id:"browser-test-study",date,kind:"cycle",cycleId:"c",subjectId:"a",stepNo:1,plannedMin:90,status:"pending",discipline:"Matemática",area:"ENEM",archived:false,createdAt:new Date().toISOString()});
   c.save();c.go("inicio");
  });
  if(mode==="botão"){
   await page.evaluate(()=>{
    const c=window.OrbitaCore;
    c.state.studies.sessions.push({id:"manual",date:c.today(),kind:"supplement",plannedMin:50,status:"progress",actualMin:20,discipline:"Teste",area:"ENEM",archived:false});
    c.save();c.render();
   });
   const manual='[data-s3="quickDone"][data-id="manual"]';
   await page.click(manual);
   assert.equal(await page.evaluate(()=>window.OrbitaUndo.undoCompletion("browser-test-study")),false);
   await page.click(manual);
   assert.deepEqual(await page.evaluate(()=>{
    const x=window.OrbitaCore.state.studies.sessions.find(x=>x.id==="manual");
    return [x.status,x.actualMin];
   }),["progress",20]);
  }
  await page.waitForSelector('[data-s7="start"][data-id="browser-test-study"]');
  await page.click('[data-s7="start"][data-id="browser-test-study"]');
  await page.waitForSelector(".s7-timer.s7-running");
  assert.match(await page.$eval(".study-home-panel .s7-timer",el=>el.textContent),/Em estudo/);

  const state=()=>page.evaluate(()=>{
   const s=window.OrbitaCore.state,r=s.timing.records["browser-test-study"],a=s.timing.active;
   return {phase:a?.phase,status:s.studies.sessions[0].status,step:s.studies.cycles[0].stepNo,study:r.studyMs,pause:r.pauseMs,goal:r.goalMin,pauses:r.pauses,gap:r.administrativeIntervals?.at(-1),since:a?.since,modal:!!document.querySelector('#modal-host [role="dialog"]')};
  });
  const shortcut=async redo=>{
   await page.keyboard.down("Control");if(redo)await page.keyboard.down("Shift");
   await page.keyboard.press("z");if(redo)await page.keyboard.up("Shift");await page.keyboard.up("Control");
  };
  await page.evaluate(()=>{const s=window.OrbitaCore.state.timing;s.active.since-=57*60000;s.records[s.active.sessionId].startedAt=new Date(s.active.since).toISOString();window.OrbitaCore.save();});
  for(const phase of ["running","paused"]){
   if(phase==="paused"){
    await page.click('.s7-timer [data-s7-context]',{button:"right"});
    await page.click('.s7-timer [data-s7="pause"][data-kind="preparation"]');
    await page.evaluate(()=>{const t=window.OrbitaCore.state.timing;t.active.since-=8000;t.records[t.active.sessionId].pauses.at(-1).startedAt=t.active.since;window.OrbitaCore.save();});
   }
   await page.click('.s7-timer [data-s7="finishChoices"]');
   page.once("dialog",d=>d.accept());await page.click('#modal-host [data-s7="finish"]');
   const done=await state();assert.equal(done.status,"done");assert.equal(done.step,2);assert.equal(done.modal,false);
   await new Promise(r=>setTimeout(r,150));
   const button='[data-s3="quickDone"][data-id="browser-test-study"]';
   if(mode==="Ctrl+Z")await shortcut(false);
   else if(mode==="toque")await page.tap(button);
   else await page.click(button);
   const restored=await state();assert.equal(restored.phase,phase,JSON.stringify(restored));assert.equal(restored.step,1);assert.equal(restored.status,"progress");
   assert.ok(restored.study>=57*60000&&Math.abs(restored.study-done.study)<100);assert.equal(restored.goal,90);
   assert.ok(restored.gap.end-restored.gap.start>=100);assert.equal(restored.since,restored.gap.end);
   if(phase==="paused"){assert.ok(restored.pause>=8000);assert.equal(restored.pauses.at(-1).kind,"preparation");assert.equal(restored.pauses.at(-1).endedAt,null);}
   if(mode==="toque")continue;
   await shortcut(true);assert.equal((await state()).step,2);assert.equal((await state()).study,done.study);
   await shortcut(false);assert.equal((await state()).phase,phase);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
});
