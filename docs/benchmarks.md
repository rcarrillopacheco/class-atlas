# Gameplay benchmarks

Loadout displays a fixed weapon result next to the current configuration's estimate. A benchmark stays the same when armor, a prefix, accessories or ammunition change. Only estimates feed the equipment comparisons. Ordinary builds, tests and the single HTML file need no game client or network.

## Contact pilot

The first protocol supports Wooden Sword and Iron Broadsword. Each has a 20-tick animation and no projectile. A clean 1,800-tick window should contain 90 contact hits. Check the hit count before interpreting the damage, which varies with random rolls and critical hits.

| Parameter | contact-v1 |
| --- | --- |
| Environment | Terraria 1.4.4.9, tModLoader 2026.10.3.1, Calamity 2.2.4, Music 2.1, AtlasExport 0.1 |
| World | Disposable medium Classic world, seed 184720, standard Calamity, noon, dry weather |
| Player | Fresh character reload each trial, primary attack with continuous reuse, no prefix, armor, accessories, buffs or ammo |
| Target | Stationary Blue Slime with AI disabled, defense 0, outgoing damage 0, knockback resistance multiplier 0, 24 pixels between centers |
| Sampling | 300 game ticks to warm up, then 1,800 ticks of damage, five trials per item |
| Reporting | Arithmetic mean and observed minimum and maximum in damage per second at 60 game ticks per second |

The dedicated server prepares an isolated profile. Its item draw hitbox is empty, so the single-player client executes the attacks. The harness resets the player and target, clears other actors, prevents normal spawns and suppresses the nearby sunflower buff. It checks target life lost against attributed contact damage each tick. It rejects skipped ticks, moving actors, unexpected equipment, active buffs, other hostile NPCs, damaging projectiles and no-hit warm-ups. A focus interruption can pause the client. An interruption or failed trial warrants checking the logs and repeating the run if its conditions are in doubt.

## Capture and resume

Use the Windows [game environment](../reference/README.md) with the matching local game content and access to the graphical client. Preparation compiles the mod, copies the two required mod packages and creates a new directory beneath the ignored `reference/game-files/export-work/`. Reserve that profile for the test. The client starts with automatic character and world selection. Do not add personal saves to the test profile.

```sh
npm run benchmark -- prepare
npm run benchmark -- pilot benchmark-XXXXXX WoodenSword
npm run benchmark -- run benchmark-XXXXXX all
```

Replace `benchmark-XXXXXX` with the directory name printed by preparation. The client opens an interactive window. Keep the window active, avoid input and allow about six minutes for both series plus startup. The runner closes the client on completion. Use an individual item ID instead of `all` to collect one series. A successful pilot counts as trial one. Repeating the command validates existing checkpoints and schedules only missing trials.

The launcher checks the profile, versions, protocol fingerprint, game and mod hashes and world hashes. The fingerprint covers the protocol, item definitions, versions and two benchmark C# files. Use a fresh directory after changing the protocol or inputs. For development, `npm run benchmark -- rebuild benchmark-XXXXXX` recompiles the mod only if there are no completed trials. A failed attempt writes `trial.json`. Inspect its diagnostics before retrying. The next launch preserves that error as a timestamped local log.

## Review

Run `npm run benchmark` for the reviewed coverage and outstanding test requirements. The first ten trials each recorded 15 warm-up hits and 90 measured hits.

| Weapon | Mean DPS | Observed range |
| --- | ---: | ---: |
| Wooden Sword | 21.42 | 21.00–21.70 |
| Iron Broadsword | 37.00 | 36.27–37.67 |

1. Inspect both the trial files and the generated item candidate. Confirm the setup and review the hit counts, damage, mean and range. The pilot flags deviations over five hits from 90 or a range wider than 25% of the mean. These are review thresholds for this protocol.
2. Review changed game or mod inputs before accepting a new capture. Keep the old data until its replacement passes. A changed assembly or configuration can require retesting even when its version string is unchanged.
3. Store reviewed evidence by persistent ID in [contact.json](../data/benchmarks/contact.json). Include the fingerprint, input hashes, five numbered trial records and a written review. The runner never updates the catalog automatically. Keep raw client logs and save files local.
4. Run `npm test` and `npm run data:audit`. Check that the measured result stays fixed across gear changes and disappears when selecting an unmeasured item. Verify both themes at narrow and wide widths.

The build recomputes the mean and range from the reviewed trials. It embeds only the summary in HTML. The audit groups other IDs by an outstanding protocol requirement. Those groups are a work list, not evidence of weapon behavior. More complex attacks need separate controls for positioning, resource use, target selection and damage attribution before they can be compared.
