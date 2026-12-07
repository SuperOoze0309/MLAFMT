import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../../static/converter-page.js", import.meta.url), "utf8");

function setup({ recognize } = {}) {
  const calls = [], events = new Map();
  const element = () => ({ hidden: false, setAttribute() {}, addEventListener() {}, querySelector() { return null; } });
  const elements = new Map(["document-converter-mount", "converter-page-error", "converter-update-mount", "lang-zh", "lang-en", "lang-es"].map(id => [id, element()]));
  const document = { documentElement: {}, getElementById: id => elements.get(id) || null, querySelectorAll: () => [], querySelector: () => null };
  let convert;
  const window = {
    document, addEventListener: (name, callback) => events.set(name, callback),
    MLAFMTTransport: { create: () => ({ kind: "browser", onStage() {}, generate: async request => { calls.push(request); return {blob:new Blob(["word"]),name:"scan.docx",conversionWarnings:[]}; }, checkFile: async () => {}, dispose() {} }) },
    FormCapyDocumentConverter: { create: options => { convert = options.convert; return {setLocale() {},state: () => ({busy:false})}; } },
    FormCapyLocalOffice: { convert: async () => { throw new Error("office not expected"); } },
    ...(recognize ? {FormCapyOCR: {recognizePdf: recognize}} : {}),
  };
  vm.runInNewContext(source, {window, document, navigator:{language:"en"}, localStorage:{getItem: () => null}, Blob, File: class extends Blob {}, console});
  return { convert, calls, events };
}

test("the host invokes OCR only on explicit request and forwards its pages to the local converter", async () => {
  const ocrCalls = [];
  const ui = setup({recognize: async request => { ocrCalls.push(request); request.onStage("ocr_recognizing"); return {"2":"recognized"}; }});
  const file = {name:"scan.pdf"}, signal = new AbortController().signal;
  const stages = [];
  await ui.convert({file, targetFormat:"docx", signal, onStage: stage => stages.push(stage), ocrLanguage:null});
  assert.equal(ocrCalls.length, 0);
  assert.equal("ocr_pages" in ui.calls[0].request, false);
  await ui.convert({file, targetFormat:"docx", signal, onStage: stage => stages.push(stage), ocrLanguage:"eng+chi_sim"});
  assert.equal(ocrCalls.length, 1);
  assert.equal(ocrCalls[0].file, file);
  assert.equal(ocrCalls[0].language, "eng+chi_sim");
  assert.equal(ui.calls[1].request.ocr_pages["2"], "recognized");
  assert.ok(stages.includes("ocr_recognizing"));
});

test("an unavailable or cancelled OCR does not continue to create an output", async () => {
  const missing = setup();
  await assert.rejects(missing.convert({file:{name:"scan.pdf"},targetFormat:"docx",ocrLanguage:"eng"}), error => error.code === "ocr_unavailable");
  assert.equal(missing.calls.length, 0);
  const controller = new AbortController();
  const cancelled = setup({recognize: async () => { controller.abort(); return {"1":"late"}; }});
  await assert.rejects(cancelled.convert({file:{name:"scan.pdf"},targetFormat:"docx",signal:controller.signal,ocrLanguage:"eng"}), error => error.code === "cancelled");
  assert.equal(cancelled.calls.length, 0);
});
