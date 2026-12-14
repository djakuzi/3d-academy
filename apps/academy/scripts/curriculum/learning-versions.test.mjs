import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkLearningVersions,learningVersions,validateLearningVersions} from './learning-versions.mjs';
const read=path=>JSON.parse(readFileSync(new URL('../../../../'+path,import.meta.url),'utf8'));
test('all learning projects match explicit exact target and locks',()=>{
 assert.equal(checkLearningVersions().babylon,learningVersions.babylon);
});
test('drift in manifests, lock roots, resolved versions and duplicate core copies fails closed',()=>{
 for(const [path,mutate] of [
  ['apps/academy/package.json',x=>x.dependencies['@babylonjs/core']='^'+learningVersions.babylon],
  ['courses/babylon/examples/first-scene/package-lock.json',x=>x.packages[''].dependencies['@babylonjs/core']='9.0.0'],
  ['courses/babylon/examples/lunar-outpost/package-lock.json',x=>x.packages['node_modules/@babylonjs/core'].version='9.0.0'],
  ['apps/academy/package-lock.json',x=>x.packages['node_modules/other/node_modules/@babylonjs/core']={version:'9.0.0'}],
  ['courses/babylon/examples/first-scene/package.json',x=>x.devDependencies.typescript='5.0.0'],
  ['courses/babylon/examples/lunar-outpost/package.json',x=>x.devDependencies.vite='7.0.0'],
 ]){
  assert.throws(()=>validateLearningVersions(learningVersions,file=>{const data=read(file);if(file===path)mutate(data);return data;}),/manifest|lock root|resolved|version/);
 }
});
test('version history cannot silently claim a duplicate release or nonexact target',()=>{
 for(const policy of [
  {...learningVersions,babylon:'^'+learningVersions.babylon},
  {...learningVersions,history:[...learningVersions.history,...learningVersions.history]},
  {...learningVersions,history:[]},
 ])assert.throws(()=>validateLearningVersions(policy,read));
});

test('browser verification reads the course-owned learning version policy',async()=>{
 const {readFileSync,readdirSync}=await import('node:fs');
 const {createRequire}=await import('node:module');
 const dir=new URL('../../tests/',import.meta.url);
 const policy=new URL('../../../../courses/babylon/learning-versions.json',import.meta.url);
 const expected=JSON.parse(readFileSync(policy,'utf8'));
 let consumers=0;
 for(const name of readdirSync(dir).filter(name=>name.endsWith('.cjs'))){
  const file=new URL(name,dir),source=readFileSync(file,'utf8');
  for(const match of source.matchAll(/require\(['"]([^'"]*learning-versions\.json)['"]\)/g)){
   consumers++;
   assert.equal(new URL(match[1],file).href,policy.href,name+' must read the canonical policy');
   assert.deepEqual(createRequire(file)(match[1]),expected);
  }
 }
 assert.ok(consumers>=4,'Missing browser version consumers');
});
