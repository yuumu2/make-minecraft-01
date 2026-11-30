// Keyboard, mouse and pointer lock. Mouse motion accumulates until the player consumes it; the
// click and wheel edges are consumed by the game loop each frame.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.dx = 0;
    this.dy = 0;
    this.locked = false;
    this.onLockChange = null;
    this.mineQueued = false;
    this.placeQueued = false;
    this.wheelQueued = 0;

    window.addEventListener('keydown', (event) => {
      if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
      if (!this.keys.has(event.code)) this.pressed.add(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => this.keys.clear());

    document.addEventListener('mousemove', (event) => {
      if (!this.locked) return;
      this.dx += event.movementX || 0;
      this.dy += event.movementY || 0;
    });

    this.canvas.addEventListener('mousedown', (event) => {
      if (!this.locked) return;
      if (event.button === 0) this.mineQueued = true;
      if (event.button === 2) this.placeQueued = true;
    });
    document.addEventListener('contextmenu', (event) => event.preventDefault());

    this.canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.wheelQueued += Math.sign(event.deltaY);
    }, { passive: false });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      this.dx = 0;
      this.dy = 0;
      this.keys.clear();
      this.onLockChange?.(this.locked);
    });
  }

  requestLock() {
    try {
      const result = this.canvas.requestPointerLock?.();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch {
      // Pointer lock can be unavailable (headless, embedded); the game still runs without it.
    }
  }

  isDown(code) {
    return this.keys.has(code);
  }

  justPressed(code) {
    return this.pressed.has(code);
  }

  consumeMouse() {
    const out = { dx: this.dx, dy: this.dy };
    this.dx = 0;
    this.dy = 0;
    return out;
  }

  consumeActions() {
    const out = {
      mine: this.mineQueued,
      place: this.placeQueued,
      wheel: this.wheelQueued,
    };
    this.mineQueued = false;
    this.placeQueued = false;
    this.wheelQueued = 0;
    return out;
  }

  endFrame() {
    this.pressed.clear();
  }
}
