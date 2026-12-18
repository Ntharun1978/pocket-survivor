# Build and deliver an original Android survival game in a Claude Code cloud session

I am testing how far you can take a game from a short idea to an app I can download and play. Act as the game director, artist, animator, sound designer, programmer, build engineer and playtester. Start work in this session. I want my first creative decision to be choosing my first power-up while playing the finished game.

## 1. Own the decisions

You choose the title, theme, visual style, camera, orientation, story, characters, enemies, skill names, pacing, engine, language, asset pipeline and build tools. Make these decisions yourself and proceed. Do not send me a questionnaire, present engine options for me to pick from, wait for design approval or ask me to supply any assets. If you have subagents, use them where they help and take responsibility for integrating and testing all their work.

Work in the GitHub repository attached to this session, on one dedicated game branch. If the session has already placed you on a working branch, use that branch. Otherwise create one named `game/android-survivor`. State the branch name in PROGRESS.md and in your final answer. Assume my laptop is off. All development, graphics creation, builds and testing happen in this cloud environment. You may commit and push to the game branch and use private GitHub Actions runs in this repository within existing permissions and free allowances. Preserve unrelated files. Do not merge to the default branch, publish the app publicly, use paid services, purchase assets, expose credentials or change account settings.

Keep planning short. Begin implementing immediately. Solve routine technical problems yourself. If blocked, try a viable alternative and continue independent work. Ask for my involvement only if a required permission or resource is genuinely unavailable and no authorised route remains.

## 2. Know the environment before choosing a stack

Check these in the first few minutes, because they decide the stack and the delivery route. Treat them as expectations to verify, not guarantees.

- The cloud machine is expected to have about 4 CPUs, 16 GB of RAM and 30 GB of disk, with JDK 21, Gradle, Node, Python, Docker, `gh` and headless Chrome installed. It is not expected to have an Android SDK, a GPU or a usable Android emulator.
- Network access is limited to an allowlist. Gradle, Maven Central, Google's Maven repository, npm, PyPI, Docker Hub and GitHub should be reachable. Test whether `dl.google.com` is reachable, because the Android SDK command-line tools, platforms and build-tools download from there.
- If `dl.google.com` is reachable, install the Android SDK in the cloud machine and build locally. This is the preferred route because the build loop is fast.
- If it is blocked, do not keep retrying or try to route around the block. Use one of these instead: a Docker image that already contains the Android SDK, pulled from an allowlisted registry, or a GitHub Actions workflow on a GitHub-hosted runner.
- GitHub access goes through a proxy. Expect pushes of tags to be rejected, so do not plan on GitHub Releases. Expect `gh` commands that use GraphQL, such as `gh pr` and `gh issue`, to fail. Use REST calls through `gh api` and REST-based commands such as `gh workflow list` and `gh run` instead.
- An idle machine pauses after a few minutes and can later be reclaimed. Anything not pushed can be lost, and background commands stop. Do not leave long builds running unattended in the background without checking them.

**Engine tiebreaker.** The engine choice is yours, but strongly prefer a stack where the identical game code also runs in the cloud machine's headless Chrome. That is how you will take real screenshots, run automated playtests and review the visuals, since Android execution is unlikely to be available. Reject any stack you cannot both run here and package into an APK from here.

## 3. Prove delivery early

The main deliverable is one signed, directly installable Android APK for personal testing on a modern ARM64 Android phone. I should be able to download it, install it, open it and play offline without a developer setup, browser, account, external server or extra asset downloads.

- **Primary delivery route.** Build the APK in the cloud machine and commit it to the game branch at `dist/<game-name>.apk`, replacing the previous build each time. Keep it under 100 MB. Push it. The download link you give me is the GitHub URL of that file on the game branch. I will open it on my phone while signed in to GitHub.
- **Backup route.** Add a GitHub Actions workflow that builds on every push to the game branch, verifies the APK and uploads it as an artifact. Use a `push` trigger rather than manual dispatch. If permitted, watch the run, read the logs on failure and fix it. A workflow file alone does not prove a successful build. If local builds are impossible, download the artifact from the successful run and commit the APK to `dist/` so the primary link still works.
- **Smallest playable slice first.** Include touch movement, a visible hero, an enemy, an automatic attack, an XP pickup and one upgrade choice. Build it into a signed APK, commit it to `dist/`, push it and record the link in PROGRESS.md before building anything else. Keep the last working APK as the fallback while improving the game.
- **Signing.** Sign every build with one dedicated throwaway test keystore created for this project and committed to the repository, clearly labelled as a non-secret test key with no other use. This is deliberate. It keeps the signature identical across cloud machines, later sessions and GitHub Actions, so a newer build installs over an older one without wiping my saves. Never use, generate or commit any real or personal key, and never print passwords for anything other than this test key.
- **Versioning.** Use a proper application ID, app name and launcher icon. Increase the version code on every delivered build and show the version name in the settings screen. Target a current Android API level so a modern phone accepts the install, with a minimum that covers phones from the last several years.
- **Verification.** Prefer a single APK with all assets and ARM64 support. Verify the signature with `apksigner` or an equivalent tool and check the package contents, manifest, ABI and size. Confirm the committed file's checksum matches the file you verified.
- A browser preview, video, design document, source archive or AAB alone cannot satisfy delivery.

## 4. Work in gated milestones

Do the work in this order. At each gate, run the tests, rebuild and verify the APK, replace `dist/<game-name>.apk`, update PROGRESS.md, then commit and push. Do not start the next milestone with the previous gate failing.

1. **Delivery proof.** The playable slice from section 3 as a signed APK on the branch.
2. **A complete run.** Three starter choices, the lightning skill with all five tiers, at least four active skills in total, level-up cards, timed waves, one elite, a final boss, victory and defeat, the statistics screen, replay and local saving.
3. **Full content.** The remaining skills, passives, evolutions, enemy behaviours and boss phases from section 6.
4. **Polish.** Final art, animation, audio, interface, the two rounds of visual review, performance work and the reduced-effects mode.
5. **Final rebuild and handover.** Section 10.

A smaller number of finished, good-feeling things beats hitting every count with thin ones. If time, context or usage runs short, cut in this order: extra enemy variants first, then active skills beyond six, then evolutions beyond two. Never cut APK delivery, the five lightning tiers, correct pausing during level-up, the final boss or saving. Record every cut in PROGRESS.md.

Additional heroes, arenas, enemy families and an endless mode are out of scope for this session. List the best candidates in PROGRESS.md for a follow-up.

**Surviving resets.** Early in milestone 2, write a short DESIGN.md holding the title, theme, palette, control scheme and the full tables of skills, tiers, passives, evolutions, enemies and boss phases with their numbers. Keep it current. After any context compaction, new session or subagent hand-off, re-read PROGRESS.md and DESIGN.md before continuing. Commit and push after every working change of substance, not only at gates.

## 5. Build the game around this loop

Create an original survivor-like action roguelite. The player moves through an arena while acquired abilities automatically target monsters. The player's decisions are where to move, which threats to dodge and which powers to combine.

1. Start at Level 1 with three distinct, visually illustrated offensive skills. Let me choose one before enemies can damage me. Make every starter viable on its own.
2. Spawn enemies in waves around the playable area. Show where dangerous attacks will land and give me time to move. Keep an escape route open early on.
3. Kills drop visible XP crystals. Give nearby drops a satisfying pull toward the hero. Make the first level-up happen within roughly 20 to 30 seconds of ordinary play.
4. At each level-up, freeze combat, damage, enemy spawning, projectiles and the survival clock. Present exactly three distinct, useful power-up cards. One tap selects one card. Resume safely without treating the selection tap as movement or a second choice.
5. Offer a mix of new skills, higher tiers of owned skills and passive bonuses. Keep previously acquired attacks working together. Show the current tier, next tier and actual gameplay change on each card. Carry excess XP forward and queue multiple level-ups one at a time.
6. Introduce a fresh enemy type or a clear change in pressure every few levels, and also on a timer, so a slow player cannot stall progression. Avoid overwhelming players simply because they level quickly.
7. Build toward a memorable final boss, a clear victory or defeat, a statistics screen and immediate replay. Aim for a complete run of around 10 to 15 minutes. Save settings, best results and meaningful unlocks locally.

## 6. Make power-ups feel powerful

Include a lightning ability. At Tier 1, summon one visible strike per cast. At Tier 2, summon two. At Tier 3, summon three. Prefer separate targets and make extra strikes useful against a lone boss. At Tier 4, arc between enemies. At Tier 5, create a spectacular storm with a recognisable rhythm and impact. Make the damage events agree with what I see.

Invent the rest. Give me reasons to try different builds, such as close-range protection, long-range attacks, crowd control, summons and high-damage bursts. Create at least one signature interaction I can discover through play. Hint at evolution requirements so players can deliberately pursue a combination.

Target eight distinct active skills with five tiers each, six passive upgrades, three meaningful skill evolutions, six enemy behaviours, an elite encounter and a multi-phase final boss. These are targets under the milestone and cut rules in section 4. Tune XP and card selection so I can reasonably reach an evolution in a normal run. Exclude maxed and ineligible choices. Provide useful repeatable rewards if the available pool runs low.

## 7. Create all graphics, animation and audio yourself

You have no image-generation tool, so all art will be drawn through code. Choose a bold, stylised look that code-drawn art can carry convincingly, for example strong silhouettes, a limited palette, glow, particles and shader effects, in 2D or 2.5D. Execute that look consistently and to a finished standard rather than attempting detailed realism. Give the game a recognisable identity that carries through from its icon to its final boss.

- Design an original hero with a distinctive silhouette, costume, equipment and movement. Animate idle, movement, attacks, impacts, level-up and defeat. Give different enemy families their own shapes, motion, attacks and reactions.
- Create a world with a cohesive palette, terrain detail, depth, landmarks, environmental motion, lighting and shadows suited to the style. Keep the traversable ground easy to read.
- Give every major power its own shape, timing, colour, sound and impact. Make higher tiers visibly different. For lightning, show a brief charge, a branching bolt that connects with the target, a flash at impact and fading sparks. Keep enemy danger indicators visible through large effects.
- Design the title screen, illustrated upgrade cards, skill icons, HUD, pause menu, settings, results screen and app icon as parts of the same game. No unfinished placeholders, stock interface skins, emoji characters or plain coloured markers standing in for finished art.
- Produce music, movement sounds, combat feedback, pickups, level-up cues and boss audio through synthesis. Prevent repeated hits from creating a wall of noise. Include music and effects controls, reduced flashes and a screen-shake toggle.
- Use procedural illustration, authored sprite sheets rendered from your own scripts, shaders, particles and audio synthesis as appropriate. Inspect the rendered results, not just the code. Do not download art, models, music or sound packs. The only permitted external assets are open-licensed fonts bundled inside the APK, if a reachable source exists. Record everything you created and anything sourced, with licence, URL and attribution. Keep the generation scripts in the repository.

## 8. Design for a phone from the start

Choose a comfortable touch layout and orientation. Support continuous thumb movement, automatic attacks, forgiving touch targets, readable text, display cutouts, different aspect ratios and Android Back behaviour. Ensure the player's thumb does not cover the hero or important warnings. Explain controls through a brief interactive introduction. Pause on backgrounding and restore safely on return. Prevent stuck movement after interrupted touches.

Aim for 60 FPS on a mid-range Android phone with a reduced-effects mode targeting stable 30 FPS. Stress-test crowded combat, especially multiple evolved skills against a boss. Optimise the expensive parts you measure. Reduce decorative effects before compromising input response, damage accuracy or visibility.

Frame rates measured in the cloud machine say nothing reliable about a phone. Report them only as cloud measurements, labelled as such. Add a "Show FPS" toggle in the settings screen that displays frame rate and frame time during play, so I can report real numbers from my phone. This is a player-facing setting, not a debug shortcut.

## 9. Play it, look at it and improve it

Assume the game will not run on Android inside this environment. Do not spend time trying to make a software emulator work unless one starts and runs usably on the first attempt. Run the same game code in headless Chrome at phone resolutions for visual review and automated playtests, and verify the APK statically. Label the platform used for every result, and never describe a Chrome result as an Android result.

Capture the menu, early combat, upgrade cards, a crowded late wave, evolved lightning, the boss and the results screen. Inspect them at phone size and in at least two aspect ratios. Can I instantly locate the hero, see the danger, understand each choice and tell that lightning has upgraded? Check motion through frame sequences where possible. Fix the weakest parts, capture again and compare. Do at least two rounds of visual review. Use actual gameplay as evidence. Commit the final screenshots to `docs/screenshots/` on the game branch so I can view them, and a short recording or frame sequence if you can produce one.

Test all three starting choices, targeting, lightning strike counts per tier, XP overflow, paused combat, upgrade eligibility, evolutions, boss phases, victory, death, restart, saving and background/resume handling. Use deterministic test scenarios or an automated player to reach rare and late-game states. Also check normal progression without cheats. Keep debug shortcuts and test hooks out of the delivered APK. List fresh install, offline play, touch feel, audio on a real speaker and phone frame rate as unverified until I report back.

## 10. Finish and hand over

Keep a short PROGRESS.md containing the branch name, the current working build and its link, the current milestone, key decisions, test results labelled by platform, cuts, outstanding issues and the next concrete action. If a session or usage limit approaches, stop adding features, make sure the best playable APK and accurate PROGRESS.md are committed and pushed, and say exactly where to resume. I may need to reply "continue" for you to pick up from PROGRESS.md.

Rebuild from the final source, verify the resulting APK and confirm by checksum that it is the file committed at `dist/<game-name>.apk`. Give me a concise final answer in this order.

1. The GitHub link to the APK file on the game branch, plus the link to the successful Actions run if one exists. Include the filename, version name, version code, size and checksum. If anything is zipped, state exactly which APK to extract.
2. The shortest steps to install and play on Android, including allowing installs from the browser or file manager, any Play Protect warning for a test-signed app, and the fact that this test-signed build is for personal use only.
3. Links to the committed gameplay screenshots, and the recording if one exists, each labelled with the platform it was captured on.
4. A brief account of what you designed yourself, what tools or external assets you used, what you tested and on which platform, what you cut and what remains unverified.
5. The source branch, final commit and repeatable build instructions for both the local route and the Actions route.

Never invent a download link, test result, frame rate or screenshot. If the APK cannot be delivered, say exactly which step failed, what you tried, which files are available and the smallest action needed from me to unblock it. Distinguish a compiled APK from an app actually installed and played on Android.

Begin now. Make the decisions and carry the work through to the best playable Android build you can deliver.
