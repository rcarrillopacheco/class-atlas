# Class Atlas handoff — 13 December 2026

Follow the [fixed-snapshot plan](game-data-plan.md). The working branch is `codex/game-pipeline`. Keep the current patch and estimate-only Loadout. Do not start a graphical game client or build an updater. No merge, push or publication is part of this work.

## M7B — Estimate classification and comparisons

Run `npm run estimates:audit` for the report included under `estimates` in the full audit. The 1,139 unique IDs across 1,140 class entries have 657 reviewed DPS estimates, zero basic estimates and 482 per-hit results. Of the per-hit results, 140 are autonomous summons, 271 have unknown timing and 71 have a use cycle with variable hits.

The six Ranged channel cases were checked against the shipped assembly. Chicken Cannon, Mineral Mortar and Surge Driver have explicit intervals. Barracuda Gun depends on release and contact. Contagion and Riftburst ramp up over time. Preserve per-hit comparisons for these three until a supported model covers those conditions. Use the saved timing sources in the overrides.

### M4 — Pre-boss Rogue crafts

Nasty Cholla, Throwing Brick and Web Ball have verified pre-boss crafting routes, local sprites, modifier eligibility and normal attack reviews. The registry and WebBallBol.OnHitNPC take precedence over the wiki for Web Ball’s reuse and one-second stealth debuff. Throwing Brick also comes from a new character’s Starter Bag. See the review reasons in `data/stats-overrides.json`.

### M4 — Jungle and Desert Scourge

Spore Knife is available pre-boss. Fishbone Boomerang and Seafoam Bomb require Desert Scourge materials. Scourge of the Desert comes from the boss or its bag. The four reviewed routes resolve in Classic, Expert and Master. Fishbone Boomerang compares damage per hit because return time limits throws.

### M4 — Reviewed throws and encounter rewards

The Rogue catalog covers all 149 registered candidates. Spadefish counts as a Rogue weapon even though it can mine. Heavenfallen Stardisk comes from the Astral Chest. All 149 weapons have normal-attack reviews. The estimate audit reports 133 reviewed DPS estimates and 16 per-hit comparisons. Preserve the timing limits recorded in the overrides and the alternate throws on Spear of Destiny, Hypothermia and Reality Rupture. For Urchin Stinger and Utensil Poker the game truncates individual projectile damage before critical strikes. Use the initialized registry and the pinned CalamityMod.dll when the published description differs.

### M7C — Estimate coverage

All milestones have attack reviews. Mage has 137 DPS estimates and 84 per-hit results. Melee has 199 and 161, including the shared Prismatic Breaker. Summoner has nine direct whip estimates and 140 per-hit results. Keep autonomous attacks independent of cast speed. Use one contact per animation for direct swings, thrusts and whips. The pinned item and projectile definitions govern burst limits, damage shares and shared hit cooldowns. Preserve per-hit comparisons for variable timing or hit counts unless a supported model covers those conditions.

## Current snapshot and open work

- **M1–M3** — Static export, persistent ID mapping, recipe and source exploration, cached evidence, progression analysis and shared world profiles work. The registry contains 8,247 items and 4,967 recipes. Continue localization, sprites, identity migration, environmental sources and verified milestones with each group.
- **M4** — All 149 registered Rogue weapons and 22 shared armor entries are linked. No pending candidates or approximate milestones remain. The default guide resolves 97 weapons directly. The other 52 require explicit access or discoveries. Check the item trace for the specific player requirements on conditional routes.
- **M5** — The catalog includes 120 armor entries and 202 displayed accessories. Audit candidates include 489 functional accessories, including 74 potential wings, and 148 tools. Verify eligibility. The 113 ammo candidates are already represented in the Loadout selector. Count selector and catalog coverage separately. Of the displayed items, 34 lack a registered source but have supplementary information. Two supplementary transformations still require review.
- **M6** — Complete for current Loadout coverage. The 1,244 protocol 2 equipment cases include 691 accessories, 378 pieces, 163 combinations, one baseline, four stacks, two empty controls and five conditional comparisons. Zero unstable samples. Reuse [saved observations](../data/game/equipment-effects.json). Both prior normalized captures matched SHA-256 `ea2539a1949ccd13a402a9cbb917c165f26ff21a708545904c2d06bf4c99e5fc`. Preserve equipment lab files and controls.
- **M6 integration** — 81 selectable weapon modifiers, 23 accessory prefixes and 4,391 ammo combinations for 223 displayed weapons. The additional 24 sampled ammo pairs belong to the Clentaminators and Flare Gun. No wings are currently displayed. The exclusivity test injects registry wings. Retest with actual additions.
- **M7A** — Complete. Loadout uses one calculated result. The fixed game snapshot, offline build and manual same-patch verification tools remain.
- **M8** — Complete for the current snapshot. The single offline file is 3,802,447 bytes. On this machine, seven alternating offline Edge navigations after warmup at 1,256 CSS pixels gave a median of 86 ms to first Equipment layout and 108 ms to all 341 rows. The comparison build took 112 ms for both. Recheck with the [offline verification procedure](browser-views.md#offline-verification) after large catalog or rendering changes.

## Last checks

All 66 Node tests passed. The data and estimate audits agree, with no missing explanations, orphaned weapon overrides or missing sprites. The built HTML tests cover per-hit modifier rankings for all eligible weapons. Offline Edge checks covered all 730 Mage, Melee and Summoner entries at 390 and 1,256 CSS pixels in both themes, including unmodified values, timing, attack assumptions, exclusions and review links. All 345 displayed DPS values for these classes match a separate calculation from the reviewed attack data. Edge decoded all 1,689 distinct sprites offline. The cross-feature matrix passed in both themes at 390 and 1,256 CSS pixels without external requests or uncaught exceptions.

The browser checks covered the Gilded Dagger chain through Gold Bar and Gold Ore to a drop source, Copper Helmet from Copper Bar, and Aglet from the anvil station. Changing world evil, mechanical boss victories, altar settings and difficulty updated routes. Removing the Old Duke victory hid Toxicant Twister in Equipment, updated the open Crafting route and marked the retained Loadout selection outside progress. The Loadout checks covered ordinary attacks, volleys, fixed and variable channels, a minion, Rogue stealth exclusions, gear, ammunition, conflicting accessories, suggestions, calculation details and keyboard navigation.
