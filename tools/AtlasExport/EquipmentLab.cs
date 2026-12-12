using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Terraria;
using Terraria.ID;
using Terraria.ModLoader;

namespace AtlasExport;

public class EquipmentLab : ModSystem
{
    // This process exits during creation of a disposable world, before accepting connections.
    public override void PostWorldGen()
    {
        string dir = Environment.GetEnvironmentVariable("CLASS_ATLAS_EFFECTS");
        if (!Main.dedServ || string.IsNullOrEmpty(dir)) return;
        try {
            Measure(dir);
            Environment.Exit(0);
        } catch (Exception error) {
            Console.Error.WriteLine(error);
            Environment.Exit(1);
        }
    }

    private static Dictionary<string, double> Capture(Player player)
    {
        var stats = RegistryExport.Stats(player);
        stats["damage.arrow"] = player.arrowDamage.Additive * 100d;
        stats["arrowSave"] = player.magicQuiver ? 20 : 0;
        stats["woodenArrowBonus"] = player.hasMoltenQuiver ? 2 : 0;
        stats["minions"] = player.maxMinions;
        stats["sentries"] = player.maxTurrets;
        stats["lifeRegen"] = player.lifeRegen / 2d;
        stats["wingTime"] = player.wingTimeMax;
        stats["damage.rogue"] = player.GetDamage<CalamityMod.RogueDamageClass>().Additive * 100d;
        stats["crit.rogue"] = player.GetCritChance<CalamityMod.RogueDamageClass>();
        stats["damage.trueMelee"] = player.GetDamage<CalamityMod.TrueMeleeDamageClass>().Additive * 100d;
        stats["stealth"] = player.GetModPlayer<CalamityMod.CalPlayer.CalamityPlayer>().rogueStealthMax * 100d;
        return stats;
    }

    private static void Measure(string dir)
    {
        var mods = ModLoader.Mods.ToDictionary(mod => mod.Name, mod => mod.Version.ToString());
        var samples = ContentSamples.ItemsByType.Values.Where(i => i.type > 0).DistinctBy(i => i.type)
            .ToDictionary(i => ContentSamples.ItemPersistentIdsByNetIds[i.type]);
        var rows = new List<object>();
        using var plans = JsonDocument.Parse(File.ReadAllText(Path.Combine(dir, "plans.json")));
        Main.dayTime = true;
        Main.time = 27000;
        Main.eclipse = Main.raining = false;
        foreach (var plan in plans.RootElement.EnumerateArray()) {
            var ids = plan.GetProperty("ids").EnumerateArray().Select(x => x.GetString()).ToArray();
            Main.rand = new Terraria.Utilities.UnifiedRandom(184720);
            var player = Main.player[0] = new Player { whoAmI = 0, active = true };
            player.Center = new Microsoft.Xna.Framework.Vector2(Main.spawnTileX * 16, (Main.spawnTileY - 3) * 16);
            int next = 3;
            foreach (string id in ids) {
                var item = samples[id].Clone();
                int slot = item.accessory ? next++ : item.headSlot >= 0 ? 0 : item.bodySlot >= 0 ? 1 : 2;
                player.armor[slot] = item;
            }
            try {
                var readings = new List<Dictionary<string, double>>();
                for (int tick = 0; tick < 5; tick++) {
                    player.ResetEffects();
                    player.statLife = player.statLifeMax2;
                    player.statMana = player.statManaMax2;
                    // Player.Update copies functional slots before evaluating vanilla set bonuses.
                    player.head = player.armor[0].headSlot;
                    player.body = player.armor[1].bodySlot;
                    player.legs = player.armor[2].legSlot;
                    player.UpdateEquips(0);
                    player.UpdateArmorSets(0);
                    PlayerLoader.PostUpdateEquips(player);
                    PlayerLoader.PostUpdateMiscEffects(player);
                    if (tick >= 3) readings.Add(Capture(player));
                }
                rows.Add(new { ids, readings });
            } catch (Exception error) {
                rows.Add(new { ids, error = error.ToString() });
            }
            foreach (var projectile in Main.projectile)
                if (projectile != null) projectile.active = false;
        }
        File.WriteAllText(Path.Combine(dir, "observations.json"), JsonSerializer.Serialize(new {
            protocol = 1, mods, terraria = Main.versionNumber, rows
        }));
    }
}
