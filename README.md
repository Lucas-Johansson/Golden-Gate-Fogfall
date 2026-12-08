# GOLDEN GATE: FOGFALL

**A two-level action roguelite on the Golden Gate Bridge.**
Runs offline in your browser. No install, no account, no network.

![Golden Gate: Fogfall](Screenshots/combat.png)

## Play on macOS

1. Double-click **`Play Golden Gate.command`**.
2. If macOS asks, choose **Open**.
3. The game opens in Chrome (or your default browser).

You can also just double-click **`index.html`**.

For the best experience: click **SETTINGS → FULLSCREEN**. Headphones are recommended — the ocean, music, and every sound effect are synthesized live.

## The shift

The fog came in with the tide. It has been walking the span ever since.

You are the last relief warden on the Golden Gate Bridge. Hold the deck for twelve minutes. At **3:00**, **6:00**, and **9:00**, an apex creature will try to take it from you. At **12:00**, the Fogfather arrives.

Beat the Fogfather and the bridge opens **Level 2: THE UNDERCROFT** — an eight-minute shift *below* the deck, where the tide is being pumped up through the span.

- **2 levels**, each with its own clock, tides, hostiles, and apex roster.
- **4 wardens** with different bodies, starting weapons, and perks.
- **7 weapons** and **10 passive upgrades**, each weapon with a mastered final form.
- **10 hostile species** and **7 multi-phase bosses**.
- **3 difficulties** — Nightmare unlocks after your first victory.
- **Permanent Armory progression** paid for with Bridge Scrip.
- **A bestiary and 10 commendations** that remember what you have survived.
- A 1600×900 hand-drawn-looking bridge, built entirely from Canvas shapes.
- Procedural Web Audio: no sample files, no external assets, nothing to download.

## Level 2: The Undercroft

![The Undercroft](Screenshots/level2.png)

The Fogfather was the fog. The flood is the tide, and the old pump station beneath the deck is still dragging the whole bay up through the span.

**Unlock:** win Level 1. The victory screen grows a **DESCEND TO LEVEL 2** button, and the operation stays selectable on the Deploy screen from then on. Existing saves that already beat the Fogfather unlock it automatically.

**The shift (8:00):**

- **2:00 — THE PUMPWRIGHT.** A maintenance engine that never got the order to stop. Stomps, piston lines, steam bursts, and tidewretch summons.
- **5:00 — THE LAMPWRIGHT.** A nest of service lamps around a wet nerve. Fires homing orbs, sweeps rotating light beams, and drops fire zones.
- **8:00 — THE UNDERTOW.** The finale. It pulls you in with a vortex, throws ring waves and spiral bullets, and cuts the arena with rotating beams.

Three new hostiles live down there: **TIDEWRETCHES** that split into two motes when they burst, **SPARKJAWS** that cross the deck in one violent arc, and **FLOODLIGHTS** whose beams hasten every enemy nearby. Level 2 pays more score and scrip, and its own best score is tracked separately.

The **FIELD MANUAL → LEVELS** tab always shows which operations are open and what they ask of you.

## Controls

| Input | Action |
| --- | --- |
| **WASD / arrows** | Move |
| **Mouse** | Aim |
| **Hold LMB** | Manual aim / fire |
| **Space** | Dash (invulnerability frames) |
| **E** | Beacon Pulse (damages, knocks back, clears enemy bullets) |
| **1 / 2 / 3** | Pick an upgrade |
| **R** | Reroll upgrade cards |
| **Esc** | Pause / resume |
| **M** | Mute audio |

Auto-Fire is on by default. Your weapons target the nearest threat; hold LMB whenever you want to take over the aiming.

## A few things worth knowing

- **Dash through bullets, not away from them.** The dash has real invulnerability frames.
- **Pulse is a defensive tool.** It erases every enemy projectile in its radius.
- **Level 5 is a transformation.** Every weapon has a mastered final form.
- **Elites wear gold.** They are dangerous and they always drop scrip.
- **Red rings and dashed lines are attack tells.** Move.
- **Down in the undercroft, the lamps are the problem.** Floodlights hasten everything near them.
- **The Undertow pulls.** Dash outward, not along the vortex.
- **Scrip survives death.** Even a failed run pays something. Spend it in the Armory.

## Files

- `index.html` — the game
- `css/style.css` — interface and HUD (including the operation selector and level intro)
- `js/data.js` — balance, characters, weapons, levels, bestiary
- `js/audio.js` — procedural sound and music
- `js/game.js` — stage art for both levels, save data, core systems
- `js/render.js` — Canvas rendering
- `js/logic.js` — simulation, bosses, progression
- `js/ui.js` — menus, HUD, input, main loop
- `Screenshots/` — reference captures
- `Play Golden Gate.command` — macOS launcher

## Troubleshooting

**The launcher does not open.**
Right-click `Play Golden Gate.command` → **Open**. macOS may require this once for downloaded scripts.
Or simply double-click `index.html`.

**There is no sound.**
Click once anywhere in the game. Browsers require a user gesture before audio can start. Then check `SETTINGS → AUDIO`.

**My progress did not save.**
Progress uses browser `localStorage`. Keep the game at the same file location, and use the same browser. Chrome is recommended. Private/incognito windows do not keep saves.

**The game looks small or has black bars.**
The game maintains a 1600×900 frame. Use **SETTINGS → FULLSCREEN** for the largest view. On a 16:10 Mac display, thin bars at the top and bottom are normal.

**I want a clean save.**
`SETTINGS → SAVE DATA → RESET ALL PROGRESS` (two clicks).

---

Built for the Mac, with everything in one folder. The bridge holds. So do you.
