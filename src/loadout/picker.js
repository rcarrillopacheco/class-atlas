// Loadout controls. Long lists open in a searchable chooser with icons and stats, and short ones are rows of buttons.
// Each control drives a hidden select that keeps the value, the options and their grouping, so the view's change
// handlers work the same however the value is chosen.
const isGroup = node => (node.tagName || node.tag || '').toLowerCase() === 'optgroup';

function pick(select, value) {
  if (select.value === value) return;
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

// Fills a chooser button or list row: an icon (or an empty tile), the name and a line of detail.
function choiceContent(info) {
  const text = element('span', 'picker-text');
  text.append(element('span', 'picker-name', info.label));
  if (info.meta) text.append(element('span', 'picker-meta', info.meta));
  const tile = info.sprite ? icon(info, 'tile') : info.empty ? element('span', 'tile empty-slot') : null;
  return tile ? [tile, text] : [text];
}
function showChoice(button, info) {
  button.replaceChildren(...choiceContent(info));
  button.disabled = Boolean(info.disabled);
}

// Toggle buttons for a short select. The buttons are rebuilt only when the options change, so focus stays put.
function segmented(container, select, label = option => option.text) {
  let signature = null;
  let buttons = [];
  return function sync() {
    const options = [...select.children];
    const next = options.map(option => option.value + '\t' + label(option)).join('\n');
    if (next !== signature) {
      signature = next;
      buttons = options.map(option => {
        const button = element('button', null, label(option));
        button.type = 'button';
        button.dataset.value = option.value;
        button.addEventListener('click', () => pick(select, option.value));
        return button;
      });
      container.replaceChildren(...buttons);
    }
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.value === select.value));
  };
}

// One inline list serves every chooser. open() takes the select to fill, a describe(option) callback that returns
// { label, meta, sprite, empty, score }, and the nouns for the count line.
function createPicker(prepare, afterPick) {
  const dialog = document.querySelector('#loadout-picker'), heading = document.querySelector('#picker-title');
  const search = document.querySelector('#picker-search'), list = document.querySelector('#picker-list');
  const count = document.querySelector('#picker-count'), sortField = document.querySelector('#picker-sort-field');
  const renderer = createRowRenderer(list);
  let current = null, chosen = null;
  let buttons = [];

  function groupsOf(select) {
    const groups = [];
    let loose = null;
    for (const child of [...select.children]) {
      if (isGroup(child)) {
        groups.push({ label: child.label, options: [...child.children] });
        loose = null;
      } else {
        if (!loose) groups.push(loose = { label: '', options: [] });
        loose.options.push(child);
      }
    }
    return groups;
  }
  function row(option, info, selected) {
    const button = element('button', 'picker-option' + (selected ? ' selected' : ''));
    button.type = 'button';
    button.dataset.value = option.value;
    button.setAttribute('aria-pressed', String(selected));
    button.append(...choiceContent(info));
    if (!selected && option.value) button.append(element('span','pick-action',current.verb || 'Equip'));
    if (info.score) button.append(element('span', 'picker-score', info.score));
    button.addEventListener('click', () => choose(option.value));
    if (selected) chosen = button;
    buttons.push(button);
    return button;
  }
  function render() {
    if (!current) return;
    const accept = prepare(current);
    const select = current.select(), query = normalize(search.value);
    list.replaceChildren();
    buttons = [];
    chosen = null;
    const pending = [];
    let total = 0, shown = 0, first = 40;
    for (const group of groupsOf(select)) {
      const rows = [];
      for (const option of group.options) {
        if (option.hidden || !accept(option.value)) continue;
        if (option.value) total++;
        if (query && !option.value) continue;
        const info = current.describe(option);
        if (query && !normalize(info.label + ' ' + (info.meta || '')).includes(query)) continue;
        const selected = option.value === select.value;
        if (option.value) shown++;
        rows.push({ option, info, selected });
      }
      if (!rows.length) continue;
      const section = element('section', 'picker-group');
      if (group.label) section.append(element('h3', null, group.label));
      if (current.sortable && (current.sort === 'dps' || current.sort === 'dps-asc')) {
        const direction = current.sort === 'dps' ? -1 : 1;
        rows.sort((a,b) => {
          if (!a.option.value || !b.option.value) return Number(!!a.option.value) - Number(!!b.option.value);
          if (a.info.dps == null || b.info.dps == null) return Number(a.info.dps == null) - Number(b.info.dps == null);
          return direction * (a.info.dps - b.info.dps);
        });
      }
      for (const {option, info, selected} of rows) {
        if (selected) first = Math.max(first, pending.length + 1);
        pending.push(() => {
          section.append(row(option, info, selected));
          if (info.item) section.append(current.wikiLink(info.item));
        });
      }
      list.append(section);
    }
    renderer.render(pending, first);
    count.textContent = (query ? shown + ' of ' : '') + total + ' ' + (total === 1 ? current.noun : current.nouns) + '. ' + (current.note || '');
    if (!buttons.length && total) list.append(element('p', 'picker-empty', 'Nothing matches “' + search.value.trim() + '”.'));
  }
  function choose(value) {
    const select = current.select();
    const top = list.scrollTop, index = buttons.findIndex(b=>b.dataset.value === value);
    pick(select, value);
    afterPick(current);
    if (top || index >= buttons.length) renderer.finish();
    list.scrollTop = top;
    (buttons.find(b => b.dataset.value === value) || buttons[Math.min(index,buttons.length-1)] || search).focus({preventScroll:true});
  }
  function open(config, keep = false) {
    current = config;
    heading.textContent = config.title;
    if (!keep) search.value = '';
    search.placeholder = 'Search ' + config.nouns + '…';
    sortField.hidden = !config.sortable;
    render();
    if (keep) return;
    dialog.scrollIntoView?.({block:'start'});
    chosen?.scrollIntoView?.({ block: 'center' });
    // On touch screens, focusing the search box would cover the list with the keyboard.
    if (globalThis.matchMedia?.('(pointer: coarse)').matches) (chosen || buttons[0])?.focus();
    else search.focus();
  }

  search.addEventListener('input', () => {
    render();
    list.scrollTop = 0;
  });
  search.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' && buttons.length) { event.preventDefault(); buttons[0].focus(); }
    if (event.key === 'Enter' && search.value.trim() && buttons.length) { event.preventDefault(); buttons[0].click(); }
  });
  list.addEventListener('keydown', event => {
    if (event.key === 'End' || (event.key === 'ArrowDown' && event.target === buttons.at(-1))) renderer.finish();
    const index = buttons.indexOf(event.target);
    const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: buttons.length - 1 }[event.key];
    if (index < 0 || next === undefined) return;
    event.preventDefault();
    if (next < 0) search.focus();
    else buttons[Math.min(next, buttons.length - 1)].focus();
  });
  document.querySelector('#picker-close').addEventListener('click', () => ui('undo').scrollIntoView?.({block:'start'}));
  return { open, refresh: render };
}
