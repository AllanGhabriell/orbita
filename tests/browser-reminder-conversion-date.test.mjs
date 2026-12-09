// Regressão isolada da idade de atividades criadas a partir de lembretes.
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
const address=server.address();
let browser;
try{
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 const page=await browser.newPage();
 const errors=[];
 page.on("pageerror",err=>errors.push(err.message));
 for(const width of [1180,390]){
 await page.setViewport({width,height:850,deviceScaleFactor:1});
 await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage8,{timeout:20000});
 await page.evaluate(()=>{
  const C=window.OrbitaCore,R=window.OrbitaStage8.inspect;
  C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:6}));
  Object.assign(R.layout,{width:410,height:460,panelX:250,panelY:100,locked:false});
  C.go("inicio");R.openPanel();
 });
 // Lembretes antigos convertidos não devem exibir idade herdada.
 const ages=await page.evaluate(()=>{
  const C=window.OrbitaCore,R=window.OrbitaStage8.inspect,S=window.OrbitaStage2.inspect;
  const form=v=>({get:k=>v[k]??null});
  const old=C.addDays(C.today(),-27)+"T12:00:00";
  const title="Regressão data da conversão "+window.innerWidth;
  R.saveNote(form({title,description:"Observação preservada",priority:"high"}));
  const note=R.notes.at(-1);note.createdAt=old;
  R.convertSubmit(form({id:note.id,type:"task",title,date:C.today(),priority:"high"}));
  const entry=S.model.entries.at(-1);
  const event=S.model.events.find(e=>e.kind==="entry_created"&&e.id===entry.id);
  const actual=entry.createdAt;
  R.closePanel();C.render();
  const row=()=>[...document.querySelectorAll(".task-row")].find(e=>e.textContent.includes(title));
  const freshChip=row()?.querySelector(".age-chip")?.textContent??null;
  // Simula um registro gravado pela versão anterior, sem alterar o evento.
  entry.createdAt=old;C.render();
  const legacyChip=row()?.querySelector(".age-chip")?.textContent??null;
  const age=S.dueAge(entry,C.today());
  return {actual,eventAt:event?.at,old,freshChip,legacyChip,age,found:!!row(),description:entry.reminderDescription};
 });
 assert.equal(ages.actual,ages.eventAt);assert.notEqual(ages.actual,ages.old);
 assert.equal(ages.found,true);assert.equal(ages.freshChip,null);assert.equal(ages.legacyChip,null);
 assert.equal(ages.age,0);assert.equal(ages.description,"Observação preservada");
 assert.equal(errors.length,0,errors.join("; "));
 }
 console.log("Chromium desktop/mobile: conversão e idade legada verificadas.");
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
