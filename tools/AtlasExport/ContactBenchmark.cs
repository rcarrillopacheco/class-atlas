using System;
using System.IO;
using System.Linq;
using System.Text.Json;
using Microsoft.Xna.Framework;
using Terraria;
using Terraria.DataStructures;
using Terraria.ID;
using Terraria.ModLoader;

namespace AtlasExport;

// Each trial reloads the disposable character and clears actors before warm-up.
public class ContactBenchmark : ModSystem
{
    internal static string DirectoryPath => Environment.GetEnvironmentVariable("CLASS_ATLAS_BENCHMARK");
    internal static bool Enabled => !Main.dedServ && !string.IsNullOrEmpty(DirectoryPath);
    public override bool IsLoadingEnabled(Mod mod) => Enabled;
    internal static NPC Target;
    internal static int ItemType;
    internal static int Tick;
    internal static int Attributed;
    internal static int Hits;
    internal static string Failure;
    const int Warmup = 300, Duration = 1800;
    const int Distance = 24;
    int startLife, previousLife, warmupHits;
    uint previousTick;
    Vector2 origin;
    bool finished;
    string[] cases;
    int current;

    void Record(string name, object result)
    {
        string path = Path.Combine(DirectoryPath, name + ".json");
        File.WriteAllText(path + ".tmp", JsonSerializer.Serialize(result));
        File.Move(path + ".tmp", path);
    }

    void Finish(object result, int exitCode)
    {
        if (result != null) Record("trial", result);
        finished = true;
        Environment.ExitCode = exitCode;
        Main.instance.Exit();
    }

    void Setup(Player player)
    {
        BenchmarkWorld.CheckProfile(DirectoryPath);
        if (Main.netMode != NetmodeID.SinglePlayer || Main.worldName != BenchmarkWorld.NameTag ||
            player.name != BenchmarkWorld.NameTag || player.difficulty != 0)
            throw new InvalidOperationException("Wrong benchmark character or world");
        string id = cases[current].Split('-')[0];
        ItemType = id switch {
            "WoodenSword" => ItemID.WoodenSword,
            "IronBroadsword" => ItemID.IronBroadsword,
            _ => throw new InvalidOperationException("Unreviewed contact protocol")
        };
        Main.autoSave = Main.autoPause = Main.playerInventory = false;
        Main.SettingsEnabled_AutoReuseAllItems = true;
        Main.dayTime = true;
        Main.time = 27000;
        Main.raining = Main.eclipse = false;
        foreach (var npc in Main.npc) if (npc != null) npc.active = false;
        foreach (var projectile in Main.projectile) if (projectile != null) projectile.active = false;
        foreach (var item in player.inventory) item.TurnToAir();
        foreach (var item in player.armor) item.TurnToAir();
        player.selectedItem = 0;
        player.inventory[0].SetDefaults(ItemType);
        int x = Main.spawnTileX, y = Main.spawnTileY - 8;
        for (int i = x - 8; i <= x + 8; i++) {
            for (int j = y - 8; j <= y; j++) Main.tile[i, j].ClearEverything();
            WorldGen.PlaceTile(i, y, TileID.Stone, mute: true, forced: true);
        }
        origin = new Vector2(x * 16, y * 16 - player.height / 2);
        player.Center = origin;
        player.fallStart = (int)(player.position.Y / 16f);
        int index = NPC.NewNPC(new EntitySource_Misc("AtlasContact"), x * 16 + Distance, y * 16, NPCID.BlueSlime);
        Target = Main.npc[index];
        Target.life = Target.lifeMax = 1000000;
        Target.damage = Target.defDamage = Target.defense = Target.defDefense = 0;
        Target.knockBackResist = 0;
        Target.Center = origin + new Vector2(Distance, 0);
        Target.velocity = Vector2.Zero;
        Target.noGravity = Target.noTileCollide = true;
        previousLife = Target.life;
    }

    public override void PreUpdatePlayers()
    {
        if (Main.gameMenu || finished) return;
        try {
            var p = Main.LocalPlayer;
            if (Target == null) {
                cases ??= JsonSerializer.Deserialize<string[]>(Environment.GetEnvironmentVariable("CLASS_ATLAS_CASES"));
                if (!System.Text.RegularExpressions.Regex.IsMatch(cases[current], "^(WoodenSword|IronBroadsword)-[1-5]$"))
                    throw new InvalidOperationException("Unexpected benchmark plan");
                BenchmarkWorld.CheckProfile(DirectoryPath);
                if (p.name != BenchmarkWorld.NameTag || Main.worldName != BenchmarkWorld.NameTag || Main.netMode != NetmodeID.SinglePlayer)
                    throw new InvalidOperationException("Not in the disposable world");
                var file = Player.LoadPlayer(Path.Combine(DirectoryPath, "profile", "Players", "AtlasLab.plr"), false);
                file.SetAsActive();
                p = Main.LocalPlayer;
                p.whoAmI = Main.myPlayer;
                p.active = true;
                p.Spawn(PlayerSpawnContext.SpawningIntoWorld);
                p.statLife = p.statLifeMax2;
                Tick = Attributed = Hits = 0;
                Setup(p);
            }
            // Spawn can be close enough to a sunflower to grant Happy! each tick.
            Main.SceneMetrics.HasSunflower = false;
            p.ClearBuff(BuffID.Sunflower);
            if (Tick > 0 && Main.GameUpdateCount != previousTick + 1) Failure = "Skipped game tick";
            previousTick = Main.GameUpdateCount;
            p.Center = origin;
            p.velocity = Vector2.Zero;
            p.direction = 1;
            p.selectedItem = 0;
            p.delayUseItem = false;
            p.controlUseItem = true;
            p.releaseUseItem = true;
            Main.mouseX = (int)(Target.Center.X - Main.screenPosition.X);
            Main.mouseY = (int)(Target.Center.Y - Main.screenPosition.Y);
        } catch (Exception e) {
            Finish(new { error = e.ToString() }, 1);
        }
    }

    public override void PostUpdateEverything()
    {
        if (Target == null || finished) return;
        var p = Main.LocalPlayer;
        if (!Target.active || Target.type != NPCID.BlueSlime || Target.defense != 0 ||
            Target.knockBackResist != 0 || Target.Center != origin + new Vector2(Distance, 0) ||
            p.Center != origin || p.dead || p.HeldItem.type != ItemType || p.HeldItem.prefix != 0 ||
            p.armor.Any(i => !i.IsAir) || p.buffType.Any(id => id != 0) ||
            Main.npc.Any(n => n.active && n != Target && !n.friendly) ||
            Main.projectile.Any(proj => proj.active && proj.damage > 0))
            Failure = "Target, player, or environment changed";
        if (previousLife - Target.life != Attributed) Failure = "Unattributed target damage";
        previousLife = Target.life;
        Attributed = 0;
        Tick++;
        if (Tick == Warmup) {
            startLife = Target.life;
            warmupHits = Hits;
            Hits = 0;
            if (warmupHits == 0) Failure = "No contact during warm-up";
        }
        if (Failure != null) {
            Finish(new { error = Failure, tick = Tick, Target.active, Target.type, Target.defense, Target.knockBackResist,
                dx = Target.Center.X - origin.X, dy = Target.Center.Y - origin.Y, px = p.Center.X - origin.X,
                py = p.Center.Y - origin.Y, p.dead, held = p.HeldItem.type, p.HeldItem.prefix,
                gear = p.armor.Where(i => !i.IsAir).Select(i => i.type), buffs = p.buffType.Where(id => id != 0),
                others = Main.npc.Where(n => n.active && n != Target && !n.friendly).Select(n => n.type),
                projectiles = Main.projectile.Where(proj => proj.active && proj.damage > 0).Select(proj => proj.type)
            }, 1);
            return;
        }
        if (Tick != Warmup + Duration) return;
        Record(cases[current], new {
            protocol = "contact-v1", id = ContentSamples.ItemPersistentIdsByNetIds[ItemType],
            trial = int.Parse(cases[current].Split('-')[1]),
            terraria = Main.versionNumber, mods = ModLoader.Mods.ToDictionary(m => m.Name, m => m.Version.ToString()),
            warmupTicks = Warmup, ticks = Duration, distance = Distance, warmupHits, hits = Hits,
            damage = startLife - Target.life, lastTick = previousTick, target = "BlueSlime"
        });
        Target = null;
        if (++current == cases.Length) Finish(null, 0);
    }
}

public class BenchmarkTarget : GlobalNPC
{
    public override bool IsLoadingEnabled(Mod mod) => ContactBenchmark.Enabled;
    public override bool PreAI(NPC npc) => npc != ContactBenchmark.Target;
    public override void EditSpawnRate(Player player, ref int spawnRate, ref int maxSpawns) => maxSpawns = 0;
}

public class BenchmarkPlayer : ModPlayer
{
    public override bool IsLoadingEnabled(Mod mod) => ContactBenchmark.Enabled;
    public override void SetControls()
    {
        if (ContactBenchmark.Target == null) return;
        Player.delayUseItem = false;
        Player.controlUseItem = true;
        Player.controlRight = Player.controlLeft = Player.controlJump = Player.controlDown = Player.controlUp = false;
    }

    public override void OnHitNPCWithItem(Item item, NPC target, NPC.HitInfo hit, int damageDone)
    {
        if (target != ContactBenchmark.Target || item.type != ContactBenchmark.ItemType || damageDone <= 0)
            ContactBenchmark.Failure = "Unexpected contact hit";
        ContactBenchmark.Attributed += damageDone;
        ContactBenchmark.Hits++;
    }
}
