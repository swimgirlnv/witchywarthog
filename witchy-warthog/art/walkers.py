"""Cuts the wizards and familiars that walk through the village out of their card art.

    pip install "rembg[cpu]" pillow numpy scipy
    python3 art/walkers.py SOURCE

SOURCE is a folder with the full size pictures, named after the wizard, such as owl-oracle.png. Pictures that are cut
out already, like the familiars, are only made smaller. Only use wizards whose picture shows the whole body. Look at each
result: line art without a filled background comes out with holes, so the lion was cut by its own outline instead.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from rembg import new_session, remove
from scipy import ndimage

HEIGHT = 440
OUT = Path(__file__).parent.parent / 'src/assets/walkers'


def cut(picture, session):
    on_white = Image.new('RGBA', picture.size, 'white')
    on_white.alpha_composite(picture)
    mask = np.array(remove(on_white.convert('RGB'), session=session, only_mask=True)) / 255 * np.array(picture)[..., 3] / 255
    # The sigils that float around a wizard are not part of them.
    parts, count = ndimage.label(mask > 0.5)
    largest = 1 + np.argmax(ndimage.sum(mask > 0.5, parts, range(1, count + 1)))
    mask *= ndimage.binary_dilation(parts == largest, iterations=3)
    pixels = np.array(picture)
    pixels[..., 3] = (mask * 255).astype('uint8')
    return Image.fromarray(pixels)


if __name__ == '__main__':
    session = new_session('isnet-general-use')
    for path in sorted(Path(sys.argv[1]).glob('*.png')):
        picture = Image.open(path).convert('RGBA')
        if path.stem.count('-'):
            picture = cut(picture, session)
        picture = picture.crop(picture.getbbox())
        picture = picture.resize((round(picture.width * HEIGHT / picture.height), HEIGHT), Image.LANCZOS)
        picture.save(OUT / f'{path.stem}.webp', quality=82, method=6)
