# GOLDEN GATE: FOGFALL — game description kit

Copy the part you need. Everything below is accurate for build **1.1.0** (two levels).

---

## 1. One-liners

Pick one for a link preview, a portfolio card or the top of a page.

- **Twelve minutes on the deck. Eight minutes below it. One bridge that does not want to let go.**
- **Hold the Golden Gate for twelve minutes. Then go down and hold it again.**
- **A two-level action roguelite about a bridge, the fog that walks it, and the tide underneath.**

---

## 2. Elevator pitch (≈50 words)

> *Golden Gate: Fogfall* is a fast, atmospheric action roguelite that runs entirely in your browser. Hold the bridge deck for twelve minutes against the fog and its four apex creatures — then descend into the flooded undercroft for an eight-minute second shift. Four wardens, seven weapons, permanent progression, no installs.

---

## 3. Short description (≈120 words — cards, itch.io short field, Discord)

> The fog came in with the tide, and it has been walking the Golden Gate Bridge ever since. You are the last relief warden on the span: twelve minutes, four apex creatures, and a deck that keeps filling with things that used to be weather.
>
> Break the Fogfather and the bridge opens **underneath** you. Level 2 — *The Undercroft* — is eight minutes below the deck, where the old pump station is dragging the bay up through the span. New hostiles, three new apex creatures, and an undertow that pulls you toward it.
>
> Four wardens. Seven weapons with final forms. A permanent Armory. One folder, no install, no account, no network.

---

## 4. Full description (store page / portfolio page)

### GOLDEN GATE: FOGFALL

**The fog came in with the tide. It has been walking the span ever since.**

You are the last relief warden on the Golden Gate Bridge. For twelve minutes, the deck is yours to hold. The fog sends waves across the span, the tide changes every ninety seconds, and at the three, six, nine and twelve minute marks something apex-sized comes up out of the weather to take the bridge from you.

Then you kill the Fogfather — and find out the fog was never the source. The flood is. Below the deck, an old maintenance pump station is still running backwards, dragging the whole bay up through the bridge.

**Two levels, two shifts.**

- **Level 1 — THE SPAN.** Twelve minutes on the deck. Four apex creatures, ending with the Fogfather.
- **Level 2 — THE UNDERCROFT.** Eight minutes *below* the deck. Flooded steel, red work lamps, three new apex creatures — the Pumpwright, the Lampwright and the Undertow — and hostiles that split, charge and light you up. Clearing Level 1 unlocks it, and it stays unlocked.

**Every run is a build.** Kill creatures, collect sparks, level up, and choose one of three upgrade cards. Carry five weapons and five passives. Every weapon has a mastered final form at level five. Dash has real invulnerability frames. The Beacon Pulse deletes every enemy bullet near you. Red rings and dashed lines are attack tells, not decoration.

**Death still pays.** Bridge Scrip survives every run, win or lose, and buys permanent upgrades in the Armory — more hull, calmer cooldowns, an automatic revive, a head start on your signature weapon. Nightmare difficulty unlocks after your first victory, and it is exactly as friendly as it sounds.

**Built to run anywhere.** The whole game is one folder of HTML, CSS and vanilla JavaScript. No engine, no libraries, no downloads. The bridge, the wardens, the creatures and every sound are drawn and synthesized live in the browser — the game loads no image or audio files at all, and the only pictures in the folder are the screenshots. Progress saves locally. It works offline.

**Contents**

- 2 levels with separate clocks, tides, best scores and apex rosters
- 4 playable wardens with different bodies, weapons and perks
- 7 weapons × 5 levels each, every one with a mastered final form
- 10 passive upgrades and 3 difficulties
- 10 hostile species and 7 multi-phase bosses
- 8 permanent Armory upgrades paid for with Bridge Scrip
- A bestiary, a service record and 10 commendations
- 1600×900 hand-drawn-looking bridge art built entirely from Canvas shapes
- Procedural Web Audio: ocean, rain, music and every sound effect, generated live

**Play time:** 12 minutes for a Level 1 run, 8 for Level 2, roughly 25 minutes for a full clear.

**Controls:** WASD / arrows to move · mouse to aim · hold LMB to aim manually (auto-fire is on by default) · Space to dash · E for Beacon Pulse · 1/2/3 to pick upgrades · R to reroll · Esc to pause · M to mute.

---

## 5. Feature list (scannable, for a page or a slide)

- **Two self-contained levels** — the 12-minute span and the 8-minute undercroft
- **4 wardens** — Warden, Spark, Titan, Ghost: different HP, speed, crit, dash and starting weapon
- **7 weapons** — rivet rifle, chain coil, cable whip, fog lantern, seeker drone, shock mines, scrap cannon
- **Mastered final forms** — every weapon transforms at level 5
- **10 passives** — overclock, heavy rounds, plating, coolant, leech, and more
- **7 bosses** — four above, three below, each with a phase break at half health
- **10 hostile species** — from fog motes to tidewretches that split when they burst
- **Permanent progression** — 8 Armory upgrades bought with scrip that survives death
- **3 difficulties** — Cadet, Warden, Nightmare
- **10 commendations**, a bestiary and a per-level record
- **Zero assets** — all art, animation and audio generated by code
- **Offline, single folder, no install, no account**

---

## 6. Technical description (for the Webbutveckling 2 submission / portfolio)

> *Golden Gate: Fogfall* is a complete browser game written from scratch in **vanilla JavaScript (ES6), HTML5 and CSS** — no game engine, no frameworks and no third-party libraries.
>
> The project is split by responsibility: `data.js` holds all balance and content as data; `game.js` builds the stage art, save system and core utilities; `logic.js` runs the simulation (player, weapons, enemies, bosses, progression); `render.js` draws everything to a single 1600×900 Canvas 2D context; `ui.js` handles menus, HUD, input and the main loop; `audio.js` synthesizes all sound with the Web Audio API.
>
> Rendering is procedural: the bridge, the undercroft, the four wardens and every creature are drawn with Canvas paths, gradients and cached glow sprites. All audio — the ocean bed, the rain, the music and every sound effect — is generated from oscillators and filtered noise, so the game loads **no image or audio files** and works offline from a single folder.
>
> A fixed 1600×900 stage is scaled as one unit to any window and to fullscreen. The main loop uses a delta-time update with capped frame steps, hit-stop and slow-motion multipliers. Performance is kept stable by capping particles, bullets and enemies, reusing glow/fog sprites from caches, and pooling arrays instead of allocating per frame. Progress is stored in `localStorage` with a versioned save object that merges defaults, so older saves keep working after content updates.
>
> The UI is keyboard- and mouse-driven, with focus styles, ARIA live regions for toasts and tips, and a pause-on-blur / pause-on-tab-hide policy so a run is never lost to a stray window switch.

**By the numbers:** ~7,800 lines of JavaScript across six files, ~950 lines of CSS, 7 weapons, 10 passives, 10 enemies, 7 bosses, 2 levels.

---

## 7. Svenska

### Kort (≈70 ord)

> **Golden Gate: Fogfall** är ett atmosfäriskt action-roguelite som spelas direkt i webbläsaren. Håll bron i tolv minuter mot dimman och dess fyra toppmonster — och fortsätt sedan ner under däck i åtta minuter, där det gamla pumpverket drar upp hela bukten genom bron. Fyra warden, sju vapen, permanent uppgradering och två nivåer. Inget installationsprogram, inget konto, inget nätverk.

### Full (≈230 ord)

> **GOLDEN GATE: FOGFALL**
>
> Dimman kom med tidvattnet. Sedan dess har den gått på bron.
>
> Du är den sista avlösningen på Golden Gate-bron. I tolv minuter är däcket ditt att hålla. Dimman skickar vågor över bron, tidvattnet skiftar var nittionde sekund, och vid tre, sex, nio och tolv minuter kommer något stort upp ur vädret för att ta bron ifrån dig.
>
> När Fogfather faller visar det sig att dimman aldrig var källan — det är vattnet. Under däck ligger det gamla pumpverket och pumpar fortfarande upp bukten genom bron. **Nivå 2: The Undercroft** är åtta minuter under däck, med nya fiender, tre nya toppmonster och en undervattensström som drar dig mot sig.
>
> Varje runda blir ett bygge: döda, samla gnistor, gå upp i nivå och välj ett av tre uppgraderingskort. Fem vapen och fem passiva förmågor, och varje vapen får en mästarform på nivå fem. Dash har riktiga immunitetsrutor. Beacon Pulse raderar fiendens kulor. Röda ringar och streckade linjer är attacker — inte dekoration.
>
> Bridge Scrip överlever varje runda, även de du förlorar, och köper permanenta uppgraderingar i Armory. Nightmare låses upp efter första segern.
>
> Allt är byggt från grunden i HTML, CSS och vanilla JavaScript. Inga motorer, inga bibliotek, inga filer att ladda ner — bron, karaktärerna, monstren och varje ljud skapas direkt i webbläsaren. Framstegen sparas lokalt och spelet fungerar offline.

### Funktionslista (svenska)

- **2 nivåer** — bron (12 min) och undervåningen (8 min), med egna klockor, tidvatten och toppmonster
- **4 spelbara warden** med olika kroppar, startvapen och egenskaper
- **7 vapen** med fem nivåer var och en mästarform
- **10 passiva uppgraderingar** och **3 svårighetsgrader**
- **10 fiender och 7 flerfasiga bossar**
- **8 permanenta Armory-uppgraderingar** för Bridge Scrip
- **Bestiarium, statistik och 10 utmärkelser**
- **Inga tillgångsfiler** — all grafik och allt ljud genereras av kod
- **Offline**, en mapp, inget installationsprogram

---

## 8. Metadata suggestions

| Field | Suggestion |
| --- | --- |
| Title | Golden Gate: Fogfall |
| Genre | Action roguelite / arena survival / arcade |
| Tags | roguelite, bullet hell, boss rush, browser game, canvas, offline, single-player, atmospheric, fog, monsters |
| Platform | Web — Chrome, Safari, Firefox (macOS, Windows) |
| Players | 1 |
| Session | 12 min (Level 1) · 8 min (Level 2) · ~25 min full clear |
| Input | Keyboard + mouse |
| Price | Free — no account, no ads, no network |
| Content | Stylized creature violence; screen flashes and lightning effects |

---

## 9. Image alt text

- `title.png` — “Golden Gate: Fogfall title screen over a foggy, rain-soaked bridge deck.”
- `combat.png` — “A warden firing a rivet rifle at fog creatures on the bridge deck.”
- `boss.png` — “An apex creature towering over the player during a boss fight.”
- `deploy.png` — “Warden selection screen with four playable characters and difficulty options.”
- `levelup.png` — “Three upgrade cards: Lucky Find, Overclock and Deep Focus.”
- `victory.png` — “Victory screen: the bridge holds.”
- `level2.png` — “The flooded undercroft: steel deck, hazard stripes, red work lamps and a sump grate.”
- `boss-undertow.png` — “The Undertow, a red vortex with a golden eye, in the undercroft.”

---

## 10. Tone notes

- The game’s voice is **dry, cold and a little wry** — short sentences, no exclamation marks, no hype words like “epic” or “insane”.
- Say **“warden”**, not “hero”; say **“apex creature”** or **“boss”**, not “monster king”.
- Lead with the **place and the weather**, not with features.
- Keep the promise concrete: **two levels, twelve and eight minutes, offline, no installs.**
