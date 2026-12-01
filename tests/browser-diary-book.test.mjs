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
 const page=await browser.newPage();await page.setViewport({width:1280,height:900});
 await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&window.ORBITA_VERSION==="5.72"&&!!window.OrbitaAgenda&&!!window.OrbitaCouncilExport&&!!window.OrbitaStage7,{timeout:20000});
 await page.evaluate(()=>{const C=window.OrbitaCore;C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));C.save();C.render();});
 const click=async selector=>{await page.waitForSelector(selector,{visible:true});await page.click(selector);};
 const area=()=>page.$eval("#view",e=>e.dataset.area);
 assert.equal(await page.$("#view .orb-area-tabs"),null);
 await page.evaluate(()=>{
  const C=window.OrbitaCore,A=window.OrbitaAgenda.inspect,t=C.today(),past=C.addDays(t,-4);
  C.state.firstAccess=past;
  A.setDiaryTitle(past,"Capítulo antigo");
  const body="Primeiro parágrafo. "+("Texto longo com acentos e palavras. ").repeat(180);
  A.saveDiaryNote(past,"",{title:"Longa",text:body,images:[]});
  A.saveDiaryNote(t,"",{title:"Curta",text:"Última página.",images:[]});
  C.state.date=past;C.go("planejamento");C.render();
 });
 await click('[data-agenda="date"][data-date="'+await page.evaluate(()=>window.OrbitaCore.addDays(window.OrbitaCore.today(),-4))+'"]');
 await click('.agenda-side [data-agenda="diary"]');
 await click('[data-agenda="diaryBook"]');
 const info=()=>page.$eval(".diary-book",root=>{const p=root.querySelector(".book-page"),c=p.querySelector(".book-content"),r=p.getBoundingClientRect();return {date:root.dataset.bookDate,index:Number(root.dataset.bookIndex),count:Number(root.dataset.bookPages),w:r.width,h:r.height,fit:c.scrollHeight<=c.clientHeight+1,text:c.textContent};});
 const first=await info();assert.ok(first.count>1);assert.ok(first.fit);
 await click('[data-agenda="bookSound"]');assert.equal(await page.$eval('[data-agenda="bookSound"]',b=>b.getAttribute("aria-pressed")),"false");
 const parts=[first.text];for(let i=1;i<first.count;i++){await click('[data-agenda="bookStep"][data-step="1"]');const x=await info();assert.equal(x.index,i);assert.equal(x.w,first.w);assert.equal(x.h,first.h);assert.ok(x.fit);parts.push(x.text);}
 const expected=await page.evaluate(d=>{const n=window.OrbitaAgenda.inspect.diaryNotes(d)[0];return n.title+n.text;},first.date);
 assert.equal(parts.join(""),expected);
 await page.keyboard.press("ArrowRight");const last=await info();assert.notEqual(last.date,first.date);assert.equal(last.count,1);assert.equal(last.h,first.h);assert.equal(last.w,first.w);assert.ok(last.fit);
 await page.keyboard.press("ArrowLeft");assert.equal((await info()).date,first.date);assert.equal((await info()).index,first.count-1);
 await click('[data-agenda="bookTheme"]');assert.equal((await info()).index,first.count-1);assert.ok(await page.$(".book-dark"));
 await click('[data-agenda="diaryDate"]');assert.ok(await page.$(".diary-modal-content"));assert.match(await page.$eval(".diary-paper-head h1",n=>n.textContent),/Capítulo antigo/);
 await click('[data-agenda="diaryNoteMenu"]');await click('[data-agenda="diaryEdit"]');assert.ok(await page.$("#agenda-diary-note"));
 await click('[data-action="closeModal"]');
 await click('.agenda-side [data-agenda="diary"]');await click('[data-agenda="diaryBook"]');
 assert.equal(await page.$eval('[data-agenda="bookSound"]',b=>b.getAttribute("aria-pressed")),"false");
 await page.setViewport({width:390,height:844});await page.waitForFunction(()=>document.querySelector(".book-page")?.getBoundingClientRect().width<390);
 await new Promise(r=>setTimeout(r,250));const mobile=await info();assert.ok(mobile.fit);assert.ok(mobile.count>1);
 await page.keyboard.press("ArrowRight");const mobileNext=await info();assert.equal(mobileNext.h,mobile.h);assert.equal(mobileNext.w,mobile.w);assert.ok(mobileNext.fit);
 console.log("Diário: paginação, integridade de texto, lacunas, retorno à edição, preferências e dimensões em desktop/mobile.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
