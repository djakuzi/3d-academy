import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const root=new URL('../../../courses/babylon/runtime/demonstrations/',import.meta.url);
const read=file=>readFileSync(file,'utf8');
test('all current demonstration components use one truthful lab identity',()=>{
 const sources=readdirSync(root,{recursive:true}).filter(file=>file.endsWith('.tsx')).map(file=>[file,read(new URL(file,root))]);
 assert.ok(sources.length>=24);
 const counts={webgl:0,model:0,assessment:0};
 for(const [file,source] of sources){
  const kinds=[...source.matchAll(/data-lab-kind="(webgl|model|assessment)"/g)];
  assert.equal(kinds.length,1,file);
  const kind=kinds[0][1];counts[kind]++;
  assert.equal(source.includes('<SceneCanvas'),kind==='webgl',file);
  assert.ok(source.includes('<LabIdentity kind="'+kind+'" />'),file);
  if(kind==='webgl'){
   assert.match(source,/data-viewport-state="stopped"/,file);
   assert.match(source,/className="lab-controls(?:\s+[^"]+)?" role="group"/,file);
  }
 }
 assert.ok(counts.webgl>=14&&counts.model>=9&&counts.assessment>=1);
});
test('runtime state presentation does not advertise an uninitialized scene as ready',()=>{
 const source=read(new URL('../../../courses/babylon/runtime/SceneCanvas.tsx',import.meta.url));
 assert.match(source,/useState<[^>]+>\('loading'\)/);
 assert.match(source,/data-viewport-state=\{status\}/);
 const identity=read(new URL('../../../courses/babylon/runtime/LabIdentity.tsx',import.meta.url));
 assert.match(identity,/\.\.\/learning-versions\.json/);
 assert.match(identity,/kind === 'webgl' \? 'Babylon\.js ' \+ versions\.babylon : 'Без WebGL'/);
});
