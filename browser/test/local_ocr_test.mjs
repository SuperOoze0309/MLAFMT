import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { webcrypto } from "node:crypto";
import { gunzipSync } from "node:zlib";

const source = fs.readFileSync(new URL("../../static/local-ocr.js", import.meta.url), "utf8")
  .replace('await import(objectURL(pdfMain, "text/javascript"))', 'await root.testPdfImport(objectURL(pdfMain, "text/javascript"))')
  .replace('Object.freeze({recognizePdf})', 'Object.freeze({recognizePdf, patchWorkerScript})');
const workerPattern = 'a.map((function(t){return"string"==typeof t?t:t.data})).join("+")';
const wait = () => new Promise(resolve => setTimeout(resolve, 0));
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

async function setup({ scan = true, init, recognize, corrupt = "", corruptCache = "" } = {}) {
  const paths = ["pdfjs/pdf.mjs", "pdfjs/pdf.worker.mjs", "tesseract/tesseract.min.js", "tesseract/worker.min.js", "core/tesseract-core-lstm.wasm.js", "lang/eng.traineddata.gz", "lang/chi_sim.traineddata.gz"];
  const payloads = Object.fromEntries(paths.map(path => [path, new TextEncoder().encode(`fixture:${path}`)]));
  payloads["tesseract/worker.min.js"] = new TextEncoder().encode(`fixture:${workerPattern}`);
  const assets = {};
  for (const [name, bytes] of Object.entries(payloads)) assets[name] = {size: bytes.length, sha256: Buffer.from(await webcrypto.subtle.digest("SHA-256", bytes)).toString("hex")};
  const fetched = [], stages = [], revoke = [];
  let terminated = 0, recognized = 0, startRecognition = false;
  const page = number => ({
    getTextContent: async () => ({items: number === 1 ? [{str:"Existing text"}] : []}),
    getViewport: ({scale}) => ({width:600 * scale,height:800 * scale}),
    render: () => ({promise:Promise.resolve(), cancel(){}}), cleanup(){},
  });
  const doc = {numPages:scan ? 2 : 1, getPage:async n => page(n), destroy:async () => {}};
  const pdfjs = {GlobalWorkerOptions:{}, getDocument:()=>({promise:Promise.resolve(doc),destroy:async()=>{}})};
  const actualWorker = {recognize:async () => { recognized++; startRecognition = true; return recognize ? recognize() : {data:{text:"识别 text"}}; }, terminate:async()=>{ terminated++; }};
  const window = {
    FormCapyOCRCatalog:{assets}, Blob, Response, crypto:webcrypto, location:{origin:"https://local.test"},
    URL:Object.assign(URL, {createObjectURL:()=>`blob:https://local.test/${Math.random()}`,revokeObjectURL:url=>revoke.push(url)}),
    testPdfImport:async()=>pdfjs,
    fetch:async (url, options)=>{
      assert.equal(options.method,"GET"); assert.equal(new URL(url).origin,"https://local.test");
      const key=new URL(url).pathname.replace(/^\/runtime\/ocr\//,""); fetched.push(key);
      const data = key === corrupt ? new Uint8Array(payloads[key].length) : payloads[key];
      return new Response(data,{status:200});
    },
    document:{baseURI:"https://local.test/converter.html", head:{append(script){
      window.Tesseract={createWorker:()=> init ? init.promise : Promise.resolve(actualWorker)};
      queueMicrotask(()=>script.onload());
    }}, createElement(tag){
      if(tag==="script") return {remove(){}};
      assert.equal(tag,"canvas"); return {width:0,height:0,getContext:()=>({}),toBlob:callback=>callback(new Blob(["image"]))};
    }},
  };
  if (corruptCache) window.caches = {open:async()=>({
    match:async url=>new URL(url).pathname.endsWith(corruptCache) ? new Response(new Uint8Array(payloads[corruptCache].length)) : null,
    delete:async()=>true, put:async()=>{},
  })};
  vm.runInNewContext(source,{window,URL,Blob,Response,Uint8Array,Array,Number,Math,Error,Object,Promise,RegExp,TextEncoder,TextDecoder});
  const file={name:"test.pdf",size:8,arrayBuffer:async()=>new Uint8Array([1,2]).buffer};
  return {run:(options={})=>window.FormCapyOCR.recognizePdf({file,language:"eng",onStage:s=>stages.push(s),...options}),patch:window.FormCapyOCR.patchWorkerScript,fetched,stages,revoke,actualWorker, state:()=>({terminated,recognized,startRecognition})};
}

test("Tesseract patch changes exactly one language identifier and fails closed", async()=>{
  const u=await setup(), encode=new TextEncoder(), decode=new TextDecoder();
  assert.equal(decode.decode(u.patch(encode.encode(workerPattern))),workerPattern.replace("t.data", "t.code"));
  assert.throws(()=>u.patch(encode.encode("different version")),e=>e.code==="ocr_unavailable");
  assert.throws(()=>u.patch(encode.encode(workerPattern+workerPattern)),e=>e.code==="ocr_unavailable");
});

test("patch matches pinned original Tesseract 6.0.1 worker", async t=>{
  const cache=new URL("../.cache/ocr/tesseract.js-6.0.1.tgz",import.meta.url);
  if (!fs.existsSync(cache)) return t.skip("Pinned upstream archive is not cached");
  const tar=gunzipSync(fs.readFileSync(cache)); let worker=null;
  for(let offset=0; offset<tar.length;) {
    const header=tar.subarray(offset,offset+512), name=header.subarray(0,100).toString().replace(/\0.*$/,"");
    const size=parseInt(header.subarray(124,136).toString().replace(/\0.*$/,"").trim() || "0",8);
    if(name==="package/dist/worker.min.js") { worker=tar.subarray(offset+512,offset+512+size); break; }
    if(!name) break;
    offset+=512+Math.ceil(size/512)*512;
  }
  assert.ok(worker,"Pinned archive contains the upstream worker");
  const u=await setup(); const original=worker.toString(), patched=new TextDecoder().decode(u.patch(worker));
  assert.equal(patched,original.replace(workerPattern,workerPattern.replace("t.data", "t.code")));
  assert.notEqual(original,patched);
});

test("text-only PDF does not load OCR assets", async()=>{
  const u=await setup({scan:false});
  assert.deepEqual(Object.keys(await u.run()),[]);
  assert.deepEqual(u.fetched,["pdfjs/pdf.mjs","pdfjs/pdf.worker.mjs"]);
});

test("mixed PDF uses OCR only on scan pages and only same-origin GET assets", async()=>{
  const u=await setup();
  const result=await u.run({language:"eng+chi_sim"});
  assert.equal(result["2"],"识别 text"); assert.deepEqual(Object.keys(result),["2"]);
  assert.equal(u.state().recognized,1); assert.equal(u.state().terminated,1);
  assert.ok(u.fetched.includes("lang/eng.traineddata.gz"));
  assert.ok(u.fetched.includes("lang/chi_sim.traineddata.gz"));
  assert.ok(u.stages.includes("ocr_loading") && u.stages.includes("ocr_recognizing"));
  assert.equal(u.revoke.length,5);
});

test("rejects modified OCR assets before loading a script", async()=>{
  const u=await setup({corrupt:"tesseract/tesseract.min.js"});
  await assert.rejects(u.run(),e=>e.code==="ocr_unavailable");
  assert.equal(u.state().recognized,0);
});

test("discarding a corrupt cache entry falls back to a verified same-origin asset", async()=>{
  const u=await setup({corruptCache:"pdfjs/pdf.mjs"});
  assert.equal((await u.run())["2"],"识别 text");
  assert.ok(u.fetched.includes("pdfjs/pdf.mjs"));
});

test("cancel during worker initialization returns immediately and terminates late worker", async()=>{
  const init=deferred(), u=await setup({init}), controller=new AbortController();
  const run=u.run({signal:controller.signal});
  while(!u.fetched.includes("lang/eng.traineddata.gz")) await wait();
  await wait(); controller.abort();
  await assert.rejects(run,e=>e.code==="cancelled");
  init.resolve(u.actualWorker); await wait();
  assert.equal(u.state().terminated,1);
});

test("cancel during stalled OCR returns immediately and terminates the worker", async()=>{
  const gate=deferred(), u=await setup({recognize:()=>gate.promise}), controller=new AbortController();
  const run=u.run({signal:controller.signal});
  while(!u.state().startRecognition) await wait();
  controller.abort();
  await assert.rejects(run,e=>e.code==="cancelled");
  assert.ok(u.state().terminated >= 1);
  gate.resolve({data:{text:"late"}});
});
