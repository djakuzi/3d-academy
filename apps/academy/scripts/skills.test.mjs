import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const json=p=>JSON.parse(readFileSync(resolve(root,p),'utf8'));
const babylonLevels=json('courses/babylon/curriculum/levels.json').levels;
const levelSkills=babylonLevels.map(level=>'babylon-'+level.id);
const expected=["assessment-design","babylonjs-development","computer-graphics","curriculum-architect","curriculum-review","documentation-development","educational-visualization","github-pages-deployment","interactive-demo","lesson-author","technical-review","ui-ux-design",...levelSkills].sort();
const ownership=json('.ai-core/skill-ownership.json');
const courseOwners=[...new Set(Object.values(ownership.skills).filter(owner=>owner.scope==='course').map(owner=>owner.courseId))].sort();
const pluginRoots={'babylon-academy':'.ai-core/academy',...Object.fromEntries(courseOwners.map(id=>[id+'-course','.ai-core/courses/'+id]))};
const pluginFor=owner=>owner.scope==='platform'?'babylon-academy':owner.courseId+'-course';
const skillPath=name=>resolve(root,pluginRoots[pluginFor(ownership.skills[name])],'skills',name,'SKILL.md');

test('every canonical skill has exactly one valid platform or registered course owner',()=>{
 assert.equal(ownership.schemaVersion,1);
 assert.deepEqual(Object.keys(ownership.skills).sort(),expected);
 const courses=json('courses/registry.json').courses;
 assert.equal(new Set(courses).size,courses.length);
 const scoped=[];
 for(const [name,owner] of Object.entries(ownership.skills)){
  assert.ok(owner&&typeof owner==='object'&&!Array.isArray(owner),name+' invalid owner');
  if(owner.scope==='platform'){
   assert.deepEqual(Object.keys(owner),['scope'],name+' platform owner must not select a course');
  }else{
   assert.equal(owner.scope,'course',name+' unsupported scope');
   assert.deepEqual(Object.keys(owner).sort(),['courseId','scope']);
   assert.ok(courses.includes(owner.courseId),name+' unknown course');
   assert.equal(json('courses/'+owner.courseId+'/course.json').id,owner.courseId);
   const instructions='courses/'+owner.courseId+'/AGENTS.md';
   assert.ok(existsSync(resolve(root,instructions)),name+' missing course instructions');
   const skill=readFileSync(skillPath(name),'utf8');
   assert.ok(skill.includes(instructions),name+' must read its course instructions');
   scoped.push(name);
  }
 }
 assert.deepEqual(scoped.sort(),['babylonjs-development',...levelSkills].sort());
 for(const id of courses)assert.ok(existsSync(resolve(root,'courses',id,'AGENTS.md')),id+' missing root instructions');
 const instructions=readFileSync(resolve(root,'AGENTS.md'),'utf8');
 assert.ok(instructions.includes('.ai-core/skill-ownership.json'));
 assert.ok(instructions.includes('courses/<courseId>/AGENTS.md'));
});
test('AI core has one canonical platform root and one root per course with skills',()=>{
 const directories=path=>readdirSync(resolve(root,path),{withFileTypes:true}).filter(entry=>entry.isDirectory()).map(entry=>entry.name).sort();
 assert.deepEqual(directories('.ai-core'),['.claude-plugin','academy','courses']);
 assert.deepEqual(directories('.ai-core/courses'),courseOwners);
 for(const id of courseOwners){
  assert.ok(existsSync(resolve(root,'.ai-core/courses',id,'.codex-plugin/plugin.json')));
  assert.ok(existsSync(resolve(root,'.ai-core/courses',id,'.claude-plugin/plugin.json')));
 }
});
test('all canonical skills have unique matching names and existing documentation references',()=>{
 const seen=[];
 for(const [plugin,directory] of Object.entries(pluginRoots)){
  const dir=resolve(root,directory,'skills');
  const entries=readdirSync(dir,{withFileTypes:true});
  assert.ok(entries.every(x=>x.isDirectory()),plugin+' unexpected skill entry');
  const names=entries.map(x=>x.name).sort();
  assert.deepEqual(names,expected.filter(name=>pluginFor(ownership.skills[name])===plugin),plugin+' ownership mismatch');
  seen.push(...names);
 }
 assert.equal(new Set(seen).size,seen.length);
 assert.deepEqual(seen.sort(),expected);
 for(const name of expected){
  const source=readFileSync(skillPath(name),'utf8');
  // Canonical metadata uses two single-line plain YAML scalars, not arbitrary YAML.
  const metadata=source.match(/^---\r?\nname: ([a-z0-9-]+)\r?\ndescription: ([^\r\n]+)\r?\n---(?:\r?\n|$)/);
  assert.ok(metadata,name+' invalid metadata shape');
  assert.equal(metadata[1],name);
  const description=metadata[2];
  assert.equal(description,description.trim(),name+' untrimmed description');
  assert.match(description,/^\p{L}/u,name+' description must start with a letter');
  assert.doesNotMatch(description,/:(?:\s|$)|(?:^|\s)#|[\u0000-\u001f]/u,name+' invalid plain YAML description');
  assert.ok(source.includes('AGENTS.md'));
  if(ownership.skills[name].scope==='platform'||ownership.skills[name].courseId==='babylon'){
   for(const heading of ['Когда применять','Входы','Порядок','Результат и проверка']){
    const section=source.split('## '+heading+'\n')[1]?.split('\n## ')[0];
    assert.ok(section?.trim(),name+' missing actionable section: '+heading);
   }
   assert.doesNotMatch(source,/Применяй при задаче, соответствующей description|актуальный scope бери из Foundation plan/);
  }
  const refs=[...source.matchAll(/\x60(docs\/[^\x60]+\.md)\x60/g)].map(m=>m[1]);
  assert.ok(refs.length>0,name+' has no canonical references');
  for(const p of refs)assert.ok(existsSync(resolve(root,p)),name+' missing '+p);
 }
});
test('each canonical Babylon level has exactly one scoped skill and competency profile',()=>{
 const profile=json('courses/babylon/roadmap-profile.json');
 const directory=resolve(root,'docs/courses/babylon/levels');
 assert.deepEqual(readdirSync(directory).sort(),babylonLevels.map(level=>level.id+'.md').sort());
 for(const level of babylonLevels){
  const name='babylon-'+level.id;
  assert.deepEqual(ownership.skills[name],{scope:'course',courseId:'babylon'});
  const path='docs/courses/babylon/levels/'+level.id+'.md';
  const source=readFileSync(skillPath(name),'utf8');
  assert.ok(source.includes('levelId='+level.id+'.'));
  assert.ok(source.includes(path));
  const doc=readFileSync(resolve(root,path),'utf8');
  assert.ok(doc.includes('slug: /courses/babylon/levels/'+level.id+'\n'));
  assert.ok(doc.includes('**'+profile[level.id].project+'**'));
  for(const heading of ['Вход','Результаты обучения','Тематические области','Границы глубины','Лаборатории','Самостоятельная практика','Итоговый проект','Критерии перехода'])assert.ok(doc.includes('## '+heading+'\n'),level.id+' missing '+heading);
 }
});
test('agent instructions distinguish planning, review and authorized implementation',()=>{
 const rootInstructions=readFileSync(resolve(root,'AGENTS.md'),'utf8');
 const routing=readFileSync(resolve(root,'docs/project/agents/index.md'),'utf8');
 assert.match(rootInstructions,/E03\/E05\/E06 остаются открытыми/);
 assert.match(rootInstructions,/не менять publicationApproved и не публиковать v4\.3\.0/);
 assert.match(rootInstructions,/Не реализовывать Junior–Boss, не регистрировать Engine/);
 assert.match(routing,/проектирование, проверка или реализация/);
 assert.match(routing,/без регистрации и без чужих course skills/);
 assert.match(routing,/наличие подключённой команды не даёт разрешения/);
 const api=readFileSync(skillPath('babylonjs-development'),'utf8');
 assert.match(api,/Реализуй TS-сцену только при разрешённом scope/);
 assert.match(api,/не меняй учебные источники ради проверки/);
 const architect=readFileSync(skillPath('curriculum-architect'),'utf8');
 assert.match(architect,/незарегистрированного курса разрешено только согласованное проектирование без регистрации/);
 for(const name of levelSkills)assert.match(readFileSync(skillPath(name),'utf8'),/не разрешает реализацию вне текущего scope/);
});
test('Codex marketplace lists exactly the two independently scoped canonical plugins',()=>{
 const market=json('.agents/plugins/marketplace.json');
 assert.deepEqual(market.plugins.map(p=>p.name).sort(),Object.keys(pluginRoots).sort());
 for(const plugin of market.plugins){
  assert.equal(plugin.source.source,'local');
  const directory=resolve(root,plugin.source.path);
  assert.equal(directory,resolve(root,pluginRoots[plugin.name]));
  const manifest=JSON.parse(readFileSync(resolve(directory,'.codex-plugin/plugin.json'),'utf8'));
  assert.equal(manifest.name,plugin.name);
  assert.equal(resolve(directory,manifest.skills),resolve(directory,'skills'));
 }
});
test('Claude marketplace and project settings expose exactly the same canonical plugins',()=>{
 const settings=json('.claude/settings.json');
 const marketplace=settings.extraKnownMarketplaces['babylon-academy-local'].source;
 const folder=resolve(root,marketplace.path);
 const manifestPath=resolve(folder,'.claude-plugin/marketplace.json');
 const market=JSON.parse(readFileSync(manifestPath,'utf8'));
 assert.deepEqual(market.plugins.map(p=>p.name).sort(),Object.keys(pluginRoots).sort());
 assert.deepEqual(Object.keys(settings.enabledPlugins).sort(),Object.keys(pluginRoots).map(name=>name+'@'+market.name).sort());
 for(const plugin of market.plugins){
  const directory=resolve(dirname(dirname(manifestPath)),plugin.source);
  assert.equal(directory,resolve(root,pluginRoots[plugin.name]));
  const manifest=JSON.parse(readFileSync(resolve(directory,'.claude-plugin/plugin.json'),'utf8'));
  assert.equal(manifest.name,plugin.name);
  assert.equal(settings.enabledPlugins[plugin.name+'@'+market.name],true);
 }
});
