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
  const context=await browser.createBrowserContext(),page=await context.newPage();await page.setViewport({...viewport,isMobile:viewport.width<600,hasTouch:viewport.width<600});if(viewport.width<600)await page.setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/125.0.0.0 Mobile Safari/537.36");
  await page.evaluateOnNewDocument(()=>{const NativeDate=Date,offset=new NativeDate(2027,9,31,12).getTime()-NativeDate.now();class TestDate extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}}window.Date=TestDate;});
  await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
  await page.waitForFunction(()=>window.OrbitaBootState==="ready",{timeout:20000});
  await page.evaluate(()=>{const C=window.OrbitaCore;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:6}));C.state.evolution.settings.strictness="strict";C.state.evolution.settings.bossSound=false;C.save();C.openPreferences("mentor");});
  await page.waitForSelector(".s4-mentor-hero");
  await page.click(".s4-hero-intro summary");assert.equal(await page.$eval(".s4-hero-intro",e=>e.open),true);
  await page.click('[data-s4="bossPicker"]');
  await page.waitForSelector(".s4-picker-card");assert.equal(await page.$(".s4-picker-card").then(x=>x.length),4);
  await page.click(".s4-picker-intro summary");assert.equal(await page.$eval(".s4-picker-intro",e=>e.open),true);
  assert.equal(await page.evaluate(()=>window.OrbitaCore.state.evolution.settings.strictness),"strict");
  await page.click('#modal-host [data-action="closeModal"]');
  const originalBg=await page.evaluate(()=>getComputedStyle(document.body).getPropertyValue("--bg"));
  const choose=async profile=>{await page.click('[data-s4="bossPicker"]');await page.click('[data-s4="bossChoose"][data-profile="'+profile+'"]');};
  await choose("hard");
  await page.waitForSelector('[data-backstage="admission"]');assert.equal(await page.$('[data-backstage="admission"] .s4-backstage-message').then(x=>x.length),4);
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
  await page.evaluate(()=>window.OrbitaCore.openPreferences("appearance"));
  assert.ok(await page.$("#s4-seasonal-hard"));
  await page.evaluate(()=>window.OrbitaCore.openPreferences("timer"));
  assert.ok(await page.$("#s7-setting-bossVolume"));
  await page.evaluate(()=>window.OrbitaCore.openPreferences("mentor"));
  await choose("strict");
  for(const id of ["s4-bossAmbient","s4-bossEffects","s4-bossSound","s4-bossTrack","s4-bossInterventionSound"])assert.equal(await page.$("#"+id),null);
  await page.evaluate(()=>window.OrbitaCore.openPreferences("appearance"));
  assert.equal(await page.$("#s4-seasonal-hard"),null);assert.ok(await page.$("#s4-seasonal-voices"));
  await page.evaluate(()=>window.OrbitaCore.openPreferences("timer"));
  assert.equal(await page.$("#s7-setting-bossVolume"),null);assert.ok(await page.$("#s7-setting-volume"));
  await page.evaluate(()=>window.OrbitaCore.openPreferences("mentor"));
  assert.equal(await page.evaluate(()=>window.OrbitaCore.state.evolution.settings.bossAmbient),"subtle");

  await page.waitForFunction(()=>window.OrbitaCore.state.evolution.settings.strictness==="strict");
  await page.evaluate(()=>document.querySelector('[data-s4="evaluationMode"]').closest("details").open=true);await page.click('[data-mode="historical"][data-s4="evaluationMode"]');await page.waitForFunction(()=>window.OrbitaStage4.inspect.evaluationMode()==="historical");await page.evaluate(()=>document.querySelector('[data-s4="evaluationMode"]').closest("details").open=true);await page.click('[data-mode="current"][data-s4="evaluationMode"]');await page.waitForFunction(()=>window.OrbitaStage4.inspect.evaluationMode()==="current");
  assert.equal(await page.evaluate(()=>window.OrbitaStage4.inspect.bossRecurring()),false);
  assert.equal(await page.evaluate(()=>document.body.dataset.bossAmbient),"normal");
  await page.evaluate(()=>{window.OrbitaCore.state.settings.motion=true;window.OrbitaCore.openPreferences("about");});
  await page.waitForSelector(".s4-backstage-thread");
  assert.match(await page.$eval(".s4-backstage-chat",e=>e.dataset.backstage),/festival-2027-10-31-halloween/);
  const conversation=await page.$eval(".s4-backstage-chat",e=>e.dataset.backstage);
  assert.equal(await page.$(".s4-backstage-chat input,.s4-backstage-chat textarea,.s4-backstage-chat button").then(x=>x.length),0);
  await page.waitForSelector(".s4-backstage-typing:not([hidden])",{visible:true});await page.waitForSelector(".s4-backstage-live [data-story-index]:not([hidden])",{visible:true});
  const beforeLeave=await page.evaluate(()=>JSON.parse(localStorage.getItem("orbita:backstage:v1")).stories);
  await page.evaluate(()=>window.OrbitaCore.render());assert.equal(await page.$eval(".s4-backstage-chat",e=>e.dataset.backstage),conversation);
  assert.ok(await page.evaluate((id,n)=>JSON.parse(localStorage.getItem("orbita:backstage:v1")).stories[id].shown>=n,conversation,beforeLeave[conversation].shown));
  await page.evaluate(()=>window.OrbitaCore.openPreferences("data"));
  const paused=await page.evaluate(id=>JSON.parse(localStorage.getItem("orbita:backstage:v1")).stories[id].shown,conversation);
  await new Promise(r=>setTimeout(r,3000));
  assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem("orbita:backstage:v1")).stories[id].shown,conversation),paused);
  await page.evaluate(()=>{window.OrbitaCore.state.settings.motion=false;window.OrbitaCore.openPreferences("about");});
  assert.equal(await page.$(".s4-backstage-live [data-story-index][hidden]").then(x=>x.length),0);
  assert.equal(await page.$eval(".s4-backstage-typing",n=>n.hidden),true);
  assert.ok(await page.$(".s4-backstage-live [data-story-index]").then(x=>x.length)>=10);
  await page.evaluate(()=>window.OrbitaCore.go("inicio"));assert.equal(await page.$(".s4-backstage-chat"),null);
  assert.equal(await page.$eval("#view",e=>e.dataset.festival),"halloween");
  assert.equal(await page.$eval(".s4-date-special",n=>n.dataset.labelState),"1");
  assert.ok(await page.$('[data-s4="seasonalEdit"]'));
  await page.click(".s4-date-star");assert.equal(await page.$eval(".s4-date-special",n=>n.dataset.labelState),"0");
  await page.click(".s4-date-star");assert.equal(await page.$eval(".s4-date-special",n=>n.dataset.labelState),"1");
  await page.click(".s4-date-special-name");assert.equal(await page.$eval(".s4-date-special",n=>n.dataset.labelState),"2");
  assert.match(await page.$eval(".s4-date-special-full",e=>e.textContent),/Halloween/);
  assert.equal(await page.$eval(".s4-date-special-full",n=>n.scrollWidth<=n.clientWidth+1),true);
  await page.click(".s4-date-close");assert.equal(await page.$eval(".s4-date-special",n=>n.dataset.labelState),"0");
  await page.evaluate(()=>{const C=window.OrbitaCore;C.state.date="2027-10-12";C.render();});
  await page.click(".s4-date-star");await page.click(".s4-date-special-name");
  assert.match(await page.$eval(".s4-date-special-full",e=>e.textContent),/Nossa Senhora Aparecida/);assert.equal(await page.$('[data-s4="seasonalEdit"]'),null);
  assert.ok(await page.$eval(".s4-date-special-full",n=>n.scrollWidth<=n.clientWidth+1));
  await page.evaluate(()=>{const C=window.OrbitaCore;C.state.date="2027-10-13";C.render();});assert.equal(await page.$(".s4-date-special"),null);
  await page.evaluate(()=>{const C=window.OrbitaCore;C.state.date="2027-12-25";C.render();});
  assert.equal(await page.$eval("#view",e=>e.dataset.festival),undefined);
  assert.equal(await page.$eval(".s4-date-special",n=>n.dataset.labelState),"2");assert.match(await page.$eval(".s4-date-star",n=>n.getAttribute("aria-label")),/Natal/);
  await page.evaluate(()=>window.OrbitaCore.openPreferences("appearance"));
  await page.click(".s4-seasonal-options summary");await page.click("#s4-seasonal-enabled");
  await page.evaluate(()=>{const C=window.OrbitaCore;C.state.date=C.today();C.go("inicio");});
  assert.equal(await page.$(".s4-date-special"),null);assert.equal(await page.$eval("#view",e=>e.dataset.festival),undefined);
  await page.evaluate(()=>window.OrbitaCore.openPreferences("mentor"));
  const academic=await page.evaluate(()=>JSON.stringify({closed:window.OrbitaCore.state.evolution.closed,profileEvents:window.OrbitaCore.state.evolution.mentor.profileEvents,strictness:window.OrbitaCore.state.evolution.settings.strictness,admitted:window.OrbitaCore.state.evolution.mentor.hardAdmitted}));
  assert.equal(await page.$eval("#s4-bossVoice",e=>e.getClientRects().length),0);
  await page.click(".s4-story-advanced > summary");await page.click(".s4-story-advanced > .pref-detail-body > details > summary");
  await page.evaluate(()=>{const b=document.querySelector('[data-s4="bossResetStory"]');b.closest("details").open=true;});
  await page.click('[data-s4="bossResetStory"]');await page.click('[data-s4="bossResetStoryConfirm"]');
  await page.waitForSelector('[data-backstage="reset-story"]');
  assert.equal(await page.evaluate(()=>JSON.stringify({closed:window.OrbitaCore.state.evolution.closed,profileEvents:window.OrbitaCore.state.evolution.mentor.profileEvents,strictness:window.OrbitaCore.state.evolution.settings.strictness,admitted:window.OrbitaCore.state.evolution.mentor.hardAdmitted})),academic);
  await page.evaluate(()=>window.OrbitaCore.openPreferences("timer"));
  await page.waitForSelector("#s7-setting-diarySounds");
  assert.equal(await page.$eval("#s7-setting-diaryWrite",e=>e.checked),true);
  assert.equal(await page.$eval("#s7-setting-interactionSounds",e=>e.checked),false);
  await context.close();
 }
 console.log("5.91: admissão, digitação persistente, datas expansíveis, reset e preferências no Chromium desktop/mobile.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
