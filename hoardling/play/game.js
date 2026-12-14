/*!
Hoardling
Third-party software notices

Sound effects
-------------

Hoardling adapts the zzfxG sample generator from LittleJS 1.18.21.
The reference implementation identifies the generator as ZzFXMicro
v1.3.2 by Frank Force. Hoardling handles playback and mixing separately.

LittleJS
github.com/KilledByAPixel/LittleJS/blob/df3095d224ed327ca88a8d28a2ea4d9228a6a0e7/src/engineAudio.js

The MIT License

Copyright (c) 2021 Frank Force http://www.frankforce.com

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

ZzFX
github.com/KilledByAPixel/ZzFX/blob/36253e949278a987a57a834d9f94f44f5376b0a4/LICENSE

MIT License

Copyright (c) 2019 Frank Force

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
(function () {
  'use strict';

  var CFG = {
    stepHz: 60,
    sellRefund: 0.7,
    fleeBase: 1.5,
    fleeWeight: 0.05,
    fleeMin: 0.9,
    grabTime: 0.5,
    heroHp: 100,
    heroContact: 24,
    heroDpsTaken: 5,
    heroRegen: 9,
    heroSafeAfter: 2.0,
    heroDownTime: 9,
    tollRange: 34,
    tollEvery: 0.30,
    startGold: 120,
    startHoard: 60,
    breathAt: 15,
    waveCountdown: 7,
  };
  var WORLD_W = 420, WORLD_H = 780;
  var VIEW_MIN_W = 420;
  var VIEW_H = WORLD_H;


  function squirrel3(pos, seed) {
    var m = pos | 0;
    m = Math.imul(m, 0x68E31DA4);
    m = (m + (seed | 0)) | 0;
    m ^= m >>> 8;
    m = (m + 0xB5297A4D) | 0;
    m ^= m << 8;
    m = Math.imul(m, 0x1B56C4E9);
    m ^= m >>> 8;
    return m >>> 0;
  }
  function noise01(i, seed) { return squirrel3(i | 0, seed >>> 0) / 4294967296; }
  function noise2(x, y, seed) {
    return squirrel3((x | 0) + Math.imul(y | 0, 198491317), seed >>> 0) / 4294967296;
  }
  function vnoise(x, seed) {
    var i = Math.floor(x), f = x - i;
    var a = noise01(i, seed), b = noise01(i + 1, seed);
    var t = f * f * (3 - 2 * f);
    return a + (b - a) * t;
  }

  var _stream = 1;
  function seedStream(s) { _stream = (s | 0) || 1; }
  function streamFloat() {
    _stream = (_stream + 0x6D2B79F5) | 0;
    var z = Math.imul(_stream ^ (_stream >>> 15), 1 | _stream);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  }
  function rngRange(a, b) { return a + streamFloat() * (b - a); }
  function rngInt(a, b) { return Math.floor(rngRange(a, b + 1)); }
  function rngChance(p) { return streamFloat() < p; }
  function rngPick(arr) { return arr[Math.floor(streamFloat() * arr.length)]; }

  function dayNumber() { return Math.floor(Date.now() / 86400000); }
  function dailySeed() { return ((dayNumber() + 1) * 2654435761) >>> 0 || 1; }

  var TOWER_TYPES = {
    mimic: {
      name: 'Latch Mimic', cost: 80,
      short: 'MIMIC', hitsAir: false,
      mount: { dx:  13, up: 40 },
      blurb: 'Hard bite, short reach. Ground only.',
      aims: true,
      levels: [
        { dmg: 18, rate: 1.0, range: 72, upgradeCost: 70 },
        { dmg: 32, rate: 1.1, range: 80, upgradeCost: 120 },
      ],
      forks: [
        { key: 'rend', name: 'Gearjaw', pitch: 'Grinding gears rend 4/s — armor can\'t shave it.',
          dmg: 44, rate: 1.2, range: 84, special: 'rend', rendDps: 4, rendDur: 2.5 },
        { key: 'coinback', name: 'Magnet Jaws', pitch: 'Bites shake stolen coins loose — they fly home.',
          dmg: 34, rate: 1.5, range: 88, special: 'coinback', coinCap: 2 },
      ],
    },
    ballista: {
      name: 'Kobold Crossbow', cost: 70,
      short: 'CROSSBOW', hitsAir: true,
      mount: { dx:  16, up: 24 },
      blurb: 'Fast bolts, long reach. Hits flyers.',
      aims: true,
      face: 1,
      muzzle: { fwd: 7, up: 52 },
      levels: [
        { dmg: 12, rate: 1.2, range: 105, upgradeCost: 60 },
        { dmg: 20, rate: 1.4, range: 118, upgradeCost: 110 },
      ],
      forks: [
        { key: 'overwind', name: 'Overwinder', pitch: 'Every 5th bolt overwinds for double damage.',
          dmg: 34, rate: 1.6, range: 130, special: 'overwind', overwindEvery: 5, overwindMul: 2 },
        { key: 'lockramp', name: 'Windlass Rig', pitch: 'Locks on: each hit on one target adds +5.',
          dmg: 26, rate: 1.6, range: 130, special: 'lockramp', rampAdd: 5, rampMax: 40 },
      ],
    },
    brazier: {
      name: 'Soot Brazier', cost: 100,
      muzzle: { fwd: 0, up: 48 },
      short: 'BRAZIER', hitsAir: false,
      mount: { dx: -20, up: 18 },
      blurb: 'Fire splashes nearby ground raiders.',
      levels: [
        { dmg: 9,  rate: 0.8, range: 92,  splash: 38, upgradeCost: 90 },
        { dmg: 15, rate: 0.9, range: 101, splash: 38, upgradeCost: 160, burn: 4 },
      ],
      forks: [
        { key: 'scald', name: 'Whistlepot', pitch: 'Scalding burn — burning raiders can\'t be healed.',
          dmg: 24, rate: 1.0, range: 109, splash: 50, burn: 9, special: 'scald', scaldDur: 3 },
        { key: 'tarpatch', name: 'Tar Boiler', pitch: 'Slag patches burn both trips: in, and back out.',
          dmg: 16, rate: 1.0, range: 109, splash: 38, burn: 4, special: 'tarpatch',
          tarDps: 8, tarDur: 4, tarWidth: 30, maxPatches: 3 },
      ],
    },
    crystal: {
      name: 'Gemsinger', cost: 50,
      short: 'GEMSINGER', hitsAir: true,
      mount: { dx: -20, up: 14 },
      blurb: 'Slows raiders and flyers. Light damage.',
      levels: [
        { dmg: 3, rate: 1.0, range: 92,  slow: 0.30, slowDur: 1.5, upgradeCost: 50 },
        { dmg: 5, rate: 1.1, range: 105, slow: 0.40, slowDur: 2.0, upgradeCost: 90 },
      ],
      forks: [
        { key: 'deepchill', name: 'Deepchill Coil', pitch: 'Deep chill: the war drum cannot reach them.',
          dmg: 8, rate: 1.2, range: 118, slow: 0.55, slowDur: 2.5, special: 'deepchill' },
        { key: 'resonance', name: 'Tuning Fork', pitch: 'Chilled foes ring brittle — all hits do +25%.',
          dmg: 6, rate: 1.2, range: 118, slow: 0.40, slowDur: 2.0, special: 'resonance', brittleMul: 1.25 },
      ],
    },
    perch: {
      name: 'Gargoyle Roost', cost: 90,
      short: 'ROOST', hitsAir: true, airBonus: 1.5,
      mount: { dx: -25, up: 34 },
      blurb: 'Long range. Hits flyers. Pierces ground packs.',
      aims: true,
      turret: { cut: 0.46, pvx: 0.50, pvy: 0.46 },
      muzzle: { fwd: 15, up: 63 },
      levels: [
        { dmg: 18, rate: 0.6, range: 134, pierce: 2, upgradeCost: 80 },
        { dmg: 30, rate: 0.7, range: 147, pierce: 3, upgradeCost: 140 },
      ],
      forks: [
        { key: 'shieldbreak', name: 'Drillbolt', pitch: 'Drill-tip bolts bore through pavise and ranks.',
          dmg: 48, rate: 0.8, range: 160, pierce: 6, special: 'shieldbreak', airBonus3: 1.5 },
        { key: 'downdraft', name: 'Netcaster', pitch: 'Netted flyers crash low — ground towers can bite.',
          dmg: 38, rate: 0.9, range: 160, pierce: 4, special: 'downdraft', groundDur: 3, airBonus3: 2 },
      ],
    },
    bellows: {
      name: 'Bellows Post', cost: 120,
      short: 'BELLOWS', hitsAir: false, support: true,
      mount: { dx: 18, up: 16 },
      blurb: 'Nearby machines fire 15% faster.',
      mannedAura: 1.6,
      levels: [
        { rate: 0, range: 96,  auraRate: 0.15, upgradeCost: 90 },
        { rate: 0, range: 110, auraRate: 0.22, upgradeCost: 150 },
      ],
      forks: [
        { key: 'gale', name: 'Gale Bellows', pitch: 'A wider draught: +32% fire rate to neighbours.',
          rate: 0, range: 132, auraRate: 0.32, special: 'gale' },
        { key: 'temper', name: 'Tempering Post', pitch: 'Tempers their strikes: +28% damage instead.',
          rate: 0, range: 118, auraRate: 0, auraDmg: 0.28, special: 'temper' },
      ],
    },
    rotor: {
      name: 'Whirlyjack', cost: 110,
      short: 'ROTOR', hitsAir: true,
      blurb: 'Hits every raider in reach, even flyers.',
      mount: { dx: -18, up: 30 },
      levels: [
        { dmg: 10, rate: 1.00, range: 56, upgradeCost: 100 },
        { dmg: 16, rate: 1.15, range: 64, upgradeCost: 120 },
      ],
      forks: [
        { key: 'updraft', name: 'Updraft Rotor', pitch: 'The wash flips couriers — flyers take 75% more.',
          dmg: 22, rate: 1.2, range: 74, special: 'updraft', airMul: 1.75 },
        { key: 'thresh', name: 'Threshing Rotor', pitch: 'Every 4th sweep shoves the ring back down the road.',
          dmg: 20, rate: 1.4, range: 74, special: 'thresh', threshEvery: 4, threshPush: 26 },
      ],
    },
    press: {
      name: 'Coin Press', cost: 140,
      short: 'PRESS', hitsAir: false, support: true,
      mount: { dx:  15, up: 26 },
      blurb: 'Mints 26g at the end of each wave.',
      mannedGold: 1.5,
      levels: [
        { rate: 0, range: 0, waveGold: 26, upgradeCost: 110 },
        { rate: 0, range: 0, waveGold: 44, upgradeCost: 170 },
      ],
      forks: [
        { key: 'mint', name: 'Royal Mint', pitch: 'Stamps 78 gold at the end of every wave.',
          rate: 0, range: 0, waveGold: 78, special: 'mint' },
        { key: 'tithe', name: 'Tithe Press', pitch: 'Pays 62 a wave, plus 2 gold per raider slain.',
          rate: 0, range: 0, waveGold: 62, killGold: 2, special: 'tithe' },
      ],
    },
  };
  var LIGHT_DX = 0.55, LIGHT_DY = 0.34;
  function depth01(y) { return clamp((y - 150) / (WORLD_H - 180), 0, 1); }
  function depthScale(y) { return 0.90 + 0.22 * depth01(y); }
  function groundShadow(ctx, x, y, w, lift, strength) {
    var s = strength === undefined ? 1 : strength;
    var rise = 1 + (lift || 0) / 46;
    ctx.fillStyle = 'rgba(6,4,3,' + (0.34 * s / rise) + ')';
    ctx.beginPath();
    ctx.ellipse(x + LIGHT_DX * w * 0.30 * rise, y + 2 + LIGHT_DY * w * 0.12 * rise,
                w * 0.56 * rise, w * 0.23 * rise, 0, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,' + (0.42 * s / (rise * rise)) + ')';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, w * 0.31, w * 0.12, 0, 0, 6.283);
    ctx.fill();
  }
  function torchWarm(x, y) {
    var t = MAP.torches, best = 0;
    for (var i = 0; i < t.length; i++) {
      var dx = x - t[i][0], dy = y - t[i][1];
      var d2 = dx * dx + dy * dy;
      var f = 1 - Math.min(1, d2 / (132 * 132));
      if (f > best) best = f;
    }
    return best * best;
  }

  function machineReach(type,row,mods) {
    return row.range * (type.support ? 1 : mods.rangeMul || 1);
  }
  function lvlRow(tw) {
    var tt = TOWER_TYPES[tw.type];
    return tw.level >= 2 ? tt.forks[tw.fork | 0] : tt.levels[tw.level];
  }
  function eFly(e) { return e.flyer && !(e.groundedT > 0); }
  var MAN_SCALE = 0.8788;
  var TOWER_ORDER = ['crystal', 'ballista', 'mimic', 'perch', 'rotor', 'brazier', 'bellows', 'press'];

  var MACHINE_UNLOCK = { crystal: 0, ballista: 0, mimic: 0, perch: 1, brazier: 2, rotor: 3, bellows: 4, press: 6 };

  function towerUnlocked(id, mode) {
    if (mode === 'daily' || mode === 'duel' || mode === 'friends') return true;
    return Save.starsTotal() >= (MACHINE_UNLOCK[id] || 0);
  }
  var HUSK_T = 0.12;
  var BREATH_BEAT = 0.60;
  var SPIT_BEAT = 0.36;
  var FLOOR = { left:26, right:WORLD_W-26, top:190, bottom:802, edge:822 };
  var PAD_SNAP = 34;
  var PAD_DISCOUNT = 0.8;
  var TUNE = {
    crowdStep: 0,
    crowdMax: 2.3,
    campRampByLevel: [0.16, 0.26, 0.48, 0.24],
    campRampFrom: 4,
  };
  function buildCost(type, onPad, count) {
    return Math.round(type.cost * (onPad ? PAD_DISCOUNT : 1) * crowdMul(count));
  }
  function crowdMul(n) { return Math.min(TUNE.crowdMax, 1 + TUNE.crowdStep * n); }
  function campHpMul(w, li) {
    var r = TUNE.campRampByLevel[li | 0];
    if (r === undefined) r = TUNE.campRampByLevel[TUNE.campRampByLevel.length - 1];
    return 1 + r * Math.max(0, w - TUNE.campRampFrom);
  }

  var ENEMY_TYPES = {
    looter:   { name: 'Scrapling',     hp: 30,   spd: 42, bounty: 4,   steals: 1,  flyer: false },
    scout:    { name: 'Filcher',       hp: 22,   spd: 76, bounty: 6,   steals: 3,  flyer: false },
    brute:    { name: 'Bulwark',       hp: 220,  spd: 25, bounty: 18,  steals: 5,  flyer: false, armor: 5 },
    shield:   { name: 'Shellback',     hp: 90,   spd: 38, bounty: 12,  steals: 2,  flyer: false, pavise: true },
    bat:      { name: 'Gloomwing',     hp: 45,   spd: 59, bounty: 10,  steals: 2,  flyer: true  },
    warlock:  { name: 'Greed Hexer',   hp: 80,   spd: 34, bounty: 16,  steals: 2,  flyer: false, heals: 10, healR: 63 },
    blinker:  { name: 'Blinker',       hp: 60,   spd: 46, bounty: 14,  steals: 3,  flyer: false, blink: 84, blinkEvery: 4 },
    boss:     { name: 'The Hoard King', hp: 3000, spd: 19, bounty: 150, steals: 25, flyer: false, auraR: 84, auraSpd: 1.2, summonAtHalf: 6 },
    sapper:   { name: 'Pry-Hand',      hp: 70,   spd: 44, bounty: 15,  steals: 2,  flyer: false,
                sapR: 76, sapEvery: 3.2, sapStun: 2.6 },
    splitter: { name: 'Hogshead',       hp: 130,  spd: 33, bounty: 14,  steals: 3,  flyer: false,
                splitInto: 'looter', splitCount: 2, splitHp: 0.55 },
  };

  var LEVEL1_WAVES = [
    [{ type: 'looter', count: 12, gap: 1.5, delay: 0 }],
    [{ type: 'looter', count: 16, gap: 1.0, delay: 0 }],
    [{ type: 'looter', count: 10, gap: 1.2, delay: 0 }, { type: 'scout', count: 4, gap: 0.8, delay: 13 }],
    [{ type: 'looter', count: 18, gap: 0.9, delay: 0 }, { type: 'scout', count: 6, gap: 3.0, delay: 1.5 }],
    [{ type: 'brute',  count: 2,  gap: 8.0, delay: 0 }, { type: 'looter', count: 12, gap: 1.0, delay: 1 }],
    [{ type: 'scout',  count: 4,  gap: 0.6, delay: 0 }, { type: 'scout', count: 4, gap: 0.6, delay: 7.4 }, { type: 'looter', count: 8, gap: 1.2, delay: 3 }],
    [{ type: 'shield', count: 4,  gap: 2.5, delay: 0 }, { type: 'looter', count: 12, gap: 1.0, delay: 1 }],
    [{ type: 'bat',    count: 6,  gap: 1.5, delay: 0 }, { type: 'looter', count: 10, gap: 1.0, delay: 1 }],
    [{ type: 'looter', count: 20, gap: 0.5, delay: 0 }, { type: 'scout', count: 8, gap: 1.0, delay: 2 }],
    [{ type: 'brute',  count: 4,  gap: 4.0, delay: 0 }, { type: 'warlock', count: 2, gap: 8.0, delay: 5 }, { type: 'looter', count: 12, gap: 1.0, delay: 2 }],
    [{ type: 'bat',    count: 8,  gap: 1.2, delay: 0 }, { type: 'scout', count: 8, gap: 0.8, delay: 0 }],
    [{ type: 'shield', count: 6,  gap: 2.0, delay: 0 }, { type: 'warlock', count: 2, gap: 5.0, delay: 3 }, { type: 'looter', count: 10, gap: 1.0, delay: 2 }],
    [{ type: 'blinker', count: 6, gap: 2.0, delay: 0 }, { type: 'looter', count: 12, gap: 0.8, delay: 1 }],
    [{ type: 'brute',  count: 6,  gap: 2.5, delay: 0 }, { type: 'shield', count: 4, gap: 2.0, delay: 2 }],
    [{ type: 'scout',  count: 12, gap: 0.5, delay: 0 }, { type: 'blinker', count: 6, gap: 2.0, delay: 2 }],
    [{ type: 'bat',    count: 10, gap: 1.0, delay: 0 }, { type: 'warlock', count: 3, gap: 3.5, delay: 1 }],
    [{ type: 'looter', count: 30, gap: 0.35, delay: 0 }, { type: 'scout', count: 10, gap: 0.7, delay: 2 }],
    [{ type: 'brute',  count: 6,  gap: 2.5, delay: 0 }, { type: 'shield', count: 4, gap: 2.0, delay: 2 }, { type: 'warlock', count: 2, gap: 5.0, delay: 4 }],
    [{ type: 'shield', count: 6,  gap: 4.0, delay: 0 }, { type: 'bat', count: 6, gap: 4.0, delay: 1 }, { type: 'blinker', count: 6, gap: 4.0, delay: 2 }, { type: 'scout', count: 6, gap: 4.0, delay: 3 }],
    [{ type: 'boss',   count: 1,  gap: 1.0, delay: 0 }, { type: 'looter', count: 12, gap: 1.5, delay: 2 }, { type: 'warlock', count: 4, gap: 6.0, delay: 5 }],
  ];

  var LEVEL2_WAVES = [
    [{ type: 'looter', count: 12, gap: 1.2, delay: 0 }],
    [{ type: 'looter', count: 12, gap: 0.9, delay: 0 }, { type: 'scout', count: 3, gap: 1.2, delay: 8 }],
    [{ type: 'scout',  count: 6,  gap: 0.8, delay: 0 }, { type: 'looter', count: 10, gap: 1.0, delay: 2 }],
    [{ type: 'bat',    count: 5,  gap: 1.6, delay: 0 }, { type: 'looter', count: 10, gap: 0.9, delay: 1 }],
    [{ type: 'brute',  count: 2,  gap: 7.0, delay: 0 }, { type: 'scout', count: 8, gap: 0.8, delay: 2 }],
    [{ type: 'shield', count: 4,  gap: 2.2, delay: 0 }, { type: 'bat', count: 4, gap: 1.5, delay: 3 }],
    [{ type: 'looter', count: 18, gap: 0.6, delay: 0 }, { type: 'scout', count: 6, gap: 1.0, delay: 3 }],
    [{ type: 'blinker', count: 4, gap: 2.2, delay: 0 }, { type: 'looter', count: 10, gap: 0.9, delay: 1 }, { type: 'sapper', count: 1, gap: 1, delay: 8 }],
    [{ type: 'bat',    count: 8,  gap: 1.1, delay: 0 }, { type: 'shield', count: 4, gap: 2.0, delay: 2 }],
    [{ type: 'brute',  count: 4,  gap: 3.5, delay: 0 }, { type: 'warlock', count: 2, gap: 7.0, delay: 3 }, { type: 'scout', count: 8, gap: 0.8, delay: 6 }],
    [{ type: 'scout',  count: 14, gap: 0.5, delay: 0 }, { type: 'bat', count: 6, gap: 1.2, delay: 4 }],
    [{ type: 'shield', count: 6,  gap: 1.8, delay: 0 }, { type: 'blinker', count: 4, gap: 2.0, delay: 3 }, { type: 'sapper', count: 2, gap: 4, delay: 6 }],
    [{ type: 'brute',  count: 5,  gap: 2.6, delay: 0 }, { type: 'bat', count: 6, gap: 1.2, delay: 4 }, { type: 'warlock', count: 1, gap: 1, delay: 8 }],
    [{ type: 'looter', count: 24, gap: 0.45, delay: 0 }, { type: 'scout', count: 8, gap: 0.8, delay: 3 }],
    [{ type: 'blinker', count: 6, gap: 1.6, delay: 0 }, { type: 'shield', count: 6, gap: 1.6, delay: 2 }, { type: 'warlock', count: 2, gap: 5.0, delay: 6 }],
    [{ type: 'bat',    count: 12, gap: 0.8, delay: 0 }, { type: 'brute', count: 3, gap: 3.0, delay: 4 }],
    [{ type: 'boss',   count: 1,  gap: 1.0, delay: 0, hpMul: 0.45 }, { type: 'scout', count: 10, gap: 0.8, delay: 3 }],
    [{ type: 'brute',  count: 7,  gap: 2.0, delay: 0 }, { type: 'warlock', count: 3, gap: 4.0, delay: 3 }],
    [{ type: 'shield', count: 8,  gap: 1.3, delay: 0 }, { type: 'bat', count: 8, gap: 1.0, delay: 3 }, { type: 'blinker', count: 5, gap: 1.8, delay: 6 }],
    [{ type: 'boss',   count: 1,  gap: 1.0, delay: 0 }, { type: 'shield', count: 8, gap: 1.6, delay: 3 }, { type: 'warlock', count: 3, gap: 5.0, delay: 8 }],
  ];

  var LEVEL3_WAVES = [
    [{ type: 'looter', count: 14, gap: 1.0, delay: 0 }],
    [{ type: 'scout',  count: 8,  gap: 0.8, delay: 0 }, { type: 'looter', count: 8, gap: 0.9, delay: 2 }],
    [{ type: 'shield', count: 3,  gap: 2.5, delay: 0 }, { type: 'looter', count: 12, gap: 0.8, delay: 1 }],
    [{ type: 'bat',    count: 6,  gap: 1.3, delay: 0 }, { type: 'scout', count: 6, gap: 0.9, delay: 2 }],
    [{ type: 'brute',  count: 3,  gap: 5.0, delay: 0 }, { type: 'looter', count: 12, gap: 0.8, delay: 1 }],
    [{ type: 'blinker', count: 5, gap: 1.8, delay: 0 }, { type: 'shield', count: 4, gap: 2.0, delay: 2 }, { type: 'splitter', count: 3, gap: 3.5, delay: 5 }],
    [{ type: 'warlock', count: 2, gap: 6.0, delay: 0 }, { type: 'brute', count: 3, gap: 3.5, delay: 1 }, { type: 'looter', count: 10, gap: 0.8, delay: 4 }],
    [{ type: 'bat',    count: 10, gap: 0.9, delay: 0 }, { type: 'scout', count: 8, gap: 0.8, delay: 3 }],
    [{ type: 'looter', count: 30, gap: 0.35, delay: 0 }, { type: 'blinker', count: 5, gap: 1.6, delay: 4 }, { type: 'splitter', count: 2, gap: 5, delay: 2 }],
    [{ type: 'boss',   count: 1,  gap: 1.0, delay: 0, hpMul: 0.45 }, { type: 'warlock', count: 3, gap: 4.0, delay: 2 }],
    [{ type: 'shield', count: 8,  gap: 1.3, delay: 0 }, { type: 'bat', count: 9, gap: 1.0, delay: 3 }],
    [{ type: 'brute',  count: 7,  gap: 2.0, delay: 0 }, { type: 'warlock', count: 3, gap: 4.0, delay: 4 }],
    [{ type: 'scout',  count: 20, gap: 0.4, delay: 0 }, { type: 'blinker', count: 7, gap: 1.3, delay: 3 }],
    [{ type: 'shield', count: 8,  gap: 1.4, delay: 0 }, { type: 'brute', count: 5, gap: 2.4, delay: 2 }, { type: 'warlock', count: 3, gap: 4.0, delay: 6 }],
    [{ type: 'bat',    count: 16, gap: 0.65, delay: 0 }, { type: 'scout', count: 10, gap: 0.7, delay: 4 }],
    [{ type: 'blinker', count: 9, gap: 1.2, delay: 0 }, { type: 'warlock', count: 3, gap: 4.0, delay: 3 }, { type: 'looter', count: 16, gap: 0.5, delay: 6 }],
    [{ type: 'brute',  count: 9,  gap: 1.6, delay: 0 }, { type: 'shield', count: 8, gap: 1.4, delay: 4 }],
    [{ type: 'boss',   count: 1,  gap: 1.0, delay: 0, hpMul: 0.55 }, { type: 'bat', count: 10, gap: 0.9, delay: 3 }, { type: 'blinker', count: 6, gap: 1.5, delay: 7 }],
    [{ type: 'looter', count: 34, gap: 0.32, delay: 0 }, { type: 'scout', count: 14, gap: 0.55, delay: 3 }, { type: 'warlock', count: 3, gap: 4.0, delay: 8 }],
    [{ type: 'boss',   count: 2,  gap: 24.0, delay: 0, hpMul: 0.85 }, { type: 'shield', count: 10, gap: 1.3, delay: 4 }, { type: 'warlock', count: 5, gap: 4.5, delay: 10 }],
  ];

  var LEVEL4_WAVES = [
    [{ type: 'looter', count: 12, gap: 1.4, delay: 0 }],
    [{ type: 'looter', count: 12, gap: 1.1, delay: 0 }, { type: 'scout', count: 4, gap: 1.6, delay: 11 }],
    [{ type: 'looter', count: 12, gap: 1.1, delay: 0 }, { type: 'sapper', count: 2, gap: 8, delay: 5 }],
    [{ type: 'shield', count: 4, gap: 3.2, delay: 0 }, { type: 'scout', count: 6, gap: 1.2, delay: 6 }],
    [{ type: 'splitter', count: 4, gap: 4.2, delay: 0 }, { type: 'looter', count: 10, gap: 1.1, delay: 3 }],
    [{ type: 'bat', count: 8, gap: 1.8, delay: 0 }, { type: 'looter', count: 12, gap: 0.9, delay: 4 }],
    [{ type: 'brute', count: 4, gap: 4.8, delay: 0 }, { type: 'sapper', count: 2, gap: 9, delay: 6 }, { type: 'scout', count: 6, gap: 1.0, delay: 10 }],
    [{ type: 'splitter', count: 6, gap: 3.2, delay: 0 }, { type: 'shield', count: 4, gap: 3.0, delay: 5 }],
    [{ type: 'blinker', count: 6, gap: 2.2, delay: 0 }, { type: 'bat', count: 8, gap: 1.4, delay: 7 }],
    [{ type: 'boss', count: 1, gap: 1, delay: 0, hpMul: 0.4 }, { type: 'looter', count: 16, gap: 0.85, delay: 4 }, { type: 'warlock', count: 2, gap: 8, delay: 10 }],
    [{ type: 'scout', count: 14, gap: 0.75, delay: 0 }, { type: 'sapper', count: 4, gap: 4.0, delay: 4 }],
    [{ type: 'splitter', count: 8, gap: 2.4, delay: 0 }, { type: 'warlock', count: 2, gap: 8, delay: 6 }, { type: 'looter', count: 12, gap: 0.7, delay: 9 }],
    [{ type: 'shield', count: 8, gap: 1.9, delay: 0 }, { type: 'bat', count: 12, gap: 1.0, delay: 4 }],
    [{ type: 'brute', count: 6, gap: 3.2, delay: 0 }, { type: 'sapper', count: 4, gap: 4.5, delay: 5 }, { type: 'warlock', count: 2, gap: 7, delay: 8 }],
    [{ type: 'looter', count: 26, gap: 0.5, delay: 0 }, { type: 'splitter', count: 6, gap: 2.8, delay: 3 }, { type: 'scout', count: 10, gap: 0.8, delay: 9 }],
    [{ type: 'blinker', count: 10, gap: 1.5, delay: 0 }, { type: 'bat', count: 12, gap: 1.0, delay: 5 }, { type: 'sapper', count: 4, gap: 4.0, delay: 7 }],
    [{ type: 'splitter', count: 10, gap: 1.9, delay: 0 }, { type: 'shield', count: 8, gap: 2.2, delay: 4 }, { type: 'warlock', count: 4, gap: 5, delay: 8 }],
    [{ type: 'boss', count: 1, gap: 1, delay: 0, hpMul: 0.55 }, { type: 'bat', count: 10, gap: 1.1, delay: 4 }, { type: 'sapper', count: 4, gap: 4.5, delay: 7 }],
    [{ type: 'brute', count: 8, gap: 2.4, delay: 0 }, { type: 'splitter', count: 8, gap: 2.2, delay: 3 }, { type: 'blinker', count: 8, gap: 1.8, delay: 8 }],
    [{ type: 'boss', count: 1, gap: 1, delay: 0 }, { type: 'shield', count: 10, gap: 1.8, delay: 4 }, { type: 'sapper', count: 6, gap: 4.2, delay: 8 }, { type: 'splitter', count: 8, gap: 2.6, delay: 13 }],
  ];

  var WAVE_TABLES = [LEVEL1_WAVES, LEVEL2_WAVES, LEVEL3_WAVES, LEVEL4_WAVES];

  var MAPS = [
    {
      name: 'The Long Sleep',
      keep: { x: 175, y: 200 },
      mound: { x: 180, y: 248, rx: 118, ry: 46 },
      path: [
        [398, 748], [330, 722], [222, 702], [122, 668], [80, 612],
        [120, 560], [232, 540], [322, 506], [346, 452], [300, 402],
        [200, 386], [110, 360], [88, 302], [130, 262], [196, 238], [176, 232],
      ],
      pads: [
        { x: 328, y: 686 }, { x: 248, y: 672 }, { x: 56, y: 684 },
        { x: 192, y: 612 }, { x: 332, y: 574 }, { x: 252, y: 448 },
        { x: 58, y: 424 }, { x: 158, y: 312 },
      ],
      torches: [[38, 643], [388, 478], [44, 332], [254, 633], [309, 354], [46, 552]],
      heroStart: { x: 210, y: 470 },
      pathW: 34,
    },
    {
      name: 'The Undergallery',
      keep: { x: 175, y: 200 },
      mound: { x: 180, y: 248, rx: 118, ry: 46 },
      path: [
        [28, 752], [140, 722], [300, 702], [368, 640], [330, 572],
        [180, 556], [72, 520], [58, 442], [150, 410], [300, 420],
        [362, 362], [300, 302], [190, 292], [122, 252], [176, 232],
      ],
      pads: [
        { x: 218, y: 646 }, { x: 78, y: 674 }, { x: 296, y: 664 },
        { x: 226, y: 486 }, { x: 138, y: 328 }, { x: 356, y: 262 },
        { x: 44, y: 348 }, { x: 288, y: 356 }, { x: 140, y: 630 },
      ],
      torches: [[32, 690], [396, 565], [135, 504], [338, 223], [398, 440]],
      heroStart: { x: 124, y: 636 },
      pathW: 34,
    },
    {
      name: 'The Coldroot Stair',
      keep: { x: 175, y: 200 },
      mound: { x: 180, y: 248, rx: 118, ry: 46 },
      path: [
        [395, 762], [300, 734], [160, 734], [90, 682], [152, 632],
        [290, 636], [358, 586], [298, 532], [150, 536], [86, 482],
        [150, 432], [290, 436], [354, 386], [288, 332], [170, 332],
        [122, 282], [176, 232],
      ],
      pads: [
        { x: 224, y: 684 }, { x: 224, y: 584 }, { x: 222, y: 484 },
        { x: 222, y: 384 }, { x: 62, y: 584 }, { x: 372, y: 484 },
        { x: 62, y: 384 }, { x: 300, y: 282 },
      ],
      torches: [[46, 730], [398, 604], [32, 496], [396, 380], [32, 300]],
      heroStart: { x: 385, y: 675 },
      pathW: 32,
    },
    {
      name: 'The Twin Throats',
      keep: { x: 175, y: 200 },
      mound: { x: 180, y: 248, rx: 118, ry: 46 },
      paths: [
        [[46, 752], [74, 682], [44, 614], [102, 560], [150, 520], [176, 470], [196, 442],
         [210, 410], [150, 382], [104, 326], [124, 266], [176, 232]],
        [[376, 752], [348, 682], [378, 614], [320, 560], [272, 520], [246, 470], [226, 442],
         [210, 410], [150, 382], [104, 326], [124, 266], [176, 232]],
      ],
      pads: [
        { x: 152, y: 434 }, { x: 212, y: 482 }, { x: 210, y: 552 }, { x: 260, y: 428 },
        { x: 296, y: 494 }, { x: 314, y: 602 }, { x: 200, y: 368 }, { x: 54, y: 434 },
        { x: 80, y: 356 }, { x: 122, y: 500 },
      ],
      torches: [[254, 618], [266, 380], [290, 710], [34, 311], [78, 518], [344, 500]],
      heroStart: { x: 212, y: 716 },
      pathW: 34,
    },
    {
      name: 'The Sunder',
      keep: { x: 175, y: 200 },
      mound: { x: 180, y: 248, rx: 118, ry: 46 },
      paths: [
        [[40, 748], [46, 660], [92, 600], [70, 528], [110, 462], [92, 392], [124, 320], [128, 262], [176, 232]],
        [[384, 748], [372, 656], [326, 596], [352, 524], [310, 460], [330, 390], [286, 318], [248, 262], [176, 232]],
      ],
      pads: [
        { x: 164, y: 296 }, { x: 92, y: 308 }, { x: 68, y: 464 }, { x: 350, y: 440 },
        { x: 302, y: 518 }, { x: 374, y: 566 }, { x: 110, y: 536 }, { x: 44, y: 578 },
        { x: 134, y: 374 }, { x: 284, y: 374 },
      ],
      torches: [[254, 488], [320, 722], [22, 476], [368, 326], [154, 524], [38, 356]],
      heroStart: { x: 212, y: 716 },
      pathW: 34,
    },
    {
      name: 'The Split Cavern',
      duelShared: true,
      keep: { x: 104, y: 205 },
      mound: { x: 104, y: 250, rx: 80, ry: 38 },
      keeps: [{ x: 104, y: 205 }, { x: 316, y: 205 }],
      mounds: [{ x: 104, y: 250, rx: 80, ry: 38 }, { x: 316, y: 250, rx: 80, ry: 38 }],
      paths: [
        [[54, 748], [92, 676], [46, 602], [92, 528], [150, 470], [96, 396], [70, 316], [104, 250], [104, 232]],
        [[366, 748], [328, 676], [374, 602], [328, 528], [270, 470], [324, 396], [350, 316], [316, 250], [316, 232]],
      ],
      pads: [
        { x: 110, y: 306 }, { x: 44, y: 276 }, { x: 86, y: 462 }, { x: 98, y: 576 }, { x: 32, y: 666 },
        { x: 310, y: 306 }, { x: 376, y: 276 }, { x: 334, y: 462 }, { x: 322, y: 576 }, { x: 388, y: 666 },
      ],
      torches: [[176, 710], [244, 710], [176, 406], [244, 406]],
      heroStart: { x: 150, y: 690 },
      pathW: 34,
    },
  ];
  var CAMPAIGN_MAPS = 4;
  var DAILY_MAPS = [0, 1, 2];
  var MAP = MAPS[0];

  function smoothPath(pts, subdiv) {
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (var s = 0; s < subdiv; s++) {
        var t = s / subdiv, t2 = t * t, t3 = t2 * t;
        out.push([
          0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        ]);
      }
    }
    out.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
    return out;
  }
  function buildPathFrom(ctrl) {
    var pts = smoothPath(ctrl, 8);
    var cum = [0];
    for (var i = 1; i < pts.length; i++) {
      var dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
      cum.push(cum[i - 1] + Math.sqrt(dx * dx + dy * dy));
    }
    return { pts: pts, cum: cum, len: cum[cum.length - 1] };
  }
  function buildLanes(map) {
    var ctrls = map.paths || [map.path], out = [];
    for (var c = 0; c < ctrls.length; c++) out.push(buildPathFrom(ctrls[c]));
    return out;
  }
  var PATHS = [];
  for (var _m = 0; _m < MAPS.length; _m++) PATHS.push(buildLanes(MAPS[_m]));
  var LANES = PATHS[0];
  var PATH = LANES[0];
  function laneOf(ln) { return LANES[ln | 0] || LANES[0]; }
  function laneLen(ln) { return laneOf(ln).len; }
  function keepOf(ln) { return (MAP.keeps && MAP.keeps[ln | 0]) || MAP.keep; }
  function moundOf(ln) { return (MAP.mounds && MAP.mounds[ln | 0]) || MAP.mound; }
  function sharedCavern() { return !!MAP.duelShared; }
  function sideAt(x, y) {
    if (!MAP.keeps || MAP.keeps.length < 2) return 0;
    var best = 0, bd = Infinity;
    for (var i = 0; i < MAP.keeps.length; i++) {
      var dx = x - MAP.keeps[i].x, dy = y - MAP.keeps[i].y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function setLevel(i) {
    i = Math.max(0, Math.min(MAPS.length - 1, i | 0));
    MAP = MAPS[i];
    LANES = PATHS[i];
    PATH = LANES[0];
    return i;
  }
  function buildPath() { return buildPathFrom((MAPS[0].paths || [MAPS[0].path])[0]); }
  function pathPointAt(d, ln) {
    var P = laneOf(ln);
    if (d <= 0) { var a0 = P.pts[0]; return { x: a0[0], y: a0[1] }; }
    if (d >= P.len) { var aN = P.pts[P.pts.length - 1]; return { x: aN[0], y: aN[1] }; }
    var lo = 0, hi = P.cum.length - 1;
    while (lo + 1 < hi) { var mid = (lo + hi) >> 1; if (P.cum[mid] <= d) lo = mid; else hi = mid; }
    var t = (d - P.cum[lo]) / (P.cum[hi] - P.cum[lo] || 1);
    var a = P.pts[lo], b = P.pts[hi];
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t };
  }

  var DAILY_ROSTER = ['looter', 'scout', 'brute', 'shield', 'bat', 'warlock', 'blinker', 'sapper', 'splitter'];
  function dailyWaveComp(w, seed) {
    var groups = [];
    if ((w + 1) % 10 === 0) {
      groups.push({ type: 'boss', count: 1 + Math.floor(w / 20), gap: 3.0, delay: 0 });
    }
    var n = 2 + Math.floor(w / 5);
    for (var s = 0; s < n; s++) {
      var k = w * 64 + s * 7;
      var tier = Math.min(DAILY_ROSTER.length, 2 + Math.floor(w / 3));
      var ti = Math.floor(noise01(k + 1, (seed ^ 0xDA11) >>> 0) * tier);
      var type = DAILY_ROSTER[ti];
      var base = ENEMY_TYPES[type].hp > 100 ? 2 : 5;
      var count = base + Math.floor(noise01(k + 2, (seed ^ 0xC0DE) >>> 0) * (2 + w * 0.30));
      groups.push({
        type: type,
        count: count,
        gap: 0.55 + noise01(k + 3, (seed ^ 0x9A9) >>> 0) * 0.9,
        delay: s * (2.5 + noise01(k + 4, (seed ^ 0x51DE) >>> 0) * 3),
      });
    }
    return groups;
  }
  function dailyHpMul(w) {
    var m = 1;
    for (var i = 0; i < w; i++) m *= 1.08;
    return m;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      squirrel3: squirrel3, noise01: noise01, noise2: noise2, vnoise: vnoise,
      seedStream: seedStream, streamFloat: streamFloat, rngInt: rngInt,
      dayNumber: dayNumber, dailySeed: dailySeed,
      dailyWaveComp: dailyWaveComp, dailyHpMul: dailyHpMul,
      buildPath: buildPath, buildPathFrom: buildPathFrom, pathPointAt: pathPointAt,
      PATH_LEN: PATH.len, setLevel: setLevel,
      TOWER_TYPES: TOWER_TYPES, ENEMY_TYPES: ENEMY_TYPES, LEVEL1_WAVES: LEVEL1_WAVES,
      WAVE_TABLES: WAVE_TABLES, MAPS: MAPS, MAP: MAP, CFG: CFG,
      roadSurfaceSamples: roadSurfaceSamples, lanes: function () { return LANES; },
    };
  }

  if (typeof window === 'undefined' || !window.document) return;

  var ZZFX_RATE = 44100;
  function zzfxG(volume, randomness, frequency, attack, sustain, release, shape,
    shapeCurve, slide, deltaSlide, pitchJump, pitchJumpTime, repeatTime, noise,
    modulation, bitCrush, delay, sustainVolume, decay, tremolo, filter) {
    volume = volume === undefined ? 1 : volume;
    randomness = randomness === undefined ? 0.05 : randomness;
    frequency = frequency === undefined ? 220 : frequency;
    attack = attack || 0; sustain = sustain || 0;
    release = release === undefined ? 0.1 : release;
    shape = shape || 0; shapeCurve = shapeCurve === undefined ? 1 : shapeCurve;
    slide = slide || 0; deltaSlide = deltaSlide || 0;
    pitchJump = pitchJump || 0; pitchJumpTime = pitchJumpTime || 0;
    repeatTime = repeatTime || 0; noise = noise || 0;
    modulation = modulation || 0; bitCrush = bitCrush || 0; delay = delay || 0;
    sustainVolume = sustainVolume === undefined ? 1 : sustainVolume;
    decay = decay || 0; tremolo = tremolo || 0; filter = filter || 0;
    var PI2 = Math.PI * 2, sign = function (v) { return v > 0 ? 1 : -1; };
    var sampleRate = ZZFX_RATE;
    var startSlide = slide *= 500 * PI2 / sampleRate / sampleRate;
    var startFrequency = frequency *=
      (1 + (Math.random() * 2 - 1) * randomness) * PI2 / sampleRate;
    var modOffset = 0, repeat = 0, crush = 0, jump = 1;
    var length, b = [], t = 0, i = 0, s = 0, f;
    var quality = 2, w = PI2 * Math.abs(filter) * 2 / sampleRate;
    var cosw = Math.cos(w), alpha = Math.sin(w) / 2 / quality;
    var a0 = 1 + alpha, a1 = -2 * cosw / a0, a2 = (1 - alpha) / a0;
    var b0 = (1 + sign(filter) * cosw) / 2 / a0;
    var b1 = -(sign(filter) + cosw) / a0, b2 = b0;
    var x2 = 0, x1 = 0, y2 = 0, y1 = 0;
    attack = attack * sampleRate || 9;
    decay *= sampleRate; sustain *= sampleRate; release *= sampleRate;
    delay *= sampleRate;
    deltaSlide *= 500 * PI2 / Math.pow(sampleRate, 3);
    modulation *= PI2 / sampleRate;
    pitchJump *= PI2 / sampleRate;
    pitchJumpTime *= sampleRate;
    repeatTime = repeatTime * sampleRate | 0;
    for (length = attack + decay + sustain + release + delay | 0;
      i < length; b[i++] = s * volume) {
      if (!(++crush % (bitCrush * 100 | 0))) {
        s = shape ? shape > 1 ? shape > 2 ? shape > 3 ? shape > 4 ?
          (t / PI2 % 1 < shapeCurve / 2 ? 1 : -1) :
          Math.sin(Math.pow(t, 3)) :
          Math.max(Math.min(Math.tan(t), 1), -1) :
          1 - (2 * t / PI2 % 2 + 2) % 2 :
          1 - 4 * Math.abs(Math.round(t / PI2) - t / PI2) :
          Math.sin(t);
        s = (repeatTime ? 1 - tremolo + tremolo * Math.sin(PI2 * i / repeatTime) : 1) *
          (shape > 4 ? s : sign(s) * Math.pow(Math.abs(s), shapeCurve)) *
          (i < attack ? i / attack :
            i < attack + decay ? 1 - ((i - attack) / decay) * (1 - sustainVolume) :
              i < attack + decay + sustain ? sustainVolume :
                i < length - delay ? (length - i - delay) / release * sustainVolume : 0);
        s = delay ? s / 2 + (delay > i ? 0 :
          (i < length - delay ? 1 : (length - i) / delay) *
          b[i - delay | 0] / 2 / volume) : s;
        if (filter) s = y1 = b2 * x2 + b1 * (x2 = x1) + b0 * (x1 = s) - a2 * y2 - a1 * (y2 = y1);
      }
      f = (frequency += slide += deltaSlide) * Math.cos(modulation * modOffset++);
      t += f + f * noise * Math.sin(i * i * i * i * i);
      if (jump && ++jump > pitchJumpTime) {
        frequency += pitchJump; startFrequency += pitchJump; jump = 0;
      }
      if (repeatTime && !(++repeat % repeatTime)) {
        frequency = startFrequency; slide = startSlide; jump = jump || 1;
      }
    }
    return b;
  }

  var Sfx = (function () {
    var SFX = {
      latch:  [0.84,0.015,680,.002,.014,.060,0,.9,-3,,230,.012,,.06,,,,.44,.015],
      leaf:   [0.82,.02,310,.003,.012,.105,1,1.2,-2,,155,.032,,.03,,,,.62,.024],
      place:  [0.9, , 270, 0.01, 0.06, 0.15, 1, 1.6, , , 220, 0.04],
      upg:    [0.9, , 523, 0.02, 0.15, 0.30, 1, 1.8, , , 262, 0.06, 0.08],
      sell:   [0.8, , 330, 0.01, 0.08, 0.20, 1, 1.4, -4],
      jam:    [0.96, 0.03, 1160, 0.003, 0.025, 0.205, 1, 0.84, -6, , -700, 0.022, , 0.05, , , , 0.56, 0.034],
      split:   [0.85,.03,480,.004,.035,.221,2,1.1,-5,,-180,.025,.069,.28,,,,.65,.02,,-2070],
      bow:     [0.87,.035,310,.002,.018,.12,1,.85,-9,,110,.01,,.27,,,,.55,.021,,-2400],
      stone:   [0.95,.025,181,.006,.043,.174,1,.82,-2,,-81,.034,,.12,,,.012,.69,.017,,-1060],
      flame:   [0.9,.04,160,.017,.073,.176,4,1.1,-4,,,,,.91,,,,.82,.015,,-1860],
      chime:  [0.9, , 1320, 0.02, 0.06, 0.35, 1, 1.9, , , 660, 0.04, , , , , , 0.4],
      thud:    [0.88,.04,133,.002,.013,.098,0,.85,-4,,41,.008,,.38,,,,.66,.014,,-1220],
      crunch:  [0.98,.03,173,.003,.035,.19,3,1.15,-2,,-83,.023,,.64,,,.021,.72,.014,,-3100],
      clang:  [1.25, 0.05, 110, 0.002, 0.05, 0.30, 0, 0.7, -14, , 700, 0.012, , 0.25, , , 0.02, 0.28, 0.05],
      lob:     [0.78,.025,103,.014,.045,.158,0,.72,2,,99,.046,,.18,,,,.74,.035,,-1270],
      bite:    [0.88,.04,238,.002,.017,.096,3,1.3,-6,,-100,.015,,.35,,,,.65,.009,,-1570],
      coin:   [0.7, , 1046, , 0.04, 0.16, 1, 1.9, , , 540, 0.05],
      steal:  [1.0, , 320, 0.02, 0.12, 0.40, 2, 1.3, -4, , -80, 0.10, , 0.2, , , 0.10],
      recover:[0.9, , 660, 0.01, 0.10, 0.30, 1, 1.7, , , 330, 0.06],
      leak:   [1.18, 0.02, 370, 0.012, 0.26, 0.39, 1, 0.8, -0.2, , -123, 0.17, , 0.03, , , 0.08, 0.55, 0.06],
      herodown: [1.05, 0.05, 300, 0.004, 0.16, 0.50, 2, 1.6, -16, , -90, 0.10, , 0.08, , 0.08, 0.08, 0.45, 0.05, , 900],
      alarm:   [0.79,.01,392,.008,.065,.205,1,1.12,,,-97,.068,.146,,,,,.73,.018,,-1940],
      clear:  [0.85, 0.05, 523, 0.008, 0.09, 0.34, 0, 1.3, , , 784, 0.06, 0.09, , , , , 0.5],
      fwoomph: [0.62, 0.05, 52, 0.005, 0.16, 0.30, 4, 0.6, -2.5, , , , , 0.9, , 0.10, 0.02, 0.85, 0.04, , 420],
      fireimp: [1.0, 0.05, 80, 0.003, 0.09, 0.22, 4, 1.4, -9, , , , , 0.55, , 0.14, 0.03, 0.7, 0.03, , 900],
      wave:   [0.9, , 196, 0.05, 0.30, 0.40, 2, 1.5, 2, , , , 0.12, , , , 0.10],
      breath: [1.1, , 90, 0.02, 0.25, 0.45, 4, 1.3, 3, , , , , 0.8, , 0.3, 0.15],
      win:    [0.9, , 523, 0.04, 0.30, 0.50, 1, 1.7, , , 392, 0.10, 0.15, , , , 0.20],
      lose:   [1.0, , 220, 0.05, 0.25, 0.80, 1, 1.5, -3, , -60, 0.15, , 0.15, , 0.2, 0.20],
      crackle: [0.27,.24,880,.001,.002,.045,3,1.7,-15,,,,,.56,,,,.53,.006,,-3350],

      popSmall: [0.95, 0.05, 1350, 0.003, 0.02, 0.075, 1, 1.7, -26, , , , , 0.008],
      popMid:   [1.0,  0.05, 560,  0.003, 0.03, 0.115, 1, 1.2, -6, , , , , 0.01, , , , 0.6, 0.02],
      popArmor: [1.0,  0.05, 1500, 0.002, 0.04, 0.22, 1, 1.1, -8, , -380, 0.02, , 0.005, , , , 0.40, 0.03],
      popWood:  [1.15, 0.05, 760,  0.002, 0.02, 0.17,  2, 1.2, -30, , , , 0.042, 0.02, , , , 0.55, 0.02, 0.45],
      popBoss:  [0.95, 0.05, 120, 0.003, 0.20, 0.40, 1, 1.05, -1.9, , -34, 0.05, , 0.02, , , , 0.80, 0.04],
      whirl:    [0.8, 0.05, 460, 0.002, 0.06, 0.13, 3, 1.3, -4, , , , 0.022, 0.25, , , , 0.6, 0.02],
      grind:    [0.8, 0.05, 90, 0.003, 0.09, 0.20, 3, 1.4, -6, , , , 0.012, 0.3, , , , 0.7, 0.03],
      shave:    [0.7,  0.05, 2600, 0.001, 0.012, 0.07, 3, 3.2, -70, , , , , 0.03],
    };
    var KILL_SFX = {
      looter:   'popSmall',
      scout:    'popSmall',
      bat:      'popMid',
      blinker:  'popMid',
      warlock:  'popMid',
      sapper:   'popWood',
      splitter: 'popWood',
      shield:   'popArmor',
      brute:    'popArmor',
      boss:     'popBoss',
    };
    function killRate(hp) {
      return clamp(1.30 - 0.115 * Math.log(Math.max(8, hp)), 0.72, 1.18);
    }
    var RATE_MS = { bite: 90, lob: 90, latch: 65, leaf: 90 };
    var FX_LEVEL = .24, MUSIC_LEVEL = .84;
    var FX_TRIM = { bow:.72, bite:.72, grind:.5, whirl:.57, shave:.44, flame:.85,
      thud:.68, crunch:.85, popSmall:.62, popMid:.76, popBoss:1.08,
      place:.88, sell:.74, upg:.9, breath:.88, split:.78 };
    function connectOutput(a, out) {
      if (!a.createWaveShaper) { out.connect(a.destination); return; }
      var safety = a.createWaveShaper(), curve = new Float32Array(2049);
      for (var i = 0; i < curve.length; i++) {
        var v = (i-1024)/1024, x = Math.abs(v);
        curve[i] = x <= .65 ? v : Math.sign(v)*(.65+.31*Math.tanh((x-.65)/.31));
      }
      safety.curve = curve;
      out.connect(safety); safety.connect(a.destination);
    }
    var MAX_VOICES = 16;
    var ac = null, master = null, sfxBus = null, musicBus = null;
    var cache = {}, live = [], lastPlay = {}, ambienceOn = false, crackleTimer = null;
    var muted = false, mixSaved = true, muteSaved = true;
    function saveSound(key, value) {
      try {
        localStorage.setItem(key, value);
        return localStorage.getItem(key) === value;
      } catch (_) { return false; }
    }
    try { muted = localStorage.getItem('hoardling.muted') === '1'; } catch (e) {}

    var ambientNodes = [];
    function audioVolume(value, fallback) {
      return typeof value === 'number' && isFinite(value) ? Math.max(0, Math.min(1, Math.round(value * 10) / 10)) : fallback;
    }
    var audioSettings = { musicVolume: 0.7, sfxVolume: 1, musicMuted: false, sfxMuted: false };
    try {
      var savedAudio = JSON.parse(localStorage.getItem('hoardling.audio') || 'null');
      if (savedAudio && typeof savedAudio === 'object') {
        audioSettings.musicVolume = audioVolume(savedAudio.musicVolume, 0.7);
        audioSettings.sfxVolume = audioVolume(savedAudio.sfxVolume, 1);
        audioSettings.musicMuted = savedAudio.musicMuted === true;
        audioSettings.sfxMuted = savedAudio.sfxMuted === true;
      }
    } catch (e) {}

    function ctx() {
      if (ac) return ac;
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain(); connectOutput(ac, master);
        ac.onstatechange = function () {
          if (ac.state === 'running') reconcileMusic();
        };
        master.gain.value = muted ? 0 : 1;
        sfxBus = ac.createGain(); sfxBus.gain.value = audioSettings.sfxMuted ? 0 : FX_LEVEL * audioSettings.sfxVolume; sfxBus.connect(master);
        musicBus = ac.createGain(); musicBus.gain.value = audioSettings.musicMuted ? 0 : MUSIC_LEVEL * audioSettings.musicVolume; musicBus.connect(master);
      } catch (e) { ac = null; }
      return ac;
    }
    function workshopSound(name, params) {
      var dry = zzfxG.apply(null, params), rate = ZZFX_RATE, out;
      function start(level, length) {
        out = new Float32Array(Math.max(dry.length,Math.ceil(length*rate)));
        for (var i=0;i<dry.length;i++) out[i] = dry[i]*level;
      }
      function ring(delay, hz, gain, decay, bend) {
        var t0=Math.round(delay*rate), phase=0, amp=gain;
        var step=Math.PI*2*hz/rate, drop=Math.exp(-1/(rate*decay));
        var sweep=bend||0, ease=Math.exp(-1/(rate*.017));
        for (var i=t0;i<out.length && amp>.0005;i++) {
          out[i]+=Math.sin(phase)*amp*Math.min(1,(i-t0)/55);
          amp*=drop; phase+=step*(1+sweep); sweep*=ease;
        }
      }
      function air(delay, gain, rise, decay, colour) {
        var t0=Math.round(delay*rate), low=0, amp=gain;
        var drop=Math.exp(-1/(rate*decay)), attack=rate*rise;
        for (var i=t0;i<out.length && amp>.0005;i++) {
          low+=colour*(Math.random()*2-1-low);
          out[i]+=low*amp*Math.min(1,(i-t0)/attack);
          if(i-t0>=attack)amp*=drop;
        }
      }
      function wood(t,hz,gain) {
        ring(t,hz,gain,.025,.30); ring(t,hz*2.71,gain*.39,.015);
        ring(t,hz*4.21,gain*.22,.010);
        air(t,gain*.63,.001,.011,.72);
      }
      function metal(t,hz,gain) {
        ring(t,hz,gain,.068); ring(t,hz*2.58,gain*.35,.031);
        ring(t,hz*3.97,gain*.16,.018); air(t,gain*.52,.001,.009,.86);
      }
      switch(name) {
        case 'latch':
          start(.09,.13); wood(0,527,.56); ring(.012,1182,.24,.022); break;
        case 'leaf':
          start(.07,.19); air(0,.47,.019,.036,.54);
          wood(.006,448,.29); wood(.052,672,.45); break;
        case 'place':
          start(.06,.38); wood(0,167,.82); air(.004,.61,.002,.034,.29);
          wood(.065,317,.47); metal(.076,1244,.25); break;
        case 'upg':
          start(.04,.54); wood(0,251,.44);
          metal(.008,587,.52); metal(.075,880,.44); metal(.147,1174,.38); break;
        case 'sell':
          start(.08,.31); metal(0,916,.4); wood(.058,427,.54); wood(.102,247,.35); break;
        case 'coin':
          start(.035,.32); metal(0,1318,.38); metal(.041,1760,.3); break;
        case 'bow':
          start(.16,.205); wood(0,392,.54); ring(.004,670,.26,.043,-.37);
          air(.007,.56,.006,.032,.63); break;
        case 'stone':
          start(.27,.30); wood(0,205,.55); ring(.014,316,.28,.052,-.42);
          air(.018,.65,.012,.055,.22); break;
        case 'lob':
          start(.16,.35); ring(0,417,.42,.063,-.7); air(0,.81,.034,.050,.08);
          ring(.029,643,.14,.056,-.37); break;
        case 'bite':
          start(.09,.20); wood(0,466,.31); wood(.037,248,.71);
          metal(.038,1650,.28); air(.026,.49,.004,.021,.74); break;
        case 'thud':
          start(.28,.15); wood(.001,216,.47); air(0,.52,.001,.021,.34); break;
        case 'crunch':
          start(.19,.28); wood(.001,122,.78); wood(.027,294,.5);
          air(.007,.8,.002,.044,.61); metal(.01,867,.2); break;
        case 'chime':
          start(.03,.47); ring(0,1047,.36,.088); ring(.004,2936,.14,.058);
          ring(.058,1568,.28,.077); break;
        case 'whirl':
          start(.055,.31); air(0,.74,.029,.041,.52); air(.075,.64,.016,.056,.23);
          ring(0,483,.27,.076,.46); metal(.033,1515,.11); break;
        case 'split':
          start(.04,.37); wood(0,289,.56); wood(.064,412,.42); wood(.108,527,.3);
          air(.04,.62,.005,.065,.35); break;
        case 'alarm':
          start(.08,.43); metal(0,783,.34); metal(.127,784,.37);
          ring(.127,568,.32,.07); break;
        case 'flame':
          start(.13,.29); ring(.001,173,.27,.046,-.56);
          air(0,1.16,.018,.053,.18); air(.082,.36,.003,.029,.5); break;
        case 'fwoomph':
          start(.16,.56); air(.002,1.3,.011,.084,.082);
          ring(.008,122,.51,.087,.74); air(.067,.39,.026,.057,.49); break;
        case 'breath': case 'fireimp':
          var big = name==='breath', time = big ? .18 : .06;
          start(.12,time*5);
          ring(.002,big ? 93 : 155,big ? .54 : .32,time*.67,1.03);
          air(0,1.3,big ? .021 : .002,time,.105); air(.026,.39,.012,time*.51,.6);
          if(big) { air(.107,.94,.042,.133,.22); ring(.09,159,.26,.092,-.57); }
          else wood(0,230,.42);
          break;
        case 'wave':
          start(.04,.85); wood(0,164,.61); ring(.005,196,.34,.164,.06);
          wood(.092,226,.37); ring(.098,293,.27,.132); metal(.103,881,.19); break;
        default: return dry;
      }
      for(var j=0;j<out.length;j++) out[j]=Math.tanh(out[j]*1.35)*Math.min(1,(out.length-1-j)/256);
      return out;
    }
    function buffer(name) {
      if (cache[name]) return cache[name];
      var params = SFX[name];
      if (!params || !ac) return null;
      var samples = workshopSound(name, params);
      var buf = ac.createBuffer(1, samples.length, ZZFX_RATE);
      buf.getChannelData(0).set(samples);
      return (cache[name] = buf);
    }
    function voice(buf, bus, rate, gain, pri) {
      pri = pri || 0;
      if (live.length >= MAX_VOICES) {
        var worst = -1;
        for (var i = 0; i < live.length; i++) {
          if (live[i].pri > pri) continue;
          if (worst < 0 || live[i].pri < live[worst].pri) worst = i;
        }
        if (worst < 0) return;
        var dead = live[worst];
        live.splice(worst, 1);
        try {
          dead.g.gain.setTargetAtTime(0, ac.currentTime, 0.012);
          dead.src.stop(ac.currentTime + 0.04);
        } catch (e) {}
      }
      var src = ac.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      var g = ac.createGain();
      g.gain.value = gain === undefined ? 1 : gain;
      src.connect(g); g.connect(bus);
      var rec = { src: src, g: g, pri: pri };
      src.onended = function () { var k = live.indexOf(rec); if (k >= 0) live.splice(k, 1); };
      src.start();
      live.push(rec);
    }
    function startAmbience() {
      if (ambienceOn || !musicAllowed()) return;
      ambienceOn = true;
      var len = ZZFX_RATE * 2, nb = ac.createBuffer(1, len, ZZFX_RATE);
      var ch = nb.getChannelData(0);
      for (var i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      var src = ac.createBufferSource();
      src.buffer = nb; src.loop = true;
      var lp = ac.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 140; lp.Q.value = 0.5;
      var g = ac.createGain(); g.gain.value = 0.05;
      var lfo = ac.createOscillator(), lfoG = ac.createGain();
      lfo.frequency.value = 0.07; lfoG.gain.value = 0.02;
      lfo.connect(lfoG); lfoG.connect(g.gain);
      src.connect(lp); lp.connect(g); g.connect(musicBus);
      ambientNodes = [src, lp, g, lfo, lfoG];
      src.start(); lfo.start();
      (function crackle() {
        crackleTimer = setTimeout(function () {
          if (musicAllowed() && ac.state === 'running') {
            var b = buffer('crackle');
            if (b) voice(b, musicBus, 0.8 + Math.random() * 0.4);
          }
          crackle();
        }, 3000 + Math.random() * 6000);
      })();
    }
    var Music = {
      map: null, buffers: {}, cacheOrder: [], loading: null, retryAt: 0, failed: 0,
      voices: [], active: null, sting: null, offsets: {}, scene: 'hall',
      desired: 'music_hall', runTrack: 'music_keep', runIndex: 0, newRun: true,
      phase: { playing: false, waveActive: false, boss: false }, phaseGain: 1, backgrounded: false,
    };
    var MUSIC_KEYS = ['music_hall', 'music_keep', 'music_keep_alt', 'music_boss', 'sting_win', 'sting_lose'];
    function musicAllowed() {
      return !!ac && !document.hidden && !Music.backgrounded && !muted && !audioSettings.musicMuted && audioSettings.musicVolume > 0;
    }
    function hold(param, at) {
      if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(at);
      else { var v = param.value; param.cancelScheduledValues(at); param.setValueAtTime(v, at); }
    }
    function ramp(param, to, secs) {
      if (!ac) return;
      hold(param, ac.currentTime);
      param.linearRampToValueAtTime(to, ac.currentTime + secs);
    }
    function fadeBed(param, to) {
      var t = ac.currentTime, steps = 48;
      hold(param, t);
      var from = param.value;
      for (var i = 1; i <= steps; i++) {
        var angle = i / steps * Math.PI / 2;
        var value = to ? from + (to - from) * Math.sin(angle) : from * Math.cos(angle);
        param.linearRampToValueAtTime(i === steps ? to : value, t + 1.4 * i / steps);
      }
    }
    function remember(rec) {
      if (rec && ac) Music.offsets[rec.name] =
        (rec.offset + ac.currentTime - rec.startedAt) % rec.src.buffer.duration;
    }
    function retire(rec) {
      if (!rec) return;
      if (rec.timer) clearTimeout(rec.timer);
      rec.src.onended = null;
      try { rec.src.stop(); } catch (e) {}
      try { rec.src.disconnect(); rec.gain.disconnect(); } catch (e) {}
      var i = Music.voices.indexOf(rec);
      if (i >= 0) Music.voices.splice(i, 1);
      if (Music.active === rec) Music.active = null;
    }
    function stopSting() {
      var rec = Music.sting;
      if (!rec) return;
      Music.sting = null; rec.src.onended = null;
      try { rec.src.stop(); rec.src.disconnect(); } catch (e) {}
      if (Music.active) ramp(Music.active.gain.gain, 1, 0.25);
    }
    function stopAmbience() {
      if (crackleTimer) clearTimeout(crackleTimer);
      crackleTimer = null; ambienceOn = false;
      ambientNodes.forEach(function (node) {
        try { if (node.stop) node.stop(); node.disconnect(); } catch (e) {}
      });
      ambientNodes = [];
    }
    function cancelLoad() {
      if (!Music.loading) return;
      Music.loading.cancelled = true;
      if (Music.loading.controller) Music.loading.controller.abort();
    }
    function pauseMusic() {
      remember(Music.active); stopSting();
      Music.voices.slice().forEach(retire);
      stopAmbience(); cancelLoad();
    }
    function stopEffects() {
      live.slice().forEach(function (r) {
        r.src.onended = null;
        try { r.src.stop(); r.src.disconnect(); r.g.disconnect(); } catch (e) {}
      });
      live = [];
    }
    function trimCache() {
      var beds = Music.cacheOrder.filter(function (n) { return n.indexOf('music_') === 0; });
      beds.forEach(function (n) {
        if (beds.length <= 2 || n === Music.desired ||
            Music.voices.some(function (r) { return r.name === n; })) return;
        delete Music.buffers[n];
        Music.cacheOrder.splice(Music.cacheOrder.indexOf(n), 1);
        beds.splice(beds.indexOf(n), 1);
      });
    }
    function requestMusic(path, kind, token) {
      return new Promise(function (resolve, reject) {
        if (token.cancelled) { reject(new Error('Music cancelled')); return; }
        var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        token.controller = controller;
        var timer = setTimeout(function () {
          if (controller) controller.abort();
          reject(new Error('Music request timeout'));
        }, 12000);
        fetch(assetURL(path), controller ? { signal: controller.signal } : undefined).then(function (r) {
          if (!r.ok) throw new Error('Music HTTP ' + r.status);
          return r[kind]();
        }).then(function (data) {
          clearTimeout(timer); token.controller = null;
          if (token.cancelled) reject(new Error('Music cancelled')); else resolve(data);
        }, function (error) { clearTimeout(timer); token.controller = null; reject(error); });
      });
    }
    function decodeMusic(ab, token) {
      return new Promise(function (resolve, reject) {
        if (token.cancelled) { reject(new Error('Music cancelled')); return; }
        var timer = setTimeout(function () { reject(new Error('Music decode timeout')); }, 12000);
        ac.decodeAudioData(ab, function (buf) {
          clearTimeout(timer);
          if (token.cancelled) reject(new Error('Music cancelled')); else resolve(buf);
        }, function (error) { clearTimeout(timer); reject(error); });
      });
    }
    function validMap(map) {
      if (!map || map.schemaVersion !== 2 || map.sampleRate !== 44100 || !map.tracks) return false;
      return MUSIC_KEYS.every(function (name) {
        var e = map.tracks[name], loop = name.indexOf('music_') === 0;
        return e && e.file === name + '.m4a' && e.loop === loop &&
          Number.isSafeInteger(e.samples) && e.samples > 0 &&
          e.samples <= map.sampleRate * (loop ? 600 : 60);
      });
    }
    function loadMusic() {
      if (!musicAllowed() || Music.loading || !window.fetch || Date.now() < Music.retryAt) return;
      var name = Music.desired && !Music.buffers[Music.desired] ? Music.desired
        : !Music.buffers.sting_win ? 'sting_win' : !Music.buffers.sting_lose ? 'sting_lose' : null;
      if (!name) return;
      var token = { cancelled: false, controller: null };
      Music.loading = token;
      var task = Music.map ? Promise.resolve(Music.map) : requestMusic('audio/music_map.json', 'json', token);
      task.then(function (map) {
        if (!validMap(map)) throw new Error('Music map format');
        Music.map = map;
        if (!musicAllowed() || token.cancelled) return;
        name = Music.desired && !Music.buffers[Music.desired] ? Music.desired : name;
        if (Music.buffers[name]) return;
        var info = map.tracks[name];
        if (info.loop) {
          Music.voices.slice().forEach(function (r) { if (r !== Music.active) retire(r); });
          Music.cacheOrder.slice().forEach(function (n) {
            if (n.indexOf('music_') === 0 && (!Music.active || n !== Music.active.name)) {
              delete Music.buffers[n]; Music.cacheOrder.splice(Music.cacheOrder.indexOf(n), 1);
            }
          });
        }
        return requestMusic('audio/' + info.file, 'arrayBuffer', token).then(function (ab) {
          return decodeMusic(ab, token);
        }).then(function (buf) {
          if (token.cancelled) return;
          var frames = Math.round(info.samples * ac.sampleRate / map.sampleRate);
          if (buf.length + 2 < frames) throw new Error('Music track truncated');
          var out = buf;
          if (buf.length !== frames) {
            out = ac.createBuffer(buf.numberOfChannels, frames, ac.sampleRate);
            for (var c = 0; c < buf.numberOfChannels; c++) out.getChannelData(c).set(buf.getChannelData(c).subarray(0, frames));
          }
          Music.buffers[name] = out;
          if (Music.cacheOrder.indexOf(name) < 0) Music.cacheOrder.push(name);
          trimCache();
        });
      }).then(function () {
        if (Music.loading !== token) return;
        Music.loading = null; Music.failed = 0; Music.retryAt = 0;
        reconcileMusic();
      }).catch(function () {
        if (Music.loading !== token) return;
        Music.loading = null;
        if (!token.cancelled) Music.retryAt = Date.now() + Math.min(8000, ++Music.failed * 1000);
        else { Music.retryAt = 0; reconcileMusic(); }
      });
    }
    function reconcileMusic() {
      if (!musicAllowed() || ac.state !== 'running') return;
      startAmbience();
      var name = Music.desired, buf = Music.buffers[name];
      if (!name) {
        if (Music.active) {
          var leaving = Music.active;
          remember(leaving); Music.active = null;
          fadeBed(leaving.gain.gain, 0);
          leaving.timer = setTimeout(function () { retire(leaving); }, 1500);
        }
        return;
      }
      if (!buf) { loadMusic(); return; }
      if (Music.active && Music.active.name === name) { loadMusic(); return; }
      Music.voices.slice().forEach(function (r) { if (r !== Music.active) retire(r); });
      var old = Music.active, t = ac.currentTime;
      if (old) {
        remember(old); fadeBed(old.gain.gain, 0);
        old.timer = setTimeout(function () { retire(old); trimCache(); }, 1500);
      }
      var src = ac.createBufferSource(), gain = ac.createGain();
      src.buffer = buf; src.loop = true; src.loopEnd = buf.duration;
      gain.gain.setValueAtTime(0, t);
      fadeBed(gain.gain, Music.sting ? 0.12 : 1);
      src.connect(gain); gain.connect(musicBus);
      var rec = { src: src, gain: gain, name: name, startedAt: t, offset: (Music.offsets[name] || 0) % buf.duration };
      Music.active = rec; Music.voices.push(rec);
      src.onended = function () { retire(rec); };
      src.start(t, rec.offset);
      trimCache(); loadMusic();
    }
    var previewMix = false;
    function musicGain() {
      if (musicBus) ramp(musicBus.gain,
        audioSettings.musicMuted ? 0 : MUSIC_LEVEL * audioSettings.musicVolume * (previewMix ? 1 : Music.phaseGain), 0.12);
    }
    function selectMusic() {
      var name = Music.scene === 'keep' ? (Music.phase.boss && Music.phase.waveActive ? 'music_boss' : Music.runTrack)
        : Music.scene === 'lost' || Music.scene === 'stopped' ? null : 'music_hall';
      if (name !== Music.desired) Music.desired = name;
      var level = Music.scene === 'keep' ? (Music.phase.playing ? (Music.phase.waveActive ? 1 : 0.94) : 0.60) : 1;
      if (level !== Music.phaseGain) { Music.phaseGain = level; musicGain(); }
      reconcileMusic();
    }
    function foreground() {
      if (!ac || document.hidden) return;
      Music.backgrounded = false;
      if (muted) return;
      ac.resume().then(function () { if (!document.hidden) reconcileMusic(); }).catch(function () {});
    }
    document.addEventListener('visibilitychange', function () {
      if (!ac) return;
      if (document.hidden) { Music.backgrounded = true; pauseMusic(); stopEffects(); ac.suspend().catch(function () {}); }
      else foreground();
    });
    window.addEventListener('pagehide', function () {
      Music.backgrounded = true;
      if (ac) { pauseMusic(); stopEffects(); ac.suspend().catch(function () {}); }
    });
    window.addEventListener('pageshow', foreground);
    function recoverAudio() {
      if (ac && ac.state !== 'running' && !Music.backgrounded && !document.hidden && !muted) foreground();
    }
    window.addEventListener('focus', recoverAudio);
    window.addEventListener('pointerup', recoverAudio);
    window.addEventListener('keydown', recoverAudio);
    var api = {
      unlock: function () {
        if (document.hidden) return;
        var a = ctx();
        if (!a) return;
        Music.backgrounded = false;
        if (a.state !== 'running') a.resume().then(reconcileMusic).catch(function () {});
        else reconcileMusic();
      },
      scene: function (scene) {
        scene = ['keep', 'won', 'lost'].indexOf(scene) >= 0 ? scene : 'hall';
        if (scene !== Music.scene || (scene === 'keep' && Music.newRun)) stopSting();
        if (scene === 'keep' && Music.newRun) {
          Music.newRun = false; Music.runTrack = Music.runIndex++ % 2 ? 'music_keep_alt' : 'music_keep';
          Music.offsets[Music.runTrack] = 0; Music.phase = { playing: true, waveActive: false, boss: false };
        }
        Music.scene = scene; selectMusic();
      },
      setPhase: function (phase) { Music.phase = phase; selectMusic(); },
      cue: function (name) {
        if (name !== 'win' && name !== 'lose') return;
        if (!musicAllowed() || ac.state !== 'running') return;
        if (Music.scene !== (name === 'win' ? 'won' : 'lost')) return;
        var buf = Music.buffers['sting_' + name];
        if (!buf) { loadMusic(); return; }
        stopSting();
        var src = ac.createBufferSource(), rec = { src: src, name: 'sting_' + name };
        src.buffer = buf; src.connect(musicBus); Music.sting = rec;
        if (Music.active) ramp(Music.active.gain.gain, 0.12, 0.25);
        src.onended = function () {
          if (Music.sting === rec) {
            Music.sting = null;
            if (Music.active) ramp(Music.active.gain.gain, 1, 0.65);
          }
          src.disconnect();
        };
        src.start();
      },
      clear: function () {
        if (!musicAllowed() || ac.state !== 'running' || Music.scene !== 'keep') return;
        var n = Math.round(ac.sampleRate * 0.10), buf = ac.createBuffer(1, n, ac.sampleRate), data = buf.getChannelData(0);
        for (var i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n) * Math.exp(-7 * i / n) * 0.12;
        voice(buf, musicBus, 1, 0.7, 1);
      },
      replayVaried: function () { Music.newRun = true; stopSting(); },
      stopAll: function () { Music.scene = 'stopped'; Music.desired = null; pauseMusic(); },
      mixPreview: function (enabled) {
        if (previewMix === enabled) return;
        previewMix = enabled; musicGain();
      },
      mixLabel: function () {
        var score = !muted && !audioSettings.musicMuted && audioSettings.musicVolume > 0;
        var effects = !muted && !audioSettings.sfxMuted && audioSettings.sfxVolume > 0;
        return score ? (effects ? 'Music & FX' : 'Music only') : (effects ? 'FX only' : 'Muted');
      },
      trackStatus: function () {
        if (muted) return 'All sound is muted';
        if (audioSettings.musicMuted) return 'Music is off';
        if (!audioSettings.musicVolume) return 'Music volume is zero';
        if (!ac || ac.state !== 'running') return 'Tap to resume audio';
        var song = Music.sting || Music.active;
        if (song && song.name && Music.map) return Music.map.tracks[song.name].title || 'Music playing';
        if (!Music.desired) return 'Music paused';
        return Music.failed ? 'Retrying music…' : 'Loading music…';
      },
      getAudioSettings: function () {
        return { musicVolume: audioSettings.musicVolume, sfxVolume: audioSettings.sfxVolume,
          musicMuted: audioSettings.musicMuted, sfxMuted: audioSettings.sfxMuted };
      },
      setAudioSetting: function (key, value) {
        if (key !== 'musicVolume' && key !== 'sfxVolume' && key !== 'musicMuted' && key !== 'sfxMuted') return;
        audioSettings[key] = key.indexOf('Volume') >= 0 ? audioVolume(value, audioSettings[key]) : !!value;
        mixSaved = saveSound('hoardling.audio', JSON.stringify(audioSettings));
        musicGain();
        if (sfxBus) ramp(sfxBus.gain, audioSettings.sfxMuted ? 0 : FX_LEVEL * audioSettings.sfxVolume, 0.06);
        if (audioSettings.sfxMuted || audioSettings.sfxVolume === 0) stopEffects();
        if (!musicAllowed()) pauseMusic(); else if (!Music.backgrounded) foreground();
      },
      otherCave: false,
      play: function (name, key, opts) {
        if (!ac || muted || audioSettings.sfxMuted || audioSettings.sfxVolume === 0 || document.hidden || Music.backgrounded || ac.state !== 'running' || Sfx.otherCave) return;
        opts = opts || {};
        var now = Date.now();
        var gk = key === undefined ? name : name + '#' + key;
        if (!opts.nolimit && RATE_MS[name] && lastPlay[gk] && now - lastPlay[gk] < RATE_MS[name]) return;
        if (RATE_MS[name]) lastPlay[gk] = now;
        var buf = buffer(name);
        if (!buf) return;
        voice(buf, sfxBus, (opts.rate || 1) * (1 + (Math.random() - 0.5) * 0.14),
              (opts.gain === undefined ? 1 : opts.gain) * (FX_TRIM[name] || 1), opts.pri);
      },
      kill: function (type, hp, id) {
        api.play(KILL_SFX[type] || 'popSmall', id,
                 { rate: killRate(hp), pri: 2, nolimit: true });
      },
      isMuted: function () { return muted; },
      soundSaved: function () { return mixSaved && muteSaved; },
      setMuted: function (v) {
        muted = !!v;
        muteSaved = saveSound('hoardling.muted', muted ? '1' : '0');
        if (master) ramp(master.gain, muted ? 0 : 1, 0.06);
        if (muted) { pauseMusic(); stopEffects(); } else if (!Music.backgrounded) foreground();
      },
      toggle: function () { api.setMuted(!muted); return muted; },
    };
    return api;
  })();

  var FORGE_NODES = [
    { id: 'dmg',    name: 'Whetted Fangs',   desc: '+8% tower damage / rank',  ranks: 3 },
    { id: 'range',  name: 'Far-Seeing Eyes', desc: '+6% tower range / rank',   ranks: 2 },
    { id: 'gold',   name: 'Seed Purse',      desc: '+25 starting gold / rank', ranks: 2 },
    { id: 'breath', name: 'Deep Lungs',      desc: "Wick's breath: 14s -> 11s", ranks: 1 },
    { id: 'refund', name: 'Honest Fences',   desc: 'sell refund 70% -> 80%',   ranks: 1 },
  ];

  var TRIALS = {
    purse:   { name: 'One Good Purse', pitch: 'No bounties. Sell for a full refund.',
               mods: { bountyMul: 0, startGold: 480, sellRefund: 1 } },
    picnic:  { name: 'Kobold Picnic',  pitch: 'No crossbows. The crew is out to lunch.',
               mods: { bannedTower: 'ballista' } },
    greased: { name: 'Greased Boots',  pitch: 'Thieves flee 50% faster with your gold.',
               mods: { fleeMul: 1.5 } },
    guttered:  { name: 'Guttered Torches', pitch: 'Machines lose 28% of their range.',
                 mods: { rangeMul: 0.72 } },
    lean:      { name: 'Lean Season',      pitch: 'Start with 60 gold. Earn 60% more per kill.',
                 mods: { startGoldSet: 60, bountyMul: 1.6 } },
    smothered: { name: 'Smothered Fire',   pitch: 'Wick can’t use Breath. Build for crowds.',
                 mods: { breathOff: true } },
  };
  var TRIAL_ORDER = ['purse', 'picnic', 'greased', 'guttered', 'lean', 'smothered'];

  var DUEL_WAVES = 12;
  var DUEL_LANE_PURSE = 0.60;
  function duelStartGold(at, mapIdx) {
    var mp = MAPS[mapIdx | 0] || MAPS[0];
    if (mp.duelShared) return Math.round(100 + 125 * (at | 0));
    var lanes = (PATHS[mapIdx | 0] || PATHS[0]).length;
    return Math.round((100 + 125 * (at | 0)) * (1 + DUEL_LANE_PURSE * (lanes - 1)));
  }
  var DUEL_ARENAS = [
    { seed: 0xd00dfeed, map: 5, at: 3 },
    { seed: 0x7a11ba5e, map: 5, at: 3 },
    { seed: 0x1ceb00da, map: 5, at: 4 },
    { seed: 0xa11ecafe, map: 5, at: 5 },
    { seed: 0x5eed1a3f, map: 5, at: 4 },
    { seed: 0x0dd1e5ec, map: 5, at: 3 },
  ];
  var RIVALS = [
    { id: 'tallow', tint: '#e0c070', coat: 'bone', finish: 'brass',   keep: 'stone',  hoard: 'copper', name: 'Tallow', rank: 'APPRENTICE', pips: 1, policy: 'rival_tallow', wick: false, purse: 0.85,
      blurb: 'Builds cheap machines. Never upgrades.' },
    { id: 'flint',  tint: '#7fb0e0', coat: 'cobalt', finish: 'iron', keep: 'slate',  hoard: 'silver', name: 'Flint', rank: 'BROAD HAND', pips: 2, policy: 'rival_flint', wick: false, purse: 0.75,
      blurb: 'Spreads machines along the whole road.' },
    { id: 'ember',  tint: '#ff8a3c', coat: 'bronze', finish: 'gilt', keep: 'sand',   hoard: 'coin', name: 'Ember', rank: 'DEEP HAND', pips: 2, policy: 'rival_ember', wick: false, purse: 0.95,
      blurb: 'Piles upgrades onto a few machines.' },
    { id: 'cinder', tint: '#b06adf', coat: 'amethyst', finish: 'bone', keep: 'basalt', hoard: 'gem', name: 'Cinder', rank: 'DRAKE', pips: 3, policy: 'rival_cinder', wick: true, purse: 1.15,
      blurb: 'Joins the fight on the cavern floor.' },
  ];
  var RIVAL_ORDER = ['tallow', 'flint', 'ember', 'cinder'];
  function duelSeedIdx(rivalIdx) { return (dayNumber() + rivalIdx) % DUEL_ARENAS.length; }
  function duelMapAt(seedIdx) { return Math.min(MAPS.length - 1, DUEL_ARENAS[seedIdx].map | 0); }
  function rivalReady(rivalIdx) {
    var rv = RIVALS[rivalIdx | 0];
    return !!(rv && RIVAL_PLANS[rv.id]);
  }


  var COAT_SCALE = { c: 0.021, full: 0.025, gone: 0.048, s0: 0.25, s1: 0.50 };
  var COAT_WARM  = { c: 0.092, full: 0.020, gone: 0.045, s0: 0.30, s1: 0.55 };
  var COAT_CREAM = 0.62;

  var COATS = [
    { id: 'ember',     name: 'Ember',        hue: null,  sat: 1.00, val: 1.00, price: 0,
      how: 'Wick as he is.' },
    { id: 'verdigris', name: 'Verdigris',    hue: 0.365, sat: 0.86, val: 1.02, price: 120,
      how: 'Copper left too long in a wet cave.' },
    { id: 'bronze',    name: 'Old Bronze',   hue: 0.095, sat: 0.95, val: 1.06, price: 120,
      how: 'Foundry-warm, straight off the pour.' },
    { id: 'cobalt',    name: 'Cobalt',       hue: 0.590, sat: 0.92, val: 1.00, price: 200,
      how: 'Deep-seam blue. Cold to the touch.' },
    { id: 'viridian',  name: 'Sea Serpent',  hue: 0.470, sat: 0.90, val: 0.98, price: 200,
      how: 'Something in the family swam.' },
    { id: 'amethyst',  name: 'Amethyst',     hue: 0.775, sat: 0.88, val: 1.00, price: 260,
      how: 'Gem-struck. The rarest seam in the mountain.' },
    { id: 'obsidian',  name: 'Obsidian',     hue: 0.980, sat: 0.22, val: 0.60, price: 260,
      how: 'Glass and ash. Nothing reflects off him.' },
    { id: 'bone',      name: 'Bone Wyrm',    hue: 0.105, sat: 0.20, val: 1.30, price: 320,
      how: 'Pale as the things further down.' },
  ];

  var LIFT_KNEE   = 0.22;

  var MAT_BRASS = { c: 0.075, full: 0.075, gone: 0.110, s0: 0.10, vmax: 1.01, vmin: 0.00 };
  var MAT_RIM   = { c: 0.575, full: 0.075, gone: 0.110, s0: 0.15, vmax: 1.01, vmin: 0.00 };
  var MAT_MASONRY = { c: 0.085, full: 0.050, gone: 0.070, s0: 0.06, vmax: 1.01, vmin: 0.00 };
  var MAT_ROOF    = { c: 0.615, full: 0.055, gone: 0.065, s0: 0.15, vmax: 1.01, vmin: 0.00 };
  var MAT_GLOW    = { c: 0.140, full: 0.030, gone: 0.042, s0: 0.20, vmax: 1.01, vmin: 0.78 };

  var COINS = [
    { id: 'gate',   name: 'Copper Gatehouse', art: 'coin_gate', price: 0,
      face: '#e0a468', edge: '#8a5a1d', ink: '#7a4418', stamp: 'gate',
      how: 'The coin Wick has always counted in.' },
    { id: 'keepc',  name: 'Silver Keep',      art: 'coin_keep', price: 140,
      face: '#d8dee6', edge: '#7d8894', ink: '#5c6672', stamp: 'keep',
      how: 'Struck for the Long Sleep. Still legal tender.' },
    { id: 'citadel',name: 'Gold Citadel',     art: 'coin_citadel', price: 220,
      face: '#ffd75e', edge: '#8a5a1d', ink: '#8a5a1d', stamp: 'citadel',
      how: 'Three towers over a curtain wall, in high relief.' },
    { id: 'bastion',name: 'Blackiron Bastion',art: 'coin_bastion', price: 300,
      face: '#5a5f68', edge: '#2b2e34', ink: '#c9cfd8', stamp: 'bastion',
      how: 'Iron does not shine. That is the point.' },
    { id: 'spire',  name: 'Electrum Spire',   art: 'coin_spire', price: 380,
      face: '#f2e9a8', edge: '#a08b3c', ink: '#7d6a24', stamp: 'spire',
      how: 'Gold and silver, poured together, arguing.' },
    { id: 'moon', name: 'Moonkeep', art: 'coin_moon', price: 40,
      face: '#5376de', edge: '#d5dcff', ink: '#ffe49e', stamp: 'keep',
      how: 'A silver tower under a sliver of gold.' },
  ];

  var HOARDS = [
    { id: 'coin',  name: 'Coin Bank',    art: null, price: 0,   tint: null,
      how: 'Loose coin, heaped and slipping.' },
    { id: 'silver',name: 'Silver Tithe', art: 'hoard_silver', price: 160, tint: '#cfd6de', sat: 0.30, val: 1.12,
      how: 'A colder pile. Reads clean across the cavern.' },
    { id: 'gem',   name: 'Gem Seam',     art: 'hoard_gem', price: 240, tint: '#7fd4e8', sat: 0.85, val: 1.05,
      how: 'Cut stones packed in among the coin.' },
    { id: 'copper',name: 'Copper Run',   art: 'hoard_copper', price: 160, tint: '#e08a4a', sat: 0.90, val: 0.96,
      how: 'What a small workshop actually earns.' },
    { id: 'plate', name: 'Plate & Cup',  art: 'hoard_plate', price: 300, tint: '#ffe9a8', sat: 0.72, val: 1.18,
      how: 'Goblets, salvers, a crown nobody claims.' },
    { id: 'vein', name: 'Moon Vein', art: 'hoard_moon', price: 60, tint: '#ad8afc', sat: 0.95, val: 1.10,
      how: 'Amethysts grow between the coins.' },
  ];

  var KEEPS = [
    { id: 'stone',  name: 'Grey Stone',   art: null, price: 0,   tint: null,
      how: 'The keep above the workshop.' },
    { id: 'slate',  name: 'Slate Roofs',  art: 'keep_slate', price: 150, tint: '#8fa4c0', sat: 0.55, val: 1.02,
      how: 'Slate walls, slate roofs. Cut cold and set square.' },
    { id: 'sand',   name: 'Sandstone',    art: null, price: 150,
      art: 'keep_sand',
      bands: [{ band: MAT_GLOW,    hue: null,  sat: 1.00, val: 1.00 },
              { band: MAT_ROOF,    hue: 0.045, sat: 0.95, val: 1.05 },
              { band: MAT_MASONRY, hue: 0.100, sat: 1.25, val: 1.12 }], tint: '#e6c489', sat: 0.62, val: 1.10,
      how: 'Warm rock from the shallow galleries.' },
    { id: 'basalt', name: 'Basalt',       art: null, price: 230,
      art: 'keep_basalt',
      bands: [{ band: MAT_GLOW,    hue: 0.075, sat: 1.35, val: 1.20 },
              { band: MAT_ROOF,    hue: null,  sat: 0.15, val: 0.42, lift: 0.06 },
              { band: MAT_MASONRY, hue: 0.030, sat: 0.25, val: 0.38, lift: 0.06 }], tint: '#5a5560', sat: 0.35, val: 0.74,
      how: 'Cut from the seam the fire came up through.' },
  ];

  var ROADS = [
    { id: 'cobble', name: 'Old Cobble',   art: null, price: 0,   tint: null,
      how: 'The road they have always come down.' },
    { id: 'flag',   name: 'Flagstone',    art: 'road_flag', price: 140, tint: '#b9b3a4', sat: 0.40, val: 1.08,
      how: 'Laid flat. Easier on a laden thief.' },
    { id: 'bone',   name: 'Bone Road',    art: 'road_bone', price: 220, tint: '#e8e0cc', sat: 0.22, val: 1.22,
      how: 'Paved with what the last lot left behind.' },
    { id: 'ash',    name: 'Ashfall',      art: 'road_ash', price: 220, tint: '#4e4a52', sat: 0.25, val: 0.72,
      how: 'Scorched black. Wick has been practising.' },
  ];

  var FINISHES = [
    { id: 'brass',  name: 'Workshop Brass', price: 0,   bands: null,
      how: 'What Wick builds with.' },
    { id: 'iron',   name: 'Blackiron',      price: 180,
      bands: [{ band: MAT_RIM, hue: null, sat: 1.00, val: 1.00 },
              { band: MAT_BRASS, hue: null, sat: 0.16, val: 0.60, lift: 0.05 }],
      how: 'Stripped, blacked and re-riveted.' },
    { id: 'verd',   name: 'Verdigris',      price: 220,
      bands: [{ band: MAT_RIM, hue: null, sat: 1.00, val: 1.00 },
              { band: MAT_BRASS, hue: 0.420, sat: 0.72, val: 0.98 }],
      how: 'Left out in a wet cave and forgiven.' },
    { id: 'gilt',   name: 'Gilt Works',     price: 300,
      bands: [{ band: MAT_RIM, hue: null, sat: 1.00, val: 1.00 },
              { band: MAT_BRASS, hue: 0.120, sat: 1.18, val: 1.16 }],
      how: 'He spent the hoard on the machines.' },
    { id: 'bone',   name: 'Bonework',       price: 260,
      bands: [{ band: MAT_RIM, hue: null, sat: 1.00, val: 1.00 },
              { band: MAT_BRASS, hue: 0.095, sat: 0.20, val: 1.22 }],
      how: 'Ivory and gut. Quieter than brass.' },
    { id: 'starsteel', name: 'Starsteel', price: 80,
      bands: [{ band: MAT_RIM, hue: null, sat: 1.00, val: 1.00 },
              { band: MAT_BRASS, hue: 0.622, sat: 0.90, val: 1.10, lift: 0.06 }],
      how: 'Blue steel forged from a fallen star.' },
  ];

  var SLOTS = [
    { id: 'coat',  name: 'WICK',   items: COATS,  base: null },
    { id: 'coin',  name: 'COIN',   items: COINS,  base: null },
    { id: 'hoard', name: 'HOARD',  items: HOARDS, base: 'mound' },
    { id: 'keep',  name: 'KEEP',   items: KEEPS,  base: 'keep' },
    { id: 'road',  name: 'ROAD',   items: ROADS,  base: 'road' },
    { id: 'finish',name: 'WORKS',  items: FINISHES, base: 't_ballista' },
  ];
  var SLOT_BY_ID = {};
  for (var _si = 0; _si < SLOTS.length; _si++) SLOT_BY_ID[SLOTS[_si].id] = SLOTS[_si];

  function exactCosItem(slot, id) {
    if (typeof slot !== 'string' || typeof id !== 'string' ||
        !Object.prototype.hasOwnProperty.call(SLOT_BY_ID, slot)) return null;
    var items = SLOT_BY_ID[slot].items;
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
    return null;
  }
  function cosItem(slot, id) {
    if (!Object.prototype.hasOwnProperty.call(SLOT_BY_ID, slot)) return null;
    return exactCosItem(slot, id) || SLOT_BY_ID[slot].items[0];
  }

  var MARK_AWARDS = {
    starFirst: 40,
    trialBadge: 60,
    rivalFirst: 90,
    dailyWave: 12,
  };

  function readProgress(key) {
    try { return localStorage.getItem(key); }
    catch (_) {
      try { return localStorage.getItem(key); }
      catch (retry) { return undefined; }
    }
  }
  var Save = (function () {
    var profileUnread = false;
    var KEY2 = 'hoardling.save.v2', KEY1 = 'hoardling.save.v1';
    var DAILY_LEDGER = 16;
    var data = { stars: Array(CAMPAIGN_MAPS).fill(0), dailyBestWave: 0, tut: 0, daily: { day: 0, best: 0 }, forge: {}, seen: {}, trials: {}, duels: {},
                 marks: 0, owned: {}, equip: {}, dailyPaid: [] };
    try {
      var raw = readProgress(KEY2);
      profileUnread = raw === undefined;
      if (raw) {
        var p = JSON.parse(raw);
        if (Array.isArray(p.stars)) {
          for (var i = 0; i < data.stars.length; i++) data.stars[i] = (p.stars[i] | 0) || 0;
        }
        if (typeof p.dailyBestWave === 'number') data.dailyBestWave = p.dailyBestWave | 0;
        if (typeof p.tut === 'number') data.tut = p.tut | 0;
        if (p.daily && typeof p.daily.day === 'number') data.daily = { day: p.daily.day | 0, best: p.daily.best | 0 };
        if (p.seen && typeof p.seen === 'object') {
          for (var sk in ENEMY_TYPES) if (p.seen[sk]) data.seen[sk] = 1;
        }
        if (p.forge && typeof p.forge === 'object') {
          for (var fi = 0; fi < FORGE_NODES.length; fi++) {
            var nid = FORGE_NODES[fi].id;
            data.forge[nid] = Math.min(FORGE_NODES[fi].ranks, (p.forge[nid] | 0) || 0);
          }
        }
        if (p.trials && typeof p.trials === 'object') {
          for (var tl in p.trials) {
            var li = tl | 0;
            if (String(li) !== tl || li < 0 || li >= CAMPAIGN_MAPS) continue;
            if (!p.trials[tl] || typeof p.trials[tl] !== 'object') continue;
            data.trials[li] = data.trials[li] || {};
            for (var to = 0; to < TRIAL_ORDER.length; to++) {
              if (p.trials[tl][TRIAL_ORDER[to]]) data.trials[li][TRIAL_ORDER[to]] = 1;
            }
          }
        }
        if (typeof p.marks === 'number' && isFinite(p.marks)) data.marks = Math.max(0, Math.min(999999, p.marks | 0));
        if (Array.isArray(p.dailyPaid)) {
          for (var dp = 0; dp < p.dailyPaid.length && data.dailyPaid.length < DAILY_LEDGER; dp++) {
            var row = p.dailyPaid[dp];
            if (!row || typeof row !== 'object') continue;
            if (typeof row.s !== 'string' || !/^\d{1,10}$/.test(row.s)) continue;
            if (typeof row.w !== 'number' || !isFinite(row.w) || row.w < 0) continue;
            data.dailyPaid.push({ s: row.s, w: Math.min(9999, row.w | 0) });
          }
        }
        if (p.owned && typeof p.owned === 'object') {
          for (var os = 0; os < SLOTS.length; os++) {
            var sl = SLOTS[os], row = p.owned[sl.id];
            if (!row || typeof row !== 'object') continue;
            for (var oi = 0; oi < sl.items.length; oi++) {
              if (row[sl.items[oi].id]) {
                (data.owned[sl.id] = data.owned[sl.id] || {})[sl.items[oi].id] = 1;
              }
            }
          }
        }
        if (p.equip && typeof p.equip === 'object') {
          for (var es = 0; es < SLOTS.length; es++) {
            var esl = SLOTS[es], want = p.equip[esl.id];
            if (typeof want !== 'string') continue;
            for (var ei = 0; ei < esl.items.length; ei++) {
              if (esl.items[ei].id === want &&
                  (esl.items[ei].price === 0 || (data.owned[esl.id] && data.owned[esl.id][want]))) {
                data.equip[esl.id] = want;
              }
            }
          }
        }
        if (p.duels && typeof p.duels === 'object') {
          for (var ro = 0; ro < RIVAL_ORDER.length; ro++) {
            var rid = RIVAL_ORDER[ro], rec = p.duels[rid];
            if (!rec || typeof rec !== 'object' || !rec.w) continue;
            data.duels[rid] = { w: 1, m: Math.max(0, Math.min(CFG.startHoard, rec.m | 0)) };
          }
        }
      } else if (!profileUnread) {
        var raw1 = readProgress(KEY1);
        profileUnread = raw1 === undefined;
        if (raw1) {
          var p1 = JSON.parse(raw1);
          if (typeof p1.campaignStars === 'number') data.stars[0] = p1.campaignStars | 0;
          if (typeof p1.dailyBestWave === 'number') data.dailyBestWave = p1.dailyBestWave | 0;
          if (typeof p1.tut === 'number') data.tut = p1.tut | 0;
        }
      }
    } catch (e) {   }
    function changed() {
      var latest = readProgress(KEY2);
      return !profileUnread && latest !== undefined && latest !== raw;
    }
    function write(candidate) {
      if (profileUnread || readProgress(KEY2) !== raw) return false;
      try {
        var encoded = JSON.stringify(candidate || data);
        localStorage.setItem(KEY2, encoded);
        if (readProgress(KEY2) !== encoded) return false;
        raw = encoded;
        return true;
      } catch (e) { return false; }
    }
    function setForge(next) {
      if (!write(Object.assign({}, data, {forge:next}))) return false;
      data.forge = next;
      return true;
    }
    function addMarks(n) {
      n = n | 0;
      if (n <= 0) return 0;
      data.marks = Math.max(0, Math.min(999999, (data.marks | 0) + n));
      return n;
    }
    function dailyPaidFor(sKey) {
      for (var i = 0; i < data.dailyPaid.length; i++) if (data.dailyPaid[i].s === sKey) return data.dailyPaid[i].w | 0;
      return 0;
    }
    function setDailyPaid(sKey, wave) {
      for (var i = 0; i < data.dailyPaid.length; i++) {
        if (data.dailyPaid[i].s === sKey) { data.dailyPaid[i].w = wave | 0; return; }
      }
      data.dailyPaid.push({ s: sKey, w: wave | 0 });
      while (data.dailyPaid.length > DAILY_LEDGER) data.dailyPaid.shift();
    }
    function owns(slot, id) {
      var it = exactCosItem(slot, id);
      if (!it) return false;
      return !it.price || !!(data.owned[slot] && data.owned[slot][id]);
    }
    function equipped(slot) {
      var s2 = SLOT_BY_ID[slot];
      if (!s2) return null;
      var id = data.equip[slot];
      return (id && owns(slot, id)) ? cosItem(slot, id) : s2.items[0];
    }
    function changeLook(slot, id, operation, wear) {
      var spend = operation === 'buy', it = exactCosItem(slot, id);
      if (!it || profileUnread) return false;
      var unlocked = owns(slot, id), price = spend ? it.price : 0;
      if (spend && (unlocked || data.marks < price)) return false;
      if (!unlocked && operation === 'equip') return false;
      var next = Object.assign({}, data, {marks:data.marks - price});
      if (!unlocked) {
        next.owned = Object.assign({}, data.owned);
        next.owned[slot] = Object.assign({}, data.owned[slot]);
        next.owned[slot][id] = 1;
      }
      if (wear) {
        next.equip = Object.assign({}, data.equip);
        next.equip[slot] = id;
      }
      if (!write(next)) return false;
      data.marks = next.marks;
      data.owned = next.owned;
      data.equip = next.equip;
      return true;
    }
    function buy(slot, id, wear) { return changeLook(slot, id, 'buy', !!wear); }
    function grant(slot, id) { return changeLook(slot, id, 'grant', false); }
    function equip(slot, id) { return changeLook(slot, id, 'equip', true); }
    function unlocked(level) { return level === 0 || data.stars[level - 1] > 0; }
    function starsTotal() {
      var s = 0;
      for (var i = 0; i < CAMPAIGN_MAPS; i++) s += data.stars[i] | 0;
      return s;
    }
    function forgeCapacity() {
      var capacity = 0;
      for (var i = 0; i < FORGE_NODES.length; i++) capacity += FORGE_NODES[i].ranks;
      return capacity;
    }
    function forgeAvailable() { return Math.max(0, Math.min(starsTotal(), forgeCapacity()) - forgeSpent()); }
    function forgeSpent() {
      var s = 0;
      for (var i = 0; i < FORGE_NODES.length; i++) s += data.forge[FORGE_NODES[i].id] | 0;
      return s;
    }
    function forgeMods() {
      var f = data.forge;
      return {
        dmgMul: 1 + 0.08 * ((f.dmg | 0) || 0),
        rangeMul: 1 + 0.06 * ((f.range | 0) || 0),
        startGold: 25 * ((f.gold | 0) || 0),
        breathCd: (f.breath | 0) ? 11 : 14,
        sellRefund: (f.refund | 0) ? 0.8 : 0,
      };
    }
    return { data: data, write: write, changed: changed, setForge: setForge, unlocked: unlocked, unread:profileUnread,
             starsTotal: starsTotal, forgeSpent: forgeSpent, forgeAvailable: forgeAvailable, forgeCapacity: forgeCapacity, forgeMods: forgeMods,
             addMarks: addMarks, owns: owns, equipped: equipped,
             buy: buy, grant: grant, equip: equip,
             dailyPaidFor: dailyPaidFor, setDailyPaid: setDailyPaid };
  })();

  var CampaignCheckpoint = (function () {
    var KEY = 'hoardling.campaign.v1', VERSION = 1, loaded = false, cached = null, unread = false;
    var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
    function bad() { throw new Error('invalid campaign checkpoint'); }
    function object(o) { if (!o || Array.isArray(o) || typeof o !== 'object') bad(); return o; }
    function number(n, min, max, integer) {
      if (typeof n !== 'number' || !isFinite(n) || n < min || n > max || (integer && Math.floor(n) !== n)) bad();
      return n;
    }
    function bool(v) { if (typeof v !== 'boolean') bad(); return v; }
    function list(v, max) { if (!Array.isArray(v) || v.length > max) bad(); return v; }
    function fields(o, required, optional, flags) {
      object(o);
      var out = {};
      required.split(' ').filter(Boolean).forEach(function (k) {
        if (!own(o, k)) bad();
        out[k] = number(o[k], -1e7, 1e7);
      });
      (optional || '').split(' ').filter(Boolean).forEach(function (k) {
        if (own(o, k)) out[k] = number(o[k], -1e7, 1e7);
      });
      (flags || '').split(' ').filter(Boolean).forEach(function (k) {
        if (own(o, k)) out[k] = bool(o[k]);
      });
      return out;
    }
    function tar(o, payload) {
      var out = fields(o, payload ? 'd ln w dps dur max tid' : 'd ln w dps until tid');
      number(out.d, 0, 10000); number(out.ln, 0, 1, true);
      number(out.w, 1, 500); number(out.dps, 0, 10000); number(out.tid, 1, 1e7, true);
      if (payload) { number(out.dur, 0.01, 120); number(out.max, 1, 128, true); }
      return out;
    }
    function validate(raw) {
      object(raw);
      if (raw.version !== VERSION || raw.mode !== 'campaign') bad();
      var level = number(raw.level, 0, CAMPAIGN_MAPS - 1, true);
      var wave = number(raw.wave, 0, WAVE_TABLES[level].length - 1, true);
      if (raw.trial !== null && (typeof raw.trial !== 'string' || !own(TRIALS, raw.trial))) bad();
      var out = { version: VERSION, mode: 'campaign', level: level, wave: wave,
        seed: number(raw.seed, 1, 4294967295, true), trial: raw.trial,
        rng: number(raw.rng, -2147483648, 2147483647, true) };
      out.run = fields(raw.run, 'worldT gold hoard nextId stolenLost kills tollRecovered hitstopT', '', 'breathUsed motherReady castMother');
      number(out.run.worldT, 0, 1e7); number(out.run.gold, 0, 1e7);
      number(out.run.hoard, 1, CFG.startHoard, true); number(out.run.nextId, 1, 1e7, true);
      number(out.run.stolenLost, 0, CFG.startHoard, true); number(out.run.kills, 0, 1e7, true);
      number(out.run.tollRecovered, 0, 1e7, true); number(out.run.hitstopT, -1, 1);
      ['breathUsed', 'motherReady', 'castMother'].forEach(function (k) { bool(out.run[k]); });
      out.hero = fields(raw.hero, 'x y tx ty range dmg rate cd breathCd spd manTid face hp maxHp downT safeT tollCd', '', 'selected castBreath manned');
      ['selected', 'castBreath', 'manned'].forEach(function (k) { bool(out.hero[k]); });
      ['x', 'tx'].forEach(function (k) { number(out.hero[k], 0, WORLD_W); });
      ['y', 'ty'].forEach(function (k) { number(out.hero[k], 0, FLOOR.bottom); });
      number(out.hero.hp, 0, 1000); number(out.hero.maxHp, 1, 1000);
      number(out.hero.range, 1, 1000); number(out.hero.rate, 0.01, 100);
      number(out.hero.spd, 1, 1000); number(out.hero.downT, -1, 60);
      number(out.hero.manTid, -1, out.run.nextId - 1, true);
      var tids = {};
      out.towers = list(raw.towers, 128).map(function (t) {
        var r = fields(t, 'tid level fork x y padIdx cd targeting shotT',
          'paid own ln jamT lockId ramp shots sweeps _aimX _aimY _auraDmg _auraRate _faceRot _faceSign', '_manned _oc');
        if (typeof t.type !== 'string' || !own(TOWER_TYPES, t.type)) bad();
        r.type = t.type;
        number(r.tid, 1, out.run.nextId - 1, true);
        if (tids[r.tid]) bad(); tids[r.tid] = 1;
        number(r.level, 0, 2, true); number(r.fork, 0, 1, true);
        number(r.x, 0, WORLD_W); number(r.y, 0, FLOOR.bottom);
        number(r.padIdx, -1, MAPS[level].pads.length - 1, true);
        if (r.paid !== undefined) number(r.paid, 0, 10000, true);
        number(r.targeting, 0, AIM_MODES.length - 1, true);
        if (r.own !== undefined && r.own !== 0) bad();
        if (r.ln !== undefined && r.ln !== 0) bad();
        return r;
      });
      if (out.hero.manTid >= 0 && !tids[out.hero.manTid]) {
        out.hero.manTid = -1; out.hero.manned = false;
      }
      out.tar = list(raw.tar, 384).map(function (p) { return tar(p, false); });
      out.projectiles = list(raw.projectiles, 256).map(function (p) {
        var r = fields(p, 'x y dmg', 'target spd sx sy tx ty t dur splash burn tower own scald net hops dx dy', 'hero crit shieldbreak');
        if (p.kind !== 'lob' && p.kind !== 'bolt' && p.kind !== 'fire') bad();
        r.kind = p.kind;
        if (r.kind === 'lob') {
          ['sx','sy','tx','ty','t','splash','burn','tower','own','scald'].forEach(function (k) { number(r[k], -1e7, 1e7); });
          number(r.dur, 0.01, 10); number(r.t, 0, r.dur);
          r.tar = p.tar === null ? null : tar(p.tar, true);
        } else { number(r.target, 1, out.run.nextId - 1, true); number(r.spd, 1, 2000); }
        return r;
      });
      out.mods = fields(raw.mods, 'dmgMul rangeMul startGold breathCd sellRefund', 'startGoldSet bountyMul fleeMul', 'breathOff');
      number(out.mods.dmgMul, 0.1, 5); number(out.mods.rangeMul, 0.1, 5);
      number(out.mods.startGold, 0, 10000); number(out.mods.breathCd, 0.1, 120); number(out.mods.sellRefund, 0, 1);
      if (out.mods.startGoldSet !== undefined) number(out.mods.startGoldSet, 0, 10000);
      if (out.mods.bountyMul !== undefined) number(out.mods.bountyMul, 0, 10);
      if (out.mods.fleeMul !== undefined) number(out.mods.fleeMul, 0.1, 10);
      if (own(raw.mods, 'bannedTower')) {
        if (typeof raw.mods.bannedTower !== 'string' || !own(TOWER_TYPES, raw.mods.bannedTower)) bad();
        out.mods.bannedTower = raw.mods.bannedTower;
      }
      object(raw.leaks); out.leaks = {};
      Object.keys(raw.leaks).forEach(function (k) {
        if (!own(ENEMY_TYPES, k)) bad();
        var row = fields(raw.leaks[k], 'coins runs firstWave');
        number(row.coins, 0, CFG.startHoard, true); number(row.runs, 0, 1e7, true);
        number(row.firstWave, 1, WAVE_TABLES[level].length, true);
        out.leaks[k] = row;
      });
      return out;
    }
    var original;
    function changed() {
      if (!loaded) read();
      var latest = readProgress(KEY);
      return !unread && latest !== undefined && latest !== original;
    }
    function clear() {
      if (unread || readProgress(KEY) !== original) return;
      try {
        localStorage.removeItem(KEY);
        if (readProgress(KEY) !== null) return;
        cached = original = null; loaded = true;
      } catch (_) {}
    }
    function read() {
      if (loaded) return cached;
      loaded = true;
      var text = original = readProgress(KEY);
      unread = text === undefined;
      try {
        if (text) {
          if (text.length > 180000) bad();
          cached = validate(JSON.parse(text));
        }
      } catch (_) { clear(); }
      return cached;
    }
    function capture(g) {
      if (g.mode !== 'campaign' || g.isRival || g.state !== 'playing' || !g.waveActive || g.enemies.length || g.waveT !== 0) return false;
      if (!loaded) read();
      if (unread || Save.unread || Save.changed() || readProgress(KEY) !== original) return false;
      try {
        var snapshot = validate({ version: VERSION, mode: 'campaign',
          level: g.levelIdx, wave: g.wave, seed: g.seed, trial: g.trial, rng: _stream | 0,
          run: g, hero: g.hero, towers: g.towers, tar: g.tar,
          projectiles: g.projectiles, mods: g.mods, leaks: g.leaks });
        var encoded = JSON.stringify(snapshot);
        if (encoded.length > 180000) bad();
        localStorage.setItem(KEY, encoded);
        if (readProgress(KEY) !== encoded) return false;
        original = encoded;
        cached = snapshot; loaded = true;
        g._ownsCheckpoint = true;
        return true;
      } catch (_) { return false; }
    }
    function summary(withBudget) {
      var r = read();
      if (!r) return null;
      var checkpoint = { level: r.level, name: MAPS[r.level].name, wave: r.wave + 1,
        totalWaves: WAVE_TABLES[r.level].length, trial: r.trial ? TRIALS[r.trial].name : null };
      if (withBudget) {
        checkpoint.treasure=r.run.hoard;
        checkpoint.gold=r.run.gold;
        checkpoint.machines=r.towers.length;
      }
      return checkpoint;
    }
    function restore(g) {
      var stored = read();
      if (!stored || changed() || Save.changed()) return false;
      var r;
      try { r = validate(JSON.parse(JSON.stringify(stored))); } catch (_) { clear(); return false; }
      g.reset(r.seed, 'campaign', r.level, r.trial);
      g._ownsCheckpoint = true;
      Object.keys(r.run).forEach(function (k) { g[k] = r.run[k]; });
      g.hero = r.hero; g.towers = r.towers; g.tar = r.tar; g.projectiles = r.projectiles;
      g.mods = r.mods; g.leaks = r.leaks; g.wave = r.wave; _stream = r.rng;
      g.spawnQueue = g.buildWave(g.wave);
      g.waveActive = true; g.waveT = 0; g.countdown = 0;
      g._waveStartHoard = g.hoard;
      g._bossWave = g.spawnQueue.some(function (s) { return s.type === 'boss'; });
      g._mCue = g._bossWave ? { name: 'boss' } : null;
      g.state = 'playing'; g._acc = 0; g._last = 0;
      Input.drain();
      return true;
    }
    return { capture: capture, summary: summary, restore: restore, clear: clear, changed: changed };
  })();

  var Lb = (function () {
    var cfg = (typeof window !== 'undefined' && window.HOARDLING_LB) || null;
    function configured() { return !!(cfg && cfg.url && cfg.key && cfg.board); }
    function consent() {
      try {
        var c = localStorage.getItem('hoardling.lbConsent');
        if (c === 'yes' || c === 'no') return c;
        if (localStorage.getItem('hoardling.lbOut') === '1') {
          localStorage.setItem('hoardling.lbConsent', 'no');
          localStorage.removeItem('hoardling.lbOut');
          return 'no';
        }
      } catch (e) {}
      return null;
    }
    var consentEpoch = 0;
    function setConsent(yes) {
      if (yes && (deletionLock || deletionRecord && deletionRecord.status === 'pending')) return false;
      if (yes && deletionRecord && deletionRecord.status === 'deleted') {
        try { localStorage.removeItem(DELETION_KEY); deletionRecord = null; } catch (e) { return false; }
      }
      consentEpoch++;
      try {
        localStorage.setItem('hoardling.lbConsent', yes ? 'yes' : 'no');
        localStorage.removeItem('hoardling.lbOut');
        if (!yes) localStorage.removeItem('hoardling.lbq');
      } catch (e) {}
      if (!yes) token = null;
      return true;
    }
    function on() { return configured() && !deletionLock && !deletionRecord && consent() === 'yes'; }
    function current(epoch) { return on() && epoch === consentEpoch; }
    var sess = null;
    try { sess = JSON.parse(localStorage.getItem('hoardling.sb') || 'null'); } catch (e) {}
    function saveSess() { try { localStorage.setItem('hoardling.sb', JSON.stringify(sess)); } catch (e) {} }
    var DELETION_KEY = 'hoardling.accountDeletion.v1';
    var deletionRecord = null, deletionLock = false, deletionWait = null, deletionError = '';
    try { deletionRecord = JSON.parse(localStorage.getItem(DELETION_KEY) || 'null'); } catch (e) {}
    function deletionEnabled() { return !!(configured() && cfg.deleteUrl && /^https:\/\//.test(cfg.deleteUrl)); }
    function deletionState() {
      return { enabled: deletionEnabled(), pending: !!deletionLock || !!(deletionRecord && deletionRecord.status === 'pending'),
        deleted: !!(deletionRecord && deletionRecord.status === 'deleted'), busy: !!deletionWait,
        canCancel: !!(deletionRecord && deletionRecord.deletionStarted === false), error: deletionError };
    }
    function persistDeletion(record) {
      localStorage.setItem(DELETION_KEY, JSON.stringify(record)); deletionRecord = record;
    }
    function clearDeletedIdentity() {
      ['hoardling.sb', 'hoardling.lbq', 'hoardling.lbConsent', 'hoardling.lbOut'].forEach(function (key) { localStorage.removeItem(key); });
      sess = null; token = null; receipt = null;
      return deletionState();
    }
    function cancelDeletion() {
      if (deletionWait || !deletionRecord || deletionRecord.deletionStarted !== false) return false;
      try { localStorage.removeItem(DELETION_KEY); deletionRecord = null; deletionError = ''; return true; } catch (e) { return false; }
    }
    function deletionRequest(url, options) {
      if (!deletionLock || !deletionEnabled()) return Promise.reject(new Error('Confirm account deletion first.'));
      var controller = new AbortController(), timer = setTimeout(function () { controller.abort(); }, 30000);
      options.signal = controller.signal; options.credentials = 'omit';
      return fetch(url, options).finally(function () { clearTimeout(timer); });
    }
    function deleteAccount(confirmation) {
      if (deletionWait) return deletionWait;
      if (!deletionEnabled()) return Promise.reject(new Error('Account deletion is not available in this build.'));
      if (!deletionRecord && confirmation !== 'DELETE') return Promise.reject(new Error('Confirm deletion first.'));
      deletionLock = true; deletionError = ''; consentEpoch++; runEpoch++; token = null;
      deletionWait = (async function () {
        if (deletionRecord && deletionRecord.status === 'deleted') return clearDeletedIdentity();
        if (sessionWaiters) await new Promise(function (resolve, reject) {
          var timer = setTimeout(function () { reject(new Error('Account verification is taking too long. Reconnect and retry.')); }, 30000);
          sessionWaiters.push({ epoch: consentEpoch, cb: function (ok) { clearTimeout(timer); resolve(ok); } });
        });
        if (!deletionRecord) {
          if (!sess || !sess.access_token || !sess.refresh_token) throw new Error('No online account is saved on this device.');
          if (!sess.user_id) {
            var who = await deletionRequest(cfg.url + '/auth/v1/user', { headers: hdrs() });
            var identity = who.ok && await who.json();
            if (!identity && who.status === 401 && sess.refresh_token) {
              var restored = await deletionRequest(cfg.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST',
                headers: { 'apikey': cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: sess.refresh_token }) });
              var restoredSession = restored.ok && await restored.json();
              if (restoredSession && restoredSession.access_token && restoredSession.user && restoredSession.user.id) {
                acceptSession(restoredSession, true); identity = restoredSession.user;
              }
            }
            if (!identity || !identity.id) throw new Error('Your online account could not be verified. Reconnect and try again.');
            sess.user_id = identity.id; saveSess();
          }
          persistDeletion({ status: 'pending', userId: sess.user_id, accessToken: sess.access_token, idempotencyKey: crypto.randomUUID() });
        }
        for (var attempt = 0; attempt < 2; attempt++) {
          var record = Object.assign({}, deletionRecord); delete record.deletionStarted;
          persistDeletion(record);
          var response = await deletionRequest(cfg.deleteUrl, { method: 'DELETE', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + record.accessToken },
            body: JSON.stringify({ confirmation: 'DELETE', expectedUserId: record.userId, idempotencyKey: record.idempotencyKey }) });
          var data = await response.json().catch(function () { return null; });
          if (response.ok && data && data.deleted === true) {
            persistDeletion({ status: 'deleted' });
            return clearDeletedIdentity();
          }
          if (data && data.deletionStarted === false) {
            persistDeletion(Object.assign({}, record, { deletionStarted: false }));
            if (attempt === 0 && data.code === 'authentication_required' && sess && sess.refresh_token) {
              var refreshed = await deletionRequest(cfg.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST',
                headers: { 'apikey': cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: sess.refresh_token }) });
              var next = refreshed.ok && await refreshed.json();
              if (next && next.access_token && next.user && next.user.id === record.userId) {
                acceptSession(next, true);
                persistDeletion({ status: 'pending', userId: record.userId, accessToken: next.access_token, idempotencyKey: crypto.randomUUID() });
                continue;
              }
            }
          }
          throw new Error('Deletion has not been confirmed. Reconnect and retry. Your campaign progress stays safe.');
        }
      })().catch(function (error) {
        deletionError = deletionRecord && deletionRecord.status === 'deleted'
          ? 'Your online account was deleted. Retry to finish clearing this device.'
          : 'Deletion has not been confirmed. Reconnect and retry. Your campaign progress stays safe.';
        throw error;
      }).finally(function () { deletionLock = false; deletionWait = null; });
      return deletionWait;
    }
    function tagFor(id) {
      var h = 0;
      for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
      return 'WICK-' + ('0000' + ((h >>> 0) % 65536).toString(16).toUpperCase()).slice(-4);
    }
    if (sess && sess.refresh_token && !/^WICK-[0-9A-F]{4}$/.test(sess.display_tag || '')) {
      sess.display_tag = tagFor(sess.user_id || sess.refresh_token);
      saveSess();
    }
    function acceptSession(d, refresh) {
      try {
        var savedDeletion = JSON.parse(localStorage.getItem(DELETION_KEY) || 'null');
        if (savedDeletion && savedDeletion.status === 'deleted') deletionRecord = savedDeletion;
      } catch (e) {}
      if (deletionRecord && deletionRecord.status === 'deleted') return;
      var previous = refresh ? sess : null;
      var uid = d.user && d.user.id || previous && previous.user_id || null;
      sess = { access_token: d.access_token, refresh_token: d.refresh_token,
        expires_at: Date.now() / 1000 + (d.expires_in || 3600), user_id: uid,
        display_tag: previous && previous.display_tag || tagFor(uid || d.refresh_token || 'wick') };
      saveSess();
    }
    function hdrs() {
      return { 'apikey': cfg.key, 'Authorization': 'Bearer ' + (sess && sess.access_token || cfg.key), 'Content-Type': 'application/json' };
    }
    var sessionWaiters = null;
    function ensureSession(cb) {
      if (!on()) { cb(false); return; }
      var epoch = consentEpoch;
      var now = Date.now() / 1000;
      if (sess && sess.access_token && sess.expires_at - 60 > now) { cb(true); return; }
      if (sessionWaiters) { sessionWaiters.push({ epoch: epoch, cb: cb }); return; }
      sessionWaiters = [{ epoch: epoch, cb: cb }];
      function finishSession(ok) {
        var waiting = sessionWaiters; sessionWaiters = null;
        for (var wi = 0; wi < waiting.length; wi++) waiting[wi].cb(ok && current(waiting[wi].epoch));
      }
      var doSignup = function () {
        if (!current(epoch)) { finishSession(false); return; }
        fetch(cfg.url + '/auth/v1/signup', { method: 'POST', headers: { 'apikey': cfg.key, 'Content-Type': 'application/json' }, body: '{}' })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.access_token) {
              acceptSession(d, false);
              finishSession(true);
            } else finishSession(false);
          })
          .catch(function () { finishSession(false); });
      };
      if (sess && sess.refresh_token) {
        fetch(cfg.url + '/auth/v1/token?grant_type=refresh_token', {
          method: 'POST', headers: { 'apikey': cfg.key, 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: sess.refresh_token }),
        }).then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.access_token) {
              acceptSession(d, true);
              finishSession(true);
            } else doSignup();
          })
          .catch(function () { finishSession(false); });
      } else doSignup();
    }
    function hasId() { return !!(sess && sess.refresh_token); }
    function tag() { return sess && sess.display_tag || 'WICK-????'; }
    function safeName(s) { return /^WICK-[0-9A-F]{4}$/.test(s) ? s : 'WICK-????'; }
    var token = null, runEpoch = 0, receipt = null;
    function beginRun() {
      token = null; receipt = null;
      var run = ++runEpoch, epoch = consentEpoch;
      if (!on()) return;
      ensureSession(function (ok) {
        if (!ok || !current(epoch) || run !== runEpoch) return;
        fetch(cfg.url + '/rest/v1/rpc/waddleton_start_run', {
          method: 'POST', headers: hdrs(), body: JSON.stringify({ p_board: cfg.board }),
        }).then(function (r) { return r.json(); })
          .then(function (t) {
            if (current(epoch) && run === runEpoch && typeof t === 'string' && t) token = t;
          })
          .catch(function () {});
      });
    }
    var VERDICTS = { 'bad-body': 1, 'bad-token': 1, 'too-fast': 1, 'over-rate': 1 };
    function validQ(value) {
      if (!Array.isArray(value)) return [];
      var seen = Object.create(null), out = [];
      for (var i = value.length - 1; i >= 0 && out.length < 10; i--) {
        var e = value[i];
        if (!e || typeof e !== 'object' || typeof e.token !== 'string' ||
            !/^[A-Za-z0-9_-]{1,128}$/.test(e.token) || seen[e.token] ||
            typeof e.wave !== 'number' || !isFinite(e.wave) || e.wave < 1 || e.wave > 80 || Math.floor(e.wave) !== e.wave) continue;
        seen[e.token] = true;
        out.unshift({ token: e.token, wave: e.wave, kills: e.kills | 0, seed: e.seed >>> 0,
          ts: typeof e.ts === 'number' && isFinite(e.ts) ? e.ts : 0,
          tries: Math.max(0, Math.min(7, e.tries | 0)) });
      }
      return out;
    }
    function readQ() { try { return validQ(JSON.parse(localStorage.getItem('hoardling.lbq') || '[]')); } catch (e) { return []; } }
    function writeQ(v) { try { localStorage.setItem('hoardling.lbq', JSON.stringify(validQ(v))); } catch (e) {} }
    function settle(e, drop) {
      var live = readQ();
      for (var i = live.length - 1; i >= 0; i--) if (live[i].token === e.token) {
        if (drop) live.splice(i, 1); else live[i] = e;
      }
      writeQ(live);
    }
    var flushing = false, flushWaiters = [];
    function status() { return { pending: readQ().length, sending: flushing, outcome: receipt && receipt.state || 'none' }; }
    function flush(done) {
      if (!on()) { if (done) done(); return; }
      if (flushing) { if (done) flushWaiters.push(done); return; }
      if (!readQ().length) { if (done) done(); return; }
      var epoch = consentEpoch, attempted = Object.create(null);
      flushing = true; flushWaiters = done ? [done] : [];
      function finishFlush() {
        flushing = false;
        var waiting = flushWaiters; flushWaiters = [];
        for (var wi = 0; wi < waiting.length; wi++) waiting[wi]();
      }
      function failed(e) {
        if (!current(epoch)) { finishFlush(); return; }
        e.tries = (e.tries || 0) + 1;
        var drop = e.tries > 6 || Date.now() - (e.ts || 0) > 36e5;
        settle(e, drop);
        if (receipt && receipt.token === e.token) receipt.state = drop ? 'not-recorded' : 'queued';
        finishFlush();
      }
      ensureSession(function (ok) {
        if (!ok || !current(epoch)) { finishFlush(); return; }
        (function step() {
          if (!current(epoch)) { finishFlush(); return; }
          var live = readQ(), e = null;
          for (var i = 0; i < live.length; i++) if (!attempted[live[i].token]) { e = live[i]; break; }
          if (!e) { finishFlush(); return; }
          attempted[e.token] = true;
          fetch(cfg.url + '/rest/v1/rpc/waddleton_submit_run', {
            method: 'POST', headers: hdrs(),
            body: JSON.stringify({ p_token: e.token, p_board: cfg.board, p_name: tag(), p_value: e.wave }),
          }).then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
            .then(function (v) {
              if (!current(epoch)) { finishFlush(); return; }
              if (v && (v.ok || VERDICTS[v.error])) {
                settle(e, true);
                if (receipt && receipt.token === e.token) receipt.state = v.ok ? 'posted' : 'not-recorded';
                step();
              } else failed(e);
            }).catch(function () { failed(e); });
        })();
      });
    }
    function finishRun(wave, kills, seed, done) {
      runEpoch++;
      if (!on() || !token || wave < 1) {
        if (!receipt) receipt = { state: 'not-recorded' };
        if (done) done(); return false;
      }
      var list = readQ(), dup = false;
      for (var i = 0; i < list.length; i++) if (list[i].token === token) dup = true;
      if (!dup) { list.push({ token: token, wave: wave, kills: kills, seed: seed, ts: Date.now() }); writeQ(list); }
      receipt = { token: token, state: 'queued' }; token = null;
      var recorded = readQ().some(function (e) { return e.token === receipt.token; });
      if (!recorded) receipt.state = 'not-recorded';
      flush(done);
      return recorded;
    }
    function top(n, cb) {
      if (!on()) { cb(null); return; }
      var epoch = consentEpoch;
      ensureSession(function (ok) {
        if (!ok || !current(epoch)) { cb(null); return; }
        fetch(cfg.url + '/rest/v1/waddleton_scores?board=eq.' + cfg.board +
              '&select=display_name,value,updated_at&order=value.desc,updated_at.asc&limit=' + n,
              { headers: hdrs() })
          .then(function (r) { return r.json(); })
          .then(function (rows) { cb(current(epoch) && Array.isArray(rows) ? rows : null); })
          .catch(function () { cb(null); });
      });
    }
    if (deletionRecord && deletionRecord.status === 'deleted') {
      try { clearDeletedIdentity(); }
      catch (e) { deletionError = 'Your online account was deleted. Retry to finish clearing this device.'; }
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('online', function () { flush(); });
      window.addEventListener('storage', function (event) {
        if (event.key !== DELETION_KEY) return;
        try { deletionRecord = JSON.parse(localStorage.getItem(DELETION_KEY) || 'null'); } catch (e) { return; }
        consentEpoch++; runEpoch++; token = null; receipt = null;
        if (deletionRecord && deletionRecord.status === 'deleted') sess = null;
      });
    }
    return { on: on, configured: configured, consent: consent, setConsent: setConsent,
             beginRun: beginRun, finishRun: finishRun, top: top, tag: tag, hasId: hasId,
             safeName: safeName, flush: flush, status: status,
             deletionState: deletionState, deleteAccount: deleteAccount, cancelDeletion: cancelDeletion };
  })();

  var ENEMY_CARDS = {
    looter:  ['SCRAPLING', 'Steals one coin and runs.', 'Catch him to get it back.'],
    scout:   ['FILCHER', 'Dashes off with three coins.', 'Slow him with a Gemsinger.'],
    brute:   ['BULWARK', 'Armor blocks 5 damage per hit.', 'Gemsinger magic gets through.'],
    shield:  ['SHELLBACK', 'His shield halves bolt damage.', 'Use magic or splash damage.'],
    bat:     ['GLOOMWING', 'Flies over ground defenses.', 'Crossbows and Roosts hit flyers.'],
    warlock: ['GREED HEXER', 'Heals nearby raiders.', 'Set a machine’s aim to Hexer.'],
    blinker: ['BLINKER', 'Teleports up the road.', 'Chill him to stop his jumps.'],
    boss:    ['THE HOARD KING', 'Speeds up nearby raiders.', 'Calls for help at half health.'],
    sapper:  ['PRY-HAND', 'Jams nearby machines.', 'Wick speeds up repairs nearby.'],
    splitter:['HOGSHEAD', 'Splits into two Scraplings.', 'Splash damage catches both.'],
  };

  var ENEMY_FACING = {
    looter: -1, scout: -1, brute: -1, shield: -1,
    bat: -1, warlock: -1, blinker: -1, boss: -1, sapper: -1, splitter: -1,
  };

  var ENEMY_COLORS = {
    looter: '#6fae52', scout: '#4fc978', brute: '#4a8a3a', shield: '#9aa2ad',
    bat: '#8a6ad6', warlock: '#7b3fa0', blinker: '#d6a64f', boss: '#c9b8a8',
    sapper: '#8a7a4a', splitter: '#5f8f96',
  };

  var RM = false;
  try {
    var _mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    RM = _mq.matches;
    if (_mq.addEventListener) _mq.addEventListener('change', function (e) { RM = e.matches; });
    else if (_mq.addListener) _mq.addListener(function (e) { RM = e.matches; });
  } catch (e) {}
  var KeepLedger = (function () {
    function say(word) {
      var inbox = null;
      try { inbox = window.webkit.messageHandlers.keepLedger || null; } catch (e) {}
      if (inbox) { try { inbox.postMessage(word); } catch (e) {} }
    }
    return {
      held: function () { say('held'); },
      settled: function () { say('settled'); }
    };
  })();
  var BUILD = (typeof window !== 'undefined' && window.__BUILD__) || '';
  var ART_EXT = (typeof window !== 'undefined' && window.__ART_EXT__) || '';
  function assetURL(p) {
    if (ART_EXT) p = p.replace(/\.png$/, '.' + ART_EXT);
    return BUILD ? p + '?v=' + BUILD : p;
  }
  var ART = {
    manifest: {
      keep:      'art/keep.png',
      mound:     'art/gold_mound.png',
      hero:      'art/hero_whelp.png',
      wick_focus: 'art/wick_focus.png',
      wick_cast: 'art/wick_cast.png',
      hero_back: 'art/hero_back.png',
      hero_man:  'art/hero_man.png',
      hero_title: 'art/hero_title.png',
      workshop_icons: 'art/workshop_icons.png',
      chapter_art: 'art/chapter_art.png',
      t_mimic:   'art/tower_mimic.png',
      t_ballista:'art/tower_ballista.png',
      t_ballista_base_v2:'art/tower_ballista_base_v2.png',
      t_ballista_turntable_v2:'art/tower_ballista_turntable_v2.png',
      t_brazier: 'art/tower_brazier.png',
      t_crystal: 'art/tower_crystal.png',
      t_perch:   'art/tower_perch.png',
      t_bellows: 'art/tower_bellows.png',
      t_bellows_base_v2: 'art/tower_bellows_base_v2.png',
      t_bellows_fan_v2: 'art/tower_bellows_fan_v2.png',
      t_press:   'art/tower_press.png',
      t_rotor:   'art/tower_rotor.png',
      e_looter:  'art/enemy_looter.png',
      e_looter_body_v2: 'art/enemy_looter_body_v2.png',
      e_looter_leg_v2: 'art/enemy_looter_leg_v2.png',
      e_scout:   'art/enemy_scout.png',
      e_brute:   'art/enemy_brute.png',
      e_shield:  'art/enemy_shield.png',
      e_bat:     'art/enemy_bat.png',
      e_warlock: 'art/enemy_warlock.png',
      e_blinker: 'art/enemy_blinker.png',
      e_boss:    'art/enemy_boss.png',
      e_sapper:  'art/enemy_sapper.png',
      e_splitter:'art/enemy_splitter.png',
      keep_slate:   'art/keep_slate.png',
      keep_sand:    'art/keep_sand.png',
      keep_basalt:  'art/keep_basalt.png',
      road_flag:    'art/road_flag.png',
      road_bone:    'art/road_bone.png',
      road_ash:     'art/road_ash.png',
      hoard_silver: 'art/hoard_silver.png',
      hoard_gem:    'art/hoard_gem.png',
      hoard_copper: 'art/hoard_copper.png',
      hoard_plate:  'art/hoard_plate.png',
      hoard_moon:   'art/hoard_moon.png',
      coin_gate:    'art/coin_gate.png',
      coin_keep:    'art/coin_keep.png',
      coin_citadel: 'art/coin_citadel.png',
      coin_bastion: 'art/coin_bastion.png',
      coin_spire:   'art/coin_spire.png',
      coin_moon:    'art/coin_moon.png',
      pad:       'art/build_pad.png',
      torch:     'art/torch.png',
      bg:        'art/cavern_bg.png',
      road:      'art/road.png',
    },
    images: {}, missing: {}, ready: false,
    load: function (onProgress, onReady) {
      var self = this;
      var ids = Object.keys(this.manifest);
      var total = ids.length, done = 0, fired = false;
      function finish() {
        if (fired) return;
        fired = true;
        self.ready = true;
        var loaded = 0;
        for (var i = 0; i < ids.length; i++) if (self.images[ids[i]]) loaded++;
        if (onReady) onReady(loaded, total);
      }
      function tick() {
        done++;
        if (onProgress) onProgress(done / total);
        if (done >= total) finish();
      }
      var bail = setTimeout(finish, 12000);
      ids.forEach(function (id) {
        var img = new Image();
        img.onload = function () {
          self.images[id] = img;
          delete self.missing[id];
          tick();
        };
        img.onerror = function () { self.missing[id] = 1; tick(); };
        img.src = assetURL(self.manifest[id]);
      });
      if (!total) { clearTimeout(bail); finish(); }
    },
  };

  var EMPTY_TAPS = [];
  var Input = (function () {
    var taps = [];
    var convert = null;
    window.addEventListener('pointerdown', function (e) {
      Sfx.unlock();
      if (e.target && e.target.closest && e.target.closest('[data-game-ui]')) return;
      if (convert) taps.push(convert(e.clientX, e.clientY));
    });
    return {
      setConverter: function (fn) { convert = fn; },
      inject: function (wx, wy, vx, vy) { taps.push({ x: wx, y: wy, vx: vx, vy: vy }); },
      intent: function (name, x, y, machine) { taps.push({ intent: name, x: x, y: y, machine: machine }); },
      drain: function () { var t = taps; taps = []; return t; },
    };
  })();

  var R3D = {
    on: /[?&]r3d=1/.test(location.search),
    ready: false, T: null, scene: null, cam: null, gl: null,
    pools: { tower: {}, enemy: {}, proj: {}, tar: {} },
    hero: null, sceneLevel: -1,
    _v: null, _mats: null,
    boot: function (game) {
      if (!this.on || this.ready || this._loading) return;
      this._loading = true;
      var self = this;
      import('./proto3d/three.module.js').then(function (T) {
        self.T = T;
        var gl = new T.WebGLRenderer({ antialias: true });
        gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = T.PCFSoftShadowMap;
        gl.domElement.style.cssText = 'position:absolute;inset:0;z-index:0;';
        var wrap = document.getElementById('game-wrap');
        wrap.insertBefore(gl.domElement, wrap.firstChild);
        game.canvas.style.position = 'relative';
        game.canvas.style.zIndex = '1';
        self.gl = gl;
        var scene = new T.Scene();
        scene.background = new T.Color(0x2c1e14);
        scene.fog = new T.Fog(0x2c1e14, 1150, 2400);
        self.scene = scene;
        self.cam = new T.PerspectiveCamera(44, 1, 1, 2600);
        var key = new T.DirectionalLight(0xffdfb0, 3.0);
        key.position.set(-260, 420, 120);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.camera.left = -420; key.shadow.camera.right = 420;
        key.shadow.camera.top = 520; key.shadow.camera.bottom = -520;
        key.shadow.camera.near = 10; key.shadow.camera.far = 1400;
        scene.add(key);
        scene.add(new T.HemisphereLight(0x8a9cc8, 0x5a4530, 1.6));
        var M = function (c, r) { return new T.MeshStandardMaterial({ color: c, roughness: r === undefined ? 0.95 : r, flatShading: true }); };
        self._mats = {
          floor: M(0x6a5344), road: M(0x93826e), roadEdge: M(0x3a2d24),
          rock: M(0x54402f), wood: M(0x9c6532), wood2: M(0xc08448),
          stone: M(0x9a8f80), stoneD: M(0x6e6458), iron: M(0x8d94a0, 0.5),
          brass: M(0xe0aa3e, 0.3), gold: M(0xf0b429, 0.4), red: M(0xc0392b),
          dragon: M(0xe85535), belly: M(0xf0cc84), teal: M(0x4fc3d0, 0.5),
          roofBlue: M(0x3f6fc0), flame: new T.MeshBasicMaterial({ color: 0xff9a3c }),
          tar: M(0x1a120c, 0.99), purple: M(0x7b3fa0), pale: M(0xd8cdb8),
          green: M(0x6a8a4a), skin: M(0xe8c8a0),
        };
        self.ready = true; self._loading = false;
        self.resize(game);
      }).catch(function (e) { console.error('r3d boot failed', e); self.on = false; });
    },
    W: function (wx, wy, h) { return new this.T.Vector3(wx - 210, h || 0, wy - 390); },
    resize: function (game) {
      if (!this.ready) return;
      var v = game.view;
      this.gl.setSize(v.cw, v.ch, false);
      this.gl.domElement.style.width = v.cw + 'px';
      this.gl.domElement.style.height = v.ch + 'px';
      this.cam.aspect = v.cw / v.ch;
      this._camBase = { x: 0, y: 780, z: 930 };
      this.cam.position.set(this._camBase.x, this._camBase.y, this._camBase.z);
      this.cam.lookAt(0, -10, -60);
      this.cam.updateProjectionMatrix();
      this._v = v;
    },
    remap: function (wx, wy, h) {
      if (!this.ready) return { x: wx, y: wy };
      var v = this._v;
      var p = this.W(wx, wy, h || 0).project(this.cam);
      var cssX = (p.x * 0.5 + 0.5) * v.cw, cssY = (-p.y * 0.5 + 0.5) * v.ch;
      return { x: cssX / v.scale - v.ox, y: cssY / v.scale - v.oy };
    },
    pick: function (vx, vy, game) {
      if (!this.ready) return null;
      var v = this._v;
      var ndc = new this.T.Vector2((vx * v.scale) / v.cw * 2 - 1, -((vy * v.scale) / v.ch * 2 - 1));
      var ray = new this.T.Raycaster();
      ray.setFromCamera(ndc, this.cam);
      if (game && game.towers) {
        var objs = [];
        for (var pid in this.pools.tower) objs.push(this.pools.tower[pid]);
        if (objs.length) {
          var hits = ray.intersectObjects(objs, true);
          if (hits.length) {
            var node = hits[0].object;
            while (node && objs.indexOf(node) === -1) node = node.parent;
            if (node) {
              for (var ti2 = 0; ti2 < game.towers.length; ti2++) {
                if (this.pools.tower['w' + game.towers[ti2].tid] === node) {
                  return { x: game.towers[ti2].x, y: game.towers[ti2].y };
                }
              }
            }
          }
        }
      }
      var t = -ray.ray.origin.y / ray.ray.direction.y;
      if (!(t > 0)) return null;
      var hit = ray.ray.origin.clone().addScaledVector(ray.ray.direction, t);
      return { x: hit.x + 210, y: hit.z + 390 };
    },
    buildWorld: function (game) {
      if (!this.ready || this.sceneLevel === game.levelIdx) return;
      var T = this.T, m = this._mats, scene = this.scene, self = this;
      if (this._worldGroup) scene.remove(this._worldGroup);
      for (var k in this.pools) {
        for (var id in this.pools[k]) scene.remove(this.pools[k][id]);
        this.pools[k] = {};
      }
      if (this.hero) { scene.remove(this.hero); this.hero = null; }
      var g = new T.Group(); this._worldGroup = g;
      var floor = new T.Mesh(new T.PlaneGeometry(1500, 1500), m.floor);
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      var half = MAP.pathW * 0.62, pts = [], up = [], dn = [];
      for (var rl2 = 0; rl2 < LANES.length; rl2++) {
        for (var d = 0; d <= LANES[rl2].len; d += 10) {
          var a = pathPointAt(d, rl2), b = pathPointAt(Math.min(LANES[rl2].len, d + 10), rl2);
          var dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
          var nx = -dy / L * half, ny = dx / L * half;
          up.push([a.x + nx, a.y + ny]); dn.push([a.x - nx, a.y - ny]);
        }
      }
      var verts = [], road = new T.BufferGeometry();
      for (var i = 0; i < up.length - 1; i++) {
        var A = this.W(up[i][0], up[i][1], 0.6), B = this.W(dn[i][0], dn[i][1], 0.6),
            C = this.W(up[i + 1][0], up[i + 1][1], 0.6), D = this.W(dn[i + 1][0], dn[i + 1][1], 0.6);
        verts.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z,
                   B.x, B.y, B.z, D.x, D.y, D.z, C.x, C.y, C.z);
      }
      road.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
      road.computeVertexNormals();
      m.road.side = T.DoubleSide;
      var roadMesh = new T.Mesh(road, m.road);
      roadMesh.receiveShadow = true; g.add(roadMesh);
      var keep = new T.Group();
      var body = new T.Mesh(new T.BoxGeometry(120, 84, 92), m.stone);
      body.position.y = 42; body.castShadow = body.receiveShadow = true; keep.add(body);
      for (var mr = 0; mr < 7; mr++) {
        var me = new T.Mesh(new T.BoxGeometry(11, 12, 11), m.stoneD);
        me.position.set(-54 + mr * 18, 90, 40); me.castShadow = true; keep.add(me);
        var me2 = new T.Mesh(new T.BoxGeometry(11, 12, 11), m.stoneD);
        me2.position.set(-54 + mr * 18, 90, -40); keep.add(me2);
      }
      var course = new T.Mesh(new T.BoxGeometry(122, 5, 94), m.stoneD);
      course.position.y = 56; keep.add(course);
      for (var wn = -1; wn <= 1; wn += 2) {
        var win = new T.Mesh(new T.BoxGeometry(11, 17, 3), m.flame);
        win.position.set(wn * 30, 64, 47); keep.add(win);
      }
      for (var t2 = 0; t2 < 2; t2++) {
        var sx2 = t2 ? 62 : -62;
        var tw2 = new T.Mesh(new T.CylinderGeometry(21, 25, 118, 9), m.stone);
        tw2.position.set(sx2, 59, 8); tw2.castShadow = true; keep.add(tw2);
        var ring2 = new T.Mesh(new T.CylinderGeometry(27, 27, 7, 9), m.stoneD);
        ring2.position.set(sx2, 116, 8); ring2.castShadow = true; keep.add(ring2);
        var cap = new T.Mesh(new T.ConeGeometry(29, 44, 9), m.roofBlue);
        cap.position.set(sx2, 142, 8); cap.castShadow = true; keep.add(cap);
        var fin = new T.Mesh(new T.SphereGeometry(4, 6, 5), m.gold);
        fin.position.set(sx2, 166, 8); keep.add(fin);
        var twin = new T.Mesh(new T.BoxGeometry(7, 12, 3), m.flame);
        twin.position.set(sx2, 78, 33); keep.add(twin);
      }
      var mainRing = new T.Mesh(new T.CylinderGeometry(50, 50, 8, 10), m.stoneD);
      mainRing.position.y = 96; mainRing.castShadow = true; keep.add(mainRing);
      var mainCap = new T.Mesh(new T.ConeGeometry(48, 62, 10), m.roofBlue);
      mainCap.position.y = 130; mainCap.castShadow = true; keep.add(mainCap);
      var spire = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 26, 5), m.brass);
      spire.position.y = 172; keep.add(spire);
      var flag = new T.Mesh(new T.BoxGeometry(26, 12, 1), m.red);
      flag.position.set(13, 180, 0); keep.add(flag);
      this._flag = flag;
      var arch = new T.Mesh(new T.CylinderGeometry(19, 19, 7, 10, 1, false, 0, Math.PI), m.stoneD);
      arch.position.set(0, 44, 47); arch.rotation.x = Math.PI / 2; keep.add(arch);
      var door = new T.Mesh(new T.BoxGeometry(34, 44, 6), m.wood);
      door.position.set(0, 22, 47); keep.add(door);
      for (var bb = -1; bb <= 1; bb += 2) {
        var bandD = new T.Mesh(new T.BoxGeometry(36, 4, 7), m.brass);
        bandD.position.set(0, 22 + bb * 13, 47.4); keep.add(bandD);
        var kt = new T.Mesh(new T.SphereGeometry(4.4, 6, 5), m.flame);
        kt.position.set(bb * 30, 40, 50); keep.add(kt);
        var ktp = new T.PointLight(0xff9a3c, 2.2, 130, 1.8);
        ktp.position.set(bb * 30, 40, 56); keep.add(ktp);
      }
      var crest = new T.Mesh(new T.OctahedronGeometry(9, 0), m.gold);
      crest.position.set(0, 52, 49); keep.add(crest);
      var kp = this.W(MAP.keep.x, MAP.keep.y); keep.position.set(kp.x, 0, kp.z - 26);
      g.add(keep); this._keep = keep;
      var mound = new T.Group();
      for (var c2 = 0; c2 < 130; c2++) {
        var coin = new T.Mesh(new T.CylinderGeometry(6.5, 6.5, 2, 7), m.gold);
        var ang = Math.random() * 6.283, rr2 = Math.random();
        var rad = rr2 * rr2 * 95;
        coin.position.set(Math.cos(ang) * rad * 1.15, 1 + (1 - rr2) * 26 + Math.random() * 6, Math.sin(ang) * rad * 0.8);
        coin.rotation.set(Math.random() * 0.5, Math.random() * 3, Math.random() * 0.5);
        coin.castShadow = coin.receiveShadow = true;
        mound.add(coin);
      }
      mound.position.set(kp.x, 0, kp.z + 30); g.add(mound); this._mound = mound;
      this._flames = [];
      for (var ti = 0; ti < MAP.torches.length; ti++) {
        var tp = this.W(MAP.torches[ti][0], MAP.torches[ti][1]);
        var post = new T.Mesh(new T.CylinderGeometry(3, 4, 42, 6), m.wood);
        post.position.set(tp.x, 21, tp.z); post.castShadow = true; g.add(post);
        var fl = new T.Mesh(new T.ConeGeometry(7, 16, 6), m.flame);
        fl.position.set(tp.x, 50, tp.z); g.add(fl); this._flames.push(fl);
        var pl = new T.PointLight(0xff9a3c, 3.2, 190, 1.6);
        pl.position.set(tp.x, 46, tp.z); g.add(pl);
      }
      for (var pi = 0; pi < MAP.pads.length; pi++) {
        var pp = this.W(MAP.pads[pi].x, MAP.pads[pi].y);
        var disc = new T.Mesh(new T.CylinderGeometry(30, 33, 5, 9), m.stoneD);
        disc.position.set(pp.x, 2.5, pp.z); disc.receiveShadow = true; g.add(disc);
      }
      for (var ri = 0; ri < 34; ri++) {
        var ra = ri / 34 * 6.283, rr3 = 395 + Math.sin(ri * 2.7) * 55;
        var rx = Math.cos(ra) * rr3, rz = Math.sin(ra) * rr3 * 1.15 - 40;
        if (Math.abs(rx) < 250 && rz > -420 && rz < 430) rx = (rx < 0 ? -1 : 1) * (250 + Math.random() * 60);
        var rk = new T.Mesh(new T.DodecahedronGeometry(38 + Math.sin(ri * 1.3) * 16, 0), m.rock);
        rk.position.set(rx, 20, rz);
        rk.rotation.set(Math.sin(ri), ri, 0.3);
        rk.castShadow = true; g.add(rk);
      }
      for (var bw = 0; bw < 14; bw++) {
        var bx = -420 + bw * 65 + Math.sin(bw * 3.1) * 22;
        var col = new T.Mesh(new T.CylinderGeometry(34 + Math.sin(bw * 1.7) * 12, 46, 320 + Math.sin(bw * 2.3) * 70, 6), m.rock);
        col.position.set(bx, 130, -520 - Math.abs(Math.sin(bw * 1.3)) * 90);
        col.rotation.y = bw;
        g.add(col);
      }
      scene.add(g);
      this.sceneLevel = game.levelIdx;
    },
    machine: function (type) {
      var T = this.T, m = this._mats, g = new T.Group();
      var deck = new T.Mesh(new T.CylinderGeometry(25, 29, 7, 9), m.wood);
      deck.position.y = 3.5; deck.castShadow = deck.receiveShadow = true; g.add(deck);
      var band = new T.Mesh(new T.TorusGeometry(26, 1.8, 5, 12), m.brass);
      band.position.y = 6.4; band.rotation.x = Math.PI / 2; g.add(band);
      for (var rv = 0; rv < 6; rv++) {
        var a4 = rv / 6 * 6.283;
        var riv = new T.Mesh(new T.SphereGeometry(1.5, 5, 4), m.brass);
        riv.position.set(Math.cos(a4) * 24, 6.5, Math.sin(a4) * 24); g.add(riv);
      }
      var lamp = new T.Mesh(new T.SphereGeometry(3.4, 6, 5), m.flame);
      lamp.position.set(20, 13, 14); g.add(lamp);
      g.scale.set(1.15, 1.15, 1.15);
      var add = function (mesh, x, y, z) { mesh.position.set(x || 0, y || 0, z || 0); mesh.castShadow = true; g.add(mesh); return mesh; };
      if (type === 'ballista') {
        add(new T.Mesh(new T.CylinderGeometry(11, 13, 15, 8), m.wood2), 0, 14);
        var head = new T.Group(); head.position.y = 27; g.add(head);
        var bow = new T.Mesh(new T.BoxGeometry(48, 3.4, 3.4), m.wood2); bow.castShadow = true; head.add(bow);
        var arms = new T.Mesh(new T.BoxGeometry(44, 1.2, 1.2), m.iron); arms.position.z = -3; head.add(arms);
        var stock = new T.Mesh(new T.BoxGeometry(5, 4, 30), m.wood); stock.position.z = 5; stock.castShadow = true; head.add(stock);
        var wheel = new T.Mesh(new T.TorusGeometry(6, 1.4, 5, 10), m.brass);
        wheel.position.set(9, -3, -6); head.add(wheel);
        var kob = new T.Mesh(new T.CapsuleGeometry(3.4, 5, 3, 6), m.green);
        kob.position.set(-9, -2, -8); kob.castShadow = true; head.add(kob);
        g.userData.head = head; g.userData.wheel = wheel;
      } else if (type === 'mimic') {
        var chest = add(new T.Mesh(new T.BoxGeometry(34, 20, 26), m.wood2), 0, 17);
        for (var bnd = -1; bnd <= 1; bnd += 2) {
          add(new T.Mesh(new T.BoxGeometry(3, 22, 27), m.brass), bnd * 12, 17, 0);
        }
        var lid = new T.Mesh(new T.BoxGeometry(34, 7, 26), m.wood);
        lid.position.set(0, 31, -8); lid.rotation.x = -0.75; lid.castShadow = true; g.add(lid);
        for (var th = 0; th < 5; th++) add(new T.Mesh(new T.ConeGeometry(2.4, 6, 4), m.pale), -12 + th * 6, 28, 11);
        add(new T.Mesh(new T.SphereGeometry(6, 8, 6), m.gold), 0, 23, 3);
        g.userData.lid = lid;
      } else if (type === 'brazier') {
        add(new T.Mesh(new T.SphereGeometry(17, 10, 8), m.iron), 0, 22);
        add(new T.Mesh(new T.TorusGeometry(13, 1.6, 5, 10), m.brass), 0, 22).rotation.x = Math.PI / 2;
        var flue = add(new T.Mesh(new T.CylinderGeometry(4, 5, 18, 6), m.brass), 11, 40);
        flue.rotation.z = -0.22;
        var glow = add(new T.Mesh(new T.SphereGeometry(8, 8, 6), m.flame), 0, 22, 13);
        glow.scale.z = 0.45;
        g.userData.glow = glow;
      } else if (type === 'crystal') {
        for (var cr = 0; cr < 5; cr++) {
          var ring = add(new T.Mesh(new T.TorusGeometry(9 - cr * 1.2, 1.6, 5, 10), m.brass), 0, 14 + cr * 8);
          ring.rotation.x = Math.PI / 2;
        }
        add(new T.Mesh(new T.CylinderGeometry(2, 2, 44, 6), m.iron), 0, 32);
        var gem = add(new T.Mesh(new T.OctahedronGeometry(11, 0), m.teal), 0, 60);
        g.userData.gem = gem;
      } else if (type === 'perch') {
        add(new T.Mesh(new T.CylinderGeometry(8, 12, 42, 7), m.stone), 0, 28);
        add(new T.Mesh(new T.TorusGeometry(9, 1.5, 5, 10), m.brass), 0, 46).rotation.x = Math.PI / 2;
        var gar = new T.Group(); gar.position.y = 56; g.add(gar);
        var bod = new T.Mesh(new T.SphereGeometry(10, 9, 7), m.stoneD); bod.castShadow = true; gar.add(bod);
        var gh = new T.Mesh(new T.SphereGeometry(5.5, 8, 6), m.stoneD); gh.position.set(0, 8, 4); gar.add(gh);
        for (var s2 = -1; s2 <= 1; s2 += 2) {
          var wing = new T.Mesh(new T.BoxGeometry(2.6, 13, 17), m.brass);
          wing.position.set(s2 * 11, 5, -2); wing.rotation.z = s2 * 0.55; wing.castShadow = true; gar.add(wing);
        }
        g.userData.head = gar;
      } else if (type === 'bellows') {
        var frame = add(new T.Mesh(new T.BoxGeometry(6, 30, 6), m.wood2), -8, 20);
        var fan = add(new T.Mesh(new T.CylinderGeometry(17, 17, 7, 12, 1, false, 0, 3.14), m.wood2), 2, 30);
        fan.rotation.z = Math.PI / 2; fan.rotation.y = Math.PI / 2;
        var horn = add(new T.Mesh(new T.ConeGeometry(8, 16, 8), m.brass), 6, 48);
        horn.rotation.x = -0.55;
        add(new T.Mesh(new T.TorusGeometry(5, 1.3, 5, 9), m.brass), -8, 34).rotation.y = 0.4;
        g.userData.fan = fan;
      } else if (type === 'press') {
        add(new T.Mesh(new T.BoxGeometry(24, 9, 24), m.iron), 0, 12);
        for (var pl = -1; pl <= 1; pl += 2) add(new T.Mesh(new T.CylinderGeometry(2, 2, 34, 6), m.brass), pl * 9, 30);
        add(new T.Mesh(new T.CylinderGeometry(3.4, 3.4, 30, 8), m.brass), 0, 32);
        var star = add(new T.Mesh(new T.BoxGeometry(26, 3.4, 4.4), m.brass), 0, 48);
        add(new T.Mesh(new T.BoxGeometry(4.4, 3.4, 26), m.brass), 0, 48);
        add(new T.Mesh(new T.CylinderGeometry(8, 8, 2.4, 9), m.gold), 0, 18);
        add(new T.Mesh(new T.BoxGeometry(11, 7, 11), m.wood), -15, 16, 8);
        g.userData.screw = star;
      }
      return g;
    },
    rigGeo: function () {
      var T = this.T;
      return this._rg || (this._rg = {
        torso: new T.BoxGeometry(9.2, 10.5, 6.2), hips: new T.BoxGeometry(7.8, 3.4, 5.6),
        leg: new T.BoxGeometry(3.0, 8.6, 3.2), boot: new T.BoxGeometry(3.6, 2.2, 4.6),
        arm: new T.BoxGeometry(2.6, 7.8, 2.8), pauld: new T.BoxGeometry(3.4, 3.0, 5.0),
        head: new T.SphereGeometry(4.2, 9, 7), helm: new T.CylinderGeometry(4.4, 4.6, 3.0, 8),
        brim: new T.CylinderGeometry(6.0, 6.0, 0.7, 9), plume: new T.ConeGeometry(1.3, 5, 5),
        sack: new T.SphereGeometry(4.2, 7, 6), hilt: new T.BoxGeometry(0.9, 6.2, 0.9),
        blade: new T.BoxGeometry(1.5, 9.5, 0.5), pav: new T.BoxGeometry(1.6, 15, 11),
        staff: new T.CylinderGeometry(0.8, 0.8, 26, 5), orb: new T.SphereGeometry(3.2, 7, 6),
        club: new T.CylinderGeometry(2.2, 3.8, 18, 6), wing: new T.BoxGeometry(1.4, 9, 14),
        crown: new T.CylinderGeometry(5.2, 5.6, 3.2, 6),
      });
    },
    raiderRig: function (type) {
      var T = this.T, m = this._mats, G = this.rigGeo(), g = new T.Group();
      var big = type === 'boss' ? 1.55 : type === 'brute' ? 1.22 : 1;
      var cloth = type === 'warlock' ? m.purple : type === 'blinker' ? m.brass :
                  type === 'bat' ? m.purple : type === 'shield' ? m.iron : m.red;
      var leather = m.wood, steel = m.iron;
      var put = function (geo, mm, x, y, z) {
        var o = new T.Mesh(geo, mm); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o;
      };
      put(G.hips, leather, 0, 9.8, 0);
      var legL = put(G.leg, leather, -2.2, 5.5, 0), legR = put(G.leg, leather, 2.2, 5.5, 0);
      put(G.boot, m.stoneD, -2.2, 1.3, 0.6); put(G.boot, m.stoneD, 2.2, 1.3, 0.6);
      put(G.torso, cloth, 0, 19.2, 0);
      put(G.pauld, steel, -6.0, 22.4, 0); put(G.pauld, steel, 6.0, 22.4, 0);
      var armL = put(G.arm, cloth, -6.0, 18.2, 0.4), armR = put(G.arm, cloth, 6.0, 18.2, 0.4);
      put(G.head, m.skin, 0, 27.2, 0.2);
      if (type === 'boss') put(G.crown, m.gold, 0, 30.4, 0);
      else if (type === 'warlock') put(G.plume, m.purple, 0, 31, 0);
      else { put(G.helm, steel, 0, 29.2, 0); put(G.brim, steel, 0, 28.0, 0); }
      if (type === 'brute' || type === 'boss') {
        var club = put(G.club, m.wood, 8.5, 20, 1); club.rotation.z = 0.5;
      } else if (type === 'warlock') {
        put(G.staff, m.wood, 7.5, 17, 1); put(G.orb, m.teal, 7.5, 31, 1);
      } else if (type === 'shield') {
        put(G.pav, m.pale, -7.5, 17, 1);
        var sw2 = put(G.blade, steel, 7.4, 22, 1); sw2.rotation.z = -0.35;
      } else if (type === 'bat') {
        for (var w3 = -1; w3 <= 1; w3 += 2) {
          var wg = put(G.wing, m.purple, w3 * 8, 22, -1); wg.rotation.z = w3 * 0.4;
          g.userData['wing' + w3] = wg;
        }
      } else {
        put(G.hilt, m.wood, 7.2, 19, 1.2);
        var bl = put(G.blade, steel, 7.2, 26, 1.2); bl.rotation.z = -0.12;
      }
      var sack = put(G.sack, m.wood2, -1.2, 21.6, -4.6);
      sack.scale.set(1, 0.86, 0.9); sack.visible = false;
      g.userData.sack = sack;
      g.userData.legL = legL; g.userData.legR = legR;
      g.userData.armL = armL; g.userData.armR = armR;
      g.scale.set(big, big, big);
      return g;
    },
    heroRig: function () {
      var T = this.T, m = this._mats, g = new T.Group();
      g.scale.set(1.18, 1.18, 1.18);
      var body = new T.Mesh(new T.CapsuleGeometry(9, 12, 4, 8), m.dragon);
      body.position.y = 15; body.rotation.x = 0.2; body.castShadow = true; g.add(body);
      var bel = new T.Mesh(new T.CapsuleGeometry(6.4, 8, 3, 7), m.belly);
      bel.position.set(0, 13.5, 4); bel.rotation.x = 0.2; g.add(bel);
      var head = new T.Mesh(new T.SphereGeometry(7.6, 9, 7), m.dragon);
      head.position.set(0, 28, 4); head.castShadow = true; g.add(head);
      g.userData.head = head;
      var snout = new T.Mesh(new T.BoxGeometry(6.4, 5, 8), m.dragon);
      snout.position.set(0, 26.5, 11); g.add(snout);
      g.userData.snout = snout;
      var jaw = new T.Mesh(new T.BoxGeometry(5.6, 2.2, 6.4), m.belly);
      jaw.position.set(0, 24.2, 10.4); g.add(jaw);
      g.userData.jaw = jaw;
      for (var s = -1; s <= 1; s += 2) {
        var horn = new T.Mesh(new T.ConeGeometry(1.8, 6.6, 5), m.belly);
        horn.position.set(3.7 * s, 34, 1.6); horn.rotation.z = 0.3 * s; g.add(horn);
        var wing = new T.Mesh(new T.BoxGeometry(1.2, 13, 18), m.dragon);
        wing.position.set(9.4 * s, 19, -3); wing.rotation.z = 0.45 * s;
        wing.castShadow = true; g.add(wing);
        g.userData['wing' + s] = wing;
      }
      var tail = new T.Mesh(new T.ConeGeometry(4.8, 22, 6), m.dragon);
      tail.position.set(0, 11, -14.5); tail.rotation.x = 1.35; tail.castShadow = true; g.add(tail);
      return g;
    },
    fx: [],
    event: function (fx) {
      var T = this.T; if (!T) return;
      var mk = this._mkFx || (this._mkFx = { bursts: [], rings: [] });
      if (fx.k === 'boom' || fx.k === 'death' || fx.k === 'recover' || fx.k === 'blink' ||
          fx.k === 'steal' || fx.k === 'fireburst' || fx.k === 'grind') {
        var col = fx.k === 'recover' || fx.k === 'steal' || fx.k === 'death' ? 0xf0b429 :
                  fx.k === 'blink' ? 0xb39dff :
                  fx.k === 'grind' ? 0xe8eef5 :
                  0xff9a3c;
        this.fx.push({ kind: 'burst', x: fx.x, y: fx.y, t: 0, col: col,
                       n: fx.k === 'boom' ? 10 : fx.k === 'grind' ? 5 : 7, group: null });
      } else if (fx.k === 'breath') {
        this.fx.push({ kind: 'ring', x: fx.x, y: fx.y, t: 0, col: 0xff9a3c, R: 80, group: null });
      } else if (fx.k === 'pulse') {
        this.fx.push({ kind: 'ring', x: fx.x, y: fx.y, t: 0, col: 0x4fc3d0, R: fx.r || 90, group: null });
      }
      if (this.fx.length > 24) this.fx.splice(0, this.fx.length - 24);
    },
    _fxTick: function (dt) {
      var T = this.T, scene = this.scene;
      for (var i = this.fx.length - 1; i >= 0; i--) {
        var f = this.fx[i];
        f.t += dt;
        var life = f.kind === 'ring' ? 0.5 : 0.55;
        if (f.t >= life) {
          if (f.group) scene.remove(f.group);
          if (f.mat) f.mat.dispose();
          this.fx.splice(i, 1); continue;
        }
        if (!f.group) {
          var g = new T.Group();
          var P = this.W(f.x, f.y);
          g.position.set(P.x, 6, P.z);
          var FG = this._fxGeo || (this._fxGeo = {
            cube: new T.BoxGeometry(4, 4, 4),
            ring: new T.RingGeometry(6, 10, 24),
          });
          if (f.kind === 'burst') {
            var mat2 = new T.MeshBasicMaterial({ color: f.col, transparent: true });
            f.mat = mat2;
            for (var b2 = 0; b2 < f.n; b2++) {
              var cube = new T.Mesh(FG.cube, mat2);
              var a3 = Math.random() * 6.283, sp = 40 + Math.random() * 90;
              cube.userData.v = { x: Math.cos(a3) * sp, y: 60 + Math.random() * 70, z: Math.sin(a3) * sp };
              g.add(cube);
            }
          } else {
            var rmat = new T.MeshBasicMaterial({ color: f.col, transparent: true, side: T.DoubleSide });
            f.mat = rmat;
            var ring = new T.Mesh(FG.ring, rmat);
            ring.rotation.x = -Math.PI / 2; g.add(ring);
          }
          scene.add(g); f.group = g;
        }
        var k2 = f.t / life;
        if (f.kind === 'burst') {
          for (var c4 = 0; c4 < f.group.children.length; c4++) {
            var cu = f.group.children[c4], v2 = cu.userData.v;
            cu.position.set(v2.x * f.t, v2.y * f.t - 160 * f.t * f.t, v2.z * f.t);
            cu.rotation.x += dt * 9; cu.rotation.y += dt * 7;
            cu.material.opacity = 1 - k2;
          }
        } else {
          var sc = 1 + k2 * (f.R / 8);
          f.group.children[0].scale.set(sc, sc, 1);
          f.group.children[0].material.opacity = 0.9 * (1 - k2);
        }
      }
    },
    sync: function (game, alpha) {
      if (!this.ready) { this.boot(game); return; }
      var T = this.T, m = this._mats, scene = this.scene, self = this;
      this.buildWorld(game);
      var now = game.worldT;
      var seen = { tower: {}, enemy: {}, proj: {}, tar: {} };
      for (var i = 0; i < game.towers.length; i++) {
        var tw = game.towers[i], id = 'w' + tw.tid;
        var o = this.pools.tower[id];
        if (!o) { o = this.machine(tw.type); scene.add(o); this.pools.tower[id] = o; o.userData.type = tw.type; }
        var P = this.W(tw.x, tw.y);
        o.position.set(P.x, 0, P.z);
        var lvS = 1 + tw.level * 0.09;
        o.scale.set(lvS, lvS, lvS);
        var st = tw.shotT === undefined ? 9 : tw.shotT;
        var kick = st < 0.34 ? Math.pow(1 - st / 0.34, 2) : 0;
        o.scale.y = lvS * (1 - kick * 0.1);
        if (o.userData.head) {
          var tgt = game._r3dAim && game._r3dAim[tw.tid];
          if (tgt) o.userData.head.rotation.y = Math.atan2(tgt.x - tw.x, tgt.y - tw.y) + Math.PI;
        }
        if (o.userData.gem) o.userData.gem.rotation.y = now * 1.5;
        if (o.userData.wheel) o.userData.wheel.rotation.z = -st * 7;
        if (o.userData.glow) {
          var gk = st < 0.4 ? 1 - st / 0.4 : 0;
          o.userData.glow.scale.set(1 + gk * 0.5, 1 + gk * 0.5, 0.4 + gk * 0.3);
        }
        if (o.userData.screw) o.userData.screw.rotation.y = now * 0.8;
        if (o.userData.fan) o.userData.fan.rotation.x = Math.sin(now * 3) * 0.25;
        seen.tower[id] = 1;
      }
      for (var e = 0; e < game.enemies.length; e++) {
        var en = game.enemies[e], eid = 'e' + en.id;
        var r = this.pools.enemy[eid];
        if (!r) { r = this.raiderRig(en.type); scene.add(r); this.pools.enemy[eid] = r; }
        var EP = this.W(en.px, en.py);
        var fly = en.flyer && !(en.groundedT > 0);
        var walk = Math.abs(Math.sin(now * 9 + en.id * 1.3));
        r.position.set(EP.x, (fly ? 30 : 0) + (en.grabT > 0 ? Math.abs(Math.sin(now * 22)) * 3 : walk * 3), EP.z);
        var ahead = pathPointAt(en.fleeing ? Math.max(0, en.d - 8) : Math.min(laneLen(en.ln), en.d + 8), en.ln);
        r.rotation.y = Math.atan2(ahead.x - en.px, ahead.y - en.py);
        r.rotation.z = Math.sin(now * 9 + en.id) * 0.06;
        if (r.userData.sack) r.userData.sack.visible = en.stolen > 0;
        if (r.userData.legL && en.grabT <= 0) {
          if (fly) {
            var beat = Math.sin(now * 15 + en.id);
            r.userData.legL.rotation.x = -0.75; r.userData.legR.rotation.x = -0.6;
            r.userData.armL.rotation.x = -0.5; r.userData.armR.rotation.x = -0.5;
            if (r.userData['wing-1']) {
              r.userData['wing-1'].rotation.z = -0.4 - beat * 0.5;
              r.userData['wing1'].rotation.z = 0.4 + beat * 0.5;
            }
            r.rotation.z = Math.sin(now * 2 + en.id) * 0.12;
          } else {
            var sw3 = Math.sin(now * 9 + en.id * 1.3);
            r.userData.legL.rotation.x = sw3 * 0.55;
            r.userData.legR.rotation.x = -sw3 * 0.55;
            r.userData.armL.rotation.x = -sw3 * 0.40;
            r.userData.armR.rotation.x = sw3 * 0.40;
          }
        }
        if (r.userData['wing-1']) {
          r.userData['wing-1'].rotation.z = -0.4 - Math.sin(now * 16) * 0.35;
          r.userData['wing1'].rotation.z = 0.4 + Math.sin(now * 16) * 0.35;
        }
        var flash = en.flashT > 0 ? 1.12 : 1;
        r.scale.set(flash, flash * (en.slowT > 0 ? 0.94 : 1), flash);
        seen.enemy[eid] = 1;
      }
      for (var p2 = 0; p2 < game.projectiles.length; p2++) {
        var pr = game.projectiles[p2];
        if (pr._r3dId === undefined) pr._r3dId = 'p' + (this._pid = (this._pid || 0) + 1);
        var po = this.pools.proj[pr._r3dId];
        if (!po) {
          po = new T.Group();
          var PG = this._projGeo || (this._projGeo = {
            shaft: new T.CylinderGeometry(0.9, 0.9, 20, 5),
            head: new T.ConeGeometry(2.2, 6, 5),
            tail: new T.ConeGeometry(1.6, 16, 5),
            ball: new T.SphereGeometry(5, 7, 6),
            lob: new T.SphereGeometry(4.4, 7, 6),
          });
          if (pr.kind === 'bolt') {
            var sh = new T.Mesh(PG.shaft, m.wood);
            sh.rotation.x = Math.PI / 2; po.add(sh);
            var hd = new T.Mesh(PG.head, m.iron);
            hd.rotation.x = Math.PI / 2; hd.position.z = 12; po.add(hd);
            var tmat = this._tailMat || (this._tailMat = new T.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.35 }));
            var tail = new T.Mesh(PG.tail, tmat);
            tail.rotation.x = -Math.PI / 2; tail.position.z = -16; po.add(tail);
          } else if (pr.kind === 'fire') {
            po.add(new T.Mesh(PG.ball, m.flame));
          } else {
            po.add(new T.Mesh(PG.lob, m.flame));
          }
          scene.add(po); this.pools.proj[pr._r3dId] = po;
        }
        var h2 = pr.kind === 'lob' ? Math.max(4, 30 - Math.abs(pr.y - pr.ty) * 0.2) : 14;
        var PP = this.W(pr.x, pr.y, 0);
        po.position.set(PP.x, pr.kind === 'lob' ? 10 + Math.sin(Math.min(1, pr.t / pr.dur) * Math.PI) * 34 : 16, PP.z);
        if (pr.dx !== undefined) po.rotation.y = Math.atan2(pr.dx, pr.dy);
        seen.proj[pr._r3dId] = 1;
      }
      for (var t3 = 0; t3 < game.tar.length; t3++) {
        var tp2 = game.tar[t3], tid2 = 't' + Math.round(tp2.d) + '_' + tp2.tid;
        var to2 = this.pools.tar[tid2];
        if (!to2) {
          var a2 = pathPointAt(tp2.d, tp2.ln), TP = this.W(a2.x, a2.y);
          to2 = new T.Mesh(new T.CylinderGeometry(tp2.w * 0.6, tp2.w * 0.66, 1.6, 9), m.tar);
          to2.position.set(TP.x, 1.4, TP.z);
          scene.add(to2); this.pools.tar[tid2] = to2;
        }
        seen.tar[tid2] = 1;
      }
      if (!this.hero) { this.hero = this.heroRig(); scene.add(this.hero); }
      var hh = game.hero;
      var HP = this.W(hh.x, hh.y);
      var hMoving = Math.abs(hh.tx - hh.x) + Math.abs(hh.ty - hh.y) > 3;
      this.hero.position.set(HP.x, (hh.manned ? 34 : 0) + (hMoving ? Math.abs(Math.sin(now * 9)) * 3.5 : Math.sin(now * 2.2) * 1.2), HP.z);
      if (hMoving) this.hero.rotation.y = Math.atan2(hh.tx - hh.x, hh.ty - hh.y);
      this.hero.userData['wing-1'].rotation.z = -0.45 - Math.sin(now * 7) * 0.18;
      this.hero.userData['wing1'].rotation.z = 0.45 + Math.sin(now * 7) * 0.18;
      var bt = game._breathT || 0;
      if (this.hero.userData.jaw) {
        var open = bt > 0 ? Math.sin(Math.min(1, bt / BREATH_BEAT) * Math.PI) : 0;
        this.hero.userData.jaw.rotation.x = open * 0.85;
        this.hero.userData.jaw.position.y = 24.2 - open * 2.6;
        this.hero.userData.head.rotation.x = -open * 0.30;
        this.hero.userData.snout.rotation.x = -open * 0.22;
      }
      if (this._flames) for (var f2 = 0; f2 < this._flames.length; f2++) {
        this._flames[f2].scale.y = 0.8 + Math.sin(now * 7 + f2 * 2.1) * 0.25;
      }
      for (var pool in this.pools) {
        for (var pid in this.pools[pool]) {
          if (seen[pool][pid]) continue;
          var dead = this.pools[pool][pid];
          if (pool === 'enemy' && dead.userData.fallT === undefined) dead.userData.fallT = 0;
          if (pool === 'enemy') {
            dead.userData.fallT += Math.min(0.05, this._rdt || 0.016);
            var fk = dead.userData.fallT / 0.45;
            if (fk < 1) {
              dead.rotation.x = -fk * 1.5;
              dead.position.y = Math.max(0, dead.position.y - fk * 26);
              dead.scale.setScalar((dead.scale.x || 1) * 0.995);
              continue;
            }
          }
          scene.remove(dead); delete this.pools[pool][pid];
        }
      }
      var rnow = performance.now() / 1000;
      var rdt = Math.min(0.05, rnow - (this._rlast || rnow));
      this._rlast = rnow; this._rdt = rdt;
      this._fxTick(rdt);
      if (this._camBase) {
        var sh = game.shake > 0 ? game.shake : 0;
        this.cam.position.set(
          this._camBase.x + (sh ? (Math.random() - 0.5) * 26 * sh : 0),
          this._camBase.y + (sh ? (Math.random() - 0.5) * 14 * sh : 0),
          this._camBase.z);
      }
      this.gl.render(this.scene, this.cam);
      if (this._camBase) {
        this.cam.position.set(this._camBase.x, this._camBase.y, this._camBase.z);
        this.cam.updateMatrixWorld();
      }
    },
  };

  function Game(canvas, isRival) {
    this.isRival = !!isRival;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.view = { cw: 1, ch: 1, dpr: 1, scale: 1, w: VIEW_MIN_W, h: VIEW_H, ox: 0, oy: 0 };
    this._last = 0; this._acc = 0;
    this.particles = []; this.floats = []; this.husks = []; this.shake = 0;
    this.shakeOff = false;
    try { this.shakeOff = localStorage.getItem('hoardling.shake') === '0'; } catch (e) {}
    this.fxQueue = [];
    this.mode = 'campaign';
    this.state = 'menu';
    this.speed = 1;
    this.reset((location && /[?&]seed=(\d+)/.exec(location.search) || [])[1] | 0 || dailySeed());
    this.resize();
    var self = this;
    if (!this.isRival) Input.setConverter(function (cx, cy) {
      var w = self.toWorld(cx, cy);
      w.vx = cx / self.view.scale;
      w.vy = cy / self.view.scale;
      return w;
    });
    this._frame = this._frame.bind(this);
    if (!this.isRival) requestAnimationFrame(this._frame);
  }

  Game.prototype.reset = function (seed, mode, level, trialKey, rivalIdx) {
    this._buildPointer = this._buildDrag = null;
    this.mode = mode || this.mode;
    this.rivalIdx = (this.mode === 'duel') ? clamp(rivalIdx | 0, 0, RIVALS.length - 1) : -1;
    this.rival = this.rivalIdx >= 0 ? RIVALS[this.rivalIdx] : null;
    this.duelSeedIdx = -1;
    if (this.rivalIdx >= 0) {
      var si = -1, sw = seed >>> 0;
      for (var ai = 0; ai < DUEL_ARENAS.length; ai++) if ((DUEL_ARENAS[ai].seed >>> 0) === sw) { si = ai; break; }
      this.duelSeedIdx = si >= 0 ? si : duelSeedIdx(this.rivalIdx);
      seed = DUEL_ARENAS[this.duelSeedIdx].seed;
    }
    this.seed = (seed >>> 0) || dailySeed();
    if (this.mode === 'daily' || this.mode === 'friends') this.levelIdx = setLevel(DAILY_MAPS[this.seed % DAILY_MAPS.length]);
    else if (this.mode === 'duel') this.levelIdx = setLevel(duelMapAt(this.duelSeedIdx));
    else {
      var lv = (level !== undefined) ? level : (this._campaignLevel || 0);
      this.levelIdx = setLevel(Math.min(lv | 0, CAMPAIGN_MAPS - 1));
      this._campaignLevel = this.levelIdx;
    }
    seedStream(this.seed);
    this.worldT = 0;
    this.gold = CFG.startGold;
    this.hoard = CFG.startHoard;
    this.wave = 0;
    this.waveActive = false;
    this._bossWave = false;
    this._mCue = null; this._mClear = false; this._mScene = null;
    if (!this.isRival) Sfx.replayVaried();
    this.waveT = 0;
    this.countdown = 6;
    this.spawnQueue = [];
    this.enemies = []; this.towers = []; this.projectiles = [];
    this.tar = [];
    this.particles = []; this.floats = []; this.husks = []; this.fxQueue = []; this.shake = 0;
    this._purseLight=0;
    this._breathT = 0; this._spitT = 0; this._heroFace = 1; this._resultT = 0;
    this.nextId = 1;
    var hs = MAP.heroStart || { x: 210, y: 470 };
    this.hero = { x: hs.x, y: hs.y, tx: hs.x, ty: hs.y, range: 76, dmg: 9, rate: 1.25, cd: 0,
                  breathCd: 6, spd: 85, selected: false, castBreath: false,
                  manTid: -1, manned: false,
                  face: -1,
                  hp: CFG.heroHp, maxHp: CFG.heroHp, downT: 0, safeT: 0, tollCd: 0 };
    this.menu = null;
    this.shopPick = -1;
    this.shopPage = 0;
    this.shopOpen = false;
    this.placeHint = null;
    this.stolenLost = 0;
    this.rivalHoard = CFG.startHoard;
    this.rivalSide = this.mode === 'duel' && !!this.rival && sharedCavern();
    this.rivalPrev = CFG.startHoard;
    this.rivalDrop = 0;
    this.rivalStepT = -99;
    this.duelResolved = false;
    this.kills = 0;
    this.leaks = {};
    this.tollRecovered = 0;
    this.breathUsed = false;
    this.motherReady = false; this.castMother = false;
    this.mods = (this.mode === 'campaign') ? Save.forgeMods() : {};
    this.trial = (this.mode === 'campaign' && trialKey && TRIALS[trialKey]) ? trialKey : null;
    if (this.trial) {
      var tm = TRIALS[this.trial].mods;
      if (tm.startGoldSet != null) this.mods.startGoldSet = tm.startGoldSet;
      if (tm.sellRefund != null) this.mods.sellRefund = Math.max(this.mods.sellRefund || 0, tm.sellRefund);
      if (tm.bountyMul != null) this.mods.bountyMul = tm.bountyMul;
      if (tm.bannedTower) this.mods.bannedTower = tm.bannedTower;
      if (tm.fleeMul) this.mods.fleeMul = tm.fleeMul;
      if (tm.breathOff) this.mods.breathOff = true;
      if (tm.rangeMul != null) this.mods.rangeMul = (this.mods.rangeMul || 1) * tm.rangeMul;
      if (tm.startGold) this.mods.startGold = (this.mods.startGold | 0) + tm.startGold;
    }
    if (this.mods.startGoldSet != null) this.gold = this.mods.startGoldSet;
    if (this.mods.startGold) this.gold += this.mods.startGold;
    if (this.mode === 'friends') { this.gold = 350; this.countdown = 14; }
    if (this.mode === 'duel') this.gold = duelStartGold(DUEL_ARENAS[this.duelSeedIdx].at, duelMapAt(this.duelSeedIdx));
    this.rivalPurse = (this.rival && this.rival.purse) || 1;
    this.rivalGold = this.rivalSide ? Math.round(this.gold * this.rivalPurse) : 0;
    this.rivalManTid = -1;
    this._aiT = 0;
    this.rivalWick = null;
    this.rivalPrev = this.rivalHoard;
    this.rivalDrop = 0;
    this._spotKey = null; this._spotCache = null;
    this.hitstopT = 0;
    this.resultLockT = 0;
    this._ownsCheckpoint = false;
    this._checkpointMissed = false;
    this._savePrompt = false;
    this._ocSeen = false;
    this.infoCard = null;
    this._introQueue = [];
    this.speed = 1;
    this.result = null; this._resultRects = null;
  };

  Game.prototype.campaignCheckpoint = function () { return CampaignCheckpoint.summary(); };
  Game.prototype.resumeCampaignCheckpoint = function () { return CampaignCheckpoint.restore(this); };

  Game.prototype.setPaused = function (v) {
    if (this.state === 'playing' && v) this.state = 'paused';
    else if (this.state === 'paused' && !v) this.state = 'playing';
    else return;
    this._buildPointer = this._buildDrag = null;
    this._acc = 0;
    this._last = 0;
    Input.drain();
  };

  Object.defineProperty(Game.prototype, 'state', {
    get: function () { return this._state; },
    set: function (next) {
      if(next!=='playing'&&RAIDER_FRAMES)RAIDER_FRAMES.delete(this);
      this._state = next;
      if (this._screenLayout) this._applyLayout();
    }
  });
  Game.prototype._applyLayout = function () {
    var battle = this.state === 'playing' || this.state === 'paused';
    Object.assign(this.view, battle && !R3D.on ? this._battleLayout : this._screenLayout);
  };
  function dockBottom(inset) { return Math.max(8, inset + 6); }
  var TILE_HEIGHT = 54, ACTION_GAP = 8, CARD_HEIGHT = 60;
  Game.prototype.resize = function () {
    this._buildPointer = this._buildDrag = null;
    if (this.isRival) {
      this.canvas.width = WORLD_W; this.canvas.height = WORLD_H;
      this.view = { cw: WORLD_W, ch: WORLD_H, dpr: 1, scale: 1,
                    w: WORLD_W, h: WORLD_H, ox: 0, oy: 0, safeT: 0, safeB: 0 };
      return;
    }
    var cw = Math.max(320, window.innerWidth || 0);
    var ch = Math.max(240, window.innerHeight || 0);
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(cw * dpr);
    this.canvas.height = Math.round(ch * dpr);
    var scale = Math.min(ch / VIEW_H, cw / VIEW_MIN_W);
    var st = 0, sb = 0;
    var probe = document.getElementById('safe-probe');
    if (probe) {
      var cs = getComputedStyle(probe);
      st = parseFloat(cs.paddingTop) || 0;
      sb = parseFloat(cs.paddingBottom) || 0;
    }
    var nativeArea=window.__hoardlingSafeArea;
    function nativeInset(value,limit){return typeof value==='number'&&isFinite(value)&&value>=0&&value<=limit?value:0;}
    if(nativeArea){st=Math.max(st,nativeInset(nativeArea.top,ch*.4));sb=Math.max(sb,nativeInset(nativeArea.bottom,ch*.4));}
    document.documentElement.style.setProperty('--hoardling-safe-top',st+'px');
    document.documentElement.style.setProperty('--hoardling-safe-bottom',sb+'px');
    R3D.on && R3D.ready && setTimeout(function (g) { return function () { R3D.resize(g); }; }(this), 0);
    var rail = ch - dockBottom(sb) - TILE_HEIGHT - ACTION_GAP - CARD_HEIGHT;
    var ceiling = Math.max(14, st * .6);
    var fit = Math.min(scale, Math.max(ch * .55, rail - ceiling) / FLOOR.edge);
    var top = Math.min(rail - FLOOR.edge * fit, (ch - FLOOR.edge * fit) / 2);
    function layout(s, y, board) {
      return { cw: cw, ch: ch, dpr: dpr, scale: s, w: cw/s, h: ch/s,
        ox: (cw/s-WORLD_W)/2, oy: y/s, safeT: st/s, safeB: sb/s,
        hudScale: scale/s, board: board };
    }
    this._screenLayout = layout(scale,(ch-WORLD_H*scale)/2,false);
    this._battleLayout = layout(fit,Math.max(0,top),true);
    this._applyLayout();
  };
  Game.prototype.toWorld = function (cx, cy) {
    var v = this.view;
    return { x: cx / v.scale - v.ox, y: cy / v.scale - v.oy };
  };

  Game.prototype.buildWave = function (w) {
    var seeded = this.mode === 'daily' || this.mode === 'duel' || this.mode === 'friends';
    var gw = this.mode === 'friends' ? w + 2 : (this.mode === 'duel') ? w + (DUEL_ARENAS[this.duelSeedIdx].at | 0) : w;
    var groups = this.waveGroups(w);
    var hpMul = seeded ? dailyHpMul(gw) : campHpMul(w, this.levelIdx);
    var q = [];
    for (var g = 0; g < groups.length; g++) {
      var gr = groups[g];
      for (var i = 0; i < gr.count; i++) {
        q.push({ t: gr.delay + i * gr.gap, type: gr.type, hpMul: hpMul * (gr.hpMul || 1) });
      }
    }
    q.sort(function (a, b) { return a.t - b.t || (a.type < b.type ? -1 : 1); });
    if (this.rivalSide) {
      var both = [];
      for (var d2 = 0; d2 < q.length; d2++) {
        for (var ln2 = 0; ln2 < LANES.length; ln2++) {
          var c = { t: q[d2].t, type: q[d2].type, hpMul: q[d2].hpMul, ln: ln2 };
          both.push(c);
        }
      }
      return both;
    }
    for (var k = 0; k < q.length; k++) q[k].ln = LANES.length > 1 ? k % LANES.length : 0;
    return q;
  };
  Game.prototype.waveGroups = function (w) {
    if (this.mode === 'friends') return dailyWaveComp(w + 2, this.seed);
    if (this.mode === 'daily') return dailyWaveComp(w, this.seed);
    if (this.mode === 'duel') {
      return dailyWaveComp(w + (DUEL_ARENAS[this.duelSeedIdx].at | 0), this.seed);
    }
    return WAVE_TABLES[this.levelIdx][w];
  };
  Game.prototype.totalWaves = function () {
    if (this.mode === 'friends') return 8;
    if (this.mode === 'daily') return Infinity;
    if (this.mode === 'duel') return DUEL_WAVES;
    return WAVE_TABLES[this.levelIdx].length;
  };

  Game.prototype._waitingForCampaignStart = function () {
    return !this.isRival && this.mode === 'campaign' && !this.trial && this.wave === 0 && !this.waveActive;
  };
  Game.prototype._earlyGold = function () {
    return !this.waveActive && this.wave > 0 && this.countdown > .5 ? Math.ceil(this.countdown) : 0;
  };
  Game.prototype._waveClock = function () {
    var timed=!this._waitingForCampaignStart(), seconds=timed?Math.max(1,Math.ceil(this.countdown)):0;
    var bonus=this._earlyGold(), label=timed?'Starts in '+seconds+'s':'Planning';
    return { timed:timed, seconds:seconds, bonus:bonus, label:label,
      detail:bonus?seconds+'s · call early +'+bonus+'g':label,
      description:'Wave '+(this.wave+1)+'. '+(timed?'Starts in '+seconds+(seconds===1?' second.':' seconds.'):'Start when ready.')+
        (bonus?' Call now for '+bonus+' extra build gold.':'') };
  };
  Game.prototype.startWave = function () {
    if (this.waveActive || this.state !== 'playing') return;
    var bonus = this._earlyGold();
    if (bonus) {
      this.gold += bonus;
      if (this.rivalSide) this.rivalGold += Math.round(bonus * (this.rivalPurse || 1));
      this.fxQueue.push({ k: 'float', x: WORLD_W / 2, y: 700, txt: '+' + bonus + 'g early!', c: '#ffd75e' });
    }
    this.spawnQueue = this.buildWave(this.wave);
    this._bossWave = this.spawnQueue.some(function (s) { return s.type === 'boss'; });
    if (this._bossWave) this._mCue = { name: 'boss' };
    this.waveActive = true;
    this._waveStartHoard = this.hoard;
    this._waveStartRivalHoard = this.rivalHoard;
    this.waveT = 0;
    this.countdown = 0;
    if (!this.isRival && !Save.data.tut && this.mode === 'campaign' && this.towers.length) {
      Save.data.tut = 1; Save.write();
    }
    if (this.mode === 'daily' && this.wave === 0) Lb.beginRun();
    if (this.mode === 'campaign' && !this.isRival)
      this._checkpointMissed = !CampaignCheckpoint.capture(this);
    Sfx.play('wave');
  };

  Game.prototype._sameSide = function (a, b) {
    return !this.rivalSide || ((a | 0) === (b | 0));
  };
  Game.prototype._mannedTid = function (own) {
    if (this.rivalSide && (own | 0) === 1) {
      return this.rivalManTid === undefined ? -1 : this.rivalManTid;
    }
    return this.hero.manned ? this.hero.manTid : -1;
  };
  Game.prototype._roadD2 = function (x, y, side) {
    var best = 1e9;
    for (var li = 0; li < LANES.length; li++) {
      if (this.rivalSide && li !== (side | 0)) continue;
      for (var d = 0; d <= LANES[li].len; d += 12) {
        var q = pathPointAt(d, li), dx = x - q.x, dy = y - q.y;
        var v = dx * dx + dy * dy;
        if (v < best) best = v;
      }
    }
    return best;
  };
  Game.prototype._nearestMachineTo = function (hx, hy, own) {
    var best = -1, bd = 62 * 62;
    for (var i = 0; i < this.towers.length; i++) {
      var t = this.towers[i];
      if (!this._sameSide(t.own, own)) continue;
      var dx = t.x - hx, dy = t.y - hy, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };

  Game.prototype._enemyIntroVisible = function () {
    return !!this.infoCard && this.state === 'playing' && !this.isRival &&
      !this.menu && !this._buildDrag && this.shopPick < 0 && !this.shopOpen && !PlayerGuide.isOpen();
  };
  Game.prototype._queueEnemyIntro = function (type) {
    if (this.isRival || this.mode === 'friends' || Save.data.seen[type] || !ENEMY_CARDS[type]) return;
    if (this.infoCard && this.infoCard.type === type || this._introQueue.indexOf(type) >= 0) return;
    if (!this.infoCard) this.infoCard = { type: type, t: 6 };
    else this._introQueue.push(type);
  };
  Game.prototype._finishEnemyIntro = function () {
    if (this.infoCard && !Save.data.seen[this.infoCard.type]) {
      Save.data.seen[this.infoCard.type] = 1; Save.write();
    }
    this.infoCard = this._introQueue.length ? { type: this._introQueue.shift(), t: 6 } : null;
  };

  Game.prototype.update = function (STEP) {
    if (this.resultLockT > 0) this.resultLockT -= STEP;
    if (this._lbAskT > 0) this._lbAskT -= STEP;
    var taps = this.isRival ? EMPTY_TAPS : Input.drain();
    for (var ti = 0; ti < taps.length; ti++) {
      var preState = this.state;
      this._handleTap(taps[ti]);
      if (this.state !== preState) break;
    }
    if (this.state !== 'playing') {
      if (this.state !== 'paused') this.worldT += STEP;
      return;
    }

    if (this._enemyIntroVisible() && (this.infoCard.t -= STEP / this.speed) <= 0) this._finishEnemyIntro();

    if (this.hitstopT > 0) { this.hitstopT -= STEP; return; }
    this.worldT += STEP;

    if (this.rivalSide) this._rivalTick(STEP);

    if (!this.waveActive) {
      if (this.wave >= this.totalWaves()) return;
      if (!this._waitingForCampaignStart()) {
        this.countdown -= STEP;
        if (this.countdown <= 0) this.startWave();
      }
    }

    if (this.waveActive) {
      this.waveT += STEP;
      while (this.spawnQueue.length && this.spawnQueue[0].t <= this.waveT) {
        var sp = this.spawnQueue.shift();
        var base = ENEMY_TYPES[sp.type];
        this._queueEnemyIntro(sp.type);
        this.enemies.push({
          id: this.nextId++, type: sp.type, d: 0,
          hp: Math.round(base.hp * sp.hpMul), maxHp: Math.round(base.hp * sp.hpMul),
          spd: base.spd, slowT: 0, slowF: 1, burnT: 0, burnDps: 0, bleedT: 0, bleedDps: 0,
          scaldT: 0, brittleT: 0, brittleMul: 1, deepT: 0, groundedT: 0, shaken: 0, sapT: 0,
          blinkT: base.blinkEvery || 0, healT: 1, grabT: 0, auraF: 1,
          stolen: 0, fleeing: false, flyer: !!base.flyer, summoned: false, shieldBroken: false,
          flashT: 0, ln: sp.ln | 0,
          px: laneOf(sp.ln).pts[0][0], py: laneOf(sp.ln).pts[0][1],
        });
      }
    }

    if (!this.breathUsed && !this.motherReady && this.hoard <= CFG.breathAt) {
      this.motherReady = true;
      this.fxQueue.push({ k: 'float', x: MAP.keep.x, y: MAP.keep.y + 70, txt: 'MOTHER STIRS — TAP THE KEEP!', c: '#ffcf6a' });
      Sfx.play('alarm', undefined, { pri: 2 });
    }
    if (this.castMother && this.motherReady) {
      this.castMother = false;
      this.motherReady = false;
      this.breathUsed = true;
      for (var mb = 0; mb < this.enemies.length; mb++) {
        if (!this._sameSide(this.enemies[mb].ln, 0)) continue;
        this.enemies[mb].hp -= 60;
      }
      this.hitstopT = 0.12;
      this.fxQueue.push({ k: 'mother' });
      Sfx.play('breath');
    } else this.castMother = false;

    for (var au = 0; au < this.enemies.length; au++) this.enemies[au].auraF = 1;
    for (var ab = 0; ab < this.enemies.length; ab++) {
      var bossE = this.enemies[ab], bossB = ENEMY_TYPES[bossE.type];
      if (!bossB.auraR) continue;
      for (var aj = 0; aj < this.enemies.length; aj++) {
        var ally = this.enemies[aj];
        if (ally === bossE) continue;
        if (!this._sameSide(ally.ln, bossE.ln)) continue;
        var adx = ally.px - bossE.px, ady = ally.py - bossE.py;
        if (ally.deepT > 0) continue;
        if (adx * adx + ady * ady <= bossB.auraR * bossB.auraR) ally.auraF = bossB.auraSpd;
      }
      if (!bossE.summoned && bossE.hp <= bossE.maxHp / 2 && bossB.summonAtHalf) {
        bossE.summoned = true;
        var sWave = this.mode === 'friends' ? this.wave + 2 : (this.mode === 'duel')
          ? this.wave + (DUEL_ARENAS[this.duelSeedIdx].at | 0) : this.wave;
        var sMul = (this.mode === 'daily' || this.mode === 'duel' || this.mode === 'friends') ? dailyHpMul(sWave) : 1;
        for (var sm = 0; sm < bossB.summonAtHalf; sm++) {
          var lb = ENEMY_TYPES.looter;
          var sd = Math.max(0, bossE.d - sm * 14);
          var sp2 = pathPointAt(sd, bossE.ln);
          this.enemies.push({
            id: this.nextId++, type: 'looter', d: sd,
            hp: Math.round(lb.hp * sMul), maxHp: Math.round(lb.hp * sMul),
            spd: lb.spd, slowT: 0, slowF: 1, burnT: 0, burnDps: 0, bleedT: 0, bleedDps: 0,
            scaldT: 0, brittleT: 0, brittleMul: 1, deepT: 0, groundedT: 0, shaken: 0, sapT: 0,
            blinkT: 0, healT: 1, grabT: 0, auraF: 1,
            stolen: 0, fleeing: false, flyer: false, summoned: false, shieldBroken: false,
            flashT: 0, ln: bossE.ln | 0, px: sp2.x, py: sp2.y,
          });
        }
        bossE.enraged = true;
        KING_RALLIES.set(bossE,this.worldT);
        this.hitstopT = 0.11;
        this.fxQueue.push({ k: 'float', x: bossE.px, y: bossE.py - 34, txt: 'THE KING ROARS!', c: '#ff7b7b' });
        this.fxQueue.push({ k: 'pulse', x: bossE.px, y: bossE.py, r: 120, n: 1 });
        this.fxQueue.push({ k: 'boom', x: bossE.px, y: bossE.py, r: 70 });
        Sfx.play('popBoss', undefined, { rate: 1.5, pri: 1 });
      }
    }

    for (var tx2 = this.tar.length - 1; tx2 >= 0; tx2--) {
      if (this.tar[tx2].until <= this.worldT) this.tar.splice(tx2, 1);
    }

    for (var i = this.enemies.length - 1; i >= 0; i--) {
      var e = this.enemies[i];
      var base2 = ENEMY_TYPES[e.type];
      var keepD = laneLen(e.ln);
      if (e.slowT > 0) { e.slowT -= STEP; if (e.slowT <= 0) e.slowF = 1; }
      if (e.burnT > 0) { e.burnT -= STEP; e.hp -= e.burnDps * STEP; if (e.burnT <= 0) e.burnDps = 0; }
      if (e.bleedT > 0) { e.bleedT -= STEP; e.hp -= (e.bleedDps || 3) * STEP; }
      if (e.scaldT > 0) e.scaldT -= STEP;
      if (e.brittleT > 0) { e.brittleT -= STEP; if (e.brittleT <= 0) e.brittleMul = 1; }
      if (e.deepT > 0) e.deepT -= STEP;
      if (e.groundedT > 0) e.groundedT -= STEP;
      for (var tp2 = 0; tp2 < this.tar.length; tp2++) {
        var tpc = this.tar[tp2];
        if ((tpc.ln | 0) !== (e.ln | 0)) continue;
        if (!eFly(e) && Math.abs(e.d - tpc.d) < tpc.w * 0.5) e.hp -= tpc.dps * STEP;
      }
      if (e.flashT > 0) e.flashT -= STEP;
      if (e.hp <= 0) { this._killEnemy(i, false); continue; }
      if (base2.heals) {
        e.healT -= STEP;
        if (e.healT <= 0) {
          e.healT = 1;
          var mended = null;
          for (var j = 0; j < this.enemies.length; j++) {
            var o = this.enemies[j];
            if (o === e || o.hp <= 0) continue;
            if (!this._sameSide(o.ln, e.ln)) continue;
            if (o.scaldT > 0) continue;
            var dx = o.px - e.px, dy = o.py - e.py;
            if (dx * dx + dy * dy < base2.healR * base2.healR) {
              if(o.hp<o.maxHp){
                if(!mended)mended=[];
                mended.push(o);
              }
              o.hp = Math.min(o.maxHp, o.hp + base2.heals);
            }
          }
          if(mended){
            RAIDER_CASTS.set(e,{at:this.worldT,allies:mended});
            this.fxQueue.push({ k: 'heal', x: e.px, y: e.py });
          }
        }
      }
      if (base2.sapR && !e.fleeing) {
        e.sapT -= STEP;
        if (e.sapT <= 0) {
          var sBest = -1, sD = base2.sapR * base2.sapR;
          for (var sj = 0; sj < this.towers.length; sj++) {
            var stw = this.towers[sj];
            if (stw.jamT > 0) continue;
            if (!this._sameSide(e.ln, stw.own)) continue;
            var sdx = stw.x - e.px, sdy = stw.y - e.py, sdd = sdx * sdx + sdy * sdy;
            if (sdd < sD) { sD = sdd; sBest = sj; }
          }
          if (sBest >= 0) {
            e.sapT = base2.sapEvery;
            this.towers[sBest].jamT = base2.sapStun;
            RAIDER_CASTS.set(e,{at:this.worldT,machine:this.towers[sBest]});
            this.fxQueue.push({ k: 'float', x: this.towers[sBest].x, y: this.towers[sBest].y - 46,
                                txt: 'JAMMED!', c: '#ff9a9a' });
            this.fxQueue.push({ k: 'hit', x: this.towers[sBest].x, y: this.towers[sBest].y - 20, c: '#ff9a9a' });
            Sfx.play('jam');
          } else e.sapT = 0.35;
        }
      }
      if (base2.blink && !e.fleeing && e.slowT <= 0) {
        e.blinkT -= STEP;
        if (e.blinkT <= 0) {
          e.blinkT = base2.blinkEvery;
          var from = pathPointAt(e.d, e.ln);
          e.d = Math.min(keepD - 1, e.d + base2.blink);
          var to = pathPointAt(e.d, e.ln);
          this.fxQueue.push({ k: 'blink', x1: from.x, y1: from.y, x2: to.x, y2: to.y });
        }
      }
      if (e.grabT > 0) {
        e.grabT -= STEP;
        var gp2 = pathPointAt(e.d, e.ln); e.px = gp2.x; e.py = gp2.y;
        continue;
      }
      var v = e.spd * e.slowF * e.auraF * STEP;
      if (e.fleeing) {
        var fleeMul = Math.max(CFG.fleeMin, CFG.fleeBase - CFG.fleeWeight * e.stolen) * (this.mods.fleeMul || 1);
        e.d -= v * fleeMul;
        if (e.d <= 0) {
          if (!e.stolen) { this.enemies.splice(i, 1); continue; }
          if (this._sameSide(e.ln, 0)) this.stolenLost += e.stolen;
          if (this._sameSide(e.ln, 0)) {
            var lk = this.leaks[e.type] || (this.leaks[e.type] = { coins: 0, runs: 0, firstWave: this.wave + 1 });
            lk.coins += e.stolen; lk.runs++;
          }
          this.enemies.splice(i, 1);
          var em = laneOf(e.ln).pts[0];
          this.fxQueue.push({ k: 'escape', x: em[0], y: em[1], n: e.stolen, ln: e.ln | 0 });
          if (this._sameSide(e.ln, 0)) Sfx.play('leak');
          continue;
        }
      } else {
        e.d += v;
        if (e.d >= keepD) {
          var mine = !(this.rivalSide && (e.ln | 0) === 1);
          var pot = mine ? this.hoard : this.rivalHoard;
          var take = Math.min(base2.steals, pot);
          if (mine) this.hoard -= take; else this.rivalHoard -= take;
          e.stolen = take;
          e.fleeing = true;
          e.grabT = CFG.grabTime;
          e.d = keepD - 1;
          var kp = pathPointAt(keepD, e.ln);
          this.fxQueue.push({ k: 'steal', x: kp.x, y: kp.y, n: take, ln: e.ln | 0 });
          Sfx.play('steal');
          if (mine && this.hoard <= 0) { this._gameOver(false); return; }
          if (!mine && this.rivalHoard <= 0) { this._gameOver(true); return; }
        }
      }
      var pp = pathPointAt(e.d, e.ln); e.px = pp.x; e.py = pp.y;
    }

    for (var oc0 = 0; oc0 < this.towers.length; oc0++) this.towers[oc0]._oc = false;
    var ocIdx = this.hero.downT > 0 ? -1 : this._nearestMachineTo(this.hero.x, this.hero.y, 0);
    var ocIdxR = (this.rivalSide && this.rivalWick && !(this.rivalWick.downT > 0))
      ? this._nearestMachineTo(this.rivalWick.x, this.rivalWick.y, 1) : -1;
    for (var ai = 0; ai < this.towers.length; ai++) {
      var at = this.towers[ai];
      at._auraRate = 0; at._auraDmg = 0;
      if (TOWER_TYPES[at.type].support) continue;
      for (var aj = 0; aj < this.towers.length; aj++) {
        var src = this.towers[aj];
        if (src.type !== 'bellows') continue;
        if (!this._sameSide(src.own, at.own)) continue;
        var sr = lvlRow(src);
        var adx2 = at.x - src.x, ady2 = at.y - src.y;
        if (adx2 * adx2 + ady2 * ady2 > sr.range * sr.range) continue;
        if (src.jamT > 0) continue;
        var sMan = this._mannedTid(src.own) === src.tid;
        var sBoost = sMan ? (TOWER_TYPES.bellows.mannedAura || 1) : 1;
        at._auraRate = Math.max(at._auraRate, (sr.auraRate || 0) * sBoost);
        at._auraDmg = Math.max(at._auraDmg, (sr.auraDmg || 0) * sBoost);
      }
    }

    for (var mi = 0; mi < this.towers.length; mi++) {
      var mtw2 = this.towers[mi];
      mtw2._manned = this._mannedTid(mtw2.own) === mtw2.tid;
      if (mtw2._manned) {
        mtw2._oc = false;
        if (ocIdx === mi) ocIdx = -1;
        if (ocIdxR === mi) ocIdxR = -1;
      }
    }
    if (ocIdxR !== -1) this.towers[ocIdxR]._oc = true;
    if (ocIdx !== -1) {
      this.towers[ocIdx]._oc = true;
      if (!this._ocSeen && !(this.towers[ocIdx].jamT > 0)) {
        this._ocSeen = true;
        var ocp = this.towers[ocIdx];
        this.fxQueue.push({ k: 'float', x: ocp.x, y: ocp.y - 46, txt: 'OVERCLOCKED!', c: '#ffcf6a' });
      }
    }

    for (var t = 0; t < this.towers.length; t++) {
      var tw = this.towers[t];
      var tt = TOWER_TYPES[tw.type], lv = lvlRow(tw);
      if (tw.jamT > 0) {
        var jw = (this.rivalSide && (tw.own | 0) === 1) ? this.rivalWick : this.hero;
        var pry = 1;
        if (jw && !(jw.downT > 0)) {
          var jdx = jw.x - tw.x, jdy = jw.y - tw.y;
          var jd2 = jdx * jdx + jdy * jdy;
          pry = (this._mannedTid(tw.own) === tw.tid) ? 5 : jd2 < 52 * 52 ? 2.5 : 1;
        }
        tw.jamT -= STEP * pry;
        if (tw.jamT <= 0 && pry > 1 && this._sameSide(tw.own, 0)) {
          this.fxQueue.push({ k: 'float', x: tw.x, y: tw.y - 46, txt: 'UNJAMMED!', c: '#9ef58f' });
        }
        continue;
      }
      if (tt.support) continue;
      tw.shotT = (tw.shotT === undefined ? 9 : tw.shotT) + STEP;
      tw.cd -= STEP * (tw._manned ? 1.7 : tw._oc ? 1.25 : 1) * (1 + (tw._auraRate || 0));
      if (tt.aims) {
        var aimT = this._pickTarget(tw, machineReach(tt,lv,this.mods),
                                    tt.hitsAir, tt.airBonus, tw.targeting | 0,
                                    this.rivalSide ? (tw.ln | 0) : -1);
        if (aimT) { tw._aimX = aimT.px; tw._aimY = aimT.py; this._rememberAim(tw,aimT); }
      }
      if (tw.cd > 0) continue;
      var pad = tw;
      if (tw.type === 'rotor') {
        var rHitAny = 0, rContacts = [];
        var rR = machineReach(tt,lv,this.mods);
        var rDmg = lv.dmg * (this.mods.dmgMul || 1) * (tw._manned ? 1.3 : 1)
                          * (1 + (tw._auraDmg || 0));
        var rThresh = lv.special === 'thresh' &&
                      (((tw.sweeps = (tw.sweeps | 0) + 1) % lv.threshEvery) === 0);
        for (var ro = this.enemies.length - 1; ro >= 0; ro--) {
          var re2 = this.enemies[ro];
          if (re2.hp <= 0) continue;
          if (!this._sameSide(re2.ln, tw.own)) continue;
          var rdx = re2.px - pad.x, rdy = re2.py - pad.y;
          if (rdx * rdx + rdy * rdy > rR * rR) continue;
          var rMul = (lv.special === 'updraft' && re2.flyer) ? lv.airMul : 1;
          rContacts.push(this._enemyImpactPoint(re2));
          this._damage(re2, rDmg * rMul, { kind: 'blade', tower: tw });
          if (rThresh && re2.hp > 0 && !re2.fleeing) {
            re2.d = Math.max(0, re2.d - lv.threshPush);
          }
          rHitAny++;
        }
        if (rHitAny) {
          tw.shotT = 0;
          var rSource = this._machineAttackSource(tw);
          this.fxQueue.push({ k: 'pulse', x: pad.x, y: pad.y, r: rR, n: rHitAny, c: '#e8eef5',
            attack: 'blade', sx: rSource.x, sy: rSource.y, contacts: rContacts, scale: 1 + tw.level * .12 });
          Sfx.play('whirl', tw.tid, { gain: Math.min(1, 0.55 + rHitAny * 0.12), pri: 1 });
        }
        tw.cd = rHitAny ? 1 / (lv.rate || 1) : 0.1;
        continue;
      }
      if (tw.type === 'crystal') {
        var hitAny = 0, chillContacts = [];
        for (var c = this.enemies.length - 1; c >= 0; c--) {
          var ce = this.enemies[c];
          if (ce.hp <= 0) continue;
          if (!this._sameSide(ce.ln, tw.own)) continue;
          var cR = machineReach(tt,lv,this.mods);
          var cdx = ce.px - pad.x, cdy = ce.py - pad.y;
          if (cdx * cdx + cdy * cdy <= cR * cR) {
            chillContacts.push(this._enemyImpactPoint(ce));
            ce.slowF = Math.min(ce.slowF, ce.type === 'boss' ? 0.75 : 1 - lv.slow);
            ce.slowT = Math.max(ce.slowT, lv.slowDur);
            if (lv.special === 'deepchill') ce.deepT = lv.slowDur;
            if (lv.special === 'resonance') { ce.brittleT = lv.slowDur; ce.brittleMul = lv.brittleMul; }
            if (lv.dmg) this._damage(ce, lv.dmg * (this.mods.dmgMul || 1) * (tw._manned ? 1.3 : 1)
                                         * (1 + (tw._auraDmg || 0)), { kind: 'magic', tower: tw });
            hitAny++;
          }
        }
        if (hitAny) tw.shotT = 0;
        if (hitAny) {
          var chillSource = this._machineAttackSource(tw);
          this.fxQueue.push({ k: 'pulse', x: pad.x, y: pad.y, r: cR, n: hitAny,
            attack: 'chill', sx: chillSource.x, sy: chillSource.y, contacts: chillContacts, scale: 1 + tw.level * .12 });
          Sfx.play('chime', tw.tid, { gain: Math.min(1, 0.6 + hitAny * 0.14),
                                      rate: 1 + Math.min(4, hitAny) * 0.05, pri: 1 });
        }
        tw.cd = hitAny ? 1 / lv.rate : 0.1;
        continue;
      }
      var mDmg = (this.mods.dmgMul || 1) * (tw._manned ? 1.3 : 1) * (1 + (tw._auraDmg || 0));
      var target = this._pickTarget(pad, machineReach(tt,lv,this.mods), tt.hitsAir, tt.airBonus, tw.targeting | 0,
                                    this.rivalSide ? (tw.ln | 0) : -1);
      if (!target) { tw.cd = 0.1; continue; }
      (this._r3dAim = this._r3dAim || {})[tw.tid] = { x: target.px, y: target.py };
      tw._aimX = target.px; tw._aimY = target.py; this._rememberAim(tw,target);
      tw.cd = 1 / lv.rate;
      var tp = { x: target.px, y: target.py };
      var mz0 = this._muzzleOf(tw, tp.x, tp.y);
      if (tw.type === 'mimic') {
        tw.shotT = 0;
        var bitePoint = this._enemyImpactPoint(target), biteSource = this._machineAttackSource(tw, tp.x);
        this._damage(target, lv.dmg * mDmg, { kind: 'melee', tower: tw });
        if (lv.special === 'rend') { target.bleedT = lv.rendDur; target.bleedDps = lv.rendDps; }
        if (lv.special === 'coinback' && target.hp > 0 && target.stolen > 0 && target.shaken < lv.coinCap) {
          target.stolen--; target.shaken++;
          if (this.rivalSide && (tw.own | 0) === 1) this.rivalHoard++; else this.hoard++;
          this.fxQueue.push({ k: 'recover', x: tp.x, y: tp.y, n: 1, ln: target.ln | 0 });
        }
        this.fxQueue.push({ k: 'bite', x: tp.x, y: tp.y, attack: 'bite',
          sx: biteSource.x, sy: biteSource.y, contacts: [bitePoint], scale: 1 + tw.level * .12 });
        if (lv.special === 'rend') {
          this.fxQueue.push({ k: 'grind', x: tp.x, y: tp.y, bodyX: bitePoint.x, bodyY: bitePoint.y });
          Sfx.play('grind', tw.tid, { pri: 1 });
        } else {
          Sfx.play('bite', tw.tid);
        }
      } else if (tw.type === 'brazier') {
        tw.shotT = 0;
        this.fxQueue.push({ k: 'muzzle', x: mz0.x, y: mz0.y, tx: tp.x, ty: tp.y });
        this.projectiles.push({
          kind: 'lob', x: mz0.x, y: mz0.y, sx: mz0.x, sy: mz0.y, tx: tp.x, ty: tp.y,
          t: 0, dur: 0.55, dmg: lv.dmg * mDmg, splash: lv.splash, burn: lv.burn || 0, tower: t,
          own: tw.own | 0,
          scald: lv.special === 'scald' ? lv.scaldDur : 0,
          tar: lv.special === 'tarpatch' ? { d: target.d, ln: target.ln | 0, w: lv.tarWidth, dps: lv.tarDps, dur: lv.tarDur, max: lv.maxPatches, tid: tw.tid } : null,
        });
        Sfx.play('lob', tw.tid);
      } else {
        var dmg = lv.dmg * mDmg;
        if (tw.type === 'perch' && eFly(target)) dmg *= (lv.airBonus3 || tt.airBonus || 1);
        tw.shots = (tw.shots || 0) + 1;
        var crit = lv.special === 'overwind' && tw.shots % lv.overwindEvery === 0;
        if (crit) dmg *= lv.overwindMul;
        if (lv.special === 'lockramp') {
          if (tw.lockId === target.id) tw.ramp = Math.min(lv.rampMax, (tw.ramp || 0) + lv.rampAdd);
          else { tw.lockId = target.id; tw.ramp = 0; }
          dmg += tw.ramp;
        }
        tw.shotT = 0;
        var firedBolt = {
          kind: 'bolt', x: mz0.x, y: mz0.y, target: target.id, spd: 340,
          dmg: dmg, crit: crit, hops: lv.pierce || 0,
          shieldbreak: lv.special === 'shieldbreak',
          net: lv.special === 'downdraft' ? lv.groundDur : 0, tower: t,
        };
        this.projectiles.push(firedBolt);
        var shotMouth = this._registerShotVisual(firedBolt,tw,target,mz0);
        this.fxQueue.push({ k: 'snap', x: shotMouth.x, y: shotMouth.y, tx: this._enemyImpactPoint(target).x, ty: this._enemyImpactPoint(target).y, stone:tw.type==='perch' });
        Sfx.play(tw.type === 'perch' ? 'stone' : 'bow', tw.tid);
      }
    }

    for (var p = this.projectiles.length - 1; p >= 0; p--) {
      var pr = this.projectiles[p];
      var visualFlight=SHOT_VISUALS.get(pr);
      if(visualFlight){var fvx=pr.x-visualFlight.lastX,fvy=pr.y-visualFlight.lastY;visualFlight.travel+=Math.sqrt(fvx*fvx+fvy*fvy);visualFlight.lastX=pr.x;visualFlight.lastY=pr.y;}
      if (pr.kind === 'lob') {
        pr.t += STEP;
        var a = Math.min(1, pr.t / pr.dur);
        pr.x = pr.sx + (pr.tx - pr.sx) * a;
        pr.y = pr.sy + (pr.ty - pr.sy) * a - Math.sin(a * Math.PI) * 60;
        if (a >= 1) {
          this.projectiles.splice(p, 1);
          this.fxQueue.push({ k: 'boom', x: pr.tx, y: pr.ty, r: pr.splash });
          if (pr.tar) {
            var mine = [];
            for (var tf = 0; tf < this.tar.length; tf++) if (this.tar[tf].tid === pr.tar.tid) mine.push(tf);
            if (mine.length >= pr.tar.max) this.tar.splice(mine[0], 1);
            this.tar.push({ d: pr.tar.d, ln: pr.tar.ln | 0, w: pr.tar.w, dps: pr.tar.dps, until: this.worldT + pr.tar.dur, tid: pr.tar.tid });
          }
          var caught = 0;
          for (var b = this.enemies.length - 1; b >= 0; b--) {
            var be = this.enemies[b];
            if (eFly(be) || be.hp <= 0) continue;
            if (!this._sameSide(be.ln, pr.own)) continue;
            var bdx = be.px - pr.tx, bdy = be.py - pr.ty;
            if (bdx * bdx + bdy * bdy <= pr.splash * pr.splash) {
              this._damage(be, pr.dmg, { kind: 'splash', tower: this.towers[pr.tower] });
              if (pr.burn) { be.burnT = 3; be.burnDps = Math.max(be.burnDps, pr.burn); }
              if (pr.scald) be.scaldT = pr.scald;
              caught++;
            }
          }
          Sfx.play('fwoomph', pr.tower, { gain: Math.min(1, 0.55 + caught * 0.15), pri: 1 });
        }
      } else if (pr.kind === 'fire') {
        var ft = null;
        for (var fq = 0; fq < this.enemies.length; fq++) if (this.enemies[fq].id === pr.target) { ft = this.enemies[fq]; break; }
        if (!ft) { this.projectiles.splice(p, 1); continue; }
        var fdx = ft.px - pr.x, fdy = ft.py - pr.y;
        var fdist = Math.sqrt(fdx * fdx + fdy * fdy);
        if (fdist < 11) {
          var fireBody=this._enemyImpactPoint(ft);
          this._damage(ft, pr.dmg, { kind: 'hero' });
          this.fxQueue.push({ k: 'fireburst', x: fireBody.x, y: fireBody.y });
          Sfx.play('fireimp', pr.target, { pri: 1 });
          this.projectiles.splice(p, 1);
        } else {
          pr.dx = fdx / fdist; pr.dy = fdy / fdist;
          pr.x += pr.dx * pr.spd * STEP;
          pr.y += pr.dy * pr.spd * STEP;
        }
      } else {
        var tgt = null;
        for (var q = 0; q < this.enemies.length; q++) if (this.enemies[q].id === pr.target) { tgt = this.enemies[q]; break; }
        if (!tgt) { this.projectiles.splice(p, 1); continue; }
        var gp = { x: tgt.px, y: tgt.py };
        var pdx = gp.x - pr.x, pdy = gp.y - pr.y;
        var dist = Math.sqrt(pdx * pdx + pdy * pdy);
        if (dist < 10) {
          var impactBody=this._enemyImpactPoint(tgt);
          this._damage(tgt, pr.dmg, { kind: 'bolt', tower: this.towers[pr.tower], shieldbreak: pr.shieldbreak });
          Sfx.play(pr.crit ? 'crunch' : 'thud', pr.target, { pri: 1 });
          this.fxQueue.push({ k: 'hit', x: impactBody.x, y: impactBody.y, c: pr.crit ? '#ff9a3c' : '#ffd75e',
                              dx: pr.dx || 0, dy: pr.dy || 0, big: pr.crit ? 1 : 0 });
          if (pr.crit) this.fxQueue.push({ k: 'float', x: gp.x, y: gp.y - 14, txt: 'OVERWOUND!', c: '#ff9a3c' });
          if (pr.net && tgt.flyer && !(tgt.groundedT > 0) && tgt.hp > 0) {
            tgt.groundedT = pr.net;
            this.fxQueue.push({ k: 'float', x: gp.x, y: gp.y - 24, txt: 'netted!', c: '#a8e6ff' });
          }
          if (pr.hops > 0) {
            var nxt = this._nextBehind(tgt);
            if (nxt) { pr.target = nxt.id; pr.hops--; pr.dmg = Math.round(pr.dmg * 0.6) || 1;
              var hopVisual=SHOT_VISUALS.get(pr);if(hopVisual){hopVisual.source=impactBody;hopVisual.travel=0;hopVisual.lastX=pr.x;hopVisual.lastY=pr.y;}
              continue; }
          }
          this.projectiles.splice(p, 1);
        } else {
          pr.dx = pdx / dist; pr.dy = pdy / dist;
          pr.x += pr.dx * pr.spd * STEP;
          pr.y += pr.dy * pr.spd * STEP;
        }
      }
    }

    var h = this.hero;
    if (h.manTid >= 0) {
      var mtw = this._towerByTid(h.manTid);
      if (!mtw) { h.manTid = -1; h.manned = false; }
      else { h.tx = mtw.x; h.ty = mtw.y - 6; }
    }
    var hdx = h.tx - h.x, hdy = h.ty - h.y;
    var hd = Math.sqrt(hdx * hdx + hdy * hdy);
    if (h.downT <= 0 && hd > 2) { h.x += hdx / hd * Math.min(h.spd * STEP, hd); h.y += hdy / hd * Math.min(h.spd * STEP, hd); }
    if (h.downT <= 0 && Math.abs(hdx) > 0.5) h.face = hdx > 0 ? 1 : -1;
    var wasManned = h.manned;
    h.manned = h.manTid >= 0 && hd <= 3;
    if (h.manned && !wasManned) {
      var mp2 = this._towerByTid(h.manTid);
      if (mp2) {
        this.fxQueue.push({ k: 'float', x: mp2.x, y: mp2.y - 54, txt: 'Wick on duty', c: '#ffcf6a' });
        this.fxQueue.push({ k: 'place', x: mp2.x, y: mp2.y });
      }
    }
    h.cd -= STEP; h.breathCd -= STEP;
    if (h.tollCd > 0) h.tollCd -= STEP;

    if (h.downT > 0) {
      h.castBreath = false;
      h.downT -= STEP;
      h.manTid = -1; h.manned = false;
      if (h.downT <= 0) {
        var rs = MAP.heroStart || { x: 210, y: 470 };
        h.x = h.tx = rs.x; h.y = h.ty = rs.y;
        h.hp = h.maxHp; h.safeT = 0;
        this.fxQueue.push({ k: 'float', x: h.x, y: h.y - 44, txt: 'WICK IS BACK', c: '#9ef58f' });
      }
      return;
    }

    var contact2 = CFG.heroContact * CFG.heroContact;
    var toll2 = CFG.tollRange * CFG.tollRange;
    var taking = 0, nearAny = false, strongest = null, strength = 0;
    for (var hz = 0; hz < this.enemies.length; hz++) {
      var hz_e = this.enemies[hz];
      if (hz_e.hp <= 0) continue;
      if (!this._sameSide(hz_e.ln, 0)) continue;
      var hzx = hz_e.px - h.x, hzy = hz_e.py - h.y, hz2 = hzx * hzx + hzy * hzy;
      if (hz2 > 3600) continue;
      nearAny = true;
      if (hz_e.fleeing) {
        if (hz_e.tollT > 0) hz_e.tollT -= STEP;
        if (hz2 <= toll2 && (hz_e.tollT || 0) <= 0 && hz_e.stolen > 0) {
          hz_e.stolen--;
          this.hoard++;
          this.tollRecovered++;
          hz_e.tollT = CFG.tollEvery;
          this.fxQueue.push({ k: 'recover', x: hz_e.px, y: hz_e.py, n: 1 });
          Sfx.play('recover');
        }
      } else if (hz2 <= contact2) {
        var hzBase = ENEMY_TYPES[hz_e.type];
        var hitRate = CFG.heroDpsTaken * (hzBase.hp > 500 ? 4 : hzBase.armor ? 1.8 : 1);
        taking += hitRate;
        if (hitRate > strength) { strongest = hz_e; strength = hitRate; }
      }
    }
    if (taking > 0) {
      h.hp -= taking * STEP;
      h.safeT = 0;
      if (h.hp > 0) this._wickContact(strongest);
      if (h.hp <= 0) {
        h.hp = 0;
        h.downT = CFG.heroDownTime;
        h.tx=h.x;h.ty=h.y;
        h.castBreath = false;
        h.manTid = -1; h.manned = false;
        this.fxQueue.push({ k: 'herodown', x: h.x, y: h.y });
        Sfx.play('herodown', undefined, { pri: 2 });
        return;
      }
    } else if (!nearAny) {
      h.safeT += STEP;
      if (h.safeT >= CFG.heroSafeAfter) h.hp = Math.min(h.maxHp, h.hp + CFG.heroRegen * STEP);
    }

    var inR = [];
    for (var e2 = 0; e2 < this.enemies.length; e2++) {
      var en2 = this.enemies[e2];
      if (en2.hp <= 0) continue;
      if (!this._sameSide(en2.ln, 0)) continue;
      var ndx = en2.px - h.x, ndy = en2.py - h.y;
      if (ndx * ndx + ndy * ndy <= h.range * h.range) inR.push(en2);
    }
    if (h.castBreath && this.mods.breathOff) h.castBreath = false;
    if (h.castBreath) {
      h.castBreath = false;
      if (h.breathCd <= 0 && inR.length) {
        h.breathCd = this.mods.breathCd || 14;
        for (var br = inR.length - 1; br >= 0; br--) this._damage(inR[br], 26, { kind: 'breath' });
        this.fxQueue.push({ k: 'breath', x: h.x, y: h.y, r: h.range, tx: inR[0].px, ty: inR[0].py });
        Sfx.play('breath');
      } else if (h.breathCd <= 0) {
        this.fxQueue.push({ k: 'float', x: h.x, y: h.y - 40, txt: 'no raiders in reach', c: '#c9b8ff' });
      }
    }
    if (h.cd <= 0 && inR.length) {
      var pick = inR[0];
      for (var pk = 1; pk < inR.length; pk++) if (inR[pk].d > pick.d) pick = inR[pk];
      h.cd = 1 / h.rate;
      if (Math.abs(h.tx - h.x) <= 0.5 && !h.manned) {
        h.face = (pick.px - h.x) >= 0 ? 1 : -1;
      }
      var fmz = this._muzzle(false);
      var fireShot={kind:'fire',x:fmz.x,y:fmz.y,target:pick.id,spd:300,dmg:h.dmg,hero:true};
      this.projectiles.push(fireShot);
      SHOT_VISUALS.set(fireShot,{type:'fire',source:fmz,travel:0,lastX:fmz.x,lastY:fmz.y});
      this.fxQueue.push({ k: 'muzzle', x: fmz.x, y: fmz.y, tx: pick.px, ty: pick.py, hero: true });
      Sfx.play('flame');
    }

    if (this.waveActive && !this.spawnQueue.length && !this.enemies.length) {
      this.waveActive = false;
      this._bossWave = false;
      this._mClear = true;
      this.menu = null;
      this.wave++;
      var minted = 0, rMinted = 0;
      for (var pz = 0; pz < this.towers.length; pz++) {
        var pt2 = this.towers[pz];
        if (pt2.type !== 'press') continue;
        var pr2 = lvlRow(pt2);
        if (!pr2.waveGold || pt2.jamT > 0) continue;
        var pMan = this._mannedTid(pt2.own) === pt2.tid;
        var pay = Math.round(pr2.waveGold * (pMan ? (TOWER_TYPES.press.mannedGold || 1) : 1));
        if (this.rivalSide && (pt2.own | 0) === 1) { rMinted += pay; continue; }
        minted += pay;
        this.fxQueue.push({ k: 'float', x: pt2.x, y: pt2.y - 40, txt: '+' + pay + 'g', c: '#ffd75e' });
      }
      if (rMinted) this.rivalGold += Math.round(rMinted * (this.rivalPurse || 1));
      if (minted) { this.gold += minted; Sfx.play('coin'); }
      var clean = this._waveStartHoard !== undefined && this.hoard >= this._waveStartHoard;
      this.fxQueue.push({ k: 'float', x: WORLD_W / 2, y: 300,
                          txt: clean ? 'WAVE ' + this.wave + ' — NOT A COIN!' : 'Wave ' + this.wave + ' held!',
                          c: clean ? '#ffd75e' : '#9ef58f' });
      this.fxQueue.push({ k: 'pulse', x: WORLD_W / 2, y: 330, r: clean ? 118 : 84, n: 1 });
      if (clean) this.shake = Math.min(1, this.shake + 0.12);
      Sfx.play(clean ? 'clear' : 'wave');
      if (this.mode === 'duel' && this.rival) {
        var rh = Math.round(this.rivalHoard);
        if (rh !== null) {
          this.rivalPrev = (this._waveStartRivalHoard === undefined)
            ? this.rivalHoard : this._waveStartRivalHoard;
          this.rivalHoard = rh;
          this.rivalDrop = Math.max(0, Math.round(this.rivalPrev) - rh);
          this.rivalStepT = this.worldT;
          if (this.rivalDrop > 0) {
            this.fxQueue.push({ k: 'float', x: WORLD_W / 2, y: 336,
                                txt: this.rival.name + ' lost ' + this.rivalDrop, c: '#ff9a6a' });
          } else {
            this.fxQueue.push({ k: 'float', x: WORLD_W / 2, y: 336,
                                txt: this.rival.name + ' held clean', c: '#a8e6ff' });
          }
        }
        if (this.rivalHoard <= 0) { this._gameOver(true); return; }
      }
      if (this.wave >= this.totalWaves()) {
        if (this.mode === 'duel') { this._gameOver(this.hoard >= this.rivalHoard); return; }
        this._gameOver(true); return;
      }
      this.countdown = CFG.waveCountdown;
    }
  };

  var AIM_MODES = ['FIRST', 'STRONG', 'LAST', 'HEXER'];
  Game.prototype._pickTarget = function (pad, range, hitsAir, airBonus, mode, padLane) {
    padLane = (padLane === undefined) ? -1 : padLane;
    var best = null, bestKey = -Infinity;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.hp <= 0) continue;
      if (eFly(e) && !hitsAir) continue;
      if (padLane >= 0 && (e.ln | 0) !== padLane) continue;
      var dx = e.px - pad.x, dy = e.py - pad.y;
      if (dx * dx + dy * dy > range * range) continue;
      var metric;
      if (e.fleeing) metric = -e.d;
      else if (mode === 1) metric = e.hp * 0.001;
      else if (mode === 2) metric = -e.d;
      else metric = e.d - laneLen(e.ln);
      var hexPref = (mode === 3 && ENEMY_TYPES[e.type].heals) ? 7e5 : 0;
      var key = (e.fleeing ? 1e6 : 0) + hexPref
              + (eFly(e) && airBonus ? 5e5 : 0) + metric - e.id * 1e-7;
      if (key > bestKey) { bestKey = key; best = e; }
    }
    return best;
  };
  Game.prototype._nextBehind = function (tgt) {
    var best = null;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e === tgt || e.hp <= 0 || eFly(e)) continue;
      if ((e.ln | 0) !== (tgt.ln | 0)) continue;
      if (e.d < tgt.d && (!best || e.d > best.d)) best = e;
    }
    return best;
  };
  Game.prototype._nearestOther = function (p, tgt, r) {
    var best = null, bd = r * r;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e === tgt || e.hp <= 0) continue;
      var dx = e.px - p.x, dy = e.py - p.y, dd = dx * dx + dy * dy;
      if (dd < bd) { bd = dd; best = e; }
    }
    return best;
  };
  Game.prototype._damage = function (e, dmg, opts) {
    opts = opts || {};
    var base = ENEMY_TYPES[e.type];
    if (base.pavise && opts.kind === 'bolt' && !e.shieldBroken) {
      if (opts.shieldbreak) {
        e.shieldBroken = true;
        var sbp = pathPointAt(e.d, e.ln);
        this.fxQueue.push({ k: 'float', x: sbp.x, y: sbp.y - 16, txt: 'shield broken!', c: '#c9d2dd' });
        Sfx.play('popWood', e.id, { rate: 0.78, pri: 2 });
      }
      else { dmg *= 0.5; Sfx.play('clang', e.id); }
    }
    if (e.brittleT > 0) dmg *= e.brittleMul;
    if (base.armor && opts.kind !== 'breath' && opts.kind !== 'magic') {
      var raw = dmg;
      dmg = Math.max(1, dmg - base.armor);
      if (raw - dmg >= 2) Sfx.play('shave', e.id, { gain: 0.75, pri: 1 });
    }
    e.hp -= dmg;
    e.flashT = Math.max(e.flashT, 0.07);
    if (e.hp <= 0 && !e._counted) {
      e._counted = true;
      var idx = this.enemies.indexOf(e);
      if (idx >= 0) this._killEnemy(idx, false);
    }
  };
  Game.prototype._killEnemy = function (i, greed) {
    var e = this.enemies[i];
    var base = ENEMY_TYPES[e.type];
    var bMul = this.mods.bountyMul != null ? this.mods.bountyMul : 1;
    var bounty = Math.round((greed ? base.bounty * 1.5 : base.bounty) * bMul);
    var kSide = this.rivalSide ? (e.ln | 0) : 0;
    for (var kp = 0; kp < this.towers.length; kp++) {
      var kt = this.towers[kp];
      if (kt.jamT > 0 || !this._sameSide(kt.own, kSide)) continue;
      if (kt.level >= 2 && kt.type === 'press') {
        var kr = lvlRow(kt);
        if (kr.killGold) {
          var kMan = this._mannedTid(kt.own) === kt.tid;
          bounty += Math.round(kr.killGold * (kMan ? (TOWER_TYPES.press.mannedGold || 1) : 1));
        }
      }
    }
    if (this.rivalSide && (e.ln | 0) === 1) {
      this.rivalGold += Math.round(bounty * (this.rivalPurse || 1));
    } else this.gold += bounty;
    if (this._sameSide(e.ln, 0)) this.kills++;
    var p = { x: e.px, y: e.py };
    if (e.stolen > 0) {
      if (this.rivalSide && (e.ln | 0) === 1) this.rivalHoard += e.stolen;
      else this.hoard += e.stolen;
      this.fxQueue.push({ k: 'recover', x: p.x, y: p.y, n: e.stolen, ln: e.ln | 0 });
      Sfx.play('recover');
    }
    if (base.splitInto && !e.summoned) {
      var sb = ENEMY_TYPES[base.splitInto];
      for (var sp2 = 0; sp2 < base.splitCount; sp2++) {
        this.enemies.push({
          id: this.nextId++, type: base.splitInto, ln: e.ln | 0,
          d: Math.max(0, Math.min(laneLen(e.ln) - 1, e.d + (sp2 ? 9 : -9))),
          hp: Math.round(sb.hp * base.splitHp), maxHp: Math.round(sb.hp * base.splitHp),
          spd: sb.spd, slowT: 0, slowF: 1, burnT: 0, burnDps: 0, bleedT: 0, bleedDps: 0,
          scaldT: 0, brittleT: 0, brittleMul: 1, deepT: 0, groundedT: 0, shaken: 0, sapT: 0,
          blinkT: 0, healT: 1, grabT: 0, auraF: 1,
          stolen: 0, fleeing: e.fleeing, flyer: false, summoned: true, shieldBroken: false,
          flashT: 0, px: e.px, py: e.py,
        });
      }
      this.fxQueue.push({ k: 'float', x: p.x, y: p.y - 30, txt: 'IT SPLITS!', c: '#a8e6ff' });
      this.fxQueue.push({ k: 'boom', x: p.x, y: p.y, r: 26 });
      Sfx.play('split');
    }
    if (e.type === 'boss') {
      this.hitstopT = 0.12;
      this.fxQueue.push({ k: 'float', x: p.x, y: p.y - 40, txt: 'THE KING FALLS!', c: '#ffd75e' });
      this.fxQueue.push({ k: 'pulse', x: p.x, y: p.y, r: 150, n: 1 });
      for (var bd = 0; bd < 3; bd++) {
        this.fxQueue.push({ k: 'boom', x: p.x + (bd - 1) * 26, y: p.y + (bd % 2 ? 14 : -10), r: 54 });
      }
    }
    this.fxQueue.push({ k: 'death', x: p.x, y: p.y, g: bounty, boss: e.type === 'boss', ln: e.ln | 0 });
    Sfx.kill(e.type, e.maxHp || ENEMY_TYPES[e.type].hp, e.id);
    this.husks.push({ e: e, x: p.x, y: p.y, t: HUSK_T, T: HUSK_T });
    this.enemies.splice(i, 1);
  };
  Game.prototype._saveResult = function () {
    var saved = Save.write();
    if (this.mode === 'campaign' && this._ownsCheckpoint && !Save.unread && !Save.changed() && (saved || !this.result.won)) {
      CampaignCheckpoint.clear();
      this._ownsCheckpoint = false;
    }
    return saved;
  };
  Game.prototype._gameOver = function (won) {
    if (this.mode === 'friends') { Friends.finish(this,won); return; }
    this._buildPointer = this._buildDrag = null;
    if (this.isRival) { this.state = won ? 'won' : 'lost'; return; }
    this.state = won ? 'won' : 'lost';
    this._bossWave = false;
    this._mCue = won ? { name: 'win' } : { name: 'lose', stop: true };
    this.menu = null; this.infoCard = null; this._introQueue = [];
    this.floats.length = 0;
    this.resultLockT = 0.8;
    this._resultT = 0;
    var stars = this.stolenLost <= 5 ? 3 : this.stolenLost <= 28 ? 2 : 1;
    var leakRows = [];
    for (var lt in this.leaks) if (this.leaks[lt].coins > 0) leakRows.push({ type: lt, coins: this.leaks[lt].coins,
                                               runs: this.leaks[lt].runs, wave: this.leaks[lt].firstWave });
    leakRows.sort(function (a, b) { return b.coins - a.coins || a.wave - b.wave; });
    var inSacks = 0;
    for (var sk2 = 0; sk2 < this.enemies.length; sk2++) {
      var ske = this.enemies[sk2];
      if (ske.stolen > 0 && this._sameSide(ske.ln, 0)) inSacks += ske.stolen;
    }
    this.result = { won: won, stars: stars, hoard: this.hoard, lost: this.stolenLost, kills: this.kills, wave: this.wave,
                    inSacks: inSacks, leaks: leakRows, toll: this.tollRecovered,
                    trial: this.trial ? TRIALS[this.trial].name : null,
                    rival: this.rival ? this.rival.name : null,
                    rivalHoard: this.rival ? this.rivalHoard : null,
                    margin: this.rival ? (this.hoard - this.rivalHoard) : null,
                    knockout: this.rival ? (this.rivalHoard <= 0 || this.hoard <= 0) : false };
    var marksEarned = 0;
    if (this.mode === 'duel' && won && this.rival) {
      var prevD = Save.data.duels[this.rival.id];
      var mgn = Math.max(0, this.hoard - this.rivalHoard);
      if (!prevD || !prevD.w) marksEarned += MARK_AWARDS.rivalFirst;
      if (!prevD || !prevD.w || mgn > (prevD.m | 0)) Save.data.duels[this.rival.id] = { w: 1, m: mgn };
    }
    if (this.mode === 'campaign' && won && stars > Save.data.stars[this.levelIdx]) {
      marksEarned += MARK_AWARDS.starFirst * (stars - (Save.data.stars[this.levelIdx] | 0));
      Save.data.stars[this.levelIdx] = stars;
    }
    if (this.mode === 'campaign' && won && this.trial) {
      if (!Save.data.trials[this.levelIdx]) Save.data.trials[this.levelIdx] = {};
      if (!Save.data.trials[this.levelIdx][this.trial]) marksEarned += MARK_AWARDS.trialBadge;
      Save.data.trials[this.levelIdx][this.trial] = 1;
    }
    if (this.mode === 'daily') {
      var today2 = dayNumber();
      this.result.previousBest = Save.data.dailyBestWave;
      if (Save.data.daily.day !== today2) Save.data.daily = { day: today2, best: 0 };

      var sKey = String(this.seed >>> 0);
      var paidTo = Save.dailyPaidFor(sKey);
      if (this.wave > paidTo) {
        marksEarned += MARK_AWARDS.dailyWave * (this.wave - paidTo);
        Save.setDailyPaid(sKey, this.wave);
      }
      if (this.seed === dailySeed() && this.wave > Save.data.daily.best) Save.data.daily.best = this.wave;
      if (this.wave > Save.data.dailyBestWave) Save.data.dailyBestWave = this.wave;
      this.result.bestWave = Save.data.dailyBestWave;
      this.result.siegeBest = Save.data.daily.best;
    }
    if (marksEarned > 0) Save.addMarks(marksEarned);
    this.result.marks = marksEarned;
    if (marksEarned > 0) this.resultLockT = RESULT_MARKS_FULL;
    this._savePrompt = !this._saveResult();
    if (this._savePrompt) this._settledFor = this.result;
    else if (heldWell(this.result)) KeepLedger.held();
    this._lbJoined = false; this._lbAsk = null;
    if (this.mode === 'daily' && Lb.on()) {
      var self = this;
      this.lbRows = 'loading';
      this.lbQueued = Lb.finishRun(this.wave, this.kills, this.seed, function () {
        Lb.top(10, function (rows) { self.lbRows = rows || 'error'; });
      });
    } else { this.lbRows = null; this.lbQueued = false; }
    Sfx.play(won ? 'win' : 'lose');
  };

  Game.prototype._breathStatus = function () {
    var h=this.hero, n=0, foes=0, seconds=0, kind, line;
    if(h.downT>0){kind='recovering';seconds=Math.ceil(h.downT);line='Recovering '+seconds+'s';}
    else if(h.breathCd>0){kind='cooling';seconds=Math.ceil(h.breathCd);line='Ready in '+seconds+'s';}
    else{
      for(var i=0;i<this.enemies.length;i++){var e=this.enemies[i],dx=e.px-h.x,dy=e.py-h.y;
        if(e.hp>0&&this._sameSide(e.ln,0)){foes++;if(dx*dx+dy*dy<=h.range*h.range)n++;}}
      kind=n?'ready':'empty';line=n?n+' in reach':foes?'Move closer':'No raiders';
    }
    var ready=kind==='ready'||kind==='empty';
    return {kind:kind,line:line,count:n,foes:foes,seconds:seconds,ready:ready,canCast:kind==='ready',
      fraction:ready?1:kind==='recovering'?clamp(1-h.downT/CFG.heroDownTime,0,1):clamp(1-h.breathCd/(this.mods.breathCd||14),0,1),
      label:'Use Wick’s breath. '+(kind==='ready'?'Ready. '+n+' nearby '+(n===1?'enemy.':'enemies.'):kind==='empty'?foes?'Ready, but no enemies nearby. Move Wick closer.':'Ready. No raiders on your road.':kind==='recovering'?'Wick recovers in '+seconds+(seconds===1?' second.':' seconds.'):'Ready in '+seconds+(seconds===1?' second.':' seconds.'))+' Burns nearby enemies through armor.'};
  };
  Game.prototype._requestBreath = function () {
    if (this.mods.breathOff) return;
    var h = this.hero;
    if (h.downT > 0 || h.breathCd > 0) {
      h.castBreath = false;
      this.fxQueue.push({k:'float',x:h.x,y:h.y-40,
        txt:h.downT > 0 ? 'Wick recovers in '+Math.ceil(h.downT)+'s' : Math.ceil(h.breathCd)+'s until the flame',
        c:'#e7c7a8'});
    } else h.castBreath = true;
  };

  Game.prototype._selectMachine = function (index) {
    if(index<0||index>=this._shelf().length)return;
    this.shopPick=this.shopPick===index?-1:index;
    var Gd=this._hudGeom();for(var di=0;di<Gd.dock.length;di++)if(Gd.dock[di].index===index){this.shopPage=Math.floor(di/Gd.shopPerPage);break;}
    this.shopOpen=false;this.placeHint=null;
    Sfx.play('latch');
  };

  Game.prototype._handleTap = function (tap) {
    if (!this.isRival && PlayerGuide.isOpen()) return;
    if(tap.intent){
      if(this.state==='playing'&&!this.menu){
        if(tap.intent==='build')this._selectMachine(tap.x|0);
        else if(tap.intent==='floorSite'){
          var sites=this._floorSites(),site=tap.machine;
          if(site&&sites&&sites.some(function(a){return a.id===site.id&&a.x===site.x&&a.y===site.y&&a.price===site.price;}))
            this._placeMachineAt(site.id,tap);
        }
        else if(tap.intent==='padSite'){
          var padOrder=tap.machine;
          if(!padOrder||this._buildDrag||this._shelf()[this.shopPick]!==padOrder.id||
             MAP.pads[padOrder.index]!==padOrder.pad)return;
          var still=this._placementQuote(padOrder.id,padOrder.pad);
          if(!still.why&&still.pad&&still.price===padOrder.price&&
             still.x===padOrder.pad.x&&still.y===padOrder.pad.y)this._placeMachineAt(padOrder.id,padOrder.pad);
        }
        else if(tap.intent==='drop' && this._shelf().indexOf(tap.machine)>=0)
          this._placeMachineAt(tap.machine,tap);
        else if(tap.intent==='shop'){var Gs=this._hudGeom();this.shopPage=(Gs.shopPage+1)%Gs.shopPages;}
        else if(this.shopPick<0){
          if(tap.intent==='intercept'){
            if(!this.waveActive || tap.x!==this.wave || this._buildDrag || this.shopOpen)return;
            var plan=this._battleIntel().intercept;
            if(plan && plan.target && plan.target===tap.machine)this._moveWickTo(plan.point);
          }
          else if(tap.intent==='repair'){
            if(!this.waveActive || this._buildDrag || this.shopOpen)return;
            var repair=this._battleIntel().repair;
            if(repair && repair.target && repair.target===tap.machine)this._sendWick(repair.target);
          }
          else if(tap.intent==='wave')this.startWave();
          else if(tap.intent==='breath')this._requestBreath();
          else if(tap.intent==='move')this._moveWickTo(tap);
        }
      }
      return;
    }
    var w = tap;
    var wl = { x: tap.x, y: tap.y, vx: tap.vx, vy: tap.vy };
    if (R3D.on && R3D.ready && this.state === 'playing' && tap.vx !== undefined) {
      var w3 = R3D.pick(tap.vx, tap.vy, this);
      if (w3) w = { x: w3.x, y: w3.y, vx: tap.vx, vy: tap.vy };
    }
    var v = this.view;
    var vx = w.vx !== undefined ? w.vx : w.x + v.ox;
    var vy = w.vy !== undefined ? w.vy : w.y + v.oy;

    if (this.state === 'playing' && this.menu) {
      this._handleMachineMenuTap(wl); return;
    }
    if (this._enemyIntroVisible()) {
      var ic = this._hudGeom().introCard;
      if (vy > ic.y && vy < ic.y + ic.h && vx > ic.x && vx < ic.x + ic.w) { this._finishEnemyIntro(); return; }
    }
    if (this.state === 'playing') {
      var G = this._hudGeom();
      if (vy >= G.btnY && vy <= G.btnY + G.buttonH) {
        if (vx >= G.spd && vx <= G.spd + G.buttonW) { this.speed = this.speed === 1 ? 2 : 1; return; }
        if (vx >= G.pause && vx <= G.pause + G.buttonW) { this.setPaused(true); return; }
        if (G.mute!==null && vx >= G.mute && vx <= G.mute + G.buttonW) { Sfx.toggle(); return; }
      }
      function inside(r){return r&&vx>=r.x&&vx<=r.x+r.w&&vy>=r.y&&vy<=r.y+r.h;}
      var underCard=this.shopPick<0?this._towerHitAt(wl):-1;
      var bGhost=this._cardOverMachine(G.breathRect),sGhost=this._cardOverMachine(G.startRect);
      if(this.shopPick<0&&!(bGhost&&underCard>=0)&&inside(G.breathRect)){
        if(!this.waveActive){PlayerGuide.open('forecast');return;}
        if(!this.mods.breathOff){this._requestBreath();return;}
      }
      if(this.shopPick<0&&!(sGhost&&underCard>=0)&&inside(G.startRect)){if(!this.waveActive&&this.wave<this.totalWaves())this.startWave();return;}
      if(inside(G.commandRow)){
        if(inside(G.pager)){this.shopPage=(G.shopPage+1)%G.shopPages;Sfx.play('leaf',undefined,{rate:this.shopPage?1:.77});return;}
        for(var sc=0;sc<G.chips.length;sc++){var chipHit=G.chips[sc];if(!inside(chipHit))continue;
          if(chipHit.locked){this.fxQueue.push({k:'float',x:chipHit.x+chipHit.w/2-v.ox,y:chipHit.y-10/v.scale-v.oy,txt:'Earn '+unlockStars(chipHit.stars)+' to unlock '+TOWER_TYPES[chipHit.id].short,c:'#e7c7a8'});Sfx.play('sell');}
          else this._selectMachine(chipHit.index);
          return;}
        return;
      }
      if(this.shopPick>=0&&inside(G.buildCancel)){this.shopPick=-1;this.shopOpen=false;this.placeHint=null;return;}
      if(this.shopPick>=0&&inside(G.buildInfo))return;
      if(this.shopOpen&&vx>=G.barX&&vx<=G.barX+G.barW&&vy>=G.infoY&&vy<=G.infoY+88)return;
    }

    if (this._lbAsk && (this.state === 'menu' || this.state === 'won' || this.state === 'lost')) {
      if (this._lbAskT > 0) return;
      var AK = lbAskGeom(this.view, this._lbAsk);
      var askYes = hit(w, AK.yes), askNo = hit(w, AK.no);
      if (askYes || askNo) {
        var askFrom = this._lbAsk;
        this._lbAsk = null;
        Lb.setConsent(askYes);
        Sfx.play('upg');
        if (askFrom === 'daily') { this.reset(dailySeed(), 'daily'); this.state = 'playing'; return; }
        if (askYes) {
          var sj = this;
          this._lbJoined = true; this.lbQueued = false; this.lbRows = 'loading';
          Lb.top(10, function (rows) { sj.lbRows = rows || 'error'; });
        }
        return;
      }
      var cd = AK.card;
      if (w.x >= cd.x && w.x <= cd.x + cd.w && w.y >= cd.y && w.y <= cd.y + cd.h) return;
      this._lbAsk = null;
      return;
    }
    if (this.state === 'menu') {
      var TG = this._titleGeom();
      var nRows = Math.min(CAMPAIGN_MAPS, TG.rows.length);
      for (var lv = 0; lv < nRows; lv++) {
        if (hit(w, TG.rows[lv])) {
          if (!Save.unlocked(lv)) return;
          var checkpoint = this.campaignCheckpoint();
          if (checkpoint) { PlayerGuide.open('checkpoint', lv); return; }
          PlayerGuide.startCampaign(lv);
          return;
        }
      }
      if (hit(w, TG.daily)) {
        if (Lb.deletionState().pending && Lb.deletionState().enabled) { PlayerGuide.open('account'); return; }
        if (Lb.configured() && !Lb.consent()) { this._lbAsk = 'daily'; this._lbAskT = 0.35; return; }
        this.reset(dailySeed(), 'daily'); this.state = 'playing'; return;
      }
      if (hit(w, TG.friends)) { Friends.open(); return; }
      if (hit(w, TG.duel)) { this.state = 'duel'; return; }
      if (hit(w, TG.pills[0])) { this.state = 'forge'; return; }
      if (hit(w, TG.pills[1])) { if (Save.starsTotal() > 0) this.state = 'trials'; return; }
      if (hit(w, TG.pills[2])) { this.cavSaveError = false; this.state = 'cavern'; return; }
      if (hit(w, TG.pills[3])) { PlayerGuide.open('audio'); return; }
      for (var lgt = 0; lgt < TG.legal.length; lgt++) {
        if (hit(w, TG.legal[lgt])) { openLegal(TG.legal[lgt].key); return; }
      }
      return;
    }
    if (this.state === 'duel') {
      var DGt = duelGeom(this.view);
      for (var rq = 0; rq < RIVAL_ORDER.length; rq++) {
        var ryq = DGt.top + rq * DGt.pitch;
        if (w.y > ryq && w.y < ryq + DGt.h && w.x > DGt.x && w.x < DGt.x + DGt.w) {
          if (!rivalReady(rq)) return;
          this.reset(0, 'duel', 0, null, rq);
          this.state = 'playing'; return;
        }
      }
      if (hit(w, DGt.friends)) { Friends.open(); return; }
      if (hit(w, DGt.back)) { this.state = 'menu'; return; }
      return;
    }
    if (this.state === 'trials') {
      var TGt=trialGeom(this.view,this.trialPage),tlv=this._trialLevel();
      for(var ti=0;ti<TGt.levels.length;ti++)if(hit(w,TGt.levels[ti])){this.trialPick=ti;return;}
      if(TGt.prev&&hit(w,TGt.prev)){this.trialPage=Math.max(0,TGt.page-1);return;}
      if(TGt.next&&hit(w,TGt.next)){this.trialPage=Math.min(TGt.pages-1,TGt.page+1);return;}
      for(var tr=0;tr<TGt.rows.length;tr++)if(hit(w,TGt.rows[tr])){
        if(!(Save.data.stars[tlv]>0))return;
        var trialKey = TRIAL_ORDER[TGt.rows[tr].index];
        if (this.campaignCheckpoint()) PlayerGuide.open('checkpoint', tlv, trialKey);
        else PlayerGuide.startCampaign(tlv, trialKey);
        return;
      }
      if(hit(w,TGt.back)){this.state='menu';return;}
      return;
    }
    if (this.state === 'cavern') {
      var CG = cavernRoomGeom(this.view,this.cavSlot), ci;
      for (ci = 0; ci < SLOTS.length; ci++) {
        if (hit(w, CG.tabs[ci])) { this.cavSlot = ci; this.cavInspect = null; this.cavSaveError = false; Sfx.play('latch'); return; }
      }
      var cslot = SLOTS[this.cavSlot | 0] || SLOTS[0];
      if (hit(w, CG.action)) {
        var selected = this._cavernSelection(), owned = Save.owns(cslot.id, selected.id);
        if (Save.equipped(cslot.id).id === selected.id) return;
        if (!owned && selected.price > Save.data.marks) return;
        this.cavSaveError = !(owned ? Save.equip(cslot.id, selected.id) : Save.buy(cslot.id, selected.id, true));
        if (this.cavSaveError) {
          if (Save.changed()) PlayerGuide.open('saveChanged');
          return;
        }
        Sfx.play(owned ? 'coin' : 'upg');
        if (cslot.id === 'finish') this._warmFinish();
        return;
      }
      for (ci = 0; ci < cslot.items.length && ci < CG.cards.length; ci++) {
        if (!hit(w, CG.cards[ci])) continue;
        this.cavInspect = cslot.items[ci].id; this.cavSaveError = false; Sfx.play('latch'); return;
      }
      if (hit(w, CG.rewards)) { PlayerGuide.open('rewards'); return; }
      if (hit(w, CG.back)) { this.state = 'menu'; return; }
      return;
    }
    if (this.state === 'forge') {
      var FGt = forgeGeom(this.view);
      if (hit(w, FGt.respec)) {
        if (Save.forgeSpent()) PlayerGuide.open('forgeReset');
        return;
      }
      if (hit(w, FGt.back)) { this.state = 'menu'; return; }
      for (var fn = 0; fn < FGt.rows.length; fn++) {
        var fb = FGt.rows[fn].band;
        if (w.y > fb.hy && w.y < fb.hy + fb.hh && w.x > fb.hx && w.x < fb.hx + fb.hw) {
          var node = FORGE_NODES[fn];
          var cur = Save.data.forge[node.id] | 0;
          if (cur < node.ranks && Save.forgeAvailable() > 0) {
            var nextForge = Object.assign({}, Save.data.forge);
            nextForge[node.id] = cur + 1;
            if (!Save.setForge(nextForge)) { PlayerGuide.open('forgeFailed'); return; }
            Sfx.play('upg');
          }
          return;
        }
      }
      return;
    }
    if (this.state === 'won' || this.state === 'lost') {
      if (this.resultLockT > 0) return;
      var retry = this._lbRetryRect;
      if (retry && w.x >= retry.x && w.x <= retry.x + retry.w && w.y >= retry.y && w.y <= retry.y + retry.h) { this._retryLeaderboard(); return; }
      var lo = this._lbOptRect;
      if (lo && w.x > lo.x && w.x < lo.x + lo.w && w.y > lo.y && w.y < lo.y + lo.h) {
        if (Lb.on()) {
          Lb.setConsent(false);
          this.lbRows = null; this._lbJoined = false;
          Sfx.play('upg');
        } else { this._lbAsk = 'result'; this._lbAskT = 0.35; }
        return;
      }
      var RG = this._resultRects;
      var inRect = function (q) { return q && w.x >= q.x && w.x <= q.x + q.w && w.y >= q.y && w.y <= q.y + q.h; };
      if (RG && inRect(RG.primary)) {
        Sfx.play('upg');
        if (RG.nextLv >= 0) { this.reset(1, 'campaign', RG.nextLv); this.state = 'playing'; return; }
        if (this.mode === 'daily') { this.reset(dailySeed(), 'daily'); this.state = 'playing'; return; }
        this.reset(this.mode === 'duel' ? this.seed : 1, this.mode, this.levelIdx, this.trial,
                   this.rival ? this.rivalIdx : undefined);
        this.state = 'playing';
        return;
      }
      if (!RG || !inRect(RG.back)) return;
      this.reset(this.mode === 'daily' ? dailySeed() : 1,
                 this.mode === 'duel' ? 'campaign' : this.mode);
      this.state = 'menu';
      return;
    }
    if (this.state === 'paused') return;

    if (this.shopPick >= 0) {
      var stid = this._shelf()[this.shopPick];
      if (!stid) { this.shopPick = -1; return; }
      this._placeMachineAt(stid,w);
      return;
    }
    if (w.x < 0 || w.x > WORLD_W || w.y < 0 || w.y > FLOOR.edge) return;

    if (this.motherReady) {
      var kdx = w.x - MAP.keep.x, kdy = w.y - (MAP.keep.y - 20);
      if (kdx * kdx + kdy * kdy < 70 * 70) { this.castMother = true; return; }
    }

    var hitTower = this.shopPick < 0 ? this._towerHitAt(wl) : -1;
    if (hitTower >= 0) { this.shopOpen=false; this.menu = { towerIdx: hitTower }; return; }

    this._moveWickTo(w);
  };

  function buildPoint(p) {
    return p.y > FLOOR.bottom && p.y <= FLOOR.edge ? {x:p.x,y:FLOOR.bottom} : p;
  }
  Game.prototype._placeMachineAt = function (id, w) {
    w = buildPoint(w);
    var chk = this._placeCheck(w.x, w.y, 0);
    if (!chk.ok || !this._buyAt(id,w.x,w.y,chk)) {
      var why = chk.why || 'not enough gold';
      this.placeHint = {x:w.x,y:w.y,ok:false,why:why,at:this.worldT};
      if(chk.ok||this.shopPick<0)this.fxQueue.push({k:'float', x:w.x, y:w.y-18, txt:why, c:'#ff9a9a', placement:this.placeHint});
      return;
    }
    this.shopPick = -1; this.shopOpen=false; this.placeHint = null;
  };
  Game.prototype._moveWickTo = function (w) {
    var hh = this.hero;
    if (hh.downT > 0) {
      this.fxQueue.push({k:'float',x:hh.x,y:hh.y-40,txt:'Wick recovers in '+Math.ceil(hh.downT)+'s',c:'#ffc1a4'});
      return;
    }
    hh.manTid = -1; hh.manned = false;
    var tx = clamp(w.x, 20, WORLD_W - 20), ty = clamp(w.y, 120, FLOOR.bottom);
    for (var pj = 0; pj < MAP.pads.length; pj++) {
      var pp = MAP.pads[pj];
      var pdx2 = tx - pp.x, pdy2 = ty - pp.y;
      var dist2 = Math.sqrt(pdx2 * pdx2 + pdy2 * pdy2);
      if (dist2 < 40) {
        if (dist2 < 0.001) { tx = pp.x + 40; }
        else { tx = pp.x + pdx2 / dist2 * 40; ty = pp.y + pdy2 / dist2 * 40; }
      }
    }
    tx = clamp(tx, 20, WORLD_W - 20); ty = clamp(ty, 120, FLOOR.bottom);
    if (this.rivalSide && sideAt(tx, ty) !== 0 && sideAt(hh.x, hh.y) === 0) {
      var ax = hh.x, ay = hh.y;
      for (var bi = 0; bi < 18; bi++) {
        var mx = (ax + tx) * 0.5, my = (ay + ty) * 0.5;
        if (sideAt(mx, my) === 0) { ax = mx; ay = my; } else { tx = mx; ty = my; }
      }
      tx = ax; ty = ay;
    }
    hh.tx = tx; hh.ty = ty;
  };
  Game.prototype._uiAnchor = function (o) {
    return (R3D.on && R3D.ready) ? R3D.remap(o.x, o.y) : o;
  };
  var MACHINE_HIT_MASKS = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function machineHitMask(img) {
    var mask = MACHINE_HIT_MASKS && MACHINE_HIT_MASKS.get(img);
    if (mask) return mask;
    var c = document.createElement('canvas'); c.width = 96; c.height = Math.max(1, Math.round(96 * img.height / img.width));
    var ctx = c.getContext('2d', {willReadFrequently:true}); ctx.drawImage(img,0,0,c.width,c.height);
    mask = {w:c.width,h:c.height,alpha:ctx.getImageData(0,0,c.width,c.height).data};
    if (MACHINE_HIT_MASKS) MACHINE_HIT_MASKS.set(img,mask);
    return mask;
  }
  Game.prototype._towerHitAt = function (point) {
    var picked = -1, front = -Infinity, pad = 4 / this.view.scale;
    for (var i = 0; i < this.towers.length; i++) {
      var tw = this.towers[i]; if (!this._sameSide(tw.own,0) || tw.y < front) continue;
      var p = this._uiAnchor(tw), dx = point.x-p.x, dy = point.y-p.y;
      var hit = dx*dx+dy*dy < 32*32, img = ART.images['t_'+tw.type];
      var layeredCrossbow=tw.type==='ballista'&&ART.images.t_ballista_turntable_v2;
      var layeredRoost=tw.type==='perch'&&img;
      var layeredBellows=tw.type==='bellows'&&ART.images.t_bellows_base_v2&&ART.images.t_bellows_fan_v2;
      if(!hit&&layeredCrossbow)hit=this._crossbowHit({x:tw.x+dx,y:tw.y+dy},tw,pad);
      if(!hit&&layeredRoost)hit=this._roostHit({x:tw.x+dx,y:tw.y+dy},tw,pad);
      if(!hit&&layeredBellows)hit=this._bellowsHit({x:tw.x+dx,y:tw.y+dy},tw,pad);
      if (!hit && !layeredCrossbow && !layeredRoost && !layeredBellows && img && img.width) {
        var w = 54*(1+tw.level*.12), h = w*img.height/img.width, bodyDy = dy - 8;
        if (Math.abs(dx) <= w/2+pad && bodyDy >= -h-pad && bodyDy <= pad) {
          var mask = machineHitMask(img), sx = (dx/w+.5)*mask.w, sy = (bodyDy/h+1)*mask.h;
          var rx = Math.ceil(pad/w*mask.w), ry = Math.ceil(pad/h*mask.h);
          for (var y=Math.max(0,Math.floor(sy)-ry); y<=Math.min(mask.h-1,Math.ceil(sy)+ry)&&!hit; y++)
            for (var x=Math.max(0,Math.floor(sx)-rx); x<=Math.min(mask.w-1,Math.ceil(sx)+rx); x++)
              if (mask.alpha[(y*mask.w+x)*4+3] > 32) {hit=true;break;}
        }
      }
      if (hit) {picked=i;front=tw.y;}
    }
    return picked;
  };
  Game.prototype._towerByTid = function (tid) {
    for (var i = 0; i < this.towers.length; i++) if (this.towers[i].tid === tid) return this.towers[i];
    return null;
  };
  Game.prototype._nearestPad = function (x, y) {
    var best = -1, bd = PAD_SNAP * PAD_SNAP;
    for (var i = 0; i < MAP.pads.length; i++) {
      if (this._padTower(i) !== -1) continue;
      var p = MAP.pads[i], dx = x - p.x, dy = y - p.y, d2 = dx * dx + dy * dy;
      if (d2 < bd) { bd = d2; best = i; }
    }
    return best;
  };
  Game.prototype._shelf = function () {
    var out = [], mode = this.mode;
    for (var i = 0; i < TOWER_ORDER.length; i++) {
      if (this.mods.bannedTower === TOWER_ORDER[i]) continue;
      if (towerUnlocked(TOWER_ORDER[i], mode)) out.push(TOWER_ORDER[i]);
    }
    return out;
  };

  var RIVAL_PLANS = {
    tallow: { mix: ['ballista'], depth: 0, cap: 5, rank: 'keep', every: 2 },
    flint:  { mix: ['ballista', 'crystal', 'ballista'], depth: 1, cap: 7, rank: 'road', every: 1 },
    ember:  { mix: ['ballista', 'perch'], depth: 2, cap: 4, rank: 'road', every: 1 },
    cinder: { mix: ['ballista', 'perch', 'rotor', 'brazier', 'ballista'], depth: 2, cap: 9,
              rank: 'road', every: 1, wick: true },
  };

  Game.prototype._rivalSpots = function (rank, side) {
    side = side | 0;
    var key = this.levelIdx + ':' + rank + ':' + side + ':' + (this.rivalSide ? 1 : 0);
    if (this._spotKey === key) return this._spotCache;

    var self = this;
    function roadD2(x, y) { return self._roadD2(x, y, side); }
    var kp = keepOf(side);
    function score(x, y) {
      return rank === 'keep'
        ? (x - kp.x) * (x - kp.x) + (y - kp.y) * (y - kp.y)
        : roadD2(x, y);
    }

    var out = [];
    for (var i = 0; i < MAP.pads.length; i++) {
      var pd = MAP.pads[i];
      if (this.rivalSide && sideAt(pd.x, pd.y) !== side) continue;
      out.push({ x: pd.x, y: pd.y, s: score(pd.x, pd.y), pad: 1 });
    }
    var XS = [], HALF = WORLD_W / 2;
    for (var xh = HALF + 7; xh <= WORLD_W - 30; xh += 14) {
      XS.push(xh); XS.push(WORLD_W - xh);
    }
    XS.sort(function (a, b) { return a - b; });
    var lim = MAP.pathW * 0.5 + 16, lim2 = lim * lim;
    for (var y2 = 200; y2 <= FLOOR.bottom; y2 += 14) {
      for (var xi = 0; xi < XS.length; xi++) {
        var x2 = XS[xi];
        if (this.rivalSide && sideAt(x2, y2) !== side) continue;
        var kdx = x2 - kp.x, kdy = y2 - kp.y;
        if (kdx * kdx + kdy * kdy < 96 * 96) continue;
        var rd = roadD2(x2, y2);
        if (rd < lim2) continue;
        if (rd > 62 * 62) continue;
        out.push({ x: x2, y: y2, s: score(x2, y2), pad: 0 });
      }
    }
    out.forEach(function (o) { o.mx = Math.abs(o.x - HALF); });
    out.sort(function (a, b) {
      return (b.pad - a.pad) || (a.s - b.s) || (b.mx - a.mx) || (a.y - b.y);
    });
    this._spotKey = key; this._spotCache = out;
    return out;
  };

  function coatBand(h, b, s) {
    var d = Math.abs(((h - b.c + 0.5) % 1 + 1) % 1 - 0.5);
    var w = d <= b.full ? 1 : (d >= b.gone ? 0 : 1 - (d - b.full) / (b.gone - b.full));
    if (w <= 0) return 0;
    var ws = (s - b.s0) / (b.s1 - b.s0);
    return w * (ws < 0 ? 0 : ws > 1 ? 1 : ws);
  }
  var WICK_HEADS = new WeakMap();
  var WICK_CELS = [
    [0,0,634,573, 157,-5,1.06],
    [634,0,634,573, 169,-5,1.06],
    [0,607,634,600, 157,-3,1.06],
    [634,607,634,600, 169,-3,1.06],
    [0,0,634,550, 147,-7,1.095],
    [634,0,634,550, 173,-7,1.095],
    [0,554,634,680, 147,-4,1.083],
    [634,554,634,680, 168,-8,1.073]
  ];
  function wickCel(c,faces,index) {
    var p=WICK_CELS[index],img=index<4?faces.rest:faces.cast;
    c.drawImage(img,p[0]*img.width/1268,p[1]*img.height/1241,
      p[2]*img.width/1268,p[3]*img.height/1241,p[4],p[5],p[2]*p[6],p[3]*p[6]);
  }
  var WICK_EYES = new WeakMap();
  function wickEyes(field) {
    var ref=ART.images.hero_title,cache=WICK_EYES.get(ref);
    if(!cache){cache=[];WICK_EYES.set(ref,cache);}
    if(cache[+field])return cache[+field];
    var eyes=document.createElement('canvas');
    eyes.width=372;eyes.height=136;
    var c=eyes.getContext('2d');c.scale(1.5,1.5);c.translate(-106,-312);
    function socket(x,y,w,h,dx,dy,dw,dh){
      c.save();c.clip();
      if(field){c.translate(2*dx+dw,0);c.scale(-1,1);}
      c.drawImage(ref,x*ref.width/1190,y*ref.height/1322,w*ref.width/1190,h*ref.height/1322,dx,dy,dw,dh);
      c.restore();
    }
    c.beginPath();c.moveTo(118,357);
    c.bezierCurveTo(118,317,148,317,160,356);
    c.bezierCurveTo(168,397,114,408,118,357);c.closePath();
    socket(268,307,47,82,field?114:111,322,46,72);
    c.beginPath();c.moveTo(241,391);
    c.bezierCurveTo(236,315,301,302,340,342);
    c.bezierCurveTo(369,386,284,396,241,391);c.closePath();
    socket(440,312,114,94,240,317,111,79);
    var shade=c.createLinearGradient(0,316,0,390);
    shade.addColorStop(0,'rgba(42,14,11,.32)');shade.addColorStop(1,'rgba(30,17,26,.04)');
    c.globalCompositeOperation='source-atop';c.fillStyle=shade;c.fillRect(106,312,248,91);
    cache[+field]=eyes;return eyes;
  }
  var WICK_GAZE={0:[0,0,248],2:[1,-1,247],5:[-7,-16,236],
    6:[9,-16,237],7:[-8,-25,235]};
  function wickGaze(c,faces,index) {
    var p=WICK_CELS[index],at=WICK_GAZE[index];
    c.save();c.translate(p[4],p[5]);c.scale(p[6],p[6]);
    if(index===7){
      c.beginPath();c.moveTo(70,210);c.lineTo(400,210);c.lineTo(400,410);
      c.lineTo(200,410);c.lineTo(160,342);c.lineTo(70,351);c.closePath();c.clip();
    }
    c.drawImage(index===2?faces.portrait:faces.eyes,106+at[0],312+at[1],at[2],136/1.5);
    c.restore();
  }
  function wickWelcome(c,open) {
    var ref=ART.images.hero_title;
    c.save();c.translate(477,475);c.rotate(.053);c.scale(.928,.94);c.translate(-531,-447);
    c.beginPath();c.moveTo(531,447);
    c.lineTo(531,578);c.lineTo(300,578);
    c.lineTo(300,519);c.bezierCurveTo(370,488,476,504,531,447);c.clip();
    c.translate(531,447);c.rotate(.24*(1-open));c.translate(-531,-447);
    c.beginPath();c.moveTo(531,447);
    c.bezierCurveTo(476,504,370,482,316,513);
    c.quadraticCurveTo(314,550,365,547);
    c.bezierCurveTo(433,541,510,488,531,447);c.closePath();
    c.clip();c.drawImage(ref,0,0,1190,1322);c.restore();
  }
  function wickExpression(c,faces,crew,pose) {
    c.save();
    if(crew&&pose.turn){c.translate(2*CREW_NECK_X,0);c.scale(-1,1);}
    if(crew){c.translate(312,302);c.scale(.55,.55);c.translate(-323,-523);}
    c.translate(323,523);c.rotate(pose.tilt||0);c.translate(-323,-523);
    var frame=pose.jaw?4+pose.jaw:(crew||pose.field?0:2);
    wickCel(c,faces,frame);
    wickGaze(c,faces,frame);
    if(frame===2&&pose.welcome)wickWelcome(c,pose.welcome);
    if(!pose.jaw&&pose.blink>0){
      c.save();c.beginPath();
      c.rect(270,321,69,106*pose.blink);c.rect(396,319,138,111*pose.blink);c.clip();
      wickCel(c,faces,frame+1);c.restore();
    }
    c.restore();
  }
  function assembleWick(game,cv,coat) {
    if(!ART.images.wick_focus||!ART.images.wick_cast)return;
    var faces={eyes:wickEyes(true),portrait:wickEyes(false),
      rest:game._coatPlate(ART.images.wick_focus,coat),
      cast:game._coatPlate(ART.images.wick_cast,coat),base:document.createElement('canvas')};
    var base=faces.base;base.width=cv.width;base.height=cv.height;
    var c=base.getContext('2d');c.scale(cv.width/1190,cv.height/1322);
    c.drawImage(cv,0,0,1190,1322);
    c.save();c.globalCompositeOperation='destination-out';c.beginPath();
    var outline=[[176,-5],[870,-5],[868,352],[762,377],[788,449],[706,474],[735,532],[661,546],[609,507],[560,510],[531,532],[406,575],[314,591],[282,528],[210,484]];
    outline.forEach(function(p,i){if(i)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);});
    c.closePath();c.fill();c.restore();
    c.save();c.globalCompositeOperation='destination-over';c.beginPath();
    c.moveTo(386,495);c.lineTo(569,457);c.lineTo(604,555);c.lineTo(557,620);
    c.lineTo(384,619);c.closePath();c.clip();
    c.drawImage(cv,396*cv.width/1190,575*cv.height/1322,202*cv.width/1190,103*cv.height/1322,376,457,234,172);c.restore();
    c.globalCompositeOperation='source-atop';
    var shade=c.createLinearGradient(0,412,0,1322);
    shade.addColorStop(0,'rgba(31,17,19,.18)');shade.addColorStop(.55,'rgba(37,24,32,.23)');
    shade.addColorStop(1,'rgba(24,20,33,.33)');c.fillStyle=shade;c.fillRect(0,0,1190,1322);
    c=cv.getContext('2d');c.clearRect(0,0,cv.width,cv.height);c.drawImage(base,0,0);
    c.save();c.scale(cv.width/1190,cv.height/1322);wickExpression(c,faces,false,{});c.restore();
    WICK_HEADS.set(cv,faces);
  }
  function wickBounce(layer,level) {
    var c=layer.getContext('2d');c.save();c.globalCompositeOperation='source-atop';
    c.fillStyle=['rgba(43,39,65,.105)','rgba(64,36,20,.09)','rgba(19,55,83,.13)',
      'rgba(65,26,56,.12)'][level]||'rgba(41,32,54,.11)';
    c.fillRect(0,0,layer.width,layer.height);c.restore();
  }
  Game.prototype._fieldWick = function(plate) {
    if(!plate)return plate;
    if(!this._wickField||this._wickField.level!==this.levelIdx)
      this._wickField={level:this.levelIdx,plates:new WeakMap()};
    var cache=this._wickField.plates,stored=cache.get(plate);if(stored)return stored;
    var faces=WICK_HEADS.get(plate),level=this.levelIdx;
    function lit(source){
      var c=document.createElement('canvas');c.width=source.width;c.height=source.height;
      c.getContext('2d').drawImage(source,0,0);wickBounce(c,level);return c;
    }
    var surface=lit(faces?faces.base:plate);
    if(faces)WICK_HEADS.set(surface,{portrait:faces.portrait,eyes:lit(faces.eyes),
      rest:lit(faces.rest),cast:lit(faces.cast)});
    cache.set(plate,surface);return surface;
  };
  Game.prototype._coatPlate = function (img, coat) {
    var relight=img && (img===ART.images.hero_back||img===ART.images.hero_man);
    var sheet=img && (img===ART.images.wick_focus||img===ART.images.wick_cast);
    if (!img || !coat || (!relight && !sheet && img!==ART.images.hero_title && coat.hue==null)) return img;
    var key = coat.id + '@' + (img.src || '?') + '@' + (img.width | 0) + 'x' + (img.height | 0);
    if(img===ART.images.hero_title&&ART.images.wick_focus&&ART.images.wick_cast)key+='@rig';
    var cache = this._tintCache || (this._tintCache = {});
    if (cache[key]) return cache[key];
    var cv = document.createElement('canvas');
    var portrait=img===ART.images.hero_title;
    var fit=sheet?Math.min(1,616/img.width):portrait?Math.min(1,720/img.height):1;
    cv.width = Math.round(img.width*fit); cv.height = Math.round(img.height*fit);
    var cx2 = cv.getContext('2d');
    cx2.drawImage(img, 0, 0,cv.width,cv.height);
    var dat;
    try { dat = cx2.getImageData(0, 0, cv.width, cv.height); }
    catch (e) { cache[key] = img; return img; }
    var d = dat.data, n = d.length;
    if(portrait||sheet)for(var k=3;k<n;k+=4){
      if(d[k]>238)d[k]=255;
      else if(sheet&&d[k]<16)d[k]=0;
    }
    var far = Math.abs(((coat.hue - COAT_SCALE.c + 0.5) % 1 + 1) % 1 - 0.5) / 0.30;
    if (far > 1) far = 1;
    for (var i = 0; (relight||coat.hue!=null) && i < n; i += 4) {
      if (d[i + 3] < 8) continue;
      if(sheet){
        var x=(i/4%cv.width)*1268/cv.width,y=Math.floor(i/4/cv.width)*1241/cv.height;
        var cast=img===ART.images.wick_cast,right=x>634,lower=y>(cast?552:600);
        if(right)x-=cast?610:620;
        if(lower)y-=cast?552:605;
        if((!right||cast)&&y>297&&y<395&&((x>111&&x<161)||(x>240&&x<352))&&
           d[i+1]>.44*d[i]&&d[i+2]<d[i+1]*.68)continue;
      }
      var r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      var mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
      var mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
      var v = mx, c = mx - mn;
      if (c === 0) continue;
      var sa = c / mx, h;
      if (mx === r)      h = ((g - b) / c) % 6;
      else if (mx === g) h = (b - r) / c + 2;
      else               h = (r - g) / c + 4;
      h /= 6; if (h < 0) h += 1;
      var ws = coatBand(h, COAT_SCALE, sa), ww = coatBand(h, COAT_WARM, sa);
      if(sheet&&y>283&&h<.063&&sa>.4){ws=Math.max(ws,clamp((.063-h)/.018,0,1));ww*=1-ws;}
      if(relight){
        var lift=.92+(1-v)*(.48+.66*v);
        v*=lift;r*=lift;g*=lift;b*=lift;
        if(coat.hue==null || (ws<=0 && ww<=0)){
          d[i]=r*255;d[i+1]=g*255;d[i+2]=b*255;continue;
        }
      }else if (ws <= 0 && ww <= 0) continue;
      var nh = ws>0 ? coat.hue : h;
      var ns = sa * (1 + (coat.sat - 1) * ws + (COAT_CREAM - 1) * ww * far);
      var nv = v  * (1 + (coat.val - 1) * ws + 0.10 * ww * far);
      if (ns < 0) ns = 0; else if (ns > 1) ns = 1;
      if (nv < 0) nv = 0; else if (nv > 1) nv = 1;
      var hh = nh * 6, ii = Math.floor(hh), f = hh - ii;
      var pp = nv * (1 - ns), qq = nv * (1 - ns * f), tt = nv * (1 - ns * (1 - f));
      var nr, ng, nb;
      switch (ii % 6) {
        case 0: nr = nv; ng = tt; nb = pp; break;
        case 1: nr = qq; ng = nv; nb = pp; break;
        case 2: nr = pp; ng = nv; nb = tt; break;
        case 3: nr = pp; ng = qq; nb = nv; break;
        case 4: nr = tt; ng = pp; nb = nv; break;
        default: nr = nv; ng = pp; nb = qq;
      }
      if(ws>0 && ws<1){nr=r+(nr-r)*ws;ng=g+(ng-g)*ws;nb=b+(nb-b)*ws;}
      d[i] = (nr * 255 + 0.5) | 0; d[i + 1] = (ng * 255 + 0.5) | 0; d[i + 2] = (nb * 255 + 0.5) | 0;
    }
    cx2.putImageData(dat, 0, 0);
    if(img===ART.images.wick_cast&&coat.hue!=null){
      cx2.save();cx2.scale(cv.width/1268,cv.height/1241);cx2.beginPath();
      cx2.moveTo(730,485);cx2.quadraticCurveTo(773,439,902,473);
      cx2.bezierCurveTo(823,471,797,508,730,492);cx2.closePath();
      cx2.moveTo(110,1028);cx2.bezierCurveTo(183,986,263,1010,294,1040);
      cx2.bezierCurveTo(235,1032,198,1106,132,1075);cx2.closePath();
      cx2.moveTo(724,975);cx2.bezierCurveTo(776,946,875,955,908,1037);
      cx2.bezierCurveTo(877,1073,865,1152,777,1153);
      cx2.bezierCurveTo(766,1149,762,1141,758,1134);
      cx2.bezierCurveTo(780,1082,766,1002,724,975);cx2.closePath();
      cx2.clip();cx2.drawImage(img,0,0,1268,1241);cx2.restore();
    }
    if(portrait)assembleWick(this,cv,coat);
    cache[key] = cv;
    return cv;
  };

  Game.prototype._myPlate = function (img) {
    return this._coatPlate(img, Save.equipped('coat'));
  };

  function hexHue(hex) {
    var v = parseInt(hex.slice(1), 16);
    var r = ((v >> 16) & 255) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
    if (c === 0) return 0;
    var h = mx === r ? ((g - b) / c) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4;
    h /= 6; return h < 0 ? h + 1 : h;
  }
  function bandWeight(h, s, v, b) {
    if (v > b.vmax || v < (b.vmin || 0)) return 0;
    var d = Math.abs(((h - b.c + 0.5) % 1 + 1) % 1 - 0.5);
    var w = d <= b.full ? 1 : (d >= b.gone ? 0 : 1 - (d - b.full) / (b.gone - b.full));
    if (w <= 0) return 0;
    var ws = (s - b.s0) / 0.15;
    return w * (ws < 0 ? 0 : ws > 1 ? 1 : ws);
  }
  Game.prototype._bandPlate = function (img, item, machine) {
    var key = 'b:' + item.id + '@' + (img._srcKey || img.src || '?') + '@' + (img.width | 0) + 'x' + (img.height | 0);
    var cache = this._tintCache || (this._tintCache = {});
    if (cache[key]) return cache[key];
    var cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    var cx2 = cv.getContext('2d');
    cx2.drawImage(img, 0, 0);
    var dat;
    try { dat = cx2.getImageData(0, 0, cv.width, cv.height); }
    catch (e) { cache[key] = img; return img; }
    var d = dat.data, n = d.length, bands = item.bands;
    for (var i = 0; i < n; i += 4) {
      if (d[i + 3] < 8) continue;
      var r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      var mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
      var mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
      var v = mx, c = mx - mn;
      if (c === 0) continue;
      var sa = c / mx, h;
      if (mx === r)      h = ((g - b) / c) % 6;
      else if (mx === g) h = (b - r) / c + 2;
      else               h = (r - g) / c + 4;
      h /= 6; if (h < 0) h += 1;
      var nh = h, ns = sa, nv = v, moved = 0, remain = 1;
      for (var k = 0; k < bands.length; k++) {
        var bd = bands[k], w = bandWeight(h, sa, v, bd.band) * remain;
        if (w <= 0) continue;
        remain -= w;
        moved = 1;
        if (bd.hue !== null && bd.hue !== undefined) {
          var dh = bd.hue - h; dh -= Math.floor(dh);
          if (dh > 0.5 + 1e-9) dh -= 1;
          nh = ((nh + dh * w) % 1 + 1) % 1;
        }
        ns *= 1 + (bd.sat - 1) * w;
        var nvT = nv * (1 + (bd.val - 1) * w);
        if (bd.lift) {
          var kn = (LIFT_KNEE - nvT) / LIFT_KNEE;
          kn = kn < 0 ? 0 : (kn > 1 ? 1 : kn);
          nvT = nvT + bd.lift * w * kn * (1 - nvT);
        }
        nv = nvT;
      }
      if (!moved) continue;
      if (ns < 0) ns = 0; else if (ns > 1) ns = 1;
      if (nv < 0) nv = 0; else if (nv > 1) nv = 1;
      var hh = nh * 6, ii = Math.floor(hh), f = hh - ii;
      var pp = nv * (1 - ns), qq = nv * (1 - ns * f), tt = nv * (1 - ns * (1 - f));
      var nr, ng, nb;
      switch (ii % 6) {
        case 0: nr = nv; ng = tt; nb = pp; break;
        case 1: nr = qq; ng = nv; nb = pp; break;
        case 2: nr = pp; ng = nv; nb = tt; break;
        case 3: nr = pp; ng = qq; nb = nv; break;
        case 4: nr = tt; ng = pp; nb = nv; break;
        default: nr = nv; ng = pp; nb = qq;
      }
      d[i] = (nr * 255 + 0.5) | 0; d[i + 1] = (ng * 255 + 0.5) | 0; d[i + 2] = (nb * 255 + 0.5) | 0;
    }
    cx2.putImageData(dat, 0, 0);
    if (machine) restoreMachinePaint(cx2, img, machine);
    cache[key] = cv;
    return cv;
  };

  Game.prototype._propPlate = function (img, item) {
    if (!img || !item) return img;
    if (item.bands && item.bands.length) return this._bandPlate(img, item);
    if (!item.tint) return img;
    var key = 'p:' + item.id + '@' + (img.src || '?') + '@' + (img.width | 0) + 'x' + (img.height | 0);
    var cache = this._tintCache || (this._tintCache = {});
    if (cache[key]) return cache[key];
    var cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    var cx2 = cv.getContext('2d');
    cx2.drawImage(img, 0, 0);
    var dat;
    try { dat = cx2.getImageData(0, 0, cv.width, cv.height); }
    catch (e) { cache[key] = img; return img; }
    var d = dat.data, n = d.length, i;
    var sx = 0, sy = 0;
    for (i = 0; i < n; i += 4) {
      if (d[i + 3] < 8) continue;
      var r0 = d[i] / 255, g0 = d[i + 1] / 255, b0 = d[i + 2] / 255;
      var m0 = Math.max(r0, g0, b0), n0 = Math.min(r0, g0, b0), c0 = m0 - n0;
      if (c0 === 0) continue;
      var h0 = m0 === r0 ? ((g0 - b0) / c0) % 6 : m0 === g0 ? (b0 - r0) / c0 + 2 : (r0 - g0) / c0 + 4;
      h0 = h0 / 6; if (h0 < 0) h0 += 1;
      var wt = c0 / m0;
      sx += Math.cos(h0 * 6.283185) * wt; sy += Math.sin(h0 * 6.283185) * wt;
    }
    var mean = Math.atan2(sy, sx) / 6.283185; if (mean < 0) mean += 1;
    var rot = hexHue(item.tint) - mean;
    var satM = item.sat === undefined ? 1 : item.sat;
    var valM = item.val === undefined ? 1 : item.val;
    for (i = 0; i < n; i += 4) {
      if (d[i + 3] < 8) continue;
      var r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      var mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
      if (c === 0) continue;
      var h = mx === r ? ((g - b) / c) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4;
      h /= 6; if (h < 0) h += 1;
      var nh = ((h + rot) % 1 + 1) % 1;
      var ns = Math.min(1, (c / mx) * satM), nv = Math.min(1, mx * valM);
      var hh = nh * 6, ii = Math.floor(hh), f = hh - ii;
      var pp = nv * (1 - ns), qq = nv * (1 - ns * f), tt = nv * (1 - ns * (1 - f));
      var nr, ng, nb;
      switch (ii % 6) {
        case 0: nr = nv; ng = tt; nb = pp; break;
        case 1: nr = qq; ng = nv; nb = pp; break;
        case 2: nr = pp; ng = nv; nb = tt; break;
        case 3: nr = pp; ng = qq; nb = nv; break;
        case 4: nr = tt; ng = pp; nb = nv; break;
        default: nr = nv; ng = pp; nb = qq;
      }
      d[i] = (nr * 255 + 0.5) | 0; d[i + 1] = (ng * 255 + 0.5) | 0; d[i + 2] = (nb * 255 + 0.5) | 0;
    }
    cx2.putImageData(dat, 0, 0);
    cache[key] = cv;
    return cv;
  };

  Game.prototype._sideItem = function (side, slot) {
    if (this.rivalSide && (side | 0) === 1 && this.rival && this.rival[slot]) {
      return cosItem(slot, this.rival[slot]);
    }
    return Save.equipped(slot);
  };
  Game.prototype._sidePlate = function (side, slot, artId) {
    return this._itemPlate(this._sideItem(side, slot), artId);
  };

  Game.prototype._itemPlate = function (it, artId) {
    if (it && it.art && ART.images[it.art]) return ART.images[it.art];
    return this._propPlate(ART.images[artId], it);
  };

  var FINISH_MAX = 384;
  Game.prototype._finishSrc = function (img) {
    var long = Math.max(img.width, img.height);
    if (long <= FINISH_MAX) return img;
    var cache = this._smallCache || (this._smallCache = {});
    var k = (img._srcKey || img.src || '?') + '@' + img.width + 'x' + img.height;
    if (cache[k]) return cache[k];
    var sc = FINISH_MAX / long;
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(img.width * sc));
    cv.height = Math.max(1, Math.round(img.height * sc));
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    cv._srcKey = k;
    cache[k] = cv;
    return cv;
  };
  var FINISH_PLATES = ['t_crystal', 't_mimic', 't_perch', 't_rotor', 't_brazier', 't_press',
                       't_ballista_base_v2', 't_ballista_turntable_v2', 't_bellows_base_v2', 't_bellows_fan_v2'];

  var MACHINE_PAINT = {
    t_ballista_base_v2:
      'M280 0H400V220L359 198L343 150L336 185L251 176L253 147L277 145L280 120L260 117L262 93L280 88Z '+
      'M42 123C44 53 181 24 270 53L243 72L218 126L213 160L281 196C196 238 29 211 42 123Z '+
      'M34 209Q193 332 362 218L334 285Q174 398 38 282Z',
    t_ballista_turntable_v2:
      'M30 192H304L321 201L295 211H30Z M37 169H147V184H37Z M37 217H147V231H37Z '+
      'M245 0Q327 39 359 134L323 146Q302 80 245 35Z M245 400Q327 361 359 266L323 254Q302 320 245 365Z',
    t_bellows_base_v2:
      'M0 0H144V131L0 152Z M225 0H400V182L350 172V244H316V165L225 148Z',
    t_rotor:
      'M306 177H400V305H300L292 274L306 256L308 233L282 219L284 197L310 207Z '+
      'M90 273Q107 231 144 230L211 226Q278 242 269 277Q215 332 90 291Z',
    t_brazier:
      'M105 0H322V119Q300 159 212 159Q120 159 105 124Z '+
      'M0 238H105L124 264Q205 268 201 317L184 349L112 354L89 333H0Z',
    t_mimic:
      'M41 75L287 108L300 142L277 158L75 131Z M12 213L53 154L93 162L134 153L287 184L323 209L306 244L221 250L98 228Z '+
      'M82 18L181 11L118 62L76 59Z M214 22L302 39L269 82L194 67Z '+
      'M21 240L219 276L215 327L32 303Z M278 276L351 242L348 286L277 327Z',
    t_press:
      'M24 177L95 165L100 193L47 206Z M245 283L282 248L338 273L333 298L269 312Z',
    t_crystal:
      'M54 213Q200 274 339 212L327 239Q200 319 65 238Z',
    t_perch:
      'M43 76L94 48L171 56L235 93L276 119L257 161L65 177L39 132Z'
  };
  function restoreMachinePaint(ctx, source, raw) {
    var name = raw._finishKey;
    if (!name) for (var i=0;i<FINISH_PLATES.length;i++) {
      if (raw===ART.images[FINISH_PLATES[i]]) {name=FINISH_PLATES[i];break;}
    }
    var path = MACHINE_PAINT[name];
    if (!path) return;
    ctx.save();
    ctx.scale(source.width/400,source.height/400);
    ctx.clip(new Path2D(path));
    ctx.globalCompositeOperation='source-atop';
    ctx.drawImage(source,0,0,400,400);
    ctx.restore();
  }
  Game.prototype._warmFinish = function () {
    for (var i = 0; i < FINISH_PLATES.length; i++) {
      var id=FINISH_PLATES[i], im=ART.images[id];
      if (im && id.slice(-3)==='_v2') im=crossbowKeyPlate(im);
      if (im) {
        var finished=this._finishPlate(im,0);
        if(FINISH_PLATES[i]==='t_brazier')paintedFireRig(finished,'brazier');
      }
    }
  };

  Game.prototype._finishPlate = function (img, side) {
    if (!img) return img;
    var it = this._sideItem(side | 0, 'finish');
    if (!it || !it.bands) return img;
    return this._bandPlate(this._finishSrc(img), it, img);
  };

  Game.prototype._slotPlate = function (slot, artId) {
    return this._itemPlate(Save.equipped(slot), artId);
  };

  Game.prototype._rivalPlate = function (img, coatId) {
    return this._coatPlate(img, cosItem('coat', coatId));
  };

  var RIVAL_ALTERNATES = {bone:'obsidian', cobalt:'viridian', bronze:'ember', amethyst:'verdigris'};
  function duelCoat(rival) {
    var id = rival.coat || 'amethyst';
    return id === Save.equipped('coat').id ? RIVAL_ALTERNATES[id] || id : id;
  }

  Game.prototype._drawRivalWick = function (ctx,flight) {
    if (!this.rivalSide || !this.rival) return;
    var img = ART.images.hero_title||ART.images.hero;
    if (!img) return;
    var w = this.rivalWick || { x: keepOf(1).x, y: keepOf(1).y + 150 };
    var a = this._wickAnchor(w.x, w.y, this.rivalManTid === undefined ? -1 : this.rivalManTid);
    if (flight && this._drawCrewWick(ctx,flight,1,flight)) return;
    if (a.tw && this._drawCrewWick(ctx, a, 1)) return;
    var plate = this._fieldWick(this._rivalPlate(img, duelCoat(this.rival)));
    var hh = HERO_H * a.s, hw = hh * (img.width / img.height);
    var flip = 1;
    if (a.tw) {
      var mdx = (TOWER_TYPES[a.tw.type].mount || { dx: 0 }).dx;
      flip = mdx >= 0 ? 1 : -1;
    }
    ctx.save();
    ctx.translate(a.x, a.y - a.lift);
    ctx.scale(flip, 1);
    if (!a.tw) {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.ellipse(0, 2, hw * 0.22, hw * 0.09, 0, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if(a.tw||!ART.images.hero_title||!this._drawFootWick(ctx,plate,'front',hh,hw,{mode:'idle',field:true}))
      ctx.drawImage(plate, -hw / 2, -hh, hw, hh);
    ctx.restore();
  };

  Game.prototype._rivalTick = function (STEP) {
    var plan = RIVAL_PLANS[this.rival && this.rival.id] || RIVAL_PLANS.tallow;
    this._aiT = (this._aiT || 0) + STEP;
    if (this._aiT < 0.5) return;
    this._aiT = 0;

    var mine = [];
    for (var t = 0; t < this.towers.length; t++) if ((this.towers[t].own | 0) === 1) mine.push(this.towers[t]);

    if (mine.length < plan.cap && (this.wave % (plan.every || 1)) === 0) {
      var spots = this._rivalSpots(plan.rank, 1);
      var want = plan.mix[mine.length % plan.mix.length];
      for (var i = 0; i < spots.length; i++) {
        if (this._buyAt(want, spots[i].x, spots[i].y, null, 1)) break;
      }
    }

    if (plan.depth > 0) {
      var low = null;
      for (var m = 0; m < mine.length; m++) {
        var tw = mine[m];
        if (tw.level >= plan.depth) continue;
        if (!low || tw.level < low.level) low = tw;
      }
      if (low) {
        var lvl = TOWER_TYPES[low.type].levels[low.level];
        if (lvl && this.rivalGold >= lvl.upgradeCost) { this.rivalGold -= lvl.upgradeCost; low.level++; }
      }
    }

    var post = null;
    if (plan.wick) {
      var bs = 1e9;
      for (var w2 = 0; w2 < mine.length; w2++) {
        var mw = mine[w2], ms = this._roadD2(mw.x, mw.y, 1);
        if (ms < bs || (ms === bs && post && mw.tid < post.tid)) { bs = ms; post = mw; }
      }
    }
    if (post) {
      this.rivalWick = { x: post.x, y: post.y - 6, tid: post.tid };
      this.rivalManTid = post.tid;
    } else {
      var rk = keepOf(1);
      this.rivalWick = { x: rk.x, y: rk.y + 150, tid: -1 };
      this.rivalManTid = -1;
    }
  };

  Game.prototype._buyAt = function (type, x, y, chk, own) {
    own = own | 0;
    if (!TOWER_TYPES[type]) return null;
    var mineCount = 0;
    for (var mc = 0; mc < this.towers.length; mc++) if ((this.towers[mc].own | 0) === own) mineCount++;
    var purse = own === 1 ? this.rivalGold : this.gold;
    if (purse < buildCost(TOWER_TYPES[type], true, mineCount)) return null;
    chk = chk || this._placeCheck(x, y, own);
    if (!chk.ok) return null;
    var cost = buildCost(TOWER_TYPES[type], chk.discount, mineCount);
    if (purse < cost) return null;
    var bx = x, by = y;
    if (chk.pad >= 0) { bx = MAP.pads[chk.pad].x; by = MAP.pads[chk.pad].y; }
    if (own === 1) this.rivalGold -= cost; else this.gold -= cost;
    var tw = { tid: this.nextId++, type: type, level: 0, fork: 0, own: own,
               ln: this.rivalSide ? sideAt(bx, by) : 0,
               x: bx, y: by, padIdx: chk.pad, paid: cost, cd: 0, targeting: 0, shotT: 9 };
    this.towers.push(tw);
    this.fxQueue.push({ k: 'place', x: bx, y: by });
    if (own !== 1) {
      if (chk.discount) this.fxQueue.push({ k: 'float', x: bx, y: by - 40, txt: 'Pad discount −20%', c: '#9ef58f' });
      Sfx.play('place');
    }
    return tw;
  };

  Game.prototype._placeCheck = function (x, y, own) {
    own = own | 0;
    if (this.rivalSide && sideAt(x, y) !== own) {
      return { ok: false, why: own === 1 ? 'not her ground' : "that is the rival's half" };
    }
    var padFirst = this._nearestPad(x, y);
    if (padFirst >= 0 && this.rivalSide && sideAt(MAP.pads[padFirst].x, MAP.pads[padFirst].y) !== own)
      return { ok: false, why: own === 1 ? 'not her ground' : "that is the rival's half" };
    if (padFirst >= 0) {
      for (var q = 0; q < this.towers.length; q++) {
        var qt = this.towers[q], qdx = MAP.pads[padFirst].x - qt.x, qdy = MAP.pads[padFirst].y - qt.y;
        if (qdx * qdx + qdy * qdy < 30 * 30) return { ok: false, why: 'too close to another machine' };
      }
      return { ok: true, pad: padFirst, discount: true };
    }
    if (x < FLOOR.left || x > FLOOR.right || y < FLOOR.top || y > FLOOR.bottom) return { ok: false, why: 'off the cavern floor' };
    var kOwn = keepOf(this.rivalSide ? own : 0);
    var kdx = x - kOwn.x, kdy = y - kOwn.y;
    if (kdx * kdx + kdy * kdy < 96 * 96) return { ok: false, why: 'too close to the hoard' };
    var lim = MAP.pathW * 0.5 + 16;
    for (var ln = 0; ln < LANES.length; ln++) {
      for (var d = 0; d <= LANES[ln].len; d += 7) {
        var pt = pathPointAt(d, ln), rdx = x - pt.x, rdy = y - pt.y;
        if (rdx * rdx + rdy * rdy < lim * lim) return { ok: false, why: 'on the road' };
      }
    }
    for (var t = 0; t < this.towers.length; t++) {
      var tw = this.towers[t], tdx = x - tw.x, tdy = y - tw.y;
      if (tdx * tdx + tdy * tdy < 46 * 46) return { ok: false, why: 'too close to another machine' };
    }
    return { ok: true, pad: -1, discount: false };
  };
  Game.prototype._openPad = function () {
    for (var i = 0; i < MAP.pads.length; i++) {
      var p = MAP.pads[i];
      if (this._padTower(i) < 0 && this._placeCheck(p.x, p.y, 0).ok) return true;
    }
    return false;
  };
  Game.prototype._padTower = function (padIdx) {
    for (var t = 0; t < this.towers.length; t++) if (this.towers[t].padIdx === padIdx) return t;
    return -1;
  };
  Game.prototype._sellValue = function (tw) {
    var tt = TOWER_TYPES[tw.type], spent = tw.paid === undefined ? buildCost(tt, tw.padIdx >= 0, 0) : tw.paid;
    for (var l = 0; l < tw.level; l++) spent += tt.levels[l].upgradeCost;
    return Math.round(spent * (this.mods.sellRefund || CFG.sellRefund));
  };
  Game.prototype._machineMenuTower = function () {
    var m = this.menu;
    if (!m) return null;
    var tw = this.towers[m.forkFor !== undefined ? m.forkFor : m.towerIdx];
    return tw && this._sameSide(tw.own, 0) ? tw : null;
  };
  Game.prototype._machineMenuSignature = function () {
    var tw = this._machineMenuTower(), m = this.menu || {};
    return [m.towerIdx, m.forkFor, m.forkChoice, !!m.confirmSell, !!m.aimMenu, tw && tw.tid,
      tw && tw.level, tw && tw.fork, tw && tw.targeting, !!(tw && tw.jamT > 0),
      this.hero.manTid, this.hero.manned, this.hero.downT > 0].join(':');
  };
  Game.prototype._machineMenuGeom = function (tw) {
    var v = this.view, u = 1 / v.scale, m = this.menu || {}, H = this._hudGeom();
    var aimed = !TOWER_TYPES[tw.type].support && tw.type !== 'crystal' && tw.type !== 'rotor';
    var fork = m.forkFor !== undefined, compact = v.cw <= 340;
    var height = 222, w = Math.min(v.w - 24*u, 320*u), h = height*u;
    var anchor = this._uiAnchor(tw), img = ART.images['t_' + tw.type], sw = 54*1.24;
    var sh = img && img.width ? sw * img.height / img.width : sw * 1.4;
    var bounds = { x: anchor.x - sw * 0.66, y: anchor.y - sh - 6,
      w: sw * 1.32, h: sh + 14 };
    if (this.hero.manned && this.hero.manTid === tw.tid) {
      var crew = this._heroAnchor(), cy = anchor.y + 5 - crew.lift - HERO_H * crew.s - 6;
      var cx = anchor.x + crew.x - tw.x, cw = HERO_H * crew.s * HERO_MAN_ASPECT;
      var right = Math.max(bounds.x + bounds.w, cx + cw / 2);
      bounds.x = Math.min(bounds.x, cx - cw / 2); bounds.w = right - bounds.x;
      var bottom = bounds.y + bounds.h; bounds.y = Math.min(bounds.y, cy); bounds.h = bottom - bounds.y;
    }
    var top = -v.oy + H.topY + H.barH + 6*u;
    var bottom = -v.oy + v.h - (v.safeB || 0) - 8*u;
    var above = bounds.y - top, below = bottom - bounds.y - bounds.h;
    var x = clamp(anchor.x - w/2, -v.ox + 12*u, -v.ox + v.w - 12*u - w);
    var width = w/u, inner = width - 20;
    var under = below >= h + 4*u || below >= above;
    var y = under ? bottom - h : top, split = 0, lowerY = 0;
    var panels = [{x:x, y:y, w:w, h:h}];
    if ((compact && !under) || Math.max(above, below) < h + 2*u) {
      var cuts = [117, 167, 52];
      for (var i=0; i<cuts.length; i++) {
        var cut = cuts[i], first = cut*u, last = h-first;
        if (first + 2*u > above || last + 2*u > below) continue;
        split = cut; y = top; lowerY = bottom-last;
        panels = [{x:x,y:y,w:w,h:first}, {x:x,y:lowerY,w:w,h:last}];
        break;
      }
    }
    function at(py) { return split && py>=split ? lowerY+(py-split)*u : y+py*u; }
    function rect(px,py,pw,ph) { return {x:x+px*u,y:at(py),w:pw*u,h:ph*u}; }
    var tx = clamp(anchor.x,x+18*u,x+w-18*u);
    var target = {x:tx,y:under?y:bottom}, source = {x:tx,y:anchor.y};
    if (!split) target.y = under ? y : y+h;
    source.y = target.y+(under?-1:1)*5*u;
    return {x:x,y:y,w:w,h:split?bottom-y:h,u:u,aimed:aimed,fork:fork,compact:compact,
      panels:panels,split:split,at:at,footerY:at(207),
      anchor:{x:anchor.x,y:anchor.y},machineBounds:bounds,placement:split?'split':under?'below':'above',
      tether:{source:source,target:target},
      close:rect(width-54,5,44,44),pause:rect(width-104,5,44,44),
      upgrade:rect(10,54,inner,60),crew:rect(10,120,inner,44),
      aim:rect(10,170,inner-102,44),sell:rect(width-106,170,96,44),
      confirm:rect(10,120,inner,44),keep:rect(10,170,inner,44),
      cards:[rect(10,54,(inner-6)/2,60),rect(13+inner/2,54,(inner-6)/2,60)],
      buy:rect(10,170,inner,44),
      aimCards:[0,1,2,3].map(function(i){
        return rect(10+(i%2)*(inner+6)/2,i<2?54:120,(inner-6)/2,i<2?60:44);
      })};
  };
  function portraitScene(owner, finish) {
    var scene = Object.create(owner);
    scene._previewMachine = true; scene.waveActive = false; scene.worldT = 0;
    scene.menu = null; scene.towers = []; scene.rivalSide = false;
    scene.hero = { manned: false, manTid: -1, downT: 0 };
    scene._sideItem = function (side, slot) { return slot === 'finish' ? finish : owner._sideItem(side, slot); };
    return scene;
  }
  function portraitTower(type, rank, fork) {
    return { type: type, x: 0, y: 0, tid: -1000, own: 0, level: rank,
      fork: fork, targeting: 0, shotT: 9, jamT: 0,
      _aimX: 80, _aimY: 20, _manned: false, _oc: false };
  }
  Game.prototype._machinePortrait = function (type, level, fork, finish, detail) {
    if (!ART.images['t_' + type]) return null;
    finish = finish || this._sideItem(0, 'finish');
    var key = type + ':' + (finish ? finish.id : 'stock');
    var cache = this._machinePortraits || (this._machinePortraits = new Map());
    var group = cache.get(key);
    if (!group) {
      var scene = portraitScene(this,finish), frames = [], x0 = 240, y0 = 352, x1 = 0, y1 = 0;
      [0, 1, 2, 2].forEach(function (rank, index) {
        var c = document.createElement('canvas'); c.width = 240; c.height = 352;
        var cc = c.getContext('2d'); cc.translate(120, 288); cc.scale(2.1, 2.1);
        scene._drawTower(cc, portraitTower(type,rank,index === 3 ? 1 : 0));
        var data = cc.getImageData(0, 0, c.width, c.height).data;
        for (var y = 0; y < c.height; y++) for (var x = 0; x < c.width; x++) {
          if (data[(y * c.width + x) * 4 + 3] < 12) continue;
          x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
        }
        frames.push(c);
      });
      group = { frames: frames, x: Math.max(0, x0 - 3), y: Math.max(0, y0 - 3),
        w: Math.min(240, x1 + 4) - Math.max(0, x0 - 3), h: Math.min(352, y1 + 4) - Math.max(0, y0 - 3) };
      if (cache.size >= 8) cache.delete(cache.keys().next().value);
      cache.set(key, group);
    }
    if (detail && level === 1) {
      if (!group.detail) {
        var big = document.createElement('canvas');
        big.width = 2 * group.w; big.height = 2 * group.h;
        var high = big.getContext('2d');
        high.scale(2,2); high.translate(120-group.x,288-group.y); high.scale(2.1,2.1);
        portraitScene(this,finish)._drawTower(high,portraitTower(type,1,0));
        group.detail = big;
      }
      return { image: group.detail, x:0, y:0, w:group.detail.width, h:group.detail.height };
    }
    return { image: group.frames[level === 2 ? 2 + (fork === 1 ? 1 : 0) : level | 0],
      originX:120, originY:288, density:2.1,
      x: group.x, y: group.y, w: group.w, h: group.h };
  };
  Game.prototype._drawMachinePortrait = function (ctx, type, level, fork, rect, finish) {
    var p = this._machinePortrait(type, level, fork, finish, finish && rect.w > 100); if (!p || p.w <= 0 || p.h <= 0) return;
    var scale = Math.min(rect.w / p.w, rect.h / p.h), w = p.w * scale, h = p.h * scale;
    ctx.drawImage(p.image, p.x, p.y, p.w, p.h, rect.x + (rect.w - w) / 2, rect.y + rect.h - h, w, h);
  };
  function machineAbilityGlyph(ctx, type, fork, x, y, radius) {
    ctx.save(); ctx.translate(x, y); ctx.scale(radius / 12, radius / 12);
    ctx.fillStyle = '#252423'; ctx.strokeStyle = fork ? '#a8d6dd' : '#eac583'; ctx.lineWidth = 1.35;
    ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    if (type === 'mimic' && fork) {
      ctx.moveTo(-5,-5);ctx.lineTo(-5,1);ctx.bezierCurveTo(-5,8,5,8,5,1);ctx.lineTo(5,-5);ctx.moveTo(-7,-2);ctx.lineTo(-3,-2);ctx.moveTo(3,-2);ctx.lineTo(7,-2);
    } else if (type === 'mimic' || type === 'rotor' && fork) {
      for(var i=0;i<16;i++){var a=i*Math.PI/8,r=i%2?4.8:7;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);}ctx.closePath();ctx.moveTo(2.5,0);ctx.arc(0,0,2.5,0,6.283);
    } else if (type === 'ballista' && fork) {
      ctx.arc(0,0,5,0,6.283);ctx.moveTo(-8,0);ctx.lineTo(-3,0);ctx.moveTo(3,0);ctx.lineTo(8,0);ctx.moveTo(0,-8);ctx.lineTo(0,-3);ctx.moveTo(0,3);ctx.lineTo(0,8);
    } else if (type === 'ballista') {
      ctx.moveTo(-6,5);ctx.lineTo(6,-5);ctx.lineTo(0,-5);ctx.moveTo(6,-5);ctx.lineTo(6,1);ctx.moveTo(-6,-1);ctx.lineTo(0,-6);ctx.moveTo(0,6);ctx.lineTo(6,1);
    } else if (type === 'brazier' && fork) {
      ctx.moveTo(0,-7);ctx.bezierCurveTo(-2,-2,-6,0,-5,4);ctx.bezierCurveTo(-4,8,5,8,5,3);ctx.bezierCurveTo(5,0,1,-4,0,-7);ctx.closePath();ctx.moveTo(-7,8);ctx.lineTo(7,8);
    } else if (type === 'brazier') {
      [-4,0,4].forEach(function(v){ctx.moveTo(v,5);ctx.bezierCurveTo(v-4,0,v+4,-2,v,-7);});
    } else if (type === 'crystal' && fork) {
      ctx.moveTo(-4,-7);ctx.lineTo(-4,0);ctx.quadraticCurveTo(0,7,4,0);ctx.lineTo(4,-7);ctx.moveTo(0,3);ctx.lineTo(0,8);
    } else if (type === 'crystal') {
      for(var j=0;j<6;j++){var a2=j*Math.PI/3;ctx.moveTo(0,0);ctx.lineTo(Math.cos(a2)*7,Math.sin(a2)*7);ctx.moveTo(Math.cos(a2-.35)*5,Math.sin(a2-.35)*5);ctx.lineTo(Math.cos(a2)*3,Math.sin(a2)*3);ctx.lineTo(Math.cos(a2+.35)*5,Math.sin(a2+.35)*5);}
    } else if (type === 'perch' && fork) {
      ctx.rect(-6,-6,12,12);[-2,2].forEach(function(v){ctx.moveTo(v,-6);ctx.lineTo(v,6);ctx.moveTo(-6,v);ctx.lineTo(6,v);});
    } else if (type === 'perch') {
      ctx.moveTo(-6,-5);ctx.lineTo(6,-5);ctx.lineTo(5,3);ctx.lineTo(0,7);ctx.lineTo(-5,3);ctx.closePath();ctx.moveTo(3,-8);ctx.lineTo(-1,0);ctx.lineTo(2,0);ctx.lineTo(-3,8);
    } else if (type === 'bellows' && fork) {
      ctx.moveTo(-5,6);ctx.lineTo(4,-3);ctx.moveTo(1,-6);ctx.lineTo(7,0);ctx.lineTo(4,3);ctx.lineTo(-2,-3);ctx.closePath();
    } else if (type === 'bellows') {
      [-4,0,4].forEach(function(v){ctx.moveTo(-7,v);ctx.lineTo(3,v);ctx.quadraticCurveTo(8,v,5,v-3);});
    } else if (type === 'rotor') {
      [-4,4].forEach(function(v){ctx.moveTo(v,7);ctx.lineTo(v,-6);ctx.moveTo(v-3,-2);ctx.lineTo(v,-6);ctx.lineTo(v+3,-2);});
    } else if (type === 'press' && fork) {
      ctx.ellipse(-2,3,5,2.5,0,0,6.283);ctx.moveTo(-7,3);ctx.lineTo(-7,6);ctx.quadraticCurveTo(-2,10,3,6);ctx.lineTo(3,3);ctx.moveTo(5,-7);ctx.lineTo(5,-1);ctx.moveTo(2,-4);ctx.lineTo(8,-4);
    } else {
      ctx.moveTo(-7,-4);ctx.lineTo(-5,5);ctx.lineTo(5,5);ctx.lineTo(7,-4);ctx.lineTo(3,-1);ctx.lineTo(0,-7);ctx.lineTo(-3,-1);ctx.closePath();ctx.moveTo(-5,8);ctx.lineTo(5,8);
    }
    ctx.stroke();ctx.restore();
  }
  var MACHINE_PERK_LABELS = {
    mimic: ['Bleeds enemies for 4 damage/sec', 'Recovers up to 2 stolen coins'],
    ballista: ['Every fifth shot deals double damage', 'Damage builds on the same target'],
    brazier: ['Burns enemies and blocks healing', 'Leaves burning tar on the road'],
    crystal: ['Stronger slow; stops drum boosts', 'Enemies take 25% more damage'],
    perch: ['Pierces shields and six enemies', 'Grounds flyers; doubles air damage'],
    bellows: ['Nearby machines fire 32% faster', 'Nearby machines deal 28% more'],
    rotor: ['Deals 75% more damage to flyers', 'Every fourth sweep pushes back'],
    press: ['Earns 78 gold after every wave', '62 gold per wave; 2 per kill']
  };
  function machineNumber(n) { return String(Math.round(n * 100) / 100); }
  function machineStats(tw, row) {
    if (tw.type === 'press') return [
      { label: 'Gold / wave', value: row.waveGold + 'g' },
      { label: 'Gold / kill', value: (row.killGold || 0) + 'g' }];
    if (tw.type === 'bellows') return [
      { label: row.auraDmg ? 'Damage aura' : 'Fire-rate aura', value: '+' + Math.round((row.auraDmg || row.auraRate || 0) * 100) + '%' },
      { label: 'Reach', value: String(row.range) }];
    return [{ label: 'Damage / hit', value: String(row.dmg) },
      { label: 'Attacks / sec', value: machineNumber(row.rate) },
      { label: 'Reach', value: String(row.range) }];
  }
  function machineUpgradeLines(tw) {
    var tt = TOWER_TYPES[tw.type], a = tt.levels[0], b = tt.levels[1];
    if (tw.type === 'press') return [a.waveGold + ' → ' + b.waveGold + ' gold per wave', 'Income arrives when each wave ends'];
    if (tw.type === 'bellows') return ['Fire-rate aura +' + Math.round(a.auraRate * 100) + '% → +' + Math.round(b.auraRate * 100) + '%', 'Reach ' + a.range + ' → ' + b.range + ' · affects nearby machines'];
    var extra = b.slow ? 'Slow ' + Math.round(a.slow * 100) + '% → ' + Math.round(b.slow * 100) + '%'
      : b.pierce ? 'Ground pierce ' + a.pierce + ' → ' + b.pierce
      : b.burn ? 'Adds ' + b.burn + '/sec burn' : 'Reach ' + a.range + ' → ' + b.range;
    return ['Damage ' + a.dmg + ' → ' + b.dmg + ' · ' + machineNumber(a.rate) + ' → ' + machineNumber(b.rate) + ' attacks/sec', extra + (b.slow || b.pierce || b.burn ? ' · reach ' + a.range + ' → ' + b.range : '')];
  }
  function machineForkLines(tw, row) {
    var from = TOWER_TYPES[tw.type].levels[1];
    if (tw.type === 'press') return ['Gold / wave ' + from.waveGold + ' → ' + row.waveGold,
      row.killGold ? 'Also earns ' + row.killGold + ' gold per kill' : 'Income arrives after every wave'];
    if (tw.type === 'bellows') return ['+' + Math.round(from.auraRate * 100) + '% fire rate → +' + Math.round((row.auraDmg || row.auraRate) * 100) + '% ' + (row.auraDmg ? 'damage' : 'fire rate'), 'Reach ' + from.range + ' → ' + row.range];
    return ['Damage ' + from.dmg + ' → ' + row.dmg + ' · ' + machineNumber(from.rate) + ' → ' + machineNumber(row.rate) + ' attacks/sec',
      'Reach ' + from.range + ' → ' + row.range + (row.slow ? ' · slow ' + Math.round(from.slow * 100) + '% → ' + Math.round(row.slow * 100) + '%' : row.pierce ? ' · pierce ' + from.pierce + ' → ' + row.pierce : '')];
  }
  Game.prototype._machineMenuActions = function () {
    var tw = this._machineMenuTower();
    if (!tw) return [];
    var m = this.menu, G = this._machineMenuGeom(tw), tt = TOWER_TYPES[tw.type], row = lvlRow(tw);
    var self = this, actions = [], cost = tw.level < 2 ? row.upgradeCost : 0;
    function add(id, rect, title, detail, price, disabled) {
      var label = [title, price].concat(detail || []).filter(Boolean).reduce(function (text, part) {
        return text + (/[.!?…]$/.test(text) ? ' ' : '. ') + part;
      });
      actions.push({ id: id, rect: rect, title: title, detail: detail || [], price: price || '',
        label: label, disabled: !!disabled });
    }
    add('close', G.close, G.fork || m.confirmSell || m.aimMenu ? 'Back to machine' : 'Close machine panel');
    if (G.fork) {
      var choice = m.forkChoice === 1 ? 1 : 0, fk = tt.forks[choice];
      tt.forks.forEach(function (option, i) {
        add('preview' + i, G.cards[i], option.name, ['Preview this specialization. ' + option.pitch]);
      });
      add('fork' + choice, G.buy, 'Build ' + fk.name, [fk.pitch].concat(machineForkLines(tw, fk)),
        cost + 'g' + (self.gold < cost ? ' · need ' + (cost - self.gold) + 'g' : ''), self.gold < cost);
      add('pause', G.pause, 'Pause battle');
      return actions;
    }
    if (m.aimMenu) {
      AIM_MODES.forEach(function (name, i) {
        add('aim' + i, G.aimCards[i], name, [['Closest to hoard', 'Most health', 'Newest arrival', 'Healers first'][i] + ' · carriers take priority']);
      });
      add('pause', G.pause, 'Pause battle');
      return actions;
    }
    if (m.confirmSell) {
      var refund = this._sellValue(tw);
      add('confirmSell', G.confirm, 'Sell this machine', ['You receive ' + refund + ' gold. Its upgrades are lost.', 'Gold ' + this.gold + ' → ' + (this.gold + refund)], '+' + refund + 'g');
      add('keep', G.keep, 'Keep machine', ['Return to its controls']);
    } else {
      if (tw.level < 2) add('upgrade', G.upgrade, tw.level === 0 ? 'Upgrade to Level 2' : 'Upgrade to MAX',
        tw.level === 0 ? machineUpgradeLines(tw) : tw.level === 1 ? ['Compare two permanent paths', this.gold < cost ? 'Need ' + (cost - this.gold) + 'g more to buy one' : 'Choose what this machine does best'] : [row.pitch, 'Fully upgraded · this path is permanent'],
        tw.level < 2 ? cost + 'g' : 'MAX', tw.level === 2 || tw.level === 0 && this.gold < cost);
      if (G.aimed) add('aim', G.aim, 'Aim: ' + AIM_MODES[tw.targeting | 0],
        [['Closest to hoard', 'Most health', 'Newest arrival', 'Healers first'][tw.targeting | 0] + ' · carriers take priority']);
      var assigned = this.hero.manTid === tw.tid;
      add('crew', G.crew, this.hero.downT > 0 ? 'Wick is recovering' : assigned ? this.hero.manned ? 'Release Wick' : 'Cancel crew order' : 'Send Wick here',
        [this.hero.downT > 0 ? 'Crew available when Wick recovers' : assigned ? this.hero.manned ? 'Wick returns to the floor' : 'Bonus starts when Wick arrives'
          : tw.type === 'bellows' ? '+60% aura strength' : tw.type === 'press' ? '+50% gold income' : '+70% fire rate · +30% damage'], '', this.hero.downT > 0);
      add('sell', G.sell, 'Sell…', [this._sellValue(tw) + 'g refund']);
    }
    add('pause', G.pause, 'Pause battle');
    return actions;
  };
  Game.prototype._machineMenuBack = function () {
    if (this.menu && (this.menu.forkFor !== undefined || this.menu.confirmSell || this.menu.aimMenu))
      this.menu = { towerIdx: this.menu.forkFor !== undefined ? this.menu.forkFor : this.menu.towerIdx };
    else this.menu = null;
  };
  Game.prototype._sendWick = function (tw) {
    if (!tw || (tw.own|0)!==0 || this.hero.downT>0 || this.hero.manTid===tw.tid) return;
    this.hero.manTid=tw.tid; this.hero.manned=false;
    Sfx.play('latch');
  };
  Game.prototype._releaseWick = function (tw) {
    var h=this.hero, aboard=h.manned;
    h.manTid=-1; h.manned=false;
    h.tx=h.x; h.ty=h.y;
    if(!aboard)return;
    var side=TOWER_TYPES[tw.type].mount.dx<0?-1:1;
    var steps=[[48,10],[48,-10],[44,22],[44,-22],[42,-30],[36,33],[31,38],[24,42],[16,48],[0,51]];
    var best=-1, ground=MAP.pads.concat(this.towers);
    for(var i=0;i<steps.length;i++)for(var sign=1;sign>=-1;sign-=2){
      var x=tw.x+steps[i][0]*side*sign, y=tw.y+steps[i][1];
      if(x<FLOOR.left||x>FLOOR.right||y<120||y>FLOOR.bottom||sideAt(x,y)!==0)continue;
      var gap=42*42, behind=false;
      for(var j=0;j<ground.length;j++){
        var dx=x-ground[j].x,dy=y-ground[j].y;
        gap=Math.min(gap,dx*dx+dy*dy);
        if(j>=MAP.pads.length&&Math.abs(dx)<40&&dy<0&&dy>-96)behind=true;
      }
      var score=gap;
      if(gap>=42*42){
        score+=Math.min(30*30,this._roadD2(x,y,0))+(behind?0:20*20);
        for(var k=0;k<MAP.torches.length;k++){
          var post=MAP.torches[k];
          if(Math.abs(x-post[0])<32&&Math.abs(y-post[1])<52){score--;break;}
        }
      }
      if(score>best){h.tx=x;h.ty=y;best=score;}
    }
  };
  Game.prototype._handleMachineMenuTap = function (tap) {
    var tw = this._machineMenuTower();
    if (!tw) { this.menu = null; return; }
    var G = this._machineMenuGeom(tw), actions = this._machineMenuActions(), hit = null;
    for (var i = 0; i < actions.length; i++) {
      var r = actions[i].rect;
      if (tap.x >= r.x && tap.x <= r.x + r.w && tap.y >= r.y && tap.y <= r.y + r.h) { hit = actions[i]; break; }
    }
    if (!hit) {
      if (!G.panels.some(function (r) { return tap.x >= r.x && tap.x <= r.x + r.w && tap.y >= r.y && tap.y <= r.y + r.h; })) {
        this.menu = null;
        var next = this._towerHitAt(tap);
        if (next >= 0) this.menu = { towerIdx: next };
      }
      return;
    }
    if (hit.disabled) return;
    var id = hit.id, index = this.menu.forkFor !== undefined ? this.menu.forkFor : this.menu.towerIdx;
    var prev = this._machinePageTap, self = this;
    if (prev && prev.menu === this.menu && this.worldT < prev.until &&
        Math.hypot(tap.x-prev.x, tap.y-prev.y) < 18*G.u) return;
    this._machinePageTap = null;
    function protectPage() {
      if (self.menu) self._machinePageTap = {
        menu: self.menu, x: tap.x, y: tap.y, until: self.worldT + 0.32*self.speed
      };
    }
    if (id === 'close' || id === 'back' || id === 'keep') { this._machineMenuBack(); protectPage(); return; }
    if (id === 'pause') { this.setPaused(true); return; }
    if (id === 'sell') { this.menu.confirmSell = true; protectPage(); return; }
    if (id === 'confirmSell') {
      var refund=this._sellValue(tw);
      this.gold+=refund;this.towers.splice(index,1);
      this.fxQueue.push({k:'float',x:tw.x,y:tw.y-32,txt:'Sold · +'+refund+'g',c:'#ffda7c'});
      if (this.hero.manTid === tw.tid) {
        this.hero.manTid = -1; this.hero.manned = false;
        this.hero.tx = this.hero.x; this.hero.ty = this.hero.y;
      }
      Sfx.play('sell'); this.menu = null; return;
    }
    if (/^preview[01]$/.test(id)) { this.menu.forkChoice = Number(id.slice(-1)); Sfx.play('latch'); return; }
    if (id === 'aim') { this.menu.aimMenu = true; protectPage(); Sfx.play('latch'); return; }
    if (/^aim[0-3]$/.test(id)) {
      tw.targeting = Number(id.slice(-1)); this.menu = { towerIdx: index };
      protectPage();
      Sfx.play('latch'); return;
    }
    if (id === 'crew') {
      if (this.hero.manTid === tw.tid) {
        this._releaseWick(tw);
        Sfx.play('latch');
      } else this._sendWick(tw);
      this.menu = null; return;
    }
    if (id === 'upgrade' && tw.level === 1) { this.menu = { forkFor: index }; protectPage(); Sfx.play('latch'); return; }
    var row = lvlRow(tw);
    if ((id === 'upgrade' && tw.level === 0 || /^fork[01]$/.test(id) && tw.level === 1) && this.gold >= row.upgradeCost) {
      this.gold -= row.upgradeCost; tw.level++;
      if (tw.level === 2) {
        tw.fork = Number(id.slice(-1));
        this.fxQueue.push({ k: 'float', x: tw.x, y: tw.y - 52, txt: lvlRow(tw).name + '!', c: tw.fork ? '#a8e6ff' : '#ffd75e' });
      }
      this.fxQueue.push({ k: 'place', x: tw.x, y: tw.y }); Sfx.play('upg');
      this.menu = { towerIdx: index };
      if (tw.level === 2) protectPage();
    }
  };
  Game.prototype._forkCards = function (tw) {
    return this._machineMenuGeom(this._machineMenuTower() || tw).cards;
  };
  Game.prototype._menuBtnPos = function (pad, i, n) {
    var ids = n === 3 ? ['upgrade', 'crew', 'sell'] : ['upgrade', 'aim', 'crew', 'sell'];
    var id = ids[i];
    if (id === 'sell' && this.menu && this.menu.confirmSell) id = 'confirmSell';
    var action = this._machineMenuActions().filter(function (a) { return a.id === id; })[0];
    var r = action ? action.rect : { x: pad.x, y: pad.y, w: 0, h: 0 };
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  };

  Game.prototype._machineAttackSource = function (tw, tx) {
    var s = 1 + tw.level * .12;
    if (tw.type === 'mimic') return { x: tw.x + (tx >= tw.x ? 1 : -1) * 4 * s, y: tw.y + 8 - 54 * 700 / 503 * .60 * s };
    if (tw.type === 'rotor') return { x: tw.x - 54 * .045 * s, y: tw.y + 8 - 54 * 700 / 588 * .765 * s };
    return { x: tw.x, y: tw.y + 8 - 54 * 700 / 649 * .76 * s };
  };

  Game.prototype._cosmetic = function (dtRaw) {
    for (var q = 0; q < this.fxQueue.length; q++) {
      var fx = this.fxQueue[q];
      if (R3D.on && R3D.ready) R3D.event(fx);
      if (fx.attack === 'bite' || fx.attack === 'blade' || fx.attack === 'chill') {
        var mt = fx.attack === 'bite' ? .18 : .24;
        this.particles.push({ kind: 'machineAttack', attack: fx.attack,
          x: fx.sx, y: fx.sy, contacts: fx.contacts, s: fx.scale || 1,
          life: mt, T: mt });
        continue;
      }
      if (fx.k === 'grind') {
        for (var gi = 0; gi < 9; gi++) {
          var ga = -Math.PI * 0.5 + (Math.random() - 0.5) * 2.2;
          var gsp = 55 + Math.random() * 95;
          this.particles.push({ kind: 'dot', x: fx.bodyX === undefined ? fx.x : fx.bodyX, y: fx.bodyY === undefined ? fx.y : fx.bodyY,
            vx: Math.cos(ga) * gsp, vy: Math.sin(ga) * gsp - 15,
            r: 0.7 + Math.random() * 1.5,
            life: 0.13 + Math.random() * 0.2, T: 0.33,
            c: gi < 2 ? '#e8eef5' : (gi < 6 ? '#ffb14e' : '#ff7b2e') });
        }
        continue;
      }
      if (fx.k === 'hit' || fx.k === 'bite') {
        var hn = Math.sqrt((fx.dx || 0) * (fx.dx || 0) + (fx.dy || 0) * (fx.dy || 0));
        if (hn > 0.001) {
          var hang = Math.atan2(fx.dy, fx.dx);
          var hcount = fx.big ? 11 : 7;
          for (var hi = 0; hi < hcount; hi++) {
            var back = hi >= hcount - 2;
            var ha = hang + (back ? Math.PI : 0) + (Math.random() - 0.5) * (back ? 1.6 : 1.1);
            var hsp = (back ? 40 : 95 + (fx.big ? 70 : 0)) * (0.55 + Math.random() * 0.9);
            this.particles.push({ kind: 'dot', x: fx.x, y: fx.y,
              vx: Math.cos(ha) * hsp, vy: Math.sin(ha) * hsp - 22,
              r: 0.9 + Math.random() * (fx.big ? 2.4 : 1.5),
              life: 0.16 + Math.random() * 0.16, T: 0.34,
              c: hi < 2 ? '#fff4d0' : (fx.c || '#ffb14e') });
          }
          if (fx.big) this.particles.push({ kind: 'ring', x: fx.x, y: fx.y, r: 3, R: 26,
                                            life: 0.20, T: 0.20, c: '#ffcf6a' });
        } else this._burst(fx.x, fx.y, fx.c || '#ffb14e', 5, 60);
      }
      else if (fx.k === 'coinfly') {
        if(RM)continue;
        for (var cf=0;cf<fx.n;cf++) {
          var home=fx.flow==='recover'?this._treasurePoint(fx.ln,cf):null;
          var duration=.49+.04*cf+Math.random()*.045;
          this.particles.push({
            kind:'coin',flow:fx.flow,x:fx.x,y:fx.y,tx:home?home.x:fx.tx,ty:home?home.y:fx.ty,
            arc:22+Math.random()*17,bend:(cf%2?-1:1)*(12+Math.random()*21),life:duration,T:duration,
          });
        }
      }
      else if (fx.k === 'death') {
        this._burst(fx.x, fx.y, '#ffd75e', fx.boss ? 26 : 9, 90);
        if (fx.g>0 && this._sameSide(fx.ln, 0)) {
          this.floats.push({ x: fx.x, y: fx.y, txt: '+' + fx.g, c: '#ffd75e', t: 1 });
          this.fxQueue.push({ k:'coinfly',flow:'earn',x:fx.x,y:fx.y,n:fx.boss?6:2 });
        }
        if (fx.boss) this.shake = Math.min(1, this.shake + 0.7);
      }
      else if (fx.k === 'herodown') {
        this._burst(fx.x, fx.y - 12, '#ff7b7b', 18, 120);
        this.floats.push({ x: fx.x, y: fx.y - 40, txt: 'WICK IS DOWN!', c: '#ff7b7b', t: 1.8 });
        this.shake = Math.min(1, this.shake + 0.5);
      }
      else if (fx.k === 'boom') { this._burst(fx.x, fx.y, '#ff8a3c', 14, 110); this.shake = Math.min(1, this.shake + 0.25); }
      else if (fx.k === 'steal') {
        var sn = fx.n || 1, sc = Math.min(8, 2 + Math.round(sn * 0.3));
        for (var sp2=0;!RM&&sp2<sc;sp2++) {
          var point=this._treasurePoint(fx.ln,sp2);
          var scoop=.21+sp2*.031;
          this.particles.push({
            kind:'coin',flow:'steal',x:point.x,y:point.y,tx:fx.x,ty:fx.y-18,
            arc:15+Math.random()*12,bend:0,life:scoop,T:scoop
          });
        }
        this._burst(fx.x, fx.y, '#ff5b5b', 4, 70);
        this.floats.push({ x: fx.x, y: fx.y - 60, txt: '-' + sn + ' treasure!', c: '#ff7b7b', t: 1.4, notice: true });
        this.shake = Math.min(1, this.shake + 0.12 + 0.014 * sn);
      }
      else if (fx.k === 'recover') {
        this._burst(fx.x, fx.y, '#9ef58f', 10, 90);
        this.particles.push({ kind: 'ring', x: fx.x, y: fx.y, r: 8, R: 26, life: 0.25, T: 0.25, c: '#fff8dc' });
        this.floats.push({ x: fx.x, y: fx.y, txt: '+' + fx.n + ' recovered!', c: '#9ef58f', t: 1.4 });
        this.fxQueue.push({ k:'coinfly',flow:'recover',ln:fx.ln,x:fx.x,y:fx.y,n:Math.min(5,fx.n) });
      }
      else if (fx.k === 'escape') {
        var en2 = fx.n || 1;
        this.floats.push({ x: fx.x + 30, y: fx.y - 20, txt: 'stolen!', c: '#ff5b5b', t: 1.2, notice: true });
        this.shake = Math.min(1, this.shake + 0.10 + 0.030 * en2);
        this.fxQueue.push({ k: 'coinfly', flow:'escape', x: fx.x, y: fx.y, n: Math.min(8, en2),
          tx: fx.x + (fx.x < WORLD_W / 2 ? -110 : 110), ty: fx.y + 90 });
      }
      else if (fx.k === 'breath') {
        WICK_CASTS.set(this.hero,{x:fx.x,y:fx.y,r:fx.r});
        this._lookAtRaider(fx);
        this._breathT = BREATH_BEAT;
        this.shake = Math.min(1, this.shake + 0.35);
      }
      else if (fx.k === 'mother') {
        this.particles.push({ kind: 'flash', life: 0.9, T: 0.9 });
        this.particles.push({ kind: 'ring', x: MAP.keep.x + 55, y: MAP.keep.y - 68, r: 20, R: 900, life: 0.9, T: 0.9, c: '#ff9a3c' });
        this._burst(MAP.keep.x + 55, MAP.keep.y - 68, '#ffcf6a', 40, 220);
        this.floats.push({ x: WORLD_W / 2, y: 340, txt: 'MOTHER STIRS…', c: '#ffcf6a', t: 2.2 });
        this.shake = 1;
      }
      else if (fx.k === 'place') this._burst(fx.x, fx.y, '#c9b8ff', 10, 80);
      else if (fx.k === 'blink') {
        if(!RM)this.particles.push({kind:'blink',x1:fx.x1,y1:fx.y1,x2:fx.x2,y2:fx.y2,life:.28,T:.28});
      }
      else if (fx.k === 'pulse') this.particles.push({ kind: 'ring', x: fx.x, y: fx.y, r: 10, R: fx.r, life: 0.35, T: 0.35, c: fx.c || '#a8e6ff' });
      else if (fx.k === 'spit') this.particles.push({ kind: 'tracer', x1: fx.x1, y1: fx.y1, x2: fx.x2, y2: fx.y2, life: 0.1, T: 0.1, c: '#ffb14e' });
      else if (fx.k === 'snap') {
        var sang = fx.stone ? Math.atan2(-.10,fx.tx>=fx.x?1:-1) : Math.atan2(fx.ty-fx.y,fx.tx-fx.x);
        this.particles.push({ kind: 'tracer', x1: fx.x, y1: fx.y,
          x2: fx.x + Math.cos(sang) * 16, y2: fx.y + Math.sin(sang) * 16,
          life: 0.06, T: 0.06, c: fx.stone?'rgba(184,204,218,.55)':'rgba(255,240,200,0.9)' });
        for (var sn = 0; sn < 3; sn++) {
          var sa2 = sang + Math.PI + (Math.random() - 0.5) * 1.5;
          this.particles.push({ kind: 'dot', x: fx.x, y: fx.y,
            vx: Math.cos(sa2) * (18 + Math.random() * 26), vy: Math.sin(sa2) * (18 + Math.random() * 26) - 8,
            r: 0.8 + Math.random(), life: 0.16, T: 0.16, c: 'rgba(214,196,160,0.8)' });
        }
      }
      else if (fx.k === 'muzzle') {
        if (fx.hero) {
          if(!(this._breathT>0))this._lookAtRaider(fx);
          this._spitT = SPIT_BEAT;
        }
        var mouth = fx.hero ? this._crewFlightMuzzle()||this._muzzle(true) : fx;
        var mang = Math.atan2(fx.ty - mouth.y, fx.tx - mouth.x);
        for (var mz = 0; mz < 5; mz++) {
          var ma = mang + (Math.random() - 0.5) * 0.7;
          this.particles.push({ kind: 'dot', x: mouth.x, y: mouth.y, vx: Math.cos(ma) * (40 + Math.random() * 70),
            vy: Math.sin(ma) * (40 + Math.random() * 70) - 12, r: (1.4 + Math.random() * 1.8) * (fx.hero ? .53 : 1),
            wickLip: fx.hero ? mouth : null,
            life: 0.16 + Math.random() * 0.1, T: 0.26, c: mz < 2 ? '#fff0b0' : '#ff8a3c' });
        }
      }
      else if (fx.k === 'fireburst') {
        this.particles.push({ kind: 'ring', x: fx.x, y: fx.y, r: 3, R: 20, life: 0.22, T: 0.22, c: '#ffb14e' });
        for (var fb = 0; fb < 9; fb++) {
          var fa = Math.random() * 6.283;
          this.particles.push({ kind: 'dot', x: fx.x, y: fx.y, vx: Math.cos(fa) * (30 + Math.random() * 80),
            vy: Math.sin(fa) * (30 + Math.random() * 80) - 30, r: 1.3 + Math.random() * 2.2,
            life: 0.22 + Math.random() * 0.18, T: 0.4, c: fb < 3 ? '#fff0b0' : fb < 7 ? '#ff8a3c' : '#d64545' });
        }
      }
      else if (fx.k === 'float') {
        var fy = fx.y;
        for (var fq = 0; fq < this.floats.length; fq++) {
          var of2 = this.floats[fq];
          if (Math.abs(of2.x - fx.x) < 70 && Math.abs(of2.y - fy) < 15) { fy = of2.y - 16; fq = -1; }
        }
        this.floats.push({ x: fx.x, y: fy, txt: fx.txt, c: fx.c, t: 1.6, notice: true, placement: fx.placement });
      }
    }
    this.fxQueue.length = 0;

    var goldIcon=null;
    if(this.state!=='paused')this._purseLight=Math.max(0,(this._purseLight||0)-dtRaw);
    for (var i = this.particles.length - 1; i >= 0; i--) {
      var pa = this.particles[i];
      if ((pa.kind === 'machineAttack'||pa.kind==='coin'||pa.kind==='blink') && this.state === 'paused') continue;
      pa.life -= dtRaw;
      if (pa.kind === 'dot') { pa.x += pa.vx * dtRaw; pa.y += pa.vy * dtRaw; pa.vy += 160 * dtRaw; }
      else if (pa.kind === 'coin') {
        if(pa.flow==='earn'){
          if(!goldIcon)goldIcon=this._hudGeom().goldIcon;
          pa.tx=goldIcon.x-this.view.ox;pa.ty=goldIcon.y-this.view.oy;
          if(pa.life<=0&&!RM)this._purseLight=.18;
        }
        var ct=clamp(1-pa.life/pa.T,0,1),bow=4*ct*(1-ct);
        pa.cx=pa.x+(pa.tx-pa.x)*ct+pa.bend*bow;
        pa.cy=pa.y+(pa.ty-pa.y)*ct-pa.arc*bow;
      }
      if (pa.life <= 0) this.particles.splice(i, 1);
    }
    for (var f = this.floats.length - 1; f >= 0; f--) {
      var fl = this.floats[f];
      if (this.state !== 'paused') { fl.t -= dtRaw; if (!RM) fl.y -= 26 * dtRaw; }
      if (fl.t <= 0) this.floats.splice(f, 1);
    }
    for (var hk = this.husks.length - 1; hk >= 0; hk--) {
      var hu = this.husks[hk];
      hu.t -= dtRaw;
      if (hu.t <= 0) this.husks.splice(hk, 1);
    }
    for (var os = 0; os < this.towers.length; os++) {
      if (this.towers[os]._oc && Math.random() < dtRaw * 5) {
        var osp = this.towers[os];
        this.particles.push({ kind: 'dot', x: osp.x + (Math.random() - 0.5) * 22, y: osp.y - 20 - Math.random() * 18, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30, r: 1.2 + Math.random() * 1.4, life: 0.3, T: 0.3, c: '#ffcf6a' });
      }
    }
    for (var ci = 0; ci < this.enemies.length; ci++) {
      var ce2 = this.enemies[ci];
      if (ce2.hp <= 0) continue;
      if (!ce2.flyer && (ce2.type === 'brute' || ce2.type === 'boss') && ce2.grabT <= 0 && Math.random() < dtRaw * 5) {
        this.particles.push({ kind: 'dot', x: ce2.px + (Math.random() - 0.5) * 10, y: ce2.py + 2, vx: (Math.random() - 0.5) * 30, vy: -10 - Math.random() * 18, r: 1.5 + Math.random() * 2, life: 0.3 + Math.random() * 0.2, T: 0.5, c: 'rgba(120,100,80,0.5)' });
      }
    }
    this.shake = Math.max(0, this.shake - dtRaw * 2.2);
    if (this.state !== 'paused') {
      if (this._breathT > 0) this._breathT = Math.max(0, this._breathT - dtRaw);
      if (this._spitT > 0) this._spitT = Math.max(0, this._spitT - dtRaw * (this.speed===2 ? 4/3 : 1));
    }
    if (this.state === 'won' || this.state === 'lost') this._resultT = (this._resultT || 0) + dtRaw;
    if (this.state === 'won' && !this.isRival && this.result && this._settledFor !== this.result &&
        this._resultT >= RESULT_SETTLED_AT) {
      this._settledFor = this.result;
      if (heldWell(this.result) && !this._lbAsk && !PlayerGuide.isOpen()) KeepLedger.settled();
    }
    var playing = this.state === 'playing' || this.state === 'paused';
    var scene = playing ? 'keep' : this.state === 'won' ? 'won' : this.state === 'lost' ? 'lost' : 'hall';
    if (scene !== this._mScene) { this._mScene = scene; Sfx.scene(scene); }
    Sfx.setPhase({
      playing: this.state === 'playing',
      waveActive: this.waveActive,
      wave: this.wave,
      boss: !!this._bossWave,
      hoardFrac: Math.max(0, Math.min(1, this.hoard / CFG.startHoard)),
      duel: this.mode === 'duel',
      deficit: this.mode === 'duel'
        ? (this.rivalHoard - this.hoard) / CFG.startHoard : 0,
    });
    if (this._mCue) { var c = this._mCue; this._mCue = null; Sfx.cue(c.name, c); }
    if (this._mClear) { this._mClear = false; Sfx.clear(); }
  };
  var HERO_H = 57.994;
  var MUZZLE_UP = 0.685, MUZZLE_FWD = 0.285;
  var MUZZLE_B_UP = 1-523/1322, MUZZLE_B_FWD = .5-323/1190;
  var HERO_ASPECT = 783 / 730;
  var HERO_MAN_ASPECT = 951 / 746;
  Game.prototype._wickAnchor = function (x, y, manTid) {
    var tw = (manTid >= 0) ? this._towerByTid(manTid) : null;
    if (!tw) return { x: x, y: y, s: 1, lift: 0, tw: null };
    var mnt = TOWER_TYPES[tw.type].mount || { dx: 0, up: 32 };
    var g = 1 + tw.level * 0.12;
    return { x: tw.x + mnt.dx * g, y: tw.y, s: MAN_SCALE, lift: mnt.up * g, tw: tw };
  };
  function paintedWick(game) {
    var h=game.hero,bank=RAIDER_FRAMES.get(game),f=machineFrame(game);
    if(f>=1||bank.wick!==h||h.manned||h.downT>0||bank.held||
       Math.abs(bank.wx-h.x)>3||Math.abs(bank.wy-h.y)>3)return h;
    var view=bank.wickView;
    view.x=bank.wx+(h.x-bank.wx)*f;view.y=bank.wy+(h.y-bank.wy)*f;
    return view;
  }
  Game.prototype._heroAnchor = function (simulation) {
    var h = simulation?this.hero:paintedWick(this);
    return this._wickAnchor(h.x, h.y, h.manned ? h.manTid : -1);
  };

  Game.prototype._heroFacing = function () {
    var h = this.hero;
    var tw = h.manned ? this._towerByTid(h.manTid) : null;
    if (tw) {
      var mdx = (TOWER_TYPES[tw.type].mount || { dx: 0 }).dx;
      return mdx >= 0 ? -1 : 1;
    }
    return (h.face | 0) || -1;
  };

  var WICK_LOOKS = new WeakMap();
  Game.prototype._lookAtRaider = function(fx) {
    var a=this._crewFlightMuzzle()||this._heroAnchor();
    if(!Number.isFinite(fx.tx))return;
    var x=fx.tx-a.x;
    var h=this.hero;
    WICK_LOOKS.set(h,{at:this.worldT,f:Math.abs(x)<2?this._heroFacing():x<0?-1:1,
      post:h.manned?h.manTid:-1,settle:this.worldT+1/h.rate+.16});
  };
  Game.prototype._wickLook = function(fallback) {
    var h=this.hero,look=WICK_LOOKS.get(h);
    if(!look||h.downT>0||this.worldT<look.at)return fallback;
    if(this._breathT>0||this._spitT>0)return look.f;
    if(h.manned)return look.post===h.manTid && this.worldT<look.settle ? look.f : fallback;
    if(h.manTid>=0||look.post>=0)return fallback;
    var stationary=Math.hypot(h.x-h.tx,h.y-h.ty)<=2;
    return this.worldT-look.at<(stationary ? .58 : .26)?look.f:fallback;
  };
  var CREW_NECK_X=424;
  function crewLipX(turn) { return turn?CREW_NECK_X*2-312:312; }
  Game.prototype._muzzle = function (onBreath) {
    var h = this.hero;
    var a = this._heroAnchor(!onBreath);
    var hh = HERO_H * a.s;
    var mw2 = hh * (a.tw ? HERO_MAN_ASPECT : onBreath ? 1190/1322 : HERO_ASPECT);
    var f = this._heroFacing();
    if(onBreath){
      var look=this._wickLook(f);
      if(a.tw)return {x:a.x+f*(475.5-crewLipX(f!==look))*hh/746,y:a.y+5-a.lift+(302/746-1)*hh,f:look};
      f=look;
    }
    var mf = onBreath ? MUZZLE_B_FWD : MUZZLE_FWD;
    var mu = onBreath ? MUZZLE_B_UP : MUZZLE_UP;
    return { x: a.x + f * (mw2 * mf), y: a.y + 5 - a.lift - hh * mu, f: f };
  };

  Game.prototype._burst = function (x, y, c, n, v) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, s = v * (0.4 + Math.random() * 0.8);
      this.particles.push({ kind: 'dot', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, r: 1.5 + Math.random() * 2.5, life: 0.35 + Math.random() * 0.35, T: 0.7, c: c });
    }
  };

  Game.prototype.draw = function (alpha) {
    if (!this.isRival) PlayerGuide.sync(this);
    if (this.mode==='friends') Friends.progress(this);
    var ctx = this.ctx, v = this.view;
    var menuish = this._ownsViewport();
    var use3d = R3D.on && R3D.ready && !menuish;
    if (R3D.on && !menuish) R3D.sync(this, alpha);
    ctx.setTransform(v.dpr * v.scale, 0, 0, v.dpr * v.scale, 0, 0);
    if (use3d) {
      ctx.clearRect(0, 0, v.w, v.h);
    } else if (menuish) {
      ctx.clearRect(0, 0, v.w, v.h);
    } else {
      ctx.fillStyle = '#17100e';
      ctx.fillRect(0, 0, v.w, v.h);
      if (!v.board && ART.images.bg) {
        var bimg2 = ART.images.bg;
        var bs2 = Math.max(v.w / bimg2.width, v.h / bimg2.height);
        var bw2 = bimg2.width * bs2, bh2 = bimg2.height * bs2;
        ctx.drawImage(bimg2, (v.w - bw2) / 2, (v.h - bh2) / 2, bw2, bh2);
        drawPaintedFire(ctx,bimg2,'cavern',(v.w-bw2)/2,(v.h-bh2)/2,bw2,bh2,RM?0:this.worldT,.31,0,true);
        ctx.fillStyle = 'rgba(10,6,4,0.45)';
        ctx.fillRect(0, 0, v.w, v.h);
      }
    }
    ctx.save();
    var sk = (RM || this.shakeOff) ? 0 : this.shake;
    var shx = sk > 0 ? (Math.random() - 0.5) * 8 * sk : 0;
    var shy = sk > 0 ? (Math.random() - 0.5) * 6 * sk : 0;
    ctx.translate(v.ox + shx, v.oy + shy);

    if (menuish) {
    } else if (use3d) {
      this._drawOverlay3d(ctx);
    } else {
    this._drawCavern(ctx);
    this._drawPath(ctx);
    if ((this.shopPick>=0 || this._buildDrag) && this.state==='playing') this._drawBuildGround(ctx);
    for (var kq = 0; kq < (MAP.keeps ? MAP.keeps.length : 1); kq++) this._drawMoundAndKeep(ctx, kq);
    this._drawSceneTorches(ctx);
    this._drawMouthAlarm(ctx);
    this._drawTar(ctx);
    for (var kr2 = 0; kr2 < (MAP.keeps ? MAP.keeps.length : 1); kr2++) this._drawKeep(ctx, kr2);
    this._drawPads(ctx);
    if (!this.isRival) this._drawWorldHints(ctx);
    this._drawEntities(ctx);
    if (this.state !== 'won' && this.state !== 'lost') {
      this._drawParticles(ctx);
      if (this.shopPick>=0 && !this._buildDrag) this._drawPadPrices(ctx);
    }
    if (this._buildDrag) this._drawBuildPreview(ctx);
    }
    if (this.state === 'menu') this._drawTitle(ctx);
    if (this.state === 'forge') this._drawForge(ctx);
    if (this.state === 'trials') this._drawTrials(ctx);
    if (this.state === 'cavern') this._drawCavernRoom(ctx);
    if (this.state === 'duel') this._drawDuelSelect(ctx);
    if (this.state === 'won' || this.state === 'lost') this._drawResult(ctx);
    if (this._lbAsk && (this.state === 'menu' || this.state === 'won' || this.state === 'lost')) this._drawLbAsk(ctx);
    ctx.restore();

    if (!v.board && v.oy > 2 && !this._ownsViewport() && this.state !== 'won' && this.state !== 'lost') {
      var gt2 = ctx.createLinearGradient(0, v.oy - 14, 0, v.oy + 10);
      gt2.addColorStop(0, 'rgba(10,6,4,0.5)');
      gt2.addColorStop(1, 'rgba(10,6,4,0)');
      ctx.fillStyle = gt2;
      ctx.fillRect(0, v.oy - 14, v.w, 24);
      var gb2 = ctx.createLinearGradient(0, v.oy + WORLD_H - 10, 0, v.oy + WORLD_H + 14);
      gb2.addColorStop(0, 'rgba(10,6,4,0)');
      gb2.addColorStop(1, 'rgba(10,6,4,0.5)');
      ctx.fillStyle = gb2;
      ctx.fillRect(0, v.oy + WORLD_H - 10, v.w, 24);
    }
    if (!this.isRival) this._drawHudView(ctx);
    if (!this.isRival && (this.state === 'playing' || this.state === 'paused')) {
      ctx.save();ctx.translate(v.ox,v.oy);this._drawFeedback(ctx);ctx.restore();
    }
    if (!this.isRival && this.menu && this.state === 'playing') {
      ctx.save(); ctx.translate(v.ox, v.oy); this._drawMenus(ctx); ctx.restore();
    }

    if (_dev) {
      var miss = Object.keys(ART.missing);
      if (miss.length) {
        ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
        ctx.fillStyle = 'rgba(255,80,80,0.85)'; ctx.font = '11px monospace';
        ctx.fillText('missing art: ' + miss.slice(0, 6).join(' ') + (miss.length > 6 ? ' +' + (miss.length - 6) : ''), 8, v.ch - 10);
      }
    }
  };

  function roadSurfaceSamples(ln) {
    var out=[],len=LANES[ln].len,steps=Math.ceil(len/5);
    function wear(d,salt){var p=d/13,k=Math.floor(p),t=p-k;t=t*t*(3-2*t);return(noise01(k*37+ln*101,salt)*(1-t)+noise01((k+1)*37+ln*101,salt)*t-.5)*3.2;}
    for(var i=0;i<=steps;i++){
      var d=len*i/steps,p=pathPointAt(d,ln),a=pathPointAt(Math.max(0,d-3),ln),b=pathPointAt(Math.min(len,d+3),ln),dx=b.x-a.x,dy=b.y-a.y,mag=Math.sqrt(dx*dx+dy*dy)||1;
      out.push({x:p.x,y:p.y,nx:-dy/mag,ny:dx/mag,l:wear(d,641),r:wear(d,977),d:d});
    }return out;
  }
  function fillRoadSurface(c,samples,width,style,lane) {
    c.fillStyle=style;c.beginPath();
    var count=samples.length;
    var last=samples[count-1];
    while(count>3 && last.d-samples[count-2].d<22) count--;
    for(var side=0;side<2;side++)for(var n=0;n<count;n++){
      var i=side?count-1-n:n,p=samples[i],off=(width*.5+(side?p.r:p.l))*(side?-1:1),x=p.x+p.nx*off,y=p.y+p.ny*off;
      if(!side&&!n)c.moveTo(x,y);else c.lineTo(x,y);
    }c.closePath();c.fill();
    var shoulder=samples[count-1],r=width*.5;
    c.beginPath();c.arc(shoulder.x,shoulder.y,r,0,Math.PI*2);c.fill();
    var gate=keepOf(lane);
    c.beginPath();c.ellipse(gate.x-10,gate.y+34,r+19,r*1.08,0,0,Math.PI*2);c.fill();
  }

  var pavingTiles = new WeakMap();
  function pavingTile(img) {
    var tile = pavingTiles.get(img);
    if (tile) return tile;
    var w = 340, h = 238;
    tile = document.createElement('canvas');
    tile.width = w; tile.height = h;
    var c = tile.getContext('2d');
    c.drawImage(img, 0, 0, w, h);
    var paint = c.getImageData(0, 0, w, h), pixels = paint.data;
    function join(span, stride, rows, next, overlap) {
      var cost = new Float32Array(rows * overlap), parent = new Int32Array(cost.length);
      var offset = (span - overlap) * stride;
      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < overlap; x++) {
          var n = y * overlap + x, a = y * next + x * stride, b = a + offset;
          var err = Math.abs(pixels[a] - pixels[b]) + Math.abs(pixels[a+1] - pixels[b+1]) + Math.abs(pixels[a+2] - pixels[b+2]);
          var prev = n - overlap;
          if (y && x && cost[n-overlap-1] < cost[prev]) prev = n-overlap-1;
          if (y && x+1 < overlap && cost[n-overlap+1] < cost[prev]) prev = n-overlap+1;
          parent[n] = prev;
          cost[n] = err + (y ? cost[prev] : 0);
        }
      }
      var best = (rows-1)*overlap;
      for (var i=best+1; i<cost.length; i++) if (cost[i] < cost[best]) best = i;
      for (var row=rows-1; row>=0; row--) {
        var end = row*next + (best % overlap)*stride;
        for (var p=row*next; p<end; p+=stride) {
          pixels[p] = pixels[p+offset]; pixels[p+1] = pixels[p+offset+1]; pixels[p+2] = pixels[p+offset+2];
        }
        best = parent[best];
      }
    }
    join(w, 4, h, w*4, 52);
    join(h, w*4, w-52, 4, 36);
    tile.width = w-52; tile.height = h-36;
    c.putImageData(paint, 0, 0);
    pavingTiles.set(img, tile);
    return tile;
  }

  function chippedShoulders(c,lanes,half,swatch) {
    for(var ln=0;ln<lanes.length;ln++){
      var path=lanes[ln];
      for(var side=-1;side<=1;side+=2){
        for(var i=3;i<path.length-16;){
          var p=path[i],key=i+ln*503+side*359;
          var off=side*(half+(side>0?p.l:p.r)+.7);
          var w=1.2+noise01(key,709)*2.8,h=1+noise01(key,449)*1.5;
          var k=4*Math.floor(noise01(key,371)*swatch.length/4);
          c.save();
          c.transform(p.ny,-p.nx,p.nx,p.ny,p.x+p.nx*off,p.y+p.ny*off+1);
          c.fillStyle='rgba(21,14,19,.68)';
          c.beginPath();c.ellipse(0,0,w+.6,h+.4,0,0,Math.PI*2);c.fill();
          c.translate(p.nx,-p.ny);
          c.fillStyle='rgb('+swatch[k]+','+swatch[k+1]+','+swatch[k+2]+')';
          c.beginPath();c.moveTo(-w,0);c.lineTo(-w*.6,-h);c.lineTo(w*.7,-h*.76);
          c.lineTo(w,h*.4);c.lineTo(w*.18,h);c.lineTo(-w*.86,h*.72);c.closePath();c.fill();
          c.clip();c.translate(-p.nx*.65,p.ny*.65);
          c.strokeStyle='rgba(255,203,152,.27)';c.lineWidth=.9;c.stroke();
          c.restore();
          i+=1+Math.floor(6*noise01(key,227));
        }
      }
    }
  }

  function cavernFinish(c, level, extent) {
    if (level < 1 || level > 3) return;
    function pool(x,y,r,tint) {
      var light=c.createRadialGradient(x,y,0,x,y,r);
      light.addColorStop(0,tint);light.addColorStop(1,'rgba(0,0,0,0)');
      c.fillStyle=light;c.fillRect(x-r,y-r,r*2,r*2);
    }
    function line(points,ink,w,dy) {
      c.strokeStyle=ink;c.lineWidth=w;c.beginPath();
      for(var j=0;j<points.length;j+=2) c[j?'lineTo':'moveTo'](points[j],points[j+1]+dy);
      c.stroke();
    }
    c.save();
    c.lineJoin='round';c.lineCap='round';
    c.globalCompositeOperation='soft-light';
    c.globalAlpha=.79;
    c.fillStyle=['','#bc884a','#1696a3','#8f3a47'][level];
    c.fillRect(extent.x,extent.y,extent.w,extent.h);
    c.globalCompositeOperation='screen';
    if(level===1){
      pool(385,160,250,'rgba(247,155,60,.23)');
      pool(82,565,224,'rgba(229,123,58,.16)');
      c.globalCompositeOperation='overlay';
      c.save();
      for(var row=0;row<=15;row++){
        var y=249+row*30;
        for(var col=0;col<6;col++){
          var x=36+col*68+(row%2?34:0);
          if(x>350)continue;
          c.globalAlpha=.42*clamp(Math.min(x-15,382-x-61,y-234,706-y)/80,0,1)*(.5+.5*noise01(row,19+col));
          var points=[x,y,x+61,y,x+65,y+4,x+65,y+26,x+61,y+29,x,y+29,x-3,y+26,x-3,y+4,x,y];
          line(points,'rgba(255,210,143,.31)',1.2,1.4);
          line(points,'rgba(24,8,3,.53)',1.6,0);
        }
      }
      c.restore();c.globalCompositeOperation='source-over';
      for(var rail=0;rail<2;rail++){
        var rx=rail?318:104;
        var brass=c.createLinearGradient(rx,250,rx,720);
        brass.addColorStop(0,'rgba(225,170,78,0)');brass.addColorStop(.32,'rgba(225,170,78,.42)');
        brass.addColorStop(.74,'rgba(225,170,78,.22)');brass.addColorStop(1,'rgba(225,170,78,0)');
        c.save();c.fillStyle=brass;
        for(var slab=249;slab<700;slab+=30)for(var edge=-1;edge<=1;edge+=2){
          var wear=noise01(slab+rx,edge+831);
          c.globalAlpha=.37+.48*wear;
          c.fillRect(rx+edge*3-.6,slab+1.5,1.25,28-6*Math.pow(1-wear,4));
        }
        c.restore();
        for(var iy=279;iy<700;iy+=60)line([rx-6,iy,rx,iy-6,rx+6,iy,rx,iy+6,rx-6,iy],brass,1.4,0);
      }
    } else if(level===2){
      pool(368,195,270,'rgba(53,192,224,.36)');
      pool(19,452,174,'rgba(50,210,210,.27)');
      pool(391,612,176,'rgba(43,146,210,.24)');
      var ice=[[398,195,-1],[5,420,1],[420,526,-1],[4,633,1]];
      for(var f=0;f<ice.length;f++){
        var start=ice[f],dir=start[2];
        for(var v=0;v<5;v++){
          var foot=start[0]+dir*v*6,base=start[1]+(v%2)*3;
          var height=[32,47,25,34,15][v]*(.56+.56*noise01(f*8+v,321)),dx=dir*(v*4-4+8*(noise01(f,832)-.5));
          var tipX=foot+dx,tipY=base-height;
          var facet=c.createLinearGradient(foot,base,tipX,tipY);
          facet.addColorStop(0,'rgba(6,28,67,.06)');facet.addColorStop(.8,'rgba(67,189,211,.56)');facet.addColorStop(1,'rgba(149,238,244,.82)');
          c.fillStyle=facet;c.beginPath();c.moveTo(foot-5,base);c.lineTo(foot+dx*.65-4,base-height*.73);
          c.lineTo(tipX,tipY);c.lineTo(foot+dx*.65+5,base-height*.8);c.lineTo(foot+6,base);c.fill();
          line([foot,base,foot+dx*.8,base-height*.72,tipX,tipY],facet,1.3,0);
        }
      }
    } else {
      for(var flank=0;flank<2;flank++){
        c.save();if(flank){c.translate(WORLD_W,0);c.scale(-1,1);}
        pool(5,464,185,'rgba(250,73,17,.33)');
        pool(6,645,137,'rgba(232,82,30,.24)');
        var seam=flank?[-6,321,20,352,13,377,29,411,19,452,36,467,29,495,-4,522]:
                       [-5,374,20,395,13,421,19,448,12,477,38,508,24,522,16,560,-4,589];
        var cracks=[];
        for(var seg=0;seg<seam.length-2;seg+=2){
          for(var chip=0;chip<4;chip++){
            var t=chip/4,jitter=chip?8:0;
            cracks.push(seam[seg]*(1-t)+seam[seg+2]*t+jitter*(noise01(seg*9+chip,317)-.5),
                        seam[seg+1]*(1-t)+seam[seg+3]*t+jitter*(noise01(seg*9+chip,552)-.5));
          }
        }
        cracks.push(seam[seam.length-2],seam[seam.length-1]);
        c.globalCompositeOperation='source-over';
        line(cracks,'rgba(35,11,23,.78)',11,0);
        line(cracks,'#4d1720',7,0);
        line(cracks,'#bd3716',3,0);
        for(var b=2;b<cracks.length-2;b+=2){
          var fx=cracks[b],fy=cracks[b+1],ex=cracks[b+2],ey=cracks[b+3];
          var span=1+3.4*noise01(b,flank+710);
          for(var bank=-1;bank<=1;bank+=2){
            var lip=bank*span,reach=lip+bank*(3+noise01(b+bank,235)*6);
            c.fillStyle=bank<0?'#271526':'#351522';
            c.beginPath();c.moveTo(fx+lip,fy);c.lineTo(fx+reach,fy-3);
            c.lineTo(ex+reach*.7,ey-2);c.lineTo(ex+lip*.54,ey);c.fill();
            line([fx+lip,fy,ex+lip*.54,ey],'rgba(217,67,25,.66)',1,0);
          }
          if(b%10===4){
            line([fx,fy,fx+9,fy-5,fx+12,fy-3,fx+19,fy-9],'#48101a',2.3,0);
            line([fx,fy,fx+9,fy-5,fx+12,fy-3],'#ce4f1d',.9,0);
          }
          c.fillStyle='#ff7619';
          c.beginPath();c.moveTo(fx-span*.72,fy);c.lineTo(ex,ey+1);
          c.lineTo(fx+span*.72,fy);c.lineTo(cracks[b-2],cracks[b-1]);c.fill();
          if(span>3){
            line([fx,fy,(fx+ex)*.5,(fy+ey)*.5],'#ffbd52',1.15,0);
            c.globalCompositeOperation='screen';
            pool(fx,fy,21,'rgba(252,68,6,.42)');
            c.globalCompositeOperation='source-over';
          }
        }
        c.restore();
      }
    }
    c.restore();
  }

  Game.prototype._buildSceneCache = function () {
    var _rd = Save.equipped('road') || { id: '?' };
    var key = (ART.images.bg ? 'art' : 'proc') + (ART.images.road ? '+road' : '') + ':' + this.levelIdx
              + ':' + _rd.id + (_rd.art && ART.images[_rd.art] ? '+skin' : '');
    var view=this.view,wide=view.board&&ART.images.bg;
    var ex=wide?Math.min(128,Math.ceil(view.ox)+6):0;
    var above=wide?Math.min(160,Math.ceil(view.oy)+6):0;
    var below=wide?Math.min(310,Math.ceil(view.h-view.oy-WORLD_H)+6):0;
    key+=':'+ex+':'+above+':'+below;
    if (this._bgKey === key && this._bgCache) return;
    var rect=this._backdrop={x:-ex,y:-above,w:WORLD_W+2*ex,h:WORLD_H+above+below};
    this._bgKey = key;
    var res = 2;
    var cv = this._bgCache = document.createElement('canvas');
    cv.width = WORLD_W * res; cv.height = WORLD_H * res;
    var c = cv.getContext('2d');
    c.scale(cv.width/rect.w, cv.height/rect.h);
    c.translate(-rect.x,-rect.y);
    if (ART.images.bg) {
      var bimg=ART.images.bg,bsc=Math.max(rect.w/bimg.width,rect.h/bimg.height);
      var bw=bimg.width*bsc,bh=bimg.height*bsc;
      var art=rect.art={x:rect.x+(rect.w-bw)/2,y:rect.y+(rect.h-bh)/2,w:bw,h:bh};
      c.drawImage(bimg,art.x,art.y,art.w,art.h);
    } else {
      var g = c.createLinearGradient(0, 0, 0, WORLD_H);
      g.addColorStop(0, '#241612');
      g.addColorStop(0.45, '#2e211b');
      g.addColorStop(1, '#231913');
      c.fillStyle = g;
      c.fillRect(0, 0, WORLD_W, WORLD_H);
      for (var i = 0; i < 26; i++) {
        var rx = noise01(i * 3 + 1, 77) * WORLD_W;
        var ry = noise01(i * 3 + 2, 77) * WORLD_H;
        var rr2 = 18 + noise01(i * 3 + 3, 77) * 42;
        c.fillStyle = 'rgba(0,0,0,' + (0.10 + noise01(i, 99) * 0.12) + ')';
        c.beginPath(); c.ellipse(rx, ry, rr2, rr2 * 0.6, 0, 0, 6.283); c.fill();
      }
    }
    cavernFinish(c, this.levelIdx, rect);
    if (wide) {
      var sideShade=c.createLinearGradient(rect.x,0,rect.x+rect.w,0);
      var band=Math.min(.35,(ex+28)/rect.w);
      sideShade.addColorStop(0,'rgba(7,6,15,.6)');sideShade.addColorStop(band,'rgba(7,6,15,0)');
      sideShade.addColorStop(1-band,'rgba(7,6,15,0)');sideShade.addColorStop(1,'rgba(7,6,15,.6)');
      c.fillStyle=sideShade;c.fillRect(rect.x,rect.y,rect.w,rect.h);
    }
    var pv = this._pathCache = document.createElement('canvas');
    pv.width = WORLD_W * res; pv.height = WORLD_H * res;
    var pc = pv.getContext('2d');
    pc.scale(res, res);
    pc.lineCap = 'round'; pc.lineJoin = 'round';
    var LN = LANES,roadSamples=LN.map(function(_,i){return roadSurfaceSamples(i);});
    var bd = document.createElement('canvas');
    bd.width = WORLD_W * res; bd.height = WORLD_H * res;
    var bc = bd.getContext('2d');
    bc.scale(res, res); bc.lineCap = 'round'; bc.lineJoin = 'round';
    for(var bed=0;bed<3;bed++){
      bc.clearRect(0,0,WORLD_W,WORLD_H);
      for(var b0=0;b0<LN.length;b0++)fillRoadSurface(bc,roadSamples[b0],MAP.pathW+9-bed*3,'#17131a',b0);
      pc.globalAlpha=[.10,.13,.17][bed];pc.drawImage(bd,0,1.2,WORLD_W,WORLD_H);
    }
    pc.globalAlpha=1;
    if (ART.images.road) {
      var rl = document.createElement('canvas');
      rl.width = WORLD_W * res; rl.height = WORLD_H * res;
      var rc = rl.getContext('2d');
      rc.scale(res, res);
      var roadImg = this._slotPlate('road', 'road');
      rc.save();
      rc.transform(.50, .025, -.018, .50, 7, 3);
      rc.fillStyle = rc.createPattern(pavingTile(roadImg), 'repeat');
      rc.fillRect(-100, -100, WORLD_W*2+220, WORLD_H*2+220);
      rc.restore();
      var mk = document.createElement('canvas');
      mk.width = WORLD_W * res; mk.height = WORLD_H * res;
      var mc = mk.getContext('2d');
      mc.scale(res, res); mc.lineCap = 'round'; mc.lineJoin = 'round';
      for(var edge=0;edge<3;edge++){
        bc.clearRect(0,0,WORLD_W,WORLD_H);
        for(var m0=0;m0<LN.length;m0++)fillRoadSurface(bc,roadSamples[m0],MAP.pathW+2-edge*2,'#000',m0);
        mc.globalAlpha=[.16,.40,1][edge];mc.drawImage(bd,0,0,WORLD_W,WORLD_H);
      }mc.globalAlpha=1;
      var swatch=document.createElement('canvas');swatch.width=32;swatch.height=32;
      var sx=swatch.getContext('2d');sx.drawImage(roadImg,0,0,32,32);
      var sd=sx.getImageData(0,0,32,32).data,values=[];
      for(var si=0;si<sd.length;si+=4)values.push(sd[si]*.2126+sd[si+1]*.7152+sd[si+2]*.0722);
      values.sort(function(a,b){return a-b;});
      var low=values[Math.floor(values.length*.25)],high=values[Math.floor(values.length*.56)],spread=Math.max(8,high-low);
      bc.clearRect(0,0,WORLD_W,WORLD_H);
      for(var ci=0;ci<LN.length;ci++)fillRoadSurface(bc,roadSamples[ci],MAP.pathW-8,'#000',ci);
      var surface=rc.getImageData(0,0,rl.width,rl.height).data,mask=mc.getImageData(0,0,mk.width,mk.height),core=bc.getImageData(0,0,bd.width,bd.height).data;
      for(var mi=0;mi<mask.data.length;mi+=4){
        if(!mask.data[mi+3]||core[mi+3]===255)continue;
        var inside=core[mi+3]/255,lum=surface[mi]*.2126+surface[mi+1]*.7152+surface[mi+2]*.0722;
        mask.data[mi+3]*=inside+(1-inside)*clamp((lum-low)/spread,0,1);
      }mc.putImageData(mask,0,0);
      rc.globalCompositeOperation = 'destination-in';
      rc.drawImage(mk, 0, 0, WORLD_W, WORLD_H);
      rc.globalCompositeOperation = 'source-over';
      rc.lineCap = 'round'; rc.lineJoin = 'round';
      rc.save();rc.globalCompositeOperation='source-atop';
      var tone=rc.createLinearGradient(0,180,WORLD_W,WORLD_H);
      tone.addColorStop(0,'rgba(211,169,109,.08)');tone.addColorStop(.55,'rgba(64,59,76,.12)');tone.addColorStop(1,'rgba(36,56,84,.24)');
      rc.fillStyle=tone;rc.fillRect(0,0,WORLD_W,WORLD_H);
      for (var ki=0; ki<(MAP.keeps ? 2 : 1); ki++) {
        var gate=keepOf(ki), bounce=rc.createRadialGradient(gate.x,gate.y+27,6,gate.x,gate.y+27,102);
        bounce.addColorStop(0,'rgba(254,169,75,.16)');
        bounce.addColorStop(1,'rgba(254,166,70,0)');
        rc.fillStyle=bounce; rc.fillRect(gate.x-104,gate.y-77,208,208);
      }
      rc.restore();
      chippedShoulders(pc,roadSamples,MAP.pathW*.5,sd);
      pc.drawImage(rl, 0, 0, WORLD_W, WORLD_H);
    } else {
      for (var f0 = 0; f0 < LN.length; f0++) strokePath(pc, LN[f0].pts, MAP.pathW, '#7b6a55');
      for (var f1 = 0; f1 < LN.length; f1++) strokePath(pc, LN[f1].pts, MAP.pathW - 8, '#8b7a68');
      for (var f2 = 0; f2 < LN.length; f2++) strokePath(pc, LN[f2].pts, MAP.pathW - 20, 'rgba(216,190,149,0.18)');
      pc.save();
      pc.setLineDash([5, 13]);
      for (var f3 = 0; f3 < LN.length; f3++) strokePath(pc, LN[f3].pts, MAP.pathW - 24, 'rgba(30,18,10,0.28)');
      pc.restore();
    }
    for (var e1 = 0; e1 < LN.length; e1++) {
      var e0 = LN[e1].pts[0], eNext = LN[e1].pts[1];
      var heading = Math.atan2(eNext[1] - e0[1], eNext[0] - e0[0]);
      paintEntry(c, pc, e0, heading, MAP.pathW / 2);
    }
  };

  function paintEntry(floor, road, origin, heading, r) {
    function align(c) { c.save(); c.translate(origin[0],origin[1]); c.rotate(heading); }
    align(floor);
    var shadow=floor.createRadialGradient(-9,0,9,-9,0,44);
    shadow.addColorStop(0,'rgba(5,5,12,.98)');
    shadow.addColorStop(.45,'rgba(9,8,16,.74)');
    shadow.addColorStop(1,'rgba(10,9,16,0)');
    floor.fillStyle=shadow; floor.fillRect(-53,-44,88,88);
    for (var step=0;step<5;step++) {
      var x=-26+step*5.4,w=r-6+step*1.5;
      floor.fillStyle=['#15141e','#23212c','#393139','#4e4041','#675347'][step];
      floor.fillRect(x,-w,4.6,2*w);
      floor.fillStyle='rgba(249,191,122,'+(.03+step*.065)+')';
      floor.fillRect(x+3.6,-w+1,1,w*2-2);
      floor.fillStyle='rgba(18,12,23,.8)';
      floor.fillRect(x,step%2?-5:5,4.6,1);
    }
    for(var side=-1;side<=1;side+=2){
      floor.save();floor.scale(1,side);
      for(var k=0;k<4;k++){
        var u=k*8-22, v=r-3+k*1.5;
        floor.fillStyle='#15121b';floor.fillRect(u-1,v-1,9,8);
        floor.fillStyle=['#26222c','#403540','#57474a','#685449'][k];
        floor.beginPath();floor.moveTo(u,v);floor.lineTo(u+7,v+1);floor.lineTo(u+6,v+6);
        floor.lineTo(u+1,v+5);floor.closePath();floor.fill();
        floor.fillStyle='rgba(239,179,107,'+(.06+.1*k)+')';
        floor.fillRect(u+1,v+1,5,1);
      }
      floor.restore();
    }
    floor.restore();
    align(road);
    var shade=road.createLinearGradient(0,0,31,0);
    shade.addColorStop(0,'rgba(19,13,22,.35)');
    shade.addColorStop(1,'rgba(19,13,22,0)');
    road.globalCompositeOperation='source-atop';
    road.fillStyle=shade;road.fillRect(-1,-r-6,32,r*2+12);road.restore();
  }

  var PAINTED_FIRE_CACHE = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  var PAINTED_FIRE_FRAMES = 48;
  function paintedFireRig(img,kind) {
    if(!img||!img.width||!img.height)return null;
    var byKind=PAINTED_FIRE_CACHE&&PAINTED_FIRE_CACHE.get(img);
    if(byKind&&byKind[kind])return byKind[kind];
    var opaque=kind==='keep'||kind==='cavern',sourceW=kind==='torch'?268:kind==='brazier'?508:kind==='keep'?519:1024;
    var sourceH=kind==='cavern'?1536:700,scale=Math.min(1,(opaque?1536:384)/img.height);
    var w=Math.round(img.width*scale),h=Math.round(img.height*scale),sx=w/sourceW,sy=h/sourceH;
    var plate=document.createElement('canvas');plate.width=w;plate.height=h;
    var pc=plate.getContext('2d');pc.drawImage(img,0,0,w,h);
    var original=pc.getImageData(0,0,w,h),live=false;
    for(var ai=3;ai<original.data.length;ai+=4)if(original.data[ai]){live=true;break;}
    if(!live)return null;
    var defs=kind==='torch'?[{box:[76,0,149,209],root:[131,206],top:25,sway:13,lift:.13}]:
      kind==='brazier'?[{box:[178,0,182,145],root:[273,143],top:9,sway:14,lift:.14}]:
      kind==='keep'?[{box:[132,474,35,54],root:[151,527],top:475,sway:5,lift:.09},
                    {box:[347,490,31,45],root:[361,534],top:491,sway:4,lift:.09}]:
      [{box:[91,127,67,110],root:[124,236],top:143,sway:6,lift:.07}];
    var mask=null,mc=null;
    if(!opaque){
      mask=document.createElement('canvas');mask.width=w;mask.height=h;mc=mask.getContext('2d');
      var pts=kind==='brazier'?[[178/508,0],[360/508,0],[360/508,143/700],[178/508,143/700]]:
        [[76/268,0],[225/268,0],[225/268,66/700],[190/268,66/700],[181/268,110/700],[181/268,129/700],[189/268,128/700],[191/268,158/700],[178/268,184/700],[150/268,208/700],[110/268,208/700],[91/268,185/700],[79/268,146/700],[83/268,113/700],[93/268,90/700]];
      function firePath(c){c.beginPath();for(var p=0;p<pts.length;p++){if(p)c.lineTo(pts[p][0]*w,pts[p][1]*h);else c.moveTo(pts[p][0]*w,pts[p][1]*h);}c.closePath();}
      firePath(mc);mc.fill();
      if(kind==='brazier')mc.fillRect(178*sx,142*sy,182*sx,3*sy);
      pc.save();firePath(pc);pc.clip();pc.clearRect(0,0,w,h);pc.restore();
      mc.globalCompositeOperation='source-in';mc.drawImage(img,0,0,w,h);
      if(kind==='torch'){
        pc.save();pc.beginPath();pc.moveTo(110*sx,199*sy);pc.lineTo(129*sx,172*sy);pc.lineTo(136*sx,170*sy);pc.lineTo(151*sx,194*sy);pc.lineTo(148*sx,210*sy);pc.lineTo(112*sx,210*sy);pc.closePath();pc.clip();pc.drawImage(img,0,0,w,h);pc.restore();
        pc.clearRect(76*sx,0,149*sx,66*sy);
        var mp=mc.getImageData(0,0,w,h),seen=new Uint8Array(w*h),queue=new Int32Array(w*h),best=[],largest=0;
        for(var at=0;at<seen.length;at++){
          if(seen[at]||mp.data[at*4+3]<12)continue;
          var head=0,tail=1;queue[0]=at;seen[at]=1;
          while(head<tail){var here=queue[head++],xx=here%w;for(var side=0;side<4;side++){var next=side===0?here-w:side===1?here+w:side===2?here-1:here+1;if(next<0||next>=seen.length||(side===2&&xx===0)||(side===3&&xx===w-1)||seen[next]||mp.data[next*4+3]<12)continue;seen[next]=1;queue[tail++]=next;}}
          if(tail>largest){largest=tail;best=Array.prototype.slice.call(queue,0,tail);}
        }
        seen.fill(0);for(var b=0;b<best.length;b++)seen[best[b]]=1;
        for(var clear=0;clear<seen.length;clear++)if(!seen[clear])mp.data[clear*4+3]=0;
        mc.putImageData(mp,0,0);
      }
    }
    var pixels=opaque?original.data:mc.getImageData(0,0,w,h).data,regions=[];
    for(var ri=0;ri<defs.length;ri++){
      var def=defs[ri],pad=opaque?0:Math.ceil(18*sx),box=def.box;
      var rx=Math.floor(box[0]*sx)-pad,ry=Math.floor(box[1]*sy)-pad;
      var rw=Math.ceil(box[2]*sx)+pad*2,rh=Math.ceil(box[3]*sy)+pad*2;
      var rootX=def.root[0]*sx,rootY=def.root[1]*sy,top=def.top*sy;
      var atlas=document.createElement('canvas');atlas.width=rw*8;atlas.height=rh*6;
      var ac=atlas.getContext('2d'),frame=ac.createImageData(rw,rh),dst=frame.data;
      for(var f=0;f<PAINTED_FIRE_FRAMES;f++){
        var phase=f/PAINTED_FIRE_FRAMES*Math.PI*2;
        for(var yy=0;yy<rh;yy++)for(var xx2=0;xx2<rw;xx2++){
          var x=rx+xx2,y=ry+yy,u=clamp((rootY-y)/Math.max(1,rootY-top),0,1),weight=u*u*(3-2*u);
          var edge=1;
          if(opaque){
            edge=Math.min(1,xx2/6,(rw-1-xx2)/6,yy/6,(rh-1-yy)/5);edge=Math.max(0,edge);
            var oi=(Math.min(h-1,Math.max(0,y))*w+Math.min(w-1,Math.max(0,x)))*4;
            edge*=clamp((pixels[oi+1]-75)/105,0,1);
          }
          var dx=def.sway*sx*weight*edge*(.62*Math.sin(phase*2-u*4.8)+.27*Math.sin(phase*3-u*8.2)+.11*Math.sin(phase+u*3));
          var dy=(rootY-top)*def.lift*weight*edge*(.65*Math.sin(phase*2+u*2)+.35*Math.sin(phase*3-u*4));
          var sampleX=x-dx,sampleY=y+dy,ix=Math.floor(sampleX),iy=Math.floor(sampleY),fx=sampleX-ix,fy=sampleY-iy,di=(yy*rw+xx2)*4;
          var alpha=0,red=0,green=0,blue=0;
          for(var n=0;n<4;n++){
            var nx=ix+(n%2),ny=iy+(n>1?1:0);if(nx<0||ny<0||nx>=w||ny>=h)continue;
            var pi=(ny*w+nx)*4,blend=(n%2?fx:1-fx)*(n>1?fy:1-fy),a=pixels[pi+3]*blend;
            alpha+=a;red+=pixels[pi]*a;green+=pixels[pi+1]*a;blue+=pixels[pi+2]*a;
          }
          dst[di]=alpha?red/alpha:0;dst[di+1]=alpha?green/alpha:0;dst[di+2]=alpha?blue/alpha:0;dst[di+3]=alpha;
        }
        ac.putImageData(frame,(f%8)*rw,Math.floor(f/8)*rh);
      }
      regions.push({atlas:atlas,x:rx/w,y:ry/h,w:rw/w,h:rh/h,fw:rw,fh:rh,rootX:rootX/w,rootY:rootY/h});
    }
    var rig={body:opaque?null:plate,regions:regions,opaque:opaque};
    if(PAINTED_FIRE_CACHE){if(!byKind){byKind={};PAINTED_FIRE_CACHE.set(img,byKind);}byKind[kind]=rig;}
    return rig;
  }
  function drawPaintedFire(ctx,img,kind,x,y,w,h,time,phase,flare,overlay,crewed) {
    var rig=paintedFireRig(img,kind);if(!rig)return false;
    time=RM?0:(time||0);phase=phase||0;flare=RM?0:(flare||0);
    if(rig.opaque&&!overlay)ctx.drawImage(img,x,y,w,h);
    if(kind==='torch'){
      ctx.save();ctx.fillStyle='#7d451c';ctx.fillRect(x+w*91/268,y+h*112/700,w*84/268,h*13/700);ctx.restore();
    }
    for(var i=0;i<rig.regions.length;i++){
      var frame=Math.floor(((time*.65+phase+i*.273)%1+1)%1*PAINTED_FIRE_FRAMES);
      var r=rig.regions[i],px=x+r.rootX*w,py=y+r.rootY*h;
      ctx.save();
      if(kind==='brazier'){ctx.beginPath();ctx.rect(x-w,y-h,w*3,py-y+h);ctx.clip();}
      if(flare){ctx.translate(px,py);ctx.scale(1+flare*.035,1+flare*.13);ctx.translate(-px,-py);}
      ctx.drawImage(r.atlas,(frame%8)*r.fw,Math.floor(frame/8)*r.fh,r.fw,r.fh,x+r.x*w,y+r.y*h,r.w*w,r.h*h);ctx.restore();
    }
    if(kind==='brazier'){
      ctx.drawImage(img,img.width*178/508,img.height*141/700,img.width*182/508,img.height*4/700,
        x+w*178/508,y+h*141/700,w*182/508,h*4/700);
    }
    if(rig.body)drawStationPlate(ctx,rig.body,'brazier',crewed,x,y,w,h);
    if(!RM&&(kind==='torch'||kind==='brazier')){
      var count=kind==='brazier'?3:2,root=rig.regions[0];
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(var e=0;e<count;e++){
        var life=((time*(.43+e*.071)+phase+e*.381)%1+1)%1,fade=Math.pow(Math.sin(life*Math.PI),2)*.7;
        var ex=x+root.rootX*w+Math.sin(life*5.4+phase*6.283+e*2.4)*w*.045,ey=y+root.rootY*h-h*(.04+life*.30);
        ctx.fillStyle='rgba(255,196,97,'+fade+')';ctx.beginPath();ctx.ellipse(ex,ey,Math.max(.28,w*.008),Math.max(.45,h*.006)*(1-life*.4),-.3,0,6.283);ctx.fill();
      }ctx.restore();
    }
    return true;
  }

  Game.prototype._drawCavern = function (ctx) {
    this._buildSceneCache();
    var r=this._backdrop,art=r.art;
    ctx.drawImage(this._bgCache,r.x,r.y,r.w,r.h);
    if(art)drawPaintedFire(ctx,ART.images.bg,'cavern',art.x,art.y,art.w,art.h,RM?0:this.worldT,.31,0,true);
  };

  Game.prototype._drawSceneTorches = function (ctx) {
    var time=RM?0:this.worldT;
    for (var t=0;t<MAP.torches.length;t++) {
      var tc=MAP.torches[t],x=tc[0],base=tc[1],w=21*depthScale(base);
      var h=w*(700/268),flameY=base-h*.79;
      var obscured=false;
      for(var i=0;this.towers && i<this.towers.length;i++) {
        var tw=this.towers[i],size=54*(1+.12*tw.level);
        if(Math.abs(tw.x-x)>size*.44+6 || tw.y+8<base-h+5)continue;
        var art=ART.images['t_'+tw.type];
        var ratio=tw.type==='ballista'?.86:tw.type==='bellows'?1:art&&art.width?art.height/art.width:1;
        if(tw.y+8-size*ratio<base-1){obscured=true;break;}
      }
      if(obscured)continue;
      var heat=.86+.08*Math.sin(time*2.7+t*1.9)+.06*Math.sin(time*5.3+t);
      ctx.save();
      groundShadow(ctx,x,base,w,0,.38);
      ctx.save();ctx.translate(x,base-1);ctx.scale(1,.36);
      var pool=ctx.createRadialGradient(0,0,1,0,0,30);
      pool.addColorStop(0,'rgba(229,136,56,'+(.12*heat)+')');pool.addColorStop(1,'rgba(229,136,56,0)');
      ctx.fillStyle=pool;ctx.beginPath();ctx.arc(0,0,30,0,6.283);ctx.fill();ctx.restore();
      var light=ctx.createRadialGradient(x,flameY,1,x,flameY,39);
      light.addColorStop(0,'rgba(255,180,76,'+(.22*heat)+')');
      light.addColorStop(.36,'rgba(249,138,48,'+(.08*heat)+')');
      light.addColorStop(1,'rgba(255,130,40,0)');
      ctx.fillStyle=light;ctx.beginPath();ctx.arc(x,flameY,39,0,6.283);ctx.fill();
      if(!drawPaintedFire(ctx,ART.images.torch,'torch',x-w/2,base-h,w,h,time,t*.193,0)) {
        ctx.fillStyle='#584234';ctx.fillRect(x-2,flameY+7,4,base-flameY-7);
        ctx.fillStyle='#ffbd55';ctx.beginPath();ctx.ellipse(x,flameY,3,6,0,0,6.283);ctx.fill();
      }
      ctx.restore();
    }
  };

  Game.prototype._keepArtWidth = function (side, plate) {
    var w=158,k=keepOf(side);
    if(!this.isRival&&plate){
      var H=this._hudGeom(),below=H.infoY-this.view.oy+1/this.view.scale;
      w*=Math.min(1,Math.max(.25,(k.y+40-below)/(158*plate.height/plate.width)));
    }
    return w;
  };
  function treasureSpill(ctx, plate, points, mound) {
    var sprites = plate===ART.images.hoard_silver ? [[336,296,30,25],[280,344,31,26],[167,379,23,21]] :
                  plate===ART.images.hoard_copper ? [[375,266,38,30],[280,450,36,28],[214,401,34,27]] :
                  plate===ART.images.hoard_gem ? [[164,433,20,14],[332,436,23,21],[219,419,23,22],[269,440,22,15]] :
                  plate===ART.images.hoard_moon ? [[251,335,23,14],[291,419,26,15],[343,430,17,12],[174,435,24,13]] :
                  plate===ART.images.hoard_plate ? [[490,422,22,18],[246,437,23,17],[524,380,19,12]] :
                  [[254,331,21,16],[321,324,20,17],[424,357,22,18],[256,119,20,13]];
    points.sort(function(a,b){return a.y-b.y;});
    for(var i=0;i<points.length;i++){
      var p=points[i], tile=sprites[Math.floor(p.pick*sprites.length)],rx=tile[2],ry=tile[3];
      var r=p.r,h=r*ry/rx;
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.roll);
      ctx.fillStyle='rgba(27,10,3,.65)';ctx.beginPath();ctx.ellipse(.4,1,r+.35,h+.25,0,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.ellipse(0,0,r,h,0,0,Math.PI*2);ctx.clip();
      ctx.drawImage(plate,(tile[0]-rx)*plate.width/700,(tile[1]-ry)*plate.height/485,
                    rx*2*plate.width/700,ry*2*plate.height/485,-r,-h,2*r,2*h);
      var dim=clamp(.08+.46*(p.x-mound.x)/mound.rx,0,.48);
      if(dim){ctx.fillStyle='rgba(24,20,48,'+dim+')';ctx.fillRect(-r,-h,2*r,2*h);}
      ctx.restore();
    }
  }

  var keepBases = new WeakMap();
  function keepBase(img) {
    var cached=keepBases.get(img);
    if(cached)return cached;
    var cv=document.createElement('canvas'),w=cv.width=img.width,h=cv.height=img.height;
    var c=cv.getContext('2d'),sand=img===ART.images.keep_sand;
    c.drawImage(img===ART.images.keep_basalt?basaltInTorchlight(img):img,0,0);
    var image=c.getImageData(0,0,w,h),p=image.data,base=new Int16Array(w);
    for(var x=0;x<w;x++){
      var y=h-1;
      while(y>0 && p[(y*w+x)*4+3]<227)y--;
      base[x]=y;
      for(var row=h-1;row>=0;row--){
        var i=(row*w+x)*4,alpha=p[i+3];
        if(!alpha)continue;
        if(alpha<205 && (row>=y || img===ART.images.keep)){
          p[i+3]=alpha*clamp((alpha-124)/81,0,1);
        }
        if(sand && y-row<7 && row>h*.80 && p[i+2]>p[i]*.83){
          var sample=i-w*4*7;
          p[i]=p[sample];p[i+1]=p[sample+1];p[i+2]=p[sample+2];
        }
      }
    }
    c.putImageData(image,0,0);
    var doorway=sand?[-.17,.16]:img===ART.images.keep_slate?[-.082,.144]:
                img===ART.images.keep_basalt?[-.14,.147]:[-.01,.201];
    var rim=new Uint8ClampedArray(w*3);
    for(var j=0;j<w;j++){
      var src=(Math.max(0,base[j]-4)*w+j)*4;
      rim[j*3]=p[src];rim[j*3+1]=p[src+1];rim[j*3+2]=p[src+2];
    }
    var result={plate:cv,line:base,door:doorway,rim:rim};
    keepBases.set(img,result);return result;
  }

  function keepFooting(keep,keepW,k,bank,left,top,res,plate,m) {
    var b=keepBase(keep),line=b.line,w=line.length,h=b.plate.height,scale=keepW/w;
    var pad=15,x0=k.x-keepW/2-pad,y0=k.y+40-keepW*.245;
    var cv=document.createElement('canvas');
    cv.width=Math.ceil((keepW+2*pad)*res);cv.height=Math.ceil((keepW*.245+pad)*res);
    var c=cv.getContext('2d');
    c.drawImage(bank,(left-x0)*res,(top-y0)*res);
    var image=c.getImageData(0,0,cv.width,cv.height),p=image.data;
    var floor=new Float32Array(cv.width),skirt=new Float32Array(cv.width);
    for(var col=0;col<cv.width;col++){
      var u=((col+.5)/res-pad)/scale,ix=Math.floor(u);
      var end=ix>=0&&ix<w?line[ix]:0;
      var side=clamp((Math.abs(u/w-.5-b.door[0])-b.door[1])/.09,0,1);
      skirt[col]=scale*(4.5+side*11);
      floor[col]=end<h*.762?-1e3:(k.y+40-y0-(h-end-1)*scale+skirt[col])*res;
    }
    var soft=new Float32Array(cv.width),tight=new Float32Array(cv.width);
    for(var x=0;x<cv.width;x++){
      tight[x]=soft[x]=-1e3;
      for(var s=Math.max(0,x-14*res);s<=Math.min(cv.width-1,x+10*res);s++){
        var d=(x-s)/res;
        soft[x]=Math.max(soft[x],floor[s]-.064*(d-2)*(d-2)*res);
        tight[x]=Math.max(tight[x],floor[s]-1.02*d*d*res);
      }
    }
    var spread=keepW/158,coins=[];
    var clusters=[-.415,-.345,-.264,.34,.437,-.39,.404,.233];
    for(var index=0;index<clusters.length;index++){
      var rel=clusters[index];
      if(Math.abs(rel-b.door[0])<b.door[1]+.047)continue;
      var j=Math.floor((pad+keepW*(.5+rel))*res),row=Math.round(floor[j]);
      if(row<14*res||row>=cv.height-7*res||Math.abs(floor[j+4]-floor[j-4])>10*res)continue;
      var spot=((row+3*res)*cv.width+j)*4;
      if(p[spot+3]<244||p[spot-4*res*4+3]<230||p[spot+4*res*4+3]<230)continue;
      var radius=(5+noise01(index,811)*2.75)*spread;
      if(index>=5)radius*=.78;
      var cx=x0+j/res,cy=y0+row/res+(-1.9+noise01(index,343)*2.7-(index>=5?1.5:0))*spread;
      var clear=true;
      for(var u=0;u<coins.length;u++)if(Math.hypot(cx-coins[u].x,cy-coins[u].y)<(radius+coins[u].r)*.62)clear=false;
      if(clear)coins.push({x:cx,y:cy,r:radius,pick:noise01(index,762),roll:(noise01(index,7)-.6)*.73});
    }
    for(var j=0;j<cv.width;j++){
      for(var r=0;r<cv.height;r++){
        var at=(r*cv.width+j)*4,dy=(r+.5-floor[j])/res;
        var contact=Math.max(0,(r+.5-tight[j])/res);
        var cast=Math.max(0,(r+.5-soft[j])/res);
        var a=.5*Math.exp(-contact/(.98*spread))+.38*Math.exp(-cast/(5.25*spread));
        a*=clamp((dy+5.4*spread)/(6.5*spread),0,1)*clamp((cv.height-r)/8,0,1)*clamp(r/18,0,1);
        p[at]=23;p[at+1]=10;p[at+2]=12;p[at+3]=a*255;
        if(dy<.25 && dy>=-skirt[j]-.5 && r>5){
          var src=Math.floor(((j+.5)/res-pad)/scale)*3;
          var light=.45+.33*clamp(-dy/skirt[j],0,1);
          var stone=clamp((dy+skirt[j]+.5)*1.9,0,1)*clamp((.25-dy)*2,0,1);
          p[at]+=stone*(b.rim[src]*light-16);
          p[at+1]+=stone*(b.rim[src+1]*light-6);
          p[at+2]+=stone*(b.rim[src+2]*light-10);
          p[at+3]+=stone*(255-p[at+3]);
        }
      }
    }
    c.putImageData(image,0,0);
    c.scale(res,res);c.translate(-x0,-y0);
    treasureSpill(c,plate,coins,m);
    return {canvas:cv,x:x0,y:y0,w:cv.width/res,h:cv.height/res};
  }

  function bankTargets(p,width,height,left,top,res,m,k){
    var points=[];
    for(var a=0;a<6;a++){
      var x=m.x+(a%2?1:-1)*m.rx*(.44+.105*Math.floor(a/2));
      var y=k.y+51+(a%3)*6,nearest=Infinity,point=null;
      for(var dy=-22;dy<=22;dy+=2)for(var dx=-26;dx<=26;dx+=2){
        var col=Math.round((x+dx-left)*res),row=Math.round((y+dy-top)*res);
        if(col<6||col>=width-6||row<6||row>=height-6||y+dy<k.y+47)continue;
        var i=(row*width+col)*4;
        var alpha=i+3,reach=5*4;
        if(p[alpha]<248||p[alpha+reach]<233||p[alpha-reach]<233||
           p[alpha+width*reach]<233||p[alpha-width*reach]<233)continue;
        var score=dx*dx+dy*dy-(p[i]+p[i+1])*.19;
        if(score<nearest){nearest=score;point={x:x+dx,y:y+dy};}
      }
      if(point)points.push(point);
    }
    return points;
  }
  Game.prototype._treasurePoint = function(ln,index){
    var side=this._sameSide(ln,0)?0:1,bank=this._moundApproachCache&&this._moundApproachCache[side];
    if(bank&&bank.path===this._pathCache&&bank.level===this.levelIdx&&bank.targets.length){
      return bank.targets[index%bank.targets.length];
    }
    var m=moundOf(side);
    return {x:m.x+(index%2?1:-1)*m.rx*.59,y:m.y+9};
  };

  Game.prototype._moundApproachPlate = function (side, plate) {
    var keep=this._sidePlate(side,'keep','keep'),keepW=this._keepArtWidth(side,keep);
    var cache=this._moundApproachCache||(this._moundApproachCache=[]),old=cache[side];
    if(old&&old.plate===plate&&old.keep===keep&&old.keepW===keepW&&old.path===this._pathCache&&old.level===this.levelIdx)return old;
    var m=moundOf(side),k=keepOf(side);
    var w=(m.rx*2+30)*(MAP.keeps?1:clamp(keepW/138,.78,1));
    var h=w*plate.height/plate.width,pad=5,res=2;
    var left=m.x-w/2-pad,top=m.y+m.ry+6-h-pad;
    var cut=document.createElement('canvas');cut.width=Math.ceil((w+pad*2)*res);cut.height=Math.ceil((h+pad*2)*res);
    var c=cut.getContext('2d');c.scale(res,res);c.translate(-left,-top);
    drawSpriteBottom(c,plate,m.x,m.y+m.ry+6,w);
    var image=c.getImageData(0,0,cut.width,cut.height),rgba=image.data;
    var cv=document.createElement('canvas');cv.width=cut.width;cv.height=cut.height;
    var edge=cv.getContext('2d'),sw=Math.ceil(cv.width/7),sh=Math.ceil(cv.height/7);
    edge.drawImage(this._pathCache,left*res,top*res,cv.width,cv.height,0,0,sw,sh);
    edge.globalCompositeOperation='copy';edge.drawImage(cv,0,0,sw,sh,0,0,cv.width,cv.height);
    edge.globalCompositeOperation='source-over';
    var road=edge.getImageData(0,0,cv.width,cv.height).data,spill=[];
    edge.clearRect(0,0,cv.width,cv.height);
    if(plate!==ART.images.mound){
      var silver=plate===ART.images.hoard_silver,gem=plate===ART.images.hoard_gem;
      var count=cv.width*cv.height,seen=new Uint8Array(count),queue=new Int32Array(count);
      var head=0,tail=0;
      function admit(pos){
        if(pos<0||pos>=count||seen[pos])return;
        seen[pos]=1;
        var i=pos*4;
        if(!rgba[i+3])return;
        var red=rgba[i],green=rgba[i+1],blue=rgba[i+2];
        var ground=silver?(blue-red>=18&&green>82&&blue>103||rgba[i+3]<224&&green>118):
                   gem?blue>red+14&&green>61&&blue-green<127&&red>22:
                   blue>=red*.95&&green>60;
        if(ground||rgba[i+3]<172)queue[tail++]=pos;
      }
      for(var n=Math.floor(count*.45);n<count;n++){
        if(rgba[n*4+3] && (rgba[(n+cv.width)*4+3]<90||rgba[n*4-1]<90||rgba[n*4+7]<90))admit(n);
      }
      while(head<tail){
        var pos=queue[head++];
        rgba[pos*4+3]*=.065;
        admit(pos+1);admit(pos-1);admit(pos-cv.width);admit(pos+cv.width);
      }
    }
    for(var i=0;i<rgba.length;i+=4){
      if(!rgba[i+3])continue;
      if(!road[i+3])continue;
      var bank=road[i+3]/255,light=(rgba[i]*.32+rgba[i+1]*.56+rgba[i+2]*.12)/255;
      var cover=clamp((bank-.38-.34*light)*5,0,1);
      if(bank>.46&&bank<.72&&rgba[i+3]>200&&noise01(i,394)<.035){
        var x=left+(i/4%cv.width)/res,y=top+Math.floor(i/4/cv.width)/res;
        var radius=2.3+noise01(i,814)*3.9,dist=Math.sqrt(this._roadD2(x,y,side));
        var free=y-radius>k.y+44 && dist+radius<MAP.pathW*.5+10 && dist-radius>6;
        for(var j=0;free&&j<spill.length;j++){
          var other=spill[j];
          if(Math.hypot(x-other.x,y-other.y)<(radius+other.r)*.78)free=false;
        }
        if(free)spill.push({x:x,y:y,r:radius,pick:noise01(i,453),roll:(noise01(i,178)-.5)*1.18});
      }
      rgba[i+3]*=1-cover;
    }
    c.putImageData(image,0,0);
    treasureSpill(c,plate,spill,m);
    edge.shadowColor='rgba(28,10,4,.84)';edge.shadowBlur=2.3*res;edge.shadowOffsetY=1.4*res;
    edge.drawImage(cut,0,0);
    edge.shadowColor='transparent';edge.shadowBlur=0;edge.shadowOffsetY=0;
    var foot=keep&&keep.width&&keep.height?keepFooting(keep,keepW,k,cv,left,top,res,plate,m):null;
    return cache[side]={plate:plate,keep:keep,keepW:keepW,path:this._pathCache,level:this.levelIdx,
                        canvas:cv,x:left,y:top,w:cv.width/res,h:cv.height/res,foot:foot,
                        targets:bankTargets(rgba,cv.width,cv.height,left,top,res,m,k)};
  };

  Game.prototype._drawMoundAndKeep = function (ctx, side) {
    side = side | 0;
    var m = moundOf(side), k = keepOf(side);
    var warmth = 0.3 + 0.7 * ((side === 1 ? this.rivalHoard : this.hoard) / CFG.startHoard);
    var br = (0.5 + 0.5 * Math.sin(this.worldT * (0.6 + 0.5 * warmth))) * warmth;
    var mg = ctx.createRadialGradient(k.x, k.y - 30, 10, k.x, k.y - 30, 150 + br * 12);
    mg.addColorStop(0, 'rgba(255,150,80,' + (0.10 + br * 0.12) + ')');
    mg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(k.x, k.y - 30, 160 + br * 12, 0, 6.283);
    ctx.fill();
    var plate=this._sidePlate(side,'hoard','mound');
    if (plate&&plate.width&&plate.height) {
      var approach=this._moundApproachPlate(side,plate);
      ctx.drawImage(approach.canvas,approach.x,approach.y,approach.w,approach.h);
    }
    else {
      for (var l = 0; l < 3; l++) {
        ctx.fillStyle = ['#8a5a1d', '#c98a1e', '#ffd75e'][l];
        ctx.beginPath();
        ctx.ellipse(m.x, m.y - l * 7, m.rx - l * 18, m.ry - l * 8, 0, 0, 6.283);
        ctx.fill();
      }
      for (var s = 0; s < 22; s++) {
        var sx = m.x + (noise01(s * 5 + 1, 41) - 0.5) * 2 * (m.rx - 20);
        var sy = m.y - 6 - noise01(s * 5 + 2, 41) * 26;
        var tw2 = 0.5 + 0.5 * Math.sin(this.worldT * 3 + s * 2.4);
        ctx.fillStyle = 'rgba(255,240,170,' + (0.25 + 0.55 * tw2) + ')';
        ctx.fillRect(sx, sy, 2.5, 2.5);
      }
    }
  };

  var litBasaltSource,litBasalt;
  function basaltInTorchlight(img) {
    if(img===litBasaltSource)return litBasalt;
    var cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;
    var c=cv.getContext('2d');c.drawImage(img,0,0);
    var image=c.getImageData(0,0,cv.width,cv.height),p=image.data;
    for(var i=0;i<p.length;i+=4){
      if(!p[i+3])continue;
      var value=Math.max(p[i],p[i+1],p[i+2]);
      var gain=1+.98*Math.pow(Math.max(0,1-value/148),2);
      p[i]*=gain;p[i+1]*=gain;p[i+2]*=gain;
    }
    c.putImageData(image,0,0);
    c.globalCompositeOperation='source-atop';
    var glow=c.createRadialGradient(cv.width*.34,cv.height,.01,cv.width*.34,cv.height,cv.width*.37);
    glow.addColorStop(0,'rgba(255,133,55,.21)');glow.addColorStop(1,'rgba(242,102,43,0)');
    c.fillStyle=glow;c.fillRect(0,0,cv.width,cv.height);
    litBasaltSource=img;litBasalt=cv;return cv;
  }

  Game.prototype._drawKeep = function (ctx, side) {
    side = side | 0;
    var k = keepOf(side);
    if (this.motherReady && this._sameSide(side, 0)) {
      var mp2 = RM ? 0.5 : 0.5 + 0.5 * Math.sin(this.worldT * 2.4);
      var mg2 = ctx.createRadialGradient(k.x, k.y - 30, 8, k.x, k.y - 30, 128 + mp2 * 10);
      mg2.addColorStop(0, 'rgba(255,190,90,' + (0.30 + mp2 * 0.08) + ')');
      mg2.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = mg2;
      ctx.beginPath(); ctx.arc(k.x, k.y - 30, 158 + mp2 * 10, 0, 6.283); ctx.fill();
    }
    var plate=this._sidePlate(side,'keep','keep'),keepW=this._keepArtWidth(side,plate);
    var stock=plate&&plate===ART.images.keep,source=plate;
    if(plate&&plate.width&&plate.height)plate=keepBase(plate).plate;
    if (stock&&drawPaintedFire(ctx,plate,'keep',k.x-keepW/2,k.y+40-keepW*plate.height/plate.width,keepW,keepW*plate.height/plate.width,RM?0:this.worldT,side*.29,0)) {   }
    else if (drawSpriteBottom(ctx,plate,k.x,k.y+40,keepW)) {   }
    else {
      drawTurret(ctx, k.x - 46, k.y - 6, 26, 52, '#8d8577', '#655e52', '#3e6bd6');
      drawTurret(ctx, k.x + 46, k.y - 6, 26, 52, '#8d8577', '#655e52', '#3e6bd6');
      drawTurret(ctx, k.x, k.y - 26, 38, 74, '#9a917f', '#6d6557', '#4a77e8');
      ctx.fillStyle = '#4a3423';
      rr(ctx, k.x - 12, k.y + 8, 24, 26, 10); ctx.fill();
      ctx.fillStyle = '#ffcf6a';
      ctx.fillRect(k.x - 30 - 3, k.y - 26, 6, 9);
      ctx.fillRect(k.x + 30 - 3, k.y - 26, 6, 9);
      ctx.fillRect(k.x - 3, k.y - 58, 6, 10);
      ctx.fillStyle = '#e8b23a';
      ctx.fillRect(k.x - 1.5, k.y - 118, 3, 26);
      ctx.beginPath(); ctx.moveTo(k.x + 1.5, k.y - 118); ctx.lineTo(k.x + 26, k.y - 111); ctx.lineTo(k.x + 1.5, k.y - 103); ctx.closePath();
      ctx.fillStyle = '#d64545'; ctx.fill();
    }
    var bank=this._moundApproachCache&&this._moundApproachCache[side];
    if(bank&&bank.foot&&bank.keepW===keepW&&bank.path===this._pathCache&&bank.keep===source){
      var foot=bank.foot;
      ctx.drawImage(foot.canvas,foot.x,foot.y,foot.w,foot.h);
    }
    if (!ART.images.keep) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#5e3a4e';
      ctx.beginPath();
      ctx.ellipse(MAP.keep.x + 55, MAP.keep.y - 68, 64, 26, -0.18, 0, 6.283);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(MAP.keep.x + 116, MAP.keep.y - 84, 22, 15, 0.3, 0, 6.283);
      ctx.fill();
      ctx.restore();
    }
  };

  Game.prototype._drawPath = function (ctx) {
    ctx.drawImage(this._pathCache, 0, 0, WORLD_W, WORLD_H);
  };

  Game.prototype._drawBuildGround = function(ctx) {
    ctx.save();
    var right=this.rivalSide?(keepOf(0).x+keepOf(1).x)/2:FLOOR.right;
    var v=this.view,u=1/v.scale,fw=right-FLOOR.left,fh=FLOOR.edge-FLOOR.top;
    ctx.fillStyle='rgba(13,8,16,.31)';
    ctx.beginPath();ctx.rect(-v.ox,-v.oy,v.w,v.h);ctx.rect(FLOOR.left,FLOOR.top,fw,fh);
    ctx.fill('evenodd');
    ctx.save();ctx.lineWidth=u;ctx.strokeStyle='rgba(255,217,160,.54)';
    ctx.setLineDash([4*u,5*u]);ctx.strokeRect(FLOOR.left,FLOOR.top,fw,fh);
    ctx.restore();
    var lim = MAP.pathW * 0.5 + 16;
    ctx.strokeStyle = 'rgba(255,90,80,0.16)';
    ctx.lineWidth = lim * 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (var cl = 0; cl < LANES.length; cl++) {
      ctx.beginPath();
      for (var rd = 0; rd <= LANES[cl].len; rd += 14) {
        var rp = pathPointAt(rd, cl);
        if (rd === 0) ctx.moveTo(rp.x, rp.y); else ctx.lineTo(rp.x, rp.y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,90,80,0.14)';
    for (var kz = 0; kz < (MAP.keeps ? MAP.keeps.length : 1); kz++) {
      var kk = keepOf(kz);
      ctx.beginPath(); ctx.arc(kk.x, kk.y, 96, 0, 6.283); ctx.fill();
    }
    for (var ez = 0; ez < this.towers.length; ez++) {
      ctx.beginPath(); ctx.arc(this.towers[ez].x, this.towers[ez].y, 46, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  };

  Game.prototype._drawPads = function (ctx) {
    var pickedId = this._buildDrag ? this._buildDrag.machine : this.shopPick >= 0 ? this._shelf()[this.shopPick] : null;
    var pickedType = pickedId && TOWER_TYPES[pickedId], ownCount = 0;
    for (var oc = 0; oc < this.towers.length; oc++) if (this._sameSide(this.towers[oc].own, 0)) ownCount++;
    var padPrice = pickedType ? buildCost(pickedType, true, ownCount) : 0;
    for (var i = 0; i < MAP.pads.length; i++) {
      if (this._padTower(i) !== -1) continue;
      var p = MAP.pads[i];
      if (this.rivalSide && sideAt(p.x, p.y) !== 0) continue;
      var armed = !!pickedId;
      var legal = armed && this._placeCheck(p.x, p.y, 0).ok;
      var afford = legal && pickedType && this.gold >= padPrice;
      var pulse = afford ? (RM ? 0.85 : 0.72 + 0.18 * Math.sin(this.worldT * 3 + i)) : (armed ? 0.35 : 0.16);
      if (ART.images.pad) {
        ctx.fillStyle='#211c21';ctx.beginPath();ctx.ellipse(p.x,p.y-1,22,13,0,0,Math.PI*2);ctx.fill();
        ctx.globalAlpha = 0.6 + pulse * 0.4; ctx.drawImage(ART.images.pad, p.x - 26, p.y - 18, 52, 36); ctx.globalAlpha = 1;
      }
      else {
        ctx.strokeStyle = 'rgba(255,215,94,' + pulse + ')';
        ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 24, 15, 0, 0, 6.283); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(60,45,30,0.55)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 22, 13, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgba(255,215,94,' + (0.5 + pulse * 0.5) + ')';
        ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('+', p.x, p.y + 1);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      }
    }
  };

  var FLOOR_SITES = new WeakMap();
  Game.prototype._floorSites = function () {
    if(this.shopPick<0 || this.state!=='playing' || this.menu || this._buildDrag || R3D.on)return null;
    var id=this._shelf()[this.shopPick], type=TOWER_TYPES[id];
    if(!type)return null;
    var towers=this.towers,n=towers.length,owned=0,u=1/this.view.scale;
    for(var i=0;i<n;i++)if(this._sameSide(towers[i].own,0))owned++;
    var price=buildCost(type,false,owned);
    if(this.gold<price)return null;
    var cache=FLOOR_SITES.get(towers),last=towers[n-1],range=machineReach(type,type.levels[0],this.mods);
    if(cache&&cache.id===id&&cache.n===n&&cache.last===last&&cache.u===u&&cache.range===range&&cache.price===price)return cache.sites;
    var sites=[],self=this;
    function fits(x,y) {
      var p=self._placeCheck(x,y,0);
      return p.ok && p.pad<0;
    }
    function covers(a){
      if(!type.support)return self._reachesRoad({x:a.x,y:a.y,range:a.range-2*u});
      if(id==='press')return true;
      return towers.some(function(t){
        return self._sameSide(t.own,0)&&!TOWER_TYPES[t.type].support&&Math.hypot(a.x-t.x,a.y-t.y)<=a.range;
      });
    }
    function find(centre,dir){
      var columns=[0,36,-36,64,-64];
      for(var k=0;k<columns.length;k++){
        var x=centre+dir*columns[k];
        if(sites.length&&Math.abs(sites[0].x-x)<46*u)continue;
        for(var y=FLOOR.bottom-26;y>=720;y-=14){
          var a=self._placementQuote(id,{x:x,y:y});
          if(a.why||a.pad||!covers(a))continue;
          var w=15*u,h=9*u;
          if(fits(x-w,y-h)&&fits(x,y-h)&&fits(x+w,y-h)&&fits(x-w,y+h)&&fits(x+w,y+h)){
            sites.push(a);return;
          }
        }
      }
    }
    find(128,1);
    if(!this.rivalSide)find(WORLD_W-128,-1);
    FLOOR_SITES.set(towers,{id:id,n:n,last:last,u:u,range:range,price:price,sites:sites});
    return sites;
  };
  Game.prototype._drawFloorSites = function(ctx) {
    var sites=this._floorSites();
    if(!sites||!sites.length)return;
    var scale=this.view.scale;
    sites.forEach(function(a){
      ctx.save();ctx.translate(a.x,a.y);ctx.scale(1/scale,1/scale);
      ctx.font='bold 10.5px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';
      var label=a.price+'g',r=Math.max(14,ctx.measureText(label).width/2+4);
      var paint=ctx.createLinearGradient(0,-9,0,9);
      paint.addColorStop(0,'#573819');paint.addColorStop(1,'#231911');
      rr(ctx,-r,-8,r*2,16,5);ctx.fillStyle=paint;ctx.fill();
      ctx.strokeStyle='#d1a45d';ctx.lineWidth=1;ctx.stroke();
      ctx.fillStyle='#ffe2a2';ctx.fillText(label,0,4);
      ctx.strokeStyle='#ffdc88';ctx.lineWidth=1.5;ctx.lineCap='round';ctx.lineJoin='round';
      for(var sign=-1;sign<=1;sign+=2){
        ctx.beginPath();ctx.moveTo(sign*(r+4),-4);ctx.lineTo(sign*(r+7),0);ctx.lineTo(sign*(r+4),4);ctx.stroke();
      }
      ctx.restore();
    });
  };

  Game.prototype._drawPadPrices = function(ctx) {
    this._drawFloorSites(ctx);
    var t=TOWER_TYPES[this._shelf()[this.shopPick]],count=0;
    if(!t)return;
    for(var i=0;i<this.towers.length;i++)if(this._sameSide(this.towers[i].own,0))count++;
    var padPrice=buildCost(t,true,count),afford=this.gold>=padPrice;
    ctx.save();
    for(var j=0;j<MAP.pads.length;j++){
      var p=MAP.pads[j];
      if(this._padTower(j)>=0 || !this._placeCheck(p.x,p.y,0).ok)continue;
      ctx.strokeStyle = afford ? 'rgba(184,224,164,0.85)' : 'rgba(214,145,116,0.7)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(p.x,p.y,24,15,0,0,Math.PI*2); ctx.stroke();
      var unit=1/this.view.scale,price=padPrice+'g';
      ctx.save();ctx.font='bold '+(10.5*unit)+'px system-ui, sans-serif';
      ctx.textAlign='center';ctx.textBaseline='alphabetic';
      var cw=ctx.measureText(price).width+7*unit;
      rr(ctx,p.x-cw/2,p.y-8*unit,cw,16*unit,5*unit);
      ctx.fillStyle='#231e18';ctx.fill();ctx.lineWidth=unit;
      ctx.strokeStyle=afford?'#9bc481':'#c27f60';ctx.stroke();
      ctx.fillStyle=afford?'#d3f0b8':'#efb9a5';
      ctx.fillText(price,p.x,p.y+4*unit);ctx.restore();
    }
    ctx.restore();
  };

  var MACHINE_FOOTPRINTS = new WeakMap();
  function machineFootprint(type) {
    var img = type === 'ballista' ? crossbowKeyPlate(ART.images.t_ballista_base_v2) :
      type === 'bellows' ? crossbowKeyPlate(ART.images.t_bellows_base_v2) : null;
    img = img || ART.images['t_' + type];
    if (!img || !img.width) return null;
    var cached = MACHINE_FOOTPRINTS.get(img);
    if (cached) return cached;
    var c = document.createElement('canvas'), res = 3, w = 54 * res, h = w * img.height / img.width;
    c.width = w; c.height = 20 * res;
    var k = c.getContext('2d', {willReadFrequently:true});
    k.drawImage(img, 0, c.height - h, w, h);
    var a = k.getImageData(0,0,w,c.height).data;
    var mask = document.createElement('canvas'); mask.width = w; mask.height = c.height;
    var m = mask.getContext('2d');
    m.fillStyle = '#0b0708';
    for (var x = 0; x < w; x++) {
      for (var y = c.height - 1; y >= 0; y--) {
        if (a[(y*w+x)*4+3] < 120) continue;
        var rise = (c.height - 1 - y) / res;
        var u = (x+.5)/w;
        var grounded = type === 'mimic' ?
          (u>.02 && u<.17 || u>.515 && u<.74 || u>.85 && u<.945) :
          rise < (type === 'perch' ? 10 : 15);
        if (grounded) {
          m.fillRect(x, Math.max(0,y-8*res), 1, Math.min(y,8*res)+1);
        }
        break;
      }
    }
    c.width = 84*res; c.height = 38*res;
    function shade(dx,dy,blur,alpha) {
      k.shadowColor = 'rgba(9,5,8,'+alpha+')';
      k.shadowBlur = blur*res;
      k.shadowOffsetX = (100+dx)*res; k.shadowOffsetY = dy*res;
      k.drawImage(mask,(12-100)*res,2*res);
    }
    shade(5.2,2.6,6,.55);
    shade(1.1,1.1,2.3,.86);
    shade(.25,.6,.7,.79);
    MACHINE_FOOTPRINTS.set(img,c);
    return c;
  }
  function drawMachineFooting(ctx,tw) {
    var footprint = machineFootprint(tw.type), s = 1+tw.level*.12;
    if (footprint) ctx.drawImage(footprint,tw.x-39*s,tw.y+8-22*s,84*s,38*s);
    else groundShadow(ctx,tw.x,tw.y,38*s,0,1);
  }

  var WICK_HITS = new WeakMap(), KING_RALLIES = new WeakMap();
  Game.prototype._wickContact = function(e) {
    var h=this.hero, at=this.worldT, beat=WICK_HITS.get(h);
    var king=e.type==='boss', heavy=king || e.type==='brute';
    if(!beat || at<beat.last || at-beat.last>.1 || at-beat.at>=1 ||
       (heavy && !beat.heavy)){
      var audible=!beat || at-beat.at>.42;
      beat={at:at,id:e.id,heavy:heavy};
      WICK_HITS.set(h,beat);
      if(audible)Sfx.play(heavy?'crunch':'thud',undefined,{rate:king?.69:heavy?.89:1.08,gain:heavy?.86:.52});
    }
    beat.source=e.type;
    beat.last=at;
  };
  function wickHit(game) {
    var h=game.hero, beat=WICK_HITS.get(h);
    return beat && h.downT<=0 && h.hp>0 && h.hp<h.maxHp &&
      game.worldT>=beat.at && game.worldT-beat.last<.7 ? beat : null;
  }
  Game.prototype._drawWickContact = function(ctx,flight) {
    var beat=wickHit(this);
    if(!beat)return;
    var h=this.hero,u=1/this.view.scale,a=flight||this._heroAnchor(),age=this.worldT-beat.at;
    var f=h.hp/h.maxHp,x=a.x,base=a.y-a.lift;
    ctx.save();
    if(!RM && age<.36){
      var k=clamp((age-.06)/.30,0,1),r=15+(beat.heavy?16:10)*Math.sqrt(k);
      ctx.save();ctx.translate(x,base-22*a.s);ctx.globalAlpha=1-k;
      ctx.lineCap='round';ctx.lineWidth=2.5*u*(1-k)+.5;ctx.strokeStyle='#ffad65';
      ctx.beginPath();ctx.arc(0,0,r,.14,Math.PI-.14);ctx.stroke();
      ctx.strokeStyle='#fff2bb';ctx.lineWidth=1.6*u;
      for(var side=-1;side<=1;side+=2){
        ctx.beginPath();ctx.moveTo(side*(r+1),-5-5*k);ctx.lineTo(side*(r+7),-9-8*k);ctx.stroke();
      }
      ctx.restore();
    }
    var face=ART.images['e_'+beat.source],inset=face?25*u:0;
    var w=76*u+inset,y=base+9*u;
    x=clamp(x,w/2-this.view.ox+4*u,this.view.w-this.view.ox-w/2-4*u);
    if(y+20*u>FLOOR.edge)y=base-HERO_H*a.s-23*u;
    var color=f>.5?'#ffd892':f>.25?'#ffb571':'#ff9286';
    battlePanel(ctx,x-w/2,y,w,19*u,6*u,'#231519f2',color,u);
    if(face){
      ctx.save();ctx.translate(x-w/2+11*u,y+9.5*u);
      ctx.beginPath();ctx.arc(0,0,8.2*u,0,Math.PI*2);ctx.clip();
      ctx.fillStyle='#593a38';ctx.fillRect(-9*u,-9*u,18*u,18*u);
      var dim=Math.min(face.width,face.height)*.78;
      ctx.drawImage(face,(face.width-dim)*.5,0,dim,dim,-8*u,-8*u,16*u,16*u);
      ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.34;
      ctx.drawImage(face,(face.width-dim)*.5,0,dim,dim,-8*u,-8*u,16*u,16*u);
      ctx.restore();
      ctx.strokeStyle='#ffab76';ctx.lineWidth=1.6*u;
      ctx.beginPath();ctx.moveTo(x-w/2+21*u,y+6.5*u);ctx.lineTo(x-w/2+24*u,y+9.5*u);ctx.lineTo(x-w/2+21*u,y+12.5*u);ctx.stroke();
    }
    x+=inset/2;w-=inset;
    battleText(ctx,'Wick  '+Math.max(1,Math.floor(h.hp+1e-7))+' HP',x,y+12*u,10.5,'#fff1d9','center',u,w-6*u,10);
    ctx.fillStyle=color;ctx.fillRect(x-w/2+5*u,y+15*u,(w-10*u)*f,2*u);
    ctx.restore();
  };

  var RAIDER_CASTS=new WeakMap();
  Game.prototype._drawRaiderCast=function(ctx,source){
    var cast=RAIDER_CASTS.get(source.ref);
    if(!cast)return;
    var age=this.worldT-cast.at,tw=cast.machine;
    if(age<0||age>.44||source.ref.hp<=0)return;
    var x=source.tipX,y=source.tipY,u=1/Math.min(1,this.view.scale);
    var x2,y2,best=Infinity;
    ctx.save();
    ctx.globalAlpha*=1-enemySmooth(.22,.44,age);
    ctx.lineCap='round';ctx.lineJoin='round';
    if(tw){
      if(tw.jamT<=0||this.towers.indexOf(tw)<0){ctx.restore();return;}
      x2=tw.x;y2=tw.y-20;
    }else{
      for(var i=0;i<this._draws.length;i++){
        var d=this._draws[i];
        if(d.kind!=='enemy'||d.ref.hp<=0||cast.allies.indexOf(d.ref)<0)continue;
        var mx=d.px,my=d.py+d.fy-d.spriteH+3*u;
        var dist=(x-mx)*(x-mx)+(y-my)*(y-my);
        if(dist<best){best=dist;x2=mx;y2=my;}
        var r=3.3*u;
        ctx.beginPath();ctx.moveTo(mx-r,my);ctx.lineTo(mx+r,my);ctx.moveTo(mx,my-r);ctx.lineTo(mx,my+r);
        ctx.strokeStyle='#0a3c37';ctx.lineWidth=4*u;ctx.stroke();
        ctx.strokeStyle='#adffba';ctx.lineWidth=2*u;ctx.stroke();
      }
      if(best===Infinity){ctx.restore();return;}
    }
    var cx=(x+x2)/2,cy=Math.min(y,y2)-13;
    ctx.beginPath();ctx.moveTo(x,y);
    if(tw){
      var dx=x2-x,dy=y2-y;
      ctx.lineTo(x+dx*.6-dy*.09,y+dy*.6+dx*.09);
      ctx.lineTo(x+dx*.42+dy*.11,y+dy*.42-dx*.11);
      ctx.lineTo(x2,y2);
    }else ctx.quadraticCurveTo(cx,cy,x2,y2);
    ctx.strokeStyle=tw?'#9d3119':'#13594c';ctx.lineWidth=3*u;ctx.stroke();
    ctx.strokeStyle=tw?'#ffc065':'#6cf7b5';ctx.lineWidth=1.3*u;ctx.stroke();
    if(tw){
      var r0=u*(RM?4:3+4*(1-enemySmooth(.05,.26,age)));
      ctx.strokeStyle='#ffebad';ctx.lineWidth=1.45*u;
      ctx.beginPath();ctx.moveTo(x-r0,y);ctx.lineTo(x+r0,y);ctx.moveTo(x,y-r0);ctx.lineTo(x,y+r0);ctx.stroke();
    }else{
      if(!RM){
        var t=1-enemySmooth(0,.28,age),a=1-t;
        casterGleam(ctx,x*a*a+2*a*t*cx+x2*t*t,y*a*a+2*a*t*cy+y2*t*t,6*u,1,true);
      }
      casterGleam(ctx,x,y,8*u,.9,true);
    }
    ctx.restore();
  };

  function byY(a, b) { return a.y - b.y; }
  Game.prototype._drawEntities = function (ctx) {
    var draws = this._draws || (this._draws = []);
    var n = 0, i, rec;
    function slot() { return draws[n] || (draws[n] = { y: 0, kind: '', ref: null, px: 0, py: 0 }); }
    for (i = 0; i < this.towers.length; i++) {
      rec = slot(); n++;
      drawMachineFooting(ctx,this.towers[i]);
      rec.y = this.towers[i].y; rec.kind = 'tower'; rec.ref = this.towers[i];
    }
    for (i = 0; i < this.enemies.length; i++) {
      var en = this.enemies[i];
      rec = slot(); n++;
      var body=paintedRaider(this,en);
      rec.y=body.py+(eFly(en)?28:0);rec.kind='enemy';rec.ref=en;rec.px=body.px;rec.py=body.py;
    }
    for (i = 0; i < this.husks.length; i++) {
      var hs = this.husks[i];
      rec = slot(); n++;
      rec.y = hs.y + (eFly(hs.e) ? 28 : 0); rec.kind = 'husk'; rec.ref = hs;
      rec.px = hs.x; rec.py = hs.y;
    }
    var flight=this._crewFlight(0), otherFlight;
    if (this.rivalSide && this.rival) {
      otherFlight=this._crewFlight(1);
      rec = slot(); n++;
      var rw = this.rivalWick || { x: keepOf(1).x, y: keepOf(1).y + 150 };
      var rmt = (this.rivalManTid >= 0) ? this._towerByTid(this.rivalManTid) : null;
      rec.y = otherFlight ? otherFlight.depth : rmt ? rmt.y + 1 : rw.y;
      rec.kind = 'rivalwick'; rec.ref = null;
    }
    if(flight)crewFlightShadow(ctx,flight);
    if(otherFlight)crewFlightShadow(ctx,otherFlight);
    rec = slot(); n++;
    var mtw2 = this.hero.manned ? this._towerByTid(this.hero.manTid) : null;
    rec.y = flight ? flight.depth : mtw2 ? mtw2.y + 1 : this.hero.y;
    var deck=this._crewFlights[0].deck;
    if(deck && !mtw2 && Math.hypot(this.hero.x-deck.x,this.hero.y-deck.y)<34)
      rec.y=Math.max(rec.y,deck.y+1);
    if(!flight && !mtw2 && wickHit(this)) rec.y+=CFG.heroContact+1;
    rec.kind = 'hero'; rec.ref = null;
    draws.length = n;
    draws.sort(byY);
    for (i = 0; i < n; i++) {
      var d = draws[i];
      if (d.kind === 'rivalwick') this._drawRivalWick(ctx,otherFlight);
      else if (d.kind === 'tower') this._drawTower(ctx, d.ref);
      else if (d.kind === 'enemy') this._drawEnemy(ctx, d.ref, { x: d.px, y: d.py }, d);
      else if (d.kind === 'husk') {
        var hv = d.ref, hr = Math.max(0, hv.t / hv.T);
        var el = hv.T - hv.t;
        var pop = 1 - 0.42 * (el / hv.T);
        hv.e.flashT = el < 0.034 ? 0.55 : 0.12 * hr;
        ctx.save();
        ctx.globalAlpha = el < 0.034 ? 1 : Math.pow(hr, 1.1);
        ctx.translate(d.px, d.py); ctx.scale(pop, pop); ctx.translate(-d.px, -d.py);
        this._drawEnemy(ctx, hv.e, { x: d.px, y: d.py });
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      else this._drawHero(ctx,flight);
    }
    for(i=0;i<n;i++){
      var source=draws[i];
      if(source.kind==='enemy'&&(source.ref.type==='sapper'||source.ref.type==='warlock'))
        this._drawRaiderCast(ctx,source);
    }
    this._drawRepairGlint(ctx,0);
    if(this.rivalSide)this._drawRepairGlint(ctx,1);
    this._drawProjectiles(ctx);
    this._drawWickContact(ctx,flight);
    this._layoutCarrierTags(draws);
    for (i = 0; i < n; i++) {
      var indicator = draws[i];
      if (indicator.kind === 'enemy' && indicator.ref.hp > 0)
        this._drawEnemyIndicators(ctx, indicator.ref, indicator);
    }
    var tags = this._carrierTags, ledger = this._ledger;
    for (i = 0; i < tags.length; i++) {
      var tag = tags[i], amount = clamp(Math.ceil(tag.ref.stolen), 1, ledger.max);
      ctx.drawImage(ledger.c, 0, (amount-1)*ledger.h*ledger.scale, ledger.w*ledger.scale, ledger.h*ledger.scale,
        tag.tagX-ledger.w/2, tag.tagY-ledger.h, ledger.w, ledger.h);
    }
  };

  Game.prototype._drawProjectiles = function (ctx) {
    for (var i = 0; i < this.projectiles.length; i++) {
      var pr = this.projectiles[i];
      var flight = pr.kind === 'fire' ? SHOT_VISUALS.get(pr) : null;
      if (flight && !flight.released) {
        flight.source = this._crewFlightMuzzle() || this._muzzle(true);
        flight.released = true;
      }
      var pp=this._projectilePresentation(pr);
      if (pr.kind === 'lob') {
        var la = pp.progress, lm = Math.max(0, la - .055), lb = Math.max(0, la - .12);
        var lx = pr.tx - pr.sx, ly = pr.ty - pr.sy;
        var mx = pr.sx + lx * lm, my = pr.sy + ly * lm - Math.sin(lm * Math.PI) * 60;
        var bx = pr.sx + lx * lb, by = pr.sy + ly * lb - Math.sin(lb * Math.PI) * 60;
        var vx = lx, vy = ly - Math.cos(la * Math.PI) * Math.PI * 60;
        var vl = Math.sqrt(vx * vx + vy * vy) || 1, nx = -vy / vl, ny = vx / vl;
        var fireTime = RM ? 0 : machineTime(this), phase = pr.sx * .13 + pr.sy * .09 + pr.tx * .07;
        var curl = Math.sin(fireTime * 13 + phase) * 2.4;
        ctx.save();
        var wake = ctx.createLinearGradient(bx,by,pp.x,pp.y);
        wake.addColorStop(0,'rgba(193,63,20,0)');wake.addColorStop(.42,'rgba(227,87,22,.65)');wake.addColorStop(1,'#ffaf45');
        ctx.fillStyle = wake;
        ctx.beginPath();ctx.moveTo(pp.x + nx * 3.8, pp.y + ny * 3.8);
        ctx.quadraticCurveTo(mx + nx * (3.4 + curl), my + ny * (3.4 + curl), bx + nx * curl, by + ny * curl);
        ctx.quadraticCurveTo(mx - nx * 2, my - ny * 2, pp.x - nx * 3.3, pp.y - ny * 3.3);ctx.closePath();ctx.fill();
        ctx.fillStyle = 'rgba(255,191,77,.82)';
        ctx.beginPath();ctx.moveTo(pp.x + nx * 2, pp.y + ny * 2);
        ctx.quadraticCurveTo(mx + nx * curl, my + ny * curl, bx * .38 + mx * .62, by * .38 + my * .62);
        ctx.quadraticCurveTo(mx - nx, my - ny, pp.x - nx * 1.8, pp.y - ny * 1.8);ctx.closePath();ctx.fill();
        ctx.translate(pp.x, pp.y);ctx.rotate((RM ? 0 : fireTime * 8) + phase);
        var heat=ctx.createRadialGradient(0,0,3,0,0,10);
        heat.addColorStop(0,'rgba(255,143,40,.66)');heat.addColorStop(1,'rgba(250,84,15,0)');
        ctx.fillStyle=heat;ctx.fillRect(-10,-10,20,20);
        var coal = ctx.createRadialGradient(-1.2,-1.4,.3,0,0,5);
        coal.addColorStop(0,'#fff0bd');coal.addColorStop(.34,'#ffcf69');coal.addColorStop(.72,'#f08229');coal.addColorStop(1,'#84391e');
        ctx.fillStyle = coal;
        ctx.beginPath();ctx.moveTo(-4,-1.8);ctx.quadraticCurveTo(-3.7,-4,-.6,-4.2);ctx.quadraticCurveTo(3,-4,4,-.9);ctx.quadraticCurveTo(4.3,2.3,1.5,3.5);ctx.quadraticCurveTo(-2,4.4,-4,-1.8);ctx.fill();
        ctx.strokeStyle = 'rgba(100,43,22,.75)';ctx.lineWidth = .8;
        ctx.beginPath();ctx.moveTo(2.7,-2.1);ctx.lineTo(1,-.8);ctx.lineTo(2.5,.7);ctx.moveTo(-2.7,1.2);ctx.lineTo(-1.4,2.1);ctx.stroke();
        ctx.restore();
      } else if (pr.kind === 'fire') {
        var trail = flight ? Math.min(22, Math.hypot(pp.x-flight.source.x, pp.y-flight.source.y)) : 18;
        var lick = RM ? 0 : Math.sin(this.worldT * 14 + pr.target) * 2;
        ctx.save(); ctx.translate(pp.x,pp.y); ctx.rotate(Math.atan2(pp.dy,pp.dx));
        if (flight && trail < 12) {
          var clear = trail / 12, size = .31 + .69 * clear;
          ctx.globalAlpha *= .48 + .52 * clear;
          ctx.scale(size, size);
          trail /= size;
        }
        var glow = ctx.createRadialGradient(0,0,2,0,0,12);
        glow.addColorStop(0,'rgba(255,156,39,.62)');glow.addColorStop(1,'rgba(255,89,12,0)');
        ctx.fillStyle=glow;ctx.fillRect(-12,-12,24,24);
        var flame = ctx.createLinearGradient(-trail,0,4,0);
        flame.addColorStop(0,'rgba(239,69,14,.15)');flame.addColorStop(.55,'#ff611a');flame.addColorStop(1,'#ffb532');
        ctx.fillStyle=flame;ctx.beginPath();ctx.arc(0,0,4.6,-Math.PI/2,Math.PI/2);
        ctx.bezierCurveTo(-trail*.4,5,-trail*.55,lick-1,-trail,lick+1);
        ctx.quadraticCurveTo(-trail*.76,lick-2,-trail*.38,-1.5);
        ctx.quadraticCurveTo(-trail*.56,-3,-trail*.69,-5-lick);
        ctx.quadraticCurveTo(-trail*.4,-3,0,-4.6);ctx.fill();
        ctx.fillStyle='#fff4a6';ctx.beginPath();ctx.arc(.4,0,2.9,-Math.PI/2,Math.PI/2);
        ctx.quadraticCurveTo(-trail*.27,2,-trail*.61,lick*.5-.6);
        ctx.quadraticCurveTo(-trail*.24,.2,.4,-2.9);ctx.fill();
        ctx.fillStyle='#fffde1';ctx.beginPath();ctx.arc(1,-.5,1.5,0,Math.PI*2);ctx.fill();ctx.restore();
      } else if(pp.type==='perch') {
        ctx.save();ctx.translate(pp.x,pp.y);ctx.rotate(Math.atan2(pp.dy,pp.dx));
        var wakeLength=Math.min(18,pp.distance);
        var dust=ctx.createLinearGradient(-wakeLength,0,0,0);
        dust.addColorStop(0,'rgba(171,195,207,0)');dust.addColorStop(1,pr.net?'#85eaff':'#d4e3e6');
        ctx.fillStyle=dust;ctx.beginPath();ctx.moveTo(-wakeLength,0);
        ctx.lineTo(0,-3.1);ctx.lineTo(0,3.1);ctx.closePath();ctx.fill();
        ctx.save();
        if(!RM)ctx.rotate(pp.progress*5.6);
        ctx.fillStyle='#526176';ctx.strokeStyle='#211f29';ctx.lineWidth=1;
        ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(1,-4.4);ctx.lineTo(-4,-3);ctx.lineTo(-5,2);
        ctx.lineTo(.5,4.6);ctx.closePath();ctx.stroke();ctx.fill();
        ctx.fillStyle='#e9e3cb';ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(1,-4.4);
        ctx.lineTo(-4,-3);ctx.lineTo(.3,-.3);ctx.closePath();ctx.fill();
        ctx.fillStyle='#909eb3';ctx.beginPath();ctx.moveTo(-4,-3);ctx.lineTo(-5,2);ctx.lineTo(.3,-.3);ctx.closePath();ctx.fill();
        ctx.restore();
        if(pr.net){ctx.strokeStyle='#9bdce7';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,0,7,5,0,0,6.283);ctx.stroke();}
        if(pr.shieldbreak){ctx.strokeStyle='#e2d7b3';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-2,-3);ctx.lineTo(2,3);ctx.moveTo(1,-3);ctx.lineTo(5,1);ctx.stroke();}
        ctx.restore();
      } else {
        ctx.save();ctx.translate(pp.x,pp.y);ctx.rotate(Math.atan2(pp.dy,pp.dx));
        var reach=pp.distance===undefined?30:Math.min(30,pp.distance);
        if(reach<30){ctx.beginPath();ctx.rect(-reach,-5,reach+1,10);ctx.clip();}
        if(!RM){
          ctx.fillStyle='rgba(255,213,135,.26)';
          ctx.beginPath();ctx.moveTo(-30,0);ctx.lineTo(-9,-2);ctx.lineTo(-9,2);ctx.closePath();ctx.fill();
        }
        ctx.fillStyle='#472916';ctx.fillRect(-19,-1.5,15,3);
        ctx.fillStyle=pr.crit?'#ffad47':'#e2a55d';ctx.fillRect(-19,-1,15,1.3);
        ctx.fillStyle='#74899c';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-7,-3);
        ctx.lineTo(-6,0);ctx.lineTo(-7,3);ctx.closePath();ctx.fill();
        ctx.fillStyle=pr.hops>0?'#fff3be':'#f4f7ff';ctx.beginPath();ctx.moveTo(0,0);
        ctx.lineTo(-7,-3);ctx.lineTo(-6,0);ctx.closePath();ctx.fill();
        ctx.fillStyle='#f19b5a';ctx.beginPath();ctx.moveTo(-14,0);
        ctx.lineTo(-18,-3);ctx.lineTo(-22,-3);ctx.lineTo(-19,0);ctx.closePath();ctx.fill();
        ctx.fillStyle='#c44730';ctx.beginPath();ctx.moveTo(-14,0);
        ctx.lineTo(-18,3);ctx.lineTo(-22,3);ctx.lineTo(-19,0);ctx.closePath();ctx.fill();
        if(pr.crit){ctx.fillStyle='#ffdb80';ctx.fillRect(-18,-.6,16,1.2);}
        ctx.restore();
      }
    }
  };

  Game.prototype._drawMouthAlarm = function (ctx) {
    var esc = 0;
    var escLn = [];
    for (var q = 0; q < this.enemies.length; q++) {
      var c = this.enemies[q];
      if (c.fleeing && c.stolen > 0) {
        var cl = c.ln | 0, ce = 1 - Math.min(1, c.d / 220);
        esc = Math.max(esc, ce);
        escLn[cl] = Math.max(escLn[cl] || 0, ce);
      }
    }
    if (esc <= 0.02) return;
    for (var al = 0; al < LANES.length; al++) {
      var ae = escLn[al] || 0;
      if (ae <= 0.02) continue;
      var m0 = LANES[al].pts[0];
      var pul = RM ? .85 : .72 + .28 * Math.sin(this.worldT * (4 + 8 * ae));
      var next = LANES[al].pts[1];
      ctx.save();ctx.translate(m0[0],m0[1]);ctx.rotate(Math.atan2(next[1]-m0[1],next[0]-m0[0]));
      ctx.globalAlpha *= (.30+.65*ae)*pul;
      var glow=ctx.createRadialGradient(-7,0,4,-7,0,38+ae*16);
      glow.addColorStop(0,'rgba(255,69,33,.75)');glow.addColorStop(.55,'rgba(242,34,15,.38)');
      glow.addColorStop(1,'rgba(223,23,11,0)');
      ctx.fillStyle=glow;ctx.fillRect(-61,-54,108,108);
      ctx.strokeStyle='#ffb061';ctx.lineWidth=2;
      for(var side=-1;side<=1;side+=2){
        ctx.beginPath();ctx.moveTo(-19,side*17);ctx.lineTo(6,side*22);ctx.stroke();
      }
      ctx.restore();
    }
  };
  Game.prototype._drawTar = function (ctx) {
    var time = RM ? 0 : this.worldT;
    for (var i = 0; i < this.tar.length; i++) {
      var tp = this.tar[i];
      var fade = clamp((tp.until - this.worldT) / .6, 0, 1);
      if (fade <= 0) continue;
      var a = pathPointAt(tp.d, tp.ln), heat = .72 + .12 * Math.sin(time * 5 + tp.d);
      ctx.save();ctx.globalAlpha *= fade;
      ctx.save();ctx.translate(a.x,a.y);ctx.scale(1,.48);
      var soot = ctx.createRadialGradient(0,0,tp.w*.12,0,0,tp.w*.62);
      soot.addColorStop(0,'rgba(26,15,8,.70)');soot.addColorStop(.65,'rgba(26,15,8,.50)');soot.addColorStop(1,'rgba(26,15,8,0)');
      ctx.fillStyle=soot;ctx.beginPath();ctx.arc(0,0,tp.w*.62,0,6.283);ctx.fill();ctx.restore();
      ctx.fillStyle = 'rgba(175,69,23,'+(.13*heat)+')';
      ctx.beginPath();ctx.ellipse(a.x,a.y,tp.w*.40,tp.w*.16,0,0,6.283);ctx.fill();
      for (var s = 0; s < 3; s++) {
        var sa = pathPointAt(tp.d + (s - 1) * tp.w * .3, tp.ln);
        var phase = tp.d * .17 + tp.tid * .73 + s * 2.17;
        var flameH = (s === 1 ? 9 : s === 0 ? 5.5 : 6.5) * (.86 + .14 * Math.sin(time * (7 + s) + phase)) * (.5 + .5 * fade);
        var lean = Math.sin(time * 5.4 + phase) * 1.7;
        var rootX = sa.x + Math.sin(phase*.6)*1.4, rootY = sa.y - .5 + Math.sin(phase*1.7)*1.3;
        ctx.fillStyle = 'rgba(32,20,12,.62)';ctx.beginPath();ctx.moveTo(rootX-3.2,rootY+.8);ctx.lineTo(rootX-1.6,rootY-.2);ctx.lineTo(rootX+.7,rootY+.1);ctx.lineTo(rootX+3,rootY+1.1);ctx.lineTo(rootX+.6,rootY+2);ctx.closePath();ctx.fill();
        ctx.fillStyle = 'rgba(230,101,31,.88)';
        ctx.beginPath();ctx.moveTo(rootX-2.2,rootY+1);
        ctx.quadraticCurveTo(rootX-3,rootY-flameH*.38,rootX+lean,rootY-flameH);
        ctx.quadraticCurveTo(rootX+lean*.25+.8,rootY-flameH*.43,rootX+2.4,rootY-.5);
        ctx.quadraticCurveTo(rootX+1,rootY+1.6,rootX-2.2,rootY+1);ctx.fill();
        ctx.fillStyle = '#ffc660';
        ctx.beginPath();ctx.moveTo(rootX-1.2,rootY+.7);
        ctx.quadraticCurveTo(rootX-1.3,rootY-flameH*.24,rootX+lean*.25,rootY-flameH*.57);
        ctx.quadraticCurveTo(rootX+1.6,rootY-flameH*.17,rootX+1.2,rootY+.7);ctx.closePath();ctx.fill();
        ctx.fillStyle = '#ffe5a0';ctx.beginPath();ctx.ellipse(rootX,rootY+.3,.8,.65,0,0,6.283);ctx.fill();
      }
      ctx.restore();
    }
  };
  function raiderWidth(type){return type==='boss'?62:type==='brute'?46:type==='shield'?24:36;}
  var ENEMY_BODY_ASPECT = {looter:700/477,scout:665/700,brute:700/545,shield:700/297,
    bat:700/643,warlock:700/497,blinker:700/541,boss:700/551,sapper:700/512,splitter:700/439};
  Game.prototype._enemyImpactPoint = function(e){
    e=paintedRaider(this,e);
    var w=raiderWidth(e.type)*depthScale(e.py);
    var lift=e.type==='bat'?gloomwingLift(e,e.paintTime===undefined?this.worldT:e.paintTime):(eFly(e)?26:0);
    return {x:e.px,y:e.py+6-lift-w*(ENEMY_BODY_ASPECT[e.type]||1.4)*.52};
  };
  Game.prototype._towerAimPoint = function(tw){
    var x=tw._aimX===undefined?tw.x+75:tw._aimX,y=tw._aimY===undefined?tw.y-70:tw._aimY;
    var remembered=TOWER_AIM_POINTS.get(tw);if(remembered&&remembered.x===tw._aimX&&remembered.y===tw._aimY)return remembered.point;
    for(var i=0;i<this.enemies.length;i++){
      var e=this.enemies[i];if(Math.abs(e.px-x)<.01&&Math.abs(e.py-y)<.01)return this._enemyImpactPoint(e);
    }
    return {x:x,y:y};
  };
  var CROSSBOW_KEY_CACHE = new WeakMap();
  function crossbowKeyPlate(img){
    if(!img||!img.width)return null;
    var old=CROSSBOW_KEY_CACHE.get(img);if(old)return old;
    var c=document.createElement('canvas'),scale=Math.min(1,640/img.width);
    c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);
    var ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,c.width,c.height);
    var data=ctx.getImageData(0,0,c.width,c.height),a=data.data,minX=c.width,minY=c.height,maxX=0,maxY=0;
    for(var p=0;p<a.length;p+=4){
      var r=a[p],g=a[p+1],b=a[p+2],key=Math.min(r,b)-g;
      if(r>140&&b>120&&key>65){a[p+3]=0;}
      if(a[p+3]>32){var at=p/4,x=at%c.width,y=Math.floor(at/c.width);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
    }
    if(maxX<minX||maxY<minY)return null;
    ctx.putImageData(data,0,0);var trim=document.createElement('canvas');
    trim.width=maxX-minX+1;trim.height=maxY-minY+1;trim.getContext('2d').drawImage(c,minX,minY,trim.width,trim.height,0,0,trim.width,trim.height);
    for(var f=0;f<FINISH_PLATES.length;f++)if(ART.images[FINISH_PLATES[f]]===img){
      trim._finishKey=FINISH_PLATES[f];trim._srcKey=trim._finishKey+'@trim';break;
    }
    CROSSBOW_KEY_CACHE.set(img,trim);return trim;
  }
  function crossbowPlateHit(img,x,y,w,h,left,top,pad){
    if(x<left-pad||x>left+w+pad||y<top-pad||y>top+h+pad)return false;
    var mask=machineHitMask(img),sx=(x-left)/w*mask.w,sy=(y-top)/h*mask.h,rx=Math.ceil(pad/w*mask.w),ry=Math.ceil(pad/h*mask.h);
    for(var yy=Math.max(0,Math.floor(sy)-ry);yy<=Math.min(mask.h-1,Math.ceil(sy)+ry);yy++)
      for(var xx=Math.max(0,Math.floor(sx)-rx);xx<=Math.min(mask.w-1,Math.ceil(sx)+rx);xx++)if(mask.alpha[(yy*mask.w+xx)*4+3]>32)return true;
    return false;
  }
  Game.prototype._crossbowHit=function(point,tw,pad){
    var base=crossbowKeyPlate(ART.images.t_ballista_base_v2),weapon=crossbowKeyPlate(ART.images.t_ballista_turntable_v2);
    if(!base||!weapon)return false;
    var p=this._crossbowPose(tw),w=54*p.s,h=w*base.height/base.width;
    if(crossbowPlateHit(base,point.x-tw.x,point.y-tw.y-8,w,h,-w/2,-h,pad))return true;
    var dx=point.x-p.x,dy=(point.y-p.y)/.57,c=Math.cos(p.yaw),s=Math.sin(p.yaw),ww=60*p.s,hh=ww*weapon.height/weapon.width;
    return crossbowPlateHit(weapon,c*dx+s*dy+p.kick,-s*dx+c*dy,ww,hh,-.46*ww,-.5*hh,pad/.57);
  };

  function machineFrame(game){
    var bank=RAIDER_FRAMES.get(game);
    return bank&&bank.rendering&&game.worldT===bank.from+1/CFG.stepHz?bank.fraction:1;
  }
  function machineTime(game){return game.worldT-(1-machineFrame(game))/CFG.stepHz;}
  function firedAgo(game,tw){
    return tw.shotT>0?Math.max(0,tw.shotT-(1-machineFrame(game))/CFG.stepHz):tw.shotT;
  }
  Game.prototype._crossbowPose = function(tw,target,shot){
    var s=1+tw.level*.12,cx=tw.x-4.4*s,cy=tw.y-24.5*s;
    target=target||this._towerAimPoint(tw);
    var dx=target.x-cx,dy=target.y-cy;
    var yaw=Math.atan2(dy/.57,dx),ux=Math.cos(yaw),uy=Math.sin(yaw)*.57;
    var t=shot===undefined?firedAgo(this,tw):shot;
    var kick=!RM&&!(tw.jamT>0)&&t>=0&&t<.34?
      3.4*s*Math.cos(24*t)*Math.pow(1-t/.34,3):0;
    var muzzle=31.8*s-kick;
    return {x:cx,y:cy,yaw:yaw,s:s,kick:kick,muzzle:{x:cx+ux*muzzle,y:cy+uy*muzzle},target:target,
      dx:ux/Math.sqrt(ux*ux+uy*uy),dy:uy/Math.sqrt(ux*ux+uy*uy)};
  };
  Game.prototype._drawCrossbow = function(ctx,tw){
    var base=crossbowKeyPlate(ART.images.t_ballista_base_v2),weapon=crossbowKeyPlate(ART.images.t_ballista_turntable_v2);
    if(!base||!weapon)return false;
    base=this._finishPlate(base,tw.own);weapon=this._finishPlate(weapon,tw.own);
    var pose=this._crossbowPose(tw),s=pose.s,w=54*s,h=w*base.height/base.width;
    drawStationPlate(ctx,base,'ballista',this._crewStationFade(tw),tw.x-w/2,tw.y+8-h,w,h);
    ctx.fillStyle='#57412a';ctx.fillRect(pose.x-3*s,pose.y,6*s,5*s);
    ctx.fillStyle='#b28a46';ctx.beginPath();ctx.ellipse(pose.x,pose.y+1*s,4*s,2*s,0,0,6.283);ctx.fill();
    ctx.save();ctx.translate(pose.x,pose.y);ctx.scale(1,.57);ctx.rotate(pose.yaw);ctx.translate(-pose.kick,0);
    var ww=60*s,hh=ww*weapon.height/weapon.width,px=.46*ww,py=.50*hh;
    ctx.save();ctx.globalAlpha*=.4;ctx.drawImage(weapon,-px,-py+2*s,ww,hh);ctx.restore();
    ctx.drawImage(weapon,-px,-py,ww,hh);ctx.restore();
    return true;
  };

  Game.prototype._bellowsPose=function(tw,work){
    var base=crossbowKeyPlate(ART.images.t_bellows_base_v2);
    if(!base)return null;
    var s=1+tw.level*.12,w=54*s,h=w*base.height/base.width;
    var body={x:tw.x-w/2,y:tw.y+8-h,w:w,h:h};
    work=work||this._machineOperatingPose(tw);
    var phase=!RM&&work.working?machineTime(this)*(tw._manned?9.2:7.6):0;
    return {body:body,s:s,working:work.working,phase:phase,
      fan:{x:body.x+w*.4568,y:body.y+h*.0284,w:14.6*s,angle:phase+.785398,plane:.57},
      outlets:[{x:body.x+w*.275,y:body.y+h*.714},
        {x:body.x+w*.357,y:body.y+h*.699},{x:body.x+w*.436,y:body.y+h*.726}]};
  };
  Game.prototype._bellowsHit=function(point,tw,pad){
    var base=crossbowKeyPlate(ART.images.t_bellows_base_v2),fan=crossbowKeyPlate(ART.images.t_bellows_fan_v2);
    var p=this._bellowsPose(tw);if(!p||!fan)return false;
    var b=p.body;
    if(crossbowPlateHit(base,point.x,point.y,b.w,b.h,b.x,b.y,pad))return true;
    var f=p.fan,dx=point.x-f.x,dy=(point.y-f.y)/f.plane,c=Math.cos(f.angle),s=Math.sin(f.angle),h=f.w*fan.height/fan.width;
    return crossbowPlateHit(fan,c*dx+s*dy,-s*dx+c*dy,f.w,h,-f.w/2,-h/2,pad/f.plane);
  };
  Game.prototype._drawBellows=function(ctx,tw,work){
    var base=crossbowKeyPlate(ART.images.t_bellows_base_v2),fan=crossbowKeyPlate(ART.images.t_bellows_fan_v2);
    var p=this._bellowsPose(tw,work);if(!p||!fan)return false;
    base=this._finishPlate(base,tw.own);fan=this._finishPlate(fan,tw.own);
    var b=p.body,f=p.fan,fh=f.w*fan.height/fan.width;
    ctx.drawImage(base,b.x,b.y,b.w,b.h);
    ctx.save();ctx.translate(f.x,f.y);ctx.scale(1,f.plane);ctx.rotate(f.angle);
    ctx.drawImage(fan,-f.w/2,-fh/2,f.w,fh);ctx.restore();
    if(p.working){
      ctx.save();ctx.lineCap='round';
      for(var j=0;j<p.outlets.length;j++){
        var q=p.outlets[j],t=RM?.42:(machineTime(this)*1.55+j*.29)%1;
        var fade=RM?.40:Math.sin(t*Math.PI)*.73,reach=(5+14*t)*p.s;
        var lift=(t*5+j-1)*p.s;
        ctx.strokeStyle='rgba(255,220,151,'+fade+')';ctx.lineWidth=(1.55-.8*t)*p.s;
        ctx.beginPath();ctx.moveTo(q.x,q.y);
        ctx.bezierCurveTo(q.x-reach*.38,q.y+3*p.s,
          q.x-reach*.9,q.y+6*p.s,q.x-reach,q.y+3*p.s-lift);ctx.stroke();
        if(!RM){
          ctx.fillStyle='rgba(255,226,146,'+fade+')';
          ctx.beginPath();ctx.arc(q.x-reach,q.y+2*p.s-lift,1.15*p.s,0,6.283);ctx.fill();
        }
      }
      ctx.restore();
    }
    return true;
  };

  var SHOT_VISUALS=new WeakMap(), TOWER_AIM_POINTS=new WeakMap();
  Game.prototype._roostPose=function(tw,target){
    target=target||this._towerAimPoint(tw);
    var s=1+tw.level*.12,w=54*s,h=w*700/418,sign=target.x>=tw.x?-1:1;
    var rot=clamp(Math.atan2(target.y-(tw.y-h*.79+8),Math.abs(target.x-tw.x)||.001)*.10,-.12,.12),a=rot*sign;
    var px=0,py=-h*.54,mx=-w*.28,my=-h*.70-py;
    return {sign:sign,rotation:rot,muzzle:{x:tw.x+sign*(Math.cos(a)*mx-Math.sin(a)*my),y:tw.y+8+py+Math.sin(a)*mx+Math.cos(a)*my},
      dx:-sign,dy:-.10,target:target};
  };
  Game.prototype._roostHit=function(point,tw,pad){
    var layers=this._turretFor('t_perch',TOWER_TYPES.perch,tw.own);if(!layers)return false;
    var pose=this._roostPose(tw),w=54*(1+tw.level*.12),h=w*700/418;
    var dx=(point.x-tw.x)*pose.sign,dy=point.y-tw.y-8;
    if(crossbowPlateHit(layers.base,point.x-tw.x,dy,w,h,-w/2,-h,pad))return true;
    var a=pose.rotation*pose.sign,c=Math.cos(a),s=Math.sin(a),py=-h*.54;
    return crossbowPlateHit(layers.top,c*dx+s*(dy-py),-s*dx+c*(dy-py)+py,w,h,-w/2,-h,pad);
  };
  Game.prototype._rememberAim=function(tw,e){
    TOWER_AIM_POINTS.set(tw,{x:tw._aimX,y:tw._aimY,point:this._enemyImpactPoint(e)});
  };
  Game.prototype._registerShotVisual=function(pr,tw,target,origin){
    var point=this._enemyImpactPoint(target),pose=tw.type==='ballista'?this._crossbowPose(tw,point,0):this._roostPose(tw,point);
    SHOT_VISUALS.set(pr,{type:tw.type,source:pose.muzzle,aim:point,dx:pose.dx,dy:pose.dy,
      x:origin.x,y:origin.y,travel:0,lastX:origin.x,lastY:origin.y});
    return pose.muzzle;
  };
  Game.prototype._projectilePresentation=function(pr){
    var fraction=machineFrame(this);
    if(pr.kind==='lob'){
      var a=clamp((pr.t-(1-fraction)/CFG.stepHz)/pr.dur,0,1);
      return {x:pr.sx+(pr.tx-pr.sx)*a,y:pr.sy+(pr.ty-pr.sy)*a-Math.sin(a*Math.PI)*60,
        dx:pr.tx-pr.sx,dy:pr.ty-pr.sy-Math.cos(a*Math.PI)*Math.PI*60,type:'lob',progress:a};
    }
    var v=SHOT_VISUALS.get(pr),target=null;
    for(var i=0;i<this.enemies.length;i++)if(this.enemies[i].id===pr.target){target=this.enemies[i];break;}
    if(!v||!target)return {x:pr.x,y:pr.y,dx:pr.dx===undefined?1:pr.dx,dy:pr.dy===undefined?0:pr.dy,type:pr.kind};
    var end=this._enemyImpactPoint(target),lx=pr.x-v.lastX,ly=pr.y-v.lastY;
    var seen=paintedRaider(this,target),travel=v.travel+Math.sqrt(lx*lx+ly*ly)*fraction;
    var rx=seen.px-v.lastX-lx*fraction,ry=seen.py-v.lastY-ly*fraction;
    var remaining=Math.max(0,Math.sqrt(rx*rx+ry*ry)-10),t=travel/(travel+remaining||1);
    var x=v.source.x+(end.x-v.source.x)*t,y=v.source.y+(end.y-v.source.y)*t;
    var dx=end.x-v.source.x,dy=end.y-v.source.y;
    if(v.type==='perch'){
      var bx=v.source.x+v.dx*20,by=v.source.y-9,one=1-t;
      x=one*one*v.source.x+2*one*t*bx+t*t*end.x;y=one*one*v.source.y+2*one*t*by+t*t*end.y;
      dx=2*one*(bx-v.source.x)+2*t*(end.x-bx);dy=2*one*(by-v.source.y)+2*t*(end.y-by);
    }
    var n=Math.sqrt(dx*dx+dy*dy)||1;
    return {x:x,y:y,dx:dx/n,dy:dy/n,type:v.type,progress:t,distance:Math.hypot(x-v.source.x,y-v.source.y)};
  };

  Game.prototype._muzzleOf = function (tw, tx, ty) {
    var m = TOWER_TYPES[tw.type].muzzle;
    if (!m) return { x: tw.x, y: tw.y - 26 };
    var f = (tx - tw.x) >= 0 ? 1 : -1;
    var ms = 1 + tw.level * 0.12;
    return { x: tw.x + f * m.fwd * ms, y: tw.y - m.up * ms };
  };

  Game.prototype._rimFor = function (spriteId) {
    this._rimCache = this._rimCache || {};
    if (this._rimCache[spriteId] !== undefined) return this._rimCache[spriteId];
    var img = ART.images[spriteId];
    if (!img || !img.width) return (this._rimCache[spriteId] = null);
    var cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    var x = cv.getContext('2d');
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = 'rgba(255,196,124,1)';
    x.fillRect(0, 0, cv.width, cv.height);
    return (this._rimCache[spriteId] = cv);
  };

  Game.prototype._turretFor = function (spriteId, tt, side) {
    if (!tt || !tt.turret) return null;
    this._turretCache = this._turretCache || {};
    var fin = this._sideItem(side | 0, 'finish');
    var key = spriteId + '@' + ((fin && fin.id) || 'brass');
    if (this._turretCache[key] !== undefined) return this._turretCache[key];
    var img = this._finishPlate(ART.images[spriteId], side);
    if (!img || !img.width) return (this._turretCache[key] = null);
    var w = img.width, h = img.height;
    var cut = Math.round(h * tt.turret.cut), F = Math.max(2, Math.round(h * 0.012));
    function half(keepTop) {
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var x = cv.getContext('2d');
      x.drawImage(img, 0, 0);
      x.globalCompositeOperation = 'destination-out';
      var g = x.createLinearGradient(0, cut - F, 0, cut + F);
      g.addColorStop(0, keepTop ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,1)');
      g.addColorStop(1, keepTop ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, cut - F, w, 2 * F);
      x.fillStyle = '#000';
      if (keepTop) x.fillRect(0, cut + F, w, h - cut - F);
      else x.fillRect(0, 0, w, cut - F);
      x.globalCompositeOperation = 'source-over';
      return cv;
    }
    return (this._turretCache[key] = {
      top: half(true), base: half(false), pvx: tt.turret.pvx, pvy: tt.turret.pvy });
  };

  Game.prototype._machineOperatingPose = function (tw) {
    var jam = tw.jamT > 0, since = tw.shotT === undefined ? 9 : firedAgo(this,tw);
    var shot = !jam && since >= 0 && since < .56 ? Math.pow(1 - since / .56, 2) : 0;
    var working = false;
    if (!jam && this.waveActive && tw.type === 'press') working = true;
    if (!jam && this.waveActive && tw.type === 'bellows') {
      var range = lvlRow(tw).range;
      for (var i = 0; i < this.towers.length; i++) {
        var other = this.towers[i], dx = other.x - tw.x, dy = other.y - tw.y;
        if (!TOWER_TYPES[other.type].support && this._sameSide(other.own, tw.own) && dx * dx + dy * dy <= range * range) { working = true; break; }
      }
    }
    var motion = !RM && !jam;
    var time=machineTime(this),turn=0,bite=0;
    if(motion && since>=0){
      if(tw.type==='rotor' && since<.48){
        var u=since/.48;
        turn=6.2831853*u*(2-u);
      }
      if(tw.type==='mimic'&&since<.45){
        var lift=clamp((since-.055)/.395,0,1);
        bite=(1-lift)*(1-lift)*(1-2.3*lift);
      }
    }
    var stroke=motion&&working?.5-.5*Math.cos(time*4):0;
    return { jam:jam,shot:shot,flash:RM?0:shot,kick:motion?shot:0,turn:turn,bite:bite,working:working,
      fireTime:RM||this._previewMachine?0:time,firePhase:((tw.x||0)*.017+(tw.y||0)*.009)%1,
      pump:motion&&working?Math.sin(time*5.5):0,
      press:stroke*stroke*(3-2*stroke) };
  };

  var MACHINE_WORK_CACHE=new WeakMap();
  function machineWorkParts(img,type){
    var old=MACHINE_WORK_CACHE.get(img);if(old)return old;
    var h=Math.min(384,img.height),w=Math.round(h*img.width/img.height);
    var width=type==='rotor'?588:type==='mimic'?503:418;
    function layer(points){
      var c=document.createElement('canvas');c.width=w;c.height=h;
      var k=c.getContext('2d');k.save();k.scale(w/width,h/700);
      if(points){
        k.beginPath();
        for(var i=0;i<points.length;i+=2){
          if(!i)k.moveTo(points[i],points[i+1]);else k.lineTo(points[i],points[i+1]);
        }
        k.closePath();k.clip();
      }
      k.drawImage(img,0,0,width,700);k.restore();
      return c;
    }
    var p;
    if(type==='rotor'){
      p={
        body:layer([0,362,197,362,221,320,229,264,271,196,273,181,308,216,317,228,
          317,255,311,264,316,319,377,332,434,330,457,327,502,323,528,310,588,313,588,700,0,700]),
        hub:layer([207,160,220,128,252,116,282,119,307,133,314,162,302,180,272,192,230,187]),
        blades:layer([0,31,93,31,249,119,224,159,213,177,0,122])
      };
      var vanes=p.blades.getContext('2d');
      vanes.drawImage(layer([275,120,339,44,324,35,374,0,493,0,493,60,311,173]),0,0);
      vanes.drawImage(layer([279,195,313,170,570,223,570,306,497,310,460,326,388,277]),0,0);
      vanes.drawImage(layer([34,285,215,173,267,198,165,361,33,300]),0,0);
    }else if(type==='mimic'){
      p={
        body:layer([0,205,85,199,129,226,290,244,394,280,492,251,503,253,503,700,0,700]),
        lid:layer([0,0,503,0,503,258,444,307,402,289,352,215,337,252,314,249,
          311,204,304,197,282,235,261,232,258,180,175,171,142,158,119,202,
          105,198,95,161,86,200,61,208,0,162]),
        rim:layer([0,333,52,310,86,279,100,279,111,335,112,380,226,407,
          300,405,352,368,366,334,388,332,399,365,450,346,475,338,478,443,
          339,529,0,457])
      };
    }else{
      p={
        far:layer([0,0,150,0,151,100,106,103,86,134,0,124]),
        near:layer([220,145,248,132,242,79,418,79,418,220,283,215,264,175]),
        body:layer([0,125,83,130,103,102,144,94,154,0,246,0,246,127,216,142,
          260,179,285,215,418,224,418,700,0,700])
      };
    }
    MACHINE_WORK_CACHE.set(img,p);return p;
  }

  function paintGargoyle(ctx,img,w,h,pose){
    if(!pose.kick){ctx.drawImage(img,-w/2,-h,w,h);return;}
    var p=machineWorkParts(img,'perch');
    function wing(layer,x,y,angle){
      var px=w*(x/418-.5),py=h*(y/700-1);
      ctx.save();ctx.translate(px,py);ctx.rotate(angle);
      ctx.drawImage(layer,-w/2-px,-h-py,w,h);ctx.restore();
    }
    wing(p.far,112,107,pose.kick*.28);
    wing(p.near,249,157,-pose.kick*.38);
    ctx.drawImage(p.body,-w/2,-h,w,h);
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha*=pose.flash;
    var x=-w*.214,y=-h*.744,r=w*.14,light=ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,'#ffdb79');light.addColorStop(1,'rgba(255,137,32,0)');
    ctx.fillStyle=light;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
  }

  function paintWhirlyjack(ctx,img,w,h,pose){
    var p=machineWorkParts(img,'rotor');
    ctx.save();ctx.translate(-w/2,-h);ctx.scale(w/588,h/700);
    var brass=ctx.createLinearGradient(50,50,467,320);
    brass.addColorStop(0,'#ffe3a3');brass.addColorStop(.34,'#aa5a14');
    brass.addColorStop(.7,'#edb045');brass.addColorStop(1,'#774319');
    ctx.beginPath();ctx.ellipse(261,184,206,128,0,0,6.283);
    ctx.lineWidth=21;ctx.strokeStyle='#4b270d';ctx.stroke();
    ctx.lineWidth=14;ctx.strokeStyle=brass;ctx.stroke();
    ctx.beginPath();ctx.ellipse(261,181,206,128,0,0,6.283);
    ctx.lineWidth=3;ctx.strokeStyle='rgba(255,244,201,.73)';ctx.stroke();
    ctx.fillStyle='#573211';ctx.fillRect(233,168,62,64);
    ctx.drawImage(p.body,0,0,588,700);
    ctx.save();ctx.translate(262,160);ctx.scale(1,.58);ctx.rotate(pose.turn);
    ctx.scale(1,1/.58);ctx.translate(-262,-160);
    ctx.drawImage(p.blades,0,0,588,700);
    ctx.restore();
    ctx.drawImage(p.hub,0,0,588,700);ctx.restore();
  }

  function paintMimic(ctx,img,w,h,pose){
    var p=machineWorkParts(img,'mimic');
    ctx.drawImage(p.body,-w/2,-h,w,h);
    var a=pose.bite*.95,drop=Math.sin(a),swing=1-Math.cos(a);
    ctx.save();ctx.translate(-w*.055*drop,-h*.63+h*.32*drop);
    ctx.rotate(-.09*drop);ctx.scale(1,1-.22*swing);
    ctx.drawImage(p.lid,-w/2,-h*.37,w,h);ctx.restore();
    ctx.drawImage(p.rim,-w/2,-h,w,h);
  }

  var PRESS_WORK_CACHE = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function machinePressParts(img) {
    var found=PRESS_WORK_CACHE&&PRESS_WORK_CACHE.get(img);if(found)return found;
    var h=Math.min(384,img.height),w=Math.max(1,Math.round(h*img.width/img.height));
    function layer(){var c=document.createElement('canvas');c.width=w;c.height=h;return c;}
    var body=layer(),wheel=layer(),ram=layer(),b=body.getContext('2d');b.drawImage(img,0,0,w,h);
    var wheelPath=[[.28,0],[.81,0],[.81,.18],[.74,.225],[.64,.225],[.60,.21],[.59,.19],[.505,.19],[.49,.21],[.43,.225],[.32,.225],[.28,.17]];
    function cut(dst,points){
      var x=dst.getContext('2d');x.save();x.beginPath();for(var i=0;i<points.length;i++){var p=points[i];if(i)x.lineTo(p[0]*w,p[1]*h);else x.moveTo(p[0]*w,p[1]*h);}x.closePath();x.clip();x.drawImage(img,0,0,w,h);x.restore();
      b.save();b.beginPath();for(var j=0;j<points.length;j++){var q=points[j];if(j)b.lineTo(q[0]*w,q[1]*h);else b.moveTo(q[0]*w,q[1]*h);}b.closePath();b.clip();b.clearRect(0,0,w,h);b.restore();
    }
    cut(wheel,wheelPath);cut(ram,[[.442,.423],[.66,.411],[.669,.46],[.64,.491],[.57,.508],[.49,.502],[.443,.480]]);
    found={body:body,wheel:wheel,ram:ram};if(PRESS_WORK_CACHE)PRESS_WORK_CACHE.set(img,found);return found;
  }
  function paintPressWork(ctx,img,w,h,pose) {
    var parts=machinePressParts(img),stroke=pose.press;
    ctx.fillStyle='#382a20';ctx.beginPath();ctx.ellipse(w*.025,-h*.535,w*.095,h*.048,0,0,6.283);ctx.fill();
    ctx.drawImage(img,img.width*.50,img.height*.20,img.width*.11,img.height*.075,
      0,-h*.605,w*.11,h*.075+stroke*3.2);
    ctx.drawImage(parts.body,-w/2,-h,w,h);
    ctx.drawImage(parts.ram,-w/2,-h+stroke*3.2,w,h);
    if(stroke>.83){
      ctx.save();ctx.globalAlpha*=(stroke-.83)*4;ctx.strokeStyle='#ffe994';ctx.lineWidth=1.2;
      ctx.beginPath();ctx.ellipse(w*.04,-h*.445,w*.088,h*.027,0,.3,2.7);ctx.stroke();ctx.restore();
    }
    var px=w*.043,py=-h*.914;
    ctx.save();ctx.translate(px,py);ctx.scale(1,.50);ctx.rotate(stroke*.68);ctx.scale(1,2);
    ctx.drawImage(parts.wheel,-w/2-px,-h-py,w,h);ctx.restore();
  }
  function paintMachineWork(ctx,img,w,h,type,pose,crewed) {
    if(type==='press'){paintPressWork(ctx,img,w,h,pose);return;}
    if(type==='brazier'){
      if(!drawPaintedFire(ctx,img,'brazier',-w/2,-h,w,h,pose.fireTime,pose.firePhase,pose.jam?0:pose.kick,false,crewed))ctx.drawImage(img,-w/2,-h,w,h);
      if(pose.flash>0){
        ctx.save();ctx.globalAlpha*=pose.flash;ctx.globalCompositeOperation='lighter';
        var rise=1-Math.sqrt(pose.flash);
        for(var i=-2;i<=2;i++){
          var x=w*(.03+i*(.065+rise*.12)),y=h*(-.70-rise*(.55+.08*Math.cos(i*2)));
          ctx.fillStyle=i%2?'#ff8934':'#ffce69';ctx.beginPath();
          ctx.ellipse(x,y,.95,1.85,i*.22,0,6.283);ctx.fill();
        }
        ctx.restore();
      }
      return;
    }
    if(type==='rotor'){paintWhirlyjack(ctx,img,w,h,pose);return;}
    if(type==='mimic'){paintMimic(ctx,img,w,h,pose);return;}
    ctx.drawImage(img,-w/2,-h,w,h);
    if(type==='crystal'&&pose.flash>0){
      ctx.save();ctx.translate(0,-h*.827);ctx.globalCompositeOperation='lighter';
      var t=1-Math.sqrt(pose.flash),r=w*(.12+.24*t);
      var glow=ctx.createRadialGradient(0,0,0,0,0,r);
      glow.addColorStop(0,'#9afaff');glow.addColorStop(1,'rgba(43,221,251,0)');
      ctx.globalAlpha*=pose.flash;ctx.fillStyle=glow;ctx.fillRect(-r,-r,r*2,r*2);
      ctx.strokeStyle='#8af9ff';ctx.lineWidth=1.4;
      for(var j=0;j<3;j++){
        var angle=t*4+j*2.094;
        ctx.beginPath();ctx.ellipse(0,0,w*.26,h*.116,0,angle,angle+1.32);ctx.stroke();
      }
      ctx.restore();
    }
  }

  var FORK_FITTINGS = {
    mimic: [-23,-22,
      ['M-2-11H2L3-8L6-7L9-8L11-4L8-2V2L11 4L9 8L6 7L3 8L2 11H-2L-3 8L-6 7L-9 8L-11 4L-8 2V-2L-11-4L-9-8L-6-7L-3-8Z',
       'M-5 0A5 5 0 1 0 5 0A5 5 0 1 0-5 0', 'M-2-1L0-3L2-1V1L0 3L-2 1Z'],
      ['M-10-10H-4V0A4 4 0 0 0 4 0V-10H10V0A10 10 0 0 1-10 0Z',
       'M-10-6H-4V-4H-10ZM4-6H10V-4H4Z','M-10-10H-4V-7H-10ZM4-10H10V-7H4Z']],
    ballista: [-22,-15,
      ['M-3 9V1C-15 1-12-14-3-10L0-7L3-10C12-14 15 1 3 1V9Z',
       'M-3-4A2.5 2.5 0 1 0-8-4A2.5 2.5 0 1 0-3-4M8-4A2.5 2.5 0 1 0 3-4A2.5 2.5 0 1 0 8-4',
       'M-4 4H4V6H-4Z'],
      ['M-10-7Q0-12 10-7V-4L7-3V4L10 5V8Q0 12-10 8V5L-7 4V-3L-10-4Z',
       'M-7-4Q0-1 7-4V4Q0 7-7 4Z','M-7-7Q0-10 7-7Q0-5-7-7M-6-2Q0 0 6-2V0Q0 2-6 0ZM-6 1Q0 3 6 1V3Q0 5-6 3Z']],
    brazier: [24,-31,
      ['M-9 9V4H-5V-10L-7-12H7L5-10V-6H9V-2H5V4H8V9Z',
       'M-5-9H5V-7H-5ZM-1-5H5V-2H-1ZM-5 1H5V3H-5Z','M-5-12H6V-10H-5ZM-6 5H6V6H-6Z'],
      ['M-10-6L-4-7V-11H4V-7L10-6V-3H8L10 5L6 10H-6L-10 5L-8-3H-10Z',
       'M0-5Q-9 7 0 7Q9 7 0-5','M-8-6H8V-4H-8ZM-3 3L0 0L-1 4Z']],
    crystal: [22,-31,
      ['M0-13L8-5L6 8L0 12L-6 8L-8-5Z',
       'M0-9L5-4L3 7L0 9L-3 7L-5-4Z','M-9 3L9-3V0L-9 6ZM-8-3L8-8V-5L-8 0Z'],
      ['M-10-13H-5V0A5 5 0 0 0 5 0V-13H10V0Q10 7 3 8V12H-3V8Q-10 7-10 0Z',
       'M-3 8H3V10H-3Z','M-9-12H-6V-2H-9ZM6-12H9V-2H6Z']],
    perch: [15,-29,
      ['M-9-8H9V-4L6-3L4 6L0 13L-4 6L-6-3L-9-4Z',
       'M-6-3L6-6V-3L-5 0ZM-4 3L5 0V3L-3 6Z','M-9-9H9V-7H-9Z'],
      ['M-4-11H4V-8Q16-3 6 8L0 12L-6 8Q-16-3-4-8Z',
       'M0-7Q13-2 0 9Q-13-2 0-7','M-7-2L2 6L4 5L-5-4ZM7-2L-2 6L-4 5L5-4Z']],
    bellows: [-19,-16,
      ['M-10 0A10 10 0 1 0 10 0A10 10 0 1 0-10 0',
       'M0-8Q7-8 5-3L0 0ZM8 1Q8 7 3 6L0 0ZM0 8Q-7 8-5 3L0 0ZM-8-1Q-8-7-3-6L0 0Z',
       'M-2 0A2 2 0 1 0 2 0A2 2 0 1 0-2 0'],
      ['M-11-7H10V-2L5 0L3 5L8 7V9H-7V7L-3 5L-5 0Q-10-2-11-7Z',
       'M-7-3H8L4 0H-3Z','M-10-7H10V-5H-10Z']],
    rotor: [17,-14,
      ['M-8 9L-9-4L11-11L7-3L3-2L5 0L1 5Z',
       'M-7 1L6-5L4-2L-7 4Z','M-8-4L10-11L6-7L-7-2Z'],
      ['M-10-8L-5-5L0-11L4-6L10-8L9 3L5 1L3 10H-3L-5 1L-9 3Z',
       'M-3 0L0-5L3 0L0 6Z','M-9-7L-6-3L-8-1ZM9-7L6-3L8-1Z']],
    press: [-20,-22,
      ['M-11-9L-5-4L0-12L5-4L11-9L8 7H-8Z',
       'M-8 2H8V4H-8ZM-2-2L0-5L2-2L0 1Z','M-8 5H8V7H-8Z'],
      ['M-5-10H5L3-5Q16 8 4 10H-4Q-16 8-3-5Z',
       'M-5-6H5V-3H-5ZM-4 3A4 4 0 1 0 4 3A4 4 0 1 0-4 3','M-1 0H1V6H-1Z']]
  };
  function drawFinalFitting(ctx,tw){
    var part=FORK_FITTINGS[tw.type],cool=tw.fork===1,design=part[cool?3:2];
    if(!design.plate){
      var c=document.createElement('canvas');c.width=90;c.height=102;
      var k=c.getContext('2d'),side=part[0]>0?1:-1;
      k.translate(45,48);k.scale(2.6,2.6);k.transform(.93,-side*.19,0,.96,0,0);
      var shell=new Path2D(design[0]),metal=k.createLinearGradient(-7,-7,6,8);
      metal.addColorStop(0,cool?'#6ca5bd':'#b2762d');metal.addColorStop(.28,cool?'#bbecf2':'#ffdc81');
      metal.addColorStop(.55,cool?'#4884a5':'#bd7127');metal.addColorStop(.82,cool?'#234563':'#783715');
      metal.addColorStop(1,cool?'#6597aa':'#eaa73f');
      k.lineJoin='round';
      k.save();k.translate(-side*2.6,2.5);k.lineWidth=2.8;k.strokeStyle='#160f0c';k.stroke(shell);
      k.fillStyle=cool?'#1c3243':'#4c2a19';k.fill(shell);
      k.translate(side*1.4,-1);k.lineWidth=1;k.strokeStyle=cool?'#446984':'#956331';k.stroke(shell);k.restore();
      k.lineWidth=2;k.strokeStyle='#191211';k.stroke(shell);k.fillStyle=metal;k.fill(shell);
      k.lineWidth=.85;k.strokeStyle=cool?'#87bdcf':'#e6ad57';k.stroke(shell);
      var inset=new Path2D(design[1]);k.save();k.translate(0,.85);
      k.fillStyle=cool?'#9edadf':'#ffe198';k.fill(inset);k.restore();
      k.fillStyle=cool?'#112133':'#34190c';k.fill(inset);
      k.fillStyle=cool?'#d0eff3':'#ffdf80';k.fill(new Path2D(design[2]));
      design.plate=c;
    }
    ctx.drawImage(design.plate,tw.x+part[0]-15,tw.y+part[1]-16,30,34);
  }

  Game.prototype._drawTower = function (ctx, tw) {
    var p = tw;
    var lvl = tw.level;
    var work = this._machineOperatingPose(tw);
    var spriteId = 't_' + tw.type;
    if (tw.type === 'bellows' && !(tw.jamT > 0) && !this._previewMachine) {
      var bR = lvlRow(tw).range;
      var bg = ctx.createRadialGradient(p.x, p.y + 4, bR * 0.25, p.x, p.y + 4, bR);
      bg.addColorStop(0, 'rgba(255,190,120,0.085)');
      bg.addColorStop(0.72, 'rgba(255,178,100,0.045)');
      bg.addColorStop(1, 'rgba(255,170,90,0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, bR, bR * 0.62, 0, 0, 6.283); ctx.fill();
    }
    if (this.menu && this._machineMenuTower() === tw) {
      ctx.save();
      ctx.beginPath();ctx.ellipse(p.x,p.y+3,32+lvl*2,15+lvl,0,0,6.283);
      ctx.strokeStyle='#281508';ctx.lineWidth=5;ctx.stroke();
      ctx.strokeStyle='#ffe084';ctx.lineWidth=2.5;ctx.stroke();
      ctx.restore();
      var rr3 = machineReach(TOWER_TYPES[tw.type],lvlRow(tw),this.mods);
      if (rr3 > 0) {
        ctx.fillStyle = 'rgba(255,215,94,0.10)';
        ctx.beginPath(); ctx.arc(p.x, p.y, rr3, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(255,215,94,0.45)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, rr3, 0, 6.283); ctx.stroke();
      }
    }
    if (tw.jamT > 0) {
      var jf = Math.max(0, Math.min(1, tw.jamT / (ENEMY_TYPES.sapper.sapStun || 2.6)));
      ctx.strokeStyle = 'rgba(255,120,110,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y + 4, 22, -1.5708, -1.5708 + 6.283 * jf); ctx.stroke();
    }
    if (tw._oc && !tw._manned && !(tw.jamT > 0)) {
      var ocp2 = RM ? .6 : 0.6 + 0.4 * Math.sin(this.worldT * 8);
      ctx.strokeStyle = 'rgba(212,168,64,' + (ocp2 * 0.55) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 26 + ocp2 * 3, 12 + ocp2 * 2, 0, 0, 6.283); ctx.stroke();
    }
    var mound=moundOf(tw.own);
    if(!this._previewMachine && mound && Math.abs(tw.x-mound.x)<mound.rx+20 &&
       p.y>mound.y && p.y<mound.y+mound.ry+70) {
      var sy=p.y-32*(1+lvl*.12);
      var shade=ctx.createRadialGradient(p.x,sy,10,p.x,sy,46);
      shade.addColorStop(0,'rgba(20,10,16,.77)');shade.addColorStop(.66,'rgba(20,10,16,.47)');
      shade.addColorStop(1,'rgba(20,10,16,0)');
      ctx.fillStyle=shade;ctx.fillRect(p.x-46,sy-46,92,92);
    }
    this._drawCrewMount(ctx, tw);
    var timg = this._finishPlate(ART.images[spriteId], tw.own);
    var tt2 = TOWER_TYPES[tw.type];
    if (timg) {
      var tlv = lvlRow(tw);
      var tw0 = 54 * (1 + lvl * 0.12);
      var th0 = tw0 * (timg.height / timg.width);
      var paintedCrossbow = tw.type === 'ballista' && ART.images.t_ballista_turntable_v2;
      var paintedBellows = tw.type === 'bellows' && ART.images.t_bellows_base_v2 && ART.images.t_bellows_fan_v2;
      var fSign=1,fRot=0;
      if(tw.type==='perch') {var roost=this._roostPose(tw);fSign=roost.sign;fRot=roost.rotation;}
      var split = paintedCrossbow ? null : this._turretFor(spriteId, tt2, tw.own);
      ctx.save();
      ctx.translate(p.x, p.y + 8);
      if (paintedCrossbow) {
        ctx.restore();ctx.save();this._drawCrossbow(ctx,tw);
      } else if (paintedBellows) {
        ctx.restore();ctx.save();this._drawBellows(ctx,tw,work);
      } else if (split) {
        ctx.drawImage(split.base, -tw0 / 2, -th0, tw0, th0);
        ctx.scale(fSign, 1);
        var pvX = -tw0 / 2 + tw0 * split.pvx, pvY = -th0 + th0 * split.pvy;
        ctx.translate(pvX, pvY);
        ctx.rotate(fRot * fSign);
        ctx.translate(-pvX, -pvY);
        if(tw.type==='perch')paintGargoyle(ctx,split.top,tw0,th0,work);
        else ctx.drawImage(split.top,-tw0/2,-th0,tw0,th0);
      } else {
        paintMachineWork(ctx,timg,tw0,th0,tw.type,work,tw.type==='brazier'&&this._crewStationFade(tw));
      }
      ctx.restore();
      if(work.jam){
        ctx.save();
        var ju=Math.max(1,1/this.view.scale),jy=Math.min(p.y+8,FLOOR.edge-14*ju),jx=p.x;
        if(jy<p.y+5)jx+=(p.x<WORLD_W/2?1:-1)*(15+14*ju);
        ctx.translate(jx,jy);ctx.scale(ju,ju);
        ctx.fillStyle='#38201e';ctx.strokeStyle='#ef8c75';ctx.lineWidth=1;
        rr(ctx,-14,0,28,13,3);ctx.fill();ctx.stroke();
        ctx.fillStyle='#ffe1bc';ctx.font='bold 9px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('JAM',0,6.5);ctx.restore();
      }
      if (lvl === 2) drawFinalFitting(ctx,tw);
      this._drawForkBadge(ctx, tw, p, p.y - th0 * 0.72);
    }
    else {
      var h = 30 + lvl * 8;
      if (tw.type === 'mimic') {
        ctx.fillStyle = '#7a4d26'; rr(ctx, p.x - 16, p.y - h * 0.6, 32, h * 0.6, 5); ctx.fill();
        ctx.fillStyle = '#5c3a1c'; rr(ctx, p.x - 16, p.y - h * 0.62, 32, 8, 4); ctx.fill();
        ctx.fillStyle = '#ffd75e';
        ctx.fillRect(p.x - 10, p.y - h * 0.35, 20, 3);
        ctx.fillStyle = '#fff';
        for (var th = 0; th < 4; th++) { ctx.beginPath(); ctx.moveTo(p.x - 9 + th * 6, p.y - h * 0.55); ctx.lineTo(p.x - 6 + th * 6, p.y - h * 0.42); ctx.lineTo(p.x - 3 + th * 6, p.y - h * 0.55); ctx.fill(); }
      } else if (tw.type === 'ballista') {
        drawTurret(ctx, p.x, p.y - 6, 15, h * 0.7, '#8d8577', '#655e52', null);
        ctx.strokeStyle = '#4a3423'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(p.x - 15, p.y - h - 2); ctx.quadraticCurveTo(p.x, p.y - h - 15, p.x + 15, p.y - h - 2); ctx.stroke();
        ctx.strokeStyle = '#e8d9b8'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(p.x - 14, p.y - h - 3); ctx.lineTo(p.x + 14, p.y - h - 3); ctx.stroke();
      } else if (tw.type === 'brazier') {
        drawTurret(ctx, p.x, p.y - 4, 13, h * 0.55, '#6d6557', '#4c463c', null);
        ctx.fillStyle = '#2e2620'; ctx.beginPath(); ctx.ellipse(p.x, p.y - h * 0.62, 16, 6, 0, 0, 6.283); ctx.fill();
        var fl = RM ? .7 : 0.7 + 0.3 * Math.sin(this.worldT * 6 + p.x);
        ctx.fillStyle = '#ff8a3c'; ctx.beginPath(); ctx.ellipse(p.x, p.y - h * 0.72, 9, 12 * fl, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#ffcf6a'; ctx.beginPath(); ctx.ellipse(p.x, p.y - h * 0.70, 5, 7 * fl, 0, 0, 6.283); ctx.fill();
      } else if (tw.type === 'crystal') {
        ctx.fillStyle = '#5c5470'; rr(ctx, p.x - 10, p.y - 14, 20, 14, 4); ctx.fill();
        var glow = RM ? .6 : 0.6 + 0.4 * Math.sin(this.worldT * 2.5 + p.y);
        ctx.fillStyle = 'rgba(140,200,255,' + (0.35 + glow * 0.3) + ')';
        ctx.beginPath(); ctx.moveTo(p.x, p.y - h - 10); ctx.lineTo(p.x + 9, p.y - h * 0.55); ctx.lineTo(p.x, p.y - 10); ctx.lineTo(p.x - 9, p.y - h * 0.55); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#a8e6ff'; ctx.lineWidth = 1.5; ctx.stroke();
      } else if (tw.type === 'perch') {
        drawTurret(ctx, p.x, p.y - 4, 12, h * 0.8, '#7a6a55', '#584c3d', null);
        ctx.fillStyle = '#c94f7c';
        ctx.beginPath(); ctx.ellipse(p.x, p.y - h - 8, 10, 7, 0, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.ellipse(p.x + 8, p.y - h - 13, 5, 4, 0.3, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.moveTo(p.x - 4, p.y - h - 12); ctx.lineTo(p.x - 12, p.y - h - 20); ctx.lineTo(p.x - 2, p.y - h - 16); ctx.closePath(); ctx.fill();
      }
      this._drawForkBadge(ctx, tw, p, p.y - h - 14);
    }
  };
  Game.prototype._drawForkBadge = function (ctx, tw, p, topY) {
    var rank = (tw.level | 0) + 1, x = p.x - (tw.level === 2 ? 12 : rank * 2), y = p.y - 3;
    ctx.save();ctx.lineWidth = 1.5;ctx.strokeStyle = '#251b13';
    for (var rb = 0; rb < rank; rb++) {
      ctx.fillStyle = '#e5ba63';
      ctx.beginPath();ctx.rect(x + rb * 4, y, 2.5, 5);ctx.stroke();ctx.fill();
    }
    if (tw.level === 2) {
      var fx = x + 17, fy = y + 2.5, bc = tw.fork ? '#a8e6ff' : '#ffd75e';
      ctx.fillStyle = '#382b20';ctx.strokeStyle = bc;ctx.lineWidth = 1;
      ctx.beginPath();ctx.arc(fx,fy,4,0,6.283);ctx.fill();ctx.stroke();
      ctx.fillStyle = bc;
      if (tw.fork) ctx.fillRect(fx-2.4,fy-.85,4.8,1.7);
      else { ctx.beginPath();ctx.arc(fx,fy,1.8,0,6.283);ctx.fill(); }
    }
    ctx.restore();
  };

  Game.prototype._bakeLedger = function () {
    var w=27,h=15,scale=3,max=CFG.startHoard,c=document.createElement('canvas');
    c.width=w*scale;c.height=h*scale*max;
    var x=c.getContext('2d');x.scale(scale,scale);
    for(var i=1;i<=max;i++){
      x.save();x.translate(0,(i-1)*h);
      x.fillStyle='rgba(29,23,17,.92)';x.strokeStyle='#a17b40';x.lineWidth=.65;
      rr(x,1,1,w-2,h-2,5);x.fill();x.stroke();
      x.fillStyle='#b67a26';x.beginPath();x.ellipse(7.5,7.8,3.1,3.5,0,0,Math.PI*2);x.fill();
      x.fillStyle='#edc365';x.beginPath();x.ellipse(7.2,7,2.8,3.1,0,0,Math.PI*2);x.fill();
      x.strokeStyle='#8d591e';x.lineWidth=.75;x.beginPath();x.moveTo(7.2,5.5);x.lineTo(7.2,8.5);x.stroke();
      x.fillStyle='#ffe2a1';x.font='bold 10px sans-serif';x.textAlign='center';x.textBaseline='middle';
      x.fillText(String(i),18,7.8);x.restore();
    }
    return{c:c,w:w,h:h,scale:scale,max:max};
  };

  Game.prototype._drawEnemyShadow = function(ctx,x,y,w,airborne){
    var plate=this._enemyShadow;
    if(!plate){
      plate=document.createElement('canvas');plate.width=96;plate.height=40;
      var c=plate.getContext('2d');c.scale(1,.4);
      var shade=c.createRadialGradient(48,50,2,48,50,46);
      shade.addColorStop(0,'rgba(10,7,5,.30)');shade.addColorStop(.35,'rgba(10,7,5,.19)');
      shade.addColorStop(.72,'rgba(10,7,5,.07)');shade.addColorStop(1,'rgba(10,7,5,0)');
      c.fillStyle=shade;c.fillRect(0,0,96,100);this._enemyShadow=plate;
    }
    ctx.save();ctx.globalAlpha*=airborne?.55:1;
    var sw=w*(airborne?.83:.67),sh=w*(airborne?.30:.23);
    ctx.drawImage(plate,x-sw*.44,y+5-sh*.5,sw,sh);ctx.restore();
  };

  Game.prototype._layoutCarrierTags = function (draws) {
    var tags = this._carrierTags || (this._carrierTags = []);
    var rows = this._indicatorRows || (this._indicatorRows = []);
    var offsets = this._indicatorOffsets || (this._indicatorOffsets = new WeakMap());
    var elapsed = this.worldT - this._indicatorTime, i, j;
    var retain = elapsed >= 0 && elapsed < .2 ? Math.exp(-30 * elapsed) : 0;
    tags.length = rows.length = 0;
    var flight=this._crewFlights&&this._crewFlights[0];
    var wick=flight&&flight.owner===this.hero&&flight.active||this._heroAnchor();
    var height=HERO_H*wick.s, feet=wick.y+5-wick.lift, headX=wick.x;
    var guard=this.hero.downT<=0, ownBar=this.hero.hp<this.hero.maxHp&&!wickHit(this);
    var headTop=feet-height-(ownBar?11:2), chin=feet-height*.50, radius=height*.34;
    for (i = 0; i < draws.length; i++) {
      var d = draws[i], e = d.ref;
      if (d.kind !== 'enemy' || e.hp <= 0) continue;
      var loaded = e.stolen > 0, hurt = e.hp < e.maxHp;
      if (!loaded && !hurt) continue;
      var king = hurt && e.type === 'boss';
      if (loaded) {
        if (!this._ledger) this._ledger = this._bakeLedger();
        tags.push(d);
      }
      d.tagHalf = king ? 20 : loaded ? this._ledger.w / 2 : 11;
      d.tagTop = loaded ? -this._ledger.h : king ? 0 : 1;
      d.tagBottom = hurt ? (king ? 7 : 6) : 0;
      d.tagMid = (d.tagTop + d.tagBottom) * .5;
      d.tagX = d.px;
      var top = d.py + d.fy - d.spriteH - 7;
      d.tagY = d.tagBase = top;
      rows.push(d);
    }
    var frozen = elapsed === 0 && rows.length === this._indicatorCount;
    for (i = 0; i < rows.length; i++) {
      d = rows[i];
      var prior = offsets.get(d.ref);
      if (!prior || prior.time !== this._indicatorTime) { frozen = false; continue; }
      if (frozen && (prior.px !== d.px || prior.base !== d.tagBase ||
                     prior.top !== d.tagTop || prior.bottom !== d.tagBottom)) frozen = false;
      if (rows.length > 1 || frozen) {
        d.tagX += (prior.x - prior.px) * retain;
        d.tagY += (prior.y - prior.base) * retain;
      }
    }
    if (frozen) return;
    if (guard) for (i=0; i<rows.length; i++) {
      d=rows[i];
      var offset=d.px-headX, limit=radius+d.tagHalf;
      if (Math.abs(offset)>=limit) continue;
      var press=chin-d.tagBase-d.tagTop, spare=13-d.tagBottom;
      if (press>0 && press<=spare+6) {
        prior=offsets.get(d.ref);
        var drift=prior && prior.time===this._indicatorTime && elapsed>0 && elapsed<.2 ? clamp((d.px-prior.px)*.23/elapsed,-15,15) : 0;
        var side=clamp(headX+clamp((offset+drift)/13,-1,1)*limit,d.tagHalf+1,WORLD_W-d.tagHalf-1);
        d.tagX+=(side-d.tagX)*enemySmooth(-2,spare,press);
        d.tagY=Math.max(d.tagY,d.tagBase+Math.min(press,spare)*(1-enemySmooth(spare,spare+6,press)));
      }
    }
    for (var pass = 0; pass < 6; pass++) {
      var moved = false;
      for (i = 0; i < rows.length; i++) for (j = i + 1; j < rows.length; j++) {
        var a = rows[i], b = rows[j], dx = b.tagX - a.tagX;
        var across = a.tagHalf + b.tagHalf + 1 - Math.abs(dx);
        if (across <= .01) continue;
        var upper = a.tagY + a.tagMid <= b.tagY + b.tagMid ? a : b;
        var lower = upper === a ? b : a;
        var rise = upper.tagY + upper.tagBottom + 1 - lower.tagY - lower.tagTop;
        if (rise <= .01) continue;
        var push = across * (dx > 0 ? .5 : -.5);
        var sideCost = across * .5 + Math.max(Math.abs(a.tagX - push - a.px), Math.abs(b.tagX + push - b.px));
        var liftCost = rise + (upper.tagBase - upper.tagY) * .75;
        var bias = clamp((liftCost - sideCost) / 2, -1, 1);
        push *= 1 + Math.min(0, bias);
        rise *= 1 - Math.max(0, bias);
        a.tagX = clamp(a.tagX - push, a.tagHalf + 1, WORLD_W - a.tagHalf - 1);
        b.tagX = clamp(b.tagX + push, b.tagHalf + 1, WORLD_W - b.tagHalf - 1);
        var drop = clamp(lower.tagBase + 3 - lower.tagY, 0, rise * .5);
        upper.tagY -= rise - drop;
        lower.tagY += drop;
        moved = true;
      }
      if (guard) for (i=0; i<rows.length; i++) {
        d=rows[i];
        var down=chin-d.tagY-d.tagTop;
        if (down<=.01) continue;
        var up=d.tagY+d.tagBottom-headTop;
        if (up<=.01) continue;
        var delta=d.tagX-headX,away=radius+d.tagHalf-Math.abs(delta);
        if (away<=.01) continue;
        var target=headX+(delta<0?-1:1)*(radius+d.tagHalf);
        if (down<away && d.tagY+down+d.tagBottom<=d.tagBase+13) d.tagY+=down;
        else if (away<up && target>=d.tagHalf+1 && target<=WORLD_W-d.tagHalf-1) d.tagX=target;
        else d.tagY-=up;
        moved=true;
      }
      if (!moved) break;
    }
    this._indicatorTime = this.worldT;
    this._indicatorCount = rows.length;
    for (i = 0; i < rows.length; i++) {
      d = rows[i];
      var slot = offsets.get(d.ref);
      if (!slot) { slot = {}; offsets.set(d.ref, slot); }
      slot.time = this.worldT;
      slot.x = d.tagX; slot.y = d.tagY;
      slot.px = d.px; slot.base = d.tagBase;
      slot.top = d.tagTop; slot.bottom = d.tagBottom;
    }
  };

  Game.prototype._drawEnemyIndicators = function (ctx, e, rec) {
    if (e.hp >= e.maxHp) return;
    var x = rec.px, y = rec.py + rec.fy - rec.spriteH - 5;
    if (rec.tagX !== undefined) { x = rec.tagX; y = rec.tagY + 2; }
    ctx.save();
    var king = e.type === 'boss', bw = king ? 36 : 20, left = x - bw / 2;
    if (king) {
      ctx.fillStyle = '#c99b4f'; rr(ctx,left-2,y-2,bw+4,7,2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(13,10,11,.92)'; rr(ctx,left-1,y-1,bw+2,5,1); ctx.fill();
    ctx.fillStyle = e.fleeing ? '#ff7b7b' : '#9ef58f';
    ctx.fillRect(left,y,bw * Math.max(0,e.hp / e.maxHp),3);
    ctx.fillStyle='rgba(13,10,11,.28)';ctx.fillRect(left,y+2,bw,1);
    if (king) { ctx.fillStyle='#543519';ctx.fillRect(x-.6,y-1,1.2,5); }
    ctx.restore();
  };

  var ENEMY_GAITS = {
    looter:{stride:23}, scout:{stride:27}, brute:{stride:18}, shield:{stride:14},
    bat:{stride:34}, warlock:{stride:31}, blinker:{stride:34}, boss:{stride:17},
    sapper:{stride:18}, splitter:{stride:18}
  };
  Game.prototype._enemyPose = function (e, time) {
    var profile=ENEMY_GAITS[e.type] || ENEMY_GAITS.looter;
    var active=!RM && e.hp>0;
    var travel=e.fleeing ? 2*(laneLen(e.ln)-1)-e.d : e.d;
    var cycle=active ? travel/profile.stride*6.2831853+e.id*2.399963 : 0;
    var step=Math.sin(cycle), walking=active && e.spd!==0;
    var scoop=active&&e.fleeing&&e.grabT>0?1-clamp(e.grabT/CFG.grabTime,0,1):0;
    var gather=enemySmooth(0,.34,scoop)*(1-enemySmooth(.47,.78,scoop));
    var plant=enemySmooth(0,.21,scoop)*(1-enemySmooth(.82,1,scoop));
    return {gather:gather,plant:plant,pivot:enemySmooth(.45,.68,scoop)*(1-enemySmooth(.68,.95,scoop)),
      cycle:cycle,travel:travel,stride:profile.stride,active:active,moving:walking && e.grabT<=0,
      articulated:walking,foot:walking?Math.cos(cycle):0,
      leftLift:walking?Math.max(0,step):0,rightLift:walking?Math.max(0,-step):0,
      roll:0,hop:0,lean:0,squash:1,
      wing:active && eFly(e)?Math.sin(gloomwingBeat(e,time)):0,
      flight:e.type==='bat'?gloomwingPose(e,time,active):null,
      staff:walking?Math.sin(cycle)*.022:0,hem:walking?Math.sin(cycle-.8):0,
      type:e.type,d:e.d,ln:e.ln,fleeing:enemyReturning(e),shieldBroken:e.shieldBroken,
      facing:this._enemyFacing(e)};
  };

  function enemyReturning(e){
    return !!e.fleeing && (RM || !(e.grabT>CFG.grabTime*.32));
  }
  Game.prototype._enemyFacing = function(e) {
    var lane=laneOf(e.ln), pts=lane.pts, cum=lane.cum, n=pts.length-1;
    var lo=0,hi=n;while(lo+1<hi){var mid=(lo+hi)>>1;if(cum[mid]<=e.d)lo=mid;else hi=mid;}
    var index=Math.min(n-1,lo), direction=enemyReturning(e)?-1:1, dx=0;
    for(var j=index;j>=0 && j<n;j-=direction){dx=pts[j+1][0]-pts[j][0];if(Math.abs(dx)>.08)break;}
    if(Math.abs(dx)<=.08){for(var k=index;k>=0 && k<n;k+=direction){dx=pts[k+1][0]-pts[k][0];if(Math.abs(dx)>.08)break;}}
    var heading=Math.abs(dx)>.08?(dx<0?-1:1)*direction:-1;
    return heading*(ENEMY_FACING[e.type] || -1);
  };

  var WALKER_BOOTS={
    brute:{width:545,spread:9.3,fall:-3.7,lift:2.45,boots:[
      {sole:[178,614],mount:[196,476],ankle:[202,560],calf:[186,508,31,54,74],
        cut:[[144,486],[179,503],[217,495],[221,545],[255,576],[262,638],[120,638]],
        top:[[128,518],[215,516],[219,552],[253,581],[253,634],[122,634]]},
      {sole:[362,696],mount:[356,499],ankle:[367,582],calf:[342,551,51,68,82],
        cut:[[308,517],[345,549],[362,549],[390,531],[400,515],[440,514],[440,700],[300,700]],
        top:[[309,542],[352,556],[374,551],[399,532],[440,523],[440,700],[302,700]]}]},
    shield:{width:297,spread:6.25,heel:.755,fall:-.25,lift:1.25,boots:[
      {sole:[51,666],mount:[66,586],ankle:[56,644],calf:[35,637,37,21,70],
        cut:[[0,607],[30,612],[59,631],[97,646],[109,661],[109,700],[0,700]],
        top:[[0,623],[32,619],[50,635],[75,642],[80,647],[73,671],[53,700],[0,700]]},
      {sole:[212,694],mount:[229,603],ankle:[223,669],calf:[232,566,30,68,74],
        cut:[[140,659],[201,655],[216,645],[219,631],[239,636],[253,639],[296,630],[296,700],[139,700]],
        top:[[160,664],[203,658],[218,648],[229,625],[245,618],[254,629],[259,651],[270,700],[160,700]]}]},
    boss:{width:551,spread:14.35,forward:5.55,heel:.67,fall:-2.7,lift:2.25,boots:[
      {sole:[104,646],mount:[116,553],ankle:[121,619],calf:[106,553,20,53,58],
        cut:[[88,580],[107,580],[130,576],[126,603],[145,626],[145,666],[70,666],[70,602],[97,595]],
        top:[[100,590],[123,589],[125,611],[143,627],[143,665],[65,665],[65,618],[98,606]]},
      {sole:[358,695],mount:[337,560],ankle:[355,635],calf:[337,604,40,40,68],
        cut:[[298,588],[334,600],[348,601],[369,586],[388,562],[397,621],[395,700],[299,700]],
        top:[[305,605],[345,611],[371,599],[386,586],[393,618],[390,700],[312,700]]}]},
    sapper:{width:512,spread:9.1,roll:.05,fall:-.9,lift:2.55,boots:[
      {sole:[152,696],mount:[211,491],ankle:[206,586],calf:[182,503,58,83,71],
        cut:[[82,564],[165,529],[202,535],[255,526],[259,700],[63,700],[63,604]],
        top:[[143,560],[184,540],[216,547],[239,545],[253,570],[259,700],[78,700],[78,611]]},
      {sole:[350,669],mount:[332,522],ankle:[374,595],calf:[355,551,41,63,76],
        cut:[[257,565],[302,532],[367,526],[398,529],[447,540],[470,590],[463,699],[263,699]],
        top:[[278,607],[334,567],[359,552],[385,554],[445,549],[469,590],[463,699],[263,699]]}]},
    splitter:{width:439,spread:9.2,fall:-.85,lift:2.05,boots:[
      {sole:[87,688],mount:[135,529],ankle:[99,615],calf:[90,590,48,56,94],
        cut:[[0,541],[56,552],[94,572],[147,582],[198,584],[204,700],[0,700]],
        top:[[0,557],[56,566],[85,576],[116,585],[137,592],[145,605],[160,700],[0,700]]},
      {sole:[351,693],mount:[303,533],ankle:[336,617],calf:[301,590,55,45,95],
        cut:[[217,585],[270,578],[333,564],[370,548],[419,546],[439,700],[217,700]],
        top:[[273,611],[295,586],[321,576],[353,571],[386,575],[432,594],[432,700],[285,700]]}]}
  };
  var HEAVY_GESTURE={
    boss:{joint:[128,267],tip:[53,74],raise:.36,drop:-1.14,
      cut:[[0,0],[118,0],[118,210],[144,223],[151,261],[139,282],[119,302],[98,327],[0,345]]},
    brute:{joint:[459,342],tip:[459,473],raise:-.39,drop:1.04,
      cut:[[418,338],[465,323],[524,300],[545,314],[545,540],[402,540],[395,478],[403,434],[398,390]]}
  };
  function heavyGesture(game,e,pose,time,actor) {
    if(!pose.articulated || e.fleeing || !game.hero)return;
    var h=game.hero,beat=wickHit(game),age=beat&&beat.id===e.id?time-beat.at:2;
    var range=Math.hypot(h.x-e.px,h.y-e.py);
    var near=h.downT>0 || !game._sameSide(e.ln,0) ? 0 : 1-enemySmooth(CFG.heroContact,CFG.heroContact+25,range);
    var down=enemySmooth(0,.13,age)*(1-enemySmooth(.19,.54,age));
    var up=near*(1-enemySmooth(0,.13,age)+enemySmooth(.63,.97,age));
    if(e.type==='boss' && !down && !near){
      var roar=KING_RALLIES.get(actor),t=roar===undefined?e.d/ENEMY_TYPES.boss.spd:time-roar;
      up=enemySmooth(0,.36,t)*(1-enemySmooth(.76,1.35,t));
    }
    if(!up && !down)return;
    var spec=HEAVY_GESTURE[e.type];
    pose.gesture={angle:up*spec.raise+down*spec.drop,up:up,down:down};
  }
  var WALKER_GEAR={
    sapper:{joint:[186,353],tip:[29,585],
      cut:[[0,339],[150,339],[184,349],[217,360],[216,374],[189,425],[209,415],[179,469],[174,508],[141,523],[134,649],[0,649]],
      seam:[[0,353],[150,353],[184,362],[219,374],[194,423],[214,416],[180,469],[174,510],[141,523],[134,649],[0,649]]},
    splitter:{joint:[348,222],
      cut:[[292,33],[439,33],[439,404],[396,404],[383,369],[358,306],[339,238],[321,169],[316,151],[306,128]],
      seam:[[292,33],[439,33],[439,404],[391,404],[385,367],[369,306],[354,238],[334,169],[321,146],[309,125]]},
    brute:{joint:[251,509],
      cut:[[203,504],[296,504],[307,526],[307,559],[296,591],[233,591],[226,562],[211,559]],
      seam:[[208,514],[288,514],[302,537],[307,559],[296,591],[233,591],[226,562],[211,559]]}
  };
  var WALKER_CACHE=new WeakMap();
  function walkerRig(img,type){
    var spec=WALKER_BOOTS[type];if(!spec||!img)return null;
    if(WALKER_CACHE.has(img))return WALKER_CACHE.get(img);
    var k=384/700,W=spec.width,H=700;
    function plate(w,h){
      var canvas=document.createElement('canvas');canvas.width=Math.ceil(w*k);canvas.height=Math.ceil(h*k);
      return canvas.getContext('2d');
    }
    var torso=plate(W,H);torso.scale(torso.canvas.width/W,torso.canvas.height/H);torso.drawImage(img,0,0,W,H);
    function glint(x,y,r){
      torso.beginPath();torso.arc(x,y,r,0,Math.PI*2);torso.fillStyle='#fff3cf';torso.fill();
    }
    torso.globalCompositeOperation='destination-over';
    if(type==='splitter'){glint(87,269,13);glint(222,242,10);}
    if(type==='shield')glint(98,392,13);
    torso.globalCompositeOperation='destination-out';
    function outline(c,poly){
      c.beginPath();poly.forEach(function(p,i){if(i)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);});c.closePath();
    }
    var parts=spec.boots.map(function(boot){
      var poly=boot.top,start=Math.min.apply(null,poly.map(function(p){return p[0];})),
        end=Math.max.apply(null,poly.map(function(p){return p[0];})),
        top=Math.min.apply(null,poly.map(function(p){return p[1];}));
      var patch=plate(end-start,H-top);
      patch.scale(patch.canvas.width/(end-start),patch.canvas.height/(H-top));patch.translate(-start,-top);
      outline(patch,poly);patch.clip();
      var ax=boot.ankle[0],ay=boot.ankle[1],r=boot.calf[4]*.68;
      var lip=top+(ay-top)*.12,side=ay+r*.35;
      patch.beginPath();patch.moveTo(start,H);patch.lineTo(start,side);
      patch.lineTo(ax-r,ay);patch.bezierCurveTo(ax-r,lip,ax+r,lip,ax+r,ay);
      patch.lineTo(end,side);patch.lineTo(end,H);patch.closePath();patch.clip();
      patch.drawImage(img,0,0,W,H);
      outline(torso,boot.cut);torso.fill();
      var box=boot.calf,c=plate(box[4],128),w=c.canvas.width,h=c.canvas.height;
      c.beginPath();c.moveTo(w*.5,0);c.bezierCurveTo(-w*.2,0,0,h*.44,w*.1,h*.67);
      c.bezierCurveTo(w*.17,h*.87,-w*.01,h,w*.5,h);
      c.bezierCurveTo(w*1.04,h,w*.8,h*.87,w*.9,h*.67);
      c.bezierCurveTo(w,h*.44,w*1.2,0,w*.5,0);c.clip();
      c.drawImage(img,box[0]*img.width/W,box[1]*img.height/H,box[2]*img.width/W,box[3]*img.height/H,0,0,w,h);
      var shade=c.createLinearGradient(0,0,w,0);
      shade.addColorStop(0,'rgba(255,194,99,.55)');shade.addColorStop(.11,'rgba(35,19,20,.1)');
      shade.addColorStop(.8,'rgba(7,5,18,.37)');shade.addColorStop(1,'rgba(108,193,220,.4)');
      c.fillStyle=shade;c.fillRect(0,0,w,h);
      return {image:patch.canvas,left:start,top:top,width:end-start,calf:c.canvas};
    });
    if(type==='shield'){
      torso.globalCompositeOperation='destination-over';
      torso.drawImage(parts[0].calf,41,590,58,52);
    }
    var rig={body:torso.canvas,parts:parts},specArm=HEAVY_GESTURE[type],gear=WALKER_GEAR[type];
    if(gear){
      var xs=gear.cut.map(function(p){return p[0];}),ys=gear.cut.map(function(p){return p[1];});
      var x=Math.min.apply(null,xs),y=Math.min.apply(null,ys);
      var w=Math.max.apply(null,xs)-x,h=Math.max.apply(null,ys)-y,layer=plate(w,h);
      layer.scale(layer.canvas.width/w,layer.canvas.height/h);layer.translate(-x,-y);
      outline(layer,gear.cut);layer.clip();layer.drawImage(torso.canvas,0,0,W,H);
      rig.gear={image:layer.canvas,x:x,y:y,w:w,h:h};
      torso.save();torso.globalCompositeOperation='destination-out';
      outline(torso,gear.seam);torso.fill();torso.restore();
    }
    if(specArm){
      var arm=plate(W,H),body=plate(W,H);
      arm.scale(arm.canvas.width/W,arm.canvas.height/H);
      outline(arm,specArm.cut);arm.clip();arm.drawImage(torso.canvas,0,0,W,H);
      body.scale(body.canvas.width/W,body.canvas.height/H);body.drawImage(torso.canvas,0,0,W,H);
      body.globalCompositeOperation='destination-out';outline(body,specArm.cut);body.fill();
      var j=specArm.joint;
      body.globalCompositeOperation='destination-over';body.fillStyle=type==='boss'?'#462417':'#242433';
      body.beginPath();body.ellipse(j[0],j[1],type==='boss'?36:51,45,0,0,Math.PI*2);body.fill();
      if(type==='boss'){body.beginPath();body.ellipse(113,299,23,23,0,0,Math.PI*2);body.fill();}
      rig.arm=arm.canvas;rig.core=body.canvas;
    }
    WALKER_CACHE.set(img,rig);return rig;
  }

  function walkerContact(pose,spec,side,at){
    var ln=pose.ln,d=clamp(at,0,laneLen(ln)),p=pathPointAt(d,ln);
    var a=pathPointAt(d-8,ln),b=pathPointAt(d+8,ln),x=b.x-a.x,y=b.y-a.y;
    var norm=Math.max(.001,Math.hypot(x,y)),slope=y/norm,size=depthScale(p.y);
    var heading=x/norm*(pose.fleeing?-1:1);
    var far=(1+(side?1:-1)*heading)*.5;
    var floor=(spec.boots[0].sole[1]-700)*raiderWidth(pose.type)/spec.width;
    var depth=floor*(spec.heel||.968)*far-.35*(1-far);
    depth+=(spec.fall-depth)*slope*slope;
    return {x:p.x+((side?1:-1)*spec.spread+heading*(spec.forward||0))*size,
      y:p.y+depth*size,size:size};
  }
  function walkerFoot(pose,spec,side){
    var dir=pose.fleeing?-1:1,phase=((pose.cycle/6.2831853+(side?0:.5))%1+1)%1;
    var at=pose.d-dir*(phase-.25)*pose.stride;
    var p=walkerContact(pose,spec,side,at),lift=0,roll=0;
    if(phase>=.5){
      var u=phase*2-1,s=u*u*(3-2*u),q=walkerContact(pose,spec,side,at+dir*pose.stride);
      p.x+=(q.x-p.x)*s;p.y+=(q.y-p.y)*s;p.size+=(q.size-p.size)*s;
      lift=spec.lift*p.size*Math.sin(u*Math.PI);
      roll=(spec.roll||.15)*Math.sin(u*6.2831853);
    }
    var road=pose.road,plant=pose.plant;
    if(plant){
      var rest=depthScale(road.y);
      p.x+=(road.x+(side?1:-1)*spec.spread*rest-p.x)*plant;
      p.y+=(road.y+spec.fall*rest-p.y)*plant;p.size+=(rest-p.size)*plant;
      lift*=1-plant;roll*=1-plant;
    }
    return {x:(p.x-road.x)*pose.facing,y:p.y-road.y-lift,scale:p.size,
      support:phase<.5||plant===1,roll:roll,phase:phase};
  }
  function walkerSteps(pose){
    if(!pose.soles){
      var spec=WALKER_BOOTS[pose.type];
      pose.road=pathPointAt(pose.d,pose.ln);
      pose.soles=[walkerFoot(pose,spec,0),walkerFoot(pose,spec,1)];
    }
    return pose.soles;
  }
  function paintWalker(ctx,img,w,h,pose,rim){
    var rig=walkerRig(img,pose.type),spec=WALKER_BOOTS[pose.type],unit=h/700;
    var feet=walkerSteps(pose),nominal=raiderWidth(pose.type)/spec.width;
    var shield=pose.type==='shield',guard=pose.type==='brute';
    if(shield||guard){
      ctx.save();ctx.beginPath();ctx.rect(-w,-h*(shield?.097:.30),w*2,h);ctx.clip();
    }
    for(var i=0;i<2;i++){
      var foot=feet[pose.facing>0?i:1-i],part=rig.parts[i],boot=spec.boots[i];
      var plate=rim?enemyFrameRim(part.image):part.image;
      var k=foot.scale*nominal,ax=boot.sole[0],ay=boot.sole[1];
      var dx=(boot.ankle[0]-ax)*k,dy=(boot.ankle[1]-ay)*k;
      var co=Math.cos(foot.roll),si=Math.sin(foot.roll);
      var x=foot.x+co*dx-si*dy,y=foot.y+co*dy+si*dx;
      var hipX=(boot.mount[0]-spec.width/2)*unit,hipY=(boot.mount[1]-700)*unit;
      var run=x-hipX,rise=y-hipY,length=Math.hypot(run,rise),width=boot.calf[4]*k;
      if(length>.5){
        ctx.save();ctx.translate(hipX,hipY);ctx.rotate(-Math.atan2(run,rise));
        ctx.drawImage(rim?enemyFrameRim(part.calf):part.calf,-width/2,-width*.26,width,length+width*.52);
        ctx.restore();
      }
      ctx.save();ctx.translate(foot.x,foot.y);ctx.rotate(foot.roll);
      ctx.drawImage(plate,(part.left-ax)*k,(part.top-ay)*k,part.width*k,(700-part.top)*k);
      ctx.restore();
    }
    if(shield||guard)ctx.restore();
    if(pose.gather){
      ctx.save();ctx.translate(0,-.13*h);ctx.rotate(-.091*pose.gather);ctx.translate(0,.13*h);
    }
    if(rig.gear){
      var gear=WALKER_GEAR[pose.type],patch=rig.gear;
      if(pose.swing===undefined){
        var gait=1-pose.plant;
        if(pose.type==='sapper'){
          var age=ENEMY_TYPES.sapper.sapEvery-pose.sapT;
          var jab=enemySmooth(0,.095,age)*(1-enemySmooth(.13,.32,age));
          var settle=enemySmooth(.22,.32,age)*(1-enemySmooth(.32,.45,age));
          pose.swing=(.03+.098*Math.sin(pose.cycle-.38))*gait*(1-jab)+.43*jab-.065*settle;
          var dx=gear.tip[0]-gear.joint[0],dy=gear.tip[1]-gear.joint[1];
          var cs=Math.cos(pose.swing),sn=Math.sin(pose.swing);
          pose.tipX=gear.joint[0]+dx*cs-dy*sn;pose.tipY=gear.joint[1]+dx*sn+dy*cs;
        }else if(pose.type==='splitter')pose.swing=.093*Math.sin(pose.cycle-.64)*gait;
        else pose.swing=.21*Math.sin(pose.cycle-.95)*gait;
      }
      ctx.save();ctx.translate(gear.joint[0]*unit-w/2,(gear.joint[1]-(guard?9:0))*unit-h);ctx.rotate(pose.swing);
      ctx.drawImage(rim?enemyFrameRim(patch.image):patch.image,(patch.x-gear.joint[0])*unit,
        (patch.y-gear.joint[1])*unit,patch.w*unit,patch.h*unit);ctx.restore();
    }
    if((pose.gesture || pose.type==='boss') && rig.arm){
      var a=pose.gesture,mark=HEAVY_GESTURE[pose.type],jx=mark.joint[0]*unit-w/2,jy=mark.joint[1]*unit-h;
      var sway=pose.type==='boss'?.117*Math.sin(pose.cycle-.42)*(1-pose.plant):0;
      ctx.save();
      if(a){ctx.translate(0,-h*.21);ctx.rotate(.04*a.up-.12*a.down);ctx.translate(0,h*.21);}
      ctx.drawImage(rim?enemyFrameRim(rig.core):rig.core,-w/2,-h,w,h);
      ctx.translate(jx,jy);ctx.rotate(a?a.angle+sway*(1-Math.max(a.up,a.down)):sway);
      ctx.drawImage(rim?enemyFrameRim(rig.arm):rig.arm,-w/2-jx,-h-jy,w,h);
      if(a && !rim && ctx.globalCompositeOperation==='source-over' && pose.type==='boss'){
        var dx=(mark.tip[0]-mark.joint[0])*unit,dy=(mark.tip[1]-mark.joint[1])*unit;
        var size=w*(.085+.09*a.up+.065*a.down);
        var fire=ctx.createRadialGradient(dx,dy,0,dx,dy,size);
        fire.addColorStop(0,'#fff1c2');fire.addColorStop(.32,'#ff9148');fire.addColorStop(1,'rgba(255,53,11,0)');
        ctx.globalAlpha*=.82*Math.max(a.up,a.down);
        ctx.fillStyle=fire;ctx.fillRect(dx-size,dy-size,size*2,size*2);
      }
      ctx.restore();
    }else ctx.drawImage(rim?enemyFrameRim(rig.body):rig.body,-w/2,-h,w,h);
    if(pose.gather)ctx.restore();
  }

  var ENEMY_LIMBS = {
    looter:{stride:.040,lift:.023,legs:[[[.34,.60],[.26,.75],[.19,.93],.105,.105],[[.55,.63],[.61,.72],[.67,.80],.080,.090]]},
    scout:{stride:.030,lift:.027,legs:[[[.48,.52],[.38,.65],[.43,.73],.075,.085],[[.57,.54],[.66,.75],[.68,.91],.060,.080]]},
    warlock:{hem:{y:.73}},blinker:{hem:{y:.61}}
  };
  function enemySmooth(a,b,v){var q=clamp((v-a)/(b-a),0,1);return q*q*(3-2*q);}
  function casterCloth(type,x,y,out){
    if(type==='warlock'){
      out[4]=.044*enemySmooth(.73,.92,y)*enemySmooth(.31,.425,x)*
        (1-enemySmooth(.46,.59,x))*(1-enemySmooth(.946,.98,y));
      out[0]=-.035*enemySmooth(.73,.855,y)*enemySmooth(.48,.72,x)*
        (1-enemySmooth(.88,.945,y));
    }else{
      var left=enemySmooth(.14,.245,x)*(1-enemySmooth(.27,.4,x));
      var right=enemySmooth(.49,.62,x)*(1-enemySmooth(.64,.76,x));
      out[0]=.044*(left*enemySmooth(.61,.765,y)+right*enemySmooth(.72,.82,y))*
        (1-enemySmooth(.79,.925,y));
      out[4]=.077*enemySmooth(.765,.96,y)*(1-enemySmooth(.957,1,y));
    }
  }
  function enemyLimbField(type,x,y) {
    var spec=ENEMY_LIMBS[type], out=[0,0,0,0,0];if(!spec)return out;
    var legs=spec.legs || [];
    for(var i=0;i<legs.length;i++){
      var l=legs[i],hip=l[0],knee=l[1],ankle=l[2];if(y<=hip[1])continue;
      var a=clamp((y-hip[1])/(ankle[1]-hip[1]),0,1);
      var center=y<knee[1]?(hip[0]+(knee[0]-hip[0])*clamp((y-hip[1])/(knee[1]-hip[1]),0,1)):
        (knee[0]+(ankle[0]-knee[0])*clamp((y-knee[1])/(ankle[1]-knee[1]),0,1));
      var lateral=1-enemySmooth(l[3],l[3]+l[4]*1.45,Math.abs(x-center));
      var weight=lateral*enemySmooth(0,1,a)*(1-enemySmooth(ankle[1]+.04,ankle[1]+.10,y));
      out[i*2]=(i?-1:1)*spec.stride*weight;out[i*2+1]=spec.lift*weight;
    }
    if(spec.hem)casterCloth(type,x,y,out);
    return out;
  }
  var ENEMY_LIMB_CACHE=typeof WeakMap!=='undefined'?new WeakMap():null;
  var ENEMY_LIMB_STEPS=32;
  function enemyLimbBank(img,type){
    var spec=ENEMY_LIMBS[type];if(!spec)return null;
    var cached=ENEMY_LIMB_CACHE && ENEMY_LIMB_CACHE.get(img);if(cached===false)return null;if(cached)return cached;
    var h=160,w=Math.max(1,Math.round(h*img.width/img.height));
    var first=spec.hem?spec.hem.y:Math.min(spec.legs[0][0][1],spec.legs[1][0][1]);
    var cut=Math.max(0,Math.floor(first*h)-2),rows=h-cut+3;
    var c=document.createElement('canvas');c.width=w;c.height=h;
    var cx=c.getContext('2d',{willReadFrequently:true});cx.drawImage(img,0,0,w,h);
    var source=cx.getImageData(0,0,w,h).data,fields=new Float32Array(w*rows*5);
    for(var y=0;y<rows;y++)for(var x=0;x<w;x++){
      var field=enemyLimbField(type,x/w,(cut+y)/h),at=(y*w+x)*5;
      for(var k=0;k<5;k++)fields[at+k]=field[k];
    }
    cached={w:w,h:h,cut:cut,rows:rows,source:source,fields:fields,frames:[],baked:0,bytes:source.byteLength+fields.byteLength};
    if(ENEMY_LIMB_CACHE)ENEMY_LIMB_CACHE.set(img,cached);return cached;
  }
  function enemyLimbFrame(img,pose){
    var bank=enemyLimbBank(img,pose.type);if(!bank)return null;
    var phase=((pose.cycle/6.2831853)%1+1)%1,key=Math.round(phase*ENEMY_LIMB_STEPS)%ENEMY_LIMB_STEPS;
    if(bank.frames[key])return {bank:bank,image:bank.frames[key]};
    var angle=key/ENEMY_LIMB_STEPS*6.2831853,step=Math.sin(angle),swing=Math.cos(angle),
      liftL=Math.max(0,step),liftR=Math.max(0,-step),hem=Math.sin(angle-.8);
    var c=document.createElement('canvas');c.width=bank.w;c.height=bank.rows;
    var ctx=c.getContext('2d'),dst=ctx.createImageData(c.width,c.height),out=dst.data,src=bank.source;
    var w=bank.w,h=bank.h,fields=bank.fields;
    for(var y=0;y<bank.rows;y++)for(var x=0;x<w;x++){
      var at=(y*w+x)*5,dx=((fields[at]+fields[at+2])*swing+fields[at+4]*hem)*w,
        dy=-(fields[at+1]*liftL+fields[at+3]*liftR)*h;
      var sx=x-dx,sy=bank.cut+y-dy,index=(y*w+x)*4;
      if(sx<0 || sx>=w-1 || sy<0 || sy>=h-1)continue;
      var ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy,
        a=(iy*w+ix)*4,b=a+4,c0=a+w*4,d=c0+4,
        wa=(1-fx)*(1-fy)*src[a+3],wb=fx*(1-fy)*src[b+3],
        wc=(1-fx)*fy*src[c0+3],wd=fx*fy*src[d+3],alpha=wa+wb+wc+wd;
      if(alpha>0){out[index]=(src[a]*wa+src[b]*wb+src[c0]*wc+src[d]*wd)/alpha;
        out[index+1]=(src[a+1]*wa+src[b+1]*wb+src[c0+1]*wc+src[d+1]*wd)/alpha;
        out[index+2]=(src[a+2]*wa+src[b+2]*wb+src[c0+2]*wc+src[d+2]*wd)/alpha;out[index+3]=alpha;}
    }
    ctx.putImageData(dst,0,0);bank.frames[key]=c;bank.baked++;bank.bytes+=c.width*c.height*4;
    return {bank:bank,image:c};
  }
  var ENEMY_MOTION_PREWARM_MS=0;
  function enemyMotionPrewarm(){
    var started=Date.now();
    Object.keys(ENEMY_GAITS).forEach(function(type){
      var img=ART.images['e_'+type];if(!img)return;
      var source=img;
      try{
        if(type==='looter'&&looterPuppet()){
          ['body','arm','pack','upper','lower','boot'].forEach(function(part){enemyFrameRim(LOOTER_PUPPET[part]);});return;
        }
        if(type==='scout'&&scoutPuppet()){['body','cape','upper','lower','boot'].forEach(function(part){enemyFrameRim(SCOUT_PUPPET[part]);});return;}
        if(WALKER_BOOTS[type]){
          var walker=walkerRig(img,type);enemyFrameRim(img);
          if(walker.gear)enemyFrameRim(walker.gear.image);
          if(walker.arm){enemyFrameRim(walker.arm);enemyFrameRim(walker.core);}
          enemyFrameRim(walker.body);walker.parts.forEach(function(piece){enemyFrameRim(piece.image);enemyFrameRim(piece.calf);});return;
        }
        var rig=enemyRig(img,type);source=rig?rig.body:img;
        enemyFrameRim(source);
        if(rig)rig.parts.forEach(function(part){enemyFrameRim(part.image);});
        for(var i=0;i<ENEMY_LIMB_STEPS;i++){
          var frame=enemyLimbFrame(source,{type:type,cycle:i/ENEMY_LIMB_STEPS*6.2831853});
          if(frame)enemyFrameRim(frame.image);
        }
      }catch(error){
        if(ENEMY_LIMB_CACHE)ENEMY_LIMB_CACHE.set(source,false);
        if(_dev && typeof console!=='undefined')console.warn('Enemy articulation unavailable: '+type,error);
      }
    });
    ENEMY_MOTION_PREWARM_MS=Date.now()-started;
  }
  Game.prototype._enemyLimbField=function(type,x,y){return enemyLimbField(type,x,y);};
  Game.prototype._enemyMotionCache=function(type){var img=ART.images['e_'+type];if(!img)return null;
    if(type==='looter'&&looterPuppet()){
      var puppet=LOOTER_PUPPET,bytes=0;['body','arm','pack','leg','upper','lower','boot'].forEach(function(part){var p=puppet[part];bytes+=p.width*p.height*4;if(part!=='leg'){var r=enemyFrameRim(p);bytes+=r.width*r.height*4;}});
      return {kind:'puppet',frames:0,bytes:bytes,prewarmMs:ENEMY_MOTION_PREWARM_MS};
    }
    if(type==='scout'&&scoutPuppet()){var sb=0;['body','cape','leg','upper','lower','boot'].forEach(function(part){var p=SCOUT_PUPPET[part];sb+=p.width*p.height*4;if(part!=='leg'){var r=enemyFrameRim(p);sb+=r.width*r.height*4;}});return {kind:'puppet',frames:0,bytes:sb,prewarmMs:ENEMY_MOTION_PREWARM_MS};}
    if(WALKER_BOOTS[type]){
      var walker=walkerRig(img,type),total=0;
      var layers=[walker.body,walker.parts[0].image,walker.parts[1].image,walker.parts[0].calf,walker.parts[1].calf];
      if(walker.gear)layers.push(walker.gear.image);
      if(walker.arm)layers.push(walker.arm,walker.core);
      layers.forEach(function(layer){
        var rim=enemyFrameRim(layer);total+=4*(layer.width*layer.height+rim.width*rim.height);
      });
      var still=enemyFrameRim(img);total+=still.width*still.height*4;
      return {kind:'walker',frames:0,bytes:total,prewarmMs:ENEMY_MOTION_PREWARM_MS};
    }
    var rig=enemyRig(img,type),bank=enemyLimbBank(rig?rig.body:img,type);
    return bank?{frames:bank.baked,limit:ENEMY_LIMB_STEPS,bytes:bank.bytes+bank.frames.reduce(function(n,c){return n+c.width*c.height*4;},0),width:bank.w,height:bank.rows,prewarmMs:ENEMY_MOTION_PREWARM_MS}:null;};

  var ENEMY_RIG_CACHE = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  var ENEMY_RIGS = {
    bat: [
      { side:-1, root:[168,303], wrist:[116,207],
        outline:[[0,0],[220,0],[201,237],[191,259],[184,288],[174,291],[160,309],[158,290],[148,317],[145,337],[130,356],[111,365],[0,357]],
        cover:[[83,191],[84,169],[100,174],[101,152],[118,151],[140,169],[137,136],[145,130],[220,118],[220,368],[72,365],[47,270],[78,263],[93,263],[83,236],[90,224],[105,234]],
        tips:[[0,0],[193,0],[186,176],[163,224],[134,253],[96,281],[0,308]] },
      { side:1, root:[412,410], wrist:[484,315],
        outline:[[413,357],[425,305],[428,217],[447,109],[643,106],[643,466],[503,450],[485,442],[486,455],[466,450],[455,464],[439,458],[426,469],[409,461],[390,444],[379,440],[396,403],[392,391]],
        cover:[[407,392],[448,287],[471,238],[481,249],[503,225],[511,229],[533,226],[527,253],[536,247],[534,270],[512,296],[536,286],[532,308],[511,344],[533,333],[531,356],[507,388],[497,448],[470,463],[408,481],[371,448],[391,376]],
        tips:[[459,121],[644,99],[644,447],[493,441],[454,409],[444,356],[457,298]] }
    ],
    warlock: [
      { points: [[0,0],[.228,0],[.222,.32],[.157,.45],[.163,.51],[.187,.576],
          [.183,.65],[.195,.676],[.21,.707],[.195,.74],[.207,.794],[.209,.91],[0,.91]],
        pivot: [.141,.523], side: 0 }
    ]
  };
  function gloomwingAir(e){
    if(!e.flyer)return 0;
    if(!(e.groundedT>0))return 1;
    var age=TOWER_TYPES.perch.forks[1].groundDur-e.groundedT;
    return 1-enemySmooth(0,.19,age)*enemySmooth(0,.23,e.groundedT);
  }
  function gloomwingBeat(e,time){return time*16+e.id*1.7;}
  function gloomwingLift(e,time){
    var air=gloomwingAir(e);
    if(!air||RM||e.hp<=0)return 26*air;
    return air*(26+1.35*Math.sin(gloomwingBeat(e,time)-.92));
  }
  function gloomwingPose(e,time,active){
    var air=gloomwingAir(e),phase=gloomwingBeat(e,time);
    var beat=active?Math.sin(phase):0,lag=active?Math.sin(phase-.78):0;
    var tug=0,fold=0;
    if(active && air<1){
      var strain=(TOWER_TYPES.perch.forks[1].groundDur-e.groundedT)*10+e.id*1.7;
      tug=Math.sin(strain);fold=Math.sin(strain-.82);
    }
    return {air:air,arm:air*(.34+.50*beat)+(1-air)*(.92+.135*tug),
      wrist:air*(.19+.35*lag)+(1-air)*(.53+.15*fold),
      fan:air*(active ? .92+.08*Math.cos(phase-1.8) : 1)+(1-air)*(.58-.042*fold)};
  }
  function drawGloomwingShadow(game,ctx,p,w,air){
    ctx.save();ctx.globalAlpha*=1-.45*air;
    game._drawEnemyShadow(ctx,p.x-w*.06,p.y,w*(1+.24*air),false);
    if(air<1){
      ctx.translate(p.x,p.y+5);ctx.scale(w/36,w/36);
      ctx.globalAlpha*=1-air;ctx.lineCap='round';ctx.lineJoin='round';
      ctx.beginPath();
      var shoulder=-13-26*air;
      for(var side=-1;side<=1;side+=2){
        ctx.moveTo(5*side,shoulder);ctx.quadraticCurveTo(7*side,-5,13*side,-1);
        ctx.quadraticCurveTo(7*side,1,0,-3);
        ctx.moveTo(4*side,shoulder);ctx.quadraticCurveTo(4*side,-5,9*side,-1);
        ctx.moveTo(3*side,-2);ctx.quadraticCurveTo(7*side,-3,9*side,-6);
      }
      ctx.lineWidth=1.3;ctx.strokeStyle='rgba(16,32,43,.75)';ctx.stroke();
      ctx.lineWidth=.58;ctx.strokeStyle='#84c2ce';ctx.stroke();
      for(var i=-1;i<=1;i+=2){
        ctx.beginPath();ctx.arc(13*i,-1,1.6,0,2*Math.PI);ctx.fillStyle='#213440';ctx.fill();ctx.stroke();
        ctx.beginPath();ctx.arc(13*i-.3,-1.4,.65,0,2*Math.PI);ctx.fillStyle='#defbff';ctx.fill();
      }
    }
    ctx.restore();
  }
  function gloomwingRig(img,body,spec){
    var bc=body.getContext('2d'),parts=[];
    function mask(c,points){
      c.beginPath();
      for(var i=0;i<points.length;i++){
        var p=points[i],x=p[0]*body.width/643,y=p[1]*body.height/700;
        if(i)c.lineTo(x,y);else c.moveTo(x,y);
      }
      c.closePath();
    }
    function crop(points){
      var x0=643,x1=0,y0=700,y1=0;
      for(var i=0;i<points.length;i++){
        var p=points[i];x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);
        y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);
      }
      var sx=body.width/643,sy=body.height/700;
      var x=Math.floor(x0*sx)-1,y=Math.floor(y0*sy)-1,c=document.createElement('canvas');
      c.width=Math.ceil(x1*sx)+1-x;c.height=Math.ceil(y1*sy)+1-y;
      c.getContext('2d').translate(-x,-y);
      return {image:c,x:x/sx,y:y/sy,w:c.width/sx,h:c.height/sy};
    }
    spec.forEach(function(s){
      function layer(polygon){
        var part=crop(polygon),x=part.image.getContext('2d');
        mask(x,s.outline);x.clip();mask(x,polygon);x.clip();
        x.drawImage(img,0,0,body.width,body.height);return part;
      }
      bc.save();bc.globalCompositeOperation='destination-out';mask(bc,s.outline);bc.fill();bc.restore();
      if(s.side===1){
        bc.save();mask(bc,[[378,405],[455,375],[443,399],[464,395],[457,416],
          [473,413],[466,435],[482,430],[471,451],[493,449],[468,478],[396,478]]);
        bc.clip();bc.drawImage(img,0,0,body.width,body.height);bc.restore();
      }
      parts.push(layer(s.tips),layer(s.cover));
    });
    var chest=crop([[100,150],[510,700]]);
    chest.image.getContext('2d').drawImage(body,0,0);
    var rig={body:chest.image,chest:chest,parts:parts};
    if(ENEMY_RIG_CACHE)ENEMY_RIG_CACHE.set(img,rig);return rig;
  }
  function paintGloomwing(ctx,rig,w,h,pose,rim){
    var f=pose.flight;
    function layer(p){ctx.drawImage(rim?enemyFrameRim(p.image):p.image,p.x,p.y,p.w,p.h);}
    ctx.save();ctx.translate(-w/2,-h);ctx.scale(w/643,h/700);
    for(var i=0;i<2;i++){
      var s=ENEMY_RIGS.bat[i],p=s.root,q=s.wrist;
      ctx.save();ctx.translate(p[0],p[1]);ctx.rotate(s.side*f.arm);ctx.translate(-p[0],-p[1]);
      ctx.save();ctx.translate(q[0],q[1]);ctx.rotate(s.side*f.wrist);
      ctx.scale(f.fan,f.fan);ctx.translate(-q[0],-q[1]);layer(rig.parts[2*i]);ctx.restore();
      layer(rig.parts[2*i+1]);ctx.restore();
    }
    layer(rig.chest);ctx.restore();
  }
  function enemyRig(img, type) {
    var spec = ENEMY_RIGS[type]; if (!spec) return null;
    var cached = ENEMY_RIG_CACHE && ENEMY_RIG_CACHE.get(img);
    if (cached) return cached;
    var h = Math.min(256, img.height), w = Math.max(1, Math.round(h * img.width / img.height));
    function plate() { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    function path(ctx, points) { ctx.beginPath(); points.forEach(function(p,i){if(i)ctx.lineTo(p[0]*w,p[1]*h);else ctx.moveTo(p[0]*w,p[1]*h);});ctx.closePath(); }
    var body = plate(), bc = body.getContext('2d'); bc.drawImage(img,0,0,w,h);
    if(type==='bat')return gloomwingRig(img,body,spec);
    var parts = spec.map(function(s){
      var c=plate(), cx=c.getContext('2d');cx.save();path(cx,s.points);cx.clip();cx.drawImage(img,0,0,w,h);cx.restore();
      bc.save();path(bc,s.points);bc.clip();bc.globalCompositeOperation='destination-out';bc.fillRect(0,0,w,h);bc.restore();
      bc.save();bc.beginPath();bc.ellipse(s.pivot[0]*w,s.pivot[1]*h,w*.055,h*.045,0,0,6.283);bc.clip();bc.drawImage(img,0,0,w,h);bc.restore();
      return { image:c, pivot:s.pivot, side:s.side };
    });
    cached={body:body,parts:parts};if(ENEMY_RIG_CACHE)ENEMY_RIG_CACHE.set(img,cached);return cached;
  }
  var ENEMY_FRAME_RIMS = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function enemyFrameRim(img) {
    var cached = ENEMY_FRAME_RIMS && ENEMY_FRAME_RIMS.get(img);
    if (cached) return cached;
    var c=document.createElement('canvas');c.height=Math.min(256,img.height);c.width=Math.max(1,Math.round(c.height*img.width/img.height));
    var ctx=c.getContext('2d');ctx.drawImage(img,0,0,c.width,c.height);
    ctx.globalCompositeOperation='source-in';ctx.fillStyle='#ffc47c';ctx.fillRect(0,0,c.width,c.height);
    if(ENEMY_FRAME_RIMS)ENEMY_FRAME_RIMS.set(img,c);return c;
  }
  var LOOTER_PUPPET = null;
  var LOOTER_JOINTS={hip:{x:.66,y:.054},knee:{x:.56,y:.392},ankle:{x:.675,y:.711}};
  function raiderAccessory(body,points,overlap){
    var c=document.createElement('canvas');c.width=body.width;c.height=body.height;
    function trace(x,shift){
      x.beginPath();
      for(var i=0;i<points.length;i++){
        var p=points[i],a=(p[0]+shift)*c.width,b=p[1]*c.height;
        if(i)x.lineTo(a,b);else x.moveTo(a,b);
      }
      x.closePath();
    }
    var x=c.getContext('2d');trace(x,-overlap);x.clip();x.drawImage(body,0,0);
    var torso=body.getContext('2d');torso.save();trace(torso,0);
    torso.globalCompositeOperation='destination-out';torso.fill();torso.restore();
    return c;
  }
  function looterPuppet(){
    if(LOOTER_PUPPET)return LOOTER_PUPPET;
    var body=crossbowKeyPlate(ART.images.e_looter_body_v2),leg=crossbowKeyPlate(ART.images.e_looter_leg_v2);
    if(!body||!leg)return null;
    if(body.height>384){
      var chest=document.createElement('canvas');chest.height=384;chest.width=Math.round(384*body.width/body.height);
      chest.getContext('2d').drawImage(body,0,0,chest.width,chest.height);body=chest;
    }
    if(leg.height>320){var small=document.createElement('canvas');small.height=320;small.width=Math.round(320*leg.width/leg.height);small.getContext('2d').drawImage(leg,0,0,small.width,small.height);leg=small;}
    function cut(top,bottom,topJoint,bottomJoint){
      var c=document.createElement('canvas');c.width=leg.width;c.height=leg.height;
      var x=c.getContext('2d');x.save();x.beginPath();x.rect(0,top*c.height,c.width,(bottom-top)*c.height);
      [topJoint,bottomJoint].forEach(function(j){if(!j)return;var ankle=j===LOOTER_JOINTS.ankle,rx=ankle?.26:.34,ry=ankle?.018:.038;x.moveTo((j.x+rx)*c.width,j.y*c.height);x.ellipse(j.x*c.width,j.y*c.height,c.width*rx,c.height*ry,0,0,6.2831853);});
      x.clip();x.drawImage(leg,0,0);x.restore();return c;
    }
    var knee=LOOTER_JOINTS.knee,ankle=LOOTER_JOINTS.ankle;
    var arm=document.createElement('canvas'),torso=document.createElement('canvas');
    arm.width=torso.width=body.width;arm.height=torso.height=body.height;
    var armPoints=[[0,.629],[.105,.624],[.148,.66],[.145,.70],[.192,.752],[.194,.862],[0,.862]];
    function armMask(x){x.beginPath();armPoints.forEach(function(p,i){if(i)x.lineTo(p[0]*body.width,p[1]*body.height);else x.moveTo(p[0]*body.width,p[1]*body.height);});x.closePath();}
    var ax=arm.getContext('2d');ax.save();armMask(ax);ax.clip();ax.drawImage(body,0,0);ax.restore();
    var tx=torso.getContext('2d');tx.drawImage(body,0,0);tx.globalCompositeOperation='destination-out';armMask(tx);tx.fill();tx.globalCompositeOperation='source-over';
    tx.save();tx.beginPath();tx.ellipse(body.width*.073,body.height*.641,body.width*.040,body.height*.022,0,0,6.2831853);tx.clip();tx.drawImage(body,0,0);tx.restore();
    var pack=raiderAccessory(torso,[[.729,.26],[.729,.402],[.733,.469],[.756,.483],
      [.84,.557],[.822,.604],[.862,.685],[.84,.772],[1.04,.77],[1.04,.19],[.735,.19]],.031);
    LOOTER_PUPPET={body:torso,arm:arm,pack:pack,leg:leg,upper:cut(0,knee.y,null,knee),lower:cut(knee.y,ankle.y,knee,ankle),boot:cut(ankle.y,1,ankle,null)};
    return LOOTER_PUPPET;
  }
  function raiderFootfall(pose,far,hipX,h){
    var phase=((pose.cycle/6.2831853+(far?.5:0))%1+1)%1;
    var out={phase:phase,stance:true,x:hipX,y:far?-.65:0,lift:0,angle:0};
    if(!pose.articulated||!Number.isFinite(pose.d))return out;
    var span=pose.stride/4, progress=phase*2, x=span*(2*progress-1);
    var scout=pose.type==='scout',hip=scout?(far?-.035:.063):(far?.105:-.055);
    var direction=pose.fleeing?-1:1;
    if(progress>=1){
      var u=progress-1;
      x=span*(1+2*u-12*u*u+8*u*u*u);
      out.stance=false;
      out.lift=Math.sin(u*Math.PI)*h*(scout?.142:.069);
      out.angle=Math.sin(u*6.2831853)*(scout?.32:.18);
    }
    var at=pose.d-direction*x, ln=pose.ln;
    var road=pose.road||(pose.road=pathPointAt(pose.d,ln)), tread=pathPointAt(at,ln);
    var a=pathPointAt(at-7,ln),b=pathPointAt(at+7,ln),dx=b.x-a.x,dy=b.y-a.y;
    var norm=Math.hypot(dx,dy);
    if(norm<.01){a=pathPointAt(clamp(at,0,laneLen(ln))-2,ln);b=pathPointAt(clamp(at,0,laneLen(ln))+2,ln);
      dx=b.x-a.x;dy=b.y-a.y;norm=Math.hypot(dx,dy)||1;}
    var along=dx/norm*direction,steep=dy*dy/(norm*norm);
    var offset=-along*36*depthScale(tread.y)*hip+steep*(far?1.3:-1.3);
    out.x=(tread.x-road.x+offset)*pose.facing;
    out.y+=tread.y-road.y-1.55*steep;
    out.lift=Math.min(out.lift,Math.max(0,8.2+out.y));
    if(pose.plant){
      var settle=pose.plant;
      out.x+=((far?3:-3)*pose.facing-out.x)*settle;
      out.y+=((far?-.65:0)-out.y)*settle;
      out.lift*=1-settle;out.angle*=1-settle;
    }
    return out;
  }
  function looterLegPose(w,h,pose,far){
    var rig=looterPuppet(),legH=h*.485*(far?.98:1),legW=legH*rig.leg.width/rig.leg.height;
    var bodyH=w*rig.body.height/rig.body.width,hip={x:w*(far?.105:-.055),y:-h+bodyH*.87+(far?.7:0)};
    var step=raiderFootfall(pose,far,hip.x,h);
    hip.y+=pose.gather*h*.065;
    var ankle={x:step.x,y:step.y-step.lift-(1-LOOTER_JOINTS.ankle.y)*legH};
    var a=LOOTER_JOINTS.hip,b=LOOTER_JOINTS.knee,c=LOOTER_JOINTS.ankle;
    var l1=Math.hypot((b.x-a.x)*legW,(b.y-a.y)*legH),l2=Math.hypot((c.x-b.x)*legW,(c.y-b.y)*legH);
    var dx=ankle.x-hip.x,dy=ankle.y-hip.y,raw=Math.hypot(dx,dy),d=Math.min(l1+l2-.01,Math.max(Math.abs(l1-l2)+.01,raw));
    if(raw!==d){ankle.x=hip.x+dx*d/(raw||1);ankle.y=hip.y+dy*d/(raw||1);dx=ankle.x-hip.x;dy=ankle.y-hip.y;}
    var along=(l1*l1-l2*l2+d*d)/(2*d),bend=Math.sqrt(Math.max(0,l1*l1-along*along));
    var knee={x:hip.x+dx/d*along-dy/d*bend,y:hip.y+dy/d*along+dx/d*bend};
    return {hip:hip,knee:knee,ankle:ankle,w:legW,h:legH,stance:step.stance,lift:step.lift,phase:step.phase,bootAngle:step.angle,reachError:Math.abs(raw-d)};
  }
  Game.prototype._looterLegPose=function(e,far){
    var img=ART.images.e_looter;if(!img||!looterPuppet())return null;
    var w=36*depthScale(e.py);return looterLegPose(w,w*img.height/img.width,this._enemyPose(e,this.worldT),far);
  };
  function paintLooterPuppet(ctx,w,h,pose,isRim){
    var rig=looterPuppet();if(!rig)return false;raiderSteps(pose,w,h);
    function plate(p){return isRim?enemyFrameRim(p):p;}
    function bone(image,leg,start,end,sourceStart,sourceEnd){
      var angle=Math.atan2(end.y-start.y,end.x-start.x)-Math.atan2((sourceEnd.y-sourceStart.y)*leg.h,(sourceEnd.x-sourceStart.x)*leg.w);
      ctx.save();ctx.translate(start.x,start.y);ctx.rotate(angle);
      ctx.drawImage(plate(image),-sourceStart.x*leg.w,-sourceStart.y*leg.h,leg.w,leg.h);ctx.restore();
    }
    for(var i=0;i<2;i++){
      var far=i===0,leg=pose.feet[i];
      ctx.save();if(far)ctx.globalAlpha*=.94;
      bone(rig.lower,leg,leg.knee,leg.ankle,LOOTER_JOINTS.knee,LOOTER_JOINTS.ankle);
      bone(rig.upper,leg,leg.hip,leg.knee,LOOTER_JOINTS.hip,LOOTER_JOINTS.knee);
      ctx.save();ctx.translate(leg.ankle.x,leg.ankle.y);ctx.rotate(leg.bootAngle);
      ctx.drawImage(plate(rig.boot),-LOOTER_JOINTS.ankle.x*leg.w,-LOOTER_JOINTS.ankle.y*leg.h,leg.w,leg.h);ctx.restore();ctx.restore();
    }
    var bodyH=w*rig.body.height/rig.body.width,elbowX=(.073-.5)*w,elbowY=-h+bodyH*.641;
    ctx.save();ctx.translate(0,pose.gather*h*.065);
    var bagX=.231*w,bagY=-h+.435*bodyH;
    ctx.save();
    ctx.beginPath();ctx.rect(.18*w,-h,.52*w,bodyH);ctx.clip();
    ctx.translate(bagX,bagY);
    ctx.rotate(pose.articulated?.075*Math.sin(pose.cycle*2-.88)*(1-pose.plant)+.15*pose.gather-.08*pose.pivot:0);
    ctx.drawImage(plate(rig.pack),-w/2-bagX,-h-bagY,w,bodyH);ctx.restore();
    ctx.save();ctx.translate(elbowX,elbowY);
    ctx.rotate(pose.articulated?-Math.cos(pose.cycle)*.24*(1-pose.plant)+.62*pose.gather:0);
    ctx.drawImage(plate(rig.arm),-w/2-elbowX,-h-elbowY,w,bodyH);ctx.restore();
    ctx.drawImage(plate(rig.body),-w/2,-h,w,bodyH);ctx.restore();
    return true;
  }
  var SCOUT_PUPPET=null;
  var SCOUT_JOINTS={hip:{x:.563,y:.536},knee:{x:.661,y:.728},ankle:{x:.704,y:.907}};
  function scoutPuppet(){
    if(SCOUT_PUPPET)return SCOUT_PUPPET;
    var img=ART.images.e_scout;if(!img)return null;
    var h=Math.min(384,img.height),w=Math.round(h*img.width/img.height);
    function plate(){var c=document.createElement('canvas');c.width=w;c.height=h;return c;}
    function path(x,points){x.beginPath();points.forEach(function(p,i){x[i?'lineTo':'moveTo'](p[0]*w,p[1]*h);});x.closePath();}
    var legPoints=[[.49,.50],[.59,.50],[.64,.56],[.68,.64],[.735,.72],[.77,.80],[.76,.88],[.75,.95],[.72,1],[.65,1],[.63,.96],[.63,.91],[.65,.86],[.61,.81],[.56,.76],[.52,.69],[.49,.61]];
    var leg=plate(),lx=leg.getContext('2d');lx.save();path(lx,legPoints);lx.clip();lx.drawImage(img,0,0,w,h);lx.restore();
    var body=plate(),bx=body.getContext('2d');bx.drawImage(img,0,0,w,h);
    bx.globalCompositeOperation='destination-out';path(bx,[[.39,.52],[.48,.48],[.59,.50],[.65,.60],[.77,.70],[.80,1],[.24,1],[.25,.67],[.33,.56]]);bx.fill();bx.globalCompositeOperation='source-over';
    bx.save();bx.beginPath();bx.ellipse(w*.524,h*.521,w*.088,h*.030,0,0,6.2831853);bx.clip();bx.drawImage(img,0,0,w,h);bx.restore();
    function cut(top,bottom,a,b){var c=plate(),x=c.getContext('2d');x.save();x.beginPath();x.rect(0,top*h,w,(bottom-top)*h);
      [a,b].forEach(function(j){if(!j)return;x.moveTo((j.x+.08)*w,j.y*h);x.ellipse(j.x*w,j.y*h,w*.08,h*.022,0,0,6.2831853);});x.clip();x.drawImage(leg,0,0);x.restore();return c;}
    var cape=raiderAccessory(body,[[.466,0],[.478,.169],[.517,.26],[.647,.298],
      [.742,.375],[.77,.408],[1.03,.467],[1.03,0]],.027);
    SCOUT_PUPPET={body:body,cape:cape,leg:leg,upper:cut(0,SCOUT_JOINTS.knee.y,null,SCOUT_JOINTS.knee),lower:cut(SCOUT_JOINTS.knee.y,SCOUT_JOINTS.ankle.y,SCOUT_JOINTS.knee,SCOUT_JOINTS.ankle),boot:cut(SCOUT_JOINTS.ankle.y,1,SCOUT_JOINTS.ankle,null)};
    return SCOUT_PUPPET;
  }
  function scoutLegPose(w,h,pose,far){
    var legW=w*1.20,legH=h*1.36,hip={x:w*(far?-.035:.063),y:-h+h*.536+(far?-.3:0)};
    var step=raiderFootfall(pose,far,hip.x,h);
    hip.y+=pose.gather*h*.065;
    var ankle={x:step.x,y:step.y-step.lift-(1-SCOUT_JOINTS.ankle.y)*legH};
    var a=SCOUT_JOINTS.hip,b=SCOUT_JOINTS.knee,c=SCOUT_JOINTS.ankle;
    var l1=Math.hypot((b.x-a.x)*legW,(b.y-a.y)*legH),l2=Math.hypot((c.x-b.x)*legW,(c.y-b.y)*legH);
    var dx=ankle.x-hip.x,dy=ankle.y-hip.y,raw=Math.hypot(dx,dy),d=Math.min(l1+l2-.01,Math.max(Math.abs(l1-l2)+.01,raw));
    if(raw!==d){ankle.x=hip.x+dx*d/(raw||1);ankle.y=hip.y+dy*d/(raw||1);dx=ankle.x-hip.x;dy=ankle.y-hip.y;}
    var along=(l1*l1-l2*l2+d*d)/(2*d),bend=Math.sqrt(Math.max(0,l1*l1-along*along));
    var knee={x:hip.x+dx/d*along-dy/d*bend,y:hip.y+dy/d*along+dx/d*bend};
    return{hip:hip,knee:knee,ankle:ankle,w:legW,h:legH,stance:step.stance,lift:step.lift,phase:step.phase,bootAngle:step.angle,reachError:Math.abs(raw-d)};
  }
  Game.prototype._scoutLegPose=function(e,far){var img=ART.images.e_scout;if(!img||!scoutPuppet())return null;var w=36*depthScale(e.py);return scoutLegPose(w,w*img.height/img.width,this._enemyPose(e,this.worldT),far);};
  function paintScoutPuppet(ctx,w,h,pose,isRim){
    var rig=scoutPuppet();if(!rig)return false;raiderSteps(pose,w,h);
    function plate(p){return isRim?enemyFrameRim(p):p;}
    function bone(image,leg,start,end,a,b){var angle=Math.atan2(end.y-start.y,end.x-start.x)-Math.atan2((b.y-a.y)*leg.h,(b.x-a.x)*leg.w);
      ctx.save();ctx.translate(start.x,start.y);ctx.rotate(angle);ctx.drawImage(plate(image),-a.x*leg.w,-a.y*leg.h,leg.w,leg.h);ctx.restore();}
    for(var i=0;i<2;i++){var far=i===0,leg=pose.feet[i];ctx.save();if(far)ctx.globalAlpha*=.88;
      bone(rig.lower,leg,leg.knee,leg.ankle,SCOUT_JOINTS.knee,SCOUT_JOINTS.ankle);bone(rig.upper,leg,leg.hip,leg.knee,SCOUT_JOINTS.hip,SCOUT_JOINTS.knee);
      ctx.save();ctx.translate(leg.ankle.x,leg.ankle.y);ctx.rotate(.74+leg.bootAngle);ctx.drawImage(plate(rig.boot),-SCOUT_JOINTS.ankle.x*leg.w,-SCOUT_JOINTS.ankle.y*leg.h,leg.w,leg.h);ctx.restore();ctx.restore();}
    ctx.save();ctx.translate(0,pose.gather*h*.065);
    var pinX=.018*w,pinY=-h*.77;
    ctx.save();ctx.translate(pinX,pinY);
    ctx.rotate(pose.articulated?.105*Math.sin(pose.cycle-.9)*(1-pose.plant)+.16*pose.gather-.12*pose.pivot:0);
    ctx.drawImage(plate(rig.cape),-w/2-pinX,-h-pinY,w,h);ctx.restore();
    ctx.drawImage(plate(rig.body),-w/2,-h,w,h);ctx.restore();return true;
  }

  function enemyCasterPose(pose,e){
    if(!pose.active)return;
    if(e.type==='warlock'){
      pose.charge=e.healT>0?1-enemySmooth(0,.27,e.healT):0;
      var gesture=pose.charge>0 ? .067*pose.charge*enemySmooth(0,.12,e.healT) : 0;
      pose.staff=(pose.articulated ? .021+.044*Math.sin(pose.cycle) : 0)+gesture;
    }else if(!e.fleeing && !(e.slowT>0) && e.blinkT>0){
      pose.charge=1-enemySmooth(0,.34,e.blinkT);
    }
  }
  function casterGleam(ctx,x,y,r,a,mend){
    ctx.save();ctx.translate(x,y);
    ctx.globalAlpha*=a;
    var glow=ctx.createRadialGradient(0,0,0,0,0,r);
    glow.addColorStop(0,mend?'#e1ffdf':'#ffedff');
    glow.addColorStop(.42,mend?'rgba(93,255,188,.66)':'rgba(198,120,255,.72)');
    glow.addColorStop(1,mend?'rgba(72,255,189,0)':'rgba(115,46,255,0)');
    ctx.fillStyle=glow;ctx.fillRect(-r,-r,2*r,2*r);
    ctx.fillStyle=mend?'#edffdb':'#fff3ff';
    ctx.beginPath();ctx.moveTo(0,-r*.68);
    ctx.lineTo(r*.09,-r*.10);ctx.lineTo(r*.47,0);ctx.lineTo(r*.09,r*.1);
    ctx.lineTo(0,r*.68);ctx.lineTo(-r*.09,r*.1);ctx.lineTo(-r*.47,0);ctx.lineTo(-r*.09,-r*.1);
    ctx.fill();ctx.restore();
  }
  function raiderSteps(pose,w,h){
    var solve=pose.type==='looter'?looterLegPose:scoutLegPose;
    if(!pose.feet)pose.feet=[solve(w,h,pose,true),solve(w,h,pose,false)];
  }
  var splitPavise;
  function paintBrokenPavise(ctx,w,h,pose){
    if(!splitPavise){
      splitPavise=document.createElement('canvas');
      splitPavise.width=147;splitPavise.height=350;
      var c=splitPavise.getContext('2d');
      c.scale(.5,.5);c.lineJoin='bevel';
      function crack(points,color,width,dx){
        c.beginPath();c.moveTo(points[0]+dx,points[1]);
        for(var i=2;i<points.length;i+=2)c.lineTo(points[i]+dx,points[i+1]);
        c.strokeStyle=color;c.lineWidth=width;c.stroke();
      }
      var seam=[157,142,105,263,148,247,80,394,133,382,74,534,117,511,88,626];
      crack(seam,'#391707',45,0);
      crack(seam,'#ffce7c',33,-6);
      crack(seam,'#190f11',23,3);
      crack([95,390,41,325,41,276],'#251820',15,0);
      crack([98,462,151,496,177,459,197,473],'#170c11',14,0);
      crack([121,370,186,308,192,260],'#f4b766',17,0);
      crack([121,370,186,308,192,260],'#28130c',11,4);
    }
    ctx.save();
    if(pose.soles&&pose.gather){ctx.translate(0,-.13*h);ctx.rotate(-.091*pose.gather);ctx.translate(0,.13*h);}
    ctx.drawImage(splitPavise,-w/2,-h,w,h);
    ctx.restore();
  }
  function paintEnemyArt(ctx,img,w,h,pose,isRim) {
    if(pose.type==='looter'&&paintLooterPuppet(ctx,w,h,pose,isRim))return;
    if(pose.type==='scout'&&paintScoutPuppet(ctx,w,h,pose,isRim))return;
    if(WALKER_BOOTS[pose.type]){
      if(pose.articulated&&Number.isFinite(pose.d))paintWalker(ctx,img,w,h,pose,isRim);
      else ctx.drawImage(isRim?enemyFrameRim(img):img,-w/2,-h,w,h);
      if(!isRim && pose.shieldBroken && pose.type==='shield')paintBrokenPavise(ctx,w,h,pose);
      return;
    }
    var rig=enemyRig(img,pose.type);
    var charging=pose.charge>0 && !isRim && ctx.globalCompositeOperation==='source-over';
    if(charging && pose.type==='blinker'){
      var r=w*(.115+.15*pose.charge);
      casterGleam(ctx,-.395*w,-.60*h,r,pose.charge,false);
      casterGleam(ctx,.42*w,-.51*h,r,pose.charge,false);
    }
    if(rig&&pose.type==='bat'){paintGloomwing(ctx,rig,w,h,pose,isRim);return;}
    if(rig){
      for(var i=0;i<rig.parts.length;i++){
        var part=rig.parts[i],px=(part.pivot[0]-.5)*w,py=(part.pivot[1]-1)*h;
        ctx.save();ctx.translate(px,py);
        ctx.rotate(pose.staff);
        ctx.drawImage(isRim?enemyFrameRim(part.image):part.image,-w/2-px,-h-py,w,h);
        if(charging)casterGleam(ctx,-.402*w-px,-.887*h-py,w*(.11+.16*pose.charge),pose.charge,true);
        ctx.restore();
      }
      img=rig.body;
    }
    var limb=pose.articulated?enemyLimbFrame(img,pose):null;
    if(limb){
      var bank=limb.bank,cut=bank.cut/bank.h,overlap=1/bank.h;
      ctx.drawImage(isRim?enemyFrameRim(limb.image):limb.image,-w/2,-h+cut*h,w,h*bank.rows/bank.h);
      var upper=isRim?enemyFrameRim(img):img;
      ctx.drawImage(upper,0,0,upper.width,upper.height*(cut+overlap),-w/2,-h,w,h*(cut+overlap));
      return;
    }
    ctx.drawImage(isRim?enemyFrameRim(img):img,-w/2,-h,w,h);
  }

  Game.prototype._drawEnemy = function (ctx, e, p, indicator) {
    var base = ENEMY_TYPES[e.type],actor=e;
    e=paintedRaider(this,e);
    var time=e.paintTime===undefined?this.worldT:e.paintTime;
    var pose = this._enemyPose(e,time);
    if(e.type==='warlock'||e.type==='blinker')enemyCasterPose(pose,e);
    if(e.type==='sapper')pose.sapT=e.fleeing?0:e.sapT||0;
    if(HEAVY_GESTURE[e.type])heavyGesture(this,e,pose,time,actor);
    var bob = pose.active ? Math.sin(this.worldT * 9 + e.id * 1.3) * 2 : 0;
    var fy=pose.flight?-gloomwingLift(e,time):eFly(e)?-26:0;
    var dsc = depthScale(p.y);
    var baseW = raiderWidth(e.type)*dsc;
    if(pose.flight)drawGloomwingShadow(this,ctx,p,baseW,pose.flight.air);
    else this._drawEnemyShadow(ctx,p.x,p.y,baseW,eFly(e));
    var sid = 'e_' + e.type;
    var img = ART.images[sid];
    if (img) {
      var face=pose.facing, squash=1;
      var bend=pose.flight||e.type==='looter'||e.type==='scout'?0:pose.gather;
      if (e.flashT > 0 && pose.active) squash += e.flashT * .06;
      var w0 = baseW;
      var hh2 = w0 * (img.height / img.width);
      if(this._enemyShadow&&WALKER_BOOTS[e.type]&&pose.articulated&&Number.isFinite(pose.d)){
        var soles=walkerSteps(pose);
        for(var j=0;j<2;j++)if(soles[j].support){
          var boot=soles[j],shade=Math.min(13,w0*.34);
          ctx.drawImage(this._enemyShadow,p.x+face*boot.x-shade/2,p.y+6+boot.y-shade*.14,shade,shade*.3);
        }
      }
      if(this._enemyShadow&&((e.type==='looter'&&looterPuppet())||(e.type==='scout'&&scoutPuppet()))){
        raiderSteps(pose,w0,hh2);
        for(var foot=0;foot<2;foot++){
          var leg=pose.feet[foot];if(!leg.stance||leg.lift>.001)continue;
          var toe=e.type==='scout'?SCOUT_JOINTS.ankle:LOOTER_JOINTS.ankle;
          var sx=p.x+face*(leg.ankle.x-leg.w*(e.type==='scout'?.042:.13));
          var sy=p.y+6+leg.ankle.y+(1-toe.y)*leg.h;
          var sw=w0*(e.type==='scout'?.34:.42);
          ctx.drawImage(this._enemyShadow,sx-sw/2,sy-sw*.15,sw,sw*.32);
        }
      }
      ctx.save();
      ctx.translate(p.x, p.y + 6 + fy);
      ctx.scale(face * (2 - squash), squash);
      if(bend&&!pose.soles)ctx.rotate(-.091*bend);
      var bodyAlpha = ctx.globalAlpha;
      var rk = 1 + Math.min(.035, 1.12/hh2);
      ctx.globalAlpha = bodyAlpha * 0.5;
      if(pose.feet||pose.soles){
        ctx.save();ctx.scale(rk,rk);paintEnemyArt(ctx,img,w0,hh2,pose,true);ctx.restore();
      }else paintEnemyArt(ctx, img, w0 * rk, hh2 * rk, pose, true);
      ctx.globalAlpha = bodyAlpha;
      paintEnemyArt(ctx, img, w0, hh2, pose);
      var tw2 = torchWarm(p.x, p.y);
      if (tw2 > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = bodyAlpha * 0.30 * tw2;
        paintEnemyArt(ctx, img, w0, hh2, pose);
        ctx.globalAlpha = bodyAlpha;
        ctx.globalCompositeOperation = 'source-over';
      }
      if (e.flashT > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = bodyAlpha * Math.min(0.45, e.flashT * 5);
        paintEnemyArt(ctx, img, w0, hh2, pose);
        ctx.globalAlpha = bodyAlpha;
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    } else {
      var col = ENEMY_COLORS[e.type];
      var r = e.type === 'boss' ? 19 : e.type === 'brute' ? 13 : 9;
      var yy = p.y - r + fy + bob * 0.3;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(p.x, yy, r, r * 1.12, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(p.x + r * 0.3, yy, r * 0.7, r * 0.95, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(p.x - r * 0.3, yy - r * 0.2, r * 0.22, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + r * 0.15, yy - r * 0.2, r * 0.22, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#1c1c1c';
      ctx.beginPath(); ctx.arc(p.x - r * 0.26, yy - r * 0.2, r * 0.1, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + r * 0.19, yy - r * 0.2, r * 0.1, 0, 6.283); ctx.fill();
      if (e.flyer) {
        var wf = pose.active ? Math.sin(this.worldT * 18 + e.id) * 0.6 : 0;
        ctx.fillStyle = 'rgba(160,130,230,0.8)';
        ctx.beginPath(); ctx.ellipse(p.x - r - 4, yy, 7, 3.5 + wf * 3, 0.5, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.ellipse(p.x + r + 4, yy, 7, 3.5 - wf * 3, -0.5, 0, 6.283); ctx.fill();
      }
      if (e.type === 'shield') { ctx.fillStyle = '#c9d2dd'; rr(ctx, p.x - r - 6, yy - 7, 7, 14, 3); ctx.fill(); }
      if (e.type === 'boss') {
        ctx.fillStyle = '#ffd75e';
        ctx.beginPath(); ctx.moveTo(p.x - 10, yy - r - 2); ctx.lineTo(p.x - 6, yy - r - 10); ctx.lineTo(p.x - 2, yy - r - 3); ctx.lineTo(p.x + 2, yy - r - 11); ctx.lineTo(p.x + 6, yy - r - 3); ctx.lineTo(p.x + 10, yy - r - 2); ctx.closePath(); ctx.fill();
      }
    }
    if (indicator) {
      indicator.fy = fy; indicator.baseW = baseW; indicator.spriteH = hh2 || 30;
      if(e.type==='sapper'||e.type==='warlock'){
        var jam=e.type==='sapper';
        var tipX=jam?(pose.tipX===undefined?29:pose.tipX)/512-.5:-.402;
        var tipY=jam?(pose.tipY===undefined?585:pose.tipY)/700-1:-.887;
        indicator.tipX=p.x+tipX*baseW*pose.facing*(img?2-squash:1);
        indicator.tipY=p.y+6+fy+tipY*indicator.spriteH*(img?squash:1);
      }
    }
    if (e.burnT > 0) {
      ctx.fillStyle = 'rgba(255,138,60,0.6)';
      ctx.beginPath(); ctx.arc(p.x + (pose.active ? Math.sin(this.worldT * 20 + e.id) * 3 : 0), p.y - 16 + fy, 3, 0, 6.283); ctx.fill();
    }
    if (e.slowT > 0) {
      var chT = Math.min(1, e.slowT * 2);
      ctx.save();
      ctx.strokeStyle = 'rgba(168,230,255,' + (0.30 * chT).toFixed(3) + ')';
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, 10.5, 4.2, 0, 0, 6.283); ctx.stroke();
      ctx.fillStyle = 'rgba(214,244,255,' + (0.5 * chT).toFixed(3) + ')';
      for (var ic = 0; ic < 3; ic++) {
        var ia = (e.id * 1.7 + ic * 2.1);
        ctx.beginPath();
        ctx.ellipse(p.x + Math.cos(ia) * 12, p.y + 1 + Math.sin(ia) * 4.4,
                    1.5, 1.1, ia, 0, 6.283);
        ctx.fill();
      }
      ctx.restore();
    }
  };

  var WICK_PRESENCE = {
    front:{w:1190,h:1322,parts:[
      {name:'wing',side:1,pivot:[688,586],poly:[[640,580],[713,544],[765,490],[768,357],[859,315],[1008,372],[1171,527],[1188,801],[1124,805],[1082,768],[1025,775],[961,786],[868,789],[817,766],[805,716],[786,699],[779,666],[743,635],[693,611],[651,602]]},
    ]},
    back:{w:565,h:688,parts:[
      {name:'wing',side:-1,pivot:[243,344],poly:[[256,322],[222,319],[199,310],[181,291],[169,259],[157,240],[131,238],[97,257],[54,293],[20,337],[-10,394],[-10,463],[13,444],[23,428],[38,418],[57,420],[75,436],[96,475],[115,447],[133,428],[146,420],[167,420],[189,438],[207,432],[219,414],[238,405],[252,405],[263,382]]},
      {name:'wing',side:1,pivot:[335,344],poly:[[321,321],[357,319],[386,309],[404,283],[415,251],[429,237],[450,240],[480,258],[517,287],[546,319],[575,358],[576,429],[550,423],[532,420],[508,435],[487,459],[477,485],[459,455],[447,438],[427,423],[404,418],[386,418],[367,431],[344,431],[331,410],[319,388]]}
    ]},
  };
  WICK_PRESENCE.breath=WICK_PRESENCE.front;
  var WICK_VITALITY = {
    front:{w:1190,h:1322,crop:[150,0,740,1004],lip:[323,523],
      head:[[193,-8],[864,-8],[864,355],[757,391],[786,454],[716,480],[728,543],[659,578],[593,576],[565,526],[494,543],[405,584],[307,596],[277,526],[201,493]],
      neck:[478,564,76,26],chest:[423,792,75,169],
      eyes:[[497,364,65,54,349,302,45,53],[290,352,29,47,353,309,34,41]]},
    crew:{w:951,h:746,crop:[180,0,518,605],lip:[312,302],
      head:[[230,-8],[627,-8],[627,220],[572,263],[571,315],[496,338],[445,303],[355,347],[288,349],[237,279]],
      neck:[411,335,39,15],chest:[412,469,52,92],
      eyes:[[409,215,36,30,326,181,25,29],[294,208,16,26,328,184,19,23]]},
  };
  WICK_VITALITY.breath=WICK_VITALITY.front;
  function wickTime(g) {
    return g.worldT+((g.state==='menu'||(g.state==='playing'&&!(g.hitstopT>0))) ? (g._acc||0) : 0);
  }
  Game.prototype._wickJaw = function() {
    var breath=(this._breathT||0)/BREATH_BEAT,spit=(this._spitT||0)/SPIT_BEAT;
    if(breath>0){
      if(RM)return 3;
      if(breath>.955||breath<.085)return 1;
      return breath>.875||breath<.19?2:3;
    }
    if(spit>0)return (RM||spit>.36)?3:spit>.15?2:1;
    return 0;
  };
  Game.prototype._wickVitalityPose = function(kind,mode,work) {
    if(RM||kind==='back')return{blink:0,tilt:0,breath:0};
    var t=wickTime(this),cycle=Math.floor(t/5.6),within=t-cycle*5.6;
    var start=1.6+noise01(cycle,0x5749434b)*2.1,elapsed=within-start,blink=0;
    if(elapsed>=0&&elapsed<.21){
      blink=elapsed<.065?elapsed/.065:elapsed<.10?1:1-(elapsed-.10)/.11;
      blink=blink*blink*(3-2*blink);
    }
    var attention=(vnoise(t*.19,0x45594553)-.5)*2;
    var tilt=attention*.021+Math.sin(t*1.7)*.006+(work||0)*.018;
    var breath=Math.sin(t*2.15)*.012;
    if(kind==='breath'){
      var effort=Math.max(clamp((this._breathT||0)/BREATH_BEAT,0,1),clamp((this._spitT||0)/SPIT_BEAT,0,1));
      var brace=Math.sin(effort*Math.PI);
      tilt=.041*brace;blink=0;breath=-.032*brace;
    }else if(mode==='walk'){
      var stride=t*this.hero.spd*(2*Math.PI/36);
      tilt=tilt*.55+.021*Math.sin(2*stride-.48);
      breath+=.013*Math.cos(2*stride);
    }
    return{blink:blink,tilt:tilt,breath:breath};
  };
  Game.prototype._animateWickBody = function(body,kind,pose) {
    var spec=WICK_VITALITY[kind];if(!spec||!body)return;
    var cache=this._wickVitalityCache||(this._wickVitalityCache=new WeakMap()),rig=cache.get(body);
    if(!rig){
      var sx=body.width/spec.w,sy=body.height/spec.h,r=spec.crop;
      var x0=Math.floor(r[0]*sx),y0=Math.floor(r[1]*sy),w=Math.ceil(r[2]*sx),h=Math.ceil(r[3]*sy);
      w=Math.min(w,body.width-x0);h=Math.min(h,body.height-y0);
      function canvas(){var c=document.createElement('canvas');c.width=w;c.height=h;return c;}
      var source=canvas(),sc=source.getContext('2d');sc.drawImage(body,x0,y0,w,h,0,0,w,h);
      var rest=canvas(),rc=rest.getContext('2d');rc.drawImage(source,0,0);
      var faces=WICK_HEADS.get(body),lids=[];
      if(faces){
        sc.save();sc.translate(-x0,-y0);sc.scale(sx,sy);
        wickExpression(sc,faces,kind==='crew',{});sc.restore();
      }else{
      rc.save();rc.scale(sx,sy);rc.translate(-x0/sx,-y0/sy);rc.beginPath();
      spec.head.forEach(function(p,i){if(i)rc.lineTo(p[0],p[1]);else rc.moveTo(p[0],p[1]);});rc.closePath();
      rc.globalCompositeOperation='destination-out';rc.fill();rc.restore();
      lids=spec.eyes.map(function(e){
        var c=document.createElement('canvas');c.width=Math.ceil((e[2]*2+4)*sx);c.height=Math.ceil((e[3]*2+4)*sy);
        var ec=c.getContext('2d');
        ec.drawImage(source,e[4]*sx-x0,e[5]*sy-y0,e[6]*sx,e[7]*sy,0,0,c.width,c.height);
        return{image:c,eye:e};
      });
      }
      rig={faces:faces,source:source,rest:rest,lids:lids,x:x0,y:y0,w:w,h:h,sx:sx,sy:sy,key:null};cache.set(body,rig);
    }
    var key=[pose.blink,pose.tilt,pose.breath,pose.jaw||0,!!pose.field,!!pose.turn,pose.welcome||0].join(':');if(rig.key===key)return;rig.key=key;
    var c=body.getContext('2d'),sx=rig.sx,sy=rig.sy;
    c.save();c.setTransform(1,0,0,1,0,0);c.clearRect(rig.x,rig.y,rig.w,rig.h);
    if(!pose.blink&&!pose.tilt&&!pose.breath&&!pose.jaw&&!pose.field&&!pose.welcome&&!pose.turn){c.drawImage(rig.source,rig.x,rig.y);c.restore();return;}
    c.drawImage(rig.rest,rig.x,rig.y);c.scale(sx,sy);
    if(rig.faces)wickExpression(c,rig.faces,kind==='crew',pose);
    else{
    var lip=spec.lip;
    c.save();c.translate(lip[0],lip[1]);c.rotate(pose.tilt);c.translate(-lip[0],-lip[1]);
    c.beginPath();spec.head.forEach(function(p,i){if(i)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);});c.closePath();c.clip();
    c.drawImage(rig.source,rig.x/sx,rig.y/sy,rig.w/sx,rig.h/sy);
    if(pose.blink>.001)rig.lids.forEach(function(lid){
      var e=lid.eye;
      c.save();c.beginPath();c.ellipse(e[0],e[1],e[2]+3,e[3]+3,-.1,0,Math.PI*2);c.clip();
      var ey=e[1]-e[3]-3+(e[3]*2+6)*pose.blink;
      c.beginPath();c.moveTo(e[0]-e[2]-3,e[1]-e[3]-3);c.lineTo(e[0]+e[2]+3,e[1]-e[3]-3);
      c.lineTo(e[0]+e[2]+3,ey-3);c.quadraticCurveTo(e[0],ey+5,e[0]-e[2]-3,ey-3);c.closePath();c.clip();
      c.drawImage(lid.image,e[0]-e[2]-4,e[1]-e[3]-4,e[2]*2+8,e[3]*2+8);
      var meet=clamp((pose.blink-.7)/.3,0,1);meet=meet*meet*(3-2*meet);
      var crease=(ey-3)*(1-meet)+(e[1]+e[3]*.16)*meet;
      c.strokeStyle='rgba(63,24,13,.81)';c.lineWidth=Math.max(2.3,e[2]*.079);c.lineCap='round';
      c.beginPath();c.moveTo(e[0]-e[2]*.82,crease-2);c.quadraticCurveTo(e[0],crease+5,e[0]+e[2]*.82,crease-2);c.stroke();c.restore();
    });
    c.restore();
    var n=spec.neck;c.save();c.beginPath();c.ellipse(n[0],n[1],n[2],n[3],0,0,Math.PI*2);c.clip();
    c.drawImage(rig.source,rig.x/sx,rig.y/sy,rig.w/sx,rig.h/sy);c.restore();
    }
    var b=spec.chest;c.save();c.beginPath();c.ellipse(b[0],b[1],b[2],b[3],.06,0,Math.PI*2);c.clip();
    c.translate(b[0],b[1]+b[3]);c.scale(1+pose.breath*.3,1+pose.breath);c.translate(-b[0],-b[1]-b[3]);
    c.drawImage(rig.source,rig.x/sx,rig.y/sy,rig.w/sx,rig.h/sy);c.restore();c.restore();
  };
  Game.prototype._wickPresencePose = function(mode,work,side) {
    if(RM)return{wing:0,air:0};
    var t=wickTime(this),quiet=Math.sin(t*1.9)*.013,wing=quiet,air=0;
    if(mode==='crew'){
      var phase=t*1.34*Math.PI*2+.18*Math.sin(t*2.6)+(side?2.2:0);
      var drive=Math.sin(phase)+.14*Math.sin(phase*2);
      var recover=Math.max(0,-Math.cos(phase-.32));
      return {wing:.09+.207*drive, wrist:.365*Math.sin(phase-.92),
        fold:.19+.15*recover*recover, tail:.101*Math.sin(phase-1.72)+.11*Math.sin(t*3.25),
        brace:Math.sin(phase-1.02), air:0};
    }
    if(mode==='walk')wing+=Math.sin(t*this.hero.spd*(2*Math.PI/36)-.65)*.062;
    else if(mode==='attack'){
      var attack=Math.max(clamp((this._breathT||0)/BREATH_BEAT,0,1),clamp((this._spitT||0)/SPIT_BEAT,0,1));
      wing+=Math.sin(attack*Math.PI)*.075;
    }else if(mode==='idle'){
      var cycle=Math.floor(t/8.6),age=t-cycle*8.6-2.2-noise01(cycle,0x47555354)*2.6;
      if(age>0&&age<1.15){var envelope=Math.pow(Math.sin(age/1.15*Math.PI),2),stroke=age*2.1*Math.PI*2;
        wing+=Math.sin(stroke)*envelope*.125;air=Math.max(0,Math.cos(stroke))*envelope*.22;}
    }else if(mode!=='ready')wing+=(work||0)*.28;
    return{wing:wing,air:air};
  };
  Game.prototype._wickPresenceParts = function(img,kind) {
    var spec=WICK_PRESENCE[kind];if(!spec)return null;
    if(!this._wickPresenceCache)this._wickPresenceCache=new WeakMap();
    var found=this._wickPresenceCache.get(img);if(found)return found;
    var w=img.width,h=img.height;
    function layer(){var c=document.createElement('canvas');c.width=w;c.height=h;return c;}
    function path(c,poly){c.beginPath();poly.forEach(function(p,i){var x=p[0]/spec.w*w,y=p[1]/spec.h*h;if(i)c.lineTo(x,y);else c.moveTo(x,y);});c.closePath();}
    var body=layer(),bc=body.getContext('2d');bc.drawImage(img,0,0);
    var parts=spec.parts.map(function(s){
      var mask=layer(),mc=mask.getContext('2d');path(mc,s.poly);mc.fill();
      mc.lineJoin='round';mc.lineWidth=12/spec.w*w;mc.stroke();
      var c=layer(),cx=c.getContext('2d');cx.drawImage(img,0,0);
      cx.globalCompositeOperation='destination-in';cx.drawImage(mask,0,0);cx.globalCompositeOperation='source-over';
      bc.save();bc.globalCompositeOperation='destination-out';bc.drawImage(mask,0,0);bc.restore();
      bc.save();bc.beginPath();bc.ellipse(s.pivot[0]/spec.w*w,s.pivot[1]/spec.h*h,20/spec.w*w,25/spec.h*h,0,0,6.283);bc.clip();bc.drawImage(img,0,0);bc.restore();
      return{image:c,pivot:s.pivot,side:s.side,name:s.name};
    });
    if(kind==='back'){
      bc.save();bc.beginPath();bc.rect(224/spec.w*w,265/spec.h*h,126/spec.w*w,185/spec.h*h);
      bc.rect(150/spec.w*w,0,278/spec.w*w,265/spec.h*h);bc.clip();bc.drawImage(img,0,0);bc.restore();
    }
    found={body:body,parts:parts,w:spec.w,h:spec.h};this._wickPresenceCache.set(img,found);return found;
  };
  Game.prototype._drawWickPresence = function(ctx,presence,hh,hw,pose) {
    if(!presence)return;
    if(presence.crew){
      ctx.save();ctx.translate(-hw/2,-hh);ctx.scale(hw/951,hh/746);
      ctx.beginPath();ctx.rect(-512,-512,1975,1770);
      ctx.moveTo(296,86);ctx.lineTo(500,86);ctx.lineTo(524,311);
      ctx.lineTo(312,311);ctx.lineTo(296,281);ctx.lineTo(296,244);
      ctx.lineTo(304,223);ctx.lineTo(296,188);ctx.closePath();ctx.clip('evenodd');
      for(var i=0;i<presence.parts.length;i++){
        var w=presence.parts[i],far=w.side<0,root=w.pivot;
        ctx.save();ctx.translate(root[0],root[1]);
        ctx.rotate(w.side*((pose.wing||0)+(far ? .025*(pose.wrist||0) : 0)));
        ctx.scale(far?-.74:1,far?1.035:1);
        ctx.translate(-572,-327);
        var wing=w.image,split=657,cut=wing.width*split/951;
        ctx.drawImage(wing,0,0,cut+1,wing.height,0,0,split+951/wing.width,746);
        ctx.translate(split,0);
        var delta=pose.wrist||0;
        ctx.transform(Math.cos(delta)*(1-(pose.fold||0)),Math.sin(delta),0,1,0,0);
        ctx.drawImage(wing,cut,0,wing.width-cut,wing.height,0,0,951-split,746);
        ctx.restore();
      }
      ctx.restore();return;
    }
    if(pose.air>0){
      ctx.save();ctx.lineCap='round';ctx.lineWidth=.65;ctx.strokeStyle='rgba(216,209,188,'+pose.air.toFixed(3)+')';
      for(var j=0;j<presence.parts.length;j++){
        var part=presence.parts[j],side=part.side,ax=(part.pivot[0]/presence.w-.5)*hw+side*hw*.20,ay=(part.pivot[1]/presence.h-1)*hh+hh*.10;
        for(var k=0;k<2;k++){var spread=k*2;ctx.beginPath();ctx.moveTo(ax+side*spread,ay+spread);
          ctx.quadraticCurveTo(ax+side*(6+spread),ay+3+spread,ax+side*(11+spread),ay+1+spread);ctx.stroke();}
      }ctx.restore();
    }
    for(var i=0;i<presence.parts.length;i++){
      var p=presence.parts[i],x=(p.pivot[0]/presence.w-.5)*hw,y=(p.pivot[1]/presence.h-1)*hh;
      ctx.save();ctx.translate(x,y);ctx.rotate(p.side*(pose[p.name]||0));ctx.translate(-x,-y);
      ctx.drawImage(p.image,-hw/2,-hh,hw,hh);ctx.restore();
    }
  };

  var CREW_JOINTS = {
    wing:[[514,307],[550,288],[596,286],[611,248],[633,200],[632,80],[960,80],[960,369],[630,376],[607,370],[575,345],[535,331]],
    tail:[[569,484],[653,478],[652,371],[810,371],[810,651],[625,637],[589,614],[585,530]],
    arm:[[191,319],[267,344],[316,319],[356,340],[350,405],[331,460],[204,461]],
    wrench:[[55,180],[127,190],[126,225],[137,248],[158,247],[172,232],[170,214],[157,199],[170,201],[184,211],[195,224],[201,241],[200,260],[190,281],[175,304],[200,319],[218,322],[238,356],[216,404],[224,442],[246,480],[284,507],[281,610],[100,610],[100,310],[60,294]],
    hand:[[481,398],[523,413],[544,386],[582,378],[605,388],[627,431],[618,453],[581,473],[501,510],[467,498],[437,461],[442,422]]
  };
  Game.prototype._crewPartsFor = function (img, portrait) {
    if (!img || !img.width) return null;
    if (!this._crewParts) this._crewParts = new WeakMap();
    var cached = this._crewParts.get(img); if (cached) return cached;
    var w = Math.min(512,img.width), h = Math.round(w*746/951);
    function layer() {
      var c = document.createElement('canvas');c.width=w;c.height=h;
      return c.getContext('2d');
    }
    function mask(c,points) {
      c.beginPath();
      for (var i=0;i<points.length;i++) {
        var x=points[i][0]*w/951,y=points[i][1]*h/746;
        if(i)c.lineTo(x,y);else c.moveTo(x,y);
      }
      c.closePath();
    }
    function part(points) {
      var c=layer();c.save();mask(c,points);c.clip();c.drawImage(img,0,0,w,h);c.restore();
      return c.canvas;
    }
    var body=layer(),out={body:body.canvas};
    body.drawImage(img,0,0,w,h);
    body.globalCompositeOperation='destination-out';
    [
      [[0,0],[273,0],[275,191],[299,225],[289,253],[294,285],[318,321],[352,340],[343,406],[332,420],[331,459],[277,495],[284,600],[0,600]],
      [[549,302],[589,273],[628,211],[626,55],[960,55],[960,368],[610,368],[592,343]],
      [[599,466],[643,475],[654,368],[860,368],[860,649],[610,650],[602,596],[605,523]],
      [[482,402],[555,405],[602,415],[612,446],[566,475],[495,509],[447,481],[441,430]]
    ].forEach(function(poly){mask(body,poly);body.fill();});
    body.globalCompositeOperation='destination-over';
    function lap(points,x,y,sw,sh,dx,dy,dw,dh){
      body.save();mask(body,points);body.clip();
      body.drawImage(img,x*img.width/951,y*img.height/746,sw*img.width/951,sh*img.height/746,
        dx*w/951,dy*h/746,dw*w/951,dh*h/746);
      body.restore();
    }
    lap([[436,399],[493,399],[501,516],[449,510],[433,451]],391,394,45,127,432,394,80,127);
    lap([[481,373],[552,375],[608,420],[592,461],[486,471]],494,349,86,47,478,370,134,105);
    lap([[519,295],[561,295],[588,332],[605,369],[543,369]],512,284,96,90,512,284,96,90);
    body.globalCompositeOperation='source-over';
    if(portrait){
      body.save();body.globalCompositeOperation='destination-out';
      mask(body,[[240,0],[667,0],[667,264],[619,294],[561,309],[519,320],[470,329],[395,349],[269,351],[239,276]]);
      body.fill();body.restore();
      body.save();body.globalCompositeOperation='destination-over';
      mask(body,[[350,270],[492,240],[528,331],[487,357],[457,381],[369,362]]);
      body.clip();body.drawImage(portrait,403*portrait.width/1190,555*portrait.height/1322,
        222*portrait.width/1190,197*portrait.height/1322,345*w/951,253*h/746,184*w/951,132*h/746);
      body.globalCompositeOperation='source-atop';
      var throat=body.createLinearGradient(0,281*h/746,0,371*h/746);
      throat.addColorStop(0,'rgba(31,11,12,.77)');throat.addColorStop(.6,'rgba(36,14,13,.45)');
      throat.addColorStop(1,'rgba(44,15,9,0)');
      body.fillStyle=throat;body.fillRect(0,0,w,h);
      body.restore();
      var faces=WICK_HEADS.get(portrait);
      if(faces)WICK_HEADS.set(out.body,faces);
      else{
      body.save();body.scale(w/951,h/746);body.translate(312,302);body.scale(.55,.55);body.translate(-323,-523);
      body.beginPath();
      WICK_VITALITY.front.head.forEach(function(p,i){if(i)body.lineTo(p[0],p[1]);else body.moveTo(p[0],p[1]);});
      body.closePath();body.clip();body.drawImage(portrait,0,0,1190,1322);body.restore();
      }
    }
    out.arm=part(CREW_JOINTS.arm);out.wrench=part(CREW_JOINTS.wrench);
    out.tail=part(CREW_JOINTS.tail);out.hand=part(CREW_JOINTS.hand);
    var wing=part(CREW_JOINTS.wing);
    var far=layer();far.drawImage(wing,0,0);far.globalCompositeOperation='source-atop';
    far.fillStyle='rgba(26,16,32,.25)';far.fillRect(0,0,w,h);
    out.presence={crew:true,body:out.body,w:951,h:746,parts:[
      {image:far.canvas,side:-1,pivot:[330,319]},
      {image:wing,side:1,pivot:[572,327]}
    ]};
    this._crewParts.set(img,out);return out;
  };
  function repairPull(tw) {
    return RM || !(tw.jamT>0) ? 0 : .295*Math.sin(tw.jamT*2*Math.PI/ENEMY_TYPES.sapper.sapStun);
  }
  Game.prototype._crewPose = function (tw) {
    if (!tw || this._mannedTid(tw.own) !== tw.tid || (!(tw.own | 0) && this.hero.downT > 0)) return null;
    var time = RM ? 0 : machineTime(this), mode = 'ready', work = 0, pulse = 0;
    if (tw.jamT > 0) {
      mode = 'repair'; work = repairPull(tw);
    } else if (tw.type === 'bellows') {
      var range = lvlRow(tw).range;
      var feeds = this.towers.some(function (other) {
        var dx = other.x - tw.x, dy = other.y - tw.y;
        return !TOWER_TYPES[other.type].support && this._sameSide(other.own, tw.own) && dx * dx + dy * dy <= range * range;
      }, this);
      if (this.waveActive && feeds) { mode = 'pump'; work = RM ? 0 : Math.sin(time * 5.5) * 0.22; }
    } else if (tw.type === 'press') {
      if (this.waveActive) { mode = 'press'; work = RM ? 0 : Math.sin(time * 4) * 0.24; }
    } else {
      var since = tw.shotT === undefined ? 9 : firedAgo(this,tw);
      if (since >= 0 && since < 0.52) {
        mode = 'shot'; pulse = 1 - since / 0.52;
        work = RM ? 0 : Math.sin(since / 0.52 * Math.PI) * 0.32;
      }
    }
    return { mode: mode, work: work, pulse: pulse, moving: !RM && mode !== 'ready',
      wrench: work, hand: -work * 0.65, time: time };
  };
  Game.prototype._crewHardware = function(anchor,pose) {
    var hh=HERO_H*anchor.s,hw=hh*HERO_MAN_ASPECT;
    function point(x,y){return{x:(x/951-.5)*hw,y:(y/746-1)*hh};}
    var near=point(555,730),far=point(330,663),socket=point(223,548);
    var shoulder=point(550,380),rest=point(499,485),angle=pose.hand || 0;
    var dx=rest.x-shoulder.x,dy=rest.y-shoulder.y,co=Math.cos(angle),si=Math.sin(angle);
    return{near:near,far:far,socket:socket,shoulder:shoulder,
      grip:{x:shoulder.x+dx*co-dy*si,y:shoulder.y+dx*si+dy*co},
      lever:{x:rest.x,y:rest.y+8},
      board:anchor.tw && (anchor.tw.type==='perch' || anchor.tw.type==='rotor')};
  };
  Game.prototype._drawCrewFootboard = function(ctx,hardware) {
    var f=hardware.far,n=hardware.near;
    var p=[{x:f.x-5,y:f.y-1.1},{x:n.x+4,y:n.y-1.1},{x:n.x+4.6,y:n.y+2},{x:f.x-4.4,y:f.y+2}];
    function face(points,fill){ctx.fillStyle=fill;ctx.beginPath();points.forEach(function(v,i){if(i)ctx.lineTo(v.x,v.y);else ctx.moveTo(v.x,v.y);});ctx.closePath();ctx.fill();ctx.stroke();}
    ctx.save();ctx.lineJoin='round';ctx.lineWidth=.8;ctx.strokeStyle='#30251b';
    face([p[3],p[2],{x:p[2].x,y:p[2].y+2.1},{x:p[3].x,y:p[3].y+2.1}],'#55402a');
    var wood=ctx.createLinearGradient(p[0].x,p[0].y,p[2].x,p[2].y);wood.addColorStop(0,'#a57d48');wood.addColorStop(.55,'#80603a');wood.addColorStop(1,'#b18a51');
    face(p,wood);ctx.strokeStyle='#d2af6e';ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(p[3].x,p[3].y);ctx.lineTo(p[2].x,p[2].y);ctx.stroke();
    ctx.strokeStyle='#59412a';ctx.lineWidth=.5;
    for(var i=0;i<2;i++){var t=.35+i*.3;ctx.beginPath();ctx.moveTo(p[0].x+2,p[0].y+(p[3].y-p[0].y)*t);ctx.lineTo(p[1].x-2,p[1].y+(p[2].y-p[1].y)*t);ctx.stroke();}
    for(var j=0;j<2;j++){
      var a=j?p[1]:p[0],b=j?p[2]:p[3],inset=j?-1.7:1.7;
      ctx.strokeStyle='#b69a64';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(a.x+inset,a.y+.15);ctx.lineTo(b.x+inset,b.y+1.4);ctx.stroke();
      ctx.fillStyle='#322820';ctx.beginPath();ctx.arc(b.x+inset,b.y+.6,.65,0,6.283);ctx.fill();
      ctx.fillStyle='#e1c184';ctx.beginPath();ctx.arc(b.x+inset-.15,b.y+.35,.28,0,6.283);ctx.fill();
    }
    ctx.restore();
  };
  Game.prototype._crewStationFade = function(tw) {
    if(this._previewMachine||!ART.images.hero_man||(!(tw.own|0)&&this.hero.downT>0))return 0;
    var st=this._crewFlights&&this._crewFlights[tw.own|0];
    if(st && st.owner===this.hero && st.active && st.time===this.worldT){
      if(st.active.station===tw)return st.active.stationFade;
      if(st.active.tw===tw)return 0;
    }
    return this._mannedTid(tw.own)===tw.tid?1:0;
  };
  function drawStationPlate(ctx,img,type,fade,x,y,w,h) {
    ctx.drawImage(fade?crewWorkstation(img,type):img,x,y,w,h);
    if(fade>0 && fade<1){
      ctx.save();ctx.globalAlpha*=1-fade;ctx.drawImage(img,x,y,w,h);ctx.restore();
    }
  }
  Game.prototype._drawCrewMount = function (ctx, tw) {
    var fade=this._crewStationFade(tw);if(!fade)return;
    var a=this._wickAnchor(tw.x,tw.y,tw.tid),hardware=this._crewHardware(a,{hand:0});
    var flip=(TOWER_TYPES[tw.type].mount || {dx:0}).dx>=0?1:-1;
    var oy=a.y+5-a.lift,mx=(tw.x-a.x)*flip,my=tw.y-oy-Math.min(22,a.lift*.5);
    ctx.save();ctx.globalAlpha*=fade;ctx.translate(a.x,oy);ctx.scale(flip,1);ctx.lineCap='round';ctx.lineJoin='round';
    function stay(x,y,board){
      ctx.beginPath();ctx.moveTo(mx,my);if(board)ctx.lineTo(x,y+5);ctx.lineTo(x,y);
      ctx.strokeStyle='#2b2119';ctx.lineWidth=board?3:2.1;ctx.stroke();
      ctx.strokeStyle='#88704a';ctx.lineWidth=board?1.7:.9;ctx.stroke();
      ctx.strokeStyle='#b99b63';ctx.lineWidth=.45;ctx.stroke();
    }
    stay(hardware.near.x,hardware.near.y+1,hardware.board);
    stay(hardware.far.x,hardware.far.y+1,hardware.board);
    stay(hardware.socket.x,hardware.socket.y,false);
    stay(hardware.lever.x,hardware.lever.y+2,false);
    if(hardware.board && this._mannedTid(tw.own)!==tw.tid)this._drawCrewFootboard(ctx,hardware);
    ctx.restore();
  };
  var CREW_STATIONS = new WeakMap();
  function crewWorkstation(img,type) {
    var cached=CREW_STATIONS.get(img);if(cached)return cached;
    var cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;
    var c=cv.getContext('2d'),bow=type==='ballista',w=bow?628:508,h=bow?496:700;
    c.drawImage(img,0,0);c.scale(cv.width/w,cv.height/h);
    c.beginPath();
    if(bow){
      c.moveTo(326,0);c.lineTo(326,278);c.quadraticCurveTo(398,268,445,253);c.lineTo(539,244);
      c.lineTo(555,219);c.lineTo(593,265);c.lineTo(632,270);c.lineTo(632,0);
    }else{
      c.moveTo(0,404);c.lineTo(134,404);c.lineTo(150,465);
      c.lineTo(148,508);c.lineTo(177,549);c.lineTo(120,569);
      c.lineTo(106,623);c.lineTo(0,623);
    }
    c.closePath();c.clip();
    if(bow)c.clearRect(0,0,w,h);
    else{
      var fade=c.createLinearGradient(0,586,0,623);
      fade.addColorStop(0,'#000');fade.addColorStop(1,'rgba(0,0,0,0)');
      c.globalCompositeOperation='destination-out';c.fillStyle=fade;c.fillRect(0,0,w,h);
      c.globalCompositeOperation='destination-over';
    }
    c.save();c.translate(bow?617:521,0);c.scale(-1,1);c.drawImage(img,0,0,w,h);c.restore();
    if(bow){
      c.beginPath();c.ellipse(307,164,246,110,0,0,Math.PI*2);c.clip();
      c.drawImage(img,107*cv.width/w,112*cv.height/h,105*cv.width/w,113*cv.height/h,326,46,231,232);
    }
    CREW_STATIONS.set(img,cv);return cv;
  }
  function crewFlightShadow(ctx,a) {
    if(!(a.floor>0))return;
    var rise=1+a.lift/64,scale=depthScale(a.y)*rise;
    ctx.save();ctx.translate(a.x+5*rise,a.y+3*rise);ctx.scale(27*scale,10*scale);
    ctx.globalAlpha*=a.floor/rise;
    var shade=ctx.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'rgba(8,4,5,.47)');shade.addColorStop(.55,'rgba(8,4,5,.29)');
    shade.addColorStop(1,'rgba(8,4,5,0)');
    ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  Game.prototype._crewFlight = function(side) {
    var h=this.hero,t=machineTime(this),states=this._crewFlights||(this._crewFlights=[]);
    var st=states[side],w=side?this.rivalWick||{x:keepOf(1).x,y:keepOf(1).y+150}:paintedWick(this);
    if(!w||(!side&&h.downT>0)||!ART.images.hero_man){
      states[side]={};return null;
    }
    var tid=side?this.rivalManTid:h.manTid;
    var tw=tid>=0?this._towerByTid(tid):null;
    var distance=tw?Math.hypot(w.x-tw.x,w.y-tw.y+6):Infinity;
    var fresh=!st||st.owner!==h||t<st.time||t-st.time>.6||RM;
    var transfer=!fresh&&distance<=110&&(st.goal||(st.active&&st.request!==tid));
    if(!side&&!h.manned&&distance>54&&!transfer)tw=null;
    var end=this._wickAnchor(w.x,w.y,tw?tw.tid:-1);
    end.flip=tw?((TOWER_TYPES[tw.type].mount||{dx:0}).dx>=0?1:-1):side?1:-this._heroFacing();
    if(side&&!tw)end.lift=5;
    if(fresh){
      st=states[side]={owner:h,goal:tw,last:end,deck:tw||(st&&st.owner===h?st.deck:null)};
    }
    if(st.goal!==tw){
      var from=st.active||st.last;
      st.hop={from:from,start:t,distance:distance,
        duration:side ? .44 : tw ? .30 : .41,
        approach:!side&&tw&&distance>26&&!h.manned};
      st.goal=tw;
    }
    if(tw && st.fixing===tw && !(tw.jamT>0))st.fixedAt=t;
    if(st.goal!==st.last.tw || !tw || tw.jamT>0)st.fixedAt=null;
    st.fixing=tw && tw.jamT>0 && Math.hypot(w.x-tw.x,w.y-tw.y)<52 ? tw : null;
    st.last=end;st.request=tid;st.time=t;st.active=null;
    if(tw)st.deck=tw;
    else if(st.deck&&Math.hypot(w.x-st.deck.x,w.y-st.deck.y)>42)st.deck=null;
    var hop=st.hop;if(!hop)return null;
    var u=hop.approach?(h.manned?1:1-(distance-1)/(hop.distance-1)):(t-hop.start)/hop.duration;
    if(u>=1){st.hop=null;return null;}
    u=clamp(u,0,1);
    var start=hop.from,e=u*u*(3-2*u),arc=4*u*(1-u);
    var flip=u<.62?start.flip:end.flip;
    var turn=start.flip===end.flip?0:Math.max(0,1-Math.abs(u-.62)*5);
    turn=turn*turn*(3-2*turn);
    var crest=Math.max(start.crest||start.lift+14,end.lift+14);
    var rise=crest-start.lift,drop=crest-end.lift;
    var apex=clamp(rise/(rise+drop),.2,.8);
    var z=u<apex?u/apex:(1-u)/(1-apex);
    var lift=crest-(u<apex?rise:drop)*(1-z*z*(3-2*z));
    var x=start.x+(end.x-start.x)*e,y=start.y+(end.y-start.y)*e;
    var depth=Math.max(y,start.tw?start.tw.y+1:y,tw?tw.y+1:y);
    var carry=(1-arc)*(1-e),air=arc+carry*(start.air||0);
    var floor=start.floor===undefined?(start.tw?0:1):start.floor;
    var bank=arc*clamp((start.x-end.x)*.004,-.20,.20);
    var departing=u<.34,fade=departing?1-u/.34:clamp((u-.39)/.23,0,1);
    var previous=start.station===undefined?start.tw:start.station;
    fade=fade*fade*(3-2*fade);
    if(departing && start.stationFade!==undefined)fade*=start.stationFade;
    st.active={x:x,y:y,lift:lift,crest:crest,stroke:u,s:start.s+(end.s-start.s)*e,tw:tw,
      flip:flip,air:air,turn:Math.max(turn,(start.turn||0)*carry),depth:depth,
      station:departing?previous:tw,stationFade:fade,reach:clamp((u-.72)/.28,0,1),
      pitch:flip*(bank+(start.pitch||0)*start.flip*carry)+.19*turn,
      floor:floor*(1-e)+(tw?0:e)};
    return st.active;
  };
  Game.prototype._drawRepairGlint = function(ctx,side) {
    var st=this._crewFlights&&this._crewFlights[side];
    if(RM||!st||!st.goal||st.fixedAt==null)return;
    var k=(this.worldT-st.fixedAt)/.24;if(k<0||k>=1)return;
    var a=st.last,p=this._crewHardware(a,{hand:0}).socket;
    ctx.save();ctx.translate(a.x+p.x*a.flip,a.y+5-a.lift+p.y);ctx.scale(a.flip,1);
    ctx.lineCap='round';ctx.globalAlpha=1-k*k;
    ctx.fillStyle='#fff5b5';ctx.beginPath();ctx.arc(0,0,3*(1-k),0,Math.PI*2);ctx.fill();
    for(var i=0;i<4;i++){
      var angle=2.6+i*.74,r=(i%2?9:12)*k;
      ctx.strokeStyle=i%2?'#ffe08b':'#fffadd';ctx.lineWidth=1.5-k*.6;
      ctx.beginPath();ctx.moveTo(Math.cos(angle)*r,Math.sin(angle)*r+k*k*5);
      r+=4*(1-k);ctx.lineTo(Math.cos(angle)*r,Math.sin(angle)*r+k*k*5);ctx.stroke();
    }
    ctx.restore();
  };
  function crewTurnWidth(a){return 1-a.turn*.34;}
  Game.prototype._crewFlightMuzzle = function() {
    var state=this._crewFlights&&this._crewFlights[0],a=state&&state.active;
    if(!a||state.owner!==this.hero||this.hero.downT>0||RM||Math.abs(this.worldT-state.time)>.1)return null;
    var look=this._wickLook(-a.flip);
    var hh=HERO_H*a.s,dx=(crewLipX(look!==-a.flip)-475.5)/746*hh*crewTurnWidth(a),dy=(302/746-.64)*hh;
    var co=Math.cos(a.pitch),si=Math.sin(a.pitch);
    return {x:a.x+a.flip*(dx*co-dy*si),y:a.y+5-a.lift-.36*hh+dx*si+dy*co,f:look};
  };
  Game.prototype._drawCrewWick = function (ctx, anchor, side, flight) {
    var tw = anchor.tw, pose = flight ? {mode:'fly',work:0,wrench:-.17*flight.air,hand:-.36*flight.air} : this._crewPose(tw);
    if (!pose || !ART.images.hero_man) return false;
    if(flight && flight.reach>0 && tw && tw.jamT>0){
      var reach=flight.reach*flight.reach*(3-2*flight.reach),pull=repairPull(tw);
      pose.wrench+=(pull-pose.wrench)*reach;
      pose.hand+=(-pull*.65-pose.hand)*reach;
    }
    var coat = side && duelCoat(this.rival);
    var img = side ? this._rivalPlate(ART.images.hero_man, coat) : this._myPlate(ART.images.hero_man);
    var portrait = side ? this._rivalPlate(ART.images.hero_title, coat) : this._myPlate(ART.images.hero_title);
    img=this._fieldWick(img);portrait=this._fieldWick(portrait);
    var parts = this._crewPartsFor(img,portrait); if (!parts) return false;
    var hh = HERO_H * anchor.s, hw = hh * HERO_MAN_ASPECT;
    var flip = flight ? flight.flip : (TOWER_TYPES[tw.type].mount || { dx: 0 }).dx >= 0 ? 1 : -1;
    var originY = anchor.y + 5 - anchor.lift;
    var hardware = !flight && this._crewHardware(anchor,pose);
    ctx.save(); ctx.translate(anchor.x, originY); ctx.scale(flip, 1);
    if(flight){
      ctx.translate(0,-hh*.36);ctx.rotate(flight.pitch);ctx.scale(crewTurnWidth(flight),1);ctx.translate(0,hh*.36);
    }
    function px(x) { return (x / 951 - 0.5) * hw; }
    function py(y) { return (y / 746 - 1) * hh; }
    var socketX = px(223), socketY = py(548);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    function strut(x1, y1, x2, y2) {
      ctx.strokeStyle = '#281f1c'; ctx.lineWidth = 2.1;
      ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
      ctx.strokeStyle = '#8d806a'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
    }
    if(!flight){
      if(hardware.board)this._drawCrewFootboard(ctx,hardware);
      else{
        strut(px(555)-4,py(730),px(555)+4,py(730));
        strut(px(330)-3,py(663),px(330)+3,py(663));
      }
      ctx.fillStyle='rgba(19,9,8,.54)';
      ctx.beginPath();ctx.ellipse(hardware.near.x,hardware.near.y-.3,4.7,1.3,0,0,6.283);
      ctx.ellipse(hardware.far.x,hardware.far.y-.2,4,1.1,0,0,6.283);ctx.fill();
      strut(socketX, socketY+4, socketX, socketY);
      ctx.fillStyle = '#987e50'; ctx.strokeStyle = '#3b281d'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(socketX,socketY,3,0,6.283); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#f0c987'; ctx.lineWidth = 1;
      ctx.beginPath();ctx.moveTo(socketX-1,socketY-1);ctx.lineTo(socketX+1,socketY+1);ctx.stroke();
    }
    function limb(plate, jointX, jointY, angle) {
      var jx=px(jointX), jy=py(jointY);
      ctx.save();ctx.translate(jx,jy);ctx.rotate(angle);ctx.translate(-jx,-jy);
      ctx.drawImage(plate,-hw/2,-hh,hw,hh);ctx.restore();
    }
    var beat=this._wickPresencePose('crew',pose.work,side);
    if(flight){
      var stroke=(flight.stroke||0)*2*Math.PI,air=flight.air;
      beat.wing+=(.08-.39*Math.cos(stroke*1.5)-beat.wing)*air+flight.floor*.16;
      beat.wrist+=(-.4*Math.cos(stroke*1.5-.73)-beat.wrist)*air;
      beat.fold=beat.fold*(1-air)+.28*flight.floor+.11*Math.max(0,Math.sin(stroke));
      beat.tail+=.19*air;
    }
    var face=this._wickVitalityPose('crew',pose.mode,pose.work);
    if(!side){
      face.jaw=this._wickJaw();
      face.turn=(face.jaw>0||!flight)&&this._wickLook(-flip)!==-flip;
      if(!flight&&!RM&&!face.jaw){
        var watch=WICK_LOOKS.get(this.hero);
        if(watch&&watch.post===tw.tid&&watch.f!==-flip){
          var settle=1-enemySmooth(.016,.10,Math.abs(this.worldT-watch.settle));
          face.blink=Math.max(face.blink,settle);
          face.tilt-=settle*.05;
        }
      }
    }
    face.tilt+=(beat.brace||0)*.016-pose.work*.12;
    face.breath-=(beat.brace||0)*.022+Math.abs(pose.work)*.052;
    this._animateWickBody(parts.body,'crew',face);
    this._drawWickPresence(ctx,parts.presence,hh,hw,beat);
    limb(parts.tail,602,551,beat.tail||0);
    var theta=pose.wrench,co=Math.cos(theta),si=Math.sin(theta);
    var ax=px(345),ay=py(384),wx=px(215),wy=py(384);
    var gripDX=(wx-socketX)*(co-1)-(wy-socketY)*si;
    var gripDY=(wx-socketX)*si+(wy-socketY)*(co-1);
    ctx.save();ctx.translate(ax,ay);ctx.transform(1+gripDX/(wx-ax),gripDY/(wx-ax),-si*.28,1,0,0);
    ctx.drawImage(parts.arm,-hw/2-ax,-hh-ay,hw,hh);ctx.restore();
    limb(parts.wrench,223,548,pose.wrench);
    if(flight){
      function piece(x,y,w,h) {
        ctx.drawImage(parts.body,x*parts.body.width/951,y*parts.body.height/746,
          w*parts.body.width/951,h*parts.body.height/746,px(x),py(y),w*hw/951,h*hh/746);
      }
      for(var leg=0;leg<2;leg++){
        var hip=px(leg?551:360),knee=py(601);
        ctx.save();ctx.translate(hip,knee);ctx.rotate(-flight.air*(leg ? .56 : .38));ctx.translate(-hip,-knee);
        piece(leg?452:0,587,leg?499:452,159);ctx.restore();
      }
      piece(0,0,951,611);
      limb(parts.hand,550,380,pose.hand);ctx.restore();return true;
    }
    ctx.drawImage(parts.body,-hw/2,-hh,hw,hh);
    var lever=hardware.lever,grip=hardware.grip;
    ctx.fillStyle='#725934';ctx.strokeStyle='#31241b';ctx.lineWidth=.85;
    ctx.beginPath();ctx.moveTo(lever.x-3,lever.y+1);ctx.lineTo(lever.x+2.5,lever.y-.5);ctx.lineTo(lever.x+3,lever.y+2.5);ctx.lineTo(lever.x-2.5,lever.y+3.5);ctx.closePath();ctx.fill();ctx.stroke();
    strut(lever.x,lever.y+1,grip.x,grip.y+.4);
    ctx.fillStyle='#c2a16a';ctx.beginPath();ctx.arc(lever.x,lever.y+1,1.15,0,6.283);ctx.fill();
    ctx.strokeStyle='#d7b775';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(grip.x-2,grip.y+.1);ctx.lineTo(grip.x+2,grip.y+.1);ctx.stroke();
    limb(parts.hand,550,380,pose.hand);
    var lamp = pose.mode === 'repair' ? '#ec8667' : pose.mode === 'ready' ? '#756148' : '#d9b579';
    ctx.fillStyle=lamp;ctx.beginPath();ctx.arc(socketX,socketY,1.15,0,6.283);ctx.fill();
    ctx.restore();
    return true;
  };

  var FOOT_JOINTS = {
    front: { w:1190,h:1322,parts:[
      {name:'far',joint:[397,1103],seam:1149,poly:[[265,1084],[370,1046],[465,1072],[511,1170],[483,1227],[405,1281],[304,1284],[208,1263],[193,1181]]},
      {name:'near',joint:[652,1135],seam:1175,poly:[[550,1117],[661,1062],[723,1090],[735,1167],[777,1201],[795,1317],[532,1316],[522,1211],[559,1162]]},
      {name:'tool',joint:[310,764],poly:[[21,465],[217,465],[285,552],[273,689],[345,678],[316,824],[287,844],[302,897],[317,932],[307,983],[271,1005],[219,1037],[146,991],[118,903],[63,749],[13,673]]}
    ]},
    back: { w: 565, h: 688, parts: [
      { name: 'near', joint: [368,608], seam: 638, poly: [[326,597],[356,570],[407,578],[412,614],[450,630],[468,665],[455,680],[413,686],[319,686],[318,644]] },
    ] },
  };
  FOOT_JOINTS.breath=FOOT_JOINTS.front;
  Game.prototype._footPose = function () {
    var h = this.hero;
    if (h.manned || h.downT > 0) return null;
    var dx = h.tx - h.x, dy = h.ty - h.y, distance = Math.sqrt(dx * dx + dy * dy);
    var moving = distance > 3;
    var attack = Math.max(Math.min(1, (this._breathT || 0) / BREATH_BEAT),
                          Math.min(1, (this._spitT || 0) / SPIT_BEAT));
    var stride = moving && !RM ? Math.min(1, distance / 12) : 0;
    var phase = RM ? 0 : wickTime(this) * h.spd * (2*Math.PI/36);
    var step=Math.sin(phase)*(this._wickLook(this._heroFacing())*dx<-2?-1:1);
    var reach=1.58+.72*Math.abs(dx)/(distance||1);
    return { field:true, mode: attack > 0 ? 'attack' : moving ? 'walk' : 'idle', moving: moving,
      back: moving && dy < -Math.abs(dx) * 0.7,
      far: step * 0.24 * stride, near: -step * 0.24 * stride,
      farShift: -step * reach * stride, nearShift: step * reach * stride,
      farLift: Math.max(0, Math.cos(phase)) * 0.85 * stride,
      nearLift: Math.max(0, -Math.cos(phase)) * 0.85 * stride,
      tool: RM ? 0 : attack > 0 ? Math.sin(attack * Math.PI) * -0.12 : -step * 0.075 * stride };
  };
  Game.prototype._footPartsFor = function (img, kind) {
    var rig = FOOT_JOINTS[kind];
    if (!rig || !img || !img.width) return null;
    if (!this._footParts) this._footParts = new WeakMap();
    var sourcePlate=img,cached = this._footParts.get(img); if (cached) return cached;
    var scale = Math.min(1, 512 / img.width), w = Math.round(img.width * scale), h = Math.round(img.height * scale);
    function layer() { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
    function mask(c, points) {
      c.beginPath();
      for (var i = 0; i < points.length; i++) {
        var x = points[i][0] / rig.w * w, y = points[i][1] / rig.h * h;
        if (i) c.lineTo(x,y); else c.moveTo(x,y);
      }
      c.closePath();
    }
    var faces=WICK_HEADS.get(img);
    if(faces&&faces.base)img=faces.base;
    var body = layer(), b = body.getContext('2d'); b.drawImage(img,0,0,w,h);
    var out = { body: body, rig: rig };
    rig.parts.forEach(function (part) {
      var cv = layer(), c = cv.getContext('2d'); c.save(); mask(c,part.poly); c.clip(); c.drawImage(img,0,0,w,h); c.restore(); out[part.name] = cv;
      b.save(); b.globalCompositeOperation = 'destination-out';
      if (part.seam) {
        var x=part.joint[0]*w/rig.w,y=part.joint[1]*h/rig.h;
        b.beginPath();b.moveTo(0,y);
        b.ellipse(x,y,42*w/rig.w,(part.seam-part.joint[1])*h/rig.h,0,Math.PI,0,true);
        b.lineTo(w,y);b.lineTo(w,h);b.lineTo(0,h);b.closePath();b.clip();
      }
      mask(b,part.poly); b.fill(); b.restore();
    });
    out.presence=this._wickPresenceParts(body,kind);if(out.presence)out.body=out.presence.body;
    if(faces)WICK_HEADS.set(out.body,faces);
    this._footParts.set(sourcePlate,out); return out;
  };
  Game.prototype._drawFootWick = function (ctx, img, kind, hh, hw, pose) {
    if (!pose || (RM&&!pose.field)) return false;
    var parts = this._footPartsFor(img,kind); if (!parts) return false;
    var rig = parts.rig;
    var face=this._wickVitalityPose(kind,pose.mode,0);
    if(pose.field)face.field=true;
    if(pose.workshop&&!RM){
      var phase=wickTime(this)%6.8;
      face.welcome=enemySmooth(.24,.5,phase)*(1-enemySmooth(1.26,1.66,phase));
      face.tilt-=.036*face.welcome;
    }
    if(kind==='breath')face.jaw=this._wickJaw();
    this._animateWickBody(parts.body,kind,face);
    this._drawWickPresence(ctx,parts.presence,hh,hw,this._wickPresencePose(pose.mode,0));
    for (var i = 0; i < rig.parts.length; i++) {
      var part = rig.parts[i], jx = (part.joint[0] / rig.w - 0.5) * hw, jy = (part.joint[1] / rig.h - 1) * hh;
      ctx.save(); ctx.translate(jx + (pose[part.name + 'Shift'] || 0),jy - (pose[part.name + 'Lift'] || 0));
      ctx.rotate(pose[part.name] || 0); ctx.translate(-jx,-jy);
      ctx.drawImage(parts[part.name],-hw/2,-hh,hw,hh); ctx.restore();
    }
    ctx.drawImage(parts.body,-hw/2,-hh,hw,hh);
    return true;
  };

  function wickFootShadow(ctx,h,kind,pose,flip){
    function shade(x,y,rx,ry,opacity){
      ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
      var g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'rgba(8,4,5,'+opacity+')');
      g.addColorStop(.55,'rgba(8,4,5,'+opacity*.62+')');
      g.addColorStop(1,'rgba(8,4,5,0)');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    function boot(name,x,y){
      var lift=pose[name+'Lift'];
      shade(x+pose[name+'Shift']-pose[name]*6,y,8.3,2.8,.73-lift*.48);
    }
    var s=depthScale(h.y);
    ctx.save();ctx.translate(h.x,h.y);
    shade(5,3,27*s,10*s,.47);
    ctx.scale(flip,1);
    if(kind==='back')boot('near',9,3.7);
    else{boot('far',-10.7,2.1);boot('near',2.6,4.1);}
    ctx.restore();
  }

  Game.prototype._drawHero = function (ctx,flight) {
    var h = paintedWick(this);
    if (h.downT > 0) {
      var dz = 1 - h.downT / CFG.heroDownTime;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = 'rgba(20,12,8,0.8)';
      ctx.beginPath(); ctx.ellipse(h.x, h.y, 20, 8, 0, 0, 6.283); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      for (var sm = 0; sm < 3; sm++) {
        var sp3 = (this.worldT * 0.6 + sm * 0.33) % 1;
        ctx.fillStyle = 'rgba(150,130,120,' + (0.30 * (1 - sp3)).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(h.x + Math.sin(sp3 * 6 + sm) * 7, h.y - 10 - sp3 * 34, 4 + sp3 * 8, 0, 6.283);
        ctx.fill();
      }
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px system-ui, sans-serif';
      inkText(ctx, Math.ceil(h.downT) + 's', h.x, h.y - 34, '#ff9a9a', 4, 1);
      ctx.font = 'bold 9px system-ui, sans-serif';
      inkText(ctx, 'WICK IS DOWN', h.x, h.y - 20, 'rgba(255,170,170,0.85)', 3, 1);
      ctx.strokeStyle = 'rgba(158,245,143,0.75)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(h.x, h.y, 22, -1.5708, -1.5708 + 6.283 * dz); ctx.stroke();
      ctx.textAlign = 'left';
      return;
    }

    var mtw = h.manned ? this._towerByTid(h.manTid) : null;
    var anc = this._heroAnchor();
    var mnt = mtw ? true : null;
    var manX = anc.x, manY = anc.y, manS = anc.s;
    if (h.selected) {
      ctx.strokeStyle = 'rgba(158,245,143,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(h.x, h.y, 26, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(158,245,143,0.08)';
      ctx.beginPath(); ctx.arc(h.x, h.y, h.range, 0, 6.283); ctx.fill();
    }
    var lift = anc.lift;
    var hdx2 = h.tx - h.x, hdy2 = h.ty - h.y;
    var hMoving2 = Math.abs(hdx2) + Math.abs(hdy2) > 3;
    var goingAway = hMoving2 && hdy2 < -Math.abs(hdx2) * 0.7;
    var breathPose=!h.manned&&(this._breathT>0||this._spitT>0);
    var footKind=breathPose?'breath':goingAway&&ART.images.hero_back?'back':'front';
    var himg=h.manned&&ART.images.hero_man ? ART.images.hero_man :
      footKind==='back'?ART.images.hero_back:ART.images.hero_title||ART.images.hero;
    var hflip = -this._wickLook(this._heroFacing()), footPose = this._footPose();
    if (!flight && footPose) wickFootShadow(ctx,h,footKind,footPose,hflip);
    himg = this._fieldWick(this._myPlate(himg));
    var crewDrawn = flight ? this._drawCrewWick(ctx,flight,0,flight) : mtw && this._drawCrewWick(ctx, anc, 0);
    if (himg) {
      var hh0 = HERO_H * manS, hw0 = hh0 * (himg.width / himg.height);
      this._heroFace = -hflip;
      var b = Math.max(0, (this._breathT || 0) / BREATH_BEAT);
      ctx.save();
      if(flight){
        var lip=this._crewFlightMuzzle();
        ctx.translate(lip.x,lip.y);ctx.scale(-lip.f,1);
      }else{
        ctx.translate(manX, manY + 5 - lift);ctx.scale(hflip, 1);
      }
      if (!crewDrawn && (mnt || !ART.images.hero_title || !this._drawFootWick(ctx,himg,footKind,hh0,hw0,footPose))) {
        ctx.drawImage(himg, -hw0 / 2, -hh0, hw0, hh0);
      }
      if (b > 0.01) {
        var mouth=flight?lip:this._muzzle(true);
        var mx=flight?0:(mouth.x-manX)*hflip, my=flight?0:mouth.y-manY-5+lift;
        var open = this._wickJaw()/3;
        ctx.save();
        ctx.translate(mx, my);
        ctx.scale(1, open);
        ctx.fillStyle = 'rgba(255,108,30,.17)';
        ctx.beginPath(); ctx.ellipse(1.25, 1.3, 2.9, 1.45, 0, 0, 6.283); ctx.fill();
        ctx.restore();
        var jb = RM ? .86 : (.09+.91*clamp((.97-b)*10,0,1))*Math.min(1,b*5);
        var jl = RM ? 47 : 25 + 57 * (1 - Math.pow(b,3));
        var jw = RM ? 11 : 4 + 17 * (1 - b*b);
        var JT = [
          { a: -0.30, l: 0.68, w: 0.46, f: 23, c0: '255,166,52', c1: '172,40,10' , al: 0.70 },
          { a:  0.28, l: 0.63, w: 0.43, f: 19, c0: '255,156,44', c1: '164,36,9'  , al: 0.70 },
          { a: -0.10, l: 0.93, w: 0.75, f: 27, c0: '255,194,90', c1: '196,56,14' , al: 0.82 },
          { a:  0.13, l: 1.00, w: 0.78, f: 31, c0: '255,186,78', c1: '190,52,12' , al: 0.80 },
        ];
        var CORE = { a: 0.02, l: 0.36, w: 0.26, f: 37, c0: '255,248,228', c1: '255,186,100', al: 0.46 };
        var fireT=RM?0:wickTime(this);
        function tongue(T2, jp) {
          var fk = 0.85 + 0.15 * Math.sin(fireT * T2.f + jp * 1.7);
          var tl = jl * T2.l * fk, tw2 = jw * T2.w * fk;
          var angle=T2.a+(RM?0:Math.sin(fireT*13+jp)*.035);
          ctx.save();ctx.translate(mx,my);ctx.rotate(-angle);ctx.scale(-1,1);
          var jg = ctx.createLinearGradient(0,0,tl,0);
          var roll=RM?0:Math.sin(fireT*19-jp*2.2);
          var curl=tw2*(roll*.29-.18);
          jg.addColorStop(0, 'rgba(' + T2.c0 + ',' + (T2.al * jb * .12).toFixed(3) + ')');
          jg.addColorStop(Math.min(.16, 4/tl), 'rgba(' + T2.c0 + ',' + (T2.al * jb * .19).toFixed(3) + ')');
          jg.addColorStop(Math.min(.24, 8/tl), 'rgba(' + T2.c0 + ',' + (T2.al * jb).toFixed(3) + ')');
          if(jp<4)jg.addColorStop(.32+.07*roll,'rgba(255,127,30,'+(T2.al*.91*jb).toFixed(3)+')');
          jg.addColorStop(.73, 'rgba(' + T2.c1 + ',' + (T2.al * 0.70 * jb).toFixed(3) + ')');
          jg.addColorStop(1.00, 'rgba(' + T2.c1 + ',0)');
          ctx.fillStyle = jg;
          ctx.beginPath();ctx.moveTo(0,-.72*open);
          ctx.bezierCurveTo(tl*.16,-tw2*.32,tl*.31,-tw2,tl*.47,-tw2*.52);
          ctx.quadraticCurveTo(tl*.56,-tw2*.16,tl*.68,-tw2*.58);
          ctx.bezierCurveTo(tl*.78,-tw2*.19,tl*.89,curl+tw2*.12,tl,curl);
          ctx.quadraticCurveTo(tl*.78,tw2*.18+curl,tl*.66,tw2*.57);
          ctx.quadraticCurveTo(tl*.55,tw2*.19,tl*.43,tw2*.70);
          ctx.bezierCurveTo(tl*.28,tw2*.85,tl*.10,tw2*.22,0,.72*open);
          ctx.quadraticCurveTo(-.6*open,.15,0,-.72*open);
          ctx.closePath();ctx.fill();ctx.restore();
        }
        for (var jp = 0; jp < JT.length; jp++) tongue(JT[jp], jp);
        ctx.globalCompositeOperation = 'lighter';
        tongue(CORE, 4);
        if(!RM){
          for(var j=0;j<12;j++){
            var drift=noise01(j,0x5749434b),p=(drift+(1-b)*1.75)%1;
            var x=mx-7-p*jl*.84,y=my+(j%2?1:-1)*jw*(.2+drift*.68)*p-p*p*6;
            var ember=(1-p)*jb;
            ctx.fillStyle='rgba(255,208,90,'+ember+')';
            ctx.beginPath();ctx.ellipse(x,y,1.3+p*1.7,.55+.4*drift,(my-y)/jl,0,2*Math.PI);ctx.fill();
          }
        }
        var mbx = mx - 13;
        var mb = ctx.createRadialGradient(mbx, my, 0, mbx, my, 11);
        mb.addColorStop(0, 'rgba(255,210,130,' + (0.38 * jb).toFixed(3) + ')');
        mb.addColorStop(1, 'rgba(255,160,60,0)');
        ctx.fillStyle = mb;
        ctx.beginPath(); ctx.arc(mbx, my, 11, 0, 6.283); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    }
    else if (!crewDrawn) {
      var bob = 0;
      ctx.fillStyle = '#d64545';
      ctx.beginPath(); ctx.ellipse(h.x, h.y - 14 + bob, 13, 15, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#ff8a63';
      ctx.beginPath(); ctx.ellipse(h.x, h.y - 10 + bob, 8, 9, 0, 0, 6.283); ctx.fill();
      var wb = Math.sin(this.worldT * 6) * 0.5;
      ctx.fillStyle = '#a83838';
      ctx.beginPath(); ctx.ellipse(h.x - 14, h.y - 20 + bob, 8, 4 + wb * 2, 0.6, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.ellipse(h.x + 14, h.y - 20 + bob, 8, 4 - wb * 2, -0.6, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(h.x - 4, h.y - 20 + bob, 3.2, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.arc(h.x + 4, h.y - 20 + bob, 3.2, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#1c1c1c';
      ctx.beginPath(); ctx.arc(h.x - 3.4, h.y - 20 + bob, 1.5, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.arc(h.x + 4.6, h.y - 20 + bob, 1.5, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#ffcf6a';
      ctx.beginPath(); ctx.moveTo(h.x - 8, h.y - 26 + bob); ctx.lineTo(h.x - 10, h.y - 33 + bob); ctx.lineTo(h.x - 4, h.y - 28 + bob); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(h.x + 8, h.y - 26 + bob); ctx.lineTo(h.x + 10, h.y - 33 + bob); ctx.lineTo(h.x + 4, h.y - 28 + bob); ctx.closePath(); ctx.fill();
    }
    if (h.hp < h.maxHp && !wickHit(this)) {
      var hpf = Math.max(0, h.hp / h.maxHp);
      var at=flight||anc, healthX=at.x, healthY=at.y+5-at.lift-HERO_H*at.s-9;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(healthX - 16, healthY, 32, 4);
      ctx.fillStyle = hpf > 0.5 ? '#9ef58f' : hpf > 0.25 ? '#ffd75e' : '#ff5b5b';
      ctx.fillRect(healthX - 16, healthY, 32 * hpf, 4);
    }
  };

  Game.prototype._drawOverlay3d = function (ctx) {
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      var p = R3D.remap(e.px, e.py, e.flyer && !(e.groundedT > 0) ? 30 : 0);
      if (e.hp < e.maxHp) {
        var w = e.type === 'boss' ? 36 : 20;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(p.x - w / 2, p.y - 46, w, 3.5);
        ctx.fillStyle = e.fleeing ? '#ff7b7b' : '#9ef58f';
        ctx.fillRect(p.x - w / 2, p.y - 46, w * Math.max(0, e.hp / e.maxHp), 3.5);
      }
      if (e.stolen > 0) {
        ctx.fillStyle = '#ffd75e';
        ctx.beginPath(); ctx.arc(p.x, p.y - 54, 5, 0, 6.283); ctx.fill();
        ctx.strokeStyle = '#8a5a1d'; ctx.lineWidth = 1; ctx.stroke();
      }
      if (e.slowT > 0) {
        ctx.fillStyle = 'rgba(140,200,255,0.30)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y - 20, 12, 14, 0, 0, 6.283); ctx.fill();
      }
    }
    var esc = 0;
    for (var q2 = 0; q2 < this.enemies.length; q2++) {
      var c3 = this.enemies[q2];
      if (c3.fleeing && c3.stolen > 0) esc = Math.max(esc, 1 - Math.min(1, c3.d / 220));
    }
    if (esc > 0.02) {
      var pul2 = 0.65 + 0.35 * Math.sin(this.worldT * (4 + 8 * esc));
      ctx.strokeStyle = 'rgba(255,123,123,' + (0.2 + 0.6 * esc * pul2) + ')';
      ctx.lineWidth = 2 + 5 * esc;
      for (var ml = 0; ml < LANES.length; ml++) {
        var m1 = pathPointAt(0, ml), mp3 = R3D.remap(m1.x, m1.y);
        ctx.beginPath(); ctx.ellipse(mp3.x, mp3.y, 40 + 26 * esc, 18 + 12 * esc, 0, 0, 6.283); ctx.stroke();
      }
    }
    if (this.motherReady) {
      var kp2 = R3D.remap(MAP.keep.x, MAP.keep.y - 20);
      var kg = 0.5 + 0.5 * Math.sin(this.worldT * 4);
      ctx.strokeStyle = 'rgba(255,207,106,' + (0.35 + 0.5 * kg) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(kp2.x, kp2.y, 46 + kg * 6, 0, 6.283); ctx.stroke();
    }
  };

  Game.prototype._drawMachineAttack = function (ctx, pa) {
    var t = RM ? 0 : 1 - Math.max(0, pa.life / pa.T);
    var alpha = RM ? .65 : Math.min(1, pa.life / .07), s = pa.s;
    var points = pa.contacts || [];
    ctx.save(); ctx.globalAlpha *= alpha; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (pa.attack === 'bite' && points.length) {
      var dx = points[0].x - pa.x, dy = points[0].y - pa.y;
      var reach = Math.sqrt(dx * dx + dy * dy);
      var retract = t < .34 ? 1 : Math.max(0, (1 - t) / .66);
      var end = reach * retract, gap = 1 - .65 * Math.min(1, t / .30);
      ctx.translate(pa.x, pa.y); ctx.rotate(Math.atan2(dy, dx));
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(end, 0);
      ctx.strokeStyle = '#473421'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = '#c8a060'; ctx.lineWidth = 1.25; ctx.stroke();
      ctx.strokeStyle = '#f0d5a0'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (var link = 1; link < 4; link++) {
        var lx = end * link / 4; ctx.moveTo(lx - 1, -1.2); ctx.lineTo(lx + 1, 1.2);
      }
      ctx.stroke();
      ctx.translate(end, 0); ctx.strokeStyle = '#e6d2a7'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5, -6 * gap); ctx.lineTo(2, -3 * gap); ctx.lineTo(5, -gap);
      ctx.moveTo(-5, 6 * gap); ctx.lineTo(2, 3 * gap); ctx.lineTo(5, gap); ctx.stroke();
    } else if (pa.attack === 'blade') {
      var sweep = t * 1.6 + .1, rx = (23 + t * 3) * s, ry = (9 + t) * s;
      for (var blade = 0; blade < 2; blade++) {
        var start = sweep + blade * Math.PI, endAngle = start + 1.2;
        var glint = ctx.createLinearGradient(pa.x+rx*Math.cos(start),pa.y+ry*Math.sin(start),
          pa.x+rx*Math.cos(endAngle),pa.y+ry*Math.sin(endAngle));
        glint.addColorStop(0,'rgba(152,196,218,0)');glint.addColorStop(.78,'#cce4ec');glint.addColorStop(1,'#fffbe1');
        ctx.fillStyle = glint;
        ctx.beginPath();ctx.ellipse(pa.x,pa.y,rx,ry,0,start,endAngle);
        ctx.ellipse(pa.x,pa.y,rx-2.5*s,ry-1.6*s,0,endAngle,start,true);
        ctx.closePath();ctx.fill();
      }
      ctx.strokeStyle = '#e9efde'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (var i = 0; i < points.length; i++) {
        var cp = points[i], an = Math.atan2(cp.y - pa.y, cp.x - pa.x) + .55;
        var ca = Math.cos(an), sa = Math.sin(an), r = 6 + t * 2;
        ctx.moveTo(cp.x - ca * r - sa * 2, cp.y - sa * r + ca * 2);
        ctx.quadraticCurveTo(cp.x, cp.y, cp.x + ca * r + sa * 2, cp.y + sa * r - ca * 2);
        ctx.moveTo(cp.x - ca * 3 + sa * 3, cp.y - sa * 3 - ca * 3);
        ctx.lineTo(cp.x + ca * 4 + sa * 3, cp.y + sa * 4 - ca * 3);
      }
      ctx.stroke();
    } else if (pa.attack === 'chill') {
      var cr = (6 + t * 3) * s;
      ctx.strokeStyle = '#bef6f3'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y - cr); ctx.lineTo(pa.x + cr * .65, pa.y);
      ctx.lineTo(pa.x, pa.y + cr); ctx.lineTo(pa.x - cr * .65, pa.y); ctx.closePath(); ctx.stroke();
      ctx.strokeStyle = '#abdfeb'; ctx.lineWidth = 1.25; ctx.beginPath();
      for (var c = 0; c < points.length; c++) {
        var fp = points[c], fr = 5 + t;
        for (var spoke = 0; spoke < 3; spoke++) {
          var a = spoke * 1.0472 + .35, cx = Math.cos(a) * fr, cy = Math.sin(a) * fr;
          ctx.moveTo(fp.x - cx, fp.y - cy); ctx.lineTo(fp.x + cx, fp.y + cy);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  function drawBlinkTrace(ctx,p,a){
    if(RM)return;
    var dx=p.x2-p.x1,dy=p.y2-p.y1,len=Math.sqrt(dx*dx+dy*dy);
    if(len<2)return;
    ctx.save();
    ctx.translate(p.x1,p.y1-9);
    ctx.rotate(Math.atan2(dy,dx));
    var u=1-a,end=Math.max(0,len-7),start=end*u*u,span=end-start;
    for(var i=-1;i<=1;i+=2){
      var bend=i*(8+12*u);
      ctx.beginPath();ctx.moveTo(start,0);
      ctx.bezierCurveTo(start+span*.22,bend,end-span*.31,-bend,end,0);
      ctx.bezierCurveTo(end-span*.26,-bend*.52,start+span*.26,bend*.57,start,0);
      ctx.globalAlpha=.56*a;ctx.fillStyle='#a56fff';ctx.fill();
    }
    ctx.globalAlpha=1;
    for(var k=0;k<6;k++){
      var t=(k+.4+.45*u)/6;
      casterGleam(ctx,start+span*t,Math.sin(k*2.3+u)*(3+5*u),k%2?3.4:5.1,a,false);
    }
    ctx.restore();
    ctx.save();ctx.globalAlpha=1;
    casterGleam(ctx,p.x1,p.y1-13,17*a+3,a,false);
    ctx.globalAlpha=a;ctx.strokeStyle='#dcafff';ctx.lineWidth=1.25;
    ctx.beginPath();ctx.ellipse(p.x1,p.y1-12,8*a,14*a+3,.2,1.3+u,5.84-u);ctx.stroke();
    ctx.beginPath();ctx.ellipse(p.x2,p.y2+1,9+11*u,3+4*u,0,.18,3.09);ctx.stroke();
    ctx.restore();
  }
  Game.prototype._drawParticles = function (ctx) {
    for (var i = 0; i < this.particles.length; i++) {
      var pa = this.particles[i];
      var a = Math.max(0, pa.life / pa.T);
      if (pa.kind === 'machineAttack') {
        ctx.globalAlpha = 1;
        this._drawMachineAttack(ctx, pa);
      } else if (pa.kind === 'blink') {
        drawBlinkTrace(ctx,pa,a);
      } else if (pa.kind === 'dot') {
        if (pa.wickLip) a *= Math.min(1, Math.hypot(pa.x-pa.wickLip.x, pa.y-pa.wickLip.y) / 8);
        ctx.globalAlpha = a;
        ctx.fillStyle = pa.c;
        ctx.beginPath(); ctx.arc(pa.x, pa.y, pa.r, 0, 6.283); ctx.fill();
      } else if (pa.kind === 'flash') {
        ctx.globalAlpha = a * 0.4;
        ctx.fillStyle = '#ff9a3c';
        ctx.fillRect(-40, -40, WORLD_W + 80, WORLD_H + 80);
      } else if (pa.kind === 'coin' && !RM) {
        var spin=(1-a)*Math.PI*2.5,r=pa.flow==='earn'?5.6:4.5;
        ctx.save();ctx.globalAlpha=Math.min(1,a*7);
        ctx.translate(pa.cx,pa.cy);ctx.rotate(Math.sin(spin)*.34);
        ctx.scale(.34+.66*Math.abs(Math.cos(spin)),1);
        ctx.fillStyle='#6f3612';ctx.beginPath();ctx.arc(0,.65,r+.9,0,6.283);ctx.fill();
        ctx.fillStyle='#ffda66';ctx.beginPath();ctx.arc(0,0,r,0,6.283);ctx.fill();
        if(pa.flow==='earn')drawCoin(ctx,0,0,r-.6,Save.equipped('coin'));
        else {
          ctx.strokeStyle='#d68926';ctx.lineWidth=.95;
          ctx.beginPath();ctx.arc(0,0,r-1.25,0,6.283);ctx.stroke();
        }
        ctx.strokeStyle='#fff2bd';ctx.lineWidth=1.3;
        ctx.beginPath();ctx.arc(0,0,r-.15,3.42,4.92);ctx.stroke();
        ctx.restore();
      } else if (pa.kind === 'ring') {
        ctx.globalAlpha = a * 0.7;
        ctx.strokeStyle = pa.c; ctx.lineWidth = 2;
        var rr4 = pa.R * (1 - a);
        ctx.beginPath(); ctx.arc(pa.x, pa.y, Math.max(pa.r, rr4), 0, 6.283); ctx.stroke();
      } else if (pa.kind === 'tracer') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = pa.c; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(pa.x1, pa.y1); ctx.lineTo(pa.x2, pa.y2); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  };

  Game.prototype._waveIntel = function (w) {
    w = w === undefined ? this.wave : Math.max(0, w | 0);
    var groups = w < this.totalWaves() ? (this.waveGroups(w) || []) : [];
    var counts = {}, order = [], total = 0;
    for (var i = 0; i < groups.length; i++) {
      var gr = groups[i];
      if (!Object.prototype.hasOwnProperty.call(ENEMY_TYPES, gr.type)) continue;
      if (!counts[gr.type]) { counts[gr.type] = 0; order.push(gr.type); }
      counts[gr.type] += gr.count; total += gr.count;
    }
    function trait(id) {
      var e = ENEMY_TYPES[id];
      if (e.summonAtHalf) return { label: 'BOSS', rank: 1000, color: '#ffb799' };
      if (e.flyer) return { label: 'AIR', rank: 900, color: '#b9ddff' };
      if (e.heals) return { label: 'HEAL', rank: 800, color: '#c3ecb2' };
      if (e.sapR) return { label: 'JAM', rank: 700, color: '#ffc78e' };
      if (e.blink) return { label: 'BLINK', rank: 600, color: '#d6c0ff' };
      if (e.armor) return { label: 'ARMOR', rank: 500, color: '#cad4df' };
      if (e.pavise) return { label: 'SHIELD', rank: 450, color: '#cad4df' };
      if (e.splitInto) return { label: 'SPLIT', rank: 400, color: '#dbc2a5' };
      if (e.spd > ENEMY_TYPES.looter.spd * 1.5) return { label: 'FAST', rank: 200, color: '#ffd486' };
      return { label: 'GROUND', rank: 100, color: '#e9dac2' };
    }
    var roster = order.map(function (id, at) {
      var t = trait(id);
      return { type: id, name: ENEMY_TYPES[id].name, count: counts[id],
        role: t.label, priority: t.rank, color: t.color, order: at };
    }).sort(function (a, b) { return b.priority - a.priority || a.order - b.order; });
    var board = { weapons: 0, air: 0, airDamage: 0, chill: 0, splash: 0, aimed: 0 };
    for (var t = 0; t < this.towers.length; t++) {
      var tw = this.towers[t];
      if (!this._sameSide(tw.own, 0)) continue;
      var tt = TOWER_TYPES[tw.type];
      if (!tt || tt.support) continue;
      board.weapons++;
      if (tt.hitsAir) { board.air++; if (lvlRow(tw).dmg > 0) board.airDamage++; }
      if (tw.type === 'crystal') board.chill++;
      if (tw.type === 'brazier' || tw.type === 'rotor') board.splash++;
      if (tw.type !== 'crystal' && tw.type !== 'rotor') board.aimed++;
    }
    var shelf = this._shelf();
    function available(ids) {
      for (var j = 0; j < ids.length; j++) if (shelf.indexOf(ids[j]) >= 0) return ids[j];
      return null;
    }
    var advice = { key: 'ground', color: '#e9dac2', text: 'Scraplings have no armor. Crossbows are a cheap answer.', recommend: null };
    var choice;
    if (counts.boss) {
      advice = { key: 'boss', color: '#ffb799', text: 'The King steals ' + ENEMY_TYPES.boss.steals + ' coins. Slow him inside your strongest fire.', recommend: board.chill ? null : available(['crystal']) };
    } else if (counts.bat && !board.airDamage) {
      choice = available(['ballista', 'perch', 'rotor', 'crystal']);
      advice = { key: 'air-gap', color: '#b9ddff',
        text: choice ? 'Add a ' + TOWER_TYPES[choice].short.charAt(0) + TOWER_TYPES[choice].short.slice(1).toLowerCase() + ' for flyers. ' + (board.air ? 'Chill needs damage beside it.' : 'Ground-only machines miss.') : 'Flying raiders need an air-capable weapon.', recommend: choice };
    } else if (counts.warlock) {
      choice = available(['ballista', 'perch', 'mimic', 'brazier']);
      advice = { key: 'healer', color: '#c3ecb2', text: board.aimed ? 'Set a weapon to HEXER aim. Stop the healer before it mends the pack.' : 'Greed Hexers heal the pack. Add a weapon with HEXER aim.', recommend: board.aimed ? null : choice };
    } else if (counts.sapper) {
      advice = { key: 'jammer', color: '#ffc78e', text: 'Pry-Hands jam machines. Move Wick beside a jam to repair it faster.', recommend: null };
    } else if (counts.blinker) {
      advice = { key: 'blink', color: '#d6c0ff', text: board.chill ? 'Keep firepower beside your Gemsinger. Chilled Blinkers cannot teleport.' : 'A Gemsinger stops Blinkers teleporting while they are chilled.', recommend: board.chill ? null : available(['crystal']) };
    } else if (counts.brute) {
      advice = { key: 'armor', color: '#cad4df', text: 'Bulwarks block ' + ENEMY_TYPES.brute.armor + ' per hit. Upgrade damage; Gemsinger magic ignores armor.', recommend: board.chill ? null : available(['crystal']) };
    } else if (counts.shield) {
      choice = available(['brazier', 'crystal']);
      advice = { key: 'shield', color: '#cad4df', text: 'Shellback shields halve bolts. ' + (this.mods.breathOff ? 'Magic and splash get through.' : "Magic, splash and Wick's breath get through."), recommend: choice };
    } else if (counts.splitter) {
      advice = { key: 'split', color: '#dbc2a5', text: board.splash ? 'Hogsheads split on defeat. Keep their smaller raiders inside your area damage.' : 'Hogsheads split on defeat. Bring area damage to catch the smaller raiders.', recommend: board.splash ? null : available(['brazier', 'rotor']) };
    } else if (counts.bat) {
      advice = { key: 'air', color: '#b9ddff', text: 'Keep your air weapons covering the road. Ground-only machines miss flyers.', recommend: null };
    } else if (counts.scout) {
      advice = { key: 'fast', color: '#ffd486', text: 'Filchers are fast and take ' + ENEMY_TYPES.scout.steals + ' coins. Cover their return trip as well as the entrance.', recommend: null };
    } else if (!board.weapons) {
      choice = available(['ballista', 'mimic', 'crystal']);
      advice = { key: 'first-build', color: '#ffd486', text: 'Build a defender first. Stone pads cost ' + Math.round((1 - PAD_DISCOUNT) * 100) + '% less.', recommend: choice };
    }
    if (advice.key === 'ground' && shelf.indexOf('ballista') < 0) advice.text = 'Scraplings have no armor. Keep your damage covering both trips.';
    return { wave: w + 1, total: total, perSide: !!this.rivalSide, roster: roster,
      counts: counts, board: board, advice: advice,
      announcement: 'Wave ' + (w + 1) + ': ' + total + (total === 1 ? ' raider' : ' raiders') + (this.rivalSide ? ' per side' : '') + '. ' +
        roster.map(function (e) {
          var noun = e.type === 'boss' ? 'Hoard King' : e.name;
          return e.count + ' ' + noun + (e.count === 1 ? '' : 's');
        }).join(', ') + '. ' + advice.text };
  };

  Game.prototype._jamResponse = function (count) {
    var h=this.hero, best=null, near=Infinity, detail='Auto repair';
    if(h.downT>0)detail='Wick recovering';
    else for(var i=0;i<this.towers.length;i++){
      var t=this.towers[i];
      if((t.own|0)!==0 || !(t.jamT>0))continue;
      var d=Math.hypot(t.x-h.x,t.y-h.y);
      if(d<52 || h.manTid===t.tid){
        detail=d<52?'Wick repairing':'Wick on the way';
        best=null;break;
      }
      if(d<near && d-46 < h.spd*(t.jamT-2/CFG.stepHz)){best=t;near=d;}
    }
    if(best){
      var short=TOWER_TYPES[best.type].short;
      var name=short.charAt(0)+short.slice(1).toLowerCase();
      detail=count===1?name+' jam':count+' jams · '+name;
    }
    return {target:best,detail:detail, line:best?'SEND WICK':count+' jammed'};
  };

  Game.prototype._interceptPlan = function () {
    var h=this.hero;
    if(this.isRival || !this.waveActive || this.state!=='playing' || this.menu ||
       this.shopPick>=0 || this.shopOpen || this._buildDrag || h.downT>0 || !(h.hp>0) || !(h.spd>0))return null;
    var plan=null, reach=CFG.tollRange, stride=12;
    for(var i=0;i<this.enemies.length;i++){
      var e=this.enemies[i];
      if(!e.fleeing || !(e.stolen>0) || !(e.hp>0) || !this._sameSide(e.ln,0))continue;
      var gap=Math.hypot(e.px-h.x,e.py-h.y);
      if(gap<=reach)return {detail:'In reach'};
      if(plan || !(e.spd>0) || !(e.d>0 && e.d<=laneLen(e.ln)))continue;
      var pace=e.spd*(e.auraF||1)*(this.mods.fleeMul||1)*
        Math.max(CFG.fleeMin,CFG.fleeBase-CFG.fleeWeight*e.stolen);
      var hold=Math.max(0,e.grabT||0);
      var skip=Math.max(2,(gap-h.spd*hold)*pace/(h.spd+pace));
      var stop=Math.max(stride,pace*(e.tollT||0)+2);
      for(var d=Math.floor((e.d-skip)/stride)*stride;d>=stop;d-=stride){
        var at=pathPointAt(d,e.ln), walk=Math.hypot(at.x-h.x,at.y-h.y);
        if(walk/h.spd+2/CFG.stepHz>hold+(e.d-d)/pace)continue;
        if(at.x<20 || at.x>WORLD_W-20 || at.y<120 || at.y>FLOOR.bottom ||
           (this.rivalSide && sideAt(at.x,at.y)!==0))continue;
        var pad=0;
        for(;pad<MAP.pads.length;pad++)if(Math.hypot(MAP.pads[pad].x-at.x,MAP.pads[pad].y-at.y)<40)break;
        if(pad<MAP.pads.length)continue;
        if(h.manTid<0 && Math.hypot(h.tx-at.x,h.ty-at.y)<stride){
          plan={detail:Math.hypot(h.tx-h.x,h.ty-h.y)>2?'On the way':'In position'};
        }else plan={target:e,point:at,detail:'Intercept'};
        break;
      }
    }
    return plan;
  };

  Game.prototype._battleIntel = function () {
    var onRoad = 0, incoming = 0, carriers = 0, coins = 0, inBreath = 0, jammed = 0;
    var h = this.hero;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.hp <= 0 || !this._sameSide(e.ln, 0)) continue;
      onRoad++;
      if (e.fleeing && e.stolen > 0) { carriers++; coins += e.stolen; }
      var dx = e.px - h.x, dy = e.py - h.y;
      if (dx * dx + dy * dy <= h.range * h.range) inBreath++;
    }
    for (var s = 0; s < this.spawnQueue.length; s++) if (this._sameSide(this.spawnQueue[s].ln, 0)) incoming++;
    for (var t = 0; t < this.towers.length; t++) if (this._sameSide(this.towers[t].own, 0) && this.towers[t].jamT > 0) jammed++;
    var breathReady = h.downT <= 0 && h.breathCd <= 0 && !this.mods.breathOff;
    var label = onRoad + ' on the road' + (incoming ? '  ·  ' + incoming + ' incoming' : '  ·  last group');
    var detail = '', color = '#e9dac2', key = 'progress', repair = null, intercept = null;
    if (coins > 0) {
      key = 'recover'; color = '#ffd486';
      label = coins + (coins === 1 ? ' COIN' : ' COINS') + ' CAN STILL BE SAVED';
      intercept=this._interceptPlan();
      if(intercept)detail=intercept.target?'Intercept sends Wick ahead of a fleeing carrier.':
        intercept.detail==='On the way'?'Wick is on the way.':intercept.detail==='In reach'?'The carrier is within reach.':'Wick is in position.';
      else detail = h.downT>0 ? 'Defeat the carrier while Wick recovers.' : 'Move Wick beside a fleeing carrier to shake coins loose.';
    } else if (jammed > 0) {
      key = 'jammed'; color = '#ffc78e';
      label = jammed + (jammed === 1 ? ' MACHINE JAMMED' : ' MACHINES JAMMED');
      repair = this._jamResponse(jammed);
      detail = repair.target ? 'Send Wick to crew and repair '+TOWER_TYPES[repair.target.type].name+'.' : repair.detail+'.';
    } else if (breathReady && inBreath >= 3) {
      key = 'breath'; color = '#ffcf98';
      label = inBreath + ' RAIDERS IN BREATH RANGE';
      detail = "Wick's breath is ready.";
    }
    return { active: this.waveActive, onRoad: onRoad, incoming: incoming,
      remaining: onRoad + incoming, carriers: carriers, coinsAtRisk: coins,
      jammed: jammed, inBreath: inBreath, breathReady: breathReady,
      key: key, label: label, detail: detail, color: color, repair: repair, intercept: intercept };
  };

  Game.prototype._drawWaveIntel = function (ctx, rect) {
    var intel = this._waveIntel(), x = rect.x, y = rect.y, w = rect.w, h = rect.h || 88;
    if (!intel.total) return null;
    ctx.save();
    uiPanel(ctx, x, y, w, h, 12);
    ctx.beginPath(); rr(ctx, x + 2, y + 2, w - 4, h - 4, 10); ctx.clip();
    ctx.fillStyle = intel.advice.color;
    ctx.fillRect(x + 1, y + 14, 3, h - 28);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.fillStyle = '#d7c4a1';
    ctx.fillText('SCOUT REPORT · WAVE ' + intel.wave, x + 13, y + 18);
    ctx.textAlign = 'right'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillStyle = '#fff0cf';
    ctx.fillText(intel.total + (intel.perSide ? ' / SIDE' : ' RAIDERS'), x + w - 12, y + 18);
    var maxCells = Math.max(1, Math.min(4, Math.floor((w - 24) / 80)));
    var cells = intel.roster.slice(0, maxCells);
    if (intel.roster.length > maxCells) {
      cells = intel.roster.slice(0, maxCells - 1);
      var other = intel.roster.slice(maxCells - 1);
      cells.push({ type: null, count: other.reduce(function (n, e) { return n + e.count; }, 0),
        role: 'MORE', color: '#d7c4a1' });
    }
    var cw = (w - 24) / cells.length;
    ctx.textAlign = 'left';
    for (var c = 0; c < cells.length; c++) {
      var cell = cells[c], cx = x + 12 + c * cw;
      var img = cell.type && ART.images['e_' + cell.type];
      if (img) {
        var ih = Math.min(25, 22 * img.height / img.width), iw = ih * img.width / img.height;
        ctx.drawImage(img, cx + 1, y + 24, iw, ih);
      }
      ctx.fillStyle = cell.color; ctx.font = 'bold 12px system-ui, sans-serif';
      var cellText = cell.count + ' ' + cell.role;
      var cellMax = cw - (img ? 27 : 2);
      var namedText = cell.name ? cell.count + ' × ' + cell.name : '';
      if (cells.length <= 2 && namedText && ctx.measureText(namedText).width <= cellMax) cellText = namedText;
      if (ctx.measureText(cellText).width > cellMax) {
        var shortRole = { GROUND: 'GND', SHIELD: 'SHLD', ARMOR: 'ARM', BLINK: 'BLNK', SPLIT: 'SPLT' };
        cellText = cell.count + ' ' + (shortRole[cell.role] || cell.role);
      }
      ctx.fillText(cellText, cx + (img ? 26 : 1), y + 42);
    }
    ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = '#f1e6d2';
    var words = intel.advice.text.split(' '), lines = [], line = '';
    for (var wi = 0; wi < words.length; wi++) {
      var next = line ? line + ' ' + words[wi] : words[wi];
      if (line && ctx.measureText(next).width > w - 26) { lines.push(line); line = words[wi]; }
      else line = next;
    }
    if (line) lines.push(line);
    if (lines.length > 2) {
      lines[1] = lines.slice(1).join(' ');
      while (lines[1].length && ctx.measureText(lines[1] + '…').width > w - 26) lines[1] = lines[1].slice(0, -1);
      lines[1] += '…'; lines.length = 2;
    }
    for (var li = 0; li < lines.length; li++) ctx.fillText(lines[li], x + 13, y + 64 + li * 16);
    ctx.restore();
    return { intel: intel, cells: cells, lines: lines, rect: { x: x, y: y, w: w, h: h } };
  };

  Game.prototype._heroOrder = function () {
    var h=this.hero;
    if (this.isRival || (this.state!=='playing'&&this.state!=='paused') || h.downT>0 || h.manned) return null;
    var tw=h.manTid>=0?this._towerByTid(h.manTid):null;
    var x=tw?tw.x:h.tx, y=tw?tw.y-6:h.ty, dx=x-h.x, dy=y-h.y;
    if (!tw && dx*dx+dy*dy<=9) return null;
    return {kind:tw?'crew':'move',x:x,y:y,fromX:h.x,fromY:h.y,tid:tw?tw.tid:-1,
      label:tw?'Wick → '+TOWER_TYPES[tw.type].short:'',tower:tw};
  };
  var WICK_GOALS=new WeakMap();
  Game.prototype._drawWickGoal=function(ctx,order,u){
    var h=this.hero,t=this.worldT,goal=WICK_GOALS.get(h);
    if(this.isRival||h.downT>0||h.manned||h.manTid>=0||(this.state!=='playing'&&this.state!=='paused')){
      if(goal)WICK_GOALS.delete(h);
      return;
    }
    if(order){
      if(!goal||goal.x!==order.x||goal.y!==order.y||goal.landed!==null||t<goal.at){
        goal={x:order.x,y:order.y,at:t,landed:null};
        WICK_GOALS.set(h,goal);
      }
    }else{
      if(!goal)return;
      if(goal.x!==h.tx||goal.y!==h.ty||t<goal.at){WICK_GOALS.delete(h);return;}
      if(goal.landed===null&&Math.hypot(h.tx-h.x,h.ty-h.y)<=2)goal.landed=t;
      if(goal.landed!==null&&t-goal.landed>=.32){WICK_GOALS.delete(h);return;}
    }
    if(this._buildDrag||this.shopPick>=0||this.shopOpen||this.menu)return;
    var p=this._uiAnchor(h),b=this._uiAnchor(goal);
    var dx=(p.x-b.x)/u,dy=(p.y-b.y)/u,d=Math.hypot(dx,dy);
    var landed=goal.landed!==null,age=landed?(t-goal.landed)/.32:0;
    var close=1-clamp((d-5)/23,0,1),tap=1-clamp((t-goal.at)/.19,0,1);
    ctx.save();ctx.translate(b.x,b.y);ctx.scale(u,u);
    ctx.lineCap='round';ctx.lineJoin='round';
    if(d>34){
      ctx.beginPath();
      for(var i=19;i<d-14;i+=10){
        ctx.moveTo(dx*i/d,dy*i/d);ctx.lineTo(dx*(i+2.4)/d,dy*(i+2.4)/d);
      }
      ctx.lineWidth=3.2;ctx.strokeStyle='rgba(31,16,12,.64)';ctx.stroke();
      ctx.lineWidth=1.5;ctx.strokeStyle='rgba(255,217,135,.88)';ctx.stroke();
    }
    var reach=RM?17:12+close*11+tap*tap*6+(landed?5*age:0);
    if(landed)ctx.globalAlpha*=1-age*age;
    ctx.beginPath();
    for(var side=-1;side<=1;side+=2){
      ctx.moveTo(side*(reach-5),-5);ctx.lineTo(side*reach,0);ctx.lineTo(side*(reach-5),5);
    }
    ctx.lineWidth=4.5;ctx.strokeStyle='#381d12';ctx.stroke();
    ctx.lineWidth=2.25;ctx.strokeStyle=landed?'#fff3b7':'#ffc25d';ctx.stroke();
    if(!landed&&close<1){
      ctx.globalAlpha*=1-close;
      ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(5,0);ctx.lineTo(0,5);ctx.lineTo(-5,0);ctx.closePath();
      ctx.lineWidth=2.8;ctx.strokeStyle='#422314';ctx.stroke();
      ctx.fillStyle='#ff9e37';ctx.fill();
      ctx.beginPath();ctx.moveTo(-5,0);ctx.lineTo(0,-5);ctx.lineTo(5,0);ctx.closePath();ctx.fillStyle='#fff0ac';ctx.fill();
      ctx.lineWidth=1;ctx.strokeStyle='#ffe4a0';ctx.stroke();
    }
    ctx.restore();
  };
  var WICK_CASTS=new WeakMap();
  Game.prototype._drawWickBreathGround=function(ctx){
    if(!(this._breathT>0))return;
    var cast=WICK_CASTS.get(this.hero);if(!cast)return;
    var x=cast.x,y=cast.y,r=cast.r,t=1-this._breathT/BREATH_BEAT;
    var heat=clamp((.92-t)/.68,0,1);
    if(!heat)return;
    var u=1/this.view.scale,age=RM ? .18 : t;
    ctx.save();ctx.globalAlpha*=heat;
    var glow=ctx.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,'rgba(236,67,10,.045)');
    glow.addColorStop(.69,'rgba(246,76,11,.1)');
    glow.addColorStop(.88,'rgba(239,80,10,.2)');
    glow.addColorStop(.96,'rgba(255,146,24,.35)');
    glow.addColorStop(1,'rgba(255,183,69,.43)');
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=glow;ctx.fill();
    ctx.strokeStyle='rgba(129,47,18,.54)';ctx.lineWidth=3*u;ctx.stroke();
    ctx.strokeStyle='#ffad4e';ctx.lineWidth=1.25*u;ctx.stroke();
    for(var i=0;i<15;i++){
      var phase=noise01(i,0x44524147),a=(i+phase*.61)*(Math.PI*2/15);
      var h=(3+phase*9)*(1+.20*Math.sin(age*13+i)),w=6+noise01(i,71)*8;
      ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.translate(r,0);
      ctx.beginPath();ctx.moveTo(-1,w);
      ctx.quadraticCurveTo(-h*.14,w*.22,-h*.61,w*.03);
      ctx.bezierCurveTo(-h*.34,-w*.1,-h*.79,-w*.54,-h,-w*.75);
      ctx.quadraticCurveTo(-h*.28,-w*.56,-h*.3,-w*.17);
      ctx.quadraticCurveTo(-h*.22,-w*.4,-h*.27,-w*.6);
      ctx.quadraticCurveTo(-1,-w*.32,-.5,0);ctx.closePath();
      ctx.fillStyle='rgba(255,117,21,.64)';ctx.fill();
      ctx.beginPath();ctx.moveTo(-1,w*.66);
      ctx.quadraticCurveTo(-1,w*.18,-h*.54,-w*.34);
      ctx.quadraticCurveTo(-.7,-w*.08,-.5,-w*.38);
      ctx.quadraticCurveTo(0,0,-1,w*.66);ctx.fillStyle='rgba(255,215,99,.87)';ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };

  Game.prototype._drawWorldHints = function (ctx) {
    this._drawWickBreathGround(ctx);
    var order=this._heroOrder(),u=1/this.view.scale;
    ctx.save();
    this._drawWickGoal(ctx,order,u);
    if(order&&order.kind==='crew'){
      var a=this._uiAnchor({x:order.fromX,y:order.fromY}),b=this._uiAnchor(order);
      var dx=b.x-a.x,dy=b.y-a.y,d=Math.sqrt(dx*dx+dy*dy);
      if(d>18*u){
        ctx.strokeStyle='rgba(231,201,145,.34)';ctx.lineWidth=1.2*u;ctx.setLineDash([3*u,7*u]);
        ctx.beginPath();ctx.moveTo(a.x+dx/d*10*u,a.y+dy/d*10*u);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);
      }
      ctx.strokeStyle='#eed19a';ctx.lineWidth=1.6*u;ctx.lineJoin='round';
      for(var i=0;i<4;i++){
        var sx=i%2?1:-1,sy=i<2?-1:1;
        ctx.beginPath();ctx.moveTo(b.x+sx*4*u,b.y+sy*6*u);ctx.lineTo(b.x+sx*9*u,b.y+sy*6*u);ctx.lineTo(b.x+sx*9*u,b.y+sy*2*u);ctx.stroke();
      }
      ctx.fillStyle='#eed19a';ctx.beginPath();ctx.arc(b.x,b.y,1.6*u,0,6.283);ctx.fill();
    }
    var hint=this.placeHint;
    if(this.shopPick>=0&&hint&&!hint.ok&&this.worldT-hint.at<.8){
      var p=this._uiAnchor(hint);ctx.strokeStyle='#efab94';ctx.lineWidth=2*u;
      ctx.beginPath();ctx.moveTo(p.x-5*u,p.y-5*u);ctx.lineTo(p.x+5*u,p.y+5*u);ctx.moveTo(p.x+5*u,p.y-5*u);ctx.lineTo(p.x-5*u,p.y+5*u);ctx.stroke();
    }
    ctx.restore();
  };
  Game.prototype._feedbackObstacles = function () {
    var v=this.view,H=this._hudGeom(),out=[];
    function add(x,y,w,h){out.push({x:x-v.ox,y:y-v.oy,w:w,h:h});}
    add(H.barX,H.topY,H.barW,H.barH);
    if(this.rival || this.mode==='friends')add(H.barX,H.topY+H.barH+4,H.barW,26);
    if(this.trial)add(H.barX,H.topY+H.barH,H.barW,18);
    var tags=this._carrierTags,L=this._ledger;
    if(tags && L) for(var i=0;i<tags.length;i++){
      var tag=tags[i],point=this._uiAnchor({x:tag.tagX,y:tag.tagY});
      out.push({x:point.x-L.w/2,y:point.y-L.h,w:L.w,h:L.h+6});
    }
    if(this.floats.length&&this._draws){
      for(var j=0;j<this._draws.length;j++){
        var body=this._draws[j];
        if(body.kind==='tower'&&body.ref.jamT>0){
          var pad=this._uiAnchor(body.ref);
          out.push({x:pad.x-26,y:pad.y-60,w:52,h:84});
        }
        if(body.kind!=='enemy'||body.ref.hp<=0)continue;
        var foe=body.ref;
        if(!foe.grabT && !foe.shieldBroken && !foe.summoned && foe.type!=='boss' &&
           !(foe.type==='sapper'&&foe.sapT>1.6))continue;
        var anchor=this._uiAnchor({x:body.px,y:body.py+body.fy});
        out.push({x:anchor.x-body.baseW/2,y:anchor.y-body.spriteH-8,w:body.baseW,h:body.spriteH+14});
      }
    }
    if(this.menu){var tw=this._machineMenuTower();if(tw)out=out.concat(this._machineMenuGeom(tw).panels);return out;}
    if(H.commandRow)add(H.commandRow.x,H.commandRow.y,H.commandRow.w,H.commandRow.h);
    if(this._buildDrag){
      var quoteY=this._buildQuoteY(H);
      add(H.barX,quoteY,H.barW,48/v.scale);
    }else if(this.shopPick<0){
      if(!this.waveActive||!this.mods.breathOff)add(H.breathRect.x,H.breathRect.y,H.breathRect.w,H.breathRect.h);
      add(H.startRect.x,H.startRect.y,H.startRect.w,H.startRect.h);
    }
    if(!this._buildDrag&&this.shopPick>=0)add(H.buildInfo.x,H.buildInfo.y,H.buildInfo.w,H.buildInfo.h);
    else if(this.shopOpen)add(H.barX,H.infoY,H.barW,88);
    else if(this._enemyIntroVisible()){var ic2=H.introCard;add(ic2.x,ic2.y,ic2.w,ic2.h);}
    return out;
  };
  Game.prototype._feedbackLayout = function (ctx) {
    if(this.isRival||(this.state!=='playing'&&this.state!=='paused'))return [];
    var v=this.view,u=1/v.scale,font=(v.cw<=340?11:12)*u,rows=[],groups=[],obstacles=this._feedbackObstacles();
    var left=-v.ox+10*u,right=-v.ox+v.w-10*u,top=-v.oy+(v.safeT||0)+8*u,bottom=-v.oy+v.h-(v.safeB||0)-10*u;
    ctx.save();ctx.font='650 '+font+'px system-ui, sans-serif';
    var order=this._heroOrder();
    if(order&&order.kind==='crew'){
      var tw=order.tower,img=ART.images['t_'+tw.type],w=54*(1+tw.level*.12),h=img?w*img.height/img.width:80;
      var mount=this._wickAnchor(tw.x,tw.y,tw.tid);
      var clearance=HERO_H+mount.lift+22;
      groups.push({x:tw.x,y:tw.y-Math.max(h,clearance)-12*u,txt:order.label,c:'#eac583',t:1,notice:true,count:1});
    }
    for(var i=this.floats.length-1;i>=0;i--){
      var fl=this.floats[i];if(fl.t<=0)continue;
      if(fl.placement&&fl.placement!==this.placeHint)continue;
      var same=null;
      for(var j=0;j<groups.length;j++)if(groups[j].txt===fl.txt&&Math.abs(groups[j].x-fl.x)<64&&Math.abs(groups[j].y-fl.y)<64){same=groups[j];break;}
      if(same){same.count++;same.t=Math.max(same.t,fl.t);continue;}
      var fy=fl.y;
      if(fl.txt==='Wick on duty'&&this.hero.manned){
        var seat=this._heroAnchor();
        fy=Math.min(fy,seat.y-seat.lift-HERO_H*seat.s-15*u);
      }
      groups.push({x:fl.x,y:fy,txt:fl.txt,c:fl.c,t:fl.t,notice:!!fl.notice,count:1});
    }
    if(groups.length&&this.hero){
      var flight=this._crewFlights&&this._crewFlights[0];
      var wick=(flight&&flight.owner===this.hero&&flight.active)||this._heroAnchor();
      var feet=this._uiAnchor(wick);
      obstacles.push({x:feet.x-30,y:feet.y-wick.lift-HERO_H*wick.s-4,w:60,h:HERO_H*wick.s+8});
    }
    groups.sort(function(a,b){return Number(b.notice)-Number(a.notice);});
    function overlaps(a,b){return a.x<b.x+b.w+3*u&&a.x+a.w+3*u>b.x&&a.y<b.y+b.h+3*u&&a.y+a.h+3*u>b.y;}
    for(var g=0;g<groups.length&&rows.length<8;g++){
      var item=groups[g],point=this._uiAnchor(item),text=item.txt+(item.count>1?' ×'+item.count:'');
      text=fitText(ctx,text,Math.min(292*u,right-left)-18*u);
      var w=Math.min(right-left,ctx.measureText(text).width+18*u),h=22*u;
      var x=clamp(point.x-w/2,left,right-w),y=clamp(point.y-h+5*u,top,bottom-h),found=null;
      for(var k=0;k<24&&!found;k++){
        var shift=k===0?0:Math.ceil(k/2)*(h+4*u)*(k%2?-1:1);
        var r={x:x,y:y+shift,w:w,h:h};if(r.y<top||r.y+r.h>bottom)continue;
        if(obstacles.some(function(o){return overlaps(r,o);})||rows.some(function(o){return overlaps(r,o);}))continue;
        found=r;
      }
      if(found){found.text=text;found.color=item.c;found.alpha=Math.min(1,item.t);found.notice=item.notice;found.font=font;rows.push(found);}
    }
    ctx.restore();return rows;
  };
  Game.prototype._drawFeedback = function (ctx) {
    var rows=this._feedbackLayout(ctx),u=1/this.view.scale;ctx.save();
    rows.forEach(function(r){
      ctx.globalAlpha=r.alpha;ctx.font='650 '+r.font+'px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';
      if(r.notice){
        ctx.fillStyle='rgba(29,25,24,.94)';rr(ctx,r.x,r.y,r.w,r.h,6*u);ctx.fill();
        ctx.strokeStyle='#806644';ctx.lineWidth=u;rr(ctx,r.x,r.y,r.w,r.h,6*u);ctx.stroke();
        ctx.fillStyle=r.color;ctx.beginPath();ctx.arc(r.x+6*u,r.y+11*u,2*u,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f6e6ce';
      }else{ctx.strokeStyle='rgba(20,16,17,.95)';ctx.lineWidth=3*u;ctx.lineJoin='round';ctx.strokeText(r.text,r.x+r.w/2,r.y+15.5*u);ctx.fillStyle=r.color;}
      ctx.fillText(r.text,r.x+r.w/2+(r.notice?2*u:0),r.y+15.5*u);
    });ctx.restore();
  };

  function uiPanel(ctx, x, y, w, h, r) {
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(48,33,22,0.95)');
    g.addColorStop(1, 'rgba(22,15,12,0.95)');
    ctx.fillStyle = g;
    rr(ctx, x, y, w, h, r); ctx.fill();
    ctx.strokeStyle = 'rgba(212,168,64,0.55)'; ctx.lineWidth = 1.5;
    rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, Math.max(2, r - 1)); ctx.stroke();
  }

  function unlockStars(n) { return n+(n===1?' star':' stars'); }

  Game.prototype._machineDock = function () {
    var shelf = this._shelf(), open = [], locked = [];
    for (var i = 0; i < TOWER_ORDER.length; i++) {
      var id = TOWER_ORDER[i];
      if (this.mods && this.mods.bannedTower === id) continue;
      var si = shelf.indexOf(id);
      if (si >= 0) open.push({ id: id, index: si, locked: false, stars: 0 });
      else locked.push({ id: id, index: -1, locked: true, stars: MACHINE_UNLOCK[id] || 0 });
    }
    locked.sort(function (x, y) { return x.stars - y.stars; });
    return open.concat(locked);
  };

  Game.prototype._cardOverMachine = function (r) {
    if (!r) return false;
    var v = this.view;
    for (var i = 0; i < this.towers.length; i++) {
      var tw = this.towers[i]; if (!this._sameSide(tw.own, 0)) continue;
      var x0 = tw.x - 27 + v.ox, x1 = tw.x + 27 + v.ox, y0 = tw.y - 62 + v.oy, y1 = tw.y + 10 + v.oy;
      if (x1 > r.x && x0 < r.x + r.w && y1 > r.y && y0 < r.y + r.h) return true;
    }
    return false;
  };

  Game.prototype._hudGeom = function () {
    var v=this.view,u=1/v.scale,cx=v.w/2,dock=this.mode?this._machineDock():[];
    var topY=Math.max(8,v.safeT+4);
    var unit=v.hudScale||1,actionW=(WORLD_W-24)*unit,shopX=cx-actionW/2;
    var buttonSize=Math.max(44*unit,44*u),barW=Math.min(v.w-16*unit,(WORLD_W-16)*unit),barX=cx-barW/2;
    var pauseX=barX+barW-8-buttonSize,spdX=pauseX-buttonSize-5;
    var resourceX=barX+10*u,resourceW=(spdX-resourceX-8*u)/2;
    var actionH=TILE_HEIGHT*u,actionY=v.h-dockBottom(v.safeB*v.scale)*u-actionH;
    var gap=(v.cw<360?4:5)*u, available=v.w-16*u;
    var full=dock.length*64*u+(dock.length-1)*gap, paged=full>available;
    var pages=paged?2:1, perPage=Math.max(1,Math.ceil(dock.length/pages));
    var page=clamp(this.shopPage|0,0,pages-1), first=page*perPage;
    var shown=Math.max(1,Math.min(perPage,dock.length-first));
    var rowW=Math.min(available,Math.max(actionW,paged?304*u:full));
    var pageW=paged?clamp(v.cw*.145,48,62)*u:0;
    var cardsW=rowW-(paged?pageW+gap:0);
    var chipW=(cardsW-(shown-1)*gap)/shown;
    if(!paged && chipW>92*u){chipW=92*u;rowW=shown*chipW+(shown-1)*gap;}
    var rowX=cx-rowW/2;
    var chips=dock.slice(first,first+perPage).map(function(c,i){
      return{id:c.id,index:c.index,locked:c.locked,stars:c.stars,x:rowX+i*(chipW+gap),y:actionY,w:chipW,h:actionH};});
    var pager=paged?{x:rowX+rowW-pageW,y:actionY,w:pageW,h:actionH}:null;
    var cardH=CARD_HEIGHT*u,floatY=actionY-ACTION_GAP*u-cardH,abilityW=clamp(v.cw*.30,118,126)*u,startW=132*u;
    var breathRect={x:shopX,y:floatY,w:this.waveActive?abilityW:Math.min(151*u,actionW-startW-8*u),h:cardH};
    var startRect={x:shopX+actionW-startW,y:floatY,w:startW,h:cardH};
    var introWidth=Math.min(v.w-24*u,372*u);
    return {
      topY:topY,cx:cx,barH:buttonSize+12,
      infoY:topY+buttonSize+12+((this.rival||this.mode==='friends')?34:this.trial?20:8),barX:barX,barW:barW,
      introCard:{x:cx-introWidth/2,y:topY+buttonSize+12+((this.rival||this.mode==='friends')?34:this.trial?20:8),
                 w:introWidth,h:60*u},
      btnY:topY+6,buttonW:buttonSize,buttonH:buttonSize,
      buildCancel:{x:barX+barW-54*u,y:floatY+8*u,w:44*u,h:44*u},
      buildInfo:{x:barX,y:floatY,w:barW,h:cardH},
      mute:null,pause:pauseX,spd:spdX,
      treasureRect:{x:resourceX,y:topY,w:resourceW,h:buttonSize+12},
      goldRect:{x:resourceX+resourceW,y:topY,w:resourceW,h:buttonSize+12},
      goldIcon:{x:resourceX+resourceW+10*u,y:topY+33*u},
      dock:dock,chips:chips,pager:pager,shopPage:page,shopPages:pages,shopPerPage:perPage,
      commandRow:{x:0,y:actionY-6*u,w:v.w,h:v.h-actionY+6*u},
      breathRect:breathRect,startRect:startRect,
      breathX:breathRect.x,breathY:breathRect.y,startY:startRect.y
    };
  };

  function roomBottom(v) {
    if (!v || !v.h) return WORLD_H - 10;
    return v.h - (v.oy || 0) - Math.max(10, (v.safeB || 0) + 6);
  }

  function roomBackY(v, h) {
    var s = (v && v.scale) || 1;
    var minH = Math.max(62, 44 / s);
    return roomBottom(v) - h - Math.max(0, (minH - h) / 2);
  }

  function centredList(topMin, botMax, n, pitchCap, gap) {
    var avail = Math.max(0, botMax - topMin);
    var pitch = Math.min(pitchCap, Math.floor((avail + gap) / n));
    var block = n * pitch - gap;
    return { top: topMin + Math.max(0, (avail - block) / 2), pitch: pitch, h: pitch - gap };
  }

  function uiBtn(scale, x, y, w, h) {
    var s = scale || 1;
    var minH = Math.max(62, 44 / s), minW = 44 / s;
    var padY = Math.max(0, (minH - h) / 2), padX = Math.max(0, (minW - w) / 2);
    return { x: x, y: y, w: w, h: h,
             hx: x - padX, hy: y - padY,
             hw: Math.max(w, minW), hh: Math.max(h, minH) };
  }

  function duelGeom(v) {
    var backY=roomBackY(v,54),top=(v.safeT||0)-(v.oy||0);
    var head=top+(backY-top<646?48:70);
    var L=centredList(head+134,backY-20,RIVAL_ORDER.length,136,10);
    return {head:head,top:L.top,pitch:L.pitch,h:L.h,backY:backY,
            back:uiBtn(v.scale,14,backY,132,54),friends:uiBtn(v.scale,156,backY,WORLD_W-170,54),x:14,w:WORLD_W-28};
  }

  function forgeGeom(v) {
    var btnY=roomBackY(v,54),top=(v.safeT||0)-(v.oy||0),rows=[];
    var head=top+(btnY-top<646?48:70);
    var L=centredList(head+128,btnY-22,FORGE_NODES.length,112,10);
    for(var i=0;i<FORGE_NODES.length;i++){
      var ry=L.top+i*L.pitch, h=Math.min(62,L.h-12);
      rows.push({y:ry,h:L.h,btn:uiBtn(v.scale,WORLD_W-120,ry+(L.h-h)/2,96,h),
                 band:{hx:WORLD_W-126,hy:ry,hw:112,hh:L.h}});
    }
    return {head:head,rows:rows,top:L.top,pitch:L.pitch,h:L.h,btnY:btnY,
            respec:uiBtn(v.scale,14,btnY,190,54),
            back:uiBtn(v.scale,WORLD_W-204,btnY,190,54)};
  }

  function trialGeom(v, page) {
    var s=(v&&v.scale)||1,u=1/s,screenTop=-(v.oy||0)+(v.safeT||0);
    var width=Math.max(WORLD_W-28,280*u),x=(WORLD_W-width)/2,gap=6*u;
    var extra=clamp((roomBottom(v)-screenTop-558*u)*.14,0,36*u);
    screenTop+=extra;
    var top=screenTop+158*u,footer=roomBottom(v)-44*u;
    var avail=footer-12*u-top,n=TRIAL_ORDER.length;
    var perPage=Math.max(1,Math.min(n,Math.floor((avail+gap)/(52*u+gap))));
    var pages=Math.ceil(n/perPage),pg=clamp(page|0,0,pages-1);
    perPage=Math.ceil(n/pages);
    var h=Math.min((pages>1?94:76)*u,(avail-gap*(perPage-1))/perPage),pitch=h+gap;
    top+=Math.max(0,avail-(perPage*pitch-gap))*.5;
    function box(x,y,w,h){return{x:x,y:y,w:w,h:h,hx:x,hy:y,hw:w,hh:h};}
    var levels=[],cw=(width-gap*(CAMPAIGN_MAPS-1))/CAMPAIGN_MAPS;
    for(var i=0;i<CAMPAIGN_MAPS;i++)levels.push(box(x+i*(cw+gap),screenTop+62*u,cw,44*u));
    var rows=[];
    for(var r=0;r<perPage&&pg*perPage+r<n;r++){
      var row=box(x,top+r*pitch,width,h);row.index=pg*perPage+r;
      var bh=Math.min(52*u,h-8*u);
      row.button=box(x+width-67*u,row.y+(h-bh)/2,60*u,bh);rows.push(row);
    }
    return {top:top,pitch:pitch,h:h,x:x,w:width,screenTop:screenTop,levels:levels,rows:rows,
      page:pg,pages:pages,perPage:perPage,
      prev:pages>1?box(x,footer,76*u,44*u):null,
      next:pages>1?box(x+width-76*u,footer,76*u,44*u):null,
      back:pages>1?box(WORLD_W/2-52*u,footer,104*u,44*u):
                    box(WORLD_W/2-90,footer,180,44*u)};
  }
  Game.prototype._trialLevel = function () { return clamp(this.trialPick|0,0,CAMPAIGN_MAPS-1); };

  Game.prototype._nextLevel = function () {
    var checkpoint = this.campaignCheckpoint();
    if (checkpoint && Save.unlocked(checkpoint.level)) return checkpoint.level;
    for (var first = 0; first < CAMPAIGN_MAPS; first++) {
      if (Save.unlocked(first) && !(Save.data.stars[first] | 0)) return first;
    }
    for (var i = 0; i < CAMPAIGN_MAPS; i++) {
      if (Save.unlocked(i) && (Save.data.stars[i] | 0) < 3) return i;
    }
    return -1;
  };

  var TITLE_LEGAL = [
    { key: 'privacy', label: 'PRIVACY', href: 'privacy.html' },
    { key: 'terms',   label: 'TERMS',   href: 'terms.html' },
  ];
  function legalHref(key) {
    return window.location.protocol==='hoardling:'?key+'.html':'https://hypersage.ai/hoardling/'+key+'.html';
  }
  function openLegal(key) {
    for (var i = 0; i < TITLE_LEGAL.length; i++) {
      if (TITLE_LEGAL[i].key !== key) continue;
      var href = legalHref(TITLE_LEGAL[i].key);
      try {
        var standalone = (window.navigator && window.navigator.standalone) ||
          (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
        if (standalone && window.open(href, '_blank')) return;
        window.location.href = href;
      } catch (e) {}
      return;
    }
  }

  Game.prototype._titleGeom = function () {
    var v=this.view,s=v.scale||1,u=1/s,bot=roomBottom(v),nx=this._nextLevel();
    var extra=Math.max(0,Math.min(64,((v.ch||WORLD_H*s)-650)*.3))*u;
    var x=32,w=WORLD_W-44,gap=8*u+extra*.04;
    var big=Math.max(74,62*u)+extra*.20,small=Math.max(52,46*u)+extra*.095;
    var modeH=Math.max(76,64*u)+extra*.24,barH=Math.max(66,60*u)+extra*.16;
    var modeGap=30*u+extra*.04,barGap=14*u+extra*.04;
    var compact=(v.ch||WORLD_H*s)-((v.safeT||0)+(v.safeB||0))*s<540;
    if(compact){gap=4*u;big=58*u;small=48*u;modeH=54*u;barH=50*u;modeGap=22*u;barGap=8*u;}
    var block=(nx>=0?big:small)+small*(CAMPAIGN_MAPS-1)+gap*(CAMPAIGN_MAPS-1)+modeGap+modeH+barGap+barH;
    var top=bot-block,rows=[],y=top;
    function box(x,y,w,h){return{x:x,y:y,w:w,h:h,hx:x,hy:y,hw:w,hh:h,plain:true};}
    for(var i=0;i<CAMPAIGN_MAPS;i++){
      var row=box(x,y,w,i===nx?big:small);row.hx=x-20;row.hw=w+20;row.big=i===nx;rows.push(row);y+=row.h+gap;
    }
    var modeY=y-gap+modeGap,cardGap=7*u,card=(WORLD_W-24-2*cardGap)/3;
    var bar=box(12,modeY+modeH+barGap,WORLD_W-24,barH),pills=[];
    var inner=bar.w-14;
    for(var j=0;j<4;j++){var cell=box(bar.x+7+j*inner/4,bar.y,inner/4,barH);cell.hx=j===0?bar.x:cell.x;cell.hw=(j===3?bar.x+bar.w:cell.x+cell.w)-cell.hx;pills.push(cell);}
    var headerY=-(v.oy||0)+(v.safeT||0),legal=[],lx=12;
    for(var k=0;k<TITLE_LEGAL.length;k++){
      var lw=(TITLE_LEGAL[k].key==='privacy'?58:50)*u;
      var r=box(lx,headerY,lw,44*u);r.key=TITLE_LEGAL[k].key;r.label=TITLE_LEGAL[k].label;legal.push(r);lx+=lw;
    }
    var help=box(WORLD_W-12-94*u,headerY,94*u,44*u);help.label='HOW TO PLAY';
    var artTop=headerY+46*u,artBottom=top-36*u;
    var shortArt=compact || artBottom-artTop<132*u;
    var artScale=shortArt?Math.min(90*u,Math.max(50*u,artBottom-artTop))/300:Math.min(1.02,(artBottom-artTop)/300);
    artTop+=Math.max(0,artBottom-artTop-300*artScale)*.5;
    return{rows:rows,ruleY:top-14*u,tonightY:modeY-modeGap/2,
      daily:box(12,modeY,card,modeH),friends:box(12+card+cardGap,modeY,card,modeH),
      duel:box(12+2*(card+cardGap),modeY,card,modeH),
      legal:legal,help:help,pills:pills,bar:bar,
      artTop:artTop,artScale:artScale,compactArt:shortArt,bot:bot,screenTop:-(v.oy||0)};
  };

  function hit(w, r) {
    return w.x >= r.hx && w.x <= r.hx + r.hw && w.y >= r.hy && w.y <= r.hy + r.hh;
  }

  Game.prototype._ownsViewport = function () {
    return this.state === 'menu' || this.state === 'forge' || this.state === 'trials' ||
           this.state === 'duel' || this.state === 'cavern';
  };

  function battlePanel(ctx,x,y,w,h,r,fill,stroke,u) {
    ctx.fillStyle=fill;rr(ctx,x,y,w,h,r);ctx.fill();
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=u;ctx.stroke();}
  }
  function battleText(ctx,value,x,y,size,color,align,u,maxWidth,minSize,outline) {
    var text=String(value),font=size;
    do{ctx.font='bold '+font*u+'px '+(size>=17?'Georgia, serif':'system-ui, sans-serif');if(!maxWidth||ctx.measureText(text).width<=maxWidth)break;font-=.5;}while(font>=(minSize||10.5));
    ctx.fillStyle=color;ctx.textAlign=align||'left';
    if(outline){ctx.save();ctx.globalAlpha*=outline;ctx.strokeStyle='#130d0a';ctx.lineWidth=2.6*u;ctx.lineJoin='round';ctx.strokeText(text,x,y);ctx.restore();}
    ctx.fillText(text,x,y);
  }
  function battleRail(ctx,x,y,w,h,u) {
    var grad=ctx.createLinearGradient(0,y,0,y+h);
    grad.addColorStop(0,'#38291f');grad.addColorStop(.55,'#221914');grad.addColorStop(1,'#130f0e');
    var rim=ctx.createLinearGradient(0,y,0,y+h);
    rim.addColorStop(0,'#daab61');rim.addColorStop(.3,'#8c6238');rim.addColorStop(1,'#674325');
    battlePanel(ctx,x,y,w,h,9*u,grad,rim,u);
    ctx.strokeStyle='rgba(255,224,169,.24)';ctx.beginPath();ctx.moveTo(x+10*u,y+2*u);ctx.lineTo(x+w-10*u,y+2*u);ctx.stroke();
    [x+5*u,x+w-5*u].forEach(function(edge){
      ctx.fillStyle='#100b09';ctx.beginPath();ctx.arc(edge,y+h/2+u,1.8*u,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#c7964e';ctx.beginPath();ctx.arc(edge,y+h/2,1.5*u,0,Math.PI*2);ctx.fill();
    });
  }
  function battleKey(ctx,G,x,u,lit) {
    var y=G.btnY+2*u,w=G.buttonW-4*u,h=G.buttonH-5*u;x+=2*u;
    var face=ctx.createLinearGradient(0,y,0,y+h);
    face.addColorStop(0,lit?'#ac7024':'#594332');
    face.addColorStop(.55,lit?'#794814':'#37271d');
    face.addColorStop(1,lit?'#56300d':'#251911');
    battlePanel(ctx,x-u,y,w+2*u,h+3*u,9*u,'#0d0908',null,u);
    battlePanel(ctx,x,y,w,h,8*u,face,lit?'#ffcc69':'#917047',u);
    ctx.fillStyle=lit?'#ffe6a7':'#9c805b';ctx.fillRect(x+7*u,y+u,w-14*u,u);
  }
  Game.prototype._battleWaveLabel=function(){var total=this.totalWaves();return 'WAVE '+Math.min(this.wave+1,total)+(total===Infinity?'':' / '+total);};
  Game.prototype._drawBattleResources=function(ctx,G){
    var u=1/this.view.scale,x=G.treasureRect.x,y=G.topY;
    ctx.save();
    battleRail(ctx,G.barX,y,G.barW,G.barH,u);
    var low=this.hoard<=15;
    battleText(ctx,'TREASURE',x,y+15*u,10.5,low?'#ffb495':'#e0c39a','left',u);
    var keep=this._sidePlate(0,'keep','keep');if(keep){var ih=28*u,iw=ih*keep.width/keep.height;ctx.drawImage(keep,x,y+19*u,iw,ih);}
    battleText(ctx,this.hoard,x+25*u,y+40*u,20,low?'#ff997a':'#fff0ce','left',u);
    var valueWidth=ctx.measureText(String(this.hoard)).width;
    battleText(ctx,'/'+CFG.startHoard,x+28*u+valueWidth,y+40*u,11,'#c9b598','left',u);
    x=G.goldRect.x;
    ctx.fillStyle='rgba(214,169,102,.28)';ctx.fillRect(x-7*u,y+10*u,u,G.barH-20*u);
    battleText(ctx,'BUILD GOLD',x,y+15*u,10.5,'#e0c39a','left',u);
    ctx.fillStyle='#e9bc71';ctx.beginPath();ctx.arc(x+10*u,y+33*u,10*u,0,Math.PI*2);ctx.fill();
    previewCoin(ctx,G.goldIcon.x,G.goldIcon.y,9.8*u,Save.equipped('coin'));
    if(!RM&&this._purseLight>0){
      var glow=this._purseLight/.18;
      ctx.save();ctx.globalAlpha*=glow*.85;ctx.strokeStyle='#ffed9c';ctx.lineWidth=u*1.7;
      ctx.beginPath();ctx.arc(G.goldIcon.x,G.goldIcon.y,(10+3.6*(1-glow))*u,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
    battleText(ctx,this.gold,x+25*u,y+40*u,20,'#ffda7c','left',u,G.goldRect.w-26*u,12);
    if(this.state==='playing'&&this.menu){
      var cx=(G.spd+G.pause+G.buttonW)/2, span=G.pause+G.buttonW-G.spd;
      ctx.fillStyle='rgba(214,169,102,.28)';ctx.fillRect(cx-span/2-3*u,y+10*u,u,G.barH-20*u);
      battleText(ctx,this._battleWaveLabel(),cx,y+15*u,10.5,'#e0c39a','center',u,span-4*u,10);
      battleText(ctx,this.waveActive?'Live · '+this.speed+'×':this._waveClock().label,cx,y+38*u,14,this.waveActive?'#ffda7c':'#fff0ce','center',u,span-6*u,12);
    }else if(this.state==='playing'){
      var fast=this.speed>1,px=G.pause+G.buttonW/2,py=G.btnY+G.buttonH/2;
      battleKey(ctx,G,G.spd,u,fast);battleKey(ctx,G,G.pause,u,false);
      battleText(ctx,this.speed+'×',G.spd+G.buttonW/2,py+5*u,16,fast?'#fff6cb':'#f9dfaf','center',u);
      ctx.fillStyle='#f9dfaf';
      rr(ctx,px-6*u,py-8*u,4*u,15*u,u);ctx.fill();rr(ctx,px+2*u,py-8*u,4*u,15*u,u);ctx.fill();
    }
    ctx.restore();
  };
  Game.prototype._drawBreathEmblem=function(ctx,cx,cy,rad,hot,charged,t){
    var u=rad/18,img=this._myPlate(ART.images.hero_title||ART.images.hero),alpha=ctx.globalAlpha;
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,rad,0,Math.PI*2);ctx.clip();
    ctx.fillStyle=hot?'#632b18':charged?'#38281e':'#252222';ctx.fillRect(cx-rad,cy-rad,rad*2,rad*2);
    if(img){
      ctx.globalAlpha*=charged?1:.43;
      ctx.drawImage(img,img.width*118/1190,0,img.width*730/1190,img.height*730/1322,cx-13*u,cy-17*u,32*u,32*u);
    }else flameGlyph(ctx,cx,cy,u*.95,t,charged);
    if(charged){
      var flick=hot&&!RM?Math.sin(t*8)*.7:0;
      ctx.globalAlpha=alpha;
      ctx.fillStyle=hot?'#ef762c':'#c16a31';ctx.beginPath();
      ctx.moveTo(cx-3*u,cy+5*u);ctx.bezierCurveTo(cx-9*u,cy+2*u,cx-10*u,cy+9*u,cx-20*u,cy+(3+flick)*u);
      ctx.quadraticCurveTo(cx-16*u,cy+13*u,cx-7*u,cy+10*u);ctx.closePath();ctx.fill();
      ctx.fillStyle=hot?'#ffe49b':'#e6ba71';ctx.beginPath();ctx.moveTo(cx-4*u,cy+6*u);
      ctx.quadraticCurveTo(cx-12*u,cy+6*u,cx-16*u,cy+7*u);ctx.quadraticCurveTo(cx-10*u,cy+10*u,cx-5*u,cy+9*u);ctx.closePath();ctx.fill();
    }
    ctx.restore();
  };
  Game.prototype._drawCornerPlate=function(ctx,r,tone,ground){
    var v=this.view,s=v.scale*v.dpr,u=1/v.scale;
    var rect={x:r.x,y:r.y+2*u,w:r.w,h:r.h-2*u};
    var draws=this.waveActive&&this._draws,layer=null,left,top,outline=0;
    for(var i=0;draws&&i<draws.length;i++){
      var d=draws[i];if(d.kind!=='enemy'||d.ref.hp<=0)continue;
      var x=d.px+v.ox,y=d.py+d.fy+v.oy+6-d.spriteH*.5;
      var rx=d.baseW*.6+7*u,ry=d.spriteH*.58+7*u;
      var dx=Math.max(0,r.x-x,x-r.x-r.w)/rx,dy=Math.max(0,r.y-y,y-r.y-r.h)/ry;
      var depth=1-dx*dx-dy*dy;if(depth<=0)continue;
      outline=Math.max(outline,Math.min(1,depth*2));
      if(!layer){
        layer=this._cardLayer||(this._cardLayer=document.createElement('canvas').getContext('2d'));
        var w=Math.ceil(132*v.dpr)+32,h=Math.ceil(r.h*s)+32;
        if(layer.canvas.width!==w||layer.canvas.height!==h){layer.canvas.width=w;layer.canvas.height=h;}
        left=Math.floor(r.x*s)-16;top=Math.floor(r.y*s)-16;
        layer.setTransform(1,0,0,1,0,0);layer.clearRect(0,0,w,h);
        layer.setTransform(s,0,0,s,-left,-top);
        layer.save();layer.globalAlpha=ground;forgePlate(layer,rect,tone);layer.restore();
      }
      layer.save();layer.globalCompositeOperation='destination-out';
      layer.translate(x,y);layer.scale(rx,ry);
      var fade=layer.createRadialGradient(0,0,.50,0,0,1);
      fade.addColorStop(0,'rgba(0,0,0,.88)');fade.addColorStop(1,'rgba(0,0,0,0)');
      layer.fillStyle=fade;layer.fillRect(-1,-1,2,2);layer.restore();
    }
    if(layer)ctx.drawImage(layer.canvas,left/s,top/s,w/s,h/s);
    else{ctx.save();ctx.globalAlpha=ground;forgePlate(ctx,rect,tone);ctx.restore();}
    return outline;
  };

  Game.prototype._drawScoutButton=function(ctx,r,intel){
    var lead=intel.roster[0], u=1/this.view.scale;
    if(!lead)return;
    var x=r.x+51*u, w=r.w-64*u, name=lead.type==='boss'?'Hoard King':lead.name;
    var img=ART.images['e_'+lead.type];
    ctx.save();
    this._drawCornerPlate(ctx,r,'tide',this._cardOverMachine(r)?.42:1);
    if(img){
      var k=Math.min(41*u/img.width,44*u/img.height),iw=k*img.width,ih=k*img.height;
      var cx=r.x+27*u,cy=r.y+31*u;
      var glow=ctx.createRadialGradient(cx,cy,0,cx,cy,24*u);
      glow.addColorStop(0,'rgba(255,220,160,.40)');glow.addColorStop(1,'rgba(255,210,130,0)');
      ctx.fillStyle=glow;ctx.fillRect(cx-24*u,cy-24*u,48*u,48*u);
      ctx.drawImage(img,cx-iw/2,cy-ih/2,iw,ih);
    }
    battleText(ctx,'SCOUT',x,r.y+18*u,10.5,'#bafaf2','left',u,w-14*u,10);
    battleText(ctx,name,x,r.y+35*u,13,'#fff5dc','left',u,w,11);
    battleText(ctx,lead.count+(intel.total===lead.count?' incoming':' of '+intel.total+' raiders'),x,r.y+50*u,11,'#e3eee2','left',u,w,10.5);
    ctx.translate(r.x+r.w-18*u,r.y+15*u);ctx.scale(u,u);
    ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=1.8;ctx.strokeStyle='#c2fff2';
    ctx.beginPath();ctx.moveTo(-2,-3);ctx.lineTo(1,0);ctx.lineTo(-2,3);ctx.stroke();
    ctx.restore();
  };
  Game.prototype._drawBreathControl=function(ctx,r,ground){
    var a=this._breathStatus(),u=1/this.view.scale,cx=r.x+26*u,cy=r.y+(r.h+2*u)/2,rad=16*u,hot=a.canCast,t=RM?0:this.worldT;
    if(ground===undefined)ground=1;
    var cut=this._drawCornerPlate(ctx,r,hot?'brasslit':'util',ground);
    ctx.save();ctx.globalAlpha=ground;
    if(hot){var sw=RM?.5:.5+.5*Math.sin(t*2.2),halo=ctx.createRadialGradient(cx,cy,rad*.55,cx,cy,rad*1.7);
      halo.addColorStop(0,'rgba(255,150,60,'+(.26+.10*sw)+')');halo.addColorStop(1,'rgba(255,120,40,0)');
      ctx.fillStyle=halo;ctx.beginPath();ctx.arc(cx,cy,rad*1.7,0,Math.PI*2);ctx.fill();}
    this._drawBreathEmblem(ctx,cx,cy,rad,hot,a.ready,t);
    ctx.restore();
    ctx.lineWidth=2*u;ctx.strokeStyle='#181615';ctx.beginPath();ctx.arc(cx,cy,rad+1.5*u,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle=hot?'#ffd27a':a.ready?'#d9a55a':'#e0873f';ctx.beginPath();ctx.arc(cx,cy,rad+1.5*u,-Math.PI/2,-Math.PI/2+(Math.PI*2)*a.fraction);ctx.stroke();
    var x=r.x+50*u,w=r.w-64*u;
    battleText(ctx,'BREATH',x,r.y+19*u,12,hot?'#ffe3b0':'#d3c3a3','left',u,w,12,cut);
    if(a.kind==='cooling'||a.kind==='recovering'){
      battleText(ctx,a.seconds+'s',x,r.y+37*u,18,'#e4d6b7','left',u,w,14,cut);
      battleText(ctx,a.kind==='recovering'?'recover':'to ready',x,r.y+52*u,11,'#c1b49c','left',u,w,11,cut);
    }else{
      battleText(ctx,a.canCast?a.count+' in':a.foes?'Move':'No',x,r.y+36*u,12,a.canCast?'#ffd788':'#c5b79c','left',u,w,10.5,cut);
      battleText(ctx,a.canCast?'reach':a.foes?'closer':'raiders',x,r.y+51*u,11,'#b7aa91','left',u,w,10.5,cut);
    }
    ctx.textAlign='left';
  };
  Game.prototype._waveRaider=function(){
    var first=null;
    for(var i=0;i<this.enemies.length;i++){
      var e=this.enemies[i];
      if(e.hp<=0||e.fleeing||!this._sameSide(e.ln,0)||!ART.images['e_'+e.type])continue;
      if(!first||e.id<first.id)first=e;
    }
    return first;
  };

  Game.prototype._drawWaveArch=function(ctx,x,y,u,e){
    ctx.save();ctx.translate(x,y);ctx.scale(u,u);
    function arch(){
      ctx.beginPath();ctx.moveTo(-17,-8);ctx.bezierCurveTo(-17,-24,17,-24,17,-8);
      ctx.lineTo(17,16);ctx.quadraticCurveTo(17,19,14,19);
      ctx.lineTo(-14,19);ctx.quadraticCurveTo(-17,19,-17,16);ctx.closePath();
    }
    arch();ctx.strokeStyle='#100c0c';ctx.lineWidth=4;ctx.stroke();
    var rim=ctx.createLinearGradient(0,-20,0,20);
    rim.addColorStop(0,'#face7b');rim.addColorStop(.42,'#916037');rim.addColorStop(.9,'#66452e');rim.addColorStop(1,'#d9a866');
    ctx.strokeStyle=rim;ctx.lineWidth=2;ctx.stroke();
    ctx.clip();
    var cave=ctx.createRadialGradient(0,1,0,0,1,22);
    cave.addColorStop(0,'#566581');cave.addColorStop(.72,'#28334a');cave.addColorStop(1,'#111321');
    ctx.fillStyle=cave;ctx.fillRect(-17,-20,34,39);
    ctx.fillStyle='rgba(15,16,29,.36)';
    for(var post=-12;post<=12;post+=6)ctx.fillRect(post-1,-20,2,33);
    ctx.fillStyle='#453635';ctx.fillRect(-17,13,34,6);
    ctx.fillStyle='#99775c';ctx.fillRect(-17,13,34,1);
    if(e){
      e=paintedRaider(this,e);
      var img=ART.images['e_'+e.type],pose=this._enemyPose(e,e.paintTime===undefined?this.worldT:e.paintTime);
      var w=raiderWidth(e.type);
      var height=e.type==='boss'||e.type==='warlock'?30:33;
      var h=w*img.height/img.width,k=Math.min((eFly(e)?26:29)/w,height/h);
      ctx.fillStyle='rgba(12,8,10,.65)';ctx.beginPath();ctx.ellipse(0,15,12,2,0,0,2*Math.PI);ctx.fill();
      ctx.translate(0,eFly(e)?h*k/2-2:15);ctx.scale(k,k);
      ctx.imageSmoothingQuality='high';
      paintEnemyArt(ctx,img,w,h,pose,false);
    }
    ctx.restore();
  };

  Game.prototype._drawBattleWaveStatus=function(ctx,r,cut,live){
    live=live||this._battleIntel();
    var ready=live.intercept && live.intercept.target || live.repair && live.repair.target;
    var u=1/this.view.scale,line=live.onRoad+(live.onRoad===1?' raider':' raiders'),detail=live.incoming?live.incoming+' incoming':'Last group';
    var cx=r.x+r.w/2,width=r.w-10*u;
    if(live.key==='recover'){
      var stolen=live.coinsAtRisk+' stolen';
      line=ready?'INTERCEPT':stolen;
      detail=ready?stolen:live.intercept?live.intercept.detail:this.hero.downT>0?'Stop the thieves':'Move Wick close';
      width=r.w-24*u;
    }
    else if(live.repair){line=live.repair.line;detail=live.repair.detail;width=r.w-24*u;}
    else{
      cx=r.x+49*u;width=70*u;
      this._drawWaveArch(ctx,r.x+r.w-26*u,r.y+31*u,u,this._waveRaider());
    }
    battleText(ctx,this._battleWaveLabel(),cx,r.y+17*u,9,ready?'#ffe8ba':'#c5b597','center',u,width,9,cut);
    battleText(ctx,line,cx,r.y+35*u,13,ready?'#fff8e5':live.color,'center',u,width,11,cut);
    battleText(ctx,detail,cx,r.y+51*u,10.5,ready?'#ffe8ba':'#cfbea1','center',u,width,10,cut);
    ctx.textAlign='left';
  };

  Game.prototype._buildOffer = function (drag,G) {
    var y=drag.y,v=this.view,ty=y+v.oy;
    if (y>FLOOR.edge || ty>=G.commandRow.y || ty<G.infoY) return null;
    return this._placementQuote(drag.machine,drag);
  };

  Game.prototype._placementQuote = function (id,drag) {
    drag=buildPoint(drag);
    var t=TOWER_TYPES[id], spot=this._placeCheck(drag.x,drag.y,0);
    var at=spot.pad>=0?MAP.pads[spot.pad]:drag, count=0;
    for(var i=0;i<this.towers.length;i++)if(this._sameSide(this.towers[i].own,0))count++;
    var price=buildCost(t,spot.discount,count), row=t.levels[0];
    var why=spot.why || (this.gold<price?'Need '+(price-this.gold)+'g more':'');
    return {id:id,x:at.x,y:at.y,pad:!!spot.discount,price:price,why:why,
      range:machineReach(t,row,this.mods)};
  };

  Game.prototype._drawBuildPreview = function (ctx) {
    var a=this._buildOffer(this._buildDrag,this._hudGeom());
    if (!a) return;
    var u=1/this.view.scale, ok=!a.why, color=ok?(a.pad?'#c4f4a0':'#ffe09a'):'#ff997f';
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
    if(ok && a.range){
      ctx.save();
      ctx.beginPath();ctx.arc(a.x,a.y,a.range,0,Math.PI*2);
      ctx.fillStyle='rgba(252,214,116,.085)';ctx.fill();
      ctx.strokeStyle='#1e130fb8';ctx.lineWidth=3*u;ctx.stroke();
      ctx.strokeStyle=color;ctx.lineWidth=1.35*u;ctx.stroke();
      ctx.clip();
      if(!TOWER_TYPES[a.id].support){
        for(var j=0;j<LANES.length;j++){
          if(!this._sameSide(j,0)) continue;
          var pts=LANES[j].pts;
          ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
          for(var k=1;k<pts.length;k++)ctx.lineTo(pts[k][0],pts[k][1]);
          ctx.strokeStyle='rgba(255,214,110,.25)';ctx.lineWidth=MAP.pathW*.75;ctx.stroke();
          ctx.setLineDash([1.5*u,7*u]);ctx.strokeStyle='#ffecaf';ctx.lineWidth=2.2*u;ctx.stroke();ctx.setLineDash([]);
        }
      } else {
        for(var i=0;i<this.towers.length;i++){
          var tw=this.towers[i],dx=tw.x-a.x,dy=tw.y-a.y;
          if(this._sameSide(tw.own,0)&&!TOWER_TYPES[tw.type].support&&dx*dx+dy*dy<=a.range*a.range){
            ctx.beginPath();ctx.ellipse(tw.x,tw.y,24,13,0,0,Math.PI*2);
            ctx.strokeStyle='#fbe29f';ctx.lineWidth=2*u;ctx.stroke();
          }
        }
      }
      ctx.restore();
    }
    ctx.translate(a.x,a.y);
    ctx.beginPath();ctx.ellipse(0,2,30,19,0,0,Math.PI*2);
    ctx.fillStyle='rgba(20,10,8,.65)';ctx.fill();
    ctx.strokeStyle='#241715';ctx.lineWidth=4*u;ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=2*u;ctx.stroke();
    if(ok){
      var p=this._machinePortrait(a.id,0,0);
      if(p){
        ctx.globalAlpha=.9;
        ctx.drawImage(p.image,p.x,p.y,p.w,p.h,(p.x-p.originX)/p.density,(p.y-p.originY)/p.density,p.w/p.density,p.h/p.density);
      }
    }else{
      ctx.beginPath();ctx.moveTo(-8,-6);ctx.lineTo(8,10);ctx.moveTo(8,-6);ctx.lineTo(-8,10);
      ctx.lineWidth=3*u;ctx.stroke();
    }
    ctx.restore();
  };

  Game.prototype._reachesRoad = function (a) {
    for(var j=0;j<LANES.length;j++){
      if(!this._sameSide(j,0))continue;
      var pts=LANES[j].pts;
      for(var i=1;i<pts.length;i++){
        var start=pts[i-1],end=pts[i],dx=end[0]-start[0],dy=end[1]-start[1];
        var x=a.x-start[0],y=a.y-start[1],t=clamp((x*dx+y*dy)/(dx*dx+dy*dy||1),0,1);
        x-=dx*t;y-=dy*t;
        if(x*x+y*y<=a.range*a.range)return true;
      }
    }
    return false;
  };

  Game.prototype._buildQuoteY = function (G) {
    var v=this.view,u=1/v.scale;
    return this._buildDrag.y+v.oy<G.infoY+96*u?G.buildInfo.y+6*u:G.infoY;
  };
  Game.prototype._drawBuildOffer = function (ctx,G) {
    var d=this._buildDrag,a=this._buildOffer(d,G),u=1/this.view.scale,x=G.barX,y=this._buildQuoteY(G),w=G.barW;
    var t=TOWER_TYPES[d.machine],ok=a&&!a.why;
    var line=!a?'Release to cancel':a.why?a.why.charAt(0).toUpperCase()+a.why.slice(1):
      'Release to build · '+(a.pad?'Stone pad':'Floor')+' '+a.price+'g';
    var remote=ok&&!t.support&&!this._reachesRoad(a);
    if(remote)line=(a.pad?'Stone pad ':'Floor ')+a.price+'g · Road out of range';
    battleRail(ctx,x,y,w,48*u,u);
    this._drawMachinePortrait(ctx,d.machine,0,0,{x:x+10*u,y:y+5*u,w:40*u,h:37*u});
    battleText(ctx,t.name,x+58*u,y+19*u,14,'#fff0d5','left',u,w-70*u,11);
    battleText(ctx,line,x+58*u,y+37*u,12,remote?'#ffbc74':ok?(a.pad?'#caf4ac':'#ffdc8d'):a?'#ffb19d':'#e8c7a1','left',u,w-70*u,10.5);
  };

  Game.prototype._drawBuildDock = function (ctx, G) {
    var self = this, ownN = this.towers.filter(function(t){return self._sameSide(t.own,0);}).length;
    var u=1/this.view.scale,tray=G.commandRow,hasPad=this._openPad();
    var shade=ctx.createLinearGradient(0,tray.y,0,tray.y+tray.h);shade.addColorStop(0,'#25221f');shade.addColorStop(1,'#111215');
    ctx.fillStyle=shade;ctx.fillRect(tray.x,tray.y,tray.w,tray.h);ctx.strokeStyle='#78613c';ctx.lineWidth=u;ctx.beginPath();ctx.moveTo(0,tray.y);ctx.lineTo(this.view.w,tray.y);ctx.stroke();
    var offer=this._buildDrag&&this._buildOffer(this._buildDrag,G);
    G.chips.forEach(function (c) {
      var type=TOWER_TYPES[c.id],onPad=offer&&offer.id===c.id?offer.pad:hasPad&&self.gold<buildCost(type,false,ownN);
      var cost=buildCost(type,onPad,ownN),priceLabel=(onPad?'Pad ':'')+cost+'g';
      var picked=!c.locked&&(self._buildDrag?self._buildDrag.machine===c.id:self.shopPick===c.index),can=!c.locked&&self.gold>=cost;
      forgePlate(ctx,{x:c.x,y:c.y,w:c.w,h:c.h,topRivetsOnly:true},picked?'brasslit':c.locked?'lock':'util');
      if(picked){ctx.strokeStyle='#ffda7c';ctx.lineWidth=2.5*u;rr(ctx,c.x+u,c.y+u,c.w-2*u,c.h-2*u,Math.min(11,Math.min(c.w,c.h)*.26));ctx.stroke();}
      ctx.globalAlpha=c.locked?.58:can||picked?1:.55;
      self._drawMachinePortrait(ctx,c.id,0,0,{x:c.x+4*u,y:c.y+2*u,w:c.w-8*u,h:c.h-30*u});
      ctx.globalAlpha=1;
      var ty=c.y+c.h-6*u,ny=c.y+c.h-18*u;
      var name=type.short.charAt(0)+type.short.slice(1).toLowerCase();
      battleText(ctx,name,c.x+c.w/2,ny,c.w>=68*u?12:11,c.locked?'#d1bfa6':can||picked?'#ffe9c4':'#c2ad93','center',u,c.w-6*u,10);
      if(c.locked){
        var label=unlockStars(c.stars);
        ctx.font='bold '+10.5*u+'px system-ui, sans-serif';
        var left=c.x+(c.w-ctx.measureText(label).width-12*u)/2;
        lockGlyph(ctx,left+4*u,ty-4*u,.8*u,'#e7c794');
        battleText(ctx,label,left+12*u,ty,10.5,'#f2ddb9','left',u);
      } else {
        battleText(ctx,priceLabel,c.x+c.w/2,ty,onPad?10.5:11.5,can?(onPad?'#c8edab':'#ffda7c'):'#c2ad93','center',u,c.w-8*u,10);
        if(!can){
          var cw3=ctx.measureText(priceLabel).width;
          ctx.strokeStyle='rgba(214,145,116,0.95)';ctx.lineWidth=1.4*u;
          ctx.beginPath();ctx.moveTo(c.x+c.w/2-cw3/2-2*u,ty-3.5*u);ctx.lineTo(c.x+c.w/2+cw3/2+2*u,ty-3.5*u);ctx.stroke();
        }
      }
    });
    if(G.pager){
      var pg=G.pager, back=G.shopPage>0, dir=back?-1:1;
      var mx=pg.x+pg.w/2, my=pg.y+13*u;
      var fill=ctx.createLinearGradient(0,pg.y,0,pg.y+pg.h);
      fill.addColorStop(0,'#503e29');fill.addColorStop(1,'#2e241d');
      battlePanel(ctx,pg.x,pg.y,pg.w,pg.h,8*u,fill,'#b0905c',u);
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      ctx.strokeStyle='#ffda7c';ctx.lineWidth=2*u;ctx.beginPath();
      ctx.moveTo(mx-8*dir*u,my);ctx.lineTo(mx+8*dir*u,my);
      ctx.moveTo(mx+3*dir*u,my-5*u);ctx.lineTo(mx+8*dir*u,my);ctx.lineTo(mx+3*dir*u,my+5*u);
      ctx.stroke();ctx.restore();
      battleText(ctx,back?'Back':'Next',mx,pg.y+33*u,12.5,'#fff0d0','center',u);
      battleText(ctx,(G.shopPage+1)+' / '+G.shopPages,mx,pg.y+47*u,11,'#e1c49a','center',u);
    }
    ctx.textAlign='left';
    if (this._buildDrag) {
      this._drawBuildOffer(ctx,G);
      return;
    }
    if (this.shopPick >= 0) {
      var id=this._shelf()[this.shopPick], type=TOWER_TYPES[id]; if(!type)return;
      var price=buildCost(type,false,ownN), pad=hasPad?buildCost(type,true,ownN):price;
      var info=G.buildInfo,x=info.x,y=info.y,w=info.w;
      battleRail(ctx,x,y,w,info.h,u);
      var textW=G.buildCancel.x-x-19*u;
      var label=!this.waveActive&&!this._waitingForCampaignStart()
        ? 'WAVE '+(this.wave+1)+' IN '+Math.ceil(this.countdown)+'s' : 'PLACE · '+this._battleWaveLabel();
      ctx.font='bold '+9*u+'px system-ui, sans-serif';
      var labelW=ctx.measureText(label).width;
      battleText(ctx,type.name,x+12*u,y+18*u,14,'#fff0d4','left',u,textW-labelW-5*u,11);
      battleText(ctx,label,x+12*u+textW-labelW,y+17*u,9,'#d7ba85','left',u);
      var hint=this.placeHint,blocked=hint&&hint.why!=='not enough gold'&&this.worldT-hint.at<2.5;
      var detail=blocked?hint.why.charAt(0).toUpperCase()+hint.why.slice(1):type.blurb;
      if(blocked&&hint.why==='on the road')detail='On the road · Tap clear ground';
      if(blocked&&hint.why==='off the cavern floor')detail='Tap inside the dashed border';
      ctx.fillStyle=blocked?'#ffb19d':type.support?'#b5deea':'#dbcbb5';ctx.font=11*u+'px system-ui, sans-serif';ctx.fillText(detail,x+12*u,y+35*u,textW);
      var offer=hasPad?'Tap floor '+price+'g · Stone pad '+pad+'g':'Tap floor '+price+'g · No open pads';
      if (this.gold<pad) offer='Need '+(pad-this.gold)+'g more for '+(hasPad?'a stone pad':'the floor');
      if (hasPad && this.gold>=pad && this.gold<price) offer='Pad '+pad+'g · Need '+(price-this.gold)+'g more for floor';
      battleText(ctx,offer,x+12*u,y+51*u,11.5,this.gold>=pad?'#ffda7c':'#e6ac9a','left',u,textW,11);
      var cr=G.buildCancel,cX=cr.x+cr.w/2,cY=cr.y+cr.h/2;uiPanel(ctx,cr.x,cr.y,cr.w,cr.h,9);
      ctx.strokeStyle='#f0d8b6';ctx.lineWidth=2*u;ctx.beginPath();ctx.moveTo(cX-6*u,cY-6*u);ctx.lineTo(cX+6*u,cY+6*u);ctx.moveTo(cX+6*u,cY-6*u);ctx.lineTo(cX-6*u,cY+6*u);ctx.stroke();
    }
  };

  Game.prototype._drawHudView = function (ctx) {
    var v = this.view, G = this._hudGeom();
    if (this._ownsViewport()) return;
    if (this.state === 'won' || this.state === 'lost') return;
    this._drawBattleResources(ctx,G);
    var lx=G.barX+14;
    if (this.trial) {
      ctx.fillStyle = 'rgba(234,197,131,0.9)'; ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('TRIAL: ' + TRIALS[this.trial].name.toUpperCase(), lx + 27, G.topY + G.barH + 12);
    }
    if (this.mode==='friends') {
      var fy=G.topY+G.barH+4;
      ctx.save();uiPanel(ctx,G.barX,fy,G.barW,26,9);
      ctx.textAlign='center';ctx.font='bold '+Math.max(13,11/this.view.scale)+'px system-ui,sans-serif';
      ctx.fillStyle='#ffe3a3';ctx.fillText(Friends.label(),G.barX+G.barW/2,fy+18,G.barW-16);ctx.restore();
    }
    if (this.rival && (this.state === 'playing' || this.state === 'paused')) {
      var dsY = G.topY + G.barH + 4;
      uiPanel(ctx, G.barX, dsY, G.barW, 26, 9);
      var pulse = Math.max(0, 1 - (this.worldT - this.rivalStepT) / 1.2);
      var dlx = G.barX + 14;
      drawCoin(ctx, dlx + 7, dsY + 13, 7,
               { face: '#8fa2b4', edge: '#3f4c5a', ink: '#2c3742', stamp: 'bastion' });
      ctx.fillStyle = '#cfe0f0'; ctx.font = 'bold 15px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(Math.max(0, this.rivalHoard)), dlx + 20, dsY + 19);
      ctx.fillStyle = this.rival.tint || 'rgba(190,210,230,0.78)';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText(this.rival.name.toUpperCase(), dlx + 52, dsY + 17);
      var mg = this.hoard - this.rivalHoard;
      var ahead = mg >= 0;
      var chipW = 62, chipX = G.barX + G.barW - chipW - 10;
      ctx.fillStyle = ahead ? 'rgba(60,120,64,0.55)' : 'rgba(140,54,44,0.55)';
      rr(ctx, chipX, dsY + 4, chipW, 18, 7); ctx.fill();
      if (pulse > 0) {
        ctx.strokeStyle = (ahead ? 'rgba(158,245,143,' : 'rgba(255,154,106,') + (0.85 * pulse).toFixed(3) + ')';
        ctx.lineWidth = 2; rr(ctx, chipX, dsY + 4, chipW, 18, 7); ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px system-ui, sans-serif';
      inkText(ctx, (ahead ? '+' : '') + mg, chipX + chipW / 2, dsY + 17,
              ahead ? '#bdf5b0' : '#ffc0ae', 3, 1);
      ctx.textAlign = 'left';
    }
    if(this.state==='playing'&&!this.menu)this._drawBuildDock(ctx,G);
    if (this.state === 'playing' && this.waveActive && !this.menu && !this._buildDrag && this.shopPick < 0 && !this.shopOpen && !this.mods.breathOff) {
      this._drawBreathControl(ctx,G.breathRect,this._cardOverMachine(G.breathRect)?.42:1);
    }
    if (this._enemyIntroVisible()) {
      var card = ENEMY_CARDS[this.infoCard.type];
      var fade = Math.min(1, this.infoCard.t / 0.4);
      ctx.globalAlpha = fade;
      var ic3 = G.introCard, iu = 1 / v.scale;
      forgePlate(ctx, ic3, 'util');
      var ei2 = ART.images['e_' + this.infoCard.type];
      if (ei2) {
        var iconScale = Math.min(40 / ei2.width, 46 / ei2.height) * iu;
        var ew2 = ei2.width * iconScale, eh2 = ei2.height * iconScale;
        ctx.drawImage(ei2, ic3.x + 29*iu - ew2/2, ic3.y + (ic3.h-eh2)/2, ew2, eh2);
      }
      var tx2 = ic3.x + 56*iu, tw2 = ic3.w - 98*iu;
      ctx.textAlign = 'left';
      ctx.font = 'bold ' + 13 * iu + 'px Georgia, serif';
      inkText(ctx, fitText(ctx, card[0], tw2), tx2, ic3.y + 18*iu, '#ffd75e', 4, 1);
      ctx.font = '600 ' + 11.5 * iu + 'px system-ui, sans-serif';
      ctx.fillStyle = '#e8dcc8';
      ctx.fillText(fitText(ctx, card[1], tw2), tx2, ic3.y + 34*iu);
      ctx.fillStyle = '#ffdb9e';
      ctx.fillText(fitText(ctx, card[2], tw2), tx2, ic3.y + 49*iu);
      var crossX = ic3.x + ic3.w - 23*iu, crossY = ic3.y + ic3.h/2;
      ctx.strokeStyle = '#f0d8b6'; ctx.lineWidth = 1.8*iu;
      ctx.beginPath();
      ctx.moveTo(crossX-5*iu, crossY-5*iu); ctx.lineTo(crossX+5*iu, crossY+5*iu);
      ctx.moveTo(crossX+5*iu, crossY-5*iu); ctx.lineTo(crossX-5*iu, crossY+5*iu); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    var startFade=this.state==='playing'&&this._cardOverMachine(G.startRect)?.45:1;
    if (this.state === 'playing' && !this.menu && !this._buildDrag && this.shopPick < 0 && !this.shopOpen && !this.waveActive && this.wave < this.totalWaves()) {
      var r=G.startRect,u=1/v.scale,cx=r.x+r.w/2;
      var intel=this._waveIntel();
      this._drawScoutButton(ctx,G.breathRect,intel);
      ctx.save();ctx.globalAlpha=startFade;
      forgePlate(ctx,{x:r.x,y:r.y+2*u,w:r.w,h:r.h-2*u},'ember');
      ctx.restore();
      battleText(ctx,this._battleWaveLabel(),cx,r.y+17*u,9,'#f4d9b4','center',u,r.w-8*u,9);
      battleText(ctx,this.wave===0?'START WAVE':'NEXT WAVE',cx,r.y+35*u,12,'#fff3d8','center',u,r.w-12*u,11.5);
      var clock=this._waveClock();
      var detail=clock.timed?clock.detail:'When ready';
      battleText(ctx,detail,cx,r.y+51*u,10.5,'#f4d9b4','center',u,r.w-8*u,10.5);
      ctx.textAlign='left';
    }
    if (this.state === 'playing' && !this.menu && !this._buildDrag && this.shopPick < 0 && this.waveActive) {
      var live=this._battleIntel(), order=live.intercept||live.repair;
      var tone=order&&order.target?'brasslit':'util';
      var sr=G.startRect,cut=this._drawCornerPlate(ctx,sr,tone,startFade);
      this._drawBattleWaveStatus(ctx,sr,cut,live);
    }
  };

  Game.prototype._drawWickPortrait = function (ctx, r, dim) {
    var img = this._myPlate(ART.images.hero_title || ART.images.hero);
    ctx.save();
    ctx.beginPath(); ctx.arc(r.x+r.w/2,r.y+r.h/2,r.w/2,0,Math.PI*2); ctx.clip();
    ctx.fillStyle='#492a20'; ctx.fillRect(r.x,r.y,r.w,r.h);
    if (dim) ctx.globalAlpha*=.48;
    if(img)ctx.drawImage(img,img.width*.145,0,img.width*.58,img.height*.516,r.x,r.y,r.w,r.h);
    ctx.restore();
  };
  Game.prototype._drawMenus = function (ctx) {
    var tw=this._machineMenuTower(); if(!tw)return;
    var m=this.menu,G=this._machineMenuGeom(tw),u=G.u,tt=TOWER_TYPES[tw.type],row=lvlRow(tw);
    var actions=this._machineMenuActions(),sub=G.fork||m.confirmSell||m.aimMenu;
    var cream='#fff1d9',gold='#ffdc8d',muted='#d1c4b2',red='#ffad91',ink='#2d190a';
    function text(s,x,y,size,color,bold,max,align){
      ctx.font=(bold?'700 ':'500 ')+(size*u)+'px system-ui, sans-serif';
      ctx.textAlign=align||'left';ctx.fillStyle=color;
      if(max)ctx.fillText(s,x,y,max);else ctx.fillText(s,x,y);
    }
    function gradient(r,a,b){
      var gr=ctx.createLinearGradient(r.x,r.y,r.x,r.y+r.h);
      gr.addColorStop(0,a);gr.addColorStop(1,b);return gr;
    }
    function panel(r,fill,stroke,radius){
      ctx.fillStyle=fill;rr(ctx,r.x,r.y,r.w,r.h,(radius||8)*u);ctx.fill();
      ctx.lineWidth=u;ctx.strokeStyle=stroke;ctx.stroke();
    }
    function brass(r,disabled){
      panel(r,gradient(r,disabled?'#46382d':'#ffe19a',disabled?'#302821':'#d69c51'),disabled?'#8e7658':'#fff0b8');
    }
    function price(r,value,disabled){
      var badge={x:r.x+r.w-63*u,y:r.y+(r.h-30*u)/2,w:55*u,h:30*u};
      panel(badge,disabled?'#271d19':'#4c2c13',disabled?'#766044':'#a36b2d',7);
      text(value,badge.x+badge.w/2,badge.y+20*u,14,disabled?muted:gold,true,46*u,'center');
    }
    function check(x,y,color){
      ctx.strokeStyle=color;ctx.lineWidth=2*u;ctx.beginPath();ctx.moveTo(x-5*u,y);
      ctx.lineTo(x-u,y+4*u);ctx.lineTo(x+6*u,y-5*u);ctx.stroke();
    }
    function summary(){
      if(tw.type==='press')return row.waveGold+'g / wave · '+(row.killGold||0)+'g / kill';
      if(tw.type==='bellows')return '+'+Math.round((row.auraDmg||row.auraRate)*100)+'% '+(row.auraDmg?'damage':'fire rate')+' · '+row.range+' reach';
      return row.dmg+' damage · '+machineNumber(row.rate)+'/sec · '+row.range+' reach';
    }
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.textBaseline='alphabetic';
    G.panels.forEach(function(r){
      ctx.shadowColor='rgba(0,0,0,.62)';ctx.shadowBlur=9*u;ctx.shadowOffsetY=3*u;
      forgePlate(ctx,r,'util');
      ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    });
    var tx=G.tether.target.x;
    G.panels.forEach(function(r,i){
      var down=G.split?!i:G.placement==='above',ey=down?r.y+r.h:r.y;
      ctx.fillStyle='#efc47d';ctx.beginPath();ctx.moveTo(tx-10*u,ey);
      ctx.lineTo(tx+10*u,ey);ctx.lineTo(tx,ey+(down?-4:4)*u);ctx.closePath();ctx.fill();
    });
    var title=G.fork?'Final upgrade':m.confirmSell?'Sell machine?':m.aimMenu?'Target priority':tt.name;
    var subtitle=sub?tt.name:'Level '+(tw.level+1)+' of 3'+(tw.level===2?' · MAX':'');
    if(tw.jamT>0)subtitle='Jammed · machine stopped';
    var icon={x:G.x+11*u,y:G.y+8*u,w:38*u,h:38*u};
    panel(icon,gradient(icon,'#211714','#463121'),'#896a42',10);
    this._drawMachinePortrait(ctx,tw.type,tw.level,tw.fork||0,{x:icon.x+2*u,y:icon.y+u,w:34*u,h:34*u});
    text(title,G.x+57*u,G.y+24*u,14.5,cream,true,G.w-168*u);
    text(subtitle,G.x+57*u,G.y+40*u,11,tw.jamT>0?red:gold,false,G.w-168*u);

    var r=G.upgrade;
    if(G.fork){
      var selected=m.forkChoice===1?1:0,fk=tt.forks[selected],lines=machineForkLines(tw,fk);
      var mid=G.crew;
      text(MACHINE_PERK_LABELS[tw.type][selected],mid.x+4*u,mid.y+11*u,12,cream,true,mid.w-8*u);
      text(lines[0],mid.x+4*u,mid.y+26*u,11.5,muted,false,mid.w-8*u);
      text(lines[1],mid.x+4*u,mid.y+40*u,11.5,muted,false,mid.w-8*u);
    }else if(m.aimMenu){
      text('Raiders carrying stolen coins always go first.',G.aim.x+3*u,G.aim.y+26*u,11.5,muted,false,r.w-6*u);
    }else if(m.confirmSell){
      var refund=this._sellValue(tw);
      text('Remove this machine and its upgrades?',r.x+4*u,r.y+23*u,13,cream,true,r.w-8*u);
      text('Build gold   '+this.gold+'g  →  '+(this.gold+refund)+'g',r.x+4*u,r.y+44*u,13,gold,true,r.w-8*u);
    }else if(tw.level===2){
      ctx.fillStyle='#d5a956';ctx.fillRect(r.x+2*u,r.y+3*u,2*u,r.h-6*u);
      machineAbilityGlyph(ctx,tw.type,tw.fork||0,r.x+20*u,r.y+16*u,10*u);
      text(row.name,r.x+36*u,r.y+20*u,14,gold,true,r.w-43*u);
      text(MACHINE_PERK_LABELS[tw.type][tw.fork||0],r.x+11*u,r.y+36*u,11.5,cream,true,r.w-18*u);
      text('Base · '+summary(),r.x+11*u,r.y+52*u,11.5,muted,false,r.w-18*u);
    }
    if(!sub&&!G.aimed){
      text(tt.support?'Workshop support':'Automatic targeting',G.aim.x+4*u,G.aim.y+19*u,12.5,cream,true,G.aim.w-8*u);
      text('No target setting',G.aim.x+4*u,G.aim.y+35*u,11,muted,false,G.aim.w-8*u);
    }
    actions.forEach(function(a){
      var r=a.rect,x=r.x+11*u,w=r.w-22*u;
      if(a.id==='close'||a.id==='pause'){
        panel(r,gradient(r,'#46372d','#2a211d'),'#80664c');
        if(a.id==='pause'){
          ctx.fillStyle=cream;ctx.fillRect(r.x+15*u,r.y+8*u,5*u,13*u);ctx.fillRect(r.x+24*u,r.y+8*u,5*u,13*u);
        }else{
          ctx.strokeStyle=cream;ctx.lineWidth=2.2*u;ctx.beginPath();
          if(sub){ctx.moveTo(r.x+25*u,r.y+8*u);ctx.lineTo(r.x+18*u,r.y+15*u);ctx.lineTo(r.x+25*u,r.y+22*u);}
          else{ctx.moveTo(r.x+16*u,r.y+9*u);ctx.lineTo(r.x+28*u,r.y+21*u);ctx.moveTo(r.x+28*u,r.y+9*u);ctx.lineTo(r.x+16*u,r.y+21*u);}
          ctx.stroke();
        }
        text(a.id==='pause'?'Pause':sub?'Back':'Close',r.x+r.w/2,r.y+36*u,10.5,cream,false,40*u,'center');
      }else if(a.id==='upgrade'){
        brass(r,a.disabled);
        var detail=tw.level===0?a.detail.map(function(s){return s.replace(' attacks/sec','/sec').replace(' · affects nearby machines','');}):
          ['Choose one permanent path','Base · '+summary()];
        var short=row.upgradeCost-this.gold;
        var heading=tw.level===1?'Compare final upgrades':a.title;
        if(short>0)heading=tw.level===1?'Compare · Need '+short+'g more':'Level 2 · Need '+short+'g more';
        text(heading,x,r.y+18*u,13.5,a.disabled?cream:ink,true,w-55*u);
        text(detail[0],x,r.y+35*u,11.5,a.disabled?muted:'#42270d',false,w-55*u);
        text(detail[1],x,r.y+50*u,11.5,a.disabled?muted:'#42270d',false,w-55*u);
        price(r,a.price,a.disabled);
      }else if(a.id==='crew'){
        var assigned=this.hero.manTid===tw.tid,aboard=assigned&&this.hero.manned;
        panel(r,gradient(r,a.disabled?'#39312b':aboard?'#514126':'#533425','#30231b'),a.disabled?'#72604e':aboard?'#cead6a':'#ae7953');
        this._drawWickPortrait(ctx,{x:r.x+6*u,y:r.y+4*u,w:36*u,h:36*u},a.disabled);
        text(a.disabled?'Wick recovering':aboard?'Release Wick':assigned?'Cancel Wick’s order':'Send Wick here',r.x+50*u,r.y+18*u,13,a.disabled?muted:cream,true,r.w-74*u);
        var benefit=a.disabled?'Available when Wick recovers':aboard?tw.jamT>0?'Jammed · Wick clearing jam':'Wick aboard · bonus active':assigned?'Wick is on his way':tw.jamT>0?'Send Wick to clear the jam':tt.support?tw.type==='press'?'+50% gold income':'+60% aura strength':'+70% fire rate · +30% damage';
        text(benefit,r.x+50*u,r.y+34*u,11.5,a.disabled?muted:'#ffc18c',false,r.w-60*u);
        if(!a.disabled){
          if(aboard)check(r.x+r.w-17*u,r.y+14*u,gold);
          else{ctx.strokeStyle=gold;ctx.lineWidth=1.8*u;ctx.beginPath();ctx.moveTo(r.x+r.w-21*u,r.y+14*u);ctx.lineTo(r.x+r.w-11*u,r.y+14*u);if(!assigned){ctx.moveTo(r.x+r.w-16*u,r.y+9*u);ctx.lineTo(r.x+r.w-16*u,r.y+19*u);}ctx.stroke();}
        }
      }else if(a.id==='aim'){
        panel(r,'#342b24','#92764f');
        var cx=r.x+21*u,cy=r.y+22*u;
        ctx.strokeStyle=gold;ctx.lineWidth=1.5*u;ctx.beginPath();ctx.arc(cx,cy,7*u,0,6.283);
        ctx.moveTo(cx-11*u,cy);ctx.lineTo(cx+11*u,cy);ctx.moveTo(cx,cy-11*u);ctx.lineTo(cx,cy+11*u);ctx.stroke();
        text('Aim · '+AIM_MODES[tw.targeting|0],r.x+39*u,r.y+18*u,12.5,cream,true,r.w-46*u);
        text('Change priority ›',r.x+39*u,r.y+34*u,11,muted,false,r.w-46*u);
      }else if(a.id==='sell'){
        panel(r,'#35221e','#a76a50');
        text('Sell…',x,r.y+18*u,13,red,true,w);
        text(this._sellValue(tw)+'g refund',x,r.y+34*u,11.5,muted,false,w);
      }else if(/^preview[01]$/.test(a.id)){
        var option=Number(a.id.slice(-1)),chosen=option===selected;
        panel(r,chosen?'#58422a':'#30261f',chosen?gold:'#806548');
        this._drawMachinePortrait(ctx,tw.type,2,option,{x:r.x+7*u,y:r.y+2*u,w:r.w-14*u,h:37*u});
        machineAbilityGlyph(ctx,tw.type,option,r.x+r.w-16*u,r.y+17*u,10*u);
        text(a.title,r.x+r.w/2,r.y+52*u,12.5,chosen?gold:cream,true,r.w-12*u,'center');
        if(chosen)check(r.x+15*u,r.y+15*u,gold);
      }else if(/^aim[0-3]$/.test(a.id)){
        var ai=Number(a.id.slice(-1)),on=ai===(tw.targeting|0);
        panel(r,on?'#58422a':'#30261f',on?gold:'#806548');
        text(a.title,x,r.y+r.h/2-3*u,13,on?gold:cream,true,w-14*u);
        text(['Closest to hoard','Most health','Newest arrival','Healers first'][ai],x,r.y+r.h/2+13*u,11.5,muted,false,w);
        if(on)check(r.x+r.w-15*u,r.y+r.h/2-7*u,gold);
      }else if(/^fork[01]$/.test(a.id)){
        brass(r,a.disabled);
        text(a.title,x,r.y+18*u,13.5,a.disabled?cream:ink,true,w-55*u);
        text(a.disabled?'Need '+(row.upgradeCost-this.gold)+'g more':'Permanent · Level 3 of 3',x,r.y+34*u,11.5,a.disabled?muted:'#42270d',false,w-55*u);
        price(r,row.upgradeCost+'g',a.disabled);
      }else if(a.id==='confirmSell'){
        panel(r,'#3b211b','#cc775d');
        text('Sell for '+this._sellValue(tw)+'g',r.x+r.w/2,r.y+27*u,14,red,true,w,'center');
      }else if(a.id==='keep'){
        brass(r,false);
        text('Keep machine',r.x+r.w/2,r.y+27*u,14,ink,true,w,'center');
      }
    },this);
    ctx.restore();
  };

  Game.prototype._drawWorkshopWick = function (ctx,img,cx,base,hh,flip) {
    var hw=hh*img.width/img.height;
    ctx.save();ctx.translate(cx,base);ctx.scale(flip,1);
    if(!ART.images.hero_title || !this._drawFootWick(ctx,img,'front',hh,hw,{mode:'idle',workshop:true}))
      ctx.drawImage(img,-hw/2,-hh,hw,hh);
    ctx.restore();
  };

  Game.prototype._drawTitle = function (ctx) {
    var v = this.view, G=this._titleGeom(), u=1/(this.view.scale||1);
    var t = RM ? 0 : wickTime(this);
    var X = -v.ox - 60, Y = -v.oy - 60, W = v.w + 120, H = v.h + 120;

    ctx.fillStyle = '#0c0705';
    ctx.fillRect(X, Y, W, H);
    if (ART.images.bg) {
      var bi = ART.images.bg;
      var bs = Math.max(v.w / bi.width, v.h / bi.height);
      ctx.drawImage(bi, -v.ox + (v.w - bi.width * bs) / 2, -v.oy + (v.h - bi.height * bs) / 2,
                    bi.width * bs, bi.height * bs);
      drawPaintedFire(ctx,bi,'cavern',-v.ox+(v.w-bi.width*bs)/2,-v.oy+(v.h-bi.height*bs)/2,bi.width*bs,bi.height*bs,t,.31,0,true);
    }
    var sg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    sg.addColorStop(0.00, 'rgba(12,7,5,0.34)');
    sg.addColorStop(0.28, 'rgba(12,7,5,0.52)');
    sg.addColorStop(0.46, 'rgba(11,6,4,0.84)');
    sg.addColorStop(1.00, 'rgba(8,4,3,0.93)');
    ctx.fillStyle = sg; ctx.fillRect(X, Y, W, H);
    var heat = 0.13 + 0.035 * Math.sin(t * 1.9) + 0.020 * Math.sin(t * 4.3);
    var forgeEdge = 301;
    if (!this._titleGlow) {
      var glow = document.createElement('canvas');
      glow.width = glow.height = forgeEdge;
      var light = glow.getContext('2d'), mid = forgeEdge / 2;
      var fg = light.createRadialGradient(mid, mid, 5, mid, mid, 150);
      fg.addColorStop(0.00, 'rgba(255,150,62,1)');
      fg.addColorStop(0.55, 'rgba(214,69,69,0.42)');
      fg.addColorStop(1.00, 'rgba(255,120,40,0)');
      light.fillStyle = fg;
      light.fillRect(0, 0, forgeEdge, forgeEdge);
      this._titleGlow = glow;
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = heat;
    ctx.drawImage(this._titleGlow, 196 - forgeEdge, 236 - forgeEdge, forgeEdge * 2, forgeEdge * 2);
    ctx.restore();
    var vBot = (v.h || WORLD_H) - (v.oy || 0);
    var vR = Math.sqrt(Math.pow(WORLD_W / 2, 2) +
                       Math.pow(Math.max(360 - (-(v.oy || 0)), vBot - 360), 2));
    var vg = ctx.createRadialGradient(210, 360, vR * 0.3191, 210, 360, vR);
    vg.addColorStop(0.00, 'rgba(6,3,2,0)');
    vg.addColorStop(0.62, 'rgba(6,3,2,0.30)');
    vg.addColorStop(1.00, 'rgba(4,2,1,0.86)');
    ctx.fillStyle = vg; ctx.fillRect(X, Y, W, H);

    embers(ctx, t, 0, 18, 1.0, 1.0);

    if(G.compactArt){
      var brandY=G.artTop,artH=300*G.artScale;
      var signH=Math.min(54*u,artH),sy=brandY+(artH-signH)/2;
      signPlate(ctx,v,210-105*u,sy,210*u,signH,false);
      signTitle(ctx,'HOARDLING',210,sy+signH/2+1*u,23*u,t);
      workshopGear(ctx,210,sy+signH/2+1*u,23*u);
      trackedCaps(ctx,'Wick’s workshop',210,sy+signH/2+16*u,10.5*u,'#ebcc91',1.4*u);
      var compactWick=this._myPlate(ART.images.hero_title||ART.images.hero);
      if(compactWick){
        var ch=Math.min(artH,70*u);
        var coins=this._slotPlate('hoard','mound'), floor=brandY+(artH+ch)/2;
        if(coins)ctx.drawImage(coins,210-145*u,floor-.24*ch,54*u,.32*ch);
        this._drawWorkshopWick(ctx,compactWick,210-118*u,floor,ch,-1);
      }
      if(ART.images.torch){
        var lamp=ART.images.torch,lh=Math.min(artH,70*u),lw=lh*lamp.width/lamp.height;
        ctx.drawImage(lamp,210+119*u-lw/2,brandY+(artH-lh)/2,lw,lh);
      }
    }else{
    ctx.save();ctx.translate(210,G.artTop);ctx.scale(G.artScale,G.artScale);ctx.translate(-210,-26);
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px Georgia, serif';
    var fs = Math.min(54, 54 * 300 / ctx.measureText('HOARDLING').width);
    ctx.font = 'bold ' + fs.toFixed(1) + 'px Georgia, serif';
    var plateW = Math.max(300, ctx.measureText('HOARDLING').width + 44);
    var px = 210 - plateW / 2, py = 26, ph = 78, ch = 16;
    var chTop = 26 + (-(v.oy || 0) - G.artTop) / G.artScale - 12;
    for (var cxi = 0; cxi < 2; cxi++) {
      var chx = cxi ? 285 : 135;
      var cg = ctx.createLinearGradient(0, chTop, 0, py);
      cg.addColorStop(0, '#8f7038'); cg.addColorStop(1, '#d4a840');
      ctx.strokeStyle = cg; ctx.lineWidth = 2;
      for (var lky = py - 6; lky > chTop; lky -= 9) {
        ctx.beginPath(); ctx.ellipse(chx, lky, 3.5, 4.5, 0, 0, 6.283); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    var pg = ctx.createRadialGradient(210, 64, 0, 210, 64, 190);
    pg.addColorStop(0, 'rgba(255,150,62,0.10)'); pg.addColorStop(1, 'rgba(255,150,62,0)');
    ctx.fillStyle = pg; ctx.fillRect(19,-127,382,382);
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    var spread = Math.max(1, Math.min(1.36, 218*u/(plateW*G.artScale)));
    ctx.translate(210,py);ctx.scale(spread,1+(spread-1)*.32);ctx.translate(-210,-py);
    var bg2 = ctx.createLinearGradient(0, py, 0, py + ph);
    bg2.addColorStop(0, 'rgba(46,28,18,0.92)'); bg2.addColorStop(1, 'rgba(18,10,8,0.95)');
    ctx.fillStyle = bg2; platePath(ctx, px, py, plateW, ph, ch); ctx.fill();
    ctx.strokeStyle = 'rgba(212,168,64,0.62)'; ctx.lineWidth = 2;
    platePath(ctx, px + 1, py + 1, plateW - 2, ph - 2, ch); ctx.stroke();
    for (var rvi = 0; rvi < 4; rvi++) {
      var rvx = px + (rvi % 2 ? plateW - 22 : 22), rvy = py + (rvi < 2 ? 18 : ph - 18);
      ctx.fillStyle = '#d4a840';
      ctx.beginPath(); ctx.arc(rvx, rvy, 2.4, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.arc(rvx, rvy, 2.4, 0.5, 2.6); ctx.fill();
    }

    var bx = 210, by = 76;
    ctx.fillStyle = 'rgba(8,4,3,0.78)'; ctx.fillText('HOARDLING', bx, by + 3);
    ctx.strokeStyle = '#5b2a10'; ctx.lineWidth = 3.5; ctx.lineJoin = 'round';
    ctx.strokeText('HOARDLING', bx, by);
    var mg = ctx.createLinearGradient(0, by - fs * 0.72, 0, by + fs * 0.10);
    mg.addColorStop(0.00, '#fff3cf'); mg.addColorStop(0.42, '#ffd75e');
    mg.addColorStop(0.78, '#e8a02a'); mg.addColorStop(1.00, '#b96a12');
    ctx.fillStyle = mg; ctx.fillText('HOARDLING', bx, by);
    var hg = ctx.createLinearGradient(0, by - fs * 0.72, 0, by + fs * 0.10);
    hg.addColorStop(0.00, 'rgba(255,255,235,0.55)');
    hg.addColorStop(0.30, 'rgba(255,255,235,0.10)');
    hg.addColorStop(0.46, 'rgba(255,255,235,0)');
    ctx.fillStyle = hg; ctx.fillText('HOARDLING', bx, by);
    ctx.strokeStyle = 'rgba(255,225,160,0.42)'; ctx.lineWidth = 1;
    ctx.strokeText('HOARDLING', bx, by);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,190,90,' + (0.10 + 0.06 * Math.sin(t * 1.7)).toFixed(3) + ')';
    ctx.fillText('HOARDLING', bx, by);
    ctx.globalCompositeOperation = 'source-over';
    workshopGear(ctx,bx,by,fs);
    ctx.font = 'bold '+Math.max(11,9.5*u/G.artScale)+'px system-ui, sans-serif';
    ctx.fillStyle = '#ebcc91';
    var eb = "WICK'S WORKSHOP", ebw = 0, ebi;
    for (ebi = 0; ebi < eb.length; ebi++) ebw += ctx.measureText(eb[ebi]).width + 2.6;
    var ebx = 210 - ebw / 2;
    for (ebi = 0; ebi < eb.length; ebi++) {
      ctx.textAlign = 'left';
      ctx.fillText(eb[ebi], ebx, 96);
      ebx += ctx.measureText(eb[ebi]).width + 2.6;
    }
    ctx.textAlign = 'center';

    ctx.restore();
    var torch = ART.images.torch;
    if (torch) {
      for (var ti = 0; ti < 2; ti++) {
        var tw = ti ? 56 : 72, th = tw * (torch.height / torch.width);
        var tx = ti ? 352 : 2, tbase = ti ? 282 : 300;
        var amp = ti ? 0.5 : 1, phz = ti ? 1.9 : 0;
        ctx.globalCompositeOperation = 'lighter';
        var glowX = tx + tw / 2, glowY = tbase - th * 0.62;
        var glowRadius = ti ? 76 : 110, glowEdge = glowRadius + 1;
        var tg = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, glowRadius);
        tg.addColorStop(0, 'rgba(255,150,62,' +
          ((0.30 + 0.10 * Math.sin(t * 3.1 + phz)) * amp).toFixed(3) + ')');
        tg.addColorStop(1, 'rgba(255,150,62,0)');
        ctx.fillStyle = tg;
        ctx.fillRect(glowX - glowEdge, glowY - glowEdge, glowEdge * 2, glowEdge * 2);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = ti ? 0.72 : 1;
        drawPaintedFire(ctx,torch,'torch',tx,tbase-th,tw,th,t,phz,0);
        ctx.globalAlpha = 1;
        var fx0 = tx + tw / 2, fy0 = tbase - th * 0.80;
        var lick = 0.55 + 0.28 * Math.sin(t * 7.3 + phz) + 0.17 * Math.sin(t * 11.9 + phz);
        ctx.globalCompositeOperation = 'lighter';
        var core = ctx.createRadialGradient(fx0, fy0, 0, fx0, fy0, (ti ? 15 : 21) * lick);
        core.addColorStop(0, 'rgba(255,244,206,' + (0.50 * amp).toFixed(3) + ')');
        core.addColorStop(0.45, 'rgba(255,166,60,' + (0.30 * amp).toFixed(3) + ')');
        core.addColorStop(1, 'rgba(255,120,30,0)');
        ctx.fillStyle = core;
        ctx.beginPath(); ctx.arc(fx0, fy0, (ti ? 15 : 21) * lick, 0, 6.283); ctx.fill();
        for (var sk = 0; sk < (ti ? 3 : 5); sk++) {
          var sf = (sk * 0.6180339887) % 1;
          var sp4 = (t * (0.30 + 0.22 * sf) + sf) % 1;
          var sa = Math.sin(sp4 * Math.PI); sa *= sa * 0.75 * amp;
          var sx4 = fx0 + Math.sin(t * (1.3 + sf) + sk * 2.1) * (5 + 9 * sf);
          var sy4 = fy0 - sp4 * (ti ? 52 : 74);
          ctx.fillStyle = 'rgba(255,' + (170 + ((60 * sf) | 0)) + ',90,' + sa.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(sx4, sy4, 1.1 + 1.5 * sf, 0, 6.283); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
        var pool = ctx.createRadialGradient(fx0, tbase - 4, 2, fx0, tbase - 4, tw * 0.95);
        pool.addColorStop(0, 'rgba(255,150,60,' + (0.20 * amp * lick).toFixed(3) + ')');
        pool.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = pool;
        ctx.save(); ctx.translate(fx0, tbase - 4); ctx.scale(1, 0.30);
        ctx.beginPath(); ctx.arc(0, 0, tw * 0.95, 0, 6.283); ctx.fill(); ctx.restore();
      }
    }
    var mound = this._slotPlate('hoard', 'mound');
    if (mound) {
      var mBaseY=300,mH=174,mW=mH*mound.width/mound.height;
      var mX = 210 - mW / 2;
      ctx.globalAlpha = 0.83;
      ctx.drawImage(mound, mX, mBaseY - mH, mW, mH);
      ctx.globalAlpha = 1;
    }
    var occlusion=ctx.createRadialGradient(196,207,14,196,207,83);
    occlusion.addColorStop(0,'rgba(23,8,4,.54)');occlusion.addColorStop(1,'rgba(23,8,4,0)');
    ctx.fillStyle=occlusion;ctx.fillRect(112,123,168,168);
    ctx.save();
    ctx.translate(210, 262);
    ctx.scale(1, 0.20);
    var cgA = ctx.createRadialGradient(0, 0, 2, 0, 0, 40);
    cgA.addColorStop(0, 'rgba(4,2,1,0.72)'); cgA.addColorStop(1, 'rgba(4,2,1,0)');
    ctx.fillStyle = cgA; ctx.beginPath(); ctx.arc(0, 0, 40, 0, 6.283); ctx.fill();
    var cgB = ctx.createRadialGradient(6, 0, 8, 6, 0, 84);
    cgB.addColorStop(0, 'rgba(6,3,2,0.42)'); cgB.addColorStop(1, 'rgba(6,3,2,0)');
    ctx.fillStyle = cgB; ctx.beginPath(); ctx.arc(6, 0, 84, 0, 6.283); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var bnc = ctx.createRadialGradient(210, 252, 6, 210, 252, 96);
    bnc.addColorStop(0, 'rgba(255,196,86,' + (0.20 + 0.05 * Math.sin(t * 1.6)).toFixed(3) + ')');
    bnc.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = bnc;
    ctx.beginPath(); ctx.arc(210, 252, 96, 0, 6.283); ctx.fill();
    ctx.restore();
    var wick = this._myPlate(ART.images.hero_title || ART.images.hero);
    if (wick) {
      var signBase=py+ph*(1+(spread-1)*.32);
      var wh=Math.min(153,265-signBase-5*u/G.artScale);
      this._drawWorkshopWick(ctx,wick,210,265,wh,1);
    }
    if (mound) {
      var lH=mH,lW=mW,lX=mX;
      var lip = (this._titleLipSrc === mound) ? this._titleLip : null;
      if (!lip) {
        lip = document.createElement('canvas');
        lip.width = mound.width; lip.height = Math.round(mound.height * 0.22);
        var lx = lip.getContext('2d');
        lx.drawImage(mound, 0, mound.height * 0.78, mound.width, lip.height,
                     0, 0, lip.width, lip.height);
        lx.globalCompositeOperation = 'destination-out';
        var lg = lx.createLinearGradient(0, 0, 0, lip.height * 0.38);
        lg.addColorStop(0, 'rgba(0,0,0,1)');
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        lx.fillStyle = lg;
        lx.fillRect(0, 0, lip.width, lip.height * 0.38);
        this._titleLip = lip; this._titleLipSrc = mound;
      }
      ctx.drawImage(lip, lX, 300 - lH * 0.22, lW, lH * 0.22);
    }
    embers(ctx, t, 18, 22, 1.4, 0.70);

    ctx.font = 'italic '+Math.max(16,11.5*u/G.artScale)+'px Georgia, serif';
    inkText(ctx, 'Too young for dragonfire, so he built his own.', 210, 326, '#ffc88a', 5, 2);

    ctx.restore();
    }

    function sectionLabel(y, label) {
      ctx.save();
      var font = Math.max(11.5,10.5*u), track = 1.6*u;
      ctx.font = 'bold '+font+'px system-ui, sans-serif';
      var half = (ctx.measureText(label).width+(label.length-1)*track)/2+11*u;
      for (var side=-1;side<=1;side+=2) {
        var end=210+side*half, edge=210+side*190;
        var rail=ctx.createLinearGradient(edge,0,end,0);
        rail.addColorStop(0,'rgba(203,149,67,.04)');rail.addColorStop(1,'#b58343');
        ctx.fillStyle=rail;ctx.fillRect(edge,y-u/2,end-edge,u);
        ctx.save();ctx.translate(end,y);ctx.rotate(Math.PI/4);
        ctx.fillStyle='#e8bb72';ctx.fillRect(-2*u,-2*u,4*u,4*u);ctx.restore();
      }
      trackedCaps(ctx,label,210,y+font*.36,font,'#f0c580',track);
      ctx.restore();
    }
    function rating(x,y,r,earned) {
      if (earned) {
        if(!workshopIcon(ctx,'star',x,y,r*2.14))starCoin(ctx,x,y,r,true);
        return;
      }
      ctx.save();ctx.translate(x,y);
      ctx.fillStyle='#311b13';ctx.strokeStyle='#dea65c';ctx.lineWidth=1.1*u;
      ctx.lineJoin='round';ctx.beginPath();
      for(var i=0;i<10;i++){
        var a=(i-2.5)*Math.PI/5,d=i%2?r*.51:r;
        ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d);
      }
      ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    }
    sectionLabel(G.ruleY, 'CAMPAIGN');
    var railX=G.rows[0].x+2,first=G.rows[0],last=G.rows[G.rows.length-1];
    ctx.fillStyle='#73552f';
    ctx.fillRect(railX-1.5,first.y+first.h/2,3,last.y-first.y+(last.h-first.h)/2);
    var next = this._nextLevel(), checkpoint = this.campaignCheckpoint();
    for (var li = 0; li < G.rows.length; li++) {
      var r = G.rows[li], open = Save.unlocked(li), stars=Save.data.stars[li]|0;
      var cy=r.y+r.h/2, tx=r.x+32;
      if (open && li===next) {
        var pulse = RM ? .65 : .64 + .16*Math.sin(t*2.2);
        ctx.strokeStyle='rgba(255,214,114,'+pulse.toFixed(3)+')';
        ctx.lineWidth=2;rr(ctx,r.x-3,r.y-3,r.w+6,r.h+6,15);ctx.stroke();
      }
      forgePlate(ctx,r,!open?'lock':r.big?'ember':'util');
      chapterScene(ctx,r,li,open);
      numeralSeal(ctx,r.x+2,cy,li+1,open);
      ctx.beginPath();ctx.arc(r.x+2,cy,15,0,Math.PI*2);
      ctx.strokeStyle=open?'#f8da8d':'#897456';ctx.lineWidth=1;ctx.stroke();
      if (!open) {
        ctx.font='bold 17px Georgia, serif';
        ctx.fillStyle='#eee0c9';ctx.fillText(String(li+1),r.x+2,cy+6);
      }
      ctx.textAlign='left';
      if (r.big) {
        var resume = checkpoint && checkpoint.level === li;
        var action=resume?'RESUME · WAVE '+checkpoint.wave:stars?'PLAY AGAIN':li===0?'START CAMPAIGN':li===3?'PLAY · TWO ENTRANCES':'CONTINUE CAMPAIGN';
        var labelY=cy-7*u;
        ctx.beginPath();ctx.moveTo(tx,labelY-9*u);ctx.lineTo(tx+8*u,labelY-4*u);ctx.lineTo(tx,labelY+u);
        ctx.closePath();ctx.fillStyle='#ffe5a7';ctx.fill();
        ctx.font='bold '+Math.max(11.5,11*u)+'px system-ui, sans-serif';
        inkText(ctx,action,tx+13*u,labelY,'#fff0c6',4,1);
        ctx.font='bold '+Math.max(19,15*u)+'px system-ui, sans-serif';
        inkText(ctx,MAPS[li].name,tx,cy+14*u,'#fff9ee',4,1.5);
      } else {
        ctx.font='bold '+Math.max(16,14*u)+'px system-ui, sans-serif';
        inkText(ctx,MAPS[li].name,tx,cy-2*u,open?'#fff1d7':'#dbccb7',3,1);
        ctx.font=Math.max(12,11.5*u)+'px system-ui, sans-serif';
        var hint=!open?'Win keep '+li+' to unlock':stars>=3?'Mastered · Replay':stars?'Replay for more stars':'Play this keep';
        inkText(ctx,hint,tx,cy+14*u,open?'#e3c193':'#c7b397',3,1);
      }
      if(open){
        for(var si=0;si<3;si++)rating(r.x+r.w-72+si*22,cy,r.big?10:9,si<stars);
      } else if(!workshopIcon(ctx,'lock',r.x+r.w-28,cy,25*u))lockGlyph(ctx,r.x+r.w-28,cy,1.35,'#b09a7e');
      ctx.textAlign='center';
    }

    function challenge(r,kind,label,detail) {
      forgePlate(ctx,r,kind==='friends'?'tide':'brasslit');
      var cx=r.x+r.w/2,cy=r.y+r.h/2,compact=r.h<66*u;
      var iy=r.y+r.h*.251,sz=compact?.74:1;
      if(!workshopIcon(ctx,kind,cx,iy,Math.min(38*u,r.h*.385)*(kind==='friends'?1.1:1))) {
        ctx.save();ctx.translate(cx,iy);ctx.scale(sz*u,sz*u);
        ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=1.7;
        ctx.strokeStyle='#ffe1a0';ctx.fillStyle='#ffcf65';
        if(kind==='daily'){
          ctx.beginPath();ctx.arc(0,3,6,Math.PI,2*Math.PI);ctx.fill();
          ctx.beginPath();
          for(var i=0;i<=6;i++){
            var a=i*Math.PI/6;
            ctx.moveTo(Math.cos(a)*8.3,3-Math.sin(a)*8.3);ctx.lineTo(Math.cos(a)*11,3-Math.sin(a)*11);
          }
          ctx.moveTo(-10,6);ctx.lineTo(10,6);ctx.moveTo(-5,9);ctx.lineTo(5,9);ctx.stroke();
        }else{
          if(kind==='friends'){
            for(var j=1;j>=0;j--){
              ctx.save();ctx.translate(j?5:-4,j?-1:1);
              ctx.fillStyle=j?'#88e7ee':'#fff4d3';ctx.strokeStyle='#104655';ctx.lineWidth=1.4;
              ctx.beginPath();ctx.arc(0,-4,4.5,0,2*Math.PI);ctx.fill();ctx.stroke();
              ctx.beginPath();ctx.moveTo(-7.5,8);ctx.bezierCurveTo(-7.5,-1.5,7.5,-1.5,7.5,8);
              ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
            }
          }else for(var d=-1;d<=1;d+=2){
            ctx.save();ctx.scale(d,1);ctx.rotate(.48);
            ctx.beginPath();ctx.moveTo(0,10);ctx.lineTo(0,-10);ctx.stroke();
            ctx.fillStyle=d<0?'#ffcb69':'#ffede2';ctx.beginPath();ctx.moveTo(1,-9);
            ctx.lineTo(11,-9);ctx.lineTo(8,-5);ctx.lineTo(11,-1);ctx.lineTo(1,-1);ctx.fill();
            ctx.restore();
          }
        }
        ctx.restore();
      }
      ctx.font='bold '+Math.max(15,13*u)+'px system-ui, sans-serif';
      inkText(ctx,label,cx,cy+Math.min(9*u,r.h*.137),'#fff6df',4,1.5);
      ctx.font=Math.max(12,11*u)+'px system-ui, sans-serif';
      inkText(ctx,detail,cx,cy+Math.min(25*u,r.h*.37),'#ffe1ab',3,1);
    }
    sectionLabel(G.tonightY,'MORE WAYS TO PLAY');
    var todayBest=Save.data.daily.day===dayNumber()?Save.data.daily.best:0;
    challenge(G.daily,'daily','DAILY SIEGE',todayBest?'Today · '+todayBest:Save.data.dailyBestWave?'Best wave '+Save.data.dailyBestWave:'Endless waves');
    challenge(G.friends,'friends','FRIENDS',Friends.invited()?'Invitation':'Live & local');
    challenge(G.duel,'duel','AI DUEL','Four rivals');

    var fAvail = Save.forgeAvailable();
    var anyWon = Save.starsTotal() > 0;
    var tDone = 0;
    for (var tb = 0; tb < CAMPAIGN_MAPS; tb++) { var tRow = Save.data.trials[tb] || {}; for (var tk in tRow) tDone++; }
    if (G.bar) {
      forgePlate(ctx, G.bar, 'util');
      for (var dv = 1; dv < 4; dv++) {
        var dx = G.pills[dv].x;
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath(); ctx.moveTo(dx, G.bar.y + 11); ctx.lineTo(dx, G.bar.y + G.bar.h - 11); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,214,140,0.10)';
        ctx.beginPath(); ctx.moveTo(dx + 1, G.bar.y + 11); ctx.lineTo(dx + 1, G.bar.y + G.bar.h - 11); ctx.stroke();
      }
    }
    var PF = Math.max(12,11*u);
    for (var pi = 0; pi < 4; pi++) {
      var pl = G.pills[pi];
      var live = pi === 1 ? anyWon : true;
      if (!G.bar) forgePlate(ctx, pl, 'util');
      var pcx = pl.x + pl.w / 2, pcy = pl.y + pl.h / 2;
      var nameY=pl.y+pl.h*.654,numY=pl.y+pl.h*.875,ICO=pl.y+pl.h*.255;
      var stampSize=Math.min(32*u,pl.h*.415);
      ctx.font = 'bold ' + PF + 'px system-ui, sans-serif';
      if (pi === 0) {
        if(!workshopIcon(ctx,'forge',pcx,ICO,stampSize))starCoin(ctx,pcx,ICO,Math.max(10,8*u),true);
        inkText(ctx, 'FORGE', pcx, nameY,
                '#ffe9c4', 3, 1);
        ctx.font=Math.max(10,10.5*u)+'px system-ui, sans-serif';
        inkText(ctx, fAvail>0?fAvail+(fAvail===1?' star':' stars'):'Upgrades', pcx, numY, fAvail>0?'#ffd75e':'#dbc4a0', 3, 1);
      } else if (pi === 1) {
        ctx.save();
        if(!live)ctx.globalAlpha*=.68;
        var scroll=workshopIcon(ctx,'trials',pcx,ICO,stampSize);
        ctx.restore();
        if(!live && scroll)workshopIcon(ctx,'lock',pcx+stampSize*.36,ICO+stampSize*.16,stampSize*.57);
        if(!scroll){
          if(!live)lockGlyph(ctx,pcx,ICO,1.35,'#c7b499');
          else{
            ctx.fillStyle='#f2ca73';rr(ctx,pcx-9,ICO-9,18,18,3);ctx.fill();
            ctx.fillStyle='#503316';
            for(var line=0;line<3;line++)ctx.fillRect(pcx-5,ICO-5+line*4,line===2?7:10,2);
          }
        }
        ctx.font = 'bold ' + PF + 'px system-ui, sans-serif';
        inkText(ctx, 'TRIALS', pcx, nameY, live ? '#ffe9c4' : '#c7b499', 3, 1);
        if (live) inkText(ctx, tDone + '/' + (TRIAL_ORDER.length * CAMPAIGN_MAPS),
                          pcx, numY, '#ffd75e', 3, 1);
        else {ctx.font=10.5*u+'px system-ui, sans-serif';inkText(ctx,'Win a keep',pcx,numY,'#ceb99a',3,1);}
      } else if (pi === 2) {
        var mk = Save.data.marks | 0;
        if(!workshopIcon(ctx,'cavern',pcx,ICO,stampSize*1.05))hoardMarkGlyph(ctx,pcx,ICO,10);
        ctx.font = 'bold ' + PF + 'px system-ui, sans-serif';
        inkText(ctx, 'CAVERN', pcx, nameY,
                '#ffe9c4', 3, 1);
        var wallet=mk>=1000000?(Math.floor(mk/100000)/10)+'m':mk>=10000?Math.floor(mk/1000)+'k':String(mk);
        ctx.font=10.5*u+'px system-ui, sans-serif';inkText(ctx,mk>0?wallet+' marks':'Styles',pcx,numY,mk>0?'#ffd75e':'#dbc4a0',3,1);
      } else {
        var mix = Sfx.mixLabel();
        if(!workshopIcon(ctx,'audio',pcx,ICO,stampSize))drawSpeaker(ctx,pcx-4,ICO,mix==='Muted');
        else if(mix==='Muted'){
          ctx.save();ctx.translate(pcx,ICO);ctx.lineCap='round';
          ctx.beginPath();ctx.moveTo(-stampSize*.36,-stampSize*.36);ctx.lineTo(stampSize*.36,stampSize*.36);
          ctx.strokeStyle='#381817';ctx.lineWidth=4*u;ctx.stroke();
          ctx.strokeStyle='#ff735d';ctx.lineWidth=2*u;ctx.stroke();ctx.restore();
        }
        ctx.font = 'bold ' + PF + 'px system-ui, sans-serif';
        inkText(ctx, 'AUDIO', pcx, nameY, '#ffe9c4', 3, 1);
        ctx.font=10.5*u+'px system-ui, sans-serif';
        inkText(ctx, mix, pcx, numY, mix === 'Muted' ? '#f6b891' : '#dbc4a0', 3, 1);
      }
    }

    ctx.font = 'bold '+10.5*u+'px system-ui, sans-serif';
    var links = G.legal.concat([G.help]);
    for (var lgd = 0; lgd < links.length; lgd++) {
      var LG = links[lgd], lgx = LG.x + LG.w / 2, lgb = LG.y + LG.h / 2 + 4;
      ctx.textAlign = 'center';
      inkText(ctx, LG.label, lgx, lgb, '#f2d7ac', 4, 1);
      var lgw = ctx.measureText(LG.label).width;
      ctx.fillStyle = 'rgba(255,233,196,0.34)';
      ctx.fillRect(lgx - lgw / 2, lgb + 3, lgw, 1);
    }
    ctx.textAlign = 'left';
  };


  function cavernRoomGeom(v,index) {
    var scale=v.scale||1,minH=Math.max(60,44/scale);
    var top=(v.safeT||0)-(v.oy||0),backY=roomBackY(v,54);
    var compact=backY-top<646;
    var head=top+(compact?39:clamp((backY-top-650)*.22+46,46,72));
    var tabY=head+(compact?56:78),tabs=[],gap=6;
    var pitch=(WORLD_W-24+gap)/SLOTS.length;
    for(var i=0;i<SLOTS.length;i++){
      var x=12+i*pitch;
      tabs.push({x:x,y:tabY,w:pitch-gap,h:54,
                 hx:x-gap/2,hy:tabY-(minH-54)/2,hw:pitch,hh:minH});
    }
    var preview={x:12,y:tabY+(compact?62:65),w:WORLD_W-24,h:128};
    var ah=Math.max(58,44/scale),ay=preview.y+60;
    var count=(SLOTS[index|0]||SLOTS[0]).items.length,rows=Math.ceil(count/2);
    var gridY=preview.y+(compact?136:142),cards=[],spacing=compact?6:9;
    var height=(backY-(compact?32:38)-gridY-spacing*(rows-1))/rows;
    for(i=0;i<count;i++){
      var cx=(i===count-1&&count%2)?WORLD_W/2-96:12+(i%2)*204;
      var cy=gridY+Math.floor(i/2)*(height+spacing);
      cards.push({x:cx,y:cy,w:192,h:height,hx:cx-3,hy:cy,hw:198,hh:height});
    }
    return {head:head,compact:compact,tabs:tabs,cards:cards,preview:preview,
      action:{x:174,y:ay,w:222,h:ah,hx:174,hy:ay,hw:222,hh:ah},
      rewards:uiBtn(scale,12,backY,192,54),
      back:uiBtn(scale,216,backY,192,54)};
  }

  var chapterViews=[];
  function chapterScene(ctx,r,level,open) {
    var src=ART.images.chapter_art;
    if(!src || !src.width || typeof document==='undefined')return;
    var w=Math.round((r.w-4)*2.5),h=Math.round((r.h-4)*2.5),slot=chapterViews[level];
    if(!slot || slot.source!==src || slot.open!==open || slot.w!==w || slot.h!==h){
      var sheet=document.createElement('canvas');
      sheet.width=w;sheet.height=h;
      var c=sheet.getContext('2d'),focus=[.575,.57,.56,.51][level];
      var dw=Math.min(w*.74,h*4.13),cx=w*(open?.674:.754);
      var sy=[2,316,631,945][level]/1254, sh=[306,306,304,307][level]/1254;
      rr(c,0,0,w,h,24);c.clip();
      c.drawImage(src,0,sy*src.height,src.width,sh*src.height,cx-dw*focus,0,dw,h);
      c.globalCompositeOperation='destination-in';
      var veil=c.createLinearGradient(0,0,w,0);
      veil.addColorStop(0,'transparent');
      veil.addColorStop(Math.max(.435,(cx-dw*focus)/w+.008),'transparent');
      veil.addColorStop(open?.61:.65,'rgba(0,0,0,.74)');
      veil.addColorStop(open?.704:.8,'#000');
      var end=Math.min(1,(cx+dw*(1-focus))/w-.008);
      veil.addColorStop(Math.min(end-.025,open?.814:.92),'rgba(0,0,0,.39)');
      veil.addColorStop(end,'transparent');
      c.fillStyle=veil;c.fillRect(0,0,w,h);
      slot=chapterViews[level]={source:src,open:open,w:w,h:h,sheet:sheet};
    }
    ctx.save();ctx.globalAlpha*=open?.93:.66;
    ctx.drawImage(slot.sheet,r.x+2,r.y+2,r.w-4,r.h-4);
    ctx.restore();
  }

  var workshopFrames = {
    forge:[17,38,392,367], trials:[432,36,377,372], cavern:[853,23,365,377],
    audio:[15,439,385,340], daily:[437,433,372,359], friends:[833,460,400,328],
    duel:[10,848,406,358], lock:[460,829,322,398], star:[836,839,391,372]
  };
  var workshopStampCache = new WeakMap();
  function workshopStamp(key) {
    var src=ART.images.workshop_icons, f=workshopFrames[key];
    if(!src || !src.width || !f || typeof document==='undefined')return null;
    var cache=workshopStampCache.get(src);
    if(!cache){cache={};workshopStampCache.set(src,cache);}
    if(key in cache)return cache[key];
    var icon=document.createElement('canvas'), k=144/Math.max(f[2],f[3]);
    icon.width=Math.round(f[2]*k);icon.height=Math.round(f[3]*k);
    var c=icon.getContext('2d'),sx=src.width/1254,sy=src.height/1254;
    c.imageSmoothingQuality='high';
    c.drawImage(src,f[0]*sx,f[1]*sy,f[2]*sx,f[3]*sy,0,0,icon.width,icon.height);
    try {
      var shot=c.getImageData(0,0,icon.width,icon.height),rgba=shot.data;
      for(var p=3;p<rgba.length;p+=4)rgba[p]=(rgba[p]-162)*3.25;
      c.putImageData(shot,0,0);
    }catch(e){return cache[key]=null;}
    return cache[key]=icon;
  }
  function workshopIcon(ctx,key,x,y,side) {
    var icon=workshopStamp(key);
    if(!icon)return false;
    var k=side/Math.max(icon.width,icon.height),w=icon.width*k,h=icon.height*k;
    ctx.drawImage(icon,x-w/2,y-h/2,w,h);
    return true;
  }

  function hoardMarkGlyph(ctx,x,y,r) {
    ctx.save();ctx.translate(x,y);ctx.scale(r,r);
    function rim(radius,dy,ink){
      ctx.fillStyle=ink;ctx.beginPath();
      for(var i=0;i<8;i++){
        var a=(i+.5)*Math.PI/4;
        ctx.lineTo(Math.cos(a)*radius,Math.sin(a)*radius+dy);
      }
      ctx.closePath();ctx.fill();
    }
    var metal=ctx.createLinearGradient(-.5,-.9,.3,.9);
    metal.addColorStop(0,'#fffad2');metal.addColorStop(.32,'#ffd075');
    metal.addColorStop(.68,'#ad5c16');metal.addColorStop(1,'#ffdf8b');
    rim(1.08,.08,'#442109');rim(1.04,-.04,metal);rim(.82,-.04,'#063b42');
    var points=[[0,-.84],[.6,-.05],[0,.74],[-.6,-.05]];
    var facets=['#6afae7','#17b7be','#13858b','#ddfff0'];
    for(var i=0;i<4;i++){
      var a=points[i],b=points[(i+1)%4];
      ctx.beginPath();ctx.moveTo(-.13,-.16);
      ctx.lineTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.closePath();
      ctx.fillStyle=facets[i];ctx.fill();
    }
    ctx.restore();
  }
  Game.prototype._cosmeticRewardGuide = function () {
    var slot = SLOTS[this.cavSlot | 0] || SLOTS[0], selected = this._cavernSelection();
    var goal = !Save.owns(slot.id, selected.id) ? selected : null;
    if (!goal) for (var gi = 0; gi < slot.items.length; gi++) {
      var candidate = slot.items[gi];
      if (!Save.owns(slot.id, candidate.id) && (!goal || candidate.price < goal.price)) goal = candidate;
    }
    var starsLeft = 0, badgesLeft = 0, rivalsLeft = 0, next = null, replay = null, firstTrial = null;
    for (var lv = 0; lv < CAMPAIGN_MAPS; lv++) {
      var earned = Math.max(0, Math.min(3, Save.data.stars[lv] | 0));
      starsLeft += 3 - earned;
      if (Save.unlocked(lv) && earned === 0 && !next) next = {kind:'campaign',level:lv,name:MAPS[lv].name,newStars:3};
      if (Save.unlocked(lv) && earned > 0 && earned < 3 && !replay) replay = {kind:'campaign',level:lv,name:MAPS[lv].name,newStars:3-earned};
      var badges = Save.data.trials[lv] || {};
      for (var ti = 0; ti < TRIAL_ORDER.length; ti++) if (!badges[TRIAL_ORDER[ti]]) {
        badgesLeft++;
        if (earned > 0 && !firstTrial) firstTrial = {kind:'trials',level:lv,index:ti};
      }
    }
    for (var ri = 0; ri < RIVAL_ORDER.length; ri++) if (!(Save.data.duels[RIVAL_ORDER[ri]] || {}).w) rivalsLeft++;
    next = next || replay || firstTrial || (rivalsLeft ? {kind:'duel'} : {kind:'daily'});
    return {slot:slot,goal:goal,wallet:Save.data.marks | 0,
      short:goal ? Math.max(0,goal.price-(Save.data.marks | 0)) : 0,
      starsLeft:starsLeft,badgesLeft:badgesLeft,rivalsLeft:rivalsLeft,
      campaignMarks:starsLeft*MARK_AWARDS.starFirst,trialMarks:badgesLeft*MARK_AWARDS.trialBadge,
      rivalMarks:rivalsLeft*MARK_AWARDS.rivalFirst,dailyPaid:Save.dailyPaidFor(String(dailySeed() >>> 0)),next:next};
  };
  Game.prototype._cavernSelection = function () {
    var slot = SLOTS[this.cavSlot | 0] || SLOTS[0], selected = this.cavInspect;
    return slot.items.find(function (it) { return it.id === selected; }) || Save.equipped(slot.id) || slot.items[0];
  };
  Game.prototype._cavernAction = function () {
    var slot = SLOTS[this.cavSlot | 0] || SLOTS[0], it = this._cavernSelection();
    var worn = Save.equipped(slot.id).id === it.id, owned = Save.owns(slot.id, it.id);
    var short = Math.max(0, it.price - (Save.data.marks | 0));
    return { title: worn ? 'Equipped' : owned ? 'Equip look' : short ? 'Need ' + short + ' more ' + (short === 1 ? 'mark' : 'marks') : 'Unlock · ' + it.price + ' marks',
      label: worn ? it.name + ' equipped' : owned ? 'Equip ' + it.name : 'Unlock and equip ' + it.name + ' for ' + it.price + ' earned marks' + (short ? '. Need ' + short + ' more ' + (short === 1 ? 'mark' : 'marks') : ''),
      disabled: worn || !owned && short > 0 };
  };
  function roomLines(ctx,text,width) {
    var words=text.split(' '),line='',lines=[];
    for(var i=0;i<words.length;i++){
      var candidate=line?line+' '+words[i]:words[i];
      if(line&&ctx.measureText(candidate).width>width){lines.push(line);line=words[i];}
      else line=candidate;
    }
    if(line)lines.push(line);
    return lines;
  }

  var CAVERN_CAPTIONS = {
    coat:'Wick’s scales at home and in battle',
    coin:'Your Build Gold counter and income icons',
    hoard:'The treasure beneath your keep',
    keep:'Your castle and the Treasure icon',
    road:'The path raiders follow through your cavern',
    finish:'One finish for all eight machines'
  };

  Game.prototype._drawCavernRoom = function (ctx) {
    var G=cavernRoomGeom(this.view,this.cavSlot),i,css=1/this.view.scale;
    var slot=SLOTS[this.cavSlot|0]||SLOTS[0];
    roomBackdrop(ctx,this.view);
    roomHeader(ctx,this.view,'CAVERN SHOP',G.head,27);
    ctx.textAlign='center';
    ctx.font=Math.max(13,11.5*css)+'px system-ui,sans-serif';
    if(!G.compact)inkText(ctx,CAVERN_CAPTIONS[slot.id],WORLD_W/2,G.head+42,'#efd9c0',3,1);
    var amount=(Save.data.marks|0)+' HOARD MARKS  ·  EARNED IN PLAY';
    ctx.font='bold '+Math.max(14,12*css)+'px system-ui,sans-serif';
    var walletY=G.head+(G.compact?39:61);
    hoardMarkGlyph(ctx,WORLD_W/2-ctx.measureText(amount).width/2-8,walletY,10);
    inkText(ctx,amount,WORLD_W/2+8,walletY+5,'#ffdf98',3,1);

    ctx.textAlign = 'center';
    for (i = 0; i < SLOTS.length; i++) {
      var tb = G.tabs[i], on = i === (this.cavSlot | 0);
      var tabY=tb.y+tb.h/2;
      var tabInk=ctx.createLinearGradient(0,tb.y,0,tb.y+tb.h);
      tabInk.addColorStop(0,on?'#8a5f22':'#382618');tabInk.addColorStop(1,on?'#4a3110':'#1c110c');
      ctx.fillStyle=tabInk;rr(ctx,tb.x,tb.y,tb.w,tb.h,8);ctx.fill();
      ctx.strokeStyle=on?'#ffd76e':'#75562d';ctx.lineWidth=on?2:1;ctx.stroke();
      ctx.font='bold '+Math.max(11,10.5*css)+'px system-ui,sans-serif';
      inkText(ctx,SLOTS[i].name,tb.x+tb.w/2,tabY-3,on?'#fff0ca':'#e7cfb2',3,1);
      var own = 0;
      for (var oi = 0; oi < SLOTS[i].items.length; oi++) {
        if (Save.owns(SLOTS[i].id, SLOTS[i].items[oi].id)) own++;
      }
      ctx.font = 'bold '+Math.max(9,10.5*css)+'px system-ui, sans-serif';
      inkText(ctx, own + '/' + SLOTS[i].items.length, tb.x + tb.w / 2, tabY+13,
              on ? '#ffe195' : '#cbb494', 3, 1);
    }

    var P = G.preview, eq = Save.equipped(slot.id), selected = this._cavernSelection(), action = this._cavernAction();
    workshopRow(ctx,P.x,P.y,P.w,P.h,152);
    this._drawCosPreview(ctx, slot.id, selected, {x:P.x+2,y:P.y+6,w:150,h:116});
    ctx.textAlign='left';ctx.font='bold '+Math.max(17,13*css)+'px Georgia,serif';
    inkText(ctx,fitText(ctx,selected.name,218),G.action.x,P.y+19,'#ffe9c4',4,1);
    ctx.font=Math.max(12,10.5*css)+'px system-ui,sans-serif';
    var lines=roomLines(ctx,selected.how||'A new look for your cavern',G.action.w);
    for(var n=0;n<Math.min(lines.length,2);n++){
      var line=n===1?fitText(ctx,lines.slice(1).join(' '),G.action.w):lines[n];
      inkText(ctx,line,G.action.x,P.y+(lines.length===1?43:37+n*16),'#e1cbb0',3,1);
    }
    forgePlate(ctx,G.action,action.disabled?'lock':'brasslit');
    ctx.textAlign='center';ctx.font='bold '+Math.max(15,12*css)+'px system-ui, sans-serif';
    inkText(ctx,action.title,G.action.x+G.action.w/2,G.action.y+G.action.h/2+5,action.disabled?'#c5b7a3':'#ffedc8',3,1);

    for (i = 0; i < slot.items.length && i < G.cards.length; i++) {
      var it = slot.items[i], cd = G.cards[i];
      var owned = Save.owns(slot.id, it.id), worn = eq && eq.id === it.id;
      var afford = (Save.data.marks | 0) >= it.price;
      var inspecting = selected.id === it.id;
      workshopRow(ctx,cd.x,cd.y,cd.w,cd.h,0);
      if(inspecting){
        ctx.fillStyle='rgba(223,151,41,.17)';
        rr(ctx,cd.x,cd.y,cd.w,cd.h,11);ctx.fill();
        ctx.strokeStyle='#ffd76a';ctx.lineWidth=2;ctx.stroke();
      }
      var large=cd.h>=130,mid=cd.y+cd.h/2;
      var radius=large?Math.min(47,(cd.h-58)/2.5):Math.min(slot.id==='coat'?25:23,(cd.h-6)/2.6);
      this._drawCosSwatch(ctx,slot.id,it,cd.x+(large?cd.w/2:34),large?mid-22:mid,radius);
      ctx.textAlign=large?'center':'left';
      ctx.font='bold '+Math.max(large?18:15,12.5*css)+'px Georgia,serif';
      var nameLines=roomLines(ctx,it.name,cd.w-(large?12:73)),tx=cd.x+(large?cd.w/2:65);
      var priceY=large?cd.y+cd.h-14:mid+(nameLines.length>1?22:15);
      for(var ni=0;ni<nameLines.length;ni++){
        inkText(ctx,nameLines[ni],tx,priceY-(nameLines.length-ni)*(large?23:18),'#ffebcf',3,1);
      }
      ctx.font='bold '+Math.max(large?13:11.5,10.5*css)+'px system-ui,sans-serif';
      var label=worn?'EQUIPPED':owned?(inspecting?'PREVIEWING':'OWNED'):it.price+' MARKS';
      if(!owned){
        var lw=ctx.measureText(label).width;
        if(large)tx+=9;
        hoardMarkGlyph(ctx,large?tx-lw/2-11:tx+7,priceY-4.5,7.5);
        if(!large)tx+=18;
      }
      inkText(ctx,label,tx,priceY,worn?'#ffd75e':owned?'#d9f2ff':afford?'#ffe59c':'#d9b79d',3,1);
    }

    var activity=Save.starsTotal()<CAMPAIGN_MAPS*3?'campaign':this._cosmeticRewardGuide().next.kind;
    var hint=activity==='campaign'?'Earn '+MARK_AWARDS.starFirst+' marks for each new campaign star.':
             activity==='trials'?'Earn '+MARK_AWARDS.trialBadge+' marks for each new trial badge.':
             activity==='duel'?'Earn '+MARK_AWARDS.rivalFirst+' marks for each new rival defeated.':
             'Earn '+MARK_AWARDS.dailyWave+' marks for each new Daily Siege wave.';
    ctx.textAlign='center';ctx.font=Math.max(12,11*css)+'px system-ui,sans-serif';
    var feedback = this.cavSaveError ? 'Couldn’t save. Check storage and try again.' : G.compact ? CAVERN_CAPTIONS[slot.id] : hint;
    inkText(ctx,feedback,WORLD_W/2,G.back.y-14,this.cavSaveError?'#ffbd94':'#e0cdb3',3,1);
    forgePlate(ctx,G.rewards,action.disabled&&!Save.owns(slot.id,selected.id)?'brasslit':'util');
    forgePlate(ctx,G.back,'util');
    ctx.font='bold '+Math.max(14,11.5*css)+'px system-ui,sans-serif';
    inkText(ctx,'EARN MARKS',G.rewards.x+G.rewards.w/2,G.rewards.y+32,'#ffe9c4',3,1);
    inkText(ctx,'BACK',G.back.x+G.back.w/2,G.back.y+32,'#ffe9c4',3,1);
    ctx.textAlign = 'left';
  };

  var coinFaces = {gate:[128,127,122],keepc:[123,119,116],citadel:[127,128,123],
                   bastion:[128,125,121],spire:[127,128,109],moon:[127,127,124]};
  function previewCoin(ctx,x,y,r,item) {
    var face=item&&coinFaces[item.id],img=item&&ART.images[item.art];
    if(!face||!img){drawCoin(ctx,x,y,r,item);return;}
    var z=r/face[2];
    ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.clip();
    ctx.drawImage(img,x-face[0]*z,y-face[1]*z,256*z,256*z);
    if(item.id==='moon'){
      var shade=ctx.createLinearGradient(0,y+r*.36,0,y+r);
      shade.addColorStop(0,'rgba(9,17,57,0)');
      shade.addColorStop(1,'rgba(9,17,57,.45)');
      ctx.fillStyle=shade;ctx.fillRect(x-r,y,r*2,r);
    }
    ctx.restore();
  }

  function cavernLandscape(ctx,slot,keep,hoard,road) {
    var close=slot==='road',castle=slot==='keep';
    var scale=close?1:.5;
    ctx.save();ctx.scale(scale,scale);
    var width=close?150:300,height=close?116:232;
    var bg=ART.images.bg;
    if(bg){
      ctx.drawImage(bg,bg.width*.30,bg.height*.45,bg.width*.35,bg.height*.16,0,0,width,height);
      ctx.fillStyle='rgba(24,15,15,.24)';ctx.fillRect(0,0,width,height);
    }
    var bottom=castle?178:158;
    var house=keep&&keepBase(keep),kw=house?Math.min(castle?154:108,(bottom-10)*keep.width/keep.height):0;
    var door=house?150+kw*house.door[0]:150;
    if(!close&&hoard){
      groundShadow(ctx,150,209,230,0,.58);
      drawSpriteBottom(ctx,hoard,150,225,castle?234:282);
    }
    if(road){
      if(close){
        var bend=[],tile=pavingTile(road),swatch=tile.getContext('2d').getImageData(0,0,32,32);
        for(var x=-24;x<210;x+=2){
          var angle=(x-75)/58,slope=-.55*Math.cos(angle),len=Math.hypot(slope,1);
          bend.push({x:x,y:58-32*Math.sin(angle),nx:-slope/len,ny:1/len,l:0,r:0});
        }
        chippedShoulders(ctx,[bend],17,swatch.data);
        ctx.beginPath();
        for(var i=0;i<bend.length;i++)ctx.lineTo(bend[i].x,bend[i].y);
      }else{
        ctx.beginPath();ctx.moveTo(16,255);ctx.bezierCurveTo(58,197,door-30,bottom+38,door,bottom-8);
      }
      ctx.lineCap='round';
      ctx.strokeStyle='rgba(19,11,13,.56)';ctx.lineWidth=37;ctx.stroke();
      ctx.save();
      ctx.transform(.50,.025,-.018,.50,7,3);
      ctx.strokeStyle=ctx.createPattern(pavingTile(road),'repeat');
      ctx.lineWidth=68;ctx.stroke();
      ctx.restore();
    }
    if(!close&&house){
      groundShadow(ctx,150,bottom,kw,0,.75);
      drawSpriteBottom(ctx,house.plate,150,bottom,kw);
    }
    var edge=ctx.createRadialGradient(width/2,height/2,width*.26,width/2,height/2,width*.62);
    edge.addColorStop(0,'rgba(16,8,6,0)');edge.addColorStop(1,'rgba(16,8,6,.78)');
    ctx.fillStyle=edge;ctx.fillRect(0,0,width,height);
    ctx.restore();
  }

  Game.prototype._cavernLandscape = function (slot,item) {
    var self=this;
    function plate(id){
      return self._itemPlate(id===slot?item:Save.equipped(id),SLOT_BY_ID[id].base);
    }
    var keep=slot==='road'?null:plate('keep'),hoard=slot==='road'?null:plate('hoard'),road=plate('road');
    var last=this._cavernScene;
    if(last&&last.slot===slot&&last.keep===keep&&last.hoard===hoard&&last.road===road&&last.bg===ART.images.bg)return last.canvas;
    var cv=document.createElement('canvas');cv.width=300;cv.height=232;
    var c=cv.getContext('2d');c.scale(2,2);
    cavernLandscape(c,slot,keep,hoard,road);
    this._cavernScene={slot:slot,keep:keep,hoard:hoard,road:road,bg:ART.images.bg,canvas:cv};
    return cv;
  };

  Game.prototype._drawCosPreview = function (ctx, slot, it, P) {
    var cx = P.x + P.w / 2, cy = P.y + 8;
    ctx.save();
    ctx.beginPath(); rr(ctx, P.x + 2, P.y + 2, P.w - 4, P.h - 4, 10); ctx.clip();
    var glow=ctx.createRadialGradient(cx,cy+44,5,cx,cy+44,56);
    glow.addColorStop(0,'rgba(245,164,60,.3)');glow.addColorStop(1,'rgba(245,164,60,0)');
    ctx.fillStyle=glow;ctx.fillRect(P.x,P.y,P.w,P.h);
    if (slot === 'coat') {
      var hi = this._coatPlate(ART.images.hero_title || ART.images.hero, it);
      if (hi) {
        var hh = 96, hw = hh * (hi.width / hi.height);
        ctx.drawImage(hi, cx - hw / 2, cy, hw, hh);
      }
    } else if (slot === 'finish') {
      this._drawMachinePortrait(ctx, 'ballista', 1, 0, {x:P.x+8,y:P.y+4,w:P.w-16,h:P.h-12}, it);
    } else if (slot === 'coin') {
      previewCoin(ctx,cx,cy+46,40,it);
    } else {
      ctx.drawImage(this._cavernLandscape(slot,it),P.x,P.y,P.w,P.h);
    }
    ctx.restore();
  };

  Game.prototype._drawCosSwatch = function (ctx, slot, it, cx, cy, r) {
    if (slot === 'coin') { previewCoin(ctx,cx,cy,r,it); return; }
    if (slot === 'coat') {
      var wick = this._coatPlate(ART.images.hero_title || ART.images.hero, it);
      if (wick) { var h = r*2.6, w = h*wick.width/wick.height;ctx.drawImage(wick,cx-w/2,cy-h/2,w,h);return; }
    }
    if (slot === 'finish') { this._drawMachinePortrait(ctx,'ballista',1,0,{x:cx-r*1.2,y:cy-r*1.2,w:r*2.4,h:r*2.4},it);return; }
    var sb = SLOT_BY_ID[slot];
    var si = (sb && sb.base) ? this._itemPlate(it, sb.base) : null;
    if (!si && it.art && ART.images[it.art]) si = ART.images[it.art];
    if (si) {
      if (slot==='keep') si=keepBase(si).plate;
      var sw = r * 2.3, sh = sw * (si.height / si.width);
      if (sh > r * 2.1) { sh = r * 2.1; sw = sh * (si.width / si.height); }
      if(slot==='road'){
        ctx.save();rr(ctx,cx-sw/2,cy-sh/2,sw,sh,8);ctx.clip();
        ctx.drawImage(si,cx-sw/2,cy-sh/2,sw,sh);
        ctx.strokeStyle='rgba(226,179,98,.65)';ctx.lineWidth=2;ctx.stroke();ctx.restore();
      } else ctx.drawImage(si,cx-sw/2,cy-sh/2,sw,sh);
      return;
    }
    var col;
    if (slot === 'coat') {
      col = it.hue === null || it.hue === undefined ? '#e0431a'
            : hsvHex(it.hue, Math.min(1, 0.92 * it.sat), Math.min(1, 0.72 * it.val));
    } else {
      col = it.tint || '#ffd75e';
    }
    var g = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.4, r * 0.1, cx, cy, r * 1.1);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, col); g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.283); ctx.stroke();
  };

  function hsvHex(h, s, v) {
    var i = Math.floor(h * 6), f = h * 6 - i;
    var p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f));
    var r, g, b;
    switch (i % 6) {
      case 0: r = v; g = t; b = p; break;
      case 1: r = q; g = v; b = p; break;
      case 2: r = p; g = v; b = t; break;
      case 3: r = p; g = q; b = v; break;
      case 4: r = t; g = p; b = v; break;
      default: r = v; g = p; b = q;
    }
    function h2(x) { var n = Math.round(x * 255).toString(16); return n.length < 2 ? '0' + n : n; }
    return '#' + h2(r) + h2(g) + h2(b);
  }

  function forgeEmblem(ctx,id,x,y) {
    ctx.save();ctx.translate(x,y);
    var rim=ctx.createLinearGradient(-6,-20,6,20);
    rim.addColorStop(0,'#fff0b7');rim.addColorStop(.38,'#b78031');
    rim.addColorStop(.74,'#644522');rim.addColorStop(1,'#dda54f');
    var colors={dmg:'#a3422b',range:'#2a7880',gold:'#925a15',breath:'#ae5627',refund:'#367456'};
    var enamel=ctx.createRadialGradient(-6,-9,1,0,0,22);
    enamel.addColorStop(0,colors[id]);enamel.addColorStop(1,'#190e0a');
    ctx.beginPath();ctx.arc(0,1,22,0,6.283);ctx.fillStyle='#100b08';ctx.fill();
    ctx.beginPath();ctx.arc(0,0,20,0,6.283);ctx.fillStyle=enamel;ctx.fill();
    ctx.lineWidth=2;ctx.strokeStyle=rim;ctx.stroke();
    ctx.fillStyle='#ffe5a3';ctx.strokeStyle='#ffe5a3';ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.beginPath();
    if (id==='dmg') {
      for (var i=-1;i<=1;i+=2) {
        ctx.moveTo(3*i,-8);ctx.lineTo(13*i,-10);ctx.quadraticCurveTo(12*i,4,4*i,12);
        ctx.quadraticCurveTo(7*i,1,3*i,-8);
      }
      ctx.fill();strokePath(ctx,[[-12,-10],[0,-7],[12,-10]],2.8,'#e59748');
    } else if (id==='range') {
      ctx.moveTo(-14,0);ctx.quadraticCurveTo(0,-17,14,0);ctx.quadraticCurveTo(0,17,-14,0);
      ctx.fill();ctx.beginPath();ctx.arc(0,0,6.6,0,6.283);ctx.fillStyle='#399396';ctx.fill();
      ctx.beginPath();ctx.ellipse(0,0,2.1,6,0,0,6.283);ctx.fillStyle='#130e0b';ctx.fill();
      ctx.beginPath();ctx.arc(-2,-3,1.7,0,6.283);ctx.fillStyle='#fff6d2';ctx.fill();
    } else if (id==='gold') {
      drawCoin(ctx,-4,-3,10,COINS[2]);drawCoin(ctx,5,4,10,COINS[2]);
    } else if (id==='breath') {
      flameGlyph(ctx,0,0,1.1,0,true);
    } else {
      ctx.arc(0,1,11,-2.8,1.4);ctx.stroke();
      ctx.beginPath();ctx.moveTo(-12,0);ctx.lineTo(-12,-10);ctx.lineTo(-4,-4);ctx.fill();
      drawCoin(ctx,-2,3,8,COINS[2]);
    }
    ctx.restore();
  }

  function workshopRow(ctx,x,y,w,h,crest) {
    ctx.save();
    ctx.fillStyle='rgba(6,3,2,.7)';rr(ctx,x,y+3,w,h,11);ctx.fill();
    uiPanel(ctx,x,y,w,h,11);
    rr(ctx,x+2,y+2,w-4,h-4,9);ctx.clip();
    var grain=ctx.createLinearGradient(x,0,x+w,0);
    grain.addColorStop(0,'rgba(136,72,35,.26)');
    grain.addColorStop(.42,'rgba(108,60,25,.13)');
    grain.addColorStop(1,'rgba(55,27,12,.02)');
    ctx.fillStyle=grain;ctx.fillRect(x,y,w,h);
    ctx.strokeStyle='rgba(243,166,82,.045)';ctx.lineWidth=1;
    ctx.beginPath();
    for(var i=0;i<8;i++){
      var sy=y+(i+.5)*h/8;
      ctx.moveTo(x,sy);ctx.bezierCurveTo(x+w*.4,sy-4+i%3*3,x+w*.65,sy+8-i*2,x+w,sy-1);
    }
    ctx.stroke();
    ctx.fillStyle='rgba(255,214,149,.17)';ctx.fillRect(x,y+2,w,1);
    if(crest){
      var glow=ctx.createRadialGradient(x+crest/2,y+h/2,4,x+crest/2,y+h/2,h*.68);
      glow.addColorStop(0,'rgba(242,151,53,.18)');glow.addColorStop(1,'rgba(24,10,4,.35)');
      ctx.fillStyle=glow;ctx.fillRect(x,y,crest,h);
      ctx.fillStyle='rgba(255,202,115,.25)';ctx.fillRect(x+crest,y+8,1,h-16);
    }
    ctx.restore();
  }

  Game.prototype._drawForge = function (ctx) {
    var v=this.view,u=1/v.scale,G=forgeGeom(v),head=G.head;
    var spent=Save.forgeSpent(),avail=Save.forgeAvailable(),full=spent>=Save.forgeCapacity();
    roomBackdrop(ctx,v);
    roomHeader(ctx,v,'THE FORGE',head);
    ctx.textAlign='center';ctx.font=Math.max(14,12*u)+'px system-ui,sans-serif';
    inkText(ctx,'Upgrades apply to campaign and trials.',WORLD_W/2,head+46,'#f1dcc4',3,1);

    var status=avail?avail+(avail===1?' star available':' stars available'):full?'Fully trained':spent?'All stars spent':'Win a keep to earn stars';
    ctx.font='bold '+Math.max(19,14*u)+'px Georgia,serif';
    var sw=ctx.measureText(status).width,center=WORLD_W/2;
    starCoin(ctx,center-sw/2-9,head+86,13,!!(avail||full));
    inkText(ctx,status,center+10,head+92,'#ffe59c',4,1);

    for(var i=0;i<G.rows.length;i++){
      var node=FORGE_NODES[i],row=G.rows[i],cur=Save.data.forge[node.id]|0;
      var maxed=cur>=node.ranks,can=!maxed&&avail>0,mid=row.y+row.h/2;
      workshopRow(ctx,14,row.y,WORLD_W-28,row.h,68);
      forgeEmblem(ctx,node.id,48,mid);
      var tx=94,textW=row.btn.x-tx-6,step=Math.min(24,(row.h-22)/2.6);
      ctx.textAlign='left';
      fitFont(ctx,node.name,textW,Math.max(18,14*u),'Georgia,serif',15);
      ctx.fillStyle='#fff2d8';ctx.fillText(node.name,tx,mid-step+5);
      ctx.fillStyle='#ead4b5';ctx.font=Math.max(13,11.5*u)+'px system-ui,sans-serif';
      ctx.fillText(node.desc.replace('->','→').replace(' / ',' per '),tx,mid+5,textW);
      ctx.font='bold '+Math.max(11,10.5*u)+'px system-ui,sans-serif';
      var rank='RANK '+cur+'/'+node.ranks,px=tx+ctx.measureText(rank).width+10;
      ctx.fillStyle=cur?'#f1cb80':'#c1ac93';ctx.fillText(rank,tx,mid+step+4);
      for(var k=0;k<node.ranks;k++){
        rr(ctx,px+k*23,mid+step-4,19,7,3);
        ctx.fillStyle=k<cur?'#ffd75e':'#170f09';ctx.fill();
        ctx.strokeStyle=k<cur?'#ffedb5':'#927144';ctx.lineWidth=1;ctx.stroke();
      }

      var b=row.btn,cx=b.x+b.w/2;
      ctx.textAlign='center';
      if(maxed){
        ctx.font='bold '+Math.max(12,11*u)+'px system-ui,sans-serif';
        inkText(ctx,'MAX RANK',cx,mid+5,'#e9c985',3,1);
      }else{
        forgePlate(ctx,b,can?'brasslit':'lock');
        ctx.font='bold '+Math.max(13,11*u)+'px system-ui,sans-serif';
        inkText(ctx,'FORGE',cx,mid-5,can?'#fff2d8':'#c5b5a4',3,1);
        starCoin(ctx,cx-9,mid+12,8,can);
        inkText(ctx,'1',cx+8,mid+17,can?'#ffdf87':'#c5b5a4',2,1);
      }
    }
    forgePlate(ctx,G.respec,spent?'util':'lock');
    forgePlate(ctx,G.back,'util');
    ctx.textAlign='center';ctx.font='bold '+Math.max(14,11.5*u)+'px system-ui,sans-serif';
    inkText(ctx,'RESET · FREE',G.respec.x+G.respec.w/2,G.btnY+32,spent?'#ffe9c4':'#bba991',3,1);
    inkText(ctx,'BACK',G.back.x+G.back.w/2,G.btnY+32,'#ffe9c4',3,1);
    ctx.textAlign='left';
  };

  Game.prototype._drawDuelPortrait = function (ctx, rival, x, y, radius, faceRight) {
    var art = ART.images.hero_title;
    if (!art) return;
    var plate = rival ? this._rivalPlate(art, duelCoat(rival)) : this._myPlate(art);
    var color = rival ? rival.tint : '#ffb65a';
    ctx.save(); ctx.translate(x, y);
    if (faceRight) ctx.scale(-1, 1);
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#160c07'; ctx.lineWidth = 6; ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.stroke(); ctx.clip();
    var light = ctx.createLinearGradient(0, -radius, 0, radius);
    light.addColorStop(0, '#201510'); light.addColorStop(1, color);
    ctx.fillStyle = light; ctx.fill();
    ctx.drawImage(plate,plate.width*.145,0,plate.width*.58,plate.height*.522,-radius,-radius,2*radius,2*radius);
    ctx.restore();
  };

  Game.prototype._drawDuelSelect = function (ctx) {
    var v=this.view,G=duelGeom(v),u=1/v.scale,head=G.head;
    roomBackdrop(ctx,v);
    roomHeader(ctx,v,'DUEL · AI RIVALS',head,28);
    ctx.textAlign='center';
    ctx.font=Math.max(14,12*u)+'px system-ui,sans-serif';
    inkText(ctx,'Defend the left keep. Protect your treasure.',WORLD_W/2,head+46,'#f0dcc1',3,1);
    inkText(ctx,'The larger hoard wins. Ties go to Wick.',WORLD_W/2,head+69,'#f0dcc1',3,1);
    ctx.font='bold '+Math.max(13,11*u)+'px system-ui,sans-serif';
    inkText(ctx,DUEL_WAVES+' waves  ·  All 8 machines  ·  No Forge',WORLD_W/2,head+107,'#f4cb84',3,1);

    for(var i=0;i<RIVAL_ORDER.length;i++){
      var rv=RIVALS[i],ry=G.top+i*G.pitch,mid=ry+G.h/2;
      var rec=Save.data.duels[rv.id],won=!!(rec&&rec.w),ready=rivalReady(i);
      workshopRow(ctx,G.x,ry,G.w,G.h,92);
      var radius=Math.min(37,G.h/2-9);
      this._drawDuelPortrait(ctx,rv,G.x+46,mid,radius,true);
      var left=G.x+104,btn={x:G.x+G.w-106,y:mid-31,w:96,h:62};
      var textW=btn.x-left-8;
      ctx.textAlign='left';
      ctx.font='bold '+Math.max(21,16*u)+'px Georgia,serif';
      inkText(ctx,rv.name,left,mid-24,ready?rv.tint:'#bba78e',3,1);
      ctx.font='bold '+Math.max(11.5,10.5*u)+'px system-ui,sans-serif';
      ctx.fillStyle='#edcfa1';ctx.fillText(rv.rank,left,mid-4);
      var pipX=left+ctx.measureText(rv.rank).width+12;
      for(var pp=0;pp<3;pp++){
        ctx.fillStyle=pp<rv.pips?rv.tint:'#594533';
        ctx.beginPath();ctx.arc(pipX+pp*11,mid-9,3.5,0,6.283);ctx.fill();
      }
      ctx.font=Math.max(13.5,11.5*u)+'px system-ui,sans-serif';
      ctx.fillStyle='#f3ddbd';
      var lines=roomLines(ctx,rv.blurb,textW);
      for(var li=0;li<lines.length;li++)ctx.fillText(lines[li],left,mid+17+li*18,textW);
      forgePlate(ctx,btn,!ready?'lock':won?'util':'brasslit');
      ctx.textAlign='center';
      ctx.font='bold '+Math.max(13,11*u)+'px system-ui,sans-serif';
      inkText(ctx,!ready?'LOCKED':won?'REMATCH':'FIGHT',btn.x+48,mid+(ready?-4:4),'#fff2d8',3,1);
      if(ready){
        ctx.font='bold '+Math.max(11.5,10*u)+'px system-ui,sans-serif';
        var line=won?(rec.m?'Best +'+rec.m:'Best tie'):'Win +'+MARK_AWARDS.rivalFirst;
        if(!won)hoardMarkGlyph(ctx,btn.x+17,mid+10,7);
        inkText(ctx,line,btn.x+(won?48:56),mid+15,won?'#c6eaa6':'#ffdf8a',2,1);
      }
    }
    forgePlate(ctx,G.friends,'brasslit');
    ctx.textAlign='center';ctx.font='bold '+Math.max(15,12*u)+'px system-ui,sans-serif';
    inkText(ctx,'PLAY WITH FRIENDS',G.friends.x+G.friends.w/2,G.friends.y+32,'#fff5da',3,1);
    forgePlate(ctx,G.back,'util');
    ctx.textAlign='center';ctx.font='bold '+Math.max(14,11.5*u)+'px system-ui,sans-serif';
    inkText(ctx,'BACK',G.back.x+G.back.w/2,G.back.y+32,'#ffe9c4',3,1);
    ctx.textAlign='left';
  };

  Game.prototype._drawTrialIcon = function (ctx, key, x, y, size) {
    if (key === 'picnic') {
      this._drawMachinePortrait(ctx,'ballista',1,0,{x:x-size/2,y:y-size/2,w:size,h:size});
      return;
    }
    var img = key === 'purse' ? ART.images.mound : key === 'greased' ? ART.images.e_scout
            : key === 'guttered' ? ART.images.torch : key === 'lean' ? ART.images.coin_gate
            : this._myPlate(ART.images.hero_title||ART.images.hero);
    if (!img) return;
    var scale = size / Math.max(img.width, img.height);
    var w = img.width * scale, h = img.height * scale;
    ctx.drawImage(img,x-w/2,y-h/2,w,h);
  };

  Game.prototype._drawTrials = function (ctx) {
    var v=this.view,u=1/(v.scale||1),G=trialGeom(v,this.trialPage),lv=this._trialLevel(),won=Save.data.stars[lv]>0;
    roomBackdrop(ctx,v);
    ctx.textAlign='center';
    var badges=Save.data.trials[lv]||{},cleared=0;
    for(var k=0;k<TRIAL_ORDER.length;k++)if(badges[TRIAL_ORDER[k]])cleared++;
    roomHeader(ctx,v,'TRIALS',G.screenTop+38*u,23*u);
    for(var i=0;i<G.levels.length;i++){
      var c=G.levels[i],held=Save.data.stars[i]>0;
      forgePlate(ctx,c,i===lv?'brasslit':held?'util':'lock');
      ctx.font='bold '+13*u+'px Georgia,serif';
      inkText(ctx,'KEEP '+(i+1),c.x+c.w/2,c.y+c.h/2+4*u,i===lv?'#ffedb2':held?'#ffe9c4':'#a99c88',3,1);
    }
    var detail=won?cleared===TRIAL_ORDER.length?'All badges earned. Replay for fun.':
               'Forge active  ·  '+MARK_AWARDS.trialBadge+' marks per new badge':
               'Win this keep in campaign to unlock its trials.';
    var showBadges=won&&G.top-G.screenTop>=184*u;
    var title=MAPS[lv].name+(won&&!showBadges?'  ·  '+cleared+'/'+TRIAL_ORDER.length:'');
    ctx.font='bold '+15*u+'px Georgia,serif';
    inkText(ctx,title,WORLD_W/2,G.screenTop+125*u,'#ffdf92');
    ctx.font=11.5*u+'px system-ui,sans-serif';ctx.fillStyle=won?'#ead1ae':'#edc19a';
    ctx.fillText(detail,WORLD_W/2,G.screenTop+143*u,G.w);
    var headEnd=G.screenTop+148*u;
    if(showBadges){
      var cy=(G.top+headEnd)*.5,centre=WORLD_W/2;
      ctx.save();
      for(var bi=0;bi<TRIAL_ORDER.length;bi++){
        var lit=!!badges[TRIAL_ORDER[bi]];
        var bx=centre+((bi-(TRIAL_ORDER.length-1)*.5)*17-48)*u;
        ctx.save();ctx.translate(bx,cy);ctx.scale(u,u);ctx.rotate(Math.PI/4);
        ctx.fillStyle=lit?'#e99a30':'#251b18';ctx.fillRect(-4.5,-4.5,9,9);
        ctx.strokeStyle=lit?'#fff2af':'#97714a';ctx.lineWidth=1;ctx.strokeRect(-4.5,-4.5,9,9);
        if(lit){ctx.fillStyle='#fff3ba';ctx.fillRect(-3,-3,3,3);}
        ctx.restore();
      }
      ctx.textAlign='left';ctx.font='bold '+11*u+'px system-ui,sans-serif';
      inkText(ctx,cleared+' / '+TRIAL_ORDER.length+' CLEARED',centre+12*u,cy+4*u,'#f6d59c',2,1);
      ctx.restore();
    }
    for(var r=0;r<G.rows.length;r++){
      var row=G.rows[r],key=TRIAL_ORDER[row.index],tr=TRIALS[key],badge=!!(Save.data.trials[lv]&&Save.data.trials[lv][key]);
      var size=Math.min(row.h-12*u,50*u), mid=row.y+row.h/2;
      workshopRow(ctx,row.x,row.y,row.w,row.h,size+15*u);ctx.textAlign='left';
      var tx=row.x+size+23*u,textW=row.button.x-tx-6*u;
      this._drawTrialIcon(ctx,key,row.x+size/2+10*u,mid,size);
      ctx.font=(row.h>=60*u?12:11)*u+'px system-ui,sans-serif';
      var pitchFont=ctx.font,lines=roomLines(ctx,tr.pitch,textW);
      var baseline=mid+(lines.length>1?-9:-3)*u;
      fitFont(ctx,tr.name,textW,(row.h>=65*u?16:14)*u,'Georgia,serif',11*u);
      ctx.fillStyle='#fff2d8'; ctx.fillText(tr.name,tx,baseline);
      ctx.font=pitchFont; ctx.fillStyle='#e4cda9';
      for(var li=0;li<lines.length;li++)ctx.fillText(lines[li],tx,baseline+(15+li*13)*u);
      forgePlate(ctx,row.button,won?badge?'util':'brasslit':'lock');
      var cx=row.button.x+row.button.w/2;
      ctx.textAlign='center';ctx.font='bold '+11*u+'px system-ui,sans-serif';
      if(!won||badge){
        inkText(ctx,!won?'LOCKED':'REPLAY',cx,mid+4*u,won?'#efd2aa':'#bcae99',3,1);
      }else{
        inkText(ctx,'PLAY',cx,mid-3*u,'#fff5d4',3,1);
        hoardMarkGlyph(ctx,cx-12*u,mid+8*u,6*u);
        inkText(ctx,'+'+MARK_AWARDS.trialBadge,cx+6*u,mid+12*u,'#ffe195',2,1);
      }
    }
    function foot(rect,label,enabled){if(!rect)return;forgePlate(ctx,rect,enabled?'util':'lock');ctx.textAlign='center';ctx.font='bold '+11*u+'px system-ui,sans-serif';inkText(ctx,label,rect.x+rect.w/2,rect.y+27*u,enabled?'#ffe9c4':'#a99c88',3,1);}
    foot(G.prev,'PREVIOUS',G.page>0);foot(G.next,'NEXT',G.page<G.pages-1);foot(G.back,'BACK',true);ctx.textAlign='left';
  };

  var LB_ASK_LINES = [
    'Yes signs this device in anonymously and lists',
    'your best wave under a random WICK-XXXX name.',
    'No name, email or device details are sent.',
    Lb.deletionState().enabled ? 'Delete your online account in the field guide.' : 'A posted score can’t be deleted from the board.',
  ];
  function lbAskGeom(v, from) {
    var s = v.scale || 1;
    var bh = Math.max(56, 44 / s), gap = 10;
    var X = 24, W = WORLD_W - 48;
    var H = 176 + 2 * bh + gap + 34;
    var visTop = -(v.oy || 0), visH = v.h || WORLD_H;
    var Y = Math.round(visTop + Math.max(0, (visH - H) / 2));
    var by = Y + 176, bx = X + 16, bw = W - 32;
    return {
      from: from,
      card: { x: X, y: Y, w: W, h: H },
      yes: { x: bx, y: by, w: bw, h: bh, hx: bx, hy: by, hw: bw, hh: bh },
      no:  { x: bx, y: by + bh + gap, w: bw, h: bh, hx: bx, hy: by + bh + gap, hw: bw, hh: bh },
      foot: by + 2 * bh + gap + 20,
    };
  }

  Game.prototype._drawLbAsk = function (ctx) {
    var v = this.view, A = lbAskGeom(v, this._lbAsk), c = A.card;
    var CX = c.x + c.w / 2, tw = c.w - 28, fromDaily = this._lbAsk === 'daily';
    ctx.fillStyle = 'rgba(10,6,4,0.72)';
    ctx.fillRect(-v.ox - 60, -v.oy - 60, v.w + 120, v.h + 120);
    ctx.fillStyle = 'rgba(38,26,18,0.97)';
    rr(ctx, c.x, c.y, c.w, c.h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(201,184,255,0.7)'; ctx.lineWidth = 2;
    rr(ctx, c.x, c.y, c.w, c.h, 14); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px Georgia, serif';
    inkText(ctx, 'DAILY SIEGE LADDER', CX, c.y + 32, '#ffd75e', 4, 1);
    ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = '#ffe9c4';
    ctx.fillText(fitText(ctx, 'Post your Daily Siege waves to', tw), CX, c.y + 60);
    ctx.fillText(fitText(ctx, 'the public all-time ladder?', tw), CX, c.y + 78);
    ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#c9b8a8';
    for (var li = 0; li < LB_ASK_LINES.length; li++) {
      ctx.fillText(fitText(ctx, LB_ASK_LINES[li], tw), CX, c.y + 106 + li * 16);
    }
    var answers = [
      [A.yes, 'POST MY WAVES', fromDaily ? 'starting with this run' : 'from your next Daily Siege'],
      [A.no, 'DON’T POST', 'scores stay on this device'],
    ];
    for (var ai = 0; ai < answers.length; ai++) {
      var ar = answers[ai][0], mid = ar.y + ar.h / 2;
      forgePlate(ctx, ar, 'cold');
      ctx.font = 'bold 15px system-ui, sans-serif';
      inkText(ctx, answers[ai][1], CX, mid - 2, '#f0eaff', 4, 1);
      ctx.font = '10px system-ui, sans-serif';
      inkText(ctx, answers[ai][2], CX, mid + 14, 'rgba(201,184,255,0.85)', 3, 1);
    }
    ctx.font = '10px system-ui, sans-serif'; ctx.fillStyle = 'rgba(201,184,168,0.8)';
    ctx.fillText(fitText(ctx, fromDaily ? 'change this on any Daily results screen · tap outside to go back'
                                        : 'tap outside to go back', tw), CX, A.foot);
    ctx.textAlign = 'left';
  };

  var RESULT_FOOT = 706;
  function resultGeom(g) {
    var v = g.view, r = g.result || {}, h = Math.max(46, 44 / (v.scale || 1));
    var W = 324, X = WORLD_W / 2 - W / 2, gap = Math.max(8, 8 / (v.scale || 1));
    var floor = Math.min(WORLD_H, (v.h || WORLD_H) - (v.oy || 0) - (v.safeB || 0)) - 10;
    var nextLv = (r.won && !r.rival && !r.trial && g.mode === 'campaign' &&
                  g.levelIdx + 1 < CAMPAIGN_MAPS && Save.unlocked(g.levelIdx + 1)) ? g.levelIdx + 1 : -1;
    var solo = g.mode === 'daily' && Lb.configured();
    var backY = floor - h, primaryY = backY - h - gap;
    return {
      nextLv: nextLv, solo: solo,
      primary: solo ? null : { x: X, y: primaryY, w: W, h: h, hx: X, hy: primaryY, hw: W, hh: h,
                   detail: nextLv >= 0 ? MAPS[nextLv].name
                         : campaignFinale(g,r) ? MAPS[g.levelIdx].name+' · Wave 1'
                         : r.trial ? r.trial + ' · Wave 1'
                         : r.rival ? 'Against ' + r.rival
                         : g.mode === 'daily' ? (g.seed === dailySeed() ? 'Today’s siege' : 'New siege') + ' · Wave 1'
                         : 'From wave 1',
                   label: nextLv >= 0 ? 'NEXT KEEP' : r.trial ? 'TRIAL AGAIN'
                          : g.mode === 'duel' ? 'REMATCH' : 'DEFEND AGAIN' },
      back: { x: X, y: backY, w: W, h: h, hx: X, hy: backY, hw: W, hh: h },
      top: solo ? backY : primaryY,
    };
  }
  var RESULT_MARKS_IN = 1.05, RESULT_MARKS_FULL = RESULT_MARKS_IN + 0.28;
  var RESULT_SETTLED_AT = RESULT_MARKS_FULL + 0.3;
  function heldWell(r) {
    return !!(r && r.won && (r.rival ? (r.margin | 0) > 0 : r.stars >= 2));
  }

  Game.prototype._retryLeaderboard = function () {
    if (this.mode !== 'daily' || (this.state !== 'won' && this.state !== 'lost') || !Lb.on()) return false;
    var state = Lb.status(); if (!state.pending || state.sending) return false;
    var self = this, result = this.result;
    this.lbRows = 'loading';
    Lb.flush(function () {
      if (self.result !== result || self.mode !== 'daily' || (self.state !== 'won' && self.state !== 'lost')) return;
      Lb.top(10, function (rows) { if (self.result === result) self.lbRows = rows || 'error'; });
    });
    return true;
  };
  Game.prototype._leaderboardStatusText = function () {
    var s = Lb.status();
    if (s.pending) return s.sending ? 'Sending score…' : 'Score waiting to send';
    if (this._lbJoined) return 'Your next Daily Siege can post';
    if (s.outcome === 'posted') return 'Score posted · your best stays on the ladder';
    return 'This run was not recorded online';
  };

  function campaignFinale(g, r) {
    return r.won && g.mode === 'campaign' && !r.trial && !r.rival && g.levelIdx === CAMPAIGN_MAPS - 1;
  }
  var KEEP_ENDINGS = [
    ['Auremma stirs in her sleep.', '“You kept the warm in, little one.”'],
    ['A tiny clank echoes down the gallery.', 'In her sleep, Mother hums along.'],
    ['Frost melts off the bottom stair.', 'Wick tucks a warm coin under her chin.'],
    ['Auremma opens one golden eye.', '“All four keeps? Show me how you did it.”'],
  ];
  var RETRY_ADVICE = {
    looter:'Try a machine beside a bend.',
    scout:'Slow Filchers with a Gemsinger.',
    brute:'Gemsinger magic gets past Bulwark armor.',
    shield:'Try magic against Shellback shields.',
    bat:'Crossbows can hit Gloomwings.',
    warlock:'Set a machine’s aim to Hexer.',
    blinker:'A chilled Blinker cannot teleport.',
    boss:'Slow the King with a Gemsinger.',
    sapper:'Send Wick to repair jammed machines.',
    splitter:'Use splash damage when Hogsheads split.'
  };
  function resultLocation(g,r) {
    if (g.mode !== 'campaign' || r.rival || campaignFinale(g,r)) return null;
    var total=g.totalWaves(), wave=Math.min(total,(r.wave|0)+1);
    return { name:MAPS[g.levelIdx].name, progress:r.won ? 'All '+total+' waves held' : 'Wave '+wave+' of '+total };
  }
  function resultStory(g, r) {
    if (g.mode === 'daily' && !Lb.configured()) {
      var best = r.bestWave || 0, waves = function (n) { return n + (n === 1 ? ' wave' : ' waves'); };
      var record = 'All-time best · ' + waves(best);
      if (g.seed !== dailySeed()) return [record, 'A new siege is ready.'];
      if (!best) return ['The first wave is still yours to beat.', 'Try a machine by the first bend.'];
      return [r.wave > r.previousBest ? 'New personal best!' : 'Today’s best · ' + waves(r.siegeBest || 0), record];
    }
    if (r.rival) {
      if (!r.won) return [r.rival + ' kept more gold.', 'Try guarding the way back out.'];
      if (!r.margin) return ['The hoards match, coin for coin.', 'The tie goes to Wick.'];
      return [r.rival + ' offers a claw.', '“Same time tomorrow?”'];
    }
    if (r.won && r.trial) return ['Wick inks a new page in his notebook.', '“That worked. What else can I build?”'];
    if (r.won) return KEEP_ENDINGS[g.levelIdx] || KEEP_ENDINGS[0];
    if (g.mode === 'campaign') {
      var thief=r.leaks && r.leaks[0] && r.leaks[0].type;
      var advice=thief==='bat' && g.mods.bannedTower==='ballista' ? 'Roosts can hit Gloomwings.' : RETRY_ADVICE[thief];
      return ['The cavern grows colder.', advice || 'Guard the road back out, too.'];
    }
    return ['The cavern grows colder.', 'Wick will not let it happen twice.'];
  }

  function duelMargin(r) {
    var margin = r.margin | 0, n = Math.abs(margin);
    return n ? (margin > 0 ? 'Won by ' : 'Lost by ') + n + (n===1 ? ' coin' : ' coins') : '';
  }

  function duelResultScore(ctx, g, r, signTop, unit) {
    var bottom=signTop-17, top=Math.max(8,g.view.safeT-g.view.oy+12*unit);
    var radius=Math.min(73, Math.max(24,(bottom-top-43)/2));
    var y=bottom-43-radius;
    for (var i=0;i<2;i++) {
      var x=WORLD_W/2+(i?94:-94), rival=i?g.rival:null;
      var tint=i?(rival?rival.tint:'#ffe9c4'):'#ffbf72';
      if(!i || rival)g._drawDuelPortrait(ctx,rival,x,y,radius,!i);
      var value=Math.max(0,(i?r.rivalHoard:r.hoard)|0);
      ctx.fillStyle='#231209';
      rr(ctx,x-74,bottom-51,148,51,12);ctx.fill();
      ctx.strokeStyle=tint;ctx.lineWidth=1.6;ctx.stroke();
      ctx.textAlign='left';ctx.font='bold '+Math.max(15,12*unit)+'px system-ui, sans-serif';
      inkText(ctx,(i?r.rival:'You').toUpperCase(),x-61,bottom-19,tint,3,1);
      ctx.textAlign='right';ctx.font='bold 30px Georgia, serif';
      inkText(ctx,String(value),x+61,bottom-16,'#ffe9c4',4,1);
      ctx.textAlign='center';
    }
    ctx.font='bold 19px Georgia, serif';
    inkText(ctx,'VS',WORLD_W/2,y+7,'#ffd483',5,1);
  }

  function siegeResultScore(ctx, g, r, signTop, unit) {
    var x=WORLD_W/2, top=Math.max(12,g.view.safeT-g.view.oy+12*unit);
    var y=(top+signTop)/2;
    var glow=ctx.createRadialGradient(x,y,15,x,y,136);
    glow.addColorStop(0,'rgba(37,13,6,.96)');glow.addColorStop(1,'rgba(20,9,4,0)');
    ctx.fillStyle=glow;ctx.fillRect(x-136,y-136,272,272);
    trackedCaps(ctx,'Daily Siege',x,y-46,Math.max(15,12*unit),'#ffdc96');
    var count=String(r.wave|0);
    fitFont(ctx,count,220,70,'Georgia,serif',28);
    inkText(ctx,count,x,y+20,'#ffdb78',8,3);
    ctx.font='bold '+Math.max(14,12*unit)+'px system-ui, sans-serif';
    inkText(ctx,(r.wave|0)===1?'WAVE SURVIVED':'WAVES SURVIVED',x,y+53,'#ffe9c4',6,1);
  }

  Game.prototype._drawFinale = function (ctx, rise) {
    var hero = this._myPlate(ART.images.hero_title), mound = this._slotPlate('hoard','mound');
    if (!hero) return;
    var cx = WORLD_W/2, top = Math.max(12, this.view.safeT - this.view.oy + 10);
    var base = 250-rise, h = Math.max(1, Math.min(228, base-top)), w = h*hero.width/hero.height;
    ctx.save();
    var light = ctx.createRadialGradient(cx,176,16,cx,176,184);
    light.addColorStop(0,'rgba(255,189,74,.8)');
    light.addColorStop(1,'rgba(238,97,21,0)');
    ctx.fillStyle=light; ctx.fillRect(cx-184,-8,368,368);
    if (mound) {
      var mh=284*mound.height/mound.width;
      ctx.drawImage(mound,cx-142,320-rise-mh,284,mh);
    }
    ctx.drawImage(hero,cx-w/2,base-h,w,h);
    for (var i=0;i<CAMPAIGN_MAPS;i++) {
      var t=RM?1:clamp(((this._resultT||0)-i*.15)*4,0,1);
      ctx.globalAlpha=t;
      var x=cx+[-138,-99,99,138][i], y=[157,93,93,157][i]+(1-t)*14;
      ctx.shadowColor='#ffaf35';ctx.shadowBlur=16;
      starCoin(ctx,x,y,14,true);
    }
    ctx.restore();
  };

  Game.prototype._drawResult = function (ctx) {
    var r = this.result || {};
    var RG = this._resultRects = resultGeom(this);
    var finale = campaignFinale(this,r), siege=this.mode==='daily';
    var resultRise = Math.max(0, (RG.solo ? 720 : 660) - RG.top);
    if (RG.solo && Lb.on()) resultRise += 60;
    if (r.leaks && r.leaks.length && (finale || r.trial)) resultRise += 20;
    if (r.rival) resultRise -= Math.max(0,3-(r.leaks||[]).length)*10;
    var RV = this.view, RB = R3D.on && R3D.ready ? null : ART.images.bg;
    if (RB) {
      var rbs = Math.max(RV.w / RB.width, RV.h / RB.height);
      var rbx = (RV.w - RB.width * rbs) / 2 - RV.ox, rby = (RV.h - RB.height * rbs) / 2 - RV.oy;
      var bandSlice = function (x, y, w, h) {
        ctx.drawImage(RB, (x - rbx) / rbs, (y - rby) / rbs, w / rbs, h / rbs, x, y, w, h);
      };
      for (var fs = 0; fs < 12; fs++) {
        ctx.globalAlpha = 1 - (fs + 0.5) / 12;
        if (RV.oy > 2) { bandSlice(0, fs * 3, WORLD_W, 3); bandSlice(0, WORLD_H - (fs + 1) * 3, WORLD_W, 3); }
        if (RV.ox > 2) { bandSlice(fs * 3, 0, 3, WORLD_H); bandSlice(WORLD_W - (fs + 1) * 3, 0, 3, WORLD_H); }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(10,6,4,0.45)'; ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
    ctx.fillStyle = RB ? 'rgba(12,7,5,0.545)' : 'rgba(12,7,5,0.75)';
    ctx.fillRect(-RV.ox - 60, -RV.oy - 60, RV.w + 120, RV.h + 120);
    var rs = ctx.createLinearGradient(0, 270, 0, 700);
    rs.addColorStop(0, 'rgba(10,6,4,0)');
    rs.addColorStop(0.10, 'rgba(10,6,4,0.62)');
    rs.addColorStop(0.86, 'rgba(10,6,4,0.62)');
    rs.addColorStop(1, 'rgba(10,6,4,0)');
    ctx.fillStyle = rs; ctx.fillRect(42, 270, WORLD_W - 84, 430);
    for (var cst = 0; cst < 8; cst++) {
      ctx.globalAlpha = (cst + 0.5) / 8;
      ctx.fillRect(18 + cst * 3, 270, 3, 430); ctx.fillRect(WORLD_W - 21 - cst * 3, 270, 3, 430);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    var HEAD_W = WORLD_W - 52, headY = 320 - resultRise, unit=1/RV.scale;
    if (finale) this._drawFinale(ctx, resultRise);
    var keepSummary = resultLocation(this,r);
    if (keepSummary) {
      var ru = Math.max(1,1/RV.scale), center = WORLD_W/2;
      var locationY = Math.max(55, RV.safeT - RV.oy + 31*ru);
      ctx.font = 'bold ' + Math.max(22,18*ru) + 'px Georgia, serif';
      inkText(ctx, keepSummary.name, center, locationY, '#ffe9c4', 6, 2);
      var progressY = locationY + 20*ru;
      var progressW = trackedCaps(ctx,keepSummary.progress,center,progressY,11*ru,'#ffd483');
      var edge = progressW/2 + 9*ru, mid = progressY - 4*ru;
      ctx.fillStyle = '#b78a41';
      for (var side=-1;side<=1;side+=2) {
        ctx.fillRect(center+side*edge,mid,side*24*ru,ru);
        ctx.beginPath(); ctx.arc(center+side*edge,mid+ru/2,2*ru,0,Math.PI*2); ctx.fill();
      }
    }
    var head = r.rival
      ? (r.won ? ((r.margin | 0) === 0 ? 'DEAD EVEN!'
                  : r.knockout && (r.rivalHoard | 0) <= 0 ? 'SACKED THEM!' : 'DUEL WON!')
               : 'DUEL LOST')
      : finale ? 'ALL KEEPS HELD!'
      : siege ? 'SIEGE ENDED'
      : (r.won ? 'HOARD HELD!' : 'HOARD LOST');
    var headPx = fitFont(ctx, head, HEAD_W, r.rival ? 38 : 42, 'Georgia, serif', 18);
    var signW = Math.min(WORLD_W - 30, Math.max(214, ctx.measureText(head).width + 52));
    var signTop=headY-headPx*.80-13;
    if (r.rival) duelResultScore(ctx,this,r,signTop,unit);
    if (siege) siegeResultScore(ctx,this,r,signTop,unit);
    signPlate(ctx, this.view, WORLD_W / 2 - signW / 2, signTop, signW, headPx * 1.18 + 22, false);
    signTitle(ctx, head, WORLD_W / 2, headY, headPx);
    ctx.strokeStyle = r.won ? 'rgba(158,245,143,0.55)' : 'rgba(255,123,123,0.55)';
    ctx.lineWidth = 2;
    platePath(ctx, WORLD_W / 2 - signW / 2 + 3, headY - headPx * 0.80 - 10, signW - 6, headPx * 1.18 + 16,
              Math.min(16, (headPx * 1.18 + 16) * 0.21));
    ctx.stroke();
    var CY = headY + headPx * 0.38 + 11;
    if (r.rival && (r.margin|0)!==0) {
      ctx.font = 'bold '+Math.max(16,13*unit)+'px system-ui, sans-serif';
      inkText(ctx,duelMargin(r),WORLD_W/2,CY+21,r.won?'#aeffa8':'#ffad83',4,1);
      CY+=30;
    }
    if (r.trial) {
      ctx.font = 'bold '+Math.max(14,11*unit)+'px system-ui, sans-serif';
      var trialTxt = (r.won ? 'TRIAL COMPLETE · ' : 'TRIAL · ') + r.trial.toUpperCase();
      trialTxt = fitText(ctx, trialTxt, WORLD_W - 68);
      var trialW = ctx.measureText(trialTxt).width;
      inkText(ctx, trialTxt, WORLD_W / 2 - (r.won ? 9 : 0), CY + 16, r.won ? '#ffd75e' : '#e8cbb4', 4, 1);
      if (r.won) starCoin(ctx, WORLD_W / 2 - 9 + trialW / 2 + 12, CY + 11, 8, true);
      CY += 24;
    }
    if (r.won && !r.rival) {
      CY += 5;
      for (var s = 0; s < 3; s++) {
        var earned = s < r.stars;
        var pop = 1;
        if (earned && !RM) {
          var since = (this._resultT || 0) - (0.22 + s * 0.26);
          if (since <= 0) continue;
          pop = 1 + 0.55 * Math.exp(-since * 9) * Math.cos(since * 22);
        }
        starCoin(ctx, WORLD_W / 2 - 46 + s * 46, CY + 19, 19 * pop, earned);
      }
      CY += 42;
    }
    var CX = WORLD_W / 2;
    var RY = CY;

    var mkFade = RM ? 1 : Math.max(0, Math.min(1, ((this._resultT || 0) - RESULT_MARKS_IN) / (RESULT_MARKS_FULL - RESULT_MARKS_IN)));
    if ((r.marks | 0) > 0) RY+=4;
    if ((r.marks | 0) > 0 && mkFade > 0) {
      ctx.save(); ctx.globalAlpha = mkFade;
      var mkTxt = '+' + (r.marks | 0) + '  HOARD MARKS';
      ctx.font = 'bold '+Math.max(13,11/RV.scale)+'px system-ui, sans-serif';
      var mkW = ctx.measureText(mkTxt).width + 40;
      var mkX = WORLD_W / 2 - mkW / 2;
      ctx.fillStyle = 'rgba(96,66,28,0.55)';
      rr(ctx, mkX, RY + 2, mkW, 24, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(255,215,110,0.75)'; ctx.lineWidth = 1.5;
      rr(ctx, mkX, RY + 2, mkW, 24, 8); ctx.stroke();
      hoardMarkGlyph(ctx, mkX + 15, RY + 14, 8);
      ctx.textAlign = 'left';
      inkText(ctx, mkTxt, mkX + 28, RY + 18, '#ffe9c4', 3, 1);
      ctx.textAlign = 'center';
      ctx.restore();
    }
    if ((r.marks | 0) > 0) RY += 26;
    RY += 8;
    var LEDGER_W=380;
    var facts = [
      ['Treasure kept','Kept',(r.hoard|0)+' / '+CFG.startHoard,r.won?'#ffd75e':'#ff9a9a'],
      ['Carried off','Stolen',r.lost|0,(r.lost|0)>0?'#ff9a9a':'#ffd75e'],
      ['Raiders slain','Slain',r.kills|0],
    ];
    if(r.toll>0)facts.push(['Wick saved','Saved',r.toll|0]);
    RY+=statRow(ctx,{x:CX-LEDGER_W/2,y:RY,w:LEDGER_W,h:61},facts,unit)+6;
    var sacks = r.inSacks | 0;
    if (sacks > 0) {
      var sackTxt = sacks + (sacks===1 ? ' coin still in a raider’s sack' : ' coins still in raiders’ sacks');
      ctx.font = Math.max(12.5,11*unit) + 'px system-ui, sans-serif';
      inkText(ctx, fitText(ctx, sackTxt, LEDGER_W - 12), CX, RY + 14, '#e6cfb1', 3, 1);
      RY += 26;
    }
    ctx.fillStyle = '#ffe9c4'; ctx.font = '17px system-ui, sans-serif';
    if (r.leaks && r.leaks.length) {
      var pitch=Math.max(21,16*unit), leakCount=Math.min(3,r.leaks.length);
      RY+=13;
      var titleW=trackedCaps(ctx,'who got through',CX,RY,Math.max(12,10.5*unit),'#ffd483');
      ctx.fillStyle='#996837';
      for(var flank=-1;flank<=1;flank+=2) {
        var start=titleW/2+10;
        ctx.fillRect(CX+flank*start,RY-5,flank*(154-start),unit);
      }
      for (var lz=0;lz<leakCount;lz++) {
        var lr=r.leaks[lz], ly=RY+(lz+1)*pitch;
        var card=ENEMY_CARDS[lr.type], lname=card?card[0]:lr.type.toUpperCase();
        var li2=ART.images['e_'+lr.type];
        if (li2) {
          var lih=pitch-1, liw=lih*(li2.width/li2.height);
          ctx.drawImage(li2,CX-126-liw/2,ly-lih*.76,liw,lih);
        }
        ctx.textAlign='left';ctx.font='bold '+Math.max(14,11.5*unit)+'px system-ui,sans-serif';
        inkText(ctx,fitText(ctx,lname,150),CX-105,ly,'#ffe6bb',3,1);
        ctx.textAlign='right';
        inkText(ctx,'−'+lr.coins,CX+77,ly,'#ff9893',3,1);
        ctx.font=Math.max(13,11.5*unit)+'px system-ui,sans-serif';
        inkText(ctx,'Wave '+lr.wave,CX+151,ly,'#e6cfb1',3,1);
        ctx.textAlign='center';
      }
      RY+=leakCount*pitch+9;
    }
    var storyY=RY+20, story=resultStory(this,r);
    var storySize=Math.max(16,13*unit), leading=Math.max(23,18*unit);
    if (r.rival) storyY+=Math.max(0,(RG.top-storyY-leading-36)*.34);
    ctx.font='italic '+storySize+'px Georgia, serif';
    inkText(ctx,story[0],CX,storyY,'#ffce8e',6,2);
    if (!r.won && !siege) fitFont(ctx,story[1],LEDGER_W-10,Math.max(15,12.5*unit),'system-ui,sans-serif',14);
    inkText(ctx,story[1],CX,storyY+leading,!r.won && !siege?'#ffebc5':'#ffce8e',6,2);
    this._lbOptRect = null; this._lbRetryRect = null;
    if (this.mode === 'daily' && Lb.configured()) {
      var optTxt = !Lb.on() ? 'not posting — tap to join the ladder'
        : this._lbJoined ? 'posting from your next Daily Siege — tap to stop'
        : Lb.hasId() ? 'posting as ' + Lb.tag() + ' — tap to stop'
        : 'posting is on — tap to stop';
      ctx.font = Math.max(13,11*unit)+'px system-ui, sans-serif';
      var optW = ctx.measureText(optTxt).width + 36;
      var optH = Math.max(44,44*unit), optTop=RG.top-8*unit-optH;
      this._lbOptRect = { x: CX - optW / 2, y: optTop, w: optW, h: optH };
      forgePlate(ctx, this._lbOptRect, 'util');
      inkText(ctx, optTxt, CX, optTop+optH/2+4*unit, '#ffe9c4', 4, 1);
    }
    if (this.mode === 'daily' && Lb.on()) {
      var LBY = storyY + leading + 23, LBR = LBY + 41, posting = Lb.status();
      if (posting.pending) {
        var retryH = Math.max(44, 44 / this.view.scale);
        var retry = this._lbRetryRect = { x: CX - 92, y: this._lbOptRect.y - 8*unit - retryH, w: 184, h: retryH };
        ctx.fillStyle = posting.sending ? '#473830' : '#745028';
        rr(ctx, retry.x, retry.y, retry.w, retry.h, 9); ctx.fill();
        ctx.strokeStyle = '#be965b'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#fff0d3'; ctx.font = 'bold '+Math.max(13,11.5*unit)+'px system-ui, sans-serif';
        ctx.fillText(posting.sending ? 'SENDING…' : 'RETRY SCORE', CX, retry.y + retry.h / 2 + 4);
      }
      var ladderBottom = (this._lbRetryRect || this._lbOptRect).y - 12;
      var hasLadderRoom = LBR <= ladderBottom;
      if (hasLadderRoom) {
        ctx.fillStyle = '#ffd75e'; ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.fillText('— ALL-TIME BEST SIEGES —', CX, LBY);
      }
      ctx.fillStyle = posting.outcome === 'posted' ? '#9ef58f' : '#c9b8ff';
      ctx.font = Math.max(12,10.5*unit)+'px system-ui, sans-serif';
      ctx.fillText(this._leaderboardStatusText(), CX,
                   hasLadderRoom ? LBY + 21 : Math.min(LBY, ladderBottom + 6));
      if (!hasLadderRoom) {
      } else if (this.lbRows === 'loading') {
        ctx.fillStyle = '#c9b8ff'; ctx.font = '13px system-ui, sans-serif';
        ctx.fillText('fetching the ladder…', CX, LBR);
      } else if (this.lbRows === 'error' || !this.lbRows) {
        ctx.fillStyle = '#8a7f72'; ctx.font = '13px system-ui, sans-serif';
        ctx.fillText('Ladder unavailable right now', CX, LBR);
      } else if (!this.lbRows.length) {
        ctx.fillStyle = '#c9b8ff'; ctx.font = '13px system-ui, sans-serif';
        ctx.fillText('no siegers yet — yours could be first', CX, LBR);
      } else {
        ctx.font = '13px ui-monospace, Menlo, monospace';
        var mine = Lb.hasId() ? Lb.tag() : null;
        var nFit = Math.max(0, Math.floor((ladderBottom - LBR) / 17) + 1);
        var nShow = Math.min(8, this.lbRows.length, nFit);
        for (var bi = 0; bi < nShow; bi++) {
          var row = this.lbRows[bi];
          var nm = Lb.safeName(String(row.display_name || ''));
          ctx.fillStyle = nm === mine ? '#9ef58f' : '#ffe9c4';
          ctx.textAlign = 'left';
          ctx.fillText((bi + 1) + '.  ' + nm, CX - 105, LBR + bi * 17);
          ctx.textAlign = 'right';
          ctx.fillText('wave ' + (row.value | 0), CX + 105, LBR + bi * 17);
        }
        ctx.textAlign = 'center';
      }
    } else if (finale) {
      var starCount=Save.starsTotal();
      ctx.font = 'bold '+Math.max(14,11.5*unit)+'px system-ui, sans-serif';
      inkText(ctx, 'Campaign complete  ·  ' + starCount + ' of ' + (3*CAMPAIGN_MAPS) + ' stars',
              CX, Math.min(RG.top - 12, storyY + 69), '#ffdf92', 3, 1);
    } else if (!r.rival) {
      var rimg = this._myPlate(ART.images.hero_title||ART.images.hero);
      if (rimg) {
        var wickTop = Math.max(storyY + leading + 13, 520);
        var rh = Math.min(109.3, RG.top - 14 - wickTop);
        if (rh >= 54) {
          var rw = rh * (rimg.width / rimg.height);
          var flap = RM ? 0 : Math.sin(this.worldT * 2.2 * Math.PI * 2);
          var rb = RM ? 0 : -Math.max(0, flap) * 3;
          ctx.save(); ctx.translate(WORLD_W / 2, RG.top - 14 + rb);
          if (!this._drawFootWick(ctx, rimg, 'front', rh, rw, { mode: 'crew', far: 0, near: 0, farLift: 0, nearLift: 0, tool: 0 }))
            ctx.drawImage(rimg, -rw / 2, -rh, rw, rh);
          ctx.restore();
        }
      }
    }
    var locked = this.resultLockT > 0;
    if (RG.primary) {
      var action = RG.primary, actionY = action.y + action.h/2;
      forgePlate(ctx, action, locked ? 'lock' : 'ember');
      trackedCaps(ctx, action.label, CX, actionY + (action.detail ? -1 : 5)*unit,
                  Math.max(14,12*unit), locked ? '#c9b79c' : '#fff0d5');
      if (action.detail) {
        ctx.font='600 '+Math.max(12,11*unit)+'px system-ui, sans-serif';
        inkText(ctx,action.detail,CX,actionY+Math.max(13,13*unit),locked?'#bca888':'#ffe6b4',3,1);
      }
    }
    forgePlate(ctx, RG.back, locked ? 'lock' : 'util');
    trackedCaps(ctx, 'to the title', CX, RG.back.y + RG.back.h / 2 + 4.5*unit,
                Math.max(13,11*unit), locked ? '#c9b79c' : '#e9dac2');
    ctx.textAlign = 'left';
  };

  var RAIDER_FRAMES=new WeakMap();
  function rememberRaiders(game){
    var bank=RAIDER_FRAMES.get(game);
    if(!bank){bank={samples:new WeakMap(),frame:0};RAIDER_FRAMES.set(game,bank);}
    bank.from=game.worldT;
    var h=game.hero;
    if(bank.wick!==h){bank.wick=h;bank.wickView=Object.create(h);}
    bank.wx=h.x;bank.wy=h.y;bank.held=h.manned||h.downT>0;
    for(var i=0;i<game.enemies.length;i++){
      var e=game.enemies[i],sample=bank.samples.get(e);
      if(!sample){sample={view:Object.create(e)};bank.samples.set(e,sample);}
      sample.d=e.d;sample.x=e.px;sample.y=e.py;sample.fleeing=e.fleeing;
      sample.grab=e.grabT;sample.net=e.groundedT;
    }
  }
  function paintedRaider(game,e){
    var bank=RAIDER_FRAMES.get(game);
    if(!bank||!bank.rendering||game.worldT!==bank.from+1/CFG.stepHz)return e;
    var s=bank.samples.get(e);
    if(!s||s.fleeing!==e.fleeing||Math.abs(s.d-e.d)>4||
       Math.abs(s.x-e.px)>4||Math.abs(s.y-e.py)>4)return e;
    var v=s.view,t=bank.fraction;
    if(s.frame===bank.frame)return v;
    s.frame=bank.frame;
    v.d=s.d+(e.d-s.d)*t;
    var at=pathPointAt(v.d,e.ln);v.px=at.x;v.py=at.y;
    v.grabT=s.grab+(e.grabT-s.grab)*t;
    v.groundedT=s.net>=e.groundedT?s.net+(e.groundedT-s.net)*t:e.groundedT;
    v.paintTime=bank.from+t/CFG.stepHz;
    return v;
  }
  Game.prototype._frame = function (ts) {
    requestAnimationFrame(this._frame);
    if (!this._last) this._last = ts;
    var dtRaw = Math.min(0.1, (ts - this._last) / 1000);
    this._last = ts;
    if (this._freeze) { this._acc = 0; this._cosmetic(dtRaw); this.draw(0); return; }
    var STEP = 1 / CFG.stepHz;
    this._acc += dtRaw * (this.state === 'playing' ? this.speed : 1);
    var n = 0, cap = 8 * this.speed;
    while (this._acc >= STEP && n < cap) {
      this._acc -= STEP;
      if((this._acc<STEP || n+1===cap) && this.state==='playing')rememberRaiders(this);
      this.update(STEP); n++;
    }
    if (this._acc >= STEP) this._acc = 0;
    this._cosmetic(dtRaw);
    var bank=RAIDER_FRAMES.get(this);
    if(bank){
      bank.rendering=this.state==='playing'&&!(this.hitstopT>0);
      bank.fraction=this._acc/STEP;bank.frame++;
    }
    this.draw(this._acc / STEP);
    if(bank)bank.rendering=false;
  };

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function drawSpriteBottom(ctx, id, cx, baseY, drawW) {
    var img = (typeof id === 'string') ? ART.images[id] : id;
    if (!img) return false;
    var h = drawW * (img.height / img.width);
    ctx.drawImage(img, cx - drawW / 2, baseY - h, drawW, h);
    return true;
  }
  function stampCastle(ctx, kind, r, ink, face) {
    function block(x, w, top, mer) {
      var y1 = 0.86, n = mer | 0;
      ctx.moveTo(x - w, y1);
      ctx.lineTo(x - w, top);
      if (n > 0) {
        var step = (2 * w) / (n * 2 - 1);
        for (var i = 0; i < n * 2 - 1; i++) {
          ctx.lineTo(x - w + step * (i + 1), (i % 2 === 0) ? top - 0.24 : top);
        }
      } else { ctx.lineTo(x + w, top); }
      ctx.lineTo(x + w, y1);
      ctx.closePath();
    }
    function roof(x, w, top) {
      ctx.moveTo(x - w, top); ctx.lineTo(x, top - 0.46); ctx.lineTo(x + w, top);
      ctx.closePath();
    }
    function arch(x, w, h) {
      ctx.moveTo(x - w, 0.86);
      ctx.lineTo(x - w, h + w);
      ctx.arc(x, h + w, w, Math.PI, 0);
      ctx.lineTo(x + w, 0.86);
      ctx.closePath();
    }
    ctx.save(); ctx.scale(r, r);
    ctx.fillStyle = ink;
    ctx.beginPath();
    if (kind === 'gate') {
      block(-0.68, 0.20, -0.22, 2); block(0.68, 0.20, -0.22, 2); block(0, 0.34, 0.10, 3);
    } else if (kind === 'keep') {
      block(0, 0.42, -0.50, 3); block(-0.76, 0.16, -0.06, 2); block(0.76, 0.16, -0.06, 2);
    } else if (kind === 'citadel') {
      block(-0.80, 0.15, -0.20, 2); block(-0.32, 0.15, -0.56, 2);
      block(0.32, 0.15, -0.56, 2);  block(0.80, 0.15, -0.20, 2);
      block(0, 0.94, 0.30, 0);
    } else if (kind === 'bastion') {
      ctx.moveTo(-0.96, 0.86); ctx.lineTo(-0.80, 0.24); ctx.lineTo(-0.44, 0.24);
      ctx.lineTo(-0.44, 0.86); ctx.closePath();
      ctx.moveTo(0.96, 0.86); ctx.lineTo(0.80, 0.24); ctx.lineTo(0.44, 0.24);
      ctx.lineTo(0.44, 0.86); ctx.closePath();
      block(0, 0.40, -0.26, 0);
      ctx.moveTo(-0.52, 0.86); ctx.lineTo(-0.52, 0.44); ctx.lineTo(0.52, 0.44);
      ctx.lineTo(0.52, 0.86); ctx.closePath();
    } else {
      block(0, 0.22, -0.34, 0); roof(0, 0.30, -0.34);
      block(-0.68, 0.14, 0.06, 0); roof(-0.68, 0.20, 0.06);
      block(0.68, 0.14, 0.06, 0);  roof(0.68, 0.20, 0.06);
    }
    ctx.fill();
    ctx.fillStyle = face;
    ctx.beginPath();
    if (kind === 'gate')          { arch(0, 0.15, 0.34); }
    else if (kind === 'keep')     { arch(0, 0.13, 0.42); }
    else if (kind === 'citadel')  { arch(0, 0.14, 0.52); }
    else if (kind === 'bastion')  { arch(0, 0.13, 0.56); }
    else                          { arch(0, 0.10, 0.56); }
    ctx.fill();
    ctx.restore();
  }

  function drawCoin(ctx, cx, cy, r, coin) {
    coin = coin || COINS[0];
    if (coin.art && ART.images[coin.art]) {
      var im = ART.images[coin.art];
      ctx.drawImage(im, cx - r, cy - r, r * 2, r * 2);
      return;
    }
    ctx.save();
    ctx.translate(cx, cy);
    var g = ctx.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.10, 0, 0, r * 1.12);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.28, coin.face);
    g.addColorStop(1, coin.edge);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
    ctx.strokeStyle = coin.edge; ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.90, 0, 6.283); ctx.stroke();
    var a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * 0.5;
    ctx.save(); ctx.translate(0, -r * 0.10);
    stampCastle(ctx, coin.stamp, r * 0.60, '#ffffff', 'rgba(255,255,255,0)');
    ctx.restore();
    ctx.globalAlpha = a0;
    ctx.save(); ctx.translate(0, r * 0.02);
    stampCastle(ctx, coin.stamp, r * 0.60, coin.ink, coin.face);
    ctx.restore();
    ctx.restore();
  }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function inkText(ctx, txt, x, y, fill, blur, oy, shadow) {
    ctx.save();
    ctx.shadowColor = shadow || 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = blur === undefined ? 6 : blur;
    ctx.shadowOffsetY = oy === undefined ? 2 : oy;
    ctx.fillStyle = fill;
    ctx.fillText(txt, x, y);
    ctx.restore();
  }

  function engrave(ctx, txt, x, y, fill) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(txt, x, y - 1);
    ctx.fillStyle = 'rgba(255,226,170,0.16)';
    ctx.fillText(txt, x, y + 1.5);
    ctx.fillStyle = fill;
    ctx.fillText(txt, x, y);
  }

  function forgePlate(ctx, r, tone) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    var g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    if (r.plain && (tone==='tide' || tone==='brasslit')) {
      var stops=tone==='tide'?['#3c9b9d','#197681','#105366','#083144','#041926']
                            :['#c09049','#895921','#684015','#46260e','#271006'];
      g.addColorStop(0,stops[0]);g.addColorStop(.075,stops[1]);g.addColorStop(.54,stops[2]);
      g.addColorStop(.93,stops[3]);g.addColorStop(1,stops[4]);
    }
    else if (tone === 'ember') { g.addColorStop(0, '#e05a4a'); g.addColorStop(0.52, '#b93636'); g.addColorStop(1, '#8e2626'); }
    else if (tone === 'cold') { g.addColorStop(0, '#6a4fb0'); g.addColorStop(0.55, '#4c357f'); g.addColorStop(1, '#3b2a6e'); }
    else if (tone === 'lock') { g.addColorStop(0, '#3b2c25'); g.addColorStop(1, '#241a16'); }
    else if (tone === 'tide') { g.addColorStop(0, '#14697c'); g.addColorStop(0.55, '#0c4859'); g.addColorStop(1, '#092f40'); }
    else if (tone === 'brasslit') { g.addColorStop(0, '#8a5f22'); g.addColorStop(0.55, '#634214'); g.addColorStop(1, '#4a3110'); }
    else { g.addColorStop(0, 'rgba(46,28,18,0.88)'); g.addColorStop(1, 'rgba(18,10,8,0.92)'); }
    var rad = Math.min(12, Math.min(r.w, r.h) * 0.26);
    var lip = Math.max(5, Math.min(13, r.w * 0.11));
    ctx.fillStyle = g; rr(ctx, r.x, r.y, r.w, r.h, rad); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = tone === 'cold' ? 'rgba(190,175,255,0.42)' : 'rgba(255,220,170,0.34)';
    ctx.lineWidth = 1; ctx.beginPath();
    ctx.moveTo(r.x + lip, r.y + 1.5); ctx.lineTo(r.x + r.w - lip, r.y + 1.5); ctx.stroke();
    ctx.strokeStyle = tone === 'cold' ? 'rgba(160,138,223,0.72)'
                    : tone === 'lock' ? 'rgba(212,168,64,0.20)' : 'rgba(255,215,94,0.55)';
    ctx.lineWidth = 1.5; rr(ctx, r.x + 0.75, r.y + 0.75, r.w - 1.5, r.h - 1.5, Math.max(1, rad - 1)); ctx.stroke();
    if(!r.plain)plateRivets(ctx, r.x, r.y, r.w, r.h, tone, r.topRivetsOnly);
    else if(tone==='tide'||tone==='brasslit'){
      var rim=ctx.createLinearGradient(0,r.y,0,r.y+r.h);
      rim.addColorStop(0,'#ffe3a0');rim.addColorStop(.3,'#ba8339');
      rim.addColorStop(.82,'#794516');rim.addColorStop(1,'#c28c43');
      ctx.strokeStyle=rim;ctx.lineWidth=1.4;
      rr(ctx,r.x+.8,r.y+.8,r.w-1.6,r.h-1.6,rad-1);ctx.stroke();
      ctx.strokeStyle='rgba(29,12,2,.6)';ctx.lineWidth=1;
      rr(ctx,r.x+2,r.y+2,r.w-4,r.h-4,rad-2);ctx.stroke();
    }
    if (tone === 'cold') {
      var cl = ctx.createLinearGradient(r.x, 0, r.x + 9, 0);
      cl.addColorStop(0, 'rgba(160,140,255,0.50)'); cl.addColorStop(1, 'rgba(160,140,255,0)');
      ctx.fillStyle = cl; rr(ctx, r.x + 1, r.y + 1, 9, r.h - 2, 10); ctx.fill();
    }
  }


  function platePath(ctx, x, y, w, h, c) {
    ctx.beginPath();
    ctx.moveTo(x + c, y); ctx.lineTo(x + w - c, y); ctx.lineTo(x + w, y + h / 2);
    ctx.lineTo(x + w - c, y + h); ctx.lineTo(x + c, y + h); ctx.lineTo(x, y + h / 2);
    ctx.closePath();
  }

  function plateRivets(ctx, x, y, w, h, tone, topOnly) {
    var ins = Math.max(6, Math.min(11, Math.min(w, h) * 0.24));
    for (var i = 0; i < (topOnly ? 2 : 4); i++) {
      var rx = x + (i % 2 ? w - ins : ins), ry = y + (i < 2 ? ins : h - ins);
      ctx.fillStyle = tone === 'cold' ? '#8f7cc4' : '#d4a840';
      ctx.beginPath(); ctx.arc(rx, ry, 2.4, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.arc(rx, ry, 2.4, 0.5, 2.6); ctx.fill();
    }
  }

  function signPlate(ctx, v, x, y, w, h, chain) {
    if (chain !== false) {
      var chTop = -(v && v.oy || 0) - 12;
      for (var cxi = 0; cxi < 2; cxi++) {
        var chx = x + (cxi ? w - 30 : 30);
        var cg = ctx.createLinearGradient(0, chTop, 0, y);
        cg.addColorStop(0, '#8f7038'); cg.addColorStop(1, '#d4a840');
        ctx.strokeStyle = cg; ctx.lineWidth = 2;
        for (var lky = y - 6; lky > chTop; lky -= 9) {
          ctx.beginPath(); ctx.ellipse(chx, lky, 3.5, 4.5, 0, 0, 6.283); ctx.stroke();
        }
      }
    }
    var ch = Math.min(16, h * 0.21);
    var bg = ctx.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, 'rgba(46,28,18,0.92)'); bg.addColorStop(1, 'rgba(18,10,8,0.95)');
    ctx.fillStyle = bg; platePath(ctx, x, y, w, h, ch); ctx.fill();
    ctx.strokeStyle = 'rgba(212,168,64,0.62)'; ctx.lineWidth = 2;
    platePath(ctx, x + 1, y + 1, w - 2, h - 2, ch); ctx.stroke();
    plateRivets(ctx, x, y, w, h);
  }

  function workshopGear(ctx,cx,by,size) {
    var letter=ctx.measureText('O'), left=cx-ctx.measureText('HOARDLING').width/2;
    var height=letter.actualBoundingBoxAscent || size*.72;
    var radius=Math.min(letter.width*.49,height*.54);
    ctx.save();
    ctx.translate(left+ctx.measureText('H').width+letter.width/2,by-height*.5);
    ctx.scale(radius,radius);
    var brass=ctx.createLinearGradient(0,-1,0,1);
    brass.addColorStop(0,'#fff2ab');brass.addColorStop(.48,'#ffba36');brass.addColorStop(1,'#b76212');
    ctx.fillStyle=brass;ctx.strokeStyle='#71300c';ctx.lineWidth=.07;ctx.lineJoin='round';
    ctx.beginPath();
    for(var i=0;i<10;i++){
      var a=i*Math.PI/5;
      for(var j=0;j<4;j++){
        var angle=a+(j-1.5)*.17, r=(j===0||j===3) ? .84 : 1;
        ctx.lineTo(r*Math.cos(angle),r*Math.sin(angle));
      }
    }
    ctx.closePath();ctx.stroke();ctx.fill();
    var gem=ctx.createLinearGradient(-.4,-.4,.4,.4);
    gem.addColorStop(0,'#28e5fa');gem.addColorStop(.45,'#067da4');
    gem.addColorStop(.64,'#07466e');gem.addColorStop(1,'#26cce9');
    ctx.beginPath();ctx.arc(0,0,.56,0,Math.PI*2);
    ctx.fillStyle=gem;ctx.fill();ctx.lineWidth=.1;ctx.strokeStyle='#71380e';ctx.stroke();
    ctx.beginPath();ctx.ellipse(-.18,-.25,.19,.09,-.6,0,Math.PI*2);
    ctx.fillStyle='#d2ffff';ctx.fill();
    ctx.restore();
  }

  function signTitle(ctx, txt, cx, by, size, t) {
    ctx.textAlign = 'center';
    ctx.font = 'bold ' + size.toFixed(1) + 'px Georgia, serif';
    ctx.fillStyle = 'rgba(8,4,3,0.78)'; ctx.fillText(txt, cx, by + 3);
    ctx.strokeStyle = '#5b2a10'; ctx.lineWidth = Math.max(2, size * 0.065); ctx.lineJoin = 'round';
    ctx.strokeText(txt, cx, by);
    var mg = ctx.createLinearGradient(0, by - size * 0.72, 0, by + size * 0.10);
    mg.addColorStop(0.00, '#fff3cf'); mg.addColorStop(0.42, '#ffd75e');
    mg.addColorStop(0.78, '#e8a02a'); mg.addColorStop(1.00, '#b96a12');
    ctx.fillStyle = mg; ctx.fillText(txt, cx, by);
    var hg = ctx.createLinearGradient(0, by - size * 0.72, 0, by + size * 0.10);
    hg.addColorStop(0.00, 'rgba(255,255,235,0.55)');
    hg.addColorStop(0.30, 'rgba(255,255,235,0.10)');
    hg.addColorStop(0.46, 'rgba(255,255,235,0)');
    ctx.fillStyle = hg; ctx.fillText(txt, cx, by);
    ctx.strokeStyle = 'rgba(255,225,160,0.42)'; ctx.lineWidth = 1;
    ctx.strokeText(txt, cx, by);
    if (t !== undefined) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,190,90,' + (0.10 + 0.06 * Math.sin(t * 1.7)).toFixed(3) + ')';
      ctx.fillText(txt, cx, by);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function roomBackdrop(ctx,v) {
    var x=-v.ox,y=-v.oy,w=v.w,h=v.h,bg=ART.images.bg;
    ctx.fillStyle='#140c09';ctx.fillRect(x,y,w,h);
    if (!bg) return;
    var k=Math.max(w/bg.width,h/bg.height),bw=bg.width*k,bh=bg.height*k;
    ctx.drawImage(bg,x+(w-bw)/2,y+(h-bh)/2,bw,bh);
    var wash=ctx.createLinearGradient(0,y,0,y+h);
    wash.addColorStop(0,'rgba(12,6,4,.32)');
    wash.addColorStop(.28,'rgba(13,7,5,.73)');
    wash.addColorStop(1,'rgba(10,5,4,.8)');
    ctx.fillStyle=wash;ctx.fillRect(x,y,w,h);
  }

  function roomHeader(ctx, v, title, baseY, maxSize) {
    var top = -(v && v.oy || 0) + ((v && v.safeT) || 0);
    var size = fitFont(ctx, title, WORLD_W - 96, maxSize || 30, 'Georgia, serif', 16);
    var w = Math.min(WORLD_W - 28, Math.max(206, ctx.measureText(title).width + 54));
    var h = size * 1.18 + 22, y = baseY - size * 0.80 - 11;
    signPlate(ctx, v, WORLD_W / 2 - w / 2, y, w, h, y - top > 26);
    signTitle(ctx, title, WORLD_W / 2, baseY, size);
    return { y: y, h: h, bottom: y + h };
  }

  function fitFont(ctx, txt, maxW, px, face, min) {
    face = face || 'Georgia, serif'; min = min || 11;
    var s = px;
    ctx.font = 'bold ' + s + 'px ' + face;
    while (s > min && ctx.measureText(txt).width > maxW) {
      s = Math.max(min, s - (s > 24 ? 2 : 1));
      ctx.font = 'bold ' + s + 'px ' + face;
    }
    return s;
  }

  function trackedCaps(ctx, txt, cx, y, size, fill, track, align) {
    txt = String(txt).toUpperCase(); track = track === undefined ? size * 0.14 : track;
    ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
    var total = 0, i;
    for (i = 0; i < txt.length; i++) total += ctx.measureText(txt[i]).width + track;
    total -= track;
    var x = align === 'left' ? cx : cx - total / 2;
    ctx.textAlign = 'left';
    for (i = 0; i < txt.length; i++) {
      inkText(ctx, txt[i], x, y, fill, 4, 1);
      x += ctx.measureText(txt[i]).width + track;
    }
    ctx.textAlign = 'center';
    return total;
  }

  var STAT_PAD = 20, STAT_MIN_H = 58;
  function statRow(ctx, r, cells, unit) {
    r = { x: r.x, y: r.y, w: r.w, h: Math.max(STAT_MIN_H, r.h) };
    forgePlate(ctx, r, 'util');
    var inner = r.w - STAT_PAD * 2, cw = inner / cells.length;
    for (var i = 0; i < cells.length; i++) {
      var cx = r.x + STAT_PAD + cw * (i + 0.5);
      if (i) {
        var sx = r.x + STAT_PAD + cw * i;
        ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(sx, r.y + 14); ctx.lineTo(sx, r.y + r.h - 14); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,226,170,0.10)';
        ctx.beginPath(); ctx.moveTo(sx + 1, r.y + 14); ctx.lineTo(sx + 1, r.y + r.h - 14); ctx.stroke();
      }
      var cell=cells[i], size=Math.max(11,10.5*unit);
      ctx.font='bold '+size+'px system-ui,sans-serif';
      var label=cell[0].toUpperCase();
      if(ctx.measureText(label).width>cw-8)label=cell[1].toUpperCase();
      ctx.textAlign='center';
      inkText(ctx,label,cx,r.y+19,'#e5cc99',3,1);
      fitFont(ctx,String(cell[2]),cw-8,24,'Georgia,serif',13);
      inkText(ctx,String(cell[2]),cx,r.y+r.h-12,cell[3]||'#ffd75e',5,2);
    }
    return r.h;
  }

  function starCoin(ctx, cx, cy, rad, earned) {
    ctx.save();
    ctx.translate(cx, cy);
    var i, a, rr2;
    if (!earned) {
      ctx.fillStyle = '#241b16';
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, 6.283); ctx.fill();
    }
    var g = ctx.createRadialGradient(-rad * 0.3, -rad * 0.4, rad * 0.15, 0, 0, rad);
    if (earned) { g.addColorStop(0, '#fff3c4'); g.addColorStop(0.55, '#ffd24a'); g.addColorStop(1, '#a86c14'); }
    else { g.addColorStop(0, '#6a5a4a'); g.addColorStop(1, '#332721'); }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, rad, 0, 6.283); ctx.fill();
    ctx.strokeStyle = earned ? 'rgba(120,74,12,0.9)' : 'rgba(90,76,62,0.9)';
    ctx.lineWidth = 1.2; ctx.stroke();
    function starPath(dy) {
      ctx.beginPath();
      for (i = 0; i < 10; i++) {
        a = -Math.PI / 2 + i * Math.PI / 5;
        rr2 = (i % 2 ? rad * 0.36 : rad * 0.78);
        ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr2, Math.sin(a) * rr2 + dy);
      }
      ctx.closePath();
    }
    if (earned) { starPath(0); ctx.fillStyle = '#fffbe8'; ctx.fill(); }
    else {
      starPath(0); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
      starPath(rad * 0.075); ctx.fillStyle = 'rgba(255,226,170,0.16)'; ctx.fill();
    }
    ctx.restore();
  }

  function numeralSeal(ctx, cx, cy, n, live) {
    var g = ctx.createRadialGradient(cx - 4, cy - 5, 2, cx, cy, 17);
    if (live) { g.addColorStop(0, '#f4d98c'); g.addColorStop(1, '#8f6a20'); }
    else { g.addColorStop(0, '#6a5a4a'); g.addColorStop(1, '#332721'); }
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 6.283); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = live ? '#5b3d12' : '#241c17'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 6.283); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillStyle = live ? '#2a1a08' : '#0f0b09';
    ctx.fillText(String(n), cx, cy + 6);
  }

  function embers(ctx, t, from, to, sz, aMul) {
    ctx.globalCompositeOperation = 'lighter';
    for (var i = from; i < to; i++) {
      var f = i * 0.6180339887; f -= (f | 0);
      var g = i * 0.7548776662; g -= (g | 0);
      var p = t * (0.055 + 0.045 * g) + f; p -= Math.floor(p);
      var y = 300 - p * 240;
      var x = 26 + g * 368 + Math.sin(t * (0.7 + 0.5 * f) + i) * (7 + 9 * f);
      var a = Math.sin(p * Math.PI); a = a * a * 0.62 * aMul;
      var r = (0.8 + 1.5 * f) * sz;
      ctx.fillStyle = 'rgba(255,183,87,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
      if ((i & 3) === 0) {
        ctx.fillStyle = 'rgba(255,215,94,' + (a * 0.30).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 6.283); ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function fitText(ctx, txt, maxW) {
    if (ctx.measureText(txt).width <= maxW) return txt;
    var lo = 0, hi = txt.length;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (ctx.measureText(txt.slice(0, mid) + '\u2026').width <= maxW) lo = mid; else hi = mid - 1;
    }
    return txt.slice(0, lo).replace(/[ ,.;:]+$/, '') + '\u2026';
  }

  function flameGlyph(ctx, cx, cy, s, t, alive) {
    var f = alive ? 1 + Math.sin(t * 9) * 0.05 + Math.sin(t * 21) * 0.025 : 1;
    var lean = alive ? Math.sin(t * 6.3) * 0.055 : 0;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(lean);
    ctx.scale(s, s * f);
    var LAYERS = alive
      ? [[1.00, '#b8290d'], [0.70, '#ff8a2c'], [0.40, '#ffd75e'], [0.17, '#fffbe8']]
      : [[1.00, '#4a3a33'], [0.70, '#5d4a40'], [0.40, '#6b5b4c'], [0.17, '#7d6c5c']];
    for (var i = 0; i < LAYERS.length; i++) {
      var k = LAYERS[i][0];
      ctx.fillStyle = LAYERS[i][1];
      ctx.beginPath();
      ctx.moveTo(0, -13 * k);
      ctx.bezierCurveTo(6.5 * k, -7 * k, 8 * k, -1 * k, 8 * k, 3 * k);
      ctx.bezierCurveTo(8 * k, 9 * k, 3.6 * k, 12.5 * k, 0, 12.5 * k);
      ctx.bezierCurveTo(-3.6 * k, 12.5 * k, -8 * k, 9 * k, -8 * k, 3 * k);
      ctx.bezierCurveTo(-8 * k, -1 * k, -3.2 * k, -5 * k, -2.2 * k, -9.5 * k);
      ctx.bezierCurveTo(-1.0 * k, -6.5 * k, 1.6 * k, -7.5 * k, 0, -13 * k);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function lockGlyph(ctx, cx, cy, s, col) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = col; ctx.lineWidth = 2 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -2.2 * s, 3.1 * s, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = col;
    rr(ctx, -5 * s, -1.4 * s, 10 * s, 8 * s, 1.6 * s); ctx.fill();
    ctx.restore();
  }

  function drawTurret(ctx, x, baseY, rad, h, lit, shade, roof) {
    ctx.fillStyle = shade;
    ctx.fillRect(x - rad, baseY - h, rad * 2, h);
    ctx.fillStyle = lit;
    ctx.fillRect(x - rad, baseY - h, rad * 1.2, h);
    ctx.beginPath(); ctx.ellipse(x, baseY, rad, rad * 0.4, 0, 0, 6.283); ctx.fill();
    if (roof) {
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(x - rad - 4, baseY - h);
      ctx.lineTo(x, baseY - h - rad * 1.9);
      ctx.lineTo(x + rad + 4, baseY - h);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = shade;
      for (var c = -1; c <= 1; c++) ctx.fillRect(x + c * rad * 0.7 - 2.5, baseY - h - 6, 5, 6);
    }
  }
  function drawSpeaker(ctx, cx, cy, muted) {
    ctx.fillStyle = '#ffe9c4';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 4); ctx.lineTo(cx - 3, cy - 4); ctx.lineTo(cx + 3, cy - 9);
    ctx.lineTo(cx + 3, cy + 9); ctx.lineTo(cx - 3, cy + 4); ctx.lineTo(cx - 8, cy + 4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffe9c4'; ctx.lineWidth = 2;
    if (muted) {
      ctx.beginPath(); ctx.moveTo(cx + 6, cy - 6); ctx.lineTo(cx + 14, cy + 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 14, cy - 6); ctx.lineTo(cx + 6, cy + 6); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(cx + 4, cy, 7, -0.9, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 4, cy, 11, -0.9, 0.9); ctx.stroke();
    }
  }
  function strokePath(ctx, pts, w, style) {
    ctx.strokeStyle = style; ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }


  var FriendCode = (function () {
    var alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    var keys = ['waves', 'hoard', 'kills', 'gold'], limits = [8, 60, 4095, 65535];

    function uint(n, max) {
      return typeof n === 'number' && n >= 0 && n <= max && Math.floor(n) === n;
    }
    function read(s) {
      try {
        if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
        var proto = Object.getPrototypeOf(s);
        if (proto && Object.getPrototypeOf(proto) !== null) return null;
        if (Object.getOwnPropertyNames(s).length !== 4 ||
            (Object.getOwnPropertySymbols && Object.getOwnPropertySymbols(s).length)) return null;
        var out = {};
        for (var i = 0; i < keys.length; i++) {
          var prop = Object.getOwnPropertyDescriptor(s, keys[i]);
          if (!prop || !prop.enumerable || !uint(prop.value, limits[i])) return null;
          out[keys[i]] = prop.value;
        }
        return (out.waves === 8) === (out.hoard > 0) ? out : null;
      } catch (_) { return null; }
    }

    function bits(n, width) {
      return ('00000000000000000000000000000000' + n.toString(2)).slice(-width);
    }
    function checksum(data) {
      var crc = 0;
      for (var i = 0; i < data.length; i++) {
        var feedback = (crc >>> 12) ^ (data.charCodeAt(i) & 1);
        crc = ((crc << 1) & 8191) ^ (feedback ? 0x1cf5 : 0);
      }
      return bits(crc, 13);
    }
    function encode(seed, result) {
      if (!uint(seed, 4294967295) || !seed) return null;
      var score = read(result);
      if (!score) return null;
      var data = bits(seed, 32) + bits(score.waves + score.hoard, 7) +
                 bits(score.kills, 12) + bits(score.gold, 16);
      data += checksum(data);
      var code = 'HK1';
      for (var i = 0; i < data.length; i += 5) {
        if (i % 20 === 0) code += '-';
        code += alphabet.charAt(parseInt(data.slice(i, i + 5), 2));
      }
      return code;
    }
    function decode(text) {
      if (typeof text !== 'string' || text.length > 96 || /[^a-zA-Z0-9 \t\r\n-]/.test(text)) return null;
      text = text.replace(/[ \t\r\n]/g, '').toUpperCase();
      if (!/^HK1(?:-?[A-HJ-NP-Z2-9]{4}){4}$/.test(text)) return null;
      var body = text.slice(3).replace(/-/g, ''), data = '';
      for (var i = 0; i < body.length; i++) data += bits(alphabet.indexOf(body.charAt(i)), 5);
      if (checksum(data.slice(0, 67)) !== data.slice(67)) return null;
      var seed = parseInt(data.slice(0, 32), 2), outcome = parseInt(data.slice(32, 39), 2);
      if (!seed || outcome === 8 || outcome > 68) return null;
      return { seed:seed, score:{
        waves:Math.min(8, outcome), hoard:Math.max(0, outcome - 8),
        kills:parseInt(data.slice(39, 51), 2), gold:parseInt(data.slice(51, 67), 2)
      } };
    }
    function compare(a, b) {
      a = read(a); b = read(b);
      if (!a || !b) return null;
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        if (a[key] !== b[key]) return a[key] > b[key] ? 1 : -1;
      }
      return 0;
    }
    function room(text) {
      if (typeof text !== 'string' || text.length > 128) return null;
      text = text.trim();
      var invite = /^Join me in Hoardling\. Open (?:Friends|Duel → Play with friends) → Live match → Join a room and enter ([A-HJ-NP-Z2-9]{6})\.$/.exec(text);
      if (invite) return invite[1];
      if (/[^a-zA-Z2-9 -]/.test(text)) return null;
      var code = text.toUpperCase().replace(/ /g, '');
      return /^[A-HJ-NP-Z2-9](?:-?[A-HJ-NP-Z2-9]){5}$/.test(code) ? code.replace(/-/g, '') : null;
    }
    return { encode:encode, decode:decode, room:room, compare:compare, valid:function (score) { return !!read(score); } };
  })();

  function onBackdrop(layer,e){
    return e.target===layer || (e.pointerType==='touch' && e.target===layer.firstElementChild &&
      document.elementFromPoint(e.clientX,e.clientY)===layer);
  }
  function bindBackdrop(layer, dismiss) {
    var press;
    layer.addEventListener('pointerdown',function(e){
      press=e.isPrimary && e.button===0 && onBackdrop(layer,e) ?
        {id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,page:layer.dataset.page,
         panel:layer.firstElementChild,focus:document.activeElement} : null;
    },true);
    function track(e){
      if(press && (press.id!==e.pointerId || Math.hypot(e.clientX-press.x,e.clientY-press.y)>10 ||
         document.elementFromPoint(e.clientX,e.clientY)!==layer)) press=null;
    }
    layer.addEventListener('pointermove',track,true);
    layer.addEventListener('pointercancel',function(){press=null;},true);
    layer.addEventListener('pointerup',function(e){
      track(e);
      if(press)press.released=e.timeStamp-press.at<700;
    },true);
    layer.addEventListener('click',function(e){
      var p=press; press=null;
      if(e.target!==layer && !(p && p.released && e.target===p.panel))return;
      e.preventDefault();e.stopPropagation();
      if(p && p.released && p.page===layer.dataset.page && p.panel===layer.firstElementChild)
        dismiss(e,p.focus);
    });
  }

  var FriendView = (function () {
    var dialog, prior, field, message, status, back, submit, shade, explicitExit;

    function node(parent, tag, cls, text) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text !== undefined) n.textContent = text;
      parent.appendChild(n);
      return n;
    }
    function visible() { return !!(dialog && dialog.open); }
    function layout() {
      if (!dialog) return;
      var v = window.visualViewport, h = v ? v.height : window.innerHeight;
      dialog.style.top = (v ? v.offsetTop : 0) + 'px';
      dialog.style.left = (v ? v.offsetLeft : 0) + 'px';
      dialog.style.width = (v ? v.width : window.innerWidth) + 'px';
      dialog.style.height = h + 'px';
      dialog.dataset.size = h < 460 ? 'short' : h < 660 ? 'compact' : 'tall';
      if (field && field === document.activeElement) {
        field.scrollIntoView({block:'nearest'});
        if (message && message.textContent) message.scrollIntoView({block:'nearest'});
      }
    }
    function watch(method) {
      window[method]('resize',layout);
      if (window.visualViewport) {
        window.visualViewport[method]('resize',layout);
        window.visualViewport[method]('scroll',layout);
      }
    }
    function hide() {
      if (!dialog) return;
      var restore = prior;
      watch('removeEventListener');
      dialog.close();
      dialog.remove();
      dialog = prior = field = message = status = back = submit = null;
      if (restore && restore.isConnected && !restore.disabled) restore.focus({preventScroll:true});
    }
    function goBack(e) {
      e.preventDefault();
      if (!explicitExit && back && !back.disabled && !e.repeat) back.click();
    }
    function key(e) {
      e.stopPropagation();
      if (e.isComposing) return;
      if (e.key === 'Escape') { goBack(e); return; }
      if (e.key === 'Enter' && (e.target === field || e.repeat)) {
        e.preventDefault();
        if (!e.repeat && submit && !submit.disabled) submit.click();
      }
      if (e.key !== 'Tab') return;
      var items = dialog.querySelectorAll('button:enabled,input:enabled,[tabindex="0"]');
      e.preventDefault();
      if (!items.length) return;
      var index=Array.prototype.indexOf.call(items,e.target);
      var next=index<0 ? (e.shiftKey?items.length-1:0) :
        (index+(e.shiftKey?-1:1)+items.length)%items.length;
      items[next].focus();
    }
    function notice(text) {
      if (!message) return;
      message.textContent = text || '';
      if (field) field.setAttribute('aria-invalid',text ? 'true' : 'false');
      if (text) message.scrollIntoView({block:'nearest'});
    }
    function update(text) {
      if (status && status.textContent !== (text || '')) status.textContent = text || '';
    }
    function illustration(parent, art) {
      var a=ART.images, wick=a.hero_title || a.hero;
      if (!wick) return;
      var c=node(parent,'canvas','friend-art'), duel=art==='duel';
      c.width=1080; c.height=389; c.setAttribute('aria-hidden','true');
      var x=c.getContext('2d');
      x.scale(c.width/900,c.height/324);
      x.imageSmoothingQuality='high';
      function paint(img, cx, floor, h, flip) {
        if (!img || !img.height) return;
        var w=h*img.width/img.height;
        x.save(); x.translate(cx,floor); if (flip) x.scale(-1,1);
        x.drawImage(img,-w/2,-h,w,h); x.restore();
      }
      function haze(cx,cy,w,h,colour) {
        x.save();x.translate(cx,cy);x.scale(w,h);
        var g=x.createRadialGradient(0,0,0,0,0,1);
        g.addColorStop(0,colour);g.addColorStop(1,'transparent');
        x.fillStyle=g;x.fillRect(-1,-1,2,2);x.restore();
      }
      function feather(w,h,start,end) {
        var g=x.createLinearGradient(0,0,w,h);
        g.addColorStop(0,'transparent');g.addColorStop(start*.2,'rgba(0,0,0,.07)');
        g.addColorStop(start*.77,'rgba(0,0,0,.86)');g.addColorStop(start,'black');
        g.addColorStop(end,'black');g.addColorStop(end+(1-end)*.23,'rgba(0,0,0,.86)');
        g.addColorStop(end+(1-end)*.8,'rgba(0,0,0,.07)');g.addColorStop(1,'transparent');
        x.fillStyle=g;x.fillRect(-1,-1,902,326);
      }
      if(a.bg){
        x.save();
        x.drawImage(a.bg,0,0,a.bg.width,a.bg.width*.415,0,0,900,324);
        x.fillStyle='rgba(14,6,12,.22)'; x.fillRect(0,0,900,324);
        haze(123,155,218,158,'rgba(255,127,21,.28)');
        haze(786,163,216,171,'rgba(58,167,255,.34)');
        haze(446,144,265,172,'rgba(255,194,76,.37)');
        x.globalCompositeOperation='destination-in';
        feather(900,0,duel ? .16 : .34, duel ? .84 : .66);
        feather(0,324,.23,.78);
        x.restore();
      }
      haze(450,264,duel?340:209,51,'rgba(13,4,8,.88)');
      if(duel) {
        haze(252,286,134,27,'#170805');
        haze(648,286,134,27,'#110911');
      }
      x.shadowColor='rgba(14,4,6,.68)'; x.shadowBlur=9; x.shadowOffsetY=5;
      if(duel) {
        paint(a.mound,450,280,166);
        paint(a.keep,450,221,200);
        paint(game._myPlate(wick),255,292,269,true);
        paint(game._rivalPlate(wick,Save.equipped('coat').id==='cobalt'?'ember':'cobalt'),645,292,269);
      } else {
        paint(a.mound,450,294,191);
        paint(game._myPlate(wick),454,269,253);
        if(art==='trophy'){
          paint(a.coin_citadel,314,193,69);paint(a.coin_citadel,584,134,60);
        }
      }
    }
    function scoreboard(parent, scores, decidingField) {
      var table=node(parent,'table','friend-scores');
      table.setAttribute('aria-label','Match scores');
      var header=node(node(table,'thead'),'tr'), rows=node(table,'tbody');
      node(header,'td');
      scores.forEach(function (s) { node(header,'th','',s.name).scope='col'; });
      [['waves','Waves cleared'],['hoard','Treasure'],['kills','Defeated'],['gold','Build gold']].forEach(function (stat) {
        var row=node(rows,'tr',stat[0]===decidingField?'friend-decider':'');
        node(row,'th','',stat[1]).scope='row';
        scores.forEach(function (s) { node(row,'td','',s[stat[0]]); });
      });
    }
    function input(parent, type) {
      var challenge=type==='challenge', label=node(parent,'label','friend-field');
      node(label,'span','',challenge?'Challenge code':'Room code');
      field=node(label,'input');
      field.type='text'; field.maxLength=challenge?96:129; field.spellcheck=false;
      field.setAttribute('autocomplete','off'); field.setAttribute('autocorrect','off');
      field.setAttribute('autocapitalize','characters'); field.setAttribute('enterkeyhint','go');
      field.setAttribute('aria-describedby','friend-error');
      field.placeholder=challenge?'HK1-XXXX-XXXX-XXXX-XXXX':'Code or invitation';
      field.addEventListener('input',function (e) {
        notice('');
        if (challenge || e.isComposing) return;
        var code=FriendCode.room(this.value);
        if (code && code!==this.value) this.value=code;
      });
    }
    function show(config,onAction) {
      if (!dialog) {
        prior=document.activeElement;
        dialog=node(document.getElementById('player-ui'),'dialog','friend-modal');
        dialog.setAttribute('aria-labelledby','friend-title');
        dialog.setAttribute('aria-modal','true');
        dialog.addEventListener('keydown',key);
        dialog.addEventListener('cancel',goBack);
        bindBackdrop(dialog,function(e,focus){
          if(!shade)return;
          if(field && (field===focus || field.value)){field.blur();return;}
          goBack(e);
        });
        watch('addEventListener');
      }
      shade=!!config.shade;
      explicitExit=!!config.explicitExit;
      dialog.replaceChildren();
      field=back=submit=null;
      layout();
      if(ART.images.bg && ART.images.bg.src) dialog.style.setProperty('--friend-cave','url("'+ART.images.bg.src+'")');
      var panel=node(dialog,'section','guide-panel friend-panel');
      panel.tabIndex=-1;
      panel.setAttribute('autofocus','');
      panel.setAttribute('aria-labelledby','friend-title');
      if (config.layout) panel.classList.add('friend-'+config.layout);
      if (config.score) panel.classList.add('friend-results');
      if (config.input) panel.classList.add('friend-entry');
      var header=node(panel,'header','friend-heading');
      if (config.eyebrow) node(header,'p','friend-eyebrow',config.eyebrow);
      node(header,'h2','',config.title).id='friend-title';
      var content=node(panel,'div','friend-scroll');
      if (config.art) illustration(content,config.art);
      if (config.body) node(content,'p','friend-copy',config.body);
      if (config.score) scoreboard(content,config.score,config.decidingField);
      if (config.code) {
        var code=node(content,'code','friend-code',config.code);
        code.tabIndex=0; code.dir='ltr';
        if (config.code.length<=9) code.classList.add('friend-room');
      }
      if (config.input) input(content,config.input);
      status=node(content,'p','friend-status');
      status.setAttribute('role','status'); status.setAttribute('aria-atomic','true');
      update(config.status);
      message=node(content,'p','friend-error'); message.id='friend-error';
      message.setAttribute('role','alert'); message.setAttribute('aria-atomic','true');
      if (config.code) message.classList.add('friend-hint');
      var actions=field ? node(panel,'div','friend-actions friend-entry-actions') :
        node(content,'div','friend-actions');
      config.actions.forEach(function (action,index) {
        if(config.layout==='online' && action.id==='find')node(actions,'div','friend-eyebrow friend-network','Game Center');
        var isBack=action.id==='back';
        var b=node(isBack&&!field?panel:actions,'button','friend-button');
        b.type='button'; b.disabled=!!action.disabled;
        b.dataset.friendAction=action.id;
        if((isBack && explicitExit) || ['create','find','play','ready','discard','leave','friends'].indexOf(action.id)>=0)
          b.dataset.confirmTap='';
        b.setAttribute('aria-label',action.label);
        if(config.layout==='online' && (action.id==='friends'||action.id==='find')) b.setAttribute('aria-description','Opens Game Center.');
        if (action.id==='stay') back=b;
        if (isBack) { back=b; b.classList.add('friend-back'); }
        else if (action.primary) { submit=b; b.classList.add('friend-primary'); }
        var icon=action.id==='live'?'keep':action.id==='challenge'?'coin_citadel':action.id==='pass'?'hero_title':'';
        if(config.layout==='online' && (action.id==='create' || action.id==='join')) {
          var sign=node(b,'span','friend-room-icon');
          sign.setAttribute('aria-hidden','true');
        }
        if (icon && action.detail && ART.images[icon]) {
          var im=node(node(b,'span','friend-emblem'),'canvas'); im.setAttribute('aria-hidden','true');
          im.width=126; im.height=132;
          var plate=action.id==='pass'?game._myPlate(ART.images.hero_title):ART.images[icon];
          var scale=Math.min(im.width/plate.width,im.height/plate.height);
          var w=plate.width*scale, h=plate.height*scale;
          var ctx=im.getContext('2d'); ctx.imageSmoothingQuality='high';
          ctx.drawImage(plate,(im.width-w)/2,(im.height-h)/2,w,h);
        }
        var copy=node(b,'span');
        node(copy,'strong','',action.label);
        if (action.detail) {
          var detail=node(copy,'small','',action.detail);
          detail.id='friend-detail-'+index;
          b.setAttribute('aria-describedby',detail.id);
          b.classList.add('friend-option');
        }
        b.addEventListener('click',function () {
          if (b.disabled || !visible() || !dialog.contains(b)) return;
          onAction(action.id,field ? field.value : '');
        });
      });
      if (!dialog.open) dialog.showModal();
      panel.focus({preventScroll:true});
      content.scrollTop=0;
    }
    function invitation(active){
      if(!visible())return;
      var find=dialog.querySelector('[data-friend-action="find"]');
      var detail=dialog.querySelector('[data-friend-action="live"] small');
      if(find){
        var label=active?'Accept invitation':'Invite or find a player';
        find.querySelector('strong').textContent=label;
        find.setAttribute('aria-label',label);
      }
      if(detail)detail.textContent=active?'Game Center invitation waiting':'Host or join a room';
      var note='Game Center invitation waiting in Live match.';
      if(active && (field || find || detail))update(note);
      if(!active && status && status.textContent===note)update('');
    }
    return { show:show, hide:hide, visible:visible, notice:notice, update:update, invitation:invitation };
  })();

  function describeFriends(b) {
    var s=Friends.invited()?'Game Center invitation waiting in Live match.':'Play live, exchange score codes or take turns.';
    if(b.getAttribute('aria-description')!==s)b.setAttribute('aria-description',s);
  }
  var Friends = (function () {
    var view = FriendView, run = null, peer = null, invited = false, lastError = '', origin = 'duel';
    var alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var endpoint = 'wss://hoardling-live.danielm188.workers.dev/v1/room/';
    var handoff = 'hoardling.pass.v1', lastCode = 'hoardling.challenge.v1';
    var rules = 'Clear the most waves. Ties go to treasure kept, then enemies defeated and gold left.';
    function random() {
      var word = new Uint32Array(1);
      do { window.crypto.getRandomValues(word); } while (!word[0]);
      return word[0];
    }
    function roomCode() {
      var n = random(), code = '';
      for (var i=0;i<6;i++) { code += alphabet[n&31]; n >>>= 5; }
      return code;
    }
    var temporary = Object.create(null);
    function saved(key) {
      if(key in temporary)return FriendCode.decode(temporary[key]);
      try { return FriendCode.decode(localStorage.getItem(key)); } catch (_) { return null; }
    }
    function store(key, code) {
      try {
        if(code)localStorage.setItem(key,code);else localStorage.removeItem(key);
        if(localStorage.getItem(key)===code){delete temporary[key];return;}
      } catch (_) {}
      temporary[key]=code;
    }
    function native() { return window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.hoardMatch; }
    function post(op,data) {
      try { native().postMessage(op==='find' && data===true ? {op:op,invitation:true} :
        data===undefined ? {op:op} : {op:op,data:data});return true; }
      catch (_) { return false; }
    }
    var invitationUntil=0,invitationTimer;
    function clearInvitation(){
      clearTimeout(invitationTimer);invitationUntil=0;
      if(invited){invited=false;view.invitation(false);}
    }
    function expireInvitation(){
      if(!invited)return;
      clearTimeout(invitationTimer);
      var left=invitationUntil-Date.now();
      if(left<=0){clearInvitation();return;}
      invitationTimer=setTimeout(expireInvitation,Math.min(left,60000));
    }
    function receiveInvitation(until){
      var now=Date.now();
      if(until==null)until=now+60000;
      if(!Number.isFinite(until)||until<=now)return;
      invitationUntil=Math.min(until,now+60000);
      invited=true;view.invitation(true);expireInvitation();
    }
    function button(id,label,detail,primary) { return {id:id,label:label,detail:detail,primary:!!primary}; }
    function back(label) { return button('back',label || 'Back'); }
    function show(config,fn) {
      Input.drain();
      view.show(config,function(id,input){
        Sfx.unlock();
        fn(id,input || '');
      });
    }
    function open() {
      origin = game.state==='menu' ? 'menu' : 'duel';
      home();
    }
    function home() {
      run = null;
      closePeer();
      show({shade:true,title:'Play with friends',eyebrow:'Multiplayer',art:'duel',layout:'modes',
        body:'Separate keeps · Same 8 waves',
        actions:[button('live','Live match',invited?'Game Center invitation waiting':'Host or join a room',true),
          button('challenge','Score challenge','Play at your own pace'),
          button('pass','Pass & play',saved(handoff)?'Player 2 can finish the match':'Take turns on this device'),back(origin==='menu'?'Back to title':'Back to Duel')]},
        function(id){
          if (id==='live') lobby();
          else if (id==='challenge') challenge();
          else if (id==='pass') pass();
          else view.hide();
        });
    }
    function pass() {
      var pending=saved(handoff);
      if (pending) { handOver(pending); return; }
      show({shade:true,title:'Pass & play',eyebrow:'Local duel',art:'wick',
        body:'Take turns on the same eight waves. Player 1’s score stays hidden. '+rules,
        actions:[button('play','Start player 1',null,true),back()]},
        function(id){ if(id==='play') start('one',random()); else home(); });
    }
    function handOver(first) {
      show({shade:true,title:'Pass the phone',eyebrow:'Player 2 is up',art:'duel',
        body:'Defend '+arena(first.seed)+' with the same waves and starting gold. Player 1’s score stays hidden until the end.',
        actions:[button('play','Start player 2',null,true),button('discard','Discard match'),back(handoff in temporary?'Back to friends':'Play later')]},
        function(id){
          if(id==='play') start('two',first.seed,first.score);
          else if(id==='discard') show({shade:true,title:'Discard first turn?',body:'Player 1’s result will be lost.',actions:[button('discard','Discard result'),back('Keep match')]},
            function(answer){if(answer==='discard'){store(handoff,null);pass();}else handOver(first);});
          else home();
        });
      if(handoff in temporary)view.notice('Storage unavailable. Finish this match before closing the game.');
    }
    function challenge() {
      var last=saved(lastCode);
      var actions=[button('create','Play a new challenge',null,true),button('join','Enter score code')];
      if(last) actions.push(button('last','My last score code'));
      actions.push(back());
      show({shade:true,title:'Score challenge',eyebrow:'Play at your own pace',art:'wick',
        body:'Send your score after a run, or enter a friend’s code to face the same waves.',
        actions:actions},function(id){
          if(id==='create') preview(random());
          else if(id==='join') enter('challenge');
          else if(id==='last') result('post',last.seed,last.score);
          else home();
        });
    }
    function arena(seed) { return MAPS[DAILY_MAPS[seed % DAILY_MAPS.length]].name; }
    function preview(seed,score) {
      show({shade:true,title:arena(seed),eyebrow:score?'Friend’s challenge':'New challenge',body:rules,
        score:score?[row('Friend',score)]:undefined,
        actions:[button('play',score?'Try to beat it':'Start challenge',null,true),back()]},
        function(id){if(id==='play') start(score?'reply':'post',seed,score);else challenge();});
    }
    function enter(kind) {
      var live=kind==='room';
      show({shade:true,title:live?'Join a room':'Enter score code',eyebrow:live?'Live match':'Friend challenge',
        body:live?'Enter the six-character code or paste the full invitation.':'Paste the HK1 code your friend sent you.',
        input:kind,actions:[button('join',live?'Join room':'View challenge',null,true),back()]},
        function(id,input){
          if(id==='back'){if(live)lobby();else challenge();return;}
          if(live){
            var code=FriendCode.room(input);
            if(!code){view.notice('Use six letters or numbers. No I, O, 0 or 1.');return;}
            connect(code,false);
          } else {
            var item=FriendCode.decode(input);
            if(!item){view.notice('Check the HK1 code and all four groups of characters.');return;}
            preview(item.seed,item.score);
          }
        });
    }
    function start(kind,seed,opponent) {
      run={kind:kind,seed:seed,opponent:opponent};
      view.hide(); Input.drain();
      game.reset(seed,'friends'); game.state='playing';
      game.canvas.focus({preventScroll:true});
    }
    function row(name,s) {return {name:name,waves:s.waves,hoard:s.hoard,kills:s.kills,gold:s.gold};}
    function share(code) {
      function fallback() {view.notice('Press and hold the code to copy it.');}
      if(native() && post('share',code))return;
      var sharing=window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.hoardShare;
      if(sharing){try{sharing.postMessage({op:'share',data:code});return;}catch(_){}}
      if(navigator.share) navigator.share({text:code}).catch(function(e){if(e.name!=='AbortError')fallback();});
      else if(navigator.clipboard)navigator.clipboard.writeText(code).then(function(){view.notice('Code copied.');},fallback);
      else fallback();
    }
    function result(kind,seed,mine,theirs) {
      var cmp=theirs?FriendCode.compare(mine,theirs):0, passMode=kind==='two';
      var label=passMode?'Player 2':'You', other=passMode?'Player 1':'Friend';
      var title=!theirs?'Challenge ready':!cmp?'A draw!':passMode?(cmp>0?'Player 2 wins!':'Player 1 wins!'):cmp>0?'You win!':'Friend wins!';
      var rows=[row(label,mine)];
      if(theirs)rows.push(row(other,theirs));
      if(passMode)rows.reverse();
      var code=FriendCode.encode(seed,mine), detail='Send this code to a friend to play the same eight waves.';
      if(theirs){
        var field=['waves','hoard','kills','gold'].filter(function(key){return mine[key]!==theirs[key];})[0];
        detail=field?'Decided by '+({waves:'waves cleared',hoard:'treasure kept',kills:'enemies defeated',gold:'unspent gold'})[field]+'.':'Both defenses finished even on all four counts.';
      }
      var actions=[];
      if(!passMode){ store(lastCode,code);actions.push(button('share','Share my score code',null,true)); }
      actions.push(button('again',passMode?'Play again':kind==='live'?'New live match':'Another challenge',null,passMode));
      actions.push(back('Back to friends'));
      show({title:title,art:'trophy',eyebrow:arena(seed),body:detail,score:rows,decidingField:field,code:passMode?undefined:code,actions:actions},function(id){
        if(id==='share')share(code);
        else if(id!=='again')home();
        else if(passMode)pass();
        else if(kind==='live')lobby();
        else challenge();
      });
      if(!passMode && lastCode in temporary)view.notice('Storage unavailable. Share this score before closing the game.');
    }
    function finish(g,won) {
      var r=run, mine={waves:won?8:Math.min(7,g.wave),hoard:won?Math.max(1,Math.round(g.hoard)):0,
        kills:g.kills|0,gold:Math.max(0,Math.floor(g.gold))};
      run=null;
      g.reset(1,'campaign');g.state=origin;
      if(!r||!FriendCode.valid(mine)){home();view.notice('This result couldn’t be scored. Please try again.');return;}
      if(r.kind==='one'){
        store(handoff,FriendCode.encode(r.seed,mine));handOver({seed:r.seed,score:mine});return;
      }
      if(r.kind==='two')store(handoff,null);
      if(r.kind==='live'){
        if(!peer){lost(lastError||'The connection ended.');return;}
        peer.mine=mine;
        store(lastCode,FriendCode.encode(r.seed,mine));
        if(!send({k:'finish',score:mine}))return;
        if(peer.theirs){settle();return;}
        waitForResult(peer);
        return;
      }
      result(r.kind,r.seed,mine,r.opponent);
    }

    function lobby(message) {
      closePeer();
      var actions=[button('create','Create a room','Get a room code',true),button('join','Join a room','Enter a code')];
      if(native()){
        actions.push(button('find',invited?'Accept invitation':'Invite or find a player'));
        actions.push(button('friends','Add a friend'));
      }
      actions.push(back());
      show({shade:true,title:'Live match',eyebrow:'Online duel',layout:'online',art:'duel',
        body:'Your opponent sees your progress and final score.',
        actions:actions},function(id){
          if(id==='create')connect(roomCode(),true);
          else if(id==='join')enter('room');
          else if(id==='friends'){if(!post('friends'))view.notice('Game Center is unavailable.');}
          else if(id==='find'){
            var accepting=invited,expired=accepting && invitationUntil<=Date.now();
            if(expired){clearInvitation();view.notice('Invitation expired. Ask for another.');}
            else connect(null,false,accepting);
          }
          else home();
        });
      if(message)view.notice(message);
    }
    function closePeer() {
      var p=peer;peer=null;
      if(!p)return;
      clearInterval(p.timer);clearTimeout(p.launch);
      if(p.sock){p.sock.onopen=p.sock.onmessage=p.sock.onerror=p.sock.onclose=null;p.sock.close();}
      else if(!p.code && !p.nativeClosed)post(p.connected?'leave':'cancel');
    }
    function lost(reason) {
      var p=peer;
      if(p && p.mine && p.theirs){settle();return;}
      closePeer();
      lastError=reason || 'The connection ended.';
      if(run && run.kind==='live'){
        run.kind='offline';
      }else if(p && p.mine){
        result('post',p.seed,p.mine);view.notice('Match ended early. Share your score instead.');
      }else lobby(lastError);
    }
    function send(data) {
      if(!peer)return false;
      try {
        if(peer.sock && peer.sock.readyState===1)peer.sock.send(JSON.stringify({op:'send',data:data}));
        else if(peer.code || !post('send',data))throw Error();
        return true;
      } catch(_){lost('Connection lost. Start a new room to try again.');return false;}
    }
    function connect(code,host,accepting) {
      closePeer();lastError='';
      var now=Date.now();
      var p=peer={code:code,host:host,last:now,created:now,phase:'opening',waves:0,treasure:60};
      show({title:code?'Connecting…':'Game Center',eyebrow:'Live match',
        body:code?'Checking the room.':'Choose a friend or find a player in Game Center.',
        actions:[back('Cancel')]},function(){lobby();});
      p.timer=setInterval(function(){
        if(p!==peer)return;
        var elapsed=Date.now()-p.last;
        if(elapsed>(p.connected?45000:p.code && p.phase==='opening'?18000:300000)){
          lost('Match timed out. Start a new room or try again.');return;
        }
        if((p.connected || p.phase==='waiting') && elapsed>7500)send({k:'ping'});
      },5000);
      if(!code){if(!post('find',accepting || undefined))lost('Game Center is unavailable.');return;}
      try{
        var socket=p.sock=new WebSocket(endpoint+code+'?role='+(host?'host':'guest'));
        socket.onmessage=function(e){
          if(peer!==p)return;
          if(typeof e.data!=='string'||e.data.length>1024){lost('Couldn’t read the match.');return;}
          var msg;try{msg=JSON.parse(e.data);}catch(_){lost('Couldn’t read the match.');return;}
          receive(msg);
        };
        socket.onerror=socket.onclose=function(){if(peer===p)lost('Room unavailable. Check your connection and try again.');};
      }catch(_){lost('Couldn’t reach the match service.');}
    }
    function readyScreen(p) {
      var status=p.ready?'Your friend is ready.':'Both players must be ready.';
      show({explicitExit:true,title:'Two players joined',eyebrow:p.code?'Room '+p.code:'Game Center',
        body:rules+' You can play at your own pace.',status:status,
        actions:[button('ready','I’m ready',null,true),back('Leave match')]},
        function(id){
          if(id!=='ready'){lobby();return;}
          if(p!==peer||p.local)return;
          p.local=true;
          if(!send({k:'ready'}))return;
          show({explicitExit:true,title:'Ready!',eyebrow:'Live match',body:'Waiting for your friend to confirm.',
            actions:[back('Leave match')]},function(){lobby();});
          begin(p);
        });
    }
    function begin(p) {
      if(!p.host || !p.local || !p.ready || p.seed)return;
      p.seed = random(); send({k:'start',seed:p.seed});
    }
    function countdown(p) {
      p.phase='countdown';
      var count=3;
      show({explicitExit:true,title:arena(p.seed),eyebrow:'Live match',body:'Build on stone pads to save gold. Both players face identical waves.',
        status:'Starting in 3',actions:[back('Leave match')]},function(){lobby();});
      function next(){
        if(peer!==p)return;
        if(--count>0){view.update('Starting in '+count);p.launch=setTimeout(next,1000);return;}
        p.phase='running';start('live',p.seed);
      }
      p.launch=setTimeout(next,1000);
    }
    function settle() {
      var p=peer;
      if(!p || !p.mine || !p.theirs || p.settled)return;
      p.settled=true;
      if(p.code || p.acked)closePeer();
      else p.launch=setTimeout(function(){if(p===peer)closePeer();},5000);
      result('live',p.seed,p.mine,p.theirs);
    }
    function waitForResult(p){
      show({title:'Defense complete',eyebrow:'Live match',score:[row('You',p.mine)],body:'Your friend is still playing.',
        actions:[back('Leave match')]},function(){
          if(peer!==p || p.settled)return;
          show({shade:true,title:'Leave before results?',eyebrow:'Live match',
            body:'Leaving ends the live match for both players. You can still compare score codes.',
            actions:[button('stay','Keep waiting',null,true),button('leave','Leave with score code')]},
            function(id){
              if(peer!==p || p.settled)return;
              if(id!=='leave'){waitForResult(p);return;}
              closePeer();result('post',p.seed,p.mine);
            });
        });
      waitingStatus();
      if(lastCode in temporary)view.notice('Storage unavailable. Leave with a score code before closing the game.');
    }
    function waitingStatus(){
      if(peer && peer.mine && !peer.theirs)view.update('Friend · '+peer.waves+'/8 cleared · '+peer.treasure+' treasure');
    }
    function receive(m) {
      var p=peer;
      if(!p || !m || typeof m!=='object')return;
      p.last=Date.now();
      if(m.op==='error'||m.op==='closed'){
        if(!p.code)p.nativeClosed=true;
        if(p.settled)closePeer();
        else lost(typeof m.reason==='string'?m.reason.slice(0,120):'The match ended.');
        return;
      }
      if(m.op==='waiting' && p.host && p.phase==='opening'){
        p.phase='waiting';
        show({explicitExit:true,title:'Your room code',eyebrow:'Waiting for a friend',code:p.code,
          body:'Share this code privately. Your friend has five minutes to choose Join a room and enter it.',
          actions:[button('share','Share room code',null,true),back('Close room')]},
          function(id){if(id==='share')share(p.code);else lobby();});
        return;
      }
      if(m.op==='connected' && !p.connected && typeof m.host==='boolean'){
        if(!p.code)clearInvitation();
        p.host=m.host;p.connected=true;p.phase='ready';readyScreen(p);return;
      }
      if(m.op!=='packet'||!m.data||typeof m.data!=='object')return;
      var d=m.data;
      if(d.k==='ping'){send({k:'ack'});return;}
      if(!p.connected)return;
      if(d.k==='ack'){if(p.mine)p.acked=true;if(p.settled)closePeer();return;}
      if(p.phase==='ready'){
        if(d.k==='ready'&&!p.ready){
          p.ready=true;if(!p.local)view.update('Your friend is ready.');begin(p);
        }else if(!p.host && p.ready && p.local && d.k==='start' && d.seed>0 && d.seed === (d.seed >>> 0)){
          p.seed = d.seed; if(send({k:'go'}))countdown(p);
        }else if(p.host && p.seed && d.k==='go')countdown(p);
        return;
      }
      if((p.phase!=='running' && p.phase!=='countdown') || p.theirs)return;
      if(d.k==='progress' && Number.isInteger(d.waves) && d.waves>=p.waves && d.waves<=8 &&
        Number.isInteger(d.hoard) && d.hoard>=0 && d.hoard<=60){
        p.waves=d.waves;p.treasure=d.hoard;waitingStatus();
      }else if(d.k==='finish' && FriendCode.valid(d.score) && d.score.waves>=p.waves){
        p.theirs=d.score;
        if(!p.code)send({k:'ack'});
        if(p.mine)settle();
      }
    }
    function progress(g) {
      if(!peer || !run || run.kind!=='live' || peer.mine)return;
      var w=g.wave|0, h=Math.max(0,Math.round(g.hoard)), t=Date.now();
      if((peer.sentWave!==w || peer.sentHoard!==h) && (!peer.sentAt || t-peer.sentAt>=450)){
        peer.sentAt=t;peer.sentWave=w;peer.sentHoard=h;
        send({k:'progress',waves:w,hoard:h});
      }
    }
    function label() {
      if(!run)return '';
      if(run.kind==='live' && peer)return peer.theirs?'FRIEND FINISHED · '+peer.theirs.hoard+' TREASURE':
        'LIVE   ·   FRIEND   '+peer.waves+'/8 CLEARED   ·   '+peer.treasure+' TREASURE';
      if(run.kind==='two'||run.kind==='one')return 'PASS & PLAY   ·   PLAYER '+(run.kind==='one'?1:2);
      if(run.kind==='offline')return 'DISCONNECTED   ·   FINISH FOR A SCORE CODE';
      if(run.opponent)return 'FRIEND   ·   '+run.opponent.waves+'/8 CLEARED   ·   '+run.opponent.hoard+' TREASURE';
      return 'FRIEND CHALLENGE   ·   8 WAVES';
    }
    function init() {
      window.addEventListener('hoardmatch',function(e){
        var d=e.detail;
        if(!d)return;
        if(d.op==='invite'){receiveInvitation(d.expiresAt);return;}
        if(d.op==='inviteCleared'){clearInvitation();return;}
        if(peer && !peer.code)receive(d);
        else if(!peer && d.op==='error' && view.visible())view.notice(d.reason || 'Game Center is unavailable.');
      });
      window.addEventListener('pagehide',function(){if(peer)lost('Match interrupted.');});
      document.addEventListener('visibilitychange',expireInvitation);
      if(native())post('pageReady');
    }
    function exitMessage(){
      if(run && run.kind==='live')return 'Leaving ends the live match. Your friend can finish for a score code. Neither player wins.';
      if(run && run.kind==='two')return 'Player 2’s turn will restart. Player 1’s score stays hidden and you can finish the match in Pass & play.';
      if(run && run.kind==='one')return 'Player 1’s turn will end without a score. Start a new match in Pass & play.';
      return 'This defense will end without a score code. Your campaign progress stays safe.';
    }
    return {open:open,invited:function(){return invited;},finish:finish,progress:progress,label:label,init:init,exitMessage:exitMessage,
      visible:view.visible,leave:function(){run=null;closePeer();view.hide();}};
  })();


  var PlayerGuide = (function () {
    var g, root, modal, body, title, close, nav, launch, hits, marker;
    var pointerProxy = null, pointerProxyId = null, stableLayout = '', releasedAt = 0;
    var keyboardPoint = null, firstBuild = false;
    var scout, scoutSignature = '';
    var page = '', tab = 'basics', previousFocus = null, signature = '', campaignLevel = null, briefingReturn = false;
    var campaignTrial = null, accountConfirm = false;
    var returnControl = null, pauseReturn = null, guideReturn = null;
    function scrollCue() {
      if (!page) return;
      var range = body.scrollHeight - body.clientHeight;
      body.classList.toggle('has-more', range - body.scrollTop > 2);
      body.classList.toggle('has-above', body.scrollTop > 2);
    }
    function openFromPause(text, destination, cls) {
      var b = button(text, function () {
        pauseReturn = {to:destination, scroll:body.scrollTop};
        api.open(destination);
      }, 'guide-button ' + (cls || 'guide-next'));
      b.dataset.destination = destination;
      return b;
    }
    var spokenResult = null, resultLocked = false;
    var api = { seen: false, isOpen: function () { return !!page; } };
    function el(tag, cls, text) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text !== undefined) n.textContent = text;
      return n;
    }
    function button(text, action, cls) {
      var b = el('button', cls || 'guide-button', text); b.type = 'button';
      b.addEventListener('click', function (event) { Sfx.unlock(); action(event); }); return b;
    }
    function tap(x, y) { var v = g.view; Input.inject(x, y, x + v.ox, y + v.oy); }
    function hide() {
      Sfx.mixPreview(false);
      page = ''; briefingReturn = false; modal.hidden = true; root.classList.remove('has-dialog'); signature = '';
      pauseReturn = guideReturn = null;
      returnControl = previousFocus && previousFocus.classList.contains('guide-hit') ? previousFocus.getAttribute('aria-label') : null;
      if (previousFocus===launch && g.state==='menu') launch.hidden=false;
      if (previousFocus && previousFocus.isConnected) previousFocus.focus({preventScroll:true});
      else g.canvas.focus({preventScroll:true});
      previousFocus=null;
    }
    function resume() { hide(); g.setPaused(false); }
    function resumeWorkshop() {
      if (g.resumeCampaignCheckpoint()) hide();
      else api.open('saveChanged');
    }
    function dismiss() {
      if (page === 'briefing') { api.seen = true; firstBuild = true; Save.data.tut = 1; Save.write(); resume(); }
      else if (briefingReturn) { briefingReturn = false; api.open('briefing'); }
      else if (guideReturn && (page === 'audio' || page === 'account')) api.open('guide');
      else if (page === 'forecast') resume();
      else if (g.state === 'paused' && page !== 'pause') api.open('pause');
      else if (page === 'pause') resume();
      else hide();
    }
    function paragraph(text, cls) { body.appendChild(el('p', cls || 'guide-copy', text)); }
    function lesson(number, heading, text) {
      var card = el('div','guide-lesson'), badge = el('span','guide-number');
      badge.append(number); card.appendChild(badge);
      var copy = el('div'), instruction = el('p');
      if (Array.isArray(text)) instruction.append.apply(instruction, text);
      else instruction.textContent = text;
      copy.appendChild(el('h3','',heading)); copy.appendChild(instruction);
      card.appendChild(copy); body.appendChild(card);
    }
    function wickGuideImage() {
      var art=ART.images.hero_title;
      if(!art)return assetURL(ART.manifest.hero_title);
      var plate=game._myPlate(art);
      if(plate.src)return plate.src;
      var c=document.createElement('canvas');c.width=270;c.height=300;
      c.getContext('2d').drawImage(plate,0,0,c.width,c.height);
      return c.toDataURL();
    }
    function basics() {
      var hero = el('div','guide-hero');
      var im = el('img'); im.src = wickGuideImage(); im.alt = 'Wick, the dragon inventor';
      hero.appendChild(im); var caption = el('div');
      caption.appendChild(el('p','guide-kicker',"WICK’S WORKSHOP"));
      caption.appendChild(el('h3','', 'Small dragon, clever defenses'));
      caption.appendChild(el('p','', 'The Guild wants your treasure. Make them work for it.'));
      hero.appendChild(caption); body.appendChild(hero);
      lesson('1','Protect your treasure', 'Your keep holds 60 treasure. Lose it all and the defense ends. Your separate supply of build gold pays for machines and upgrades.');
      lesson('2','Build, then call the wave', 'Tap a machine, then tap open ground inside the dashed border, even below the road. Drag from the bar to preview range and price. Round pads cost 20% less. Stars unlock more machines.');
      lesson('3','Put Wick to work', 'Tap clear ground to move Wick. Tap a machine and choose Send Wick here to crew it. His BREATH burns through armor. Move away from raiders to heal. If Wick falls, he returns after 9 seconds.');
      lesson('4','Catch the thieves coming back', 'Tap Intercept to send Wick ahead of a fleeing thief. He leaves his machine and runs to that spot. Stay close to shake coins loose. Defeat the thief to recover the rest. Incoming raiders hurt Wick on contact. The King hits hardest.');
      paragraph('At 15 treasure or less, tap the glowing keep for Mother’s Breath. It hits every raider on your side once per run.', 'guide-tip');
    }
    var guideImages = {};
    function machineGuideImage(id) {
      if (guideImages[id]) return guideImages[id];
      try {
        var c = document.createElement('canvas'); c.width = 144; c.height = 144;
        g._drawMachinePortrait(c.getContext('2d'), id, 0, 0, { x: 0, y: 0, w: 144, h: 144 });
        return (guideImages[id] = c.toDataURL('image/png'));
      } catch (e) {
        return ART.images['t_' + id] ? ART.images['t_' + id].src : assetURL(ART.manifest['t_' + id]);
      }
    }
    function machines() {
      var playing=g.state==='paused',mode=playing ? g.mode : 'campaign';
      var count=playing ? g.towers.filter(function(t){return g._sameSide(t.own,0);}).length : 0;
      paragraph((playing?'Prices reflect your current workshop.':'Prices start here and rise as you build.')+' Round pads save 20%. Tap a machine to compare its final upgrades.');
      TOWER_ORDER.forEach(function (id) {
        var t = TOWER_TYPES[id], card = el('details','guide-machine');
        var sum = el('summary'), im = el('img'); im.src = machineGuideImage(id); im.alt = '';
        sum.appendChild(im); var words = el('div'); words.appendChild(el('h3','', t.name));
        words.appendChild(el('p','',t.blurb)); sum.appendChild(words);
        var unlock = MACHINE_UNLOCK[id] || 0;
        var locked=!towerUnlocked(id,mode), banned=playing && g.mods.bannedTower===id;
        if(locked || banned)words.appendChild(el('small','guide-unlock',banned?'Unavailable in this trial':'Unlock at '+unlock+(unlock===1?' star':' stars')));
        sum.appendChild(el('span','guide-price',buildCost(t,false,count)+'g')); card.appendChild(sum);
        var content = el('div','guide-machine-detail');
        content.appendChild(el('p','guide-kicker',t.support ? 'SUPPORT MACHINE' : t.hitsAir ? 'GROUND + AIR' : 'GROUND ONLY'));
        var rates=el('div','guide-rates');
        rates.appendChild(el('span','','Floor · '+buildCost(t,false,count)+'g'));
        rates.appendChild(el('span','','Round pad · '+buildCost(t,true,count)+'g'));
        content.appendChild(rates);
        if(locked)content.appendChild(el('p','','Available in Daily Siege and Duel.'));
        t.forks.forEach(function (f) { var line = el('p'); line.appendChild(el('strong','',f.name + '. ')); line.appendChild(document.createTextNode(f.pitch)); content.appendChild(line); });
        card.appendChild(content); body.appendChild(card);
        revealEntry(card);
      });
    }
    function revealEntry(card) {
      card.addEventListener('toggle',function(){
        if(card._restoring){delete card._restoring;return;}
        if(!card.open || !card.isConnected || !body.contains(card))return;
        var y=card.getBoundingClientRect(), frame=body.getBoundingClientRect();
        if(y.bottom>frame.bottom-18)body.scrollTop+=Math.min(y.top-frame.top-18,y.bottom-frame.bottom+18);
      });
    }
    function raiders(forecast) {
      var intel = g.state==='paused' ? g._waveIntel() : null;
      var picnic = intel && g.mods.bannedTower==='ballista';
      var notes = {
        looter:   ['Travels in packs', 'Place a machine inside a bend so it can catch the same pack twice.'],
        scout:    ['Fast on both trips', 'Chill the bend with a Gemsinger. Cover the way back in case a Filcher slips through.'],
        brute:    ['Heavy armor', 'Armor blocks up to '+ENEMY_TYPES.brute.armor+' damage per hit. Gemsinger magic bypasses it.'+
                     (intel && g.mods.breathOff ? '' : ' Wick’s breath ignores armor.')],
        shield:   ['Blocks half of bolt damage', 'A Mimic bites straight through the shield. Set it close to the road.'],
        bat:      ['Flies over ground attacks', picnic ? 'Build a Roost for air cover. A Gemsinger can slow the flock.' :
                     'Cover the lane with a Crossbow or Roost. A Gemsinger can slow the flock.'],
        warlock:  ['Heals nearby raiders', 'Open a machine’s Aim menu and choose Hexer so the healer goes down first.'],
        blinker:  ['Jumps ahead on the road', 'Overlap two machines’ ranges. Cover the landing as well as the approach.'],
        sapper:   ['Jams a nearby machine', 'Jams clear on their own for free. When Send Wick appears, tap it to put him aboard. He repairs five times as fast and stays to help.'],
        splitter: ['Splits into Scraplings', 'Keep a Brazier near the exit to catch the '+ENEMY_TYPES.splitter.splitCount+' smaller thieves when the Hogshead falls.'],
        boss:     ['Speeds up his pack', 'Keep Wick out of his path. At half health he calls in '+ENEMY_TYPES.boss.summonAtHalf+' Scraplings. Slow him with a Gemsinger.']
      };
      var party = intel ? intel.roster.map(function(row){return row.type;}) : [];
      var others = Object.keys(notes).filter(function(id){return party.indexOf(id)<0;});
      if(forecast) {
        var clock=g._waveClock();
        title.textContent='Wave '+intel.wave;
        close.textContent='Close scout report';
        modal.querySelector('.guide-header .guide-kicker').textContent='Scout report';
        var count=intel.total+(intel.total===1?' raider':' raiders')+(intel.perSide?' per side':'');
        paragraph(count+' · '+(clock.timed?'Paused with '+clock.seconds+'s left':'Start when ready'),'forecast-count');
        paragraph(intel.advice.key==='first-build'&&intel.advice.recommend==='ballista'?
          'Put a Crossbow inside a bend to cover more road. Round pads save 20%.':intel.advice.text,'forecast-tip');
      } else if(party.length) {
        var heading = 'Wave '+intel.wave+(g.waveActive ? ' lineup' : ' ahead');
        body.appendChild(el('h3','guide-group',heading+(intel.perSide ? ' · Your side' : '')));
      } else paragraph('Tap a raider for a counter. Each can steal treasure if it reaches the keep.');
      function entry(id) {
        var foe = ENEMY_TYPES[id], info = notes[id], img = ART.images['e_'+id];
        var card = el('details','guide-machine guide-raider'), sum = el('summary');
        card.dataset.raider=id;
        var portrait = el('img'); portrait.alt='';
        portrait.src = img && img.src || assetURL(ART.manifest['e_'+id]);
        var words = el('div'), title = el('h3','',foe.name);
        words.append(title,el('p','',info[0]));
        var take = el('span','guide-price');
        take.append(el('small','','Takes'),el('span','',foe.steals+(foe.steals===1?' coin':' coins')));
        if(forecast){
          var qty=intel.counts[id];
          sum.appendChild(el('span','forecast-qty','×'+qty));
        }
        sum.append(portrait,words,take);
        var detail = el('div','guide-machine-detail');
        detail.append(el('p','guide-kicker','Wick’s tip'),el('p','',info[1]));
        card.append(sum,detail); body.appendChild(card); revealEntry(card);
      }
      party.forEach(entry);
      if(forecast){
        var id=intel.advice.recommend, type=TOWER_TYPES[id], at=g._shelf().indexOf(id);
        if(type && at>=0){
          var n=g.towers.filter(function(t){return g._sameSide(t.own,0);}).length;
          var open=g._openPad(), floor=buildCost(type,false,n), pad=buildCost(type,true,n);
          if(g.gold>=(open?pad:floor)){
            var choose=button('',function(){
              if(page!=='forecast'||g.state!=='paused'||g._shelf()[at]!==id)return;
              resume();
              g._selectMachine(at);
              returnControl='Build '+type.name;
            },'guide-button forecast-pick');
            var icon=el('img');icon.src=machineGuideImage(id);icon.alt='';
            var desc=el('span','','Select '+type.name);
            desc.appendChild(el('small','',(open?'Pad '+pad+'g · ':'')+'Floor '+floor+'g'));
            choose.append(icon,desc);
            choose.setAttribute('aria-label','Select '+type.name);
            choose.setAttribute('aria-description',desc.lastChild.textContent+'. Choose a spot to build.');
            body.appendChild(choose);
          }
        }
        body.appendChild(button('Back to defense',resume,'guide-button guide-primary'));
        return;
      }
      if (party.length && others.length) body.appendChild(el('h3','guide-group','Other raiders'));
      others.forEach(entry);
    }
    function controls() {
      var ns='http://www.w3.org/2000/svg', tap=document.createElementNS(ns,'svg');
      tap.setAttribute('viewBox','0 0 24 24'); tap.setAttribute('width','22'); tap.setAttribute('height','22');
      tap.setAttribute('aria-hidden','true');
      var hand=document.createElementNS(ns,'path');
      hand.setAttribute('d','M5 9a5 5 0 1 1 9-1 M8 14V6.5a1.6 1.6 0 1 1 3.2 0V11l6 1.2q2 .5 1.7 2.5l-1 6.3h-9l-5-7q-.6-2 1.5-1.9z');
      hand.setAttribute('stroke','currentColor'); hand.setAttribute('fill','none');
      hand.setAttribute('stroke-linecap','round'); hand.setAttribute('stroke-linejoin','round');
      hand.setAttribute('stroke-width','1.9'); tap.appendChild(hand);
      lesson(tap,'Choose your machine', 'Tap a machine, then tap clear ground or a pad. Tap × to cancel. You can also drag from the bar to preview range and price. Release to build or slide back to cancel. Use Next and Back when the bar has two pages.');
      lesson('↗','Tap to move', 'Tap clear floor to send Wick there. He attacks automatically. Tapping a machine opens its attached popup. Upgrade, choose a target priority, crew it with Wick, or sell it. Tap another machine to switch or tap the floor to close. Support machines have no aim setting.');
      lesson('Ⅱ','Plan at your pace', 'Tap Scout between waves to pause the clock and see who’s coming. Call a wave early for the gold shown. Pause includes the sound switch. Leaving the app pauses too.');
      var dl = el('dl','guide-keys');
      [['Space','Call the next wave'],['B','Use Wick’s breath'],['1–8','Select a machine from the bar'],['Arrows / WASD','Move Wick, or aim a machine placement'],['Enter','Build at the keyboard marker'],['Esc / P','Pause or resume; Esc closes Machines or cancels placement'],['H','Open this guide'],['M','Toggle sound'],['Tab / Enter','Focus and activate menu controls']].forEach(function (r) {dl.appendChild(el('dt','',r[0])); dl.appendChild(el('dd','',r[1]));});
      body.appendChild(dl);
      paragraph('Choose Friends on the title screen to play the same eight waves on separate boards. Use a six-character room code to play live, share a finished score for later, or take turns on one device. AI Duel puts both keeps on a single board against a computer rival. Friendly games never spend or earn campaign rewards. Daily Siege is endless and uses the same starting rules for everyone. Campaign stars unlock machines and Forge upgrades.', 'guide-tip');
    }
    function onlineAccount() {
      var state = Lb.deletionState();
      title.textContent = 'Online account';
      paragraph('DAILY SIEGE', 'guide-kicker');
      if (state.error && !state.pending && !state.deleted) paragraph(state.error);
      if (state.deleted && !state.error) {
        paragraph('Your online account and its posted scores have been deleted.');
        paragraph('Your campaign stars, saved workshop and cosmetics stay on this device. Playing offline does not create a new account.', 'guide-tip');
      } else if (state.pending || state.deleted) {
        paragraph(state.busy ? 'Deleting your online account…' : state.deleted ? state.error : 'Deletion has not been confirmed. Reconnect and retry.');
        paragraph('Score posting is stopped. Your campaign progress stays safe.', 'guide-tip');
        var retry = button(state.busy ? 'Please wait…' : state.deleted ? 'Finish device cleanup' : 'Retry deletion', requestAccountDeletion, 'guide-button guide-primary');
        retry.disabled = state.busy; body.appendChild(retry);
        if (!state.busy && state.canCancel) body.appendChild(button('Cancel deletion', function () { if (Lb.cancelDeletion()) { accountConfirm = false; render(); } }));
      } else if (accountConfirm) {
        title.textContent = 'Delete online account?';
        paragraph('Permanently delete ' + Lb.tag() + ' and its posted leaderboard scores. This cannot be undone.');
        paragraph('Your campaign stars, saved workshop, local Daily best and cosmetics stay on this device.', 'guide-tip');
        body.appendChild(button('Keep my account', function () { accountConfirm = false; render(); }, 'guide-button guide-primary'));
        body.appendChild(button('Delete permanently', requestAccountDeletion));
      } else if (Lb.hasId()) {
        paragraph(Lb.tag(), 'guide-kicker');
        paragraph(Lb.on() ? 'Your Daily Siege scores can be posted to the public all-time ladder.' : 'Score posting is off. Your existing online account and posted scores are still stored.');
        if (Lb.on()) body.appendChild(button('Stop posting scores', function () { Lb.setConsent(false); g.lbRows = null; g._lbJoined = false; render(); }));
        paragraph('Deleting your online account removes its posted scores. Stopping posting only prevents future scores.');
        body.appendChild(button('Delete online account', function () { accountConfirm = true; render(); }));
      } else {
        paragraph('No online account is saved on this device.');
        paragraph('Campaign, Duel and offline Daily Siege work without an online account. A new account is created only after you choose to post Daily waves.', 'guide-tip');
      }
      if (!state.busy && state.pending) body.appendChild(button('Play Daily offline', function () { hide(); g.reset(dailySeed(), 'daily'); g.state = 'playing'; }));
      body.appendChild(button('Back to field guide', function () { accountConfirm = false; api.open('guide'); }, 'guide-button guide-quiet'));
      var status = body.querySelector('p.guide-copy');
      if (status) { status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); }
    }
    function earningRewards() {
      var r = g._cosmeticRewardGuide(); title.textContent = 'Earn your next look'; close.textContent = 'Back to looks';
      var hero = el('div','guide-hero'), preview = el('canvas'); preview.width = 300; preview.height = 232;
      if (r.goal) {
        var pc = preview.getContext('2d'); pc.scale(2,2); g._drawCosPreview(pc,r.slot.id,r.goal,{x:0,y:0,w:150,h:116});
        var im = el('img'); im.src = preview.toDataURL(); im.alt = r.goal.name + ' preview'; hero.appendChild(im);
      }
      var copy = el('div'); copy.appendChild(el('p','guide-kicker','HOARD MARKS · '+r.wallet+' saved'));
      copy.appendChild(el('h3','',r.goal ? r.goal.name : 'Your collection'));
      copy.appendChild(el('p','',r.goal ? r.short ? r.goal.price+' marks · '+r.short+' more to unlock.' : 'You have enough marks to unlock this look.' : 'You own every look in this collection.'));
      hero.appendChild(copy); body.appendChild(hero);
      if (r.goal && !r.short) {
        body.appendChild(button('Preview '+r.goal.name,function(){g.cavInspect=r.goal.id;hide();},'guide-button guide-primary'));
      } else {
        var next = r.next, label = next.kind==='campaign' ? 'Play '+next.name : next.kind==='trials' ? 'Choose a Trial' : next.kind==='duel' ? 'Challenge an AI rival' : 'Play Daily Siege';
        if (next.kind==='campaign') paragraph('Next: '+next.name+'. Earn up to '+(next.newStars*MARK_AWARDS.starFirst)+' marks from its '+next.newStars+' unearned '+(next.newStars===1?'star':'stars')+'.','guide-tip');
        else if (next.kind==='trials') paragraph('Try '+TRIALS[TRIAL_ORDER[next.index]].name+' in '+MAPS[next.level].name+'. Earn '+MARK_AWARDS.trialBadge+' marks on your first clear.','guide-tip');
        else if (next.kind==='duel') paragraph('Each computer rival pays '+MARK_AWARDS.rivalFirst+' marks for your first win.','guide-tip');
        else paragraph('Play past wave '+r.dailyPaid+'. Each new wave adds '+MARK_AWARDS.dailyWave+' marks when the run ends.','guide-tip');
        body.appendChild(button(label,function(){
          if(next.kind==='campaign'){if(g.campaignCheckpoint())api.open('checkpoint',next.level);else api.startCampaign(next.level);}
          else {
            hide();
            if(next.kind==='trials'){
              g.trialPick=next.level;
              g.trialPage=Math.floor(next.index/trialGeom(g.view,0).perPage);
              g.state='trials';
            } else if(next.kind==='duel') g.state='duel';
            else {g.state='menu';var d=g._titleGeom().daily;tap(d.x+d.w/2,d.y+d.h/2);}
          }
        },'guide-button guide-primary'));
      }
      paragraph('Preview any look for free. Unlock it with Hoard Marks to use it whenever you like. Earn marks by playing. There are no in-app purchases.','guide-tip');
      body.appendChild(el('h3','guide-copy','Ways to earn marks'));
      lesson('1','Campaign stars · +'+MARK_AWARDS.starFirst,r.starsLeft ? r.starsLeft+' new stars across '+CAMPAIGN_MAPS+' keeps: '+r.campaignMarks+' marks left. Improve a previous clear to earn its new stars.' : 'Every campaign star earned.');
      lesson('2','Trial badges · +'+MARK_AWARDS.trialBadge,r.badgesLeft ? r.badgesLeft+' first clears: '+r.trialMarks+' marks left. Each Trial on each keep has its own badge.' : 'Every trial badge earned.');
      lesson('3','AI rivals · +'+MARK_AWARDS.rivalFirst,r.rivalsLeft ? r.rivalsLeft+' first wins: '+r.rivalMarks+' marks left. Repeating a win does not pay again.' : 'Every rival defeated.');
      lesson('4','Daily Siege · +'+MARK_AWARDS.dailyWave+' per new wave',(r.dailyPaid?'You’ve earned marks through wave '+r.dailyPaid+'. ':'')+'Earn marks for each new best wave today. Playing offline earns the same marks.');
      paragraph('Marks unlock looks only. The Forge has '+FORGE_NODES.reduce(function(n,node){return n+node.ranks;},0)+' craft ranks: one earned star per rank, with free redistribution. Further campaign stars still earn marks. Forge spending never removes marks, map access or machine unlocks.','guide-tip');
    }
    function requestAccountDeletion() {
      var request = Lb.deleteAccount('DELETE');
      render();
      request.catch(function () {}).finally(function () {
        g.lbRows = null; g._lbJoined = false; g.lbQueued = false; signature = '';
        if (page === 'account') { accountConfirm = false; render(); close.focus({ preventScroll: true }); }
      });
    }
    var soundWarning = 'Sound changes are temporary. Check storage and adjust the setting again to save it.';
    function audioControls() {
      title.textContent = 'Music & sound';
      var song = el('div','guide-track');
      song.setAttribute('role','status'); song.setAttribute('aria-atomic','true');
      song.appendChild(el('span','', 'Soundtrack'));
      var name = el('strong'); name.dataset.trackName=''; song.appendChild(name);
      body.appendChild(song);
      function sample() { Sfx.play('latch'); }
      var all = button('', function () { Sfx.toggle(); refresh(); sample(); });
      all.setAttribute('data-audio-all', ''); body.appendChild(all);
      var rows = [];
      [['music', 'Music'], ['sfx', 'Sound effects']].forEach(function (item) {
        var key = item[0], label = item[1], level = el('h3', 'guide-copy');
        level.setAttribute('data-audio-level', key); body.appendChild(level);
        var toggle = button('', function () {
          var current = Sfx.getAudioSettings(), silent = current[key+'Volume'] === 0;
          if (silent) Sfx.setAudioSetting(key+'Volume', key === 'music' ? .7 : 1);
          Sfx.setAudioSetting(key+'Muted', !silent && !current[key+'Muted']);
          refresh(); if (key === 'sfx') sample();
        });
        toggle.setAttribute('data-audio-mute', key); body.insertBefore(toggle,level);
        var pair = el('div','guide-meter'), range=el('input');
        range.type='range'; range.min='0'; range.max='100'; range.step='10';
        range.setAttribute('aria-label',label+' volume');
        range.addEventListener('input',function(){
          Sfx.unlock();
          Sfx.setAudioSetting(key+'Volume',Number(range.value)/100);refresh();
        });
        if (key === 'sfx') range.addEventListener('change', sample);
        var less = button('−', function () {
          Sfx.setAudioSetting(key + 'Volume', Sfx.getAudioSettings()[key + 'Volume'] - 0.1); refresh(); if (key === 'sfx') sample();
        });
        var more = button('+', function () {
          Sfx.setAudioSetting(key + 'Volume', Sfx.getAudioSettings()[key + 'Volume'] + 0.1); refresh(); if (key === 'sfx') sample();
        });
        pair.append(less,range,more); body.appendChild(pair);
        rows.push({key:key, label:label, level:level, toggle:toggle, less:less, more:more, range:range});
      });
      var tip = el('p','guide-tip');tip.setAttribute('role','status');body.appendChild(tip);
      function refresh() {
        var settings = Sfx.getAudioSettings();
        all.textContent = Sfx.isMuted() ? 'All sound: off' : 'All sound: on';
        all.setAttribute('aria-pressed', String(!Sfx.isMuted()));
        name.textContent = Sfx.trackStatus();
        tip.textContent = !Sfx.soundSaved() ? soundWarning : Sfx.isMuted() ? 'Turn on all sound to hear your saved mix.' :
          settings.musicMuted ? 'Turn on Music to hear the score. Your volume is saved.' :
          !settings.musicVolume ? 'Raise the music volume or tap Music to restore it.' :
          'Changes are saved here. On iPhone, check Silent Mode and media volume if you hear nothing.';
        rows.forEach(function (r) {
          var value = settings[r.key + 'Volume'], off = settings[r.key + 'Muted'] || !value, percent = Math.round(value * 100);
          r.level.textContent = r.label + ' volume: ' + percent + '%';
          r.level.style.setProperty('--level', percent + '%');
          r.range.value=String(percent);
          r.range.setAttribute('aria-valuetext',percent+' percent');
          r.range.style.setProperty('--level',percent+'%');
          r.toggle.textContent = r.label + ': ' + (off ? 'off' : 'on');
          r.toggle.setAttribute('aria-pressed', String(!off));
          r.less.disabled = value <= 0; r.more.disabled = value >= 1;
          r.less.setAttribute('aria-label', 'Decrease ' + r.label.toLowerCase() + ' volume, ' + percent + ' percent');
          r.more.setAttribute('aria-label', 'Increase ' + r.label.toLowerCase() + ' volume, ' + percent + ' percent');
        });
      }
      refresh();
    }

    function ledger(cells) {
      var stats=el('div','guide-stats');
      cells.forEach(function(s){
        var c=el('div');c.appendChild(el('span','',s[0]));c.appendChild(el('strong','',String(s[1])));stats.appendChild(c);
      });
      body.appendChild(stats);
    }
    function render() {
      body.replaceChildren(); nav.replaceChildren();
      modal.dataset.page = page;
      Sfx.mixPreview(page === 'audio');
      close.hidden = page === 'briefing';
      close.textContent = briefingReturn ? 'Back to setup' : page === 'pause' ? 'Resume' : g.state === 'paused' ? 'Back to pause' : 'Close guide';
      title.textContent = page === 'pause' ? 'Paused' : page === 'briefing' ? 'Your first defense' : 'Wick’s field guide';
      var onRun = page==='pause' || page==='restart' || page==='leave';
      modal.querySelector('.guide-header .guide-kicker').textContent = !onRun ? 'Hoardling'
        : g.mode==='daily' ? 'Daily Siege' : g.mode==='duel' ? 'Duel' : g.mode==='friends' ? 'Friend match' : MAPS[g.levelIdx].name;
      if (page === 'audio') {
        if(guideReturn) close.textContent='Back to guide';
        else if(!briefingReturn && g.state==='menu') close.textContent='Back to home';
        audioControls();
      } else if (page === 'account') {
        if(guideReturn) close.textContent='Back to guide';
        onlineAccount();
      } else if (page === 'forecast') {
        raiders(true);
      } else if (page === 'rewards') {
        earningRewards();
      } else if (page === 'forgeReset') {
        var refund=Save.forgeSpent();
        title.textContent='Reset the Forge?';
        close.textContent='Back to the Forge';
        paragraph('Remove every upgrade and return '+refund+(refund===1?' star':' stars')+' to spend again. Your marks and unlocked machines stay yours.');
        body.appendChild(button('Keep upgrades',hide));
        body.appendChild(button('Refund '+refund+(refund===1?' star':' stars'),function(){
          if (!Save.setForge({})) { api.open('forgeFailed'); return; }
          Sfx.play('sell'); hide();
        },'guide-button guide-primary'));
      } else if (page === 'forgeFailed') {
        title.textContent='Forge change not saved';
        close.textContent='Back to the Forge';
        paragraph('Your stars and upgrades are unchanged. ' + (Save.unread ?
          'Reopen the game to load your profile.' : 'Check available storage and try again.'));
      } else if (page === 'saveChanged') {
        title.textContent='Progress changed elsewhere';
        close.textContent='Close';
        paragraph('Another window updated your save. Reload to use that progress. Unsaved changes in this window will be lost.');
        body.appendChild(button('Reload game',function(){ window.location.reload(); },'guide-button guide-primary'));
      } else if (page === 'saveFailed') {
        title.textContent = 'Progress not saved';
        close.hidden = true;
        paragraph(Save.unread ? 'Your profile could not be loaded. Reopen the game to try loading it again. This session will not replace it.' :
          'Check available storage and try again before closing the game.');
        if (g._ownsCheckpoint && !CampaignCheckpoint.changed()) paragraph('Your last saved wave is still available.');
        var retryStatus = el('p','guide-tip');
        retryStatus.setAttribute('role','status');
        if (!Save.unread) body.appendChild(button('Retry save',function(){
          if (g._saveResult()) { hide(); return; }
          retryStatus.textContent = 'Still unable to save. Your progress is available for this session.';
        },'guide-button guide-primary'));
        body.appendChild(button('Continue without saving',hide,Save.unread?'guide-button guide-primary':'guide-button guide-quiet'));
        body.appendChild(retryStatus);
      } else if (page === 'checkpoint') {
        var saved=CampaignCheckpoint.summary(true); title.textContent='Your workshop is waiting';
        close.textContent=campaignTrial ? 'Back to trials' : 'Back to title';
        if (saved && campaignTrial) {
          var trialName = TRIALS[campaignTrial].name;
          title.textContent = 'Keep your saved wave?';
          paragraph(saved.name + (saved.trial ? ' · '+saved.trial : '') + ' · Wave ' + saved.wave, 'guide-kicker');
          paragraph('Starting ' + trialName + ' in ' + MAPS[campaignLevel].name + ' replaces this save when wave 1 begins. The wave starts automatically after 6 seconds.');
          body.appendChild(button('Resume wave '+saved.wave,resumeWorkshop,'guide-button guide-primary'));
          body.appendChild(button('Start '+trialName,function(){api.startCampaign(campaignLevel, campaignTrial);}));
        } else if(saved){
          var chosen = campaignLevel === null ? saved.level : campaignLevel, changing = chosen !== saved.level;
          if (changing) title.textContent='Keep your saved workshop?';
          paragraph(saved.name + (saved.trial ? ' · '+saved.trial : ''), 'guide-kicker');
          paragraph('Resume from the start of wave '+saved.wave+' of '+saved.totalWaves+'.');
          ledger([['Treasure',saved.treasure],['Build gold',saved.gold],['Machines',saved.machines]]);
          body.appendChild(button('Resume wave '+saved.wave,resumeWorkshop,'guide-button guide-primary'));
          body.appendChild(button(changing ? 'Start '+MAPS[chosen].name : 'Start keep from wave 1',function(){api.startCampaign(chosen);},'guide-button'));
          paragraph((saved.trial ? 'Starting over opens the standard keep without a trial. ' : '')+'Your saved workshop is replaced only when you call the first wave of a new run.', 'guide-tip');
        } else paragraph('No saved campaign is available. Choose a keep to begin.');
      } else if (page === 'pause') {
        ledger([['Treasure',g.hoard],['Build gold',g.gold],['Wave',Math.min(g.wave+1,g.totalWaves())]]);
        if(g.mode==='campaign' && (CampaignCheckpoint.changed() || Save.changed()))
          paragraph('Another window updated your save. This defense cannot replace it.', 'guide-tip');
        else if(g._checkpointMissed) paragraph('This wave could not be saved. Check available storage before leaving.', 'guide-tip');
        body.appendChild(button('Resume defense',resume,'guide-button guide-primary'));
        var settings=el('div','guide-pair');
        var sound=button(Sfx.isMuted()?'Sound: off':'Sound: on',function(){Sfx.toggle();sound.textContent=Sfx.isMuted()?'Sound: off':'Sound: on';sound.setAttribute('aria-pressed',String(!Sfx.isMuted()));});
        sound.setAttribute('aria-pressed',String(!Sfx.isMuted()));sound.setAttribute('data-pause-sound','');settings.appendChild(sound);
        var speed=button('Speed: '+g.speed+'×',function(){g.speed=g.speed===1?2:1;speed.textContent='Speed: '+g.speed+'×';speed.setAttribute('aria-pressed',String(g.speed===2));});
        speed.setAttribute('aria-pressed',String(g.speed===2));speed.setAttribute('data-pause-speed','');settings.appendChild(speed);
        body.appendChild(settings);
        var notice=el('p','guide-tip',soundWarning);
        notice.setAttribute('data-sound-warning','');notice.setAttribute('role','status');
        notice.hidden=Sfx.soundSaved();body.appendChild(notice);

        var shake=button(g.shakeOff?'Screen shake: off':'Screen shake: on',function(){
          g.shakeOff=!g.shakeOff;
          try{localStorage.setItem('hoardling.shake',g.shakeOff?'0':'1');}catch(e){}
          shake.textContent=g.shakeOff?'Screen shake: off':'Screen shake: on';
          shake.setAttribute('aria-pressed',String(!g.shakeOff));
        });
        shake.setAttribute('aria-pressed',String(!g.shakeOff));
        shake.setAttribute('data-pause-shake','');
        body.appendChild(shake);
        body.appendChild(openFromPause('Music & sound','audio'));
        body.appendChild(openFromPause('Field guide & machines','guide'));
        if(Lb.deletionState().enabled)body.appendChild(openFromPause('Online account','account'));
        var exits=el('div','guide-exits');
        if(g.mode!=='friends') exits.appendChild(openFromPause(g.mode==='daily'?'Restart Daily Siege':g.mode==='duel'?'Restart duel':'Restart keep','restart','guide-quiet'));
        exits.appendChild(openFromPause('Return to title','leave','guide-quiet'));
        body.appendChild(exits);
      } else if (page === 'restart' || page === 'leave') {
        var leaving = page === 'leave';
        title.textContent = leaving ? 'Leave this defense?' : 'Restart this run?';
        if (leaving) {
          if(g.mode==='campaign'&&(CampaignCheckpoint.changed() || Save.changed()))
            paragraph('The save from another window will be kept. You will lose this defense if you leave.');
          else if(g.mode==='campaign'&&g._checkpointMissed) {
            var older = g.campaignCheckpoint();
            paragraph('The latest wave could not be saved. '+(older ? 'Your previous checkpoint remains at '+older.name+', wave '+older.wave+'.' : 'You will lose this run if you leave.'));
          } else if(g.mode==='friends') paragraph(Friends.exitMessage());
          else paragraph(g.mode==='campaign'&&g.campaignCheckpoint()?'Your latest campaign wave checkpoint stays available. Changes after that checkpoint will be lost.':'This run will end. Earned stars, unlocks, and cosmetics stay with you.');
        } else {
          paragraph(g.mode==='daily'?'Today’s Daily Siege starts over on the same map with the same waves. Your best wave so far is kept.'
            :g.mode==='duel'?'The duel against '+(g.rival?g.rival.name:'your rival')+' starts over from its opening.'
            :'Your machines, build gold and treasure return to the keep’s opening. '+(g.campaignCheckpoint() ? (g.trial ? 'Wave 1 starts automatically after 6 seconds and replaces your saved wave. ' : 'Your saved wave checkpoint is replaced when you call the first wave. ') : '')+'Earned stars, unlocks and cosmetics stay with you.');
        }
        body.appendChild(button('Keep playing',resume,'guide-button guide-primary'));
        body.appendChild(button(leaving?'Return to title':'Restart from wave 1',function(){
          hide();
          if (leaving) {if(g.mode==='friends')Friends.leave();g.reset(1,'campaign');g.state='menu';}
          else restartRun();
        }));
      } else if (page === 'briefing') {
        var scene = el('div','guide-prologue');
        var wick = el('img');
        wick.src = wickGuideImage(); wick.alt = '';
        scene.appendChild(wick);
        scene.appendChild(el('p','', 'Wick’s mother sleeps beneath the gold. Each coin keeps her warm. The raiders are here.'));
        body.appendChild(scene);
        lesson('1','Build beside the road', ['Tap ', el('strong','','Crossbow'), ' in the bottom bar, then a round pad for 20% off. Drag from the bar to preview range.']);
        lesson('2','Call the first wave', ['Scout shows who’s coming. Tap ', el('strong','','Start Wave'), ' when ready. Tap the floor to move Wick.']);
        lesson('3','Catch them on the way out', 'Tap Intercept to send Wick ahead of a thief. Defeat the thief to get the coins back.');
        body.appendChild(button('Let’s build',dismiss,'guide-button guide-primary'));
        body.appendChild(button('How to play',function(){briefingReturn=true;tab='basics';api.open('guide');},'guide-button guide-quiet'));
      } else {
        [['basics','Basics'],['machines','Machines'],['raiders','Raiders'],['controls','Controls']].forEach(function (a) {
          var b=button(a[1],function(){tab=a[0];render();nav.querySelector('[aria-pressed="true"]').focus();},'guide-tab');
          b.setAttribute('aria-pressed',String(tab===a[0])); nav.appendChild(b);
        });
        function link(label,destination) {
          var b=button(label,function(){api.open(destination);},'guide-tab');
          b.dataset.destination=destination;nav.appendChild(b);
        }
        if(Lb.deletionState().enabled) link('Online','account');
        link('Audio','audio');
        if (tab==='machines') machines(); else if (tab==='raiders') raiders(); else if (tab==='controls') controls(); else basics();
      }
      close.classList.toggle('is-back',close.textContent.indexOf('Back to ')===0);
      body.scrollTop=0;
      scrollCue();
    }
    function restartRun() {
      if (g.mode === 'daily') g.reset(dailySeed(), 'daily');
      else if (g.mode === 'duel') g.reset(g.seed, 'duel', 0, null, g.rivalIdx);
      else g.reset(1, 'campaign', g.levelIdx, g.trial);
      g.state = 'playing';
    }
    api.startCampaign = function (level, trial) {
      if (!g || level !== (level | 0) || level < 0 || level >= CAMPAIGN_MAPS || !Save.unlocked(level)) return false;
      if (trial && (TRIAL_ORDER.indexOf(trial) < 0 || !(Save.data.stars[level] > 0))) return false;
      if (Save.changed() || CampaignCheckpoint.changed()) { api.open('saveChanged'); return false; }
      hide(); g.reset(1, 'campaign', level, trial); g.state = 'playing';
      if (!trial && !Save.data.tut && !api.seen) api.open('briefing');
      return true;
    };
    api.open = function (which, level, trial) {
      if (!g || !modal) return;
      if ((which==='checkpoint' && (CampaignCheckpoint.changed() || Save.changed())) ||
          ((which==='forgeFailed' || which==='saveFailed') && Save.changed())) which='saveChanged';
      if (!page) {
        previousFocus = document.activeElement;
        pauseReturn = guideReturn = null;
      }
      if (page === 'guide' && !briefingReturn && (which === 'audio' || which === 'account')) {
        guideReturn = {to:which, scroll:body.scrollTop, expanded:Array.from(body.querySelectorAll('details'),function(d){return d.open;})};
      }
      if (which === 'account') accountConfirm = false;
      campaignLevel = which === 'checkpoint' && typeof level === 'number' && level === (level | 0) && level >= 0 && level < CAMPAIGN_MAPS && Save.unlocked(level) ? level : null;
      campaignTrial = campaignLevel !== null && TRIAL_ORDER.indexOf(trial) >= 0 ? trial : null;
      g.setPaused(true); Input.drain(); page = which || 'guide';
      modal.hidden = false; root.classList.add('has-dialog');
      hits.replaceChildren(); signature = ''; render();
      var focus = close;
      if (page==='briefing' || page==='restart' || page==='leave' || page==='saveFailed') focus=body.querySelector('.guide-primary');
      if (page==='forgeReset') focus=body.querySelector('button');
      if (page==='guide' && guideReturn) {
        body.querySelectorAll('details').forEach(function(d,i){
          if(guideReturn.expanded[i]){d._restoring=true;d.open=true;}
        });
        body.scrollTop=guideReturn.scroll;
        focus=nav.querySelector('[data-destination="'+guideReturn.to+'"]') || close;
        guideReturn=null;
      }
      if (page==='pause' && pauseReturn) {
        body.scrollTop=pauseReturn.scroll;
        focus=body.querySelector('[data-destination="'+pauseReturn.to+'"]') || close;
        pauseReturn=null;
      }
      focus.focus({preventScroll:true});
      scrollCue();
    };
    function proxy(label,r,world,action,disabled) {
      var v=g.view, b=button('', function(event){
        if(event && event.detail > 0){
          var ownsGesture=pointerProxy===b;
          pointerProxy=null; pointerProxyId=null;
          if(!ownsGesture)return;
          var box=b.getBoundingClientRect();
          if(event.clientX<box.left || event.clientX>=box.right || event.clientY<box.top || event.clientY>=box.bottom)return;
          if(b.hasAttribute('data-repair-action')||b.hasAttribute('data-intercept-action')){action();return;}
          var bounds=g.canvas.getBoundingClientRect();
          var point=g.toWorld(event.clientX-bounds.left,event.clientY-bounds.top);
          if(b.hasAttribute('data-floor-site')||b.hasAttribute('data-pad-site')){action(point);return;}
          tap(point.x,point.y);
        }else action();
      },'guide-hit');
      b.setAttribute('aria-label',label); b.disabled=!!disabled;
      var x=r.hx===undefined?r.x:r.hx, y=r.hy===undefined?r.y:r.hy;
      var w=r.hw===undefined?r.w:r.hw, h=r.hh===undefined?r.h:r.hh;
      b.style.cssText='left:'+((x+(world?v.ox:0))*v.scale)+'px;top:'+((y+(world?v.oy:0))*v.scale)+'px;width:'+(w*v.scale)+'px;height:'+(h*v.scale)+'px';
      hits.appendChild(b);
    }
    function padControls(id) {
      var t=TOWER_TYPES[id],half=22/g.view.scale;
      MAP.pads.map(function(p,i){return {pad:p,index:i};}).sort(function(a,b){
        return a.pad.y-b.pad.y||a.pad.x-b.pad.x;
      }).forEach(function(site){
        var p=site.pad,quote=g._placementQuote(id,p);
        if(quote.why||!quote.pad||quote.x!==p.x||quote.y!==p.y)return;
        var where=(p.y<320?'upper ':p.y>540?'lower ':'middle ')+
          (p.x<150?'left':p.x>270?'right':'center');
        var label='Place '+t.name+' on stone pad '+(site.index+1)+', '+where+', for '+quote.price+' gold';
        proxy(label,{x:p.x-half,y:p.y-half,w:half*2,h:half*2},true,function(point){
          if(g._shelf()[g.shopPick]!==id||MAP.pads[site.index]!==p||g._buildDrag||page||g.menu)return;
          if(point&&g._nearestPad(point.x,point.y)!==site.index){
            tap(point.x,point.y);return;
          }
          Input.intent('padSite',p.x,p.y,{id:id,index:site.index,pad:p,price:quote.price});
        });
        hits.lastChild.setAttribute('data-pad-site',site.index);
      });
    }
    function syncScout(jam) {
      if (!scout) return;
      if (g.state !== 'playing') {
        if (g.state !== 'paused') {
          scoutSignature = '';
          if (scout.textContent) scout.textContent = '';
        }
        return;
      }
      if (page) return;
      var key = [g.mode, g.seed, g.levelIdx, g.trial || '', g.wave, g.waveActive,
        g.waveActive ? 0 : g.towers.length, jam].join('|');
      if (key === scoutSignature) return;
      scoutSignature = key;
      var intel = g._waveIntel();
      var text = g.waveActive
        ? 'Wave ' + intel.wave + ' underway. ' + intel.total + (intel.total === 1 ? ' raider' : ' raiders') + (intel.perSide ? ' per side.' : '.')
        : (g.wave > 0 ? 'Wave ' + g.wave + ' cleared. ' : '') + intel.announcement;
      if(jam) text+=' '+jam;
      if (text !== scout.textContent) scout.textContent = text;
      var report = !g.waveActive && hits.querySelector('[aria-label="Scout report"]');
      if (report && report.textContent !== intel.announcement) report.textContent = intel.announcement;
    }
    var priceKey;
    function updateBuildPrices() {
      priceKey=g.gold+'|'+g.towers.length;
      var shelf=g._shelf(), n=g.towers.filter(function(t){return g._sameSide(t.own,0);}).length;
      var open=g._openPad();
      hits.querySelectorAll('[data-build-index]').forEach(function(b){
        var t=TOWER_TYPES[shelf[Number(b.dataset.buildIndex)]], base=buildCost(t,false,n), pad=buildCost(t,true,n);
        var desc='Floor '+base+' gold. '+(open?'Stone pad '+pad+' gold. ':'No open pads. ');
        desc+=g.gold>=base?'You can afford it.':open && g.gold>=pad?'You can build on a pad.':'Need '+((open?pad:base)-g.gold)+' more.';
        if(b.hasAttribute('data-first-build'))desc+=' Suggested first build. Round pads cost 20% less.';
        if(b.getAttribute('aria-description')!==desc)b.setAttribute('aria-description',desc);
      });
    }
    var orderButton=null, orderTarget=null;
    function syncOrder(live) {
      var order=live && (live.intercept||live.repair), target=order && order.target;
      if(target===orderTarget && (!target || orderButton.isConnected))return;
      if(orderButton)orderButton.remove();
      orderButton=null; orderTarget=target;
      if(!target)return;
      var intercept=!!live.intercept, wave=g.wave;
      var label=intercept?'Intercept fleeing '+ENEMY_TYPES[target.type].name:
        'Send Wick to repair '+TOWER_TYPES[target.type].name;
      proxy(label,g._hudGeom().startRect,false,function(){
        Input.intent(intercept?'intercept':'repair',wave,0,target);
      });
      orderButton=hits.lastChild;
      orderButton.setAttribute(intercept?'data-intercept-action':'data-repair-action',String(intercept?target.id:target.tid));
      orderButton.setAttribute('aria-description',intercept?
        'Wick leaves his post and runs to one spot ahead of the thief to shake coins loose.':
        'Wick will stay aboard after the repair.');
    }
    api.sync = function (game) {
      if (!g || g !== game) return;
      var orderLive=null;
      if(!page && g.state==='playing' && g.waveActive && !g.menu && !g._buildDrag && g.shopPick<0 && !g.shopOpen &&
         (g.towers.some(function(t){return t.jamT>0 && !(t.own|0);}) ||
          g.enemies.some(function(e){return e.hp>0 && e.fleeing && e.stolen>0 && g._sameSide(e.ln,0);}))){
        var live=g._battleIntel();
        if(live.repair || live.key==='recover')orderLive=live;
      }
      syncScout(orderLive?orderLive.label+'. '+orderLive.detail:'');
      if (g.state==='paused' && !page) { api.open('pause'); return; }
      marker.hidden=!!page||!!g.menu||!!g._buildDrag||g.state!=='playing'||g.shopPick<0||!keyboardPoint;
      if (!marker.hidden) {
        var spot=g._placementQuote(g._shelf()[g.shopPick],keyboardPoint);
        marker.classList.toggle('blocked',!!spot.why);
        marker.style.left=((spot.x+g.view.ox)*g.view.scale)+'px';
        marker.style.top=((spot.y+g.view.oy)*g.view.scale)+'px';
        marker.textContent=spot.why||'Enter to build';
        marker.setAttribute('aria-label',spot.why||'Enter to build for '+spot.price+' gold.');
      }
      if (g.shopPick<0) keyboardPoint=null;
      if (firstBuild && (g.towers.length || g.waveActive ||
          (g.state!=='playing' && g.state!=='paused'))) firstBuild=false;
      launch.hidden=g.state!=='menu'||!!page||!!g._lbAsk;
      if(page==='audio'){
        var track = body.querySelector('[data-track-name]'), status = Sfx.trackStatus();
        if(track && track.textContent !== status) track.textContent = status;
      }
      if(page==='pause'){
        var warning=body.querySelector('[data-sound-warning]');
        if(warning && warning.hidden!==Sfx.soundSaved())warning.hidden=Sfx.soundSaved();
        var sound=body.querySelector('[data-pause-sound]');
        if(sound){var label=Sfx.isMuted()?'Sound: off':'Sound: on',pressed=String(!Sfx.isMuted());if(sound.textContent!==label)sound.textContent=label;if(sound.getAttribute('aria-pressed')!==pressed)sound.setAttribute('aria-pressed',pressed);}
      }
      if (page) return;
      var call=hits.querySelector('[data-call-wave]');
      if(call&&!g.waveActive){
        var clockText=g._waveClock().description;
        if(call.getAttribute('aria-description')!==clockText)call.setAttribute('aria-description',clockText);
      }
      var breathButton=hits.querySelector('[data-breath-action]');
      if(breathButton){var ability=g._breathStatus();if(breathButton.getAttribute('aria-label')!==ability.label)breathButton.setAttribute('aria-label',ability.label);
        if(breathButton.getAttribute('aria-disabled')!==String(!ability.canCast))breathButton.setAttribute('aria-disabled',String(!ability.canCast));}
      var introType=g._enemyIntroVisible()?g.infoCard.type:'';
      var key=[g.state,introType,firstBuild,g.view.cw,g.view.ch,g.view.safeT,g.view.safeB,g.shopPick,g.shopPage,g.shopOpen,!!g.mods.breathOff,g._shelf().join(','),g.menu?g._machineMenuSignature():'',!!g._lbAsk,Sfx.isMuted(),g.cavSlot,g.cavInspect,!!g.cavSaveError,g.trialPick,g.trialPage,g.state==='cavern'?g._cavernAction().label:'',Save.forgeSpent(),Save.data.marks,Save.data.stars.join(',')].join('|');
      if(g.state==='playing' && pointerProxy && hits.contains(pointerProxy) &&
         stableLayout===key && (!releasedAt || performance.now()-releasedAt<350) &&
         (pointerProxy.hasAttribute('data-machine-action') || pointerProxy.hasAttribute('data-cancel-placement') ||
           pointerProxy.hasAttribute('data-floor-site') || pointerProxy.hasAttribute('data-pad-site') ||
           pointerProxy.hasAttribute('data-pause-control')))return;
      stableLayout=key;
      var sites=g._floorSites();
      var padId=g.shopPick>=0&&!R3D.on&&!g._buildDrag&&!g.menu?g._shelf()[g.shopPick]:null;
      if(padId){
        var owned=0;
        for(var pi=0;pi<g.towers.length;pi++)if(g._sameSide(g.towers[pi].own,0))owned++;
        var padPrice=buildCost(TOWER_TYPES[padId],true,owned);
        key+='|pads:'+owned+':'+(g.gold>=padPrice);
        if(g.gold<padPrice)padId=null;
      }
      if(sites)key+='|floor:'+sites.map(function(a){return a.id+':'+a.x+':'+a.y+':'+a.price;}).join(',');
      key+='|'+g.waveActive+'|'+g.wave+'|'+(g.menu?g.gold:'');
      if (g.state==='won'||g.state==='lost') {
        if (g._savePrompt && g.resultLockT <= 0) {
          g._savePrompt = false;
          api.open('saveFailed');
          return;
        }
        var ls=Lb.status(); key += '|'+ls.pending+'|'+ls.sending+'|'+ls.outcome+'|'+!!g._lbRetryRect+'|'+!!g._lbOptRect;
        if (spokenResult!==g.result) { spokenResult=g.result; signature=''; }
        if (resultLocked!==(g.resultLockT>0)) {
          resultLocked=g.resultLockT>0;
          hits.querySelectorAll('[data-result-action]').forEach(function(b){b.disabled=resultLocked;});
        }
      }
      if (g.state==='menu' || g.state==='duel') {
        var friendsButton=hits.querySelector('[data-open-friends]');
        if (friendsButton) describeFriends(friendsButton);
      }
      if (g.state==='lost' && g.mode==='daily' && !Lb.configured()) key+='|'+dayNumber();
      if (signature===key) {
        syncOrder(orderLive);
        if(g.state==='playing'&&!g.menu&&priceKey!==g.gold+'|'+g.towers.length)updateBuildPrices();
        return;
      }
      signature=key;
      var focusedLabel=returnControl || (hits.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null);
      returnControl=null;
      var focusedMachine=hits.contains(document.activeElement)?document.activeElement.getAttribute('data-machine-action'):null;
      var focusedPager=hits.contains(document.activeElement)&&document.activeElement.hasAttribute('data-machine-pager');
      hits.replaceChildren();
      if (!launch.hidden) {var help=g._titleGeom().help,hs=g.view.scale;
        launch.style.cssText='left:'+((help.x+g.view.ox)*hs)+'px;top:'+((help.y+g.view.oy)*hs)+'px;width:'+(help.w*hs)+'px;height:'+(help.h*hs)+'px';}
      hits.removeAttribute('role'); hits.removeAttribute('aria-modal'); hits.removeAttribute('aria-describedby'); hits.setAttribute('aria-label','Game controls');
      if (g._lbAsk) {
        var A=lbAskGeom(g.view,g._lbAsk);
        hits.setAttribute('role','dialog'); hits.setAttribute('aria-modal','true');
        hits.setAttribute('aria-label','Daily Siege ladder. Post your waves to the public all-time ladder? '+LB_ASK_LINES.join(' '));
        [[A.yes,'Post my waves to the public ladder'],[A.no,'Don’t post. Play offline']].forEach(function(a){proxy(a[1],a[0],true,function(){tap(a[0].x+a[0].w/2,a[0].y+a[0].h/2);});});
        hits.lastChild.focus({preventScroll:true});return;
      }
      if (g.state==='playing' && g.menu) {
        var machine=g._machineMenuTower();
        hits.setAttribute('role','dialog'); hits.setAttribute('aria-modal','true');
        hits.setAttribute('aria-label',machine ? 'Manage '+TOWER_TYPES[machine.type].name+'. Base stats; battle continues.' : 'Machine controls');
        g._machineMenuActions().forEach(function(a){
          proxy(a.label,a.rect,true,function(){tap(a.rect.x+a.rect.w/2,a.rect.y+a.rect.h/2);},a.disabled);
          hits.lastChild.setAttribute('data-machine-action',a.id);
          if (/^preview[01]$/.test(a.id)) hits.lastChild.setAttribute('aria-pressed', String(Number(a.id.slice(-1)) === (g.menu.forkChoice === 1 ? 1 : 0)));
          if (/^aim[0-3]$/.test(a.id)) hits.lastChild.setAttribute('aria-pressed', String(Number(a.id.slice(-1)) === (machine.targeting | 0)));
        });
        if(machine){
          var progress=el('p','guide-scout','Level '+(machine.level+1)+' of 3. '+(machine.level===2?lvlRow(machine).name+'. Fully upgraded. MAX. This path is permanent.':(2-machine.level)+' upgrade'+(machine.level===0?'s':'')+' left to MAX.'));
          var reach=machineReach(TOWER_TYPES[machine.type],lvlRow(machine),g.mods);
          if(reach>0)progress.textContent+=' Current reach '+machineNumber(reach)+'.';
          if(machine.jamT>0)progress.textContent+=' Jammed. Machine stopped.'+(g.hero.manTid===machine.tid&&g.hero.manned?' Wick is clearing the jam.':' Send Wick here to clear the jam faster.');
          progress.id='machine-upgrade-status';hits.appendChild(progress);hits.setAttribute('aria-describedby',progress.id);
        }
        var same=focusedMachine&&Array.prototype.find.call(hits.children,function(b){return b.getAttribute('data-machine-action')===focusedMachine&&!b.disabled;});
        var first=hits.querySelector('button[data-machine-action="upgrade"]:not([disabled]),button[data-machine-action="preview0"],button[data-machine-action="aim0"],button[data-machine-action="keep"],button[data-machine-action="crew"]:not([disabled])');
        var next=same||first||hits.firstChild;
        if(next)next.focus({preventScroll:true});
        return;
      }
      if (g.state==='menu') {
        var T=g._titleGeom(),cp=g.campaignCheckpoint(),recommended=g._nextLevel();
        T.rows.forEach(function(r,i){
          var unlocked=Save.unlocked(i),name=cp&&cp.level===i?'Resume '+cp.name+' from wave '+cp.wave:MAPS[i].name;
          proxy(name,r,true,function(){tap(r.x+r.w/2,r.y+r.h/2);},!unlocked);
          var info=!unlocked?'Locked. Win '+MAPS[i-1].name+' to unlock.':cp&&cp.level===i?'Saved workshop. Continue from wave '+cp.wave+'.':(Save.data.stars[i]|0)>0?'Replay this keep. '+Save.data.stars[i]+' of 3 stars earned.':'Start keep '+(i+1)+'. 20 waves.';
          hits.lastChild.setAttribute('aria-description',info+(i===3?' Two entrances converge on one keep.':''));
          if(i===recommended)hits.lastChild.setAttribute('aria-current','step');
        });
        [[T.daily,'Daily Siege','Endless survival. A new shared challenge each day.'],
         [T.friends,'Play with friends','Play live, exchange score codes or take turns.'],
         [T.duel,'AI Duel','Defend the left keep against one of four computer rivals.']].forEach(function(a){
          proxy(a[1],a[0],true,function(){tap(a[0].x+a[0].w/2,a[0].y+a[0].h/2);});
          hits.lastChild.setAttribute('aria-description',a[2]);
          if(a[0]===T.friends){hits.lastChild.setAttribute('data-open-friends','');describeFriends(hits.lastChild);}
        });
        ['Forge upgrades','Challenge trials','Cavern cosmetics','Music & sound'].forEach(function(name,i){
          var r=T.pills[i];proxy(name,r,true,function(){tap(r.x+r.w/2,r.y+r.h/2);},i===1&&!Save.starsTotal());
          hits.lastChild.setAttribute('aria-description',i===0?(Save.forgeAvailable())+' stars available for upgrades.':i===1?Save.starsTotal()?'Special campaign challenges.':'Win a keep to unlock trials.':i===2?'Customize Wick, machines and your cavern. '+(Save.data.marks|0)+' Hoard Marks.':Sfx.mixLabel()+'. Adjust the music and sound effects.');
        });
        T.legal.forEach(function(r){
          var link=el('a','guide-hit');link.href=legalHref(r.key);link.setAttribute('aria-label',r.key==='privacy'?'Privacy policy':'Terms of use');
          link.style.cssText='left:'+((r.x+g.view.ox)*g.view.scale)+'px;top:'+((r.y+g.view.oy)*g.view.scale)+'px;width:'+(r.w*g.view.scale)+'px;height:'+(r.h*g.view.scale)+'px';
          link.addEventListener('click',function(event){event.preventDefault();openLegal(r.key);});hits.appendChild(link);
        });
      } else if (g.state==='playing') {
        var H=g._hudGeom();
        [['Pause',H.pause],['Toggle game speed',H.spd]].forEach(function(a){proxy(a[0],{x:a[1],y:H.btnY,w:H.buttonW,h:H.buttonH},false,function(){tap(a[1]+H.buttonW/2-g.view.ox,H.btnY+H.buttonH/2-g.view.oy);});if(a[1]===H.pause)hits.lastChild.setAttribute('data-pause-control','');});
        if(!g.menu){
          if(introType){
            var tip=H.introCard;
            proxy('Dismiss '+ENEMY_TYPES[introType].name+' tip',tip,false,function(){
              tap(tip.x+tip.w/2-g.view.ox,tip.y+tip.h/2-g.view.oy);
            });
            hits.lastChild.setAttribute('aria-description',ENEMY_CARDS[introType].slice(1).join(' '));
          }
          if(!g.waveActive&&g.shopPick<0){var report=el('p','guide-scout',g._waveIntel().announcement);report.setAttribute('role','note');report.setAttribute('aria-label','Scout report');hits.appendChild(report);}
          H.chips.forEach(function(r){var t=TOWER_TYPES[r.id];
            proxy(r.locked?'Locked: '+t.name+'. Earn '+unlockStars(r.stars)+' to unlock.':'Build '+t.name,
                  r,false,function(){tap(r.x+r.w/2-g.view.ox,r.y+r.h/2-g.view.oy);});
            if(!r.locked){
              hits.lastChild.setAttribute('data-build-index',r.index);
              hits.lastChild.setAttribute('aria-pressed',String(g.shopPick===r.index));
              if(firstBuild && g.shopPick<0 && r.id==='ballista')hits.lastChild.setAttribute('data-first-build','');
            }
          });
          updateBuildPrices();
          if(H.pager){
            var direction=H.shopPage?'Back to previous machines':'Next machines';
            proxy(direction+'. Page '+(H.shopPage+1)+' of '+H.shopPages,H.pager,false,function(){Input.intent('shop');});
            hits.lastChild.setAttribute('data-machine-pager','');
          }
          if(g.shopPick>=0){
            if(sites)sites.forEach(function(a){
              var half=22/g.view.scale;
              var label='Place '+TOWER_TYPES[a.id].name+' on the lower '+(a.x<WORLD_W/2?'left':'right')+' floor for '+a.price+' gold';
              proxy(label,{x:a.x-half,y:a.y-half,w:2*half,h:2*half},true,function(point){
                var at=point||a;
                Input.intent('floorSite',at.x,at.y,a);
              });
              hits.lastChild.setAttribute('data-floor-site','');
            });
            if(padId)padControls(padId);
            proxy('Cancel placement',H.buildCancel,false,function(){g.shopPick=-1;g.placeHint=null;signature='';});
            hits.lastChild.setAttribute('data-cancel-placement','');
          }
        }
        if (!g.menu && g.shopPick<0 && !g.shopOpen) {
          if (!g.waveActive) {
            proxy('Scout wave '+(g.wave+1),H.breathRect,false,function(){
              if(!page&&g.state==='playing'&&!g.waveActive&&!g.menu&&g.shopPick<0)api.open('forecast');
            });
            hits.lastChild.setAttribute('aria-description','Pause to see the incoming raiders and how to counter them.');
            hits.lastChild.setAttribute('aria-haspopup','dialog');
            proxy('Call next wave',H.startRect,false,function(){Input.intent('wave');});
            hits.lastChild.setAttribute('data-call-wave','');
            hits.lastChild.setAttribute('aria-description',g._waveClock().description);
          } else if (!g.mods.breathOff){var ability=g._breathStatus();proxy(ability.label,H.breathRect,false,function(){Input.intent('breath');});
            hits.lastChild.setAttribute('data-breath-action','cast');hits.lastChild.setAttribute('aria-disabled',String(!ability.canCast));}
        }
      } else if (g.state==='won'||g.state==='lost') {
        var rr2 = g.result || {};
        var said = [rr2.rival ? (rr2.won ? ((rr2.margin|0)===0 ? 'Dead even.' : 'Duel won.') : 'Duel lost.')
                              : (rr2.won ? 'Hoard held.' : 'Hoard lost.')];
        if (campaignFinale(g, rr2)) said[0]='All four keeps held. Campaign complete. ' + Save.starsTotal() + ' of ' + (3*CAMPAIGN_MAPS) + ' stars.';
        if (g.mode==='daily') said[0]='Siege ended. Waves survived ' + (rr2.wave|0) + '.';
        var keepSummary=resultLocation(g,rr2);
        if(keepSummary)said.push(keepSummary.name+'. '+keepSummary.progress+'.');
        if (rr2.rival) {
          said.push('You ' + (rr2.hoard|0) + ', ' + rr2.rival + ' ' + Math.max(0, rr2.rivalHoard|0) + '.');
          if (duelMargin(rr2)) said.push(duelMargin(rr2)+'.');
        }
        else if (rr2.won) said.push((rr2.stars|0) + ' of 3 stars.');
        if (rr2.trial) said.push('Trial: ' + rr2.trial + '.');
        if ((rr2.marks|0) > 0) said.push((rr2.marks|0) + ' hoard marks earned.');
        said.push('Treasure kept ' + (rr2.hoard|0) + ' of ' + CFG.startHoard + '.');
        said.push('Coins carried off ' + (rr2.lost|0) + '.');
        if ((rr2.inSacks|0) > 0) said.push((rr2.inSacks|0) + ' more still in raiders\u2019 sacks' + ((rr2.hoard|0) <= 0 ? ' when the hoard ran dry.' : '.'));
        said.push('Raiders slain ' + (rr2.kills|0) + '.');
        if (rr2.toll > 0) said.push('Wick shook loose ' + (rr2.toll|0) + '.');
        (rr2.leaks||[]).slice(0,3).forEach(function(lk){
          var cd2=ENEMY_CARDS[lk.type];
          said.push((cd2?cd2[0]:lk.type) + ' took ' + lk.coins + ', from wave ' + lk.wave + '.');
        });
        said.push(resultStory(g,rr2).join(' '));
        var outcome=el('p','guide-scout guide-result-say',said.join(' '));
        outcome.setAttribute('aria-live','polite');
        outcome.setAttribute('aria-atomic','true');
        hits.appendChild(outcome);
        if (g.mode==='daily' && Lb.on()) {
          var statusNote=el('p','guide-scout',g._leaderboardStatusText());
          statusNote.setAttribute('role','status'); hits.appendChild(statusNote);
          var retry=Lb.status().pending?g._lbRetryRect:null;
          if(retry)proxy('Retry queued score',retry,true,function(){g._retryLeaderboard();},Lb.status().sending);
        }
        var opt=g._lbOptRect;
        if(opt)proxy(Lb.on()?'Stop posting scores':'Join the public all-time ladder',opt,true,function(){tap(opt.x+opt.w/2,opt.y+opt.h/2);});
        var RG=resultGeom(g);
        if(RG.primary){
          proxy(RG.primary.label.charAt(0)+RG.primary.label.slice(1).toLowerCase(),RG.primary,true,
                function(){tap(RG.primary.x+RG.primary.w/2,RG.primary.y+RG.primary.h/2);},resultLocked);
          hits.lastChild.setAttribute('data-result-action','primary');
          if(RG.primary.detail)hits.lastChild.setAttribute('aria-description',RG.primary.detail);
        }
        proxy('Return to title',RG.back,true,function(){tap(RG.back.x+RG.back.w/2,RG.back.y+RG.back.h/2);},resultLocked);
        hits.lastChild.setAttribute('data-result-action','title');
      } else if (g._ownsViewport()) {
        var G=g.state==='forge'?forgeGeom(g.view):g.state==='trials'?trialGeom(g.view,g.trialPage):g.state==='cavern'?cavernRoomGeom(g.view,g.cavSlot):duelGeom(g.view);
        if(g.state==='duel'){
          proxy('Play with friends',G.friends,true,function(){tap(G.friends.x+G.friends.w/2,G.friends.y+G.friends.h/2);});
          hits.lastChild.setAttribute('data-open-friends','');describeFriends(hits.lastChild);
        }
        if(g.state==='duel') RIVALS.forEach(function(r,i){
          var row={x:G.x,y:G.top+i*G.pitch,w:G.w,h:G.h}, record=Save.data.duels[r.id];
          proxy('Challenge '+r.name,row,true,function(){tap(row.x+row.w/2,row.y+row.h/2);},!rivalReady(i));
          hits.lastChild.setAttribute('aria-description',r.rank+'. Difficulty '+r.pips+' of 3. '+r.blurb+
            (record && record.w?' Rematch. Best margin '+record.m+'.':' First win earns '+MARK_AWARDS.rivalFirst+' marks.')+' Ties go to Wick.');
        });
        if(g.state==='forge'){
          G.rows.forEach(function(r,i){
            var n=FORGE_NODES[i],rank=Save.data.forge[n.id]|0;
            proxy('Upgrade '+n.name,r.band,true,function(){tap(r.band.hx+r.band.hw/2,r.band.hy+r.band.hh/2);},!Save.forgeAvailable()||rank>=n.ranks);
            hits.lastChild.setAttribute('aria-description',n.desc.replace('->','to').replace(' / ',' per ')+'. Rank '+rank+' of '+n.ranks+'. '+
              (rank>=n.ranks?'Maximum rank.':Save.forgeAvailable()?'Costs one star.':'No stars available.'));
          });
          proxy('Reset Forge upgrades',G.respec,true,function(){tap(G.respec.x+G.respec.w/2,G.respec.y+G.respec.h/2);},!Save.forgeSpent());
          hits.lastChild.setAttribute('aria-description','Review the free refund before resetting.');
        }
        if(g.state==='trials'){
          var selected=g._trialLevel(),held=Save.data.stars[selected]>0;
          G.levels.forEach(function(c,lv){proxy('Select '+MAPS[lv].name+' trials',c,true,function(){tap(c.x+c.w/2,c.y+c.h/2);});hits.lastChild.setAttribute('aria-pressed',String(lv===selected));hits.lastChild.setAttribute('aria-description',Save.data.stars[lv]>0?'Trials unlocked.':'Locked. Win '+MAPS[lv].name+' in campaign first.');});
          G.rows.forEach(function(row){var k=TRIAL_ORDER[row.index];proxy(TRIALS[k].name+' in '+MAPS[selected].name,row,true,function(){tap(row.x+row.w/2,row.y+row.h/2);},!held);hits.lastChild.setAttribute('aria-description',TRIALS[k].pitch+' '+(held?(Save.data.trials[selected]&&Save.data.trials[selected][k]?'Already cleared. Replay earns no additional marks.':'First clear earns '+MARK_AWARDS.trialBadge+' marks.'):'Win this keep in campaign first.'));});
          if(G.prev)proxy('Previous trials',G.prev,true,function(){tap(G.prev.x+G.prev.w/2,G.prev.y+G.prev.h/2);},G.page===0);
          if(G.next)proxy('Next trials',G.next,true,function(){tap(G.next.x+G.next.w/2,G.next.y+G.next.h/2);},G.page===G.pages-1);
        }
        if(g.state==='cavern'){
          var walletStatus=el('p','guide-scout',g.cavSaveError?'Couldn’t save. Check storage and try again.':(Save.data.marks|0)+' Hoard Marks. Earn marks by playing. No in-app purchases.');
          walletStatus.setAttribute('role','status');hits.appendChild(walletStatus);
          G.tabs.forEach(function(r,i){
            proxy(SLOTS[i].name+' cosmetics',r,true,function(){tap(r.x+r.w/2,r.y+r.h/2);});
            hits.lastChild.setAttribute('aria-pressed',String((g.cavSlot|0)===i));
            hits.lastChild.setAttribute('aria-description',CAVERN_CAPTIONS[SLOTS[i].id]+'. No stat changes.');
          });
          var slot=SLOTS[g.cavSlot|0]||SLOTS[0];
          slot.items.forEach(function(it,i){
            var r=G.cards[i];if(!r)return;
            proxy('Preview '+it.name,r,true,function(){tap(r.x+r.w/2,r.y+r.h/2);});
            hits.lastChild.setAttribute('aria-pressed',String(it.id===g._cavernSelection().id));
            hits.lastChild.setAttribute('aria-description',Save.equipped(slot.id).id===it.id?'Equipped.':Save.owns(slot.id,it.id)?'Owned.':it.price+' marks.');
          });
          var ca=g._cavernAction(),cr=G.action;proxy(ca.label,cr,true,function(){tap(cr.x+cr.w/2,cr.y+cr.h/2);},ca.disabled);
          proxy('Earn Hoard Marks',G.rewards,true,function(){tap(G.rewards.x+G.rewards.w/2,G.rewards.y+G.rewards.h/2);});
        }
        proxy('Back to title',G.back,true,function(){tap(G.back.x+G.back.w/2,G.back.y+G.back.h/2);});
      }
      syncOrder(orderLive);
      if(focusedLabel){var match=focusedPager?hits.querySelector('[data-machine-pager]'):
        Array.prototype.find.call(hits.children,function(n){return n.getAttribute('aria-label')===focusedLabel;});
        if(match)match.focus({preventScroll:true});else g.canvas.focus({preventScroll:true});}
    };
    api.init = function (game) {
      g=game; root=document.getElementById('player-ui'); if(!root)return;
      hits=root.querySelector('.guide-hits'); launch=root.querySelector('.guide-launch');
      marker=root.querySelector('.guide-placement');
      scout=root.querySelector('.guide-scout');
      modal=root.querySelector('.guide-modal'); body=root.querySelector('.guide-body');
      title=root.querySelector('#guide-title'); close=root.querySelector('.guide-close'); nav=root.querySelector('.guide-tabs');
      launch.addEventListener('click',function(){api.open('guide');}); close.addEventListener('click',dismiss);
      bindBackdrop(modal,function(){
        if(page && page!=='briefing' && page!=='saveFailed')dismiss();
      });
      body.addEventListener('scroll',scrollCue,{passive:true});
      body.addEventListener('toggle',scrollCue,true);
      if(window.ResizeObserver)new ResizeObserver(scrollCue).observe(body);
      function releasePress(){
        if(pointerProxy)pointerProxy.classList.remove('is-held');
      }
      function cancelDrag() {
        releasePress();
        g._buildPointer=g._buildDrag=null;
        pointerProxy=null; pointerProxyId=null;
      }
      var lastPress=null, blockClick=false;
      function repeatedExit(e){
        var now=performance.now(),prev=lastPress;
        var friend=Friends.visible() ? root.querySelector('.friend-panel') : null;
        var target=e.target, hit=target.closest && target.closest('.guide-hit');
        if(prev && now-prev.at<290 && Math.hypot(e.clientX-prev.x,e.clientY-prev.y)<20){
          if((prev.menu && !g.menu) || (prev.cancel && g.shopPick<0) ||
             (prev.page && !page) ||
             (page && prev.page!==page && (onBackdrop(modal,e) || page==='leave' || page==='restart')))return true;
          if(prev.friend!==friend && (prev.friend || prev.openFriends)){
            if(!friend || onBackdrop(friend.parentElement,e) ||
               target.closest('[data-confirm-tap]'))return true;
          }
        }
        lastPress={at:now,x:e.clientX,y:e.clientY,menu:!!g.menu,page:page,friend:friend,
          cancel:hit && hit.hasAttribute('data-cancel-placement'),
          openFriends:hit && hit.hasAttribute('data-open-friends')};
        return false;
      }
      window.addEventListener('click',function(event){
        if(blockClick && event.detail>0){
          blockClick=false;
          event.stopImmediatePropagation();event.preventDefault();
        }
      },true);
      window.addEventListener('pointerdown',function(event){
        blockClick=event.isPrimary && event.button===0 && repeatedExit(event);
        if(blockClick){
          cancelDrag();
          event.stopImmediatePropagation();event.preventDefault();return;
        }
        releasedAt=0;
        if(g._buildPointer){
          cancelDrag();
          event.preventDefault(); event.stopPropagation();
          return;
        }
        releasePress();
        pointerProxy=event.isPrimary&&event.target&&event.target.closest?event.target.closest('.guide-hit'):null;
        if(pointerProxy&&!pointerProxy.disabled)pointerProxy.classList.add('is-held');
        pointerProxyId=event.pointerId;
        root.classList.remove('keyboard-controls');
        if(g.state==='playing' && !page && !g.menu && !R3D.on && event.isPrimary && event.button===0 &&
           pointerProxy && pointerProxy.hasAttribute('data-build-index')){
          var id=g._shelf()[Number(pointerProxy.dataset.buildIndex)];
          if(id)g._buildPointer={pointer:event.pointerId, machine:id, startY:event.clientY};
        }
      },true);
      function trackBuild(event){
        var d=g._buildPointer;
        if(!d || event.pointerId!==d.pointer)return;
        if(g.state!=='playing'||g.menu||page){cancelDrag();return;}
        var bounds=g.canvas.getBoundingClientRect();
        var pt=g.toWorld(event.clientX-bounds.left,event.clientY-bounds.top);
        if(!g._buildDrag){
          if(d.startY-event.clientY<20 || pt.y+g.view.oy>=g._hudGeom().commandRow.y)return;
          if(event.type==='pointermove' && root.setPointerCapture) {
            try{root.setPointerCapture(d.pointer);}catch(_){cancelDrag();return;}
          }
          g._buildDrag=d;
          releasePress();pointerProxy=null; pointerProxyId=null;
        }
        d.x=pt.x; d.y=pt.y;
      }
      window.addEventListener('pointermove',function(event){
        trackBuild(event);
        if(pointerProxy && event.pointerId===pointerProxyId && event.buttons){
          var r=pointerProxy.getBoundingClientRect();
          if(event.clientX<r.left || event.clientX>=r.right || event.clientY<r.top || event.clientY>=r.bottom)releasePress();
        }
      },true);
      window.addEventListener('pointerup',function(event){
        if(pointerProxyId===event.pointerId){releasePress();releasedAt=performance.now();}
        var d=g._buildPointer;
        if(!d||event.pointerId!==d.pointer)return;
        trackBuild(event);
        if(!g._buildPointer)return;
        var G=g._hudGeom();
        if(g._buildDrag){
          var a=g._buildOffer(d,G);
          if(a && !a.why)Input.intent('drop',d.x,d.y,d.machine);
        }else{
          var bounds=g.canvas.getBoundingClientRect(), v=g.view;
          var x=(event.clientX-bounds.left)/v.scale, y=(event.clientY-bounds.top)/v.scale;
          for(var i=0;i<G.chips.length;i++){
            var c=G.chips[i];
            if(!c.locked && c.id===d.machine && x>=c.x && x<=c.x+c.w && y>=c.y && y<=c.y+c.h){
              Input.intent('build',c.index);break;
            }
          }
        }
        cancelDrag();
      },true);
      window.addEventListener('pointercancel',function(event){
        if(event.pointerId===pointerProxyId || g._buildPointer && event.pointerId===g._buildPointer.pointer)cancelDrag();
      },true);
      root.addEventListener('lostpointercapture',function(event){
        if(event.target===root && g._buildDrag && event.pointerId===g._buildDrag.pointer)cancelDrag();
      });
      window.addEventListener('blur',cancelDrag);
      window.addEventListener('keydown',function(e){
        if(Friends.visible())return;
        if(g._buildPointer){
          cancelDrag();
          if(e.key==='Escape'){e.preventDefault();return;}
        }
        if(e.altKey||e.ctrlKey||e.metaKey)return;
        root.classList.add('keyboard-controls');
        var k=e.key.toLowerCase();
        if(page) {
          if(k==='m'&&page==='pause'&&!e.repeat){e.preventDefault();Sfx.unlock();Sfx.toggle();return;}
          if(k==='escape'||(k==='p'&&page==='pause')){e.preventDefault();if(!e.repeat)dismiss();}
          if(k==='tab') {
            var focus=Array.prototype.filter.call(modal.querySelectorAll('button,summary,input'),function(n){return !n.disabled&&n.getClientRects().length;});
            var first=focus[0],last=focus[focus.length-1];
            if(!modal.contains(document.activeElement)){e.preventDefault();(e.shiftKey?last:first).focus();}
            else if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
            else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
          }
          return;
        }
        if(k==='enter'&&e.target.tagName==='BUTTON'&&(e.target.hasAttribute('data-machine-pager')||e.target.hasAttribute('data-floor-site')||e.target.hasAttribute('data-pad-site')))return;
        if(k==='enter'&&keyboardPoint&&g.state==='playing'&&!g.menu&&g.shopPick>=0){
          e.preventDefault();tap(keyboardPoint.x,keyboardPoint.y);return;
        }
        if(e.target.tagName==='BUTTON'&&(k===' '||k==='enter'))return;
        if(e.repeat)return;
        if(g._lbAsk){
          if(k==='escape'){e.preventDefault();g._lbAsk=null;signature='';g.canvas.focus();}
          else if(k==='tab'){
            var f=hits.firstChild,l=hits.lastChild;
            if(!hits.contains(document.activeElement)){e.preventDefault();(e.shiftKey?l:f).focus();}
            else if(e.shiftKey&&document.activeElement===f){e.preventDefault();l.focus();}
            else if(!e.shiftKey&&document.activeElement===l){e.preventDefault();f.focus();}
          }
          return;
        }
        if(g.state==='playing'&&g.menu){
          if(k==='escape'){e.preventDefault();g._machineMenuBack();signature='';if(!g.menu)g.canvas.focus({preventScroll:true});}
          else if(k==='p'){e.preventDefault();g.setPaused(true);}
          else if(k==='h'){e.preventDefault();api.open('guide');}
          else if(k==='tab'){
            var controls=hits.querySelectorAll('button:not([disabled])'), firstControl=controls[0],lastControl=controls[controls.length-1];
            if(firstControl){
              if(!hits.contains(document.activeElement)){e.preventDefault();(e.shiftKey?lastControl:firstControl).focus();}
              else if(e.shiftKey&&document.activeElement===firstControl){e.preventDefault();lastControl.focus();}
              else if(!e.shiftKey&&document.activeElement===lastControl){e.preventDefault();firstControl.focus();}
            }
          }
          return;
        }
        if(k==='h'){e.preventDefault();api.open('guide');return;}
        if(k==='m'){e.preventDefault();Sfx.unlock();Sfx.toggle();return;}
        if(k==='escape'||k==='p'){
          e.preventDefault();
          if(g.state==='playing'){if(k==='escape'&&(g.menu||g.shopPick>=0||g.shopOpen)){g.menu=null;g.shopPick=-1;g.shopOpen=false;}else g.setPaused(true);}
          else if(g._ownsViewport()&&g.state!=='menu')g.state='menu';
          return;
        }
        if(g.state!=='playing')return;
        var H=g._hudGeom(), x,y;
        if((k===' '||k==='b')&&!g.menu){g.shopPick=-1;g.shopOpen=false;e.preventDefault();Sfx.unlock();Input.intent(k===' '?'wave':'breath');return;}
        else if(/^[1-8]$/.test(k)&&!g.menu){var i=Number(k)-1;if(i>=g._shelf().length)return;e.preventDefault();Input.intent('build',i,0);return;}
        else {
          var move={arrowleft:[-48,0],a:[-48,0],arrowright:[48,0],d:[48,0],arrowup:[0,-48],w:[0,-48],arrowdown:[0,48],s:[0,48]}[k];
          if(!move||g.menu)return;
          if(g.shopPick>=0){
            if(!keyboardPoint){
              var near=MAP.pads.filter(function(p){return g._placeCheck(p.x,p.y,0).ok;});
              near.sort(function(a,b){return Math.hypot(a.x-g.hero.x,a.y-g.hero.y)-Math.hypot(b.x-g.hero.x,b.y-g.hero.y);});
              keyboardPoint=near.length?{x:near[0].x,y:near[0].y}:{x:g.hero.x,y:g.hero.y};
            }else{
              keyboardPoint.x=clamp(keyboardPoint.x+move[0]/3,FLOOR.left,FLOOR.right);
              keyboardPoint.y=clamp(keyboardPoint.y+move[1]/3,FLOOR.top,FLOOR.bottom);
            }
            e.preventDefault();g.canvas.focus({preventScroll:true});signature='';return;
          }
          e.preventDefault();Sfx.unlock();Input.intent('move',g.hero.x+move[0],g.hero.y+move[1]);return;
        }
        e.preventDefault(); Sfx.unlock();tap(x-g.view.ox,y-g.view.oy);
      });
      api.sync(g);
    };
    return api;
  })();

  var _dev = /[?&]dev=1/.test(location.search);
  var canvas = document.getElementById('game-canvas');
  var game = null;

  window.__game = { pause: function (v) {
    if (!game) return false;
    game.setPaused(v);
    return game.state === 'paused';
  } };

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && game) game.setPaused(true);
  });
  window.addEventListener('blur', function () {
    if (document.hidden && game) game.setPaused(true);
  });
  window.addEventListener('pagehide', function () {
    if (game) game.setPaused(true);
  });

  var bootDev = function () {};

  var BOOT_ART_SHARE = 0.3;
  function bootFill(frac, creep) {
    var fill = document.getElementById('boot-fill');
    if (!fill) return;
    if (creep) getComputedStyle(fill).transform;
    fill.style.transition = creep && !RM ? 'transform 1.4s cubic-bezier(.2,.7,.3,1)' : '';
    fill.style.transform = 'scaleX(' + frac + ')';
  }
  function afterFirstPaint(fn) {
    var ran = false;
    function go() { if (!ran) { ran = true; setTimeout(fn, 0); } }
    try { requestAnimationFrame(go); } catch (e) {}
    setTimeout(go, Math.max(0, 800 - performance.now()));
  }
  ART.load(
    function (frac) { bootFill(frac * BOOT_ART_SHARE); },
    function (loaded, total) {
      bootFill(0.92, true);
      afterFirstPaint(function () {
        enemyMotionPrewarm();
        game = new Game(canvas);
        paintedFireRig(ART.images.torch,'torch');
        paintedFireRig(ART.images.keep,'keep');
        paintedFireRig(ART.images.bg,'cavern');
        paintedFireRig(game._finishPlate(ART.images.t_brazier,0),'brazier');
        window.addEventListener('resize', function () { game.resize(); });
        var boot = document.getElementById('boot');
        if (boot) {
          bootFill(1);
          boot.classList.add('gone');
          setTimeout(function () { if (boot.parentNode) boot.parentNode.removeChild(boot); }, 450);
        }
        if (loaded < total) {
          try { console.warn('hoardling: booted with ' + (total - loaded) + '/' + total +
                             ' assets missing: ' + Object.keys(ART.missing).join(', ')); } catch (e) {}
        }
        PlayerGuide.init(game);
        Friends.init();
        bootDev();
      });
    });

  

})();
