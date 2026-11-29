import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const src=readFileSync(new URL("../stage4.js",import.meta.url),"utf8");
const code=src.slice(src.indexOf("function timeSeries(x)"),src.indexOf("function overviewPeriod(x)"));
const api=new Function("today","add","E","minutes",code+"return {timeSeries,studyTrendChart};")(()=> "2026-11-29",(d,n)=>{const x=new Date(d+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)},String,String);
const x={kind:"week",from:"2026-11-26",to:"2026-11-29",days:[{date:"2026-11-26",studyKnown:true,studyMin:120,studyPlannedMin:180},{date:"2026-11-28",studyKnown:false,studyMin:0,studyPlannedMin:90},{date:"2026-11-29",studyKnown:true,studyMin:0,studyPlannedMin:0}]};
assert.deepEqual(api.timeSeries(x).map(p=>[p.value,p.planned]),[[2,3],[null,null],[null,1.5],[0,0]]);
const html=api.studyTrendChart(x);assert.match(html,/orb-chart-line actual/);assert.match(html,/orb-chart-line planned/);assert.match(api.studyTrendChart({...x,days:[]}),/Sem registros de estudo neste período/);assert.doesNotMatch(api.studyTrendChart({...x,days:[]}),/orb-study-trend/);assert.match(html,/Realizado: 120/);assert.match(html,/Planejado: 180/);assert.match(html,/Realizado: Sem registro/);assert.match(html,/orb-chart-hit/);
assert.doesNotMatch(html,/NaN|Infinity/);
