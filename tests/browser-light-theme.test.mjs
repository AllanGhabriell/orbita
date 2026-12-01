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
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const page=await browser.newPage();await page.setViewport(viewport);
  await page.goto("http://127.0.0.1:"+address.port+"/index.html#inicio",{waitUntil:"load"});
  await page.waitForFunction(()=>window.OrbitaBootState==="ready",{timeout:20000});
  for(const route of ["inicio","planejamento","organizar","perfil","configuracoes","disponibilidade"]){
   await page.evaluate(route=>{window.OrbitaCore.go(route);},route);
   const result=await page.evaluate(()=>{
    const link=document.querySelector('link[href*="theme-light.css"]');
    if(!link?.sheet)throw Error("stylesheet ausente");
    const body=document.body;
    const theme=body.dataset.theme;
    const snapshot=()=>[...document.querySelectorAll(".sidebar,.main-shell,.topbar,.view,.card,.btn,.study-daily-entry,.pref-card")].map(n=>{const s=getComputedStyle(n),r=n.getBoundingClientRect();return [s.color,s.backgroundColor,s.backgroundImage,s.borderTopColor,s.boxShadow,r.width,r.height,r.x,r.y]});
    const lum=s=>{const c=s.match(/[0-9]+/g).slice(0,3).map(x=>{let v=Number(x)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return c[0]*.2126+c[1]*.7152+c[2]*.0722};
    const ratio=(a,b)=>{let x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
    try{
     body.dataset.theme="dark";const dark=snapshot();link.sheet.disabled=true;const originalDark=snapshot();link.sheet.disabled=false;
     body.dataset.theme="light";const light=snapshot();const s=getComputedStyle(body),values=k=>s.getPropertyValue(k).trim();
     const probe=document.createElement("span");body.append(probe);
     const toRgb=v=>{probe.style.color=v;return getComputedStyle(probe).color};
     const ratios=[];for(const bg of ["--surface","--surface2","--surface3"])for(const fg of ["--text","--muted","--soft","--accent","--good","--warning","--danger"])ratios.push([bg,fg,ratio(toRgb(values(bg)),toRgb(values(fg)))]);
     probe.remove();link.sheet.disabled=true;const originalLight=snapshot();link.sheet.disabled=false;
     return {darkEqual:JSON.stringify(dark)===JSON.stringify(originalDark),geometry:JSON.stringify(light.map(x=>x.slice(5)))===JSON.stringify(originalLight.map(x=>x.slice(5))),ratios,palette:values("--accent")};
    }finally{link.sheet.disabled=false;body.dataset.theme=theme;}
   });
   assert.ok(result.darkEqual,route+" dark regression");assert.ok(result.geometry,route+" geometry");
   assert.equal(result.palette.toLowerCase(),"#2855a0");
   for(const [bg,fg,n] of result.ratios)assert.ok(n>=4.5,route+" "+bg+" "+fg+" "+n);
  }
  await page.close();
 }
 console.log("5.78: contraste de tokens, geometria e modo escuro em Chromium desktop/mobile.");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
