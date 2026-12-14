import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inspectBuildRoutes,assertNoProjectAssets} from './check-build-routes.mjs';
test('detects missing and unregistered HTML routes, excludes 404 fallback',t=>{
 const root=mkdtempSync(join(tmpdir(),'academy-routes-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 for(const dir of ['', 'beginner','extra','404']){
  mkdirSync(join(root,dir),{recursive:true});writeFileSync(join(root,dir,'index.html'),'test');
 }
 writeFileSync(join(root,'404.html'),'fallback');
 assert.deepEqual(inspectBuildRoutes(root,[{url:''},{url:'beginner/'},{url:'learn/'}]),{missing:['learn/'],unexpected:['extra/'],count:3});
});

test('rejects project pages, raw sources and search index in learner artifact',t=>{
 const root=mkdtempSync(join(tmpdir(),'academy-no-project-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 assert.doesNotThrow(()=>assertNoProjectAssets(root));
 for(const name of ['docs','project-sources','project-search.json']){
  writeFileSync(join(root,name),'unexpected');
  assert.throws(()=>assertNoProjectAssets(root),/Project documentation in learner build/);
  rmSync(join(root,name));
 }
});
