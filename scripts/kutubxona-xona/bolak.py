"""`xona.py -- bolak ...` chizgan choy stoli bo'laklarini tayyor yuzlar ustiga chetini yumshatib qo'yadi: python bolak.py <png papkasi>"""
import glob, os, re, sys
from PIL import Image, ImageDraw, ImageFilter
for p in glob.glob(os.path.join(sys.argv[1], 'bolak_*.png')):
    n, f, x, y = re.fullmatch(r'bolak_(\w)_(\w\w)_(\d+)_(\d+)\.png', os.path.basename(p)).groups()
    asos = os.path.join(sys.argv[1], f'yuz_{n}_{f}.png'); r = Image.open(asos).convert('RGB'); b = Image.open(p).convert('RGB')
    m = Image.new('L', b.size, 0); ImageDraw.Draw(m).rectangle((5, 5, b.width - 6, b.height - 6), fill=255)
    r.paste(b, (int(x), int(y)), m.filter(ImageFilter.GaussianBlur(2))); r.save(asos); print(n, f, b.size)
