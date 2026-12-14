import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const json=p=>JSON.parse(readFileSync(resolve(root,p),'utf8'));
const expected=["assessment-design","babylonjs-development","computer-graphics","curriculum-architect","curriculum-review","documentation-development","educational-visualization","github-pages-deployment","interactive-demo","lesson-author","technical-review","ui-ux-design"];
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
 assert.deepEqual(scoped,['babylonjs-development']);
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
  assert.match(source,new RegExp('^---\\r?\\nname: '+name+'\\r?\\ndescription: [^\\r\\n]+\\r?\\n---'));
  assert.ok(source.includes('AGENTS.md'));
  if(ownership.skills[name].scope==='platform'){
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
