import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../stage4.js",import.meta.url),"utf8");
const a=source.indexOf("const mentorNarratives="),b=source.indexOf("function reviewTone(",a);
const api=new Function("ev","add","today",source.slice(a,b)+";return {narrativePace,narrativeFor,trajectoryGrade,overallMentorEvent,mentorNarratives,mentorNarrativeAlternates};")({settings:{}},(d,n)=>{const x=new Date(d+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)},()=>"2026-12-03");
const row=(date,actual,capacity=400,rest=false,known=true)=>({date,actual,capacity,rest,known});
const prior=[row("2026-11-30",270),row("2026-12-01",270)],day=row("2026-12-02",90);
assert.equal(api.narrativePace(day,prior,true),"dropAfterPeak");
assert.notEqual(api.narrativePace(day,prior,false),"dropAfterPeak");
assert.equal(api.narrativePace({...day,capacity:100},prior,true),"contextDrop");
assert.equal(api.narrativePace({...day,rest:true},prior,true),"rest");
assert.equal(api.narrativePace({...day,known:false},prior,true),null);
assert.equal(api.narrativePace(day,[row("2026-12-03",300)],true),null);
const normal=[row("2026-11-27",120),row("2026-11-28",120),row("2026-11-29",120)];
assert.equal(api.narrativePace(row("2026-11-30",180),normal,true),"record");
assert.equal(api.narrativePace(row("2026-11-30",120),normal,true),"sustained");
const p={rigor:1},r={days:5,capacity:2000},load={kind:"growth",recent:r,prior:r};
assert.ok(api.trajectoryGrade(80,load,p).score>80);
assert.ok(api.trajectoryGrade(80,{...load,kind:"drop"},p).score<80);
assert.equal(api.trajectoryGrade(100,load,p).score,100);
assert.equal(api.trajectoryGrade(80,{...load,prior:{days:2,capacity:800}},p).score,80);
assert.equal(api.trajectoryGrade(80,{...load,prior:{days:5,capacity:400}},p).score,80);
assert.equal(api.trajectoryGrade(null,load,p).score,null);
assert.equal(api.trajectoryGrade(80,{...load,kind:"stable"},p).score,80);
for(const key of Object.keys(api.mentorNarratives)){
 const voices=["gentle","firm","strict","hard"];
 assert.equal(new Set(voices.map(v=>api.narrativeFor(key,v,day.date))).size,4,key+" distinct voices");
 for(const v of voices){
  assert.equal(api.narrativeFor(key,v,day.date),api.narrativeFor(key,v,day.date));
  if(api.mentorNarrativeAlternates[key])assert.notEqual(api.narrativeFor(key,v,day.date),api.narrativeFor(key,v,"2026-12-03"));
 }
}
assert.equal(api.overallMentorEvent({trajectory:{event:"improvingScore"}},null),"improvingScore");
assert.equal(api.overallMentorEvent({trajectory:{event:"decliningScore"}},null),"decliningScore");
assert.ok(source.includes('class="evo-daily-narrative"'));
assert.ok(source.includes('class="evo-mentor-facts"'));
assert.ok(source.includes('narrative:rating.narrative,narrativeEvent:rating.narrativeEvent'));
console.log("Narrativa: contexto, temporalidade, personalidades, ajuste e separação.");
