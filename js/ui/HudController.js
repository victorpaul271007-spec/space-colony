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
      overlayGameover: document.getElementById('overlay-gameover'),
      gameoverReason: document.getElementById('gameover-reason'),
      solCounter: document.getElementById('sol-counter'),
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
      btnSpeed1: document.getElementById('btn-speed-1'),
      btnSpeed2: document.getElementById('btn-speed-2'),
      btnPause: document.getElementById('btn-pause'),
      btnSave: document.getElementById('btn-save'),
      btnReset: document.getElementById('btn-reset'),
      btnStart: document.getElementById('btn-start'),
      btnContinue: document.getElementById('btn-continue'),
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
    this.el.btnContinue.addEventListener('click', () => this.callbacks.onContinue?.());
    this.el.btnResume.addEventListener('click', () => this.callbacks.onTogglePause?.());
    this.el.btnMenu.addEventListener('click', () => this.stateManager.setPhase('menu'));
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

  render(state) {
    const isPlaying = state.phase === 'playing';
    const isMenu = state.phase === 'menu';
    const isPaused = state.phase === 'paused';
    const isGameover = state.phase === 'gameover';

    this.el.hudTop.classList.toggle('hidden', isMenu);
    this.el.hudBottom.classList.toggle('hidden', !isPlaying && !isPaused);
    this.el.overlayMenu.classList.toggle('hidden', !isMenu);
    this.el.overlayPause.classList.toggle('hidden', !isPaused);
    this.el.overlayGameover.classList.toggle('hidden', !isGameover);
    this.el.btnContinue.classList.toggle('hidden', !this.stateManager.hasSave());
    this.el.canvas.classList.toggle('placing', Boolean(state.buildMode));

    if (isGameover) {
      this.el.gameoverReason.textContent = state.gameoverReason;
    }

    // Resources
    this.el.solCounter.textContent = `SOL ${state.sol}`;
    this.el.resPower.textContent = Math.floor(state.resources.power);
    this.el.resOxygen.textContent = Math.floor(state.resources.oxygen);
    this.el.resMinerals.textContent = Math.floor(state.resources.minerals);
    this.el.resFood.textContent = Math.floor(state.resources.food);
    this.el.resCredits.textContent = Math.floor(state.resources.credits);
    this.el.resPop.textContent = `${state.population}/${state.populationCap}`;

    this.updateRate(this.el.ratePower, state.rates.power);
    this.updateRate(this.el.rateOxygen, state.rates.oxygen);
    this.updateRate(this.el.rateMinerals, state.rates.minerals);
    this.updateRate(this.el.rateFood, state.rates.food);
    this.updateRate(this.el.rateCredits, state.rates.credits);

    // Speed & pause buttons
    this.el.btnSpeed1.classList.toggle('active', state.speed === 1);
    this.el.btnSpeed2.classList.toggle('active', state.speed === 2);

    // Build dock cards
    for (const [id, btn] of this.buildCards.entries()) {
      const def = BUILDING_TYPES[id];
      btn.classList.toggle('selected', state.buildMode === id);
      btn.classList.toggle('disabled', !canAfford(state.resources, def.cost));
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
