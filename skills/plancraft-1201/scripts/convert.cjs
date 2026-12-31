'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const { sceneToBuild } = require('./scene.cjs');
const { compile } = require('./pack.cjs');
const { zip } = require('./binary.cjs');
const { preview } = require('./preview.cjs');

const usage = 'node convert.cjs <scene.json|build.json> <id> [--out DIR] [--check]';
const tower = '703d9a92a35efa5112d533a2f948bdc1fd9cb4809dcc24181e372b4e79b6e941';

function run(argv) {
  const [file, id, ...flags] = argv;
  assert(file && id, usage);
  let out = process.cwd(),
    check = false;
  for (let i = 0; i < flags.length; i++) {
    if (flags[i] === '--check') check = true;
    else if (flags[i] === '--out' && flags[i + 1] && !flags[i + 1].startsWith('--'))
      out = path.resolve(flags[++i]);
    else throw Error(usage);
  }
  const source = fs.readFileSync(file);
  const input = JSON.parse(source.toString('utf8').replace(/^\uFEFF/, ''));
  assert(input && typeof input === 'object' && !Array.isArray(input), 'Expected a JSON object');
  const isScene = Object.hasOwn(input, 'parts');
  assert(!(isScene && Object.hasOwn(input, 'blocks')), 'Choose a scene or a compiled build, not both');
  const doc = isScene ? sceneToBuild(input) : input;
  const result = compile(doc, id, createHash('sha256').update(source).digest('hex') === tower);
  const report = { ...result.info, checkedOnly: check, outputs: [] };
  if (!check) {
    const stem = path.join(out, 'pc_' + id);
    const outputs = [
      [stem + '-1.20.1.zip', zip(result.files)],
      [stem + '.png', preview(result, isScene ? input.colors : null)],
    ];
    if (isScene) outputs.push([stem + '.build.json', JSON.stringify(doc)]);
    for (const [dest] of outputs)
      assert(!fs.existsSync(dest), 'Already exists. Choose a new ID or output folder: ' + dest);
    fs.mkdirSync(out, { recursive: true });
    for (const [dest, body] of outputs) {
      fs.writeFileSync(dest, body, { flag: 'wx' });
      report.outputs.push(dest);
    }
  }
  return report;
}

module.exports = { run };
if (require.main === module) {
  if (process.argv[2] === '--help') console.log(usage);
  else
    try {
      console.log(JSON.stringify(run(process.argv.slice(2)), null, 2));
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
}
