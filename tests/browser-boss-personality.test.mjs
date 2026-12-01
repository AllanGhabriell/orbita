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

 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const page=await browser.newPage();await page.setViewport(viewport);
  await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
  await page.waitForFunction(()=>window.OrbitaBootState==="ready",{timeout:20000});
  await page.evaluate(()=>{const C=window.OrbitaCore;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:6}));C.state.evolution.settings.strictness="strict";C.state.evolution.settings.bossSound=false;C.save();C.openPreferences("mentor");});
  const originalBg=await page.evaluate(()=>getComputedStyle(document.body).getPropertyValue("--bg"));
  const choose=async profile=>{await page.click(".s4-boss-menu>summary");await page.click('[data-s4="bossPicker"]');await page.click('[data-s4="bossChoose"][data-profile="'+profile+'"]');};
  await choose("hard");
  await page.waitForSelector('[data-s4="bossNext"]');await page.click('[data-s4="bossNext"]');await page.click('[data-s4="bossNext"]');
  await page.waitForSelector("#s4-boss-term-one");
  for(const key of ["one","two","three"])await page.click("#s4-boss-term-"+key);
  await page.click('[data-s4="bossAccept"]');
  await page.waitForFunction(()=>window.OrbitaCore.state.evolution.settings.strictness==="hard");
  await page.waitForFunction(()=>document.body.dataset.bossAmbient==="red");
  const before=await page.evaluate(()=>getComputedStyle(document.body).getPropertyValue("--bg"));
  await page.evaluate(()=>{document.querySelector("#s4-bossAmbient").closest("details").open=true;});
  await page.select("#s4-bossAmbient","normal");
  await page.waitForFunction(()=>document.body.dataset.bossAmbient==="normal");
  assert.equal(before,originalBg);assert.equal(await page.evaluate(()=>getComputedStyle(document.body).getPropertyValue("--bg")),before);assert.equal(await page.$("#s4-bossVoice"),null);
  await page.evaluate(()=>{document.querySelector("#s4-bossAmbient").closest("details").open=true;});
  await page.select("#s4-bossAmbient","subtle");await page.waitForFunction(()=>document.body.dataset.bossAmbient==="subtle");
  await choose("strict");
  await page.waitForFunction(()=>window.OrbitaCore.state.evolution.settings.strictness==="strict");
  await page.evaluate(()=>document.querySelector('[data-s4="evaluationMode"]').closest("details").open=true);await page.click('[data-mode="historical"][data-s4="evaluationMode"]');await page.waitForFunction(()=>window.OrbitaStage4.inspect.evaluationMode()==="historical");await page.evaluate(()=>document.querySelector('[data-s4="evaluationMode"]').closest("details").open=true);await page.click('[data-mode="current"][data-s4="evaluationMode"]');await page.waitForFunction(()=>window.OrbitaStage4.inspect.evaluationMode()==="current");
  assert.equal(await page.evaluate(()=>window.OrbitaStage4.inspect.bossRecurring()),false);
  assert.equal(await page.evaluate(()=>document.body.dataset.bossAmbient),"normal");
  await page.evaluate(()=>window.OrbitaCore.openPreferences("timer"));
  await page.waitForSelector("#s7-setting-diarySounds");
  assert.equal(await page.$eval("#s7-setting-diaryWrite",e=>e.checked),true);
  assert.equal(await page.$eval("#s7-setting-interactionSounds",e=>e.checked),false);
  await page.close();
 }
 console.log("5.82: admissão, retorno, ambientação e preferências no Chromium desktop/mobile.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
