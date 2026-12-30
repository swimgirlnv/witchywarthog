#!/usr/bin/env python3
"""Paints what comes with a familiar that has reached the last level: its legendary coat and its golden statue.

    pip install numpy pillow
    python3 art/legends.py            # after art/paint.py, whenever a familiar was redrawn

Both are made from the finished pictures of the familiar in src/assets/painted, so they always keep its shape and its
ink. A coat becomes <familiar>-legend-<part>.webp. A statue becomes curio-statue-<familiar>-still.webp, with its glint
in curio-statue-<familiar>-moving.webp.
"""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).parent.parent / 'src/assets/painted'
# The viewBox of the familiars, and of the curiosities.
BOX = (-6, -10, 140, 140)
CURIO = (84, 78)
INK = np.array([22, 12, 34]) / 255

# From the shadows to the lights, at the top and at the bottom.
COATS = {
    'cat': (['#26306e', '#7f9be0', '#f4f8ff'], ['#1c2a6a', '#4a7fd0', '#c4f0ff']),
    'fox': (['#083c5c', '#1fc0a8', '#d8ffd0'], ['#3a1470', '#c044d0', '#ffd0f0']),
    'owl': (['#7a2408', '#f0a020', '#fff6c0'], ['#6a1030', '#e85a28', '#ffd878']),
    'serpent': (['#5a0a18', '#f0501c', '#ffe680'], ['#30082c', '#c01c3c', '#ffa040']),
    'deer': (['#1c4c90', '#6cc8f0', '#ffffff'], ['#28307c', '#7c98ec', '#e4f4ff']),
    'wolf': (['#161c58', '#5450c8', '#d4c8ff'], ['#2c1058', '#a83cb4', '#ffc0e0']),
    'phoenix': (['#141c70', '#2494f0', '#d8ffff'], ['#3a1484', '#8050f0', '#a8f0ff']),
    'raven': (['#6c1c50', '#ec6c70', '#ffecb0'], ['#481458', '#c04088', '#ffb870']),
}
GOLD = ['#5c2a08', '#dc9820', '#fff4b0']

# In the order that FamiliarDrawing.tsx paints them, with the eyes from poses.ts.
PARTS = {
    'cat': ['body', 'tail', 'head'], 'fox': ['body', 'tail', 'head'], 'wolf': ['body', 'tail', 'head'],
    'owl': ['wing-right', 'wing-left', 'body', 'head'], 'serpent': ['tail', 'body', 'head'],
    'deer': ['wing-right', 'wing-left', 'body', 'head'],
    'phoenix': ['tail', 'wing-right', 'wing-left', 'body', 'head'], 'raven': ['tail', 'body', 'head'],
}
EYES = {
    'cat': [(78.6, 19.6, 3.8, 3), (89.6, 19.3, 1.8, 2.8)], 'fox': [(55, 24.3, 3.1, 2.6)],
    'owl': [(55, 63.2, 3.4, 2.4), (73, 63.2, 3.4, 2.4)], 'serpent': [(53.6, 38.2, 2.9, 2.6), (74.4, 38.2, 2.9, 2.6)],
    'deer': [(98.4, 43, 2.4, 1.8)], 'wolf': [(63, 25.4, 2.8, 2.4)], 'phoenix': [(61.4, 41.9, 1.5, 1.1)],
    'raven': [(81.6, 3.8, 2.9, 2.9)],
}


def rgb(text):
    return np.array([int(text[i:i + 2], 16) for i in (1, 3, 5)]) / 255


def ramp(colors, k):
    return np.stack([np.interp(k, [0, 0.5, 1], [rgb(color)[i] for color in colors]) for i in range(3)], -1)


def light(pixels):
    return pixels[..., :3] @ [0.3, 0.59, 0.11]


def load(name):
    return np.asarray(Image.open(OUT / f'{name}.webp').convert('RGBA')) / 255


def recolor(pixels, low, high, top, bottom):
    """Keeps the light and the ink, and swaps the colors."""
    value = light(pixels)
    k = np.clip((value - low) / (high - low), 0, 1)
    down = np.linspace(0, 1, pixels.shape[0])[:, None, None]
    down = np.clip((down - 0.2) / 0.65, 0, 1)
    color = ramp(top, k) * (1 - down) + ramp(bottom, k) * down
    # The ink is the darkest of all.
    painted = np.clip((value - 0.07) / 0.09, 0, 1)[..., None]
    return np.dstack([INK * (1 - painted) + color * painted, pixels[..., 3]]), k * painted[..., 0]


def add_stars(pixels, k, seed):
    """Small stars, where the coat is dark enough to show them."""
    height, width = k.shape
    random = np.random.default_rng(seed)
    sky = Image.new('L', (width * 2, height * 2))
    draw = ImageDraw.Draw(sky)
    places = []
    for x, y in random.uniform(0.04, 0.96, (4000, 2)) * [width, height]:
        around = (slice(int(y) - 5, int(y) + 6), slice(int(x) - 5, int(x) + 6))
        if pixels[..., 3][around].min() < 0.95 or not 0.04 < k[around].mean() < 0.62 or k[around].min() < 0.01:
            continue
        if any((x - a) ** 2 + (y - b) ** 2 < 17 ** 2 for a, b in places):
            continue
        places.append((x, y))
        reach = random.choice([2.5, 4, 7], p=[0.5, 0.33, 0.17])
        x, y, reach, thin = x * 2, y * 2, reach * 2, reach * 0.42
        draw.polygon([(x, y - reach), (x + thin, y - thin), (x + reach, y), (x + thin, y + thin), (x, y + reach), (x - thin, y + thin), (x - reach, y), (x - thin, y - thin)], fill=255)
    glow = np.asarray(sky.filter(ImageFilter.GaussianBlur(5)).resize((width, height), Image.LANCZOS)) / 255
    star = np.asarray(sky.resize((width, height), Image.LANCZOS)) / 255
    shine = np.clip(star + glow * 0.9, 0, 1)[..., None]
    return np.dstack([pixels[..., :3] * (1 - shine) + np.array([1, 1, 0.94]) * shine, pixels[..., 3]])


def save(name, pixels):
    picture = pixels if isinstance(pixels, Image.Image) else Image.fromarray((np.clip(pixels, 0, 1) * 255).round().astype('uint8'), 'RGBA')
    picture.save(OUT / f'{name}.webp', quality=88, method=6)


def span(parts):
    """How dark and how light a familiar gets, without its ink."""
    values = np.concatenate([light(part)[(part[..., 3] > 0.9) & (light(part) > 0.14)] for part in parts.values()])
    return np.percentile(values, 4), np.percentile(values, 96)


def statue(familiar, parts, low, high):
    size = parts['body'].shape[0]
    whole = Image.new('RGBA', (size, size))
    for name in PARTS[familiar]:
        gold, _ = recolor(parts[name], low, high, GOLD, GOLD)
        whole.alpha_composite(Image.fromarray((gold * 255).astype('uint8'), 'RGBA'))
    draw = ImageDraw.Draw(whole)
    zoom = size / BOX[2]
    for x, y, rx, ry in EYES[familiar]:
        x, y, rx, ry = (x - BOX[0]) * zoom, (y - BOX[1]) * zoom, rx * zoom * 1.25, ry * zoom * 1.25
        draw.ellipse([x - rx, y - ry, x + rx, y + ry], fill=(58, 22, 14, 255))
        draw.ellipse([x - rx * 0.55, y - ry * 0.7, x + rx * 0.15, y], fill=(255, 226, 130, 255))
    whole = whole.crop(whole.getbbox())

    scale = 6
    width, height = CURIO[0] * scale, CURIO[1] * scale
    picture = Image.new('RGBA', (width * 2, height * 2))
    draw = ImageDraw.Draw(picture)
    ink = tuple(int(value * 255) for value in INK) + (255,)
    unit = scale * 2
    # The plinth: a wide foot, and a slab of purple stone with a gold band.
    for (left, top, right, bottom), color, shine in [((17, 69, 67, 76.5), (92, 58, 148), (150, 112, 210)), ((21, 61, 63, 69.5), (72, 42, 122), (128, 90, 190))]:
        draw.rounded_rectangle([left * unit, top * unit, right * unit, bottom * unit], unit * 1.4, fill=ink)
        inner = [(left + 1.3) * unit, (top + 1.3) * unit, (right - 1.3) * unit, (bottom - 1.3) * unit]
        draw.rounded_rectangle(inner, unit * 0.7, fill=color + (255,))
        draw.rounded_rectangle([inner[0], inner[1], inner[2], inner[1] + unit * 1.3], unit * 0.6, fill=shine + (255,))
    draw.rounded_rectangle([36 * unit, 63.2 * unit, 48 * unit, 67.4 * unit], unit, fill=(240, 176, 48, 255), outline=ink, width=unit // 2)
    picture = picture.resize((width, height), Image.LANCZOS)
    fit = min(62 * scale / whole.width, 57 * scale / whole.height)
    whole = whole.resize((round(whole.width * fit), round(whole.height * fit)), Image.LANCZOS)
    left, top = (width - whole.width) // 2, round(62.6 * scale) - whole.height
    picture.alpha_composite(whole, (left, max(0, top)))
    save(f'curio-statue-{familiar}-still', picture)

    # A glint on the gold, high on the left where the light comes from.
    solid = np.asarray(whole)
    rows, columns = np.nonzero((solid[..., 3] > 250) & (light(solid / 255) > 0.75))
    best = np.argmin(rows + columns * 0.6)
    x, y = (left + columns[best]) * 2, (max(0, top) + rows[best]) * 2
    glint = Image.new('RGBA', (width * 2, height * 2), (255, 250, 220, 0))
    draw = ImageDraw.Draw(glint)
    reach, thin = 9 * unit / 1.6, unit * 0.75
    draw.polygon([(x, y - reach), (x + thin, y - thin), (x + reach, y), (x + thin, y + thin), (x, y + reach), (x - thin, y + thin), (x - reach, y), (x - thin, y - thin)], fill=(255, 252, 228, 255))
    save(f'curio-statue-{familiar}-moving', glint.resize((width, height), Image.LANCZOS))


def paint(familiar):
    parts = {name: load(f'{familiar}-{name}') for name in PARTS[familiar]}
    low, high = span(parts)
    for index, (name, pixels) in enumerate(parts.items()):
        coat, k = recolor(pixels, low, high, *COATS[familiar])
        save(f'{familiar}-legend-{name}', add_stars(coat, k, len(familiar) * 100 + index))
    statue(familiar, parts, low, high)


if __name__ == '__main__':
    with ProcessPoolExecutor() as pool:
        list(pool.map(paint, PARTS))
