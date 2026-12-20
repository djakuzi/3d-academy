import test from 'node:test';
import assert from 'node:assert/strict';
import {loadRegisteredCourse,loadPlatformCatalog} from '../../../../courses/load.mjs';
import {createMultiCourseFixture} from '../multi-course-fixture.mjs';
import {rmSync} from 'node:fs';
import {buildRouteManifest,availableSearchIds,buildLearningRouteInventory,buildImplementedRouteManifest,loadRouteManifest} from './route-manifest.mjs';
const load=()=>loadRegisteredCourse('babylon').curriculum;
test('all 78 existing routes, including Transform Studio, are represented',()=>{
 const {manifest,registries}=load();const routes=buildRouteManifest(manifest,registries);
 assert.equal(routes.length,78);assert.equal(new Set(routes.map(r=>r.url)).size,78);
 for(const url of ['', 'beginner/','roadmap/','versions/','learn/','labs/transform/'])assert.ok(routes.some(r=>r.url===url));
 assert.equal(availableSearchIds(routes).length,72);
 for(const r of registries)for(const m of r.modules)for(const l of m.lessons){
  assert.deepEqual(routes.find(route=>route.id===l.id),{id:l.id,url:'learn/beginner/'+l.id+'/',source:'beginner/'+m.id+'/'+l.id+'.mdx'});
 }
});
test('new available level adds catalog and available lessons only',()=>{
 const {manifest,registries}=load();manifest.levels[1].status='available';
 const make=(suffix,status)=>({id:'junior-fixture-'+suffix,level:'junior',module:'fixture',title:'Fixture',outcomes:['Test'],prerequisites:[],status});
 registries.push({schemaVersion:1,level:'junior',modules:[{id:'fixture',title:'Fixture',lessons:[make('a','ready'),make('b','review'),make('c','planned')]}]});
 const routes=buildRouteManifest(manifest,registries);
 assert.equal(routes.length,81);
 assert.ok(routes.some(r=>r.url==='junior/'));
 assert.ok(routes.some(r=>r.url==='learn/junior/junior-fixture-b/'));
 assert.ok(!routes.some(r=>r.id==='junior-fixture-c'||r.url==='middle/'));
 assert.equal(availableSearchIds(routes).length,74);
});

test('learner route and search manifests contain no project resources',()=>{
 const {manifest,registries}=load();
 const routes=buildRouteManifest(manifest,registries);
 assert.equal(routes.length,78);
 assert.ok(routes.every(r=>!r.url.startsWith('docs/')&&r.scope!=='project'));
 assert.ok(routes.every(r=>!r.url.startsWith('project-sources/')&&r.url!=='project-search.json'));
 assert.equal(availableSearchIds(routes).length,72);
 assert.ok(availableSearchIds(routes).every(id=>!id.startsWith('project-doc:')));
});

test('implemented route manifest includes scoped second-course routes without mutating Babylon aliases',t=>{
 const {manifest,registries}=load();
 const legacy=buildRouteManifest(manifest,registries);
 const baseline=buildImplementedRouteManifest(buildLearningRouteInventory(loadPlatformCatalog(),legacy));
 assert.deepEqual(baseline,loadRouteManifest());
 assert.equal(baseline.length,186);
 const fixture=createMultiCourseFixture();
 t.after(()=>rmSync(fixture.workspace,{recursive:true,force:true}));
 const platform=loadPlatformCatalog(fixture.root);
 const multi=buildImplementedRouteManifest(buildLearningRouteInventory(platform,legacy));
 const added=multi.filter(route=>route.id.startsWith('course:'+fixture.courseId+':'));
 const expected=platform.routes.filter(route=>route.courseId===fixture.courseId).map(route=>({
  id:route.id,url:route.path.slice(1),...(route.source?{source:route.source}:{}),
 }));
 assert.deepEqual([...added].sort((a,b)=>a.id.localeCompare(b.id)),expected.sort((a,b)=>a.id.localeCompare(b.id)));
 assert.equal(added.length,7);
 assert.deepEqual(multi.filter(route=>!route.id.startsWith('course:'+fixture.courseId+':')),baseline.filter(route=>!route.url.startsWith('courses/engine/')));
 assert.deepEqual(multi.filter(route=>route.redirectTo),baseline.filter(route=>route.redirectTo));
 assert.ok(multi.every(route=>!route.url.includes('future-fixture')));
 assert.equal(new Set(multi.map(route=>route.id)).size,multi.length);
 assert.equal(new Set(multi.map(route=>route.url)).size,multi.length);
 assert.equal(availableSearchIds(multi).length,74);
 for(const id of fixture.lessonIds){
  assert.ok(availableSearchIds(multi).includes(id));
  assert.ok(availableSearchIds(multi).includes('course:'+fixture.courseId+':lesson:'+id));
 }
});

test('all course routes require a canonical destination after completed migration',()=>{
 const {manifest,registries}=load();
 const legacy=buildRouteManifest(manifest,registries),platform=loadPlatformCatalog();
 const {canonical,redirects}=buildLearningRouteInventory(platform,legacy);
 assert.deepEqual(canonical.find(r=>r.id==='home'),{id:'home',url:''});
 assert.ok(canonical.filter(r=>r.id!=='home').every(r=>r.url.startsWith('courses/babylon/')||r.url.startsWith('courses/engine/')));
 assert.equal(redirects.length,77);
 assert.throws(()=>buildLearningRouteInventory(platform,[...legacy,{id:'unknown',url:'unknown/'}]),/Missing canonical course route: unknown/);
});
