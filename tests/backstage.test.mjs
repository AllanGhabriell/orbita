import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../stage4.js",import.meta.url),"utf8");
const block=source.slice(source.indexOf("/* Datas especiais:"),source.indexOf("let ratingProfile=null"));
assert.ok(!block.includes("function weeklyBackstage"));assert.ok(!block.includes("const backstageLibrary="));
let currentDay="2026-12-01";
const storage=new Map(),C={state:{settings:{}},preferenceSection:"about"},today=()=>currentDay,parse=d=>new Date(d+"T12:00:00"),add=(d,n)=>{const v=parse(d);v.setDate(v.getDate()+n);return v.getFullYear()+"-"+String(v.getMonth()+1).padStart(2,"0")+"-"+String(v.getDate()).padStart(2,"0")},esc=v=>String(v).replaceAll("<","&lt;");
const rendered=[],header={insertAdjacentHTML:(p,s)=>rendered.push(s)},view={dataset:{},querySelector:()=>header};
const make=()=>new Function("C","today","parse","add","localStorage","bossColors","bossNames","E","A","bossRobot","$","window","const ev={settings:{},mentor:{hardAdmitted:\"preservado\"}},state=C.state,mentorTone=()=>\"firm\";\n"+block+"\nreturn {unlockSpecial:secretReminderCreated,specialUnlocked,bleach:{id:bleachId,lines:bleachLines,cues:bleachCues,segments:bleachSegments,delay:bleachDelay,chat:bleachChat,panel:bleachPanel,isBleach,chapters:bleachChapters,unlocked:bleachUnlocked,chapterFor:bleachChapterFor,musicFor:bleachMusicFor,gates:bleachGates,controls:bleachControls},admission:backstageAdmission,section:backstageSection,chat:backstageChat,transition:transitionBackstage,dates:seasonalDates,easter:easterDate,options:seasonalOptions,conversation:seasonalConversation,reset:resetStory,encounter:storyEncounter,home:seasonalHome,memory:backstageState,record:storyRecord,reveal:storyReveal,delay:storyDelay,history:backstageHistory,label:seasonalLabelMarkup,occasions:seasonalOccasions,attachment:backstageAttachment,images:backstageImages,entry:backstageEntry,egg:backstageEgg,daily:dailyBackstage,narrative:narrativeEpisodes,narrativeRare,narrativeFestivals,cleanDaily:cleanDailyNarrative,current:currentBackstage,unread:backstageUnread,rememberRead:rememberBackstageRead,about:aboutBackstage,mentor:ev.mentor};")(C,today,parse,add,{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},{gentle:"green",firm:"blue",strict:"purple",hard:"red"},{gentle:"Compreensivo",firm:"Equilibrado",strict:"Exigente",hard:"Implacável"},esc,esc,p=>"<svg></svg>",()=>view,{matchMedia:()=>({matches:false})});
const t=make();
assert.equal(t.section("inicio"),"");assert.equal(t.section("planejamento"),"");assert.equal(t.section("configuracoes"),"about");C.preferenceSection="mentor";assert.equal(t.section("configuracoes"),"mentor");
assert.ok(t.chat(t.narrative[0].lines,"x").includes("s4-backstage-bubble"));assert.ok(!t.chat(t.narrative[0].lines,"x").includes("<button"));
assert.equal(t.transition("gentle","hard",true)[1][0],"hard");
C.state.settings.motion=false;assert.ok(!t.chat(t.narrative[0].lines,"x",{animate:true}).includes("s4-backstage-motion"));
assert.equal(t.section("evolucao"),"");
console.log("Escopo e acessibilidade dos Bastidores.");

assert.equal(t.easter(2026),"2026-04-05");
assert.equal(t.easter(2027),"2027-03-28");
assert.equal(t.easter(2028),"2028-04-16");
for(const [d,id] of [["2026-02-16","carnival"],["2026-02-17","carnival"],["2027-02-09","carnival"],["2026-02-18","ash"],["2026-04-03","passion"],["2026-06-04","corpus"],["2026-06-24","junina"],["2026-05-10","mothers"],["2026-08-09","fathers"],["2026-10-31","halloween"],["2026-12-25","christmas"],["2026-04-01","april"],["2026-06-12","love"]])assert.ok(t.dates(d).some(x=>x.id===id),d);
assert.equal(t.dates("2026-12-01").length,0);
for(const d of ["2026-02-17","2026-04-01","2026-06-12","2026-06-24","2026-10-31","2026-12-25"])assert.equal(new Set(t.conversation(d).lines.map(x=>x[0])).size,4);
assert.notEqual(t.conversation("2026-10-31").id,t.conversation("2027-10-31").id);
C.state.settings.seasonal={voices:false};assert.equal(t.conversation("2026-12-25"),null);
C.state.settings.seasonal={enabled:false};assert.equal(t.conversation("2026-12-25"),null);
C.state.settings.seasonal={};C.state.date="2026-10-31";rendered.length=0;t.home("inicio");assert.ok(rendered.join("").includes("Halloween"));assert.equal(view.dataset.festival,"halloween");
C.state.settings.seasonal={labels:false};rendered.length=0;t.home("inicio");assert.ok(!rendered.join("").includes("s4-date-special"));
C.state.settings.seasonal={};rendered.length=0;t.home("configuracoes");assert.equal(rendered.length,0);
const before=JSON.stringify(C.state);t.reset();assert.equal(t.encounter("hard"),false);assert.equal(t.encounter("hard"),true);assert.equal(t.memory().hardSeen,false);assert.equal(JSON.stringify(C.state),before);
t.reset();assert.equal(t.encounter("hard"),false);
const priorMemory=JSON.parse(storage.get("orbita:backstage:v2"));priorMemory.release="legacy-version";storage.set("orbita:backstage:v2",JSON.stringify(priorMemory));
C.release="new-release";const upgraded=make();assert.equal(upgraded.encounter("hard"),true);assert.equal(make().encounter("hard"),true);
const previousDay=upgraded.daily("2026-12-01",()=>0);C.release="another-release";assert.equal(make().daily("2026-12-01",()=>.99).id,previousDay.id);
upgraded.reset();assert.equal(make().encounter("hard"),false,"somente o reset explícito limpa a memória");
console.log("5.86: calendário móvel, cenas comemorativas, isolamento, preferências e persistência narrativa entre versões.");

currentDay="2026-10-31";C.state.date=currentDay;C.state.settings.motion=true;C.state.settings.seasonal={};
rendered.length=0;t.home("inicio");assert.equal(view.dataset.festival,"halloween");assert.ok(rendered.join("").includes("s4-festival-halloween"));
rendered.length=0;t.home("inicio");assert.ok(!rendered.join("").includes("s4-festival-halloween"));
C.state.date="2026-12-25";rendered.length=0;t.home("inicio");assert.equal(view.dataset.festival,undefined);assert.ok(rendered.join("").includes("Natal"));
C.state.date=currentDay;C.state.settings.seasonal={labels:false};rendered.length=0;t.home("inicio");assert.equal(view.dataset.festival,"halloween");assert.ok(!rendered.join("").includes("s4-date-special"));
C.state.settings.seasonal={theme:false};rendered.length=0;t.home("inicio");assert.equal(view.dataset.festival,undefined);assert.ok(rendered.join("").includes("Halloween"));
C.state.settings.seasonal={enabled:false};rendered.length=0;t.home("inicio");assert.equal(view.dataset.festival,undefined);assert.equal(rendered.length,0);
C.state.settings.seasonal={};currentDay="2026-12-25";C.state.date=currentDay;C.state.timing={active:{sessionId:"x"}};rendered.length=0;t.home("inicio");assert.equal(view.dataset.festival,"christmas");assert.ok(!rendered.join("").includes("s4-festival-christmas"));
C.state.timing.active=null;C.state.settings.motion=false;rendered.length=0;t.home("inicio");assert.ok(!rendered.join("").includes("s4-festival-christmas"));
t.home("perfil");assert.equal(view.dataset.festival,undefined);

assert.equal(t.narrative.length,33);assert.equal(Object.keys(t.narrativeFestivals).length,18);
t.reset();C.state.settings.motion=true;C.state.settings.seasonal={};const lines=t.narrative[0].lines,id="daily-v2-2026-11-29-aposta",cap="Bastidores";
assert.equal(t.record(id,lines,cap).shown,0);
assert.ok(t.chat(lines,id,{play:true}).includes('data-story-index="0"')&&t.chat(lines,id,{play:true}).includes("s4-backstage-typing"));
assert.equal(t.reveal(id,3),3);assert.equal(t.reveal(id,1),3);
assert.equal(make().record(id,lines,cap).shown,3);
assert.equal(t.reveal(id,999),lines.length);
assert.ok(t.history("week-other").includes(id));
assert.ok(!t.history(id).includes(id));
const otherId="daily-v2-2026-11-30-foto";t.record(otherId,t.narrative[1].lines,"Encontro");
C.state.settings.motion=false;t.chat(t.narrative[1].lines,otherId,{play:true});assert.equal(t.memory().stories[otherId].shown,t.narrative[1].lines.length);
assert.ok(t.delay("hard","Sim.")>t.delay("gentle","Sim."));
t.reset();assert.equal(Object.keys(t.memory().stories).length,0);
const label="Dia das Crianças · Nossa Senhora Aparecida";
for(let i=0;i<3;i++){const html=t.label(label,i);assert.ok(html.includes('data-label-state="'+i+'"'));assert.ok(html.includes(label));assert.ok(html.includes("s4-date-star"));assert.ok(!html.includes("modal"));}
C.state.settings.seasonal={};C.state.date="2026-12-01";rendered.length=0;t.home("inicio");assert.equal(rendered.length,0);
C.state.date="2026-10-12";rendered.length=0;t.home("inicio");assert.ok(rendered.join("").includes('data-label-state="1"'));
console.log("5.91: repertório, narrativa persistente, digitação, arquivo e datas expansíveis.");

currentDay="2026-12-01";C.state.settings.seasonal={};C.state.date="2026-12-24";rendered.length=0;t.home("inicio");assert.equal(view.dataset.festival,undefined);assert.ok(rendered.join("").includes("Véspera de Natal"));assert.ok(!rendered.join("").includes("seasonalEdit"));
currentDay="2026-12-25";rendered.length=0;t.home("inicio");assert.equal(view.dataset.festival,"christmas");assert.ok(!rendered.join("").includes("seasonalEdit"));
C.state.date="2027-12-25";rendered.length=0;t.home("inicio");assert.equal(view.dataset.festival,undefined);assert.ok(!rendered.join("").includes("seasonalEdit"));
C.state.date="2026-12-25";rendered.length=0;t.home("fechamento");assert.equal(view.dataset.festival,"christmas");
C.state.settings.seasonal={mode:0,zoom:130};rendered.length=0;t.home("inicio");assert.ok(rendered.join("").includes('data-label-state="0"'));assert.ok(rendered.join("").includes('--seasonal-zoom:1.3'));
C.state.settings.seasonal={occasions:{christmas:{enabled:false,label:"Natal"}}};rendered.length=0;t.home("inicio");assert.equal(view.dataset.festival,undefined);assert.equal(rendered.length,0);C.state.date="2027-12-24";rendered.length=0;t.home("inicio");assert.equal(rendered.length,0);
C.state.settings.seasonal={occasions:{christmas:{theme:false,label:"Natal"}}};C.state.date="2026-12-25";rendered.length=0;t.home("inicio");assert.equal(view.dataset.festival,undefined);assert.ok(rendered.join("").includes("Natal"));
console.log("5.93: data real, histórico, ano futuro, expansão, zoom e preferências recorrentes.");

// Individual settings can be started from preferences, not Home, after the date arrives.
currentDay="2026-12-01";C.state.firstAccess="2026-10-01";C.state.settings.seasonal={};
const ids=()=>t.occasions().map(x=>x.id);
assert.ok(ids().includes("halloween"));assert.ok(!ids().includes("christmas"));assert.ok(!ids().includes("junina"));
C.state.date="2027-12-25";assert.ok(!ids().includes("christmas"));
C.state.settings.seasonal={occasions:{halloween:{enabled:false,label:"Halloween"},junina:{label:"São João",previewTheme:"junina"}}};
assert.ok(ids().includes("halloween"));assert.ok(ids().includes("junina"));
currentDay="2026-12-25";assert.equal(ids().filter(x=>x==="christmas").length,1);
assert.ok(!t.label("Natal",1,true,100).includes("seasonalEdit"));
rendered.length=0;C.state.date=currentDay;t.home("fechamento");assert.ok(!rendered.join("").includes("seasonalEdit"));
console.log("6.00: personalização exclusiva em Preferências, datas alcançadas e configurações salvas.");

const notice=make();currentDay="2026-12-01";C.state.settings={motion:false};const story=notice.current();assert.equal(notice.unread(),true);notice.about();assert.equal(notice.unread(),true,"renderizar Sobre não confirma leitura");assert.equal(notice.rememberRead(story.id),true);assert.equal(notice.unread(),false);assert.equal(notice.rememberRead(story.id),false);C.state.settings.backstageNotices=false;currentDay="2026-12-08";assert.equal(notice.unread(),false);C.state.settings.backstageNotices=true;assert.equal(notice.unread(),true);console.log("6.11: sinalização independente da renderização, consulta e preferência.");


// 6.18 — new narrative is separate from the legacy library and academic data.
const fresh=make();fresh.reset();C.state.settings={motion:false};C.preferenceSection="about";
assert.equal(fresh.narrative.length,33);
assert.equal(fresh.narrativeRare.size,6);
assert.equal(Object.keys(fresh.narrativeFestivals).length,18);
assert.equal(new Set(fresh.narrative.map(x=>x.id)).size,33);
for(const scene of fresh.narrative){assert.ok(scene.lines.length>=15&&scene.lines.length<=80,scene.title);assert.ok(scene.lines.every(([p,v])=>["gentle","firm","strict","hard"].includes(p)&&v.trim()));}
assert.ok(fresh.narrative.some(x=>x.lines.length>=30));
assert.ok(fresh.narrative.some(x=>new Set(x.lines.map(y=>y[0])).size===2));
assert.ok(fresh.narrative.some(x=>new Set(x.lines.map(y=>y[0])).size===3));
assert.ok(fresh.narrative.some(x=>x.lines.some(y=>y[1].split(/\s+/).length>35)));
assert.ok(fresh.narrative.some(x=>x.lines.some(y=>y[1].includes("\n\n"))));
const firstDate="2026-12-01";
const firstStory=fresh.daily(firstDate,()=>0);
assert.equal(fresh.daily(firstDate,()=>.99).id,firstStory.id,"sem rerrolar na mesma data");
assert.equal(make().daily(firstDate,()=>.99).id,firstStory.id,"persistência na recarga");
assert.equal(fresh.daily("2026-12-02",()=>0).id,firstStory.id);
const nextStory=fresh.daily("2026-12-03",()=>0);
assert.notEqual(nextStory.id,firstStory.id);
assert.ok(fresh.narrativeRare.has(nextStory.id));
for(let n=4;n<=7;n++)fresh.daily("2026-12-0"+n,()=>0);
assert.equal(fresh.memory().daily.count,3);
const days=[];
fresh.reset();
for(let i=0;i<120;i++){
 const d=add(firstDate,i),prev=fresh.memory().daily.count;
 fresh.daily(d,()=>0);
 if(prev!==fresh.memory().daily.count)days.push(i);
 assert.ok(days.filter(x=>x>i-7).length<=3);
}
assert.equal(days[3],7);
assert.equal(days.length,52);
fresh.reset();fresh.daily(firstDate,()=>.99);
assert.equal(fresh.memory().daily.due,"2026-12-06");
assert.equal(make().daily("2026-12-05",()=>0).id,fresh.memory().daily.id);
currentDay="2026-12-20";fresh.reset();
for(const n of [20,22,24])fresh.daily("2026-12-"+n,()=>0);
currentDay="2026-12-25";assert.match(fresh.current().id,/^festival-v2-/);
assert.equal(fresh.memory().daily.count,3);
currentDay="2026-12-26";assert.equal(fresh.current().id,"daily-v2-2026-12-24-"+fresh.memory().daily.id);

fresh.reset();
const opening=fresh.narrative.filter(x=>!["conselho2","misterio2"].includes(x.id)&&!fresh.narrativeRare.has(x.id));
const index=opening.findIndex(x=>x.id==="conselho");
assert.equal(fresh.daily(firstDate,()=> (index+.1)/opening.length).id,"conselho");
const dailyId="daily-v2-"+firstDate+"-conselho";
fresh.record(dailyId,fresh.narrative.find(x=>x.id==="conselho").lines,"A eleição — parte 1");fresh.reveal(dailyId,4);
assert.equal(fresh.daily("2026-12-03",()=>0).id,"conselho2");
assert.equal(make().memory().stories[dailyId].shown,4);
assert.ok(fresh.history("daily-other").includes(dailyId));
const grouped=fresh.chat([["gentle","Primeira"],["gentle","Segunda"],["hard","Terceira"]],"test");
assert.ok(grouped.includes("s4-backstage-grouped"));
fresh.reset();currentDay="2026-12-10";C.state.settings={motion:true};const nowStory=fresh.current();
assert.match(nowStory.id,/^daily-v2-2026-12-10-/);
assert.ok(fresh.about().includes("backstageRevealAll"));
assert.equal(fresh.rememberRead(nowStory.id),true);
assert.equal(fresh.unread(),false);
currentDay="2026-12-11";assert.equal(fresh.unread(),false);assert.equal(fresh.current().id,nowStory.id);
currentDay="2026-12-25";assert.equal(fresh.current().caption,"Amigo secreto dos Bastidores");
assert.equal(fresh.current().id,"festival-v2-2026-12-25-christmas");
C.state.settings.seasonal={voices:false};assert.match(fresh.current().id,/^daily-/);
console.log("6.18: repertório autoral, intervalos variáveis, raros, sequência, memória e comemorações.");


// Reinício da geração, inclusive quem já consultou os episódios da 6.18.
storage.clear();
const legacy={seenProfiles:["hard"],hardSeen:true,daily:{date:"2026-12-10",id:"aposta",recent:["aposta"],count:9},stories:{"week-2026-12-06-1":{shown:1,lines:[["gentle","Antigo"]]},"daily-2026-12-10-aposta":{shown:1,lines:[["gentle","Visto antes da limpeza"]]}}};
storage.set("orbita:backstage:v1",JSON.stringify(legacy));
const resetGeneration=make();resetGeneration.mentor.backstageRead={"week-2026-12-06-1":{at:"x"},"daily-2026-12-10-aposta":{at:"x"},"festival-2026-12-25-christmas":{at:"x"}};
currentDay="2026-12-10";C.state.settings.seasonal={};const academicBefore=JSON.stringify(C.state);const newScene=resetGeneration.current();
assert.equal(storage.has("orbita:backstage:v1"),false);
assert.equal(Object.keys(resetGeneration.memory().stories).length,0);
assert.equal(resetGeneration.memory().daily.count,1);
assert.equal(resetGeneration.memory().seenProfiles.length,0);
assert.equal(resetGeneration.memory().hardSeen,false);
assert.equal(resetGeneration.mentor.hardAdmitted,"preservado");
assert.equal(resetGeneration.unread(),true);
assert.deepEqual(resetGeneration.mentor.backstageRead,{});
assert.equal(resetGeneration.rememberRead(newScene.id),true);
assert.equal(resetGeneration.rememberRead("daily-2026-12-10-aposta"),false);
resetGeneration.record(newScene.id,newScene.lines,newScene.caption);resetGeneration.reveal(newScene.id,2);
const reopen=make();assert.equal(reopen.current().id,newScene.id);assert.equal(reopen.memory().stories[newScene.id].shown,2);
assert.ok(!reopen.history("another").includes("Visto antes da limpeza"));
assert.equal(reopen.mentor.hardAdmitted,"preservado");
assert.equal(JSON.stringify(C.state),academicBefore,"dados acadêmicos e preferências preservados");
resetGeneration.mentor.backstageRead["week-2026-12-06-1"]={at:"x"};
assert.equal(resetGeneration.unread(),false,"leitura nova permanece mesmo com retorno de chave antiga");
assert.deepEqual(Object.keys(resetGeneration.mentor.backstageRead),[newScene.id]);
console.log("6.19: reinício único, limpeza da geração antiga e persistência dos novos registros.");


// 6.20: preservação de memória, universo real para os robôs e encontro raro.
const prior=make();prior.reset();currentDay="2026-12-10";C.state.settings={motion:false};C.preferenceSection="about";
const café=prior.narrative.find(x=>x.id==="cafe"),cafeId="daily-v2-2026-12-09-cafe";
prior.record(cafeId,[["gentle","Bom dia! Abri uma cafeteria imaginária nos Bastidores."],["strict","Já consta no livro-caixa imaginário."]],"A xícara inexistente");
prior.reveal(cafeId,1);
prior.daily(currentDay,()=>0);prior.encounter("hard");prior.memory().hardSeen=true;prior.record("daily-v2-2026-12-10-aposta",prior.narrative[0].lines,prior.narrative[0].title);
const savedAt=prior.memory().stories[cafeId].at;
const nextVersion=make();
assert.equal(nextVersion.memory().stories[cafeId].lines[0][1],"Bom dia! Abri uma cafeteria nos Bastidores.");
assert.equal(nextVersion.memory().stories[cafeId].caption,"A cafeteria dos Bastidores");
assert.equal(nextVersion.memory().stories[cafeId].shown,1);
assert.equal(nextVersion.memory().stories[cafeId].at,savedAt);
assert.equal(nextVersion.memory().seenProfiles.includes("hard"),true);
assert.equal(nextVersion.memory().hardSeen,true);
assert.equal(nextVersion.memory().daily.date,currentDay);
assert.equal(nextVersion.memory().daily.id,prior.memory().daily.id);
for(const scene of [...nextVersion.narrative,...Object.values(nextVersion.narrativeFestivals)])assert.ok(!scene.lines.some(([,t])=>/imaginári|fictíci|somos personagens|sou um personagem|personagens digitais/i.test(t)),scene.title);
const now=Date.now(),eggId=nextVersion.egg.id;
nextVersion.reset();C.state.settings={motion:true};
for(let i=0;i<5;i++){
 nextVersion.section("inicio",now+i*3000);
 nextVersion.section("configuracoes",now+i*3000);
 assert.equal(nextVersion.memory().egg.seen,false);
 nextVersion.section("configuracoes",now+i*3000+100);
 assert.equal(nextVersion.memory().egg.visits,i+1,"renderização não conta como nova visita");
}
nextVersion.section("inicio",now+15000);nextVersion.section("configuracoes",now+15000);
assert.equal(nextVersion.memory().egg.seen,true);
assert.equal(nextVersion.current(true).id,eggId);
assert.match(nextVersion.current().id,/^daily-v2-/,"novidade normal não é substituída por aviso do easter egg");
assert.ok(nextVersion.about().includes(eggId));
nextVersion.reveal(eggId,2);
nextVersion.section("inicio",now+18000);
assert.notEqual(nextVersion.current(true).id,eggId);
const eggReopen=make();eggReopen.section("configuracoes",now+19000);
assert.equal(eggReopen.current(true).id,eggId);
assert.equal(eggReopen.memory().stories[eggId].shown,2);
eggReopen.reveal(eggId,eggReopen.egg.lines.length);
eggReopen.section("inicio",now+21000);eggReopen.section("configuracoes",now+24000);
assert.notEqual(eggReopen.current(true).id,eggId,"não repetir depois de concluído");
assert.ok(eggReopen.history("daily-other").includes(eggId));
assert.equal(eggReopen.rememberRead(eggId),true);
assert.equal(eggReopen.rememberRead(eggId),false);
const spaced=make();spaced.reset();
assert.equal(spaced.entry(now),false);assert.equal(spaced.entry(now+100),false);
assert.equal(spaced.memory().egg.visits,1);
assert.equal(spaced.entry(now+16*60000),false);assert.equal(spaced.memory().egg.visits,1);
console.log("6.20: imersão, migração textual sem reinício, navegação real e evento único.");


// 6.21: três anexos autorais, restritos a dois episódios; nenhuma alteração de índices.
const visual=make();visual.reset();currentDay="2026-12-10";
const imgGroup=visual.narrative.find(x=>x.id==="foto"),imgPortrait=visual.narrative.find(x=>x.id==="desenho");
const imgGroupId="daily-v2-2026-12-10-foto",imgPortraitId="daily-v2-2026-12-11-desenho";
const groupHtml=visual.chat(imgGroup.lines,imgGroupId);
assert.equal((groupHtml.match(/data-s4="backstageImage"/g)||[]).length,2);
assert.ok(groupHtml.includes("group-photo.svg"));assert.ok(groupHtml.includes("group-photo-revised.svg"));
assert.ok(groupHtml.includes("Ampliar imagem"));assert.ok(groupHtml.includes("alt="));
const portraitHtml=visual.chat(imgPortrait.lines,imgPortraitId);
assert.equal((portraitHtml.match(/data-s4="backstageImage"/g)||[]).length,1);
assert.ok(portraitHtml.includes("portrait-commander.svg"));
assert.equal((visual.chat(imgGroup.lines,"history-"+imgGroupId).match(/data-s4="backstageImage"/g)||[]).length,2);
assert.equal((visual.chat(imgPortrait.lines,"history-"+imgPortraitId).match(/data-s4="backstageImage"/g)||[]).length,1);
for(const episode of visual.narrative.filter(x=>!["foto","desenho"].includes(x.id)))assert.ok(!visual.chat(episode.lines,"daily-v2-2026-12-10-"+episode.id).includes("backstage-attachment"),episode.id);
for(const episode of Object.values(visual.narrativeFestivals))assert.ok(!visual.chat(episode.lines,"festival-v2-2026-12-10-test").includes("backstage-attachment"));
const originalRecord=visual.record(imgGroupId,imgGroup.lines,imgGroup.title);visual.reveal(imgGroupId,4);
const beforeAsset=JSON.stringify(originalRecord),reopened=make();
assert.equal(JSON.stringify(reopened.memory().stories[imgGroupId]),beforeAsset);
assert.equal(reopened.memory().stories[imgGroupId].shown,4);
C.state.settings.motion=true;
const liveImg=visual.chat(imgGroup.lines,imgGroupId,{play:true});
assert.ok(liveImg.includes('data-story-index="0"'));assert.ok(liveImg.includes('data-story-index="10"'));
assert.ok(liveImg.includes('data-story-index="10" style="--speaker:green;--message-order:10" hidden'));
assert.equal(visual.attachment("daily-v2-2026-12-10-foto","hard",imgGroup.lines[0][1]),"");
assert.equal(visual.attachment("daily-v2-2026-12-10-other","gentle",imgGroup.lines[0][1]),"");
assert.equal(Object.keys(visual.images).length,3);
console.log("6.21: anexos pontuais, histórico, leitura progressiva e preservação da memória.");


// 6.22 — O debate cultural não modifica o calendário operacional ou o histórico.
const cultural=make();cultural.reset();C.state.settings={motion:false};C.preferenceSection="about";
currentDay="2027-04-15";
const anime=cultural.conversation(currentDay);
assert.equal(anime.id,"festival-v2-2027-04-15-anime");
assert.equal(anime.title,"O debate dos quatro — Dia do Anime");
assert.equal(anime.lines.length,78);
assert.equal(new Set(anime.lines.map(([p])=>p)).size,4);
for(const [profile,word] of [["gentle","Naruto"],["firm","One Piece"],["strict","Bleach"],["hard","Dragon Ball"]])assert.ok(anime.lines.some(([p,t])=>p===profile&&t.includes(word)));
assert.equal(cultural.current().id,anime.id);
assert.equal(cultural.dates(currentDay).some(x=>x.id==="anime"),false,"sem alterações no calendário de Início");
assert.equal(cultural.conversation("2028-04-15").item.id,"anime");
assert.equal(cultural.conversation("2027-04-14"),null);
assert.equal(cultural.conversation("2027-04-16"),null);
C.state.settings.seasonal={voices:false};assert.equal(cultural.conversation(currentDay),null);
C.state.settings.seasonal={occasions:{anime:{enabled:false}}};assert.equal(cultural.conversation(currentDay),null);
C.state.settings.seasonal={};assert.ok(cultural.about().includes("O debate dos quatro"));
assert.equal(cultural.memory().stories[anime.id].shown,78);
assert.equal(cultural.rememberRead(anime.id),true);
assert.equal(make().memory().stories[anime.id].shown,78);
currentDay="2027-04-16";assert.ok(cultural.history("other").includes(anime.id));
assert.equal(cultural.narrative.length,33);
assert.equal(Object.keys(cultural.narrativeFestivals).length,18);
const referenceIds=["biblioteca","musica","amizade","xadrez","torneio","jornal"];
for(const id of referenceIds)assert.ok(cultural.narrative.some(x=>x.id===id));
assert.equal(cultural.narrative.find(x=>x.id==="biblioteca").lines.length,20);
assert.equal(cultural.narrative.find(x=>x.id==="jornal").lines.length,42);
const historic="daily-v2-2027-04-10-biblioteca";
const original=[["gentle","Eu separei os livros que têm capas bonitas."]];
cultural.record(historic,original,"A biblioteca dos quatro");cultural.reveal(historic,1);
assert.deepEqual(make().memory().stories[historic].lines,original);
assert.equal(make().memory().stories[historic].shown,1);
console.log("6.22: debate, data cultural, preferências, progresso e preservação do histórico.");


// 6.23 — Beta independente do sorteio diário e das regras acadêmicas.
const special=make();special.reset();C.preferenceSection="about";C.state.settings={motion:true};currentDay="2026-12-10";
const b=special.bleach;
assert.equal(b.lines.length,190);
assert.equal(b.lines.filter(([p,t])=>p==="scene"&&/^[IVX]+ — /.test(t)).length,6);
assert.equal(new Set(b.lines.map(x=>x[0])).size,5);
assert.ok(b.lines.every(([p,t])=>["gentle","firm","strict","hard","scene"].includes(p)&&t.trim()));
assert.ok(Object.keys(b.cues).length>=20);
assert.ok(Object.keys(b.cues).every(x=>Number(x)<b.lines.length));
assert.ok(b.cues[b.lines.findIndex(x=>x[1]==="Senbonzakura Kageyoshi.")].fx==="petals");
assert.deepEqual(b.segments.map(x=>x.track),["hero","hero","sad","hero","sad"]);
for(const seg of b.segments){assert.ok(seg.from<seg.to&&seg.to<=b.lines.length);assert.equal(b.musicFor(seg.from),seg.track);}
const beforeBeta=JSON.stringify(C.state);
assert.ok(!special.about().includes("bleachEnter"));
assert.equal(special.unlockSpecial("glitch"),false);assert.equal(special.unlockSpecial("blitz"),false);assert.equal(special.unlockSpecial("Bleach qualquer"),false);
assert.equal(b.panel(),"");assert.equal(special.record(b.id,b.lines,"Especial"),null);
assert.equal(special.unlockSpecial("BLEACH"),true);assert.equal(special.unlockSpecial("bleach"),false);
assert.ok(special.about().includes('class="btn small ghost" data-s4="bleachEnter">A órbita silenciosa</button>'));assert.ok(!special.about().includes("Indício especial"));assert.ok(!special.about().includes("Especial experimental"));
assert.ok(!special.current().id.includes("bleach"));
assert.ok(b.panel().includes("Reproduzir / retomar"));
assert.ok(!b.panel().includes('data-bleach-track="hero"'));
assert.ok(!b.panel().includes('data-bleach-track="sad"'));
assert.ok(!b.panel().includes('data-bleach-track="ambient"'));
assert.ok(b.chat(b.lines,b.id,"Especial",0,true).includes("s4-bleach-live"));
assert.ok(b.chat(b.lines,b.id,"Especial",b.lines.length).includes("Implacável Zaraki"));
assert.ok(b.chat(b.lines,b.id,"Especial",b.lines.length).includes("Exigente Kuchiki"));
assert.ok(b.chat(b.lines,b.id,"Especial",b.lines.length).includes("Equilibrado Kyōraku"));
assert.ok(b.chat(b.lines,b.id,"Especial",b.lines.length).includes("Compreensivo Ukitake"));
assert.ok(b.chat(b.lines,b.id,"Especial",b.lines.length).includes("s4-bleach-narration"));
special.reveal(b.id,137);
const resumed=make();assert.equal(resumed.memory().stories[b.id].lines.length,190);
assert.equal(resumed.memory().stories[b.id].shown,137);
assert.ok(resumed.history("ordinary").includes(b.id));
assert.ok(resumed.chat(b.lines,"history-"+b.id,{caption:"Especial"}).includes("s4-bleach-chat"));
assert.ok(!resumed.chat(b.lines,"history-"+b.id,{caption:"Especial"}).includes("s4-bleach-live"));
special.reveal(b.id,190);assert.equal(make().memory().stories[b.id].shown,190);
assert.equal(JSON.stringify(C.state),beforeBeta);
assert.ok(source.includes("audio.src=bleachTracks[key]"));
assert.ok(source.includes("bleachAudio?.pause()"));
assert.ok(source.includes('document.hidden)stopBackstagePlayback()'));
assert.ok(source.includes('if(!storyMotion())return;box.dataset.bleachFx'));
console.log("6.23: roteiro longo, marcações, duração, renderização, persistência e escopo.");

assert.equal(b.chapters.length,6);
assert.deepEqual(b.chapters.map(c=>c.from),[0,25,55,87,120,162]);
assert.deepEqual(b.chapters.map(c=>c.to),[25,55,87,120,162,190]);
assert.equal(b.chapterFor(0),0);assert.equal(b.chapterFor(25),1);assert.equal(b.chapterFor(190),5);
for(let i=0;i<6;i++){const c=b.chapters[i];assert.equal(b.unlocked(c.from,i),true);if(i)assert.equal(b.unlocked(c.from-1,i),false);}
assert.equal(b.musicFor(0),"ambient");assert.equal(b.musicFor(103),"sad");assert.equal(b.musicFor(130),"hero");assert.equal(b.musicFor(162),"ambient");
assert.ok(b.delay(2,"Uma mensagem longa com várias palavras para permitir uma leitura muito mais confortável.")>b.delay(2,"Sim."));
assert.equal(b.delay(2,"Uma pequena frase.",2),Math.round(b.delay(2,"Uma pequena frase.",1)/2));
assert.equal(b.delay(2,"Uma pequena frase.",.5),b.delay(2,"Uma pequena frase.",1)*2);
assert.ok(b.delay(134,"Senbonzakura Kageyoshi.")>=2400);
assert.ok(Object.values(b.gates).includes("Liberar Bankai"));
assert.ok(Object.keys(b.gates).every(i=>b.cues[i]));
assert.ok(source.includes("bleachSound=true"));
assert.ok(!source.includes('indexedDB.open("orbita-special-audio",1)'));
assert.ok(source.includes("audio.loop=true"));
assert.ok(source.includes("audio.playbackRate=1"));
assert.ok(source.includes('bleachAudio.removeAttribute("src")'));
assert.ok(!b.panel().includes("Ler conversa completa"));
assert.ok(b.controls({shown:0}).includes('value="1" disabled'));
assert.ok(!b.controls({shown:25}).includes('value="1" disabled'));
console.log("6.24: capítulos, desbloqueio, ritmo, trilhas e controles compactos.");

assert.ok(!b.panel().includes('data-bleach-pack'));
assert.ok(!b.panel().includes('data-bleach-volume'));
assert.ok(!b.panel().includes('bleachTestSound'));
assert.ok(!source.includes('bleachInstallTracks'));
assert.ok(b.panel().includes('data-bleach-rate'));
assert.ok(b.panel().includes('data-s4="bleachSound"'));
const audioBlock=source.slice(source.indexOf("const bleachTracks="),source.indexOf("const bleachVolume="))+"const bleachVolume=.45;\n"+source.slice(source.indexOf("let bleachActive="),source.indexOf("function bleachEffect("));
const calls=[];
class AudioMock{constructor(){this.paused=true;calls.push("new");}set src(v){this._src=v;calls.push(v);}get src(){return this._src;}play(){this.paused=false;calls.push("play");return Promise.resolve();}pause(){this.paused=true;calls.push("pause");}removeAttribute(n){if(n==="src"){this._src="";calls.push("release");}}load(){calls.push("load");}}
const fakeWindow={Audio:AudioMock,clearTimeout(){}},fakeDocument={querySelector:()=>null};
const audioApi=new Function("window","document","bleachMusicFor",audioBlock+"\nreturn {track:bleachTrack,release:bleachRelease,stop:bleachStop,get:()=>bleachAudio};")(fakeWindow,fakeDocument,b.musicFor);
assert.equal(calls.length,0,"não requisita áudio na inicialização");
audioApi.track(0);await Promise.resolve();assert.equal(audioApi.get().src,"./on-the-precipice-of-defeat.m4a");assert.equal(audioApi.get().volume,.45);assert.equal(audioApi.get().loop,true);assert.equal(audioApi.get().playbackRate,1);
audioApi.track(103);await Promise.resolve();assert.equal(audioApi.get().src,"./never-meant-to-belong.m4a");
audioApi.track(130);await Promise.resolve();assert.equal(audioApi.get().src,"./number_one_bankai.m4a");
audioApi.stop();assert.equal(audioApi.get().paused,true);audioApi.release();assert.equal(audioApi.get(),null);assert.ok(calls.includes("release"));
console.log("6.25: trilhas hospedadas sob demanda, volume fixo, pausa e liberação (áudio simulado).");

// 6.26: contextos narrativos, limites e ritmo proporcional em todas as velocidades.
for(const [i,track] of [[0,"ambient"],[43,"ambient"],[44,"hero"],[50,"hero"],[56,"hero"],[62,"hero"],[71,"hero"],[72,"ambient"],[76,"hero"],[83,"hero"],[84,"ambient"],[94,"ambient"],[95,"sad"],[119,"sad"],[120,"ambient"],[130,"hero"],[152,"hero"],[153,"ambient"],[163,"sad"],[176,"sad"],[177,"ambient"],[189,"ambient"]])assert.equal(b.musicFor(i),track,"faixa na mensagem "+i);
for(let i=1;i<b.segments.length;i++)assert.ok(b.segments[i-1].to<=b.segments[i].from);
for(const rate of [.5,.75,1,1.25,1.5,2]){
 const short=b.delay(2,"Sim.",rate),medium=b.delay(2,"Uma frase com algumas palavras a mais.",rate),long=b.delay(2,Array(25).fill("palavra").join(" "),rate);
 assert.ok(short<medium&&medium<long);assert.ok(long>short*4);
}
const beforeManual=calls.length;audioApi.track(44);await Promise.resolve();const sameTrack=calls.length;audioApi.track(50);await Promise.resolve();assert.equal(calls.length,sameTrack,"não reinicia música no mesmo trecho");assert.ok(sameTrack>beforeManual);
audioApi.stop(true);assert.equal(audioApi.get().paused,false,"espera/interação mantém música");audioApi.stop();assert.equal(audioApi.get().paused,true);audioApi.release();
assert.ok(source.includes("bleachManual=true;bleachStop(true)"));assert.ok(source.includes("bleachPlaying||bleachManual||bleachWaiting"));assert.ok(source.includes("if(bleachPlaying){bleachStop(true);bleachStart();}"));
console.log("6.26: seleção contextual, leitura proporcional, continuidade e liberação do áudio.");

// 6.27: a migração retira somente a beta; acesso novo depende de um lembrete novo.
{
const oldStory="daily-v2-2026-12-10-outro",legacy="festival-v2-bleach-beta";
const previous=JSON.parse(storage.get("orbita:backstage:v2"));
delete previous.specialAccess;
previous.stories={[legacy]:{lines:b.lines,shown:190,caption:"Beta",at:123},[oldStory]:{lines:[["gentle","Olá"]],shown:1,caption:"Outro",at:124}};
storage.set("orbita:backstage:v2",JSON.stringify(previous));storage.set("orbita:bleach:settings",JSON.stringify({rate:2}));
C.state.reminders=[{title:"BLEACH"},{title:"Outro",description:"BLEACH"}];
const migrated=make();assert.equal(migrated.specialUnlocked(),false);assert.ok(!migrated.memory().stories[legacy]);assert.ok(migrated.memory().stories[oldStory]);assert.equal(migrated.memory().stories[oldStory].shown,1);assert.equal(storage.get("orbita:bleach:settings"),undefined);
assert.ok(!migrated.about().includes("bleachEnter"));assert.ok(!migrated.history("x").includes(legacy));
assert.equal(migrated.unlockSpecial(" BlEaCh "),true);const fresh=make();assert.equal(fresh.specialUnlocked(),true);assert.ok(fresh.about().includes("A órbita silenciosa"));fresh.bleach.panel();assert.equal(fresh.memory().stories[b.id].shown,0);fresh.reveal(b.id,42);
assert.equal(make().memory().stories[b.id].shown,42);assert.ok(make().about().includes("A órbita silenciosa"));
assert.ok(make().memory().stories[oldStory]);delete C.state.reminders;
}
console.log("6.27: beta revogada, desbloqueio novo, histórico independente e migração única.");

{
 const saved=JSON.parse(storage.get("orbita:backstage:v2"));
 saved.specialAccess={generation:1,unlocked:true};
 storage.set("orbita:backstage:v2",JSON.stringify(saved));
 const revoked=make();assert.equal(revoked.specialUnlocked(),false);assert.ok(!revoked.memory().stories[b.id]);assert.ok(!revoked.about().includes("bleachEnter"));
 for(const spelling of ["bleach","BLEACH","BlEaCh"," Bleach "]){revoked.reset();assert.equal(revoked.unlockSpecial(spelling),true);assert.ok(revoked.about().includes('class="btn small ghost" data-s4="bleachEnter">A órbita silenciosa</button>'));assert.ok(!revoked.about().includes("Indício especial"));}
}
console.log("6.27: título BLEACH, sem distinção de caixa, sem destaque e revogação do código provisório.");
