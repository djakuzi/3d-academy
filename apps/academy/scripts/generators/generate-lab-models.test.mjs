import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {generateLabModels,listModels} from './generate-lab-models.mjs';

const root=new URL('../../../../courses/babylon/laboratories/',import.meta.url);
test('canonical lab model inventory is nonempty and generated sources are identical',t=>{
 const dir=mkdtempSync(join(tmpdir(),'academy-labs-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const output=pathToFileURL(dir+'/');
 const files=listModels(root);
 assert.equal(files.length,14);
 assert.deepEqual(generateLabModels({root,output}),files);
 for(const file of files)assert.deepEqual(readFileSync(new URL(file,output)),readFileSync(new URL(file,root)));
});
test('canonical pure models have no framework or engine imports',()=>{
 for(const file of listModels(root)){
  const source=readFileSync(new URL(file,root),'utf8');
  assert.doesNotMatch(source,/\b(?:from\s*|import\s*(?:\(\s*)?)[\x27\x22](?:react(?:\/|[\x27\x22])|@docusaurus\/|@babylonjs\/|@site\/|[^\x27\x22]*apps\/(?:academy|documentation))/,file);
 }
});

test('regeneration removes stale generated models',t=>{
 const dir=mkdtempSync(join(tmpdir(),'academy-labs-stale-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const output=pathToFileURL(dir+'/');
 writeFileSync(new URL('stale.ts',output),'old');
 generateLabModels({root,output});
 assert.equal(existsSync(new URL('stale.ts',output)),false);
});

test('canonical models have one course-owned source',()=>{
 assert.equal(existsSync(new URL('../../../../labs/',import.meta.url)),false);
 assert.equal(listModels(root).length,14);
});
