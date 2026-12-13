using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using Terraria;
using Terraria.ID;
using Terraria.ModLoader;

namespace AtlasExport;

public class Gear : ModSystem
{
    public override void PostSetupRecipes()
    {
        var dir = Environment.GetEnvironmentVariable("CLASS_ATLAS_GEAR");
        if (!Main.dedServ || string.IsNullOrEmpty(dir)) return;
        try {
            var utility = (Environment.GetEnvironmentVariable("CLASS_ATLAS_UTILITY") ?? "").Split(',').ToHashSet();
            var gear = new List<object>();
            foreach (var pair in ContentSamples.ItemsByType) {
                var i = pair.Value;
                if (pair.Key <= 0) continue;
                var id = ContentSamples.ItemPersistentIdsByNetIds[pair.Key];
                if (!(i.accessory && !i.vanity || i.ammo > 0 || i.pick+i.axe+i.hammer+i.fishingPole>0 ||
                    i.damage > 0 && i.consumable && i.DamageType == DamageClass.Ranged ||
                    i.DamageType is CalamityMod.AverageDamageClass or CalamityMod.AllClassDamageClass ||
                    utility.Contains(id))) continue;
                var texture = i.ModItem?.Texture ?? $"Terraria/Images/Item_{pair.Key}";
                var tip = Lang.GetTooltip(pair.Key);
                var lines = Enumerable.Range(0,tip.Lines).Select(n=>tip.GetLine(n)).ToArray();
                if (texture.StartsWith("CalamityMod/") || texture.StartsWith("CalamityModMusic/")) {
                    var path = texture.Substring(texture.IndexOf('/')+1);
                    foreach (var ext in new[]{".rawimg",".png"}) {
                        var bytes = i.ModItem.Mod.GetFileBytes(path+ext);
                        if (bytes == null) continue;
                        File.WriteAllBytes(Path.Combine(dir,pair.Key+ext),bytes);
                        break;
                    }
                }
                gear.Add(new {id, type=pair.Key, texture, lines,
                    frames=Main.itemAnimations[pair.Key]?.FrameCount ?? 1});
            }
            File.WriteAllText(Path.Combine(dir,"gear.json"),JsonSerializer.Serialize(new {gear,mods=ModLoader.Mods.ToDictionary(m=>m.Name,m=>m.Version.ToString()),terraria=Main.versionNumber}));
            Environment.Exit(0);
        } catch(Exception ex) {
            Console.Error.WriteLine(ex);
            Environment.Exit(1);
        }
    }
}
