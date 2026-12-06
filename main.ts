// The Saturday Globe — front page for Saturday 5 December 2026.
// Draws a 1024x1024 newspaper front page in code: a small software
// rasterizer, a hand-made 5x7 bitmap font and a minimal PNG encoder.
// Node 22, standard library only. No network, no randomness, no clock:
// two runs write byte-identical files.
//
// Usage: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Output: $MAKEFUN_OUTPUT_DIR/entry.png (default /output/entry.png).

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 229];
const INK: RGB = [24, 24, 24];
const RED: RGB = [172, 38, 26];
const BLUE: RGB = [31, 78, 121];
const DARK: RGB = [30, 33, 38];
const GREY: RGB = [112, 106, 92];
const PALE_RED: RGB = [238, 222, 214];
const PALE_BLUE: RGB = [222, 231, 240];

// ---------------------------------------------------------------- canvas
const buf = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  buf[i * 3] = PAPER[0];
  buf[i * 3 + 1] = PAPER[1];
  buf[i * 3 + 2] = PAPER[2];
}

function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      buf[i] = c[0];
      buf[i + 1] = c[1];
      buf[i + 2] = c[2];
    }
  }
}

function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  fillRect(x, y, w, t, c);
}

function vline(x: number, y: number, h: number, c: RGB, t = 1): void {
  fillRect(x, y, t, h, c);
}

function frame(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
  hline(x, y, w, c, t);
  hline(x, y + h - t, w, c, t);
  vline(x, y, h, c, t);
  vline(x + w - t, y, h, c, t);
}

// ------------------------------------------------------------- 5x7 font
// Each glyph: 7 rows, low 5 bits of each row, bit 4 = leftmost pixel.
// Uppercase, digits and punctuation only; all copy is set in capitals.
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  "-": [0, 0, 0, 0x1f, 0, 0, 0],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ";": [0, 0x0c, 0x0c, 0, 0x0c, 0x04, 0x08],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  "?": [0x0e, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "%": [0x19, 0x19, 0x02, 0x04, 0x08, 0x13, 0x13],
  $: [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "/": [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "+": [0, 0x04, 0x04, 0x1f, 0x04, 0x04, 0],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
  '"': [0x0a, 0x0a, 0, 0, 0, 0, 0],
  "*": [0x04, 0x15, 0x0e, 0x15, 0x04, 0, 0],
};

function drawChar(x: number, y: number, ch: string, s: number, c: RGB): void {
  const g = FONT[ch] ?? FONT["?"];
  for (let r = 0; r < 7; r++) {
    const row = g[r];
    for (let col = 0; col < 5; col++) {
      if ((row >> (4 - col)) & 1) {
        fillRect(x + col * s, y + r * s, s, s, c);
      }
    }
  }
}

function textW(text: string, s: number): number {
  return text.length * 6 * s - s;
}

function drawText(x: number, y: number, text: string, s: number, c: RGB): void {
  for (let i = 0; i < text.length; i++) {
    drawChar(x + i * 6 * s, y, text[i], s, c);
  }
}

function drawTextCenter(cx: number, y: number, text: string, s: number, c: RGB): void {
  drawText(cx - Math.floor(textW(text, s) / 2), y, text, s, c);
}

function wrap(text: string, maxW: number, s: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur === "" ? w : cur + " " + w;
    if (textW(next, s) <= maxW) {
      cur = next;
    } else {
      if (cur !== "") lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

function drawPara(x: number, y: number, maxW: number, text: string, s: number, c: RGB, lh: number): number {
  const lines = wrap(text, maxW, s);
  for (let i = 0; i < lines.length; i++) {
    drawText(x, y + i * lh, lines[i], s, c);
  }
  return y + lines.length * lh;
}

// ------------------------------------------------------------ PNG encoder
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, "ascii"), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// ------------------------------------------------------------------ page
const M = 28; // outer margin
const CW = W - 2 * M; // content width 968

frame(14, 14, W - 28, H - 28, INK, 2);

// Masthead
drawTextCenter(W / 2, 44, "THE SATURDAY GLOBE", 6, INK);
drawTextCenter(W / 2, 96, "THE WORLD'S NEWS IN ONE PAGE", 2, RED);
hline(M, 128, CW, INK, 3);
drawText(M, 142, "SATURDAY, 5 DECEMBER 2026", 2, INK);
drawTextCenter(W / 2, 142, "VOL. 1 - NO. 339", 2, GREY);
const rightTag = "PRICE: ONE DAY'S NEWS";
drawText(W - M - textW(rightTag, 2), 142, rightTag, 2, GREY);
hline(M, 164, CW, INK, 1);

// Lead story
let y = 182;
fillRect(M, y, CW, 4, RED);
drawText(M, y + 16, "PAKISTAN - BALOCHISTAN", 2, RED);
drawText(M, y + 40, "HOSTAGES SEIZED AT", 4, INK);
drawText(M, y + 76, "REKO DIQ MINE", 4, INK);
drawText(M, y + 116, "MILITANTS STORM BARRICK COPPER-GOLD SITE, KILL FIVE", 2, INK);
y = drawPara(
  M,
  y + 146,
  CW,
  "GUNMEN FROM THE BALOCHISTAN LIBERATION FRONT HIT THE REKO DIQ MINE BEFORE DAWN ON SATURDAY, KILLING FIVE PEOPLE AND TAKING ABOUT TWO DOZEN WORKERS HOSTAGE, INCLUDING FOREIGN NATIONALS. PRIME MINISTER SHEHBAZ SHARIF SAID FREEING THE CAPTIVES WAS THE TOP PRIORITY.",
  2,
  INK,
  20,
);
hline(M, y + 12, CW, INK, 2);

// Story grid: 2 x 2
const gy = y + 30;
const gw = Math.floor((CW - 24) / 2);
const gh = 150;
interface Cell {
  kicker: string;
  head: string;
  body: string;
  tint: RGB;
}
const cells: Cell[] = [
  {
    kicker: "STRAIT OF HORMUZ",
    head: "F-16 DOWN NEAR HORMUZ, PILOT RESCUED",
    body: "A US F-16 CRASHED NEAR THE STRAIT ON FRIDAY. ITS PILOT WAS RESCUED. IRAN CLAIMS FRIENDLY FIRE.",
    tint: PALE_BLUE,
  },
  {
    kicker: "CHINA - FUJIAN",
    head: "TUNNEL TRUCK FIRE KILLS 26",
    body: "A SEMI-TRAILER CAUGHT FIRE IN A FUJIAN EXPRESSWAY TUNNEL ON FRIDAY EVENING, STATE MEDIA SAID.",
    tint: PALE_RED,
  },
  {
    kicker: "RUSSIA - SAROV",
    head: "BLAST AT NUCLEAR CENTRE KILLS FIVE",
    body: "AN EXPLOSION AT A NUCLEAR WEAPONS RESEARCH CENTRE IN SAROV KILLED FIVE PEOPLE, OFFICIALS SAID.",
    tint: PALE_BLUE,
  },
  {
    kicker: "UKRAINE - KYIV",
    head: "RUSSIAN STRIKES KILL FOUR IN KYIV",
    body: "A MISSILE HIT A SHOPPING CENTRE IN KYIV. STRIKES NEAR KANIV KILLED FOUR AND WOUNDED TWELVE.",
    tint: PALE_RED,
  },
];
for (let i = 0; i < 4; i++) {
  const cx = M + (i % 2) * (gw + 24);
  const cy = gy + Math.floor(i / 2) * (gh + 16);
  fillRect(cx, cy, gw, 6, cells[i].tint === PALE_RED ? RED : BLUE);
  drawText(cx, cy + 16, cells[i].kicker, 2, RED);
  drawPara(cx, cy + 40, gw, cells[i].head, 3, INK, 24);
  const headLines = wrap(cells[i].head, gw, 3).length;
  drawPara(cx, cy + 40 + headLines * 24 + 4, gw, cells[i].body, 2, INK, 18);
}
const gridBottom = gy + 2 * gh + 16;

// Markets strip
const my = gridBottom + 16;
fillRect(M, my, CW, 56, DARK);
drawText(M + 16, my + 18, "MARKETS", 2, [255, 255, 255]);
drawText(M + 16, my + 38, "FRIDAY CLOSE", 1, [170, 175, 185]);
const markets = "S&P 500 -1.47%   NASDAQ -2.37%   BITCOIN $42,000   GOLD $3,783";
drawText(M + 200, my + 18, markets, 2, [255, 255, 255]);
drawText(M + 200, my + 40, "US JOBS FELL 6,000 IN NOVEMBER - AI WORRIES HIT TECH - BRENT $91.63", 1, [170, 175, 185]);

// Also in brief
let by = my + 56 + 18;
drawText(M, by, "ALSO IN BRIEF", 2, RED);
hline(M, by + 20, CW, INK, 1);
by += 32;
const briefs: string[] = [
  "GAZA: FLOODS HIT TENT CAMPS",
  "GAMBIA VOTES FOR PRESIDENT",
  "TUNISIA: 23 MIGRANTS DEAD",
  "WALTZ NAMED PRESS SECRETARY",
  "BOLTON GETS SIX MONTHS",
  "SPICEJET GROUNDS FLEET",
  "RBI LIFTS RATE TO 6%",
  "EL NINO STRONGEST ON RECORD",
];
const colW = Math.floor((CW - 24) / 2);
for (let i = 0; i < briefs.length; i++) {
  const bx = M + (i % 2) * (colW + 24);
  const bY = by + Math.floor(i / 2) * 20;
  fillRect(bx, bY + 2, 8, 8, RED);
  drawText(bx + 16, bY, briefs[i], 2, INK);
}

// Footer
const fy = H - 58;
hline(M, fy, CW, INK, 1);
drawTextCenter(W / 2, fy + 12, "THE SATURDAY GLOBE - SATURDAY 5 DECEMBER 2026", 2, GREY);
drawTextCenter(W / 2, fy + 30, "SOURCES: WIO - ONE TURN - HORIZON - INSHORTS", 1, GREY);

// ------------------------------------------------------------------ write
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "entry.png");
fs.writeFileSync(outPath, encodePNG());
console.log("wrote " + outPath);
