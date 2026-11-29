
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../stage10.js",import.meta.url),"utf8");
const fixture=()=>{
 const state={firstAccess:"2026-11-22",date:"2026-11-28",planner:{entries:[{id:"h",title:"Rotina",type:"habit",createdAt:"2026-11-22T12:00:00Z"}],dayPauses:{}},evolution:{closed:{"2026-11-26":{reviewRating:{rate:70},activities:[]}}}};
 const parse=d=>new Date(d+"T12:00:00Z"),iso=d=>d.toISOString().slice(0,10),addDays=(d,n)=>iso(new Date(+parse(d)+n*86400000));
 let fails=false;
 const esc=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
 const C={state,today:()=>"2026-11-28",parse,iso,addDays,firstDayOfWeek:d=>addDays(d,-parse(d).getUTCDay()),dateLabel:d=>d,esc,attr:esc,hoursLabel:n=>n+"h",resolveAvailability:()=>({mode:"hours"}),save:()=>!fails,render(){}};
 const window={OrbitaCore:C,OrbitaStage2:{inspect:{allOn:d=>d==="2026-11-25"?[{id:"h",type:"habit",status:"done"}]:d==="2026-11-26"?[{id:"h",type:"habit",status:"notdone"}]:d==="2026-11-27"?[{id:"h",type:"habit",status:"pending"}]:[]}},OrbitaStage3:{inspect:{loadFor:()=>({studyPlanned:90,otherPlanned:30,available:480})}},OrbitaStage4:{inspect:{capture:d=>({date:d}),reviewTone:()=>({rate:60})}}};
 const document={addEventListener(){}};
 new Function("window","document",source)(window,document);
 return {api:window.OrbitaAgenda.inspect,decorate:window.OrbitaAgenda.decorate,state,fail:()=>{fails=true;}};
};
function checks(assert){
 const {api,decorate,state,fail}=fixture(),snapshot=JSON.stringify(state.evolution.closed);
 assert.equal(api.validScore(0),true);assert.equal(api.validScore(10),true);assert.equal(api.validScore(11),false);assert.equal(api.validScore(5.3),false);
 assert.throws(()=>api.put("2026-11-29",{score:8}));assert.throws(()=>api.put("2026-02-31",{note:"x"}));assert.throws(()=>api.put("2026-11-21",{note:"x"}));
 api.put("2026-11-26",{score:0,comment:"<script>"});assert.equal(api.record("2026-11-26").score,0);
 assert.equal(JSON.stringify(state.evolution.closed),snapshot);
 assert.match(api.comparison("2026-11-26"),/&lt;script&gt;/);assert.match(api.comparison("2026-11-26"),/Orientador <strong>7/);
 assert.equal(decorate("inicio","base"),"base");state.date="2026-11-26";assert.match(decorate("inicio","base"),/Avaliação do dia/);assert.equal(decorate("perfil","base"),"base");
 api.put("2026-11-26",{note:"ideia"});api.put("2026-11-26",{score:null});assert.equal(api.record("2026-11-26").note,"ideia");assert.equal(api.comparison("2026-11-26"),"");
 assert.equal(api.weekly("2026-11-28").length,7);assert.equal(api.weekly("2026-11-28")[0].study,90);
 assert.deepEqual(api.history("2026-11-28","habit")[0].dates.map(x=>x.status),["Concluída","Não realizada","Pendente"]);
 assert.match(decorate("planejamento","base"),/agenda-track/);assert.match(decorate("planejamento","base"),/Rotinas/);assert.doesNotMatch(decorate("planejamento","base"),/agenda-history/);
 assert.equal(api.periodTitle("2026-11-28","week"),"22–28 de novembro de 2026");
 assert.equal(api.stepDate("2026-11-30",1,"month"),"2026-12-30");
 assert.equal(api.stepDate("2026-01-31",1,"month"),"2026-02-28");
 const rows=[{id:"1",title:"Álgebra",type:"task",created:"2026-11-26",completed:"",occurrences:[]},{id:"2",title:"Física",type:"habit",created:"2026-11-22",completed:"2026-11-25",occurrences:[{date:"2026-11-25",status:"done"}]}];
 const s={q:"algebra",type:"all",sort:"recent",filter:"all",from:"",to:""};
 assert.equal(api.searchRecords(rows,s)[0].id,"1");
 assert.equal(api.searchRecords(rows,{...s,q:"",sort:"old"})[0].id,"2");
 assert.equal(api.searchRecords(rows,{...s,q:"",filter:"completed",from:"2026-11-25",to:"2026-11-25"})[0].id,"2");
 assert.equal(api.dayEvents("2026-11-22",rows).created[0].id,"2");
 assert.equal(api.dayEvents("2026-11-25",rows).completed[0].id,"2");
 assert.equal(api.setArchived("h",true),true);assert.equal(api.registry().find(r=>r.id==="h").archived,true);assert.equal(api.searchRecords(api.registry(),{...s,q:"",archive:"active"}).length,0);assert.equal(api.searchRecords(api.registry(),{...s,q:"",archive:"archived"}).length,1);assert.equal(api.setArchived("h",false),true);assert.equal(api.registry().find(r=>r.id==="h").archived,false);assert.equal(JSON.stringify(state.evolution.closed),snapshot);
 state.planner.entries.push({id:"t",type:"task",title:"Texto privado",date:"2026-11-24",createdAt:"2026-11-24T12:00:00Z",priority:"high",dueDate:"2026-11-25",estimatedMin:30});
 state.planner.records={"t@2026-11-25":{status:"notdone",actualMin:0}};
 assert.equal(api.erasureBlock("t"),"");
 const evidence=api.eraseEntry("t");assert.equal(evidence.records["2026-11-25"].status,"notdone");assert.equal(state.planner.entries.some(x=>x.id==="t"),false);assert.equal(JSON.stringify(state.planner).includes("Texto privado"),false);assert.equal(api.evidenceRows("2026-11-25")[0].status,"notdone");assert.equal(api.evidenceRows("2026-11-29").length,0);assert.equal(JSON.stringify(state.evolution.closed),snapshot);
 assert.equal(api.setRetention(1),false);assert.equal(api.setRetention(13),false);assert.equal(api.setRetention(2),true);assert.equal(api.retentionMonths(),2);assert.deepEqual(api.retentionCandidates(),[]);assert.equal(api.setRetention(0),true);
 state.planner.entries.push({id:"f",type:"focus",title:"Protegida",date:"2026-11-24"});state.evolution.closed["2026-11-26"].activities.push({id:"f",type:"focus",title:"Protegida"});assert.throws(()=>api.eraseEntry("f"));assert.equal(state.planner.entries.some(x=>x.id==="f"),true);state.evolution.closed["2026-11-26"].activities.pop();
 fail();assert.equal(api.setArchived("h",true),false);assert.equal(api.registry().find(r=>r.id==="h").archived,false);assert.throws(()=>api.put("2026-11-26",{note:"perdida"}));assert.equal(api.record("2026-11-26").note,"ideia");
}
checks(assert);
