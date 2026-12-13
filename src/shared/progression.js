// Introduce roots in milestone order. Each route needs every prerequisite,
// while separate routes to one result are alternatives. A completed route
// can only depend on earlier discoveries, even in mutually recursive recipes.
function resolve(stages, routes) {
  const pending = new Map(), roots = new Map(), found = new Map();
  for (const route of routes) {
    if (route.blocked?.length) continue;
    const needs = new Set(route.needs);
    if (!needs.size) {
      if (!stages.includes(route.stage)) throw new Error('Missing starting milestone for ' + route.id);
      if (!roots.has(route.stage)) roots.set(route.stage, []);
      roots.get(route.stage).push(route);
      continue;
    }
    const waiting = { route, count: needs.size };
    for (const key of needs) {
      if (!pending.has(key)) pending.set(key, []);
      pending.get(key).push(waiting);
    }
  }
  for (const stage of stages) {
    const queue = [...(roots.get(stage) || [])];
    for (const route of queue) {
      if (found.has(route.id)) continue;
      found.set(route.id, { ...route, stage });
      for (const waiting of pending.get(route.id) || []) {
        if (--waiting.count === 0) queue.push(waiting.route);
      }
    }
  }
  return found;
}

function difficultyRules(difficulty) {
  if (!['Classic', 'Expert', 'Master'].includes(difficulty)) throw new Error('Expected Classic, Expert or Master');
  const allowed = new Set(['NotFromStatue', 'NotRemixSeed', 'DontStarveIsNotUp', 'LegacyHack_IsABoss',
    difficulty === 'Classic' ? 'NotExpert' : 'IsExpert',
    difficulty === 'Master' ? 'IsMasterMode' : 'NotMasterMode']);
  if (difficulty === 'Classic') allowed.add('LegacyHack_IsBossAndNotExpert');
  return allowed;
}

function indexRoutes(index, guide, difficulty = 'Classic') {
  const allowed = difficultyRules(difficulty);
  const routes = [];

  for (const [id, { biome, tools, reference }] of Object.entries(guide.mining)) {
    for (const tool of tools) {
      routes.push({ id, method: 'mining assumption', biome, reference, needs: [tool] });
    }
  }
  for (const [stage, ids] of Object.entries(guide.resources)) for (const id of ids) {
    routes.push({ id, stage, biome: guide.resourceBiomes?.[id], method: 'resource assumption', needs: [] });
  }
  for (const [stage, ids] of Object.entries(guide.encounters)) for (const id of ids) {
    routes.push({ id: 'npc:' + id, stage, biome: guide.encounterBiomes?.[id], method: 'encounter', needs: [] });
  }
  // Altars are world stations. They have no placeable inventory equivalent.
  const access = 'Demon or Crimson Altar available';
  routes.push({ id: 'tile:DemonAltar', method: 'station', source: { access }, needs: [], blocked: [access] });
  for (const [id, alternatives] of Object.entries(index.members)) {
    for (const member of alternatives) routes.push({ id, method: 'alternative', needs: [member] });
  }
  for (const [id, rows] of Object.entries(index.recipes)) {
    for (const { inputs, stations, conditions } of rows) {
      routes.push({ id, method: 'recipe', needs: [...inputs.map(([key]) => key), ...stations], inputs, blocked: conditions });
    }
  }
  for (const [id, rows] of Object.entries(index.sources)) {
    for (const source of rows) {
      const { kind, from, conditions = [] } = source;
      const blocked = conditions.filter(c => !c.startsWith('Terraria.GameContent.ItemDropRules.Conditions+') ||
        !allowed.has(c.split('+').at(-1)));
      if (source.access) {
        // Only an explicit player profile can establish access to a reviewed world source.
        const needs = [source.key, source.seed, source.tool].filter(Boolean);
        if (['item', 'altar', 'shimmer', 'exhume', 'record'].includes(kind) || source.stage === 'Exo Mechs') needs.push(from);
        routes.push({ id, method: kind, source, conditions, needs, blocked: [source.access, ...blocked] });
        continue;
      }
      if (kind === 'shimmer') blocked.push('Shimmer access and conversion requirements');
      if (kind === 'shop') blocked.push('Vendor access and inventory');
      if (kind === 'record') blocked.push('Matching track playing');
      const needs = source.requiresBoss ? [from, source.requiresBoss] : [from];
      if (source.key) needs.push(source.key);
      routes.push({ id, method: kind, needs, blocked, conditions });
    }
  }
  return routes;
}

if (typeof module !== 'undefined') module.exports = { resolve, indexRoutes };
