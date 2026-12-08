/* =========================================================================
   GOLDEN GATE: FOGFALL
   Part 4 — interface, menus, HUD, input, results, and the main loop.
   ========================================================================= */
(function () {
  'use strict';
  const GG = window.GG;
  const C = GG.core, G = GG.G;
  const {
    $, $$, clamp, clamp01, fmt, timeString, rgba
  } = C;
  const TAU = Math.PI * 2;

  const el = {
    stage: $('#stage'),
    hud: $('#hud'),
    screens: $$('.screen'),
    titleTokens: $('#title-tokens'),
    titleBest: $('#title-best'),
    titleRuns: $('#title-runs'),
    deployTokens: $('#deploy-tokens'),
    armoryTokens: $('#armory-tokens'),
    characterGrid: $('#character-grid'),
    difficultySelect: $('#difficulty-select'),
    levelSelect: $('#level-select'),
    levelNote: $('#level-note'),
    levelChip: $('#level-chip'),
    levelIntro: $('#level-intro'),
    liNum: $('#li-num'),
    liName: $('#li-name'),
    liBrief: $('#li-brief'),
    liObjective: $('#li-objective'),
    resultsLevel: $('#results-level'),
    nextLevelBtn: $('#next-level-btn'),
    launchBtn: $('#launch-btn'),
    launchDetail: $('#launch-detail'),
    armoryGrid: $('#armory-grid'),
    manualTabs: $('#manual-tabs'),
    manualContent: $('#manual-content'),
    toasts: $('#toasts'),
    tips: $('#tips'),
    hpFill: $('#hp-fill'),
    hpValue: $('#hp-value'),
    hpMax: $('#hp-max'),
    hpChip: $('#hp-chip'),
    characterTag: $('#character-tag'),
    reviveIndicator: $('#revive-indicator'),
    clock: $('#clock'),
    clockSub: $('#clock-sub'),
    tideLabel: $('#tide-label'),
    kills: $('#kills'),
    score: $('#score'),
    bossBar: $('#boss-bar'),
    bossName: $('#boss-name'),
    bossSub: $('#boss-sub'),
    bossHp: $('#boss-hp'),
    bossFill: $('#boss-fill'),
    comboPanel: $('#combo-panel'),
    comboValue: $('#combo-value'),
    comboFill: $('#combo-fill'),
    loadout: $('#loadout'),
    levelValue: $('#level-value'),
    xpFill: $('#xp-fill'),
    xpLabel: $('#xp-label'),
    dashAbility: $('#dash-ability'),
    pulseAbility: $('#pulse-ability'),
    dashCd: $('#dash-cd'),
    pulseCd: $('#pulse-cd'),
    dashTime: $('#dash-time'),
    pulseTime: $('#pulse-time'),
    levelupNumber: $('#levelup-number'),
    upgradeCards: $('#upgrade-cards'),
    rerollBtn: $('#reroll-btn'),
    rerollCount: $('#reroll-count'),
    skipBtn: $('#skip-btn'),
    vignette: $('#vignette'),
    resetSave: $('#reset-save'),
    resetNote: $('#reset-note'),
    screenPause: $('#screen-pause'),
    screenLevelup: $('#screen-levelup'),
    screenResults: $('#screen-results'),
    resultsKicker: $('#results-kicker'),
    resultsTitle: $('#results-title'),
    resultsSub: $('#results-sub'),
    resultsScore: $('#results-score'),
    resultsBest: $('#results-best'),
    resultTime: $('#result-time'),
    resultKills: $('#result-kills'),
    resultLevel: $('#result-level'),
    resultCombo: $('#result-combo'),
    resultBosses: $('#result-bosses'),
    resultDamage: $('#result-damage'),
    resultTokens: $('#result-tokens'),
    rewardBreakdown: $('#reward-breakdown'),
    resultsAchievements: $('#results-achievements')
  };

  let tutorial = null;
  let tipTimer = null;
  let toastCount = 0;
  let armedUnlockTimer = null;
  let mutedPrev = null;
  let muted = false;
  let resetTimer = null;
  let introTimer = null;
  let lastHud = 0;

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

  // -----------------------------------------------------------------------
  // Screen management
  // -----------------------------------------------------------------------
  function activateScreen(id) {
    for (const s of el.screens) s.classList.toggle('active', s.id === id);
    G.currentScreen = id;
  }
  function hideScreens() {
    for (const s of el.screens) s.classList.remove('active');
    G.currentScreen = null;
  }
  function setMenuMode() {
    G.mode = 'menu';
    G.run = null;
    G.player = null;
    G.boss = null;
    G.snapshot = null;
    el.hud.classList.add('hidden');
    el.stage.classList.remove('playing');
    el.vignette.classList.remove('low');
    G.keys = Object.create(null);
    G.pressed = Object.create(null);
    G.mouse.down = false;
    clearTips();
  }

  function refreshCurrency() {
    const sv = C.save;
    if (el.titleTokens) el.titleTokens.textContent = fmt(sv.tokens);
    if (el.deployTokens) el.deployTokens.textContent = fmt(sv.tokens);
    if (el.armoryTokens) el.armoryTokens.textContent = fmt(sv.tokens);
  }

  function refreshTitleData() {
    const sv = C.save;
    const best = Math.max(sv.bestScore || 0, ...Object.values(sv.best || { x: 0 }));
    if (el.titleTokens) el.titleTokens.textContent = fmt(sv.tokens);
    if (el.titleBest) el.titleBest.textContent = fmt(best);
    if (el.titleRuns) el.titleRuns.textContent = fmt(sv.runs);
  }

  function showTitle() {
    setMenuMode();
    clearToasts();
    C.setScene('span');
    activateScreen('screen-title');
    refreshTitleData();
    refreshCurrency();
    GG.audio.setIntensity(0.33);
  }

  function openDeploy() {
    setMenuMode();
    clearToasts();
    const sv = C.save;
    if (!sv.characters.includes(G.selectedCharacter)) G.selectedCharacter = 'warden';
    if (!GG.DIFFICULTIES[G.selectedDifficulty]) G.selectedDifficulty = 'warden';
    if (G.selectedDifficulty === 'nightmare' && !sv.nightmareUnlocked) G.selectedDifficulty = 'warden';
    if (!GG.LEVELS[G.selectedLevel] || !GG.logic.levelUnlocked(G.selectedLevel)) G.selectedLevel = 'span';
    activateScreen('screen-deploy');
    buildDeploy();
    refreshCurrency();
    GG.audio.setIntensity(0.42);
  }

  function openArmory() {
    setMenuMode();
    activateScreen('screen-armory');
    buildArmory();
    refreshCurrency();
    GG.audio.setIntensity(0.38);
  }

  function openManual() {
    setMenuMode();
    activateScreen('screen-manual');
    renderManual(G.manualTab || 'controls');
    refreshCurrency();
    GG.audio.setIntensity(0.36);
  }

  function openSettings() {
    setMenuMode();
    activateScreen('screen-settings');
    syncSettingsUI();
    GG.audio.setIntensity(0.34);
  }

  // -----------------------------------------------------------------------
  // Toast / tips
  // -----------------------------------------------------------------------
  function toast(title, sub, kind, duration) {
    if (!el.toasts) return;
    const div = document.createElement('div');
    div.className = 'toast' + (kind ? ' ' + kind : '');
    div.innerHTML = `<strong>${title}</strong>${sub ? `<span>${sub}</span>` : ''}`;
    el.toasts.appendChild(div);
    toastCount++;
    while (el.toasts.children.length > 3) {
      el.toasts.firstElementChild.remove();
    }
    const ms = duration || 2700;
    setTimeout(() => {
      if (!div.parentNode) return;
      div.classList.add('out');
      setTimeout(() => { if (div.parentNode) div.remove(); }, 320);
    }, ms);
  }

  function showTip(text, duration) {
    if (!el.tips) return;
    if (tipTimer) clearTimeout(tipTimer);
    el.tips.innerHTML = `<div class="tip"><b>FIELD NOTE</b><span>${text}</span></div>`;
    tipTimer = setTimeout(() => {
      const tip = el.tips.firstElementChild;
      if (tip) {
        tip.classList.add('out');
        setTimeout(() => { if (tip.parentNode) tip.remove(); }, 420);
      }
    }, duration || 5400);
  }

  function clearTips() {
    if (tipTimer) clearTimeout(tipTimer);
    if (el.tips) el.tips.innerHTML = '';
  }

  function clearToasts() {
    if (el.toasts) el.toasts.innerHTML = '';
  }

  // -----------------------------------------------------------------------
  // Deploy screen
  // -----------------------------------------------------------------------
  const TUTORIAL_TIPS = {
    1: [
      { t: 1.0, s: 'MOVE WITH WASD · HOLD LMB TO AIM MANUALLY · AUTO-FIRE IS ON' },
      { t: 8.0, s: 'SPACE DASHES THROUGH DAMAGE · E FIRES A BULLET-CLEARING PULSE' },
      { t: 17.0, s: 'COLLECT SPARKS · LEVEL UP · TAKE ONE OF THREE UPGRADES' },
      { t: 31.0, s: 'AT 3:00 THE GATEMAN ARRIVES. SURVIVE UNTIL 12:00.' }
    ],
    2: [
      { t: 1.0, s: 'THE UNDERCROFT IS FLOODED · EVERY LAMP IS A THREAT · KEEP MOVING' },
      { t: 9.0, s: 'FLOODLIGHTS HASTEN EVERYTHING NEAR THEM · KILL THE LAMP FIRST' },
      { t: 19.0, s: 'AT 2:00 THE PUMPWRIGHT WAKES. AT 8:00 THE UNDERTOW ARRIVES.' },
      { t: 34.0, s: 'THE UNDERTOW DRAGS YOU IN · DASH OUTWARD, NOT ALONG THE PULL' }
    ]
  };

  function statBar(label, value, max, display, color) {
    const pct = clamp(value / max * 100, 4, 100);
    return `<div class="char-stat"><span>${label}</span><div class="stat-track"><i style="width:${pct}%;background:${color}"></i></div><b>${display}</b></div>`;
  }

  function buildDeploy() {
    const sv = C.save;
    el.characterGrid.innerHTML = GG.CHARACTER_ORDER.map(id => {
      const c = GG.CHARACTERS[id];
      const unlocked = sv.characters.includes(id);
      const selected = G.selectedCharacter === id;
      const armed = G.armedUnlock === id;
      return `
        <div class="character-card ${selected && unlocked ? 'selected' : ''} ${unlocked ? '' : 'locked'}"
             data-char="${id}" role="button" tabindex="0" aria-pressed="${selected && unlocked}"
             style="--char-color:${c.color};--char-glow:${rgba(c.color, 0.17)}">
          <div class="char-top">
            <span class="char-role">${c.role}</span>
            ${!unlocked ? `<span class="char-cost">◈ ${c.unlock}</span>` : ''}
          </div>
          <div class="portrait-wrap"><canvas data-portrait="${id}"></canvas></div>
          <h3>${c.name}</h3>
          <div class="char-tagline">${c.tagline}</div>
          <p class="char-blurb">${c.blurb}</p>
          <div class="char-stats">
            ${statBar('HP', c.hp, 170, c.hp, c.color)}
            ${statBar('SPD', c.speed, 340, c.speed, c.color)}
            ${statBar('DMG', c.damage, 1.2, c.damage.toFixed(2) + '×', c.color)}
            ${statBar('CRIT', c.crit, 0.14, Math.round(c.crit * 100) + '%', c.color)}
          </div>
          <div class="char-perk">${c.perk}</div>
          ${!unlocked ? `<div class="char-lock"><b>◈ ${c.unlock}</b><span>${armed ? 'CLICK AGAIN TO UNLOCK' : 'CLICK TO UNLOCK'}</span><small>SPEND BRIDGE SCRIP</small></div>` : ''}
        </div>`;
    }).join('');
    for (const cv of $$('canvas[data-portrait]', el.characterGrid)) {
      C.drawPortrait(cv, GG.CHARACTERS[cv.dataset.portrait]);
    }
    buildLevelSelect();
    buildDifficulty();
    updateLaunch();
    refreshCurrency();
  }

  // -----------------------------------------------------------------------
  // Level (operation) selector
  // -----------------------------------------------------------------------
  function levelStateLabel(id) {
    const sv = C.save;
    const lv = GG.LEVELS[id];
    const wins = sv.levelWins[id] || 0;
    const best = sv.levelBest[id] || 0;
    if (!GG.logic.levelUnlocked(id)) {
      return { state: 'LOCKED', sub: lv.unlockHint || 'CLEAR LEVEL 1', locked: true };
    }
    if (wins > 0) return { state: 'HELD ×' + wins, sub: fmt(best) + ' BEST', locked: false };
    return { state: 'OPEN', sub: 'NO CLEAR', locked: false };
  }

  function buildLevelSelect() {
    if (!el.levelSelect) return;
    el.levelSelect.innerHTML = GG.LEVEL_ORDER.map(id => {
      const lv = GG.LEVELS[id];
      const st = levelStateLabel(id);
      const active = G.selectedLevel === id;
      const apex = lv.bosses.length;
      return `<button class="level-card ${active ? 'active' : ''} ${st.locked ? 'locked' : ''}"
        data-level="${id}" style="--lv-color:${lv.color}" aria-pressed="${active}">
        <span class="lv-num">0${lv.index}</span>
        <span class="lv-name">${lv.name}</span>
        <span class="lv-state">${st.state}<b>${st.sub}</b></span>
        <span class="lv-meta">${timeString(lv.length)} SHIFT · ${apex} APEX · SCRIP ×${lv.tokenMul.toFixed(1)}</span>
      </button>`;
    }).join('');
    const selected = GG.LEVELS[G.selectedLevel];
    if (el.levelNote) {
      const locked = !GG.logic.levelUnlocked(G.selectedLevel);
      el.levelNote.textContent = locked
        ? 'CLEAR LEVEL 1 TO UNLOCK'
        : selected.objective;
      el.levelNote.classList.toggle('warn', locked);
    }
  }

  function selectLevel(id) {
    const lv = GG.LEVELS[id];
    if (!lv) return;
    if (!GG.logic.levelUnlocked(id)) {
      toast('OPERATION LOCKED', 'Break the Fogfather on level 1 first.', 'danger');
      GG.audio.play('error');
      return;
    }
    G.selectedLevel = id;
    C.save.level = id;
    C.persist();
    GG.audio.play('click');
    buildLevelSelect();
    updateLaunch();
  }

  function buildDifficulty() {
    const sv = C.save;
    el.difficultySelect.innerHTML = GG.DIFFICULTY_ORDER.map(id => {
      const d = GG.DIFFICULTIES[id];
      const locked = id === 'nightmare' && !sv.nightmareUnlocked;
      return `<button class="diff-btn ${G.selectedDifficulty === id ? 'active' : ''} ${locked ? 'locked' : ''}"
        data-diff="${id}" style="--diff-color:${d.color}">${d.name}${locked ? ' ✕' : ''}</button>`;
    }).join('');
  }

  function updateLaunch() {
    const c = GG.CHARACTERS[G.selectedCharacter];
    const d = GG.DIFFICULTIES[G.selectedDifficulty];
    const lv = GG.LEVELS[G.selectedLevel] || GG.LEVELS.span;
    if (el.launchDetail) el.launchDetail.textContent = `${c.name} · ${d.label} · ${lv.num} ${lv.name}`;
    if (el.launchBtn) {
      el.launchBtn.innerHTML = lv.id === 'span'
        ? `DESCEND ONTO THE BRIDGE <span>→</span>`
        : `DESCEND INTO THE UNDERCROFT <span>→</span>`;
    }
  }

  function selectCharacter(id) {
    const sv = C.save;
    if (!sv.characters.includes(id)) {
      tryUnlock(id);
      return;
    }
    G.armedUnlock = null;
    G.selectedCharacter = id;
    sv.lastCharacter = id;
    C.persist();
    GG.audio.play('click');
    for (const card of $$('.character-card', el.characterGrid)) {
      card.classList.toggle('selected', card.dataset.char === id);
      card.setAttribute('aria-pressed', String(card.dataset.char === id));
    }
    updateLaunch();
  }

  function tryUnlock(id) {
    const sv = C.save;
    const c = GG.CHARACTERS[id];
    if (sv.tokens < c.unlock) {
      toast('NOT ENOUGH SCRIP', `You need ◈ ${c.unlock - sv.tokens} more for ${c.name}.`, 'danger');
      GG.audio.play('error');
      return;
    }
    if (G.armedUnlock !== id) {
      G.armedUnlock = id;
      GG.audio.play('click');
      buildDeploy();
      toast('CONFIRM UNLOCK', `Click ${c.name} again to spend ◈ ${c.unlock}.`, 'achievement', 3600);
      if (armedUnlockTimer) clearTimeout(armedUnlockTimer);
      armedUnlockTimer = setTimeout(() => {
        if (G.armedUnlock === id) {
          G.armedUnlock = null;
          if (G.mode === 'menu' && G.currentScreen === 'screen-deploy') buildDeploy();
        }
      }, 5200);
      return;
    }
    sv.tokens -= c.unlock;
    sv.characters.push(id);
    sv.lastCharacter = id;
    G.selectedCharacter = id;
    G.armedUnlock = null;
    C.persist();
    GG.audio.play('master');
    clearToasts();
    toast('WARDEN UNLOCKED', c.name + ' is available for deployment.', 'achievement', 3000);
    buildDeploy();
    refreshTitleData();
  }

  function selectDifficulty(id) {
    const sv = C.save;
    if (id === 'nightmare' && !sv.nightmareUnlocked) {
      toast('NIGHTMARE LOCKED', 'Hold the bridge on WARDEN to unlock Nightmare.', 'danger');
      GG.audio.play('error');
      return;
    }
    G.selectedDifficulty = id;
    sv.lastDifficulty = id;
    C.persist();
    GG.audio.play('click');
    for (const b of $$('.diff-btn', el.difficultySelect)) {
      b.classList.toggle('active', b.dataset.diff === id);
    }
    updateLaunch();
  }

  function launchRun() {
    const sv = C.save;
    if (!sv.characters.includes(G.selectedCharacter)) return;
    GG.audio.init();
    GG.audio.play('click');
    G.armedUnlock = null;
    GG.logic.startRun();
  }

  // -----------------------------------------------------------------------
  // Armory
  // -----------------------------------------------------------------------
  function buildArmory() {
    const sv = C.save;
    el.armoryGrid.innerHTML = GG.ARMORY_ORDER.map(id => {
      const def = GG.ARMORY[id];
      const level = sv.armory[id] || 0;
      const maxed = level >= def.max;
      const cost = maxed ? 0 : def.costs[level];
      const can = !maxed && sv.tokens >= cost;
      let pips = '';
      for (let i = 0; i < def.max; i++) pips += `<i class="${i < level ? 'on' : ''}"></i>`;
      return `
        <div class="armory-card ${maxed ? 'maxed' : ''}" style="--arm-color:${def.color}">
          <div class="armory-head">
            <div class="armory-icon">${def.icon}</div>
            <div class="armory-name">${def.name}</div>
          </div>
          <p class="armory-desc">${def.desc}</p>
          <div class="armory-effect">${level ? def.effect(level) : 'NOT INSTALLED'}${maxed ? ' · MAX' : ''}</div>
          <div class="pips">${pips}</div>
          <div class="armory-foot">
            <span class="armory-cost">${maxed ? 'FULLY UPGRADED' : `<b>◈ ${cost}</b> BRIDGE SCRIP`}</span>
            <button class="buy-btn" data-buy="${id}" ${maxed || !can ? 'disabled' : ''}>${maxed ? 'MAXED' : 'INSTALL'}</button>
          </div>
        </div>`;
    }).join('');
    refreshCurrency();
  }

  function buyUpgrade(id) {
    const sv = C.save;
    const def = GG.ARMORY[id];
    if (!def) return;
    const level = sv.armory[id] || 0;
    if (level >= def.max) return;
    const cost = def.costs[level];
    if (sv.tokens < cost) {
      toast('NOT ENOUGH SCRIP', `Installation costs ◈ ${cost}.`, 'danger');
      GG.audio.play('error');
      return;
    }
    sv.tokens -= cost;
    sv.armory[id] = level + 1;
    C.persist();
    GG.audio.play('master');
    toast('RIG UPGRADED', `${def.name} — ${def.effect(level + 1)}`, 'achievement', 3000);
    GG.logic.checkMetaAchievements();
    buildArmory();
    refreshTitleData();
  }

  // -----------------------------------------------------------------------
  // Field manual
  // -----------------------------------------------------------------------
  function renderManual(tab) {
    G.manualTab = tab;
    for (const b of $$('.tab', el.manualTabs)) b.classList.toggle('active', b.dataset.manual === tab);
    if (tab === 'controls') el.manualContent.innerHTML = manualControlsHTML();
    else if (tab === 'bestiary') el.manualContent.innerHTML = manualBestiaryHTML();
    else if (tab === 'levels') el.manualContent.innerHTML = manualLevelsHTML();
    else el.manualContent.innerHTML = manualRecordsHTML();
    el.manualContent.scrollTop = 0;
  }

  function manualLevelsHTML() {
    const sv = C.save;
    return `
      <div class="manual-section-title">AUTHORISED OPERATIONS</div>
      <p class="manual-text" style="margin-bottom:16px">The span was never the whole bridge. Each operation is a self-contained shift with its own clock, tides, hostiles and apex roster. Clearing one carries nothing forward but your rig and your record — and it opens the next.</p>
      ${GG.LEVEL_ORDER.map(id => {
        const lv = GG.LEVELS[id];
        const unlocked = GG.logic.levelUnlocked(id);
        const wins = sv.levelWins[id] || 0;
        const best = sv.levelBest[id] || 0;
        return `<div class="level-sheet ${unlocked ? '' : 'locked'}" style="--lv-color:${lv.color}">
          <div class="ls-index">0${lv.index}</div>
          <div class="ls-body">
            <h4>${lv.name}</h4>
            <div class="ls-meta">${lv.num} · ${timeString(lv.length)} SHIFT · ${lv.bosses.length} APEX · ${lv.subtitle}</div>
            <p>${lv.brief}</p>
            <p style="margin-top:6px;color:var(--gold-dim)">OBJECTIVE — ${lv.objective.toUpperCase()}</p>
          </div>
          <div class="ls-state ${wins ? 'held' : ''}">
            ${unlocked ? (wins ? 'HELD' : 'AVAILABLE') : 'LOCKED'}
            <b>${wins ? fmt(best) : '—'}</b>
            ${wins ? 'BEST SCORE' : unlocked ? 'NO CLEAR' : 'CLEAR LEVEL 1'}
          </div>
        </div>`;
      }).join('')}`;
  }

  function manualControlsHTML() {
    const controls = GG.CONTROLS.map(c => `
      <div class="control-row">
        <div class="keycaps">${c.keys.map(k => `<span class="keycap">${k}</span>`).join('')}</div>
        <span class="ctrl-label">${c.label}</span>
        <span class="ctrl-alt">${c.alt || ''}</span>
      </div>`).join('');
    return `
      <div class="manual-section-title">FIELD CONTROLS</div>
      <div class="controls-grid">${controls}</div>
      <div class="manual-split">
        <div>
          <h3 class="manual-section-title">THE NIGHT SHIFT</h3>
          <p class="manual-text">You have twelve minutes. The fog sends waves across the span, and every ninety seconds the tide changes. At <b>3:00</b>, <b>6:00</b>, and <b>9:00</b>, an apex creature will block your way. At <b>12:00</b>, the Fogfather arrives.</p>
          <p class="manual-text">Break the Fogfather and the second operation opens beneath the deck: <b>LEVEL 2 — THE UNDERCROFT</b>, eight minutes, three new apex creatures, and a tide that pulls. See <b>LEVELS</b> in this manual.</p>
          <p class="manual-text">Kill creatures to release <b>sparks</b>. Sparks fill the neural-sync bar at the bottom of the screen. Each level gives you three upgrade cards — weapons, passives, or a field supply. You can carry <b>five weapons</b> and <b>five passives</b>.</p>
          <p class="manual-text">Weapons fire automatically when Auto-Fire is on. Hold LMB to take manual aim. Your reticle will turn red over the creature your build is currently targeting.</p>
        </div>
        <div>
          <h3 class="manual-section-title">SURVIVAL DOCTRINE</h3>
          <ul class="manual-list">
            <li><i>01</i> Dash has invulnerability frames. Use it through bullets, not away from them.</li>
            <li><i>02</i> Pulse clears every enemy projectile inside its radius and knocks enemies back.</li>
            <li><i>03</i> A weapon at level 5 becomes <b>MASTERED</b>. Its final form is usually a build-defining jump.</li>
            <li><i>04</i> Elites wear gold. They hit harder, but they always drop scrip.</li>
            <li><i>05</i> Red ground rings and dashed lines are attack tells. They are not decoration.</li>
            <li><i>06</i> Your health is the only resource that does not come back on its own. Take the ration.</li>
          </ul>
        </div>
      </div>`;
  }

  function manualBestiaryHTML() {
    const sv = C.save;
    const hostiles = GG.ENEMY_ORDER.map(id => {
      const d = GG.ENEMIES[id];
      const known = !!sv.codex[id];
      const sub = d.stage === 2 ? 'UNDERCROFT HOSTILE' : 'SPAN HOSTILE';
      return beastCard(id, d.name, sub, d.desc, d.color, known);
    }).join('');
    const bosses = GG.BOSS_ORDER.map(id => {
      const d = GG.BOSSES[id];
      const known = !!sv.codex[id];
      const sub = d.stage === 2
        ? (d.final ? 'FINAL APEX · UNDERCROFT' : 'APEX SIGNATURE · UNDERCROFT')
        : (d.final ? 'FINAL APEX' : 'APEX SIGNATURE');
      return beastCard(id, d.name, sub, d.desc, d.color, known);
    }).join('');
    return `
      <div class="manual-section-title">HOSTILES <span style="color:var(--dim);font-family:var(--mono);font-size:10px">${GG.ENEMY_ORDER.filter(id => sv.codex[id]).length} / ${GG.ENEMY_ORDER.length} CATALOGUED</span></div>
      <div class="bestiary-grid">${hostiles}</div>
      <div class="manual-section-title" style="margin-top:24px">APEX SIGNATURES</div>
      <div class="bestiary-grid">${bosses}</div>`;
  }

  function beastCard(id, name, sub, desc, color, known) {
    return `<div class="beast-card ${known ? '' : 'locked'}" style="--beast-color:${color}">
      <div class="beast-orb">${known ? name.replace('THE ', '').slice(0, 2) : '??'}</div>
      <div>
        <h4>${known ? name : 'UNKNOWN SIGNATURE'}</h4>
        <div class="beast-sub">${known ? sub : 'NO DATA'}</div>
        <p>${known ? desc : 'Not yet catalogued. Encounter it on the bridge.'}</p>
      </div>
    </div>`;
  }

  function manualRecordsHTML() {
    const sv = C.save;
    const diffs = GG.DIFFICULTY_ORDER.map(id => {
      const d = GG.DIFFICULTIES[id];
      return `<div class="record-card" style="--record-color:${d.color}">
        <div class="rec-name">${d.name}</div>
        <div class="rec-score">${fmt(sv.best[id] || 0)}</div>
        <div class="rec-meta">BEST SCORE · ${d.label}</div>
      </div>`;
    }).join('');
    const ops = GG.LEVEL_ORDER.map(id => {
      const lv = GG.LEVELS[id];
      const wins = sv.levelWins[id] || 0;
      return `<div class="record-card" style="--record-color:${lv.color}">
        <div class="rec-name">${lv.num} · ${lv.name}</div>
        <div class="rec-score">${fmt(sv.levelBest[id] || 0)}</div>
        <div class="rec-meta">BEST SCORE · ${wins > 0 ? 'HELD ×' + wins : 'NOT CLEARED'}</div>
      </div>`;
    }).join('');
    const achievements = GG.ACHIEVEMENT_ORDER.map(id => {
      const a = GG.ACHIEVEMENTS[id];
      const on = !!sv.achievements[id];
      return `<div class="achievement ${on ? 'unlocked' : ''}">
        <div class="ach-icon">${a.icon}</div>
        <div><h5>${a.name}</h5><p>${on ? a.desc : 'LOCKED — ' + a.desc}</p></div>
      </div>`;
    }).join('');
    return `
      <div class="manual-section-title">SERVICE RECORD</div>
      <div class="records-grid">${diffs}</div>
      <div class="manual-section-title" style="margin-top:4px">OPERATIONS</div>
      <div class="records-grid" style="grid-template-columns:repeat(2,1fr)">${ops}</div>
      <div class="manual-split" style="margin-bottom:22px">
        <div><h3 class="manual-section-title">TOTALS</h3>
          <ul class="manual-list">
            <li><i>01</i> Deployments <b style="margin-left:auto">${fmt(sv.runs)}</b></li>
            <li><i>02</i> Confirmed kills <b style="margin-left:auto">${fmt(sv.totalKills)}</b></li>
            <li><i>03</i> Bridge held <b style="margin-left:auto">${fmt(sv.wins)}</b></li>
            <li><i>04</i> Bridge scrip <b style="margin-left:auto">◈ ${fmt(sv.tokens)}</b></li>
          </ul>
        </div>
        <div><h3 class="manual-section-title">OPERATOR NOTE</h3>
          <p class="manual-text">The bridge does not care how many times you fall. It only cares that you keep coming back. Every run earns scrip, even a failed one. Spend it in the <b>Armory</b>; the improvements are permanent.</p>
          <p class="manual-text">Nightmare difficulty unlocks after your first victory. Score and scrip are multiplied by 1.6, and so is everything with teeth.</p>
        </div>
      </div>
      <div class="manual-section-title">COMMENDATIONS <span style="color:var(--dim);font-family:var(--mono);font-size:10px">${GG.ACHIEVEMENT_ORDER.filter(id => sv.achievements[id]).length} / ${GG.ACHIEVEMENT_ORDER.length}</span></div>
      <div class="achievement-grid">${achievements}</div>`;
  }

  // -----------------------------------------------------------------------
  // Settings
  // -----------------------------------------------------------------------
  function syncSettingsUI() {
    const s = C.save.settings;
    const ranges = [
      ['set-master', 'val-master', s.master],
      ['set-music', 'val-music', s.music],
      ['set-sfx', 'val-sfx', s.sfx]
    ];
    for (const [id, valId, v] of ranges) {
      const input = $('#' + id), val = $('#' + valId);
      if (!input) continue;
      input.value = Math.round(v * 100);
      input.style.setProperty('--pct', Math.round(v * 100) + '%');
      if (val) val.textContent = Math.round(v * 100);
    }
    for (const btn of $$('.toggle-row')) {
      const key = btn.dataset.toggle;
      const tog = $('.toggle', btn);
      if (!tog) continue;
      if (key === 'fullscreen') tog.classList.toggle('on', !!document.fullscreenElement);
      else tog.classList.toggle('on', !!s[key]);
    }
  }

  function setVolume(kind, value) {
    const s = C.save.settings;
    s[kind] = value;
    GG.audio.setVolumes(s.master, s.music, s.sfx);
    C.persist();
    const label = { master: 'val-master', music: 'val-music', sfx: 'val-sfx' }[kind];
    if (label) $('#' + label).textContent = Math.round(value * 100);
  }

  function toggleSetting(key) {
    const s = C.save.settings;
    if (key === 'fullscreen') {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else document.documentElement.requestFullscreen().catch(() => {});
      return;
    }
    s[key] = !s[key];
    C.persist();
    syncSettingsUI();
    GG.audio.play('click');
  }

  function resetProgress() {
    if (G.resetArmed !== 1) {
      G.resetArmed = 1;
      el.resetSave.textContent = 'CLICK AGAIN TO WIPE';
      el.resetNote.textContent = 'All scrip, wardens, records, and upgrades will be lost.';
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        G.resetArmed = 0;
        if (el.resetSave) el.resetSave.textContent = 'RESET ALL PROGRESS';
        if (el.resetNote) el.resetNote.textContent = 'This cannot be undone.';
      }, 5000);
      return;
    }
    G.resetArmed = 0;
    try { localStorage.removeItem(GG.SAVE_KEY); } catch (e) { /* ignore */ }
    C.save = C.defaultSave();
    C.persist();
    G.selectedCharacter = 'warden';
    G.selectedDifficulty = 'warden';
    G.armedUnlock = null;
    muted = false;
    mutedPrev = null;
    GG.audio.setVolumes(C.save.settings.master, C.save.settings.music, C.save.settings.sfx);
    syncSettingsUI();
    showTitle();
    toast('PROGRESS WIPED', 'A clean shift. The bridge is waiting.', 'danger', 3200);
    el.resetSave.textContent = 'RESET ALL PROGRESS';
    el.resetNote.textContent = 'This cannot be undone.';
  }

  // -----------------------------------------------------------------------
  // Input
  // -----------------------------------------------------------------------
  function bindInput() {
    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      if (G.mode === 'playing') {
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
          if (e.code !== 'Tab') e.preventDefault();
        }
        G.keys[e.code] = true;
        G.pressed[e.code] = true;
        if (e.code === 'Escape') { e.preventDefault(); pauseGame(); }
        else if (e.code === 'KeyM') { e.preventDefault(); toggleMute(); }
      } else if (G.mode === 'paused') {
        if (e.code === 'Escape') { e.preventDefault(); resumeGame(); }
      } else if (G.mode === 'levelup') {
        if (e.code === 'Digit1' || e.code === 'Numpad1') { e.preventDefault(); pickCard(0); }
        else if (e.code === 'Digit2' || e.code === 'Numpad2') { e.preventDefault(); pickCard(1); }
        else if (e.code === 'Digit3' || e.code === 'Numpad3') { e.preventDefault(); pickCard(2); }
        else if (e.code === 'KeyR') { e.preventDefault(); reroll(); }
        else if (e.code === 'KeyS') { e.preventDefault(); skip(); }
      } else if (G.mode === 'menu') {
        if (e.code === 'Escape' && G.currentScreen && G.currentScreen !== 'screen-title') {
          e.preventDefault();
          showTitle();
        }
      }
    });
    window.addEventListener('keyup', e => {
      G.keys[e.code] = false;
    });
    window.addEventListener('blur', () => {
      G.keys = Object.create(null);
      G.pressed = Object.create(null);
      G.mouse.down = false;
      if (G.mode === 'playing') {
        setTimeout(() => {
          if (G.mode === 'playing' && !document.hasFocus()) pauseGame();
        }, 160);
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (G.mode === 'playing') pauseGame();
        if (GG.audio.ctx && GG.audio.ctx.state === 'running') GG.audio.ctx.suspend().catch(() => {});
      } else {
        GG.audio.resume();
      }
    });

    el.stage.addEventListener('pointermove', e => {
      const p = C.pointerToWorld(e);
      G.mouse.x = p.x; G.mouse.y = p.y;
      G.mouse.inside = true;
    });
    el.stage.addEventListener('pointerdown', e => {
      GG.audio.init();
      if (e.button === 0) G.mouse.down = true;
    });
    window.addEventListener('pointerup', () => { G.mouse.down = false; });
    el.stage.addEventListener('pointerleave', () => { G.mouse.inside = false; });
    el.stage.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('pointerdown', () => GG.audio.init(), { once: true });
  }

  function toggleMute() {
    const s = C.save.settings;
    if (!muted) {
      muted = true;
      mutedPrev = s.master > 0 ? s.master : 0.7;
      GG.audio.setVolumes(0, s.music, s.sfx);
      toast('AUDIO MUTED', 'Press M to bring the bridge back.', 'achievement', 1800);
    } else {
      muted = false;
      GG.audio.setVolumes(mutedPrev, s.music, s.sfx);
      mutedPrev = null;
      toast('AUDIO ON', 'The tide is loud again.', 'achievement', 1600);
    }
    GG.audio.play('click');
    syncSettingsUI();
  }

  // -----------------------------------------------------------------------
  // Pause / level up
  // -----------------------------------------------------------------------
  function pauseGame() {
    if (G.mode !== 'playing' || !G.run) return;
    clearToasts();
    G.mode = 'paused';
    G.keys = Object.create(null);
    G.pressed = Object.create(null);
    G.mouse.down = false;
    el.stage.classList.remove('playing');
    $('#pause-time').textContent = timeString(G.run.time);
    $('#pause-kills').textContent = fmt(G.run.kills);
    $('#pause-level').textContent = G.run.level;
    activateScreen('screen-pause');
    GG.audio.setIntensity(0.3);
  }

  function resumeGame() {
    if (G.mode !== 'paused') return;
    G.mode = 'playing';
    G.keys = Object.create(null);
    G.pressed = Object.create(null);
    hideScreens();
    el.hud.classList.remove('hidden');
    el.stage.classList.add('playing');
    GG.audio.setIntensity(0.66);
    GG.audio.play('click');
  }

  function restartRun() {
    GG.audio.play('click');
    hideScreens();
    GG.logic.startRun();
  }

  function openLevelUp() {
    if (G.mode !== 'playing' || !G.run) return;
    clearToasts();
    G.mode = 'levelup';
    G.keys = Object.create(null);
    G.pressed = Object.create(null);
    G.mouse.down = false;
    el.stage.classList.remove('playing');
    GG.logic.makeCards();
    el.levelupNumber.textContent = G.run.level;
    renderCards();
    activateScreen('screen-levelup');
    GG.audio.setIntensity(0.28);
  }

  function renderCards() {
    const run = G.run;
    el.upgradeCards.innerHTML = run.cards.map((card, i) => {
      const rarColor = card.rarity === 'MASTERWORK' ? '#ffc857'
        : card.rarity === 'RARE' ? '#c7a4ff'
        : card.rarity === 'NEW' ? '#72f0e2'
        : card.rarity === 'EMERGENCY' ? '#ffffff'
        : card.color;
      let pips = '';
      for (let j = 0; j < 5; j++) pips += `<i class="${j < card.next ? 'on' : ''}"></i>`;
      return `<button class="upgrade-card" data-card="${i}" style="--rar-color:${rarColor};--rar-glow:${rgba(rarColor, 0.14)};animation-delay:${i * 55}ms" aria-label="Choose ${card.name}">
        <div class="upgrade-top">
          <span class="rarity">${card.rarity}</span>
          <span class="upgrade-kind">${card.kind === 'weapon' ? 'WEAPON' : card.kind === 'passive' ? 'PASSIVE' : 'SUPPLY'}</span>
        </div>
        <div class="upgrade-icon">${card.icon}</div>
        <h3>${card.name}</h3>
        <div class="upgrade-sub">${card.sub}</div>
        <div class="upgrade-desc">${card.desc}</div>
        <div class="upgrade-pips">${pips}</div>
        <div class="upgrade-bonus">${card.bonus}</div>
        <span class="upgrade-key">${i + 1}</span>
      </button>`;
    }).join('');
    el.rerollCount.textContent = run.rerolls;
    el.rerollBtn.disabled = run.rerolls <= 0;
    el.levelupNumber.textContent = run.level;
    for (const btn of $$('.upgrade-card', el.upgradeCards)) {
      btn.addEventListener('click', () => pickCard(Number(btn.dataset.card)));
    }
  }

  function pickCard(index) {
    if (G.mode !== 'levelup') return;
    GG.logic.chooseCard(index);
  }

  function reroll() {
    if (G.mode !== 'levelup') return;
    if (GG.logic.rerollCards()) {
      el.rerollCount.textContent = G.run.rerolls;
      el.rerollBtn.disabled = G.run.rerolls <= 0;
    }
  }

  function skip() {
    if (G.mode !== 'levelup') return;
    GG.logic.skipLevel();
  }

  function closeLevelUp() {
    if (G.mode !== 'levelup') return;
    G.mode = 'playing';
    G.pressed = Object.create(null);
    hideScreens();
    el.hud.classList.remove('hidden');
    el.stage.classList.add('playing');
    GG.audio.setIntensity(0.66);
    forceHUD();
  }

  // -----------------------------------------------------------------------
  // Run start / results
  // -----------------------------------------------------------------------
  function onRunStart() {
    hideScreens();
    clearToasts();
    el.hud.classList.remove('hidden');
    el.stage.classList.add('playing');
    el.vignette.classList.remove('low');
    buildLoadout();
    forceHUD();
    GG.audio.init();
    GG.audio.setIntensity(0.66);
    const lv = G.run.levelData;
    tutorial = { run: G.run, index: 0, tips: TUTORIAL_TIPS[lv.index] || TUTORIAL_TIPS[1] };
    showLevelIntro(lv);
  }

  function showLevelIntro(lv) {
    if (!el.levelIntro) return;
    el.liNum.textContent = lv.num;
    el.liName.textContent = lv.name;
    el.liBrief.textContent = lv.brief;
    el.liObjective.textContent = lv.objective.toUpperCase();
    el.levelIntro.classList.remove('hidden');
    el.levelIntro.classList.remove('show');
    // restart the CSS animation on every deployment
    void el.levelIntro.offsetWidth;
    el.levelIntro.classList.add('show');
    if (introTimer) clearTimeout(introTimer);
    introTimer = setTimeout(() => {
      if (!el.levelIntro) return;
      el.levelIntro.classList.remove('show');
      el.levelIntro.classList.add('hidden');
    }, 2900);
  }

  function buildLoadout() {
    const run = G.run;
    if (!run || !el.loadout) return;
    let html = '';
    for (const id of Object.keys(run.weapons)) {
      const w = run.weapons[id];
      const d = GG.WEAPONS[id];
      const mastered = w.level >= 5;
      html += `<div class="loadout-chip ${mastered ? 'mastered' : ''}" style="--chip-color:${d.color}" title="${d.name} · Level ${w.level}">
        <span class="lc-icon">${d.icon}</span><span class="lc-lv">${w.level}</span></div>`;
    }
    for (const id of Object.keys(run.passives)) {
      const lv = run.passives[id];
      const d = GG.PASSIVES[id];
      html += `<div class="loadout-chip passive" style="--chip-color:${d.color}" title="${d.name} · Stack ${lv}">
        <span class="lc-icon">${d.icon}</span><span class="lc-lv">${lv}</span></div>`;
    }
    el.loadout.innerHTML = html;
  }

  function forceHUD() {
    lastHud = 0;
    updateHUD(1);
  }

  function updateHUD(dt) {
    const run = G.run, p = G.player;
    if (!run || !p) return;
    lastHud -= dt;
    if (lastHud > 0) return;
    lastHud = 0.05;

    const hpPct = clamp01(p.hp / p.maxHp) * 100;
    el.hpFill.style.width = hpPct + '%';
    el.hpFill.classList.toggle('low', hpPct < 30);
    el.hpValue.textContent = Math.ceil(Math.max(0, p.hp));
    el.hpMax.textContent = Math.round(p.maxHp);
    el.characterTag.textContent = GG.CHARACTERS[run.char].role;
    el.reviveIndicator.classList.toggle('hidden', run.revives <= 0);

    const lvl = run.levelData;
    const remaining = Math.max(0, run.length - run.time);
    el.clock.textContent = timeString(Math.ceil(remaining));
    el.clock.classList.toggle('urgent', remaining < 60 || !!G.boss);
    if (el.levelChip) {
      el.levelChip.textContent = lvl.num + ' · ' + lvl.name;
      el.levelChip.classList.toggle('level-2', lvl.index > 1);
    }
    const tideIdx = clamp(Math.floor(run.time / run.tideInterval), 0, run.tides.length - 1);
    if (G.boss) el.tideLabel.textContent = 'APEX CONTACT · ' + G.boss.name;
    else el.tideLabel.textContent = 'TIDE ' + ROMAN[tideIdx] + ' · ' + run.tides[tideIdx].name;
    el.clockSub.textContent = G.boss ? 'BOSS ENGAGED' : run.finalStarted ? 'FINAL WATCH' : lvl.clockSub;

    // Tide announcements
    if (run.lastTide === undefined) run.lastTide = tideIdx;
    else if (tideIdx > run.lastTide) {
      run.lastTide = tideIdx;
      if (!G.boss) toast('TIDE ' + ROMAN[tideIdx] + ' — ' + run.tides[tideIdx].name, run.tides[tideIdx].line, null, 3000);
    }
    // Apex warnings, six seconds out
    for (let bi = 0; bi < run.bossTimes.length; bi++) {
      if (!run.bossWarned[bi] && !G.boss && run.time >= run.bossTimes[bi] - 6 && run.time < run.bossTimes[bi]) {
        run.bossWarned[bi] = true;
        toast('APEX APPROACHING', GG.BOSSES[run.bossList[bi]].name + ' is coming. Clear some deck.', 'danger', 2600);
        GG.audio.play('spawn');
      }
    }

    el.kills.textContent = fmt(run.kills);
    el.score.textContent = fmt(run.score);

    if (G.boss) {
      el.bossBar.classList.remove('hidden');
      el.bossName.textContent = G.boss.name;
      el.bossSub.textContent = GG.BOSSES[G.boss.bossKey].subtitle;
      el.bossHp.textContent = Math.ceil(G.boss.hp) + ' / ' + Math.ceil(G.boss.maxHp);
      el.bossFill.style.width = clamp01(G.boss.hp / G.boss.maxHp) * 100 + '%';
    } else {
      el.bossBar.classList.add('hidden');
    }

    if (run.combo > 1) {
      el.comboPanel.classList.remove('hidden');
      const mult = 1 + Math.min(run.combo - 1, 60) * 0.04;
      el.comboValue.textContent = '×' + mult.toFixed(1);
      el.comboFill.style.width = clamp01(run.comboTimer / 3.1) * 100 + '%';
    } else {
      el.comboPanel.classList.add('hidden');
    }

    el.levelValue.textContent = run.level;
    el.xpFill.style.width = clamp01(run.xp / run.xpNext) * 100 + '%';
    el.xpLabel.textContent = Math.floor(run.xp) + ' / ' + run.xpNext + ' XP';

    updateAbility(el.dashAbility, el.dashCd, el.dashTime, p.dashCd, p.dashMax);
    updateAbility(el.pulseAbility, el.pulseCd, el.pulseTime, p.pulseCd, p.pulseMax);

    el.vignette.classList.toggle('low', hpPct < 30 && !p.dead);

    if (tutorial && tutorial.run === run && C.save.settings.hints) {
      while (tutorial.index < tutorial.tips.length && run.time >= tutorial.tips[tutorial.index].t) {
        showTip(tutorial.tips[tutorial.index].s);
        tutorial.index++;
      }
    }
  }

  function updateAbility(box, cdEl, timeEl, cd, max) {
    const pct = max > 0 ? clamp01(cd / max) * 100 : 0;
    cdEl.style.height = pct + '%';
    const ready = cd <= 0.05;
    box.classList.toggle('ready', ready);
    timeEl.textContent = cd > 0.15 ? Math.ceil(cd) : '';
  }

  function hideHud() {
    el.hud.classList.add('hidden');
    el.stage.classList.remove('playing');
    el.vignette.classList.remove('low');
    clearTips();
  }

  function showResults(data) {
    G.mode = 'results';
    el.stage.classList.remove('playing');
    el.hud.classList.add('hidden');
    clearTips();
    clearToasts();
    hideScreens();
    activateScreen('screen-results');

    const lvl = GG.LEVELS[data.levelId] || GG.LEVELS.span;
    const deep = lvl.index > 1;
    el.resultsKicker.textContent = data.victory
      ? (deep ? 'SUBLEVEL SECURED · PUMPS RUNNING CLEAN' : 'SPAN SECURED · RELIEF ARRIVING')
      : data.abandoned ? 'SHIFT ABANDONED' : 'SHIFT TERMINATED';
    el.resultsTitle.textContent = data.victory
      ? (deep ? 'THE TIDE BREAKS' : 'THE BRIDGE HOLDS')
      : data.abandoned ? 'YOU LEFT THE SPAN' : (deep ? 'THE WATER TAKES THE UNDERCROFT' : 'THE FOG TAKES THE SPAN');
    el.resultsSub.textContent = data.victory
      ? (deep
        ? 'The undercroft drains. Two spans, one shift. The fog has nothing left to send.'
        : 'The fog recedes. For now. The bridge remembers who stayed.')
      : data.abandoned
        ? 'The fog noticed the quiet. It will be waiting at the next shift.'
        : (deep
          ? 'The pumps keep running. Go back down with better steel.'
          : 'But the bridge remembers every shift. Come back with better steel.');
    if (el.resultsLevel) {
      el.resultsLevel.textContent = `${lvl.num} · ${lvl.name} · ${GG.DIFFICULTIES[data.difficulty].name}`;
    }
    el.resultsScore.textContent = fmt(data.score);
    el.resultsBest.classList.toggle('hidden', !data.newBest);
    el.resultTime.textContent = timeString(data.time);
    el.resultKills.textContent = fmt(data.kills);
    el.resultLevel.textContent = data.level;
    el.resultCombo.textContent = '×' + (1 + Math.min(Math.max(0, data.maxCombo - 1), 60) * 0.04).toFixed(1);
    el.resultBosses.textContent = data.bosses;
    el.resultDamage.textContent = fmt(data.damage);
    el.resultTokens.textContent = '+' + fmt(data.tokens);
    el.rewardBreakdown.textContent = `SCORE + KILLS + LEVEL + APEX BONUS${data.tokensBonus ? ' + PICKUPS' : ''} · ${GG.DIFFICULTIES[data.difficulty].name}`;
    el.resultsAchievements.innerHTML = data.achievements.map(id => {
      const a = GG.ACHIEVEMENTS[id];
      return a ? `<div class="ach-toast"><span>${a.icon}</span>${a.name}</div>` : '';
    }).join('');
    const next = data.nextLevel ? GG.LEVELS[data.nextLevel] : null;
    const justUnlocked = data.newlyUnlocked ? GG.LEVELS[data.newlyUnlocked] : null;
    G.nextLevelId = next ? next.id : null;
    if (el.nextLevelBtn) {
      if (next) {
        el.nextLevelBtn.classList.remove('hidden');
        el.nextLevelBtn.innerHTML = `DESCEND TO ${next.num}: ${next.name} <span>→</span>`;
      } else {
        el.nextLevelBtn.classList.add('hidden');
      }
    }
    if (justUnlocked) {
      setTimeout(() => toast('LEVEL ' + justUnlocked.index + ' UNLOCKED', justUnlocked.name + ' — ' + justUnlocked.tagline, 'achievement', 4400), 900);
    }    refreshTitleData();
  }

  // -----------------------------------------------------------------------
  // Actions & listeners
  // -----------------------------------------------------------------------
  const actions = {
    'open-deploy': openDeploy,
    'open-armory': openArmory,
    'open-manual': openManual,
    'open-settings': openSettings,
    'title': showTitle,
    'resume': resumeGame,
    'restart': restartRun,
    'abandon': () => { hideScreens(); GG.logic.abandonRun(); },
    'redeploy': openDeploy,
    'next-level': () => {
      const id = G.nextLevelId;
      if (!id || !GG.LEVELS[id] || !GG.logic.levelUnlocked(id)) return;
      G.selectedLevel = id;
      C.save.level = id;
      C.persist();
      hideScreens();
      GG.logic.startRun();
    }
  };

  function bindActions() {
    document.addEventListener('click', e => {
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;
      const fn = actions[actionEl.dataset.action];
      if (!fn) return;
      e.preventDefault();
      GG.audio.init();
      GG.audio.play('click');
      fn();
    });

    el.characterGrid.addEventListener('click', e => {
      const card = e.target.closest('.character-card');
      if (!card) return;
      selectCharacter(card.dataset.char);
    });
    el.characterGrid.addEventListener('keydown', e => {
      if (e.code !== 'Enter' && e.code !== 'Space') return;
      const card = e.target.closest('.character-card');
      if (!card) return;
      e.preventDefault();
      selectCharacter(card.dataset.char);
    });
    el.difficultySelect.addEventListener('click', e => {
      const btn = e.target.closest('.diff-btn');
      if (!btn) return;
      selectDifficulty(btn.dataset.diff);
    });
    if (el.levelSelect) {
      el.levelSelect.addEventListener('click', e => {
        const card = e.target.closest('.level-card');
        if (!card) return;
        selectLevel(card.dataset.level);
      });
    }
    el.launchBtn.addEventListener('click', launchRun);

    el.armoryGrid.addEventListener('click', e => {
      const btn = e.target.closest('[data-buy]');
      if (!btn || btn.disabled) return;
      buyUpgrade(btn.dataset.buy);
    });

    el.manualTabs.addEventListener('click', e => {
      const b = e.target.closest('[data-manual]');
      if (!b) return;
      GG.audio.play('click');
      renderManual(b.dataset.manual);
    });

    for (const [id, kind] of [['set-master', 'master'], ['set-music', 'music'], ['set-sfx', 'sfx']]) {
      const input = $('#' + id);
      if (!input) continue;
      input.addEventListener('input', () => {
        const v = Number(input.value) / 100;
        input.style.setProperty('--pct', input.value + '%');
        setVolume(kind, v);
      });
    }
    for (const btn of $$('.toggle-row')) {
      btn.addEventListener('click', () => toggleSetting(btn.dataset.toggle));
    }
    el.resetSave.addEventListener('click', resetProgress);

    el.rerollBtn.addEventListener('click', reroll);
    el.skipBtn.addEventListener('click', skip);

    document.addEventListener('fullscreenchange', () => {
      syncSettingsUI();
    });

    // Prevent dragging canvases / selecting UI
    el.stage.addEventListener('dragstart', e => e.preventDefault());
  }

  // -----------------------------------------------------------------------
  // Main loop
  // -----------------------------------------------------------------------
  let lastTime = performance.now();
  let lastViewW = window.innerWidth, lastViewH = window.innerHeight;
  function loop(now) {
    if (window.innerWidth !== lastViewW || window.innerHeight !== lastViewH) {
      lastViewW = window.innerWidth; lastViewH = window.innerHeight;
      C.fitStage();
    }
    let realDt = (now - lastTime) / 1000;
    lastTime = now;
    realDt = Math.min(0.05, Math.max(0, realDt));

    if (G.mode === 'playing') {
      let scale = 1;
      if (G.slowT > 0) {
        G.slowT = Math.max(0, G.slowT - realDt);
        scale *= G.slowScale;
      }
      if (G.hitstop > 0) {
        G.hitstop = Math.max(0, G.hitstop - realDt);
        scale *= 0.14;
      }
      C.updateWeather(realDt);
      GG.logic.update(realDt * scale, realDt);
      updateHUD(realDt);
    } else if (G.mode === 'paused' || G.mode === 'levelup') {
      lastHud = 0;
    } else if (G.mode === 'results') {
      // frozen scene; ambient weather moves very slowly
      C.updateWeather(realDt * 0.15);
    } else {
      C.updateWeather(realDt);
    }

    GG.renderer.drawFrame();
    requestAnimationFrame(loop);
  }

  // -----------------------------------------------------------------------
  // Boot
  // -----------------------------------------------------------------------
  function boot() {
    G.selectedLevel = GG.LEVELS[C.save.level] ? C.save.level : 'span';
    if (!GG.logic.levelUnlocked(G.selectedLevel)) G.selectedLevel = 'span';
    bindInput();
    bindActions();
    refreshTitleData();
    refreshCurrency();
    syncSettingsUI();
    G.mode = 'menu';
    G.currentScreen = 'screen-title';
    // Ensure title is visible even if the HTML state was changed.
    activateScreen('screen-title');
    el.hud.classList.add('hidden');
    el.stage.classList.remove('playing');
    C.persist();
    requestAnimationFrame(loop);
  }

  GG.ui = {
    showTitle, openDeploy, openArmory, openManual, openSettings,
    buildDeploy, buildArmory, buildLoadout, renderManual,
    toast, showTip, clearTips, clearToasts, onRunStart, openLevelUp, closeLevelUp,
    renderCards, hideHud, showResults, showBossBar: () => {},
    updateHUD, pauseGame, resumeGame, openLevelUp, forceHUD,
    showLevelIntro, buildLevelSelect, selectLevel,
    syncSettingsUI, refreshTitleData, refreshCurrency
  };

  boot();
})();
