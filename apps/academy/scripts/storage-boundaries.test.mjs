import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {LEGACY_STORAGE_KEY,progressStorageKey} from '../src/curriculum/progress.ts';
import {rubricStorageKey} from '../../../courses/babylon/examples/lunar-outpost/src/outpostModel.ts';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const read=p=>readFileSync(resolve(root,p),'utf8');

test('existing user storage keys remain distinct and retain ownership',()=>{
 const keys=[LEGACY_STORAGE_KEY,progressStorageKey('babylon'),progressStorageKey('other'),rubricStorageKey,'academy:pwa:offer-dismissed','theme'];
 assert.equal(new Set(keys).size,keys.length);
 assert.equal(LEGACY_STORAGE_KEY,'babylon-academy:progress:v1');
 assert.equal(progressStorageKey('babylon'),'3d-academy:progress:v2:babylon');
 assert.equal(rubricStorageKey,'babylon-academy:capstone:v1');
 assert.match(read('apps/academy/src/theme/Root/index.tsx'),/academy:pwa:offer-dismissed/);
 assert.match(read('apps/academy/plugins/academy-worker.js'),/const prefix='babylon-academy-offline-v1:'\+scope\.pathname\+':'/);
 assert.match(read('apps/academy/plugins/academy-worker.js'),/key\.startsWith\(prefix\)/);
});

// Inspect canonical source, not generated copies, dependencies or QA fixtures.
// New browser storage access requires an explicit ownership decision.
test('canonical browser storage access has an inventoried owner',()=>{
 const owners=new Set([
  'apps/academy/src/platform/progressBrowser.ts',
  'apps/academy/src/theme/Root/index.tsx',
  'courses/babylon/runtime/demonstrations/final-project/ProjectRubric.tsx',
 ]);
 const discovered=new Set();
 function walk(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   const file=resolve(dir,entry.name);
   if(entry.isDirectory()){
    if(!['node_modules','generated','build','dist','.git','.docusaurus'].includes(entry.name))walk(file);
   }else if(entry.isFile()&&/\.(?:[cm]?[jt]s|[jt]sx)$/.test(file)){
    const ast=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);
    let access=false;
    function visit(node){
     if((ts.isIdentifier(node)||ts.isStringLiteralLike(node))&&['localStorage','sessionStorage','indexedDB'].includes(node.text))access=true;
     ts.forEachChild(node,visit);
    }
    visit(ast);
    if(access)discovered.add(relative(root,file).replaceAll('\\','/'));
   }
  }
 }
 for(const dir of ['apps/academy/src','apps/documentation/src','courses/babylon/runtime','courses/babylon/examples','courses/babylon/laboratories'])walk(resolve(root,dir));
 assert.deepEqual([...discovered].sort(),[...owners].sort(),'Update storage ownership inventory before adding a new browser storage consumer');
});
