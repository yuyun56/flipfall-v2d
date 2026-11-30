// Everything the hands can do: keyboard, mouse look under pointer lock, clicks for mine and place,
// and a thumbstick plus buttons for touch screens. The game loop polls this, never the other way.

export const ACT = {
  PAUSE: 1,
  FLIP: 2,
  CONFIRM: 4,
  MUTE: 8,
  RESPAWN: 16,
};

export function createInput(canvas) {
  const keys = new Set();
  const clicks = { mine: false, place: false };
  let actions = 0;
  let dx = 0;
  let dy = 0;
  let wheel = 0;
  const slotQueue = [];
  const mouse = { x: 0, y: 0, locked: false };
  const touch = {
    active: false,
    forward: 0,
    strafe: 0,
    jump: false,
    mine: false,
    place: false,
  };
  let touchStart = null;
  let touchMove = null;

  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Escape' || event.code === 'KeyP') actions |= ACT.PAUSE;
    if (event.code === 'KeyF') actions |= ACT.FLIP;
    if (event.code === 'KeyM') actions |= ACT.MUTE;
    if (event.code === 'KeyR') actions |= ACT.RESPAWN;
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACT.CONFIRM;
    if (/^Digit[1-5]$/.test(event.code)) slotQueue.push(Number(event.code.slice(5)) - 1);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    if (!mouse.locked) return;
    dx += event.movementX || 0;
    dy += event.movementY || 0;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  }

  function onMouseDown(event) {
    if (!mouse.locked) return;
    if (event.button === 0) clicks.mine = true;
    if (event.button === 2) clicks.place = true;
  }

  function onMouseUp(event) {
    if (event.button === 0) clicks.mine = false;
    if (event.button === 2) clicks.place = false;
  }

  function onWheel(event) {
    wheel += Math.sign(event.deltaY);
  }

  function requestLock() {
    if (isTouch) return;
    if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
  }

  function onLockChange() {
    mouse.locked = document.pointerLockElement === canvas;
    if (!mouse.locked) {
      clicks.mine = false;
      clicks.place = false;
      actions |= ACT.PAUSE;
    }
  }

  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mousedown', onMouseDown);
  document.addEventListener('mouseup', onMouseUp);
  document.addEventListener('wheel', onWheel, { passive: true });
  document.addEventListener('pointerlockchange', onLockChange);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('click', () => {
    if (!mouse.locked) requestLock();
  });

  // Touch: left half is a thumbstick for walking, right half turns the view; buttons come from the
  // HUD and set flags here.
  canvas.addEventListener('touchstart', (event) => {
    touch.active = true;
    for (const t of event.changedTouches) {
      if (!touchStart && t.clientX < window.innerWidth * 0.5) {
        touchStart = { id: t.identifier, x: t.clientX, y: t.clientY, cx: t.clientX, cy: t.clientY };
      } else if (!touchMove) {
        touchMove = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
    }
    event.preventDefault();
  }, { passive: false });

  canvas.addEventListener('touchmove', (event) => {
    for (const t of event.changedTouches) {
      if (touchStart && t.identifier === touchStart.id) {
        touchStart.cx = t.clientX;
        touchStart.cy = t.clientY;
        const rx = (touchStart.cx - touchStart.x) / 48;
        const ry = (touchStart.cy - touchStart.y) / 48;
        touch.strafe = Math.max(-1, Math.min(1, rx));
        touch.forward = Math.max(-1, Math.min(1, -ry));
      } else if (touchMove && t.identifier === touchMove.id) {
        dx += (t.clientX - touchMove.x) * 1.6;
        dy += (t.clientY - touchMove.y) * 1.6;
        touchMove.x = t.clientX;
        touchMove.y = t.clientY;
      }
    }
    event.preventDefault();
  }, { passive: false });

  const endTouch = (event) => {
    for (const t of event.changedTouches) {
      if (touchStart && t.identifier === touchStart.id) {
        touchStart = null;
        touch.forward = 0;
        touch.strafe = 0;
      }
      if (touchMove && t.identifier === touchMove.id) touchMove = null;
    }
  };
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);

  return {
    isTouch,
    mouse,
    requestLock,
    takeActions() {
      const out = actions;
      actions = 0;
      return out;
    },
    takeLook() {
      const out = { dx, dy };
      dx = 0;
      dy = 0;
      return out;
    },
    takeWheel() {
      const out = wheel;
      wheel = 0;
      return out;
    },
    takeSlot() {
      return slotQueue.shift();
    },
    takeClicks() {
      const out = { mine: clicks.mine || touch.mine, place: clicks.place || touch.place };
      return out;
    },
    move() {
      let x = 0;
      let z = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) z += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) z -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (touch.active) {
        x += touch.strafe;
        z += touch.forward;
      }
      return { x, z };
    },
    jump() {
      return keys.has('Space') || touch.jump;
    },
    sprint() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    touch,
  };
}
