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
assert.equal(Object.keys(V.model.closed).length,0,"nada pré-fechado");
assert.equal(V.pendingDates().length,0,"primeiro dia da conta não tem backlog");
assert.ok(el("view").innerHTML.includes("Primeiro, sua disponibilidade"),"onboarding permanece vazio");


const initial=JSON.stringify(V.model.closed);
V.model.settings.strictness="strict";
V.requestBoss("hard");
assert.equal(V.model.settings.strictness,"strict","cancelamento não troca perfil");
V.actions.bossNext();V.actions.bossNext();
assert.throws(()=>V.actions.bossAccept(),/Confirme/);
for(const k of ["one","two","three"])el("s4-boss-term-"+k).checked=true;
V.actions.bossAccept();
assert.equal(V.model.settings.strictness,"hard");
assert.equal(V.profileForDate(date),"strict");
assert.equal(V.profileForDate(C.addDays(date,1)),"hard");
for(let i=0;i<20;i++){V.setBoss("firm");V.setBoss("hard");}
assert.equal(V.bossRecurring(),false);
V.requestBoss("strict");assert.equal(V.model.settings.strictness,"strict");
assert.equal(JSON.stringify(V.model.closed),initial);
V.setBoss("hard",{operation:true});assert.ok(V.model.mentor.operation);
V.requestBoss("strict");assert.equal(V.model.settings.strictness,"hard","confirmação durante compromisso");
V.actions.bossLeave({dataset:{profile:"strict"}});assert.equal(V.model.settings.strictness,"strict");
assert.equal(V.model.mentor.operation.end,date);
V.setBoss("hard",{operation:true});const end=V.model.mentor.operation.end;
testClockOffset=9*86400000;assert.equal(V.finishBossOperation(),true);
assert.equal(V.model.settings.strictness,"strict");assert.equal(V.profileForDate(end),"strict");
assert.equal(V.finishBossOperation(),false);
assert.equal(JSON.stringify(V.model.closed),initial);
console.log("5.79: admissão, cancelamento, alternâncias, saída e expiração do compromisso.");

V.model.settings.strictness="hard";V.bossAppearance();
assert.equal(document.body.dataset.bossAmbient,"red");
V.model.settings.bossAmbient="normal";V.bossAppearance();assert.equal(document.body.dataset.bossAmbient,"normal");
V.model.settings.strictness="firm";V.bossAppearance();assert.equal(document.body.dataset.bossAmbient,"normal");
V.actions.bossPicker();assert.ok(el("modal-host").innerHTML.includes('data-s4="bossChoose"'));
assert.equal(JSON.stringify(V.model.closed),initial);
assert.equal(V.comparisonRows([]).length,0);

const sample=V.capture(C.today());sample.confirmed=new Date().toISOString();sample.reviewRating={rate:83,profile:"strict"};
const oldSample=JSON.stringify(sample),comparison=V.comparisonRows([sample]);
assert.equal(comparison[0].original,83);assert.equal(comparison[0].profile,"strict");
assert.equal(comparison[0].current,V.reviewTone(sample,true).rate);assert.equal(JSON.stringify(sample),oldSample);
delete sample.reviewRating;assert.equal(V.comparisonRows([sample])[0].original,null);

const sample2=V.capture(C.today());sample2.confirmed=new Date().toISOString();sample2.reviewRating={rate:83,profile:"strict",label:"Original",kind:"good",description:"",quote:null};
const frozen=JSON.stringify(sample2);assert.equal(V.evaluationMode(),"current");
V.actions.evaluationMode({dataset:{mode:"historical"}});assert.equal(V.displayRating(sample2,true).rate,83);
assert.equal(V.displayRating(sample2,true).profile,"strict");
V.actions.evaluationMode({dataset:{mode:"current"}});assert.equal(V.displayRating(sample2,true).profile,"firm");assert.equal(JSON.stringify(sample2),frozen);
assert.ok(V.visualSummary(sample2,true).includes('class="s4-hidden-comparison"'));
assert.ok(V.quoteCount()>=150);
const q1=V.selectQuote("challenge","hard",C.today());V.rememberQuote(q1,C.today(),"daily","challenge");
assert.equal(V.selectQuote("challenge","strict",C.today()).id,q1.id);
const tomorrow=C.addDays(C.today(),1);assert.ok(V.selectQuote("challenge","hard",tomorrow).id!==q1.id);
assert.equal(V.frameOptions(),"");assert.equal(V.frameChoice(),"");assert.equal(V.commandCandidate(C.today(),0),null);

const priorClosed=V.model.closed;V.model.closed={};V.model.settings.strictness="hard";
for(let i=1;i<=7;i++){const d=C.addDays(C.today(),-i),snap=V.capture(d);snap.confirmed=new Date().toISOString();snap.pause=null;snap.availability={mode:"hours",hours:8};snap.availableMin=480;snap.studies=[{id:"earned-"+i,status:"done",actualMin:90,plannedMin:90}];snap.result.actualStudyMin=90;snap.result.recordedStudies=1;snap.reviewRating={profile:"hard",rate:95};V.model.closed[d]=snap;}
assert.equal(V.awardCommandReward(),"honor");assert.equal(V.awardCommandReward(),null);assert.ok(V.frameOptions().includes("Honra ao mérito"));assert.ok(!V.frameOptions().includes("data-frame=\"command\""));V.actions.commandFrame({dataset:{frame:"honor"}});assert.equal(V.frameChoice(),"honor");V.model.settings.strictness="firm";assert.equal(V.frameChoice(),"honor");V.model.closed=priorClosed;

 // 5.83 — dois itens concluídos e uma falha comprovada não produzem nota perfeita.
 const d83=C.today(),sample83=V.capture(d83);
 sample83.pause=null;sample83.availability={mode:"hours",hours:8};sample83.availableMin=480;sample83.studies=[];
 sample83.activities=[{id:"task83-a",type:"task",sourceDate:d83,status:"done",priority:"medium"},{id:"task83-b",type:"task",sourceDate:d83,status:"done",priority:"medium"},{id:"task83-c",type:"task",sourceDate:d83,status:"notdone",priority:"medium"}];
 sample83.taskContext=structuredClone(sample83.activities);
 const scores83=["gentle","firm","strict","hard"].map(profile=>{V.model.settings.strictness=profile;return V.currentRating(sample83,true).rate;});
 assert.ok(scores83.every(n=>n<100));
 assert.ok(scores83[0]>scores83[1]&&scores83[1]>scores83[2]&&scores83[2]>scores83[3]);
 sample83.activities[2].status="pending";sample83.taskContext[2].status="pending";sample83.taskContext[2].dueDate=C.addDays(d83,7);
 const flexible=V.currentRating(sample83,true).rate;
 sample83.activities[2].status="done";sample83.taskContext[2].status="done";
 assert.equal(V.currentRating(sample83,true).rate,flexible,"pendência flexível com prazo futuro não constitui falha");
 assert.ok(flexible<100,"sem estudo efetivo não há excelência acadêmica automática");
 console.log("5.83: rigor efetivo, distinção entre falha e pendência e avaliação perfeita.");

const hardIds=["s4-bossAmbient","s4-bossEffects","s4-bossSound","s4-bossTrack","s4-bossInterventionSound"];
const renderPref=section=>{C.openPreferences(section);return el("view").innerHTML;};
const change=(id,value,checked)=>{for(const fn of handlers.change||[])fn({target:{id,value,checked}});};
V.model.settings.mentorEnabled=true;V.model.settings.strictness="hard";
V.model.settings.bossAmbient="subtle";V.model.settings.bossSound=false;V.model.settings.bossTrack=true;
C.state.settings.seasonal={hard:false};
for(const [profile,enabled] of [["gentle",true],["firm",true],["strict",true],["hard",false],["hard",true]]){
 V.model.settings.strictness=profile;V.model.settings.mentorEnabled=enabled;
 const active=profile==="hard"&&enabled;
 const mentor=renderPref("mentor"),appearance=renderPref("appearance");
 for(const id of hardIds)assert.equal(mentor.includes('id="'+id+'"'),active,profile+" "+id);
 assert.equal(mentor.includes("Efeitos do Implacável"),active);
 assert.equal(appearance.includes('id="s4-seasonal-hard"'),active);
 assert.ok(appearance.includes('id="s4-seasonal-voices"'));
 if(enabled)assert.ok(mentor.includes('id="s4-bossSuggestions"'));
 if(!active){const old=JSON.stringify(V.model.settings);change("s4-bossAmbient","normal");change("s4-bossEffects","",false);change("s4-bossSound","",true);change("s4-bossTrack","",false);change("s4-bossInterventionSound","",false);change("s4-seasonal-hard","",true);assert.equal(JSON.stringify(V.model.settings),old);assert.equal(C.state.settings.seasonal.hard,false);}
}
assert.equal(V.model.settings.bossAmbient,"subtle");assert.equal(V.model.settings.bossSound,false);assert.equal(V.model.settings.bossTrack,true);assert.equal(C.state.settings.seasonal.hard,false);
change("s4-bossAmbient","normal");assert.equal(V.model.settings.bossAmbient,"normal");change("s4-seasonal-hard","",true);assert.equal(C.state.settings.seasonal.hard,true);
console.log("5.92: opções específicas somente com Implacável ativo, preferências preservadas e eventos obsoletos ignorados.");
