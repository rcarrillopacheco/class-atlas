# Browser views

## Keep a feature together

Each feature folder has a `view.html` template, a `styles.css` stylesheet, and a `view.js` factory. Keep controls, event handlers, and mutable state with the view that owns the interaction.

| Feature | Responsibilities |
| --- | --- |
| [Equipment](../src/equipment/) | Class filters, the milestone scope and local range, search, sorting, grouping, and equipment rows. |
| [Crafting](../src/crafting/) | Recipe dropdowns, material and station lookups, and links back to the weapons that use them. The explorer in [explorer.js](../src/crafting/explorer.js) follows registered recipes and possible sources by ID, links Shimmer and Exhume inputs to their outputs, indexes yields on first use and keeps its own history. Equipment uses the same dropdown renderer. |
| [Loadout](../src/loadout/) | The continuous item browser, equipped items, accessory slots and suggestions, and modifier selection. Change calculations in [stats.js](../src/loadout/stats.js), result cards or comparison tables in [results.js](../src/loadout/results.js), and the inline picker and rows of buttons in [picker.js](../src/loadout/picker.js). |

[Shared browsing](../src/shared/browse.js) owns the class, progression panel, boss conditions, deduplicated all-class index, and reusable stat and effect filters. It sends the latest milestone to Loadout and Crafting. Equipment also receives the lower bound for New here or Range. Keep temporary filters local. The context and current build use separate versioned local storage entries alongside the existing world profile. The builder restores validated IDs and keeps out-of-filter gear in hidden options for comparison.

Shell markup and navigation buttons live in [index.html](../src/index.html). Use the [shared stylesheet](../src/styles.css) for theme tokens and common controls. The [field guide layout](../src/guide.css) follows the feature styles in the package. Reuse the [DOM helpers](../src/shared/dom.js) for common elements and the [browser catalog helpers](../src/shared/catalog.js) for class options, weapon ownership, and progression lookups.

The Equipment view lists accessories and wings separately. Tools and ammunition use source links without an Equip action. Loadout groups accessories by phase and checks their individual milestones. Recordings appear under Music tracks with progression limits cleared. Ammunition options and the current selection use the same availability status as Equipment. A profile change keeps an unavailable choice visible for comparison. My World checks the original ingredient, altar or Shimmer access and any boss gate for special conversions.

## Playthrough planner

[The planner](../src/planner.js) connects the three views through a shared dialog. Equipment and the recipe explorer expose actions by persistent game ID. Armor sets use a set key and link to their individual pieces. Search combines the source index with the deduplicated equipment catalog. The progression panel can suppress future stages and limit planner search to gear under the cap. Explicit source navigation still covers the full index.

The planner stores named snapshots, recent plans, tracked targets, recipe choices, inventory and preparation checklists in atlas-planner-v1. World settings and gear restoration remain owned by their original factories. Saved comparisons show recorded stats. Loadout computes upgrade previews and hypothetical combat results. Share links encode a target, class and milestone, or gear snapshot in the URL fragment. Confirm before loading gear or applying a shared progression selection.

For a recipe plan, allocate owned quantities once, carry surplus from completed batches, and treat unexpanded branches and cycles as external requirements. Choices apply to every occurrence of an ingredient in that plan. Verify changes with the planner tests, including multi-output recipes, shared inputs and cyclic conversions.

## Offline verification

The [row renderer](../src/shared/dom.js) fills Equipment, material and recipe lists, related items and the Loadout picker in batches. Build and filter the full result set before queuing rows. Submit a fresh queue, including an empty one, on each change to cancel old work. The first 40 rows render immediately, followed by up to 80 per animation frame. The picker also renders through the selected option and finishes pending rows for keyboard navigation to the end. Wait until the relevant container clears `aria-busy` before checking all its rows.

Run `npm test` and `npm run data:audit`. Open the built file with networking disabled. Check both themes at 390 and 1,256 CSS pixels, including rapid filter changes, keyboard selection, long ingredient lists and recipe navigation in both directions. Change world settings with a route open and an item equipped. Verify that filters, source details, availability notes and comparison units agree across views. Check that images decode and that no external requests occur until a source link is followed.

For comparable timing, alternate the two builds in the same browser and viewport. Warm each once and take the median of seven navigations. From DOMContentLoaded, use animation frames to measure elapsed time since navigation start when the first Equipment row has a layout box and when the list finishes rendering. Record both times and the final row count alongside the build’s byte count. These are local measurements and can vary by machine.

## World profiles

[World settings](../src/shared/world.js) owns profile validation, storage and progression state. [Shared progression](../src/shared/progression.js) constructs routes and resolves dependencies for both the browser and command-line reports. The browser applies world-specific requirements before resolving routes. Guide mode skips this calculation. Use the shared eligibility and status functions in all three views. Loadout resolves the selected armor variant to its registered piece ID and checks that piece in its slot, including the Beetle chest variants. Profile changes refresh the explorer without adding history and preserve equipped items for comparison.

## Connect views through the app

The [app entry point](../src/app.js) constructs the views and passes callbacks between them. Equipment rows call `equipItem` for weapons, armor, and accessories. Loadout owns the selection and updates the dock and results. A change to the Equip button’s placement belongs in Equipment. A change to what happens to the selected loadout milestone belongs in Loadout.

My World tracks fishing locations, vendor access, crafting conditions, events and individual Exo Mechs victories. Search within the objectives to narrow the visible checkboxes. This leaves the saved profile intact. Matching track names open the recording list. A blank Music Box alone cannot unlock a recording. Golf and Angler thresholds include lower tiers. Confirm only the conditions available in your world. A chest discovery and the required key are separate checks. Ordinary mining respects world evil. The Burrower encounter can supply ore from either evil. A pumpkin patch needs a source of Pumpkin Seeds. Bottled Water recipes require Near water. Underground enemy access and Wall of Flesh together enable the corresponding Soul of Light or Night drops. Mark laboratory chest access separately from reading or decrypting schematics.

For event materials, select the event and its prerequisite boss. For example, Solar Veils need a Solar Eclipse after Calamitas Clone, while Darksun Fragments need a Solar Eclipse after the Devourer of Gods. Mark each mech you have defeated last across completed fights. Sea King stock requires Giant Clam and Desert Scourge. Bandit and Archmage stock requires the corresponding move-in flag and boss milestone. Frosty Flare also requires all three mechanical bosses. The Astral Chest requires Astrum Aureus and chest access. Fishing access describes the actual biome, independent of native world evil. Water crate fishing switches from Wooden to Pearlwood Crates when Wall of Flesh is checked. Blood Moon fishing has a separate control. The Wooden Chest loot flag also enables Kylie. Clinger and Ichor Sticker drops follow the selected evil. Mark a Dungeon chest and its matching key separately. The opposite-evil island checkbox confirms an opened chest. Its unlock requirements remain unverified. World evil determines the island and Dungeon alternatives in standard seeds. Crafting distinguishes obtaining Murasama from unlocking its use in Equipment and Loadout. Choose the highest Angler milestone reached to include earlier rewards. The explorer retains reference links when requirements are unmet. A modeled catch or rotating sale means it is possible under the selected conditions.

My World counts the two extra slots using Terraria Player.IsItemSlotUnlockedAndUsable and Calamity ILChanges.MasterModeCelestialOnionCheck and CelestialOnion.UseItem. The Onion used in Master sets the Expert unlock. Outside Master it enables the Master slot. Loadout numbers active slots consecutively for comparison. Shrinking capacity sets excess items aside with their modifiers until a compatible slot reopens or the user removes them.

Equipment, the accessory picker and suggestions use the same conflict check. It ignores the slot being replaced and checks duplicate IDs, wing slots and registered incompatibilities in the other slots. Each occupied accessory slot offers eligible modifiers in a native select. Loadout keys these selections by game ID, keeps them through redraws and drops them when the item leaves the loadout. The calculator includes the selected modifiers in comparisons and suggestions. Replacement previews start without a modifier. Use accessoryContributions for both previews and totals. CalamityPlayer.OtherBuffEffects grants the highest gloveLevel speed once. CalamityPlayer.PostUpdateEquips checks kbGlove once for true melee damage. ElementalGauntlet.UpdateAccessory adds a separate 10%. Keep the two glove groups separate because Titan Glove and Feral Claws grant different benefits. Player.UpdateEquips grants skyStoneEffects once while CalamityGlobalItem.UpdateAccessory subtracts melee speed per active item. Day and night stones remain conditional.

The native ammunition select matches registry `usesAmmo` and `ammo` categories by persistent ID. The calculator checks compatibility again for each preview. Changing weapons keeps a compatible choice and clears incompatible ammo. The Crafting explorer supplies acquisition links for the selected ammo.

The persistent Loadout browser and each row of buttons drive a hidden select that holds the value, the options and their milestone groups. The view's change handlers listen to the select, and the tests set the select directly or click the visible control. Fill a new select from the view script rather than the template, because the test harness does not read template options.

Follow that pattern when adding another interaction. Expose the action from the owning factory and pass it to the caller through the app. This keeps filters, selected items, focus, and return navigation under the control of the code that manages them.

## Package and check an edit

The [packager](../scripts/build/page.cjs) reads the view templates and styles from its `views` list. Browser scripts share a private scope in the order given by `appScripts`. When splitting a browser script, add the new file to that list before the code that needs it. A new top-level view also needs a template marker and navigation button in the shell, plus registration and wiring in the app. Each template marker appears exactly once.

Run `npm test` to rebuild and exercise the [feature tests](../tests/). Their [test harness](../tests/support/atlas.cjs) runs the bundled app with a small DOM implementation. For a UI change, open the built HTML and exercise the affected control and any transition it triggers. For layout changes, check both themes and viewport sizes around the affected breakpoint.

## Reviewed armor effects

My World checks the required pieces of the selected armor variant. Forbidden Circlet can be compared alone or with its robes and treads. Changing profiles preserves the selection for comparison. Loadout applies generic bonuses across classes and adjusts positive damage reduction once after stacking. Equipment lab observations do not measure combat DPS.

## Shared accessory bonuses

Flesh Knuckles, Berserker's Glove and Hero Shield grant 25 maximum life once across the equipped group. Angelic Alliance grants 8% generic damage and another 7% for summons. Mollusk's four extra slots appear in the total capacity bonus. The two automatic Shellfish occupy those slots.

Planebreaker's Pouch shares one arrow saving roll with the other quivers. Its general ammo roll is independent. For arrows, each roll saves 20%, so 80% × 80% = 64% of eligible shots consume ammunition before other effects. Fossil armor adds another 20% roll. With the pouch and arrows, the combined saving chance becomes 48.8%. The estimate labels the sources it includes and skips consumption estimates for nonconsumable ammo.

Loadout separates flat life, bonuses per complete 100 base HP and the multiplier applied by The Pact during equipment reset. For example, 450 base HP gives four increments of the Affliction bonus, or 40 HP. Flight time uses 60 ticks per second. Effects that depend on time, health, mana or submersion remain in the notes unless the relevant state is modeled.

Rogue estimates use zero accumulated stealth. Each attack note distinguishes the normal throw from stealth effects. For example, Urchin Stinger adds two half-damage projectiles rounded down individually. Reality Rupture averages three normal hits and one quadruple-damage lance over two throws. Samsara Slicer and System Bane compare damage per hit because their active-projectile limits make the next use depend on return time or lifetime. Maximum stealth is capacity, not an active damage bonus. God Slayer Mask and Auric Tesla Plumed Helm show the additional full-life bonuses as notes. Gem Tech totals use the armor with inactive gems and describe each active gem separately. Forbidden Circlet and Gem Tech share the same item identities across class filters.

## Loadout estimates

The build assigns each weapon a classification and timing model. Keep the DPS and hit rate null for per-hit comparisons. Calculation details use the same cycle length, weighted hits and critical multiplier as the result. Keep the disclosure open across gear changes. Use the same calculation in the result card, modifier table and accessory suggestions. Compare expected DPS for a fixed attack rate. When the calculator returns a null estimate, explain the limitation and compare damage per hit. Never treat a missing rate as zero. The result card describes direct hits, projectile assumptions and exclusions. A direct swing, thrust or whip strike counts one contact per animation even when the use timer is shorter. For example, Grax has a four-frame use time and counts one hit over 16 frames. Check both cases in the packaged app after changing the calculation.
