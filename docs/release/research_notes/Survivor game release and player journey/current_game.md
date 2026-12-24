# What Wickwarden gives a player today (v3.0.0, read from the source code)

These are facts about our own game, not research.

- One hero (Wick). No currency, no shop, no characters, no gear, no daily content, no endless mode, no leaderboard, no login, no notifications, no analytics, no ads, no purchases. Fully offline, no permissions. APK 0.84 MB.
- **First launch:** opens on the mode selection screen (no login, no logo wait). All three modes are open. Choose mode, choose 1 of 3 starter powers, play. A short coach runs on the first run of each mode.
- **Mode 1, The Gloamfen:** 11 to 13 minute night, final boss Noctua. 8 active powers, 6 passives, evolutions. 8 achievements.
- **Mode 2, The Rimepass:** 12 to 18 minute escort climb, 8 enemies, 2 elites, 2 gatekeepers, final boss. 4 exclusive powers, 3 passives, 2 evolutions, 2 synergies. 9 achievements.
- **Mode 3, The Ten Wards:** ten bosses in order, about 26 minutes; every ward can be started from the level select from the first launch. A ward gives a trophy (10 trophies, last only for that descent), two power picks, healing. Run is saved between wards. 3 exclusive powers, 2 passives, 1 evolution. 6 achievements.
- Three difficulty levels (Normal, Hard, Brutal) in modes 1 and 2, all open from the start; records per level. Mode 3 has one difficulty.
- **Everything a player keeps between runs, in the whole game:** three unlocks, one per mode, each given only for beating that mode once: a card redraw per night (Second Thoughts), a warm start plus a gift (Kindled Start), a card redraw per descent (Second Look). Plus records, 23 achievements (badges only, no reward) and a journal per mode.
- **A lost run gives nothing** except a possible new record.
- Results screen: time, level, kills, damage by power, build, achievements. No chest, no currency, no "next goal".
- Automated player that can die finishes 6 of 15 full boss descents. No human playtest data exists. Never run on a physical Android phone; nobody has listened to the audio.
- **Technical state:** TypeScript/PixiJS page in a Java WebView shell; loads `file:///android_asset/www/index.html`; saves in WebView localStorage; built without Gradle as an APK; signed with a public test key; package `com.wickwarden.game`; targetSdk 36; portrait lock, resizeableActivity=false. Simulation is deterministic and seeded (daily seeded runs are cheap; replays are possible). Modes, bosses and powers are data-driven and tested by an automated player.
- Owner's decisions so far: this repository stays; the release version goes in a separate new repository; they want login/journey, rewards for finishing levels, "chests", ads for revenue, Play Store release, then a plan split into phases.
