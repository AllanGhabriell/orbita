import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const script=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const store=new Map();
const elements=new Map();
const handlers={};
const makeElement=(id)=>{
  if(!elements.has(id))elements.set(id,{
    id,innerHTML:"",textContent:"",title:"",scrollTop:0,dataset:{},style:{},isConnected:true,
    classList:{add(){},remove(){},toggle(){}},setAttribute(){},removeAttribute(){},addEventListener(){},focus(){},
    querySelector(sel){return {addEventListener(){},focus(){}}}
  });
  return elements.get(id);
};
const doc={
  body:{dataset:{},classList:{toggle(){}}},
  getElementById:makeElement,
  querySelectorAll(){return[]},
  querySelector(selector){return selector.startsWith("meta")?{content:""}:null},
  addEventListener(type,handler){handlers[type]=handler}
};
const memory={
  getItem:(key)=>store.get(key)??null,
  setItem:(key,val)=>store.set(key,val)
};
const location={hash:"#inicio"};
const window={matchMedia(){return {matches:false}},addEventListener(){}};
let mockFields={};
class MockFormData {
  constructor(){this.fields=mockFields;}
  get(k){return this.fields[k]??null;}
  getAll(k){return Array.isArray(this.fields[k])?this.fields[k]:this.fields[k]==null?[]:[this.fields[k]];}
  has(k){return Object.hasOwn(this.fields,k);}
}
const localIso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const previousDate=new Date();previousDate.setDate(previousDate.getDate()-3);
store.set("orbita:stage1:v1",JSON.stringify({schema:1,firstAccess:localIso(previousDate),date:localIso(previousDate),settings:{theme:"dark",motion:true,weekStart:0},availability:{weekly:[null,null,null,null,null,null,null],overrides:{}},goals:[],primaryGoalId:null}));
let clockOffset=0, midnightCallback;const timers=new Map();let timerSeq=0;
class TestDate extends Date{constructor(...args){super(...(args.length?args:[Date.now()+clockOffset]));}static now(){return Date.now()+clockOffset;}}
vm.runInNewContext(script,{document:doc,localStorage:memory,window,location,history:{replaceState(_a,_b,h){location.hash=h}},FormData:MockFormData,crypto:{randomUUID:()=>String(Date.now())},requestAnimationFrame(){},setTimeout(fn,delay){midnightCallback??=fn;const id=++timerSeq;timers.set(id,{fn,delay});return id},clearTimeout(id){timers.delete(id)},console,Date:TestDate,Intl,structuredClone}, {filename:"app.js"});
const html=()=>makeElement("view").innerHTML;
assert.equal(JSON.parse(store.get("orbita:stage1:v1")).date,localIso(new Date()),"retomar o Órbita abre no dia atual, não na última data visitada");
assert.ok(script.includes('document.addEventListener("visibilitychange"'),"mudança do dia é observada ao voltar ao aplicativo");
const clickAction=(action,attributes={})=>{
  const target={dataset:{action,...attributes},closest(selector){return selector==="[data-action]"?this:null;}};
  handlers.click({target});
};
const navigate=(name)=>{
  const target={dataset:{nav:name},closest(selector){return selector==="[data-nav]"?this:null;}};
  handlers.click({target});
};
const submit=(id,fields)=>{
  mockFields=fields;
  handlers.submit({target:{id},preventDefault(){}});
};
assert.ok(html().includes("Primeiro, sua disponibilidade"),"primeiro acesso pede disponibilidade");
assert.ok(!html().includes("4h30"),"nunca cria uma estatística fictícia");
assert.equal(JSON.parse(store.get("orbita:stage1:v1")).goals.length,0);
assert.ok(!JSON.parse(store.get("orbita:stage1:v1")).availability.weekly.some(Boolean));

navigate("disponibilidade");
assert.ok(html().includes("Minha disponibilidade"));
submit("availability-form",{day:"1",exception:"no",mode:"slots",slotStart:["08:00","14:00"],slotEnd:["12:00","18:00"]});
let saved=JSON.parse(store.get("orbita:stage1:v1"));
assert.equal(saved.availability.weekly[1].slots.length,2);
assert.equal(saved.availability.weekly[1].mode,"slots");
submit("availability-form",{day:"-1",exception:"no",mode:"hours",hours:"8",copyDay:["2","3","4","5"]});
saved=JSON.parse(store.get("orbita:stage1:v1"));
assert.deepEqual(saved.availability.weekly.slice(2,6),Array.from({length:4},()=>({mode:"hours",hours:8})));
assert.equal(saved.availability.weekly[1].mode,"slots");
navigate("inicio");
assert.ok(!html().includes("Primeiro, sua disponibilidade"),"disponibilidade libera estrutura do início");

navigate("perfil");
submit("goal-form",{title:"Engenharia da Computação",description:"UFPB",area:"Estudos",deadline:"",primary:"on"});
saved=JSON.parse(store.get("orbita:stage1:v1"));
assert.equal(saved.goals.length,1);
assert.equal(saved.primaryGoalId,saved.goals[0].id);
navigate("inicio");
assert.ok(html().includes("Engenharia da Computação"),"objetivo principal aparece no início");
const pressArrow=(key,blocked=false)=>{handlers.keydown({key,target:{closest:()=>blocked?{}:null},preventDefault(){}});handlers.keyup({key});};
const core=window.OrbitaCore,initialDay=core.state.date;
pressArrow("ArrowLeft");assert.equal(core.state.date,core.addDays(initialDay,-1));
pressArrow("ArrowRight");assert.equal(core.state.date,initialDay);
pressArrow("ArrowLeft",true);assert.equal(core.state.date,initialDay,"campo de texto não muda a data");
makeElement("modal-host").innerHTML="modal";
pressArrow("ArrowLeft");assert.equal(core.state.date,initialDay,"modal bloqueia atalho");
makeElement("modal-host").innerHTML="";
navigate("perfil");pressArrow("ArrowRight");assert.equal(core.state.date,initialDay,"atalho exclusivo do Início");
navigate("inicio");
pressArrow("ArrowLeft");pressArrow("h");assert.equal(core.state.date,initialDay);
pressArrow("ArrowLeft");pressArrow("h",true);assert.equal(core.state.date,core.addDays(initialDay,-1));
pressArrow("h");assert.equal(core.state.date,initialDay);
navigate("configuracoes");pressArrow("h");assert.equal(makeElement("view").dataset.route,"configuracoes");
pressArrow("i",true);assert.equal(makeElement("view").dataset.route,"configuracoes");
makeElement("modal-host").innerHTML="modal";pressArrow("i");assert.equal(makeElement("view").dataset.route,"configuracoes");
makeElement("modal-host").innerHTML="";
assert.match(html(),/id="setting-visibility-controls"/);
handlers.change({target:{id:"setting-visibility-controls",value:"always"}});
assert.equal(doc.body.dataset.visibilityControls,"always");assert.equal(JSON.parse(store.get("orbita:stage1:v1")).settings.visibilityControls,"always");
handlers.change({target:{id:"setting-visibility-controls",value:"hover"}});
assert.equal(doc.body.dataset.visibilityControls,"hover");
pressArrow("i");assert.equal(makeElement("view").dataset.route,"inicio");
assert.match(core.dateNavigator(),/aria-current="date"><span class="date-label is-today"/);
assert.match(core.dateNavigator(),/title="Dia anterior \(←\)"/);
assert.match(core.dateNavigator(),/title="Escolher data · H: hoje"/);
const captured=[];makeElement("view").setPointerCapture=id=>captured.push({id,date:core.state.date});
const arrowEvent=(action)=>({pointerId:7,button:0,isPrimary:true,pointerType:"mouse",buttons:1,clientX:10,clientY:10,preventDefault(){},target:{closest:()=>({dataset:{action}})}});
const runDelay=delay=>{const pair=[...timers].find(([,v])=>v.delay===delay);assert.ok(pair,"timer "+delay);timers.delete(pair[0]);pair[1].fn();};
const pendingRepeat=()=>[...timers.values()].some(v=>v.delay===150||v.delay===300);
handlers.pointerdown(arrowEvent("nextDay"));assert.equal(core.state.date,core.addDays(initialDay,1),"primeiro passo imediato");
assert.equal(captured[0].date,initialDay,"captura antes de recriar os controles");
handlers.pointerup({pointerId:7});assert.ok(!pendingRepeat());
clickAction("nextDay");assert.equal(core.state.date,core.addDays(initialDay,1),"clique nativo não duplica");
assert.doesNotMatch(core.dateNavigator(),/is-today/);
handlers.pointerdown(arrowEvent("nextDay"));runDelay(300);runDelay(150);runDelay(150);
assert.equal(core.state.date,core.addDays(initialDay,5),"pressão longa avança repetidamente");
handlers.pointerup({pointerId:7});assert.ok(!pendingRepeat());
clickAction("nextDay");assert.equal(core.state.date,core.addDays(initialDay,5),"soltar não produz passo extra");
handlers.pointerdown(arrowEvent("prevDay"));runDelay(300);runDelay(150);
handlers.pointercancel({pointerId:7});assert.equal(core.state.date,core.addDays(initialDay,2));assert.ok(!pendingRepeat());
handlers.pointerdown(arrowEvent("prevDay"));runDelay(300);handlers.pointerup({pointerId:7});clickAction("prevDay");
assert.equal(core.state.date,initialDay);
core.state.date=core.addDays(core.state.firstAccess,1);core.render();
handlers.pointerdown(arrowEvent("prevDay"));assert.equal(core.state.date,core.state.firstAccess);assert.ok(!pendingRepeat());
handlers.pointerup({pointerId:7});clickAction("prevDay");
handlers.pointerdown(arrowEvent("nextDay"));handlers.pointerup({pointerId:7});clickAction("nextDay");
pressArrow("h");assert.equal(core.state.date,initialDay);
handlers.keydown({key:"ArrowRight",target:{closest:()=>null},preventDefault(){}});
assert.equal(core.state.date,core.addDays(initialDay,1),"tecla física avança imediatamente");
handlers.keydown({key:"ArrowRight",repeat:true,target:{closest:()=>null},preventDefault(){}});
assert.equal(core.state.date,core.addDays(initialDay,1),"repetição nativa não duplica");
runDelay(250);assert.equal(core.state.date,core.addDays(initialDay,2));
clockOffset=1100;runDelay(250);assert.ok([...timers.values()].some(v=>v.delay===150));
clockOffset=2100;runDelay(150);assert.ok([...timers.values()].some(v=>v.delay===100));
clockOffset=3100;runDelay(100);assert.ok([...timers.values()].some(v=>v.delay===67));
clockOffset=4100;runDelay(67);assert.ok([...timers.values()].some(v=>v.delay===45));
clockOffset=5100;runDelay(45);assert.ok([...timers.values()].some(v=>v.delay===33));
clockOffset=6100;runDelay(33);assert.ok([...timers.values()].some(v=>v.delay===25));
handlers.keyup({key:"ArrowRight"});assert.ok(![...timers.values()].some(v=>v.delay===25));clockOffset=0;
pressArrow("h");
navigate("configuracoes");handlers.keydown({key:"i",target:{closest:sel=>sel.includes("button")?{}:null},preventDefault(){}});assert.equal(makeElement("view").dataset.route,"inicio","botão comum em foco não bloqueia I");
handlers.pointerdown(arrowEvent("nextDay"));handlers.pointermove({pointerId:7,pointerType:"mouse",buttons:0});assert.ok(!pendingRepeat(),"mouse solto fora do controle interrompe repetição");
clickAction("nextDay");pressArrow("h");
handlers.pointerdown(arrowEvent("nextDay"));core.go("configuracoes");assert.ok(!pendingRepeat(),"mudança de rota interrompe repetição");
core.go("inicio");handlers.pointerdown(arrowEvent("prevDay"));handlers.pointerup({pointerId:7});clickAction("prevDay");
pressArrow("h");assert.equal(core.state.date,initialDay);
navigate("planejamento");
assert.ok(html().includes("VISÃO SEMANAL"));
navigate("configuracoes");
assert.ok(html().includes("Preferências"));
clickAction("goToday");

const beforeMidnight=window.OrbitaCore.today();
clockOffset=86400000;
midnightCallback();
assert.equal(window.OrbitaCore.state.date,window.OrbitaCore.addDays(beforeMidnight,1),"data muda sem interação na virada");
assert.match(core.dateNavigator(),/is-today/);
console.log("Etapa 1: 10 verificações de inicialização, armazenamento, disponibilidade, objetivos, calendário e navegação passaram.");

let mural=false,closeCalls=0;window.OrbitaStage8={togglePanel(){mural=!mural},dismissPanel(){if(!mural)return false;mural=false;closeCalls++;return true;}};core.go("inicio");pressArrow("l");assert.equal(mural,true);pressArrow("l");assert.equal(mural,false);pressArrow("l",true);assert.equal(mural,false);pressArrow("l");pressArrow("Escape");assert.equal(mural,false);assert.equal(closeCalls,1);

// Fixed navigation, without changing ordinary keyboard semantics.
for(const [key,dest] of [["1","inicio"],["2","planejamento"],["4","perfil"],["5","disponibilidade"],["6","configuracoes"]]){handlers.keydown({key,target:{closest:()=>null},preventDefault(){}});assert.equal(makeElement("view").dataset.route,dest);}
