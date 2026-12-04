// Single release operation: discover every guard from boot.js instead of a manual module list.
export function releaseFiles(read){
 const boot=read("boot.js"),guards=[...boot.matchAll(/if\(file==="([^"]+)"&&window\.([A-Za-z0-9_]+)\?\.release!==RELEASE\)/g)];
 if(!guards.length)throw Error("Nenhum módulo protegido encontrado.");
 return {guards,paths:["boot.js","index.html","sw.js",...new Set(guards.map(g=>g[1]))]};
}
export function verifyRelease(read){
 const {guards}=releaseFiles(read),boot=read("boot.js"),html=read("index.html"),sw=read("sw.js");
 const version=boot.match(/ORBITA_VERSION="([^"]+)"/)?.[1],release=boot.match(/const RELEASE="([^"]+)"/)?.[1];
 if(!version||!release||!release.includes("v"+version.replace(".","-")+"-"))throw Error("Versão do inicializador inválida.");
 const core=JSON.parse(sw.match(/const CORE=(\[[^\n]+\]);/)[1]);
 const require=(ok,message)=>{if(!ok)throw Error(message);};
 require(sw.includes('const RELEASE="'+release+'"')&&sw.includes('orbita-app-'+release),"Service worker incompatível.");
 for(const [,file,name] of guards){
  const code=read(file),decl=code.split("window."+name+"=").at(-1);
  require(code.includes("window."+name+"=")&&decl.includes('release:"'+release+'"'),file+" incompatível com "+release);
 }
 const labels=[...html.matchAll(/aria-label="Versão do Órbita">v([^<]+)/g)];require(labels.length>0,"Versão visual ausente.");
 for(const [,label] of labels)require(label===version,"Versão visual incompatível.");
 const scripts=JSON.parse(boot.match(/for\(const file of (\[[^\n]+\])\)/)[1]);
 for(const file of ["boot.js",...scripts])require(core.includes("./"+file+"?v="+release)&&html.includes("./"+file+"?v="+release),file+" ausente no HTML/cache.");
 for(const [,url] of html.matchAll(/(?:href|src)="(\.\/[^"]+\?v=[^"]+)"/g))require(url.endsWith("?v="+release)&&core.includes(url),"Referência incompatível: "+url);
 for(const url of core.filter(x=>x.includes("?v=")))require(url.endsWith("?v="+release),"URL de cache incompatível: "+url);
 return {version,release,modules:guards.map(g=>g[1])};
}
export function nextRelease(read,version,release){
 const old=verifyRelease(read),{paths}=releaseFiles(read),out={};
 if(!/^\d+\.\d{2}$/.test(version)||!/^\d{8}-v\d+-\d{2}-[a-z0-9-]+$/.test(release)||!release.includes("v"+version.replace(".","-")+"-")||old.release===release)throw Error("Informe nova versão e identificador válidos.");
 for(const p of paths){let s=read(p).replaceAll(old.release,release);if(p==="boot.js")s=s.replace('ORBITA_VERSION="'+old.version+'"','ORBITA_VERSION="'+version+'"');if(p==="index.html")s=s.replaceAll('aria-label="Versão do Órbita">v'+old.version,'aria-label="Versão do Órbita">v'+version);out[p]=s;}
 verifyRelease(p=>out[p]??read(p));return out;
}
