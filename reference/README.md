# Game files for catalog research

The local snapshot is under `reference/game-files/terraria-1.4.4.9_calamity-2.2.4/`. It contains the files for Terraria 1.4.4.9 as shipped with tModLoader 2026.10.3.1, Calamity 2.2.4, and its required dependency Calamity Mod Music 2.1. Git ignores the game files. The [SHA-256 inventory](SHA256SUMS.txt) records every file relative to the snapshot root so another installation can be compared with this one.

## Find a fact

| Looking for | Where to look inside the snapshot |
| --- | --- |
| Calamity names and tooltip descriptions | Search `calamity/Localization/en-US/` for the display name or internal item name. The 65 HJSON files include weapons by class, armor by stage, accessories, materials, buffs, projectiles, and shared text. Follow references such as `{$Common.ArmorPenetration}` to their definitions. |
| Vanilla names and tooltips | Search `terraria-tmodloader/en-US/Items.json` for the English name, then use its internal key to find related entries. The neighboring language files include projectile names, NPC names, and shared text. |
| Vanilla item defaults, modifiers, and firing behavior | Under `terraria-tmodloader/source/Terraria/`, start with `ID/ItemID.cs` to resolve an internal name to its number, `Item.cs` for defaults, `Player.cs` for equipment and firing logic, and `Projectile.cs` for hits and cooldowns. These files were embedded in the shipped PDB. |
| Vanilla crafting and acquisition | In the same source directory, start with `Recipe.cs` and `RecipeGroup.cs` for recipes and substitutions. `GameContent/ItemDropRules/` contains drop rules. `terraria-tmodloader/metadata/` includes material and tile metadata and Journey research counts. |
| Calamity item stats, changes to vanilla items, and recipes | Inspect `calamity/CalamityMod.dll` in a .NET assembly viewer. Its matching PDB is alongside it. Follow item defaults, global item adjustments, recipe registration, and projectile behavior as appropriate. The archive also contains packaged assets such as item sprites. |
| Vanilla item images | `terraria-tmodloader/Content/Images/` contains the item XNB files supplied by this tModLoader installation. This is a partial sprite set. The atlas’s existing display-ready images live in `assets/sprites/`. |

For example, search the snapshot with `rg -n AerialTracker calamity/Localization/en-US` from its root. The Draedon's Arsenal file gives the weapon’s display name and multi-line tooltip. Use the same internal name to find its implementation in the assembly.

## Provenance and use

| Source relative to the Steam library’s `steamapps/` | Files collected |
| --- | --- |
| `common/tModLoader/` | `tModLoader.dll`, its PDB, XML API reference, and item image files. English JSON and metadata were extracted from the DLL. Selected C# files were extracted from the PDB. The standalone Terraria installation on this machine is 1.4.6.2. |
| `workshop/content/1281930/2824688072/` | Workshop metadata and the complete `2026.6/CalamityMod.tmod`. The package header identifies Calamity 2.2.4 built with tModLoader 2026.6.3.4. English localization, the compiled mod, symbols, package info, and description are also unpacked for inspection. |
| `workshop/content/1281930/2824688266/` | Workshop metadata and the complete `2025.12/CalamityModMusic.tmod`. Calamity declares this mod as a dependency. |

Workshop directory labels identify tModLoader release lines. Read the package headers to confirm the mod versions when collecting another snapshot. For historical copies, compare hashes with the inventory even if the directory names match.

## Refresh the game registry

After the isolated environment below is prepared, run `npm run data:refresh` to rebuild the exporter, write an ignored candidate and compare its records against the current registry. Use `npm run data:diff` to repeat the comparison. Both commands require the supported releases. Review the changes before running `npm run game:import`, which replaces the registry. Run `npm run data:validate` afterward. Keep a copy of the previous registry for rollback.

Schema 2 includes initialized projectile samples, positive NPC identities, reported NPC and container loot, standard NPC shop entries, direct Shimmer mappings, Exhume upgrades from Calamity 2.2.4 `EnchantmentManager.ItemUpgradeRelationship` and item properties. The exporter records both directions of conversion separately when the game defines them. Check the transformation comparison in `npm run data:audit` before accepting changes. Reported drop outcomes retain condition class names. Custom rules can report no outcomes or omit context. The exporter asks for global NPC rules once with an unused net ID and keeps them separate from per-NPC rules. Check `Conditions.CanDrop` implementations in tModLoader when interpreting them. Developer bag eligibility uses `ItemID.Sets.BossBag` and `PreHardmodeLikeBossBag`. The three catalog rewards come from `Player.OpenBossBag` and `TryGettingDevArmor`. Verify dynamic stock and world generation separately. Treat these rows as research evidence and avoid assuming a reported rate is unconditional. The [reviewed sources](../data/progression/sources.json) supplement the export. Recheck Terraria IDs in `ID/ItemID.cs`, the methods cited in each record and the Calamity assembly hooks when upgrading. The audit separates missing registered sources from missing indexed sources. Neither establishes unobtainability.

The [checked-in registry](../data/game/registry.json) contains initialized item samples and active registered recipes from an English dedicated server using the default mod configuration. Vanilla IDs such as `LightDisc` and mod IDs such as `CalamityMod/AerialTracker` identify items across the export. Ingredient groups contain their concrete member IDs. Conditions retain both their localization keys and display text. Loadout reads item defaults by ID, including burst duration, reuse delay and any limit on uses per animation. It adds the player’s base 4% to the item’s crit bonus. Equipment checks armor piece IDs against the exported head, body and leg slots.

On Windows, run the following from the repository root with the matching tModLoader installation. Set `$install` to the installed tModLoader folder. Use a fresh work directory for each release so the server loads only the listed mods with default settings. The server copy keeps export logs and mod builds separate from a play profile.

```powershell
$install = 'E:/SteamLibrary/steamapps/common/tModLoader'
$repo = (Get-Location).Path
$work = Join-Path $repo 'reference/game-files/export-work'
$files = Join-Path $repo 'reference/game-files/terraria-1.4.4.9_calamity-2.2.4'
New-Item -ItemType Directory -Force "$work/run", "$work/profile/Mods" | Out-Null
robocopy $install "$work/run" /E /XD tModLoader-Logs /NFL /NDL /NJH /NJS /NP
if ($LASTEXITCODE -ge 8) { throw 'Copying tModLoader failed' }
Copy-Item "$files/calamity/CalamityMod.tmod", "$files/calamity-music/CalamityModMusic.tmod" "$work/profile/Mods"
$flags = @('-server', '-nosteam', '-tmlsavedirectory', "$work/profile", '-savedirectory', "$work/save")
Push-Location "$work/run"
try {
    & ./dotnet/dotnet.exe tModLoader.dll @flags -build "$repo/tools/AtlasExport"
    if ($LASTEXITCODE) { throw 'Building AtlasExport failed' }
    Set-Content "$work/profile/Mods/enabled.json" '["CalamityModMusic","CalamityMod","AtlasExport"]'
    $env:CLASS_ATLAS_EXPORT = "$work/registry.json"
    & ./dotnet/dotnet.exe tModLoader.dll @flags -language en-US
    if ($LASTEXITCODE) { throw 'Exporting the registry failed' }
} finally {
    Remove-Item Env:CLASS_ATLAS_EXPORT -ErrorAction SilentlyContinue
    Pop-Location
}
node scripts/import-game-registry.cjs "$work/registry.json"
```

The [export mod](../tools/AtlasExport/AtlasExport.cs) writes after recipe setup and exits before world selection. The importer checks the loaded releases, mod list, and ID references. Review the registry diff, especially recipe yields, ingredient quantities and groups, station IDs, and new conditions. Compare recipe overrides and reviewed weapon fields against the new records, including changes to item timing or damage class. Run `npm test` and exercise a changed recipe in both Equipment and Crafting. For acquisition milestones and conditional weapon behavior, follow the [catalog review workflow](../CONTRIBUTING.md#add-or-correct-equipment).

### Rogue acquisition evidence

For Terraria 1.4.4.9 with Calamity 2.2.4, the registered Classic drops on `CalamityMod/AquaticScourgeHead` and `CalamityMod/OldDuke` include Scourge of the Seas and Toxicant Twister respectively. In Expert and Master, follow the corresponding `AquaticScourgeBag` and `OldDukeBag` item drop rules in the registry. Use `npm run progression:analyze -- --item CalamityMod/ToxicantTwister --difficulty Expert` to inspect the bag path.

For Plaguenade, check the registered `CalamityMod/Plaguenade` recipe, Queen Bee and her bag for Beenades, and the `CalamityMod/PlagueCellCanister` drops. In the same release's `calamity/CalamityMod.dll`, inspect `CalamityMod.NPCs.PlagueEnemies` and the `SpawnChance` methods of Melter, PestilentSlime, PlaguebringerMiniboss, PlagueCharger, PlagueChargerLarge, Plagueshell and Viruling. These Jungle spawns require `NPC.downedGolemBoss`, making canisters available before the Plaguebringer Goliath fight.
