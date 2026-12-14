function createLoadoutResults({ loadout, versions }, { modifiersFor, finalStats }, selectModifier) {
  const loadoutResult = document.querySelector('#loadout-result'), loadoutBonuses = document.querySelector('#loadout-bonuses');
  const loadoutCompare = document.querySelector('#loadout-compare'), compareNote = document.querySelector('#compare-note');

  function statBox(label, value, detail) {
    const box = element('div', 'stat');
    const dd = element('dd');
    dd.append(element('strong', null, value));
    if (detail) dd.append(element('span', 'stat-detail', detail));
    box.append(element('dt', null, label), dd);
    return box;
  }
  function renderResult(weapon, modifier, result, gearSave = 0) {
    const expanded = loadoutResult.querySelector('details')?.open;
    loadoutResult.replaceChildren();
    if (!weapon) {
      loadoutResult.append(element('p', 'uses-empty', 'Choose a weapon to see your estimates.'));
      return;
    }
    const head = element('div', 'loadout-weapon'), title = element('div');
    const tile = element('span', 'tile'); tile.setAttribute('aria-hidden', 'true');
    const img = element('img'); img.alt = ''; img.src = weapon.sprite; tile.append(img);
    const link = element('a', null, (modifier ? modifier.name + ' ' : '') + weapon.name); link.href = weapon.url; link.target = '_blank'; link.rel = 'noopener';
    title.append(link, element('small', 'item-kind', [weapon.kind, capitalize(result.type) + ' damage', weapon.stage].filter(Boolean).join(' · ')));
    head.append(tile, title, element('span', 'origin' + (weapon.origin === 'Calamity' ? ' mod' : ''), weapon.origin));
    const { stats, sample } = result;
    const grid = element('dl', 'stat-grid');
    grid.append(statBox('Damage', String(result.damage), result.damage !== stats.damage ? stats.damage + ' base' : 'Base'));
    if (result.canCrit) grid.append(statBox('Critical chance', round(result.crit) + '%', result.crit !== result.baseCrit ? result.baseCrit + '% base' : 'Base'));
    const rate = sample?.recovery ? 'Includes recovery' : stats.simulation?.type === 'yoyo' ? 'Held continuously' :
      result.usesPerSecond === null ? 'Variable attack rate' : round(result.usesPerSecond) + ' uses per second';
    grid.append(statBox('Use time', result.useTime + ' frames', rate + (result.useTime !== stats.useTime ? ' · ' + stats.useTime + ' base' : '')));
    grid.append(statBox('Knockback', round(result.knockback), result.knockback !== stats.knockback ? round(stats.knockback) + ' base' : 'Base'));
    if (result.mana !== null) grid.append(statBox('Mana cost', String(result.mana), result.mana !== stats.mana ? stats.mana + ' base' : 'Base'));
    if (result.velocity !== null) grid.append(statBox('Velocity', round(result.velocity), result.velocity !== stats.velocity ? round(stats.velocity) + ' base' : 'Base'));
    if (modifier?.size) grid.append(statBox('Size', signed(Math.round((modifier.size - 1) * 1000) / 10, '%'), 'From ' + modifier.name));
    if (modifier?.stealth) grid.append(statBox('Stealth strike damage', signed(Math.round((modifier.stealth - 1) * 1000) / 10, '%'), 'From ' + modifier.name));
    const estimate = element('div', 'estimate');
    const listed = labels => labels.length > 1 ? labels.slice(0, -1).join(', ') + ' and ' + labels.at(-1) : labels[0];
    const after = result.ammo ? ', with ' + result.ammo.name + '.' : stats.usesAmmo ? ', before ammo damage.' : result.type === 'rogue' ? ', at zero stealth. Stealth buildup and stealth strikes are excluded.' : '.';
    if (result.estimate === null) estimate.append(element('p', null, stats.channelTiming || stats.projectilePattern || 'Minions and sentries attack on their own, so there is no per-use estimate. Their damage per hit is shown above.'));
    else {
      estimate.append(element('span', 'estimate-label', 'Estimated damage per second'), element('strong', null, String(Math.round(result.estimate))));
      estimate.append(element('p', null, result.trialSize ?
        'Lab estimate against a stationary ' + result.trialSize + ' px target at ' + stats.trial.distance +
        ' px. Uses the recorded hit rate with your damage and expected crits.' : sample ?
        'Simulated with centered aim on one stationary ' + sample.size + ' × ' + sample.size +
        ' px enemy at ' + sample.distance + ' px. Includes expected critical strikes against zero defense.' :
        stats.contact ?
        'Assumes one direct hit per ' + (stats.contact === 'whip' ? 'whip strike' : stats.contact) + ' against an enemy with no defense' + after :
        stats.projectiles ?
        'Counts expected critical strikes and assumes every projectile hits one enemy with no defense' + after :
        'Counts expected critical strikes. Assumes one hit per use against an enemy with no defense' + after +
          ' Extra projectiles and lingering damage have not been checked for this weapon, so it may deal more.'));
    }
    const details = element('details', 'calculation');
    details.open = Boolean(expanded);
    const model = { reviewed: 'Reviewed estimate', basic: 'Basic estimate', perHit: 'Damage per hit' };
    details.append(element('summary', null, (result.trialSize ? 'Lab estimate' : sample ? 'Simulated estimate' : model[stats.classification]) + ' · Calculation details'));
    estimate.append(details);
    if (stats.allClasses) details.append(element('p', 'shots',
      'This strike receives full bonuses from all five classes. Generic bonuses apply once.'));
    if (result.type === 'average') details.append(element('p', 'shots',
      'Classless weapons receive full generic bonuses and one fifth of each class’s damage, critical chance and attack speed bonuses.'));
    if (stats.channelTiming && stats.projectilePattern && stats.projectilePattern !== stats.channelTiming) {
      details.append(element('p', 'shots', stats.projectilePattern));
    }
    if (stats.projectiles) {
      const rate = result.hitsPerSecond !== null && result.hitsPerUse !== 1 ? ' (' + round(result.hitsPerSecond) + ' hits per second)' : '';
      details.append(element('p', 'shots', 'Each use fires ' + listed(stats.projectiles.map(shot => shot.label)) + rate + '.'));
    }
    if (result.limited) details.append(element('p', 'shots', 'One enemy can take at most ' + round(stats.hitLimit) + ' hits per second from it, so the estimate stops there.'));
    if (result.ammo) {
      const ammo = result.ammo;
      details.append(element('p', 'shots', ammo.name + ' · ' + signed(result.ammoDamage) + ' damage, ' +
        signed(ammo.shootSpeed, '') + ' velocity and ' + signed(ammo.knockBack, '') + ' knockback.' +
        ' Selected projectile: ' + (result.converted || ammo.projectile) + '. Firing effects can change this selection.'));
      const consumption = [];
      if (!ammo.consumable) consumption.push('This ammunition is nonconsumable.');
      else {
        if (stats.ammoTiming) consumption.push('Only the ' + stats.ammoTiming + ' shot of each use can consume ammo.');
        if (stats.ammoSavings || result.quiverSave || gearSave) {
          const spent = (1 - (stats.ammoSavings || 0)) * (1 - (result.quiverSave || 0) / 100) * (1 - gearSave / 100);
          const sources = [stats.ammoSavings && 'weapon', result.quiverSave && 'shared quiver roll', gearSave && 'equipment'].filter(Boolean);
          consumption.push('Ammo saved (' + sources.join(', ') + '): ' + round(100 * (1 - spent)) + '% before other effects.');
        }
      }
      if (consumption.length) details.append(element('p', 'shots', consumption.join(' ')));
    } else if (stats.usesAmmo) details.append(element('p', 'shots', 'Base weapon only. Ammo damage and effects are excluded.'));
    if (stats.noSpeed && !sample) details.append(element('p', 'shots', 'This damage class ignores equipment attack speed. Weapon modifiers still affect base timing.'));
    if (!result.trialSize && stats.extraDamage) details.append(element('p', 'shots', 'Not counted: ' + stats.extraDamage));
    const steps = element('ul', 'breakdown');
    const step = text => steps.append(element('li', null, text));
    if (result.estimate === null) {
      step('Comparisons use ' + result.damage + ' damage per hit before critical strikes. Attack speed does not affect this ranking.');
      if (result.type === 'rogue') step('Assumes zero stealth and excludes stealth strikes.');
    } else if (result.trialSize) {
      step('The server counted hits for ' + stats.trial.seconds + ' seconds from first use with replenished resources. Startup and recovery affect this window. Damage over time is excluded.');
      step('Changes to speed, trajectory, summon slots and conditional effects are not replayed.');
      step(round(result.meanHit) + ' average damage including crits × ' + round(result.hitsPerSecond) +
        ' recorded hits per second ≈ ' + Math.round(result.estimate) + ' DPS.');
    } else if (sample) {
      step(stats.projectilePattern);
      const { cooldown, updates, lifetime } = stats.simulation;
      if (sample.casts) {
        step('Continuous channel with sufficient mana. One cast every ' + result.cycleFrames + ' ticks. Each snowflake lasts ' +
          lifetime + ' ticks and can hit the target every ' + cooldown + ' ticks.');
        step('After 10 warm-up casts, ' + sample.casts + ' casts produced ' + sample.hits + ' direct hits at ' + result.damage +
          ' damage and ' + sample.volleys + ' star volleys. Stars can spawn every 240 ticks per flake and arm after 90 updates.');
        step(sample.stars + ' star hits at ' + Math.floor(result.damage / 2) + ' damage each, including late hits from those casts.');
      } else {
        const window = sample.cycle ? 'One cycle from launch' : 'After one second of warm-up';
        step(window + ' · ' + sample.hits + ' direct hits in ' + round(sample.ticks / 60) + ' seconds' +
          (sample.recovery ? ' including ' + sample.recovery / 60 + ' seconds of recovery.' : ' of active flight.') +
          ' Excludes extra yoyos and counterweights.');
        const groups = new Map();
        for (const part of sample.extras) {
          if (!groups.has(part.label)) groups.set(part.label, { count:0, total:0, alwaysCrit:part.alwaysCrit });
          const group = groups.get(part.label);
          group.count += part.count;
          group.total += part.count * secondaryDamage(part, result.damage);
        }
        for (const [label, group] of groups) {
          step(label + ' · ' + round(group.count) + ' expected ' + (group.count === 1 ? 'hit' : 'hits') + ' at ' +
            round(group.total / group.count) + ' average damage before crits.' + (group.alwaysCrit ? ' Always crits.' : ''));
        }
        step(cooldown + ' updates between eligible hits at ' + updates + ' per tick. Melee speed affects steering (' +
          round(sample.speed) + ' px per update at top speed). Rebounds can delay contact.');
      }
      step(round(result.meanHit) + ' average damage including crits × ' + round(result.hitsPerSecond) +
        ' hits per second ≈ ' + Math.round(result.estimate) + ' DPS.');
    } else {
      step('Assumes continuous primary attacks with sufficient resources.');
      const basis = stats.timing === 'holdout' ? 'Held attack' : 'Full cycle including recovery';
      step(basis + ' · 60 × ' + result.cycleUses + (result.cycleUses === 1 ? ' use ÷ ' : ' uses ÷ ') + result.cycleFrames + ' ticks ≈ ' + round(result.usesPerSecond) + ' uses per second.');
      step(result.damage + ' damage × ' + round(result.damagePerUse / result.hitsPerUse) + ' average damage share × ' +
        round(result.critMultiplier) + ' critical multiplier ≈ ' + round(result.meanHit) + ' damage per hit.');
      step(round(result.meanHit) + ' × ' + round(result.hitsPerSecond) + ' hits per second ≈ ' + Math.round(result.estimate) + ' DPS.');
    }
    if (modifier?.damage || result.damageBonus) {
      step('Damage: ' + stats.damage + (modifier?.damage ? ' × ' + modifier.damage + ' (' + modifier.name + ') = ' + result.itemDamage : '') +
        (result.damageBonus ? ', then ' + signed(result.damageBonus, '%') + ' ' + result.type + ' damage = ' + result.weaponDamage : ''));
    }
    if (result.canCrit && result.crit !== result.baseCrit) {
      step('Critical chance: ' + result.baseCrit + '% base' + (modifier?.crit ? ' ' + signed(modifier.crit, '%') + ' ' + modifier.name : '') +
        (result.critBonus ? ' ' + signed(result.critBonus, '%') + ' equipment' : '') + ' = ' + round(result.crit) + '%');
    }
    if (modifier?.speed || result.speedBonus || stats.primaryUseSpeed) {
      step('Use time: ' + stats.useTime + (modifier?.speed ? ' × ' + modifier.speed + ' (' + modifier.name + ') = ' + result.itemUseTime : '') +
        (stats.primaryUseSpeed ? ' ÷ ' + stats.primaryUseSpeed + ' for primary fire' : '') +
        (result.speedBonus ? ' ÷ ' + round(1 + result.speedBonus / 100) + ' for ' + signed(result.speedBonus, '%') + ' speed' : '') +
        (result.speedBonus || stats.primaryUseSpeed ? ' = ' + result.useTime : '') + ' frames');
    }
    if (result.mana !== null && result.mana !== stats.mana) {
      step('Mana cost: ' + stats.mana + (modifier?.mana ? ' × ' + modifier.mana + ' (' + modifier.name + ') = ' + result.itemMana : '') +
        (result.mana !== result.itemMana ? ', then ' + signed(-result.manaCost, '%') + ' mana cost = ' + result.mana : ''));
    }
    const source = element('p', 'recipe-source', 'Base stats from the game registry' + (stats.corrected ? ', with reviewed weapon details' : '') + '.');
    if (stats.reviewSources) {
      const { terraria, calamity } = versions.targetVersions;
      const labels = { damage: 'damage', knockback: 'knockback', useTime: 'item use time', contact: 'direct hits per animation', projectiles: 'projectiles per use', projectilePattern: 'projectile behavior' };
      const fields = Object.entries(labels).filter(([key]) => stats.reviewedFields.includes(key)).map(([, label]) => label);
      const checked = fields.length ? capitalize(listed(fields)) : 'Weapon details';
      source.append(' ' + checked + ' checked for Terraria ' + terraria + ' and Calamity ' + calamity + '.');
      for (const url of stats.reviewSources) {
        const title = decodeURIComponent(url.split('/').pop()).replaceAll('_', ' ');
        const link = element('a', null, title);
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener';
        source.append(' ', link);
      }
    }
    loadoutResult.append(head);
    if (stats.note) loadoutResult.append(element('p', 'loadout-note', stats.note));
    loadoutResult.append(grid, estimate);
    details.append(steps);
    if (stats.timingSource) details.append(element('p', 'recipe-source', stats.timingSource));
    loadoutResult.append(source);
  }
  function renderBonuses(armor, accessories, effects, result, prefixes) {
    loadoutBonuses.replaceChildren(element('h3', null, 'Equipment bonuses'));
    const sources = [...(armor ? [{ name: armor.name, effects: armor.variant.effects, notes: armor.variant.notes, source: armor.entry.source }] : []),
      ...accessories.map(item => ({ name: item.name, effects: item.effects, notes: item.notes, source: item.source }))];
    for (const item of accessories) {
      const prefix = prefixes.get(item.gameId);
      if (prefix) sources.push({ name: prefix.name + ' · ' + item.name, effects: prefix.effects, notes: [], source: 'prefix' });
    }
    if (!sources.length) {
      loadoutBonuses.append(element('p', 'loadout-empty', 'No armor or accessories selected. Choose them above to add their bonuses.'));
      return;
    }
    if (armor) loadoutBonuses.append(element('p', 'loadout-armor-name', armor.name + (armor.variant.name ? (armor.variant.requires ? ' · ' : ' · with ') + armor.variant.name : '')));
    if (accessories.length) loadoutBonuses.append(element('p', 'loadout-accessory-names', accessories.map(item => [prefixes.get(item.gameId)?.name, item.name].filter(Boolean).join(' ')).join(' · ')));
    const keys = Object.keys(effects).filter(key => effects[key]).sort((a, b) => effectRank(a) - effectRank(b));
    if (keys.length) {
      const ul = element('ul', 'effects');
      for (const key of keys) {
        const li = element('li', result && affectsWeapon(key, result) ? 'applies' : null);
        li.dataset.effect = key;
        // Hovering a total shows where it comes from.
        li.title = sources.filter(source => source.effects[key]).map(source => source.name + ' ' + effectValue(key, source.effects[key])).join(', ');
        const value = key === 'damageReduction' ? effectiveReduction(effects[key]) : effects[key];
        li.append(element('span', null, effectLabel(key)), element('strong', null, effectValue(key, value)));
        ul.append(li);
      }
      loadoutBonuses.append(ul);
      if (effects.damageReduction > 0) {
        loadoutBonuses.append(element('p', 'effects-key', 'Calamity applies diminishing returns to the combined ' +
          round(effects.damageReduction) + '% damage reduction from equipment. The total above includes that adjustment.'));
      }
      if (result && keys.some(key => affectsWeapon(key, result))) loadoutBonuses.append(element('p', 'effects-key', 'Highlighted bonuses change this weapon’s stats.'));
    }
    for (const source of sources.filter(entry => entry.notes.length)) {
      loadoutBonuses.append(element('h4', null, source === sources[0] && armor ? 'Other ' + armor.name + ' effects' : source.name));
      const notes = element('ul', 'armor-notes');
      for (const note of source.notes) notes.append(element('li', null, note));
      loadoutBonuses.append(notes);
    }
    const hosts = [...new Set(sources.map(source => source.source === 'prefix' ? 'in-game prefix samples' : sourceLabels[source.source] || 'the wikis'))];
    if (armor?.variant.reviewedSplit) hosts.push('reviewed in-game equipment tests');
    loadoutBonuses.append(element('p', 'recipe-source', 'Bonuses from ' + hosts.join(' and ') + '.'));
  }
  function renderCompare(weapon, current, effects) {
    loadoutCompare.replaceChildren();
    if (!weapon) { compareNote.textContent = ''; return; }
    const options = modifiersFor(loadout.weapons[weapon.name]);
    if (!options.length) {
      compareNote.textContent = 'This weapon cannot have modifiers.';
      return;
    }
    const rows = [null, ...options].map(modifier => ({ modifier, result: finalStats(weapon, modifier, effects) }));
    const perSecond = rows[0].result.estimate !== null;
    const score = row => perSecond ? row.result.estimate : row.result.damage;
    const baseline = score(rows[0]);
    rows.sort((a, b) => score(b) - score(a) || (a.modifier?.name || '').localeCompare(b.modifier?.name || '', 'en'));
    compareNote.textContent = options.length + ' compatible modifiers with the equipment above, sorted by ' +
      (perSecond ? 'estimated damage per second.' : 'damage per hit.') + ' Select one to equip it.';
    const canCrit = rows[0].result.canCrit, mana = rows[0].result.mana !== null;
    const otherFields = ['velocity', 'size', 'stealth'], other = options.some(modifier => modifierSummary(modifier, otherFields));
    const table = element('table', 'compare-table'), head = element('tr');
    for (const label of ['Modifier', perSecond ? 'Damage' : 'Damage per hit', ...(canCrit ? ['Crit'] : []), 'Use time', 'Knockback', ...(mana ? ['Mana'] : []), ...(other ? ['Other'] : []),
      perSecond ? 'Est. DPS' : 'Change']) {
      const th = element('th', label === 'Other' ? 'other' : null, label); th.scope = 'col'; head.append(th);
    }
    const thead = element('thead'); thead.append(head);
    const tbody = element('tbody');
    for (const { modifier, result } of rows) {
      const tr = element('tr', (modifier?.id || '') === (current?.id || '') ? 'current' : null);
      tr.dataset.modifier = modifier?.id || '';
      const pick = element('button', 'pick', modifier ? modifier.name : 'None');
      pick.type = 'button';
      pick.title = modifier ? modifierSummary(modifier) : 'No modifier';
      pick.addEventListener('click', () => selectModifier(modifier?.id || ''));
      const name = element('td'); name.append(pick); tr.append(name);
      const cell = text => tr.append(element('td', null, text));
      cell(String(result.damage));
      if (canCrit) cell(round(result.crit) + '%');
      cell(String(result.useTime));
      cell(round(result.knockback));
      if (mana) cell(String(result.mana));
      if (other) tr.append(element('td', 'other', (modifier && modifierSummary(modifier, otherFields)) || '—'));
      const change = baseline ? Math.round((score({ result }) / baseline - 1) * 1000) / 10 : 0;
      const last = element('td', 'score');
      if (perSecond) last.append(element('strong', null, String(Math.round(result.estimate))), ' ');
      last.append(element('span', 'change' + (change > 0 ? ' up' : change < 0 ? ' down' : ''), change ? signed(change, '%') : '±0%'));
      tr.append(last);
      tbody.append(tr);
    }
    table.append(thead, tbody);
    loadoutCompare.append(table);
  }

  return { renderResult, renderBonuses, renderCompare };
}
