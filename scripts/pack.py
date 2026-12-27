"""Build the store-only .piplug format accepted by PI-Desktop."""
from pathlib import Path
import hashlib
import json
import zipfile

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
files = ["manifest.json", "main.mjs", "renderer/index.mjs", "renderer/core.mjs", "renderer/probe.mjs", "renderer/timestamp.mjs", "renderer/row-cache.mjs", "renderer/render-memo.mjs", "renderer/history-equality.mjs", "README.md", "CHANGELOG.md", "VALIDATION.md"]
assert manifest["schemaVersion"] == 1
assert manifest["permissions"] == ["renderer.extension"]
assert manifest["main"] in files and manifest["renderer"] in files
assert all((root / file).is_file() for file in files)
out = root / "dist" / f"{manifest['id']}-{manifest['version']}.piplug"
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_STORED) as archive:
    for file in files:
        info = zipfile.ZipInfo(file, date_time=(2026, 12, 9, 0, 0, 0))
        archive.writestr(info, (root / file).read_bytes())
with zipfile.ZipFile(out) as archive:
    assert archive.testzip() is None
    assert archive.namelist() == files
    assert all(info.compress_type == zipfile.ZIP_STORED for info in archive.infolist())
    assert json.loads(archive.read("manifest.json")) == manifest
checksum = hashlib.sha256(out.read_bytes()).hexdigest()
(out.parent / (out.name + ".sha256")).write_text(checksum + "  " + out.name + "\n", encoding="utf-8")
print(json.dumps({"package": str(out), "bytes": out.stat().st_size, "files": len(files), "sha256": checksum}, ensure_ascii=False))
