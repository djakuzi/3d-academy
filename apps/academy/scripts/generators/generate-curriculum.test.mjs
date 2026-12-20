import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { generateCurriculum, writeCourseSnapshots } from './generate-curriculum.mjs';
import { readCourseSnapshot,courseSnapshotFile } from '../../../../packages/learning-core/snapshot.mjs';
import { loadRegisteredCourse } from '../../../../courses/load.mjs';
import curriculumRoutes from '../../plugins/curriculum-routes.cjs';

function fixture(t) {
  const temp=mkdtempSync(join(tmpdir(),'academy-snapshot-'));
  t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const root=pathToFileURL(temp+'/');
  const output=new URL('generated/',root);
  const manifest=JSON.parse(readFileSync(new URL('../../../../courses/babylon/curriculum/levels.json',import.meta.url),'utf8'));
  const beginner=JSON.parse(readFileSync(new URL('../../../../courses/babylon/curriculum/beginner/registry.json',import.meta.url),'utf8'));
  const junior={schemaVersion:1,level:'junior',modules:[{id:'fixture',title:'Fixture',lessons:[{
    id:'junior-fixture-a',module:'fixture',level:'junior',title:'Fixture',status:'ready',outcomes:['Fixture'],prerequisites:[beginner.modules[0].lessons[0].id]
  }]}]};
  function write(path,data) {writeFileSync(new URL(path,root),JSON.stringify(data));}
  mkdirSync(new URL('beginner/',root));
  write('levels.json',manifest);write('beginner/registry.json',beginner);
  return {root,output,manifest,junior,write};
}

test('snapshot discovers an added registry and removes stale generated entries',t=>{
  const {root,output,manifest,junior,write}=fixture(t);
  const first=generateCurriculum({root,output,courseId:'fixture'}).get('fixture');
  assert.equal(first.registries.length,1);
  manifest.levels[1].status='available';
  mkdirSync(new URL('junior/',root));
  write('levels.json',manifest);write('junior/registry.json',junior);
  const second=generateCurriculum({root,output,courseId:'fixture'}).get('fixture');
  assert.equal(second.registries.length,2);
  const persisted=JSON.parse(readFileSync(new URL(courseSnapshotFile('fixture'),output),'utf8'));
  assert.deepEqual(persisted,second);
  const catalog=readCourseSnapshot(persisted,'fixture');
  assert.equal(catalog.levels.get('beginner').lessons.length,72);
  assert.equal(catalog.levels.get('junior').lessons.length,1);
  rmSync(new URL('junior/',root),{recursive:true});
  manifest.levels[1].status='planned';write('levels.json',manifest);
  generateCurriculum({root,output,courseId:'fixture'});
  assert.equal(JSON.parse(readFileSync(new URL(courseSnapshotFile('fixture'),output),'utf8')).registries.length,1);
});

test('missing available registry blocks generation',t=>{
  const {root,output,manifest,write}=fixture(t);
  manifest.levels[1].status='available';write('levels.json',manifest);
  assert.throws(()=>generateCurriculum({root,output}),/requires course ID/);
  assert.throws(()=>generateCurriculum({root,output,courseId:'fixture'}),/Missing registry: junior/);
});

test('route plugin registers canonical catalogs and only historically published legacy stubs',async()=>{
  const plugin=curriculumRoutes({siteDir:'unused',baseUrl:'/fixture/'});
  const manifest=JSON.parse(readFileSync(new URL('../../../../courses/babylon/curriculum/levels.json',import.meta.url),'utf8'));
  const routes=[], data=new Map();
  const actions={createData:async(name,value)=>{data.set(name,JSON.parse(value));return name;},addRoute:route=>routes.push(route)};
  const content={manifest,courseId:'babylon'};
  await plugin.contentLoaded({content:[content],actions});
  assert.deepEqual(routes.map(r=>r.path),['/fixture/courses/babylon/beginner/','/fixture/beginner/']);
  assert.equal(data.get(routes[0].modules.levelId),'beginner');
  assert.equal(data.get(routes[0].modules.courseId),'babylon');
  assert.equal(data.get(routes[1].modules.to),'/courses/babylon/beginner/');
  manifest.levels[1].status='available';
  routes.length=0;data.clear();
  await plugin.contentLoaded({content:[content],actions});
  assert.deepEqual(routes.map(r=>r.path),['/fixture/courses/babylon/beginner/','/fixture/beginner/','/fixture/courses/babylon/junior/']);
  assert.ok(routes.every(r=>r.exact));
  assert.deepEqual(routes.map(r=>r.component),[
    '@site/src/features/catalog/LevelCatalogPage.tsx',
    '@site/src/components/platform/LegacyRedirect.tsx',
    '@site/src/features/catalog/LevelCatalogPage.tsx',
  ]);
  assert.equal(data.get(routes[2].modules.levelId),'junior');
  assert.equal(data.has('babylon-junior-redirect.json'),false);
  routes.length=0;data.clear();
  await plugin.contentLoaded({content:[{manifest,courseId:'fixture'}],actions});
  assert.deepEqual(routes.map(r=>r.path),['/fixture/courses/fixture/beginner/','/fixture/courses/fixture/junior/']);
  assert.ok(routes.every(r=>data.get(r.modules.courseId)==='fixture'));
  assert.equal(data.has('fixture-beginner-redirect.json'),false);
});

test('per-course snapshots isolate identical local IDs and remove stale generated files',t=>{
 const {output}=fixture(t);
 const original=loadRegisteredCourse('babylon');
 const other={descriptor:{id:'fixture',status:'available'},curriculum:structuredClone(original.curriculum)};
 const lesson=other.curriculum.registries[0].modules[0].lessons[0];
 lesson.title='Independent course lesson';
 mkdirSync(output,{recursive:true});
 writeFileSync(new URL('academy.json',output),'stale');
 const snapshots=writeCourseSnapshots([original,other],output);
 const read=id=>JSON.parse(readFileSync(new URL(courseSnapshotFile(id),output),'utf8'));
 assert.deepEqual([...snapshots.keys()],['babylon','fixture']);
 const a=read('babylon'),b=read('fixture');
 assert.notEqual(readCourseSnapshot(a,'babylon').byId.get(lesson.id).title,lesson.title);
 assert.equal(readCourseSnapshot(b,'fixture').byId.get(lesson.id).title,lesson.title);
 assert.throws(()=>readCourseSnapshot(b,'babylon'),/snapshot identity/);
 assert.throws(()=>readCourseSnapshot({...a,schemaVersion:2},'babylon'),/snapshot identity/);
 assert.throws(()=>courseSnapshotFile('../invalid'),/Invalid snapshot course ID/);
 assert.throws(()=>writeCourseSnapshots([original,original],output),/duplicate snapshot course/);
 assert.throws(()=>writeCourseSnapshots([original,{...other,descriptor:{...other.descriptor,status:'planned'}}],output),/Invalid or duplicate/);
 assert.deepEqual(read('fixture'),b,'validation failure preserves prior output');
 assert.throws(()=>readFileSync(new URL('academy.json',output)),/ENOENT/);
 writeCourseSnapshots([original],output);
 assert.throws(()=>read('fixture'),/ENOENT/);
 assert.deepEqual(read('babylon'),a);
});

test('catalog plugin scopes route data and legacy aliases across a combined two-course fixture',async()=>{
 const plugin=curriculumRoutes({siteDir:'unused',baseUrl:'/fixture/'});
 const content=await plugin.loadContent();
 assert.deepEqual(content.map(c=>c.courseId),['babylon','engine']);
 const routes=[],data=new Map();
 await plugin.contentLoaded({content:[...content,{...content[0],courseId:'other'}],actions:{
  createData:async(name,value)=>{assert.ok(!data.has(name),'Duplicate data: '+name);data.set(name,JSON.parse(value));return name;},
  addRoute:route=>routes.push(route),
 }});
 assert.deepEqual(routes.map(r=>r.path),['/fixture/courses/babylon/beginner/','/fixture/beginner/','/fixture/courses/engine/beginner/','/fixture/courses/other/beginner/']);
 assert.equal(data.get(routes[0].modules.courseId),'babylon');
 assert.equal(data.get(routes[3].modules.courseId),'other');
 assert.equal(data.get(routes[3].modules.levelId),'beginner');
});
