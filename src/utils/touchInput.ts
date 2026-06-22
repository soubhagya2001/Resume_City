type TouchActionCallback = () => void;

export interface TouchInputState {
  moveX: number;
  moveY: number;
  jumpPressed: boolean;
}

const state: TouchInputState = {
  moveX: 0,
  moveY: 0,
  jumpPressed: false,
};

let viewCallback: TouchActionCallback | null = null;
let rideCallback: TouchActionCallback | null = null;

export function getTouchInput(): TouchInputState {
  return state;
}

export function setTouchMove(x: number, y: number) {
  state.moveX = x;
  state.moveY = y;
}

export function setTouchJump(pressed: boolean) {
  state.jumpPressed = pressed;
}

export function onTouchView(fn: TouchActionCallback) {
  viewCallback = fn;
  return () => { viewCallback = null; };
}

export function onTouchRide(fn: TouchActionCallback) {
  rideCallback = fn;
  return () => { rideCallback = null; };
}

export function triggerView() {
  viewCallback?.();
}

export function triggerRide() {
  rideCallback?.();
}
