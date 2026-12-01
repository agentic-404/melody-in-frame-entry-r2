// Melody in Frame r2 — draw the SYMPHONY "Your Melody" card from scratch.
// A 1024x1024 navy/gold image: title, Melody No. pill, a real five-line
// staff with the eight notes placed by pitch, big note names, rhythm marks,
// the Play pill and a small footer. No input image, no network, no clock,
// no randomness: the same code always draws the same bytes.
// Node 22, standard library only.
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

// ---- The melody (verified: Prelude Pass No. 634) ----
const MELODY_NO = 634;
const NOTE_NAMES = ["E5", "C4", "A5", "D5", "A5", "C4", "A5", "G4"];
const NOTE_Y = [395, 530, 350, 410, 350, 530, 350, 470];
const RHYTHM_HALF = [true, false, false, true, true, false, false, true];

// ---- Palette (sampled from the site's card) ----
const BG = [11, 18, 41];
const CARD = [18, 28, 63];
const GOLD = [232, 201, 106];
const PILL = [209, 168, 57];
const INK = [18, 28, 63];
const FAINT = [138, 116, 51];

// ---- Canvas ----
const W = 1024;
const H = 1024;

// A sheet is a plain RGB byte array, row-major, 3 bytes a pixel.
type Sheet = { w: number; h: number; px: Buffer };

function newSheet(w: number, h: number, fill: number[]): Sheet {
  const px = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    px[i * 3] = fill[0];
    px[i * 3 + 1] = fill[1];
    px[i * 3 + 2] = fill[2];
  }
  return { w, h, px };
}

function ink(s: Sheet, x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= s.w || y >= s.h) return;
  const o = (y * s.w + x) * 3;
  s.px[o] = c[0];
  s.px[o + 1] = c[1];
  s.px[o + 2] = c[2];
}

function block(s: Sheet, x: number, y: number, w: number, h: number, c: number[]): void {
  const x0 = Math.max(0, x);
  const x1 = Math.min(s.w, x + w);
  const y0 = Math.max(0, y);
  const y1 = Math.min(s.h, y + h);
  for (let yy = y0; yy < y1; yy++) {
    const row = yy * s.w * 3;
    for (let xx = x0; xx < x1; xx++) {
      const o = row + xx * 3;
      s.px[o] = c[0];
      s.px[o + 1] = c[1];
      s.px[o + 2] = c[2];
    }
  }
}

// Border of four straight bars: top, bottom, left, right.
function edge(s: Sheet, inset: number, thick: number, c: number[]): void {
  block(s, inset, inset, s.w - inset * 2, thick, c);
  block(s, inset, s.h - inset - thick, s.w - inset * 2, thick, c);
  block(s, inset, inset, thick, s.h - inset * 2, c);
  block(s, s.w - inset - thick, inset, thick, s.h - inset * 2, c);
}

// Filled ellipse, centre (cx, cy), radii (rx, ry).
function disc(s: Sheet, cx: number, cy: number, rx: number, ry: number, c: number[]): void {
  for (let dy = -ry; dy <= ry; dy++) {
    const span = Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
    block(s, cx - span, cy + dy, span * 2 + 1, 1, c);
  }
}

// Pill: a bar capped by two half-discs.
function pill(s: Sheet, x: number, y: number, w: number, h: number, c: number[]): void {
  const r = Math.floor(h / 2);
  block(s, x + r, y, w - 2 * r, h, c);
  disc(s, x + r, y + r, r, r, c);
  disc(s, x + w - 1 - r, y + r, r, r, c);
}

// Small eighth-note motif: head, stem, flag of three steps.
function quaver(s: Sheet, cx: number, cy: number, k: number, c: number[]): void {
  disc(s, cx, cy, Math.round(11 * k), Math.round(8 * k), c);
  block(s, cx + Math.round(8 * k), cy - Math.round(40 * k), Math.round(5 * k), Math.round(40 * k), c);
  const fx = cx + Math.round(8 * k) + Math.round(5 * k);
  const fy = cy - Math.round(40 * k);
  block(s, fx, fy, Math.round(14 * k), Math.round(6 * k), c);
  block(s, fx, fy + Math.round(6 * k), Math.round(9 * k), Math.round(6 * k), c);
  block(s, fx, fy + Math.round(12 * k), Math.round(5 * k), Math.round(6 * k), c);
}

// ---- 7x9 bold bitmap font, drawn fresh for this entry ("#" ink, "." empty) ----
const GLYPHS: Record<string, string[]> = {
  "A": ["..###..", ".##.##.", "##...##", "##...##", "#######", "##...##", "##...##", "##...##", "##...##"],
  "B": ["######.", "##...##", "##...##", "##...##", "######.", "##...##", "##...##", "##...##", "######."],
  "C": ["..####.", "##...##", "##.....", "##.....", "##.....", "##.....", "##.....", "##...##", "..####."],
  "D": ["#####..", "##..##.", "##...##", "##...##", "##...##", "##...##", "##...##", "##..##.", "#####.."],
  "E": ["#######", "##.....", "##.....", "##.....", "####...", "##.....", "##.....", "##.....", "#######"],
  "G": ["..####.", "##...##", "##.....", "##.....", "##.####", "##...##", "##...##", "##...##", "..###.."],
  "H": ["##...##", "##...##", "##...##", "##...##", "#######", "##...##", "##...##", "##...##", "##...##"],
  "I": ["#######", "...##..", "...##..", "...##..", "...##..", "...##..", "...##..", "...##..", "#######"],
  "L": ["##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "#######"],
  "M": ["##...##", "###.###", "#######", "##.#.##", "##...##", "##...##", "##...##", "##...##", "##...##"],
  "N": ["##...##", "###..##", "####.##", "##.####", "##..###", "##...##", "##...##", "##...##", "##...##"],
  "O": ["..###..", ".##.##.", "##...##", "##...##", "##...##", "##...##", "##...##", ".##.##.", "..###.."],
  "P": ["######.", "##...##", "##...##", "##...##", "######.", "##.....", "##.....", "##.....", "##....."],
  "R": ["######.", "##...##", "##...##", "##...##", "######.", "##.##..", "##..##.", "##...##", "##...##"],
  "S": ["..####.", "##...##", "##.....", "##.....", "..###..", ".....##", ".....##", "##...##", "..####."],
  "T": ["#######", "...##..", "...##..", "...##..", "...##..", "...##..", "...##..", "...##..", "...##.."],
  "U": ["##...##", "##...##", "##...##", "##...##", "##...##", "##...##", "##...##", ".##.##.", "..###.."],
  "Y": ["##...##", "##...##", "##...##", ".##.##.", "..###..", "...##..", "...##..", "...##..", "...##.."],
  "0": ["..###..", ".##.##.", "##...##", "##..###", "##.##.#", "###..##", "##...##", ".##.##.", "..###.."],
  "1": ["...##..", "..###..", "...##..", "...##..", "...##..", "...##..", "...##..", "...##..", "..####."],
  "2": ["..###..", ".##.##.", "##...##", ".....##", "....##.", "...##..", "..##...", ".##....", "#######"],
  "3": [".#####.", "##...##", ".....##", ".....##", "..####.", ".....##", ".....##", "##...##", ".#####."],
  "4": ["....##.", "...###.", "..##.##", ".##..##", "#######", ".....##", ".....##", ".....##", ".....##"],
  "5": ["#######", "##.....", "##.....", "######.", ".....##", ".....##", ".....##", "##...##", "..####."],
  "6": ["..###..", ".##....", "##.....", "##.....", "######.", "##...##", "##...##", "##...##", "..###.."],
  "7": ["#######", ".....##", "....##.", "....##.", "...##..", "...##..", "..##...", "..##...", "..##..."],
  "8": ["..###..", ".##.##.", "##...##", "##...##", "..###..", "##...##", "##...##", ".##.##.", "..###.."],
  "9": ["..###..", ".##.##.", "##...##", "##...##", ".######", ".....##", ".....##", "....##.", "..###.."],
  ".": [".......", ".......", ".......", ".......", ".......", ".......", ".......", "..##...", "..##..."],
  "/": [".....##", ".....##", "....##.", "....##.", "...##..", "...##..", "..##...", "..##...", ".##...."],
  "·": [".......", ".......", ".......", ".......", "..##...", "..##...", ".......", ".......", "......."],
  "-": [".......", ".......", ".......", ".......", ".#####.", ".......", ".......", ".......", "......."],
  "½": [".#..###", "##..#.#", ".#...##", ".#.##..", "...##..", "..##.##", ".##..##", ".##..##", ".##.###"],
  " ": [".......", ".......", ".......", ".......", ".......", ".......", ".......", ".......", "......."],
};

function gapFor(scale: number): number {
  return Math.max(2, Math.round(scale / 2));
}

function advanceOf(ch: string, scale: number): number {
  if (ch === " ") return 4 * scale + gapFor(scale);
  return 7 * scale + gapFor(scale);
}

function wordWidth(text: string, scale: number): number {
  let w = 0;
  for (const ch of text) w += advanceOf(ch, scale);
  return w - gapFor(scale);
}

function drawGlyph(s: Sheet, rows: string[], x: number, y: number, scale: number, c: number[]): void {
  for (let r = 0; r < 9; r++) {
    for (let col = 0; col < 7; col++) {
      if (rows[r][col] === "#") block(s, x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}

function drawWord(s: Sheet, text: string, x: number, y: number, scale: number, c: number[]): void {
  let cx = x;
  for (const ch of text) {
    const rows = GLYPHS[ch];
    if (rows) drawGlyph(s, rows, cx, y, scale, c);
    cx += advanceOf(ch, scale);
  }
}

function drawCentred(s: Sheet, text: string, cx: number, y: number, scale: number, c: number[]): void {
  drawWord(s, text, Math.round(cx - wordWidth(text, scale) / 2), y, scale, c);
}

// ---- Staff and notes (treble clef; one diatonic step = 15 px) ----
const STAFF_X0 = 60;
const STAFF_X1 = 964;
const STAFF_TOP = 380;
const STAFF_GAP = 30;
const COLUMNS = [80, 203, 327, 450, 574, 697, 820, 944];

function drawStaff(s: Sheet): void {
  for (let i = 0; i < 5; i++) {
    block(s, STAFF_X0, STAFF_TOP + i * STAFF_GAP, STAFF_X1 - STAFF_X0, 4, GOLD);
  }
}

function drawNote(s: Sheet, cx: number, y: number): void {
  const mid = STAFF_TOP + 2 * STAFF_GAP; // B4, the middle line
  // Ledger lines for notes sitting off the staff.
  if (y < STAFF_TOP) block(s, cx - 28, y - 2, 56, 4, GOLD);
  if (y > STAFF_TOP + 4 * STAFF_GAP) block(s, cx - 28, y - 2, 56, 4, GOLD);
  disc(s, cx, y, 18, 13, GOLD);
  if (y < mid) {
    // Stem down from the head's left side.
    block(s, cx - 18, y - 4, 5, 74, GOLD);
  } else {
    // Stem up from the head's right side.
    block(s, cx + 13, y - 70, 5, 74, GOLD);
  }
}

// ---- PNG encode (8-bit RGB; per-row filter by smallest residual, deflate 9) ----
const CRC: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC[n] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

function encodePng(s: Sheet): Buffer {
  const { w, h } = s;
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    const row = s.px.subarray(y * w * 3, (y + 1) * w * 3);
    const prev = y > 0 ? s.px.subarray((y - 1) * w * 3, y * w * 3) : null;
    let pick = 0;
    let pickScore = Infinity;
    let pickRow: Buffer | null = null;
    for (let f = 0; f < 5; f++) {
      const out = Buffer.alloc(w * 3);
      let score = 0;
      for (let x = 0; x < w * 3; x++) {
        const left = x >= 3 ? row[x - 3] : 0;
        const up = prev ? prev[x] : 0;
        const upLeft = prev && x >= 3 ? prev[x - 3] : 0;
        let pred = 0;
        if (f === 1) pred = left;
        else if (f === 2) pred = up;
        else if (f === 3) pred = (left + up) >> 1;
        else if (f === 4) pred = paeth(left, up, upLeft);
        const d = (row[x] - pred) & 255;
        out[x] = d;
        score += d < 128 ? d : 256 - d;
      }
      if (score < pickScore) {
        pickScore = score;
        pick = f;
        pickRow = out;
      }
    }
    raw[y * (1 + w * 3)] = pick;
    (pickRow as Buffer).copy(raw, y * (1 + w * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const idat = deflateSync(raw, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// ---- Composition: one vertical hierarchy, melody as the focus ----
function compose(): Sheet {
  const s = newSheet(W, H, BG);
  block(s, 24, 24, W - 48, H - 48, CARD);
  edge(s, 8, 3, GOLD);
  // Title with a small eighth-note motif in each top corner.
  drawCentred(s, "YOUR MELODY", W / 2, 60, 8, GOLD);
  quaver(s, 92, 96, 1, GOLD);
  quaver(s, W - 92, 96, 1, GOLD);
  // Melody number pill.
  pill(s, 122, 165, 780, 90, PILL);
  drawCentred(s, `MELODY NO. ${MELODY_NO}`, W / 2, 178, 7, INK);
  // Hairline divider, then the staff with the eight notes by pitch.
  block(s, 362, 305, 300, 2, FAINT);
  drawStaff(s);
  for (let i = 0; i < 8; i++) drawNote(s, COLUMNS[i], NOTE_Y[i]);
  // Note names, then rhythm marks, one column each.
  for (let i = 0; i < 8; i++) {
    drawCentred(s, NOTE_NAMES[i], COLUMNS[i], 600, 7, GOLD);
    drawCentred(s, RHYTHM_HALF[i] ? "½" : "1", COLUMNS[i], 688, 5, GOLD);
  }
  // Play pill and footer.
  pill(s, 122, 800, 780, 90, PILL);
  drawCentred(s, "PLAY MY MELODY", W / 2, 813, 7, INK);
  drawCentred(s, "6 BEATS · 2.7 SECONDS", W / 2, 918, 3, GOLD);
  return s;
}

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const png = encodePng(compose());
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, png);
  if (png.length > 1048576) throw new Error(`entry.png too big: ${png.length} bytes`);
  console.log(`wrote ${outPath} ${png.length} bytes 1024x1024`);
}

main();
