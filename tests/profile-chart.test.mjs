import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const src=readFileSync(new URL("../stage4.js",import.meta.url),"utf8");
const code=src.slice(src.indexOf("function timeSeries(x)"),src.indexOf("function overviewPeriod(x)"));
const api=new Function("today","add","E","minutes",code+"return {timeSeries,studyTrendChart,studyCurvePaths};")(()=> "2026-11-29",(d,n)=>{const x=new Date(d+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)},String,String);
const x={kind:"week",from:"2026-11-26",to:"2026-11-29",days:[{date:"2026-11-26",studyKnown:true,studyMin:120,studyPlannedMin:180},{date:"2026-11-28",studyKnown:false,studyMin:0,studyPlannedMin:90},{date:"2026-11-29",studyKnown:true,studyMin:0,studyPlannedMin:0}]};
assert.deepEqual(api.timeSeries(x).map(p=>[p.value,p.planned]),[[2,3],[null,null],[null,1.5],[0,0]]);
const primary=api.studyTrendChart(x);assert.doesNotMatch(primary,/Planejado|orb-chart-line planned/);assert.match(primary,/orb-chart-line actual/);assert.match(api.studyTrendChart({...x,days:[{date:"2026-11-28",studyKnown:false,studyPlannedMin:90}]}),/Sem registros de estudo/);const html=api.studyTrendChart(x,true);assert.match(html,/orb-chart-line actual/);assert.match(html,/orb-chart-line planned/);assert.match(api.studyTrendChart({...x,days:[]}),/Sem registros de estudo neste período/);assert.doesNotMatch(api.studyTrendChart({...x,days:[]}),/orb-study-trend/);assert.match(html,/Realizado: 120/);assert.match(html,/Planejado: 180/);assert.match(html,/Realizado: Sem registro/);assert.match(html,/orb-chart-hit/);
assert.doesNotMatch(html,/NaN|Infinity/);

const curve=(values)=>api.studyCurvePaths(values.map(value=>({value})),"value",i=>i*30,v=>100-v*10);
assert.deepEqual(curve([]),{path:"",bridge:""});
assert.deepEqual(curve([null,4,null]),{path:"M30.00 60.00",bridge:""});
assert.deepEqual(curve([null,1,null,3,null]),{path:"M30.00 90.00M90.00 70.00",bridge:"M30.00 90.00C50.00 83.33 70.00 76.67 90.00 70.00"});
assert.match(curve([1,3,2,2]).path,/^M0\.00 90\.00C/);
assert.equal(curve([1,3,2,2]).bridge,"");
assert.match(curve([0,0]).path,/C10\.00 100\.00 20\.00 100\.00 30\.00 100\.00/);
assert.match(html,/orb-chart-bridge actual/);
assert.match(html,/orb-chart-bridge planned/);
assert.equal((html.match(/class="orb-chart-point actual"/g)||[]).length,2);
assert.equal((html.match(/class="orb-chart-point planned"/g)||[]).length,3);
assert.match(html,/Realizado: Sem registro/);
assert.match(html,/não representam horas registradas/);
// Controls are bounded by the two endpoints, including sharp peaks and unequal gaps.
for(const values of [[0,9,1,4],[3,null,null,8,0],[8,1,null,7,3],[2,2,2],[0,10,0]]){
 const c=curve(values),nodes=values.flatMap((v,i)=>v===null?[]:[{x:i*30,y:100-v*10}]);
 for(const m of (c.path+" "+c.bridge).matchAll(/C([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+)/g)){
  const end=nodes.findIndex(n=>n.x===Number(m[5])),a=nodes[end-1],b=nodes[end],lo=Math.min(a.y,b.y),hi=Math.max(a.y,b.y);
  assert.ok(Number(m[2])>=lo&&Number(m[2])<=hi&&Number(m[4])>=lo&&Number(m[4])<=hi);
  assert.ok(Number(m[1])>a.x&&Number(m[3])<b.x&&Number(m[1])<Number(m[3]));
 }
}
