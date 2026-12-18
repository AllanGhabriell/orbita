/* Shared, reversible academic text presentation. Stored values always remain source text. */
(function(){
"use strict";
const escape=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const functions=new Set(["sqrt","cbrt","root","frac","abs","vector","sum","prod","int","lim","matrix","det","cases","log","ln","sin","cos","tan","ce"]);
const greek={alpha:"alpha",beta:"beta",gamma:"gamma",delta:"delta",theta:"theta",lambda:"lambda",mu:"mu",pi:"pi",rho:"rho",sigma:"sigma",phi:"phi",psi:"psi",omega:"omega",Delta:"Delta",Omega:"Omega",infty:"infty",infinity:"infty"};
const unicode={"≠":"\\ne ","≤":"\\le ","≥":"\\ge ","±":"\\pm ","×":"\\times ","÷":"\\div ","−":"-","→":"\\to ","⇒":"\\Rightarrow ","⇔":"\\Leftrightarrow ","∞":"\\infty ","∈":"\\in ","∉":"\\notin ","∪":"\\cup ","∩":"\\cap ","∅":"\\emptyset ","ℝ":"\\mathbb{R}","ℕ":"\\mathbb{N}","ℤ":"\\mathbb{Z}","ℚ":"\\mathbb{Q}","ℂ":"\\mathbb{C}","π":"\\pi ","Δ":"\\Delta ","Ω":"\\Omega ","α":"\\alpha ","β":"\\beta ","θ":"\\theta ","λ":"\\lambda ","μ":"\\mu ","ω":"\\omega "};
const supers={"⁰":"0","¹":"1","²":"2","³":"3","⁴":"4","⁵":"5","⁶":"6","⁷":"7","⁸":"8","⁹":"9","⁻":"-","⁺":"+"};
const subs={"₀":"0","₁":"1","₂":"2","₃":"3","₄":"4","₅":"5","₆":"6","₇":"7","₈":"8","₉":"9","₋":"-","₊":"+"};
function balanced(s,i){
 const pair={"(":")","[":"]","{":"}"},stack=[];
 if(!pair[s[i]])return -1;
 for(let j=i;j<s.length&&j-i<=8192;j++){
  if(s[j]==="\\"){j++;continue;}
  if(pair[s[j]]){stack.push(pair[s[j]]);if(stack.length>64)return -1;}
  else if(")]}".includes(s[j])){if(stack.pop()!==s[j])return -1;if(!stack.length)return j+1;}
 }
 return -1;
}
function splitArgs(s){
 const out=[];let start=0;
 for(let i=0;i<s.length;i++){
  if("([{".includes(s[i])){const end=balanced(s,i);if(end<0)throw Error("incomplete");i=end-1;}
  else if(s[i]===","){out.push(s.slice(start,i).trim());start=i+1;}
 }
 out.push(s.slice(start).trim());if(out.some(x=>!x))throw Error("empty");return out;
}
function expression(source,depth=0){
 if(depth>32||source.length>8192)throw Error("expression");
 let out="";const s=source.trim();
 if(!s)throw Error("empty");
 for(let i=0;i<s.length;){
  const c=s[i],tail=s.slice(i),word=/^[A-Za-z]+/.exec(tail)?.[0];
  if(c==="\\"){const cmd=/^\\(?:[A-Za-z]+|.)/.exec(tail)?.[0];if(!cmd)throw Error("command");out+=cmd;i+=cmd.length;continue;}
  if(word&&functions.has(word)&&s[i+word.length]==="("){
   const end=balanced(s,i+word.length);if(end<0)throw Error("incomplete");
   const raw=s.slice(i+word.length+1,end-1);out+=call(word,raw,depth+1);i=end;continue;
  }
  if(word&&Object.hasOwn(greek,word)){out+="\\"+greek[word]+" ";i+=word.length;continue;}
  if(c==="^"||c==="_"){
   if(s[i+1]==="("||s[i+1]==="{"){const end=balanced(s,i+1);if(end<0)throw Error("incomplete");out+=c+"{"+expression(s.slice(i+2,end-1),depth+1)+"}";i=end;continue;}
   const arg=/^(?:[+-]?\d+|[A-Za-z]|[α-ωΑ-Ω])/.exec(s.slice(i+1))?.[0];if(!arg)throw Error("index");out+=c+"{"+expression(arg,depth+1)+"}";i+=arg.length+1;continue;
  }
  if(Object.hasOwn(supers,c)||Object.hasOwn(subs,c)){const map=Object.hasOwn(supers,c)?supers:subs;let j=i,v="";while(Object.hasOwn(map,s[j]))v+=map[s[j++]];out+=(map===supers?"^":"_")+"{"+v+"}";i=j;continue;}
  const op=[["<=>","\\Leftrightarrow "],["!=","\\ne "],["<=","\\le "],[">=","\\ge "],["+-","\\pm "],["->","\\to "],["=>","\\Rightarrow "]].find(([k])=>tail.startsWith(k));
  if(op){out+=op[1];i+=op[0].length;continue;}
  out+=unicode[c]||c;i++;
 }
 return out;
}
function call(name,raw,depth){
 if(name==="ce")return "\\ce{"+raw+"}";
 const a=splitArgs(raw),e=x=>expression(x,depth),g=x=>"{"+e(x)+"}",count=n=>{if(a.length!==n)throw Error("arity");};
 switch(name){
 case "sqrt":count(1);return "\\sqrt"+g(a[0]);
 case "cbrt":count(1);return "\\sqrt[3]"+g(a[0]);
 case "root":count(2);return "\\sqrt["+e(a[0])+"]"+g(a[1]);
 case "frac":count(2);return "\\frac"+g(a[0])+g(a[1]);
 case "abs":count(1);return "\\left|"+e(a[0])+"\\right|";
 case "vector":count(1);return "\\overrightarrow"+g(a[0]);
 case "sum":case "prod":count(3);return "\\"+name+"_"+g(a[0])+"^"+g(a[1])+" "+e(a[2]);
 case "int":count(3);return "\\int_"+g(a[0])+"^"+g(a[1])+" "+e(a[2])+"\\,dx";
 case "lim":count(2);return "\\lim_"+g(a[0])+" "+e(a[1]);
 case "matrix":case "det":case "cases":{
  const rows=a.map(r=>{if(r[0]!=="["||balanced(r,0)!==r.length)throw Error("row");return splitArgs(r.slice(1,-1));});
  if(rows.some(r=>r.length!==rows[0].length))throw Error("matrix");
  const env=({matrix:"pmatrix",det:"vmatrix",cases:"cases"})[name];return "\\begin{"+env+"}"+rows.map(r=>r.map(e).join("&")).join("\\\\")+"\\end{"+env+"}";
 }
 default:count(1);return "\\"+name+"\\left("+e(a[0])+"\\right)";
 }
}
function safeURL(raw){
 try{
  const email=raw.replace(/^mailto:/i,"");if(/^[\w.+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}$/u.test(email))return "mailto:"+email;
  if(!/^(?:https?:\/\/|www\.|[\p{L}\p{N}-]+\.)/iu.test(raw))return null;
  const url=new URL(/^[a-z][a-z\d+.-]*:/i.test(raw)?raw:"https://"+raw);
  if(!["https:","http:"].includes(url.protocol)||!url.hostname||url.username||url.password)return null;
  return url.href;
 }catch{return null;}
}
const urlStart=/^(?:https?:\/\/|www\.)[^\s<>"'`]+|^[\w.+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}|^(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+(?:com|org|net|edu|gov|br|io|dev|app|info|me|pt|uk|es|de|fr|online|site)(?=$|[\s/:?#.,;)\]])(?:[/:?#][^\s<>"'`]*)?/iu;
function trimURL(s){
 while(/[.,;:!?]$/.test(s)||[["(",")"],["[","]"],["{","}"]].some(([l,r])=>s.endsWith(r)&&s.split(r).length>s.split(l).length))s=s.slice(0,-1);
 return s;
}
const candidate=/https?:\/\/|www\.|(?<![\w.+-])[\w.+-]+@|(?<![\p{L}\p{N}.-])[\p{L}\p{N}.-]+\.(?:com|org|net|edu|gov|br|io|dev|app|info|me|pt|uk|es|de|fr|online|site)\b|\\[([]|\$|\b(?:sqrt|cbrt|root|frac|abs|vector|sum|prod|int|lim|matrix|det|cases|log|ln|sin|cos|tan|ce)\(|\\(?:sqrt|frac|text|mathbb|ce|begin|pi|alpha|beta|gamma|delta|Delta|theta|lambda|mu|rho|sigma|phi|psi|omega|Omega|infty|neq|ne|leq|geq|pm|times|div|forall|exists|in|notin|cup|cap|emptyset)\b|[\p{L}\d](?=\^|_)|\b(?:log)_(?=\d)|!=|>=|<=|\+-|<=>|=>|->|\*\*|~~|==|__|\*|\[|\x60/giu;
function mathAt(s,i){
 const tail=s.slice(i);
 for(const [open,close,display] of [["$$","$$",true],["\\[","\\]",true],["\\(","\\)",false],["$","$",false]]){
  if(!tail.startsWith(open))continue;
  if(open==="$"&&/^\$\s*\d+(?:[,.]\d{1,2})?(?:\s|$)/.test(tail))continue;
  if(open==="$"&&i>0&&/[\p{L}\d]/u.test(s[i-1]))continue;
  const end=tail.indexOf(close,open.length);if(end<0||end>8192||!tail.slice(open.length,end).trim())continue;
  return {source:tail.slice(0,end+close.length),latex:tail.slice(open.length,end),display};
 }
 const fn=/^([A-Za-z]+)\(/.exec(tail);
 if(fn&&functions.has(fn[1])&&(i===0||!/[\p{L}\d_]/u.test(s[i-1]))){
  const end=balanced(tail,fn[1].length);if(end>0){const source=tail.slice(0,end);return {source,latex:expression(source)};}
 }
 const symbol=/^\\(?:pi|alpha|beta|gamma|delta|Delta|theta|lambda|mu|rho|sigma|phi|psi|omega|Omega|infty|neq|ne|leq|geq|pm|times|div|forall|exists|in|notin|cup|cap|emptyset)\b/.exec(tail);
 if(symbol)return {source:symbol[0],latex:symbol[0]};
 const command=/^\\(?:sqrt|frac|mathbb|ce|text)\b/.exec(tail);
 if(command){let end=command[0].length;if(tail[end]==="[")end=balanced(tail,end);if(end>0&&tail[end]==="{"){end=balanced(tail,end);if(command[0]==="\\frac"&&end>0&&tail[end]==="{")end=balanced(tail,end);if(end>0)return {source:tail.slice(0,end),latex:tail.slice(0,end)};}}
 const power=/^(?:log|[\p{L}\d])(?:\^|_)/u.exec(tail);
 if(power&&(i===0||!/[\p{L}\d_]/u.test(s[i-1]))){
  let end=power[0].length;
  if("({".includes(tail[end]||" ") ){end=balanced(tail,end);}
  else{const arg=/^(?:[+-]?\d+|[A-Za-z]|[α-ωΑ-Ω])/.exec(tail.slice(end))?.[0];end=arg?end+arg.length:-1;}
  if(end>0&& !/[\p{L}\d_]/u.test(tail[end]||" ")){
   if(power[0]==="log_"&&tail[end]==="("){const b=balanced(tail,end);if(b>0)end=b;}
   const source=tail.slice(0,end);return {source,latex:expression(source).replace(/^log_/,"\\log_")};
  }
 }
 return null;
}
const opMap={"!=":"≠",">=":"≥","<=":"≤","+-":"±","<=>":"⇔","=>":"⇒","->":"→"};
function tokens(value,{markdown=false,links=true}={}){
 const s=String(value??""),out=[];let end=0;
 candidate.lastIndex=0;
 // This scanner is local to each call, including recursive Markdown.
 const re=new RegExp(candidate.source,candidate.flags);
 for(let m;(m=re.exec(s));){
  const i=m.index,tail=s.slice(i);let token=null;
  if(i<end)continue;
  if(links&&(i===0||!/[\p{L}\d_@]/u.test(s[i-1]))){
   const u=urlStart.exec(tail);if(u){const source=trimURL(u[0]),href=safeURL(source);if(href)token={kind:"link",source,label:source,href};}
   if(tail.startsWith("[")){const close=tail.indexOf("](");if(close>1&&close<2048){const j=balanced(tail,close+1);if(j>0){const href=safeURL(tail.slice(close+2,j-1));if(href)token={kind:"link",source:tail.slice(0,j),label:tail.slice(1,close),href};}}}
  }
  if(!token&&tail.startsWith("`")){const j=tail.indexOf("`",1);if(j>0&&j<8192)token={kind:markdown?"code":"literal",source:tail.slice(0,j+1),label:tail.slice(1,j)};}
  if(!token){try{const math=mathAt(s,i);if(math)token={kind:"math",...math};}catch{}}
  if(!token){const op=Object.keys(opMap).find(k=>tail.startsWith(k));if(op)token={kind:"symbol",source:op,label:opMap[op]};}
  if(!token&&markdown){for(const [mark,kind] of [["**","strong"],["~~","s"],["==","mark"],["__","u"],["*","em"]]){
   if(!tail.startsWith(mark))continue;const j=tail.indexOf(mark,mark.length);
   if(j>mark.length&&j<8192&&!tail.slice(mark.length,j).includes("\n")&&tail.slice(mark.length,j).trim()){token={kind,source:tail.slice(0,j+mark.length),label:tail.slice(mark.length,j)};break;}
  }}
  if(!token)continue;
  if(i>end)out.push({kind:"text",source:s.slice(end,i)});
  out.push(token);end=i+token.source.length;re.lastIndex=end;
 }
 if(end<s.length)out.push({kind:"text",source:s.slice(end)});
 return out;
}
function tokenHTML(t,format=null,offset=0){
 const src=' data-orb-source="'+escape(t.source)+'"';
 if(t.kind==="text"||t.kind==="literal")return format?format(t.source,offset):escape(t.source);
 if(t.kind==="link")return '<a class="s8-note-link orb-text-link"'+src+' href="'+escape(t.href)+'"'+(t.href.startsWith("mailto:")?"":' target="_blank" rel="noopener noreferrer"')+'>'+(format&&t.label===t.source?format(t.label,offset):escape(t.label))+'</a>';
 if(t.kind==="math"){
  try{
   if(!window.katex)return escape(t.source);
   const html=window.katex.renderToString(t.latex,{output:"mathml",displayMode:!!t.display,throwOnError:true,trust:false,strict:"ignore",maxExpand:100,maxSize:20});
   return '<span class="orb-math'+(t.display?" orb-math-block":"")+'"'+src+'>'+html+'</span>';
  }catch{return escape(t.source);}
 }
 if(t.kind==="symbol")return '<span'+src+'>'+escape(t.label)+'</span>';
 const tag=t.kind;return '<'+tag+src+'>'+(tag==="code"?escape(t.label):html(t.label,{markdown:false}))+'</'+tag+'>';
}
function html(value,options,format){let offset=0;return tokens(value,options).map(t=>{const result=tokenHTML(t,format,offset);offset+=t.source.length;return result;}).join("");}
function hasNotation(value,options){return tokens(value,options).some(t=>t.kind!=="text"&&t.kind!=="literal"&&(t.kind!=="math"||tokenHTML(t)!==escape(t.source)));}
function searchText(value){
 const s=String(value??"");
 const parts=tokens(s).map(t=>t.kind==="math"?t.latex:t.label||t.source).join("");
 return (parts.replace(/√\s*\(([^()]*)\)/g,"\\sqrt{$1}").replace(/√\s*([\p{L}\d])/gu,"\\sqrt{$1}").replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g,m=>"^{"+Array.from(m,c=>supers[c]).join("")+"}").replace(/[₀₁₂₃₄₅₆₇₈₉₊₋]+/g,m=>"_{"+Array.from(m,c=>subs[c]).join("")+"}").replace(/[≠≤≥±×÷−→⇒⇔∞∈∉∪∩∅ℝℕℤℚℂπΔΩαβθλμω]/g,c=>unicode[c]||c)).normalize("NFC").replace(/\s+/g,"").toLocaleLowerCase("pt-BR");
}
function blockNotation(value){return /^(?:#{1,3} |[-*] +\[[ xX]\] |[-*] |\d+\. |[>] |```|\|.*\|\s*$)/m.test(String(value));}
function longHTML(value){
 const lines=String(value??"").split("\n"),out=[];
 const inline=x=>html(x,{markdown:true});
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(line.startsWith("```")){
   let j=i+1;while(j<lines.length&&!lines[j].startsWith("```"))j++;
   if(j<lines.length){const source=lines.slice(i,j+1).join("\n");out.push('<pre data-orb-source="'+escape(source)+'"><code>'+escape(lines.slice(i+1,j).join("\n"))+'</code></pre>');i=j;continue;}
  }
  const heading=/^(#{1,3}) (.+)$/.exec(line);
  if(heading){out.push('<div class="orb-text-heading" data-orb-source="'+escape(line)+'">'+inline(heading[2])+'</div>');continue;}
  const check=/^(\s*)[-*] +\[([ xX])\] (.*)$/.exec(line);
  if(check){out.push('<div class="orb-md-line" data-orb-source="'+escape(line)+'"><span aria-hidden="true">'+(check[2]===" "?"☐":"☑")+'</span> '+inline(check[3])+'</div>');continue;}
  const list=/^(\s*)([-*]|\d+\.) (.*)$/.exec(line);
  if(list){out.push('<div class="orb-md-line" data-orb-source="'+escape(line)+'">'+escape(list[1])+(list[2].endsWith(".")?escape(list[2]):"•")+' '+inline(list[3])+'</div>');continue;}
  if(line.startsWith("> ")){out.push('<blockquote data-orb-source="'+escape(line)+'">'+inline(line.slice(2))+'</blockquote>');continue;}
  if(/^\s*\|.*\|\s*$/.test(line)&&/^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(lines[i+1]||"")){
   const cells=l=>l.trim().slice(1,-1).split("|").map(v=>v.trim());const header=cells(line);let j=i+2,rows=[];
   while(j<lines.length&&/^\s*\|.*\|\s*$/.test(lines[j])){const row=cells(lines[j]);if(row.length!==header.length)break;rows.push(row);j++;}
   const source=lines.slice(i,j).join("\n");out.push('<div class="orb-md-table" data-orb-source="'+escape(source)+'"><table><thead><tr>'+header.map(x=>'<th>'+inline(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+inline(x)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>');i=j-1;continue;
  }
  out.push('<div class="orb-md-line">'+(inline(line)||"&#160;")+'</div>');
 }
 return out.join("");
}
const blocked='a,math,svg,script,style,textarea,input,select,option,code,pre,[contenteditable]:not([contenteditable="false"]),[data-orb-source],.orb-text-preview';
const longSelector='.s8-observation,.s8-rich-text,.diary-formatted,.book-fragment,.orb-text-preview';
function enhance(root,options={}){
 if(!root||!document.createTreeWalker)return;
 const walker=document.createTreeWalker(root,4),nodes=[];
 if(root.nodeType===3)nodes.push(root);else while(walker.nextNode())nodes.push(walker.currentNode);
 for(const n of nodes){
  const p=n.parentElement;if(!p||p.closest(blocked))continue;
  const interactive=!!p.closest('button,[role="button"],label,summary');
  const opts={markdown:options.markdown??!!p.closest(longSelector),links:!interactive};
  const source=n.nodeValue||"",rendered=html(source,opts);if(rendered===escape(source))continue;
  const tpl=document.createElement("template");tpl.innerHTML=rendered;n.replaceWith(tpl.content);
 }
}
const roots='#view,#modal-host,#s8-floating-root,#s8-context';
const previews=new WeakMap();
function editable(el){
 return el?.matches?.('textarea, input:not([type]), input[type="text"], [contenteditable="true"]')&&el.closest(roots)&&!el.matches('[data-search],[data-org-filter],[data-profile-filter],#agenda-query,#agenda-diary-query,#s8-target-search,[name="email"],[name="password"],[name="url"],[name="search"]');
}
function updatePreview(el){
 if(!editable(el)||!el.isConnected||el.id==="s8-description")return;
 const value=el.isContentEditable?el.innerText:el.value;
 const opts={markdown:el.tagName==="TEXTAREA"||el.isContentEditable};
 let preview=previews.get(el);
 if(!hasNotation(value,opts)&&!(opts.markdown&&blockNotation(value))){if(preview)preview.hidden=true;return;}
 if(!preview){
  preview=document.createElement("div");preview.className="orb-text-preview";preview.setAttribute("aria-label","Prévia do texto");
  const field=el.closest(".field");(field||el).insertAdjacentElement("afterend",preview);previews.set(el,preview);
 }
 preview.innerHTML=opts.markdown&&blockNotation(value)?longHTML(value):html(value,opts);preview.hidden=false;
}
function install(){
 if(!window.MutationObserver||!document.body)return;
 const observer=new MutationObserver(records=>{
  const pending=new Set();
  for(const r of records){
   if(r.type==="characterData"){if(r.target.parentElement?.closest(roots))pending.add(r.target);continue;}
   for(const n of r.addedNodes){
    const p=n.nodeType===1?n:n.parentElement;
    if(p?.closest(roots))pending.add(n);
    else if(n.nodeType===1)for(const x of n.querySelectorAll(roots))pending.add(x);
   }
  }
  for(const n of pending)if(n.isConnected)enhance(n);
 });
 observer.observe(document.body,{subtree:true,childList:true,characterData:true});
 document.querySelectorAll(roots).forEach(x=>enhance(x));
 document.addEventListener("focusin",e=>updatePreview(e.target));
 document.addEventListener("input",e=>{if(!e.isComposing)updatePreview(e.target);});
 document.addEventListener("compositionend",e=>updatePreview(e.target));
 // Copy source notation, not duplicated MathML text or generated markup.
 document.addEventListener("copy",e=>{
  if(editable(document.activeElement)||!e.clipboardData)return;
  const selection=window.getSelection?.();if(!selection||selection.isCollapsed||!selection.rangeCount)return;
  const range=selection.getRangeAt(0),fragment=range.cloneContents();
  const generated=fragment.querySelectorAll("[data-orb-source]");if(!generated.length)return;
  for(const node of generated)if(!node.parentElement?.closest("[data-orb-source]"))node.replaceWith(document.createTextNode(node.dataset.orbSource+(node.matches("div,blockquote,pre")?"\n":"")));
  const tmp=document.createElement("div");tmp.append(fragment);
  e.clipboardData.setData("text/plain",tmp.textContent);e.preventDefault();
 });
}
window.OrbitaText={release:"20261218-v6-30-cronometro-bastidores",tokens,html,longHTML,blockNotation,hasNotation,enhance,searchText,safeURL,install};
})();
