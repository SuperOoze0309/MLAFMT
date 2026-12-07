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
  ["She is usually cooking dinner.", "She be cooking dinner.", "habitual"],
  ["We're often working late.", "We be working late.", "habitual"],
  ["They have been living here for years.", "They BIN living here.", "bin"],
  ["She’s been working here for a long time!", "She BIN working here!", "bin"],
  ["I didn't see anything.", "I didn't see nothing.", "negative"],
  ["They don't know anyone here.", "They don't know no one here.", "negative"],
  ["I didn't tell anybody about it.", "I didn't tell nobody about it.", "negative"],
  ["She does not have any money.", "She doesn't have no money.", "negative"],
  ["He don't know anyone.", "He don't know no one.", "negative"],
  ["I am about to leave.", "I finna leave.", "finna"],
  ["She is about to read a book.", "She finna read a book.", "finna"],
  ["They're about to eat!", "They finna eat!", "finna"],
  ["I have already finished my homework.", "I done finished my homework.", "done"],
  ["She has already lost her wallet.", "She done lost her wallet.", "done"],
  ["They have already left the house.", "They done left the house.", "done"],
  ["I've already finished my homework.", "I done finished my homework.", "done"],
  ["She's already cleaned her room.", "She done cleaned her room.", "done"],
  ["She is happy.", "She happy.", "copula"],
  ["They're at home.", "They at home.", "copula"],
  ["You are tired today!", "You tired today!", "copula"],
  ["My friend usually works late.", "My friend be working late.", "habitual"],
  ["The children play every day.", "The children be playing every day.", "habitual"],
  ["I'm usually at school.", "I be at school.", "habitual"],
  ["The neighbors are usually at home.", "The neighbors be at home.", "habitual"],
  ["My sister has been working here for years.", "My sister BIN working here.", "bin"],
  ["The women don't have any money.", "The women don't have no money.", "negative"],
  ["The kids are about to eat.", "The kids finna eat.", "finna"],
  ["My dad’s already finished his work.", "My dad done finished his work.", "done"],
  ["Our teacher is ready right now.", "Our teacher ready right now.", "copula"],
  ["She is working late right now.", "She working late right now.", "copula"],
  ["Are you coming to the party?", "You coming to the party?", "copula"],
  ["Where are they going?", "Where they going?", "copula"],
  ["Is your brother still working?", "Your brother still working?", "copula"],
  ["Does she usually come home late?", "Do she be coming home late?", "habitual"],
  ["My sister always cooks dinner.", "My sister always be cooking dinner.", "habitual"],
  ["I can't find anything.", "I can't find nothing.", "negative"],
  ["She won't talk to anyone.", "She won't talk to no one.", "negative"],
  ["She isn't doing anything.", "She ain't doing nothing.", "negative"],
  ["I don't ever go there.", "I don't never go there.", "negative"],
  ["I'm going to call you tomorrow.", "I'ma call you tomorrow.", "future"],
  ["She's going to call you tomorrow.", "She gon call you tomorrow.", "future"],
  ["I'm not ready.", "I ain't ready.", "aint"],
  ["She likes coffee.", "She like coffee.", "agreement"],
]) {
  assert.equal(translate(input)?.text, text, input);
  assert.equal(translate(input)?.rule, rule, input);
}
assert.doesNotMatch(translate("She's going to school tomorrow.")?.text ?? "", /\b(?:gon|finna)\b/i,
  "A literal destination does not trigger the future rule");
assert.equal(translate("She's going to work tomorrow.")?.text, "She going to work tomorrow.");

for (const input of ["", "She worked late yesterday.",
  "She usually works because she enjoys it.", "He has been working here for a day.",
  "I don't see nobody.", "Do you see anything?", "I usually work. She does not.",
  "I didn't see anyone or anything.", "She have already finished her homework.",
  "She has finished her homework.", "She is about to leave if it rains.",
  "I was about to leave.", "I am about to not go.", "She are about to leave.",
  "She usually work late.", "We usually works late.", "She have been working here for years.",
  "He are usually cooking dinner.", "I've already been sleeping.", "I does not know anyone.",
  "I am happy.", "It is cold.", "She was happy.", "She is.", "He are happy.",
  "The children usually works late.", "My friend are usually tired.",
  "The kids has already finished.", "My sister do not see anyone.",
  "My dad was usually at home.", "The kids are usually at home because school is closed.",
  "I am working late right now.", "It is raining.", "They were waiting outside.",
  "Who is coming?", "I know where they are.", "Are you?", "Is they coming?",
  "Can you find anything?", "I didn't know anyone was home.",
  "I don't know any people are waiting.", "I didn't know anyone liked coffee.",
  "I don't know any children play here.",
  "I hardly ever go there.", "I don't think she ever goes there.",
  "I likes coffee.", "She reads this.", "She liked coffee yesterday.",
  "<img src=x onerror=alert(1)>", "a".repeat(241)]) {
  assert.equal(translate(input), null, input);
}
function node(properties = {}) {
  const listeners = {};
  return Object.assign({textContent:"", hidden:false, value:"", listen:listeners,
    addEventListener(type, cb) { listeners[type] = cb; }}, properties);
}
const textarea = node(), form = node(), output = node({hidden:true}), note = node();
const fields = {"textarea":textarea,"form":form,"[data-bae-output]":output,"[data-bae-note]":note};
for (const name of ["title","intro","label","submit","result-title","source-intro"]) fields[`[data-bae-${name}]`] = node();
const template = readFileSync(new URL("../../templates/index.html", import.meta.url), "utf8");
for (const [attribute] of template.matchAll(/data-bae-source="[^"]+"/g)) fields[`[${attribute}]`] = node();
const lab = node({hidden:true,querySelector:selector=>fields[selector]});
const source = readFileSync(new URL("../../static/bae-lab.js", import.meta.url), "utf8");
const doc = {getElementById:()=>lab, querySelector:()=>({content:"browser"})};
const win = {};
runInNewContext(source,{document:doc,window:win});
assert.equal(lab.hidden,false);
win.FormCapyBAELab.render("zh");
assert.equal(fields["[data-bae-title]"].textContent,"英语 → BAE");
assert.equal(fields["[data-bae-label]"].textContent,"英文句子");
assert.equal(fields["[data-bae-submit]"].textContent,"转换为 BAE");
textarea.value = "She usually works late.";
form.listen.submit({preventDefault(){}});
assert.equal(output.textContent,"She be working late.");
assert.equal(output.hidden,false);
assert.equal(fields["[data-bae-result-title]"].textContent,"转换结果");
assert.match(note.textContent,/经常发生/);
win.FormCapyBAELab.render("es");
assert.equal(output.textContent,"She be working late.", "Language changes retain the result");
assert.equal(textarea.value,"She usually works late.", "Language changes retain the input");
assert.equal(fields["[data-bae-submit]"].textContent,"Convertir a BAE");
assert.match(note.textContent,/ocurre con frecuencia/);
win.FormCapyBAELab.render("zh");
textarea.value = "I'm working right now.";
textarea.listen.input();
assert.equal(output.hidden,true);
let prevented = false;
form.listen.submit({preventDefault(){ prevented = true; }});
assert.equal(prevented,true);
assert.match(note.textContent,/未匹配/);
win.FormCapyBAELab.render("en");
assert.match(note.textContent,/No matching pattern/);

textarea.value = "I'm not ready.";
form.listen.submit({preventDefault(){}});
const localizedNotes = [];
for (const locale of ["en", "zh", "es"]) {
  win.FormCapyBAELab.render(locale);
  assert.equal(output.textContent, "I ain't ready.");
  assert.equal(output.hidden, false);
  assert.match(note.textContent, /ain['’]t/i);
  assert.match(fields['[data-bae-source="aint"]'].textContent, /ain['’]t/i);
  assert.ok(fields['[data-bae-source="future"]'].textContent.trim());
  assert.ok(fields['[data-bae-source="agreement"]'].textContent.trim());
  localizedNotes.push(note.textContent);
}
assert.equal(new Set(localizedNotes).size, 3, "Each UI language explains the new rule separately");
lab.hidden = true;
runInNewContext(source,{document:{...doc,querySelector:()=>({content:"native"})}});
assert.equal(lab.hidden,true);
console.log("BAE lab: supported patterns, rejected cases, browser UI and native isolation passed.");
