#!/usr/bin/env python3
"""Paints the drawings in art/painted in the look of the card art, one picture for each moving part.

    pip install numpy scipy pillow resvg-py
    python3 art/paint.py              # everything
    python3 art/paint.py cat cauldron # only these

Each <g id> in a drawing becomes src/assets/painted/<drawing>-<id>.webp, the size of the whole drawing, so that
the parts line up when they are stacked. What the attributes on a shape mean:
    t       coat (sleek fur, with each lock its own shape), fur, feather, scale, metal, stone, wood, glass, cloth, glow or flat. Smooth without it.
    a       the way fur, feathers, scales or wood grain run, in degrees. 0 is right and 90 is down.
    from    x,y that they run away from, instead of a.
    round   how far in from the edge the shape keeps rising. A small number gives a flat face with a round edge.
    size    how large the strokes, feathers or scales are.
    ink     the width of the outline. 0 for none.
    rim     the color of the light along the left edge, or none.
"""
import io, math, sys, zlib
import xml.etree.ElementTree as ET
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import resvg_py
from PIL import Image, ImageDraw
from scipy import ndimage as nd

sys.path.insert(0, str(Path(__file__).parent))
from fur import Fur

HERE = Path(__file__).parent
OUT = HERE.parent / 'src/assets/painted'
INK = np.array([22, 12, 34]) / 255
NIGHT = np.array([34, 14, 74]) / 255
WARM = np.array([255, 240, 205]) / 255
CREAM = np.array([255, 238, 208]) / 255
ROSE = np.array([244, 142, 186]) / 255
TEAL = np.array([92, 224, 244]) / 255
LIGHT = np.array([0.42, -0.72, 0.55])


def ramp(base, tone):
    """The colors of the card art: indigo in the shade, the color itself, then a little rose, then cream."""
    base = np.broadcast_to(base, (*np.shape(tone), 3))
    deep = mix(base * 0.42, NIGHT, 0.42)
    color = mix(deep, base, step(0.06, 0.46, tone))
    color = mix(color, mix(np.clip(base * 1.18, 0, 1), ROSE, 0.2), step(0.5, 0.72, tone))
    return mix(color, mix(base, CREAM, 0.78), step(0.76, 0.96, tone))


def rgb(text):
    text = text.lstrip('#')
    return np.array([int(text[i:i + 2], 16) for i in (0, 2, 4)]) / 255


def mix(a, b, k):
    k = np.asarray(k)[..., None] if np.ndim(k) else k
    return a * (1 - k) + b * k


def step(low, high, x):
    x = np.clip((x - low) / (high - low), 0, 1)
    return x * x * (3 - 2 * x)


class Painter:
    def __init__(self, path):
        root = ET.parse(path).getroot()
        for node in root.iter():
            node.tag = node.tag.split('}')[-1]
        self.name = path.stem
        self.box = [float(v) for v in root.get('viewBox').split()]
        self.out = int(root.get('width'))
        self.w = self.out * 2
        self.s = self.w / self.box[2]
        self.h = round(self.box[3] * self.s)
        # Line widths and strokes are measured against the size the drawing is shown at.
        self.u = self.w / float(root.get('unit', 128))
        self.cool = root.get('cool')
        self.layers = [node for node in root if node.tag == 'g']

    color = staticmethod(rgb)

    def raster(self, node):
        plain = ET.Element(node.tag, {k: v for k, v in node.attrib.items() if k not in ('t', 'a', 'from', 'round', 'size', 'ink', 'rim', 'to', 'n', 'bend', 'wild', 'order', 'tone', 'flow', 'strand', 'hook', 'plump', 'blunt', 'quill')})
        plain.extend(list(node))
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{" ".join(map(str, self.box))}" width="{self.w}" height="{self.h}">'
               f'{ET.tostring(plain, encoding="unicode")}</svg>')
        data = bytes(resvg_py.svg_to_bytes(svg_string=svg))
        return np.asarray(Image.open(io.BytesIO(data)).convert('RGBA').resize((self.w, self.h))) / 255

    def noise(self, rng, size):
        cells = (max(2, int(self.h / size) + 2), max(2, int(self.w / size) + 2))
        grid = nd.zoom(rng.random(cells), (self.h / (cells[0] - 1), self.w / (cells[1] - 1)), order=3)
        return np.clip(grid[:self.h, :self.w], 0, 1)

    def over(self, canvas, color, alpha):
        """Lays a color over the canvas. The canvas keeps premultiplied color."""
        alpha = np.clip(alpha, 0, 1)[..., None]
        canvas[..., :3] = color * alpha + canvas[..., :3] * (1 - alpha)
        canvas[..., 3:] = alpha + canvas[..., 3:] * (1 - alpha)

    def flow(self, node, normal):
        """The direction that fur and grain run in, for every pixel."""
        if node.get('from'):
            x, y = map(float, node.get('from').split(','))
            yy, xx = np.mgrid[0:self.h, 0:self.w]
            return np.arctan2(yy - (y - self.box[1]) * self.s, xx - (x - self.box[0]) * self.s)
        if node.get('a'):
            return np.full((self.h, self.w), math.radians(float(node.get('a'))))
        return np.arctan2(normal[1], normal[0]) + math.pi / 2

    def spots(self, rng, mask, gap):
        """Points spread evenly over a mask."""
        ys, xs = np.mgrid[0:self.h:gap, 0:self.w:gap]
        ys = (ys + rng.uniform(-0.45, 0.45, ys.shape) * gap).ravel()
        xs = (xs + rng.uniform(-0.45, 0.45, xs.shape) * gap).ravel()
        iy, ix = np.clip(ys, 0, self.h - 1).astype(int), np.clip(xs, 0, self.w - 1).astype(int)
        keep = mask[iy, ix] > 0.5
        return xs[keep], ys[keep], ix[keep], iy[keep]

    @staticmethod
    def hair(x, y, angle, length, width, bend):
        """A stroke that starts wide, curves, and ends in a point."""
        left, right = [], []
        for k in (0, 0.3, 0.65, 1):
            at = angle + bend * k
            px, py = x + math.cos(at) * length * k, y + math.sin(at) * length * k
            half = width * (0.55 + 0.45 * math.sin(math.pi * min(1, k + 0.25))) * (1 - k) ** 0.7
            nx, ny = -math.sin(at) * half, math.cos(at) * half
            left.append((px + nx, py + ny))
            right.append((px - nx, py - ny))
        return left + right[::-1]

    def tufts(self, rng, mask, normal, flow, size):
        """Breaks up the edge of a furry shape."""
        picture = Image.fromarray((mask * 255).astype('uint8'))
        draw = ImageDraw.Draw(picture)
        edge = (mask > 0.5) & (nd.distance_transform_edt(mask > 0.5) < size * 0.45)
        xs, ys, ix, iy = self.spots(rng, edge, max(3, size * 0.55))
        for x, y, i, j in zip(xs, ys, ix, iy):
            out = np.array([normal[0][j, i], normal[1][j, i]])
            along = np.array([math.cos(flow[j, i]), math.sin(flow[j, i])])
            if out @ along < -0.35:
                continue
            way = out * 0.45 + along
            draw.polygon(self.hair(x, y, math.atan2(way[1], way[0]), size * rng.uniform(0.35, 0.85), size * 0.24, rng.uniform(-0.3, 0.3)), fill=255)
        return np.asarray(picture) / 255

    def strokes(self, rng, mask, flow, gap, length, width, spread=0.22):
        """Two pictures of strokes that follow the flow: how dark, and how light."""
        layers = [Image.new('L', (self.w, self.h)) for _ in range(2)]
        draws = [ImageDraw.Draw(layer) for layer in layers]
        xs, ys, ix, iy = self.spots(rng, mask, gap)
        for x, y, i, j in zip(xs, ys, ix, iy):
            pick = rng.integers(2)
            draws[pick].polygon(self.hair(x, y, flow[j, i] + rng.normal(0, spread), length * rng.uniform(0.6, 1.3), width * rng.uniform(0.6, 1.3), rng.uniform(-0.35, 0.35)), fill=int(rng.uniform(130, 255)))
        return [np.asarray(layer) / 255 for layer in layers]

    def plumes(self, rng, mask, flow, size, is_scale):
        """Rows of feathers or scales, each over the one below. Returns the light, the outlines, and a tint for each."""
        light, lines, tint = (Image.new('L', (self.w, self.h), v) for v in (128, 0, 128))
        dl, di, dt = map(ImageDraw.Draw, (light, lines, tint))
        long, half = (0.95, 0.56) if is_scale else (1.7, 0.5)
        cy, cx = nd.center_of_mass(mask)
        way = flow[int(cy), int(cx)]
        ux, uy = math.cos(way), math.sin(way)
        reach = max(self.w, self.h)
        rows = []
        for r in np.arange(-reach, reach, size * (0.62 if is_scale else 0.85)):
            shift = size * 0.5 * (len(rows) % 2)
            rows.append([(cx + ux * r - uy * (c + shift), cy + uy * r + ux * (c + shift)) for c in np.arange(-reach, reach, size)])
        for row in reversed(rows):
            for x, y in row:
                i, j = int(np.clip(x, 0, self.w - 1)), int(np.clip(y, 0, self.h - 1))
                if not (0 <= x < self.w and 0 <= y < self.h) or not mask[max(0, j - int(size)):j + int(size) + 1, max(0, i - int(size)):i + int(size) + 1].any():
                    continue
                at = way + rng.normal(0, 0.05 if is_scale else 0.1)
                points = []
                for k in np.linspace(-1, 1, 15):
                    along = (1 - abs(k) ** (2.4 if is_scale else 1.7)) * long * size
                    across = k * half * size * (1 if is_scale else 1 - 0.25 * (1 - abs(k)))
                    points.append((x + math.cos(at) * along - math.sin(at) * across, y + math.sin(at) * along + math.cos(at) * across))
                shade = int(rng.uniform(95, 165))
                dl.polygon(points, fill=70)
                inner = [(px + (x - px) * 0.22 - math.cos(at) * size * 0.1, py + (y - py) * 0.22 - math.sin(at) * size * 0.1) for px, py in points]
                dl.polygon(inner, fill=165)
                di.polygon(points, fill=0)
                di.line(points, fill=255, width=max(1, round(self.u * 0.42)))
                if not is_scale:
                    di.line([(x, y), (x + math.cos(at) * long * size * 0.8, y + math.sin(at) * long * size * 0.8)], fill=120, width=max(1, round(self.u * 0.25)))
                dt.polygon(points, fill=shade)
        return [np.asarray(layer) / 255 for layer in (light, lines, tint)]

    def paint(self, canvas, node, rng):
        kind = node.get('t', 'smooth')
        if kind in ('locks', 'form', 'stroke'):
            return getattr(self.fur, kind)(canvas, node, rng)
        pixels = self.raster(node)
        mask = pixels[..., 3]
        if not mask.any():
            return
        if kind == 'flat' or node.get('fill') == 'none':
            color = pixels[..., :3]
            return self.over(canvas, color, mask)

        u = self.u
        base = rgb(node.get('fill'))
        size = float(node.get('size', {'fur': 6, 'feather': 8, 'scale': 6}.get(kind, 5))) * u
        opacity = float(node.get('opacity', 1))
        full = mask / max(opacity, 1e-3) if opacity < 1 else mask

        if kind == 'glow':
            depth = nd.distance_transform_edt(full > 0.5) / u
            heart = step(0, max(1.5, depth.max() * 0.8), depth)
            swirl = self.noise(rng, 7 * u)
            color = mix(mix(base * 0.72, base, step(0, 0.35, heart)), WARM, np.clip(step(0.35, 1, heart * (0.7 + 0.5 * swirl)), 0, 1) * 0.85)
            return self.outline(canvas, node, rng, full, depth, None, color, opacity)

        def slope(shape, soft):
            inside = nd.distance_transform_edt(shape > 0.5) - nd.distance_transform_edt(shape <= 0.5)
            gy, gx = np.gradient(nd.gaussian_filter(inside, soft))
            size = np.hypot(gx, gy) + 1e-6
            return -gx / size, -gy / size

        normal = slope(full, 2 * u)
        flow = self.flow(node, normal)
        if kind == 'fur':
            full = self.tufts(rng, full, normal, flow, size)
        depth = nd.distance_transform_edt(full > 0.5) / u

        # A rounded surface, lit from the upper left.
        round_by = float(node.get('round', 13))
        rise = np.clip(depth / round_by, 0, 1)
        height = round_by * u * np.sqrt(np.clip(1 - (1 - rise) ** 2, 0, 1))
        height = nd.gaussian_filter(height, 1.1 * u)
        gy, gx = np.gradient(height)
        up = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
        lit = (-gx * LIGHT[0] - gy * LIGHT[1] + LIGHT[2]) * up
        rows = np.where((full > 0.5).any(axis=1))[0]
        fall = np.clip((np.arange(self.h) - rows[0]) / max(1, rows[-1] - rows[0]), 0, 1)[:, None]
        tone = 0.12 + 0.72 * np.clip(lit, 0, 1) + 0.14 * (1 - fall) + (0.05 if kind in ('coat', 'metal') else 0.16) * (self.noise(rng, 9 * u) - 0.5)

        dark = light = np.zeros_like(tone)
        tint = np.full_like(tone, 0.5)
        if kind == 'fur':
            dark, light = self.strokes(rng, full, flow, size * 0.42, size * 1.15, size * 0.13)
            dark, light = dark * (0.35 + 0.75 * step(0.75, 0.3, tone)), light * step(0.3, 0.8, tone) * 0.75
        elif kind in ('feather', 'scale'):
            relief, lines, tint = self.plumes(rng, full, flow, size, kind == 'scale')
            tone = tone + (relief - 0.5) * 0.4
            dark = lines * 0.85
        elif kind in ('wood', 'cloth'):
            dark, light = self.strokes(rng, full, flow, 2.6 * u, 11 * u if kind == 'wood' else 8 * u, 0.5 * u, 0.06)
            dark, light = dark * 0.6, light * 0.35
        elif kind != 'coat':
            # Engraved lines in the shade, and flecks in the light.
            around = np.arctan2(normal[1], normal[0]) + math.pi / 2
            dark, light = self.strokes(rng, full, around, 2.3 * u, 5.5 * u, 0.42 * u, 0.08)
            shade = step(0.62, 0.3, tone)
            dark, light = dark * shade * (0.9 if kind != 'glass' else 0), light * (0.3 if kind == 'metal' else 0.18) * (1 - shade)
            if kind == 'stone':
                fleck = nd.gaussian_filter(rng.random(tone.shape), 0.35 * u)
                fleck = (fleck - fleck.mean()) / fleck.std()
                tone = tone + np.clip(fleck, -2, 2) * 0.03
            if kind == 'metal':
                # Polished: the light comes back a second time in the shade.
                dark, light = dark * 0.35, light * 0
                tone = tone + 0.22 * step(0.16, 0.07, tone) * step(1.2, 3, depth)

        # Painted in a few soft bands instead of an even fade.
        tone = np.clip(tone, 0, 1)
        banded = 0.5 * tone + 0.5 * (step(0.24, 0.32, tone) * 0.4 + step(0.52, 0.6, tone) * 0.35 + step(0.82, 0.88, tone) * 0.25)
        color = ramp(base, banded)
        color = color * (0.8 + 0.4 * tint[..., None])
        color = mix(color, INK, dark * 0.85)
        color = mix(color, mix(base, WARM, 0.6), light)
        if kind in ('metal', 'glass'):
            shine = step(0.9, 0.985, lit) if kind == 'metal' else step(0.95, 0.99, lit)
            color = mix(color, WARM, shine * 0.75)

        # Cream light along the upper right edge, and light from the magic behind it along the left.
        rim = node.get('rim', 'none' if node.get('ink') == '0' else '#5ce0f4')
        if rim != 'none':
            soft = slope(full, 1.6 * u)
            wide = 1.5 + 2.6 * self.noise(rng, 11 * u)
            facing = step(0.45, 0.85, soft[0] * 0.62 - soft[1] * 0.78)
            color = mix(color, mix(base, CREAM, 0.88), facing * step(0.7, 1, depth) * step(wide + 0.4, wide - 0.4, depth) * 0.92)
            facing = step(0.4, 0.8, -soft[0] * 0.9 + soft[1] * 0.35)
            color = mix(color, rgb(rim), facing * step(0.7, 1, depth) * step(wide + 0.4, wide - 0.4, depth) * 0.9)
        color = np.clip(color, 0, 1)
        if kind == 'glass':
            opacity *= 1
            clear = 0.42 + 0.58 * step(3.5, 0.8, depth) + 0.5 * step(0.9, 0.98, lit)
            return self.outline(canvas, node, rng, full, depth, normal, color, opacity * np.clip(clear, 0, 1))
        self.outline(canvas, node, rng, full, depth, normal, color, opacity)

    def outline(self, canvas, node, rng, mask, depth, normal, color, opacity):
        """Adds the shape with an ink line that is heavier on the shaded side."""
        width = float(node.get('ink', 1.25))
        if width == 0:
            return self.over(canvas, color, mask * opacity)
        weight = width * (0.72 + 0.6 * self.noise(rng, 8 * self.u))
        if normal is not None:
            weight = weight * (1 + 0.35 * np.clip(normal[0] * 0.5 + normal[1] * 0.8, -0.6, 1))
        outside = nd.distance_transform_edt(mask <= 0.5) / self.u
        soft = 0.5 / self.u + 0.12
        line = step(weight * 0.62 + soft, weight * 0.62 - soft, np.where(mask > 0.5, depth, outside))
        self.over(canvas, color, mask * opacity)
        self.over(canvas, np.broadcast_to(INK, color.shape), line)

    def seed(self, layer, at=''):
        # The same picture every time, whatever else is painted.
        return np.random.default_rng(zlib.crc32(f'{self.name}-{layer.get("id")}{at}'.encode()))

    def run(self):
        # Each row of locks has its own seed, so that changing one leaves the others as they were.
        furry = [(node, self.seed(layer, f'-{at}')) for layer in self.layers for at, node in enumerate(layer) if node.get('t') in ('locks', 'form', 'stroke')]
        if furry:
            self.fur = Fur(self)
            self.fur.light(furry)
        for layer in self.layers:
            rng = self.seed(layer)
            canvas = np.zeros((self.h, self.w, 4))
            for at, node in enumerate(layer):
                self.paint(canvas, node, self.seed(layer, f'-{at}') if node.get('t') in ('locks', 'form', 'stroke') else rng)
            alpha = canvas[..., 3:]
            straight = np.where(alpha > 0, canvas[..., :3] / np.maximum(alpha, 1e-6), 0)
            picture = Image.fromarray((np.clip(np.dstack([straight, alpha]), 0, 1) * 255).round().astype('uint8'))
            picture = picture.resize((self.out, round(self.h / 2)), Image.LANCZOS)
            picture.save(OUT / f'{self.name}-{layer.get("id")}.webp', quality=84, alpha_quality=90, method=6)
        return self.name


def work(path):
    return Painter(path).run()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    wanted = sys.argv[1:]
    files = [p for p in sorted((HERE / 'painted').glob('*.svg')) if not wanted or p.stem in wanted]
    with ProcessPoolExecutor() as pool:
        for name in pool.map(work, files):
            print(name)
