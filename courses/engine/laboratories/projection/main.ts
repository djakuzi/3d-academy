import { orthographic, perspective, transform } from '../../runtime/math/mat4.js';

const form = document.querySelector('form')!;
const projection = document.querySelector<HTMLSelectElement>('#projection')!;
const distance = document.querySelector<HTMLInputElement>('#distance')!;
const verticalFov = document.querySelector<HTMLInputElement>('#fov')!;
const aspect = document.querySelector<HTMLSelectElement>('#aspect')!;
const svg = document.querySelector('svg')!;
const edges = document.querySelector<SVGRectElement>('#edges')!;
const ndc = document.querySelector<HTMLOutputElement>('#ndc')!;
const decimal = new Intl.NumberFormat('ru', { maximumFractionDigits: 3 });

function show() {
  const scale = Number(aspect.value);
  verticalFov.disabled = projection.value === 'orthographic';
  if (!form.checkValidity()) {
    ndc.value = 'Введите допустимые значения расстояния и FOV.';
    return;
  }
  const depth = Number(distance.value);
  const fov = Number(verticalFov.value);
  const matrix = verticalFov.disabled
    ? orthographic(4, scale, 1, 12)
    : perspective(fov * Math.PI / 180, scale, 1, 12);

  const [clipX, clipY, clipZ, w] = transform(matrix, [0.5, 0.5, -depth, 1]);
  const [x, y, z] = [clipX / w, clipY / w, clipZ / w] as const;
  const height = 200;
  const width = scale * height;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  edges.setAttribute('x', String((1 - x) * width / 2));
  edges.setAttribute('y', String((1 - y) * height / 2));
  edges.setAttribute('width', String(x * width));
  edges.setAttribute('height', String(y * height));

  ndc.value = `Верхний правый угол NDC (${decimal.format(x)}; ${decimal.format(y)}; ${decimal.format(z)}). w = ${decimal.format(w)}.`;
}

form.addEventListener('input', show);
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('reset', () => queueMicrotask(show));
show();
