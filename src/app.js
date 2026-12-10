(() => {
  const { phases, classes } = JSON.parse(document.querySelector('#catalog').textContent);
  const typeFilter=document.querySelector('#category');
  const classFilter=document.querySelector('#player-class');
  const labels={Combined:'Combined',Weapons:'Weapons',Armor:'Armor',Minion:'Minions',Sentry:'Sentries',Whip:'Whips',Special:'Special summons',
    Bow:'Bows and repeaters',Gun:'Guns',Launcher:'Launchers',Flamethrower:'Flamethrowers',Other:'Other ranged',Bomb:'Bombs',Boomerang:'Boomerangs',Dagger:'Daggers',Javelin:'Javelins','Spiky Ball':'Spiky balls','Other Rogue':'Other rogue'};
  const weaponKinds={summoner:['Minion','Sentry','Whip','Special'],ranged:['Bow','Gun','Launcher','Flamethrower','Other'],rogue:['Bomb','Boomerang','Dagger','Javelin','Spiky Ball','Other Rogue']};
  let catalogs;
  function changeClass() {
    const items=classes[classFilter.value];
    catalogs={Combined:[...items.weapons,...items.armor].sort((a,b)=>a.name.localeCompare(b.name,'en')),Weapons:items.weapons,Armor:items.armor};
    for(const kind of weaponKinds[classFilter.value]||[]) catalogs[kind]=items.weapons.filter(item=>item.kind===kind);
    const previous=typeFilter.value;
    typeFilter.replaceChildren(...Object.keys(catalogs).map(key=>new Option(labels[key],key)));
    typeFilter.value=Object.hasOwn(catalogs,previous)?previous:'Combined';
    render();
  }
  const phaseFilter = document.querySelector('#phase');
  const stage = document.querySelector('#stage'), source = document.querySelector('#source');
  const query = document.querySelector('#query'), list = document.querySelector('#list');
  const foldAll = document.querySelector('#fold-all');
  const collapsed = new Set();
  function updateFoldAll() {
    foldAll.hidden = !list.querySelector('details');
    foldAll.textContent = list.querySelector('details[open]') ? 'Collapse all' : 'Expand all';
  }
  function rememberFold(group) {
    if (group.open) collapsed.delete(group.dataset.milestone);
    else collapsed.add(group.dataset.milestone);
  }
  foldAll.addEventListener('click', () => {
    const expand = !list.querySelector('details[open]');
    for (const group of list.querySelectorAll('details')) {
      group.open = expand;
      rememberFold(group);
    }
    updateFoldAll();
  });
  const both = document.querySelector('#both'), endgame = document.querySelector('#endgame-field');
  const order = document.querySelector('#mech-order'), orderField = document.querySelector('#order-field');
  const mechOrder = {'The Twins':'First mechanical boss','The Destroyer':'Second mechanical boss','Skeletron Prime':'All three mechanical bosses'};
  function element(tag, className, label) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label !== undefined) node.textContent = label;
    return node;
  }
  phaseFilter.replaceChildren(
    new Option('All phases', ''),
    ...Object.keys(phases).map(phase => new Option(phase, phase))
  );
  function phaseChanged() {
    stage.replaceChildren(new Option('All milestones', ''));
    for (const [phase, stages] of Object.entries(phases)) {
      if (phaseFilter.value && phaseFilter.value !== phase) continue;
      if (phaseFilter.value) {
        for (const name of stages) stage.add(new Option(name, name));
        continue;
      }
      const group = document.createElement('optgroup');
      group.label = phase;
      for (const name of stages) group.append(new Option(name, name));
      stage.append(group);
    }
    stageChanged();
  }
  function rowFor(weapon) {
    const row = element('li','row'), identity = element('div','weapon');
    const tile=element('span','tile');tile.setAttribute('aria-hidden','true');
    if (weapon.sprite) {
      const img=element('img');img.alt='';img.src=weapon.sprite;tile.append(img);
    } else {
      tile.className+=' missing-sprite';tile.textContent='?';tile.title='Item sprite unavailable';
    }
    const link=element('a',null,weapon.name);link.href=weapon.url;link.target='_blank';link.rel='noopener';
    identity.append(tile,link);
    if(weapon.kind) identity.append(element('small','item-kind',weapon.kind));
    const note=element('p','route',weapon.note);
    if(weapon.reference && weapon.reference!==weapon.url){
      const ref=element('a',null,'Source');ref.href=weapon.reference;ref.target='_blank';ref.rel='noopener';note.append(' ',ref);
    }
    row.append(identity,note,element('span','origin'+(weapon.origin==='Calamity'?' mod':''),weapon.origin));
    return row;
  }
  const normalize = value => value.normalize('NFKD').replace(/[‘’']/g,'').toLowerCase().trim();
  function render() {
    const selected=stage.value, term=normalize(query.value);
    const included=new Set([selected]);
    if(selected in mechOrder) included.add(order.value);
    if(!endgame.hidden && both.checked) included.add('Exo Mechs and Supreme Calamitas');
    if(selected==='Hive Mind' || selected==='The Perforators') included.add('Hive Mind or Perforators');
    const phaseStages=phases[phaseFilter.value];
    const catalog=catalogs[typeFilter.value];
    const matches=catalog.filter(w=>(!phaseStages || phaseStages.includes(w.stage)) && (!selected || included.has(w.stage)) &&
      (!source.value || w.origin===source.value) && normalize(w.name).includes(term));
    document.querySelector('#heading').textContent=selected?(classFilter.value==='rogue'?'Rogue progression (some estimates)':'Newly obtainable'):typeFilter.value==='Combined'?'Equipment index':typeFilter.value;
    document.querySelector('#summary').textContent=matches.length+' of '+catalog.length+' entries';
    list.replaceChildren();
    for(const [phase,stages] of Object.entries(phases)) {
      for(const name of stages) {
        const rows=matches.filter(w=>w.stage===name);
        if(!rows.length)continue;
        const group=element(selected?'section':'details','group');
        const head=element(selected?'div':'summary','group-head'), left=element('div');
        if (!selected) {
          group.dataset.milestone=name;
          group.open=!collapsed.has(name);
          group.addEventListener('toggle', () => {
            if (!group.isConnected) return;
            rememberFold(group);
            updateFoldAll();
          });
        }
        left.append(element('span',selected?'gem':'chevron'),element('h3',null,name));
        head.append(left,element('span','phase',phase));
        const ul=element('ul','weapons');
        ul.append(...rows.map(rowFor));group.append(head,ul);list.append(group);
      }
    }
    updateFoldAll();
    if(!matches.length) {
      const empty=element('div','empty');
      const stageOnly=selected && !source.value && !term;
      empty.append(element('strong',null,stageOnly?'No new equipment here':'No items found'),element('p',null,stageOnly?'This catalog has no new equipment at this milestone.':'No items in this catalog match your current filters.'));
      const reset=element('button','reset','Clear filters');
      reset.addEventListener('click',()=>{typeFilter.value='Combined';phaseFilter.value='';source.value='';query.value='';phaseChanged();phaseFilter.focus()});
      empty.append(reset);list.append(empty);
    }
  }
  function stageChanged() {
    orderField.hidden=!(stage.value in mechOrder);
    if(!orderField.hidden)order.value=mechOrder[stage.value];
    endgame.hidden=!['Supreme Calamitas','Exo Mechs'].includes(stage.value);
    both.checked=false;
    if(!endgame.hidden)document.querySelector('#other-boss').textContent='I’ve also defeated '+(stage.value==='Exo Mechs'?'Supreme Calamitas':'the Exo Mechs');
    render();
  }
  stage.addEventListener('change',stageChanged);
  typeFilter.addEventListener('change',render);
  phaseFilter.addEventListener('change',phaseChanged);
  both.addEventListener('change',render);
  source.addEventListener('change',render);order.addEventListener('change',render);query.addEventListener('input',render);
  const guide=document.querySelector('#guide');
  document.querySelector('#notes').addEventListener('click',()=>guide.showModal());
  guide.querySelector('.close').addEventListener('click',()=>guide.close());
  classFilter.addEventListener('change',changeClass);
  changeClass();
  phaseChanged();
})();
