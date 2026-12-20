import { length, normalize, subtract, type Vec3 } from '../../runtime/math/vec3.js';

export const beaconLocations: readonly Vec3[] = [[-3, 0, -2.6], [3.1, 0, -2], [2.4, 0, 2.8]];
export const activationRadius = 0.75;
const speed = 3;

export interface GameState {
  position: Vec3;
  activated: boolean[];
}

export function startGame(): GameState {
  return { position: [0, 0, 0], activated: beaconLocations.map(() => false) };
}

function clampToField(value: number) {
  return Math.max(-4.5, Math.min(4.5, value));
}

export function updateGame(state: GameState, input: { x: number; z: number }, seconds: number) {
  const [dx, , dz] = normalize([input.x, 0, input.z]);
  const [x, , z] = state.position;
  state.position = [clampToField(x + dx * speed * seconds), 0, clampToField(z + dz * speed * seconds)];
  for (const [index, beacon] of beaconLocations.entries()) {
    if (length(subtract(state.position, beacon)) < activationRadius) state.activated[index] = true;
  }
}
