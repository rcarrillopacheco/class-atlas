function normalize(path) {
  return encodeURI(path).replace(/%25([\da-f]{2})/gi, (_, hex) => {
    const char = String.fromCharCode(parseInt(hex, 16));
    return /[a-z0-9._~-]/i.test(char) ? char : '%' + hex.toUpperCase();
  });
}

function policy(text, agent) {
  const groups = [];
  let group;
  for (const line of text.split(/\r?\n/)) {
    const match = line.split('#')[0].trim().match(/^([\w-]+)\s*:\s*(.*)$/);
    if (!match) continue;
    const key = match[1].toLowerCase(), value = match[2].trim();
    if (key === 'user-agent') {
      if (!group || group.started) groups.push(group = { agents: [], rules: [], delay: 0 });
      group.agents.push(value.toLowerCase());
    } else if (group && ['allow', 'disallow', 'crawl-delay'].includes(key)) {
      group.started = true;
      if (!value) continue;
      if (key === 'crawl-delay') {
        if (Number.isFinite(+value)) group.delay = Math.max(group.delay, +value * 1000);
      } else group.rules.push({ allow: key === 'allow', value });
    }
  }
  if (!groups.length && text.trim().startsWith('<')) throw Error('Invalid robots response');
  const product = agent.split('/')[0].toLowerCase();
  const specific = groups.filter(g => g.agents.includes(product));
  const applicable = specific.length ? specific : groups.filter(g => g.agents.includes('*'));
  const rules = applicable.flatMap(g => g.rules).map(({ value, allow }) => {
    const end = value.endsWith('$');
    const pattern = normalize(end ? value.slice(0, -1) : value);
    const parts = pattern.split('*').map(part => part.replace(/[.+?^$(){}|[\]\\]/g, '\\$&'));
    return { allow, length: pattern.replaceAll('*', '').length, regex: new RegExp('^' + parts.join('.*') + (end ? '$' : '')) };
  }).sort((a,b) => b.length - a.length || b.allow - a.allow);
  return {
    delay: Math.max(0, ...applicable.map(g => g.delay)),
    allows(path) {
      const target = normalize(path);
      return rules.find(rule => rule.regex.test(target))?.allow ?? true;
    }
  };
}

function guard(agent, load) {
  const cache = new Map();
  return async url => {
    const { protocol, origin, hostname, pathname, search, port, username, password } = new URL(url);
    if (protocol !== 'https:' || port || username || password || !hostname.endsWith('.wiki.gg')) throw Error('Unexpected wiki URL');
    if (!cache.has(origin)) cache.set(origin, load(origin + '/robots.txt').then(text => policy(text, agent)));
    const rules = await cache.get(origin);
    if (!rules.allows(pathname + search)) throw Error('Blocked by robots.txt on ' + hostname);
    return rules.delay;
  };
}
module.exports = { policy, guard };
