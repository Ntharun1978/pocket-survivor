# Wickwarden Phase 3: the ten-boss mode (v3.0.0)

Wickwarden v2.0.0 has two modes. This phase adds the third: a boss mode of ten sequential levels, each a fight against a completely different boss, ending in an ultimate boss. Choose the mode's name yourself. This brief calls it Boss Rush.

Work autonomously with the same creative freedom and responsibility as before. You own every creative, technical, graphical, audio and gameplay decision. Do not ask me to choose bosses, attack patterns, arenas, names or styles. I want to meet each boss for the first time when I fight it.

## 1. Starting point and standing rules

- **Earlier briefs still apply.** GAME_BRIEF.md and PHASE2_BRIEF.md remain in force for the cloud environment, the delivery route, signing, phone design, testing, platform labelling and honesty. Where this brief differs, this brief wins.
- **Find v2 first.** Work on the branch that contains PROGRESS.md, DESIGN.md and the APK under `dist/`. If this session started elsewhere, fetch all branches and check that one out. Do not merge to the default branch.
- **Confirm Phase 2 is finished.** If PROGRESS.md does not show v2.0.0 delivered with both modes working, stop and tell me in a few lines what is missing. Do not start this phase on an unfinished base.
- **Understand before changing.** Read PROGRESS.md, DESIGN.md, `docs/BOSS_RUSH_NOTES.md`, `docs/MODE_DIFFERENTIATION.md`, the source and the tests. Study how Noctua and the Mode 2 bosses are built, because every new boss must differ from them.
- **Checkpoint v2.** Create and push a branch named `release/v2.0.0` at the final v2 commit and never commit to it again. Keep a copy of the v2 APK in `dist/archive/`. Do not use tags.
- **Same app identity.** Keep the application ID and the committed test keystore, and raise the version code on every delivered build. If the signature would change for any reason, stop and tell me before delivering.
- **Protect the usage budget.** Run bulk content subagents on Opus 5.5 and review their work yourself. You may give different bosses to different subagents to encourage independent ideas, but you compare the designs and remove overlaps before anything is built.

## 2. What this phase delivers

One APK, Wickwarden v3.0.0, with three modes on the mode selection screen. Modes 1 and 2 are preserved exactly. Mode 3 is new.

Change Modes 1 and 2 only for integration and genuine bug fixes. Record seeded baselines for both before touching shared code, keep them matching afterwards, and list every change to them in PROGRESS.md.

## 3. How a Boss Rush run works

- **Ten levels in order.** Each level is one boss fight in its own arena. There are no timed waves of standard enemies. A boss may summon helpers that belong to its own design, but the boss is always the subject of the fight.
- **Opening choice.** I start by choosing a starting skill before anything can hurt me, as in the other modes.
- **Growth between fights.** After each victory, pause in a safe intermission where I recover some health and choose upgrades through the card flow. Design how growth is earned inside fights as well, since there are no crowds to farm. Tune it so my build becomes meaningfully stronger across the run and an evolution is reachable before the last few bosses.
- **Boss trophies.** Each defeated boss grants a unique reward tied to its identity, so the order of ten victories shapes the build.
- **A dedicated card pool.** Many existing skills were built for crowds. Decide which existing skills appear here, and rebalance them for single-target fights inside this mode only, without altering Modes 1 and 2. Add three exclusive active skills with five tiers each, two exclusive passives and one exclusive evolution designed for boss combat. Exclusive content never appears in the other modes.
- **Length.** Aim for a full run of 20 to 30 minutes. Early fights should last about two minutes and the ultimate boss four to five.
- **Phone-friendly runs.** Save the run at every intermission, so closing the app or a phone call does not lose a long run. Defeat ends the run with a clear results screen and immediate replay.
- **Level select for testing.** In this build, let me start at any of the ten levels from the first launch. Starting at a later level gives a quick, fair draft of cards so my power suits that level. Full runs from level 1 are recorded separately from level-select attempts.

## 4. The ten bosses

This is the most important requirement. All ten bosses are new. None is Noctua, a Mode 2 boss, a mid-boss or a scaled-up standard enemy, and none reuses their patterns under new artwork.

**Each boss must be a different kind of fight.** Give every boss its own core idea, the single thing that fight is about, and its own demand on me. Examples of demands are positioning, timing, target priority, tracking several threats, managing space that shrinks or shifts, memory of a sequence and choosing when to commit. These are inspiration only. No two bosses may share a core idea.

Every boss has:

- an original name, design, silhouette and short lore
- an entrance, a dedicated health bar presentation and a defeat sequence
- its own way of moving around the arena
- its own arena with at least one mechanic that matters in the fight
- its own sounds and musical identity

**Attack patterns.** Draw on a wide vocabulary across the ten: projectile formations, sweeping beams, charges, ground hazards, delayed strikes, summoned helpers, clones and decoys, pulls and pushes, arena transformation, safe-zone puzzles, counter windows and others you invent. Then meet these minimums:

| Levels | Phases | Distinct attack patterns |
|---|---|---|
| 1 to 3 | at least 1 | at least 3 |
| 4 to 6 | at least 2 | at least 4 |
| 7 to 9 | at least 3 | at least 5 |
| 10, the ultimate boss | at least 4 | at least 7 |

- A pattern counts as distinct only if I must respond to it differently. Faster, denser or recoloured versions do not count.
- Every new phase adds a new tactical problem, not only more speed or damage.
- Patterns follow a learnable rhythm with some variation. A boss that picks attacks purely at random is not acceptable.
- Every damaging attack has a readable warning that stays visible through effects, and a fair way to avoid it. No unavoidable damage, no unfair overlaps and no long invulnerable stretches.

**Rising complexity.** Level 1 should be learnable on a first attempt and teach me to read warnings. Each later level asks for something the earlier ones did not. The ultimate boss is the most impressive fight in the whole game, with a signature ability, an ultimate attack and a transformed arena. It may test what earlier bosses taught, but it needs an identity of its own.

## 5. Design before building

Before implementing any boss, write `docs/BOSS_RUSH_DESIGN.md` containing a table of all ten: name, core idea, what it demands of me, movement, every attack pattern with its warning and counter, phases, arena mechanic and trophy reward. Add the same details to DESIGN.md.

Then audit the table against all ten new bosses plus Noctua and every Mode 2 boss and mid-boss. For each boss answer:

1. What makes this fight mechanically unique?
2. How do I recognise each attack?
3. How do I counter each attack?
4. Does any other boss in the game already create essentially the same fight?
5. Would swapping the artwork make it identical to another boss?

Redesign anything that is mainly cosmetic. Repeat the audit after implementation. It is an acceptance criterion.

## 6. Milestones and gates

At each gate, run the tests, rebuild and verify the APK, replace the file in `dist/`, update PROGRESS.md, then commit and push. Do not start a milestone while the previous gate is failing.

1. **Analysis, baselines and the design table.**
2. **Boss Rush shell with levels 1 and 2, delivered as v2.1.0.** Run structure, intermissions, card pool, saving, results and the mode card. Interim builds end the run cleanly after the last finished level.
3. **Levels 3 to 6.**
4. **Levels 7 to 9.**
5. **Level 10, the ultimate boss.**
6. **Balance, polish and proof.** Exclusive skills and trophies tuned, second audit, performance work and at least two rounds of visual review.
7. **Final rebuild and handover as v3.0.0.** Section 9.

Do not stop after the design table or after the shell. If time, context or usage runs short, cut in this order: a recording, a unique musical theme per boss down to five themes shared sensibly, exclusive active skills beyond two, phases on levels 4 to 9 down to two each. Never cut the count of ten different bosses, at least three distinct patterns per boss, a multi-phase ultimate boss, intermission upgrades, unchanged Modes 1 and 2, save migration or APK delivery. Never reduce scope silently. Record every cut in PROGRESS.md and in the final answer.

After any context reset, or whenever I say "continue", re-read all three briefs, PROGRESS.md and DESIGN.md before doing anything else.

## 7. Interface, saving, art, audio and performance

- **Mode card.** Add Boss Rush to the mode selection screen in the same style, showing the furthest level reached, fastest full clear, bosses defeated and achievements. During a run, show the level number and boss name. Design a level-select screen with a portrait for each boss, hidden as a silhouette until I first meet it.
- **Saving.** The v3.0.0 APK installs over v2.0.0 and keeps everything. Test migration automatically from real v1.0.0 and v2.0.0 save fixtures, a fresh install and a corrupted save. Track per boss: attempts, victories, best time and whether I won without being hit.
- **Art.** Everything is drawn through code. The ten bosses should be the best-looking and best-animated things in the game, with clear silhouettes at phone size. The APK must stay under 100 MB.
- **Audio.** Each boss has distinct sounds and its own musical identity, and the ultimate boss has dedicated music. Keep existing volume and accessibility settings, including reduced flashes and the screen-shake toggle.
- **Performance.** Load only the current boss and arena and release them afterwards. Test the densest attack of every boss with a late-run build active, and repeated runs for leaks. Keep the FPS display. Label measurements with the platform they came from.

## 8. Testing and visual review

Keep every existing test passing. Add tests for the run flow, intermissions, card pool eligibility, trophies, level select, saving and resuming at intermissions, victory, defeat, restart, background and resume, and Android Back.

For every boss:

- reach every phase deterministically and confirm each listed attack pattern actually occurs
- measure the warning time of every attack and record it
- run a scripted dodging player that uses only movement and confirm each pattern can be survived without taking damage, which proves the attack is avoidable
- run an automated player with an ordinary build and confirm the boss can be beaten in the intended time range

Also run full ten-level simulations, confirm nothing leaks between levels or modes, and check normal progression without test shortcuts. Keep test hooks out of the delivered APK.

Capture real gameplay at phone size for every boss: its entrance, each phase and its signature attack, plus the intermission, level select, victory and defeat screens. Commit them to `docs/screenshots/v3/`, with a frame sequence or recording if you can produce one. Place all ten bosses side by side. If any two look or play alike, fix that before delivery.

Android execution is not expected to be available. Test in headless Chrome and verify the APK statically, label every result by platform and never describe a Chrome result as an Android result.

## 9. Handover

Keep PROGRESS.md current. If a limit approaches, stop adding features, push the best working APK and say exactly where to resume.

Rebuild from the final source, verify the APK and confirm by checksum that it is the file committed in `dist/`. Give me a concise final answer in this order.

1. The GitHub link to the APK, plus the successful Actions run if one exists, with filename, version name, version code, size and checksum.
2. Install steps, stating that it installs over v2.0.0 with the same signature and whether migration was verified on Android or only in tests.
3. Links to the committed screenshots and any recording, labelled by platform.
4. A table of the ten bosses with name, core idea, phases and attack pattern count, the mode's name and run structure, what you tested, measured warning times, what you cut and what remains unverified.
5. The branch, final commit and build instructions.

Never invent a link, test result, frame rate or screenshot.

Begin now.
