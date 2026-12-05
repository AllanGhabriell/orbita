import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../stage4.js",import.meta.url),"utf8");
const src="const ev={visitedDays:{}},today=()=>\"2026-12-03\";"+s.slice(s.indexOf("function recordedStudy("),s.indexOf("function contextForDay("))+s.slice(s.indexOf("function studyEvidence"),s.indexOf("function weightedScore"));
const {studyEvidence,studyCredit,actualGoalLinked}=new Function("studyCapacity","clamp01",src+"return {studyEvidence,studyCredit,actualGoalLinked};")(s=>s.cap,x=>Math.min(1,Math.max(0,x)));
const completed=Array.from({length:3},()=>({status:"done",actualMin:90,plannedMin:90,goalId:"main"}));
const trend={baseline:{average:300}},base={cap:384,goal:{id:"main"},studies:completed};
for(const extra of [{status:"pending",actualMin:null,plannedMin:90},{status:"notdone",actualMin:null,plannedMin:900},{status:"notdone",actualMin:0,plannedMin:90}]){
 const more={...base,studies:[...completed,extra]};
 assert.ok(studyCredit(more,trend,true)<studyCredit(base,trend,true),"compromisso sem cumprimento pesa após término");
 if(extra.status==="pending")assert.equal(studyCredit(more,trend,false),studyCredit(base,trend,false));
 else assert.ok(studyCredit(more,trend,false)<studyCredit(base,trend,false),"falha explícita pesa imediatamente");
 assert.equal(studyEvidence(more.studies).known,true);
}
assert.equal(studyCredit({...base,studies:completed.map(x=>({...x,plannedMin:720}))},trend,true),studyCredit(base,trend,true));
assert.ok(studyCredit({...base,studies:completed.slice(0,2)},trend,true)<studyCredit(base,trend,true));
assert.equal(studyCredit({cap:384,studies:[{status:"pending",actualMin:null,plannedMin:90}]},trend,true),0);
assert.equal(studyCredit({cap:384,studies:[{status:"pending",actualMin:null,plannedMin:90}]},trend,false),null);
assert.equal(studyCredit({cap:384,studies:[{status:"notdone",actualMin:null,plannedMin:90}]},trend,false),0);
assert.equal(studyCredit({cap:0,pause:{kind:"planejado"},studies:[{status:"pending",actualMin:null,plannedMin:90}]},trend,true),null);
assert.equal(studyCredit({cap:384,studies:[{status:"done",actualMin:null,plannedMin:90}]},trend,true),null);
assert.ok(studyCredit({cap:384,studies:[{status:"progress",actualMin:90,plannedMin:180}]},trend,true)>0);
assert.equal(studyCredit({...base,cap:120},trend,true),1);
assert.equal(studyCredit(base,trend,false),1);
assert.equal(actualGoalLinked(base),true);
assert.equal(actualGoalLinked({...base,studies:[{status:"pending",actualMin:null,goalId:"main"}]}),false);
assert.equal(studyEvidence([{status:"done",actualMin:0}]).known,true);
assert.equal(studyEvidence([{status:"done",actualMin:null}]).known,false);
