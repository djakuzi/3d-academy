import { createFrameLoop } from '../../runtime/first-frame/frameLoop.js';
import { createTriangleRenderer } from '../../runtime/first-frame/triangle.js';

const canvas = document.querySelector('canvas')!;
const start = document.querySelector<HTMLButtonElement>('#start')!;
const pause = document.querySelector<HTMLButtonElement>('#pause')!;
const release = document.querySelector<HTMLButtonElement>('#dispose')!;
const status = document.querySelector<HTMLOutputElement>('#status')!;
const frames = document.querySelector<HTMLOutputElement>('#frames')!;

let renderer: ReturnType<typeof createTriangleRenderer> | undefined;
let count = 0;
const loop = createFrameLoop({
  request: callback => window.requestAnimationFrame(callback),
  cancel: handle => window.cancelAnimationFrame(handle),
}, () => {
  renderer?.draw(window.devicePixelRatio);
  frames.value = `Кадров ${++count}`;
});

function dispose(message: string) {
  loop.stop();
  renderer?.dispose();
  renderer = undefined;
  start.disabled = false;
  pause.disabled = true;
  release.disabled = true;
  status.value = message;
}

start.addEventListener('click', () => {
  try {
    if (!renderer) {
      renderer = createTriangleRenderer(canvas);
      count = 0;
    }
    loop.start();
    start.disabled = true;
    pause.disabled = false;
    release.disabled = false;
    status.value = 'Отрисовка запущена.';
  } catch (error) {
    dispose(error instanceof Error ? error.message : 'Ошибка запуска.');
  }
});

pause.addEventListener('click', () => {
  loop.stop();
  start.disabled = false;
  pause.disabled = true;
  status.value = 'Отрисовка приостановлена.';
});

release.addEventListener('click', () => dispose('Ресурсы освобождены.'));
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  dispose('Контекст WebGL потерян. Ожидается восстановление браузером.');
  start.disabled = true;
});
canvas.addEventListener('webglcontextrestored', () => {
  start.disabled = false;
  status.value = 'Контекст восстановлен. Запустите отрисовку снова.';
});
window.addEventListener('pagehide', () => dispose('Ресурсы освобождены.'));
