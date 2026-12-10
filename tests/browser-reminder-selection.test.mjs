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
const address=server.address();
let browser;
try{
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 const page=await browser.newPage();
 const errors=[];
 page.on("pageerror",err=>errors.push(err.message));
 await page.setViewport({width:1180,height:850,deviceScaleFactor:1});
 await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage8,{timeout:20000});
 await page.evaluate(()=>{
  const C=window.OrbitaCore,R=window.OrbitaStage8.inspect;
  C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:6}));
  Object.assign(R.layout,{width:410,height:460,panelX:250,panelY:100,locked:false});
  C.go("inicio");R.openPanel();
 });

 const text="MATEMÁTICA — MÉTODO ACELERADO\n\nPRIORIDADE MÁXIMA\nIntrodução às Funções\nFunção Afim\nFunção Quadrática\n\nCONTEÚDOS ADIADOS\nMódulo\nLogaritmos\nGeometria Analítica";
 const first=["Introdução às Funções","Função Afim","Função Quadrática"],second=["Módulo","Logaritmos","Geometria Analítica"];
 await page.waitForSelector('[data-s8="new"]');await page.click('[data-s8="new"]');
 await page.waitForSelector("#s8-note-form");await page.type("#s8-title","Seleção de grupos");await page.type("#s8-description",text);
 const select=async(a,b)=>page.$eval("#s8-description",(el,from,to)=>{el.focus();el.setSelectionRange(from,to);},a,b);
 const check='[data-s8="formatObservation"][data-command="check"]';
 const preview=()=>page.$$eval("#s8-format-preview .s8-rich-line",els=>els.filter(el=>el.querySelector(".s8-inline-check")).map(el=>el.querySelector(".s8-rich-text").textContent));
 const a1=text.indexOf(first[0]),b1=text.indexOf("\n\nCONTEÚDOS"),a2=text.indexOf(second[0]),b2=text.length;
 await select(a1,b1);await page.click(check);assert.deepEqual(await preview(),first);
 await select(a2,b2);await page.click(check);assert.deepEqual(await preview(),[...first,...second]);
 await select(a1,b1);await page.click(check);assert.deepEqual(await preview(),second);
 await select(a1,b1);await page.click(check);assert.deepEqual(await preview(),[...first,...second]);
 await select(b1,b1+2);await page.click(check);assert.deepEqual(await preview(),[...first,...second],"espaços não recebem marcação");
 await select(a2,a2);await page.click(check);assert.deepEqual(await preview(),[...first,...second],"sem seleção não altera outros itens");
 await page.click('#s8-note-form button[type="submit"]');
 await page.waitForFunction(()=>!document.querySelector("#s8-note-form"));
 const id=await page.evaluate(()=>{const R=window.OrbitaStage8.inspect,n=R.notes.find(n=>n.title==="Seleção de grupos");R.toggleObservation(n.id);return n.id;});
 const card="#s8-note-"+id;await page.waitForSelector(card+" .s8-inline-check");
 assert.deepEqual(await page.$$eval(card+" .s8-rich-line",els=>els.filter(el=>el.querySelector(".s8-inline-check")).map(el=>el.querySelector(".s8-rich-text").textContent)),[...first,...second]);
 await page.click(card+" .s8-inline-check");await page.waitForFunction(sel=>document.querySelector(sel+" .s8-inline-check")?.getAttribute("aria-checked")==="true",{},card);
 assert.equal(await page.$eval(card+" .s8-checked-line .s8-rich-text",el=>el.textContent),first[0]);
 await page.reload({waitUntil:"load"});await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage8);
 await page.evaluate(id=>{const R=window.OrbitaStage8.inspect;R.openPanel();if(!document.querySelector("#s8-note-"+id+" .s8-rich-observation"))R.toggleObservation(id);},id);
 await page.waitForSelector(card+" .s8-inline-check");
 assert.equal(await page.$eval(card+" .s8-inline-check",el=>el.getAttribute("aria-checked")),"true");
 assert.equal(errors.length,0,errors.join("; "));
 console.log("Chromium: grupos independentes, seleção restrita, marcação direta e persistência.");
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
