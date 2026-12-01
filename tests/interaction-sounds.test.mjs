import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source=fs.readFileSync(new URL("../stage7.js",import.meta.url),"utf8");
const baseTime=Date.parse("2026-11-04T12:00:00.000Z");
function harness(withAudio=false){
 let time=baseTime;
 const item={id:"math-1",date:"2026-11-04",plannedMin:90,status:"pending",actualMin:null,kind:"cycle",discipline:"Matemática",archived:false};
 const target={id:"physics-2",date:"2026-11-04",plannedMin:90,status:"pending",actualMin:null,kind:"supplement",discipline:"Física",archived:false};
 const items=[item,target];
 const state={settings:{motion:false},date:"2026-11-04",studies:{sessions:items,events:[]},evolution:{closed:{}}};
 let saved=0,notifications=[],lastModal="";
 const callbacks={},buffers=[],sources=[],intervals=[];
 class MockAudioContext{
  sampleRate=10000;destination={};
  resume(){return Promise.resolve();}
  createBuffer(_channels,length,rate){const samples=new Float32Array(length);const b={length,rate,samples,getChannelData:()=>samples};buffers.push(b);return b;}
  createBufferSource(){const n={connect(){},disconnect(){},start(){},stop(){this.stopped=true;}};sources.push(n);return n;}
  createGain(){return {gain:{value:0},connect(){},disconnect(){}};}
 }
 class ClockDate extends Date{constructor(...args){super(...(args.length?args:[time]));}static now(){return time;}}
 const alarmHost={innerHTML:"",hidden:true};
 const fakeDocument={
  title:"Órbita",hidden:false,
  addEventListener(type,fn,capture){(callbacks[type]||=[]).push({fn,capture});},
  getElementById(id){return id==="s7-alarm-host"?alarmHost:null;},
  querySelector(){return null;},
  body:{classList:{add(){},remove(){}},offsetWidth:10}
 };
 const ctx={
  Date:ClockDate,console,
  window:{
   OrbitaCore:{
    state,esc:x=>String(x),attr:x=>String(x),today:()=> "2026-11-04",
    save(){saved++;},render(){},notify:x=>notifications.push(x),
    openModal(title,html){lastModal=html;},closeModal(){lastModal="";},settings:{},confirm:()=>true,
   },
   OrbitaStage3:{inspect:{
    session:id=>items.find(x=>x.id===id)||null,
    model:state.studies,
    setSessionStatus(id,status,min){assert.equal(id,item.id);item.status=status;item.actualMin=min;},
   }},
   OrbitaStage4:{inspect:{isClosed:date=>!!state.evolution.closed[date]}},
   addEventListener(){},
   matchMedia:()=>({matches:false}),
   confirm:()=>true,
   isSecureContext:true,
  },
  document:fakeDocument,
  setInterval(fn,delay){intervals.push({fn,delay});return intervals.length;},
  clearInterval(){},
  setTimeout(){return 1;},
  clearTimeout(){},
  Notification:{permission:"default"},
 };
 if(withAudio)ctx.window.AudioContext=MockAudioContext;
 vm.runInNewContext(source,ctx,{filename:"stage7.js"});
 const stage=ctx.window.OrbitaStage7.inspect;
 stage.model.settings.autoPauseMinutes=0; // Histórico legado: testes anteriores não simulam ações a cada bloco.
 return {state,item,target,stage,buffers,sources,intervals,decorate:ctx.window.OrbitaStage7.decorate,callbacks,notifications,alarmHost,setTime:ms=>time=baseTime+ms, get saved(){return saved},get modal(){return lastModal}};
}

test("preferências independentes, efeitos limitados e prioridade do alarme",()=>{
 const h=harness(true),s=h.stage,q=s.model.settings;
 assert.equal(s.effectAllowed("start"),false);
 assert.equal(s.effectAllowed("write"),true);
 q.interactionSounds=true;
 assert.equal(s.effectAllowed("start"),true);
 q.interactionTimer=false;assert.equal(s.effectAllowed("start"),false);
 q.interactionTimer=true;q.diaryWrite=false;
 assert.equal(s.effectAllowed("write"),false);assert.equal(s.effectAllowed("erase"),true);
 q.diaryWrite=true;q.diaryVolume=0;assert.equal(s.effectAllowed("erase"),false);
 q.diaryVolume=25;assert.equal(s.playEffect("write"),true);
 const count=h.sources.length;assert.ok(count>0);
 assert.equal(s.playEffect("write"),false);assert.equal(h.sources.length,count);
 h.setTime(150);assert.equal(s.playEffect("erase"),true);assert.equal(h.sources[0].stopped,true);
 s.stopDiaryEffect();assert.equal(h.sources.at(-1).stopped,true);
 s.start("math-1");assert.equal(h.state.timing.active.phase,"running");
 s.alertUser("Meta","finish");assert.equal(s.effectAllowed("write"),false);
 assert.equal(s.effectAllowed("start",true),false);
 s.dismissAlarm();assert.equal(s.effectAllowed("write"),true);
 q.diarySounds=false;assert.equal(s.effectAllowed("page"),false);assert.equal(s.effectAllowed("page",true),true);
});

test("intervenção Implacável é exclusiva, respeita pausa e não repete alerta",()=>{
 const h=harness(),s=h.stage,q=s.model.settings;
 h.state.evolution.settings={strictness:"firm"};
 s.start("math-1");h.setTime(10*60000);
 assert.equal(s.hardPauseEligible(s.model.records["math-1"]),false);
 h.state.evolution.settings.strictness="hard";
 assert.equal(s.hardPauseEligible(s.model.records["math-1"]),true);
 assert.equal(s.hardPauseEligible(s.model.records["math-1"],"scheduled"),false);
 s.pause("rest",true);assert.equal(s.model.active.phase,"paused");
 assert.ok(h.modal.includes("Seu cronômetro já está pausado"));
 assert.equal(s.model.records["math-1"].studyMs,10*60000);
 h.setTime(20*60000);assert.equal(s.hardPauseTick(s.model.active,s.model.records["math-1"]),false);
 h.setTime(25*60000);assert.equal(s.hardPauseTick(s.model.active,s.model.records["math-1"]),true);
 assert.equal(s.hardPauseTick(s.model.active,s.model.records["math-1"]),false);
 assert.ok(h.notifications.some(n=>n.includes("É GUERRA")));
 s.resume();assert.equal(s.model.active.phase,"running");
 h.state.evolution.settings.mentorEnabled=false;
 assert.equal(s.hardPauseEligible(s.model.records["math-1"]),false);
});
