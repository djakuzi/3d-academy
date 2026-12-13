import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyCourseVersions} from './course-version-registry.mjs';

const course=(id,version)=>({descriptor:{id,status:'available'},version});
const a=course('babylon','9.39.0'),b=course('engine-fixture','0.1.0');
const adapter=(courseId,verify)=>({courseId,verify});

test('each available course invokes only its own independent verifier',()=>{
 const seen=[];
 const entries=[adapter('engine-fixture',c=>{seen.push(c);return '0.1.0';}),adapter('babylon',c=>{seen.push(c);return '9.39.0';})];
 assert.doesNotThrow(()=>verifyCourseVersions([a,b],entries));
 assert.deepEqual(seen,[a,b]);
});
test('incomplete or invalid version registry fails before invoking any verifier',()=>{
 let calls=0;
 const first=adapter('babylon',()=>{calls++;return a.version;});
 const second=adapter('engine-fixture',()=>{calls++;return b.version;});
 for(const [courses,entries,error] of [
  [[a,b],[first],/Missing release version verification adapter/],
  [[a],[first,second],/outside available course scope/],
  [[a,b],[first,second,second],/Duplicate release version verification adapter/],
  [[a,b],[first,adapter('engine-fixture',null)],/Invalid release version verification adapter/],
  [[a,a],[first],/Invalid or duplicate release version course/],
  [[a,{...b,descriptor:{...b.descriptor,status:'planned'}}],[first,second],/Invalid or duplicate release version course/],
  [[a,{...b,version:''}],[first,second],/Missing registered course version/],
  [[],[],/Missing course version verification scope/],
 ])assert.throws(()=>verifyCourseVersions(courses,entries),error);
 assert.equal(calls,0);
});
test('wrong, missing or asynchronous verification result never satisfies release version gate',()=>{
 const first=adapter('babylon',()=>a.version);
 for(const wrong of [a.version,'',undefined,true,Promise.resolve(b.version)]){
  assert.throws(()=>verifyCourseVersions([a,b],[first,adapter('engine-fixture',()=>wrong)]),/does not match learning policy: engine-fixture/);
 }
 const failure=new Error('locked renderer dependency drift');
 assert.throws(()=>verifyCourseVersions([a,b],[first,adapter('engine-fixture',()=>{throw failure;})]),error=>error===failure);
});
