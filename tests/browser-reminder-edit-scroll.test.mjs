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
const plain="Isso aconteceu porque as fórmulas estavam em LaTeX. Vou deixar em texto comum, mantendo a formatação dos demais tópicos.";
const longText=[plain,...Array.from({length:60},(_,i)=>"Linha "+(i+1)+" da observação."),"Última linha."].join("\n");
try{
 browser=await puppeteer.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 for(const mobile of [false,true]){
  const context=await browser.createBrowserContext(),page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewport(mobile?{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1}:{width:1180,height:850});
  if(mobile)await page.setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36");
  await page.goto(address,{waitUntil:"load"});await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage8);
  await page.evaluate(()=>{const R=window.OrbitaStage8.inspect;Object.assign(R.layout,{x:20,y:100,width:340,height:430,locked:false,zoom:100});R.openPanel();});
  await page.click('[data-s8="new"]');await page.waitForSelector("#s8-title");
  // Um gesto iniciado no campo, mas solto sobre o fundo, não é um clique externo intencional.
  const box=await (await page.$("#s8-title")).boundingBox();
  await page.mouse.move(box.x+15,box.y+box.height/2);await page.mouse.down();await page.mouse.move(2,2);await page.mouse.up();
  assert.ok(await page.$("#s8-note-form"),"selecionar texto e soltar fora não fecha o editor");
  await (mobile?page.tap("#s8-title"):page.click("#s8-title"));
  await page.keyboard.type("Preparativos");
  await page.keyboard.press("Enter");
  assert.ok(await page.$("#s8-note-form"),"Enter no título não salva e fecha silenciosamente");
  assert.equal(await page.evaluate(()=>window.OrbitaStage8.inspect.notes.length),0);
  await (mobile?page.tap("#s8-description"):page.click("#s8-description"));
  // No clipboard misto, texto explícito tem precedência sobre a representação de imagem.
  const native=await page.evaluate(()=>{
   const dt=new DataTransfer();dt.setData("text/plain","Texto simples");dt.setData("text/html","<b>Texto simples</b>");
   dt.items.add(new File([new Uint8Array([1,2,3])],"clipboard.png",{type:"image/png"}));
   return document.getElementById("s8-description").dispatchEvent(new ClipboardEvent("paste",{clipboardData:dt,bubbles:true,cancelable:true}));
  });assert.equal(native,true,"não interceptar colagem com texto");
  const cdp=await page.createCDPSession();
  await cdp.send("Browser.grantPermissions",{origin:new URL(address).origin,browserContextId:context.id,permissions:["clipboardReadWrite","clipboardSanitizedWrite"]});
  await page.evaluate(text=>navigator.clipboard.writeText(text),longText);
  await page.keyboard.down("Control");await page.keyboard.press("v");await page.keyboard.up("Control");
  await page.waitForFunction(text=>document.getElementById("s8-description")?.value===text,{},longText);
  assert.equal(await page.$eval("#s8-description",el=>el.value),longText);
  assert.equal(await page.$eval("#s8-title",el=>el.value),"Preparativos");
  if(!mobile){page.once("dialog",d=>d.dismiss());await page.mouse.click(2,2);assert.ok(await page.$("#s8-note-form"),"clique fora não descarta edição sem confirmação");}
  await page.click('#s8-note-form button[type="submit"]');
  await page.waitForFunction(()=>window.OrbitaStage8.inspect.notes.length===1&&!document.querySelector("#s8-note-form"));
  const id=await page.evaluate(()=>window.OrbitaStage8.inspect.notes[0].id),card="#s8-note-"+id;
  assert.equal(await page.evaluate(()=>window.OrbitaStage8.inspect.notes[0].description),longText);
  const before=await page.$eval(card,el=>el.getBoundingClientRect().height);
  await page.click(card+" .s8-fold");await page.waitForSelector(card+" .s8-observation");
  const scroll=card+" .s8-observation",measure=await page.$eval(scroll,el=>({h:el.clientHeight,total:el.scrollHeight,overflow:getComputedStyle(el).overflowY}));
  assert.ok(measure.total>measure.h,"observação longa deve ter rolagem própria");
  assert.equal(measure.overflow,"auto");assert.ok(measure.h<=180);
  assert.ok(await page.$eval(card,el=>el.getBoundingClientRect().height)<before+190,"crescimento limitado");
  if(mobile){
   const r=await (await page.$(scroll)).boundingBox(),x=r.x+r.width/2,y=r.y+r.height-12;
   await page.touchscreen.touchStart(x,y);for(let i=1;i<=6;i++)await page.touchscreen.touchMove(x,y-i*10);await page.touchscreen.touchEnd();
   await page.waitForFunction(sel=>document.querySelector(sel)?.scrollTop>0,{},scroll);
   assert.equal(await page.$("#s8-context"),null,"toque e rolagem não abrem menu");
  }
  await page.$eval(scroll,el=>{el.focus();el.scrollTop=el.scrollHeight;});
  assert.ok(await page.$eval(scroll,el=>el.scrollTop)>0);
  const panelTop=await page.$eval(".s8-note-list",el=>el.scrollTop);
  await page.hover(scroll);await page.mouse.wheel({deltaY:1000});
  await new Promise(r=>setTimeout(r,100));
  assert.equal(await page.$eval(".s8-note-list",el=>el.scrollTop),panelTop,"rolagem não deve arrastar o mural");
  await page.evaluate(()=>window.OrbitaCore.render());
  assert.ok(await page.$eval(scroll,el=>el.scrollTop)>0,"renderização não perde a posição de leitura");
  await page.click(card+" .s8-fold");
  assert.equal(await page.$(scroll),null);
  await page.evaluate(id=>window.OrbitaStage8.inspect.edit(id),id);
  await page.waitForSelector("#s8-description");assert.equal(await page.$eval("#s8-description",el=>el.value),longText);
  await page.click('#s8-note-form [data-action="closeModal"]');
  assert.deepEqual(errors,[]);await context.close();
 }
 console.log("Chromium desktop/mobile: editor, colagem, confirmação, rolagem interna e persistência.");
}finally{await browser?.close();await new Promise(r=>server.close(r));}
