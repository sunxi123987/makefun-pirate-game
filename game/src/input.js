// Keyboard and mouse: helm, sails, guns, docking and the trade panel.
// The game reads this state once per fixed tick, never inside event handlers.
export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 640,
    mouseY: 300,
    mouseDown: false,
    clicked: false, // consumed by the main loop each tick
    wheelDelta: 0,
  };

  const code = (e) => e.code;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    input.keys.add(code(e));
  });
  window.addEventListener('keyup', (e) => input.keys.delete(code(e)));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouseDown = true;
    input.clicked = true;
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheelDelta += e.deltaY > 0 ? 1 : -1;
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}

// Held-key helpers, read once per tick by the game.
export function helmOf(input) {
  const left = input.keys.has('ArrowLeft') || input.keys.has('KeyA');
  const right = input.keys.has('ArrowRight') || input.keys.has('KeyD');
  return (right ? 1 : 0) - (left ? 1 : 0);
}

export function sailDeltaOf(input) {
  const up = input.keys.has('ArrowUp') || input.keys.has('KeyW');
  const down = input.keys.has('ArrowDown') || input.keys.has('KeyS');
  return (up ? 1 : 0) - (down ? 1 : 0);
}

// Edge-triggered keys: true once per press, consumed by the caller.
export function pressed(input, ...codes) {
  for (const c of codes) {
    if (input.keys.has(c)) {
      input.keys.delete(c);
      return true;
    }
  }
  return false;
}
