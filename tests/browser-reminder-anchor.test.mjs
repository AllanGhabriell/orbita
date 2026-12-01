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
 const page=await browser.newPage();
 await page.setViewport({width:1180,height:850,deviceScaleFactor:1});
 await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage8,{timeout:20000});
 for(const viewport of [{width:1180,height:850},{width:390,height:720}]){
  await page.setViewport(viewport);
  for(const [x,y] of [[20,20],[viewport.width-80,20],[20,viewport.height-130],[viewport.width-80,viewport.height-130]]){
   await page.evaluate(({x,y})=>{const R=window.OrbitaStage8.inspect;R.closePanel();Object.assign(R.layout,{x,y,width:340,height:430,panelX:700,panelY:200,locked:false});window.OrbitaCore.render();},{x,y});
   const before=await page.$eval("#s8-floating-root",e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
   await page.click('[data-s8="toggle"]');
   const open=await page.$eval("#s8-floating-root",e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
   assert.ok(open.x<=before.x+before.w&&open.x+open.w>=before.x);
   assert.ok(open.y<=before.y+before.h&&open.y+open.h>=before.y);
   assert.ok(open.x>=7&&open.x+open.w<=viewport.width-7);
   assert.ok(open.y>=7&&open.y+open.h<=viewport.height-(viewport.width<=760?82:10));
   await page.click('[data-s8="close"]');
   const after=await page.$eval("#s8-floating-root",e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
   assert.deepEqual(after,before);
  }
 }
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
