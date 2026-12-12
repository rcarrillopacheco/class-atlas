using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Terraria;
using Terraria.ID;
using Terraria.ModLoader;

namespace AtlasExport;

public class AtlasExport : Mod { }

public class RegistryExport : ModSystem
{
    public override void PostSetupRecipes()
    {
        string output = Environment.GetEnvironmentVariable("CLASS_ATLAS_EXPORT");
        if (!Main.dedServ || string.IsNullOrEmpty(output))
            return;

        var mods = ModLoader.Mods.ToDictionary(mod => mod.Name, mod => mod.Version.ToString());
        string ItemKey(int type) => ContentSamples.ItemPersistentIdsByNetIds[type];
        // Mirror Player.PickAmmo_TryFindingSpecificMatches, including one fallback lookup.
        object LauncherMatches(Item weapon)
        {
            if (weapon.useAmmo <= 0) return null;
            var matches = AmmoID.Sets.SpecificLauncherAmmoProjectileMatches;
            int fallback = AmmoID.Sets.SpecificLauncherAmmoProjectileFallback[weapon.type];
            var result = new System.Collections.Generic.SortedDictionary<string, string>(StringComparer.Ordinal);
            foreach (int launcher in new[] { fallback, weapon.type })
                if (launcher != -1 && matches.TryGetValue(launcher, out var entries))
                    foreach (var pair in entries)
                        if (ContentSamples.ItemsByType[pair.Key].ammo == weapon.useAmmo)
                            result[ItemKey(pair.Key)] = ProjectileID.Search.GetName(pair.Value);
            return result.Count > 0 ? result : null;
        }
        var upgrades = CalamityMod.UI.CalamitasEnchants.EnchantmentManager.ItemUpgradeRelationship;
        var items = ContentSamples.ItemsByType.Values.Where(item => item.type > 0)
            .DistinctBy(item => item.type).OrderBy(item => item.type)
            .Select(item => new {
                id = ItemKey(item.type), name = Lang.GetItemNameValue(item.type),
                developerBag = ItemID.Sets.BossBag[item.type] && !ItemID.Sets.PreHardmodeLikeBossBag[item.type] ? (bool?)true : null,
                item.rare, item.value, item.maxStack, item.consumable, item.material, item.vanity,
                item.accessory, item.wingSlot, item.defense, item.pick, item.axe, item.hammer, item.fishingPole,
                item.channel, item.autoReuse, item.ArmorPenetration, item.ResearchUnlockCount,
                ammo = item.ammo > 0 ? ItemKey(item.ammo) : null,
                usesAmmo = item.useAmmo > 0 ? ItemKey(item.useAmmo) : null,
                launcherMatches = LauncherMatches(item),
                sandAmmo = ItemID.Sets.SandgunAmmoProjectileData[item.type] is ItemID.Sets.SandgunAmmoInfo sand
                    ? new { projectile = ProjectileID.Search.GetName(sand.ProjectileType), damage = sand.BonusDamage } : null,
                projectile = item.shoot > 0 ? ProjectileID.Search.GetName(item.shoot) : null,
                exhume = upgrades.TryGetValue(item.type, out int upgrade) ? ItemKey(upgrade) : null,
                shimmer = ItemID.Sets.ShimmerTransformToItem[item.type] > 0 ? ItemKey(ItemID.Sets.ShimmerTransformToItem[item.type]) : null,
                item.placeStyle, item.createWall, item.damage, item.knockBack, item.useTime, item.useAnimation, item.reuseDelay,
                item.useLimitPerAnimation, item.crit, item.mana, item.shootSpeed, damageClass = item.DamageType.FullName,
                armorSlot = item.vanity ? null : item.headSlot >= 0 ? "head" : item.bodySlot >= 0 ? "body" : item.legSlot >= 0 ? "legs" : null,
                tile = item.createTile >= 0 ? TileID.Search.GetName(item.createTile) : null
            });
        var groups = RecipeGroup.recipeGroupIDs.ToDictionary(pair => pair.Key, pair => {
            var group = RecipeGroup.recipeGroups[pair.Value];
            return new { name = group.GetText(), members = group.ValidItems.Order().Select(ItemKey) };
        });
        var groupKeys = RecipeGroup.recipeGroupIDs.ToLookup(pair => pair.Value, pair => pair.Key);
        var recipes = Main.recipe.Take(Recipe.numRecipes).Where(recipe => !recipe.Disabled)
            .Select(recipe => new {
                result = ItemKey(recipe.createItem.type), amount = recipe.createItem.stack,
                ingredients = recipe.requiredItem.Select(item => new { id = ItemKey(item.type), amount = item.stack }),
                groups = recipe.acceptedGroups.Select(id => groupKeys[id].First()),
                stations = recipe.requiredTile.Select(id => TileID.Search.GetName(id)),
                conditions = recipe.Conditions.Select(c => new { key = c.Description.Key, text = c.Description.Value })
            });

        var projectiles = ContentSamples.ProjectilesByType.Values.Where(p => p.type > 0).OrderBy(p => p.type)
            .Select(p => new { id = ProjectileID.Search.GetName(p.type), p.penetrate, p.extraUpdates, p.timeLeft,
                p.usesLocalNPCImmunity, p.localNPCHitCooldown, p.usesIDStaticNPCImmunity, p.idStaticNPCHitCooldown });
        var npcs = ContentSamples.NpcsByNetId.Keys.Where(i => i > 0).OrderBy(i => i)
            .Select(i => new { id = NPCID.Search.GetName(i), name = Lang.GetNPCNameValue(i) });
        var drops = new System.Collections.Generic.List<object>();
        void Report(string source, string kind, System.Collections.Generic.IEnumerable<Terraria.GameContent.ItemDropRules.IItemDropRule> rules) {
            foreach (var rule in rules) {
                var rates = new System.Collections.Generic.List<Terraria.GameContent.ItemDropRules.DropRateInfo>();
                rule.ReportDroprates(rates, new Terraria.GameContent.ItemDropRules.DropRateInfoChainFeed(1f));
                drops.Add(new { source, kind, rule = rule.GetType().FullName, results = rates.Select(r => new {
                    id = ItemKey(r.itemId), r.stackMin, r.stackMax, r.dropRate,
                    conditions = r.conditions?.Select(c => c.GetType().FullName)
                }) });
            }
        }
        // No NPC can have this net ID. Request global rules once, separately from NPC-specific loot.
        Report("all", "global", Main.ItemDropsDB.GetRulesForNPCID(int.MinValue, true));
        foreach (int i in ContentSamples.NpcsByNetId.Keys.OrderBy(i => i))
            if (i > 0) Report(NPCID.Search.GetName(i), "npc", Main.ItemDropsDB.GetRulesForNPCID(i, false));
        foreach (int i in ContentSamples.ItemsByType.Keys.OrderBy(i => i))
            if (i > 0) Report(ItemKey(i), "item", Main.ItemDropsDB.GetRulesForItemID(i));
        var shops = NPCShopDatabase.AllShops.OfType<NPCShop>().OrderBy(s => s.FullName)
            .Select(s => new { id = s.FullName, entries = s.ActiveEntries.Select(e => new {
                id = ItemKey(e.Item.type), e.Item.shopCustomPrice, e.Item.shopSpecialCurrency,
                conditions = e.Conditions.Select(c => c.Description.Key)
            }) });
        var functional = ContentSamples.ItemsByType.Values.Where(i => i.type > 0 && i.accessory && !i.vanity)
            .DistinctBy(i => i.type).OrderBy(i => i.type).ToArray();
        Dictionary<string, double> Stats(Player player)
        {
            var cal = player.GetModPlayer<CalamityMod.CalPlayer.CalamityPlayer>();
            return new() {
                ["defense"] = (int)player.statDefense, ["damageReduction"] = player.endurance * 100d,
                ["damage.all"] = player.GetDamage(DamageClass.Generic).Additive * 100d,
                ["damage.magic"] = player.GetDamage(DamageClass.Magic).Additive * 100d,
                ["crit.all"] = player.GetCritChance(DamageClass.Generic),
                ["armorPenetration"] = player.GetArmorPenetration(DamageClass.Generic),
                ["speed.melee"] = player.GetAttackSpeed(DamageClass.Melee) * 100d,
                ["moveSpeed"] = player.moveSpeed * 100d, ["manaMax"] = player.statManaMax2,
                ["manaCost"] = -player.manaCost * 100d, ["lifeMax"] = player.statLifeMax2,
                ["luck"] = cal.calamityBonusLuck, ["partialLifeRegen"] = cal.partialLifeRegen,
                ["friendlyMinions"] = cal.friendlyMinions, ["stealthGeneration"] = cal.accStealthGenBoost * 100d
            };
        }
        var accessoryPrefixes = new List<object>();
        for (int prefix = 1; prefix < PrefixLoader.PrefixCount; prefix++) {
            if (PrefixID.Search.GetName(prefix) == "ModLoader/UnloadedPrefix") continue;
            var eligible = functional.Where(item => item.CanApplyPrefix(prefix)).ToArray();
            if (eligible.Length == 0) continue;
            var sample = eligible[0].Clone();
            sample.prefix = prefix;
            // A new player has not yet run the equipment reset that initializes defense multipliers.
            var player = new Player { statDefense = Player.DefenseStat.Default };
            var before = Stats(player);
            player.GrantPrefixBenefits(sample);
            var effects = Stats(player).Select(pair => new { pair.Key, delta = Math.Round(pair.Value - before[pair.Key], 4) })
                .Where(pair => pair.delta != 0).ToDictionary(pair => pair.Key, pair => pair.delta);
            accessoryPrefixes.Add(new { id = PrefixID.Search.GetName(prefix), name = Lang.prefix[prefix].Value,
                effects, eligible = eligible.Select(item => ItemKey(item.type)).ToArray() });
        }
        var registry = new { accessoryPrefixes, drops, shops, schema = 2, projectiles, npcs, terraria = Main.versionNumber, mods, items, groups, recipes };
        string temporary = output + ".tmp";
        using (var file = File.Create(temporary))
            JsonSerializer.Serialize(file, registry, new JsonSerializerOptions {
                DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull
            });
        File.Move(temporary, output, true);
        Console.WriteLine("Class Atlas registry exported to " + output);
        Environment.Exit(0);
    }
}
