import test from 'node:test';
import assert from 'node:assert/strict';
import {frameVertices,frameProjection,frameResolution,projectPoint,worldDiagram} from '../../../courses/babylon/laboratories/introduction/frameModel.ts';
import {coverage} from '../../../courses/babylon/laboratories/introduction/rasterMath.ts';
import {handednessPoint,handednessDiagram,handednessAxes,handednessMarkerLabel,anglePoint,angleArrow} from '../../../courses/babylon/laboratories/mathematics/vectorMath.ts';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' != '+b);
test('projection uses the same three vertices and preserves ray direction',()=>{
 const projected=frameProjection();
 for(let i=0;i<3;i++){
  const [x,y,z]=frameVertices[i];const [u,v]=projected[i];
  close((u-.5)*z,x);close((.5-v)*z,y);
  assert.deepEqual(projectPoint([x*2,y*2,z*2]),projected[i]);
  assert.ok(worldDiagram(frameVertices[i]).every(Number.isFinite));
 }
 assert.throws(()=>projectPoint([1,1,0]));
 const raster=coverage(projected,frameResolution);
 assert.equal(raster.length,144);
 assert.ok(raster.some(Boolean)&&raster.some(x=>!x));
});
test('Introduction frame: worked vertices, exact coverage and a new pair on the same ray',()=>{
 const projected=frameProjection();
 const expected=[[.25,.25],[.8,.325],[.5-.35/3,.5+1/3]];
 for(let i=0;i<3;i++)for(let axis=0;axis<2;axis++)close(projected[i][axis],expected[i][axis]);
 assert.equal(coverage(projected,frameResolution).filter(Boolean).length,23);
 const p=projectPoint([.6,.3,2]),q=projectPoint([1.2,.6,4]);
 for(const point of [p,q]){close(point[0],.8);close(point[1],.35);}
 // Identical projected positions do not encode which original depth was smaller.
 assert.deepEqual(p,q);
});
test('handedness reverses Z coordinates and axis, not physical P',()=>{
 for(let z=-3;z<=3;z++){
  const lh=handednessPoint(z,false),rh=handednessPoint(z,true);
  assert.equal(lh[2]+rh[2],0);
  assert.deepEqual(handednessDiagram(lh,false),handednessDiagram(rh,true));
 }
 const o=handednessDiagram([0,0,0],false),a=handednessDiagram([0,0,1],false),b=handednessDiagram([0,0,1],true);
 assert.deepEqual([a[0]+b[0],a[1]+b[1]],[2*o[0],2*o[1]]);
});
test('full turns share endpoint but arrow directions are opposite',()=>{
 const a=anglePoint(360),b=anglePoint(-360);close(a[0],b[0]);close(a[1],b[1]);
 const positive=angleArrow(360),negative=angleArrow(-360);
 assert.ok(positive[1][1]>positive[0][1]);
 assert.ok(negative[1][1]<negative[0][1]);
 assert.deepEqual(angleArrow(0),[]);
 for(const angle of [-360,-180,-90,90,180,360]){
  const p=anglePoint(angle);close(Math.hypot(p[0]-120,p[1]-100),76);
 }
});

import {quadDiagram,quadIndices,windingArrows} from '../../../courses/babylon/laboratories/geometry/geometryModel.ts';
import {vectorArrowhead} from '../../../courses/babylon/laboratories/mathematics/vectorMath.ts';

test('arrows follow every directed edge in both triangle windings',()=>{
 for(const second of [false,true])for(const reverse of [false,true]){
  const indices=quadIndices(second,reverse),arrows=windingArrows(indices);
  assert.equal(arrows.length,indices.length);
  for(const arrow of arrows){
   const i=arrow.triangle*3,a=quadDiagram[indices[i+arrow.edge]],b=quadDiagram[indices[i+(arrow.edge+1)%3]];
   const dx=b[0]-a[0],dy=b[1]-a[1];
   assert.ok((arrow.tip[0]-arrow.start[0])*dx+(arrow.tip[1]-arrow.start[1])*dy>0);
   close((arrow.tip[0]-arrow.start[0])*dy-(arrow.tip[1]-arrow.start[1])*dx,0);
   assert.ok((arrow.tip[0]-arrow.left[0])*dx+(arrow.tip[1]-arrow.left[1])*dy>0);
  }
 }
});
test('3D arrowhead wings stay behind their endpoint including vertical and zero vectors',()=>{
 for(const end of [[0,0,0],[0,2,0],[1,0,0],[-1,2,3],[.001,0,0]]){
  const start=[0,0,0],heads=vectorArrowhead(start,end);
  for(const [a,tip,b] of heads){
   assert.deepEqual(tip,end);assert.ok([...a,...b].every(Number.isFinite));
   for(const wing of [a,b]){
    const dot=wing.reduce((sum,v,i)=>sum+(end[i]-v)*end[i],0);
    if(end.some(Boolean))assert.ok(dot>0);else assert.equal(dot,0);
   }
  }
 }
});

test('handedness axes and marker labels fit the diagram across all slider values',()=>{
 for(const right of [false,true]){
  const [ox]=handednessDiagram([0,0,0],right);
  for(const [,end] of handednessAxes)for(const sign of [-1,1]){
   const [x,y]=handednessDiagram(end.map(v=>sign*v),right);
   assert.ok(x>=12&&x<=288&&y>=12&&y<=198,'axis endpoint outside safe area');
  }
  for(let z=-3;z<=3;z++){
   const point=handednessPoint(z,right),[x,y]=handednessDiagram(point,right);
   const label=handednessMarkerLabel(point,right);
   assert.ok(x>=12&&x<=288&&y>=12&&y<=198);
   assert.ok(label.x>=12&&label.x<=288&&label.y>=12&&label.y<=198);
   assert.ok(Math.abs(label.x-ox)>Math.abs(x-ox),'label must stay away from central axis');
   assert.deepEqual(label,handednessMarkerLabel(handednessPoint(z,!right),!right));
  }
 }
});
