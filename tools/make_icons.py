"""Draws the app icon (green tile, yellow pickleball with holes) as PNGs using only the standard library."""
import math, struct, zlib, sys, os

def png(path, size):
    bg, ball, hole, edge = (47, 110, 79), (232, 255, 58), (176, 196, 30), (30, 80, 55)
    cx = cy = size / 2
    R = size * 0.34
    holes = [(0, 0)] + [(math.cos(a) * 0.55, math.sin(a) * 0.55) for a in [i * math.pi / 3 for i in range(6)]]
    hr = R * 0.12
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            px, py = x + 0.5, y + 0.5
            d = math.hypot(px - cx, py - cy)
            c = bg
            if d <= R + size * 0.012: c = edge
            if d <= R:
                c = ball
                for hx, hy in holes:
                    if math.hypot(px - (cx + hx * R), py - (cy + hy * R)) <= hr: c = hole
            row += bytes(c)
        rows.append(bytes(row))
    raw = b''.join(rows)
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) \
        + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f: f.write(data)

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
for name, size in [('icon-192.png', 192), ('icon-512.png', 512), ('apple-touch-icon.png', 180)]:
    png(os.path.join(root, name), size)
print('ok')
