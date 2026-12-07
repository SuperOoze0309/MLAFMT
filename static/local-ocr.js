/* Optional OCR for local PDF conversion. No document bytes are requested or sent. */
(function (root) {
  "use strict";
  const MAX_PAGES = 200, MAX_PIXELS = 4000000, MAX_DIMENSION = 4096;
  const MAX_TEXT = 2000000, MAX_ASSET = 32 * 1024 * 1024;
  const CACHE = "formcapyocr-v1";
  const cancel = () => Object.assign(new Error("cancelled"), { code: "cancelled" });
  const fail = code => Object.assign(new Error(code), { code });
  function check(signal) { if (signal?.aborted) throw cancel(); }
  function abortable(work, signal, late) {
    check(signal);
    if (!signal) return work;
    return new Promise((resolve, reject) => {
      let aborted = false;
      const stop = () => { aborted = true; reject(cancel()); };
      signal.addEventListener("abort", stop, {once:true});
      Promise.resolve(work).then(value => {
        signal.removeEventListener("abort", stop);
        if (aborted) { try { late?.(value); } catch (_) {} }
        else resolve(value);
      }, error => { signal.removeEventListener("abort", stop); if (!aborted) reject(error); });
      if (signal.aborted) stop();
    });
  }
  function hex(data) { return Array.from(new Uint8Array(data), value => value.toString(16).padStart(2, "0")).join(""); }
  function absolute(name) {
    const base = new URL("runtime/ocr/", root.document.baseURI);
    const url = new URL(name, base);
    if (url.origin !== root.location.origin || !url.href.startsWith(base.href) || url.search || url.hash) throw fail("ocr_unavailable");
    return url.href;
  }
  async function readBounded(response, size, signal) {
    if (!response || !response.ok || response.redirected || response.type === "opaque" || !response.body?.getReader) throw fail("ocr_unavailable");
    const reader = response.body.getReader(), chunks = [];
    let total = 0;
    try {
      while (true) {
        check(signal);
        const {done, value} = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > size) throw fail("ocr_unavailable");
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    if (total !== size) throw fail("ocr_unavailable");
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return bytes;
  }
  async function asset(name, signal) {
    check(signal);
    const entry = root.FormCapyOCRCatalog?.assets?.[name];
    if (!entry || !Number.isInteger(entry.size) || entry.size < 1 || entry.size > MAX_ASSET || !/^[a-f0-9]{64}$/.test(entry.sha256)) throw fail("ocr_unavailable");
    const url = absolute(name);
    let cache = null, response = null;
    try { cache = await root.caches?.open(CACHE); response = await cache?.match(url); } catch (_) { cache = null; }
    async function verified(candidate) {
      const bytes = await readBounded(candidate, entry.size, signal);
      check(signal);
      if (hex(await root.crypto.subtle.digest("SHA-256", bytes)) !== entry.sha256) throw fail("ocr_unavailable");
      return bytes;
    }
    if (response) {
      try { return await verified(response); }
      catch (error) { check(signal); try { await cache?.delete(url); } catch (_) {} }
    }
    try {
      response = await root.fetch(url, {method: "GET", credentials: "same-origin", redirect: "error", signal});
      const bytes = await verified(response);
      if (cache) { try { await cache.put(url, new Response(bytes)); } catch (_) {} }
      return bytes;
    } catch (error) { check(signal); throw fail("ocr_unavailable"); }
  }
  function blobURL(bytes, type) { return root.URL.createObjectURL(new root.Blob([bytes], {type})); }
  function patchWorkerScript(bytes) {
    // Tesseract.js 6.0.1 loads {code,data} correctly, but its initialize step
    // mistakenly joins `data` instead of `code`. Make one pinned, fail-closed
    // correction only after the original worker passed its SHA-256 check.
    const original = new TextDecoder("utf-8", {fatal:true}).decode(bytes);
    const before = 'a.map((function(t){return"string"==typeof t?t:t.data})).join("+")';
    const after = 'a.map((function(t){return"string"==typeof t?t:t.code})).join("+")';
    const index = original.indexOf(before);
    if (index < 0 || original.indexOf(before, index + before.length) !== -1) throw fail("ocr_unavailable");
    return new TextEncoder().encode(original.slice(0, index) + after + original.slice(index + before.length));
  }
  async function loadScript(url, signal) {
    check(signal);
    await new Promise((resolve, reject) => {
      const script = root.document.createElement("script");
      const abort = () => { script.remove(); reject(cancel()); };
      signal?.addEventListener("abort", abort, {once:true});
      script.onload = () => { signal?.removeEventListener("abort", abort); script.remove(); resolve(); };
      script.onerror = () => { signal?.removeEventListener("abort", abort); script.remove(); reject(fail("ocr_unavailable")); };
      script.src = url;
      root.document.head.append(script);
    });
    check(signal);
    if (!root.Tesseract?.createWorker) throw fail("ocr_unavailable");
  }
  async function asBlob(canvas) {
    return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(fail("ocr_failed")), "image/png"));
  }
  async function recognizePdf({file, language, signal, onStage}) {
    if (!["eng", "chi_sim", "eng+chi_sim"].includes(language) || !file || typeof file.arrayBuffer !== "function" || file.size <= 0 || file.size > 20 * 1024 * 1024) throw fail("invalid_options");
    const stage = text => { if (!signal?.aborted && typeof onStage === "function") onStage(text); };
    const urls = [], objectURL = (bytes, type) => { const url = blobURL(bytes, type); urls.push(url); return url; };
    let doc = null, worker = null, renderTask = null, loadingTask = null;
    const abort = () => {
      try { renderTask?.cancel(); } catch (_) {}
      try { loadingTask?.destroy()?.catch?.(() => {}); } catch (_) {}
      try { worker?.terminate()?.catch?.(() => {}); } catch (_) {}
    };
    signal?.addEventListener("abort", abort, {once:true});
    try {
      check(signal); stage("ocr_loading");
      const pdfMain = await asset("pdfjs/pdf.mjs", signal);
      const pdfWorker = await asset("pdfjs/pdf.worker.mjs", signal);
      const pdfjs = await import(objectURL(pdfMain, "text/javascript"));
      pdfjs.GlobalWorkerOptions.workerSrc = objectURL(pdfWorker, "text/javascript");
      check(signal);
      const bytes = await abortable(file.arrayBuffer(), signal);
      check(signal);
      loadingTask = pdfjs.getDocument({data: bytes, isEvalSupported:false, disableAutoFetch:true, disableStream:true, useWorkerFetch:false});
      doc = await abortable(loadingTask.promise, signal, result => result?.destroy?.());
      check(signal);
      if (!Number.isInteger(doc.numPages) || doc.numPages < 1 || doc.numPages > MAX_PAGES) throw fail("pdf_page_limit");
      const emptyPages = [];
      for (let pageNo = 1; pageNo <= doc.numPages; pageNo++) {
        check(signal);
        const page = await abortable(doc.getPage(pageNo), signal);
        const content = await abortable(page.getTextContent(), signal);
        if (!content.items.some(item => typeof item.str === "string" && item.str.trim())) emptyPages.push(pageNo);
        page.cleanup();
      }
      if (!emptyPages.length) return {};
      stage("ocr_loading");
      const main = await asset("tesseract/tesseract.min.js", signal);
      const workerScript = patchWorkerScript(await asset("tesseract/worker.min.js", signal));
      const core = await asset("core/tesseract-core-lstm.wasm.js", signal);
      const languages = [];
      for (const code of language.split("+")) languages.push({code, data: await asset(`lang/${code}.traineddata.gz`, signal)});
      const mainURL = objectURL(main, "text/javascript");
      const workerURL = objectURL(workerScript, "text/javascript");
      const coreURL = objectURL(core, "text/javascript") + "#core.js";
      await loadScript(mainURL, signal);
      check(signal);
      worker = await abortable(root.Tesseract.createWorker(languages, 1, {workerPath:workerURL, corePath:coreURL, workerBlobURL:false, cacheMethod:"none", logger: () => stage("ocr_recognizing")}), signal, result => result?.terminate?.());
      check(signal);
      const results = {};
      let textTotal = 0;
      for (const pageNo of emptyPages) {
        check(signal); stage("ocr_recognizing");
        const page = await abortable(doc.getPage(pageNo), signal);
        const natural = page.getViewport({scale:1});
        const width = natural.width, height = natural.height;
        if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || width > 20000 || height > 20000) throw fail("pdf_content_limit");
        const scale = Math.min(2, MAX_DIMENSION / width, MAX_DIMENSION / height, Math.sqrt(MAX_PIXELS / (width * height)));
        const viewport = page.getViewport({scale});
        const canvas = root.document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(viewport.width)); canvas.height = Math.max(1, Math.floor(viewport.height));
        try {
          const context = canvas.getContext("2d", {alpha:false});
          if (!context) throw fail("ocr_failed");
          renderTask = page.render({canvasContext:context, viewport});
          await abortable(renderTask.promise, signal);
          renderTask = null;
          check(signal);
          const image = await abortable(asBlob(canvas), signal);
          check(signal);
          const output = await abortable(worker.recognize(image), signal);
          check(signal);
          const text = typeof output?.data?.text === "string" ? output.data.text : "";
          textTotal += text.length;
          if (textTotal > MAX_TEXT) throw fail("pdf_content_limit");
          if (text.trim()) results[String(pageNo)] = text;
        } finally { canvas.width = canvas.height = 0; page.cleanup(); }
      }
      return results;
    } catch (error) {
      check(signal);
      if (error?.code) throw error;
      if (error?.name === "PasswordException") throw fail("encrypted_document");
      if (error?.name === "InvalidPDFException") throw fail("bad_pdf");
      throw fail("ocr_failed");
    } finally {
      signal?.removeEventListener("abort", abort);
      if (worker) { try { await worker.terminate(); } catch (_) {} }
      if (doc) { try { await doc.destroy(); } catch (_) {} }
      else if (loadingTask) { try { await loadingTask.destroy(); } catch (_) {} }
      for (const url of urls) root.URL.revokeObjectURL(url);
    }
  }
  root.FormCapyOCR = Object.freeze({recognizePdf});
})(window);
