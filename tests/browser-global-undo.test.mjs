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
 const url="http://127.0.0.1:"+address.port+"/index.html#inicio";
 async function setup(mobile){
  const context=await browser.createBrowserContext(),page=await context.newPage();
  await page.setViewport(mobile?{width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true}:{width:1180,height:850});
  if(mobile)await page.setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36");
  await page.goto(url,{waitUntil:"load"});
  await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaUndo,{timeout:20000});
  await page.evaluate(()=>{const R=window.OrbitaStage8.inspect,C=window.OrbitaCore;Object.assign(R.layout,{x:20,y:100,width:340,height:430,locked:false});R.openPanel();C.save();window.OrbitaUndo.invalidate();});
  await page.waitForSelector("#s8-panel");
  assert.equal(await page.evaluate(()=>window.OrbitaUndo.mobile()),mobile);
  return page;
 }
 async function chord(page,redo=false){
  await page.keyboard.down("Control");if(redo)await page.keyboard.down("Shift");await page.keyboard.press("KeyZ");if(redo)await page.keyboard.up("Shift");await page.keyboard.up("Control");
 }
 async function create(page,title){
  await page.click('[data-s8="new"]');await page.waitForSelector("#s8-note-form");
  await page.type('#s8-note-form input[name="title"]',title);
  await page.click('#s8-note-form button[type="submit"]');
  await page.waitForFunction(()=>window.OrbitaUndo.inspect.counts[0]>0&&window.OrbitaCore.state.reminders.length===1,{timeout:5000});
 }
 async function remove(page){
  await page.click("[data-s8-card]");await page.waitForSelector('[data-s8="remove"]',{visible:true});
  page.once("dialog",d=>d.accept());await page.click('[data-s8="remove"]');
  await page.waitForFunction(()=>window.OrbitaCore.state.reminders.length===0&&window.OrbitaUndo.inspect.counts[0]===2,{timeout:5000});
 }
 const pc=await setup(false);
 await create(pc,"Lembrete de teste");
 assert.equal(await pc.$('[data-action="undoToast"]'),null);
 await remove(pc);
 assert.equal(await pc.$('[data-action="undoToast"]'),null);
 await pc.evaluate(()=>document.activeElement?.blur());await chord(pc);
 await pc.waitForFunction(()=>window.OrbitaCore.state.reminders.length===1,{timeout:5000});
 assert.equal(await pc.evaluate(()=>window.OrbitaCore.state.reminders[0].title),"Lembrete de teste");
 await chord(pc,true);await pc.waitForFunction(()=>window.OrbitaCore.state.reminders.length===0,{timeout:5000});
 await chord(pc);await pc.waitForFunction(()=>window.OrbitaCore.state.reminders.length===1,{timeout:5000});
 await pc.click('[data-s8="new"]');await pc.waitForSelector("#s8-note-form");await pc.type('#s8-note-form input[name="title"]',"Texto");
 await chord(pc);assert.notEqual(await pc.$eval('#s8-note-form input[name="title"]',e=>e.value),"Texto");
 assert.equal(await pc.evaluate(()=>window.OrbitaCore.state.reminders.length),1);
 await pc.close();
 const phone=await setup(true);await create(phone,"Lembrete móvel");
 assert.equal(await phone.$('[data-action="undoToast"]'),null,"creation does not offer mobile undo");
 await remove(phone);
 await phone.waitForSelector('[data-action="undoToast"]',{visible:true});
 await phone.evaluate(()=>document.activeElement?.blur());await chord(phone);
 assert.equal(await phone.evaluate(()=>window.OrbitaCore.state.reminders.length),0);
 await phone.click('[data-action="undoToast"]');
 await phone.waitForFunction(()=>window.OrbitaCore.state.reminders.length===1,{timeout:5000});
 assert.equal(await phone.evaluate(()=>window.OrbitaCore.state.reminders[0].title),"Lembrete móvel");
 assert.equal(await phone.$('[data-action="undoToast"]'),null);
 await phone.click("[data-s8-card]");await phone.waitForSelector('[data-s8="edit"]',{visible:true});await phone.click('[data-s8="edit"]');await phone.waitForSelector("#s8-note-form");
 await phone.focus('#s8-note-form input[name="title"]');await phone.keyboard.press("End");
 await phone.type('#s8-note-form input[name="title"]'," editado");await phone.click('#s8-note-form button[type="submit"]');
 await phone.waitForFunction(()=>window.OrbitaCore.state.reminders[0]?.title.endsWith(" editado"));
 await new Promise(r=>setTimeout(r,100));assert.equal(await phone.$('[data-action="undoToast"]'),null,"editing does not offer mobile undo");
 await phone.close();
 console.log("OK: atalhos PC, edição nativa, exclusão/recuperação e oferta móvel.");
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
