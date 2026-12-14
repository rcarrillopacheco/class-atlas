using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text.Json;
using Microsoft.Xna.Framework;
using Terraria;
using Terraria.ID;
using Terraria.ModLoader;
using CalamityMod.DataStructures;
using CalamityMod.Items.Weapons.Melee;
using CalamityMod.Projectiles.Summon.SmallAresArms;
using MonoMod.Cil;

namespace AtlasExport;

public class AttackObserver : ModPlayer
{
    internal static int Hits, Damage, RawDamage;
    internal static bool Running, Use;
    public override void PreUpdateBuffs() {
        if (Running) Player.controlUseItem = Use;
    }
    public override void PostUpdateEquips() {
        if (!Running) return;
        Player.maxMinions = 10;
        Player.maxTurrets = 10;
        Player.statMana = Player.statManaMax2 = 1000;
    }
    public override void OnHitNPC(NPC target, NPC.HitInfo hit, int damageDone)
    {
        if (!Running || target.whoAmI != 0) return;
        Hits++;
        RawDamage += damageDone;
        Damage += hit.Crit ? damageDone / 2 : damageDone;
    }
}

public class AttackLab : ModSystem
{
    public override void PostSetupRecipes()
    {
        string path = Environment.GetEnvironmentVariable("CLASS_ATLAS_ATTACKS");
        if (!Main.dedServ || string.IsNullOrEmpty(path)) return;
        try {
            bool verify = Environment.GetEnvironmentVariable("CLASS_ATLAS_VERIFY_ATTACKS") == "1";
            int seconds = verify ? 30 : 10;
            File.WriteAllText(path+".json", JsonSerializer.Serialize(new {
                protocol = 2, seconds, terraria = Main.versionNumber,
                mods = ModLoader.Mods.ToDictionary(m => m.Name, m => m.Version.ToString())
            }));
            var items = ContentSamples.ItemsByType.Values.Where(i => i.type > 0).DistinctBy(i => i.type)
                .ToDictionary(i => ContentSamples.ItemPersistentIdsByNetIds[i.type]);
            var clock = typeof(Main).GetField("_gameUpdateCount", BindingFlags.Static | BindingFlags.NonPublic);
            Main.myPlayer = 0;
            AttackObserver.Running = true;
            Main.gameMenu = false;
            Attunement.Load();
            var cm = ModLoader.GetMod("CalamityMod");
            // The turret reads a sprite height for its firing origin. On the server
            // read the same dimension from the packaged raw image without a GPU.
            var height = BitConverter.ToInt32(cm.GetFileBytes("Projectiles/DraedonsArsenal/PulseTurretStand.rawimg"),8);
            MonoModHooks.Modify(typeof(CalamityMod.Projectiles.DraedonsArsenal.PulseTurret).GetMethod("AI"), il => {
                var cursor = new ILCursor(il);
                cursor.GotoNext(i => i.MatchLdstr("CalamityMod/Projectiles/DraedonsArsenal/PulseTurretStand"));
                cursor.RemoveRange(5);
                cursor.GotoNext(i => i.MatchCallvirt<Microsoft.Xna.Framework.Graphics.Texture2D>("get_Height"));
                cursor.Index--;
                cursor.RemoveRange(2);
                cursor.EmitLdcI4(height);
            });
            // This disposable process never hosts a world. Skip client services and
            // packet serialization (Cnidarian's rope is not initialized at spawn).
            On_NetMessage.SendData += (orig, msg, remote, ignore, text, n, n2, n3, n4, n5, n6, n7) => { };
            On_Player.UpdateBiomes += (orig, self) => { };
            On_WorldGen.saveToonWhilePlaying += orig => { };
            Terraria.GameContent.Achievements.On_AchievementsHelper.HandleRunning += (orig, pixels) => { };
            Main.hardMode = true;
            Main.spawnTileX = 500;
            Main.spawnTileY = 302;
            Main.worldSurface = 400;
            Main.rockLayer = 600;
            Main.rightWorld = 4200 * 16;
            Main.bottomWorld = 1200 * 16;
            CalamityMod.DownedBossSystem.downedDoG = true;
            // The dedicated server does not initialize client key bindings.
            var keys = Terraria.GameInput.PlayerInput.Triggers;
            var bindings = (System.Collections.IDictionary)typeof(KeybindLoader).GetField("modKeybinds", BindingFlags.Static | BindingFlags.NonPublic | BindingFlags.Public).GetValue(null);
            foreach (var state in new[] { keys.Current, keys.Old, keys.JustPressed, keys.JustReleased })
                foreach (string key in bindings.Keys) state.KeyStatus[key] = false;
            // The isolated server has no client achievement manager.
            Terraria.GameContent.Achievements.On_AchievementsHelper.HandleSpecialEvent += (orig, player, eventId) => { };
            Terraria.GameContent.Events.DD2Event.DownedInvasionT1 = true;
            Main.GameViewMatrix = new Terraria.Graphics.SpriteViewMatrix(null);
            var center = new Vector2(8000, 4811);
            Main.screenPosition = center - new Vector2(640,360);
            Main.screenWidth = 1280;
            Main.screenHeight = 720;
            for (int x=380;x<=620;x++) {
                var tile = Main.tile[x,302];
                tile.TileType = TileID.Dirt;
                tile.HasTile = true;
            }
            foreach (string row in File.ReadLines(path + ".txt")) {
                var fields = row.Split('|');
                string id = fields[0];
                int size = int.Parse(fields[1]);
                try {
                    int distance = int.Parse(fields[5]);
                    Main.mouseX = fields[4] == "place" ? 576 : 640 + distance;
                    Main.mouseY = fields[4] == "above" ? 232 : 360;
                    Main.rand = new Terraria.Utilities.UnifiedRandom(int.Parse(fields[2]));
                    Projectile.ResetImmunity();
                    foreach (var q in Main.projectile) q.active = false;
                    foreach (var n in Main.npc) n.active = false;
                    var p = Main.player[0] = new Player { whoAmI = 0, active = true };
                    p.Center = center;
                    p.fallStart = p.fallStart2 = 300;
                    p.statLifeMax = 500;
                    p.statManaMax = 200;
                    p.ResetEffects();
                    var cal = p.GetModPlayer<CalamityMod.CalPlayer.CalamityPlayer>();
                    p.MinionAttackTargetNPC = 0;
                    p.downedDD2EventAnyDifficulty = true;
                    var weapon = p.inventory[0] = items[id].Clone();
                    if (weapon.ModItem is BrokenBiomeBlade broken) broken.mainAttunement = Attunement.attunementArray[(int)AttunementID.Cold];
                    if (weapon.ModItem is TrueBiomeBlade blade) blade.mainAttunement = Attunement.attunementArray[(int)AttunementID.TrueCold];
                    if (weapon.ModItem is OmegaBiomeBlade omega) omega.mainAttunement = Attunement.attunementArray[(int)AttunementID.Whirlwind];
                    var power = weapon.GetGlobalItem<CalamityMod.Items.CalamityGlobalItem>();
                    if (fields[3].Length > 0) p.inventory[54] = items[fields[3]].Clone();
                    var npc = Main.npc[0] = new NPC { whoAmI = 0 };
                    npc.SetDefaults(NPCID.BlueSlime);
                    npc.width = npc.height = size;
                    npc.active = true;
                    npc.life = npc.lifeMax = 10000000;
                    npc.defense = 0;
                    npc.knockBackResist = 0;
                    npc.Center = center + new Vector2(distance,0);
                    if (fields[4] == "air") npc.Center -= new Vector2(0,128);
                    if (fields[4] == "offset") Main.mouseX += 48;
                    npc.velocity = Vector2.Zero;
                    AttackObserver.Hits = AttackObserver.Damage = AttackObserver.RawDamage = 0;
                    for (int tick=0;tick<seconds*60;tick++) {
                        clock.SetValue(null,(uint)(tick+1));
                        p.miscCounter = tick;
                        if (fields[4] == "mech" && tick == 31) {
                            p.inventory[1] = items["CopperShortsword"].Clone();
                            p.selectedItem = 1;
                        }
                        if (fields[4] == "circle") {
                            Main.mouseX = 640 + distance + (int)(110 * Math.Cos(tick * Math.PI / 45));
                            Main.mouseY = 360 + (int)(110 * Math.Sin(tick * Math.PI / 45));
                        }
                        p.heldProj = -1;
                        Array.Clear(p.ownedProjectileCounts);
                        foreach (var projectile in Main.ActiveProjectiles)
                            if (projectile.owner == 0) p.ownedProjectileCounts[projectile.type]++;
                        cal.mouseWorldDeltaFromPlayer = new Vector2(Main.mouseX-640,Main.mouseY-360);
                        p.maxMinions = 10;
                        p.maxTurrets = 10;
                        p.statMana = p.statManaMax2 = 1000;
                        p.statLife = p.statLifeMax2 = 500;
                        if (fields[3].Length > 0) p.inventory[54].stack = 9999;
                        weapon.stack = weapon.maxStack;
                        power.Charge = power.MaxCharge;
                        p.controlUseItem = fields[4] switch {
                            "mech" => tick == 0 || tick >= 40,
                            "air" => tick == 0,
                            "offset" => tick % 180 < 100,
                            "burst" => tick % 200 < 110,
                            "charge" => tick % 120 < 95,
                            "once" or "place" => tick == 0,
                            "pulse" => tick % 60 < 45,
                            _ => true
                        };
                        p.delayUseItem = false;
                        AttackObserver.Use = p.controlUseItem;
                        Main.mouseLeftRelease = !Main.mouseLeft;
                        Main.mouseLeft = p.controlUseItem;
                        keys.Current.MouseLeft = Main.mouseLeft;
                        keys.JustPressed.MouseLeft = Main.mouseLeft && Main.mouseLeftRelease;
                        keys.JustReleased.MouseLeft = !Main.mouseLeft && !Main.mouseLeftRelease;
                        p.releaseUseItem = true;
                        p.Update(0);
                        // Reproduce the choices normally made in the two client panels.
                        if (tick == 30) foreach (var q in Main.ActiveProjectiles) {
                            if (q.ModProjectile is CalamityMod.Projectiles.Summon.GiantIbanRobotOfDoom mech) {
                                mech.TopIconActive = mech.BottomBracketActive = mech.RightBracketActive = false;
                                mech.LeftBracketActive = true;
                            }
                            if (q.ModProjectile is ExoskeletonPanel panel) {
                                panel.ArmIndex = 0;
                                panel.ArmIDToSpawn = ModContent.ProjectileType<ExoskeletonPlasmaCannon>();
                            }
                        }
                        if (npc.immune[0] > 0) npc.immune[0]--;
                        for (int i=0;i<Main.maxProjectiles;i++) {
                            var q = Main.projectile[i];
                            if (!q.active) continue;
                            q.Update(i);
                        }
                    }
                    var check = verify ? $"|{AttackObserver.RawDamage}|{npc.lifeMax - npc.life}" : "";
                    File.AppendAllText(path+".log",row+"|"+AttackObserver.Hits+"|"+AttackObserver.Damage+check+"\n");
                } catch (Exception e) {
                    File.AppendAllText(path+".log",row+"|error|"+e.ToString().Replace("\n"," ").Replace("\r"," ")+"\n");
                }
            }
            Environment.Exit(0);
        } catch (Exception e) {
            Console.Error.WriteLine(e);
            Environment.Exit(1);
        }
    }
}
