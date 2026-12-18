import { transform } from '../../runtime/math/mat4.js';
import { SceneNode } from '../../runtime/scene/scene.js';

const root = new SceneNode<string>();
const pivot = new SceneNode<string>();
const child = new SceneNode('child');
root.attach(pivot);
pivot.attach(child);
pivot.transform.position = [2, 0, 0];

const form = document.querySelector('form')!;
const angle = document.querySelector<HTMLInputElement>('#angle')!;
const offset = document.querySelector<HTMLInputElement>('#offset')!;
const marker = document.querySelector<SVGCircleElement>('#child')!;
const connection = document.querySelector<SVGLineElement>('#connection')!;
const value = document.querySelector<HTMLOutputElement>('#result')!;
const formatter = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 });

function show() {
  const local = Number(offset.value);
  const degrees = Number(angle.value);
  pivot.transform.yaw = degrees * Math.PI / 180;
  child.transform.position = [local, 0, 0];

  for (const { world } of root.snapshot()) {
    const [x, , z] = transform(world, [0, 0, 0, 1]);
    marker.setAttribute('cx', String(x));
    marker.setAttribute('cy', String(z));
    connection.setAttribute('x2', String(x));
    connection.setAttribute('y2', String(z));
    value.value = `Поворот ${degrees}°. Локально (${local}; 0; 0). В мире (${formatter.format(x)}; 0; ${formatter.format(z)}).`;
  }
}

form.addEventListener('input', show);
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('reset', () => queueMicrotask(show));
show();
