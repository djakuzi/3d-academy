import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourseSidebar} from '../src/platform/createCourseSidebar.ts';
import {createCatalog,lessonSource} from '../../../packages/learning-core/core.mjs';
import {loadRegisteredCourse} from '../../../courses/load.mjs';

test('sidebar metadata retains explicit course identity even with identical local lesson IDs',()=>{
 const source=loadRegisteredCourse('babylon').curriculum;
 const catalog=createCatalog(source.manifest,source.registries);
 const a=createCourseSidebar('babylon',catalog).learning;
 const b=createCourseSidebar('fixture',catalog).learning;
 assert.equal(a[0],'index');assert.equal(b[0],'index');
 function inspect(items,courseId){
  const lessons=[];
  for(const item of items){
   if(typeof item==='string')continue;
   assert.equal(item.customProps.academyProgress.courseId,courseId);
   if(item.type==='category')lessons.push(...inspect(item.items,courseId));
   if(item.type==='doc')lessons.push(item.id);
  }
  return lessons;
 }
 const expected=catalog.lessons.filter(l=>l.status!=='planned').map(l=>lessonSource(l).replace(/\.mdx$/,''));
 assert.deepEqual(inspect(a,'babylon'),expected);
 assert.deepEqual(inspect(b,'fixture'),expected);
 assert.equal(expected.length,72);
 assert.throws(()=>createCourseSidebar('../invalid',catalog),/Invalid course ID/);
});
