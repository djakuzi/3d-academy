import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,ArcRotateCamera,UniversalCamera,Camera,Vector3,DirectionalLight,HemisphericLight,PointLight,SpotLight,StandardMaterial,Color3,MeshBuilder} from '@babylonjs/core';
import {defaults,depthInterval,orthoBounds} from '../../../courses/babylon/laboratories/cameras/cameraMath.ts';
function withScene(run){const engine=new NullEngine({renderWidth:800,renderHeight:400,textureSize:512,deterministicLockstep:false,lockstepMaxSteps:4});const scene=new Scene(engine);try{return run(scene);}finally{try{scene.dispose();}finally{engine.dispose();}}}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`);
test('camera-space depth interval matches actual Babylon view matrix for all eight corners',()=>withScene(scene=>{
 const p={...defaults(),targetX:2};const camera=new UniversalCamera('observer',new Vector3(0,1,-p.distance),scene);camera.setTarget(new Vector3(p.targetX,1,0));
 const view=camera.getViewMatrix(true);
 for(const [x,z] of [[-1.6,0],[1.6,4]]){
  const depths=[];for(const dx of [-.75,.75])for(const dy of [-.75,.75])for(const dz of [-.75,.75])depths.push(Vector3.TransformCoordinates(new Vector3(x+dx,1+dy,z+dz),view).z);
  const range=depthInterval(p,x,z);near(range.min,Math.min(...depths));near(range.max,Math.max(...depths));
 }
}));
test('depth interval distinguishes fully clipped and crossing objects',()=>{
 const p=defaults();assert.equal(depthInterval({...p,far:10},1.6,4).state,'after-far');
 assert.equal(depthInterval({...p,near:8.1},-1.6,0).state,'before-near');
 assert.equal(depthInterval({...p,far:11},1.6,4).state,'intersects');assert.equal(depthInterval(p,1.6,4).state,'inside');
});
test('Babylon perspective projects farther points smaller; orthographic does not',()=>withScene(scene=>{
 const c=new UniversalCamera('observer',Vector3.Zero(),scene);c.setTarget(new Vector3(0,0,1));c.minZ=.1;c.maxZ=30;c.fov=Math.PI/3;c.fovMode=Camera.FOVMODE_VERTICAL_FIXED;
 const projectHeight=z=>{const matrix=c.getProjectionMatrix(true);return Math.abs(Vector3.TransformCoordinates(new Vector3(0,.5,z),matrix).y-Vector3.TransformCoordinates(new Vector3(0,-.5,z),matrix).y);};
 near(projectHeight(5)/projectHeight(10),2);
 c.mode=Camera.ORTHOGRAPHIC_CAMERA;const b=orthoBounds(6,2);c.orthoLeft=b.left;c.orthoRight=b.right;c.orthoTop=b.top;c.orthoBottom=b.bottom;
 near(projectHeight(5),projectHeight(10));near(projectHeight(5),1/3);
}));
test('Babylon orbital camera alpha and beta produce expected LH position',()=>withScene(scene=>{
 const c=new ArcRotateCamera('orbit',-Math.PI/2,Math.PI/2,8,Vector3.Zero(),scene);c.getViewMatrix(true);
 near(c.position.x,0);near(c.position.y,0);near(c.position.z,-8);
}));
test('Babylon spot angle, direction and range are independent properties',()=>withScene(scene=>{
 const position=new Vector3(0,4,-2),target=new Vector3(0,0,2);
 const spot=new SpotLight('spot',position,target.subtract(position).normalize(),55*Math.PI/180,2,scene);spot.range=10;
 near(spot.angle,55*Math.PI/180);near(spot.direction.length(),1);near(spot.range,10);
 spot.angle=Math.PI/3;assert.deepEqual(spot.position.asArray(),[0,4,-2]);near(spot.range,10);
}));
test('Babylon lights are independently enabled and material limit is four by default',()=>withScene(scene=>{
 const key=new DirectionalLight('key',new Vector3(0,-1,1),scene),fill=new HemisphericLight('fill',Vector3.Up(),scene),point=new PointLight('point',new Vector3(0,3,-2),scene);
 const material=new StandardMaterial('mat',scene);assert.equal(material.maxSimultaneousLights,4);
 key.setEnabled(false);assert.equal(key.isEnabled(),false);assert.equal(fill.isEnabled(),true);assert.equal(point.isEnabled(),true);
 assert.equal(scene.lights.length,3);key.setEnabled(true);assert.equal(key.isEnabled(),true);
}));


test('camera lesson: fixed target changes view direction without moving observer',()=>withScene(scene=>{
 const camera=new UniversalCamera('observer',new Vector3(0,2,-8),scene);
 for(const x of [-2,2]){
  const target=new Vector3(x,0,0);
  camera.setTarget(target);
  const local=Vector3.TransformCoordinates(target,camera.getViewMatrix(true));
  near(local.x,0);near(local.y,0);near(local.z,Math.sqrt(72));
  assert.deepEqual(camera.position.asArray(),[0,2,-8]);
 }
}));
test('perspective and FOV lessons: two planar targets fit and preserve height ratio',()=>withScene(scene=>{
 const camera=new UniversalCamera('observer',new Vector3(0,1,0),scene);
 camera.minZ=.1;camera.maxZ=30;camera.fovMode=Camera.FOVMODE_VERTICAL_FIXED;
 for(const [distance,fov,ratio] of [[0,35,2],[0,55,2],[0,60,2],[0,80,2],[4,55,1.5]]){
  camera.position.set(0,1,-distance);camera.setTarget(new Vector3(0,1,1));
  camera.fov=fov*Math.PI/180;
  const view=camera.getViewMatrix(true),projection=camera.getProjectionMatrix(true);
  const heights=[[-1,4],[2,8]].map(([x,z])=>{
   const points=[];
   for(const dx of [-.5,.5])for(const dy of [-.5,.5]){
    const p=Vector3.TransformCoordinates(Vector3.TransformCoordinates(new Vector3(x+dx,1+dy,z),view),projection);
    assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1);points.push(p);
   }
   return Math.max(...points.map(p=>p.y))-Math.min(...points.map(p=>p.y));
  });
  near(heights[0]/heights[1],ratio);
  if(distance===0&&fov===60)near(heights[0]/2,1/(8*Math.tan(Math.PI/6)));
 }
}));
test('clipping lesson: cube projections are separated and all corners fit lateral frustum',()=>{
 const tan=Math.tan(Math.PI/6),aspect=16/9;
 const intervals=[[-1,2],[0,8],[6,15]].map(([x,z])=>{
  const projected=[];
  for(const dx of [-.5,.5])for(const dy of [-.5,.5])for(const dz of [-.5,.5]){
   const px=(x+dx)/((z+dz)*tan*aspect),py=dy/((z+dz)*tan);
   assert.ok(Math.abs(px)<1&&Math.abs(py)<1);
   projected.push(px);
  }
  return [Math.min(...projected),Math.max(...projected)];
 });
 assert.ok(intervals[0][1]<intervals[1][0]);
 assert.ok(intervals[1][1]<intervals[2][0]);
});
test('orthographic lesson: reducing area height doubles projected segment without moving observer',()=>withScene(scene=>{
 const camera=new UniversalCamera('observer',Vector3.Zero(),scene);
 camera.setTarget(new Vector3(0,0,1));camera.mode=Camera.ORTHOGRAPHIC_CAMERA;
 const sizes=[10,5].map(span=>{
  const b=orthoBounds(span,2);
  camera.orthoLeft=b.left;camera.orthoRight=b.right;camera.orthoTop=b.top;camera.orthoBottom=b.bottom;
  const p=camera.getProjectionMatrix(true);
  return Math.abs(Vector3.TransformCoordinates(new Vector3(0,.5,4),p).y-Vector3.TransformCoordinates(new Vector3(0,-.5,4),p).y);
 });
 near(sizes[1]/sizes[0],2);near(sizes[0]/2,.1);
}));


test('lighting lesson: opposite ray directions exchange the Z face diffuse factors',()=>{
 const top=Vector3.Up(),front=new Vector3(0,0,-1),back=new Vector3(0,0,1);
 const factors=direction=>[top,front,back].map(n=>Math.max(0,Vector3.Dot(n,direction.normalizeToNew().negate())));
 const a=factors(new Vector3(0,-1,1)),b=factors(new Vector3(0,-1,-1));
 for(const [actual,expected] of [[a,[Math.SQRT1_2,Math.SQRT1_2,0]],[b,[Math.SQRT1_2,0,Math.SQRT1_2]]]){
  actual.forEach((value,i)=>near(value,expected[i]));
 }
});
test('point light lesson: nearest surfaces distinguish near and far cube at range 3',()=>withScene(scene=>{
 const lamp=new PointLight('lamp',new Vector3(2,2,0),scene);lamp.range=3;
 const distances=[2,-2].map(x=>{
  const box=MeshBuilder.CreateBox('station',{size:1},scene);box.position.set(x,.5,0);box.computeWorldMatrix(true);
  const {minimumWorld:min,maximumWorld:max}=box.getBoundingInfo().boundingBox;
  const nearest=new Vector3(...['x','y','z'].map(k=>Math.max(min[k],Math.min(max[k],lamp.position[k]))));
  return Vector3.Distance(lamp.position,nearest);
 });
 near(distances[0],1);near(distances[1],Math.sqrt(13.25));
 assert.ok(distances[0]<lamp.range&&distances[1]>lamp.range);
}));
test('spot lesson: vertical cones have geometric radii at floor depth 4',()=>withScene(scene=>{
 for(const [x,angle] of [[-4,30],[4,75]]){
  const position=new Vector3(x,4,0),target=new Vector3(x,0,0);
  const direction=target.subtract(position).normalize();
  const spot=new SpotLight('spot',position,direction,angle*Math.PI/180,2,scene);spot.range=10;
  near(spot.direction.y,-1);near(spot.direction.length(),1);
  near(Vector3.Distance(position,target),4);
  near(4*Math.tan(spot.angle/2),angle===30?1.0717967697244908:3.0693079519158416);
  if(x===-4){
   spot.direction.copyFrom(new Vector3(-2,0,0).subtract(position).normalize());
   assert.deepEqual(spot.position.asArray(),[-4,4,0]);near(spot.direction.length(),1);
  }
 }
}));
test('light combination lesson: enabled count independent of registered lights and intensity',()=>withScene(scene=>{
 const key=new DirectionalLight('key',new Vector3(0,-1,1),scene);
 const fill=new HemisphericLight('fill',Vector3.Up(),scene);
 const spot=new SpotLight('spot',new Vector3(0,4,-3),new Vector3(0,-4,3).normalize(),Math.PI/4,2,scene);
 const lights=[key,fill,spot];
 for(let count=0;count<=3;count++){
  lights.forEach((light,i)=>light.setEnabled(i<count));
  assert.equal(scene.lights.length,3);assert.equal(scene.lights.filter(light=>light.isEnabled()).length,count);
 }
 key.intensity=0;assert.equal(key.isEnabled(),true);
 const color=Color3.Red().multiply(Color3.Blue());assert.deepEqual(color.asArray(),[0,0,0]);
}));

test('target lesson: moving observer requires renewed aim at a fixed point',()=>withScene(scene=>{
 const c=new UniversalCamera('observer',new Vector3(0,2,-8),scene),target=new Vector3(2,0,0);
 c.setTarget(target);c.getViewMatrix(true);c.position.set(1,2,-8);
 const before=Vector3.TransformCoordinates(target,c.getViewMatrix(true));
 assert.ok(Math.abs(before.x)>.1);
 c.setTarget(target);
 const after=Vector3.TransformCoordinates(target,c.getViewMatrix(true));near(after.x,0);near(after.y,0);near(after.z,Math.sqrt(69));
}));
test('orbit reset around a translated target retains radius and angles',()=>withScene(scene=>{
 const c=new ArcRotateCamera('orbit',-Math.PI/2,Math.PI/3,6,Vector3.Zero(),scene);
 const target=new Vector3(2,1,-3);c.setTarget(target);
 c.alpha=-Math.PI/2;c.beta=Math.PI/3;c.radius=6;c.getViewMatrix(true);
 near(c.position.x,2);near(c.position.y,4);near(c.position.z,-3-3*Math.sqrt(3));
 near(Vector3.Distance(c.position,target),6);
}));
test('planar perspective: third depth makes height ratio three',()=>withScene(scene=>{
 const c=new UniversalCamera('observer',new Vector3(0,1,0),scene);
 c.setTarget(new Vector3(0,1,1));c.fov=Math.PI/3;c.fovMode=Camera.FOVMODE_VERTICAL_FIXED;c.minZ=.1;c.maxZ=30;
 const v=c.getViewMatrix(true),p=c.getProjectionMatrix(true);
 const height=z=>Math.abs(Vector3.TransformCoordinates(Vector3.TransformCoordinates(new Vector3(0,1.5,z),v),p).y-Vector3.TransformCoordinates(Vector3.TransformCoordinates(new Vector3(0,.5,z),v),p).y);
 near(height(4)/height(12),3);
}));
test('portrait orthographic bounds distinguish cropped and fully fitting platform layout',()=>{
 const narrow=orthoBounds(5,3/4),wide=orthoBounds(6,3/4);
 near(narrow.right-narrow.left,3.75);near(wide.right-wide.left,4.5);
 assert.ok(narrow.left> -2&&narrow.right<2);assert.ok(wide.left< -2&&wide.right>2);
});
test('clipping lesson: far plane crossing is not complete rejection',()=>{
 const nearPlane=.1,far=8,min=7.5,max=8.5;
 assert.ok(min>=nearPlane&&min<far&&max>far);
 const p={...defaults(),distance:8,far:8};
 assert.equal(depthInterval(p,0,0,1).state,'intersects');
});

test('lighting: vertical rays produce maximal top and zero side or bottom diffuse factor',()=>{
 const towardLight=new Vector3(0,1,0);
 for(const [normal,expected] of [[Vector3.Up(),1],[new Vector3(1,0,0),0],[new Vector3(0,-1,0),0]]){
  near(Math.max(0,Vector3.Dot(normal,towardLight)),expected);
 }
});
test('hemisphere lesson: interpolation of sky and ground colors before material response',()=>withScene(scene=>{
 const sky=new HemisphericLight('sky',Vector3.Up(),scene);
 sky.diffuse=new Color3(.8,.9,1);sky.groundColor=new Color3(.4,.2,.1);sky.intensity=.8;
 const contribution=n=>Color3.Lerp(sky.groundColor,sky.diffuse,(1+Vector3.Dot(n,sky.direction))/2).scale(sky.intensity);
 for(const [n,expected] of [[Vector3.Up(),[.64,.72,.8]],[new Vector3(1,0,0),[.48,.44,.44]],[new Vector3(0,-1,0),[.32,.16,.08]]]){
  contribution(n).asArray().forEach((value,i)=>near(value,expected[i]));
 }
 sky.groundColor=sky.diffuse.clone();
 for(const n of [Vector3.Up(),new Vector3(1,0,0),new Vector3(0,-1,0)]){
  contribution(n).asArray().forEach((value,i)=>near(value,[.64,.72,.8][i]));
 }
}));
test('point lesson: distance attenuation at a specified surface point',()=>withScene(scene=>{
 const lamp=new PointLight('lamp',new Vector3(2,2,0),scene),p=new Vector3(2,1,0);
 const d=Vector3.Distance(lamp.position,p);near(d,1);
 for(const [range,expected] of [[10,.9],[3,2/3],[1,0]]){
  lamp.range=range;near(Math.max(0,1-d/lamp.range),expected);
 }
}));
test('spot lesson: geometric cone intersection does not guarantee positive distance factor',()=>withScene(scene=>{
 const position=new Vector3(-4,4,0),spot=new SpotLight('spot',position,new Vector3(0,-1,0),Math.PI/6,2,scene);
 spot.range=4;const radius=4*Math.tan(spot.angle/2);
 assert.ok(radius>1);
 for(const x of [0,radius/2,radius]){
  const d=Vector3.Distance(position,new Vector3(-4+x,0,0));
  assert.ok(d>=spot.range);near(Math.max(0,1-d/spot.range),0);
 }
}));
test('lighting presets keep registered identities and disabled lights remain disabled at nonzero intensity',()=>withScene(scene=>{
 const key=new DirectionalLight('key',new Vector3(0,-1,1),scene);
 const fill=new HemisphericLight('fill',Vector3.Up(),scene);
 const spot=new SpotLight('spot',new Vector3(0,4,-3),new Vector3(0,-4,3).normalize(),Math.PI/4,2,scene);
 const lights=[key,fill,spot];
 for(const count of [3,0,2,1,3,3]){
  lights.forEach((light,i)=>light.setEnabled(i<count));
  assert.equal(scene.lights.length,3);lights.forEach(light=>assert.ok(scene.lights.includes(light)));
  assert.equal(scene.lights.filter(light=>light.isEnabled()).length,count);
 }
 key.setEnabled(false);key.intensity=1;assert.equal(key.isEnabled(),false);
 key.setEnabled(true);assert.equal(key.isEnabled(),true);
}));

test('perspective lesson: worked planar heights, lateral offset and camera/FOV changes',()=>withScene(scene=>{
 const camera=new UniversalCamera('observer',Vector3.Zero(),scene);
 camera.setTarget(new Vector3(0,0,1));camera.minZ=.1;camera.maxZ=30;
 camera.mode=Camera.PERSPECTIVE_CAMERA;camera.fovMode=Camera.FOVMODE_VERTICAL_FIXED;camera.fov=Math.PI/3;
 const fraction=(x,z)=>{
  const view=camera.getViewMatrix(true),projection=camera.getProjectionMatrix(true);
  const y=height=>Vector3.TransformCoordinates(Vector3.TransformCoordinates(new Vector3(x,height,z),view),projection).y;
  return Math.abs(y(.5)-y(-.5))/2;
 };
 for(const [z,expected] of [[5,.17320508075688773],[10,.08660254037844387],[15,.05773502691896258]]){
  near(fraction(0,z),expected);near(fraction(1,z),expected);
 }
 near(fraction(0,5)/fraction(0,10),2);
 camera.fov=Math.PI/4;
 near(fraction(0,5)/fraction(0,10),2);
 camera.position.z=-5;camera.setTarget(new Vector3(0,0,1));
 near(fraction(0,5)/fraction(0,10),1.5);
}));

const cameraPoint=(actual,expected)=>actual.asArray().forEach((value,i)=>near(value,expected[i]));
const projectPoint=(camera,worldPoint)=>Vector3.TransformCoordinates(
 Vector3.TransformCoordinates(worldPoint,camera.getViewMatrix(true)),camera.getProjectionMatrix(true)
);
const projectedPlane=(camera,mesh,size)=>{
 const points=[];
 for(const x of [-size/2,size/2])for(const y of [-size/2,size/2]){
  points.push(projectPoint(camera,mesh.position.add(new Vector3(x,y,0))));
 }
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 return {left:Math.min(...xs),right:Math.max(...xs),bottom:Math.min(...ys),top:Math.max(...ys),fraction:(Math.max(...ys)-Math.min(...ys))/2};
};

test('Cameras transfer: selecting an observer preserves the scene and changes view depth',()=>withScene(scene=>{
 const first=new UniversalCamera('first',new Vector3(0,1,-6),scene);
 const second=new UniversalCamera('second',new Vector3(0,1,-10),scene);
 const target=new Vector3(0,1,0);
 for(const camera of [first,second]){
  camera.setTarget(target);camera.fovMode=Camera.FOVMODE_VERTICAL_FIXED;camera.fov=Math.PI/3;camera.minZ=.1;camera.maxZ=30;
 }
 const meshes=[0,4].map(z=>{const box=MeshBuilder.CreateBox('box-'+z,{size:1},scene);box.position.set(0,1,z);return box;});
 const geometries=meshes.map(m=>m.geometry),positions=meshes.map(m=>m.position.clone());
 const engine=scene.getEngine();
 for(const camera of [first,second,second,first,second]){
  scene.activeCamera=camera;
  const view=camera.getViewMatrix(true),depths=meshes.map(m=>Vector3.TransformCoordinates(m.position,view).z);
  const expected=camera===first?[6,10]:[10,14];depths.forEach((v,i)=>near(v,expected[i]));
  assert.equal(scene.activeCamera,camera);assert.equal(scene.cameras.length,2);assert.equal(scene.meshes.length,2);assert.equal(scene.getEngine(),engine);
  meshes.forEach((m,i)=>{assert.equal(scene.meshes[i],m);assert.equal(m.geometry,geometries[i]);cameraPoint(m.position,positions[i].asArray());});
 }
 const before=Vector3.TransformCoordinates(meshes[0].position,second.getViewMatrix(true));
 second.setTarget(new Vector3(2,1,0));
 const after=Vector3.TransformCoordinates(meshes[0].position,second.getViewMatrix(true));
 near(before.z,10);near(after.z,100/Math.sqrt(104));assert.ok(Math.abs(after.x)>1);
 cameraPoint(second.position,[0,1,-10]);
 meshes.forEach((m,i)=>cameraPoint(m.position,positions[i].asArray()));
}));

test('Cameras transfer: changing position preserves aim direction until explicitly retargeted',()=>withScene(scene=>{
 const c=new UniversalCamera('observer',new Vector3(1,2,-6),scene),target=new Vector3(4,2,-2);
 c.setTarget(target);c.getViewMatrix(true);
 cameraPoint(c.getForwardRay().direction,[.6,0,.8]);
 c.position.set(2,2,-6);c.getViewMatrix(true);
 const f=c.getForwardRay().direction;cameraPoint(f,[.6,0,.8]);
 const cross=c.position.add(f.scale((target.z-c.position.z)/f.z));
 cameraPoint(cross,[5,2,-2]);
 assert.ok(Math.abs(Vector3.TransformCoordinates(target,c.getViewMatrix(true)).x)>.1);
 c.setTarget(target);const view=c.getViewMatrix(true);
 cameraPoint(c.position,[2,2,-6]);cameraPoint(c.getForwardRay().direction,[2/Math.sqrt(20),0,4/Math.sqrt(20)]);
 cameraPoint(Vector3.TransformCoordinates(target,view),[0,0,Math.sqrt(20)]);
}));

test('Cameras transfer: orbit positions around both translated targets retain radius',()=>withScene(scene=>{
 const a=new Vector3(1,2,-3),b=new Vector3(-2,1,3);
 const c=new ArcRotateCamera('orbit',0,Math.PI/3,4,a,scene);
 c.lowerRadiusLimit=3;c.upperRadiusLimit=12;c.lowerBetaLimit=.2;c.upperBetaLimit=Math.PI/2;c.panningSensibility=0;
 for(const [target,alpha,expected] of [[a,0,[1+2*Math.sqrt(3),4,-3]],[a,Math.PI/2,[1,4,-3+2*Math.sqrt(3)]],[a,0,[1+2*Math.sqrt(3),4,-3]],[b,0,[-2+2*Math.sqrt(3),3,3]],[b,0,[-2+2*Math.sqrt(3),3,3]]]){
  c.setTarget(target);c.alpha=alpha;c.beta=Math.PI/3;c.radius=4;
  c.inertialAlphaOffset=0;c.inertialBetaOffset=0;c.inertialRadiusOffset=0;c.inertialPanningX=0;c.inertialPanningY=0;
  c.getViewMatrix(true);cameraPoint(c.position,expected);cameraPoint(c.target,target.asArray());near(Vector3.Distance(c.position,target),4);
  assert.equal(scene.cameras.length,1);assert.equal(scene.cameras[0],c);
 }
}));

test('Cameras transfer: explicit free-camera movement follows current forward direction and resets',()=>withScene(scene=>{
 const start=new Vector3(1,1.7,-4),target=new Vector3(4,1.7,0);
 const c=new UniversalCamera('walk',start.clone(),scene);
 const reset=()=>{
  c.position.copyFrom(start);c.setTarget(target);c.cameraDirection.set(0,0,0);c.cameraRotation.set(0,0);c.getViewMatrix(true);
 };
 const move=distance=>{
  c.getViewMatrix(true);c.position.addInPlace(c.getForwardRay().direction.scale(distance));c.getViewMatrix(true);
 };
 reset();move(2.5);cameraPoint(c.position,[2.5,1.7,-2]);cameraPoint(c.getForwardRay().direction,[.6,0,.8]);
 // A pure yaw is deterministic here. TargetCamera.setTarget can adjust Z
 // when the target and position have the same Z in this Babylon version.
 const turnPosition=c.position.clone();
 c.rotation.set(0,Math.PI/2,0);c.getViewMatrix(true);
 cameraPoint(c.position,turnPosition.asArray());
 move(2);cameraPoint(c.position,[4.5,1.7,-2]);cameraPoint(c.getForwardRay().direction,[1,0,0]);
 for(let i=0;i<2;i++){
  reset();cameraPoint(c.position,start.asArray());cameraPoint(c.getForwardRay().direction,[.6,0,.8]);
  cameraPoint(c.cameraDirection,[0,0,0]);near(c.cameraRotation.length(),0);assert.equal(scene.cameras[0],c);
 }
}));

test('Cameras transfer: different world heights can project equally before translating the observer',()=>withScene(scene=>{
 const c=new UniversalCamera('observer',new Vector3(0,1,0),scene);
 c.minZ=.1;c.maxZ=30;c.fov=Math.PI/3;c.fovMode=Camera.FOVMODE_VERTICAL_FIXED;
 const planes=[[-1,4,1],[2,8,2]].map(([x,z,size])=>{const m=MeshBuilder.CreatePlane('plate-'+z,{size},scene);m.position.set(x,1,z);return m;});
 const geometry=planes.map(m=>m.geometry),positions=planes.map(m=>m.position.clone());
 for(const [distance,expected] of [[0,[.21650635094610965,.21650635094610965]],[4,[.10825317547305483,.14433756729740643]]]){
  c.position.z=-distance;c.setTarget(new Vector3(0,1,1));
  const result=planes.map((m,i)=>projectedPlane(c,m,i+1));
  result.forEach((v,i)=>{near(v.fraction,expected[i]);assert.ok(v.left>-1&&v.right<1&&v.bottom>-1&&v.top<1);});
  near(result[1].fraction/result[0].fraction,distance===0?1:4/3);
  planes.forEach((m,i)=>{assert.equal(m.geometry,geometry[i]);cameraPoint(m.position,positions[i].asArray());});
 }
}));

test('Cameras transfer: orthographic bounds fit or crop the same plates without stretching',()=>withScene(scene=>{
 const c=new UniversalCamera('observer',new Vector3(0,1,0),scene);c.setTarget(new Vector3(0,1,1));c.mode=Camera.ORTHOGRAPHIC_CAMERA;c.minZ=.1;c.maxZ=30;
 const plates=[[-1,4,1],[2,8,2]].map(([x,z,size])=>{const m=MeshBuilder.CreatePlane('plate-'+z,{size},scene);m.position.set(x,1,z);return m;});
 for(const [w,h,span,expectedWidth,fit] of [[900,600,5,7.5,true],[600,800,5,3.75,false],[600,800,9,6.75,true]]){
  const b=orthoBounds(span,w/h);
  c.orthoLeft=b.left;c.orthoRight=b.right;c.orthoBottom=b.bottom;c.orthoTop=b.top;
  near(b.right-b.left,expectedWidth);
  const projected=plates.map((m,i)=>projectedPlane(c,m,i+1));
  assert.equal(projected.every(p=>p.left>=-1&&p.right<=1&&p.bottom>=-1&&p.top<=1),fit);
  // Apply the nominated viewport dimensions to actual projected coordinates.
  // This is a matrix test, not a physical resize or a raster measurement.
  projected.forEach((p,i)=>{
   const height=p.fraction*h,width=(p.right-p.left)*w/2;
   // Compare in world units: float32 projection coefficients are multiplied
   // by hundreds of pixels. Preserve the existing 1e-5 world-unit tolerance.
   near(height*span/h,i+1);near(width*span/h,i+1);near((width-height)*span/h,0);
  });
  near(projected[1].fraction/projected[0].fraction,2);
 }
}));

test('Cameras transfer: inverse FOV frames a desired fraction and lateral margin is separate',()=>withScene(scene=>{
 const c=new UniversalCamera('observer',new Vector3(0,1,0),scene);
 c.setTarget(new Vector3(0,1,1));c.fovMode=Camera.FOVMODE_VERTICAL_FIXED;c.minZ=.1;c.maxZ=30;
 const plates=[[-1,5],[2,10]].map(([x,z])=>{const m=MeshBuilder.CreatePlane('plate-'+z,{size:1},scene);m.position.set(x,1,z);return m;});
 c.fov=2*Math.atan(1/(2*5*.25));
 const p=c.getProjectionMatrix(true);
 near(c.fov*180/Math.PI,43.60281897270362);
 near(projectedPlane(c,plates[0],1).fraction,.25);near(projectedPlane(c,plates[1],1).fraction,.125);
 near(p.asArray()[5],2.5);
 const halfWidth=(depth,aspect)=>depth*aspect/c.getProjectionMatrix(true).asArray()[5];
 near(halfWidth(5,4/3),8/3);near(halfWidth(5,.75),1.5);near(halfWidth(10,.75),3);
 assert.ok(halfWidth(5,.7)<1.5);
 c.fov=50*Math.PI/180;
 assert.ok(halfWidth(5,.75)>1.5);near(projectedPlane(c,plates[0],1).fraction,.21445069205095585);
 near(projectedPlane(c,plates[1],1).fraction,.10722534602547792);
}));

test('Cameras transfer: rotated view classifies actual cube corner depths at near and far',()=>withScene(scene=>{
 const c=new UniversalCamera('observer',new Vector3(0,1,0),scene);
 c.setTarget(new Vector3(3,1,4));c.fov=Math.PI/3;c.fovMode=Camera.FOVMODE_VERTICAL_FIXED;
 const boxes=[[1,3],[7,6]].map(([x,z])=>{const m=MeshBuilder.CreateBox('box-'+z,{size:1},scene);m.position.set(x,1,z);m.computeWorldMatrix(true);return m;});
 const geometry=boxes.map(m=>m.geometry),positions=boxes.map(m=>m.position.clone());
 const view=c.getViewMatrix(true);
 cameraPoint(c.getForwardRay().direction,[.6,0,.8]);
 const ranges=boxes.map(m=>{
  const ds=m.getBoundingInfo().boundingBox.vectorsWorld.map(p=>Vector3.TransformCoordinates(p,view).z);
  return [Math.min(...ds),Math.max(...ds)];
 });
 ranges.forEach((r,i)=>r.forEach((v,j)=>near(v,[[2.3,3.7],[8.3,9.7]][i][j])));
 const classify=([lo,hi],n,f)=>hi<n?'before-near':lo>f?'after-far':lo<n||hi>f?'intersects':'inside';
 for(const [n,f,expected] of [[2.5,9,['intersects','intersects']],[4,10,['before-near','inside']],[.1,8,['inside','after-far']]]){
  c.minZ=n;c.maxZ=f;c.getProjectionMatrix(true);
  assert.deepEqual(ranges.map(r=>classify(r,c.minZ,c.maxZ)),expected);
  boxes.forEach((m,i)=>{assert.equal(m.geometry,geometry[i]);cameraPoint(m.position,positions[i].asArray());});
 }
}));

// These are analytic diffuse-response checks using actual Babylon objects and
 // vector/color operations, not shader execution or framebuffer RGB measurements.
const lightColorNear=(actual,expected)=>actual.asArray().forEach((value,i)=>near(value,expected[i]));
const directFacing=(normal,direction)=>Math.max(0,Vector3.Dot(normal.normalizeToNew(),direction.normalizeToNew().negate()));
const hemisphereRGB=(light,normal)=>light.isEnabled()
 ? Color3.Lerp(light.groundColor,light.diffuse,(1+Vector3.Dot(normal.normalizeToNew(),light.direction.normalizeToNew()))/2).scale(light.intensity)
 : Color3.Black();
const localFactors=(light,point,normal)=>{
 const offset=light.position.subtract(point),distance=offset.length();
 assert.ok(distance>0&&light.range>0);
 const toLight=offset.scale(1/distance);
 const facing=Math.max(0,Vector3.Dot(normal.normalizeToNew(),toLight));
 const attenuation=Math.max(0,1-distance/light.range);
 return {distance,facing,attenuation,toLight};
};
const spotFactors=(light,point,normal)=>{
 const local=localFactors(light,point,normal);
 const cosine=Vector3.Dot(light.direction.normalizeToNew(),local.toLight.negate());
 const inside=cosine>=Math.cos(light.angle/2);
 const angular=inside?Math.pow(Math.min(1,Math.max(0,cosine)),light.exponent):0;
 return {...local,cosine,inside,angular,total:light.isEnabled()?light.intensity*local.facing*local.attenuation*angular:0};
};

test('Lighting transfer: rotating a mesh changes its world normal while orbiting a camera does not',()=>withScene(scene=>{
 const box=MeshBuilder.CreateBox('panel',{size:2},scene);
 const material=new StandardMaterial('neutral',scene);box.material=material;
 material.diffuseColor=new Color3(.7,.7,.7);material.specularColor=Color3.Black();
 const light=new DirectionalLight('key',new Vector3(1,-1,0).normalize(),scene);
 const camera=new ArcRotateCamera('orbit',-Math.PI/2,Math.PI/3,8,Vector3.Zero(),scene);
 const geometry=box.geometry,ray=light.direction.clone();
 const locals=[new Vector3(1,0,0),new Vector3(-1,0,0),Vector3.Up(),new Vector3(0,0,-1)];
 const factors=()=>locals.map(n=>directFacing(Vector3.TransformNormal(n,box.computeWorldMatrix(true)),light.direction));
 const verify=expected=>factors().forEach((v,i)=>near(v,expected[i]));
 verify([0,Math.SQRT1_2,Math.SQRT1_2,0]);
 box.rotation.y=Math.PI/2;
 const world=box.computeWorldMatrix(true);
 cameraPoint(Vector3.TransformNormal(locals[0],world),[0,0,-1]);
 cameraPoint(Vector3.TransformNormal(locals[1],world),[0,0,1]);
 verify([0,0,Math.SQRT1_2,Math.SQRT1_2]);
 camera.alpha+=Math.PI;camera.getViewMatrix(true);
 verify([0,0,Math.SQRT1_2,Math.SQRT1_2]);
 assert.equal(box.geometry,geometry);assert.equal(box.material,material);cameraPoint(light.direction,ray.asArray());
}));

test('Lighting transfer: hemispheric interpolation changes with tilted sky and vanishes for equal colors',()=>withScene(scene=>{
 const light=new HemisphericLight('sky',Vector3.Up(),scene);
 light.diffuse=new Color3(1,.6,.2);light.groundColor=new Color3(.2,.4,.8);light.intensity=.5;
 const normals=[Vector3.Up(),new Vector3(1,0,0),new Vector3(-1,0,0)];
 const original=[[.5,.3,.1],[.3,.25,.25],[.3,.25,.25]];
 normals.forEach((n,i)=>lightColorNear(hemisphereRGB(light,n),original[i]));
 light.direction.copyFrom(new Vector3(1,1,0).normalize());
 const tilted=[[.441421356,.285355339,.143933983],[.441421356,.285355339,.143933983],[.158578644,.214644661,.356066017]];
 normals.forEach((n,i)=>lightColorNear(hemisphereRGB(light,n),tilted[i]));
 light.groundColor=light.diffuse.clone();
 for(const direction of [Vector3.Up(),new Vector3(1,1,0).normalize(),new Vector3(0,0,-1)]){
  light.direction.copyFrom(direction);
  normals.forEach(n=>lightColorNear(hemisphereRGB(light,n),[.5,.3,.1]));
 }
 assert.equal(scene.lights.length,1);assert.equal(scene.lights[0],light);
 lightColorNear(light.diffuse,[1,.6,.2]);
}));

test('Lighting transfer: directional aiming is invariant under translated control points and mesh positions',()=>withScene(scene=>{
 const light=new DirectionalLight('sun',new Vector3(0,-1,0),scene);
 const material=new StandardMaterial('neutral',scene);
 const meshes=[-2,2].map(x=>{const m=MeshBuilder.CreateBox('module',{size:1},scene);m.position.set(x,.5,0);m.material=material;return m;});
 const geometries=meshes.map(m=>m.geometry);
 const aim=(from,to)=>light.direction.copyFrom(to.subtract(from).normalize());
 const a=new Vector3(3,4,0),b=Vector3.Zero();
 const normals=[new Vector3(1,0,0),Vector3.Up(),new Vector3(0,0,1),new Vector3(-1,0,0)];
 const verify=expected=>meshes.forEach((mesh,i)=>{
  const world=mesh.computeWorldMatrix(true);
  normals.forEach((n,j)=>near(directFacing(Vector3.TransformNormal(n,world),light.direction),expected[j]));
  assert.equal(mesh.geometry,geometries[i]);assert.equal(mesh.material,material);
 });
 aim(a,b);cameraPoint(light.direction,[-.6,-.8,0]);verify([.6,.8,0,0]);
 const delta=new Vector3(2,-3,4);
 aim(a.add(delta),b.add(delta));cameraPoint(light.direction,[-.6,-.8,0]);
 meshes[1].position.z=4;light.position.set(-10,8,3);verify([.6,.8,0,0]);
 aim(a,new Vector3(6,0,0));cameraPoint(light.direction,[.6,-.8,0]);verify([0,.8,0,.6]);
 assert.equal(scene.lights[0],light);cameraPoint(a,[3,4,0]);cameraPoint(b,[0,0,0]);
}));

test('Lighting transfer: point source orientation, range and intensity are independent at top-face points',()=>withScene(scene=>{
 const lamp=new PointLight('lamp',new Vector3(0,4,0),scene);
 const material=new StandardMaterial('neutral',scene);
 const cubes=[0,4].map(x=>{const m=MeshBuilder.CreateBox('module',{size:1},scene);m.position.set(x,.5,0);m.material=material;return m;});
 const geometry=cubes.map(m=>m.geometry),normal=Vector3.Up();
 const points=cubes.map(m=>Vector3.TransformCoordinates(new Vector3(0,.5,0),m.computeWorldMatrix(true)));
 for(const [x,range,intensity,distances,facing,attenuation,totals] of [
  [0,6,1,[3,5],[1,.6],[.5,1/6],[.5,.1]],
  [4,6,1,[5,3],[.6,1],[1/6,.5],[.1,.5]],
  [4,4,1,[5,3],[.6,1],[0,.25],[0,.25]],
  [4,4,2,[5,3],[.6,1],[0,.25],[0,.5]],
 ]){
  lamp.position.x=x;lamp.range=range;lamp.intensity=intensity;
  points.forEach((p,i)=>{
   const f=localFactors(lamp,p,normal);
   near(f.distance,distances[i]);near(f.facing,facing[i]);near(f.attenuation,attenuation[i]);
   near(lamp.intensity*f.facing*f.attenuation,totals[i]);
   assert.equal(cubes[i].geometry,geometry[i]);assert.equal(cubes[i].material,material);
  });
  assert.equal(scene.lights[0],lamp);assert.equal(scene.lights.length,1);
 }
 near(localFactors(lamp,points[1],normal.negate()).facing,0);
}));

test('Lighting transfer: inverse spot angle, range sphere and exponent distinguish three floor points',()=>withScene(scene=>{
 const light=new SpotLight('accent',new Vector3(0,4,0),new Vector3(0,-1,0),2*Math.atan(.5),2,scene);
 light.intensity=1;
 const floor=MeshBuilder.CreateGround('floor',{width:10,height:10},scene);
 const geometry=floor.geometry,normal=Vector3.Up(),points=[0,1.5,2.5].map(x=>new Vector3(x,0,0));
 near(light.angle*180/Math.PI,53.13010235415598);
 for(const [range,exponent,expected] of [[10,2,[.6,.47020640225231314,0]],[4.2,2,[.04761904761904767,0,0]],[10,8,[.6,.3168545002198629,0]]]){
  light.range=range;light.exponent=exponent;
  const results=points.map(p=>spotFactors(light,p,normal));
  assert.deepEqual(results.map(f=>f.inside),[true,true,false]);
  results.forEach((f,i)=>near(f.total,expected[i]));
  near(results[0].angular,1);near(results[1].distance,Math.sqrt(18.25));
  near(results[1].angular,(4/Math.sqrt(18.25))**exponent);
  assert.ok(results[2].distance<10);
  near(4*Math.tan(light.angle/2),2);
  if(range===4.2)near(Math.sqrt(light.range**2-16),1.28062484748657);
  assert.equal(floor.geometry,geometry);assert.equal(scene.lights[0],light);
  cameraPoint(light.position,[0,4,0]);cameraPoint(light.direction,[0,-1,0]);
 }
}));

test('Lighting transfer: RGB products preserve material values and enabled state across intensity changes',()=>withScene(scene=>{
 const light=new DirectionalLight('key',new Vector3(0,-1,0),scene);
 const materials=[[.8,.5,.25],[.2,.6,1]].map((rgb,i)=>{const m=new StandardMaterial('material-'+i,scene);m.diffuseColor=new Color3(...rgb);return m;});
 const colors=materials.map(m=>m.diffuseColor.clone());
 const steps=[
  [[1,1,1],.5,true,[[.4,.25,.125],[.1,.3,.5]]],
  [[1,.4,.2],.5,true,[[.4,.1,.025],[.1,.12,.1]]],
  [[1,.4,.2],2,true,[[1.6,.4,.1],[.4,.48,.4]]],
  [[1,.4,.2],2,false,[[0,0,0],[0,0,0]]],
  [[1,1,1],2,false,[[0,0,0],[0,0,0]]],
  [[1,1,1],.5,true,[[.4,.25,.125],[.1,.3,.5]]],
 ];
 for(const [rgb,intensity,enabled,expected] of steps){
  light.setEnabled(enabled);light.diffuse=new Color3(...rgb);light.intensity=intensity;
  assert.equal(light.isEnabled(),enabled);
  materials.forEach((m,i)=>{
   const factor=light.isEnabled()?light.intensity*directFacing(Vector3.Up(),light.direction):0;
   lightColorNear(m.diffuseColor.multiply(light.diffuse).scale(factor),expected[i]);
   lightColorNear(m.diffuseColor,colors[i].asArray());
  });
  assert.equal(scene.lights[0],light);
 }
 lightColorNear(Color3.FromHexString('#ff8040'),[1,128/255,64/255]);
 light.intensity=0;assert.equal(light.isEnabled(),true);
}));

test('Lighting transfer: explicit three-light modes preserve identities and isolate the local entrance accent',()=>withScene(scene=>{
 const key=new DirectionalLight('key',new Vector3(0,-1,0),scene);key.intensity=.6;
 const fill=new HemisphericLight('fill',Vector3.Up(),scene);fill.diffuse=new Color3(.4,.6,1);fill.groundColor=new Color3(.1,.1,.1);fill.intensity=.2;
 const accent=new SpotLight('accent',new Vector3(0,4,0),new Vector3(0,-1,0),Math.PI/3,2,scene);accent.range=8;accent.intensity=.8;
 const lights=[key,fill,accent],mat=new StandardMaterial('neutral',scene);mat.diffuseColor=new Color3(.5,.5,.5);
 const plates=[0,4].map(x=>{const m=MeshBuilder.CreateGround('plate',{width:1,height:1},scene);m.position.x=x;m.material=mat;return m;});
 const geometry=plates.map(m=>m.geometry),normal=Vector3.Up();
 const apply=mode=>{key.setEnabled(mode!=='off');fill.setEnabled(mode==='key-fill'||mode==='all');accent.setEnabled(mode==='all');};
 const contribution=p=>{
  const e=key.diffuse.scale(key.isEnabled()?key.intensity*directFacing(normal,key.direction):0);
  e.addInPlace(hemisphereRGB(fill,normal));
  e.addInPlace(accent.diffuse.scale(spotFactors(accent,p,normal).total));
  return mat.diffuseColor.multiply(e);
 };
 const both=[.34,.36,.4],all=[.54,.56,.6];
 for(const [mode,count,p,q] of [
  ['off',0,[0,0,0],[0,0,0]],['key',1,[.3,.3,.3],[.3,.3,.3]],['key-fill',2,both,both],
  ['all',3,all,both],['all',3,all,both],['key-fill',2,both,both],
 ]){
  apply(mode);assert.equal(scene.lights.length,3);assert.equal(lights.filter(l=>l.isEnabled()).length,count);
  lights.forEach((l,i)=>assert.equal(scene.lights[i],l));
  lightColorNear(contribution(plates[0].position),p);lightColorNear(contribution(plates[1].position),q);
  const local=spotFactors(accent,plates[1].position,normal);assert.ok(local.distance<accent.range);assert.equal(local.inside,false);
  plates.forEach((m,i)=>{assert.equal(m.geometry,geometry[i]);assert.equal(m.material,mat);});
 }
 near(mat.maxSimultaneousLights,4);
}));

test('Practice transfer: relay framing adapts to aspect without changing geometry or lights',()=>withScene(scene=>{
 const parts=[
  ['base',[0,.2,0],[6,.4,4]],['body',[0,1.4,0],[2.4,2,2.4]],['roof',[0,2.55,0],[2.8,.3,2.8]],
  ['door',[0,1.075,-1.23],[.7,1.35,.12]],['left',[-.8,1.75,-1.23],[.42,.42,.08]],['right',[.8,1.75,-1.23],[.42,.42,.08]],
 ].map(([name,center,size])=>{const m=MeshBuilder.CreateBox(name,{width:size[0],height:size[1],depth:size[2]},scene);m.position.set(...center);return m;});
 const mast=MeshBuilder.CreateCylinder('mast',{height:2.5,diameter:.6,tessellation:16},scene);mast.position.set(1.75,1.65,0);
 const beacon=MeshBuilder.CreateSphere('beacon',{diameter:.4,segments:16},scene);beacon.position.set(1.75,3.1,0);parts.push(mast,beacon);
 const material=new StandardMaterial('surface',scene);parts.forEach(m=>m.material=material);
 const camera=new ArcRotateCamera('overview',-Math.PI/2,Math.PI/2,12,new Vector3(0,1.2,0),scene);
 camera.fovMode=Camera.FOVMODE_VERTICAL_FIXED;camera.fov=.8;camera.minZ=.1;camera.maxZ=100;
 const key=new DirectionalLight('key',new Vector3(0,-1,0),scene),fill=new HemisphericLight('fill',Vector3.Up(),scene);
 key.intensity=1;fill.intensity=.35;fill.diffuse=new Color3(.65,.8,1);fill.groundColor=new Color3(.12,.16,.22);
 const refs=parts.map(m=>[m.geometry,m.position.asArray(),m.material]),counts=[scene.meshes.length,scene.materials.length,scene.lights.length,scene.cameras.length];
 const t=Math.tan(.4);near(2+3/(.9*1.5*t),7.256049822309134);near(2+3/(.9*.6*t),15.140124555772836);
 const fit=(m,a,margin)=>{const view=camera.getViewMatrix(true);m.computeWorldMatrix(true);return m.getBoundingInfo().boundingBox.vectorsWorld.every(v=>{const p=Vector3.TransformCoordinates(v,view);return p.z>=camera.minZ&&p.z<=camera.maxZ&&Math.abs(p.x)<=margin*a*p.z*t&&Math.abs(p.y)<=margin*p.z*t;});};
 for(const [a,r,expected] of [[1.5,12,true],[.6,12,false],[1.5,8,true],[.6,16,true],[1.5,8,true],[.6,16,true]]){
  camera.radius=r;assert.equal(parts.every(m=>fit(m,a,.9)),expected);
  if(!expected)assert.equal(fit(parts[0],a,1),false);
  for(const [az,positive,negative] of [[-45,.5,0],[45,0,.5]]){
   const angle=az*Math.PI/180;key.direction.set(Math.sin(angle),-1,Math.cos(angle)).normalize();
   const factor=n=>Math.max(0,Vector3.Dot(n,key.direction.negate()));
   near(factor(new Vector3(1,0,0)),positive);near(factor(new Vector3(-1,0,0)),negative);
   near(factor(new Vector3(0,0,-1)),.5);near(factor(Vector3.Up()),Math.SQRT1_2);
   Color3.Lerp(fill.groundColor,fill.diffuse,.5).scale(fill.intensity).asArray().forEach((v,j)=>near(v,[.13475,.168,.2135][j]));
   parts.forEach((m,j)=>{assert.equal(m.geometry,refs[j][0]);assert.deepEqual(m.position.asArray(),refs[j][1]);assert.equal(m.material,refs[j][2]);});
   assert.deepEqual([scene.meshes.length,scene.materials.length,scene.lights.length,scene.cameras.length],counts);
  }
 }
}));

test('Practice transfer: equal projected height does not uniquely determine size and depth',()=>withScene(scene=>{
 const camera=new UniversalCamera('observer',Vector3.Zero(),scene);camera.setTarget(new Vector3(0,0,1));camera.fov=.8;camera.fovMode=Camera.FOVMODE_VERTICAL_FIXED;camera.minZ=.1;camera.maxZ=100;
 const a=MeshBuilder.CreatePlane('a',{width:1,height:2},scene),b=MeshBuilder.CreatePlane('b',{width:1,height:3},scene);
 a.position.z=10;b.position.z=15;a.material=new StandardMaterial('a',scene);b.material=new StandardMaterial('b',scene);
 const view=camera.getViewMatrix(true),proj=camera.getProjectionMatrix(true);
 const fraction=(m,h)=>{const world=m.computeWorldMatrix(true);const project=y=>Vector3.TransformCoordinates(Vector3.TransformCoordinates(Vector3.TransformCoordinates(new Vector3(0,y,0),world),view),proj).y;return Math.abs(project(h/2)-project(-h/2))/2;};
 near(fraction(a,2),.23652224200391106);near(fraction(b,3),.23652224200391106);
 const geo=b.geometry;b.scaling.y=2/3;near(fraction(b,3),.15768149466927403);assert.equal(b.geometry,geo);
 const light=new DirectionalLight('key',new Vector3(0,-1,0),scene);light.diffuse=Color3.White();
 a.material.diffuseColor=new Color3(.3,.4,.5);b.material.diffuseColor=new Color3(.6,.8,1);
 light.intensity=1;const first=a.material.diffuseColor.multiply(light.diffuse).scale(light.intensity);
 light.intensity=.5;const second=b.material.diffuseColor.multiply(light.diffuse).scale(light.intensity);
 first.asArray().forEach((v,j)=>near(v,second.asArray()[j]));assert.notEqual(a.material,b.material);
}));
