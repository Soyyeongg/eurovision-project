"""Colour-vision-deficiency check for the Version 2.3 poster (Machado, Oliveira & Fernandes 2009, severity 1.0).

Run from the repository root:  python notebooks/v2_3/cvd_check.py
Writes visualization/v2.3/cvd_check.png (light poster simulated four ways) and results/v2_3/cvd_check.json
(CIEDE76 distances between the key hues under each simulation; > 20 is clearly distinguishable).
"""
import json
from itertools import combinations
import numpy as np
from PIL import Image, ImageDraw, ImageFont

M = {
    "normal": np.eye(3),
    "protanopia": np.array([[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]]),
    "deuteranopia": np.array([[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]]),
    "tritanopia": np.array([[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]]),
}
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
gam = lambda c: np.where(c <= 0.0031308, 12.92 * c, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - 0.055)


def sim(rgb, m):
    return np.clip(gam(np.clip(lin(rgb) @ m.T, 0, 1)), 0, 1)


def lab(rgb):
    l = lin(rgb) @ np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]).T
    l = l / np.array([0.95047, 1.0, 1.08883])
    f = np.where(l > 0.008856, np.cbrt(l), 7.787 * l + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


hexes = {"Greece/Cyprus #A8245E": "#A8245E", "San Marino/Italy #0B7E8E": "#0B7E8E", "Sweden #8F600B": "#8F600B",
         "Germany/Belgium #6C58A6": "#6C58A6", "Cyprus line #E58AB0": "#E58AB0", "Italy line #5CC3CF": "#5CC3CF",
         "background lines #7D8999": "#7D8999", "fewer than expected #3D6CB0": "#3D6CB0"}
rgb = {k: np.array([int(v[i:i + 2], 16) / 255 for i in (1, 3, 5)]) for k, v in hexes.items()}
out = {}
for name, m in M.items():
    L = {k: lab(sim(v, m)) for k, v in rgb.items()}
    d = {f"{a} | {b}": round(float(np.linalg.norm(L[a] - L[b])), 1) for a, b in combinations(L, 2)}
    worst = sorted(d.items(), key=lambda x: x[1])[:4]
    out[name] = {"focus_pair_distance": d["Greece/Cyprus #A8245E | San Marino/Italy #0B7E8E"], "closest": worst}
json.dump(out, open("results/v2_3/cvd_check.json", "w"), indent=1)
for k, v in out.items():
    print(k, "GR/CY vs SM/IT:", v["focus_pair_distance"], "closest:", v["closest"][:2])

im = np.asarray(Image.open("visualization/v2.3/poster_v23_web.png").convert("RGB")).astype(float) / 255
tiles = []
for name, m in M.items():
    t = Image.fromarray((sim(im, m) * 255).astype(np.uint8)).resize((530, 750), Image.LANCZOS)
    c = Image.new("RGB", (530, 790), "white"); c.paste(t, (0, 40))
    ImageDraw.Draw(c).text((10, 10), name, fill="black", font=ImageFont.load_default(size=24))
    tiles.append(c)
W = Image.new("RGB", (530 * 4 + 30, 790), "white")
for i, t in enumerate(tiles):
    W.paste(t, (i * 540, 0))
W.save("visualization/v2.3/cvd_check.png")
