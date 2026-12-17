import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,MeshBuilder,StandardMaterial,Color3,Color4,VertexBuffer,Vector3,UniversalCamera,PointLight,Space,Mesh,VertexData,DirectionalLight,Camera} from '@babylonjs/core';
import {twoLayers} from '../../../courses/babylon/laboratories/materials/materialModel.ts';
function withScene(run){const engine=new NullEngine();const scene=new Scene(engine);try{return run(scene);}finally{try{scene.dispose();}finally{engine.dispose();}}}
test('source-over with two layers is order-dependent without intermediate rounding',()=>{
 const red=[240,110,60],blue=[40,110,210],back=[30,30,30];
 assert.deepEqual(twoLayers(red,blue,back,.5,false),[137.5,90,90]);
 assert.deepEqual(twoLayers(red,blue,back,.5,true),[87.5,90,127.5]);
 assert.deepEqual(twoLayers(red,blue,back,0,false),back);
});
test('shared material and cloned material have independent color state',()=>withScene(scene=>{
 const a=MeshBuilder.CreateBox('a',{},scene),b=MeshBuilder.CreateBox('b',{},scene);
 const mat=new StandardMaterial('paint',scene);a.material=mat;b.material=mat;
 mat.diffuseColor=Color3.Red();assert.equal(a.material,b.material);
 const clone=mat.clone('copy');assert.ok(clone);b.material=clone;clone.diffuseColor=Color3.Blue();
 assert.deepEqual(a.material.diffuseColor.asArray(),[1,0,0]);assert.deepEqual(b.material.diffuseColor.asArray(),[0,0,1]);
}));
test('Color3.FromHexString preserves normalized channel values',()=>{const c=Color3.FromHexString('#4080ff');assert.deepEqual(c.asArray(),[64/255,128/255,1]);});
test('alpha and wireframe do not change enabled state or geometry',()=>withScene(scene=>{
 const box=MeshBuilder.CreateBox('box',{},scene),mat=new StandardMaterial('mat',scene);box.material=mat;
 const geometry=box.geometry;mat.alpha=0;mat.wireframe=true;
 assert.equal(box.isEnabled(),true);assert.equal(box.geometry,geometry);assert.equal(box.getTotalVertices(),24);assert.equal(box.getTotalIndices(),36);
}));
test('emissive material does not register a light source',()=>withScene(scene=>{
 const mat=new StandardMaterial('signal',scene);mat.emissiveColor=Color3.Red();assert.equal(scene.lights.length,0);
 const point=new PointLight('lamp',Vector3.Up(),scene);point.setEnabled(false);assert.equal(scene.lights.length,1);assert.equal(point.isEnabled(),false);
}));
test('disabled mesh is registered until disposed; shared material survives default mesh disposal',()=>withScene(scene=>{
 const a=MeshBuilder.CreateBox('a',{},scene),b=MeshBuilder.CreateBox('b',{},scene),mat=new StandardMaterial('shared',scene);a.material=mat;b.material=mat;
 a.setEnabled(false);assert.equal(scene.meshes.length,2);assert.equal(scene.getMeshByName('a'),a);
 a.dispose();assert.equal(scene.meshes.length,1);assert.equal(scene.getMeshByName('a'),null);assert.equal(b.material,mat);assert.ok(scene.materials.includes(mat));
}));
test('registered vertex and index totals count disabled objects too',()=>withScene(scene=>{
 const c=new UniversalCamera('observer',new Vector3(0,0,-8),scene);c.setTarget(Vector3.Zero());scene.activeCamera=c;
 const a=MeshBuilder.CreateBox('a',{},scene);MeshBuilder.CreateBox('b',{},scene);a.setEnabled(false);
 assert.equal(scene.meshes.reduce((n,m)=>n+m.getTotalVertices(),0),48);
 assert.equal(scene.meshes.reduce((n,m)=>n+m.getTotalIndices(),0),72);
}));

import {depthRange} from '../../../courses/babylon/laboratories/debugging/debugModel.ts';
test('debug container is clipped by Near while control beacon remains inside depth range',()=>withScene(scene=>{
 const camera=new UniversalCamera('observer',new Vector3(0,2,-8),scene);
 camera.setTarget(new Vector3(0,1,0));camera.maxZ=40;scene.activeCamera=camera;
 const box=MeshBuilder.CreateBox('container',{width:3,height:2,depth:.8},scene);box.position.y=1;box.rotation.y=Math.PI/2;
 const beacon=MeshBuilder.CreateSphere('reference-beacon',{diameter:.6},scene);beacon.position.set(1.7,1,5);
 const measure=mesh=>{
  mesh.computeWorldMatrix(true);
  return depthRange(mesh.getBoundingInfo().boundingBox.vectorsWorld.map(v=>Vector3.TransformCoordinates(v,camera.getViewMatrix(true)).z),camera.minZ,camera.maxZ);
 };
 camera.minZ=.1;assert.equal(measure(box).state,'inside-depth');
 camera.minZ=10;assert.equal(measure(box).state,'outside-near');assert.equal(measure(beacon).state,'inside-depth');
}));


test('material lesson: cloned paint and shared paint survive independent edits',()=>withScene(scene=>{
 const boxes=[-2,0,2].map(x=>{const mesh=MeshBuilder.CreateBox('container',{size:1},scene);mesh.position.x=x;return mesh;});
 const paint=new StandardMaterial('paint',scene),warning=new StandardMaterial('warning',scene);
 paint.diffuseColor=Color3.Blue();warning.diffuseColor=Color3.Red();
 boxes[0].material=paint;boxes[1].material=paint;boxes[2].material=warning;
 const snapshots=boxes.map(m=>({geometry:m.geometry,positions:Array.from(m.getVerticesData(VertexBuffer.PositionKind)),normals:Array.from(m.getVerticesData(VertexBuffer.NormalKind)),indices:Array.from(m.getIndices()),position:m.position.asArray()}));
 paint.diffuseColor=Color3.Green();
 const copy=paint.clone('paint-2');assert.ok(copy);boxes[1].material=copy;copy.diffuseColor=Color3.White();
 assert.deepEqual(boxes.map(m=>m.material.diffuseColor.asArray()),[[0,1,0],[1,1,1],[1,0,0]]);
 boxes.forEach((m,i)=>{
  const s=snapshots[i];assert.equal(m.geometry,s.geometry);
  assert.deepEqual(Array.from(m.getVerticesData(VertexBuffer.PositionKind)),s.positions);
  assert.deepEqual(Array.from(m.getVerticesData(VertexBuffer.NormalKind)),s.normals);
  assert.deepEqual(Array.from(m.getIndices()),s.indices);assert.deepEqual(m.position.asArray(),s.position);
 });
 boxes[1].dispose();assert.ok(scene.materials.includes(copy));assert.ok(scene.materials.includes(paint));
 copy.dispose();assert.ok(!scene.materials.includes(copy));assert.equal(boxes[0].material,paint);
}));
test('standard material factory registers only independent materials',()=>withScene(scene=>{
 function createPanelMaterial(scene,name){
  const m=new StandardMaterial(name,scene);m.diffuseColor=new Color3(.25,.65,.6);
  m.specularColor=new Color3(.4,.4,.4);m.specularPower=32;m.emissiveColor=Color3.Black();m.alpha=1;return m;
 }
 const before=[scene.materials.length,scene.meshes.length,scene.cameras.length,scene.lights.length];
 const a=createPanelMaterial(scene,'panel-a'),b=createPanelMaterial(scene,'panel-b');
 assert.deepEqual([scene.materials.length,scene.meshes.length,scene.cameras.length,scene.lights.length],[before[0]+2,...before.slice(1)]);
 assert.notEqual(a,b);assert.equal(a.name,'panel-a');assert.equal(b.name,'panel-b');
 a.diffuseColor=Color3.Red();assert.deepEqual(b.diffuseColor.asArray(),[.25,.65,.6]);
}));
test('color lesson: changing clear color preserves material RGB and alpha',()=>withScene(scene=>{
 const material=new StandardMaterial('panel',scene);material.alpha=.6;
 const before=scene.clearColor.asArray();material.diffuseColor=Color3.FromHexString('#4080ff');
 assert.deepEqual(scene.clearColor.asArray(),before);
 const {r,g,b}=Color3.FromHexString('#102030');scene.clearColor=new Color4(r,g,b,1);
 assert.deepEqual(scene.clearColor.asArray(),[16/255,32/255,48/255,1]);
 assert.deepEqual(material.diffuseColor.asArray(),[64/255,128/255,1]);assert.equal(material.alpha,.6);
}));
test('wireframe lesson: independent material toggle preserves all three meshes and indices',()=>withScene(scene=>{
 const meshes=[0,1,2].map(i=>MeshBuilder.CreateBox('box-'+i,{},scene));
 const shared=new StandardMaterial('shared',scene),reference=new StandardMaterial('reference',scene);
 meshes[0].material=shared;meshes[1].material=shared;meshes[2].material=reference;
 const originals=meshes.map(m=>({geometry:m.geometry,indices:Array.from(m.getIndices())}));
 shared.wireframe=true;assert.deepEqual(meshes.map(m=>m.material.wireframe),[true,true,false]);
 const copy=shared.clone('independent');assert.ok(copy);meshes[1].material=copy;
 shared.wireframe=false;copy.wireframe=false;copy.wireframe=true;
 assert.deepEqual(meshes.map(m=>m.material.wireframe),[false,true,false]);
 meshes.forEach((m,i)=>{assert.equal(m.geometry,originals[i].geometry);assert.deepEqual(Array.from(m.getIndices()),originals[i].indices);assert.equal(m.getTotalVertices(),24);assert.equal(m.getTotalIndices(),36);});
 assert.equal(scene.meshes.length,3);
}));


test('inspect lesson: disabled object remains in inventory with unchanged geometry',()=>withScene(scene=>{
 const first=MeshBuilder.CreateBox('box',{},scene),second=MeshBuilder.CreateBox('box-2',{},scene);
 const totals=()=>[scene.meshes.length,scene.meshes.reduce((n,m)=>n+m.getTotalVertices(),0),scene.meshes.reduce((n,m)=>n+m.getTotalIndices(),0)];
 assert.deepEqual(totals(),[2,48,72]);second.setEnabled(false);
 assert.equal(second.isEnabled(),false);assert.equal(second.isVisible,true);assert.equal(second.visibility,1);
 assert.equal(scene.getMeshByName('box-2'),second);assert.deepEqual(totals(),[2,48,72]);
 second.dispose();assert.equal(scene.getMeshByName('box-2'),null);assert.deepEqual(totals(),[1,24,36]);assert.equal(scene.meshes[0],first);
}));
test('debug transform lesson: physical hinge and configured pivot differ before repair',()=>withScene(scene=>{
 const door=MeshBuilder.CreateBox('door',{width:2,height:2,depth:.15},scene),hinge=new Vector3(-1,0,0);
 const check=(v,expected)=>v.asArray().forEach((value,i)=>assert.ok(Math.abs(value-expected[i])<1e-5));
 door.rotation.y=Math.PI/2;door.computeWorldMatrix(true);
 check(door.getAbsolutePivotPoint(),[0,0,0]);check(Vector3.TransformCoordinates(hinge,door.getWorldMatrix()),[0,0,1]);
 door.rotation.y=0;door.computeWorldMatrix(true);door.setPivotPoint(hinge,Space.LOCAL);
 for(const angle of [0,Math.PI/4,Math.PI/2]){
  door.rotation.y=angle;door.computeWorldMatrix(true);
  check(door.getAbsolutePivotPoint(),[-1,0,0]);check(Vector3.TransformCoordinates(hinge,door.getWorldMatrix()),[-1,0,0]);
 }
}));
test('metrics lesson: registered geometry deltas return to baseline after extra boxes disposed',()=>withScene(scene=>{
 MeshBuilder.CreateBox('container',{width:3,height:2,depth:.8},scene);
 MeshBuilder.CreateSphere('reference-beacon',{diameter:.6},scene);
 MeshBuilder.CreateGround('floor',{width:18,height:20},scene);
 const totals=()=>[scene.meshes.length,scene.meshes.reduce((n,m)=>n+m.getTotalVertices(),0),scene.meshes.reduce((n,m)=>n+m.getTotalIndices(),0)];
 const base=totals();assert.equal(base[0],3);
 for(const count of [100,200]){
  const extras=Array.from({length:count},(_,i)=>MeshBuilder.CreateBox('sample-'+i,{size:.25},scene));
  assert.deepEqual(totals().map((n,i)=>n-base[i]),[count,count*24,count*36]);
  extras.forEach(m=>m.dispose());assert.deepEqual(totals(),base);
 }
}));

test('material ownership: disposing the unused clone does not unregister shared paint',()=>withScene(scene=>{
 const first=MeshBuilder.CreateBox('first',{},scene),second=MeshBuilder.CreateBox('second',{},scene);
 const paint=new StandardMaterial('paint',scene),copy=paint.clone('copy');assert.ok(copy);
 first.material=paint;second.material=copy;
 second.dispose();assert.ok(scene.materials.includes(copy));
 assert.equal(scene.meshes.some(mesh=>mesh.material===copy),false);
 copy.dispose();assert.ok(!scene.materials.includes(copy));assert.ok(scene.materials.includes(paint));assert.equal(first.material,paint);
}));
test('material presets edit existing objects without accumulating registered materials',()=>withScene(scene=>{
 const a=new StandardMaterial('a',scene),b=new StandardMaterial('b',scene);
 b.diffuseColor=new Color3(.25,.65,.6);
 const count=scene.materials.length;
 for(const color of ['#4080ff','#4080ff','#000000','#ffffff','#4080ff']){
  a.diffuseColor=Color3.FromHexString(color);assert.equal(scene.materials.length,count);
  assert.deepEqual(b.diffuseColor.asArray(),[.25,.65,.6]);
 }
 assert.deepEqual(a.diffuseColor.asArray(),[64/255,128/255,1]);
 assert.deepEqual(Color3.FromHexString('#000000').asArray(),[0,0,0]);
 assert.deepEqual(Color3.FromHexString('#ffffff').asArray(),[1,1,1]);
}));
test('diffuse channel model combines intensity independently of material and light color',()=>{
 const material=new Color3(1,.2,.1),light=new Color3(.5,1,.25);
 for(const [intensity,expected] of [[.8,[.4,.16,.02]],[.4,[.2,.08,.01]]]){
  material.multiply(light).scale(intensity).asArray().forEach((value,i)=>assert.ok(Math.abs(value-expected[i])<1e-10));
 }
 assert.deepEqual(material.asArray(),[1,.2,.1]);assert.deepEqual(light.asArray(),[.5,1,.25]);
});
test('opaque orange and half-transparent blue yield different overlap by order',()=>{
 const orange=[240,110,60],blue=[40,110,210],back=[30,30,30];
 const over=(front,background,alpha)=>front.map((v,i)=>v*alpha+background[i]*(1-alpha));
 assert.deepEqual(over(orange,over(blue,back,.5),1),orange);
 assert.deepEqual(over(blue,over(orange,back,1),.5),[140,110,135]);
});
test('independent wireframe cycles preserve material and geometry identities',()=>withScene(scene=>{
 const meshes=[0,1,2].map(i=>MeshBuilder.CreateBox('box-'+i,{},scene));
 const shared=new StandardMaterial('shared',scene),copy=shared.clone('copy'),other=new StandardMaterial('other',scene);assert.ok(copy);
 const materials=[shared,copy,other];meshes.forEach((m,i)=>m.material=materials[i]);
 const geometries=meshes.map(m=>m.geometry),count=scene.materials.length;
 for(const wireframe of [false,true,false,true,false,true,false]){
  copy.wireframe=wireframe;
  assert.deepEqual(meshes.map(m=>m.material.wireframe),[false,wireframe,false]);
  assert.equal(scene.materials.length,count);
  meshes.forEach((m,i)=>{assert.equal(m.material,materials[i]);assert.equal(m.geometry,geometries[i]);});
 }
}));

test('diagnostic inventory distinguishes disabled, invisible and alpha-zero states',()=>withScene(scene=>{
 const first=MeshBuilder.CreateBox('box',{},scene),second=MeshBuilder.CreateBox('box-2',{},scene);
 const material=new StandardMaterial('independent',scene);second.material=material;
 const snapshot=()=>[second.isEnabled(),second.isVisible,second.visibility,material.alpha];
 second.isVisible=false;assert.deepEqual(snapshot(),[true,false,1,1]);second.isVisible=true;
 second.visibility=0;assert.deepEqual(snapshot(),[true,true,0,1]);second.visibility=1;
 material.alpha=0;assert.deepEqual(snapshot(),[true,true,1,0]);material.alpha=1;
 second.setEnabled(false);assert.deepEqual(snapshot(),[false,true,1,1]);
 assert.equal(scene.getMeshByName('box-2'),second);assert.equal(scene.meshes.length,2);
 assert.equal(first.isEnabled(),true);
}));
test('debug transform: a fixed hinge does not prove the door angle uses correct units',()=>withScene(scene=>{
 const door=MeshBuilder.CreateBox('door',{width:2,height:2,depth:.15},scene);
 door.setPivotPoint(new Vector3(-1,0,0),Space.LOCAL);
 const free=new Vector3(1,0,0);
 door.rotation.y=90;
 const wrong=Vector3.TransformCoordinates(free,door.computeWorldMatrix(true));
 assert.ok(Vector3.Distance(door.getAbsolutePivotPoint(),new Vector3(-1,0,0))<1e-5);
 door.rotation.y=Math.PI/2;
 const right=Vector3.TransformCoordinates(free,door.computeWorldMatrix(true));
 assert.ok(Vector3.Distance(right,new Vector3(-1,0,-2))<1e-5);
 assert.ok(Vector3.Distance(wrong,right)>.1);
 assert.ok(Vector3.Distance(door.getAbsolutePivotPoint(),new Vector3(-1,0,0))<1e-5);
}));
test('metrics: per-mesh geometry totals count shared records repeatedly',()=>withScene(scene=>{
 const original=MeshBuilder.CreateBox('box',{},scene),a=original.clone('a'),b=original.clone('b');assert.ok(a&&b);
 const totals=()=>[scene.meshes.length,scene.meshes.reduce((n,m)=>n+m.getTotalVertices(),0),scene.meshes.reduce((n,m)=>n+m.getTotalIndices(),0),new Set(scene.meshes.map(m=>m.geometry)).size];
 assert.deepEqual(totals(),[3,72,108,1]);a.setEnabled(false);assert.deepEqual(totals(),[3,72,108,1]);
 a.dispose();assert.deepEqual(totals(),[2,48,72,1]);
}));

test('StandardMaterial worked finish presets retain mesh link, diffuse color and resource count',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('panel',{},scene);
 const material=new StandardMaterial('panel',scene);
 material.diffuseColor=new Color3(.25,.65,.6);
 mesh.material=material;
 const count=scene.materials.length;
 function applyFinish(material,polished){
  material.specularColor=polished?new Color3(.8,.8,.8):new Color3(.15,.15,.15);
  material.specularPower=polished?96:12;
 }
 for(const polished of [true,false,true,false]){
  applyFinish(material,polished);
  assert.equal(mesh.material,material);assert.equal(scene.materials.length,count);
  assert.deepEqual(material.diffuseColor.asArray(),[.25,.65,.6]);
  assert.deepEqual(material.specularColor.asArray(),Array(3).fill(polished?.8:.15));
  assert.equal(material.specularPower,polished?96:12);
 }
}));

import {specularProfile, diffuseChannels, composite} from '../../../courses/babylon/laboratories/materials/materialModel.ts';

// Analytic teaching models and Babylon object/state checks, not pixel readbacks.
const materialNear=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' != '+b);
const materialRGB=(actual,expected)=>actual.asArray().forEach((value,i)=>materialNear(value,expected[i]));
const meshState=m=>({mesh:m,geometry:m.geometry,position:m.position.asArray(),vertices:Array.from(m.getVerticesData(VertexBuffer.PositionKind)),normals:Array.from(m.getVerticesData(VertexBuffer.NormalKind)),indices:Array.from(m.getIndices())});
function sameMeshState(m,s,checkPosition=true){
 assert.equal(m,s.mesh);assert.equal(m.geometry,s.geometry);
 if(checkPosition)assert.deepEqual(m.position.asArray(),s.position);
 assert.deepEqual(Array.from(m.getVerticesData(VertexBuffer.PositionKind)),s.vertices);
 assert.deepEqual(Array.from(m.getVerticesData(VertexBuffer.NormalKind)),s.normals);
 assert.deepEqual(Array.from(m.getIndices()),s.indices);
}
const materialInventory=scene=>[scene.materials.length,scene.meshes.length,scene.cameras.length,scene.lights.length];

test('Materials transfer: four containers switch reusable material references without accumulating resources',()=>withScene(scene=>{
 const body=new StandardMaterial('body',scene),warning=new StandardMaterial('warning',scene);
 body.diffuseColor=Color3.Blue();warning.diffuseColor=Color3.Red();
 const meshes=[-3,-1,1,3].map(x=>{const m=MeshBuilder.CreateBox('container',{size:1},scene);m.position.x=x;m.material=body;return m;});
 const states=meshes.map(meshState),base=materialInventory(scene);
 const apply=mode=>meshes.forEach((m,i)=>{m.material=(mode==='alert'&&(i===1||i===3))||(mode==='service'&&i===2)?warning:body;});
 for(const [mode,expected,unique] of [
  ['normal',[body,body,body,body],1],['alert',[body,warning,body,warning],2],
  ['alert',[body,warning,body,warning],2],['service',[body,body,warning,body],2],
  ['normal',[body,body,body,body],1],
 ]){
  apply(mode);meshes.forEach((m,i)=>{assert.equal(m.material,expected[i]);sameMeshState(m,states[i]);});
  assert.equal(new Set(meshes.map(m=>m.material)).size,unique);assert.deepEqual(materialInventory(scene),base);
 }
 warning.diffuseColor=Color3.Green();apply('alert');
 assert.deepEqual(meshes.map(m=>m.material.diffuseColor.asArray()),[[0,0,1],[0,1,0],[0,0,1],[0,1,0]]);
 assert.deepEqual(materialInventory(scene),base);
}));

test('Materials transfer: full StandardMaterial presets restore all owned properties independently',()=>withScene(scene=>{
 const a=new StandardMaterial('panel-a',scene),b=new StandardMaterial('panel-b',scene);
 const meshes=[a,b].map((m,i)=>{const box=MeshBuilder.CreateBox('panel-'+i,{size:1},scene);box.position.x=i*2;box.material=m;return box;});
 const light=new DirectionalLight('key',new Vector3(0,-1,0),scene);light.intensity=.8;
 new UniversalCamera('camera',new Vector3(0,2,-6),scene);
 const presets={normal:[[.4,.4,.4],32,[0,0,0]],inspect:[[.8,.8,.8],96,[0,0,0]],signal:[[0,0,0],32,[.3,.1,0]]};
 const apply=(m,mode)=>{const [specular,power,emissive]=presets[mode];m.diffuseColor=new Color3(.25,.65,.6);m.specularColor=new Color3(...specular);m.specularPower=power;m.emissiveColor=new Color3(...emissive);m.alpha=1;m.wireframe=false;};
 const verify=(m,mode)=>{const [specular,power,emissive]=presets[mode];materialRGB(m.diffuseColor,[.25,.65,.6]);materialRGB(m.specularColor,specular);materialRGB(m.emissiveColor,emissive);assert.equal(m.specularPower,power);assert.equal(m.alpha,1);assert.equal(m.wireframe,false);};
 apply(b,'normal');const base=materialInventory(scene),states=meshes.map(meshState);
 for(const mode of ['normal','inspect','signal','inspect','normal','normal']){
  apply(a,mode);verify(a,mode);verify(b,'normal');
  assert.equal(meshes[0].material,a);assert.equal(meshes[1].material,b);
  meshes.forEach((m,i)=>sameMeshState(m,states[i]));assert.deepEqual(materialInventory(scene),base);
 }
 materialRGB(a.diffuseColor.scale(light.intensity),[.2,.52,.48]);
 light.setEnabled(false);apply(a,'normal');materialRGB(a.emissiveColor,[0,0,0]);
 apply(a,'signal');materialRGB(a.emissiveColor,[.3,.1,0]);assert.equal(light.isEnabled(),false);
 light.setEnabled(true);assert.equal(scene.lights[0],light);assert.deepEqual(materialInventory(scene),base);
}));

test('Materials transfer: HEX round trips and independent diffuse, background and alpha settings',()=>withScene(scene=>{
 const material=new StandardMaterial('panel',scene),mesh=MeshBuilder.CreateBox('panel',{size:1},scene);mesh.material=material;
 const base=materialInventory(scene),state=meshState(mesh);
 const read=value=>{if(!/^#[0-9a-f]{6}$/i.test(value))throw new RangeError('Expected RGB hex');return Color3.FromHexString(value);};
 const toHex=color=>'#'+color.asArray().map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
 const setDiffuse=value=>{material.diffuseColor=read(value);};
 const setBackground=value=>{const {r,g,b}=read(value);scene.clearColor=new Color4(r,g,b,1);};
 const reset=()=>{setDiffuse('#336699');setBackground('#102030');material.alpha=.75;};
 const snapshot=()=>[material.diffuseColor.asArray(),scene.clearColor.asArray(),material.alpha];
 reset();const initial=snapshot();
 assert.deepEqual(initial,[[.2,.4,.6],[16/255,32/255,48/255,1],.75]);
 const actions=[()=>setDiffuse('#a6c040'),()=>setBackground('#204080'),()=>{material.alpha=.25;}];
 for(const order of [actions,[...actions].reverse(),actions]){
  order.forEach(fn=>fn());
  assert.deepEqual(snapshot(),[[166/255,192/255,64/255],[32/255,64/255,128/255,1],.25]);
  const before=snapshot();assert.throws(()=>setDiffuse('#xyzxyz'),RangeError);assert.throws(()=>setBackground('#bad'),RangeError);assert.deepEqual(snapshot(),before);
  reset();assert.deepEqual(snapshot(),initial);
 }
 for(const value of ['#000000','#ffffff','#4080ff','#a6c040','#204080'])assert.equal(toHex(read(value)),value);
 assert.equal(toHex(new Color3(1,.5,0)),'#ff8000');
 const original=read('#4080ff'),copy=original.clone();copy.r=1;materialRGB(original,[64/255,128/255,1]);
 assert.equal(mesh.material,material);sameMeshState(mesh,state);assert.deepEqual(materialInventory(scene),base);
}));

test('Materials transfer: inverse diffuse selection rejects unreachable targets without mutating resources',()=>withScene(scene=>{
 const light=new DirectionalLight('key',new Vector3(0,-1,0),scene);light.intensity=.8;light.diffuse=new Color3(.5,1,.25);
 const control=new StandardMaterial('control',scene),edited=new StandardMaterial('edited',scene);
 control.diffuseColor=new Color3(.5,.5,.5);
 const meshes=[control,edited].map(m=>{const box=MeshBuilder.CreateBox('panel',{size:1},scene);box.material=m;return box;});
 const states=meshes.map(meshState),base=materialInventory(scene);
 const choose=(target,effective)=>{
  const values=target.asArray().map((c,i)=>{const e=effective.asArray()[i];if(!Number.isFinite(c)||!Number.isFinite(e)||c<0||e<0)return null;if(e===0)return c===0?0:null;return c/e<=1?c/e:null;});
  return values.some(v=>v===null)?null:new Color3(...values);
 };
 const apply=(target,expected)=>{
  const e=light.diffuse.scale(light.intensity),before=edited.diffuseColor,solution=choose(new Color3(...target),e);
  if(expected===null){assert.equal(solution,null);assert.equal(edited.diffuseColor,before);}
  else{assert.ok(solution);edited.diffuseColor=solution;materialRGB(solution,expected);materialRGB(solution.multiply(e),target);}
  materialRGB(control.diffuseColor,[.5,.5,.5]);assert.deepEqual(materialInventory(scene),base);meshes.forEach((m,i)=>sameMeshState(m,states[i]));
 };
 apply([.2,.4,.1],[.5,.5,.5]);apply([.1,.6,.05],[.25,.75,.25]);apply([.5,.4,.1],null);
 light.diffuse=new Color3(0,1,.25);apply([.2,.4,.1],null);apply([0,.4,.1],[0,.5,.5]);apply([0,.4,.1],[0,.5,.5]);
 assert.equal(scene.lights[0],light);assert.equal(meshes[0].material,control);assert.equal(meshes[1].material,edited);
 materialRGB(new Color3(...diffuseChannels('#4080ff','#808080')),[64*128/255**2,128*128/255**2,128/255]);
}));

test('Materials transfer: inverse specular half-level and independent zero-color gates',()=>withScene(scene=>{
 const sphere=MeshBuilder.CreateSphere('sphere',{diameter:2,segments:24},scene),m=new StandardMaterial('surface',scene);sphere.material=m;
 const light=new PointLight('key',new Vector3(0,4,-4),scene);light.specular=Color3.White();light.diffuse=Color3.White();
 const base=materialInventory(scene),state=meshState(sphere),diffuse=m.diffuseColor.clone(),p=Math.log(.5)/Math.log(Math.cos(Math.PI/12));
 materialNear(p,19.993727358517113);assert.equal(Math.round(p/4)*4,20);
 for(const [power,half,at30] of [[4,32.7650997396489,.5625],[32,11.882460724652685,.010022595757618569],[128,5.957353061399504,1.0090689833159439e-8]]){
  materialNear(Math.acos(.5**(1/power))*180/Math.PI,half);
  assert.ok(Math.abs(specularProfile(30,power)-at30)<1e-12);
 }
 m.specularPower=p;materialNear(m.specularPower,p);
 [0,15,30].forEach((d,i)=>materialNear(specularProfile(d,m.specularPower),[1,.5,.05636434725303643][i]));
 [0,15,30].forEach((d,i)=>materialNear(specularProfile(d,4),[1,.8705127018922194,.5625][i]));
 const materialColor=new Color3(.8,.5,.25),lightColor=new Color3(.5,1,.4);
 for(const [mc,lc,expected] of [[materialColor,lightColor,[.2,.25,.05]],[Color3.Black(),lightColor,[0,0,0]],[materialColor,Color3.Black(),[0,0,0]],[materialColor,lightColor,[.2,.25,.05]]]){
  m.specularColor=mc;light.specular=lc;materialRGB(m.specularColor.multiply(light.specular).scale(.5),expected);
  materialRGB(m.diffuseColor,diffuse.asArray());materialRGB(light.diffuse,[1,1,1]);
  assert.equal(sphere.material,m);sameMeshState(sphere,state);assert.deepEqual(materialInventory(scene),base);
 }
}));

test('Materials transfer: emissive indicator and point illumination are independent state channels',()=>withScene(scene=>{
 const indicator=MeshBuilder.CreateSphere('indicator',{diameter:.4},scene),panel=MeshBuilder.CreateGround('panel',{width:2,height:2},scene);
 indicator.position.set(1,1,0);
 const beacon=new StandardMaterial('beacon',scene),surface=new StandardMaterial('panel',scene);indicator.material=beacon;panel.material=surface;
 beacon.diffuseColor=Color3.Black();beacon.specularColor=Color3.Black();surface.diffuseColor=new Color3(.6,.6,.6);surface.emissiveColor=Color3.Black();surface.specularColor=Color3.Black();
 const light=new PointLight('lamp',new Vector3(0,2,0),scene);light.diffuse=Color3.Red();light.range=5;
 const base=materialInventory(scene),states=[indicator,panel].map(meshState);
 for(const [emissive,enabled,intensity,expected] of [[false,false,1,0],[true,false,1,0],[true,true,1,.36],[false,true,1,.36],[true,true,.5,.18],[false,false,1,0],[false,false,1,0]]){
  beacon.emissiveColor=emissive?Color3.Red():Color3.Black();light.setEnabled(enabled);light.intensity=intensity;
  const offset=light.position.subtract(panel.position),distance=offset.length();
  const facing=Vector3.Dot(Vector3.Up(),offset.normalize());
  materialNear(distance,2);materialNear(facing,1);
  const factor=light.isEnabled()?light.intensity*Math.max(0,1-distance/light.range)*Math.max(0,facing):0;
  materialRGB(surface.diffuseColor.multiply(light.diffuse).scale(factor),[expected,0,0]);
  materialRGB(beacon.emissiveColor,[emissive?1:0,0,0]);materialRGB(surface.emissiveColor,[0,0,0]);
  assert.equal(light.isEnabled(),enabled);assert.equal(scene.lights[0],light);
  assert.equal(indicator.material,beacon);assert.equal(panel.material,surface);
  [indicator,panel].forEach((m,i)=>sameMeshState(m,states[i]));assert.deepEqual(materialInventory(scene),base);
 }
}));

test('Materials transfer: unequal alpha layers preserve background weight and registered mesh state',()=>withScene(scene=>{
 const orange=MeshBuilder.CreatePlane('orange',{size:2},scene),blue=MeshBuilder.CreatePlane('blue',{size:2},scene);
 orange.position.set(-.5,0,4);blue.position.set(.5,0,6);
 const om=new StandardMaterial('orange',scene),bm=new StandardMaterial('blue',scene);orange.material=om;blue.material=bm;
 om.emissiveColor=Color3.FromHexString('#f06e3c');bm.emissiveColor=Color3.FromHexString('#286ed2');
 const bg=new Color3(30/255,30/255,30/255);scene.clearColor=new Color4(bg.r,bg.g,bg.b,1);
 for(const m of [om,bm]){m.disableLighting=true;m.specularColor=Color3.Black();m.backFaceCulling=false;m.useSpecularOverAlpha=false;}
 const meshes=[orange,blue],states=meshes.map(meshState),base=materialInventory(scene);
 const over=(front,back,a)=>front.scale(a).add(back.scale(1-a));
 const result=()=>{const [front,middle]=[orange,blue].sort((a,b)=>a.position.z-b.position.z).map(m=>m.material);return over(front.emissiveColor,over(middle.emissiveColor,bg,middle.alpha),front.alpha);};
 for(const [oz,bz,oa,ba,expected] of [[4,6,.25,.75,[88.125,95,138.75]],[6,4,.25,.75,[50.625,95,166.875]],[6,4,0,0,[30,30,30]],[4,6,.25,.75,[88.125,95,138.75]],[4,6,.25,.75,[88.125,95,138.75]]]){
  orange.position.z=oz;blue.position.z=bz;om.alpha=oa;bm.alpha=ba;
  materialRGB(result(),expected.map(v=>v/255));assert.equal(orange.isEnabled(),true);assert.equal(blue.isEnabled(),true);
  assert.equal(orange.material,om);assert.equal(blue.material,bm);
  meshes.forEach((m,i)=>sameMeshState(m,states[i],false));assert.deepEqual(materialInventory(scene),base);
  materialNear(scene.clearColor.a,1);
 }
 assert.deepEqual(composite([240,110,60],[40,110,210],.25),[90,110,172.5]);
}));

test('Materials transfer: two triangulations retain different diagonals across wireframe cycles',()=>withScene(scene=>{
 const positions=[0,0,0,2,0,0,2,1,0,0,1,0],indices=[[0,1,2,0,2,3],[0,1,3,1,2,3]];
 const mat=new StandardMaterial('diagnostic',scene);mat.emissiveColor=new Color3(.3,.4,.5);mat.specularColor=Color3.Black();mat.backFaceCulling=false;
 const panels=indices.map((ix,i)=>{const m=new Mesh('panel-'+i,scene),data=new VertexData(),normals=[];VertexData.ComputeNormals(positions,ix,normals);data.positions=positions.slice();data.indices=ix.slice();data.normals=normals;data.applyToMesh(m);m.position.x=i*3;m.material=mat;return m;});
 const edges=ix=>{const result=new Set();for(let i=0;i<ix.length;i+=3){const [a,b,c]=[ix[i],ix[i+1],ix[i+2]];for(const [x,y] of [[a,b],[b,c],[c,a]])result.add(Math.min(x,y)+':'+Math.max(x,y));}return result;};
 const states=panels.map(meshState),base=materialInventory(scene);
 const first=edges(panels[0].getIndices()),second=edges(panels[1].getIndices());
 assert.equal(first.size,5);assert.equal(second.size,5);assert.ok(first.has('0:2')&&!first.has('1:3'));assert.ok(second.has('1:3')&&!second.has('0:2'));
 for(const enabled of [false,true,false,true,false,true,false]){
  mat.wireframe=enabled;
  panels.forEach((m,i)=>{assert.equal(m.material,mat);assert.equal(m.material.wireframe,enabled);sameMeshState(m,states[i]);assert.equal(m.getTotalVertices(),4);assert.equal(m.getTotalIndices(),6);assert.equal(edges(m.getIndices()).size,5);});
  assert.deepEqual(materialInventory(scene),base);
 }
 assert.notEqual(panels[0].geometry,panels[1].geometry);
 const cube=MeshBuilder.CreateBox('cube',{size:1},scene);assert.equal(edges(cube.getIndices()).size,30);
}));

import {frameMs,validFps,geometryDelta} from '../../../courses/babylon/laboratories/debugging/debugModel.ts';

test('Debugging transfer: duplicate names and visibility states are distinguished by resource identity',()=>withScene(scene=>{
 const paint=new StandardMaterial('paint',scene),reference=new StandardMaterial('reference',scene);
 const meshes=[-3,-1,1,3].map((x,i)=>{const m=MeshBuilder.CreateBox(i<2?'container':'control-'+i,{size:1},scene);m.position.x=x;m.material=i<2?paint:reference;return m;});
 const states=meshes.map(meshState);
 const inventory=()=>{const rows=scene.meshes.map(m=>({id:m.uniqueId,name:m.name,enabled:m.isEnabled(),visible:m.isVisible,visibility:m.visibility,alpha:m.material.alpha,materialId:m.material.uniqueId,vertices:m.getTotalVertices(),indices:m.getTotalIndices()}));return {rows,totals:[rows.length,rows.reduce((s,r)=>s+r.vertices,0),rows.reduce((s,r)=>s+r.indices,0),new Set(rows.map(r=>r.materialId)).size]};};
 const [first,second]=meshes;
 assert.equal(scene.meshes.filter(m=>m.name==='container').length,2);assert.notEqual(first.uniqueId,second.uniqueId);
 assert.notEqual(first,second);assert.deepEqual(inventory().totals,[4,96,144,2]);
 const baseline=inventory().rows;
 for(const [apply,undo,key,value] of [
  [()=>second.setEnabled(false),()=>second.setEnabled(true),'enabled',false],
  [()=>{second.isVisible=false;},()=>{second.isVisible=true;},'visible',false],
  [()=>{second.visibility=0;},()=>{second.visibility=1;},'visibility',0],
 ]){
  apply();const current=inventory();
  assert.deepEqual(current.totals,[4,96,144,2]);
  assert.deepEqual(current.rows,baseline.map((row,j)=>j===1?{...row,[key]:value}:row));
  undo();assert.deepEqual(inventory().rows,baseline);
 }
 paint.alpha=0;assert.deepEqual(inventory().rows.map(r=>r.alpha),[0,0,1,1]);
 paint.alpha=1;const copy=paint.clone('independent');assert.ok(copy);second.material=copy;copy.alpha=0;
 assert.deepEqual(inventory().totals,[4,96,144,3]);assert.deepEqual(inventory().rows.map(r=>r.alpha),[1,0,1,1]);
 meshes.forEach((m,j)=>sameMeshState(m,states[j]));copy.alpha=1;second.dispose();
 assert.deepEqual(inventory().totals,[3,72,108,2]);assert.equal(scene.meshes.filter(m=>m.name==='container').length,1);
 assert.ok(scene.materials.includes(copy));assert.ok(!scene.meshes.some(m=>m.material===copy));
 copy.dispose();assert.ok(!scene.materials.includes(copy));assert.ok(scene.materials.includes(paint));assert.ok(scene.materials.includes(reference));
 assert.equal(first.material,paint);
}));

test('Debugging transfer: depth clipping and disabled state are independently reversible',()=>withScene(scene=>{
 const camera=new UniversalCamera('observer',Vector3.Zero(),scene);camera.setTarget(new Vector3(0,0,1));camera.minZ=.1;camera.maxZ=30;
 camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.orthoLeft=-4;camera.orthoRight=4;camera.orthoBottom=-3;camera.orthoTop=3;scene.activeCamera=camera;
 const container=MeshBuilder.CreateBox('container',{size:2},scene),reference=MeshBuilder.CreateBox('reference',{size:2},scene);
 container.position.set(-1.5,0,4);reference.position.set(1.5,0,10);
 const cm=new StandardMaterial('container',scene),rm=new StandardMaterial('reference',scene);container.material=cm;reference.material=rm;rm.emissiveColor=Color3.White();
 const objects=[container,reference],states=objects.map(meshState),base=materialInventory(scene);
 function classify(mesh){
  mesh.computeWorldMatrix(true);const view=camera.getViewMatrix(true);
  return depthRange(mesh.getBoundingInfo().boundingBox.vectorsWorld.map(v=>Vector3.TransformCoordinates(v,view).z),camera.minZ,camera.maxZ);
 }
 let completed=0;
 for(const [near,enabled,expected] of [[.1,true,'inside-depth'],[6,false,'outside-near'],[6,true,'outside-near'],[.1,true,'inside-depth'],[6,false,'outside-near'],[.1,false,'inside-depth'],[.1,true,'inside-depth']]){
  camera.minZ=near;container.setEnabled(enabled);
  const a=classify(container),b=classify(reference);
  materialNear(a.min,3);materialNear(a.max,5);materialNear(b.min,9);materialNear(b.max,11);
  assert.equal(a.state,expected);assert.equal(b.state,'inside-depth');assert.equal(container.isEnabled(),enabled);
  assert.equal(reference.isEnabled(),true);assert.equal(scene.activeCamera,camera);
  scene.render();completed++;
  assert.equal(container.material,cm);assert.equal(reference.material,rm);
  objects.forEach((m,j)=>sameMeshState(m,states[j]));assert.deepEqual(materialInventory(scene),base);
  assert.equal(scene.meshes.reduce((s,m)=>s+m.getTotalVertices(),0),48);assert.equal(scene.meshes.reduce((s,m)=>s+m.getTotalIndices(),0),72);
 }
 assert.equal(completed,7);
}));

test('Debugging transfer: translated door hinge and free edge distinguish pivot and radian faults',()=>withScene(scene=>{
 const door=MeshBuilder.CreateBox('door',{width:3,height:2,depth:.2},scene);door.position.set(4,1,-2);
 const material=new StandardMaterial('door',scene);door.material=material;
 const state=meshState(door),base=materialInventory(scene),hinge=new Vector3(-1.5,0,0),edge=new Vector3(1.5,0,0);
 const point=v=>Vector3.TransformCoordinates(v,door.computeWorldMatrix(true));
 const same=(actual,expected)=>actual.asArray().forEach((v,j)=>materialNear(v,expected[j]));
 door.rotation.y=Math.PI/2;same(point(hinge),[4,1,-.5]);same(point(edge),[4,1,-3.5]);same(door.getAbsolutePivotPoint(),[4,1,-2]);
 door.rotation.y=0;door.computeWorldMatrix(true);door.setPivotPoint(hinge,Space.LOCAL);
 for(const [angle,expected] of [[0,[5.5,1,-2]],[Math.PI/4,[2.5+3/Math.sqrt(2),1,-2-3/Math.sqrt(2)]],[Math.PI/2,[2.5,1,-5]],[-Math.PI/2,[2.5,1,1]],[90,[1.1557791516124896,1,-4.681989990801673]],[Math.PI/2,[2.5,1,-5]],[Math.PI/2,[2.5,1,-5]]]){
  door.rotation.y=angle;same(point(hinge),[2.5,1,-2]);same(door.getAbsolutePivotPoint(),[2.5,1,-2]);same(point(edge),expected);
  assert.equal(door.material,material);sameMeshState(door,state);assert.deepEqual(materialInventory(scene),base);
 }
}));

test('Debugging transfer: clone inventory and FPS summaries do not imply GPU work',()=>withScene(scene=>{
 const original=MeshBuilder.CreateBox('original',{size:1},scene),mat=new StandardMaterial('shared',scene);original.material=mat;
 const geometry=original.geometry,base=scene.materials.length;
 const inventory=()=>[scene.meshes.length,scene.meshes.reduce((s,m)=>s+m.getTotalVertices(),0),scene.meshes.reduce((s,m)=>s+m.getTotalIndices(),0),new Set(scene.meshes.map(m=>m.geometry).filter(Boolean)).size];
 const verify=expected=>{assert.deepEqual(inventory(),expected);assert.equal(scene.materials.length,base);assert.equal(original.geometry,geometry);for(const m of scene.meshes){assert.equal(m.geometry,geometry);assert.equal(m.material,mat);}};
 verify([1,24,36,1]);
 const copies=Array.from({length:5},(_,j)=>{const m=original.clone('copy-'+j);assert.ok(m);m.position.x=j+1;return m;});
 verify([6,144,216,1]);copies[0].setEnabled(false);copies[1].setEnabled(false);verify([6,144,216,1]);
 copies[0].dispose();copies[1].dispose();verify([4,96,144,1]);
 for(let j=0;j<2;j++){const m=original.clone('replacement-'+j);assert.ok(m);m.position.x=6+j;}
 verify([6,144,216,1]);
 const summarize=samples=>{if(samples.length!==3||samples.some(v=>validFps(v)===null))throw new RangeError('Expected three valid FPS samples');const [min,median,max]=[...samples].sort((a,b)=>a-b);return {fps:[min,median,max],interval:[frameMs(max),frameMs(median),frameMs(min)]};};
 for(const [samples,fps,interval] of [[[60,58,59],[58,59,60],[1000/60,1000/59,1000/58]],[[40,42,41],[40,41,42],[1000/42,1000/41,25]]]){
  const originalSamples=[...samples],s=summarize(samples);assert.deepEqual(s.fps,fps);assert.deepEqual(s.interval,interval);assert.deepEqual(samples,originalSamples);
 }
 for(const samples of [[0,60,60],[NaN,60,60],[Infinity,60,60],[-1,60,60],[Number.MIN_VALUE,60,60],[60,60]])assert.throws(()=>summarize(samples),RangeError);
 for(const n of [0,100,200])assert.deepEqual(geometryDelta(n),{meshes:n,vertices:n*24,indices:n*36});
}));
