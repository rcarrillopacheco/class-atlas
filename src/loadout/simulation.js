// One stationary square target, aimed at its center. Distances are in pixels.
// Keep contact counts independent of damage so loadout previews can reuse them.
const targetSizes = [16, 32, 64];

function simulatedHitCount(sample) {
  return sample.hits + (sample.stars || 0) + (sample.extras || []).reduce((n, part) => n + part.count, 0);
}

function secondaryDamage(part, damage) {
  // Some children split an already rounded projectile, e.g. cosmic orbs.
  const parent = Math.floor(damage * (part.parent ?? 1));
  return Math.floor(parent * part.share) + (part.bonus || 0);
}

function simulatedMeanHit(sample, damage, critMultiplier, defense = 0) {
  const hits = simulatedHitCount(sample);
  const adjusted = (base, penetration = 0) => Math.max(1, base - Math.max(0, defense - penetration) / 2);
  let total = (sample.hits * adjusted(damage) + (sample.stars || 0) * adjusted(Math.floor(damage / 2))) * critMultiplier;
  for (const part of sample.extras || []) {
    const base = secondaryDamage(part, damage);
    total += part.count * adjusted(base, part.penetration) * (part.alwaysCrit ? 2 : critMultiplier);
  }
  return hits ? total / hits : 0;
}

function snowstormContacts(profile, size, launch, interval) {
  const distance = 320, warmup = 10, casts = 30;
  const { lifetime, starLifetime, cooldown } = profile;
  const slots = [];
  let hits = 0, stars = 0, volleys = 0, seed = 777;
  const touching = (p, radius) => Math.abs(Math.floor(p.x) - distance) < size / 2 + radius &&
    Math.abs(Math.floor(p.y)) < size / 2 + radius;
  function spawn(p) {
    const slot = slots.indexOf(null);
    if (slot < 0) slots.push(p);
    else slots[slot] = p;
  }
  function steer(v, goal, acceleration) {
    const step = Math.sign(goal - v) * acceleration;
    v += step;
    // Accelerate twice only while still traveling away from the cursor.
    return v * step < 0 && goal * step > 0 ? v + step : v;
  }
  function flake(p, tick) {
    const dx = distance - p.x, dy = -p.y, d = Math.hypot(dx, dy);
    const speed = d >= 90 ? 30 : d >= 30 ? 10 : d >= 10 ? 3 : 1;
    if (d) {
      p.vx = steer(p.vx, dx * speed / d, speed / 10);
      p.vy = steer(p.vy, dy * speed / d, speed / 10);
    }
    for (const q of slots) {
      if (!q || q.star || p === q || Math.hypot(p.x - q.x, p.y - q.y) >= 100) continue;
      p.vx += p.x < q.x ? -.15 : .15;
      p.vy += p.y < q.y ? -.15 : .15;
    }
    p.x += p.vx;
    p.y += p.vy;
    if (tick < p.ready || !touching(p, 10)) return;
    if (p.count) hits++;
    p.ready = tick + cooldown;
    if (tick < p.burst) return;
    p.burst = tick + 240;
    if (p.count) volleys++;
    // Repeatable starting angles keep equipment comparisons stable.
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    for (let i = 0; i < 3; i++) {
      const angle = (seed / 4294967296 + i / 3) * 2 * Math.PI;
      spawn({ star: true, count: p.count, x: p.x, y: p.y,
        vx: 4 * Math.cos(angle), vy: 4 * Math.sin(angle), age: 0 });
    }
  }
  function star(p) {
    // HomeInOnNPC adds one extra update on subsequent ticks while tracking.
    const updates = p.tracking ? 2 : 1;
    for (let i = 0; i < updates; i++) {
      if (p.age < 90) {
        p.vx *= .98;
        p.vy *= .98;
      } else {
        const d = Math.hypot(distance - p.x, p.y);
        p.tracking = d <= 500 + size;
        if (p.tracking && d) {
          p.vx = (20 * p.vx + 12 * (distance - p.x) / d) / 21;
          p.vy = (20 * p.vy - 12 * p.y / d) / 21;
        }
      }
      p.x += p.vx;
      p.y += p.vy;
      p.age++;
      if (p.age >= 90 && touching(p, 8)) {
        if (p.count) stars++;
        return true;
      }
      if (p.age >= starLifetime) return true;
    }
    return false;
  }
  // Attribute even the last delayed hit to its cast. Continue firing to keep
  // the same crowding while the final counted flakes are still active.
  const end = (warmup + casts) * interval;
  for (let t = 0; t < end - interval + lifetime + starLifetime; t++) {
    if (t % interval === 0 && t < end - interval + lifetime) {
      spawn({ x: 0, y: 0, vx: launch, vy: 0, ready: 0, burst: 0,
        expires: t + lifetime, count: t >= warmup * interval && t < end });
    }
    for (let i = 0; i < slots.length; i++) {
      const p = slots[i];
      if (!p) continue;
      if (p.star) {
        if (star(p)) slots[i] = null;
      } else {
        flake(p, t);
        if (t + 1 === p.expires) slots[i] = null;
      }
    }
  }
  return { distance, ticks: casts * interval, casts, hits, stars, volleys };
}

function createAttackSimulation() {
  const cache = new Map();
  const runYoyo = typeof module === 'undefined' ? yoyoContacts : require('./yoyos.js');
  return function simulate(profile, size, velocity, interval, meleeSpeed) {
    const yoyo = profile.type === 'yoyo';
    const key = [profile.type, profile.attack, profile.radius, profile.speed, profile.updates, profile.cooldown,
      profile.lifetime, profile.starLifetime, size, velocity, yoyo ? meleeSpeed : interval].join('/');
    if (!cache.has(key)) {
      const counts = yoyo ? runYoyo(profile, size, velocity, meleeSpeed)
        : snowstormContacts(profile, size, velocity, interval);
      cache.set(key, { ...counts, size });
    }
    return cache.get(key);
  };
}

if (typeof module !== 'undefined') module.exports = { createAttackSimulation, simulatedMeanHit, simulatedHitCount, targetSizes };
