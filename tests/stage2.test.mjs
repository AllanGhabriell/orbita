import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const original=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const stage2=readFileSync(new URL("../stage2.js",import.meta.url),"utf8");
const store=new Map(),elements=new Map(),listeners={};
const element=id=>{
 if(!elements.has(id))elements.set(id,{id,innerHTML:"",textContent:"",title:"",scrollTop:0,dataset:{},style:{},isConnected:true,
 classList:{add(){},remove(){},toggle(){}},setAttribute(){},removeAttribute(){},addEventListener(){},focus(){},
 querySelector(){return {addEventListener(){},focus(){}}}});
 return elements.get(id);
};
const document={
 body:{dataset:{},classList:{toggle(){}}},
 getElementById:element,querySelectorAll(){return[]},querySelector(){return {content:""}},
 addEventListener(key,cb){(listeners[key]||=[]).push(cb);}
};
const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
const window={matchMedia:()=>({matches:false}),addEventListener(){}};
const location={hash:"#inicio"};
const context={document,localStorage,window,location,history:{replaceState(_a,_b,h){location.hash=h}},
 crypto:{randomUUID:(()=>{let seq=0;return()=>"id-"+(++seq)})()},FormData:class{constructor(f){return f}},
 requestAnimationFrame(){},clearTimeout(){},setTimeout(){},console,Date,Intl,structuredClone};
vm.createContext(context);
vm.runInContext(original,context,{filename:"app.js"});
vm.runInContext(stage2,context,{filename:"stage2.js"});
const C=window.OrbitaCore,S=window.OrbitaStage2.inspect;
const form=values=>({get:k=>values[k]??null,has:k=>Object.hasOwn(values,k),getAll:k=>Array.isArray(values[k])?values[k]:values[k]==null?[]:[values[k]]});
const today=C.today();
function submit(id,values){S.submission(id,form(values))}
const html=()=>element("view").innerHTML;

assert.equal(S.model.entries.length,0);
assert.equal(S.model.blocks.length,0);
assert.ok(html().includes("Primeiro, sua disponibilidade"),"primeiro acesso sem itens");

C.state.availability.weekly[0]={mode:"hours",hours:8};
C.state.availability.weekly[1]={mode:"hours",hours:8};
C.state.availability.weekly[2]={mode:"hours",hours:8};
C.state.availability.weekly[3]={mode:"hours",hours:8};
C.state.availability.weekly[4]={mode:"hours",hours:8};
C.state.availability.weekly[5]={mode:"hours",hours:8};
C.state.availability.weekly[6]={mode:"rest"};
C.save();C.render();
assert.ok(html().includes("Focos do dia"));

submit("s2-block",{title:"Trabalho",color:"#9c84f7"});
assert.equal(S.model.blocks.length,1);
const b=S.model.blocks[0];

submit("s2-entry",{type:"focus",title:"Fazer relatório",date:today,blockId:b.id,estimatedMin:"90",startTime:"09:00",priority:"medium",repeat:"none"});
assert.equal(S.model.entries.length,1);
const focus=S.model.entries[0];
assert.equal(S.kindOn(today,"focus").length,1);
assert.equal(S.hoursFor(today),90);
S.quickRecord(focus.id,today,"done");
assert.equal(S.model.records[focus.id+"@"+today].status,"done");
assert.equal(S.model.records[focus.id+"@"+today].actualMin,undefined);
assert.match(html(),/s2-quick-status/,"concluir possui atalho para menu de situações");
S.quickStatusMenu(focus.id,today,120,120);
assert.match(element("modal-host").innerHTML,/Não realizada/,"menu rápido permite registrar atividade não realizada");
C.closeModal();
S.quickRecord(focus.id,today,"notdone");
assert.equal(S.model.records[focus.id+"@"+today].status,"notdone","foco pode ser marcado como não realizado sem abrir formulário");
S.quickRecord(focus.id,today,"pending");
assert.equal(S.model.records[focus.id+"@"+today],undefined,"situação pendente recupera estado aberto");
S.quickRecord(focus.id,today,"done"); // preserva cenário de foco concluído dos testes seguintes


submit("s2-entry",{type:"task",title:"Comprar caderno",date:today,blockId:"",estimatedMin:"15",priority:"high",repeat:"none"});
assert.equal(S.kindOn(C.addDays(today,1),"task").length,1,"tarefa pendente continua acessível no dia seguinte");
const task=S.model.entries.find(x=>x.type==="task");

C.go("inicio");
assert.match(html(),/task-priority-high/,"prioridade alta aparece visualmente na tela Início");
assert.match(html(),/Prioridade Alta/,"prioridade alta tem rótulo legível");
assert.equal((html().match(/class="task-priority task-priority-/g)||[]).length,1,"o indicador aparece somente na tarefa secundária, não no foco");
task.priority="medium";
C.render();
assert.match(html(),/task-priority-medium/);
assert.match(html(),/Prioridade Média/);
task.priority="low";
C.render();
assert.match(html(),/task-priority-low/);
assert.match(html(),/Prioridade Baixa/);
task.priority="high";
C.render();
assert.match(html(),/data-value="done" title="Concluir"/,"botão de conclusão não foi alterado");


assert.match(html(),/task-priority-high/,"prioridade permanece após ações de registro");
const future=C.addDays(today,1),eventsBefore=S.model.events.length;
S.quickRecord(task.id,future,"done");
assert.equal(S.model.records[task.id+"@"+future],undefined,"bloqueia conclusão futura");
submit("s2-record",{id:task.id,date:future,status:"done",actualMin:"10"});
assert.equal(S.model.records[task.id+"@"+future],undefined,"bloqueia registro detalhado futuro");
assert.equal(S.model.events.length,eventsBefore,"tentativa não gera eventos");
assert.equal(S.kindOn(future,"task").length,1,"consulta futura permanece");
S.quickRecord(task.id,today,"done");
assert.equal(S.kindOn(C.addDays(today,2),"task").length,0,"tarefa concluída deixa de aparecer");

submit("s2-entry",{type:"habit",title:"Correr",date:today,estimatedMin:"30",repeat:"weekdays",repeatEnd:C.addDays(today,28),weekday:[String(C.parse(today).getDay())],numbered:"on"});
const habit=S.model.entries.find(x=>x.type==="habit");
assert.ok(S.occurrence(habit,C.addDays(today,7)),"rotina semanal no dia equivalente");
const nextHabitDate=C.addDays(today,7);
assert.equal(S.occurrence(habit,nextHabitDate).displayTitle,"Correr "+(today.slice(0,7)===nextHabitDate.slice(0,7)?2:1),"numeração mensal reinicia ao mudar de mês");
assert.ok(S.occurrence(habit,C.addDays(today,1))===null,"rotina semanal não aparece em dia não selecionado");
submit("s2-entry",{type:"habit",title:"Ler todos os dias",date:today,repeat:"daily",repeatTermination:"never"});
const daily=S.model.entries.find(x=>x.title==="Ler todos os dias");
assert.equal(daily.recurrence.kind,"daily");
assert.equal(daily.recurrence.end,undefined,"rotina sem fim não recebe data limite");
assert.ok(S.occurrence(daily,C.addDays(today,1)),"rotina diária reaparece amanhã");
S.quickRecord(daily.id,today,"done");
assert.ok(S.occurrence(daily,C.addDays(today,1)),"concluir hoje não remove a rotina de amanhã");
assert.equal(S.occurrence(daily,C.addDays(today,1)).status,"pending","a próxima ocorrência começa pendente");
submit("s2-entry",{type:"habit",title:"Limpeza de 3 em 3 dias",date:today,repeat:"interval",everyDays:"3",repeatTermination:"never"});
const spaced=S.model.entries.find(x=>x.title==="Limpeza de 3 em 3 dias");
assert.ok(S.occurrence(spaced,C.addDays(today,3)),"intervalo de três dias respeitado");
assert.equal(S.occurrence(spaced,C.addDays(today,2)),null,"não aparece antes do intervalo");
submit("s2-entry",{type:"habit",title:"Rotina durante 2 dias",date:today,repeat:"daily",repeatTermination:"date",repeatEnd:C.addDays(today,1)});
const limited=S.model.entries.find(x=>x.title==="Rotina durante 2 dias");
assert.ok(S.occurrence(limited,C.addDays(today,1)));
assert.equal(S.occurrence(limited,C.addDays(today,2)),null,"rotina termina na data configurada");
submit("s2-entry",{type:"habit",title:"Rotina pontual",date:today,repeat:"none"});
const once=S.model.entries.find(x=>x.title==="Rotina pontual");
assert.equal(S.occurrence(once,C.addDays(today,1)),null,"rotina pontual não repete");


submit("s2-pause",{date:today,kind:"imprevisto",reason:"Compromisso familiar"});
assert.equal(S.model.dayPauses[today].kind,"imprevisto");
assert.ok(S.model.events.some(x=>x.kind==="pause_change"),"registra auditoria da pausa");
assert.ok(S.model.dayPauses[today].originalPlannedMinutes>0);

assert.throws(()=>submit("s2-move",{id:focus.id,date:today,target:C.addDays(today,3),reason:"Imprevisto"}),/já foi concluído/,"não remanejar foco já concluído");
S.quickRecord(focus.id,today,"pending");
submit("s2-move",{id:focus.id,date:today,target:C.addDays(today,3),reason:"Imprevisto"});
assert.equal(S.model.records[focus.id+"@"+today].status,"moved");
assert.ok(S.model.events.some(x=>x.kind==="focus_rescheduled"),"preserva histórico do remanejamento");
assert.equal(S.model.entries.filter(x=>x.type==="focus").length,2);
assert.equal(S.model.entries.find(x=>x.origin?.type==="rescheduled").origin.fromId,focus.id);

submit("s2-record",{id:habit.id,date:today,status:"done",actualMin:"22",actualTime:"06:40"});
assert.equal(S.model.records[habit.id+"@"+today].actualMin,22);
assert.equal(S.model.records[habit.id+"@"+today].actualTime,"06:40");

const draft=S.copyPlanDraft(form({kind:"week",origin:today,target:C.addDays(today,7),conflict:"skip"}));
assert.ok(Array.isArray(draft.changes));
assert.ok(draft.changes.every(x=>x.recurrence.kind==="none"));
assert.ok(draft.changes.every(x=>x.date>=C.state.firstAccess));

C.go("organizar");
assert.ok(html().includes("Organizar"));
C.go("planejamento");
assert.ok(html().includes("SEU CALENDÁRIO"));
// O calendário considera sessões de estudo mesmo sem foco ou hábito.
C.state.studies={sessions:[
 {id:"session-calendar-1",date:today,plannedMin:90,archived:false},
 {id:"session-calendar-2",date:today,plannedMin:90,archived:false},
 {id:"session-calendar-hidden",date:today,plannedMin:90,archived:true}
]};
C.state.date=today;
C.go("planejamento");
assert.ok(html().includes("2 sessão(ões) de estudo"),"indicador semanal inclui sessões de estudo não arquivadas");
assert.ok(html().includes("2 ses."),"rótulo compacto apresenta sessões");

// Regressão: um foco recorrente criado num dia fechado pode ser renomeado
// a partir da próxima ocorrência aberta sem reescrever o histórico.
const future1=C.addDays(today,1),future2=C.addDays(today,2),future3=C.addDays(today,3);
submit("s2-entry",{type:"focus",title:"Matemática antiga",date:today,repeat:"daily",repeatTermination:"date",repeatEnd:C.addDays(today,6)});
const recurringFocus=S.model.entries.find(x=>x.title==="Matemática antiga");
S.model.records[recurringFocus.id+"@"+today]={status:"done",actualMin:90};
S.model.closedDays.push(today);
S.model.closedDays.push(future1);
const beforeRecord=JSON.stringify(S.model.records[recurringFocus.id+"@"+today]);
S.submission("s2-entry",form({id:recurringFocus.id,editDate:today,type:"focus",title:"Não permitir",date:today,repeat:"daily",repeatTermination:"date",repeatEnd:C.addDays(today,6),scope:"future"}));
assert.equal(recurringFocus.title,"Matemática antiga","dia fechado não pode ser alterado");
S.model.closedDays.pop();
const nextOpen=S.occurrence(recurringFocus,future1);
assert.ok(nextOpen,"a sequência existente possui ocorrência futura");
S.model.closedDays.push(future1);
S.model.closedDays.push(future2);
S.quickStatusMenu; // método existente deve continuar disponível
S.model.closedDays.splice(S.model.closedDays.indexOf(future2),1);
// Em Organizar, o modelo original já é histórico: o modal abre a próxima
// ocorrência livre, e não a data da criação.
const clickListeners=listeners.click||[];
const editHandler=clickListeners.find(fn=>typeof fn==="function"&&String(fn).includes("data-s2"));
assert.ok(editHandler,"manipulador de edição disponível");
editHandler({target:{closest:()=>({dataset:{s2:"editEntry",id:recurringFocus.id,date:today}})},preventDefault(){}});
const modal=element("modal-host").innerHTML;
assert.match(modal,new RegExp('name="editDate" value="'+future2+'"'),"editar modelo antigo abre primeira ocorrência não fechada");
assert.match(modal,/name="scope"/,"edição de recorrência oferece escopo");
assert.match(modal,/value="future" selected/,"focos recorrentes preferem futuras ocorrências");
submit("s2-entry",{id:recurringFocus.id,editDate:future2,type:"focus",title:"Matemática renomeada",date:future2,repeat:"daily",repeatTermination:"date",repeatEnd:C.addDays(today,6),scope:"future"});
assert.equal(S.occurrence(recurringFocus,today).title,"Matemática antiga","histórico mantém nome original");
assert.equal(S.occurrence(recurringFocus,future1).title,"Matemática antiga","dia fechado intermediário permanece intacto");
assert.equal(S.occurrence(recurringFocus,future2),null,"modelo anterior acaba na véspera do novo");
assert.equal(S.kindOn(future2,"focus").filter(x=>x.title==="Matemática renomeada").length,1,"nova ocorrência não é duplicada");
assert.equal(S.kindOn(future3,"focus").filter(x=>x.title==="Matemática renomeada").length,1,"edição alcança ocorrências seguintes");
assert.equal(JSON.stringify(S.model.records[recurringFocus.id+"@"+today]),beforeRecord,"registro concluído não muda");
assert.equal(S.model.closedDays.includes(today),true,"dia original continua finalizado");

console.log("Etapa 2: verificações de tarefas, focos, conclusão, blocos, recorrência, continuidade, pausa, remanejamento, tempo real e cópias passaram.");

// Edição e conversão de tarefa carregada de uma data encerrada.
{
 const old=C.addDays(today,20),open=C.addDays(today,21),id="carried-conversion-regression";
 S.model.entries.push({id,type:"task",title:"Antiga",date:old,createdAt:old+"T12:00:00",priority:"medium",recurrence:{kind:"none"}});
 S.model.closedDays.push(old);
 submit("s2-entry",{id,type:"task",title:"Editada",date:old,editDate:open,priority:"high",repeat:"none"});
 assert.equal(S.model.entries.find(x=>x.id===id).title,"Editada");
 const next=S.convertEntry(id,open,open,"high","");assert.equal(next.type,"focus");assert.equal(S.allOn(open).some(x=>x.id===id),false);
 const back=S.convertEntry(next.id,open,open,"low","");assert.equal(back.type,"task");assert.equal(back.createdAt,old+"T12:00:00");assert.equal(S.model.closedDays.includes(old),true);
}

// Conversões legadas: recuperar a data real apenas com evidência do evento.
{
 const old=C.addDays(today,-27),open=C.addDays(today,30),convertedAt=open+"T12:00:00";
 const entry={id:"legacy-reminder-age",type:"task",title:"Lembrete convertido",date:open,createdAt:old+"T12:00:00",reminderSourceId:"old-reminder",priority:"high",recurrence:{kind:"none"}};
 S.model.entries.push(entry);S.model.events.push({kind:"entry_created",id:entry.id,date:open,at:convertedAt});
 assert.equal(S.dueAge(entry,open),0);
 assert.equal(S.dueAge(entry,C.addDays(open,4)),4);
 assert.equal(entry.createdAt,old+"T12:00:00","consulta não reescreve registros antigos");
 assert.equal(S.dueAge({...entry,id:"no-event"},open),57,"sem evidência, manter data existente");
 const focus=S.convertEntry(entry.id,open,open,"high","");
 assert.equal(focus.createdAt,convertedAt,"conversão posterior preserva o nascimento da atividade");
 const task=S.convertEntry(focus.id,open,open,"high","");
 assert.equal(S.dueAge(task,open),0);
}
