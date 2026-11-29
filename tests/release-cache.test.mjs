import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const sw=read("sw.js"),boot=read("boot.js"),html=read("index.html"),app=read("app.js");
function checks(assert,sw,boot,html,app){
 const release=boot.match(/const RELEASE="([^"]+)"/)[1],core=JSON.parse(sw.match(/const CORE=(\[[^\n]+\]);/)[1]);
 assert.equal(sw.match(/const RELEASE="([^"]+)"/)[1],release);
 assert.ok(sw.includes("orbita-app-"+release));
 const scripts=JSON.parse(boot.match(/for\(const file of (\[[^\n]+\])\)/)[1]);
 for(const p of ["boot.js",...scripts])assert.ok(core.includes("./"+p+"?v="+release),p);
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
