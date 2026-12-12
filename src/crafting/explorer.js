// Follow one edge per click. Cyclic conversions never expand recursively.
function createRecipeExplorer(index, openGuide) {
  const { labels, members, recipes } = index;
  const panel = document.querySelector('#recipe-explorer');
  const query = document.querySelector('#recipe-search');
  const results = document.querySelector('#recipe-results');
  const detail = document.querySelector('#recipe-detail');
  const history = [];
  const uses = new Map();
  let entries;
  function prepare() {
    if (entries) return;
    entries = Object.keys(labels).sort((a,b) => labels[a].localeCompare(labels[b], 'en'));
    for (const [result, rows] of Object.entries(recipes)) {
      for (const row of rows) {
        for (const id of [...row.inputs.map(([key]) => key), ...row.stations]) {
          for (const key of [id, ...(members[id] || [])]) {
            if (!uses.has(key)) uses.set(key, new Set());
            uses.get(key).add(result);
          }
        }
      }
    }
  }
  function button(label, click) {
    const node = element('button', 'chip', label);
    node.type = 'button';
    node.addEventListener('click', click);
    return node;
  }
  function link(id, amount) {
    const node = button(labels[id] + (amount ? ' × ' + amount : ''), () => visit(id));
    node.dataset.key = id;
    return node;
  }
  function search() {
    prepare();
    const term = normalize(query.value);
    results.replaceChildren();
    if (!term) return;
    const matches = entries.filter(id => normalize(labels[id]).includes(term));
    let offset = 0;
    function page() {
      const next = matches.slice(offset, offset + 30);
      offset += next.length;
      results.append(...next.map(id => link(id)));
      if (offset < matches.length) {
        const more = button('More results', () => { more.remove(); page(); });
        results.append(more);
      }
    }
    if (!matches.length) results.append(element('p', null, 'No registered matches.'));
    page();
  }
  function visit(id) {
    prepare();
    history.push(id);
    detail.replaceChildren();
    if (history.length > 1) detail.append(button('← Back', () => {
      history.pop();
      visit(history.pop());
    }));
    detail.append(element('h3', null, labels[id]));
    if (members[id]?.length) {
      detail.append(element('p', null, id.startsWith('tile:') ? 'Items placing this tile' : 'Accepted alternatives'));
      detail.append(...members[id].map(key => link(key)));
    }
    for (const row of recipes[id] || []) {
      const block = element('div', 'recipe');
      block.append(element('strong', null, 'Makes ' + row.amount),
        ...row.inputs.map(([key, amount]) => link(key, amount)),
        element('p', null, row.stations.length ? 'Required stations' : 'By hand'),
        ...row.stations.map(key => link(key)));
      for (const condition of row.conditions) block.append(element('p', null, condition));
      detail.append(block);
    }
    if (!recipes[id] && !members[id]) detail.append(element('p', null, 'No registered crafting recipe. Other acquisition methods may apply.'));
    if (uses.has(id)) {
      detail.append(element('h4', null, 'Used to make'));
      detail.append(...Array.from(uses.get(id), key => link(key)));
    }
    detail.scrollIntoView?.({ block: 'nearest' });
  }
  query.addEventListener('input', search);
  return function equipmentRecipes(item) {
    const ids = (item.gameIds || [item.gameId]).filter(id => recipes[id]);
    if (!ids.length) return null;
    const box = element('div', 'recipe-links');
    for (const id of ids) box.append(button('Recipe · ' + labels[id], () => {
      openGuide();
      panel.open = true;
      history.length = 0;
      query.value = '';
      results.replaceChildren();
      visit(id);
      panel.scrollIntoView?.({ block: 'start' });
    }));
    return box;
  };
}
