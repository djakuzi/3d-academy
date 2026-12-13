import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,rmSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {createMultiCourseFixture,fixtureMarker} from './multi-course-fixture.mjs';
import {loadCourseDirectory,loadRegisteredCourse,loadPlatformCatalog} from '../../../courses/load.mjs';
import {courseLessonKey} from '../../../courses/course-core.mjs';
import {lessonSource} from '../../../packages/learning-core/core.mjs';
import {courseSnapshotFile,readCourseSnapshot} from '../../../packages/learning-core/snapshot.mjs';
import {courseSearchPath,readCourseSearchIndex,matchesLesson} from '../../../packages/learning-core/search.mjs';
import {lessonContext,lessonNavigation} from '../../../packages/learning-core/navigation.mjs';
import {writeCourseSnapshots} from './generate-curriculum.mjs';
import {generatePlatformCatalog} from './generate-platform-catalog.mjs';
import {buildSearchIndexes} from './search-index.mjs';
import {buildRouteManifest} from './route-manifest.mjs';
import {buildPlatformEntryPages} from './platform-entry-pages.mjs';
import {buildCourseDocsOptions,courseRegistrations} from '../course-registration.mjs';
import {assertImplementedCourseScope} from './implemented-course-scope.mjs';
import {releaseErrors,publicationErrors,releasePolicy} from './release-gate.mjs';
import {createCourseContext} from '../src/curriculum/courseContextModel.ts';
import {createCourseContextRegistry} from '../src/curriculum/courseContextRegistry.ts';
import {courseNavigation} from '../src/curriculum/courseNavModel.ts';
import {createCourseSidebar} from '../src/curriculum/createCourseSidebar.ts';
import {createProgressStore} from '../src/curriculum/progressStore.ts';
import {courseLearningResume} from '../src/curriculum/learningResume.ts';
import {LEGACY_STORAGE_KEY,progressStorageKey} from '../src/curriculum/progress.ts';
import curriculumRoutes from '../plugins/curriculum-routes.cjs';
import platformEntryRoutes from '../plugins/platform-entry-routes.cjs';

const readJson=url=>JSON.parse(readFileSync(url,'utf8'));
test('PF14: isolated registered second course flows through shared data, routes, search, sidebar, progress and release contracts',async t=>{
 const fixture=createMultiCourseFixture();
 t.after(()=>rmSync(fixture.workspace,{recursive:true,force:true}));
 const {root,courseId,lessonIds}=fixture;
 const [first,second]=lessonIds;
 const directory=loadCourseDirectory(root);
 assert.deepEqual(Array.from(directory.keys()),['babylon',courseId,'future-fixture']);
 assert.throws(()=>loadRegisteredCourse('future-fixture',root),/not available/);
 const courses=['babylon',courseId].map(id=>loadRegisteredCourse(id,root));
 const [a,b]=courses;
 assert.notEqual(a.curriculumRoot.href,b.curriculumRoot.href);
 assert.equal(b.version,'0.1.0');
 const platform=loadPlatformCatalog(root);
 assert.deepEqual(platform.courses.map(c=>[c.id,c.readyLessons]),[['babylon',72],[courseId,2]]);
 assert.equal(platform.byLesson.size,74);
 assert.equal(new Set(platform.routes.map(r=>r.path)).size,platform.routes.length);
 assert.equal(new Set(platform.routes.map(r=>r.id)).size,platform.routes.length);
 assert.ok(platform.routes.every(r=>r.courseId!=='future-fixture'));
 for(const id of lessonIds){
  const aa=platform.byLesson.get(courseLessonKey('babylon',id)),bb=platform.byLesson.get(courseLessonKey(courseId,id));
  assert.equal(aa.lesson.id,bb.lesson.id);
  assert.notEqual(aa.lesson.title,bb.lesson.title);
  assert.notEqual(aa.route.path,bb.route.path);
  assert.equal(aa.route.source,bb.route.source);
 }
 // Explicit synthetic renderer inventory, not evidence of a two-course build.
 const implementedPaths=new Set(platform.routes.filter(r=>r.kind!=='directory'&&r.kind!=='course').map(r=>r.path));
 const entries=buildPlatformEntryPages(platform,implementedPaths);
 assert.deepEqual(entries.map(p=>p.path),['/courses/','/courses/babylon/','/courses/'+courseId+'/']);
 assert.deepEqual(entries[0].page.courses.map(c=>c.id),['babylon',courseId]);
 const overview=entries[2].page;
 assert.equal(overview.learningHref,'/courses/'+courseId+'/learn/');
 assert.equal(overview.roadmapHref,'/courses/'+courseId+'/roadmap/');
 assert.equal(overview.versionsHref,'/courses/'+courseId+'/versions/');
 assert.deepEqual(overview.levels.filter(l=>l.href).map(l=>l.href),['/courses/'+courseId+'/beginner/']);
 // Exercise the real entry plugin's registration path with explicit isolated adapters.
 const fixtureRegistration={courseId,docsPluginId:courseId,sidebarPath:'./sidebars/fixture.ts',overviewComponent:'@site/src/components/platform/PlatformEntryPage.tsx'};
 const registrations=[...courseRegistrations,fixtureRegistration];
 const entryRoutes=[],entryData=new Map();
 const entryActions={createData:async(name,value)=>{assert.ok(!entryData.has(name));entryData.set(name,JSON.parse(value));return name;},addRoute:route=>entryRoutes.push(route)};
 const register=platformEntryRoutes.registerPlatformEntryRoutes;
 await assert.rejects(register({baseUrl:'/fixture/'},entries,entryActions,courseRegistrations),/Missing course renderer registration/);
 await assert.rejects(register({baseUrl:'/fixture/'},entries.slice(0,-1),entryActions,registrations),/Missing course overview entry/);
 assert.equal(entryRoutes.length,0);assert.equal(entryData.size,0);
 await register({baseUrl:'/fixture/'},entries,entryActions,registrations);
 assert.deepEqual(entryRoutes.map(r=>r.path),entries.map(e=>'/fixture/'+e.path.slice(1)));
 assert.deepEqual(entryRoutes.map(r=>r.component),['@site/src/components/platform/PlatformEntryPage.tsx',courseRegistrations[0].overviewComponent,fixtureRegistration.overviewComponent]);
 assert.deepEqual(entryRoutes.map(r=>entryData.get(r.modules.page)),entries.map(e=>e.page));
 assert.ok(entryRoutes.every(r=>r.exact));
 implementedPaths.delete(overview.versionsHref);
 assert.throws(()=>buildPlatformEntryPages(platform,implementedPaths),/Missing implemented route: .*engine-fixture.*versions/);
 const generated=pathToFileURL(join(fixture.workspace,'generated')+'/');
 const publicOutput=pathToFileURL(join(fixture.workspace,'static')+'/');
 writeCourseSnapshots(courses,generated);
 const projections=generatePlatformCatalog({output:generated,platform,legacyRoutes:buildRouteManifest(a.curriculum.manifest,a.curriculum.registries)});
 assert.equal(projections.aliases.length,77);
 assert.deepEqual(projections.unresolvedLegacy,[]);
 assert.ok(projections.aliases.every(alias=>alias.to.startsWith('/courses/babylon/')));
 const cards=readJson(new URL('course-directory.json',generated)).courses;
 const nav=readJson(new URL('course-navigation.json',generated)).courses;
 assert.deepEqual(cards.map(c=>[c.id,c.readyLessons]),[['babylon',72],[courseId,2]]);
 assert.deepEqual(nav.map(c=>c.id),['babylon',courseId]);
 const contexts=courses.map(course=>{
  const id=course.descriptor.id;
  const snapshot=readJson(new URL(courseSnapshotFile(id),generated));
  assert.equal(readCourseSnapshot(snapshot,id).readyIds.size,id==='babylon'?72:2);
  assert.throws(()=>readCourseSnapshot(snapshot,id==='babylon'?courseId:'babylon'),/snapshot identity/);
  const context=createCourseContext(course.descriptor,snapshot,{searchPlaceholder:'Search fixture',levels:{}},
   {version:course.version,languageVersion:'5.9.3',verifiedLevels:[],hasEvidence:false});
  assert.equal(context.version().version,course.version);
  assert.equal(context.version().href,'/courses/'+id+'/versions/');
  const opts=buildCourseDocsOptions(course.descriptor,registrations.find(registration=>registration.courseId===id),'https://example.test/repo');
  assert.equal(opts.routeBasePath,'courses/'+id+'/learn');
  assert.equal(opts.path,'../../'+course.descriptor.curriculumRoot);
  const sidebar=createCourseSidebar(id,context.catalog).learning;
  const inspect=items=>items.flatMap(item=>{
   if(typeof item==='string')return [];
   assert.equal(item.customProps.academyProgress.courseId,id);
   return item.type==='category'?inspect(item.items):[item.id];
  });
  assert.deepEqual(inspect(sidebar),context.catalog.lessons.map(l=>lessonSource(l).replace(/\.mdx$/,'')));
  const lesson=lessonContext(context.catalog,second);
  assert.equal(lesson.prerequisites[0].lesson.id,first);
  assert.equal(lessonNavigation(context.catalog,first,context.routes).next.href,context.routes.lesson(lesson.lesson));
  return context;
 });
 const [ca,cb]=contexts;
 const contextRegistry=createCourseContextRegistry(contexts.map(context=>({courseId:context.id,context})),registrations.map(r=>r.courseId));
 assert.equal(contextRegistry.get('future-fixture'),null);
 assert.equal(contextRegistry.get(courseId),cb);
 assert.equal(contextRegistry.get('babylon'),ca);
 for(const base of ['/','/fixture/','/3d-academy/']){
  assert.equal(courseNavigation(nav,base,base).active,null);
  assert.equal(contextRegistry.resolve(base,base).context,null);
  assert.equal(contextRegistry.resolve(base+'courses/',base).context,null);
  assert.equal(contextRegistry.resolve(base+'courses/future-fixture/',base).context,null);
  assert.equal(courseNavigation(nav,base+'courses/',base).active,null);
  for(const context of contexts){
   const active=courseNavigation(nav,base+context.routes.lesson(context.catalog.byId.get(first)).slice(1),base).active;
   assert.equal(active.id,context.id);
   const href=context.routes.lesson(context.catalog.byId.get(first));
   assert.equal(contextRegistry.require(base+href.slice(1),base,context.id),context);
   assert.equal(contextRegistry.require(href,base),context);
   assert.throws(()=>contextRegistry.require(href,base,context.id==='babylon'?courseId:'babylon'),/Missing or mismatched course context/);
   assert.equal(active.version.to,context.version().href);
   assert.ok(active.learn.to.startsWith('/courses/'+context.id+'/'));
  }
 }
 const routes=[],data=new Map();
 await curriculumRoutes({baseUrl:'/fixture/'}).contentLoaded({
  content:courses.map(c=>({...c.curriculum,courseId:c.descriptor.id})),
  actions:{createData:async(name,value)=>{assert.ok(!data.has(name));data.set(name,JSON.parse(value));return name;},addRoute:route=>routes.push(route)},
 });
 assert.deepEqual(routes.map(r=>r.path),['/fixture/courses/babylon/beginner/','/fixture/beginner/','/fixture/courses/'+courseId+'/beginner/']);
 assert.equal(data.get(routes[2].modules.courseId),courseId);
 const indexes=await buildSearchIndexes({root,output:publicOutput});
 assert.deepEqual(Array.from(indexes.keys()),['babylon',courseId]);
 const indexA=readJson(new URL(courseSearchPath('babylon').slice(1),publicOutput));
 const indexB=readJson(new URL(courseSearchPath(courseId).slice(1),publicOutput));
 assert.deepEqual(readCourseSearchIndex(indexB,courseId),indexB.lessons);
 assert.throws(()=>readCourseSearchIndex(indexA,courseId),/index identity/);
 assert.equal(Object.keys(indexA.lessons).length,72);
 assert.deepEqual(Object.keys(indexB.lessons),lessonIds);
 assert.ok(Object.values(indexB.lessons).every(text=>text.includes(fixtureMarker)));
 assert.ok(Object.values(indexA.lessons).every(text=>!text.includes(fixtureMarker)));
 assert.equal(matchesLesson(cb.catalog.byId.get(first),fixtureMarker,'',indexB.lessons[first]),true);
 assert.equal(matchesLesson(ca.catalog.byId.get(first),fixtureMarker,'',indexA.lessons[first]),false);
 assert.deepEqual(readJson(new URL('search-index.json',publicOutput)),{version:1,lessons:indexA.lessons});
 // Independent stores share the same simulated storage origin and local IDs.
 const legacy=JSON.stringify({[first]:'applied'});
 const bytes=new Map([[LEGACY_STORAGE_KEY,legacy],['babylon-academy:capstone:v1','preserved']]);
 const storage={getItem:key=>bytes.get(key)??null,setItem:(key,value)=>bytes.set(key,value)};
 const stores=contexts.map(c=>createProgressStore(c.id,c.catalog.readyIds,()=>storage));
 const summary=(c,s)=>courseLearningResume(c,{courseId:c.id,...s.read()});
 assert.equal(summary(cb,stores[1]).applied,0);
 assert.equal(summary(ca,stores[0]).applied,1);
 assert.equal(summary(ca,stores[0]).nextHref,ca.routes.lesson(ca.catalog.byId.get(second)));
 assert.equal(summary(cb,stores[1]).nextHref,cb.routes.lesson(cb.catalog.byId.get(first)));
 const saved=bytes.get(progressStorageKey('babylon'));
 stores[1].update(first,'mastered');stores[1].update(second,'applied');
 assert.equal(summary(cb,stores[1]).applied,2);
 assert.equal(summary(cb,stores[1]).nextHref,null);
 assert.equal(bytes.get(progressStorageKey('babylon')),saved);
 stores[1].update(first,null);
 assert.equal(summary(cb,stores[1]).applied,1);
 assert.equal(bytes.get(LEGACY_STORAGE_KEY),legacy);
 assert.equal(bytes.get('babylon-academy:capstone:v1'),'preserved');
 assert.throws(()=>courseLearningResume(cb,{courseId:'babylon',progress:stores[0].read().progress}),/Mismatched resume course/);
 // The real publication policy and production renderer both reject the fixture.
 assert.match(releaseErrors(courses).join('\n'),/Available course outside release scope: engine-fixture/);
 const policy={...releasePolicy,publicationApproved:false,requiredCourses:[...releasePolicy.requiredCourses,{courseId,requiredLevels:[{id:'beginner',modules:1,lessons:2}]}]};
 assert.deepEqual(releaseErrors(courses,policy),[]);
 assert.match(publicationErrors(courses,policy).join('\n'),/Publication not approved/);
 assert.throws(()=>assertImplementedCourseScope(root),/implemented Academy route scope/);
 assert.deepEqual(assertImplementedCourseScope(),['babylon']);
 assert.equal(existsSync(new URL('../../../courses/'+courseId+'/',import.meta.url)),false);
});
