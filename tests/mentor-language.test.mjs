import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const src=readFileSync(new URL("../stage4.js",import.meta.url),"utf8"),timer=readFileSync(new URL("../stage7.js",import.meta.url),"utf8");
const start=src.indexOf("const mentorNarratives="),end=src.indexOf("function narrativeFor(",start);
const hash=src.slice(src.indexOf("function stableHash("),src.indexOf("function selectQuote("));
const api=new Function(hash+src.slice(start,end)+";return {mentorNarratives,mentorNarrativeAlternates,mentorLegacyPresentation,presentMentorNarrative};")();
const forbidden=/avaliaç|pontuaç|penaliza|bonifica|critérios?|pondera|pesos?\b|ganh[ao]u? pontos|perd[eu]+ pontos/i;
let count=0;
for(const group of [api.mentorNarratives,api.mentorNarrativeAlternates])for(const [event,lines] of Object.entries(group)){
 assert.equal(lines.length,4,event);
 assert.equal(new Set(lines).size,4,event);
 for(const line of lines){assert.doesNotMatch(line,forbidden,event);count++;}
}
assert.equal(count,148);
assert.doesNotMatch(src,/são considerados na avaliação|serão consideradas na avaliação|critérios de avaliação permanecem|sob os critérios do Orientador/i);
assert.doesNotMatch(timer,/Pausas programadas não são penalizadas/i);
assert.ok(src.includes("E(presentMentorNarrative(rating.narrative))"));
const historic="Sua avaliação geral reconhece o avanço sustentado. Você demonstrou mudança; agora mantenha o progresso.";
assert.equal(api.presentMentorNarrative(historic),api.mentorNarratives.improvingScore[2]);
assert.equal(api.presentMentorNarrative("Fala não mapeada."),"Fala não mapeada.");
for(const text of Object.values(api.mentorLegacyPresentation))assert.doesNotMatch(text,forbidden);
console.log("Comunicação: 148 falas, apresentação histórica e avisos sem critérios.");
