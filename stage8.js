/* Órbita — mural de lembretes: rascunhos sem conclusão nem impacto na carga diária. */
(function(){
"use strict";
const C=window.OrbitaCore,S2=window.OrbitaStage2?.inspect,S3=window.OrbitaStage3?.inspect;
if(!C||!S2)throw Error("Órbita: o mural precisa do planejamento inicializado");
const root=C.state;
if(!Array.isArray(root.reminders))root.reminders=[];
const notes=root.reminders;
const E=C.esc,A=C.attr;
const $=id=>document.getElementById(id);
const mobileMural=()=>document.body?.dataset?.orbMobile==="true";

const labels={high:"Alta",medium:"Média",low:"Baixa"};
const important=n=>n?.priority==="high";
const notePriority=v=>v==="high"||v==="yes"?"high":"low";
const normalizeFilter=v=>v==="high"?"high":v==="medium"||v==="low"?"low":v==="pinned"?"pinned":"all";
let opened=false,controlsSide="right",controlsVertical="top",drag=null,skipClickUntil=0,highlightIds=[],selecting=false,selectedNotes=new Set(),selectionAnchor=null;
const defaults={x:null,y:null,width:340,height:430,locked:false,zoom:100,keepOpen:false,filter:"all",panelX:null,panelY:null,opacity:28,appearanceVersion:2,blur:4,background:"glass",backgroundColor:"",paperOpacity:100,spacing:6,radius:8,cardWidth:212,columns:0,layoutMode:"masonry",fontSize:14,fontWeight:620,textAlign:"left",shadow:false,showPriority:true,showAge:false,showDate:false,showLinks:true,showObservations:true,scrollObservations:true,orderMode:"auto",manualOrder:[]};
if(!root.reminderUi||typeof root.reminderUi!=="object")root.reminderUi={...defaults};
const ui=root.reminderUi;
 opened=ui.keepOpen===true;
if(ui.appearanceVersion!==2){if(ui.opacity===92||ui.opacity==null)ui.opacity=28;ui.appearanceVersion=2;}
for(const [key,value] of Object.entries(defaults))if(ui[key]===undefined)ui[key]=Array.isArray(value)?[]:value;
ui.filter=normalizeFilter(ui.filter);
const expandedNotes=new Set();let cardDrag=null,layoutObserver=null,contextAnchor=null,selectionHold=null,selectionHeld=false;
const clamp=(v,low,high)=>Math.min(Math.max(v,low),high);
function bounds(){
 const width=window.innerWidth||document.documentElement?.clientWidth||1024;
 const height=window.innerHeight||document.documentElement?.clientHeight||768;
 const bottom=document.body?.dataset?.orbMobile==="true"?Math.max(10,document.querySelector?.(".mobile-nav")?.getBoundingClientRect?.()?.height||58)+8:width<=760?82:10;
 return {width,height,bottom};
}
function position(){
 const {width,height,bottom}=bounds(),size=width<=760?46:49;
 const dock=mobileMural()&&!opened?$("s8-floating-root")?.closest?.(".top-actions")&&$("s8-floating-root")?.getBoundingClientRect?.():null;
 if(dock&&dock.width>0)return {size:dock.width,width,height,bottom,x:dock.left,y:dock.top};
 if(!Number.isFinite(ui.x))ui.x=width-size-22;
 if(!Number.isFinite(ui.y))ui.y=height-size-bottom-20;
 const x=clamp(ui.x,8,Math.max(8,width-size-8)),y=clamp(ui.y,8,Math.max(8,height-size-bottom));
 return {size,width,height,bottom,x,y};
}
function panelRect(anchor=false){
 const b=position(),m=8;
 const maxW=Math.max(1,b.width-2*m),maxH=Math.max(1,b.height-b.bottom-2*m);
 const w=clamp(Number(ui.width)||340,Math.min(210,maxW),maxW);
 const h=clamp(Number(ui.height)||430,Math.min(160,maxH),maxH);
 const maxLeft=Math.max(m,b.width-w-m),maxTop=Math.max(m,b.height-b.bottom-h-m);
 // Expand from the icon's corner toward the available space, flipping at screen edges.
 const anchorX=b.x<=maxLeft?b.x:b.x+b.size-w;
 const anchorY=b.y<=maxTop?b.y:b.y+b.size-h;
 const left=clamp(!anchor&&Number.isFinite(ui.panelX)?ui.panelX:anchorX,m,maxLeft);
 const top=clamp(!anchor&&Number.isFinite(ui.panelY)?ui.panelY:anchorY,m,maxTop);
 return {width:w,height:h,left,top};
}
function headerSide(rect=panelRect()){const b=position();return b.x+b.size/2<rect.left+rect.width/2?"left":"right";}
function headerVertical(rect=panelRect()){const b=position();return b.y+b.size/2<rect.top+rect.height/2?"top":"bottom";}
function place(){
 const floater=$("s8-floating-root");if(!floater)return;
 if(mobileMural()&&!opened&&floater.closest?.(".top-actions")){for(const key of ["left","top","width","height"])floater.style[key]="";return;}
 const b=position(),rect=opened?panelRect():{left:b.x,top:b.y,width:b.size,height:b.size};
 Object.assign(floater.style,{left:rect.left+"px",top:rect.top+"px",width:rect.width+"px",height:rect.height+"px"});
}
function toggleLock(){ui.locked=!ui.locked;C.save();redraw();}
function resetLayout(){const b=bounds();ui.x=b.width-(b.width<=760?46:49)-18;ui.y=b.height-(b.width<=760?46:49)-b.bottom-18;ui.width=340;ui.height=430;ui.panelX=null;ui.panelY=null;ui.zoom=100;C.save();redraw();}
function openPanel(){
 // Re-anchor only on a closed-to-open transition; redraws and linked jumps
 // while open must not undo a manual move or resize.
 if(!opened){const r=panelRect(true);ui.panelX=r.left;ui.panelY=r.top;controlsSide=headerSide(r);controlsVertical=headerVertical(r);}
 opened=true;
 C.save();redraw();
}
function closePanel(){
 closeContext();expandedNotes.clear();
 opened=false;ui.keepOpen=false;highlightIds=[];selecting=false;selectedNotes.clear();selectionAnchor=null;
 C.save();redraw();
}
function togglePanel(){if(opened){closePanel();$("s8-floating-root")?.querySelector?.(".s8-trigger")?.focus?.({preventScroll:true});}else openPanel();}
function dismissContext(){if(!contextAnchor)return false;const anchor=contextAnchor;closeContext();anchor?.focus?.({preventScroll:true});return true;}
function dismissPanel(){if(!opened||!$("s8-floating-root"))return false;if(selecting){selectionAction("exitSelection");return true;}togglePanel();return true;}
function pointerStart(ev){
 if(contextAnchor&&!ev.target.closest?.("#s8-context"))closeContext();
 const target=ev.target.closest?.('[data-s8="toggle"],[data-s8="resize"],[data-s8="movePanel"]');
 if(!target||ui.locked||ev.button!==undefined&&ev.button!==0)return;
 if(mobileMural()&&target.dataset.s8==="toggle"&&target.closest?.(".top-actions"))return;
 const kind=target.dataset.s8==="resize"?"resize":target.dataset.s8==="movePanel"?"panel":"move",p=panelRect();
 drag={id:ev.pointerId,kind,edge:target.dataset.edge||"se",target,startX:ev.clientX,startY:ev.clientY,x:position().x,y:position().y,w:p.width,h:p.height,left:p.left,top:p.top,moved:false};
 if(kind!=="move")ev.preventDefault?.();
 try{target.setPointerCapture?.(ev.pointerId);}catch{}
}
function pointerMove(ev){
 if(!drag||ev.pointerId!==drag.id)return;
 const dx=ev.clientX-drag.startX,dy=ev.clientY-drag.startY;
 if(!drag.moved&&Math.hypot(dx,dy)<4)return;
 drag.moved=true;ev.preventDefault?.();
 const b=bounds(),m=8,maxR=b.width-m,maxB=b.height-b.bottom-m;
 if(drag.kind==="move"){
  const size=b.width<=760?46:49;
  ui.x=clamp(drag.x+dx,m,Math.max(m,b.width-size-m));
  ui.y=clamp(drag.y+dy,m,Math.max(m,b.height-size-b.bottom));
 }else if(drag.kind==="panel"){
  ui.panelX=clamp(drag.left+dx,m,Math.max(m,maxR-drag.w));
  ui.panelY=clamp(drag.top+dy,m,Math.max(m,maxB-drag.h));
 }else{
  const minW=Math.min(210,maxR-m),minH=Math.min(160,maxB-m);
  let l=drag.left,t=drag.top,r=l+drag.w,bot=t+drag.h;
  if(drag.edge.includes("w"))l=clamp(l+dx,m,r-minW);
  if(drag.edge.includes("e"))r=clamp(r+dx,l+minW,maxR);
  if(drag.edge.includes("n"))t=clamp(t+dy,m,bot-minH);
  if(drag.edge.includes("s"))bot=clamp(bot+dy,t+minH,maxB);
  ui.panelX=l;ui.panelY=t;ui.width=r-l;ui.height=bot-t;
 }
 place();
}
function pointerEnd(ev){
 if(!drag||ev.pointerId!==drag.id)return;
 if(drag.moved){skipClickUntil=Date.now()+350;C.save();}
 try{drag.target.releasePointerCapture?.(ev.pointerId);}catch{}
 drag=null;
}
function applyLayout(data){
 const b=bounds();
 ui.width=clamp(Number(data.get("width"))||340,Math.min(210,b.width-16),b.width-16);
 ui.height=clamp(Number(data.get("height"))||430,Math.min(160,b.height-b.bottom-16),b.height-b.bottom-16);
 ui.zoom=clamp(Number(data.get("zoom"))||100,50,200);
 ui.locked=data.get("locked")!==null;ui.keepOpen=data.get("keepOpen")!==null;
 const filter=String(data.get("filter")||"all");ui.filter=normalizeFilter(filter);
 const r=panelRect();ui.panelX=r.left;ui.panelY=r.top;
 C.save();C.closeModal();redraw();
}

const note=id=>notes.find(x=>x.id===id);
/* Images are compact raster attachments in the same saved/synced document.
 * Bound their storage cost; never accept remote URLs or SVG markup. */
const IMAGE_LIMIT=8,IMAGE_SIZE=240000,IMAGE_TOTAL=1500000,FILE_LIMIT=25*1024*1024;
let imageDraft=null,imageViewer=null;
const imagePositions=new Map();
function validImage(x){return !!x&&typeof x.src==="string"&&x.src.length<=IMAGE_SIZE&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(x.src);}
const imageArea=value=>value==="title"?"title":"observation";
const imageKey=(id,area)=>id+"@"+imageArea(area);
function noteImages(n,area="observation"){const items=imageArea(area)==="title"?n?.titleImages:n?.images;return Array.isArray(items)?items.filter(validImage).slice(0,IMAGE_LIMIT):[];}
function allNoteImages(n){return [...noteImages(n,"title"),...noteImages(n)];}
function hasObservation(n){return !!n?.description;}

// Legacy plain text remains canonical. Store only validated formatting metadata.
const BOLD=1,ITALIC=2,UNDERLINE=4,STRIKE=8;
function startsOf(text){const starts=[0];for(let i=0;i<text.length;i++)if(text[i]==="\n")starts.push(i+1);return starts;}
function lineEnd(text,start){const end=text.indexOf("\n",start);return end<0?text.length:end;}
function nonemptyLine(text,start){return text.slice(start,lineEnd(text,start)).trim().length>0;}
function validSelection(text,a,b){return Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b<=text.length&&a<b;}
function selectedLineStarts(text,a,b){
 if(!validSelection(text,a,b))return [];
 // Half-open selection: a newline alone or the next line's start is not content.
 return startsOf(text).filter(start=>start<b&&lineEnd(text,start)>a&&nonemptyLine(text,start)&&text.slice(Math.max(start,a),Math.min(lineEnd(text,start),b)).trim().length>0);
}
function cleanFormat(text,raw){
 const flags=Array(text.length).fill(0),lines={};
 if(raw?.source===text){
  for(const r of Array.isArray(raw.runs)?raw.runs:[]){if(!Array.isArray(r)||!Number.isInteger(r[0])||!Number.isInteger(r[1])||!Number.isInteger(r[2])||r[0]<0||r[1]>text.length||r[1]<=r[0])continue;for(let i=r[0];i<r[1];i++)flags[i]|=r[2]&15;}
  const starts=new Set(startsOf(text));
  for(const r of Array.isArray(raw.lines)?raw.lines:[]){if(!Array.isArray(r)||!starts.has(r[0]))continue;const align=["left","center","right"].includes(r[1])?r[1]:"left",check=nonemptyLine(text,r[0])&&[0,1].includes(r[2])?r[2]:null;if(align!=="left"||check!==null)lines[r[0]]={align,check};}
 }
 return {text,flags,lines};
}
function packFormat(d){
 const runs=[],lines=[];for(let i=0;i<d.flags.length;){const mark=d.flags[i]&15;let j=i+1;while(j<d.flags.length&&(d.flags[j]&15)===mark)j++;if(mark)runs.push([i,j,mark]);i=j;}
 for(const k of startsOf(d.text)){const r=d.lines[k];if(!r)continue;const check=nonemptyLine(d.text,k)&&[0,1].includes(r.check)?r.check:null;if(r.align!=="left"||check!==null)lines.push([k,r.align,check]);}
 return runs.length||lines.length?{source:d.text,runs,lines}:null;
}
function reviseFormat(d,text){
 if(d.text===text)return d;
 const old=d.text;let a=0,b=old.length,c=text.length;while(a<b&&a<c&&old[a]===text[a])a++;while(b>a&&c>a&&old[b-1]===text[c-1]){b--;c--;}
 const inherited=a>0&&old[a-1]!=="\n"?(d.flags[a-1]||0):0;
 const flags=d.flags.slice(0,a).concat(Array(c-a).fill(inherited),d.flags.slice(b));
 const lines={};for(const [key,r] of Object.entries(d.lines)){const k=Number(key);let pos;if(k<=a)pos=k;else if(k>=b)pos=k+c-b;else continue;pos=Math.max(0,Math.min(text.length,pos));const start=pos===0?0:text.lastIndexOf("\n",pos-1)+1;lines[start]={...r,check:nonemptyLine(text,start)?r.check:null};}
 return {text,flags,lines};
}
function markedText(text,flags,offset){
 let html="";for(let i=0;i<text.length;){const f=flags[offset+i]||0;let j=i+1;while(j<text.length&&(flags[offset+j]||0)===f)j++;let x=E(text.slice(i,j));if(f&BOLD)x="<strong>"+x+"</strong>";if(f&ITALIC)x="<em>"+x+"</em>";if(f&UNDERLINE)x="<u>"+x+"</u>";if(f&STRIKE)x="<s>"+x+"</s>";html+=x;i=j;}return html;
}
function observationMarkup(n,preview=false){
 const d=cleanFormat(String(n.description||""),n.observationFormat),reading=preview?"":' tabindex="0" aria-label="Observação"';
 if(!packFormat(d)){if(window.OrbitaText?.blockNotation(d.text))return '<div class="s8-observation"'+reading+'>'+window.OrbitaText.longHTML(d.text)+'</div>';return '<p class="s8-observation"'+reading+'>'+linkify(d.text,E,true)+'</p>';}
 return '<div class="s8-observation s8-rich-observation"'+reading+'>'+startsOf(d.text).map((start,index,all)=>{
  const end=index+1<all.length?all[index+1]-1:d.text.length,r=d.lines[start]||{},check=r.check;
  const body=linkify(d.text.slice(start,end),(value,offset)=>markedText(value,d.flags,start+offset),true)||"&#160;";
  const button=check===0||check===1?'<button type="button" class="s8-inline-check" '+(preview?'disabled':'data-s8="inlineCheck" data-id="'+A(n.id)+'" data-start="'+start+'"')+' role="checkbox" aria-checked="'+(check===1)+'" aria-label="'+(check===1?"Desmarcar item":"Marcar item")+'">'+(check===1?"✓":"")+'</button>':"";
  return '<div class="s8-rich-line'+(check===1?' s8-checked-line':'')+'" style="text-align:'+ (["center","right"].includes(r.align)?r.align:"left")+'">'+button+'<span class="s8-rich-text">'+body+'</span></div>';
 }).join("")+'</div>';
}
function refreshFormatPreview(){
 const editor=$("s8-description"),preview=$("s8-format-preview");if(!imageDraft?.format||!editor||!preview||typeof editor.value!=="string")return;
 imageDraft.format=reviseFormat(imageDraft.format,editor.value);
 const packed=packFormat(imageDraft.format),show=!!packed||!!window.OrbitaText?.hasNotation(editor.value,{markdown:true})||!!window.OrbitaText?.blockNotation(editor.value);preview.hidden=!show;preview.innerHTML=show?observationMarkup({description:editor.value,observationFormat:packed},true):"";
}
// Formatting never falls back to the whole observation. The textarea range is
// captured before the toolbar can move focus, including mouse and touch.
function applySelectionFormat(d,command,a,b){
 if(!validSelection(d.text,a,b))return false;
 const mark={bold:BOLD,italic:ITALIC,underline:UNDERLINE,strike:STRIKE}[command];
 if(mark){
  const remove=d.flags.slice(a,b).every(f=>(f&mark)!==0);
  for(let i=a;i<b;i++)d.flags[i]=remove?d.flags[i]&~mark:d.flags[i]|mark;
  return true;
 }
 if(command!=="check"&&!["left","center","right"].includes(command))return false;
 const starts=selectedLineStarts(d.text,a,b);if(!starts.length)return false;
 // In a mixed selection, add missing checkboxes and retain already checked items.
 // Remove only when the whole selected group already has checkboxes.
 const remove=command==="check"&&starts.every(k=>[0,1].includes(d.lines[k]?.check));
 for(const k of starts){
  const r=d.lines[k]||{align:"left",check:null};
  if(command==="check")r.check=remove?null:[0,1].includes(r.check)?r.check:0;
  else r.align=command;
  if(r.align==="left"&&r.check===null)delete d.lines[k];else d.lines[k]=r;
 }
 return true;
}
function captureFormatSelection(editor){
 if(!imageDraft?.form?.isConnected||editor?.id!=="s8-description"||!imageDraft.form.contains(editor))return null;
 const a=editor.selectionStart,b=editor.selectionEnd,text=editor.value;
 const range=validSelection(text,a,b)?{a,b,text,editor}:null;
 imageDraft.formatSelection=range;
 return range;
}
function prepareFormatActivation(event){
 const button=event.target.closest?.('[data-s8="formatObservation"]'),editor=$("s8-description");
 if(!button||!imageDraft?.form?.isConnected||!editor||!imageDraft.form.contains(button))return;
 // Pointerdown happens before native focus/selection changes. A keyboard-focused
 // toolbar retains the range recorded when leaving the textarea.
 const range=document.activeElement===editor?captureFormatSelection(editor):imageDraft.formatSelection;
 imageDraft.formatActivation={button,range};
}
function applyFormat(command,button){
 const editor=$("s8-description");if(!editor||!imageDraft?.format||!imageDraft.form?.contains(editor))return;
 const activation=imageDraft.formatActivation;imageDraft.formatActivation=null;
 const range=activation?.button===button?activation.range:document.activeElement===editor?captureFormatSelection(editor):imageDraft.formatSelection;
 if(!range||range.editor!==editor||range.text!==editor.value||!validSelection(editor.value,range.a,range.b)){C.notify("Selecione o trecho que deseja formatar.");editor.focus();return;}
 const {a,b}=range,d=reviseFormat(imageDraft.format,editor.value);
 if(!applySelectionFormat(d,command,a,b)){C.notify("Selecione uma linha com texto.");editor.focus();editor.setSelectionRange(a,b);return;}
 imageDraft.format=d;refreshFormatPreview();editor.focus({preventScroll:true});editor.setSelectionRange(a,b);captureFormatSelection(editor);
}
function toggleInlineCheck(idValue,start){
 const n=note(idValue);if(!n)return;const d=cleanFormat(String(n.description||""),n.observationFormat),r=d.lines[start];if(!r||r.check===null)return;
 const previous=n.observationFormat,stamp=n.updatedAt;r.check=r.check===1?0:1;n.observationFormat=packFormat(d);n.updatedAt=new Date().toISOString();
 if(C.save()===false){n.observationFormat=previous;n.updatedAt=stamp;return;}
 const list=document.querySelector?.("#s8-panel .s8-note-list"),top=list?.scrollTop||0;redraw();const next=document.querySelector?.("#s8-panel .s8-note-list");if(next)next.scrollTop=top;
 document.getElementById("s8-note-"+idValue)?.querySelector?.('[data-s8="inlineCheck"][data-start="'+start+'"]')?.focus?.({preventScroll:true});
}
function borderWidth(n){return n?.imageBorder===true?clamp(Math.round(Number(n.imageBorderWidth)||1),1,8):0;}

function imageBudget(items,except=""){
 const total=notes.filter(n=>n.id!==except).reduce((n,x)=>n+allNoteImages(x).reduce((a,y)=>a+y.src.length,0),0);
 return total+items.reduce((n,x)=>n+x.src.length,0)<=IMAGE_TOTAL;
}
function imageData(file){
 return new Promise((resolve,reject)=>{
  if(!file||!/^image\/(?:jpeg|png|webp|gif|bmp|avif|x-ms-bmp)$/i.test(file.type)||file.size>FILE_LIMIT)return reject(Error("Escolha uma imagem válida de até 25 MB."));
  const url=URL.createObjectURL(file),img=new Image();
  function fail(){URL.revokeObjectURL(url);reject(Error("Não foi possível abrir esta imagem."));}
  img.onerror=fail;
  img.onload=()=>{
   try{
    if(!img.naturalWidth||!img.naturalHeight)throw Error("Imagem inválida.");
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
    if(!ctx)throw Error("Não foi possível preparar a imagem.");
    let edge=1600,src="";
    for(let attempt=0;attempt<8;attempt++){
     const ratio=Math.min(1,edge/Math.max(img.naturalWidth,img.naturalHeight));
     canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
     ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
     src=canvas.toDataURL("image/webp",.82-attempt*.045);
     if(!src.startsWith("data:image/webp;")){ctx.globalCompositeOperation="destination-over";ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.globalCompositeOperation="source-over";src=canvas.toDataURL("image/jpeg",.82-attempt*.045);}
     if(src.length<=IMAGE_SIZE&&validImage({src}))break;
     edge=Math.round(edge*.78);
    }
    if(!validImage({src}))throw Error("A imagem não coube no limite de armazenamento.");
    resolve({id:id(),name:String(file.name||"Imagem colada").slice(0,120),src,width:canvas.width,height:canvas.height});
   }catch(e){reject(e);}finally{URL.revokeObjectURL(url);}
  };
  img.src=url;
 });
}
function imageEditorMarkup(items,area="observation"){
 return items.map((x,i)=>'<div class="s8-image-edit-item"><img src="'+A(x.src)+'" alt="'+A(x.name||"Imagem "+(i+1))+'"><button type="button" data-s8="removeImageDraft" data-area="'+imageArea(area)+'" data-index="'+i+'" class="s8-image-remove" aria-label="Remover imagem '+(i+1)+'" title="Remover imagem">×</button></div>').join("");
}
function draftItems(draft,area){return imageArea(area)==="title"?draft.titleItems:draft.items;}
function editorSuffix(area){return imageArea(area)==="title"?"-title":"";}
function refreshImageEditor(draft){
 if(!draft||imageDraft!==draft||!draft.form?.isConnected)return;
 for(const area of ["observation","title"]){
  const suffix=editorSuffix(area),items=draftItems(draft,area),list=$("s8-image-edit-list"+suffix),hint=$("s8-image-edit-status"+suffix),picker=$("s8-image-input"+suffix);
  if(list)list.innerHTML=imageEditorMarkup(items,area);
  if(hint)hint.textContent=draft.busy&&draft.activeArea===area?"Preparando imagens…":[items.length?items.length+"/"+IMAGE_LIMIT+" imagens":"",draft.activeArea===area?draft.message:""].filter(Boolean).join(" · ");
  if(picker)picker.disabled=draft.busy||items.length>=IMAGE_LIMIT;
  const attach=draft.form.querySelector('[data-s8="chooseImages"][data-area="'+area+'"]');if(attach)attach.disabled=draft.busy||items.length>=IMAGE_LIMIT;
 }
 const submit=draft.form.querySelector('button[type="submit"]');if(submit)submit.disabled=draft.busy;
}
async function addDraftImages(files,area="observation"){
 const draft=imageDraft;if(!draft||!draft.form?.isConnected||draft.busy)return;
 area=imageArea(area);const items=draftItems(draft,area);
 draft.busy=true;draft.activeArea=area;draft.message="";refreshImageEditor(draft);
 try{
  for(const file of files){
   if(imageDraft!==draft||!draft.form.isConnected)return;
   if(items.length>=IMAGE_LIMIT){draft.message="Limite de imagens atingido nesta área.";break;}
   try{
    const item=await imageData(file);
    if(imageDraft!==draft||!draft.form.isConnected)return;
    if(!imageBudget([...draft.items,...draft.titleItems,item],draft.id)){draft.message="Espaço de imagens esgotado. Remova algum anexo.";break;}
    items.push(item);
   }catch(e){draft.message=e.message||"Não foi possível adicionar a imagem.";}
  }
 }finally{draft.busy=false;refreshImageEditor(draft);}
}
function imageIndex(n,area="observation"){const len=noteImages(n,area).length;return len?((Number(imagePositions.get(imageKey(n.id,area))||0)%len)+len)%len:0;}
function galleryMarkup(n,area="observation"){
 area=imageArea(area);const imgs=noteImages(n,area);if(!imgs.length)return "";
 const i=imageIndex(n,area),x=imgs[i],key=A(n.id),scope=' data-area="'+area+'"';
 return '<div class="s8-gallery" data-s8-gallery="'+key+'"'+scope+'><button type="button" class="s8-image-preview" data-s8="imageOpen" data-id="'+key+'"'+scope+' aria-label="Ampliar imagem '+(i+1)+' de '+imgs.length+'" title="Ampliar imagem"><img src="'+A(x.src)+'" alt="'+A(x.name||"Imagem do lembrete")+'" loading="lazy" decoding="async" draggable="false"><span class="s8-image-expand" aria-hidden="true">'+glyph("expand")+'</span></button>'+
 (imgs.length>1?'<button type="button" class="s8-image-nav s8-image-prev" data-s8="imagePrev" data-id="'+key+'"'+scope+' aria-label="Imagem anterior">'+glyph("chevronLeft")+'</button><button type="button" class="s8-image-nav s8-image-next" data-s8="imageNext" data-id="'+key+'"'+scope+' aria-label="Próxima imagem">'+glyph("chevronRight")+'</button><span class="s8-image-count" aria-live="polite">'+(i+1)+' / '+imgs.length+'</span>':'')+'</div>';
}
function moveImage(idValue,delta,area="observation"){
 area=imageArea(area);const n=note(idValue),imgs=noteImages(n,area);if(imgs.length<2)return;
 imagePositions.set(imageKey(idValue,area),(imageIndex(n,area)+delta+imgs.length)%imgs.length);
 const card=$("s8-note-"+idValue),gallery=card?.querySelector?.('.s8-gallery[data-area="'+area+'"]');
 if(gallery){const action=document.activeElement?.dataset?.s8;gallery.outerHTML=galleryMarkup(n,area);if(action==="imagePrev"||action==="imageNext")card.querySelector('[data-s8="'+action+'"][data-area="'+area+'"]')?.focus({preventScroll:true});}
 if(imageViewer?.id===idValue&&imageViewer.area===area){imageViewer.zoom=1;renderImageViewer();}
}
function closeImageViewer(){
 const v=imageViewer;if(!v)return;imageViewer=null;v.root.remove();if(v.returnFocus?.isConnected)v.returnFocus.focus({preventScroll:true});
}
function renderImageViewer(){
 const v=imageViewer;if(!v)return;
 const n=note(v.id),imgs=noteImages(n,v.area);if(!imgs.length){closeImageViewer();return;}
 const i=imageIndex(n,v.area),x=imgs[i];
 v.root.innerHTML='<div class="s8-viewer-top"><div><strong>'+E(n.title)+'</strong><small>'+E(x.name||"Imagem")+' · '+(i+1)+' / '+imgs.length+'</small></div><button type="button" data-s8="imageClose" class="s8-viewer-btn" aria-label="Fechar imagem" title="Fechar">'+glyph("close")+'</button></div>'+
 '<div class="s8-viewer-stage"><div class="s8-viewer-canvas" style="--s8-image-zoom:'+v.zoom+'"><img src="'+A(x.src)+'" alt="'+A(x.name||"Imagem do lembrete")+'" draggable="false"></div></div>'+
 '<div class="s8-viewer-controls">'+(imgs.length>1?'<button type="button" class="s8-viewer-btn" data-s8="viewerPrev" aria-label="Imagem anterior">'+glyph("chevronLeft")+'</button>':'')+
 '<button type="button" class="s8-viewer-btn" data-s8="imageZoomOut" aria-label="Diminuir zoom">'+glyph("minus")+'</button><button type="button" class="s8-viewer-btn s8-viewer-percent" data-s8="imageZoomReset" aria-label="Restaurar zoom">'+Math.round(v.zoom*100)+'%</button><button type="button" class="s8-viewer-btn" data-s8="imageZoomIn" aria-label="Aumentar zoom">'+glyph("plus")+'</button>'+
 (imgs.length>1?'<button type="button" class="s8-viewer-btn" data-s8="viewerNext" aria-label="Próxima imagem">'+glyph("chevronRight")+'</button>':'')+'</div>';
}
function openImageViewer(idValue,area="observation"){
 area=imageArea(area);const n=note(idValue);if(!noteImages(n,area).length||!document.createElement)return;
 closeContext();closeImageViewer();
 const overlay=document.createElement("div");overlay.id="s8-image-viewer";overlay.className="s8-image-viewer";overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label","Visualização de imagem");
 imageViewer={id:idValue,area,zoom:1,root:overlay,returnFocus:document.activeElement};
 document.body.appendChild(overlay);renderImageViewer();
 overlay.addEventListener("click",ev=>{if(ev.target===overlay||ev.target.classList?.contains("s8-viewer-stage")||ev.target.classList?.contains("s8-viewer-canvas"))closeImageViewer();});
 overlay.querySelector('[data-s8="imageClose"]')?.focus();
}
function imageZoom(delta){
 const v=imageViewer;if(!v)return;
 v.zoom=delta===0?1:clamp(v.zoom+delta,1,4);
 const canvas=v.root.querySelector(".s8-viewer-canvas"),label=v.root.querySelector(".s8-viewer-percent"),stage=v.root.querySelector(".s8-viewer-stage");
 if(canvas)canvas.style.setProperty("--s8-image-zoom",v.zoom);
 if(label)label.textContent=Math.round(v.zoom*100)+"%";
 if(v.zoom===1&&stage){stage.scrollLeft=0;stage.scrollTop=0;}
}

const id=()=>typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():"rem-"+Date.now()+"-"+Math.random().toString(36).slice(2);
function age(created){
 const elapsed=Math.max(0,Date.now()-new Date(created).getTime());
 const days=Math.floor(elapsed/86400000);
 if(!Number.isFinite(days)||days<=0)return "Adicionado hoje";
 if(days===1)return "Há 1 dia";
 if(days<7)return "Há "+days+" dias";
 if(days<30){const weeks=Math.floor(days/7);return "Há "+weeks+(weeks===1?" semana":" semanas");}
 const months=Math.floor(days/30);return "Há "+months+(months===1?" mês":" meses");
}
const icons={pin:"Alfinete",bookmark:"Continuidade",alert:"Importante",idea:"Ideia"};
function glyph(name){
 const paths={imageAdd:'<rect x="3" y="5" width="15" height="15" rx="2"/><circle cx="7.5" cy="9.5" r="1.5"/><path d="m3 17 5-5 4 4 2-2 4 4M20 2v6m-3-3h6"/>',expand:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',chevronLeft:'<path d="m15 18-6-6 6-6"/>',chevronRight:'<path d="m9 18 6-6-6-6"/>',sort:'<path d="M7 3v18m-4-4 4 4 4-4M13 5h8m-8 5h6m-6 5h4"/>',unlock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/>',reset:'<path d="M5 9a8 8 0 1 1 0 6M5 4v5h5"/>',all:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m7 12 3 3 7-7M2 7V2h5"/>',minus:'<path d="M5 12h14"/>',pin:'<path d="m16 3 5 5-4 2-3 5-5-5 5-3zM9 15l-6 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',note:'<path d="M5 3h14v13l-5 5H5zM14 21v-5h5M8 8h8m-8 4h6"/>',link:'<path d="M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-2 2m3 5a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l2-2"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',edit:'<path d="m4 16 11-11 4 4L8 20H4z"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',trash:'<path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14"/>',check:'<path d="m5 12 4 4L19 6"/>',select:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>'};
 return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||"")+'</svg>';
}
function smallButton(action,icon,label,extra=""){return '<button type="button" class="s8-mini" data-s8="'+action+'" title="'+A(label)+'" aria-label="'+A(label)+'" '+extra+'>'+glyph(icon)+'</button>';}

function encodedTarget(n){
 const l=n?.link;if(!l)return "none";
 return [l.scope,encodeURIComponent(l.id||""),encodeURIComponent(l.scope==="next"?l.cycleId||"":l.date||"")].join("|");
}
const scopeLabel={none:"Somente no mural",today:"Atividade do dia exibido",future:"Sessão ou atividade futura",next:"Próxima sessão de uma matéria",discipline:"Todas as sessões de uma matéria",cycle:"Todas as sessões de um ciclo",legacy:"Vínculo já existente"};
function initialScope(n){
 const l=n?.link;
 if(!l)return "none";
 if(l.scope==="next")return "next";
 if(l.scope==="discipline")return "discipline";
 if(l.scope==="cycle")return "cycle";
 if(l.scope==="session"){const x=S3?.model?.sessions?.find(x=>x.id===l.id);return x?.date===C.state.date?"today":"future";}
 if(l.scope==="entry")return l.date===C.state.date?"today":"future";
 return "legacy";
}
function subjectChoices(){
 const cycles=S3?.model?.cycles||[],subjects=(S3?.model?.subjects||[]).filter(x=>!x.archived);
 const available=subjects.map(x=>({value:"next|"+encodeURIComponent(x.id)+"|"+encodeURIComponent(x.cycleId||""),label:x.title+" · "+(cycles.find(c=>c.id===x.cycleId)?.title||"Sem ciclo")}));
 const known=new Set(subjects.map(x=>String(x.title||"").toLocaleLowerCase("pt-BR")));
 for(const x of S3?.model?.sessions||[]){
  if(x.rotationSlot)continue;
  const title=String(x.discipline||"").trim();
  if(!title||known.has(title.toLocaleLowerCase("pt-BR")))continue;
  known.add(title.toLocaleLowerCase("pt-BR"));
  available.push({value:"next|"+encodeURIComponent(title)+"|",label:title+" · sessão independente"});
 }
 return available.sort((a,b)=>a.label.localeCompare(b.label,"pt-BR"));
}
function targetRows(scope,dateFilter){
 const date=scope==="today"?C.state.date:(dateFilter||C.today());
 const allSessions=(S3?.model?.sessions||[]).filter(x=>!x.archived&&x.status!=="done");
 const validEntry=x=>(x.type==="focus"||x.type==="task"||x.type==="habit")&&!x.archivedAt&&x.status!=="done";
 if(scope==="today"||scope==="future"){
  const sessions=allSessions.filter(x=>x.date===date);
  // Usar as ocorrências do planejamento, inclusive recorrentes, sem listar
  // cada "Matemática 1, Matemática 2" de todos os dias de uma vez.
  const entries=(S2?.allOn?.(date)||(S2?.model?.entries||[]).filter(x=>x.date===date)).filter(validEntry);
  return [...sessions.map(x=>({value:"session|"+encodeURIComponent(x.id)+"|",label:"Sessão · "+(x.discipline||"Estudo")+(x.topic?" · "+x.topic:"")})),...entries.map(x=>({value:"entry|"+encodeURIComponent(x.id)+"|"+encodeURIComponent(date),label:(x.type==="focus"?"Foco":x.type==="habit"?"Rotina":"Tarefa")+" · "+x.title}))].sort((a,b)=>a.label.localeCompare(b.label,"pt-BR"));
 }
 if(scope==="next")return subjectChoices();
 if(scope==="discipline"){
  const values=new Set([...(S3?.model?.subjects||[]).map(x=>x.title),...allSessions.map(x=>x.discipline)].filter(Boolean));
  return [...values].sort((a,b)=>a.localeCompare(b,"pt-BR")).map(x=>({value:"discipline|"+encodeURIComponent(x)+"|",label:x}));
 }
 if(scope==="cycle")return (S3?.model?.cycles||[]).filter(x=>!x.archived).map(x=>({value:"cycle|"+encodeURIComponent(x.id)+"|",label:x.title}));
 return [];
}
function targets(selected,scope,dateFilter,query=""){
 const rows=targetRows(scope,dateFilter);
 const filter=String(query||"").trim().toLocaleLowerCase("pt-BR");
 const visible=filter?rows.filter(x=>x.label.toLocaleLowerCase("pt-BR").includes(filter)):rows;
 if(selected&&selected!=="none"&&!visible.some(x=>x.value===selected))visible.unshift({value:selected,label:describeEncodedLink(selected)||"Vínculo atual (preservado)"});
 if(!visible.length)return '<option value="">Nenhuma atividade encontrada</option>';
 return '<option value="">Escolha uma opção</option>'+visible.map(x=>'<option value="'+A(x.value)+'" '+(x.value===selected?"selected":"")+'>'+E(x.label)+'</option>').join("");
}
function describeEncodedLink(value){
 try{return linkLabel(parseTarget(value));}catch{return "";}
}
function linkLabel(link){
 if(!link)return "";
 if(link.scope==="session"){const x=S3?.model?.sessions?.find(x=>x.id===link.id);return x?"Sessão · "+(x.discipline||"Estudo")+" · "+x.date+(x.topic?" · "+x.topic:""):"Sessão indisponível";}
 if(link.scope==="entry"){const x=(S2?.allOn?.(link.date)||(S2?.model?.entries||[]).filter(x=>x.date===link.date)).find(x=>x.id===link.id);return x?(x.type==="focus"?"Foco":x.type==="habit"?"Rotina":"Tarefa")+" · "+x.title+" · "+link.date:"Atividade indisponível";}
 if(link.scope==="next"){const x=S3?.model?.sessions?.find(x=>x.id===link.boundSessionId),subject=(S3?.model?.subjects||[]).find(x=>x.id===link.id);return "Próxima sessão · "+(subject?.title||link.id)+(x?" · "+x.date:" · aguardando planejamento");}
 if(link.scope==="discipline")return "Todas as sessões · "+link.id;
 if(link.scope==="cycle")return "Ciclo · "+((S3?.model?.cycles||[]).find(x=>x.id===link.id)?.title||"não encontrado");
 return "Vínculo atual";
}
function parseTarget(value){
 if(!value||value==="none")return null;
 const [scope,encodedId,encodedDate=""]=String(value).split("|");
 if(!["session","entry","discipline","cycle","next"].includes(scope))throw Error("Tipo de vínculo inválido.");
 const id=decodeURIComponent(encodedId||""),date=decodeURIComponent(encodedDate);
 if(!id)throw Error("Escolha o vínculo.");
 return {scope,id,...(scope==="entry"?{date}:scope==="next"?{cycleId:date}:{})};
}
function subjectMatchesNext(x,link){
 if(link.cycleId&&x.cycleId!==link.cycleId)return false;
 const sub=(S3?.model?.subjects||[]).find(y=>y.id===link.id);
 const forecast=x.rotationSlot&&x.status==="pending"?S3?.rotationPreview?.(x):null;
 const subjectId=forecast?.id||x.subjectId||"",discipline=forecast?.title||x.discipline||"";
 const normalized=v=>String(v||"").trim().toLocaleLowerCase("pt-BR");
 return sub?(subjectId?subjectId===sub.id:normalized(discipline)===normalized(sub.title)):normalized(discipline)===normalized(link.id);
}
function nextEligible(x){
 return !!x&&!x.archived&&x.status==="pending"&&x.date>=C.today()&&x.id!==root.timing?.active?.sessionId&&!root.evolution?.closed?.[x.date]&&!root.planner?.closedDays?.includes(x.date);
}
function nextCandidate(link){
 const sessions=S3?.model?.sessions||[];
 const eligible=sessions.map((x,i)=>({x,i})).filter(({x})=>nextEligible(x)&&subjectMatchesNext(x,link));
 eligible.sort((a,b)=>a.x.date.localeCompare(b.x.date)||Number(a.x.planOrder??0)-Number(b.x.planOrder??0)||(a.x.startTime||"99:99").localeCompare(b.x.startTime||"99:99")||String(a.x.createdAt||"").localeCompare(String(b.x.createdAt||""))||a.i-b.i);
 return eligible[0]?.x||null;
}
function bindNextNotes(persist=true){
 let changed=false;
 for(const n of notes){
  const l=n.link;if(l?.scope!=="next")continue;
  const old=(S3?.model?.sessions||[]).find(x=>x.id===l.boundSessionId);
  const started=old&&root.timing?.records?.[old.id]?.startedAt;
  // A correctly reserved session keeps its reminder after starting. Legacy links
  // created after the timer began may point at the wrong session.
  const active=old&&old.id===root.timing?.active?.sessionId;
  const legacyLate=!l.bindingVersion&&started&&Date.parse(n.updatedAt||n.createdAt||"")>Date.parse(started);
  if(old&&!old.archived&&old.status==="done")continue;
  if(old&&!old.archived&&(active||old.status==="progress")&&!legacyLate)continue;
  const x=nextCandidate(l),target=x?.id;
  if(target!==l.boundSessionId){if(target)l.boundSessionId=target;else delete l.boundSessionId;changed=true;}
  if(target&&l.bindingVersion!==2){l.bindingVersion=2;changed=true;}
 }
 if(changed&&persist)C.save();
}
function complete(link){
 if(!link)return false;
 if(link.scope==="next"){
  if(!link.boundSessionId)return false;
  const x=S3?.model?.sessions?.find(x=>x.id===link.boundSessionId);
  return !x||x.archived||x.status==="done";
 }
 if(link.scope==="session"){
  const x=S3?.model?.sessions?.find(x=>x.id===link.id);
  return !x||x.archived||x.status==="done";
 }
 if(link.scope==="entry"){
  const p=S2?.model,entry=p?.entries?.find(x=>x.id===link.id);
  if(!entry||entry.archivedAt)return true;
  const actual=p.records?.[link.id+"@"+link.date]?.status||"pending";
  return actual==="done";
 }
 return false;
}
function prune(){
 bindNextNotes();
 let touched=false;
 for(const n of notes)if(n.link&&complete(n.link)){
  n.lastLinkLabel=linkLabel(n.link);
  n.link=null;touched=true;
 }
 if(touched)C.save();
}
function matches(n,ctx){
 const l=n.link;
 if(!l||complete(l)||ctx.status==="done")return false;
 if(l.scope==="next")return ctx.kind==="session"&&ctx.id===l.boundSessionId;
 if(l.scope==="session")return ctx.kind==="session"&&ctx.id===l.id;
 if(l.scope==="entry")return ctx.kind==="entry"&&ctx.id===l.id&&ctx.date===l.date;
 if(ctx.kind!=="session")return false;
 return l.scope==="discipline"&&ctx.discipline===l.id||l.scope==="cycle"&&ctx.cycleId===l.id;
}
function indicators(ctx){
 bindNextNotes();
 const linked=notes.filter(n=>matches(n,ctx));
 if(!linked.length)return "";
 const symbol=glyph("pin"); // Área de estudos apenas informa: as ações ficam exclusivamente no mural.
 return '<button type="button" class="s8-linked-pin" data-s8="jump" data-note-ids="'+A(linked.map(x=>x.id).join(","))+'" title="'+A(linked.length+" lembrete(s) vinculado(s). Abrir no mural.")+'" aria-label="Abrir '+linked.length+' lembrete(s) vinculado(s)">'+symbol+(linked.length>1?'<span>'+linked.length+'</span>':"")+'</button>';
}
const palette={high:"#f5dad1",medium:"#f5eecb",low:"#dcf0e3"};
const swatches=["#f5eecb","#f5dad1","#dcf0e3","#d6e7ff","#e5d9ff","#ffd9ed","#34364b","#ffffff"];
function safeColor(value){return /^#[0-9a-f]{6}$/i.test(String(value||""))?String(value).toLowerCase():"";}
function noteColor(n){return safeColor(n.color)||(important(n)?palette.high:palette.medium);}
function contrastColor(hex,opacity=100,behind="#ffffff"){
 const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),a=clamp(Number(opacity)||0,0,100)/100,back=rgb(behind);
 const [r,g,b]=rgb(hex).map((v,i)=>{const c=(v*a+back[i]*(1-a))/255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);});
 const l=.2126*r+.7152*g+.0722*b;return (l+.05)/.05>=1.05/(l+.05)?"#000000":"#ffffff";
}
function noteContrast(hex){return contrastColor(hex,ui.paperOpacity,safeColor(ui.backgroundColor)||(document.body?.dataset?.theme==="light"?"#f3f5fc":"#080913"));}
function refreshContrast(panel){for(const card of panel?.querySelectorAll?.("[data-s8-card]")||[]){const n=note(card.dataset.s8Card);if(n)card.style?.setProperty?.("--s8-note-fg",noteContrast(noteColor(n)));}}
function automatic(a,b){return Number(important(b))-Number(important(a))||String(b.createdAt).localeCompare(String(a.createdAt));}
function sorted(){
 const order=new Map((Array.isArray(ui.manualOrder)?ui.manualOrder:[]).map((id,i)=>[id,i]));
 return [...notes].sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||(!a.pinned&&!b.pinned?Number(important(b))-Number(important(a)):0)||(ui.orderMode==="manual"&&!a.pinned&&!b.pinned?((order.get(a.id)??1e9)-(order.get(b.id)??1e9)):0)||automatic(a,b));
}
function moveNote(id,targetId,after=false){
 const n=note(id),target=note(targetId);if(!n||n.pinned||!target||target.pinned||id===targetId||important(n)!==important(target))return false;
 const order=sorted().filter(x=>!x.pinned).map(x=>x.id).filter(x=>x!==id);
 order.splice(order.indexOf(targetId)+(after?1:0),0,id);ui.manualOrder=order;ui.orderMode="manual";C.save();redraw();return true;
}
function resetOrder(){ui.orderMode="auto";ui.manualOrder=[];C.save();redraw();}
function focusNote(id){const el=$("s8-note-"+id);el?.focus?.({preventScroll:true});el?.scrollIntoView?.({block:"nearest",inline:"nearest"});}
function selectionRedraw(id){redraw();if(id)focusNote(id);}
function toggleSelection(id){
 if(!note(id)||!visibleNotes().some(n=>n.id===id))return;
 selecting=true;selectedNotes.has(id)?selectedNotes.delete(id):selectedNotes.add(id);selectionAnchor=id;selectionRedraw(id);
}
function selectRange(id,additive=false){
 const ids=visibleNotes().map(n=>n.id),end=ids.indexOf(id);if(end<0)return;
 let start=ids.indexOf(selectionAnchor);if(start<0){start=end;selectionAnchor=id;}
 if(!additive)selectedNotes.clear();
 for(const key of ids.slice(Math.min(start,end),Math.max(start,end)+1))selectedNotes.add(key);
 selecting=true;selectionRedraw(id);
}
function selectionAction(act,focusId=null){
 const ids=visibleNotes().map(n=>n.id);
 if(act==="selectAll"||act==="selectAllContext"){selecting=true;selectedNotes=new Set(ids);}
 else if(act==="clearSelection"){selecting=true;selectedNotes.clear();selectionAnchor=null;}
 else if(act==="invertSelection"){selecting=true;selectedNotes=new Set(ids.filter(id=>!selectedNotes.has(id)));}
 else{selecting=false;selectedNotes.clear();selectionAnchor=null;}
 selectionRedraw(focusId);
}
function deleteSelected(){
 const chosen=visibleNotes().filter(n=>selectedNotes.has(n.id));if(!chosen.length)return false;
 if(!window.confirm("Excluir "+chosen.length+" lembrete(s) selecionado(s), incluindo seus anexos?"))return false;
 const ids=new Set(chosen.map(n=>n.id)),previous=notes.slice();
 for(let i=notes.length-1;i>=0;i--)if(ids.has(notes[i].id))notes.splice(i,1);
 if(C.save()===false){notes.splice(0,notes.length,...previous);C.notify("Não foi possível salvar a exclusão. Os lembretes foram preservados.");return false;}
 for(const n of chosen){imagePositions.delete(imageKey(n.id,"title"));imagePositions.delete(imageKey(n.id,"observation"));expandedNotes.delete(n.id);}
 if(imageViewer&&ids.has(imageViewer.id))closeImageViewer();
 selectedNotes.clear();selectionAnchor=null;selecting=false;redraw();C.notify(chosen.length+" lembrete(s) excluído(s).");return true;
}
function toggleObservation(id){if(!hasObservation(note(id)))return;const list=document.querySelector?.("#s8-panel .s8-note-list"),top=list?.scrollTop||0;expandedNotes.has(id)?expandedNotes.delete(id):expandedNotes.add(id);redraw();const next=document.querySelector?.("#s8-panel .s8-note-list");if(next)next.scrollTop=top;const fold=$("s8-note-"+id)?.querySelector?.(".s8-fold");fold?.scrollIntoView?.({block:"nearest",inline:"nearest"});}

function togglePin(idValue){const n=note(idValue);if(!n)return;n.pinned=!n.pinned;C.save();redraw();}
function setZoom(value,commit=false){
 ui.zoom=clamp(Number(value)||100,50,200);
 const list=document.querySelector?.("#s8-panel .s8-note-list"),out=$("s8-zoom-value"),slider=$("s8-zoom-slider");
 list?.style?.setProperty?.("--s8-z",String(ui.zoom/100));
 list?.style?.setProperty?.("--s8-card-width",Math.round((Number(ui.cardWidth)||212)*ui.zoom/100)+"px");
 if(out)out.textContent=ui.zoom+"%";if(slider)slider.value=String(ui.zoom);
 layoutNotes();if(commit)C.save();
}
function zoomBy(delta){setZoom((Number(ui.zoom)||100)+delta,true);redraw();}
function setOpacity(value,commit=false){
 ui.opacity=clamp(Number.isFinite(Number(value))?Number(value):28,0,100);
 applyAppearance();
 const out=$("s8-opacity-value");if(out)out.textContent=ui.opacity+"%";
 if(commit)C.save();
}
function selectColor(idValue,value){const n=note(idValue);if(!n)return;const color=safeColor(value);if(!color)throw Error("Cor inválida.");n.color=color;C.save();redraw();}
function pinPanel(){ui.keepOpen=!ui.keepOpen;opened=true;C.save();redraw();}
function visibleNotes(){return sorted().filter(n=>ui.filter==="pinned"?n.pinned:ui.filter==="all"||important(n)===(ui.filter==="high"));}
function syncSelection(){
 const total=visibleNotes().filter(n=>selectedNotes.has(n.id)).length;
 const count=$("s8-selection-count");if(count)count.textContent=total+" selecionado"+(total===1?"":"s");
 for(const b of document.querySelectorAll?.("[data-s8=bulkEdit]")||[])b.disabled=total===0;
 const all=document.querySelector?.("[data-s8=selectAll]");all?.setAttribute("aria-pressed",String(visibleNotes().length>0&&total===visibleNotes().length));
}
function selectAll(){
 const visible=visibleNotes();if(selecting&&visible.length&&visible.every(n=>selectedNotes.has(n.id)))selectionAction("exitSelection");
 else selectionAction("selectAll");
}
function bulkPin(value){if(!selectedNotes.size)return;for(const n of visibleNotes())if(selectedNotes.has(n.id))n.pinned=value;C.save();redraw();}
function bulkEdit(data){
 const chosen=visibleNotes().filter(n=>selectedNotes.has(n.id));if(!chosen.length)throw Error("Selecione ao menos um lembrete.");
 const mode=String(data.get("colorMode")||"keep"),color=safeColor(data.get("color")),priority=String(data.get("priority")||"keep"),pin=String(data.get("pin")||"keep");
 if(!["keep","custom","auto"].includes(mode)||mode==="custom"&&!color)throw Error("Escolha uma cor válida.");
 if(priority!=="keep"&&!["high","medium","low","yes","no"].includes(priority))throw Error("Escolha se os lembretes são importantes.");
 if(!["keep","pin","unpin"].includes(pin))throw Error("Fixação inválida.");
 for(const n of chosen){
  if(mode==="custom")n.color=color;else if(mode==="auto")n.color=null;
  if(priority!=="keep")n.priority=notePriority(priority);
  if(pin!=="keep")n.pinned=pin==="pin";
 }
 C.save();C.closeModal();redraw();C.notify(chosen.length+" lembrete(s) atualizado(s).");
}
function bulkEditMenu(){
 const chosen=visibleNotes().filter(n=>selectedNotes.has(n.id));if(!chosen.length){C.notify("Selecione ao menos um lembrete.");return;}
 C.openModal("Editar "+chosen.length+" lembrete"+(chosen.length===1?"":"s"),'<form id="s8-bulk-form" class="section-stack">'+
 '<label class="field"><span>Cor dos papéis</span><select name="colorMode" id="s8-bulk-color-mode"><option value="keep">Manter cores atuais</option><option value="custom">Mesma cor para os selecionados</option><option value="auto">Cor automática</option></select></label>'+
 '<div class="s8-swatches">'+swatches.map(color=>'<button type="button" class="s8-swatch" data-s8="bulkPreset" data-color="'+color+'" style="--swatch:'+color+'" aria-label="Cor '+color+'"></button>').join("")+'<input type="color" name="color" id="s8-bulk-color" value="#f5eecb" aria-label="Escolher qualquer cor"></div>'+
 '<label class="field"><span>Precisam de atenção especial?</span><select name="priority"><option value="keep">Manter atuais</option><option value="high">Sim</option><option value="low">Não</option></select></label>'+
 '<label class="field"><span>Fixação</span><select name="pin"><option value="keep">Manter atual</option><option value="pin">Fixar no topo</option><option value="unpin">Desafixar</option></select></label>'+
 '<div class="modal-footer"><button type="button" class="btn ghost" data-action="closeModal">Cancelar</button><button type="submit" class="btn primary">Aplicar aos selecionados</button></div></form>');
}


function closeContext(){const node=document.querySelector?.("#s8-context");node?.remove();contextAnchor=null;}
function showContext(anchor,html,compact=false){
 closeContext();if(!anchor?.getBoundingClientRect||!document.createElement)return;
 const menu=document.createElement("div");menu.id="s8-context";menu.className="s8-context"+(compact?" orb-menu-popup":" orb-manage");if(compact)menu.setAttribute("data-orb-compact","");menu.setAttribute("role","group");menu.setAttribute("aria-label","Opções do mural");menu.innerHTML=html;document.body.appendChild(menu);
 const r=anchor.getBoundingClientRect(),b=bounds(),w=menu.offsetWidth,h=menu.offsetHeight;
 menu.style.left=clamp(r.right-w,8,Math.max(8,b.width-w-8))+"px";
 menu.style.top=clamp(r.bottom+h+5<=b.height-8?r.bottom+5:r.top-h-5,8,Math.max(8,b.height-h-8))+"px";
 contextAnchor=anchor;menu.querySelector("button")?.focus({preventScroll:true});
}
function contextItem(act,ic,label,idValue="",tone=""){return '<button type="button" class="orb-menu-action '+tone+'" data-s8="'+act+'" data-id="'+A(idValue)+'">'+E(label)+'</button>';}
function noteMenu(idValue,anchor){
 const n=note(idValue);if(!n)return;const group=C.compactGroup||((label,items)=>items);
 showContext(anchor||$("s8-note-"+idValue),
 contextItem("edit","edit","Editar",n.id)+(n.description?contextItem("observation","note",expandedNotes.has(n.id)?"Recolher observação":"Abrir observação",n.id):"")+
 contextItem("copyNote","copy","Copiar lembrete",n.id)+contextItem("convert","arrow","Transformar em atividade",n.id)+contextItem("remove","trash","Excluir",n.id,"orb-menu-danger")+
 group("Organizar",contextItem("toggleImportant","sort",important(n)?"Retirar importância":"Marcar como importante",n.id)+contextItem("pinNote","pin",n.pinned?"Desafixar":"Fixar no topo",n.id))+contextItem("quickColor","edit","Alterar cor",n.id),true);
}
async function copyNote(idValue){
 const n=note(idValue);if(!n)return;
 const text=n.title+(n.description?"\n\n"+n.description:"");
 try{
  await navigator.clipboard.writeText(text);
 }catch{
  const field=document.createElement("textarea"),previous=document.activeElement;
  field.value=text;field.readOnly=true;field.setAttribute("aria-label","Texto do lembrete");
  field.style.cssText="position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none";
  document.body.appendChild(field);
  try{field.focus({preventScroll:true});field.select();field.setSelectionRange(0,text.length);if(!document.execCommand("copy"))throw Error("Cópia indisponível.");}
  catch{C.notify("Não foi possível copiar o lembrete.");return;}
  finally{field.remove();previous?.focus?.({preventScroll:true});}
 }
 C.notify("Lembrete copiado.");
}
function quickNoteOptions(idValue,kind){
 const n=note(idValue),anchor=$("s8-note-"+idValue);if(!n)return;
 showContext(anchor,'<div class="s8-quick-colors"><div class="s8-swatches">'+swatches.map(color=>'<button type="button" class="s8-swatch" data-s8="quickPreset" data-id="'+A(idValue)+'" data-color="'+color+'" style="--swatch:'+color+'" aria-label="Cor '+color+'"></button>').join("")+'<input type="color" data-s8-color="'+A(idValue)+'" value="'+noteColor(n)+'" aria-label="Outra cor"></div><button type="button" class="btn small ghost" data-s8="autoNoteColor" data-id="'+A(idValue)+'">Cor automática</button></div>');
}
function selectionMenu(anchor){showContext(anchor,'<div class="orb-manage-group">'+contextItem("selectAllContext","all",mobileMural()?"Selecionar visíveis":"Selecionar visíveis · Ctrl+A")+contextItem("clearSelection","select",mobileMural()?"Desmarcar todos":"Desmarcar todos · Esc")+contextItem("invertSelection","sort",mobileMural()?"Inverter seleção":"Inverter seleção · Ctrl+Shift+A")+contextItem("exitSelection","close","Sair da seleção")+'</div>',true);}
const appearanceKeys=["opacity","blur","background","backgroundColor","paperOpacity","spacing","radius","cardWidth","columns","layoutMode","fontSize","fontWeight","textAlign","shadow","showPriority","showAge","showDate","showLinks","showObservations","scrollObservations"];
const ranges={opacity:[0,100],blur:[0,25],paperOpacity:[55,100],spacing:[2,24],radius:[0,20],cardWidth:[120,360],fontSize:[10,22],fontWeight:[400,800],columns:[0,6]};
const choices={background:["glass","transparent","solid","original"],layoutMode:["masonry","uniform","list"],textAlign:["left","center","right"]};
function setAppearance(key,value){
 if(!appearanceKeys.includes(key)&&key!=="keepOpen")return;
 if(ranges[key]){if(!Number.isFinite(Number(value)))return;value=clamp(Number(value),...ranges[key]);}
 else if(choices[key]){if(!choices[key].includes(value))return;}
 else if(key==="backgroundColor"){value=safeColor(value);}
 else value=!!value;
 ui[key]=value;applyAppearance();layoutNotes();refreshSettingsPreview();
 const out=document.querySelector?.('[data-s8-value="'+key+'"]');if(out)out.textContent=prefValue(key);
}
function resetAppearance(){for(const k of appearanceKeys)ui[k]=defaults[k];C.save();applyAppearance();layoutNotes();refreshSettingsPreview();const settings=document.querySelector?.(".s8-settings");for(const input of settings?.querySelectorAll?.("[data-s8-pref]")||[]){const key=input.dataset.s8Pref;if(input.type==="checkbox")input.checked=!!ui[key];else input.value=ui[key];}for(const out of settings?.querySelectorAll?.("[data-s8-value]")||[])out.textContent=prefValue(out.dataset.s8Value);const custom=$("s8-custom-bg");if(custom){custom.value=ui.backgroundColor;custom.removeAttribute?.("aria-invalid");}}
function prefValue(key){return key==="columns"&&Number(ui[key])===0?"Automático":ui[key]+(["opacity","paperOpacity"].includes(key)?"%":["fontSize","spacing","radius","cardWidth"].includes(key)?" px":"");}
let previewExpanded=true;
function toggleSettingsPreview(){
 previewExpanded=!previewExpanded;
 const button=$("s8-preview-toggle"),scene=$("s8-preview-scene");
 if(button){button.setAttribute?.("aria-expanded",String(previewExpanded));const label=button.querySelector?.(".s8-preview-action");if(label)label.textContent=previewExpanded?"Ocultar":"Mostrar";}
 if(scene)scene.hidden=!previewExpanded;
 if(previewExpanded)refreshSettingsPreview();
}
function settingsMenu(){
 const range=(key,label,step=1)=>'<label class="s8-setting"><span>'+label+' <output data-s8-value="'+key+'">'+E(prefValue(key))+'</output></span><input type="range" data-s8-pref="'+key+'" min="'+ranges[key][0]+'" max="'+ranges[key][1]+'" step="'+step+'" value="'+A(ui[key])+'"></label>';
 const select=(key,label,opts)=>'<div class="s8-setting"><span id="s8-pref-label-'+key+'">'+label+'</span><div class="s8-pref-options" role="group" aria-labelledby="s8-pref-label-'+key+'">'+opts.map(([v,l])=>'<button type="button" data-s8="prefChoice" data-key="'+key+'" data-value="'+v+'" aria-pressed="'+(ui[key]===v)+'">'+l+'</button>').join("")+'</div></div>';
 const toggle=(key,label)=>'<label class="s8-setting s8-switch"><span>'+label+'</span><input type="checkbox" data-s8-pref="'+key+'" '+(ui[key]?"checked":"")+'></label>';
 const group=(label,html,open=false)=>'<details class="s8-setting-group" '+(open?"open":"")+'><summary>'+label+'</summary><div>'+html+'</div></details>';
 const colors=["#11132a","#273749","#34433b","#45344a","#555555"];
 const palette='<div class="s8-setting"><span>Cor do fundo</span><div class="s8-pref-colors">'+colors.map(c=>'<button type="button" data-s8="prefColor" data-color="'+c+'" aria-label="Cor '+c+'" aria-pressed="'+(ui.backgroundColor===c)+'" style="--swatch:'+c+'"></button>').join("")+'<button type="button" class="btn small ghost" data-s8="themeColor" aria-pressed="'+!ui.backgroundColor+'">Tema</button></div><label class="s8-custom-color"><span>Cor personalizada</span><input type="text" maxlength="7" id="s8-custom-bg" aria-label="Cor personalizada em hexadecimal" placeholder="#RRGGBB" value="'+A(safeColor(ui.backgroundColor))+'"></label></div>';
 C.openModal("Configurações do mural",'<div class="section-stack s8-settings"><div class="s8-settings-preview"><button type="button" id="s8-preview-toggle" class="s8-preview-caption" data-s8="togglePreview" aria-controls="s8-preview-scene" aria-expanded="'+previewExpanded+'"><span>Prévia</span><span class="s8-preview-action">'+(previewExpanded?"Ocultar":"Mostrar")+'</span><span class="s8-preview-chevron" aria-hidden="true"></span></button><div id="s8-preview-scene" class="s8-preview-scene" '+(previewExpanded?"":"hidden")+'><div class="s8-preview-back" aria-hidden="true"><i></i><i></i><i></i></div><div id="s8-appearance-preview" class="s8-panel s8-preview-panel" aria-label="Prévia ilustrativa do mural"><div class="s8-preview-head"><strong>Lembretes</strong><span>'+glyph("plus")+glyph("lock")+glyph("more")+glyph("close")+'</span></div><div class="s8-preview-grid"><article class="s8-preview-paper" style="--s8-note-bg:#f5eecb"><span class="s8-note-priority" data-priority="high">Importante</span><div class="s8-note-title">Revisar Matemática</div><small class="s8-age">Hoje</small><small class="s8-created">28/11</small><span class="s8-link-symbol">Vínculo</span><span class="s8-fold">Observação</span></article><article class="s8-preview-paper" style="--s8-note-bg:#e4c8cb"><div class="s8-note-title">Organizar estudos</div></article></div></div></div></div><div class="s8-settings-groups">'+
 group("Aparência",select("background","Fundo",[["glass","Vidro translúcido"],["transparent","Transparente"],["solid","Sólido"],["original","Tema original"]])+range("opacity","Opacidade do fundo")+range("blur","Desfoque")+palette+range("paperOpacity","Opacidade dos papéis")+range("radius","Bordas")+toggle("shadow","Sombras dos papéis"),true)+
 group("Organização",select("layoutMode","Distribuição",[["masonry","Compacta"],["uniform","Grade uniforme"],["list","Lista"]])+range("columns","Colunas")+range("spacing","Espaçamento")+range("cardWidth","Largura dos cartões"))+
 group("Tipografia",range("fontSize","Tamanho do texto")+range("fontWeight","Espessura",50)+select("textAlign","Alinhamento",[["left","Esquerda"],["center","Centro"],["right","Direita"]]))+
 group("Informações visíveis",toggle("showPriority","Indicador de importância")+toggle("showAge","Tempo desde a criação")+toggle("showDate","Data de criação")+toggle("showLinks","Vínculos")+toggle("showObservations","Indicador de observação"))+
 group("Comportamento",toggle("keepOpen","Manter mural aberto ao voltar ao Início")+toggle("scrollObservations","Rolagem interna nas observações"))+
 '</div><div class="modal-footer"><button type="button" class="btn ghost" data-s8="resetAppearance">Restaurar aparência</button><button type="button" class="btn primary" data-action="closeModal">Fechar</button></div></div>');
 refreshSettingsPreview();
}
function appearanceVars(){return {"--s8-opacity":(ui.background==="transparent"?0:ui.background==="solid"?100:clamp(Number(ui.opacity),0,100))+"%","--s8-blur":(ui.background==="transparent"||ui.background==="solid"?0:ui.blur)+"px","--s8-base":safeColor(ui.backgroundColor)||"var(--bg2)","--s8-paper-opacity":ui.paperOpacity+"%","--s8-gap":ui.spacing+"px","--s8-radius":ui.radius+"px","--s8-font":ui.fontSize+"px","--s8-weight":ui.fontWeight,"--s8-align":ui.textAlign,"--s8-shadow":ui.shadow?"0 3px 10px #0003":"none"};}
function styleAppearance(panel){if(!panel?.style?.setProperty)return;
 for(const [k,v] of Object.entries(appearanceVars()))panel.style.setProperty(k,String(v));
 panel.dataset.layout=ui.layoutMode;panel.dataset.showPriority=String(ui.showPriority);panel.dataset.showAge=String(ui.showAge);panel.dataset.showDate=String(ui.showDate);panel.dataset.showLinks=String(ui.showLinks);panel.dataset.showObservations=String(ui.showObservations);panel.dataset.scrollObservations=String(ui.scrollObservations);
}
function refreshSettingsPreview(){
 const preview=document.querySelector?.("#s8-appearance-preview");if(!preview)return;
 styleAppearance(preview);
 preview.style.setProperty("--s8-preview-card-width",Math.round(ui.cardWidth*.68)+"px");
 preview.dataset.previewCols=String(ui.layoutMode==="list"?1:ui.columns?Math.min(2,ui.columns):0);
 const settings=preview.closest(".s8-settings");
 for(const btn of settings.querySelectorAll('[data-s8="prefChoice"]'))btn.setAttribute("aria-pressed",String(ui[btn.dataset.key]===btn.dataset.value));
 for(const btn of settings.querySelectorAll('[data-s8="prefColor"]'))btn.setAttribute("aria-pressed",String(ui.backgroundColor===btn.dataset.color));
 settings.querySelector('[data-s8="themeColor"]')?.setAttribute("aria-pressed",String(!ui.backgroundColor));
 for(const out of settings.querySelectorAll("[data-s8-value]"))out.textContent=prefValue(out.dataset.s8Value);
}
function applyAppearance(){
 const panel=document.querySelector?.("#s8-panel");if(!panel)return;
 styleAppearance(panel);refreshContrast(panel);
 const list=panel.querySelector(".s8-note-list");list?.style.setProperty("--s8-card-width",Math.round(ui.cardWidth*ui.zoom/100)+"px");
}
// Distribute in reading order; compact mode puts each card in the shortest column.
function layoutColumns(width,count,gap,cardWidth,zoom,requested,mode){
 if(mode==="list")return 1;
 const max=Math.max(1,Math.floor((width+gap)/(110+gap)));
 const automatic=Math.max(1,Math.floor((width+gap)/(Math.max(110,cardWidth*zoom/100)+gap)));
 return Math.max(1,Math.min(count||1,max,requested||automatic));
}
function compactPlacement(heights,columns,gap,unit=4){
 const rows=Array(columns).fill(1);
 return heights.map(height=>{
  const col=rows.indexOf(Math.min(...rows)),start=rows[col],span=Math.max(1,Math.ceil((height+gap)/unit));
  rows[col]+=span;return {column:col+1,start,span};
 });
}
function layoutNotes(){
 const panel=document.querySelector?.("#s8-panel"),list=panel?.querySelector(".s8-note-list");if(!list)return;
 const gap=Math.max(0,Number(ui.spacing)||0);
 for(const group of list.querySelectorAll(".s8-note-group")){
  const cards=Array.from(group.querySelectorAll(".s8-note")),w=group.clientWidth;if(!w)continue;
  const cols=layoutColumns(w,cards.length,gap,Number(ui.cardWidth)||212,Number(ui.zoom)||100,Number(ui.columns)||0,ui.layoutMode);
  const value=String(cols);if(group.style.getPropertyValue("--s8-cols")!==value)group.style.setProperty("--s8-cols",value);
  if(ui.layoutMode!=="masonry"){for(const card of cards){card.style.gridColumn="";card.style.gridRow="";}continue;}
  // Equal column widths allow measurement before assigning the final row.
  for(const card of cards)if(!card.style.gridColumn||Number(card.style.gridColumn)>cols)card.style.gridColumn="1";
  const heights=cards.map(card=>card.getBoundingClientRect().height);
  const positions=compactPlacement(heights,cols,gap);
  cards.forEach((card,i)=>{
   const p=positions[i],col=String(p.column),row=p.start+" / span "+p.span;
   if(card.style.gridColumn!==col)card.style.gridColumn=col;
   if(card.style.gridRow!==row)card.style.gridRow=row;
  });
 }
}
function observeLayout(){
 layoutObserver?.disconnect();layoutObserver=null;applyAppearance();layoutNotes();
 const list=document.querySelector?.("#s8-panel .s8-note-list");
 if(list&&typeof ResizeObserver!=="undefined"){
  layoutObserver=new ResizeObserver(()=>layoutNotes());layoutObserver.observe(list);
  for(const card of list.querySelectorAll(".s8-note"))layoutObserver.observe(card);
 }
}

// Shared academic rendering. Legacy fallback preserves HTTP(S) links in standalone tests.
function linkify(value,format=E,markdown=false){
 if(window.OrbitaText)return window.OrbitaText.html(value,{markdown},format);
 const source=String(value??""),pattern=/(?:https?:\/\/|www\.)[^\s<>"'\x60]+/giu;
 let result="",last=0;
 for(const match of source.matchAll(pattern)){
  let url=match[0],tail="";
  // Do not turn punctuation surrounding a URL into part of the link.
  while(/[.,;:!?]$/.test(url)||url.endsWith(")")&&(url.match(/\)/g)||[]).length>(url.match(/\(/g)||[]).length||url.endsWith("]")&&(url.match(/\]/g)||[]).length>(url.match(/\[/g)||[]).length||url.endsWith("}")&&(url.match(/\}/g)||[]).length>(url.match(/\{/g)||[]).length){tail=url.slice(-1)+tail;url=url.slice(0,-1);}
  result+=format(source.slice(last,match.index),last);last=match.index+match[0].length;
  try{
   const parsed=new URL(/^www\./i.test(url)?"https://"+url:url);
   if(!["http:","https:"].includes(parsed.protocol)||!parsed.hostname)throw Error("Invalid URL");
   result+='<a class="s8-note-link" href="'+A(parsed.href)+'" target="_blank" rel="noopener noreferrer">'+format(url,match.index)+'</a>'+format(tail,match.index+url.length);
  }catch{result+=format(match[0],match.index);}
 }
 return result+format(source.slice(last),last);
}

function markup(){
 if(!opened)return '<div id="s8-floating-root" class="s8-float" aria-label="Lembretes"><button type="button" class="s8-trigger" data-s8="toggle" aria-expanded="false" title="Abrir lembretes" aria-label="Abrir lembretes" aria-keyshortcuts="L">'+"<svg width=\"27\" height=\"27\" viewBox=\"0 0 28 28\" fill=\"none\" aria-hidden=\"true\"><path d=\"M5 7h18v17H5z\" fill=\"#f4e5ad\" stroke=\"#aa9860\" stroke-width=\"1.5\"/><path d=\"M7 11h14M7 15h14M7 19h10\" stroke=\"#b4a675\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><path d=\"m15 4 4 5\" stroke=\"#a44950\" stroke-width=\"2.5\" stroke-linecap=\"round\"/><circle cx=\"14\" cy=\"5\" r=\"4\" fill=\"#d96874\" stroke=\"#a44950\" stroke-width=\"1\"/><circle cx=\"13\" cy=\"4\" r=\"1.1\" fill=\"#ffe2e5\"/></svg>"+(notes.length?'<span class="s8-count">'+notes.length+'</span>':"")+'</button></div>';
 const renderNote=n=>{
  const p=important(n)?"high":"low",link=n.link?linkLabel(n.link):n.lastLinkLabel?"Vínculo encerrado · "+n.lastLinkLabel:"";
  return '<article id="s8-note-'+A(n.id)+'" data-s8-card="'+A(n.id)+'" class="s8-note s8-priority-'+p+(highlightIds.includes(n.id)?' s8-highlight':'')+(selecting&&selectedNotes.has(n.id)?' s8-selected':'')+(n.pinned?' s8-pinned':'')+(hasObservation(n)?' s8-has-observation':'')+(expandedNotes.has(n.id)?' s8-expanded':'')+'" tabindex="0" '+(selecting?'role="checkbox" aria-checked="'+selectedNotes.has(n.id)+'"': 'role="group"')+' aria-label="'+A(n.title)+'" style="--s8-note-bg:'+noteColor(n)+';--s8-note-fg:'+noteContrast(noteColor(n))+';--s8-image-border:'+borderWidth(n)+'px">'+
   '<div class="s8-note-top">'+(selecting&&selectedNotes.has(n.id)?'<span class="s8-selected-mark" aria-hidden="true">'+glyph("check")+'</span>':"")+
   (important(n)?'<span class="s8-note-priority" data-priority="high" title="Precisa de atenção especial">Importante</span>':"")+'<div class="s8-note-tools">'+
   '<small class="s8-age">'+E(age(n.createdAt))+'</small><small class="s8-created">'+E(String(n.createdAt||"").slice(0,10).split("-").reverse().join("/"))+'</small>'+(link?'<span class="s8-link-symbol" title="'+A(link)+'" aria-label="'+A(link)+'">'+glyph("link")+'</span>':"")+
   smallButton("pinNote","pin",n.pinned?"Desafixar lembrete":"Fixar no topo",'data-id="'+A(n.id)+'" aria-pressed="'+!!n.pinned+'"')+
   smallButton("noteMenu","more","Mais opções",'data-id="'+A(n.id)+'"')+'</div></div>'+
   '<div class="s8-note-title">'+linkify(n.title)+'</div>'+galleryMarkup(n,"title")+
   (hasObservation(n)?'<button class="s8-fold" type="button" data-s8="observation" data-id="'+A(n.id)+'" aria-label="Abrir ou recolher observação" aria-expanded="'+expandedNotes.has(n.id)+'"></button>':"")+
   (n.description&&expandedNotes.has(n.id)?observationMarkup(n):"")+galleryMarkup(n,"observation")+'</article>';
 };
 const visible=visibleNotes();
 // Keep the saved priority/manual order, but avoid isolated half-empty grids per priority.
 const list=visible.length?'<div class="s8-note-group">'+visible.map(renderNote).join("")+'</div>':"";
 const z=clamp((Number(ui.zoom)||100)/100,.5,2);
 const headTitle='<div data-s8="movePanel" title="'+(ui.locked?"Mural travado":"Arraste para mover o mural")+'"><strong>Lembretes <small>'+visibleNotes().length+(visibleNotes().length!==notes.length?"/"+notes.length:"")+'</small></strong></div>';
 const tools=[smallButton("new","plus","Novo lembrete"),smallButton("lock",ui.locked?"lock":"unlock",ui.locked?"Destravar mural":"Travar posição e tamanho",'aria-pressed="'+!!ui.locked+'"'),smallButton("settings","more","Aparência do mural"),smallButton("close","close",mobileMural()?"Fechar mural":"Fechar mural (Esc ou L)")];
 const headTools='<div class="s8-head-tools">'+(controlsSide==="left"?tools.reverse():tools).join("")+'</div>';
 const header='<header class="s8-panel-head" data-controls-side="'+controlsSide+'" data-controls-vertical="'+controlsVertical+'">'+(controlsSide==="left"?headTools+headTitle:headTitle+headTools)+'</header>';
 return '<div id="s8-floating-root" class="s8-float s8-open" aria-label="Lembretes"><section id="s8-panel" class="s8-panel" style="--s8-opacity:'+clamp(Number(ui.opacity),0,100)+'%" aria-label="Mural de lembretes">'+(controlsVertical==="top"?header:"")+
 '<div class="s8-toolbar"><div class="s8-toolbar-group">'+smallButton("selectMode","select",mobileMural()?"Selecionar · segure para opções":"Selecionar · botão direito para opções",'aria-pressed="'+selecting+'"')+smallButton("resetOrder","sort","Organizar por importância",'aria-pressed="'+(ui.orderMode==="auto")+'"')+'</div><select id="s8-filter" aria-label="Filtrar lembretes">'+[["all","Todos"],["pinned","Fixados"],["high","Importantes"],["low","Comuns"]].map(([k,l])=>'<option value="'+k+'" '+(ui.filter===k?"selected":"")+'>'+l+'</option>').join("")+'</select></div>'+
 (selecting?'<div class="s8-bulk-tools"><span id="s8-selection-count">'+selectedNotes.size+' selecionado'+(selectedNotes.size===1?"":"s")+'</span><button type="button" class="s8-bulk-edit" data-s8="bulkEdit" '+(!selectedNotes.size?"disabled":"")+'>'+glyph("edit")+' Editar</button>'+smallButton("selectMode","close","Sair da seleção")+'</div>':"")+
 '<div class="s8-note-list" style="--s8-z:'+z+';--s8-card-width:'+Math.round(ui.cardWidth*z)+'px">'+(list||'<p class="s8-empty">'+(notes.length?"Sem lembretes neste filtro.":"Nenhum lembrete.")+'</p>')+'</div>'+
 '<div class="s8-zoom-bar">'+smallButton("reset","reset","Restaurar posição e tamanho")+'<span class="s8-footer-divider"></span>'+smallButton("zoomOut","minus","Diminuir zoom")+'<input id="s8-zoom-slider" type="range" min="50" max="200" step="5" value="'+(Number(ui.zoom)||100)+'" aria-label="Zoom dos lembretes"><output id="s8-zoom-value">'+Math.round(Number(ui.zoom)||100)+'%</output>'+smallButton("zoomIn","plus","Aumentar zoom")+'</div>'+
 (controlsVertical==="bottom"?header:"")+
 (!ui.locked?["nw","n","ne","e","se","s","sw","w"].map(edge=>'<div class="s8-resize-handle s8-edge-'+edge+'" data-s8="resize" data-edge="'+edge+'" title="Redimensionar mural" aria-hidden="true"></div>').join(""):"")+'</section></div>';
}

function redraw(){closeContext();C.render();}
function jump(raw){
 highlightIds=String(raw||"").split(",").filter(id=>notes.some(n=>n.id===id));
 if(!highlightIds.length)return;
 ui.filter="all";openPanel();
 const element=$("s8-note-"+highlightIds[0]);
 element?.scrollIntoView?.({behavior:"smooth",block:"nearest"});
}
function selectedDateForLink(n,preselected){
 if(preselected?.target?.startsWith("session|"))return S3?.model?.sessions?.find(x=>x.id===preselected.target.split("|")[1])?.date||C.today();
 if(preselected?.target?.startsWith("entry|"))return decodeURIComponent(preselected.target.split("|")[2]||"")||C.today();
 if(n?.link?.scope==="entry")return n.link.date||C.today();
 if(n?.link?.scope==="session")return S3?.model?.sessions?.find(x=>x.id===n.link.id)?.date||C.today();
 return C.today();
}
function edit(idValue,preselected){
 const n=idValue?note(idValue):null;
 if(idValue&&!n)return C.notify("Lembrete não encontrado.");
 const scope=preselected?.scope||initialScope(n),target=preselected?.target||encodedTarget(n),targetDate=selectedDateForLink(n,preselected);
 const attachments=noteImages(n).slice(),titleAttachments=noteImages(n,"title").slice();
 C.openModal(n?"Editar lembrete":"Novo lembrete",'<form id="s8-note-form" class="section-stack">'+
 '<input type="hidden" name="id" value="'+A(n?.id||"")+'">'+
 '<div class="field"><label for="s8-title">Título</label><div class="s8-composer"><input id="s8-title" name="title" maxlength="140" required value="'+A(n?.title||"")+'" placeholder="O que você quer lembrar?">'+
 '<div class="s8-image-edit-list" id="s8-image-edit-list-title">'+imageEditorMarkup(titleAttachments,"title")+'</div>'+
 '<div class="s8-composer-tools"><small id="s8-image-edit-status-title" aria-live="polite"></small><button type="button" class="s8-composer-attach" data-s8="chooseImages" data-area="title" aria-label="Adicionar imagens ao título" title="Adicionar imagens ao título">'+glyph("imageAdd")+'</button><input class="s8-image-file" id="s8-image-input-title" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp" multiple tabindex="-1" aria-label="Selecionar imagens do título"></div></div></div>'+
 '<div class="field"><label for="s8-description">Observações (opcional)</label><div class="s8-composer" id="s8-composer"><textarea id="s8-description" name="description" rows="3" placeholder="'+(mobileMural()?"Escreva ou adicione uma imagem…":"Escreva ou cole uma imagem (Ctrl + V)…")+'">'+E(n?.description||"")+'</textarea>'+
 '<div class="s8-format-tools" role="group" aria-label="Formatar observação">'+[["bold","B","Negrito"],["italic","I","Itálico"],["underline","U","Sublinhado"],["strike","S","Riscado"],["left","<svg viewBox=\"0 0 16 16\" width=\"14\" height=\"14\" aria-hidden=\"true\"><path d=\"M2 3h12M2 7h8M2 11h12M2 15h8\" stroke=\"currentColor\" fill=\"none\"/></svg>","Alinhar à esquerda"],["center","<svg viewBox=\"0 0 16 16\" width=\"14\" height=\"14\" aria-hidden=\"true\"><path d=\"M2 3h12M4 7h8M2 11h12M4 15h8\" stroke=\"currentColor\" fill=\"none\"/></svg>","Centralizar"],["right","<svg viewBox=\"0 0 16 16\" width=\"14\" height=\"14\" aria-hidden=\"true\"><path d=\"M2 3h12M6 7h8M2 11h12M6 15h8\" stroke=\"currentColor\" fill=\"none\"/></svg>","Alinhar à direita"],["check","○","Adicionar ou remover marcação"]].map(([cmd,label,title])=>'<button type="button" data-s8="formatObservation" data-command="'+cmd+'" class="s8-format-'+cmd+'" title="'+title+'" aria-label="'+title+'">'+label+'</button>').join("")+'</div><div id="s8-format-preview" class="s8-format-preview" hidden></div>'+
 '<div class="s8-image-edit-list" id="s8-image-edit-list">'+imageEditorMarkup(attachments)+'</div>'+
 '<div class="s8-composer-tools"><small id="s8-image-edit-status" aria-live="polite">'+(attachments.length?attachments.length+'/'+IMAGE_LIMIT+' imagens':'')+'</small><button type="button" class="s8-composer-attach" data-s8="chooseImages" data-area="observation" aria-label="Adicionar imagens à observação" title="Adicionar imagens de uma pasta">'+glyph("imageAdd")+'</button><input class="s8-image-file" id="s8-image-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp" multiple tabindex="-1" aria-label="Selecionar arquivos de imagem"></div></div></div>'+
 '<fieldset class="s8-importance-field"><legend>Este lembrete precisa de atenção especial?</legend><div class="s8-importance-choice">'+[["low","Não"],["high","Sim"]].map(([key,label])=>'<label><input type="radio" name="priority" value="'+key+'" '+((important(n)? "high":"low")===key?"checked":"")+'><span>'+label+'</span></label>').join("")+'</div></fieldset>'+
 '<div class="field"><label>Cor do papel</label><div class="s8-swatches">'+swatches.map(color=>'<button type="button" class="s8-swatch" data-s8="presetColor" data-color="'+color+'" style="--swatch:'+color+'" aria-label="Cor '+color+'"></button>').join("")+'<input type="color" name="color" id="s8-note-color" aria-label="Escolher qualquer cor" value="'+noteColor(n||{priority:"medium"})+'"></div><label class="checkline"><input type="checkbox" name="autoColor" '+(!safeColor(n?.color)?"checked":"")+'> Cor automática</label><label class="checkline"><input type="checkbox" name="pinned" '+(n?.pinned?"checked":"")+'> Fixar este lembrete no topo</label></div>'+
 '<fieldset class="s8-border-settings"><legend>Borda das imagens</legend><label class="checkline"><input type="checkbox" name="imageBorder" '+(n?.imageBorder===true?"checked":"")+'> Ativar borda</label><label class="s8-border-width">Espessura <input type="range" name="imageBorderWidth" min="1" max="8" value="'+(borderWidth(n)||1)+'" '+(n?.imageBorder===true?"":"disabled")+'><output>'+ (borderWidth(n)||1)+' px</output></label></fieldset>'+
 '<div class="field"><label>Ícone quando vinculado</label><select name="icon">'+Object.entries(icons).map(([key,value])=>'<option value="'+key+'" '+((n?.icon||"pin")===key?"selected":"")+'>'+E(value)+'</option>').join("")+'</select></div>'+
 '<div class="field"><label>Onde este lembrete deve aparecer?</label><select name="linkScope" id="s8-link-scope">'+Object.entries(scopeLabel).filter(([k])=>k!=="legacy").map(([k,v])=>'<option value="'+k+'" '+((preselected? (preselected.scope===k) : initialScope(n)===k)?"selected":"")+'>'+E(v)+'</option>').join("")+(initialScope(n)==="legacy"?'<option value="legacy" selected>Vínculo anterior</option>':"")+'</select></div>'+
 '<div class="field" id="s8-target-wrap" '+(scope==="none"?"hidden":"")+'><label id="s8-target-label">Escolher vínculo</label>'+
 '<div id="s8-future-date-wrap" '+(scope==="future"?"":"hidden")+'><label for="s8-future-date">Data da atividade</label><input type="date" id="s8-future-date" value="'+A(targetDate)+'" min="'+A(C.today())+'"></div>'+
 '<label class="s8-search-label" for="s8-target-search">Filtrar opções</label><input type="search" id="s8-target-search" placeholder="Pesquisar atividade ou matéria" autocomplete="off">'+
 '<select name="target" id="s8-link-target">'+targets(target,scope,scope==="future"?targetDate:undefined)+'</select>'+
 '<small id="s8-link-help">Vínculos específicos encerram ao concluir a atividade; o lembrete permanece no mural.</small></div>'+
 '<p class="note">Lembretes não possuem conclusão ou data obrigatória. Ficam aqui até você excluir ou transformar em uma atividade.</p>'+
 '<div class="modal-footer"><button type="button" class="btn ghost" data-action="closeModal">Cancelar</button><button type="submit" class="btn primary">Salvar lembrete</button></div></form>');
 imageDraft={id:n?.id||"",items:attachments,titleItems:titleAttachments,activeArea:"observation",busy:false,message:"",form:$("s8-note-form"),format:cleanFormat(String(n?.description||""),n?.observationFormat)};refreshImageEditor(imageDraft);refreshFormatPreview();
}
function saveNote(data,attachments,titleAttachments,formatDraft){
 const title=String(data.get("title")||"").trim().slice(0,140);
 const description=String(data.get("description")||"");
 const priority=notePriority(data.get("priority"));
 const icon=String(data.get("icon")||"pin"),scope=String(data.get("linkScope")||"");
 const link=parseTarget(scope==="none"?"none":data.get("target"));
 if(scope&&scope!=="legacy"&&scope!=="none"&&!link)throw Error("Escolha a atividade, matéria ou ciclo para vincular.");
 if(scope==="next"&&link?.scope!=="next")throw Error("Escolha uma matéria válida para a próxima sessão.");
 if(!Object.hasOwn(icons,icon))throw Error("Ícone inválido.");
 if(link&&complete(link))throw Error("A atividade já foi concluída ou removida. Escolha outra.");
 if(!title)throw Error("Informe o título do lembrete.");
 if(!Object.hasOwn(labels,priority))throw Error("Prioridade inválida.");
 const existing=note(String(data.get("id")||""));
 const images=attachments===undefined?noteImages(existing):attachments,titleImages=titleAttachments===undefined?noteImages(existing,"title"):titleAttachments;
 if(![images,titleImages].every(items=>Array.isArray(items)&&items.length<=IMAGE_LIMIT&&items.every(validImage))||!imageBudget([...images,...titleImages],existing?.id||""))throw Error("Limite de armazenamento de imagens atingido.");
 const old=existing?{...existing}:null;
 const color=data.get("autoColor")?null:safeColor(data.get("color"))||existing?.color||null;
 const pinned=data.get("pinned")!==null;
 const observationFormat=formatDraft?packFormat(reviseFormat(formatDraft,description)):(existing?.description===description?existing.observationFormat||null:null);
 const imageBorder=formatDraft?data.get("imageBorder")!==null:(data.get("imageBorder")!==null||existing?.imageBorder===true), imageBorderWidth=clamp(Math.round(Number(data.get("imageBorderWidth"))||existing?.imageBorderWidth||1),1,8);
 if(existing&&link?.scope==="next"&&existing.link?.scope==="next"&&link.id===existing.link.id&&link.cycleId===existing.link.cycleId){
  const old=existing.link,bound=S3?.model?.sessions?.find(x=>x.id===old.boundSessionId);
  if(old.bindingVersion===2&&bound&&!bound.archived&&(bound.status==="progress"||bound.id===root.timing?.active?.sessionId)){link.boundSessionId=old.boundSessionId;link.bindingVersion=2;}
 }
 if(existing)Object.assign(existing,{title,description,observationFormat,imageBorder,imageBorderWidth,priority,icon,link,color,pinned,images:images.slice(),titleImages:titleImages.slice(),lastLinkLabel:link?null:existing.lastLinkLabel,updatedAt:new Date().toISOString()});
 else notes.push({id:id(),title,description,observationFormat,imageBorder,imageBorderWidth,priority,icon,link,color,pinned,images:images.slice(),titleImages:titleImages.slice(),createdAt:new Date().toISOString()});
 if(C.save()===false){
  if(existing){for(const k of Object.keys(existing))if(!Object.hasOwn(old,k))delete existing[k];Object.assign(existing,old);}else notes.pop();
  throw Error("Não foi possível salvar. Remova imagens ou libere espaço e tente novamente.");
 }
 if(!existing)window.OrbitaStage4?.secretReminderCreated?.(title);
 bindNextNotes();C.save();imageDraft=null;C.closeModal();redraw();C.notify(existing?"Lembrete atualizado.":"Lembrete adicionado.");
}
function updateTargetSelect(scope,keepSelection=false){
 const target=$("s8-link-target"),wrapper=$("s8-target-wrap");
 if(!target||!wrapper)return;
 wrapper.hidden=scope==="none";
 if(scope==="none")return;
 const datePicker=$("s8-future-date-wrap"),date=$("s8-future-date")?.value;
 if(datePicker)datePicker.hidden=scope!=="future";
 const search=$("s8-target-search");
 if(search&&!keepSelection)search.value="";
 const selected=keepSelection?target.value:"";
 target.innerHTML=targets(selected,scope,date,search?.value||"");
 const label=$("s8-target-label");
 if(label)label.textContent=scope==="next"?"Qual matéria deve receber o lembrete?":scope==="today"?"Atividade visível no dia":scope==="future"?"Atividade da data escolhida":scope==="discipline"?"Matéria":scope==="cycle"?"Ciclo":"Escolher vínculo";
}
function remove(idValue){
 const n=note(idValue);if(!n)return;
 if(!window.confirm("Excluir o lembrete “"+n.title+"”?"))return;
 const index=notes.indexOf(n);notes.splice(index,1);if(C.save()===false){notes.splice(index,0,n);C.notify("Não foi possível excluir o lembrete.");return;}imagePositions.delete(imageKey(n.id,"title"));imagePositions.delete(imageKey(n.id,"observation"));if(imageViewer?.id===n.id)closeImageViewer();
 redraw();C.notify("Lembrete excluído.");
}
function convert(idValue){
 const n=note(idValue);if(!n)return C.notify("Lembrete não encontrado.");
 if(!C.availabilityReady())return C.notify("Configure a disponibilidade antes de planejar uma atividade.");
 const date=C.today()>C.state.firstAccess?C.today():C.state.firstAccess;
 C.openModal("Transformar em atividade",'<form id="s8-convert-form" class="section-stack"><input type="hidden" name="id" value="'+A(n.id)+'">'+
 '<p class="note">Crie um foco do dia ou uma tarefa secundária. O lembrete será removido somente após salvar a atividade.</p>'+
 (allNoteImages(n).length?'<label class="checkline"><input type="checkbox" name="discardImages" required> Entendo que as imagens serão excluídas na conversão.</label>':"")+
 '<div class="field"><label>Transformar em</label><select name="type"><option value="task">Tarefa secundária</option><option value="focus">Foco do dia</option></select></div>'+
 '<div class="field"><label>Atividade</label><input name="title" required maxlength="140" value="'+A(n.title)+'"></div>'+
 '<div class="field"><label>Data</label><input type="date" name="date" required min="'+A(C.state.firstAccess)+'" value="'+A(date)+'"></div>'+
 '<div class="field"><label>Prioridade (para tarefas secundárias)</label><select name="priority">'+Object.entries(labels).map(([k,v])=>'<option value="'+k+'" '+((important(n)?"high":"medium")===k?"selected":"")+'>'+v+'</option>').join("")+'</select></div>'+
 '<div class="field"><label>Objetivo relacionado (opcional)</label><select name="goalId"><option value="">Sem objetivo</option>'+ (root.goals||[]).filter(g=>!g.archived).map(g=>'<option value="'+A(g.id)+'">'+E(g.title)+'</option>').join("")+'</select></div>'+
 '<div class="field"><label>Horário (opcional)</label><input type="time" name="startTime"></div>'+
 '<div class="field"><label>Duração estimada em minutos (opcional)</label><input type="number" name="estimatedMin" min="1" max="1440"></div>'+
 (n.description?'<p class="note">Observação original: '+E(n.description)+'</p>':"")+
 '<div class="modal-footer"><button type="button" class="btn ghost" data-action="closeModal">Cancelar</button><button type="submit" class="btn primary">Criar atividade</button></div></form>');
}
function convertSubmit(data){
 const n=note(String(data.get("id")||""));if(!n)throw Error("Lembrete não encontrado.");
 if(allNoteImages(n).length&&!data.get("discardImages"))throw Error("Confirme a remoção das imagens antes de converter.");
 const type=String(data.get("type")||"");
 if(!["focus","task"].includes(type))throw Error("Selecione um tipo de atividade.");
 const title=String(data.get("title")||"").trim();
 if(!title||title.length>140)throw Error("Informe um título válido.");
 const date=String(data.get("date")||"");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<C.state.firstAccess||C.iso(C.parse(date))!==date)throw Error("Data inválida.");
 if(C.state.evolution?.closed?.[date]||S2.model.closedDays?.includes(date))throw Error("O dia escolhido já foi finalizado.");
 const priority=String(data.get("priority")||"medium");
 if(!Object.hasOwn(labels,priority))throw Error("Prioridade inválida.");
 const values={type,title,date,editDate:date,priority,goalId:String(data.get("goalId")||""),startTime:String(data.get("startTime")||""),estimatedMin:String(data.get("estimatedMin")||""),repeat:"none"};
 const form={get:key=>values[key]??null,has:key=>Object.hasOwn(values,key),getAll:key=>values[key]==null?[]:[values[key]]};
 const previous=S2.model.entries.length;
 S2.submission("s2-entry",form);
 if(S2.model.entries.length!==previous+1)throw Error("Não foi possível criar a atividade; o lembrete foi preservado.");
 const created=S2.model.entries.at(-1);
 if(n.description)created.reminderDescription=n.description;
 // A atividade nasce na conversão; preserve o createdAt atribuído pelo planejamento.
 created.reminderSourceId=n.id;
 notes.splice(notes.indexOf(n),1);
 C.save();redraw();C.notify("Lembrete transformado em "+(type==="focus"?"foco do dia.":"tarefa secundária."));
}
document.addEventListener("click",ev=>{
 const card=ev.target.closest?.("[data-s8-card]");
 if(card&&Date.now()<skipClickUntil){ev.preventDefault();return;}
 if(card&&ev.target.closest?.(".s8-note-link"))return;
 if(card&&!ev.altKey&&(ev.ctrlKey||ev.metaKey||ev.shiftKey)){ev.preventDefault();if(ev.shiftKey)selectRange(card.dataset.s8Card,ev.ctrlKey||ev.metaKey);else toggleSelection(card.dataset.s8Card);return;}
 if(card&&selecting){ev.preventDefault();toggleSelection(card.dataset.s8Card);return;}
 if(card)selectionAnchor=card.dataset.s8Card;
 const b=ev.target.closest?.("[data-s8]");
 if(!b){if(card){if(!ev.target.closest?.(".s8-observation"))noteMenu(card.dataset.s8Card,card);return;}if(!ev.target.closest?.("#s8-context"))closeContext();return;}
 ev.preventDefault();
 const action=b.dataset.s8;
 if(action!=="noteMenu"&&action!=="selectMode")closeContext();
 try{
  if(action==="toggle"){if(Date.now()<skipClickUntil){ev.stopPropagation?.();return;}openPanel();}
  else if(action==="close")closePanel();
  else if(action==="settings")settingsMenu();
  else if(action==="togglePreview")toggleSettingsPreview();
  else if(action==="noteMenu")noteMenu(b.dataset.id,b);
  else if(action==="observation")toggleObservation(b.dataset.id);
 else if(action==="inlineCheck")toggleInlineCheck(b.dataset.id,Number(b.dataset.start));
 else if(action==="formatObservation")applyFormat(b.dataset.command,b);
  else if(action==="quickColor")quickNoteOptions(b.dataset.id,action);
  else if(action==="quickPreset")selectColor(b.dataset.id,b.dataset.color);
  else if(action==="autoNoteColor"){const n=note(b.dataset.id);if(n){n.color=null;C.save();redraw();}}
  else if(action==="toggleImportant"){const n=note(b.dataset.id);if(n){n.priority=important(n)?"low":"high";C.save();redraw();}}
  else if(action==="resetOrder")resetOrder();
  else if(action==="selectAllContext"||action==="clearSelection"||action==="invertSelection"||action==="exitSelection")selectionAction(action);
  else if(action==="resetAppearance")resetAppearance();
  else if(action==="prefChoice"){setAppearance(b.dataset.key,b.dataset.value);C.save();}
  else if(action==="prefColor"||action==="themeColor"){setAppearance("backgroundColor",action==="themeColor"?"":b.dataset.color);const input=$("s8-custom-bg");if(input){input.value=ui.backgroundColor;input.removeAttribute("aria-invalid");}C.save();}
  else if(action==="imageOpen")openImageViewer(b.dataset.id,b.dataset.area);
  else if(action==="imagePrev"||action==="imageNext")moveImage(b.dataset.id,action==="imagePrev"?-1:1,b.dataset.area);
  else if(action==="viewerPrev"||action==="viewerNext"){if(imageViewer){moveImage(imageViewer.id,action==="viewerPrev"?-1:1,imageViewer.area);imageViewer?.root.querySelector('[data-s8="'+action+'"]')?.focus();}}
  else if(action==="imageClose")closeImageViewer();
  else if(action==="imageZoomIn"||action==="imageZoomOut"||action==="imageZoomReset")imageZoom(action==="imageZoomIn"?.5:action==="imageZoomOut"?-.5:0);
  else if(action==="chooseImages"){$("s8-image-input"+editorSuffix(b.dataset.area))?.click();}
  else if(action==="removeImageDraft"){if(imageDraft&&!imageDraft.busy){draftItems(imageDraft,b.dataset.area).splice(Number(b.dataset.index),1);imageDraft.activeArea=imageArea(b.dataset.area);imageDraft.message="";refreshImageEditor(imageDraft);}}
  else if(action==="new")edit();
  else if(action==="lock")toggleLock();
  else if(action==="reset"){if(window.confirm("Restaurar posição, tamanho e zoom do mural?"))resetLayout();}
  else if(action==="pinNote"){if(b.closest?.(".modal-card"))C.closeModal();togglePin(b.dataset.id);}
  else if(action==="pinPanel")pinPanel();
  else if(action==="selectMode"){if(selectionHeld){selectionHeld=false;return;}selecting=!selecting;selectedNotes.clear();selectionAnchor=null;redraw();}
  else if(action==="selectAll")selectAll();
  else if(action==="bulkEdit")bulkEditMenu();
  else if(action==="bulkPreset"){const input=$("s8-bulk-color"),mode=$("s8-bulk-color-mode");if(input)input.value=b.dataset.color;if(mode)mode.value="custom";}
  else if(action==="bulkPin")bulkPin(true);
  else if(action==="bulkUnpin")bulkPin(false);
  else if(action==="zoomOut")zoomBy(-10);
  else if(action==="zoomIn")zoomBy(10);
  else if(action==="presetColor"){const input=$("s8-note-color");if(input){input.value=b.dataset.color;const auto=input.closest("form")?.querySelector('[name="autoColor"]');if(auto)auto.checked=false;}}
  else if(action==="copyNote")void copyNote(b.dataset.id);
  else if(action==="edit")edit(b.dataset.id);
  else if(action==="remove"){C.closeModal();remove(b.dataset.id);}
  else if(action==="convert")convert(b.dataset.id);
  else if(action==="jump")jump(b.dataset.noteIds);
 }catch(err){C.notify(err.message||"Não foi possível executar a ação.");}
});
document.addEventListener("contextmenu",ev=>{
 const select=ev.target.closest?.('[data-s8="selectMode"]');if(select){ev.preventDefault();selectionMenu(select);return;}
 const card=ev.target.closest?.("[data-s8-card]");if(!card||ev.target.closest?.(".s8-note-link"))return;ev.preventDefault();
 if(selecting){toggleSelection(card.dataset.s8Card);return;}
 noteMenu(card.dataset.s8Card,card);
});
document.addEventListener("change",event=>{
 if(event.target?.name==="imageBorder"){const range=event.target.closest("form")?.querySelector('[name="imageBorderWidth"]');if(range)range.disabled=!event.target.checked;}
 const t=event.target;
 if(["s8-image-input","s8-image-input-title"].includes(t?.id)){const files=Array.from(t.files||[]);t.value="";void addDraftImages(files,t.id.endsWith("-title")?"title":"observation");return;}
 if(t?.id==="s8-custom-bg"){const v=t.value.trim();if(v&&!safeColor(v)){t.setAttribute("aria-invalid","true");C.notify("Use uma cor como #334455.");return;}t.removeAttribute("aria-invalid");setAppearance("backgroundColor",v);C.save();return;}
 if(t?.dataset?.s8Pref){setAppearance(t.dataset.s8Pref,t.type==="checkbox"?t.checked:t.value);C.save();return;}
 if(t?.dataset?.s8Select){if(t.checked)selectedNotes.add(t.dataset.s8Select);else selectedNotes.delete(t.dataset.s8Select);syncSelection();return;}
 if(t?.id==="s8-zoom-slider"){setZoom(t.value,true);return;}
 if(t?.id==="s8-opacity-slider"){setOpacity(t.value,true);return;}
 if(t?.id==="s8-keep-open"){ui.keepOpen=!!t.checked;C.save();return;}
 if(t?.id==="s8-bulk-color"){const mode=$("s8-bulk-color-mode");if(mode)mode.value="custom";return;}
 if(t?.dataset?.s8Color){selectColor(t.dataset.s8Color,t.value);return;}
 if(t?.id==="s8-filter"){ui.filter=normalizeFilter(t.value);selectedNotes.clear();selectionAnchor=null;C.save();redraw();return;}
 if(t?.id==="s8-note-color"){const auto=t.closest("form")?.querySelector('[name="autoColor"]');if(auto)auto.checked=false;}
 if(event.target?.id==="s8-link-scope")updateTargetSelect(event.target.value);
 if(event.target?.id==="s8-future-date")updateTargetSelect($("s8-link-scope")?.value||"future");
});
document.addEventListener("paste",event=>{if(!imageDraft?.form?.isConnected||!["s8-description","s8-title"].includes(event.target?.id)||!imageDraft.form.contains(event.target))return;const clip=event.clipboardData;if(clip?.getData("text/plain"))return;const items=Array.from(clip?.items||[]).filter(x=>x.kind==="file"&&x.type.startsWith("image/")).map(x=>x.getAsFile()).filter(Boolean);const files=items.length?items:Array.from(clip?.files||[]).filter(x=>x.type.startsWith("image/"));if(files.length){event.preventDefault();void addDraftImages(files,event.target.id==="s8-title"?"title":"observation");}});
// O Enter do título (inclusive no teclado móvel) não deve submeter o formulário.
document.addEventListener("keydown",event=>{if(event.target?.id==="s8-title"&&event.key==="Enter"&&!event.isComposing&&imageDraft?.form?.contains(event.target)){event.preventDefault();}});
document.addEventListener("input",event=>{
 if(event.target?.id==="s8-description"){if(imageDraft)imageDraft.formatActivation=null;refreshFormatPreview();captureFormatSelection(event.target);}
 if(event.target?.name==="imageBorderWidth"){const out=event.target.parentElement?.querySelector("output");if(out)out.textContent=event.target.value+" px";}
 if(event.target?.dataset?.s8Pref&&["range","color"].includes(event.target.type)){setAppearance(event.target.dataset.s8Pref,event.target.value);return;}
 if(event.target?.id==="s8-zoom-slider"){setZoom(event.target.value);return;}
 if(event.target?.id==="s8-opacity-slider"){setOpacity(event.target.value);return;}
 if(event.target?.id==="s8-target-search")updateTargetSelect($("s8-link-scope")?.value||"today",true);
});
document.addEventListener("pointerdown",ev=>{
 const select=ev.target.closest?.('[data-s8="selectMode"]');
 if(select?.dataset?.s8==="selectMode"&&ev.pointerType==="touch"){selectionHeld=false;selectionHold=setTimeout(()=>{selectionHeld=true;selectionMenu(select);},500);}
 const card=ev.target.closest?.("[data-s8-card]");
 if(!(document.body?.dataset?.orbMobile==="true"&&ev.pointerType==="touch")&&card?.dataset?.s8Card&&!selecting&&ev.button===0&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&!ev.altKey&&!note(card.dataset.s8Card)?.pinned&&!ev.target.closest?.(".s8-mini,.s8-fold,.s8-gallery,.s8-note-link,.s8-inline-check,.s8-observation")){
  cardDrag={id:card.dataset.s8Card,pointer:ev.pointerId,x:ev.clientX,y:ev.clientY,card,moved:false,target:null,after:false};return;
 }
 pointerStart(ev);
});
document.addEventListener("pointermove",ev=>{
 if(!cardDrag||cardDrag.pointer!==ev.pointerId){pointerMove(ev);return;}
 const d=cardDrag;if(!d.moved&&Math.hypot(ev.clientX-d.x,ev.clientY-d.y)<7)return;
 d.moved=true;ev.preventDefault();d.card.classList.add("s8-dragging");
 const target=document.elementFromPoint?.(ev.clientX,ev.clientY)?.closest?.("[data-s8-card]");
 d.target?.classList.remove("s8-drop-before","s8-drop-after");d.target=null;
 if(target&&target!==d.card&&!note(target.dataset.s8Card)?.pinned&&important(note(target.dataset.s8Card))===important(note(d.id))){const r=target.getBoundingClientRect();d.target=target;d.after=ev.clientY>r.top+r.height/2;target.classList.add(d.after?"s8-drop-after":"s8-drop-before");}
},{passive:false});
function endCardDrag(ev){
 if(!cardDrag||cardDrag.pointer!==ev.pointerId)return;
 const d=cardDrag;cardDrag=null;d.card.classList.remove("s8-dragging");d.target?.classList.remove("s8-drop-before","s8-drop-after");
 if(d.moved){skipClickUntil=Date.now()+350;if(ev.type!=="pointercancel"&&d.target)moveNote(d.id,d.target.dataset.s8Card,d.after);}
}
document.addEventListener("pointerup",ev=>{if(selectionHold!==null){clearTimeout(selectionHold);selectionHold=null;}endCardDrag(ev);pointerEnd(ev);});
document.addEventListener("pointercancel",ev=>{if(selectionHold!==null){clearTimeout(selectionHold);selectionHold=null;}endCardDrag(ev);pointerEnd(ev);});
document.addEventListener("pointerdown",prepareFormatActivation,true);
document.addEventListener("pointercancel",()=>{if(imageDraft)imageDraft.formatActivation=null;},true);
document.addEventListener("mousedown",ev=>{if(ev.target.closest?.('[data-s8="formatObservation"]')){if(!imageDraft?.formatActivation)prepareFormatActivation(ev);ev.preventDefault();}});
for(const type of ["select","keyup","pointerup","focusout"])document.addEventListener(type,event=>{
 if(event.target?.id==="s8-description"&&!imageDraft?.formatActivation)captureFormatSelection(event.target);
},true);
document.addEventListener("focusin",event=>{
 if(!imageDraft?.form?.isConnected)return;
 if(event.target?.id==="s8-description")return;
 if(!event.target.closest?.(".s8-format-tools")){imageDraft.formatSelection=null;imageDraft.formatActivation=null;}
},true);


window.addEventListener?.("resize",()=>{closeContext();if($("s8-floating-root")){place();layoutNotes();}});
document.addEventListener("submit",ev=>{
 const formId=ev.target?.getAttribute?.("id")||ev.target?.id;
 if(!["s8-note-form","s8-convert-form","s8-layout-form","s8-bulk-form"].includes(formId))return;
 ev.preventDefault();
 try{
  const data=new FormData(ev.target);
  if(formId==="s8-note-form"){const draft=imageDraft?.form===ev.target?imageDraft:null;if(draft?.busy)throw Error("Aguarde o preparo das imagens.");saveNote(data,draft?.items,draft?.titleItems,draft?.format?reviseFormat(draft.format,String(data.get("description")||"")):undefined);}
  else if(formId==="s8-layout-form")applyLayout(data);
  else if(formId==="s8-bulk-form")bulkEdit(data);
  else convertSubmit(data);
 }catch(err){C.notify(err.message||"Verifique os dados informados.");}
});
document.addEventListener("scroll",ev=>{if(contextAnchor&&ev.target.closest?.(".s8-note-list"))closeContext();},true);
document.addEventListener("keydown",ev=>{
 if(imageViewer){
  if(["Escape","ArrowLeft","ArrowRight","+","-","=","0","Tab"].includes(ev.key)){ev.preventDefault();ev.stopImmediatePropagation?.();
   if(ev.key==="Escape")closeImageViewer();
   else if(ev.key==="ArrowLeft"||ev.key==="ArrowRight"){moveImage(imageViewer.id,ev.key==="ArrowLeft"?-1:1,imageViewer.area);imageViewer?.root.querySelector('[data-s8="imageClose"]')?.focus();}
   else if(ev.key==="Tab"){const bs=Array.from(imageViewer.root.querySelectorAll("button"));const i=bs.indexOf(document.activeElement);bs[(i+(ev.shiftKey?-1:1)+bs.length)%bs.length]?.focus();}
   else imageZoom(ev.key==="0"?0:ev.key==="-"?-.5:.5);
  }else if(!imageViewer.root.contains(ev.target)){ev.preventDefault();ev.stopImmediatePropagation?.();}
 }
},true);
document.addEventListener("keydown",ev=>{
 if(ev.defaultPrevented||ev.isComposing||imageViewer||!opened||$("modal-host")?.innerHTML)return;
 const target=ev.target,card=target.closest?.("[data-s8-card]"),inside=target.closest?.("#s8-panel, #s8-context");
 if(ev.key==="Escape")return; // central close hierarchy
 if(!inside||target.closest?.('input, textarea, select, [contenteditable], [role="textbox"]'))return;
 const key=String(ev.key).toLowerCase(),ctrl=ev.ctrlKey||ev.metaKey,focusId=card?.dataset.s8Card;
 const handled=()=>{ev.preventDefault();ev.stopImmediatePropagation?.();};
 if(!ev.altKey&&ctrl&&key==="a"){handled();selectionAction(ev.shiftKey?"invertSelection":"selectAll",focusId||visibleNotes()[0]?.id);return;}

 if(target.closest?.('[data-s8="selectMode"]')&&["ArrowDown","ContextMenu"].includes(ev.key)){handled();selectionMenu(target.closest('[data-s8="selectMode"]'));return;}
 if(!ctrl&&!ev.altKey&&ev.key==="Delete"&&selecting){handled();deleteSelected();return;}
 if(card&&target===card&&!ctrl&&!ev.altKey&&key===" "){handled();if(ev.shiftKey)selectRange(focusId);else toggleSelection(focusId);return;}
 if(card&&target===card&&ev.key==="Enter"&&!ctrl&&!ev.altKey&&!ev.shiftKey){handled();if(selecting)toggleSelection(focusId);else noteMenu(focusId,card);return;}
 if(card&&target===card&&ev.key==="Tab"&&!ctrl&&!ev.altKey&&selecting){
  const ids=visibleNotes().map(n=>n.id),i=ids.indexOf(focusId),next=ids[i+(ev.shiftKey?-1:1)];
  if(next){handled();focusNote(next);return;}
 }
},true);
if(opened){controlsSide=headerSide();controlsVertical=headerVertical();}
window.OrbitaStage8={togglePanel,dismissContext,dismissPanel,draftBusy:()=>!!(imageDraft?.form?.isConnected&&imageDraft.busy),draftChanged:()=>{if(!imageDraft?.form?.isConnected)return false;const n=note(imageDraft.id);return JSON.stringify(packFormat(imageDraft.format||cleanFormat("",null)))!==JSON.stringify(n?.observationFormat||null)||JSON.stringify(imageDraft.items)!==JSON.stringify(noteImages(n,"observation"))||JSON.stringify(imageDraft.titleItems)!==JSON.stringify(noteImages(n,"title"));},decorate(route,base){if(route==="inicio"){prune();return base+markup();}return base},indicatorFor:indicators,afterRender(route){
 if(contextAnchor&&!contextAnchor.isConnected)closeContext();
 const incoming=document.querySelector?.('#view #s8-floating-root');
 const detached=document.querySelectorAll?.('body > #s8-floating-root, .top-actions > #s8-floating-root')||[];
 if(route!=="inicio"){closeImageViewer();closeContext();layoutObserver?.disconnect();for(const node of detached)node.remove?.();return;}
 if(incoming&&document.body?.appendChild){
  const scrolls=new Map();
  for(const node of detached)if(node!==incoming)for(const el of node.querySelectorAll(".s8-note .s8-observation"))if(el.scrollTop)scrolls.set(el.closest("[data-s8-card]").dataset.s8Card,el.scrollTop);
  for(const node of detached)if(node!==incoming)node.remove?.();
  const host=mobileMural()&&!opened?document.querySelector?.(".top-actions")||document.body:document.body;
  host.appendChild(incoming);
  for(const el of incoming.querySelectorAll(".s8-note .s8-observation"))el.scrollTop=scrolls.get(el.closest("[data-s8-card]").dataset.s8Card)||0;
 }
 if(contextAnchor&&!contextAnchor.isConnected)closeContext();
 place();observeLayout();
},inspect:{get notes(){return notes},get layout(){return ui},saveNote,noteImages,allNoteImages,linkify,cleanFormat,packFormat,reviseFormat,applySelectionFormat,selectedLineStarts,observationMarkup,toggleInlineCheck,contrastColor,borderWidth,selectRange,deleteSelected,get selectedIds(){return [...selectedNotes]},imageBudget,validImage,imageData,layoutColumns,compactPlacement,galleryMarkup,imageIndex,moveImage,remove,convertSubmit,age,sorted,togglePin,zoomBy,setZoom,setOpacity,selectAll,bulkEdit,moveNote,resetOrder,selectionAction,toggleSelection,toggleObservation,setAppearance,settingsMenu,toggleSettingsPreview,appearanceVars,selectColor,panelRect,position,headerSide,headerVertical,openPanel,closePanel,applyLayout,toggleLock,resetLayout,indicators,prune,jump,parseTarget,nextCandidate,bindNextNotes,targetRows,updateTargetSelect,linkLabel,selectedDateForLink,edit}};
C.render();
})();
