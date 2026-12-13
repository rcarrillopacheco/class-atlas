const assert = require('node:assert/strict');
const { readJson } = require('../catalog.cjs');
const { game, items } = require('./game-items.cjs');

// Reviewed Terraria 1.4.4.9 and Calamity 2.2.4 stock. Keep the shop's
// own condition separate from the requirements for a vendor to move in.
const earlyBoss = ['Eye of Cthulhu', 'Eater of Worlds or Brain of Cthulhu', 'Skeletron'];
const stock = [
  ['CalamityMod/Bandit', ['MomentumCapacitor'], 'Bandit moved in', { stage: 'All three mechanical bosses' }, 'Conditions.DownedMechBossAll'],
  ['CalamityMod/ShadySalesman', ['TheGift'], 'Shady Salesman visits'],
  ['CalamityMod/ShadySalesman', ['CombatVoucher'], 'Shady Salesman visits', { requirement: 'Goblin Army' }, 'Conditions.DownedGoblinArmy'],
  ...[['Odd',['AggressiveVoucher','OddVoucher']], ['Even',['HurriedVoucher','UnbreakableVoucher']]].map(([phase,ids]) =>
    ['CalamityMod/ShadySalesman', ids, 'Shady Salesman on '+phase.toLowerCase()+' moon phases',
      { requirement: 'Goblin Army' }, ['Conditions.DownedGoblinArmy','Conditions.MoonPhases'+phase]]),
  // Terraria.ModLoader.NPCShopDatabase.RegisterGolfer, locals 0, 1, 2.
  ...[
    ['StoneIron','RustyPutter','BronzeWedge','WoodDriver'],
    ['Iron','Putter','Wedge','Driver'],
    ['MythrilIron','LeadPutter','GoldWedge','PearlwoodDriver'],
    ['TitaniumIron','ShroomitePutter','DiamondWedge','ChlorophyteDriver']
  ].map((clubs, tier) => ['Golfer', clubs.map(name => 'GolfClub'+name), 'Golfer rescued',
    tier ? { requirement: 'Golf score over '+[0,500,1000,2000][tier] } : {},
    tier ? 'Conditions.GolfScoreOver' : undefined]),
  ['BestiaryGirl', ['SquirrelHook'], 'Zoologist moved in'],
  ['Steampunker', ['StaticHook'], 'Steampunker moved in', { stage: 'First mechanical boss' }, 'Conditions.InHardmode'],
  ['Merchant', ['GoldDust','SharpeningStation'], 'Merchant moved in', { stage: 'Wall of Flesh' }, 'Conditions.InHardmode'],
  ['Dryad', ['CalamityMod/AstralGrassSeeds'], 'Dryad outside Blood Moon', { stage: 'Wall of Flesh', any: earlyBoss }, ['Conditions.NotBloodMoon','Conditions.InHardmode']],
  ['WitchDoctor', ['BewitchingTable'], 'Witch Doctor with Wizard present', { stage: 'Wall of Flesh', any: ['Queen Bee'] }, 'Conditions.NpcIsPresent'],
  ['Mechanic', ['MechanicsRod'], 'Mechanic with Angler present on odd moon phases', { stage: 'Skeletron' }, ['Conditions.NpcIsPresent','Conditions.MoonPhasesOdd']],
  ['Steampunker', ['Jetpack'], 'Steampunker during first half of lunar cycle', { stage: 'First mechanical boss' }, ['Conditions.InHardmode','Conditions.MoonPhasesHalf1']],
  ['Steampunker', ['GreenSolution'], 'Steampunker outside Hallow, no Blood Moon or eclipse', { stage: 'First mechanical boss' }, ['Conditions.WorldNotRemix','Conditions.NotBloodOrSun','Conditions.NotInHallow']],
  ['Steampunker', ['BlueSolution'], 'Steampunker in Hallow, no Blood Moon or eclipse', { stage: 'First mechanical boss' }, ['Conditions.WorldNotRemix','Conditions.NotBloodOrSun','Conditions.InHallow']],
  ['SkeletonMerchant', ['BoneArrow'], 'Skeleton Merchant on quarter moon phases', {}, 'Conditions.MoonPhasesEvenQuarters'],
  ['SkeletonMerchant', ['SpelunkerGlowstick'], 'Skeleton Merchant at night or full moon', {}, 'Conditions.NightDayFullMoon'],
  ...['Blue','Green','Purple','Red'].map((color,i) => {
    const moons = ['04','37','26','15'][i];
    return ['SkeletonMerchant', [color+'Counterweight'], 'Skeleton Merchant on moon phases '+moons.split('').join(' or '), {}, 'Conditions.MoonPhases'+moons];
  }),
  ['SkeletonMerchant', ['CalamityMod/CrawCarapace'], 'Skeleton Merchant under crescent moon', {}, 'Mods.CalamityMod.Condition.CrescentMoons'],
  ['SkeletonMerchant', ['CalamityMod/GiantShell'], 'Skeleton Merchant under gibbous moon', {}, 'Mods.CalamityMod.Condition.GibbousMoons'],
  ['CalamityMod/Bandit', ['EtherealExtorter'], 'Bandit moved in', { stage: 'Golem' }, 'Conditions.DownedGolem'],
  ['CalamityMod/Bandit', ['IVDripOnTheRocks'], 'Bandit with Nurse present', { stage: 'Skeletron' }, 'Conditions.NpcIsPresent'],
  ['CalamityMod/Bandit', ['GloveOfPrecision','GloveOfRecklessness'], 'Bandit moved in', { stage: 'Plantera' }, 'Conditions.DownedPlantera'],
  ['CalamityMod/Bandit', ['DragonScales'], 'Bandit moved in', { stage: 'Yharon' }, 'Mods.CalamityMod.Condition.Drops.DownedYharon'],
  ['CalamityMod/Bandit', ['VeneratedLocket'], 'Bandit moved in', { stage: 'The Devourer of Gods' }, 'Mods.CalamityMod.Condition.Drops.DownedDoG'],
  ['CalamityMod/Archmage', ['BloodRune'], 'Archmage while carrying Ice Barrage', { stage: 'Cryogen', tool: 'CalamityMod/IceBarrage' }, 'Conditions.PlayerCarriesItem'],
  ['CalamityMod/ShadySalesman', ['TrustyOldRod'], 'Shady Salesman on odd moon phases', {}, 'Conditions.MoonPhasesOdd'],
  ['CalamityMod/ShadySalesman', ['ThePact'], 'Shady Salesman during Blood Moon', { stage: 'Wall of Flesh', requirement: 'Dreadnautilus defeated' }, ['Mods.CalamityMod.Condition.Drops.DownedDreadnautilus','Conditions.BloodMoon']],
  ['Dryad', ['DirtRod'], 'Dryad moved in', { any: earlyBoss }],
  ['Clothier', ['CalamityMod/CounterScarf'], 'Clothier moved in', { stage: 'Skeletron' }],
  ['Wizard', ['CalamityMod/HowlsHeart'], 'Wizard rescued', { stage: 'Wall of Flesh' }],
  ['Mechanic', ['Wrench','Wire','Actuator','WireCutter','BlueWrench','GreenWrench','YellowWrench','LaserRuler','MechanicalLens'], 'Mechanic rescued', { stage: 'Skeletron' }],
  ['Painter', ['Paintbrush','PaintRoller','PaintScraper'], 'Painter moved in'],
  ['Golfer', ['GolfBall','LawnMower','GolfWhistle'], 'Golfer rescued'],
  ['WitchDoctor', ['PygmyNecklace'], 'Witch Doctor at night', { stage: 'Queen Bee' }, 'Conditions.TimeNight'],
  ['WitchDoctor', ['LeafWings'], 'Witch Doctor in Jungle at night', { stage: 'Plantera', any: ['Queen Bee'] },
    ['Conditions.InHardmode','Conditions.InJungle','Conditions.TimeNight','Conditions.DownedPlantera']],
  ['WitchDoctor', ['HerculesBeetle'], 'Witch Doctor in Jungle', { stage: 'Plantera', any: ['Queen Bee'] }, ['Conditions.DownedPlantera','Conditions.InJungle']],
  ['CalamityMod/Bandit', ['OldDie'], 'Bandit moved in', { stage: 'Skeletron' }],
  ['CalamityMod/Archmage', ['Popo'], 'Archmage moved in', { stage: 'Cryogen' }],
  ['CalamityMod/ShadySalesman', ['FishStocks'], 'Shady Salesman visits'],
  ['Cyborg', ['DryRocket','JimsDroneVisor','JimsDrone'], 'Cyborg moved in', { stage: 'Plantera' }, 'Conditions.InHardmode'],
  ['Cyborg', ['RocketIII'], 'Cyborg at night or during an eclipse', { stage: 'Plantera' }, 'Conditions.NightOrEclipse'],
  ['Cyborg', ['RocketIV'], 'Cyborg during an eclipse', { stage: 'Plantera' }, 'Conditions.SolarEclipse'],
  ['Cyborg', ['SpectreGoggles'], 'Cyborg in a Graveyard', { stage: 'Plantera' }, 'Conditions.InGraveyard'],
  ['Cyborg', ['ClusterRocketI'], 'Cyborg after Martian Madness', { stage: 'Plantera' }, 'Conditions.DownedMartians'],
  ['Cyborg', ['ClusterRocketII'], 'Cyborg after Martian Madness during Blood Moon or eclipse', { stage: 'Plantera' }, ['Conditions.DownedMartians','Conditions.BloodOrSun']],
  ['Steampunker', ['Clentaminator','CalamityMod/AstralSolution'], 'Steampunker moved in', { stage: 'First mechanical boss' }, 'Conditions.WorldNotRemix'],
  ['Steampunker', ['SandSolution','SnowSolution','DirtSolution'], 'Steampunker moved in', { stage: 'Moon Lord' }, ['Conditions.WorldNotRemix','Conditions.DownedMoonLord']],
  ['Steampunker', ['SteampunkWings'], 'Steampunker moved in', { stage: 'Golem' }, 'Conditions.DownedGolem'],
  ['Truffle', ['Hammush'], 'Truffle moved in', { stage: 'First mechanical boss' }, 'Conditions.DownedMechBossAny'],
  ['Truffle', ['DarkBlueSolution'], 'Truffle moved in', { stage: 'Wall of Flesh' }, 'Conditions.WorldNotRemix'],
  ['SkeletonMerchant', ['YoYoGlove'], 'Skeleton Merchant found', { stage: 'Wall of Flesh' }, 'Conditions.InHardmode'],
  ['GoblinTinkerer', ['CalamityMod/StatMeter', 'TinkerersWorkshop', 'SpikyBall', 'RocketBoots', 'Ruler', 'GrapplingHook', 'Toolbelt'], 'Goblin Tinkerer rescued'],
  ['Demolitionist', ['Grenade', 'Bomb', 'Dynamite'], 'Demolitionist moved in'],
  ['Merchant', ['Sickle', 'MiningHelmet', 'PiggyBank', 'IronAnvil', 'BugNet', 'CopperPickaxe', 'CopperAxe',
    'Torch', 'WoodenArrow', 'Shuriken', 'Rope', 'MusicBox'], 'Merchant moved in'],
  ['ArmsDealer', ['MusketBall', 'FlintlockPistol', 'Minishark'], 'Arms Dealer moved in'],
  ['ArmsDealer', ['IllegalGunParts'], 'Arms Dealer at night', {}, 'Conditions.TimeNight'],
  ['ArmsDealer', ['Shotgun', 'Revolver', 'CalamityMod/P90', 'EmptyBullet', 'AmmoBox'], 'Arms Dealer moved in', { stage: 'Wall of Flesh' }, 'Conditions.InHardmode'],
  ['ArmsDealer', ['QuadBarrelShotgun'], 'Arms Dealer in a Graveyard', { stage: 'Skeletron' },
    ['Conditions.InGraveyard', 'Conditions.DownedSkeletron']],
  ['DyeTrader', ['SilverDye', 'BrownDye', 'DyeVat'], 'Dye Trader moved in'],
  ['Cyborg', ['RocketI'], 'Cyborg moved in', { stage: 'Plantera' }],
  ['Wizard', ['CrystalBall', 'IceRod', 'MagicMissile', 'Bell', 'Harp', 'SpellTome', 'Book', 'MusicBox', 'EmptyDropper'],
    'Wizard rescued', { stage: 'Wall of Flesh' }],
  ['Dryad', ['PumpkinSeed'], 'Dryad moved in', { any: earlyBoss }],
  ['Dryad', ['HallowedSeeds'], 'Dryad moved in', { any: earlyBoss, stage: 'Wall of Flesh' }, 'Conditions.InHardmode'],
  ['Cyborg', ['Nanites'], 'Cyborg moved in', { stage: 'Plantera' }, 'Conditions.InHardmode'],
  ['CalamityMod/SeaKing', ['SandDollar', 'SnapClam', 'Shellshooter', 'Waywasher', 'AmidiasTrident', 'EnchantedConch', 'PolypLauncher'], 'Giant Clam defeated', { stage: 'Desert Scourge' }],
  ['CalamityMod/Bandit', ['Cinquedea', 'Glaive'], 'Bandit moved in', { stage: 'Skeletron' }],
  ['CalamityMod/Bandit', ['DeepWounder'], 'Bandit moved in', { stage: 'Skeletron', any: ['Calamitas Clone'] }, 'Mods.CalamityMod.Condition.Drops.DownedCal'],
  ['CalamityMod/Bandit', ['CelestialReaper'], 'Bandit moved in', { stage: 'Skeletron', any: ['Moon Lord'] }, 'Conditions.DownedMoonLord'],
  ['CalamityMod/Archmage', ['IceStar', 'FrostbiteBlaster', 'IcicleTrident', 'PermafrostsConcoction'], 'Archmage moved in', { stage: 'Cryogen' }],
  ['CalamityMod/Archmage', ['AbsoluteZero', 'EternalBlizzard', 'WintersFury'], 'Archmage after defeating Everscream, Santa-NK1 and Ice Queen',
    { stage: 'Cryogen', any: ['Frost Moon'] }, ['Conditions.DownedEverscream', 'Conditions.DownedSantaNK1', 'Conditions.DownedIceQueen']],
  ['CalamityMod/ShadySalesman', ['OmniGun'], 'Shady Salesman visits', { stage: 'Golem' }, 'Conditions.DownedGolem'],
  ['CalamityMod/ShadySalesman', ['TheWand'], 'Shady Salesman visits', { stage: 'Yharon' }, 'Mods.CalamityMod.Condition.Drops.DownedYharon'],
  // NPCShopDatabase.RegisterZoologist and RegisterPartyGirl.
  ['BestiaryGirl', ['BlandWhip'], 'Zoologist with 10% Bestiary completion', {}, 'Conditions.BestiaryPercentage'],
  ['BestiaryGirl', ['JoustingLance'], 'Zoologist with 30% Bestiary completion', { stage: 'Wall of Flesh' },
    ['Conditions.BestiaryPercentage', 'Conditions.InHardmode']],
  ['PartyGirl', ['ConfettiCannon'], 'Party Girl with the Pirate present', { stage: 'Wall of Flesh' }, 'Conditions.NpcIsPresent'],
  ['Princess', ['PrincessWeapon'], 'Princess moved in', { stage: 'Plantera' }, 'Conditions.InHardmode'],
  ['SkeletonMerchant', ['FormatC'], 'Skeleton Merchant from new moon through waxing gibbous', { stage: 'Wall of Flesh' },
    ['Conditions.InHardmode','Conditions.MoonPhasesHalf1']],
  ['SkeletonMerchant', ['Gradient'], 'Skeleton Merchant from full moon through waning crescent', { stage: 'Wall of Flesh' },
    ['Conditions.InHardmode','Conditions.MoonPhasesHalf0']],
  ['Merchant', ['ThrowingKnife'], 'Merchant during a Blood Moon', {}, 'Conditions.BloodMoon'],
  ['ArmsDealer', ['CalamityMod/M1Garand'], 'Arms Dealer moved in', { stage: 'Skeletron' }, 'Conditions.DownedSkeletron'],
  ['ArmsDealer', ['Uzi'], 'Arms Dealer moved in', { stage: 'Plantera' }, 'Conditions.DownedPlantera'],
  ['DyeTrader', ['DyeTradersScimitar'], 'Dye Trader moved in'],
  ['Stylist', ['StylistKilLaKillScissorsIWish'], 'Stylist rescued'],
  ['Mechanic', ['CombatWrench'], 'Mechanic rescued', { stage: 'Skeletron' }],
  ['Clothier', ['PinkThread'], 'Clothier moved in', { stage: 'Skeletron' }],
  ['Clothier', ['TragicUmbrella'], 'Clothier in a Graveyard', { stage: 'Skeletron' }, 'Conditions.InGraveyard'],
  ['Painter', ['PainterPaintballGun'], 'Painter moved in'],
  ['PartyGirl', ['Confetti'], 'Party Girl moved in'],
  ['PartyGirl', ['FireworksLauncher'], 'Party Girl moved in', { stage: 'Golem' }, 'Conditions.DownedGolem'],
  ['Cyborg', ['ProximityMineLauncher'], 'Cyborg moved in', { stage: 'Plantera' }, 'Conditions.InHardmode'],
  ['Cyborg', ['CalamityMod/LionHeart'], 'Cyborg moved in', { stage: 'Polterghast' }, 'Mods.CalamityMod.Condition.Drops.DownedPolter'],
  ['Truffle', ['Autohammer'], 'Truffle moved in', { stage: 'Plantera' }, 'Conditions.DownedPlantera'],
  ['Truffle', ['MushroomSpear'], 'Truffle moved in', { stage: 'First mechanical boss' }, 'Conditions.DownedMechBossAny'],
  ['Steampunker', ['Cog'], 'Steampunker moved in', { stage: 'First mechanical boss' }, 'Conditions.InHardmode'],
  ['WitchDoctor', ['Blowgun'], 'Witch Doctor moved in', { stage: 'Queen Bee' }],
  ['WitchDoctor', ['VialofVenom','TikiMask','TikiShirt','TikiPants'], 'Witch Doctor moved in', { stage: 'Plantera', any: ['Queen Bee'] }, 'Conditions.DownedPlantera'],
  ['Demolitionist', ['ExplosivePowder'], 'Demolitionist moved in', { stage: 'Wall of Flesh' }, 'Conditions.InHardmode'],
  ['Demolitionist', ['CalamityMod/DeepcoreGK2'], 'Demolitionist moved in', { stage: 'First mechanical boss' }, 'Conditions.DownedMechBossAny'],
  ['Dryad', ['PurificationPowder'], 'Dryad outside a Blood Moon', { any: earlyBoss }, ['Conditions.NotBloodMoon', 'Conditions.WorldNotRemix']],
  ['SkeletonMerchant', ['SlapHand'], 'Skeleton Merchant during a Blood Moon', { stage: 'Wall of Flesh' }, ['Conditions.InHardmode', 'Conditions.BloodMoon']],
  ['CalamityMod/Archmage', ['FrostyFlare', 'ArcticBearPaw', 'Cryophobia', 'CryogenicStaff'], 'Archmage moved in', { stage: 'Cryogen', any: ['All three mechanical bosses'] }, 'Conditions.DownedMechBossAll']
];

const simple = 'Terraria.GameContent.ItemDropRules.SimpleItemDropRuleCondition';
const lambda = 'CalamityMod.DropHelper+LambdaDropRuleCondition';
const rulePrefix = 'Terraria.GameContent.ItemDropRules.Conditions+';

// ModifyNPCLoot: match the exact source, reward and predicate. Keep difficulty
// checks on the drop, even when its progression test is known.
const bossDrops = [
  ['PrismBack', ['PrismShard'], 'CalamityMod/DesertScourgeHead'],
  ['ReaperShark', ['Valediction', 'ReaperTooth', 'DeepSeaDumbbell'], 'CalamityMod/Polterghast'],
  ['LuminousCorvina', ['Lumenyl', 'DepthCells'], 'CalamityMod/Leviathan'],
  ['InfernalCongealment', ['Bloodstone'], 'CalamityMod/Providence'],
  ['HeatSpirit', ['EssenceofHavoc'], 'WallofFlesh'],
  ['Clam', ['MolluskHusk'], 'WallofFlesh', lambda],
  ['GiantClam', ['MolluskHusk'], 'WallofFlesh'],
  ['Aries', ['StellarKnife'], 'CalamityMod/AstrumAureus', lambda]
];

// CalamityGlobalNPC.ModifyNPCLoot gates event materials on PostCal or PostDoG.
// Catastrophe checks that Cataclysm is absent. ShadySalesman checks Hardmode.
const encounters = [
  ['Vampire', 'SolarVeil', 'Solar Eclipse', 'Calamitas Clone'],
  ['Vampire', 'DarksunFragment', 'Solar Eclipse', 'The Devourer of Gods'],
  ['Pumpking', 'NightmareFuel', 'Pumpkin Moon', 'The Devourer of Gods'],
  ['IceQueen', 'EndothermicEnergy', 'Frost Moon', 'The Devourer of Gods'],
  // CalamityGlobalNPC.ModifyNPCLoot IL_004d–0057 and IL_1409–142a.
  ['BloodZombie', 'BloodOrb', 'Blood Moon', 'Eye of Cthulhu'],
  ['TheGroom', 'BloodOrb', 'Blood Moon', 'Eye of Cthulhu'],
  // AcidRainEvent.PossibleEnemiesPreHM, PossibleEnemiesAS and PossibleMinibossesPolter.
  ['CalamityMod/AcidEel', 'SulphuricScale', 'Acid Rain', 'Eye of Cthulhu', null],
  ['CalamityMod/NuclearToad', 'SulphuricScale', 'Acid Rain', 'Eye of Cthulhu', null],
  ['CalamityMod/AcidEel', 'SlitheringEels', 'Acid Rain', 'Aquatic Scourge'],
  ['CalamityMod/FlakCrab', 'FlakToxicannon', 'Acid Rain', 'Aquatic Scourge', null],
  ['CalamityMod/SulphurousSkater', 'SulphurousGrabber', 'Acid Rain', 'Aquatic Scourge', null],
  ['CalamityMod/Orthocera', 'OrthoceraShell', 'Acid Rain', 'Aquatic Scourge', null],
  ['CalamityMod/Mauler', 'SulphuricAcidCannon', 'Acid Rain', 'Polterghast', null],
  ['CalamityMod/NuclearTerror', 'GammaHeart', 'Acid Rain', 'Polterghast', null],
  ['CalamityMod/NuclearTerror', 'PhosphorescentGauntlet', 'Acid Rain', 'Polterghast', null],
  ['CalamityMod/ColossalSquid', 'CalamarisLament', 'Layer 3 or 4 Abyss encounters', 'Polterghast'],
  ['CalamityMod/MantisShrimp', 'MantisClaws', 'Mantis Shrimp encounters', 'Plantera', lambda],
  ['CalamityMod/Atlas', 'TitanArm', 'Astral Infection encounters', 'Astrum Aureus', lambda],
  ['CalamityMod/Mantis', 'AstralScythe', 'Astral Infection encounters', 'Astrum Aureus', lambda],
  ['CalamityMod/Astraglomerate', 'HivePod', 'Astral Infection encounters', 'Astrum Aureus', lambda],
  ['CalamityMod/AstralSlime', 'AbandonedSlimeStaff', 'Astral Infection encounters', 'Astrum Aureus', lambda],
  ['CalamityMod/NuclearToad', 'CausticCroakerStaff', 'Acid Rain', 'Eye of Cthulhu', lambda],
  ['CalamityMod/FlakCrab', 'CorrodedFossil', 'Acid Rain', 'Aquatic Scourge', lambda],
  ['CalamityMod/BelchingCoral', 'BelchingSaxophone', 'Sulphurous Sea encounters', 'Aquatic Scourge', null],
  ['CalamityMod/CloudElemental', 'StormSaber', 'Rain in the sky', 'Wall of Flesh', null],
  ['CalamityMod/AstralachneaGround', 'AstralachneaStaff', 'Astral Infection encounters', 'Astrum Aureus', lambda],
  ['CalamityMod/AstralachneaWall', 'AstralachneaStaff', 'Astral Infection encounters', 'Astrum Aureus', lambda],
  ['CalamityMod/Scryllar', 'GuidelightofOblivion', 'Brimstone Crag encounters', 'Providence'],
  ['CalamityMod/ScryllarRage', 'GuidelightofOblivion', 'Brimstone Crag encounters', 'Providence'],
  ['CalamityMod/Cataclysm', 'HavocsBreath', 'Cataclysm defeated last', 'Calamitas Clone', lambda],
  ['GiantCursedSkull', 'Keelhaul', 'Post-Plantera Dungeon encounters', 'Leviathan and Anahita'],
  ['Clothier', 'ClothiersWrath', 'Clothier defeated', 'Wall of Flesh'],
  ['CalamityMod/RenegadeWarlock', 'Hellkite', 'Brimstone Crag encounters', 'Plantera', lambda],
  ['Clown', 'BloodOrb', 'Blood Moon', 'Wall of Flesh', null],
  ['CalamityMod/ShadySalesman', 'ElephantKiller', 'Shady Salesman visits', 'Wall of Flesh'],
  ['CalamityMod/Catastrophe', 'CrushsawCrasher', 'Catastrophic Construct defeated last', 'Calamitas Clone', lambda]
];

// DraedonBag.ModifyItemLoot and the matching normal-mode last-mech branches.
const exoRewards = new Map([
  ['Thanatos', ['RefractionRotor', 'SpineOfThanatos', 'AtlasMunitionsBeacon']],
  ['Artemis and Apollo', ['TheAtomSplitter', 'SurgeDriver']],
  ['Ares', ['PhotonRipper', 'AresExoskeleton', 'TheJailor']]
].flatMap(([boss, names]) => names.map(name => ['CalamityMod/' + name, boss + ' defeated last'])));

const eclipseLoot = new Map([
  ['Butcher','ButchersChainsaw'], ['DeadlySphere','DeadlySphereStaff'], ['DrManFly','ToxicFlask'],
  ['Nailhead','NailGun'], ['Psycho','PsychoKnife'], ['Mothron','TheEyeOfCthulhu'], ['Reaper','DeathSickle']
]);

// Terraria.GameContent.ItemDropRules.Conditions.CanDrop in the pinned loader.
const worldDrops = new Map([
  ['Cascade', ['YoyoCascade', 'Underworld enemies', 'Skeletron', true]],
  ['Amarok', ['YoyosAmarok', 'Snow biome enemies', 'Wall of Flesh']],
  ['Yelets', ['YoyosYelets', 'Hardmode Jungle enemies', 'First mechanical boss']],
  ['Kraken', ['YoyosKraken', 'Post-Plantera Dungeon encounters', 'Plantera']],
  ['HelFire', ['YoyosHelFire', 'Deep cavern or Underworld enemies outside the Dungeon', 'Wall of Flesh']],
  ['LivingFireBlock', ['LivingFlames', 'Underworld enemies', 'Wall of Flesh']],
  ['BladedGlove', ['HalloweenWeapons', 'Eligible weak Halloween enemies', 'Pre-boss']],
  ['BloodyMachete', ['HalloweenWeapons', 'Eligible weak Halloween enemies', 'Pre-boss']]
]);

function reviewedDrop(source, id, conditions) {
  if (source === 'CalamityMod/SupremeCalamitas' && id === 'CalamityMod/ColdheartIcicle') {
    assert.deepEqual(conditions, [lambda]);
    return { referenceOnly: true, conditions: [], access: 'Permafrost encounter',
      note: 'Get fixed boi only. Use Delicious Meat at the Altar of the Accursed for the Permafrost encounter.',
      reference: 'Calamity 2.2.4 · SCalAltar.AttemptToSummonSCal, SCalRitualDrama.SummonSCal and SupremeCalamitas.ModifyNPCLoot b__170_2' };
  }
  if (source === 'MossHornet' && id === 'TatteredBeeWing') {
    assert.deepEqual(conditions, [rulePrefix+'BeatAnyMechBoss']);
    return { stage: 'First mechanical boss', access: 'Underground Jungle enemies', conditions: [] };
  }
  if (source === 'CalamityMod/GhostBell' && id === 'CalamityMod/VoltaicJelly') {
    assert.deepEqual(conditions, [simple]);
    return { stage: 'Desert Scourge', access: 'Sunken Sea enemies', conditions: [] };
  }
  if (source === 'Vampire' && ['BrokenBatWing','BatHook'].includes(id))
    return { stage: 'First mechanical boss', access: 'Solar Eclipse', conditions };
  if (source === 'Mothron' && id === 'MothronWings') {
    assert.deepEqual(conditions.slice(0,2), [rulePrefix+'DownedAllMechBosses', rulePrefix+'DownedPlantera']);
    return { access: 'Solar Eclipse', stage: 'Plantera', any: ['All three mechanical bosses'], conditions: conditions.slice(2) };
  }
  if (source === 'CalamityMod/GiantClam' && ['CalamityMod/AmidiasPendant','CalamityMod/GiantPearl'].includes(id))
    return { access: 'Giant Clam defeated', stage: 'Desert Scourge', conditions };
  if (source === 'CalamityMod/CloudElemental' && id === 'CalamityMod/EyeoftheStorm')
    return { access: 'Rain in Space', stage: 'Wall of Flesh', conditions };
  if (source === 'CreatureFromTheDeep' && id === 'NeptunesShell')
    return { access: 'Solar Eclipse', stage: 'First mechanical boss', conditions };
  if (source === 'Werewolf' && id === 'MoonCharm')
    return { access: 'Full Moon', stage: 'Wall of Flesh', conditions };
  if (source === 'DD2DarkMageT1' && ['SquireShield','ApprenticeScarf'].includes(id))
    return { access: "Old One’s Army", stage: 'Eater of Worlds or Brain of Cthulhu', conditions };
  if (source === 'CalamityMod/SoulSlurper' && id === 'CalamityMod/SlurperPole' ||
      source === 'CalamityMod/Hadarian' && id === 'CalamityMod/HadarianWings' ||
      source === 'CalamityMod/StellarCulex' && id === 'CalamityMod/StarbusterCore') {
    assert.deepEqual(conditions, [lambda]);
    const crag = source === 'CalamityMod/SoulSlurper';
    return { access: crag ? 'Brimstone Crag enemies' : 'Astral Infection enemies',
      stage: crag ? 'Wall of Flesh' : 'Astrum Aureus', conditions: [] };
  }
  if (source === 'Guide' && id === 'GreenCap') {
    assert.deepEqual(conditions, [rulePrefix + 'NamedNPC']);
    return { access: 'Guide named Andrew defeated', conditions: [] };
  }
  if (source === 'ZombieRaincoat' && ['RainHat','RainCoat'].includes(id)) {
    assert.deepEqual(conditions, []);
    return { access: 'Rain', conditions: [] };
  }
  if (source === 'CalamityMod/BobbitWormHead' && id === 'CalamityMod/BobbitHook') {
    assert.deepEqual(conditions, [simple]);
    return { stage: 'Polterghast', access: 'Bobbit Worm encounters in the Abyss', conditions: [] };
  }
  if (source === 'MourningWood' && id === 'SpookyWood')
    return { access: 'Pumpkin Moon', stage: 'Plantera', conditions };
  if (source === 'CalamityMod/GiantClam' && ['ClamCrusher','ClamorRifle','Poseidon','ShellfishStaff'].some(name => id === 'CalamityMod/' + name)) {
    assert.deepEqual(conditions, [simple]);
    return { access: 'Giant Clam defeated', stage: 'Wall of Flesh', any: ['Desert Scourge'], conditions: [] };
  }
  if (source === 'CalamityMod/EidolonWyrmHead' && ['EidolicWail','EidolonStaff','GrandDad'].some(name => id === 'CalamityMod/' + name)) {
    assert.deepEqual(conditions, [lambda, lambda]);
    return { access: 'Eligible Eidolon Wyrm in the fourth Abyss layer', stage: 'Polterghast', conditions: [] };
  }
  // Enemy type, predicate and reward all matter. Other drops from these
  // enemies may still use unknown Calamity conditions.
  if (eclipseLoot.get(source) === id) {
    const predicates = conditions.slice(0, -1);
    const allMechs = ['Reaper', 'Mothron'].includes(source);
    assert.deepEqual(predicates, [...(allMechs ? [rulePrefix + 'DownedAllMechBosses'] : []),
      ...(source === 'Reaper' ? [] : [rulePrefix + 'DownedPlantera'])]);
    return { access: 'Solar Eclipse', stage: 'Plantera', any: allMechs ? ['All three mechanical bosses'] : undefined,
      conditions: conditions.slice(-1) };
  }
  if (source === 'CalamityMod/PrimordialWyrmHead' && id === 'CalamityMod/HalibutCannon') {
    assert.deepEqual(conditions, []);
    return { access: 'Primordial Wyrm defeated', independentEncounter: true, conditions: [],
      note: 'Chaos State in the Abyss can summon the Primordial Wyrm. The guide stage reflects encounter difficulty.' };
  }
  if (source === 'CalamityMod/SupremeCalamitas' && id === 'CalamityMod/GaelsGreatsword') {
    assert.deepEqual(conditions, [lambda]);
    // SupremeCalamitas.ModifyNPCLoot b__170_1 reads CalamityWorld.death.
    return { conditions: ['Death Mode'] };
  }
  if (id === 'WaffleIron') {
    assert.deepEqual(conditions, [rulePrefix + 'MechdusaKill']);
    return { conditions, referenceOnly: true, note: 'Mechdusa in a Get fixed boi world only.' };
  }
  // Nova.Explode sets ai[3] to -20000 before the kill. ModifyNPCLoot
  // requires that self-destruction, then checks Astrum Aureus for the cannon.
  if (source === 'CalamityMod/Nova' && ['CalamityMod/StellarCannon','CalamityMod/GloriousEnd'].includes(id)) {
    const cannon = id === 'CalamityMod/StellarCannon';
    assert.deepEqual(conditions, cannon ? [lambda, lambda] : [lambda]);
    return { access: 'Nova self-destructs in the Astral Infection', stage: cannon ? 'Astrum Aureus' : 'Wall of Flesh', conditions: [] };
  }
  // Burrower.SpawnChance checks Cavern and special spawn exclusions.
  // The unconditional ore pool includes both evils. Keep the encounter
  // separate from ordinary biome mining and gated Hardmode ore rolls.
  if (source === 'CalamityMod/Burrower' && !conditions.length)
    return { access: 'Burrower encountered in the Cavern layer', conditions };
  if (source === 'HallowBoss' && id === 'EmpressBlade') {
    assert.deepEqual(conditions, [rulePrefix + 'EmpressOfLightIsGenuinelyEnraged']);
    return { access: 'Empress of Light fought entirely enraged in daytime', stage: 'Empress of Light', conditions: [] };
  }
  if (source === 'Moth' && id === 'ButterflyDust') {
    assert.deepEqual(conditions, [rulePrefix + 'BeatAnyMechBoss']);
    return { access: 'Underground Jungle Moth encounters', stage: 'First mechanical boss', conditions: [] };
  }
  if (source === 'Clown' && ['KOCannon','Bananarang'].includes(id)) {
    assert.deepEqual(conditions, id === 'KOCannon' ? [rulePrefix + 'NotRemixSeed'] : []);
    return { access: 'Blood Moon', stage: 'First mechanical boss', conditions };
  }
  // Moon wave chances affect the roll. Never publish an unconditional percentage.
  if (['IceQueen','Everscream','SantaNK1','Pumpking','MourningWood'].includes(source)) {
    const frost = ['IceQueen','Everscream','SantaNK1'].includes(source);
    if (conditions.length === 1 && conditions[0] === rulePrefix + (frost ? 'Frost' : 'Pumpkin') + 'MoonDropGatingChance') {
      return { access: frost ? 'Frost Moon' : 'Pumpkin Moon', stage: 'Plantera',
        note: 'Requires reaching the enemy’s event wave. Drop chance varies by wave.', conditions: [] };
    }
  }
  if (source === 'Mothron' && id === 'BrokenHeroSword') {
    assert.equal(conditions[0], rulePrefix + 'DownedAllMechBosses');
    return { access: 'Solar Eclipse', stage: 'Plantera', any: ['All three mechanical bosses'], conditions: conditions.slice(1) };
  }
  // Only apply event gates to ordinary drops. Custom predicates stay blocked.
  if (!conditions.length || conditions.every(c => [rulePrefix + 'IsExpert', rulePrefix + 'NotExpert'].includes(c))) {
    if (['PirateCaptain','PirateCrossbower','PirateCorsair','PirateDeadeye','PirateDeckhand','PirateShip'].includes(source))
      return { access: 'Pirate Invasion', stage: 'Wall of Flesh', conditions };
    if (source === 'DD2Betsy') return { access: 'Old One’s Army tier 3', stage: 'Golem', conditions };
    if (['BloodNautilus','BloodEelHead','GoblinShark'].includes(source))
      return { access: 'Fishing in water during a Blood Moon', stage: 'Wall of Flesh', conditions };
    if (source === 'Vampire' && id === 'MoonStone')
      return { access: 'Solar Eclipse', stage: 'First mechanical boss', conditions };
    if (source === 'TheGroom' && id === 'TopHat') return { access: 'Blood Moon', conditions };
    if (source === 'TaxCollector' && id === 'TaxCollectorsStickOfDoom')
      return { access: 'Tax Collector defeated', stage: 'Wall of Flesh', conditions };
    if (source === 'AngryNimbus') return { access: 'Rain', stage: 'Wall of Flesh', conditions };
    if (source === 'IceGolem') return { access: 'Blizzard in Snow', stage: 'Wall of Flesh', conditions };
    if (source === 'GoblinSorcerer') return { access: 'Goblin Army', conditions };
    if (source === 'DD2Bartender' && id === 'AleThrowingGlove')
      return { access: 'Tavernkeep defeated', stage: 'Eater of Worlds or Brain of Cthulhu', conditions };
    if (source === 'MartianSaucerCore') return { access: 'Martian Madness', stage: 'Golem', conditions };
    if (source === 'DD2OgreT2') return { access: 'Old One’s Army tier 2', stage: 'First mechanical boss', conditions };
    if (source === 'Pumpking') return { access: 'Pumpkin Moon', stage: 'Plantera', conditions };
  }
  if (source === 'GreekSkeleton' && ['Javelin','Gladius','GladiatorHelmet','GladiatorBreastplate','GladiatorLeggings'].includes(id) || source === 'PartyGirl' && id === 'PartyGirlGrenade') {
    assert.deepEqual(conditions, []);
    return { access: source === 'GreekSkeleton' ? 'Hoplites in Marble Caves' : 'Party Girl moved in', conditions: [] };
  }
  if (source === 'Harpy' && ['Feather','GiantHarpyFeather','CalamityMod/SkyGlaze'].includes(id)) {
    assert.deepEqual(conditions, []);
    return { access: 'Harpy encounters', conditions: [] };
  }
  for (const [enemy, rewards, boss, predicate = simple] of bossDrops) {
    if (source !== 'CalamityMod/' + enemy || !rewards.some(key => id === 'CalamityMod/' + key)) continue;
    assert.equal(conditions[0], predicate);
    return { requiresBoss: 'npc:' + boss, conditions: conditions.slice(1) };
  }
  for (const [enemy, reward, access, stage, predicate = simple] of encounters) {
    if (source !== enemy || id !== 'CalamityMod/' + reward) continue;
    assert.deepEqual(conditions, predicate ? [predicate] : []);
    return { access, stage, conditions: [] };
  }
  // CalamityGlobalNPC.ModifyNPCLoot has complementary pre/post evil boss branches (301_5 through 301_10).
  if ((source === 'FireImp' && id === 'CalamityMod/AshenStalactite') ||
      (['Demon','VoodooDemon'].includes(source) && id === 'CalamityMod/BladecrestOathsword') ||
      (source === 'BoneSerpentHead' && id === 'CalamityMod/OldLordClaymore')) {
    assert.deepEqual(conditions, [lambda]);
    return { conditions: [] };
  }
  if (['Retinazer', 'Spazmatism'].includes(source) && ['SoulofSight', 'TwinsBossBag'].includes(id)) {
    assert.equal(conditions[0], rulePrefix + 'MissingTwin');
    return { conditions: conditions.slice(1), victory: true };
  }
}

// Conditions are reported by rule type or localization key. Neither captures
// arbitrary runtime predicates. Keep separate branches and avoid summing rates.
function acquisitionIndex(labels, item) {
  const sources = {}, npcs = new Map(game.npcs.map(n => [n.id, n.name]));
  const omitted = [];
  function add(id, row) {
    (sources[item(id)] ??= []).push(row);
  }
  function npc(id, kind) {
    assert(npcs.has(id), 'Unknown vendor or enemy ' + id);
    const key = kind + ':' + id;
    labels[key] = npcs.get(id) + (kind === 'npc' ? ' · drops' : ' · shop');
    return key;
  }
  labels['global:all'] = 'Conditional enemy drops';
  for (const id of ['PaperAirplaneA','PaperAirplaneB']) {
    add(id, { kind: 'global', from: 'global:all', access: 'Balloon slimes on windy days',
      note: 'Random item carried by a balloon slime', reference: 'Terraria/NPC.cs · AI_001_Slimes_GenerateItemInsideBody' });
  }
  for (const { kind, source, results, rule } of game.drops) {
    for (const { id, stackMin, stackMax, dropRate, conditions = [] } of results) {
      if (dropRate <= 0 || conditions.some(c => c.endsWith('+NeverTrue'))) {
        omitted.push({ kind, source, id, rule, dropRate, conditions });
        continue;
      }
      const from = kind === 'global' ? 'global:all' : kind === 'npc' ? npc(source, kind) : item(source);
      const quantity = stackMin === stackMax ? String(stackMin) : stackMin + '–' + stackMax;
      if (kind === 'global' && ['GoodieBag','Present'].includes(id)) {
        const halloween = id === 'GoodieBag';
        assert.deepEqual(conditions, [rulePrefix + (halloween ? 'HalloweenGoodieBagDrop' : 'XmasPresentDrop')]);
        add(id, { kind, from, quantity, access: halloween ? 'Halloween enemy drops' : 'Christmas enemy drops' });
        continue;
      }
      // ItemSlot.TryOpenContainer checks the key at opening time, not fishing time.
      if (kind === 'item' && ['LockBox', 'ObsidianLockbox'].includes(source)) {
        const key = item(source === 'LockBox' ? 'GoldenKey' : 'ShadowKey');
        add(id, { kind, from, quantity, conditions, key });
        continue;
      }
      if (kind === 'global' && worldDrops.has(id)) {
        const [predicate, access, stage, beforeHardmode] = worldDrops.get(id);
        assert.deepEqual(conditions, [rulePrefix + predicate]);
        add(id, { from, kind, quantity, access, stage, beforeHardmode, reportedConditions: conditions });
        continue;
      }
      if (kind === 'item' && ['WoodenCrateHard','IronCrateHard','GoldenCrateHard'].includes(source) &&
          ['Sundial','Anchor','SailfishBoots','TsunamiInABottle','FalconBlade'].includes(id)) {
        assert.deepEqual(conditions, [rulePrefix + 'IsHardmode']);
        add(id, { from, kind, quantity });
        continue;
      }
      // RegisterPresent builds a sequential roll. Only the first entry
      // (Snow Globe) tests Hardmode. Later rolls follow its failure.
      if (kind === 'item' && source === 'Present' && ['RedRyder','CandyCaneSword','FruitcakeChakram','StarAnise','CnadyCanePickaxe','Toolbox','CandyCaneHook'].includes(id)) {
        assert.equal(rule, 'Terraria.GameContent.ItemDropRules.SequentialRulesNotScalingWithLuckRule');
        assert.deepEqual(conditions, [rulePrefix + 'IsHardmode']);
        add(id, { kind, from, quantity, conditions: [] });
        continue;
      }
      // CalamityGlobalNPC.ModifyNPCLoot IL_0d4c, V_32 and b__53.
      // The standard non-statue branch precedes two Remix-only pools.
      if (kind === 'npc' && source === 'IceMimic' && ['Frostbrand','IceBow','FlowerofFrost'].includes(id)) {
        assert.deepEqual(conditions, [lambda]);
        if (!sources[id]?.some(row => row.from === from))
          add(id, { kind, from, quantity, conditions: [rulePrefix + 'NotRemixSeed', rulePrefix + 'NotFromStatue'] });
        continue;
      }
      if (kind === 'item' && source === 'MoonLordBossBag' && id === 'PortalGun') {
        // NoPortalGun.CanDrop tests !player.HasItem(3384). The graph models first acquisition.
        assert.deepEqual(conditions, [rulePrefix+'NoPortalGun']);
        add(id, { kind, from, quantity, note: 'Only if you have no Portal Gun in your inventory.' });
        continue;
      }
      if (id === 'CalamityMod/BloodflareCore' && ['CalamityMod/RavagerBody','CalamityMod/RavagerBag'].includes(source)) {
        // RavagerBody.ModifyNPCLoot PostProv and RavagerBag b__9_2.
        assert.deepEqual(conditions, kind === 'npc' ? [rulePrefix+'NotExpert',simple] : [lambda]);
        add(id, { kind, from, quantity, requiresBoss: npc('CalamityMod/Providence','npc'),
          conditions: kind === 'npc' ? conditions.slice(0,1) : [] });
        continue;
      }
      const reviewed = kind === 'npc' && reviewedDrop(source, id, conditions);
      if (reviewed) {
        if (source === 'FireImp' && sources[id]?.some(row => row.from === from)) continue;
        add(id, { from, kind, quantity, ...reviewed });
        continue;
      }
      // Conditions.SoulOfLight and SoulOfNight require eligible underground kills.
      if (kind === 'global' && ['SoulofLight', 'SoulofNight'].includes(id)) {
        const light = id === 'SoulofLight';
        assert.deepEqual(conditions, [rulePrefix + (light ? 'SoulOfLight' : 'SoulOfNight')]);
        add(id, { from, kind, quantity, stage: 'Wall of Flesh', conditions: [],
          access: light ? 'Underground Hallow enemies' : 'Underground Corruption or Crimson enemies' });
        continue;
      }
      // Terraria 1.4.4.9 Projectile.FishingCheck_RollEnemySpawns, IDs 586 and 587.
      const bloodFishing = !conditions.length && kind === 'npc' && ['ZombieMerman', 'EyeballFlyingFish'].includes(source);
      // The Exo encounter and DraedonBag check which mech was defeated last.
      const last = exoRewards.get(id);
      if (last && ['CalamityMod/Apollo', 'CalamityMod/AresBody', 'CalamityMod/ThanatosHead', 'CalamityMod/DraedonBag'].includes(source)) {
        const mode = 'Terraria.GameContent.ItemDropRules.Conditions+NotExpert';
        assert.deepEqual(conditions, kind === 'item' ? [lambda] : [lambda, mode, lambda]);
        add(id, { from, kind, access: last, stage: 'Exo Mechs', quantity: String(stackMin),
          conditions: kind === 'item' ? [] : [mode] });
        continue;
      }
      // Leviathan.DefineAnahitaLeviathanLoot checks LastAnLStanding. AstrumDeusHead
      // checks !ShouldNotDropThings. The guide encounter means the full fight is over.
      const victory = kind === 'npc' && (
        (['CalamityMod/Apollo', 'CalamityMod/AresBody', 'CalamityMod/ThanatosHead'].includes(source) &&
          id === 'CalamityMod/ExoPrism') ||
        (['CalamityMod/Anahita', 'CalamityMod/Leviathan'].includes(source) &&
          ['Whitewater', 'LeviathanTeeth', 'LeviathanBag', 'Greentide', 'Leviatitan', 'AnahitasArpeggio',
            'TheCommunity', 'PearlofEnthrallment', 'Atlantis', 'GastricBelcherStaff'].some(name => id === 'CalamityMod/' + name)) ||
        (source === 'CalamityMod/AstrumDeusHead' &&
          ['RegulusRiot', 'AstrumDeusBag', 'TheMicrowave', 'StarSputter', 'StarShower', 'StarspawnHelixStaff']
            .some(name => id === 'CalamityMod/' + name)));
      if (victory) assert.deepEqual(conditions, ['CalamityMod.DropHelper+LambdaDropRuleCondition',
        'Terraria.GameContent.ItemDropRules.Conditions+' + (id.endsWith('Bag') ? 'IsExpert' : 'NotExpert')]);
      add(id, { from, kind,
        ...(bloodFishing ? { access: 'Fishing in water during a Blood Moon' } : {}),
        quantity,
        ...(victory ? { conditions: conditions.slice(1), victory: true } : { conditions }) });
    }
  }
  // Player.OpenBossBag rolls developer rewards separately from the registered contents.
  // A bag flag alone does not demonstrate that a player can obtain the bag.
  const patronWings = Object.entries(readJson('data/equipment/gear.json'))
    .filter(([id, row]) => row.texture.startsWith('ModLoader/Patreon.') && items.get(id).wingSlot > 0)
    .map(([id]) => id);
  for (const bag of game.items) {
    if (!bag.developerBag || !sources[bag.id]?.some(row => row.kind === 'npc')) continue;
    const expert = 'Terraria.GameContent.ItemDropRules.Conditions+IsExpert';
    const conditions = sources[bag.id].every(row => row.conditions?.includes(expert)) ? [expert] : [];
    for (const id of patronWings) {
      add(id, { kind: 'patron', from: item(bag.id), conditions,
        reference: 'tModLoader 2026.10.3.1 · Player.TryGettingDevArmor and ModLoaderMod.TryGettingPatreonOrDevArmor' });
    }
    for (const id of ['RedsYoyo', 'ValkyrieYoyo', 'Arkhalis', 'RedsWings', 'DTownsWings', 'WillsWings',
      'CrownosWings', 'CenxsWings', 'BejeweledValkyrieWing', 'Yoraiz0rWings', 'JimsWings', 'SkiphsWings',
      'LokisWings', 'ArkhalisWings', 'LeinforsWings', 'GhostarsWings', 'SafemanWings',
      'FoodBarbarianWings', 'GroxTheGreatWings']) {
      add(id, { kind: 'developer', from: item(bag.id), conditions,
        reference: 'Terraria/Player.cs · OpenBossBag and TryGettingDevArmor' });
    }
  }
  for (const shop of game.shops) {
    const vendor = shop.id.replace(/^Terraria\//, '').split('/').slice(0, -1).join('/');
    const from = npc(vendor, 'shop');
    for (const entry of shop.entries) {
      // Require a rescued Tavernkeep and sufficient Defender Medals.
      const sentry = /^DD2(?:FlameburstTower|BallistraTower|ExplosiveTrap|LightningAura)T([123])Popper$/.exec(entry.id);
      const armor = /^(Squire|Apprentice|Huntress|Monk)/.test(entry.id) && items.get(entry.id)?.armorSlot;
      if (vendor === 'DD2Bartender' && (sentry || armor)) {
        const tier = sentry ? Number(sentry[1]) : entry.id.includes('Alt') ? 3 : 2;
        const stage = [null, 'Eater of Worlds or Brain of Cthulhu', 'First mechanical boss', 'Golem'][tier];
        assert.deepEqual(entry.conditions, tier === 1 ? [] :
          ['Conditions.InHardmode', tier === 2 ? 'Conditions.DownedMechBossAny' : 'Conditions.DownedGolem']);
        assert.equal(entry.shopSpecialCurrency, 0);
        add(entry.id, { kind: 'shop', from, stage, access: 'Tavernkeep rescued with Defender Medals',
          note: entry.shopCustomPrice + ' Defender Medals' });
        continue;
      }
      if (vendor === 'Steampunker' && ['PurpleSolution','RedSolution'].includes(entry.id)) {
        const grave = entry.conditions.includes('Conditions.InGraveyard');
        const evil = entry.conditions.includes('Conditions.WorldCorrupt') ? 'Corruption' : 'Crimson';
        assert(entry.conditions.includes('Conditions.World'+(evil === 'Corruption' ? 'Corrupt' : evil)));
        assert(grave || entry.conditions.includes('Conditions.BloodOrSun'));
        add(entry.id, { kind: 'shop', from, evil, stage: 'First mechanical boss',
          access: grave ? 'Steampunker in a Graveyard' : 'Steampunker during Blood Moon or eclipse' });
        continue;
      }
      if (vendor === 'CalamityMod/ShadySalesman' && entry.conditions[0]?.includes('.HasFound')) {
        add(entry.id, { kind: 'shop', from, access: 'Shady Salesman visits',
          replacement: true, requirement: 'Previously found '+items.get(entry.id).name, note: 'Replacement stock only.' });
        continue;
      }
      if (vendor === 'CalamityMod/ShadySalesman' && ['CalamityMod/StressPills','CalamityMod/HeartofDarkness'].includes(entry.id)) {
        assert(entry.conditions.includes('Mods.CalamityMod.Condition.InRev'));
        add(entry.id, { kind: 'shop', from, stage: 'Skeletron', conditions: ['Revengeance or Death Mode'],
          access: 'Shady Salesman on '+(entry.id.endsWith('StressPills') ? 'odd' : 'even')+' moon phases' });
        continue;
      }
      const carried = { StyngerBolt: 'Stynger', CandyCorn: 'CandyCornRifle', ExplosiveJackOLantern: 'JackOLanternLauncher',
        Stake: 'StakeLauncher', Nail: 'NailGun' };
      if (vendor === 'ArmsDealer' && carried[entry.id] && entry.conditions.includes('Conditions.PlayerCarriesItem')) {
        const tool = item(carried[entry.id]);
        add(entry.id, { kind: 'shop', from, tool, access: 'Arms Dealer moved in', note: 'Carry '+items.get(tool).name+'.' });
        continue;
      }
      if (['Flare','BlueFlare','SpelunkerFlare'].includes(entry.id) && entry.conditions.some(c => c.endsWith('.HasFlareGun'))) {
        add(entry.id, { kind: 'shop', from, tool: item('FlareGun'), note: 'Carry the Flare Gun.',
          access: vendor === 'Merchant' ? 'Merchant moved in' : 'Skeleton Merchant at night or full moon' });
        continue;
      }
      const reviewed = stock.find(([seller, ids]) => vendor === seller &&
        ids.some(id => entry.id === (vendor.includes('/') ? 'CalamityMod/' : '') + id));
      if (reviewed) {
        const [, , access, requirements, condition] = reviewed;
        assert.deepEqual(entry.conditions, condition ? [].concat(condition) : []);
        add(entry.id, { kind: 'shop', from, access, ...requirements });
        continue;
      }
      add(entry.id, { kind: 'shop', from, conditions: entry.conditions,
        specialCurrency: entry.shopSpecialCurrency !== -1 });
    }
  }
  for (const [id, access, tools, reference] of [
    ['CalamityMod/AbyssGravel', 'Abyss gravel deposits', ['NightmarePickaxe','DeathbringerPickaxe','MoltenPickaxe'], 'Calamity AbyssGravel.SetStaticDefaults · 65 pick power'],
    ...['Lava','Krypton','Xenon','Argon','Violet'].map(color =>
      [color+'Moss', color+' Moss growth', ['PaintScraper','SpectrePaintScraper'], 'Terraria WorldGen.KillTile · scrape long moss'])
  ]) {
    const from = 'gather:'+id;
    labels[from] = access;
    for (const tool of tools) add(id, { kind: 'gather', from, access, tool: item(tool), reference });
  }
  labels['gather:hay'] = 'Tall grass';
  add('Hay', { kind: 'gather', from: 'gather:hay', access: 'Tall grass', tool: item('Sickle'),
    reference: 'Terraria 1.4.4.9 · WorldGen.KillTile_GetItemDrops' });
  for (const liquid of ['Water','Honey','Lava']) {
    const access = 'Near '+liquid.toLowerCase();
    const from = 'gather:'+liquid;
    labels[from] = access;
    add(liquid+'Bucket', { kind: 'gather', from, access, tool: item('EmptyBucket'), reference: 'Terraria Player.ItemCheck · bucket filling' });
  }
  add('CalamityMod/EvilSmasher', { kind: 'altar', from: item('Pwnhammer'),
    access: 'Demon or Crimson Altar available', reference: 'Calamity 2.2.4 · EvilSmasherSacrifice.Update' });
  // Item.GetShimmered handles these upgrades outside ShimmerTransformToItem.
  for (const [input, result] of [['Clentaminator','Clentaminator2'], ['RodofDiscord','RodOfHarmony']]) {
    add(result, { kind: 'shimmer', from: item(input), stage: 'Moon Lord', access: 'Shimmer access',
      reference: 'Terraria 1.4.4.9 · Item.GetShimmered (779, 1326)' });
  }
  // Player.ApplyEquipFunctional checks the current track while a blank box
  // is equipped. Track availability is independent of owning the blank box.
  const excluded = readJson('data/equipment/gear-exclusions.json');
  for (const { id } of game.items) {
    if (excluded[id] || id === 'MusicBox' || id === 'MusicBoxConsoleTitle') continue;
    const vanilla = id.startsWith('MusicBox');
    if (!vanilla && !/^CalamityMod(?:Music)?\/\w+MusicBox$/.test(id)) continue;
    add(id, { kind: 'record', from: item('MusicBox'), access: 'Track playing · ' + items.get(id).name,
      reference: vanilla ? 'Terraria/Player.cs · currentItem.type 576' : 'MusicLoader.AddMusicBox · SetStaticDefaults' });
  }
  const gearShimmer = new Set(['Cascade','RainbowMoss','ShimmerCloak','ShimmerArrow','ShimmerFlare','PearlsandBlock',
    'HighTestFishingLine','AnglerEarring','TackleBox','WeatherRadio','Sextant','FishermansGuide',
    'Stopwatch','LifeformAnalyzer','DPSMeter','CalamityMod/AstralSand','CalamityMod/Dunesand',
    'CalamityMod/PolypSand','CalamityMod/VolcanicSand']);
  for (const { from, to, kind } of require('./transformations.cjs').transformations()) {
    const gate = kind === 'exhume' ? { access: 'Access to Calamitas enchanting', stage: 'Supreme Calamitas' } :
      kind === 'shimmer' && (from.startsWith('AncientShadow') || gearShimmer.has(to)) ? { access: 'Shimmer access' } : {};
    add(to, { kind, from: item(from), ...gate });
  }
  // WorldGen.AddHellHouses places a style 4 Bookcases tile (101).
  const ruin = 'Underworld ruins with an Obsidian Bookcase';
  labels['structure:hellhouse'] = ruin;
  add('ObsidianBookcase', { kind: 'structure', from: 'structure:hellhouse', access: ruin,
    reference: 'Terraria 1.4.4.9 WorldGen.AddHellHouses IL_060d, IL_09da' });
  const shelves = 'Dungeon shelves with a blue spell book';
  labels['structure:books'] = shelves;
  add('WaterBolt', { kind: 'structure', from: 'structure:books', access: shelves, stage: 'Skeletron',
    reference: 'Terraria 1.4.4.9 WorldGen.KillTile_GetItemDrops IL_236b–237e, frame 90, item 165' });
  // Require the tool as well as access to the respective critter or liquid.
  for (const [id, tool, access] of [
    ['Frog','BugNet','Frogs in the Jungle'], ['Bird','BugNet','Surface birds'],
    ['Stinkbug','BugNet','Stinkbugs on the surface'], ['LavaBucket','EmptyBucket','Accessible lava']
  ]) {
    const from = 'gather:' + id;
    labels[from] = access;
    add(id, { kind: 'gather', from, access, tool: item(tool), reference: 'Terraria 1.4.4.9 · Player.ItemCheck and NPC catch items' });
  }
  for (const [id, access, reference, stage] of [
    ['ShimmerBlock', 'Shimmer in contact with another liquid', 'Liquid.GetLiquidMergeTypes · tile 659'],
    ['CalamityMod/PlantyMush', 'Mine Planty Mush in the Abyss', 'Calamity 2.2.4 Tiles.Abyss.PlantyMush.KillTile'],
    ['AlchemyTable', 'Dungeon with an Alchemy Table', 'WorldGen.MakeDungeon_GroundFurniture · tile 355', 'Skeletron']
  ]) {
    const from = 'structure:' + id;
    labels[from] = access;
    add(id, { kind: 'structure', from, access, reference, stage });
  }
  const stages = new Set(Object.values(readJson('data/phases.json')).flat());
  for (const { kind, id, label, reference, items: rewards } of readJson('data/progression/sources.json')) {
    const from = kind + ':' + id;
    assert(['travel', 'quest', 'fish', 'chest', 'growth'].includes(kind) && label && reference && !labels[from], from);
    assert(['fish', 'chest', 'growth'].includes(kind) || npcs.has(id), id);
    labels[from] = label;
    for (const [result, requirements] of Object.entries(rewards)) {
      assert(items.has(result), result);
      const { stage, any, quest, key, evil, useStage } = requirements;
      assert(!evil || ['Corruption', 'Crimson'].includes(evil), result);
      assert(!useStage || stages.has(useStage), result);
      if (requirements.seed) {
        assert(kind === 'growth' && items.has(requirements.seed), result);
        item(requirements.seed);
      }
      if (key) {
        assert(kind === 'chest' && items.has(key), result);
        item(key);
      }
      assert(!stage || stages.has(stage), result);
      assert(!any || (any.length && any.every(value => stages.has(value))), result);
      assert(kind === 'quest' ? Number.isInteger(quest) && quest > 0 : !quest, result);
      const access = quest ? quest + (quest === 1 ? ' Angler quest completed' : ' Angler quests completed') : label;
      add(result, { kind, from, reference, access, ...requirements });
    }
  }
  return { sources, omitted };
}

module.exports = { acquisitionIndex };
if (require.main === module) {
  const labels = {};
  const index = acquisitionIndex(labels, id => id);
  console.log(JSON.stringify({ targetVersions: game.targetVersions, labels, ...index }, null, 2));
}
