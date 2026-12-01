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
 const page=await browser.newPage(),errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.setViewport({width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true});
 await page.setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36");
 const url="http://127.0.0.1:"+address.port+"/index.html#inicio";
 await page.goto(url,{waitUntil:"load"});
 await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaMobile,{timeout:20000});
 assert.equal(await page.$eval("body",n=>n.dataset.orbMobile),"true");
 await page.evaluate(()=>{
  const C=window.OrbitaCore,T=window.OrbitaStage3.inspect,date=C.today();
  C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));
  const cy=T.saveCycle({title:"Ciclo teste",area:"ENEM",defaultMin:90});
  const sub=T.saveSubject({cycleId:cy.id,title:"Matemática",targetSessions:3});
  for(const [id,status,order] of [["fixed","done",1],["a","pending",2],["b","pending",3]])T.model.sessions.push({id,date,cycleId:cy.id,subjectId:sub.id,discipline:sub.title,area:cy.area,kind:"supplement",status,planOrder:order,plannedMin:90,actualMin:status==="done"?60:null,archived:false,createdAt:new Date().toISOString()});
  C.state.date=date;C.go("inicio");C.save();C.render();
 });
 const order=()=>page.$$eval("[data-home-queue] [data-home-session]",rows=>rows.map(x=>x.dataset.homeSession));
 await page.waitForSelector('[data-home-session="b"] [data-mobile-drag]');
 assert.deepEqual(await order(),["fixed","a","b"]);
 assert.equal(await page.$('[data-home-session="fixed"] [data-mobile-drag]'),null);
 assert.ok(await page.evaluate(()=>document.querySelector(".study-load-panel").getBoundingClientRect().top>document.querySelector(".study-home-panel").getBoundingClientRect().bottom));
 // Native CDP touch, not a synthetic mouse or HTML5 drag event.
 const cdp=await page.createCDPSession();
 async function move(from,to){
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:from.x,y:from.y}]});
  for(let i=1;i<=10;i++){await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:from.x+(to.x-from.x)*i/10,y:from.y+(to.y-from.y)*i/10}]});await new Promise(r=>setTimeout(r,16));}
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 }
 const from=await page.$eval('[data-home-session="b"] [data-mobile-drag]',el=>{el.scrollIntoView({block:"center"});const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}});
 const to=await page.$eval('[data-home-session="a"]',el=>{const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+12}});
 await move(from,to);
 await page.waitForFunction(()=>document.querySelectorAll("[data-home-session]")[1]?.dataset.homeSession==="b");
 assert.deepEqual(await order(),["fixed","b","a"]);
 // Tap alternative, no dragging required.
 await page.tap('[data-home-session="b"] [data-mobile-drag]');
 await page.waitForSelector('[data-mobile-reorder="home"][data-after="true"]',{visible:true});
 await page.tap('[data-mobile-reorder="home"][data-after="true"]');
 assert.deepEqual(await order(),["fixed","a","b"]);
 await page.evaluate(()=>{document.querySelector("#view").scrollTop=0});
 const date0=await page.evaluate(()=>window.OrbitaCore.state.date);
 const swipe=await page.$eval('#view .hero-row h1',el=>{const r=el.getBoundingClientRect();return {x:Math.min(r.right-8,innerWidth-30),y:r.top+r.height/2}});
 await move(swipe,{x:Math.max(20,swipe.x-145),y:swipe.y});
 assert.equal(await page.evaluate(()=>window.OrbitaCore.state.date),date0,"swipe must not change date");
 await page.tap('[data-action="nextDay"]');
 assert.equal(await page.evaluate(d=>window.OrbitaCore.state.date===window.OrbitaCore.addDays(d,1),date0),true);
 await page.evaluate(()=>{const C=window.OrbitaCore;C.state.date=C.today();C.go("inicio");C.render();});
 assert.ok(await page.$(".top-actions > #s8-floating-root .s8-trigger"));
 await page.tap('[data-home-session="a"] [data-s7=start]');
 await page.waitForSelector(".s7-primary-actions");
 assert.ok(await page.$eval(".s7-primary-actions",p=>{const r=[...p.querySelectorAll("button")].map(x=>x.getBoundingClientRect());return r.length===4&&r.every(x=>Math.abs(x.top-r[0].top)<2&&x.left>=p.getBoundingClientRect().left-1&&x.right<=p.getBoundingClientRect().right+1);}));
 assert.equal(await page.$eval("#s7-trigger-more",n=>n.textContent),"⋯");
 await page.evaluate(()=>window.OrbitaCore.openPreferences("appearance"));
 assert.equal(await page.$("#setting-visibility-controls"),null);
 assert.equal(await page.$eval(".pref-summary-label",nodes=>nodes.some(n=>n.textContent==="Atalhos de teclado")),false);
 assert.equal(await page.$(".orb-mobile-tab-icon"),null);
 const tabs=await page.$$eval(".orb-area-tab",nodes=>nodes.map(n=>({y:Math.round(n.getBoundingClientRect().top),right:n.getBoundingClientRect().right})));
 assert.equal(tabs.length,5);assert.equal(new Set(tabs.map(x=>x.y)).size,1);assert.ok(tabs.every(x=>x.right<=390));
 await page.evaluate(()=>window.OrbitaCore.go("planejamento"));
 assert.equal(await page.$$eval(".agenda-calendar .day-tile",x=>x.length),7);
 assert.equal(await page.$eval(".agenda-calendar .day-meta",x=>getComputedStyle(x).display),"none");
 assert.ok(await page.$(".agenda-side .orb-mobile-fold"));
 const cal=await page.$eval(".agenda-calendar",x=>{const r=x.getBoundingClientRect();return{x:r.right-25,y:r.top+r.height/2}});
 const week=await page.evaluate(()=>window.OrbitaCore.state.date);
 await move(cal,{x:cal.x-165,y:cal.y});
 assert.equal(await page.evaluate(()=>window.OrbitaCore.state.date),week);
 const todaySel='.agenda-calendar [data-agenda="date"].today';
 await page.tap(todaySel);
 await page.waitForFunction(sel=>document.querySelector(sel)?.getAttribute("aria-expanded")==="true",{},todaySel);
 await new Promise(r=>setTimeout(r,300));
 assert.equal(await page.$eval(".agenda-date-cell[data-mobile-expanded=true]",x=>x.length),1);
 assert.ok(await page.$eval(".agenda-calendar",n=>{const cells=[...n.querySelectorAll(".agenda-date-cell")].map(x=>x.getBoundingClientRect());return cells.every((r,i)=>r.width>0&&r.right<=n.getBoundingClientRect().right+1&&(i===0||cells[i-1].right<=r.left+1));}));
 await page.tap(todaySel);assert.equal(await page.$eval(todaySel,n=>n.getAttribute("aria-expanded")),"false");
 await page.tap('.orb-area-tabs [data-s3="openPlanner"]');
 await page.waitForSelector(".study-plan-item .orb-mobile-grip");
 assert.ok(await page.$eval(".study-plan-item",rows=>rows.every(n=>{const g=n.querySelector(".orb-mobile-grip")?.getBoundingClientRect(),body=n.querySelector(".study-plan-item-body")?.getBoundingClientRect(),menu=n.querySelector(".study-plan-context-trigger")?.getBoundingClientRect();return !g||g.right<=body.left+1&&body.right<=menu.left+1;})));
 await page.evaluate(()=>window.OrbitaCore.go("planejamento"));
 await page.setViewport({width:320,height:740,deviceScaleFactor:1,isMobile:true,hasTouch:true});
 await page.evaluate(()=>window.OrbitaCore.render());
 await page.tap(todaySel);
 assert.ok(await page.$(".orb-mobile-date-detail"));
 assert.equal(await page.$eval(".agenda-calendar",n=>n.scrollWidth<=n.clientWidth+1),true);
 // Desktop and narrow desktop remain on the original path.
 const desktop=await browser.newPage();
 await desktop.setViewport({width:1280,height:900});
 await desktop.goto(url,{waitUntil:"load"});
 await desktop.waitForFunction(()=>window.OrbitaBootState==="ready"&&!!window.OrbitaMobile,{timeout:20000});
 assert.equal(await desktop.$eval("body",n=>n.dataset.orbMobile),undefined);
 await desktop.evaluate(()=>window.OrbitaCore.openPreferences("appearance"));
 assert.ok(await desktop.$("#setting-visibility-controls"));assert.ok(await desktop.$eval(".pref-summary-label",nodes=>nodes.some(n=>n.textContent==="Atalhos de teclado")));
 assert.equal(await desktop.$(".orb-mobile-tab-icon"),null);
 await desktop.setViewport({width:390,height:844});
 assert.equal(await desktop.$eval("body",n=>n.dataset.orbMobile),undefined);
 assert.equal(await desktop.$(".orb-mobile-tab-icon"),null);
 assert.equal(errors.length,0,errors.join("; "));
 console.log("Chromium: toque nativo, fila protegida, alternativa por menu, sem navegação involuntária, expansão, cronômetro, puxadores, preferências e isolamento desktop.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
