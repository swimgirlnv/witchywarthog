#!/usr/bin/env python3
"""Repaints the forest, the valley and the study for dawn, day, dusk and night, and cuts out their skies.

    pip install numpy scipy pillow
    python3 art/skies.py              # all three
    python3 art/skies.py forest       # only this one

Writes src/assets/art/<place>-<part>.webp, and src/assets/<place>-sky.webp, which clouds are drawn through.
The village isn't here, because VillageScene.css lights it while the page is open.
Positions are pixels of the picture that is read.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ASSETS = Path(__file__).parent.parent / 'src/assets'

PLACES = {
    'forest': {
        'picture': '6kHA8Dd',
        # Points that are certainly sky, from which the rest of it is found.
        'seeds': [(850, 40), (700, 90), (520, 120), (560, 330), (450, 330), (900, 440), (1000, 410), (1080, 330), (1290, 180),
                  (1550, 130), (1320, 420), (740, 470), (930, 510), (1130, 540), (60, 160), (640, 520), (1300, 400)],
        'tolerance': 38,
        'darker': 15,
        'bottom': 575,
        # Leaves and hills that have the color of the sky.
        'land': [
            [(1560, 340), (1836, 300), (1836, 600), (1440, 600), (1440, 510), (1530, 450)],
            [(0, 300), (100, 300), (150, 340), (200, 380), (330, 370), (440, 410), (520, 490), (640, 575), (0, 575)],
            [(1240, 500), (1420, 480), (1420, 600), (1130, 600), (1150, 550)],
        ],
    },
    'valley': {
        'picture': 'Db4bw2e',
        'seeds': [(560, 20), (600, 90), (720, 60), (560, 50), (1280, 40), (1280, 150), (1420, 120), (1560, 100), (1600, 200),
                  (900, 250), (1150, 270), (720, 240), (1300, 220), (1700, 230), (1430, 40), (420, 80), (470, 40)],
        'tolerance': 48,
        'darker': 22,
        'bottom': 340,
        'land': [
            [(0, 0), (240, 0), (330, 80), (420, 190), (470, 340), (0, 340)],
            [(1850, 60), (1920, 60), (1920, 340), (1850, 340)],
        ],
    },
}

# The sky from top to bottom, then the light on the land: its color, its brightness and how much color is left.
PARTS = {
    'dawn': {'sky': ['#6f74c4', '#e59ab4', '#ffd9a0'], 'light': (1.12, 0.96, 0.98), 'gain': 1.08, 'color': 0.95},
    'day': {'sky': ['#3f93dc', '#8fd0f2', '#e4f6ec'], 'light': (1.1, 1.06, 0.92), 'gain': 1.4, 'color': 1.05},
    'dusk': {'sky': ['#43257e', '#cf4d76', '#ff9a4d'], 'light': (1.2, 0.84, 0.84), 'gain': 0.88, 'color': 1.0},
    'night': {'sky': ['#070a2b', '#16205c', '#2f4a86'], 'light': (0.62, 0.74, 1.12), 'gain': 0.62, 'color': 0.8},
}

rgb = lambda code: np.array([int(code[i:i + 2], 16) for i in (1, 3, 5)], float)
smooth = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))


def find_sky(picture, place):
    """How much of each pixel is sky, and the color that the sky would have there without stars and runes."""
    height, width = picture.shape[:2]
    bottom, tolerance = place['bottom'], place['tolerance']
    area = nd.gaussian_filter(picture, (1, 1, 0))[:bottom]
    y, x = np.mgrid[0:bottom, 0:width] / np.array([bottom, width]).reshape(2, 1, 1)
    curves = np.stack([x ** i * y ** j for i in range(4) for j in range(5)], -1)
    land = Image.new('L', (width, bottom))
    for shape in place['land']:
        ImageDraw.Draw(land).polygon(shape, fill=255)
    # At the top the sky itself has dark clouds, but those are bluer than any leaf.
    is_blue = (area[..., 2] - area[..., 1] > 24) & (area[..., 2] - area[..., 0] > 12) & (y < 0.42)
    darker = np.where(nd.binary_opening(is_blue, iterations=2), 48, place['darker'])
    tolerance = np.where(darker == 48, tolerance * 1.5, tolerance)
    is_land = np.asarray(land) > 0
    known = np.zeros((bottom, width), bool)
    for seed_x, seed_y in place['seeds']:
        known[max(0, seed_y - 9):seed_y + 9, seed_x - 9:seed_x + 9] = True
    # Fits a smooth sky to what is known, takes in the pixels that match it, and repeats.
    for _ in range(14):
        fit = np.linalg.lstsq(curves[known], area[known], rcond=None)[0]
        model = curves @ fit
        # Leaves and branches are darker than the sky behind them, so less is allowed on that side.
        off = np.maximum(np.abs(area - model).max(-1), (model - area).mean(-1) * tolerance / darker)
        known = nd.binary_opening((off < tolerance) & nd.binary_dilation(known, iterations=45) & ~is_land)
    share = np.clip((tolerance * 1.35 - off) / (tolerance * 0.7), 0, 1) * nd.binary_dilation(known, iterations=3) * ~is_land
    # Fades into the haze of the land.
    share = share * smooth((bottom - np.arange(bottom)) / 70)[:, None]
    sky = np.zeros((height, width))
    sky[:bottom] = share
    full = np.zeros_like(picture)
    full[:bottom] = model
    return nd.gaussian_filter(sky, 0.8), full


def light_land(picture, part, strength=1.0):
    gray = picture.mean(-1, keepdims=True)
    lit = (gray + (picture - gray) * part['color']) * part['light']
    # Bright spots don't burn out in the sun, because this bends the curve instead of cutting it off.
    lit = 255 * (1 - (1 - np.clip(lit / 255, 0, 1)) ** part['gain']) if part['gain'] > 1 else lit * part['gain']
    return picture + (lit - picture) * strength


def glow_of(picture):
    """Crystals, runes and flames, which keep their own light."""
    top, low = picture.max(-1), picture.min(-1)
    bright = smooth((top - 170) / 60) * smooth((top - low - 25) / 60 + smooth((top - 225) / 25))
    return nd.gaussian_filter(bright, 1.2)[..., None]


def save(pixels, name):
    path = ASSETS / f'art/{name}.webp'
    Image.fromarray(np.clip(pixels, 0, 255).astype('uint8')).save(path, quality=80, method=6)
    print(path.name, path.stat().st_size // 1024, 'KB')


def paint_outdoors(name):
    place = PLACES[name]
    picture = np.asarray(Image.open(ASSETS / f"art/{place['picture']}.webp").convert('RGB')).astype(float)
    height, width = picture.shape[:2]
    sky, model = find_sky(picture, place)
    alpha = Image.fromarray((sky * 255).astype('uint8'))
    Image.merge('LA', (Image.new('L', alpha.size, 255), alpha)).convert('RGBA').resize((width // 2, height // 2)).save(
        ASSETS / f'{name}-sky.webp', quality=60, alpha_quality=70, method=6)
    down = np.arange(height) / place['bottom']
    for part_name, part in PARTS.items():
        stops = np.array([rgb(code) for code in part['sky']])
        colors = np.stack([np.interp(down, [0, 0.55, 1], stops[:, c]) for c in range(3)], -1)[:, None]
        # Stars, runes and brush strokes are what differs from the smooth sky, and stay.
        detail = (picture - model) * (0.35 if part_name == 'day' else 0.8)
        glow = glow_of(picture) * (0.55 if part_name == 'day' else 0.85)
        land = light_land(picture, part) * (1 - glow) + picture * glow
        # The air far away takes the color of the sky, most where the land meets it.
        haze = (np.exp(-(np.arange(height) - place['bottom']) ** 2 / (2 * 130 ** 2)) * 0.22)[:, None, None]
        land = land * (1 - haze * (1 - glow)) + haze * (1 - glow) * stops[2] * (0.5 if part_name == 'night' else 1)
        save(land * (1 - sky[..., None]) + (colors + detail) * sky[..., None], f'{name}-{part_name}')


# The window of the study: the glass, and the round pane with the moon.
GLASS = [(815, 390), (815, 262), (822, 236), (836, 212), (858, 192), (882, 212), (896, 236), (903, 262), (903, 390)]


def paint_study():
    picture = np.asarray(Image.open(ASSETS / 'art/sEbyX4w.webp').convert('RGB')).astype(float)
    height, width = picture.shape[:2]
    y, x = np.mgrid[0:height, 0:width].astype(float)
    pane = Image.new('L', (width * 4, height * 4))
    ImageDraw.Draw(pane).polygon([(a * 4, b * 4) for a, b in GLASS], fill=255)
    pane = np.asarray(pane.resize((width, height))) / 255
    # Lead and stone are darker or less blue than the night between them.
    blue = smooth((picture[..., 2] - picture[..., 0] - 14) / 22) * smooth((picture[..., 2] - 62) / 26)
    moon = np.hypot(x - 859, y - 209) < 17
    glass = nd.gaussian_filter(pane * np.maximum(blue, moon), 0.5)[..., None]
    alpha = Image.fromarray((glass[..., 0] * 255).astype('uint8'))
    Image.merge('LA', (Image.new('L', alpha.size, 255), alpha)).convert('RGBA').save(ASSETS / 'study-sky.webp', quality=60, alpha_quality=80, method=6)
    # Light falls from the window onto the wall, the chair and the floor.
    beam = np.exp(-(((x - 850) / 330) ** 2 + ((y - 430) / 260) ** 2))[..., None]
    for part_name, part in PARTS.items():
        if part_name == 'night':
            save(picture, 'study-night')
            continue
        stops = np.array([rgb(code) for code in part['sky']])
        colors = np.stack([np.interp(y, [190, 300, 392], stops[:, c]) for c in range(3)], -1)
        strength = {'dawn': 0.45, 'day': 0.8, 'dusk': 0.4}[part_name]
        room = light_land(picture, part, strength) + beam * stops[1] * strength * 0.3
        save(room * (1 - glass) + colors * glass, f'study-{part_name}')


if __name__ == '__main__':
    for name in sys.argv[1:] or ['forest', 'valley', 'study']:
        paint_study() if name == 'study' else paint_outdoors(name)
