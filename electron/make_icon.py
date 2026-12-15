#!/usr/bin/env python3
# 从一张 PNG 生成桌面端所需的全部图标（ICO / ICNS / PNG）
# 用法：先在 build/ 放一张 icon.png（建议 512x512 或更大），然后运行：
#   python3 make_icon.py
# 需要 Pillow：pip install pillow
import os, struct
from PIL import Image

BUILD = os.path.join(os.path.dirname(__file__), 'build')
src = os.path.join(BUILD, 'icon.png')
if not os.path.exists(src):
    raise SystemExit('请把源图放到 build/icon.png')

im = Image.open(src).convert('RGBA')

# --- ICO (Windows) ---
sizes = [16, 32, 48, 64, 128, 256]
pngs = []
for s in sizes:
    tmp = os.path.join(BUILD, f'_tmp_{s}.png')
    im.resize((s, s), Image.LANCZOS).save(tmp, 'PNG')
    pngs.append((s, open(tmp, 'rb').read()))
    os.remove(tmp)
header = struct.pack('<HHH', 0, 1, len(pngs))
offset = 6 + 16 * len(pngs)
entries, blobs = b'', b''
for s, data in pngs:
    w = 0 if s == 256 else s
    entries += struct.pack('<BBBBHHII', w, w, 0, 0, 1, 32, len(data), offset)
    blobs += data
    offset += len(data)
open(os.path.join(BUILD, 'icon.ico'), 'wb').write(header + entries + blobs)
print('生成 build/icon.ico')

# --- PNG (Linux / AppImage，至少 256x256) ---
im.resize((512, 512), Image.LANCZOS).save(os.path.join(BUILD, 'icon512.png'), 'PNG')
print('生成 build/icon512.png')

# --- ICNS (macOS) ---
pairs = [('icp4', 16), ('icp5', 32), ('ic07', 128), ('ic08', 256), ('ic09', 512), ('ic10', 1024)]
body = b''
for typ, size in pairs:
    tmp = f'/tmp/_icns_{typ}.png'
    im.resize((size, size), Image.LANCZOS).save(tmp, 'PNG')
    data = open(tmp, 'rb').read()
    os.remove(tmp)
    body += typ.encode() + struct.pack('>I', 8 + len(data)) + data
open(os.path.join(BUILD, 'icon.icns'), 'wb').write(b'icns' + struct.pack('>I', 8 + len(body)) + body)
print('生成 build/icon.icns')
