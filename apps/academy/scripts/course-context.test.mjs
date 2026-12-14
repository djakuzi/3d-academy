import test from 'node:test';
import assert from 'node:assert/strict';
import {createCourseContext} from '../src/integrations/courseContextModel.ts';
import {routeCourseId,normalizeCourseRoute} from '../src/core/courseRouteScope.ts';
import {createCourseContextRegistry} from '../src/integrations/courseContextRegistry.ts';
import {createCourseSnapshot} from '../../../packages/learning-core/snapshot.mjs';
import {loadRegisteredCourse} from '../../../courses/load.mjs';

test('route scope normalizes deployment-prefixed and app-relative router paths',()=>{
 for(const base of ['/fixture/','/3d-academy/','/babylon-js-ai/','/']){
  for(const path of ['/',base,base.slice(0,-1)||'/'])assert.equal(routeCourseId(path,base),null);
  for(const coursePath of ['/courses/babylon/','/courses/babylon/learn/beginner/example/','/courses/babylon/roadmap']){
   const canonical=coursePath.endsWith('/')?coursePath:coursePath+'/';
   for(const path of [coursePath,base+coursePath.slice(1)]){
    assert.equal(routeCourseId(path,base),'babylon',path);
    assert.equal(normalizeCourseRoute(path,base),canonical,path);
   }
  }
  assert.equal(routeCourseId(base+'courses/other/beginner/',base),'other');
  for(const path of [base+'courses/',base+'docs/','/other/courses/babylon/',base+'courses/../',base+'courses/Babylon/',base+'courses/babylon%2Fother/','/beginner/','/roadmap/'])assert.equal(routeCourseId(path,base),null,path);
 }
});
test('course context isolates catalog, routes, presentation and evidence for identical lesson IDs',()=>{
 const original=loadRegisteredCourse('babylon');
 const second={...original.descriptor,id:'other',title:'Other renderer'};
 const curriculum=structuredClone(original.curriculum);
 const local=curriculum.registries[0].modules[0].lessons[0];
 local.title='Other lesson';
 const copy={searchPlaceholder:'Buffers…',levels:{}};
 const policy={version:'1.0.0',languageVersion:'5.0.0',verifiedLevels:['beginner'],hasEvidence:true};
 const a=createCourseContext(original.descriptor,createCourseSnapshot('babylon',original.curriculum),copy,policy);
 const b=createCourseContext(second,createCourseSnapshot('other',curriculum),copy,{...policy,verifiedLevels:[],hasEvidence:false});
 assert.notEqual(a.catalog.byId.get(local.id).title,b.catalog.byId.get(local.id).title);
 assert.notEqual(a.routes.lesson(local),b.routes.lesson(local));
 assert.ok(a.lessonPaths.has(a.routes.lesson(local)));
 assert.ok(!a.lessonPaths.has(b.routes.lesson(local)));
 assert.ok(b.lessonPaths.has(b.routes.lesson(local)));
 assert.equal(b.lessonPaths.size,72);
 assert.equal(b.searchPath,'/search/courses/other/search-index.json');
 assert.equal(b.presentation(b.catalog.levels.get('beginner')).title,'Other renderer — Beginner');
 assert.equal(a.version('beginner').verified,true);
 assert.equal(a.version('junior').verified,false);
 assert.equal(b.version().verified,false);
 assert.equal(b.version('beginner').href,'/courses/other/versions/');
 assert.throws(()=>createCourseContext(second,createCourseSnapshot('babylon',original.curriculum),copy,policy),/snapshot identity/);
});

test('context registry rejects missing, duplicate, foreign and mismatched adapters before route resolution',()=>{
 const course=loadRegisteredCourse('babylon');
 const snapshot=createCourseSnapshot('babylon',course.curriculum);
 const context=createCourseContext(course.descriptor,snapshot,{searchPlaceholder:'Search',levels:{}},
  {version:course.version,languageVersion:'5.9.3',verifiedLevels:[],hasEvidence:false});
 const adapter={courseId:'babylon',context};
 const registry=createCourseContextRegistry([adapter],['babylon']);
 assert.equal(registry.get('babylon'),context);
 assert.equal(registry.get('other'),null);
 assert.equal(registry.resolve('/fixture/courses/other/','/fixture/').context,null);
 assert.equal(registry.resolve('/fixture/courses/','/fixture/').context,null);
 assert.equal(registry.require('/fixture/courses/babylon/','/fixture/','babylon'),context);
 assert.throws(()=>registry.require('/fixture/courses/babylon/','/fixture/','other'),/Missing or mismatched course context/);
 assert.throws(()=>registry.require('/fixture/','/fixture/'),/resolved=none/);
 assert.throws(()=>createCourseContextRegistry([adapter],['babylon','other']),/Missing course context registration/);
 assert.throws(()=>createCourseContextRegistry([adapter,adapter],['babylon']),/Duplicate course context/);
 assert.throws(()=>createCourseContextRegistry([adapter],['other']),/outside implemented course scope/);
 assert.throws(()=>createCourseContextRegistry([{...adapter,courseId:'other'}],['other']),/identity mismatch/);
 assert.throws(()=>createCourseContextRegistry([adapter],['babylon','babylon']),/Duplicate implemented context/);
 assert.ok(Object.isFrozen(registry));
});
