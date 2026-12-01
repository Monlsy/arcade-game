// Keyboard and mouse: arrows or A/D steer, Space or mouse hold fires, the mouse
// also steers the ship toward its x, P pauses, Enter confirms, R restarts.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    left: false,
    right: false,
    up: false,
    down: false,
    fire: false,
    mouseX: null,
    mouseDown: false,
    pressed: new Set(),
  };

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  function onKeyDown(e) {
    const k = keyName(e);
    if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
    if (!keys.has(k)) state.pressed.add(k);
    keys.add(k);
    sync();
  }

  function onKeyUp(e) {
    keys.delete(keyName(e));
    sync();
  }

  function sync() {
    state.left = keys.has('arrowleft') || keys.has('a');
    state.right = keys.has('arrowright') || keys.has('d');
    state.up = keys.has('arrowup') || keys.has('w');
    state.down = keys.has('arrowdown') || keys.has('s');
    state.fire = keys.has(' ') || state.mouseDown;
  }

  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((e.clientX - rect.left) / rect.width) * 1280;
  }

  function onMouseDown(e) {
    if (e.button === 0) {
      state.mouseDown = true;
      onMouseMove(e);
      sync();
    }
  }

  function onMouseUp(e) {
    if (e.button === 0) {
      state.mouseDown = false;
      sync();
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    state,
    /** True once for the frame the key went down; call once per frame per action. */
    actionPressed(action) {
      const map = {
        [ACTION_CONFIRM]: ['enter'],
        [ACTION_PAUSE]: ['p', 'escape'],
        [ACTION_RESTART]: ['r'],
      };
      const hit = (map[action] ?? []).some((k) => state.pressed.has(k));
      return hit;
    },
    /** Clear the just-pressed set at the end of each frame. */
    endFrame() {
      state.pressed.clear();
    },
  };
}
