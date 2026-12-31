'use strict';
const zlib = require('node:zlib');
// A template holds at most 32 cells on each axis. Each coordinate fits in 5 bits.

function structure(size, blocks, states) {
  const palette = new Map();
  for (const [, id] of blocks) if (!palette.has(id)) palette.set(id, palette.size);
  const out = Buffer.alloc(512 + blocks.length * 42 + palette.size * 1100);
  let i = 0;
  const byte = (b) => out.writeUInt8(b, i++);
  const int = (n) => {
    out.writeInt32BE(n, i);
    i += 4;
  };
  function str(s) {
    out.writeUInt16BE(Buffer.byteLength(s), i);
    i += 2;
    i += out.write(s, i);
  }
  function key(t, k) {
    byte(t);
    str(k);
  }
  function list(k, t, n) {
    key(9, k);
    byte(t);
    int(n);
  }
  function triple(k, x, y, z) {
    list(k, 3, 3);
    int(x);
    int(y);
    int(z);
  }
  key(10, '');
  key(3, 'DataVersion');
  int(3465);
  triple('size', ...size);
  list('palette', 10, palette.size);
  for (const id of palette.keys()) {
    const { name, props } = states[id];
    key(8, 'Name');
    str(name);
    if (props.length) {
      key(10, 'Properties');
      for (const [k, v] of props) {
        key(8, k);
        str(v);
      }
      byte(0);
    }
    byte(0);
  }
  list('blocks', 10, blocks.length);
  for (const [pos, id] of blocks) {
    key(3, 'state');
    int(palette.get(id));
    triple('pos', pos & 31, (pos >> 10) & 31, (pos >> 5) & 31);
    byte(0);
  }
  list('entities', 10, 0);
  byte(0);
  return zlib.gzipSync(out.subarray(0, i), { level: 8 });
}

function zip(files) {
  let locals = [],
    centrals = [],
    offset = 0,
    centralSize = 0;
  for (let [k, v] of Object.entries(files)) {
    const file = Buffer.from(k),
      buf = Buffer.from(v),
      deflate = zlib.deflateRawSync(buf, { level: 6 }),
      crc = zlib.crc32(buf);
    let rec = Buffer.alloc(30);
    rec.writeUInt32LE(0x04034b50);
    rec.writeUInt16LE(20, 4);
    rec.writeUInt16LE(0x800, 6);
    rec.writeUInt16LE(8, 8);
    rec.writeUInt16LE(0x5c21, 12);
    rec.writeUInt32LE(crc, 14);
    rec.writeUInt32LE(deflate.length, 18);
    rec.writeUInt32LE(buf.length, 22);
    rec.writeUInt16LE(file.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt16LE(20, 4);
    rec.copy(c, 6, 4);
    c.writeUInt32LE(offset, 42);
    locals.push(rec, file, deflate);
    centrals.push(c, file);
    centralSize += 46 + file.length;
    offset += 30 + file.length + deflate.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(centrals.length / 2, 8);
  end.writeUInt16LE(centrals.length / 2, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  const zip = Buffer.concat([...locals, ...centrals, end]);
  return zip;
}

module.exports = { structure, zip };
