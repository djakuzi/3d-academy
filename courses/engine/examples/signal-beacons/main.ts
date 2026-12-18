import { mountSignalBeacons } from './mount.js';

const region = document.querySelector<HTMLElement>('#controls')!;
const canvas = document.querySelector('canvas')!;
const status = document.querySelector<HTMLOutputElement>('#status')!;
const reset = document.querySelector<HTMLButtonElement>('#reset')!;
const buttons = {
  left: document.querySelector<HTMLButtonElement>('#left')!,
  right: document.querySelector<HTMLButtonElement>('#right')!,
  forward: document.querySelector<HTMLButtonElement>('#forward')!,
  back: document.querySelector<HTMLButtonElement>('#back')!,
};

mountSignalBeacons({ region, canvas, status, reset, buttons });
