# Mode 3 — The Ten Wards (Boss Rush) — design table

**Premise.** Beneath the Gloamfen lies the Undercroft, where the old lamplighters sealed what they could not kill behind ten warded doors. The wards are failing. Wick goes down, door by door, and puts each ward-keeper's prisoner out for good. At the bottom waits the thing the wards were built around: Wick's own unlit shadow.

**Run.** Ten levels in order; one boss per level, each in its own chamber. Starter choice before anything can hurt you (Stormcall, Ember Moths, Wickshot). Growth inside fights: the boss sheds **ward-shards** (XP crystals) when struck hard (every 4% of its health lost drops shards worth a fixed share of the level's XP budget) and helpers drop ordinary crystals; a full clear reaches roughly level 26–30 with one evolution by level 7–8. Between fights: a safe **intermission** (no hazards) that heals 50% of missing health, offers the trophy, then two card picks; the run is saved there. Defeat ends the run (results + replay). Level select from the first launch: starting at level N gives the hero level and the number of powers a full run usually has there: the player chooses 6 to 11 of the picks (more the deeper the start), the rest deepen what was chosen, and the trophies of every ward above are granted (as built; the first plan had 2 × (N−1) picks). At an intermission, a power of tier 3 or more that still lacks its evolution passive always finds that passive among the cards. Full runs and level-select attempts are recorded separately.

**Pacing targets.** L1–3 ≈ 1.5–2.5 min each, L4–6 ≈ 2–3 min, L7–9 ≈ 2.5–3.5 min, L10 ≈ 4–5 min; full run 20–30 min.

**Rules that apply to every boss.** Every damaging attack is a hazard (`sim.addHazard`) or a visible projectile with a mark, warning ≥ 0.7 s (L1–3 ≥ 0.9 s), drawn above every effect. Attacks follow a per-phase rhythm (`BossSpec.rhythm`) with small variation (`vary` 0.15–0.3), never a pure random draw. No attack fills the whole arena without a marked safe zone. Invulnerability only during the entrance (≤ 3.5 s) and at most 1.5 s at a phase change. Hazard kinds: level × 100 + n.

## The table

| # | Boss | Core idea | What it demands | Movement | Phases | Arena (mechanic) | Trophy |
|---|---|---|---|---|---|---|---|
| 1 | **Mossjaw, the Lantern Toad** | Every shape tells you where to stand | Reading warnings: circle → step out, line → step aside, cone → step behind | Hops between five lily pads only (the pad it will land on glows first) | 1 | **The Lily Cistern**: shallow water slows the hero ×0.7 except on the stone ring path and the pads; the toad only lands on pads | **Pad-Hopper**: +10% move speed; 0.6 s of untouchability after a hit is extended to 0.9 s |
| 2 | **The Tallow Abbess** | Kill the candles before their hymn ends | Target priority | Glides slowly on a wax trail; never chases | 1 | **The Wax Chapel**: rows of pews block movement and stop candle rays (cover) | **Snuffer's Mercy**: helpers and summons take +25% damage from you |
| 3 | **Sexton Marrowbell** | Hazards that go off later, in an order you must read | Delayed strikes; reading fuse timers | Walks between graves; stops to sow | 1 | **The Belled Yard**: four iron lamp-posts; standing beside an unlit post 1 s lights it, and a lit post silences every bell within 140 for 12 s | **Gravebell**: every 8 s a bell drops where you stand and rings 1.2 s later for 60 damage to foes |
| 4 | **Sir Pellam, the Iron Prior** | It is armoured where it faces | Flanking: get behind; later, face it | Plods, turns slowly toward the hero (limited turn rate) | 2 | **The Prior's Yard**: four stone pillars; a shield charge into a pillar stuns him 2.5 s (×1.5 damage) | **Iron Vow**: take 20% less damage from anything in front of you (the way you walk) |
| 5 | **Veyra of the Hundred Panes** | Only one of her is real | Finding the true body among reflections (only she casts a shadow) | Blinks between mirror points; reflections shuffle | 2 | **The Mirror Hall**: eight panes on the rim reflect her prism beam (the bounce is drawn) | **Pane of Truth**: your skills prefer the strongest foe in reach over the nearest |
| 6 | **Grist, the Ash-Miller** | The ground itself moves | Walking against a turning floor; hazards ride the floor | Stands at the hopper on the rim; walks the rim in phase 2 | 2 | **The Millstone**: the floor turns (carries the hero); grooves ride it; the hopper chute is fixed | **Millwheel**: +1 projectile turn: orbiting and returning skills +15% damage, area +10% |
| 7 | **Canticle, the Organ-Saint** | Remember the order, then follow it | Memory of a sequence | Fixed at the organ (P1–2); walks its pipes out (P3) | 3 | **The Choir Rotunda**: six floor sectors that sound a note each; held notes stay as hazards in P2 | **Last Hymn**: every 5th skill cast echoes once for 50% damage |
| 8 | **Mother Sorrel, the Briar Queen** | Space is the resource: win it back | Managing space that shrinks; clearing it by killing blooms | Rooted in P1; uproots and walks dragging a thorn trail in P2–3 | 3 | **The Overgrown Conservatory**: thorn growth spreads from the rim on marked lanes and stays; killing a bloom burns back thorn within 160 | **Thornward**: foes that touch you take 30 damage and are slowed 1 s |
| 9 | **The Wyrd Three** (Brannoch, Síle, Old Murrin) | Three bodies, one life, taking turns | Tracking several threats; reading whose turn it is | Each their own: Brannoch plods, Síle darts, Murrin drifts at range | 3 | **The Loom Room**: threads between the three are walls when strung; cut a thread by damaging its anchor | **Three-Fold Cord**: one more card offered at every intermission pick (4 instead of 3) |
| 10 | **Umbra, the Wick Unmade** | Your own movement is its weapon | Steering: you place its attacks by where you stand; then all you learned, at once | Mirrors the hero through the centre (P1), stalks (P2), anchors (P3), everywhere (P4) | 4 | **The Undercroft Heart**: transforms each phase (mirror floor → lamps out → the ten doors → the collapsing wick) | — (the last ward) |

## Attack patterns, warnings and counters

*(The plan as first written. What the second audit changed is listed at the end of this document.)*

Warning times are design targets; the measured values are in the tests and PROGRESS.md.

### 1 · Mossjaw, the Lantern Toad (HP base 2600)
Lore: a toad that swallowed a ward-lamp and grew around it. Its belly still glows; it croaks the lamp's last hymn.
Rhythm P1: tongue, tongue, hop, croak (vary 0.2).
1. **Tongue lash** — a straight marked line from its mouth to the hero (half-width 22, 1.1 s). *Counter:* step sideways.
2. **Belly flop** — it leaps to the glowing pad nearest the hero; the landing circle (r 90) shows 1.3 s. It then sits stuck 2 s (takes ×1.5). *Counter:* step out of the circle, then punish.
3. **Croak** — a cone in front of it (90°, 300 long, 1.0 s) that hurts and shoves. *Counter:* get behind or beside it.
Entrance: surfaces from the water with its belly-lamp lit. Defeat: the lamp floats free and goes out.

### 2 · The Tallow Abbess (HP base 3400)
Lore: an abbess who kept vigil so long she became candle. She still lights her sisters, and every finished hymn burns brighter.
Rhythm P1: kindle, drip, trail, drip.
1. **Kindle the sisters** — lights three Tallow Candles (helpers, 90 HP, stationary) at chapel sconces. A candle that lives 7 s finishes its hymn and fires a **Vesper ray**: a marked line candle → hero (half-width 26, 1.0 s); pews stop it. *Counter:* kill candles (priority) or put a pew between.
2. **Wax drip** — five small circles (r 46) around and ahead of the hero, 1.0 s. *Counter:* move through the gaps.
3. **Hot trail** — she glides a marked path (shown 1.0 s) leaving molten wax (slows ×0.6, 8 dps while standing in it, 6 s). *Counter:* don't stand in it; it cuts the chapel.
4. **Snuff** — when two or more candles are lit, a circle on her (r 150, 1.2 s) as she drinks their light (the candles go out, she heals 4% per candle). *Counter:* step out; killing candles first denies the heal.

### 3 · Sexton Marrowbell (HP base 4200)
Lore: the gravedigger of the warded yard. He buries bells instead of the dead, and they ring when he says.
Rhythm P1: sow, shovel, sow, toll.
1. **Sow bells** — throws 5 bells that stick in the ground, each with a visible fuse ring (1.6 / 2.4 / 3.2 s, different bell sizes); each rings a circle r 70. *Counter:* read which goes first; walk where one has already rung.
2. **Toll** — rings his hand-bell: every sown bell's fuse drops to 1.0 s (shown by all fuse rings snapping). *Counter:* clear the bells' circles at once.
3. **Shovel toss** — lobs grave-dirt at where the hero will be in 1 s (leads the hero), circle r 60, 1.0 s. *Counter:* change direction.
4. **Grave rise** — a line of three grave mounds bursts toward the hero (successive circles along a line, 0.9 s each, 0.25 s apart). *Counter:* step off the line.
Lit lamp-posts silence bells near them (arena mechanic).

### 4 · Sir Pellam, the Iron Prior (HP base 6500)
Lore: a knight who swore to guard the door and never turned his back on it. He never has; his back is all he cannot guard.
Armour: hits from within ±65° of his facing deal 20% (phase 1). Turns 1.2 rad/s.
Rhythm P1: sweep, bash, sweep, heelkick (vary 0.2). P2: sweep, javelin, bash, javelin, guardflip.
1. **Halberd sweep** — a 140° arc in front (r 170, 1.0 s). *Counter:* be behind him.
2. **Shield charge** — a marked line ahead (0.9 s, 520 long); stunned if he meets a pillar. *Counter:* step aside; bait him into a pillar.
3. **Heel kick** — if the hero lingers behind him > 2 s: circle r 90 behind him, 0.8 s. *Counter:* keep circling, don't park.
4. **Javelins** (P2) — throws two javelins along marked lines that stay stuck as short walls 6 s. *Counter:* step aside; mind the walls.
5. **Turnabout** (P2 opens with it) — he reverses his armour: his **back** is now armoured and his front is bare, and his sweeps get faster. *New problem:* you must now fight face to face and dodge forward attacks.

### 5 · Veyra of the Hundred Panes (HP base 7000)
Lore: a duchess who would only look at herself. The ward made her reflections real enough to fight.
Reflections (helpers): copies of her, 1 HP each... a reflection takes no damage but cracks after 60 damage dealt to it and vanishes; only Veyra casts a shadow on the floor and only she has a lantern glint. Hitting reflections wastes damage.
Rhythm P1: panes, shuffle, prism, panes. P2: kaleido, panes, prism, shuffle, shards.
1. **Pane volley** — every image (real and reflections) throws a glass shard along a marked line at the hero (1.0 s). *Counter:* find the gap between the lines.
2. **Shuffle** — all images blink and swap places (0.6 s flash): track the shadow.
3. **Prism beam** — the real Veyra fires a beam that bounces off a rim pane (the whole bent path is marked 1.2 s). *Counter:* read the bounce.
4. **Kaleidoscope** (P2) — five images circle the centre and each fires in turn (marked lines in a turning order). *Counter:* move with the gap.
5. **Glass rain** (P2) — falling panes: three large circles at once (r 80, 1.1 s). *Counter:* step out.

### 6 · Grist, the Ash-Miller (HP base 8000)
Lore: the miller ground the bones of the dead fen into ash for the wards. Now the stone grinds on with no one to stop it.
Floor: turns at 0.22 rad/s (hero carried; walking against it is slower).
Rhythm P1: chute, groove, sack, groove. P2: lever, chute, groove, sack, split.
1. **Ash chute** — a fixed lane from the hopper toward the centre fills with ash (marked 1.2 s, lasts 3 s); the floor carries the hero toward it. *Counter:* walk against the turn.
2. **Grooves** — three radial groove lines on the floor flare (1.2 s); they turn with the floor. *Counter:* stand between grooves, moving with them.
3. **Flour sack** — a thrown sack (circle r 70, 1.0 s) leaves a choking cloud that rides the floor (hurts while inside, 2 s). *Counter:* step out, watch it come round.
4. **Lever** (P2) — reverses the floor (announced 1.5 s with the lever's clank and arrows on the floor). *Counter:* change your footing.
5. **Split** (P2) — the inner disc (r < 220) and the outer ring turn opposite ways for 8 s; the seam is marked. *Counter:* pick a ring and keep to it; crossing the seam throws you.

### 7 · Canticle, the Organ-Saint (HP base 11000)
Lore: a saint whose body is an organ. It remembers every hymn sung in the Undercroft and asks you to sing them back.
Floor: six sectors around the organ; each sector has its own note and colour.
Rhythm P1: canticle, notes, canticle, chord. P2: canticle, held, reprise, notes, chord. P3: march, canticle, reprise, notes, held.
1. **Canticle** — shows 3–5 sectors lighting one after another (0.6 s each, with their notes), then after 0.8 s they erupt in the same order 0.5 s apart (each sector also glows hot 0.7 s before it erupts). *Counter:* remember the order; stand in a sector that has already erupted or is not in the song.
2. **Reprise** — the same, but erupts in reverse order. *Counter:* go to where the song began.
3. **Chord** — three sectors at once (1.2 s). *Counter:* any other sector.
4. **Note orbs** — four slow homing notes (seek for 3 s then fly straight), each with a marked trail ahead. *Counter:* outrun and turn sharply.
5. **Held notes** (P2) — the last sector of each song stays sounding as a hazard for 8 s. *Counter:* fewer safe sectors; plan routes.
6. **Processional** (P3) — it walks out from the organ; sectors now light in **rows** across the hall following it. *Counter:* memory plus a moving boss.

### 8 · Mother Sorrel, the Briar Queen (HP base 12500)
Lore: a gardener who fed her roses on ward-light. They never stopped growing.
Thorn: marked lanes from the rim grow thorn that stays (touching it: 10 damage, slowed). Blooms (helpers, 150 HP) open on the thorn; killing one burns back all thorn within 160.
Rhythm P1: creep, bloom, snare, creep, pollen. P2: drag, creep, wheel, bloom, snare. P3: overgrow, wheel, bloom, creep, snare.
1. **Creeping thorn** — three lanes from the rim inward (marked 1.2 s), become thorn walls. *Counter:* stay out of the lanes; keep space open by killing blooms.
2. **Bloom** — two blooms open on thorn and spit seeds (marked lines, 0.9 s) until killed. *Counter:* kill blooms (also reclaims ground).
3. **Root snare** — a marked circle at the hero (r 60, 1.0 s) that roots him 1.2 s and hurts. *Counter:* step out.
4. **Pollen gust** — a marked wide lane (1.1 s) that pushes the hero toward the thorn. *Counter:* step out of the lane or face away from the thorn.
5. **Rose wheel** (P2+) — four thorn spokes turn slowly around her (marked rotating lines; the leading edge warns 0.8 s). *Counter:* walk with the gap.
6. **Drag** (P2) — she uproots and walks; her path leaves a thorn trail. *Counter:* do not let her wall you in.
7. **Overgrowth** (P3 opens with it) — the outer third of the hall becomes thorn (marked 2 s); only blooms reopen it.

### 9 · The Wyrd Three (shared HP base 15000)
Lore: three sisters who spun the threads that tie the wards together. Cut one thread, the other two pull tighter.
Brannoch (hammer, slow), Síle (needle, fast), Old Murrin (weaver, ranged). One health pool (each body passes its damage to it). They act in turn; a coloured crown above the one whose turn it is.
Rhythm P1: B-slam, S-dart, M-thread, B-slam, S-dart. P2: M-thread, S-dart, B-quake, M-weave, S-dart. P3: all act together.
1. **Brannoch: slam** — a marked line in front of her (half-width 50, 380 long, 1.1 s). *Counter:* step aside.
2. **Síle: needle darts** — three quick dashes, each to a marked point near the hero (0.7 s each), leaving a needle line for 3 s. *Counter:* keep moving; don't get boxed by needle lines.
3. **Murrin: thread** — strings a thread between two sisters (marked 1.0 s); the strung thread is a wall that hurts on touch until its anchor sister takes 300 damage. *Counter:* stay out of the triangle; cut threads.
4. **Brannoch: quake** (P2) — three expanding cracks from her (marked lines that extend). *Counter:* step out of their path.
5. **Murrin: weave** (P2) — threads all three together into a triangle that slowly shrinks toward its middle. *Counter:* get out of the triangle before it closes.
6. **Together** (P3) — the three act at once on a shared count (each telegraph keeps its colour). *Counter:* tracking three threats.

### 10 · Umbra, the Wick Unmade (HP base 30000)
Lore: every ward was a lamp, and every lamp casts a shadow. Umbra is Wick's — what he would be if the light went out.
Signature: **Mirrorstep** — in phase 1 Umbra stands at the hero's position mirrored through the centre; you place it by where you stand, and to reach it with short-range skills you must come to the middle.
Ultimate: **Lights Out** (P4) — the arena goes dark except a small light around the hero; Umbra marks the whole floor except the four lamps Wick has relit this phase; stand in a lit lamp's circle.
Rhythm P1: mirror-mark, beam, trail, mirror-mark, beam. P2: stalk, snuff, grasp, beam, trail. P3: doors, grasp, trail, snuff, doors. P4: lights-out, mirror-mark, grasp, beam, doors.
1. **Mirror marks** — a circle marks at Umbra's feet and the same circle at the hero's (r 70, 1.0 s). *Counter:* step aside (and it steps with you).
2. **Shadow beam** — a line from Umbra through the centre to the hero (1.1 s). *Counter:* step off the line.
3. **Trail of ash** — the path the hero walked in the last 2 s erupts in order (marked as it is laid). *Counter:* don't double back.
4. **Stalk** (P2) — Umbra stops mirroring and walks after the hero; the arena's lamps go out and the light shrinks; standing by a lamp 1 s relights it (a lit lamp is a circle Umbra won't enter). *New problem:* light management.
5. **Snuff** (P2) — puts out the lamp nearest the hero (marked circle at it, 1.0 s). *Counter:* leave the lamp, relight another.
6. **Grasping hands** (P2) — hands rise in a spreading pattern from Umbra (successive marked circles outward, 0.8 s each). *Counter:* move across the spread.
7. **The Ten Doors** (P3) — ten doors open on the rim, one per ward: each opening door marks a lane across the arena from it (1.2 s), several in turn. *Counter:* read the order of doors.
8. **Lights Out** (P4 ultimate, then every 25 s) — see above.
P3 transforms the arena (doors on the rim); P4 transforms it again (the floor cracks into a ring that shrinks to r 300 while the four lamps stand inside).
Defeat: Umbra folds back into Wick's shadow; every ward-lamp in the Undercroft lights; dawn light falls through the shaft.

## Card pool for The Ten Wards

Shared actives offered: Stormcall, Ember Moths, Wickshot (starters), Sunlance, Moonglaive, Will-o'-Wisps. Left out (built for crowds): Hush Bell, Cinder Flask. Shared passives: Bright Wick, Quick Hands, Wide Glow, Fleet Boots, Hearthstone. Left out: Moth Charm (nothing to farm). Rebalance in this mode only (by `damageMod` on source): Stormcall ×1.15 (spare bolts already stack on a lone target), Ember Moths ×1.35 on bosses, Wickshot ×1.0, Sunlance ×1.2 and its charge shortened, Moonglaive ×1.25, Wisps ×1.2.

**Exclusive actives (5 tiers each):**
- **Wardbreaker** — a sigil marks the boss; every 3 s it detonates for damage that grows with how long the boss has been marked by you without you being hit (tiers: dmg 40→120, max stacks 3→6, T5: detonation spreads a brittle mark: +10% damage taken for 3 s).
- **Lamplighter's Hook** — a hook flies to the boss and pulls Wick a short way toward it (or away when the hero moves away), dealing damage; tiers add damage, a second hook, a stun at T4 (0.4 s, once per 8 s), T5 the hook leaves a chain that deals damage over time.
- **Vigil Flame** — a slow flame that grows while Wick stands still (or nearly) and is spent in a burst when he moves (risk/reward): 30→180 damage, r 90→160.

**Exclusive passives:** **Steady Hand** (+8% damage per level while no hit has been taken for 5 s), **Ward-Sense** (blows land 5% softer, and +4% move speed while a hazard is marked under you, per level; it never stretches the marks, because a boss's own swing keeps its timing).

**Exclusive evolution:** **Dawnward** = Wardbreaker T5 + Steady Hand: the sigil never fades; every detonation also strikes every helper; hit-free stacks are kept through one hit.

**Trophies** (one per boss, listed above) are offered on their own card at each intermission and are permanent for the run.

## Audit (before implementation)

Compared against the ten new bosses, Noctua (drift + shard volleys + shot rings + dive + crossing beams + spiral), the Snuffer (slam + summons), the Quencher (inhale pull + breath lane + counter stagger), the Whitestag (charges leaving pillar walls), the Tarnmother (under the ice, breach, fan, tail band, floes, undertow), Auld Cairn (blocking boulders, stomp bands, roll, steal the ring) and the Winter Coil (a body that is a wall, sweeping breath, eggs, braziers as shelter, Stillwinter, burrow).

| Boss | 1 What is unique | 2 How you recognise attacks | 3 How you counter | 4 Same fight elsewhere? | 5 Same under new art? |
|---|---|---|---|---|---|
| Mossjaw | a fight about telegraph shape: one attack per shape, landing spots pre-announced by glowing pads | line / circle / cone marks, pad glow | step aside / out / behind | No: Noctua mixes volleys and rings; no boss lands only on pre-lit points | No: the pad-only movement and the cone-behind lesson are not elsewhere |
| Tallow Abbess | helpers are clocks: kill them before their hymn completes; pews are cover | candles' hymn rings fill; lines from candles | kill candles, use pews | The Snuffer summons fodder; no helper is a countdown; Hushflake shields — different (no timer, no cover) | No |
| Sexton Marrowbell | layered fuses: hazards placed now, firing later in a readable order; lamp-posts defuse | bell sizes + fuse rings, toll snap | read order, light posts | Cairn's bands are sequential but fixed in place around him and immediate; nobody leaves timed mines | No |
| Iron Prior | directional armour; turn rate is the opening; P2 inverts the rule | facing, front arc, charge line | flank, bait charges into pillars, then face him | No boss has facing armour | No |
| Veyra | a hidden real target among copies, told by shadow | shadow + glint; bounce path | track the real one, read the bounce | No decoys anywhere in the game | No |
| Grist | the floor moves the hero and the hazards | arrows on the floor, groove flares, chute | walk against/with the turn | Wind lanes push (Mode 2) but the ground never turns; hazards never ride the floor | No |
| Canticle | memory: the warning is a sequence to remember | sectors light with notes, hot glow before eruption | remember order, stand where it has erupted | No sequence memory elsewhere | No |
| Mother Sorrel | territory: thorn stays; killing blooms reclaims it | lanes marked from rim, blooms | keep space, kill blooms | Boulders/pillars block briefly (Mode 2) but never accumulate; no reclaim | No |
| Wyrd Three | three bodies sharing one life acting in turns; threads between them | coloured crown on the acting sister; thread marks | track turns, cut threads | Coil is one body; no multi-body turn-taking boss | No |
| Umbra | the boss mirrors the hero, so the hero places it; light management; doors | mirror position, trail marks, lamp light | steer it, relight lamps, read doors | Coil braziers are shelter from one ultimate; here lamps are relit under attack and are the ultimate's only safety, and the mirror steering is unique | No |

Redesigns made during this audit: the Abbess's candles were first "shield the boss" (too close to the Hushflake's threads) — now they are countdowns with cover; Sexton's first idea was burrowing (the Tarnmother and the Coil burrow) — replaced by sown fuses; Umbra's P3 first replayed earlier bosses' attacks — replaced by the Ten Doors so it keeps its own identity.

## Audit (after implementation)

Repeated on the finished build (v2.5.0) by a reviewer who had not designed or built the bosses, from the code, contact sheets of every attack, and small experiments on the real simulation. All ten met the brief's minimum phases and patterns. What it found, and what was done:

| Finding | Seriousness | What was changed |
|---|---|---|
| **Umbra / the Winter Coil (Mode 2):** both had lights you stand by to light, an attack that puts one out, and a whole-floor blow survived only beside a lit light | must change | **Lights Out** now turns on Mirrorstep, which no other boss has: Umbra mirrors Wick through the centre, and the wave breaks only if Wick leads *Umbra* into a lit lamp |
| **Umbra's Ten Doors** never crossed the middle, so nobody had to read them | must change | every volley now has two lanes through the middle and two on either side of it; standing still is hit everywhere, a walking player always gets out |
| **Mother Sorrel's second snare** landed while the first still held Wick; bloom seeds were quicker than the root | must change | nothing new is aimed at Wick while he is rooted, nor just after |
| **Sorrel's drag** hurt after its mark had gone and outside it | must change | the mark is as wide as her body and stays until she has passed |
| **Umbra's blink** could land on Wick with no warning; the shelter ring was drawn larger than the rule | must change | no contact damage just after a blink; the ring is drawn at the radius that is tested |
| **Umbra / Sexton:** the same four lamp-posts lit by standing beside them | worth changing | the Sexton's posts catch when Wick runs past, burn 7 s, then smoulder 5 s |
| **Sexton's toll** changed little | worth changing | it follows every second sowing and halves what is left on each fuse (never under 0.9 s, never without a way out) |
| **Abbess's drip / Sexton's sowing / Noctua's shards:** circles scattered about Wick | worth changing | the wax now falls drop after drop along a line from her sleeve |
| **Abbess / Canticle:** two pale, veiled women under a crown of upright candles or pipes | worth changing | the Abbess is stooped, melting and off centre, in tallow yellow and smoke brown |
| **Veyra's kaleidoscope / Noctua's crossing beams** | worth changing | her lanes bounce off the panes on the rim |
| **Umbra's beam / Mossjaw's tongue** | worth changing | it fires both ways at once through Umbra, the whole line marked |
| **Umbra's face** (pointed hat, black face, glowing eyes) recalled a character from another game | worth changing | a guttering flame behind cracked lantern glass takes the place of the face |
| **The Wyrd Three** stood in one heap in phase 3, too close for a thread, so "three at once" was two | worth changing | they first take three places around Wick; slam, dart and thread all happen |
| Readability: Umbra covering Wick in phase 2; Brannoch acting from behind the HUD; Grist's live fire darker than his bare furrows; small bell tallies; phase banners over the next attack; lightning over the boss's hands | worth changing | each changed; banners stay two seconds in this mode and leave when a boss falls; the player's lightning is drawn at 45% here |

Judged fine and left alone: Grist's grooves beside the Wyrd's quake (one rides the floor, the other runs out along it); the Sexton's rising graves beside Umbra's ash; Sorrel's thorn beside the Whitestag's pillars (thorn stays and is won back); Pellam's charge beside the Whitestag's; Pellam's armour (by direction) beside the Bergback's and Auld Cairn's (by warmth). Several bosses share "a marked lane towards Wick: step aside"; each uses it differently (a pillar to bait, a bounce, a wall it leaves, a thread to cut), and the lane is the game's basic danger mark.

**One boss, one demand, as built.** Mossjaw: read a shape. Abbess: kill the candles in time. Sexton: read an order of fuses. Pellam: be on the side without plates. Veyra: find the one with a shadow. Grist: walk against the floor. Canticle: remember an order. Sorrel: win space back. The Wyrd Three: know whose turn it is. Umbra: move it by moving yourself.

### Where the build differs from the design above

- **Health** was set by measuring whole descents, not by the figures in the headings: each level's own base times `BOSS_HP_MUL` in `game/src/modes/bossrush/data.ts`. The Wyrd Three pass on only part of the damage each body takes, and Sorrel takes less the more of the floor her thorn holds; both act as health when tuning.
- **Pellam** changes the side of his plates at *every* turnabout, not once. **The Sexton** has two phases; the rising graves belong to the second. **Mossjaw's** croak is 270 long with 1.35 s of warning. **The Abbess** heals 2% per candle, and her candles sing again, stronger, if left alone.
- **Later phases** repeat some attacks in a heavier form (a second bounce of the prism, a second sack, a second snare). Sexton, Grist, Sorrel and Umbra hurt on contact.
- Measured fight times are in PROGRESS.md.
- The Sexton's posts, the Abbess's drip and look, Veyra's kaleidoscope, the Wyrd Three's shared turn and Umbra's beam, doors, face and Lights Out are as the audit table above says, not as the sections above first planned them.
