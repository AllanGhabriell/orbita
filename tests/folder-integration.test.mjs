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
const a=T.saveFolder("Formação"),b=T.saveFolder("Formação"),empty=T.saveFolder("Vazia");
const c=T.saveCycle({title:"1º período",area:"Letras",folderId:a.id,defaultMin:60}),d=T.saveCycle({title:"1º período",area:"Letras",folderId:b.id,defaultMin:90}),loose=T.saveCycle({title:"Curso livre",area:"Curso",defaultMin:45});
const subject=(cycle,title)=>T.saveSubject({cycleId:cycle.id,title,targetSessions:2});
const x=subject(c,"Linguística"),y=subject(d,"Literatura"),z=subject(loose,"Inglês");
const planned=(cy,sub,min)=>T.planCreate({cycleId:cy.id,subjectId:sub.id,date:today,mode:"specific",plannedMin:min,count:1})[0];
const r=planned(c,x,60),q=planned(d,y,90),u=planned(loose,z,45);
T.setSessionStatus(r.id,"done",60,"");T.setSessionStatus(q.id,"done",90,"");T.setSessionStatus(u.id,"done",45,"");
const previous=C.addDays(today,-1);C.state.firstAccess=previous;
V.model.closed[previous]={date:previous,studies:[{id:"frozen",cycleId:c.id,subjectId:x.id,cycle:c.title,area:c.area,discipline:x.title,status:"done",actualMin:30,plannedMin:30}],activities:[],availableMin:480,plan:{studyMin:30,otherMin:0,totalMin:30},result:{actualStudyMin:30,actualOtherMin:0},availability:{mode:"hours",hours:8}};
const snapshot=JSON.stringify(V.model.closed),sessions=JSON.stringify(T.model.sessions),ids=T.model.cycles.map(x=>x.id).join(",");
assert.equal(T.summarize().actualMin,225);assert.equal(T.summarize({folder:a.id}).actualMin,90);assert.equal(T.summarize({folder:b.id}).actualMin,90);assert.equal(T.summarize({folder:"@none"}).actualMin,45);
assert.equal(Object.keys(T.summarize().groups.folders).length,3);assert.equal(T.summarize().groups.cycleIdentities[c.id].minutes,90);assert.equal(T.summarize().groups.cycleIdentities[d.id].minutes,90);
assert.equal(T.summarize({folder:empty.id}).sessions,0);
for(let i=0;i<15;i++){T.moveCycle(c.id,b.id);T.moveCycle(c.id,b.id);T.moveCycle(c.id,"");T.moveCycle(c.id,a.id);}
assert.equal(T.model.cycles.map(x=>x.id).join(","),ids);assert.equal(JSON.stringify(T.model.sessions),sessions);assert.equal(JSON.stringify(V.model.closed),snapshot);assert.equal(c.currentSubjectId,x.id);
T.moveCycle(c.id,b.id);assert.equal(T.summarize({folder:a.id}).actualMin,0);assert.equal(T.summarize({folder:b.id}).actualMin,180);assert.equal(T.summarize().actualMin,225);
assert.equal(T.cycleFolderOptions([c,d,loose],c.id).match(/value="generated-/g).length,3);assert.match(T.cycleFolderOptions([c,d,loose],c.id),/optgroup/);
T.rememberFolderFilter("stats",b.id);assert.equal(T.readFolderFilter("stats"),b.id);
const save=C.save;C.save=()=>false;assert.throws(()=>T.structureTransaction(()=>T.moveCycle(c.id,a.id)),/Nenhuma alteração/);C.save=save;assert.equal(T.cycle(c.id).folderId,b.id);
T.openFolderPlanner(b.id);assert.equal(T.visiblePlanEntries(today).length,2);assert.equal(T.planDayEntries(today).length,3);
const kept=T.structureTransaction(()=>T.deleteFolder(b.id,false));assert.equal(kept.kept,2);assert.equal(T.cycle(c.id).folderId,"");assert.equal(T.readFolderFilter("stats"),"");assert.equal(JSON.stringify(T.model.sessions),sessions);
const folder=T.saveFolder("Excluir");T.moveCycle(c.id,folder.id);
const disposable=T.saveCycle({title:"Novo",area:"Letras",folderId:folder.id});const sub=subject(disposable,"Sem registros");T.model.topics.push({id:"discard-topic",subjectId:sub.id,title:"Assunto"});
const protectedByTemplate=T.saveCycle({title:"Modelo",area:"Letras",folderId:folder.id});T.model.templates.push({id:"template",title:"Modelo",items:[{cycleId:protectedByTemplate.id}]});
assert.equal(T.folderDeletionPreview(folder.id).protected,2);
C.state.timing={active:{sessionId:r.id}};assert.equal(T.folderDeletionPreview(folder.id).active,true);assert.throws(()=>T.deleteFolder(folder.id,true),/cronômetro/);assert.ok(T.folder(folder.id));C.state.timing.active=null;
const removed=T.structureTransaction(()=>T.deleteFolder(folder.id,true));assert.equal(removed.deleted,1);assert.equal(removed.archived,2);assert.equal(T.cycle(disposable.id),undefined);assert.equal(T.model.subjects.some(x=>x.id===sub.id),false);assert.equal(T.model.topics.some(x=>x.id==="discard-topic"),false);
assert.equal(T.cycle(c.id).archived,true);assert.equal(T.cycle(c.id).folderId,"");assert.equal(T.cycle(protectedByTemplate.id).archived,true);assert.equal(JSON.stringify(T.model.sessions),sessions);assert.equal(JSON.stringify(V.model.closed),snapshot);assert.equal(T.summarize().actualMin,225);
console.log("5.70: movimentação idempotente, agrupamento por identidade, histórico imutável, exclusão protegida e rollback.");
