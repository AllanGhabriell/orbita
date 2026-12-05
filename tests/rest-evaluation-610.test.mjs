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
const d=C.today(), at=n=>C.addDays(d,n);
C.state.settings.weekStart=1;C.state.firstAccess=at(-150);C.state.date=d;
C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));
const snap=(date,opts={})=>({date,confirmed:date+"T23:00:00Z",availability:{mode:"hours",hours:8},availableMin:480,pause:opts.pause||null,activities:opts.activities||[],studies:opts.minutes==null?[]:[{id:date,status:"done",actualMin:opts.minutes,plannedMin:90}],plan:{studyMin:90,otherMin:0,totalMin:90},result:{actualStudyMin:opts.minutes||0,actualOtherMin:0},reviewRating:opts.rating==null?undefined:{rate:opts.rating,criteriaVersion:"5.65"}});
const habit=(status)=>({id:"routine",title:"Rotina",type:"habit",status});
const focus=(status)=>({id:"focus",title:"Foco",type:"focus",status});
const set=(n,o)=>V.model.closed[at(n)]=snap(at(n),o);

const plain=(date,more={})=>({date,confirmed:date+"T23:00:00Z",availability:{mode:"hours",hours:4},availableMin:240,pause:null,activities:[],studies:[],plan:{studyMin:0,otherMin:0,totalMin:0},result:{actualStudyMin:0,actualOtherMin:0,recordedStudies:0},...more});
const study={id:"x",subjectId:"mat",cycleId:"cycle",discipline:"Matemática",status:"done",actualMin:90,plannedMin:90};
const row=at(-1),planned=plain(row,{availability:{mode:"rest"},availableMin:0});
assert.equal(V.dayClassification(planned),"rest");assert.equal(V.reviewTone(planned,true).rate,null);
const volunteer={...planned,pause:{kind:"planejado"},studies:[study],result:{actualStudyMin:90,recordedStudies:1}};
assert.equal(V.dayClassification(volunteer),"work");assert.ok(Number.isFinite(V.reviewTone(volunteer,true).rate));
const excused=plain(row,{pause:{kind:"compromisso",reason:"Trabalho"}});
assert.equal(V.dayClassification(excused),"excused");assert.equal(V.reviewTone(excused,true).rate,null);
const unknown=plain(at(-2),{confirmed:"",availability:null,availableMin:null});
assert.equal(V.dayClassification(unknown),"unknown");assert.equal(V.reviewTone(unknown,false).rate,null);
const incomplete=plain(row,{activities:[focus("done"),habit("pending"),{...habit("pending"),id:"h2"},{...habit("pending"),id:"h3"}]});
assert.ok(V.reviewTone(incomplete,true).rate<100);
assert.ok(V.reviewTone(plain(row,{activities:[focus("done")]}),true).rate<95);
const complete=plain(row,{activities:[focus("done"),habit("done")],studies:[study],result:{actualStudyMin:90,recordedStudies:1}});
assert.equal(V.reviewTone(complete,true).rate,100);
const tiny={...complete,studies:[{...study,actualMin:1}],result:{actualStudyMin:1,recordedStudies:1}};assert.ok(V.reviewTone(tiny,true).rate<100,"execução mínima não gera excelência automática");
const frozen=plain(row,{reviewRating:{rate:100,criteriaVersion:"6.03"}}),before=JSON.stringify(frozen);
assert.equal(V.originalRating(frozen,true).rate,100);assert.equal(JSON.stringify(frozen),before);
const graph={kind:"week",from:at(-3),to:at(-2),days:[{date:at(-3),studyKnown:true,studyMin:0,rest:true},{date:at(-2),studyKnown:true,studyMin:90,rest:false}]};
assert.equal(V.timeSeries(graph).length,2);assert.equal(V.timeSeries({...graph,includeRest:false}).length,1);assert.equal(V.timeSeries({...graph,includeRest:false})[0].value,1.5);
T.model.cycles=[{id:"cycle",title:"Cycle"}];T.model.subjects=[{id:"mat",cycleId:"cycle",title:"Matemática",createdAt:at(-20)+"T00:00:00Z"},{id:"phys",cycleId:"cycle",title:"Física",createdAt:at(-20)+"T00:00:00Z"},{id:"arch",cycleId:"cycle",title:"Arquivada",archived:true,createdAt:at(-20)+"T00:00:00Z"}];
const studyDays=[-8,-6,-4,-2].map(n=>plain(at(n),{studies:[study]})),gaps=V.neglectedSubjects(studyDays,d);
assert.equal(gaps.length,1);assert.equal(gaps[0].id,"phys");
const extras=[-4,-3,-2,-1].map(n=>plain(at(n),{pause:{kind:"mesmo_dia",reason:""}}));
const pattern=V.restContext(extras,new Set(),d);assert.equal(pattern.impact,true);assert.ok(pattern.rate<1);
const justified=extras.map(q=>({...q,pause:{kind:"compromisso",reason:"Trabalho"}}));assert.equal(V.restContext(justified,new Set(),d).rate,null);
console.log("6.10: classificação, descanso, avaliação, preservação, filtro, matérias ativas e contexto.");
