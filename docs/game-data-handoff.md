# Class Atlas handoff — 13 December 2026

Follow the [fixed-snapshot plan](game-data-plan.md). The working branch is `codex/game-pipeline`. Keep the current patch and estimate-only Loadout. Do not start a graphical game client or build an updater. No merge, push or publication is part of this work.

## M7B — Estimate classification and comparisons

Run `npm run estimates:audit` for the report included under `estimates` in the full audit. The 1,074 unique IDs across 1,075 class entries have 179 reviewed estimates, 511 basic estimates and 384 per-hit results. The latter include 140 autonomous summons, 82 variable attacks and 162 channel attacks without a supported interval (109 Melee, 47 Mage, 6 Rogue).

The six Ranged channel cases were checked against the shipped assembly. Chicken Cannon, Mineral Mortar and Surge Driver have explicit intervals. Barracuda Gun depends on release and contact. Contagion and Riftburst ramp up over time. Preserve per-hit comparisons for these three until a supported model covers those conditions. Use the saved timing sources in the overrides.

### Next chunk — M4 Rogue pilot

Recount registered candidates, displayed items and approximate stages before editing. Start with a bounded group at the earliest applicable milestone. Follow the plan for sources, eligibility, sprites, crafting, progression and zero-stealth behavior. Keep the remaining groups in the handoff.

## Current snapshot and open work

- **M1–M3** — Static export, persistent ID mapping, recipe and source exploration, cached evidence, progression analysis and shared world profiles work. The registry contains 8,247 items and 4,967 recipes. Continue localization, sprites, identity migration, environmental sources and verified milestones with each group.
- **M4** — 84 Rogue weapons and 22 shared armor entries are linked. Review the remaining 65 candidates and 46 approximate milestones.
- **M5** — The catalog includes 120 armor entries and 202 displayed accessories. Audit candidates include 489 functional accessories, including 74 potential wings, and 149 tools. Verify eligibility. The 113 ammo candidates are already represented in the Loadout selector. Count selector and catalog coverage separately. Of the displayed items, 32 lack a registered source but have supplementary information. Two supplementary transformations still require review.
- **M6** — Complete for current Loadout coverage. The 1,244 protocol 2 equipment cases include 691 accessories, 378 pieces, 163 combinations, one baseline, four stacks, two empty controls and five conditional comparisons. Zero unstable samples. Reuse [saved observations](../data/game/equipment-effects.json). Both prior normalized captures matched SHA-256 `ea2539a1949ccd13a402a9cbb917c165f26ff21a708545904c2d06bf4c99e5fc`. Preserve equipment lab files and controls.
- **M6 integration** — 81 selectable weapon modifiers, 23 accessory prefixes and 4,391 ammo combinations for 223 displayed weapons. The additional 24 sampled ammo pairs belong to the Clentaminators and Flare Gun. No wings are currently displayed. The exclusivity test injects registry wings. Retest with actual additions.
- **M7A** — Complete. Loadout uses one calculated result. The fixed game snapshot, offline build and manual same-patch verification tools remain.
- **M8** — Offline performance and final browser matrix still open.

## Last checks

All 43 Node tests passed. Both audit commands agreed on the classification totals with no missing reasons or orphaned weapon overrides. Offline Edge checks covered 12 weapons in both themes at 390 and 1,256 CSS pixels, expanded details, ammo, armor, modifiers and view switching. Repeat the full cross-feature matrix before final delivery.
