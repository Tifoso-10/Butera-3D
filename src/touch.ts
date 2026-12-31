export interface TouchControls {
  enabled: boolean;
  playing: boolean;
  movement: { x: number; y: number };
  start: () => void;
  pause: () => void;
}

export function createTouchControls(
  onLook: (dx: number, dy: number) => void,
  onPause: () => void,
): TouchControls {
  const enabled = window.matchMedia('(pointer: coarse)').matches;
  const controls: TouchControls = {
    enabled,
    playing: false,
    movement: { x: 0, y: 0 },
    start: () => {},
    pause: () => {},
  };

  if (!enabled) {
    return controls;
  }

  const touchControls = document.querySelector<HTMLDivElement>('#touch-controls')!;
  const touchPause = document.querySelector<HTMLButtonElement>('#touch-pause')!;
  const joystick = document.querySelector<HTMLDivElement>('#joystick')!;
  const knob = document.querySelector<HTMLDivElement>('#joystick-knob')!;
  const canvas = document.querySelector<HTMLCanvasElement>('canvas')!;

  let joystickTouchId: number | null = null;
  let lookTouchId: number | null = null;
  let lastLookX = 0;
  let lastLookY = 0;
  const maxDistance = 40;

  function findTouch(touches: TouchList, id: number | null): Touch | null {
    for (let index = 0; index < touches.length; index += 1) {
      if (touches[index].identifier === id) {
        return touches[index];
      }
    }
    return null;
  }

  function resetJoystick() {
    controls.movement.x = 0;
    controls.movement.y = 0;
    knob.style.transform = 'translate(0px, 0px)';
  }

  function updateJoystick(touch: Touch) {
    const rect = joystick.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = touch.clientX - centerX;
    let dy = touch.clientY - centerY;
    const length = Math.hypot(dx, dy);

    if (length > maxDistance) {
      dx = (dx / length) * maxDistance;
      dy = (dy / length) * maxDistance;
    }

    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    controls.movement.x = dx / maxDistance;
    controls.movement.y = dy / maxDistance;
  }

  controls.start = () => {
    controls.playing = true;
    touchControls.classList.remove('hidden');
    touchPause.classList.remove('hidden');
  };

  controls.pause = () => {
    controls.playing = false;
    touchControls.classList.add('hidden');
    touchPause.classList.add('hidden');
    joystickTouchId = null;
    lookTouchId = null;
    resetJoystick();
  };

  touchPause.addEventListener('click', () => {
    controls.pause();
    onPause();
  });

  joystick.addEventListener('touchstart', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const touch = event.changedTouches[0];
    joystickTouchId = touch.identifier;
    updateJoystick(touch);
  }, { passive: false });

  joystick.addEventListener('touchmove', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const touch = findTouch(event.touches, joystickTouchId);
    if (touch) {
      updateJoystick(touch);
    }
  }, { passive: false });

  const endJoystick = (event: TouchEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const touch = findTouch(event.changedTouches, joystickTouchId);
    if (touch) {
      joystickTouchId = null;
      resetJoystick();
    }
  };

  joystick.addEventListener('touchend', endJoystick, { passive: false });
  joystick.addEventListener('touchcancel', endJoystick, { passive: false });

  canvas.addEventListener('touchstart', (event) => {
    if (!controls.playing) {
      return;
    }
    const touch = event.changedTouches[0];
    lookTouchId = touch.identifier;
    lastLookX = touch.clientX;
    lastLookY = touch.clientY;
    event.preventDefault();
  }, { passive: false });

  canvas.addEventListener('touchmove', (event) => {
    if (!controls.playing || lookTouchId === null) {
      return;
    }
    const touch = findTouch(event.touches, lookTouchId);
    if (!touch) {
      return;
    }
    const dx = touch.clientX - lastLookX;
    const dy = touch.clientY - lastLookY;
    lastLookX = touch.clientX;
    lastLookY = touch.clientY;
    onLook(dx, dy);
    event.preventDefault();
  }, { passive: false });

  const endLook = (event: TouchEvent) => {
    const touch = findTouch(event.changedTouches, lookTouchId);
    if (touch) {
      lookTouchId = null;
    }
  };

  canvas.addEventListener('touchend', endLook);
  canvas.addEventListener('touchcancel', endLook);

  return controls;
}
