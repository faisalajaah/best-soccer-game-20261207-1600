// Derby Senja — keyboard and mouse, read as one snapshot per frame.
// One job: track which keys are held and where the mouse clicked.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressedKeys = new Set(); // fresh keydowns, latched until read once
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this.anyKey = false; // set on any fresh keydown, consumed by the loop
    this._onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.anyKey = true;
        const name = k === ' ' ? 'space' : k;
        this.keys.add(name);
        this.pressedKeys.add(name);
      }
    };
    this._onKeyUp = (e) => {
      const k = e.key.toLowerCase();
      this.keys.delete(k === ' ' ? 'space' : k);
    };
    this._onMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    };
    this._onMouseDown = (e) => {
      this._onMouseMove(e);
      this.mouse.down = true;
      this.mouse.clicked = true;
    };
    this._onMouseUp = () => {
      this.mouse.down = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  down(...names) {
    return names.some((n) => this.keys.has(n));
  }

  // True once per physical key press, even a tap shorter than one frame.
  pressed(...names) {
    for (const n of names) {
      if (this.pressedKeys.has(n)) {
        this.pressedKeys.delete(n);
        return true;
      }
    }
    return false;
  }

  // Latched presses are read once a frame; clear whatever the loop did not
  // ask about, so a stale tap never fires a frame later.
  clearPressed() {
    this.pressedKeys.clear();
  }

  // Movement vector from WASD or the arrow keys, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('a', 'arrowleft')) x -= 1;
    if (this.down('d', 'arrowright')) x += 1;
    if (this.down('w', 'arrowup')) y -= 1;
    if (this.down('s', 'arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  sprinting() {
    return this.down('shift');
  }

  // Edge-triggered actions: the loop clears them after each frame.
  consumeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = false;
    return c;
  }

  consumeAnyKey() {
    const k = this.anyKey;
    this.anyKey = false;
    return k;
  }
}
