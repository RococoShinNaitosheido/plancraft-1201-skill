'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const { sceneToBuild } = require('./scene.cjs');
const { compile } = require('./pack.cjs');
const { zip } = require('./binary.cjs');
const { preview } = require('./preview.cjs');

const usage = [
  '把场景文件或 PlanCraft 方块清单转成数据包。--out 指定输出目录，--check 只检查，不写文件。',
  'Convert a scene or PlanCraft export to a data pack. Use --out for the output directory or --check to validate without writing files.',
  'node convert.cjs <scene.json|build.json> <id> [--out DIR] [--check]',
].join('\n');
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
  assert(
    input && typeof input === 'object' && !Array.isArray(input),
    '文件最外层应为 JSON 对象，请检查开头和结尾的花括号。\nExpected a JSON object.',
  );
  const isScene = Object.hasOwn(input, 'parts');
  assert(
    !(isScene && Object.hasOwn(input, 'blocks')),
    '文件同时含有 parts 和 blocks。请分别保存场景和方块清单。\nThe file contains both parts and blocks. Save the scene and block list separately.',
  );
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
      assert(
        !fs.existsSync(dest),
        '文件已存在，请换个建筑 ID 或输出目录。\nAlready exists. Choose a new build ID or output directory.\n' +
          dest,
      );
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
      if (error instanceof SyntaxError)
        console.error('读不懂这份 JSON，请检查报错位置附近的标点和引号。');
      if (error.code === 'ENOENT') console.error('没找到文件，请核对路径。');
      if (error.code === 'EACCES' || error.code === 'EPERM')
        console.error('没有读写权限，请检查文件和目录的权限。');
      console.error(error.message);
      process.exitCode = 1;
    }
}
