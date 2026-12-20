import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadRegisteredCourse} from '../../../courses/load.mjs';
import {releaseErrors,publicationErrors,releasePolicy,loadReleaseCourses,temporaryPlanErrors} from './release-gate.mjs';
const babylon=loadRegisteredCourse('babylon');
const engine=loadRegisteredCourse('engine');
// The gate consumes descriptor and curriculum only. Do not clone the loader's
// URL object (curriculumRoot), which Node 22 does not structured-clone.
// Synthetic release scenarios must not inherit authorization from a real release.
const babylonOnlyPolicy={...releasePolicy,publicationApproved:false,requiredCourses:[releasePolicy.requiredCourses.find(course=>course.courseId==='babylon')]};
const fixture=(policy=babylonOnlyPolicy)=>structuredClone({courses:[{descriptor:babylon.descriptor,curriculum:babylon.curriculum}],policy:{...policy,publicationApproved:false}});
const curriculum=f=>f.courses[0].curriculum;
const requirements=f=>f.policy.requiredCourses[0].requiredLevels;
test('complete current registry satisfies content gate without approving publication',()=>{
 assert.deepEqual(releaseErrors([babylon,engine],releasePolicy),[]);
 assert.deepEqual(loadReleaseCourses().map(c=>c.descriptor.id),['babylon','engine']);
 assert.equal(releasePolicy.schemaVersion,2);
 assert.deepEqual(releasePolicy.requiredCourses,[
  {courseId:'babylon',requiredLevels:[{id:'beginner',modules:12,lessons:72}]},
  {courseId:'engine',requiredLevels:[{id:'beginner',modules:10,lessons:24}]},
 ]);
});
test('review material blocks content gate',()=>{const f=fixture();curriculum(f).registries[0].modules.at(-1).lessons.at(-1).status='review';assert.match(releaseErrors(f.courses,f.policy).join('\n'),/babylon: Not ready:/);});
test('incomplete registry blocks content gate',()=>{const f=fixture();curriculum(f).registries[0].modules.at(-1).lessons.pop();assert.match(releaseErrors(f.courses,f.policy).join('\n'),/Release requires/);});
test('Foundation requires explicit boolean publication approval in either release phase',()=>{
 for(const value of [false,undefined,null,'true',1]){
  const policy={...babylonOnlyPolicy,publicationApproved:value};
  assert.deepEqual(releaseErrors([babylon],policy),[]);
  assert.match(publicationErrors([babylon],policy).join('\n'),/Publication not approved/);
 }
 assert.deepEqual(publicationErrors([babylon],{...babylonOnlyPolicy,publicationApproved:true}),[]);
 assert.equal(typeof releasePolicy.publicationApproved,'boolean');
 assert.equal(publicationErrors([babylon],babylonOnlyPolicy).length===0,babylonOnlyPolicy.publicationApproved);
});
test('synthetic release fixtures stay unapproved in either production release phase',()=>{
 for(const approved of [false,true]){
  const policy={...babylonOnlyPolicy,publicationApproved:approved};
  const f=fixture(policy);
  assert.equal(f.policy.publicationApproved,false);
  assert.equal(policy.publicationApproved,approved);
  assert.deepEqual(releaseErrors(f.courses,f.policy),[]);
  assert.match(publicationErrors(f.courses,f.policy).join('\n'),/Publication not approved/);
  assert.deepEqual(publicationErrors(f.courses,{...f.policy,publicationApproved:true}),[]);
 }
});
test('second level requires explicit release scope, not Beginner counts',()=>{
 const f=fixture(),{manifest,registries}=curriculum(f);manifest.levels[1].status='available';
 registries.push({schemaVersion:1,level:'junior',modules:[{id:'fixture',title:'Fixture',lessons:[{id:'junior-fixture-a',module:'fixture',level:'junior',title:'Fixture',status:'ready',outcomes:['Test'],prerequisites:[registries[0].modules[0].lessons[0].id]}]}]});
 assert.match(releaseErrors(f.courses,f.policy).join('\n'),/outside release scope/);
 requirements(f).push({id:'junior',modules:1,lessons:1});
 assert.deepEqual(releaseErrors(f.courses,f.policy),[]);
});
test('missing and duplicate release scope are rejected',()=>{
 const f=fixture();requirements(f).push({...requirements(f)[0]});
 assert.match(releaseErrors(f.courses,f.policy).join('\n'),/Invalid release requirement/);
 f.policy.requiredCourses[0].requiredLevels=[{id:'junior',modules:1,lessons:1}];
 assert.match(releaseErrors(f.courses,f.policy).join('\n'),/Required level not available/);
});
test('each available course needs its own exact content scope, even with identical local lesson IDs',()=>{
 const f=fixture(),second=structuredClone(f.courses[0]);second.descriptor.id='engine-fixture';
 // Preserve identical local IDs, but use an independent course with 1 module/1 lesson.
 second.curriculum.registries[0].modules=second.curriculum.registries[0].modules.slice(0,1);
 second.curriculum.registries[0].modules[0].lessons=second.curriculum.registries[0].modules[0].lessons.slice(0,1);
 f.courses.push(second);
 assert.match(publicationErrors(f.courses,{...f.policy,publicationApproved:true}).join('\n'),/Available course outside release scope: engine-fixture/);
 f.policy.requiredCourses.push({courseId:'engine-fixture',requiredLevels:[{id:'beginner',modules:12,lessons:72}]});
 assert.match(releaseErrors(f.courses,f.policy).join('\n'),/engine-fixture: Release requires/);
 f.policy.requiredCourses[1].requiredLevels=[{id:'beginner',modules:1,lessons:1}];
 assert.deepEqual(releaseErrors(f.courses,f.policy),[]);
 assert.match(publicationErrors(f.courses,f.policy).join('\n'),/Publication not approved/);
 assert.deepEqual(publicationErrors(f.courses,{...f.policy,publicationApproved:true}),[]);
 second.curriculum.registries[0].modules[0].lessons[0].status='review';
 assert.match(releaseErrors(f.courses,f.policy).join('\n'),/engine-fixture: Not ready/);
 assert.ok(!releaseErrors(f.courses,f.policy).some(e=>e.startsWith('babylon:')));
});
test('invalid course identity, extra, duplicate, planned and missing release entries fail closed',()=>{
 const f=fixture(),entry=f.policy.requiredCourses[0];
 for(const invalid of [
  {...f.policy,schemaVersion:1},
  {...f.policy,requiredCourses:[]},
  {...f.policy,requiredCourses:[entry,entry]},
  {...f.policy,requiredCourses:[entry,{...entry,courseId:'unknown'}]},
  {...f.policy,requiredCourses:[{...entry,courseId:'../babylon'}]},
  {...f.policy,requiredCourses:[{...entry,requiredLevels:[]}]},
 ])assert.ok(publicationErrors(f.courses,{...invalid,publicationApproved:true}).length);
 assert.match(releaseErrors([...f.courses,...f.courses],f.policy).join('\n'),/duplicate available course/);
 f.courses[0].descriptor.status='planned';
 assert.match(releaseErrors(f.courses,f.policy).join('\n'),/Invalid or duplicate available course/);
 assert.match(releaseErrors([],f.policy).join('\n'),/Missing available course set/);
});

test('temporary work must be removed before publication, not before content verification',()=>{
 const dir=mkdtempSync(join(tmpdir(),'academy-plan-gate-'));
 try{
  const plans=join(dir,'plans');
  assert.deepEqual(temporaryPlanErrors(plans),[]);
  mkdirSync(plans);
  writeFileSync(join(plans,'working.md'),'Temporary evidence');
  assert.match(temporaryPlanErrors(plans).join('\n'),/archived and removed before publication/);
  assert.deepEqual(releaseErrors(loadReleaseCourses()),[]);
  rmSync(plans,{recursive:true});
  assert.deepEqual(temporaryPlanErrors(plans),[]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
