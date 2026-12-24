# Survivor-like market on Android and how a one-person team can launch (research as of 24 December 2026)

*How to read this.* Page fetching was blocked in this session (howtomarketagame.com, steampageanalyzer.com and docs.crazygames.com all failed to resolve), so findings come from about 45 web searches and the extracts they returned, **not from full page reads**. Reddit is closed to the search tool, so there is no r/gamedev or r/androiddev evidence. Re-open any page before quoting it in public. Tags: **[official]** platform or company statement; **[estimate]** third-party tracker model; **[self-reported]** developer's own claim; **[vendor]** marketing-company blog, weak. AppMagic revenue is net of the 30% store fee and leaves out ad revenue, web shops and third-party Android stores in China ([source](https://gamedevreports.substack.com/p/appmagic-mobile-games-monetization)), so AppMagic and Sensor Tower totals should not be mixed. Facts about our own game come from this repo's README, DESIGN.md and PROGRESS.md.

## 1. How big is the genre on mobile, and what state is it in?

### Takeaway
The genre is large, dominated by one publisher (Habby), and shrinking in store revenue in 2026. Players still play these games, but the "new genre" window has closed: a plain survivor clone has no market reason to be noticed.

### Cited Findings
**Leaders**
- Survivor.io (Habby) launched 21 July 2022. AppMagic-based reporting: over $75M from 37M downloads two months in **[estimate, Oct 2022]** — [mobilegamer.biz](https://mobilegamer.biz/two-months-in-survivor-io-passes-75m-from-37m-downloads/)
- Survivor.io was still at about $5M a month three years after launch, with installs past 80M by mid-2025 **[estimate, Sept 2025]** — [Global Games Forum](https://www.globalgamesforum.com/news/how-survivor.io-continues-to-pull-in-5-million-a-month-three-years-later). The same $5M was described as a *new low* in November 2024 — [YouTube analysis](https://www.youtube.com/watch?v=66HippAfTRQ). It is a decline to a plateau, not steady health.
- Lifetime revenue differs by source: about $476M in one search summary of Habby coverage ([Gamigion](https://www.gamigion.com/habby-hits-2b-in-user-spending-and-350m-downloads/)) and "over $500M by mid-2024" in another ([Global Games Forum](https://www.globalgamesforum.com/news/how-survivor.io-continues-to-pull-in-5-million-a-month-three-years-later)). The net/gross basis probably differs.
- Habby in total: more than $2B lifetime user spending and 350M downloads; Survivor.io about 40% and Archero about 22% of lifetime revenue **[estimate]** — [Gamigion](https://www.gamigion.com/habby-hits-2b-in-user-spending-and-350m-downloads/)
- Vampire Survivors mobile (released December 2022, free with optional ads): 3M+ downloads in about a month, 1.68M iOS and 1.47M Google Play, peak near 200k a day, settling to about 60k **[estimate, Jan 2023]** — [mobilegamer.biz](https://mobilegamer.biz/vampire-survivors-mobile-hits-3m-downloads/), [Game World Observer](https://gameworldobserver.com/2023/01/17/vampire-survivors-mobile-3-million-downloads-appmagic). It later passed 5M with installs falling — [WN Hub](https://wnhub.io/news/other/item-1886)
- Brotato (free version) is in the 10M+ install tier on Google Play **[official store tier]** — [Google Play](https://play.google.com/store/apps/details?id=com.brotato.shooting.survivors.action.roguelike&hl=en_US). The paid Android version is estimated at only about 7K downloads and $20K a month **[estimate, 2026]** — [AppstoreSpy](https://appstorespy.com/android-google-play/com.brotato.shooting.survivors.games.paid.android-trends-revenue-statistics-downloads-ratings)
- Magic Survival, the small Korean Android game that inspired Vampire Survivors, has about 9.1M downloads and about 130K in the last 30 days, seven years after its October 2019 listing **[estimate, 2026]** — [AppBrain](https://www.appbrain.com/app/magic-survival/com.vkslrzm.Zombie). Google Play shows the 5M+ tier.

**Trend 2024-2026**
- H1 2026: the mobile "Shoot 'em Up" subgenre (where these games sit) fell $101M year on year. About 80% of the fall is explained by Archero 2, Survivor.io and Archero. RPG as a whole fell $664M, which "fully explains" mobile gaming's H1 2026 revenue decline **[estimate, 2026]** — [Naavik](https://naavik.substack.com/p/h1-2026-mobile-gamings-stability)
- Contrast: roguelike titles as a wider tag *grew* 26.2% in AppMagic's 2025 report (data to 22 Oct 2025) **[estimate]** — [GameDev Reports](https://gamedevreports.substack.com/p/appmagic-mobile-games-monetization)
- Habby's Capybara Go! "failed to sustain its initial momentum and continues to decline" (late 2025) — [AppMagic report via InvestGame](https://investgame.net/wp-content/uploads/2025/11/EN_Monetization_Report_2025.pdf). Conflict on Archero 2: one source calls it Habby's top earner as of January 2026 ([Gamigion](https://www.gamigion.com/habby-hits-2b-in-user-spending-and-350m-downloads/)); Naavik names it as a main cause of the H1 2026 fall. Both can be true.
- Whole market: 2025 mobile game revenue +0.2% and downloads +4.6% — [Pocket Gamer.biz on AppMagic](https://www.pocketgamer.biz/games-revenue-growth-stalls-in-2025-as-strategy-emerges-as-the-fastest-growing-genre). Releases rose about 25% to over 1.4M in 2025 and only about 10% got meaningful attention **[estimate; as summarised by the search tool, may cover apps as well as games]** — [Mobidictum](https://mobidictum.com/year-of-apps-takeover-mobile-market-landscape-in-2026/)

**PC as the leading indicator**
- Steam games tagged Bullet Heaven: 69 released in 2024, 103 in 2025, 329 in 2026 up to 27 September. 13.1% reached 1,000 reviews against 4.2% for all Steam games **[third-party count; reviews are a proxy, not revenue]** — [Steam Page Analyzer](https://www.steampageanalyzer.com/niches/bullet-heaven)
- "People still enjoy playing Bullet Heavens but they don't anticipate them"; "a large portion of the genre looks and feels the same, and the highest fidelity version of it rises to the top"; it is no longer a "quick-win-rapid-release genre" (May 2026) — [How To Market A Game](https://howtomarketagame.com/2026/05/19/2026-state-of-bullet-heavens-how-vital-shell-succeeded/)
- 2024 view: the genre was "in decline", with only Deep Rock Galactic: Survivor a hit in early 2024 — [Game World Observer](https://gameworldobserver.com/?p=25475). Megabonk (3D) then sold over 1M copies in two weeks in autumn 2025 — [PC Gamer via Yahoo](https://tech.yahoo.com/gaming/articles/vampire-survivors-megabonk-makes-megabucks-095706216.html)

**New directions that have shipped**
- Deckbuilder: Vampire Crawlers, PC/console 21 April 2026, mobile 12 October 2026 at $9.99 — [Wikipedia](https://en.wikipedia.org/wiki/Vampire_Crawlers), [REVU](https://www.revu.com.ph/2026/10/vampire-crawlers-android-ios-price/)
- 3D movement: Megabonk (above). Mining and objectives: Deep Rock Galactic: Survivor. Ball-bouncer hybrid: Ball x Pit, about $10M on Steam **[estimate]** — [AppMagic](https://appmagic.rocks/blog/BallxPit-10M-Steam/?hl=en)
- Tower-defence hybrids appear in AppMagic's tags (for example "Galactic Outlaw: Tower Defense") — [AppMagic publisher page](https://appmagic.rocks/publisher/cookapps/1_8315630974564965855). Habby itself moved to tower defence with Wittle Defender, which passed $10M in spending — [Pocket Gamer.biz](https://www.pocketgamer.biz/wittle-defender-hits-10m-in-player-spending)

### Inferences
- The revenue fall is concentrated in one publisher's upgrade-heavy live-service games. It does not prove that players are tired of the 15-minute run itself: Magic Survival still draws about 130K installs a month on almost no change in formula.
- Each recent hit changed one *structural* thing that reads in a few seconds of video (3D, balls, cards, mining). New enemies, skills and art inside the same loop have not been enough.
- Our most marketable difference is already built: the **escort climb** (you only advance while you stay in the ring of a walking hearth) and the **ten one-on-one boss fights**. The standard survival night is the most clone-like part, and it should not lead the store listing.
- The 13.1% Steam hit rate flatters the genre. Tagging is voluntary, big spin-offs are included, and part of the 2026 jump in counts may be new use of a recently official tag.

### Gaps
- No free, current total for survivor-like mobile downloads or revenue. AppMagic and Sensor Tower genre data is paywalled.
- No reliable evidence on extraction or co-op survivor games on mobile.

## 2. What happened to solo and small-team launches, including failures?

### Takeaway
The usual result of a zero-budget solo Android launch is tens to a few hundred installs and almost no money. I found **no** documented solo survivor-like launch on Android with published installs, retention and revenue; the well-known wins came early in the genre, on Steam, or with a studio behind them.

### Cited Findings
**Recent solo mobile launches (mostly not survivors)**
- mobilegamer.biz asked solo developers using AI tools for numbers (autumn 2026) **[self-reported]**: one game had 31 installs and 7 active devices after a month; one had 121 downloads and about $6 (about $4 purchases, $2 ads); one had 650 iOS installs and about 70 on Android in a month; one had about 1,000 downloads and no revenue after $1,500 of AI tool spending; one spent about $500 on Google App campaigns and later showed about 1,600 Google Play installs, revenue not shared — [mobilegamer.biz](https://mobilegamer.biz/are-the-new-wave-of-solo-ai-game-makers-making-any-money-no-not-really/)
- One small developer with two games launched in 2026 reports roughly 90% of installs came from ads and cross-promotion **[self-reported]** — [Conaksoft](https://conaksoft.com/blog/organic-app-downloads-2026)
- A small team (2023) spent $20K on Google Play pre-registration ads: 16,171 pre-registrations became **1,371 installs** (8.5%), about £12.50 per install against a planned £1.06 per pre-registration **[self-reported]** — [Hacker News](https://news.ycombinator.com/item?id=36712564), [Gigazine](https://gigazine.net/gsc_news/en/20230918-google-play-store-pre-registration-campaigns/)
- Long-run solo successes exist but are years-long portfolios: Tinytouchtales, about €121K a year and 1.1M yearly downloads — [Unity](https://unity.com/case-study/tinytouchtales); Turboprop Flight Simulator, 2.8M downloads but only "more than $10,000" on light ads (older) — [Unity forum](https://discussions.unity.com/t/how-my-game-achieved-success-without-promotion/684375)

**Survivor-likes from small teams**
- **Vital Shell**, the most useful comparison (Steam, 7 January 2026, $5.99). Solo developer, part-time beside a full-time job. 17,826 wishlists on launch day, 217 days after the store page opened; Steam Next Fest brought 2,187. Described as "a 20% improvement on the core formula", with a strong PS1-style look built from deliberate style research — [How To Market A Game](https://howtomarketagame.com/2026/05/19/2026-state-of-bullet-heavens-how-vital-shell-succeeded/). About 49.5K copies and $237K gross **[estimate, medium confidence]** — [Raijin](https://raijin.gg/app/3741860/Vital_Shell). 1,768 reviews, 96% positive — [Steam Page Analyzer](https://www.steampageanalyzer.com/niches/bullet-heaven)
- **Vampire Survivors** began as a free HTML5 browser game on itch.io on 31 March 2021 and "did not see much engagement" at first — [Wikipedia](https://en.wikipedia.org/wiki/Vampire_Survivors). Art and sound cost about £1,100 **[secondary]** — [Medium](https://medium.com/@donlee_68109/1-100-of-stock-art-2-99-and-27-million-players-the-solo-developer-behind-vampire-survivors-10c591dad66e)
- Its mobile version was rushed out because 1:1 clones "with stolen code, assets, data, progression" appeared everywhere. The developer found no partner willing to do non-predatory monetisation, so it shipped free with opt-in ads that never interrupt play — [Game Developer](https://www.gamedeveloper.com/business/-i-vampire-survivors-i-dev-credits-clones-for-surprise-mobile-release)
- **Cozy Space Survivors** (solo, itch.io then Steam): 2,602 browser plays and 635 downloads on itch.io over the whole of development **[self-reported]** — [Simon Schreibt](https://simonschreibt.de/?p=10395)

**Web portal launches (closest to our technology)**
- **Failure:** Bolt Pit, a 3D arena shooter on CrazyGames from 15 October 2026: 664 plays, 628 players, $0, next-day return under 2% **[self-reported]** — [Medium](https://medium.com/@froessell/my-claude-code-game-got-664-plays-and-earned-0-fewer-than-2-in-100-players-came-back-the-next-day-4997c2e825ec)
- **Success:** Rob a Garden, solo, about 750K plays and about €120 a day by early December 2026, average play time 15.5 minutes. The same developer's first two games made €100 *combined*. The developer credits finding and fixing the points where players quit, and collectible pets that players watch ads for **[self-reported]** — [X](https://x.com/Tschinkel_/status/2128384940475875800), [AIGamer](https://www.aigamer.gg/games/rob-a-garden)

### Inferences
- **Survivorship bias is severe.** Public numbers come from winners or from people writing about a failure. Those with a few hundred installs seldom write. Plan for the ordinary case: **under 1,000 organic installs in the first months and close to zero income.**
- What the successes share: a look or idea readable in seconds; months of visible build-up; free testing on real players; fixing the drop-off points. None relied on simply being listed on Google Play.
- A second or third game often carries the first. The reusable engine and the learning are part of the return.

### Gaps
- No verified install, revenue or retention figures for solo survivor-likes on Android. Reddit could not be searched.

## 3. How much content do comparable games launch with, and are three modes enough?

### Takeaway
Three modes are enough in *variety*, but the game is thin in *reasons to return*: one hero, almost nothing carried between runs, and no daily or endless play. It is ready for a public test and a web release; I would not call it 1.0 on Google Play until a small set of return features is in.

### Cited Findings
| Game (launch) | Content at launch | Source |
|---|---|---|
| Vital Shell 1.0 (Jan 2026, $5.99) | 5 stages, 5 mechs, 5 bosses, 5 mini-bosses, dozens of weapons and abilities, runs of about 20 min; time attack with leaderboards after the final boss | [Steam news](https://store.steampowered.com/news/app/3741860/view/533246044678389984) |
| Halls of Torment early access (May 2023) | 7 characters, 11 abilities, 3 stages, 12+ bosses, 30+ monsters; runs up to 30 min | [GamingOnLinux](https://www.gamingonlinux.com/2023/05/halls-of-torment-is-out-in-early-access-a-great-fusion-of-diablo-and-vampire-survivors/) |
| Halls of Torment 1.0 (Sept 2024) | 6 stages, 11 characters, 25 blessings, 74 abilities and upgrades. Median playtime 12 h, average 20 h | [TGG press release](https://thegg.net/press-releases/the-full-version-of-halls-of-torment-is-coming-to-pc-via-steam-on-september-24th-2024/) |
| Brotato demo (2022) | 2 characters, 4 weapons, 32 items | [Brotato wiki](https://brotato.fandom.com/wiki/Early_Access) |
| Survivor.io (updates 2022-23) | Chapters added in batches of 5 to 10 | [Fan wiki](https://survivorio.fandom.com/wiki/Update_History) |
| Deep Rock Galactic: Survivor mobile (Nov 2025) | Free opening portion, one-time unlock at $9.99 | [Pocket Gamer](https://www.pocketgamer.com/deep-rock-galactic-survivor/out-now/), [VGTimes](https://vgtimes.com/gaming-news/138039-mobile-version-of-deep-rock-galactic-survivor-launches-free-trial-available.html) |

- Typical complaints in weaker survivor-likes: "held back by a lack of meaningful content", no second character or map after five hours ([Grind Survivors reviews](https://steamcommunity.com/app/3816930/positivereviews/?browsefilter=toprated)); most content seen within an hour ([Internet Survivor Survivors, automated summary](https://vaporlens.app/app/4625810/internet_survivor_survivors)); "a bit thin on content" and no updates in seven months ([Genesis Survivors reviews](https://steamcommunity.com/app/3073350/reviews/?browsefilter=toprated)). These are anecdotal.

### Inferences
**Ours against the closest match, Vital Shell**

| | Vital Shell 1.0 | Ours (v3.0.0, from repo docs) |
|---|---|---|
| Places | 5 stages | 3 modes, each with its own world and rules |
| Characters | 5 | **1** (3 starting weapons) |
| Bosses | 5 + 5 mini | **More**: 10 wards, plus 3 in the climb, plus the night's bosses |
| Progress between runs | Unlockable weapons and abilities | Very little (a card redraw, the Kindled Start) |
| Repeat play | Time attack with leaderboards | Personal records and three difficulty levels in two modes |

- **Time to finish (my arithmetic).** One win of everything, including each difficulty level, is about 1.8 hours of winning runs (3 × 12 min + 3 × 15 min + 25 min). Allowing two to four attempts per win, a player sees everything in roughly 4 to 7 hours. That is fair for a free game and well under the 12-hour median of Halls of Torment 1.0.
- **All ten wards are open from the first launch.** That is generous, but it gives away the best "what comes next?" pull in the game. Test opening each ward by beating the one before, with practice after a ward is broken.
- **Suggested bar for a 1.0 release**, by value for effort:
  1. A light permanent unlock track, shared across modes: starting weapons, skills, lantern looks, lore pages. Mostly earned by play, nothing sold as power.
  2. Two more heroes, each changing *how* you play. The design notes already describe a second, the Bellringer.
  3. Endless play after a first win (already in the project's own ideas list).
  4. A daily seeded run (see section 4).
  5. Ward-by-ward unlocking.
- **Do not build a fourth mode before release.** Time is better spent on the first ten minutes and on return features.

### Gaps
- Launch-day chapter count of Survivor.io and launch content of 20 Minutes Till Dawn: not found.
- Our hours-to-finish figure is a calculation; measure it with real testers.

## 4. Which features make players stay or talk?

### Takeaway
Hard evidence for single features is weak. The best-supported ideas are visible long-term progress plus early goals; daily runs and leaderboards are common and cheap for us, but no published data shows how much they lift retention.

### Cited Findings
| Feature | Evidence found | Strength |
|---|---|---|
| Long-term progress and fresh content | Survivor.io's long tail credited to live events and steady content, not only paid installs ([Global Games Forum](https://www.globalgamesforum.com/news/how-survivor.io-continues-to-pull-in-5-million-a-month-three-years-later)). Its design was also criticised as a strong early rush that "eventually halts" ([Naavik](https://naavik.co/deep-dives/survivorio-archeros-footsteps/)); day-30 retention was put at 4% against Archero's 11% **[estimate, 2022]** ([mobilegamer.biz](https://mobilegamer.biz/two-months-in-survivor-io-passes-75m-from-37m-downloads/)) | Medium |
| Achievements | Study of 51,104 players of an online multiplayer game: achievement features matter from the early to advanced phases, social ones mainly at the top ([KAIST, 2017](https://arxiv.org/pdf/1702.08005)). Google's revamped programme requires at least 10 achievements and recommends 40+ **[official]** ([Android Developers](https://developer.android.com/games/guidelines)) | Medium; different genre |
| Collectibles with visible use | "Pets" named as the biggest driver for Rob a Garden ([X](https://x.com/Tschinkel_/status/2128384940475875800)) | One case |
| Daily seeded run | Several small roguelites ship it: one seed worldwide, daily board, limited tries ([Soul Reaper](https://steamcommunity.com/app/4451740), [Rollbound](https://apps.apple.com/us/app/rollbound-a-dice-roguelite/id6820359263)). **No measured effect found** | Weak |
| Leaderboards / time attack | Vital Shell unlocks time attack with leaderboards after the final boss ([Steam news](https://store.steampowered.com/news/app/3741860/view/533246044678389984)). No isolated effect | Weak |
| Co-op | Vampire Survivors mobile offers 1-4 player couch co-op in landscape ([APKMirror](https://www.apkmirror.com/apk/poncle/vampire-survivors/)). No retention data | Weak |
| Story, skins, weekly boss | No feature-level data found | None |

- Benchmarks: median mobile game keeps about 22% on day 1, 3.4-3.9% on day 7 and 0.68-0.79% on day 30 (GameAnalytics 2026 report, 2025 data, through secondary summaries) — [Game Growth Advisor](https://gamegrowthadvisor.com/blog/2026-03-17-mobile-game-kpis-benchmarks-2026/). Top quarter: 28.02% / 7.00% / 1.80% — [GameAnalytics hub](https://www.gameanalytics.com/benchmarks-hub). Android top quarter day 1 is lower, 25-27% — [GameDev Reports, 2025](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks)
- Median session is about 3.1 to 3.5 minutes; top quarter about 5.2 (secondary summary of the same report) — [GameAnalytics report PDF](https://investgame.net/wp-content/uploads/2026/01/2026-01-27-2026-mobile-pc-benchmarks_compressed.pdf)

### Inferences
- **Our runs last 12 to 30 minutes in a market with about 3-minute typical sessions.** Reliable resume after an interruption (the boss mode already saves between wards) and a shorter option matter more than another feature. A 5-minute daily trial, for example three wards in a fixed order, would serve both needs.
- **Daily seeded run is the best-value addition for this codebase.** The simulation is already deterministic and seedable, so everyone can get the same run from the date with no server. Start with a local streak and a shareable result card; add an online board later, since that brings accounts, cheating and privacy duties.
- Skip at launch: co-op (servers, or unproven demand for same-phone play), guilds, weekly live events, large skin shops. One person cannot run them.
- Weekly boss: reuse existing wards with a rule twist on a date-based rotation. Near-zero running cost; benefit unproven.

### Gaps
- No A/B evidence for daily runs, leaderboards, weekly bosses, skins or story in this genre. Our own test groups would be the first real evidence.

## 5. How can a developer with no budget get discovered?

### Takeaway
Google Play will probably not discover a new game by itself. Treat the listing as what *converts* visitors, and bring visitors from short video, browser versions and direct community contact. The Google indie programmes are region-locked, and none is confirmed open to us today.

### Cited Findings
**Store search and listing**
- Claims that 58-65% of Google Play installs begin in search come from marketing blogs without a findable primary source **[vendor]** — [Digital Applied](https://www.digitalapplied.com/blog/app-store-optimization-aso-statistics-2026-data). Another secondary article says Google's March 2026 blog credits editorial discovery with about a third of game installs; I looked for that post and could not confirm the figure.
- Median paid-to-organic install ratio in games rose from 2.07 to 3.33 between January 2024 and January 2026 (Adjust, quoted second-hand) — [Conaksoft](https://conaksoft.com/blog/organic-app-downloads-2026). A dataset of 92 apps found the median app got 83% of installs organically, also quoted there; these are apps, not games.

**Google programmes and featuring**

| Programme | Status found (Dec 2026) | Use to us |
|---|---|---|
| Indie Games Fund, Africa | $1M, 10 studios, $50K-$200K each. Closed 31 July 2026. Sub-Saharan Africa, launched game required — [Android Developers Blog](https://android-developers.googleblog.com/2026/07/Indie-Games-Fund-Africa.html) | Only if based there; watch for a repeat |
| Indie Games Fund, Latin America | 2025 round: 10 studios, $2M total, $150K-$200K each, equity-free — [Google](https://blog.google/products-and-platforms/platforms/google-play/indie-games-fund-latin-america-2025/). No 2026 round found | Only if based there |
| Indie Games Accelerator | Still described on Google's own page ([How Google Play Works](https://google.play/howplayworks/)); **no 2025 or 2026 intake found** | Unclear; check directly |
| Indie Games Festival | Nothing recent found | Assume inactive |
| Play Games "Level Up" (revamped) | Enrolment opened in Play Console 1 September 2026. Minimum 10 achievements, reward offers, launch on Android no later than other comparable platforms — [Android Developers](https://developer.android.com/games/guidelines). Linked to lower service fees — [mobilegamer.biz](https://mobilegamer.biz/devs-must-add-googles-ai-achievements-and-cloud-tech-to-get-lower-play-store-fees/) | Later. Only matters once there is income |

- I found nothing stating that Level Up gives editorial featuring.

**Pre-registration**
- Google's best case: about 50% of Nexon's pre-registrations became installs, and a reward raised that conversion by 20% (2019, big MMORPG) — [Nexon case study](https://google.play/business/case-studies/nexon/). Small-team case: 8.5% (section 2).
- The game must launch within 90 days of opening pre-registration — [Apptenium](https://apptenium.com/guides/google-play-pre-registration)

**Short video**
- Survivor.io's launch is widely credited to TikTok, but that was a paid campaign by a large publisher: crowds of zombies, meme headlines, fail scenes and lose-upgrade-win stories — [mobilegamer.biz](https://mobilegamer.biz/tiktok-drives-habbys-survivor-io-past-15m-iap-revenue-12m-downloads/), [Lancaric](https://lancaric.me/survivor-io-global-launch-ua-case-study/)
- View-to-install figures come only from agencies. Two examples: 37.7M views to 105,900 installs (0.28%) — [The Viral App](https://theviralapp.com/blog/how-to-scale-mobile-apps-2026-tiktok-ugc-playbook/); 312,000 installs from 47 paid creators in 14 days at $1.60 each — [Growthunders](https://www.growthunders.com/blog/mobile-gaming-ua-influencer-marketing-when-youtube-beats-tiktok-and-when-it-doesnt) **[vendor]**

**itch.io and browser demos**
- On itch.io, 37% of page viewers play a browser game against 6% who download one. A 70th-percentile game gets about 13,000 views (survey, May 2025) — [How To Market A Game](https://howtomarketagame.com/2025/05/12/benchmark-itch-io-traffic/). No data found on web players moving to a phone app.

**Soft launch size**
- Rules of thumb conflict: 2,000-5,000 bought installs per round against 50-100 players in low-cost markets — [Game Tactics](https://www.gametactics.io/blog/how-to-soft-launch-a-mobile-game), [ASOHack](https://asohack.com/blog/mobile-app-soft-launch-playbook) **[vendor]**. The Philippines is cheap and useful for bugs and first-time experience, but disputed for retention and monetisation reads — [IndieTower](https://indietower.com/guides/best-countries-to-soft-launch-a-mobile-game)
- Day-7 retention for Android RPGs: about 5.84% in India against 10.10% in the US **[vendor-relayed]** — [Playio](https://blog.playio.co/tier-1-countries-mobile-game-ua). Compare a country with itself.

### Inferences
- **Sample sizes that mean something (95% range, standard formula):** day-1 retention of 25% with 200 players is accurate to ±6 points, with 500 players ±4; day-7 retention of 5% needs about 1,000 players for ±1.4 points and 2,000 for ±1. Under 200 players, watch recordings and drop-off points, not percentages.
- **Organic video arithmetic:** at the agency rate of about 0.28%, 100,000 views gives about 280 installs, and organic results may be lower. Worth doing because it is free and shows which mode catches the eye, but not a growth plan alone.
- **What to film:** boss phase changes, the walking hearth nearly going out, before-and-after evolutions. Make one short per ward (ten ready-made episodes), plus "every sprite and sound in this game is code, and it is under 1 MB" for developer communities.
- **Listing keywords.** Use what people type: *survivor, roguelike, offline, bullet heaven, boss rush, one hand*. "Survivor.io" and "Vampire Survivors" must stay out of the listing (other companies' names). Test the first screenshot with a boss or the hearth. Exact keyword volumes were not available.
- **Pre-registration:** turn it on for free, but do not pay for it and do not count on it.
- Asking for reviews or posting in communities works only with a playable link; a browser build removes the install barrier.

### Gaps
- No confirmed official figure for Google Play search versus browse installs.
- No primary data from a developer on organic TikTok, Shorts or Reddit views turning into game installs.
- Eligibility for the funds depends on where the owner lives, which was not given.

## 6. What do installs cost, and can paid ads make sense?

### Takeaway
Paid growth does not make sense at launch: likely ad income per player is far below the cost of an install in rich countries. A one-off $100 to $500 in cheap countries can make sense as *paid testing*, not as marketing.

### Cited Findings
- Android medians in the US, UK, Germany, Japan and Korea (2026): hyper-casual about $0.42, casual/puzzle $1.80, mid-core strategy/simulation $3.90, RPG $5.10 **[vendor]** — [FoxData](https://foxdata.com/en/blogs/mobile-game-ua-in-2026-why-cpi-is-rising-and-what-smart-studios-do-differently/)
- Idle RPG on Android in top markets: $2.00-$5.00; casual Android in India about $0.08 **[vendor]** — [Playio](https://blog.playio.co/mobile-game-cpi-benchmarks-2026). Shooters about $7.47, platforms mixed (Liftoff, relayed) — [The Social Outline](https://thesocialoutline.com/blog/mobile-app-cpi-benchmarks-2026)
- Average game CPI on Android in the US: $3.25 (2025, relayed) — [GameDev Reports](https://gamedevreports.substack.com/p/weekly-gaming-reports-recap-december-32f)
- **Sources conflict widely:** one lists Android casual at $0.14 — [Mistplay](https://business.mistplay.com/resources/user-acquisition-cost)
- One real small-budget case: about $500 on Google App campaigns, later about 1,600 Play installs, so at best about $0.31 each if all came from ads **[self-reported; country and retention unknown]** — [mobilegamer.biz](https://mobilegamer.biz/are-the-new-wave-of-solo-ai-game-makers-making-any-money-no-not-really/)
- Google's campaigns are commonly said to need a budget of about 50 times the target cost per install (daily or total, sources differ) **[vendor]** — [KlientBoost](https://www.klientboost.com/google/google-app-campaigns/)

### Inferences
- **Break-even sketch (assumed inputs, not data):** if a player watches 5 rewarded ads in their lifetime at $10 per 1,000 views, that player earns $0.05. That covers no price above except the $0.08 India figure nearly, and India's ad rates are also far lower. Paid ads cannot pay back until real data shows lifetime value above install cost.
- Reasonable use: once organic testers stop finding obvious problems, spend $100-$300 in one or two cheap countries to buy several hundred players, solely to measure day 1, day 7 and where the first run is abandoned. Stop there.

### Gaps
- No published install cost specific to survivor-likes on Android in 2025-2026, and no trustworthy India or Philippines figure for this genre.

## 7. Which other platforms suit a web-technology game?

### Takeaway
Web portals are the best early fit: our build is already a browser game, portrait, tiny and offline. They give free real players and a hard quality signal. Steam is the better place for *paid* income but needs a landscape, desktop-quality version; iOS can wait.

### Cited Findings
| | Terms | Requirements that matter |
|---|---|---|
| **CrazyGames** | Two stages. *Basic Launch*: no ads, no income, no SDK needed. *Full Launch*: invitation based on results, with ad revenue share ([docs](https://docs.crazygames.com/requirements/intro/)). General share not published; its 2026 GameMaker jam gave developers 60% of ads and 70% of purchases ([jam guide](https://crazygames.indiehero.io/cggmwj-jg/)). Exclusivity optional, two months for +50% ([Tech Insider](https://tech-insider.org/crazygames-vs-poki-vs-coolmath-games-2026/); a developer who signed it says the same on [X](https://x.com/Tschinkel_/status/2128384940475875800)) | First download 50 MB or less, 20 MB or less for the mobile home page ([docs](https://docs.crazygames.com/requirements/technical/)) |
| **Poki** | 50/50 on players Poki brings, 100% on players you bring ([Poki](https://sdk.poki.com/), [Cinevva guide](https://app.cinevva.com/guides/publish-game-poki)). **Web-exclusive**, but Steam and app stores stay allowed ([Poki](https://sdk.poki.com/deals)). A 5-year default term is reported second-hand ([Playgama](https://playgama.com/blog/business-faqs/should-i-go-exclusive-with-one-web/)) | Curated. First download under 8 MB; must work in portrait; no external requests or outgoing links; 30 FPS minimum, 60 target ([Poki requirements](https://developers.poki.com/guide/requirements-quality)) |
| **Steam** | $100 per game, returned after $1,000 of earnings ([Manalens](https://manalens.dev/blog/html5-web-game-on-steam)) | Desktop wrapper (Electron); no ad-based model (same source, second-hand) |
| **iOS** | Not researched in depth | Rejection risk for thin wrappers (4.2) and saturated categories unless "unique, high-quality" (4.3) ([Apple forum](https://developer.apple.com/forums/thread/773504), [Capgo](https://capgo.app/blog/how-to-pass-app-store-review-2026/)). Code bundled inside the app is treated better than a remote site |

- CrazyGames Basic Launch ends after at least 7 days *and* 500 plays. Since 23 November 2026 it scores play time, day-1 retention, conversion and click-through. Strong games often reach 10-15% day-1 retention **[official]** — [docs](https://docs.crazygames.com/resources/basic-launch-metrics/)
- CrazyGames averages: action games about 13 minutes of play and 8.1% day-1 retention; platform average 6.7% **[official]** — [docs](https://docs.crazygames.com/resources/monetizing-action/)
- Income range on Poki: a non-viral but successful game makes about €1,000-€15,000 a month; top developers $50K to $1M a year **[company statements about successful games only]** — [The Game Business](https://www.thegamebusiness.com/p/where-now-for-mass-effect-plus-ken), [Poki award release](https://www.prnewswire.com/news-releases/poki-wins-best-in-business-at-dutch-game-awards-302633566.html). At the low end, one developer reported about €1.20 per 1,000 CrazyGames plays (games from around 2018) — [DonislawDev](https://donislawdev.com/earnings-and-statistics-from-my-8-games-android-ios-webgl/)
- Poki reports 100M monthly players — [same release](https://www.prnewswire.com/news-releases/poki-wins-best-in-business-at-dutch-game-awards-302633566.html)
- Web technology is no barrier on Steam: Vampire Survivors shipped there while still on the Phaser HTML5 framework ([DEV](https://dev.to/wlz/why-vampire-survivors-started-on-phaser-and-javascript-the-web-stack-behind-bullet-heaven-and-a4o)); The Curious Expedition (two people, Electron) sold over 130,000 units by 2018 ([Hacker News](https://news.ycombinator.com/item?id=17080985))

### Inferences
- **CrazyGames Basic Launch is the cheapest honest test available:** no exclusivity, no cost, 500+ strangers, and a published yardstick. Target: average play time above 13 minutes and day-1 retention above 8%; 10% or more is strong.
- **Order matters.** Poki wants web exclusivity, so an open web release elsewhere first may weaken or complicate a Poki deal. Decide before going live: either pitch Poki first, or accept CrazyGames as the web home. My recommendation is CrazyGames first, because it needs no acceptance pitch and answers the quality question fastest.
- Our build should pass Poki's size, portrait and no-external-request rules easily. A keyboard/mouse mode and a wide-screen layout are the likely work for desktop players.
- Steam only after proof of interest: open a page early to collect wishlists (Vital Shell took 217 days), and price around $5.

### Gaps
- CrazyGames' standard revenue share and Poki's exact contract length are not confirmed from primary pages.
- Both portals publish material about AI-assisted games; I did not read the rules. **Check before submitting.**

## 8. Is a very small download an advantage?

### Takeaway
Yes, but a small one. It removes a reason not to install and is a real asset on the web; it will not by itself bring players.

### Cited Findings
- Google (2017): each extra 6 MB went with about a 1% fall in install conversion for apps under 100 MB; removing 10 MB went with about +2.5% in emerging markets, less in Japan and the US **[official, correlation, nine years old]** — [Google Play on Medium](https://medium.com/googleplaydev/shrinking-apks-growing-installs-5d3fcba23ce2)
- Counter-evidence: one developer cut 42 MB, measured about 170,000 store visitors, and conversion moved -0.38% (relative), so no gain (2018) — [Medium](https://medium.com/@martinmazanec/shrinked-app-size-by-42mb-was-it-worth-it-ac34f76b14c7)
- Storage still matters: 73% of smartphone owners in an 18-country survey including India and Brazil delete rarely used apps, partly for lack of space (2026) — [Kaspersky](https://www.kaspersky.co.za/about/press-releases/people-take-more-care-of-their-smartphones-than-their-pcs-kasperskys-latest-survey-shows)
- On the web, Poki says players tend to leave when loading passes 10 seconds and asks for a first download under 8 MB **[official]** — [Poki](https://developers.poki.com/guide/requirements-quality)

### Inferences
- By Google's old rule, a 1 MB game against a typical 100 MB rival might convert about 15% better. The single real test found nothing, so do not plan on it.
- Best uses: "Under 1 MB. Plays offline. No account." in the listing, near-instant start on portals, and a developer-community story. It suits India, Indonesia and Brazil, where storage and data are tighter but ad income per player is lower.
- Keep the advantage in view when adding libraries: advertising and analytics kits will probably make the app several times bigger. "Under 5 MB" would still be remarkable.

### Gaps
- No study newer than 2018 on game size against install conversion, and none on whether "offline" or "small" sells a game.

## 9. Overall: can this game stand out, and how should it be launched?

### Takeaway
It can stand out **if it is sold as the boss-and-escort lamplighter game, not as another survivor**, and if strangers prove they come back. Expect modest numbers. Spend on testing before spending on growth, and let set thresholds decide whether to continue.

### Cited Findings
- The nearest success, Vital Shell, was made part-time by one person with a content size close to ours, a very distinct look and seven months of public build-up — [How To Market A Game](https://howtomarketagame.com/2026/05/19/2026-state-of-bullet-heavens-how-vital-shell-succeeded/), [Steam news](https://store.steampowered.com/news/app/3741860/view/533246044678389984)
- The nearest browser success came from fixing drop-off points and then adding ads carefully; the same developer's first two games failed — [X](https://x.com/Tschinkel_/status/2128384940475875800)
- The ordinary solo mobile result is tens to hundreds of installs — [mobilegamer.biz](https://mobilegamer.biz/are-the-new-wave-of-solo-ai-game-makers-making-any-money-no-not-really/)

### Inferences
**Suggested sequence, with gates (thresholds are my judgement, anchored on the benchmarks above)**

| Step | Do | Go on if |
|---|---|---|
| 1. Return features | Unlock track, two heroes, endless, daily seeded run, ward-by-ward opening; anonymous measurement of where runs end | Everything resumes after interruption |
| 2. Private test | 20-50 people who are not friends, screen recordings | Most finish a first run and start a second without being asked |
| 3. Browser test | CrazyGames Basic Launch (or a Poki pitch, not both blindly) | Average play over 13 min and day-1 over 8% |
| 4. Google Play soft launch | One or two countries, 500-1,000 players, at most $100-$300 | Day-1 at 25% or more, day-7 at 5% or more |
| 5. Build-up | Store page, free pre-registration, one short video per ward for 8-10 weeks | One video theme clearly beats the others; use it for the store art |
| 6. Worldwide release | Free, opt-in rewarded ads, one-time purchase | Decide after 60 days: update, port to Steam, or reuse the engine |

- If step 3 or 4 fails twice after fixes, stop adding content. The first ten minutes or the core idea is the problem.
- **Lead with:** (1) Rimepass escort, (2) Ten Wards bosses, (3) offline, one thumb, under 1 MB, no forced ads. "Fair monetisation" is a real talking point in this genre (see Vampire Survivors, section 2), but it has to stay true.

**Extra ideas, ranked for one person**

| Idea | Effort | Why |
|---|---|---|
| Daily seeded run with share card | Low | Engine is already deterministic; no server |
| Endless night | Low | Already planned; expected in the genre |
| Weekly ward with a rule twist | Low | Reuses ten finished bosses |
| Two or three heroes | Medium | Biggest content gap against peers |
| Lantern looks as rewards | Medium | Cheap with code-drawn art; suits rewarded ads |
| Short story told ward by ward | Medium | Uses the original character; benefit unproven |
| Online leaderboard | Medium | Brings privacy and cheating work; after launch |
| Tower-defence or deckbuilding mode | High | Where the market is moving, but better as the *next* game on this engine |
| Co-op | High | Skip |

### Gaps
- Nothing here can predict our own retention. Steps 2 to 4 exist to replace these outside benchmarks with our own data.
- Google Play account, testing and policy rules, ads and monetisation set-up are outside this note's scope.
