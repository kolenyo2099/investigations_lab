#!/usr/bin/env python3
"""Draws the sample: an invented street, as a photo and as a map. Nothing in it was photographed.
The camera and every size are known, so tests/e2e.cjs checks the tool against them.
Needs numpy and Pillow:  python3 make.py"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, SS = 1600, 1066, 2
# the camera: [east, north, up, bearing, tilt, roll, focal length in pixels, bend], the same numbers as in solver.js
CAM = [3.2, -15.0, 1.62, math.radians(8.5), math.radians(4.2), math.radians(-1.1), 1190.0, -0.018]
ORIGIN = (0.0, 0.0)  # invented, so it is placed where there is only sea
SUN = np.array([-.55, -.62, .78]); SUN /= np.linalg.norm(SUN)
ROAD = -.12  # the street lies lower than the feet of the houses

# houses: outline (clockwise from the south-west corner), height to the gutter, wall colour, storeys, window width
HOUSES = [
    ([(-6, -2), (-6, 9), (-17, 9), (-17, -2)], 6.4, (226, 196, 120), 2, 1.1),     # yellow, left, near
    ([(-6, 9), (-6, 17.5), (-15, 17.5), (-15, 9)], 9.3, (189, 104, 84), 3, 1.0),  # brick red, left
    ([(-4.4, 24), (-4.4, 35), (-16, 35), (-16, 24)], 6.9, (168, 190, 201), 2, 1.2),  # blue, stands forward, behind a side street
    ([(8.6, 3), (19, 3), (19, 13), (8.6, 13)], 7.6, (210, 208, 200), 2, 1.3),     # grey, right, near
    ([(8.6, 13), (17, 13), (17, 21), (8.6, 21)], 5.2, (149, 178, 140), 1, 1.6),   # green, low, right
    ([(7.4, 28), (20, 28), (20, 40), (7.4, 40)], 10.2, (217, 170, 150), 3, 1.1),  # pink, right, behind a side street
    ([(-9, 52), (13, 52), (13, 62), (-9, 62)], 12.4, (232, 224, 208), 4, 1.3),    # cream, closes the street
]
FLAT = [  # what lies on the ground, for the map only: pavement, street
    ([(-60, -60), (60, -60), (60, 90), (-60, 90)], '#dfe3da'), ([(-4.2, -60), (6.6, -60), (6.6, 47), (-4.2, 47)], '#c6c9c9'),
    ([(-60, 18.6), (60, 18.6), (60, 22.8), (-60, 22.8)], '#c6c9c9'), ([(-60, 42), (60, 42), (60, 47), (-60, 47)], '#c6c9c9'),
]

def clockwise(r):
    a = sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r)))
    return r if a < 0 else r[::-1]
HOUSES = [(clockwise(r), *more) for r, *more in HOUSES]
WALLS = [(np.array(r[i], float), np.array(r[(i + 1) % len(r)], float), k) for k, (r, *_) in enumerate(HOUSES) for i in range(len(r))]

def basis(a, t, r):
    R = np.array([math.cos(a), -math.sin(a), 0]); U = np.array([-math.sin(a) * math.sin(t), -math.cos(a) * math.sin(t), math.cos(t)]); F = np.array([math.sin(a) * math.cos(t), math.cos(a) * math.cos(t), math.sin(t)])
    return R * math.cos(r) + U * math.sin(r), -R * math.sin(r) + U * math.cos(r), F
RIGHT, UP, FWD = basis(*CAM[3:6]); EYE = np.array(CAM[:3]); HD = math.hypot(W, H) / 2

def project(p):  # a spot in the world -> pixels of the finished photo
    d = np.array(p, float) - EYE; z = d @ FWD; x, y = CAM[6] * (d @ RIGHT) / z, CAM[6] * (d @ UP) / z; k = 1 + CAM[7] * (x * x + y * y) / HD ** 2
    return W / 2 + x * k, H / 2 - y * k

def noise(x, y, seed=0):  # speckle that stays put on a surface
    n = np.sin(np.floor(x) * 127.1 + np.floor(y) * 311.7 + seed) * 43758.5453; return n - np.floor(n)

def hit(o, d, skip=None):  # nearest wall along each line of sight: distance and wall number
    best = np.full(d.shape[0], np.inf); who = np.full(d.shape[0], -1)
    for i, (a, b, k) in enumerate(WALLS):
        e = b - a; den = d[:, 0] * e[1] - d[:, 1] * e[0]; ox, oy = a[0] - o[:, 0], a[1] - o[:, 1]
        with np.errstate(divide='ignore', invalid='ignore'):
            t = (ox * e[1] - oy * e[0]) / den; s = (ox * d[:, 1] - oy * d[:, 0]) / den; z = o[:, 2] + t * d[:, 2]
        ok = (t > 1e-3) & (s >= 0) & (s <= 1) & (z >= ROAD) & (z <= HOUSES[k][1] + .02) & (t < best)
        best[ok] = t[ok]; who[ok] = i
    return best, who

def roof(o, d):  # flat roofs, seen only in shadows
    t = np.full(d.shape[0], np.inf)
    for r, h, *_ in HOUSES:
        xs, ys = [p[0] for p in r], [p[1] for p in r]
        with np.errstate(divide='ignore', invalid='ignore'): s = (h - o[:, 2]) / d[:, 2]
        x, y = o[:, 0] + s * d[:, 0], o[:, 1] + s * d[:, 1]; ok = (s > 1e-3) & (x > min(xs)) & (x < max(xs)) & (y > min(ys)) & (y < max(ys)); t[ok] = np.minimum(t[ok], s[ok])
    return t

def paint_wall(i, s, z):  # colour of a wall: s metres along it, z metres up
    a, b, k = WALLS[i]; L = np.linalg.norm(b - a); _, h, c, floors, ww = HOUSES[k]; col = np.tile(np.array(c, float), (len(s), 1)); col *= (.985 + .03 * noise(s * 9, z * 9, k))[:, None]
    if k == 1: col[(np.mod(z, .22) < .035)] *= .86  # bricks
    fh = h / floors; n = max(1, int((L - .8) / (ww + 1.35))); gap = L / n; u = np.mod(s, gap) - gap / 2; f = np.floor(z / fh); v = z - f * fh
    m = np.floor(s / gap); way_in = (f == 0) & (m == n // 2) & (L > 5); door = way_in & (np.abs(u) < .55) & (v < 2.15); dframe = way_in & (np.abs(u) < .67) & (v < 2.27)
    win = ~way_in & (np.abs(u) < ww / 2) & (v > .95) & (v < min(2.35, fh - .35)); frame = ~way_in & (np.abs(u) < ww / 2 + .1) & (v > .85) & (v < min(2.45, fh - .25))
    col[frame] = np.array([244, 242, 236.]); g = 60 + 55 * noise(m * 3 + 1, f * 5 + 2, k); col[win] = np.stack([g[win] * .82, g[win] * .95, g[win] * 1.1], 1); col[win & (np.abs(u) < .035)] = 238; col[dframe] = np.array([238, 236, 228.]); col[door] = np.array(c, float) * .38
    col[z < .45] *= .8; col[(z > h - .24)] = np.array([96, 88, 84.])  # plinth and gutter
    return col

def paint_ground(x, y):
    road = ((x > -4.2) & (x < 6.6) & (y < 47)) | ((y > 18.6) & (y < 22.8)) | ((y > 42) & (y < 47)); kerb = (((x > -4.36) & (x <= -4.2)) | ((x >= 6.6) & (x < 6.76))) & (y < 47) & ~road
    c = np.where(road[:, None], np.array([112, 114, 118.]), np.array([186, 182, 172.])); slab = ~road & ((np.mod(x, .8) < .04) | (np.mod(y, .8) < .04)); c[slab] *= .86; c[kerb] = np.array([208, 206, 200.])
    c *= (.965 + .07 * noise(x * 14, y * 14))[:, None]; dash = road & (np.abs(x - 1.2) < .07) & (np.mod(y, 6) < 3) & (y < 13); c[dash] = np.array([236, 236, 230.])
    zebra = (x > -3.9) & (x < 6.3) & (y > 13.6) & (y < 17.6) & (np.mod(x + 3.9, 1.0) < .5); c[zebra] = np.array([238, 238, 232.]); return c

def render():
    w, h = W * SS, H * SS; img = np.zeros((h, w, 3), np.uint8)
    for y0 in range(0, h, 132):
        ys, xs = np.mgrid[y0:min(h, y0 + 132), 0:w]; X = (xs.ravel() + .5) / SS - W / 2; Y = H / 2 - (ys.ravel() + .5) / SS; x, y = X.copy(), Y.copy()
        for _ in range(6): k = 1 + CAM[7] * (x * x + y * y) / HD ** 2; x, y = X / k, Y / k
        d = x[:, None] * RIGHT + y[:, None] * UP + CAM[6] * FWD; d /= np.linalg.norm(d, axis=1)[:, None]; o = np.tile(EYE, (len(d), 1)); t, who = hit(o, d)
        g = np.clip(d[:, 2], 0, 1); sky = np.stack([206 - 95 * g, 222 - 62 * g, 238 - 18 * g], 1); cloud = np.clip(np.sin(d[:, 0] / (d[:, 2] + .25) * 5 + 1) * np.sin(d[:, 1] / (d[:, 2] + .25) * 3.1) - .35, 0, 1)[:, None]; col = sky + (252 - sky) * cloud * .7
        with np.errstate(divide='ignore', invalid='ignore'): tg = np.where(d[:, 2] < -1e-4, (ROAD - EYE[2]) / d[:, 2], np.inf)
        px, py = o[:, 0] + tg * d[:, 0], o[:, 1] + tg * d[:, 1]; on = (tg < t) & np.isfinite(tg); lit = np.ones(len(d))
        if on.any(): col[on] = paint_ground(px[on], py[on])
        for i in range(len(WALLS)):
            m = (who == i) & ~on
            if not m.any(): continue
            a, b, _ = WALLS[i]; e = (b - a) / np.linalg.norm(b - a); P = o[m] + t[m][:, None] * d[m]; s = (P[:, 0] - a[0]) * e[0] + (P[:, 1] - a[1]) * e[1]; n = np.array([-e[1], e[0], 0]); sh = max(0, n @ SUN); col[m] = paint_wall(i, s, P[:, 2]); lit[m] = .56 + .5 * sh
        hitany = on | (who >= 0); P = o + np.where(on, tg, np.where(np.isfinite(t), t, 0))[:, None] * d; q = np.where(hitany)[0]
        S = P[q] + SUN * .02 - d[q] * .01; D = np.tile(SUN, (len(q), 1)); ts, _ = hit(S, D); dark = np.isfinite(ts) | np.isfinite(roof(S, D)); shade = np.ones(len(d)); shade[q[dark]] = .58; lit = np.where(lit < 1, np.where(shade < 1, .54, lit), lit * shade)
        far = np.where(on, tg, np.where(np.isfinite(t), t, 0)); haze = (1 - np.exp(-far / 420))[:, None]; col = col * np.where(hitany, lit, 1)[:, None]; col = col + (np.array([208, 218, 228.]) - col) * haze * hitany[:, None]; img[y0:y0 + ys.shape[0]] = np.clip(col, 0, 255).reshape(ys.shape[0], w, 3).astype(np.uint8)
    return Image.fromarray(img)

# things standing on the street; feet at the height of the street
def figure(d, x, y, h, coat, legs=(52, 56, 72)):
    f = np.array([x, y, ROAD]); a = np.array(project(f)) * SS; b = np.array(project(f + [0, 0, h])) * SS; k = np.linalg.norm(b - a) / h; up = (b - a) / np.linalg.norm(b - a); side = np.array([-up[1], up[0]]); P = lambda s, z: tuple(a + up * z * k + side * s * k)
    d.polygon([P(-.17, 0), P(-.02, 0), P(-.02, .85), P(-.17, .85)], fill=legs); d.polygon([P(.02, 0), P(.17, 0), P(.17, .85), P(.02, .85)], fill=legs); d.polygon([P(-.23, .78), P(.23, .78), P(.2, h - .3), P(-.2, h - .3)], fill=coat); d.polygon([P(-.3, .75), P(-.21, .75), P(-.18, h - .33), P(-.27, h - .36)], fill=coat); d.polygon([P(.21, .75), P(.3, .75), P(.27, h - .36), P(.18, h - .33)], fill=coat)
    c = P(0, h - .125); r = .125 * k; d.ellipse([c[0] - r * .85, c[1] - r, c[0] + r * .85, c[1] + r], fill=(206, 164, 132)); d.pieslice([c[0] - r * .92, c[1] - r * 1.02, c[0] + r * .92, c[1] + r * .8], 180, 360, fill=(70, 50, 40))
def post(d, x, y, h, w, c):
    a, b, e = [np.array(project((x + s, y, z))) * SS for s, z in ((-w / 2, ROAD), (-w / 2, h + ROAD), (w / 2, ROAD))]; g = np.array(project((x + w / 2, y, h + ROAD))) * SS; d.polygon([tuple(a), tuple(b), tuple(g), tuple(e)], fill=c)
def shadow(im, x, y, h, w):
    s = SUN[:2] / SUN[2] * -h; n = np.array([-s[1], s[0]]) / np.linalg.norm(s) * w / 2; L = Image.new('L', im.size, 0); ImageDraw.Draw(L).polygon([tuple(np.array(project((x + p[0], y + p[1], ROAD))) * SS) for p in (n, s + n, s - n, -n)], fill=105); im.paste(Image.new('RGB', im.size, (20, 24, 32)), mask=L.filter(ImageFilter.GaussianBlur(1.5 * SS)))

THINGS = {'Person': (3.7, 1.0, 1.74), 'Bus stop sign': (6.05, 8.2, 2.55), 'Second person': (-1.4, 7.0, 1.62)}
def main():
    here = os.path.dirname(os.path.abspath(__file__)); im = render()
    for x, y, h in THINGS.values(): shadow(im, x, y, h, .4 if h < 2 else .1)
    d = ImageDraw.Draw(im); figure(d, -1.4, 7.0, 1.62, (196, 72, 60)); post(d, 6.05, 8.2, 2.55, .07, (90, 94, 98))
    p = [np.array(project((6.05 + s, 8.2, z + ROAD))) * SS for s, z in ((-.24, 2.0), (-.24, 2.55), (.24, 2.55), (.24, 2.0))]; d.polygon([tuple(q) for q in p], fill=(36, 98, 160)); q = [np.array(project((6.05 + s, 8.2, z + ROAD))) * SS for s, z in ((-.17, 2.08), (-.17, 2.47), (.17, 2.47), (.17, 2.08))]; d.polygon([tuple(v) for v in q], fill=(238, 240, 240)); figure(d, 3.7, 1.0, 1.74, (58, 92, 74))
    im = im.resize((W, H), Image.LANCZOS); a = np.asarray(im, float) + np.random.default_rng(5).normal(0, 2.2, (H, W, 1)); Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{here}/street.jpg', quality=88)
    M, E = 6378137 * (1 - .00669437999) * math.pi / 180, 6378137 * math.pi / 180; ll = lambda q: [round(ORIGIN[0] + q[0] / E, 8), round(ORIGIN[1] + q[1] / M, 8)]; r = np.random.default_rng(12)
    click = lambda q, s=1.2: [round(float(v + r.normal(0, s)), 1) for v in q]; hexa = lambda c: '#%02x%02x%02x' % c
    # corners marked by hand would be a pixel or two off; the map corner is exact because the pin snaps to it
    corners = [((-6, 9), None), ((-6, 17.5), 9.3), ((-4.4, 24), 6.9), ((-4.4, 35), None), ((7.4, 28), 10.2), ((8.6, 21), None), ((8.6, 3), 7.6), ((19, 3), None)]
    pins = [{'n': i + 1, 'p': click(project((*c, 0))), 'z': 1, 'm': ll(c), 'exact': True, 'hidden': False, 'top': click(project((*c, t))) if t else None} for i, (c, t) in enumerate(corners)]
    things = [{'n': i + 1, 'kind': 'height', 'name': n, 'a': click(project((x, y, ROAD)), .8), 'b': click(project((x, y, ROAD + h)), .8), 'known': None} for i, (n, (x, y, h)) in enumerate(THINGS.items())]
    things.append({'n': 4, 'kind': 'distance', 'name': 'Crossing', 'a': click(project((-3.65, 13.6, ROAD)), .8), 'b': click(project((-3.65, 17.6, ROAD)), .8), 'known': None})
    json.dump({'photo': 'street.jpg', 'tip': 'Try it: the bus stop sign is 2.55 m high. Type 2.55 as its known height.', 'origin': ll((0, 0)), 'pins': pins, 'things': things, 'buildings': [{'rings': [[ll(q) for q in h[0]]], 'color': hexa(h[2])} for h in HOUSES], 'extra': [{'rings': [[ll(q) for q in f[0]]], 'color': f[1]} for f in FLAT],
        'truth': {'place': ll(CAM[:2]), 'up': round(CAM[2] - ROAD, 2), 'facing': round(math.degrees(CAM[3]), 1), 'lens': round(CAM[6] / HD * 21.63, 1), 'sizes': {**{n: v[2] for n, v in THINGS.items()}, 'Crossing': 4.0}, 'walls': {str(i + 1): t for i, (_, t) in enumerate(corners) if t}}}, open(f'{here}/street.json', 'w'), separators=(',', ':'))
    print([(p['n'], p['p'], p['top']) for p in pins])
if __name__ == '__main__': main()
