# GOLDEN GATE: FOGFALL

**A 12-minute action roguelite on the Golden Gate Bridge.**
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

- **4 wardens** with different bodies, starting weapons, and perks.
- **7 weapons** and **10 passive upgrades**, each weapon with a mastered final form.
- **7 hostile species** and **4 multi-phase bosses**.
- **3 difficulties** — Nightmare unlocks after your first victory.
- **Permanent Armory progression** paid for with Bridge Scrip.
- **A bestiary and 8 commendations** that remember what you have survived.
- A 1600×900 hand-drawn-looking bridge, built entirely from Canvas shapes.
- Procedural Web Audio: no sample files, no external assets, nothing to download.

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
- **Scrip survives death.** Even a failed run pays something. Spend it in the Armory.

## Files

- `index.html` — the game
- `css/style.css` — interface and HUD
- `js/data.js` — balance, characters, weapons, bestiary
- `js/audio.js` — procedural sound and music
- `js/game.js` — stage art, save data, core systems
- `js/render.js` — Canvas rendering
- `js/logic.js` — simulation, bosses, progression
- `js/ui.js` — menus, HUD, input, main loop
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
