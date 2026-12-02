#!/usr/bin/env python3
"""Turn a generated (pseudo) pixel-art image into a true pixel image at a target grid.

Image models draw "pixel art" whose pixels are not on one grid and are blended at edges.
This tool resamples a reference onto the game's real grid so a capture of the game and the
reference can be compared pixel for pixel:

  python3 -I tools/pixelize.py main-ref/PIXELGAME.jpg --size 640x360 --colors 48 \
      --out main-ref/PIXELGAME_640.png

Outputs (next to --out):
  <out>.png            native-size image (e.g. 640x360), one colour per cell
  <out>.x3.png         nearest-neighbour preview at 3x (or --preview N)
  <out>.palette.png    swatches sorted by hue family then lightness
  <out>.palette.json   {"colors": ["#rrggbb", ...], "counts": [...], "stats": {...}}

Options:
  --size WxH        target grid (default 640x360)
  --crop x,y,w,h    crop the source first (source pixels)
  --colors N        reduce to N colours with k-means in OKLab (0 = keep cell colours)
  --method kcent|median|mean   how each cell picks its colour (default kcent: the larger of two
                    colour clusters in the cell, which drops anti-aliased edge blends)
  --detect          print the source's apparent pixel-block size (edge autocorrelation) and exit
  --seed N          k-means seed (deterministic)
  --pin HEX,HEX,..  colours that must survive the reduction (e.g. the reserved soul-cyan and Wrath
                    magenta ramps): they are added to the palette as-is, and any cell within
                    --pin-dist (OKLab, default 0.06) of a pinned colour snaps to it
  --pin-reserved    shorthand: pin the reserved hero cyan and Wrath magenta ramps from DESIGN_LOCK

Runtime code never loads these images; they are references for people and critics.
"""
import argparse, json, os, sys
import numpy as np
from PIL import Image


def srgb_to_linear(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055) * 255.0


def rgb_to_oklab(rgb):
    l = srgb_to_linear(rgb)
    M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929],
                   [0.2119034982, 0.6806995451, 0.1073969566],
                   [0.0883024619, 0.2817188376, 0.6299787005]])
    lms = np.cbrt(np.maximum(l @ M1.T, 0))
    M2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468],
                   [1.9779984951, -2.4285922050, 0.4505937099],
                   [0.0259040371, 0.7827717662, -0.8086757660]])
    return lms @ M2.T


def oklab_to_rgb(lab):
    M2i = np.array([[1.0, 0.3963377774, 0.2158037573],
                    [1.0, -0.1055613458, -0.0638541728],
                    [1.0, -0.0894841775, -1.2914855480]])
    lms = (lab @ M2i.T) ** 3
    M1i = np.array([[4.0767416621, -3.3077115913, 0.2309699292],
                    [-1.2684380046, 2.6097574011, -0.3413193965],
                    [-0.0041960863, -0.7034186147, 1.7076147010]])
    return linear_to_srgb(lms @ M1i.T)


def detect_block(img):
    g = np.asarray(img.convert('L'), dtype=np.float32)
    out = {}
    for axis, name in ((1, 'x'), (0, 'y')):
        d = np.abs(np.diff(g, axis=axis))
        sig = d.sum(axis=0 if axis == 1 else 1)
        sig = sig - sig.mean()
        ac = np.correlate(sig, sig, mode='full')[len(sig) - 1:]
        ac = ac / (ac[0] + 1e-9)
        best = max(range(2, 17), key=lambda p: ac[p])
        out[name] = {'period': best, 'strength': round(float(ac[best]), 3),
                     'top': sorted(((round(float(ac[p]), 3), p) for p in range(2, 17)), reverse=True)[:4]}
    return out


def cell_colors(src, W, H, method):
    """src: HxWx3 float sRGB 0..255 at any size. Returns H x W x 3 float (sRGB)."""
    sh, sw = src.shape[:2]
    k = max(2, int(np.ceil(max(sw / W, sh / H))))
    # resample to an exact k-multiple grid with box sampling so each cell has k*k samples
    big = np.asarray(Image.fromarray(np.clip(src, 0, 255).astype(np.uint8)).resize((W * k, H * k), Image.NEAREST), dtype=np.float64)
    blocks = big.reshape(H, k, W, k, 3).transpose(0, 2, 1, 3, 4).reshape(H, W, k * k, 3)
    if method == 'mean':
        return blocks.mean(axis=2)
    lab = rgb_to_oklab(blocks)
    if method == 'median':
        return oklab_to_rgb(np.median(lab, axis=2))
    # kcent: 2-means per cell, initialised at the darkest and lightest sample, 4 iterations
    L = lab[..., 0]
    i0 = L.argmin(axis=2); i1 = L.argmax(axis=2)
    c0 = np.take_along_axis(lab, i0[..., None, None].repeat(3, -1), axis=2)[:, :, 0]
    c1 = np.take_along_axis(lab, i1[..., None, None].repeat(3, -1), axis=2)[:, :, 0]
    for _ in range(4):
        d0 = ((lab - c0[:, :, None]) ** 2).sum(-1)
        d1 = ((lab - c1[:, :, None]) ** 2).sum(-1)
        a1 = d1 < d0
        n1 = a1.sum(-1, keepdims=True); n0 = (~a1).sum(-1, keepdims=True)
        c1 = np.where(n1 > 0, (lab * a1[..., None]).sum(2) / np.maximum(n1, 1), c1)
        c0 = np.where(n0 > 0, (lab * (~a1)[..., None]).sum(2) / np.maximum(n0, 1), c0)
    pick1 = (a1.sum(-1) > (k * k) / 2)[..., None]
    return oklab_to_rgb(np.where(pick1, c1, c0))


def kmeans_palette(img, n, seed):
    full = rgb_to_oklab(img.reshape(-1, 3))
    rng = np.random.default_rng(seed)
    lab = full[rng.choice(len(full), size=min(len(full), 40000), replace=False)]   # fit on a sample
    # k-means++ init
    cent = [lab[rng.integers(len(lab))]]
    for _ in range(1, n):
        d = np.min(((lab[:, None, :] - np.array(cent)[None]) ** 2).sum(-1), axis=1)
        cent.append(lab[rng.choice(len(lab), p=d / d.sum())])
    cent = np.array(cent)
    for _ in range(25):
        d = ((lab[:, None, :] - cent[None]) ** 2).sum(-1)
        a = d.argmin(1)
        for j in range(n):
            m = a == j
            if m.any(): cent[j] = lab[m].mean(0)
    a = np.concatenate([((full[i:i + 65536, None, :] - cent[None]) ** 2).sum(-1).argmin(1) for i in range(0, len(full), 65536)])
    counts = np.bincount(a, minlength=n)
    pal = np.clip(np.round(oklab_to_rgb(cent)), 0, 255).astype(np.uint8)
    out = pal[a].reshape(img.shape)
    return out, pal, counts, cent


# reserved hero soul-cyan and Wrath magenta (DESIGN_LOCK reserved_hues / D10)
RESERVED = ['#0a5a66', '#14a0b0', '#2fd3e0', '#7ff6ff', '#e6ffff',   # DESIGN_LOCK palettes.hero.soul_cyan
            '#5c0a4e', '#a8128e', '#ff2bd6', '#ffa6f2']             # DESIGN_LOCK palettes.ui.wrath


def hex_rgb(h):
    h = h.lstrip('#')
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def apply_pins(cells, out, pal, pins, dist):
    """Cells whose original colour is within dist (OKLab) of a pinned colour take that colour exactly."""
    if not pins:
        return out, pal
    P = np.array([hex_rgb(h) for h in pins], dtype=np.float64)
    Plab = rgb_to_oklab(P)
    lab = rgb_to_oklab(cells.reshape(-1, 3).astype(np.float64))
    d = ((lab[:, None, :] - Plab[None]) ** 2).sum(-1) ** 0.5
    j = d.argmin(1)
    hit = d[np.arange(len(j)), j] < dist
    flat = out.reshape(-1, 3).copy()
    flat[hit] = P[j[hit]].astype(np.uint8)
    pal = np.concatenate([pal, P.astype(np.uint8)], 0)
    return flat.reshape(out.shape), pal


def isolated_pct(img):
    h, w = img.shape[:2]
    code = img[..., 0].astype(np.int64) << 16 | img[..., 1].astype(np.int64) << 8 | img[..., 2]
    same = np.zeros((h, w), bool)
    same[1:] |= code[1:] == code[:-1]; same[:-1] |= code[:-1] == code[1:]
    same[:, 1:] |= code[:, 1:] == code[:, :-1]; same[:, :-1] |= code[:, :-1] == code[:, 1:]
    return round(100.0 * (~same).mean(), 2)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('--out')
    ap.add_argument('--size', default='640x360'); ap.add_argument('--crop')
    ap.add_argument('--colors', type=int, default=48); ap.add_argument('--method', default='kcent')
    ap.add_argument('--preview', type=int, default=3); ap.add_argument('--detect', action='store_true')
    ap.add_argument('--seed', type=int, default=7)
    ap.add_argument('--pin', default='')
    ap.add_argument('--pin-dist', type=float, default=0.06)
    ap.add_argument('--pin-reserved', action='store_true')
    a = ap.parse_args()
    pins = [h.strip() for h in a.pin.split(',') if h.strip()]
    if a.pin_reserved:
        pins += RESERVED
    img = Image.open(a.src).convert('RGB')
    if a.crop:
        x, y, w, h = map(int, a.crop.split(','))
        img = img.crop((x, y, x + w, y + h))
    if a.detect:
        print(json.dumps({'size': img.size, 'block': detect_block(img)}, indent=1)); return
    if not a.out: sys.exit('--out is required')
    W, H = map(int, a.size.lower().split('x'))
    cells = np.clip(np.round(cell_colors(np.asarray(img, dtype=np.float64), W, H, a.method)), 0, 255).astype(np.uint8)
    stats = {'source': list(img.size), 'grid': [W, H], 'method': a.method}
    if a.colors > 0:
        out, pal, counts, cent = kmeans_palette(cells, a.colors, a.seed)
        order = sorted(range(len(pal)), key=lambda j: (round(float(np.degrees(np.arctan2(cent[j][2], cent[j][1])) % 360) // 30) if np.hypot(cent[j][1], cent[j][2]) > 0.03 else -1, float(cent[j][0])))
        pal, counts = pal[order], counts[order]
    else:
        out = cells
        flat = out.reshape(-1, 3)
        pal, counts = np.unique(flat, axis=0, return_counts=True)
    if pins:
        out, pal = apply_pins(cells, out, pal, pins, a.pin_dist)
        counts = np.concatenate([counts, np.zeros(len(pins), dtype=counts.dtype)])
        stats['pinned'] = pins
    stats['unique_colors'] = int(len(np.unique(out.reshape(-1, 3), axis=0)))
    stats['isolated_pixel_pct'] = isolated_pct(out)
    base = a.out[:-4] if a.out.lower().endswith('.png') else a.out
    os.makedirs(os.path.dirname(os.path.abspath(base)), exist_ok=True)
    Image.fromarray(out).save(base + '.png')
    if a.preview > 1:
        Image.fromarray(out).resize((W * a.preview, H * a.preview), Image.NEAREST).save(base + f'.x{a.preview}.png')
    sw = 24; cols = 16; rows = (len(pal) + cols - 1) // cols
    sheet = np.full((rows * sw, cols * sw, 3), 16, np.uint8)
    for i, c in enumerate(pal):
        r, q = divmod(i, cols); sheet[r * sw + 1:(r + 1) * sw - 1, q * sw + 1:(q + 1) * sw - 1] = c
    Image.fromarray(sheet).save(base + '.palette.png')
    hexes = ['#%02x%02x%02x' % tuple(int(v) for v in c) for c in pal]
    json.dump({'colors': hexes, 'counts': [int(c) for c in counts], 'stats': stats}, open(base + '.palette.json', 'w'), indent=1)
    print(json.dumps(stats))


if __name__ == '__main__':
    main()
