"""Fur and feathers for paint.py, painted the way the card art does it: every lock is a shape of its own.

A drawing whose <g>s hold these two materials gets them:
    t="locks"  A row of locks. They start along d and end along the path in `to`. n is how many, size how wide, bend how
               much they curve (negative for the other way), hook how much the tip does, wild how uneven they are, order="back" lays the first on top.
               For feathers and scales: plump lets short ones be wide, blunt over 1 rounds the tip, and quill="1" adds one.
    t="form"   A smooth part, such as a face or a leg. flow says which way its hair runs, as "x,y,degrees" for a few places,
               strand how long the hairs are, round how far in from the edge it curves.
    t="stroke" A line along d that swells and ends in points. size is its width.
A `cool` color on the drawing itself changes the blue light on its left.
    t="cel"    A clean shape, as on the cards: a smooth change of color, one crisp shadow and one crisp line of light.
               The color goes from fill, over mid if there is one, to far, in the direction a (0 is right, 90 is down).
               sun is where the light comes from, lit how wide its line is and glint its color. dark is how wide the
               shadow on the other side is. cool is a second line of light, coolwide how wide, coolsun from where.
All take fill, ink (the width of the outline), tone (lighter or darker, from -1 to 1) and rim="0" for no light on the edge.
"""
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

INK = np.array([20, 11, 32]) / 255
COOL = [np.array(c) / 255 for c in ([34, 82, 160], [44, 158, 224], [128, 226, 255])]
WARM = [np.array(c) / 255 for c in ([226, 112, 128], [250, 176, 140], [255, 234, 200])]


def step(low, high, x):
    x = np.clip((np.asarray(x, float) - low) / (high - low), 0, 1)
    return x * x * (3 - 2 * x)


def mix(a, b, k):
    k = np.asarray(k)[..., None]
    return a * (1 - k) + b * k


def ramp(base, tone):
    """Night in the shade, the color itself, then a lighter and warmer one."""
    base = np.broadcast_to(base, (*np.shape(tone), 3))
    pale = base.mean(-1)
    night = base * (0.3 + 0.25 * pale[..., None]) * 0.55 + 0.45 * mix(np.array([24, 12, 52]) / 255, np.array([128, 62, 128]) / 255, pale)
    light = np.clip(mix(base * 1.3, np.array([235, 160, 225]) / 255, 0.2), 0, 1)
    top = mix(light, np.array([255, 232, 236]) / 255, 0.5)
    color = mix(night, base, step(0.05, 0.5, tone))
    color = mix(color, light, step(0.5, 0.82, tone))
    return mix(color, top, step(0.86, 1.1, tone))


def curve(d, count):
    """Points spread evenly along a path of M, L, Q and C, with absolute places only."""
    import re
    parts = re.findall(r'([MLQC])([^MLQC]*)', d)
    points, at = [], None
    for name, text in parts:
        v = np.array([float(x) for x in re.findall(r'-?\d*\.?\d+', text)]).reshape(-1, 2)
        if name == 'M':
            at = v[0]
            points.append(at)
            continue
        size = {'L': 1, 'Q': 2, 'C': 3}[name]
        for i in range(0, len(v), size):
            p = [at, *v[i:i + size]]
            for k in np.linspace(0, 1, 25)[1:]:
                q = p
                while len(q) > 1:
                    q = [a * (1 - k) + b * k for a, b in zip(q, q[1:])]
                points.append(q[0])
            at = p[-1]
    points = np.array(points)
    if count == 0:
        return points
    along = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(points, axis=0).T))])
    goal = np.linspace(0, along[-1], count) if count > 1 else [along[-1] / 2]
    return np.stack([np.interp(goal, along, points[:, i]) for i in (0, 1)], 1)


K = 24


class Fur:
    def __init__(self, painter):
        self.p = painter
        self.u, self.s, self.w, self.h = painter.u, painter.s, painter.w, painter.h
        self.cool = COOL
        if painter.cool:
            glow = painter.color(painter.cool)
            self.cool = [glow * 0.5, glow, mix(glow, np.ones(3), 0.5)]

    def place(self, points):
        return (np.asarray(points, float) - self.p.box[:2]) * self.s

    def shapes(self, node, rng):
        """The middle line and half the width of every lock in a row."""
        n = int(node.get('n', 8))
        roots, tips = self.place(curve(node.get('d'), n)), self.place(curve(node.get('to'), n))
        size, bend, wild = float(node.get('size', 5)) * self.u, float(node.get('bend', 0.25)), float(node.get('wild', 0.3))
        locks = []
        for root, tip in zip(roots, tips):
            way = tip - root
            long = np.hypot(*way)
            aside = np.array([-way[1], way[0]])
            tip = tip + wild * (way * rng.uniform(-0.35, 0.25) + aside * rng.uniform(-0.2, 0.2))
            way = tip - root
            aside = np.array([-way[1], way[0]])
            turn = bend * rng.uniform(1 - wild, 1 + wild)
            # Out to one side, and back in a hook at the tip.
            hook = float(node.get('hook', 0.08)) * np.sign(bend) * rng.uniform(0.4, 1.4)
            a, b = root + way * 0.35 + aside * turn, root + way * 0.86 + aside * (turn * 0.75 + hook)
            k = np.linspace(0, 1, K + 1)[:, None]
            spine = (1 - k) ** 3 * root + 3 * (1 - k) ** 2 * k * a + 3 * (1 - k) * k ** 2 * b + k ** 3 * tip
            k = k[:, 0]
            half = min(size, long * float(node.get('plump', 0.42))) * rng.uniform(1 - wild * 0.6, 1 + wild * 0.6) * 0.5
            wide = half * 1.25 * step(-0.12, 0.34, k) * (1 - k ** float(node.get('blunt', 1))) ** 0.72
            locks.append((spine, wide))
        order = list(range(n))
        return [locks[i] for i in (order[::-1] if node.get('order') == 'back' else order)]

    @staticmethod
    def sides(spine):
        way = np.gradient(spine, axis=0)
        way /= np.hypot(*way.T)[:, None] + 1e-9
        return np.stack([-way[:, 1], way[:, 0]], 1)

    def ring(self, spine, wide):
        aside = self.sides(spine)
        return np.concatenate([spine + aside * wide[:, None], (spine - aside * wide[:, None])[::-1]])

    def light(self, layers):
        """Where the outside edge of the whole animal is, and which way it faces."""
        mask = Image.new('L', (self.w, self.h))
        draw = ImageDraw.Draw(mask)
        full = np.zeros((self.h, self.w), bool)
        for node, rng in layers:
            if node.get('t') == 'stroke':
                continue
            if node.get('t') == 'locks':
                for spine, wide in self.shapes(node, rng):
                    draw.polygon([tuple(p) for p in self.ring(spine, wide)], fill=255)
            else:
                full |= self.p.raster(node)[..., 3] > 0.5
        full |= np.asarray(mask) > 0
        full = nd.binary_fill_holes(full)
        self.depth = nd.distance_transform_edt(full) / self.u
        soft = nd.gaussian_filter(nd.distance_transform_edt(full) - nd.distance_transform_edt(~full), 3 * self.u)
        gy, gx = np.gradient(soft)
        size = np.hypot(gx, gy) + 1e-6
        self.nx, self.ny = -gx / size, -gy / size

    def edge(self, color, x, y, nx, ny, power=1.0):
        """Adds the blue light on the left and the warm light on the right to colors at these places."""
        i, j = np.clip(x, 0, self.w - 1).astype(int), np.clip(y, 0, self.h - 1).astype(int)
        depth, gx, gy = self.depth[j, i], self.nx[j, i], self.ny[j, i]
        for shades, facing, local, wide in ((self.cool, -gx - 0.1 * gy, -nx - 0.25 * ny, 8), (WARM, gx - 0.3 * gy, nx - 0.45 * ny, 5)):
            near = step(wide, wide * 0.25, depth) * step(0.25, 0.75, facing)
            k = np.clip(near * (0.3 + 0.7 * step(-0.35, 0.8, local)) * 1.05 * power, 0, 1)
            glow = mix(mix(np.broadcast_to(shades[0], color.shape), shades[1], step(0.3, 0.65, k)), shades[2], step(0.72, 1, k))
            color = mix(color, glow, step(0.12, 0.6, k) * 0.94)
        return color

    def locks(self, canvas, node, rng):
        base, u = self.p.color(node.get('fill')), self.u
        ink = float(node.get('ink', 0.55)) * u
        lift, power = float(node.get('tone', 0)), float(node.get('rim', 1))
        picture = Image.fromarray((np.clip(canvas, 0, 1) * 255).astype('uint8'), 'RGBA')
        draw = ImageDraw.Draw(picture)
        across = np.linspace(-1, 1, 13)
        middle = (across[1:] + across[:-1]) / 2
        for spine, wide in self.shapes(node, rng):
            aside = self.sides(spine)
            # The line stops before the root, so that a lock grows out of the fur behind it.
            line = ink * step(0.02, 0.4, np.linspace(0, 1, K + 1))
            draw.polygon([tuple(p) for p in self.ring(spine, wide + line)], fill=(*(INK * 255).astype(int), 255))
            tip = spine[-1] + (spine[-1] - spine[-2]) * 0.4
            draw.polygon([tuple(spine[-3] + aside[-3] * (wide[-3] + line[-3])), tuple(tip), tuple(spine[-3] - aside[-3] * (wide[-3] + line[-3]))], fill=(*(INK * 255).astype(int), 255))
            grid = spine[:, None] + aside[:, None] * (wide[:, None] * across)[..., None]
            k = ((np.arange(K) + 0.5) / K)[:, None]
            normal = aside[:-1, None] * middle[None, :, None]
            up = 0.55 * normal[..., 0] - 0.8 * normal[..., 1]
            hairs = rng.normal(0, 1, len(middle))
            tone = 0.33 + lift * 0.4 + 0.3 * up - 0.26 * (1 - step(0, 0.55, k)) + 0.14 * np.sin(np.pi * k) + 0.075 * hairs * np.sin(np.pi * np.minimum(1, k * 1.2)) + rng.normal(0, 0.06)
            # The far side turns into the shade in one clean step.
            tone = tone - 0.15 * step(-0.25, -0.5, up)
            centers = (grid[:-1, :-1] + grid[1:, :-1] + grid[:-1, 1:] + grid[1:, 1:]) / 4
            color = self.edge(ramp(base, tone), centers[..., 0], centers[..., 1], normal[..., 0], normal[..., 1], power)
            color = (np.clip(color, 0, 1) * 255).astype(int)
            for i in range(K):
                for j in range(len(middle)):
                    draw.polygon([tuple(grid[i, j]), tuple(grid[i, j + 1]), tuple(grid[i + 1, j + 1]), tuple(grid[i + 1, j])], fill=(*color[i, j], 255))
            if node.get('quill'):
                quill = 0.16 * u * (1 - np.linspace(0, 1, K + 1))[:-4]
                draw.polygon([tuple(p) for p in self.ring(spine[:-4], quill + 0.3)], fill=(*(np.clip(ramp(base, np.array([0.12]))[0], 0, 1) * 255).astype(int), 255))
        canvas[...] = np.asarray(picture) / 255

    def stroke(self, canvas, node, rng):
        """A line that swells and ends in points, such as a whisker or a mark."""
        spine = self.place(curve(node.get('d'), 90))
        k = np.linspace(0, 1, 90)
        wide = float(node.get('size', 1)) * self.u * 0.5 * np.sin(np.pi * k ** float(node.get('round', 0.8))) ** 0.6
        picture = Image.fromarray((np.clip(canvas, 0, 1) * 255).astype('uint8'), 'RGBA')
        draw = ImageDraw.Draw(picture)
        ink = float(node.get('ink', 0)) * self.u
        if ink:
            draw.polygon([tuple(p) for p in self.ring(spine, wide + ink)], fill=(*(INK * 255).astype(int), 255))
        base = self.p.color(node.get('fill'))
        plain = node.get('rim') == '0'
        aside = self.sides(spine) * wide[:, None]
        for i in range(89):
            # Each piece reaches under the next one, so that no gaps show.
            far = min(i + 2, 89)
            points = [spine[i] + aside[i], spine[far] + aside[far], spine[far] - aside[far], spine[i] - aside[i]]
            shade = 1 if plain else 1.1 - 0.3 * k[i] - 0.15 * step(0.6, 1, k[i])
            draw.polygon([tuple(p) for p in points], fill=(*(np.clip(base * shade, 0, 1) * 255).astype(int), 255))
        canvas[...] = np.asarray(picture) / 255

    def cel(self, canvas, node, rng):
        u = self.u
        whole = self.p.raster(node)[..., 3]
        rows, cols = np.nonzero(whole > 0.5)
        pad = int(6 * u)
        top, left = max(0, rows.min() - pad), max(0, cols.min() - pad)
        cut = np.s_[top:rows.max() + pad, left:cols.max() + pad]
        mask = whole[cut]
        solid = mask > 0.5
        get = lambda name, usual: float(node.get(name, usual))

        way = math.radians(get('a', 90))
        yy, xx = np.mgrid[:mask.shape[0], :mask.shape[1]]
        along = xx * math.cos(way) + yy * math.sin(way)
        low, high = along[solid].min(), along[solid].max()
        k = np.clip((along - low) / max(1, high - low), 0, 1)
        near, far = self.p.color(node.get('fill')), self.p.color(node.get('far', node.get('fill')))
        if node.get('mid'):
            mid = self.p.color(node.get('mid'))
            color = np.where(k[..., None] < 0.5, mix(near, mid, step(0, 0.5, k)), mix(mid, far, step(0.5, 1, k)))
        else:
            color = mix(near, far, step(0.05, 0.95, k))

        inside = nd.distance_transform_edt(solid)
        color = np.clip(color * (0.96 + 0.1 * step(0, 3.5 * u, inside))[..., None], 0, 1)
        color = color + (nd.gaussian_filter(rng.normal(0, 1, mask.shape), 0.25 * u) * 0.022)[..., None]

        def crescent(angle, wide):
            """The part along one side of the shape, thick in the middle and gone at the ends."""
            angle = math.radians(angle)
            moved = nd.shift(mask, (-math.sin(angle) * wide * u, -math.cos(angle) * wide * u), order=1)
            return nd.gaussian_filter(np.clip(mask - moved, 0, 1), 0.14 * u)

        sun = get('sun', -60)
        dark, lit = get('dark', 1.6), get('lit', 1.3)
        if dark:
            # Darker and stronger, so that gold turns to amber and not to gray.
            shade = np.clip(color, 0, 1) ** 1.7 * np.array([0.86, 0.62, 0.82]) + np.array([0.03, 0, 0.05])
            color = mix(color, np.clip(shade, 0, 1), 0.88 * crescent(sun + 180, dark))
        if node.get('cool'):
            glow = self.p.color(node.get('cool'))
            color = mix(color, glow, 0.95 * crescent(get('coolsun', 180), get('coolwide', 1.5)))
        if lit:
            color = mix(color, self.p.color(node.get('glint', '#fff4d8')), 0.95 * crescent(sun, lit))

        part = canvas[cut]
        self.p.over(part, np.clip(color, 0, 1), mask * get('opacity', 1))
        ink = get('ink', 1.15) * u
        if ink:
            away = np.where(solid, inside, nd.distance_transform_edt(~solid))
            weight = ink * (0.5 + 0.12 * self.p.noise(rng, 20 * u)[cut])
            self.p.over(part, np.broadcast_to(INK, color.shape), step(weight + 0.8, weight - 0.8, away))

    def form(self, canvas, node, rng):
        base, u = self.p.color(node.get('fill')), self.u
        lift, power = float(node.get('tone', 0)), float(node.get('rim', 1))
        mask = self.p.raster(node)[..., 3]
        solid = mask > 0.5
        inside = nd.distance_transform_edt(solid)
        gy, gx = np.gradient(nd.gaussian_filter(inside - nd.distance_transform_edt(~solid), 1.5 * u))
        size = np.hypot(gx, gy) + 1e-6
        ex, ey = -gx / size, -gy / size
        reach = float(node.get('round', 12)) * u
        rise = np.clip(inside / reach, 0, 1)
        height = nd.gaussian_filter(reach * np.sqrt(np.clip(1 - (1 - rise) ** 2, 0, 1)), 1.6 * u)
        gy, gx = np.gradient(height)
        up = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
        tone = 0.08 + lift * 0.4 + 0.66 * np.clip((-0.5 * gx + 0.62 * gy + 0.55) * up, 0, 1)
        yy, xx = np.mgrid[0:self.h, 0:self.w]

        if node.get('flow'):
            marks = np.array([[float(v) for v in mark.split(',')] for mark in node.get('flow').split()])
            spots = self.place(marks[:, :2])
            near = [1 / ((xx - x) ** 2 + (yy - y) ** 2 + (2 * u) ** 2) ** 1.5 for x, y in spots]
            angle = np.arctan2(sum(w * math.sin(math.radians(a)) for w, a in zip(near, marks[:, 2])), sum(w * math.cos(math.radians(a)) for w, a in zip(near, marks[:, 2])))
        else:
            angle = np.arctan2(ey, ex) + math.pi / 2

        rows, cols = np.nonzero(solid)
        color = np.zeros((self.h, self.w, 3))
        color[solid] = self.edge(ramp(base, tone[solid]), cols, rows, ex[solid], ey[solid], power * step(2.6, 0.8, inside[solid] / u))
        picture = Image.fromarray((np.clip(color, 0, 1) * 255).astype('uint8'), 'RGB')
        long = float(node.get('strand', 7)) * u
        if long:
            draw = ImageDraw.Draw(picture)
            gap = max(2, 0.6 * u)
            ys, xs = np.mgrid[rows.min():rows.max() + 1:gap, cols.min():cols.max() + 1:gap]
            ys = np.clip(ys + rng.uniform(-gap, gap, ys.shape), 0, self.h - 1).ravel()
            xs = np.clip(xs + rng.uniform(-gap, gap, xs.shape), 0, self.w - 1).ravel()
            for x, y in rng.permutation(np.stack([xs, ys], 1)):
                i, j = int(x), int(y)
                if not solid[j, i]:
                    continue
                at, turn, reach = angle[j, i] + rng.normal(0, 0.09), rng.normal(0, 0.12), long * rng.uniform(0.5, 1.25)
                k = np.linspace(0, 1, 6)
                spine = np.stack([x + np.cumsum(np.cos(at + turn * k)) * reach / 6, y + np.cumsum(np.sin(at + turn * k)) * reach / 6], 1)
                mid = spine[2]
                mi, mj = int(np.clip(mid[0], 0, self.w - 1)), int(np.clip(mid[1], 0, self.h - 1))
                if not solid[mj, mi]:
                    continue
                shade = np.array([tone[mj, mi] + rng.normal(0, 0.07 - 0.04 * base.mean())])
                paint = self.edge(ramp(base, shade), mid[:1], mid[1:], ex[mj, mi][None], ey[mj, mi][None], power * step(2.6, 0.8, inside[mj, mi] / u))[0]
                draw.polygon([tuple(p) for p in self.ring(spine, 0.34 * u * np.sin(np.pi * (0.12 + 0.88 * k)) * rng.uniform(0.5, 1.2))], fill=tuple((np.clip(paint, 0, 1) * 255).astype(int)))
        color = np.asarray(picture) / 255
        ink = float(node.get('ink', 0.7))
        self.p.over(canvas, color, mask)
        if ink:
            outside = nd.distance_transform_edt(~solid)
            weight = ink * u * (0.65 + 0.6 * self.p.noise(rng, 9 * u)) * (1 + 0.3 * (ey * 0.8 - ex * 0.2))
            line = step(weight * 0.6 + 1, weight * 0.6 - 0.6, np.where(solid, inside, outside))
            self.p.over(canvas, np.broadcast_to(INK, color.shape), line)
