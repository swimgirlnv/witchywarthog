"""Turns the wizard warthog into one of snow, in the four steps that it takes to build it in the village.

    python3 art/snow_warthog.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ASSETS = Path(__file__).parent.parent / 'src/assets'
# How much of the figure stands after each touch, counted from its feet.
STEPS = [0.2, 0.55, 1, 1]
# The lower edge of the hat, from left to right.
HAT = ((0, 110, 150, 270, 470), (292, 278, 238, 207, 192))
SHADE, MIDDLE, LIGHT = (np.array(color, float) for color in ((62, 84, 150), (176, 203, 238), (250, 253, 255)))


def heap(width, height, share, seed):
    """Everything under an uneven, rounded edge."""
    noise = np.random.default_rng(seed)
    across = np.linspace(-1, 1, width)
    wobble = np.convolve(noise.normal(0, 1, width + 160), np.hanning(161) / 80, 'valid') * 60
    top = height * (1 - share) + 70 * across ** 2 + wobble
    # The staff comes last.
    return (np.arange(height)[:, None] > top[None, :]) & (np.arange(width) < 470)


wizard = Image.open(ASSETS / 'art/warthog-wizard.webp').convert('RGBA')
color = np.array(wizard, float)
height, width = color.shape[:2]
bright = np.clip((color[..., :3] @ [0.35, 0.5, 0.15]) / 205, 0, 1) ** 0.55
# Without the finest lines, as if packed by hand.
bright = np.array(Image.fromarray((bright * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.6)), float)[..., None] / 255
snow = np.where(bright < 0.5, SHADE + (MIDDLE - SHADE) * bright * 2, MIDDLE + (LIGHT - MIDDLE) * (bright * 2 - 1))
body = color[..., 3] / 255
for step, share in enumerate(STEPS):
    shape = body * (heap(width, height, share, step) if share < 1 else 1)
    picture = snow.copy()
    if step == 3:
        # The hat and the staff are real.
        down = np.arange(height)[:, None]
        across = np.arange(width)[None, :]
        hand = (down > 372) & (down < 478) & (across < 562)
        real = ((down < np.interp(across, *HAT)) & (across < 470)) | ((across > 505) & ~hand)
        picture = np.where(real[..., None], color[..., :3], snow)
    # A rim of light snow, so that it stands out from the snow on the ground.
    mask = Image.fromarray((shape * 255).astype('uint8'))
    rim = np.array(mask.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1)), float)[..., None] / 255
    shape = shape[..., None]
    picture = picture * shape + np.array([58, 74, 130]) * (1 - shape)
    result = Image.fromarray(np.dstack([picture, rim[..., 0] * 255]).clip(0, 255).astype('uint8'))
    result.resize((width * 440 // height, 440), Image.LANCZOS).save(ASSETS / f'walkers/snow-warthog-{step}.webp', quality=84, method=6)
