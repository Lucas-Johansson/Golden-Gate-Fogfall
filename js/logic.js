/* =========================================================================
   GOLDEN GATE: FOGFALL
   Part 3 — simulation: player, weapons, monsters, bosses, progression.
   ========================================================================= */
(function () {
  'use strict';
  const GG = window.GG;
  const C = GG.core, G = GG.G;
  const W = C.W, H = C.H;
  const TAU = Math.PI * 2;
  const { clamp, clamp01, lerp, rand, randInt, choice, dist, dist2, angleTo, rgba } = C;

  const BOUNDS = { left: 74, right: W - 74, top: 204, bottom: 696 };
  const MAX_ENEMIES = 250;
  const MAX_BULLETS = 800;
  const MAX_PARTICLES = 700;

  function settings() { return C.save.settings; }
  function diff() { return GG.DIFFICULTIES[G.run.diff]; }
  function char() { return GG.CHARACTERS[G.run.char]; }
  function level() { return (G.run && G.run.levelData) || GG.LEVELS.span; }
  function levelUnlocked(id) {
    const lv = GG.LEVELS[id];
    if (!lv) return false;
    if (!lv.unlockAfter) return true;
    return (C.save.levels || []).includes(id);
  }
  function xpNeed(level) { return Math.floor(8 + level * 4 + Math.pow(level, 1.35)); }
  function consume(code) {
    if (G.pressed[code]) { delete G.pressed[code]; return true; }
    return false;
  }

  // -----------------------------------------------------------------------
  // Run startup
  // -----------------------------------------------------------------------
  function startRun() {
    const sv = C.save;
    const charId = GG.CHARACTERS[G.selectedCharacter] ? G.selectedCharacter : 'warden';
    const diffId = GG.DIFFICULTIES[G.selectedDifficulty] ? G.selectedDifficulty : 'warden';
    const lvlId = GG.LEVELS[G.selectedLevel] && levelUnlocked(G.selectedLevel) ? G.selectedLevel : 'span';
    const lvl = GG.LEVELS[lvlId];
    G.selectedCharacter = charId;
    G.selectedDifficulty = diffId;
    G.selectedLevel = lvlId;
    sv.lastCharacter = charId;
    sv.lastDifficulty = diffId;
    sv.level = lvlId;
    C.persist();
    C.setScene(lvl.bg);

    const c = GG.CHARACTERS[charId];
    const arm = sv.armory;

    G.enemies.length = 0;
    G.playerBullets.length = 0;
    G.enemyBullets.length = 0;
    G.pickups.length = 0;
    G.particles.length = 0;
    G.texts.length = 0;
    G.effects.length = 0;
    G.crates.length = 0;
    G.mines.length = 0;
    G.drones = [];
    G.boss = null;
    G.shake = 0;
    G.flash = 0;
    G.hitstop = 0;
    G.slowT = 0;
    G.slowScale = 1;
    G.newAchievements = [];
    G.mode = 'playing';

    const weaponLevel = Math.min(5, 1 + (arm.calibration || 0));
    G.run = {
      char: charId,
      diff: diffId,
      levelId: lvlId,
      levelData: lvl,
      stage: lvl.index,
      length: lvl.length,
      tideInterval: lvl.tideInterval,
      tides: lvl.tides,
      bossTimes: lvl.bossTimes.slice(),
      bossList: lvl.bosses.slice(),
      pressure: lvl.pressure,
      time: 0,
      level: 1,
      xp: 0,
      xpNext: xpNeed(1),
      pendingLevels: 0,
      weapons: { [c.weapon]: { level: weaponLevel, cd: 0.25, tick: 0 } },
      passives: {},
      drones: [],
      score: 0,
      kills: 0,
      combo: 0,
      comboTimer: 0,
      maxCombo: 0,
      damageTaken: 0,
      bossKills: 0,
      tokensBonus: 0,
      rerolls: 1 + (arm.reroll || 0),
      revives: arm.revive ? 1 : 0,
      spawnTimer: 1.2,
      eventTimer: 34,
      grace: 2.4,
      bossSpawned: lvl.bossTimes.map(() => false),
      bossIndex: 0,
      finalStarted: false,
      victory: false,
      victoryTimer: 0,
      deathTimer: 0,
      ended: false,
      lightningT: rand(8, 16),
      lastTide: 0,
      bossWarned: lvl.bossTimes.map(() => false),
      cards: [],
      currentCardLevel: 1,
      unlockedAchievements: [],
      tipIndex: 0,
      lastTip: -10
    };

    G.player = {
      x: W / 2, y: H / 2 + 30, r: 15,
      baseHp: c.hp + (arm.hull || 0) * 12,
      maxHp: c.hp + (arm.hull || 0) * 12,
      hp: c.hp + (arm.hull || 0) * 12,
      baseSpeed: c.speed * (1 + 0.03 * (arm.boots || 0)),
      speed: c.speed,
      baseDamage: c.damage * (1 + 0.04 * (arm.ammo || 0)),
      damageMult: 1,
      baseCrit: c.crit,
      crit: c.crit,
      baseArmor: c.armor,
      armor: c.armor,
      cdr: 0,
      fireRate: 1,
      xpMult: 1 + 0.08 * (arm.salvage || 0),
      pickupBase: 150 * (1 + 0.15 * (arm.magnet || 0)),
      pickupRadius: 150,
      dashMax: c.dashCd,
      dashCd: 0,
      dashT: 0,
      dashDirX: 0,
      dashDirY: -1,
      pulseMax: c.pulseCd,
      pulseCd: 0,
      invuln: 2.2,
      hitFlash: 0,
      facing: -Math.PI / 2,
      aimAngle: -Math.PI / 2,
      walk: 0,
      moving: false,
      muzzle: 0,
      dead: false,
      trail: [],
      heartT: 0
    };
    recalcPlayer();
    G.player.hp = G.player.maxHp;
    G.player.invuln = 2.4;

    // Starting weapon drone sync
    syncDrones();

    // Discover starting relevant codex
    markCodex('mote');

    // A handful of early contacts so the first minute is not a quiet walk.
    const opener = lvl.index > 1 ? 'tidewretch' : 'mote';
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + 0.5;
      spawnEnemy(opener, clamp(G.player.x + Math.cos(a) * 440, 60, W - 60), clamp(G.player.y + Math.sin(a) * 310, 210, 690), { force: true });
    }

    G.aimEnemy = null;
    G.cameraFocus = { x: W / 2, y: H / 2 };
    GG.audio.setIntensity(lvl.index > 1 ? 0.72 : 0.62);
    GG.audio.play('spawn');
    addEffect('ring', { x: G.player.x, y: G.player.y, r0: 10, r1: 190, color: c.color, life: 0.7, maxLife: 0.7, width: 2 });
    spawnParticles(G.player.x, G.player.y, c.color, 22, 150, { kind: 'spark', life: 0.7 });
    if (GG.ui) GG.ui.onRunStart();
  }

  function recalcPlayer() {
    const p = G.player, run = G.run;
    if (!p || !run) return;
    const c = GG.CHARACTERS[run.char];
    const arm = C.save.armory;
    const pas = run.passives;
    p.maxHp = Math.round(p.baseHp + 15 * (pas.plating || 0));
    p.speed = p.baseSpeed * (1 + 0.07 * (pas.boots || 0));
    p.damageMult = p.baseDamage * (1 + 0.12 * (pas.heavy || 0));
    p.crit = Math.min(0.8, p.baseCrit + 0.05 * (pas.luck || 0));
    p.armor = Math.min(0.65, p.baseArmor + 0.04 * (pas.guard || 0));
    p.cdr = Math.min(0.45, 0.07 * (pas.coolant || 0));
    p.fireRate = 1 + 0.10 * (pas.overclock || 0);
    p.xpMult = (1 + 0.12 * (pas.focus || 0)) * (1 + 0.08 * (arm.salvage || 0));
    p.pickupRadius = p.pickupBase * (1 + 0.35 * (pas.magnet || 0));
    p.dashMax = c.dashCd * (1 - p.cdr * 0.5);
    p.pulseMax = Math.max(3, c.pulseCd * (c.id === 'spark' ? 0.82 : 1) * (1 - p.cdr));
    p.hp = Math.min(p.hp, p.maxHp);
  }

  function markCodex(id) {
    const sv = C.save;
    if (!sv.codex[id]) {
      sv.codex[id] = true;
      C.persist();
    }
  }

  function syncDrones() {
    const run = G.run;
    if (!run || !run.weapons.drone) return;
    const st = GG.weaponStats.drone(run.weapons.drone.level);
    if (!run.drones) run.drones = [];
    while (run.drones.length < st.count) {
      const idx = run.drones.length;
      run.drones.push({
        angle: idx / st.count * TAU,
        orbit: st.orbit + idx * 7,
        cd: 0.3 + idx * 0.16,
        seed: rand(0, TAU)
      });
    }
    while (run.drones.length > st.count) run.drones.pop();
    run.drones.forEach((d, i) => {
      d.orbit = st.orbit + i * 7;
    });
  }

  // -----------------------------------------------------------------------
  // Main update
  // -----------------------------------------------------------------------
  function update(dt, realDt) {
    const run = G.run, p = G.player;
    if (!run || !p || G.mode !== 'playing') return;

    if (run.deathTimer > 0) {
      run.deathTimer -= realDt;
      updateParticles(dt);
      updateTexts(dt);
      updateEffects(dt);
      if (run.deathTimer <= 0) endRun(false, false);
      return;
    }
    if (run.victoryTimer > 0) {
      run.victoryTimer -= realDt;
      updateParticles(dt);
      updateTexts(dt);
      updateEffects(dt);
      if (run.victoryTimer <= 0) endRun(true, false);
      return;
    }
    if (run.ended) return;

    run.time = Math.min(run.length, run.time + dt);
    if (run.grace > 0) run.grace -= dt;

    updatePlayer(dt);
    updateWeapons(dt);
    updateDrones(dt);
    updateEnemies(dt);
    updatePlayerBullets(dt);
    updateEnemyBullets(dt);
    updateMines(dt);
    updatePickups(dt);
    updateCrates(dt);
    updateEffects(dt);
    updateParticles(dt);
    updateTexts(dt);
    updateBossSchedule();
    updateSpawning(dt);
    updateEvents(dt);
    updateCombo(dt);

    if (p.hp / p.maxHp < 0.3) {
      p.heartT -= dt;
      if (p.heartT <= 0) {
        p.heartT = 1.15;
        GG.audio.play('heart');
      }
    }
    if (run.pendingLevels > 0 && G.mode === 'playing') checkLevelUp();

    G.pressed = Object.create(null);
  }

  // -----------------------------------------------------------------------
  // Player
  // -----------------------------------------------------------------------
  function axis() {
    let x = 0, y = 0;
    if (G.keys.KeyA || G.keys.ArrowLeft) x -= 1;
    if (G.keys.KeyD || G.keys.ArrowRight) x += 1;
    if (G.keys.KeyW || G.keys.ArrowUp) y -= 1;
    if (G.keys.KeyS || G.keys.ArrowDown) y += 1;
    if (x && y) { x *= 0.70710678; y *= 0.70710678; }
    return { x, y };
  }

  function updatePlayer(dt) {
    const p = G.player, run = G.run;
    if (p.dead) return;

    p.invuln = Math.max(0, p.invuln - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt * 3);
    p.muzzle = Math.max(0, p.muzzle - dt * 9);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.pulseCd = Math.max(0, p.pulseCd - dt);
    p.dashT = Math.max(0, p.dashT - dt);

    if (p.trail && p.trail.length) {
      for (const tr of p.trail) tr.a -= dt * 4.5;
      p.trail = p.trail.filter(tr => tr.a > 0);
    }

    const aim = getAim();
    p.aimAngle = aim.angle;
    if (p.dashT <= 0) p.facing = aim.angle;

    if (consume('Space')) tryDash();
    if (consume('KeyE') || consume('ShiftLeft') || consume('ShiftRight')) tryPulse();

    const ax = axis();
    p.moving = !!(ax.x || ax.y);

    if (p.dashT > 0) {
      p.x += p.dashDirX * 920 * dt;
      p.y += p.dashDirY * 920 * dt;
      p.walk += dt * 12;
      if (Math.random() < 0.75) {
        p.trail.push({ x: p.x, y: p.y, facing: p.facing, a: 0.9 });
        if (p.trail.length > 10) p.trail.shift();
      }
    } else {
      p.x += ax.x * p.speed * dt;
      p.y += ax.y * p.speed * dt;
      if (p.moving) p.walk += dt * (p.speed / 70);
    }

    p.x = clamp(p.x, BOUNDS.left, BOUNDS.right);
    p.y = clamp(p.y, BOUNDS.top, BOUNDS.bottom);

    // Auto-fire setting change in real time
    G.autoFire = settings().autoFire;
  }

  function tryDash() {
    const p = G.player, run = G.run;
    if (p.dashCd > 0 || p.dead) return;
    const ax = axis();
    let dx = ax.x, dy = ax.y;
    if (!dx && !dy) {
      dx = Math.cos(p.facing); dy = Math.sin(p.facing);
    }
    const len = Math.hypot(dx, dy) || 1;
    p.dashDirX = dx / len; p.dashDirY = dy / len;
    p.dashT = 0.17;
    p.dashCd = p.dashMax;
    p.invuln = Math.max(p.invuln, 0.38);
    p.trail = [];
    addEffect('ring', { x: p.x, y: p.y, r0: 8, r1: 62, color: char().color, life: 0.34, maxLife: 0.34, width: 2 });
    spawnParticles(p.x, p.y, char().color, 12, 140, { kind: 'spark', life: 0.45 });
    GG.audio.play('dash');
    G.shake = Math.max(G.shake, 2.5);
  }

  function tryPulse() {
    const p = G.player, run = G.run;
    if (p.pulseCd > 0 || p.dead) return;
    p.pulseCd = p.pulseMax;
    const radius = 285;
    const dmg = 20 + run.level * 2.5;
    addEffect('ring', { x: p.x, y: p.y, r0: 16, r1: radius, color: '#72f0e2', life: 0.55, maxLife: 0.55, width: 5 });
    addEffect('ring', { x: p.x, y: p.y, r0: 10, r1: radius * 0.7, color: '#ffffff', life: 0.35, maxLife: 0.35, width: 2 });
    for (const e of G.enemies) {
      if (e.dead) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < radius + e.r) {
        const a = angleTo(p.x, p.y, e.x, e.y);
        if (!e.isBoss) {
          e.kx += Math.cos(a) * 420;
          e.ky += Math.sin(a) * 420;
        }
        damageEnemy(e, dmg, { color: '#72f0e2', angle: a, knock: 0, pulse: true });
      }
    }
    for (const b of G.enemyBullets) {
      if (dist(p.x, p.y, b.x, b.y) < radius + 10) {
        b.dead = true;
        spawnParticles(b.x, b.y, '#72f0e2', 2, 70, { life: 0.25, size: 2 });
      }
    }
    G.enemyBullets = G.enemyBullets.filter(b => !b.dead);
    spawnParticles(p.x, p.y, '#72f0e2', 32, 360, { kind: 'spark', life: 0.6 });
    G.shake = Math.max(G.shake, 8);
    G.flash = Math.max(G.flash, 0.16);
    G.flashColor = '114,240,226';
    GG.audio.play('pulse');
  }

  function nearestEnemy(maxDist, includePhased) {
    const p = G.player;
    let best = null, bestD = maxDist * maxDist;
    for (const e of G.enemies) {
      if (e.dead || e.spawnT > 0.25) continue;
      if (e.phased && !includePhased) continue;
      const d = dist2(p.x, p.y, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function getAim() {
    const p = G.player, m = G.mouse;
    const manual = m.down || !settings().autoFire;
    if (manual) {
      G.aimEnemy = null;
      return { angle: angleTo(p.x, p.y, m.x, m.y), target: null, manual: true };
    }
    const target = nearestEnemy(900, false);
    if (target) {
      G.aimEnemy = target;
      return { angle: angleTo(p.x, p.y, target.x, target.y), target, manual: false };
    }
    G.aimEnemy = null;
    return { angle: angleTo(p.x, p.y, m.x, m.y), target: null, manual: false };
  }

  function canPrimaryFire() {
    return settings().autoFire || G.mouse.down;
  }

  // -----------------------------------------------------------------------
  // Weapons
  // -----------------------------------------------------------------------
  function effCd(base) {
    return Math.max(0.06, base / G.player.fireRate * (1 - G.player.cdr));
  }

  function damageRoll(base, weaponId) {
    const p = G.player;
    let mult = p.damageMult;
    if (G.run.char === 'titan' && weaponId === 'whip') mult *= 1.18;
    const crit = Math.random() < p.crit;
    return { dmg: base * mult * (crit ? 1.8 : 1), crit };
  }

  function updateWeapons(dt) {
    const run = G.run, p = G.player;
    for (const id of Object.keys(run.weapons)) {
      const w = run.weapons[id];
      const st = GG.weaponStats[id](w.level);
      if (id === 'drone') continue;
      if (id === 'lantern') {
        w.tick = (w.tick || 0) - dt;
        if (w.tick <= 0) {
          w.tick = st.tick;
          const hit = G.enemies.some(e => !e.dead && dist(p.x, p.y, e.x, e.y) < st.radius + e.r);
          for (const e of G.enemies) {
            if (e.dead) continue;
            if (dist(p.x, p.y, e.x, e.y) < st.radius + e.r) {
              const r = damageRoll(st.dmg, id);
              e.slow = Math.max(e.slow || 0, st.slow);
              e.slowT = Math.max(e.slowT || 0, 0.72);
              damageEnemy(e, r.dmg, { color: '#8ff5d2', crit: r.crit, knock: 0, tiny: true });
            }
          }
          if (hit && Math.random() < 0.35) {
            addEffect('ring', { x: p.x, y: p.y, r0: st.radius * 0.82, r1: st.radius, color: '#8ff5d2', life: 0.32, maxLife: 0.32, width: 1 });
          }
        }
        continue;
      }

      w.cd = (w.cd || 0) - dt;
      if (w.cd > 0) continue;

      if (id === 'rivet') {
        if (!canPrimaryFire()) continue;
        fireRivet(st);
        w.cd = effCd(st.cd);
      } else if (id === 'cannon') {
        if (!canPrimaryFire()) continue;
        fireCannon(st);
        w.cd = effCd(st.rate);
      } else if (id === 'coil') {
        if (fireCoil(st)) w.cd = effCd(st.cd);
        else w.cd = 0.05;
      } else if (id === 'whip') {
        if (fireWhip(st)) w.cd = effCd(st.cd);
        else w.cd = 0.08;
      } else if (id === 'mine') {
        const near = G.enemies.some(e => !e.dead && dist(p.x, p.y, e.x, e.y) < 460);
        if (near && G.mines.length < st.max) {
          dropMine(st);
          w.cd = effCd(st.rate);
        } else {
          w.cd = 0.12;
        }
      }
    }
  }

  function fireRivet(st) {
    const p = G.player, aim = getAim();
    const count = st.count;
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * (count > 1 ? 0.045 : 0) + rand(-st.spread, st.spread);
      const a = aim.angle + spread;
      const r = damageRoll(st.dmg, 'rivet');
      firePlayerBullet({
        x: p.x + Math.cos(a) * 23, y: p.y + Math.sin(a) * 23,
        angle: a, speed: st.speed, dmg: r.dmg, crit: r.crit,
        r: 2.7, life: st.life, color: '#ffd27a', pierce: st.pierce,
        knock: st.knock, kind: 'rivet'
      });
    }
    p.muzzle = 1;
    spawnParticles(p.x + Math.cos(aim.angle) * 28, p.y + Math.sin(aim.angle) * 28, '#ffd27a', 3, 80, { kind: 'spark', life: 0.18, size: 1.4 });
    GG.audio.play('shoot');
  }

  function fireCannon(st) {
    const p = G.player, aim = getAim();
    for (let i = 0; i < st.pellets; i++) {
      const a = aim.angle + rand(-st.spread, st.spread) * 0.5;
      const r = damageRoll(st.dmg, 'cannon');
      firePlayerBullet({
        x: p.x + Math.cos(a) * 20, y: p.y + Math.sin(a) * 20,
        angle: a, speed: st.speed * rand(0.88, 1.12), dmg: r.dmg, crit: r.crit,
        r: 3.2, life: st.life, color: '#ffb36b', pierce: 0,
        knock: st.knock, kind: 'pellet'
      });
    }
    p.muzzle = 1;
    spawnParticles(p.x + Math.cos(aim.angle) * 27, p.y + Math.sin(aim.angle) * 27, '#ffb36b', 9, 160, { kind: 'spark', life: 0.24, size: 1.8 });
    G.shake = Math.max(G.shake, 2.2);
    GG.audio.play('cannon');
  }

  function fireCoil(st) {
    const p = G.player;
    const first = findChainTarget(p.x, p.y, st.range, new Set());
    if (!first) return false;
    const points = [{ x: p.x, y: p.y }];
    let source = { x: p.x, y: p.y };
    let current = first;
    const hit = new Set();
    let chainCount = 0;
    while (current && chainCount < st.chains) {
      hit.add(current.id);
      const r = damageRoll(st.dmg, 'coil');
      damageEnemy(current, r.dmg, { color: '#72f0e2', crit: r.crit, knock: 35, angle: angleTo(source.x, source.y, current.x, current.y) });
      current.stun = Math.max(current.stun || 0, st.stun);
      points.push({ x: current.x, y: current.y });
      spawnParticles(current.x, current.y, '#72f0e2', 5, 100, { kind: 'spark', life: 0.28, size: 1.5 });
      source = current;
      current = findChainTarget(source.x, source.y, 210, hit);
      chainCount++;
    }
    addEffect('lightning', { points, color: '#72f0e2', life: 0.18, maxLife: 0.18, width: 2 });
    GG.audio.play('zap');
    return true;
  }

  function findChainTarget(x, y, range, hit) {
    let best = null, bestD = range * range;
    for (const e of G.enemies) {
      if (e.dead || hit.has(e.id) || e.phased) continue;
      const d = dist2(x, y, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function fireWhip(st) {
    const p = G.player;
    const hits = G.enemies.filter(e => !e.dead && dist(p.x, p.y, e.x, e.y) < st.radius + e.r);
    if (!hits.length) return false;
    const facing = p.aimAngle;
    addEffect('arc', {
      x: p.x, y: p.y, radius: st.radius, angle: st.arc >= TAU - 0.01 ? 0 : facing,
      arc: st.arc, color: '#ff9a5c', life: 0.24, maxLife: 0.24, width: 5
    });
    for (const e of hits) {
      if (st.arc < TAU - 0.01) {
        const a = angleTo(p.x, p.y, e.x, e.y);
        let delta = Math.atan2(Math.sin(a - facing), Math.cos(a - facing));
        if (Math.abs(delta) > st.arc / 2) continue;
      }
      const r = damageRoll(st.dmg, 'whip');
      const a = angleTo(p.x, p.y, e.x, e.y);
      damageEnemy(e, r.dmg, { color: '#ff9a5c', crit: r.crit, knock: st.knock, angle: a });
      if (!e.isBoss) {
        e.kx += Math.cos(a) * st.knock;
        e.ky += Math.sin(a) * st.knock;
      }
    }
    spawnParticles(p.x + Math.cos(facing) * 30, p.y + Math.sin(facing) * 30, '#ff9a5c', 8, 140, { kind: 'spark', life: 0.25 });
    GG.audio.play('whip');
    return true;
  }

  function firePlayerBullet(o) {
    if (G.playerBullets.length > MAX_BULLETS) G.playerBullets.shift();
    G.playerBullets.push({
      x: o.x, y: o.y, px: o.x, py: o.y,
      vx: Math.cos(o.angle) * o.speed, vy: Math.sin(o.angle) * o.speed,
      r: o.r || 3, dmg: o.dmg, crit: o.crit, life: o.life || 0.8,
      maxLife: o.life || 0.8, color: o.color, pierce: o.pierce || 0,
      knock: o.knock || 0, kind: o.kind || 'rivet', hitSet: new Set()
    });
  }

  // -----------------------------------------------------------------------
  // Drones, mines
  // -----------------------------------------------------------------------
  function updateDrones(dt) {
    const run = G.run, p = G.player;
    if (!run.drones.length) return;
    const st = GG.weaponStats.drone(run.weapons.drone.level);
    for (const d of run.drones) {
      d.angle += dt * 1.55;
      d.cd = Math.max(0, (d.cd || 0) - dt);
      if (d.cd > 0) continue;
      let best = null, bestD = st.range * st.range;
      const dx0 = p.x + Math.cos(d.angle) * d.orbit;
      const dy0 = p.y + Math.sin(d.angle) * d.orbit;
      for (const e of G.enemies) {
        if (e.dead || e.phased) continue;
        const dd = dist2(dx0, dy0, e.x, e.y);
        if (dd < bestD) { bestD = dd; best = e; }
      }
      if (best) {
        const a = angleTo(dx0, dy0, best.x, best.y);
        const r = damageRoll(st.dmg, 'drone');
        firePlayerBullet({
          x: dx0, y: dy0, angle: a, speed: st.speed, dmg: r.dmg, crit: r.crit,
          r: 2.4, life: 0.9, color: '#c7a4ff', pierce: 0, knock: 20, kind: 'drone'
        });
        d.cd = effCd(st.rate);
        spawnParticles(dx0, dy0, '#c7a4ff', 2, 45, { life: 0.18, size: 1.2 });
        GG.audio.play('shoot');
      }
    }
  }

  function dropMine(st) {
    const p = G.player;
    if (G.mines.length >= st.max) G.mines.shift();
    G.mines.push({
      x: p.x - Math.cos(p.facing) * 16 + rand(-9, 9),
      y: p.y - Math.sin(p.facing) * 16 + rand(-9, 9),
      armed: false, armT: st.arm, radius: st.radius, trigger: st.trigger,
      dmg: st.dmg * G.player.damageMult, seed: rand(0, TAU), id: ++G.enemyId
    });
  }

  function updateMines(dt) {
    const p = G.player;
    for (const m of G.mines) {
      if (!m.armed) {
        m.armT -= dt;
        if (m.armT <= 0) m.armed = true;
      }
      if (!m.armed) continue;
      let trigger = false;
      for (const e of G.enemies) {
        if (e.dead || e.isBoss) continue;
        if (dist(m.x, m.y, e.x, e.y) < m.trigger + e.r) { trigger = true; break; }
      }
      if (!trigger && G.boss && dist(m.x, m.y, G.boss.x, G.boss.y) < m.trigger + G.boss.r) trigger = true;
      if (trigger) {
        m.dead = true;
        addEffect('explosion', { x: m.x, y: m.y, radius: m.radius, color: '#ff7b8e', life: 0.5, maxLife: 0.5 });
        for (const e of G.enemies) {
          if (e.dead) continue;
          const d = dist(m.x, m.y, e.x, e.y);
          if (d < m.radius + e.r) {
            const a = angleTo(m.x, m.y, e.x, e.y);
            if (!e.isBoss) {
              e.kx += Math.cos(a) * 210;
              e.ky += Math.sin(a) * 210;
            }
            damageEnemy(e, m.dmg, { color: '#ff7b8e', angle: a, knock: 0 });
          }
        }
        spawnParticles(m.x, m.y, '#ff7b8e', 20, 260, { kind: 'spark', life: 0.48, size: 2 });
        G.shake = Math.max(G.shake, 5);
        GG.audio.play('mine');
      }
    }
    G.mines = G.mines.filter(m => !m.dead);
  }

  // -----------------------------------------------------------------------
  // Spawning & director
  // -----------------------------------------------------------------------
  function updateSpawning(dt) {
    const run = G.run;
    if (run.grace > 0 || G.boss || run.time >= run.length || run.victory) return;
    const d = diff();
    const pr = run.pressure;
    run.spawnTimer -= dt;
    if (run.spawnTimer > 0) return;
    const interval = Math.max(0.36, 1.0 - run.time * 0.00082) / (d.rate * pr.rate);
    run.spawnTimer = interval * rand(0.76, 1.22);
    const group = Math.min(4, 1 + Math.floor(run.time / 150));
    for (let i = 0; i < group; i++) {
      const eliteChance = run.time > 85 ? Math.min(0.12, d.elite * pr.elite * (0.004 + run.time / 720 * 0.05)) : 0;
      spawnRandomEnemy(Math.random() < eliteChance);
    }
  }

  function enemyPool() {
    const run = G.run;
    const t = run.time;
    const pool = [];
    for (const id of GG.ENEMY_ORDER) {
      const data = GG.ENEMIES[id];
      if (data.stage && data.stage !== run.stage) continue;
      if (t < data.unlock) continue;
      let w = data.weight;
      if (id === 'mote') w = run.stage > 1 ? Math.max(7, 20 - t / 70) : Math.max(13, 42 - t / 28);
      if (id === 'skitter') w = Math.max(10, 24 - t / 45);
      if (id === 'brute' || id === 'hound' || id === 'wraith') w += t / 190;
      if (id === 'bloater' && t > 450) w += 4;
      if (id === 'tidewretch') w = Math.max(14, 32 - t / 34);
      if (id === 'sparkjaw') w += t / 150;
      if (id === 'floodlight') w += t / 280;
      pool.push({ id, w });
    }
    return pool;
  }

  function spawnRandomEnemy(elite) {
    if (G.enemies.length >= MAX_ENEMIES) return;
    const pool = enemyPool();
    let total = 0;
    for (const p of pool) total += p.w;
    let roll = Math.random() * total;
    let id = pool[0].id;
    for (const p of pool) {
      roll -= p.w;
      if (roll <= 0) { id = p.id; break; }
    }
    const pos = spawnPosition(280);
    spawnEnemy(id, pos.x, pos.y, { elite });
  }

  function spawnPosition(minFromPlayer) {
    const p = G.player;
    let x = 0, y = 0, tries = 0;
    do {
      const side = randInt(0, 3);
      if (side < 2) {
        x = side === 0 ? -45 : W + 45;
        y = rand(170, H - 170);
      } else {
        y = side === 2 ? -45 : H + 45;
        x = rand(90, W - 90);
      }
      tries++;
    } while (dist(x, y, p.x, p.y) < minFromPlayer && tries < 16);
    return { x, y };
  }

  function spawnEnemy(type, x, y, opts) {
    opts = opts || {};
    const data = GG.ENEMIES[type];
    if (!data) return null;
    if (G.enemies.length >= MAX_ENEMIES && !opts.elite && !opts.force) return null;
    const d = diff();
    const run = G.run;
    const pr = run.pressure;
    const elite = !!opts.elite;
    const timeScale = 1 + run.time / 75 * 0.34;
    const eliteHp = elite ? 3.6 : 1;
    const e = {
      id: ++G.enemyId,
      type,
      x, y,
      hp: data.hp * timeScale * d.hp * pr.hp * eliteHp,
      maxHp: data.hp * timeScale * d.hp * pr.hp * eliteHp,
      r: data.r * (elite ? 1.28 : 1),
      speed: data.speed * (1 + Math.min(0.34, run.time / 720 * 0.23)) * (elite ? 0.92 : 1) * (1 + (pr.rate - 1) * 0.4),
      dmg: data.dmg * (1 + run.time / 210 * 0.28) * d.dmg * pr.dmg * (elite ? 1.18 : 1),
      xp: data.xp * (elite ? 5 : 1),
      score: data.score * (elite ? 4 : 1),
      color: data.color,
      elite,
      isBoss: false,
      angle: angleTo(x, y, G.player.x, G.player.y),
      kx: 0, ky: 0,
      hitFlash: 0,
      stun: 0,
      slow: 0,
      slowT: 0,
      spawnT: 0.45,
      seed: rand(0, TAU),
      anim: rand(0, 10),
      state: 'idle',
      stateT: 0,
      tell: 0,
      shootT: rand(1.2, 2.6),
      phaseT: rand(1.2, 3),
      phased: false,
      phaseAlpha: 1,
      phaseTarget: 1,
      fuse: 0,
      exploding: false,
      hasteT: 0,
      lampAngle: rand(0, TAU),
      dead: false,
      face: 0
    };
    G.enemies.push(e);
    markCodex(type);
    addEffect('spawn', { x, y, radius: data.r * 2, color: data.color, life: 0.5, maxLife: 0.5 });
    spawnParticles(x, y, data.color, 7, 70, { kind: 'smoke', life: 0.8, size: 8 });
    return e;
  }

  // -----------------------------------------------------------------------
  // Enemy behaviour
  // -----------------------------------------------------------------------
  function updateEnemies(dt) {
    const p = G.player;
    // Floodlight aura: anything near a burning work lamp moves faster.
    for (const l of G.enemies) {
      if (l.dead || l.type !== 'floodlight' || l.spawnT > 0.25) continue;
      for (const e of G.enemies) {
        if (e === l || e.dead || e.isBoss) continue;
        if (dist2(l.x, l.y, e.x, e.y) < 300 * 300) e.hasteT = 0.25;
      }
    }
    for (const e of G.enemies) {
      if (e.dead) continue;
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      e.spawnT = Math.max(0, (e.spawnT || 0) - dt);
      e.anim += dt;
      if (e.isBoss) {
        updateBoss(e, dt);
        handleContact(e, p);
        continue;
      }
      if (e.stun > 0) e.stun -= dt;
      if (e.slowT > 0) {
        e.slowT -= dt;
        if (e.slowT <= 0) e.slow = 0;
      }
      if (e.hasteT > 0) e.hasteT -= dt;
      e.phaseAlpha = lerp(e.phaseAlpha, e.phaseTarget, clamp01(dt * 8));
      if (e.stun <= 0) updateEnemyBehaviour(e, dt, p);
      // knockback
      e.x += e.kx * dt;
      e.y += e.ky * dt;
      e.kx *= Math.exp(-5.5 * dt);
      e.ky *= Math.exp(-5.5 * dt);
      e.x = clamp(e.x, -220, W + 220);
      e.y = clamp(e.y, -220, H + 220);
      handleContact(e, p);
      if (e.type === 'bloater' && e.exploding) {
        e.fuse -= dt;
        if (e.fuse <= 0) explodeBloater(e);
      }
    }
    separateEnemies();
    G.enemies = G.enemies.filter(e => !e.dead);
    if (G.aimEnemy && G.aimEnemy.dead) G.aimEnemy = null;
    if (G.boss && G.boss.dead) G.boss = null;
  }

  function handleContact(e, p) {
    if (p.dead || e.dead || e.phased || e.exploding) return;
    if (e.spawnT > 0.2) return;
    if (p.invuln > 0) return;
    if (dist(e.x, e.y, p.x, p.y) < e.r + p.r) {
      hurtPlayer(e.dmg, e);
      if (!e.isBoss) {
        const a = angleTo(p.x, p.y, e.x, e.y);
        e.kx += Math.cos(a) * 120;
        e.ky += Math.sin(a) * 120;
      }
    }
  }

  function updateEnemyBehaviour(e, dt, p) {
    const dx = p.x - e.x, dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;
    let speed = e.speed * (e.slowT > 0 ? 1 - e.slow : 1) * (e.hasteT > 0 ? 1.22 : 1);
    e.angle = angleTo(e.x, e.y, p.x, p.y);

    if (e.type === 'mote') {
      const perp = Math.sin(e.anim * 2.5 + e.seed) * 0.38;
      e.x += (ux + -uy * perp) * speed * dt;
      e.y += (uy + ux * perp) * speed * dt;
    } else if (e.type === 'skitter') {
      const perp = Math.sin(e.anim * 5.2 + e.seed) * 0.75;
      e.x += (ux + -uy * perp) * speed * dt;
      e.y += (uy + ux * perp) * speed * dt;
    } else if (e.type === 'brute') {
      e.x += ux * speed * dt;
      e.y += uy * speed * dt;
      if (Math.sin(e.anim * 2 + e.seed) > 0.985) {
        spawnParticles(e.x, e.y + e.r, '#ff9a5c', 2, 30, { kind: 'smoke', life: 0.6, size: 6 });
      }
    } else if (e.type === 'spitter') {
      if (d > 340) {
        e.x += ux * speed * dt; e.y += uy * speed * dt;
      } else if (d < 245) {
        e.x -= ux * speed * 0.8 * dt; e.y -= uy * speed * 0.8 * dt;
      } else {
        const side = Math.sin(e.seed) > 0 ? 1 : -1;
        e.x += -uy * speed * 0.55 * side * dt;
        e.y += ux * speed * 0.55 * side * dt;
      }
      e.shootT -= dt;
      if (e.tell > 0) {
        e.tell -= dt;
        if (e.tell <= 0) {
          const a = angleTo(e.x, e.y, p.x, p.y);
          spawnEnemyBullet(e.x, e.y, a, 320, e.dmg, 7, '#b8f58a', 4.2);
          spawnParticles(e.x, e.y, '#b8f58a', 5, 90, { life: 0.3, size: 2 });
        }
      } else if (e.shootT <= 0 && d < 560) {
        e.tell = 0.5;
        e.shootT = rand(2.0, 2.8);
      }
    } else if (e.type === 'hound') {
      if (e.state === 'idle') {
        e.x += ux * speed * dt;
        e.y += uy * speed * dt;
        e.stateT -= dt;
        if (d < 540 && e.stateT <= 0) {
          e.state = 'windup';
          e.stateT = 0.64;
          e.chargeAngle = angleTo(e.x, e.y, p.x, p.y);
        }
      } else if (e.state === 'windup') {
        e.stateT -= dt;
        e.chargeAngle = angleTo(e.x, e.y, p.x, p.y);
        if (e.stateT <= 0) {
          e.state = 'charge';
          e.stateT = 0.36;
          addEffect('telegraphLine', { x: e.x, y: e.y, angle: e.chargeAngle, length: 520, width: 10, color: '#ff5368', life: 0.22, maxLife: 0.22, ground: true });
        }
      } else if (e.state === 'charge') {
        e.x += Math.cos(e.chargeAngle) * 720 * dt;
        e.y += Math.sin(e.chargeAngle) * 720 * dt;
        e.stateT -= dt;
        if (e.stateT <= 0) {
          e.state = 'recover';
          e.stateT = 1.25;
        }
        if (Math.random() < 0.6) spawnParticles(e.x, e.y, '#ffb36b', 1, 30, { life: 0.25, size: 1.6 });
      } else if (e.state === 'recover') {
        e.stateT -= dt;
        if (e.stateT <= 0) { e.state = 'idle'; e.stateT = rand(0.8, 1.8); }
      }
    } else if (e.type === 'wraith') {
      e.phaseT -= dt;
      if (e.phaseT <= 0) {
        e.phased = !e.phased;
        e.phaseTarget = e.phased ? 0.18 : 1;
        e.phaseT = e.phased ? 0.85 : rand(1.8, 2.8);
        if (e.phased) {
          addEffect('fog', { x: e.x, y: e.y, radius: 25, color: '#c7a4ff', life: 0.5, maxLife: 0.5 });
        }
      }
      const phaseSpeed = e.phased ? 1.45 : 1;
      e.x += ux * speed * phaseSpeed * dt;
      e.y += uy * speed * phaseSpeed * dt;
    } else if (e.type === 'bloater') {
      if (!e.exploding) {
        e.x += ux * speed * dt;
        e.y += uy * speed * dt;
      }
    } else if (e.type === 'tidewretch') {
      const sway = Math.sin(e.anim * 1.7 + e.seed) * 0.32;
      e.x += (ux + -uy * sway) * speed * dt;
      e.y += (uy + ux * sway) * speed * dt;
      if (Math.sin(e.anim * 3.2 + e.seed) > 0.992) {
        spawnParticles(e.x, e.y + e.r * 0.6, '#7fd8c7', 1, 24, { kind: 'smoke', life: 0.8, size: 7 });
      }
    } else if (e.type === 'sparkjaw') {
      if (e.state === 'idle') {
        e.x += ux * speed * dt;
        e.y += uy * speed * dt;
        e.stateT -= dt;
        if (d < 470 && e.stateT <= 0) {
          e.state = 'windup';
          e.stateT = 0.34;
          e.chargeAngle = angleTo(e.x, e.y, p.x, p.y);
        }
      } else if (e.state === 'windup') {
        e.stateT -= dt;
        e.chargeAngle = angleTo(e.x, e.y, p.x, p.y);
        if (Math.random() < 0.5) spawnParticles(e.x, e.y, '#ffd27a', 1, 60, { life: 0.2, size: 1.4 });
        if (e.stateT <= 0) {
          e.state = 'charge';
          e.stateT = 0.24;
          addEffect('telegraphLine', { x: e.x, y: e.y, angle: e.chargeAngle, length: 440, width: 8, color: '#ffd27a', life: 0.16, maxLife: 0.16, ground: true });
        }
      } else if (e.state === 'charge') {
        e.x += Math.cos(e.chargeAngle) * 900 * dt;
        e.y += Math.sin(e.chargeAngle) * 900 * dt;
        e.stateT -= dt;
        if (Math.random() < 0.7) spawnParticles(e.x, e.y, '#ffe4a6', 1, 70, { life: 0.16, size: 1.4 });
        if (e.stateT <= 0) { e.state = 'recover'; e.stateT = 1.0; }
      } else {
        e.stateT -= dt;
        if (e.stateT <= 0) { e.state = 'idle'; e.stateT = rand(0.6, 1.4); }
      }
    } else if (e.type === 'floodlight') {
      if (d > 380) {
        e.x += ux * speed * dt;
        e.y += uy * speed * dt;
      } else if (d < 260) {
        e.x -= ux * speed * 0.7 * dt;
        e.y -= uy * speed * 0.7 * dt;
      } else {
        const side = Math.sin(e.seed) > 0 ? 1 : -1;
        e.x += -uy * speed * 0.5 * side * dt;
        e.y += ux * speed * 0.5 * side * dt;
      }
      e.lampAngle = (e.lampAngle || 0) + dt * 1.15;
      e.shootT -= dt;
      if (e.tell > 0) {
        e.tell -= dt;
        if (e.tell <= 0) {
          const a = angleTo(e.x, e.y, p.x, p.y);
          spawnEnemyBullet(e.x, e.y, a, 210, e.dmg, 8, '#ff9a5c', 4.2, 1.15);
          spawnParticles(e.x, e.y, '#ffb36b', 5, 80, { life: 0.3, size: 2 });
        }
      } else if (e.shootT <= 0 && d < 620) {
        e.tell = 0.6;
        e.shootT = rand(2.4, 3.4);
      }
    }
  }

  function separateEnemies() {
    const arr = G.enemies;
    for (let i = 0; i < arr.length; i++) {
      const a = arr[i];
      if (a.isBoss || a.dead || a.exploding) continue;
      for (let j = i + 1; j < arr.length; j++) {
        const b = arr[j];
        if (b.isBoss || b.dead || b.exploding) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = (min - d) * 0.5;
          const nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
  }

  function explodeBloater(e) {
    if (e.dead) return;
    const radius = 118;
    addEffect('explosion', { x: e.x, y: e.y, radius, color: '#ff7b8e', life: 0.55, maxLife: 0.55 });
    spawnParticles(e.x, e.y, '#ff7b8e', 28, 250, { kind: 'spark', life: 0.55, size: 2 });
    G.shake = Math.max(G.shake, 7);
    GG.audio.play('mine');
    if (!G.player.dead && dist(e.x, e.y, G.player.x, G.player.y) < radius + G.player.r) {
      hurtPlayer(e.dmg * 1.5, e);
    }
    for (const other of G.enemies) {
      if (other === e || other.dead || other.isBoss) continue;
      if (dist(e.x, e.y, other.x, other.y) < radius + other.r) {
        damageEnemy(other, 35, { color: '#ff7b8e', tiny: true, knock: 0 });
      }
    }
    killEnemy(e, true);
  }

  // -----------------------------------------------------------------------
  // Damage & death
  // -----------------------------------------------------------------------
  function damageEnemy(e, amount, opts) {
    opts = opts || {};
    if (!e || e.dead) return false;
    if (e.phased) return false;
    e.hp -= amount;
    e.hitFlash = Math.max(e.hitFlash, 0.16);
    if (!opts.tiny && settings().damageNumbers) {
      addDamageText(e.x + rand(-6, 6), e.y - e.r * 0.7, Math.round(amount), opts.crit, opts.color);
    }
    if (!e.isBoss) {
      if (opts.knock) {
        const a = opts.angle !== undefined ? opts.angle : angleTo(G.player.x, G.player.y, e.x, e.y);
        e.kx += Math.cos(a) * opts.knock;
        e.ky += Math.sin(a) * opts.knock;
      }
      if (opts.knock && opts.knock > 180 && Math.random() < 0.7) {
        spawnParticles(e.x, e.y, e.color, 3, 90, { life: 0.3, size: 1.6 });
      }
    }
    if (e.hp <= 0) {
      if (e.type === 'bloater' && !e.exploding) {
        e.exploding = true;
        e.fuse = 0.8;
        e.hp = 0;
        addEffect('ring', { x: e.x, y: e.y, r0: e.r, r1: 130, color: '#ff7b8e', life: 0.8, maxLife: 0.8, width: 2, ground: true });
      } else {
        killEnemy(e, false);
      }
    }
    GG.audio.play(opts.crit ? 'crit' : 'hit');
    return true;
  }

  function killEnemy(e, fromExplosion) {
    if (e.dead) return;
    if (e.isBoss) { killBoss(e); return; }
    e.dead = true;
    e.hp = 0;
    const data = GG.ENEMIES[e.type];
    const run = G.run;
    run.kills++;
    run.combo++;
    run.comboTimer = 3.1;
    run.maxCombo = Math.max(run.maxCombo, run.combo);
    const comboMult = 1 + Math.min(run.combo - 1, 60) * 0.04;
    run.score += e.score * comboMult * diff().score * run.levelData.scoreMul;
    if ((run.passives.leech || 0) > 0) {
      G.player.hp = Math.min(G.player.maxHp, G.player.hp + 0.35 * run.passives.leech);
    }
    if (e.type === 'tidewretch' && !fromExplosion && G.enemies.length < MAX_ENEMIES - 2) {
      // A tidewretch is a body full of harbour water. Break it and the water
      // gets up again in two smaller pieces.
      for (let i = 0; i < 2; i++) {
        const a = rand(0, TAU);
        spawnEnemy('mote', clamp(e.x + Math.cos(a) * 26, 90, W - 90), clamp(e.y + Math.sin(a) * 26, 220, 680), { force: true });
      }
    }
    dropXp(e.x, e.y, e.xp, e.color);
    spawnParticles(e.x, e.y, e.color, e.elite ? 24 : 10, e.elite ? 220 : 130, { kind: 'dot', life: 0.5, size: e.elite ? 2.4 : 1.8 });
    if (e.elite) {
      addEffect('ring', { x: e.x, y: e.y, r0: 10, r1: 120, color: '#ffc857', life: 0.5, maxLife: 0.5, width: 3 });
      G.pickups.push(makePickup('token', e.x + 14, e.y, 1));
      if (Math.random() < 0.7) G.pickups.push(makePickup('health', e.x - 14, e.y, 1));
      addToast('ELITE DOWN', 'Salvage recovered.');
    } else {
      if (Math.random() < 0.025) G.pickups.push(makePickup('health', e.x, e.y, 1));
      if (Math.random() < 0.008) G.pickups.push(makePickup('purge', e.x, e.y, 1));
    }
    GG.audio.play('kill');
    if (run.kills === 100) unlockAchievement('century', run);
    if (run.combo === 25 || run.combo === 50 || run.combo === 100) {
      addEffect('ring', { x: G.player.x, y: G.player.y, r0: 20, r1: 90, color: '#ffc857', life: 0.4, maxLife: 0.4, width: 2 });
    }
  }

  function hurtPlayer(amount, source) {
    const p = G.player, run = G.run;
    if (p.dead || p.invuln > 0 || G.god) return;
    const dmg = Math.max(1, amount * (1 - p.armor));
    p.hp -= dmg;
    run.damageTaken += dmg;
    p.invuln = 0.8;
    p.hitFlash = 0.35;
    run.combo = 0;
    run.comboTimer = 0;
    G.shake = Math.max(G.shake, 13);
    G.flash = Math.max(G.flash, 0.34);
    G.flashColor = '255,60,80';
    G.hitstop = Math.max(G.hitstop, 0.055);
    addDamageText(p.x, p.y - 24, '-' + Math.round(dmg), false, '#ff7b8e');
    spawnParticles(p.x, p.y, '#ff5368', 16, 190, { kind: 'spark', life: 0.5, size: 2 });
    GG.audio.play('hurt');
    if (p.hp <= 0) {
      if (run.revives > 0) {
        run.revives--;
        p.hp = p.maxHp * 0.5;
        p.invuln = 2.6;
        addEffect('ring', { x: p.x, y: p.y, r0: 10, r1: 340, color: '#ffc857', life: 0.8, maxLife: 0.8, width: 4 });
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, p.x, p.y) < 340) {
            const a = angleTo(p.x, p.y, e.x, e.y);
            damageEnemy(e, 90, { color: '#ffc857', angle: a, knock: 500 });
            if (!e.isBoss) { e.kx += Math.cos(a) * 500; e.ky += Math.sin(a) * 500; }
          }
        }
        for (const b of G.enemyBullets) b.dead = true;
        G.enemyBullets = G.enemyBullets.filter(b => !b.dead);
        addToast('DEAD MAN’S SWITCH', 'You get one more breath.');
        GG.audio.play('pulse');
        G.flash = Math.max(G.flash, 0.4);
        G.flashColor = '246,199,106';
      } else {
        p.hp = 0;
        p.dead = true;
        p.dashT = 0;
        run.deathTimer = 1.7;
        G.slowT = 1.3;
        G.slowScale = 0.28;
        G.shake = Math.max(G.shake, 26);
        G.flash = 0.6;
        G.flashColor = '255,40,60';
        GG.audio.play('death');
      }
    }
  }

  function killBoss(e) {
    if (e.dead) return;
    e.dead = true;
    e.hp = 0;
    const run = G.run;
    const data = GG.BOSSES[e.bossKey];
    run.bossKills++;
    run.combo++;
    run.comboTimer = 4;
    run.maxCombo = Math.max(run.maxCombo, run.combo);
    run.score += (data.score || 4000) * diff().score;
    G.boss = null;
    G.slowT = 1.25;
    G.slowScale = 0.3;
    G.shake = Math.max(G.shake, 26);
    G.flash = 0.6;
    G.flashColor = '255,220,160';
    GG.audio.play('master');
    addEffect('explosion', { x: e.x, y: e.y, radius: 260, color: data.color, life: 1.0, maxLife: 1.0 });
    for (let i = 0; i < 4; i++) {
      addEffect('ring', { x: e.x, y: e.y, r0: 20, r1: 240 + i * 90, color: data.color, life: 1.0 + i * 0.12, maxLife: 1.0 + i * 0.12, width: 4 });
    }
    spawnParticles(e.x, e.y, data.color, 80, 420, { kind: 'spark', life: 1.2, size: 2.6 });
    spawnParticles(e.x, e.y, '#ffc857', 45, 260, { kind: 'dot', life: 1.0, size: 2 });
    for (const b of G.enemyBullets) b.dead = true;
    G.enemyBullets = G.enemyBullets.filter(b => !b.dead);
    dropXp(e.x, e.y, 30, '#ffc857');
    for (let i = 0; i < 3; i++) {
      G.pickups.push(makePickup('token', e.x + rand(-38, 38), e.y + rand(-28, 28), 1));
    }
    G.pickups.push(makePickup('health', e.x, e.y + 30, 1));
    addToast(data.name + ' FELLED', data.final ? 'The fog is breaking.' : 'The bridge holds. For now.', 'achievement');
    if (data.final) {
      run.victory = true;
      run.victoryTimer = 2.1;
      G.mode = 'playing';
      G.slowT = 1.0;
      G.slowScale = 0.22;
      addEffect('ring', { x: G.player.x, y: G.player.y, r0: 20, r1: 700, color: '#ffc857', life: 1.4, maxLife: 1.4, width: 6 });
      if (GG.ui) GG.ui.toast('THE FOGFATHER IS DEAD', 'The span is quiet. Hold it.', 'achievement', 4200);
    } else {
      run.victoryTimer = 0;
    }
    if (GG.ui) GG.ui.buildLoadout && GG.ui.buildLoadout();
  }

  // -----------------------------------------------------------------------
  // Bosses
  // -----------------------------------------------------------------------
  function updateBossSchedule() {
    const run = G.run;
    if (run.victory || G.boss) return;
    for (let i = 0; i < run.bossTimes.length; i++) {
      if (!run.bossSpawned[i] && run.time >= run.bossTimes[i]) {
        spawnBoss(run.bossList[i], i);
        break;
      }
    }
  }

  function spawnBoss(key, index) {
    const run = G.run;
    const data = GG.BOSSES[key];
    const d = diff();
    const p = G.player;
    run.bossSpawned[index] = true;
    const a = rand(0, TAU);
    let x = clamp(p.x + Math.cos(a) * 430, 270, W - 270);
    let y = clamp(p.y + Math.sin(a) * 300, 300, 600);
    if (dist(x, y, p.x, p.y) < 330) { x = W - x; y = H - y; }
    const hp = data.hp * d.hp;
    const e = {
      id: ++G.enemyId,
      type: 'boss',
      bossKey: key,
      isBoss: true,
      name: data.name,
      x, y,
      hp, maxHp: hp,
      r: data.r,
      speed: data.speed * (1 + (d.hp - 1) * 0.12),
      dmg: data.dmg * d.dmg,
      color: data.color,
      ai: data.ai,
      dead: false,
      angle: angleTo(x, y, p.x, p.y),
      kx: 0, ky: 0,
      hitFlash: 0,
      spawnT: 0.8,
      seed: rand(0, TAU),
      anim: 0,
      phase: 1,
      action: 'idle',
      actionT: 0,
      attackT: 2.0,
      tell: 0,
      beamAngle: 0,
      beamActive: false,
      beamActiveT: 0,
      beamWarn: 0,
      beamCount: 2,
      fireT: 0,
      spiralAngle: 0,
      chargeAngle: 0,
      slamX: 0, slamY: 0,
      enraged: false
    };
    G.enemies.push(e);
    G.boss = e;
    if (data.final) run.finalStarted = true;
    markCodex(key);
    G.flash = 0.5;
    G.flashColor = '255,80,60';
    G.shake = Math.max(G.shake, 18);
    G.slowT = 0.45;
    G.slowScale = 0.55;
    GG.audio.play('boss');
    addEffect('ring', { x, y, r0: 15, r1: 380, color: data.color, life: 1.1, maxLife: 1.1, width: 5 });
    addEffect('ring', { x, y, r0: 15, r1: 240, color: '#ffc857', life: 0.8, maxLife: 0.8, width: 2 });
    spawnParticles(x, y, data.color, 50, 320, { kind: 'smoke', life: 1.1, size: 10 });
    if (GG.ui) {
      GG.ui.showBossBar && GG.ui.showBossBar();
    }
  }

  function updateBoss(e, dt) {
    const p = G.player;
    e.anim += dt;
    e.hitFlash = Math.max(0, e.hitFlash - dt * 4);
    e.angle = angleTo(e.x, e.y, p.x, p.y);
    if (e.phase === 1 && e.hp < e.maxHp * 0.5) {
      e.phase = 2;
      e.enraged = true;
      G.shake = Math.max(G.shake, 15);
      G.flash = Math.max(G.flash, 0.3);
      G.flashColor = '255,80,90';
      GG.audio.play('boss');
      addEffect('ring', { x: e.x, y: e.y, r0: 20, r1: 330, color: e.color, life: 0.85, maxLife: 0.85, width: 4 });
      if (GG.ui) GG.ui.toast('PHASE BREAK', e.name + ' stops holding back.', 'danger');
      for (let i = 0; i < 18; i++) _spawnEnemyBullet(e.x, e.y, i / 18 * TAU, 210, e.dmg * 0.5, 6, e.color, 5);
    }

    if (e.ai === 'colossus') updateColossus(e, dt, p);
    else if (e.ai === 'oracle') updateOracle(e, dt, p);
    else if (e.ai === 'navigator') updateNavigator(e, dt, p);
    else if (e.ai === 'pumpwright') updatePumpwright(e, dt, p);
    else if (e.ai === 'lampwright') updateLampwright(e, dt, p);
    else if (e.ai === 'undertow') updateUndertow(e, dt, p);
    else updateFogfather(e, dt, p);

    if (e.beamActive) {
      const count = e.beamCount || 2;
      for (let i = 0; i < count; i++) {
        const a = e.beamAngle + i * TAU / count;
        const x2 = e.x + Math.cos(a) * 1300;
        const y2 = e.y + Math.sin(a) * 1300;
        if (C.pointLineDistance(p.x, p.y, e.x, e.y, x2, y2) < 15 + p.r) {
          hurtPlayer(e.dmg * 0.55, e);
          break;
        }
      }
    }
  }

  function bossMoveToward(e, p, speed, dt, keep) {
    const dx = p.x - e.x, dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (keep && d < keep) {
      e.x -= dx / d * speed * 0.6 * dt;
      e.y -= dy / d * speed * 0.6 * dt;
    } else if (!keep || d > keep * 1.12) {
      e.x += dx / d * speed * dt;
      e.y += dy / d * speed * dt;
    }
    e.x = clamp(e.x, 120, W - 120);
    e.y = clamp(e.y, 235, 665);
  }

  function bossStrafe(e, p, speed, dt, dir) {
    const a = angleTo(e.x, e.y, p.x, p.y) + Math.PI / 2 * (dir || 1);
    e.x += Math.cos(a) * speed * dt;
    e.y += Math.sin(a) * speed * dt;
    e.x = clamp(e.x, 120, W - 120);
    e.y = clamp(e.y, 235, 665);
  }

  function updateColossus(e, dt, p) {
    const sp = e.speed * (e.phase === 2 ? 1.28 : 1);
    if (e.action === 'idle') {
      bossMoveToward(e, p, sp, dt, 160);
      e.attackT -= dt;
      if (e.attackT <= 0) {
        const roll = Math.random();
        if (roll < 0.38) {
          e.action = 'slamWind';
          e.actionT = e.phase === 2 ? 0.72 : 0.95;
          e.slamX = p.x; e.slamY = p.y;
          addEffect('telegraphCircle', { x: e.slamX, y: e.slamY, radius: 190, color: '#ff7a4d', life: e.actionT, maxLife: e.actionT, ground: true });
        } else if (roll < 0.74) {
          e.action = 'chargeWind';
          e.actionT = e.phase === 2 ? 0.62 : 0.82;
          e.chargeAngle = angleTo(e.x, e.y, p.x, p.y);
          addEffect('telegraphLine', { x: e.x, y: e.y, angle: e.chargeAngle, length: 760, width: 52, color: '#ff7a4d', life: e.actionT, maxLife: e.actionT, ground: true });
        } else {
          e.action = 'summon';
          e.actionT = 0.7;
        }
      }
    } else if (e.action === 'slamWind') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        if (dist(p.x, p.y, e.slamX, e.slamY) < 190 + p.r) hurtPlayer(e.dmg * 1.1, e);
        addEffect('explosion', { x: e.slamX, y: e.slamY, radius: 210, color: '#ff7a4d', life: 0.6, maxLife: 0.6 });
        for (let i = 0; i < 18; i++) {
          _spawnEnemyBullet(e.slamX, e.slamY, i / 18 * TAU, 250, e.dmg * 0.4, 6, e.color, 5);
        }
        G.shake = Math.max(G.shake, 12);
        e.action = 'recover';
        e.actionT = 0.72;
      }
    } else if (e.action === 'chargeWind') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        e.action = 'charge';
        e.actionT = 0.52;
        e.chargeAngle = angleTo(e.x, e.y, p.x, p.y);
      }
    } else if (e.action === 'charge') {
      e.actionT -= dt;
      e.x += Math.cos(e.chargeAngle) * 700 * dt;
      e.y += Math.sin(e.chargeAngle) * 700 * dt;
      e.x = clamp(e.x, 100, W - 100);
      e.y = clamp(e.y, 230, 670);
      spawnParticles(e.x, e.y, e.color, 2, 80, { kind: 'spark', life: 0.3, size: 2 });
      if (e.actionT <= 0) { e.action = 'recover'; e.actionT = 0.85; }
    } else if (e.action === 'summon') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        summonMinions(e, ['mote', 'mote', 'skitter', 'brute'], 3);
        addEffect('ring', { x: e.x, y: e.y, r0: 20, r1: 220, color: e.color, life: 0.6, maxLife: 0.6, width: 3 });
        e.action = 'recover'; e.actionT = 0.7;
      }
    } else if (e.action === 'recover') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        e.action = 'idle';
        e.attackT = rand(1.5, 2.4) * (e.phase === 2 ? 0.7 : 1);
      }
    }
  }

  function updateOracle(e, dt, p) {
    const sp = e.speed * (e.phase === 2 ? 1.25 : 1);
    if (e.action === 'idle') {
      bossMoveToward(e, p, sp, dt, 330);
      bossStrafe(e, p, sp * 0.32, dt, e.phase === 2 ? -1 : 1);
      if (e.attackT > 0) {
        e.attackT -= dt;
      } else {
        const roll = Math.random();
        if (roll < 0.55) {
          e.action = 'spiral';
          e.actionT = e.phase === 2 ? 2.5 : 2.1;
          e.spiralAngle = rand(0, TAU);
          e.fireT = 0;
        } else if (roll < 0.82) {
          e.action = 'burstWind';
          e.actionT = e.phase === 2 ? 0.42 : 0.58;
          e.aimAngle = angleTo(e.x, e.y, p.x, p.y);
          addEffect('telegraphLine', { x: e.x, y: e.y, angle: e.aimAngle, length: 820, width: 13, color: e.color, life: e.actionT, maxLife: e.actionT, ground: true });
        } else {
          e.action = 'summon';
          e.actionT = 0.6;
        }
      }
      e.phaseT = (e.phaseT || 3.5) - dt;
      if (e.phaseT <= 0) {
        e.phaseT = e.phase === 2 ? 3.2 : 4.6;
        teleportBoss(e);
      }
    } else if (e.action === 'spiral') {
      e.actionT -= dt;
      e.fireT -= dt;
      if (e.fireT <= 0) {
        e.fireT = 0.085;
        const arms = e.phase === 2 ? 4 : 3;
        for (let i = 0; i < arms; i++) {
          _spawnEnemyBullet(e.x, e.y, e.spiralAngle + i * TAU / arms, 235, e.dmg * 0.45, 6, '#c7a4ff', 6);
        }
        e.spiralAngle += 0.16;
      }
      bossStrafe(e, p, sp * 0.28, dt, 1);
      if (e.actionT <= 0) { e.action = 'recover'; e.actionT = 0.6; }
    } else if (e.action === 'burstWind') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        const base = e.aimAngle || angleTo(e.x, e.y, p.x, p.y);
        const n = e.phase === 2 ? 13 : 9;
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * 0.085;
          _spawnEnemyBullet(e.x, e.y, a, 380, e.dmg * 0.55, 6.5, '#c7a4ff', 4.5);
        }
        GG.audio.play('zap');
        e.action = 'recover'; e.actionT = 0.7;
      }
    } else if (e.action === 'summon') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        summonMinions(e, ['spitter', 'spitter', 'wraith', 'mote'], 2);
        e.action = 'recover'; e.actionT = 0.5;
      }
    } else if (e.action === 'recover') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        e.action = 'idle';
        e.attackT = rand(1.4, 2.2) * (e.phase === 2 ? 0.72 : 1);
      }
    }
  }

  function teleportBoss(e) {
    const p = G.player;
    addEffect('fog', { x: e.x, y: e.y, radius: 60, color: e.color, life: 0.6, maxLife: 0.6 });
    spawnParticles(e.x, e.y, e.color, 20, 140, { kind: 'smoke', life: 0.8, size: 10 });
    const a = rand(0, TAU);
    e.x = clamp(p.x + Math.cos(a) * rand(300, 430), 180, W - 180);
    e.y = clamp(p.y + Math.sin(a) * rand(220, 330), 260, 640);
    addEffect('fog', { x: e.x, y: e.y, radius: 65, color: e.color, life: 0.65, maxLife: 0.65 });
    spawnParticles(e.x, e.y, e.color, 20, 140, { kind: 'smoke', life: 0.8, size: 10 });
    GG.audio.play('spawn');
  }

  function updateNavigator(e, dt, p) {
    const sp = e.speed * (e.phase === 2 ? 1.2 : 1);
    if (e.action === 'idle') {
      bossMoveToward(e, p, sp * 0.7, dt, 350);
      bossStrafe(e, p, sp * 0.25, dt, 1);
      e.attackT -= dt;
      if (e.attackT <= 0) {
        if (Math.random() < 0.58) {
          e.action = 'beamWind';
          e.actionT = e.phase === 2 ? 0.82 : 1.05;
          e.beamAngle = angleTo(e.x, e.y, p.x, p.y);
          e.beamCount = e.phase === 2 ? 3 : 2;
          e.beamWarn = e.actionT;
          e.beamActive = false;
        } else {
          e.action = 'volleyWind';
          e.actionT = e.phase === 2 ? 0.35 : 0.5;
          e.aimAngle = angleTo(e.x, e.y, p.x, p.y);
        }
      }
    } else if (e.action === 'beamWind') {
      e.actionT -= dt;
      e.beamWarn = Math.max(0, e.actionT);
      if (e.actionT <= 0) {
        e.action = 'beam';
        e.actionT = e.phase === 2 ? 3.7 : 3.2;
        e.beamActive = true;
        e.beamWarn = 0;
        GG.audio.play('zap');
      }
    } else if (e.action === 'beam') {
      e.actionT -= dt;
      e.beamAngle += dt * (e.phase === 2 ? 0.72 : 0.5);
      bossStrafe(e, p, sp * 0.22, dt, -1);
      if (e.actionT <= 0) {
        e.beamActive = false;
        e.action = 'recover';
        e.actionT = 0.6;
      }
    } else if (e.action === 'volleyWind') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        const base = e.aimAngle;
        for (let wave = 0; wave < 3; wave++) {
          for (let i = -2; i <= 2; i++) {
            const a = base + i * 0.07 + wave * 0.025;
            _spawnEnemyBullet(e.x, e.y, a, 410 + wave * 35, e.dmg * 0.4, 5.5, '#72f0e2', 4);
          }
        }
        GG.audio.play('cannon');
        e.action = 'recover'; e.actionT = 0.55;
      }
    } else if (e.action === 'recover') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        e.action = 'idle';
        e.attackT = rand(1.3, 2.2) * (e.phase === 2 ? 0.7 : 1);
      }
    }
  }

  function updateFogfather(e, dt, p) {
    const sp = e.speed * (e.phase === 2 ? 1.32 : 1);
    if (e.action === 'idle') {
      bossMoveToward(e, p, sp, dt, 220);
      e.attackT -= dt;
      if (e.attackT <= 0) {
        const roll = Math.random();
        if (roll < 0.26) {
          e.action = 'ringWind';
          e.actionT = e.phase === 2 ? 0.65 : 0.9;
          addEffect('telegraphCircle', { x: e.x, y: e.y, radius: 230, color: e.color, life: e.actionT, maxLife: e.actionT, ground: true });
        } else if (roll < 0.50) {
          e.action = 'spiral';
          e.actionT = e.phase === 2 ? 2.7 : 2.2;
          e.spiralAngle = rand(0, TAU);
          e.fireT = 0;
        } else if (roll < 0.72) {
          e.action = 'chargeWind';
          e.actionT = 0.7;
          e.chargeAngle = angleTo(e.x, e.y, p.x, p.y);
          addEffect('telegraphLine', { x: e.x, y: e.y, angle: e.chargeAngle, length: 900, width: 70, color: e.color, life: e.actionT, maxLife: e.actionT, ground: true });
        } else if (roll < 0.88) {
          e.action = 'summon';
          e.actionT = 0.65;
        } else {
          e.action = 'beamWind';
          e.actionT = e.phase === 2 ? 0.7 : 0.95;
          e.beamAngle = angleTo(e.x, e.y, p.x, p.y);
          e.beamCount = e.phase === 2 ? 4 : 2;
          e.beamWarn = e.actionT;
        }
      }
    } else if (e.action === 'ringWind') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        const n = e.phase === 2 ? 40 : 30;
        for (let i = 0; i < n; i++) _spawnEnemyBullet(e.x, e.y, i / n * TAU + rand(-0.04, 0.04), 230, e.dmg * 0.45, 6.5, e.color, 6);
        for (let i = 0; i < 6; i++) _spawnEnemyBullet(e.x, e.y, angleTo(e.x, e.y, p.x, p.y) + rand(-0.35, 0.35), 350, e.dmg * 0.55, 5, '#ffc857', 4);
        addEffect('ring', { x: e.x, y: e.y, r0: 30, r1: 260, color: e.color, life: 0.55, maxLife: 0.55, width: 4 });
        G.shake = Math.max(G.shake, 9);
        e.action = 'recover'; e.actionT = 0.7;
      }
    } else if (e.action === 'spiral') {
      e.actionT -= dt;
      e.fireT -= dt;
      if (e.fireT <= 0) {
        e.fireT = 0.1;
        const arms = e.phase === 2 ? 5 : 4;
        for (let i = 0; i < arms; i++) {
          _spawnEnemyBullet(e.x, e.y, e.spiralAngle + i * TAU / arms, 220, e.dmg * 0.4, 6, e.color, 7);
        }
        e.spiralAngle += 0.14;
      }
      bossStrafe(e, p, sp * 0.2, dt, -1);
      if (e.actionT <= 0) { e.action = 'recover'; e.actionT = 0.6; }
    } else if (e.action === 'chargeWind') {
      e.actionT -= dt;
      if (e.actionT <= 0) { e.action = 'charge'; e.actionT = 0.56; e.chargeAngle = angleTo(e.x, e.y, p.x, p.y); }
    } else if (e.action === 'charge') {
      e.actionT -= dt;
      e.x += Math.cos(e.chargeAngle) * 760 * dt;
      e.y += Math.sin(e.chargeAngle) * 760 * dt;
      e.x = clamp(e.x, 120, W - 120);
      e.y = clamp(e.y, 235, 665);
      spawnParticles(e.x, e.y, e.color, 3, 100, { kind: 'smoke', life: 0.5, size: 8 });
      if (e.actionT <= 0) { e.action = 'recover'; e.actionT = 0.7; }
    } else if (e.action === 'summon') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        summonMinions(e, e.phase === 2 ? ['wraith', 'wraith', 'brute', 'hound', 'bloater'] : ['mote', 'wraith', 'brute', 'hound'], 4);
        e.action = 'recover'; e.actionT = 0.65;
      }
    } else if (e.action === 'beamWind') {
      e.actionT -= dt;
      e.beamWarn = Math.max(0, e.actionT);
      if (e.actionT <= 0) { e.action = 'beam'; e.actionT = e.phase === 2 ? 3.4 : 2.7; e.beamActive = true; e.beamWarn = 0; }
    } else if (e.action === 'beam') {
      e.actionT -= dt;
      e.beamAngle += dt * (e.phase === 2 ? 0.85 : 0.55);
      if (e.actionT <= 0) { e.beamActive = false; e.action = 'recover'; e.actionT = 0.65; }
    } else if (e.action === 'recover') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        e.action = 'idle';
        e.attackT = rand(1.1, 1.8) * (e.phase === 2 ? 0.68 : 1);
      }
    }
  }

  // -----------------------------------------------------------------------
  // Level 2 apex creatures
  // -----------------------------------------------------------------------
  function updatePumpwright(e, dt, p) {
    const sp = e.speed * (e.phase === 2 ? 1.25 : 1);
    if (e.action === 'idle') {
      bossMoveToward(e, p, sp, dt, 260);
      e.attackT -= dt;
      if (e.attackT <= 0) {
        const roll = Math.random();
        if (roll < 0.34) {
          e.action = 'stompWind';
          e.actionT = e.phase === 2 ? 0.7 : 0.92;
          e.slamX = p.x; e.slamY = p.y;
          addEffect('telegraphCircle', { x: e.slamX, y: e.slamY, radius: 200, color: '#e0b04a', life: e.actionT, maxLife: e.actionT, ground: true });
        } else if (roll < 0.68) {
          e.action = 'pistonWind';
          e.actionT = e.phase === 2 ? 0.62 : 0.84;
          e.lines = [];
          const base = angleTo(e.x, e.y, p.x, p.y);
          const n = e.phase === 2 ? 4 : 3;
          for (let i = 0; i < n; i++) {
            const a = base + (i - (n - 1) / 2) * 0.22;
            e.lines.push({ x: e.x, y: e.y, angle: a });
            addEffect('telegraphLine', { x: e.x, y: e.y, angle: a, length: 900, width: 30, color: '#e0b04a', life: e.actionT, maxLife: e.actionT, ground: true });
          }
        } else if (roll < 0.86) {
          e.action = 'summon';
          e.actionT = 0.6;
        } else {
          e.action = 'vent';
          e.actionT = e.phase === 2 ? 0.55 : 0.75;
        }
      }
    } else if (e.action === 'stompWind') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        if (dist(p.x, p.y, e.slamX, e.slamY) < 200 + p.r) hurtPlayer(e.dmg * 1.15, e);
        addEffect('explosion', { x: e.slamX, y: e.slamY, radius: 220, color: '#e0b04a', life: 0.6, maxLife: 0.6 });
        for (let i = 0; i < 16; i++) _spawnEnemyBullet(e.slamX, e.slamY, i / 16 * TAU, 240, e.dmg * 0.4, 6, '#e0b04a', 5);
        G.shake = Math.max(G.shake, 12);
        e.action = 'recover'; e.actionT = 0.7;
      }
    } else if (e.action === 'pistonWind') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        for (const L of e.lines || []) {
          if (C.pointLineDistance(p.x, p.y, L.x, L.y, L.x + Math.cos(L.angle) * 900, L.y + Math.sin(L.angle) * 900) < 30 + p.r) {
            hurtPlayer(e.dmg * 0.8, e);
          }
        }
        for (const L of e.lines || []) {
          addEffect('lightning', {
            points: [{ x: L.x, y: L.y }, { x: L.x + Math.cos(L.angle) * 900, y: L.y + Math.sin(L.angle) * 900 }],
            color: '#ffd27a', life: 0.22, maxLife: 0.22, width: 3
          });
        }
        GG.audio.play('cannon');
        G.shake = Math.max(G.shake, 9);
        e.action = 'recover'; e.actionT = 0.72;
      }
    } else if (e.action === 'vent') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        for (let i = 0; i < 22; i++) _spawnEnemyBullet(e.x, e.y, i / 22 * TAU + rand(-0.05, 0.05), 200, e.dmg * 0.42, 5.5, '#ffb36b', 4.5);
        spawnParticles(e.x, e.y, '#ffb36b', 22, 200, { kind: 'smoke', life: 0.8, size: 9 });
        e.action = 'recover'; e.actionT = 0.55;
      }
    } else if (e.action === 'summon') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        summonMinions(e, e.phase === 2 ? ['tidewretch', 'tidewretch', 'sparkjaw'] : ['tidewretch', 'tidewretch'], 3);
        e.action = 'recover'; e.actionT = 0.6;
      }
    } else if (e.action === 'recover') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        e.action = 'idle';
        e.attackT = rand(1.4, 2.1) * (e.phase === 2 ? 0.72 : 1);
      }
    }
  }

  function updateLampwright(e, dt, p) {
    const sp = e.speed * (e.phase === 2 ? 1.22 : 1);
    if (!e.bombs) e.bombs = [];
    for (let i = e.bombs.length - 1; i >= 0; i--) {
      const b = e.bombs[i];
      b.t -= dt;
      if (b.t <= 0) {
        e.bombs.splice(i, 1);
        addEffect('explosion', { x: b.x, y: b.y, radius: b.r, color: '#ffd27a', life: 0.5, maxLife: 0.5 });
        if (dist(p.x, p.y, b.x, b.y) < b.r + p.r) hurtPlayer(e.dmg * 0.7, e);
        for (let k = 0; k < 8; k++) _spawnEnemyBullet(b.x, b.y, k / 8 * TAU, 210, e.dmg * 0.35, 5, '#ffe4a6', 3.6);
        G.shake = Math.max(G.shake, 6);
      }
    }
    if (e.action === 'idle') {
      bossMoveToward(e, p, sp * 0.8, dt, 340);
      bossStrafe(e, p, sp * 0.3, dt, 1);
      e.attackT -= dt;
      if (e.attackT <= 0) {
        const roll = Math.random();
        if (roll < 0.4) {
          e.action = 'orbWind';
          e.actionT = e.phase === 2 ? 0.55 : 0.75;
          e.aimAngle = angleTo(e.x, e.y, p.x, p.y);
        } else if (roll < 0.7) {
          e.action = 'rakeWind';
          e.actionT = e.phase === 2 ? 0.75 : 0.95;
          e.beamAngle = angleTo(e.x, e.y, p.x, p.y);
          e.beamCount = e.phase === 2 ? 3 : 2;
          e.beamWarn = e.actionT;
          e.beamActive = false;
        } else {
          e.action = 'ignite';
          e.actionT = 0.5;
        }
      }
    } else if (e.action === 'orbWind') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        const base = e.aimAngle || angleTo(e.x, e.y, p.x, p.y);
        const n = e.phase === 2 ? 5 : 3;
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * 0.25;
          spawnEnemyBullet(e.x, e.y, a, 190, e.dmg * 0.5, 8, '#ffc857', 4.6, 1.2);
        }
        GG.audio.play('zap');
        e.action = 'recover'; e.actionT = 0.5;
      }
    } else if (e.action === 'rakeWind') {
      e.actionT -= dt;
      e.beamWarn = Math.max(0, e.actionT);
      if (e.actionT <= 0) {
        e.action = 'rake';
        e.actionT = e.phase === 2 ? 3.0 : 2.5;
        e.beamActive = true;
        e.beamWarn = 0;
        GG.audio.play('zap');
      }
    } else if (e.action === 'rake') {
      e.actionT -= dt;
      e.beamAngle += dt * (e.phase === 2 ? 0.9 : 0.6);
      bossStrafe(e, p, sp * 0.2, dt, -1);
      if (e.actionT <= 0) { e.beamActive = false; e.action = 'recover'; e.actionT = 0.7; }
    } else if (e.action === 'ignite') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        const n = e.phase === 2 ? 5 : 4;
        for (let i = 0; i < n; i++) {
          const a = rand(0, TAU), rr = rand(120, 340);
          const x = clamp(p.x + Math.cos(a) * rr, 110, W - 110);
          const y = clamp(p.y + Math.sin(a) * rr * 0.7, 240, 660);
          e.bombs.push({ x, y, t: 1.1, r: 96 });
          addEffect('telegraphCircle', { x, y, radius: 96, color: '#ffc857', life: 1.1, maxLife: 1.1, ground: true });
        }
        e.action = 'recover'; e.actionT = 0.55;
      }
    } else if (e.action === 'recover') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        e.action = 'idle';
        e.attackT = rand(1.3, 2.0) * (e.phase === 2 ? 0.7 : 1);
      }
    }
  }

  function updateUndertow(e, dt, p) {
    const sp = e.speed * (e.phase === 2 ? 1.2 : 1);
    if (e.action === 'idle') {
      bossMoveToward(e, p, sp * 0.55, dt, 300);
      e.attackT -= dt;
      if (e.attackT <= 0) {
        const roll = Math.random();
        if (roll < 0.3) {
          e.action = 'draw';
          e.actionT = e.phase === 2 ? 1.9 : 1.5;
          e.pull = e.phase === 2 ? 150 : 105;
          addEffect('ring', { x: e.x, y: e.y, r0: 520, r1: 120, color: '#ff4d63', life: e.actionT, maxLife: e.actionT, width: 3, ground: true });
        } else if (roll < 0.55) {
          e.action = 'maelstrom';
          e.actionT = e.phase === 2 ? 2.9 : 2.4;
          e.fireT = 0;
          e.waveT = 0;
        } else if (roll < 0.78) {
          e.action = 'beamWind';
          e.actionT = e.phase === 2 ? 0.7 : 0.95;
          e.beamAngle = angleTo(e.x, e.y, p.x, p.y);
          e.beamCount = e.phase === 2 ? 4 : 3;
          e.beamWarn = e.actionT;
          e.beamActive = false;
        } else if (roll < 0.92) {
          e.action = 'summon';
          e.actionT = 0.7;
        } else {
          e.action = 'crush';
          e.actionT = 0.8;
          e.slamX = p.x; e.slamY = p.y;
          addEffect('telegraphCircle', { x: p.x, y: p.y, radius: 260, color: '#ff4d63', life: 0.8, maxLife: 0.8, ground: true });
        }
      }
    } else if (e.action === 'draw') {
      // the tide pulls. it does not ask.
      e.actionT -= dt;
      const dx = e.x - p.x, dy = e.y - p.y;
      const dd = Math.hypot(dx, dy) || 1;
      if (dd > 90 && !p.dead) {
        p.x += dx / dd * (e.pull || 105) * dt;
        p.y += dy / dd * (e.pull || 105) * dt;
        p.x = clamp(p.x, BOUNDS.left, BOUNDS.right);
        p.y = clamp(p.y, BOUNDS.top, BOUNDS.bottom);
      }
      if (Math.random() < 0.6) spawnParticles(p.x, p.y, '#ff4d63', 1, 60, { life: 0.3, size: 1.4 });
      if (e.actionT <= 0) { e.action = 'recover'; e.actionT = 0.5; }
    } else if (e.action === 'maelstrom') {
      e.actionT -= dt;
      e.fireT -= dt;
      e.waveT -= dt;
      if (e.fireT <= 0) {
        e.fireT = 0.11;
        const arms = e.phase === 2 ? 6 : 4;
        for (let i = 0; i < arms; i++) {
          _spawnEnemyBullet(e.x, e.y, e.spiralAngle + i * TAU / arms, 210, e.dmg * 0.4, 6, '#ff4d63', 6);
        }
        e.spiralAngle += 0.2;
      }
      if (e.waveT <= 0) {
        e.waveT = 0.9;
        const n = e.phase === 2 ? 30 : 22;
        for (let i = 0; i < n; i++) _spawnEnemyBullet(e.x, e.y, i / n * TAU + rand(-0.05, 0.05), 300, e.dmg * 0.35, 5.5, '#ff9a5c', 4.2);
        addEffect('ring', { x: e.x, y: e.y, r0: 40, r1: 320, color: '#ff4d63', life: 0.6, maxLife: 0.6, width: 3 });
      }
      const dx = p.x - e.x, dy = p.y - e.y;
      const dd = Math.hypot(dx, dy) || 1;
      const drift = e.phase === 2 ? 46 : 32;
      e.x += dx / dd * drift * dt;
      e.y += dy / dd * drift * dt;
      e.x = clamp(e.x, 130, W - 130);
      e.y = clamp(e.y, 250, 650);
      if (e.actionT <= 0) { e.action = 'recover'; e.actionT = 0.65; }
    } else if (e.action === 'beamWind') {
      e.actionT -= dt;
      e.beamWarn = Math.max(0, e.actionT);
      if (e.actionT <= 0) {
        e.action = 'beam';
        e.actionT = e.phase === 2 ? 3.2 : 2.6;
        e.beamActive = true;
        e.beamWarn = 0;
        GG.audio.play('boss');
      }
    } else if (e.action === 'beam') {
      e.actionT -= dt;
      e.beamAngle += dt * (e.phase === 2 ? 0.8 : 0.55);
      bossStrafe(e, p, sp * 0.16, dt, -1);
      if (e.actionT <= 0) { e.beamActive = false; e.action = 'recover'; e.actionT = 0.7; }
    } else if (e.action === 'crush') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        if (dist(p.x, p.y, e.slamX, e.slamY) < 260 + p.r) hurtPlayer(e.dmg * 1.05, e);
        addEffect('explosion', { x: e.slamX, y: e.slamY, radius: 290, color: '#ff4d63', life: 0.7, maxLife: 0.7 });
        for (let i = 0; i < 24; i++) _spawnEnemyBullet(e.slamX, e.slamY, i / 24 * TAU, 230, e.dmg * 0.4, 6, '#ff4d63', 5);
        G.shake = Math.max(G.shake, 14);
        e.action = 'recover'; e.actionT = 0.7;
      }
    } else if (e.action === 'summon') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        summonMinions(e, e.phase === 2 ? ['tidewretch', 'tidewretch', 'sparkjaw', 'floodlight'] : ['tidewretch', 'sparkjaw', 'floodlight'], 4);
        e.action = 'recover'; e.actionT = 0.65;
      }
    } else if (e.action === 'recover') {
      e.actionT -= dt;
      if (e.actionT <= 0) {
        e.action = 'idle';
        e.attackT = rand(1.2, 1.8) * (e.phase === 2 ? 0.7 : 1);
      }
    }
  }

  function summonMinions(e, types, spread) {
    for (let i = 0; i < types.length; i++) {
      const a = rand(0, TAU);
      const rr = rand(90, 190);
      const x = clamp(e.x + Math.cos(a) * rr, 90, W - 90);
      const y = clamp(e.y + Math.sin(a) * rr, 230, 670);
      spawnEnemy(types[i], x, y, { force: true });
    }
  }

  // -----------------------------------------------------------------------
  // Projectiles
  // -----------------------------------------------------------------------
  function _spawnEnemyBullet(x, y, angle, speed, dmg, r, color, life, homing) {
    if (G.enemyBullets.length > 750) G.enemyBullets.shift();
    G.enemyBullets.push({
      x, y, px: x, py: y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      r: r || 6, dmg: dmg || 8, color: color || '#ff5368',
      life: life || 5, maxLife: life || 5,
      homing: homing || 0
    });
  }
  function spawnEnemyBullet(x, y, angle, speed, dmg, r, color, life, homing) {
    _spawnEnemyBullet(x, y, angle, speed, dmg, r, color, life, homing);
  }

  function updatePlayerBullets(dt) {
    const p = G.player;
    for (const b of G.playerBullets) {
      b.px = b.x; b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -60 || b.x > W + 60 || b.y < -60 || b.y > H + 60) {
        b.dead = true;
        continue;
      }
      // crates
      for (const c of G.crates) {
        if (c.dead) continue;
        if (C.segmentCircle(b.px, b.py, b.x, b.y, c.x, c.y, c.r || 23)) {
          c.hp -= b.dmg;
          c.hitFlash = 0.15;
          spawnParticles(b.x, b.y, '#ffb35c', 3, 70, { life: 0.25, size: 1.4 });
          if (c.hp <= 0) destroyCrate(c);
          if (!b.pierce) { b.dead = true; break; }
        }
      }
      if (b.dead) continue;
      for (const e of G.enemies) {
        if (e.dead || e.phased) continue;
        if (b.hitSet.has(e.id)) continue;
        if (C.segmentCircle(b.px, b.py, b.x, b.y, e.x, e.y, e.r + b.r)) {
          b.hitSet.add(e.id);
          damageEnemy(e, b.dmg, {
            color: b.color, crit: b.crit, knock: b.knock,
            angle: Math.atan2(b.vy, b.vx)
          });
          spawnParticles(b.x, b.y, b.color, b.crit ? 7 : 3, 90, { kind: 'spark', life: 0.25, size: 1.4 });
          if (b.pierce > 0) b.pierce--;
          else { b.dead = true; break; }
        }
      }
    }
    G.playerBullets = G.playerBullets.filter(b => !b.dead);
  }

  function updateEnemyBullets(dt) {
    const p = G.player;
    for (const b of G.enemyBullets) {
      if (b.dead) continue;
      b.px = b.x; b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.homing && !p.dead) {
        const want = angleTo(b.x, b.y, p.x, p.y);
        const cur = Math.atan2(b.vy, b.vx);
        const delta = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
        const turn = clamp(delta, -b.homing * dt, b.homing * dt);
        const sp = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(cur + turn) * sp;
        b.vy = Math.sin(cur + turn) * sp;
      }
      if (b.life <= 0 || b.x < -80 || b.x > W + 80 || b.y < -80 || b.y > H + 80) {
        b.dead = true;
        continue;
      }
      if (!p.dead && C.segmentCircle(b.px, b.py, b.x, b.y, p.x, p.y, p.r + b.r * 0.7)) {
        b.dead = true;
        hurtPlayer(b.dmg, b);
        spawnParticles(b.x, b.y, b.color, 5, 80, { life: 0.3, size: 1.6 });
      }
    }
    G.enemyBullets = G.enemyBullets.filter(b => !b.dead);
  }

  // -----------------------------------------------------------------------
  // Pickups, crates, XP
  // -----------------------------------------------------------------------
  function makePickup(type, x, y, value) {
    return {
      type, x, y, value,
      vx: rand(-30, 30), vy: rand(-30, 30),
      seed: rand(0, TAU), life: type === 'xp' ? 60 : 42,
      dead: false
    };
  }

  function dropXp(x, y, total, color) {
    if (total <= 0) return;
    const count = total >= 8 ? 4 : total >= 4 ? 2 : 1;
    const val = total / count;
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU);
      const p = makePickup('xp', x + Math.cos(a) * rand(2, 14), y + Math.sin(a) * rand(2, 14), val);
      p.vx = Math.cos(a) * rand(30, 120);
      p.vy = Math.sin(a) * rand(30, 120);
      p.color = val >= 7 ? '#ffc857' : val >= 3 ? '#72f0e2' : color || '#73f0df';
      G.pickups.push(p);
    }
  }

  function updatePickups(dt) {
    const p = G.player;
    for (const it of G.pickups) {
      it.life -= dt;
      if (it.life <= 0) { it.dead = true; continue; }
      it.x += (it.vx || 0) * dt;
      it.y += (it.vy || 0) * dt;
      it.vx *= Math.exp(-3.2 * dt);
      it.vy *= Math.exp(-3.2 * dt);
      const d = dist(it.x, it.y, p.x, p.y);
      if (d < p.pickupRadius) {
        const a = angleTo(it.x, it.y, p.x, p.y);
        const pull = lerp(300, 1100, clamp01(1 - d / p.pickupRadius));
        it.vx = lerp(it.vx, Math.cos(a) * pull, clamp01(dt * 9));
        it.vy = lerp(it.vy, Math.sin(a) * pull, clamp01(dt * 9));
      }
      if (d < 24) collectPickup(it);
    }
    G.pickups = G.pickups.filter(i => !i.dead);
  }

  function collectPickup(it) {
    if (it.dead) return;
    it.dead = true;
    const p = G.player;
    if (it.type === 'xp') {
      gainXp(it.value * p.xpMult);
      GG.audio.play('xp');
      spawnParticles(it.x, it.y, it.color || '#72f0e2', 3, 60, { life: 0.25, size: 1.2 });
    } else if (it.type === 'token') {
      G.run.tokensBonus += it.value || 1;
      GG.audio.play('pickup');
      addToast('BRIDGE SCRIP +' + (it.value || 1), 'Recovered from the fog.', 'achievement', 2200);
      spawnParticles(it.x, it.y, '#ffc857', 12, 120, { life: 0.6, size: 1.8 });
    } else if (it.type === 'health') {
      const heal = Math.min(p.maxHp - p.hp, 30);
      p.hp += heal;
      addDamageText(p.x, p.y - 28, '+' + Math.round(heal), false, '#8ff5d2');
      GG.audio.play('pickup');
      spawnParticles(it.x, it.y, '#8ff5d2', 10, 110, { life: 0.55, size: 1.6 });
    } else if (it.type === 'purge') {
      fogFlare();
    }
  }

  function fogFlare() {
    const p = G.player;
    addEffect('ring', { x: p.x, y: p.y, r0: 20, r1: 760, color: '#ffffff', life: 0.9, maxLife: 0.9, width: 7 });
    addEffect('ring', { x: p.x, y: p.y, r0: 10, r1: 540, color: '#ffc857', life: 0.65, maxLife: 0.65, width: 3 });
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (dist(p.x, p.y, e.x, e.y) < 700) {
        damageEnemy(e, 90 + G.run.level * 6, { color: '#fff3cf', tiny: true, knock: 300, angle: angleTo(p.x, p.y, e.x, e.y) });
        if (!e.isBoss) { e.kx += Math.cos(angleTo(p.x, p.y, e.x, e.y)) * 300; e.ky += Math.sin(angleTo(p.x, p.y, e.x, e.y)) * 300; }
      }
    }
    for (const b of G.enemyBullets) b.dead = true;
    G.enemyBullets = G.enemyBullets.filter(b => !b.dead);
    G.player.hp = Math.min(G.player.maxHp, G.player.hp + 8);
    G.shake = Math.max(G.shake, 14);
    G.flash = 0.45;
    G.flashColor = '255,240,200';
    GG.audio.play('pulse');
    addToast('FOG FLARE', 'The bridge burns bright.', 'achievement');
  }

  function gainXp(amount) {
    const run = G.run;
    run.xp += amount;
    let leveled = false;
    while (run.xp >= run.xpNext) {
      run.xp -= run.xpNext;
      run.level++;
      run.xpNext = xpNeed(run.level);
      run.pendingLevels++;
      leveled = true;
    }
    if (leveled) {
      addEffect('levelup', { x: G.player.x, y: G.player.y, radius: 140, life: 0.9, maxLife: 0.9 });
      addEffect('ring', { x: G.player.x, y: G.player.y, r0: 15, r1: 130, color: '#ffc857', life: 0.6, maxLife: 0.6, width: 3 });
      spawnParticles(G.player.x, G.player.y, '#ffc857', 20, 200, { kind: 'spark', life: 0.7, size: 2 });
      GG.audio.play('level');
    }
  }

  function checkLevelUp() {
    if (G.run.pendingLevels > 0 && G.mode === 'playing' && !G.run.victory && !G.run.deathTimer) {
      if (GG.ui) GG.ui.openLevelUp();
    }
  }

  function updateCrates(dt) {
    for (const c of G.crates) {
      c.hitFlash = Math.max(0, c.hitFlash - dt * 5);
      c.angle += Math.sin(G.ambientTime * 2 + c.seed) * 0.0004;
    }
    G.crates = G.crates.filter(c => !c.dead);
  }

  function spawnCrate(x, y, elite) {
    G.crates.push({
      x: clamp(x, 110, W - 110),
      y: clamp(y, 245, 655),
      hp: elite ? 90 : 50,
      maxHp: elite ? 90 : 50,
      r: 23,
      angle: rand(-0.2, 0.2),
      seed: rand(0, TAU),
      hitFlash: 0,
      elite: !!elite,
      dead: false
    });
    addEffect('spawn', { x, y, radius: 30, color: '#ffb35c', life: 0.5, maxLife: 0.5 });
  }

  function destroyCrate(c) {
    c.dead = true;
    spawnParticles(c.x, c.y, '#ffb35c', 18, 220, { kind: 'spark', life: 0.55, size: 2 });
    GG.audio.play('mine');
    dropXp(c.x, c.y, c.elite ? 12 : 5, '#ffc857');
    if (c.elite) {
      G.pickups.push(makePickup('token', c.x + 16, c.y, 1));
      G.pickups.push(makePickup('health', c.x - 16, c.y, 1));
    } else {
      if (Math.random() < 0.55) G.pickups.push(makePickup('health', c.x, c.y, 1));
      if (Math.random() < 0.12) G.pickups.push(makePickup('purge', c.x, c.y, 1));
    }
  }

  // -----------------------------------------------------------------------
  // Director events
  // -----------------------------------------------------------------------
  function updateEvents(dt) {
    const run = G.run;
    if (G.boss || run.grace > 0 || run.time > run.length - 8) return;
    run.eventTimer -= dt;
    if (run.eventTimer > 0) return;
    run.eventTimer = rand(26, 38);
    if (run.time < 28) return;
    const roll = Math.random();
    if (run.stage === 2) {
      // The undercroft director: water pushes bodies up through the sump, and
      // every lamp in the ceiling is a threat.
      if (roll < 0.24) {
        const side = randInt(0, 1);
        for (let i = 0; i < 4; i++) spawnEnemy('tidewretch', side ? W + 40 : -40, 220 + rand(0, 450), { force: true });
        addToast('FLOOD SURGE', 'The water is coming up the span.', 'danger');
      } else if (roll < 0.44) {
        for (let i = 0; i < 2; i++) {
          const pos = spawnPosition(320);
          spawnEnemy('floodlight', pos.x, pos.y, { force: true });
        }
        addToast('WORK LIGHTS', 'Something switched the lamps on.', 'danger');
      } else if (roll < 0.6) {
        const p = G.player;
        for (let i = 0; i < 2; i++) {
          const a = rand(0, TAU);
          spawnCrate(p.x + Math.cos(a) * rand(150, 300), p.y + Math.sin(a) * rand(100, 220), false);
        }
        addToast('SALVAGE DROP', 'Bridge cargo. Break it open.', 'achievement');
      } else if (roll < 0.82 && run.time > 90) {
        const side = randInt(0, 1);
        for (let i = 0; i < 4; i++) spawnEnemy('sparkjaw', side ? W + 40 : -40, 220 + rand(0, 450), { force: true });
        addToast('LIVE CONDUIT', 'They are running the cables.', 'danger');
      } else if (run.time > 150) {
        const p = G.player;
        for (let i = 0; i < 3; i++) {
          const a = i / 3 * TAU + rand(0, 1);
          spawnEnemy('wraith', clamp(p.x + Math.cos(a) * 380, 90, W - 90), clamp(p.y + Math.sin(a) * 280, 230, 670), { force: true });
        }
        addToast('COLD SPOTS', 'The fog still knows your name.', 'danger');
      }
      return;
    }
    if (roll < 0.28) {
      // swarm ring
      const p = G.player;
      const count = 10 + Math.floor(run.time / 90);
      for (let i = 0; i < count; i++) {
        const a = i / count * TAU;
        const x = clamp(p.x + Math.cos(a) * 460, 50, W - 50);
        const y = clamp(p.y + Math.sin(a) * 330, 190, 710);
        spawnEnemy('skitter', x, y, { force: true });
      }
      addToast('SWARM SIGNAL', 'They are closing the span.', 'danger');
      GG.audio.play('spawn');
    } else if (roll < 0.47) {
      for (let i = 0; i < 3; i++) {
        const pos = spawnPosition(300);
        spawnEnemy('brute', pos.x, pos.y, { force: true });
      }
      addToast('HEAVY CONTACT', 'Something big is on the deck.', 'danger');
    } else if (roll < 0.65) {
      const p = G.player;
      for (let i = 0; i < 2; i++) {
        const a = rand(0, TAU);
        spawnCrate(p.x + Math.cos(a) * rand(150, 300), p.y + Math.sin(a) * rand(100, 220), false);
      }
      addToast('SUPPLY DROP', 'Bridge cargo ahead. Break it open.', 'achievement');
    } else if (roll < 0.82 && run.time > 150) {
      const side = randInt(0, 1);
      for (let i = 0; i < 5; i++) {
        spawnEnemy('hound', side ? W + 40 : -40, 220 + rand(0, 450), { force: true });
      }
      addToast('HUNTER PACK', 'Do not let them line up.', 'danger');
    } else if (run.time > 260) {
      const p = G.player;
      for (let i = 0; i < 3; i++) {
        const a = i / 3 * TAU + rand(0, 1);
        spawnEnemy('wraith', clamp(p.x + Math.cos(a) * 380, 90, W - 90), clamp(p.y + Math.sin(a) * 280, 230, 670), { force: true });
      }
      addToast('COLD SPOTS', 'The fog is looking back.', 'danger');
    }
  }

  // -----------------------------------------------------------------------
  // Effects & juice
  // -----------------------------------------------------------------------
  function addEffect(type, o) {
    const e = { type, ...o };
    if (e.life === undefined) e.life = 0.5;
    if (e.maxLife === undefined) e.maxLife = e.life;
    G.effects.push(e);
    if (G.effects.length > 220) G.effects.shift();
    return e;
  }

  function updateEffects(dt) {
    for (const e of G.effects) e.life -= dt;
    G.effects = G.effects.filter(e => e.life > 0);
  }

  function spawnParticles(x, y, color, count, speed, opts) {
    opts = opts || {};
    const kind = opts.kind || 'dot';
    for (let i = 0; i < count; i++) {
      if (G.particles.length > MAX_PARTICLES) G.particles.shift();
      const a = opts.angle !== undefined ? opts.angle + rand(-0.9, 0.9) : rand(0, TAU);
      const sp = rand(speed * 0.35, speed);
      const life = (opts.life || 0.5) * rand(0.65, 1.25);
      G.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life, maxLife: life, color, size: (opts.size || 2) * rand(0.6, 1.4),
        kind
      });
    }
  }

  function updateParticles(dt) {
    for (const p of G.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') {
        p.vx *= Math.exp(-1.8 * dt);
        p.vy *= Math.exp(-1.8 * dt);
        p.vy -= 6 * dt;
      } else {
        p.vx *= Math.exp(-4 * dt);
        p.vy *= Math.exp(-4 * dt);
      }
    }
    G.particles = G.particles.filter(p => p.life > 0);
  }

  function addDamageText(x, y, amount, crit, color) {
    if (G.texts.length > 72) G.texts.shift();
    const txt = (amount > 0 ? '' : '') + amount;
    G.texts.push({
      x, y, text: String(txt), crit: !!crit,
      color: color || (crit ? '#ffd27a' : '#f2ead8'),
      size: crit ? 23 : 15, life: crit ? 0.85 : 0.65, maxLife: crit ? 0.85 : 0.65,
      vy: crit ? 52 : 38
    });
  }

  function updateTexts(dt) {
    for (const t of G.texts) {
      t.life -= dt;
      t.y -= t.vy * dt;
      t.vy *= Math.exp(-2.2 * dt);
    }
    G.texts = G.texts.filter(t => t.life > 0);
  }

  function updateCombo(dt) {
    const run = G.run;
    if (run.comboTimer > 0) {
      run.comboTimer -= dt;
      if (run.comboTimer <= 0) {
        run.combo = 0;
        run.comboTimer = 0;
      }
    }
  }

  function addToast(title, sub, kind, duration) {
    if (GG.ui) GG.ui.toast(title, sub, kind, duration);
  }

  // -----------------------------------------------------------------------
  // Level-up cards
  // -----------------------------------------------------------------------
  function makeCards() {
    const run = G.run;
    const ownedWeapons = Object.keys(run.weapons);
    const ownedPassives = Object.keys(run.passives);
    const pool = [];
    for (const id of ownedWeapons) {
      const lv = run.weapons[id].level;
      if (lv < 5) pool.push({ kind: 'weapon', id, weight: 5.4 });
    }
    for (const id of GG.WEAPON_ORDER) {
      if (!run.weapons[id] && ownedWeapons.length < 5) {
        pool.push({ kind: 'weapon', id, weight: 2.0 });
      }
    }
    for (const id of ownedPassives) {
      if (run.passives[id] < 5) pool.push({ kind: 'passive', id, weight: 3.8 });
    }
    for (const id of GG.PASSIVE_ORDER) {
      if (!run.passives[id] && ownedPassives.length < 5) {
        pool.push({ kind: 'passive', id, weight: 2.2 });
      }
    }
    const cards = [];
    const available = pool.slice();
    while (cards.length < 3 && available.length) {
      let total = 0;
      for (const a of available) total += a.weight;
      let roll = Math.random() * total;
      let idx = 0;
      for (let i = 0; i < available.length; i++) {
        roll -= available[i].weight;
        if (roll <= 0) { idx = i; break; }
      }
      const pick = available.splice(idx, 1)[0];
      cards.push(makeCard(pick.kind, pick.id));
    }
    if (cards.length < 3) {
      const fallbacks = ['heal', 'score', 'purge'];
      while (cards.length < 3) cards.push(makeFallbackCard(fallbacks.shift()));
    }
    run.cards = cards;
    return cards;
  }

  function makeCard(kind, id) {
    const run = G.run;
    if (kind === 'weapon') {
      const data = GG.WEAPONS[id];
      const owned = run.weapons[id];
      const next = owned ? owned.level + 1 : 1;
      let rarity = 'STANDARD';
      if (next === 5) rarity = 'MASTERWORK';
      else if (next === 4) rarity = 'RARE';
      else if (!owned) rarity = 'NEW';
      return {
        kind, id, next,
        name: data.name,
        icon: data.icon,
        color: next === 5 ? '#ffc857' : data.color,
        sub: (owned ? 'WEAPON UPGRADE' : 'NEW WEAPON') + ' · LV ' + next,
        desc: data.levelDesc[next - 1] || data.desc,
        bonus: next === 5 ? data.mastery : 'Level ' + next + ' of 5',
        rarity,
        pips: 5
      };
    }
    const data = GG.PASSIVES[id];
    const current = run.passives[id] || 0;
    const next = current + 1;
    let rarity = next === 5 ? 'MASTERWORK' : next === 4 ? 'RARE' : !current ? 'NEW' : 'STANDARD';
    return {
      kind, id, next,
      name: data.name,
      icon: data.icon,
      color: data.color,
      sub: (current ? 'PASSIVE UPGRADE' : 'NEW PASSIVE') + ' · LV ' + next,
      desc: data.desc,
      bonus: data.effect + (next > 1 ? ` (stack ${next})` : ''),
      rarity,
      pips: 5
    };
  }

  function makeFallbackCard(id) {
    if (id === 'heal') return {
      kind: 'fallback', id, next: 1, name: 'FIELD RATION', icon: '✚', color: '#8ff5d2',
      sub: 'SUPPLY', desc: 'A warm ration and a clean bandage.', bonus: 'Restore 35 HP', rarity: 'SUPPLY', pips: 0
    };
    if (id === 'score') return {
      kind: 'fallback', id, next: 1, name: 'BOUNTY CLAIM', icon: '◈', color: '#ffc857',
      sub: 'BRIDGE SCRIP', desc: 'Paperwork filed in the middle of a monster attack.', bonus: '+2 Bridge Scrip and +500 score', rarity: 'SALVAGE', pips: 0
    };
    return {
      kind: 'fallback', id: 'purge', next: 1, name: 'EMERGENCY FLARE', icon: '✸', color: '#ffffff',
      sub: 'ONE USE', desc: 'Light the whole span. Clear the deck.', bonus: 'Purge bullets and damage all enemies', rarity: 'EMERGENCY', pips: 0
    };
  }

  function chooseCard(index) {
    const run = G.run;
    const card = run.cards[index];
    if (!card) return;
    if (card.kind === 'weapon') {
      if (!run.weapons[card.id]) run.weapons[card.id] = { level: 0, cd: 0.2, tick: 0 };
      run.weapons[card.id].level++;
      if (run.weapons[card.id].level >= 5) {
        unlockAchievement('masterwork', run);
        if (GG.ui) GG.ui.toast('WEAPON MASTERED', GG.WEAPONS[card.id].name + ' reached its final form.', 'achievement', 2800);
      }
      if (card.id === 'drone') syncDrones();
      GG.audio.play(card.next === 5 ? 'master' : 'pickup');
      addEffect('ring', { x: G.player.x, y: G.player.y, r0: 10, r1: 100, color: card.color, life: 0.5, maxLife: 0.5, width: 2 });
    } else if (card.kind === 'passive') {
      run.passives[card.id] = (run.passives[card.id] || 0) + 1;
      const before = G.player.maxHp;
      recalcPlayer();
      if (card.id === 'plating') {
        G.player.hp = Math.min(G.player.maxHp, G.player.hp + 15);
        addDamageText(G.player.x, G.player.y - 28, '+' + (G.player.maxHp - before), false, '#8ff5d2');
      }
      GG.audio.play(card.next === 5 ? 'master' : 'pickup');
    } else {
      if (card.id === 'heal') {
        G.player.hp = Math.min(G.player.maxHp, G.player.hp + 35);
        addDamageText(G.player.x, G.player.y - 28, '+35', false, '#8ff5d2');
      } else if (card.id === 'score') {
        run.score += 500;
        run.tokensBonus += 2;
      } else if (card.id === 'purge') {
        fogFlare();
      }
      GG.audio.play('pickup');
    }
    run.pendingLevels--;
    if (GG.ui) GG.ui.buildLoadout();
    if (run.pendingLevels > 0) {
      makeCards();
      if (GG.ui) GG.ui.renderCards();
    } else if (GG.ui) {
      GG.ui.closeLevelUp();
    }
  }

  function rerollCards() {
    const run = G.run;
    if (run.rerolls <= 0) return false;
    run.rerolls--;
    makeCards();
    if (GG.ui) GG.ui.renderCards();
    GG.audio.play('click');
    return true;
  }

  function skipLevel() {
    const run = G.run;
    G.player.hp = Math.min(G.player.maxHp, G.player.hp + 15);
    addDamageText(G.player.x, G.player.y - 26, '+15', false, '#8ff5d2');
    run.pendingLevels--;
    if (run.pendingLevels > 0) {
      makeCards();
      if (GG.ui) GG.ui.renderCards();
    } else if (GG.ui) {
      GG.ui.closeLevelUp();
    }
    GG.audio.play('click');
  }

  // -----------------------------------------------------------------------
  // Achievements, end of run
  // -----------------------------------------------------------------------
  function unlockAchievement(id, run) {
    const sv = C.save;
    if (sv.achievements[id]) return false;
    if (!GG.ACHIEVEMENTS[id]) return false;
    sv.achievements[id] = true;
    C.persist();
    if (run && !run.unlockedAchievements.includes(id)) run.unlockedAchievements.push(id);
    GG.audio.play('achievement');
    if (GG.ui) GG.ui.toast('ACHIEVEMENT', GG.ACHIEVEMENTS[id].name + ' — ' + GG.ACHIEVEMENTS[id].desc, 'achievement', 3400);
    return true;
  }

  function checkMetaAchievements() {
    const sv = C.save;
    let total = 0;
    for (const id of GG.ARMORY_ORDER) total += sv.armory[id] || 0;
    if (total >= 8) unlockAchievement('well_equipped', G.run || null);
  }

  function endRun(victory, abandoned) {
    const run = G.run;
    if (!run || run.ended) return;
    run.ended = true;
    run.victory = !!victory;
    run.abandoned = !!abandoned;
    G.mode = 'results';
    G.boss = null;
    run.victoryTimer = 0;
    run.deathTimer = 0;
    const sv = C.save;
    const d = diff();
    const lvl = run.levelData;
    const scoreTerm = Math.min(140, run.score / 3500);
    const killTerm = Math.min(110, run.kills * 0.04);
    const levelTerm = Math.min(40, run.level * 0.75);
    const bossTerm = run.bossKills * 15;
    const victoryTerm = victory ? 75 : 0;
    const base = scoreTerm + killTerm + levelTerm + bossTerm + victoryTerm;
    let earned = Math.max(1, Math.floor(base * d.tokens * lvl.tokenMul)) + run.tokensBonus;
    if (abandoned) earned = Math.max(1, Math.floor(earned * 0.65));
    const oldBest = sv.levelBest[run.levelId] || 0;
    const newBest = run.score > oldBest;
    if (newBest) sv.levelBest[run.levelId] = Math.floor(run.score);
    sv.bestScore = Math.max(sv.bestScore || 0, Math.floor(run.score));
    if (run.score > (sv.best[run.diff] || 0)) sv.best[run.diff] = Math.floor(run.score);
    sv.tokens += earned;
    sv.runs++;
    sv.totalKills += run.kills;
    let newlyUnlocked = null;
    if (victory) {
      sv.wins = (sv.wins || 0) + 1;
      sv.nightmareUnlocked = true;
      sv.levelWins[run.levelId] = (sv.levelWins[run.levelId] || 0) + 1;
      const next = lvl.next ? GG.LEVELS[lvl.next] : null;
      if (next && !sv.levels.includes(next.id)) {
        sv.levels.push(next.id);
        newlyUnlocked = next;
      }
    }
    unlockAchievement('first_shift', run);
    if (victory && run.levelId === 'span') unlockAchievement('bridge_held', run);
    if (victory && run.levelId === 'undercroft') unlockAchievement('tide_broken', run);
    if (sv.levelWins.span > 0 && sv.levelWins.undercroft > 0) unlockAchievement('double_shift', run);
    if (run.kills >= 100) unlockAchievement('century', run);
    if (run.score >= 50000) unlockAchievement('high_roller', run);
    if (victory && run.diff === 'nightmare' && run.levelId === 'span') unlockAchievement('nightmare_win', run);
    if (victory && run.damageTaken <= 0.01) unlockAchievement('untouchable', run);
    let totalArmory = 0;
    for (const id of GG.ARMORY_ORDER) totalArmory += sv.armory[id] || 0;
    if (totalArmory >= 8) unlockAchievement('well_equipped', run);
    C.persist();
    GG.audio.setIntensity(0.3);
    GG.audio.play(victory ? 'victory' : 'death');
    if (GG.ui) {
      GG.ui.hideHud();
      GG.ui.showResults({
        victory,
        abandoned,
        score: Math.floor(run.score),
        newBest,
        oldBest,
        time: run.time,
        kills: run.kills,
        level: run.level,
        maxCombo: run.maxCombo,
        bosses: run.bossKills,
        damage: Math.round(run.damageTaken),
        tokens: earned,
        tokensBonus: run.tokensBonus,
        difficulty: run.diff,
        char: run.char,
        levelId: run.levelId,
        levelName: lvl.name,
        levelNum: lvl.num,
        nextLevel: lvl.next && sv.levels.includes(lvl.next) ? lvl.next : null,
        nextLevelName: newlyUnlocked ? newlyUnlocked.name : (lvl.next ? GG.LEVELS[lvl.next].name : null),
        newlyUnlocked: newlyUnlocked ? newlyUnlocked.id : null,
        achievements: run.unlockedAchievements.slice()
      });
    }
  }

  function abandonRun() { endRun(false, true); }

  // -----------------------------------------------------------------------
  // Debug hooks (also used by the automated smoke test)
  // -----------------------------------------------------------------------
  const debug = {
    get G() { return G; },
    start: startRun,
    spawn(type, x, y) { return spawnEnemy(type || 'mote', x || 700, y || 300, { force: true }); },
    boss(key) { spawnBoss(key || 'gateman', 0); },
    damage(n) { hurtPlayer(n || 10, null); },
    xp(n) { gainXp(n || 20); },
    win() {
      const run = G.run;
      if (G.boss) killBoss(G.boss);
      if (!G.boss && run && !run.victory) {
        const idx = run.bossList.length - 1;
        spawnBoss(run.bossList[idx], idx);
        if (G.boss) killBoss(G.boss);
      }
    },
    killBoss() { if (G.boss) killBoss(G.boss); },
    hurtAll(n) {
      for (const e of G.enemies.slice()) damageEnemy(e, n || 99999, { tiny: true, knock: 0 });
    },
    startLevel(id) { G.selectedLevel = id; startRun(); },
    unlockLevel(id) {
      if (GG.LEVELS[id] && !C.save.levels.includes(id)) {
        C.save.levels.push(id);
        C.persist();
      }
    },
    end: () => endRun(false, false),
    god(v) { G.god = v !== false; },
    cards: makeCards,
    choose: chooseCard,
    refill() {
      G.run.pendingLevels += 1;
      checkLevelUp();
    }
  };

  GG.logic = {
    startRun, update, endRun, abandonRun, recalcPlayer, syncDrones,
    makeCards, chooseCard, rerollCards, skipLevel, closeLevelUp: null,
    unlockAchievement, checkMetaAchievements, spawnCrate, addEffect,
    spawnParticles, addToast, debug, xpNeed,
    levelUnlocked, level, levelFor: (id) => GG.levelFor(id),
    get BOUNDS() { return BOUNDS; }
  };
  window.__GG = debug;
})();
