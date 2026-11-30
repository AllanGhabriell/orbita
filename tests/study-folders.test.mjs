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
const today=C.today();C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:8}));
const a=T.saveFolder("Letras"),b=T.saveFolder("Formação");
const c=T.saveCycle({title:"1º período",area:"Letras",folderId:a.id,defaultMin:60}),d=T.saveCycle({title:"ENEM",area:"ENEM",defaultMin:90});
const x=T.saveSubject({cycleId:c.id,title:"Linguística",targetSessions:2}),y=T.saveSubject({cycleId:c.id,title:"Literatura",targetSessions:1});
T.model.topics.push({id:"topic",subjectId:x.id,title:"Fonética",archived:false});
const session=T.planCreate({cycleId:c.id,date:today,mode:"specific",subjectId:x.id,topicId:"topic",plannedMin:"60",count:1})[0];
T.setSessionStatus(session.id,"done",60,"");
const data=JSON.stringify(T.model.sessions),history=JSON.stringify(c.history),step=c.stepNo;
const cycleOrder=T.model.cycles.map(x=>x.id).join(",");T.moveCycle(c.id,b.id);assert.equal(c.folderId,b.id);assert.equal(T.model.cycles.map(x=>x.id).join(","),cycleOrder);assert.equal(JSON.stringify(T.model.sessions),data);assert.equal(JSON.stringify(c.history),history);assert.equal(c.stepNo,step);
T.moveCycle(c.id,"");assert.equal(c.folderId,"");T.moveCycle(c.id,a.id);
assert.throws(()=>T.moveCycle(c.id,"invalid"),/Pasta/);assert.equal(c.folderId,a.id);
T.reorderStudySubject(y.id,x.id);assert.equal(y.order,0);assert.equal(x.order,1);assert.equal(c.currentSubjectId,x.id);
T.moveFolder(b.id,a.id);assert.equal(T.model.folders[0].id,b.id);
const clone=T.copyCycleStructure(c.id,b.id);assert.notEqual(clone.id,c.id);assert.equal(clone.folderId,b.id);assert.equal(clone.stepNo,1);assert.equal(clone.history.length,0);assert.equal(T.model.subjects.filter(s=>s.cycleId===clone.id).length,2);
const cx=T.model.subjects.find(s=>s.cycleId===clone.id&&s.title===x.title);assert.notEqual(cx.id,x.id);assert.equal(T.model.topics.find(t=>t.subjectId===cx.id).title,"Fonética");assert.equal(T.model.sessions.filter(s=>s.cycleId===clone.id).length,0);
const copiedFolder=T.copyFolder(a.id);assert.notEqual(copiedFolder.id,a.id);assert.equal(T.model.cycles.filter(c=>c.folderId===copiedFolder.id).length,1);assert.equal(JSON.stringify(T.model.sessions),data);
const copiedSubject=T.copySubjectStructure(x.id,d.id);const copiedTopic=T.copyTopicStructure("topic",copiedSubject.id);assert.notEqual(copiedTopic.id,"topic");assert.equal(copiedTopic.subjectId,copiedSubject.id);assert.ok(T.model.topics.some(t=>t.subjectId===copiedSubject.id&&t.title==="Fonética"));
T.archiveFolder(a.id);assert.equal(a.archived,true);assert.equal(c.archived,false);T.archiveFolder(a.id);
T.setCycleState(c.id,"paused");assert.equal(c.paused,true);assert.equal(c.archived,true);assert.throws(()=>T.planCreate({cycleId:c.id,date:today,mode:"rotation",plannedMin:"60",count:1}),/indisponível/);
T.setCycleState(c.id,"active");assert.equal(c.paused,false);assert.equal(c.archived,false);
T.deleteFolder(a.id);assert.equal(c.folderId,"");assert.equal(T.folder(a.id),undefined);assert.equal(JSON.stringify(T.model.sessions),data);assert.equal(c.stepNo,step);
C.save();assert.equal(JSON.parse(store.get("orbita:v1")||[...store.values()].find(v=>v.includes('"studies"'))).studies.folders.some(f=>f.id===b.id),true);
console.log("5.69: pastas, cópia, rotação, pausa e preservação dos registros.");
