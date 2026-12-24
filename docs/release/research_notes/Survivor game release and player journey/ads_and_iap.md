# Ads and in-app purchases: what a solo developer can realistically earn from a free one-thumb survivor game on Android

Research date: 24 December 2026.

**How the evidence was read (applies to every citation below)**
- **[F]** = the page was fetched and read. In practice this means `developer.android.com` only.
- **[S]** = known only from a search engine's summary/snippets of that page. The page itself was NOT opened, because this session's network blocks `developers.google.com`, `support.google.com`, and the vendor and press sites. This covers all AdMob policy, Play Console Help and eCPM figures. Re-read the linked page before acting on any exact wording or number.
- **[repo]** = read directly from the project's own files.
- **[calc]** / **Inference** = our arithmetic or judgement, not a source.
- Vendor bias: Appodeal, CAS.AI, Tenjin, Unity, Tapjoy, AppLovin, GameAnalytics and Playio all sell ad or growth products. Their averages come from their own customers, who are mostly funded studios buying US users.

## 1. Which ad formats and placements do survivor-likes use, and what do players accept?

### Takeaway
The genre's norm is opt-in rewarded video at moments of need (revive, chest, energy, offline loot, end-of-run bonus). Complaints centre on forced ads, and on remove-ads purchases that are expensive or do not work. No public opt-in or ads-per-user figure for survivor-likes specifically was found.

### Cited Findings
**What comparable games do**
- Survivor.io (Habby): rewarded ads give a free revival, refill energy ("thunder"), unlock chests and boost offline patrol earnings. When energy runs out, players pay diamonds or watch three rewarded ads. [S] — [Gamigion breakdown](https://www.gamigion.com/survivor-io-by-habby-game-breakdown/)
- Survivor.io is labelled "Contains ads / In-app purchases" on Play, and some reviewers describe its ads as few and optional. [S] — [Google Play listing](https://play.google.com/store/apps/details?id=com.dxx.firenow&hl=en_GB)
- Vampire Survivors mobile: free, "ads that are completely optional and not intrusive in any way"; one revive per run, or a small gold bonus at the end of a run. [S] — [Common Sense Media](https://www.commonsensemedia.org/app-reviews/vampire-survivors)
- Poncle said the mobile version would have no monetisation beyond optional ads at launch, and that it is designed never to interrupt the game. [S] — [Pocket Gamer.biz](https://www.pocketgamer.biz/vampire-survivors-developer-takes-new-approach-to-monetisation). Paid DLC appeared later (section 8).
- Habby's later games, Capybara Go! and Archero 2, sell a "Remove Ads" bundle: buyers skip all rewarded ads (keeping the rewards) and get boosted daily gems. [S] — [Felix Braberg newsletter](https://felixbraberg.substack.com/p/3-rewarded-video-strategies-that)

**What draws bad reviews (individual reviews, i.e. anecdotes)**
- Survive Squad: a reviewer paid for a $9.99 ad-removal pack and still got forced ads; the developer called it a bug. [S] — [App Store](https://apps.apple.com/us/app/survive-squad/id6443779468)
- Solo Survivor: a reviewer said skipping ads cost about $40 and ads still appeared. [S] — [Google Play](https://play.google.com/store/apps/details?id=com.fc.monster.survivor.io&hl=en_GB&gl=US)
- Archero 2: a reviewer called the roughly $10 lifetime ad-free pack the only purchase worth its cost. [S] — [App Store](https://apps.apple.com/us/app/archero-2/id6502820653)

**Opt-in and frequency**
- Unity 2024 report: engagement as high as 46% for some rewarded placements; casual genre about 36%. [S; ad vendor] — [Unity report via InvestGame](https://investgame.net/news/pdf/mobile-growth-and-monetization-report-2024/)
- GameAnalytics (Nov 2026) mentions 45–60% engagement with rewarded video. The summary does not make clear whether this is a measurement or an example, so do not present it as a benchmark. [S; vendor] — [GameAnalytics](https://www.gameanalytics.com/blog/ad-arpdau-is-rising-2026)
- "Healthy" is described as 2–6 rewarded impressions per daily user in one vendor guide. This is a rule of thumb, not data. [S; vendor] — [AdReact](https://adreact.com/blog/rewarded-video-ads-mobile-game-monetization/)
- Published "opt-in rates" are not comparable: 35–65% in one benchmark, 97% in another, because the definitions differ. [S; vendor] — [Playio](https://blog.playio.co/rewarded-ad-benchmarks-2026), [AppLixir](https://www.applixir.com/?p=4289) (which source carries which figure was not verified on-page)

**Retention**
- Unity analysis of November 2025 data: interstitials cause much more churn than rewarded video. On Android most networks' rewarded churn stays below 2%, while some networks' interstitial D1 churn reached about 10%. [S; vendor] — [PocketGamer.biz](https://www.pocketgamer.biz/what-our-data-reveals-about-ad-quality-and-player-churn-in-mobile-games/)
- Tapjoy/Unity: users who engage with rewarded ads show 53–68% day-30 retention, 3.5–5x the benchmark. This is **correlation**: keen players watch more ads. It does not show that ads improve retention. [S; vendor] — [Unity blog](https://unity.com/blog/understanding-the-impact-of-rewarded-ads-on-iap-retention-and-engagement)
- A small academic study (51 respondents) found that adding rewarded ads to a game with interstitials reduced perceived intrusiveness, with engagement constant. [S] — [ResearchGate](https://www.researchgate.net/publication/364466177_The_Sensitivity_of_Retention_to_In-Game_Advertisements_An_Exploratory_Analysis)
- Deceptive ad features (hidden close button, forced redirect) raised churn 6–7% among respondents in a 2025 Deloitte/AdMob study. [S; second-hand] — [Playio](https://blog.playio.co/impact-of-ads-on-mobile-gamers)

### Inferences
- **Suggested placements, in order of value and safety:** (1) revive, once per run; (2) double the end-of-run currency; (3) one extra level-up reroll per run; (4) one daily free chest. Each needs a visible reward and a "no thanks" of equal weight.
- **Interstitials:** launch without them. If tested later: only after the results screen, never in the first few runs or first day, at most one every two or three runs, and never straight after a rewarded ad.
- **Banners:** avoid. They pay little (section 2), take up space in a portrait thumb-controlled game and invite accidental taps, which AdMob treats as invalid traffic (section 5).
- Keep ad revives and rerolls out of any leaderboard or "pure" mode, or label them, so that ads do not feel like pay-to-win.
- Runs are long, so there are few natural breaks. This limits interstitials per user well below hyper-casual levels.

### Gaps
- No public opt-in rate, ads per daily user or placement split for Survivor.io, Vampire Survivors or the survivor genre.
- No causal study of interstitials on retention was found.
- No systematic review analysis was found; the complaints above are individual examples.

## 2. eCPM by country and ad revenue per daily user

### Takeaway
Android rewarded eCPM is roughly $13–30 in the US, about $10 in France, about $3 in Brazil and a rough $1–2.50 in India. The same country can differ 2x between vendors. The all-games median for ad revenue per daily user is about $0.03 (October 2026), and that sample is games with at least 10,000 monthly users.

### Cited Findings
eCPM = revenue per 1,000 ads shown. All rows are Android, US dollars, search-derived [S]. **No complete 2026 country table was found; most country figures are from 2024.**

| Market | Rewarded | Interstitial | Date and origin |
|---|---|---|---|
| US | $30.25 | $16.15 | Q2 2024, Tenjin × CAS.AI, games only, no kids apps |
| US | $13.89 | $11.45 | Q3 2024, Appodeal, all app types |
| US | $13.00 | $11.24 | Sept 2024, Appodeal |
| Canada | $23.13 | not found | Q2 2024, CAS.AI |
| UK | not found | $10.40 | Q2 2024, CAS.AI |
| Germany | not found | $7.30 | Q2 2024, CAS.AI |
| France | $9.58 | $5.94 | Q2 2024, CAS.AI |
| France | not found | $2.68 | Q3 2024, Appodeal |
| Brazil | $3.08 | $2.79 | Q2 2024, CAS.AI |
| India | not found | $0.98 | June 2023, Appodeal |
| India | $2.50 | $1.10 | undated third-party tier estimate, weak |
| Indonesia, Philippines, Vietnam | **no figure found** | **no figure found** | — |

- Sources for the table: [Relaydle](https://relaydle.com/blog/ecpm-by-country) and [Adapty](https://adapty.io/blog/mobile-interstitial-ads/) (both relaying Tenjin/CAS.AI and Appodeal), [Mistplay](https://business.mistplay.com/resources/mobile-ads-ecpm) (Appodeal Sept 2024), [Appodeal 2023 Q3 update](https://www.linkedin.com/pulse/mobile-ecpm-report-updated-2023q3-marc-llobet-rodriguez) (India 2023), [appadrevenue.com](https://www.appadrevenue.com/guides/mobile-ad-ecpm-by-country) (tier estimate). Row-to-page mapping comes from search summaries and should be checked.
- US banner eCPM on Android was about $0.45 (Sept 2024). [S; vendor] — [Mistplay relaying Appodeal](https://business.mistplay.com/resources/mobile-ads-ecpm)
- 2026 trend only: Android India fell 5.18% (rewarded) and 1.37% (interstitial) in Q2 vs Q1 2026. [S; vendor] — [Bidlogic](https://bidlogic.io/2026/07/31/q2-2026-ecpm-growth-interstitial-rewarded-video-and-banner-trends/)
- The most current country source is Tenjin's 2026 report, whose eCPM charts use CAS.AI data. Its values were not readable here. — [Tenjin 2026](https://tenjin.com/blog/ad-mon-gaming-2026/)
- **Ad revenue per daily active user (ad ARPDAU), all mobile games with at least 10,000 monthly users, October 2026:** median $0.032 (up from $0.029 a year earlier), 75th percentile $0.111, 95th percentile $0.321. [S; vendor] — [GameAnalytics, Nov 2026](https://www.gameanalytics.com/blog/ad-arpdau-is-rising-2026)
- "Hybrid-casual ARPDAU is $0.15–0.50" is repeated across blogs with no traceable dataset, and it blends in purchases. Do not plan on it. [S; weak] — [Galaxy4Games](https://galaxy4games.com/en/knowledgebase/blog/mobile-game-monetization-trends-2026-what-publishers-and-studios-should-track)

### Inferences
- For planning, blended rewarded eCPM: **$2** (mostly India, Brazil, South-East Asia), **$6** (mixed audience), **$12** (mostly US and Western Europe). These are deliberately below the CAS.AI figures because a new app has no traffic history and probably only one network.
- Country mix matters more than ad placement tuning. The same player behaviour earns roughly 5–10x more from a US audience than an Indian one.
- A small game without interstitials should expect to be below the $0.032 median.

### Gaps
- No South-East Asia dollar figure; no 2025–2026 country table; no action or survivor-specific ad ARPDAU.

## 3. AdMob versus alternatives for a solo developer

### Takeaway
Start with AdMob alone. It has the clearest entry path, and the same SDK is Google's supported route for ads in an app-embedded game. Mediation only pays off once traffic is meaningful.

### Cited Findings
**AdMob**
- Earnings are paid monthly, around the 21st, once the balance passes the threshold; Help Center examples use $100. Below that it rolls over. [S] — [Steps to getting paid](https://support.google.com/admob/answer/3001017?hl=en-nz)
- At about $10 earned you verify identity and address. The PIN comes by post (up to 2–3 weeks), and there are 4 months to complete it. Three wrong PIN entries stop ad serving. [S] — [PIN overview](https://support.google.com/admob/answer/2772302?hl=en), [Getting started FAQ](https://support.google.com/admob/answer/6168758?hl=en)
- New apps go through an "app readiness" review, typically 2–3 days, sometimes longer. It needs the app linked to a supported store, and serving is limited until approved. [S] — [App readiness](https://support.google.com/admob/answer/10564477?hl=en)
- The app also cannot fully serve ads until verified with an `app-ads.txt` file. [S] — [app-ads.txt](https://support.google.com/admob/answer/14538460?hl=en)
- Google may limit ad serving while it assesses traffic quality, typically for under 30 days. [S] — [Ad serving limits](https://support.google.com/admob/answer/9493252?hl=en)

**Alternatives**
- AppLovin MAX: $100 minimum for AppLovin's own demand ($150 for wire). [S] — [AppLovin payments](https://support.axon.ai/en/max/max-dashboard/account/payments). Every other network inside MAX pays separately under its own account. [S] — [admob-alternatives.com](https://admob-alternatives.com/applovin-max-vs-admob)
- MAX needs publisher approval; no published criteria were found. [S] — same comparison page.
- Unity LevelPlay: one blog says $100 minimum, net 60 days; another says no figure is published. **Unconfirmed.** [S] — [Clearhop](https://clearhop.io/blog/admob-alternatives)
- Android ad-revenue share is close between the two leaders, and the sources conflict: AdMob 28% vs AppLovin 24% in one reading; AppLovin 29% vs AdMob 22% for Q3 2026 in another. [S; vendor] — [Tenjin 2026](https://tenjin.com/blog/ad-mon-gaming-2026/)

### Inferences
- `app-ads.txt` means the developer needs a small website whose domain is entered as the developer website on the Play listing. The same site can host the privacy policy. A static page is enough, but the file must be served as plain text.
- Because the readiness review needs a live store listing, **ads will not fully work on launch day**. Rewarded buttons must hide or give the reward gracefully when no ad is available.
- Splitting small traffic across several networks can leave money under several separate $100 thresholds. Consider mediation (AdMob's own, or MAX) at about 5,000–10,000 daily players. That threshold is our judgement.

### Gaps
- Eligibility rules for MAX and LevelPlay for a brand-new solo account.

## 4. Technical integration in this project (TypeScript/PixiJS page in a Java WebView shell)

### Takeaway
Yes, it is feasible: native AdMob rewarded ads triggered through the existing JavaScript bridge. This is a better fit than web ads inside the page. Moving to Gradle is not strictly mandatory, but it is the practical choice once ads and billing are added. An AAB (app bundle) is mandatory for a new Play app either way.

### Cited Findings
**Current state of the project [repo]**
- The shell is a plain `android.app.Activity` with a WebView loading `file:///android_asset/www/index.html`, and it already exposes a JavaScript interface named `AndroidBridge`. minSdk 26, targetSdk 36, no permissions. — `/home/user/pocket-survivor/android/src/com/wickwarden/game/MainActivity.java`, `/home/user/pocket-survivor/android/AndroidManifest.xml`
- The build script is aapt2 → javac (source level 8) → d8 → zipalign → apksigner, outputs an APK, and signs with a deliberately public test key. — `/home/user/pocket-survivor/android/build.sh`

**Native ads over a WebView game**
- Google says in-app AdMob ads may appear in an app alongside a WebView when the Google Mobile Ads SDK is used. [S] — [AdSense/AdMob program policies](https://support.google.com/admob/answer/48182?hl=en)
- Legacy Google Mobile Ads SDK: latest listed 25.6.0; 25.5.0 (17 Sept 2026) raised the minimum to Android API 24. Our minSdk 26 is fine. [S] — [Release notes](https://developers.google.com/admob/android/rel-notes)
- Google now labels that SDK "Legacy" and offers a Next-Gen SDK. A January 2026 beta note required Android Gradle Plugin 8.3.0 or later. [S] — [Next-Gen release notes](https://developers.google.com/admob/android/next-gen/rel-notes)

**Google's WebView API for Ads and H5 Games Ads**
- The WebView API for Ads registers a WebView with the SDK (`registerWebView`, main thread, as early as possible) so that **web** ad tags inside it perform better. It supports only AdSense code, Google Publisher Tag and IMA for HTML5, and only web inventory. It does not pass consent gathered in the app to the page's tags. [S] — [WebView API for Ads](https://developers.google.com/admob/android/browser/webview/api-for-ads)
- H5 Games Ads offers interstitial and rewarded ads through the Ad Placement API (`adBreak()`). It works in browsers and in app WebViews, with AdMob app-ad support on Android only. [S] — [Get started with H5 Games Ads](https://support.google.com/adsense/answer/9959170?hl=en)
- **So it is allowed inside an app**, but if you own the app, Google says the AdMob integration is the only high-performing and policy-compliant way. [S] — [Ad Placement API example](https://developers.google.com/ad-placement/docs/example)
- It is by application, approval is not guaranteed, and it needs an already approved AdSense account. [S] — [Sign up](https://support.google.com/adsense/answer/1705831?hl=en)

**Google Play Billing**
- Deadlines for new apps and updates: version 7 ended 31 Aug 2026 (extension 1 Nov 2026), version 8 ends 31 Aug 2027, version 9 ends 31 Aug 2028. **So version 8 is the minimum today; use 9.** [F] — [Billing deprecation FAQ](https://developer.android.com/google/play/billing/deprecation-faq)
- Latest is 9.2.1 (8 Dec 2026). The library's minSdk became 23 in 8.1.0. [F] — [Billing release notes](https://developer.android.com/google/play/billing/release-notes)
- Purchases must be acknowledged within three days or they are refunded and revoked. Client-only apps may acknowledge with `acknowledgePurchase()`, though Google recommends server verification. Call `queryPurchasesAsync()` to restore ownership. [F] — [Integrate billing](https://developer.android.com/google/play/billing/integrate)

**Gradle and AAB**
- New Play apps must be published as an Android App Bundle (since August 2021). [F] — [About app bundles](https://developer.android.com/guide/app-bundle)
- An AAB can be built without Gradle: AAPT2 with `--proto-format`, then `bundletool build-bundle`, signed with `jarsigner` (`apksigner` cannot sign bundles). Do not use the AAPT2 that ships in the SDK build tools; download it from Google Maven. [F] — [Build from the command line](https://developer.android.com/build/building-cmdline)

### Inferences
- **Recommended flow:** page calls `AndroidBridge.showRewarded("revive")` → Java shows a preloaded ad on the UI thread → on the SDK's reward callback, Java calls back into the page with a one-time request ID → the page grants the reward. Grant only on the reward callback, never on "ad closed".
- **Design for failure:** pause the game loop and sound while the ad is open; add a timeout; treat no-fill or offline as "not available". The shell calls `recreate()` if the WebView renderer dies, so the pending reward must be saved natively and the run saved before the ad opens.
- **H5 Games Ads is a poor fit here:** it needs AdSense approval aimed at websites, and our page is a local `file://` file. Whether it serves on `file://` was not confirmed.
- **Gradle:** ads, billing and consent all come as Maven libraries (AARs) with their own dependencies, resources and manifests to merge. Doing that by hand in `build.sh` is possible but fragile, and the merged billing version marker matters: Google notes it can be lost in manifest merging ([deprecation FAQ](https://developer.android.com/google/play/billing/deprecation-faq) [F]). Recommendation: a small Gradle project in the new app repo, keeping the game build unchanged. The current no-Gradle build can stay for the offline APK.
- **Network permission:** ads need `INTERNET`, which ends the "no permissions" claim and changes the Data safety form. The game page can stay offline by calling `setBlockNetworkLoads(true)` on its WebView plus a strict content security policy. This matters because the page has a JavaScript bridge.
- The test signing key is public and must be replaced by a private upload key before any release.
- For low-value items (remove ads, a DLC pack), client-only checking with a cached entitlement is a reasonable solo choice. Accept some piracy instead of running a server.

### Gaps
- Exact Gradle coordinates, and the current Next-Gen SDK's stable status, need checking on Google's site. The WebView API page implies a 1.0.0 or later release exists.

## 5. Policy limits

### Takeaway
Opt-in rewarded ads are the low-risk route. The biggest risks to a solo developer are an AdMob invalid-traffic suspension, a missing EEA/UK consent message, and accidentally declaring children in the target audience.

### Cited Findings
**Google Play ads policy**
- Full-screen interstitials that appear unexpectedly are not allowed, specifically including during gameplay at the start of a level or content segment. [S] — [Play ads policy](https://support.google.com/googleplay/android-developer/answer/9857753?hl=en)
- Full-screen interstitials must be closeable after 15 seconds. Exempt: rewarded ads the user explicitly opts into, and interstitials that do not interrupt, for example after a score screen. [S] — [Better Ads Experiences explainer](https://support.google.com/googleplay/android-developer/answer/12271244?hl=en)

**AdMob rules**
- Rewarded ads need an affirmative, unambiguous opt-in and a clear statement of the action and reward before each ad. Random rewards must disclose odds, and the chance must be above zero. No cash, crypto or gift cards; other rewards must be non-transferable and usable within the app. [S] — [Policies for ad units that offer rewards](https://support.google.com/admob/answer/7313578?hl=en)
- Never click your own ads, ask others to click, or reward clicks; use test ads in development. Ads placed too close to buttons count as encouraging accidental clicks. [S] — [Invalid traffic](https://support.google.com/admob/answer/3342054?hl=en), [Behavioural policies](https://support.google.com/admob/answer/2753860?hl=en)
- Consequences include account suspension and refund of earnings to advertisers. [S] — [Suspended account](https://support.google.com/admob/answer/6213019). (The search summary also said suspensions are non-appealable; verify.)

**Consent (EEA, UK, Switzerland)**
- A Google-certified consent platform using the IAB framework is required for personalised ads: EEA/UK since 16 Jan 2024, Switzerland since 31 July 2024. [S] — [Consent requirements](https://support.google.com/admob/answer/13554116?hl=en)
- Without one, only limited ads are eligible. Google's UMP SDK is one option, not compulsory. [S] — [Android EEA guide](https://developers.google.com/admob/android/privacy/gdpr)

**Advertising ID**
- Apps targeting Android 13+ that use the ad ID must declare the `AD_ID` permission, otherwise the ID is zeroed. SDKs often add it through manifest merging. [S] — [Advertising ID](https://support.google.com/googleplay/android-developer/answer/6048248?hl=en), [Android 13 changes](https://developer.android.com/about/versions/13/behavior-changes-13)

**Children**
- Child-only apps must not request `AD_ID` and may only use ad SDKs self-certified for Families. Mixed-audience apps must not send the ID for children or users of unknown age. [S] — [Families data practices](https://support.google.com/googleplay/android-developer/answer/11043825?hl=en)
- Families rule: ads that interfere with play, **including rewarded ads**, must be closeable after 5 seconds. [S] — [Developer Program Policy](https://support.google.com/googleplay/android-developer/answer/18977446?hl=en)

### Inferences
- Odds disclosure means an ad for a "random chest" must show its odds. "Double your coins" or "revive" avoids the issue.
- Target 13+ or older in Play Console and make sure art, icon and store text do not look child-directed; otherwise the Families rules apply.
- Use Google's UMP SDK at first launch and add a "Privacy options" button in Settings. It is free and needs no other vendor.
- Tell friends and testers never to tap live ads repeatedly. Register their phones as test devices.
- An app-open ad on launch is a poor first impression and should be avoided.

### Gaps
- The current wording of the Play "Contains ads" declaration and of the Data safety answers for the AdMob SDK was not retrieved.

## 6. Google Play service fee (as of December 2026)

### Takeaway
For a small developer the effective cut is about 15% nearly everywhere, whether under the new split (10% service + 5% billing in the US, UK and EEA) or the old small-developer tier (15% on the first $1M). It does not touch ad revenue.

### Cited Findings
- New model announced 4 March 2026 with the worldwide Epic settlement: the service fee is separated from the billing fee. [F] — [Android Developers Blog, Mar 2026](https://developer.android.com/blog/posts/a-new-era-for-choice-and-openness/)
- From 30 June 2026 in the US, EEA and UK: "the service fee starts at 10% on your first $1M (USD) in annual earnings", whatever billing is used. Google Play billing adds 5% in those regions. [F] — [Android Developers Blog, 24 June 2026](https://developer.android.com/blog/posts/expanded-billing-choice-and-lower-fees-on-google-play)
- Above $1M (not relevant at launch): 20% new installs, 25% existing installs, lower with the Games Level Up program; subscriptions 10%. [S for the 25%] — [EEA conditions page](https://support.google.com/googleplay/android-developer/answer/14659200), [F for the rest] — [March 2026 post](https://developer.android.com/blog/posts/a-new-era-for-choice-and-openness/)
- Rollout: US/EEA/UK 30 June 2026; Australia and Japan 30 Sept 2026; Korea, Türkiye and South Africa 31 Dec 2026; rest of world 30 Sept 2027. [S] — [Lower service fees help page](https://support.google.com/googleplay/android-developer/answer/16954621?hl=en). **Conflict:** the March post put Japan at 31 December. The help page is probably the later version.
- Until rollout, other markets (including India and Brazil, by inference from "rest of world") stay on 15% for the first $1M and 30% above. [S] — [Service fees](https://support.google.com/googleplay/android-developer/answer/112622?hl=en)
- The 15% tier is **not automatic**: create an account group, declare associated accounts and accept the terms. [S] — [15% tier enrolment](https://support.google.com/googleplay/android-developer/answer/10632485?hl=en)

### Inferences
- Budget 15% off the pre-tax price everywhere, then subtract your own income tax.
- Own-billing or web checkout saves at most the 5% billing fee and adds tax and support work. Not worth it at this scale.
- Complete the 15% enrolment before the first sale.

### Gaps
- Billing-fee rates outside the US/UK/EEA were not found, nor whether the new 10% tier also needs enrolment.

## 7. Worked revenue scenarios

### Takeaway
At 100 daily players this is pocket money. At 1,000 it is roughly $30–1,700 a month, with about $460 as the middle case. At 10,000 it is roughly $300–17,000, with about $4,600 in the middle. Getting and keeping the daily players is the hard part, not the ad setup.

### Cited Findings
- Retention benchmarks, 2025 data, iOS and Android combined, 16,262 games: median day-1 about 22%, day-7 just under 4%, day-30 about 0.7%; top 10%: about 40%, 11–12% and about 4%. [S; vendor] — [GameAnalytics via InvestGame](https://investgame.net/wp-content/uploads/2026/01/2026-01-20-Mobile_retention_benchmarks_2026.pdf), [GameDev Reports](https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game)
- Real small-developer numbers are scarce. One roundup reports a rewarded-only game earning about $2–10 a day from 100–500 rewarded impressions, i.e. about $20 per 1,000. [S; anecdote] — [youcanbuildtech](https://youcanbuildtech.com/studies/how-much-money-can-you-make-with-google-admob/)
- The same type of roundup lists a developer with about 50 downloads earning €0.22 in the first month or so. [S; anecdote] — [youcanbuildtech](https://youcanbuildtech.com/studies/how-much-money-can-you-make-with-google-admob/)

### Inferences
**Assumptions (ours).** eCPMs are anchored to section 2. Opt-in is loosely anchored to section 1. Purchase rates have **no source** and are guesses.

| Assumption | Low | Mid | High |
|---|---|---|---|
| Audience | mostly India/Brazil/SE Asia | mixed | mostly US/W. Europe |
| Daily players who watch a rewarded ad | 20% | 35% | 50% |
| Rewarded ads per watcher per day | 1.5 | 3 | 4 |
| Rewarded eCPM | $2 | $6 | $12 |
| Interstitials per daily player | 0 | 1.5 | 2 |
| Interstitial eCPM | – | $3.50 | $9 |
| Share of ads that actually load | 85% | 90% | 95% |
| Daily players who buy that day | 0.03% | 0.2% | 0.5% |
| Average purchase, before Play's 15% | $2 | $3 | $4 |
| **Ad revenue per daily player** | **$0.0005** | **$0.0104** | **$0.0399** |
| **Purchases per daily player, after fee** | **$0.0005** | **$0.0051** | **$0.0170** |

**Monthly revenue in US dollars (30 days, before income tax) [calc]**

| Daily players | Case | Rewarded | Interstitial | Purchases (net) | **Total** | Total if no interstitials |
|---|---|---|---|---|---|---|
| 100 | Low | 1.5 | 0 | 1.5 | **3** | 3 |
| 100 | Mid | 17 | 14 | 15 | **46** | 32 |
| 100 | High | 68 | 51 | 51 | **171** | 119 |
| 1,000 | Low | 15 | 0 | 15 | **31** | 31 |
| 1,000 | Mid | 170 | 142 | 153 | **465** | 323 |
| 1,000 | High | 684 | 513 | 510 | **1,707** | 1,194 |
| 10,000 | Low | 153 | 0 | 153 | **306** | 306 |
| 10,000 | Mid | 1,701 | 1,418 | 1,530 | **4,649** | 3,231 |
| 10,000 | High | 6,840 | 5,130 | 5,100 | **17,070** | 11,940 |

- Formula: daily players × 30 × (watch share × ads per watcher × eCPM ÷ 1,000 × load rate + interstitials × eCPM ÷ 1,000 × load rate + buy rate × price × 0.85).
- Cross-check: the GameAnalytics median of $0.032 would give about $96, $960 and $9,600 a month in ads. Our mid case is a third of that on purpose: it assumes few interstitials, no banners and one network. Our high ad case ($0.040) is just above the median.
- "No interstitials" assumes the same player count. If interstitials cost players, the real gap is smaller.
- **AdMob's $100 payout:** at 100 daily players the ad balance takes about 65 months (low), 3 months (mid) or under 1 month (high) to reach $100. At 1,000 it is about 6.5 months in the low case and under a month in the others.
- **Installs needed to hold a daily audience [calc from the retention curve, 90 days]:** with median retention one install gives about 2.2 player-days, so 1,000 daily players needs about **460 new installs every day**. With top-10% retention it is about 5.3 player-days and about 190 installs a day. For 10,000: about 4,600 or 1,900 a day.
- One install is therefore worth about 3 cents in the mid case with median retention (2.2 × $0.0155), or 8 cents with top-10% retention. Paid user acquisition is very unlikely to break even, so growth must be organic.
- One-time purchases fade: if all content is bought once, purchase income falls unless new installs or new packs keep arriving.

### Gaps
- No verified solo survivor-game postmortem with daily players and revenue was found. No sourced payer-conversion figure for this genre was found.

## 8. Hybrid model examples and prices

### Takeaway
Comparable games cluster at $2–3 per DLC and $5–10 for ad removal or a paid version. For this game: free with optional ads, a $2.99–4.99 "Supporter" remove-ads purchase, and $1.99–2.99 expansions.

### Cited Findings
| Game | Model | Prices seen |
|---|---|---|
| Vampire Survivors (App Store, Barbados storefront, undated) | Free, optional ads, paid DLC | Legacy of the Moonspell and Tides of the Foscari $1.99 each; Emergency Meeting and Operation Guns $2.99 each — [App Store](https://apps.apple.com/bb/app/id6444525702?l=en-gb) [S] |
| Brotato | Free with ads and purchases, plus a separate paid app | Premium $4.99, no ads or purchases; seen at $3.49 on sale — [Google Play Premium](https://play.google.com/store/apps/details?id=com.brotato.shooting.survivors.games.paid.android&hl=en) [S] |
| 20 Minutes Till Dawn | Free with ads, plus premium | $4.99 on Play, about $2.99 elsewhere — [Google Play](https://play.google.com/store/apps/details?id=com.Flanne.MinutesTillDawn.roguelike.shooting.fr.gp&hl=en_US&gl=US), [TouchArcade](https://toucharcade.com/2023/06/06/20-minutes-till-dawn-1-0-update-release-date-iphone-android-pc-free/) [S] |
| Pizza Hero | Free, forced ads, one-time removal | $4.99 — [MiniReview](https://minireview.io/arcade/survivor-io/games-like) [S] |
| Archero 2 | Free-to-play, heavy purchases | about $10 lifetime ad-free (reviewer) — [App Store](https://apps.apple.com/us/app/archero-2/id6502820653) [S] |
| Survive Squad | Free, forced ads | $9.99 ad removal (reviewer) — [App Store](https://apps.apple.com/us/app/survive-squad/id6443779468) [S] |

- Scale of the top end, for context only: Survivor.io passed $75M within about two months of its 2022 launch. [S; AppMagic estimate] — [mobilegamer.biz](https://mobilegamer.biz/two-months-in-survivor-io-passes-75m-from-37m-downloads/). Its ad/purchase split is disputed: outside guesses range from 50/50 to 67% ads. [S] — [Lancaric](https://lancaric.me/hybrid-casual-sssnaker-habby-post-idfa-ua/), [AppGoblin](https://appgoblin.info/apps/com.dxx.firenow)

### Inferences
- **"Remove ads" should mean "keep the rewards without watching"**, as Habby does. If the game only has optional ads, a plain removal has nothing to remove.
- **Remove ads is worth more than the ads it replaces [calc]:** $2.99 nets $2.54. In the mid case a regular ad-watcher yields about 2 cents a day, so the purchase equals about 120 active days of ads. $1.99 equals about 80 days. Offer it early and price it low.
- Suggested first shop: Supporter pack $2.99–4.99 (all rewarded perks without video, plus a cosmetic); expansion packs at $1.99–2.99; perhaps a bundle at $5.99–6.99. Use Play's local pricing for India, Brazil and South-East Asia.
- Avoid energy limits, gacha and paid power at launch. They need live operations, balancing and odds disclosure that a solo developer cannot easily sustain, and they work against the "fair game" positioning that Vampire Survivors used.
- **Suggested order:** (1) release free with no ads, or rewarded only; (2) measure day-1 and day-7 retention; (3) add the Supporter pack; (4) sell the first expansion; (5) test one interstitial after the results screen only if retention holds.

### Gaps
- Vampire Survivors' current Google Play DLC prices and Survivor.io's ad-free price were not found.
- How many players buy ad removal in comparable games is not public.
