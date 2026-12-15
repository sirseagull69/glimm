# Baut build/icon.ico (16-256) und build/icon.icns aus den PNGs von icon-bauen.js
from PIL import Image
import os
hier = os.path.dirname(os.path.abspath(__file__))
bilder = [Image.open(os.path.join(hier, 'icons', f'{g}.png')).convert('RGBA') for g in (16, 32, 48, 64, 128, 256)]
bilder[-1].save(os.path.join(hier, 'icon.ico'), sizes=[(b.width, b.height) for b in bilder], append_images=bilder[:-1])
Image.open(os.path.join(hier, 'icon-mac.png')).convert('RGBA').save(os.path.join(hier, 'icon.icns'))
