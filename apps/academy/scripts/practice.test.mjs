import test from 'node:test';
import assert from 'node:assert/strict';
import {reference,defaults,geometry,criteria,code} from '../../../courses/babylon/laboratories/practice/practiceModel.ts';
test('reference satisfies each mode',()=>{for(const m of ['composition','architecture','presentation','reproduce'])assert.ok(criteria(m,reference).every(c=>c.pass));});
test('all starting exercises require a correction',()=>{for(const m of ['composition','architecture','presentation','reproduce'])assert.ok(criteria(m,defaults(m)).some(c=>!c.pass));});
test('tower rests on platform and beacon on tower',()=>{const p=reference,g=geometry(p);assert.ok(Math.abs(g.towerY-p.towerHeight/2-g.baseTop)<1e-9);assert.ok(Math.abs(g.beaconY-.2-g.towerTop)<1e-9);});
test('overhang and collision are detected independently',()=>{assert.equal(criteria('composition',{...reference,towerX:3}).find(c=>c.id==='support').pass,false);assert.equal(criteria('composition',{...reference,towerX:0}).find(c=>c.id==='separation').pass,false);});
test('reproduction distinguishes left and right even if spacing passes',()=>{const p={...reference,towerX:-reference.towerX};assert.ok(criteria('composition',p).every(c=>c.pass));assert.equal(criteria('reproduce',p).find(c=>c.id==='side').pass,false);});
test('roof contact is checked with numeric tolerance',()=>assert.equal(criteria('architecture',reference).find(c=>c.id==='roof-contact').pass,true));
test('generated code expresses exact camera and mast settings',()=>{assert.match(code(reference),/camera.alpha = -60/);assert.match(code(reference),/tower.position.set\(1.75, 1.65, 0\)/);});

test('roof clearance is stricter than body clearance in architecture',()=>{const p={...reference,towerX:1.7};assert.ok(criteria('composition',p).every(c=>c.pass));assert.equal(criteria('architecture',p).find(c=>c.id==='roof-clearance').pass,false);assert.equal(criteria('architecture',reference).find(c=>c.id==='roof-clearance').pass,true);});
test('square roof changes both horizontal scale axes',()=>assert.match(code(reference),/roof.scaling.x = roof.scaling.z = 2.8 \/ 2.8/));

import {relayDimensions,relayFootprints,relayView} from '../../../courses/babylon/laboratories/practice/practiceModel.ts';
test('plan and clearance derive from the same footprint dimensions',()=>{
 for(const x of [-3,-1.75,0,1.75,3])for(const baseWidth of [4,6,8]){
  const p={...reference,towerX:x,baseWidth};
  const [base,body,roof,tower]=relayFootprints(p),g=geometry(p);
  assert.equal(base.width,baseWidth);assert.equal(tower.x,x);
  assert.ok(Math.abs(g.edgeClearance-(base.width/2-Math.abs(tower.x)-tower.width/2))<1e-10);
  assert.ok(Math.abs(g.towerClearance-(Math.abs(tower.x)-body.width/2-tower.width/2))<1e-10);
  assert.ok(Math.abs(g.roofClearance-(Math.abs(tower.x)-roof.width/2-tower.width/2))<1e-10);
 }
 assert.equal(relayDimensions.tower.diameter,.6);
});


test('composition and architecture have distinct inclusive mast clearance intervals',()=>{
 for(const sign of [-1,1]){
  for(const x of [1.7,1.75,2,2.7])assert.ok(criteria('composition',{...reference,towerX:sign*x}).every(c=>c.pass));
  for(const x of [1.75,2,2.7])assert.ok(criteria('architecture',{...reference,towerX:sign*x}).every(c=>c.pass));
  assert.equal(criteria('composition',{...reference,towerX:sign*1.69}).find(c=>c.id==='separation').pass,false);
  assert.equal(criteria('composition',{...reference,towerX:sign*2.71}).find(c=>c.id==='support').pass,false);
  assert.equal(criteria('architecture',{...reference,towerX:sign*1.7}).find(c=>c.id==='roof-clearance').pass,false);
 }
});
test('changing mast height preserves support and beacon contact after recalculation',()=>{
 const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
 const before=geometry(reference),after=geometry({...reference,towerHeight:3});
 close(before.towerY,1.65);close(before.beaconY,3.1);
 close(after.towerY,1.9);close(after.towerTop,3.4);close(after.beaconY,3.6);
 close(after.towerY-1.5,after.baseTop);close(after.beaconY-.2,after.towerTop);
 close(after.towerClearance,before.towerClearance);close(after.edgeClearance,before.edgeClearance);
});
test('practice modes expose only their intended assessment contracts',()=>{
 const expected={composition:4,architecture:7,presentation:4,reproduce:14};
 for(const [mode,count] of Object.entries(expected)){
  const checks=criteria(mode,reference);
  assert.equal(checks.length,count);assert.equal(new Set(checks.map(c=>c.id)).size,count);
 }
 const p={...reference,key:0,fill:0};
 assert.ok(criteria('composition',p).every(c=>c.pass));
 assert.ok(criteria('architecture',p).every(c=>c.pass));
 assert.equal(criteria('presentation',p).find(c=>c.id==='light').pass,false);
});
test('reproduction separates geometry, camera and appearance corrections',()=>{
 let p=defaults('reproduce');
 const count=()=>criteria('reproduce',p).filter(c=>c.pass).length;
 assert.equal(count(),2);
 p={...p,baseWidth:6,towerHeight:2.5,towerX:1.75,roofWidth:2.8,roofY:2.55};
 assert.equal(count(),8);
 p={...p,alpha:-60,beta:55,radius:12};
 assert.equal(count(),10);
 p={...p,key:1,fill:.35,azimuth:-45,bodyColor:'#527f96',beacon:true};
 assert.equal(count(),14);
});

test('practice view fixes vertical FOV and target before orbital parameters',()=>{
 assert.deepEqual(relayView.target,[0,1.2,0]);assert.equal(relayView.fov,.8);
 for(const mode of ['composition','architecture','presentation','reproduce']){
  const fragment=code(defaults(mode));
  assert.ok(fragment.includes('camera.setTarget(new Vector3(0, 1.2, 0));'));
  assert.ok(fragment.includes('camera.fovMode = Camera.FOVMODE_VERTICAL_FIXED;'));
  assert.ok(fragment.includes('camera.fov = 0.8;'));
  assert.ok(fragment.indexOf('camera.setTarget(')<fragment.indexOf('camera.alpha ='));
 }
});
test('practice: hundredth-unit sweep distinguishes composition and architecture intervals',()=>{
 for(let step=-300;step<=300;step++){
  const p={...reference,towerX:step/100};
  assert.equal(criteria('composition',p).every(c=>c.pass),Math.abs(step)>=170&&Math.abs(step)<=270);
  assert.equal(criteria('architecture',p).every(c=>c.pass),Math.abs(step)>=175&&Math.abs(step)<=270);
 }
});

test('reproduction geometry regression isolates roof clearance at the composition boundary',()=>{
 const p={...reference,towerX:1.7};
 const failing=criteria('architecture',p).filter(c=>!c.pass).map(c=>c.id);
 assert.deepEqual(failing,['roof-clearance']);
 assert.ok(criteria('composition',p).every(c=>c.pass));
 assert.ok(criteria('architecture',{...p,towerX:1.75}).every(c=>c.pass));
});
