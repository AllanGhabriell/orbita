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
let testClockOffset=new Date(2026,10,30,12).getTime()-Date.now();
class TestDate extends Date{constructor(...args){super(...(args.length?args:[Date.now()+testClockOffset]));}static now(){return Date.now()+testClockOffset;}}
const ctx={document,window,location,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},
history:{replaceState(a,b,h){location.hash=h}},crypto:{randomUUID:()=>("generated-"+(++counter))},
setTimeout:()=>1,clearTimeout(){},requestAnimationFrame(){},structuredClone,FormData:class{},Date:TestDate,Intl,console};
vm.createContext(ctx);
for(const file of ["app.js","stage2.js","stage3.js","stage4.js"])vm.runInContext(code(file),ctx,{filename:file});
const C=window.OrbitaCore, P=window.OrbitaStage2.inspect, T=window.OrbitaStage3.inspect, V=window.OrbitaStage4.inspect;
const today=C.today(),previous=C.addDays(today,-1);
C.state.settings.weekStart=1;
C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));
C.state.firstAccess=previous;C.state.date=today;C.save();
assert.equal(C.firstDayOfWeek(today),today);
assert.equal(V.mentorWeek(today,null,true).score,null,"conta sem registros não ganha nota");
const plan=T.addSessions({kind:"supplement",date:today,area:"Estudos",discipline:"Matemática",plannedMin:"90"})[0];
assert.equal(V.mentorWeek(today,null,true).score,null,"planejamento sozinho não gera nota");
V.model.closed[previous]={date:previous,availability:{mode:"hours",hours:8},availableMin:480,pause:null,activities:[],studies:[{id:"old",status:"done",actualMin:120,plannedMin:90}],plan:{studyMin:90,otherMin:0,totalMin:90},result:{actualStudyMin:120,actualOtherMin:0}};
const before=JSON.stringify(V.model.closed),previousScore=V.mentorWeek(previous).score;
assert.notEqual(previousScore,null);
assert.notEqual(V.mentorVisualData().current.score,null);
assert.equal(V.mentorVisualData().current.from,previous);
assert.match(V.mentorPanel(),/NOTA GERAL/);
T.setSessionStatus(plan.id,"done",45,"");
const live=V.mentorWeek(today,null,true);
assert.equal(live.days,0);assert.equal(live.live,true);assert.equal(live.provisional,true);
assert.notEqual(live.score,null);assert.equal(live.studyMin,45);
assert.equal(V.mentorWeek(today).score,null);
assert.match(V.mentorPanel(),/inclui registros em aberto/);
assert.equal(JSON.stringify(V.model.closed),before,"consultar não altera os snapshots");
C.state.date=C.addDays(today,7);
T.actions.configureTodayStudies();assert.equal(el("view").dataset.area,"planejamento");assert.match(el("view").innerHTML,new RegExp('data-plan-date="'+C.state.date+'"'));
T.actions.openStudies();assert.equal(el("view").dataset.area,"organizar");
console.log("5.66: acompanhamento provisório, histórico e navegação verificados.");
