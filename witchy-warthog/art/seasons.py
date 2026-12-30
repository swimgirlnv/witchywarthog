#!/usr/bin/env python3
"""Repaints the village picture for winter, spring and autumn. In summer it is as it was painted.

    pip install numpy scipy pillow
    python3 art/seasons.py            # all three
    python3 art/seasons.py winter     # only this one

Only colors change, and snow, petals and leaves are laid on top, so that everything in VillageScene.tsx still fits.
Autumn uses the pumpkins that art/paint.py paints, so run that first after changing art/painted/pumpkin.svg.
Positions are pixels of the village picture, which is 1742 by 990.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ASSETS = Path(__file__).parent.parent / 'src/assets'
W, H = 1742, 990

# Tiles, which lie under snow in winter.
ROOFS = [
    [(385, 188), (490, 182), (536, 170), (465, 262), (440, 258), (362, 205)],
    [(545, 172), (600, 190), (672, 184), (628, 262), (582, 262)],
    [(275, 305), (385, 316), (330, 366), (308, 345)],
    [(650, 316), (745, 296), (690, 362), (662, 345)],
    [(540, 370), (632, 356), (578, 446), (504, 424)],
    [(1118, 130), (1194, 44), (1276, 130), (1200, 138)],
    [(1318, 306), (1342, 306), (1326, 372), (1288, 446), (1300, 370)],
    [(1370, 278), (1450, 318), (1552, 290), (1520, 370), (1462, 430), (1480, 480), (1440, 460)],
    [(1545, 340), (1610, 480), (1550, 470), (1530, 400)],
    [(1215, 548), (1330, 540), (1300, 592), (1230, 575)],
    [(1370, 545), (1500, 560), (1560, 530), (1500, 605), (1400, 590)],
    [(1580, 530), (1660, 548), (1600, 575)],
]
# Ridges and branches that carry a layer of snow, from left to right, and how thick it is.
LEDGES = [
    ([(346, 172), (365, 182), (400, 188), (440, 186), (480, 186), (515, 176), (543, 158)], 11),
    ([(543, 158), (556, 184), (576, 212), (597, 238)], 7),
    ([(598, 190), (630, 189), (660, 182), (690, 160)], 10),
    ([(257, 284), (275, 300), (310, 306), (350, 306), (385, 308)], 10),
    ([(655, 312), (690, 310), (725, 302), (757, 284)], 10),
    ([(538, 370), (575, 368), (610, 358), (642, 340)], 11),
    ([(642, 340), (650, 372), (668, 404), (686, 434)], 7),
    ([(1284, 272), (1300, 274), (1322, 282), (1345, 284)], 10),
    ([(1376, 270), (1400, 288), (1440, 304), (1490, 304), (1535, 292), (1570, 270), (1592, 264)], 13),
    ([(1202, 548), (1240, 552), (1285, 546), (1318, 532), (1345, 512)], 9),
    ([(1345, 512), (1366, 540), (1400, 566), (1440, 576), (1490, 572), (1540, 552), (1578, 516)], 8),
    ([(1578, 516), (1600, 536), (1640, 546), (1672, 546)], 8),
    ([(1118, 172), (1160, 166), (1230, 166), (1274, 172)], 5),
    ([(70, 138), (120, 122), (160, 100), (205, 86), (240, 60), (262, 20)], 10),
    ([(26, 300), (60, 282), (96, 272), (122, 242)], 7),
    ([(1395, 60), (1450, 56), (1520, 72), (1580, 96), (1640, 98)], 8),
    ([(120, 800), (180, 776), (250, 768)], 5),
    ([(118, 748), (142, 742), (166, 748)], 6),
    ([(190, 732), (218, 726), (248, 744)], 6),
    ([(368, 758), (404, 762), (450, 786)], 6),
    ([(312, 868), (337, 856), (364, 872)], 6),
    ([(434, 882), (464, 874), (498, 882)], 7),
    ([(1008, 712), (1034, 700), (1064, 700), (1092, 716)], 11),
    ([(1032, 574), (1056, 564), (1084, 574)], 8),
    ([(1056, 630), (1076, 622), (1096, 632)], 6),
    ([(1118, 708), (1134, 702), (1152, 710)], 5),
    ([(1314, 880), (1356, 866), (1406, 876)], 9),
    ([(1560, 656), (1580, 648), (1602, 656)], 5),
    ([(856, 922), (880, 906), (912, 912)], 8),
    ([(866, 226), (910, 222), (960, 226)], 5),
]
INK = np.array([22, 12, 34]) / 255


def step(low, high, x):
    x = np.clip((x - low) / (high - low), 0, 1)
    return x * x * (3 - 2 * x)


def mix(a, b, k):
    return a * (1 - k[..., None]) + b * k[..., None]


def noise(rng, size):
    grid = rng.random((int(H / size) + 3, int(W / size) + 3))
    big = nd.zoom(grid, (H / (grid.shape[0] - 1), W / (grid.shape[1] - 1)), order=3)
    return np.clip(big[:H, :W], 0, 1)


def ramp(value, *stops):
    """Colors a picture by its light, from dark to bright."""
    at = np.linspace(0, 1, len(stops))
    colors = np.array([[int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)] for s in stops])
    return np.dstack([np.interp(value, at, colors[:, c]) for c in range(3)])


class Village:
    def __init__(self):
        self.art = np.asarray(Image.open(ASSETS / 'art/zkfbdv8.webp').convert('RGB')) / 255
        r, g, b = np.moveaxis(self.art, 2, 0)
        top, low = self.art.max(2), self.art.min(2)
        gap = np.maximum(top - low, 1e-6)
        hue = np.where(top == r, ((g - b) / gap) % 6, np.where(top == g, (b - r) / gap + 2, (r - g) / gap + 4)) * 60
        sat = gap / np.maximum(top, 1e-6)
        self.light = self.art @ [0.3, 0.59, 0.11]
        soft = lambda mask, by=1.2: np.clip(nd.gaussian_filter(mask.astype(float), by), 0, 1)
        sky = Image.open(ASSETS / 'village-sky.webp').convert('RGBA').split()[3].resize((W, 300))
        self.sky = np.zeros((H, W))
        self.sky[:300] = np.asarray(sky) / 255
        # Everything that grows. Mist is a paler and bluer green than leaves are.
        green = step(52, 66, hue) * step(150, 128, hue) * step(0.24, 0.42, sat)
        pink = step(262, 280, hue) * step(352, 338, hue) * step(0.2, 0.34, sat) * step(0.2, 0.36, self.light)
        # Glowing plants and stones keep their color.
        roofs = Image.new('L', (W, H))
        for points in ROOFS:
            ImageDraw.Draw(roofs).polygon(points, fill=255)
        roofs = np.asarray(roofs) / 255
        self.roofs = soft(roofs * step(150, 162, np.where(hue < 100, 0, hue)) + roofs * step(100, 130, hue) * (hue < 165) > 0.4, 1)
        self.green = soft(green) * (1 - self.sky) * (1 - self.roofs)
        self.pink = soft(pink) * (1 - self.sky)
        # Firs, hedges and ferns in the shade.
        dark = step(120, 145, hue) * step(200, 180, hue) * step(0.3, 0.5, sat) * step(0.5, 0.3, self.light)
        self.shade = soft(dark) * (1 - self.sky) * (1 - self.roofs)
        self.up = np.mgrid[0:H, 0:W][0] / H
        # The lawn, but not the hedges on it.
        self.path = soft((hue > 18) & (hue < 52) & (sat < 0.5) & (self.light > 0.42) & (self.up > 0.42), 1.5)

    def save(self, name, picture):
        out = Image.fromarray((np.clip(picture, 0, 1) * 255).round().astype('uint8'))
        out.save(ASSETS / f'art/village-{name}.webp', quality=82, method=6)
        print(name)


def snow_on(picture, points, thick, rng):
    """A drift along a ridge: lumpy on top, blue underneath, with the ink line of the picture."""
    points = np.array(points, float)
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(points, axis=0).T))]
    at = np.arange(0, along[-1], 1.5)
    xs, ys = np.interp(at, along, points[:, 0]), np.interp(at, along, points[:, 1])
    ys = nd.gaussian_filter1d(ys, 3, mode='nearest')
    ends = np.minimum(1, np.minimum(at, along[-1] - at) / (thick * 1.8)) ** 0.5
    lumps = nd.gaussian_filter1d(rng.random(len(at)), thick * 0.7, mode='nearest')
    lumps = 0.75 + 0.6 * (lumps - lumps.min()) / max(1e-6, np.ptp(lumps))
    drips = nd.gaussian_filter1d(rng.random(len(at)), 4, mode='nearest')
    drips = (drips - drips.min()) / max(1e-6, np.ptp(drips))
    big = 3
    mask = Image.new('L', (W * big, H * big))
    outline = [*zip(xs, ys - thick * ends * lumps), *zip(xs[::-1], (ys + thick * (0.15 + 0.6 * drips ** 2) * ends)[::-1])]
    ImageDraw.Draw(mask).polygon([(x * big, y * big) for x, y in outline], fill=255)
    mask = np.asarray(mask.resize((W, H), Image.LANCZOS)) / 255
    middle = np.zeros((H, W))
    rows = np.arange(H)[:, None]
    base = np.interp(np.arange(W), *zip(*sorted(zip(xs, ys))))
    middle = np.clip((rows - (base - thick * 0.75)) / (thick * 1.3), 0, 1)
    body = ramp(middle, '#ffffff', '#f4f8ff', '#b9cdf0', '#7f93cf')
    ink = np.clip(nd.maximum_filter(mask, 3) - mask, 0, 1) * 0.8
    picture = picture * (1 - ink[..., None]) + INK * ink[..., None]
    return mix(picture, body, mask)


def winter(v):
    rng = np.random.default_rng(12)
    light = np.clip(v.light, 0, 1)
    # Cold and a little grey everywhere, but windows and lanterns stay warm.
    warm = step(0.62, 0.8, v.art[..., 0]) * step(0.18, 0.4, v.art[..., 0] - v.art[..., 2])
    grey = light[..., None] * np.array([0.92, 1.0, 1.16])
    picture = mix(v.art, grey, 0.4 * (1 - warm))
    lift = noise(rng, 26)
    snow = ramp(step(0.04, 0.8, light + 0.22 * (lift - 0.5)), '#1c2350', '#5a6db0', '#a9bfe8', '#d9e6fb', '#f7faff')
    picture = mix(picture, snow, np.clip(v.green * 1.15, 0, 1) * 0.96)
    dusted = step(0.1, 0.3, light) * step(0.35, 0.6, noise(rng, 9))
    picture = mix(picture, ramp(step(0.05, 0.42, light), '#1c2350', '#6f86c0', '#cfddf6', '#ffffff'), v.shade * step(0.5, 0.75, v.up) * dusted * 0.85)
    frost = ramp(step(0.05, 0.7, light), '#2a2358', '#7d78bd', '#c9c6f0', '#f6f4ff')
    picture = mix(picture, frost, v.pink * 0.85)
    picture = mix(picture, ramp(step(0.05, 0.5, light), '#26305f', '#8da2d6', '#e3edff', '#ffffff'), v.roofs * 0.9)
    # Trodden, so that the path can still be followed.
    trodden = step(0.4, 0.62, noise(rng, 18))
    picture = mix(picture, ramp(light, '#2c3058', '#7f86b0', '#dfe8fb', '#ffffff'), v.path * (0.45 + 0.35 * trodden))
    for points, thick in LEDGES:
        picture = snow_on(picture, points, thick, rng)
    return picture


def spots(mask, count, rng):
    ys, xs = np.nonzero(mask > 0.6)
    pick = rng.choice(len(ys), min(count, len(ys)), replace=False)
    return xs[pick], ys[pick]


def scatter(picture, xs, ys, shape, colors, rng, sizes):
    """Lays small painted petals or leaves on the picture. The nearer to the front, the larger."""
    big = 3
    layer = Image.new('RGBA', (W * big, H * big))
    draw = ImageDraw.Draw(layer)
    for x, y in sorted(zip(xs, ys), key=lambda p: p[1]):
        size = rng.uniform(*sizes) * (0.55 + 0.75 * y / H) * big
        shape(draw, x * big, y * big, size, rng.uniform(0, 6.28), colors[rng.integers(len(colors))])
    layer = np.asarray(layer.resize((W, H), Image.LANCZOS)) / 255
    # They take on some of the light where they lie.
    around = nd.gaussian_filter(picture @ [0.3, 0.59, 0.11], 9)
    return mix(picture, layer[..., :3] * (0.62 + 0.55 * around)[..., None], layer[..., 3])


def leaf(draw, x, y, size, turn, color):
    t = np.linspace(0, 1, 9)
    side = np.sin(np.pi * t) * 0.42
    px, py = np.r_[t - 0.5, t[::-1] - 0.5] * size * 2, np.r_[side, -side[::-1]] * size
    c, s = np.cos(turn), np.sin(turn)
    outline = [(x + a * c - b * s, y + (a * s + b * c) * 0.7) for a, b in zip(px, py)]
    draw.polygon(outline, fill=color, outline='#2a1024')
    draw.line([outline[0], outline[8]], fill='#2a1024', width=1)


def flower(draw, x, y, size, turn, color):
    for k in range(5):
        a = turn + k * 1.257
        cx, cy, r = x + np.cos(a) * size * 0.6, y + np.sin(a) * size * 0.5, size * 0.46
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color, outline='#8a3f78')
    r = size * 0.28
    draw.ellipse([x - r, y - r, x + r, y + r], fill='#ffd85c')


# The middle of its foot, its width, and whether it has a face. VillageScene.tsx lights the ones with a face.
PUMPKINS = [(1296, 716, 46, True), (1420, 722, 38, False), (1396, 734, 30, False), (704, 556, 34, True), (560, 832, 62, True), (606, 842, 40, False), (520, 846, 34, False), (972, 800, 44, False)]


def pumpkin(picture, x, y, width, face):
    parts = [Image.open(ASSETS / f'painted/pumpkin-{k}.webp').convert('RGBA') for k in range(4 if face else 1)]
    whole = parts[0]
    for part in parts[1:]:
        whole = Image.alpha_composite(whole, part)
    size = round(width * 1.18), round(width * 1.18 * whole.height / whole.width)
    layer = Image.new('RGBA', (W, H))
    shadow = Image.new('L', (W, H))
    ImageDraw.Draw(shadow).ellipse([x - width * 0.62, y - width * 0.16, x + width * 0.62, y + width * 0.14], fill=170)
    shadow = nd.gaussian_filter(np.asarray(shadow) / 255, 3)
    layer.alpha_composite(whole.resize(size, Image.LANCZOS), (x - size[0] // 2, round(y - size[1] * 0.95)))
    layer = np.asarray(layer) / 255
    picture = picture * (1 - shadow[..., None]) + INK * shadow[..., None]
    return mix(picture, layer[..., :3] * 0.94, layer[..., 3])


def autumn(v):
    rng = np.random.default_rng(10)
    light = np.clip(v.light, 0, 1)
    where = step(0.32, 0.68, noise(rng, 46) * 0.6 + noise(rng, 15) * 0.4)
    gold = ramp(light, '#24101c', '#8a4712', '#e3981f', '#ffdf7a', '#fff3c0')
    red = ramp(light, '#260b1c', '#8c2412', '#e0561c', '#ffa94d', '#ffe3a8')
    leaves = mix(gold, red, where)
    lawn = ramp(light, '#1f1420', '#6d5a1e', '#b99a35', '#e8d078', '#fff0bb')
    ground = step(0.56, 0.68, v.up)
    picture = mix(v.art, v.art * np.array([1.06, 0.97, 0.86]), 1 - v.sky)
    picture = mix(picture, mix(leaves, lawn, ground * 0.8), v.green * 0.93)
    picture = mix(picture, ramp(light, '#2a0a24', '#8a1f3a', '#d9483c', '#ff9c66', '#ffdcb0'), v.pink * step(0.75, 0.4, v.up) * 0.8)
    floor = np.clip(v.green + v.path, 0, 1) * step(0.5, 0.6, v.up)
    xs, ys = spots(floor, 900, rng)
    picture = scatter(picture, xs, ys, leaf, ['#e0561c', '#f0a02c', '#b8321c', '#ffcf5a', '#8a3a14'], rng, (3, 6))
    for place in sorted(PUMPKINS, key=lambda p: p[1]):
        picture = pumpkin(picture, *place)
    return picture


def spring(v):
    rng = np.random.default_rng(4)
    light = np.clip(v.light, 0, 1)
    fresh = np.clip(v.art * np.array([1.06, 1.14, 0.96]) + 0.015, 0, 1)
    picture = mix(v.art, fresh, v.green)
    crowns = step(0.17, 0.09, v.up)
    blossom = ramp(np.clip(light * 1.15, 0, 1), '#4a1748', '#c25a9a', '#ffaed2', '#ffe3ef', '#ffffff')
    some = step(0.3, 0.5, noise(rng, 22))
    picture = mix(picture, blossom, v.green * crowns * (0.72 + 0.28 * some))
    picture = mix(picture, blossom, v.pink * crowns * 0.85)
    # Climbing plants and hedges in bloom.
    hedge = v.green * step(0.15, 0.24, v.up) * step(0.64, 0.56, v.up)
    xs, ys = spots(hedge, 520, rng)
    picture = scatter(picture, xs, ys, flower, ['#ffb3d6', '#fff0f6', '#ff8fc0'], rng, (2.8, 4.8))
    floor = v.green * step(0.58, 0.66, v.up)
    xs, ys = spots(floor, 260, rng)
    picture = scatter(picture, xs, ys, flower, ['#fff6fa', '#ffd0e4', '#cdb8ff', '#fff2a8'], rng, (2, 3.8))
    xs, ys = spots(v.path, 260, rng)
    return scatter(picture, xs, ys, leaf, ['#ffb9d8', '#ffe1ee', '#ff94c2'], rng, (2, 3.6))


if __name__ == '__main__':
    village = Village()
    for paint in (winter, spring, autumn):
        if not sys.argv[1:] or paint.__name__ in sys.argv[1:]:
            village.save(paint.__name__, paint(village))
