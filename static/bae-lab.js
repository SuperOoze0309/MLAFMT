/* Teaching demo: only rewrite complete sentences with an explicit cue. */
(function () {
  "use strict";

  // These noun phrases have a known grammatical number, including irregular
  // plurals. Match the entire phrase so the original subject is retained.
  const singularNouns = "baby|boy|brother|child|coworker|dad|doctor|daughter|friend|girl|kid|man|mom|neighbor|parent|partner|sister|son|student|teacher|woman";
  const pluralNouns = "babies|boys|brothers|children|coworkers|dads|doctors|daughters|friends|girls|kids|men|moms|neighbors|parents|partners|sisters|sons|students|teachers|women";
  const determiner = "(?:the|my|your|his|her|our|their)";
  const singularNounPhrase = `${determiner} (?:${singularNouns})`;
  const pluralNounPhrase = `${determiner} (?:${pluralNouns})`;
  const nounPhrases = `${singularNounPhrase}|${pluralNounPhrase}`;
  const subjects = `(I|you|he|she|it|we|they|${nounPhrases})`;
  const thirdSingular = new RegExp(`^(?:he|she|it|${singularNounPhrase})$`, "i");
  const neg = "don't|doesn't|didn't|do not|does not|did not";
  const habit = "usually|often|regularly";
  const routine = "every (?:day|night|morning|evening|week|weekend|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|on weekends";
  const verbs = {
    cook:"cooking", eat:"eating", go:"going", help:"helping", live:"living", play:"playing",
    practice:"practicing", read:"reading", run:"running", sing:"singing",
    study:"studying", talk:"talking", walk:"walking", watch:"watching",
    work:"working", write:"writing", sleep:"sleeping", visit:"visiting",
  };
  const thirdPerson = stem => /[^aeiou]y$/.test(stem) ? stem.slice(0,-1)+"ies" :
    /(?:s|x|z|sh|ch|o)$/.test(stem) ? stem+"es" : stem+"s";
  const third = Object.fromEntries(Object.keys(verbs).map(stem=>[thirdPerson(stem),stem]));
  const allowedHabitVerbs = Object.keys(verbs).concat(Object.keys(third)).join("|");
  const complement = "((?: [A-Za-z]+(?:['-][A-Za-z]+)*)*)";
  const blocked = /\b(?:not|never|no|aint|ain't|and|or|but|because|although|when|while|if|unless|who|which|whose|that|today|tomorrow|yesterday|now|moment|lately)\b/i;
  const habitualBefore = new RegExp("^"+subjects+" ("+habit+") ("+allowedHabitVerbs+")"+complement+"$", "i");
  const habitualAfter = new RegExp("^"+subjects+" ("+allowedHabitVerbs+")"+complement+" ("+routine+")$", "i");
  const been = new RegExp("^"+subjects+" (have|has) been ([a-z]+ing)"+complement+" (?:for years|for a long time)$","i");
  const contractedBeen = new RegExp("^"+subjects+"('ve|'s) been ([a-z]+ing)"+complement+" (?:for years|for a long time)$","i");
  const habitualProgressive = new RegExp("^"+subjects+" (am|is|are) ("+habit+") ([a-z]+ing)"+complement+"$", "i");
  const contractedHabitualProgressive = new RegExp("^"+subjects+"('m|'s|'re) ("+habit+") ([a-z]+ing)"+complement+"$", "i");
  const statePredicate = "(happy|tired|ready|busy|late|hungry|early|sick|calm|at home|at work|at school|here|there)";
  const habitualState = new RegExp(`^${subjects}( am| is| are|'m|'s|'re) (?:${habit}) ${statePredicate}$`, "i");
  const negative = new RegExp("^"+subjects+" ("+neg+") ([a-z]+)"+complement+" (anything|anyone|anybody|anywhere|any [a-z]+)"+complement+"$", "i");
  // Limit these examples to explicit cues and known verbs; this is a teaching
  // aid, not a general-purpose dialect translator.
  const imminent = new RegExp("^"+subjects+" (am|is|are) about to (leave|go|eat|sleep|call|work|study|read|write|play)"+complement+"$", "i");
  const contractedImminent = new RegExp("^"+subjects+"('m|'s|'re) about to (leave|go|eat|sleep|call|work|study|read|write|play)"+complement+"$", "i");
  const completed = new RegExp("^"+subjects+" (have|has) already (finished|cleaned|lost|changed|left|completed)"+complement+"$", "i");
  const contractedCompleted = new RegExp("^"+subjects+"('ve|'s) already (finished|cleaned|lost|changed|left|completed)"+complement+"$", "i");
  // Null copula is optional and does not generally apply to first-person am,
  // past tense, or (for many speakers) is after it; keep this subset explicit.
  const copula = new RegExp(`^(you|he|she|we|they|${nounPhrases})( is| are|'s|'re) ${statePredicate}( today| right now)?$`, "i");
  const negativeVerbs = new Set(["buy","eat","find","get","give","go","have","hear","know","make","need","read","say","see","take","tell","want","write"]);
  const negWords = {anything:"nothing", anyone:"no one", anybody:"nobody", anywhere:"nowhere"};
  const explanations = {
    habitual: "Habitual be describes recurring actions or states.",
    bin: "Stressed BIN signals that an ongoing action or state goes back a long time. Say BIN with emphasis.",
    negative: "Negative concord uses more than one negative marker to express a single negation.",
    finna: "Finna can mark an action in the immediate future.",
    done: "Perfective done marks an action as completed and can convey emphasis or surprise.",
    copula: "In some present-tense contexts, the form of be can be left unspoken.",
  };
  function agrees(subject, auxiliary) {
    const s = subject.toLowerCase(), a = auxiliary.trim().toLowerCase();
    const singular = thirdSingular.test(s);
    if (a === "am" || a === "'m") return s === "i";
    if (a === "is" || a === "'s" || a === "has") return singular;
    if (a === "are" || a === "'re") return s !== "i" && !singular;
    return (a === "have" || a === "'ve") && !singular;
  }
  function matchesSimple(subject, verb) {
    return thirdSingular.test(subject) ? Object.hasOwn(third, verb) : Object.hasOwn(verbs, verb);
  }
  function matchesNegative(subject, auxiliary) {
    const value = auxiliary.toLowerCase();
    if (value.startsWith("does")) return thirdSingular.test(subject);
    if (value === "do not") return !thirdSingular.test(subject);
    // "don't" with a third-person singular subject is attested in BAE.
    return true;
  }
  function translate(input) {
    const value = String(input).trim().replace(/\u2019/g,"'").replace(/\s+/g," ");
    if (!value || value.length > 240 || !/^[a-z][a-z '\-]*[.!]?$/i.test(value)) return null;
    const punctuation = /[.!]$/.test(value) ? value.slice(-1) : "";
    const sentence = punctuation ? value.slice(0,-1) : value;
    const result = (text,rule) => ({text:text+punctuation, rule, explanation:explanations[rule]});
    let m = habitualBefore.exec(sentence) || null;
    if (m && !blocked.test(m[4]) && matchesSimple(m[1], m[3].toLowerCase())) {
      const verb = m[3].toLowerCase();
      const stem = third[verb] || (verbs[verb] ? verb : verb.slice(0,-1));
      if (verbs[stem]) return result(m[1]+" be "+verbs[stem]+m[4],"habitual");
    }
    m = habitualAfter.exec(sentence);
    if (m && !blocked.test(m[3]) && matchesSimple(m[1], m[2].toLowerCase())) {
      const verb = m[2].toLowerCase();
      const stem = third[verb] || (verbs[verb] ? verb : verb.slice(0,-1));
      if (verbs[stem]) return result(m[1]+" be "+verbs[stem]+m[3]+" "+m[4],"habitual");
    }
    m = been.exec(sentence) || contractedBeen.exec(sentence);
    if (m && agrees(m[1], m[2]) && !blocked.test(m[4]) && Object.values(verbs).includes(m[3].toLowerCase())) {
      return result(m[1]+" BIN "+m[3]+m[4],"bin");
    }
    m = habitualProgressive.exec(sentence) || contractedHabitualProgressive.exec(sentence);
    if (m && agrees(m[1], m[2]) && !blocked.test(m[5]) && Object.values(verbs).includes(m[4].toLowerCase())) {
      return result(m[1]+" be "+m[4]+m[5],"habitual");
    }
    m = habitualState.exec(sentence);
    if (m && agrees(m[1], m[2])) return result(m[1]+" be "+m[3],"habitual");
    m = negative.exec(sentence);
    if (m && matchesNegative(m[1], m[2]) && negativeVerbs.has(m[3].toLowerCase()) && !blocked.test(m[4]+" "+m[6]) &&
        !/\bany(?:thing|one|body|where)?\b/i.test(m[4]+" "+m[6])) {
      const obj = m[5].toLowerCase();
      const marker = /^did/.test(m[2].toLowerCase()) ? "didn't" : /^does/.test(m[2].toLowerCase()) ? "doesn't" : "don't";
      const negObj = negWords[obj] || "no "+m[5].slice(4);
      return result(m[1]+" "+marker+" "+m[3]+m[4]+" "+negObj+m[6],"negative");
    }
    m = imminent.exec(sentence) || contractedImminent.exec(sentence);
    if (m && agrees(m[1], m[2]) && !blocked.test(m[4])) {
      return result(m[1]+" finna "+m[3]+m[4],"finna");
    }
    m = completed.exec(sentence) || contractedCompleted.exec(sentence);
    if (m && agrees(m[1], m[2]) && !blocked.test(m[4])) {
      return result(m[1]+" done "+m[3]+m[4],"done");
    }
    m = copula.exec(sentence);
    if (m && agrees(m[1], m[2])) return result(m[1]+" "+m[3]+(m[4] || ""),"copula");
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
  const title = el.querySelector("[data-bae-title]");
  const intro = el.querySelector("[data-bae-intro]");
  const label = el.querySelector("[data-bae-label]");
  const submit = el.querySelector("[data-bae-submit]");
  const resultTitle = el.querySelector("[data-bae-result-title]");
  const sourceIntro = el.querySelector("[data-bae-source-intro]");
  const sourceNames = ["habitual", "bin", "negative", "finna", "done", "copula"];
  const copy = {
    zh: {
      title: "英语 → BAE", intro: "在浏览器中把匹配的英语句子转换成非裔美国英语（BAE）表达。",
      label: "英文句子", submit: "转换为 BAE", result: "转换结果", sources: "了解更多：",
      empty: "请先输入句子。", noMatch: "未匹配到支持的句式，请尝试其他句子。",
      names: ["习惯性 be", "强调 BIN", "否定一致", "finna", "完成体 done", "零系词"],
      rules: {habitual: "习惯性 be 表示经常发生的动作或出现的状态。", bin: "强调的 BIN 表示动作或状态从很久以前持续至今。", negative: "否定一致使用多个否定标记表达一次否定。", finna: "finna 可以表示即将发生的动作。", done: "完成体 done 表示动作已经完成，也可传达强调或惊讶。", copula: "在部分现在时句式中，可以省略 be 的形式。"},
    },
    en: {
      title: "English → BAE", intro: "Convert English sentences using supported Black American English patterns. Your text stays in this browser.",
      label: "English sentence", submit: "Convert to BAE", result: "Result", sources: "Read more: ",
      empty: "Type a sentence first.", noMatch: "No matching pattern. Try another sentence.",
      names: ["Habitual be", "stressed BIN", "negative concord", "finna", "perfective done", "null copula"],
      rules: explanations,
    },
    es: {
      title: "Inglés → BAE", intro: "Convierte oraciones inglesas con los patrones de inglés afroamericano disponibles. Tu texto permanece en este navegador.",
      label: "Oración en inglés", submit: "Convertir a BAE", result: "Resultado", sources: "Más información: ",
      empty: "Escribe una oración primero.", noMatch: "No se encontró un patrón compatible. Prueba otra oración.",
      names: ["be habitual", "BIN acentuado", "concordancia negativa", "finna", "done perfectivo", "cópula nula"],
      rules: {habitual: "El be habitual indica una acción o un estado que ocurre con frecuencia.", bin: "BIN acentuado indica una acción o estado que empezó hace mucho y continúa.", negative: "La concordancia negativa usa varios marcadores para una sola negación.", finna: "Finna puede indicar una acción en el futuro inmediato.", done: "El done perfectivo indica una acción terminada y puede expresar énfasis o sorpresa.", copula: "En algunos contextos del presente se puede omitir la forma de be."},
    },
  };
  let locale = "en", state = "", lastRule = "";
  function render(language) {
    locale = Object.hasOwn(copy, language) ? language : "en";
    const text = copy[locale];
    el.lang = locale === "zh" ? "zh-CN" : locale === "es" ? "es-ES" : "en";
    title.textContent = text.title; intro.textContent = text.intro;
    label.textContent = text.label; submit.textContent = text.submit;
    resultTitle.textContent = text.result; resultTitle.hidden = !lastRule;
    sourceIntro.textContent = text.sources;
    sourceNames.forEach((name, index) => { el.querySelector(`[data-bae-source="${name}"]`).textContent = text.names[index]; });
    note.textContent = lastRule ? text.rules[lastRule] : state ? text[state] : "";
  }
  function run() {
    const result = translate(input.value);
    output.textContent = result?.text || "";
    output.hidden = !result;
    lastRule = result?.rule || "";
    state = result ? "" : input.value.trim() ? "noMatch" : "empty";
    render(locale);
  }
  form.addEventListener("submit", (event) => { event.preventDefault(); run(); });
  input.addEventListener("input", () => { output.textContent = ""; output.hidden = true; state = ""; lastRule = ""; render(locale); });
  if (typeof window !== "undefined") window.FormCapyBAELab = Object.freeze({render});
  render("en");
  el.hidden = false;
}());
