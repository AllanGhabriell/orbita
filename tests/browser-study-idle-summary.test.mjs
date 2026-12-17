import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {spawnSync} from "node:child_process";
import puppeteer from "puppeteer-core";

test("interrupção e resumo diário em Chromium desktop e mobile",async()=>{
 const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].map(name=>spawnSync("which",[name],{encoding:"utf8"})).find(r=>r.status===0)?.stdout.trim();
 if(!chrome)throw Error("Chromium não encontrado");
 const root=resolve(new URL("../",import.meta.url).pathname);
 const types={".js":"text/javascript",".css":"text/css",".html":"text/html",".svg":"image/svg+xml",".png":"image/png",".wav":"audio/wav",".webmanifest":"application/manifest+json"};
 const server=createServer(async(req,res)=>{
  try{
   const path=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
   if(path==="/stage5.js"){res.writeHead(200,{"Content-Type":"text/javascript"});return res.end("");}
   const location=resolve(root,"."+path.replace(/\/$/,"/index.html"));
   if(!location.startsWith(root+sep))throw Error("Fora do diretório");
   const content=await readFile(location);res.writeHead(200,{"Content-Type":types[extname(location)]||"application/octet-stream"});res.end(content);
  }catch(err){if(!res.headersSent)res.writeHead(404);res.end(String(err));}
 });
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 let browser;
 try{
  browser=await puppeteer.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
  for(const mobile of [false,true]){
   const context=await browser.createBrowserContext(),page=await context.newPage(),errors=[];
   page.on("pageerror",err=>errors.push(err.message));
   await page.setViewport(mobile?{width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true}:{width:1366,height:900});
   if(mobile)await page.setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36");
   await page.evaluateOnNewDocument(()=>{
    const R=Date;let time=Number(sessionStorage.getItem("testClock"))||R.parse("2026-12-17T12:00:00.000Z");
    window.Date=class extends R{constructor(...args){super(...(args.length?args:[time]));}static now(){return time;}};
    window.advanceIdleTest=ms=>{time+=ms;sessionStorage.setItem("testClock",String(time));window.OrbitaStage7.inspect.tick();};
   });
   await page.goto("http://127.0.0.1:"+server.address().port+"/index.html#inicio",{waitUntil:"load"});
   await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage7,{timeout:20000});
   if(mobile)assert.equal(await page.$eval("body",n=>n.dataset.orbMobile),"true");
   await page.evaluate(()=>{
    const c=window.OrbitaCore,t=window.OrbitaStage3.inspect,s=window.OrbitaStage7.inspect,date=c.today();
    c.state.date=date;c.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));
    const add=(id,d,status,actualMin,plannedMin=90)=>t.model.sessions.push({id,date:d,kind:"supplement",cycleId:"",plannedMin,status,actualMin,discipline:id,area:"ENEM",archived:false,createdAt:new Date().toISOString()});
    add("idle-study",date,"pending",null);add("prior-study",date,"done",25);add("partial-study",date,"pending",null);add("missed-study",date,"pending",null);add("other-date",c.addDays(date,-1),"done",20);
    s.model.records["prior-study"]={sessionId:"prior-study",studyMs:1500000,pauseMs:120000,pauses:[],corrections:[],unaccountedMs:1000000};
    s.model.records["other-date"]={sessionId:"other-date",studyMs:1200000,pauseMs:1200000,pauses:[],corrections:[]};
    s.model.settings.autoPauseMinutes=10;c.save();c.go("inicio");c.render();
   });
   const summary=()=>page.$$eval(".study-daily-summary .study-summary-stat",nodes=>nodes.map(n=>n.getAttribute("aria-label")));
   assert.deepEqual(await summary(),["Planejadas: 4","Concluídas: 1","Registrado: 0h25","Pausas: 0h02"]);
   await page.evaluate(()=>{
    const c=window.OrbitaCore,t=window.OrbitaStage3.inspect,s=window.OrbitaStage7.inspect;
    t.setSessionStatus("partial-study","progress",10,"");t.setSessionStatus("missed-study","notdone",null,"");
    s.model.records["partial-study"]={sessionId:"partial-study",studyMs:600000,pauseMs:180000,pauses:[],corrections:[]};c.save();c.render();
   });
   assert.deepEqual(await summary(),["Planejadas: 4","Concluídas: 1","Parciais: 1","Não realizadas: 1","Registrado: 0h35","Pausas: 0h05"]);
   const click=selector=>mobile?page.tap(selector):page.click(selector);
   await click('[data-s7="start"][data-id="idle-study"]');
   await page.waitForSelector(".s7-timer.s7-running");
   await page.evaluate(()=>window.advanceIdleTest(600000));
   await click('.s7-timer [data-s7="pause"]');
   await page.evaluate(()=>window.advanceIdleTest(60000));
   assert.equal(await page.$eval('[data-s7-el="dayPause"]',el=>el.textContent),"0h06");
   await click('.s7-timer [data-s7="resume"]');
   await page.evaluate(()=>window.advanceIdleTest(90*60000+100000));
   await page.waitForSelector(".s7-timer.s7-idle");
   assert.equal(await page.$eval('[data-s7-el="clock"]',el=>el.textContent),"00:01:40");
   assert.equal(await page.$eval('[data-s7-el="study"]',el=>el.textContent),"01:40:00");
   assert.equal(await page.$eval('[data-s7-el="dayPause"]',el=>el.textContent),"0h06");
   await click('#s7-alarm-host [data-s7="alarmReviewIdle"]');
   await page.waitForSelector('#s7-alarm-host[hidden]');
   const toggle='[data-s3="toggleStudySummary"]';await click(toggle);
   assert.equal(await page.$(".study-daily-summary"),null);assert.ok(await page.$(".s7-timer.s7-idle"));
   await click(toggle);assert.equal((await summary()).at(-1),"Pausas: 0h06");
   await click('[data-s7-idle-include]');
   assert.equal(await page.$eval('[data-s7-idle-include]',n=>n.checked),true);
   await page.evaluate(()=>window.OrbitaCore.render());
   assert.equal(await page.$eval('[data-s7-idle-include]',n=>n.checked),true);
   await page.reload({waitUntil:"load"});await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage7,{timeout:20000});
   await page.waitForSelector(".s7-timer.s7-idle");
   assert.equal(await page.$eval('[data-s7-idle-include]',n=>n.checked),false,"não confirmar apenas por recarga");
   assert.equal(await page.$eval('[data-s7-el="clock"]',el=>el.textContent),"00:01:40");
   // Contagem cresce sem qualquer clique e cabe na estrutura existente.
   await page.evaluate(()=>window.advanceIdleTest(20000));
   assert.equal(await page.$eval('[data-s7-el="clock"]',el=>el.textContent),"00:02:00");
   if(mobile){
    await page.setViewport({width:320,height:740,deviceScaleFactor:1,isMobile:true,hasTouch:true});
    await page.evaluate(()=>{const c=window.OrbitaCore;c.state.settings.theme="light";c.save();c.render();});
    assert.equal(await page.$eval("body",n=>n.dataset.theme),"light");
   }
   assert.ok(await page.$eval(".study-daily-panel",n=>{const r=n.getBoundingClientRect();return [...n.querySelectorAll(".study-summary-stat,.s7-idle-actions button,.s7-idle-choice,.s7-circle")].every(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.left>=r.left-1&&b.right<=r.right+1;});}),"sem transbordamento lateral");
   await click('[data-s7-idle-include]');page.once("dialog",d=>d.accept());
   await click('.s7-timer [data-s7="finishIdle"]');
   await page.waitForFunction(()=>window.OrbitaStage7.inspect.model.active===null);
   assert.deepEqual(await page.evaluate(()=>{const r=window.OrbitaStage7.inspect.model.records["idle-study"];return [r.studyMs,r.pauseMs,r.unaccountedMs];}),[102*60000,60000,0]);
   assert.equal((await summary()).at(-1),"Pausas: 0h06");
   assert.ok((await summary()).includes("Registrado: 2h17"));

   // Ajuste parcial no editor existente, inclusive um período menor que um minuto.
   await page.evaluate(()=>{
    const c=window.OrbitaCore,t=window.OrbitaStage3.inspect,s=window.OrbitaStage7.inspect;
    t.model.sessions.push({id:"seconds-study",date:c.today(),kind:"supplement",cycleId:"",plannedMin:1,status:"pending",discipline:"Segundos",area:"ENEM",archived:false});
    s.model.settings.autoPauseMinutes=5;c.save();c.render();
   });
   await click('[data-s7="start"][data-id="seconds-study"]');
   await page.evaluate(()=>window.advanceIdleTest(6*60000+42000));
   await click('#s7-alarm-host [data-s7="alarmReviewIdle"]');
   await click('.s7-timer [data-s7="correct"]');await page.waitForSelector("#s7-quick-seconds");
   assert.equal(await page.$eval("#s7-quick-seconds",e=>e.value),"42");
   await page.$eval("#s7-quick-seconds",e=>{e.value="20";e.dispatchEvent(new Event("input",{bubbles:true}));});
   await click('#s7-quick-form button[type="submit"]');
   await page.waitForFunction(()=>window.OrbitaStage7.inspect.model.active?.phase==="running");
   assert.deepEqual(await page.evaluate(()=>{const r=window.OrbitaStage7.inspect.model.records["seconds-study"];return [r.studyMs,r.pauseMs,r.unaccountedMs];}),[380000,0,22000]);
   assert.deepEqual(errors,[]);
   await context.close();
  }
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
});
