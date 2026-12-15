# Class Atlas

Class Atlas is a Terraria and Calamity equipment guide. [Open Class Atlas on GitHub Pages](https://rcarrillopacheco.github.io/class-atlas/).

> [!WARNING]
> The game data was collected on **Terraria 1.4.4.9** with **Calamity Mod 2.2.4** (tModLoader 2026.10.3.1, Calamity Mod Music 2.1). Class Atlas uses a fixed snapshot and does not update automatically. Stats, recipes, drops and progression may differ on other patches.

The offline guide shows the supported versions. The build checks catalog versions against the [snapshot manifest](data/versions.json).

The [game-file reference](reference/README.md) identifies the exact-version files available locally for item descriptions, stats, recipes, and behavior. The [weapon reviews](data/stats-overrides.json) identify which fields have been checked and link their supporting sources. Earlier reviews use the public Calamity 2.2.2 source snapshot and the two subsequent hotfix notes. Other imported records retain their wiki sources and may still reflect newer Terraria values.

See the [project plan](docs/game-data-plan.md) for priorities and acceptance criteria and the [handoff](docs/game-data-handoff.md) for the next task.

Use `npm run effects:measure` in the prepared [game environment](reference/README.md) to measure equipment hooks on a disposable world. Compare its candidate with [saved equipment observations](data/game/equipment-effects.json). The offline app only uses reviewed bonuses. Conditional and unstable results require review.

Loadout estimates single-target damage against zero defense using the gear and ammunition you choose. Check the assumptions shown with each result. For attacks without a supported rate, compare damage per hit.

**Stationary target** appears for Snowstorm Staff, all 39 yoyos and weapons with lab trials. Pick a small (16 px), medium (32 px, default) or large (64 px) square enemy. The size follows your saved build and affects simulated and lab estimates. Open **Detailed stats & equipment bonuses** and expand **Calculation details** to see the hit counts and exclusions.

Snowstorm Staff assumes continuous mana and counts delayed ice stars from 30 casts after warm-up. Flakes push each other away, so a small target can take fewer hits.

**Compare using lab DPS** lets you try a recorded hit rate for attacks that normally show damage per hit. Loadout shows the base result before critical hits, the range across three ten-second runs, the starting distance, input and any required ammo. For the 20 highest medium-target results, a separate 30-second check shows how startup or recovery affects the average. Comparisons use ten seconds from first use. Choose the indicated ammo and target size, then check the box to use your damage and crit bonuses. The setting follows the build across weapons. Speed, aim, summon count and other behavior stay fixed at the lab conditions. All 454 weapons that normally show damage per hit have trials at every size. Missing or inconsistent hits and incompatible ammo fall back to damage per hit. These short, stationary tests can overstate sustained damage against moving enemies.

Most yoyos count five seconds of active flight after a one-second warm-up. Oblivion and Burning Revelation use a full attack cycle, including Oblivion’s five-second recovery after shattering. The breakdown separates direct contacts from effects such as beams, orbs and explosions. Fractional hits are averages. A yoyo that returns to the target before each cooldown ends can show the same DPS at every size.

The model assumes one yoyo, one stationary enemy and a clear path. It excludes extra yoyos, counterweights, damage over time and ordinary rethrows. Sulphurous Grabber uses normal flight without the temporary boost from catching a bubble. Moving enemies can take far fewer hits from overlapping attacks, especially Ozzathoth’s orbs.

## Plan a playthrough

Select your class and latest milestone in Equipment, then open **Overview**. Check your build, compare individual upgrades and review the first unchecked encounter in guide order. The checklist is a general preparation aid. Optional encounters may be skipped. Upgrade ideas rank one change at a time by damage, defense or movement speed. An accessory suggestion needs an empty slot. Check the item’s requirements and conditional effects before committing to a change.

Press **/** or choose **Search everything** to look across classes, milestones, sources and ingredients. Search accepts partial names, initials and small spelling errors. Enable **Hide later milestones** in the progression panel to limit planner search to eligible gear and advance with the arrows. The source explorer, saved targets and world settings remain full references.

Open equipment details to **Track**, **Plan** or **Compare** an item. Comparison keeps the most recent three choices. **Tracked items** shows goals and single-batch recipes that may fit recorded stock. Verify the station, recipe conditions and alternatives before crafting. Use **Plan** to set a quantity, choose a recipe or accepted group member, and expand ingredients down to the materials you intend to gather. Each plan totals remaining quantities separately. Owned quantities, tracked items and encounter checklists are shared across saved worlds in the same browser.

**Saved builds** in Loadout compares stats at save time. Save named copies, duplicate or rename them, and load a copy to recalculate under current world conditions. Export and import a single build as JSON. Item, progression and build links use URL fragments. Progression links carry the class and milestone. Links from offline copies point to the published site and require a deployment with planner support. **Combat scenario** applies hypothetical damage and critical bonuses and subtracts half the entered effective defense from the average hit before critical strikes. Snowflakes and ice stars receive separate reductions. This approximation leaves the standard estimate unchanged.

## Browse equipment

The catalog opens with all classes, all milestones, weapons and armor. In Guide mode, use **From stage** and **Through stage** above the Equipment filters or in the Loadout gear picker. Both stages are included. Leave either end open with **Beginning** or **End**, or choose the same stage twice for one milestone. **Reset range** keeps your search and sort. With future stages hidden, it keeps the upper limit. Each tab keeps its own lower bound. The upper bound is shared with Crafting. Use **New here** to focus on one milestone or **Range** to select two endpoints in either order. The arrows step between milestones. Phase headings select a whole phase in Equipment and Loadout.

Equipment shows estimated DPS beside weapon damage. Choose **Types & sort → Estimated DPS (highest first)** to rank matching weapons above other items. These estimates use no gear bonuses, zero defense and standard ammo where available. Expand the row to check ammo and trial conditions. Lab estimates use ten seconds from first use. Simulations and trials use the medium target. Use Loadout for your own gear and ammo.

On phones, expand **Types & sort** to change categories or ordering. Use **Compact** to reduce row spacing. Use the category buttons to include accessories, wings, tools or ammo. Search by name, type or effect. **More filters** includes weapon subtypes, numeric thresholds, equipment effects and origin. Equipment effects must occur together on one variant. Text-only effects remain searchable. Click a row’s details for acquisition requirements and recipes.

## Build a loadout

Select a slot to browse replacements or choose a category and add items directly. Accessories fill the next empty slot. To replace a conflicting item, select its slot. Turn off class relevance for utility accessories. Wings have their own category. Ammo choices follow the equipped weapon. The number in parentheses beside an estimate is the change from your current build in the same units.

Browsing earlier milestones or another class keeps equipped items for comparison. **Undo** reverses the last build change. The current build, class and latest milestone stay in this browser when local storage is available. Searches, custom ranges and fine filters are temporary. Exporting a world profile does not export gear.

Crafting offers **Find recipes & sources** across the full snapshot and **Browse materials** for the selected class and progression.

Guide groups gear by the earliest modeled milestone under the conditions shown. Check the listed discoveries, difficulty and alternatives. Music recordings have their own group when you clear phase and milestone filters. Tools include grappling hooks, buckets, sponges, laboratory finders, wiring, painting and golf equipment.

Local sprites include work by Re-Logic, Calamity and Calamity Mod Music artists and tModLoader contributors. See the [gear extraction notes](reference/README.md#extract-local-gear) before distributing a build containing these assets.

## My World

Guide mode follows the ordered milestones. Open **My World** in the header and switch Progress to **My World** to choose world evil, difficulty, Calamity mode, ore progression, completed encounters and schematic discoveries. Check earlier bosses individually. In vanilla ore progression mark the highest altar broken. Existing view filters narrow this list further.

A modeled route uses the selected conditions and registered dependencies. A guide-only entry relies on its catalog milestone. Search the objectives by boss, vendor, event, discovery or track. Filtering preserves your selections. Mark the highest Angler and golf thresholds reached. A recording requires a blank Music Box and access to the matching track. The explorer keeps reference routes visible and flags incompatible conditions. Confirm discoveries, events and vendor access separately. Locked containers also require a route to the key. Calamity mode checks reviewed Revengeance and Death requirements. Special seed rewards remain visible for reference. Unverified dynamic conditions may still leave a route incomplete.

Settings stay in the browser when storage is available. Export and import a JSON profile to move between copies of the offline file. Use **Saved worlds** to name and restore progress snapshots. Reset asks for confirmation before restoring Guide defaults. Loadout keeps equipped choices when a profile changes and labels those outside progress.

## Development

Run `npm run progression:analyze -- --class rogue` to compare candidate unlocks with the equipment guide. Add `--difficulty Expert` or `--difficulty Master` to follow difficulty-specific drops and treasure bags. Classic is the default. For a dependency trace, run `npm run progression:analyze -- --item CalamityMod/GildedDagger`. The [progression review guide](docs/catalog-and-build.md#review-progression-candidates) explains the assumptions and gaps.

Use `npm run data:audit` for a JSON inventory of catalog coverage and unresolved records. The [local export workflow](reference/README.md#verify-the-game-registry) describes how to stage and compare game data without network access. The offline build uses the checked-in registry. The audit's `accessoryReview` compares immediate equip samples with Loadout after overrides. It reports matching fields, differences, unobserved catalog fields and accessories awaiting functional tests. The separate `worldEffects` report compares disposable-world observations by piece ID and lists conflicts, scaled movement, unobserved effects and unstable cases. These samples do not change Loadout automatically.

Start with the [architecture guide](docs/architecture.md) to decide where a change belongs. See the [contributing guide](CONTRIBUTING.md) for catalog edits and pull requests. Coding agents should also read the [repository instructions](AGENTS.md).

Use Node.js 20 or newer. No package installation is required. From the project directory, run `node scripts/build.cjs` to build and `node --test` to test the build. With npm installed, you can also use these shortcuts:

- `npm run build` to generate the self-contained HTML file and report its size in bytes.
- `npm test` to rebuild and check the filters, milestone grouping, collapse controls, recipes, crafting guide, and loadout tool.

For offline use, build the app and open `dist/Class Atlas.html` directly in your browser. The file includes its images and data. Long lists fill in batches, and searches cover the full catalog immediately. External source links require a connection. Git ignores the generated `dist/` directory.

On pushes to `main`, GitHub Actions builds and tests the app, then publishes the generated HTML to GitHub Pages.

## Where to make changes

| Location | Contents |
| --- | --- |
| src/index.html | Page layout, guide notes, wiki credits, and build insertion points |
| src/app.js, src/styles.css | View navigation, page layout, shared controls and themes |
| src/equipment/, src/crafting/, src/loadout/ | Each view’s markup, styles and behavior. Loadout also separates stat calculations from result rendering |
| src/shared/ | Catalog lookups, progression helpers and shared DOM elements |
| src/planner.js | Overview, catalog search, inventory and recipe planning, saved snapshots and sharing |
| src/theme.js, src/art.js | Theme preference and decorative artwork |
| data/classes.json | Class order, display names, damage types and weapon filter labels |
| data/equipment/ | One folder per class with weapons and armor. Shared milestones, wiki links and sprites for armor live in data/equipment/armor.json |
| data/equipment/gear.json | Registry gear keyed by persistent ID with local sprites and English descriptions |
| data/progression/gear.json | Guide milestones, conditional access, fallback routes and difficulty restrictions for imported and local gear |
| data/phases.json | Ordered phases and their milestones |
| data/game/registry.json | Loaded item IDs, base fields, recipe groups, and active recipes from the supported game and mod |
| data/crafting/transformations.json, data/crafting/materials.json | Wiki comparison snapshot, material labels, wiki links, and icons |
| data/recipe-overrides.json | Manual recipe and material fixes, kept across re-fetches |
| data/loadout/weapon-modifiers.json, data/loadout/armor-stats.json, data/loadout/modifiers.json | Per-weapon modifier sets, armor effects, and modifier definitions for the loadout tool |
| data/loadout/accessories.json | Generated combat accessories and their stat effects for the loadout tool |
| data/stats-overrides.json | Manual weapon stat, armor effect, and accessory fixes, kept across re-fetches |
| assets/sprites/ | Original item images grouped by game; material icons live in assets/sprites/materials/ and accessory icons in assets/sprites/accessories/ |
| scripts/catalog.cjs | Catalog paths and readers shared by the build and wiki importers |
| scripts/build.cjs, scripts/build/ | Build entry point, catalog loaders for each feature, and the single-file packager |
| scripts/fetch-recipes.cjs | Refreshes the comparison snapshot of transformations and material metadata from the wikis |
| scripts/fetch-stats.cjs, scripts/effects.cjs, scripts/wiki.cjs | Refreshes the loadout data from the wikis, turns bonus text into stat effects, and holds the shared wiki helpers |
| scripts/fetch-accessories.cjs | Refreshes the accessory list and icons from the wikis |
| tests/ | Regression checks |
| dist/ | Generated app for local preview and offline use (ignored by Git) |

To add equipment, follow the [catalog editing steps](CONTRIBUTING.md#add-or-correct-equipment). For a weapon, verify its base stats and primary attack timing against the supported releases, then link the evidence in its [weapon review](CONTRIBUTING.md#review-weapon-stats). Run `npm test` to rebuild the offline app and check the change.


## Summoner data

Edit summon weapons in `data/equipment/summoner/weapons.json`. Each weapon has a kind (Minion, Sentry, Whip, or Special) and a local sprite path. Their item sprites live in `assets/sprites/summoner/`. Edit `data/equipment/summoner/armor.json` for class-specific notes. Its names and origins reference shared entries in `data/equipment/armor.json`, which supply milestone, sprite, and wiki link. Class IDs and weapon kinds are registered in `data/classes.json`.

## Ranged data

Edit ranged weapons in `data/equipment/ranged/weapons.json`. Each weapon has a kind (Bow, Gun, Launcher, Flamethrower, or Other), and repeaters count as bows. Their item sprites live in `assets/sprites/ranged/`. Edit `data/equipment/ranged/armor.json` for ranged notes on the shared armor sets, which works like `data/equipment/summoner/armor.json`. To add a filter, add its kind and display label to the ranged entry in `data/classes.json`.

## Rogue data

Edit `data/equipment/rogue/weapons.json` for all 149 registered Rogue weapons, including the dual-purpose Spadefish (Bomb, Boomerang, Dagger, Javelin, Spiky Ball, or Other Rogue). Sprites are in `assets/sprites/rogue/`. The 22 armor entries in `data/equipment/rogue/armor.json` reference shared armor. All 149 weapons have reviewed milestones under the default guide order. For the 52 routes that require extra conditions, use My World to mark access to vendors, locations, events and schematics. Weapon notes explain the relevant drops and ingredients. The crafting guide includes registered Rogue recipes and their schematic requirements. Loadout models normal attacks at zero stealth. By default it estimates DPS for 133 Rogue weapons and compares damage per hit for 16 with variable attack timing. Expand the calculation to see which hits count.

## Melee data

Edit `data/equipment/melee/weapons.json` for melee weapons and `data/equipment/melee/armor.json` for the class notes on shared armor sets. Melee sprites live in `assets/sprites/melee/`. The catalog uses the [Terraria 1.4.4.9 weapon list](https://terraria.wiki.gg/wiki/Melee_weapons?oldid=954136) and the [Calamity weapon list](https://calamitymod.wiki.gg/wiki/Melee_weapons?oldid=271409). Each phaseblade and phasesaber has its own entry and recipe. Prismatic Breaker shares one recipe across Melee and Ranged.

## Recipes and the crafting guide

Crafted weapons get a Recipe dropdown. The Crafting guide lists their ingredients and stations and links back to each weapon. The **Recipes and acquisition sources** explorer searches registered recipes, conditional enemy drops, developer rewards, chest loot, growth sites, shop stock, fishing, Angler rewards, direct Shimmer mappings and Exhume upgrades across classes and milestones. Follow a source to see its other items. Conditions can be incomplete, especially for custom rules. Run `npm run --silent acquisition:build` to print the source index and omitted outcomes as JSON. Armor and linked accessory rows open their component recipes there. Follow an ingredient, station or group to its alternatives and uses. Back retraces the chain. The explorer shows raw registered recipes, while the filtered weapon guide combines three sources.

- The [game registry](data/game/registry.json) supplies registered recipes for equipment across all classes. Each recipe records persistent item IDs, quantities, accepted groups, required tile types, and conditions. Each equipment weapon supplies its persistent `gameId` for recipe lookup. Both views display world and schematic conditions.
- Both views use the game registry for direct Shimmer and Exhume conversions. Run `npm run data:audit` to compare these with the [wiki snapshot](data/crafting/transformations.json). Unmatched wiki conversions stay in the review report. [Material metadata](data/crafting/materials.json) supplies labels, icons, and links. An ingredient without a saved icon displays its initial.
- [Overrides](data/recipe-overrides.json) are applied last. Under `recipes`, map a result name to a replacement recipe list or to `null` to hide it. Each recipe takes `amount`, `station` (one name or a list), `ingredients`, optional `conditions` (display strings), and `source`. An ingredient is `{"name":"Hellstone Bar","amount":17}` or `{"any":["Demon Bow","Tendon Bow"],"amount":1}`. Use `materials` to correct a label, group, link, or sprite.

Run `npm run wiki:gaps` offline to list catalog IDs with missing indexed acquisition sources, approximate milestones, missing weapon reviews or stale evidence. The index includes reviewed fishing, Angler, rotating merchant, chest, plant growth and developer reward sources. A source records a possible acquisition method. Its presence does not establish full access, item availability in every world or a confirmed progression milestone. The audit separates `noRegisteredSource` from `noKnownSource`, which also accounts for these reviewed routes. Use `npm run wiki:refresh -- --item CalamityMod/GildedDagger` to request a specific linked page. Use `npm run wiki:refresh -- --changed` to refresh previously cached records whose local game facts or links changed. Neither command starts a site crawl. Review the returned evidence file against both target releases before editing the catalog.

Use the [game export instructions](reference/README.md#verify-the-game-registry) to verify a discrepancy on the pinned patch. An ordinary build reads the saved registry with Node alone. Use `npm run fetch-recipes` for an intentional wiki refresh of transformations and material metadata.

## Loadout data

The Loadout view combines one weapon with a modifier, an armor set, and accessories, then shows the final damage, critical strike chance, use time, knockback, mana cost, velocity, and estimated DPS when the hit rate is supported. Otherwise it compares damage per hit. Use **Wiki ↗** beside an item in the picker or your build to open its wiki page in a new tab without changing gear. When no page is listed, the link searches the wiki by item name. From stage and Through stage narrow the gear choices without removing equipped items. Sort weapons, armor, accessories or wings by estimated DPS in either direction using the current build. Items with only damage per hit appear last. The weapon, modifier, armor, and accessory choosers can be searched and show the estimate each option would give, and suggestions rank the available accessories by how much they raise it.

- Each weapon’s `gameId` selects an initialized item in `data/game/registry.json`. Loadout reads damage, knockback, attack timing, mana, shot speed, and damage class from that sample. Critical chance includes the player’s base 4% plus the item bonus. Summon weapons omit critical chance. The atlas groups true melee under melee, whips under summon, and Prismatic Breaker under melee for loadout calculations.
- `data/loadout/weapon-modifiers.json` preserves imported modifier groups for review. The picker and comparisons use the registry’s tested per-item eligibility. Shared armor records list their individual piece IDs in `gameIds`.
- For reviewed primary attacks, `useTime` measures frames between uses within an animation. Optional `useAnimation`, `useLimitPerAnimation`, and `reuseDelay` describe burst duration, maximum uses per burst, and the recovery in frames. Loadout includes recovery in sustained uses per second. A reviewed `primaryUseSpeed` multiplies attack speed for normal primary fire before tick rounding.
- Set `contact` to `swing`, `thrust` or `whip` for a reviewed direct attack that counts one hit per animation. Item timers within that animation do not add hits. Record separate projectile or on-hit effects left out of the calculation in `extraDamage`.
- A reviewed weapon can also list `projectiles`, what one use releases. Set `floorDamage` on a projectile when the game truncates its fractional damage after scaling, as with Cursed Dagger’s side throws. Each entry has a `count`, a player-facing `label`, an optional `damage` multiplier for each shot, and `every` when the shots come only once every so many uses. `hitLimit` caps the hits per second one enemy can take, for projectiles that share a hit cooldown. `extraDamage` describes damage the estimate leaves out, such as explosions, bounces and debuffs. The build accepts `projectiles` and `hitLimit` only with a review that covers them.
- Run `npm run estimates:audit` to inspect classifications and timing by game ID. Held attacks without reviewed timing default to damage per hit. The trials section lists lab coverage by size and IDs that still lack repeatable hits. Open Calculation details to see the timing, critical multiplier, ammunition and exclusions. A sourced `holdoutInterval` can specify constant ticks, adjusted `useTime` or prefixed `animation`. For a fixed projectile cooldown, `holdoutCooldownExtraFrames` gives the additional frames after the weapon’s modified item time. Use `projectilePattern` to explain variable hit counts. Use `channelTiming` when charge, return time or target contact also prevents a reliable attack rate. Loadout shows that explanation and compares modifiers by damage per hit.
- `data/loadout/armor-stats.json` maps each shared armor entry to its `variants`, one per headpiece for multi-class sets. A variant has a `name`, its full-set `effects`, and `notes` for bonus lines that are not plain stat changes.
- `data/loadout/modifiers.json` lists weapon modifiers with their multipliers (`damage`, `speed` as a use-time multiplier, `knockback`, `mana`, `velocity`, `size`, `stealth`) and flat `crit` bonus, plus the original group definitions. The build reconciles all 81 definitions with loaded game multipliers and reviewed differences in `data/stats-overrides.json`. Compatibility excludes zero-weight Horrible and keeps the Rogue pool separate. It does not predict reforge order or probabilities.
- `data/loadout/accessories.json` lists combat accessories. Each has a `name`, `origin`, `url`, `phase`, `wings` when it is a pair of wings, its `effects` and `notes`, the wiki it came from as `source`, and an icon in `assets/sprites/accessories/` as `sprite`.
- `data/stats-overrides.json` is applied on top at build time. Under `weapons`, map a weapon name to the fields to change. Under `armor`, map an armor name to a replacement `{"variants": [...]}`. Under `accessories`, map an accessory name to the fields to change; a new name adds an accessory, which then needs every field. Use `null` to leave an entry out. Put manual corrections here, so they survive a registry or wiki refresh.

Armor and accessory effects share these keys — `defense`, `damage.<class>` and `crit.<class>` (where `<class>` is `all`, `melee`, `ranged`, `magic`, `summon`, or `rogue`), `speed.all`, `speed.melee`, `speed.whip`, `manaMax`, `manaCost` (percent cheaper), `minions`, `sentries`, `stealth`, `ammoSave`, `velocity.all`, `velocity.rogue`, `whipRange`, `moveSpeed`, `lifeMax` (flat HP), `lifePer100` (HP per complete 100 base HP), `lifeMultiplier` (equipment reset factor), `wingTime` (ticks), `lifeRegen` (HP per second), `damageReduction`, `armorPenetration`, and `aggro`. Reviewed local gear also supports additive `luck`. The build checks these values against the pinned equipment observations. Loadout combines generic and applicable class bonuses. It sums raw damage reduction points before applying Calamity’s adjustment once to positive totals (100 × total / (100 + total)).

Run `npm run fetch-stats` to refresh modifier sets, modifier definitions and armor effects. Each weapon's modifier set comes from the `{{modifier}}` note on its page, with a class default when there is none. Armor effects come from each set's "full set grants" summary, and robes and hats use their item tooltip. Vanilla data reflects Terraria 1.4.5, the version the Terraria wiki documents. Vanilla armor pages redirect to the Terraria wiki, so Calamity's changes to vanilla armor are not captured. The script ends with a list of anything it could not read.

Run `node scripts/fetch-accessories.cjs` (or `npm run fetch-accessories`) to refresh the accessories. The script lists accessories from the Terraria wiki's item data and the Calamity wiki's accessory categories, leaving out vanity items and Terraria 1.4.5 additions. Calamity accessories, and vanilla accessories with their own Calamity page, use that page's effect summary. Other vanilla accessories use their tooltip, or the bullet list at the top of their page when the tooltip has no numbers. An accessory is kept when it has a stat effect or a combat note, so this import omits wings with only flight stats. The build adds wings and utility gear from the local snapshot. Its phase comes from the wiki's Hardmode and post-Moon Lord flags, or a rarity of 10 or more, so the stage filter uses the three phases rather than exact milestones. The Terraria wiki documents 1.4.5, so the script lists any 1.4.5 stat change in a kept vanilla accessory's history that has no override yet; `data/stats-overrides.json` restores the 1.4.4.9 numbers, with a `reason` for each. Icon downloads work like `fetch-recipes`, with `--refresh-icons` and `--skip-icons`.

Each equipped accessory has its own modifier selector. The game export checks which modifiers each item accepts and samples their stat changes. These bonuses feed the estimate and modifier comparisons. Removing or replacing an accessory clears its modifier. The game sample records partial regeneration and friendly companions separately from HP per second and summon slots. Companion damage is outside the estimate.

Guide mode offers five to seven accessory slots. My World starts at five. The Demon Heart unlock applies in Expert and Master. Master and the Celestial Onion used outside Master share one slot. An Onion used in Master grants the Demon Heart unlock instead. Set character upgrades independently of boss kills. Locked accessories and modifiers stay available for restoration without contributing bonuses. Loadout enforces duplicate and wing restrictions and the incompatibilities reported by the game. Feather Crown conflicts with Moonstone Crown, and Profaned Soul Artifact conflicts with Profaned Soul Crystal. Choose the occupied slot to replace one with the other. Only the strongest glove speed bonus applies. Titan Glove and its upgrades grant a shared 10% true melee damage bonus. Elemental Gauntlet raises that total to 20%. Melee classes that ignore equipment speed still use modified weapon timing. Celestial Stone and Celestial Shell share their bonuses and equipping both reduces melee speed by 10%. Other upgrades may still stack in the estimate where the game limits them. Conditional effects, such as bonuses at night or below half health, stay in the notes.

The app rounds modified stats in single precision with ties to even. The loaded game determines compatibility even when a particular bonus rounds away. The estimate assumes an enemy with no defense. For a weapon with `projectiles`, it counts every listed projectile hitting, up to the `hitLimit`, and shows what one use fires and anything it leaves out. A direct attack counts one contact per animation. When a variable attack or an autonomous summon lacks a supported hit rate, Loadout compares damage per hit and explains why. The default estimate uses zero accumulated stealth, excludes stealth strikes and is hidden for minions and sentries. Lab trials can measure autonomous attacks. Weapons that use ammunition start with a base-only comparison. Selecting ammo adds its separately scaled damage, knockback and velocity to the estimate and modifier comparisons. My World marks modeled routes and leaves unverified ammo available for comparison. Follow the selected ammo’s recipe or source link when available. Loadout shows projectile selections from Player.PickAmmo and includes Sandgun bonuses. The three vanilla quivers add arrow damage independently and share one speed, knockback and conservation effect. Molten Quiver converts remaining ordinary wooden arrow projectiles. The estimate shows registered consumption timing and combines reviewed weapon, armor, accessory and shared arrow rolls by multiplying their chances of spending ammo. Later firing hooks, special ammo effects and other conservation rules can change the outcome.
