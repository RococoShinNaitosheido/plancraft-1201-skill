'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

// Rebuild the validation table from a Java 1.20.1 data generator report.
const input = process.argv[2];
assert(
  input,
  '请提供原版方块报告 blocks.json 的路径。\nPass the path to the vanilla blocks.json report.\nnode tools/extract-states.cjs path/to/reports/blocks.json',
);
const report = JSON.parse(fs.readFileSync(input, 'utf8'));
const names = Object.keys(report).sort();
assert.equal(
  names.length,
  1003,
  '请使用 Java 版 1.20.1 的原版方块报告。\nExpected the vanilla Java 1.20.1 registry.',
);
const rows = names.map((name) => {
  assert(/^minecraft:[a-z0-9_]+$/.test(name));
  const { properties = {}, states } = report[name];
  const combinations = Object.values(properties).reduce((n, values) => n * values.length, 1);
  assert.equal(
    combinations,
    states.length,
    `${name} 的属性组合数量与报告不符。\nUnexpected number of state combinations for ${name}.`,
  );
  return '  ' + JSON.stringify(name) + ': ' + JSON.stringify(properties);
});
const dest = path.join(__dirname, '../skills/plancraft-1201/assets/states-1201.json');
fs.writeFileSync(dest, '{\n' + rows.join(',\n') + '\n}\n');
console.log(
  `已写入 Java 版 1.20.1 的 ${names.length} 种方块属性。\nWrote ${names.length} Java 1.20.1 block schemas.`,
);
