/* Teaching demo: only rewrite complete sentences with an explicit cue. */
(function () {
  "use strict";

  const subjects = "(I|you|he|she|it|we|they)";
  const neg = "don't|doesn't|didn't|do not|does not|did not";
  const habit = "usually|often|regularly";
  const routine = "every (?:day|night|morning|evening|week|weekend|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|on weekends";
  const verbs = {
    cook:"cooking", eat:"eating", go:"going", help:"helping", live:"living", play:"playing",
    practice:"practicing", read:"reading", run:"running", sing:"singing",
    study:"studying", talk:"talking", walk:"walking", watch:"watching",
    work:"working", write:"writing", sleep:"sleeping", visit:"visiting",
  };
  const third = {goes:"go", studies:"study", watches:"watch", practices:"practice"};
  const allowedHabitVerbs = Object.keys(verbs).concat(Object.keys(third), Object.keys(verbs).map(v=>v+"s")).join("|");
  const complement = "((?: [A-Za-z]+(?:['-][A-Za-z]+)*)*)";
  const blocked = /\b(?:not|never|no|aint|ain't|and|or|but|because|although|when|while|if|unless|who|which|whose|that|today|tomorrow|yesterday|now|moment|lately)\b/i;
  const habitualBefore = new RegExp("^"+subjects+" ("+habit+") ("+allowedHabitVerbs+")"+complement+"$", "i");
  const habitualAfter = new RegExp("^"+subjects+" ("+allowedHabitVerbs+")"+complement+" ("+routine+")$", "i");
  const been = new RegExp("^"+subjects+" (?:have|has|(?:'ve|'s)) been ([a-z]+ing)"+complement+" (?:for years|for a long time)$","i");
  const contractedBeen = new RegExp("^"+subjects+"(?:'ve|'s) been ([a-z]+ing)"+complement+" (?:for years|for a long time)$","i");
  const negative = new RegExp("^"+subjects+" ("+neg+") ([a-z]+)"+complement+" (anything|anyone|anybody|anywhere|any [a-z]+)"+complement+"$", "i");
  const negativeVerbs = new Set(["buy","eat","find","get","give","go","have","hear","know","make","need","read","say","see","take","tell","want","write"]);
  const negWords = {anything:"nothing", anyone:"no one", anybody:"nobody", anywhere:"nowhere"};
  const explanations = {
    habitual: "Habitual be describes what regularly happens, rather than what's happening right now.",
    bin: "Stressed BIN signals that an ongoing action or state goes back a long time. Say BIN with emphasis.",
    negative: "Negative concord uses more than one negative marker to express a single negation.",
  };
  function translate(input) {
    const value = String(input).trim().replace(/\u2019/g,"'").replace(/\s+/g," ");
    if (!value || value.length > 240 || !/^[a-z][a-z '\-]*[.!]?$/i.test(value)) return null;
    const punctuation = /[.!]$/.test(value) ? value.slice(-1) : "";
    const sentence = punctuation ? value.slice(0,-1) : value;
    const result = (text,rule) => ({text:text+punctuation, rule, explanation:explanations[rule]});
    let m = habitualBefore.exec(sentence) || null;
    if (m && !blocked.test(m[4])) {
      const verb = m[3].toLowerCase();
      const stem = third[verb] || (verbs[verb] ? verb : verb.slice(0,-1));
      if (verbs[stem]) return result(m[1]+" be "+verbs[stem]+m[4],"habitual");
    }
    m = habitualAfter.exec(sentence);
    if (m && !blocked.test(m[3])) {
      const verb = m[2].toLowerCase();
      const stem = third[verb] || (verbs[verb] ? verb : verb.slice(0,-1));
      if (verbs[stem]) return result(m[1]+" be "+verbs[stem]+m[3]+" "+m[4],"habitual");
    }
    m = been.exec(sentence) || contractedBeen.exec(sentence);
    if (m && !blocked.test(m[3]) && Object.values(verbs).includes(m[2].toLowerCase())) {
      return result(m[1]+" BIN "+m[2]+m[3],"bin");
    }
    m = negative.exec(sentence);
    if (m && negativeVerbs.has(m[3].toLowerCase()) && !blocked.test(m[4]+" "+m[6]) &&
        !/\bany(?:thing|one|body|where)?\b/i.test(m[4]+" "+m[6])) {
      const obj = m[5].toLowerCase();
      const marker = /^did/.test(m[2].toLowerCase()) ? "didn't" : /^does/.test(m[2].toLowerCase()) ? "doesn't" : "don't";
      const negObj = negWords[obj] || "no "+m[5].slice(4);
      return result(m[1]+" "+marker+" "+m[3]+m[4]+" "+negObj+m[6],"negative");
    }
    return null;
  }

  if (typeof module !== "undefined" && module.exports) module.exports = {translate};
  if (typeof document === "undefined") return;
  const el = document.getElementById("bae-lab");
  if (!el || document.querySelector('meta[name="mlafmt-mode"]')?.content !== "browser") return;
  const input = el.querySelector("textarea");
  const form = el.querySelector("form");
  const output = el.querySelector("[data-bae-output]");
  const note = el.querySelector("[data-bae-note]");
  const messages = {
    empty: "Type a sentence first.",
    noMatch: "No matching rule. Try one of the examples to see what this lab can rewrite.",
  };
  function run() {
    const result = translate(input.value);
    output.textContent = result?.text || "";
    output.hidden = !result;
    note.textContent = result?.explanation || (input.value.trim() ? messages.noMatch : messages.empty);
  }
  form.addEventListener("submit", (event) => { event.preventDefault(); run(); });
  input.addEventListener("input", () => { output.textContent = ""; output.hidden = true; note.textContent = ""; });
  for (const button of el.querySelectorAll("[data-bae-example]")) {
    button.addEventListener("click", () => { input.value = button.dataset.baeExample; run(); });
  }
  el.hidden = false;
}());

