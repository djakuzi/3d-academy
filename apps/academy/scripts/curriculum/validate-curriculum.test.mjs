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
 const engine="import HierarchyLab from '@site/src/generated/engine-runtime/demonstrations/HierarchyLab';";
 assert.deepEqual(validateLessonImports(engine,'engine'),[]);
 assert.equal(validateLessonImports(engine).length,1);
 assert.equal(validateLessonImports(valid,'engine').length,1);
 assert.equal(validateLessonImports(engine.replace('demonstrations/HierarchyLab','runtime/math/mat4'),'engine').length,1);
});

test('Babylon Beginner final review reaches every published lesson through prerequisites',()=>{
 const r=load(),lessons=r.modules.flatMap(m=>m.lessons),byId=new Map(lessons.map(l=>[l.id,l]));
 const visited=new Set();
 function visit(id){
  if(visited.has(id))return;
  const lesson=byId.get(id);assert.ok(lesson,id);visited.add(id);
  for(const prerequisite of lesson.prerequisites)visit(prerequisite);
 }
 visit('beginner-final-project-review');
 assert.deepEqual(lessons.filter(l=>l.status==='ready'&&!visited.has(l.id)).map(l=>l.id),[]);
});
test('Beginner competency profile describes evidence for each existing module',()=>{
 const profile=readFileSync(new URL('../../../../docs/courses/babylon/levels/beginner.md',import.meta.url),'utf8');
 const rows=profile.split('\n').filter(line=>line.startsWith('| `'));
 const ids=rows.map(line=>line.split('|')[1].trim().slice(1,-1));
 assert.deepEqual(ids,load().modules.map(m=>m.id));
 assert.ok(rows.every(row=>row.split('|').slice(2,4).every(cell=>cell.trim().length>0)));
});
