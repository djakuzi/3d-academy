import test from 'node:test';
import assert from 'node:assert/strict';
import {courseRegistrations,buildCourseDocsOptions,createCourseRendererRegistry} from '../course-registration.mjs';
import {loadRegisteredCourse} from '../../../courses/load.mjs';
import {implementedCourseIds} from './implemented-course-scope.mjs';

test('Babylon retains classic docs identity and canonical source/edit paths',()=>{
 const course=loadRegisteredCourse('babylon').descriptor;
 assert.deepEqual(implementedCourseIds,courseRegistrations.map(r=>r.courseId));
 const registration=courseRegistrations[0];
 const options=buildCourseDocsOptions(course,registration,'https://example.test/repo');
 assert.equal(options.id,'default');
 assert.equal(options.path,'../../courses/babylon/curriculum');
 assert.equal(options.routeBasePath,'courses/babylon/learn');
 assert.equal(options.sidebarPath,'./sidebars.ts');
 assert.equal(options.editUrl({docPath:'beginner/example.mdx'}),'https://example.test/repo/edit/main/courses/babylon/curriculum/beginner/example.mdx');
});
test('second course options are independent and reject incompatible registration',()=>{
 const course={id:'fixture',status:'available',curriculumRoot:'courses/fixture/curriculum'};
 const registration={courseId:'fixture',docsPluginId:'fixture',sidebarPath:'./sidebars/fixture.ts'};
 const opts=buildCourseDocsOptions(course,registration,'https://example.test/repo');
 assert.equal(opts.id,'fixture');assert.equal(opts.routeBasePath,'courses/fixture/learn');
 assert.equal(opts.path,'../../courses/fixture/curriculum');
 assert.throws(()=>buildCourseDocsOptions(course,courseRegistrations[0],'https://example.test/repo'),/identity mismatch/);
 assert.throws(()=>buildCourseDocsOptions({...course,status:'planned'},registration,'https://example.test/repo'),/identity mismatch/);
 assert.throws(()=>buildCourseDocsOptions({...course,curriculumRoot:'courses/fixture/../babylon'},registration,'https://example.test/repo'),/Invalid course docs root/);
 assert.throws(()=>buildCourseDocsOptions(course,{...registration,docsPluginId:'babylon'},'https://example.test/repo'),/Invalid docs plugin identity/);
});

test('renderer registry requires exact independent available scope and explicit overview adapters',()=>{
 const fixture={courseId:'fixture',docsPluginId:'fixture',sidebarPath:'./sidebars/fixture.ts',overviewComponent:'@site/src/components/platform/PlatformEntryPage.tsx'};
 const registrations=[...courseRegistrations,fixture],ids=['babylon','fixture'];
 const registry=createCourseRendererRegistry(registrations,ids);
 assert.deepEqual(Array.from(registry.keys()),ids);
 assert.equal(registry.get('fixture').overviewComponent,fixture.overviewComponent);
 assert.equal(registry.get('babylon').overviewComponent,courseRegistrations[0].overviewComponent);
 assert.ok(Object.isFrozen(registry.get('fixture')));
 assert.throws(()=>createCourseRendererRegistry(courseRegistrations,ids),/Missing course renderer registration/);
 assert.throws(()=>createCourseRendererRegistry(registrations,['babylon']),/outside available course scope/);
 assert.throws(()=>createCourseRendererRegistry([...registrations,fixture],ids),/Duplicate renderer course/);
 assert.throws(()=>createCourseRendererRegistry(registrations,[...ids,'fixture']),/Duplicate available course ID/);
 for(const [patch,error] of [
  [{docsPluginId:'default'},/Invalid renderer docs plugin/],
  [{sidebarPath:'./sidebars.ts'},/duplicate renderer sidebar/],
  [{overviewComponent:undefined},/invalid course overview registration/],
  [{overviewComponent:'@site/src/../fixture.tsx'},/invalid course overview registration/],
 ])assert.throws(()=>createCourseRendererRegistry([...courseRegistrations,{...fixture,...patch}],ids),error);
 assert.deepEqual(courseRegistrations.map(r=>r.courseId),['babylon']);
});
