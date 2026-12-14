import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {generateBabylonRuntime,projectBabylonCanvas,projectBabylonScene,sceneFiles,projectBabylonDemonstration,demonstrationFiles,illustrationFiles} from './generate-babylon-runtime.mjs';

const runtime=new URL('../../../../courses/babylon/runtime/',import.meta.url);
const shared=new URL('../../../../packages/laboratory-core/',import.meta.url);
test('runtime generation changes only declared shared import paths and preserves source bytes otherwise',t=>{
 const dir=mkdtempSync(join(tmpdir(),'babylon-runtime-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const output=pathToFileURL(dir+sep);
 writeFileSync(new URL('stale.ts',output),'old');
 const expected=['SceneCanvas.tsx','sceneContract.ts','shared/renderGate.ts','shared/cleanupScope.ts',...sceneFiles.map(name=>'scenes/'+name),'LabIdentity.tsx','learning-versions.json',...demonstrationFiles.map(name=>'demonstrations/'+name),...illustrationFiles.map(name=>'illustrations/'+name)];
 assert.deepEqual(generateBabylonRuntime({output}),expected);
 assert.equal(existsSync(new URL('stale.ts',output)),false);
 const canvas=readFileSync(new URL('SceneCanvas.tsx',runtime),'utf8');
 const generated=readFileSync(new URL('SceneCanvas.tsx',output),'utf8');
 assert.equal(generated.replaceAll("'./shared/","'../../../packages/laboratory-core/"),canvas);
 assert.equal(generated,projectBabylonCanvas(canvas));
 assert.deepEqual(readFileSync(new URL('sceneContract.ts',output)),readFileSync(new URL('sceneContract.ts',runtime)));
 for(const name of ['renderGate','cleanupScope'])assert.deepEqual(readFileSync(new URL('shared/'+name+'.ts',output)),readFileSync(new URL(name+'.ts',shared)));
 assert.equal(sceneFiles.length,12);
 for(const name of sceneFiles){
  const canonical=readFileSync(new URL('scenes/'+name,runtime),'utf8');
  const projected=readFileSync(new URL('scenes/'+name,output),'utf8');
  assert.equal(projected,projectBabylonScene(canonical),name);
  assert.equal(projected.replaceAll("'../../../labs/","'../../../laboratories/").replaceAll("'../../../reference/first-scene/world'","'../../../examples/first-scene/src/world'"),canonical,name);
 }
 assert.throws(()=>projectBabylonScene("import type {} from './wrong';"),/Expected one canonical scene contract/);
 assert.equal(demonstrationFiles.length,24);
 for(const name of demonstrationFiles){
  const canonical=readFileSync(new URL('demonstrations/'+name,runtime),'utf8');
  const projected=readFileSync(new URL('demonstrations/'+name,output),'utf8');
  assert.equal(projected,projectBabylonDemonstration(canonical),name);
  assert.equal(projected.replaceAll("'../../../labs/","'../../../laboratories/").replaceAll("'../../../reference/lunar-outpost/","'../../../examples/lunar-outpost/src/"),canonical,name);
 }
 const identity=readFileSync(new URL('LabIdentity.tsx',runtime),'utf8');
 assert.equal(readFileSync(new URL('LabIdentity.tsx',output),'utf8'),identity.replace("'../learning-versions.json'","'./learning-versions.json'"));
 assert.deepEqual(readFileSync(new URL('learning-versions.json',output)),readFileSync(new URL('../learning-versions.json',runtime)));
 assert.throws(()=>projectBabylonDemonstration("import Wrong from './wrong';"),/Expected one canonical lab identity/);
 assert.equal(illustrationFiles.length,4);
 for(const name of illustrationFiles)assert.deepEqual(readFileSync(new URL('illustrations/'+name,output)),readFileSync(new URL('../assets/illustrations/'+name,runtime)),name);
 assert.throws(()=>generateBabylonRuntime({output:new URL('../assets/',runtime)}),/overlaps canonical sources/);
 assert.throws(()=>generateBabylonRuntime({output:runtime}),/overlaps canonical sources/);
 assert.throws(()=>generateBabylonRuntime({output:shared}),/overlaps canonical sources/);
 assert.throws(()=>projectBabylonCanvas(canvas.replace('../../../packages/laboratory-core/renderGate','./unknown')),/Expected one canonical shared import/);
 assert.throws(()=>projectBabylonCanvas(canvas+canvas),/Expected one canonical shared import/);
});
