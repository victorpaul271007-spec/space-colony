import { BUILDABLE_ORDER, BUILDING_TYPES, WORLD_CONFIG } from './config.js';
import { AudioManager } from './engine/AudioManager.js';
import { CanvasScaler } from './engine/CanvasScaler.js';
import { GameLoop } from './engine/GameLoop.js';
import { InputManager } from './engine/InputManager.js';
import { StateManager } from './engine/StateManager.js';
import { HudController } from './ui/HudController.js';
import { canAfford, clamp, deductCost } from './utils.js';
import { ColonyRenderer } from './world/ColonyRenderer.js';
import { Simulation } from './world/Simulation.js';

const canvas = document.getElementById('game-canvas');
const scaler = new CanvasScaler(canvas);
const stateManager = new StateManager();
const renderer = new ColonyRenderer(scaler);
const audio = new AudioManager();

let hud;
const simulation = new Simulation(stateManager, (msg, kind) => {
  hud?.toast(msg, kind);
  if (kind === 'error' || kind === 'warn') audio.playAlert();
});

hud = new HudController(stateManager, {
  onStart: () => {
    audio.playClick();
    stateManager.reset();
    stateManager.setPhase('playing');
    hud.toast('Helios Outpost online. Place modules to expand.', 'info');
  },
  onContinue: () => {
    audio.playClick();
    if (stateManager.load()) {
      hud.toast('Saved outpost restored.', 'info');
    }
  },
  onToggleMusic: () => audio.toggleMusic(),
  onVolumeChange: (v) => audio.setVolume(v),
  onSetMusicEnabled: (enabled) => (enabled ? audio.startMusic() : (audio.stopMusic(), false)),
  onSetSfxEnabled: (enabled) => audio.setSfxEnabled(enabled),
  onSfxClick: () => audio.playClick(),
  onSfxHover: () => audio.playHover(),
  onTogglePause: () => {
    const phase = stateManager.state.phase;
    if (phase === 'playing') stateManager.setPhase('paused');
    else if (phase === 'paused') stateManager.setPhase('playing');
  },
  onSave: () => {
    const ok = stateManager.save();
    hud.toast(ok ? 'Colony state saved.' : 'Save failed.', ok ? 'info' : 'error');
  },
  onReset: () => {
    stateManager.reset();
    stateManager.setPhase('playing');
    hud.toast('Colony reset to Sol 1.', 'warn');
  },
  onToggleSelected: () => {
    const b = stateManager.getSelectedBuilding();
    if (!b) return;
    b.enabled = !b.enabled;
    stateManager.emit();
  },
  onDemolishSelected: () => {
    const b = stateManager.getSelectedBuilding();
    if (!b) return;
    const def = BUILDING_TYPES[b.type];
    if (!def.demolishable) {
      hud.toast('Command Hub cannot be demolished.', 'warn');
      return;
    }
    stateManager.removeBuilding(b.id);
    // Refund 50% of mineral cost
    stateManager.state.resources.minerals += Math.floor((def.cost.minerals || 0) * 0.5);
    hud.toast(`${def.name} salvaged (+50% ORE).`, 'info');
  },
});

const input = new InputManager(canvas, {
  onPan: (dx, dy) => {
    const cam = stateManager.state.camera;
    const worldW = WORLD_CONFIG.gridCols * WORLD_CONFIG.tileSize;
    const worldH = WORLD_CONFIG.gridRows * WORLD_CONFIG.tileSize;
    cam.x = clamp(cam.x - dx / cam.zoom, 0, worldW);
    cam.y = clamp(cam.y - dy / cam.zoom, 0, worldH);
  },
  onZoom: (deltaY) => {
    const cam = stateManager.state.camera;
    const factor = deltaY > 0 ? 0.92 : 1.08;
    cam.zoom = clamp(cam.zoom * factor, WORLD_CONFIG.minZoom, WORLD_CONFIG.maxZoom);
  },
  onHover: (sx, sy) => {
    const world = scaler.screenToWorld(sx, sy, stateManager.state.camera);
    const col = Math.floor(world.x / WORLD_CONFIG.tileSize);
    const row = Math.floor(world.y / WORLD_CONFIG.tileSize);
    if (col >= 0 && col < WORLD_CONFIG.gridCols && row >= 0 && row < WORLD_CONFIG.gridRows) {
      stateManager.state.hoverTile = { col, row };
    } else {
      stateManager.state.hoverTile = null;
    }
  },
  onClick: (sx, sy) => {
    if (stateManager.state.phase !== 'playing') return;
    const world = scaler.screenToWorld(sx, sy, stateManager.state.camera);
    const col = Math.floor(world.x / WORLD_CONFIG.tileSize);
    const row = Math.floor(world.y / WORLD_CONFIG.tileSize);
    if (col < 0 || col >= WORLD_CONFIG.gridCols || row < 0 || row >= WORLD_CONFIG.gridRows) {
      stateManager.selectBuilding(null);
      return;
    }

    const existing = stateManager.getBuildingAt(col, row);
    const buildType = stateManager.state.buildMode;

    if (buildType) {
      if (existing) {
        hud.toast('Tile already occupied.', 'warn');
        return;
      }
      const def = BUILDING_TYPES[buildType];
      if (!canAfford(stateManager.state.resources, def.cost)) {
        hud.toast(`Insufficient resources for ${def.name}.`, 'error');
        return;
      }
      deductCost(stateManager.state.resources, def.cost);
      stateManager.addBuilding(buildType, col, row, performance.now() / 1000);
      hud.toast(`${def.name} deployed.`, 'info');
    } else {
      stateManager.selectBuilding(existing ? existing.id : null);
    }
  },
  onKeyDown: (e) => {
    const state = stateManager.state;
    if (e.code === 'Escape') {
      stateManager.setBuildMode(null);
      stateManager.selectBuilding(null);
    } else if (e.code === 'Space' || e.code === 'KeyP') {
      if (state.phase === 'playing') {
        e.preventDefault();
        stateManager.setPhase('paused');
      } else if (state.phase === 'paused') {
        e.preventDefault();
        stateManager.setPhase('playing');
      }
    } else if (state.phase === 'playing' && e.code === 'KeyE') {
      if (simulation.interactWithNearby()) {
        audio.playCollect();
      }
    } else if (state.phase === 'playing' && e.code === 'KeyT') {
      const b = stateManager.getSelectedBuilding();
      if (b) {
        b.enabled = !b.enabled;
        audio.playClick();
        stateManager.emit();
      }
    } else if (state.phase === 'playing' && (e.code === 'Delete' || e.code === 'Backspace')) {
      const b = stateManager.getSelectedBuilding();
      if (b && BUILDING_TYPES[b.type].demolishable) {
        const def = BUILDING_TYPES[b.type];
        stateManager.removeBuilding(b.id);
        stateManager.state.resources.minerals += Math.floor((def.cost.minerals || 0) * 0.5);
        audio.playClick();
        hud.toast(`${def.name} salvaged (+50% ORE).`, 'info');
      }
    } else if (state.phase === 'playing' && e.key >= '1' && e.key <= '6') {
      const idx = Number(e.key) - 1;
      if (BUILDABLE_ORDER[idx]) {
        stateManager.setBuildMode(BUILDABLE_ORDER[idx]);
      }
    }
  },
});

const loop = new GameLoop({
  onUpdate: (dt) => {
    const moveInput = input.getPanVector();
    simulation.update(dt, moveInput);
  },
  onRender: (_dt, timeSec) => {
    renderer.render(stateManager.state, timeSec);
  },
});

loop.start();
