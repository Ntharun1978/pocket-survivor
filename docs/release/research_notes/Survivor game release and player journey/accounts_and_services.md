# Login, cloud save, leaderboards, analytics, crash reporting, remote config and notifications

Research date: 24 December 2026.

**How to read the sources.** Pages on `developer.android.com` were opened and read in full. This session's network blocked `firebase.google.com`, `support.google.com`, `play.google.com`, `gameanalytics.com`, regulator sites and most other hosts. Findings from those hosts come from search-result extracts and are marked **[S]** (search extract, page not opened). Re-check every [S] item before it becomes a legal or cost commitment. Items marked **[repo]** were read from the project's own files.

**Recommended set (inference, reasons in each section)**

| Need | Launch choice | Cost | New duty created |
|---|---|---|---|
| Identity | Guest play from first tap; Play Games Services (PGS) v2 silent sign-in on top. No own accounts, no Firebase Auth | 0 | Data safety form; no own account system to delete |
| Save safety | Native file mirror + Android Auto Backup rules | 0 | Mention in privacy policy |
| Cloud save | PGS Saved Games (one slot) | 0 | Conflict screen; Data safety entry |
| Leaderboards, achievements | PGS, 10+ achievements, 2-4 boards with score caps | 0 | None beyond the above |
| Crashes | Android vitals in Play Console first; Crashlytics only if JavaScript errors need remote reports | 0 | None for vitals |
| Analytics | One tool only. Firebase Analytics if AdMob is used; else GameAnalytics. Off until consent where required | 0 | Consent, policy, Data safety |
| Remote config | Not at launch, or Firebase Remote Config if Firebase is already in | 0 below 100,000 fetches/day | Small |
| Notifications | None at launch; later local-only | 0 | Android 13+ permission |
| Firestore, own server, Play Integrity, push | Do not add | n/a | n/a |

---

## 1. How do successful mobile action games handle login, and does forced login hurt?

### Takeaway
The pattern supported by Google's own guidance and by publisher help pages is: play as guest at once, sign in silently, ask to protect progress after a first win. I found **no published measurement** that forced login costs a mobile game a given percentage of players. The case against it rests on platform guidance and logic, not on a number.

### Cited Findings
- PGS v2 platform sign-in is "silent and automatic" and needs no manual sign-in button. — [Android Developers, platform authentication](https://developer.android.com/games/pgs/platform-authentication)
- Google documents guest mode as a supported flow: the player starts on a local guest account, and choosing "Save Progress" turns it into a permanent account. — [Android Developers, platform authentication](https://developer.android.com/games/pgs/platform-authentication)
- Google names three good moments to ask for a Play Games profile: after the tutorial, at a rewarded moment (win, rare item, milestone), or at the start of the second session. It should come before significant progress in achievements and leaderboards. — [Android Developers, platform authentication](https://developer.android.com/games/pgs/platform-authentication)
- Publisher help pages say guest progress is tied to one device and recommend linking to Google, Facebook or Apple. **[S]** — [Miniclip support](https://support.miniclip.com/hc/en-us/articles/30428892127889)
- Linking can itself go wrong: an EA forum case describes progress left on the old guest account after linking. **[S]** — [EA Forums](https://forums.ea.com/discussions/plants-vs-zombies-3-technical-issues-en/logging-in-and-switching-device/12933948)
- One publisher warns the player, on sign-in to an account with an older save, that current progress will be replaced. **[S]** — [Idle Outpost help](https://appquantum.helpshift.com/hc/en/18-idle-outpost/faq/640-how-to-restore-your-lost-account/)
- Apple bars forced registration ahead of features that do not need an account (Guideline 5.1.1(v), reported in a forum thread). Not a Play rule, but relevant to a later iOS version. **[S]** — [Apple Developer Forums](https://developer.apple.com/forums/thread/724336)
- A vendor blog argues forced sign-up hurts free-to-play games. It is opinion and gives no retention data. **[S]** — [Descope](https://www.descope.com/blog/post/gaming-auth)

### Inferences
- An offline game has nothing that needs an account on first launch, so a login wall adds cost and no benefit.
- Suggested flow: launch → play at once → silent PGS sign-in in the background → after the first level clear, one card "Protect your progress" for players not signed in → a permanent row in Settings. Ask at most twice.
- A small one-time reward for linking (cosmetic or soft currency) is reasonable, but it should also go to players who were signed in silently, so nobody is punished for automatic sign-in.

### Gaps
- No controlled test or postmortem found on forced login versus guest in mobile games. Two searches (one extended) returned only patents, vendor posts and e-commerce data.
- No reliable source found on whether the leading survivor-style games reward linking, or how much they give. Check by installing them.

---

## 2. Google Play Games Services v2 in 2026

### Takeaway
PGS v2 is current, free for saved data, and gives silent identity, cloud save, achievements and leaderboards with no server. It is a native SDK, so a WebView game reaches it through a small Java bridge. The Level Up programme on top of it is voluntary and is heavy work for this project; do not target it at launch.

### Cited Findings

**Status and deprecation**
- Use the v2 library `com.google.android.gms:play-services-games-v2`. The old v1 API was removed in `play-services-games:25.0.0`. — [Migration guide](https://developer.android.com/games/pgs/android/migrate-to-v2)
- Google says PGS is a platform layer and "must not" be the game's primary system for in-game accounts, progress or inventory. — [Platform authentication](https://developer.android.com/games/pgs/platform-authentication)
- **Conflict inside Google's own docs:** the quality checklist *requires* progress backup keyed to the PGS ID and accepts PGS saved games as the solution. — [Quality checklist, 1.4](https://developer.android.com/games/pgs/quality). The Level Up page also recommends the Saved Games API to developers with no cloud save. — [Level Up guidelines](https://developer.android.com/games/guidelines)

**Sign-in behaviour**
- By default, a player without a Play Games profile sees a "create profile" prompt at launch. A manifest flag, `com.google.android.gms.games.SUPPRESS_GAME_PROFILE_CREATION`, stops it (library 21.0.0 or later). The game must then call `signIn()` at a good moment. — [Android sign-in guide](https://developer.android.com/games/pgs/android/android-signin)
- Google still wants the SDK initialised on every cold start, never hidden behind a Settings menu. — [Android sign-in guide](https://developer.android.com/games/pgs/android/android-signin)

**Saved Games**
- 3 MB per save and 800 KB per cover image; no charge for saved data; works offline and syncs later. — [Saved Games](https://developer.android.com/games/pgs/savedgames)
- The API has an "open → write → commit" cycle and reports conflicts with both versions. — [Android saved games guide](https://developer.android.com/games/pgs/android/saved-games)
- If a guest links to an account that already has cloud progress, do not overwrite silently. Google recommends showing both saves and letting the player choose. — [Saved Games, guest account](https://developer.android.com/games/pgs/savedgames)
- The checklist requires a cover image, description and timestamp on each save, and advises saving once every few minutes at most. — [Quality checklist, sections 5-6](https://developer.android.com/games/pgs/quality)

**Achievements, leaderboards, stats**
- Achievements: at least 10 visible, at least 4 reachable by everyone within an hour, unique names, descriptions and 512 x 512 icons. 40+ is the best-practice level. Avoid more than one in the first 5 minutes. — [Quality checklist, section 2](https://developer.android.com/games/pgs/quality)
- Up to 70 leaderboards; daily, weekly and all-time versions are created automatically. — [Leaderboards](https://developer.android.com/games/pgs/leaderboards)
- Game Stats is the newer events-style feature. It wants per-run values (for example one `run_completed` event), not lifetime totals, with a maximum of 50 stats. — [Game Stats](https://developer.android.com/games/pgs/gamestats)

**Level Up programme (voluntary)**
- Developers can enrol from 1 September 2026. Not joining does not reduce benefits from other programmes. — [Level Up guidelines](https://developer.android.com/games/guidelines)
- Quests, leagues and streaks are restricted to enrolled titles. — [PGS overview](https://developer.android.com/games/pgs/overview)
- The lower-fee "rate card" is available from 30 September 2026 at the earliest in the US, UK, EEA and Australia, and only to games that meet all guidelines. **[S]** — [Google Play Level Up page](https://play.google.com/console/about/levelup)
- Requirements include (all from [Level Up guidelines](https://developer.android.com/games/guidelines)):
  - PGS v2 at startup, Sidekick overlay, 10+ achievements, at least 5 repeating Game Stats plus a progression stat;
  - at least 2 single-use Play reward offers (30 September 2026) and 1 repeatable offer (1 March 2027);
  - cloud save with a conflict policy (guest-only games are exempt);
  - full-screen play at 3:4, 10:16 and 9:21 in portrait, and support for resizing and folding;
  - distribution on Play Games for PC and full keyboard, mouse and controller play;
  - 60 fps option on reference devices, crash rate under 1%, ANR rate under 2%;
  - Vulkan, or ANGLE switched on by a manifest line, for engines other than recent Unity/Unreal;
  - Play memory limits, effective February 2027.
- Games made mainly for under-13s are exempt from the PGS parts. — [Level Up guidelines](https://developer.android.com/games/guidelines)
- **Date conflict:** Google's Q1 2026 newsletter gave July 2026 (Sidekick, achievements) and November 2026 (cloud save). **[S]** — [Games quarterly Q1 2026](https://developer.android.com/newsletter/games-quarterly/2026/content/quarter1). The current guidelines page replaces this with the September 2026 enrolment model; use the current page.

**Setup steps** (from [Console setup](https://developer.android.com/games/pgs/console/setup) and [Publishing](https://developer.android.com/games/pgs/console/publish))
1. Create the Play Console app, then a PGS project under Grow users → Play Games Services → Setup and management → Configuration.
2. Set up the OAuth consent screen. The scopes `games` and `games_lite` need no app verification. Publish the screen, or the public cannot sign in.
3. Create an Android OAuth client with the package name and the **Play App Signing SHA-1**, plus a second one for the debug or upload key. Using only the local key works on the bench and fails in Play builds.
4. Enable Saved Games; create achievements and leaderboards; add yourself and the test tracks as testers.
5. Publish the PGS project at least 2 hours before the game goes live.

### Inferences
- **Yes, a WebView game can use it.** All calls go through Java. The game already exposes `AndroidBridge` with `haptic`, `exitApp` and `shellVersion` [repo], so the same class can gain, for example:
  - JS → Java: `pgsState()`, `pgsSignIn()`, `cloudSave(json, summary, playedMs)`, `cloudLoad(requestId)`, `unlock(id)`, `submitScore(boardId, value)`, `showBoards()`, `showAchievements()`.
  - Java → JS (results arrive later): `evaluateJavascript("window.__wwNative(requestId, payload)")`, matching the existing `__wwPause` style.
  - Keep a web stub so the game still runs in a browser and in tests.
- **The build must change first.** `android/build.sh` calls aapt2, javac and d8 directly with no Gradle or Maven [repo]. PGS, Firebase and ads are AAR libraries with their own manifests, resources and dependencies, so moving to a Gradle project is a prerequisite for almost everything in this report.
- The manifest currently declares no permissions [repo]. Expect network permissions to arrive with these SDKs, so "fully offline, no permissions" statements must be revised.
- Level Up gaps today: the activity sets `resizeableActivity="false"` and is touch-first [repo]; there is no PC, controller or reward-offer support. Treat Level Up as a later project. The cheap parts (10+ achievements, 4 within the first hour) should be done at launch anyway.
- Set the suppress flag, so new players do not meet a Google profile prompt before the first run, then call `signIn()` after the first clear.

### Gaps
- No separate human review of a PGS project is described; the Console lists missing items before publishing. I could not confirm this in Play Console Help.
- The Level Up fee percentages were not visible in search extracts.
- No official Google page discusses PGS inside a WebView. The bridge approach is engineering inference from the native API plus the existing bridge.

---

## 3. Firebase costs at 1,000 / 10,000 / 100,000 monthly players, and lighter options

### Takeaway
Analytics, Crashlytics and Cloud Messaging are free at all three sizes. Remote Config became a metered product on 1 September 2026 but stays free at our scale. The two services that could produce a bill, Auth and Firestore, are not needed if PGS holds identity and saves.

### Cited Findings
- Analytics, App Check, Cloud Messaging, Crashlytics, In-App Messaging, Performance Monitoring and A/B Testing are no-cost products. **[S]** — [Firebase pricing](https://firebase.google.com/pricing)
- The free Spark plan may be used in production if only no-cost products are used. **[S]** — [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)
- Remote Config from 1 September 2026: 100,000 fetches/day free; on the paid plan $0.06 per 10,000 fetches up to 10 million/day, then $0.01 per 10,000. On the free plan, the first breach starts a 30-day grace period, then extra requests are throttled. **[S]** — [Remote Config pricing](https://firebase.google.com/docs/remote-config/pricing)
- Versions of that page disagree on when billing starts for projects that already used Remote Config (1 December 2026 or 1 February 2027). This does not affect a new project. **[S]** — [Remote Config pricing](https://firebase.google.com/docs/remote-config/pricing)
- Firestore free quota: 1 GiB stored, 10 GiB/month egress, 50,000 reads/day, 20,000 writes/day. **[S]** — [Firebase pricing](https://firebase.google.com/pricing)
- Auth via Identity Platform: first 49,999 monthly users free, then $0.0055 each to 99,999. Anonymous sign-in is in this tier. **[S]** — [Identity Platform pricing](https://cloud.google.com/identity-platform/pricing)
- GameAnalytics says its free plan has no monthly-user limit. Its Indie plan with Pro features is $99/month, for studios up to 100,000 monthly users. **[S]** — [GameAnalytics pricing](https://gameanalytics.com/pricing), [Indie Program](https://gameanalytics.com/indie-program). An older post on its own site describes a 2-million-user free limit and looks outdated. **[S]** — [GameAnalytics blog](https://gameanalytics.com/?p=21648)
- Android vitals in Play Console reports crash rates and stack traces. Crossing 1.09% of daily users with a visible crash (8% on one device model) reduces discoverability. — [Vitals, crashes](https://developer.android.com/google/play/vitals/crash)
- Google advises against setting analytics/ad storage to "denied" by default in the Android manifest, because that permanently resets analytics data for that install. It recommends keeping collection off until consent is known. **[S]** — [Analytics Help 13802165](https://support.google.com/analytics/answer/13802165). Some consent-tool vendors recommend the opposite. **[S]** — [Usercentrics](https://usercentrics.com/docs/apps/features/google-consent-mode2/)

### Inferences
Cost table. My assumptions, not sourced: 20% of monthly players are active daily, 2 config fetches per active player per day, and, if Firestore were used, 5 writes and 2 reads per active player per day.

| Service | 1,000 monthly | 10,000 monthly | 100,000 monthly |
|---|---|---|---|
| PGS saves, boards, achievements | $0 | $0 | $0 |
| Analytics, Crashlytics, Messaging, vitals | $0 | $0 | $0 |
| Remote Config | 400 fetches/day, $0 | 4,000/day, $0 | 40,000/day, $0 |
| Firestore saves (not recommended) | 1,000 writes/day, $0 | 10,000/day, $0 | 100,000/day: five times the free write quota, needs the paid plan |
| Auth, every player anonymous (not recommended) | $0 | $0 | up to about $275/month (50,000 x $0.0055) |

- Remote Config reaches its free limit at about 50,000 daily players under these assumptions.
- **Crash reports: vitals first.** It needs no SDK and no new consent work on our side. Its weakness here is that the game logic is JavaScript: a script error does not crash the Java process, so vitals will not show it. Cheap fix: catch `window.onerror` and `unhandledrejection`, keep the last 20 errors on the device, and add them to a "Send report" email. If blind spots remain, forward those errors to Crashlytics as non-fatal reports.
- **Pick one analytics tool.** If AdMob is chosen, Firebase Analytics fits because both are Google and share consent signals. If there are no Google ads, GameAnalytics gives game reports with less setup. Running both doubles the disclosures.
- Call analytics from Java via the bridge, `logEvent(name, json)`, with an allow-list of names. Do not load a web analytics script inside the game page.
- Remote Config is worth adding only when there is something to tune live, such as ad frequency or an event switch. Always ship defaults in the game so it works offline.

### Gaps
- Firestore unit prices beyond the free quota were not confirmed, so no dollar figure is given.
- Analytics limits (number of event names, parameters, retention) were not confirmed.
- GameAnalytics consent and children's settings were not found.

---

## 4. How reliable is WebView localStorage for saves?

### Takeaway
It is acceptable as a working copy and unsafe as the only copy. Keep a native file as the real save, let Android back it up, and add PGS cloud save on top. Fix the page origin **before** public release, because changing it later hides every existing save.

### Cited Findings
- Auto Backup covers files from `getFilesDir()` and `getDir()`, shared preferences and databases by default. It excludes cache and no-backup folders. — [Auto Backup](https://developer.android.com/identity/data/autobackup)
- Limits: 25 MB per app, only the latest copy kept, free, and end-to-end encrypted on Android 9+ with a screen lock. — [Auto Backup](https://developer.android.com/identity/data/autobackup)
- It runs only if the user has backup on, 24 hours have passed, the device is idle and on Wi-Fi. A device "might never back up". — [Auto Backup](https://developer.android.com/identity/data/autobackup)
- Restore happens on install, before first launch. Going over 25 MB stops cloud backup. — [Auto Backup](https://developer.android.com/identity/data/autobackup)
- One `<include>` rule switches off all default includes. Android 12+ uses `dataExtractionRules`; Android 11 and lower uses `fullBackupContent`; both files are needed. — [Auto Backup](https://developer.android.com/identity/data/autobackup)
- Google recommends against loading the game from `file:///android_asset/` and says such pages have an opaque origin. `WebViewAssetLoader` (an `https://appassets.androidplatform.net` address) is the recommended replacement. — [Load in-app content](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)
- Developers report lost final writes when an app is killed right after saving. An old Android 5 WebView bug of this kind is said to have been fixed quickly. Weak, dated evidence. **[S]** — [Device-Bugs issue 64](https://github.com/scottjehl/Device-Bugs/issues/64)

### Inferences
- **Current state [repo]:** the game loads `file:///android_asset/www/index.html`, `allowBackup` is true, there are no backup rules, and the save is one JSON record under one key. So a backup of the WebView folder probably already happens, but nobody has tested a restore.

| Event | localStorage only | + native file | + Auto Backup | + PGS cloud |
|---|---|---|---|---|
| App killed just after a save | small risk | safe | safe | safe |
| Page origin changed in an update | **save appears lost** | safe | safe | safe |
| User taps "Clear data" | lost | lost | restored only on reinstall | safe |
| Uninstall, reinstall | lost unless backed up | lost | usually safe | safe |
| New phone | lost unless backed up | lost | usually safe | safe |
| Not signed in, backup off | lost | lost | lost | lost → export code |

- Design to build:
  1. On each save, write localStorage and call `saveMirror(json)`. Java writes a temporary file, syncs it, renames it, and keeps the previous version as a second file.
  2. On start, Java gives the page the native copy before the menu loads; the copy with the higher save counter wins.
  3. Add backup rules that include only the save folder, so a stale WebView database cannot fight the native file.
  4. Move to `WebViewAssetLoader` before launch. Java copies the old value across once for existing testers.
  5. Push to PGS after a run ends or a purchase of an upgrade, at most every few minutes, and on pause.
  6. Offer "Export / import save code" in Settings: about a day of work and the only rescue for players without Google sign-in.
- Conflict rule: merge what only grows (levels cleared, unlocks, best scores) by taking the union or maximum. For currency, take the whole wallet from one save, never the sum. If the two saves differ much, show both with level, play time and date, and let the player choose.
- Add to the save: schema version, save counter, play time, last write time, random install ID.

### Gaps
- No official statement found on whether WebView evicts localStorage under storage pressure, or that `app_webview` data restores cleanly across WebView versions. Test on a device with backup, uninstall, reinstall.
- No source confirms the loss of saves on origin change for `WebViewAssetLoader` specifically; it follows from storage being separated by origin.

---

## 5. What to measure from first launch

### Takeaway
About 15 events answer every launch question: does the tutorial work, where do players die, does the next unlock pull them back, do ads harm play. Use Google's standard names where they exist.

### Cited Findings
- Google's recommended game events include `tutorial_begin`, `tutorial_complete`, `level_start`, `level_end`, `level_up`, `post_score`, `unlock_achievement`, `earn_virtual_currency` and `spend_virtual_currency`; sending them fills the ready-made games reports. **[S]** — [GA4 recommended events](https://support.google.com/analytics/answer/9267735)
- Google suggests using the two tutorial events together as a funnel. **[S]** — [GA4 event reference](https://developers.google.com/analytics/devguides/collection/ga4/reference/recommended-events)
- PGS Game Stats uses the same shape: one event per finished run with properties such as score, coins and duration. — [Game Stats](https://developer.android.com/games/pgs/gamestats)

### Inferences
Suggested list (the names not cited above are my proposals):

| Event | When | Key properties |
|---|---|---|
| `tutorial_begin` / `tutorial_step` / `tutorial_complete` | first run | step number, seconds |
| `level_start` | run begins | mode, level, difficulty, hero, attempt number |
| `level_end` | run ends | result (win, death, quit), seconds, kills, player level, revives, coins |
| `player_death` | death | killer type, seconds, level |
| `boss_result` | boss ends | boss, result, seconds |
| `perk_pick` | upgrade chosen | perk, choices shown, slot (sample to limit volume) |
| `unlock_item` | new weapon, hero, mode | item, source |
| `upgrade_buy` or `spend_virtual_currency` | permanent upgrade | item, level, price |
| `earn_virtual_currency` | end of run total only | amount, source |
| `ad_offer` / `ad_start` / `ad_reward` / `ad_fail` | each ad step | placement, reason |
| `signin_prompt` / `signin_result` | account card | source, result |
| `cloud_conflict` | conflict shown | choice |
| `notif_prompt` / `notif_result` | permission | source, result |
| `perf_sample` | end of run | average fps, slowest 1%, device class |
| `js_error` | script error | short hash, version |

- First four charts to build: launch → first run → first death or win → second run; day-1/7/30 return; win rate by level; rewarded-ad use per run.
- Properties common to all events: app version, install week, days since install, total runs. No names, no free text, no advertising ID unless ads consent exists.
- The game works offline, so queue events on the device with a size limit (for example 500).

### Gaps
- `ad_impression` naming and automatic ad events were not confirmed in this session.

---

## 6. Consent and privacy duties

*Not legal advice. A one-person developer should have the final privacy policy and age settings checked.*

### Takeaway
Each added SDK adds duties. PGS + backup + vitals creates little. Analytics and ads create consent work in the EEA, UK and Switzerland, and children are the largest risk: India defines a child as under 18. The safest route is a stated audience of 13+ (or older), no profile building, consent before analytics and ads where required, and no own accounts.

### Cited Findings

**Google Play account deletion**
- If an app lets users create an account, it must offer deletion inside the app **and** through a web link, delete the associated data, and declare both in the Data safety form. **[S]** — [Play Console Help 13327111](https://support.google.com/googleplay/android-developer/answer/13327111)
- An "app account" is a unique identity that the developer provides as a user-facing feature. Accounts created and used only offline are out of scope, but retention should still be explained. **[S]** — [Play Console Help 13327111](https://support.google.com/googleplay/android-developer/answer/13327111)
- PGS data can be deleted by the player through their Play Games profile or Google Account. — [PGS data disclosure](https://developer.android.com/games/pgs/data-collection)

**What PGS collects (for the Data safety form)**
- Automatically: gamer identity, SDK analytics and diagnostics. Depending on use: achievements, scores, saved games and screenshots, gameplay data. Encrypted in transit. — [PGS data disclosure](https://developer.android.com/games/pgs/data-collection)

**EEA, UK, Switzerland**
- Personalised AdMob ads need a Google-certified consent tool using the TCF standard: EEA and UK since 16 January 2024, Switzerland since 31 July 2024. Without it, traffic may only get non-personalised or limited ads. **[S]** — [AdMob Help 13554116](https://support.google.com/admob/answer/13554116)
- UK: since 5 February 2026 there is a "statistical purposes" exception to consent for storage and access. The regulator's final guidance (29 April 2026) keeps it narrow: the only purpose must be understanding how your own service is used, with a clear notice and a simple free way to object. **[S]** — [Osborne Clarke](https://marketinglaw.osborneclarke.com/advertising-regulation/new-exceptions-explained-in-ico-final-guidance-on-storage-and-access-technologies-could-online-advertising-be-next/), [ICO on the Act](https://ico.org.uk/about-the-ico/what-we-do/legislation-we-cover/data-use-and-access-act-2025/the-data-use-and-access-act-2025-what-does-it-mean-for-organisations)
- That exception does not cover analytics providers that use the data for their own purposes or link it with other data. **[S]** — [Hunton](https://www.hunton.com/privacy-and-cybersecurity-law-blog/uk-ico-publishes-guidance-on-storage-and-access-technologies)

**India (DPDP Act 2023, Rules 2025)**
- Rules were notified on 13 or 14 November 2025 (sources differ), with the main duties applying after 18 months, about mid-May 2027. **[S]** — [SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/), [Mondaq](https://www.mondaq.com/india/data-protection/1713500/regulatory-update-notification-of-the-digital-personal-data-protection-rules-2025)
- A child is anyone under 18. Processing needs verifiable parental consent; tracking, behavioural monitoring and targeted ads aimed at children are banned. **[S]** — [DPDP section 9 text](https://dpdpa.com/dpdpa2023/chapter-2/section9.html), [Taxmann](https://www.taxmann.com/post/blog/childrens-data-verifiable-parental-consent-dpdp)
- Penalty ceiling for the child duties: INR 200 crore. **[S]** — [ELP](https://elplaw.in/wp-content/uploads/2025/12/Processing-of-childrens-personal-data-under-the-DPDP-Act-what-does-it-means-for-businesses.pdf)

**United States**
- COPPA covers children under 13 and counts device identifiers as personal information. **[S]** — [16 CFR 312.2](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312/section-312.2)
- The amended rule took effect 23 June 2025 with full compliance due by 22 April 2026. **[S]** — [Federal Register](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule). It adds separate parental consent for giving a child's data to third parties for targeted ads. **[S]** — [Davis Polk](https://www.davispolk.com/insights/client-update/ftc-prioritizes-coppa-enforcement-new-compliance-obligations-take-effect)
- State privacy laws mostly start at 100,000 residents' data (35,000 in Delaware, Montana and, since about July 2026, Connecticut). California also has a revenue test of about $26.6 million. **[S]** — [Cookiebot](https://www.cookiebot.com/us/us-data-privacy-laws/), [Morgan Lewis, July 2026](https://www.morganlewis.com/pubs/2026/07/us-state-consumer-privacy-law-update-notable-changes-across-existing-frameworks), [Foley chart, January 2026](https://www.foley.com/wp-content/uploads/2026/01/U.S.-State-Comprehensive-Consumer-Privacy-Law-Comparison-Chart_V16.pdf)
- **App-store age laws do reach small developers.** Texas SB 2420 applies to developers as well as stores and is enforceable after an appeals court stayed the injunction (sources differ: late May or June 2026) and the Supreme Court allowed enforcement (July 2026). It requires age ratings for the app and each in-app purchase. **[S]** — [SCOTUSblog](https://www.scotusblog.com/2026/07/supreme-court-allows-texas-to-enforce-law-requiring-age-verification-and-parental-consent-on-app/), [MoFo](https://www.mofo.com/resources/insights/251111-texas-targets-app-stores-with-new-accountability-law)
- Google Play already returns age signals for Texas. **California and Brazil become mandatory in January 2027**; Alabama is expected in mid-2027. The developer is responsible for compliance. — [Play regional protections](https://developer.android.com/distribute/age-appropriate-experiences/regional-protections)
- The Play Age Signals API (beta) may be used only for age-appropriate experiences and legal compliance, never for ads or analytics. — [Play Age Signals](https://developer.android.com/google/play/age-signals/overview)

### Inferences

| Service added | Duty it creates |
|---|---|
| Native file, Auto Backup | One paragraph in the privacy policy |
| PGS | Data safety entries, policy text, link to Google's deletion page |
| Android vitals | None on our side beyond the policy mention |
| Crashlytics | Data safety (diagnostics, identifiers), policy; treat as consent-gated in the EEA |
| Analytics SDK | Consent in the EEA; UK safest treated the same, because Google Analytics is a third party; age limits; retention setting |
| AdMob | Certified consent form, Settings row to change the choice, child-directed settings |
| Own accounts (Firebase Auth) | In-app deletion, web deletion page, security duty |

- **Account deletion:** with PGS only, the player uses Google's identity and the game creates no account of its own, so the rule probably does not apply. This is my reading, not a confirmed ruling. Cheap insurance: a "Delete my cloud save and local data" button plus a short web page with the same instructions. Firebase Auth, including anonymous sign-in, makes the position less clear; avoid it.
- **India:** a large share of players may be Indian teenagers. From mid-May 2027, tracking a known under-18 for ads is prohibited. Plan now for a mode with non-personalised ads and minimal analytics, and consider making it the default for everyone in India.
- **Audience setting:** do not tick under-13 groups in Play Console, and avoid child-directed store art. A cartoon style can still draw attention, so keep the "treat as child" ad settings ready.
- US state privacy laws will not apply at 1,000 or 10,000 players and may near thresholds at 100,000. The Texas age law applies from the first Texan player.
- Suggested first-launch order: play first; collect nothing optional; after the first run show the regional consent form; then start analytics and ads according to the answer. "Reject" must be as easy as "Accept", and gameplay must be the same.

### Gaps
- EU regulator text on SDK consent (EDPB Guidelines 2/2023) was not retrieved; EEA consent for analytics is stated from general understanding of ePrivacy law, not from a source read here.
- What exactly a small game must *do* with Texas, California or Brazil age signals was not confirmed; the detail sits in [Play Console Help 16569691](https://support.google.com/googleplay/android-developer/answer/16569691), which was blocked. **Action before launch**, given the January 2027 dates.
- Whether India gives small developers or startups relief from the child rules is unconfirmed.
- Texas's general privacy law small-business treatment was not confirmed.
- Status of the Utah and Louisiana app-store laws was not found; they do not appear in Google's regional table.

---

## 7. Cheating and tampering for an offline game with leaderboards

### Takeaway
Without a server, cheating can be reduced and cannot be prevented. Use the free PGS protections plus sanity checks, and give no rewards of value for rank.

### Cited Findings
- PGS leaderboard tamper protection hides suspected fake scores and is on by default for new Android leaderboards. — [Leaderboards](https://developer.android.com/games/pgs/leaderboards)
- Each leaderboard can have lower and upper score limits; `Players.hide` removes a cheater from all boards. — [Leaderboards](https://developer.android.com/games/pgs/leaderboards)
- A score can carry a small tag that the developer can use to help confirm it is valid. — [Quality checklist, 3.5](https://developer.android.com/games/pgs/quality)
- Game Stats lets you set limits per second, per hour or per run; Play excludes players who exceed them from competitive features. — [Game Stats](https://developer.android.com/games/pgs/gamestats)
- Play Integrity is designed for a backend server that receives the verdict and decides. Default quota is 10,000 requests/day. — [Play Integrity](https://developer.android.com/google/play/integrity/overview)
- Google warns that a player ID read on the device can be tampered with; only a server call is trustworthy. — [Android sign-in guide](https://developer.android.com/games/pgs/android/android-signin)

### Inferences
- Do: score caps worked out from the best possible run; tamper protection on; submit at run end only; reject impossible runs locally (kills per second, time, damage); tag scores with version, level, hero and duration; use the monotonic clock for daily rewards; turn off WebView debugging in release builds.
- Do lightly: a checksum on the save file. It stops casual editing only, because the key ships inside the app. On mismatch, load the backup copy; never wipe the save.
- Do not: root detection, code hiding, Play Integrity without a server, or bans.
- Save editing harms only the cheater in a single-player game. It becomes a money problem only if currency is sold; then purchases need separate checks.
- Prefer weekly boards per level or for a daily challenge: they reset by themselves, so one fake score does not last.

### Gaps
- No data found on how effective PGS tamper protection is, or how it treats a WebView game.

---

## 8. Notifications

### Takeaway
Ship without them. If added later, use local reminders with no push service, and ask only after the player has seen a reason to say yes. Two notification types at most.

### Cited Findings
- On Android 13+, notifications are off by default for new installs; the app must request `POST_NOTIFICATIONS`. — [Notification permission](https://developer.android.com/develop/ui/views/notifications/notification-permission)
- Google advises letting users get to know the app first, asking from a user action, or waiting until the third or fourth launch. — [Notification permission](https://developer.android.com/develop/ui/views/notifications/notification-permission)
- Batch reports that average Android opt-in fell from 85% to 67% in one year (all industries, 2025 benchmark). **[S]** — [Batch](https://batch.com/blog/case-studies/benchmark-notifications-push-crm-mobile)
- Pushwoosh's study of 16 million+ devices found that games lost the most push subscribers after Android 13, though games still opt in more on Android 13 than on iOS. **[S]** — [Pushwoosh](https://www.pushwoosh.com/blog/android-13-opt-in-rates-research)
- Cloud Messaging is a no-cost Firebase product. **[S]** — [Firebase pricing](https://firebase.google.com/pricing)

### Inferences

| | Local | Push |
|---|---|---|
| Server or Firebase | no | yes |
| Device token to disclose | no | yes |
| Works offline | yes | no |
| Can announce news | only what shipped in the app | yes |
| Fits this game | daily challenge ready, chest ready | only if live events exist |

- Good moment: the player taps "Remind me" on a daily challenge or a timed chest. That is a user action with a clear benefit, as Google recommends. Never on first launch, never together with the consent form or the sign-in card.
- Limits: one per day at most, daytime only, stop after three ignored in a row, separate channels, switch in Settings.
- Technical: use inexact alarms or WorkManager, so no exact-alarm permission is needed.

### Gaps
- No controlled evidence found on opt-in rate by prompt timing. The timing advice is Google guidance, not measured data.
- Game-specific opt-in percentages exist in the Pushwoosh and Airship reports, which could not be opened.

---

## 9. Wiring order for this project

### Takeaway
The Gradle move and the save fix come first; every other service depends on them.

### Cited Findings
- Current shell: `minSdk` 26, `targetSdk` 36, no permissions, no Gradle, APK about 0.84 MB, bridge with three methods, save as one JSON record in localStorage. **[repo]** `/home/user/pocket-survivor/android/AndroidManifest.xml`, `/home/user/pocket-survivor/android/build.sh`, `/home/user/pocket-survivor/android/src/com/wickwarden/game/MainActivity.java`, `/home/user/pocket-survivor/game/src/save.ts`
- The bundled keystore is described in the build script as a throwaway, deliberately public test key, so it must not become the release or upload key. **[repo]** `/home/user/pocket-survivor/android/build.sh`

### Inferences
1. **Foundation (before any public build):** Gradle project and app bundle; private upload key; final package name; `WebViewAssetLoader`; native save mirror; backup rules; restore test on a real device.
2. **Launch set:** PGS sign-in, one cloud slot with conflict screen, 12-20 achievements (4 within an hour), 2-4 leaderboards with caps; export code; delete-data button; privacy policy page; local JavaScript error log.
3. **With ads:** AdMob, consent form, one analytics tool with the 15 events.
4. **Only if numbers justify it:** Remote Config, Crashlytics, local reminders.
5. **Later project:** Level Up (resizing, controller and PC support, Game Stats, reward offers, ANGLE).

### Gaps
- App size after adding these SDKs was not measured.
- The owner must personally do: Play Console identity checks, OAuth consent screen, signing keys, legal review, and the audience and Data safety declarations.
