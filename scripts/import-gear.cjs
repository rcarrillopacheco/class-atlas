// Manual conversion of the isolated Gear export. Normal builds read the pinned JSON.
const fs = require('node:fs');
const path = require('node:path');
const { deflateSync, crc32 } = require('node:zlib');
const assert = require('node:assert/strict');
const { readJson, root } = require('./catalog.cjs');
const game = readJson('data/game/registry.json');
const dir = process.argv[2];
const { gear, mods, terraria } = JSON.parse(fs.readFileSync(path.join(dir, 'gear.json')));
assert.deepEqual(game.mods, mods);
assert.equal(terraria.replace(/^v/, ''), game.targetVersions.terraria);
const utilities = new Set(readJson('data/equipment/utility-tools.json'));
const linked = new Set(Object.values(readJson('data/equipment/accessories.json')));
const weaponSprites = new Map([...readJson('data/equipment/ranged/weapons.json').filter(w => w.kind === 'Consumable'),
  ...readJson('data/equipment/classless/weapons.json'),
  ...readJson('data/equipment/melee/weapons.json').filter(w => w.gameId === 'CalamityMod/EvilSmasher')]
  .map(w => [w.gameId, w.sprite]));
const assets = new Map(gear.map(row => [row.id, row]));
const number = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
function chunk(type, data) {
  const bytes = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), bytes, number(crc32(bytes))]);
}
function firstFrame(bytes, frames, premultiplied) {
  const w = bytes.readInt32LE(4), height = bytes.readInt32LE(8), h = height / frames;
  assert(bytes.readInt32LE() === 1 && bytes.length === 12 + 4*w*height);
  assert(w > 0 && h > 0 && Number.isInteger(h));
  const pixels = Buffer.alloc((4*w+1)*h);
  for (let y=0; y<h; y++) {
    const start = y*(4*w+1)+1;
    bytes.copy(pixels, start, 12+y*4*w, 12+(y+1)*4*w);
    if (premultiplied) for (let i=start; i<start+4*w; i+=4) {
      const alpha = pixels[i+3];
      if (alpha && alpha < 255) for (let c=i; c<i+3; c++)
        pixels[c] = Math.min(255, Math.round(pixels[c]*255/alpha));
    }
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR', Buffer.concat([number(w), number(h), Buffer.from([8,6,0,0,0])])),
    chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
}
const entries = {}, used = new Set();
fs.mkdirSync(path.join(root, 'assets/sprites/gear'), { recursive: true });
fs.mkdirSync(path.join(root, 'assets/sprites/classless'), { recursive: true });
for (const item of game.items) {
  const { id, accessory, vanity, pick, axe, hammer, fishingPole, ammo } = item;
  const utility = utilities.has(id);
  if (!(accessory && !vanity && !linked.has(id) || pick || axe || hammer || fishingPole || ammo || utility || weaponSprites.has(id))) continue;
  const { type, texture, lines, frames } = assets.get(id);
  const sprite = weaponSprites.get(id) || 'assets/sprites/gear/' + id.toLowerCase().replace(/[^a-z0-9]+/g,'-') + '.png';
  assert(/^assets\/sprites\/(gear|ranged|melee|classless)\/[a-z0-9-]+\.png$/.test(sprite));
  assert(!used.has(sprite), sprite);
  used.add(sprite);
  const original = path.join(dir, type+'.png');
  const image = fs.existsSync(original) ? fs.readFileSync(original) :
    firstFrame(fs.readFileSync(path.join(dir,type+'.rawimg')), frames, texture.startsWith('Terraria/'));
  fs.writeFileSync(path.join(root,sprite),image);
  if (!weaponSprites.has(id)) entries[id] = { sprite, texture, lines: lines.filter(Boolean), utility: utility || undefined };
}
fs.writeFileSync(path.join(root,'data/equipment/gear.json'),JSON.stringify({targetVersions:game.targetVersions,entries},null,2)+'\n');
