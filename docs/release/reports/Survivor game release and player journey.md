# Give Wickwarden players reasons to return

*24 December 2026. Written for the game's owner.*

**How sure is each claim?** Every outside claim links to its source and falls in one of these groups.

| Mark | Meaning |
|---|---|
| **[read]** | We opened the official page (all of these are on developer.android.com). |
| **[extract]** | We saw only a search engine's extract, not the page. **Check the page before relying on it.** This covers all Google support pages, all AdMob pages, all legal items and everything about other games. |
| **[proposal]** | Our own design or judgement. Not a finding. |
| **NEW** | Does not exist in the game today and must be built. |

## 1. The short answer

**The fights are finished. The reasons to come back are not.** Today a lost run gives nothing except a possible record. Apart from records and badges, a player can keep only three things from the whole game. Successful games in this genre pay the player after every run, win or lose, and open one new thing at a time.

- **How others do it.** The first level is the lesson. Rewards arrive for surviving a few minutes, not only for winning. Finishing the first chapter opens the next one, a reason to come back later, and a week of goals. Months later, players replay old content with harder rules.
- **Our journey.** Start new players directly in a Gloamfen night. Pay every run in one soft currency (money earned by playing). Open the Ten Wards and the Rimepass on day one, then open wards, powers, a second hero and harder levels one by one.
- **Are three modes enough?** Yes. Do not build a fourth before release. Build the thread that joins the three.
- **Chests.** Yes, but earned only by playing. Never sold.
- **Login.** No login screen. The player plays at once as a guest. Google Play Games signs in quietly in the background and protects the save.
- **Ads.** At launch, only two ads the player chooses to watch: one revive per run, and extra currency on the results screen. No forced ads. Add one $2.99 purchase that gives those rewards without the ads.
- **Money, honestly.** From the few cases we found, plan for **under 1,000 installs in the first months and almost no income**. That is our judgement, not a measured average. With 1,000 people playing every day, our middle estimate is about **$320 a month**.
- **Play Store.** The only fixed cost is **$25**. New personal accounts need **12 testers for 14 days in a row** before release. Our present file cannot be uploaded: it is the wrong format and signed with a public test key.
- **Do first.** Put the game on real phones and in front of strangers. No person's play has ever been measured, and it has never run on a physical phone.

**Start with Phase 1 in section 10, and begin the Play account and tester search at the same time.** Those two waits do not depend on finished code.

## 2. What the player gets today, and what is missing

These are facts about our own game, taken from its source code and test log.

| Area | Today | Missing |
|---|---|---|
| First launch | A mode screen with all three modes open, then a choice of 1 of 3 starting powers | A direct path into play |
| The Gloamfen | An 11 to 13 minute night, ending with the boss Noctua. 8 active powers, 6 passives | A payment for losing. A goal for the next run |
| The Rimepass | A 12 to 18 minute escort climb with two gatekeepers and a final boss | The same |
| The Ten Wards | Ten bosses, about 26 minutes. Any ward can be started on day one | The "what is behind the next door?" pull. We give it away |
| Difficulty | Normal, Hard and Brutal, all open, in the first two modes | A reason to climb: harder levels pay nothing extra |
| Kept between runs | Three unlocks (Second Thoughts, Kindled Start, Second Look), each for beating a mode once | Everything else |
| 23 achievements | Badges only | A reward for each |
| Results screen | Time, kills, damage by power, build | Payment, progress bars, a next step |
| Heroes | One (Wick) | At least one more |
| Daily or endless play | None | Both |
| Ads, purchases, login, measurement | None | See sections 6 and 7 |

Three facts matter as much as the missing features:

- **The game has not been proven with people.** All balance figures come from an automated player. It finished only 6 of 15 full boss descents when it was allowed to die.
- **Our runs are long.** The median (middle) phone game session is [about 3 minutes](https://www.gameanalytics.com/reports/2026-mobile-pc-gaming-benchmarks) [extract]. A night takes 11 to 13. The Ten Wards already saves between wards, but the other two modes also need a safe stop-and-resume.
- **There is not much to do yet.** We calculate roughly 4 to 7 hours to see everything. Halls of Torment reported a [median playtime of 12 hours](https://thegg.net/press-releases/the-full-version-of-halls-of-torment-is-coming-to-pc-via-steam-on-september-24th-2024/) [extract].

## 3. How comparable games do it, first minute to endgame

**Everything here is [extract].** Rows marked **†** are launch-era numbers, mostly from 2019 to 2023 fan guides. The live games may differ. Nobody has published a minute-by-minute record of a first session, so the order below is documented but the timings are not.

### The first hour: something opens even when you lose

| Game | What opens early | Why it matters to us |
|---|---|---|
| Vampire Survivors | A new item for surviving **1 minute**, then goals at 5, 10 and 20 minutes. [97.9% of Steam players got the first one; 88.9% opened stage 2](https://steamcommunity.com/stats/1794680/achievements) | A bad first run still wins something |
| Halls of Torment | A second hero [about 4 minutes into the first map](https://www.thegamer.com/halls-of-torment-classes-unlock-guide/). The upgrade shop stays [hidden until you have earned 300 gold](https://steamcommunity.com/sharedfiles/filedetails/?id=2992231234) | Even menus are rewards |
| Survivor.io † | [Chests at 5, 10 and 15 minutes](https://writerparty.com/party/survivor-io-guide-part-3-even-more-tips-cheats-tricks-and-strategies/), plus one for finishing | A loss still pays |
| Survivor.io † | Beating chapter 1 opens [chapter 2, income while away, and a week-long event](https://www.appgamer.com/survivorio/chapter-1-wild-streets) together | One clear "the game opens up" moment |
| Archero 2 | Beating chapter 1 opens [Talent Cards](https://theriagames.com/archero-2/guides/beginners), a permanent upgrade | The first upgrade follows the first success |

### The first weeks: one new system at a time

Survivor.io † opened about one system per chapter for its first ten chapters.

| After chapter | What opened † |
|---|---|
| 1 | Income while away, week-long event, friends |
| 2 | [Trials](https://www.appgamer.com/survivorio/trials): old maps with harder rules |
| 3 | Clans |
| 4 | [Two new in-run weapons](https://survivorio.fandom.com/wiki/Laser_Launcher) |
| 5 to 6 | Second layer of gear |
| 8 or 9 (guides disagree) | Pets |
| 10 | Playing with friends |

**How new powers are taught.** Survivor.io prints the partner needed for an evolution [on the skill card itself](https://mturbogamer.com/2022/10/survivor-io-what-is-evo-weapon-evolutions/) †. (An evolution is a power's final, stronger form.) Our cards already do this, so we can keep our system.

### Rewards and chests

| Game | Reward design |
|---|---|
| Vampire Survivors | Chests hold 1, 3 or 5 items. The **first six follow a fixed order: 1-1-3-1-1-5**, so every new player sees a small and a big win ([wiki](https://vampire.survivors.wiki/w/Treasure_Chest)). Chests are never sold |
| 20 Minutes Till Dawn | [Every run pays, won or lost](https://store.epicgames.com/news/20-minutes-till-dawn-guide-how-to-survive-and-thrive-at-the-highest-difficulties) |
| Survivor.io † | First clear of a chapter pays [100 gems](https://mturbogamer.com/2022/12/survivor-io-best-fastest-way-to-get-gems/). Gems buy random chests at [300 each](https://mturbogamer.com/2022/10/survivor-io-best-way-to-spend-gems/) |
| Brotato | [Winning at each difficulty unlocks a hero](https://brotator.com/unlocks) |

### Month 3: the same content with new rules

| Game | What a long-term player does |
|---|---|
| Survivor.io (2026 guides) | Daily list, weekly clan boss, and a [30-day season of 20 zones with five optional handicaps](https://mturbogamer.com/2026/08/survivor-io-zone-operation-guide/) |
| Vampire Survivors | [Faster versions of old stages that pay more gold](https://www.bluestacks.com/blog/game-guides/vampire-survivors/vps-stages-guide-en.html), then a boss rush, then [endless and inverted modes](https://rogueranker.com/vampire-survivors-relics/) |
| Brotato | [Difficulty levels](https://brotato.wiki.spellsandguns.com/Danger_Levels) recorded per hero, plus endless |
| 20 Minutes Till Dawn | [15 difficulty steps, each adding one rule](https://store.epicgames.com/news/20-minutes-till-dawn-guide-how-to-survive-and-thrive-at-the-highest-difficulties) |

### How many players stay

**Retention** is the share of new players who come back. "Day 7: 4%" means 4 of every 100 return on the seventh day after installing.

| | Day 1 | Day 7 | Day 30 |
|---|---|---|---|
| [Median mobile game, 2025 data](https://investgame.net/wp-content/uploads/2026/01/2026-01-20-Mobile_retention_benchmarks_2026.pdf) | 22% | 4% | 0.7% |
| Top 10% of games, same report | 40% | 12% | 4% |
| [Survivor.io, 2022](https://mobilegamer.biz/two-months-in-survivor-io-passes-75m-from-37m-downloads/) † | 44% | 15% | 4% |

**What this means for us [proposal].** Anything a player first sees on day 2 will be missed by most players. Our two most unusual modes must therefore appear on day one.

### What players dislike

Reviews of Survivor.io complain about [energy limits, sudden difficulty jumps and long ads that fail to pay](https://apps.apple.com/sk/app/survivor-io/id1528941310?see-all=reviews&platform=iphone). Players of the free Brotato complain about [watching over 20 ads to unlock one hero](https://apps.apple.com/us/app/id6445884925?l=en-us). The paid version [unlocks heroes by achievement](https://www.talkandroid.com/26166-brotato-ultimate-game-guide-tips-codes/) instead. These are individual reviews, not counts.

## 4. Our proposed player journey

**Every number in this section is a [proposal] to be tuned with real players. None comes from a source.** Names of bosses, powers and unlocks are the real ones in our game, checked against its code, unless marked **NEW**.

### Four new parts that hold it together

| Part (working names) | What it is |
|---|---|
| **Oil** NEW | One currency, earned only by playing. Never sold |
| **Lamp Room** NEW | Small permanent upgrades bought with Oil, with free refunds |
| **Lamplighter's Road** NEW | One track of 40 goals. Our 23 achievements become the first 23, and each finally gives a reward. Every fifth goal gives a chest |
| **Chests** NEW | Earned by play only. Hold Oil, lantern looks (NEW) and story pages (NEW). A tap skips the animation |

Forty goals is close to what Vampire Survivors had [in early 2022 (43)](https://gameranx.com/features/id/287875/article/vampire-survivors-all-achievements) [extract]. A visible, partly filled track has [reasonable research support](https://en.wikipedia.org/wiki/Goal_pursuit) [extract], though mostly from outside games.

### Stage by stage

| Stage | What they see | What they earn | What opens next |
|---|---|---|---|
| **First 10 seconds** | A Gloamfen night, already begun, with Stormcall in hand. One hint: "drag to move". No menu, login or shop | – | – |
| **Minute 1** | Crystals, the first level-up, the first choice of three cards | Goal 1: survive 1 minute | **Sunlance** joins the cards for later runs |
| **Minutes 1 to 5** | Duskflits, Bog Eyes, Thornbacks, then the Snuffer at 4:00 | Oil for each minute. Goals at 3 and 5 minutes | **Cinder Flask** at 3 minutes |
| **End of run 1, win or lose** | New results screen (below) | Oil and chest 1 | **Lamp Room**, with one upgrade already affordable |
| **Run 2** | Choice of three starters: Stormcall, Ember Moths, Wickshot | Oil, chest 2 | **The Ten Wards**, after beating the Snuffer or finishing 2 nights |
| **Runs 3 to 4** | Ward 1, Mossjaw: a fight of about 90 seconds. First optional ad offer | Trophy, Lamplighter's Hook, and chest 3, the first with three items | **The Rimepass**, after 5 minutes survived in one night or 3 nights finished |
| **End of day 1** | The Road, with several goals lit. Hint cards for evolutions | Rewards for each goal lit | **Daily Trial** NEW, after five finished runs |
| **Days 2 to 3** | First Rimepass climbs. Wards 2 and 3 | Vigil Flame. Moonglaive for beating the Snuffer twins | **The Bellringer** NEW, at Ward 3 |
| **Days 4 to 7** | A first dawn or first summit. Wards 4 to 6 | Second Thoughts or Kindled Start (both exist). Chest 6, the big one | **Hard** and **Endless Night** NEW, after a first dawn |
| **Week 2** | Hard nights and climbs. Wards 7 to 9 | 1.5 times Oil, lantern looks | **Brutal**, after a Hard win in that mode |
| **Weeks 3 to 4** | Umbra, the final ward. A full descent from Ward 1 | Second Look (exists), Umbra look NEW | **Weekly Ward** NEW: a known boss with one changed rule |
| **Month 2** | Brutal wins. Lamp Room close to full | Win marks for each hero, mode and level NEW | **Handicaps** NEW: optional harder rules that pay more |
| **Month 3** | Daily Trial, Weekly Ward, Endless bests, last marks | Looks, last story pages, records | The next content update, if the numbers justify one |

Every other Gloamfen power and passive is in the cards from the first night, so only Sunlance, Cinder Flask and Moonglaive wait. The days are guesses for an average player. **Goals open things, not the calendar**, so a skilled player moves faster.

Four rules behind the table:

1. **Nobody gets stuck.** Each mode also opens after a set number of runs, even if the player loses them all.
2. **One big opening per results screen.** If two are earned, the second waits for the next run.
3. **A locked item shows its condition** in plain words: "Beat the Snuffer".
4. **After three losses to the same boss, offer help openly**, such as one free revive. One [large field experiment](https://www.evaascarza.com/Ascarza_Netzer_Runge_IJRM25.pdf) in a mobile game [extract] found easier difficulty improved long-term retention.

**We resolved one conflict in the research.** One note suggested opening mode 2 on day 2 and mode 3 on days 5 to 7. Another found that the escort and the boss fights are our strongest selling points. We follow the second: both modes open early, and wards open in steps.

### Reward tables

**A Gloamfen night (Normal)**

| Earned for | Oil |
|---|---|
| Each full minute survived, up to 10 | 10 |
| Beating the Snuffer (4:00) | 20 |
| Beating the Snuffer twins (7:45) | 30 |
| Beating Noctua | 100 |
| Each lamp relit (22 exist) | 1 |
| Least any finished run pays | 30 |

| Result | Oil, before lamps | Share of a win |
|---|---|---|
| Lost at 2:00 | 30 (the minimum) | 12% |
| Lost at 5:00, Snuffer beaten | 70 | 28% |
| Lost at 8:00, twins beaten | 130 | 52% |
| Lost to Noctua | 150 | 60% |
| **Won** | **250** | 100% |

First dawn also gives Second Thoughts, a chest, Hard and Endless Night.

**A Rimepass climb (Normal)**

| Earned for | Oil | Running total |
|---|---|---|
| Leg 1: reach Waystone I | 20 | 20 |
| Beat the Quencher | 20 | 40 |
| Leg 2: reach the first gate | 20 | 60 |
| Beat the Tarnmother | 40 | 100 |
| Leg 3: reach Waystone II | 20 | 120 |
| Beat the Whitestag | 20 | 140 |
| Leg 4: reach the second gate | 20 | 160 |
| Beat Auld Cairn | 40 | 200 |
| Leg 5: reach the summit | 20 | 220 |
| Beat Vhaldrim, the Winter Coil | 100 | **320** |

A lost climb keeps its running total, with a minimum of 30. Losing at the summit pays 69% of a win. First summit also gives Kindled Start, a chest and Hard.

**The Ten Wards**

Trophies already exist and last for one descent. We propose also showing them for good in a trophy hall (NEW).

| Ward and boss | Trophy (exists) | Oil | First-time reward |
|---|---|---|---|
| 1 Mossjaw, the Lantern Toad | Pad-Hopper | 20 | Lamplighter's Hook joins the cards; chest |
| 2 The Tallow Abbess | Snuffer's Mercy | 25 | Vigil Flame joins the cards |
| 3 Sexton Marrowbell | Gravebell | 30 | The Bellringer, second hero NEW |
| 4 Sir Pellam, the Iron Prior | Iron Vow | 35 | Wardbreaker and Steady Hand join, so Dawnward can be evolved |
| 5 Veyra of the Hundred Panes | Pane of Truth | 45 | Ward-Sense joins the cards; chest |
| 6 Grist, the Ash-Miller | Millwheel | 50 | Lantern look NEW |
| 7 Canticle, the Organ-Saint | Last Hymn | 55 | Chest |
| 8 Mother Sorrel, the Briar Queen | Thornward | 65 | Lantern look NEW |
| 9 The Wyrd Three | Three-Fold Cord | 75 | Chest |
| 10 Umbra, the Wick Unmade | The Last Ward | 150 | Umbra look NEW; Weekly Ward NEW |
| **Full descent** | | **550** | Second Look (exists) |

- Every first break pays double Oil and gives one story page (NEW).
- **A descent never stops at a lock.** Break a ward and you walk on to the next. Only *starting* from a later ward is locked, until you have reached it.
- Our older notes gave the Bellringer for relighting all 22 lamps in one night. Keep that as a second way to get this hero.
- Starting from a later ward pays half, so the last boss cannot be farmed.

**Difficulty levels (Gloamfen and Rimepass)**

| Level | Opens after | Oil | First win gives | Automated player's wins, Gloamfen / Rimepass |
|---|---|---|---|---|
| Normal | Open | ×1 | The mode's existing unlock; Hard | 16 / 15 or 16 of 18 |
| Hard | A Normal win in that mode | ×1.5 | Chest, lantern look NEW, Brutal | 9 / 11 of 18 |
| Brutal | A Hard win in that mode | ×2 | Another lantern look NEW, win mark NEW, Handicaps NEW | 5 / 3 of 18 |

The Rimepass figures for Hard and Brutal predate a small fix and were not re-run. Harder levels must pay more, or players will repeat the easiest one.

**The first six chests**

The order is fixed, whichever event earns the chest. It copies only the 1-1-3-1-1-5 pattern.

| Chest | Items | Contents | Likely moment |
|---|---|---|---|
| 1 | 1 | 100 Oil | End of run 1, win or lose |
| 2 | 1 | First lantern look | End of run 2 |
| 3 | **3** | 100 Oil, a look, a story page | Ward 1 broken, or the fifth Road goal |
| 4 | 1 | 150 Oil | First Rimepass gatekeeper, or the next Road chest |
| 5 | 1 | A look | Ward 5, or the next Road chest |
| 6 | **5** | 300 Oil, one look, two story pages, one free Lamp Room rank | First win in any mode, or the next Road chest |

After the sixth, a chest holds 1, 3 or 5 items at 80%, 15% and 5%. Show these odds on the chest. A repeated look becomes Oil.

**The Lamp Room**

| | Proposal |
|---|---|
| Upgrades | Five: damage, health, move speed, crystal reach, mending. Five ranks each |
| Price per rank | 100, 200, 350, 550, 800 Oil |
| Total | 10,000 Oil: about 8 hours of winning play |
| Limit | A full Lamp Room makes Wick about 1.5 times as strong, no more |
| Switched off in | Daily Trial and leaderboards, so everyone is equal |

**Example.** A new player dies at 5:10 after beating the Snuffer. They get 70 Oil plus 100 from chest 1. They buy one 100 Oil upgrade and keep 70.

### The new results screen

In this order: (1) Oil earned, line by line; (2) new best, if any; (3) goals completed, each showing the item it gave; (4) bars for the two nearest goals; (5) what beat you, with one tip; (6) one large button for the next step. The current damage and build details move behind a "Details" tap.

## 5. Three modes are enough; the thread between them is missing

**Finding.** One analysis said Survivor.io and Archero had ["so few progression tracks that they are both grindy and unrewarding"](https://naavik.co/deep-dives/survivorio-archeros-footsteps/) [extract]. That is a complaint about progress, not about the number of modes. Extra side goals can even [make players leave sooner](https://grail.cs.washington.edu/projects/game-abtesting/fdg2011) when they pull against the main goal [extract; older web games].

**Finding.** Vital Shell, a solo game with similar content, launched with [5 stages, 5 playable machines, and 10 bosses counting mini-bosses](https://store.steampowered.com/news/app/3741860/view/533246044678389984) [extract]. We have more bosses. We have fewer characters: one against five.

**Our reading.** The market is crowded. Steam games with this genre's tag went from [103 in 2025 to 329 by late September 2026](https://www.steampageanalyzer.com/niches/bullet-heaven) [extract]. Sell the game on what is unusual: **the walking hearth of the Rimepass first, the ten bosses second**. The Gloamfen teaches the game best but looks the most like other games, so it should not lead the store page.

| Rank | Idea (all NEW) | Value | Effort | What the evidence says | Verdict |
|---|---|---|---|---|---|
| 1 | Pay every run; Oil; new results screen | High | Medium | Used across the genre. No controlled test found | Before release |
| 2 | Lamplighter's Road: 40 goals with rewards | High | Medium | Best-supported pattern; mostly non-game studies | Before release |
| 3 | Open wards, powers and levels in steps | High | Low | Common practice; no ideal pace is proven | Before release |
| 4 | Stop and resume in every mode | High | Medium | Sessions are short and our runs are long | Before release |
| 5 | The Bellringer | High | Medium | Our largest gap against similar games. Already sketched in our notes | Before release |
| 6 | Daily Trial: one five-minute night, the same for everyone that day | Medium | Low | Common, but no measured effect found. Our engine makes it cheap | Before release |
| 7 | Endless Night | Medium | Low | Expected in the genre | Before release |
| 8 | Lantern looks | Medium | Medium | Little evidence. Gives chests something harmless to hold | A few at release |
| 9 | Story pages, one per ward | Medium | Low | No evidence found. Uses our own character | A few at release |
| 10 | Weekly Ward with a changed rule | Medium | Low | Unproven, almost free to run | First update |
| 11 | Handicaps | Medium | Medium | Several long-lived games use them | First update |
| 12 | Third hero | Medium | Medium | Same logic as rank 5 | First update |
| 13 | Three daily goals | Low to medium | Low | [Some players like them; others find them a chore](https://research-portal.uu.nl/en/publications/daily-quests-or-daily-pests-the-benefits-and-pitfalls-of-engageme) [extract] | Later, with an off switch |

**Skip these:** a fourth mode, energy limits, clans, playing together, a timed season pass, live weekly events, paid random chests, and daily streaks that reset. They need a team or a server, or they are among the genre's common complaints. A tower-defence or card version is better as a *next* game on this engine.

## 6. Login, saves and leaderboards

**Recommendation: no login wall and no accounts of our own.** Nothing in an offline game needs one. We found no study that measures how many players a forced login loses, so this rests on Google's guidance and logic.

| Step | What happens |
|---|---|
| First launch | The player plays at once as a guest |
| In the background | Google Play Games (Google's free player profile) [signs in silently](https://developer.android.com/games/pgs/platform-authentication) [read]. We [suppress its "create a profile" prompt](https://developer.android.com/games/pgs/android/android-signin) [read] during the first run |
| After the first win | One card: "Protect your progress". Shown at most twice |
| Always | A row in Settings to sign in, and one to delete all data |

**Saves need fixing before release.** Today the save sits in one place inside the app's web page storage.

| Copy | Protects against | Cost |
|---|---|---|
| A save file written by the Android app NEW | Losing the last save if the app is killed | Free |
| [Android's automatic backup](https://developer.android.com/identity/data/autobackup) [read]; may already run, never tested | A new phone or a reinstall, usually | Free |
| [Google Play Games saved game](https://developer.android.com/games/pgs/savedgames) [read] NEW | A new phone, for signed-in players | Free |
| Export and import code NEW | Players without a Google sign-in | Free |

Google's own pages disagree here. One says Play Games [must not be the main store of progress](https://developer.android.com/games/pgs/platform-authentication) [read]; its checklist [accepts it as the backup](https://developer.android.com/games/pgs/quality) [read]. **We resolve this by making the file on the phone the real save and Play Games the backup copy.** If the two differ, show both and let the player choose.

**The page address must change before release.** Google [advises against the `file://` address we use](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content) [read]. Changing it later would probably hide every player's save.

**Achievements and leaderboards.** Google asks for [at least 10 achievements, 4 reachable within an hour, and no more than one in the first 5 minutes](https://developer.android.com/games/pgs/quality) [read]. Our in-game goals may appear faster; we send Google only a selection. Start with two boards: Daily Trial and full descent time. Without a server cheating can be reduced, not stopped. Set [score limits](https://developer.android.com/games/pgs/leaderboards) [read], and never give prizes for rank.

**Measurement.** Use one tool only. Firebase Analytics, [listed by Google as free](https://firebase.google.com/pricing) [extract], fits because we plan to use Google's ads. The first number to watch is how many players start a second run.

**Google's Level Up programme.** Skip it at launch. It is [voluntary](https://developer.android.com/games/guidelines) [read] and asks for PC, keyboard and controller support.

**Reminders.** None at launch. Later, only if the player taps "Remind me".

## 7. Ads and purchases

### What to show

| Placement | When | Rule |
|---|---|---|
| **Revive** | On death, once per run | Not in Daily Trial or on leaderboards |
| **Extra Oil** | On the results screen | A fixed amount, stated first: "+75 Oil". About half the run's Oil |

Both are **rewarded ads**: a video the player chooses to watch for a stated reward. Vampire Survivors uses [the same two moments](https://www.commonsensemedia.org/app-reviews/vampire-survivors) [extract]. Offer the first one from run 3. If no ad is available, hide the button.

**One purchase: a Supporter Pack at $2.99, bought once.** It gives the revive and the extra Oil without watching, plus a lantern look. The extra Oil means supporters fill the Lamp Room sooner, but its limit is the same for everyone. A plain "remove ads" purchase would remove nothing, since all our ads are optional. Comparable prices are [$1.99 to $2.99 for Vampire Survivors add-ons](https://apps.apple.com/bb/app/id6444525702?l=en-gb) and [$4.99 for ad removal in Pizza Hero](https://minireview.io/arcade/survivor-io/games-like) [extract]. Later, sell a real content pack at $1.99 to $2.99.

### What never to do

- **No forced full-screen ads at launch.** One vendor's data puts day-one losses from them at [up to about 10% on some Android networks, against under 2% for rewarded ads](https://www.pocketgamer.biz/what-our-data-reveals-about-ad-quality-and-player-churn-in-mobile-games/) [extract]. If ever tested, show them only after a results screen, and only once players are returning.
- **No banners.** They pay little and cause accidental taps in a thumb-controlled game.
- **No paid random chests, and no selling Oil.** Paid random items [raise the European age rating to 16 by default](https://pegi.info/news/pegi-expands-age-rating-criteria-interactive-risk-categories) and are [banned in Brazil in games likely to be used by minors](https://www.insideprivacy.com/childrens-privacy/brazil-adopts-law-protecting-minors-online/) [extract].
- **No chest for watching an ad.** We could not confirm how the law or Google treats this. Do not assume it is safe. Give a fixed, stated reward instead.
- **No heroes, wards or powers behind ads or payment.** Goals give those.
- **Never tap our own live ads**, or ask friends to. Google can [suspend the account](https://support.google.com/admob/answer/6213019) [extract].

### What it could earn

**eCPM** is what we receive for every 1,000 ads shown. It varies sharply by country. Sources give about [$13 to $30 for rewarded ads in the United States](https://relaydle.com/blog/ecpm-by-country) and [about $3 in Brazil](https://adapty.io/blog/mobile-interstitial-ads/) [extract; 2024 vendor data]. India is lower, [roughly $1 to $2.50](https://www.appadrevenue.com/guides/mobile-ad-ecpm-by-country), on weak evidence.

**Estimated monthly income in US dollars, before tax, with no forced ads. This is our arithmetic, not a forecast.**

| People playing each day | Low | Middle | High |
|---|---|---|---|
| 100 | $3 | $32 | $119 |
| 1,000 | $31 | $323 | $1,194 |
| 10,000 | $306 | $3,231 | $11,940 |

| Assumption | Low | Middle | High |
|---|---|---|---|
| Players are mostly in | India, Brazil, South-East Asia | A mix | US, Western Europe |
| Daily players who watch an ad | 20% | 35% | 50% |
| Ads per watcher per day | 1.5 | 3 | 4 |
| eCPM | $2 | $6 | $12 |
| Ads that load | 85% | 90% | 95% |
| Daily players who buy that day (**a guess, no source**) | 0.03% | 0.2% | 0.5% |
| Average purchase, before Google's cut (**a guess**) | $2 | $3 | $4 |

- **Nearly half of the middle figure rests on a guess.** It comes from purchases, and we found no real purchase rate for this genre.
- **The audience is the hard part.** At median retention, holding 1,000 daily players needs about **460 new installs every day**.
- **The ordinary case is small.** At median retention, 1,000 installs in total would earn about **$24** over 90 days in the middle case. Solo developers report [results such as 121 downloads and about $6](https://mobilegamer.biz/are-the-new-wave-of-solo-ai-game-makers-making-any-money-no-not-really/) [extract].
- **Do not buy installs to grow.** One install is worth 2 to 3 cents to us in the middle case. A US Android game install averaged [about $3.25 in 2025](https://gamedevreports.substack.com/p/weekly-gaming-reports-recap-december-32f) [extract].
- **Google's cut of purchases is about 15%** for a small developer. New rules charge [10% on the first $1M](https://developer.android.com/blog/posts/expanded-billing-choice-and-lower-fees-on-google-play) plus 5% for Google's billing in the US, UK and EEA (the EU plus Iceland, Liechtenstein and Norway) [read]. Elsewhere the older [15% tier](https://support.google.com/googleplay/android-developer/answer/10632485?hl=en) applies for now, and it needs enrolment [extract].

### Setting up ads

Use AdMob, Google's ad service, on its own. Ads may not work fully on launch day, because AdMob [reviews an app after it is listed in a store](https://support.google.com/admob/answer/10564477?hl=en), typically in 2 to 3 days. It also needs a small text file called [`app-ads.txt`](https://support.google.com/admob/answer/14538460?hl=en) on our own website. It pays out once the balance reaches [about $100](https://support.google.com/admob/answer/3001017?hl=en-nz). All three are [extract].

In the EEA, UK and Switzerland, personalised ads need a [Google-certified consent form](https://support.google.com/admob/answer/13554116?hl=en) [extract]. Show it after the first run, before any ad loads.

## 8. Play Store checklist, in order

**Owner** means only you can do it: it needs your identity, your money or a legal statement. Steps 1, 2, 5 and 11 can start now.

| # | Step | Who | Cost | Stated wait |
|---|---|---|---|---|
| 1 | Choose a [personal or organisation account](https://support.google.com/googleplay/android-developer/answer/13634885?hl=en) and [open it](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en). Age 18+ [extract] | **Owner** | $25 once | An organisation needs a D-U-N-S company number: [free, up to 30 days](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en) [extract] |
| 2 | Verify identity, phone number and [a real Android 10+ phone](https://support.google.com/googleplay/android-developer/answer/14316361?hl=en) [extract] | **Owner** | Free | None stated |
| 3 | Declare [trader status](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en) (whether you act as a business under EU and UK law) [extract] | **Owner** | Free | At account creation |
| 4 | Payments profile, [bank account](https://support.google.com/googleplay/android-developer/answer/7161440?hl=en) and [tax forms](https://support.google.com/googleplay/android-developer/answer/7163598?hl=en) [extract] | **Owner** | Free | 2 to 3 days for the test deposit |
| 5 | Check the name "Wickwarden" in stores and trademark registers. **Nobody has checked it.** Choose the final app ID | **Owner** decides | Searches are free | – |
| 6 | Build an **AAB** (Android App Bundle, the [upload format Google requires](https://developer.android.com/guide/app-bundle)) signed with a [private key](https://developer.android.com/studio/publish/app-signing) [read] | Build work; **Owner** keeps the key | Free | – |
| 7 | Create the app in Play Console | **Owner** | Free | – |
| 8 | Put a small website online: [privacy policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en) (required even with no data) [extract], data deletion page, `app-ads.txt` | Build work; **Owner** approves | Free host possible | – |
| 9 | Fill in the forms: Data safety, ads, age rating, target audience, health, financial | Drafted for you; **Owner** signs | No fee seen | – |
| 10 | Store page: name (30 characters), icon, banner image, phone and foldable screenshots. Tick the [AI label](https://support.google.com/googleplay/android-developer/answer/17262077?hl=en) for any AI-made store image [extract] | Build work | Free | – |
| 11 | Recruit 15 to 20 real testers | **Owner** | Free | – |
| 12 | Internal test on Play (up to 100 people) | Both | Free | Usually quick |
| 13 | **Closed test:** [at least 12 testers opted in for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) [extract] | Both | Free | **14 days** |
| 14 | Apply for production access and answer questions about the test | **Owner** | Free | [Usually 7 days or less](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) [extract] |
| 15 | Release in a few countries | **Owner** presses the button | Free | [Up to 7 days, sometimes longer](https://support.google.com/googleplay/android-developer/answer/9859751?hl=en) [extract] |
| 16 | Finish AdMob: store link, `app-ads.txt`, address check | **Owner** | Free | 2 to 3 days for review; [2 to 3 weeks for the posted PIN](https://support.google.com/admob/answer/2772302?hl=en) [extract] |
| 17 | More countries, then gradual updates | Both | Free | – |

An organisation account avoids the 12-tester rule on paper, though one developer [reports being asked for the test anyway](https://support.google.com/googleplay/android-developer/thread/478267883/verified-organization-app-still-forced-into-personal-closed-testing?hl=en) [extract].

Steps 13 to 15 add up to about **28 days** if nothing is refused. Google does refuse applications when testers did not really play. A tester who leaves and rejoins starts the 14 days again. Do not buy testers.

### Dated deadlines

| Date | What changes | For us |
|---|---|---|
| Already in force | New apps must [target Android 16](https://developer.android.com/google/play/requirements/target-sdk) [read] | Met |
| Already in force | Purchases need [Google's billing library, version 8 or newer](https://developer.android.com/google/play/billing/deprecation-faq) [read] | Use version 9 |
| January 2027 | Age signals from the store become [mandatory for California and Brazil](https://developer.android.com/distribute/age-appropriate-experiences/regional-protections) [read] | Google already sends them for Texas. **What we must do with them is not confirmed.** Check before launch |
| 1 February 2027 | Existing accounts must have declared [trader status](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en) [extract] | New accounts do it at creation |
| 1 February 2027 | Updates must support [16 KB memory pages](https://developer.android.com/guide/practices/page-sizes) [read] | Fine today. Re-check after adding libraries |
| 15 February 2027 | [Memory limits](https://developer.android.com/distribute/play-policies) begin [read] | Measure on a 4 GB phone |
| 1 March 2027 | A trader's [address and phone are shown publicly](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en) [extract] | Decide before opening the account |
| April 2027 | [Three foldable screenshots](https://developer.android.com/blog/posts/elevating-game-quality-foldables-large-screens-google-play) required [read] | Prepare them now |
| About mid-May 2027 | India's main privacy duties begin; [a child is anyone under 18](https://dpdpa.com/dpdpa2023/chapter-2/section9.html) [extract] | Plan non-personalised ads there |
| August 2027 | Games must [resize and rotate on large screens](https://developer.android.com/games/large-screen/tier-3) [read] | **Our portrait lock fails this** |
| August 2027 | New apps and updates must [target Android 17](https://developer.android.com/blog/posts/google-play-adaptive-quality-standards) [read] | Plan an update |

### Points the research disagreed on

- **Is Gradle required?** (Gradle is Android's standard build tool.) One note calls it a prerequisite. Google's own page shows [an AAB built without it](https://developer.android.com/build/building-cmdline) [read]. **So Google does not require it. We still recommend it** in the new repository, because ads, purchases and Play Games come as linked packages that are fragile to join by hand.
- **Is a web-based game allowed?** Yes, by our reading. The rule targets [apps that only show someone's website](https://support.google.com/googleplay/android-developer/answer/9899034?hl=en) [extract]. Ours is original and packed inside the app. No Google page says so in those exact words.
- **Keep the same app ID?** We recommend a new one. The current test build uses a public key. Test players cannot update to the store version in either case; an export code would carry progress over.

### Countries and audience

Set the audience to 13 and over, and keep the icon from looking like a small child's game. Otherwise stricter family rules apply. Leave out Vietnam at first ([licence needed for online games](https://support.google.com/googleplay/android-developer/answer/6223646?hl=en)) and hold Indonesia until its [separate rating system](https://www.ahp.id/from-law-to-action-introducing-the-indonesia-game-rating-system-igrs/) is clear. Both are [extract]. Include the EU and UK once you have accepted the trader rule.

## 9. Risks, and what the evidence does not show

| Risk | Why it matters | What reduces it |
|---|---|---|
| The first ten minutes do not hold strangers | Everything else depends on them | Test with people before adding content |
| New upgrades make Normal too easy | The automated player already wins 16 of 18 nights | Cap strength at 1.5 times; re-run balance tests |
| Fewer powers at the start makes early runs dull | A review of another game made [that complaint](https://www.gamesear.com/reviews/deep-rock-galactic-survivor-review-version1-is-it-worth-playing) [extract] | Open the first two powers within minutes |
| The game stops being "offline, no permissions" | Ads and Play Games need the internet | Say "plays offline", which stays true |
| Your home address becomes public | The trader rule | Decide on a business address first |
| The closed test is refused | Another round of testing | 15 to 20 real players, real updates, a dated log |
| The name is already taken | Suspension or a forced rename | Search before anything is public |

**What we do not know:**

- **Our own retention, win rates or fun.** There is no human data at all.
- **What other games look like now.** We did not install or play them. Installing three and recording the first 30 minutes would settle more than further reading.
- **Whether daily runs, leaderboards, chests or looks bring players back.** We found no controlled test in this genre.
- **How many players will pay, or watch ads.** Our purchase rates are guesses.
- **What similar solo Android games earned.** We found no documented case with installs, retention and income together.
- **The exact wording of Google support pages and laws.** We read only extracts. The privacy policy and age settings deserve a professional check. This report is not legal advice.
- **A European proposal could affect daily rewards.** The [Digital Fairness Act](https://www.fluxdigitalpolicy.com/fluxexplains/eu-presents-its-digital-fairness-act-and-opens-public-consultation) was published in November 2026 and is not law [extract]. Avoiding resetting streaks and expiring offers keeps us on the safer side.

## 10. A proposed split into phases

No build times are given. Each phase ends when its gate is met, not on a date. Target percentages are **[proposal]**, set from the public benchmarks above.

| Phase | Goal | What is built or done | Must be true before moving on |
|---|---|---|---|
| **0. Owner start** (beside Phase 1) | Begin the slow outside steps | Play account, identity checks, name search, tester list | Account verified; name and app ID chosen |
| **1. Safe foundation** | A build that can be published and keeps saves | New repository; Gradle and AAB; private key; new page address; save file, backup and export code; stop and resume in all modes; large-screen support | Runs on several real phones, including an older one. A save survives a reinstall. Somebody has listened to the sound. Five people new to the game have been watched playing |
| **2. The return loop** | Every run pays and points to the next | Direct first run; Oil; results screen; Lamp Room; the Road; first six chests; step-by-step opening | Automated tests show no broken balance. A first run always affords one upgrade |
| **3. Stranger test** | Learn whether people come back | Basic measurement with its privacy notice; 20 to 50 people who are not friends; then a free browser release on CrazyGames | Most testers start a second run without being asked. In the browser: average play over 13 minutes and day 1 above 8% |
| **4. Reasons to stay** | Fill the first month | The Bellringer; Daily Trial; Endless Night; looks and story pages; Play Games sign-in, cloud save, achievements, two leaderboards | Cloud save works across two phones. Testers finish week-one goals |
| **5. Income** | Add money without harming play | Two rewarded ads; Supporter Pack; consent form; website; store page; all forms | Test ads work, and fail politely offline. A test purchase restores after reinstall. Forms match the build |
| **6. Closed test on Play** | Meet Google's rule honestly | 15 to 20 testers for at least 14 days in a row, using test ads and test purchases; one or two updates from their feedback | Production access granted. Crash rate below Google's [1.09% limit](https://developer.android.com/topic/performance/vitals) [read] |
| **7. Small release** | Check real numbers cheaply | Two to four countries. Optionally $100 to $300 of ads, purely to measure | Day 1 at 25% or more and day 7 at 5% or more, from 500 to 1,000 players |
| **8. Wide release and updates** | Grow only what works | All chosen countries; one short video per ward; then Weekly Ward, Handicaps and a third hero | After 60 days, decide: keep updating, make a Steam version, or reuse the engine |

**Stop rule.** If phase 3 or phase 7 misses its numbers twice after fixes, stop adding content. The first ten minutes, or the idea itself, is then the problem.

**Why a browser release in phase 3?** Our game already is a web page. CrazyGames' [basic launch](https://docs.crazygames.com/resources/basic-launch-metrics/) costs nothing, pays nothing, and shows the game to at least 500 plays over at least 7 days. Its action games average [13 minutes of play and 8.1% day-one return](https://docs.crazygames.com/resources/monetizing-action/) [extract]. Web and Play Store percentages are not comparable. Read the site's rules on AI-assisted games first; we have not.

## 11. Decisions we need from you

| # | Decision | Our recommendation |
|---|---|---|
| 1 | Personal or organisation account? | Personal, unless you already have a registered company |
| 2 | Are you comfortable with your address and phone being public? | If not, arrange a lawful business address, or leave out the EU and UK |
| 3 | Is the name "Wickwarden" final? | Yes, if the search is clean |
| 4 | A new app ID for the store version? | Yes |
| 5 | May we lock modes, wards and levels that are open today? | Yes, with the "nobody gets stuck" rule |
| 6 | Small permanent upgrades, or none? | Small and capped at 1.5 times |
| 7 | Only optional ads at launch? | Yes: two placements, no forced ads |
| 8 | Supporter Pack at $2.99? | Yes, one-time, with no currency for sale |
| 9 | Chests earned only by playing? | Yes |
| 10 | Audience 13 and over? | Yes |
| 11 | First countries? Where do you live? | Two to four, including your own if it suits. Your country also affects tax and Google funding |
| 12 | A free browser test before Google Play? | Yes |
| 13 | Who will be the 15 to 20 testers? | Start the list now |
| 14 | How much can you spend? | $25 is required. Up to $300 for testing in Phase 7 is optional |

**Decisions 1 to 5 unblock Phases 0, 1 and 2.** The rest can wait until Phase 3.

The biggest lesson of the research is about order. Wickwarden already has more bosses than a comparable solo success, so more content is not the first need. The unknown is whether a stranger who loses their first night starts a second one. Build that reason, measure it, and let the answer decide how much of the later plan is worth doing.
