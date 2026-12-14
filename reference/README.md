# Game files for catalog research

The local snapshot is under `reference/game-files/terraria-1.4.4.9_calamity-2.2.4/`. It contains the files for Terraria 1.4.4.9 as shipped with tModLoader 2026.10.3.1, Calamity 2.2.4, and its required dependency Calamity Mod Music 2.1. Git ignores the game files. The [SHA-256 inventory](SHA256SUMS.txt) records every file relative to the snapshot root so another installation can be compared with this one.

## Attack trials

Run `npm run attacks:measure` with the isolated Windows tModLoader profile described in [the exporter](../scripts/export.cjs). The command rebuilds AtlasExport, reads the game IDs, distances, input modes and inventory ammo from [attack samples](../data/game/attack-samples.json), then writes a candidate under the ignored `reference/game-files/export-work/attacks-*` directory. Review the candidate and server log before replacing the checked-in file. The normal build and offline app use only the checked-in data.

[AttackLab](../tools/AtlasExport/AttackLab.cs) runs during dedicated server setup before world hosting. Each row starts with a fresh player, fresh stationary zero-defense square slime, cleared projectiles and immunity, and replenished resources. The player has room for ten minions and ten sentries. The harness calls Player.Update and each active projectile’s Update at 60 ticks per second. It supplies input, enables Hardmode and the Devourer of Gods unlock, and initializes client key bindings. The process skips saves, biome visuals, achievements and packet transmission. Pulse Turret reads its stand height directly from the pinned raw image header. The server runs without a graphical client or NPC AI.

Each run lasts 600 ticks from first use. The [input descriptions](../scripts/attack-samples.cjs) cover continuous use, release timing, placement, circular aim and target elevation. Ares uses a single plasma cannon. Flamsteed Ring deploys the mech and switches to a Copper Shortsword so the game redirects item use to its laser. The three biome blades use Cold, True Cold and Whirlwind respectively. Distances are initial horizontal separations. A dash can move the player out of range.

Each trial stores hit count and normalized damage. Divide critical hits by two before summing. A size requires positive results for all three seeds. Keep misses and errors visible and inspect the server log before adjusting inputs. Seeds control the main random stream, but mod state can vary. The sample excludes damage over time. It can favor opening bursts or undercount attacks that ramp up.

After reviewing the candidate and updating the local samples, run **npm run attacks:measure -- --verify**. This replays the 20 highest mean 32 px results for 30 seconds per seed and checks unadjusted damage against NPC life lost. Review the generated checks file before copying it into [attack checks](../data/game/attack-checks.json). Each row contains the input plan followed by hits, normalized damage, raw damage and life lost. The build checks the plans and all 60 totals. This verifies hit accounting under the server conditions. Testing against real encounters requires separate gameplay evidence.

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

## Verify the game registry

The checked-in registry is sufficient for ordinary work. To investigate a discrepancy on the pinned patch, run `npm run game:export` in the isolated environment below, then `npm run data:diff` to compare the local candidate with the saved registry. Both require the same supported versions. Use `npm run game:import` only after reviewing a necessary correction. It replaces the registry. Verify with `npm run data:validate`.

The exporter checks every distinct pair of functional accessories using `ItemLoader.CanAccessoryBeEquippedWith` on a fresh player. The game hook checks both directions. The registry stores rejected pairs on both item records. A permitted combination may still have effects that do not stack.

The `accessorySamples` table records immediate changes in selected fields for each functional accessory. Each test starts with a fresh player after `ResetEffects` and places a cloned item in slot 3. All current items run `GrantArmorBenefits`. Vanilla items except Spore Sac and the reviewed Elemental Gauntlet run `ApplyEquipFunctional` with visuals enabled and Calamity loaded. The `functionalHook` flag distinguishes those samples. Mod items such as Frozen Cube can spawn projectiles and require a live world for this step. A blank effects object only means no measured field changed during these calls. The test skips inventory updates, later player hooks, environmental setup and combat. Compare two exports and inspect `accessoryReview` in `npm run data:audit` before investigating differences in a test world.

Weapon compatibility comes from Item.CanApplyPrefix and Item.Prefix on separate clones of initialized damaging items. The exporter reads TryGetPrefixStatMultipliersForItem for the first accepted item per prefix and the Rogue stealth multiplier separately. Review the 82 records in weaponPrefixes. HorribleWeaponPrefix.RollChance is zero. ReforgeChange.ChoosePrefix uses Rogue prefixes for Rogue weapons. Keep application eligibility separate from reforge odds or progression through reforge tiers.

### Extract local gear

Use the isolated installation above with PowerShell and Node 22 or newer for the PNG conversion. Ordinary builds use the committed snapshot. Substitute the printed directory and matching Terraria Content folder.

```powershell
node scripts/export.cjs --gear
./scripts/gear-textures.ps1 reference/game-files/export-work/gear-XXXXXX 'E:/SteamLibrary/steamapps/common/Terraria/Content'
node scripts/import-gear.cjs reference/game-files/export-work/gear-XXXXXX
npm test
npm run data:audit
```

The dedicated server records English tooltips, texture paths, animation counts and mod images. The export passes the utility-tool ID list to include grappling hooks, mobility tools, lab finders, vouchers and other items without mining or fishing power. Pair each new ID with its source routes, sprite and progression record before running the full suite. The PowerShell step reads vanilla XNB images with the local FNA decoder and supporter images from tModLoader. The importer checks versions, extracts the first raw frame and writes local PNGs and gear records. Review the diff for cropped animations, missing credits and unresolved text. Check redistribution permissions for Re-Logic, Calamity, Calamity Mod Music and tModLoader artwork before publishing. Keep extracted source files in the ignored export directory.

### Equipment measurement

Run `npm run effects:measure` separately from static export. The launcher builds AtlasExport and creates a unique ignored directory under export-work. A dedicated server generates a disposable medium Classic world with seed 184720 and no UPnP. EquipmentLab runs in PostWorldGen and exits before hosting. Plans, raw observations and the normalized candidate stay in that directory. Repeat the run and compare candidates before replacing data/game/equipment-effects.json. Keep raw trials local.

Protocol 2 uses a fresh player at spawn for each case, at noon in dry weather without an eclipse or prefixes. EquipmentLab resets the player, copies functional armor slots and runs UpdateEquips, UpdateArmorSets, PostUpdateEquips and PostUpdateMiscEffects five times. It compares the last two passes with the empty baseline and clears projectiles between cases. Compare hook values only. Combat, dash behavior and full flight are outside this test.

Armor combinations use itemAnimation = 1 to stop stealth regeneration through CalamityPlayer.UpdateStealthGenStats. The lab rejects any stealth buildup. Separate unequipped controls confirm zero deltas for the animation and one HP below full life. God Slayer and Auric Tesla Rogue sets run both at full life and one HP below. Gem Tech runs with fresh gems and with all six regeneration countdowns set to 60. These are controlled test states, not player profile settings.

Fish Stocks changes power when miscCounter is divisible by 60. The lab advances the counter from 1 through 5 and checks that it holds power at 0, -2 or +2 for the respective case. The extreme readings demonstrate conditional changes only. They do not estimate typical performance or a probability distribution.

The capture includes aggro, whip range and speed, Throwing and Rogue contributions, four independent Terraria ammo flags and Calamity ammo cost. Review the paired deltas in worldEffects.controlledChanges. Raw movement deltas include Calamity scaling. The neutral Fish Stocks case and empty controls must remain free of bonuses. Do not import unstable readings.

Accessory prefix samples come from `AtlasExport.RegistryExport.PostSetupRecipes`. The exporter checks `Item.CanApplyPrefix` on each functional accessory, then calls `Player.GrantPrefixBenefits` on a fresh player with the default defense multiplier and a clone of one eligible item per prefix. The saved effects are differences in supported player fields immediately after that call. This does not measure ongoing combat, item combinations or conditional buffs. Check Warding and Armored against Calamity’s `VanillaPrefixChangeSystem` when updating releases.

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
