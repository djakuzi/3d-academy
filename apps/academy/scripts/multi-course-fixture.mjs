// PF14 data fixture: a separate temporary repository, never a production course.
// A future isolated renderer build may consume the same synthetic source.
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {loadRegisteredCourse} from '../../../courses/load.mjs';
import {lessonSlug,lessonSource} from '../../../packages/learning-core/core.mjs';

export const fixtureCourseId='engine-fixture';
export const fixtureMarker='pf14syntheticcoursemarker';
export function createMultiCourseFixture(){
 const original=loadRegisteredCourse('babylon');
 const workspace=mkdtempSync(join(tmpdir(),'academy-pf14-'));
 const repository=join(workspace,'repository');
 const root=pathToFileURL(repository+'/');
 const write=(relative,content)=>{
  const target=join(repository,relative);
  mkdirSync(dirname(target),{recursive:true});
  writeFileSync(target,content,{flag:'wx'});
 };
 const json=(relative,data)=>write(relative,JSON.stringify(data,null,2)+'\n');
 try{
  json('courses/registry.json',{schemaVersion:1,courses:['babylon',fixtureCourseId,'future-fixture']});
  json('courses/babylon/course.json',original.descriptor);
  json(original.descriptor.technology.versionPolicy.path,{[original.descriptor.technology.versionPolicy.key]:original.version});
  const destination=join(repository,original.descriptor.curriculumRoot);
  mkdirSync(dirname(destination),{recursive:true});
  cpSync(fileURLToPath(original.curriculumRoot),destination,{recursive:true,errorOnExist:true,force:false});
  const descriptor={
   schemaVersion:1,id:fixtureCourseId,title:'Synthetic renderer — QA only',
   description:'Synthetic fixture, not educational content.',locale:'ru',status:'available',
   curriculumRoot:'courses/'+fixtureCourseId+'/curriculum',
   technology:{name:'Synthetic renderer',language:'TypeScript',versionPolicy:{path:'courses/'+fixtureCourseId+'/versions.json',key:'renderer'}},
   standaloneLabs:[],
  };
  json('courses/'+fixtureCourseId+'/course.json',descriptor);
  json(descriptor.technology.versionPolicy.path,{renderer:'0.1.0',typescript:'5.9.3',history:[]});
  json('courses/future-fixture/course.json',{
   ...descriptor,id:'future-fixture',title:'Planned fixture',status:'planned',
   curriculumRoot:'courses/future-fixture/curriculum',
   technology:{...descriptor.technology,versionPolicy:{path:'courses/future-fixture/versions.json',key:'renderer'}},
  });
  const sourceModule=original.curriculum.registries[0].modules[0];
  const lessons=sourceModule.lessons.slice(0,2).map((lesson,index)=>({
   ...lesson,title:'Fixture lesson '+(index+1),outcomes:['Synthetic verification only'],
   prerequisites:index?[sourceModule.lessons[0].id]:[],status:'ready',
  }));
  assert.equal(lessons.length,2);
  assert.notEqual(lessons[0].title,sourceModule.lessons[0].title);
  const manifest={schemaVersion:1,levels:original.curriculum.manifest.levels.map(level=>({
   ...level,description:'Synthetic fixture '+level.id,status:level.id==='beginner'?'available':'planned',
  }))};
  const registry={schemaVersion:1,level:'beginner',modules:[{id:sourceModule.id,title:'Fixture module',lessons}]};
  const prefix=descriptor.curriculumRoot+'/';
  json(prefix+'levels.json',manifest);
  json(prefix+'beginner/registry.json',registry);
  write(prefix+'index.md','---\ntitle: Synthetic fixture\nslug: /\n---\n\n# Synthetic fixture\n\nNot educational content.\n');
  for(const [index,lesson] of lessons.entries()){
   write(prefix+lessonSource(lesson),[
    '---','title: '+lesson.title,'slug: '+lessonSlug(lesson),'sidebar_position: '+(index+1),'---','',
    "import LessonPrerequisites from '@site/src/components/education/LessonPrerequisites';",
    "import LessonProgress from '@site/src/components/education/LessonProgress';",'',
    '# '+lesson.title,'','<LessonPrerequisites id="'+lesson.id+'" />','',
    'Synthetic QA only. '+fixtureMarker+(index+1),'',
    '<LessonProgress id="'+lesson.id+'" />','',
   ].join('\n'));
  }
  return {workspace,repository,root,courseId:fixtureCourseId,lessonIds:lessons.map(l=>l.id)};
 }catch(error){rmSync(workspace,{recursive:true,force:true});throw error;}
}
