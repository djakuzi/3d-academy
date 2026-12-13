import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeProgress, changeProgress, isApplied, progressStorageKey, encodeCourseProgress, decodeCourseProgress } from '../src/core/progress.ts';

const ids = new Set(['a', 'b']);
test('invalid or corrupted local storage is ignored', () => {
  for (const raw of [null, '{', '[]', 'null', '5']) assert.deepEqual(decodeProgress(raw, ids), {});
});
test('unknown IDs and invalid values are discarded', () => {
  assert.deepEqual(decodeProgress('{"a":"studied","b":"invalid","future":"mastered"}', ids), {a:'studied'});
});
test('planned lessons cannot be marked', () => {
  const previous = {a:'studied'};
  assert.equal(changeProgress(previous, 'future', 'mastered', ids), previous);
});
test('progress can be updated and reset without mutation', () => {
  const previous = {a:'studied'};
  const next = changeProgress(previous, 'a', 'applied', ids);
  assert.deepEqual(previous, {a:'studied'});
  assert.deepEqual(next, {a:'applied'});
  assert.deepEqual(changeProgress(next, 'a', null, ids), {});
});
test('reading and practice are not equivalent to applied', () => {
  assert.equal(isApplied('studied'), false);
  assert.equal(isApplied('practiced'), false);
  assert.equal(isApplied('applied'), true);
  assert.equal(isApplied('mastered'), true);
});

test('v2 progress validates course identity, schema and individual milestones',()=>{
 assert.equal(progressStorageKey('babylon'),'3d-academy:progress:v2:babylon');
 assert.throws(()=>progressStorageKey('../other'),/Invalid progress course ID/);
 const raw=encodeCourseProgress('babylon',{a:'studied',b:'invalid',future:'mastered'});
 assert.deepEqual(decodeCourseProgress(raw,'babylon',ids),{a:'studied'});
 assert.throws(()=>decodeCourseProgress(raw,'other',ids),/Invalid progress envelope/);
 for(const bad of ['{','null','[]','{"schemaVersion":3,"courseId":"babylon","lessons":{}}'])assert.throws(()=>decodeCourseProgress(bad,'babylon',ids));
});
