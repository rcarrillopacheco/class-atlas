# Class Atlas handoff — 13 December 2026

Follow the [fixed-snapshot plan](game-data-plan.md). The working branch is `codex/game-pipeline`. Keep the current patch and estimate-only Loadout. Do not start a graphical game client or build an updater. No merge, push or publication is part of this work.

## Next task — M7B

Start with the estimate classification and timing safeguards in the plan. Read [browser views](browser-views.md), [catalog and build](catalog-and-build.md) and [contributing](../CONTRIBUTING.md). Inspect the working tree before editing.

1. Map each unique displayed weapon ID to its registry item and existing Loadout calculation. Reuse reviewed timings, projectile patterns and hit limits. Carry the game channel flag through the build.
2. Audit the 162 channel-flagged weapons currently using the single-hit assumption. Prioritize explained per-hit fallbacks where firing rates lack support. Do not apply an ordinary item cycle to a held attack without evidence.
3. Add the shared classification report, calculation details and comparison tests specified in M7B. Verify the packaged HTML before moving to the Rogue pilot.

### Starting calculation inventory

Count unique IDs once across class views. These are existing calculation paths, not final classifications.

| Current path | Weapons |
| --- | ---: |
| Reviewed projectile calculations | 182 |
| Default single-hit calculation | 673 |
| Variable timing or projectile pattern with DPS withheld | 79 |
| Minions, sentries and special summons | 140 |
| Total | 1,074 |

The 162 flagged cases are a subset of the 673. They include 109 Melee, 47 Mage and 6 Rogue entries. The 261 Ranged entries have reviewed projectile or variable behavior. Review records can cover multiple weapons.

## Current snapshot and open work

- **M1–M3** — Static export, persistent ID mapping, recipe and source exploration, cached evidence, progression analysis and shared world profiles work. The registry contains 8,247 items and 4,967 recipes. Continue localization, sprites, identity migration, environmental sources and verified milestones with each group.
- **M4** — 84 Rogue weapons and 22 shared armor entries are linked. Review the remaining 65 candidates and 46 approximate milestones.
- **M5** — The catalog includes 120 armor entries and 202 displayed accessories. Audit candidates include 489 functional accessories, including 74 potential wings, and 149 tools. Verify eligibility. The 113 ammo candidates are already represented in the Loadout selector. Count selector and catalog coverage separately. Of the displayed items, 32 lack a registered source but have supplementary information. Two supplementary transformations still require review.
- **M6** — Complete for current Loadout coverage. The 1,244 protocol 2 equipment cases include 691 accessories, 378 pieces, 163 combinations, one baseline, four stacks, two empty controls and five conditional comparisons. Zero unstable samples. Reuse [saved observations](../data/game/equipment-effects.json). Both prior normalized captures matched SHA-256 `ea2539a1949ccd13a402a9cbb917c165f26ff21a708545904c2d06bf4c99e5fc`. Preserve equipment lab files and controls.
- **M6 integration** — 81 selectable weapon modifiers, 23 accessory prefixes and 4,391 ammo combinations for 223 displayed weapons. The additional 24 sampled ammo pairs belong to the Clentaminators and Flare Gun. No wings are currently displayed. The exclusivity test injects registry wings. Retest with actual additions.
- **M7A** — Complete. Loadout uses one calculated result. The fixed game snapshot, offline build and manual same-patch verification tools remain.
- **M8** — Offline performance and final browser matrix still open.

## Last checks

All 40 Node tests passed. The audit reported 1,001 direct equipment effect matches, zero unstable cases and no missing sprites for the currently audited equipment. Edge checks at 492 and 1,256 CSS pixels in both themes verified the single estimate, armor changes, ammo changes, autonomous attack fallback and layout width. These focused checks cover the cleanup. Run the full matrix in the plan before final delivery.
