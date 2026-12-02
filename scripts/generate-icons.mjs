/**
 * Zero-dependency PNG icon generator using Node built-in zlib.
 * Generates crisp PWA icons (192x192, 512x512, maskable 512x512, and iOS 180x180)
 * during `npm run build` on GitHub Actions.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function clamp(v, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}

function blend(bg, fg, alpha) {
  const a = clamp(alpha);
  return [
    bg[0] * (1 - a) + fg[0] * a,
    bg[1] * (1 - a) + fg[1] * a,
    bg[2] * (1 - a) + fg[2] * a,
  ];
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / l2);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function renderRadarIcon(size, maskable = false) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const cx = size / 2;
  const cy = size / 2;
  const scale = maskable ? 0.76 : 0.92;
  const maxR = (size / 2) * scale;
  const cornerR = maskable ? 0 : size * 0.22;

  const r1 = maxR * 0.8;
  const r2 = maxR * 0.53;
  const r3 = maxR * 0.26;
  const strokeW = Math.max(1.8, size * 0.02);

  const sweepEndX = cx + r1 * 0.707;
  const sweepEndY = cy - r1 * 0.707;

  const blips = [
    { x: cx + r1 * 0.44, y: cy - r1 * 0.46, r: size * 0.045, color: [52, 211, 153] },
    { x: cx - r1 * 0.45, y: cy - r1 * 0.34, r: size * 0.036, color: [251, 191, 36] },
    { x: cx + r1 * 0.28, y: cy + r1 * 0.48, r: size * 0.036, color: [244, 63, 94] },
    { x: cx, y: cy, r: size * 0.042, color: [248, 250, 252] },
  ];

  for (let y = 0; y < size; y++) {
    const rowOffset = y * (size * 4 + 1);
    raw[rowOffset] = 0;

    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;

      let iconAlpha = 1;
      if (!maskable && cornerR > 0) {
        const qx = Math.abs(px - cx) - (size / 2 - cornerR);
        const qy = Math.abs(py - cy) - (size / 2 - cornerR);
        const outsideDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - cornerR;
        iconAlpha = clamp(0.6 - outsideDist);
      }

      if (iconAlpha <= 0) {
        const idx = rowOffset + 1 + x * 4;
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }

      const tGrad = (px + py) / (2 * size);
      let rgb = blend([30, 27, 75], [15, 23, 42], tGrad);

      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy);

      if (dist <= r1) {
        const angle = Math.atan2(dy, dx);
        if (angle >= -Math.PI / 4 && angle <= 0.12) {
          const sweepStrength = (1 - Math.abs(angle + Math.PI / 8) / (Math.PI / 4)) * 0.35;
          rgb = blend(rgb, [56, 189, 248], sweepStrength * (dist / r1));
        }
      }

      for (const [ringR, ringColor, opacity] of [
        [r1, [99, 102, 241], 0.42],
        [r2, [99, 102, 241], 0.62],
        [r3, [56, 189, 248], 0.82],
      ]) {
        const ringAlpha = clamp(1.1 - Math.abs(dist - ringR) / (strokeW * 0.65)) * opacity;
        if (ringAlpha > 0) rgb = blend(rgb, ringColor, ringAlpha);
      }

      const segDist = distToSegment(px, py, cx, cy, sweepEndX, sweepEndY);
      const needleAlpha = clamp(1.2 - segDist / (strokeW * 0.75)) * 0.95;
      if (needleAlpha > 0) rgb = blend(rgb, [56, 189, 248], needleAlpha);

      for (const blip of blips) {
        const bDist = Math.hypot(px - blip.x, py - blip.y);
        const glow = clamp(1 - bDist / (blip.r * 2.3)) * 0.32;
        if (glow > 0) rgb = blend(rgb, blip.color, glow);
        const core = clamp(1.25 - (bDist - blip.r) / 1.1);
        if (core > 0) rgb = blend(rgb, blip.color, core);
      }

      const idx = rowOffset + 1 + x * 4;
      raw[idx] = Math.round(clamp(rgb[0], 0, 255));
      raw[idx + 1] = Math.round(clamp(rgb[1], 0, 255));
      raw[idx + 2] = Math.round(clamp(rgb[2], 0, 255));
      raw[idx + 3] = Math.round(iconAlpha * 255);
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const targets = [
  { file: 'icon-192.png', size: 192, maskable: false },
  { file: 'icon-512.png', size: 512, maskable: false },
  { file: 'icon-maskable-512.png', size: 512, maskable: true },
  { file: 'apple-touch-icon.png', size: 180, maskable: true },
];

for (const t of targets) {
  const buf = renderRadarIcon(t.size, t.maskable);
  fs.writeFileSync(path.join(outDir, t.file), buf);
}
console.log('Generated PWA icons in public/icons/');
