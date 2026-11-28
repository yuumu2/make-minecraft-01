// Pointer-lock mouse look and every keyboard, mouse and wheel event the isle listens to, gathered
// in one place: the player, the hotbar and the debug view read their input from here and never
// attach listeners of their own. Looking is only live while the canvas holds the pointer lock;
// walking keys stay live so the world is still navigable when lock is unavailable, and the title
// and end screens ask for the lock through requestLock() from their own click.

const PREVENTED = new Set(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/** Wire input to a canvas and return the per-frame reads for it. */
export function createInput(canvas) {
  const held = new Set();
  const pressed = [];
  const clicks = [];
  const look = { x: 0, y: 0 };
  const lockListeners = [];
  let wheel = 0;
  let locked = false;

  /**
   * Ask for the pointer lock. Newer browsers return a promise that rejects when no user gesture is
   * behind the call (a scripted click, for instance); a lost lock is harmless, so swallow it.
   */
  const requestLock = () => {
    if (locked || !canvas.requestPointerLock) return;
    try {
      const request = canvas.requestPointerLock();
      if (request && typeof request.catch === 'function') request.catch(() => {});
    } catch {
      // The lock stays off; keyboard and mouse look fall back to the ungrabbed canvas.
    }
  };

  /** A lost focus should not leave a key or a look delta stuck down. */
  const releaseAll = () => {
    held.clear();
    look.x = 0;
    look.y = 0;
  };

  canvas.addEventListener('click', () => {
    if (!locked) requestLock();
  });

  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    if (!locked) releaseAll();
    for (const listener of lockListeners) listener(locked);
  });

  document.addEventListener('mousemove', (event) => {
    if (!locked) return;
    look.x += event.movementX || 0;
    look.y += event.movementY || 0;
  });

  canvas.addEventListener('mousedown', (event) => {
    if (!locked) return;
    if (event.button !== 0) event.preventDefault();
    clicks.push(event.button);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('wheel', (event) => {
    wheel += Math.sign(event.deltaY);
    event.preventDefault();
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (PREVENTED.has(event.code)) event.preventDefault();
    if (!event.repeat) pressed.push(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAll();
  });

  return {
    held,
    isLocked: () => locked,
    /** Ask for the pointer lock; only a user gesture (a click or a key) may grant it. */
    requestLock,
    onLockChange(listener) {
      lockListeners.push(listener);
    },
    /** Mouse movement since the last frame, in pixels. */
    takeLook() {
      const movement = { x: look.x, y: look.y };
      look.x = 0;
      look.y = 0;
      return movement;
    },
    peekPressed: () => pressed.slice(),
    /** Keys that went down since the last frame. */
    takePressed: () => pressed.splice(0),
    /** Mouse buttons that went down while locked since the last frame. */
    takeClicks: () => clicks.splice(0),
    /** Wheel notches since the last frame, as a direction. */
    takeWheel() {
      const direction = Math.sign(wheel);
      wheel = 0;
      return direction;
    },
  };
}
