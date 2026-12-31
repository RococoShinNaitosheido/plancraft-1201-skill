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
    `${where} 要填 ${n} 个整数，每个数的绝对值不能超过 100 万。\n${where} needs ${n} integers between -1000000 and 1000000.`,
  );
  return v;
}
function keys(obj, allowed, where) {
  for (const k of Object.keys(obj))
    assert(
      allowed.includes(k),
      `${where} 里没有 ${k} 这个字段。请检查拼写。\nUnknown field ${k} in ${where}.`,
    );
}

function sceneToBuild(model) {
  keys(model, ['size', 'palette', 'parts', 'notes', 'colors'], 'scene');
  const [sx, sy, sz] = tuple(model.size, 3, 'size');
  const n = sx * sy * sz;
  assert(
    sx > 0 && sy > 0 && sz > 0 && sx <= 256 && sz <= 256 && sy <= 384 && n <= 12000000,
    '请检查 size。宽和深各为 1 到 256 格，高为 1 到 384 格，总计最多 1,200 万格。\nCheck size. Width and depth must each be 1–256 blocks, height 1–384, with at most 12 million cells.',
  );
  const palette = model.palette ?? {};
  assert(
    typeof palette === 'object' && !Array.isArray(palette),
    '请把 palette 写成 JSON 对象，用别名对应方块名。\nUse a JSON object to map palette names to blocks.',
  );
  const blocks = Array(n).fill('minecraft:air'),
    data = Array(n).fill(null);
  const index = (x, y, z) => ((sx - 1 - x) * sy + y) * sz + sz - 1 - z;
  let operations = 0,
    work = 0;
  const limit = Math.max(2000000, Math.min(120000000, n * 60));
  function draw(p, origin, where) {
    keys(p, common.concat(['shape', 'from', 'to', 'block', 'axis', 'hollow']), where);
    const { shape = 'box', block, axis = 'z', hollow = false } = p;
    assert(
      shapes.has(shape),
      `${where} 里的形状 ${shape} 无法识别。\nUnknown shape ${shape} in ${where}.`,
    );
    assert(
      typeof block === 'string',
      `请在 ${where} 的 block 里填上方块名或别名。\nSet block in ${where} to a block name or palette key.`,
    );
    assert(
      ['x', 'z'].includes(axis) && typeof hollow === 'boolean',
      `请检查 ${where}。axis 只能填 x 或 z，hollow 只能填 true 或 false。\nIn ${where}, axis must be x or z and hollow must be true or false.`,
    );
    assert(
      p.axis === undefined || ['arch', 'gable'].includes(shape),
      `${where} 的形状不支持 axis，请删去这个字段。\nRemove axis from ${where}. Only arches and gable roofs use it.`,
    );
    assert(
      !hollow || ['cylinder', 'dome', 'ellipsoid', 'cone', 'gable', 'hip'].includes(shape),
      `${where} 的形状不支持掏空，请删去 hollow。\nRemove hollow from ${where}. This shape cannot be hollow.`,
    );
    const resolved = Object.hasOwn(palette, block) ? palette[block] : block;
    const match =
      typeof resolved === 'string' && /^(?:minecraft:)?([a-z0-9_]+)(\[[^\]]*\])?$/.exec(resolved);
    assert(
      match,
      `请检查 ${where} 的方块名 ${block} 及其在 palette 中的写法。\nInvalid block or palette key ${block} in ${where}.`,
    );
    const name = 'minecraft:' + match[1],
      prop = match[2] || null;
    const absolute = (pos) => tuple(pos, 3, where).map((t, i) => t + origin[i]);
    const a = absolute(p.from),
      b = p.to === undefined ? a : absolute(p.to);
    const lo = a.map((v, i) => Math.min(v, b[i])),
      hi = a.map((v, i) => Math.max(v, b[i]));
    assert(
      lo.every((v) => v >= 0) && hi.every((v, i) => v < model.size[i]),
      `${where} 超出了场景范围。请检查从 [${lo}] 到 [${hi}] 的坐标。\n${where} is out of bounds. Check the coordinates from [${lo}] to [${hi}].`,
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
    assert(
      work <= limit,
      `绘制到 ${where} 时计算量过大。请拆分场景或减少重复次数。\nScene too dense at ${where}. Split the design or reduce repetitions.`,
    );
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
      `请检查 ${prefix}。parts 不能为空，嵌套最多 12 层。\nCheck ${prefix}. Parts must be nonempty and nested at most 12 levels deep.`,
    );
    for (const [i, p] of parts.entries()) {
      const path = prefix + '[' + i + ']';
      assert(
        p && typeof p === 'object' && !Array.isArray(p),
        `请把 ${path} 写成 JSON 对象。\n${path} must be a JSON object.`,
      );
      const ofs = tuple(p.offset ?? [0, 0, 0], 3, path + '.offset');
      const [n, ...step] = tuple(p.repeat ?? [1, 0, 0, 0], 4, path + '.repeat');
      assert(
        n > 0 && n <= 1024,
        `${path} 的重复次数只能填 1 到 1024 之间的整数。\nThe repetition count in ${path} must be an integer from 1 to 1024.`,
      );
      for (let j = 0; j < n; j++) {
        assert(
          ++operations <= 200000,
          '重复展开后超过了 20 万个部件，请减少重复次数。\nMore than 200,000 parts after expansion. Reduce repetitions.',
        );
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
