import { createFrameLoop } from '../../runtime/first-frame/frameLoop.js';
import { bindActions, type Direction } from '../../runtime/input/actions.js';
import { lookAt, multiply, perspective } from '../../runtime/math/mat4.js';
import { cube, plane, pyramid } from '../../runtime/render/geometry.js';
import { createMeshRenderer, type RenderMesh } from '../../runtime/render/meshRenderer.js';
import { SceneNode } from '../../runtime/scene/scene.js';
import { createFixedStep } from '../../runtime/time/fixedStep.js';
import { beaconLocations, startGame, updateGame } from './game.js';

interface SignalBeaconsControls {
  region: HTMLElement;
  canvas: HTMLCanvasElement;
  status: HTMLOutputElement;
  reset: HTMLButtonElement;
  buttons: Record<Direction, HTMLButtonElement>;
}

export function mountSignalBeacons({ region, canvas, status, reset, buttons }: SignalBeaconsControls) {
  const scene = new SceneNode<RenderMesh>();
  const ground = new SceneNode<RenderMesh>({ geometry: plane, color: [0.2, 0.31, 0.41] });
  ground.transform.scale = [10, 1, 10];
  scene.attach(ground);

  const drone = new SceneNode<RenderMesh>({ geometry: cube, color: [0.25, 0.82, 0.92] });
  drone.transform.scale = [0.68, 0.36, 0.68];
  scene.attach(drone);
  const beacons = beaconLocations.map((position) => {
    const node = new SceneNode({ geometry: pyramid, color: [0.9, 0.57, 0.19] } as RenderMesh);
    node.transform.position = position;
    scene.attach(node);
    return node;
  });

  let state = startGame();
  let renderer: ReturnType<typeof createMeshRenderer> | undefined;
  let input: ReturnType<typeof bindActions> | undefined;
  const view = lookAt([0, 9.5, 10], [0, 0, 0], [0, 1, 0]);
  const projection = (aspect: number) => multiply(
    perspective(Math.PI / 3, aspect, 0.5, 70), view,
  );

  const fixed = createFixedStep({ stepSeconds: 1 / 60, maxUpdates: 5 }, seconds => {
    if (input) updateGame(state, input.read(), seconds);
  });
  const loop = createFrameLoop({
    request: callback => window.requestAnimationFrame(callback),
    cancel: handle => window.cancelAnimationFrame(handle),
  }, timestamp => {
    try {
      fixed.advance(timestamp);
      drone.transform.position = [state.position[0], 0.24, state.position[2]];
      beacons.forEach(({ content }, index) => {
        if (content) content.color = state.activated[index] ? [0.37, 0.9, 0.53] : [0.9, 0.57, 0.19];
      });
      renderer?.draw(scene.snapshot(), projection, Math.min(window.devicePixelRatio, 2));
      const count = state.activated.filter(Boolean).length;
      const value = count === beacons.length ? 'Все маяки активированы.' : `Маяки ${count} из ${beacons.length}`;
      if (status.value !== value) status.value = value;
    } catch (error) {
      stop(error instanceof Error ? error.message : 'Ошибка отрисовки.');
    }
  });

  function stop(message: string) {
    loop.stop();
    input?.dispose();
    input = undefined;
    renderer?.dispose();
    renderer = undefined;
    fixed.reset();
    status.value = message;
    reset.disabled = true;
    for (const button of Object.values(buttons)) button.disabled = true;
  }

  function start() {
    if (renderer) return;
    try {
      renderer = createMeshRenderer(canvas);
      input = bindActions(region, buttons);
      reset.disabled = false;
      for (const button of Object.values(buttons)) button.disabled = false;
      loop.start();
    } catch (error) {
      stop(error instanceof Error ? error.message : 'Ошибка запуска.');
    }
  }

  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  reset.addEventListener('click', () => {
    state = startGame();
    fixed.reset();
  }, options);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    stop('Контекст WebGL потерян. Ожидается восстановление.');
  }, options);
  canvas.addEventListener('webglcontextrestored', start, options);
  window.addEventListener('pagehide', () => stop('Ресурсы освобождены.'), options);
  window.addEventListener('pageshow', event => {
    if (event.persisted) start();
  }, options);

  start();

  return () => {
    listeners.abort();
    stop('Ресурсы освобождены.');
  };
}
