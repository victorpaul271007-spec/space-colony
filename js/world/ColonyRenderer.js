import { BUILDING_TYPES, COLORS, WORLD_CONFIG } from '../config.js';

export class ColonyRenderer {
  constructor(scaler) {
    this.scaler = scaler;
    this.stars = this.generateStars(180);
  }

  generateStars(count) {
    return Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      size: 0.6 + Math.random() * 1.9,
      alpha: 0.25 + Math.random() * 0.7,
      twinkleSpeed: 0.6 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  render(state, timeSec) {
    const { ctx, width, height } = this.scaler;
    ctx.clearRect(0, 0, width, height);

    this.drawBackdrop(ctx, width, height, timeSec);

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(state.camera.zoom, state.camera.zoom);
    ctx.translate(-state.camera.x, -state.camera.y);

    this.drawGrid(ctx);
    this.drawConduits(ctx, state, timeSec);
    this.drawBuildings(ctx, state, timeSec);
    this.drawDrones(ctx, state, timeSec);
    this.drawParticles(ctx, state);
    this.drawHoverAndGhost(ctx, state, timeSec);

    ctx.restore();
  }

  drawBackdrop(ctx, width, height, timeSec) {
    // Deep-space nebula gradient
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, COLORS.spaceTop);
    bg.addColorStop(0.6, COLORS.spaceMid);
    bg.addColorStop(1, COLORS.spaceHorizon);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle alien planet rim on the horizon
    const planetRadius = Math.max(width, height) * 0.95;
    const planetX = width * 0.5;
    const planetY = height + planetRadius * 0.78;
    const rim = ctx.createRadialGradient(
      planetX,
      planetY,
      planetRadius * 0.92,
      planetX,
      planetY,
      planetRadius * 1.05
    );
    rim.addColorStop(0, 'rgba(18, 48, 86, 0.4)');
    rim.addColorStop(0.5, COLORS.planetGlow);
    rim.addColorStop(1, 'rgba(56, 224, 255, 0)');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(planetX, planetY, planetRadius * 1.05, 0, Math.PI * 2);
    ctx.fill();

    // Twinkling starfield
    for (const s of this.stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(timeSec * s.twinkleSpeed + s.phase);
      ctx.fillStyle = `rgba(220, 245, 255, ${(s.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawGrid(ctx) {
    const { gridCols, gridRows, tileSize } = WORLD_CONFIG;
    const w = gridCols * tileSize;
    const h = gridRows * tileSize;

    // Platform base surface
    ctx.fillStyle = 'rgba(7, 16, 32, 0.62)';
    ctx.fillRect(0, 0, w, h);

    // Grid lines
    for (let c = 0; c <= gridCols; c++) {
      ctx.strokeStyle = c % 3 === 0 ? COLORS.gridMajor : COLORS.gridLine;
      ctx.lineWidth = c % 3 === 0 ? 1.2 : 1;
      ctx.beginPath();
      ctx.moveTo(c * tileSize, 0);
      ctx.lineTo(c * tileSize, h);
      ctx.stroke();
    }
    for (let r = 0; r <= gridRows; r++) {
      ctx.strokeStyle = r % 3 === 0 ? COLORS.gridMajor : COLORS.gridLine;
      ctx.lineWidth = r % 3 === 0 ? 1.2 : 1;
      ctx.beginPath();
      ctx.moveTo(0, r * tileSize);
      ctx.lineTo(w, r * tileSize);
      ctx.stroke();
    }

    // Glowing perimeter border
    ctx.strokeStyle = 'rgba(56, 224, 255, 0.38)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, w, h);
  }

  drawConduits(ctx, state, timeSec) {
    const tile = WORLD_CONFIG.tileSize;
    const hub = state.buildings.find((b) => b.type === 'hub');
    if (!hub) return;

    const hx = hub.col * tile + tile / 2;
    const hy = hub.row * tile + tile / 2;

    for (const b of state.buildings) {
      if (b.id === hub.id) continue;
      const bx = b.col * tile + tile / 2;
      const by = b.row * tile + tile / 2;

      ctx.strokeStyle = b.enabled ? COLORS.conduit : 'rgba(127, 166, 196, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // Animated energy pulse traveling along active conduit
      if (b.enabled) {
        const t = (timeSec * 0.45 + b.col * 0.17 + b.row * 0.11) % 1;
        const px = hx + (bx - hx) * t;
        const py = hy + (by - hy) * t;
        ctx.fillStyle = COLORS.conduitActive;
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawBuildings(ctx, state, timeSec) {
    const tile = WORLD_CONFIG.tileSize;

    for (const b of state.buildings) {
      const def = BUILDING_TYPES[b.type];
      if (!def) continue;

      const cx = b.col * tile + tile / 2;
      const cy = b.row * tile + tile / 2;
      const isSelected = state.selectedBuildingId === b.id;

      ctx.save();
      ctx.translate(cx, cy);

      // Soft ambient glow
      const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, tile * 0.56);
      glow.addColorStop(0, b.enabled ? `${def.color}38` : 'rgba(100,120,140,0.08)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, tile * 0.56, 0, Math.PI * 2);
      ctx.fill();

      // Selection ring
      if (isSelected) {
        ctx.strokeStyle = COLORS.emerald;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, tile * 0.44 + Math.sin(timeSec * 4) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw distinct procedural geometry per module type
      ctx.globalAlpha = b.enabled ? 1 : 0.48;
      this.drawModuleShape(ctx, b.type, def.color, timeSec);

      ctx.restore();
    }
  }

  drawModuleShape(ctx, type, color, timeSec) {
    // Base foundation pad
    ctx.fillStyle = '#0c1a30';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-24, -24, 48, 48, 8);
    ctx.fill();
    ctx.stroke();

    if (type === 'hub') {
      // Octagonal command dome with rotating radar ring
      ctx.fillStyle = '#123152';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.rotate(timeSec * 0.8);
      ctx.strokeStyle = 'rgba(56, 224, 255, 0.7)';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 1.2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = COLORS.white;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'solar') {
      // Twin photovoltaic wing arrays
      ctx.fillStyle = '#1e3c6b';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.3;
      ctx.fillRect(-20, -14, 16, 28);
      ctx.strokeRect(-20, -14, 16, 28);
      ctx.fillRect(4, -14, 16, 28);
      ctx.strokeRect(4, -14, 16, 28);
      ctx.fillStyle = color;
      ctx.fillRect(-3, -6, 6, 12);
    } else if (type === 'oxygen') {
      // Twin cryo tanks with glowing core
      ctx.fillStyle = '#10344f';
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(-9, 0, 9, 0, Math.PI * 2);
      ctx.arc(9, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.cyan;
      ctx.beginPath();
      ctx.arc(0, -11, 3 + Math.sin(timeSec * 3) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'habitat') {
      // Geodesic pressurized dome
      const dome = ctx.createRadialGradient(-4, -5, 2, 0, 0, 18);
      dome.addColorStop(0, '#c8f0ff');
      dome.addColorStop(0.5, '#2b6cb0');
      dome.addColorStop(1, '#0d2542');
      ctx.fillStyle = dome;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.stroke();
    } else if (type === 'mine') {
      // Industrial extractor rig with pulsing drill core
      ctx.fillStyle = '#2d1c1e';
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(16, 13);
      ctx.lineTo(-16, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 3, 4.5 + Math.sin(timeSec * 6) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'biodome') {
      // Lush emerald hydroponic dome
      const bio = ctx.createRadialGradient(-4, -4, 2, 0, 0, 17);
      bio.addColorStop(0, '#a8ffdf');
      bio.addColorStop(0.55, '#19875e');
      bio.addColorStop(1, '#0a2f2a');
      ctx.fillStyle = bio;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.stroke();
    } else if (type === 'lab') {
      // Diamond research spire
      ctx.fillStyle = '#261844';
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(18, 0);
      ctx.lineTo(0, 18);
      ctx.lineTo(-18, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d9c2ff';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawDrones(ctx, state, timeSec) {
    for (const d of state.drones) {
      const hoverY = Math.sin(d.phase + timeSec) * 1.6;
      ctx.fillStyle = 'rgba(56, 224, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(d.x, d.y + hoverY, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = COLORS.white;
      ctx.beginPath();
      ctx.arc(d.x, d.y + hoverY, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawParticles(ctx, state) {
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawHoverAndGhost(ctx, state, timeSec) {
    if (!state.hoverTile || state.phase !== 'playing') return;
    const { col, row } = state.hoverTile;
    const tile = WORLD_CONFIG.tileSize;
    const x = col * tile;
    const y = row * tile;

    if (state.buildMode) {
      const occupied = Boolean(state.getBuildingAt?.(col, row) || state.buildings.some((b) => b.col === col && b.row === row));
      ctx.fillStyle = occupied ? 'rgba(255, 93, 122, 0.24)' : 'rgba(52, 245, 168, 0.18)';
      ctx.strokeStyle = occupied ? COLORS.rose : COLORS.emerald;
      ctx.lineWidth = 2;
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      ctx.strokeRect(x + 2, y + 2, tile - 4, tile - 4);

      if (!occupied) {
        const def = BUILDING_TYPES[state.buildMode];
        ctx.save();
        ctx.translate(x + tile / 2, y + tile / 2);
        ctx.globalAlpha = 0.55;
        this.drawModuleShape(ctx, state.buildMode, def.color, timeSec);
        ctx.restore();
      }
    } else {
      ctx.strokeStyle = 'rgba(56, 224, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, y + 1, tile - 2, tile - 2);
    }
  }
}
