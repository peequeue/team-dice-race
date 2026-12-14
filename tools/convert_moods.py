# Converts art/moods-48.png (4 columns: devil, meeting hell, celebrate, oops; one row per avatar)
# into web/js/avatars-moods.js, using the same palette and alphabet as web/js/avatars-hd.js.
# Run from the repo root: python3 tools/convert_moods.py
import re
from PIL import Image

ROWS = ['boot', 'bulldozer', 'sailboat', 'racecar', 'heeler', 'platypus', 'angus', 'viking', 'boss']
MOODS = ['devil', 'hell', 'celebrate', 'oops']
ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

head = open('web/js/avatars-hd.js').read().split('\n')[2]
palette = re.findall(r"'(#[0-9a-f]{6})'", head)
index = {tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)): ALPHABET[k] for k, h in enumerate(palette)}

im = Image.open('art/moods-48.png').convert('RGBA')
out = ['// Mood frames for the 48x48 avatars: devil, meeting hell, celebrate, oops. Generated from art/moods-48.png',
       '// by tools/convert_moods.py. Same palette and alphabet as avatars-hd.js.',
       "export const MOOD_NAMES = ['devil', 'hell', 'celebrate', 'oops'];",
       'export const MOODS = {']
for r, key in enumerate(ROWS):
    out.append(f'  {key}: [')
    for c in range(4):
        rows = []
        for y in range(48):
            line = ''
            for x in range(48):
                p = im.getpixel((c * 48 + x, r * 48 + y))
                line += '.' if p[3] < 128 else index[p[:3]]
            rows.append(line)
        out.append('    ' + repr(''.join(rows)) + ',')
    out.append('  ],')
out.append('};')
open('web/js/avatars-moods.js', 'w').write('\n'.join(out) + '\n')
print('ok')
