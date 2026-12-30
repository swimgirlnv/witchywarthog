#!/usr/bin/env python3
"""Cuts the post owl out of the Enchanted Owl card, as a wing, a tail and a body that move on their own.

    pip install numpy scipy pillow
    curl -o owl.png https://i.imgur.com/2HtdLXw.png
    python3 art/owl-post/cut.py owl.png

The other wing is the same picture, turned around. Coordinates are pixels of the card, which is 1024 x 1024.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

OUT = Path(__file__).resolve().parents[2] / 'src/assets/painted'
S = 2  # Works at twice the size for smooth edges.
INK = np.array([22, 12, 34]) / 255
SIZE = 1024 * S

card = Image.open(sys.argv[1]).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
pixels = np.asarray(card) / 255


def shape(points):
    mask = Image.new('L', (SIZE, SIZE))
    ImageDraw.Draw(mask).polygon([(x * S, y * S) for x, y in points], fill=255)
    return np.asarray(mask) > 0


def mirrored(points, middle=512.5):
    """The left half of something even on both sides, and the right half that goes with it."""
    return points + [(2 * middle - x, y) for x, y in reversed(points)]


# Loose outlines that run through the dark ink between the owl and what is around it.
WING = [
    (262, 58), (268, 100), (270, 140), (276, 172), (290, 205), (299, 232), (302, 250), (308, 250), (326, 282), (342, 318), (352, 350),
    (357, 342), (366, 334), (374, 352), (370, 385), (360, 410), (362, 436), (380, 462), (401, 477), (401, 500), (398, 530), (396, 556),
    (398, 580), (400, 602), (408, 618), (412, 636), (400, 656), (380, 672), (364, 668), (358, 655), (330, 653), (322, 646), (318, 632),
    (290, 630), (264, 612), (264, 602), (240, 590), (222, 578), (222, 568), (232, 556), (196, 551), (186, 533), (208, 512), (190, 506),
    (163, 480), (164, 470), (190, 466), (168, 452), (146, 420), (147, 414), (178, 414), (146, 385), (128, 338), (127, 328), (134, 326),
    (170, 344), (186, 350), (172, 326), (162, 298), (163, 290), (172, 290), (200, 302), (222, 312), (186, 270), (165, 225), (156, 190), (158, 150),
    (166, 128), (172, 130), (180, 160), (194, 192), (225, 230), (252, 258), (236, 226), (227, 190), (226, 150), (234, 105), (250, 74),
]
TAIL = mirrored([
    (512, 700), (470, 640), (428, 645), (400, 676), (368, 708), (366, 722), (356, 760), (358, 782), (372, 778), (384, 776), (420, 770),
    (424, 790), (418, 796), (400, 786), (380, 790), (362, 806), (350, 835), (358, 866), (384, 886), (412, 890), (440, 880),
    (446, 905), (462, 922), (482, 934), (490, 932), (500, 962), (512, 982),
])
BODY = mirrored([
    (512, 258), (480, 259), (456, 270), (452, 280), (446, 262), (440, 232), (440, 208), (434, 208), (420, 228), (417, 246), (412, 250), (405, 236),
    (398, 240), (396, 262), (400, 285), (392, 276), (390, 284), (396, 308), (404, 322), (398, 320), (398, 332), (391, 334), (390, 352), (394, 362),
    (389, 362), (390, 380), (398, 398), (390, 415), (378, 452), (384, 455), (396, 440), (394, 466), (402, 474), (401, 520), (400, 566), (412, 606), (430, 632), (450, 655),
    (446, 676), (450, 698), (462, 712), (490, 713), (505, 700), (512, 668),
])
# What the outlines alone can't keep out: the grey haze around the card and a gold chip between two feathers.
HAZE = (pixels.max(2) - pixels.min(2) < 0.2) & (pixels.max(2) < 0.75) & shape([(110, 40), (300, 40), (300, 200), (200, 260), (160, 420), (110, 420)])
CHIP = (pixels[..., 0] > pixels[..., 2]) & shape([(205, 195), (255, 195), (255, 262), (205, 262)]) & (pixels.max(2) < 0.95)
STRAY = nd.binary_dilation(CHIP, iterations=3) | HAZE

light = pixels.max(2) > 0.36


def cut(name, points, box, grow=5, width=None):
    area = shape(points) & ~STRAY
    core = nd.binary_opening(light & area, iterations=1)
    labels, count = nd.label(core)
    sizes = nd.sum(core, labels, range(1, count + 1))
    core = np.isin(labels, 1 + np.where(sizes > 500)[0])
    whole = nd.binary_closing(np.pad(core, 60), iterations=20)[60:-60, 60:-60] | core
    whole = nd.binary_fill_holes(whole)
    # An ink outline of an even width, as on the cards.
    alpha = np.clip((grow - nd.distance_transform_edt(~whole) / S) / 0.8 + 0.5, 0, 1)
    # Inside, the picture as it is. Outside the lit shapes, ink, so that nothing else on the card shows.
    keep = np.clip(1 - nd.distance_transform_edt(~core) / S / 2.2, 0, 1)[..., None]
    color = pixels * keep + INK * (1 - keep)
    x, y, w, h = (v * S for v in box)
    picture = Image.fromarray((np.dstack([color, alpha])[y:y + h, x:x + w] * 255).round().astype('uint8'))
    picture = picture.resize((round(box[2] * 0.75), round(box[3] * 0.75)), Image.LANCZOS)
    picture.save(OUT / f'post-owl-{name}.webp', quality=86, method=6)


cut('wing', WING, (112, 44, 304, 640))
cut('tail', TAIL, (336, 624, 352, 372))
cut('body', BODY, (366, 196, 292, 528))
