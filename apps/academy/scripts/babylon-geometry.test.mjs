import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,Mesh,MeshBuilder,VertexBuffer,VertexData,Vector3,Axis,Space,StandardMaterial,ArcRotateCamera} from '@babylonjs/core';
function withScene(run){const engine=new NullEngine();const scene=new Scene(engine);try{return run(scene);}finally{try{scene.dispose();}finally{engine.dispose();}}}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-5,`${actual} != ${expected}`);
const point=(actual,expected)=>actual.asArray().forEach((v,i)=>near(v,expected[i]));
test('Babylon default box contains 24 records, 8 unique positions, 36 indices',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('box',{size:2},scene);
 const vertices=mesh.getVerticesData(VertexBuffer.PositionKind);
 assert.equal(mesh.getTotalVertices(),24);assert.equal(mesh.getTotalIndices(),36);
 const unique=new Set();for(let i=0;i<vertices.length;i+=3)unique.add(Array.from(vertices.slice(i,i+3)).join(','));
 assert.equal(unique.size,8);
}));
test('Babylon clone shares geometry but independent transform and can separate geometry',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('box',{},scene);const clone=mesh.clone('copy');
 assert.ok(clone);assert.equal(mesh.geometry,clone.geometry);
 clone.position.x=3;clone.scaling.setAll(2);assert.equal(mesh.position.x,0);assert.equal(mesh.scaling.x,1);
 clone.makeGeometryUnique();assert.notEqual(mesh.geometry,clone.geometry);assert.equal(clone.getTotalVertices(),24);
}));
test('Babylon isolated triangle normals reverse with winding',()=>{
 const positions=[-1,-1,0,1,-1,0,1,1,0],a=[],b=[];
 VertexData.ComputeNormals(positions,[0,1,2],a);VertexData.ComputeNormals(positions,[0,2,1],b);
 assert.equal(a.length,9);assert.equal(b.length,9);
 for(let i=0;i<9;i++)near(a[i],-b[i]);
 near(Math.hypot(...a.slice(0,3)),1);
});
test('Babylon local X at yaw 90 is perpendicular to world X',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('subject',{},scene);mesh.rotation.y=Math.PI/2;
 mesh.translate(Axis.X,2,Space.WORLD);point(mesh.position,[2,0,0]);
 mesh.position.setAll(0);mesh.computeWorldMatrix(true);
 mesh.translate(Axis.X,2,Space.LOCAL);point(mesh.position,[0,0,-2]);
}));
test('Babylon edge pivot remains fixed while geometric center moves',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('door',{width:2,height:2,depth:.15},scene);
 mesh.setPivotPoint(new Vector3(-1,0,0),Space.LOCAL);
 for(const angle of [0,Math.PI/4,Math.PI/2]){
  mesh.rotation.y=angle;const world=mesh.computeWorldMatrix(true);
  point(mesh.getAbsolutePivotPoint(),[-1,0,0]);
  point(Vector3.TransformCoordinates(Vector3.Zero(),world),[-1+Math.cos(angle),0,-Math.sin(angle)]);
 }
}));
test('Babylon TRS is independent of property assignment order and preserves vertex count',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('crate',{width:2,height:1,depth:1},scene);
 mesh.position.set(3,0,2);mesh.rotation.y=Math.PI/2;mesh.scaling.set(2,1,1);
 const first=mesh.computeWorldMatrix(true).clone();
 mesh.position.setAll(0);mesh.rotation.setAll(0);mesh.scaling.setAll(1);
 mesh.scaling.set(2,1,1);mesh.rotation.y=Math.PI/2;mesh.position.set(3,0,2);
 const second=mesh.computeWorldMatrix(true);first.asArray().forEach((v,i)=>near(v,second.asArray()[i]));
 const bounds=mesh.getBoundingInfo().boundingBox;
 point(bounds.maximumWorld.subtract(bounds.minimumWorld),[1,1,4]);assert.equal(mesh.getTotalVertices(),24);
}));

test('absolute translation remains idempotent across successive updates without a render',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('subject',{},scene);
 for(const [angle,distance,local,expected] of [
  [90,-2,false,[-2,0,0]],[90,2,false,[2,0,0]],[90,2,false,[2,0,0]],
  [90,2,true,[0,0,-2]],[90,-2,true,[0,0,2]],[0,2,true,[2,0,0]],
  [90,0,false,[0,0,0]],
 ]){
  mesh.position.set(0,0,0);mesh.rotation.set(0,0,0);
  mesh.setPivotPoint(Vector3.Zero(),Space.LOCAL);
  mesh.rotation.y=angle*Math.PI/180;
  mesh.computeWorldMatrix(true);
  mesh.translate(Axis.X,distance,local?Space.LOCAL:Space.WORLD);
  point(Vector3.TransformCoordinates(Vector3.Zero(),mesh.computeWorldMatrix(true)),expected);
 }
}));


test('first mesh lesson: source dimensions, world dimensions and separation',()=>withScene(scene=>{
 const large=MeshBuilder.CreateBox('box',{size:1.5},scene);
 const small=MeshBuilder.CreateBox('small',{size:.75},scene);
 const dimensions=mesh=>{
  mesh.computeWorldMatrix(true);
  const bounds=mesh.getBoundingInfo().boundingBox;
  return {local:bounds.maximum.subtract(bounds.minimum),world:bounds.maximumWorld.subtract(bounds.minimumWorld),min:bounds.minimumWorld.x,max:bounds.maximumWorld.x};
 };
 large.scaling.setAll(2);small.position.x=-2.5;
 const a=dimensions(large),b=dimensions(small);
 point(a.local,[1.5,1.5,1.5]);point(a.world,[3,3,3]);point(b.world,[.75,.75,.75]);
 near(a.min-b.max,.625);
 assert.equal(large.getTotalVertices(),24);
 const one=MeshBuilder.CreateBox('practice-small',{size:1},scene),two=MeshBuilder.CreateBox('practice-large',{size:2},scene);
 one.position.x=-2;two.position.x=2;one.scaling.setAll(2);
 const left=dimensions(one),right=dimensions(two);
 point(left.local,[1,1,1]);point(left.world,[2,2,2]);point(right.world,[2,2,2]);
 near(right.min-left.max,2);
 // Repeated assignment is absolute, and changing the observer does not change world dimensions.
 const camera=new ArcRotateCamera('observer',-Math.PI/2,Math.PI/3,10,Vector3.Zero(),scene);
 const count=scene.meshes.length,geometry=one.geometry;
 const positions=Array.from(one.getVerticesData(VertexBuffer.PositionKind));
 one.scaling.setAll(2);
 point(dimensions(one).world,[2,2,2]);
 point(one.scaling,[2,2,2]);
 camera.radius=20;camera.getViewMatrix(true);
 point(dimensions(one).world,[2,2,2]);
 point(dimensions(two).world,[2,2,2]);
 near(dimensions(two).min-dimensions(one).max,2);
 assert.equal(scene.meshes.length,count);
 assert.equal(one.geometry,geometry);
 assert.deepEqual(Array.from(one.getVerticesData(VertexBuffer.PositionKind)),positions);
 // Non-uniform scale changes the dimensions of the existing box, not the source geometry.
 const source=large.geometry;
 large.scaling.set(2,1,.5);
 point(dimensions(large).local,[1.5,1.5,1.5]);
 point(dimensions(large).world,[3,1.5,.75]);
 assert.equal(large.geometry,source);
}));


test('geometry lesson: separate geometry retains shared material and original local positions',()=>withScene(scene=>{
 const original=MeshBuilder.CreateBox('panel',{size:2},scene);
 original.material=new StandardMaterial('paint',scene);
 const before=Array.from(original.getVerticesData(VertexBuffer.PositionKind));
 const clone=original.clone('panel-2');assert.ok(clone);
 assert.equal(clone.geometry,original.geometry);
 clone.position.x=3;clone.scaling.setAll(2);clone.computeWorldMatrix(true);
 assert.equal(original.getTotalVertices(),24);assert.equal(clone.getTotalVertices(),24);
 assert.deepEqual(Array.from(clone.getVerticesData(VertexBuffer.PositionKind)),before);
 assert.deepEqual(Array.from(original.getVerticesData(VertexBuffer.PositionKind)),before);
 clone.makeGeometryUnique();
 assert.notEqual(clone.geometry,original.geometry);
 assert.equal(clone.material,original.material);
 assert.deepEqual(Array.from(clone.getVerticesData(VertexBuffer.PositionKind)),before);
}));
test('normals lesson: four top face records have upward normals, not all top corners',()=>withScene(scene=>{
 const box=MeshBuilder.CreateBox('box',{size:2},scene);
 const positions=box.getVerticesData(VertexBuffer.PositionKind),normals=box.getVerticesData(VertexBuffer.NormalKind);
 let top=0,up=0;
 for(let i=0;i<positions.length;i+=3){
  if(Math.abs(positions[i+1]-1)<1e-5){
   top++;
   if(Math.abs(normals[i])<1e-5&&Math.abs(normals[i+1]-1)<1e-5&&Math.abs(normals[i+2])<1e-5)up++;
  }
 }
 assert.equal(top,12);assert.equal(up,4);
}));
test('primitives lesson: vertical bounds meet at the two intended contacts',()=>withScene(scene=>{
 const base=MeshBuilder.CreateBox('base',{width:4,height:.4,depth:4},scene);base.position.y=.2;
 const mast=MeshBuilder.CreateCylinder('mast',{height:2,diameter:.4},scene);mast.position.y=1.4;
 const beacon=MeshBuilder.CreateSphere('beacon',{diameter:.6},scene);beacon.position.y=2.7;
 function range(mesh){mesh.computeWorldMatrix(true);const box=mesh.getBoundingInfo().boundingBox;return [box.minimumWorld.y,box.maximumWorld.y];}
 const [lo,hi]=range(base),[mastLo,mastHi]=range(mast),[beaconLo,beaconHi]=range(beacon);
 near(lo,0);near(hi,.4);near(mastLo,hi);near(mastHi,2.4);near(beaconLo,mastHi);near(beaconHi,3);
}));
test('MeshBuilder lesson: detail changes record counts while size alone does not',()=>withScene(scene=>{
 for(const build of [
  (size,detail)=>MeshBuilder.CreateSphere('sphere',{diameter:size,segments:detail},scene),
  (size,detail)=>MeshBuilder.CreateCylinder('cylinder',{height:size,diameter:size,tessellation:detail},scene),
 ]){
  function measure(size,detail){const mesh=build(size,detail);const result=[mesh.getTotalVertices(),mesh.getTotalIndices()];mesh.dispose();return result;}
  const rows=[4,16,32].map(detail=>measure(2,detail));
  for(let i=1;i<rows.length;i++){assert.ok(rows[i][0]>rows[i-1][0]);assert.ok(rows[i][1]>rows[i-1][1]);}
  assert.deepEqual(measure(1,16),measure(3,16));
  for(const [,indices] of rows)assert.equal(indices%3,0);
 }
}));


test('position lesson: three containers sit on floor with 0.4 world gap',()=>withScene(scene=>{
 const boxes=[-2,0,2].map(x=>{
  const box=MeshBuilder.CreateBox('container',{width:1.6,height:1.2,depth:.9},scene);
  box.position.set(x,.6,0);box.computeWorldMatrix(true);return box.getBoundingInfo().boundingBox;
 });
 for(const box of boxes){near(box.minimumWorld.y,0);near(box.maximumWorld.y,1.2);}
 near(boxes[1].minimumWorld.x-boxes[0].maximumWorld.x,.4);
 near(boxes[2].minimumWorld.x-boxes[1].maximumWorld.x,.4);
}));
test('rotation lesson: attached marker follows positive local X in LH scene',()=>withScene(scene=>{
 const box=MeshBuilder.CreateBox('container',{width:2,height:1,depth:.5},scene);
 box.position.set(2,.5,0);
 const marker=MeshBuilder.CreateSphere('marker',{diameter:.1},scene);
 marker.parent=box;marker.position.set(1,0,0);
 for(const [angle,expected] of [[0,[1,0,0]],[Math.PI/2,[0,0,-1]]]){
  box.rotation.y=angle;box.computeWorldMatrix(true);marker.computeWorldMatrix(true);
  point(box.getAbsolutePosition(),[2,.5,0]);
  point(marker.getAbsolutePosition().subtract(box.getAbsolutePosition()),expected);
 }
}));
test('scaling lesson: geometry stays shared with itself and base remains at floor',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('crate',{size:1.5},scene),geometry=mesh.geometry;
 for(const scale of [1,2,1]){
  mesh.scaling.setAll(scale);mesh.position.y=.75*scale;mesh.computeWorldMatrix(true);
  const bounds=mesh.getBoundingInfo().boundingBox;
  near(bounds.minimumWorld.y,0);near(bounds.maximumWorld.y,1.5*scale);
  assert.equal(mesh.geometry,geometry);assert.equal(mesh.getTotalVertices(),24);
 }
}));
test('nonuniform lesson: quarter-turn swaps platform world width and depth',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('platform',{size:1},scene);
 mesh.scaling.set(4,.25,2.5);mesh.position.y=.125;
 for(const [angle,expected] of [[0,[4,.25,2.5]],[Math.PI/2,[2.5,.25,4]]]){
  mesh.rotation.y=angle;mesh.computeWorldMatrix(true);
  const bounds=mesh.getBoundingInfo().boundingBox;
  point(bounds.maximumWorld.subtract(bounds.minimumWorld),expected);near(bounds.minimumWorld.y,0);
 }
}));


// Independent solutions from the lesson specification. No import of the lab model or factory.
test('practice geometry: independently assembled relay keeps world contacts when mast height changes',()=>withScene(scene=>{
 const platform=MeshBuilder.CreateBox('deck',{width:6,height:.4,depth:4},scene);platform.position.y=.2;
 const hull=MeshBuilder.CreateBox('hull',{width:2.4,height:2,depth:2.4},scene);hull.position.y=1.4;
 const mast=MeshBuilder.CreateCylinder('mast',{height:2.5,diameter:.6,tessellation:16},scene);
 const lamp=MeshBuilder.CreateSphere('lamp',{diameter:.4,segments:16},scene);
 const objects=[platform,hull,mast,lamp],geometries=objects.map(mesh=>mesh.geometry);
 const bounds=mesh=>{mesh.computeWorldMatrix(true);return mesh.getBoundingInfo().boundingBox;};
 for(const x of [-2.25,2.25])for(const height of [2.5,3,2.5]){
  mast.scaling.y=height/2.5;mast.position.set(x,.4+height/2,0);
  lamp.position.set(x,.4+height+.2,0);
  const a=bounds(platform),b=bounds(hull),c=bounds(mast),d=bounds(lamp);
  near(a.minimumWorld.y,0);near(a.maximumWorld.y,.4);
  near(b.minimumWorld.y,a.maximumWorld.y);near(c.minimumWorld.y,a.maximumWorld.y);
  near(c.maximumWorld.y,.4+height);near(d.minimumWorld.y,c.maximumWorld.y);
  near(d.maximumWorld.y,.4+height+.4);
  const gap=x>0?c.minimumWorld.x-b.maximumWorld.x:b.minimumWorld.x-c.maximumWorld.x;
  const edge=x>0?a.maximumWorld.x-c.maximumWorld.x:c.minimumWorld.x-a.minimumWorld.x;
  near(gap,.75);near(edge,.45);
  assert.equal(scene.meshes.length,4);objects.forEach((mesh,i)=>assert.equal(mesh.geometry,geometries[i]));
 }
}));
test('practice architecture: body height changes preserve roof contact and facade attachments',()=>withScene(scene=>{
 const deck=MeshBuilder.CreateBox('deck',{width:6,height:.4,depth:4},scene);deck.position.y=.2;
 const body=MeshBuilder.CreateBox('hull',{width:2.4,height:2,depth:2.4},scene);
 const roof=MeshBuilder.CreateBox('cover',{width:2.8,height:.3,depth:2.8},scene);
 const door=MeshBuilder.CreateBox('door',{width:.7,height:1.35,depth:.12},scene);door.position.set(0,1.075,-1.23);
 const panels=[-.8,.8].map(x=>{const mesh=MeshBuilder.CreateBox('panel',{width:.42,height:.42,depth:.08},scene);mesh.position.set(x,1.75,-1.23);return mesh;});
 const panelMaterial=new StandardMaterial('panel-paint',scene);
 body.material=new StandardMaterial('hull-paint',scene);roof.material=new StandardMaterial('cover-paint',scene);door.material=new StandardMaterial('door-paint',scene);
 for(const panel of panels)panel.material=panelMaterial;
 const objects=[deck,body,roof,door,...panels],geometry=objects.map(mesh=>mesh.geometry),materials=objects.map(mesh=>mesh.material);
 const bounds=mesh=>{mesh.computeWorldMatrix(true);return mesh.getBoundingInfo().boundingBox;};
 for(const [height,roofCenter,lower,upper] of [[2,2.55,2.4,2.7],[2.5,3.05,2.9,3.2],[2,2.55,2.4,2.7]]){
  body.scaling.y=height/2;body.position.y=.4+height/2;roof.position.y=.4+height+.15;
  const b=bounds(body),r=bounds(roof),d=bounds(door);
  near(b.minimumWorld.y,.4);near(b.maximumWorld.y,lower);near(roof.position.y,roofCenter);
  near(r.minimumWorld.y,b.maximumWorld.y);near(r.maximumWorld.y,upper);
  near(b.minimumWorld.x-r.minimumWorld.x,.2);near(r.maximumWorld.z-b.maximumWorld.z,.2);
  near(d.minimumWorld.y,.4);near(d.maximumWorld.y,1.75);near(d.minimumWorld.z,-1.29);near(d.maximumWorld.z,-1.17);
  panels.forEach((p,i)=>{const a=bounds(p);near(p.position.x,i===0?-.8:.8);near(p.position.y,1.75);near(a.minimumWorld.z,-1.27);near(a.maximumWorld.z,-1.19);assert.equal(p.material,panelMaterial);});
  assert.equal(new Set([body.material,roof.material,door.material,panelMaterial]).size,4);
  assert.equal(scene.meshes.length,6);
  objects.forEach((mesh,i)=>{assert.equal(mesh.geometry,geometry[i]);assert.equal(mesh.material,materials[i]);});
 }
}));


test('introduction: a scene factory uses the supplied engine without creating a camera or geometry',()=>{
 const engine=new NullEngine();let scene;
 try{
  function createWorld(engine){return new Scene(engine);}
  scene=createWorld(engine);
  assert.equal(scene.getEngine(),engine);assert.equal(scene.meshes.length,0);assert.equal(scene.cameras.length,0);assert.equal(scene.lights.length,0);
  assert.equal(engine.scenes.length,1);
 }finally{try{scene?.dispose();}finally{engine.dispose();}}
});


test('handedness lesson: selecting RH does not rewrite a Vector3 or its mesh coordinates',()=>withScene(scene=>{
 assert.equal(scene.useRightHandedSystem,false);
 const pLH=new Vector3(2,1,3);
 const pRH=new Vector3(pLH.x,pLH.y,-pLH.z);
 assert.deepEqual(pLH.asArray(),[2,1,3]);assert.deepEqual(pRH.asArray(),[2,1,-3]);
 const mesh=MeshBuilder.CreateBox('point',{},scene);
 mesh.position.copyFrom(pLH);
 scene.useRightHandedSystem=true;
 assert.deepEqual(mesh.position.asArray(),[2,1,3]);
 mesh.position.copyFrom(pRH);
 mesh.computeWorldMatrix(true);
 assert.equal(scene.useRightHandedSystem,true);
 assert.deepEqual(mesh.position.asArray(),[2,1,-3]);
 assert.deepEqual(mesh.getAbsolutePosition().asArray(),[2,1,-3]);
}));

test('Geometry clone: separating buffers preserves world bounds and material',()=>withScene(scene=>{
 const original=MeshBuilder.CreateBox('panel',{size:2},scene);
 original.material=new StandardMaterial('paint',scene);
 const copy=original.clone('panel-2');assert.ok(copy);copy.position.x=3;
 const xRange=mesh=>{mesh.computeWorldMatrix(true);const b=mesh.getBoundingInfo().boundingBox;return [b.minimumWorld.x,b.maximumWorld.x];};
 assert.deepEqual(xRange(original),[-1,1]);assert.deepEqual(xRange(copy),[2,4]);
 copy.scaling.setAll(2);assert.deepEqual(xRange(copy),[1,5]);
 copy.makeGeometryUnique();assert.notEqual(copy.geometry,original.geometry);
 assert.equal(copy.material,original.material);assert.deepEqual(xRange(copy),[1,5]);assert.deepEqual(xRange(original),[-1,1]);
}));
test('Vertex records at one cube corner retain three independent normal directions',()=>withScene(scene=>{
 const box=MeshBuilder.CreateBox('box',{size:2},scene);
 const positions=box.getVerticesData(VertexBuffer.PositionKind),normals=box.getVerticesData(VertexBuffer.NormalKind);
 const found=[];
 for(let i=0;i<positions.length;i+=3)if([0,1,2].every(j=>Math.abs(positions[i+j]-1)<1e-5)){
  found.push(Array.from(normals.slice(i,i+3),v=>Math.round(v)||0).join(','));
 }
 assert.deepEqual(found.sort(),['0,0,1','0,1,0','1,0,0']);
}));
test('An in-range index triple can have zero area',()=>{
 const points=[new Vector3(-1,-1,0),new Vector3(1,-1,0),new Vector3(1,1,0),new Vector3(-1,1,0)];
 const area=([a,b,c])=>Vector3.Cross(points[b].subtract(points[a]),points[c].subtract(points[a])).length()/2;
 near(area([0,1,2]),2);near(area([0,2,1]),2);near(area([0,2,2]),0);
});
test('Primitive contacts adapt to a taller base',()=>withScene(scene=>{
 const base=MeshBuilder.CreateBox('base',{width:4,height:.4,depth:4},scene);
 const mast=MeshBuilder.CreateCylinder('mast',{height:2,diameter:.4},scene);
 const beacon=MeshBuilder.CreateSphere('beacon',{diameter:.6},scene);
 const range=mesh=>{mesh.computeWorldMatrix(true);const b=mesh.getBoundingInfo().boundingBox;return [b.minimumWorld.y,b.maximumWorld.y];};
 for(const h of [.4,.6,.4]){
  base.scaling.y=h/.4;base.position.y=h/2;mast.position.y=h+1;beacon.position.y=h+2+.3;
  const a=range(base),b=range(mast),c=range(beacon);
  near(a[0],0);near(a[1],h);near(b[0],a[1]);near(b[1],h+2);near(c[0],b[1]);near(c[1],h+2.6);
 }
}));
test('Scaling a sphere preserves its local geometry while matching rebuilt world size',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateSphere('scaled',{diameter:2,segments:16},scene);
 const other=MeshBuilder.CreateSphere('rebuilt',{diameter:3,segments:16},scene);
 const geometry=mesh.geometry,positions=Array.from(mesh.getVerticesData(VertexBuffer.PositionKind));
 mesh.scaling.setAll(1.5);mesh.computeWorldMatrix(true);other.computeWorldMatrix(true);
 assert.equal(mesh.geometry,geometry);assert.deepEqual(Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)),positions);
 assert.equal(mesh.getTotalVertices(),other.getTotalVertices());assert.equal(mesh.getTotalIndices(),other.getTotalIndices());
 const a=mesh.getBoundingInfo().boundingBox,b=other.getBoundingInfo().boundingBox;
 point(a.maximumWorld.subtract(a.minimumWorld),b.maximumWorld.subtract(b.minimumWorld).asArray());
 point(a.maximum.subtract(a.minimum).scale(1.5),b.maximum.subtract(b.minimum).asArray());
}));

test('position lesson: changed width preserves spacing and absolute layout is repeatable',()=>withScene(scene=>{
 const boxes=Array.from({length:3},(_,i)=>MeshBuilder.CreateBox('container-'+i,{width:1.6,height:1.2,depth:.9},scene));
 for(const width of [1.6,2.2,2.2,1.6]){
  const bounds=boxes.map((mesh,i)=>{
   mesh.scaling.x=width/1.6;mesh.position.set(-2+i*(width+.4),.6,0);
   mesh.computeWorldMatrix(true);return mesh.getBoundingInfo().boundingBox;
  });
  for(const b of bounds){near(b.minimumWorld.y,0);near(b.maximumWorld.x-b.minimumWorld.x,width);}
  for(let i=1;i<bounds.length;i++)near(bounds[i].minimumWorld.x-bounds[i-1].maximumWorld.x,.4);
  near(boxes[2].position.x,-2+2*(width+.4));
 }
}));
test('rotation lesson: symmetric quarter turns move marker in opposite directions',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('container',{width:2,height:1,depth:.5},scene);
 mesh.position.set(2,.5,0);
 const marker=MeshBuilder.CreateSphere('marker',{diameter:.1},scene);marker.parent=mesh;marker.position.set(1,0,0);
 for(const [angle,z] of [[90,-1],[-90,1],[90,-1],[90,-1]]){
  mesh.rotation.y=angle*Math.PI/180;mesh.computeWorldMatrix(true);marker.computeWorldMatrix(true);
  point(marker.getAbsolutePosition().subtract(mesh.getAbsolutePosition()),[0,0,z]);
  point(mesh.getAbsolutePosition(),[2,.5,0]);
 }
}));
test('scaling lesson: absolute desired side maintains floor contact without accumulation',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('crate',{size:1.5},scene),geometry=mesh.geometry;
 for(const side of [3,.75,.75,1.5]){
  mesh.scaling.setAll(side/1.5);mesh.position.y=side/2;mesh.computeWorldMatrix(true);
  const b=mesh.getBoundingInfo().boundingBox;near(b.minimumWorld.y,0);near(b.maximumWorld.y,side);
  point(b.maximumWorld.subtract(b.minimumWorld),[side,side,side]);assert.equal(mesh.geometry,geometry);
 }
}));
test('nonuniform platform at 45 degrees has larger world AABB without changing local dimensions',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('platform',{size:1},scene);
 mesh.scaling.set(4,.25,2.5);mesh.position.y=.125;mesh.rotation.y=Math.PI/4;mesh.computeWorldMatrix(true);
 const b=mesh.getBoundingInfo().boundingBox,span=6.5/Math.sqrt(2);
 point(b.maximumWorld.subtract(b.minimumWorld),[span,.25,span]);near(b.minimumWorld.y,0);
 point(b.maximum.subtract(b.minimum),[1,1,1]);
}));
test('local and world translation from a nonzero starting point',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('transport',{},scene);
 for(const [space,distance,expected] of [[Space.WORLD,2,[5,0,1]],[Space.LOCAL,2,[3,0,-1]],[Space.LOCAL,-2,[3,0,3]]]){
  mesh.position.set(3,0,1);mesh.rotation.set(0,Math.PI/2,0);mesh.computeWorldMatrix(true);
  mesh.translate(Axis.X,distance,space);point(mesh.position,expected);
 }
}));
test('translated door retains local hinge and fixed world hinge for all angles',()=>withScene(scene=>{
 const door=MeshBuilder.CreateBox('door',{width:2,height:2,depth:.15},scene);
 door.setPivotPoint(new Vector3(-1,0,0),Space.LOCAL);door.position.set(3,1,2);
 for(const angle of [0,Math.PI/4,Math.PI/2]){
  door.rotation.y=angle;const world=door.computeWorldMatrix(true);
  point(door.getPivotPoint(),[-1,0,0]);point(door.getAbsolutePivotPoint(),[2,1,2]);
  point(Vector3.TransformCoordinates(new Vector3(-1,0,0),world),[2,1,2]);
  point(Vector3.TransformCoordinates(Vector3.Zero(),world),[2+Math.cos(angle),1,2-Math.sin(angle)]);
 }
}));
test('TRS maps a specific local endpoint rather than only the center and bounds',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('crate',{width:2,height:1,depth:1},scene);
 mesh.position.set(3,0,2);mesh.rotation.y=Math.PI/2;mesh.scaling.set(2,1,1);
 point(Vector3.TransformCoordinates(new Vector3(1,0,0),mesh.computeWorldMatrix(true)),[3,0,0]);
}));

test('relay practice: actual world bounds distinguish body, roof and platform clearance at both edges',()=>withScene(scene=>{
 const deck=MeshBuilder.CreateBox('deck',{width:6,height:.4,depth:4},scene);deck.position.y=.2;
 const hull=MeshBuilder.CreateBox('hull',{width:2.4,height:2,depth:2.4},scene);hull.position.y=1.4;
 const roof=MeshBuilder.CreateBox('roof',{width:2.8,height:.3,depth:2.8},scene);roof.position.y=2.55;
 const mast=MeshBuilder.CreateCylinder('mast',{height:2.5,diameter:.6,tessellation:16},scene);
 const lamp=MeshBuilder.CreateSphere('lamp',{diameter:.4},scene);
 const bounds=mesh=>{mesh.computeWorldMatrix(true);return mesh.getBoundingInfo().boundingBox;};
 const d=bounds(deck),h=bounds(hull),r=bounds(roof);
 for(const sign of [-1,1])for(const x of [1.69,1.7,1.75,2.7,2.71]){
  mast.position.set(sign*x,1.65,0);lamp.position.set(sign*x,3.1,0);
  const m=bounds(mast),l=bounds(lamp);
  const gap=b=>sign>0?m.minimumWorld.x-b.maximumWorld.x:b.minimumWorld.x-m.maximumWorld.x;
  const edge=sign>0?d.maximumWorld.x-m.maximumWorld.x:m.minimumWorld.x-d.minimumWorld.x;
  near(gap(h),x-1.5);near(gap(r),x-1.7);near(edge,2.7-x);
  assert.equal(gap(h)>=.2-1e-5&&edge>=-1e-5,x>=1.7&&x<=2.7);
  assert.equal(gap(r)>=.05-1e-5&&edge>=-1e-5,x>=1.75&&x<=2.7);
  near(m.minimumWorld.y,d.maximumWorld.y);near(l.minimumWorld.y,m.maximumWorld.y);
 }
}));


test('debugging metrics: sums over Mesh records are not unique geometry counts',()=>withScene(scene=>{
 const box=MeshBuilder.CreateBox('box',{size:1},scene),geometry=box.geometry;
 const a=box.clone('copy-a',null,true),b=box.clone('copy-b',null,true);
 assert.ok(a&&b&&geometry);assert.equal(a.geometry,geometry);assert.equal(b.geometry,geometry);
 const count=()=>({meshes:scene.meshes.length,vertices:scene.meshes.reduce((sum,m)=>sum+m.getTotalVertices(),0),indices:scene.meshes.reduce((sum,m)=>sum+m.getTotalIndices(),0),uniqueGeometry:new Set(scene.meshes.map(m=>m.geometry)).size,enabled:scene.meshes.filter(m=>m.isEnabled()).length});
 assert.deepEqual(count(),{meshes:3,vertices:72,indices:108,uniqueGeometry:1,enabled:3});
 a.setEnabled(false);assert.deepEqual(count(),{meshes:3,vertices:72,indices:108,uniqueGeometry:1,enabled:2});
 a.dispose();assert.equal(scene.getMeshByName('copy-a'),null);assert.deepEqual(count(),{meshes:2,vertices:48,indices:72,uniqueGeometry:1,enabled:2});
 assert.equal(box.geometry,geometry);assert.equal(b.geometry,geometry);assert.equal(box.getTotalVertices(),24);assert.equal(b.getTotalIndices(),36);
}));

test('rotation lesson: multi-axis Euler rotation applies fixed Z, X, Y and is repeatable',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('container',{width:2,height:1,depth:.5},scene);
 mesh.position.set(2,.5,-1);
 const marker=new Vector3(1,.5,.25),geometry=mesh.geometry;
 // Independent scalar rotations, not Babylon's quaternion or matrix helpers.
 const rx=([x,y,z],a)=>[x,y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)];
 const ry=([x,y,z],a)=>[x*Math.cos(a)+z*Math.sin(a),y,-x*Math.sin(a)+z*Math.cos(a)];
 const rz=([x,y,z],a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z];
 for(const [x,y,z] of [[45,90,0],[90,45,0],[30,60,-45],[30,60,-45],[0,0,0]]){
  const [pitch,yaw,roll]=[x,y,z].map(a=>a*Math.PI/180);
  const local=marker.asArray(),expected=ry(rx(rz(local,roll),pitch),yaw);
  mesh.rotation.set(pitch,yaw,roll);
  const first=mesh.computeWorldMatrix(true).clone();
  point(Vector3.TransformCoordinates(marker,first).subtract(mesh.position),expected);
  point(Vector3.TransformCoordinates(Vector3.Zero(),first),[2,.5,-1]);
  mesh.rotation.setAll(0);mesh.rotation.z=roll;mesh.rotation.y=yaw;mesh.rotation.x=pitch;
  first.asArray().forEach((value,i)=>near(value,mesh.computeWorldMatrix(true).asArray()[i]));
  assert.equal(mesh.geometry,geometry);
  if(x===30){
   const reversed=rz(rx(ry(local,yaw),pitch),roll);
   assert.ok(Math.hypot(...expected.map((v,i)=>v-reversed[i]))>.1,'Reversing fixed-axis order must be distinguishable');
  }
 }
}));

test('normals transfer task: horizontal triangle yields only a unit Y direction, reversed by winding',()=>{
 const positions=[0,0,0,2,0,0,0,0,1],original=positions.slice(),forward=[],reverse=[];
 VertexData.ComputeNormals(positions,[0,1,2],forward);
 VertexData.ComputeNormals(positions,[0,2,1],reverse);
 assert.equal(forward.length,9);assert.equal(reverse.length,9);
 for(let i=0;i<9;i+=3){
  near(forward[i],0);near(Math.abs(forward[i+1]),1);near(forward[i+2],0);
  near(forward[i+1],forward[1]);
  for(let j=0;j<3;j++)near(forward[i+j],-reverse[i+j]);
 }
 assert.deepEqual(positions,original);
});

test('Geometry transfer: scaled clone retains local data and independent placement after geometry separation',()=>withScene(scene=>{
 const original=MeshBuilder.CreateBox('original',{size:2},scene);
 original.material=new StandardMaterial('shared',scene);
 const copy=original.clone('copy');assert.ok(copy);
 const source=original.geometry,positions=Array.from(original.getVerticesData(VertexBuffer.PositionKind));
 copy.position.x=4;
 const range=mesh=>{mesh.computeWorldMatrix(true);const b=mesh.getBoundingInfo().boundingBox;return [b.minimumWorld.x,b.maximumWorld.x];};
 assert.deepEqual(range(original),[-1,1]);assert.deepEqual(range(copy),[3,5]);
 copy.scaling.setAll(3);
 assert.deepEqual(range(copy),[1,7]);assert.deepEqual(range(original),[-1,1]);
 assert.equal(copy.geometry,source);assert.equal(copy.getTotalVertices(),24);
 copy.makeGeometryUnique();assert.notEqual(copy.geometry,source);
 assert.equal(original.geometry,source);assert.equal(copy.material,original.material);
 assert.deepEqual(range(copy),[1,7]);
 for(const mesh of [original,copy])assert.deepEqual(Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)),positions);
}));

test('Geometry transfer: cube triangle edges differ by record identity and spatial position',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('box',{size:2},scene);
 const positions=Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)),indices=Array.from(mesh.getIndices());
 const key=i=>positions.slice(i*3,i*3+3).join(',');
 const recordEdges=new Set(),spatialEdges=new Set();
 for(let i=0;i<indices.length;i+=3){
  const [a,b,c]=indices.slice(i,i+3);
  for(const [x,y] of [[a,b],[b,c],[c,a]]){
   recordEdges.add([x,y].sort((a,b)=>a-b).join(','));
   spatialEdges.add([key(x),key(y)].sort().join('|'));
  }
 }
 assert.equal(positions.length,72);
 assert.equal(new Set(Array.from({length:24},(_,i)=>key(i))).size,8);
 assert.equal(indices.length,36);assert.equal(recordEdges.size,30);assert.equal(spatialEdges.size,18);
 mesh.scaling.setAll(2);mesh.computeWorldMatrix(true);
 assert.deepEqual(Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)),positions);
}));

test('Geometry transfer: alternative rectangle diagonal retains area and consistent winding',()=>withScene(scene=>{
 const positions=[0,0,0,4,0,0,4,2,0,0,2,0];
 const mesh=new Mesh('rectangle',scene);
 for(const indices of [[0,1,2,0,2,3],[0,1,3,1,2,3]]){
  const data=new VertexData(),normals=[];
  VertexData.ComputeNormals(positions,indices,normals);
  data.positions=positions;data.indices=indices;data.normals=normals;data.applyToMesh(mesh);
  const actual=Array.from(mesh.getIndices()),p=Array.from(mesh.getVerticesData(VertexBuffer.PositionKind));
  assert.deepEqual(actual,indices);assert.deepEqual(p,positions);
  assert.equal(mesh.getTotalVertices(),4);assert.equal(mesh.getTotalIndices(),6);
  for(let i=0;i<actual.length;i+=3){
   const [a,b,c]=actual.slice(i,i+3).map(k=>p.slice(3*k,3*k+3));
   const signedArea=((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;
   near(signedArea,4);
  }
  for(let i=0;i<normals.length;i+=3){near(normals[i],0);near(normals[i+1],0);near(Math.abs(normals[i+2]),1);near(normals[i+2],normals[2]);}
 }
}));

test('Geometry transfer: tilted normal is perpendicular to both edges and reverses with winding',()=>{
 const positions=[0,0,0,2,0,0,0,4,-3],forward=[],reverse=[];
 VertexData.ComputeNormals(positions,[0,1,2],forward);
 VertexData.ComputeNormals(positions,[0,2,1],reverse);
 assert.equal(forward.length,9);assert.equal(reverse.length,9);
 for(let i=0;i<9;i+=3){
  const [x,y,z]=forward.slice(i,i+3);
  near(x,0);near(Math.abs(y),.6);near(Math.abs(z),.8);
  near(2*x,0);near(4*y-3*z,0);near(Math.hypot(x,y,z),1);
  for(let j=0;j<3;j++){near(forward[i+j],forward[j]);near(forward[i+j],-reverse[i+j]);}
 }
});

test('Geometry transfer: vertical composition preserves contacts at a negative base elevation',()=>withScene(scene=>{
 const base=MeshBuilder.CreateBox('base',{width:5,height:.5,depth:3},scene);
 const tank=MeshBuilder.CreateCylinder('tank',{height:1.5,diameter:2,tessellation:24},scene);
 const beacon=MeshBuilder.CreateSphere('beacon',{diameter:.4},scene);
 base.position.y=-.75;
 const range=m=>{m.computeWorldMatrix(true);const b=m.getBoundingInfo().boundingBox;return [b.minimumWorld.y,b.maximumWorld.y];};
 for(const [height,center,top,beaconCenter] of [[1.5,.25,1,1.2],[2.5,.75,2,2.2]]){
  tank.scaling.y=height/1.5;tank.position.y=center;beacon.position.y=beaconCenter;
  const a=range(base),b=range(tank),c=range(beacon);
  near(a[0],-1);near(a[1],-.5);near(b[0],a[1]);near(b[1],top);near(c[0],b[1]);near(c[1],top+.4);
 }
}));

test('Geometry transfer: cylinder detail changes topology while scaling preserves the original resource',()=>withScene(scene=>{
 const meshes=[4,12,24].map(tessellation=>MeshBuilder.CreateCylinder('cylinder-'+tessellation,{height:2,diameter:2,tessellation},scene));
 for(let i=1;i<meshes.length;i++){
  assert.ok(meshes[i].getTotalVertices()>meshes[i-1].getTotalVertices());
  assert.ok(meshes[i].getTotalIndices()>meshes[i-1].getTotalIndices());
 }
 const mesh=meshes[1],geometry=mesh.geometry,positions=Array.from(mesh.getVerticesData(VertexBuffer.PositionKind));
 const rebuilt=MeshBuilder.CreateCylinder('rebuilt',{height:3,diameter:3,tessellation:12},scene);
 mesh.scaling.setAll(1.5);mesh.computeWorldMatrix(true);rebuilt.computeWorldMatrix(true);
 assert.equal(mesh.geometry,geometry);assert.notEqual(rebuilt.geometry,geometry);
 assert.deepEqual(Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)),positions);
 assert.equal(mesh.getTotalVertices(),rebuilt.getTotalVertices());assert.equal(mesh.getTotalIndices(),rebuilt.getTotalIndices());
 const a=mesh.getBoundingInfo().boundingBox,b=rebuilt.getBoundingInfo().boundingBox;
 point(a.minimumWorld,b.minimumWorld.asArray());point(a.maximumWorld,b.maximumWorld.asArray());
}));

test('Transformations transfer: unequal container widths preserve a constant gap and floor elevation',()=>withScene(scene=>{
 const widths=[1,2,1.5],boxes=widths.map((width,i)=>MeshBuilder.CreateBox('container-'+i,{width,height:1.2,depth:.9},scene));
 const geometries=boxes.map(m=>m.geometry);
 const expected=[[-2.5,-1.5],[-1.2,.8],[1.1,2.6]];
 for(let repeat=0;repeat<2;repeat++){
  let x=-2;
  for(let i=0;i<boxes.length;i++){
   if(i>0)x+=widths[i-1]/2+.3+widths[i]/2;
   const mesh=boxes[i];mesh.position.set(x,.1,0);mesh.computeWorldMatrix(true);
   const b=mesh.getBoundingInfo().boundingBox;
   near(b.minimumWorld.x,expected[i][0]);near(b.maximumWorld.x,expected[i][1]);
   near(b.minimumWorld.y,-.5);near(b.maximumWorld.y,.7);
   assert.equal(mesh.geometry,geometries[i]);
   if(i>0)near(b.minimumWorld.x-boxes[i-1].getBoundingInfo().boundingBox.maximumWorld.x,.3);
  }
 }
}));

test('Transformations transfer: fixed-axis Euler composition is not property assignment order',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('box',{size:2},scene);
 mesh.position.set(2,1,-1);
 const marker=new Vector3(1,0,0);
 point(Vector3.TransformCoordinates(marker,mesh.computeWorldMatrix(true)),[3,1,-1]);
 mesh.rotation.set(Math.PI/2,Math.PI/2,0);
 const world=mesh.computeWorldMatrix(true).clone();
 point(Vector3.TransformCoordinates(marker,world),[2,1,-2]);
 mesh.rotation.setAll(0);mesh.rotation.y=Math.PI/2;mesh.rotation.x=Math.PI/2;
 const again=mesh.computeWorldMatrix(true);
 world.asArray().forEach((v,i)=>near(v,again.asArray()[i]));
 point(Vector3.TransformCoordinates(marker,again),[2,1,-2]);
 point(Vector3.TransformCoordinates(Vector3.Zero(),again),[2,1,-1]);
 // Hypothetical Y then X, around fixed axes: distinct from property assignment.
 const afterY=new Vector3(0,0,-1),afterX=new Vector3(afterY.x,-afterY.z,afterY.y);
 const alternate=afterX.add(mesh.position);
 point(alternate,[2,2,-1]);assert.ok(Vector3.Distance(alternate,Vector3.TransformCoordinates(marker,again))>1);
}));

test('Transformations transfer: absolute scaling keeps contact with raised platform',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('box',{width:2,height:1.2,depth:.8},scene);
 const geometry=mesh.geometry,positions=Array.from(mesh.getVerticesData(VertexBuffer.PositionKind));
 mesh.position.set(2,0,-1);
 for(const [width,height,depth,y] of [[3,1.8,1.2,1.3],[1,.6,.4,.7],[1,.6,.4,.7]]){
  mesh.scaling.setAll(width/2);mesh.position.y=.4+1.2*(width/2)/2;
  mesh.computeWorldMatrix(true);const b=mesh.getBoundingInfo().boundingBox;
  point(mesh.position,[2,y,-1]);point(b.maximumWorld.subtract(b.minimumWorld),[width,height,depth]);
  near(b.minimumWorld.y,.4);near(b.maximumWorld.y,.4+height);
  assert.equal(mesh.geometry,geometry);assert.equal(mesh.getTotalVertices(),24);
  assert.deepEqual(Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)),positions);
 }
}));

test('Transformations transfer: nonuniform platform retains local geometry across 30 degree world bounds',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('platform',{width:2,height:1,depth:1.5},scene);
 const geometry=mesh.geometry,positions=Array.from(mesh.getVerticesData(VertexBuffer.PositionKind));
 mesh.scaling.set(1.5,.4,1.6);mesh.position.y=.4;
 for(const [angle,x,z] of [[30,3.7980762113533157,3.578460969082653],[0,3,2.4],[90,2.4,3],[30,3.7980762113533157,3.578460969082653]]){
  mesh.rotation.y=angle*Math.PI/180;mesh.computeWorldMatrix(true);
  const b=mesh.getBoundingInfo().boundingBox;
  point(b.maximumWorld.subtract(b.minimumWorld),[x,.4,z]);near(b.minimumWorld.y,.2);near(b.maximumWorld.y,.6);
  assert.equal(mesh.geometry,geometry);assert.deepEqual(Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)),positions);
 }
}));

test('Transformations transfer: local diagonal motion from nonzero start retains displacement length',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('transport',{},scene);
 const start=new Vector3(1,0,2);
 for(const [space,d,expected] of [[Space.WORLD,2,[3,0,2]],[Space.LOCAL,2,[1+Math.sqrt(3),0,1]],[Space.LOCAL,-2,[1-Math.sqrt(3),0,3]],[Space.LOCAL,2,[1+Math.sqrt(3),0,1]]]){
  mesh.position.copyFrom(start);mesh.rotation.set(0,Math.PI/6,0);mesh.computeWorldMatrix(true);
  mesh.translate(Axis.X,d,space);mesh.computeWorldMatrix(true);
  point(mesh.getAbsolutePosition(),expected);near(Vector3.Distance(mesh.getAbsolutePosition(),start),2);
 }
}));

test('Transformations transfer: opposite door hinge retains its world point under both quarter turns',()=>withScene(scene=>{
 const door=MeshBuilder.CreateBox('door',{width:3,height:2,depth:.2},scene);
 const geometry=door.geometry,positions=Array.from(door.getVerticesData(VertexBuffer.PositionKind));
 door.position.set(4,1,-2);door.rotation.setAll(0);
 const q=new Vector3(1.5,0,0);
 door.setPivotPoint(q,Space.LOCAL);
 for(const [angle,center,edge] of [[0,[4,1,-2],[2.5,1,-2]],[90,[5.5,1,-.5],[5.5,1,1]],[-90,[5.5,1,-3.5],[5.5,1,-5]],[0,[4,1,-2],[2.5,1,-2]]]){
  door.rotation.y=angle*Math.PI/180;const world=door.computeWorldMatrix(true);
  point(door.getPivotPoint(),[1.5,0,0]);point(door.getAbsolutePivotPoint(),[5.5,1,-2]);
  point(Vector3.TransformCoordinates(q,world),[5.5,1,-2]);
  const c=Vector3.TransformCoordinates(Vector3.Zero(),world),e=Vector3.TransformCoordinates(new Vector3(-1.5,0,0),world);
  point(c,center);point(e,edge);near(Vector3.Distance(c,door.getAbsolutePivotPoint()),1.5);near(Vector3.Distance(e,door.getAbsolutePivotPoint()),3);
  assert.equal(door.geometry,geometry);assert.deepEqual(Array.from(door.getVerticesData(VertexBuffer.PositionKind)),positions);
 }
}));

test('Transformations transfer: TRS maps a corner and world bounds consistently across property assignments',()=>withScene(scene=>{
 const mesh=MeshBuilder.CreateBox('box',{width:2,height:1,depth:2},scene);
 const geometry=mesh.geometry,positions=Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)),corner=new Vector3(1,.5,1);
 for(const reverse of [false,true]){
  mesh.position.setAll(0);mesh.rotation.setAll(0);mesh.scaling.setAll(1);
  if(reverse){mesh.position.set(-2,.25,3);mesh.rotation.y=Math.PI/2;mesh.scaling.set(1.5,.5,2);}
  else{mesh.scaling.set(1.5,.5,2);mesh.rotation.y=Math.PI/2;mesh.position.set(-2,.25,3);}
  const world=mesh.computeWorldMatrix(true),b=mesh.getBoundingInfo().boundingBox;
  point(Vector3.TransformCoordinates(corner,world),[0,.5,1.5]);
  point(Vector3.TransformCoordinates(Vector3.Zero(),world),[-2,.25,3]);
  point(b.minimumWorld,[-4,0,1.5]);point(b.maximumWorld,[0,.5,4.5]);
  assert.equal(mesh.geometry,geometry);assert.deepEqual(Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)),positions);
  // Independent scalar calculation: hypothetical rotate, then fixed-world scale, then translate.
  const alternate=new Vector3(corner.z*1.5-2,corner.y*.5+.25,-corner.x*2+3);
  point(alternate,[-.5,.5,1]);assert.ok(Vector3.Distance(alternate,Vector3.TransformCoordinates(corner,world))>.5);
 }
}));

test('Practice transfer: independent relay dimensions preserve support and balanced horizontal clearance',()=>withScene(scene=>{
 const platform=MeshBuilder.CreateBox('platform',{width:7,height:.6,depth:4},scene);platform.position.y=.3;
 const body=MeshBuilder.CreateBox('body',{width:3,height:1.8,depth:2.4},scene);body.position.y=1.5;
 const mast=MeshBuilder.CreateCylinder('mast',{height:3.2,diameter:.8,tessellation:16},scene);
 const beacon=MeshBuilder.CreateSphere('beacon',{diameter:.5,segments:16},scene);
 const meshes=[platform,body,mast,beacon],material=new StandardMaterial('surface',scene);meshes.forEach(m=>m.material=material);
 const refs=meshes.map(m=>m.geometry),counts=[scene.meshes.length,scene.materials.length];
 const bounds=m=>{m.computeWorldMatrix(true);return m.getBoundingInfo().boundingBox;};
 const apply=(x,h)=>{mast.scaling.y=h/3.2;mast.position.set(x,.6+h/2,0);beacon.position.set(x,.6+h+.25,0);};
 const gap=(x)=>{const a=bounds(mast),b=bounds(body);return x>0?a.minimumWorld.x-b.maximumWorld.x:b.minimumWorld.x-a.maximumWorld.x;};
 const edge=(x)=>{const a=bounds(mast),b=bounds(platform);return x>0?b.maximumWorld.x-a.maximumWorld.x:a.minimumWorld.x-b.minimumWorld.x;};
 for(const sign of [-1,1]){
  for(const [x,expectedGap,expectedEdge] of [[2.19,.29,.91],[2.2,.3,.9],[2.5,.6,.6],[3.1,1.2,0],[3.11,1.21,-.01]]){
   apply(sign*x,3.2);near(gap(sign*x),expectedGap);near(edge(sign*x),expectedEdge);
   assert.equal(gap(sign*x)>=.3-1e-5,x>=2.2);assert.equal(edge(sign*x)>=-1e-5,x<=3.1);
  }
  for(const [h,y,top,beaconY] of [[3.2,2.2,3.8,4.05],[4,2.6,4.6,4.85],[4,2.6,4.6,4.85],[3.2,2.2,3.8,4.05]]){
   apply(sign*2.5,h);near(bounds(platform).minimumWorld.y,0);near(bounds(platform).maximumWorld.y,.6);
   near(bounds(body).minimumWorld.y,.6);near(bounds(body).maximumWorld.y,2.4);
   near(mast.position.y,y);near(bounds(mast).minimumWorld.y,.6);near(bounds(mast).maximumWorld.y,top);
   near(beacon.position.y,beaconY);near(bounds(beacon).minimumWorld.y,top);
   near(gap(sign*2.5),.6);near(edge(sign*2.5),.6);
   meshes.forEach((m,j)=>{assert.equal(m.geometry,refs[j]);assert.equal(m.material,material);});
   assert.deepEqual([scene.meshes.length,scene.materials.length],counts);
  }
 }
}));

test('Practice transfer: rectangular roof and facade attachments retain independent constraints',()=>withScene(scene=>{
 const body=MeshBuilder.CreateBox('body',{width:3,height:1.8,depth:2.4},scene);
 const roof=MeshBuilder.CreateBox('roof',{width:3.5,height:.25,depth:2.7},scene);
 const mast=MeshBuilder.CreateCylinder('mast',{height:3.2,diameter:.8,tessellation:16},scene);
 const door=MeshBuilder.CreateBox('door',{width:.8,height:1.4,depth:.1},scene);door.position.set(0,1.3,-1.23);
 const panels=[-1,1].map(x=>{const m=MeshBuilder.CreateBox('panel',{width:.4,height:.35,depth:.08},scene);m.position.set(x,1.8,-1.23);return m;});
 const objects=[body,roof,mast,door,...panels],panelMat=new StandardMaterial('panel',scene);
 for(const m of objects)m.material=panels.includes(m)?panelMat:new StandardMaterial(m.name,scene);
 const refs=objects.map(m=>[m.geometry,m.material]),counts=[scene.meshes.length,scene.materials.length];
 const bounds=m=>{m.computeWorldMatrix(true);return m.getBoundingInfo().boundingBox;};
 const setHeight=h=>{body.scaling.y=h/1.8;body.position.y=.6+h/2;roof.position.y=.6+h+.125;};
 setHeight(1.8);
 for(const sign of [-1,1])for(const [x,bodyGap,roofGap,edgeGap] of [[2.2,.3,.05,.9],[2.25,.35,.1,.85],[2.5,.6,.35,.6],[3.1,1.2,.95,0]]){
  mast.position.set(sign*x,2.2,0);const a=bounds(mast),b=bounds(body),r=bounds(roof);
  near(sign>0?a.minimumWorld.x-b.maximumWorld.x:b.minimumWorld.x-a.maximumWorld.x,bodyGap);
  near(sign>0?a.minimumWorld.x-r.maximumWorld.x:r.minimumWorld.x-a.maximumWorld.x,roofGap);
  near(sign>0?3.5-a.maximumWorld.x:a.minimumWorld.x+3.5,edgeGap);
  assert.equal(roofGap>=.1-1e-5,x>=2.25);
 }
 for(const [h,center,top,roofY] of [[1.8,1.5,2.4,2.525],[2.2,1.7,2.8,2.925],[2.2,1.7,2.8,2.925],[1.8,1.5,2.4,2.525]]){
  setHeight(h);near(body.position.y,center);near(bounds(body).minimumWorld.y,.6);near(bounds(body).maximumWorld.y,top);
  near(roof.position.y,roofY);near(bounds(roof).minimumWorld.y,top);near(bounds(roof).maximumWorld.y,top+.25);
  point(bounds(door).minimumWorld,[-.4,.6,-1.28]);point(bounds(door).maximumWorld,[.4,2,-1.18]);
  panels.forEach((m,j)=>{const x=j===0?-1:1;point(bounds(m).minimumWorld,[x-.2,1.625,-1.27]);point(bounds(m).maximumWorld,[x+.2,1.975,-1.19]);assert.equal(m.material,panelMat);});
  objects.forEach((m,j)=>{assert.equal(m.geometry,refs[j][0]);assert.equal(m.material,refs[j][1]);});
  assert.deepEqual([scene.meshes.length,scene.materials.length],counts);
 }
}));
