'use strict';
const zlib = require('node:zlib');
const assert = require('node:assert/strict');

function chunk(type, content) {
  const bytes = Buffer.alloc(content.length + 12);
  bytes.writeUInt32BE(content.length);
  bytes.write(type, 4, 4, 'ascii');
  content.copy(bytes, 8);
  bytes.writeUInt32BE(zlib.crc32(bytes.subarray(4, -4)), bytes.length - 4);
  return bytes;
}

const swatches = [
  [/sea_lantern|froglight|end_rod/, 0xc6ffff],
  [/glowstone|lantern|torch|gold/, 0xf5c35b],
  [/light_blue/, 0x8ac6de],
  [/cyan|prismarine|warped/, 0x439594],
  [/oxidized/, 0x59ad94],
  [/leaves|moss|green|grass/, 0x638854],
  [/black|deepslate|obsidian/, 0x474653],
  [/light_gray|iron/, 0xa9b1b7],
  [/gray|basalt/, 0x656771],
  [/glass|ice/, 0x90bfd3],
  [/white|snow|quartz|calcite|bone_block/, 0xece6d9],
  [/dark_oak|spruce/, 0x694936],
  [/birch|sand|end_stone/, 0xe4cf9f],
  [/cherry|pink/, 0xe1a4b6],
  [/log|planks|wood|oak/, 0xb88a5a],
  [/red|crimson/, 0xa73d42],
  [/copper|orange/, 0xc97846],
  [/yellow/, 0xeab448],
  [/amethyst|purple|purpur/, 0x9868ab],
  [/lapis|blue|water/, 0x456da4],
  [/stone|andesite|tuff/, 0x96999e],
  [/bricks|terracotta|granite/, 0xb3674e],
];

function rgb(value, amount = 1) {
  return [16, 8, 0].map((s) => Math.min(255, Math.round(((value >>> s) & 255) * amount)));
}

// A local, deterministic massing preview. No resource pack or network access.
function preview({ info, grid, states }, colors) {
  if (colors != null) {
    assert(
      typeof colors === 'object' && !Array.isArray(colors),
      '请在 colors 里为每种方块指定十六进制颜色。\nUse a JSON object to map block names to hex colors in colors.',
    );
    for (const value of Object.values(colors))
      assert(
        typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value),
        '颜色要用六位十六进制数，前面加 #，例如 #dbe1ee。\nUse a six-digit hex color such as #dbe1ee.',
      );
  }
  const [w, h, d] = info.size,
    high = info.occupiedTop + 1;
  const palette = states.map(({ name }) => {
    const short = name.slice(10);
    const hex = colors?.[short] ?? colors?.[name];
    const base = hex
      ? parseInt(hex.slice(1), 16)
      : (swatches.find(([re]) => re.test(short))?.[1] ?? 0x9a9187);
    return [1.08, 0.9, 0.72, 1, 0.82].map((n) => rgb(base, n));
  });
  const left = Math.max(820, 2 * (w + d) + 64),
    width = left + 540;
  const u = 2 * Math.max(1, Math.floor(Math.min((left - 70) / (w + d), 720 / (high + (w + d) / 2)) / 2));
  const v = u / 2;
  const height = Math.max(760, u * high + (w + d) * v + 64, high + d + 105);
  const stride = 3 * width + 1,
    raster = Buffer.alloc(height * stride);
  function rect(x, y, dx, dy, color) {
    if (!dx || !dy) return;
    for (let j = y; j < y + dy; j++) {
      let off = j * stride + x * 3 + 1;
      for (let end = off + 3 * dx; off < end; off += 3) {
        raster[off] = color[0];
        raster[off + 1] = color[1];
        raster[off + 2] = color[2];
      }
    }
  }
  rect(0, 0, width, height, rgb(0xe6e9ea));
  rect(left, 0, 2, height, rgb(0xc5cdce));
  rect(left, 0, width - left, Math.floor(height / 2), rgb(0xf5f4ef));
  rect(
    left,
    Math.floor(height / 2) + 2,
    width - left,
    height - Math.floor(height / 2) - 2,
    rgb(0xeff1ed),
  );
  const ox = Math.floor((left - (w - d) * u) / 2);
  const oy = Math.floor((height - (w + d) * v - high * u) / 2) + (high - 1) * u;
  const at = (x, y, z) => grid[((w - 1 - x) * h + y) * d + d - 1 - z];
  const front = new Int16Array(w * high).fill(-1),
    roof = new Int16Array(w * d).fill(-1);
  for (let x = 0; x < w; x++)
    for (let z = 0; z < d; z++)
      for (let y = 0; y < high; y++) {
        const id = at(x, y, z);
        if (!id) continue;
        front[y * w + x] = z;
        roof[z * w + x] = y;
        const A = y === high - 1 || !at(x, y + 1, z),
          B = z === d - 1 || !at(x, y, z + 1),
          C = x === w - 1 || !at(x + 1, y, z);
        if (!A && !B && !C) continue;
        const X = ox + (x - z) * u,
          Y = oy + (x + z) * v - y * u,
          f = palette[id - 1];
        for (let i = 0; i < v; i++) {
          if (A) {
            const r = i * 2 + 2;
            rect(X - r, Y + i, 2 * r, 1, f[0]);
            rect(X - r, Y + u - 1 - i, 2 * r, 1, f[0]);
          }
          if (B) rect(X - u + i * 2, Y + v + i, 2, u, f[1]);
          if (C) rect(X + u - 2 - i * 2, Y + v + i, 2, u, f[2]);
        }
      }
  function panel(map, rows, isFront) {
    const room = Math.floor(height / 2);
    const s = Math.max(1, Math.floor(Math.min((width - left - 54) / w, (room - 46) / rows)));
    const xbase = left + Math.floor((width - left - w * s) / 2);
    const ybase = Math.floor((room - rows * s) / 2) + (isFront ? 0 : room);
    for (let row = 0; row < rows; row++)
      for (let x = 0; x < w; x++) {
        const depth = map[row * w + x];
        if (depth < 0) continue;
        const id = isFront ? at(x, row, depth) : at(x, depth, row);
        const tint = depth >= (isFront ? d : high) * 0.65 ? 3 : 4;
        rect(xbase + x * s, ybase + (isFront ? rows - 1 - row : row) * s, s, s, palette[id - 1][tint]);
      }
  }
  panel(front, high, true);
  panel(roof, d, false);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raster)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
module.exports = { preview };
