// Skyvale Ring Run — keyboard and pointer input.
// Owns the raw key set and pointer position, and exposes smooth axes
// (pitch, bank, throttle delta) that the physics step consumes.

const TRACKED = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
  'Space', 'KeyR',
]);

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pointer = { active: false, x: 0.5, y: 0.5 };
    this.pausePressed = false;
    this.restartPressed = false;
    this.anyPressed = false;

    window.addEventListener('keydown', (ev) => {
      if (ev.code === 'Escape') {
        this.pausePressed = true;
        return;
      }
      if (TRACKED.has(ev.code)) ev.preventDefault();
      if (ev.code === 'KeyR' && !ev.repeat) this.restartPressed = true;
      if (!ev.repeat) this.anyPressed = true;
      this.keys.add(ev.code);
    });
    window.addEventListener('keyup', (ev) => {
      this.keys.delete(ev.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointer.active = false;
    });

    if (canvas) {
      const updatePointer = (ev) => {
        const rect = canvas.getBoundingClientRect();
        this.pointer.x = (ev.clientX - rect.left) / Math.max(1, rect.width);
        this.pointer.y = (ev.clientY - rect.top) / Math.max(1, rect.height);
        this.pointer.active = true;
        this.anyPressed = true;
      };
      canvas.addEventListener('pointermove', updatePointer);
      canvas.addEventListener('pointerdown', updatePointer);
      canvas.addEventListener('pointerleave', () => {
        this.pointer.active = false;
      });
    }
  }

  down(...codes) {
    return codes.some((code) => this.keys.has(code));
  }

  // -1..1, positive pitches the nose up. Stick convention: pulling
  // back (ArrowDown) climbs, pushing forward (ArrowUp) descends, and
  // dragging the pointer above centre climbs toward it.
  pitchAxis() {
    let stick = 0;
    if (this.down('ArrowDown')) stick += 1;
    if (this.down('ArrowUp')) stick -= 1;
    if (this.pointer.active) stick += (0.5 - this.pointer.y) * 1.4;
    return clampUnit(stick);
  }

  // -1..1, positive banks right.
  bankAxis() {
    let stick = 0;
    if (this.down('ArrowRight', 'KeyD')) stick += 1;
    if (this.down('ArrowLeft', 'KeyA')) stick -= 1;
    if (this.pointer.active) stick += (this.pointer.x - 0.5) * 1.6;
    return clampUnit(stick);
  }

  // -1..1 throttle change request.
  throttleAxis() {
    let axis = 0;
    if (this.down('ShiftLeft', 'ShiftRight', 'KeyW')) axis += 1;
    if (this.down('ControlLeft', 'ControlRight', 'KeyS')) axis -= 1;
    return axis;
  }

  consumePause() {
    const was = this.pausePressed;
    this.pausePressed = false;
    return was;
  }

  consumeRestart() {
    const was = this.restartPressed;
    this.restartPressed = false;
    return was;
  }

  consumeAny() {
    const was = this.anyPressed;
    this.anyPressed = false;
    return was;
  }
}

function clampUnit(value) {
  if (value > 1) return 1;
  if (value < -1) return -1;
  return value;
}
