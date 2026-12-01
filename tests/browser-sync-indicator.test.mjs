// Fluxo real de DOM/HTML5 no Chromium. Os testes de VM não executam validação nativa de formulários.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,stat} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {resolve,extname,sep} from "node:path";
import puppeteer from "puppeteer-core";

const chrome=["google-chrome","google-chrome-stable","chromium","chromium-browser"].map(name=>spawnSync("which",[name],{encoding:"utf8"})).find(r=>r.status===0)?.stdout.trim();
if(!chrome)throw Error("É necessário Chrome/Chromium para validar o indicador.");
const root=resolve(new URL("../",import.meta.url).pathname);
const types={".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".html":"text/html; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webmanifest":"application/manifest+json"};
const server=createServer(async(req,res)=>{
 try{
  const path=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  // A conexão real com o Supabase não é necessária para verificar o formulário.
  if(path==="/config.js"){res.writeHead(200,{"Content-Type":"text/javascript"});return res.end("window.ORBITA_SUPABASE=null;");}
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
 for(const mobile of [false,true]){
  const page=await browser.newPage();if(mobile)await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
  await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage5&&!!window.OrbitaStage8,{timeout:20000});
  const button="#storage-indicator",flag="#s5-status-flag",panel="#s5-status-details";
  assert.equal(await page.$eval(button,e=>e.hasAttribute("title")),false);
  assert.equal(await page.$eval(panel,e=>e.hidden),true);
  await page.evaluate(()=>{const b=document.getElementById("storage-indicator");b.dataset.sync="synced";b.dataset.persistent="false";document.getElementById("s5-status-flag").textContent="Ativo";});
  if(!mobile){
   await page.mouse.move(1,1);await page.waitForFunction(sel=>parseFloat(getComputedStyle(document.querySelector(sel)).opacity)===0,{},flag);
   await page.hover(button);await page.waitForFunction(sel=>parseFloat(getComputedStyle(document.querySelector(sel)).opacity)===1,{},flag);
   assert.equal(await page.$eval(panel,e=>getComputedStyle(e).display),"none","hover não abre detalhes");
   await page.click(button);
  }else await page.tap(button);
  assert.equal(await page.$eval(panel,e=>e.hidden),false);assert.equal(await page.$eval(button,e=>e.getAttribute("aria-expanded")),"true");
  if(mobile)await page.tap(button);else await page.keyboard.press("Escape");
  assert.equal(await page.$eval(panel,e=>e.hidden),true);
  if(!mobile)await page.mouse.move(1,1);
  await page.evaluate(()=>{const b=document.getElementById("storage-indicator");b.blur();b.dataset.sync="offline";b.dataset.persistent="true";document.getElementById("s5-status-flag").textContent="Offline";});
  await page.waitForFunction(sel=>parseFloat(getComputedStyle(document.querySelector(sel)).opacity)===1,{},flag);
  assert.equal(await page.$eval(panel,e=>e.hidden),true);
  await page.close();
 }
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
