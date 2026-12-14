import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync,existsSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runAcademy,help} from '../../../scripts/platform/academy.mjs';
import {scaffoldLab,planLab} from '../../../scripts/platform/scaffold-lab.mjs';
import {loadPlatformCatalog} from '../../../courses/load.mjs';
import {listModels} from './generators/generate-lab-models.mjs';

const course={id:'fixture',title:'Fixture',description:'Fixture',technology:'Synthetic',language:'TypeScript',version:'0.1.0'};
const module={course:'fixture',level:'beginner',module:'geometry',title:'Geometry'};
const lesson={...module,id:'points',title:'Points',outcome:'Construct points'};
const lab={course:'fixture',lesson:'beginner-geometry-points',id:'point-distance',title:'Point distance',objective:'Calculate distance',observation:'Distance changes with coordinate'};
const args=(kind,options,apply=false)=>[kind,...Object.entries(options).flatMap(([key,value])=>['--'+key,value]),...(apply?['--apply']:[])];
function fixture(t){
 const base=mkdtempSync(join(tmpdir(),'academy-cli-'));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 const root=pathToFileURL(base+sep),courses=join(base,'courses');
 mkdirSync(join(courses,'existing'),{recursive:true});
 writeFileSync(join(courses,'registry.json'),JSON.stringify({schemaVersion:1,courses:['existing']}));
 writeFileSync(join(courses,'existing/course.json'),JSON.stringify({schemaVersion:1,id:'existing',title:'Existing',description:'Fixture',locale:'ru',status:'planned',curriculumRoot:'courses/existing/curriculum',technology:{name:'Existing',language:'TypeScript',versionPolicy:{path:'courses/existing/versions.json',key:'version'}}}));
 runAcademy(args('course',course,true),{root});
 runAcademy(args('module',module,true),{root});
 runAcademy(args('lesson',lesson,true),{root});
 return {base,root};
}
test('unified CLI dispatches all four commands; lab dry run writes nothing',t=>{
 const {base,root}=fixture(t),registry=join(base,'courses/registry.json');
 const before=readFileSync(registry,'utf8');
 const first=runAcademy(args('lab',lab),{root});
 assert.equal(first.applied,false);
 assert.deepEqual(first.plan,planLab(lab,root));
 assert.equal(first.plan.status,'planned');
 assert.equal(existsSync(join(base,'courses/fixture/laboratories')),false);
 const actual=runAcademy(args('lab',lab,true),{root});
 assert.deepEqual(actual,{applied:true,plan:first.plan});
 assert.equal(readFileSync(join(base,actual.plan.files[0].path),'utf8'),first.plan.files[0].content);
 assert.equal(readFileSync(registry,'utf8'),before);
 assert.match(first.plan.files[0].content,/Статус: planned/);
 assert.equal(existsSync(join(base,'courses/.scaffold-course.lock')),false);
 assert.throws(()=>runAcademy(args('lab',lab,true),{root}),/already exists/);
});
test('lab plan does not add runtime models, registered labs or routes',t=>{
 const {base,root}=fixture(t);
 const labs=join(base,'courses/fixture/laboratories');
 mkdirSync(join(labs,'geometry'),{recursive:true});
 writeFileSync(join(labs,'geometry/model.ts'),'export const example=1;\n');
 const modelsRoot=pathToFileURL(labs+sep);
 const descriptor=join(base,'courses/fixture/course.json');
 const source=JSON.parse(readFileSync(descriptor,'utf8'));
 writeFileSync(descriptor,JSON.stringify({...source,status:'available'}));
 const routes=loadPlatformCatalog(root).routes;
 const before=readFileSync(descriptor,'utf8');
 scaffoldLab(lab,{root,apply:true});
 assert.deepEqual(listModels(modelsRoot),['geometry/model.ts']);
 assert.equal(readFileSync(descriptor,'utf8'),before);
 assert.deepEqual(loadPlatformCatalog(root).routes,routes);
});
test('invalid lesson, reserved IDs, existing plan and symlinks fail closed',t=>{
 const {base,root}=fixture(t);
 for(const patch of [{lesson:'unknown'},{course:'../escape'},{id:'a/b'},{title:' '},{status:'ready'}]){
  assert.throws(()=>scaffoldLab({...lab,...patch},{root,apply:true}));
 }
 const labs=join(base,'courses/fixture/laboratories');
 mkdirSync(join(labs,'planned'),{recursive:true});
 const target=join(labs,'planned',lab.id+'.md');
 writeFileSync(target,'keep');
 assert.throws(()=>scaffoldLab(lab,{root,apply:true}),/already exists/);
 assert.equal(readFileSync(target,'utf8'),'keep');
 rmSync(join(labs,'planned'),{recursive:true});
 const outside=join(base,'outside');mkdirSync(outside);
 symlinkSync(outside,join(labs,'planned'));
 assert.throws(()=>scaffoldLab(lab,{root,apply:true}),/Expected real directory/);
 assert.equal(existsSync(join(outside,lab.id+'.md')),false);
});
test('lab scaffold uses the same exclusive lock and rejects standalone lab IDs',t=>{
 const {base,root}=fixture(t),lock=join(base,'courses/.scaffold-course.lock');
 mkdirSync(lock);
 assert.throws(()=>scaffoldLab(lab,{root,apply:true}),/EEXIST/);
 rmSync(lock,{recursive:true});
 const descriptor=join(base,'courses/fixture/course.json');
 const source=JSON.parse(readFileSync(descriptor,'utf8'));
 writeFileSync(descriptor,JSON.stringify({...source,standaloneLabs:[lab.id]}));
 assert.throws(()=>planLab(lab,root),/already registered/);
});
test('unified help documents every command and rejects unknown options',()=>{
 for(const kind of ['course','module','lesson','lab'])assert.ok(help.includes('academy.mjs '+kind+' '));
 for(const argv of [[],['publish'],['lab','--available'],['lab','--id','a','--id','b'],['lab','--apply','--apply']])assert.throws(()=>runAcademy(argv));
});
