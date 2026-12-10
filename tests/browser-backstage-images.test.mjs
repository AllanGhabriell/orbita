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

  await page.evaluate(()=>{
   const C=window.OrbitaCore,B=window.OrbitaStage4.inspect.backstage;
   C.state.settings.seasonal={enabled:false};C.state.settings.motion=false;C.save();
   const scene=B.narrative.find(x=>x.id==="foto"),date=C.today();
   const key="orbita:backstage:v2",memory=JSON.parse(localStorage.getItem(key)||"{}");
   memory.daily={date,id:"foto",next:"",recent:["foto"],count:1};memory.stories={};
   localStorage.setItem(key,JSON.stringify(memory));
  });
  await page.reload({waitUntil:"load"});await page.waitForFunction(()=>window.OrbitaBootState==="ready");
  await page.evaluate(()=>window.OrbitaCore.openPreferences("about"));
  await page.waitForSelector(".s4-backstage-live .s4-backstage-attachment");
  assert.equal(await page.$$eval(".s4-backstage-live .s4-backstage-attachment",els=>els.length),2);
  await page.waitForFunction(()=>Array.from(document.querySelectorAll(".s4-backstage-live .s4-backstage-attachment img")).every(x=>x.complete&&x.naturalWidth>0));
  const attachment=await page.$(".s4-backstage-live .s4-backstage-attachment");await attachment.evaluate(el=>el.scrollIntoView({block:"center"}));await attachment.click();
  await page.waitForSelector("#modal-host .s4-backstage-enlarged");
  assert.ok(await page.$eval("#modal-host .s4-backstage-enlarged",el=>el.alt.includes("Implacável")));
  await page.click("#modal-host .modal-head [data-action=closeModal]");
  assert.equal(await page.$("#modal-host .s4-backstage-enlarged"),null);
  assert.equal(await page.$$eval(".s4-backstage-live .s4-backstage-attachment",els=>els.length),2);
  await page.reload({waitUntil:"load"});await page.waitForFunction(()=>window.OrbitaBootState==="ready");
  await page.evaluate(()=>window.OrbitaCore.openPreferences("about"));await page.waitForSelector(".s4-backstage-live .s4-backstage-attachment");
  assert.equal(await page.$$eval(".s4-backstage-live .s4-backstage-attachment",els=>els.length),2);
  await context.close();
 }
 console.log("6.21: anexos locais, ampliação, retorno ao chat, desktop e mobile.");
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
