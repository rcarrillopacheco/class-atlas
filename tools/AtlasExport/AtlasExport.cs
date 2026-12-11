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
                item.damage, item.knockBack, item.useTime, item.useAnimation, item.reuseDelay,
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

        var registry = new { terraria = Main.versionNumber, mods, items, groups, recipes };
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
