# Google Play requirements for a new free game with ads and in-app purchases (individual developer, as of 24 December 2026)

**How to read the confidence marks.**
- **[R]** = I opened and read the official page (all on developer.android.com, most stamped "last updated" Nov–Dec 2026).
- **[S]** = the official page was found by search and I saw only the search tool's extract of it, not the page. This session's network settings block support.google.com, developers.google.com and android-developers.googleblog.com. Re-open these links before relying on exact wording.
- **[C]** = Google's community forum, or a third party. Useful, not a rule.

## 1. What is the ordered, checkable list, with cost and elapsed time?

### Takeaway
The only unavoidable cash cost is US$25. The unavoidable waiting time is the 14-day test with 12 people plus two or three Google reviews, so plan roughly 5–8 weeks from opening the account to being public. The game cannot be uploaded in its present form: it must become an App Bundle signed with a new private key.

### Cited Findings
| # | Step | Official basis | Cost | Elapsed time |
|---|---|---|---|---|
| 1 | Choose personal or organisation account; pay; be 18+ | [Get started with Play Console](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) [S] | US$25 once, not refunded if ID details are invalid | same day |
| 2 | Verify identity (government ID), then a real non-rooted Android 10+ phone, then the public phone number | [Identity](https://support.google.com/googleplay/android-developer/answer/10841920?hl=en) [S]; [Device](https://support.google.com/googleplay/android-developer/answer/14316361?hl=en) [S] | 0 | no official duration found; allow 1–7 days (estimate) |
| 3 | Declare EU/UK trader status (at account creation for new accounts) | [Trader status declaration](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en) [S] | 0 | minutes |
| 4 | Payments profile, bank account, tax forms (needed for purchases) | [Bank account](https://support.google.com/googleplay/android-developer/answer/7161440?hl=en) [S]; [Tax](https://support.google.com/googleplay/android-developer/answer/7163598?hl=en) [S] | 0 | 2–3 days for the test deposit |
| 5 | Fix the final game name and package ID; trademark check | [IP policy](https://support.google.com/googleplay/android-developer/answer/9888072?hl=en) [S] | searches free; a lawyer or filing is optional | 1–2 days |
| 6 | Build an App Bundle (.aab), target API 36+, sign with a new private upload key | [App bundles](https://developer.android.com/guide/app-bundle) [R]; [Target API](https://developer.android.com/google/play/requirements/target-sdk) [R]; [Signing](https://developer.android.com/studio/publish/app-signing) [R] | 0 | build work, no outside wait |
| 7 | Create the app in Play Console (this also registers the package name) | [Play Console registration](https://developer.android.com/developer-verification/guides/google-play-console) [R] | 0 | minutes |
| 8 | Host a privacy policy on a public web page | [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en) [S] | 0 on a free host | hours |
| 9 | Fill in every "App content" declaration (section 5) | [Prepare your app for review](https://support.google.com/googleplay/android-developer/answer/9859455?hl=en) [S] | 0, IARC rating included (no fee was mentioned in anything seen) | 1–2 hours |
| 10 | Store listing: text, icon, feature graphic, phone + foldable screenshots | [Preview assets](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) [S] | 0 | 1–2 days |
| 11 | Internal test (up to 100 testers) | [Testing tracks](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en) [S] | 0 | builds normally available quickly |
| 12 | Closed test: at least 12 testers opted in for 14 days in a row | [Testing requirement](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) [S] | 0 | review of the build, then 14 days minimum |
| 13 | Apply for production access | same page [S] | 0 | usually 7 days or less, sometimes longer |
| 14 | Optional: pre-registration and open test | [Pre-registration](https://support.google.com/googleplay/android-developer/answer/9859047?hl=en) [S] | 0 | up to 90 days maximum per country |
| 15 | Production release and review | [Publish your app](https://support.google.com/googleplay/android-developer/answer/9859751?hl=en) [S] | 0 | up to 7 days, longer in exceptional cases |
| 16 | Later updates by staged rollout | [Staged rollouts](https://support.google.com/googleplay/android-developer/answer/6346149?hl=en) [S] | 0 | you choose the pace |

**Dated deadlines falling around the launch window**
| Date | What changes | Affects this game? |
|---|---|---|
| 31 Aug 2026 (in force) | New apps and updates must target Android 16 / API 36 — [Target API](https://developer.android.com/google/play/requirements/target-sdk) [R] | Already met (targetSdk 36) |
| 31 Aug 2026 (in force) | Play Billing Library 7 no longer accepted for new apps/updates (extension ended 1 Nov 2026); version 8 is accepted until 31 Aug 2027, version 9 until 31 Aug 2028 — [Billing deprecation](https://developer.android.com/google/play/billing/deprecation-faq) [R] | Use version 9 |
| 30 Sep 2026 (in force) | Android developer verification starts in Brazil, Indonesia, Singapore, Thailand; global in 2027 — [Policy timeline](https://developer.android.com/distribute/play-policies) [R] | Yes, handled by creating the app in Play Console |
| 1 Feb 2027 | Existing accounts must have declared trader status (new accounts: at creation) — [Trader status](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en) [S] | Yes |
| 1 Feb 2027 | Updates without 16 KB page support are blocked — [Page sizes](https://developer.android.com/guide/practices/page-sizes) [R] | Only if an added library brings native code |
| 15 Feb 2027 | Memory-use thresholds, and code-shrinking minimums for games over 50 MB of DEX — [Policy timeline](https://developer.android.com/distribute/play-policies) [R] | Memory yes; DEX no (ours is 11 KB) |
| 1 Mar 2027 | Trader's address and phone shown publicly — [Trader status](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en) [S] | Yes if declared a trader |
| Apr 2027 | At least 3 foldable screenshots required for new games and listing updates — [Games large-screen blog](https://developer.android.com/blog/posts/elevating-game-quality-foldables-large-screens-google-play) [R] | Yes; do it now |
| Aug 2027 | Games must meet "Tier 3" large-screen quality to publish or update — same blog [R] | Yes; current manifest fails it |
| Aug 2027 | New and updated apps must target API 37 — [Adaptive standards blog](https://developer.android.com/blog/posts/google-play-adaptive-quality-standards) [R] | Yes |

### Inferences
- Timeline estimate: account and checks about 1 week; recruiting testers 1–2 weeks (can overlap with build work); test 2 weeks; production-access review about 1 week; final review about 1 week. That gives 5–8 weeks. One rejected application adds at least another 2 weeks or so.
- Start steps 1, 2 and tester recruitment first. They are the slow parts and do not depend on the game being finished.
- A launch in Q1 2027 falls between the February and April deadlines, so foldable screenshots should be prepared from the start.

### Gaps
- No official "typical" duration for identity verification was found.
- Free IARC rating through Play Console is long-standing, but I did not see a page stating "no fee" in this session.

## 2. Developer account: fee, verification, account type, public address, tax, 2026 verification rules

### Takeaway
A personal account works and can earn money. The price is privacy and the testing rule: a personal account that is a "trader" shows its address and phone number publicly. An organisation account avoids the 12-tester rule on paper, but needs a registered business and a free D-U-N-S number that can take up to 30 days.

### Cited Findings
- US$25 one-time registration fee; minimum age 18; Google may ask for government ID and a card in the legal name; the fee is not refunded if the information is invalid — [Get started with Play Console](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) [S]
- Personal accounts give legal name, legal address, contact email and phone, developer email; the public developer name may differ from the legal name — [Required information](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en) [S]
- Organisation accounts need a D-U-N-S number; it is free from Dun & Bradstreet and can take up to 30 days — [Required information](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en) [S]
- Both account types have the same functionality and both can monetise — [Choose an account type](https://support.google.com/googleplay/android-developer/answer/13634885?hl=en) [S]
- New personal accounts must prove access to a real, non-rooted phone running Android 10 or later through the Play Console mobile app before an app can go live — [Device verification](https://support.google.com/googleplay/android-developer/answer/14316361?hl=en) [S]
- **Changed in 2026 – trader declaration.** Every active account must declare trader or non-trader status under EEA and UK law by 1 February 2027, wherever its apps are distributed; new accounts declare at creation. Missing it can block updates or remove apps globally — [Trader status declaration](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en) [S]
- A personal-account trader must provide a phone number, and address and phone are publicly displayed from 1 March 2027 — [Trader status declaration](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en) [S]
- Non-traders reportedly show only email and country on the listing — [Choose an account type](https://support.google.com/googleplay/android-developer/answer/13634885?hl=en) [S]. This conflicts with an extract of [Required information](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en) [S] saying legal name, address, email and phone are displayed (the extract does not make clear for whom).
- A community answer says regular ad income is a factor pointing to "trader"; declaring falsely can lead to removal — [Community thread](https://support.google.com/googleplay/android-developer/thread/476863826/confusion-about-trader-status-declaration?hl=en) [C]; [Trader status declaration](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en) [S]
- D-U-N-S is not required for a personal account, even for a trader — [Community thread](https://support.google.com/googleplay/android-developer/thread/476339709/trader-status-declaration-and-d-u-n-s-for-personal-account?hl=en) [C]
- Payouts need a bank account whose holder name matches bank records; Google verifies it with a small deposit, about 2–3 days — [Merchant bank account](https://support.google.com/googleplay/android-developer/answer/7161440?hl=en) [S]
- Tax: US persons file W-9; non-US individuals generally file W-8BEN, which can also claim a lower treaty rate — [Merchant tax information](https://support.google.com/googleplay/android-developer/answer/7163598?hl=en) [S]
- **Changed in 2026 – developer verification.** From 30 September 2026, apps from participating stores in Brazil, Indonesia, Singapore and Thailand must be registered to a verified developer to install on certified devices; expansion is global in 2027 — [Policy timeline](https://developer.android.com/distribute/play-policies) [R]; [Developer verification](https://developer.android.com/developer-verification) [R]
- Creating a new app in Play Console registers its package name automatically. If another developer already uses the name you must pick another; a name you already used outside Play can still be used — [Play Console registration, updated 30 Sep 2026](https://developer.android.com/developer-verification/guides/google-play-console) [R]
- Side-loading to testers outside Play stays possible: a limited-distribution account covers up to 50 devices with no fee or ID; an "advanced flow" and ADB also exist — [Developer verification](https://developer.android.com/developer-verification) [R]; [FAQ](https://developer.android.com/developer-verification/guides/faq) [R]
- **Changed in 2026 – selling accounts.** From 27 May 2026 developer accounts may be transferred only through Play Console's own workflow — [Play newsletter, April 2026](https://developer.android.com/newsletter/play-monthly/2026/content/april) [R]
- **Changed in 2026 – fees on purchases.** New-install purchases: 20% service fee, or 15% inside the Games Level Up programme; Play billing is charged separately (5% in the EEA, UK and US). Schedule: EEA/UK/US by 30 June 2026; rest of world by 30 September 2027 — [A new era for choice and openness](https://developer.android.com/blog/posts/a-new-era-for-choice-and-openness/) [R]
- A help page lists a "first $1M" yearly tier of 10% plus the billing fee under the new model; the older model is 15% on the first $1M — [Lower service fees](https://support.google.com/googleplay/android-developer/answer/16954621?hl=en) [S]; [2021 fee page](https://support.google.com/googleplay/android-developer/answer/10632485?hl=en) [S]

### Inferences
- A game with ads and purchases offered in the EU or UK should assume "trader". If the owner does not want a home address public, decide before opening the account: use a lawful business or virtual-office address, form a company, or leave out the EEA and UK.
- Small-developer purchase fees are therefore about 15% in total in either model (10% + 5% new, or 15% old).

### Gaps
- Exact public-display rule today (before 1 March 2027) for a monetised personal account: the two extracts conflict. Read page 13628312 directly.
- Payout date and minimum payout: not confirmed.
- Whether enrolling in the first-$1M tier is still a manual step in 2026: not confirmed. One community thread reports an organisation-verified account still being asked for the 12-tester test — [thread](https://support.google.com/googleplay/android-developer/thread/478267883/verified-organization-app-still-forced-into-personal-closed-testing?hl=en) [C].

## 3. Closed testing for new personal accounts: what is the current rule?

### Takeaway
It is still 12 testers for 14 days in a row (reduced from 20 in December 2024). It is not a formality: Google refuses applications where testers did not really play.

### Cited Findings
- Applies to personal accounts created after 13 November 2023: a closed test with at least 12 testers opted in continuously for the last 14 days before applying — [Testing requirement](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) [S]
- A tester who leaves and rejoins starts the 14 days again — same page [S]
- The number was 20 until December 2024 — [Community guide](https://support.google.com/googleplay/android-developer/community-guide/255621488/everything-about-the-12-testers-requirement?hl=en) [C]
- Production and pre-registration stay disabled until this is done — [Testing requirement](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) [S]
- The application has three parts [S, same page]:
  1. **About your closed test:** how easy testers were to recruit; how they engaged with the features; summary of feedback and how it was collected.
  2. **About your game:** who it is for, as specifically as possible; what makes it stand out.
  3. **Production readiness:** what you changed because of the test; how you decided it is ready.
- Decision usually within 7 days, occasionally longer — same page [S]
- Refusal reasons Google gives: fewer than 12 opted-in testers, or testers not engaged — same page [S]
- Developers add: testers must install from Play (side-loaded APKs do not count), one-line answers are often refused, crashes count against you — [Guide](https://support.google.com/googleplay/android-developer/community-guide/255621488/everything-about-the-12-testers-requirement?hl=en) [C]; [thread](https://support.google.com/googleplay/android-developer/thread/481992307/production-access-denied-again-after-28-days-of-closed-testing?hl=en-gb) [C]
- Google itself warned in April 2026 about "the danger of unverified testing providers" — [Play newsletter, April 2026](https://developer.android.com/newsletter/play-monthly/2026/content/april) [R]

### Inferences
- Recruit 15–20 real people, since a drop to 11 on one day can reset the count. Do not buy testers.
- During the 14 days, ship at least one or two updates that answer real feedback and keep a dated log. That log supplies the application answers.
- Existing side-loaded testers must reinstall from the Play opt-in link to count.

### Gaps
- Google does not publish what "engaged" means (sessions, days or minutes).

## 4. Technical requirements

### Takeaway
Target API, back gesture and page size are already fine. The hard blockers are the App Bundle and a private key. The game also breaks a rule arriving in August 2027, because it is locked to portrait and marked non-resizable.

### Cited Findings
**App Bundle and signing**
- New apps have had to publish as an Android App Bundle since August 2021; Play App Signing is required with it — [About app bundles](https://developer.android.com/guide/app-bundle) [R]; [Bundle FAQ](https://developer.android.com/guide/app-bundle/faq) [R]
- Gradle is not required: Google documents building a bundle with `bundletool build-bundle` and signing it with `jarsigner` — [Build from the command line](https://developer.android.com/build/building-cmdline) [R]
- Two keys exist: the **app signing key** (Google holds it, signs what users install, stays the same for the app's life) and the **upload key** (you hold it, proves an upload is yours). A lost or leaked upload key can be reset — [Sign your app](https://developer.android.com/studio/publish/app-signing) [R]
- Only the account owner can request that reset — [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756?hl=en) [S]
- The certificate must be valid past 22 October 2033; 25 years or more is recommended — [Sign your app](https://developer.android.com/studio/publish/app-signing) [R]
- Android accepts an update only when it comes from the same key holder as the first install — [Bundle FAQ](https://developer.android.com/guide/app-bundle/faq) [R]

**Target API**
- Since 31 August 2026: API 36 for new apps and updates. The extension ended 1 November 2026 — [Target API](https://developer.android.com/google/play/requirements/target-sdk) [R]
- August 2027: API 37 (Android 17) — [Adaptive standards blog, Nov 2026](https://developer.android.com/blog/posts/google-play-adaptive-quality-standards) [R]. The formal target-API page does not list 2027 yet [R].

**16 KB pages**
- Apps targeting API 35+ must support 16 KB pages; from 1 February 2027 updates that do not are blocked. Apps with no `.so` files, including inside libraries, are already compatible — [Page sizes, updated 9 Dec 2026](https://developer.android.com/guide/practices/page-sizes) [R]

**Edge-to-edge and back**
- Targeting API 36 removes the edge-to-edge opt-out on Android 16 devices — [Android 16 changes](https://developer.android.com/about/versions/16/behavior-changes-16) [R]
- Targeting API 36, `onBackPressed` is no longer called on Android 16+; apps must use the newer back callbacks or opt out — same page [R]

**Large screens and orientation**
- For apps targeting API 37, orientation, resize and aspect-ratio locks are ignored on displays wider than 600dp, with no opt-out. Games are exempt, identified by `android:appCategory` — [Android 17 change](https://developer.android.com/about/versions/17/changes/ff-restrictions-ignored) [R]; [Android 17 release blog](https://developer.android.com/blog/posts/android-17-is-here) [S]
- **New, November 2026.** Google Play adds its own rule for games regardless of that exemption. From August 2027 a game must meet Tier 3 (Ready) to publish or update — [Games large-screen blog](https://developer.android.com/blog/posts/elevating-game-quality-foldables-large-screens-google-play) [R]
- Tier 3 for a portrait game: declare `resizeableActivity="true"`; do not lock orientation on unfolded foldables and support rotating to landscape there and on tablets; fill 1:1, 9:10, 3:4 and 10:16; draw clean side bars on 4:3 and 16:10; keep the running game, audio and touch positions through fold, rotate and resize; stay playable in split screen — [Tier 3 guidelines](https://developer.android.com/games/large-screen/tier-3) [R]

**Play Billing**
- Newest is 9.2.1 (8 December 2026) — [Release notes](https://developer.android.com/google/play/billing/release-notes) [R]. Version 9 is accepted until 31 August 2028 — [Deprecation table](https://developer.android.com/google/play/billing/deprecation-faq) [R]

**Android vitals (going over these reduces visibility)** — all from [Android vitals](https://developer.android.com/topic/performance/vitals) [R]
| Measure | Overall limit | Per phone model |
|---|---|---|
| User-perceived crash rate | 1.09% | 8% |
| User-perceived "not responding" (ANR) rate | 0.47% | 8% |
| Excessive battery usage | 1% | – |
| Excessive partial wake locks | 5% | – |
| Game memory in foreground, 4 GB / 6 GB / 8 GB phone (90th percentile) | 2.25 / 2.75 / 3.50 GB | – |

- **New.** From 15 February 2027, exceeding memory limits can mean reduced visibility, update limits or paused new installs — [9 Dec 2026 announcement](https://support.google.com/googleplay/android-developer/answer/19029379?hl=en) [S]; [Policy timeline](https://developer.android.com/distribute/play-policies) [R]

**WebView safety**
- Google discourages `file://` pages in a WebView and recommends `WebViewAssetLoader`, which serves bundled files from an https address — [WebView file risks](https://developer.android.com/privacy-and-security/risks/webview-unsafe-file-inclusion) [R]

**Our project, checked in the repository**
| Item | Present state | Verdict |
|---|---|---|
| Package ID | `com.wickwarden.game` (not `com.example…` as the brief assumed) | Usable form; it is permanent once published |
| targetSdk / minSdk | 36 / 26 | Passes today |
| Output | APK from aapt2 + d8 + apksigner | **Blocker**: needs .aab |
| Key | Public test key, password in the repo; its README says never publish with it | **Blocker**: needs a private key |
| Native code | None | Passes; re-check after adding ad/billing libraries |
| Back gesture | Uses `OnBackInvokedCallback` on Android 13+ | Passes |
| Edge-to-edge / notch | Handles insets itself | Passes on reading; test on Android 16 |
| Manifest | `screenOrientation="portrait"`, `resizeableActivity="false"` | Allowed now; **fails Tier 3 from August 2027** |
| Page address | `file:///android_asset/www/index.html` with a JavaScript bridge | Works; Google advises against it |
| Size | 0.84 MB APK, 11 KB DEX | Far under all limits |

### Inferences
- **People with the test build cannot update to the Play version.** The signatures differ, so Android refuses the install over the top. They must uninstall first, which deletes local progress. If progress matters, add an export/import code to one last test build.
- Never give the test key to Play. Anyone can sign with it, so anyone could make a fake "update" for phones holding the test build.
- Using a new package ID for the store version is the cleaner choice: both builds can sit side by side, and the store app has no link to the public key. Reusing the current ID is also allowed.
- Moving from `file://` to `WebViewAssetLoader` changes the page's origin, so browser-stored saves would not carry over. Do it before the first Play release, not after.
- Adding ads or billing ends the "no permissions, fully offline" state: internet and billing (and by default advertising-ID) permissions appear, and a dependency build such as Gradle becomes much more practical. Keep all ad content outside the WebView that holds the JavaScript bridge.
- Suggested key handling: let Google generate the app signing key; create one private upload key; store it in a password manager or CI secret with an offline copy; never commit it.

### Gaps
- Whether memory used by the separate WebView renderer process counts towards the game's memory figure: not found. Measure on a 4 GB phone.
- How strictly Tier 3 will be checked (automatic or by reviewers): not stated.
- That Play refuses package names starting `com.example` is widely known, but no source was fetched; it does not affect us.

## 5. Is a WebView-based, fully offline HTML5 game acceptable?

### Takeaway
Yes. The policy targets apps that merely show someone's website, not games whose own content is bundled. Similar games are live on Play. The real risks are thin content, crashes or blank screens, and looking like a clone.

### Cited Findings
- The Spam policy restricts apps whose main purpose is to show a webview of a website without the site owner's permission — [Spam policy](https://support.google.com/googleplay/android-developer/answer/9899034?hl=en) [S]
- For child-directed apps the rule is stricter: an app must not merely provide a webview of a website, whoever owns it — [Families policies](https://support.google.com/googleplay/android-developer/answer/9893335?hl=en) [S]
- Not allowed: apps that crash, freeze, fail to install, or load without responding — [Developer Program Policy](https://support.google.com/googleplay/android-developer/answer/16933379?hl=en) [S]
- Not allowed: copying other apps without adding original value, or several near-identical apps — [Spam policy](https://support.google.com/googleplay/android-developer/answer/9899034?hl=en) [S]
- Examples on Play:
  - *Gate Militia*, Phaser wrapped with Capacitor, offline play, launched April 2026 — [Phaser news](https://phaser.io/news/2026/06/gate-militia-math-gate-army-shooter-built-with-phaser-now-on-google-play) [C]
  - *Fuel Field*, Phaser wrapped with Capacitor, published on Play — [Phaser interview](https://phaser.io/news/2026/07/fuel-field-phaser-roguelite-interview) [C]
  - Capacitor's documentation names *Vampire Survivors* as built on Capacitor and Phaser — [Capacitor games guide](https://www.capacitorjs.com/docs/guides/games) [C]; the maker's own claim, not independently confirmed
- Known trouble with wrapped web games: white screens, texture failures and orientation faults on some devices — [Phaser forum](https://phaser.discourse.group/t/phaser-3-capacitor-android-apk-white-screens-texture-rendering-failures-and-orientation-issues/15571) [C]

### Inferences
- In the review notes and production application, state plainly: "All game content is original and bundled in the app; it does not load a website."
- Ship the three modes as one app, not three listings.
- Test on several real phones with old WebView versions, since WebView is updated separately from the app.

### Gaps
- No Google page explicitly says "offline bundled HTML5 games are allowed". The conclusion rests on policy wording plus published examples.

## 6. App content forms

### Takeaway
A privacy policy is required even with no data collected, and adding AdMob means the Data safety form can no longer say "no data collected". Aim for a 13+ audience and avoid paid random boxes; that single choice removes most rating, disclosure and country problems.

### Cited Findings
| Form | What to know | Source |
|---|---|---|
| Privacy policy | Required even if the app touches no personal data | [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en) [S] |
| Data safety | Must match the policy; you are responsible for accuracy | [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en) [S] |
| Data safety with AdMob | The ads SDK automatically collects and shares IP address, product interactions, diagnostics and device/account identifiers, for advertising, analytics and fraud prevention | [AdMob Play data disclosure](https://developers.google.com/admob/android/privacy/play-data-disclosure) [S] |
| Advertising ID | Optional; can be removed in the manifest. If kept, declare it as "Device or other identifiers" | [Advertising ID](https://support.google.com/googleplay/android-developer/answer/6048248?hl=en) [S] |
| Ads | Declare yes, including third-party SDK ads; a "Contains ads" label appears | [Prepare for review](https://support.google.com/googleplay/android-developer/answer/9859455?hl=en) [S] |
| Content rating (IARC) | Mandatory; unrated apps can be removed; redo it when features change the answers; false answers risk removal | [Content ratings](https://support.google.com/googleplay/android-developer/answer/9898843?hl=en) [S] |
| Target audience | Choose age groups; Google can override if art or wording appeals to children; under-13 groups bring the Families policy and certified ad SDKs | [Target audience](https://support.google.com/googleplay/android-developer/answer/9867159?hl=en) [S]; [Families](https://support.google.com/googleplay/android-developer/answer/9893335?hl=en) [S] |
| Financial features | Tokenised digital assets must be declared here | [Prepare for review](https://support.google.com/googleplay/android-developer/answer/9859455?hl=en) [S] |
| Health | All developers must complete the health declaration | same [S] |
| App access | Up to five sets of login instructions if anything is behind a login | same [S] |

- **Account deletion:** if users can create an account in the app, offer deletion inside the app *and* through a web link, and delete the data. Freezing an account does not count — [Account deletion](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en) [S]
- **Loot boxes:** odds of randomised items must be clearly disclosed before, and close to, the purchase — [Payments policy](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en) [S]; repeated in the policy text effective 9 December 2026 — [Developer Program Policy](https://support.google.com/googleplay/android-developer/answer/18977446?hl=en) [S]
- **Changed in 2026 – PEGI:** for new submissions from June 2026, paid random items default to PEGI 16 (sometimes 18); time- or quantity-limited offers give at least PEGI 12 — [PEGI announcement, 12 March 2026](https://pegi.info/news/pegi-expands-age-rating-criteria-interactive-risk-categories) [S]
- One rating tier in Google's guide describes 12+ as allowing violence involving fantasy characters; realistic violence sits at 16+ — [Ratings guide](https://support.google.com/googleplay/answer/6209544?hl=en) [S]
- **Changed in 2026 – AI content.** Two separate things:
  - Store images and videos: a tick box per asset declares AI-generated content where labelling rules apply, and Play then shows a label — [Declaring AI content](https://support.google.com/googleplay/android-developer/answer/17262077?hl=en) [S]
  - Apps that generate content with AI *for the player* need in-app reporting; apps that only contain AI-made content are outside that policy — [AI content policy guide](https://support.google.com/googleplay/android-developer/answer/14094294?hl=en) [S]

### Inferences
- Expected answers for the version with ads and purchases: Ads yes; financial, health, news and government none; fantasy violence yes, no realistic blood; digital purchases yes; random items no if chests are only earned by play. Expect roughly a 10+/12+ result; the questionnaire decides.
- Choose 13+ age groups and avoid nursery-style art in the icon and screenshots, otherwise Google may treat the game as child-directed.
- If chests are ever sold, or opened with bought currency, odds must be shown, PEGI becomes 16, and Brazil and Korea rules apply. Selling fixed, visible contents avoids all of it.
- With no login, account deletion does not apply. A guest-only local save is the simplest launch choice.
- If a page or AI tool drew any store art, assess the AI tick box honestly for each asset. Art drawn by hand-written code is a judgement call.

### Gaps
- Start date of the AI asset declaration and its exact scope: not found.
- Whether PEGI's June 2026 rules apply in the same way through Google's IARC form: not confirmed.
- Whether a guest profile counts as an "account": no official statement found.
- Whether a chest opened by watching an ad counts as a "paid random item": not found; ask or avoid.

## 7. Store listing: assets, limits, banned claims, experiments, pre-registration

### Takeaway
Prepare one icon, one feature graphic, at least two phone screenshots and three foldable screenshots. Keep the title to 30 characters with no "Free", "No Ads", "Best" or "#1".

### Cited Findings
| Asset | Specification | Source |
|---|---|---|
| Title | 30 characters maximum | [Create and set up your app](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en) [S] |
| Icon | 512 × 512, 32-bit PNG, sRGB, up to 1024 KB, full square; Play adds rounding and shadow | [Icon specifications](https://developer.android.com/distribute/google-play/resources/icon-design-specifications) [R] |
| Feature graphic | 1024 × 500, JPEG or 24-bit PNG without transparency; required | [Preview assets](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) [S] |
| Phone screenshots | 2 to 8 | [Preview assets](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) [S]; the November 2026 games blog says "standard 1 phone screenshot" for games [R, below], so upload at least 2 |
| Phone screenshot shape | 9:16 for a portrait game | [Games large-screen blog](https://developer.android.com/blog/posts/elevating-game-quality-foldables-large-screens-google-play) [R] |
| Foldable screenshots (required from April 2027) | At least 3: one exact 1:1, one 3:4 or 4:3 (inner), one 10:16 or 16:10 (outer); up to 8 MB each | same blog [R]; [Screenshot guide](https://developer.android.com/google/play/requirements/screenshots-android-cli) [R] |
| Video | Optional YouTube link | [Listing best practice](https://support.google.com/googleplay/android-developer/answer/13393723?hl=en) [S] |

- Emulator screenshots are accepted for foldables, e.g. 2106 × 2106 (1:1) and 1260 × 2016 (10:16) — [Screenshot guide](https://developer.android.com/google/play/requirements/screenshots-android-cli) [R]
- Banned in title, icon or developer name: ranking or award claims ("#1", "Popular"), price or promotion words ("Free", "No Ads", "10% off"), implied Google Play endorsement, misleading symbols such as fake notification dots — [Metadata policy](https://support.google.com/googleplay/android-developer/answer/9898842?hl=en) [S]; [Best practice](https://support.google.com/googleplay/android-developer/answer/13393723?hl=en) [S]
- Listing experiments compare graphics and text on default or custom listings — [Listing A/B tests](https://support.google.com/googleplay/android-developer/answer/12053285?hl=en-GB) [S]
- Pre-registration: up to 90 days per country; if no country launches in time the campaign ends everywhere; one reward, not editable, and it must be delivered; Google suggests starting 3–6 weeks before launch — [Pre-registration help](https://support.google.com/googleplay/android-developer/answer/9859047?hl=en) [S]; [Pre-registration page](https://play.google.com/console/about/pre-registration/) [S]

### Inferences
- "Offline" is a feature, not a price claim, so it should be safe in the description. Drop any "no ads" wording once ads exist.
- Skip pre-registration for a first small launch unless there is a marketing plan.
- Experiments need traffic; they are a post-launch tool.

### Gaps
- Short description (80) and full description (4,000) limits are long-standing but were not confirmed in this session. Play Console shows the live counter.
- Emoji rule in titles: not confirmed; avoid emoji.

## 8. Game name, trademark and mentioning other games

### Takeaway
Do not use another game's name anywhere in the title, icon, tags or keywords. Google does not clear your name for you, so do a trademark search before the package ID and name become public.

### Cited Findings
- Using a mark identical or confusingly similar to someone else's can lead to suspension — [IP policy](https://support.google.com/googleplay/android-developer/answer/9888072?hl=en) [S]
- Titles, icons or developer names that suggest a link with another company or app are banned — [Impersonation policy](https://support.google.com/googleplay/android-developer/answer/9888374?hl=en) [S]
- Do not use another app's name in a misleading way or imply endorsement; repetitive or unrelated keywords are banned — [Best practice](https://support.google.com/googleplay/android-developer/answer/13393723?hl=en) [S]; [Developer Program Policy](https://support.google.com/googleplay/android-developer/answer/18977446?hl=en) [S]
- A developer reported suspension because the *developer name* contained a registered mark — [Community thread](https://support.google.com/googleplay/android-developer/thread/479015393/one-of-my-app-suspeded-due-to-impressional-policy?hl=en) [C]

### Inferences
- Suggested check: exact and similar-sounding names on Google Play and the App Store; then the trademark registers for the US, EU, UK and home country in classes 9 (software) and 41 (entertainment); then domain and social names. A genre word such as "survivor" is descriptive, but copying another title's pattern, logo style or lettering is risky.
- Never write "like [other game]" in the listing. Describe the genre instead.

### Gaps
- I did not search the project's name, as instructed, so **its availability is unchecked**. The owner should run this check.
- Bundled fonts (OFL) and PixiJS (MIT) are not original work; their licence texts already ship inside the app and must stay there.

## 9. Release steps and review times

### Takeaway
Internal test, closed test, production access, then production. The very first public release cannot be a percentage rollout, so limit the risk by launching in a few countries first.

### Cited Findings
- Internal: up to 100 testers, builds available quickly. Closed: email lists (up to 2,000 people each) or Google Groups. Open: anyone may join — [Testing tracks](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en) [S]
- Staged rollout works for updates only, not the first release — [Staged rollouts](https://support.google.com/googleplay/android-developer/answer/6346149?hl=en) [S]
- Review can take up to 7 days, or longer in exceptional cases — [Publish your app](https://support.google.com/googleplay/android-developer/answer/9859751?hl=en) [S]
- Changing the listing during review can restart it; reviews cannot be sped up — [Community threads](https://support.google.com/googleplay/android-developer/thread/328570802/delay-in-app-review?hl=en) [C]
- Play Console runs pre-review checks that flag missing declarations — [Pre-review checks](https://support.google.com/googleplay/android-developer/answer/14807773?hl=en) [S]

### Inferences
- Suggested path: internal test for days; closed test for 14+ days with real updates; production in 2–4 countries for 1–2 weeks while watching vitals; then everywhere; later updates at 10% → 50% → 100%.
- Put ads and purchases into the *closed test* build, using test ads and licence testers, so the declarations and tester feedback match what is released.

### Gaps
- Exact point at which open testing unlocks for new personal accounts: not confirmed (believed to follow production access).

## 10. Common rejection reasons

### Takeaway
For a first small game, the likely failures are paperwork and testing, not the technology.

### Cited Findings
| Reason | Prevention | Source |
|---|---|---|
| "More testing required" | 15+ real players, updates, detailed answers | [Testing requirement](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) [S] |
| Data safety form says no data while AdMob is inside | Copy AdMob's own disclosure list | [Data safety thread](https://support.google.com/googleplay/android-developer/thread/415665024/data-safety-section-in-google-play-user-data-policy-invalid-data-safety-form?hl=en) [C] |
| Missing or mismatched privacy policy | Public page naming the game and ad partners | [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en) [S] |
| Promotional or ranking words in the title | Plain name, 30 characters | [Metadata policy](https://support.google.com/googleplay/android-developer/answer/9898842?hl=en) [S]; [example](https://support.google.com/googleplay/android-developer/thread/238311306/app-rejected?hl=en) [C] |
| Crash, freeze or blank screen | Real-device tests | [Developer Program Policy](https://support.google.com/googleplay/android-developer/answer/16933379?hl=en) [S] |
| Impersonation or trademark | Section 8 | [Impersonation policy](https://support.google.com/googleplay/android-developer/answer/9888374?hl=en) [S] |
| Repetitive or low-value app | One app, original content | [Spam policy](https://support.google.com/googleplay/android-developer/answer/9899034?hl=en) [S] |
| Art appeals to children but audience says 13+ | Adjust art or accept Families rules | [Target audience](https://support.google.com/googleplay/android-developer/answer/9867159?hl=en) [S] |

### Inferences
- The order above is my judgement of likelihood; Google publishes no ranking.

### Gaps
- No official statistics on first-app rejection rates were found.

## 11. Regional matters

### Takeaway
Most countries are covered by the one IARC form. Leave Vietnam out at first, decide on the EU/UK by whether a public address is acceptable, check Indonesia's separate rating, and avoid paid random items because of Brazil and Korea.

### Cited Findings
- **EU/EEA and UK:** trader rules as in section 2 — [Trader status](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en) [S]
- **South Korea (ratings):** games unsuitable for under-19s, or with gambling-style content, need a GRAC certificate first; *Korean* developers selling items must enter business and e-commerce registration numbers — [Country requirements](https://support.google.com/googleplay/android-developer/answer/6223646?hl=en) [S]
- **South Korea (random items):** odds must be shown in the game, on its website and in adverts. Large foreign firms have needed a local agent since 23 October 2025 (thresholds cited: KRW 1 trillion revenue or 1,000 average daily installs), but smaller ones still owe the odds disclosure — [Law-lin](https://www.law-lin.com/en/newsletter/1625) [C, law firm]. A further amendment passed on 1 October 2026 — [BKL](https://www.bkl.co.kr/newsLetter/itemUrl.do?itemNo=6790) [C, law firm]
- **India:** "online money games" are banned under the 2025 Act; permitted online social games and e-sports are not — [Country requirements](https://support.google.com/googleplay/android-developer/answer/6223646?hl=en) [S]
- **India, 2026 rules:** in force from 1 May 2026; the government can require registration for notified categories, and e-sports must register; most social games appear exempt, though summaries differ — [Medianama](https://www.medianama.com/2026/04/223-online-gaming-rules-notified-may-1-major-changes/) [C]; [Lexology](https://www.lexology.com/library/detail.aspx?g=5db1856b-ca44-4ef7-99c6-27b8a9c1ea3a) [C]
- **Brazil:** under the Digital ECA, apps aimed at *or likely to be used by* minors must take age signals from the store and may not offer loot boxes to them — [Country requirements](https://support.google.com/googleplay/android-developer/answer/6223646?hl=en) [S]. Play's age signals began there on 17 March 2026 — [Age Signals](https://developer.android.com/google/play/age-signals/v3/overview) [S]
- **Texas:** age signals are returned for accounts created after 28 May 2026 — [Age Signals](https://developer.android.com/google/play/age-signals/v3/overview) [S]. Age data may be used only for age-appropriate experiences, never for ads or analytics — [Age Signals terms](https://developer.android.com/google/play/age-signals/overview) [R]
- **Utah and Louisiana:** start dates conflict between sources (2026, or delayed to 2027) — [Betanews](https://betanews.com/article/google-play-age-signals-api-global-rollout/) [C]; [Perceptia](https://perceptiaai.com/blog/app-age-verification-laws/) [C]
- **Vietnam:** Decree 147/2024 requires licence documents to distribute an online game — [Country requirements](https://support.google.com/googleplay/android-developer/answer/6223646?hl=en) [S]
- **Indonesia:** a national rating (IGRS) has been enforced since January 2026 (sources say 16 or 24 January) and law firms say it covers foreign publishers — [Assegaf Hamzah](https://www.ahp.id/from-law-to-action-introducing-the-indonesia-game-rating-system-igrs/) [C]; [Makarim](https://www.makarim.com/news/safe-zone-indonesia-launches-2026-game-rating-system) [C]

### Inferences
- A free offline single-player game with optional fixed-price items and no cash prizes should fall outside India's money-game ban. Avoid cash rewards, wagering and paid-entry contests.
- First-launch country advice: exclude Vietnam; hold Indonesia until the IGRS route is clear; include the EU/UK only after the trader decision. Mainland China is not a Google Play launch market.

### Gaps
- Whether Google's IARC rating is accepted for Indonesia's IGRS: not found.
- Whether an *offline* game counts as an "online game" in Vietnam, or an "online social game" in India: not confirmed; legal advice needed if those markets matter.
- Current court status of the Texas law: sources disagree.
