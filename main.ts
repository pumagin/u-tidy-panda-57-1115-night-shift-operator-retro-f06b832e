// Night Shift Operator — a retro-futuristic mission patch.
// One autonomous operator, awake at 03:00 so everyone else can sleep:
// a cream helmet, a glowing visor, a mug of coffee, and a promise on the
// ribbon — "WE KEEP THE LIGHTS ON". Drawn pixel by pixel, no assets.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const SS = 2; // supersample, then box-downsample for clean edges
const RW = W * SS;
const buf = new Uint8Array(RW * RW * 4);

type RGB = [number, number, number];
const NAVY: RGB = [13, 32, 64];
const DEEP: RGB = [8, 20, 44];
const SKY: RGB = [18, 46, 88];
const CREAM: RGB = [246, 231, 199];
const ORANGE: RGB = [242, 110, 46];
const AMBER: RGB = [250, 178, 62];
const RED: RGB = [214, 64, 52];
const TEAL: RGB = [20, 120, 122];
const CYAN: RGB = [110, 231, 240];
const INK: RGB = [10, 24, 48];

let clip: { x: number; y: number; r: number } | null = null;

function setPx(x: number, y: number, c: RGB): void {
  const rx = Math.round(x * SS);
  const ry = Math.round(y * SS);
  if (rx < 0 || ry < 0 || rx >= RW || ry >= RW) return;
  if (clip) {
    const dx = x - clip.x;
    const dy = y - clip.y;
    if (dx * dx + dy * dy > clip.r * clip.r) return;
  }
  const i = (ry * RW + rx) * 4;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
  buf[i + 3] = 255;
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy += 0.5)
    for (let xx = x; xx < x + w; xx += 0.5) setPx(xx, yy, c);
}

function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y += 0.5) {
    const dx = Math.sqrt(Math.max(0, r * r - (y - cy) * (y - cy)));
    for (let x = cx - dx; x <= cx + dx; x += 0.5) setPx(x, y, c);
  }
}

function ring(cx: number, cy: number, r: number, thick: number, c: RGB): void {
  for (let y = cy - r - thick; y <= cy + r + thick; y += 0.5)
    for (let x = cx - r - thick; x <= cx + r + thick; x += 0.5) {
      const d = Math.hypot(x - cx, y - cy);
      if (Math.abs(d - r) <= thick / 2) setPx(x, y, c);
    }
}

function roundRect(x: number, y: number, w: number, h: number, r: number, c: RGB): void {
  for (let yy = y; yy <= y + h; yy += 0.5)
    for (let xx = x; xx <= x + w; xx += 0.5) {
      const qx = Math.max(x + r - xx, 0, xx - (x + w - r));
      const qy = Math.max(y + r - yy, 0, yy - (y + h - r));
      if (qx * qx + qy * qy <= r * r) setPx(xx, yy, c);
    }
}

function polygon(pts: [number, number][], c: RGB): void {
  const ys = pts.map((p) => p[1]);
  const xs = pts.map((p) => p[0]);
  for (let y = Math.min(...ys); y <= Math.max(...ys); y += 0.5)
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
          inside = !inside;
      }
      if (inside) setPx(x, y, c);
    }
}

function capsule(x1: number, y1: number, x2: number, y2: number, thick: number, c: RGB): void {
  const minX = Math.min(x1, x2) - thick;
  const maxX = Math.max(x1, x2) + thick;
  const minY = Math.min(y1, y2) - thick;
  const maxY = Math.max(y1, y2) + thick;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  for (let y = minY; y <= maxY; y += 0.5)
    for (let x = minX; x <= maxX; x += 0.5) {
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len2));
      if (Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)) <= thick / 2)
        setPx(x, y, c);
    }
}

function sparkle(cx: number, cy: number, r: number, c: RGB): void {
  polygon(
    [
      [cx, cy - r],
      [cx + r * 0.22, cy - r * 0.22],
      [cx + r, cy],
      [cx + r * 0.22, cy + r * 0.22],
      [cx, cy + r],
      [cx - r * 0.22, cy + r * 0.22],
      [cx - r, cy],
      [cx - r * 0.22, cy - r * 0.22],
    ],
    c,
  );
}

function star(cx: number, cy: number, r: number, c: RGB): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
  }
  polygon(pts, c);
}

// --- 5x7 bitmap lettering, drawn as solid blocks so it stays crisp ---
const GLYPH: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["01110", "10001", "10001", "11110", "10000", "10000", "10000"],
  R: ["01110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00110", "00110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function glyphAt(ch: string, cx: number, cy: number, scale: number, rot: number, c: RGB): void {
  const g = GLYPH[ch] ?? GLYPH[" "];
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  for (let row = 0; row < 7; row++)
    for (let col = 0; col < 5; col++) {
      if (g[row][col] !== "1") continue;
      // one font pixel = a scale-sized block, rotated with the letter
      for (let py = 0; py < scale; py += 0.5)
        for (let px = 0; px < scale; px += 0.5) {
          const lx = (col - 2.5) * scale + px;
          const ly = (row - 3.5) * scale + py;
          setPx(cx + lx * cos - ly * sin, cy + lx * sin + ly * cos, c);
        }
    }
}

function arcText(text: string, radius: number, scale: number, top: boolean, c: RGB): void {
  const step = ((6.4 * scale) / radius) * 1.06;
  const start = -((text.length - 1) / 2) * step;
  for (let i = 0; i < text.length; i++) {
    const t = start + i * step;
    const a = top ? -Math.PI / 2 + t : Math.PI / 2 - t;
    glyphAt(
      text[i],
      512 + radius * Math.cos(a),
      512 + radius * Math.sin(a),
      scale,
      top ? t : -t,
      c,
    );
  }
}

function straightText(text: string, cx: number, cy: number, scale: number, c: RGB): void {
  const step = 6.4 * scale;
  const startX = cx - ((text.length - 1) / 2) * step;
  for (let i = 0; i < text.length; i++)
    glyphAt(text[i], startX + i * step, cy, scale, 0, c);
}

// ------------------------------ the patch ------------------------------
// square ground: deep night with a screen-print halftone fade
fillRect(0, 0, W, W, DEEP);
for (let y = 24; y < W; y += 34)
  for (let x = 24 + ((y / 34) % 2) * 17; x < W; x += 34)
    if (Math.hypot(x - 512, y - 512) > 492) circle(x, y, 3.2, SKY);

// patch body: cream rim, orange pinstripe, navy lettering band
circle(512, 512, 486, CREAM);
circle(512, 512, 464, ORANGE);
circle(512, 512, 452, NAVY);
arcText("NIGHT SHIFT", 424, 7, true, CREAM);
arcText("OPERATOR", 424, 7, false, CREAM);
// stitched seam around the cream rim, like a real sleeve patch
for (let a = 0; a < Math.PI * 2; a += 0.052) {
  const x1 = 512 + 475 * Math.cos(a);
  const y1 = 512 + 475 * Math.sin(a);
  const x2 = 512 + 475 * Math.cos(a + 0.028);
  const y2 = 512 + 475 * Math.sin(a + 0.028);
  capsule(x1, y1, x2, y2, 4.5, NAVY);
}
sparkle(88, 512, 20, AMBER);
sparkle(936, 512, 20, AMBER);
circle(88, 512, 5, NAVY);
circle(936, 512, 5, NAVY);

// inner scene, clipped to its circle
clip = { x: 512, y: 512, r: 396 };
fillRect(116, 116, 792, 792, NAVY);
circle(512, 560, 372, SKY); // soft lift behind the sun, no hard shelf

// stars, fixed by hand so the sky never looks accidental
const stars: [number, number, number][] = [
  [250, 250, 13], [340, 196, 9], [700, 210, 11], [790, 300, 14],
  [205, 410, 10], [825, 455, 9], [640, 165, 8], [430, 175, 8],
];
for (const [x, y, r] of stars) sparkle(x, y, r, CREAM);
for (const [x, y] of [[290, 340], [760, 390], [560, 205], [180, 540], [855, 575], [395, 240]] as [number, number][])
  circle(x, y, 4.5, CYAN);

// crescent moon, upper left — the only other one awake
circle(292, 322, 56, CREAM);
circle(322, 306, 50, SKY);
sparkle(352, 362, 12, AMBER);

// little ringed planet, upper right
circle(738, 272, 30, AMBER);
capsule(682, 292, 794, 252, 11, ORANGE);
circle(738, 272, 30, AMBER);
capsule(682, 292, 738, 272, 11, ORANGE);

// retro sun behind the operator, screen-print stripes at its base
circle(512, 528, 238, ORANGE);
circle(512, 528, 238, ORANGE);
for (let i = 0; i < 4; i++)
  fillRect(274, 622 + i * 34, 476, 9 + i * 4, SKY);
ring(512, 528, 238, 7, AMBER);

// horizon bands along the bottom of the scene
fillRect(116, 742, 792, 26, TEAL);
fillRect(116, 782, 792, 20, RED);
fillRect(116, 816, 792, 92, NAVY);

// orbit swoosh behind the helmet
for (let a = 0; a < Math.PI * 2; a += 0.004) {
  const ex = 330 * Math.cos(a);
  const ey = 118 * Math.sin(a);
  const rot = -0.32;
  const x = 512 + ex * Math.cos(rot) - ey * Math.sin(rot);
  const y = 500 + ex * Math.sin(rot) + ey * Math.cos(rot);
  circle(x, y, 7, AMBER);
}

// shoulders first, so the helmet overlaps them
polygon([[318, 806], [356, 648], [452, 606], [572, 606], [668, 648], [706, 806]], TEAL);
polygon([[452, 606], [512, 692], [572, 606], [540, 600], [512, 640], [484, 600]], ORANGE);
circle(512, 724, 36, CREAM);
star(512, 724, 25, NAVY);
// three status lights on the chest: all green-lit, all calm
circle(428, 716, 11, CYAN);
circle(428, 752, 11, AMBER);
circle(596, 716, 11, ORANGE);
circle(596, 752, 11, CREAM);

// antenna with its little beacon
capsule(512, 348, 512, 272, 13, CREAM);
ring(512, 252, 27, 9, ORANGE);
circle(512, 252, 15, AMBER);
sparkle(512, 252, 34, CREAM);
circle(512, 252, 12, ORANGE);

// helmet shell and visor
roundRect(368, 330, 288, 272, 96, CREAM);
// headset ear cups over the shell edges, mic boom reaching the mouth
roundRect(326, 438, 56, 120, 26, ORANGE);
roundRect(642, 438, 56, 120, 26, ORANGE);
circle(354, 498, 14, NAVY);
circle(670, 498, 14, NAVY);
capsule(670, 548, 606, 556, 10, ORANGE);
circle(600, 556, 11, NAVY);
roundRect(404, 392, 216, 152, 62, INK);
// visor sheen, one confident diagonal
polygon([[452, 392], [512, 392], [446, 544], [404, 544], [404, 470]], SKY);
// eyes: wide awake, kind, a little tired around the edges
circle(470, 466, 27, CYAN);
circle(554, 466, 27, CYAN);
circle(478, 456, 9, CREAM);
circle(562, 456, 9, CREAM);
// a small steady mouth — the face of someone who has done this before
capsule(488, 516, 536, 516, 9, CYAN);
circle(512, 516, 6, CREAM);
// cheek lights
circle(434, 512, 8, ORANGE);
circle(590, 512, 8, ORANGE);

// the 03:00 coffee, held up like a tool of the trade
capsule(648, 700, 700, 668, 30, TEAL);
ring(724, 706, 30, 13, CREAM);
roundRect(636, 656, 96, 104, 14, CREAM);
fillRect(636, 656, 96, 22, ORANGE);
straightText("03", 684, 718, 5.4, NAVY);
// steam curls
for (let i = 0; i < 3; i++) {
  const bx = 660 + i * 26;
  for (let t = 0; t <= 1; t += 0.04)
    circle(bx + Math.sin(t * 6.2 + i) * 7, 640 - t * 52, 4.6, CREAM);
}

// front arc of the orbit, crossing the shoulders, satellite riding it
for (let a = 0.15; a < Math.PI - 0.15; a += 0.004) {
  const ex = 330 * Math.cos(a);
  const ey = 118 * Math.sin(a);
  const rot = -0.32;
  const x = 512 + ex * Math.cos(rot) - ey * Math.sin(rot);
  const y = 500 + ex * Math.sin(rot) + ey * Math.cos(rot);
  circle(x, y, 7, AMBER);
}
circle(800, 612, 17, CREAM);
circle(800, 612, 9, ORANGE);
clip = null;

// ribbon with the promise, overlapping the scene's lower edge
polygon([[238, 792], [786, 792], [758, 824], [786, 856], [238, 856], [266, 824]], ORANGE);
roundRect(262, 782, 500, 84, 16, CREAM);
straightText("WE KEEP THE LIGHTS ON", 512, 824, 3.55, NAVY);

// ------------------------------ PNG out ------------------------------
const raw = Buffer.alloc(W * (1 + W * 4));
for (let y = 0; y < W; y++) {
  raw[y * (1 + W * 4)] = 0;
  for (let x = 0; x < W; x++) {
    const o = y * (1 + W * 4) + 1 + x * 4;
    for (let ch = 0; ch < 4; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++)
        for (let dx = 0; dx < SS; dx++)
          sum += buf[((y * SS + dy) * RW + (x * SS + dx)) * 4 + ch];
      raw[o + ch] = Math.round(sum / (SS * SS));
    }
  }
}

const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (const b of data) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(W, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`wrote entry.png ${W}x${W} ${png.length} bytes`);
