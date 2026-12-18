import assertNode from "node:assert/strict";
import {readFileSync} from "node:fs";
const fakeWindow={};
new Function("window","document",readFileSync(new URL("../undo.js",import.meta.url),"utf8"))(fakeWindow,{});
const {createHistory,effectiveEvents}=fakeWindow.OrbitaUndoFactory;
function coreTests(createHistory,effectiveEvents,assert){
 let time=1000,id=0,fail=false;
 const state={firstAccess:"2026-01-01",date:"2026-12-01",reminders:[{id:"a",title:"A",images:["img"],link:{id:"x"}}],reminderUi:{manualOrder:["a"]},planner:{entries:[],records:{},events:[],closedDays:[],erasedEntries:{}},studies:{cycles:[],events:[]},evolution:{closed:{},events:[]},timing:{active:null,records:{}}};
 const arr=state.reminders;
 const h=createHistory(state,()=>fail?false:true,{now:()=>++time,id:()=>`action-${++id}`});
 function act(fn,deletion=false){h.begin(deletion);fn();h.prepare();h.saved(JSON.stringify(state));return h.finish();}
 assert(act(()=>state.reminders.splice(0,1),true).deletion,"explicit deletion eligible on mobile");
 assert(h.counts[0]===1,"delete recorded");assert(h.undo(),"undo deletion");assert(state.reminders===arr&&state.reminders[0].images[0]==="img"&&state.reminders[0].link.id==="x","identity and attachment");assert(h.redo()&&arr.length===0,"redo deletion");assert(h.undo(),"undo again");
 assert(!act(()=>{arr.push({id:"b",title:"B"});}).deletion,"creation is PC-only undo");assert(!act(()=>{arr[0].title="edit";}).deletion,"editing is PC-only undo");
 assert(h.undo()&&arr[0].title==="A","edit undo");assert(h.undo()&&arr.length===1,"creation undo");assert(h.redo()&&arr.length===2,"creation redo");
 assert(!act(()=>arr.push({id:"c"})).deletion,"new creation never offers mobile undo");assert(!h.redo(),"new operation invalidates redo");
 assert(!act(()=>{state.planner.entries.push({id:"f",type:"focus"});state.planner.events.push({kind:"entry_created",id:"f"});arr.splice(0,1);}).deletion,"conversion is not deletion");
 assert(h.undo()&&state.planner.entries.length===0&&arr[0].id==="a","compound conversion undo");assert(effectiveEvents(state.planner.events).length===0,"audit cancellation");assert(h.redo()&&effectiveEvents(state.planner.events).length===1,"audit reapply");
 act(()=>state.studies.cycles.push({id:"x"}));fail=true;assert(!h.undo()&&state.studies.cycles.length===1,"failed save preserves data");fail=false;assert(h.undo()&&state.studies.cycles.length===0,"retry");
 act(()=>arr.push({id:"d"}));state.evolution.closed["2026-12-01"]={confirmed:true};h.saved(JSON.stringify(state));assert(!h.undo(),"closure invalidates history");
 act(()=>{state.planner.erasedEntries.f={id:"f"};state.planner.entries=[];});assert(!h.undo(),"permanent erasure protected");
 act(()=>arr.push({id:"e"}));state.reminders.push({id:"external"});assert(!h.undo()&&arr.at(-1).id==="external","external unsaved change protected");
 act(()=>state.reminders.push({id:"z"}));const entry=h.latest;assert(!h.undo("wrong-id"),"expired or mismatched mobile offer cannot undo newer action");assert(h.undo(entry.id),"mobile token");
 act(()=>{state.timing.active={sessionId:"live"};state.studies.cycles.push({id:"blocked"});});assert(!h.undo(),"active timing protected");
 act(()=>arr.push({id:"safe"}));assert(h.undo(),"reminders safe during timing");
 act(()=>arr.push({id:"layout"}));state.reminderUi.panelX=88;h.saved(JSON.stringify(state));assert(h.undo(),"opening mural does not consume content history");
 act(()=>state.reminders.push({id:"archive",archived:false}));assert(!act(()=>{state.reminders.find(x=>x.id==="archive").archived=true;},true).deletion,"delete command that actually archives is not mobile deletion");
 assert(!act(()=>{},true),"cancelled deletion does not create history");
 assert(act(()=>{state.reminders.splice(state.reminders.findIndex(x=>x.id==="archive"),1);},true).deletion,"actual deletion after archive is eligible");
}
coreTests(createHistory,effectiveEvents,(v,m)=>assertNode.ok(v,m));

const {deletionIntent,actualRemoval}=fakeWindow.OrbitaUndoFactory;
const click=d=>({type:"click",target:{closest:()=>({dataset:d})}});
assertNode.equal(deletionIntent(click({s8:"remove"})),true);
assertNode.equal(deletionIntent(click({s8:"convert"})),false);
assertNode.equal(deletionIntent(click({s3:"archiveCycle"})),false);
assertNode.equal(deletionIntent(click({s3:"confirmDeleteCycle"})),true);
assertNode.equal(deletionIntent(click({orbDelete:"true"})),true);
assertNode.equal(deletionIntent(click({agenda:"diaryEdit"})),false);
assertNode.equal(deletionIntent({type:"submit",target:{getAttribute:()=>"org-study-form",dataset:{act:"deleteFolder"}}}),true);
assertNode.equal(actualRemoval([{path:"planner.overrides",before:"{}",after:'{"id@date":{"removed":true}}'}],["[]"],['[{"kind":"entry_deleted","scope":"one"}]']),true);

// Completion is the only transition allowed to reopen a live timer.
for(const conflict of ["failure","closed","other","date","idle"]){
 const date="2026-12-18",active={sessionId:"a",phase:"idle",since:1000};
 const state={studies:{sessions:[{id:"a",date,status:"progress"}],events:[]},timing:{active,records:{a:{studyMs:5000,pauseMs:0}}},evolution:{closed:{}}};
 const h=createHistory(state,()=>conflict!=="failure",{today:()=>conflict==="date"?"2026-12-19":date,now:()=>9000});
 h.begin();h.captureFinish(4000);state.studies.sessions[0].status="done";
 state.timing.records.a.status="done";state.timing.active=null;h.prepare();h.saved();h.finish();
 if(conflict==="other")state.timing.active={sessionId:"b"};
 if(conflict==="closed")state.evolution.closed[date]={};
 const before=JSON.stringify(state);
 assertNode.equal(h.undo(),conflict==="idle");
 if(conflict==="idle"){
  assertNode.equal(state.timing.active.since,9000);
  assertNode.equal(state.timing.records.a.studyMs,5000);
  assertNode.equal(state.timing.records.a.unaccountedMs,3000);
  assertNode.deepEqual(state.timing.active.pendingIdleIntervals,[{start:1000,end:4000}]);
 }else assertNode.equal(JSON.stringify(state),before);
}
