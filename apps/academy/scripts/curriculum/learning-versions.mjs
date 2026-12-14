import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {isWorkflowEvidence} from '../../../../scripts/platform/deployment.mjs';

const root = new URL('../../../../', import.meta.url);
const read = (path, base=root) => JSON.parse(readFileSync(new URL(path,base),'utf8'));
export const learningVersions = read('courses/babylon/learning-versions.json');
const exact = /^\d+\.\d+\.\d+$/;
export const projectPaths = ['apps/academy','courses/babylon/examples/first-scene','courses/babylon/examples/lunar-outpost'];

export function validateLearningVersions(policy, readJson) {
  assert.equal(policy.schemaVersion,1);
  for (const key of ['babylon','typescript','vite']) assert.match(policy[key],exact,key+' must be an exact stable version');
  assert.deepEqual(policy.documentation,{mode:'rolling',url:'https://doc.babylonjs.com/'});
  assert.ok(Array.isArray(policy.history)&&policy.history.length,'Missing verified version history');
  const releases=new Set();
  for (const entry of policy.history) {
    assert.match(entry.babylon,exact);
    assert.match(entry.release,/^v\d+\.\d+\.\d+$/);
    assert.ok(!releases.has(entry.release),'Duplicate release in history');
    releases.add(entry.release);
    assert.match(entry.sha,/^[a-f0-9]{40}$/);
    assert.match(entry.date,/^\d{4}-\d{2}-\d{2}$/);
    assert.ok(typeof entry.scope==='string'&&entry.scope.trim());
    assert.ok(Array.isArray(entry.levels)&&entry.levels.length&&entry.levels.every(id=>typeof id==='string'&&/^[a-z0-9-]+$/.test(id)));
    assert.ok(isWorkflowEvidence(entry.evidence),'Invalid workflow evidence URL');
  }
  for(const path of projectPaths){
    const manifest=readJson(path+'/package.json'),lock=readJson(path+'/package-lock.json');
    for(const [name,version,group] of [
      ['@babylonjs/core',policy.babylon,'dependencies'],
      ['typescript',policy.typescript,'devDependencies'],
      ...(path.startsWith('courses/babylon/examples/')?[['vite',policy.vite,'devDependencies']]:[]),
    ]){
      assert.equal(manifest[group]?.[name],version,path+' '+name+' manifest');
      assert.equal(lock.packages?.['']?.[group]?.[name],version,path+' '+name+' lock root');
      assert.equal(lock.packages?.['node_modules/'+name]?.version,version,path+' '+name+' resolved');
    }
    for(const [key,pkg] of Object.entries(lock.packages)){
      if(/(?:^|\/)node_modules\/@babylonjs\/(?:core|inspector)$/.test(key))
        assert.equal(pkg.version,policy.babylon,path+' '+key+' version');
    }
  }
  return policy;
}

export function checkLearningVersions(){
  return validateLearningVersions(learningVersions,path=>read(path));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  console.log('Learning versions: Babylon.js '+checkLearningVersions().babylon+'; all three locked projects agree.');
}
