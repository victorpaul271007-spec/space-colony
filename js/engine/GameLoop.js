export class GameLoop {
  constructor({ onUpdate, onRender }) {
    this.onUpdate = onUpdate;
    this.onRender = onRender;
    this.rafId = null;
    this.lastTime = 0;
    this.running = false;
    this.tick = this.tick.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  tick(now) {
    if (!this.running) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    // Clamp delta time to prevent simulation spikes after tab switch
    const dt = Math.min(rawDt, 0.05);

    this.onUpdate(dt, now / 1000);
    this.onRender(dt, now / 1000);

    this.rafId = requestAnimationFrame(this.tick);
  }
}
