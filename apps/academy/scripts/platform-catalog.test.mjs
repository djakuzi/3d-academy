import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadCourseDirectory,loadRegisteredCourse,loadPlatformCatalog} from '../../../courses/load.mjs';
import {createPlatformCatalog,createLegacyAliases,courseLevelRoute,courseSectionRoute,courseLabRoute,courseNavigationEntries} from '../../../courses/platform-catalog.mjs';
import {loadLegacyRouteManifest} from './routes/route-manifest.mjs';
import {generateCurriculum} from './generators/generate-curriculum.mjs';
import {generatePlatformCatalog} from './generators/generate-platform-catalog.mjs';

test('target catalog preserves all 72 Babylon lessons and maps all non-root legacy routes',t=>{
 const dir=mkdtempSync(join(tmpdir(),'platform-catalog-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const output=pathToFileURL(dir+sep);
 writeFileSync(new URL('platform-catalog.json',output),'obsolete');
 generateCurriculum({output});
 assert.equal(existsSync(new URL('platform-catalog.json',output)),false);
 const platform=loadPlatformCatalog();
 const result={...platform,aliases:createLegacyAliases(platform,'babylon',loadLegacyRouteManifest())};
 const directory=JSON.parse(readFileSync(new URL('course-directory.json',output),'utf8'));
 const navigation=JSON.parse(readFileSync(new URL('course-navigation.json',output),'utf8'));
 assert.equal(directory.schemaVersion,1);
 assert.equal(navigation.schemaVersion,1);
 assert.deepEqual(directory.courses.map(course=>course.id),['babylon','engine']);
 assert.deepEqual(navigation.courses.map(course=>course.id),['babylon','engine']);
 assert.equal(result.courses.length,2);
 const course=result.courses[0];
 assert.equal(course.id,'babylon');assert.equal(course.levels.length,6);
 assert.equal(course.readyLessons,72);assert.equal(course.availableLessons,72);
 assert.equal(result.routes.filter(r=>r.kind==='lesson').length,96);
 assert.equal(result.routes.filter(r=>r.courseId==='babylon'&&r.kind==='lesson').length,72);
 assert.equal(result.routes.filter(r=>r.courseId==='babylon'&&r.kind==='level').length,1);
 assert.equal(new Set(result.routes.map(r=>r.path)).size,result.routes.length);
 assert.equal(result.aliases.length,77);
 assert.deepEqual(result.aliases.find(r=>r.from==='/labs/transform/'),{from:'/labs/transform/',to:'/courses/babylon/labs/transform/'});
 assert.equal(result.routes.find(r=>r.kind==='lab').path,courseLabRoute('babylon','transform'));
 assert.throws(()=>courseLabRoute('babylon','../transform'));
 for(const old of loadLegacyRouteManifest().filter(r=>r.source?.endsWith('.mdx'))){
  const alias=result.aliases.find(r=>r.from==='/'+old.url);
  assert.equal(alias.to,'/courses/babylon/'+old.url);
 }
 assert.equal(result.routes.filter(r=>r.courseId==='engine'&&r.kind==='lesson').length,24);
 assert.ok(!result.routes.some(r=>r.path.includes('/junior/')));
 assert.equal(result.routes.find(r=>r.path==='/').kind,'home');
});
test('multi-course catalog scopes duplicate lesson IDs and excludes planned courses',()=>{
 const original=loadRegisteredCourse('babylon');
 const second={...original.descriptor,id:'other',title:'Fixture',curriculumRoot:'courses/other/curriculum'};
 const planned={...second,id:'future',status:'planned'};
 const directory=new Map([['babylon',original.descriptor],['other',second],['future',planned]]);
 const courses=new Map([['babylon',original],['other',{...original,descriptor:second,version:'1.0.0'}]]);
 const result=createPlatformCatalog(directory,courses);
 assert.deepEqual(result.courses.map(c=>c.id),['babylon','other']);
 const nav=courseNavigationEntries(result);
 assert.deepEqual(nav.map(c=>c.id),['babylon','other']);
 assert.equal(nav[0].program.to,'/courses/babylon/beginner/');
 assert.equal(nav[1].program.to,'/courses/other/beginner/');
 assert.equal(nav[1].version.label,'Babylon.js 1.0.0');
 assert.equal(nav[1].version.to,'/courses/other/versions/');
 assert.throws(()=>courseNavigationEntries({...result,routes:result.routes.filter(r=>r.path!==nav[1].version.to)}),/Missing course navigation destination/);
 assert.equal(result.byLesson.size,144);
 assert.equal(result.routes.filter(r=>r.kind==='lesson').length,144);
 assert.equal(new Set(result.routes.map(r=>r.id)).size,result.routes.length);
 const lesson=original.curriculum.registries[0].modules[0].lessons[0];
 assert.notEqual(result.byLesson.get('babylon:'+lesson.id).route.path,result.byLesson.get('other:'+lesson.id).route.path);
 assert.throws(()=>createPlatformCatalog(directory,new Map([['babylon',original]])),/Loaded course set/);
 assert.throws(()=>createPlatformCatalog(directory,new Map([...courses,['future',original]])),/Loaded course set/);
});
test('route contract rejects reserved levels and invalid aliases',()=>{
 for(const level of ['learn','roadmap','versions','labs','projects','..','a/b'])assert.throws(()=>courseLevelRoute('babylon',level));
 assert.throws(()=>courseSectionRoute('babylon','unexpected'));
 const platform=loadPlatformCatalog();
 assert.throws(()=>createLegacyAliases(platform,'babylon',[{id:'learning',url:'../learn/'}]),/Invalid legacy route/);
 assert.throws(()=>createLegacyAliases(platform,'babylon',[{id:'roadmap',url:'roadmap/'},{id:'roadmap',url:'roadmap/'}]),/Invalid legacy alias/);
});

test('compact catalog generation validates all published aliases before writing',t=>{
 const dir=mkdtempSync(join(tmpdir(),'platform-projection-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const output=pathToFileURL(dir+sep),platform=loadPlatformCatalog();
 const initial=generatePlatformCatalog({output,platform});
 const legacy=loadLegacyRouteManifest().map(route=>route.id==='roadmap'?{...route,id:'unmapped-roadmap'}:route);
 assert.throws(()=>generatePlatformCatalog({output,platform,legacyRoutes:legacy}),/Missing published legacy destination/);
 assert.deepEqual(JSON.parse(readFileSync(new URL('course-directory.json',output),'utf8')),initial.directory);
 assert.deepEqual(JSON.parse(readFileSync(new URL('course-navigation.json',output),'utf8')),initial.navigation);
 assert.equal(existsSync(new URL('platform-catalog.json',output)),false);
});
