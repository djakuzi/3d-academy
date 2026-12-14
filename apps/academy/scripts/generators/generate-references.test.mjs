import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {generateReferences,referenceFiles} from './generate-references.mjs';

test('site reference copies exactly match canonical example sources',t=>{
  const dir=mkdtempSync(join(tmpdir(),'academy-reference-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const output=pathToFileURL(dir+'/');
  const root=new URL('../../../../courses/babylon/examples/',import.meta.url);
  assert.equal(generateReferences({output}),3);
  for(const [source,target] of referenceFiles){
    assert.deepEqual(readFileSync(new URL(target,output)),readFileSync(new URL(source,root)));
  }
});

test('generation replaces a stale source and fails if a canonical file is missing',t=>{
  const dir=mkdtempSync(join(tmpdir(),'academy-reference-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=pathToFileURL(dir+'/');
  const sourceRoot=new URL('examples/',root);
  mkdirSync(sourceRoot);
  const output=new URL('generated/',root);
  for(const [source] of referenceFiles){
    const file=new URL(source,sourceRoot);
    mkdirSync(new URL('./',file),{recursive:true});writeFileSync(file,'initial');
  }
  generateReferences({root:sourceRoot,output});
  writeFileSync(new URL('obsolete.ts',output),'stale');
  const [source,target]=referenceFiles[0];
  writeFileSync(new URL(source,sourceRoot),'updated');
  generateReferences({root:sourceRoot,output});
  assert.equal(readFileSync(new URL(target,output),'utf8'),'updated');
  assert.equal(existsSync(new URL('obsolete.ts',output)),false);
  assert.throws(()=>generateReferences({root:sourceRoot,output:sourceRoot}),/overlaps canonical examples/);
  assert.throws(()=>generateReferences({root:sourceRoot,output:root}),/overlaps canonical examples/);
  rmSync(new URL(source,sourceRoot));
  assert.throws(()=>generateReferences({root:sourceRoot,output}),/ENOENT/);
  assert.equal(readFileSync(new URL(target,output),'utf8'),'updated');
});

test('standalone projects have only course-owned source directories',()=>{
 assert.equal(existsSync(new URL('../../../../examples/',import.meta.url)),false);
 for(const name of ['first-scene','lunar-outpost'])for(const file of ['package.json','package-lock.json','src/main.ts'])assert.ok(existsSync(new URL('../../../../courses/babylon/examples/'+name+'/'+file,import.meta.url)));
});
