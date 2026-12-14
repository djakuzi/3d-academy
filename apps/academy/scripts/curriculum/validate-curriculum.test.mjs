import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateCurriculum, validateLessonImports } from './validate-curriculum.mjs';

const load = () => JSON.parse(readFileSync(new URL('../../../../courses/babylon/curriculum/beginner/registry.json', import.meta.url), 'utf8'));
test('real registry is valid', () => assert.deepEqual(validateCurriculum(load()), []));
test('duplicate ID is rejected', () => {
  const r = load(); r.modules[0].lessons[1].id = r.modules[0].lessons[0].id;
  assert.ok(validateCurriculum(r).some(x => x.includes('duplicate ID')));
});
test('forward dependency is rejected', () => {
  const r = load(); r.modules[0].lessons[0].prerequisites = [r.modules[0].lessons[1].id];
  assert.ok(validateCurriculum(r).some(x => x.includes('prerequisite')));
});
test('missing outcomes are rejected', () => {
  const r = load(); r.modules[0].lessons[0].outcomes = [];
  assert.ok(validateCurriculum(r).some(x => x.includes('outcomes')));
});
test('self dependency is rejected', () => {
  const r = load(); r.modules[0].lessons[0].prerequisites = [r.modules[0].lessons[0].id];
  assert.ok(validateCurriculum(r).some(x => x.includes('prerequisite')));
});

test('MDX runtime imports resolve to the course projection, not removed adapters',()=>{
 const valid="import TransformLab from '@site/src/generated/babylon-runtime/demonstrations/transform/TransformLab';";
 assert.deepEqual(validateLessonImports(valid),[]);
 const old="import TransformLab from '@site/src/demonstrations/transform/TransformLab';";
 assert.deepEqual(validateLessonImports(old),['Retired source import: @site/src/demonstrations/transform/TransformLab']);
 assert.deepEqual(validateLessonImports(valid.replace('/TransformLab', '/Missing')),['Unknown course component: @site/src/generated/babylon-runtime/demonstrations/transform/Missing']);
 assert.deepEqual(validateLessonImports(['```ts',old,'```'].join('\n')),[]);
});
