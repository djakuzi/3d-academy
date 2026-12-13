import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,readdirSync,rmSync,symlinkSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {planCourse,scaffoldCourse,parseCourseArgs} from '../../../scripts/platform/scaffold-course.mjs';
import {loadCourseDirectory,loadRegisteredCourse} from '../../../courses/load.mjs';
import {loadCurriculum} from '../../../packages/learning-core/load.mjs';

const data={id:'fixture-course',title:'Fixture',description:'Проверка генератора',technology:'Synthetic',language:'TypeScript',version:'0.1.0'};
function fixture(t){
 const base=mkdtempSync(join(tmpdir(),'academy-scaffold-'));
 t.after(()=>rmSync(base,{recursive:true,force:true}));
 const root=pathToFileURL(base+sep);
 const write=(name,value)=>{const file=join(base,name);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,JSON.stringify(value,null,2)+'\n');};
 write('courses/registry.json',{schemaVersion:1,courses:['existing']});
 write('courses/existing/course.json',{
  schemaVersion:1,id:'existing',title:'Existing',description:'Existing fixture',locale:'ru',status:'available',
  curriculumRoot:'courses/existing/curriculum',technology:{name:'Existing',language:'TypeScript',versionPolicy:{path:'courses/existing/versions.json',key:'version'}},
 });
 return {base,root};
}
test('dry run is deterministic, uses canonical validation and writes nothing',t=>{
 const {root,base}=fixture(t),registry=join(base,'courses/registry.json'),before=readFileSync(registry,'utf8');
 const first=planCourse(data,root);
 assert.deepEqual(scaffoldCourse(data,{root}),first);
 assert.equal(first.status,'planned');
 assert.equal(first.files.length,10);
 assert.deepEqual(JSON.parse(first.registry.after).courses,['existing',data.id]);
 assert.equal(readFileSync(registry,'utf8'),before);
 assert.deepEqual(readdirSync(join(base,'courses')).sort(),['existing','registry.json']);
});
test('apply creates only planned course files with six levels and no published evidence',t=>{
 const {root,base}=fixture(t);
 const expected=planCourse(data,root);
 const applied=scaffoldCourse(data,{root,apply:true});
 assert.deepEqual(applied,expected);
 for(const file of expected.files)assert.equal(readFileSync(join(base,file.path),'utf8'),file.content);
 const directory=loadCourseDirectory(root);
 assert.deepEqual([...directory.keys()],['existing',data.id]);
 assert.equal(directory.get(data.id).status,'planned');
 assert.throws(()=>loadRegisteredCourse(data.id,root),/not available/);
 const source=new URL(directory.get(data.id).curriculumRoot+'/',root);
 const {manifest,registries}=loadCurriculum(source);
 assert.deepEqual(manifest.levels.map(l=>l.id),['beginner','junior','middle','senior','expert','boss']);
 assert.ok(manifest.levels.every(l=>l.status==='planned'));
 assert.equal(registries.length,6);
 assert.ok(registries.every(r=>r.modules.length===0));
 assert.deepEqual(JSON.parse(readFileSync(join(base,'courses',data.id,'learning-versions.json'),'utf8')).history,[]);
 assert.equal(existsSync(join(base,'courses/.scaffold-course.lock')),false);
 assert.throws(()=>scaffoldCourse(data,{root,apply:true}),/already exists/);
 assert.equal(readFileSync(join(base,'courses/registry.json'),'utf8'),expected.registry.after);
});
test('invalid input, existing directory, dangling symlink and lock fail without overwriting',t=>{
 const {root,base}=fixture(t),registry=join(base,'courses/registry.json'),before=readFileSync(registry,'utf8');
 for(const patch of [{id:'../escape'},{id:'a/b'},{id:'existing'},{id:'x\n'},{title:' '},{version:''}]){
  assert.throws(()=>scaffoldCourse({...data,...patch},{root,apply:true}));
 }
 const target=join(base,'courses',data.id);
 mkdirSync(target);writeFileSync(join(target,'keep.txt'),'keep');
 assert.throws(()=>scaffoldCourse(data,{root,apply:true}),/already exists/);
 assert.equal(readFileSync(join(target,'keep.txt'),'utf8'),'keep');
 rmSync(target,{recursive:true});
 symlinkSync(join(base,'missing'),target);
 assert.throws(()=>planCourse(data,root),/already exists/);
 const lock=join(base,'courses/.scaffold-course.lock');
 mkdirSync(lock);writeFileSync(join(lock,'owner'),'other writer');
 assert.throws(()=>scaffoldCourse({...data,id:'another'},{root,apply:true}),/EEXIST/);
 assert.equal(readFileSync(join(lock,'owner'),'utf8'),'other writer');
 assert.equal(readFileSync(registry,'utf8'),before);
});
test('registry and courses symlinks are rejected rather than written through',t=>{
 const {root,base}=fixture(t),registry=join(base,'courses/registry.json'),external=join(base,'outside.json');
 const before=readFileSync(registry,'utf8');
 writeFileSync(external,before);rmSync(registry);symlinkSync(external,registry);
 assert.throws(()=>scaffoldCourse(data,{root,apply:true}),/Expected real courses directory and registry file/);
 assert.equal(readFileSync(external,'utf8'),before);
});
test('CLI argument parser rejects implicit activation and ambiguous arguments',()=>{
 const args=Object.entries(data).flatMap(([key,value])=>['--'+key,value]);
 assert.deepEqual(parseCourseArgs(args),{options:data,apply:false});
 assert.deepEqual(parseCourseArgs([...args,'--apply']),{options:data,apply:true});
 for(const bad of [['--id'],['--id','--apply'],['--id','a','--id','b'],['--apply','--apply'],['--available'],['--root','/tmp']])assert.throws(()=>parseCourseArgs(bad));
});
