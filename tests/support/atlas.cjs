const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

class Element extends EventTarget {
  constructor(tag){super();this.tag=tag;this.value='';this.children=[];this.dataset={};this.isConnected=true}
  append(...items){this.children.push(...items)}
  add(item){this.append(item)}
  replaceChildren(...items){this.children=items;this.value=''}
  // The app only asks the list for its milestone groups, optionally the open ones.
  querySelectorAll(selector){return this.children.filter(e=>e.tag==='details'&&e.className==='group'&&(!selector.includes('[open]')||e.open))}
  querySelector(selector){return selector==='.close'?new Element('button'):this.querySelectorAll(selector)[0]}
  focus(){}
  setAttribute(name,value){(this.attributes||={})[name]=String(value)}
  getAttribute(name){return this.attributes?.[name]??null}
  // The loadout chooser is a modal dialog.
  showModal(){this.open=true} close(){this.open=false}
}

function openAtlas(configureCatalog, frames = {}) {
  const html = fs.readFileSync('dist/Class Atlas.html', 'utf8');
  const encoded = html.match(/<script id="catalog"[^>]*>(.*?)<\/script>/s)[1];
  const { unpackCatalog } = require('../../src/shared/unpack.js');
  const catalog = unpackCatalog(JSON.parse(encoded));
  if (configureCatalog) configureCatalog(catalog);
  const ids = [...html.matchAll(/<[^<>]+?\sid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'Each control in the packaged HTML needs a unique ID');
  const nodes = new Map(ids.map(id => ['#' + id, new Element('#' + id)]));
  const document = {
    createElement: tag => new Element(tag),
    querySelector: selector => nodes.get(selector) || null,
    querySelectorAll(selector) {
      assert.equal(selector, '[data-track]');
      return ['list','recipe-detail','plan-body'].flatMap(id => walk(get(id))).filter(n => n.dataset?.track);
    },
  };
  const get = id => document.querySelector('#' + id);
  get('catalog').textContent = configureCatalog ? JSON.stringify(require('../../scripts/build/page.cjs').packCatalog(catalog)) : encoded;
  get('include-weapons').checked = get('include-armor').checked = true;
  get('include-accessories').checked = false;
  get('accessory-slots').value = '5';
  get('accessory-relevant').checked = true;
  // A browser-saved copy can already contain dynamically generated options.
  get('phase').append(...['', ...Object.keys(catalog.phases)].map(value => ({value})));
  const script = html.split('<script>').at(-1).split('</script>')[0];
  class Option {
    constructor(label, value) { this.text = label; this.value = value; }
  }
  const context = { document, Option, Event, ...frames };
  vm.runInNewContext(script.replace('atlas.world = createWorld(atlas);',
    'atlas.world = globalThis.testWorld = createWorld(atlas);'), context);

  function select(id, value, type = 'change') {
    const control = get(id);
    control.value = value;
    control.dispatchEvent(new Event(type));
  }

  function chooseEquipment(category){
   const kind=!['Combined','Weapons','Armor','Accessories'].includes(category);
   get('include-weapons').checked=kind||category==='Combined'||category==='Weapons';
   get('include-armor').checked=category==='Combined'||category==='Armor';
   get('include-accessories').checked=category==='Accessories';
   select('weapon-kind',kind?category:'');
  }

  function names() {
    return get('list').children.filter(group => group.className === 'group')
      .flatMap(group => group.children.at(-1).children.map(row => row.children[0].children[1].textContent));
  }

  return { ...catalog, worldState: context.testWorld, get, select, chooseEquipment, names };
}

const walk=(node,found=[])=>{if(node&&typeof node==='object'){found.push(node);for(const child of node.children||[])walk(child,found)}return found};
const find=(root,test)=>walk(root).filter(node=>typeof node.className==='string'&&test(node));
const completes={'The Twins':'First mechanical boss','The Destroyer':'Second mechanical boss','Skeletron Prime':'All three mechanical bosses',
 'Hive Mind':'Hive Mind or Perforators','The Perforators':'Hive Mind or Perforators'};

module.exports = { openAtlas, walk, find, completes };
