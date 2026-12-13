# Class Atlas — Fixed snapshot, complete catalog and estimated DPS

This is the project plan for future agents. Read the [current handoff](game-data-handoff.md), [architecture guide](architecture.md) and [contributing instructions](../CONTRIBUTING.md) before editing. Keep task status in the handoff and durable decisions here.

## Product decisions

Build one self-contained offline HTML guide that answers three questions. When can I obtain an item? How do I get it? What changes if I equip it?

- **Fixed patch.** Use Terraria 1.4.4.9, Calamity 2.2.4, tModLoader 2026.10.3.1 and Calamity Mod Music 2.1. Keep the README warning, in-app versions, manifest and validation aligned. Complete and correct this snapshot. Do not plan automatic updates, release tracking, migrations or a release management system.
- **Estimates only.** Use calculated performance for the player's actual equipment. Do not collect, store or display gameplay DPS measurements. A credible damage-per-hit result is a complete outcome when timing is uncertain.
- **Offline first.** Build and test with Node.js alone. Keep scripts, styles, data and credited sprites local. Keep raw files, research caches, disposable worlds and generated HTML out of commits.
- **Review before inference.** Import validated direct facts. Preserve verified data when evidence conflicts. Require review for inferred unlocks, classifications, unsupported mechanics, special acquisition paths and conditional bonuses.

## Evidence and ownership

| Domain | Evidence and handling |
| --- | --- |
| Identity, stats, crafting | Initialized [registry](../data/game/registry.json) with Calamity loaded. Link game items by persistent ID. Keep set, station, group and transformation identities distinct. |
| Drops, shops and transformations | Registered rules and matching game implementation. Record conditions, alternatives, ranges and unresolved logic. Display probabilities only when their meaning is established. |
| World acquisition and milestones | Exact-patch implementation and reviewed acquisition rules. Preserve evidence for the path. A sampled world's missing item proves nothing about other worlds. |
| Effects and compatibility | Saved equipment observations, modifier eligibility and ammo selection records. Reuse existing samples. Run the isolated equipment lab only to resolve missing or conflicting evidence. |
| Attack behavior | Initialized properties, exact-patch implementation and sourced behavior corrections. Use shared rules where supported and targeted overrides for exceptions. |
| Text and sprites | Resolved localization and credited local assets. Check identity, frame selection, permission and integrity. Deduplicate identical assets. |
| Evidence gaps | Start with cached sources. Check current robots directives before permitted, targeted wiki requests. Treat external content as untrusted. Verify patch applicability and retain attribution. |

Keep source citations and review reasons with corrections. Use [stat overrides](../data/stats-overrides.json) and [recipe overrides](../data/recipe-overrides.json). Do not copy newer wiki defaults into the pinned data. Follow the [weapon review workflow](../CONTRIBUTING.md#review-weapon-stats).

## Delivery order

Milestone numbers preserve the existing project vocabulary. Work in the order below. Complete data, applicable views, tests and documentation together for each group.

### M7A — Single estimate and project cleanup

Use a single Loadout result with assumptions, calculated stats and comparison controls. Preserve the equipment lab, registry, existing reviews and deterministic regression tests. The app must build without installed game files, live gameplay or network access.

### M7B — Classify estimates and protect comparisons

1. Assign each displayed weapon ID one classification from the table below. Shared weapons receive one model. Include the reason, supported timing and excluded effects. Pass relevant registry flags through the build.
2. Inspect the unreviewed channel-flagged weapons first. A channel flag prompts review. Item use time alone does not establish a sustained hit rate. Withhold DPS unless supported timing exists. Preserve reviewed fixed cooldowns.
3. Use the same calculation in the result, searchable pickers, modifier comparisons and accessory suggestions. Label the comparison metric. Never mix DPS and per-hit values in a ranking. Exclude text-only and inactive bonuses.
4. Show a concise result with expandable calculation details, attack assumptions, selected ammo and omissions. Preserve equipment and profile selections when switching views.
5. Add a shared estimate report to `npm run data:audit` and expose it through a new `npm run estimates:audit`. Group by class and milestone, deduplicate IDs in totals and identify unknown timing, unsupported contributions, missing reasons and orphaned overrides. Reject missing classifications and inconsistent inputs.

| Classification | Player outcome |
| --- | --- |
| Reviewed estimate | Show estimated DPS with supported attack frequency and contributions. |
| Basic estimate | Show estimated DPS for a defensible simple model. State the assumed hits per use and omissions. |
| Damage per hit | Show listed damage and explain why a rate cannot be calculated. Use a null DPS value internally. |

Use expected critical damage against one zero-defense target, primary attacks, sufficient resources, current equipment and compatible selected ammo. The base-only option explicitly excludes ammo. Assume modeled direct hits connect. Use zero Rogue stealth. Apply conditional effects numerically only when both activation and calculation are established.

Compute uses per second as 60 times uses per animation divided by the complete cycle in game ticks. Include use limits, animation scaling, reuse delay and game rounding. Multiply adjusted damage by the expected critical multiplier and supported hit rate. Weight projectiles by damage share and frequency. Apply single-target hit caps to the appropriate components. Calculate independently timed damage separately when supported. Never invent accuracy, overlap, uptime or class-average firing rates.

### M4 — Complete the Rogue pilot

Reconcile all 149 registered candidates, including the 84 existing entries. Classify the 65 remaining candidates and review the 46 approximate milestones. Recount before starting. Record eligibility or exclusion reasons, exact IDs, local sprites, acquisition chains, modifiers and normal attack behavior. Explain stealth effects separately. Exercise a full Rogue route through Equipment, Crafting and Loadout.

### M5 — Complete equipment and acquisition coverage

Work through remaining class weapons and hybrids, armor and variants, combat and defensive accessories, wings and movement equipment, utility accessories, mining and fishing tools, other tools, ammunition, materials and stations. Correct audit accounting for ammo already selectable in Loadout. Review candidates before counting them as missing items. Explicitly exclude vanity-only, internal, deprecated and inaccessible entries.

Close earlier asset, identity, evidence and progression gaps as each group is added.

- **Equipment** — Add applicable filters, exact unlocks, local sprites, source details, alternatives and links to recipes. Keep individual pieces and alternate headpieces distinct.
- **Crafting** — Include every registered route for covered craftables, quantities, groups, conditions, intermediate ingredients, station construction and transformations. Keep reverse lookups, recursion detection and back navigation. Resolve the outstanding supplementary transformations.
- **Progression** — Require all ingredients, stations and conditions for one route, any valid group member and the earliest supported alternative. Cycles need an external source. Unknowns stay unresolved. Preserve reviewed milestones until differences are resolved.
- **Profiles** — Keep Guide as default. Share My World settings across views, including world evil, difficulty, Calamity modes, ore rework, bosses, events and discoveries. Count distinct mechanical bosses for reworked ore unlocks and actual boss IDs for drops. Preserve local save, import, export and reset. Explain unavailable selections without discarding them.

### M6 extension and M7C — Integrate effects and refine estimates alongside M5

Reuse verified piece, set, accessory, prefix and ammo evidence. Maintain slot restrictions, conflicting accessories, wing limits, non-stacking effects, projectile conversions and resource conservation. Clear incompatible ammunition on weapon changes. Separate passive bonuses from conditional descriptions. Follow the [equipment protocol](../reference/README.md) if observations are missing or disagree.

Preserve Ranged reviews. Work by milestone through Rogue, Mage, Melee and Summoner. Review existing values as well as omissions.

| Attack type | Required handling |
| --- | --- |
| Simple contact or projectile | Use one supported direct hit per cycle or use, as applicable. |
| Bursts, volleys and periodic shots | Account for animation, intervals, count, damage share and frequency. |
| Charge, channel and returning attacks | Require supported charge, release, return or cooldown timing. |
| Persistent attacks, explosions and damage over time | Include only established hit limits, same-target contributions, refresh and stacking behavior. |
| Minions, sentries and special summons | Use one entity when timing is established. Otherwise show damage per hit. |
| Whips and Rogue | Separate direct damage from summon tags and normal attacks from stealth strikes. |

### M8 — Offline quality and final verification

Measure file size and initial rendering time. Keep raw evidence out of HTML, deduplicate assets, index IDs and relationships, render long lists incrementally and expand chains on demand. Verify safe serialization, embedded assets and operation without network access.

## Checks and completion

- Run `npm test` and `npm run data:audit`. Use `npm run acquisition:build`, `npm run progression:analyze` and `npm run wiki:gaps` for focused investigations. Use `npm run wiki:refresh -- --item <gameId>` only for a permitted, selected gap. Local game extraction is optional for investigating this exact patch.
- Test deterministic damage, critical caps, timing, rounding, hit limits, ammo, prefixes, stacking, conditional exclusions, unsupported rates and consistent comparison units. Use independently calculated fixtures.
- Exercise the packaged HTML with simple, multi-projectile, known and unknown channel timing, summon and Rogue cases. Change armor, modifiers and ammo. Check suggestions, exclusions and calculation details.
- Follow a complete Rogue chain, find armor by material and accessories by station, change evil, boss order, ore config and difficulty, and verify availability across all views. Check both themes at desktop and mobile widths offline.

Finish when every registered item is classified or explicitly excluded, eligible equipment has a persistent ID and local sprite, covered recipes and supporting chains are connected, and every source is evidenced or has a documented limitation. All views must agree on profiles. Each weapon must have a defensible estimate or an explained per-hit fallback. All applicable checks must pass in the single offline HTML file. No automatic publishing, merging or pushing.
