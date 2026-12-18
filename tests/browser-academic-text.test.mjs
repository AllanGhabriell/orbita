import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {resolve,extname,sep} from "node:path";
import puppeteer from "puppeteer-core";
const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].map(name=>spawnSync("which",[name],{encoding:"utf8"})).find(r=>r.status===0)?.stdout.trim();
if(!chrome)throw Error("Chromium necessário.");
const root=resolve(new URL("../",import.meta.url).pathname),types={".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".html":"text/html; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webmanifest":"application/manifest+json"};
const server=createServer(async(req,res)=>{try{
 const path=decodeURIComponent(new URL(req.url,"http://localhost").pathname),file=resolve(root,"."+path.replace(/\/$/,"/index.html"));
 if(!file.startsWith(root+sep))throw Error("path");
 if(path==="/stage5.js"){res.writeHead(200,{"Content-Type":"text/javascript"});return res.end("");}
 res.writeHead(200,{"Content-Type":types[extname(file)]||"application/octet-stream"});res.end(await readFile(file));
}catch(err){if(!res.headersSent)res.writeHead(404);res.end(String(err));}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
const address="http://127.0.0.1:"+server.address().port+"/index.html#inicio";
const description=["• Produtos equivalentes: frações e produtos.","• Fatoração: x² − x ≠ 0, Ω, µF, η, 30′, 15″, H₂O, 👨‍👩‍👧.","• Fórmula: frac(-b+-sqrt(b^2-4ac),2a)","• Fonte: [Aula](https://example.org/a_b?x=1&y=2)","• Referência: contato@ifpb.edu.br",...Array.from({length:70},(_,i)=>"• Revisão "+i+": compreender por que 360° correspondem a 60 minutos."),"Última linha íntegra."].join("\n");
try{
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 for(const mobile of [false,true]){
  const page=await browser.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewport(mobile?{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2}:{width:1280,height:900});
  if(mobile)await page.setUserAgent("Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36");
  await page.goto(address,{waitUntil:"load"});await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaText&&!!window.katex);
  await page.evaluate(()=>{const C=window.OrbitaCore;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:6}));C.go("inicio");window.OrbitaStage8.inspect.openPanel();});
  await page.waitForSelector('[data-s8="new"]');await page.click('[data-s8="new"]');await page.waitForSelector("#s8-description");
  await page.$eval("#s8-title",n=>{n.value="Revisar sqrt(x)";n.dispatchEvent(new Event("input",{bubbles:true}));});
  await page.$eval("#s8-description",(n,value)=>{n.value=value;n.dispatchEvent(new Event("input",{bubbles:true}));},description);
  assert.equal(await page.$eval("#s8-description",n=>n.maxLength),-1);
  await page.waitForSelector("#s8-format-preview math");
  assert.equal(await page.$eval("#s8-format-preview a",a=>a.href),"https://example.org/a_b?x=1&y=2");
  await page.click('#s8-note-form button[type="submit"]');
  await page.waitForFunction(()=>window.OrbitaStage8.inspect.notes.some(n=>n.title==="Revisar sqrt(x)"));
  assert.equal(await page.evaluate(()=>window.OrbitaStage8.inspect.notes.find(n=>n.title==="Revisar sqrt(x)").description),description);
  await page.reload({waitUntil:"load"});await page.waitForFunction(()=>window.OrbitaBootState==="ready");
  assert.equal(await page.evaluate(()=>window.OrbitaStage8.inspect.notes.find(n=>n.title==="Revisar sqrt(x)").description),description);
  await page.evaluate(()=>window.OrbitaStage8.inspect.openPanel());await page.waitForSelector(".s8-note-title math");
  await page.evaluate(()=>window.OrbitaCore.openModal("Teste de campos compartilhados",'<div class="field"><label>Texto</label><textarea name="description"></textarea></div><p id="academic-display">sqrt(x) e https://example.org/a_b</p>'));
  await page.waitForSelector("#academic-display math");await page.waitForSelector("#academic-display a");
  await page.$eval('textarea[name="description"]',n=>{n.value="frac(a,b)";n.dispatchEvent(new Event("input",{bubbles:true}));});
  await page.waitForSelector(".orb-text-preview math");
  assert.equal(await page.$eval('textarea[name="description"]',n=>n.value),"frac(a,b)");
  assert.equal(await page.$eval("#academic-display a",a=>a.getAttribute("rel")),"noopener noreferrer");
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log("Chromium desktop e mobile: abertura, texto > 1.200, fórmulas, links, edição original, salvamento e recarga.");
}finally{await browser?.close();await new Promise(r=>server.close(r));}
