export type Direction = 'left' | 'right' | 'forward' | 'back';

const keys = new Map<string, Direction>([
  ['ArrowLeft', 'left'], ['ArrowRight', 'right'], ['ArrowUp', 'forward'], ['ArrowDown', 'back'],
  ['KeyA', 'left'], ['KeyD', 'right'], ['KeyW', 'forward'], ['KeyS', 'back'],
]);

export function bindActions(region: HTMLElement, buttons: Record<Direction, HTMLButtonElement>) {
  const pressed = new Map<string, Direction>();
  const listeners = new AbortController();
  const options = { signal: listeners.signal };

  region.addEventListener('keydown', event => {
    const direction = keys.get(event.code);
    if (!direction || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    pressed.set(event.code, direction);
  }, options);

  window.addEventListener('keyup', event => pressed.delete(event.code), options);
  region.addEventListener('focusout', event => {
    if (!(event.relatedTarget instanceof Node) || !region.contains(event.relatedTarget)) pressed.clear();
  }, options);
  window.addEventListener('blur', () => pressed.clear(), options);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pressed.clear();
  }, options);

  for (const direction of Object.keys(buttons) as Direction[]) {
    const button = buttons[direction];
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      button.setPointerCapture(event.pointerId);
      pressed.set('pointer:' + event.pointerId, direction);
    }, options);
    for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      button.addEventListener(eventName, event => pressed.delete('pointer:' + event.pointerId), options);
    }
    button.addEventListener('keydown', event => {
      if (event.code !== 'Space' && event.code !== 'Enter') return;
      event.preventDefault();
      pressed.set(event.code, direction);
    }, options);
  }

  return {
    read() {
      const current = new Set(pressed.values());
      return {
        x: Number(current.has('right')) - Number(current.has('left')),
        z: Number(current.has('back')) - Number(current.has('forward')),
      };
    },
    dispose() {
      pressed.clear();
      listeners.abort();
    },
  };
}
