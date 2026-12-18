import test from 'node:test';
import assert from 'node:assert/strict';
import { add,subtract,length,distance,radians,degrees,geometry,defaults,vectorCode,vectorLabelScale,placeVectorLabels } from '../../../courses/babylon/laboratories/mathematics/vectorMath.ts';
test('addition and subtraction preserve operands',()=>{const a=[1,2,-1],b=[2,0,1];assert.deepEqual(add(a,b),[3,2,0]);assert.deepEqual(subtract(b,a),[1,-2,2]);assert.deepEqual(a,[1,2,-1]);});
test('distance is symmetric, nonnegative and translation invariant',()=>{const a=[1,2,-1],b=[2,0,1],t=[-4,2,1];assert.equal(distance(a,b),3);assert.equal(distance(b,a),3);assert.equal(distance(add(a,t),add(b,t)),3);assert.equal(distance(a,a),0);});
test('3D length includes every component',()=>{assert.equal(length([2,3,6]),7);assert.equal(length([0,0,0]),0);});
test('sum and displacement geometry follow the selected semantic',()=>{assert.deepEqual(geometry(defaults('sum')).end,[3,2,0]);assert.deepEqual(geometry(defaults('difference')).delta,[1,-2,2]);});
test('code uses B minus A for displacement',()=>assert.match(vectorCode(defaults('difference')), /b.subtract\(a\)/));
test('angle conversions cover negative and full turns',()=>{assert.equal(radians(180),Math.PI);assert.equal(radians(-90),-Math.PI/2);assert.equal(degrees(2*Math.PI),360);});

test('coincident endpoints are recognized in difference and distance modes',()=>{for(const mode of ['difference','distance']){const g=geometry({mode,a:[1,2,-1],b:[1,2,-1]});assert.equal(g.coincident,true);assert.equal(g.distance,0);assert.deepEqual(g.delta,[0,0,0]);}});
test('zero displacement is coincident in sum mode even away from origin',()=>{const g=geometry({mode:'sum',a:[-2,3,1],b:[0,0,0]});assert.equal(g.coincident,true);assert.deepEqual(g.end,[-2,3,1]);assert.equal(geometry({mode:'sum',a:[-2,3,1],b:[0,1,0]}).coincident,false);});


// Verify the lesson's actual Babylon.js API semantics alongside the pure model.
import { Vector3 } from '@babylonjs/core';
test('Vector3 lesson: clone and copyFrom preserve independent values and destination identity',()=>{
 const spawn=new Vector3(1,0,2);
 const copy=spawn.clone();
 copy.z=-3;
 const position=Vector3.Zero(),reference=position;
 position.copyFrom(copy);
 copy.z=0;
 assert.equal(position,reference);
 assert.notEqual(copy,spawn);
 assert.deepEqual(spawn.asArray(),[1,0,2]);
 assert.deepEqual(position.asArray(),[1,0,-3]);
});
test('displacement lesson: shared translation and reversed endpoints',()=>{
 const a=[-2,1,3],b=[1,1,-1],t=[2,0,0];
 assert.deepEqual(subtract(b,a),[3,0,-4]);
 assert.deepEqual(subtract(add(b,t),add(a,t)),[3,0,-4]);
 assert.deepEqual(subtract(a,b),[-3,0,4]);
});
test('addition lesson: successive moves retain original copy',()=>{
 const position=Vector3.Zero(),original=position.clone();
 const moves=[[2,0,0],[0,1,-1],[-2,0,3]];
 const expected=[[2,0,0],[2,1,-1],[0,1,2]];
 moves.forEach((v,i)=>{
  position.addInPlace(new Vector3(...v));
  assert.deepEqual(position.asArray(),expected[i]);
 });
 assert.deepEqual(original.asArray(),[0,0,0]);
});
test('distance lesson: interaction boundary is inclusive',()=>{
 const origin=Vector3.Zero();
 for(const [p,expected] of [[[3,0,4],5],[[0,6,0],6],[[-3,0,-4],5],[[0,0,0],0]]){
  const actual=Vector3.Distance(new Vector3(...p),origin);
  assert.equal(actual,expected);
  assert.equal(distance(p,[0,0,0]),expected);
  assert.equal(actual<=5,expected!==6);
 }
});


test('Mathematics examples: reference assignment, arithmetic and distance through real Vector3',()=>{
 const a=new Vector3(1,2,3),alias=a;alias.x=9;assert.equal(a.x,9);
 const copy=a.clone();copy.y=0;assert.equal(a.y,2);
 const p=new Vector3(1,2,-1),q=new Vector3(2,0,1);
 const sum=p.add(q),delta=q.subtract(p);
 assert.deepEqual(sum.asArray(),[3,2,0]);assert.deepEqual(delta.asArray(),[1,-2,2]);
 assert.deepEqual(p.asArray(),[1,2,-1]);assert.deepEqual(q.asArray(),[2,0,1]);
 assert.deepEqual(sum.subtract(p).asArray(),[2,0,1]);
 assert.equal(delta.length(),3);assert.equal(Vector3.Distance(p,q),3);assert.equal(Vector3.Distance(q,p),3);assert.equal(Vector3.Distance(p,p),0);
 for(const [position,expected] of [[[2,0,0],true],[[2.01,0,0],false],[[0,0,0],true]])assert.equal(Vector3.Distance(new Vector3(...position),Vector3.Zero())<=2,expected);
 p.addInPlace(q);assert.deepEqual(p.asArray(),[3,2,0]);
});

test('handedness lesson: Z reflection is reversible and preserves squared distance',()=>{
 const points=[[0,2,4],[-2,0,-1],[3,0,0]];
 const reflect=([x,y,z])=>[x,y,z===0?0:-z];
 const reflected=points.map(reflect);
 assert.deepEqual(reflected,[[0,2,-4],[-2,0,1],[3,0,0]]);
 assert.deepEqual(reflected.map(reflect),points);
 assert.equal(Vector3.DistanceSquared(new Vector3(...points[0]),new Vector3(...points[1])),33);
 assert.equal(Vector3.DistanceSquared(new Vector3(...reflected[0]),new Vector3(...reflected[1])),33);
});
test('displacement reconstructs destination and cancels the reverse vector',()=>{
 const a=new Vector3(-2,1,3),b=new Vector3(1,1,-1);
 const d=b.subtract(a),back=a.subtract(b);
 assert.deepEqual(a.add(d).asArray(),b.asArray());
 assert.deepEqual(d.add(back).asArray(),[0,0,0]);
});
test('sum lesson: undo calculation does not mutate live position until copied',()=>{
 const position=new Vector3(0,1,2),start=Vector3.Zero();
 const total=position.subtract(start),next=position.subtract(total);
 assert.deepEqual(next.asArray(),[0,0,0]);
 assert.deepEqual(position.asArray(),[0,1,2]);
 position.copyFrom(next);
 assert.deepEqual(position.asArray(),start.asArray());
});
test('distance lesson: translated station and just outside boundary',()=>{
 const station=new Vector3(2,1,-3);
 const edge=Vector3.Distance(station,new Vector3(5,1,1));
 const outside=Vector3.Distance(station,new Vector3(5,1,1.1));
 assert.equal(edge,5);
 assert.ok(Math.abs(outside-Math.sqrt(25.81))<1e-5);
 assert.equal(outside<=5,false);
 assert.equal(Math.round(outside),5);
});
test('angle lesson: round trip and equivalent orientations retain numeric angle',()=>{
 for(const a of [-90,0,45,180,405])assert.ok(Math.abs(degrees(radians(a))-a)<1e-5);
 const a=radians(45),b=radians(405);
 assert.ok(Math.abs(b-a-2*Math.PI)<1e-10);
 assert.ok(Math.abs(Math.cos(a)-Math.cos(b))<1e-10);
 assert.ok(Math.abs(Math.sin(a)-Math.sin(b))<1e-10);
});

test('Vector3 lesson: worked copyFrom example retains receiver and independent source',()=>{
 const position=Vector3.Zero(),reference=position,goal=new Vector3(2,1,-3);
 position.copyFrom(goal);
 assert.equal(position,reference);
 assert.notEqual(position,goal);
 assert.deepEqual(position.asArray(),[2,1,-3]);
 goal.z=5;
 assert.equal(position.z,-3);
 assert.equal(goal.z,5);
 const a=new Vector3(1,2,3),alias=a;
 alias.x=9;
 const copy=a.clone();copy.y=0;
 assert.equal(alias,a);assert.notEqual(copy,a);
 assert.deepEqual(a.asArray(),[9,2,3]);
 assert.deepEqual(copy.asArray(),[9,0,3]);
});

test('vector-add lesson: preview composition preserves live position until confirmation',()=>{
 const position=new Vector3(-2,1,2),reference=position,start=position.clone();
 const first=new Vector3(3,0,-1),second=new Vector3(-1,2,-2);
 const intermediate=position.add(first),candidate=intermediate.add(second);
 assert.deepEqual(intermediate.asArray(),[1,1,1]);
 assert.deepEqual(candidate.asArray(),[0,3,-1]);
 assert.deepEqual(position.asArray(),[-2,1,2]);
 const total=first.add(second);
 assert.deepEqual(total.asArray(),[2,2,-3]);
 assert.deepEqual(position.add(total).asArray(),candidate.asArray());
 position.copyFrom(candidate);
 assert.equal(position,reference);
 assert.deepEqual(position.asArray(),[0,3,-1]);
 assert.deepEqual(position.subtract(total).asArray(),start.asArray());
 assert.deepEqual(position.asArray(),[0,3,-1]);
});

test('distance lesson: horizontal and spatial interaction metrics differ when heights differ',()=>{
 const station=new Vector3(1,2,-1);
 for(const [coordinates,delta,squared,expected] of [
  [[4,6,3],[3,4,4],41,false],
  [[4,2,3],[3,0,4],25,true],
 ]){
  const player=new Vector3(...coordinates),d=player.subtract(station);
  assert.deepEqual(d.asArray(),delta);
  assert.equal(Vector3.DistanceSquared(station,player),squared);
  assert.ok(Math.abs(Vector3.Distance(station,player)-Math.sqrt(squared))<1e-10);
  assert.equal(Vector3.Distance(station,player)<=6,expected);
  assert.equal(Math.hypot(d.x,d.z),5);
 }
 assert.deepEqual(station.asArray(),[1,2,-1]);
});

test('angle lesson: repeated absolute input differs from incremental button input',()=>{
 let angle=radians(-120);
 angle=radians(-120);
 assert.ok(Math.abs(angle+2*Math.PI/3)<1e-10);
 for(const expected of [-90,-60,-30]){
  angle+=radians(30);
  assert.ok(Math.abs(angle-radians(expected))<1e-10);
 }
 assert.ok(Math.abs(3*radians(30)-Math.PI/2)<1e-10);
 assert.ok(Math.abs(degrees(90)%360-116.62015617740872)<1e-9);
});

 test('vector labels maintain bounded CSS pixel height across depth and viewport changes',()=>{
 const projectionY=1/Math.tan(.4);
 for(const height of [249,480,720])for(const depth of [2,5,15,24,32]){
  const nominal=.75*projectionY*height/(2*depth);
  const scale=vectorLabelScale(depth,height,projectionY);
  assert.ok(Math.abs(nominal*scale-Math.max(28,Math.min(44,nominal)))<1e-10);
 }
 for(const args of [[0,249,2],[-1,249,2],[15,0,2],[15,249,0],[NaN,249,2]])assert.equal(vectorLabelScale(...args),1);
});


test('vector labels separate overlapping projected anchors without changing their input or drifting',()=>{
 const labels=[{x:166,y:130,halfWidth:14,halfHeight:11.2},{x:171,y:138,halfWidth:14,halfHeight:11.2}];
 const before=structuredClone(labels);
 const result=placeVectorLabels(labels,332,249);
 assert.deepEqual(labels,before);
 assert.deepEqual(result[0],labels[0]);
 assert.ok(Math.abs(result[0].x-result[1].x)>=31||Math.abs(result[0].y-result[1].y)>=25.4);
 assert.deepEqual(placeVectorLabels(labels,332,249),result);
 assert.ok(Math.hypot(result[1].x-labels[1].x,result[1].y-labels[1].y)<=40);
});

test('vector labels retain distinct readable positions for coincident projected points and clamp near visible edges',()=>{
 const labels=[{x:4,y:5,halfWidth:20,halfHeight:14},{x:4,y:5,halfWidth:14,halfHeight:11},
  {x:4,y:5,halfWidth:14,halfHeight:11},{x:328,y:245,halfWidth:14,halfHeight:11},
  {x:360,y:250,halfWidth:14,halfHeight:11}];
 const result=placeVectorLabels(labels,332,249);
 for(const box of result.slice(0,4)){
  assert.ok(box.x-box.halfWidth>=3&&box.x+box.halfWidth<=329);
  assert.ok(box.y-box.halfHeight>=3&&box.y+box.halfHeight<=246);
 }
 for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
  const a=result[i],b=result[j];
  assert.ok(Math.abs(a.x-b.x)>=a.halfWidth+b.halfWidth+3||
            Math.abs(a.y-b.y)>=a.halfHeight+b.halfHeight+3);
 }
 assert.deepEqual(result[4],labels[4]);
});


test('vector labels avoid projected markers including coincident obstacles',()=>{
 const labels=[{x:166,y:130,halfWidth:14,halfHeight:11}];
 const obstacles=[{x:166,y:130,halfWidth:6,halfHeight:6},{x:166,y:130,halfWidth:4,halfHeight:4},{x:166,y:106,halfWidth:8,halfHeight:8}];
 const before=structuredClone(obstacles);
 const [a]=placeVectorLabels(labels,332,249,obstacles);
 for(const b of obstacles)assert.ok(Math.abs(a.x-b.x)>=a.halfWidth+b.halfWidth+3||Math.abs(a.y-b.y)>=a.halfHeight+b.halfHeight+3);
 assert.deepEqual(obstacles,before);
 assert.deepEqual(placeVectorLabels(labels,332,249,obstacles),[a]);
});
