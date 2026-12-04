import {readFileSync,writeFileSync} from "node:fs";
import {verifyRelease,nextRelease} from "./release-lib.mjs";
const root=new URL("../",import.meta.url),read=p=>readFileSync(new URL(p,root),"utf8");
const [version,release]=process.argv.slice(2);
if(!version||version==="--check"){console.log("Release validada:",verifyRelease(read));}else{const result=nextRelease(read,version,release);for(const [p,content] of Object.entries(result))writeFileSync(new URL(p,root),content);console.log("Release atualizada:",verifyRelease(read));}
