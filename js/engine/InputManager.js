export class InputManager {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.isPointerDown = false;
    this.isDragging = false;
    this.dragStart = { x: 0, y: 0 };
    this.lastPointer = { x: 0, y: 0 };
    this.dragThreshold = 6;

    this.bindEvents();
  }

  bindEvents() {
    this.onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.isPointerDown = true;
      this.isDragging = false;
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.canvas.setPointerCapture?.(e.pointerId);
    };

    this.onPointerMove = (e) => {
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };

      if (this.isPointerDown) {
        const dist = Math.hypot(e.clientX - this.dragStart.x, e.clientY - this.dragStart.y);
        if (dist > this.dragThreshold) {
          this.isDragging = true;
          this.canvas.classList.add('dragging');
        }
        if (this.isDragging) {
          this.callbacks.onPan?.(dx, dy);
        }
      }

      const rect = this.canvas.getBoundingClientRect();
      this.callbacks.onHover?.(e.clientX - rect.left, e.clientY - rect.top);
    };

    this.onPointerUp = (e) => {
      if (!this.isPointerDown) return;
      const wasDragging = this.isDragging;
      this.isPointerDown = false;
      this.isDragging = false;
      this.canvas.classList.remove('dragging');
      this.canvas.releasePointerCapture?.(e.pointerId);

      if (!wasDragging) {
        const rect = this.canvas.getBoundingClientRect();
        this.callbacks.onClick?.(e.clientX - rect.left, e.clientY - rect.top);
      }
    };

    this.onWheel = (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      this.callbacks.onZoom?.(e.deltaY, e.clientX - rect.left, e.clientY - rect.top);
    };

    this.onKeyDown = (e) => {
      this.keys.add(e.code);
      this.callbacks.onKeyDown?.(e);
    };

    this.onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  getPanVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    return { x, y };
  }

  destroy() {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }
}
