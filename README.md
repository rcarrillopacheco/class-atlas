# Terraria Item Database

Class Atlas is a Terraria and Calamity equipment guide. [Open Class Atlas on GitHub Pages](https://rcarrillopacheco.github.io/class-atlas/).

## Development

See the [contributing guide](CONTRIBUTING.md) for catalog edits and pull requests. Coding agents should also read the [repository instructions](AGENTS.md).

Use Node.js 20 or newer. No package installation is required. From the project directory, run `node scripts/build.cjs` to build and `node tests/equipment.test.cjs` to test the build. With npm installed, you can also use these shortcuts:

- `npm run build` to generate the self-contained HTML file.
- `npm test` to rebuild and check the filters, milestone grouping, collapse controls, recipes, crafting guide, and loadout tool.

For offline use, build the app and open `dist/Class Atlas.html` directly in your browser. Git ignores the generated `dist/` directory.

On pushes to `main`, GitHub Actions builds and tests the app, then publishes the generated HTML to GitHub Pages.

## Where to make changes

| Location | Contents |
| --- | --- |
| src/index.html | Page layout, guide notes, wiki credits, and build insertion points |
| src/styles.css | Layout, responsive styles, and dark palette |
| src/app.js | Equipment rendering, filtering, milestone interactions, recipe dropdowns, the crafting guide, and the loadout tool |
| src/theme.js, src/art.js | Theme preference and decorative artwork |
| data/mage-weapons.json, data/mage-armor.json | Item names, origins, acquisition notes, milestones, source links, and sprite paths; mage-armor.json also holds the armor sets shared by every class |
| data/melee-*.json, data/ranged-*.json, data/summoner-*.json, data/rogue-*.json | Weapons and class-specific armor notes for the other classes |
| data/phases.json | Ordered phases and their milestones |
| data/recipes.json, data/materials.json | Generated weapon recipes, and the ingredients and stations they use |
| data/recipe-overrides.json | Manual recipe and material fixes, kept across re-fetches |
| data/weapon-stats.json, data/armor-stats.json, data/modifiers.json | Generated weapon stats, armor set effects, and weapon modifiers for the loadout tool |
| data/accessories.json | Generated combat accessories and their stat effects for the loadout tool |
| data/stats-overrides.json | Manual weapon stat, armor effect, and accessory fixes, kept across re-fetches |
| assets/sprites/ | Original item images grouped by game; material icons live in assets/sprites/materials/ and accessory icons in assets/sprites/accessories/ |
| scripts/build.cjs | Catalog validation and offline packaging |
| scripts/fetch-recipes.cjs | Refreshes the recipe data and material icons from the wikis |
| scripts/fetch-stats.cjs, scripts/effects.cjs, scripts/wiki.cjs | Refreshes the loadout data from the wikis, turns bonus text into stat effects, and holds the shared wiki helpers |
| scripts/fetch-accessories.cjs | Refreshes the accessory list and icons from the wikis |
| tests/ | Regression checks |
| dist/ | Generated app for local preview and offline use (ignored by Git) |

To add equipment, copy an existing entry in the matching JSON file, give it an existing milestone, and place its image in the appropriate sprite directory. New weapons and armor also need loadout stats: run `npm run fetch-stats`, or add them to `data/stats-overrides.json`. Use lowercase, hyphenated sprite filenames. To add a milestone, insert it at the desired position in phases.json. Run the tests, then refresh the generated app. The HTML embeds the data and sprites, so it can be shared on its own.


## Summoner data

Edit summon weapons in `data/summoner-weapons.json`. Each weapon has a kind (Minion, Sentry, Whip, or Special) and a local sprite path. Their item sprites live in `assets/sprites/summoner/`. Edit `data/summoner-armor.json` for class-specific notes. Its names and origins reference shared entries in `data/mage-armor.json`, which supply milestone, sprite, and wiki link. New class catalogs follow the data/<class>-weapons.json and data/<class>-armor.json naming convention. Register the class in the build catalog and add it to the class selector.

## Ranged data

Edit ranged weapons in `data/ranged-weapons.json`. Each weapon has a kind (Bow, Gun, Launcher, Flamethrower, or Other), and repeaters count as bows. Their item sprites live in `assets/sprites/ranged/`. Edit `data/ranged-armor.json` for ranged notes on the shared armor sets, which works like `data/summoner-armor.json`. A new weapon kind also needs an entry in `weaponKinds` and `labels` in `src/app.js`, and in `weaponKinds` in the test.

## Rogue data

Edit `data/rogue-weapons.json` for the preliminary 84-weapon catalog (Bomb, Boomerang, Dagger, Javelin, Spiky Ball, or Other Rogue). Sprites are in `assets/sprites/rogue/`. The 20 armor entries in `data/rogue-armor.json` reference shared armor. The `approximate` flag identifies estimated unlock milestones; consult the linked wiki for exact acquisition requirements. Rogue recipes are not yet imported; the existing crafting guide remains available for the other classes.

## Melee data

Edit `data/melee-weapons.json` for melee weapons and `data/melee-armor.json` for the class notes on shared armor sets. Melee sprites live in `assets/sprites/melee/`. The catalog uses the [Terraria 1.4.4.9 weapon list](https://terraria.wiki.gg/wiki/Melee_weapons?oldid=954136) and the [Calamity weapon list](https://calamitymod.wiki.gg/wiki/Melee_weapons?oldid=271409). Each phaseblade and phasesaber has its own entry and recipe. Prismatic Breaker shares one recipe across Melee and Ranged.

## Recipes and the crafting guide

Crafted weapons get a Recipe dropdown. The Crafting guide view lists every ingredient and station those recipes use. Selecting one shows the atlas weapons that need it. Recipe data lives in three files:

- `data/recipes.json` holds a list of recipes. Each recipe names its `result`, the `amount` it makes, a `station` (a name, or a list when every station is required), its `ingredients`, and its `source`. An ingredient is `{"name": "Hellstone Bar", "amount": 17}`, or `{"any": ["Demon Bow", "Tendon Bow"], "amount": 1}` when the alternatives are listed in the recipe itself. An item may have several recipes. Only recipes whose result is an atlas weapon are shown, so other recipes can be kept for later use.
- `data/materials.json` describes each ingredient and station by name, with an optional `label`, `origin`, `url`, and `sprite`. A station can also have a `verb` to use in place of "Craft at", such as "Transmute in" for Shimmer. A recipe group such as `Any Iron Bar` lists its `members` and borrows the first member's icon. Atlas weapons used as ingredients need no entry, because they reuse their atlas sprite and link.
- `data/recipe-overrides.json` is applied on top of both files at build time. Under `recipes`, map an item name to a replacement list of recipes, or to `null` to hide its recipe. Under `materials`, map a name to the fields to change. Put manual corrections here, because the fetch script regenerates the other two files.

Run `node scripts/fetch-recipes.cjs` (or `npm run fetch-recipes`) to refresh the data from the wikis. Calamity wiki recipes take priority, including for vanilla items Calamity changes. Other vanilla recipes come from the Terraria wiki, which documents Terraria 1.4.5. Recipe groups are read from the Calamity wiki's Alternative crafting ingredients page. The script waits between requests, downloads only missing icons (add `--refresh-icons` to download all, or `--skip-icons` for none), and ends with a list of anything it could not resolve. To use another source, such as an in-game export, write recipes in the same shape to `data/recipes.json`, or add them through the overrides file. The build rejects any recipe whose ingredients or stations it cannot resolve.

## Loadout data

The Loadout view combines one weapon with a modifier, an armor set, and accessories, then shows the final damage, critical strike chance, use time, knockback, mana cost, velocity, and an estimate of damage per second. Its data lives in five files:

- `data/weapon-stats.json` maps each atlas weapon to its base `damage`, `useTime`, `knockback`, `crit`, `mana`, and `velocity`, its `damageType` (`melee`, `ranged`, `magic`, `summon`, or `rogue`), the `modifiers` set it can roll, and its `source`. A missing `crit` means the usual 4%.
- `data/armor-stats.json` maps each shared armor entry to its `variants`, one per headpiece for multi-class sets. A variant has a `name`, its full-set `effects`, and `notes` for bonus lines that are not plain stat changes.
- `data/modifiers.json` lists weapon modifiers with their multipliers (`damage`, `speed` as a use-time multiplier, `knockback`, `mana`, `velocity`, `size`, `stealth`) and flat `crit` bonus, plus the `sets` of modifier groups each weapon type can roll. Vanilla modifiers follow Terraria 1.4.4.9, where summon weapons roll magic modifiers. Rogue modifiers come from the Calamity wiki.
- `data/accessories.json` lists combat accessories. Each has a `name`, `origin`, `url`, `phase`, `wings` when it is a pair of wings, its `effects` and `notes`, the wiki it came from as `source`, and an icon in `assets/sprites/accessories/` as `sprite`.
- `data/stats-overrides.json` is applied on top at build time. Under `weapons`, map a weapon name to the fields to change. Under `armor`, map an armor name to a replacement `{"variants": [...]}`. Under `accessories`, map an accessory name to the fields to change; a new name adds an accessory, which then needs every field. Use `null` to leave an entry out. Put manual corrections here, because the fetch scripts regenerate the other four files.

Armor and accessory effects use the same flat keys, so their bonuses add up: `defense`, `damage.<class>` and `crit.<class>` (where `<class>` is `all`, `melee`, `ranged`, `magic`, `summon`, or `rogue`), `speed.all`, `speed.melee`, `speed.whip`, `manaMax`, `manaCost` (percent cheaper), `minions`, `sentries`, `stealth`, `ammoSave`, `velocity.all`, `velocity.rogue`, `whipRange`, `moveSpeed`, `lifeMax`, `lifeRegen` (HP per second), `damageReduction`, `armorPenetration`, and `aggro`. The build rejects any other key.

Run `node scripts/fetch-stats.cjs` (or `npm run fetch-stats`) to refresh the data. Weapon stats come from the item infobox on the Calamity wiki, including for vanilla weapons Calamity changes, and otherwise from the Terraria wiki's item data. Each weapon's modifier set comes from the `{{modifier}}` note on its page, with a class default when there is none. Armor effects come from each set's "full set grants" summary, and robes and hats use their item tooltip. Vanilla data reflects Terraria 1.4.5, the version the Terraria wiki documents. The script restores the 1.4.4.9 mana cost of vanilla summon weapons from their version history, because 1.4.5 removed it. Vanilla armor pages redirect to the Terraria wiki, so Calamity's changes to vanilla armor are not captured. The script ends with a list of anything it could not read.

Run `node scripts/fetch-accessories.cjs` (or `npm run fetch-accessories`) to refresh the accessories. The script lists accessories from the Terraria wiki's item data and the Calamity wiki's accessory categories, leaving out vanity items and Terraria 1.4.5 additions. Calamity accessories, and vanilla accessories with their own Calamity page, use that page's effect summary. Other vanilla accessories use their tooltip, or the bullet list at the top of their page when the tooltip has no numbers. An accessory is kept when it has a stat effect or a combat note, so wings, which list only flight stats, are left out. Its phase comes from the wiki's Hardmode and post-Moon Lord flags, or a rarity of 10 or more, so the stage filter uses the three phases rather than exact milestones. The Terraria wiki documents 1.4.5, so the script lists any 1.4.5 stat change in a kept vanilla accessory's history that has no override yet; `data/stats-overrides.json` restores the 1.4.4.9 numbers, with a `reason` for each. Icon downloads work like `fetch-recipes`, with `--refresh-icons` and `--skip-icons`.

The Loadout view has five accessory slots by default, or six or seven for the Demon Heart, the Celestial Onion, and Master Mode. Each accessory can be equipped once, and only one pair of wings at a time. Every bonus is added to the total, even where the game does not stack an accessory with its own upgrade, and conditional effects, such as bonuses at night or below half health, stay in the notes.

The app applies modifiers the way Terraria does: in single precision, rounding halves to even, and skipping any modifier that would change nothing, such as a knockback modifier on a weapon without knockback. The estimate assumes one hit per use against an enemy with no defense. It leaves out ammo damage and stealth strikes, and it is not shown for minions and sentries.
