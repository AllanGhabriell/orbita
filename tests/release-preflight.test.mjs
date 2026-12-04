import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {verifyRelease,nextRelease} from "../scripts/release-lib.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const current=verifyRelease(read);assert.ok(current.modules.includes("mobile.js"));
assert.throws(()=>verifyRelease(p=>p==="mobile.js"?read(p).replace(current.release,"versao-anterior"):read(p)),/mobile\.js incompatível/);
const generated=nextRelease(read,"99.99","20990101-v99-99-teste");assert.ok(generated["mobile.js"].includes("20990101-v99-99-teste"));assert.equal(verifyRelease(p=>generated[p]??read(p)).version,"99.99");
console.log("Pré-validação: todos os módulos protegidos, HTML e cache, inclusive mobile.");
