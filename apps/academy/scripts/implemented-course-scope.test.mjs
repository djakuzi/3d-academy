import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assertImplementedCourseScope} from './implemented-course-scope.mjs';
import {courseRegistrations} from '../course-registration.mjs';
import {loadRegisteredCourse} from '../../../courses/load.mjs';
import {loadRouteManifest,availableSearchIds} from './routes/route-manifest.mjs';
import {buildSearchIndexes} from './search-index.mjs';
import {generateCurriculum} from './generators/generate-curriculum.mjs';

test('production course consumers agree on the registered course set',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'course-consumers-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const output=pathToFileURL(dir+sep);
 const course=loadRegisteredCourse('babylon');
 assert.deepEqual(assertImplementedCourseScope(),['babylon','engine']);
 const snapshot=generateCurriculum({output}).get('babylon');
 assert.deepEqual(snapshot,{schemaVersion:1,courseId:'babylon',...course.curriculum});
 assert.deepEqual(JSON.parse(readFileSync(new URL('courses/babylon.json',output),'utf8')),snapshot);
 const directory=JSON.parse(readFileSync(new URL('course-directory.json',output),'utf8'));
 assert.equal(directory.schemaVersion,1);assert.equal(directory.courses.length,2);
 assert.equal(directory.courses[0].href,'/courses/babylon/');
 assert.equal(directory.courses[0].readyLessons,72);
 assert.deepEqual(Object.keys(directory.courses[0]).sort(),['id','title','description','href','technology','availableLessons','readyLessons','levelCount'].sort());
 const routes=loadRouteManifest();
 const navigation=JSON.parse(readFileSync(new URL('course-navigation.json',output),'utf8'));
 assert.equal(navigation.schemaVersion,1);
 assert.deepEqual(navigation.courses.map(c=>c.id),['babylon','engine']);
 const nav=navigation.courses[0];
 assert.equal(nav.program.label,'Beginner');
 for(const href of [nav.href,nav.program.to,nav.learn.to,nav.roadmap.to,nav.version.to])assert.ok(routes.some(r=>'/'+r.url===href&&!r.redirectTo),href);
 assert.equal(nav.version.label,'Babylon.js '+course.version);
 const index=(await buildSearchIndexes({output})).get('babylon');
 assert.equal(routes.length,186);
 assert.equal(availableSearchIds(routes).length,96);
 assert.deepEqual(Object.keys(index.lessons).sort(),availableSearchIds(routes).filter(id=>!id.startsWith('course:engine:')));
 assert.ok(Object.values(index.lessons).every(text=>typeof text==='string'&&text.trim()));
 assert.equal(Object.keys(JSON.parse(readFileSync(new URL('search-index.json',output),'utf8')).lessons).length,72);
 assert.deepEqual(JSON.parse(readFileSync(new URL('search/courses/babylon/search-index.json',output),'utf8')),index);
});
test('route scope rejects unimplemented available courses without restricting individual course loading',t=>{
 const dir=mkdtempSync(join(tmpdir(),'course-compat-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const root=pathToFileURL(dir+sep);
 const write=(path,data)=>{const file=join(dir,path);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,JSON.stringify(data));};
 const course=loadRegisteredCourse('babylon');
 const babylonRegistration=courseRegistrations.filter(registration=>registration.courseId==='babylon');
 write('courses/registry.json',{schemaVersion:1,courses:['babylon','engine']});
 write('courses/babylon/course.json',course.descriptor);
 write(course.descriptor.technology.versionPolicy.path,{[course.descriptor.technology.versionPolicy.key]:course.version});
 write(course.descriptor.curriculumRoot+'/levels.json',course.curriculum.manifest);
 for(const registry of course.curriculum.registries)
  write(course.descriptor.curriculumRoot+'/'+registry.level+'/registry.json',registry);
 const engine={...course.descriptor,id:'engine',title:'Fixture',curriculumRoot:'courses/engine/curriculum',status:'planned'};
 write('courses/engine/course.json',engine);
 assert.deepEqual(assertImplementedCourseScope(root,babylonRegistration),['babylon']);
 write('courses/engine/course.json',{...engine,status:'available'});
 assert.throws(()=>assertImplementedCourseScope(root,babylonRegistration),/implemented Academy route scope/);
 assert.equal(loadRegisteredCourse('babylon',root).descriptor.id,'babylon');
 const adapter={courseId:'engine',docsPluginId:'engine',sidebarPath:'./sidebars/engine.ts',overviewComponent:'@site/src/components/platform/PlatformEntryPage.tsx'};
 const registrations=[...babylonRegistration,adapter];
 assert.deepEqual(assertImplementedCourseScope(root,registrations),['babylon','engine']);
 // Registry membership alone is not sufficient for generators and routes.
 for(const [patch,error] of [
  [{docsPluginId:'default'},/Invalid renderer docs plugin identity/],
  [{sidebarPath:'./sidebars.ts'},/Invalid or duplicate renderer sidebar/],
  [{overviewComponent:undefined},/Missing or invalid course overview registration/],
 ])assert.throws(()=>assertImplementedCourseScope(root,[...babylonRegistration,{...adapter,...patch}]),error);
 assert.throws(()=>assertImplementedCourseScope(root,[...registrations,adapter]),/Duplicate renderer course/);
 write('courses/engine/course.json',engine);
 assert.throws(()=>assertImplementedCourseScope(root,registrations),/Renderer outside available course scope/);
});
