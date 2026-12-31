'use strict';
const assert = require('node:assert/strict');

const shapes = new Set([
  'box',
  'walls',
  'line',
  'cylinder',
  'ellipsoid',
  'dome',
  'cone',
  'gable',
  'hip',
  'arch',
]);
const common = ['offset', 'repeat', 'note'];
function tuple(v, n, where) {
  assert(
    Array.isArray(v) &&
      v.length === n &&
      v.every((x) => Number.isSafeInteger(x) && Math.abs(x) <= 1000000),
    where + ' needs ' + n + ' integer coordinates',
  );
  return v;
}
function keys(obj, allowed, where) {
  for (const k of Object.keys(obj)) assert(allowed.includes(k), where + ': unknown key ' + k);
}

function sceneToBuild(model) {
  keys(model, ['size', 'palette', 'parts', 'notes', 'colors'], 'scene');
  const [sx, sy, sz] = tuple(model.size, 3, 'size');
  const n = sx * sy * sz;
  assert(
    sx > 0 && sy > 0 && sz > 0 && sx <= 256 && sz <= 256 && sy <= 384 && n <= 12000000,
    'Scene exceeds Java 1.20.1 limits',
  );
  const palette = model.palette ?? {};
  assert(typeof palette === 'object' && !Array.isArray(palette), 'Expected a palette object');
  const blocks = Array(n).fill('minecraft:air'),
    data = Array(n).fill(null);
  const index = (x, y, z) => ((sx - 1 - x) * sy + y) * sz + sz - 1 - z;
  let operations = 0,
    work = 0;
  const limit = Math.max(2000000, Math.min(120000000, n * 60));
  function draw(p, origin, where) {
    keys(p, common.concat(['shape', 'from', 'to', 'block', 'axis', 'hollow']), where);
    const { shape = 'box', block, axis = 'z', hollow = false } = p;
    assert(shapes.has(shape), where + ': unknown shape ' + shape);
    assert(typeof block === 'string', where + ' needs a block');
    assert(
      ['x', 'z'].includes(axis) && typeof hollow === 'boolean',
      where + ': axis must be x or z and hollow must be boolean',
    );
    assert(p.axis === undefined || ['arch', 'gable'].includes(shape), where + ' does not take axis');
    assert(
      !hollow || ['cylinder', 'dome', 'ellipsoid', 'cone', 'gable', 'hip'].includes(shape),
      where + ' does not support hollow',
    );
    const resolved = Object.hasOwn(palette, block) ? palette[block] : block;
    const match =
      typeof resolved === 'string' && /^(?:minecraft:)?([a-z0-9_]+)(\[[^\]]*\])?$/.exec(resolved);
    assert(match, where + ': invalid block or palette key ' + block);
    const name = 'minecraft:' + match[1],
      prop = match[2] || null;
    const absolute = (pos) => tuple(pos, 3, where).map((t, i) => t + origin[i]);
    const a = absolute(p.from),
      b = p.to === undefined ? a : absolute(p.to);
    const lo = a.map((v, i) => Math.min(v, b[i])),
      hi = a.map((v, i) => Math.max(v, b[i]));
    assert(
      lo.every((v) => v >= 0) && hi.every((v, i) => v < model.size[i]),
      where + ' out of bounds: ' + lo + ' through ' + hi,
    );
    function set(x, y, z) {
      const i = index(x, y, z);
      blocks[i] = name;
      data[i] = prop;
    }
    const [x0, y0, z0] = lo,
      [x1, y1, z1] = hi;
    const [w, h, d] = hi.map((v, i) => v - lo[i] + 1);
    work += shape === 'line' ? Math.max(w, h, d) : w * h * d;
    assert(work <= limit, where + ': scene is too dense, split the design or simplify repetitions');
    if (shape === 'line') {
      const steps = Math.max(w, h, d) - 1;
      for (let i = 0; i <= steps; i++)
        set(...a.map((v, j) => Math.round(v + ((b[j] - v) * i) / (steps || 1))));
      return;
    }
    // Evaluate at cell centres. An arch spans the full box along its depth axis.
    const inside = (x, y, z) => {
      if (x < x0 || x > x1 || y < y0 || y > y1 || z < z0 || z > z1) return false;
      if (shape === 'box') return true;
      if (shape === 'walls') return x === x0 || x === x1 || z === z0 || z === z1;
      const u = Math.abs(2 * x - x0 - x1) / w,
        v = Math.abs(2 * z - z0 - z1) / d;
      const radial = u * u + v * v,
        t = (y - y0) / Math.max(1, h - 1);
      const lateral = axis === 'z' ? u : v;
      switch (shape) {
        case 'cylinder':
          return radial <= 1;
        case 'ellipsoid':
          return radial + ((2 * y - y0 - y1) / h) ** 2 <= 1;
        case 'dome':
          return radial + ((y - y0) / h) ** 2 <= 1;
        case 'arch': {
          const rise = Math.min(h, (axis === 'z' ? w : d) / 2);
          const vertical = Math.max(0, (y - y1 - 0.5 + rise) / rise);
          return lateral * lateral + vertical * vertical <= 1;
        }
        case 'cone':
          return Math.sqrt(radial) <= 1 - t * (1 - Math.hypot(1 / w, 1 / d)) + 1e-8;
        case 'hip': {
          const inset = t * (Math.min(w, d) - 1);
          return u <= 1 - inset / w + 1e-8 && v <= 1 - inset / d + 1e-8;
        }
        case 'gable':
          return lateral <= 1 - t * (1 - 1 / (axis === 'z' ? w : d)) + 1e-8;
      }
    };
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          if (!inside(x, y, z)) continue;
          if (hollow) {
            const side =
              inside(x + 1, y, z) && inside(x - 1, y, z) && inside(x, y, z + 1) && inside(x, y, z - 1);
            const cap =
              shape === 'cylinder' ||
              (inside(x, y + 1, z) && (shape !== 'ellipsoid' || inside(x, y - 1, z)));
            if (side && cap) continue;
          }
          set(x, y, z);
        }
  }
  function visit(parts, origin, depth, prefix) {
    assert(
      Array.isArray(parts) && parts.length && depth < 12,
      prefix + ' needs nonempty parts and at most 12 levels',
    );
    for (const [i, p] of parts.entries()) {
      const path = prefix + '[' + i + ']';
      assert(p && typeof p === 'object' && !Array.isArray(p), path + ' must be an object');
      const ofs = tuple(p.offset ?? [0, 0, 0], 3, path + '.offset');
      const [n, ...step] = tuple(p.repeat ?? [1, 0, 0, 0], 4, path + '.repeat');
      assert(n > 0 && n <= 1024, path + ' repetition count must be 1 to 1024');
      for (let j = 0; j < n; j++) {
        assert(++operations <= 200000, 'Too many expanded parts');
        const xyz = origin.map((v, k) => v + ofs[k] + j * step[k]);
        const where = path + (n > 1 ? '#' + j : '');
        if ('parts' in p) {
          keys(p, common.concat('parts'), where);
          visit(p.parts, xyz, depth + 1, where + '.parts');
        } else draw(p, xyz, where);
      }
    }
  }
  visit(model.parts, [0, 0, 0], 0, 'parts');
  return { blocks, data, size: [sx, sy, sz], direction: 'north', nbt: {} };
}

module.exports = { sceneToBuild };
