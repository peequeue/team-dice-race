# Slices the UI kit and mini-game sheets into single images for CSS border-image.
# Run from the repo root: python3 tools/slice_ui.py
import os
from PIL import Image

out = 'web/img/ui'
os.makedirs(out, exist_ok=True)
kit = Image.open('art/ui-kit.png').convert('RGBA')
cuts = {
    'panel': (0, 0, 48, 48), 'card-gold': (48, 0, 96, 48), 'card-red': (96, 0, 144, 48), 'card-blue': (144, 0, 192, 48),
    'btn-gold': (0, 48, 48, 72), 'btn-gold-down': (48, 48, 96, 72), 'btn-blue': (96, 48, 144, 72), 'btn-blue-down': (144, 48, 192, 72),
    'btn-red': (0, 72, 48, 96), 'btn-red-down': (48, 72, 96, 96), 'btn-off': (96, 72, 144, 96),
    'check-off': (144, 72, 160, 88), 'check-on': (160, 72, 176, 88),
}
for name, box in cuts.items():
    kit.crop(box).save(f'{out}/{name}.png')
picks = Image.open('art/pick-boxes.png').convert('RGBA')
for i, n in enumerate(['pick-idle', 'pick-lit', 'pick-gold']):
    picks.crop((i * 48, 0, i * 48 + 48, 48)).save(f'{out}/{n}.png')
pad = Image.open('art/boss-pad.png').convert('RGBA')
pad.crop((0, 0, 48, 48)).save(f'{out}/pad.png'); pad.crop((48, 0, 96, 48)).save(f'{out}/pad-down.png')
bars = Image.open('art/boss-bars.png').convert('RGBA')
bars.crop((0, 0, 48, 16)).save(f'{out}/bar-frame.png')
bars.crop((0, 16, 24, 32)).save(f'{out}/bar-team.png'); bars.crop((24, 16, 48, 32)).save(f'{out}/bar-boss.png')
stamps = Image.open('art/prc-stamps.png').convert('RGBA')
stamps.crop((0, 0, 96, 32)).save(f'{out}/stamp-approved.png'); stamps.crop((0, 32, 96, 64)).save(f'{out}/stamp-rework.png')
print('ok')
