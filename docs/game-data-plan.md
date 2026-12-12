# Class Atlas — Complete Game Data Pipeline and Catalog Expansion

This is the implementation roadmap agreed in the planning conversation. It describes the target system. Check [the README](../README.md), [architecture](architecture.md), [contributing guide](../CONTRIBUTING.md), [local game reference](../reference/README.md) and [package scripts](../package.json) for current capabilities. The checklist at the end is for release review.

## Objective and scope

Build a repeatable, version-aware pipeline for an offline progression guide. Extract the complete loaded game registry. Cover every obtainable weapon, functional armor piece, accessory (including utility), wing, tool and usable ammunition type across the existing Equipment, Crafting and Loadout views. Follow every acquisition chain through materials and stations. Support player profiles, verified bonuses and modifiers, selectable ammunition, estimated DPS, fixed measured benchmarks and automatic change detection. Distribute one self-contained HTML file.

### Planning baseline

Target Terraria 1.4.4.9, Calamity 2.2.4, tModLoader 2026.10.3.1 and Calamity Mod Music 2.1. The original build and three regression suites passed. Use [AtlasExport](../tools/AtlasExport/AtlasExport.cs), the [registry](../data/game/registry.json) and the matching local game files.

| Original inventory | Count |
|---|---:|
| Registered items | 8,247 |
| Registered recipes | 4,967 |
| Ingredient groups | 60 |
| Unique catalog weapons | 1,074 |
| Armor sets and standalone entries | 120 |
| Registered functional armor pieces | 378 |
| Loadout accessories | 207 |
| Weapon modifiers | 81 |
| Displayed recipes | 647 |
| Supplementary transformations | 28 |
| Weapon reviews | 225 |

Initial migration cases include 149 Rogue candidates versus 84 listed weapons, 49 approximate Rogue milestones, four ambiguous accessory names, duplicate display names, Terraria 1.4.5 wiki drift, broad accessory phases and weapon-only crafting. All 378 armor pieces already had catalog associations. Integrate their recipes and effects.

## Architecture and trust

```mermaid
flowchart TD
    Files[Terraria and Calamity files] --> AtlasExport
    Files --> Assets[Localization and assets]
    Files --> Tests[Controlled gameplay tests]
    AtlasExport --> Snapshot[Versioned game data]
    Assets --> Snapshot
    Tests --> Measurements[Effects and DPS]
    Wiki[Targeted wiki requests] --> Cache[Cached revisions and evidence]
    Cache --> Supplement[Supplementary facts]
    Snapshot --> Normalize[Normalize and validate]
    Measurements --> Normalize
    Supplement --> Normalize
    Corrections[Reviewed corrections] --> Normalize
    Normalize --> Graph[Acquisition and progression engine]
    Graph --> Catalog[Verified catalog]
    Catalog --> Equipment
    Catalog --> Crafting
    Catalog --> Loadout
    Equipment --> HTML[Class Atlas.html]
    Crafting --> HTML
    Loadout --> HTML
```

Automatically import validated direct facts. Require review for inferred milestones, conditional effects, conflicts, ambiguous classifications, invalidated corrections and incompletely modeled sources. Preserve verified facts until replacements pass review. Trace every generated fact to a versioned export, measurement, wiki revision or reviewed correction.

| Domain | Primary evidence | Supplement |
|---|---|---|
| IDs and stats | Registry and initialized items | Reviewed aliases and exact-release implementation |
| Recipes, drops, shops and transformations | Registered rules | Conditional code and reviewed exceptions |
| Text and images | Localization and local assets | Runtime tooltips and credited assets |
| Equipment and modifiers | Controlled tests and game eligibility | Implementation and reviewed exceptions |
| Weapon behavior | Game implementation and tests | Wiki explanations |
| DPS benchmarks | Controlled gameplay measurements only | None |
| Progression | Dependency analysis | Reviewed rules |
| Player explanations | Curated descriptions | Official wiki references |

## Delivery milestones

| Milestone | Deliverable | Priority |
|---|---|---|
| M1 | Audit, expanded exporter, persistent IDs | Critical |
| M2 | Localization, sprites, complete recipe and acquisition extraction | Critical |
| M3 | Targeted evidence and progression engine | Critical |
| M4 | Player profiles and Rogue pilot | Critical |
| M5 | Remaining equipment categories and full crafting integration | High |
| M6 | Runtime effects, modifiers, compatibility and ammunition | High |
| M7 | Measured DPS system and Loadout integration | High |
| M8 | Release comparisons, performance and final verification | High |

Start with M1. Prototype the benchmark harness during M2 so validated measurements can run early. Keep incomplete work on focused feature branches. Each milestone needs supporting data, assets, tests, documentation and applicable browser integrations. No automatic publishing, merging or pushing.

## Implementation phases

### 0. Baseline and migration safeguards

Capture representative results by class and phase, inventory overrides and wiki imports, find name-based joins, and record offline HTML size and initial rendering time. Add regression fixtures for progression, recipes and Loadout. Make `npm run data:audit` report coverage, missing relationships, duplicate IDs, unclassified equipment, missing sprites, recipes and acquisition, unverified effects, approximate milestones, unsupported versions and stale overrides. Regenerate and compare the original catalog with all existing checks passing.

### 1. Expand AtlasExport

Use an isolated dedicated server with only the intended mods. Capture initialized items after Calamity changes vanilla defaults. Include persistent and internal IDs, origin and names, damage class, flags, slots, rarity, value, stack and research counts, consumption, damage, knockback, crit, mana, penetration, use and animation timings, reuse delay, channeling, auto reuse, projectile and ammo IDs, launch speed, defense, vanity, wings, equipment restrictions, pick, axe, hammer and fishing power, tile, wall, style, placement, material and recipe links.

Export NPCs, projectile defaults, buffs and debuffs, tiles, stations, ammo categories, damage classes, rarities, prefixes, conditions and ingredient groups with stable IDs. Record game, mod, exporter and schema versions, mod list, configuration, input hashes and language. Reject mismatched versions, unexpected mods, invalid references and incomplete exports. Keep raw files, assemblies, servers and temporary output outside tracked catalog data. Require identical normalized results from two successive exports.

### 2. Normalize and migrate identities

Keep the registry readable during migration. Split supporting domains under `data/game/` as exporters become available. Use `data/equipment/` for canonical classes, armor, accessories, tools and ammunition. Keep crafting, loadout, progression, benchmarks and evidence separate. Preserve version, class and phase manifests and targeted stat and recipe overrides.

Resolve by game ID first, then unique name and origin during migration only. Manually review unmatched or ambiguous entries. Preserve aliases, reviews, overrides and shared class membership. Use IDs for all item relationships, measurements and browser lookups. Give armor sets independent IDs and distinguish non-item groups, stations, conditions and transformations. Retire name fallback once every displayed identity and special type validates.

### 3. Localization and sprites

Resolve English names, tooltips, NPCs, projectiles, buffs, shop requirements, recipe conditions and shared references. Use runtime values for substitutions and flag unresolved dynamic text. Resolve texture paths, extract Calamity assets and read matching installed vanilla content to fill the partial snapshot. Convert to browser images, select animation frames, deduplicate by hash and retain attribution. Review redistribution rights before including new assets. Report missing, corrupt, oversized, mismatched or duplicate images. Require local equipment sprites and allow labeled material fallbacks. No external image requests.

### 4. Acquisition extraction

- Preserve all recipes for equipment, materials, stations and consumables, including alternate ingredients, groups, input and output quantities, multiple stations and conditions.
- Export NPC and item loot for enemies, bosses, events, bags, crates and containers. Preserve branches, chained rules, difficulty, first-kill rewards, quantity ranges and shared versus per-player drops. Show percentages only when their interpretation is established. Flag custom logic.
- Record vendor, base price, currency, progression, difficulty, time, biome, stock conditions and rotation. Distinguish registered and dynamic inventories and explain variable prices.
- Check Shimmer, Exhume, exchanges and progression-dependent transformations against all 28 supplementary records before retiring any source.
- Review world generation, chests, ore, fishing, biomes, shrines, structures, NPC rewards, events, harvesting and special Calamity mechanics. Sampled absence cannot prove unobtainability.

Require a documented method or explicit unresolved case for each item and full recipe links for craftable additions.

### 5. Targeted wiki evidence

Identify missing and conflicting facts after export. Reuse cached evidence first. Fetch only selected gaps or changed records on demand for special mechanics, unusual sources, effects, progression verification, imagery, explanations and history. Check current robots directives per host and requesting agent. Prefer permitted MediaWiki APIs, batch compatible requests, rate-limit and retry. Treat content as untrusted. Record URL, revision, retrieval date, release and attribution. Review differences before promotion. Preserve validated cache entries when offline and report unresolved gaps. No automatic crawl or network dependency in builds or tests.

Use `npm run wiki:gaps`, `npm run wiki:refresh -- --changed` or `npm run wiki:refresh -- --item CalamityMod/GildedDagger`.

### 6. Progression and profiles

Build a graph linking items, recipes, drops, stations, vendors, locations and requirements. Iterate to a fixed point. Require all inputs, stations and conditions, any valid group member, and the earliest valid alternative route. Require selected armor pieces and headpiece for a set. Track pieces independently. Cycles need an external seed. Unknowns remain unresolved. Probability alone does not delay unlocks. Store supporting paths. Compare current and proposed milestones, conditions, alternatives, missing evidence and reasons. Preserve reviewed values pending approval.

Share one profile across all views. Default Guide mode follows ordered milestones. My World evaluates Corruption, Crimson or unrestricted reference, Classic/Expert/Master, Standard/Revengeance/Death, ore rework or vanilla progression, individual bosses, events, schematics, discoveries and other unlocks. Validate combinations against the game. Count distinct mechanical victories for reworked ore tiers and retain specific boss gates for drops. Show temporary requirements such as rain, night, biome and rotating stock. Label special seeds and Journey-only conditions outside initial controls. Support local storage, reset, import and export. Preserve equipped choices for comparison and explain unavailable items.

### 7. Equipment classification

Evaluate every registered item. Pilot Rogue by reconciling 149 candidates, 84 original weapons, 65 omissions and 49 approximate milestones. Verify sprites, recipes, acquisition, modifiers and Loadout in the built app. Continue in registry order through melee, ranged including consumables, magic, summoner including minions, sentries, whips and special summons, and hybrids. Include sets, variants, standalone armor, combat, movement, defensive and utility accessories, wings, mining and fishing tools, multitools, other usable tools, ammunition and all supporting materials and stations. Share canonical records across categories. Retain explicit research exclusions for vanity, inaccessible, internal and deprecated records.

### 8. Effects, compatibility and modifiers

Use isolated players and a disposable world. Reset state between tests and allow initialization. Compare an empty baseline with each piece, complete set, headpiece variant, accessory and relevant combination. Capture defense, class damage, crit, speed, projectile velocity, mana, life, regeneration, damage reduction, minion and sentry capacity, movement, flight, stealth and other supported stats. Separate low-health, environmental, time, hit, buff, stealth and set abilities. Require verified activation and calculation before applying conditional values. Otherwise show explanations.

Check mutual exclusions, non-stacking upgrades, wings, duplicates, dependent effects and difficulty slots across selection, comparison and suggestions. Compare all 81 original weapon modifiers and accessory prefixes with game definitions, eligibility, multipliers, flat bonuses, rounding, minimum changes, Rogue rules and rejection cases. Require traceable numeric effects.

### 9. Ammunition and attack behavior

Offer compatible ammo, profile availability and a base-weapon comparison. Clear invalid choices on weapon changes. Account for damage, velocity, knockback, substitutions, conversions and conservation. Review each class by milestone. Verify projectile counts and contributions, bursts, reuse, charging, channeling, hit cooldowns, piercing, splitting, explosions, bounces, damage over time, secondary attacks, ammo changes, Rogue stealth and summon behavior. Record verified base properties and distinguish modeled attacks from situational limitations.

### 10. Measured DPS

Use real gameplay in an isolated test environment. Prototype on predictable simple attacks before scaling. Run resumable batches. At five 35-second trials the original 1,074 weapons require about 52 hours before setup and special cases.

| Protocol parameter | Standard value |
|---|---|
| Target | One stationary targetable NPC, zero defense, no knockback |
| Gear | No armor, accessories, prefix or buffs |
| World | Classic, Standard Calamity |
| Attack | Normal primary attack, fixed documented distance per behavior |
| Resources | Documented compatible basic ammo and replenished mana and ammo |
| Timing | Five seconds of warm-up, 30 seconds measured, five repetitions |
| Result | Mean DPS and observed range |

Measure game ticks and actual attributed target damage including attributable projectiles, secondary hits, explosions and damage over time. Clear targets, pending projectiles, summons, buffs and player state between trials. Define separate procedures for contact, charge/release, channel, returning attacks, summons, sentries, whips, consumables, stealth and unusual resources. Standard summons use one entity. Label alternate attacks and positioning exceptions independently.

Store weapon ID, release, protocol, loadout, ammo, distance, target, durations, trials, mean, range and limitations. Flag failed attacks, inconsistent targeting, incomplete attribution and unusual variability. Display a fixed measured result beside the changing estimate with test gear and conditions visible. Keep measurements outside dynamic gear rankings. Show unavailable with a reason when unverified. Every eligible weapon needs a valid result or documented limitation.

### 11. Offline browser integration

Equipment needs appropriate class and category filters, exact milestones, acquisition and world availability, expandable methods, conditions, alternatives, rates and recipe links. Crafting needs every covered recipe, intermediate material, station construction, transformations, ingredient and station reverse lookups, expandable chains, recursion detection and back navigation. Loadout needs ammo, accessory modifiers, wings and utility, compatibility, reviewed conditional bonuses, estimates and benchmark methodology. Keep experimental bonuses identifiable.

Make shared controls accessible from each view. Recalculate routes and filters without losing selected equipment. Embed normalized browser records only, deduplicate sprites and records, index IDs and relationships, render incrementally and expand chains on demand. Exclude raw exports, evidence snapshots and trial logs from the HTML.

### 12. Release automation

Target maintenance commands are listed below. Check package scripts before use. Keep ordinary builds and tests Node-only. Run extraction and gameplay testing separately.

| npm script | Purpose |
|---|---|
| data:audit | Coverage, inconsistencies and unresolved evidence |
| game:export / game:import | Capture, normalize and validate local snapshots |
| assets:extract | Gather local sprites |
| acquisition:build / progression:analyze | Build links and suggest unlock milestones |
| effects:measure / benchmark | Collect equipment deltas and resumable DPS measurements |
| wiki:gaps / wiki:refresh | Identify gaps and selectively refresh evidence |
| data:diff / data:validate | Compare releases and check the candidate |
| data:refresh | Coordinate extraction and review reporting |
| test | Build and run offline regression tests |

Stage an isolated candidate separately. Compare additions, removals, renames, stats, timing, gear effects, recipes and quantities, drop probabilities, requirements, sprites, stale reviews, benchmark invalidation and dependent changes. Import validated direct facts, refresh only impacted evidence, retest affected gear, review conflicts and inferences, validate the complete candidate, then build and test offline. Invalidate measurements when implementation, dependencies, environment or protocol changes. Retest more broadly when impact is uncertain. Require reproducible unchanged refreshes. Promote a validated snapshot as a unit and retain the previous compatible snapshot for rollback.

### 13. Verification and documentation

Cover export versions, missing mods, completeness and repeatability, duplicate identities, renames, shared classes, invalid links, alternate recipes, groups, stations, conditions, transformations, drops, bags, shops, world sources, cycles, unknowns, boss order, profiles, categories, exclusions, milestones, stat math, compatibility, stacking, ammunition, invalid and stale trials, fixed benchmarks, wiki cache and restrictions, version conflicts, safe serialization, embedded assets and offline operation.

Exercise the built HTML after UI changes. Verify a complete Rogue chain, armor by component, accessories by station, evil alternatives, different mechanical boss orders, disabled ore rework, difficulty changes, ammo damage, incompatible accessories, a fixed benchmark while changing gear, shared state across all three views and offline desktop and mobile layouts in both themes.

Maintain README, architecture and feature guides, contributing instructions, local game reference and in-app help. Document snapshot capture, source trust, conflict and progression review, benchmarks, responsible evidence refresh, release comparison and recovery. Keep generated HTML, raw game files and temporary environments out of commits.

## Release checklist

- [ ] Every registered item is classified or explicitly excluded.
- [ ] Every eligible item appears in its applicable views.
- [ ] All displayed equipment has a persistent identity and local sprite.
- [ ] Every covered craftable item has complete registered recipes.
- [ ] Acquisition methods have traceable evidence or documented limitations.
- [ ] All views agree on progression and availability.
- [ ] Players can configure world settings and individual progression.
- [ ] Armor and accessory calculations reflect verified game behavior.
- [ ] Ammo and modifiers respect compatibility.
- [ ] Every eligible weapon has a measured benchmark or documented exception.
- [ ] Dynamic estimates and fixed measurements are clearly distinguishable.
- [ ] Wiki access is targeted, cached and optional during builds.
- [ ] Version changes produce actionable reports.
- [ ] Automated and browser checks pass.
- [ ] One self-contained offline HTML file remains the deliverable.
