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
 for(const viewport of [{width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true},{width:320,height:740,deviceScaleFactor:1,isMobile:true,hasTouch:true},{width:844,height:390,deviceScaleFactor:1,isMobile:true,hasTouch:true},{width:1280,height:900}]){
  const page=await browser.newPage();await page.setViewport(viewport);
  if(viewport.isMobile)await page.setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36");
  await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
  await page.waitForFunction(()=>window.OrbitaBootState==="ready"&&window.OrbitaMobile,{timeout:20000});
  assert.equal(await page.$eval("body",n=>n.dataset.orbMobile),viewport.isMobile?"true":undefined);
  for(const route of ["inicio","planejamento","organizar","perfil","configuracoes","disponibilidade"]){
   await page.evaluate(route=>window.OrbitaCore.go(route),route);
   const result=await page.evaluate(()=>{
    const body=document.body;const read=k=>getComputedStyle(body).getPropertyValue(k).trim();
    const color=sel=>{const n=document.querySelector(sel);if(!n)return null;const s=getComputedStyle(n);return {color:s.color,background:s.backgroundColor,image:s.backgroundImage};};
    const snap=()=>[...document.querySelectorAll(".view,.card,.board,.btn,.orb-area-tab")].map(n=>{const s=getComputedStyle(n),r=n.getBoundingClientRect();return [s.color,s.backgroundColor,s.backgroundImage,r.width,r.height,r.x,r.y]});
    const sheet=document.querySelector('link[href*="mobile.css"]').sheet;
    const rules=[...sheet.cssRules];const changed=[];
    try{
     body.dataset.theme="dark";const dark=snap();
     // Disable only the new light-mobile declarations, not the existing geometry layer.
     for(const r of rules){if(r.selectorText?.includes('body[data-orb-mobile="true"][data-theme="light"]')){changed.push([r,r.selectorText]);r.selectorText=".orb-test-never-matches";}}
     const darkOriginal=snap();body.dataset.theme="light";const baseline=snap();
     for(const [r,sel] of changed)r.selectorText=sel;
     const light=snap(),geometry=JSON.stringify(light.map(x=>x.slice(3)))===JSON.stringify(baseline.map(x=>x.slice(3)));
     const view=color(".view"),card=color(".card"),button=color(".btn:not(.primary):not(.danger)"),selected=color(".agenda-calendar .day-tile.selected"),goal=color(".hero-goal .orbital-icon");
     return {darkEqual:JSON.stringify(dark)===JSON.stringify(darkOriginal),geometry,palette:read("--bg"),accent:read("--accent"),view,card,button,selected,goal,desktopEqual:JSON.stringify(light)===JSON.stringify(baseline)};
    }finally{for(const [r,sel] of changed)r.selectorText=sel;body.dataset.theme="dark";}
   });
   assert.ok(result.darkEqual,route+" dark colors changed");assert.ok(result.geometry,route+" geometry changed by light palette");
   if(viewport.isMobile){
    assert.equal(result.palette.toUpperCase(),"#DCE3EC");assert.equal(result.accent.toUpperCase(),"#24569B");
    assert.equal(result.view.background,"rgb(220, 227, 236)");
    if(result.selected)assert.equal(result.selected.image,"none");
    if(result.goal)assert.equal(result.goal.background,"rgb(211, 226, 245)");
   }else{assert.equal(result.accent.toUpperCase(),"#2855A0");assert.ok(result.desktopEqual,route+" desktop changed");}
  }
  // Retention control uses the same persisted 0 value on all devices.
  await page.evaluate(()=>{window.OrbitaCore.go("planejamento");window.OrbitaAgenda.inspect.setRetention(0);});
  await page.tap('[data-agenda="settings"]');
  await page.tap('[data-agenda="retention"]');
  assert.equal(await page.$eval('#agenda-retention-months option[value="0"]',n=>n.textContent),"Nunca excluir");
  assert.equal(await page.$eval("#agenda-retention-months",n=>n.value),"0");
  await page.tap('[data-agenda="saveRetention"]');
  assert.equal(await page.evaluate(()=>window.OrbitaAgenda.inspect.retentionMonths()),0);
  await page.close();
 }
 console.log("5.90: paleta claro mobile em três viewports, regressão escuro/desktop e retenção nunca excluir.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
