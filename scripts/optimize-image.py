#!/usr/bin/env python3
"""Shrink a photo to a WebP under the site's 100 KB image limit.

Usage: python3 scripts/optimize-image.py <input> <output.webp> [max_width=720]
Then upload it: lovable-assets create --file <output.webp> > src/assets/<name>.webp.asset.json
"""
import io
import sys
from PIL import Image, ImageOps

LIMIT = 100_000  # bytes; keep in sync with src/test/image-sizes.test.ts


def optimize(src: str, dst: str, max_width: int = 720) -> int:
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    while True:
        if im.width > max_width:
            im = im.resize((max_width, round(im.height * max_width / im.width)), Image.LANCZOS)
        for q in range(82, 40, -4):
            buf = io.BytesIO()
            im.save(buf, "WEBP", quality=q, method=6)
            if buf.tell() <= LIMIT * 0.8:
                open(dst, "wb").write(buf.getvalue())
                return buf.tell()
        max_width = int(im.width * 0.85)


if __name__ == "__main__":
    size = optimize(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 720)
    print(f"{sys.argv[2]}: {size / 1000:.1f} KB")
