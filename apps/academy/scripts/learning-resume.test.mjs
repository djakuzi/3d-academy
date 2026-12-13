import test from 'node:test';
import assert from 'node:assert/strict';
import { learningResume,courseLearningResume,levelLearningResume } from '../src/core/learningResume.ts';
import { createCatalog } from '../../../packages/learning-core/core.mjs';
import { loadRegisteredCourse } from '../../../courses/load.mjs';
import { createCourseRoutes } from '../src/integrations/courseRoutes.ts';
const ready=[{id:'a'},{id:'b'},{id:'c'}];
test('home and catalogue use the first ready task without an applied milestone',()=>{
 assert.deepEqual(learningResume(ready,{}),{applied:0,total:3,next:ready[0],started:false});
 assert.deepEqual(learningResume(ready,{a:'studied',c:'mastered'}),{applied:1,total:3,next:ready[0],started:true});
 assert.deepEqual(learningResume(ready,{a:'applied',b:'practiced'}),{applied:1,total:3,next:ready[1],started:true});
 assert.deepEqual(learningResume(ready,{a:'mastered',b:'applied',c:'mastered'}),{applied:3,total:3,next:undefined,started:true});
 assert.deepEqual(learningResume([],{a:'mastered'}),{applied:0,total:0,next:undefined,started:false});
});


test('course resume follows canonical levels and excludes review/planned lessons',()=>{
 const {manifest,registries}=loadRegisteredCourse('babylon').curriculum;
 manifest.levels[1].status='available';
 const beginner=registries[0].modules.flatMap(m=>m.lessons);
 const base={level:'junior',module:'fixture',title:'Fixture',outcomes:['Fixture'],prerequisites:[]};
 const review={...base,id:'junior-fixture-review',status:'review'};
 const ready={...base,id:'junior-fixture-ready',status:'ready'};
 const planned={...base,id:'junior-fixture-planned',status:'planned'};
 registries.push({schemaVersion:1,level:'junior',modules:[{id:'fixture',title:'Fixture',lessons:[review,ready,planned]}]});
 const catalog=createCatalog(manifest,registries);
 const course={id:'babylon',catalog,routes:createCourseRoutes('babylon')};
 const first=courseLearningResume(course,{courseId:'babylon',progress:{[review.id]:'mastered',[planned.id]:'applied'}});
 assert.equal(first.applied,0);assert.equal(first.total,73);assert.equal(first.started,false);
 assert.equal(first.next.id,beginner[0].id);
 const done=Object.fromEntries(beginner.map(l=>[l.id,'applied']));
 const next=courseLearningResume(course,{courseId:'babylon',progress:{...done,[ready.id]:'practiced'}});
 assert.equal(next.applied,72);assert.equal(next.next.id,ready.id);
 assert.equal(next.nextHref,'/courses/babylon/learn/junior/junior-fixture-ready/');
 assert.equal(next.levels.get('beginner').next,undefined);
 assert.equal(next.levels.get('junior').applied,0);
 assert.equal(next.levels.get('boss').total,0);
 const complete=courseLearningResume(course,{courseId:'babylon',progress:{...done,[ready.id]:'mastered'}});
 assert.equal(complete.applied,73);assert.equal(complete.nextHref,null);
 assert.equal(levelLearningResume(catalog.levels.get('junior'),{[review.id]:'applied'}).total,1);
});
test('course resume rejects foreign progress and scopes links for duplicate lesson IDs',()=>{
 const {manifest,registries}=loadRegisteredCourse('babylon').curriculum;
 const catalog=createCatalog(manifest,registries);
 const a={id:'babylon',catalog,routes:createCourseRoutes('babylon')};
 const b={id:'other',catalog,routes:createCourseRoutes('other')};
 const first=catalog.levels.get('beginner').readyLessons[0];
 const aProgress={courseId:'babylon',progress:{[first.id]:'mastered'}};
 assert.equal(courseLearningResume(a,aProgress).applied,1);
 assert.throws(()=>courseLearningResume(b,aProgress),/Mismatched resume course/);
 const independent=courseLearningResume(b,{courseId:'other',progress:{}});
 assert.equal(independent.applied,0);
 assert.equal(independent.next.id,first.id);
 assert.equal(independent.nextHref,b.routes.lesson(first));
 assert.notEqual(independent.nextHref,a.routes.lesson(first));
});
