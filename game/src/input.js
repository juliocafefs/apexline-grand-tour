// Input for APEXLINE: keyboard (arrows / WASD, Space nitro, Shift drift,
// P pause, M mute, Enter confirm) plus on-screen touch buttons the renderer
// draws on touch devices. Everything funnels into one plain state object the
// game reads each step, so menus and driving share the same source.

export function createInput() {
  const keys = new Set();
  const touch = { left: false, right: false, gas: false, brake: false, nitro: false };
  const state = {
    keys, touch,
    pressed: new Set(),   // keys that went down this frame (for menus)
    isTouch: false,
  };

  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) state.pressed.add(e.code);
    keys.add(e.code);
  };
  const up = (e) => keys.delete(e.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => keys.clear());
  window.addEventListener('touchstart', () => { state.isTouch = true; }, { passive: true, once: true });

  // Driving input merged from keyboard and touch.
  state.drive = () => {
    let throttle = 0;
    let steer = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW') || touch.gas) throttle += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS') || touch.brake) throttle -= 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA') || touch.left) steer -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD') || touch.right) steer += 1;
    return {
      throttle,
      steer,
      nitro: keys.has('Space') || touch.nitro,
      drift: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    };
  };

  // Menu helpers: was a confirm / direction pressed since the last frame?
  state.consumePresses = () => {
    const out = new Set(state.pressed);
    state.pressed.clear();
    return out;
  };
  return state;
}

// Hit-test helper for the renderer's touch buttons: buttons are rectangles
// in view coordinates, registered each frame they are drawn.
export function bindTouchButtons(canvas, input, getButtons) {
  const active = new Map(); // pointerId -> button id
  const setFlag = (id, on) => {
    if (id in input.touch) input.touch[id] = on;
  };
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    const scale = Math.min(r.width / 1280, r.height / 800);
    return {
      x: (e.clientX - r.left - (r.width - 1280 * scale) / 2) / scale,
      y: (e.clientY - r.top - (r.height - 800 * scale) / 2) / scale,
    };
  };
  canvas.addEventListener('pointerdown', (e) => {
    input.isTouch = input.isTouch || e.pointerType === 'touch';
    const p = pos(e);
    for (const b of getButtons()) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        active.set(e.pointerId, b.id);
        setFlag(b.id, true);
      }
    }
  });
  const release = (e) => {
    const id = active.get(e.pointerId);
    if (id) setFlag(id, false);
    active.delete(e.pointerId);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
}
