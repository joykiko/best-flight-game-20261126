// Input: keyboard, mouse and touch, normalised into one control state the world reads.
// steerX/steerY are -1..1 (bank and pitch commands), throttle is -1..1, and the edge
// flags (startPressed etc.) are consumed by main.js once per press via take().

export function createInput(canvas) {
  const state = {
    steerX: 0,
    steerY: 0,
    throttle: 0,
    startPressed: false,
    pausePressed: false,
    mutePressed: false,
    anyGesture: false, // set on the first interaction, so audio may start
  };
  const keys = new Set();
  let pointer = null; // {x, y} in canvas pixels while the pointer is down or moved

  function markGesture() {
    state.anyGesture = true;
  }

  window.addEventListener('keydown', (event) => {
    markGesture();
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return; // held keys must not re-fire the edge flags
    if (event.code === 'Enter' || event.code === 'Space') state.startPressed = true;
    if (event.code === 'KeyP' || event.code === 'Escape') state.pausePressed = true;
    if (event.code === 'KeyM') state.mutePressed = true;
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  function setPointer(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pointer = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }
  canvas.addEventListener('pointerdown', (event) => {
    markGesture();
    state.startPressed = true;
    setPointer(event);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer !== null || event.pointerType === 'mouse') setPointer(event);
  });
  function clearPointer() {
    pointer = null;
  }
  canvas.addEventListener('pointerup', clearPointer);
  canvas.addEventListener('pointercancel', clearPointer);
  canvas.addEventListener('pointerleave', clearPointer);

  /** Recompute the continuous axes from the held keys and the pointer. Called once per step. */
  state.poll = function poll() {
    let x = 0;
    let y = 0;
    let t = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y += 1; // pull up = climb
    if (keys.has('ArrowDown') || keys.has('KeyS')) y -= 1;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyE')) t += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyQ')) t -= 1;
    if (pointer !== null) {
      // Steer toward the pointer: right of centre banks right, high on screen climbs.
      const cx = canvas.width / 2;
      const cy = canvas.height * 0.52;
      x = Math.max(-1, Math.min(1, (pointer.x - cx) / (canvas.width * 0.28)));
      y = Math.max(-1, Math.min(1, (cy - pointer.y) / (canvas.height * 0.24)));
    }
    state.steerX = x;
    state.steerY = y;
    state.throttle = t;
  };

  /** Consume an edge flag: true once per press. */
  state.take = function take(flag) {
    const value = state[flag];
    state[flag] = false;
    return value;
  };

  return state;
}
