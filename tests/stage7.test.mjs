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
test("correção principal usa totais da sessão mesmo com pausa atual de dois segundos",()=>{
 const h=harness();
 h.stage.start("math-1");
 h.setTime(416*60000+33000);
 h.stage.pause("rest");
 h.setTime(417*60000+55000);
 h.stage.correctModal();
 assert.match(h.modal,/totais de toda a sessão/);
 assert.match(h.modal,/name="studyMinutes"/);
 assert.match(h.modal,/name="restMinutes"/);
 assert.doesNotMatch(h.modal,/name="studySec"|name="restSec"/,"sem campo de segundos");
 assert.ok(!h.modal.includes('max="1" step="1"'),"não limitar estudo a apenas um minuto da pausa");
 h.stage.correctSessionTotals(90,1,"paused");
 const r=h.state.timing.records["math-1"];
 assert.equal(r.studyMs,90*60000);
 assert.equal(r.pauseMs,60000);
 assert.ok(r.unaccountedMs>300*60000,"horas excedentes não viram descanso");
 assert.equal(h.state.timing.active.phase,"paused");
 assert.equal(r.corrections.at(-1).type,"session_totals_corrected");
 assert.throws(()=>h.stage.finish(false),/Meta atingida/);
 h.stage.finish(true);
 assert.equal(h.item.actualMin,90,"tempo total corrigido é salvo na sessão");
});
test("correção de totais em estudo ativo preserva tempos e permite desfazer",()=>{
 const h=harness();h.stage.start("math-1");h.setTime(120*60000);
 h.stage.correctSessionTotals(90,0,"running");
 let r=h.state.timing.records["math-1"];
 assert.equal(r.studyMs,90*60000);
 assert.equal(r.unaccountedMs,30*60000);
 assert.equal(h.stage.studyMs(r),90*60000);
 h.setTime(120*60000+30000);
 assert.equal(h.stage.studyMs(r),90*60000+30000,"a contagem prossegue normalmente");
 h.stage.undo();
 r=h.state.timing.records["math-1"];
 assert.equal(h.stage.studyMs(r),120*60000,"desfazer restaura contagem registrada");
 assert.equal(r.unaccountedMs||0,0);
});
test("correção de totais impede inventar tempo superior ao registrado",()=>{
 const h=harness();h.stage.start("math-1");h.setTime(10*60000);
 assert.throws(()=>h.stage.correctSessionTotals(90,0,"running"),/ultrapassam/);
 assert.equal(h.stage.studyMs(h.state.timing.records["math-1"]),10*60000);
});
test("sem cliques durante a meta de 90 minutos jamais interrompe o estudo",()=>{
 const h=harness();h.stage.model.settings.autoPauseMinutes=10;
 h.stage.start("math-1");
 h.setTime(30*60000);h.stage.tick();
 assert.equal(h.stage.model.active.phase,"running");
 h.setTime(89*60000);h.stage.tick();
 assert.equal(h.stage.model.active.phase,"running","estudar no caderno não exige clicar no aplicativo");
 assert.equal(h.stage.studyMs(h.stage.model.records["math-1"]),89*60000);
 h.setTime(90*60000);h.stage.tick();
 assert.equal(h.stage.model.active.phase,"running","atingir a meta não pausa automaticamente");
 assert.equal(h.stage.model.records["math-1"].goalNotified,true,"atingir a meta aciona o aviso");
});
test("após a meta há dez minutos de tolerância antes de interromper o excedente",()=>{
 const h=harness();h.stage.model.settings.autoPauseMinutes=10;
 h.stage.start("math-1");
 h.setTime(99*60000);h.stage.tick();
 assert.equal(h.stage.model.active.phase,"running");
 h.setTime(101*60000);h.stage.tick();
 const r=h.stage.model.records["math-1"];
 assert.equal(h.stage.model.active.phase,"idle");
 assert.equal(h.stage.studyMs(r),100*60000,"90 minutos protegidos mais dez de tolerância");
 assert.equal(h.stage.pauseMs(r),0,"tempo ausente não é descanso");
 h.setTime(8*3600000);h.stage.tick();
 assert.equal(h.stage.studyMs(r),100*60000,"o restante das oito horas não é contado");
 h.stage.resumeIdle();
 assert.equal(r.unaccountedMs,8*3600000-100*60000);
 assert.equal(h.stage.model.active.phase,"running");
 assert.equal(r.overtimeConfirmed,true,"retomar indica escolha consciente de continuar");
 h.setTime(8*3600000+40*60000);h.stage.tick();
 assert.equal(h.stage.model.active.phase,"running","não interrompe novamente a continuação confirmada");
});
test("Continuar estudando após alarme libera extensão sem exigir novos cliques",()=>{
 const h=harness();h.stage.model.settings.autoPauseMinutes=10;
 h.stage.start("math-1");
 h.setTime(90*60000);h.stage.tick();
 h.stage.confirmOvertime();
 assert.equal(h.stage.model.records["math-1"].overtimeConfirmed,true);
 h.setTime(4*3600000);h.stage.tick();
 assert.equal(h.stage.model.active.phase,"running");
 assert.equal(h.stage.studyMs(h.stage.model.records["math-1"]),4*3600000);
});
test("a interação depois da meta renova tolerância, sem vigiar o período protegido",()=>{
 const h=harness();h.stage.model.settings.autoPauseMinutes=10;
 h.stage.start("math-1");
 h.setTime(92*60000);h.stage.tick();
 h.stage.noteActivity();
 h.setTime(101*60000);h.stage.tick();
 assert.equal(h.stage.model.active.phase,"running","interação após meta renova tolerância");
 h.setTime(103*60000);h.stage.tick();
 assert.equal(h.stage.model.active.phase,"idle");
 assert.equal(h.stage.studyMs(h.stage.model.records["math-1"]),102*60000);
});
test("clique após muitas horas não valida retroativamente o tempo excedente",()=>{
 const h=harness();h.stage.model.settings.autoPauseMinutes=5;
 h.stage.start("math-1");
 h.setTime(8*3600000);h.stage.noteActivity();
 assert.equal(h.stage.model.active.phase,"idle");
 assert.equal(h.stage.studyMs(h.stage.model.records["math-1"]),95*60000);
});
test("pausa manual durante a meta continua funcionando sem proteção indevida",()=>{
 const h=harness();h.stage.model.settings.autoPauseMinutes=10;
 h.stage.start("math-1");
 h.setTime(40*60000);h.stage.pause();
 h.setTime(120*60000);h.stage.tick();
 assert.equal(h.stage.model.active.phase,"paused","descanso manual não é interrupção automática");
 assert.equal(h.stage.studyMs(h.stage.model.records["math-1"]),40*60000);
 h.stage.resume();
 h.setTime(170*60000);h.stage.tick();
 assert.equal(h.stage.model.active.phase,"running","restam 50 min de estudo protegido");
});
test("cronômetro conta estudo e pausas separadamente; término não avança automaticamente",()=>{
 const h=harness();
 h.stage.start("math-1");
 h.setTime(30*60000);
 h.stage.pause("preparation");
 assert.equal(h.stage.studyMs(h.state.timing.records["math-1"]),30*60000);
 h.setTime(36*60000);
 h.stage.resume();
 h.setTime(96*60000);
 assert.equal(h.stage.studyMs(h.state.timing.records["math-1"]),90*60000);
 assert.equal(h.stage.pauseMs(h.state.timing.records["math-1"]),6*60000);
 assert.equal(h.item.status,"progress");
 h.stage.finish(true);
 assert.equal(h.item.status,"done");
 assert.equal(h.item.actualMin,90);
 assert.equal(h.state.timing.active,null);
 const m=h.stage.metrics();
 assert.equal(m.studyMs,90*60000);
 assert.equal(m.pauseMs,6*60000);
 assert.equal(m.preparationMs,6*60000);
 assert.equal(h.state.timing.records["math-1"].pauses.length,1);
});
test("correção simples separa descanso real do estudo e mantém auditoria",()=>{
 const h=harness();
 h.stage.start("math-1");
 h.setTime(60*60000);h.stage.pause("rest");
 h.setTime(70*60000);
 h.stage.correctRestMinutes(2,0);
 const r=h.state.timing.records["math-1"];
 assert.equal(r.studyMs,68*60000);
 assert.equal(r.pauseMs,2*60000);
 assert.equal(h.state.timing.active.phase,"running");
 assert.equal(r.pauses.at(-1).endedAt-r.pauses.at(-1).startedAt,2*60000);
 assert.equal(r.corrections.at(-1).type,"simplified_rest");
 assert.equal(r.corrections.at(-1).studyAddedMs,8*60000);
 h.setTime(75*60000);
 assert.equal(h.stage.studyMs(r),73*60000,"contagem continua depois do ajuste");
 h.stage.finish(false);
 assert.equal(h.item.actualMin,73);
});
test("ajuste simples não permite descanso maior que a pausa atual",()=>{
 const h=harness();
 h.stage.start("math-1");h.setTime(10*60000);h.stage.pause();
 h.setTime(13*60000);
 assert.throws(()=>h.stage.correctRestMinutes(4,0),/não pode ultrapassar/);
 assert.equal(h.state.timing.active.phase,"paused");
 assert.equal(h.stage.pauseMs(h.state.timing.records["math-1"]),3*60000);
});
test("redistribuir estudo ativo entre estudo descanso e tempo desconsiderado",()=>{
 const h=harness();
 h.stage.start("math-1");
 h.setTime(40*60000);
 h.stage.reallocateCurrent(15,0,10,0,"running");
 const r=h.state.timing.records["math-1"];
 assert.equal(r.studyMs,15*60000);
 assert.equal(r.pauseMs,10*60000);
 assert.equal(r.unaccountedMs,15*60000);
 assert.equal(h.state.timing.active.phase,"running");
 assert.equal(r.corrections.at(-1).type,"time_reallocated");
 h.setTime(50*60000);
 assert.equal(h.stage.studyMs(r),25*60000);
 h.stage.finish(false);
 assert.equal(h.item.actualMin,25,"registro final considera somente estudo real");
});
test("redistribuir pausa preserva histórico e estado pausado",()=>{
 const h=harness();h.stage.start("math-1");h.setTime(20*60000);
 h.stage.pause("rest");h.setTime(30*60000);
 h.stage.reallocateCurrent(6,0,2,0,"paused");
 const r=h.state.timing.records["math-1"];
 assert.equal(r.studyMs,26*60000);
 assert.equal(r.pauseMs,2*60000);
 assert.equal(r.unaccountedMs,2*60000);
 assert.equal(h.state.timing.active.phase,"paused");
 assert.equal(r.pauses.length,2,"pausa original corrigida e nova pausa aberta");
 h.setTime(32*60000);
 assert.equal(h.stage.pauseMs(r),4*60000);
});
test("não aceita redistribuir mais tempo que o registrado e permite desfazer",()=>{
 const h=harness();h.stage.start("math-1");h.setTime(10*60000);
 assert.throws(()=>h.stage.reallocateCurrent(11,0,0,0,"running"),/ultrapassar/);
 assert.equal(h.stage.model.records["math-1"].studyMs,0);
 h.stage.reallocateCurrent(5,0,2,0,"running");
 assert.equal(h.stage.model.records["math-1"].unaccountedMs,3*60000);
 h.stage.undo();
 assert.equal(h.stage.model.records["math-1"].unaccountedMs||0,0);
 assert.equal(h.stage.studyMs(h.stage.model.records["math-1"]),10*60000);
});
test("alarme silencia após 15 minutos sem ação sem alterar sessão",()=>{
 const h=harness();
 h.stage.start("math-1");
 h.stage.alertUser("Alarme prolongado","finish");
 assert.equal(h.stage.model.alarm.silenced,false);
 h.setTime(14*60000);
 assert.equal(h.stage.autoSilenceAlarm(),false);
 h.setTime(16*60000);
 assert.equal(h.stage.autoSilenceAlarm(),true);
 assert.equal(h.stage.model.alarm.silenced,true);
 assert.equal(h.stage.model.active.phase,"running");
 assert.equal(h.stage.studyMs(h.stage.model.records["math-1"]),16*60000);
});
test("interação adia desligamento do som e opção configurável modifica prazo",()=>{
 const h=harness();h.stage.start("math-1");h.stage.alertUser("Alarme","finish");
 h.setTime(12*60000);h.stage.noteActivity();
 h.setTime(20*60000);assert.equal(h.stage.autoSilenceAlarm(),false);
 h.setTime(28*60000);assert.equal(h.stage.autoSilenceAlarm(),true);
 const second=harness();second.stage.model.settings.alarmIdleMinutes=5;
 second.stage.start("math-1");second.stage.alertUser("Alarme","finish");
 second.setTime(6*60000);
 assert.equal(second.stage.autoSilenceAlarm(),true);
});
test("correção do horário de retomada preserva trilha de auditoria",()=>{
 const h=harness();
 h.stage.start("math-1");
 h.setTime(20*60000);
 h.stage.pause("rest");
 h.setTime(35*60000);
 h.stage.correction(baseTime+30*60000);
 h.setTime(40*60000);
 h.stage.finish(false);
 const r=h.state.timing.records["math-1"];
 assert.equal(r.studyMs,30*60000);
 assert.equal(r.pauseMs,10*60000);
 assert.equal(r.corrections.length,1);
 assert.equal(r.corrections[0].type,"resume");
 assert.equal(h.item.status,"progress");
 assert.equal(h.item.actualMin,30);
});
test("dia encerrado impede iniciar, sem produzir sessão falsa",()=>{
 const h=harness();
 h.state.evolution.closed["2026-11-04"]={confirmed:"2026-11-04"};
 assert.throws(()=>h.stage.start("math-1"),/finalizado/);
 assert.equal(h.state.timing.active,null);
 assert.equal(h.item.status,"pending");
});
test("finalizar como não realizada só é permitido sem estudo efetivo",()=>{
 const h=harness();h.stage.start("math-1");
 h.stage.finishChoices();
 assert.match(h.modal,/data-s7="finishNotDone"/,"modal oferece não realizada somente sem tempo");
 h.stage.finishAsNotDone();
 assert.equal(h.item.status,"notdone");
 assert.equal(h.item.actualMin,null);
 assert.equal(h.state.timing.active,null);
 assert.equal(h.state.timing.records["math-1"],undefined);
 const other=harness();other.stage.start("math-1");other.setTime(2*60000);
 assert.throws(()=>other.stage.finishAsNotDone(),/estudo registrado/i);
 assert.equal(other.item.status,"progress");
});
test("timer 5.15 exibe ações estáveis e menu de pausas",()=>{
 const h=harness();h.stage.start("math-1");
 const html=h.decorate("inicio",'<div class="study-daily-summary"></div><!--s7-study-timer-->');
 assert.match(html,/s7-primary-actions/);
 const collapsed=h.decorate("inicio",'<!--s7-study-timer--><div data-home-queue></div>');
 assert.match(collapsed,/s7-timer/);
 assert.match(collapsed,/s7-primary-actions/);
 assert.doesNotMatch(collapsed,/study-daily-summary/);
 assert.match(html,/data-s7="finishChoices"/);
 assert.match(html,/s7-more/);
 assert.equal((html.match(/data-s7="correct"/g)||[]).length,1,"corrigir tempo aparece somente uma vez");
 assert.equal((html.match(/data-s7="pause" data-kind="rest" data-s7-context/g)||[]).length,1);
 assert.match(html,/data-s7-menu="pause"/);
 assert.match(html,/data-s7="togglePauseSound"/);
 assert.equal((html.match(/data-s7="finishChoices"/g)||[]).length,1);
 assert.equal((html.match(/data-s7="partial"/g)||[]).length,1,"parcial aparece apenas nas opções secundárias");
 h.stage.finishChoices();
 assert.match(h.modal,/Concluir sessão/);
 assert.match(h.modal,/Encerrar parcial/);
 assert.match(h.modal,/data-s7="finish"/);
 assert.match(h.modal,/data-s7="partial"/);
});
test("lembrete durante pausa é opcional e não modifica os minutos estudados",()=>{
 const h=harness();
 assert.equal(h.stage.model.settings.pauseReminderMode,"off","desativado por padrão");
 h.stage.model.settings.pauseReminderMode="interval";
 h.stage.start("math-1");h.setTime(10*60000);h.stage.pause("rest");
 const savedStudy=h.state.timing.records["math-1"].studyMs;
 assert.equal(savedStudy,10*60000);
 assert.equal(h.state.timing.active.phase,"paused");
 assert.match(h.decorate("inicio",'<div class="study-daily-summary"></div><!--s7-study-timer-->'),/aria-pressed="true"/);
 h.stage.silencePauseReminder();
 assert.equal(h.state.timing.active.pauseSoundSilenced,true);
 assert.match(h.decorate("inicio",'<div class="study-daily-summary"></div><!--s7-study-timer-->'),/aria-pressed="false"/);
 h.stage.resume();
 assert.equal(h.state.timing.records["math-1"].studyMs,savedStudy,"silenciar não altera estudo");
 assert.equal(h.state.timing.active.phase,"running");
 assert.match(source,/s7-setting-pauseReminderMode/);
 assert.match(source,/continuous.*interval/s);
});
test("botão manual produz um apito de cinco em cinco segundos sem mudar os outros modos",()=>{
 const h=harness(true);
 h.stage.start("math-1");h.setTime(10*60000);h.stage.pause("rest");
 h.stage.togglePauseSound();
 assert.equal(h.stage.model.settings.pauseReminderMode,"manual");
 const buffer=h.buffers.at(-1);
 assert.equal(buffer.length/buffer.rate,5);
 assert.ok(buffer.samples.slice(0,1600).some(x=>x!==0),"primeiro apito audível");
 assert.ok(buffer.samples.slice(1600).every(x=>x===0),"silêncio entre os apitos");
 const source=h.sources.at(-1);assert.equal(source.loop,true);
 h.stage.togglePauseSound();assert.equal(source.stopped,true);assert.equal(h.stage.model.settings.pauseReminderMode,"off");
 h.stage.model.settings.pauseReminderMode="continuous";h.stage.startPauseReminder();
 assert.equal(h.buffers.at(-1).length/h.buffers.at(-1).rate,1.5,"modo contínuo anterior preservado");
 h.stage.model.settings.pauseReminderMode="interval";h.stage.startPauseReminder();
 assert.equal(h.intervals.at(-1).delay,20000,"modo configurado de 20 segundos preservado");
 h.stage.resume();assert.equal(h.item.status,"progress");assert.equal(h.state.timing.records["math-1"].studyMs,600000);
});
test("interface possui indicadores e alertas configuráveis",()=>{
 const h=harness();
 assert.equal(h.stage.model.settings.mode,"continuous");
 assert.match(source,/Pausado/);
 assert.match(source,/Em estudo/);
 assert.doesNotMatch(source,/NENHUM ESTUDO ATIVO/,"não deve existir a faixa de inatividade");
 assert.match(source,/pauseMinutes/);
 assert.match(source,/upload\(/);
 assert.match(source,/data-s7="correct"/);
});

test("pausas podem ser editadas, excluídas e restauradas sem criar estudo fictício",()=>{
 const h=harness();
 h.stage.start("math-1");h.setTime(20*60000);
 h.stage.pause("rest");h.setTime(25*60000);
 h.stage.resume();h.setTime(35*60000);h.stage.finish(false);
 const r=h.state.timing.records["math-1"];
 assert.equal(r.studyMs,30*60000);
 assert.equal(r.pauseMs,5*60000);
 h.stage.editPause("math-1",0,baseTime+20*60000,baseTime+22*60000,"preparation");
 assert.equal(r.pauseMs,2*60000);
 h.stage.deletePause("math-1",0);
 assert.equal(r.pauseMs,0);
 assert.equal(r.studyMs,30*60000);
 assert.equal(r.pauses.length,0);
 h.stage.undo();
 assert.equal(h.state.timing.records["math-1"].pauseMs,2*60000);
 assert.equal(h.state.timing.records["math-1"].pauses.length,1);
 h.stage.clearPauses("math-1");
 assert.equal(h.state.timing.records["math-1"].pauseMs,0);
 assert.equal(h.state.timing.records["math-1"].studyMs,30*60000);
});
test("zerar, descartar e desfazer preservam o planejamento",()=>{
 const h=harness();
 h.stage.start("math-1");h.setTime(20*60000);h.stage.finish(false);
 assert.equal(h.item.actualMin,20);
 h.stage.resetTimer("math-1");
 assert.equal(h.state.timing.records["math-1"].studyMs,0);
 assert.equal(h.item.actualMin,null);
 assert.equal(h.item.status,"progress");
 h.stage.undo();
 assert.equal(h.state.timing.records["math-1"].studyMs,20*60000);
 assert.equal(h.item.actualMin,20);
 h.stage.discardTimer("math-1");
 assert.equal(h.state.timing.records["math-1"],undefined);
 assert.equal(h.item.status,"pending","descarte devolve ao planejamento quando o timer foi o único início");
 h.stage.undo();
 assert.equal(h.item.actualMin,20);
 assert.equal(h.state.timing.records["math-1"].studyMs,20*60000);
});
test("dividir e transferir não duplicam o tempo nem apagam conclusão",()=>{
 const h=harness();
 h.stage.start("math-1");h.setTime(30*60000);h.stage.finish(false);
 h.stage.moveRecord("math-1","physics-2",true,10);
 assert.equal(h.state.timing.records["math-1"].studyMs,20*60000);
 assert.equal(h.state.timing.records["physics-2"].studyMs,10*60000);
 assert.equal(h.item.actualMin+h.target.actualMin,30);
 assert.equal(h.target.status,"pending");
 h.stage.undo();
 assert.equal(h.state.timing.records["math-1"].studyMs,30*60000);
 assert.equal(h.state.timing.records["physics-2"],undefined);
 h.stage.moveRecord("math-1","physics-2",false);
 assert.equal(h.state.timing.records["math-1"],undefined);
 assert.equal(h.state.timing.records["physics-2"].studyMs,30*60000);
 assert.equal(h.item.actualMin,null);
 assert.equal(h.target.actualMin,30);
});

test("pausa atual pode ser zerada sem estudar ou cancelada com confirmação",()=>{
 const h=harness();
 h.stage.start("math-1");
 h.setTime(10*60000);h.stage.pause("rest");
 h.setTime(15*60000);h.stage.resetCurrentPause();
 assert.equal(h.state.timing.records["math-1"].studyMs,10*60000);
 assert.equal(h.stage.pauseMs(h.state.timing.records["math-1"]),0);
 h.setTime(18*60000);
 h.stage.cancelAccidentalPause();
 assert.equal(h.state.timing.records["math-1"].studyMs,13*60000);
 assert.equal(h.state.timing.records["math-1"].pauseMs,0);
 assert.equal(h.state.timing.records["math-1"].pauses.length,0);
 assert.equal(h.state.timing.active.phase,"running");
});

test("tempo corrigido pelo formulário manual atualiza o histórico do cronômetro",()=>{
 const h=harness();
 h.stage.start("math-1");h.setTime(30*60000);h.stage.finish(false);
 h.item.actualMin=45;
 h.stage.syncManualRecord("math-1",45);
 assert.equal(h.state.timing.records["math-1"].studyMs,45*60000);
 assert.equal(h.state.timing.records["math-1"].recordedActualMin,45);
 assert.equal(h.state.timing.records["math-1"].corrections.at(-1).type,"manual_time_adjustment");
});

test("meta dispara aviso persistente, que pode ser silenciado sem terminar a sessão",()=>{
 const h=harness();
 h.stage.start("math-1");
 h.setTime(90*60000);
 h.stage.tick();
 assert.equal(h.state.timing.alarm.which,"finish");
 assert.equal(h.alarmHost.hidden,false);
 assert.match(h.alarmHost.innerHTML,/Meta de estudo atingida/);
 h.stage.silenceAlarm();
 assert.equal(h.state.timing.alarm.silenced,true);
 assert.equal(h.item.status,"progress");
 assert.equal(h.alarmHost.hidden,false);
 h.stage.dismissAlarm();
 assert.equal(h.state.timing.alarm,null);
 assert.equal(h.alarmHost.hidden,true);
 assert.equal(h.item.status,"progress");
 h.stage.tick();
 assert.equal(h.state.timing.alarm,null,"meta já notificada não dispara novamente");
});
test("pausa prolongada mostra aviso e retomar encerra o alarme sem alterar estudo",()=>{
 const h=harness();
 h.stage.start("math-1");h.setTime(12*60000);h.stage.pause("preparation");
 h.setTime(23*60000);
 h.stage.tick();
 assert.equal(h.state.timing.alarm.which,"pause");
 h.stage.resume();
 assert.equal(h.state.timing.alarm,null);
 assert.equal(h.state.timing.records["math-1"].studyMs,12*60000);
 assert.equal(h.state.timing.records["math-1"].pauseMs,11*60000);
});

test("teste de alarme abre aviso no Órbita sem criar nem concluir sessão",()=>{
 const h=harness();
 h.stage.showDemoAlarm("test");
 assert.equal(h.alarmHost.hidden,false);
 assert.match(h.alarmHost.innerHTML,/Teste de alarme/);
 assert.equal(h.state.timing.active,null);
 assert.equal(h.state.timing.alarm,undefined);
 assert.match(h.stage.model.settings.finishSound,/orbita/);
 h.stage.silenceAlarm();
 assert.match(h.alarmHost.innerHTML,/Reproduzir som/);
 h.stage.dismissAlarm();
 assert.equal(h.alarmHost.hidden,true);
 assert.equal(h.item.status,"pending");
});

test("preferências do cronômetro têm grupos, alternâncias acessíveis e arquivo sem caixa nativa",()=>{
 const h=harness();
 const markup=String(h.decorate("configuracoes",""));
 assert.match(markup,/s7-settings-grid/);
 assert.match(markup,/Ritmo de estudo/);
 assert.match(markup,/Sons e efeitos/);
 assert.match(markup,/Notificações/);
 assert.match(markup,/s7-file-action/);
 assert.match(markup,/id="s7-upload-finish"/);
 assert.match(markup,/id="s7-upload-pause"/);
 assert.match(markup,/id="s7-setting-loopFinish"/);
 assert.match(markup,/data-s7="testNotification"/);
 assert.match(markup,/data-s7="testPauseNotification"/);
 assert.doesNotMatch(markup,/O alarme permanece na tela até ser resolvido/);
});

test("volume exclusivo do Implacável respeita perfil ativo e mantém valor",()=>{
 const h=harness();
 h.stage.model.settings.bossVolume=42;
 for(const [profile,enabled] of [["gentle",true],["firm",true],["strict",true],["hard",false],["hard",true]]){
  h.state.evolution.settings={strictness:profile,mentorEnabled:enabled};
  const active=profile==="hard"&&enabled,markup=String(h.decorate("configuracoes",""));
  assert.equal(markup.includes('id="s7-setting-bossVolume"'),active);
  assert.ok(markup.includes('id="s7-setting-volume"'));
  if(!active){for(const cb of h.callbacks.change||[])cb.fn({target:{id:"s7-setting-bossVolume",value:"90"}});assert.equal(h.stage.model.settings.bossVolume,42);}
 }
 assert.match(String(h.decorate("configuracoes","")),/id="s7-setting-bossVolume"[^>]+value="42"/);
 for(const cb of h.callbacks.change||[])cb.fn({target:{id:"s7-setting-bossVolume",value:"70"}});
 assert.equal(h.stage.model.settings.bossVolume,70);
});

test("encerramento parcial e retomada preservam eventos sem lançar lacuna como pausa",()=>{
 const h=harness();h.stage.start("math-1");h.setTime(30*60000);h.stage.finish(false);h.setTime(90*60000);h.stage.start("math-1");h.setTime(150*60000);h.stage.finish(true);
 const r=h.state.timing.records["math-1"];assert.equal(r.studyMs,90*60000);assert.equal(r.pauseMs,0);assert.equal(r.mentorSegments.length,2);assert.equal(r.mentorSegments[0].kind,"partial");assert.equal(r.mentorSegments[1].kind,"resume");assert.equal(r.mentorSegments[1].at-r.mentorSegments[1].previousEnd,60*60000);
});

test("correção rápida de início e retomada conserva o tempo",()=>{
 const h=harness();h.stage.start("math-1");h.setTime(20*60000);
 assert.equal(h.stage.quickPlan("start",5).totals.study,25*60000);
 h.stage.quickAdjustment("start",5,"running");
 const r=h.stage.model.records["math-1"];
 assert.equal(h.stage.studyMs(r),25*60000);
 h.stage.pause("rest");h.setTime(35*60000);
 h.stage.quickAdjustment("resume",10,"running");
 assert.equal(h.stage.studyMs(r),35*60000);assert.equal(h.stage.pauseMs(r),5*60000);
 assert.ok(h.stage.correctedGradient(r,90*60000).includes("s7-corrected-color"));
 h.state.settings.showCorrectedTime=false;
 assert.ok(!h.stage.correctedGradient(r,90*60000));
});
test("configuração suspende estudo e restaura sem contabilizar edição",()=>{
 const h=harness();h.stage.start("math-1");h.setTime(10*60000);h.stage.configurationModal(true);
 h.setTime(13*60000);const r=h.stage.model.records["math-1"];
 assert.equal(h.stage.studyMs(r),10*60000);h.stage.configurationModal(false);h.setTime(14*60000);
 assert.equal(h.stage.studyMs(r),11*60000);assert.equal(h.stage.pauseMs(r),0);assert.equal(r.administrativeIntervals.length,1);
});
test("reclassificar intervalo histórico nos dois sentidos",()=>{
 const h=harness();h.stage.start("math-1");h.setTime(30*60000);
 h.stage.reclassifyRange(baseTime+5*60000,baseTime+10*60000,"pause","running");
 const r=h.stage.model.records["math-1"];
 assert.equal(h.stage.studyMs(r),25*60000);assert.equal(h.stage.pauseMs(r),5*60000);
 h.stage.reclassifyRange(baseTime+6*60000,baseTime+9*60000,"study","running");
 assert.equal(h.stage.studyMs(r),28*60000);assert.equal(h.stage.pauseMs(r),2*60000);
 assert.throws(()=>h.stage.rangePlan(baseTime,baseTime+31*60000,"study"));
});
test("configuração durante pausa não retoma estudo nem aumenta descanso",()=>{
 const h=harness();h.stage.start("math-1");h.setTime(5*60000);h.stage.pause("rest");h.setTime(8*60000);
 h.stage.configurationRoute(true);h.setTime(13*60000);h.stage.configurationRoute(false);h.setTime(15*60000);
 const r=h.stage.model.records["math-1"];
 assert.equal(h.stage.studyMs(r),5*60000);assert.equal(h.stage.pauseMs(r),5*60000);
 assert.equal(h.stage.model.active.phase,"paused");assert.equal(r.administrativeIntervals.length,1);
});

 test("encerramento parcial indisponível a partir da meta efetiva",()=>{
 for(const minutes of [89,90,91]){
  const h=harness();h.stage.start("math-1");h.setTime(minutes*60000);
  const html=h.decorate("inicio","<!--s7-study-timer-->");h.stage.finishChoices();
  assert.equal(html.includes('data-s7="partial"'),minutes<90);
  assert.equal(h.modal.includes('data-s7="partial"'),minutes<90);
  if(minutes<90){h.stage.finish(false);assert.equal(h.item.status,"progress");}
  else{assert.throws(()=>h.stage.finish(false),/Meta atingida/);assert.equal(h.state.timing.active.sessionId,"math-1");h.stage.finish(true);assert.equal(h.item.status,"done");assert.equal(h.item.actualMin,minutes);}
 }
});

test("interrupção: tempo visível, confirmação integral precisa e alarme após salto de relógio",()=>{
 const h=harness(),t=h.stage; t.model.settings.autoPauseMinutes=10;t.start("math-1");
 h.setTime(100*60000+100000);t.tick();
 const r=t.model.records["math-1"];
 assert.equal(t.model.active.phase,"idle");
 assert.equal(r.studyMs,100*60000);
 assert.equal(r.goalNotified,true,"aviso não é perdido se o navegador saltar a meta");
 assert.equal(t.model.alarm.silenced,false);
 assert.match(h.alarmHost.innerHTML,/Estudo interrompido/);
 assert.match(h.alarmHost.innerHTML,/alarmReviewIdle/);
 const panel=h.decorate("inicio","<!--s7-study-timer-->");
 assert.match(panel,/NÃO CONTABILIZADO/);assert.match(panel,/00:01:40/);
 assert.match(panel,/Considerar tempo adicional/);
 assert.equal(r.unaccountedMs||0,0,"prévia não altera o registro");
 t.resumeIdle(true);
 assert.equal(r.studyMs,100*60000+100000);assert.equal(r.unaccountedMs,0);assert.equal(r.pauseMs,0);
 assert.equal(t.model.active.phase,"running");assert.equal(r.overtimeConfirmed,true);
 assert.equal(r.corrections.at(-1).creditedMs,100000);
 assert.ok(t.editorTimeline(r),"cronologia verificável depois de recuperar");
 assert.throws(()=>t.resumeIdle(true),/interrupção automática/);
});
test("interrupção: finalização com e sem confirmação preserva sessão e intervalos",()=>{
 for(const include of [false,true]){
  const h=harness(),t=h.stage;t.model.settings.autoPauseMinutes=10;t.start("math-1");
  h.setTime(100*60000+100000);t.tick();t.finish(true,null,include);
  const r=t.model.records["math-1"];
  assert.equal(r.studyMs,100*60000+(include?100000:0));
  assert.equal(r.unaccountedMs,include?0:100000);
  assert.equal(r.pauseMs,0);assert.equal(h.item.actualMin,include?102:100);
  assert.equal(h.item.status,"done");assert.equal(t.model.active,null);
  assert.ok(t.editorTimeline(r));
 }
});
test("interrupção: correção parcial aceita segundos, limita ao disponível e mantém cronologia",()=>{
 const h=harness(),t=h.stage;t.model.settings.autoPauseMinutes=10;t.start("math-1");
 h.setTime(100*60000+100000);t.tick();
 t.correctModal();assert.match(h.modal,/id="s7-quick-seconds"/);assert.match(h.modal,/name="seconds"[^>]*value="40"/);
 assert.throws(()=>t.quickAdjustment("resume",2,"running",0),/ultrapassa/);
 const r=t.model.records["math-1"];t.quickAdjustment("resume",0,"running",40);
 assert.equal(r.studyMs,100*60000+40000);assert.equal(r.unaccountedMs,60000);assert.equal(r.pauseMs,0);
 assert.equal(r.excludedIntervals[0].end-r.excludedIntervals[0].start,60000);
 assert.equal(r.overtimeConfirmed,true);assert.ok(t.editorTimeline(r));
 t.undo();assert.equal(t.model.active.phase,"idle");assert.equal(t.model.records["math-1"].studyMs,100*60000);
 assert.match(h.decorate("inicio","<!--s7-study-timer-->"),/00:01:40/);
});
test("interrupção: abrir e fechar configuração/editor não perde o tempo pendente nem conta tempo administrativo",()=>{
 const h=harness(),t=h.stage;t.model.settings.autoPauseMinutes=10;t.start("math-1");
 h.setTime(100*60000+40000);t.tick();
 t.configurationModal(true);h.setTime(100*60000+160000);t.configurationModal(false);
 h.setTime(100*60000+220000);
 const panel=h.decorate("inicio","<!--s7-study-timer-->");assert.match(panel,/00:01:40/);
 t.resumeIdle(true);const r=t.model.records["math-1"];
 assert.equal(r.studyMs,100*60000+100000);assert.equal(r.unaccountedMs,0);assert.equal(r.pauseMs,0);
 assert.ok(t.editorTimeline(r));assert.equal(r.administrativeIntervals[0].end-r.administrativeIntervals[0].start,120000);
});
test("proteção preserva alarme já silenciado e não o silencia antes do prazo normal",()=>{
 for(const silence of [false,true]){
  const h=harness(),t=h.stage;t.model.settings.autoPauseMinutes=10;t.start("math-1");
  h.setTime(90*60000);t.tick();
  if(silence)t.silenceAlarm();
  h.setTime(100*60000);t.tick();assert.equal(t.model.alarm.silenced,silence);
  h.setTime(105*60000);t.tick();assert.equal(t.model.alarm.silenced,true);
 }
});
test("pausas do dia acumulam todos os registros e somente pausas reais",()=>{
 const h=harness(),t=h.stage;t.model.settings.autoPauseMinutes=10;t.start("math-1");
 h.setTime(600000);t.pause("rest");h.setTime(900000);
 t.model.records["physics-2"]={sessionId:"physics-2",pauseMs:120000,unaccountedMs:900000};
 assert.equal(t.dayPauseMs("2026-11-04"),420000);
 assert.equal(t.dayPauseMs("2026-11-03"),0);
 t.resume();h.setTime(105*60000);t.tick();h.setTime(110*60000);t.tick();
 assert.equal(t.dayPauseMs("2026-11-04"),420000);
});

test("editor interligado: início, estudo e pausas recalculam entre si e permitem desfazer",()=>{
 const h=harness(),t=h.stage;
 t.start("math-1");
 h.setTime(5*60000);t.pause("rest");
 h.setTime(10*60000);
 // Editar estudo para 40 min com pausa atual de 5 min => início recua 45 min antes de agora
 const planStudy=t.linkedEditPlan("math-1",{mode:"study",studyMs:40*60000,pauseMs:5*60000});
 assert.equal(planStudy.nextStudy,40*60000);
 assert.equal(planStudy.nextPause,5*60000);
 assert.equal(planStudy.nextStart,baseTime+10*60000-45*60000);
 // Editar início diretamente => recalcula estudo mantendo pausa fixa
 const planStart=t.linkedEditPlan("math-1",{mode:"start",start:baseTime-30*60000});
 assert.equal(planStart.nextPause,5*60000);
 assert.equal(planStart.nextStudy,35*60000);
 // Editar pausa => mantém início fixo e recalcula estudo
 const planPause=t.linkedEditPlan("math-1",{mode:"pause",start:baseTime,pauseMs:2*60000});
 assert.equal(planPause.nextStart,baseTime);
 assert.equal(planPause.nextStudy,8*60000);
 // Aplicar 40 min mesmo com pausa atual curta (sem erro "ultrapassa o período atual")
 t.applyLinkedEdit("math-1",{mode:"study",studyMs:40*60000,pauseMs:5*60000,nextPhase:"running"});
 const r=t.model.records["math-1"];
 assert.equal(r.studyMs,40*60000);
 assert.equal(r.pauseMs,5*60000);
 assert.equal(t.model.active.phase,"running");
 // Também permite mover início PARA FRENTE (reduzindo estudo)
 const laterStart=baseTime+10*60000-20*60000;
 t.applyLinkedEdit("math-1",{mode:"start",start:laterStart,nextPhase:"running"});
 assert.equal(t.model.records["math-1"].studyMs,15*60000);
 // Desfazer restaura 40 min
 t.undo();
 assert.equal(t.model.records["math-1"].studyMs,40*60000);
});

test("editor interligado: pausa de 11,5 s não contradiz exibição 0h00 e exige confirmação para zerar",()=>{
 const h=harness(),t=h.stage;
 t.start("math-1");
 h.setTime(15*60000);t.pause("rest");
 h.setTime(15*60000+11567);t.finish(false);
 const r=t.model.records["math-1"];
 assert.equal(r.pauseMs,11567);
 // Modal exibe segundos exatos (00:00:11), nunca 0h00 enganoso
 t.editTotalsModal("math-1");
 assert.match(h.modal,/00:00:11/);
 assert.doesNotMatch(h.modal,/somam 0h00/);
 // editTotals rejeita com mensagem precisa em HH:MM:SS
 assert.throws(()=>t.editTotals("math-1",15,0),/00:00:11/);
 // Editor interligado exige confirmação explícita antes de reduzir pausas detalhadas
 assert.throws(()=>t.applyLinkedEdit("math-1",{mode:"pause",pauseMs:0}),/00:00:11/);
 // Com confirmação explícita, ajusta pausas sem transformar em estudo indevido? No modo pause a diferença é explícita
 t.applyLinkedEdit("math-1",{mode:"pause",pauseMs:0,confirmPauses:true});
 assert.equal(r.pauseMs,0);
 assert.equal(r.pauses.length,0);
 // Desfazer restaura as pausas detalhadas
 t.undo();
 assert.equal(t.model.records["math-1"].pauseMs,11567);
 assert.equal(t.model.records["math-1"].pauses.length,1);
});

test("conflito de horários informa sessão, intervalo, sobreposição e horário livre",()=>{
 const h=harness(),t=h.stage;
 // Sessão 1 (physics-2) encerrada com milissegundos quebrados: ...:00.503
 const otherEndMs=baseTime-20*60000+503;
 h.state.timing.records["physics-2"]={
  sessionId:"physics-2",
  startedAt:new Date(baseTime-90*60000).toISOString(),
  finishedAt:new Date(otherEndMs).toISOString(),
  studyMs:70*60000,pauseMs:0,pauses:[],corrections:[],status:"done",goalMin:90,mode:"continuous"
 };
 h.target.status="done";
 t.start("math-1");
 h.setTime(10*60000);
 // Tentar recuar início para baseTime - 40m (invade physics-2 em 20m00.503s)
 const expectedSuggested=Math.ceil(otherEndMs/1000)*1000;
 assert.throws(()=>t.editStart("math-1",baseTime-40*60000),err=>{
  assert.match(err.message,/Física/);
  assert.match(err.message,/00:20:00/);
  assert.match(err.message,/Horário livre mais próximo/);
  assert.ok(err.conflict);
  assert.equal(err.conflict.suggestedStart,expectedSuggested);
  return true;
 });
 // No horário livre arredondado para cima ao segundo, funciona sem falso conflito
 t.applyLinkedEdit("math-1",{mode:"start",start:expectedSuggested,nextPhase:"running"});
 assert.equal(t.model.records["math-1"].studyMs,Math.round(baseTime+10*60000-expectedSuggested));
});

test("virada do dia: sessão iniciada antes da meia-noite aceita correção na véspera",()=>{
 const h=harness(),t=h.stage;
 // Ajustar data da sessão para 2026-11-04 com relógio às 00:15 local do mesmo dia
 const localMidnight=new Date(2026,10,4,0,15,0,0).getTime();
 h.setTime(localMidnight-baseTime);
 t.start("math-1");
 // Início na véspera às 23:50 (25 min antes de 00:15)
 const yesterdayStart=new Date(2026,10,3,23,50,0,0).getTime();
 const plan=t.linkedEditPlan("math-1",{mode:"start",start:yesterdayStart});
 assert.equal(plan.nextStudy,25*60000);
 assert.equal(plan.conflict,null);
 t.applyLinkedEdit("math-1",{mode:"start",start:yesterdayStart,nextPhase:"running"});
 assert.equal(t.model.records["math-1"].studyMs,25*60000);
});

test("início com actualTime prévio pede confirmação e aplica cálculo automático",()=>{
 const h=harness(),t=h.stage;
 // Colocar hora local conhecida: 05:10 -> actualTime 04:30 => 40 min
 const at0510=new Date(2026,10,4,5,10,0,0).getTime();
 h.setTime(at0510-baseTime);
 h.item.actualTime="04:30";
 h.item.actualMin=15;
 // Pela UI (fromUi: true), abre modal de confirmação em vez de ignorar silenciosamente
 t.start("math-1",{fromUi:true});
 assert.equal(t.model.active,null);
 assert.match(h.modal,/04:30/);
 assert.match(h.modal,/00:40:00/);
 assert.match(h.modal,/startFromPrefill/);
 assert.match(h.modal,/startFresh/);
 // Confirmando uso do início informado, aplica 40 min e registra auditoria
 t.start("math-1",{usePrefill:true});
 const r=t.model.records["math-1"];
 assert.equal(r.studyMs,40*60000);
 assert.equal(r.corrections.at(-1).type,"prefilled_start_applied");
});

test("modal de correção ativa expõe editor interligado e mantém configurações avançadas",()=>{
 const h=harness(),t=h.stage;
 t.start("math-1");
 h.setTime(10*60000);t.pause("rest");
 h.setTime(10*60000+3000);
 t.correctModal();
 assert.match(h.modal,/id="s7-linked-form"/);
 assert.match(h.modal,/name="linkedStart"/);
 assert.match(h.modal,/name="linkedStudyMin"/);
 assert.match(h.modal,/name="linkedPauseMin"/);
 assert.match(h.modal,/Configurações avançadas/);
});
