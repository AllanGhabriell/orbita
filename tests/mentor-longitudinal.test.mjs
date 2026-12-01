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
assert.equal(V.mentorOverall().score,null,"sem evidência, sem nota");
set(-140,{minutes:120,activities:[habit("notdone")],rating:60});
const old=V.mentorOverall().score;assert.notEqual(old,null);
assert.equal(V.mentorVisualData().current.from,at(-150));
assert.match(V.mentorPanel(),/NOTA GERAL/);
assert.equal(V.mentorWeek(d).score,null,"nota semanal separada");
set(-139,{minutes:120,rating:95});V.model.closed[at(-139)].reviewRating.rate=null;
 V.model.settings.evaluationMode="historical";assert.equal(V.mentorPeriod(at(-139),at(-139)).grade,null,"ausência de nota definitiva armazenada não é substituída na perspectiva histórica");V.model.settings.evaluationMode="current";assert.ok(Number.isFinite(V.mentorPeriod(at(-139),at(-139)).grade));
 delete V.model.closed[at(-139)];
 const before=JSON.stringify(V.model.closed);
assert.equal(V.mentorOverall().score,old);
assert.equal(JSON.stringify(V.model.closed),before);
for(let n=-10;n<=-1;n++)set(n,{minutes:120,activities:[habit("done")],rating:95});
const improved=V.mentorOverall();assert.ok(improved.score>old,"recuperação recente melhora nota sem esquecer a falha antiga");
assert.equal(improved.execution.h.miss,1);assert.equal(improved.execution.h.done,10);
assert.equal(improved.rows.length,11);
assert.ok(V.mentorAnalysis().items.some(i=>i.key==="habit-trajectory"));
const score=improved.score, snapshots=JSON.stringify(V.model.closed);
V.model.settings.evaluationMode="historical";const consult=V.mentorPeriod(at(-10),at(-1));
assert.equal(consult.grade,95);assert.equal(consult.best.score,95);assert.equal(consult.worst.score,95);V.model.settings.evaluationMode="current";
assert.equal(V.mentorOverall().score,score);assert.equal(JSON.stringify(V.model.closed),snapshots);
assert.throws(()=>V.mentorPeriod(at(-1),at(1)),/datas válidas/);
V.model.settings.evaluationMode="historical";const historical=V.mentorPeriod(at(-150),at(-120));
assert.equal(historical.grade,60);assert.equal(historical.rows.length,1);V.model.settings.evaluationMode="current";
V.actions.mentorConsult({dataset:{period:"month"}});assert.match(V.mentorPanel(),/Melhor dia avaliado/);
V.actions.mentorOpen();assert.doesNotMatch(V.mentorPanel(),/Melhor dia avaliado/);
// Independent, context-sensitive rest patterns.
V.model.closed={};for(let n=-28;n<=-15;n++)set(n,{minutes:180,activities:[habit("done")]});
for(let n=-13;n<=-1;n++)set(n,n>=-5?{pause:{kind:"imprevisto",reason:"Compromisso"},activities:[focus("notdone")]}:{minutes:180,activities:[habit("done")]});
let r=V.mentorOverall();assert.equal(r.rest.frequent,true);assert.equal(r.rest.impact,true);assert.ok(r.rest.rate<1);
assert.ok(V.mentorAnalysis().items.some(i=>i.key==="rest-pattern"&&i.tone==="warning"));
for(let n=-13;n<=-1;n++)set(n,n>=-5?{pause:{kind:"imprevisto",reason:"Compromisso"}}:{minutes:180,activities:[habit("done")]});
r=V.mentorOverall();assert.equal(r.rest.frequent,true);assert.equal(r.rest.impact,true,"queda com disponibilidade comparável e padrão de pausas");
V.model.closed={};for(let n=-10;n<=-1;n++)set(n,n%2===0?{pause:{kind:"planejado",reason:"Descanso"}}:{minutes:180,activities:[habit("done")]});
r=V.mentorOverall();assert.equal(r.rest.frequent,true);assert.equal(r.rest.impact,false);assert.equal(r.rest.rate,null,"frequência sem prejuízo confirmado não reduz nota");
assert.ok(V.mentorAnalysis().items.some(i=>i.key==="rest-pattern"&&i.tone==="attention"));
const restScore=r.score;C.state.settings.weekStart=0;assert.equal(V.mentorOverall().score,restScore,"mudar início da semana não redefine a avaliação");
console.log("5.67: histórico completo, recuperação, pausas, consultas independentes e imutabilidade.");
