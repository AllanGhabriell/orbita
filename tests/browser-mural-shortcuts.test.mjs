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
 const page=await browser.newPage();await page.setViewport({width:1180,height:850});
 await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage8,{timeout:20000});
 await page.evaluate(()=>{const R=window.OrbitaStage8.inspect;R.closePanel();Object.assign(R.layout,{x:20,y:100,width:340,height:430,locked:false});window.OrbitaCore.render();});
 await page.keyboard.press("l");await page.waitForSelector("#s8-panel");
 assert.equal(await page.$eval(".s8-panel-head",e=>e.dataset.controlsSide),"left");
 await page.click('[data-s8="settings"]');await page.waitForSelector(".s8-settings");
 await page.keyboard.press("Escape");assert.equal(await page.$(".s8-settings"),null);assert.ok(await page.$("#s8-panel"));
 await page.keyboard.press("Escape");assert.equal(await page.$("#s8-panel"),null);
 await page.keyboard.press("l");await page.waitForSelector("#s8-panel");
 await page.click('[data-s8="new"]');await page.waitForSelector("#s8-note-form");
 await page.focus('#s8-note-form input[name="title"]');await page.keyboard.type("l");assert.ok(await page.$("#s8-note-form"));
 page.once("dialog",d=>d.dismiss());await page.keyboard.press("Escape");assert.ok(await page.$("#s8-note-form"));
 page.once("dialog",d=>d.accept());await page.keyboard.press("Escape");assert.equal(await page.$("#s8-note-form"),null);assert.ok(await page.$("#s8-panel"));
 await page.keyboard.press("l");assert.equal(await page.$("#s8-panel"),null);
 await page.evaluate(()=>{const R=window.OrbitaStage8.inspect;R.layout.x=1080;window.OrbitaCore.render();});
 await page.keyboard.press("l");await page.waitForSelector("#s8-panel");assert.equal(await page.$eval(".s8-panel-head",e=>e.dataset.controlsSide),"right");
 await page.keyboard.press("Escape");assert.equal(await page.$("#s8-panel"),null);
 for(const [x,y,side,vertical] of [[20,20,"left","top"],[1080,20,"right","top"],[20,760,"left","bottom"],[1080,760,"right","bottom"]]){
  await page.evaluate(({x,y})=>{const R=window.OrbitaStage8.inspect;R.closePanel();Object.assign(R.layout,{x,y,width:340,height:430});window.OrbitaCore.render();},{x,y});
  await page.keyboard.press("l");await page.waitForSelector("#s8-panel");
  const result=await page.$eval("#s8-panel",panel=>{const head=panel.querySelector(".s8-panel-head"),buttons=[...head.querySelectorAll(".s8-head-tools button")];return {side:head.dataset.controlsSide,vertical:head.dataset.controlsVertical,edge:(head.dataset.controlsSide==="left"?buttons[0]:buttons.at(-1)).dataset.s8,headTop:head.getBoundingClientRect().top,listTop:panel.querySelector(".s8-note-list").getBoundingClientRect().top};});
  assert.equal(result.side,side);assert.equal(result.vertical,vertical);assert.equal(result.edge,"close");assert.equal(result.headTop<result.listTop,vertical==="top");
  await page.keyboard.press("Escape");assert.equal(await page.$("#s8-panel"),null);
 }
 await page.keyboard.press("l");await page.waitForSelector("#s8-panel");await page.click('[data-s8="settings"]');await page.waitForSelector("#s8-appearance-preview");
 await page.click('[data-s8="prefChoice"][data-key="background"][data-value="solid"]');
 assert.equal(await page.$eval("#s8-appearance-preview",e=>e.style.getPropertyValue("--s8-opacity")),"100%");
 assert.equal(await page.$eval("#s8-panel",e=>e.style.getPropertyValue("--s8-opacity")),"100%");
 await page.click('[data-s8="prefColor"][data-color="#34433b"]');
 assert.equal(await page.$eval("#s8-appearance-preview",e=>e.style.getPropertyValue("--s8-base")),"#34433b");
 await page.click("#s8-preview-toggle");assert.equal(await page.$eval("#s8-preview-toggle",e=>e.getAttribute("aria-expanded")),"false");assert.equal(await page.$eval("#s8-preview-scene",e=>getComputedStyle(e).display),"none");
 await page.click('[data-s8="prefColor"][data-color="#45344a"]');
 assert.equal(await page.$eval("#s8-panel",e=>e.style.getPropertyValue("--s8-base")),"#45344a");
 await page.click("#s8-preview-toggle");assert.equal(await page.$eval("#s8-preview-toggle",e=>e.getAttribute("aria-expanded")),"true");assert.equal(await page.$eval("#s8-appearance-preview",e=>e.style.getPropertyValue("--s8-base")),"#45344a");
 await page.click('[data-s8="resetAppearance"]');
 assert.equal(await page.$eval("#s8-appearance-preview",e=>e.style.getPropertyValue("--s8-opacity")),"28%");
 await page.keyboard.press("Escape");assert.equal(await page.$(".s8-settings"),null);
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
