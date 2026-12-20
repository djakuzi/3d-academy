import test from 'node:test';
import assert from 'node:assert/strict';
import {courseRegistrations,buildCourseDocsOptions,createCourseRendererRegistry,buildCourseDocsConfiguration} from '../course-registration.mjs';
import {loadCourseDirectory,loadRegisteredCourse} from '../../../courses/load.mjs';
import {implementedCourseIds} from './implemented-course-scope.mjs';
import {loadCourseDocsConfiguration} from '../course-docs-config.mjs';
import {createMultiCourseFixture} from './multi-course-fixture.mjs';
import {rmSync} from 'node:fs';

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
 const registrations=[...courseRegistrations,fixture],ids=['babylon','engine','fixture'];
 const registry=createCourseRendererRegistry(registrations,ids);
 assert.deepEqual(Array.from(registry.keys()),ids);
 assert.equal(registry.get('fixture').overviewComponent,fixture.overviewComponent);
 assert.equal(registry.get('babylon').overviewComponent,courseRegistrations[0].overviewComponent);
 assert.ok(Object.isFrozen(registry.get('fixture')));
 assert.throws(()=>createCourseRendererRegistry(courseRegistrations,['babylon','engine','fixture']),/Missing course renderer registration/);
 assert.throws(()=>createCourseRendererRegistry(registrations,['babylon','fixture']),/outside available course scope/);
 assert.throws(()=>createCourseRendererRegistry([...registrations,fixture],ids),/Duplicate renderer course/);
 assert.throws(()=>createCourseRendererRegistry(registrations,[...ids,'fixture']),/Duplicate available course ID/);
 for(const [patch,error] of [
  [{docsPluginId:'default'},/Invalid renderer docs plugin/],
  [{sidebarPath:'./sidebars.ts'},/duplicate renderer sidebar/],
  [{overviewComponent:undefined},/invalid course overview registration/],
  [{overviewComponent:'@site/src/../fixture.tsx'},/invalid course overview registration/],
 ])assert.throws(()=>createCourseRendererRegistry([...courseRegistrations,{...fixture,...patch}],ids),error);
 assert.deepEqual(courseRegistrations.map(r=>r.courseId),['babylon','engine']);
});

test('docs configuration preserves classic Babylon and builds independent named plugins',()=>{
 const babylon=loadRegisteredCourse('babylon').descriptor;
 const fixture={id:'fixture',status:'available',curriculumRoot:'courses/fixture/curriculum'};
 const planned={id:'planned',status:'planned',curriculumRoot:'courses/planned/curriculum'};
 const adapter={courseId:'fixture',docsPluginId:'fixture',sidebarPath:'./sidebars/fixture.ts',overviewComponent:'@site/src/components/platform/PlatformEntryPage.tsx'};
 const repo='https://example.test/repo';
 const productionDescriptors=[...loadCourseDirectory().values()];
 const baseline=buildCourseDocsConfiguration(productionDescriptors,courseRegistrations,repo);
 assert.equal(baseline.defaultDocs.path,'../../courses/babylon/curriculum');
 assert.equal(baseline.defaultDocs.routeBasePath,'courses/babylon/learn');
 assert.equal(baseline.defaultDocs.sidebarPath,'./sidebars.ts');
 assert.equal('id' in baseline.defaultDocs,false);
 assert.equal(baseline.additionalDocsPlugins.length,1);
 const multi=buildCourseDocsConfiguration([fixture,planned,...productionDescriptors],[...courseRegistrations,adapter],repo);
 assert.deepEqual({...multi.defaultDocs,editUrl:null},{...baseline.defaultDocs,editUrl:null});
 assert.equal(multi.defaultDocs.editUrl({docPath:'index.md'}),baseline.defaultDocs.editUrl({docPath:'index.md'}));
 assert.equal(multi.additionalDocsPlugins.length,2);
 const [name,opts]=multi.additionalDocsPlugins.find(([,options])=>options.id==='fixture');
 assert.equal(name,'@docusaurus/plugin-content-docs');
 assert.equal(opts.id,'fixture');
 assert.equal(opts.routeBasePath,'courses/fixture/learn');
 assert.equal(opts.sidebarPath,'./sidebars/fixture.ts');
 assert.equal(opts.path,'../../courses/fixture/curriculum');
 assert.equal(opts.editUrl({docPath:'index.md'}),repo+'/edit/main/courses/fixture/curriculum/index.md');
 const babylonOnly=courseRegistrations.filter(registration=>registration.courseId==='babylon');
 assert.throws(()=>buildCourseDocsConfiguration([babylon,fixture],babylonOnly,repo),/Missing course renderer registration/);
 assert.throws(()=>buildCourseDocsConfiguration([babylon,planned],[...babylonOnly,adapter],repo),/outside available course scope/);
 assert.throws(()=>buildCourseDocsConfiguration([fixture],[adapter],repo),/Missing classic docs registration/);
 assert.throws(()=>buildCourseDocsConfiguration([babylon,babylon],courseRegistrations,repo),/Duplicate docs course descriptor/);
});

test('build-time docs configuration discovers descriptors without fixture-specific config patches',t=>{
 const repositoryUrl='https://example.test/repo';
 const baseline=loadCourseDocsConfiguration(courseRegistrations,repositoryUrl);
 const previous=buildCourseDocsConfiguration([...loadCourseDirectory().values()],courseRegistrations,repositoryUrl);
 assert.deepEqual({...baseline.defaultDocs,editUrl:null},{...previous.defaultDocs,editUrl:null});
 assert.equal(baseline.defaultDocs.editUrl({docPath:'index.md'}),previous.defaultDocs.editUrl({docPath:'index.md'}));
 assert.equal(baseline.additionalDocsPlugins.length,1);
 const fixture=createMultiCourseFixture();
 t.after(()=>rmSync(fixture.workspace,{recursive:true,force:true}));
 const adapter={courseId:fixture.courseId,docsPluginId:fixture.courseId,sidebarPath:'./sidebars/fixture.ts',overviewComponent:'@site/src/components/platform/PlatformEntryPage.tsx'};
 assert.throws(()=>loadCourseDocsConfiguration(courseRegistrations.filter(registration=>registration.courseId==='babylon'),repositoryUrl,fixture.root),/Missing course renderer registration/);
 const fixtureRegistrations=[...courseRegistrations.filter(registration=>registration.courseId==='babylon'),adapter];
 const multi=loadCourseDocsConfiguration(fixtureRegistrations,repositoryUrl,fixture.root);
 assert.deepEqual({...multi.defaultDocs,editUrl:null},{...baseline.defaultDocs,editUrl:null});
 assert.equal(multi.additionalDocsPlugins.length,1);
 const [name,options]=multi.additionalDocsPlugins.find(([,candidate])=>candidate.id===fixture.courseId);
 assert.equal(name,'@docusaurus/plugin-content-docs');
 assert.equal(options.id,fixture.courseId);
 assert.equal(options.path,'../../courses/'+fixture.courseId+'/curriculum');
 assert.equal(options.routeBasePath,'courses/'+fixture.courseId+'/learn');
 assert.equal(options.editUrl({docPath:'index.md'}),repositoryUrl+'/edit/main/courses/'+fixture.courseId+'/curriculum/index.md');
 assert.throws(()=>loadCourseDocsConfiguration([...fixtureRegistrations,{...adapter,courseId:'future-fixture',docsPluginId:'future-fixture',sidebarPath:'./sidebars/future.ts'}],repositoryUrl,fixture.root),/outside available course scope/);
});
