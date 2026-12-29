import { BUILDING_TYPES, WORLD_CONFIG } from '../config.js';

export class Simulation {
  constructor(stateManager, onNotify) {
    this.stateManager = stateManager;
    this.onNotify = onNotify;
    this.hudSyncAccum = 0;
    this.popGrowthAccum = 0;
  }

  recalculateRates(state) {
    const rates = { power: 0, oxygen: 0, minerals: 0, food: 0, credits: 0 };
    let popCap = 0;

    for (const b of state.buildings) {
      const def = BUILDING_TYPES[b.type];
      if (!def || !b.enabled) continue;
      popCap += def.populationCap || 0;

      if (def.production) {
        for (const [k, v] of Object.entries(def.production)) {
          rates[k] += v;
        }
      }
      if (def.upkeep) {
        for (const [k, v] of Object.entries(def.upkeep)) {
          rates[k] -= v;
        }
      }
    }

    // Population consumes oxygen and bio-rations gently
    rates.oxygen -= state.population * 0.25;
    rates.food -= state.population * 0.15;

    state.rates = rates;
    state.populationCap = Math.max(0, popCap);
  }

  update(dt) {
    const state = this.stateManager.state;
    this.recalculateRates(state);

    // Particles animate even when menu is visible
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    // Drones gently patrol between colony buildings
    this.updateDrones(state, dt);

    if (state.phase !== 'playing') return;

    const simDt = dt * state.speed;

    // Sol day counter
    state.solTimer += simDt;
    if (state.solTimer >= WORLD_CONFIG.solDurationSec) {
      state.solTimer -= WORLD_CONFIG.solDurationSec;
      state.sol += 1;
      this.onNotify?.(`SOL ${state.sol} begun — colony nominal.`, 'info');
    }

    // Resource production & consumption
    for (const key of Object.keys(state.rates)) {
      state.resources[key] = Math.max(0, state.resources[key] + state.rates[key] * simDt);
    }

    // Population growth when O2 and BIO are healthy
    if (state.population < state.populationCap && state.resources.oxygen > 20 && state.resources.food > 15) {
      this.popGrowthAccum += simDt;
      if (this.popGrowthAccum >= 8) {
        this.popGrowthAccum = 0;
        state.population += 1;
        this.onNotify?.('New colonist shuttle arrived (+1 POP).', 'info');
      }
    }

    // Check critical failure
    if (state.resources.oxygen <= 0) {
      state.gameoverReason = 'Oxygen reserves depleted across the outpost.';
      this.stateManager.setPhase('gameover');
      return;
    }
    if (state.resources.power <= 0 && state.rates.power < 0) {
      state.gameoverReason = 'Total grid blackout disabled colony life support.';
      this.stateManager.setPhase('gameover');
      return;
    }

    // Throttle HUD DOM updates to ~10 Hz
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.1) {
      this.hudSyncAccum = 0;
      this.stateManager.emit();
    }
  }

  updateDrones(state, dt) {
    if (state.buildings.length === 0) return;
    const tile = WORLD_CONFIG.tileSize;

    for (const drone of state.drones) {
      drone.phase += dt * 3;
      const dx = drone.tx - drone.x;
      const dy = drone.ty - drone.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 10) {
        const target = state.buildings[Math.floor(Math.random() * state.buildings.length)];
        drone.tx = target.col * tile + tile / 2 + (Math.random() - 0.5) * 26;
        drone.ty = target.row * tile + tile / 2 + (Math.random() - 0.5) * 26;
      } else {
        const step = Math.min(dist, drone.speed * dt);
        drone.x += (dx / dist) * step;
        drone.y += (dy / dist) * step;
      }
    }
  }
}
