import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const code=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
const store=new Map(),nodes=new Map(),handlers={},calls=[];
let counter=0;
function el(id){
 if(!nodes.has(id))nodes.set(id,{id,innerHTML:"",textContent:"",title:"",scrollTop:0,dataset:{},style:{},isConnected:true,
 classList:{add(){},remove(){},toggle(){}},setAttribute(){},removeAttribute(){},addEventListener(){},focus(){},
 querySelector(){return {addEventListener(){},focus(){},value:""}}});
 return nodes.get(id);
}
const document={body:{dataset:{},classList:{toggle(){}}},getElementById:el,querySelectorAll(){return[]},
querySelector(){return {content:""}},addEventListener(name,fn){(handlers[name]??=[]).push(fn);}};
const window={matchMedia:()=>({matches:false}),addEventListener(){}},location={hash:"#inicio"};
let testClockOffset=0;
class TestDate extends Date{constructor(...args){super(...(args.length?args:[Date.now()+testClockOffset]));}static now(){return Date.now()+testClockOffset;}}
const ctx={document,window,location,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},
history:{replaceState(a,b,h){location.hash=h}},crypto:{randomUUID:()=>("generated-"+(++counter))},
setTimeout:()=>1,clearTimeout(){},requestAnimationFrame(){},structuredClone,FormData:class{},Date:TestDate,Intl,console};
vm.createContext(ctx);
for(const file of ["app.js","stage2.js","stage3.js","stage4.js"])vm.runInContext(code(file),ctx,{filename:file});
const C=window.OrbitaCore, P=window.OrbitaStage2.inspect, T=window.OrbitaStage3.inspect, V=window.OrbitaStage4.inspect;
const date=C.today(),previous=C.addDays(date,-1);
const form=x=>({get:k=>x[k]??null,getAll:k=>Array.isArray(x[k])?x[k]:x[k]===undefined?[]:[x[k]],has:k=>Object.hasOwn(x,k)});

C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:10}));
C.state.firstAccess=previous;C.state.date=previous;
const study=T.addSessions({kind:"supplement",date:previous,area:"ENEM",discipline:"Matemática",plannedMin:"90"})[0];
T.setSessionStatus(study.id,"done",529,"08:00");
V.finalize(previous);
const original=JSON.stringify(V.model.closed[previous]);
const read=()=>[V.periodData("day",previous).count.studyActualMin,T.summarize({from:previous,to:previous}).actualMin,V.periodData("day",previous).days[0].studyMin,V.mentorPeriod(previous,previous).studyMin];
assert.deepEqual(read(),[529,529,529,529]);
V.writeStudyCorrection(previous,study.id,120,"timer");assert.deepEqual(read(),[120,120,120,120]);
V.writeStudyCorrection(previous,study.id,null,"unknown");assert.deepEqual(read(),[0,0,0,0]);assert.equal(V.correctionRows().find(x=>x.id===study.id).actualMin,null);
V.writeStudyCorrection(previous,study.id,null,"undo",true);assert.deepEqual(read(),[529,529,529,529]);assert.equal(JSON.stringify(V.model.closed[previous]),original);
console.log("Retificação integrada: estatísticas, estudos, orientador, histórico e reversão.");
