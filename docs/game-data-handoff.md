# Class Atlas handoff — 14 December 2026

Follow the [fixed-snapshot plan](game-data-plan.md). The DPS work is on `codex/dps-pilot`. Keep the current patch and estimate-only Loadout. Do not start a graphical game client or build an updater. No merge, push or publication is part of this work.

## M7B — Estimate classification and comparisons

Run `npm run estimates:audit` for the report included under `estimates` in the full audit. The 1,165 unique IDs across 1,166 class entries have 711 reviewed DPS estimates (including 40 simulations) and 454 per-hit results. No basic estimates, missing reasons or orphaned weapon overrides remain. The 19 consumable Ranged additions have no prefix choices. Six Classless attacks use the average of the five class bonuses. Evil Smasher inherits all five in full. Both models count generic bonuses once.

The [stationary target model](browser-views.md#loadout-estimates) covers Snowstorm Staff and all 39 yoyos. Regression tests exercise three sizes for every yoyo. Shared projectile immunity, attack cycles and weighted random hits deserve particular attention in any comparison with gameplay. The [server trials](../reference/README.md#attack-trials) cover all 454 per-hit IDs. All 454 have optional lab DPS at 16, 32 and 64 px, giving 1,165 weapons with a DPS option. Treat the three-run range as a description of the sample. It does not establish accuracy against moving targets.

The six Ranged channel cases were checked against the shipped assembly. Chicken Cannon, Mineral Mortar and Surge Driver have explicit intervals. Barracuda Gun depends on release and contact. Contagion and Riftburst ramp up over time. Preserve per-hit comparisons for these three until a supported model covers those conditions. Use the saved timing sources in the overrides.

### Attack validation

All 4,086 trials recorded hits. The [extended checks](../data/game/attack-checks.json) matched unadjusted hit damage to the target’s life loss for all 60 runs. Check the time window before interpreting high values. At 32 px, Universe Splitter averaged 75,528 before crits in the first ten seconds and 31,200 over thirty seconds from one use. Staff of Blushie rose from 11,543 to 47,038. Distances, inputs and target placement differ between profiles. The measurements cover a stationary test enemy with replenished resources. Moving targets, resource limits and other attack modes remain outside this test.

### M4 — Pre-boss Rogue crafts

Nasty Cholla, Throwing Brick and Web Ball have verified pre-boss crafting routes, local sprites, modifier eligibility and normal attack reviews. The registry and WebBallBol.OnHitNPC take precedence over the wiki for Web Ball’s reuse and one-second stealth debuff. Throwing Brick also comes from a new character’s Starter Bag. See the review reasons in `data/stats-overrides.json`.

### M4 — Jungle and Desert Scourge

Spore Knife is available pre-boss. Fishbone Boomerang and Seafoam Bomb require Desert Scourge materials. Scourge of the Desert comes from the boss or its bag. The four reviewed routes resolve in Classic, Expert and Master. Fishbone Boomerang compares damage per hit because return time limits throws.

### M4 — Reviewed throws and encounter rewards

The Rogue catalog covers all 149 registered candidates. Spadefish counts as a Rogue weapon even though it can mine. Heavenfallen Stardisk comes from the Astral Chest. All 149 weapons have normal-attack reviews. The estimate audit reports 133 reviewed DPS estimates and 16 per-hit comparisons. Preserve the timing limits recorded in the overrides and the alternate throws on Spear of Destiny, Hypothermia and Reality Rupture. For Urchin Stinger and Utensil Poker the game truncates individual projectile damage before critical strikes. Use the initialized registry and the pinned CalamityMod.dll when the published description differs.

### M7C — Estimate coverage

All milestones have attack reviews. Mage has 138 DPS estimates and 83 per-hit results. Melee has 238 and 123, including the shared Prismatic Breaker. Summoner has nine direct whip estimates and 140 per-hit results. Keep autonomous attacks independent of cast speed. Use one contact per animation for direct swings, thrusts and whips. The pinned item and projectile definitions govern burst limits, damage shares and shared hit cooldowns. Preserve per-hit comparisons for variable timing or hit counts unless a supported model covers those conditions.

## Current snapshot and open work

- **M1–M3** — Static export, persistent ID mapping, recipe and source exploration, cached evidence, progression analysis and shared world profiles work. The registry contains 8,247 items and 4,967 recipes. Use the fixed English snapshot for any later corrections.
- **M4** — All 149 registered Rogue weapons and 22 shared armor entries are linked. No pending candidates or approximate milestones remain. The default guide resolves 95 weapons directly. The other 54 require explicit access or discoveries. Check the item trace for the specific player requirements on conditional routes.
- **M5** — The catalog includes 120 armor entries, 690 accessories including 74 wings, 299 tools and 113 ammo types. All displayed IDs have a local sprite and at least one source. Of these, 236 use supplementary source evidence without a registered route. Of 28 imported transformations, 26 match registered data. Two are withheld with reasons in the recipe overrides. Keep the pinned Ice Boomerang and Glacier Fang decisions separate from the post-Moon Lord Shimmer conversions in Item.GetShimmered.
- **M5 progression** — The [gear routes](../data/progression/gear.json) cover 1,102 IDs. The access conditions overlap with difficulty restrictions. Of 684 conditional paths, 151 depend on music. There are 77 difficulty or mode restrictions and one special-seed reference. Eleven earlier conditional routes preserve later alternatives. The audit has no pending gear IDs. Individual armor pieces without a separate catalog milestone appear as candidates. Their sets and variants have separate checks. Classic covers 581 direct matches, 578 conditional routes, one independent encounter and five restrictions across 1,165 weapons. Expert and Master each have 584 direct matches, 579 conditional routes, one independent encounter and one restriction. No unexplained weapon or armor disagreements remain in these models. Of 120 armor entries, 79 match directly, 40 require explicit access and Moon Lord Legs require a special seed. All 378 pieces have a modeled path or that restriction. These are guide comparisons. Actual access depends on player settings and discoveries.
- **M5 classification** — All 8,247 IDs have registry roles. The utility review includes hooks, gathering and storage tools, buckets, sponges, laboratory locators, golf equipment, building tools and vendor vouchers. The remaining 418 general and 134 projectile IDs include mounts, pets, cosmetics, keys, events, collectibles and alternate item states. These are research categories. The audit candidate filters cover class attacks, functional accessories, powered tools and registered ammo. A zero candidate count cannot establish completeness for unflagged items. The armor-only Wulfrum weapon, unavailable music box and placed cannon ammunition have explicit exclusions.
- **M6** — The 1,244 protocol 2 equipment cases include 691 accessories, 378 pieces, 163 combinations, one baseline, four stacks, two empty controls and five conditional comparisons. Zero unstable samples. Reuse [saved observations](../data/game/equipment-effects.json). Both prior normalized captures matched SHA-256 `ea2539a1949ccd13a402a9cbb917c165f26ff21a708545904c2d06bf4c99e5fc`. Preserve equipment lab files and controls.
- **M6 integration** — 81 selectable weapon modifiers, 23 accessory prefixes and 4,391 ammo combinations for 223 displayed weapons. The additional 24 sampled ammo pairs belong to the Clentaminators and Flare Gun. The wing exclusivity test uses real catalog pairs. The 12 sampled exceptions are reconciled. Ten contribute verified values. For movement the baseline is 150%, so a 30-point observed increase represents a 20% gear bonus. Blood Pact contributes 25 life per full 100 base HP. The Community and Soaring Insignia keep eight state-dependent observations descriptive. The audit compares these separately from passive values.
- **M7A** — Complete. Loadout uses one calculated result. The fixed game snapshot, offline build and manual same-patch verification tools remain.
- **M8** — The current offline HTML is 4,999,561 bytes. The timing measurements below refer to the earlier 4,795,625-byte build. Follow the [offline verification procedure](browser-views.md#offline-verification) to reproduce the comparison. At 1,256 CSS pixels, offline headless Chrome rendered the first row at a median 96.3 ms and completed all 341 initial rows at 122.5 ms. The local origin/main baseline c209add was 2,147,933 bytes and measured 78.3 ms for both. Each build had one warmup followed by seven alternating navigations. Times vary by machine.

## Last checks

The 107 Node tests include packaged simulation checks for every supported target size and saved builds. Data and estimate audits agree, with no missing sprites, unknown equipment sources, unexplained stat differences or stale attack overrides. The three progression reports have no unresolved or differing stages. Conditional, restricted and independent encounters retain their limitations.

Chrome decoded 2,613 distinct sprites. The offline desktop and phone checks at 1,256 and 390 CSS pixels included both themes, the 21 revised weapon placements, Gilded Dagger through Gold Bar to Gold Ore and back, armor by material, accessories by station, alternate boss orders, crate keys, world evil, ore settings, difficulty, individual music tracks and profile search. Checks covered import and export, invalid profile recovery, keyboard selection, wing conflicts, ammo and modifiers, known and unknown attack timing and per-hit comparisons.

## Merge and distribution

Keep the source data, scripts, tests and local sprites together. The generated HTML, comparison files, server environment and original game assets stay outside version control. The checks use the locally available Git refs. Recheck integration if main advances. Confirm artwork redistribution permissions before publishing. No automatic update, benchmark, merge or publication step is part of the plan.

For a correction, follow the [gear review workflow](../CONTRIBUTING.md#review-registry-gear) and compare all three difficulty traces. A modeled path establishes a possible route under its stated assumptions. It cannot establish every world roll, dynamic shop predicate or alternate source.
