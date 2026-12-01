import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const src=readFileSync(new URL("../mobile.js",import.meta.url),"utf8"),css=readFileSync(new URL("../mobile.css",import.meta.url),"utf8");
function environment({ua="",hint,touch=0,coarse=false,noHover=false,width=1280,height=900,mode="auto"}={}){
 const body={dataset:{}},handlers={},winHandlers={},doc={body,addEventListener:(n,fn)=>(handlers[n]??=[]).push(fn),getElementById:()=>null},storage=new Map([["orbita:mobile-mode:v1",mode]]);
 const C={preferenceSection:"data",render(){this.renders=(this.renders||0)+1}};
 const window={OrbitaCore:C,navigator:{userAgent:ua,userAgentData:{mobile:hint},maxTouchPoints:touch},screen:{width,height},innerWidth:width,innerHeight:height,matchMedia:q=>({matches:q.includes("pointer")?coarse:q.includes("hover")?noHover:false}),addEventListener:(n,f)=>winHandlers[n]=f};
 new Function("window","document","localStorage",src)(window,doc,{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)});
 return {window,C,body,handlers,storage,winHandlers,inspect:window.OrbitaMobile.inspect};
}
const desktop=environment(),{classify,calendarColumns}=desktop.inspect;
const cases=[
 [{ua:"Mozilla Windows NT",touch:0,coarse:false,noHover:false,short:360},false],
 [{ua:"Mozilla Windows NT",touch:10,coarse:true,noHover:false,short:480},false],
 [{ua:"Mozilla Android 16 Mobile",touch:5,coarse:true,noHover:true,short:390},true],
 [{ua:"Mozilla iPhone",touch:5,coarse:true,noHover:true,short:390},true],
 [{ua:"Mozilla Android 16",touch:10,coarse:true,noHover:true,short:800},false],
 [{ua:"Mozilla iPad Mobile Safari",touch:5,coarse:true,noHover:true,short:768},false],
 [{ua:"Mozilla Macintosh",touch:5,coarse:true,noHover:true,short:768},false],
 [{ua:"Mozilla Linux",touch:5,coarse:true,noHover:true,short:390},true],
 [{ua:"Mozilla Linux",hint:true,touch:0,short:390},true],
 [{ua:"Mozilla Linux",touch:0,coarse:true,noHover:true,short:390},false]
];
for(const [signals,want] of cases)assert.equal(classify(signals),want,JSON.stringify(signals));
assert.equal(desktop.body.dataset.orbMobile,undefined);desktop.window.OrbitaMobile.afterRender();assert.equal(desktop.body.dataset.orbMobile,undefined);
const phone=environment({ua:"Android 16 Mobile",touch:5,coarse:true,noHover:true,width:844,height:390});
assert.equal(phone.body.dataset.orbMobile,"true");assert.equal(phone.inspect.active,true);
const override=environment({ua:"Android 16 Mobile",touch:5,mode:"desktop"});assert.equal(override.inspect.active,false);
assert.equal(environment({mode:"phone"}).inspect.active,true);
const ev={target:{id:"orb-mobile-mode",value:"desktop"}};phone.handlers.change[0](ev);assert.equal(phone.inspect.active,false);assert.equal(phone.storage.get("orbita:mobile-mode:v1"),"desktop");assert.equal(phone.C.renders,1);
phone.handlers.change[0]({target:{id:"orb-mobile-mode",value:"auto"}});assert.equal(phone.inspect.active,true);
for(let i=-1;i<7;i++){const cols=calendarColumns(i);assert.equal((cols.match(/minmax\(/g)||[]).length,7);assert.equal((cols.match(/2\.25fr/g)||[]).length,i<0?0:1);}
assert.ok(!src.includes("function swipeAction("));assert.ok(!src.includes("function swipeTarget("));assert.ok(!src.includes("orb-mobile-tab-icon"));assert.ok(src.includes('aria-expanded",String(active)'));assert.ok(src.includes('const narrow')||src.includes('narrow=(cal.clientWidth'));assert.ok(css.includes('grid-template-columns:36px minmax(0,1fr) 36px'));assert.ok(css.includes('grid-template-columns:minmax(0,1.35fr) minmax(0,1fr) 34px'));
assert.ok(css.includes('body[data-orb-mobile="true"] #view[data-route="inicio"] .view-inner>.study-load-panel{order:20}'));
assert.ok(css.includes("repeat(var(--mobile-tab-count,5),minmax(0,1fr))"));
assert.ok(css.includes(".agenda-calendar .day-meta{display:none}"));
for(const line of css.split("\n").filter(x=>x.trim()&&!/^\s*(\/\*|@media|@keyframes|})/.test(x)))assert.ok(line.trim().startsWith('body[data-orb-mobile="true"]'),"CSS exclusivo: "+line);
console.log("Mobile adaptativo: detecção, override local, gestos, escopo de CSS e ordem do Início.");

function gestureHarness(isPhone=true){
 const handlers={},events=[],classes=()=>({add(){},remove(){}}),nodes={},body={dataset:{},append(){},classList:classes()};
 const view={dataset:{route:"inicio",area:"inicio"},contains:()=>true,querySelector:sel=>{if(sel.includes("nextDay"))return {click:()=>events.push("next")};if(sel.includes("prevDay"))return {click:()=>events.push("prev")};return null;},getBoundingClientRect:()=>({top:0,bottom:844,height:844}),scrollTop:0};
 const queue={};
 const item=(id)=>({dataset:{homeSession:id},isConnected:true,classList:classes(),closest:sel=>sel.includes("data-home-queue")?queue:sel.includes("data-home-movable")?nodes[id]:null,getBoundingClientRect:()=>({left:10,top:100,width:350,height:80}),cloneNode(){return{style:{},classList:classes(),removeAttribute(){},setAttribute(){},remove(){},querySelectorAll:()=>[]};},matches:()=>false});
 nodes.a=item("a");nodes.b=item("b");
 const handle={dataset:{mobileDrag:"home"},isConnected:true,closest:sel=>sel==="[data-mobile-drag]"?handle:sel.includes("data-home-movable")?nodes.a:null,setPointerCapture(){},releasePointerCapture(){},contains:t=>t===handle};
 const blank={isConnected:true,closest:()=>null};
 const doc={body,addEventListener:(n,fn)=>(handlers[n]??=[]).push(fn),querySelector:()=>null,getElementById:id=>id==="view"?view:null,elementFromPoint:()=>nodes.b};
 const C={preferenceSection:"data",notify:m=>events.push(m)};
 const w={OrbitaCore:C,OrbitaStage3:{inspect:{homeMove:(id,target,after)=>events.push([id,target,after])}},navigator:{userAgent:isPhone?"Android Mobile":"Windows NT",maxTouchPoints:isPhone?5:0},screen:{width:390,height:844},innerWidth:390,matchMedia:()=>({matches:isPhone}),addEventListener(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){}};
 new Function("window","document","localStorage",src)(w,doc,{getItem:()=>null,setItem(){}});
 const fire=(type,target,x,y,id=1,isPrimary=true)=>{const ev={type,target,pointerType:"touch",pointerId:id,isPrimary,clientX:x,clientY:y,preventDefault(){},stopPropagation(){},stopImmediatePropagation(){}};for(const fn of handlers[type]||[])fn(ev);};
 return {events,handle,blank,fire};
}
const g=gestureHarness();
g.fire("pointerdown",g.blank,280,100);g.fire("pointermove",g.blank,120,104);g.fire("pointerup",g.blank,100,104);assert.deepEqual(g.events,[],"deslizamento horizontal não navega");
g.fire("pointerdown",g.blank,100,100);g.fire("pointermove",g.blank,105,280);g.fire("pointerup",g.blank,107,320);assert.deepEqual(g.events,[],"rolagem vertical não navega");
g.fire("pointerdown",g.handle,20,115);g.fire("pointermove",g.handle,40,160);g.fire("pointerup",g.handle,40,160);assert.deepEqual(g.events,[["a","b",true]]);
g.fire("pointerdown",g.handle,20,115);g.fire("pointermove",g.handle,40,160);g.fire("pointercancel",g.handle,40,160);assert.equal(g.events.length,1,"cancelamento não move");
g.fire("pointerdown",g.handle,20,115);g.fire("pointermove",g.handle,40,160);g.fire("pointerdown",g.blank,90,150,2,false);g.fire("pointerup",g.handle,40,160);assert.equal(g.events.length,1,"multitoque cancela");
const desk=gestureHarness(false);desk.fire("pointerdown",desk.blank,280,100);desk.fire("pointerup",desk.blank,100,100);assert.equal(desk.events.length,0);

const paletteRule=css.match(/body\[data-orb-mobile="true"\]\[data-theme="light"\]\{([^}]+)\}/);
assert.ok(paletteRule,"paleta exclusiva do modo claro mobile");
const colors=Object.fromEntries([...paletteRule[1].matchAll(/(--[\w-]+):(#\w{6})/g)].map(m=>[m[1],m[2]]));
const luminance=h=>{const a=h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return a[0]*.2126+a[1]*.7152+a[2]*.0722};
const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
assert.ok(luminance(colors["--bg"])<luminance(colors["--surface"]));
assert.ok(luminance(colors["--surface"])<luminance(colors["--light-control"]));
for(const bg of ["--bg","--surface","--surface2","--surface3","--light-nav"])for(const fg of ["--text","--muted","--soft","--accent","--good","--warning","--danger"])assert.ok(contrast(colors[bg],colors[fg])>=4.5,bg+" "+fg);
for(const bg of ["--surface","--surface2","--bg","--surface3"])assert.ok(contrast(colors[bg],colors["--borderStrong"])>=3,bg+" contorno");
assert.ok(contrast("#FFFFFF",colors["--accent"])>=7);
assert.ok(src.includes("suppress=null; // A new intentional touch"));
