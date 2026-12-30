#!/usr/bin/env python3
"""Cuts the profile avatars out of the card art, into src/assets/avatars/<avatar id>.webp.

    pip install pillow
    python3 art/avatars.py

To add one, add a line here and an entry with the same id in AVATARS in src/profile/rewards.ts.
"""
from pathlib import Path
from PIL import Image

ASSETS = Path(__file__).parent.parent / 'src/assets'
SIZE = 192

# avatar id, picture in src/assets/art, and the middle and width of the square to cut, in pixels of that picture.
CROPS = '''
warthog 1sk4dDI 265 190 330
salmon-sorcerer Vj8FHHb 270 160 330
bear-battlemage w1wEqgi 250 135 260
monkey-mesmerist GHDEf9X 250 130 260
quokka-quantumist Ow9uRmr 256 140 260
raccoon-runemaster 0zqogTq 235 125 240
sloth-sorcerer GomZGAi 255 130 250
tiger-telekinetic aDqoseD 245 120 220
xerus-xenomancer 2VLf9V2 235 130 240
kangaroo-kinetist 8WEfZnN 230 100 240
narwhal-necromancer BqIMxiH 225 130 260
owl-oracle ymkBQq5 245 130 260
penguin-pyrotechnician UtuPuWa 245 135 250
giraffe-geomancer su0yEJo 250 150 270
elephant-enchanter Y45fnl6 250 120 260
dragon-druid PrIQBeq 270 120 270
lion-luminator CIYwdPF 240 130 260
unicorn-usurper InZdeFY 255 135 250
vulture-vexer GePbOFg 265 145 240
walrus-warlock wRL5JpH 240 140 240
yak-yeller hkxNKhO 255 130 260
zebra-zapper 8jQbB9X 250 130 290
summoner-fox z2dJs40 256 215 330
enchanted-owl 2HtdLXw 256 190 330
transmuted-serpent E9cmtKv 250 150 290
magical-deer Mn4wIH2 270 200 340
spirit-wolf WP7F6ou 256 160 280
miracle-phoenix oEa7XMn 256 200 350
undead-raven wYbpnr4 235 210 350
goblin aM39ntn 245 150 330
vampire uH2NLzg 250 160 270
reaper 56UpjaA 235 110 230
ghost zvjzhBr 250 130 270
treasure Lu4BomI 256 256 460
spell-book XifSj3R 256 256 460
wise-warthog warthog-wizard 320 215 380
'''

(ASSETS / 'avatars').mkdir(exist_ok=True)
for line in CROPS.strip().splitlines():
    name, picture, *numbers = line.split()
    x, y, width = map(int, numbers)
    left, top = x - width // 2, y - width // 2
    card = Image.open(ASSETS / f'art/{picture}.webp').convert('RGBA')
    face = card.crop((left, top, left + width, top + width)).resize((SIZE, SIZE), Image.LANCZOS)
    face.save(ASSETS / f'avatars/{name}.webp', quality=86, method=6)
