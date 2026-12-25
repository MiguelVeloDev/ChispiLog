const fs = require('node:fs')
const zlib = require('node:zlib')

function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) {
    c ^= byte
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0)
  }
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const name = Buffer.from(type)
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length)
  const check = Buffer.alloc(4); check.writeUInt32BE(crc32(Buffer.concat([name, data])))
  return Buffer.concat([length, name, data, check])
}
function png(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1))
  const cream = [243, 240, 234, 255], clay = [166, 94, 66, 255], white = [255, 254, 250, 255]
  const set = (x, y, color) => { const i = y * (size * 4 + 1) + 1 + x * 4; for (let c = 0; c < 4; c++) raw[i + c] = color[c] }
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1); raw[row] = 0
    for (let x = 0; x < size; x++) set(x, y, cream)
  }
  const scale = size / 512, rect = (x0, y0, x1, y1, color, radius = 0) => {
    const l = Math.round(x0 * scale), t = Math.round(y0 * scale), r = Math.round(x1 * scale), b = Math.round(y1 * scale), rad = radius * scale
    for (let y = t; y < b; y++) for (let x = l; x < r; x++) {
      const cx = x < l + rad ? l + rad : x >= r - rad ? r - rad : x
      const cy = y < t + rad ? t + rad : y >= b - rad ? b - rad : y
      if ((x-cx)*(x-cx)+(y-cy)*(y-cy) <= rad*rad || (cx === x && cy === y)) set(x,y,color)
    }
  }
  rect(48, 48, 464, 464, clay, 98)
  rect(155, 132, 205, 380, white, 8)
  rect(155, 132, 355, 182, white, 8)
  rect(155, 245, 318, 295, white, 8)
  rect(322, 328, 358, 364, white, 7)
  const header = Buffer.alloc(13); header.writeUInt32BE(size,0); header.writeUInt32BE(size,4); header[8]=8; header[9]=6
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR',header), chunk('IDAT',zlib.deflateSync(raw)), chunk('IEND',Buffer.alloc(0))])
}
fs.mkdirSync('public/icons', { recursive: true })
for (const size of [180, 192, 512]) fs.writeFileSync(`public/icons/${size === 180 ? 'apple-touch-icon' : size === 192 ? 'icon-192' : 'icon-512'}.png`, png(size))
fs.writeFileSync('public/icons/maskable-512.png', png(512))
