'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');
const { structure } = require('./binary.cjs');

function compile(doc, id, officialTower = false) {
  assert(
    typeof id === 'string' && /^[a-z][a-z0-9_]{0,32}$/.test(id),
    'Choose an ID of 1–33 lowercase letters, digits or underscores, starting with a letter.',
  );
  assert(typeof zlib.crc32 === 'function', 'Use Node.js 24 LTS or newer.');
  const registry = require('../assets/states-1201.json');
  const { size, blocks, data, direction, nbt } = doc;
  assert(direction === 'north', 'Only PlanCraft north-facing build.json is supported');
  assert(
    nbt == null || (typeof nbt === 'object' && Object.keys(nbt).length === 0),
    'Block entity NBT detected. Conversion stopped to avoid losing it.',
  );
  assert(
    Array.isArray(size) && size.length === 3 && size.every((n) => Number.isSafeInteger(n) && n > 0),
    'Invalid size',
  );
  const [sx, sy, sz] = size;
  assert(
    sx <= 256 && sz <= 256 && sy <= 512 && sx * sy * sz <= 12000000,
    'Input exceeds the supported box or cell limit',
  );
  const cells = sx * sy * sz;
  assert(Array.isArray(blocks) && blocks.length === cells, 'Bad blocks array length');
  assert(data == null || (Array.isArray(data) && data.length === cells), 'Bad data array length');
  const states = [],
    ids = new Map(),
    errors = new Set(),
    grid = new Uint32Array(cells);
  let top = -1,
    count = 0;
  const avoidY = new Set();
  for (let i = 0; i < cells; i++) {
    const name = blocks[i],
      raw = data?.[i] ?? '';
    if (name === 'minecraft:air' && raw === '') continue;
    assert(
      typeof name === 'string' && /^minecraft:[a-z0-9_]+$/.test(name),
      'Expected vanilla block name at index ' + i + ' (no numeric wire IDs)',
    );
    assert(
      typeof raw === 'string' &&
        (!raw || /^\[(?:[a-z0-9_]+=[a-z0-9_-]+(?:,[a-z0-9_]+=[a-z0-9_-]+)*)?\]$/.test(raw)),
      'Invalid state at ' + i,
    );
    const key = name + raw;
    if (!ids.has(key)) {
      const props = raw
        .slice(1, -1)
        .split(',')
        .filter(Boolean)
        .map((pair) => pair.split('='));
      const valid = registry[name];
      if (
        !valid ||
        new Set(props.map((p) => p[0])).size !== props.length ||
        props.some(([k, v]) => !Array.isArray(valid[k]) || !valid[k].includes(v)) ||
        [
          'minecraft:structure_void',
          'minecraft:structure_block',
          'minecraft:jigsaw',
          'minecraft:command_block',
          'minecraft:repeating_command_block',
          'minecraft:chain_command_block',
        ].includes(name)
      ) {
        errors.add(key);
      }
      ids.set(key, states.length);
      states.push({ name, props });
    }
    if (['minecraft:air', 'minecraft:cave_air', 'minecraft:void_air'].includes(name)) continue;
    grid[i] = 1 + ids.get(key);
    const y = Math.floor(i / sz) % sy;
    if (raw.includes('half=lower')) avoidY.add(y + 1);
    top = Math.max(top, y);
    count++;
  }
  if (errors.size)
    throw Error(
      'Unsupported 1.20.1 states. Edit the scene palette or PlanCraft palette.yaml, then retry.\n' +
        Array.from(errors).join('\n'),
    );
  assert(top >= 0 && top < 384, 'No occupied layers or too tall for a 1.20.1 Overworld');
  const ns = 'pc_' + id,
    offX = -Math.floor(sx / 2),
    offZ = -(sz + 8);
  const folder = 'data/' + ns + '/';
  const prefix = folder + 'functions/';
  const files = {
    'pack.mcmeta': JSON.stringify({
      pack: { pack_format: 15, description: 'PlanCraft · ' + id + ' · Java 1.20.1' },
    }),
    'PlanCraft-LICENSE.txt':
      fs.readFileSync(path.join(__dirname, '../assets/PlanCraft-LICENSE.txt'), 'utf8').trimEnd() + '\n\n',
    'SOURCE.txt':
      'Converted from a user-supplied PlanCraft build.json. Non-air blocks only.\nUpstream https://github.com/GaborWnuk/PlanCraft\n',
  };
  if (officialTower)
    files['SOURCE.txt'] +=
      'Varso Tower by Gabor Wnuk, MIT. https://github.com/GaborWnuk/PlanCraft/tree/b0746140cf378d7e03b16887ef64ff9d99991f86/buildings/varso-tower\n';
  const steps = [];
  let emitted = 0,
    part = 0;
  const rel = (n) => '~' + (n || '');
  // Keep the two halves of doors and tall plants in a single placement.
  const layers = [];
  for (let y = 0; y <= top; ) {
    let end = Math.min(y + 32, top + 1);
    while (end > y && avoidY.has(end)) end--;
    assert(
      end > y,
      'No safe 32-block horizontal cut above layer ' + y + '. Check two-block structures.',
    );
    layers.push([y, end - y]);
    y = end;
  }
  for (const [y0, height] of layers)
    for (let x0 = 0; x0 < sx; x0 += 32)
      for (let z0 = 0; z0 < sz; z0 += 32) {
        const dims = [Math.min(32, sx - x0), height, Math.min(32, sz - z0)];
        const rows = [];
        for (let y = 0; y < dims[1]; y++)
          for (let z = 0; z < dims[2]; z++)
            for (let x = 0; x < dims[0]; x++) {
              // PlanCraft encodes X descending, Y ascending, Z descending.
              const idx = ((sx - 1 - (x + x0)) * sy + (y + y0)) * sz + sz - 1 - (z + z0);
              if (grid[idx]) rows.push([x + (z << 5) + (y << 10), grid[idx] - 1]);
            }
        if (!rows.length) continue;
        emitted += rows.length;
        const stem = 'piece_' + part++;
        files[folder + 'structures/' + stem + '.nbt'] = structure(dims, rows, states);
        steps.push(
          'place template ' +
            ns +
            ':' +
            stem +
            ' ' +
            rel(offX + x0) +
            ' ' +
            rel(y0) +
            ' ' +
            rel(offZ + z0),
        );
      }
  assert.equal(emitted, count);
  const info = {
    size,
    occupiedTop: top,
    baseY: [-64, 319 - top],
    x: [offX, offX + sx - 1],
    z: [offZ, offZ + sz - 1],
    nonAir: count,
    templates: part,
    command: '/function ' + ns + ':place',
  };
  files[folder + 'predicates/height.json'] = JSON.stringify({
    condition: 'minecraft:location_check',
    predicate: { position: { y: { min: -64, max: 319 - top } } },
  });
  const say = (text) => 'tellraw @s ' + JSON.stringify({ text, color: 'gold' });
  const range = (a, length) => {
    let r = [];
    for (let j = 0; j < length; j += 16) r.push(a + j);
    r.push(a + length);
    return r;
  };
  const loaded = [];
  for (const x of range(offX, sx))
    for (const z of range(offZ, sz)) loaded.push('if loaded ' + rel(x) + ' ~ ' + rel(z));
  files[prefix + 'place.mcfunction'] =
    [
      'execute unless dimension minecraft:overworld run ' + say('仅可在主世界放置。'),
      'execute align xyz if dimension minecraft:overworld unless predicate ' +
        ns +
        ':height run ' +
        say('底部 Y 必须介于 -64 与 ' + (319 - top) + ' 之间。'),
      'execute align xyz if dimension minecraft:overworld if predicate ' +
        ns +
        ':height run function ' +
        ns +
        ':check',
    ].join('\n') + '\n';
  files[prefix + 'check.mcfunction'] =
    [
      say('检查区块中。如果没有收到完成提示，请先增大视距并等待周围区块加载。'),
      'execute ' + loaded.join(' ') + ' run function ' + ns + ':build',
    ].join('\n') + '\n';
  files[prefix + 'build.mcfunction'] =
    steps.join('\n') + '\n' + say('已执行 ' + part + ' 条模板放置命令。') + '\n';
  files['PLACEMENT.txt'] =
    JSON.stringify(info, null, 2) +
    '\nExisting blocks may be replaced. Use only on a clear site in a test world. Air omitted.\n';
  return { info, files, grid, states };
}

module.exports = { compile };
