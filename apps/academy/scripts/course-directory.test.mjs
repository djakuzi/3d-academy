import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createCourseDirectory,courseRoute,courseLessonKey,courseLessonRoute} from '../../../courses/course-core.mjs';
import {loadCourseDirectory,loadRegisteredCourse} from '../../../courses/load.mjs';
import {createCatalog,lessonRoute} from '../../../packages/learning-core/core.mjs';
import {loadCurriculum} from '../../../packages/learning-core/load.mjs';
import {learningVersions} from './curriculum/learning-versions.mjs';

test('registered courses reuse their original curricula and version policies',()=>{
 const directory=loadCourseDirectory();
 assert.deepEqual([...directory.values()].filter(item=>item.status==='available').map(item=>item.id),['babylon','engine']);
 const course=loadRegisteredCourse('babylon');
 assert.equal(course.version,learningVersions.babylon);
 assert.deepEqual(course.curriculum,loadCurriculum(course.curriculumRoot));
 const c=createCatalog(course.curriculum.manifest,course.curriculum.registries);
 assert.equal(c.levels.size,6);
 assert.equal(c.readyIds.size,72);
 for(const lesson of c.lessons){
  assert.equal(courseLessonRoute('babylon',lesson),'/courses/babylon'+lessonRoute(lesson));
  assert.equal(courseLessonKey('babylon',lesson.id),'babylon:'+lesson.id);
 }
 const engine=loadRegisteredCourse('engine');
 assert.equal(engine.curriculum.registries.length,6);
 assert.equal(engine.curriculum.registries[0].modules.length,10);
 assert.equal(engine.curriculum.registries[0].modules.flatMap(module=>module.lessons).length,24);
});
test('directory rejects collisions, unsafe paths and missing descriptors',()=>{
 const one=loadCourseDirectory().get('babylon');
 const other={...one,id:'engine',curriculumRoot:'courses/engine/curriculum'};
 const registry={schemaVersion:1,courses:['babylon','engine']};
 assert.deepEqual([...createCourseDirectory(registry,[other,one]).keys()],['babylon','engine']);
 for(const [r,items] of [
  [{...registry,courses:['babylon','babylon']},[one]],
  [{...registry,courses:['../engine']},[other]],
  [registry,[one]],
  [registry,[one,one]],
  [registry,[one,{...other,curriculumRoot:one.curriculumRoot}]],
  [registry,[one,{...other,curriculumRoot:'../engine'}]],
  [registry,[one,{...other,technology:{...other.technology,versionPolicy:{path:'../version.json',key:'version'}}}]],
  [registry,[one,{...other,status:'ready'}]],
 ])assert.throws(()=>createCourseDirectory(r,items));
 assert.throws(()=>courseRoute('..'));
 assert.throws(()=>courseLessonKey('babylon','a:b'));
});
test('two fixture courses can share local lesson IDs without sharing identity or source',t=>{
 const dir=mkdtempSync(join(tmpdir(),'course-directory-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const root=pathToFileURL(dir+sep);
 const write=(path,data)=>{const file=join(dir,path);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,JSON.stringify(data));};
 write('courses/registry.json',{schemaVersion:1,courses:['alpha','beta','future']});
 for(const id of ['alpha','beta','future']){
  const prefix='courses/'+id+'/';
  write(prefix+'course.json',{schemaVersion:1,id,title:id,description:id,locale:'ru',status:id==='future'?'planned':'available',curriculumRoot:prefix+'curriculum',technology:{name:id,language:'TypeScript',versionPolicy:{path:prefix+'versions.json',key:'version'}}});
  if(id==='future')continue;
  write(prefix+'versions.json',{version:id==='alpha'?'1.0.0':'2.0.0'});
  write(prefix+'curriculum/levels.json',{schemaVersion:1,levels:[{id:'beginner',title:'Beginner',description:'Fixture',status:'available'}]});
  write(prefix+'curriculum/beginner/registry.json',{schemaVersion:1,level:'beginner',modules:[{id:'first',title:'First',lessons:[{id:'beginner-first-a',level:'beginner',module:'first',title:id,status:'ready',outcomes:['Fixture'],prerequisites:[]}]}]});
 }
 const a=loadRegisteredCourse('alpha',root),b=loadRegisteredCourse('beta',root);
 assert.equal(a.version,'1.0.0');assert.equal(b.version,'2.0.0');
 const first=course=>createCatalog(course.curriculum.manifest,course.curriculum.registries).lessons[0];
 assert.equal(first(a).id,first(b).id);
 assert.notEqual(courseLessonKey('alpha',first(a).id),courseLessonKey('beta',first(b).id));
 assert.notEqual(courseLessonRoute('alpha',first(a)),courseLessonRoute('beta',first(b)));
 assert.notEqual(first(a).title,first(b).title);
 assert.throws(()=>loadRegisteredCourse('future',root),/not available/);
});
