import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../stage4.js",import.meta.url),"utf8");
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)+a.length));
const code=slice("function dailyCounts(","function hasCommitment(")+slice("function studyEvidence(","function habitKey(")+slice("function habitKey(","function studyTrend(")+slice("function recordedStudy(","function contextForDay(")+slice("function completeDay(","function restMessage(")+slice("function dailyModel(","function reviewTone(")+slice("function assessTasks(","function taskAssessment(")+slice("function studyCapacity(","function studyWindow(");
const profiles=new Function("return "+source.match(/const profiles=(\{[^\n]+\});/)[1])();
const run=new Function("snap","profile","taskRows","final","baseline",`
 const ev={visitedDays:{}},mentorTone=()=>profile.rigor>1.3?"hard":profile.rigor>1?"strict":profile.rigor<1?"gentle":"firm",cfg=()=>profile,clamp01=n=>Math.min(1,Math.max(0,n)),today=()=>"2026-12-03",closedRows=()=>[],
 add=(d,n)=>{const x=new Date(d+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)},
 elapsedDays=(a,b)=>Math.max(0,Math.round((new Date(b)-new Date(a))/86400000)),studyTrend=()=>({baseline}),taskHistory=()=>taskRows;
 ${code};return dailyModel(snap,final)`);
const snap={date:"2026-12-02",goal:{id:"goal"},availability:{mode:"hours"},availableMin:480,plan:{otherMin:0,studyMin:270,totalMin:270},result:{actualOtherMin:0,actualStudyMin:90},
 activities:[{id:"f",type:"focus",status:"done"},...Array.from({length:3},(_,i)=>({id:"h"+i,type:"habit",status:"pending"})),{id:"t",type:"task",status:"pending"}],
 studies:[{id:"s1",status:"done",actualMin:90,plannedMin:90,goalId:"goal"},...Array.from({length:2},(_,i)=>({id:"s"+(i+2),status:"pending",actualMin:null,plannedMin:90,goalId:"goal"}))]};
const tasks=[{id:"t",key:"t",date:snap.date,occurrence:snap.date,status:"pending",priority:"medium",dueDate:""}],clone=x=>JSON.parse(JSON.stringify(x));
const original=JSON.stringify(snap);
const grade=(s,p=profiles.strict,final=false,baseline={average:270},rows=tasks)=>run(s,p,rows,final,baseline).rate;
const grades=["gentle","firm","strict","hard"].map(k=>grade(snap,profiles[k]));
assert.ok(grades.every((v,i)=>!i||v<grades[i-1]),"rigor distinto nos quatro perfis");
assert.ok(grades[2]<80,"cenário com compromissos pendentes não recebe classificação muito boa");
assert.equal(grade(snap),grade(snap,profiles.strict,true),"encerramento e revisão não alteram critérios");
assert.ok(grade(snap,profiles.strict,false,null)<80,"sem histórico comparável não há crédito integral automático");
const cur={...clone(snap),date:"2026-12-03"};
const provisional=grade(cur,profiles.strict,false,null,[]);assert.ok(provisional>=95&&provisional<100,"pendências do dia aberto não são falhas; excelência fica reservada ao dia encerrado");
cur.studies[1].status="notdone";assert.ok(grade(cur,profiles.strict,false,null,[])<provisional,"falha explícita imediata");
const none={...clone(snap),activities:[],studies:[{status:"pending",plannedMin:90,actualMin:null}]};
assert.equal(grade(none,profiles.strict,false,null,[]),0);
none.date="2026-12-03";assert.equal(grade(none,profiles.strict,false,null,[]),null);
const rest={...none,date:"2026-12-02",pause:{kind:"planejado"},availability:{mode:"rest"}};
assert.equal(grade(rest,profiles.strict,false,null,[]),null,"descanso não é falha");
const corrected=clone(snap);corrected.studies.forEach(x=>{x.status="done";x.actualMin=90});corrected.activities.filter(x=>x.type==="habit").forEach(x=>x.status="done");
assert.equal(grade(corrected,profiles.strict,false,{average:270},[]),100);
assert.equal(grade(corrected),grade(corrected,profiles.strict,false,{average:270},[]),"secundária flexível preservada");
assert.ok(grade(corrected,profiles.strict,false,{average:270},[{...tasks[0],missDate:snap.date}])<100,"secundária explicitamente não realizada");
assert.equal(JSON.stringify(snap),original,"consulta não grava estados presumidos");
console.log("6.02: avaliação de dia encerrado, falhas explícitas, perfis, descanso e revisão sem mutação.");
