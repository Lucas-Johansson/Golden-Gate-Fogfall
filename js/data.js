/* =========================================================================
   GOLDEN GATE: FOGFALL — game data
   Pure data + balance curves. Everything here is tuned for a 12-minute run.
   ========================================================================= */
(function () {
  'use strict';
  const GG = (window.GG = window.GG || {});
  GG.VERSION = '1.1.0';
  GG.W = 1600;
  GG.H = 900;
  GG.RUN_LENGTH = 720; // 12:00 (level 1) — each level carries its own length
  GG.SAVE_KEY = 'goldenGateFogfall.save.v1';

  GG.CHARACTERS = {
    warden: {
      id: 'warden',
      name: 'THE WARDEN',
      role: 'BALANCED',
      tagline: 'LAST SHIFT ON THE GATE',
      blurb: 'A bridge authority ranger with a rivet rifle and a stubborn streak.',
      quote: 'The bridge holds. So do I.',
      hp: 100,
      speed: 265,
      damage: 1.0,
      crit: 0.05,
      armor: 0,
      dashCd: 2.4,
      pulseCd: 9,
      weapon: 'rivet',
      color: '#ffc857',
      accent: '#ff6b3d',
      unlock: 0,
      perk: 'Reliable in every situation. +5% critical chance.'
    },
    spark: {
      id: 'spark',
      name: 'SPARK',
      role: 'GLASS CANNON',
      tagline: 'THE GRID IS STILL LIVE',
      blurb: 'A maintenance electrician who rewired the bridge lamps into a weapon.',
      quote: 'Everything conducts if you try hard enough.',
      hp: 74,
      speed: 292,
      damage: 1.12,
      crit: 0.12,
      armor: 0,
      dashCd: 2.15,
      pulseCd: 7.4,
      weapon: 'coil',
      color: '#72f0e2',
      accent: '#3fc8ff',
      unlock: 120,
      perk: '+12% critical chance. Beacon Pulse recharges 18% faster.'
    },
    titan: {
      id: 'titan',
      name: 'TITAN',
      role: 'BREAKWATER',
      tagline: 'NOTHING GETS PAST THE TOLL',
      blurb: 'A toll-booth enforcer in salvage plate. Slow to move, slower to fall.',
      quote: 'Toll is paid in full.',
      hp: 160,
      speed: 214,
      damage: 1.0,
      crit: 0.03,
      armor: 0.12,
      dashCd: 2.8,
      pulseCd: 10,
      weapon: 'whip',
      color: '#ff9a5c',
      accent: '#ff5b34',
      unlock: 180,
      perk: 'Takes 12% less damage. Cable Whip hits harder.'
    },
    ghost: {
      id: 'ghost',
      name: 'GHOST',
      role: 'PHANTOM',
      tagline: 'NO RECORD. NO BADGE.',
      blurb: 'A runner who knows every service hatch and shadow on the span.',
      quote: 'You cannot catch what the fog already has.',
      hp: 70,
      speed: 324,
      damage: 0.92,
      crit: 0.08,
      armor: 0,
      dashCd: 1.35,
      pulseCd: 8,
      weapon: 'drone',
      color: '#c7a4ff',
      accent: '#8b7cff',
      unlock: 260,
      perk: 'Dash recharges 45% faster. Starts with an escort drone.'
    }
  };

  GG.CHARACTER_ORDER = ['warden', 'spark', 'titan', 'ghost'];

  GG.WEAPONS = {
    rivet: {
      id: 'rivet',
      name: 'RIVET RIFLE',
      short: 'RIVET',
      icon: '⌖',
      color: '#ffd27a',
      desc: 'A hardworking rifle. Fires fast, hits exactly where you point.',
      mastery: 'Twin rivet feed: +1 shot and rounds punch through one target.',
      levelDesc: ['Single high-velocity rivet.', 'Heavier rivets, faster cycling.', 'Second barrel online.', 'Hardened penetrator rounds.', 'MASTERED: triple burst, piercing shot.']
    },
    coil: {
      id: 'coil',
      name: 'CHAIN COIL',
      short: 'COIL',
      icon: 'ϟ',
      color: '#72f0e2',
      desc: 'A stolen transformer that arcs lightning between nearby fog-creatures.',
      mastery: 'Overcharged arc: chains to seven targets and briefly stuns them.',
      levelDesc: ['Arcs to 3 targets.', 'Longer chain, hotter arc.', 'Faster discharge.', 'Wider hunting range.', 'MASTERED: 7-target chain stun.']
    },
    whip: {
      id: 'whip',
      name: 'CABLE WHIP',
      short: 'WHIP',
      icon: '⌇',
      color: '#ff9a5c',
      desc: 'A length of bridge cable with a live current running through it.',
      mastery: 'Full sweep: the whip circles you completely and throws enemies back.',
      levelDesc: ['Wide melee arc.', 'Longer cable, heavier strike.', 'Faster recovery.', 'Crackling knockback.', 'MASTERED: 360° shock sweep.']
    },
    lantern: {
      id: 'lantern',
      name: 'FOG LANTERN',
      short: 'LANTERN',
      icon: '◉',
      color: '#8ff5d2',
      desc: 'A sodium work lamp that burns the fog and everything hiding inside it.',
      mastery: 'Beacon burn: aura grows, slows harder, and scorches continuously.',
      levelDesc: ['Burning aura. Slows nearby foes.', 'Brighter, wider burn.', 'Hotter light.', 'Fog boils away faster.', 'MASTERED: beacon burn, 45% slow.']
    },
    drone: {
      id: 'drone',
      name: 'SEEKER DRONE',
      short: 'DRONE',
      icon: '◇',
      color: '#c7a4ff',
      desc: 'A repurposed inspection drone. It orbits and fires without being asked.',
      mastery: 'Escort wing: a third drone joins the orbit and all drones fire faster.',
      levelDesc: ['One orbiting drone.', 'Improved targeting.', 'A second drone joins.', 'Faster drone rounds.', 'MASTERED: three-drone escort.']
    },
    mine: {
      id: 'mine',
      name: 'SHOCK MINES',
      short: 'MINES',
      icon: '✸',
      color: '#ff7b8e',
      desc: 'Drops proximity charges in your wake. Excellent for making friends.',
      mastery: 'Wide-pattern charges: bigger blast, five mines armed at once.',
      levelDesc: ['Drops proximity mines.', 'More charge, more blast.', 'Faster deployment.', 'Larger trigger radius.', 'MASTERED: five wide-blast mines.']
    },
    cannon: {
      id: 'cannon',
      name: 'SCRAP CANNON',
      short: 'CANNON',
      icon: '▷',
      color: '#ffb36b',
      desc: 'A short-range blunderbuss packed with bridge bolts. Devastating up close.',
      mastery: 'Deck sweep: ten-pellet blast with brutal knockback.',
      levelDesc: ['5-pellet scrap blast.', 'More pellets, more punch.', 'Tighter spread.', 'Heavy scrap load.', 'MASTERED: 10-pellet deck sweep.']
    }
  };

  GG.WEAPON_ORDER = ['rivet', 'coil', 'whip', 'lantern', 'drone', 'mine', 'cannon'];

  GG.weaponStats = {
    rivet(L) {
      return {
        cd: Math.max(0.15, 0.46 - 0.025 * (L - 1)),
        dmg: 10 + 3.5 * L,
        count: L >= 5 ? 3 : L >= 3 ? 2 : 1,
        pierce: L >= 5 ? 1 : 0,
        speed: 1120,
        spread: 0.028,
        life: 1.0,
        knock: 30
      };
    },
    coil(L) {
      return {
        cd: Math.max(0.95, 2.2 * Math.pow(0.92, L - 1)),
        dmg: 14 + 4.5 * L,
        chains: 2 + L,
        range: 430 + 14 * L,
        stun: L >= 5 ? 0.45 : 0.12
      };
    },
    whip(L) {
      return {
        cd: Math.max(0.6, 1.6 * Math.pow(0.94, L - 1)),
        dmg: (18 + 6 * L) * 1.12,
        radius: 105 + 14 * L,
        arc: L >= 5 ? Math.PI * 2 : 2.25,
        knock: 240 + 18 * L
      };
    },
    lantern(L) {
      return {
        tick: 0.55,
        dmg: 4 + 2.2 * L,
        radius: 130 + 18 * L,
        slow: L >= 5 ? 0.45 : 0.14 + 0.05 * L
      };
    },
    drone(L) {
      return {
        rate: Math.max(0.55, 1.25 * Math.pow(0.9, L - 1)),
        dmg: 8 + 3 * L,
        count: 1 + Math.floor((L - 1) / 2),
        orbit: 62,
        range: 560,
        speed: 780
      };
    },
    mine(L) {
      return {
        rate: Math.max(1.0, 2.3 * Math.pow(0.9, L - 1)),
        dmg: 30 + 10 * L,
        radius: 85 + 12 * L,
        max: L >= 5 ? 5 : 4,
        trigger: 48,
        arm: 0.5
      };
    },
    cannon(L) {
      return {
        rate: Math.max(0.65, 1.55 * Math.pow(0.94, L - 1)),
        dmg: 6 + 2 * L,
        pellets: Math.min(10, 3 + 2 * L),
        spread: L >= 3 ? 0.42 : 0.55,
        speed: 920,
        life: 0.36,
        knock: 260
      };
    }
  };

  GG.PASSIVES = {
    overclock: {
      id: 'overclock', name: 'OVERCLOCK', icon: '⏩', color: '#ffd27a', max: 5,
      desc: 'Every weapon cycles faster.', effect: 'Weapon speed +10%'
    },
    heavy: {
      id: 'heavy', name: 'HEAVY ROUNDS', icon: '◆', color: '#ff9a5c', max: 5,
      desc: 'More mass. More consequence.', effect: 'All damage +12%'
    },
    boots: {
      id: 'boots', name: 'RUNNING SHOES', icon: '➤', color: '#72f0e2', max: 5,
      desc: 'The fastest way off a bridge is across it.', effect: 'Move speed +7%'
    },
    plating: {
      id: 'plating', name: 'SALVAGE PLATE', icon: '⬢', color: '#8ff5d2', max: 5,
      desc: 'Welded-on bridge steel. It counts.', effect: '+15 max HP (and heal 15)'
    },
    luck: {
      id: 'luck', name: 'LUCKY FIND', icon: '✦', color: '#ffc857', max: 5,
      desc: 'A rivet in the right place beats a plan.', effect: 'Critical chance +5%'
    },
    magnet: {
      id: 'magnet', name: 'FOG MAGNET', icon: '◎', color: '#7bb6ff', max: 5,
      desc: 'Sparks want to be found.', effect: 'Pickup radius +35%'
    },
    coolant: {
      id: 'coolant', name: 'COOLANT LOOP', icon: '❄', color: '#8bd8ff', max: 5,
      desc: 'Keeps the barrels cold and the boots ready.', effect: 'All cooldowns -7%'
    },
    leech: {
      id: 'leech', name: 'SIPHON', icon: '♥', color: '#ff7b8e', max: 5,
      desc: 'The fog gives. You take.', effect: 'Heal 0.35 HP per kill'
    },
    focus: {
      id: 'focus', name: 'DEEP FOCUS', icon: '◈', color: '#c7a4ff', max: 5,
      desc: 'Read the bridge. Learn its rhythm.', effect: 'XP gained +12%'
    },
    guard: {
      id: 'guard', name: 'GUARD STANCE', icon: '▰', color: '#ffd27a', max: 5,
      desc: 'Brace behind the railing.', effect: 'Damage taken -4%'
    }
  };

  GG.PASSIVE_ORDER = ['overclock', 'heavy', 'boots', 'plating', 'luck', 'magnet', 'coolant', 'leech', 'focus', 'guard'];

  GG.ENEMIES = {
    mote: {
      id: 'mote', name: 'FOG MOTE', hp: 20, speed: 94, dmg: 8, r: 14, xp: 1, score: 10,
      color: '#78e8df', dark: '#153f42', unlock: 0, weight: 42,
      desc: 'The fog given appetite. Drifts toward warmth and bites.'
    },
    skitter: {
      id: 'skitter', name: 'SKITTER', hp: 13, speed: 208, dmg: 6, r: 11, xp: 1, score: 13,
      color: '#9cf5ff', dark: '#173a4a', unlock: 35, weight: 24,
      desc: 'Fast, fragile, and never alone. Cut them down before they surround you.'
    },
    spitter: {
      id: 'spitter', name: 'SPITTER', hp: 48, speed: 78, dmg: 10, r: 17, xp: 4, score: 32,
      color: '#b8f58a', dark: '#2c431c', unlock: 95, weight: 15,
      desc: 'Keeps its distance and lobs caustic fog. Close the gap or break line of sight.'
    },
    brute: {
      id: 'brute', name: 'BRUTE', hp: 148, speed: 62, dmg: 20, r: 29, xp: 6, score: 44,
      color: '#ff9a5c', dark: '#4a2419', unlock: 145, weight: 12,
      desc: 'A wall of wet muscle. It does not stagger easily and it does not stop.'
    },
    hound: {
      id: 'hound', name: 'FOG HOUND', hp: 74, speed: 122, dmg: 14, r: 19, xp: 5, score: 38,
      color: '#ffb36b', dark: '#442d18', unlock: 210, weight: 12,
      desc: 'Circles, locks on, then charges in a straight line. Sidestep the red tell.'
    },
    wraith: {
      id: 'wraith', name: 'WRAITH', hp: 62, speed: 142, dmg: 12, r: 16, xp: 5, score: 40,
      color: '#c7a4ff', dark: '#2e2345', unlock: 265, weight: 9,
      desc: 'Phases out of reality between strides. Damage it while it is solid.'
    },
    bloater: {
      id: 'bloater', name: 'BLOATER', hp: 108, speed: 54, dmg: 16, r: 24, xp: 6, score: 48,
      color: '#ff7b8e', dark: '#4a1d2a', unlock: 320, weight: 9,
      desc: 'A pressure vessel of bad news. When it swells, run.'
    },
    tidewretch: {
      id: 'tidewretch', name: 'TIDEWRETCH', hp: 46, speed: 88, dmg: 13, r: 20, xp: 3, score: 24,
      color: '#7fd8c7', dark: '#123a36', unlock: 0, weight: 32, stage: 2,
      desc: 'Harbour water wearing a body. When it bursts, two motes crawl out of it.'
    },
    sparkjaw: {
      id: 'sparkjaw', name: 'SPARKJAW', hp: 40, speed: 196, dmg: 15, r: 15, xp: 4, score: 32,
      color: '#ffd27a', dark: '#43331a', unlock: 45, weight: 20, stage: 2,
      desc: 'Runs the live conduit. It locks on, then crosses the room in one violent arc.'
    },
    floodlight: {
      id: 'floodlight', name: 'FLOODLIGHT', hp: 68, speed: 64, dmg: 14, r: 22, xp: 6, score: 46,
      color: '#ff9a5c', dark: '#4a2a17', unlock: 90, weight: 13, stage: 2,
      desc: 'A work lamp full of appetite. Its beam follows you, and everything close to it moves faster.'
    }
  };

  GG.ENEMY_ORDER = ['mote', 'skitter', 'spitter', 'brute', 'hound', 'wraith', 'bloater',
    'tidewretch', 'sparkjaw', 'floodlight'];

  GG.BOSSES = {
    gateman: {
      id: 'gateman', name: 'THE GATEMAN', subtitle: 'KEEPER OF THE NORTH TOWER',
      hp: 1250, speed: 72, r: 58, dmg: 24, color: '#ff7a4d', ai: 'colossus',
      score: 2600, time: 180, desc: 'The first thing the fog sent through the toll gate. It still wears the uniform.'
    },
    choir: {
      id: 'choir', name: 'THE FOG CHOIR', subtitle: 'VOICES BELOW THE DECK',
      hp: 1950, speed: 84, r: 52, dmg: 20, color: '#c7a4ff', ai: 'oracle',
      score: 3600, time: 360, desc: 'A knot of voices with no mouths. It sings in the frequency of failing steel.'
    },
    navigator: {
      id: 'navigator', name: 'THE NAVIGATOR', subtitle: 'IT STEERS BY DEAD STARS',
      hp: 2750, speed: 96, r: 60, dmg: 22, color: '#72f0e2', ai: 'navigator',
      score: 5000, time: 540, desc: 'Something that learned the bridge by feeling along its cables. It has been waiting at the middle span.'
    },
    fogfather: {
      id: 'fogfather', name: 'THE FOGFATHER', subtitle: 'THE THING THE BRIDGE WAS BUILT TO HOLD',
      hp: 5000, speed: 68, r: 82, dmg: 28, color: '#ff5368', ai: 'fogfather', final: true,
      score: 12000, time: 720, desc: 'The tide made flesh. Kill it before the whole span goes under.'
    },
    pumpwright: {
      id: 'pumpwright', name: 'THE PUMPWRIGHT', subtitle: 'IT NEVER GOT THE ORDER TO STOP',
      hp: 2300, speed: 80, r: 62, dmg: 24, color: '#e0b04a', ai: 'pumpwright', stage: 2,
      score: 4600, time: 120, desc: 'The undercroft maintenance engine. It has been pumping the harbour into the bridge for forty years.'
    },
    lampwright: {
      id: 'lampwright', name: 'THE LAMPWRIGHT', subtitle: 'IT KEEPS THE DARKNESS LIT',
      hp: 3100, speed: 92, r: 54, dmg: 22, color: '#ffd27a', ai: 'lampwright', stage: 2,
      score: 6200, time: 300, desc: 'A nest of service lamps grown together around a wet, patient nerve. It lights you up and calls the others.'
    },
    undertow: {
      id: 'undertow', name: 'THE UNDERTOW', subtitle: 'THE TIDE THAT NEVER NEEDED THE FOG',
      hp: 6400, speed: 64, r: 88, dmg: 30, color: '#ff4d63', ai: 'undertow', final: true, stage: 2,
      score: 15000, time: 480, desc: 'The water itself, dragging everything on the span down toward the anchor. Cut it and the bridge breathes.'
    }
  };

  GG.BOSS_ORDER = ['gateman', 'choir', 'navigator', 'fogfather', 'pumpwright', 'lampwright', 'undertow'];

  GG.DIFFICULTIES = {
    cadet: {
      id: 'cadet', name: 'CADET', label: 'NIGHT SHIFT',
      desc: 'A forgiving tide. Learn the bridge.',
      hp: 0.78, dmg: 0.68, rate: 0.86, score: 0.8, tokens: 0.8, elite: 0.7,
      color: '#8ff5d2'
    },
    warden: {
      id: 'warden', name: 'WARDEN', label: 'STANDARD WATCH',
      desc: 'The bridge as it is. The bridge as it wants to be.',
      hp: 1, dmg: 1, rate: 1, score: 1, tokens: 1, elite: 1,
      color: '#ffc857'
    },
    nightmare: {
      id: 'nightmare', name: 'NIGHTMARE', label: 'NO RELIEF',
      desc: 'Everything is faster, heavier, and hungrier. Score and scrip x1.6.',
      hp: 1.42, dmg: 1.36, rate: 1.28, score: 1.6, tokens: 1.55, elite: 1.45,
      color: '#ff5368'
    }
  };

  GG.DIFFICULTY_ORDER = ['cadet', 'warden', 'nightmare'];

  GG.ARMORY = {
    hull: {
      id: 'hull', name: 'REINFORCED HULL', icon: '⬢', color: '#ffc857', max: 5,
      desc: '+12 max HP on every deployment.', costs: [20, 45, 80, 125, 180],
      effect: (n) => `+${n * 12} max HP`
    },
    ammo: {
      id: 'ammo', name: 'CALIBRATED ROUNDS', icon: '◆', color: '#ff9a5c', max: 5,
      desc: '+4% damage with every weapon.', costs: [25, 55, 95, 145, 205],
      effect: (n) => `+${n * 4}% damage`
    },
    boots: {
      id: 'boots', name: 'LIGHTSTEP SOLES', icon: '➤', color: '#72f0e2', max: 5,
      desc: '+3% movement speed.', costs: [20, 45, 80, 120, 170],
      effect: (n) => `+${n * 3}% move speed`
    },
    calibration: {
      id: 'calibration', name: 'WEAPON CALIBRATION', icon: '⌖', color: '#ffd27a', max: 3,
      desc: 'Start each run with your signature weapon at a higher level.', costs: [70, 150, 260],
      effect: (n) => `Signature weapon starts at Lv ${1 + n}`
    },
    salvage: {
      id: 'salvage', name: 'SALVAGE RIG', icon: '◈', color: '#8bd8ff', max: 4,
      desc: '+8% XP from every spark.', costs: [30, 65, 110, 165],
      effect: (n) => `+${n * 8}% XP`
    },
    reroll: {
      id: 'reroll', name: 'FIELD INTUITION', icon: '↻', color: '#c7a4ff', max: 3,
      desc: 'One extra upgrade reroll at the start of each run.', costs: [55, 115, 195],
      effect: (n) => `+${n} reroll${n === 1 ? '' : 's'} per run`
    },
    magnet: {
      id: 'magnet', name: 'SALVAGE MAGNET', icon: '◎', color: '#7bb6ff', max: 3,
      desc: '+15% pickup radius.', costs: [25, 60, 105],
      effect: (n) => `+${n * 15}% pickup radius`
    },
    revive: {
      id: 'revive', name: 'DEAD MAN’S SWITCH', icon: '✚', color: '#ff5368', max: 1,
      desc: 'Once per run, survive a killing blow with 50% HP.', costs: [340],
      effect: () => '1 automatic revive per run'
    }
  };

  GG.ARMORY_ORDER = ['hull', 'ammo', 'boots', 'calibration', 'salvage', 'reroll', 'magnet', 'revive'];

  // -----------------------------------------------------------------------
  // LEVELS — each level is a self-contained shift with its own length, tides,
  // apex roster and deck art. Level 2 unlocks when level 1 is won.
  // -----------------------------------------------------------------------
  GG.LEVELS = {
    span: {
      id: 'span', index: 1, num: 'LEVEL 1', name: 'THE SPAN', short: 'SPAN',
      subtitle: 'NIGHT SHIFT 04', tag: 'DECK WATCH',
      tagline: 'Twelve minutes on the deck. Hold it.',
      objective: 'Survive 12:00. Kill the Fogfather.',
      brief: 'The fog came in with the tide. It has been walking the span ever since.',
      quote: 'The bridge holds. So do I.',
      length: 720, tideInterval: 90,
      bossTimes: [180, 360, 540, 720],
      bosses: ['gateman', 'choir', 'navigator', 'fogfather'],
      bg: 'span',
      clockSub: 'UNTIL FOGFALL',
      pressure: { hp: 1, dmg: 1, rate: 1, elite: 1 },
      scoreMul: 1, tokenMul: 1,
      unlockAfter: null, next: 'undercroft',
      color: '#ffc857', accent: '#ff6b3d',
      tides: [
        { name: 'THE APPROACH', fog: '#65ddd2', accent: '#ffc857', line: 'The fog is still deciding what you are.' },
        { name: 'HIGH BEAM', fog: '#e8c56d', accent: '#ffd27a', line: 'The lamps hold. The deck does not feel empty.' },
        { name: 'THE GATEMAN', fog: '#ff7a5e', accent: '#ffb36b', line: 'Something heavy is walking the north tower.' },
        { name: 'SALT WIND', fog: '#7cc8d8', accent: '#8ff5d2', line: 'The bay pushes back. So does everything else.' },
        { name: 'THE FOG CHOIR', fog: '#b99bff', accent: '#d4bdff', line: 'The cables are singing in a key that hurts.' },
        { name: 'DEAD CALM', fog: '#9fb6b6', accent: '#e8e2c8', line: 'No wind. No gulls. No relief.' },
        { name: 'THE NAVIGATOR', fog: '#ff9a5c', accent: '#ffd27a', line: 'It has been steering toward this span for years.' },
        { name: 'FOGFALL', fog: '#ff5368', accent: '#ff9a5c', line: 'The tide is here. So is the thing that made it.' }
      ]
    },
    undercroft: {
      id: 'undercroft', index: 2, num: 'LEVEL 2', name: 'THE UNDERCROFT', short: 'UNDERCROFT',
      subtitle: 'NIGHT SHIFT 05', tag: 'SUBLEVEL WATCH',
      tagline: 'Eight minutes below the deck. Break the tide at the source.',
      objective: 'Survive 8:00. Kill the Undertow.',
      brief: 'The Fogfather was the fog. The flood is the tide — and the old pump station beneath the deck is still dragging the whole bay up through the span.',
      quote: 'You killed the fog. Now kill the water.',
      length: 480, tideInterval: 60,
      bossTimes: [120, 300, 480],
      bosses: ['pumpwright', 'lampwright', 'undertow'],
      bg: 'undercroft',
      clockSub: 'UNTIL THE FLOOD',
      pressure: { hp: 1.22, dmg: 1.14, rate: 1.16, elite: 1.05 },
      scoreMul: 1.3, tokenMul: 1.4,
      unlockAfter: 'span', next: null,
      color: '#7fd8c7', accent: '#ff4d63',
      tides: [
        { name: 'THE SUMP', fog: '#5fc9c0', accent: '#ffc857', line: 'The water down here is still warm.' },
        { name: 'RED SERVICE', fog: '#c96a4d', accent: '#ffb36b', line: 'Emergency lights. Nobody left to follow them.' },
        { name: 'THE PUMPWRIGHT', fog: '#e0b04a', accent: '#ffd27a', line: 'Something is still working the pumps.' },
        { name: 'RISING LINE', fog: '#7fd8c7', accent: '#8ff5d2', line: 'The water is climbing the ladders.' },
        { name: 'THE LAMPWRIGHT', fog: '#ffd27a', accent: '#ffe4a6', line: 'Every lamp on the undercroft turns to watch you.' },
        { name: 'DEAD AIR', fog: '#9aa7a0', accent: '#e8e2c8', line: 'No wind. No way out but up.' },
        { name: 'THE FLOOD', fog: '#ff7a5e', accent: '#ffb36b', line: 'The pumps have stopped arguing.' },
        { name: 'THE UNDERTOW', fog: '#ff4d63', accent: '#ff9a5c', line: 'The tide is here. It never needed the fog.' }
      ]
    }
  };

  GG.LEVEL_ORDER = ['span', 'undercroft'];
  GG.levelFor = (id) => GG.LEVELS[id] || GG.LEVELS.span;

  // Backwards-compatible aliases for the original single-level values.
  GG.TIDES = GG.LEVELS.span.tides;
  GG.TIDE_INTERVAL = GG.LEVELS.span.tideInterval;
  GG.BOSS_TIMES = GG.LEVELS.span.bossTimes;

  GG.ACHIEVEMENTS = {
    first_shift: { id: 'first_shift', name: 'FIRST SHIFT', desc: 'Finish your first deployment, win or lose.', icon: '☾' },
    bridge_held: { id: 'bridge_held', name: 'BRIDGE HELD', desc: 'Defeat the Fogfather.', icon: '☀' },
    tide_broken: { id: 'tide_broken', name: 'TIDE BROKEN', desc: 'Defeat the Undertow in the undercroft.', icon: '≈' },
    double_shift: { id: 'double_shift', name: 'DOUBLE SHIFT', desc: 'Win both levels.', icon: '⛓' },
    century: { id: 'century', name: 'CENTURION', desc: 'Get 100 kills in a single run.', icon: '♜' },
    masterwork: { id: 'masterwork', name: 'MASTERWORK', desc: 'Master any weapon.', icon: '✦' },
    well_equipped: { id: 'well_equipped', name: 'WELL EQUIPPED', desc: 'Own 8 total armory upgrades.', icon: '⬢' },
    nightmare_win: { id: 'nightmare_win', name: 'NIGHTMARE HELD', desc: 'Defeat the Fogfather on Nightmare.', icon: '☠' },
    untouchable: { id: 'untouchable', name: 'UNTOUCHABLE', desc: 'Win without taking a single point of damage.', icon: '◇' },
    high_roller: { id: 'high_roller', name: 'HIGH ROLLER', desc: 'Score 50,000 points in one run.', icon: '★' }
  };

  GG.ACHIEVEMENT_ORDER = ['first_shift', 'bridge_held', 'tide_broken', 'double_shift', 'century', 'masterwork', 'well_equipped', 'nightmare_win', 'untouchable', 'high_roller'];

  GG.TIPS = [
    'WASD / ARROWS to move. Hold LMB to aim manually; auto-fire handles the rest.',
    'SPACE dashes through danger and grants brief invulnerability.',
    'E fires a Beacon Pulse. It damages, knocks back, and erases enemy bullets.',
    'Collect sparks, level up, and shape your build. Five weapons, five passives.',
    'Master a weapon at level 5 for a powerful final form.',
    'Survive 12 minutes. At 3, 6, and 9 minutes, the bridge sends something worse.'
  ];

  GG.CONTROLS = [
    { keys: ['W', 'A', 'S', 'D'], alt: 'or ARROWS', label: 'Move' },
    { keys: ['LMB'], alt: 'hold', label: 'Aim / fire manually' },
    { keys: ['SPACE'], alt: 'dash', label: 'Dash (i-frames)' },
    { keys: ['E'], alt: 'pulse', label: 'Beacon Pulse' },
    { keys: ['1', '2', '3'], alt: 'choose', label: 'Pick upgrade' },
    { keys: ['R'], alt: 'reroll', label: 'Reroll upgrades' },
    { keys: ['ESC'], alt: 'pause', label: 'Pause / resume' },
    { keys: ['M'], alt: 'mute', label: 'Mute audio' }
  ];

  GG.FLAVOR = {
    titleTag: 'A NIGHT SHIFT ACTION ROGUELITE',
    subtitle: 'The fog came in with the tide. It has been walking the span ever since.',
    status: [
      ['BRIDGE STATUS', 'OPEN — NO TRAFFIC'],
      ['FOG DENSITY', 'EXTREME'],
      ['VISIBILITY', '40 METERS'],
      ['RELIEF', 'NONE SCHEDULED']
    ]
  };

  // Seeded RNG so the bridge art is identical every visit.
  GG.mulberry32 = function (a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
})();

