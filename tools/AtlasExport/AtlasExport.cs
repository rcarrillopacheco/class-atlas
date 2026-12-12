using System;
using System.IO;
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
        var items = ContentSamples.ItemsByType.Values.Where(item => item.type > 0)
            .DistinctBy(item => item.type).OrderBy(item => item.type)
            .Select(item => new {
                id = ItemKey(item.type), name = Lang.GetItemNameValue(item.type),
                item.rare, item.value, item.maxStack, item.consumable, item.material, item.vanity,
                item.accessory, item.wingSlot, item.defense, item.pick, item.axe, item.hammer, item.fishingPole,
                item.channel, item.autoReuse, item.ArmorPenetration, item.ResearchUnlockCount,
                ammo = item.ammo > 0 ? ItemKey(item.ammo) : null,
                usesAmmo = item.useAmmo > 0 ? ItemKey(item.useAmmo) : null,
                projectile = item.shoot > 0 ? ProjectileID.Search.GetName(item.shoot) : null,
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
        foreach (int i in ContentSamples.NpcsByNetId.Keys.OrderBy(i => i))
            if (i > 0) Report(NPCID.Search.GetName(i), "npc", Main.ItemDropsDB.GetRulesForNPCID(i, false));
        foreach (int i in ContentSamples.ItemsByType.Keys.OrderBy(i => i))
            if (i > 0) Report(ItemKey(i), "item", Main.ItemDropsDB.GetRulesForItemID(i));
        var shops = NPCShopDatabase.AllShops.OfType<NPCShop>().OrderBy(s => s.FullName)
            .Select(s => new { id = s.FullName, entries = s.ActiveEntries.Select(e => new {
                id = ItemKey(e.Item.type), e.Item.shopCustomPrice, e.Item.shopSpecialCurrency,
                conditions = e.Conditions.Select(c => c.Description.Key)
            }) });
        var registry = new { drops, shops, schema = 2, projectiles, npcs, terraria = Main.versionNumber, mods, items, groups, recipes };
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
