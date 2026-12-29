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
    let foodCap = 150;
    let powerCap = 120;

    for (const b of state.buildings) {
      const def = BUILDING_TYPES[b.type];
      if (!def || !b.enabled) continue;
      popCap += def.populationCap || 0;
      if (b.type === 'biodome') foodCap += 80;
      if (b.type === 'solar') powerCap += 80;

      // Malfunctioning oxygen generator halts O2 production and leaks O2
      if (b.type === 'oxygen' && b.malfunctioning) {
        rates.oxygen -= 2.5;
        if (def.upkeep) {
          for (const [k, v] of Object.entries(def.upkeep)) {
            rates[k] -= v;
          }
        }
        continue;
      }

      // Level 2 solar storm reduces solar array output
      if (b.type === 'solar' && state.solarStorm) {
        rates.power += (def.production?.power || 0) * 0.6;
        continue;
      }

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

    // Population consumes oxygen, bio-rations, and life-support power (stricter in Level 2+)
    const diffMult = (state.level || 1) >= 2 ? 1.25 : 1.0;
    rates.oxygen -= state.population * 0.25 * diffMult;
    rates.food -= state.population * 0.15 * diffMult;
    rates.power -= state.population * 0.22 * diffMult;

    state.rates = rates;
    state.populationCap = Math.max(0, popCap);
    state.foodCap = foodCap;
    state.powerCap = powerCap;
  }

  update(dt, moveInput = { x: 0, y: 0 }) {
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

    this.updatePlayer(state, dt, moveInput);

    const simDt = dt * state.speed;

    // Sol day counter
    state.solTimer += simDt;
    if (state.solTimer >= WORLD_CONFIG.solDurationSec) {
      state.solTimer -= WORLD_CONFIG.solDurationSec;
      state.sol += 1;
      this.onNotify?.(`SOL ${state.sol} begun — colony nominal.`, 'info');
    }

    // Resource production & consumption (food & power clamped to storage caps)
    for (const key of Object.keys(state.rates)) {
      const maxVal = key === 'food'
        ? (state.foodCap || 150)
        : key === 'power'
          ? (state.powerCap || 120)
          : Infinity;
      state.resources[key] = Math.max(0, Math.min(maxVal, state.resources[key] + state.rates[key] * simDt));
    }

    // Temporary power failure (brownout) instead of instant blackout death
    if (state.resources.power <= 0 && !state.brownout) {
      state.brownout = true;
      this.onNotify?.('POWER BROWNOUT: Batteries depleted! Boost Solar Array [E] to restore grid.', 'error');
    } else if (state.brownout && state.resources.power >= 20) {
      state.brownout = false;
      this.onNotify?.('Power grid restored — all conduits back online.', 'info');
    }

    // Occasional Level 2+ environmental shift (solar storm)
    if ((state.level || 1) >= 2) {
      if (!state.solarStorm && Math.random() < 0.008 * simDt) {
        state.solarStorm = true;
        state.stormTimer = 14;
        this.onNotify?.('ENVIRONMENTAL ALERT: Solar storm active — solar output reduced 40%!', 'warn');
      } else if (state.solarStorm) {
        state.stormTimer -= simDt;
        if (state.stormTimer <= 0) {
          state.solarStorm = false;
          this.onNotify?.('Solar storm cleared — solar arrays back to 100%.', 'info');
        }
      }
    }
    // Occasional fair space weather event (meteor shower warning)
    if (!state.meteorCooldown) state.meteorCooldown = 35;
    state.meteorCooldown -= simDt;
    if (state.meteorCooldown <= 0) {
      state.meteorCooldown = 45 + Math.random() * 25;
      const loss = Math.min(state.resources.power, 12);
      state.resources.power = Math.max(0, state.resources.power - loss);
      this.onNotify?.(`METEOR WARNING: Deflector shields absorbed impact (-${Math.round(loss)} PWR).`, 'warn');
    }

    // Occasional Level 2+ unexpected system failure (oxygen scrubber leak or power surge)
    for (const b of state.buildings) {
      const failChance = (state.level || 1) >= 2 ? 0.018 : 0.012;
      if (b.type === 'oxygen' && b.enabled && !b.malfunctioning) {
        if (Math.random() < failChance * simDt) {
          b.malfunctioning = true;
          this.onNotify?.('ALERT: O₂ Scrubber malfunctioning! Leak detected — press [E] nearby to repair.', 'error');
        }
      }
    }

    // Population growth when housing, O2, BIO, and power are healthy
    if (
      !state.brownout &&
      state.population < state.populationCap &&
      state.resources.oxygen > 25 &&
      state.resources.food > 20
    ) {
      const growthInterval = state.resources.oxygen > 80 && state.resources.food > 60 ? 6 : 9;
      this.popGrowthAccum += simDt;
      if (this.popGrowthAccum >= growthInterval) {
        this.popGrowthAccum = 0;
        state.population += 1;
        this.onNotify?.(`New colonist arrived (${state.population}/${state.populationCap} POP) — life-support load increased.`, 'info');
      }
    }

    // Check Level 1 or Level 2 completion (win / final campaign completion)
    if (!state.level || state.level === 1) {
      const hasOxy = state.buildings.some((b) => b.type === 'oxygen');
      const hasBio = state.buildings.some((b) => b.type === 'biodome');
      const hasHab = state.buildings.some((b) => b.type === 'habitat');
      const solarCount = state.buildings.filter((b) => b.type === 'solar').length;
      if (hasOxy && hasBio && hasHab && solarCount >= 2 && state.population >= 6) {
        this.stateManager.setPhase('win');
        return;
      }
    } else if (state.level === 2) {
      if (state.population >= 10 && state.buildings.length >= 8) {
        this.stateManager.setPhase('win');
        return;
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

  updatePlayer(state, dt, moveInput) {
    const player = state.player;
    if (!player) return;

    // Normalize diagonal movement
    let ix = moveInput.x;
    let iy = moveInput.y;
    const len = Math.hypot(ix, iy);
    if (len > 0) {
      ix /= len;
      iy /= len;
      if (ix !== 0) player.facing = ix > 0 ? 1 : -1;
    }

    const maxSpeed = 210;
    const accel = 11;
    player.vx += (ix * maxSpeed - player.vx) * Math.min(1, accel * dt);
    player.vy += (iy * maxSpeed - player.vy) * Math.min(1, accel * dt);

    const maxW = WORLD_CONFIG.gridCols * WORLD_CONFIG.tileSize - player.radius;
    const maxH = WORLD_CONFIG.gridRows * WORLD_CONFIG.tileSize - player.radius;
    player.x = Math.max(player.radius, Math.min(maxW, player.x + player.vx * dt));
    player.y = Math.max(player.radius, Math.min(maxH, player.y + player.vy * dt));

    const speed = Math.hypot(player.vx, player.vy);
    player.animPhase += dt * (2 + speed * 0.045);

    // Subtle jetpack thrust particle while moving fast
    if (speed > 60 && Math.random() < 0.35) {
      state.particles.push({
        x: player.x - player.facing * 8,
        y: player.y + 4,
        vx: -player.vx * 0.25 + (Math.random() - 0.5) * 18,
        vy: -player.vy * 0.25 + (Math.random() - 0.5) * 18,
        life: 0.28,
        maxLife: 0.28,
        color: '#38e0ff',
      });
    }

    // Smooth camera follow
    state.camera.x += (player.x - state.camera.x) * Math.min(1, 5.5 * dt);
    state.camera.y += (player.y - state.camera.y) * Math.min(1, 5.5 * dt);

    // Tick interaction cooldowns
    for (const key of Object.keys(player.interactCooldowns)) {
      player.interactCooldowns[key] = Math.max(0, player.interactCooldowns[key] - dt);
    }

    // Detect nearest module within interaction range
    const tile = WORLD_CONFIG.tileSize;
    let nearest = null;
    let bestDist = 78;
    for (const b of state.buildings) {
      const bx = b.col * tile + tile / 2;
      const by = b.row * tile + tile / 2;
      const d = Math.hypot(bx - player.x, by - player.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = b;
      }
    }
    player.nearbyBuildingId = nearest ? nearest.id : null;
  }

  interactWithNearby() {
    const state = this.stateManager.state;
    const player = state.player;
    if (!player || !player.nearbyBuildingId) return false;

    const b = this.stateManager.getBuildingById(player.nearbyBuildingId);
    if (!b) return false;
    const def = BUILDING_TYPES[b.type];
    const cd = player.interactCooldowns[b.id] || 0;

    if (cd > 0) {
      this.onNotify?.(`${def.name} recharging (${Math.ceil(cd)}s).`, 'warn');
      return false;
    }

    // Trigger resource boost based on module type
    player.interactCooldowns[b.id] = 4;
    const tile = WORLD_CONFIG.tileSize;
    const bx = b.col * tile + tile / 2;
    const by = b.row * tile + tile / 2;

    // Repair malfunctioning oxygen generator first!
    if (b.type === 'oxygen' && b.malfunctioning) {
      b.malfunctioning = false;
      player.interactCooldowns[b.id] = 2;
      state.resources.oxygen += 12;
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16;
        state.particles.push({
          x: bx,
          y: by,
          vx: Math.cos(a) * 55,
          vy: Math.sin(a) * 55,
          life: 0.5,
          maxLife: 0.5,
          color: '#34f5a8',
        });
      }
      this.stateManager.selectBuilding(b.id);
      this.onNotify?.('O₂ Scrubber repaired! Leak sealed (+12 O₂).', 'info');
      return true;
    }

    let label = '';
    if (b.type === 'oxygen') {
      state.resources.oxygen += 18;
      label = '+18 O₂ harvested!';
    } else if (b.type === 'biodome') {
      state.resources.food += 16;
      label = '+16 BIO gathered!';
    } else if (b.type === 'solar') {
      state.resources.power += 20;
      label = '+20 PWR boosted!';
    } else if (b.type === 'habitat') {
      state.resources.credits += 15;
      label = '+15 CR collected!';
    } else if (b.type === 'mine') {
      state.resources.minerals += 18;
      label = '+18 ORE extracted!';
    } else if (b.type === 'lab') {
      state.resources.credits += 25;
      label = '+25 CR data synced!';
    } else {
      state.resources.oxygen += 10;
      state.resources.power += 10;
      label = '+10 O₂ / +10 PWR synced!';
    }

    // Particle burst
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      const spd = 28 + Math.random() * 44;
      state.particles.push({
        x: bx,
        y: by,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.5,
        maxLife: 0.5,
        color: def.color,
      });
    }

    this.stateManager.selectBuilding(b.id);
    b.pulseAt = performance.now() / 1000;
    this.onNotify?.(`${def.name}: ${label}`, 'info');
    return true;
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
