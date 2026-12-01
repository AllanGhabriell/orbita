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
 for(const mobile of [false,true]){
  const page=await browser.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  if(mobile)await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
  await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaStage8,{timeout:20000});
  const today=await page.evaluate(()=>{const c=window.OrbitaCore;c.state.firstAccess=c.addDays(c.today(),-20);c.state.date=c.today();c.render();return c.today();});
  const date=()=>page.evaluate(()=>window.OrbitaCore.state.date);
  const delta=n=>page.evaluate(({today,n})=>window.OrbitaCore.addDays(today,n),{today,n});
  const selector=dir=>'.date-nav [data-action="'+dir+'Day"]';
  const cdp=mobile?await page.createCDPSession():null;
  async function down(dir){
   const pt=await page.$eval(selector(dir),el=>{el.scrollIntoView({block:"nearest"});const b=el.getBoundingClientRect();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}});
   if(mobile)await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[pt]});
   else{await page.mouse.move(pt.x,pt.y);await page.mouse.down();}
  }
  async function up(){if(mobile)await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});else await page.mouse.up();}
  async function hold(dir,target){
   await down(dir);
   try{await page.waitForFunction(({dir,target})=>dir==="next"?window.OrbitaCore.state.date>=target:window.OrbitaCore.state.date<=target,{timeout:8000},{dir,target});}
   finally{await up();}
   const stopped=await date();await new Promise(r=>setTimeout(r,450));assert.equal(await date(),stopped,"soltar interrompe "+(mobile?"toque":"mouse"));
  }
  if(mobile)await page.tap(selector("next"));else await page.click(selector("next"));
  assert.equal(await date(),await delta(1),"um clique/tap = um dia");
  await hold("next",await delta(5));
  await hold("prev",await delta(-3));
  await page.evaluate(()=>{const c=window.OrbitaCore;c.state.date=c.addDays(c.state.firstAccess,1);c.render();});
  await hold("prev",await delta(-20));
  assert.equal(await date(),await delta(-20),"respeita limite inicial");
  if(!mobile){
   await page.evaluate(()=>{const c=window.OrbitaCore;c.state.date=c.today();c.render();document.activeElement?.blur();});
   await page.keyboard.down("ArrowRight");
   await page.waitForFunction(target=>window.OrbitaCore.state.date>=target,{timeout:5000},await delta(5));
   await page.keyboard.up("ArrowRight");
   const stopped=await date();await new Promise(r=>setTimeout(r,500));assert.equal(await date(),stopped);
   await page.click('[data-nav="configuracoes"]');await page.keyboard.press("i");await page.waitForSelector('.view[data-route="inicio"]');
  }
  // The scroll container may receive keyboard focus as dates replace their buttons.
  await page.keyboard.press("Tab");
  await page.$eval("#view",el=>el.focus({preventScroll:true}));
  assert.equal(await page.$eval("#view",el=>getComputedStyle(el).outlineStyle),"none","Início sem contorno roxo no contêiner");
  await page.$eval(selector("next"),el=>el.focus({preventScroll:true}));
  assert.equal(await page.$eval(selector("next"),el=>getComputedStyle(el).outlineStyle),"solid","foco visível do botão preservado");
  await page.evaluate(()=>{const c=window.OrbitaCore;c.go("configuracoes");document.getElementById("view").focus({preventScroll:true});});
  assert.equal(await page.$eval("#view",el=>getComputedStyle(el).outlineStyle),"solid","outras rotas conservam foco");
  assert.deepEqual(errors,[],"sem erros JS de navegação");
  console.log("Pressão contínua validada em "+(mobile?"toque mobile":"mouse desktop"));
  await page.close();
 }
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
