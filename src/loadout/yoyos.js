// Projectile.AI_099_2 with one primary yoyo, level aim and clear sight.
// The origin is the target center. Timers use projectile updates unless noted.
function yoyoContacts(profile, size, launch, meleeSpeed) {
  const { updates, cooldown, attack, radius = 8 } = profile;
  const distance = 128, half = size / 2;
  const speed = profile.speed / updates * 4 / (1 + 3 / meleeSpeed);
  const inertia = Math.max(1.01, 14 - speed / 2);
  const cycle = attack === 'OblivionYoyo' || attack === 'BurningRevelationYoyo';
  const warmup = cycle ? 0 : 60 * updates;
  let end = cycle ? Infinity : warmup + 300 * updates;
  let x = -distance, velocity = launch, ready = 0, hits = 0, contacts = 0;
  let charge = 0, dash = 0, grace = 0, firing = 0, orbReady = 0;
  let seed = 777;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const touches = (dx, dy, r) => Math.abs(Math.floor(dx)) < half + r && Math.abs(Math.floor(dy)) < half + r;
  const parts = new Map();
  function add(label, count, share, options = {}) {
    if (!count) return;
    const key = label + '/' + share;
    if (!parts.has(key)) parts.set(key, { label, count:0, share, ...options });
    parts.get(key).count += count;
  }

  // Attribute delayed contacts to shots launched inside the sample. For the
  // five MagnetSphereHitscan attacks, the timer must exceed the AI threshold.
  function magnetShot(t) {
    const start = x + velocity * 4;
    switch (attack) {
      case 'AirSpinnerYoyo':
        if (t % 61 === 0) add('Feathers', 1, .25);
        break;
      case 'GodsGambitYoyo':
        if (t % 31 === 0) add('Slime streams', 1, .75);
        break;
      case 'ShimmersparkYoyo':
        if (t % 121 === 0) add('Hallow stars', 1, 1);
        break;
      case 'AortaYoyo': {
        if (t % 181) break;
        let pos = start, v = -Math.sign(start) * 6;
        for (let age = 0; age < 150; age++) {
          if (age > 30) v = (20 * v - Math.sign(pos) * 6) / 21;
          pos += v;
          if (age > 30 && touches(pos, 0, 2)) {
            add('Blood shots', 1, .25);
            break;
          }
        }
        break;
      }
      case 'YinYoyo':
        if (t % 145) break;
        // Light reverses immediately, dark on update 30. Each can hit three times.
        for (const first of [1, 30]) {
          let pos = start, v = -Math.sign(start) * 10, next = 0, left = 3;
          for (let age = 1; age <= 120 && left; age++) {
            if ((age - first) % 30 === 0) v *= -1;
            pos += v;
            if (age < next || !touches(pos, 0, 5)) continue;
            add('Light and dark shots', .5, .5);
            next = age + 30;
            left--;
          }
        }
    }
  }

  // Normal bee, AI style 36. Average the spawn roll and Player.beeDamage.
  // A bee can return for a second hit after ten ticks of shared immunity.
  function bee() {
    let pos = x, v = Math.sign(x) * .25, next = 0, left = 2;
    for (let age = 1; age <= 600 && left; age++) {
      const goal = age > 30 ? -Math.sign(pos) * 6 : Math.sign(v) * 6;
      const step = Math.sign(goal - v) * .1;
      v += step;
      if (v * goal < 0) v += 2 * step;
      pos += v;
      if (age < next || !touches(pos, 0, 4)) continue;
      add('Bee hits', 1/3, .5, { bonus:.5 });
      next = age + 40;
      left--;
    }
  }

  // Riptide's eight stream directions repeat every two seconds. Streams
  // share the owner's immunity timer with the primary yoyo.
  const streams = [], clouds = [];
  let ownerReady = 0, cloudReady = 0;
  function water(t) {
    if (t % 15 === 0) {
      const [vx, vy, ax, ay] = [
        [0,-10,1.2,.2], [5,-5,.7,.7], [10,0,.2,1.2], [5,5,-.7,.7],
        [0,10,-1.2,-.2], [-5,5,-.7,-.7], [-10,0,-.2,-1.2], [-10,-10,.7,-.7]
      ][(t / 15 - 1) % 8];
      streams.push({ x, y:0, vx, vy, ax, ay, left:2, end:t+90 });
    }
    for (const p of streams) {
      if (t >= p.end || !p.left) continue;
      p.x += p.vx += p.ax;
      p.y += p.vy += p.ay;
      if (t < ownerReady || !touches(p.x, p.y, 3)) continue;
      if (t > warmup) add('Water streams', 1, 1);
      if (p.left > 1) ownerReady = t + 10;
      p.left--;
    }
  }

  function spores(t) {
    if (t % 20 === 0) {
      const angle = random() * 2 * Math.PI;
      clouds.push({ x, y:0, vx:velocity * (.15 + random() * .2) + Math.cos(angle),
        vy:Math.sin(angle), age:0 });
    }
    if (t % updates) return;
    for (const p of clouds) {
      if (++p.age >= 95) continue;
      p.x += p.vx *= .98;
      p.y += p.vy *= .98;
      // CalamityProjectileSets.SharedIDStaticIFrames maps all three types to 567.
      if (t < cloudReady || !touches(p.x, p.y, 16)) continue;
      if (t > warmup) add('Spore clouds', 1, .75);
      cloudReady = t + 10 * updates;
    }
  }

  function radialShots(count, angle, { offset = 0, speed, lifetime, decay, delay = 0, turn = 0, r, ry = r }) {
    let landed = 0;
    for (let i = 0; i < count; i++) {
      const a = angle + i * 2 * Math.PI / count;
      let px = x + offset * Math.cos(a), py = offset * Math.sin(a);
      const dir = a + turn;
      let v = speed;
      for (let age = 0; age < lifetime; age++) {
        if (age >= delay) v *= decay;
        px += v * Math.cos(dir);
        py += v * Math.sin(dir);
        if (Math.abs(Math.floor(px)) >= half + r || Math.abs(Math.floor(py)) >= half + ry) continue;
        landed++;
        break;
      }
    }
    return landed;
  }

  function homingFire() {
    const angle = random() * 2 * Math.PI;
    let px = x, py = 0, vx = 2 * Math.cos(angle), vy = 2 * Math.sin(angle);
    for (let age = 1; age <= 240; age++) {
      const d = Math.hypot(px, py);
      if (age >= 100 && d > 0 && d <= 300 + size) {
        vx = (20 * vx - 2.5 * px/d) / 21;
        vy = (20 * vy - 2.5 * py/d) / 21;
      }
      px += vx;
      py += vy;
      if (age < 45 || !touches(px, py, 4)) continue;
      add('Homing fire', 1, .85);
      break;
    }
  }

  function cosmicOrb() {
    // Sample a direction and launch speed every update, weighting each by
    // its spawn probability. CosmicOrb fades out on update 56.
    const angle = .8 * (random() - .5), v = velocity * (.2 + random() * .35);
    let px = x, py = 0, vx = v * Math.cos(angle), vy = v * Math.sin(angle), next = 0;
    for (let age = 1; age <= 55; age++) {
      if (px * px + py * py < 500 * 500) add('Orb strikes', 1 / 72, .8, { parent:.5, penetration:100 });
      px += vx *= .985;
      py += vy *= .985;
      if (age < next || !touches(px, py, 7)) continue;
      add('Cosmic orbs', 1 / 3, .5);
      next = age + 10;
    }
  }

  function holyStar(angle) {
    let px = x, py = 0, vx = 10 * Math.cos(angle), vy = 10 * Math.sin(angle);
    let scale = .5;
    for (let age = 0; age < 400; age++) {
      const d = Math.hypot(px, py);
      if (age > 20 && d) {
        if (Math.hypot(vx, vy) < 12) {
          vx = vx * .975 - .5 * px / d;
          vy = vy * .975 - .5 * py / d;
        } else {
          vx *= .95;
          vy *= .95;
        }
      }
      if (scale < 1.15) scale += .004;
      if (Math.hypot(vx, vy) < 16) {
        vx *= 1.01;
        vy *= 1.01;
      }
      px += vx;
      py += vy;
      if (age < 15 || Math.hypot(Math.max(0, Math.abs(px)-half), Math.max(0, Math.abs(py)-half)) > 50) continue;
      add('Holy stars', 1, scale, { parent:.24 });
      if (scale >= 1.15) add('Star explosions', 1, 1.2, { parent:.24, penetration:30 });
      break;
    }
  }

  function steer() {
    if (Math.abs(velocity) > speed) velocity *= .98;
    const delta = -x;
    if (Math.abs(delta) > 5 + speed / 2) {
      const goal = Math.sign(delta) * Math.min(Math.abs(delta) / 2, speed);
      velocity += (goal - velocity) / inertia;
    } else velocity *= .8;
  }

  function timedAttacks(t) {
    const tick = t / updates;
    const counted = t > warmup;
    switch (attack) {
      case 'OblivionYoyo': {
        // AI resets its time when the twentieth and twenty-first hits land.
        const time = contacts < 20 ? t : t - grace + 89;
        if (contacts <= 20 && time % Math.floor(120 / (1 + contacts)) === 0) homingFire();
        if (contacts >= 21) {
          x = 0;
          if (t === end) add('Final blast', 1, 50, { alwaysCrit:true });
        }
        break;
      }
      case 'BurningRevelationYoyo':
        if (firing) {
          if (firing % 10 === 0) {
            const angle = Math.PI / 2 + firing * .025;
            holyStar(angle);
            holyStar(angle + Math.PI);
          }
          firing--;
        } else if (charge++ >= 1000) {
          firing = 240;
          end = t + firing;
        }
        break;
      case 'LaceratorYoyo':
        // CanHitNPC checks local immunity even during the wider saw attack.
        charge = Math.min(1, charge);
        if (tick % 5 === 0 && charge > .05 && t >= ready && touches(x, 0, 98)) {
          if (counted) add('Saw hits', 1, charge);
          ready = t + cooldown;
        }
        charge = Math.max(0, charge - .003 / (updates - 1));
        break;
      case 'ObliteratorYoyo':
        if (tick % 90 === 89) {
          velocity = -(Math.sign(x) || 1) * 15;
          x = -Math.sign(velocity) * (half + 20 * 15);
          dash = 30;
          ready = t;
        }
        break;
      case 'OracleYoyo':
        if (t % updates === 0) {
          charge = Math.max(0, Math.min(150, charge - Math.min(.53, .05 + .003 * charge)));
          if (counted && charge > 20 && tick % 12 === 1 && Math.hypot(Math.abs(x)-half, half) <= charge)
            add('Lightning aura', 1, .35 + .45 * charge / 150);
        }
        break;
      case 'MicrowaveYoyo':
        if (counted && tick % 10 === 1 && Math.abs(x) <= half + 100) add('Microwave aura', 1, .35);
        break;
      case 'SulphurousGrabberYoyo':
        if (counted && t % 60 === 0)
          add('Bubbles', radialShots(3, Math.sin(t/20) * Math.PI/2,
            { speed:10, lifetime:60, decay:.9, r:9 }), .5);
        break;
      case 'OzzathothYoyo':
        if (counted) cosmicOrb();
        break;
      case 'SmokingCometYoyo':
        if (counted && t % 27 === 0) {
          const dx = Math.floor(random() * 401) - 200, d = Math.hypot(dx, 600);
          for (let travel = 12; travel <= d + half + 20; travel += 12) {
            if (!touches(x + dx * (1 - travel/d), -600 * (1 - travel/d), 12)) continue;
            add('Falling stars', 1, 1);
            break;
          }
        }
        break;
      case 'Terrarian':
        if (counted && t % 6 === 0) {
          let pos = x, v = -Math.sign(pos) * 6.4;
          pos -= v;
          for (let i = 0; i < 55; i++) {
            pos += v *= .985;
            if (!touches(pos, 0, 7)) continue;
            add('Beams', 1, 1);
            break;
          }
        }
        break;
      default:
        if (counted) magnetShot(t);
    }
  }

  function contact(t) {
    contacts++;
    if (t > warmup) {
      if (dash) add('Dash hits', 1, 6);
      else hits++;
    }
    ready = t + cooldown;
    switch (attack) {
      case 'HiveFive':
        if (t > warmup) bee();
        break;
      case 'FaultLineYoyo':
        if (t > warmup) add('Explosions', 1, .5);
        break;
      case 'BurningRevelationYoyo':
        charge += 15;
        if (Math.abs(x) <= half + 170 * Math.min(1, (charge + 100) / 1100)) add('Contact blasts', 1, .5);
        break;
      case 'OblivionYoyo':
        if (contacts === 20) {
          grace = t + 90;
          add('Shatter burst', 1, 5);
          // Bolts continue straight. After 12 steps even the largest target is behind them.
          add('Radial bolts', radialShots(18, -Math.PI/2,
            { speed:8, lifetime:12, decay:1.01, r:9, ry:22 }), 1, { penetration:20 });
        } else if (contacts === 21) end = t + 241;
        break;
      case 'LaceratorYoyo':
        charge += .1;
        break;
      case 'OracleYoyo':
        charge += 4;
        if (charge > 50 && contacts % 2 === 1 && t >= orbReady) {
          orbReady = t + 30;
          const n = radialShots(3, random() * 2 * Math.PI,
            { offset:2, speed:18, lifetime:40, decay:.85, delay:3, turn:Math.PI/6, r:10 });
          if (t > warmup) add('Auric orbs', n, 1);
        }
        break;
    }
    velocity = -.5 * velocity + (Math.sign(x) || -Math.sign(velocity)) * 16;
  }

  // Oblivion retracts after 1,800 updates if it never reaches shatter.
  const limit = attack === 'OblivionYoyo' ? 1800 : Infinity;
  for (let t = 1; t <= Math.min(end, limit); t++) {
    if (dash) dash--;
    else steer();
    if (attack) timedAttacks(t);
    x += velocity;
    const touching = radius >= 28 ? Math.abs(x) <= half + radius : touches(x, 0, radius);
    if (touching && t >= ready && t >= ownerReady && t >= grace && !firing)
      contact(t);
    if (attack === 'RiptideYoyo') water(t);
    if (attack === 'QuagmireYoyo') spores(t);
  }
  const recovery = attack === 'OblivionYoyo' && end <= limit ? 300 : 0;
  const ticks = Math.ceil((Math.min(end, limit) - warmup) / updates) + recovery;
  return { distance, ticks, hits, speed, cycle, recovery, extras:[...parts.values()] };
}

if (typeof module !== 'undefined') module.exports = yoyoContacts;
