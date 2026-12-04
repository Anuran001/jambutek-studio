"""Copy the DSP translation units and their upstream include closure, preserving notices."""
from pathlib import Path
import re
import shutil
import sys

root = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / "vendor" / "eurorack"
pending = []
for name in ("plaits", "beads", "warps"):
    pending.extend((root / name / "dsp").rglob("*.cc"))
    pending.append(root / name / "resources.cc")
for name in ("stmlib/dsp","stmlib/utils"):
    pending.extend((root / name).glob("*.cc"))
seen = set()
while pending:
    file = pending.pop()
    if file in seen:
        continue
    seen.add(file)
    dest = out / file.relative_to(root)
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(file, dest)
    for name in re.findall(r'^\s*#\s*include\s*"([^"]+)"', file.read_text(errors="replace"), re.M):
        for candidate in (root / name, file.parent / name):
            if candidate.is_file():
                pending.append(candidate)
                break
print(len(seen), "DSP files copied")

