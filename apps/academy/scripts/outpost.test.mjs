import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,layout,lighting,views,restingCenter,gap,code,rubric,evaluate,decodeRubricDraft,reportFor} from '../src/generated/reference/lunar-outpost/outpostModel.ts';
test('modules are separated by one unit',()=>assert.equal(gap(layout.habitat.x,layout.habitat.width,layout.lab.x,layout.lab.width),1));
test('resting centers preserve contacts',()=>assert.ok(Math.abs(restingCenter(.4,2.6)-1.3-.4)<1e-9));
test('day and night use different primary and entrance light',()=>{assert.ok(lighting.day.key>lighting.night.key);assert.ok(lighting.night.entrance>lighting.day.entrance);});
test('all views fit orbit limits',()=>{for(const v of Object.values(views))assert.ok(v.beta>0&&v.beta<90&&v.radius>=12&&v.radius<=45);});
test('rubric weights total 100',()=>assert.equal(rubric.reduce((n,c)=>n+c.points,0),100));
test('empty rubric does not pass',()=>assert.equal(evaluate({}).pass,false));
test('all full ratings pass',()=>assert.deepEqual(evaluate(Object.fromEntries(rubric.map(c=>[c.id,2]))),{score:100,missing:[],pass:true}));
test('critical gap cannot be offset by other points',()=>{const r=Object.fromEntries(rubric.map(c=>[c.id,2]));r.transforms=1;assert.ok(evaluate(r).score>=80);assert.equal(evaluate(r).pass,false);});
test('preset code includes door, night and wireframe',()=>{const c=code({...defaults(),lighting:'night',doorOpen:true,wireframe:true});assert.match(c,/entrance.intensity = 2/);assert.match(c,/door.rotation.y = Math.PI \/ 2/);assert.match(c,/material.wireframe = true/);});

test('rubric drafts round-trip and reject invalid ratings',()=>{const draft={ratings:{geometry:2,camera:1,material:99,unknown:2},evidence:'build log'};assert.deepEqual(decodeRubricDraft(JSON.stringify(draft)),{ratings:{geometry:2,camera:1},evidence:'build log'});assert.deepEqual(decodeRubricDraft('{bad'),{ratings:{},evidence:''});});
test('rubric report records evidence and numerical score',()=>{const report=reportFor({ratings:{geometry:2},evidence:'proof'});assert.match(report,/Баллы: 20\/100/);assert.match(report,/Доказательства: proof/);});
test('solar panel lies on platform and is separated from habitat footprint',()=>{assert.ok(Math.abs(layout.solar.x)+layout.solar.width/2<=layout.platform.width/2);assert.ok(Math.abs(layout.solar.z)+layout.solar.depth/2<=layout.platform.depth/2);assert.ok(gap(layout.solar.z,layout.solar.depth,layout.habitat.z,layout.habitat.depth)>0);});

import {outpostFootprints,outpostPlanPoint} from '../src/generated/reference/lunar-outpost/outpostModel.ts';
test('capstone footprint plan preserves platform bounds and connecting gap',()=>{
 const footprints=outpostFootprints(),platform=footprints.find(x=>x.id==='platform');
 for(const item of footprints){
  assert.ok(Math.abs(item.x)+item.width/2<=platform.width/2);
  assert.ok(Math.abs(item.z)+item.depth/2<=platform.depth/2);
 }
 const connection=footprints.find(x=>x.id==='connection');
 assert.equal(connection.x,-.5);assert.equal(connection.width,1);
});
test('critical criteria alone total the self-assessment threshold',()=>{
 const ratings=Object.fromEntries(rubric.filter(c=>c.critical).map(c=>[c.id,2]));
 assert.deepEqual(evaluate(ratings),{score:80,missing:[],pass:true});
 assert.match(reportFor({ratings,evidence:''}),/Результат самооценки: порог достигнут/);
});


test('capstone: rubric threshold is exactly the critical gate for every valid rating combination',()=>{
 const ids=rubric.map(c=>c.id);
 for(let n=0;n<3**ids.length;n++){
  let digits=n;const ratings={};
  for(const id of ids){ratings[id]=digits%3;digits=Math.floor(digits/3);}
  const actual=evaluate(ratings);
  const score=rubric.reduce((sum,c)=>sum+c.points*ratings[c.id]/2,0);
  const missing=rubric.filter(c=>c.critical&&ratings[c.id]!==2).map(c=>c.id);
  assert.deepEqual(actual,{score,missing,pass:missing.length===0&&score>=80});
 }
});
test('capstone: documented support heights and full connector width are consistent',()=>{
 const top=layout.platform.height;
 const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
 close(restingCenter(top,layout.habitat.height),1.7);
 close(restingCenter(top,layout.mast.height),2.4);
 close(top+layout.mast.height+.25,4.65);
 close(restingCenter(top,.65),.725);
 close(restingCenter(top,.65)-.325,top);
 const bridge=outpostFootprints().find(x=>x.id==='connection');
 close(bridge.x-bridge.width/2,layout.habitat.x+layout.habitat.width/2);
 close(bridge.x+bridge.width/2,layout.lab.x-layout.lab.width/2);
});
test('capstone: generated state fragments reflect all 48 independent settings combinations',()=>{
 for(const view of Object.keys(views))for(const mode of Object.keys(lighting))
 for(const doorOpen of [false,true])for(const beacon of [false,true])for(const wireframe of [false,true]){
  const p={view,lighting:mode,doorOpen,beacon,wireframe},c=code(p),v=views[view],l=lighting[mode];
  for(const line of [
   'camera.alpha = '+v.alpha+' * Math.PI / 180;',
   'camera.beta = '+v.beta+' * Math.PI / 180;',
   'camera.radius = '+v.radius+';',
   'sun.intensity = '+l.key+';',
   'fill.intensity = '+l.fill+';',
   'entrance.intensity = '+l.entrance+';',
   'door.rotation.y = '+(doorOpen?'Math.PI / 2':'0')+';',
   'beacon.setEnabled('+beacon+');',
   'material.wireframe = '+wireframe+';',
   'material.emissiveColor.set('+(wireframe?'0.38, 0.48, 0.58':'0, 0, 0')+');',
  ])assert.ok(c.split('\n').some(x=>x.trim()===line),line);
 }
});


import {NullEngine,Vector3} from '@babylonjs/core';
import {createOutpost} from '../src/generated/reference/lunar-outpost/outpostWorld.ts';

function withOutpost(run){
 const engine=new NullEngine();let world;
 try{world=createOutpost(engine);return run(world);}
 finally{try{world?.scene.dispose();}finally{engine.dispose();}}
}
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-5,`${actual} != ${expected}`);
const point=(actual,expected)=>actual.asArray().forEach((value,i)=>close(value,expected[i]));
function meshNamed(scene,name){const mesh=scene.getMeshByName(name);assert.ok(mesh,'Missing '+name);return mesh;}
function bounds(mesh){mesh.computeWorldMatrix(true);return mesh.getBoundingInfo().boundingBox;}

test('canonical outpost: full geometry fits the platform and support contacts hold',()=>withOutpost(({scene})=>{
 const deck=bounds(meshNamed(scene,'platform'));point(deck.minimumWorld,[-9,0,-6]);point(deck.maximumWorld,[9,.4,6]);
 for(const mesh of scene.meshes.filter(m=>m.name!=='terrain')){
  const b=bounds(mesh);
  assert.ok(b.minimumWorld.x>=-9-1e-5&&b.maximumWorld.x<=9+1e-5&&b.minimumWorld.z>=-6-1e-5&&b.maximumWorld.z<=6+1e-5,mesh.name+' exceeds platform');
  assert.ok(b.minimumWorld.y>=-1e-5,mesh.name+' below terrain');
 }
 for(const name of ['habitat-side--1','habitat-side-1','habitat-facade--1','habitat-facade-1','habitat-rear','laboratory','connection','mast','solar-support']){
  close(bounds(meshNamed(scene,name)).minimumWorld.y,.4);
 }
 const left=bounds(meshNamed(scene,'habitat-side-1')),right=bounds(meshNamed(scene,'laboratory')),bridge=bounds(meshNamed(scene,'connection'));
 close(left.maximumWorld.x,-1);close(right.minimumWorld.x,0);close(bridge.minimumWorld.x,left.maximumWorld.x);close(bridge.maximumWorld.x,right.minimumWorld.x);
 close(bounds(meshNamed(scene,'habitat-roof')).minimumWorld.y,3);
 close(bounds(meshNamed(scene,'laboratory-roof')).minimumWorld.y,right.maximumWorld.y);
 close(bounds(meshNamed(scene,'solar-array')).minimumWorld.y,bounds(meshNamed(scene,'solar-support')).maximumWorld.y);
 close(bounds(meshNamed(scene,'beacon')).minimumWorld.y,bounds(meshNamed(scene,'mast')).maximumWorld.y);
 close(bounds(meshNamed(scene,'rover-cabin')).minimumWorld.y,bounds(meshNamed(scene,'rover-body')).maximumWorld.y);
 const wheels=scene.meshes.filter(m=>m.name.startsWith('wheel-'));assert.equal(wheels.length,4);
 for(const wheel of wheels){const b=bounds(wheel);close(b.minimumWorld.y,.4);close(b.maximumWorld.y,1.05);close(wheel.position.y,.725);}
}));

test('canonical outpost: doorway has an opening and the physical hinge is invariant',()=>withOutpost(world=>{
 const {scene}=world,door=meshNamed(scene,'airlock');
 const a=bounds(meshNamed(scene,'habitat-facade--1')),b=bounds(meshNamed(scene,'habitat-facade-1')),lintel=bounds(meshNamed(scene,'habitat-lintel'));
 close(a.maximumWorld.x,-3.45);close(b.minimumWorld.x,-2.55);close(b.minimumWorld.x-a.maximumWorld.x,.9);
 close(lintel.minimumWorld.y,2.2);
 const closed=bounds(door);close(closed.minimumWorld.x,-3.45);close(closed.maximumWorld.x,-2.55);close(closed.minimumWorld.y,.4);close(closed.maximumWorld.y,2.2);
 for(const angle of [0,Math.PI/4,Math.PI/2,0]){
  door.rotation.y=angle;door.computeWorldMatrix(true);
  point(door.getAbsolutePivotPoint(),[-3.45,1.3,-1.6]);
  point(Vector3.TransformCoordinates(new Vector3(-.45,0,0),door.getWorldMatrix()),[-3.45,1.3,-1.6]);
  if(angle===Math.PI/2){
   const open=bounds(door);close(open.maximumWorld.x,-3.37);close(open.minimumWorld.z,-2.5);
   assert.ok(open.maximumWorld.x<-3,'Door must leave the middle of the opening clear');
  }
 }
}));

test('canonical outpost: all 48 settings preserve real mesh, light, material and geometry identities',()=>withOutpost(world=>{
 const {scene}=world,door=meshNamed(scene,'airlock'),beacon=meshNamed(scene,'beacon');
 const camera=scene.activeCamera;assert.ok(camera);
 const meshes=[...scene.meshes],lights=[...scene.lights],materials=[...scene.materials],cameras=[...scene.cameras],geometries=meshes.map(m=>m.geometry);
 const identity=(current,original)=>{assert.equal(current.length,original.length);current.forEach((value,i)=>assert.equal(value,original[i]));};
 for(const view of Object.keys(views))for(const mode of Object.keys(lighting))
 for(const doorOpen of [false,true])for(const enabled of [false,true])for(const wireframe of [false,true]){
  const p={view,lighting:mode,doorOpen,beacon:enabled,wireframe};
  world.update(p);world.resetView();
  const v=views[view],l=lighting[mode];
  close(camera.alpha,v.alpha*Math.PI/180);close(camera.beta,v.beta*Math.PI/180);close(camera.radius,v.radius);
  close(scene.getLightByName('sun').intensity,l.key);close(scene.getLightByName('fill').intensity,l.fill);close(scene.getLightByName('entrance').intensity,l.entrance);
  close(door.rotation.y,doorOpen?Math.PI/2:0);assert.equal(beacon.isEnabled(),enabled);
  for(const name of ['deck','shell','roof','trim','solar','glass','signal'])assert.equal(scene.getMaterialByName(name).wireframe,wireframe);
  for(const name of ['deck','shell','roof','trim','solar','glass'])point(scene.getMaterialByName(name).emissiveColor,wireframe?[.38,.48,.58]:[0,0,0]);
  point(scene.getMaterialByName('signal').emissiveColor,[.95,.42,.055]);
  assert.equal(scene.getMaterialByName('regolith').wireframe,false);
  point(scene.getMaterialByName('regolith').emissiveColor,[0,0,0]);
  identity(scene.meshes,meshes);identity(scene.lights,lights);identity(scene.materials,materials);identity(scene.cameras,cameras);identity(meshes.map(m=>m.geometry),geometries);
 }
 world.update(defaults());camera.alpha=0;camera.inertialAlphaOffset=.25;camera.inertialBetaOffset=.1;camera.inertialRadiusOffset=1;
 world.resetView();close(camera.alpha,views.overview.alpha*Math.PI/180);close(camera.inertialAlphaOffset,0);close(camera.inertialBetaOffset,0);close(camera.inertialRadiusOffset,0);
 close(scene.getMaterialByName('glass').alpha,.6);assert.ok(scene.getMaterialByName('signal').emissiveColor.r>0);
}));

test('rubric export explicitly separates numerical score from technical acceptance',()=>{
 const ratings=Object.fromEntries(rubric.filter(c=>c.critical).map(c=>[c.id,2]));
 assert.equal(evaluate(ratings).score,80);
 assert.match(reportFor({ratings,evidence:''}),/числовой порог не подтверждает завершение проекта/);
});

test('plan projects actual centers and footprints at equal X/Z scale',()=>{
 assert.deepEqual(outpostPlanPoint(0,0),[160,112]);
 assert.deepEqual(outpostPlanPoint(1,0),[174,112]);
 assert.deepEqual(outpostPlanPoint(0,1),[160,98]);
 for(const b of outpostFootprints()){
  const [x,y]=outpostPlanPoint(b.x,b.z);
  assert.ok(x-b.width*7>=0&&x+b.width*7<=320);
  assert.ok(y-b.depth*7>=0&&y+b.depth*7<=236);
 }
});

test('Capstone transfer: full rover envelope includes rotated wheels and facade dimensions',()=>withOutpost(({scene})=>{
 const parts=scene.meshes.filter(m=>m.name.startsWith('wheel-')||m.name.startsWith('rover-'));
 assert.equal(parts.length,6);
 const boxes=parts.map(bounds);
 const min=[0,1,2].map(i=>Math.min(...boxes.map(b=>b.minimumWorld.asArray()[i])));
 const max=[0,1,2].map(i=>Math.max(...boxes.map(b=>b.maximumWorld.asArray()[i])));
 point(new Vector3(...min),[3.975,.4,-4.32]);
 point(new Vector3(...max),[6.025,1.875,-2.68]);
 assert.ok(min[0]>=-9&&max[0]<=9&&min[2]>=-6&&max[2]<=6);
 const left=bounds(meshNamed(scene,'habitat-facade--1')),right=bounds(meshNamed(scene,'habitat-facade-1')),lintel=bounds(meshNamed(scene,'habitat-lintel'));
 close(left.maximumWorld.x-left.minimumWorld.x,1.55);
 close(right.maximumWorld.x-right.minimumWorld.x,1.55);
 close(lintel.maximumWorld.y-lintel.minimumWorld.y,.8);
 close(lintel.minimumWorld.y,2.2);close(lintel.centerWorld.y,2.6);
}));

test('Capstone transfer: local mast height change retains support, dependent parts and resource identities',()=>withOutpost(world=>{
 const {scene}=world,mast=meshNamed(scene,'mast'),beacon=meshNamed(scene,'beacon'),antenna=meshNamed(scene,'antenna');
 const initialHeight=layout.mast.height,base=layout.platform.height;
 const initialAntennaOffset=antenna.position.y-(base+initialHeight);
 close(initialAntennaOffset,-.65);
 const meshes=[...scene.meshes],materials=[...scene.materials],lights=[...scene.lights],cameras=[...scene.cameras];
 const geometry=meshes.map(m=>m.geometry),assigned=meshes.map(m=>m.material),positions=meshes.map(m=>m.position.asArray());
 const modified=new Set([mast,beacon,antenna]);
 const same=(actual,expected)=>{assert.equal(actual.length,expected.length);actual.forEach((v,i)=>assert.equal(v,expected[i]));};
 const apply=height=>{mast.scaling.y=height/initialHeight;mast.position.y=base+height/2;beacon.position.y=base+height+.25;antenna.position.y=base+height+initialAntennaOffset;};
 for(const [height,center,top,beaconY,scale] of [[4.8,2.8,5.2,5.45,1.2],[4.8,2.8,5.2,5.45,1.2],[4,2.4,4.4,4.65,1],[4.8,2.8,5.2,5.45,1.2],[4,2.4,4.4,4.65,1]]){
  apply(height);close(mast.scaling.y,scale);close(mast.position.y,center);
  close(bounds(mast).minimumWorld.y,.4);close(bounds(mast).maximumWorld.y,top);
  close(beacon.position.y,beaconY);close(bounds(beacon).minimumWorld.y,top);
  close(antenna.position.y,top-.65);
  for(const m of modified){close(m.position.x,6);close(m.position.z,3);}
  same(scene.meshes,meshes);same(scene.materials,materials);same(scene.lights,lights);same(scene.cameras,cameras);
  meshes.forEach((m,i)=>{assert.equal(m.geometry,geometry[i]);assert.equal(m.material,assigned[i]);if(!modified.has(m))assert.deepEqual(m.position.asArray(),positions[i]);});
  assert.equal(world.auditSnapshot().identities,true);
 }
}));

test('Capstone transfer: spot direction and range are separately verified with positive and negative controls',()=>withOutpost(({scene})=>{
 const spot=scene.getLightByName('entrance');assert.ok(spot);
 const target=new Vector3(-3,.4,-3.7),offset=target.subtract(spot.position),distance=offset.length(),direction=offset.normalize();
 close(distance,3.9446165846632035);point(direction,[0,-.8619342151577696,-.5070201265633939]);
 const original={direction:spot.direction.clone(),angle:spot.angle,range:spot.range};
 const inside=()=>Vector3.Dot(spot.direction.normalizeToNew(),direction)>=Math.cos(spot.angle/2)&&distance<spot.range;
 assert.ok(inside(),'canonical direction reaches approach point');
 spot.direction.copyFrom(direction);spot.angle=Math.PI/3;spot.range=8;assert.ok(inside());
 spot.direction.copyFrom(direction.negate());assert.equal(inside(),false);
 spot.direction.copyFrom(direction);spot.range=3;assert.equal(inside(),false);
 spot.direction.copyFrom(original.direction);spot.angle=original.angle;spot.range=original.range;assert.ok(inside());
}));

test('Capstone transfer: accumulating door angle is detected even with an invariant hinge; updates retain manual camera pose',()=>withOutpost(world=>{
 const {scene}=world,door=meshNamed(scene,'airlock'),camera=scene.activeCamera,beacon=meshNamed(scene,'beacon');
 const hinge=new Vector3(-.45,0,0),edge=new Vector3(.45,0,0),expectedHinge=[-3.45,1.3,-1.6];
 const read=v=>Vector3.TransformCoordinates(v,door.computeWorldMatrix(true));
 const geometry=door.geometry,material=door.material,meshes=[...scene.meshes];
 const refs=()=>{assert.equal(door.geometry,geometry);assert.equal(door.material,material);assert.equal(scene.meshes.length,meshes.length);scene.meshes.forEach((m,i)=>assert.equal(m,meshes[i]));assert.ok(world.auditSnapshot().identities);};
 // Deliberate negative control in the disposable scene, not a production change.
 door.rotation.y=0;
 for(const [angle,expected] of [[Math.PI/2,[-3.45,1.3,-2.5]],[Math.PI,[-4.35,1.3,-1.6]]]){
  door.rotation.y+=Math.PI/2;close(door.rotation.y,angle);point(read(hinge),expectedHinge);point(read(edge),expected);refs();
 }
 world.update(defaults());camera.alpha=-.9;camera.beta=.85;camera.radius=26;
 const pose=[camera.alpha,camera.beta,camera.radius];
 let settings={...defaults()};
 for(const [patch,angle,expected] of [[{lighting:'night'},0,[-2.55,1.3,-1.6]],[{doorOpen:true},Math.PI/2,[-3.45,1.3,-2.5]],[{doorOpen:true},Math.PI/2,[-3.45,1.3,-2.5]],[{beacon:false},Math.PI/2,[-3.45,1.3,-2.5]],[{wireframe:true},Math.PI/2,[-3.45,1.3,-2.5]],[{lighting:'day'},Math.PI/2,[-3.45,1.3,-2.5]],[{doorOpen:false},0,[-2.55,1.3,-1.6]],[{doorOpen:false},0,[-2.55,1.3,-1.6]]]){
  settings={...settings,...patch};world.update(settings);
  close(door.rotation.y,angle);point(read(hinge),expectedHinge);point(read(edge),expected);refs();
  [camera.alpha,camera.beta,camera.radius].forEach((v,i)=>close(v,pose[i]));
  assert.equal(beacon.isEnabled(),settings.beacon);
  assert.equal(material.wireframe,settings.wireframe);
  close(scene.getLightByName('sun').intensity,lighting[settings.lighting].key);
 }
 camera.inertialAlphaOffset=.25;camera.inertialPanningX=.2;
 world.resetView();
 close(camera.alpha,views.overview.alpha*Math.PI/180);close(camera.inertialAlphaOffset,0);close(camera.inertialPanningX,0);
 assert.equal(beacon.isEnabled(),false);assert.equal(material.wireframe,true);close(door.rotation.y,0);refs();
}));
