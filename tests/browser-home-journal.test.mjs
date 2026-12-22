// Fluxo real de DOM/HTML5 no Chromium. Os testes de VM não executam validação nativa de formulários.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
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
 for(const mobile of [false,true]){
  const context=await browser.createBrowserContext(),page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));page.setDefaultTimeout(5000);
  await page.setViewport(mobile?{width:360,height:800,isMobile:true,hasTouch:true}:{width:1280,height:900});
  if(mobile)await page.setUserAgent("Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36");
  const click=async s=>{await page.waitForSelector(s,{visible:true});if(mobile)await page.tap(s);else await page.click(s);};
  await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
  await page.waitForFunction(()=>window.OrbitaBootState==="ready");
  const date=await page.evaluate(()=>{
   const c=window.OrbitaCore,d=(+c.today().slice(0,4)-1)+"-12-25";
   c.state.firstAccess=d;c.state.date=d;c.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:5}));
   c.save();c.render();return d;
  });
  assert.ok(await page.$(".s4-mentor-top + .journal-write + #theme-switch"));
  assert.equal(await page.$(".journal-leaf"),null);
  await click(".journal-write");
  assert.equal(await page.$eval("#agenda-diary-editor",x=>x.dataset.date),date);
  await page.type("#agenda-diary-note","Natal em família");
  await click('[data-tab="3"]');await page.select('[data-rich="texture"]',"dots");
  await click('#agenda-diary-editor [type="submit"]');
  assert.equal(await page.$("#modal-host .modal-card"),null);
  assert.equal(await page.$eval("#view",x=>x.dataset.route),"inicio");
  assert.equal(await page.evaluate(d=>window.OrbitaAgenda.inspect.diaryNotes(d)[0].paper.texture,date),"dots");
  assert.ok(await page.$(".hero-row h1 .s4-date-star"));
  assert.ok(await page.$("#top-title + .journal-leaf"));
  const layout=()=>page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   const read=rect(".journal-leaf"),write=rect(".journal-write"),mentor=rect(".s4-mentor-top");
   return read.left>=rect("#top-title").right&&(read.right<=rect(".top-actions").left||read.bottom<=rect(".top-actions").top)&&rect("#top-title").height<30&&read.width===mentor.width&&write.width===mentor.width&&read.height===mentor.height&&rect(".top-actions").right<=innerWidth;
  });
  assert.ok(await layout());
  await click(".journal-leaf");
  assert.match(await page.$eval(".day-leaf",x=>x.innerText),/Natal em família/);
  await click('[data-action="closeModal"]');
  await click(".journal-write");await click('#agenda-diary-editor [data-agenda="diaryDate"]');
  assert.equal(await page.$("#modal-host .modal-card"),null);
  await click("#theme-switch");
  if(mobile)await page.setViewport({width:320,height:730,isMobile:true,hasTouch:true});
  await new Promise(r=>setTimeout(r,300));assert.ok(await layout());
  await page.evaluate(()=>{const c=window.OrbitaCore;c.state.date=c.today();c.render();});
  assert.equal(await page.$(".journal-leaf"),null);
  await click(".journal-write");await page.type("#agenda-diary-note","Hoje");
  await click('#agenda-diary-editor [type="submit"]');
  await click(".journal-leaf");assert.equal(await page.$eval(".day-leaf .diary-formatted",x=>x.textContent),"Hoje");
  await click('[data-action="closeModal"]');
  await page.evaluate(()=>window.OrbitaCore.go("planejamento"));
  assert.equal(await page.$(".journal-write,.journal-leaf"),null);
  assert.deepEqual(errors,[]);await context.close();
 }
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
