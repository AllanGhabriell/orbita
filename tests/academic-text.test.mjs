import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import vm from "node:vm";
const require=createRequire(import.meta.url);
const window={katex:require("../assets/katex/katex.js")};
vm.runInNewContext(readFileSync(new URL("../academic-text.js",import.meta.url),"utf8"),{window,URL});
const T=window.OrbitaText;
for(const source of ["sqrt(x+2)","root(3,x)","frac(-b+-sqrt(b^2-4ac),2a)","x^(n+1)","x_(i+1)","log_2(x)","sum(i=1,n,i)","int(0,1,x^2)","lim(x->0,sin(x)/x)","matrix([1,2],[3,4])","cases([x+y,10],[x-y,2])","\\(\\frac{a}{b}\\)","\\pi"]){
 assert.match(T.html(source),/<math\b/,source);
 assert.equal(T.tokens(source).map(t=>t.source).join(""),source);
}
assert.match(T.html("https://example.org/a(b)?x=1&y=2."),/href="https:\/\/example.org\/a\(b\)\?x=1&amp;y=2"/);
assert.match(T.html("[Aula](https://example.org/a_b)"),/>Aula<\/a>/);
assert.match(T.html("contato@ifpb.edu.br"),/mailto:contato@ifpb.edu.br/);
assert.match(T.html("ufpb.br"),/https:\/\/ufpb.br\//);
for(const value of ["sqrt(","sqrt()","R$ 800,00","10/01/2027","x² − x ≠ 0","H₂O, µF, 30′, 15″, 漢, 👨‍👩‍👧","javascript:alert(1)","[x](javascript:alert(1))","<script>alert(1)</script>"]){
 assert.doesNotMatch(T.html(value),/<math\b|<a\b|<script\b/,value);
 assert.equal(T.tokens(value).map(t=>t.source).join(""),value);
}
assert.match(T.html("**sqrt(x)**",{markdown:true}),/<strong[^>]*>.*<math\b/);
assert.match(T.longHTML("| A | B |\n| --- | --- |\n| sqrt(x) | 2 |"),/<table>.*<math\b/);
assert.match(T.longHTML("- [x] Revisar"),/☑/);
assert.equal(T.searchText("sqrt(x)"),T.searchText("√x"));
assert.equal(T.searchText("x^2"),T.searchText("x²"));
const long=("• Razão, proporção e x² − x ≠ 0.\n").repeat(3000)+"FIM";
assert.equal(T.tokens(long).map(t=>t.source).join(""),long);
console.log("Notação, segurança, links, Markdown, Unicode e texto extenso.");
