import assert from 'node:assert/strict';
import test from 'node:test';
import { createFrameLoop } from '../../runtime/first-frame/frameLoop.ts';
import { drawingBufferSize } from '../../runtime/render/drawingBuffer.ts';

function fakeScheduler() {
  let next = 0;
  const queued = new Map();
  return {
    queued,
    request(callback) {
      queued.set(next, callback);
      return next++;
    },
    cancel(handle) {
      queued.delete(handle);
    },
    tick(timestamp) {
      const [handle, callback] = queued.entries().next().value;
      queued.delete(handle);
      callback(timestamp);
    },
  };
}

test('backing buffer rounds device pixels and keeps nonzero dimensions', () => {
  assert.deepEqual(drawingBufferSize(321, 180, 1.5), { width: 482, height: 270 });
  assert.deepEqual(drawingBufferSize(0, 0, 2), { width: 1, height: 1 });
});

test('start queues one callback and stop cancels even scheduler handle zero', () => {
  const scheduler = fakeScheduler();
  const loop = createFrameLoop(scheduler, () => assert.fail('Unexpected frame'));
  loop.start();
  loop.start();
  assert.deepEqual([...scheduler.queued.keys()], [0]);
  loop.stop();
  assert.equal(scheduler.queued.size, 0);
});

test('a frame receives the browser timestamp and can stop its own loop', () => {
  const scheduler = fakeScheduler();
  const timestamps = [];
  const loop = createFrameLoop(scheduler, timestamp => {
    timestamps.push(timestamp);
    if (timestamps.length === 2) loop.stop();
  });
  loop.start();
  scheduler.tick(16);
  assert.equal(scheduler.queued.size, 1);
  scheduler.tick(32);
  assert.deepEqual(timestamps, [16, 32]);
  assert.equal(scheduler.queued.size, 0);
});

test('a thrown render error clears the loop and allows restart', () => {
  const scheduler = fakeScheduler();
  const loop = createFrameLoop(scheduler, () => { throw new Error('render'); });
  loop.start();
  assert.throws(() => scheduler.tick(16), /render/);
  assert.equal(scheduler.queued.size, 0);
  loop.start();
  assert.equal(scheduler.queued.size, 1);
});
