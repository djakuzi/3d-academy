export type Direction = 'left' | 'right' | 'forward' | 'back';

const keys = new Map<string, Direction>([
  ['ArrowLeft', 'left'], ['ArrowRight', 'right'], ['ArrowUp', 'forward'], ['ArrowDown', 'back'],
  ['KeyA', 'left'], ['KeyD', 'right'], ['KeyW', 'forward'], ['KeyS', 'back'],
]);

export type ActionSnapshot = { x: number; z: number; sources: number };

export function bindActions(region: HTMLElement, buttons: Record<Direction, HTMLButtonElement>, onChange?: (snapshot: ActionSnapshot) => void) {
  const pressed = new Map<string, Direction>();
  const listeners = new AbortController();
  const options = { signal: listeners.signal };

  function read() {
    const current = new Set(pressed.values());
    return {
      x: Number(current.has('right')) - Number(current.has('left')),
      z: Number(current.has('back')) - Number(current.has('forward')),
    };
  }

  function publish() {
    onChange?.({ ...read(), sources: pressed.size });
  }

  function press(key: string, direction: Direction) {
    if (pressed.get(key) === direction) return;
    pressed.set(key, direction);
    publish();
  }

  function release(key: string) {
    if (pressed.delete(key)) publish();
  }

  function clear() {
    if (!pressed.size) return;
    pressed.clear();
    publish();
  }

  region.addEventListener('keydown', event => {
    const direction = keys.get(event.code);
    if (!direction || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    press(event.code, direction);
  }, options);

  window.addEventListener('keyup', event => release(event.code), options);
  region.addEventListener('focusout', event => {
    if (!(event.relatedTarget instanceof Node) || !region.contains(event.relatedTarget)) clear();
  }, options);
  window.addEventListener('blur', clear, options);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clear();
  }, options);

  for (const direction of Object.keys(buttons) as Direction[]) {
    const button = buttons[direction];
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      button.setPointerCapture(event.pointerId);
      press('pointer:' + event.pointerId, direction);
    }, options);
    for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      button.addEventListener(eventName, event => release('pointer:' + event.pointerId), options);
    }
    button.addEventListener('keydown', event => {
      if (event.code !== 'Space' && event.code !== 'Enter') return;
      event.preventDefault();
      press(event.code, direction);
    }, options);
  }

  return {
    read,
    dispose() {
      pressed.clear();
      listeners.abort();
    },
  };
}
