import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync,existsSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {scaffoldCourse} from '../../../scripts/platform/scaffold-course.mjs';
import {planCurriculum,scaffoldCurriculum,parseCurriculumArgs} from '../../../scripts/platform/scaffold-curriculum.mjs';
import {loadCurriculum} from '../../../packages/learning-core/load.mjs';
import {loadPlatformCatalog} from '../../../courses/load.mjs';

const data={course:'fixture',level:'junior',module:'input',title:'Ввод'};
const lesson={...data,id:'keyboard',title:'Клавиатура',outcome:['Обработать ввод']};
function fixture(t){
 const base=mkdtempSync(join(tmpdir(),'academy-curriculum-'));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 const root=pathToFileURL(base+sep);
 const courses=join(base,'courses');
 mkdirSync(join(courses,'existing'),{recursive:true});
 writeFileSync(join(courses,'registry.json'),JSON.stringify({schemaVersion:1,courses:['existing']}));
 writeFileSync(join(courses,'existing/course.json'),JSON.stringify({schemaVersion:1,id:'existing',title:'Existing',description:'Fixture',locale:'ru',status:'planned',curriculumRoot:'courses/existing/curriculum',technology:{name:'Existing',language:'TypeScript',versionPolicy:{path:'courses/existing/versions.json',key:'version'}}}));
 scaffoldCourse({id:'fixture',title:'Fixture',description:'Fixture',technology:'Synthetic',language:'TypeScript',version:'0.1.0'},{root,apply:true});
 const curriculum=join(courses,'fixture/curriculum');
 return {base,root,curriculum,registry:join(curriculum,'junior/registry.json')};
}
test('dry run is deterministic; apply appends module and planned lesson without MDX',t=>{
 const {root,curriculum,registry}=fixture(t),before=readFileSync(registry,'utf8');
 const plan=planCurriculum('module',data,root);
 assert.deepEqual(scaffoldCurriculum('module',data,{root}),plan);
 assert.equal(readFileSync(registry,'utf8'),before);
 assert.deepEqual(scaffoldCurriculum('module',data,{root,apply:true}),plan);
 const next=scaffoldCurriculum('lesson',lesson,{root,apply:true});
 assert.equal(next.entry.id,'junior-input-keyboard');
 assert.equal(next.entry.status,'planned');
 assert.equal(existsSync(join(curriculum,'junior/input/junior-input-keyboard.mdx')),false);
 const {manifest,registries}=loadCurriculum(pathToFileURL(curriculum+sep));
 assert.ok(manifest.levels.every(l=>l.status==='planned'));
 assert.deepEqual(registries.find(r=>r.level==='junior').modules[0].lessons,[next.entry]);
 assert.throws(()=>scaffoldCurriculum('lesson',lesson,{root,apply:true}),/already exists/);
 assert.equal(readFileSync(registry,'utf8'),next.registry.after);
});
test('missing planned level registry can be created without changing manifest',t=>{
 const {root,curriculum,registry}=fixture(t);
 const manifest=readFileSync(join(curriculum,'levels.json'),'utf8');
 rmSync(join(curriculum,'junior'),{recursive:true});
 assert.equal(planCurriculum('module',data,root).registry.before,null);
 assert.equal(existsSync(registry),false);
 scaffoldCurriculum('module',data,{root,apply:true});
 assert.equal(JSON.parse(readFileSync(registry,'utf8')).modules[0].id,'input');
 assert.equal(readFileSync(join(curriculum,'levels.json'),'utf8'),manifest);
});
test('dependency order and duplicate prerequisites use canonical validation',t=>{
 const {root,registry}=fixture(t);
 scaffoldCurriculum('module',data,{root,apply:true});
 const first=scaffoldCurriculum('lesson',lesson,{root,apply:true});
 const before=readFileSync(registry,'utf8');
 for(const prerequisites of [['junior-input-missing'],[first.entry.id,first.entry.id]]){
  assert.throws(()=>scaffoldCurriculum('lesson',{...lesson,id:'mouse',prerequisite:prerequisites},{root,apply:true}),/prerequisite/);
  assert.equal(readFileSync(registry,'utf8'),before);
 }
 const second=scaffoldCurriculum('lesson',{...lesson,id:'mouse',prerequisite:[first.entry.id]},{root,apply:true});
 assert.deepEqual(second.entry.prerequisites,[first.entry.id]);
 assert.deepEqual(JSON.parse(readFileSync(registry,'utf8')).modules[0].lessons.map(l=>l.id),[first.entry.id,second.entry.id]);
});
test('unsafe inputs, existing sources, registry symlink and shared lock fail closed',t=>{
 const {base,root,curriculum,registry}=fixture(t);
 for(const patch of [{course:'../escape'},{level:'unknown'},{module:'a/b'},{status:'ready'}])assert.throws(()=>scaffoldCurriculum('module',{...data,...patch},{root,apply:true}));
 scaffoldCurriculum('module',data,{root,apply:true});
 const before=readFileSync(registry,'utf8');
 const source=join(curriculum,'junior/input');
 mkdirSync(source);
 writeFileSync(join(source,'junior-input-keyboard.mdx'),'existing source');
 assert.throws(()=>scaffoldCurriculum('lesson',lesson,{root,apply:true}),/source already exists/);
 assert.equal(readFileSync(join(source,'junior-input-keyboard.mdx'),'utf8'),'existing source');
 const lock=join(base,'courses/.scaffold-course.lock');
 mkdirSync(lock);
 assert.throws(()=>scaffoldCurriculum('lesson',lesson,{root,apply:true}),/EEXIST/);
 rmSync(lock,{recursive:true});
 assert.equal(readFileSync(registry,'utf8'),before);
 const external=join(base,'external.json');
 writeFileSync(external,before);rmSync(registry);symlinkSync(external,registry);
 assert.throws(()=>scaffoldCurriculum('lesson',lesson,{root,apply:true}),/Expected regular file/);
 assert.equal(readFileSync(external,'utf8'),before);
});
test('CLI allows repeated outcomes and dependencies but no implicit activation',()=>{
 assert.deepEqual(parseCurriculumArgs(['lesson','--id','x','--outcome','a','--outcome','b','--prerequisite','previous','--apply']),{kind:'lesson',options:{id:'x',outcome:['a','b'],prerequisite:['previous']},apply:true});
 for(const args of [['level'],['lesson','--status','ready'],['module','--outcome','x'],['module','--course','a','--course','b'],['lesson','--apply','--apply']])assert.throws(()=>parseCurriculumArgs(args));
});

test('long generated lesson IDs can be referenced as prerequisites',t=>{
 const {root}=fixture(t),module='m'.repeat(64),id='l'.repeat(64);
 scaffoldCurriculum('module',{...data,module},{root,apply:true});
 const first=scaffoldCurriculum('lesson',{...lesson,module,id},{root,apply:true});
 assert.ok(first.entry.id.length>64);
 const second=scaffoldCurriculum('lesson',{...lesson,module,id:'next',prerequisite:[first.entry.id]},{root,apply:true});
 assert.deepEqual(second.entry.prerequisites,[first.entry.id]);
});
test('planned additions to an available course do not add public lesson routes',t=>{
 const {base,root,curriculum,registry}=fixture(t);
 const descriptorPath=join(base,'courses/fixture/course.json');
 const descriptor=JSON.parse(readFileSync(descriptorPath,'utf8'));
 writeFileSync(descriptorPath,JSON.stringify({...descriptor,status:'available'}));
 const manifestPath=join(curriculum,'levels.json');
 const manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
 manifest.levels.find(l=>l.id==='junior').status='available';
 writeFileSync(manifestPath,JSON.stringify(manifest));
 const before=loadPlatformCatalog(root).routes;
 scaffoldCurriculum('module',data,{root,apply:true});
 const first=scaffoldCurriculum('lesson',lesson,{root,apply:true});
 assert.deepEqual(loadPlatformCatalog(root).routes,before);
 assert.equal(JSON.parse(readFileSync(registry,'utf8')).modules[0].lessons[0].status,'planned');
 assert.equal(first.entry.id,'junior-input-keyboard');
});
