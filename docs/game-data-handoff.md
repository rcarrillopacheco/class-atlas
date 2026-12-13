# Class Atlas handoff — 13 December 2026

M6 is complete for the current Loadout catalog on `codex/game-pipeline`. See the [agreed plan](game-data-plan.md). Preserve the working tree, including `scripts/build/armor-effects.cjs` and `tests/loadout-registry.test.cjs`. No merge or release has been made.

## M7 gameplay benchmarks

The [contact pilot](benchmarks.md) is verified. Five trials per weapon yielded 21.42 DPS for Wooden Sword and 37.00 for Iron Broadsword. Resuming from the local `benchmark-hfpCV6` directory reproduced both summaries. Run `npm run benchmark` to see coverage without launching the client.

All 41 tests passed. The audit and release comparison ran successfully. Edge checks at 492 and 1,256 CSS pixels covered both themes, fixed measurements across gear changes, test details and the unavailable state. The offline HTML contains summaries only.

Next, pilot a simple projectile attack with documented basic ammunition and fixed distance. Verify projectile ownership, target damage, timing and cleanup between trials before scaling. Check the contact fingerprint before changing exporter code and remeasure affected results.

## M6 verification

The two final protocol 2 exports (effects-2AqOQi and effects-JOmSFw) matched SHA-256 ea2539a1949ccd13a402a9cbb917c165f26ff21a708545904c2d06bf4c99e5fc. Both reproduced all 1,216 stable protocol 1 results. The prior snapshot is in ignored `reference/game-files/export-work/effects-2AqOQi/protocol1.json`.

The 1,244 cases include one baseline, 691 accessories, 378 pieces, 163 combinations, four stacks, two empty controls and five conditional comparisons. Zero unstable samples remain. The audit shows 1,001 direct matches, 121 scaled movement checks, 24 adjusted reductions, four scaled life checks and 12 conditional fields. No unexplained differences, missing compared fields or unresolved variants remain. This comparison covers the displayed catalog and the equipment hooks in [the protocol](../reference/README.md).

All 38 Node tests passed. The registry checks cover 1,074 weapons, 81 selectable weapon modifiers, 23 accessory prefixes and 4,391 ammo pairs for 223 displayed ammo users. The other 24 registered pairs belong to the two Clentaminators and Flare Gun. The wing exclusivity test injects two real registry wing entries into the test catalog because the current 202 displayed accessories include no wings. Edge checks covered both themes at 1256 and 492 pixels, including Rogue variants, full-life and gem exclusions, modifier selection, ammo conservation, equipment conflicts and profile changes.

## Implemented in the working tree

- Saved the [full roadmap](game-data-plan.md) and linked it from the README. Updated project, browser, catalog and game environment guidance.
- The isolated static exporter covers 8,247 items and 4,967 recipes. Existing work includes persistent ID maps, reverse recipe and source exploration, registered drops, shops and transformations, targeted cached wiki evidence, shared Guide and My World profiles, progression analysis and the partial Rogue pilot.
- M6 previously added accessory identity validation, 202 linked displayed accessories, 23 sampled accessory prefixes, duplicate/wing and registered conflict checks, difficulty slots and character unlocks, preservation of inactive equipment, and immediate effect samples. Added true melee and speed inheritance, glove and celestial stacking rules and reviewed corrections.
- The latest static export records 82 weapon prefix definitions and 42,629 accepted item/prefix pairs. The build reconciles all 81 selectable modifiers, excludes zero-weight Horrible, preserves Rogue selection rules and uses deduplicated per-item pools. Serrated uses 0.90 timing. The picker retains choices by ID. Compatibility does not predict reforge odds.
- Static Player.PickAmmo samples cover 4,415 pairs across 226 ammo users, including tools and Coin Gun. The latest two static exports matched byte for byte and were imported after diff review. Loadout uses selected projectile substitutions, first/last-shot flags, nonconsumable labels, combined weapon, armor and accessory conservation chances and vanilla quiver effects. Firing hooks, custom consumption and other conditional effects still require review.
- Equipment review reconciled 40 shared and class-specific splits, including eight Rogue variants. The Rogue filter now links 22 shared armor entries. The lab controls and repeat procedure are in the game reference.

## Remaining roadmap

- Close earlier coverage gaps. Complete sprites and localization, acquisition and exact progression review, Rogue candidates and approximate milestones, other class omissions, utility gear, wings, tools and supporting chains. The original pilot had 65 Rogue candidates outside the catalog. Regenerate current counts before starting the next data pass.
- M7 remains open. The other 1,072 weapons have documented measurement gaps. Keep the M5 catalog omissions separate.
- M8 remains open. Complete release staging, dependency invalidation, rollback, performance measurements and the full browser matrix. Follow the roadmap checklist before any release.
