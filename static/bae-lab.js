/* Browser-local rewrites for supported English sentence patterns. */
(function () {
  "use strict";

  // These noun phrases have a known grammatical number, including irregular
  // plurals. Match the entire phrase so the original subject is retained.
  const singularNouns = "baby|boy|brother|child|coach|coworker|dad|doctor|daughter|driver|friend|girl|kid|man|mom|neighbor|nurse|parent|partner|roommate|sister|son|student|teacher|woman|worker";
  const pluralNouns = "babies|boys|brothers|children|coaches|coworkers|dads|doctors|daughters|drivers|friends|girls|kids|men|moms|neighbors|nurses|parents|partners|people|roommates|sisters|sons|students|teachers|women|workers";
  const determiner = "(?:the|my|your|his|her|our|their|some)";
  const singularNounPhrase = `${determiner} (?:${singularNouns})`;
  const pluralNounPhrase = `${determiner} (?:${pluralNouns})`;
  const nounPhrases = `${singularNounPhrase}|${pluralNounPhrase}`;
  const subjects = `(I|you|he|she|it|we|they|${nounPhrases})`;
  const thirdSingular = new RegExp(`^(?:he|she|it|${singularNounPhrase})$`, "i");
  const negatedAuxiliaries = {
    "do not": "don't", "does not": "doesn't", "did not": "didn't",
    "cannot": "can't", "can not": "can't", "could not": "couldn't",
    "will not": "won't", "would not": "wouldn't", "should not": "shouldn't",
  };
  const neg = [...Object.keys(negatedAuxiliaries), ...new Set(Object.values(negatedAuxiliaries))].join("|");
  const habit = "usually|often|regularly|always|never";
  const routine = "every (?:day|night|morning|afternoon|evening|weekend|week|month|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|on (?:weekends|weekdays|Mondays|Tuesdays|Wednesdays|Thursdays|Fridays|Saturdays|Sundays)";
  const verbs = {
    arrive: "arriving", bring: "bringing", buy: "buying", call: "calling", clean: "cleaning",
    come: "coming", cook: "cooking", dance: "dancing", do: "doing", drive: "driving",
    drink: "drinking", eat: "eating", exercise: "exercising", get: "getting", go: "going",
    help: "helping", leave: "leaving", listen: "listening", live: "living", look: "looking",
    make: "making", meet: "meeting", move: "moving", play: "playing", practice: "practicing",
    read: "reading", run: "running", shop: "shopping", sing: "singing", sit: "sitting",
    sleep: "sleeping", stay: "staying", study: "studying", swim: "swimming", take: "taking",
    talk: "talking", teach: "teaching", try: "trying", visit: "visiting", wait: "waiting",
    walk: "walking", wash: "washing", watch: "watching", work: "working", write: "writing",
  };
  const thirdPerson = stem => /[^aeiou]y$/.test(stem) ? stem.slice(0,-1)+"ies" :
    /(?:s|x|z|sh|ch|o)$/.test(stem) ? stem+"es" : stem+"s";
  const third = Object.fromEntries(Object.keys(verbs).map(stem=>[thirdPerson(stem),stem]));
  // "read" has the same written form in the past. Only drop -s where the
  // resulting spelling does not itself look like the past form of the verb.
  const presentStems = Object.keys(verbs).filter(verb => verb !== "read").concat(
    ["believe", "enjoy", "feel", "hate", "know", "like", "love", "need", "prefer", "remember", "seem", "think", "want"],
  );
  const singularPresent = new Map(presentStems.map(verb => [thirdPerson(verb), verb]));
  const progressives = new Set(Object.values(verbs));
  const allowedHabitVerbs = Object.keys(verbs).concat(Object.keys(third)).join("|");
  const futureVerbs = new Set([...Object.keys(verbs), "be", "finish", "have", "send", "start", "tell"]);
  const complement = "((?: [A-Za-z]+(?:['-][A-Za-z]+)*)*)";
  const clauseBreak = /\b(?:and|or|but|because|although|when|while|if|unless|who|which|whose|that|whether|than)\b/i;
  const negativeWord = /\b(?:not|never|no|nothing|nobody|nowhere|neither|none|ain't|aint)\b/i;
  const oneTime = /\b(?:today|tomorrow|yesterday|now|moment|lately)\b/i;
  const finiteVerb = /\b(?:am|is|are|was|were|has|have|had|can|could|will|would|should|must)\b|(?:'s|'re|'ve|'d|'ll|n't)\b/i;
  const safeHabitTail = tail => !clauseBreak.test(tail) && !negativeWord.test(tail) && !oneTime.test(tail);
  const habitualBefore = new RegExp("^"+subjects+" ("+habit+") ("+allowedHabitVerbs+")"+complement+"$", "i");
  const habitualAfter = new RegExp("^"+subjects+" ("+allowedHabitVerbs+")"+complement+" ("+routine+")$", "i");
  const been = new RegExp("^"+subjects+" (have|has) been ([a-z]+ing)"+complement+" (?:for years|for a long time)$","i");
  const contractedBeen = new RegExp("^"+subjects+"('ve|'s) been ([a-z]+ing)"+complement+" (?:for years|for a long time)$","i");
  const habitualProgressive = new RegExp("^"+subjects+" (am|is|are) ("+habit+") ([a-z]+ing)"+complement+"$", "i");
  const contractedHabitualProgressive = new RegExp("^"+subjects+"('m|'s|'re) ("+habit+") ([a-z]+ing)"+complement+"$", "i");
  const adjective = "afraid|all right|alright|angry|awake|busy|calm|cold|fine|free|glad|happy|hot|hungry|late|early|nervous|ok|okay|ready|sad|safe|sick|sorry|stuck|sure|thirsty|tired|upset|well|worried";
  const location = "at home|at work|at school|at the store|in class|in bed|in the car|in the kitchen|in the office|in town|on the bus|on the phone|here|there|outside|inside|upstairs|downstairs";
  const statePredicate = `(?:(?:(?:a little|pretty|really|so|too|very) )?(?:${adjective})|${location}|(?:a|an) (?:${singularNouns}))`;
  const statePattern = new RegExp(`^${statePredicate}(?: today| right now| now| this morning| tonight)?$`, "i");
  const habitualState = new RegExp(`^${subjects}( am| is| are|'m|'s|'re) (${habit}) (${statePredicate})$`, "i");
  const scheduledState = new RegExp(`^${subjects}( am| is| are|'m|'s|'re) (${statePredicate}) (${routine})$`, "i");
  const beClause = new RegExp(`^${subjects}( am| is| are|'m|'s|'re) (.+)$`, "i");
  const negativeBe = new RegExp(`^${subjects}( am not| is not| are not| isn't| aren't|'m not|'s not|'re not) (.+)$`, "i");
  const beQuestion = new RegExp(`^(?:(where|what|how|why|when) )?(is|are) ${subjects} (.+)$`, "i");
  const habitQuestion = new RegExp(`^(do|does) ${subjects} (${habit}) ([a-z]+)${complement}$`, "i");
  const negative = new RegExp(`^${subjects} (${neg}) (?:(ever|even|really) )?([a-z]+)${complement}$`, "i");
  const future = /^(about to|going to) ([a-z]+)(.*)$/i;
  const simplePresent = new RegExp(`^${subjects} ([a-z]+)${complement}$`, "i");
  const completed = new RegExp("^"+subjects+" (have|has) already (finished|cleaned|lost|changed|left|completed)"+complement+"$", "i");
  const contractedCompleted = new RegExp("^"+subjects+"('ve|'s) already (finished|cleaned|lost|changed|left|completed)"+complement+"$", "i");
  const negativeVerbs = new Set([...Object.keys(verbs), "find", "give", "have", "hear", "know", "need", "remember", "say", "see", "tell", "understand", "want"]);
  const negWords = {anything:"nothing", anyone:"no one", anybody:"nobody", anywhere:"nowhere"};
  const explanations = {
    habitual: "Habitual be describes recurring actions or states.",
    bin: "Stressed BIN signals that an ongoing action or state goes back a long time. Say BIN with emphasis.",
    negative: "Negative concord uses more than one negative marker to express a single negation.",
    finna: "Finna can mark an action in the immediate future.",
    done: "Perfective done marks an action as completed and can convey emphasis or surprise.",
    copula: "In some present-tense contexts, the form of be can be left unspoken.",
    future: "Gon and I'ma can mark a future action or plan.",
    aint: "Ain't can express present-tense negation.",
    agreement: "In BAE, a present-tense verb can have its base form with a third-person singular subject.",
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
  function habitualVerb(subject, verb) {
    const key = verb.toLowerCase();
    return matchesSimple(subject, key) ? verbs[third[key] || key] : null;
  }
  function habitualMarker(frequency) {
    return /^(always|never)$/i.test(frequency) ? `${frequency} be` : "be";
  }
  function futureAction(predicate) {
    const match = future.exec(predicate);
    if (!match || !futureVerbs.has(match[2].toLowerCase()) || clauseBreak.test(match[3]) || negativeWord.test(match[3])) return null;
    // Bare "going to work" can name a destination, even with a time attached.
    if (/^going to$/i.test(match[1]) && /^work$/i.test(match[2]) &&
        !/^ (?:on|with|for|as) \S/i.test(match[3])) return null;
    return {soon: /^about to$/i.test(match[1]), action: match[2] + match[3]};
  }
  function progressPredicate(predicate) {
    const [verb, ...rest] = predicate.replace(/^(?:still|just|already) /i, "").split(" ");
    const tail = rest.join(" ");
    return progressives.has(verb.toLowerCase()) && !clauseBreak.test(tail) && !negativeWord.test(tail) && !finiteVerb.test(tail);
  }
  function anyToNo(text) {
    if (clauseBreak.test(text) || negativeWord.test(text) || finiteVerb.test(text)) return null;
    const matches = [...text.matchAll(/\bany(?:thing|one|body|where)?\b/gi)];
    if (matches.length !== 1) return null;
    const match = matches[0];
    const before = text.slice(0, match.index);
    const after = text.slice(match.index + match[0].length);
    if (/\bto +[a-z]/i.test(before)) return null;
    const key = match[0].toLowerCase();
    let trailing = after;
    if (key === "any") {
      // Require a noun after any. Stop before an apparent second predicate.
      const object = /^ (?:(?:good|bad|new|old|other|fresh|cheap|extra) )?(?!at\b|of\b|more\b|less\b|longer\b|better\b|worse\b|further\b)[a-z][a-z'-]*/i.exec(after);
      if (!object) return null;
      trailing = after.slice(object[0].length);
    }
    // An adjunct can follow the negative object. A clause such as "anyone
    // lived there" takes a different scope and is left alone.
    const adjunct = /^(?: else)?(?: (?:here|there|nearby|now|today|yesterday|tomorrow|recently|yet|outside|inside))*$/i;
    const prepositional = /^(?: else)? (?:at|about|after|around|before|by|during|for|from|in|near|of|on|to|under|with) (?:(?:a|the|my|your|his|her|our|their|this|these|those) )?[a-z][a-z'-]*$/i;
    if (!adjunct.test(trailing) && !prepositional.test(trailing)) return null;
    return before + (negWords[key] || "no") + after;
  }
  function questionText(sentence) {
    const habitMatch = habitQuestion.exec(sentence);
    if (habitMatch) {
      const [, auxiliary, subject, frequency, verb, tail] = habitMatch;
      if (thirdSingular.test(subject) === /^does$/i.test(auxiliary) && Object.hasOwn(verbs, verb.toLowerCase()) && safeHabitTail(tail)) {
        return {text: `Do ${subject} ${habitualMarker(frequency)} ${verbs[verb.toLowerCase()]}${tail}`, rule: "habitual"};
      }
    }
    const match = beQuestion.exec(sentence);
    if (!match) return null;
    const [, questionWord, auxiliary, subject, predicate] = match;
    if (/^it$/i.test(subject) || /^(?:IS|ARE)$/.test(auxiliary) || !agrees(subject, auxiliary)) return null;
    const prefix = questionWord ? `${questionWord} ${subject}` : subject[0].toUpperCase() + subject.slice(1);
    const upcoming = futureAction(predicate);
    if (upcoming) {
      return {text: `${prefix} ${upcoming.soon ? "finna" : "gon"} ${upcoming.action}`, rule: upcoming.soon ? "finna" : "future"};
    }
    if (!progressPredicate(predicate) && (!statePattern.test(predicate) || /^what$/i.test(questionWord || ""))) return null;
    return {text: `${prefix} ${predicate}`, rule: "copula"};
  }
  function translate(input) {
    const value = String(input).trim().replace(/\u2019/g,"'").replace(/\s+/g," ");
    if (!value || value.length > 240 || !/^[a-z][a-z '\-]*[.!?]?$/i.test(value)) return null;
    const punctuation = /[.!?]$/.test(value) ? value.slice(-1) : "";
    const sentence = punctuation ? value.slice(0,-1) : value;
    const result = (text,rule) => ({text:text+punctuation, rule, explanation:explanations[rule]});
    if (punctuation === "?") {
      const question = questionText(sentence);
      return question ? result(question.text, question.rule) : null;
    }
    let m = habitualBefore.exec(sentence);
    if (m && safeHabitTail(m[4])) {
      const verb = habitualVerb(m[1], m[3]);
      if (verb) return result(`${m[1]} ${habitualMarker(m[2])} ${verb}${m[4]}`, "habitual");
    }
    m = habitualAfter.exec(sentence);
    if (m && safeHabitTail(m[3])) {
      const verb = habitualVerb(m[1], m[2]);
      if (verb) return result(`${m[1]} be ${verb}${m[3]} ${m[4]}`, "habitual");
    }
    m = been.exec(sentence) || contractedBeen.exec(sentence);
    if (m && agrees(m[1], m[2]) && safeHabitTail(m[4]) && progressives.has(m[3].toLowerCase())) {
      return result(`${m[1]} BIN ${m[3]}${m[4]}`, "bin");
    }
    m = habitualProgressive.exec(sentence) || contractedHabitualProgressive.exec(sentence);
    if (m && agrees(m[1], m[2]) && safeHabitTail(m[5]) && progressives.has(m[4].toLowerCase())) {
      return result(`${m[1]} ${habitualMarker(m[3])} ${m[4]}${m[5]}`, "habitual");
    }
    m = habitualState.exec(sentence);
    if (m && agrees(m[1], m[2])) return result(`${m[1]} ${habitualMarker(m[3])} ${m[4]}`, "habitual");
    m = scheduledState.exec(sentence);
    if (m && agrees(m[1], m[2])) return result(`${m[1]} be ${m[3]} ${m[4]}`, "habitual");
    m = negative.exec(sentence);
    if (m && matchesNegative(m[1], m[2]) && negativeVerbs.has(m[4].toLowerCase())) {
      const [, subject, auxiliary, adverb, verb, tail] = m;
      const concord = anyToNo(tail);
      const ever = /^ever$/i.test(adverb || "");
      if (concord || (ever && safeHabitTail(tail) && !finiteVerb.test(tail) && !/\bany\w*\b/i.test(tail))) {
        const marker = negatedAuxiliaries[auxiliary.toLowerCase()] || auxiliary.toLowerCase();
        const emphasis = adverb ? ` ${ever ? "never" : adverb}` : "";
        return result(`${subject} ${marker}${emphasis} ${verb}${concord || tail}`, "negative");
      }
    }
    m = completed.exec(sentence) || contractedCompleted.exec(sentence);
    if (m && agrees(m[1], m[2]) && safeHabitTail(m[4])) return result(`${m[1]} done ${m[3]}${m[4]}`, "done");
    m = negativeBe.exec(sentence);
    if (m) {
      const [, subject, negation, predicate] = m;
      const auxiliary = negation.trim().replace(/(?:n't| not)$/i, "");
      if (agrees(subject, auxiliary) && (statePattern.test(predicate) || progressPredicate(predicate))) {
        const concord = anyToNo(predicate);
        return result(`${subject} ain't ${concord || predicate}`, concord ? "negative" : "aint");
      }
    }
    m = beClause.exec(sentence);
    if (m && agrees(m[1], m[2])) {
      const [, subject, auxiliary, predicate] = m;
      const upcoming = futureAction(predicate);
      if (upcoming?.soon) return result(`${subject} finna ${upcoming.action}`, "finna");
      if (upcoming) return result(`${/^i$/i.test(subject) ? "I'ma" : `${subject} gon`} ${upcoming.action}`, "future");
      // Keep emphasized BE, first-person am and impersonal it is explicit.
      if (!/^(i|it)$/i.test(subject) && !/\b(?:IS|ARE)\b/.test(auxiliary) && (statePattern.test(predicate) || progressPredicate(predicate))) {
        return result(`${subject} ${predicate}`, "copula");
      }
    }
    m = simplePresent.exec(sentence);
    if (m && thirdSingular.test(m[1]) && !clauseBreak.test(m[3]) && !negativeWord.test(m[3]) && !finiteVerb.test(m[3])) {
      const base = singularPresent.get(m[2].toLowerCase());
      if (base) return result(`${m[1]} ${base}${m[3]}`, "agreement");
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
  const title = el.querySelector("[data-bae-title]");
  const intro = el.querySelector("[data-bae-intro]");
  const label = el.querySelector("[data-bae-label]");
  const submit = el.querySelector("[data-bae-submit]");
  const resultTitle = el.querySelector("[data-bae-result-title]");
  const sourceIntro = el.querySelector("[data-bae-source-intro]");
  const sourceNames = ["habitual", "bin", "negative", "finna", "done", "copula", "future", "aint", "agreement"];
  const copy = {
    zh: {
      title: "英语 → BAE", intro: "在浏览器中把匹配的英语句子转换成非裔美国英语（BAE）表达。",
      label: "英文句子", submit: "转换为 BAE", result: "转换结果", sources: "了解更多：",
      empty: "请先输入句子。", noMatch: "未匹配到支持的句式，请尝试其他句子。",
      names: ["习惯性 be", "强调 BIN", "否定一致", "finna", "完成体 done", "零系词", "将来时 gon / I'ma", "否定词 ain't", "动词原形"],
      rules: {habitual: "习惯性 be 表示经常发生的动作或出现的状态。", bin: "强调的 BIN 表示动作或状态从很久以前持续至今。", negative: "否定一致使用多个否定标记表达一次否定。", finna: "finna 可以表示即将发生的动作。", done: "完成体 done 表示动作已经完成，也可传达强调或惊讶。", copula: "在部分现在时句式中，可以省略 be 的形式。", future: "gon 和 I'ma 可以表示将来的动作或计划。", aint: "ain't 可以表达现在时的否定。", agreement: "在 BAE 中，部分现在时句子的第三人称单数动词可用原形。"},
    },
    en: {
      title: "English → BAE", intro: "Convert English sentences using supported Black American English patterns. Your text stays in this browser.",
      label: "English sentence", submit: "Convert to BAE", result: "Result", sources: "Read more: ",
      empty: "Type a sentence first.", noMatch: "No matching pattern. Try another sentence.",
      names: ["Habitual be", "stressed BIN", "negative concord", "finna", "perfective done", "null copula", "future gon / I'ma", "negative ain't", "base verb form"],
      rules: explanations,
    },
    es: {
      title: "Inglés → BAE", intro: "Convierte oraciones inglesas con los patrones de inglés afroamericano disponibles. Tu texto permanece en este navegador.",
      label: "Oración en inglés", submit: "Convertir a BAE", result: "Resultado", sources: "Más información: ",
      empty: "Escribe una oración primero.", noMatch: "No se encontró un patrón compatible. Prueba otra oración.",
      names: ["be habitual", "BIN acentuado", "concordancia negativa", "finna", "done perfectivo", "cópula nula", "futuro con gon / I'ma", "negación con ain't", "forma base del verbo"],
      rules: {habitual: "El be habitual indica una acción o un estado que ocurre con frecuencia.", bin: "BIN acentuado indica una acción o estado que empezó hace mucho y continúa.", negative: "La concordancia negativa usa varios marcadores para una sola negación.", finna: "Finna puede indicar una acción en el futuro inmediato.", done: "El done perfectivo indica una acción terminada y puede expresar énfasis o sorpresa.", copula: "En algunos contextos del presente se puede omitir la forma de be.", future: "Gon e I'ma pueden marcar una acción o un plan futuro.", aint: "Ain't puede expresar la negación en presente.", agreement: "En BAE, un verbo en presente puede usar su forma base con un sujeto de tercera persona singular."},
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
