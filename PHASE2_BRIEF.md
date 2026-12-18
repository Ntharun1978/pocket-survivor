# Wickwarden Phase 2: mode selection and a second world (v2.0.0)

You completed Wickwarden v1.0.0 and I am satisfied with it. This phase turns the app into a multi-mode game and adds one entirely new survival mode alongside the existing one. A third mode, a ten-boss Boss Rush, is planned for the next phase and is not built now.

Work autonomously with the same creative freedom and responsibility as before. You own every creative, technical, graphical, audio and gameplay decision. Do not ask me to choose themes, worlds, monsters, bosses, attack patterns, names or styles. I want to meet your ideas for the first time when I play.

## 1. Starting point and standing rules

- **GAME_BRIEF.md still applies.** Its rules on the cloud environment, the delivery route, signing, phone design, testing, platform labelling and honesty remain in force. Where this brief differs, this brief wins.
- **Find v1 first.** The finished game lives on the branch that contains PROGRESS.md, DESIGN.md and the APK under `dist/`. If this session started on another branch, fetch all branches and check that one out. Continue on that same branch so the download link stays stable. Do not merge to the default branch.
- **Understand before changing.** Read PROGRESS.md, DESIGN.md, the README, the source, the tests and the existing screenshots. Understand the engine, rendering, enemies, the Noctua fight, skills, audio and asset generation, saving and the build process before designing anything new.
- **Checkpoint v1.** The GitHub proxy rejects tags, so do not use one. Create and push a branch named `release/v1.0.0` at the final v1 commit and never commit to it again. Keep a copy of the v1 APK at `dist/archive/`.
- **Same app identity.** Keep the application ID and the test keystore already committed in the repository, and raise the version code on every delivered build. If the keystore is missing or the signature would change for any reason, stop and tell me before delivering, because the new build would not install over v1 and my saves would be lost.
- **Protect the usage budget.** When you delegate bulk content to subagents, such as individual sprites, sound effects or enemy variants taken from the design tables, run them on Opus 5.5 and review their output yourself.

## 2. What this phase delivers

One APK, Wickwarden v2.0.0, containing two fully playable modes chosen from a mode selection screen.

- **Mode 1** is the existing Wickwarden game, preserved.
- **Mode 2** is an entirely new survival experience in a new world.

Do not build any part of a third mode. No placeholder cards, locked buttons, unused bosses or hidden content.

## 3. Milestones and gates

Work in this order. At each gate, run the tests, rebuild and verify the APK, replace the file in `dist/`, update PROGRESS.md, then commit and push. Do not start a milestone while the previous gate is failing.

1. **Analysis and baseline.** Before touching the engine, record deterministic Mode 1 baselines from seeded automated runs: level timings, kill counts, damage totals, Noctua phase timings and reference screenshots. Capture a real v1.0.0 save file as a test fixture.
2. **Multi-mode shell, delivered as v1.1.0.** Mode registry, per-mode content loading, the mode selection screen and save migration, with Mode 1 running through the new structure and matching its baselines. This interim build may show Mode 1 alone.
3. **Mode 2 vertical slice.** The new world, its defining mechanic, three enemy types and two exclusive skills, playable for the first few minutes.
4. **Mode 2 full content.** All enemies, elites, mid-bosses, the final boss, skills, evolutions, events, music and sound.
5. **Polish and proof.** Originality audit, balancing, performance work and at least two rounds of visual review.
6. **Final rebuild and handover as v2.0.0.** Section 14.

Do not stop after the architecture, after design documents or after the vertical slice. Finished, good-feeling content beats hitting every count with thin content. If time, context or usage runs short, cut in this order: standard enemy types beyond six, then the second mid-boss, then exclusive active skills beyond three, then the second exclusive evolution. Never cut an unchanged Mode 1, save migration, the mode selection screen, Mode 2's defining mechanic, a three-phase final boss or APK delivery. Never reduce scope silently. Record every cut in PROGRESS.md and in the final answer.

Early in milestone 3, extend DESIGN.md with Mode 2's theme, palette, mechanics and full tables of enemies, bosses, skills and numbers. After any context reset, or whenever I say "continue", re-read GAME_BRIEF.md, this brief, PROGRESS.md and DESIGN.md before doing anything else.

## 4. Mode 1: preserve the existing game

Keep the existing world, visual identity, hero, enemies and their behaviours, elites, Noctua the Hollow Moon and all phases, environmental mechanics, skill progression, music, sound, balance, achievements, unlocks and save data.

Change Mode 1 only for multi-mode integration and genuine bug fixes. Shared engine improvements are allowed only when Mode 1 still matches its recorded baselines and looks the same or better. List every Mode 1 change and bug fix in PROGRESS.md. Mode 1 is the baseline that Mode 2 is compared against.

## 5. Mode 2: a different game, not a different map

This is the most important requirement. Mode 2 must differ from Mode 1 structurally, visually and mechanically.

Design independently for Mode 2: its name, theme, story, terrain, landmarks, palette, lighting, atmosphere, hazards, interactive objects, enemy roster, spawning and group behaviour, elites, mid-bosses, final boss, special events, music, ambient sound, rewards and mode-specific mechanics.

Mode 2 must include at least:

- one defining mechanic that changes how I make decisions
- two environmental mechanics that affect play, not decoration
- two dynamic events
- one strategic challenge that Mode 1 does not pose
- one distinctive progression or reward mechanic

A strategy that dominates Mode 1 should not automatically dominate Mode 2. With every enemy and interface element hidden, the world alone should tell me which mode I am in.

Differentiation does not count if it comes from recolouring, reskinning or renaming existing enemies, changing only health, damage or speed, reusing Noctua's patterns under new artwork, retexturing the existing arena or replaying the same wave sequence. Shared technical infrastructure is encouraged. Shared creative content is not.

## 6. Enemies and bosses for Mode 2

Targets: eight standard enemy types, two elite types, two mid-bosses and one final boss, all new.

- **Every enemy** has its own silhouette, movement and attack and death animation, movement logic, targeting, combat role, counterplay and sound. Avoid enemies whose only behaviour is walking at the hero at a different speed. Combinations of enemies should create situations that single types do not. Every dangerous attack gets a readable warning and fair counterplay.
- **Each mid-boss** has an original name, an introduction, a dedicated health bar, at least three distinct attack mechanics, its own movement pattern, a special ability, a meaningful reward and a defeat animation. The second poses a different challenge from the first. Neither is a larger standard enemy.
- **The final boss** has an original name, design and lore, an entrance sequence, its own music and health bar presentation, at least three phases, at least six meaningful attack mechanics, interaction with the arena, a signature ability, an impressive ultimate attack, a defeat animation, a victory sequence and a reward. Each phase adds a new tactical problem rather than more speed or damage. Its combat behaviour, not only its appearance, must be fundamentally different from Noctua's.

No unavoidable damage, unfair overlapping attacks or long invulnerable stretches.

## 7. Skills and power-ups

Keep the existing foundation: XP collection, three-card level-ups, five tiers, passives, evolutions and combinations.

Add for Mode 2: four exclusive active skills with five tiers each, three exclusive passives, two exclusive evolutions and two skill synergies. Each tier must change what I see and what happens. The new skills should interact with Mode 2's mechanics and world, and must be new attack behaviours rather than existing ones with new colours or elements.

Define Mode 2's card pool deliberately. Decide which existing skills are offered there, and size the pool so exclusives appear regularly and an exclusive evolution is reachable in a normal run. Prove this with automated runs. Exclusive content must never appear in Mode 1.

## 8. Mode selection screen

Redesign the main navigation around a mode selection screen that feels like part of the same game. Each mode card shows its title, an illustrated preview with motion where practical, a short description, recommended difficulty, best survival time, highest kill count, boss and completion status, mode achievements and a play button.

Both modes are unlocked from the first launch. The screen must work on small phones and must not show slots for future modes.

## 9. Save data

The v2.0.0 APK must install over v1.0.0 and keep existing achievements, unlocks, statistics, settings and records.

- Migrate v1 data safely and test the migration automatically against the real v1 save fixture, a fresh install and a corrupted save.
- Track per mode: total runs, best time, highest level, highest kills, mid-bosses defeated, final bosses defeated, victories, unlocked abilities and achievements.

## 10. Art, audio and performance

- **Art.** Everything is still drawn through code. Mode 2 should be visibly richer than v1 in animation, lighting, particles, atmosphere, terrain, impact feedback, boss introductions and evolution effects. Do not downgrade Mode 1. The APK may grow where it buys real quality, but must stay under 100 MB.
- **Audio.** Give Mode 2 its own music, ambience, enemy and elite sounds, mid-boss music, final boss music, skill sounds and victory and defeat audio. Do not reuse Mode 1 music at a new tempo or pitch. Keep the existing volume and accessibility settings.
- **Performance.** Load only the active mode's content and release it on exit. Keep pooling, collision and enemy logic efficient. Test crowded Mode 2 combat and repeated switching between modes for leaks and slowdown. Keep the FPS display and graphics settings. Label measurements with the platform they came from.

## 11. Architecture and the next phase

Refactor where needed so a mode is a self-contained definition: world, enemies, behaviours, bosses, wave or encounter script, environmental mechanics, skill pool, audio, rewards, achievements, statistics and difficulty. Do not duplicate the engine per mode. Adding a mode later should not require edits throughout the codebase.

The next phase will add Boss Rush as the third mode: ten sequential levels, a different boss in each, rising mechanical complexity, unique arenas, skill picks between fights and a final ultimate boss. Do not build any of it now. Do make sure that:

- a mode can be a scripted sequence of encounters rather than timed waves
- the boss framework for phases, warnings, health bars, introductions and arena mechanics is reusable by any mode
- the card selection flow can be triggered between encounters, not only by XP level-ups

Write one page at `docs/BOSS_RUSH_NOTES.md` describing how that mode should plug in.

## 12. Originality audit

Before building Mode 2 content, write `docs/MODE_DIFFERENTIATION.md` comparing the two modes on theme, visuals, terrain mechanics, core mechanic, enemy behaviours and attacks, elites, mid-bosses, final bosses and phases, hazards, skills, rewards, audio and player strategy.

Repeat the audit after implementation. For every new enemy, boss, environmental mechanic and exclusive skill, answer:

1. What makes it mechanically unique?
2. How do I recognise its attack?
3. How do I counter it?
4. Does anything in either mode already do essentially the same thing?
5. Would swapping the artwork make it identical to something existing?

If the difference is mainly cosmetic, redesign it. This audit is an acceptance criterion.

## 13. Testing and visual review

Keep every existing test passing. Add tests for mode selection, switching modes, returning to the menu, Mode 2 spawning, enemy movement and attacks, both mid-bosses, every final boss phase, environmental mechanics, dynamic events, skill tiers, synergies, exclusive evolutions, pool eligibility, rewards, save migration, restart, victory, defeat, background and resume, and Android Back. Confirm that enemies, assets, audio, timers and state from one mode never leak into the other. Run automated full-run simulations of both modes, with and without test scenarios.

Capture real gameplay at phone size for Mode 2: mode selection, the empty environment, early combat, standard enemies, an elite, both mid-bosses, new skills, an evolved skill, late combat, every final boss phase, victory and defeat. Commit the images to `docs/screenshots/v2/`, plus a frame sequence or recording if you can produce one. Place Mode 1 and Mode 2 screenshots side by side. If they look alike, fix that before delivery.

Android execution is not expected to be available. Test in headless Chrome and verify the APK statically, label every result by platform and never describe a Chrome result as an Android result.

## 14. Handover

Keep PROGRESS.md current with the build link, milestone, decisions, platform-labelled results, cuts, issues and next action. If a limit approaches, stop adding features, push the best working APK and say exactly where to resume.

Rebuild from the final source, verify the APK and confirm by checksum that it is the file committed in `dist/`. Give me a concise final answer in this order.

1. The GitHub link to the APK, plus the successful Actions run if one exists, with filename, version name, version code, size and checksum.
2. Install steps, stating that it installs over v1.0.0 with the same signature and whether the save migration was verified on Android or only in tests.
3. Links to the committed screenshots and any recording, labelled by platform.
4. A short account of Mode 2: its name, world and defining mechanic, an inventory of every new enemy, mid-boss, boss, skill and environmental mechanic, a table of what differs between the two modes, what you tested, what you cut and what remains unverified.
5. The branch, final commit, build instructions and a pointer to `docs/BOSS_RUSH_NOTES.md`.

Never invent a link, test result, frame rate or screenshot.

Begin now.
