# Class Atlas

Class Atlas is a Terraria and Calamity equipment guide. [Open Class Atlas on GitHub Pages](https://rcarrillopacheco.github.io/class-atlas/).

The catalog targets Terraria **1.4.4.9** and Calamity **2.2.4**. Guide notes in the offline app show the supported pair. Each catalog file records both numbers in `targetVersions`. The build checks them against the [release manifest](data/versions.json). Equipment, class and phase files keep their records under `entries`.

The [weapon reviews](data/stats-overrides.json) identify which fields have been checked for that pair and link their supporting sources. The Calamity code snapshot is version 2.2.2. The two subsequent hotfixes addressed Providence crashes. Other imported records retain their wiki sources and may still reflect newer Terraria values.

## Development

Start with the [architecture guide](docs/architecture.md) to decide where a change belongs. See the [contributing guide](CONTRIBUTING.md) for catalog edits and pull requests. Coding agents should also read the [repository instructions](AGENTS.md).

Use Node.js 20 or newer. No package installation is required. From the project directory, run `node scripts/build.cjs` to build and `node --test` to test the build. With npm installed, you can also use these shortcuts:

- `npm run build` to generate the self-contained HTML file.
- `npm test` to rebuild and check the filters, milestone grouping, collapse controls, recipes, crafting guide, and loadout tool.

For offline use, build the app and open `dist/Class Atlas.html` directly in your browser. Git ignores the generated `dist/` directory.

On pushes to `main`, GitHub Actions builds and tests the app, then publishes the generated HTML to GitHub Pages.

## Where to make changes

| Location | Contents |
| --- | --- |
| src/index.html | Page layout, guide notes, wiki credits, and build insertion points |
| src/app.js, src/styles.css | View navigation, page layout, shared controls and themes |
| src/equipment/, src/crafting/, src/loadout/ | Each view’s markup, styles and behavior. Loadout also separates stat calculations from result rendering |
| src/shared/ | Catalog lookups, progression helpers and shared DOM elements |
| src/theme.js, src/art.js | Theme preference and decorative artwork |
| data/classes.json | Class order, display names, damage types and weapon filter labels |
| data/equipment/ | One folder per class with weapons and armor. Shared milestones, wiki links and sprites for armor live in data/equipment/armor.json |
| data/phases.json | Ordered phases and their milestones |
| data/crafting/recipes.json, data/crafting/materials.json | Generated weapon recipes, and the ingredients and stations they use |
| data/recipe-overrides.json | Manual recipe and material fixes, kept across re-fetches |
| data/loadout/weapon-stats.json, data/loadout/armor-stats.json, data/loadout/modifiers.json | Generated weapon stats, armor set effects, and weapon modifiers for the loadout tool |
| data/loadout/accessories.json | Generated combat accessories and their stat effects for the loadout tool |
| data/stats-overrides.json | Manual weapon stat, armor effect, and accessory fixes, kept across re-fetches |
| assets/sprites/ | Original item images grouped by game; material icons live in assets/sprites/materials/ and accessory icons in assets/sprites/accessories/ |
| scripts/catalog.cjs | Catalog paths and readers shared by the build and wiki importers |
| scripts/build.cjs, scripts/build/ | Build entry point, catalog loaders for each feature, and the single-file packager |
| scripts/fetch-recipes.cjs | Refreshes the recipe data and material icons from the wikis |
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

Edit `data/equipment/rogue/weapons.json` for the preliminary 84-weapon catalog (Bomb, Boomerang, Dagger, Javelin, Spiky Ball, or Other Rogue). Sprites are in `assets/sprites/rogue/`. The 20 armor entries in `data/equipment/rogue/armor.json` reference shared armor. The `approximate` flag identifies estimated unlock milestones; consult the linked wiki for exact acquisition requirements. Rogue recipes are not yet imported; the existing crafting guide remains available for the other classes.

## Melee data

Edit `data/equipment/melee/weapons.json` for melee weapons and `data/equipment/melee/armor.json` for the class notes on shared armor sets. Melee sprites live in `assets/sprites/melee/`. The catalog uses the [Terraria 1.4.4.9 weapon list](https://terraria.wiki.gg/wiki/Melee_weapons?oldid=954136) and the [Calamity weapon list](https://calamitymod.wiki.gg/wiki/Melee_weapons?oldid=271409). Each phaseblade and phasesaber has its own entry and recipe. Prismatic Breaker shares one recipe across Melee and Ranged.

## Recipes and the crafting guide

Crafted weapons get a Recipe dropdown. The Crafting guide view lists every ingredient and station those recipes use. Selecting one shows the atlas weapons that need it. Recipe data lives in three files:

- `data/crafting/recipes.json` holds a list of recipes. Each recipe names its `result`, the `amount` it makes, a `station` (a name, or a list when every station is required), its `ingredients`, and its `source`. An ingredient is `{"name": "Hellstone Bar", "amount": 17}`, or `{"any": ["Demon Bow", "Tendon Bow"], "amount": 1}` when the alternatives are listed in the recipe itself. An item may have several recipes. Only recipes whose result is an atlas weapon are shown, so other recipes can be kept for later use.
- `data/crafting/materials.json` describes each ingredient and station by name, with an optional `label`, `origin`, `url`, and `sprite`. A station can also have a `verb` to use in place of "Craft at", such as "Transmute in" for Shimmer. A recipe group such as `Any Iron Bar` lists its `members` and borrows the first member's icon. Atlas weapons used as ingredients need no entry, because they reuse their atlas sprite and link.
- `data/recipe-overrides.json` is applied on top of both files at build time. Under `recipes`, map an item name to a replacement list of recipes, or to `null` to hide its recipe. Under `materials`, map a name to the fields to change. Put manual corrections here, because the fetch script regenerates the other two files.

Run `node scripts/fetch-recipes.cjs` (or `npm run fetch-recipes`) to refresh the data from the wikis. Calamity wiki recipes take priority, including for vanilla items Calamity changes. Other vanilla recipes come from the Terraria wiki, which documents Terraria 1.4.5. Recipe groups are read from the Calamity wiki's Alternative crafting ingredients page. The script waits between requests, downloads only missing icons (add `--refresh-icons` to download all, or `--skip-icons` for none), and ends with a list of anything it could not resolve. To use another source, such as an in-game export, write recipes in the same shape to `data/crafting/recipes.json`, or add them through the overrides file. The build rejects any recipe whose ingredients or stations it cannot resolve.

## Loadout data

The Loadout view combines one weapon with a modifier, an armor set, and accessories, then shows the final damage, critical strike chance, use time, knockback, mana cost, velocity, and an estimate of damage per second. Its data lives in five files:

- `data/loadout/weapon-stats.json` maps each atlas weapon to its base `damage`, `useTime`, `knockback`, `crit`, `mana`, and `velocity`, its `damageType` (`melee`, `ranged`, `magic`, `summon`, or `rogue`), the `modifiers` set it can roll, and its `source`. A missing `crit` means the usual 4%.
- For reviewed primary attacks, `useTime` measures frames between uses within an animation. Optional `useAnimation`, `useLimitPerAnimation`, and `reuseDelay` describe burst duration, maximum uses per burst, and the recovery in frames. Loadout includes recovery in sustained uses per second.
- A reviewed weapon can also list `projectiles`, what one use releases. Each entry has a `count`, a player-facing `label`, an optional `damage` multiplier for shots weaker than the weapon, and `every` when the shots come only once every so many uses. `hitLimit` caps the hits per second one enemy can take, for projectiles that share a hit cooldown. `extraDamage` describes damage the estimate leaves out, such as explosions, bounces and debuffs. The build accepts `projectiles` and `hitLimit` only with a review that covers them.
- Some held weapons control their own firing interval. For a fixed projectile cooldown, `holdoutCooldownExtraFrames` gives the additional frames after the weapon’s modified item time. For variable attacks, `channelTiming` explains how charge or target contact affects the rate. Loadout shows that explanation and compares modifiers by damage per hit.
- `data/loadout/armor-stats.json` maps each shared armor entry to its `variants`, one per headpiece for multi-class sets. A variant has a `name`, its full-set `effects`, and `notes` for bonus lines that are not plain stat changes.
- `data/loadout/modifiers.json` lists weapon modifiers with their multipliers (`damage`, `speed` as a use-time multiplier, `knockback`, `mana`, `velocity`, `size`, `stealth`) and flat `crit` bonus, plus the `sets` of modifier groups each weapon type can roll. Vanilla modifiers follow Terraria 1.4.4.9, where summon weapons roll magic modifiers. Rogue modifiers come from the Calamity wiki.
- `data/loadout/accessories.json` lists combat accessories. Each has a `name`, `origin`, `url`, `phase`, `wings` when it is a pair of wings, its `effects` and `notes`, the wiki it came from as `source`, and an icon in `assets/sprites/accessories/` as `sprite`.
- `data/stats-overrides.json` is applied on top at build time. Under `weapons`, map a weapon name to the fields to change. Under `armor`, map an armor name to a replacement `{"variants": [...]}`. Under `accessories`, map an accessory name to the fields to change; a new name adds an accessory, which then needs every field. Use `null` to leave an entry out. Put manual corrections here, because the fetch scripts regenerate the other four files.

Armor and accessory effects use the same flat keys, so their bonuses add up: `defense`, `damage.<class>` and `crit.<class>` (where `<class>` is `all`, `melee`, `ranged`, `magic`, `summon`, or `rogue`), `speed.all`, `speed.melee`, `speed.whip`, `manaMax`, `manaCost` (percent cheaper), `minions`, `sentries`, `stealth`, `ammoSave`, `velocity.all`, `velocity.rogue`, `whipRange`, `moveSpeed`, `lifeMax`, `lifeRegen` (HP per second), `damageReduction`, `armorPenetration`, and `aggro`. The build rejects any other key.

Run `node scripts/fetch-stats.cjs` (or `npm run fetch-stats`) to refresh the data. Weapon stats come from the item infobox on the Calamity wiki, including for vanilla weapons Calamity changes, and otherwise from the Terraria wiki's item data. Each weapon's modifier set comes from the `{{modifier}}` note on its page, with a class default when there is none. Armor effects come from each set's "full set grants" summary, and robes and hats use their item tooltip. Vanilla data reflects Terraria 1.4.5, the version the Terraria wiki documents. The script restores the 1.4.4.9 mana cost of vanilla summon weapons from their version history, because 1.4.5 removed it. Vanilla armor pages redirect to the Terraria wiki, so Calamity's changes to vanilla armor are not captured. The script ends with a list of anything it could not read.

Run `node scripts/fetch-accessories.cjs` (or `npm run fetch-accessories`) to refresh the accessories. The script lists accessories from the Terraria wiki's item data and the Calamity wiki's accessory categories, leaving out vanity items and Terraria 1.4.5 additions. Calamity accessories, and vanilla accessories with their own Calamity page, use that page's effect summary. Other vanilla accessories use their tooltip, or the bullet list at the top of their page when the tooltip has no numbers. An accessory is kept when it has a stat effect or a combat note, so wings, which list only flight stats, are left out. Its phase comes from the wiki's Hardmode and post-Moon Lord flags, or a rarity of 10 or more, so the stage filter uses the three phases rather than exact milestones. The Terraria wiki documents 1.4.5, so the script lists any 1.4.5 stat change in a kept vanilla accessory's history that has no override yet; `data/stats-overrides.json` restores the 1.4.4.9 numbers, with a `reason` for each. Icon downloads work like `fetch-recipes`, with `--refresh-icons` and `--skip-icons`.

The Loadout view has five accessory slots by default, or six or seven for the Demon Heart, the Celestial Onion, and Master Mode. Each accessory can be equipped once, and only one pair of wings at a time. Every bonus is added to the total, even where the game does not stack an accessory with its own upgrade, and conditional effects, such as bonuses at night or below half health, stay in the notes.

The app applies modifiers the way Terraria does: in single precision, rounding halves to even, and skipping any modifier that would change nothing, such as a knockback modifier on a weapon without knockback. The estimate assumes an enemy with no defense. For a weapon with `projectiles`, it counts every listed projectile hitting, up to the `hitLimit`, and shows what one use fires and anything it leaves out. Other weapons count one hit per use, and Loadout says that their extra projectiles and lingering damage have not been checked. The estimate leaves out ammo damage and stealth strikes, and it is not shown for minions and sentries.
