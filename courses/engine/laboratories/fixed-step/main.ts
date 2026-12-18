import { compareSchedule } from './model.js';

const form = document.querySelector('form')!;
const rate = document.querySelector<HTMLSelectElement>('#rate')!;
const stalled = document.querySelector<HTMLInputElement>('#stalled')!;
const first = document.querySelector<HTMLOutputElement>('#fixed')!;
const variable = document.querySelector<HTMLOutputElement>('#variable')!;
const state = document.querySelector<HTMLOutputElement>('#state')!;
const decimal = new Intl.NumberFormat('ru', { maximumFractionDigits: 3 });

function show() {
  const result = compareSchedule(Number(rate.value), stalled.checked);
  first.value = decimal.format(result.fixedDistance);
  variable.value = decimal.format(result.variableDistance);
  state.value = `${result.fixedUpdates} шагов; пропущено ${decimal.format(result.discardedSeconds)} с.`;
}

form.addEventListener('change', show);
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('reset', () => queueMicrotask(show));
show();
