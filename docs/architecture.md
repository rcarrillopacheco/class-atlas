# Class Atlas architecture

For ongoing work, follow the [fixed-snapshot project plan](game-data-plan.md) and [current handoff](game-data-handoff.md).

Class Atlas ships as one HTML file and is organized around three views and a shared playthrough planner. Equipment answers *when can I get this item?* Crafting answers *what can I make with this ingredient or station?* Loadout answers *what changes if I equip this?* Use the feature that answers the question as the starting point for an edit.

## Where a change belongs

| If you are changing… | Start here |
| --- | --- |
| An item, class, milestone, or sprite | [Catalog ownership and relationships](catalog-and-build.md) |
| A recipe, stat correction, wiki import, or build validation | [Catalog and build](catalog-and-build.md) |
| Search across views, goals, inventory or saved builds | [Playthrough planner](browser-views.md#playthrough-planner) |
| A control, calculation, layout, or action between views | [Browser views](browser-views.md) |
| Attack timing, damage estimates or comparison rules | [Loadout calculations](browser-views.md#loadout-estimates) |
| Offline attack measurements and trial validation | [Server harness](../tools/AtlasExport/AttackLab.cs), [sample importer](../scripts/attack-samples.cjs) and [recorded trials](../data/game/attack-samples.json) |
| Simulated contacts, projectile movement and hit cooldowns | [Attack simulations](../src/loadout/simulation.js), [yoyo behavior](../src/loadout/yoyos.js) and [profile validation](../scripts/build/estimates.cjs) |
| Local checks, catalog editing steps, or pull request scope | [Contributing](../CONTRIBUTING.md) |

## How the pieces fit

1. The build reads the local JSON and sprites. Equipment links weapons and armor pieces to persistent IDs in the game registry and establishes which items each class owns. Crafting and Loadout use those items to resolve recipes and stats.
2. The packager stores repeated fields and sprites once, then inserts the compact catalog, view templates, styles, and scripts into the page shell. The [browser reader](../src/shared/unpack.js) restores the display records before the views start. The deliverable is `dist/Class Atlas.html` and opens directly from disk.
3. In the browser, the shared browsing controller coordinates class and latest milestone. Each view owns its local filters and interactions. The app connects the views so a reader can follow an ingredient into Crafting or equip a weapon from Equipment. Regression tests exercise those paths through the built HTML.

Keep each rule with its owner. For example, a weapon’s base damage comes from its versioned game registry sample, a change to how a modifier affects damage belongs in the loadout calculator, and a change to how the final number is displayed belongs in the loadout results renderer. Those edits can affect the same number on screen while requiring changes in different files.
