# Terraria Item Database

Class Atlas is an offline Terraria and Calamity equipment guide. Open **dist/Class Atlas.html** in a browser to use it.

## Development

Use Node.js 20 or newer. No package installation is required. From the project directory, run `node scripts/build.cjs` to build and `node tests/equipment.test.cjs` to test the build. With npm installed, you can also use these shortcuts:

- `npm run build` to generate the self-contained HTML file.
- `npm test` to rebuild and check the filters, milestone grouping, and collapse controls.

## Where to make changes

| Location | Contents |
| --- | --- |
| src/index.html | Page layout, guide notes, wiki credits, and build insertion points |
| src/styles.css | Layout, responsive styles, and dark palette |
| src/app.js | Equipment rendering, filtering, and milestone interactions |
| src/theme.js, src/art.js | Theme preference and decorative artwork |
| data/mage-weapons.json, data/mage-armor.json | Item names, origins, acquisition notes, milestones, source links, and sprite paths; mage-armor.json also holds the armor sets shared by every class |
| data/ranged-*.json, data/summoner-*.json | Weapons and class-specific armor notes for the other classes |
| data/phases.json | Ordered phases and their milestones |
| assets/sprites/ | Original item images grouped by game |
| scripts/build.cjs | Catalog validation and offline packaging |
| tests/ | Regression checks |
| dist/ | Generated app |

To add equipment, copy an existing entry in the matching JSON file, give it an existing milestone, and place its image in the appropriate sprite directory. Use lowercase, hyphenated sprite filenames. To add a milestone, insert it at the desired position in phases.json. Run the tests, then refresh the generated app. The HTML embeds the data and sprites, so it can be shared on its own.


## Summoner data

Edit summon weapons in `data/summoner-weapons.json`. Each weapon has a kind (Minion, Sentry, Whip, or Special) and a local sprite path. Their item sprites live in `assets/sprites/summoner/`. Edit `data/summoner-armor.json` for class-specific notes. Its names and origins reference shared entries in `data/mage-armor.json`, which supply milestone, sprite, and wiki link. New class catalogs follow the data/<class>-weapons.json and data/<class>-armor.json naming convention. Register the class in the build catalog and add it to the class selector.

## Ranged data

Edit ranged weapons in `data/ranged-weapons.json`. Each weapon has a kind (Bow, Gun, Launcher, Flamethrower, or Other), and repeaters count as bows. Their item sprites live in `assets/sprites/ranged/`. Edit `data/ranged-armor.json` for ranged notes on the shared armor sets, which works like `data/summoner-armor.json`. A new weapon kind also needs an entry in `weaponKinds` and `labels` in `src/app.js`, and in `weaponKinds` in the test.
