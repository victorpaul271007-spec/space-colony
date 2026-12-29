import { BUILDABLE_ORDER, BUILDING_TYPES } from '../config.js';
import { canAfford, formatSigned } from '../utils.js';

export class HudController {
  constructor(stateManager, callbacks) {
    this.stateManager = stateManager;
    this.callbacks = callbacks;

    this.el = {
      canvas: document.getElementById('game-canvas'),
      hudTop: document.getElementById('hud-top'),
      hudBottom: document.getElementById('hud-bottom'),
      tutorialPanel: document.getElementById('tutorial-panel'),
      tutorialList: document.getElementById('tutorial-list'),
      tutorialWin: document.getElementById('tutorial-win'),
      buildDock: document.getElementById('build-dock'),
      inspector: document.getElementById('inspector-panel'),
      inspName: document.getElementById('insp-name'),
      inspDesc: document.getElementById('insp-desc'),
      inspStats: document.getElementById('insp-stats'),
      inspToggle: document.getElementById('insp-toggle'),
      inspDemolish: document.getElementById('insp-demolish'),
      inspClose: document.getElementById('insp-close'),
      overlayMenu: document.getElementById('overlay-menu'),
      overlayPause: document.getElementById('overlay-pause'),
      overlayWin: document.getElementById('overlay-win'),
      winStats: document.getElementById('win-stats'),
      btnNextLevel: document.getElementById('btn-next-level'),
      btnWinRetry: document.getElementById('btn-win-retry'),
      overlayGameover: document.getElementById('overlay-gameover'),
      gameoverReason: document.getElementById('gameover-reason'),
      levelCounter: document.getElementById('level-counter'),
      solCounter: document.getElementById('sol-counter'),
      scoreCounter: document.getElementById('score-counter'),
      resPower: document.getElementById('res-power'),
      resOxygen: document.getElementById('res-oxygen'),
      resMinerals: document.getElementById('res-minerals'),
      resFood: document.getElementById('res-food'),
      resCredits: document.getElementById('res-credits'),
      resPop: document.getElementById('res-pop'),
      ratePower: document.getElementById('rate-power'),
      rateOxygen: document.getElementById('rate-oxygen'),
      rateMinerals: document.getElementById('rate-minerals'),
      rateFood: document.getElementById('rate-food'),
      rateCredits: document.getElementById('rate-credits'),
      barPower: document.getElementById('bar-power'),
      barOxygen: document.getElementById('bar-oxygen'),
      barFood: document.getElementById('bar-food'),
      barPop: document.getElementById('bar-pop'),
      btnSpeed1: document.getElementById('btn-speed-1'),
      btnSpeed2: document.getElementById('btn-speed-2'),
      btnPause: document.getElementById('btn-pause'),
      btnSave: document.getElementById('btn-save'),
      btnReset: document.getElementById('btn-reset'),
      btnStart: document.getElementById('btn-start'),
      btnStartL2: document.getElementById('btn-start-l2'),
      menuHighscore: document.getElementById('menu-highscore'),
      btnContinue: document.getElementById('btn-continue'),
      btnHowto: document.getElementById('btn-howto'),
      btnSettings: document.getElementById('btn-settings'),
      btnExit: document.getElementById('btn-exit'),
      btnMusicToggle: document.getElementById('btn-music-toggle'),
      musicLabel: document.getElementById('music-label'),
      overlaySettings: document.getElementById('overlay-settings'),
      overlayHowto: document.getElementById('overlay-howto'),
      overlayExit: document.getElementById('overlay-exit'),
      settingVolume: document.getElementById('setting-volume'),
      settingMusic: document.getElementById('setting-music'),
      settingSfx: document.getElementById('setting-sfx'),
      btnSettingsClose: document.getElementById('btn-settings-close'),
      btnHowtoClose: document.getElementById('btn-howto-close'),
      btnExitReturn: document.getElementById('btn-exit-return'),
      btnResume: document.getElementById('btn-resume'),
      btnMenu: document.getElementById('btn-menu'),
      btnRestart: document.getElementById('btn-restart'),
      toasts: document.getElementById('toast-container'),
    };

    this.buildCards = new Map();
    this.createBuildDock();
    this.bindEvents();
    this.stateManager.subscribe((s) => this.render(s));
    this.render(this.stateManager.state);
  }

  createBuildDock() {
    this.el.buildDock.innerHTML = '';
    for (const id of BUILDABLE_ORDER) {
      const def = BUILDING_TYPES[id];
      const btn = document.createElement('button');
      btn.className = 'build-card';
      btn.type = 'button';
      btn.innerHTML = `
        <div class="build-card-top">
          <span class="build-name">${def.name}</span>
          <span class="build-key">${def.key}</span>
        </div>
        <div class="build-cost">${def.cost.minerals} ORE · ${def.cost.credits} CR</div>
        <div class="build-effect">${def.effectLabel}</div>
      `;
      btn.addEventListener('click', () => this.stateManager.setBuildMode(id));
      this.el.buildDock.appendChild(btn);
      this.buildCards.set(id, btn);
    }
  }

  bindEvents() {
    this.el.btnStart.addEventListener('click', () => this.callbacks.onStart?.());
    this.el.btnStartL2?.addEventListener('click', () => {
      this.callbacks.onStart?.();
      this.stateManager.state.level = 2;
      this.stateManager.emit();
      this.toast('LEVEL 2: Advanced Frontier initiated!', 'info');
    });
    this.el.btnContinue.addEventListener('click', () => this.callbacks.onContinue?.());
    this.el.btnHowto?.addEventListener('click', () => {
      this.callbacks.onSfxClick?.();
      this.el.overlayHowto?.classList.remove('hidden');
    });
    this.el.btnHowtoClose?.addEventListener('click', () => {
      this.callbacks.onSfxClick?.();
      this.el.overlayHowto?.classList.add('hidden');
    });
    this.el.btnSettings?.addEventListener('click', () => {
      this.callbacks.onSfxClick?.();
      this.el.overlaySettings?.classList.remove('hidden');
    });
    this.el.btnSettingsClose?.addEventListener('click', () => {
      this.callbacks.onSfxClick?.();
      this.el.overlaySettings?.classList.add('hidden');
    });
    this.el.btnExit?.addEventListener('click', () => {
      this.callbacks.onSfxClick?.();
      this.el.overlayExit?.classList.remove('hidden');
    });
    this.el.btnExitReturn?.addEventListener('click', () => {
      this.callbacks.onSfxClick?.();
      this.el.overlayExit?.classList.add('hidden');
    });
    this.el.btnMusicToggle?.addEventListener('click', () => {
      const playing = this.callbacks.onToggleMusic?.();
      this.setMusicUi(Boolean(playing));
    });
    this.el.settingVolume?.addEventListener('input', (e) => {
      this.callbacks.onVolumeChange?.(Number(e.target.value) / 100);
    });
    this.el.settingMusic?.addEventListener('change', (e) => {
      const playing = this.callbacks.onSetMusicEnabled?.(e.target.checked);
      this.setMusicUi(Boolean(playing));
    });
    this.el.settingSfx?.addEventListener('change', (e) => {
      this.callbacks.onSetSfxEnabled?.(e.target.checked);
    });

    // Subtle hover SFX on menu buttons
    document.querySelectorAll('.glow-btn, .glow-soft, .glow-danger, .music-fab').forEach((btn) => {
      btn.addEventListener('mouseenter', () => this.callbacks.onSfxHover?.());
    });

    this.el.btnResume.addEventListener('click', () => this.callbacks.onTogglePause?.());
    this.el.btnMenu.addEventListener('click', () => this.stateManager.setPhase('menu'));
    this.el.btnNextLevel?.addEventListener('click', () => {
      const s = this.stateManager.state;
      s.level = 2;
      s.resources.minerals += 80;
      s.resources.credits += 60;
      this.stateManager.setPhase('playing');
      this.toast('LEVEL 2 STARTED — Bonus +80 ORE / +60 CR!', 'info');
    });
    this.el.btnWinRetry?.addEventListener('click', () => this.callbacks.onReset?.());
    this.el.btnRestart.addEventListener('click', () => this.callbacks.onReset?.());

    this.el.btnSpeed1.addEventListener('click', () => this.stateManager.setSpeed(1));
    this.el.btnSpeed2.addEventListener('click', () => this.stateManager.setSpeed(2));
    this.el.btnPause.addEventListener('click', () => this.callbacks.onTogglePause?.());
    this.el.btnSave.addEventListener('click', () => this.callbacks.onSave?.());
    this.el.btnReset.addEventListener('click', () => this.callbacks.onReset?.());

    this.el.inspClose.addEventListener('click', () => this.stateManager.selectBuilding(null));
    this.el.inspToggle.addEventListener('click', () => this.callbacks.onToggleSelected?.());
    this.el.inspDemolish.addEventListener('click', () => this.callbacks.onDemolishSelected?.());
  }

  setMusicUi(playing) {
    this.el.btnMusicToggle?.classList.toggle('playing', playing);
    if (this.el.musicLabel) {
      this.el.musicLabel.textContent = playing ? 'MUSIC: ON' : 'MUSIC: OFF';
    }
    if (this.el.settingMusic) {
      this.el.settingMusic.checked = playing;
    }
  }

  toast(message, kind = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = message;
    this.el.toasts.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  updateRate(el, val) {
    el.textContent = `${formatSigned(val)}/s`;
    el.classList.toggle('negative', val < 0);
  }

  updateBar(el, val, max, warnLow) {
    if (!el) return;
    const pct = Math.max(0, Math.min(100, (val / max) * 100));
    el.style.width = `${pct.toFixed(1)}%`;
    if (warnLow) {
      el.classList.toggle('low', pct < 22);
    }
  }

  render(state) {
    const isPlaying = state.phase === 'playing';
    const isMenu = state.phase === 'menu';
    const isPaused = state.phase === 'paused';
    const isWin = state.phase === 'win';
    const isGameover = state.phase === 'gameover';

    this.el.hudTop.classList.toggle('hidden', isMenu);
    this.el.hudBottom.classList.toggle('hidden', !isPlaying && !isPaused);
    this.el.overlayMenu.classList.toggle('hidden', !isMenu);
    this.el.overlayPause.classList.toggle('hidden', !isPaused);
    this.el.overlayWin?.classList.toggle('hidden', !isWin);
    this.el.overlayGameover.classList.toggle('hidden', !isGameover);

    // High score display on menu
    if (this.el.menuHighscore) {
      const best = Number(localStorage.getItem('helios_highscore_v1') || 0);
      this.el.menuHighscore.textContent = `HIGH SCORE: ${best}`;
    }

    if (isWin && this.el.winStats) {
      const elapsed = Math.floor(state.sol * 25 - 25 + state.solTimer);
      const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
      const ss = String(elapsed % 60).padStart(2, '0');
      const score =
        state.buildings.length * 150 +
        state.population * 100 +
        Math.floor(state.resources.oxygen + state.resources.food + state.resources.power);

      const prevBest = Number(localStorage.getItem('helios_highscore_v1') || 0);
      const best = Math.max(prevBest, score);
      localStorage.setItem('helios_highscore_v1', String(best));

      const isFinal = (state.level || 1) >= 2;
      const winEyebrow = this.el.overlayWin?.querySelector('.eyebrow');
      const winTitle = this.el.overlayWin?.querySelector('h2');
      if (winEyebrow) winEyebrow.textContent = isFinal ? 'CAMPAIGN COMPLETE' : 'LEVEL 1 COMPLETE';
      if (winTitle) winTitle.textContent = isFinal ? 'VICTORY — ALL SECTORS SECURED' : 'COLONY STABILIZED';
      this.el.btnNextLevel?.classList.toggle('hidden', isFinal);

      this.el.winStats.innerHTML = `
        <div>SCORE: ${score} ${score >= prevBest ? '(NEW BEST!)' : ''}</div>
        <div>HIGH SCORE: ${best}</div>
        <div>SURVIVAL TIME: ${mm}:${ss}</div>
        <div>MODULES BUILT: ${state.buildings.length}</div>
        <div>POPULATION: ${state.population}/${state.populationCap}</div>
      `;
    }
    this.el.btnContinue.classList.toggle('hidden', !this.stateManager.hasSave());
    this.el.canvas.classList.toggle('placing', Boolean(state.buildMode));

    if (isGameover) {
      this.el.gameoverReason.textContent = state.gameoverReason;
    }

    // Resources, Level & Live Score
    if (this.el.levelCounter) this.el.levelCounter.textContent = `LVL ${state.level || 1}`;
    this.el.solCounter.textContent = `SOL ${state.sol}`;
    if (this.el.scoreCounter) {
      const score =
        state.buildings.length * 150 +
        state.population * 100 +
        Math.floor(state.resources.oxygen + state.resources.food + state.resources.power);
      this.el.scoreCounter.textContent = `SCORE ${score}`;
    }
    this.el.resPower.textContent = `${Math.floor(state.resources.power)}/${state.powerCap || 120}`;
    this.el.resOxygen.textContent = Math.floor(state.resources.oxygen);
    this.el.resMinerals.textContent = Math.floor(state.resources.minerals);
    this.el.resFood.textContent = `${Math.floor(state.resources.food)}/${state.foodCap || 150}`;
    this.el.resCredits.textContent = Math.floor(state.resources.credits);
    this.el.resPop.textContent = `${state.population}/${state.populationCap}`;

    this.updateRate(this.el.ratePower, state.rates.power);
    this.updateRate(this.el.rateOxygen, state.rates.oxygen);
    this.updateRate(this.el.rateMinerals, state.rates.minerals);
    this.updateRate(this.el.rateFood, state.rates.food);
    this.updateRate(this.el.rateCredits, state.rates.credits);

    // Animated HUD bars
    this.updateBar(this.el.barPower, state.resources.power, state.powerCap || 120, true);
    this.updateBar(this.el.barOxygen, state.resources.oxygen, 200, true);
    this.updateBar(this.el.barFood, state.resources.food, state.foodCap || 150, true);
    this.updateBar(this.el.barPop, state.population, Math.max(1, state.populationCap), false);

    // Speed & pause buttons
    this.el.btnSpeed1.classList.toggle('active', state.speed === 1);
    this.el.btnSpeed2.classList.toggle('active', state.speed === 2);

    // Build dock cards
    for (const [id, btn] of this.buildCards.entries()) {
      const def = BUILDING_TYPES[id];
      btn.classList.toggle('selected', state.buildMode === id);
      btn.classList.toggle('disabled', !canAfford(state.resources, def.cost));
    }

    // Level 1 Tutorial Objectives (progressive sequence with live timer)
    if (this.el.tutorialPanel && this.el.tutorialList) {
      this.el.tutorialPanel.classList.toggle('hidden', !isPlaying);
      if (isPlaying) {
        const elapsed = Math.floor(state.sol * 25 - 25 + state.solTimer);
        const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
        const ss = String(elapsed % 60).padStart(2, '0');

        const isLevel2 = (state.level || 1) >= 2;
        const hasOxy = state.buildings.some((b) => b.type === 'oxygen');
        const hasBio = state.buildings.some((b) => b.type === 'biodome');
        const hasHab = state.buildings.some((b) => b.type === 'habitat');
        const solarCount = state.buildings.filter((b) => b.type === 'solar').length;
        const popGoal = state.population >= 6;

        const objectives = isLevel2
          ? [
              { label: `Reach 10 Colonists (${Math.min(state.population, 10)}/10)`, done: state.population >= 10 },
              { label: `Build 8 Modules (${Math.min(state.buildings.length, 8)}/8)`, done: state.buildings.length >= 8 },
              { label: 'Survive Storms & Repair Leaks [E]', done: false },
            ]
          : [
              { label: 'Deploy O₂ Scrubber (Key 2)', done: hasOxy },
              { label: 'Deploy Hydroponic Dome (Key 5)', done: hasBio },
              { label: 'Deploy Hab Dome (Key 3)', done: hasHab },
              { label: `Expand Solar Grid (${Math.min(solarCount, 2)}/2)`, done: solarCount >= 2 },
              { label: `Reach 6 Colonists (${Math.min(state.population, 6)}/6)`, done: popGoal },
            ];

        const doneCount = objectives.filter((o) => o.done).length;
        const headerBadge = this.el.tutorialPanel.querySelector('.tutorial-badge');
        const headerTitle = this.el.tutorialPanel.querySelector('.tutorial-title');
        if (headerBadge) {
          headerBadge.textContent = (state.level || 1) >= 2 ? `LVL ${state.level}` : doneCount === objectives.length ? 'COMPLETE' : `TIME ${mm}:${ss}`;
        }
        if (headerTitle) {
          headerTitle.textContent = (state.level || 1) >= 2 ? (state.solarStorm ? 'SOLAR STORM' : 'ADVANCED COLONY') : 'COLONY INITIALIZATION';
        }

        this.el.tutorialList.innerHTML = objectives
          .map((o, idx) => {
            const isNext = !o.done && idx === objectives.findIndex((x) => !x.done);
            const prefix = o.done ? '✔' : isNext ? '▶' : '○';
            return `<li class="tutorial-item ${o.done ? 'done' : isNext ? 'active' : ''}">${prefix} ${o.label}</li>`;
          })
          .join('');

        if (this.el.tutorialWin) {
          this.el.tutorialWin.textContent = isLevel2
            ? 'TO WIN: 10 Colonists + 8 Modules (Keep O₂ > 0)'
            : 'TO WIN: Complete all 5 steps above (Keep O₂ > 0)';
        }
      }
    }

    // Inspector panel
    const selected = this.stateManager.getSelectedBuilding();
    this.el.inspector.classList.toggle('hidden', !selected || isMenu);
    if (selected) {
      const def = BUILDING_TYPES[selected.type];
      this.el.inspName.textContent = def.name;
      this.el.inspDesc.textContent = def.desc;
      this.el.inspStats.innerHTML = `
        <div>STATUS: ${selected.enabled ? 'ONLINE' : 'OFFLINE'}</div>
        <div>OUTPUT: ${def.effectLabel}</div>
        <div>GRID: (${selected.col}, ${selected.row})</div>
      `;
      this.el.inspDemolish.disabled = !def.demolishable;
      this.el.inspToggle.textContent = selected.enabled ? 'Power Off' : 'Power On';
    }
  }
}
