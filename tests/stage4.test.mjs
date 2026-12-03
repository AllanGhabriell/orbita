import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const code=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
const store=new Map(),nodes=new Map(),handlers={},calls=[];
let counter=0;
function el(id){
 if(!nodes.has(id))nodes.set(id,{id,innerHTML:"",textContent:"",title:"",scrollTop:0,dataset:{},style:{},isConnected:true,
 classList:{add(){},remove(){},toggle(){}},setAttribute(){},removeAttribute(){},addEventListener(){},focus(){},
 querySelector(){return {addEventListener(){},focus(){},value:""}}});
 return nodes.get(id);
}
const document={body:{dataset:{},classList:{toggle(){}}},getElementById:el,querySelectorAll(){return[]},
querySelector(){return {content:""}},addEventListener(name,fn){(handlers[name]??=[]).push(fn);}};
const window={matchMedia:()=>({matches:false}),addEventListener(){}},location={hash:"#inicio"};
let testClockOffset=0;
class TestDate extends Date{constructor(...args){super(...(args.length?args:[Date.now()+testClockOffset]));}static now(){return Date.now()+testClockOffset;}}
const ctx={document,window,location,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},
history:{replaceState(a,b,h){location.hash=h}},crypto:{randomUUID:()=>("generated-"+(++counter))},
setTimeout:()=>1,clearTimeout(){},requestAnimationFrame(){},structuredClone,FormData:class{},Date:TestDate,Intl,console};
vm.createContext(ctx);
for(const file of ["app.js","stage2.js","stage3.js","stage4.js"])vm.runInContext(code(file),ctx,{filename:file});
const C=window.OrbitaCore, P=window.OrbitaStage2.inspect, T=window.OrbitaStage3.inspect, V=window.OrbitaStage4.inspect;
const date=C.today(),previous=C.addDays(date,-1);
const form=x=>({get:k=>x[k]??null,getAll:k=>Array.isArray(x[k])?x[k]:x[k]===undefined?[]:[x[k]],has:k=>Object.hasOwn(x,k)});
assert.equal(Object.keys(V.model.closed).length,0,"nada pré-fechado");
assert.equal(V.pendingDates().length,0,"primeiro dia da conta não tem backlog");
assert.ok(el("view").innerHTML.includes("Primeiro, sua disponibilidade"),"onboarding permanece vazio");

C.state.availability.weekly=Array.from({length:7},()=>({mode:"hours",hours:6}));
C.state.firstAccess=previous;
C.state.date=previous;
V.model.visitedDays[previous]=true;
C.save();C.render();
P.submission("s2-entry",form({type:"focus",title:"Estudar Matemática",date:previous,estimatedMin:"90",repeat:"none"}));
const focus=P.model.entries[0];
const study=T.addSessions({kind:"supplement",date:previous,area:"ENEM",discipline:"Matemática",topic:"Funções",plannedMin:"90",focusId:focus.id})[0];
T.setSessionStatus(study.id,"done",65,"");
study.evidence={questions:20,correct:16,quality:4};
P.quickRecord(focus.id,previous,"done");
assert.equal(V.pendingDates().length,1);
assert.throws(()=>V.finalize(date),/Só é possível/,"não fecha hoje antes da virada");
assert.equal(V.dayState(date),"inProgress");
assert.equal(V.dayState(previous),"awaitingReview");
assert.match(el("view").innerHTML,/Revisar dia/);
assert.doesNotMatch(el("view").innerHTML,/<div class="evo-footer">/,"atalho redundante de evolução removido");
const snap=V.finalize(previous);
assert.equal(V.dayState(previous),"reviewed");
assert.ok(snap.reviewRating,"nota original registrada");
assert.match(V.visualSummary(snap,true),/class="evo-analysis-header"/);
assert.doesNotMatch(V.visualSummary(snap,true),/<details[^>]*\bopen\b/);
const originalRating=JSON.stringify(snap.reviewRating);
const originalProfile=V.model.settings.strictness;V.model.settings.strictness="hard";
assert.equal(JSON.stringify(V.model.closed[previous].reviewRating),originalRating);
assert.ok(V.visualSummary(snap,true).includes(String(snap.reviewRating.rate)+"%"));
V.model.settings.strictness=originalProfile;
assert.equal(snap.activities[0].title,"Estudar Matemática");
assert.equal(snap.studies[0].actualMin,65);
assert.equal(snap.studies[0].evidence.correct,16);
assert.equal(snap.studies[0].evidence.quality,4);
assert.equal(snap.plan.totalMin,90,"foco vinculado não conta em dobro");
assert.equal(V.isClosed(previous),true);
assert.throws(()=>V.finalize(previous),/já foi finalizado/,"fechamento irreversível");
assert.throws(()=>T.setSessionStatus(study.id,"pending",null,""),/finalizado/,"não alterar sessão antiga");
assert.throws(()=>T.addSessions({kind:"supplement",date:previous,area:"ENEM",discipline:"Física",plannedMin:"60"}),/finalizado|Data fechada/);
assert.equal(V.periodData("day",previous).count.studyActualMin,65);

focus.title="Título alterado fora do histórico";
study.actualMin=300;
C.state.availability.weekly[C.parse(previous).getDay()].hours=3;
assert.equal(V.model.closed[previous].activities[0].title,"Estudar Matemática","snapshot não muda ao editar modelo vivo");
assert.equal(V.model.closed[previous].studies[0].actualMin,65);
assert.equal(T.summarize({from:previous,to:previous}).actualMin,65,"estatísticas do estudo não lêem valores mutados após fechamento");
assert.equal(V.model.closed[previous].availableMin,360,"disponibilidade anterior preservada");
C.state.date=previous;C.go("inicio");
assert.ok(el("view").innerHTML.includes("Estudar Matemática"),"dia bloqueado exibe snapshot original");
assert.match(el("view").innerHTML,/data-action="goToday"/,"dia encerrado oferece retorno direto para Hoje");
assert.match(el("view").innerHTML,/data-action="prevDay"/,"dia encerrado permite navegar ao dia anterior");
assert.match(el("view").innerHTML,/data-action="nextDay"/,"dia encerrado permite avançar no calendário");
assert.match(el("view").innerHTML,/data-action="jumpDate"/,"dia encerrado permite escolher data");
assert.match(el("view").innerHTML,/Sessão 1/,"dia finalizado distingue a sessão da matéria");
assert.match(el("view").innerHTML,/study-review-context/,"matéria e modalidade aparecem como contexto do histórico");
C.go("fechamento");
assert.match(el("view").innerHTML,/Revisão dos estudos/);
assert.match(el("view").innerHTML,/class="evo-analysis-header"/);
assert.match(el("view").innerHTML,/Sessão 1/,"a revisão do dia mantém identidade de cada sessão");
C.go("inicio");
assert.ok(!el("view").innerHTML.includes("Título alterado fora do histórico"),"não exibe título mutável no dia fechado");
C.go("planejamento");
assert.ok(el("view").innerHTML.includes("Dia finalizado · somente leitura"));

C.state.date=date;
P.submission("s2-entry",form({type:"focus",title:"Compromisso ainda não concluído",date,estimatedMin:"30",repeat:"none"}));
assert.throws(()=>V.finalize(date),/Só é possível/,"não permite finalização antecipada mesmo sem backlog");
testClockOffset=86400000;
assert.equal(V.dayState(date),"awaitingReview");
const daySnap=V.finalize(date);
testClockOffset=0;
assert.equal(daySnap.activities.some(x=>x.status==="pending"),true,"não inventa conclusão");
assert.equal(V.periodData("week",date).count.missingStudyTimes,0);
assert.equal(V.periodData("day",previous).final,true);
const report=V.periodData("week",date);
assert.equal(report.count.doneFocus,1);
assert.equal(report.count.questions,20);
assert.equal(report.count.correct,16);
assert.equal(report.count.qualityRated,1);
assert.equal(V.model.milestones.length,0,"não cria conquistas artificiais nos primeiros dias");
assert.ok(report.count.focus>=2);
const guid=V.guidance(report);
assert.ok(guid.length>=1,"orientador produz feedback sem extrapolar amostra");
assert.ok(guid.some(x=>x.title==="Histórico em formação"),"amostra pequena não gera análise rígida");
const a=V.capture(C.addDays(date,1));
assert.equal(a.activities.length,0,"dia futuro pode ser visto como prévia sem pré-preencher");
assert.throws(()=>V.finalize(C.addDays(date,1)),/Só é possível/);
assert.ok(store.has("orbita:stage1:v1"),"persistido localmente");

// Ausência por vários dias: visitas sem movimentação não exigem fechamento.
const emptyDay=C.addDays(date,-5),firstRoutineDay=C.addDays(date,-4),performedDay=C.addDays(date,-3),unperformedDay=C.addDays(date,-2);
C.state.firstAccess=emptyDay;
V.model.visitedDays[emptyDay]=true;
P.submission("s2-entry",form({type:"habit",title:"Leitura diária",date:firstRoutineDay,repeat:"daily",repeatTermination:"never"}));
const routine=P.model.entries.find(x=>x.title==="Leitura diária");
P.quickRecord(routine.id,performedDay,"done");
assert.equal(V.pendingDates().includes(emptyDay),false,"dia visitado mas sem compromisso não pede revisão");
assert.equal(V.dayHasMovement(firstRoutineDay),false,"planejamento sem execução não configura movimentação");
assert.equal(V.dayHasMovement(performedDay),true,"registro real exige revisão");
assert.equal(V.pendingDates().length,3,"somente datas com planejamento ou execução aguardam fechamento");
const closedBatch=V.finalizeBatch();
assert.equal(closedBatch.length,3,"fechamento em lote resolve todas as datas pendentes");
assert.equal(V.model.closed[performedDay].activities[0].status,"done","conclusão real preservada no snapshot");
assert.equal(V.model.closed[unperformedDay].activities[0].status,"pending","ausência não vira conclusão");
assert.equal(V.pendingDates().length,0,"sem pendências depois do lote");
assert.equal(V.isClosed(emptyDay),false,"dia vazio nunca foi encerrado artificialmente");

// Orientador geral independente dos filtros de estatísticas.
const mentor=V.mentorAnalysis();
assert.ok(mentor.items.length>=1,"orientador geral gera parecer mesmo com poucos dados");
assert.ok(V.mentorPanel().includes("Meu Orientador"),"painel do supervisor disponível");
assert.match(V.mentorPanel(),/NOTA GERAL/,"avaliação destaca a nota de execução");
assert.match(V.mentorPanel(),/Pontos positivos/,"painel reconhece avanços");
assert.match(V.mentorPanel(),/Pontos de melhoria/,"painel deixa cobranças exploráveis");
assert.match(V.mentorPanel(),/Notas semanais/,"histórico visual disponível");
assert.match(V.mentorPanel(),/type="range" id="s4-mentor-target"/,"a meta semanal pode ser negociada");
assert.match(V.mentorPanel(),/id="s4-mentor-target" min="0" max="100" step="1"/,"meta pode ser ajustada com precisão de um ponto");
assert.match(V.mentorPanel(),/--mentor-progress:\d+%/,"preenchimento inicial acompanha a meta");
let sliderFill="",sliderAria="";
for(const handler of handlers.input||[])handler({target:{id:"s4-mentor-target",value:"48",style:{setProperty(k,v){if(k==="--mentor-progress")sliderFill=v}},setAttribute(k,v){if(k==="aria-valuetext")sliderAria=v}}});
assert.equal(el("s4-mentor-target-value").textContent,"48%","percentual muda enquanto arrasta");
assert.equal(sliderFill,"48%","trilho muda enquanto arrasta");
assert.equal(sliderAria,"48%","valor acessível acompanha o controle");
assert.match(V.mentorPanel(),/value="48" style="--mentor-progress:48%"/,"meta renderizada corresponde ao valor escolhido");
assert.equal(V.mentorVisualData().current.score!==null,true,"registros encerrados produzem pontuação calculada");
V.actions.mentorAcceptGoal();
assert.ok(Number.isInteger(V.model.mentor.goal.target),"meta aceita persiste no modelo");
assert.equal(V.model.mentor.goal.weekStart,C.addDays(C.firstDayOfWeek(date),7),"meta vale para a próxima semana");
assert.ok(V.mentorPanel().includes("Compromisso registrado"),"Orientador relembra o compromisso assumido");

assert.match(el("view").innerHTML,/./,"interface permanece operante");
const oldRead=V.model.mentor.lastReadSignature;
V.actions.mentorOpen();
assert.equal(V.model.mentor.lastReadSignature,V.mentorAnalysis().digest,"ler orientação marca análise como vista");
V.model.mentor.lastReadSignature=oldRead;
V.model.mentor.lastViewed="2020-01-01T12:00:00.000Z";
C.state.firstAccess=C.addDays(date,-30);
P.model.events.push(...Array.from({length:4},(_,i)=>({kind:"entry_deleted",id:"synthetic-"+i,at:new Date().toISOString()})));
P.model.events.push(...Array.from({length:4},(_,i)=>({kind:"entry_created",id:"new-"+i,at:new Date().toISOString()})));
assert.ok(V.mentorAnalysis().items.some(x=>x.key==="deleted"),"exclusões repetidas geram aviso contextual");
assert.equal(V.mentorNoticeEligible(),true,"alerta importante aparece após ausência prolongada");
assert.equal(V.mentorUnreadCount(),1,"um único lembrete, independente das análises");
assert.match(V.mentorPanel(),/Meu Orientador/,"painel permanece disponível");
V.actions.mentorSnooze({dataset:{min:"10"}});
assert.equal(V.mentorNoticeEligible(),false,"adiamento silencia recado");
V.model.mentor.snoozeUntil="";
V.actions.mentorDismiss();
assert.equal(V.mentorNoticeEligible(),false,"dispensar silencia a mesma análise");
V.model.mentor.dismissedSignature="";
V.actions.mentorDisableNotices();
assert.equal(V.mentorNoticeEligible(),false,"avisos podem ser desativados independentemente do orientador");
assert.ok(V.mentorPanel().includes("Meu Orientador"),"desativar avisos não desativa análise");
V.model.settings.mentorEnabled=false;
assert.ok(V.mentorPanel().includes("Orientador desativado"),"orientador também pode ser desativado por inteiro");
V.model.settings.mentorEnabled=true;
console.log("Etapa 4: snapshots, irreversibilidade, precedência de fechamento, feedback por amostra, descanso e bloqueio.");

V.model.settings.mentorNotices=true;
V.actions.mentorOpen();
assert.equal(V.mentorUnreadCount(),0);
P.model.events.push({kind:"entry_created",at:new Date().toISOString()});
assert.equal(V.mentorUnreadCount(),0,"criar atividade não gera aviso após consulta");
const savedClosed=V.model.closed;const savedEntries=P.model.entries;const savedRecords=P.model.records;
const day=C.addDays(C.firstDayOfWeek(date),-7),end=C.addDays(day,6);
const mk=(d,studied=120,habit="done",available=480)=>({date:d,availability:{mode:"hours",hours:available/60},availableMin:available,pause:null,activities:[{id:"h",title:"Organizar material",type:"habit",status:habit},{id:"f",type:"focus",title:"Foco",status:"done"}],studies:[{id:"s"+d,status:"done",actualMin:studied,plannedMin:studied}],plan:{studyMin:studied,otherMin:0,totalMin:studied},result:{actualStudyMin:studied,actualOtherMin:0}});
V.model.closed={};
for(let i=0;i<35;i++){const d=C.addDays(end,-i);V.model.closed[d]=mk(d);}
C.state.firstAccess=C.addDays(end,-35);
V.model.settings.strictness="strict";
const before=V.mentorWeek(end);
assert.equal(before.load.kind,"stagnation");
V.model.closed[day].activities[0].status="notdone";
const after=V.mentorWeek(end);assert.ok(after.score<before.score,"rotina não realizada afeta nota");
assert.equal(after.habitsMiss,1);
for(const snap of Object.values(V.model.closed)){snap.result.actualStudyMin=360;snap.plan.studyMin=360;snap.studies[0].actualMin=360;snap.studies[0].plannedMin=360;}
assert.equal(V.loadAssessment(end).kind,"sustain","carga elevada estável não exige aumento");
for(const snap of Object.values(V.model.closed)){snap.result.actualStudyMin=480;snap.plan.studyMin=480;snap.studies[0].actualMin=480;snap.studies[0].plannedMin=480;}
assert.equal(V.loadAssessment(end).kind,"overload","sobrecarga recorrente identificada");
// An ordinary increase is a positive development; substantial growth near capacity is attention only.
for(const snap of Object.values(V.model.closed)){const n=snap.date>=C.addDays(end,-13)?180:120;snap.result.actualStudyMin=n;snap.plan.studyMin=n;snap.studies[0].actualMin=n;snap.studies[0].plannedMin=n;}
assert.equal(V.loadAssessment(end).kind,"growth","2h para 3h é evolução");
assert.equal(V.loadAssessment(end).rate,1,"crescimento normal não perde pontos");
for(const snap of Object.values(V.model.closed)){const n=snap.date>=C.addDays(end,-13)?190:120;snap.result.actualStudyMin=n;snap.plan.studyMin=n;snap.studies[0].actualMin=n;snap.studies[0].plannedMin=n;}
assert.equal(V.loadAssessment(end).kind,"growth","aumento moderado acima de 50% continua positivo");
for(const snap of Object.values(V.model.closed)){const n=snap.date>=C.addDays(end,-13)?330:120;snap.result.actualStudyMin=n;snap.plan.studyMin=n;snap.studies[0].actualMin=n;snap.studies[0].plannedMin=n;}
assert.equal(V.loadAssessment(end).kind,"rapid","aumento grande próximo da capacidade merece atenção");
assert.equal(V.loadAssessment(end).rate,1,"atenção por aumento não reduz nota");
assert.equal(V.mentorPanel().includes("Pontos de atenção"),V.mentorVisualData().attention.length>0);
const taskDate=C.addDays(todayForTest(),-12);
function todayForTest(){return C.today();}
P.model.entries=[{id:"low",type:"task",title:"Baixa antiga",date:taskDate,priority:"low",dueDate:"",recurrence:{kind:"none"}},{id:"high",type:"task",title:"Alta antiga",date:taskDate,priority:"high",dueDate:"",recurrence:{kind:"none"}},{id:"future",type:"task",title:"Prazo distante",date:taskDate,priority:"high",dueDate:C.addDays(date,30),recurrence:{kind:"none"}}];
P.model.records={};
const task=V.taskAssessment(C.addDays(date,-7),date,true);
assert.ok(task.issues.some(i=>i.x.id==="high"));
assert.ok(!task.issues.some(i=>["low","future"].includes(i.x.id)));
P.model.records["high@"+date]={status:"done"};
assert.ok(!V.taskAssessment(C.addDays(date,-7),date,true).issues.some(i=>i.x.id==="high"));
assert.ok(!V.mentorPanel().includes("Execução ="));
V.model.closed=savedClosed;P.model.entries=savedEntries;P.model.records=savedRecords;

for(const profile of ["gentle","firm","strict","hard"]){
 const warning={key:"habits",action:"Você quer resultados consistentes com hábitos inconsistentes?"};
 for(const score of [85,87,95,100]){
  const result=V.mentorCommunication(score,"stable",0,profile,warning,"2026-11-26");
  assert.equal(result.group,"steady","nota alta não recebe frase de cobrança");
  assert.ok(!result.summary.includes(warning.action),"diagnóstico geral não contradiz resultado");
 }
 assert.equal(V.mentorCommunication(87,"growth",5,profile,warning,"2026-11-26").group,"growth");
 assert.equal(V.mentorCommunication(87,"overload",5,profile,warning,"2026-11-26").group,"sustain");
}
assert.equal(V.mentorCommunication(45,"stable",-8,"hard",{action:"Corrigir"},"2026-11-26").group,"challenge");
const quoteIds=new Set(Array.from({length:7},(_,i)=>V.mentorCommunication(87,"growth",5,"strict",null,"2026-11-"+(10+i)).quote.id));
assert.equal(quoteIds.size,7,"variedade diária, sem troca a cada renderização");

const weekSaved=V.model.closed,accessSaved=C.state.firstAccess;
V.model.closed={};
const baselineDay=C.addDays(date,-6);
C.state.firstAccess=baselineDay;
function makeDaily(dt,count,minutes,planned=count,available=480,rest=false){
 const ss=Array.from({length:planned},(_,i)=>({id:dt+"-"+i,status:i<count?"done":"notdone",actualMin:i<count?minutes/count:0,plannedMin:90}));
 return {date:dt,availability:{mode:rest?"rest":"hours",hours:available/60},availableMin:available,pause:rest?{kind:"planejado"}:null,activities:[],studies:ss,plan:{studyMin:planned*90,otherMin:0,totalMin:planned*90},result:{actualStudyMin:minutes,actualOtherMin:0}};
}
for(let i=0;i<3;i++){const dt=C.addDays(baselineDay,i);V.model.closed[dt]=makeDaily(dt,2,180);}
const recordDay=C.addDays(date,-3),nextDay=C.addDays(date,-2),restDay=C.addDays(date,-1);
V.model.closed[recordDay]=makeDaily(recordDay,3,270);
V.model.closed[nextDay]=makeDaily(nextDay,2,180,3);
V.model.closed[restDay]=makeDaily(restDay,0,0,0,0,true);
let insight=V.weeklyStudyInsights(baselineDay,restDay,false);
assert.ok(insight.items.some(i=>i.key==="record-"+recordDay&&i.tone==="good"&&i.body.includes("3 sessões")),"novo máximo de sessões reconhecido");
assert.ok(insight.items.some(i=>i.key==="paceCheck-"+nextDay&&i.tone==="attention"),"variação substancial do tempo registrado recebe atenção");
assert.ok(!insight.items.some(i=>i.key==="paceCheck-"+restDay),"descanso não é queda de desempenho");
V.model.closed[nextDay]=makeDaily(nextDay,2,180,2,240);
insight=V.weeklyStudyInsights(baselineDay,restDay,false);
assert.ok(insight.items.some(i=>i.key==="paceContext-"+nextDay&&i.tone==="neutral"),"disponibilidade menor contextualiza redução");
assert.ok(!insight.items.some(i=>i.key==="paceCheck-"+nextDay),"recorde não vira obrigação");
assert.equal(V.mentorPanel().includes("Pontos de atenção"),V.mentorVisualData().attention.length>0,"categoria só aparece se houver conteúdo");
assert.match(V.mentorPanel(),/O que você fez nesta semana/);
V.model.closed=weekSaved;C.state.firstAccess=accessSaved;

const fair=makeDaily(date,3,235,3);
fair.activities=[{id:"f",type:"focus",title:"Foco",status:"done"},{id:"h1",type:"habit",title:"Rotina A",status:"done"},{id:"h2",type:"habit",title:"Rotina B",status:"notdone"},{id:"h3",type:"habit",title:"Rotina C",status:"notdone"}];
const fairRate=V.reviewTone(fair);
assert.ok(fairRate.rate>=75&&fairRate.rate<100,"três sessões e foco cumpridos, duas rotinas não realizadas");
assert.match(fairRate.description,/todos os focos do dia/);
assert.match(fairRate.description,/2 rotina/);
const fairHtml=V.visualSummary(fair);
assert.match(fairHtml,/<details class="evo-analysis-toggle"><summary class="evo-analysis-header"/);
assert.doesNotMatch(fairHtml,/Ver análise detalhada/);
assert.match(fairHtml,/evo-analysis-title">Balanço provisório/);
assert.match(fairHtml,/evo-analysis-subtitle">Dia aberto/);
assert.ok(fairHtml.indexOf("</summary>")<fairHtml.indexOf("evo-analysis-content"));
assert.ok(fairHtml.indexOf("</details>")<fairHtml.indexOf("evo-daily-quote"),"citação permanece visível");
assert.ok(fairRate.sections.some(x=>x.title==="Estudos"));
assert.ok(fairRate.sections.some(x=>x.title==="Rotinas"));
assert.equal((fairRate.description.match(/Tempo registrado:/g)||[]).length,1);
assert.deepEqual([...new Set(fairRate.sections.flatMap(x=>x.items))],fairRate.sections.flatMap(x=>x.items));
assert.ok(snap.reviewRating.sections.length,"estrutura da avaliação preservada");
const legacyRating={...snap.reviewRating,description:"Primeiro fato. Identifique o que está impedindo sua execução. Segundo fato. Identifique o que está impedindo sua execução."};
delete legacyRating.sections;
const legacyHtml=V.visualSummary({...snap,reviewRating:legacyRating},true);
assert.equal((legacyHtml.match(/Identifique o que está impedindo sua execução\./g)||[]).length,1,"texto antigo não repete recomendações idênticas");

assert.match(V.visualSummary(fair),/Rotina B, Rotina C/);
assert.doesNotMatch(V.visualSummary(fair),/falhas automáticas|Não há pendências identificadas/);
assert.match(V.visualSummary(fair),/evo-daily-quote/);
const noMiss=structuredClone(fair);noMiss.activities.forEach(a=>a.status="done");
assert.ok(V.reviewTone(noMiss).rate>fairRate.rate,"rotinas continuam relevantes");
const focusMiss=structuredClone(noMiss);focusMiss.activities[0].status="notdone";
assert.ok(V.reviewTone(focusMiss).rate<fairRate.rate,"foco perdido pesa mais");
const studyMiss=structuredClone(noMiss);studyMiss.studies[0].status="notdone";studyMiss.studies[0].actualMin=0;
const sameActual=structuredClone(noMiss);sameActual.studies.push({id:"unused",status:"pending",plannedMin:90,actualMin:null});
assert.equal(V.dailyModel(sameActual,false).studyRate,V.dailyModel(noMiss,false).studyRate,"previsão ainda aberta não reduz nota");
assert.ok(V.dailyModel(sameActual,true).studyRate<V.dailyModel(noMiss,true).studyRate,"compromisso não cumprido após término reduz nota");
assert.ok(V.dailyModel(sameActual,true).rate<V.dailyModel(noMiss,true).rate);
const partial=structuredClone(studyMiss);partial.studies[0].status="progress";partial.studies[0].actualMin=45;
assert.ok(V.studyCredit(partial,{baseline:{average:240}},true)>=V.studyCredit(studyMiss,{baseline:{average:240}},true));
const taskMiss=structuredClone(noMiss);taskMiss.activities.push({id:"due",type:"task",title:"Entregar atividade",dueDate:date,status:"notdone"});
assert.ok(V.reviewTone(taskMiss).rate<V.reviewTone(noMiss).rate);
assert.match(V.visualSummary(taskMiss),/Entregar atividade/);
const flexible=structuredClone(noMiss);flexible.activities.push({id:"flex",type:"task",title:"Pesquisar",dueDate:"",status:"pending"});
assert.equal(V.reviewTone(flexible).rate,V.reviewTone(noMiss).rate);
assert.equal(V.reviewTone(makeDaily(date,0,0,0,0,true)).rate,null);
const unchanged=JSON.stringify(fair);V.reviewTone(fair,true);assert.equal(JSON.stringify(fair),unchanged,"avaliação não altera o dia");

 // v5.33: causal, dynamic scoring and strictness.
const contextSaved=V.model.closed,contextAccess=C.state.firstAccess,contextProfile=V.model.settings.strictness;
V.model.closed={};C.state.firstAccess=C.addDays(date,-90);
V.model.settings.strictness="firm";
const patternDay=C.addDays(date,-1),history=(status,n=6)=>Array.from({length:n},(_,i)=>{
 const d=C.addDays(patternDay,i-n),snap=makeDaily(d,2,180,2);
 snap.activities=[{id:"specific-habit",title:"Revisão diária",type:"habit",status}];return snap;
});
const todayPattern=makeDaily(patternDay,3,235,3);
todayPattern.activities=[{id:"specific-habit",title:"Revisão diária",type:"habit",status:"notdone"},{id:"focus-x",title:"Relatório",type:"focus",status:"done"}];
function installHistory(rows){V.model.closed=Object.fromEntries(rows.map(x=>[x.date,x]));}
installHistory(history("done"));
const isolated=V.reviewTone(todayPattern,true);
assert.equal(isolated.model.habits.latest[0].streak,1);
assert.equal(isolated.model.trend.kind,"growth");
const monthlyHistory=history("done",10);
for(const [i,day] of monthlyHistory.entries()){
 day.activities[0].status=i%2===0?"notdone":"done";
 day.activities.push({id:"second-habit",title:"SPN",type:"habit",status:i%2===0?"notdone":"done"});
}
installHistory(monthlyHistory);
const monthlyDay=structuredClone(todayPattern);
monthlyDay.activities.push({id:"second-habit",title:"SPN",type:"habit",status:"notdone"});
const monthlyRating=V.reviewTone(monthlyDay,true);
assert.equal((monthlyRating.description.match(/Ocorrências não realizadas no último mês:/g)||[]).length,1);
assert.equal((monthlyRating.description.match(/Identifique o que está impedindo a execução dessas rotinas\./g)||[]).length,1);
assert.match(V.visualSummary(monthlyDay,true),/evo-analysis-fact/);
assert.match(V.visualSummary(monthlyDay,true),/<strong>SPN<\/strong><span>6 ocorrências<\/span>/);

const badHistory=history("notdone");installHistory(badHistory);
const repeated=V.reviewTone(todayPattern,true);
assert.ok(repeated.rate<isolated.rate,"reincidência diminui a nota");
assert.ok(repeated.model.habits.latest[0].never);
assert.match(repeated.description,/Revisão diária/);
assert.match(repeated.description,/sem nenhuma conclusão/);
const uncertain=history("pending");installHistory(uncertain);
assert.equal(V.reviewTone(todayPattern,true).model.habits.latest[0].never,false,"ausência de confirmação não equivale a nunca cumprir");
installHistory(badHistory);
const profileScores=["gentle","firm","strict","hard"].map(profile=>{V.model.settings.strictness=profile;return V.reviewTone(todayPattern,true).rate;});
assert.ok(profileScores.every((v,i)=>i===0||v<profileScores[i-1]),"rigor real em todos os perfis");
V.model.settings.strictness="firm";
const futureSnap=makeDaily(date,0,0,3);futureSnap.activities=[{id:"specific-habit",type:"habit",status:"done"}];
V.model.closed[date]=futureSnap;
assert.equal(V.reviewTone(todayPattern,true).rate,repeated.rate,"eventos posteriores não alteram nota anterior");
const recoveryDay=structuredClone(todayPattern);recoveryDay.activities[0].status="done";
badHistory.at(-1).activities[0].status="done";installHistory(badHistory);
assert.match(V.reviewTone(recoveryDay,true).description,/voltou a cumprir/);
const priorityTask={id:"priority-task",title:"Entregar projeto",type:"task",sourceDate:C.addDays(patternDay,-12),priority:"high",status:"pending",recurrence:"none",dueDate:C.addDays(patternDay,-4)};
const taskDay=structuredClone(recoveryDay);taskDay.taskContext=[priorityTask];
const overdue=V.reviewTone(taskDay,true);
assert.ok(overdue.rate<V.reviewTone(recoveryDay,true).rate);
assert.match(overdue.description,/Entregar projeto/);
assert.match(overdue.description,/prazo vencido/);
const oldTask=structuredClone(taskDay);oldTask.taskContext[0].dueDate="";
assert.ok(V.reviewTone(oldTask,true).rate<V.reviewTone(recoveryDay,true).rate);
const lowTask=structuredClone(oldTask);lowTask.taskContext[0].priority="low";
assert.equal(V.reviewTone(lowTask,true).rate,V.reviewTone(recoveryDay,true).rate);
const clearDay=structuredClone(taskDay);clearDay.taskContext=[];
assert.equal(V.reviewTone(clearDay,true).rate,V.reviewTone(recoveryDay,true).rate);
const studyGoal=makeDaily(patternDay,2,180,3);studyGoal.goal={id:"main"};
studyGoal.studies[0].goalId="other";studyGoal.studies[1].goalId="other";studyGoal.studies[2].goalId="main";
const missMain=V.dailyModel(studyGoal,true);
studyGoal.studies[2].goalId="other";studyGoal.studies[0].goalId="main";
assert.equal(missMain.linkedGoal,false);assert.equal(V.dailyModel(studyGoal,true).linkedGoal,true);
const restDay2=makeDaily(patternDay,0,0,0,0,true);restDay2.taskContext=[priorityTask];
assert.equal(V.reviewTone(restDay2,true).rate,null,"descanso sem compromissos não ganha nota artificial");
const stable=makeDaily(patternDay,3,235,3);
installHistory(history("done").map(x=>({...x,studies:makeDaily(x.date,3,240,3).studies,result:{actualStudyMin:240},plan:{studyMin:270,otherMin:0}})));
assert.equal(V.studyTrend(stable,undefined,true).kind,"sustain");
const limited=makeDaily(patternDay,1,90,1,120);
assert.ok(V.studyTrend(limited,undefined,true).kind!=="drop","disponibilidade menor não penaliza ritmo");
const scorePerfect=makeDaily(patternDay,3,270,3);
for(const profile of ["gentle","firm","strict","hard"]){V.model.settings.strictness=profile;assert.equal(V.reviewTone(scorePerfect,true).rate,100);}
for(const kind of ["stable","growth","sustain","drop"])for(const score of [null,40,75,95]){
 const q=V.mentorCommunication(score,kind,0,"hard",{action:"Conferir"},patternDay).quote;
 assert.ok(q.author!=="Orientador"&&q.url,"citações com fonte identificada");
}
assert.doesNotMatch(V.visualSummary(todayPattern,true),/falhas automáticas|peso de|penalização|regra de negócio/);
V.model.closed=contextSaved;C.state.firstAccess=contextAccess;V.model.settings.strictness=contextProfile;

// 5.51: sections route directly, preserving the home surface.
C.state.date=C.today();C.go("inicio");const homeMarkup=el("view").innerHTML;
assert.doesNotMatch(homeMarkup,/orb-area-tabs/);
C.go("planejamento");assert.equal(el("view").dataset.area,"planejamento");assert.match(el("view").innerHTML,/data-s3="openPlanner"/);
T.actions.openPlanner();assert.equal(el("view").dataset.area,"planejamento");assert.match(el("view").innerHTML,/Planejamento de estudos/);
T.actions.openStudies();assert.equal(el("view").dataset.area,"organizar");assert.match(el("view").innerHTML,/Meus estudos/);assert.doesNotMatch(el("view").innerHTML,/study-dashboard-grid/);
T.actions.openMethods();assert.equal(el("view").dataset.area,"organizar");assert.match(el("view").innerHTML,/Modalidades de estudo/);
C.go("perfil");assert.match(el("view").innerHTML,/data-s4="mentorOpen"/);assert.match(el("view").innerHTML,/data-s4="viewStats"/);
C.openPreferences("mentor");assert.match(el("view").innerHTML,/id="s4-tone"/);assert.doesNotMatch(el("view").innerHTML,/id="setting-theme"/);
C.openPreferences("appearance");assert.match(el("view").innerHTML,/id="setting-theme"/);assert.doesNotMatch(el("view").innerHTML,/id="s4-tone"/);
C.go("inicio");assert.equal(el("view").innerHTML,homeMarkup,"navegação neutra não muda a tela inicial");
V.actions.viewStats();assert.equal(el("view").dataset.area,"perfil");assert.match(el("view").innerHTML,/id="evo-boss-statistics"/);assert.doesNotMatch(el("view").innerHTML,/<details[^>]+id="evo-boss-statistics"/);
V.actions.mentorOpen();assert.equal(el("view").dataset.area,"perfil");assert.doesNotMatch(el("view").innerHTML,/id="evo-boss-statistics"/);
V.actions.viewTiming();assert.equal(window.OrbitaStage4.section(),"timing");assert.equal(el("view").dataset.area,"perfil");
T.actions.studyStats();assert.equal(el("view").dataset.area,"perfil");assert.match(el("view").innerHTML,/Estatísticas de estudo/);
const d0=C.addDays(C.today(),-2),d1=C.addDays(C.today(),-1),d2=C.today();const xSeries={kind:"week",from:d0,to:d2,days:[{date:d0,studyKnown:true,studyMin:60},{date:d1,studyKnown:false,studyMin:0},{date:d2,studyKnown:true,studyMin:120}]};assert.deepEqual(Array.from(V.timeSeries(xSeries),p=>p.value),[1,null,2]);assert.match(V.studyTrendChart(xSeries),/orb-chart-grid/);assert.match(V.studyTrendChart(xSeries),/class="orb-chart-line actual"/);assert.equal((V.studyTrendChart(xSeries).match(/class="orb-chart-point actual"/g)||[]).length,2);

 // 5.79: alterações prospectivas, liberdade de troca e autoria.
 V.model.settings.strictness="strict";delete V.model.mentor.profileEvents;delete V.model.mentor.operation;
 const originalClosed579=JSON.stringify(V.model.closed);
 assert.equal(V.setBoss("hard"),true);assert.equal(V.profileForDate(C.today()),"strict");
 assert.equal(V.profileForDate(C.addDays(C.today(),1)),"hard");
 assert.equal(V.setBoss("firm"),true);assert.equal(V.profileForDate(C.addDays(C.today(),1)),"firm");
 assert.equal(V.bossRecurring(),false,"exploração no mesmo dia não desencadeia evento");
 assert.equal(JSON.stringify(V.model.closed),originalClosed579);
 assert.equal(V.setBoss("hard",{operation:true}),true);assert.equal(V.setBoss("strict"),true);
 assert.equal(V.model.mentor.operation.end,C.today(),"saída voluntária preservada");
