"""Build a small, auditable extension archive from manifest-listed files only."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]


def main():
    manifest = json.loads((ROOT / "manifest.json").read_text())
    files = {"manifest.json"}
    for script in manifest.get("content_scripts", []):
        files.update(script.get("js", []))
        files.update(script.get("css", []))
    files.update(manifest.get("icons", {}).values())
    action = manifest.get("action", {})
    icon = action.get("default_icon", {})
    files.update(icon.values() if isinstance(icon, dict) else [icon])
    if action.get("default_popup"):
        files.add(action["default_popup"])
    for name in files:
        path = (ROOT / name).resolve()
        if not path.is_relative_to(ROOT) or not path.is_file():
            raise SystemExit(f"Missing or unsafe extension file: {name}")
    output = ROOT / "dist" / f"kiwoun-{manifest['version']}.zip"
    output.parent.mkdir(exist_ok=True)
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        for name in sorted(files):
            archive.write(ROOT / name, name)
    print(f"{output.relative_to(ROOT)} ({output.stat().st_size} bytes; {len(files)} files)")


if __name__ == "__main__":
    main()
