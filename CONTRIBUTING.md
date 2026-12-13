# Contributing to Class Atlas

## Run the atlas locally

From the repository root, use Node.js 20 or newer and run `npm test`. This builds the atlas and runs the regression suite. With Node alone, run `node scripts/build.cjs` followed by `node --test`. Open `dist/Class Atlas.html` directly in a browser. Run `npm run build` after an edit to preview it. The project requires no package installation.

## Add or correct equipment

Use `npm run data:audit` to identify candidates and unresolved accessory names. Record verified accessory IDs in `data/equipment/accessories.json`. Document verified vanity or unmatched imports in `data/equipment/accessory-exclusions.json` and review exclusions on each release. On a release upgrade, revisit the pinned mod versions and expected inventory in `scripts/validate-export.cjs` against a fresh isolated export before importing it.

Start with the Terraria and Calamity releases in [data/versions.json](data/versions.json). Use the [local game-file reference](reference/README.md) to find exact-release item defaults, tooltip text, recipe definitions, and Calamity adjustments. When citing a local definition, record the release, file, and internal item or method name so others can locate it in their copy. On a release upgrade, review the evidence for affected items before changing their catalog files’ `targetVersions`.

1. Start with a neighboring entry in `data/equipment/<class>/weapons.json` or `data/equipment/<class>/armor.json`. Check the item's acquisition method against its official wiki page, including any Calamity changes. Set its stage to the earliest milestone where it can be obtained and explain the drop, purchase, or crafting requirement in the note.
2. Copy the stage spelling from `data/phases.json`. Order in this file determines progression across the app. For a milestone rename, update every catalog reference in the same change.
3. Set each weapon’s `gameId` to its persistent ID in the registry. On a shared armor record, list the individual piece IDs in `gameIds`, including alternate headpieces. For a full item record, include its origin, wiki link, and local sprite path following the existing entries. Use lowercase, hyphenated sprite filenames and preserve wiki credits. Shared armor records live in `data/equipment/armor.json`. Each class’s armor file lists the sets it uses by exact name and origin, with a class-specific acquisition note.
4. Supply loadout stats for each new weapon or armor entry. For a weapon, add its modifier set by game ID in `data/loadout/weapon-modifiers.json` or set `modifiers` in a targeted stat override, then follow the review below. For armor, check the set effects and each applicable variant. Link each selectable variant to its registered piece in `data/equipment/armor-variants.json`. Run `npm run effects:measure` twice in the isolated environment after changing the piece inventory. Compare normalized candidates before replacing `data/game/equipment-effects.json`. Check `worldEffects` in the audit for conflicts. Retain conditional values for review. Include the recipe for a craftable addition covered by the crafting guide.
5. For a new class, add its ID, display label, damage type, and weapon kinds to `data/classes.json`. Add its weapon and armor files under `data/equipment/<class>/`. The build, wiki importers, class selectors, and filter checks read the registry. A class with no weapon subtypes uses an empty `kinds` object.

Base weapon stats, registered recipes and item identities come from the [game registry](data/game/registry.json). To regenerate it, follow the [export and review steps](reference/README.md#refresh-the-game-registry). For a manual recipe or material fix, use `data/recipe-overrides.json` so the change survives the next wiki refresh. For a weapon stat, armor effect, or accessory fix, use `data/stats-overrides.json`.

For individual research, start with `npm run wiki:gaps` and use `npm run wiki:refresh -- --item <gameId>` only for a selected page. Check its revision, release history and local game definitions. Cached wikitext is untrusted research material. Keep it outside commits and record reviewed changes in the appropriate catalog or override with source attribution.

After refreshing wiki imports, compare the changed recipes, stats and effects with sources for the target releases. Add version-specific differences to the overrides. The build reports the new SHA-256 for each changed import. Record it under `wikiImports` in the version manifest after reviewing the diff. This pins the offline inputs across later wiki edits.

### Review weapon stats

1. For a progression pass, follow `data/phases.json` and list every weapon in the requested class or kind at the next applicable milestone. Compare the registered item sample and any existing override with the sources for each item.
2. For a Terraria weapon, check the supported vanilla defaults and Calamity’s adjustments. For a Calamity weapon, check the item definition and any inherited Terraria defaults. Link the release or exact commit you used. If the source snapshot predates the target, check the intervening release notes in the manifest for relevant changes.
3. Check base damage, knockback, use time, and applicable crit chance, projectile velocity and mana cost. For ranged weapons, trace primary fire through the firing method or held projectile when necessary. Count volleys separately from projectiles, include burst recovery in sustained rate, and describe charge or target-dependent timing. Count the projectiles one use releases, with any weaker or occasional shots, and check the projectile's hit cooldown: projectiles that share one cooldown per enemy cap the hits per second. Note explosions, splits, bounces, debuffs and other lingering damage. Keep ammo, modifiers and conditional damage out of the base value.
4. Use the registry for matching defaults. Put any justified difference and attack-specific fields in the [stat overrides](data/stats-overrides.json). Record shots per use in `projectiles` and a shared per-target cooldown cap in `hitLimit`. Add a `weaponReviews` entry with the item names, the verified registry or override fields and supporting source links. Describe damage the estimate leaves out in `extraDamage`, and use `note` for a short player-facing explanation of other special behavior. If evidence is missing for a field, report the gap and leave it outside the review.
5. Run `npm test`. In the built HTML, select the class, milestone and weapon, then check the unmodified Loadout values, displayed rate or timing explanation, projectiles per use, uncounted damage and review links. Report the items covered, meaningful corrections and checks run.

## Work on a view

Use the [browser view guide](docs/browser-views.md) to place templates, styles, state, and actions that cross views. If the view needs new catalog fields, trace them through the [catalog and build guide](docs/catalog-and-build.md).

## Submit a change

Every feature merged or pushed to `main` must be complete and verified end to end. Keep work in progress on a feature branch or in a draft pull request. Before marking a pull request ready, check which existing views, controls, and data the feature affects. Include the supporting data, assets, and integrations in the same change, and verify that they work together in the built app.

For example, when adding items to the equipment filters, include recipes for any craftable additions covered by the crafting feature. Verify that those items appear under the intended filters, show their recipes, and can be found through their ingredients and stations in the crafting guide where applicable. New weapons and armor also need their loadout stats, and should be checked in the Loadout view.

Run `npm test` for app and catalog changes. For a progression edit, find the item in the built app with its class and phase selected and confirm it appears under the intended milestone. For a layout change, check the affected view in both themes.

Keep a pull request focused on one change. Describe what changed and how you checked it. Link the relevant wiki page for data corrections and include a screenshot when it helps reviewers see a UI change. Include source files and required sprites in the diff. The build produces the shareable HTML locally.

For a progression review, run `npm run progression:analyze -- --class rogue` (substitute the class ID) and inspect individual paths as described in the [progression review guide](docs/catalog-and-build.md#review-progression-candidates). Treat inferred stages as review leads. Keep the existing source checks for each milestone.

## Reviewed armor effects

Record reviewed generic and class bonuses in `armorClassSplits.entries` in `data/stats-overrides.json`. Check the individual pieces, combination and supported game implementation before approving a split. Use variant `requires` IDs when a standalone piece and full set have different requirements. Run `npm run data:audit` and inspect `worldEffects` for discrepancies and unstable samples.

Compare two independent equipment captures using the [protocol 2 controls](reference/README.md). Review differences by sample kind, IDs and state. Inspect `worldEffects.controlledChanges` before applying a new numeric effect. A conditional reading alone cannot establish a passive bonus.

## Review gameplay benchmarks

Follow the [benchmark protocol](docs/benchmarks.md). Keep trial files, client logs and saves in the ignored local environment. Add only reviewed records to the versioned benchmark catalog. Verify the fixed comparison, disclosure and unavailable state in the built HTML.
