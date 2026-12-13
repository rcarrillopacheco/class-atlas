using System;
using System.IO;
using System.Linq;
using System.Text.Json;
using Terraria;
using Terraria.IO;
using Terraria.ModLoader;

namespace AtlasExport;

// The server only prepares the disposable files. Item.GetDrawHitbox returns an
// empty rectangle on dedicated servers, so combat must run in single player.
public class BenchmarkWorld : ModSystem
{
    internal const string NameTag = "AtlasLab";
    internal static void CheckProfile(string dir)
    {
        if (!Path.GetFullPath(Main.SavePath).TrimEnd(Path.DirectorySeparatorChar)
            .Equals(Path.GetFullPath(Path.Combine(dir, "profile")), StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Benchmark requires its own profile");
        if (Main.GameMode != 0 || CalamityMod.World.CalamityWorld.revenge || CalamityMod.World.CalamityWorld.death)
            throw new InvalidOperationException("Expected Classic and standard Calamity");
    }

    public override void PostWorldGen()
    {
        string dir = Environment.GetEnvironmentVariable("CLASS_ATLAS_PREPARE");
        if (!Main.dedServ || string.IsNullOrEmpty(dir)) return;
        try {
            CheckProfile(dir);
            var player = new Player { name = NameTag };
            // SavePlayer calls client-only achievements. Serialize a fresh vanilla
            // character instead and let tModLoader initialize its mod data on load.
            string file = Path.Combine(dir, "profile", "Players", NameTag + ".plr");
            var data = new PlayerFileData(file, false) {
                Player = player, Metadata = FileMetadata.FromCurrentSettings(FileType.Player)
            };
            File.WriteAllBytes(file, Player.SavePlayerFile_Vanilla(data));
            Main.WorldFileMetadata ??= FileMetadata.FromCurrentSettings(FileType.World);
            WorldFile.SaveWorld(false, true);
            File.WriteAllText(Path.Combine(dir, "prepared.json"), JsonSerializer.Serialize(new {
                mods = ModLoader.Mods.ToDictionary(mod => mod.Name, mod => mod.Version.ToString()),
                terraria = Main.versionNumber, world = Main.worldName
            }));
            Environment.Exit(0);
        } catch (Exception e) {
            Console.Error.WriteLine(e);
            Environment.Exit(1);
        }
    }
}
