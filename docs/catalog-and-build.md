# Catalog and build

## Choose the source of a change

Run `npm run data:audit` for coverage and unresolved candidates. The persistent accessory ID map in `data/equipment/accessories.json` links imported display names to registered accessories. Every displayed accessory requires a unique functional game ID. [Exclusions](../data/equipment/accessory-exclusions.json) preserve the reason for omitting unsupported imports. The build reads wing slots and rejected accessory pairs from the initialized registry. The audit compares immediate accessory effects from the [server sample](../reference/README.md#verify-the-game-registry) with catalog values. Keep these observations outside the HTML. Missing observations can reflect deferred effects or omitted hooks. For a reviewed intermediate delta, record the sampled field under immediate in the accessory override with the method and explanation in reason. The audit lists matching intermediate values under explained. Only effects feed the estimate. The registry stores eligible IDs for each sampled accessory prefix. The build compacts these into lists of excluded catalog IDs for the browser. The wiki hosting an effect description can differ from the item's game origin.

For evidence from the supported releases, see the [game-file reference](../reference/README.md). It maps item names, descriptions, defaults, recipes, and projectile behavior to the local source files. The table below identifies where reviewed facts belong in the atlas.

| What you want to change | Where it lives |
| --- | --- |
| Class order, labels, damage type, or weapon kinds | [Class registry](../data/classes.json). The class ID also names its equipment folder. |
| Progression order | [Phases and milestones](../data/phases.json). Items reference milestone names, so a rename includes the records that use it. |
| Weapon facts or class-specific armor notes | [Equipment catalogs](../data/equipment/). Each class has a `weapons.json` and an `armor.json`. |
| An armor set’s milestone, sprite, or wiki link | [Shared armor](../data/equipment/armor.json). The shared record lists the registry IDs of its pieces. Each class that uses the set references its exact name and origin and supplies its own note. |
| Game item IDs, base weapon stats, registered recipes, ingredient groups, and conditions | [Game registry](../data/game/registry.json), produced by the [export workflow](../reference/README.md#verify-the-game-registry). The [game recipe reader](../scripts/build/game-recipes.cjs) maps registered tile types and item IDs to atlas names. |
| A manual correction to imported data | [Recipe and material overrides](../data/recipe-overrides.json) or [weapon, armor, and accessory overrides](../data/stats-overrides.json). The loaders apply these after reading the imported files. |
| A systematic change to what a wiki refresh produces | The matching `fetch-*.cjs` script in [scripts](../scripts/). Its outputs live under [crafting](../data/crafting/) or [loadout](../data/loadout/), with local images under [sprites](../assets/sprites/). |

The README describes the record formats and override behavior in detail. Use those references when editing individual fields. [Recipe formats](../README.md#recipes-and-the-crafting-guide) · [Loadout formats](../README.md#loadout-data)

## Follow a record into the offline file

[Game versions](../data/versions.json) identifies the supported releases and the Calamity source revision used for weapon reviews. The catalog reader checks each input’s `targetVersions` against this manifest. The packaged catalog includes the manifest as `versions` and the ordered progression inputs as `guide` for My World. Wiki imports retain their generation dates and per-record source information.

### Targeted evidence

The [evidence command](../scripts/evidence.cjs) joins weapon, armor piece and mapped accessory IDs to their catalog URLs. It compares the target releases, item defaults, registered recipes, direct source rows and URL with the last successful request. The changed-only refresh skips uncached items. It does not poll for remote wiki edits. Request an individual ID to check a new remote revision. An unchanged cache entry can still need review.

The ignored `reference/game-files/wiki-evidence/` directory stores revision metadata, a plain-text preview and raw wikitext. A successful response replaces that item's local copy. Requests use the shared [wiki helper](../scripts/wiki.cjs), which checks robots directives per origin, respects crawl delays and rejects HTTP redirects. Blocked or missing pages leave previous evidence intact. Builds read only approved catalog inputs.

The [build entry point](../scripts/build.cjs) uses the [catalog readers](../scripts/catalog.cjs) and runs the feature loaders in order. Put checks for item identity, milestones, class membership, and weapon kinds in the [equipment loader](../scripts/build/equipment.cjs). The [crafting loader](../scripts/build/crafting.cjs) combines the registered recipes with [game transformation mappings](../scripts/build/transformations.cjs) and applies manual overrides. The filtered weapon guide embeds recipes and their referenced materials. The separate [recipe index](../scripts/build/recipe-index.cjs) packages all registered recipes by persistent ID for chain navigation, with distinct group and tile keys. The [acquisition reader](../scripts/build/acquisition.cjs) adds possible sources by ID, excluding nonpositive rates and NeverTrue branches. These do not establish progression milestones. Raw rates and rule implementations stay out of the HTML. The [loadout loader](../scripts/build/loadout.cjs) validates stats, modifiers, armor variants, accessories and ammunition categories. Ammo contributions follow the general `Player.PickAmmo` path in the matching tModLoader source. Weapon prefixes apply before ammo is added. The build verifies the imported definitions plus reviewed corrections against weaponPrefixes and deduplicates compatible modifier IDs into prefixPools. Check the [equipment protocol](../reference/README.md#equipment-measurement) before reviewing world samples. The game item reader preserves true melee and speed inheritance from the initialized damage class. Check GetModifierInheritance for MeleeNoSpeedDamageClass, TrueMeleeDamageClass and TrueMeleeNoSpeedDamageClass when upgrading. Both no-speed classes suppress inherited attack speed. Both true melee classes receive damage.trueMelee from reviewed equipment. The exporter records Player.PickAmmo with one selected weapon and one compatible ammo stack in slot 54, without consumption. Validation checks coverage and baseline damage, velocity and knockback. Loadout stores only projectile differences. The exporter also resolves specific launcher matches with one fallback lookup and records Sandgun projectile and flat damage overrides. Loadout applies sand overrides only to the SandBallGun projectile. Default and registered projectile IDs may change during firing.

The loaders supply the `classes`, `crafting`, and `loadout` fields of the embedded catalog alongside `phases` and `registry`. The [sprite helper](../scripts/build/sprites.cjs) embeds local images. The [page packager](../scripts/build/page.cjs) combines those inputs with the browser sources. A normal build uses the checked-in data. Run a wiki fetch when refreshing that data is part of the task.

## Estimate coverage

The [classifier](../scripts/build/estimates.cjs) checks shared identities and uses registry channel flags, reviewed attack fields and summon kinds. The [estimate report](../scripts/audit-estimates.cjs) counts each ID once overall and once in each applicable class. Run `npm run estimates:audit` for grouped counts and individual reasons. Check unknown timing, excluded contributions and orphaned overrides before extending coverage.

## Example — a reviewed weapon

Eternal Blizzard’s ranged equipment entry gives its Frost Moon milestone and acquisition note. Its [stat override and review](../data/stats-overrides.json) record its projectiles and the sources checked for its numeric fields. Its game ID selects the loaded Calamity defaults for damage, knockback, use time and velocity. The Terraria player definition supplies the inherited crit chance. Loadout derives 3.33 volleys per second from the 18-frame use time. The `projectiles` list gives each volley's selected arrow and an icicle arrow at 70% damage, so the estimate counts 1.7 hits' worth of damage per volley. The icicle arrow's bounce and Frostbite are left to `extraDamage`, because how often they land depends on the fight. Follow the [weapon review steps](../CONTRIBUTING.md#review-weapon-stats) to record the same distinction for another item.

## Example — a weapon used by two classes

Prismatic Breaker appears in both Melee and Ranged. Its class records determine where it can be browsed, while both use the same game ID for registered recipes and base stats. Keep both class entries when updating its availability. A shared recipe correction belongs once in the recipe overrides.

For a craftable addition, check the item under its class and milestone, open its recipe, follow an ingredient or station into Crafting, and equip the weapon in Loadout. These steps exercise the links that individual JSON files cannot verify on their own.

## Review progression candidates

Run `npm run --silent progression:analyze` for JSON covering weapons, armor pieces and sets, linked accessories and the additional Rogue candidates. Use `-- --class rogue` to restrict the report to that class or `-- --item CalamityMod/GildedDagger` to trace one result. Use the exact ID from the report, including the generated set key for a full armor set. The command reads the checked-in data and leaves catalog stages untouched.

The [guide inputs](../data/progression/guide.json) model a playthrough in milestone order. Use `--difficulty Classic` (default), `--difficulty Expert` or `--difficulty Master` alongside the item or class filter to evaluate difficulty-specific drops. They assume access to basic resources, consider alternate world ores together and follow the default ore rework described in the supported Calamity localization under EarlyHardmodeProgressionRework. Mining and encounter assumptions require review. The analyzer follows registered recipes, ingredient groups, station placements and reported drops. Only recognized drop conditions valid for the selected difficulty pass. Expert loot rules also apply in Master, where Master-specific rewards can additionally appear. Unmapped conditions, shops, Exhume and Shimmer routes remain blocked in guide analysis. The [reviewed sources](../data/progression/sources.json) add game-code references for dynamic stock, fishing, Angler rewards, chest loot and plant growth. A chest key is an item dependency. A separate use milestone can restrict equipping a discovered item. Special seed records marked `referenceOnly` never establish reachability. Reviewed world routes need explicit My World access plus any listed boss requirements. The acquisition reader also links developer rewards to eligible bags with NPC sources. Global drops retain their conditions and cannot establish a guide milestone by themselves. Keep the method reference, item IDs and gates together when adding a source. Quantities describe the recipe, with repeatable gathering assumed. Alternate armor pieces satisfy the same occupied slot.

A match indicates agreement with one modeled path. A difference can reflect missing routes or an incomplete requirement. A candidate has no exact catalog milestone to compare. Unresolved items have no complete path under these assumptions. Inspect the path, missing inputs and blocked alternatives against both supported releases before editing the catalog. Classification-pending records need an eligibility check as well.

## Reviewed armor effects

The build and audit share `scripts/build/armor-effects.cjs`. For entries in `armorClassSplits.entries` they check the measured combination against individual piece bonuses and reviewed set effects. A changed total requires review before rebuilding.

## Conditional equipment observations

A reviewed accessory override can include `conditionalSample.condition` and `conditionalSample.extra`. The extra values are increments over passive effects in the stated lab conditions. The audit checks their sum, including movement scaling, and records matches under `worldEffects.conditional`. Changed deltas go to `differences` and missing fields to `unobserved`. The build excludes these sample increments from Loadout. Keep the player explanation in notes and cite the game implementation in the override reason.

The `scaledLife` audit compares equipment reset effects against baseline HP. Each complete 100 base HP contributes one increment of `lifePer100`. The Pact multiplies life at reset. Avoid assuming that all later flat bonuses are doubled.

The raw equipment snapshot keeps Throwing and Rogue fields separate. `catalogDeltas` adds the inherited Throwing contribution once for Rogue comparisons, leaving generic effects separate. It combines vanilla conservation flags with Calamity ammo cost, keeping the arrow roll independent. Missing fields on stable compared records require review. Unstable samples remain in `worldEffects.limitations` and never count as matches.

Protocol 2 separates each sample by kind, ordered item IDs and state. Matching IDs alone can confuse a full-life reading with its passive control. Armor imports use only combination records. The audit reports separate conditional deltas for Fish Stocks, full life and active Gem Tech gems. Require zero control deltas and rerun the paired-state tests when eligibility, armor effects or version targets change.
