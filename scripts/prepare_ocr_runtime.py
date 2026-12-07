"""Prepare the pinned, on-demand browser OCR assets without installing npm packages.

Archives are verified against npm's pinned SHA-512 before reading individual
members. Each extracted member is additionally size and SHA-256 checked.
No arbitrary archive path is ever extracted to the filesystem.
"""
from __future__ import annotations

import base64
import hashlib
import json
import tarfile
import urllib.request
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
SPEC = ROOT / "browser" / "ocr-runtime.json"
CACHE = ROOT / "browser" / ".cache" / "ocr"
BUNDLED_DEPENDENCY_LICENSES = ROOT / "browser" / "ocr-dependency-licenses.txt"


def _read_verified_archive(source: dict, refresh: bool) -> Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    name = source["filename"]
    if Path(name).name != name or not name.endswith(".tgz"):
        raise ValueError("invalid OCR archive filename")
    path = CACHE / name
    def valid(candidate: Path) -> bool:
        if not candidate.is_file():
            return False
        digest = hashlib.sha512(candidate.read_bytes()).digest()
        return base64.b64encode(digest).decode("ascii") == source["sha512_base64"]
    if refresh or not valid(path):
        temporary = path.with_name(path.name + ".part")
        try:
            request = urllib.request.Request(source["url"], headers={"User-Agent": "FormCapy-OCR-build/1"})
            with urllib.request.urlopen(request, timeout=180) as response, temporary.open("wb") as dest:
                while chunk := response.read(1024 * 1024):
                    dest.write(chunk)
            if not valid(temporary):
                raise ValueError(f"OCR archive integrity mismatch: {name}")
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)
    if not valid(path):
        raise ValueError(f"OCR archive integrity mismatch: {name}")
    return path


def prepare(out: Path, *, refresh: bool = False) -> dict:
    spec = json.loads(SPEC.read_text(encoding="utf-8"))
    if spec.get("version") != 1:
        raise ValueError("unknown OCR manifest version")
    assets: dict[str, dict] = {}
    seen: set[str] = set()
    for source in spec["sources"]:
        archive_path = _read_verified_archive(source, refresh)
        with tarfile.open(archive_path, "r:gz") as archive:
            members = archive.getmembers()
            names = [entry.name for entry in members]
            for entry in source["members"]:
                name, relative = entry["member"], entry["path"]
                if names.count(name) != 1:
                    raise ValueError(f"missing or duplicate OCR member: {name}")
                path = PurePosixPath(relative.removeprefix("@license/"))
                if path.is_absolute() or not path.parts or any(p in ("", ".", "..") for p in path.parts):
                    raise ValueError("unsafe OCR output path")
                if relative in seen:
                    raise ValueError("duplicate OCR output path")
                seen.add(relative)
                tarinfo = archive.getmember(name)
                if not tarinfo.isfile() or tarinfo.size != entry["size"]:
                    raise ValueError(f"unexpected OCR member type or size: {name}")
                stream = archive.extractfile(tarinfo)
                if stream is None:
                    raise ValueError(f"unreadable OCR archive member: {name}")
                data = stream.read(entry["size"] + 1)
                if len(data) != entry["size"] or hashlib.sha256(data).hexdigest() != entry["sha256"]:
                    raise ValueError(f"OCR member integrity mismatch: {name}")
                if relative.startswith("@license/"):
                    destination = out / "licenses" / "ocr" / Path(*path.parts)
                else:
                    destination = out / "runtime" / "ocr" / Path(*path.parts)
                    assets[relative] = {"size": entry["size"], "sha256": entry["sha256"]}
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(data)
    catalog = {"version": 1, "assets": assets}
    js = "/* Pinned OCR resource metadata. Assets load only when OCR is requested. */\n"
    js += "window.FormCapyOCRCatalog = Object.freeze(" + json.dumps(catalog, ensure_ascii=True, separators=(",", ":")) + ");\n"
    (out / "static" / "ocr-catalog.js").write_text(js, encoding="utf-8")
    notice = out / "licenses" / "ocr" / "README.txt"
    notice.parent.mkdir(parents=True, exist_ok=True)
    dependency_licenses = BUNDLED_DEPENDENCY_LICENSES.read_bytes()
    notice.with_name("DEPENDENCY-LICENSES.txt").write_bytes(dependency_licenses)
    notice.write_text(
        "On-demand OCR assets\n\n"
        "Tesseract.js 6.0.1, Project Naptha and contributors Kevin Kwok, Guillermo Webster, Jerome Wu: https://github.com/naptha/tesseract.js (Apache-2.0).\n"
        "FormCapy verifies the original worker and applies one in-memory compatibility patch to initialize language objects by code instead of data; the stored original upstream file is unmodified.\n"
        "Tesseract.js-core 6.0.0: https://github.com/naptha/tesseract.js-core (Apache-2.0).\n"
        "Tesseract OCR engine: https://github.com/tesseract-ocr/tesseract (Apache-2.0).\n"
        "PDF.js 4.10.38, Mozilla and contributors: https://github.com/mozilla/pdf.js (Apache-2.0).\n"
        "English and Simplified Chinese model packages: https://github.com/naptha/tessdata ; package metadata declares MIT, upstream training data Apache-2.0: https://github.com/tesseract-ocr/tessdata_best .\n"
        "Original package license files, the bundled JavaScript notices and dependency license texts are provided alongside this notice.\n",
        encoding="utf-8",
    )
    return catalog
