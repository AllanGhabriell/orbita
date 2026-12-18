import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const sw=read("sw.js"),boot=read("boot.js"),html=read("index.html"),app=read("app.js");
function checks(assert,sw,boot,html,app){
 const release=boot.match(/const RELEASE="([^"]+)"/)[1],core=JSON.parse(sw.match(/const CORE=(\[[^\n]+\]);/)[1]);
 assert.equal(sw.match(/const RELEASE="([^"]+)"/)[1],release);
 // Every version-guarded module must identify the exact same release, not just its URL.
 const guarded=[...boot.matchAll(/if\(file==="([^"]+)"&&window\.([A-Za-z0-9_]+)\?\.release!==RELEASE\)/g)];
 assert.ok(guarded.length>=4,"guarded modules included in regression check");
 for(const [,file,globalName] of guarded){
  const module=read(file),declared=module.match(/window\.[A-Za-z0-9_]+\s*=\s*\{[^\n]*?release:"([^"]+)"/);
  assert.ok(declared,globalName+" declares a release");
  assert.equal(declared[1],release,file+" must match bootstrap");
 }
 const version=boot.match(/ORBITA_VERSION="([^"]+)"/)[1];
 assert.ok(html.includes('aria-label="Versão do Órbita">v'+version), "visible version agrees with bootstrap");

 assert.ok(sw.includes("orbita-app-"+release));
 const scripts=JSON.parse(boot.match(/for\(const file of (\[[^\n]+\])\)/)[1]);
 for(const p of ["boot.js",...scripts])assert.ok(core.includes("./"+p+"?v="+release),p);
 for(const p of scripts)assert.ok(html.includes('rel="preload" as="script" href="./'+p+'?v='+release+'"'),p);
 for(const m of html.matchAll(/href="(\.\/[^"]+\.(?:css|webmanifest)\?v=[^"]+)"/g))assert.ok(core.includes(m[1]),m[1]);
 assert.ok(html.includes("boot.js?v="+release));
 assert.ok(boot.includes('load("./"+file+"?v="+RELEASE)'));
 assert.ok(app.includes('else if(route==="planejamento"&&!production)content=renderWeek();'));
 assert.ok(app.includes('window.OrbitaBootState!=="ready"'));
 assert.ok(sw.includes('cache:"reload"'));
 assert.ok(sw.includes('codePaths.has(url.href)'));
 assert.ok(!sw.includes('ignoreSearch'));
}
checks(assert,sw,boot,html,app);

async function behavior(assert,sw){
 const release=sw.match(/const RELEASE="([^"]+)"/)[1],base="https://example.org/orbita/",old="orbita-app-old";
 const stores=new Map(),handlers={},fetches=[];let online=true,html="boot.js?v="+release,activated=false,failInstall=false,badModule=false;
 const makeResponse=(body,ok=true)=>({ok,body,clone(){return makeResponse(body,ok)},async text(){return body;}});
 const key=req=>typeof req==="string"?req:req.url||req.href;
 const makeCache=()=>{const entries=new Map();return {entries,async match(req){return entries.get(key(req));},async put(req,res){entries.set(key(req),res);},async addAll(reqs){for(const req of reqs)entries.set(key(req),makeResponse(key(req).endsWith("index.html")?(failInstall?"old HTML":html):key(req).includes("boot.js?v=")?boot:key(req).includes("mobile.js?v=")&&badModule?read("mobile.js").replace(release,"old-release"):key(req).includes(".js?v=")?read(new URL(key(req)).pathname.slice(new URL(base).pathname.length)):"installed "+key(req)));}};};
 const caches={async open(n){if(!stores.has(n))stores.set(n,makeCache());return stores.get(n);},async keys(){return [...stores.keys()]},async delete(n){return stores.delete(n)},async match(req){for(const c of stores.values()){const r=await c.match(req);if(r)return r;}}};
 const self={registration:{scope:base},location:{origin:"https://example.org"},addEventListener(n,fn){handlers[n]=fn},async skipWaiting(){activated=true},clients:{claim(){}}};
 const fetch=async(req,options)=>{fetches.push({url:key(req),cache:options?.cache});if(!online)throw Error("offline");return makeResponse(key(req).includes("index.html")?html:"network "+key(req));};
 class Request{constructor(url,opts){this.url=String(url);this.cache=opts?.cache;this.method="GET";}}
 const Response={error:()=>makeResponse("error",false)};
 new Function("self","caches","fetch","Request","Response","URL",sw)(self,caches,fetch,Request,Response,URL);
 const run=async(name,props={})=>{let p;handlers[name]({...props,waitUntil(x){p=x},respondWith(x){p=x}});return await p;};
 const request=path=>new Request(base+path);
 await run("install");assert.equal(activated,true);
 let res=await run("fetch",{request:request("app.js?v="+release)});assert.equal(res.body,app);assert.equal(fetches.length,0);
 await (await caches.open(old)).put(request("app.js?v=old"),makeResponse("old exact"));await (await caches.open(old)).put(request("app.js"),makeResponse("old unversioned"));
 online=false;res=await run("fetch",{request:request("app.js?v=old")});assert.equal(res.body,"old exact");
 res=await run("fetch",{request:request("app.js?v=missing")});assert.equal(res.ok,false);
 res=await run("fetch",{request:request("app.js")});assert.equal(res.ok,false);
 res=await run("fetch",{request:request("index.html")});assert.equal(res.body,html);
 online=true;html="boot.js?v=future";res=await run("fetch",{request:request("index.html")});assert.equal(res.body,html);
 online=false;res=await run("fetch",{request:request("index.html")});assert.equal(res.body,"boot.js?v="+release);
 failInstall=true;activated=false;let failed=false;try{await run("install")}catch{failed=true;}assert.equal(failed,true);assert.equal(activated,false);
 failInstall=false;badModule=true;activated=false;failed=false;try{await run("install")}catch{failed=true;}assert.equal(failed,true,"módulo de outra versão bloqueia instalação");assert.equal(activated,false);assert.ok(stores.has(old),"cache anterior preservado");
}
await behavior(assert,sw);
