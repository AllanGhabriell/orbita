import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {spawnSync} from "node:child_process";
import puppeteer from "puppeteer-core";

test("editor de tempo: prévia, suspensão e preferência no navegador",async()=>{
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
  page.on("pageerror",err=>errors.push(err.message));
  await page.evaluateOnNewDocument(()=>{const R=Date;let offset=R.parse("2026-11-04T12:00:00Z")-R.now();window.Date=class extends R{constructor(...args){super(...(args.length?args:[R.now()+offset]));}static now(){return R.now()+offset;}};window.advanceTimerTest=ms=>{offset+=ms;};});
  await page.goto("http://127.0.0.1:"+server.address().port+"/index.html#inicio",{waitUntil:"load"});
  await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage7,{timeout:20000});
  await page.evaluate(()=>{
   const c=window.OrbitaCore,t=window.OrbitaStage3.inspect,date=c.today();
   c.state.date=date;
   c.state.availability.weekly[new Date().getDay()]={mode:"hours",hours:4};
   t.model.sessions.push({id:"browser-test-study",date,kind:"supplement",cycleId:"",plannedMin:90,status:"pending",discipline:"Matemática",area:"ENEM",archived:false,createdAt:new Date().toISOString()});
   c.save();c.go("inicio");
  });
  await page.waitForSelector('[data-s7="start"][data-id="browser-test-study"]');
  await page.click('[data-s7="start"][data-id="browser-test-study"]');
  await page.waitForSelector(".s7-timer.s7-running");
  assert.match(await page.$eval(".study-home-panel .s7-timer",el=>el.textContent),/Em estudo/);

  await page.click("#s7-trigger-more");
  await page.click('.s7-timer [data-s7="correct"]');
  await page.waitForSelector("#s7-quick-form");
  const before=await page.evaluate(()=>{const t=window.OrbitaStage7.inspect;return t.studyMs(t.model.records["browser-test-study"]);});
  await page.evaluate(()=>window.advanceTimerTest(180000));
  assert.equal(await page.evaluate(()=>{const t=window.OrbitaStage7.inspect;return t.studyMs(t.model.records["browser-test-study"]);}),before);
  await page.click('#s7-quick-form [data-s7="quickPreset"][data-minutes="5"]');
  assert.match(await page.$eval("[data-s7-quick-preview]",e=>e.textContent),/Estudo/);
  await page.click('#s7-quick-form button[type="submit"]');
  await page.waitForFunction(()=>!document.querySelector("#s7-quick-form"));
  assert.equal(await page.evaluate(()=>window.OrbitaStage7.inspect.model.records["browser-test-study"].corrections.at(-1).creditedStudyMs),300000);
  await page.evaluate(()=>window.OrbitaCore.go("configuracoes"));
  await page.waitForFunction(()=>Number.isFinite(window.OrbitaStage7.inspect.model.active.configurationAt));
  await page.evaluate(()=>window.advanceTimerTest(60000));
  await page.evaluate(()=>window.OrbitaCore.go("inicio"));
  await page.waitForFunction(()=>!window.OrbitaStage7.inspect.model.active.configurationAt);
  assert.equal(await page.evaluate(()=>window.OrbitaStage7.inspect.model.active.phase),"running");
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
});
