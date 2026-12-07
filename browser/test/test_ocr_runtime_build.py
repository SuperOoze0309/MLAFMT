"""OCR archives are pinned, bounded and excluded from the initial app cache."""
import base64
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import sys
import tarfile

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
try:
    import prepare_ocr_runtime as ocr
    spec = importlib.util.spec_from_file_location("ocr_build_test", ROOT / "scripts" / "build_browser_static.py")
    builder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(builder)
finally:
    sys.path.remove(str(ROOT / "scripts"))


def _archive(payload):
    blob = io.BytesIO()
    with tarfile.open(fileobj=blob, mode="w:gz") as out:
        info = tarfile.TarInfo("package/file.bin")
        info.size = len(payload)
        out.addfile(info, io.BytesIO(payload))
    return blob.getvalue()


@pytest.fixture
def source(tmp_path, monkeypatch):
    payload = b"asset under test"
    archive = _archive(payload)
    cache = tmp_path / "cache"
    cache.mkdir()
    (cache / "mock.tgz").write_bytes(archive)
    spec = {"version": 1, "sources": [{
        "filename": "mock.tgz", "url": "https://example.invalid/mock.tgz",
        "sha512_base64": base64.b64encode(hashlib.sha512(archive).digest()).decode(),
        "members": [{"member": "package/file.bin", "path": "lang/test.gz", "size": len(payload), "sha256": hashlib.sha256(payload).hexdigest()}],
    }]}
    manifest = tmp_path / "manifest.json"
    manifest.write_text(json.dumps(spec), encoding="utf-8")
    monkeypatch.setattr(ocr, "CACHE", cache)
    monkeypatch.setattr(ocr, "SPEC", manifest)
    out = tmp_path / "out"
    (out / "static").mkdir(parents=True)
    return spec, manifest, cache, out, payload


def test_assets_are_verified_and_not_precached(source):
    spec, manifest, cache, out, payload = source
    result = ocr.prepare(out)
    assert (out / "runtime/ocr/lang/test.gz").read_bytes() == payload
    assert result["assets"]["lang/test.gz"]["sha256"] == hashlib.sha256(payload).hexdigest()
    assert "FormCapyOCRCatalog" in (out / "static/ocr-catalog.js").read_text(encoding="utf-8")
    paths = builder.precache_paths([{"path": "index.html"}, {"path": "static/ocr-catalog.js"}, {"path": "runtime/ocr/lang/test.gz"}])
    assert paths == ["./", "./static/ocr-catalog.js"]


def test_rejects_wrong_member_digest_or_unsafe_output(source):
    spec, manifest, cache, out, payload = source
    spec["sources"][0]["members"][0]["sha256"] = "0" * 64
    manifest.write_text(json.dumps(spec), encoding="utf-8")
    with pytest.raises(ValueError, match="integrity"):
        ocr.prepare(out)
    spec["sources"][0]["members"][0]["path"] = "../escape"
    manifest.write_text(json.dumps(spec), encoding="utf-8")
    with pytest.raises(ValueError, match="unsafe"):
        ocr.prepare(out)


def test_rejects_corrupted_archive_before_extracting(source, monkeypatch):
    spec, manifest, cache, out, payload = source
    (cache / "mock.tgz").write_bytes(b"corrupted")
    def no_network(*args, **kwargs):
        raise RuntimeError("network refused")
    monkeypatch.setattr(ocr.urllib.request, "urlopen", no_network)
    with pytest.raises(RuntimeError, match="network refused"):
        ocr.prepare(out)
    assert not (out / "runtime/ocr/lang/test.gz").exists()
