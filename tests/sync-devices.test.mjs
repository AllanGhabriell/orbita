import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync(new URL("../stage5.js",import.meta.url),"utf8");
const clone=x=>JSON.parse(JSON.stringify(x));
const base={schema:1,date:"2026-11-05",firstAccess:"2026-11-01",goals:[],settings:{theme:"dark",visibilityControls:"hover",weekStart:0},reminderUi:{x:800,width:450},planner:{version:2,blocks:[],entries:[{id:"a",title:"Tarefa A",type:"task"}],records:{},overrides:{},dayPauses:{},closedDays:[],events:[]},evolution:{closed:{},visitedDays:{},settings:{},milestones:[]},availability:{weekly:[null,null,null,null,null,null,null],overrides:{}},reminders:[],studies:{version:3,cycles:[],subjects:[],methods:[],sessions:[],events:[]},extension:{version:6,busyWeekly:[[],[],[],[],[],[],[]],busyDates:{}},timing:{records:{},active:null,settings:{}}};
let cloud=null,version=0,fail=false,compete=false;
const client={from(){return {select(){return this},eq(){return this},async maybeSingle(){if(fail)return {error:{message:"Network error"}};return {data:cloud?{version,content:clone(cloud)}:null};}}},async rpc(name,args){assert.equal(name,"orbita_commit");if(compete){compete=false;version++;cloud.planner.entries.push({id:"remote",title:"Concorrente",type:"task"});}
 if(args.p_expected_version!==version)return {data:{status:"conflict"}};
 cloud=clone(args.p_document);version++;return {data:{status:"ok",version}};}};
function device(initial){
 const state=clone(initial),cache=new Map(),nodes=new Map(),nav={onLine:true};
 const node=id=>{if(!nodes.has(id))nodes.set(id,{dataset:{},setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];},textContent:"",title:""});return nodes.get(id);};
 const copies=new Map();const storage={supportsIndexedDB:true,async replaceDocument(){},markSynced(){},async putSync(kind,account,value){copies.set(kind+account,clone(value));return true;},async getSync(kind,account){return copies.get(kind+account)||null;}};
 const w={OrbitaCore:{state,esc:String,attr:String,today:()=>"2026-11-28",render(){},notify(){}},OrbitaStorage:storage,addEventListener(){}};
 const context={window:w,document:{getElementById:node,addEventListener(){},hidden:false},navigator:nav,localStorage:{getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v)},setTimeout(){return 1},clearTimeout(){},console,Date,JSON,Object,Array,Math};
 const instrumented=source.replace("create();\n})();","window.__test={connect(){client=window.__fake;user={id:'account'};mode='ready';},initialReconcile,checkRemoteUpdates,scheduleSync,resolveRecords};\n})();");
 assert.notEqual(instrumented,source);
 w.__fake=client;vm.runInNewContext(instrumented,context);
 return {state,node,nav,storage,t:w.__test,inspect:w.OrbitaStage5.inspect};
}
const desktop=device(base),phone=device(base);
assert.equal(desktop.inspect.syncPresentation("signedout",false,false,true)[0],"signedout");
desktop.t.connect();await desktop.t.initialReconcile();assert.equal(version,1);
assert.equal(desktop.node("storage-indicator").dataset.sync,"synced");
phone.t.connect();await phone.t.initialReconcile();assert.equal(version,1);
phone.state.settings.theme="light";phone.state.date="2026-11-06";phone.state.reminderUi.x=10;
phone.t.scheduleSync();assert.equal(phone.node("storage-indicator").dataset.sync,"synced");
await phone.t.checkRemoteUpdates(true);assert.equal(version,1,"visual changes do not write cloud");
desktop.state.planner.entries.push({id:"b",title:"Tarefa B",type:"task"});
desktop.t.scheduleSync();assert.equal(desktop.node("storage-indicator").dataset.sync,"pending");
await desktop.t.checkRemoteUpdates(true);assert.equal(version,2);
await phone.t.checkRemoteUpdates(true);assert.equal(phone.state.planner.entries.length,2);
assert.equal(phone.state.settings.theme,"light");assert.equal(phone.state.reminderUi.x,10);assert.equal(phone.state.date,"2026-11-06");assert.equal(version,2);
phone.nav.onLine=false;phone.state.planner.entries.push({id:"c",title:"Offline",type:"task"});await phone.t.checkRemoteUpdates(true);
assert.equal(phone.node("storage-indicator").dataset.sync,"offline");assert.equal(version,2);
phone.nav.onLine=true;fail=true;await phone.t.checkRemoteUpdates(true);assert.equal(phone.node("storage-indicator").dataset.sync,"error");
fail=false;await phone.t.checkRemoteUpdates(true);assert.equal(version,3);assert.equal(phone.node("storage-indicator").dataset.sync,"synced");
await desktop.t.checkRemoteUpdates(true);assert.equal(desktop.state.planner.entries.length,3);
desktop.state.planner.entries.push({id:"d",title:"Desktop",type:"task"});phone.state.planner.entries.push({id:"e",title:"Phone",type:"task"});
await desktop.t.checkRemoteUpdates(true);assert.equal(version,4);
await phone.t.checkRemoteUpdates(true);assert.equal(phone.node("storage-indicator").dataset.sync,"synced");assert.equal(version,5);assert.ok(cloud.planner.entries.some(e=>e.id==="e"));assert.ok(cloud.planner.entries.some(e=>e.id==="d"));
await desktop.t.checkRemoteUpdates(true);assert.equal(desktop.state.planner.entries.length,5);
// Both edit the same record, with distinct additional records. Only that record needs a decision.
desktop.state.planner.entries.find(e=>e.id==="a").title="Nuvem";
phone.state.planner.entries.find(e=>e.id==="a").title="Local";
phone.state.planner.entries.push({id:"g",title:"Novo local",type:"task"});
await desktop.t.checkRemoteUpdates(true);await phone.t.checkRemoteUpdates(true);
assert.equal(phone.node("storage-indicator").dataset.sync,"conflict");
assert.ok(phone.state.planner.entries.some(e=>e.id==="g"));
await phone.t.resolveRecords({get:()=>"local"});
assert.equal(phone.node("storage-indicator").dataset.sync,"synced");
assert.equal(cloud.planner.entries.find(e=>e.id==="a").title,"Local");
assert.ok(cloud.planner.entries.some(e=>e.id==="g"));assert.ok(cloud.planner.entries.some(e=>e.id==="d"));
// Known-base deletion vs an unchanged item, and unknown-base absence, differ.
const api=phone.inspect;
let l=clone(base),r=clone(base);l.planner.entries=[];r.planner.entries.push({id:"z",title:"Outra"});
let result=api.mergeDocuments(l,r,base);assert.equal(result.conflicts.length,0);assert.ok(!result.document.planner.entries.some(e=>e.id==="a"));
result=api.mergeDocuments(l,r,null);assert.ok(result.document.planner.entries.some(e=>e.id==="a"));
l=clone(base);r=clone(base);l.planner.entries=[];r.planner.entries[0].title="Editado";
result=api.mergeDocuments(l,r,base);assert.equal(result.conflicts.length,1);
l=clone(base);r=clone(base);l.planner.records["a@2026-11-01"]={status:"done"};r.planner.records["b@2026-11-01"]={status:"done"};
result=api.mergeDocuments(l,r,base);assert.equal(result.conflicts.length,0);assert.equal(Object.keys(result.document.planner.records).length,2);
l=clone(base);r=clone(base);l.evolution.closed["2026-11-01"]={date:"2026-11-01",confirmed:"a"};r.evolution.closed["2026-11-01"]={date:"2026-11-01",confirmed:"b"};
assert.ok(api.mergeDocuments(l,r,base).blocked.length>0);
const fresh=device(cloud);fresh.t.connect();await fresh.t.initialReconcile();fresh.state.planner.entries.push({id:"f",title:"Local",type:"task"});compete=true;await fresh.t.checkRemoteUpdates(true);
assert.equal(fresh.node("storage-indicator").dataset.sync,"pending");await fresh.t.checkRemoteUpdates(true);assert.equal(fresh.node("storage-indicator").dataset.sync,"synced");assert.ok(cloud.planner.entries.some(e=>e.id==="f"));assert.ok(cloud.planner.entries.some(e=>e.id==="remote"));
console.log("Two-device merge, per-record conflicts, deletions, offline recovery and frozen days passed.");

// 5.45: only meaningful differences, readable names, batch selection and mentor metadata.
l=clone(base);r=clone(base);l.evolution.lastStatsView="2026-11-28T21:00:00Z";r.evolution.lastStatsView="2026-11-28T01:00:00Z";l.evolution.mentor={lastViewed:"2026-11-28T21:00:00Z",lastReadSignature:"local-secret",reviewDay:"2026-11-28",issueHistory:{one:{last:"2026-11-28",count:2}}};r.evolution.mentor={lastViewed:"2026-11-28T01:00:00Z",lastReadSignature:"remote-secret",reviewDay:"2026-11-27",issueHistory:{two:{last:"2026-11-27",count:1}}};result=api.mergeDocuments(l,r,null);assert.equal(result.conflicts.length,0);assert.equal(result.document.evolution.lastStatsView,l.evolution.lastStatsView);assert.equal(result.document.evolution.mentor.lastReadSignature,"local-secret");assert.equal(Object.keys(result.document.evolution.mentor.issueHistory).length,2);
l.evolution.mentor.goal={target:80,weekStart:"2026-11-29",baseline:50};r.evolution.mentor.goal={target:70,weekStart:"2026-11-29",baseline:60};result=api.mergeDocuments(l,r,null);assert.equal(result.conflicts.length,1);let view=api.conflictView(result.conflicts[0],{local:l,remote:{document:r}});assert.equal(view.title,"Meta semanal");assert.ok(JSON.stringify(view).includes("80%"));assert.ok(!JSON.stringify(view).includes("baseline"));
l=clone(base);r=clone(base);l.studies.cycles=[{id:"cycle",title:"ENEM",defaultMin:90,stepNo:6,currentSubjectId:"some-id",goalId:null}];r.studies.cycles=[{...l.studies.cycles[0],stepNo:3}];result=api.mergeDocuments(l,r,null);assert.equal(result.conflicts.length,1);view=api.conflictView(result.conflicts[0],{local:l,remote:{document:r}});assert.equal(view.rows.length,1);assert.equal(view.rows[0].label,"Etapa atual");assert.equal(view.rows[0].local,"6");assert.equal(view.rows[0].remote,"3");assert.ok(!JSON.stringify(view).includes("some-id"));assert.ok(!JSON.stringify(view).includes("90"));
l.planner.entries[0].priority="medium";r.planner.entries[0].priority="high";result=api.mergeDocuments(l,r,null);view=api.conflictView(result.conflicts.find(c=>c.id.includes("planner")),{local:l,remote:{document:r}});assert.equal(view.rows[0].local,"Média");assert.equal(view.rows[0].remote,"Alta");
let selection={choices:["remote","remote","remote","remote"],selected:new Set(),anchor:null};api.selectMerge(selection,1,false,true);api.selectMerge(selection,3,true,false);api.applyMergeSide(selection,"local");assert.equal(selection.choices.join(","),"remote,local,local,local");api.selectMerge(selection,2,false,true);api.applyMergeSide(selection,"remote");assert.equal(selection.choices.join(","),"remote,remote,local,remote");selection.selected.clear();api.applyMergeSide(selection,"remote");assert.equal(selection.choices.join(","),"remote,remote,remote,remote");

// 5.46: explicit detail toggle, inline status, no native tooltip.
const dot=phone.node("storage-indicator"),panel=phone.node("s5-status-details");
phone.inspect.setStatusDetails(false);assert.equal(panel.hidden,true);assert.equal(dot["aria-expanded"],"false");
phone.inspect.setStatusDetails(true);assert.equal(panel.hidden,false);assert.equal(dot["aria-expanded"],"true");
phone.inspect.setStatusDetails(false);assert.equal(panel.hidden,true);
assert.equal(dot.title,undefined);
assert.equal(phone.node("s5-status-flag").textContent,"Ativo");assert.equal(dot.dataset.persistent,"false");
phone.nav.onLine=false;await phone.t.checkRemoteUpdates(true);assert.equal(dot.dataset.persistent,"true");assert.equal(phone.node("s5-status-flag").textContent,"Offline");assert.equal(panel.hidden,true);
phone.nav.onLine=true;await phone.t.checkRemoteUpdates(true);assert.equal(phone.node("s5-status-flag").textContent,"Ativo");assert.equal(dot.dataset.persistent,"false");assert.equal(panel.hidden,true);

 // 5.69: older backups omit folders; concurrent creations merge by identity.
 {
 const common=clone(base),local=clone(common),remote=clone(common);
 local.studies.folders=[{id:"folder-a",title:"Letras"}];remote.studies.folders=[{id:"folder-b",title:"ENEM"}];
 let merged=api.mergeDocuments(local,remote,common);
 assert.equal(merged.conflicts.length,0);assert.equal(merged.blocked.length,0);assert.equal(merged.document.studies.folders.length,2);
 const prev=clone(merged.document);prev.studies.cycles=[{id:"cycle-a",title:"Período",folderId:"folder-a"}];
 const left=clone(prev),right=clone(prev);left.studies.folders=left.studies.folders.filter(x=>x.id!=="folder-a");left.studies.cycles[0].folderId="";right.studies.cycles.push({id:"cycle-new",title:"Novo",folderId:"folder-a"});
 merged=api.mergeDocuments(left,right,prev);assert.equal(merged.blocked.length,0);assert.equal(merged.document.studies.cycles.find(x=>x.id==="cycle-new").folderId,"");
 const old=clone(base),newer=clone(old);newer.studies.folders=[{id:"folder-new",title:"Pasta"}];merged=api.mergeDocuments(newer,old,old);assert.equal(merged.conflicts.length,0);assert.equal(merged.document.studies.folders[0].id,"folder-new");
 }

 // 5.70: concurrent organizational move and cycle progress are independent.
 {
 const original=clone(base);original.studies.folders=[{id:"a",title:"A"},{id:"b",title:"B"}];original.studies.cycles=[{id:"c",title:"Ciclo",folderId:"a",orgOrder:0,stepNo:1,currentSubjectId:"s1",history:[]}];
 const left=clone(original),right=clone(original);left.studies.cycles[0].folderId="b";left.studies.cycles[0].orgOrder=2;right.studies.cycles[0].stepNo=2;right.studies.cycles[0].currentSubjectId="s2";right.studies.cycles[0].history=[{stepNo:1,subjectId:"s1"}];
 let m=api.mergeDocuments(left,right,original);assert.equal(m.conflicts.length,0);assert.equal(m.blocked.length,0);assert.equal(m.document.studies.cycles.length,1);assert.equal(m.document.studies.cycles[0].folderId,"b");assert.equal(m.document.studies.cycles[0].orgOrder,2);assert.equal(m.document.studies.cycles[0].stepNo,2);assert.equal(m.document.studies.cycles[0].history.length,1);
 right.studies.cycles[0].folderId="";m=api.mergeDocuments(left,right,original);assert.equal(m.conflicts.length,1);assert.ok(m.conflicts[0].id.includes("$organization"));assert.equal(m.document.studies.cycles[0].stepNo,2);m=api.mergeDocuments(left,right,original,{[m.conflicts[0].id]:"local"});assert.equal(m.document.studies.cycles[0].folderId,"b");assert.equal(m.document.studies.cycles[0].stepNo,2);
 }

{
 const l=clone(base),r=clone(base);
 l.evolution.mentor={coachingLedger:{"2026-11-21:daily":{topic:"pauses",text:"Organize os intervalos."}},coachingReasons:{"2026-11-21":{reason:"difficulty",at:"2026-11-21T10:00:00Z"}}};
 r.evolution.mentor={coachingLedger:{"2026-11-22:overall":{topic:"focus",text:"Organize os focos."}},coachingReasons:{"2026-11-21":{reason:"rest",at:"2026-11-21T11:00:00Z"}}};
 const result=desktop.inspect.mergeDocuments(l,r,base);
 assert.equal(result.conflicts.length,0);assert.equal(Object.keys(result.document.evolution.mentor.coachingLedger).length,2);assert.equal(result.document.evolution.mentor.coachingReasons["2026-11-21"].reason,"rest");
}
