# Catalog and build

## Choose the source of a change

| What you want to change | Where it lives |
| --- | --- |
| Class order, labels, damage type, or weapon kinds | [Class registry](../data/classes.json). The class ID also names its equipment folder. |
| Progression order | [Phases and milestones](../data/phases.json). Items reference milestone names, so a rename includes the records that use it. |
| Weapon facts or class-specific armor notes | [Equipment catalogs](../data/equipment/). Each class has a `weapons.json` and an `armor.json`. |
| An armor set’s milestone, sprite, or wiki link | [Shared armor](../data/equipment/armor.json). Each class that uses the set references its exact name and origin and supplies its own note. |
| A manual correction to imported data | [Recipe and material overrides](../data/recipe-overrides.json) or [weapon, armor, and accessory overrides](../data/stats-overrides.json). The loaders apply these after reading the imported files. |
| A systematic change to what a wiki refresh produces | The matching `fetch-*.cjs` script in [scripts](../scripts/). Its outputs live under [crafting](../data/crafting/) or [loadout](../data/loadout/), with local images under [sprites](../assets/sprites/). |

The README describes the record formats and override behavior in detail. Use those references when editing individual fields. [Recipe formats](../README.md#recipes-and-the-crafting-guide) · [Loadout formats](../README.md#loadout-data)

## Follow a record into the offline file

The [build entry point](../scripts/build.cjs) uses the [catalog readers](../scripts/catalog.cjs) and runs the feature loaders in order. Put checks for item identity, milestones, class membership, and weapon kinds in the [equipment loader](../scripts/build/equipment.cjs). The [crafting loader](../scripts/build/crafting.cjs) resolves recipe results, ingredients, groups, and stations. The [loadout loader](../scripts/build/loadout.cjs) validates stats, modifiers, armor variants, and accessories.

The loaders supply the `classes`, `crafting`, and `loadout` fields of the embedded catalog alongside `phases` and `registry`. The [sprite helper](../scripts/build/sprites.cjs) embeds local images. The [page packager](../scripts/build/page.cjs) combines those inputs with the browser sources. A normal build uses the checked-in data. Run a wiki fetch when refreshing that data is part of the task.

## Example — a weapon used by two classes

Prismatic Breaker appears in both Melee and Ranged. Its class records determine where it can be browsed, while recipes and weapon stats use its exact name as their key. Keep both class entries when updating its availability. A shared recipe correction belongs once in the recipe overrides.

For a craftable addition, check the item under its class and milestone, open its recipe, follow an ingredient or station into Crafting, and equip the weapon in Loadout. These steps exercise the links that individual JSON files cannot verify on their own.
