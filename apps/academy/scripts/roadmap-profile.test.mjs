import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
test('roadmap descriptors cover every canonical level and match established project names',()=>{
 const {levels}=JSON.parse(read('../../../courses/babylon/curriculum/levels.json'));
 const profile=JSON.parse(read('../../../courses/babylon/roadmap-profile.json'));
 const architecture=read('../../../docs/education/curriculum/index.md');
 assert.deepEqual(Object.keys(profile),levels.map(level=>level.id));
 for(const level of levels){
  const detail=profile[level.id];
  for(const key of ['project','entry','result'])assert.ok(typeof detail[key]==='string'&&detail[key].trim(),level.id+' '+key);
  assert.ok(Array.isArray(detail.skills)&&detail.skills.length>=3&&detail.skills.every(skill=>typeof skill==='string'&&skill.trim()));
  const row=architecture.split('\n').find(line=>line.startsWith('| '+level.title+' |'));
  assert.ok(row,level.id);
  assert.equal(row.split('|').at(-2).trim(),detail.project,level.id+' project name');
 }
});
