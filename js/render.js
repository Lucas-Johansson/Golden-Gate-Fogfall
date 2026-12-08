/* =========================================================================
   GOLDEN GATE: FOGFALL
   Part 2 — all canvas rendering: bridge, wardens, monsters, bosses, juice.
   ========================================================================= */
(function () {
  'use strict';
  const GG = window.GG;
  const C = GG.core, G = GG.G;
  const W = C.W, H = C.H, ctx = C.ctx;
  const TAU = Math.PI * 2;
  const { clamp, clamp01, lerp, rgba, dist, angleTo } = C;

  function settings() { return C.save.settings; }

  // -----------------------------------------------------------------------
  // Frame entry
  // -----------------------------------------------------------------------
  function drawFrame() {
    C.resetTransform();
    ctx.fillStyle = '#02070b';
    ctx.fillRect(0, 0, W, H);
    if (G.run && G.mode !== 'menu') {
      drawWorld();
    } else {
      drawAmbient();
    }
    if (G.mode === 'playing' && G.player && !G.player.dead) drawCrosshair();
    if (G.flash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(${G.flashColor},${G.flash * 0.34})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function drawAmbient() {
    ctx.drawImage(C.bgCanvas, 0, 0, W, H);
    drawAviationLights();
    C.drawWeather(G.ambientTime, 0.55, true);
    // low rolling foreground haze
    const grad = ctx.createLinearGradient(0, H * 0.72, 0, H);
    grad.addColorStop(0, 'rgba(4,12,16,0)');
    grad.addColorStop(1, 'rgba(3,9,12,.55)');
    ctx.fillStyle = grad; ctx.fillRect(0, H * 0.72, W, H * 0.28);
  }

  function drawAviationLights() {
    const t = G.ambientTime;
    const blink = (Math.sin(t * 1.35) + 1) * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    C.glow(172, 36, 36, '#ff4a3d', 0.12 + blink * 0.35, true);
    C.glow(1428, 36, 36, '#ff4a3d', 0.12 + (1 - blink) * 0.35, true);
    C.glow(800, 141, 60, '#ffd27a', 0.02 + blink * 0.025, true);
    ctx.restore();
  }

  // -----------------------------------------------------------------------
  // World render
  // -----------------------------------------------------------------------
  function drawWorld() {
    const st = settings();
    let ox = 0, oy = 0;
    if (st.shake && G.mode === 'playing' && G.shake > 0) {
      ox = (Math.random() - 0.5) * G.shake;
      oy = (Math.random() - 0.5) * G.shake;
    }
    ctx.save();
    ctx.translate(ox, oy);

    ctx.drawImage(C.bgCanvas, 0, 0, W, H);

    const run = G.run;
    drawLanternAura();
    for (const e of G.effects) if (e.ground) drawEffect(e);
    drawMines();
    drawCrates();
    drawPickups();
    drawEnemies();
    drawPlayer();
    drawDrones();
    drawPlayerBullets();
    drawEnemyBullets();
    drawBeams();
    for (const e of G.effects) if (!e.ground) drawEffect(e);
    drawParticles();
    drawTexts();

    ctx.restore();

    const intensity = run ? clamp01(run.time / 600) : 0;
    C.drawWeather(G.ambientTime, 0.4 + intensity * 0.7, false);
    drawScreenWeatherTint();
  }

  function drawScreenWeatherTint() {
    const pal = C.currentPalette();
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = rgba(pal.fog, G.mode === 'playing' ? 0.035 : 0.05);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawLanternAura() {
    const p = G.player, run = G.run;
    if (!p || !run.weapons.lantern) return;
    const st = GG.weaponStats.lantern(run.weapons.lantern.level);
    const t = G.ambientTime;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.1);
    const r = st.radius * (0.96 + pulse * 0.04);
    ctx.save();
    const grad = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
    grad.addColorStop(0, 'rgba(143,245,210,.055)');
    grad.addColorStop(0.62, 'rgba(143,245,210,.035)');
    grad.addColorStop(0.92, 'rgba(143,245,210,.11)');
    grad.addColorStop(1, 'rgba(143,245,210,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(143,245,210,${0.1 + pulse * 0.04})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.98, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  // -----------------------------------------------------------------------
  // Pickups, crates, mines
  // -----------------------------------------------------------------------
  function drawPickups() {
    const t = G.ambientTime;
    for (const it of G.pickups) {
      if (it.life !== undefined && it.life <= 0.4 && Math.floor(t * 20) % 2 === 0) continue;
      const bob = Math.sin(t * 3.4 + it.seed) * 3;
      const x = it.x, y = it.y + bob;
      if (it.type === 'xp') {
        const s = it.value >= 5 ? 7 : it.value >= 3 ? 5.5 : 4.4;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 0.9 + it.seed);
        C.glow(0, 0, s * 2.5, it.color || '#73f0df', 0.3, true);
        ctx.fillStyle = it.color || '#73f0df';
        ctx.beginPath();
        ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.72, 0);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.65)';
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.55); ctx.lineTo(s * 0.32, 0); ctx.lineTo(0, s * 0.2); ctx.lineTo(-s * 0.32, 0);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (it.type === 'token') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 0.7);
        C.glow(0, 0, 30, '#ffc857', 0.5, true);
        ctx.fillStyle = '#1e1607';
        ctx.strokeStyle = '#ffe4a6'; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * TAU;
          const px = Math.cos(a) * 10, py = Math.sin(a) * 10;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffc857';
        ctx.font = '700 9px "SFMono-Regular", monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('◈', 0, 0.5);
        ctx.restore();
      } else if (it.type === 'health') {
        ctx.save();
        ctx.translate(x, y);
        C.glow(0, 0, 30, '#8ff5d2', 0.4, true);
        ctx.fillStyle = '#0e231d';
        ctx.strokeStyle = '#8ff5d2'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(-10, -10, 20, 20, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8ff5d2';
        ctx.fillRect(-2, -6, 4, 12); ctx.fillRect(-6, -2, 12, 4);
        ctx.restore();
      } else if (it.type === 'purge') {
        ctx.save();
        ctx.translate(x, y + bob);
        ctx.rotate(t);
        C.glow(0, 0, 38, '#ffffff', 0.32, true);
        ctx.strokeStyle = '#ffe4a6'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(0, 0, 9 + i * 2.5, i * 2.1, i * 2.1 + 1.6);
          ctx.stroke();
        }
        ctx.fillStyle = '#fff4d2';
        ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawCrates() {
    for (const c of G.crates) {
      const wob = Math.sin(G.ambientTime * 4 + c.seed) * (c.hitFlash > 0 ? 2 : 0.4);
      ctx.save();
      ctx.translate(c.x + wob, c.y);
      ctx.rotate(c.angle);
      C.glow(0, 0, 48, '#ffb35c', 0.13, true);
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath(); ctx.ellipse(0, 16, 30, 10, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3a2d1d';
      ctx.strokeStyle = '#c69047'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-23, -20, 46, 40, 3); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#7a5a2f'; ctx.lineWidth = 1;
      ctx.strokeRect(-16, -13, 32, 26);
      ctx.fillStyle = '#e8b85d';
      ctx.fillRect(-23, -3, 46, 5);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.fillRect(-21, -18, 42, 3);
      if (c.hitFlash > 0) {
        ctx.fillStyle = `rgba(255,240,200,${c.hitFlash * 2.4})`;
        ctx.fillRect(-23, -20, 46, 40);
      }
      ctx.restore();
      if (c.hp < c.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        ctx.fillRect(c.x - 23, c.y - 31, 46, 4);
        ctx.fillStyle = '#ffb35c';
        ctx.fillRect(c.x - 23, c.y - 31, 46 * clamp01(c.hp / c.maxHp), 4);
      }
    }
  }

  function drawMines() {
    for (const m of G.mines) {
      const t = G.ambientTime;
      const pulse = 0.5 + 0.5 * Math.sin(t * (m.armed ? 7 : 2.5) + m.seed);
      ctx.save();
      ctx.translate(m.x, m.y);
      C.glow(0, 0, 22, m.armed ? '#ff7b8e' : '#ffb35c', m.armed ? 0.26 + pulse * 0.15 : 0.1, true);
      ctx.rotate(t * 0.4 + m.seed);
      ctx.fillStyle = '#1c1415';
      ctx.strokeStyle = m.armed ? '#ff7b8e' : '#8a694b';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = m.armed ? `rgba(255,123,142,${0.5 + pulse * 0.5})` : '#7c634a';
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill();
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * TAU;
        ctx.strokeStyle = 'rgba(255,123,142,.35)';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
        ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // -----------------------------------------------------------------------
  // Player & drones
  // -----------------------------------------------------------------------
  function drawPlayer() {
    const p = G.player;
    if (!p) return;
    const t = G.ambientTime;
    const char = GG.CHARACTERS[G.run.char];
    // dash ghosts
    if (p.trail) {
      for (const tr of p.trail) {
        ctx.save();
        ctx.globalAlpha = tr.a * 0.22;
        ctx.translate(tr.x, tr.y);
        ctx.rotate(tr.facing);
        ctx.fillStyle = char.color;
        ctx.beginPath(); ctx.ellipse(0, 0, 22, 10, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    // Warden ground ring — keeps the player legible in a swarm
    ctx.save();
    ctx.translate(p.x, p.y);
    const ringPulse = 0.5 + 0.5 * Math.sin(t * 2.7);
    ctx.strokeStyle = rgba('#ffe4a6', 0.32 + ringPulse * 0.16);
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 6]);
    ctx.rotate(t * 0.35);
    ctx.beginPath(); ctx.ellipse(0, 0, 31, 21, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = rgba(char.color, 0.2 + ringPulse * 0.1);
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 16, 0, 0, TAU); ctx.stroke();
    C.glow(0, 0, 40, char.color, 0.16 + ringPulse * 0.06, true);
    C.glow(0, 0, 24, '#ffe4a6', 0.1 + ringPulse * 0.04, true);
    ctx.restore();

    // shadow
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 18, 7, 0, 0, TAU); ctx.fill();
    ctx.restore();

    if (p.dead) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.facing + Math.PI / 2);
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = '#11181a';
      ctx.strokeStyle = rgba(char.color, 0.55);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 22, 13, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
      return;
    }

    const blink = p.invuln > 0 && Math.floor(t * 22) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.5 : 1;
    C.glow(p.x, p.y, 58, char.color, 0.15, true);

    ctx.translate(p.x, p.y);
    ctx.rotate(p.facing);
    ctx.scale(1.12, 1.12);
    const gait = Math.sin(p.walk * 11) * (p.moving ? 1 : 0.25);

    // coat tails
    ctx.fillStyle = '#0b1214';
    ctx.strokeStyle = rgba(char.color, 0.6);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-7, -11);
    ctx.quadraticCurveTo(-24, -15 + gait * 4, -31, -7 + gait * 4);
    ctx.quadraticCurveTo(-25, -1, -29, 7 + gait * 5);
    ctx.quadraticCurveTo(-18, 12, -7, 11);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // body
    const bodyGrad = ctx.createLinearGradient(-15, -14, 14, 14);
    bodyGrad.addColorStop(0, '#111b1e');
    bodyGrad.addColorStop(1, char.id === 'ghost' ? '#1a1526' : '#172326');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = rgba(char.color, 0.8);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 12, 0, 0, TAU);
    ctx.fill(); ctx.stroke();

    // shoulders / armour
    ctx.fillStyle = char.id === 'titan' ? '#2b302c' : '#182427';
    ctx.strokeStyle = rgba(char.color, 0.45);
    ctx.beginPath(); ctx.ellipse(-1, -10, 8, 5, -0.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-1, 10, 8, 5, 0.2, 0, TAU); ctx.fill(); ctx.stroke();

    // head
    ctx.fillStyle = '#0a1113';
    ctx.strokeStyle = rgba(char.color, 0.9);
    ctx.beginPath(); ctx.arc(6, 0, 7.2, 0, TAU); ctx.fill(); ctx.stroke();
    // visor
    ctx.save();
    ctx.shadowColor = char.accent; ctx.shadowBlur = 10;
    ctx.fillStyle = char.accent;
    ctx.beginPath(); ctx.roundRect(9.4, -4.4, 4, 8.8, 1.4); ctx.fill();
    ctx.restore();
    // warm chest lamp makes every warden readable against the fog
    C.glow(-1, 0, 11, '#ffe4a6', 0.24, true);
    ctx.fillStyle = '#ffe4a6';
    ctx.beginPath(); ctx.arc(-1, 0, 1.7, 0, TAU); ctx.fill();

    // character flourishes
    if (char.id === 'spark') {
      ctx.strokeStyle = 'rgba(114,240,226,.55)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(-8, -8, 7, 0.3, 2.3); ctx.stroke();
      ctx.beginPath(); ctx.arc(-9, 9, 5, 3.1, 5.2); ctx.stroke();
    } else if (char.id === 'ghost') {
      ctx.strokeStyle = 'rgba(199,164,255,.35)';
      ctx.beginPath(); ctx.moveTo(-13, -10); ctx.quadraticCurveTo(-24, -20, -21, -3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-13, 10); ctx.quadraticCurveTo(-25, 19, -20, 2); ctx.stroke();
    } else if (char.id === 'titan') {
      ctx.fillStyle = 'rgba(255,154,92,.22)';
      ctx.fillRect(-9, -13, 16, 3);
      ctx.fillRect(-9, 10, 16, 3);
    } else {
      ctx.fillStyle = rgba(char.color, 0.8);
      ctx.fillRect(-10, -13, 3, 3);
    }

    // weapon
    ctx.save();
    ctx.translate(10, 2);
    ctx.fillStyle = '#0a0f11';
    ctx.strokeStyle = rgba(char.color, 0.65);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(0, -3.4, 24, 6.8, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = rgba(char.color, 0.9);
    ctx.fillRect(17, -1.4, 9, 2.8);
    if (p.muzzle > 0) {
      ctx.fillStyle = rgba(char.accent, p.muzzle * 5);
      ctx.beginPath();
      ctx.moveTo(26, -7 * p.muzzle * 3); ctx.lineTo(40, 0); ctx.lineTo(26, 7 * p.muzzle * 3);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawDrones() {
    const p = G.player, run = G.run;
    if (!p || !run || !run.drones || !run.drones.length) return;
    for (const d of run.drones) {
      const x = p.x + Math.cos(d.angle) * d.orbit;
      const y = p.y + Math.sin(d.angle) * d.orbit;
      const bob = Math.sin(G.ambientTime * 5 + d.angle) * 3;
      ctx.save();
      ctx.translate(x, y + bob);
      ctx.rotate(d.angle + Math.PI / 2);
      C.glow(0, 0, 22, '#c7a4ff', 0.22, true);
      ctx.fillStyle = '#16121f';
      ctx.strokeStyle = 'rgba(199,164,255,.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -8); ctx.lineTo(7, 0); ctx.lineTo(0, 8); ctx.lineTo(-7, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e3d5ff';
      ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill();
      ctx.restore();
      // tether
      ctx.save();
      ctx.strokeStyle = 'rgba(199,164,255,.12)';
      ctx.setLineDash([2, 5]);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(x, y + bob); ctx.stroke();
      ctx.restore();
    }
  }

  // -----------------------------------------------------------------------
  // Enemies
  // -----------------------------------------------------------------------
  function drawEnemies() {
    for (const e of G.enemies) {
      if (e.isBoss) drawBoss(e);
      else drawEnemy(e);
    }
  }

  function drawEnemy(e) {
    const t = G.ambientTime;
    const spawn = e.spawnT > 0 ? 1 - e.spawnT / 0.45 : 1;
    const scale = e.elite ? 1.32 : 1;
    const alpha = clamp01(spawn) * (e.phased && e.phaseAlpha !== undefined ? e.phaseAlpha : 1);
    if (alpha <= 0.02) return;
    const bob = Math.sin(t * 3 + e.seed) * 2;
    const angle = e.angle || 0;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(e.x, e.y + bob);
    C.glow(0, 0, e.r * (e.elite ? 3.2 : 2.2), e.color, e.elite ? 0.34 : 0.22, true);
    ctx.scale(scale * 1.09, scale * 1.09);

    // elite ground ring
    if (e.elite) {
      ctx.save();
      ctx.globalAlpha = 0.4 + Math.sin(t * 4 + e.seed) * 0.12;
      ctx.strokeStyle = '#ffc857';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 7]);
      ctx.beginPath(); ctx.ellipse(0, e.r * 0.75, e.r * 1.35, e.r * 0.42, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }

    switch (e.type) {
      case 'mote': drawMote(e, t, angle); break;
      case 'skitter': drawSkitter(e, t, angle); break;
      case 'spitter': drawSpitter(e, t, angle); break;
      case 'brute': drawBrute(e, t, angle); break;
      case 'hound': drawHound(e, t, angle); break;
      case 'wraith': drawWraith(e, t, angle); break;
      case 'bloater': drawBloater(e, t, angle); break;
      case 'tidewretch': drawTidewretch(e, t, angle); break;
      case 'sparkjaw': drawSparkjaw(e, t, angle); break;
      case 'floodlight': drawFloodlight(e, t, angle); break;
      default: drawMote(e, t, angle);
    }

    if (e.hitFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,255,255,${clamp01(e.hitFlash * 5) * 0.55})`;
      ctx.beginPath(); ctx.arc(0, 0, e.r * 0.95, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (e.slowT > 0) {
      ctx.strokeStyle = 'rgba(114,240,226,.45)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, e.r + 5, 0, TAU); ctx.stroke();
    }
    if (e.stun > 0) {
      ctx.strokeStyle = 'rgba(255,230,160,.75)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const a = t * 8 + i * 2.1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (e.r + 4), Math.sin(a) * (e.r + 4));
        ctx.lineTo(Math.cos(a + 0.6) * (e.r + 11), Math.sin(a + 0.6) * (e.r + 11));
        ctx.stroke();
      }
    }
    if (e.elite) {
      ctx.fillStyle = '#ffc857';
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i - 1) * 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * e.r * 0.7, Math.sin(a) * e.r * 0.7);
        ctx.lineTo(Math.cos(a) * e.r * 1.15, Math.sin(a) * e.r * 1.15);
        ctx.lineTo(Math.cos(a + 0.15) * e.r * 0.75, Math.sin(a + 0.15) * e.r * 0.75);
        ctx.fill();
      }
    }
    if ((e.hp < e.maxHp && !e.elite) || e.elite) {
      const w = e.r * 1.9;
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(-w / 2, -e.r - (e.elite ? 17 : 11), w, 3);
      ctx.fillStyle = e.elite ? '#ffc857' : e.color;
      ctx.fillRect(-w / 2, -e.r - (e.elite ? 17 : 11), w * clamp01(e.hp / e.maxHp), 3);
    }
    ctx.restore();
  }

  function drawMote(e, t) {
    const r = e.r;
    ctx.save();
    ctx.rotate(Math.sin(t * 1.2 + e.seed) * 0.2);
    ctx.fillStyle = 'rgba(10,28,30,.9)';
    ctx.strokeStyle = rgba(e.color, 0.72);
    ctx.lineWidth = 1.7;
    for (let i = 0; i < 3; i++) {
      const a = t * 1.6 + i * TAU / 3 + e.seed;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.7, r * 0.44, r * 0.25, a, 0, TAU);
      ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = e.color;
    ctx.shadowColor = e.color; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.ellipse(r * 0.18, -r * 0.06, r * 0.26, r * 0.14, 0, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawSkitter(e, t) {
    const r = e.r;
    ctx.save();
    ctx.rotate(e.angle + Math.PI / 2);
    ctx.strokeStyle = rgba(e.color, 0.6);
    ctx.lineWidth = 1.3;
    const step = Math.sin(t * 16 + e.seed) * 2.5;
    for (let i = 0; i < 4; i++) {
      const y = -r * 0.6 + i * r * 0.4;
      const sx = (i % 2 ? 1 : -1);
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, y);
      ctx.lineTo(-r * 0.9, y + step * sx);
      ctx.lineTo(-r * 1.25, y + r * 0.4 + step * sx);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.3, y);
      ctx.lineTo(r * 0.9, y - step * sx);
      ctx.lineTo(r * 1.25, y + r * 0.4 - step * sx);
      ctx.stroke();
    }
    ctx.fillStyle = '#0b2026';
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.72, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.72, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.2, 1.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.2, -r * 0.2, 1.6, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawSpitter(e, t) {
    const r = e.r;
    const charge = e.tell > 0 ? 1 - e.tell / 0.5 : 0;
    ctx.save();
    ctx.rotate(e.angle + Math.PI / 2);
    ctx.strokeStyle = rgba(e.color, 0.4);
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI * 0.7 + i * Math.PI * 0.47;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
      ctx.quadraticCurveTo(
        Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.5 + Math.sin(t * 5 + i) * 5,
        Math.cos(a) * r * 1.05, Math.sin(a) * r * 2.1
      );
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(26,58,32,.98)';
    ctx.strokeStyle = e.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.86, r, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(184,245,138,.2)';
    ctx.beginPath(); ctx.arc(0, 0, r * (0.54 + charge * 0.2), 0, TAU); ctx.fill();
    ctx.fillStyle = charge > 0.1 ? `rgba(210,255,150,${0.4 + charge * 0.6})` : 'rgba(120,160,90,.45)';
    ctx.beginPath(); ctx.arc(0, -r * 0.34, r * 0.28 + charge * 3, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawBrute(e, t) {
    const r = e.r;
    const sway = Math.sin(t * 2.4 + e.seed) * 3;
    ctx.save();
    ctx.rotate(e.angle + Math.PI / 2);
    // arms
    ctx.fillStyle = '#2a1a16';
    ctx.strokeStyle = rgba(e.color, 0.5);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(-r * 0.9, -r * 0.2 + sway, r * 0.34, r * 0.52, -0.4, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(r * 0.9, -r * 0.2 - sway, r * 0.34, r * 0.52, 0.4, 0, TAU); ctx.fill(); ctx.stroke();
    // body
    const bg = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 1.2);
    bg.addColorStop(0, '#3a231c');
    bg.addColorStop(1, '#130e0d');
    ctx.fillStyle = bg;
    ctx.strokeStyle = rgba(e.color, 0.7);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, -r);
    ctx.quadraticCurveTo(-r * 1.15, 0, -r * 0.65, r);
    ctx.quadraticCurveTo(0, r * 1.2, r * 0.65, r);
    ctx.quadraticCurveTo(r * 1.15, 0, r * 0.75, -r);
    ctx.quadraticCurveTo(0, -r * 1.25, -r * 0.75, -r);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // chest core
    const pulse = 0.55 + 0.45 * Math.sin(t * 4 + e.seed);
    ctx.fillStyle = `rgba(255,90,60,${0.3 + pulse * 0.5})`;
    ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.24, 0, TAU); ctx.fill();
    // head
    ctx.fillStyle = '#1b1512';
    ctx.strokeStyle = rgba(e.color, 0.8);
    ctx.beginPath(); ctx.arc(0, -r * 0.86, r * 0.27, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffb35c';
    ctx.fillRect(-r * 0.14, -r * 1.01, r * 0.28, 2.5);
    ctx.restore();
  }

  function drawHound(e, t) {
    const r = e.r;
    const speed = e.state === 'charge' ? 1.8 : 1;
    ctx.save();
    ctx.rotate(e.angle);
    // legs
    ctx.strokeStyle = rgba(e.color, 0.55);
    ctx.lineWidth = 2;
    const gait = Math.sin(t * 18 * speed + e.seed) * 4;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sx * r * 0.3, sy * r * 0.45);
        ctx.lineTo(sx * r * 0.65 + gait, sy * r * 0.95);
        ctx.stroke();
      }
    }
    // tail
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, 0);
    ctx.quadraticCurveTo(-r * 1.5, Math.sin(t * 8) * r * 0.4, -r * 1.8, Math.sin(t * 8 + 1) * r * 0.3);
    ctx.stroke();
    // body
    ctx.fillStyle = '#251a12';
    ctx.strokeStyle = rgba(e.color, 0.75);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.15, r * 0.55, 0, 0, TAU);
    ctx.fill(); ctx.stroke();
    // head
    ctx.fillStyle = '#1b130e';
    ctx.beginPath();
    ctx.moveTo(r * 0.65, -r * 0.48);
    ctx.lineTo(r * 1.45, -r * 0.14);
    ctx.lineTo(r * 1.36, r * 0.26);
    ctx.lineTo(r * 0.65, r * 0.44);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // eyes
    ctx.fillStyle = '#ffb36b';
    ctx.shadowColor = e.color; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.arc(r * 1.0, -r * 0.2, 2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 1.0, r * 0.13, 2, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    // charge tell
    if (e.state === 'windup') {
      ctx.strokeStyle = `rgba(255,83,104,${0.25 + Math.sin(t * 20) * 0.15})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 5, 0); ctx.stroke();
    }
    ctx.restore();
  }

  function drawWraith(e, t) {
    const r = e.r;
    ctx.save();
    ctx.rotate(e.angle + Math.PI / 2);
    // tendrils
    ctx.strokeStyle = rgba(e.color, 0.35);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      const a = -0.5 + i * 0.33;
      ctx.beginPath();
      ctx.moveTo(-r * 0.3 + i * r * 0.2, r * 0.4);
      ctx.quadraticCurveTo(Math.sin(t * 3 + i) * r * 0.6, r * 1.6, Math.sin(t * 4 + i) * r * 0.5, r * 2.2);
      ctx.stroke();
    }
    // hood
    ctx.fillStyle = 'rgba(12,9,20,.92)';
    ctx.strokeStyle = rgba(e.color, 0.6);
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.3);
    ctx.quadraticCurveTo(r * 1.05, -r * 0.5, r * 0.75, r * 0.65);
    ctx.quadraticCurveTo(0, r * 0.95, -r * 0.75, r * 0.65);
    ctx.quadraticCurveTo(-r * 1.05, -r * 0.5, 0, -r * 1.3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // void face
    ctx.fillStyle = '#030205';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.22, r * 0.44, r * 0.58, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = e.color;
    ctx.shadowColor = e.color; ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.arc(-r * 0.16, -r * 0.3, 2.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.16, -r * 0.3, 2.2, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawBloater(e, t) {
    const r = e.r;
    const pulse = 0.5 + 0.5 * Math.sin(t * (e.exploding ? 22 : 3) + e.seed);
    const swell = e.exploding ? 1 + (1 - e.fuse / 0.85) * 0.35 : 1;
    ctx.save();
    ctx.scale(swell, swell);
    ctx.fillStyle = 'rgba(40,13,22,.96)';
    ctx.strokeStyle = rgba(e.color, 0.8);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU;
      const rr = r * (0.88 + Math.sin(i * 4.2 + e.seed) * 0.12);
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // sacs
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + e.seed;
      ctx.fillStyle = `rgba(255,123,142,${0.12 + pulse * 0.18})`;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.4, r * (0.2 + i * 0.03), 0, TAU);
      ctx.fill();
    }
    // core
    ctx.fillStyle = `rgba(255,83,104,${0.4 + pulse * 0.5})`;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, TAU); ctx.fill();
    if (e.exploding) {
      ctx.strokeStyle = `rgba(255,83,104,${0.4 + pulse * 0.5})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath(); ctx.arc(0, 0, r * 1.8, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  // --- Level 2 hostiles ---------------------------------------------------
  function drawTidewretch(e, t) {
    const r = e.r;
    ctx.save();
    ctx.rotate(e.angle + Math.PI / 2);
    // water running off the body
    ctx.strokeStyle = 'rgba(127,216,199,.3)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const sx = -r * 0.7 + i * r * 0.45;
      const len = r * (0.9 + Math.sin(t * 3 + i + e.seed) * 0.35);
      ctx.beginPath();
      ctx.moveTo(sx, r * 0.5);
      ctx.quadraticCurveTo(sx + Math.sin(t * 2 + i) * 4, r * 0.9, sx, r * 0.5 + len);
      ctx.stroke();
    }
    // body
    const g = ctx.createRadialGradient(0, -r * 0.2, 2, 0, 0, r * 1.1);
    g.addColorStop(0, '#2b5a52');
    g.addColorStop(1, '#0c1f1d');
    ctx.fillStyle = g;
    ctx.strokeStyle = rgba(e.color, 0.75);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.05);
    ctx.quadraticCurveTo(r * 0.95, -r * 0.35, r * 0.7, r * 0.55);
    ctx.quadraticCurveTo(r * 0.25, r * 1.05, 0, r * 0.85);
    ctx.quadraticCurveTo(-r * 0.25, r * 1.05, -r * 0.7, r * 0.55);
    ctx.quadraticCurveTo(-r * 0.95, -r * 0.35, 0, -r * 1.05);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // ribs showing through
    ctx.strokeStyle = 'rgba(180,240,220,.15)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const yy = -r * 0.3 + i * r * 0.38;
      ctx.beginPath(); ctx.moveTo(-r * 0.55, yy); ctx.quadraticCurveTo(0, yy + 3, r * 0.55, yy); ctx.stroke();
    }
    // eyes
    ctx.fillStyle = e.color;
    ctx.shadowColor = e.color; ctx.shadowBlur = 7;
    ctx.beginPath(); ctx.arc(-r * 0.24, -r * 0.42, 2.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.24, -r * 0.42, 2.2, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    // waterline
    ctx.strokeStyle = 'rgba(127,216,199,.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, r * 0.95, r * 0.9, r * 0.22, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  function drawSparkjaw(e, t) {
    const r = e.r;
    const charging = e.state === 'windup' || e.state === 'charge';
    ctx.save();
    ctx.rotate(e.angle);
    // leaking arcs
    ctx.strokeStyle = `rgba(255,210,122,${charging ? 0.78 : 0.34})`;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const a = (t * 7 + i * 2.1 + e.seed) % TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.9);
      ctx.lineTo(Math.cos(a + 0.35) * r * 1.6, Math.sin(a + 0.35) * r * 1.5);
      ctx.stroke();
    }
    // tail
    ctx.strokeStyle = 'rgba(255,210,122,.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, 0);
    ctx.lineTo(-r * 1.7, Math.sin(t * 9 + e.seed) * r * 0.3);
    ctx.stroke();
    // body
    ctx.fillStyle = '#2a2312';
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(r * 1.15, 0); ctx.lineTo(0, -r * 0.85); ctx.lineTo(-r * 0.9, 0); ctx.lineTo(0, r * 0.85);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // jaws
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(r * 0.95, -r * 0.4); ctx.lineTo(r * 1.8, -r * 0.2 + (charging ? 3 : 0)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(r * 0.95, r * 0.4); ctx.lineTo(r * 1.8, r * 0.2 - (charging ? 3 : 0)); ctx.stroke();
    // eye
    ctx.fillStyle = charging ? '#fff6d8' : '#ffd27a';
    ctx.shadowColor = '#ffd27a'; ctx.shadowBlur = charging ? 14 : 7;
    ctx.beginPath(); ctx.arc(r * 0.15, 0, 2.4, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawFloodlight(e, t) {
    const r = e.r;
    ctx.save();
    // sweeping cone of light
    const a = e.lampAngle || 0;
    const beam = ctx.createLinearGradient(0, 0, Math.cos(a) * 260, Math.sin(a) * 260);
    beam.addColorStop(0, 'rgba(255,170,96,.17)');
    beam.addColorStop(1, 'rgba(255,170,96,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 260, a - 0.28, a + 0.28);
    ctx.closePath(); ctx.fill();
    ctx.rotate(Math.sin(t * 1.6 + e.seed) * 0.08);
    // hanging cables
    ctx.strokeStyle = 'rgba(180,200,190,.35)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const sx = -r * 0.8 + i * r * 0.55;
      ctx.beginPath();
      ctx.moveTo(sx, r * 0.55);
      ctx.quadraticCurveTo(sx + Math.sin(t * 2.4 + i) * 5, r * 1.1, sx + Math.sin(t * 1.8 + i) * 4, r * 1.7);
      ctx.stroke();
    }
    // housing
    ctx.fillStyle = '#1a2321';
    ctx.strokeStyle = 'rgba(255,154,92,.85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-r * 0.8, -r * 0.85, r * 1.6, r * 1.5, 4); ctx.fill(); ctx.stroke();
    // glass
    const glow = 0.55 + 0.45 * Math.sin(t * 4 + e.seed);
    ctx.fillStyle = `rgba(255,200,120,${0.5 + glow * 0.4})`;
    ctx.beginPath(); ctx.roundRect(-r * 0.52, -r * 0.52, r * 1.04, r * 0.72, 3); ctx.fill();
    // cage bars
    ctx.strokeStyle = 'rgba(30,38,36,.75)';
    ctx.lineWidth = 1.2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * r * 0.24, -r * 0.85); ctx.lineTo(i * r * 0.24, r * 0.65); ctx.stroke();
    }
    // hood + handle
    ctx.fillStyle = '#242d29';
    ctx.beginPath(); ctx.roundRect(-r * 0.9, -r * 1.05, r * 1.8, r * 0.26, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(180,200,190,.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -r * 1.05, r * 0.4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    // warning lamp
    ctx.fillStyle = glow > 0.8 ? '#ff5b45' : 'rgba(255,91,69,.35)';
    ctx.beginPath(); ctx.arc(r * 0.72, -r * 0.78, 2.2, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // -----------------------------------------------------------------------
  // Bosses
  // -----------------------------------------------------------------------
  function drawBoss(e) {
    const t = G.ambientTime;
    const r = e.r;
    ctx.save();
    ctx.translate(e.x, e.y);
    C.glow(0, 0, r * 5, e.color, 0.22, true);
    // ground aura
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = rgba(e.color, 0.55);
    ctx.setLineDash([7, 11]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, r * 0.85, r * 1.9, r * 0.5, 0, 0, TAU); ctx.stroke();
    ctx.restore();

    if (e.ai === 'colossus') drawColossus(e, t, r);
    else if (e.ai === 'oracle') drawOracle(e, t, r);
    else if (e.ai === 'navigator') drawNavigator(e, t, r);
    else if (e.ai === 'pumpwright') drawPumpwright(e, t, r);
    else if (e.ai === 'lampwright') drawLampwright(e, t, r);
    else if (e.ai === 'undertow') drawUndertow(e, t, r);
    else drawFogfather(e, t, r);

    if (e.hitFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,255,255,${clamp01(e.hitFlash * 4) * 0.4})`;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawColossus(e, t, r) {
    const face = e.angle + Math.PI / 2;
    ctx.save();
    ctx.rotate(face);
    const sway = Math.sin(t * 1.8) * 3;
    // arms
    ctx.fillStyle = '#2b1a15';
    ctx.strokeStyle = 'rgba(255,122,77,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(-r * 0.88, -r * 0.15 + sway, r * 0.34, r * 0.65, -0.25, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(r * 0.88, -r * 0.15 - sway, r * 0.34, r * 0.65, 0.25, 0, TAU); ctx.fill(); ctx.stroke();
    // fists
    ctx.fillStyle = '#3a2a22';
    ctx.beginPath(); ctx.arc(-r * 0.98, r * 0.42 + sway, r * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 0.98, r * 0.42 - sway, r * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
    // body
    const bg = ctx.createLinearGradient(-r, -r, r, r);
    bg.addColorStop(0, '#3d2a20');
    bg.addColorStop(1, '#130d0a');
    ctx.fillStyle = bg;
    ctx.strokeStyle = 'rgba(255,122,77,.8)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, -r * 0.9);
    ctx.quadraticCurveTo(-r * 1.15, 0, -r * 0.7, r * 0.95);
    ctx.quadraticCurveTo(0, r * 1.18, r * 0.7, r * 0.95);
    ctx.quadraticCurveTo(r * 1.15, 0, r * 0.72, -r * 0.9);
    ctx.quadraticCurveTo(0, -r * 1.16, -r * 0.72, -r * 0.9);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // uniform trim
    ctx.strokeStyle = 'rgba(246,199,106,.55)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-r * 0.48, -r * 0.45); ctx.lineTo(r * 0.48, -r * 0.45); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -r * 0.45); ctx.lineTo(0, r * 0.75); ctx.stroke();
    // chest core
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    C.glow(0, r * 0.05, r * 0.45, '#ff5368', 0.35 + pulse * 0.2, true);
    ctx.fillStyle = '#ff5368';
    ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.13, 0, TAU); ctx.fill();
    // head
    ctx.fillStyle = '#1e1714';
    ctx.strokeStyle = 'rgba(255,154,92,.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -r * 0.88, r * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
    // cap
    ctx.fillStyle = '#3e2b20';
    ctx.beginPath(); ctx.arc(0, -r * 0.94, r * 0.32, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = '#ffc857';
    ctx.fillRect(-r * 0.1, -r * 1.1, r * 0.2, 3);
    ctx.fillStyle = '#ff5368';
    ctx.fillRect(-r * 0.18, -r * 0.94, r * 0.14, 3);
    ctx.fillRect(r * 0.04, -r * 0.94, r * 0.14, 3);
    // shoulder plates
    ctx.fillStyle = '#4a3528';
    ctx.strokeStyle = 'rgba(255,154,92,.6)';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * r * 0.55, -r * 0.75);
      ctx.lineTo(sx * r * 1.02, -r * 0.52);
      ctx.lineTo(sx * r * 0.92, -r * 0.18);
      ctx.lineTo(sx * r * 0.5, -r * 0.34);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawOracle(e, t, r) {
    const face = e.angle;
    ctx.save();
    ctx.rotate(face + Math.PI / 2);
    // tendrils / robe
    ctx.strokeStyle = 'rgba(199,164,255,.38)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a = -0.8 + i * 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * r * 0.4, r * 0.3);
      ctx.quadraticCurveTo(Math.sin(a) * r * 0.8 + Math.sin(t * 2 + i) * 12, r * 1.8, Math.sin(a) * r * 0.45, r * 2.6);
      ctx.stroke();
    }
    // central robe
    const bg = ctx.createLinearGradient(0, -r, 0, r);
    bg.addColorStop(0, '#2b2140');
    bg.addColorStop(1, '#0d0916');
    ctx.fillStyle = bg;
    ctx.strokeStyle = 'rgba(199,164,255,.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.95, -r * 0.2, r * 0.52, r * 0.9);
    ctx.quadraticCurveTo(0, r * 1.2, -r * 0.52, r * 0.9);
    ctx.quadraticCurveTo(-r * 0.95, -r * 0.2, 0, -r);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // mask
    ctx.fillStyle = '#070510';
    ctx.strokeStyle = '#e5d8ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.28, r * 0.35, r * 0.45, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c7a4ff';
    ctx.shadowColor = '#c7a4ff'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(-r * 0.12, -r * 0.34, 3.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.12, -r * 0.34, 3.5, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    // orbiting masks
    for (let i = 0; i < 5; i++) {
      const a = t * 0.55 + i * TAU / 5;
      const x = Math.cos(a) * r * 1.15;
      const y = Math.sin(a) * r * 0.55;
      const s = 0.65 + Math.sin(a) * 0.16;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = '#0a0712';
      ctx.strokeStyle = 'rgba(199,164,255,.6)';
      ctx.beginPath(); ctx.ellipse(0, 0, 10, 14, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c7a4ff';
      ctx.beginPath(); ctx.arc(-3.5, 0, 1.6, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(3.5, 0, 1.6, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // crown ring
    ctx.strokeStyle = `rgba(199,164,255,${0.25 + Math.sin(t * 3) * 0.12})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.28, r * 1.35, r * 0.6, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  function drawNavigator(e, t, r) {
    const face = e.angle;
    ctx.save();
    ctx.rotate(face + Math.PI / 2);
    // halo fins
    for (let i = 0; i < 3; i++) {
      const a = t * 0.5 + i * TAU / 3;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = 'rgba(26,40,44,.8)';
      ctx.strokeStyle = 'rgba(114,240,226,.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.75);
      ctx.lineTo(r * 1.5, -r * 1.15);
      ctx.lineTo(r * 1.15, -r * 0.55);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // cable body
    ctx.strokeStyle = 'rgba(114,240,226,.28)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const sx = -1 + i * 0.66;
      ctx.beginPath();
      ctx.moveTo(sx * r * 0.4, r * 0.2);
      ctx.bezierCurveTo(sx * r * 1.2, r * 1.2, sx * r * 1.7 + Math.sin(t * 2 + i) * 20, r * 1.8, sx * r * 1.2, r * 2.5);
      ctx.stroke();
    }
    // chassis
    const bg = ctx.createLinearGradient(-r, 0, r, 0);
    bg.addColorStop(0, '#0d1618');
    bg.addColorStop(0.45, '#213b3b');
    bg.addColorStop(1, '#0a1214');
    ctx.fillStyle = bg;
    ctx.strokeStyle = 'rgba(114,240,226,.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(r * 0.8, -r * 0.36);
    ctx.lineTo(r * 0.58, r * 0.82);
    ctx.lineTo(0, r * 1.05);
    ctx.lineTo(-r * 0.58, r * 0.82);
    ctx.lineTo(-r * 0.8, -r * 0.36);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // head
    ctx.fillStyle = '#081112';
    ctx.strokeStyle = '#b9fff7';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.05);
    ctx.lineTo(r * 0.34, -r * 0.5);
    ctx.lineTo(0, -r * 0.24);
    ctx.lineTo(-r * 0.34, -r * 0.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // single eye
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    C.glow(0, -r * 0.55, 22, '#72f0e2', 0.5 + pulse * 0.3, true);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -r * 0.55, 3.2, 0, TAU); ctx.fill();
    // chest ring
    ctx.strokeStyle = 'rgba(246,199,106,.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, r * 0.18, r * 0.26, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, r * 0.18, r * 0.13, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  function drawFogfather(e, t, r) {
    const face = e.angle;
    ctx.save();
    ctx.rotate(face + Math.PI / 2);
    // tendrils
    ctx.strokeStyle = 'rgba(255,83,104,.3)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const a = -1 + i * 0.33;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * r * 0.5, r * 0.35);
      ctx.bezierCurveTo(
        Math.sin(a) * r * 1.1 + Math.sin(t * 1.7 + i) * 20, r * 1.2,
        Math.sin(a) * r * 1.6 + Math.cos(t * 1.3 + i) * 26, r * 1.9,
        Math.sin(a) * r * 0.9, r * 2.7
      );
      ctx.stroke();
    }
    // outer mass
    const bg = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.15);
    bg.addColorStop(0, '#3a0f1a');
    bg.addColorStop(0.55, '#19070d');
    bg.addColorStop(1, '#050206');
    ctx.fillStyle = bg;
    ctx.strokeStyle = 'rgba(255,83,104,.75)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU;
      const rr = r * (0.94 + Math.sin(i * 3.7 + t * 0.6) * 0.09);
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // inner core
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
    C.glow(0, 0, r * 0.7, '#ff5368', 0.35 + pulse * 0.2, true);
    ctx.fillStyle = '#ff5368';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, TAU); ctx.fill();
    // crown horns
    ctx.fillStyle = '#2d1a12';
    ctx.strokeStyle = 'rgba(246,199,106,.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.7 + i * (Math.PI * 0.35);
      const x = Math.cos(a) * r * 0.72;
      const y = Math.sin(a) * r * 0.72;
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 5);
      ctx.lineTo(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42);
      ctx.lineTo(x + 8, y + 5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // many eyes
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + t * 0.18;
      const rr = r * (0.38 + (i % 3) * 0.18);
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.85;
      const blink = Math.sin(t * 1.4 + i * 1.7) > -0.8 ? 1 : 0.15;
      ctx.fillStyle = `rgba(255,228,166,${0.55 * blink})`;
      ctx.shadowColor = '#ffc857'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.ellipse(x, y, 4.5, 2.4 * blink, a, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#12070a';
      ctx.beginPath(); ctx.arc(x, y, 1.4, 0, TAU); ctx.fill();
    }
    // maw
    ctx.fillStyle = '#050203';
    ctx.beginPath(); ctx.ellipse(0, r * 0.34, r * 0.3, r * 0.12, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,83,104,.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, r * 0.34, r * 0.3, r * 0.12, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  // --- Level 2 apex creatures --------------------------------------------
  function drawPumpwright(e, t, r) {
    const face = e.angle + Math.PI / 2;
    const working = e.action === 'stompWind' || e.action === 'pistonWind' || e.action === 'vent';
    ctx.save();
    ctx.rotate(face);
    // treads
    ctx.fillStyle = '#0e1514';
    ctx.strokeStyle = 'rgba(224,176,74,.3)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-r * 1.05, r * 0.58, r * 2.1, r * 0.46, 10); ctx.fill(); ctx.stroke();
    // piston arms
    const punch = working ? Math.sin(t * 26) * r * 0.14 : Math.sin(t * 3 + e.seed) * r * 0.04;
    for (const sx of [-1, 1]) {
      ctx.save();
      ctx.translate(sx * r * 0.92, -r * 0.1);
      ctx.fillStyle = '#3a4a41';
      ctx.strokeStyle = 'rgba(224,176,74,.5)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-r * 0.17, -r * 0.55, r * 0.34, r * 0.95, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4e5a4a';
      ctx.beginPath(); ctx.roundRect(-r * 0.26, r * 0.3 + punch, r * 0.52, r * 0.4, 6); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // engine body
    const bg = ctx.createLinearGradient(-r, -r, r, r);
    bg.addColorStop(0, '#55614a');
    bg.addColorStop(0.45, '#33402f');
    bg.addColorStop(1, '#161d16');
    ctx.fillStyle = bg;
    ctx.strokeStyle = 'rgba(224,176,74,.8)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.85);
    ctx.lineTo(r * 0.78, -r * 0.85);
    ctx.quadraticCurveTo(r * 0.98, 0, r * 0.7, r * 0.8);
    ctx.lineTo(-r * 0.7, r * 0.8);
    ctx.quadraticCurveTo(-r * 0.98, 0, -r * 0.78, -r * 0.85);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // ribs
    ctx.strokeStyle = 'rgba(0,0,0,.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const yy = -r * 0.55 + i * r * 0.34;
      ctx.beginPath(); ctx.moveTo(-r * 0.72, yy); ctx.lineTo(r * 0.72, yy); ctx.stroke();
    }
    // hazard band
    ctx.save();
    ctx.beginPath(); ctx.rect(-r * 0.78, -r * 0.13, r * 1.56, r * 0.2); ctx.clip();
    ctx.fillStyle = '#e0b04a';
    ctx.fillRect(-r * 0.78, -r * 0.13, r * 1.56, r * 0.2);
    ctx.fillStyle = '#121a13';
    for (let i = -6; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(i * r * 0.16, -r * 0.13);
      ctx.lineTo(i * r * 0.16 + r * 0.07, -r * 0.13);
      ctx.lineTo(i * r * 0.16 - r * 0.03, r * 0.07);
      ctx.lineTo(i * r * 0.16 - r * 0.1, r * 0.07);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // gauge face
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
    C.glow(0, -r * 0.52, r * 0.55, '#ffc857', 0.28 + pulse * 0.16, true);
    ctx.fillStyle = '#0d1410';
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, -r * 0.52, r * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.rotate(t * 2 * (e.phase === 2 ? 1.6 : 1));
    ctx.strokeStyle = '#ff5368';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(0, -r * 0.52); ctx.lineTo(r * 0.2, -r * 0.62); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = pulse > 0.5 ? '#ffe4a6' : '#ffb36b';
    ctx.beginPath(); ctx.arc(0, -r * 0.52, 3.4, 0, TAU); ctx.fill();
    // exhaust stacks
    ctx.fillStyle = '#2a322a';
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.roundRect(sx * r * 0.4 - r * 0.08, -r * 1.16, r * 0.16, r * 0.32, 3); ctx.fill();
    }
    ctx.restore();
  }

  function drawLampwright(e, t, r) {
    ctx.save();
    ctx.rotate(e.angle + Math.PI / 2);
    // hanging cables
    ctx.strokeStyle = 'rgba(255,210,122,.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = -1.1 + i * 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * r * 0.5, r * 0.4);
      ctx.bezierCurveTo(Math.sin(a) * r * 1.2, r * 1.4, Math.sin(a) * r * 1.6 + Math.sin(t * 1.6 + i) * 18, r * 2.0, Math.sin(a) * r * 0.9, r * 2.6);
      ctx.stroke();
    }
    // nerve body
    const bg = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    bg.addColorStop(0, '#4a3a1c');
    bg.addColorStop(0.6, '#231a0e');
    bg.addColorStop(1, '#0d0a06');
    ctx.fillStyle = bg;
    ctx.strokeStyle = 'rgba(255,210,122,.75)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      const rr = r * (0.8 + Math.sin(i * 2.7 + t * 0.7) * 0.1);
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // wet core
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.8);
    C.glow(0, 0, r * 0.7, '#ffc857', 0.3 + pulse * 0.2, true);
    ctx.fillStyle = `rgba(255,214,150,${0.5 + pulse * 0.4})`;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, TAU); ctx.fill();
    // orbiting lamp heads, each throwing a beam
    for (let i = 0; i < 5; i++) {
      const a = t * 0.6 + i * TAU / 5;
      const rr = r * 1.15;
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr * 0.7;
      const beamA = a + Math.sin(t * 1.3 + i) * 0.2;
      const beam = ctx.createLinearGradient(x, y, x + Math.cos(beamA) * 180, y + Math.sin(beamA) * 180);
      beam.addColorStop(0, 'rgba(255,205,130,.22)');
      beam.addColorStop(1, 'rgba(255,205,130,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, 180, beamA - 0.2, beamA + 0.2);
      ctx.closePath(); ctx.fill();
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#1c1710';
      ctx.strokeStyle = 'rgba(255,214,150,.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(-9, -11, 18, 22, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = `rgba(255,224,168,${0.6 + pulse * 0.35})`;
      ctx.beginPath(); ctx.roundRect(-5, -7, 10, 12, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(20,16,10,.6)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, 11); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawUndertow(e, t, r) {
    ctx.save();
    ctx.rotate(t * 0.25);
    // outer rings of current
    for (let ring = 0; ring < 4; ring++) {
      const rr = r * (0.55 + ring * 0.19);
      ctx.strokeStyle = rgba(ring % 2 ? '#ff7a5e' : '#ff4d63', 0.32 - ring * 0.05);
      ctx.lineWidth = 2.4 - ring * 0.3;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = i / 40 * TAU + ring * 0.7;
        const wob = Math.sin(a * 3 + t * 1.4 + ring) * r * 0.06;
        const x = Math.cos(a) * (rr + wob);
        const y = Math.sin(a) * (rr + wob) * 0.82;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    // water tendrils
    ctx.strokeStyle = 'rgba(255,77,99,.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + t * 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.45);
      ctx.bezierCurveTo(
        Math.cos(a + 0.4) * r * 0.95, Math.sin(a + 0.4) * r * 1.0,
        Math.cos(a - 0.3) * r * 1.1 + Math.sin(t * 2 + i) * 12, Math.sin(a - 0.3) * r * 1.5,
        Math.cos(a) * r * 0.7, Math.sin(a) * r * 1.9
      );
      ctx.stroke();
    }
    // black vortex
    const bg = ctx.createRadialGradient(0, 0, r * 0.05, 0, 0, r * 0.95);
    bg.addColorStop(0, '#050003');
    bg.addColorStop(0.35, '#16050a');
    bg.addColorStop(0.78, '#3a0f18');
    bg.addColorStop(1, 'rgba(20,6,9,0)');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.95, 0, TAU); ctx.fill();
    // inner spiral
    ctx.save();
    ctx.rotate(-t * 1.2);
    ctx.strokeStyle = 'rgba(255,150,120,.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const p = i / 30;
      const a = p * TAU * 2.2;
      const rr = r * (0.12 + p * 0.42);
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.85;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
    // the eye in the water
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
    C.glow(0, 0, r * 0.4, '#ffd27a', 0.3 + pulse * 0.2, true);
    ctx.fillStyle = '#ffe4a6';
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.11, r * 0.16 * (0.75 + pulse * 0.3), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#12040a';
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.035, r * 0.1, 0, 0, TAU); ctx.fill();
    // foam on the rim
    ctx.fillStyle = 'rgba(255,220,200,.5)';
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU + t * 0.9;
      const rr = r * (0.88 + Math.sin(t * 2 + i) * 0.05);
      ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr * 0.85, 1.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // -----------------------------------------------------------------------
  // Projectiles
  // -----------------------------------------------------------------------
  function drawPlayerBullets() {
    ctx.save();
    for (const b of G.playerBullets) {
      const len = b.kind === 'drone' ? 8 : 14;
      const ang = Math.atan2(b.vy, b.vx);
      const x2 = b.x - Math.cos(ang) * len;
      const y2 = b.y - Math.sin(ang) * len;
      C.glow(b.x, b.y, b.r * 5, b.color, 0.18, true);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.kind === 'pellet' ? 2 : 2.6;
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#fff9e5';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.65, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawEnemyBullets() {
    ctx.save();
    for (const b of G.enemyBullets) {
      C.glow(b.x, b.y, b.r * 5, b.color, 0.25, true);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff3e0';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.42, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // -----------------------------------------------------------------------
  // Boss beams
  // -----------------------------------------------------------------------
  function drawBeams() {
    for (const e of G.enemies) {
      if (!e.isBoss) continue;
      if (e.beamActive || e.beamWarn > 0) {
        const count = e.beamCount || 2;
        const len = 1200;
        for (let i = 0; i < count; i++) {
          const a = e.beamAngle + i * TAU / count;
          const x2 = e.x + Math.cos(a) * len;
          const y2 = e.y + Math.sin(a) * len;
          ctx.save();
          if (e.beamWarn > 0) {
            const danger = 1 - e.beamWarn / 1.05;
            ctx.strokeStyle = `rgba(255,83,104,${0.18 + danger * 0.3})`;
            ctx.lineWidth = 2 + danger * 4;
            ctx.setLineDash([13, 12]);
            ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(x2, y2); ctx.stroke();
          } else {
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = rgba(e.color, 0.12);
            ctx.lineWidth = 30;
            ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(x2, y2); ctx.stroke();
            ctx.strokeStyle = rgba(e.color, 0.38);
            ctx.lineWidth = 8;
            ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(x2, y2); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,240,.95)';
            ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(x2, y2); ctx.stroke();
          }
          ctx.restore();
        }
      }
    }
  }

  // -----------------------------------------------------------------------
  // Effects
  // -----------------------------------------------------------------------
  function drawEffect(e) {
    const life = e.maxLife ? clamp01(e.life / e.maxLife) : 0;
    const t = 1 - life;
    ctx.save();
    switch (e.type) {
      case 'telegraphCircle': {
        const pulse = 0.5 + 0.5 * Math.sin(t * 26);
        ctx.fillStyle = rgba(e.color || '#ff5368', 0.04 + t * 0.08);
        ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(e.color || '#ff5368', 0.3 + pulse * 0.25);
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = rgba(e.color || '#ff5368', 0.55);
        ctx.beginPath(); ctx.arc(e.x, e.y, e.radius * (0.3 + t * 0.7), 0, TAU); ctx.stroke();
        break;
      }
      case 'telegraphLine': {
        const x2 = e.x + Math.cos(e.angle) * e.length;
        const y2 = e.y + Math.sin(e.angle) * e.length;
        ctx.strokeStyle = rgba(e.color || '#ff5368', 0.18 + t * 0.2);
        ctx.lineWidth = e.width || 18;
        ctx.setLineDash([16, 12]);
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(x2, y2); ctx.stroke();
        break;
      }
      case 'ring':
      case 'pulse': {
        const r = lerp(e.r0 || 0, e.r1 || 200, C.easeOut(t));
        ctx.strokeStyle = rgba(e.color || '#72f0e2', (1 - t) * (e.alpha || 0.8));
        ctx.lineWidth = (e.width || 3) * (1 - t * 0.5);
        ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, TAU); ctx.stroke();
        if (e.type === 'pulse') {
          ctx.fillStyle = rgba(e.color || '#72f0e2', (1 - t) * 0.08);
          ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, TAU); ctx.fill();
        }
        break;
      }
      case 'arc': {
        const pr = t;
        const ang = e.angle + (e.arc || 2.2) * (pr - 1);
        ctx.strokeStyle = rgba(e.color || '#ff9a5c', (1 - t) * 0.9);
        ctx.lineWidth = (e.width || 5) * (1 - t * 0.6);
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, ang, ang + (e.arc || 2.2));
        ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', (1 - t) * 0.5);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * 0.96, ang, ang + (e.arc || 2.2));
        ctx.stroke();
        break;
      }
      case 'lightning': {
        const a = 1 - t;
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(e.color || '#72f0e2', a * 0.25);
        ctx.lineWidth = (e.width || 2) * 4;
        ctx.beginPath();
        for (let i = 0; i < e.points.length; i++) {
          const p = e.points[i];
          i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', a * 0.9);
        ctx.lineWidth = e.width || 2;
        ctx.stroke();
        break;
      }
      case 'explosion': {
        const r = lerp(8, e.radius, C.easeOut(t));
        C.glow(e.x, e.y, r * 1.4, e.color || '#ff9a5c', (1 - t) * 0.55, true);
        ctx.strokeStyle = rgba(e.color || '#ff9a5c', (1 - t) * 0.8);
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, TAU); ctx.stroke();
        ctx.fillStyle = `rgba(255,240,210,${(1 - t) * 0.28})`;
        ctx.beginPath(); ctx.arc(e.x, e.y, r * 0.82, 0, TAU); ctx.fill();
        break;
      }
      case 'levelup': {
        for (let i = 0; i < 3; i++) {
          const rr = e.radius * (0.4 + t * 0.8 + i * 0.15);
          ctx.strokeStyle = rgba('#ffc857', (1 - t) * (0.6 - i * 0.15));
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(e.x, e.y, rr, 0, TAU); ctx.stroke();
        }
        break;
      }
      case 'spawn': {
        ctx.strokeStyle = rgba(e.color || '#72f0e2', (1 - t) * 0.5);
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const a = t * 2 + i * Math.PI / 2;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius * (1 - t * 0.6), a, a + 0.5);
          ctx.stroke();
        }
        break;
      }
      case 'slash': {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(e.color || '#ffffff', (1 - t) * 0.75);
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, e.angle, e.angle + 1.1); ctx.stroke();
        break;
      }
      case 'fog': {
        ctx.globalAlpha = (1 - t) * 0.2;
        ctx.fillStyle = e.color || '#8ff5d2';
        ctx.beginPath(); ctx.arc(e.x, e.y, e.radius * (0.4 + t), 0, TAU); ctx.fill();
        break;
      }
      default: break;
    }
    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    for (const p of G.particles) {
      const a = clamp01(p.life / p.maxLife);
      if (p.kind === 'spark') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025);
        ctx.stroke();
      } else if (p.kind === 'smoke') {
        ctx.globalAlpha = a * 0.16;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (2.2 - a * 0.9), 0, TAU); ctx.fill();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + a * 0.6), 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawTexts() {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of G.texts) {
      const a = clamp01(t.life / t.maxLife);
      const scale = t.crit ? 1.2 + (1 - a) * 0.15 : 1;
      ctx.globalAlpha = a;
      ctx.font = `700 ${Math.round(t.size * scale)}px "Avenir Next Condensed", "Futura", sans-serif`;
      ctx.strokeStyle = 'rgba(0,0,0,.65)';
      ctx.lineWidth = 3;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  // -----------------------------------------------------------------------
  // Crosshair
  // -----------------------------------------------------------------------
  function drawCrosshair() {
    const p = G.player, m = G.mouse;
    if (!m.inside) return;
    const target = G.aimEnemy && G.aimEnemy.dead !== true ? G.aimEnemy : null;
    ctx.save();
    // line of sight
    ctx.globalAlpha = 0.11;
    ctx.strokeStyle = '#ffc857';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 7]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(m.x, m.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    // reticle
    const r = 13 + Math.sin(G.ambientTime * 5) * 1.4;
    ctx.strokeStyle = target ? 'rgba(255,83,104,.9)' : 'rgba(255,215,140,.8)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.arc(m.x, m.y, r, a + 0.14, a + Math.PI / 2 - 0.14);
      ctx.stroke();
    }
    ctx.fillStyle = target ? '#ff5368' : '#ffd27a';
    ctx.beginPath(); ctx.arc(m.x, m.y, 1.8, 0, TAU); ctx.fill();
    if (target) {
      const rr = (target.r || 20) + 12;
      ctx.strokeStyle = 'rgba(255,83,104,.55)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 8]);
      ctx.beginPath(); ctx.arc(target.x, target.y, rr, -G.ambientTime * 0.8, -G.ambientTime * 0.8 + TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,83,104,.8)';
      ctx.font = '8px "SFMono-Regular", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('LOCK', target.x, target.y - rr - 7);
    }
    ctx.restore();
  }

  GG.renderer = { drawFrame, drawWorld, drawAmbient, drawPortrait: C.drawPortrait };
})();
