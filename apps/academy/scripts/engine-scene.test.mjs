import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, MeshBuilder, StandardMaterial, FreeCamera, Vector3 } from '@babylonjs/core';
import { idealBuffer } from '../../../courses/babylon/laboratories/engine-scene/resizeMath.ts';
import { initial, transition, resources } from '../../../courses/babylon/laboratories/engine-scene/lifecycleModel.ts';
test('doubling DPR quadruples pixel count',()=>{assert.equal(idealBuffer(640,360,2,1).pixels,4*idealBuffer(640,360,1,1).pixels);});
test('resolution scale compensates DPR',()=>assert.deepEqual(idealBuffer(640,360,2,.5),idealBuffer(640,360,1,1)));
test('RGBA8 estimate uses four bytes per pixel',()=>assert.equal(idealBuffer(320,180,1,1).rgbaBytes,320*180*4));
test('lifecycle rejects start without scene',()=>assert.equal(transition(initial(),'start').phase,'empty'));
test('dispose while rendering rejected in ownership model',()=>{const s=['engine','scene','start'].reduce(transition,initial());assert.equal(transition(s,'dispose-scene').phase,'running');});
test('complete cycle releases all owned resources',()=>{const s=['engine','scene','start','stop','dispose-scene','dispose-engine'].reduce(transition,initial());assert.equal(s.completed,true);assert.deepEqual(resources(s.phase),{engine:0,scene:0,loop:0,listener:0});});


test('lifecycle lesson: two cycles without reset leave no owned model resources',()=>{
 const actions=['engine','scene','start','stop','dispose-scene','dispose-engine'];
 const expected=[[1,0,0,0],[1,1,0,1],[1,1,1,1],[1,1,0,1],[1,0,0,0],[0,0,0,0]];
 let state=initial();
 for(let cycle=0;cycle<2;cycle++){
  for(const [i,action] of actions.entries()){
   state=transition(state,action);
   assert.deepEqual(Object.values(resources(state.phase)),expected[i]);
   if(action==='start'){
    const rejected=transition(state,'dispose-scene');
    assert.equal(rejected.phase,'running');
    assert.deepEqual(Object.values(resources(rejected.phase)),[1,1,1,1]);
   }
  }
  assert.equal(state.completed,true);
 }
});
test('resize lesson: exact RGBA8 byte estimates at DPR 1 and 2',()=>{
 assert.deepEqual(idealBuffer(640,360,1,1),{width:640,height:360,pixels:230400,rgbaBytes:921600});
 assert.deepEqual(idealBuffer(640,360,2,1),{width:1280,height:720,pixels:921600,rgbaBytes:3686400});
});

test('resize lesson: direct multiplier and changed layout preserve the predicted buffer aspect',()=>{
 for(const [w,h,dpr,scale,width,height,pixels] of [
  [640,360,3,.25,480,270,129600],
  [640,540,2,1,1280,1080,1382400],
  [640,360,1,.5,320,180,57600],
 ]){
  assert.deepEqual(idealBuffer(w,h,dpr,scale),{width,height,pixels,rgbaBytes:pixels*4});
  assert.equal(width*h,height*w);
 }
});

test('scene lesson: disabling and disposing a mesh differ in registration and material lifetime',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const a=MeshBuilder.CreateBox('box',{},scene),b=MeshBuilder.CreateBox('small',{},scene);
  const material=new StandardMaterial('shared',scene);
  a.material=material;b.material=material;
  assert.equal(scene.meshes.length,2);
  b.setEnabled(false);
  assert.equal(b.isEnabled(),false);assert.equal(scene.meshes.length,2);
  assert.equal(scene.getMeshByName('small'),b);assert.equal(b.isDisposed(),false);
  b.setEnabled(true);
  assert.equal(b.isEnabled(),true);assert.equal(scene.getMeshByName('small'),b);
  b.dispose();
  assert.equal(scene.meshes.length,1);assert.equal(scene.getMeshByName('small'),null);
  assert.equal(b.isDisposed(),true);assert.equal(scene.getMeshByName('box'),a);
  assert.equal(a.material,material);assert.ok(scene.materials.includes(material));
 }finally{try{scene.dispose();}finally{engine.dispose();}}
});

test('lifecycle lesson: replacing a scene preserves the shared engine until its owner closes',()=>{
 const engine=new NullEngine();
 let disposed=0;
 engine.onDisposeObservable.add(()=>disposed++);
 try{
  const makeWorld=name=>{
   const scene=new Scene(engine);
   new FreeCamera(name+'-camera',new Vector3(0,0,-5),scene);
   MeshBuilder.CreateBox(name,{},scene);
   return scene;
  };
  const a=makeWorld('A');
  assert.equal(a.getEngine(),engine);assert.deepEqual(engine.scenes,[a]);
  let rendersA=0;
  a.onAfterRenderObservable.add(()=>rendersA++);
  a.render();assert.equal(rendersA,1);
  a.dispose();
  assert.equal(a.isDisposed,true);assert.equal(engine.scenes.length,0);assert.equal(disposed,0);
  const b=makeWorld('B');
  assert.notEqual(a,b);assert.equal(b.getEngine(),engine);assert.deepEqual(engine.scenes,[b]);
  assert.equal(b.getMeshByName('A'),null);
  let rendersB=0;
  b.onAfterRenderObservable.add(()=>rendersB++);
  b.render();assert.equal(rendersB,1);assert.equal(rendersA,1);
  b.dispose();assert.equal(engine.scenes.length,0);assert.equal(disposed,0);
 }finally{engine.dispose();}
 assert.equal(disposed,1);
});
