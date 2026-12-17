import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs';
import {dirname,relative,resolve,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const read=path=>readFileSync(resolve(root,path),'utf8');
const json=path=>JSON.parse(read(path));
const ownership=json('.ai-core/skill-ownership.json').skills;
const ignored=new Set(['node_modules','build','dist','.docusaurus','.git','generated','.cache','coverage','playwright-report','test-results']);
function walk(path,accept){
 const result=[];
 for(const entry of readdirSync(resolve(root,path),{withFileTypes:true})){
  const name=path+'/'+entry.name;
  if(entry.isDirectory()&&!ignored.has(entry.name))result.push(...walk(name,accept));
  else if(entry.isFile()&&accept(name))result.push(name);
 }
 return result;
}
function checkedPath(path,target,fromRoot=false){
 const absolute=resolve(fromRoot?root:dirname(resolve(root,path)),target);
 const rel=relative(root,absolute);
 assert.ok(rel&&!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep),path+' reference escapes repository: '+target);
 assert.ok(existsSync(absolute),path+' missing reference: '+target);
 assert.ok(statSync(absolute).isFile()||statSync(absolute).isDirectory(),path+' invalid reference: '+target);
}
function references(path,source){
 // Check simple inline Markdown links and concrete root-relative code references.
 // Public URLs, heading anchors and placeholder paths belong to build/runtime checks.
 const prose=source.replace(/^[ \t]*\x60{3}[^\n]*\n[\s\S]*?^[ \t]*\x60{3}[ \t]*$/gm,'');
 for(const match of prose.matchAll(/\[[^\]\n]+\]\(([^)\s]+)\)/g)){
  const target=match[1].split('#')[0];
  if(!target||/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(target))continue;
  checkedPath(path,decodeURIComponent(target));
 }
 for(const match of prose.matchAll(/\x60((?:docs\/|\.ai-core\/)[^\x60\n]+\.md)\x60/g)){
  const target=match[1];
  if(/[<>*{}]/.test(target))continue;
  checkedPath(path,target,true);
 }
}
test('active Markdown instructions resolve concrete documentation and skill references',()=>{
 // Read canonical repository sources directly; route generation belongs to Documentation.
 const docs=walk('docs',name=>name.endsWith('.md'));
 assert.ok(docs.includes('docs/index.md'));
 const agents=['AGENTS.md',...['apps','courses','packages'].flatMap(path=>walk(path,name=>name.endsWith('/AGENTS.md')))];
 const skills=Object.entries(ownership).map(([name,owner])=>(owner.scope==='platform'?'.ai-core/academy':'.ai-core/courses/'+owner.courseId)+'/skills/'+name+'/SKILL.md');
 for(const path of [...docs,...agents,...skills]){
  const source=read(path);
  references(path,source);
  if(path!=='docs/project/workflow/release-history.md')assert.doesNotMatch(source,/\.ai-core\/babylon\//,path+' references retired course plugin root');
 }
});
test('task routing references registered common skills and a real course profile',()=>{
 const source=read('docs/project/agents/index.md');
 const routing=source.split('## Маршрутизация задач\n')[1]?.split('\n## ')[0];
 assert.ok(routing,'Missing task routing section');
 const table=routing.split('\n').filter(line=>line.startsWith('| '));
 assert.ok(table.length>=10,'Missing routing rows');
 const routed=new Set();
 for(const line of table.slice(2)){
  const cells=line.split('|').slice(1,-1);
  assert.equal(cells.length,3,line);
  const names=cells[2].match(/\b[a-z]+(?:-[a-z]+)+\b/g)??[];
  assert.ok(names.length,line+' has no skill');
  for(const name of names){assert.ok(Object.hasOwn(ownership,name),line+' unknown skill: '+name);routed.add(name)}
 }
 for(const [name,owner] of Object.entries(ownership))if(owner.scope==='platform')assert.ok(routed.has(name),'Missing task route: '+name);
 assert.ok(routed.has('babylonjs-development'));
 const levels=json('courses/babylon/curriculum/levels.json').levels;
 const course=read('docs/courses/babylon/index.md');
 for(const level of levels){
  const path='courses/babylon/levels/'+level.id+'.md';
  const profile=read('docs/'+path);
  assert.ok(profile.split('\n').includes('slug: /courses/babylon/levels/'+level.id),'Invalid technical profile slug: '+level.id);
  // Actual route inclusion and uniqueness are checked by Documentation's own suite.
  assert.ok(course.includes('](levels/'+level.id+'.md)'),'Profile not linked from course: '+level.id);
  assert.deepEqual(ownership['babylon-'+level.id],{scope:'course',courseId:'babylon'});
 }
});
test('educational rubrics retain independent normalized weights and acceptance threshold',()=>{
 const source=read('docs/education/assessment/rules/assessment-standard.md');
 const tables=[...source.matchAll(/Оценка (?:урока|визуализации) из 100:\n\n((?:\|[^\n]+\|\n)+)/g)];
 assert.equal(tables.length,2);
 for(const [,table] of tables){
  const weights=[...table.matchAll(/^\| .+ \| (\d+) \|$/gm)].map(match=>Number(match[1]));
  assert.ok(weights.length>=6);
  assert.ok(weights.every(weight=>weight>0));
  assert.equal(weights.reduce((a,b)=>a+b,0),100);
 }
 assert.match(source,/90\/100/);
 assert.match(source,/фактические ошибки недопустимы независимо от балла/);
 const lesson=tables[0][1];
 assert.match(lesson,/^\| Глубина и полнота теории \| 25 \|$/m);
 assert.match(source,/не менее 23\/25/);
 assert.match(source,/Рубрика урока v2/);
 assert.match(source,/Существенный пробел — P1/);
 assert.match(source,/требует оценки всех уроков по v2/);
});

test('vertical competency boundaries cover every level and route to the theory standard',()=>{
 const roadmap=read('docs/courses/babylon/sections/advanced-roadmap.md');
 const levels=json('courses/babylon/curriculum/levels.json').levels;
 const section=roadmap.split('## Вертикальные траектории компетенций\n')[1]?.split('\n## ')[0];
 assert.ok(section,'Missing vertical competency boundaries');
 const rows=section.split('\n').filter(line=>line.startsWith('| '));
 assert.deepEqual(rows[0].split('|').slice(1,-1).map(cell=>cell.trim()),['Область',...levels.map(level=>level.title)]);
 assert.ok(rows.length>=9,'Missing fundamental competency trajectories');
 for(const row of rows.slice(2)){
  const cells=row.split('|').slice(1,-1).map(cell=>cell.trim());
  assert.equal(cells.length,levels.length+1,row);
  assert.ok(cells.every(Boolean),row+' has an empty level boundary');
 }
 for(const level of levels){
  const profile=read('docs/courses/babylon/levels/'+level.id+'.md');
  const skill=read('.ai-core/courses/babylon/skills/babylon-'+level.id+'/SKILL.md');
  assert.match(profile,/\*\*Обязательная основа\.\*\*/);
  assert.ok(profile.includes('advanced-roadmap.md#вертикальные-траектории-компетенций'));
  assert.ok(profile.includes('education/lessons/rules/lesson-standard.md'));
  assert.ok(skill.includes('docs/courses/babylon/sections/advanced-roadmap.md'));
  assert.ok(skill.includes('docs/education/lessons/rules/lesson-standard.md'));
  assert.match(skill,/gate достаточности теории/);
 }
});
