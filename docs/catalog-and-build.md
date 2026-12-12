# Catalog and build

## Choose the source of a change

Run `npm run data:audit` for coverage and unresolved candidates. The persistent accessory ID map in `data/equipment/accessories.json` links imported display names to registered accessories. Keep unmapped names visible for review. The wiki hosting an effect description can differ from the item's game origin.

For evidence from the supported releases, see the [game-file reference](../reference/README.md). It maps item names, descriptions, defaults, recipes, and projectile behavior to the local source files. The table below identifies where reviewed facts belong in the atlas.

| What you want to change | Where it lives |
| --- | --- |
| Class order, labels, damage type, or weapon kinds | [Class registry](../data/classes.json). The class ID also names its equipment folder. |
| Progression order | [Phases and milestones](../data/phases.json). Items reference milestone names, so a rename includes the records that use it. |
| Weapon facts or class-specific armor notes | [Equipment catalogs](../data/equipment/). Each class has a `weapons.json` and an `armor.json`. |
| An armor set’s milestone, sprite, or wiki link | [Shared armor](../data/equipment/armor.json). The shared record lists the registry IDs of its pieces. Each class that uses the set references its exact name and origin and supplies its own note. |
| Game item IDs, base weapon stats, registered recipes, ingredient groups, and conditions | [Game registry](../data/game/registry.json), produced by the [export workflow](../reference/README.md#refresh-the-game-registry). The [game recipe reader](../scripts/build/game-recipes.cjs) maps registered tile types and item IDs to atlas names. |
| A manual correction to imported data | [Recipe and material overrides](../data/recipe-overrides.json) or [weapon, armor, and accessory overrides](../data/stats-overrides.json). The loaders apply these after reading the imported files. |
| A systematic change to what a wiki refresh produces | The matching `fetch-*.cjs` script in [scripts](../scripts/). Its outputs live under [crafting](../data/crafting/) or [loadout](../data/loadout/), with local images under [sprites](../assets/sprites/). |

The README describes the record formats and override behavior in detail. Use those references when editing individual fields. [Recipe formats](../README.md#recipes-and-the-crafting-guide) · [Loadout formats](../README.md#loadout-data)

## Follow a record into the offline file

[Game versions](../data/versions.json) identifies the supported releases and the Calamity source revision used for weapon reviews. The catalog reader checks each input’s `targetVersions` against this manifest. The packaged catalog includes the manifest as `versions` and the ordered progression inputs as `guide` for My World. Wiki imports retain their generation dates and per-record source information.

### Targeted evidence

The [evidence command](../scripts/evidence.cjs) joins weapon, armor piece and mapped accessory IDs to their catalog URLs. It compares the target releases, item defaults, registered recipes, direct source rows and URL with the last successful request. The changed-only refresh skips uncached items. It does not poll for remote wiki edits. Request an individual ID to check a new remote revision. An unchanged cache entry can still need review.

The ignored `reference/game-files/wiki-evidence/` directory stores revision metadata, a plain-text preview and raw wikitext. A successful response replaces that item's local copy. Requests use the shared [wiki helper](../scripts/wiki.cjs), which checks robots directives per origin, respects crawl delays and rejects HTTP redirects. Blocked or missing pages leave previous evidence intact. Builds read only approved catalog inputs.

The [build entry point](../scripts/build.cjs) uses the [catalog readers](../scripts/catalog.cjs) and runs the feature loaders in order. Put checks for item identity, milestones, class membership, and weapon kinds in the [equipment loader](../scripts/build/equipment.cjs). The [crafting loader](../scripts/build/crafting.cjs) combines the registered recipes with [game transformation mappings](../scripts/build/transformations.cjs) and applies manual overrides. The filtered weapon guide embeds recipes and their referenced materials. The separate [recipe index](../scripts/build/recipe-index.cjs) packages all registered recipes by persistent ID for chain navigation, with distinct group and tile keys. The [acquisition reader](../scripts/build/acquisition.cjs) adds possible sources by ID, excluding nonpositive rates and NeverTrue branches. These do not establish progression milestones. Raw rates and rule implementations stay out of the HTML. The [loadout loader](../scripts/build/loadout.cjs) validates stats, modifiers, armor variants, accessories and ammunition categories. Ammo contributions follow the general `Player.PickAmmo` path in the matching tModLoader source. Weapon prefixes apply before ammo is added. The exporter resolves specific launcher matches with one fallback lookup and records Sandgun projectile and flat damage overrides. Loadout applies sand overrides only to the SandBallGun projectile. Default and registered projectile IDs may change during firing.

The loaders supply the `classes`, `crafting`, and `loadout` fields of the embedded catalog alongside `phases` and `registry`. The [sprite helper](../scripts/build/sprites.cjs) embeds local images. The [page packager](../scripts/build/page.cjs) combines those inputs with the browser sources. A normal build uses the checked-in data. Run a wiki fetch when refreshing that data is part of the task.

## Example — a reviewed weapon

Eternal Blizzard’s ranged equipment entry gives its Frost Moon milestone and acquisition note. Its [stat override and review](../data/stats-overrides.json) record its projectiles and the sources checked for its numeric fields. Its game ID selects the loaded Calamity defaults for damage, knockback, use time and velocity. The Terraria player definition supplies the inherited crit chance. Loadout derives 3.33 volleys per second from the 18-frame use time. The `projectiles` list gives each volley's selected arrow and an icicle arrow at 70% damage, so the estimate counts 1.7 hits' worth of damage per volley. The icicle arrow's bounce and Frostbite are left to `extraDamage`, because how often they land depends on the fight. Follow the [weapon review steps](../CONTRIBUTING.md#review-weapon-stats) to record the same distinction for another item.

## Example — a weapon used by two classes

Prismatic Breaker appears in both Melee and Ranged. Its class records determine where it can be browsed, while both use the same game ID for registered recipes and base stats. Keep both class entries when updating its availability. A shared recipe correction belongs once in the recipe overrides.

For a craftable addition, check the item under its class and milestone, open its recipe, follow an ingredient or station into Crafting, and equip the weapon in Loadout. These steps exercise the links that individual JSON files cannot verify on their own.

## Review progression candidates

Run `npm run --silent progression:analyze` for JSON covering weapons, armor pieces and sets, linked accessories and the additional Rogue candidates. Use `-- --class rogue` to restrict the report to that class or `-- --item CalamityMod/GildedDagger` to trace one result. Use the exact ID from the report, including the generated set key for a full armor set. The command reads the checked-in data and leaves catalog stages untouched.

The [guide inputs](../data/progression/guide.json) model a playthrough in milestone order. Use `--difficulty Classic` (default), `--difficulty Expert` or `--difficulty Master` alongside the item or class filter to evaluate difficulty-specific drops. They assume access to basic resources, consider alternate world ores together and follow the default ore rework described in the supported Calamity localization under EarlyHardmodeProgressionRework. Mining and encounter assumptions require review. The analyzer follows registered recipes, ingredient groups, station placements and reported drops. Only recognized drop conditions valid for the selected difficulty pass. Expert loot rules also apply in Master, where Master-specific rewards can additionally appear. Unmapped conditions, shops, Exhume and Shimmer routes remain blocked in guide analysis. The [reviewed sources](../data/progression/sources.json) add game-code references for dynamic stock, fishing, Angler rewards, chest loot and plant growth. A chest key is an item dependency. A separate use milestone can restrict equipping a discovered item. Special seed records marked `referenceOnly` never establish reachability. Reviewed world routes need explicit My World access plus any listed boss requirements. The acquisition reader also links developer rewards to eligible bags with NPC sources. Global drops retain their conditions and cannot establish a guide milestone by themselves. Keep the method reference, item IDs and gates together when adding a source. Quantities describe the recipe, with repeatable gathering assumed. Alternate armor pieces satisfy the same occupied slot.

A match indicates agreement with one modeled path. A difference can reflect missing routes or an incomplete requirement. A candidate has no exact catalog milestone to compare. Unresolved items have no complete path under these assumptions. Inspect the path, missing inputs and blocked alternatives against both supported releases before editing the catalog. Classification-pending records need an eligibility check as well.
