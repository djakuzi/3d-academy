// Repository entry points: no network or installed application dependencies.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {relative,isAbsolute,sep} from 'node:path';
import {loadRouteManifest} from '../../apps/academy/scripts/route-manifest.mjs';
import {listProjectDocs} from '../../apps/documentation/scripts/project-doc-routes.mjs';
import {deployment} from '../platform/deployment.mjs';
const root=new URL('../../',import.meta.url),base=deployment.previewUrl;
const read=name=>readFileSync(new URL(name,root),'utf8');
// These entry documents intentionally use simple inline Markdown links.
const links=text=>[...text.matchAll(/(?<!!)\[[^\]\n]+\]\(([^)\s]+)\)/g)].map(m=>m[1]);
test('README is a learner-facing course introduction with valid learning links',()=>{
 const source=read('README.md'),targets=links(source);
 const learnerRoutes=new Set(loadRouteManifest().filter(r=>!r.redirectTo).map(r=>new URL(r.url,base).href));
 for(const url of ['', 'courses/babylon/beginner/', 'courses/babylon/versions/'])assert.ok(targets.includes(new URL(url,base).href),'README missing learning link: '+url);
 for(const target of targets)assert.ok(learnerRoutes.has(target),'README links outside Academy: '+target);
 assert.doesNotMatch(source,/^#{1,6}\s+(?:Технологии|Репозиторий|Разработка)\s*$/m);
 assert.doesNotMatch(source,/npm (?:ci|run |install)|product-finalization\.md/);
});
test('CONTRIBUTING navigates to real repository files and current public routes',()=>{
 const allowed=new Set([...loadRouteManifest(),...listProjectDocs(),{url:'docs/search/'}].map(r=>new URL(r.url,base).href));
 const name='CONTRIBUTING.md',targets=links(read(name));
 assert.ok(targets.length>=10,name+' missing navigation');
 for(const target of targets){
  if(target.startsWith(base)){assert.ok(allowed.has(new URL(target).href),name+' invalid public route: '+target);continue;}
  if(/^[a-z][a-z0-9+.-]*:/i.test(target)||target.startsWith('#'))continue;
  const file=new URL(target,new URL(name,root));
  const rel=relative(fileURLToPath(root),fileURLToPath(file));
  assert.ok(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep),name+' repository escape: '+target);
  assert.ok(existsSync(file),name+' missing target: '+target);
  assert.ok(statSync(file).isFile()||statSync(file).isDirectory(),name+' invalid target: '+target);
 }
 assert.ok(targets.includes('docs/apps/academy/sections/setup.md'),name+' missing Academy setup');
 assert.ok(targets.includes('docs/apps/documentation/index.md'),name+' missing Documentation setup');
 assert.ok(targets.includes(new URL('docs/',base).href),name+' missing independent Documentation site');
});
test('technical catalog contains permanent documents but not the temporary working plan',()=>{
 const routes=listProjectDocs();
 for(const url of ['docs/','docs/apps/documentation/','docs/apps/technical-documentation/','docs/examples/','docs/project/code/rules/css-and-interaction/'])assert.ok(routes.some(r=>r.url===url),url+' missing');
 assert.ok(routes.every(r=>r.source!=='project/workflow/product-finalization.md'));
 assert.doesNotMatch(read('apps/documentation/sidebars.cjs'),/product-finalization/);
 assert.match(read('apps/documentation/docusaurus.config.ts'),/exclude:\s*\[[^\]]*'project\/workflow\/product-finalization\.md'/);
 for(const name of ['README.md','CONTRIBUTING.md','docs/project/workflow/index.md'])assert.ok(links(read(name)).every(link=>!link.includes('product-finalization.md')),name+' links to temporary work');
});

test('archived plan has no live consumers in tracked text',()=>{
 assert.equal(existsSync(new URL('docs/project/workflow/product-finalization.md',root)),false,'Working plan must be archived, not tracked');
 const archive='https://github.com/djakuzi/babylon-js-ai/blob/b0bbaed79b8afd1dfb24ebbced0dbe15df835bbc/docs/project/workflow/product-finalization.md';
 assert.ok(read('docs/project/workflow/release-history.md').includes(archive),'Missing immutable archive');
 const guards=new Set(['apps/documentation/docusaurus.config.ts','apps/documentation/scripts/project-doc-routes.mjs','apps/documentation/scripts/project-doc-routes.test.mjs','scripts/release/verify-composed-public.mjs','scripts/release/verify-composed-public.test.mjs','scripts/release/repository-docs.test.mjs']);
 const matches=execFileSync('git',['grep','-I','-l','-F','product-finalization.md','--'],{cwd:fileURLToPath(root),encoding:'utf8'}).trim().split('\n');
 for(const path of matches){
  if(guards.has(path))continue;
  if(path==='docs/project/workflow/release-history.md'){
   assert.ok(read(path).split('\n').filter(line=>line.includes('product-finalization.md')).every(line=>line.includes(archive)),'History must link only to immutable plan');
   continue;
  }
  assert.fail('Unexpected working plan consumer: '+path);
 }
 assert.doesNotMatch(read('AGENTS.md'),/Product Finalization|PF0[1-9]|PF10/);
});
