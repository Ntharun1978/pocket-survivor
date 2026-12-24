# Onboarding, retention and reward design evidence for a one-thumb survivor game

**How to read these notes (24 December 2026).** Opening full pages was blocked by the session's network policy, so every finding below comes from search-engine extracts of the linked page, not from reading the whole document. Check any figure marked "secondary" or "verify" before publishing it.

Evidence labels:
- **[Strong]**: large controlled experiment or peer-reviewed study
- **[Moderate]**: large vendor dataset, or a peer-reviewed study in a neighbouring field
- **[Weak]**: teardown, blog, survey, player guide or single anecdote
- **[Official]**: regulator, platform or ratings-body rule. Where the link is a law firm or news site, it is a report of that rule.

Vendor bias: GameAnalytics, Adjust, AppsFlyer, Pushwoosh, Batch, Airship and Netcore all sell analytics, attribution or messaging. Their data is useful, but their framing favours "measure more, message more". Their samples are their own customers, not all games.

## 1. What are the current retention, session length and sessions-per-day benchmarks, and what counts as good?

### Takeaway
In the largest open dataset (GameAnalytics, 2025 data) the median mobile game keeps about 22% of players on day 1, 4% on day 7 and under 1% on day 30. The top 10% keep about 40%, 12% and 4%. No trustworthy 2025-2026 benchmark exists for survivor or roguelite games on Android. The best genre anchor is Survivor.io at roughly 44% / 15% / 4% two months after its 2022 launch.

### Cited Findings

**All-games retention**

| Source and data period | Level | D1 | D7 | D30 (or D28) |
|---|---|---|---|---|
| GameAnalytics 2026 report (2025 data) [Moderate] | Median | ~22% | ~4% | ~0.7% |
| Same | Top 10% | ~40% | ~12% | ~4% |
| GameAnalytics Benchmarks Hub (year not shown in extract) [Moderate] | P25 / P50 / P75 / P95 | not captured | not captured | 0.38 / 0.80 / 1.80 / 6.63% |
| GameAnalytics 2025 report (2024 data) [Moderate] | Median D7; 75th percentile D28 | - | 3.42-3.94% | below 3% |
| Adjust (2025 data) [Moderate] | Average, gaming apps | 27% | 13% (secondary) | 5% (secondary) |

- Rows 1-2 — [GameAnalytics retention benchmarks 2026, PDF mirror](https://investgame.net/wp-content/uploads/2026/01/2026-01-20-Mobile_retention_benchmarks_2026.pdf). The medians are matched by [Gamigion's summary](https://www.gamigion.com/2026-mobile-pc-gaming-benchmarks-report-by-gameanalytics/) (D1 ~22% and falling versus 2024; D7 just under 4%).
- Row 3 — [GameAnalytics Benchmarks Hub](https://www.gameanalytics.com/benchmarks-hub)
- Row 4 (11,600 games, 9 regions) — [GameDev Reports summary](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks)
- Row 5, D1 27% — [Adjust, Gaming app insights 2026](https://www.adjust.com/blog/gaming-app-insights-2026/). The D7 and D30 figures come from a [secondary blog](https://voxbooster.com/blog/mobile-game-retention-rate-statistics-2026) citing Adjust; verify.
- D1, D7 and D30 all declined again in 2025 — [GameDev Reports on GameAnalytics 2026](https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game) (sponsored post)
- **Android runs lower than iOS.** Top-quartile D1 was 25-27% on Android against 31-33% on iOS (2025 edition, 2024 data) — [2025 GameAnalytics report](https://investgame.net/wp-content/uploads/2025/02/2025-GameAnalytics-Mobile-Gaming-Benchmarks.pdf)
- **Genre splits are missing.** The 2026 GameAnalytics edition reportedly says genre benchmarks are unavailable while categories are reworked — [Innovecs](https://www.innovecsgames.com/blog/mobile-game-retention-benchmarks/) (secondary)

**Genre anchors**
- Survivor.io two months after launch (2022): D1 44%, D7 15%, D30 4%. Archero: D1 49%, D7 23%, D30 11%. data.ai estimates via Naavik [Moderate, old] — [Mobilegamer.biz](https://mobilegamer.biz/two-months-in-survivor-io-passes-75m-from-37m-downloads/)
- Naavik's explanation: the games "have so few progression tracks that they are both grindy and unrewarding" [Weak, expert opinion] — [Naavik](https://naavik.co/deep-dives/survivorio-archeros-footsteps/)
- Low D30 did not prevent commercial success: Survivor.io's lifetime net revenue was put at $464.5m (AppMagic estimate, date not captured) — [Game World Observer](https://gameworldobserver.com/?p=27709)

**Session length and frequency**
- 2026 GameAnalytics report (2025 data): median session 3.1-3.5 minutes — [GameAnalytics 2026](https://www.gameanalytics.com/reports/2026-mobile-pc-gaming-benchmarks). Top 25% about 5.2 minutes, top 10% about 8, top 1% about 22 — [GameDev Reports](https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game)
- **Conflict:** the 2025 edition gave a median of 5-6 minutes and 8-9 minutes for the top 25% — [GameDev Reports](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks). The method may have changed. Do not present the two editions as a trend.
- Sessions per day (2024 data): average 4 across all games, 6-7 for midcore — [same source](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks)
- Adjust: action games had 8% of installs but 17.1% of sessions in 2025, with "average session length" of 43.8 minutes (45.15 the year before) — [GameDev Reports on Adjust 2026](https://gamedevreports.substack.com/p/adjust-gaming-app-insights-report). This cannot be compared with the GameAnalytics minutes; the definition was not visible.

### Inferences
- **Suggested targets for organic Android players (my judgement, not a published standard):**

| | Fix before promoting | Healthy | Excellent |
|---|---|---|---|
| D1 | under 22% | 27-35% | 40%+ |
| D7 | under 4% | 6-10% | 12%+ |
| D30 | under 1% | 2-3% | 4%+ |
| Sessions per day | under 2 | 3-4 | 6+ |

- Judge yourself on Android figures. A 27% D1 is around top-quartile on Android but would look ordinary against iOS.
- A survivor run is usually longer than the median mobile session. That favours time per player but raises the cost of starting. A short mode and safe pause/resume matter.
- **Small samples mislead.** With 500 installs, a measured D7 of 4% has a 95% range of about 2.3-5.7%. Detecting a D1 change from 25% to 28% needs roughly 3,400 players per variant (standard two-proportion formula, 80% power). A solo developer should fix large funnel leaks and not run many small A/B tests.

### Gaps
- No reliable 2025-2026 Android benchmark for survivor, roguelite or hybrid-casual action games. Third-party genre tables conflict, and some trace back to 2022 AppsFlyer data.
- AppsFlyer's [Q3 2026 gaming benchmark page](https://www.appsflyer.com/blog/measurement-analytics/gaming-app-market-benchmarks-q3/) can be filtered by genre and country for D1/D7. It could not be opened and is worth a manual check.
- No regional split captured (for example India versus the US).

## 2. First-time user experience: how fast to fun, which tutorials work, when to show menus, shops, ads, login and notification prompts?

### Takeaway
The best evidence says simple, discoverable games gain little from tutorials. A one-thumb auto-attack game should start in play with one or two contextual hints. Google's rules support never blocking play on sign-in, and asking for notifications in context. Exact timings for shops and first ads rest on practice, not published experiments.

### Cited Findings

**Tutorials**
- [Strong] A controlled study of eight tutorial designs in three games with over 45,000 players. Tutorials raised play time by up to 29% in the most complex game, but did not significantly improve engagement in the two simpler ones. The authors say tutorial investment may not be justified where mechanics can be found by experimenting — [Andersen et al., CHI 2012](https://grail.cs.washington.edu/projects/game-abtesting/chi2012/). These were 2012 browser/PC games, not mobile.
- [Weak] Allowing a skip, with later access to the information, is said to raise D1 by about 4-11% relative. The underlying test was not found — [StatFacts](https://statfacts.net/insight/tutorial-skip-option-games_en)
- [Weak] "Tutorial finishers reach 25% D30 versus 8% for skippers" is correlation only, because motivated players finish tutorials — [RNF Technologies](https://www.rnftechnologies.com/blog/level-designing-mobile-game-development)

**Early menus**
- [Weak, teardown] In Habby's games the first system to open is a passive character upgrade after the first run, and it is the only one open at that point. Equipment and other features come later, over multiple days, not in a single 20-minute tutorial — [Matej Lancaric](https://lancaric.me/hybrid-casual-sssnaker-habby-post-idfa-ua/)

**Login**
- [Official] Google's checklist: try automatic sign-in at launch. If the player declines, still let them play, do not prompt again, and offer a sign-in button — [Play Games Services checklist](https://developer.android.com/games/pgs/v1/quality) and [sign-in guide](https://developer.android.com/games/pgs/v1/android/signin). These are v1 pages; follow the [current v2 sign-in guide](https://developer.android.com/games/pgs/signin) when building.

**Notifications**
- [Official] On Android 13+ a new install's notifications are off until the user grants permission. Apps targeting 13+ control when the dialog appears and are encouraged to explain why. Google's sample launches it from a user-tapped "Enable Notifications" button. Swiping the dialog away leaves the state unchanged, so you can ask again — [Android Developers](https://developer.android.com/develop/ui/views/notifications/notification-permission)
- [Moderate, conflicting] Android opt-in: action games 74.68%, hypercasual 69.03% (2025), but click rate only 0.82% for action games — [Pushwoosh](https://www.pushwoosh.com/blog/increase-push-notifications-opt-in/). Batch reports the Android average falling from 85% to 67% in a year — [Batch 2025](https://batch.com/ressources/etudes/benchmark-notifications-push-crm-mobile). Airship's 2025 Android median is 53.3% (exact source page not captured; verify).

**Ads**
- [Official] Google Play aims to prevent unexpected full-screen interstitials, typically when the user has chosen to do something else. Ads at natural breaks, such as the end of a level, are acceptable — [Better Ads Experiences FAQ](https://support.google.com/googleplay/android-developer/answer/12271244)
- [Official] Full-screen interstitials that cannot be closed after 15 seconds are not allowed — [Google Play Ads policy](https://support.google.com/googleplay/android-developer/answer/9857753)

### Inferences
Recommended first session (design judgement built on the above):

| Moment | Show | Do not show |
|---|---|---|
| 0-10 s after loading | Straight into a run, with one "drag to move" hint | Login, shop, mode menu, notification dialog |
| 10-60 s | Auto-attack kills, first level-up and first card choice | Text pages |
| By 2-4 min | First elite or mini-boss and first chest | Any ad |
| End of run 1, win or lose | Results, coins, and enough for **one** permanent upgrade | More than one new button |
| Run 2-3 | Goals or milestone track; first optional rewarded ad (revive or double coins) | Interstitials |
| After a clear win, or when the player taps "remind me" | Notification request with a one-line reason | Cold system dialog at first launch |
| Day 2 onward, if used at all | Interstitials only on the results screen, with a frequency cap | Ads at level start, during play or on pause |

- Legal consent (privacy and ad consent where required) may have to appear before ads load. Keep it to one screen and separate from tutorial content.
- Sign-in should be sold as "protect your save", after there is a save worth protecting.
- With sub-1% click rates, notifications are a small retention tool. Do not build the plan around them.

### Gaps
- No controlled evidence for a specific "seconds to first fun" threshold.
- No published experiment on first shop or first ad timing for this genre.

## 3. Reward patterns: what evidence exists for each, and what backfires?

### Takeaway
Goal-progress effects (visible progress, head starts) and engagement from intact streaks have good research behind them, mostly outside games. Daily quests help some players and feel like chores to others. Evidence for login calendars, battle passes and comeback rewards is mostly vendor or anecdotal. The clearest backfires are distracting side objectives and broken streaks.

### Cited Findings

| Pattern | Evidence | Strength |
|---|---|---|
| Milestone tracks | Café-card members bought faster as the reward got closer (Kivetz et al. 2006); artificial head-start progress can raise motivation to finish (Nunes and Drèze 2006 car-wash study) — [Goal pursuit overview](https://en.wikipedia.org/wiki/Goal_pursuit) | Moderate: solid field studies, not games |
| Side goals and achievements | A/B tests with over 27,000 players: secondary objectives can harm retention for many. In one game the group who quit early was four times the group who played longer. Objectives that reinforced the main goal avoided the harm — [Andersen et al., FDG 2011](https://grail.cs.washington.edu/projects/game-abtesting/fdg2011) | Strong, older web games |
| Streaks | Seven studies: showing an intact streak raises later engagement compared with showing a broken one, even when past behaviour is identical — [Silverman and Barasch, JCR 2023](https://www.researchgate.net/publication/361658509_On_or_Off_Track_How_Broken_Streaks_Affect_Consumer_Decisions) | Moderate: consumer studies |
| Streak repair | Said to soften the damage. A secondary summary gives continuation of 93% intact, 69% broken, 85% broken but repairable — [blog summary](https://www.growapps.ai/blog/how-streaks-work-as-rewards) (exact page uncertain; one extract of the paper reads the other way; verify) | Weak until verified |
| Daily quests and logins | Players saw them as beneficial, negative, or even an obligation or chore, depending on motivation and background — [Frommel and Mandryk, CHI PLAY 2022](https://research-portal.uu.nl/en/publications/daily-quests-or-daily-pests-the-benefits-and-pitfalls-of-engageme) | Moderate for attitudes; not a retention test |
| Login calendars | One Roblox developer's A/B test found no increase in play time — [Roblox DevForum](https://devforum.roblox.com/t/do-daily-rewards-actually-keep-players-retention/3556728) | Weak, one anecdote |
| Chest presentation | Experiment (N=1,235): richer **audio** significantly increased boxes opened; no other significant audio or visual effects — [Kao study](https://people.csail.mit.edu/dkao/pdf/kao2019tog.pdf) (paper attribution inferred; verify) | Moderate |
| Rare chest rewards | Rarer items produced more arousal and more urge to open again, similar to slot wins; arousal rose before the reveal, during a shake of about 2 seconds — [Larche et al., J. Gambling Studies 2021](https://link.springer.com/article/10.1007/s10899-019-09913-5) | Moderate; also a harm warning |
| Rewards after losing | Survivor.io gives milestone chests for lasting 5, 10 and 15 minutes as well as for clearing — [player guide](https://writerparty.com/party/survivor-io-how-to-get-better-excellent-and-s-grade-supplies-and-equipment/) (which guide is uncertain) — and XP even on failure | Weak: shows use, not effect |
| Easing difficulty | Field experiment in a popular free-to-play mobile game with a randomised holdout: lower difficulty cut short-term purchases but raised engagement, long-term retention and overall monetisation — [Ascarza, Netzer and Runge, IJRM 2025](https://www.evaascarza.com/Ascarza_Netzer_Runge_IJRM25.pdf) | Strong, one game |
| Battle or season pass | A student thesis found no academic papers exploring the link to retention further — [Malmö University](https://mau.diva-portal.org/smash/get/diva2:1774074/FULLTEXT02.pdf). Circulating lifts such as "+95.8% D30" could not be traced to a primary source | Weak; pass buyers are already keener players |
| Comeback rewards | Call of Duty: Mobile used a 5-day returning-player task ladder; no outcome data — [GameRefinery](https://www.gamerefinery.com/four-ways-how-mobile-games-re-engage-lapsed-players/) | Weak |

- Vampire Survivors' creator used slot-machine experience for the chest animation, yet the studio ported the game itself after failing to find a partner willing to avoid aggressive monetisation — [Wikipedia](https://en.wikipedia.org/wiki/Vampire_Survivors), [PC Gamer](https://www.pcgamer.com/vampire-survivors-saved-its-creator-from-working-on-mobile-gambling-games/)

### Inferences
**What to build, in order of value for effort:**
1. **Results screen that always pays.** Coins for time survived, kills and bosses. Show "new best" and the distance to the next unlock. Aim for a loss to pay about 40-70% of a win (judgement).
2. **One milestone track** tied to the main goal (minutes survived, bosses beaten, chapters cleared), starting partly filled. This has the best evidence.
3. **Chests earned only by play.** One short anticipation beat (1-2 s), strong sound, tap to skip, and an "open all" option. Show contents or odds. No near-miss effects.
4. **Three daily quests that match normal play** ("beat 2 bosses"), with a spare day of backlog.
5. **A cumulative login calendar**: 7 claims, not 7 consecutive days. Missing a day pauses it and never resets it.
6. **Achievements that unlock content** (a weapon, a hero), not a long checklist.
7. **Comeback gift** after 7+ days away: a one-time coin gift plus a "here is what you had" screen.
8. **Skip a timed battle pass for version 1.** A permanent, non-expiring reward track gives the same structure without monthly content.

**What backfires:** resetting streaks; daily goals that force unnatural play; several reward pop-ups before the menu; unskippable chest animations; side goals that pull players off survival.

### Gaps
- No peer-reviewed field experiment isolating login rewards, battle passes or comeback gifts in a mobile game was found.
- No controlled study found on paying partial rewards for a loss.

## 4. Feature unlock pacing: how many new things per session, over which days?

### Takeaway
Successful survivor and Archero-style games open one system at a time, gated by chapters cleared, over several days. No experiment was found that gives an ideal number per session. "One new system per session or milestone" is a sensible rule, not a proven one.

### Cited Findings
- [Weak, teardown] After run 1 only a passive upgrade system opens in Habby's games; equipment and more features follow over multiple days — [Lancaric](https://lancaric.me/hybrid-casual-sssnaker-habby-post-idfa-ua/)
- [Weak, player guides; may be outdated] In Survivor.io, Patrol (offline earnings) opens after chapter 1 and Trials after chapter 2. More chapters cleared means better patrol rewards. Permanent "Evolve" upgrades open with account level — [BlueStacks guide](https://www.bluestacks.com/blog/game-guides/survivor-io/sio-beginner-guide-en.html), [WriterParty](https://writerparty.com/party/survivor-io-guide-part-3-even-more-tips-cheats-tricks-and-strategies/) (which guide holds which detail is uncertain)
- [Weak, trade interview] Habby changes the feature pacing of prototypes from other studios to fit its formula — [Mobilegamer.biz](https://mobilegamer.biz/the-design-secrets-powering-habbys-hit-machine/)
- [Strong, indirect] Extra objectives can shorten play for many players, which supports holding side systems back — [Andersen et al. 2011](https://grail.cs.washington.edu/projects/game-abtesting/fdg2011)

### Inferences
Proposed schedule for a game with three modes (gate on achievement, not the clock; days are for an average player):

| When | New system | New content |
|---|---|---|
| Run 1 | None: move, level up, choose cards | First weapons |
| After run 1 | Permanent upgrades (1 affordable) | - |
| Runs 2-3 | Milestone track, first chest | Second hero or weapon |
| End of day 1 | Daily quests | Weapon evolution hint |
| Day 2 | Second mode, after a clear main-mode goal | New stage |
| Days 3-4 | Gear or relics, if included | Third hero |
| Days 5-7 | Third (hardest) mode | Boss reward |
| Days 8-14 | Difficulty tiers | New modifiers |
| Days 15-30 | Endless scores, mastery goals per hero | Final unlocks |

- Show locked modes as silhouettes with a plain condition ("Beat the first boss"). That gives a goal without adding a decision.
- Separate **systems** (new screens and rules: about 6-8 in total, one at a time) from **content** (new weapon, hero or stage: one every 1-3 runs is fine).
- Leave something meaningful to unlock on days 2, 3, 7, 14 and 30, because these are the points where players drift away.

### Gaps
- No dated first-week unlock diary for Survivor.io or a rival was available. Playing and recording two or three competitors for a week would settle this better than more web research.

## 5. How do roguelites give progress after a loss without power creep breaking balance?

### Takeaway
Design consensus favours horizontal unlocks (more options) over vertical ones (bigger numbers), with small capped permanent stats and rising optional difficulty. This is expert and community opinion; no controlled study was found.

### Cited Findings
- [Weak] Horizontal progression adds options and "fuels experimentation instead of power creep"; vertical progression raises raw power — [Entalto Publishing](https://entaltostudios.com/5-essential-tips-to-make-your-roguelite-game-work/) (source page inferred)
- [Weak] A player on their 100th run should have more options than a new player but not be 10x stronger — [StraySpark](https://www.strayspark.studio/blog/building-roguelike-ue5-procedural-progression)
- [Weak] Hades is cited for heavy between-run progression, Enter the Gungeon for unlocks that never directly raise power — [GameRant](https://gamerant.com/roguelite-games-with-best-progression-systems/)
- [Weak] Too few progression tracks also hurts: Naavik blames this for Survivor.io and Archero feeling grindy — [Naavik](https://naavik.co/deep-dives/survivorio-archeros-footsteps/)
- [Strong, one game] Easier difficulty improved long-term retention, so some help for struggling players is worthwhile — [Ascarza et al.](https://www.evaascarza.com/Ascarza_Netzer_Runge_IJRM25.pdf)

### Inferences
- **Cap permanent power.** Aim for a fully upgraded account to be about 1.5-2x as strong as a new one in total, spread over 30 days, with rising costs. Balance the last stage to be winnable with skill at around half of that.
- **Give every loss three kinds of progress:** currency (always), knowledge (what killed you, plus a tip), and a step on an unlock (always visible).
- **Offer power through choice.** New weapons should be sidegrades. Test that no new unlock raises average survival time by more than about 10%.
- **Absorb veteran power with opt-in difficulty tiers** that pay more, not by inflating enemies for everyone.
- **Quiet help after repeated losses:** after 3 losses on the same stage, offer a visible optional boost such as a free revive or a starting level. Being open about it avoids a trust problem.
- **Keep modes separate for balance.** If a mode is a skill test or has a leaderboard, normalise or limit permanent stats there.
- All numbers here are starting points for playtests, not sourced values.

### Gaps
- No GDC talk or developer postmortem on Hades, Dead Cells or Rogue Legacy balance numbers turned up.

## 6. Ethical and legal limits

### Takeaway
The simplest safe position is **no paid randomness at all**: sell fixed items, remove-ads and optional rewarded ads, and keep chests earned by play. That avoids most loot box law. In 2026 the rules widened to engagement design: Europe's PEGI now rates daily-return mechanics, and the EU has proposed letting users switch off streak rewards. Not legal advice.

### Cited Findings

**Loot boxes (paid random items)**

| Place | Position | Source |
|---|---|---|
| Google Play (worldwide) | Odds must be clearly disclosed before, and in close and timely proximity to, a purchase giving random items | [Play Payments policy](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en) |
| Belgium | Regulator's 2018 view: paid loot boxes are gambling, with fines up to €800,000 and up to five years in prison. Weakly enforced: 82 of the 100 top-grossing iPhone games still had them on 28 May 2022 | [Game Developer on Xiao's study](https://www.gamedeveloper.com/business/researcher-claims-belgium-s-loot-box-ban-is-ineffective-), [paper](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=4399644) |
| Netherlands | 2018 regulator ban overturned by the Council of State in March 2022; currently legal, consumer law still applies. Some trackers still wrongly say "banned" | [Promise Legal](https://blog.promise.legal/lootbox-laws-jurisdiction-indie-game-studios/) (source page inferred) |
| Brazil | Law 15.211/2025 Article 20: banned in games aimed at or likely to be accessed by minors, from 17 March 2026. Fines reported up to R$50m per violation. Six games referred to the regulator | [Inside Privacy](https://www.insideprivacy.com/childrens-privacy/brazil-adopts-law-protecting-minors-online/), [games guide](https://www.advogadosesports.com.br/en/eca-digital-games), [PACMap](https://pacmap.dev/regulation/br-eca-digital-2025) |
| Australia | From 22 September 2024, minimum M rating (not recommended under 15; advisory) for games with paid loot boxes | [Futura](https://www.futura.law/media-center/articles/loot-boxes-regulation-2026) (source page inferred) |
| UK | Self-regulation through Ukie's July 2023 principles, not gambling law | [Programming Insider](https://programminginsider.com/loot-boxes-regulation-and-where-the-line-sits-in-2026/) (weak source; verify) |
| US | No federal loot box law as of 2026, but the FTC acts on deception (below) | [Programming Insider](https://programminginsider.com/loot-boxes-regulation-and-where-the-line-sits-in-2026/) |

- US FTC, January 2025: Genshin Impact's publisher agreed to pay $20m, stop selling loot boxes to under-16s without parental consent, and disclose odds and virtual-currency exchange rates — [PC Gamer](https://www.pcgamer.com/games/rpg/ftc-says-genshin-impact-deceived-children-and-orders-its-publisher-to-pay-a-usd20-million-fine-and-stop-selling-loot-boxes-to-kids/). The commission was not unanimous on every count — [Ferguson statement](https://www.ftc.gov/system/files/ftc_gov/pdf/ferguson-cognosphere-concurrence.pdf)

**PEGI (Europe), for games submitted from June 2026** — [Reed Smith](https://www.reedsmith.com/articles/pegi-launches-interactive-risk-categories-overhauls-age-ratings-for-loot-boxes-in-game-spending-and-communication-features/), [RPC](https://www.rpclegal.com/snapshots/consumer/summer-2026/pegi-updates-age-ratings-and-interactive-risk-criteria-for-video-games/)

| Mechanic | Minimum rating |
|---|---|
| Daily quests, login bonuses | 7 |
| Punishing the player for not returning (lost content or progress) | 12 |
| Time-limited purchase offers | 12 |
| Paid random items | 16 by default, can be 18 |

**EU Digital Fairness Act: proposal only, not law**
- Published 11 November 2026; feedback open until 15 January 2027 — [Flux](https://www.fluxdigitalpolicy.com/fluxexplains/eu-presents-its-digital-fairness-act-and-opens-public-consultation). It must still pass Parliament and Council. No application date was found.
- As proposed: odds shown for paid loot boxes and a switch-off for all users (Article 15); users able to turn off streak rewards, autoplay and unprompted notifications where a product is likely to encourage excessive use (Article 17). Commentary also lists rewards that penalise not playing and fear-of-missing-out events — [Lexology / Morrison Foerster](https://www.lexology.com/library/detail.aspx?g=54d6abcb-7d87-4115-ae11-ef2bb7b743f8), [Lexology](https://www.lexology.com/library/detail.aspx?g=56cde56b-6841-4827-b5ca-65f9a8b39165)
- Paid loot boxes and pay-to-win would be barred for minors. An under-18 PEGI rating, or minors making up 25% or more of the audience, could count as evidence a game targets minors — [Lexology on games](https://www.lexology.com/library/detail.aspx?g=b931f837-b4ba-4811-89b3-9c1d16a02ca2)
- For online games, addictive-design rules for minors would sit in a separate proposed KIDS Act. One firm expects daily streaks and login rewards would likely be unavailable to minors — [HCR Law](https://www.hcrlaw.com/news-and-insights/what-the-proposed-eu-digital-fairness-act-means-for-game-development/) (firm inferred from results)
- No general small-business exemption was found.

**Children's data (US)**
- The amended COPPA rule took effect on 23 June 2025, with compliance due by 22 April 2026. It adds biometric and government identifiers to personal information — [Federal Register](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule). The FTC says enforcement is a priority — [Davis Polk](https://www.davispolk.com/index%2Ephp/insights/client-update/ftc-prioritizes-coppa-enforcement-new-compliance-obligations-take-effect)
- Using persistent identifiers under the "internal operations" exception now requires a notice explaining the purposes and safeguards — same Federal Register document

### Inferences
- **Random card choices and chests earned only by playing** are generally outside these rules, which target paid randomness. The line blurs if chests can be bought with currency that is sold for money. Keep paid currency away from anything random, or sell no currency.
- **A chest opened by watching an ad** is a grey area worth avoiding. Let the ad give a fixed, stated reward.
- **Design for "PEGI 7, not 12":** no lost streaks, no expiring offers.
- **Add settings switches** for notifications and daily goals now. They are cheap and match the EU direction.
- **Decide the target age early.** Cartoon art can make a game look child-directed. If children are in the audience, ad and analytics choices change sharply.
- Dark patterns to rule out: fake countdowns, hidden close buttons, guilt text on "No thanks", confusing currency bundles, and ads disguised as game buttons.

### Gaps
- UK Digital Markets, Competition and Consumers Act 2024: no game-specific source found.
- Not confirmed from sources here: whether Brazil's ban reaches earned boxes; how PEGI's new criteria flow into the rating questionnaire used by Google Play; how COPPA treats push notifications for mixed-age games.
- Google Play's Families policy was not researched here.

## 7. Offline single-player without live-ops: what realistically keeps players for 30 days with one person?

### Takeaway
Expect most players to leave whatever you do: the median game keeps under 1% at day 30, and even Survivor.io was estimated at 4%. A one-person team should aim for a rich first week, a finite 30-day unlock path and replayable difficulty, not an imitation of seasonal events.

### Cited Findings
- D30 is ~0.7% at the median and ~4% for the top 10% (2025 data) — [GameAnalytics 2026](https://investgame.net/wp-content/uploads/2026/01/2026-01-20-Mobile_retention_benchmarks_2026.pdf)
- Survivor.io's daily users fell by over 50% from peak despite a large publisher's support [Weak, date not captured] — [Naavik on hybridcasual](https://naavik.co/deep-dives/evolution-of-hybridcasual-deepdive/) (source page inferred)
- Ads can carry real revenue in this genre: Survivor.io was said to add 50-65% of net revenue from ads on top of purchases (2023 estimate; wording ambiguous) [Weak] — [Deconstructor of Fun](https://www.deconstructoroffun.com/blog/2023/4/04/hybridcasual-gamble)
- Vampire Survivors grew piece by piece without a fixed vision, and was self-ported to mobile without aggressive monetisation [Weak as evidence of cause] — [PC Gamer](https://www.pcgamer.com/vampire-survivors-creator-didnt-have-a-vision-when-he-started-making-the-game-that-allowed-him-to-quit-his-job/), [Wikipedia](https://en.wikipedia.org/wiki/Vampire_Survivors)

### Inferences
**Works offline with no server, roughly in order of value for effort:**
1. Achievement-gated heroes, weapons and evolutions: about 30-50 unlocks, front-loaded into week 1
2. Difficulty tiers per stage, which reuse all existing content
3. A daily challenge generated from the date (fixed seed, one odd modifier), with no server needed
4. Three rotating daily quests and a cumulative calendar
5. Capped offline earnings (for example up to 8 hours), as Survivor.io's Patrol does
6. Weekly rotating modifiers built from a fixed list
7. Personal bests and per-hero mastery; Play Games leaderboards as an optional extra
8. A content update every 6-8 weeks, if numbers justify it

**Avoid for version 1:** seasonal pass, clans, live events, real-time multiplayer, server-side economy.

**Three modes are enough for launch.** The evidence points to depth of progression, not mode count, as the genre's weakness (Naavik), and extra objectives can hurt. Work should go into connecting the modes with one shared progression path.

**Clock cheating:** offline daily rewards can be farmed by changing the phone date. In a single-player game, accept it. Block only backward clock changes.

**Measure from day one:** first run started, first level-up, first run finished, second run started, first upgrade bought, each mode unlocked, first rewarded ad, quit point, D1/D7/D30. The step from run 1 to run 2 is the most useful early number. Analytics needs a privacy disclosure and, in some regions, consent.

### Gaps
- No retention data was found for offline, no-live-ops survivor games on mobile, including Vampire Survivors. The 30-day plan is therefore reasoned, not proven.
- No reliable organic-only benchmark for solo-developer games was found; published averages mix in games with paid acquisition.
