/* =========================================================================
   GOLDEN GATE: FOGFALL
   Part 1 — core state, save data, utility systems, stage art, portraits.
   ========================================================================= */
(function () {
  'use strict';
  const GG = window.GG;
  const W = GG.W, H = GG.H;
  const $ = (s, root) => (root || document).querySelector(s);
  const $$ = (s, root) => Array.from((root || document).querySelectorAll(s));
  const TAU = Math.PI * 2;

  // -----------------------------------------------------------------------
  // Basic utilities
  // -----------------------------------------------------------------------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const dist2 = (x1, y1, x2, y2) => {
    const dx = x2 - x1, dy = y2 - y1;
    return dx * dx + dy * dy;
  };
  const dist = (x1, y1, x2, y2) => Math.sqrt(dist2(x1, y1, x2, y2));
  const angleTo = (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1);
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (n) => Math.floor(n).toLocaleString('en-US');
  const timeString = (sec) => {
    sec = Math.max(0, Math.floor(sec));
    return `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
  };
  const clamp01 = (v) => clamp(v, 0, 1);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function hexRgb(hex) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function rgba(hex, a) {
    const [r, g, b] = hexRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  }
  function mixHex(a, b, t) {
    const A = hexRgb(a), B = hexRgb(b);
    const c = A.map((v, i) => Math.round(lerp(v, B[i], t)));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }
  function pointLineDistance(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return dist(px, py, x1, y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / l2;
    t = clamp(t, 0, 1);
    return dist(px, py, x1 + t * dx, y1 + t * dy);
  }
  function segmentCircle(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    let t = l2 ? ((cx - x1) * dx + (cy - y1) * dy) / l2 : 0;
    t = clamp(t, 0, 1);
    return dist2(x1 + t * dx, y1 + t * dy, cx, cy) <= r * r;
  }

  // -----------------------------------------------------------------------
  // Save data
  // -----------------------------------------------------------------------
  function defaultSave() {
    return {
      version: 1,
      tokens: 30,
      best: { cadet: 0, warden: 0, nightmare: 0 },
      bestScore: 0,
      runs: 0,
      totalKills: 0,
      wins: 0,
      nightmareUnlocked: false,
      characters: ['warden'],
      armory: { hull: 0, ammo: 0, boots: 0, calibration: 0, salvage: 0, reroll: 0, magnet: 0, revive: 0 },
      settings: {
        master: 0.7, music: 0.55, sfx: 0.8,
        shake: true, damageNumbers: true, autoFire: true, hints: true
      },
      achievements: {},
      codex: { mote: true },
      lastCharacter: 'warden',
      lastDifficulty: 'warden'
    };
  }

  function loadSave() {
    const base = defaultSave();
    try {
      const raw = localStorage.getItem(GG.SAVE_KEY);
      if (!raw) return base;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return base;
      const merged = { ...base, ...data };
      merged.best = { ...base.best, ...(data.best || {}) };
      merged.armory = { ...base.armory, ...(data.armory || {}) };
      merged.settings = { ...base.settings, ...(data.settings || {}) };
      merged.achievements = { ...(data.achievements || {}) };
      merged.codex = { ...base.codex, ...(data.codex || {}) };
      merged.characters = Array.isArray(data.characters) && data.characters.length ? data.characters : ['warden'];
      if (!merged.characters.includes('warden')) merged.characters.unshift('warden');
      if (!GG.CHARACTERS[merged.lastCharacter] || !merged.characters.includes(merged.lastCharacter)) merged.lastCharacter = 'warden';
      if (!GG.DIFFICULTIES[merged.lastDifficulty]) merged.lastDifficulty = 'warden';
      merged.nightmareUnlocked = !!data.nightmareUnlocked || merged.wins > 0;
      merged.tokens = Math.max(0, Number(merged.tokens) || 0);
      merged.runs = Math.max(0, Number(merged.runs) || 0);
      merged.wins = Math.max(0, Number(merged.wins) || 0);
      merged.totalKills = Math.max(0, Number(merged.totalKills) || 0);
      return merged;
    } catch (e) {
      return base;
    }
  }

  let save = loadSave();
  function persist() {
    try { localStorage.setItem(GG.SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ }
  }

  // -----------------------------------------------------------------------
  // Stage / canvas
  // -----------------------------------------------------------------------
  const stage = $('#stage');
  const canvas = $('#game');
  const ctx = canvas.getContext('2d', { alpha: false });
  const DPR = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = true;

  let stageScale = 1;
  function fitStage() {
    stageScale = Math.min(window.innerWidth / W, window.innerHeight / H);
    stage.style.transform = `translate(-50%, -50%) scale(${stageScale})`;
  }
  window.addEventListener('resize', fitStage);
  fitStage();

  function pointerToWorld(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: clamp((e.clientX - r.left) * (W / r.width), 0, W),
      y: clamp((e.clientY - r.top) * (H / r.height), 0, H)
    };
  }
  function resetTransform() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  // -----------------------------------------------------------------------
  // Global game state
  // -----------------------------------------------------------------------
  const G = (GG.G = {
    mode: 'menu',
    menu: 'title',
    run: null,
    player: null,
    boss: null,
    enemies: [],
    playerBullets: [],
    enemyBullets: [],
    pickups: [],
    particles: [],
    texts: [],
    effects: [],
    crates: [],
    mines: [],
    beams: [],
    keys: Object.create(null),
    pressed: Object.create(null),
    mouse: { x: W / 2, y: H / 2 - 100, down: false, inside: false },
    selectedCharacter: save.lastCharacter,
    selectedDifficulty: save.lastDifficulty,
    shake: 0,
    flash: 0,
    flashColor: '255,255,255',
    hitstop: 0,
    slowT: 0,
    slowScale: 1,
    time: 0,
    ambientTime: 0,
    hudT: 0,
    enemyId: 0,
    god: false,
    manualTab: 'controls',
    resetArmed: 0,
    newAchievements: []
  });
  GG.save = save;
  GG.persist = persist;
  GG.util = { clamp, lerp, rand, randInt, choice, dist, dist2, angleTo, fmt, timeString, rgba, mixHex, segmentCircle, pointLineDistance };
  GG.refreshSave = () => { save = loadSave(); GG.save = save; return save; };

  // -----------------------------------------------------------------------
  // Glow + fog sprite caches
  // -----------------------------------------------------------------------
  const glowCache = new Map();
  function glowSprite(color) {
    let c = glowCache.get(color);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, rgba(color, 0.85));
    grd.addColorStop(0.32, rgba(color, 0.34));
    grd.addColorStop(1, rgba(color, 0));
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    glowCache.set(color, c);
    return c;
  }
  function glow(x, y, r, color, alpha, additive = true) {
    if (r <= 0 || alpha <= 0) return;
    const a = ctx.globalAlpha;
    const op = ctx.globalCompositeOperation;
    if (additive) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp01(alpha);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = op;
  }

  const fogCache = new Map();
  function fogSprite(color) {
    let c = fogCache.get(color);
    if (c) return c;
    const size = 512;
    c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    for (let i = 0; i < 12; i++) {
      const x = rand(120, 392), y = rand(140, 372), r = rand(75, 190);
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, rgba(color, rand(0.035, 0.085)));
      grd.addColorStop(1, rgba(color, 0));
      g.fillStyle = grd;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    fogCache.set(color, c);
    return c;
  }

  // -----------------------------------------------------------------------
  // Static bridge art
  // -----------------------------------------------------------------------
  let bgCanvas = null;
  const LAMPS = [];
  const CARS = [];

  function drawTruss(g, x, y, w, h, alpha) {
    g.save();
    g.strokeStyle = `rgba(224,110,72,${alpha})`;
    g.lineWidth = 3;
    g.strokeRect(x, y, w, h);
    const step = 58;
    for (let yy = y; yy < y + h; yy += step) {
      g.beginPath();
      g.moveTo(x, yy); g.lineTo(x + w, Math.min(y + h, yy + step));
      g.moveTo(x + w, yy); g.lineTo(x, Math.min(y + h, yy + step));
      g.stroke();
    }
    g.strokeStyle = `rgba(0,0,0,${alpha * 0.7})`;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + w * 0.5, y); g.lineTo(x + w * 0.5, y + h);
    g.stroke();
    g.restore();
  }

  function buildBackground() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const rnd = GG.mulberry32(0x51A7E);

    // Deep water
    let grd = g.createLinearGradient(0, 0, 0, 165);
    grd.addColorStop(0, '#02070b');
    grd.addColorStop(0.55, '#07151c');
    grd.addColorStop(1, '#0b2027');
    g.fillStyle = grd; g.fillRect(0, 0, W, 165);
    grd = g.createLinearGradient(0, 770, 0, H);
    grd.addColorStop(0, '#0a1c23');
    grd.addColorStop(1, '#02070b');
    g.fillStyle = grd; g.fillRect(0, 770, W, H - 770);

    // City / far shore
    g.save();
    g.globalAlpha = 0.38;
    for (let i = 0; i < 56; i++) {
      const x = rnd() * W;
      const bw = 12 + rnd() * 30;
      const bh = 8 + rnd() * 54;
      g.fillStyle = i % 5 === 0 ? '#1d343d' : '#10242c';
      g.fillRect(x, 118 - bh, bw, bh);
      for (let wy = 118 - bh + 6; wy < 114; wy += 8) {
        if (rnd() > 0.7) {
          g.fillStyle = rnd() > 0.6 ? 'rgba(255,196,100,.5)' : 'rgba(110,220,210,.3)';
          g.fillRect(x + 3 + rnd() * Math.max(1, bw - 6), wy, 1.5, 1.5);
        }
      }
    }
    g.restore();

    // distant towers + main cable silhouette
    drawFarTower(g, 150, 28, 44, 140, 0.3);
    drawFarTower(g, 1406, 28, 44, 140, 0.3);
    g.save();
    g.strokeStyle = 'rgba(133,78,59,.32)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(172, 44);
    g.bezierCurveTo(540, 52, 660, 142, 800, 142);
    g.bezierCurveTo(940, 142, 1060, 52, 1428, 44);
    g.stroke();
    g.lineWidth = 1;
    for (let x = 200; x < 1400; x += 34) {
      const t = (x - 172) / (1428 - 172);
      const sag = Math.sin(t * Math.PI) * 98;
      g.strokeStyle = 'rgba(133,78,59,.16)';
      g.beginPath(); g.moveTo(x, 44 + sag); g.lineTo(x, 155); g.stroke();
    }
    g.restore();

    // water shimmer
    g.save();
    for (let i = 0; i < 120; i++) {
      const y = rnd() < 0.5 ? rnd() * 150 : 780 + rnd() * 110;
      const x = rnd() * W;
      const len = 5 + rnd() * 40;
      g.strokeStyle = `rgba(130,215,210,${0.012 + rnd() * 0.035})`;
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y); g.stroke();
    }
    g.restore();

    // Deck body
    const deckGrad = g.createLinearGradient(0, 150, 0, 750);
    deckGrad.addColorStop(0, '#151c1f');
    deckGrad.addColorStop(0.16, '#1c2427');
    deckGrad.addColorStop(0.5, '#131a1d');
    deckGrad.addColorStop(0.84, '#1a2225');
    deckGrad.addColorStop(1, '#0c1215');
    g.fillStyle = deckGrad;
    g.fillRect(0, 150, W, 600);

    // Walkway shoulders
    g.fillStyle = '#20272a';
    g.fillRect(0, 150, W, 62);
    g.fillRect(0, 688, W, 62);
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.fillRect(0, 150, W, 10);
    g.fillRect(0, 742, W, 8);

    // Asphalt
    const roadGrad = g.createLinearGradient(0, 212, 0, 688);
    roadGrad.addColorStop(0, '#11181b');
    roadGrad.addColorStop(0.5, '#0c1316');
    roadGrad.addColorStop(1, '#131b1e');
    g.fillStyle = roadGrad;
    g.fillRect(0, 212, W, 476);

    // Deck texturing
    for (let i = 0; i < 2400; i++) {
      const x = rnd() * W, y = 155 + rnd() * 585;
      g.fillStyle = `rgba(${rnd() > 0.5 ? '220,220,200' : '0,0,0'},${0.012 + rnd() * 0.03})`;
      g.fillRect(x, y, 1 + rnd() * 2, 1);
    }

    // Expansion joints
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(0, 226); g.lineTo(W, 226); g.stroke();
    g.beginPath(); g.moveTo(0, 674); g.lineTo(W, 674); g.stroke();
    g.strokeStyle = 'rgba(210,170,110,.1)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, 230); g.lineTo(W, 230); g.stroke();
    g.beginPath(); g.moveTo(0, 678); g.lineTo(W, 678); g.stroke();

    // Lane markings
    g.save();
    for (const y of [330, 449, 568]) {
      for (let x = -20; x < W; x += 118) {
        g.fillStyle = 'rgba(228,194,126,.42)';
        g.fillRect(x, y, 50, 3);
        g.fillStyle = 'rgba(228,194,126,.08)';
        g.fillRect(x, y + 3, 50, 4);
      }
    }
    // Edge lines
    g.fillStyle = 'rgba(228,194,126,.3)';
    g.fillRect(0, 218, W, 2);
    g.fillRect(0, 680, W, 2);
    g.restore();

    // Cracks
    g.save();
    g.strokeStyle = 'rgba(0,0,0,.28)';
    for (let i = 0; i < 24; i++) {
      let x = rnd() * W, y = 240 + rnd() * 420;
      g.lineWidth = 0.6 + rnd();
      g.beginPath(); g.moveTo(x, y);
      const segs = 2 + Math.floor(rnd() * 4);
      for (let j = 0; j < segs; j++) {
        x += rand(-30, 45); y += rand(-12, 18);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.restore();

    // Puddles / reflections
    for (let i = 0; i < 9; i++) {
      const x = rnd() * W;
      const y = 250 + rnd() * 400;
      const rx = 28 + rnd() * 85;
      const ry = 6 + rnd() * 18;
      const pg = g.createRadialGradient(x, y, 0, x, y, rx);
      pg.addColorStop(0, 'rgba(84,140,145,.12)');
      pg.addColorStop(0.7, 'rgba(28,60,64,.08)');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(x, y); g.scale(1, ry / rx);
      g.fillStyle = pg; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill();
      g.restore();
      g.strokeStyle = 'rgba(255,199,110,.06)';
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.stroke();
    }

    // Suspender cable shadows
    g.save();
    for (let x = 90; x < W; x += 106) {
      const a = 0.025 + (Math.sin(x * 0.01) + 1) * 0.015;
      g.strokeStyle = `rgba(0,0,0,${a})`;
      g.lineWidth = 7;
      g.beginPath(); g.moveTo(x, 155); g.bezierCurveTo(x + 9, 340, x - 8, 590, x + 3, 748); g.stroke();
      g.strokeStyle = 'rgba(255,209,130,.025)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + 2, 155); g.bezierCurveTo(x + 11, 340, x - 6, 590, x + 5, 748); g.stroke();
    }
    g.restore();

    // Hazard chevrons at bridge ends
    g.save();
    g.globalAlpha = 0.24;
    for (let i = 0; i < 7; i++) {
      g.fillStyle = i % 2 ? '#f0b24e' : '#161d20';
      g.beginPath();
      g.moveTo(46, 270 + i * 22); g.lineTo(78, 270 + i * 22);
      g.lineTo(64, 284 + i * 22); g.lineTo(32, 284 + i * 22);
      g.closePath(); g.fill();
      g.beginPath();
      g.moveTo(1554, 600 - i * 22); g.lineTo(1522, 600 - i * 22);
      g.lineTo(1536, 586 - i * 22); g.lineTo(1568, 586 - i * 22);
      g.closePath(); g.fill();
    }
    g.restore();

    // Railing posts
    function railing(y, flip) {
      g.save();
      g.fillStyle = '#1a2022';
      g.fillRect(0, y + 7, W, 11);
      g.fillStyle = 'rgba(0,0,0,.32)';
      g.fillRect(0, y + 18, W, 8);
      for (let x = 42; x < W; x += 86) {
        g.fillStyle = '#6e3328';
        g.fillRect(x, y - 4, 7, 28);
        g.fillStyle = '#b85639';
        g.fillRect(x, y - 4, 7, 3);
        g.fillStyle = 'rgba(255,140,90,.12)';
        g.fillRect(x + 5, y, 2, 20);
      }
      g.strokeStyle = 'rgba(201,100,69,.55)';
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, y + 2); g.lineTo(W, y + 2); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.45)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, y + 9); g.lineTo(W, y + 9); g.stroke();
      g.restore();
    }
    railing(122, false);
    railing(756, true);

    // Street lamps
    const lampXs = [118, 386, 654, 922, 1190, 1458];
    for (const x of lampXs) {
      for (const y of [188, 704]) {
        g.save();
        g.strokeStyle = '#38352c';
        g.lineWidth = 5;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + (y < 400 ? 18 : -18)); g.stroke();
        g.fillStyle = '#e7bd6b';
        g.beginPath(); g.arc(x, y + (y < 400 ? 20 : -20), 4, 0, TAU); g.fill();
        g.restore();
        const lg = g.createRadialGradient(x, y + (y < 400 ? 80 : -80), 0, x, y + (y < 400 ? 80 : -80), 150);
        lg.addColorStop(0, 'rgba(255,190,95,.11)');
        lg.addColorStop(0.5, 'rgba(255,180,80,.035)');
        lg.addColorStop(1, 'rgba(255,180,80,0)');
        g.fillStyle = lg;
        g.beginPath(); g.ellipse(x, y + (y < 400 ? 78 : -78), 145, 110, 0, 0, TAU); g.fill();
        LAMPS.push({ x, y: y + (y < 400 ? 22 : -22), phase: rand(0, TAU) });
      }
    }

    // Stencilled name on the deck
    g.save();
    g.font = '700 58px "Avenir Next Condensed", "Futura", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(238,204,145,.045)';
    g.fillText('G O L D E N   G A T E', 800, 658);
    g.restore();

    // Abandoned vehicles
    drawWreck(g, 338, 286, 0.05, '#c97a35');
    drawWreck(g, 1242, 596, Math.PI + 0.08, '#346b70');
    CARS.push({ x: 338, y: 286, angle: 0.05, phase: 0.3 });
    CARS.push({ x: 1242, y: 596, angle: Math.PI + 0.08, phase: 2.2 });
    drawMaintenanceTruck(g, 1082, 300, -0.08);
    drawBarricade(g, 236, 660, 0.02);
    drawBarricade(g, 1338, 246, Math.PI + 0.03);
    drawCones(g);
    drawDebris(g);

    // Bridge structure at edges
    g.fillStyle = '#171414';
    g.fillRect(0, 150, 38, 600);
    g.fillRect(W - 38, 150, 38, 600);
    drawTruss(g, 2, 160, 36, 580, 0.22);
    drawTruss(g, W - 38, 160, 36, 580, 0.22);

    // Gantry shadow near top
    g.save();
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(0, 150, W, 8);
    g.fillStyle = 'rgba(217,106,68,.2)';
    g.fillRect(0, 158, W, 2);
    g.restore();

    bgCanvas = c;
  }

  function drawFarTower(g, x, y, w, h, alpha) {
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = '#2c1c19';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#41241c';
    g.fillRect(x - 12, y - 8, w + 24, 10);
    g.fillRect(x - 9, y + h * 0.38, w + 18, 7);
    g.fillRect(x - 12, y + h - 9, w + 24, 9);
    g.strokeStyle = 'rgba(195,102,72,.26)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(x + 3, y); g.lineTo(x + w - 3, y); g.stroke();
    g.restore();
  }

  function drawMaintenanceTruck(g, x, y, angle) {
    g.save();
    g.translate(x, y); g.rotate(angle);
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.beginPath(); g.ellipse(0, 10, 88, 34, 0, 0, TAU); g.fill();
    // chassis / body
    g.fillStyle = '#202425';
    g.beginPath(); g.roundRect(-80, -30, 160, 60, 7); g.fill();
    g.fillStyle = '#8f5128';
    g.globalAlpha = 0.88;
    g.beginPath(); g.roundRect(-72, -27, 144, 54, 6); g.fill();
    g.globalAlpha = 1;
    // hazard stripe
    g.fillStyle = '#e2b451';
    g.fillRect(-70, 15, 140, 6);
    g.fillStyle = '#171b1c';
    for (let i = -68; i < 68; i += 18) {
      g.beginPath();
      g.moveTo(i, 15); g.lineTo(i + 8, 15); g.lineTo(i + 3, 21); g.lineTo(i - 5, 21);
      g.closePath(); g.fill();
    }
    // cab
    g.fillStyle = '#1e3437';
    g.beginPath(); g.roundRect(36, -23, 34, 40, 3); g.fill();
    g.fillStyle = 'rgba(144,212,215,.16)';
    g.beginPath(); g.roundRect(41, -19, 24, 12, 2); g.fill();
    // roof equipment
    g.fillStyle = '#333b3b';
    g.beginPath(); g.roundRect(-42, -22, 52, 37, 3); g.fill();
    g.strokeStyle = 'rgba(255,196,100,.35)';
    g.lineWidth = 1;
    g.strokeRect(-38, -18, 44, 29);
    // beacon
    g.fillStyle = '#ffb84d';
    g.beginPath(); g.arc(-46, -12, 3.5, 0, TAU); g.fill();
    // wheels
    g.fillStyle = '#090d0e';
    for (const wx of [-52, 44]) {
      g.beginPath(); g.roundRect(wx - 11, -36, 22, 8, 3); g.fill();
      g.beginPath(); g.roundRect(wx - 11, 28, 22, 8, 3); g.fill();
    }
    // tail lights
    g.fillStyle = 'rgba(255,70,50,.35)';
    g.fillRect(-80, -22, 3, 8); g.fillRect(-80, 14, 3, 8);
    g.restore();
  }

  function drawBarricade(g, x, y, angle) {
    g.save();
    g.translate(x, y); g.rotate(angle);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath(); g.ellipse(0, 12, 48, 10, 0, 0, TAU); g.fill();
    g.strokeStyle = '#4b4236';
    g.lineWidth = 3;
    for (const sx of [-32, 32]) {
      g.beginPath(); g.moveTo(sx, -2); g.lineTo(sx - 8, 18); g.stroke();
      g.beginPath(); g.moveTo(sx, -2); g.lineTo(sx + 8, 18); g.stroke();
    }
    g.fillStyle = '#b76a35';
    g.beginPath(); g.roundRect(-46, -12, 92, 17, 2); g.fill();
    g.fillStyle = '#e5d8b1';
    for (let i = -42; i < 40; i += 20) {
      g.beginPath();
      g.moveTo(i, -12); g.lineTo(i + 10, -12); g.lineTo(i + 3, 5); g.lineTo(i - 7, 5);
      g.closePath(); g.fill();
    }
    g.fillStyle = '#ff9a3d';
    g.beginPath(); g.arc(-46, -8, 3, 0, TAU); g.fill();
    g.beginPath(); g.arc(46, -8, 3, 0, TAU); g.fill();
    g.restore();
  }

  function drawCones(g) {
    const spots = [[116, 560], [1430, 388], [520, 232], [970, 700], [706, 684]];
    for (const [x, y] of spots) {
      g.save();
      g.translate(x, y);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath(); g.ellipse(0, 6, 10, 4, 0, 0, TAU); g.fill();
      g.fillStyle = '#d96e32';
      g.beginPath(); g.moveTo(0, -12); g.lineTo(6, 5); g.lineTo(-6, 5); g.closePath(); g.fill();
      g.fillStyle = '#e9d8b4';
      g.fillRect(-4, -3, 8, 3);
      g.fillStyle = '#39251b';
      g.fillRect(-9, 5, 18, 3);
      g.restore();
    }
  }

  function drawDebris(g) {
    const rnd = GG.mulberry32(0xBEEF);
    for (let i = 0; i < 38; i++) {
      const x = 120 + rnd() * 1360;
      const y = 235 + rnd() * 430;
      g.save();
      g.translate(x, y); g.rotate(rnd() * TAU);
      g.fillStyle = `rgba(${rnd() > 0.7 ? '220,190,145' : '25,30,30'},${0.15 + rnd() * 0.2})`;
      g.fillRect(0, 0, 3 + rnd() * 9, 1 + rnd() * 3);
      g.restore();
    }
    // skid marks
    g.save();
    g.strokeStyle = 'rgba(0,0,0,.23)';
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(940, 620); g.bezierCurveTo(1010, 590, 1080, 610, 1150, 560); g.stroke();
    g.beginPath(); g.moveTo(952, 632); g.bezierCurveTo(1020, 602, 1090, 622, 1160, 572); g.stroke();
    g.restore();
  }

  function drawWreck(g, x, y, angle, color) {
    g.save();
    g.translate(x, y); g.rotate(angle);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.beginPath(); g.ellipse(0, 7, 53, 22, 0, 0, TAU); g.fill();
    g.fillStyle = '#171d1f';
    g.beginPath();
    g.roundRect(-48, -23, 96, 46, 8);
    g.fill();
    g.fillStyle = color;
    g.globalAlpha = 0.55;
    g.beginPath(); g.roundRect(-38, -20, 76, 40, 7); g.fill();
    g.globalAlpha = 1;
    g.fillStyle = '#0b1113';
    g.beginPath(); g.roundRect(-22, -16, 40, 32, 6); g.fill();
    g.fillStyle = 'rgba(150,200,205,.13)';
    g.beginPath(); g.roundRect(-18, -14, 15, 28, 3); g.fill();
    g.fillStyle = 'rgba(255,80,60,.35)';
    g.fillRect(40, -17, 4, 9); g.fillRect(40, 8, 4, 9);
    g.fillStyle = 'rgba(255,180,90,.15)';
    g.fillRect(-45, -17, 4, 9); g.fillRect(-45, 8, 4, 9);
    g.restore();
  }

  // -----------------------------------------------------------------------
  // Weather
  // -----------------------------------------------------------------------
  const rain = [];
  const fogBanks = [];
  const ambientMotes = [];
  const clouds = [];
  function initWeather() {
    rain.length = 0;
    for (let i = 0; i < 210; i++) {
      rain.push({
        x: rand(0, W), y: rand(0, H), len: rand(8, 26),
        speed: rand(540, 1050), alpha: rand(0.035, 0.12), drift: rand(-80, -20)
      });
    }
    fogBanks.length = 0;
    for (let i = 0; i < 8; i++) {
      fogBanks.push({
        x: rand(-200, W), y: rand(-80, H), w: rand(480, 980),
        h: rand(230, 460), speed: rand(5, 22), phase: rand(0, TAU),
        alpha: rand(0.045, 0.12), layer: i
      });
    }
    ambientMotes.length = 0;
    for (let i = 0; i < 44; i++) {
      ambientMotes.push({
        x: rand(0, W), y: rand(0, H), r: rand(0.6, 2.2),
        vy: rand(-10, -2), vx: rand(-5, 5), phase: rand(0, TAU),
        color: Math.random() > 0.7 ? '#ffc857' : '#72f0e2'
      });
    }
    clouds.length = 0;
    for (let i = 0; i < 5; i++) {
      clouds.push({ x: rand(0, W), y: rand(0, 140), w: rand(300, 620), alpha: rand(0.03, 0.08), speed: rand(3, 9) });
    }
  }

  function updateWeather(dt) {
    G.ambientTime += dt;
    for (const r of rain) {
      r.y += r.speed * dt;
      r.x += r.drift * dt;
      if (r.y > H + 30) { r.y = -30; r.x = rand(0, W); }
      if (r.x < -30) r.x = W + 20;
    }
    for (const f of fogBanks) {
      f.x += f.speed * dt;
      if (f.x > W + 500) f.x = -f.w - 200;
    }
    for (const m of ambientMotes) {
      m.y += m.vy * dt;
      m.x += m.vx * dt + Math.sin(G.ambientTime * 0.6 + m.phase) * 0.06;
      if (m.y < -10) { m.y = H + 10; m.x = rand(0, W); }
    }
    for (const cl of clouds) {
      cl.x += cl.speed * dt;
      if (cl.x > W + 400) cl.x = -cl.w;
    }
    if (G.lightningT === undefined) G.lightningT = rand(11, 21);
    G.lightningT -= dt;
    if (G.lightningT <= 0) {
      G.lightningT = rand(13, 28);
      G.lightning = 1;
      if (GG.audio && G.mode === 'playing') GG.audio.play('thunder');
    }
    if (G.lightning > 0) G.lightning = Math.max(0, G.lightning - dt * 2.8);
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.2);
  }

  function currentPalette() {
    if (G.mode === 'menu' || !G.run) return GG.TIDES[0];
    let idx = clamp(Math.floor(G.run.time / GG.TIDE_INTERVAL), 0, GG.TIDES.length - 1);
    if (G.boss) idx = clamp(idx, 2, GG.TIDES.length - 1);
    return GG.TIDES[idx];
  }

  function drawWeather(time, intensity, menu) {
    const pal = currentPalette();
    const fogCol = pal.fog;
    // Fog banks
    ctx.save();
    for (const f of fogBanks) {
      const wob = Math.sin(time * 0.18 + f.phase) * 18;
      const y = f.y + Math.sin(time * 0.11 + f.phase) * 9;
      ctx.globalAlpha = f.alpha * (menu ? 1.35 : 1) * (0.7 + intensity * 0.5);
      ctx.drawImage(fogSprite(fogCol), f.x + wob, y, f.w, f.h);
    }
    ctx.restore();

    // Top horizon fog
    const hg = ctx.createLinearGradient(0, 70, 0, 190);
    hg.addColorStop(0, rgba(fogCol, 0));
    hg.addColorStop(0.55, rgba(fogCol, 0.05 * (menu ? 1.4 : 1)));
    hg.addColorStop(1, rgba(fogCol, 0));
    ctx.fillStyle = hg; ctx.fillRect(0, 60, W, 150);

    // Rain
    const rainAlpha = menu ? 0.62 : 0.82 + intensity * 0.4;
    ctx.save();
    ctx.strokeStyle = 'rgba(176,220,226,1)';
    ctx.lineWidth = 1;
    for (const r of rain) {
      ctx.globalAlpha = r.alpha * rainAlpha;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x + r.len * 0.18, r.y + r.len);
      ctx.stroke();
    }
    ctx.restore();

    // Ambient motes (menus only)
    if (menu) {
      ctx.save();
      for (const m of ambientMotes) {
        ctx.globalAlpha = 0.24 + Math.sin(time * 1.4 + m.phase) * 0.12;
        ctx.fillStyle = m.color;
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // Lamp pulses
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of LAMPS) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.7 + l.phase);
      glow(l.x, l.y, 130, '#ffbd63', 0.035 + pulse * 0.025, true);
    }
    for (const c of CARS) {
      const blink = Math.sin(time * 2.1 + c.phase) > 0.55 ? 0.7 : 0.06;
      glow(c.x + Math.cos(c.angle) * 44, c.y + Math.sin(c.angle) * 44, 22, '#ff3b2f', blink * 0.2, true);
    }
    ctx.restore();

    if (G.lightning > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(165,220,255,${G.lightning * 0.14})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  // -----------------------------------------------------------------------
  // Character portraits
  // -----------------------------------------------------------------------
  function drawPortrait(canvasEl, char) {
    const s = 380;
    canvasEl.width = s; canvasEl.height = s;
    const g = canvasEl.getContext('2d');
    g.clearRect(0, 0, s, s);
    const cx = s / 2, cy = s / 2;
    // halo
    const halo = g.createRadialGradient(cx, cy, 10, cx, cy, 180);
    halo.addColorStop(0, rgba(char.color, 0.25));
    halo.addColorStop(0.55, rgba(char.color, 0.07));
    halo.addColorStop(1, rgba(char.color, 0));
    g.fillStyle = halo; g.fillRect(0, 0, s, s);
    // rings
    g.save();
    g.translate(cx, cy);
    g.strokeStyle = rgba(char.color, 0.32);
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(0, 0, 145, 0, TAU); g.stroke();
    g.setLineDash([3, 10]);
    g.strokeStyle = rgba(char.color, 0.22);
    g.beginPath(); g.arc(0, 0, 128, 0, TAU); g.stroke();
    g.setLineDash([]);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const x = Math.cos(a) * 145, y = Math.sin(a) * 145;
      g.fillStyle = rgba(char.color, 0.6);
      g.fillRect(x - 2.5, y - 2.5, 5, 5);
    }
    // weapon sigil
    const wp = GG.WEAPONS[char.weapon];
    g.globalAlpha = 0.18;
    g.fillStyle = char.color;
    g.font = '400 190px "Avenir Next", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(wp.icon, 0, -18);
    g.globalAlpha = 1;
    // cloak silhouette
    g.translate(0, 10);
    g.fillStyle = 'rgba(5,10,13,.92)';
    g.strokeStyle = rgba(char.color, 0.7);
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(-66, 72);
    g.quadraticCurveTo(-72, 3, -36, -45);
    g.quadraticCurveTo(-16, -72, 0, -80);
    g.quadraticCurveTo(16, -72, 36, -45);
    g.quadraticCurveTo(72, 3, 66, 72);
    g.quadraticCurveTo(32, 57, 0, 62);
    g.quadraticCurveTo(-32, 57, -66, 72);
    g.closePath();
    g.fill();
    g.stroke();
    // shoulder line
    g.strokeStyle = rgba(char.color, 0.35);
    g.beginPath(); g.moveTo(-49, -5); g.quadraticCurveTo(0, -30, 49, -5); g.stroke();
    // head
    g.fillStyle = '#0a1418';
    g.strokeStyle = rgba(char.color, 0.85);
    g.beginPath(); g.arc(0, -55, 26, 0, TAU); g.fill(); g.stroke();
    // visor
    g.fillStyle = rgba(char.accent, 0.95);
    g.shadowColor = char.accent; g.shadowBlur = 18;
    g.beginPath(); g.roundRect(-17, -59, 34, 7, 3); g.fill();
    g.shadowBlur = 0;
    // collar / rank
    g.fillStyle = char.color;
    g.globalAlpha = 0.75;
    g.fillRect(-12, -27, 24, 3);
    g.globalAlpha = 1;
    // weapon
    g.save();
    g.translate(48, 12); g.rotate(-0.26);
    g.fillStyle = '#10181a';
    g.strokeStyle = rgba(char.color, 0.55);
    g.lineWidth = 2;
    g.beginPath(); g.roundRect(-12, -7, 84, 14, 3); g.fill(); g.stroke();
    g.fillStyle = rgba(char.color, 0.9);
    g.fillRect(36, -3, 26, 6);
    g.restore();
    g.restore();
  }

  // Build static references now
  buildBackground();
  initWeather();

  // Expose helpers used by later parts
  GG.core = {
    W, H, $, $$, clamp, clamp01, lerp, rand, randInt, choice, dist, dist2,
    angleTo, pad, fmt, timeString, easeOut, rgba, mixHex, segmentCircle,
    pointLineDistance, drawPortrait, drawWeather, updateWeather, currentPalette,
    glow, glowSprite, stage, canvas, ctx, fitStage, pointerToWorld,
    resetTransform, DPR, defaultSave,
    get save() { return save; },
    set save(v) { save = v; GG.save = v; },
    persist, LAMPS, CARS,
    get bgCanvas() { return bgCanvas; },
    get stageScale() { return stageScale; }
  };
})();
