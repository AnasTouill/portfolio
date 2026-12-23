"""Write the smaller responsive copies the site loads (`name.480.webp`, `name.1280.webp`).

Run after adding or replacing a picture:  python scripts/image-sizes.py
Needs ffmpeg on PATH. Keep the widths in sync with VARIANTS in src/lib/images.ts.
"""
import shutil
import subprocess
from pathlib import Path

IMG = Path(__file__).resolve().parent.parent / "public" / "img"
# portrait.480.webp is written together with the relit portrait (it keeps the alpha channel)
JOBS = [("projects/*.webp", [480, 1280]), ("cert-*.jpg", [480, 900]), ("ain-mizu-cover.webp", [640])]

ff = shutil.which("ffmpeg")
if not ff:
    raise SystemExit("ffmpeg not found on PATH")

for pattern, widths in JOBS:
    for src in sorted(IMG.glob(pattern)):
        if src.stem.split(".")[-1].isdigit():
            continue  # a variant itself
        for w in widths:
            out = src.with_name(f"{src.stem}.{w}.webp")
            if out.exists() and out.stat().st_mtime >= src.stat().st_mtime:
                continue
            subprocess.run([ff, "-v", "error", "-y", "-i", str(src), "-vf", f"scale={w}:-2:flags=lanczos",
                            "-c:v", "libwebp", "-quality", "80", "-compression_level", "6", str(out)], check=True)
            print(out.relative_to(IMG), out.stat().st_size // 1024, "KB")
