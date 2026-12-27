"""Draws the three templates that a painter, or an image model, fills in: faces-template.png, mouths-template.png and stuffs-template.png.

    python3 tools/skins/templates.py

All are 1536 x 1024. A box of the faces has the lines on which the eyes, the nose and the mouth lie;
build.py counts on them. The mouths have an empty sheet, and the painted faces go along to show the style.
"""
import os

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
SKIN, LINE = (222, 170, 136), (120, 80, 60)


def faces():
    im = Image.new('RGB', (1536, 1024), SKIN)
    d = ImageDraw.Draw(im)
    for col in range(4):
        for row in range(2):
            x, y = col * 384, row * 512
            for ex in (96, 288):
                d.ellipse([x + ex - 40, y + 200 - 22, x + ex + 40, y + 200 + 22], outline=LINE, width=4)
                d.line([x + ex - 48, y + 145, x + ex + 48, y + 145], fill=LINE, width=8)
            d.line([x + 192, y + 220, x + 176, y + 310, x + 200, y + 316], fill=LINE, width=5)
            d.line([x + 140, y + 400, x + 244, y + 400], fill=LINE, width=6)
    im.save(os.path.join(HERE, 'faces-template.png'), optimize=True)


def mouths():
    Image.new('RGB', (1536, 1024), SKIN).save(os.path.join(HERE, 'mouths-template.png'), optimize=True)  # painted lines would stay in the picture


def stuffs():
    im = Image.new('L', (1536, 1024), 150)
    d = ImageDraw.Draw(im)
    for col in range(3):
        for row in range(2):
            if (col + row) % 2:
                d.rectangle([col * 512, row * 512, col * 512 + 511, row * 512 + 511], fill=136)
    im.save(os.path.join(HERE, 'stuffs-template.png'), optimize=True)


faces()
mouths()
stuffs()
