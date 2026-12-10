# Terraria Item Database

Class Atlas is a Terraria and Calamity equipment guide. [Open Class Atlas on GitHub Pages](https://rcarrillopacheco.github.io/class-atlas/).

## Development

See the [contributing guide](CONTRIBUTING.md) for catalog edits and pull requests. Coding agents should also read the [repository instructions](AGENTS.md).

Use Node.js 20 or newer. No package installation is required. From the project directory, run `node scripts/build.cjs` to build and `node tests/equipment.test.cjs` to test the build. With npm installed, you can also use these shortcuts:

- `npm run build` to generate the self-contained HTML file.
- `npm test` to rebuild and check the filters, milestone grouping, collapse controls, recipes, and crafting guide.

For offline use, build the app and open `dist/Class Atlas.html` directly in your browser. Git ignores the generated `dist/` directory.

On pushes to `main`, GitHub Actions builds and tests the app, then publishes the generated HTML to GitHub Pages.

## Where to make changes

| Location | Contents |
| --- | --- |
| src/index.html | Page layout, guide notes, wiki credits, and build insertion points |
| src/styles.css | Layout, responsive styles, and dark palette |
| src/app.js | Equipment rendering, filtering, milestone interactions, recipe dropdowns, and the crafting guide |
| src/theme.js, src/art.js | Theme preference and decorative artwork |
| data/mage-weapons.json, data/mage-armor.json | Item names, origins, acquisition notes, milestones, source links, and sprite paths; mage-armor.json also holds the armor sets shared by every class |
| data/melee-*.json, data/ranged-*.json, data/summoner-*.json, data/rogue-*.json | Weapons and class-specific armor notes for the other classes |
| data/phases.json | Ordered phases and their milestones |
| data/recipes.json, data/materials.json | Generated weapon recipes, and the ingredients and stations they use |
| data/recipe-overrides.json | Manual recipe and material fixes, kept across re-fetches |
| assets/sprites/ | Original item images grouped by game; material icons live in assets/sprites/materials/ |
| scripts/build.cjs | Catalog validation and offline packaging |
| scripts/fetch-recipes.cjs | Refreshes the recipe data and material icons from the wikis |
| tests/ | Regression checks |
| dist/ | Generated app for local preview and offline use (ignored by Git) |

To add equipment, copy an existing entry in the matching JSON file, give it an existing milestone, and place its image in the appropriate sprite directory. Use lowercase, hyphenated sprite filenames. To add a milestone, insert it at the desired position in phases.json. Run the tests, then refresh the generated app. The HTML embeds the data and sprites, so it can be shared on its own.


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
