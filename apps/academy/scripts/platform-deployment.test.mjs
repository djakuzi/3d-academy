import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDeployment,deployment,isWorkflowEvidence,assertPublicationTarget} from '../../../scripts/platform/deployment.mjs';
import {learningVersions,validateLearningVersions} from './curriculum/learning-versions.mjs';
const read=path=>JSON.parse(readFileSync(new URL('../../../'+path,import.meta.url),'utf8'));
const config=read('config/platform.json');
test('canonical and transitional paths are derived from platform identity',()=>{
 assert.equal(deployment.repositoryFullName,config.owner+'/'+config.repository);
 assert.equal(deployment.publicUrl,'https://'+config.owner+'.github.io/'+config.repository+'/');
 assert.equal(deployment.documentationBasePath,deployment.basePath+'docs/');
 assert.equal(deployment.previewDocumentationBasePath,deployment.previewBasePath+'docs/');
 assert.ok(Object.isFrozen(deployment));
 for(const patch of [{schemaVersion:2},{repository:'../bad'},{owner:'other.com'},{legacyRepository:config.repository},{previewBasePath:'/wrong/'}])
  assert.throws(()=>createDeployment({...config,...patch}));
});
test('old and new workflow evidence are accepted, unrelated or malformed URLs rejected',()=>{
 for(const repo of [deployment.repositoryFullName,deployment.legacyRepositoryFullName]){
  const url='https://github.com/'+repo+'/actions/runs/123';
  assert.equal(isWorkflowEvidence(url),true);
  const policy={...learningVersions,history:[{...learningVersions.history[0],evidence:url}]};
  assert.equal(validateLearningVersions(policy,read),policy);
 }
 const prefix=deployment.repositoryUrl+'/actions/runs/';
 for(const url of [null,prefix+'0',prefix+'12?x=1',prefix+'12/attempts/1',prefix+'12\n',prefix+'12/',prefix+'abc','http://github.com/'+deployment.repositoryFullName+'/actions/runs/123','https://github.com/other/3d-academy/actions/runs/123','https://evil.example/'+deployment.repositoryFullName+'/actions/runs/123']){
  assert.equal(isWorkflowEvidence(url),false,String(url));
  const policy={...learningVersions,history:[{...learningVersions.history[0],evidence:url}]};
  assert.throws(()=>validateLearningVersions(policy,read),/workflow evidence/);
 }
});
test('publication requires current repository and completed base migration',()=>{
 const transitional=createDeployment({...config,previewBasePath:deployment.legacyBasePath});
 const migrated=createDeployment({...config,previewBasePath:deployment.basePath});
 assert.throws(()=>assertPublicationTarget(deployment.repositoryFullName,transitional),/base path/);
 assert.throws(()=>assertPublicationTarget(deployment.legacyRepositoryFullName,migrated),/current platform repository/);
 assert.throws(()=>assertPublicationTarget('other/3d-academy',migrated),/current platform repository/);
 assert.doesNotThrow(()=>assertPublicationTarget(deployment.repositoryFullName,migrated));
});
