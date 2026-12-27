#!/usr/bin/env python3
"""Draws the sample: an invented town square seen by two cameras, two altered copies and a clip from elsewhere.
Nothing in it was filmed or recorded. The true answers are known, so tests/e2e.cjs checks the tool against them.
Needs ffmpeg, numpy and Pillow:  python3 make.py
  python3 make.py cameras    draws only the two cameras of the step-by-step example, drawn-near.mp4 and drawn-far.mp4"""
import subprocess, tempfile, os, sys, numpy as np
from PIL import Image, ImageDraw
FPS, W, H, SR = 15, 640, 360, 24000

def scene(seed, base):
    r = np.random.default_rng(seed); im = Image.new('RGB', (1000, 560), base); d = ImageDraw.Draw(im); x = 0
    while x < 1000:  # houses, windows, doors, signs
        w = int(r.integers(70, 150)); h = int(r.integers(180, 360)); c = tuple(int(v) for v in r.integers(90, 215, 3)); d.rectangle([x, 400 - h, x + w, 400], fill=c, outline=(40, 40, 45), width=2)
        for wy in range(400 - h + 14, 360, 38):
            for wx in range(x + 10, x + w - 18, 28):
                g = int(r.integers(30, 120)); d.rectangle([wx, wy, wx + int(r.integers(10, 17)), wy + int(r.integers(15, 26))], fill=(g, g, g + 25), outline=(230, 230, 220))
        if r.random() < .6: d.rectangle([x + 12, 352, x + w - 14, 366], fill=tuple(int(v) for v in r.integers(40, 255, 3)))
        x += w + int(r.integers(0, 14))
    d.rectangle([0, 401, 1000, 560], fill=(168, 164, 156))
    for _ in range(420):  # paving
        a, b = int(r.integers(0, 1000)), int(r.integers(402, 560)); g = int(r.integers(120, 190)); d.rectangle([a, b, a + int(r.integers(6, 34)), b + int(r.integers(3, 9))], fill=(g, g, g - 8))
    return im

def film(name, bg, flashes, t0, dur, seed, tmp, high=90, long=.5):
    r = np.random.default_rng(seed); n = int(dur * FPS); walk = np.cumsum(r.normal(0, 1, (n + 40, 2)), 0); k = np.ones(9) / 9
    cam = np.stack([np.convolve(walk[:, i], k, 'same') for i in (0, 1)], 1) * 5; cam -= cam.mean(0); people = [(r.uniform(0, 1000), r.uniform(-38, 38), r.uniform(410, 500), tuple(int(v) for v in r.integers(30, 230, 3))) for _ in range(16)]
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '27', '-pix_fmt', 'yuv420p', f'{tmp}/{name}.v.mp4'], stdin=subprocess.PIPE)
    for i in range(n):
        t = t0 + i / FPS; im = bg.copy(); d = ImageDraw.Draw(im)
        for x, v, y, c in people:
            a = (x + v * t) % 1000; s = np.sin(t * 7 + x) * 4; d.ellipse([a - 7, y - 58, a + 7, y - 44], fill=(205, 165, 130)); d.rectangle([a - 10, y - 44, a + 10, y - 16], fill=c); d.line([a, y - 16, a - 6 - s, y], fill=(30, 30, 40), width=5); d.line([a, y - 16, a + 6 + s, y], fill=(30, 30, 40), width=5)
        for f, fx in flashes:
            if 0 <= t - f < long: q = 60 * (t - f) + 14; d.ellipse([fx - q, high - q, fx + q, high + q], fill=(255, 240, 170), outline=(255, 160, 60), width=5)
        cx, cy = np.clip(170 + cam[i, 0], 0, 1000 - W), np.clip(130 + cam[i, 1], 0, 560 - H); p.stdin.write(np.asarray(im.crop((int(cx), int(cy), int(cx) + W, int(cy) + H))).tobytes())
    p.stdin.close(); p.wait()

def square(dur, seed, bangs):  # footsteps, shouts, a bell, bangs
    r = np.random.default_rng(seed); x = np.zeros(int(dur * SR) + SR * 3)
    def put(at, y): i = int(at * SR); x[i:i + len(y)] += y[:max(0, len(x) - i)]
    for t in np.sort(r.uniform(0, dur, int(dur * 2.6))): e = np.arange(int(.12 * SR)) / SR; put(t, r.uniform(.08, .3) * r.normal(0, 1, len(e)) * np.exp(-e * r.uniform(30, 90)))
    for t in r.uniform(0, dur, int(dur * .5)):
        e = np.arange(int(r.uniform(.2, .6) * SR)) / SR; f = r.uniform(180, 420); y = sum(np.sin(2 * np.pi * f * h * e * (1 + .12 * np.sin(e * 9))) / h for h in range(1, 9)); put(t, r.uniform(.05, .14) * y * np.hanning(len(e)))
    for t in np.arange(3, dur, 9.0): e = np.arange(int(2.2 * SR)) / SR; put(t, .14 * sum(np.sin(2 * np.pi * f * e) for f in (520, 1247, 1893)) * np.exp(-e * 2.4))
    for t, _ in bangs: e = np.arange(int(.9 * SR)) / SR; put(t, 1.1 * r.normal(0, 1, len(e)) * np.exp(-e * 9))
    return x

def hear(x, t0, dur, gain, noise, seed, echo):
    r = np.random.default_rng(seed); y = x[int(t0 * SR):int((t0 + dur) * SR)] * gain; z = y.copy()
    for d, g in echo: k = int(d * SR); z[k:] += y[:-k] * g
    return np.clip(z + r.normal(0, noise, len(z)), -1, 1)

def tune(dur):
    x = np.zeros(int(dur * SR)); e = np.arange(int(.4 * SR)) / SR
    for i, t in enumerate(np.arange(0, dur - .5, .25)): f = 220 * 2 ** ([0, 7, 12, 7, 3, 10, 15, 10][i % 8] / 12); a = int(t * SR); x[a:a + len(e)] += .3 * np.sin(2 * np.pi * f * e) * np.exp(-e * 7)
    return x

def main():
    here = os.path.dirname(os.path.abspath(__file__)); run = lambda *a: subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True, cwd=here); bangs = [(8.4, 500), (15.1, 420), (22.7, 560), (31.2, 480)]
    with tempfile.TemporaryDirectory() as tmp:
        wav = lambda n, x: np.asarray(x, dtype='<f4').tofile(f'{tmp}/{n}.f32'); snd = lambda n: ['-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', f'{tmp}/{n}.f32']; aac = ['-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart']
        sq = square(40, 1, bangs); film('north', scene(3, (150, 190, 225)), bangs, 0, 32, 5, tmp); film('south', scene(8, (165, 180, 200)), bangs, 6.4, 30, 6, tmp); film('else', scene(21, (190, 170, 160)), [], 0, 20, 9, tmp)
        wav('north', hear(sq, 0, 32, .7, .006, 1, [(.045, .3)])); wav('south', hear(sq, 6.4, 30, .35, .012, 2, [(.08, .4), (.13, .2)])); wav('else', hear(square(22, 77, []), 0, 20, .8, .008, 3, [(.03, .2)])); wav('tune', tune(26))
        for n, o in (('north', 'camera-north'), ('south', 'camera-south'), ('else', 'somewhere-else')): run('-i', f'{tmp}/{n}.v.mp4', *snd(n), '-c:v', 'copy', *aac, '-metadata', 'comment=Drawn by samples/make.py', '-shortest', f'{o}.mp4')
        cap = Image.new('RGBA', (202, 44), (200, 20, 40, 255)); ImageDraw.Draw(cap).text((16, 10), 'BREAKING', fill='white', font_size=26); cap.save(f'{tmp}/cap.png')
        run('-ss', '4', '-t', '22', '-i', 'camera-north.mp4', '-i', f'{tmp}/cap.png', '-filter_complex', '[0:v]crop=202:360:240:0[c];[c][1:v]overlay=0:40', '-c:v', 'libx264', '-crf', '30', '-c:a', 'aac', '-b:a', '32k', '-movflags', '+faststart', 'repost-upright.mp4')
        run('-ss', '3', '-t', '24', '-i', 'camera-north.mp4', *snd('tune'), '-map', '0:v', '-map', '1:a', '-shortest', '-vf', 'hflip,scale=480:270', '-c:v', 'libx264', '-crf', '30', *aac, 'repost-mirrored-other-music.mp4')
def cameras():
    """Both see one short flash. The far camera stands 100 m farther off, so it hears the bang 0.3 s later than the near one."""
    here = os.path.dirname(os.path.abspath(__file__)); bangs = [(6.43, 430), (12.1, 500)]; sq = square(18, 4, bangs)
    with tempfile.TemporaryDirectory() as tmp:
        for name, look, t0, dur, late, ear in (('near', scene(3, (150, 190, 225)), 0, 16, 0, (.7, .006, 1, [(.045, .3)])), ('far', scene(8, (165, 180, 200)), 3.2, 14, .3, (.35, .012, 2, [(.08, .4), (.13, .2)]))):
            film(name, look, bangs, t0, dur, 11 + int(t0), tmp, 215, .12); np.asarray(hear(sq, t0 - late, dur, *ear), dtype='<f4').tofile(f'{tmp}/{name}.f32')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/{name}.v.mp4', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', f'{tmp}/{name}.f32', '-vf', 'scale=480:270', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '29', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', '-metadata', 'comment=Drawn by samples/make.py', '-shortest', f'{here}/drawn-{name}.mp4'], check=True)

if __name__ == '__main__': cameras() if 'cameras' in sys.argv else main()
