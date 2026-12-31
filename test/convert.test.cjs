'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { run } = require('../skills/plancraft-1201/scripts/convert.cjs');
const { compile } = require('../skills/plancraft-1201/scripts/pack.cjs');
const { sceneToBuild } = require('../skills/plancraft-1201/scripts/scene.cjs');
const example = path.join(__dirname, '../skills/plancraft-1201/assets/gatehouse.scene.json');
const sample = {
  size: [1, 2, 1],
  blocks: ['minecraft:stone', 'minecraft:air'],
  data: [null, null],
  direction: 'north',
  nbt: {},
};
function unpack(buffer) {
  const files = {};
  let pos = 0;
  while (buffer.readUInt32LE(pos) === 0x04034b50) {
    const size = buffer.readUInt32LE(pos + 18),
      nameLen = buffer.readUInt16LE(pos + 26);
    const name = buffer.toString('utf8', pos + 30, pos + 30 + nameLen);
    const start = pos + 30 + nameLen + buffer.readUInt16LE(pos + 28);
    const data = zlib.inflateRawSync(buffer.subarray(start, start + size));
    assert.equal(zlib.crc32(data), buffer.readUInt32LE(pos + 14));
    files[name] = data;
    pos = start + size;
  }
  assert.equal(buffer.readUInt32LE(pos), 0x02014b50);
  assert.equal(buffer.readUInt32LE(buffer.length - 22), 0x06054b50);
  assert.equal(buffer.readUInt16LE(buffer.length - 12), Object.keys(files).length);
  return files;
}
test('scene to data pack, then recompile its PlanCraft JSON', (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pc1201-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const args = [example, 'gate', '--out', path.join(tmp, 'work')];
  const dry = run([...args, '--check']);
  assert.deepEqual(dry.outputs, []);
  assert.deepEqual(fs.readdirSync(tmp), []);
  const info = run(args);
  const [archive, png, model] = info.outputs;
  assert.equal(info.nonAir, 6611);
  assert.deepEqual(info.baseY, [-64, 287]);
  assert.equal(info.command, '/function pc_gate:place');
  assert.equal(fs.readFileSync(png).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const pack = fs.readFileSync(archive),
    files = unpack(pack);
  assert.equal(JSON.parse(files['pack.mcmeta']).pack.pack_format, 15);
  const pieces = Object.keys(files).filter((f) => f.endsWith('.nbt'));
  assert.equal(pieces.length, info.templates);
  for (const name of pieces) assert.equal(zlib.gunzipSync(files[name])[0], 10);
  assert(!Object.keys(files).some((n) => n.includes('/tags/functions/')));
  const again = run([model, 'gate', '--out', path.join(tmp, 'recompiled')]);
  assert.deepEqual(fs.readFileSync(again.outputs[0]), pack);
  assert.throws(() => run(args), /Already exists/);
  assert.deepEqual(fs.readFileSync(archive), pack);
});
test('each bilingual chat message stays on one mcfunction line', () => {
  const { files } = compile(sample, 'test');
  let messages = 0;
  for (const [name, body] of Object.entries(files)) {
    if (!name.endsWith('.mcfunction')) continue;
    for (const line of body.trimEnd().split('\n')) {
      const marker = 'tellraw @s ';
      if (!line.includes(marker)) continue;
      const { text } = JSON.parse(line.slice(line.indexOf(marker) + marker.length));
      const lines = text.split('\n');
      assert.equal(lines.length, 2);
      assert.match(lines[0], /\p{Script=Han}/u);
      assert.match(lines[1], /^[A-Za-z]/);
      messages++;
    }
  }
  assert.equal(messages, 4);
});
test('coordinates, group translations, repeats and air carving', () => {
  const d = sceneToBuild({
    size: [3, 2, 3],
    parts: [
      { block: 'stone', from: [0, 0, 0], to: [2, 0, 2] },
      {
        offset: [0, 1, 0],
        repeat: [2, 2, 0, 0],
        parts: [{ block: 'oak_log[axis=y]', from: [0, 0, 2] }],
      },
      { block: 'air', from: [0, 0, 0] },
    ],
  });
  assert.equal(d.blocks[0], 'minecraft:stone');
  assert.equal(d.blocks[3], 'minecraft:oak_log');
  assert.equal(d.data[15], '[axis=y]');
  assert.equal(d.blocks[14], 'minecraft:air');
  assert.equal(compile(d, 'x').info.nonAir, 10);
});
test('the layer cut moves before a door that would cross Y 31/32', () => {
  const doc = sceneToBuild({
    size: [1, 33, 1],
    parts: [
      { block: 'stone', from: [0, 0, 0], to: [0, 30, 0] },
      { block: 'iron_door[half=lower]', from: [0, 31, 0] },
      { block: 'iron_door[half=upper]', from: [0, 32, 0] },
    ],
  });
  const { files } = compile(doc, 'door');
  assert.match(files['data/pc_door/functions/build.mcfunction'], /piece_1 ~ ~31 ~-9/);
  const lo = zlib.gunzipSync(files['data/pc_door/structures/piece_0.nbt']);
  const hi = zlib.gunzipSync(files['data/pc_door/structures/piece_1.nbt']);
  assert(!lo.includes('iron_door'));
  assert(hi.includes('lower') && hi.includes('upper'));
});
test('round, pitched, line and arched primitives compile with valid material IDs', () => {
  for (const shape of [
    'walls',
    'cylinder',
    'cone',
    'ellipsoid',
    'dome',
    'line',
    'hip',
    'gable',
    'arch',
  ]) {
    const model = sceneToBuild({
      size: [9, 8, 7],
      parts: [{ shape, block: 'smooth_quartz', from: [0, 0, 0], to: [8, 7, 6] }],
    });
    const n = compile(model, 'x').info.nonAir;
    assert(n > 0 && n < 9 * 8 * 7, shape);
  }
});
test('bad states, incompatible inputs and unsafe output names are rejected', () => {
  for (const patch of [
    { direction: 'east' },
    { blocks: ['minecraft:pale_oak_planks', 'minecraft:air'] },
    { blocks: ['minecraft:command_block', 'minecraft:air'] },
    { blocks: [5, 5] },
    { data: ['[facing=up]', null] },
    { data: ['[facing=north,facing=south]', null] },
    { nbt: { 1: {} } },
    { size: [2, 2, 2] },
    { blocks: ['minecraft:air', 'minecraft:air'] },
    { size: [1, 385, 1], blocks: Array(385).fill('minecraft:stone'), data: null },
  ])
    assert.throws(() => compile({ ...sample, ...patch }, 'gate'));
  assert.throws(() => compile(sample, '../invalid'));
  assert.throws(
    () => sceneToBuild({ size: [1, 1, 1], parts: [{ block: 'stone', from: [1, 0, 0] }] }),
    /out of bounds/,
  );
});
