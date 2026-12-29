import { BUILDING_TYPES, INITIAL_RESOURCES, WORLD_CONFIG } from '../config.js';
import { clamp, createId } from '../utils.js';

export class StateManager {
  constructor() {
    this.listeners = new Set();
    this.state = this.createInitialState();
  }

  createInitialState() {
    const centerCol = Math.floor(WORLD_CONFIG.gridCols / 2);
    const centerRow = Math.floor(WORLD_CONFIG.gridRows / 2);
    const hubX = centerCol * WORLD_CONFIG.tileSize + WORLD_CONFIG.tileSize / 2;
    const hubY = centerRow * WORLD_CONFIG.tileSize + WORLD_CONFIG.tileSize / 2;

    return {
      phase: 'menu', // 'menu' | 'playing' | 'paused' | 'gameover'
      speed: 1,
      sol: 1,
      solTimer: 0,
      gameoverReason: '',
      resources: { ...INITIAL_RESOURCES },
      rates: { power: 0, oxygen: 0, minerals: 0, food: 0, credits: 0 },
      population: 4,
      populationCap: 8,
      buildings: [
        {
          id: createId('b'),
          type: 'hub',
          col: centerCol,
          row: centerRow,
          enabled: true,
          builtAt: 0,
        },
        {
          id: createId('b'),
          type: 'solar',
          col: centerCol - 2,
          row: centerRow,
          enabled: true,
          builtAt: 0,
        },
      ],
      drones: this.createInitialDrones(hubX, hubY, 4),
      player: {
        x: hubX,
        y: hubY + 68,
        vx: 0,
        vy: 0,
        radius: 14,
        facing: 1,
        animPhase: 0,
        nearbyBuildingId: null,
        interactCooldowns: {},
      },
      particles: [],
      camera: {
        x: hubX,
        y: hubY,
        zoom: 1.0,
      },
      hoverTile: null,
      buildMode: null,
      selectedBuildingId: null,
    };
  }

  createInitialDrones(x, y, count) {
    return Array.from({ length: count }, (_, i) => ({
      id: createId('d'),
      x: x + Math.cos(i * 1.6) * 40,
      y: y + Math.sin(i * 1.6) * 40,
      tx: x,
      ty: y,
      speed: 52 + i * 7,
      phase: i * 1.2,
    }));
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.listeners.forEach((fn) => fn(this.state));
  }

  setPhase(phase) {
    this.state.phase = phase;
    this.emit();
  }

  setSpeed(speed) {
    this.state.speed = clamp(speed, 1, 2);
    this.emit();
  }

  setBuildMode(typeId) {
    this.state.buildMode = this.state.buildMode === typeId ? null : typeId;
    if (this.state.buildMode) {
      this.state.selectedBuildingId = null;
    }
    this.emit();
  }

  selectBuilding(id) {
    this.state.selectedBuildingId = id;
    if (id) {
      this.state.buildMode = null;
    }
    this.emit();
  }

  getBuildingAt(col, row) {
    return this.state.buildings.find((b) => b.col === col && b.row === row) || null;
  }

  getBuildingById(id) {
    return this.state.buildings.find((b) => b.id === id) || null;
  }

  getSelectedBuilding() {
    return this.state.selectedBuildingId
      ? this.getBuildingById(this.state.selectedBuildingId)
      : null;
  }

  addBuilding(type, col, row, nowSec) {
    const building = {
      id: createId('b'),
      type,
      col,
      row,
      enabled: true,
      builtAt: nowSec,
    };
    this.state.buildings.push(building);

    // Spawn a burst of holographic construction particles
    const cx = col * WORLD_CONFIG.tileSize + WORLD_CONFIG.tileSize / 2;
    const cy = row * WORLD_CONFIG.tileSize + WORLD_CONFIG.tileSize / 2;
    const color = BUILDING_TYPES[type].color;
    for (let i = 0; i < 14; i++) {
      const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.25;
      const spd = 25 + Math.random() * 55;
      this.state.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
        color,
      });
    }

    this.emit();
    return building;
  }

  removeBuilding(id) {
    const idx = this.state.buildings.findIndex((b) => b.id === id);
    if (idx === -1) return false;
    this.state.buildings.splice(idx, 1);
    if (this.state.selectedBuildingId === id) {
      this.state.selectedBuildingId = null;
    }
    this.emit();
    return true;
  }

  reset() {
    const prevPhase = this.state.phase;
    this.state = this.createInitialState();
    this.state.phase = prevPhase === 'menu' ? 'playing' : prevPhase;
    this.emit();
  }

  hasSave() {
    try {
      return Boolean(localStorage.getItem(WORLD_CONFIG.storageKey));
    } catch {
      return false;
    }
  }

  save() {
    try {
      const payload = {
        sol: this.state.sol,
        solTimer: this.state.solTimer,
        resources: this.state.resources,
        population: this.state.population,
        buildings: this.state.buildings,
      };
      localStorage.setItem(WORLD_CONFIG.storageKey, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(WORLD_CONFIG.storageKey);
      if (!raw) return false;
      const data = JSON.parse(raw);
      this.state = this.createInitialState();
      this.state.sol = data.sol ?? 1;
      this.state.solTimer = data.solTimer ?? 0;
      this.state.resources = { ...INITIAL_RESOURCES, ...data.resources };
      this.state.population = data.population ?? 4;
      if (Array.isArray(data.buildings) && data.buildings.length > 0) {
        this.state.buildings = data.buildings;
      }
      this.state.phase = 'playing';
      this.emit();
      return true;
    } catch {
      return false;
    }
  }
}
