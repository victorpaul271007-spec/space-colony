import { BUILDING_TYPES, COLORS, WORLD_CONFIG } from '../config.js';

export class ColonyRenderer {
  constructor(scaler) {
    this.scaler = scaler;
    this.stars = this.generateStars(220);
    this.meteors = [];
    this.nextMeteorTime = 2;
    this.satellites = this.generateSatellites(4);
    this.ships = this.generateShips(4);
  }

  generateStars(count) {
    return Array.from({ length: count }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      size: 0.6 + Math.random() * 2.0,
      alpha: 0.25 + Math.random() * 0.72,
      twinkleSpeed: 0.6 + Math.random() * 2.0,
      phase: Math.random() * Math.PI * 2,
      // Parallax depth layer: 0.08 (far) to 0.35 (near)
      depth: 0.08 + (i % 3) * 0.11,
    }));
  }

  generateSatellites(count) {
    return Array.from({ length: count }, (_, i) => ({
      baseX: (i + 0.3) / count,
      baseY: 0.14 + (i % 2) * 0.22 + Math.random() * 0.08,
      speed: 0.008 + Math.random() * 0.01,
      driftY: 10 + Math.random() * 14,
      phase: i * 1.9,
      scale: 0.7 + Math.random() * 0.45,
      depth: 0.18 + (i % 2) * 0.12,
    }));
  }

  generateShips(count) {
    return Array.from({ length: count }, (_, i) => ({
      dir: i % 2 === 0 ? 1 : -1,
      progress: Math.random(),
      yFrac: 0.18 + i * 0.18,
      speed: 0.025 + Math.random() * 0.035,
      scale: 0.6 + Math.random() * 0.5,
      color: i % 2 === 0 ? '#38e0ff' : '#34f5a8',
    }));
  }

  render(state, timeSec) {
    const { ctx, width, height } = this.scaler;
    ctx.clearRect(0, 0, width, height);

    if (state.phase === 'menu') {
      this.drawMenuScene(ctx, width, height, timeSec);
      return;
    }

    this.drawBackdrop(ctx, width, height, timeSec, state.camera, state.level || 1, Boolean(state.solarStorm));
    this.drawSatellites(ctx, width, height, timeSec, state.camera);
    this.drawSpacecraft(ctx, width, height, timeSec);

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(state.camera.zoom, state.camera.zoom);
    ctx.translate(-state.camera.x, -state.camera.y);

    this.drawGrid(ctx, timeSec);
    this.drawConduits(ctx, state, timeSec);
    this.drawBuildings(ctx, state, timeSec);
    this.drawDrones(ctx, state, timeSec);
    this.drawPlayer(ctx, state, timeSec);
    this.drawParticles(ctx, state);
    this.drawInteractPrompt(ctx, state, timeSec);
    this.drawHoverAndGhost(ctx, state, timeSec);

    ctx.restore();

    this.drawSpaceWindowFrame(ctx, width, height);

    // Critical low-oxygen red warning vignette
    if (state.resources.oxygen < 45 && state.phase === 'playing') {
      const intensity = (1 - state.resources.oxygen / 45) * (0.28 + Math.sin(timeSec * 6) * 0.1);
      const vig = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.25,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.72
      );
      vig.addColorStop(0, 'rgba(255, 45, 85, 0)');
      vig.addColorStop(1, `rgba(255, 45, 85, ${Math.max(0, intensity).toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }
  }

  drawMenuScene(ctx, width, height, timeSec) {
    // Deep-space gradient
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#02040a');
    bg.addColorStop(0.55, '#071229');
    bg.addColorStop(1, '#0d2342');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Drifting nebula glows
    const neb1 = ctx.createRadialGradient(
      width * (0.25 + Math.sin(timeSec * 0.08) * 0.04),
      height * 0.3,
      20,
      width * 0.25,
      height * 0.3,
      Math.max(width, height) * 0.48
    );
    neb1.addColorStop(0, 'rgba(56, 224, 255, 0.14)');
    neb1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, width, height);

    const neb2 = ctx.createRadialGradient(
      width * (0.78 + Math.cos(timeSec * 0.06) * 0.03),
      height * 0.25,
      20,
      width * 0.78,
      height * 0.25,
      Math.max(width, height) * 0.42
    );
    neb2.addColorStop(0, 'rgba(138, 92, 255, 0.14)');
    neb2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, width, height);

    // Twinkling stars
    for (const s of this.stars) {
      const twinkle = 0.6 + 0.4 * Math.sin(timeSec * s.twinkleSpeed + s.phase);
      ctx.fillStyle = `rgba(225, 246, 255, ${(s.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Occasional shooting stars
    if (timeSec >= this.nextMeteorTime) {
      this.nextMeteorTime = timeSec + 2.5 + Math.random() * 4.5;
      this.meteors.push({
        x: Math.random() * width * 0.85,
        y: Math.random() * height * 0.45,
        vx: 360 + Math.random() * 220,
        vy: 120 + Math.random() * 90,
        life: 0.75,
        maxLife: 0.75,
      });
    }
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.x += m.vx * 0.016;
      m.y += m.vy * 0.016;
      m.life -= 0.016;
      const a = Math.max(0, m.life / m.maxLife);
      const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.18, m.y - m.vy * 0.18);
      grad.addColorStop(0, `rgba(200, 248, 255, ${a})`);
      grad.addColorStop(1, 'rgba(56, 224, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x - m.vx * 0.18, m.y - m.vy * 0.18);
      ctx.stroke();
      if (m.life <= 0) this.meteors.splice(i, 1);
    }

    // Rotating alien planet with ring
    const px = width * 0.76;
    const py = height * 0.56;
    const pr = Math.min(width, height) * 0.23;

    // Back ring half
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.28);
    ctx.strokeStyle = 'rgba(56, 224, 255, 0.26)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 1.65, pr * 0.34, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Planet outer atmosphere glow
    const atmo = ctx.createRadialGradient(px, py, pr * 0.86, px, py, pr * 1.28);
    atmo.addColorStop(0, 'rgba(56, 224, 255, 0.36)');
    atmo.addColorStop(0.5, 'rgba(56, 224, 255, 0.12)');
    atmo.addColorStop(1, 'rgba(56, 224, 255, 0)');
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(px, py, pr * 1.28, 0, Math.PI * 2);
    ctx.fill();

    // Planet sphere clipped with rotating cloud/surface bands
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.clip();

    const pGrad = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.35, pr * 0.12, px, py, pr * 1.15);
    pGrad.addColorStop(0, '#3bb8e8');
    pGrad.addColorStop(0.45, '#124a78');
    pGrad.addColorStop(1, '#051428');
    ctx.fillStyle = pGrad;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);

    // Scrolling surface bands simulating rotation
    const offset = (timeSec * 18) % (pr * 2);
    ctx.fillStyle = 'rgba(130, 240, 255, 0.14)';
    for (let i = -2; i <= 3; i++) {
      const bandY = py - pr * 0.72 + i * pr * 0.34;
      const bandX = px - pr + ((offset + i * 55) % (pr * 2));
      ctx.beginPath();
      ctx.ellipse(bandX, bandY, pr * 0.65, pr * 0.08, -0.06, 0, Math.PI * 2);
      ctx.fill();
    }

    // Terminator shadow for 3D depth
    const shadow = ctx.createRadialGradient(px - pr * 0.5, py - pr * 0.4, pr * 0.2, px, py, pr * 1.12);
    shadow.addColorStop(0, 'rgba(0,0,0,0)');
    shadow.addColorStop(0.65, 'rgba(2, 8, 20, 0.28)');
    shadow.addColorStop(1, 'rgba(1, 4, 12, 0.88)');
    ctx.fillStyle = shadow;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    ctx.restore();

    // Front ring half
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.28);
    ctx.strokeStyle = 'rgba(120, 238, 255, 0.42)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 1.65, pr * 0.34, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    // Animated futuristic spaceship
    const shipProgress = (timeSec * 0.07) % 1.35 - 0.18;
    const sx = shipProgress * width;
    const sy = height * 0.28 + Math.sin(timeSec * 0.9) * 26;
    const angle = Math.cos(timeSec * 0.9) * 0.07;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(angle);

    // Thruster glow trail
    const trail = ctx.createLinearGradient(-16, 0, -135, 0);
    trail.addColorStop(0, 'rgba(56, 224, 255, 0.9)');
    trail.addColorStop(0.4, 'rgba(52, 245, 168, 0.38)');
    trail.addColorStop(1, 'rgba(56, 224, 255, 0)');
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.moveTo(-16, -4);
    ctx.lineTo(-135, -1);
    ctx.lineTo(-135, 1);
    ctx.lineTo(-16, 4);
    ctx.closePath();
    ctx.fill();

    // Hull
    ctx.fillStyle = '#d9f2ff';
    ctx.strokeStyle = '#38e0ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-6, -11);
    ctx.lineTo(-18, -5);
    ctx.lineTo(-18, 5);
    ctx.lineTo(-6, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit visor
    ctx.fillStyle = '#0c2f52';
    ctx.beginPath();
    ctx.ellipse(6, 0, 7, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Engine core
    ctx.fillStyle = '#38e0ff';
    ctx.beginPath();
    ctx.arc(-18, 0, 3.5 + Math.sin(timeSec * 18) * 0.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawBackdrop(ctx, width, height, timeSec, camera = { x: 0, y: 0 }, level = 1, solarStorm = false) {
    // Deep-space nebula gradient (shifts to violet/crimson frontier in Level 2+)
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    if (level >= 2) {
      bg.addColorStop(0, '#090414');
      bg.addColorStop(0.58, solarStorm ? '#2b1218' : '#140b2c');
      bg.addColorStop(1, solarStorm ? '#3e1a12' : '#1f1645');
    } else {
      bg.addColorStop(0, COLORS.spaceTop);
      bg.addColorStop(0.58, COLORS.spaceMid);
      bg.addColorStop(1, COLORS.spaceHorizon);
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle alien planet rim on the horizon (with gentle parallax)
    const parallaxX = (camera.x - 640) * -0.04;
    const parallaxY = (camera.y - 430) * -0.03;
    const planetRadius = Math.max(width, height) * 0.92;
    const planetX = width * 0.5 + parallaxX;
    const planetY = height + planetRadius * 0.77 + parallaxY;
    const rim = ctx.createRadialGradient(
      planetX,
      planetY,
      planetRadius * 0.91,
      planetX,
      planetY,
      planetRadius * 1.07
    );
    rim.addColorStop(0, 'rgba(18, 48, 86, 0.45)');
    rim.addColorStop(0.45, COLORS.planetGlow);
    rim.addColorStop(1, 'rgba(56, 224, 255, 0)');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(planetX, planetY, planetRadius * 1.07, 0, Math.PI * 2);
    ctx.fill();

    // Multi-layer parallax twinkling starfield
    for (const s of this.stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(timeSec * s.twinkleSpeed + s.phase);
      const sx = ((s.x * width - camera.x * s.depth) % width + width) % width;
      const sy = ((s.y * height - camera.y * s.depth) % height + height) % height;
      ctx.fillStyle = `rgba(220, 245, 255, ${(s.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSatellites(ctx, width, height, timeSec, camera) {
    for (const sat of this.satellites) {
      const x = (((sat.baseX + timeSec * sat.speed) % 1.2) - 0.1) * width - camera.x * sat.depth * 0.18;
      const wrappedX = ((x % (width + 120)) + (width + 120)) % (width + 120) - 60;
      const y = sat.baseY * height + Math.sin(timeSec * 0.7 + sat.phase) * sat.driftY;

      ctx.save();
      ctx.translate(wrappedX, y);
      ctx.scale(sat.scale, sat.scale);
      ctx.rotate(Math.sin(timeSec * 0.3 + sat.phase) * 0.15);

      // Solar wings
      ctx.fillStyle = '#18365e';
      ctx.strokeStyle = 'rgba(56, 224, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.fillRect(-20, -4, 14, 8);
      ctx.strokeRect(-20, -4, 14, 8);
      ctx.fillRect(6, -4, 14, 8);
      ctx.strokeRect(6, -4, 14, 8);

      // Core body & dish
      ctx.fillStyle = '#c8e9ff';
      ctx.fillRect(-5, -6, 10, 12);

      // Blinking telemetry beacon
      const blink = Math.sin(timeSec * 4 + sat.phase) > 0.3;
      if (blink) {
        ctx.fillStyle = '#38e0ff';
        ctx.beginPath();
        ctx.arc(0, -9, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawSpacecraft(ctx, width, height, timeSec) {
    for (const ship of this.ships) {
      const p = (ship.progress + timeSec * ship.speed) % 1.3 - 0.15;
      const x = ship.dir === 1 ? p * width : (1 - p) * width;
      const y = ship.yFrac * height + Math.sin(timeSec * 1.1 + ship.yFrac * 10) * 14;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(ship.dir * ship.scale, ship.scale);

      // Thruster trail
      const trail = ctx.createLinearGradient(-8, 0, -68, 0);
      trail.addColorStop(0, ship.color);
      trail.addColorStop(1, 'rgba(56, 224, 255, 0)');
      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.moveTo(-8, -2.5);
      ctx.lineTo(-68, -0.5);
      ctx.lineTo(-68, 0.5);
      ctx.lineTo(-8, 2.5);
      ctx.closePath();
      ctx.fill();

      // Sleek hull
      ctx.fillStyle = '#d9f2ff';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  drawSpaceWindowFrame(ctx, width, height) {
    // Subtle corner viewport struts creating an observatory/space-station window feel
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 224, 255, 0.14)';
    ctx.lineWidth = 2;
    const m = 18;
    const len = 36;

    // Top-left, top-right, bottom-left, bottom-right brackets
    const corners = [
      [m, m, 1, 1],
      [width - m, m, -1, 1],
      [m, height - m, 1, -1],
      [width - m, height - m, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * len, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawGrid(ctx, timeSec = 0) {
    const { gridCols, gridRows, tileSize } = WORLD_CONFIG;
    const w = gridCols * tileSize;
    const h = gridRows * tileSize;

    // Platform base surface
    ctx.fillStyle = 'rgba(7, 16, 32, 0.62)';
    ctx.fillRect(0, 0, w, h);

    // Space station perimeter deck windows (animated warm/cyan interior lights)
    for (let c = 0; c < gridCols; c++) {
      const lit = Math.sin(timeSec * 0.9 + c * 1.4) > -0.3;
      ctx.fillStyle = lit ? 'rgba(56, 224, 255, 0.32)' : 'rgba(255, 190, 79, 0.18)';
      ctx.fillRect(c * tileSize + 18, -7, tileSize - 36, 4);
      ctx.fillRect(c * tileSize + 18, h + 3, tileSize - 36, 4);
    }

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
    ctx.strokeStyle = 'rgba(56, 224, 255, 0.42)';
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

      const active = b.enabled && !state.brownout;
      ctx.strokeStyle = active ? COLORS.conduit : 'rgba(127, 166, 196, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // Animated energy pulse traveling along active conduit
      if (active) {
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

      // Expanding holographic interact shockwave ring
      if (b.pulseAt && timeSec - b.pulseAt < 0.7) {
        const t = (timeSec - b.pulseAt) / 0.7;
        ctx.strokeStyle = `rgba(52, 245, 168, ${(1 - t).toFixed(2)})`;
        ctx.lineWidth = 3 * (1 - t);
        ctx.beginPath();
        ctx.arc(0, 0, tile * (0.28 + t * 0.55), 0, Math.PI * 2);
        ctx.stroke();
      }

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

      // Pulsing malfunction warning ring for broken O2 Scrubbers
      if (b.malfunctioning) {
        ctx.strokeStyle = Math.sin(timeSec * 10) > 0 ? '#ff5d7a' : '#ffbe4f';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, tile * 0.4 + Math.sin(timeSec * 8) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }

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
      // Lush emerald hydroponic dome with animated growing crop rows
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

      // Animated pulsing hydroponic crop rows
      const growth = 0.65 + 0.35 * Math.sin(timeSec * 2.4);
      ctx.fillStyle = `rgba(110, 255, 190, ${growth.toFixed(2)})`;
      for (let row = -1; row <= 1; row++) {
        ctx.beginPath();
        ctx.roundRect(-10, row * 6 - 1.5, 20, 3, 2);
        ctx.fill();
      }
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

  drawPlayer(ctx, state, timeSec) {
    const p = state.player;
    if (!p) return;

    const bob = Math.sin(p.animPhase) * 2.1;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ambient suit halo
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
    halo.addColorStop(0, 'rgba(56, 224, 255, 0.28)');
    halo.addColorStop(1, 'rgba(56, 224, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(p.facing, 1);
    ctx.translate(0, bob);

    // Jetpack
    ctx.fillStyle = '#1b3556';
    ctx.strokeStyle = '#38e0ff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-12, -5, 7, 13, 3);
    ctx.fill();
    ctx.stroke();

    // Astronaut torso
    ctx.fillStyle = '#e6f7ff';
    ctx.strokeStyle = '#38e0ff';
    ctx.beginPath();
    ctx.roundRect(-6, -4, 13, 14, 5);
    ctx.fill();
    ctx.stroke();

    // Helmet & cyan reflective visor
    ctx.fillStyle = '#f2fbff';
    ctx.beginPath();
    ctx.arc(1, -10, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0d4e78';
    ctx.beginPath();
    ctx.ellipse(4, -10, 5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(120, 240, 255, ${0.7 + Math.sin(timeSec * 4) * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(5, -11, 2.2, 1.2, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawInteractPrompt(ctx, state, timeSec) {
    const p = state.player;
    if (!p || !p.nearbyBuildingId || state.phase !== 'playing') return;
    const b = state.buildings.find((item) => item.id === p.nearbyBuildingId);
    if (!b) return;

    const tile = WORLD_CONFIG.tileSize;
    const bx = b.col * tile + tile / 2;
    const by = b.row * tile - 14 + Math.sin(timeSec * 5) * 2.5;
    const def = BUILDING_TYPES[b.type];
    const cd = p.interactCooldowns[b.id] || 0;
    const text = b.malfunctioning
      ? `[E] REPAIR ${def.name}`
      : cd > 0
        ? `${def.name} (${Math.ceil(cd)}s)`
        : `[E] ${def.name}`;

    ctx.save();
    ctx.font = '600 11px "Cascadia Code", Consolas, monospace';
    const w = ctx.measureText(text).width + 18;
    ctx.fillStyle = 'rgba(6, 18, 38, 0.9)';
    ctx.strokeStyle = cd > 0 ? 'rgba(255, 190, 79, 0.7)' : 'rgba(52, 245, 168, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(bx - w / 2, by - 12, w, 22, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = cd > 0 ? '#ffbe4f' : '#e6f7ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx, by - 1);
    ctx.restore();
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
