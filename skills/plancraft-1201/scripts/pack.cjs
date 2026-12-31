'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');
const { structure } = require('./binary.cjs');

function compile(doc, id, officialTower = false) {
  assert(
    typeof id === 'string' && /^[a-z][a-z0-9_]{0,32}$/.test(id),
    '建筑 ID 用小写英文字母开头，最多 33 个字符，可含小写字母、数字和下划线。\nUse 1–33 lowercase letters, digits or underscores, starting with a letter.',
  );
  assert(
    typeof zlib.crc32 === 'function',
    '请使用 Node.js 24 LTS 或更新版本。\nUse Node.js 24 LTS or newer.',
  );
  const registry = require('../assets/states-1201.json');
  const { size, blocks, data, direction, nbt } = doc;
  assert(
    direction === 'north',
    '请从 PlanCraft 导出朝北的建筑，确认 direction 为 north。\nExport a north-facing PlanCraft build.json with direction set to north.',
  );
  assert(
    nbt == null || (typeof nbt === 'object' && Object.keys(nbt).length === 0),
    '模型含有方块实体数据。为避免丢失内容，转换已停止。\nConversion stopped to preserve block entity NBT.',
  );
  assert(
    Array.isArray(size) && size.length === 3 && size.every((n) => Number.isSafeInteger(n) && n > 0),
    'size 需要按宽、高、深填写三个正整数。\nSet size to three positive integers in width, height, depth order.',
  );
  const [sx, sy, sz] = size;
  assert(
    sx <= 256 && sz <= 256 && sy <= 512 && sx * sy * sz <= 12000000,
    '宽和深各不能超过 256 格，最多 512 层，总计不超过 1,200 万格。\nMaximum width and depth are 256 each, with up to 512 layers and 12 million cells in total.',
  );
  const cells = sx * sy * sz;
  assert(
    Array.isArray(blocks) && blocks.length === cells,
    'blocks 数量与尺寸不符，应为 ' + cells + ' 项。\nExpected ' + cells + ' entries in blocks.',
  );
  assert(
    data == null || (Array.isArray(data) && data.length === cells),
    'data 数量与尺寸不符，应为 ' + cells + ' 项。\nExpected ' + cells + ' entries in data.',
  );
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
      'blocks[' +
        i +
        '] 应填写原版方块名，例如 minecraft:stone。请勿使用数字编号。\nExpected a vanilla block name at index ' +
        i +
        '. Numeric IDs are unsupported.',
    );
    assert(
      typeof raw === 'string' &&
        (!raw || /^\[(?:[a-z0-9_]+=[a-z0-9_-]+(?:,[a-z0-9_]+=[a-z0-9_-]+)*)?\]$/.test(raw)),
      '请检查 data[' + i + '] 的方块属性写法。\nInvalid block state at index ' + i,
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
      '以下方块或属性无法用于 1.20.1。请先修改场景的 palette 或 PlanCraft 的 palette.yaml。\nUnsupported blocks or states for 1.20.1. Update the scene palette or PlanCraft palette.yaml.\n' +
        Array.from(errors).join('\n'),
    );
  assert(
    top >= 0,
    '模型里只有空气，请先放几个方块。\nThe model contains only air. Add blocks before converting.',
  );
  assert(
    top < 384,
    '建筑超过了主世界的 384 格高度限制。\nThe build exceeds the 384-block Overworld height limit.',
  );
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
      fs.readFileSync(path.join(__dirname, '../assets/PlanCraft-LICENSE.txt'), 'utf8').trimEnd() +
      '\n\n',
    'SOURCE.txt':
      '本数据包按 PlanCraft 的方块清单格式生成。放置时跳过空气。\nThis pack uses the PlanCraft block list format. Air is skipped during placement.\nhttps://github.com/GaborWnuk/PlanCraft\n',
  };
  if (officialTower)
    files['SOURCE.txt'] +=
      '华沙 Varso Tower 模型由 Gabor Wnuk 制作，采用 MIT 许可证。\nVarso Tower model by Gabor Wnuk, licensed under MIT.\nhttps://github.com/GaborWnuk/PlanCraft/tree/b0746140cf378d7e03b16887ef64ff9d99991f86/buildings/varso-tower\n';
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
      '从第 ' +
        y +
        ' 层开始找不到合适的分界，请检查门等双格方块。\nNo safe 32-block split from layer ' +
        y +
        '. Check two-block structures.',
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
      'execute unless dimension minecraft:overworld run ' +
        say('请回到主世界再放置建筑。\nPlace this build in the Overworld.'),
      'execute align xyz if dimension minecraft:overworld unless predicate ' +
        ns +
        ':height run ' +
        say(
          `请站在 Y = -64 到 ${319 - top} 之间再试。\nStand between Y = -64 and ${319 - top} and try again.`,
        ),
      'execute align xyz if dimension minecraft:overworld if predicate ' +
        ns +
        ':height run function ' +
        ns +
        ':check',
    ].join('\n') + '\n';
  files[prefix + 'check.mcfunction'] =
    [
      say(
        '正在检查区块。如果没有后续提示，等附近区块加载好再试。\nChecking chunks. If no message follows, wait for nearby chunks to load and try again.',
      ),
      'execute ' + loaded.join(' ') + ' run function ' + ns + ':build',
    ].join('\n') + '\n';
  files[prefix + 'build.mcfunction'] =
    steps.join('\n') +
    '\n' +
    say(`已执行 ${part} 条放置命令。\nRan ${part} placement command${part === 1 ? '' : 's'}.`) +
    '\n';
  files['PLACEMENT.txt'] =
    JSON.stringify(info, null, 2) +
    '\n\n请在测试世界找一块空地，面朝北，执行上面 command 字段里的命令。\n' +
    'baseY 是你脚下的 Y 坐标范围。x 和 z 表示建筑会占用你周围的哪些位置。\n' +
    '放置会覆盖原有方块，无法一键撤销。模型中空着的地方会保留原地形。\n\n' +
    'Find a clear site in a test world, face north and run the command above.\n' +
    'baseY is the allowed height at your feet. The x and z ranges are relative to you.\n' +
    'Placement replaces existing blocks and has no undo. Empty cells leave the terrain intact.\n';
  return { info, files, grid, states };
}

module.exports = { compile };
