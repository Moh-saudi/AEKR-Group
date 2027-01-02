import sys, json, glob, os, random
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
d = sys.argv[1]
for f in sorted(glob.glob(d + "/*.png")):
    k = os.path.basename(f)[:2]; random.seed(int(k)); np.random.seed(int(k))
    im = Image.open(f).convert("RGB")
    if os.path.exists(f[:-4] + ".json"):
        x0, y0, x1, y1 = json.load(open(f[:-4] + ".json"))
        ImageDraw.Draw(im).rounded_rectangle([x0 - 25, y0 - 12, x1 + 25, y1 + 20], 45, fill="#c99473")
    w, h = im.size; j = 45 if k == "12" else 18
    q = [random.randint(0, j) for _ in range(8)]
    im = im.transform((w, h), Image.QUAD, (q[0], q[1], q[2], h - q[3], w - q[4], h - q[5], w - q[6], q[7]), Image.BICUBIC)
    im = im.rotate(random.uniform(-3, 3) * (3 if k == "12" else 1), Image.BICUBIC, fillcolor=(120, 96, 74))
    a = np.asarray(im).astype(float)
    light = np.linspace(1.03, .72, w)[None, :, None] * np.linspace(1, .88, h)[:, None, None]
    a *= light * (.36 if k == "12" else 1)
    a += np.random.normal(0, 9 if k == "12" else 4, a.shape)
    im = Image.fromarray(a.clip(0, 255).astype("uint8"))
    im = im.filter(ImageFilter.GaussianBlur(7 if k == "11" else .9))
    im.save(f[:-4] + ".jpg", quality=72)
