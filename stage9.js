/* Relatório para IA gerado localmente. */
(function(){
"use strict";
const C=window.OrbitaCore;
if(!C)return;
const statusLabel=x=>({done:"concluída",progress:"parcial/em andamento",notdone:"não realizada",pending:"pendente",moved:"remanejada"}[x]||x);
let textCache="",createdAt=null;

const fmtMinutes=x=>x==null?"não informado":(Math.round(x*100)/100).toLocaleString("pt-BR")+" min";
const hours=x=>x==null?"não informado":(x/60).toFixed(2).replace(".",",")+" h";
const pct=(n,d)=>d>0?(100*n/d).toFixed(1).replace(".",",")+"%":"não calculável (sem registros aplicáveis)";
const value=x=>x===null||x===undefined||x===""?"não informado":String(x);
const dateOf=x=>typeof x==="string"?x.slice(0,10):"";
const known=x=>x!==null&&x!==undefined&&x!==""&&Number.isFinite(Number(x));
const sum=(xs,key)=>xs.reduce((a,x)=>a+(Number(x[key])||0),0);

function make(){
 const s=C.state,plan=s.planner||{},studies=s.studies||{},evo=s.evolution||{},timing=s.timing||{};
 const stage2=window.OrbitaStage2?.inspect,stage7=window.OrbitaStage7?.inspect,V=window.OrbitaStage4?.inspect,index=V?.correctionIndex?.();
 const today=C.today(),start=C.addDays(today,-29),dates=Array.from({length:30},(_,i)=>C.addDays(start,i));
 const closed=evo.closed||{},records=plan.records||{},pauses=plan.dayPauses||{},timer=timing.records||{};
 const sessions=studies.sessions||[],cycles=studies.cycles||[],methods=studies.methods||[];
 const relevant=x=>dateOf(x)>=start&&dateOf(x)<=today;
 const allEvents=[...(plan.events||[]).map(x=>({...x,source:"planejamento"})),...(studies.events||[]).map(x=>({...x,source:"estudos"}))];
 const eventDates=x=>[x.date,x.target,dateOf(x.at),dateOf(x.createdAt),dateOf(x.registeredAt)].filter(Boolean);
 const events=allEvents.filter(x=>eventDates(x).some(relevant));
 const corrections=Object.entries(timer).flatMap(([id,r])=>(r.corrections||[]).filter(x=>relevant(x.registeredAt||x.at||r.startedAt)).map(x=>({sessionId:id,...x})));
 const lines=[],line=t=>lines.push(String(t)),sep=()=>line("=".repeat(72));
 const byDay=[];
 const activeId=timing.active?.sessionId;
 function readTimer(x){
  const t=closed[x.date]?x.timing:timer[x.id]||x.timing;if(!t)return null;
  const live=activeId===x.id&&!closed[x.date];
  const study=live?stage7.studyMs(t):Number(t.studyMs)||0,rest=live?stage7.pauseMs(t):Number(t.pauseMs)||0;
  return {studyMs:study,pauseMs:rest,record:t,live};
 }
 const grouped=new Map();
 for(const x of sessions)if(!x.archived&&x.date&&x.date<=today){
  if(!grouped.has(x.date))grouped.set(x.date,[]);
  grouped.get(x.date).push(x);
 }
 const history=[];
 const keys=new Set([...dates,...grouped.keys(),...Object.keys(closed).filter(d=>d<=today)]);
 for(const d of [...keys].sort()){
  const snap=closed[d],activities=d<start?[]:(snap?snap.activities||[]:stage2.allOn(d)).filter(a=>!a.removedEvidence).map(a=>({...a,status:(!snap&&a.record?.status)||a.status||"pending"}));
  const ss=(snap?snap.studies||[]:grouped.get(d)||[]).map(x=>({...V.effectiveStudy(x,d,index),date:d,source:snap?"fechamento definitivo":"sessão em aberto"}));
  let planned=0,actual=0,actualKnown=0,done=0,notdone=0,partial=0,studyPause=0;
  const enriched=ss.map(x=>{
   const tr=readTimer(x);
   const duration=x.durationCorrected?x.actualMin:tr?.live?tr.studyMs/60000:known(x.actualMin)?Number(x.actualMin):tr&&tr.studyMs>0?tr.studyMs/60000:null;
   const status=x.status||"pending";
   const est=known(x.plannedMin)?Number(x.plannedMin):null;
   if(est!==null)planned+=est;
   if(duration!==null){actual+=duration;actualKnown++;}
   if(status==="done")done++;
   if(status==="notdone")notdone++;
   if(status==="progress")partial++;
   studyPause+=(tr?.pauseMs||0)/60000;
   return {...x,duration,planned:est,tr,status};
  });
  const rest=snap?snap.pause:pauses[d];
  const availability=snap?snap.availability:d===today?C.resolveAvailability(d):evo.dayContexts?.[d]?.availability||s.availability?.overrides?.[d];
  const dayEvents=d<start?[]:events.filter(x=>eventDates(x).includes(d));
  const dayCorrections=d<start?[]:corrections.filter(x=>dateOf(x.registeredAt||x.at)===d);
  history.push({date:d,closed:!!snap,activities,ss:enriched,planned,actual,actualKnown,done,notdone,partial,studyPause,rest,availability,dayEvents,dayCorrections});
  if(d>=start)byDay.push(history.at(-1));
 }
 const all=byDay.flatMap(x=>x.ss),acts=byDay.flatMap(x=>x.activities);
 const dayWithStudy=byDay.filter(x=>x.actual>0).length,withoutTime=byDay.filter(x=>x.actualKnown===0).length;
 const doneActivities=acts.filter(x=>x.status==="done").length;
 const doneStudies=all.filter(x=>x.status==="done").length;
 const plannedSessions=all.length;
 const tasks=acts.filter(x=>x.type==="task"),foci=acts.filter(x=>x.type==="focus"),habits=acts.filter(x=>x.type==="habit");
 const plannedTotal=sum(byDay,"planned"),actualTotal=sum(byDay,"actual"),pauseTotal=sum(byDay,"studyPause");
 const distribution=new Map();
 for(const x of all){const key=[x.discipline||"Não informada",x.cycle||cycles.find(c=>c.id===x.cycleId)?.title||x.area||"Sem ciclo"].join(" / ");const z=distribution.get(key)||{planned:0,actual:0,known:0,sessions:0,done:0};z.planned+=x.planned||0;z.actual+=x.duration||0;z.known+=x.duration!==null?1:0;z.sessions++;z.done+=x.status==="done"?1:0;distribution.set(key,z);}
 const week=C.firstDayOfWeek(today),shift=(d,n)=>C.addDays(d,n);
 const range=(from,to)=>byDay.filter(d=>d.date>=from&&d.date<=to);
 const current=range(week,today),previous=range(shift(week,-7),shift(today,-7));
 const day=byDay.at(-1);
 const timed=rows=>rows.some(d=>d.actualKnown)?hours(sum(rows,"actual")):"sem duração registrada";
 function summary(rows){
  const ss=rows.flatMap(d=>d.ss),acts=rows.flatMap(d=>d.activities);
  const count=status=>ss.filter(x=>x.status===status).length;
  const tasks=type=>{const a=acts.filter(x=>x.type===type);return a.filter(x=>x.status==="done").length+"/"+a.length;};
  const evidence=ss.map(x=>x.evidence).filter(e=>e&&known(e.questions)&&known(e.correct)&&e.questions>0);
  return "Estudo: "+timed(rows)+" | previsto: "+(ss.some(x=>x.planned!=null)?hours(sum(rows,"planned")):"sem previsão")+" | pausas: "+(ss.some(x=>x.tr)?hours(sum(rows,"studyPause")):"sem registro")+
   "\nSessões: "+ss.length+" | concluídas: "+count("done")+" | parciais/em andamento: "+count("progress")+" | não realizadas: "+count("notdone")+" | pendentes: "+count("pending")+" | com duração: "+sum(rows,"actualKnown")+
   "\nDias com tempo positivo: "+rows.filter(d=>d.actual>0).length+" de "+rows.length+" | dias finalizados: "+rows.filter(d=>d.closed).length+" | focos concluídos: "+tasks("focus")+" | rotinas: "+tasks("habit")+" | ocorrências de tarefas: "+tasks("task")+
   (evidence.length?"\nQuestões com resultado: "+sum(evidence,"correct")+"/"+sum(evidence,"questions")+" acertos ("+pct(sum(evidence,"correct"),sum(evidence,"questions"))+")":"");
 }
 function subjects(rows){
  const groups=new Map();
  for(const d of rows)for(const x of d.ss){
   const name=x.discipline||"Matéria não informada";
   if(!groups.has(name))groups.set(name,[]);
   groups.get(name).push(x);
  }
  for(const [name,xs] of [...groups].sort((a,b)=>sum(b[1],"duration")-sum(a[1],"duration"))){
   const n=xs.filter(x=>x.duration!=null).length;
   line("• "+name+": "+(n?hours(sum(xs,"duration")):"sem duração registrada")+" | "+n+"/"+xs.length+" com tempo | "+xs.filter(x=>x.status==="done").length+" concluídas");
  }
 }
 const missing=rows=>!rows.some(d=>d.actualKnown)||rows.some(d=>d.ss.some(x=>["progress","done"].includes(x.status)&&x.duration==null));
 function trend(a,b){
  if(missing(a)||missing(b))return "dados insuficientes para comparar o tempo de estudo";
  const delta=Math.round((sum(a,"actual")-sum(b,"actual"))*100/60)/100;
  return (delta>0?"aumento":delta<0?"queda":"estabilidade")+" no tempo registrado ("+(delta>0?"+":"")+hours(delta*60)+")";
 }
 sep();line("ÓRBITA — RELATÓRIO PARA IA");sep();
 line("Gerado em "+new Date().toLocaleString("pt-BR")+" | primeiro acesso: "+value(s.firstAccess));
 line("EVOLUÇÃO SEMANAL — "+week+" a "+today+(day.closed?"":" (parcial até agora)"));
 line("Frente aos mesmos dias da semana anterior: "+trend(current,previous)+".");
 const completed=rows=>sum(rows,"done"),active=rows=>rows.filter(d=>d.actual>0).length;
 if(!missing(current)&&!missing(previous)){
  const changes=[Math.round((sum(current,"actual")-sum(previous,"actual"))*100/60),active(current)-active(previous),completed(current)-completed(previous)];
  const up=changes.some(x=>x>0),down=changes.some(x=>x<0);
  line("Ritmo de estudo registrado: "+(up&&down?"indicadores mistos":up?"em evolução":down?"em queda":"estável")+" (tempo, dias de estudo e sessões concluídas).");
 }
 line("Dias com estudo registrado: "+active(previous)+" → "+active(current)+" | sessões concluídas: "+completed(previous)+" → "+completed(current)+" (anterior → atual).");
 line(summary(current));subjects(current);
 line("Referência: "+shift(week,-7)+" a "+shift(today,-7));
 line(summary(previous));
 line("Última semana completa ("+shift(week,-7)+" a "+shift(week,-1)+") frente à anterior: "+trend(range(shift(week,-7),shift(week,-1)),range(shift(week,-14),shift(week,-8)))+".");
 line("A tendência descreve o volume documentado. Dias em aberto e lacunas podem alterar a comparação. Horas, isoladamente, não demonstram aprendizagem.");
 line("");line("HOJE — "+today+" | "+(day.closed?"finalizado":"em andamento"));
 line(summary([day]));
 line("");line("SEMANA ATUAL — DIA A DIA");
 const labels={work:"atividade",rest:"descanso",excused:"ausência justificada",unknown:"sem classificação"};
 for(const d of current){
  const kind=V.dayClassification({date:d.date,studies:d.ss,activities:d.activities,pause:d.rest,availability:d.availability},d.closed);
  line(d.date+" | "+labels[kind]+" | "+(d.closed?"finalizado":"aberto")+" | "+timed([d])+" | "+d.done+"/"+d.ss.length+" sessões concluídas"+(d.rest?" | "+JSON.stringify(d.rest):""));
  for(const x of d.ss)line("  • "+[x.discipline,x.topic,x.purpose].filter(Boolean).join(" · ")+" | "+statusLabel(x.status)+" | "+fmtMinutes(x.duration)+(x.tr?.live?" (cronômetro ativo, provisório)":"")+(x.durationCorrected?" (retificado)":""));
  for(const a of d.activities)line("  • "+a.type+" | "+value(a.displayTitle||a.title)+" | "+value(statusLabel(a.status)));
 }
 line("");line("PERFIL E TRAJETÓRIA");
 for(const g of s.goals||[]){
  line("Objetivo "+(g.id===s.primaryGoalId?"principal ":"")+value(g.title)+" | "+(g.archived?"arquivado":g.completedAt?"concluído":"ativo")+" | prazo: "+value(g.deadline)+" | "+value(g.description));
  for(const step of g.steps||[])line("  • "+step.title+" | "+(step.done?"concluída":"pendente"));
 }
 const overall=V.mentorOverall();
 line("Orientador — "+(V.evaluationMode()==="historical"?"média histórica":"avaliação geral atual")+": "+(overall.score==null?"sem nota":overall.score+"/100")+(overall.provisional?" (provisória)":""));
 line("Estudo acumulado em todo o histórico disponível até hoje: "+timed(history)+" | dias com tempo positivo: "+history.filter(d=>d.actual>0).length);
 subjects(history);
 line("Semanas com sessões no histórico (início da semana | tempo registrado | dias com tempo | sessões concluídas/total)");
 const weeks=new Map();
 for(const d of history)if(d.ss.length){
  const key=C.firstDayOfWeek(d.date);
  if(!weeks.has(key))weeks.set(key,[]);
  weeks.get(key).push(d);
 }
 for(const [key,rows] of [...weeks].reverse())line(key+(key===week?" (até hoje)":"")+" | "+timed(rows)+" | "+rows.filter(d=>d.actual>0).length+" | "+sum(rows,"done")+"/"+rows.flatMap(d=>d.ss).length);
 line("");sep();line("DETALHAMENTO DOS ÚLTIMOS 30 DIAS");sep();
 line("Período inclusivo: "+start+" a "+today+" (30 dias corridos)");
 line("Origem: registros locais/sincronizados disponíveis no Órbita no momento da geração.");
 line("Finalidade: documentação factual para análise externa, sem julgamento ou atribuição de culpa.");
 line("Cobertura: "+byDay.filter(x=>x.closed).length+" dias finalizados; "+(30-byDay.filter(x=>x.closed).length)+" dias não finalizados.");
 line("Nota: ausências de registros não comprovam ausência de estudo ou descumprimento.");
 line("Nota: horas previstas e realizadas são medidas diferentes; conclusão sem tempo registrado não cria minutos fictícios.");
 line("Nota: tarefas recorrentes são contadas por ocorrência; tarefas secundárias não recorrentes podem aparecer pendentes em vários dias e NÃO representam novas obrigações independentes.");
 line("Nota: tempos derivados de registros de cronometragem em andamento são provisórios.");
 line("Nota: edições anteriores só podem ser recuperadas quando existe histórico/evento documentado.");
 line("Nota: registros atuais de dias não finalizados podem ser alterados após este relatório.");
 line("");
 sep();line("1. RESUMO EXECUTIVO");sep();
 line("Horas de estudo previstas: "+(all.some(x=>x.planned!=null)?hours(plannedTotal):"sem previsão"));
 line("Horas de estudo efetivamente informadas/registradas: "+timed(byDay));
 if(all.some(x=>x.duration!=null))line("Média de tempo registrado por dia com duração: "+hours(actualTotal/(30-withoutTime)));
 line("Dias com tempo de estudo registrado: "+dayWithStudy+"/30");
 line("Dias sem duração de estudo registrada: "+withoutTime+"/30");
 line("Sessões planejadas encontradas: "+plannedSessions+"; concluídas: "+doneStudies+"; não realizadas: "+all.filter(x=>x.status==="notdone").length+"; parciais/em andamento: "+all.filter(x=>x.status==="progress").length);
 line("Sessões com duração efetiva disponível: "+all.filter(x=>x.duration!==null).length);
 line("Sessões com cronômetro registrado: "+all.filter(x=>!!x.tr).length);
 line("Tempo registrado de pausas de cronômetro: "+(all.some(x=>x.tr)?hours(pauseTotal):"sem registro"));
 line("Ocorrências de tarefas/focos/rotinas no período: "+acts.length+"; concluídas: "+doneActivities);
 line("Percentual de conclusão de ocorrências de atividades: "+pct(doneActivities,acts.length));
 line("Percentual de conclusão das sessões: "+pct(doneStudies,plannedSessions));
 line("Focos: "+foci.length+" ocorrências; "+foci.filter(x=>x.status==="done").length+" concluídas.");
 line("Tarefas secundárias: "+tasks.length+" aparições; "+new Set(tasks.map(x=>x.id)).size+" identificadores únicos; "+tasks.filter(x=>x.status==="done").length+" aparições concluídas.");
 line("Rotinas: "+habits.length+" ocorrências; "+habits.filter(x=>x.status==="done").length+" concluídas.");
 line("Dias com descanso registrado ou configurado: "+byDay.filter(x=>!!x.rest||x.availability?.mode==="rest").length);
 line("Eventos documentados no período: "+events.length+"; correções manuais do cronômetro: "+corrections.length);
 line("");
 sep();line("2. DESEMPENHO POR MATÉRIA E CICLO");sep();
 for(const [name,z] of [...distribution.entries()].sort((a,b)=>b[1].actual-a[1].actual))line(name+": planejado "+hours(z.planned)+"; registrado "+(z.known?hours(z.actual):"sem duração registrada")+"; "+z.known+"/"+z.sessions+" com tempo; "+z.done+" concluídas.");
 if(!distribution.size)line("Nenhuma sessão disponível no período.");
 line("Ciclos cadastrados: "+(cycles.length?cycles.map(c=>c.title+" ["+(c.archived?"arquivado":"ativo")+"]").join("; "):"nenhum cadastrado"));
 line("");
 sep();line("3. HISTÓRICO DIÁRIO DOS ÚLTIMOS 30 DIAS");sep();
 for(const d of byDay){
  line("");line("-".repeat(64));line("DATA "+d.date+" | "+(d.closed?"FINALIZADA":"NÃO FINALIZADA"));
  line("Estudo previsto: "+(d.ss.some(x=>x.planned!=null)?hours(d.planned):"sem previsão")+" | realizado registrado: "+timed([d])+" | pausas de cronômetro: "+(d.ss.some(x=>x.tr)?hours(d.studyPause):"sem registro"));
  line("Disponibilidade: "+(d.availability?JSON.stringify(d.availability):"não informada"));
  line("Descanso ou pausa excepcional: "+(d.rest?JSON.stringify(d.rest):"sem registro"));
  line("Sessões ("+d.ss.length+"):");
  if(!d.ss.length)line("  Nenhuma sessão identificada.");
  for(const x of d.ss){
   line("  • "+(x.discipline||"Matéria não informada")+" | tópico: "+value(x.topic)+" | ciclo: "+value(x.cycle||cycles.find(c=>c.id===x.cycleId)?.title||x.area)+" | modalidade: "+value(x.method||methods.find(m=>m.id===x.methodId)?.title)+" | estado: "+value(statusLabel(x.status)));
   line("    Planejado: "+fmtMinutes(x.planned)+" | realizado: "+fmtMinutes(x.duration)+" | horário previsto: "+value(x.startTime)+" | horário real de início: "+value(x.tr?.record?.startedAt)+" | encerramento: "+value(x.tr?.record?.finishedAt));
   line("    Pausas: "+(x.tr?fmtMinutes(x.tr.pauseMs/60000):"não registradas")+" | origem: "+x.source+(x.tr?.live?" (cronômetro ativo, duração provisória)":""));
   if(x.evidence)line("    Evidências acadêmicas declaradas: "+JSON.stringify(x.evidence));
   if(x.tr?.record?.pauses?.length)for(const p of x.tr.record.pauses)line("    Intervalo: "+JSON.stringify(p));
  }
  line("Atividades ("+d.activities.length+"):");
  if(!d.activities.length)line("  Nenhuma atividade identificada.");
  for(const a of d.activities){
   const rec=d.closed?{}:records[a.id+"@"+d.date]||a.record||{};
   line("  • "+(a.type||"atividade")+" | "+value(a.displayTitle||a.title)+" | estado: "+value(statusLabel(rec.status||a.status))+" | prioridade: "+value(a.priority));
   line("    Criada em: "+value(a.createdAt)+" | data de origem: "+value(a.date)+" | previsão de início: "+value(a.startTime)+" | execução registrada: "+value(rec.actualTime||a.actualTime)+" | duração planejada: "+fmtMinutes(a.estimatedMin)+" | duração realizada: "+fmtMinutes(known(rec.actualMin)?rec.actualMin:a.actualMin));
   line("    Prazo: "+value(a.dueDate)+" | registro em: "+value(rec.markedAt||a.recordedAt)+" | recorrência: "+JSON.stringify(a.recurrence||{kind:"none"})+" | observações: "+value(a.description||a.notes||rec.reason));
  }
  if(d.dayEvents.length){line("Alterações e eventos do dia:");for(const ev of d.dayEvents)line("  • "+JSON.stringify(ev));}
  if(d.dayCorrections.length){line("Correções de cronometragem registradas neste dia:");for(const x of d.dayCorrections)line("  • "+JSON.stringify(x));}
  if(!d.ss.length&&!d.activities.length&&!d.rest)line("Sem compromissos ou execução identificados; não é possível concluir se houve inatividade real.");
 }
 line("");sep();line("4. OCORRÊNCIAS QUE PODEM MERECER ESCLARECIMENTO");sep();
 for(const d of byDay){
  const miss=d.ss.filter(x=>x.status==="notdone").length;
  const missing=d.ss.filter(x=>x.status==="done"&&x.duration===null).length;
  const unfinished=d.activities.filter(x=>x.status==="notdone").length;
  if(miss||missing||unfinished)line(d.date+": "+miss+" sessões declaradas não realizadas; "+missing+" sessões concluídas sem duração informada; "+unfinished+" atividades marcadas como não realizadas.");
 }
 line("Possíveis dificuldades ou procrastinação não podem ser afirmadas com base apenas nas horas ou na falta de registro.");
 line("Motivações, justificativas, saúde, disponibilidade real e circunstâncias não registradas devem ser esclarecidas diretamente com o usuário.");
 line("Reconhecimentos objetivos: "+dayWithStudy+" dias com duração de estudo registrada e "+doneActivities+" ocorrências de atividades concluídas.");
 line("");
 sep();line("5. ALTERAÇÕES DOCUMENTADAS E FONTES");sep();
 if(!events.length)line("Nenhum evento de edição disponível para este período.");
 for(const ev of events)line("EVENTO "+JSON.stringify(ev));
 if(!corrections.length)line("Nenhuma correção manual de cronômetro encontrada neste período.");
 for(const c of corrections)line("CORREÇÃO "+JSON.stringify(c));
 for(const c of evo.events||[])if(c.kind==="study_duration_correction"&&relevant(c.date))line("RETIFICAÇÃO "+c.date+" | "+(c.reverted?"desfeita":fmtMinutes(c.minutes)));
 line("Fontes: planner.entries, planner.records, planner.overrides, planner.events, planner.dayPauses, studies.sessions, studies.cycles, studies.events, timing.records, evolution.closed, availability.");
 line("Limitação: o aplicativo não preserva obrigatoriamente todas as versões anteriores de cada campo, portanto não se deve presumir reconstituição completa de planos originais.");
 line("Limitação: atividades sem registro de duração não são convertidas em zero minutos confirmados.");
 const evaluator=window.OrbitaStage4?.inspect;if(evaluator?.displayRating){line("");sep();line("AVALIAÇÕES DO ORIENTADOR — "+(evaluator.evaluationMode()==="historical"?"perspectiva histórica":"perspectiva atual"));for(const d of dates){const snap=closed[d];if(!snap)continue;const r=evaluator.displayRating(snap,true);line(d+" · "+(r.rate==null?"sem nota":r.rate+"/100")+" · "+({gentle:"Compreensivo",firm:"Equilibrado",strict:"Exigente",hard:"Implacável"}[r.profile]||"perfil não identificado"));}line("As notas exibidas seguem a preferência vigente; os registros e avaliações originais permanecem preservados.");}
 line("Fim do relatório.");
 return lines.join("\n");
}
function panel(){
 return '<div id="csa-export" style="margin-top:22px"><details><summary style="cursor:pointer;display:flex;align-items:center;justify-content:flex-end;gap:7px;min-height:28px;color:var(--muted,inherit);font-size:12px;opacity:.72"><span aria-hidden="true">▤</span><span>Relatório para IA</span></summary>'+
 '<div class="card section-stack" style="margin-top:12px;padding:16px"><p class="note">Consulte hoje, a evolução semanal e o histórico de estudos. Revise os dados antes de compartilhar. Nenhuma informação será enviada automaticamente.</p>'+
 '<div class="row"><button type="button" class="btn small primary" data-csa="generate">Gerar relatório</button><button type="button" class="btn small ghost" data-csa="copy" disabled>Copiar texto</button><button type="button" class="btn small ghost" data-csa="download" disabled>Baixar TXT</button></div>'+
 '<label for="csa-preview" class="note">Prévia do documento</label><textarea id="csa-preview" readonly rows="11" spellcheck="false" placeholder="O relatório aparecerá aqui depois de gerado." style="width:100%;min-height:220px;resize:vertical"></textarea><small id="csa-status" class="note" role="status">Nenhum relatório gerado.</small></div></details></div>';
}
function decorate(route,html){return route==="perfil"?html+panel():html;}

document.addEventListener("click",async event=>{
 const b=event.target.closest?.("[data-csa]");if(!b)return;
 const box=document.getElementById("csa-export");if(!box)return;
 const preview=box.querySelector("#csa-preview"),status=box.querySelector("#csa-status");
 try{
  const action=b.dataset.csa;
  if(action==="generate"){
   textCache=make();createdAt=new Date();
   preview.value=textCache;box.querySelectorAll('[data-csa="copy"],[data-csa="download"]').forEach(x=>x.disabled=false);
   status.textContent="Relatório gerado agora. "+textCache.length.toLocaleString("pt-BR")+" caracteres. Gere novamente após modificar os registros.";
  }else if(action==="copy"){
   if(!textCache)throw Error("Gere um relatório primeiro.");
   try{await navigator.clipboard.writeText(textCache);}catch{
    preview.focus();preview.select();if(!document.execCommand("copy"))throw Error("Cópia automática indisponível. Selecione e copie o texto manualmente.");
   }
   status.textContent="Texto copiado.";
  }else if(action==="download"){
   if(!textCache)throw Error("Gere um relatório primeiro.");
   const blob=new Blob(["\uFEFF",textCache],{type:"text/plain;charset=utf-8"});
   const url=URL.createObjectURL(blob),a=document.createElement("a");
   a.href=url;a.download="orbita-relatorio-ia-"+C.today()+".txt";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   status.textContent="Arquivo TXT solicitado ao navegador.";
  }
 }catch(error){status.textContent=error?.message||"Falha ao gerar relatório.";C.notify(status.textContent);}
});
window.OrbitaAIExport={decorate,makeReport:make};
C.render();
})();