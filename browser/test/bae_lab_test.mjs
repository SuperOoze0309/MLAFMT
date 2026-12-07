import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {createRequire} from "node:module";

const require = createRequire(import.meta.url);
const {translate} = require("../../static/bae-lab.js");
for (const [input, text, rule] of [
  ["She usually works late.", "She be working late.", "habitual"],
  ["We play soccer every Saturday.", "We be playing soccer every Saturday.", "habitual"],
  ["He often studies at night.", "He be studying at night.", "habitual"],
  ["They have been living here for years.", "They BIN living here.", "bin"],
  ["She’s been working here for a long time!", "She BIN working here!", "bin"],
  ["I didn't see anything.", "I didn't see nothing.", "negative"],
  ["They don't know anyone here.", "They don't know no one here.", "negative"],
  ["She does not have any money.", "She doesn't have no money.", "negative"],
]) {
  assert.equal(translate(input)?.text, text, input);
  assert.equal(translate(input)?.rule, rule, input);
}
for (const input of ["", "She is working late right now.", "She worked late yesterday.",
  "She usually works because she enjoys it.", "He has been working here for a day.",
  "I don't see nobody.", "Do you see anything?", "I usually work. She does not.",
  "I didn't see anyone or anything.", "<img src=x onerror=alert(1)>", "a".repeat(241)]) {
  assert.equal(translate(input), null, input);
}
function node(properties = {}) {
  const listeners = {};
  return Object.assign({textContent:"", hidden:false, value:"", listen:listeners,
    addEventListener(type, cb) { listeners[type] = cb; }}, properties);
}
const textarea = node(), form = node(), output = node({hidden:true}), note = node();
const example = node({dataset:{baeExample:"She usually works late."}});
const fields = {"textarea":textarea,"form":form,"[data-bae-output]":output,"[data-bae-note]":note};
const lab = node({hidden:true,querySelector:selector=>fields[selector],querySelectorAll:()=>[example]});
const source = readFileSync(new URL("../../static/bae-lab.js", import.meta.url), "utf8");
const doc = {getElementById:()=>lab, querySelector:()=>({content:"browser"})};
runInNewContext(source,{document:doc});
assert.equal(lab.hidden,false);
example.listen.click();
assert.equal(output.textContent,"She be working late.");
assert.equal(output.hidden,false);
textarea.value = "I'm working right now.";
textarea.listen.input();
assert.equal(output.hidden,true);
let prevented = false;
form.listen.submit({preventDefault(){ prevented = true; }});
assert.equal(prevented,true);
assert.match(note.textContent,/No matching rule/);
lab.hidden = true;
runInNewContext(source,{document:{...doc,querySelector:()=>({content:"native"})}});
assert.equal(lab.hidden,true);
console.log("BAE lab: 19 sentence cases plus browser UI and native isolation passed.");

