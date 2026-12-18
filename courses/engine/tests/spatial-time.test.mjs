import assert from 'node:assert/strict';
import test from 'node:test';

const buildRoot = new URL(process.env.ENGINE_BUILD_URL);
const { createFixedStep } = await import(new URL('runtime/time/fixedStep.js', buildRoot));
const vector = await import(new URL('runtime/math/vec3.js', buildRoot));
const matrix = await import(new URL('runtime/math/mat4.js', buildRoot));
const { SceneNode } = await import(new URL('runtime/scene/scene.js', buildRoot));

function close(actual, expected) {
  assert.equal(actual.length, expected.length);
  for (let index = 0; index < actual.length; index++) {
    assert.ok(Math.abs(actual[index] - expected[index]) < 1e-5, JSON.stringify({ actual, expected }));
  }
}

test('simulated distance agrees across render schedules', () => {
  for (const refreshRate of [30, 60, 120]) {
    let count = 0;
    let distance = 0;
    const physics = createFixedStep({ stepSeconds: 1 / 60, maxUpdates: 5 }, seconds => {
      count++;
      distance += 3 * seconds;
    });
    let result;
    for (let frame = 0; frame <= refreshRate; frame++) {
      result = physics.advance(frame * 1000 / refreshRate);
    }
    assert.equal(count, 60);
    close([distance, result.remainderSeconds, result.discardedSeconds], [3, 0, 0]);
  }
});

test('one stalled frame obeys the update budget and reset clears the clock', () => {
  const physics = createFixedStep({ stepSeconds: 0.02, maxUpdates: 3 }, () => {});
  assert.equal(physics.advance(0).updates, 0);
  const after = physics.advance(1005);
  assert.equal(after.updates, 3);
  close([after.remainderSeconds, after.discardedSeconds], [0.005, 0.94]);
  physics.reset();
  assert.deepEqual(physics.advance(3100), { updates: 0, remainderSeconds: 0, discardedSeconds: 0 });
  assert.throws(() => physics.advance(3099), RangeError);
});

test('vector operations preserve expected orientation and zero normalization', () => {
  close(vector.normalize([3, 0, 4]), [0.6, 0, 0.8]);
  close(vector.normalize([0, 0, 0]), [0, 0, 0]);
  close(vector.cross([1, 0, 0], [0, 1, 0]), [0, 0, 1]);
  assert.equal(vector.dot([1, 0, 0], [0, 1, 0]), 0);
});

test('translation affects points and leaves directions unchanged', () => {
  const offset = matrix.translation([3, 5, 7]);
  close(matrix.transform(offset, [1, 2, 3, 1]), [4, 7, 10, 1]);
  close(matrix.transform(offset, [1, 2, 3, 0]), [1, 2, 3, 0]);
});

test('transform order maps a scaled point through rotation and translation', () => {
  const translate = matrix.translation([2, 0, 0]);
  const rotate = matrix.rotationY(Math.PI / 2);
  const scale = matrix.scaling([2, 1, 1]);
  close(matrix.transform(matrix.multiply(translate, matrix.multiply(rotate, scale)), [1, 0, 0, 1]), [2, 0, -2, 1]);
  close(matrix.transform(matrix.multiply(rotate, translate), [1, 0, 0, 1]), [0, 0, -3, 1]);
});

test('view maps eye to origin and rejects collinear look direction and up', () => {
  const view = matrix.lookAt([2, 3, 4], [2, 3, 0], [0, 1, 0]);
  close(matrix.transform(view, [2, 3, 4, 1]), [0, 0, 0, 1]);
  close(matrix.transform(view, [2, 3, 0, 1]), [0, 0, -4, 1]);
  assert.throws(() => matrix.lookAt([0, 0, 0], [0, 1, 0], [0, 1, 0]), RangeError);
});

test('perspective divides by distance and maps near and far to -1 and +1', () => {
  const p = matrix.perspective(Math.PI / 2, 1, 1, 9);
  const ndc = point => {
    const [x, y, z, w] = matrix.transform(p, point);
    return [x / w, y / w, z / w];
  };
  close(ndc([0, 0, -1, 1]), [0, 0, -1]);
  close(ndc([0, 0, -9, 1]), [0, 0, 1]);
  close([ndc([1, 0, -2, 1])[0], ndc([1, 0, -4, 1])[0]], [0.5, 0.25]);
});

test('orthographic x is independent of depth and aspect scales horizontal range', () => {
  const p = matrix.orthographic(4, 2, 1, 9);
  close(matrix.transform(p, [4, 2, -1, 1]), [1, 1, -1, 1]);
  close(matrix.transform(p, [4, 2, -9, 1]), [1, 1, 1, 1]);
});

test('scene composes a child world transform, rejects cycles and supports detach', () => {
  const root = new SceneNode();
  const pivot = new SceneNode();
  const mesh = new SceneNode('cube');
  pivot.transform.yaw = Math.PI / 2;
  mesh.transform.position = [2, 0, 0];
  root.attach(pivot);
  pivot.attach(mesh);
  const [entry] = root.snapshot();
  assert.equal(entry.content, 'cube');
  close(matrix.transform(entry.world, [0, 0, 0, 1]), [0, 0, -2, 1]);
  assert.throws(() => mesh.attach(root), /цикл/);
  root.attach(mesh);
  close(matrix.transform(root.snapshot()[0].world, [0, 0, 0, 1]), [2, 0, 0, 1]);
  mesh.detach();
  assert.deepEqual(root.snapshot(), []);
});

const { activationRadius, beaconLocations, startGame, updateGame } = await import(
  new URL('examples/signal-beacons/game.js', buildRoot)
);

test('drone moves at the same speed on a diagonal and is bounded by the field', () => {
  const state = startGame();
  updateGame(state, { x: 1, z: 1 }, 1);
  close([vector.length(state.position)], [3]);
  updateGame(state, { x: 1, z: 1 }, 15);
  close(state.position, [4.5, 0, 4.5]);
});

test('each beacon activates once strictly inside the radius and reset clears progress', () => {
  const state = startGame();
  const [x, , z] = beaconLocations[0];
  const idle = { x: 0, z: 0 };
  state.position = [x + activationRadius, 0, z];
  updateGame(state, idle, 0);
  assert.deepEqual(state.activated, [false, false, false]);
  state.position = [x + activationRadius / 2, 0, z];
  updateGame(state, idle, 0);
  assert.deepEqual(state.activated, [true, false, false]);
  updateGame(state, idle, 0);
  assert.deepEqual(state.activated, [true, false, false]);
  assert.deepEqual(startGame().activated, [false, false, false]);
});

const { compareSchedule } = await import(new URL('laboratories/fixed-step/model.js', buildRoot));

test('laboratory uses actual simulation and reports discarded time', () => {
  for (const rate of [30, 60, 120]) {
    const steady = compareSchedule(rate, false);
    assert.equal(steady.fixedUpdates, 60);
    close([steady.fixedDistance, steady.variableDistance], [3, 3]);
    const stalled = compareSchedule(rate, true);
    assert.ok(stalled.fixedUpdates < 60 && stalled.discardedSeconds > 0);
    close([stalled.fixedDistance + 3 * stalled.discardedSeconds], [3]);
    close([stalled.variableDistance], [3]);
  }
});

const { initialProjection, projectSquare } = await import(new URL('laboratories/projection/model.js', buildRoot));
const { childPosition } = await import(new URL('laboratories/hierarchy/model.js', buildRoot));

test('projection experiment shares the same numerical corner for both viewers', () => {
  const closeSquare = projectSquare(initialProjection);
  const farSquare = projectSquare({ ...initialProjection, depth: 8 });
  close([closeSquare.x, closeSquare.y, closeSquare.w], [0.125, 0.125, 4]);
  close([farSquare.x, farSquare.y, farSquare.w], [0.0625, 0.0625, 8]);
  const wide = projectSquare({ ...initialProjection, mode: 'orthographic', aspect: 2, depth: 8 });
  close([wide.x, wide.y, wide.w], [0.125, 0.25, 1]);
});

test('hierarchy experiment maps a child marker to analytical world positions', () => {
  close(childPosition(90, 2), [2, 0, -2, 1]);
  close(childPosition(-90, 2), [2, 0, 2, 1]);
  close(childPosition(180, 0), [2, 0, 0, 1]);
});
