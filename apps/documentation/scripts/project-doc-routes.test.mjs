import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,mkdirSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {listProjectDocs} from './project-doc-routes.mjs';
import sidebars from '../sidebars.cjs';

test('explicit slugs decouple document paths from public routes',t=>{
 const dir=mkdtempSync(join(tmpdir(),'academy-docs-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const root=pathToFileURL(dir+'/');
 mkdirSync(new URL('renamed/',root));
 writeFileSync(new URL('index.md',root),'---\nslug: /\n---\n# Home');
 writeFileSync(new URL('renamed/file.md',root),'---\nslug: /stable\n---\n# Doc');
 writeFileSync(new URL('AGENTS.md',root),'Private instructions');
 mkdirSync(new URL('project/workflow/',root),{recursive:true});
 writeFileSync(new URL('project/workflow/product-finalization.md',root),'---\nslug: /project/workflow/product-finalization\n---\n# Temporary plan');
 assert.deepEqual(listProjectDocs(root).map(r=>r.url),['docs/','docs/stable/']);
 writeFileSync(new URL('renamed/duplicate.md',root),'---\nslug: /stable\n---\n# Duplicate');
 assert.throws(()=>listProjectDocs(root),/Duplicate project documentation slug/);
 rmSync(new URL('renamed/duplicate.md',root));
 writeFileSync(new URL('no-slug.md',root),'# Missing');
 assert.throws(()=>listProjectDocs(root),/Missing explicit project doc slug/);
});

test('technical sidebar covers every permanent document exactly once and separates course ownership',()=>{
 const ids=[];
 function collect(items){
  for(const item of items){
   if(typeof item==='string')ids.push(item);
   else if(item.type==='doc')ids.push(item.id);
   else if(item.type==='category')collect(item.items);
   else assert.equal(item.type,'link','Expected explicit document membership, not automatic directory inclusion');
  }
 }
 collect(sidebars.project);
 const expected=listProjectDocs().map(route=>route.source.slice(0,-3)).sort();
 assert.equal(new Set(ids).size,ids.length,'Duplicate sidebar documents');
 assert.deepEqual(ids.sort(),expected,'Every permanent technical document must have an explicit owner in the sidebar');
 const course=sidebars.project.find(item=>item.label==='Курс Babylon.js');
 assert.ok(course);
 assert.deepEqual(course.items.map(item=>typeof item==='string'?item:item.id),[
  'courses/babylon/index','courses/babylon/sections/advanced-roadmap','courses/babylon/sections/version-monitor','courses/babylon/levels/beginner','courses/babylon/levels/junior','courses/babylon/levels/middle','courses/babylon/levels/senior','courses/babylon/levels/expert','courses/babylon/levels/boss','courses/babylon/sections/runtime','courses/babylon/sections/laboratories','courses/babylon/sections/examples',
 ]);
});

test('application navigation has explicit independent Academy and Documentation owners',()=>{
 const platform=sidebars.project.find(item=>item.label==='Платформа');
 assert.deepEqual(platform.items,[
  'project/architecture/index',
 ]);
 const education=sidebars.project.find(item=>item.label==='Образовательные стандарты');
 assert.deepEqual(education.items,['education/index','education/curriculum/index','education/lessons/rules/lesson-standard','education/practice/rules/practice-standard','education/laboratories/rules/laboratory-standard','education/visualization/rules/visualization-standard','education/assessment/rules/assessment-standard']);
 const packages=sidebars.project.find(item=>item.label==='Общие пакеты');
 assert.equal(packages.id,'packages/index');
 const applications=sidebars.project.find(item=>item.label==='Приложения');
 assert.ok(applications);
 assert.equal(applications.items.length,2);
 const [academy,documentation]=applications.items;
 assert.equal(academy.label,'Образовательная платформа Academy');
 assert.deepEqual(academy.items,[
  'apps/academy/index','apps/academy/sections/setup','apps/academy/sections/navigation',
  'apps/academy/rules/generated-sources','apps/academy/sections/progress','apps/academy/sections/pwa','apps/academy/sections/verification',
 ]);
 assert.equal(documentation.type,'doc');
 assert.equal(documentation.id,'apps/documentation/index');
});

test('all established technical document URLs survive source reorganizations',()=>{
 const baseline=JSON.parse(readFileSync(new URL('./preserved-project-doc-routes.json',import.meta.url),'utf8'));
 assert.equal(baseline.schemaVersion,1);
 assert.match(baseline.baselineCommit,/^[a-f0-9]{40}$/);
 assert.ok(baseline.routes.length>0);
 assert.equal(new Set(baseline.routes).size,baseline.routes.length);
 const current=new Set(listProjectDocs().map(route=>route.url));
 for(const route of baseline.routes)assert.ok(current.has(route),'Removed established technical URL: '+route);
});
