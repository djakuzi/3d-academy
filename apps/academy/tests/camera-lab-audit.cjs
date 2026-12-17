// Real camera properties sampled only after completed render frames.
// Expected projection arithmetic is independent of the lesson's model.
const assert=require('node:assert/strict');
const resource=require('./lab-resource-audit.cjs');
const {setSlider,capture,resizeAndRestore}=require('./geometry-transform-lab-audit.cjs');
const near=(a,b,eps=1e-5)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<eps,a+' != '+b);
const vec=(a,b,eps)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>near(v,b[i],eps));};
const changed=(a,b,eps=.01)=>a.some((n,i)=>Math.abs(n-b[i])>eps);
async function latest(page,id){
 return (await resource.events(page)).filter(e=>e.id===id&&e.phase==='frame-sampled').at(-1);
}
async function waitFrame(args,check=()=>true){
 const {canvas,id,positionCanvas}=args,page=canvas.page();
 await positionCanvas(canvas);
 const previous=(await latest(page,id))?.frames??0,deadline=Date.now()+30000;
 let frame;
 while(Date.now()<deadline){
  frame=await latest(page,id);
  if(frame?.frames>previous&&check(frame))return frame;
  await page.waitForTimeout(100);
 }
 assert.fail('No matching completed camera frame: '+JSON.stringify(frame));
}
function validateProjection(frame,expected,initial){
 const {snapshot:s,buffer}=frame,{projection,distance,target,fov,span,nearZ,farZ}=expected;
 const length=Math.hypot(distance,target),direction=[target/length,0,distance/length];
 assert.equal(frame.loops,1);assert.equal(s.identities,true);assert.equal(s.active,'observer');
 assert.equal(s.cameraCount,1);assert.equal(s.meshCount,3);assert.equal(s.input,false);
 assert.equal(s.projection,projection);assert.equal(s.verticalFov,true);vec(s.position,[0,1,-distance]);vec(s.forward,direction);
 near(s.fov,fov*Math.PI/180);near(s.near,nearZ);near(s.far,farZ);
 assert.equal(s.matrix.length,16);assert.ok(s.matrix.every(Number.isFinite));
 if(projection==='orthographic'){
  const half=span/2,aspect=buffer[0]/buffer[1];vec(s.ortho,[-half*aspect,half*aspect,-half,half]);
  near(s.matrix[0],2/(span*aspect));near(s.matrix[5],2/span);
 }else{
  const cot=1/Math.tan(fov*Math.PI/360);
  near(s.matrix[5],cot);near(s.matrix[0],cot/(buffer[0]/buffer[1]));
 }
 for(const [name,x,z] of [['near',-1.6,0],['far',1.6,4]]){
  const o=s.objects.find(o=>o.name===name),original=initial.snapshot.objects.find(o=>o.name===name);
  assert.ok(o&&original);assert.equal(o.id,original.id);assert.equal(o.vertices,24);assert.equal(o.indices,36);
  vec(o.position,[x,1,z]);vec(o.min,[x-.75,.25,z-.75]);vec(o.max,[x+.75,1.75,z+.75]);
  const depth=x*direction[0]+(z+distance)*direction[2],extent=.75*(Math.abs(direction[0])+Math.abs(direction[2]));
  vec(o.depth,[depth-extent,depth+extent]);
 }
}
async function auditProjection(args){
 const {lab}=args,states=[];
 const expected={projection:'perspective',distance:7,target:0,fov:55,span:6,nearZ:.1,farZ:30};
 const first=await waitFrame(args);
 const record=async name=>{
  const frame=await waitFrame(args);
  validateProjection(frame,expected,first);states.push({name,expected:{...expected},frame,file:await capture(args,'camera-projection-'+name)});
  return frame;
 };
 const slider=async(key,label,value)=>{await setSlider(lab,label,value);expected[key]=value;};
 const projection=async(name)=>{await lab.getByRole('button',{name:name==='perspective'?'Perspective':'Orthographic',exact:true}).click();expected.projection=name;};
 const start=await record('initial');
 // Exercise the perspective lesson's actual Distance 7 → 12 comparison.
 // Keep this paired evidence separate from the existing 12-state audit.
 await slider('distance','Расстояние камеры',12);
 const perspectiveFar=await waitFrame(args);
 validateProjection(perspectiveFar,expected,first);
 vec(perspectiveFar.snapshot.matrix,start.snapshot.matrix);
 const flatHeights=frame=>{
  const {snapshot}=frame;
  const scale=snapshot.matrix[5]/2;
  return ['near','far'].map(name=>{
   const [min,max]=snapshot.objects.find(o=>o.name===name).depth;
   return 1.5*scale/((min+max)/2);
  });
 };
 const initialHeights=flatHeights(start),distantHeights=flatHeights(perspectiveFar);
 near(initialHeights[0]/initialHeights[1],11/7);
 near(distantHeights[0]/distantHeights[1],16/12);
 assert.ok(distantHeights.every((h,i)=>h<initialHeights[i]));
 assert.ok(distantHeights[0]/distantHeights[1]<initialHeights[0]/initialHeights[1]);
 const perspectiveDistance={initialHeights,distantHeights,expected:{...expected},frame:perspectiveFar,file:await capture(args,'camera-projection-perspective-distance12')};
 await slider('distance','Расстояние камеры',7);
 await slider('target','Target X',2);await record('target-right');
 await slider('target','Target X',-2);await record('target-left');
 await slider('target','Target X',0);
 await slider('fov','FOV (°)',35);await record('fov35');
 await slider('fov','FOV (°)',90);await record('fov90');
 await slider('fov','FOV (°)',55);
 await slider('farZ','Far',10);const far=await record('far10');assert.ok(far.snapshot.objects.find(o=>o.name==='far').depth[0]>10);
 await slider('farZ','Far',11);const intersect=await record('far11');assert.ok(intersect.snapshot.objects.find(o=>o.name==='far').depth[0]<11&&intersect.snapshot.objects.find(o=>o.name==='far').depth[1]>11);
 await slider('farZ','Far',30);
 await slider('nearZ','Near',8.1);const clipped=await record('near81');assert.ok(clipped.snapshot.objects.find(o=>o.name==='near').depth[1]<8.1);
 await slider('nearZ','Near',.1);
 await projection('orthographic');const ortho=await record('ortho6');
 assert.equal(await lab.getByRole('slider',{name:'FOV (°)',exact:true}).isDisabled(),true);
 await slider('distance','Расстояние камеры',12);const distant=await record('ortho6-distance12');vec(distant.snapshot.matrix,ortho.snapshot.matrix);
 await slider('span','Высота ортографической области',4);await record('ortho4');
 // Resize while orthographic projection is active, then verify actual bounds
 // in the first completed frame at both widths, not just unchanged UI text.
 const resize=await resizeAndRestore(args,args.id,'camera-projection-ortho4');
 const page=args.canvas.page();
 const rendered=(await resource.events(page)).filter(e=>e.id===args.id&&e.phase==='frame-sampled');
 const smaller=rendered.find(e=>e.frames>states.at(-1).frame.frames&&e.buffer[0]===resize.resized[0]&&e.buffer[1]===resize.resized[1]);
 assert.ok(smaller,'Missing orthographic resized frame');validateProjection(smaller,expected,first);
 const restored=await waitFrame(args);validateProjection(restored,expected,first);vec(restored.buffer,resize.before);
 assert.notEqual(smaller.snapshot.ortho[1],restored.snapshot.ortho[1]);
 await lab.getByRole('button',{name:'Сброс',exact:true}).click();
 Object.assign(expected,{projection:'perspective',distance:7,target:0,fov:55,span:6,nearZ:.1,farZ:30});
 const reset=await record('reset');vec(reset.snapshot.matrix,start.snapshot.matrix);
 return {states,perspectiveDistance,resize:{...resize,smaller,restored}};
}
async function auditNavigation(args){
 const {lab,canvas,positionCanvas}=args,page=canvas.page(),states=[];
 // A small residual input offset is not a stationary camera: №296 still
 // moved ~.023 world units after the previous single-frame settled check.
 // Require three distinct completed samples with the actual pose unchanged.
 // Include both cameras and attachment state, not just public inertial offsets.
 const pose=f=>{const s=f.snapshot;return [...s.orbit.angles,...s.orbit.target,...s.orbit.position,...s.free.position,...s.free.rotation];};
 const quiet=f=>[...f.snapshot.orbit.offsets,...f.snapshot.free.offsets].every(v=>Number.isFinite(v)&&Math.abs(v)<1e-8);
 async function stationary(){
  await positionCanvas(canvas);
  const start=(await latest(page,args.id))?.frames??0,deadline=Date.now()+30000;
  let previous=null,stable=0,seen=start;
  while(Date.now()<deadline){
   const frames=(await resource.events(page)).filter(e=>e.id===args.id&&e.phase==='frame-sampled'&&e.frames>seen);
   for(const f of frames){
    seen=f.frames;
    if(!quiet(f)){previous=null;stable=0;continue;}
    const same=previous&&f.snapshot.active===previous.snapshot.active&&JSON.stringify(f.snapshot.attached)===JSON.stringify(previous.snapshot.attached)&&!changed(pose(f),pose(previous),1e-8);
    stable=same?stable+1:1;
    previous=f;
    if(stable>=3&&f===frames.at(-1))return f;
   }
   await page.waitForTimeout(100);
  }
  assert.fail('Camera did not reach three stationary sampled poses: '+JSON.stringify(previous));
 }
 const initial=await stationary();
 function invariant(frame,active,attached){
  const s=frame.snapshot;assert.equal(frame.loops,1);assert.equal(s.identities,true);assert.equal(s.cameraCount,2);assert.equal(s.meshCount,6);
  assert.equal(s.active,active);assert.deepEqual(s.attached,attached);assert.deepEqual(s.world,initial.snapshot.world);
  assert.ok(s.orbit.angles[2]>=3-1e-5&&s.orbit.angles[2]<=15+1e-5);
 }
 const record=async(name,active,attached)=>{
  const frame=await stationary();invariant(frame,active,attached);
  states.push({name,frame,file:await capture(args,'camera-navigation-'+name)});return frame.snapshot;
 };
 const drag=async()=>{
  await positionCanvas(canvas);const b=await canvas.boundingBox();assert.ok(b);
  await page.mouse.move(b.x+b.width*.5,b.y+b.height*.5);await page.mouse.down();
  try{await page.mouse.move(b.x+b.width*.72,b.y+b.height*.55,{steps:10});}finally{await page.mouse.up();}
 };
 const wheel=async delta=>{
  await positionCanvas(canvas);const b=await canvas.boundingBox();assert.ok(b);
  await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.wheel(0,delta);
 };
 const forward=async()=>{
  await positionCanvas(canvas);await canvas.focus();await page.keyboard.down('ArrowUp');
  try{await page.waitForTimeout(450);}finally{await page.keyboard.up('ArrowUp');}
 };
 const controls=lab.getByRole('checkbox',{name:'Встроенное управление',exact:true});
 const choose=name=>lab.getByRole('button',{name,exact:true}).click();
 const reset=()=>lab.getByRole('button',{name:'Вернуть ракурс',exact:true}).click();
 const start=await record('orbit-initial','orbit',[true,false]);
 vec(start.orbit.angles,[-Math.PI/2,Math.PI/3,8]);
 await drag();const orbitMoved=await record('orbit-drag','orbit',[true,false]);assert.ok(changed(orbitMoved.orbit.angles,start.orbit.angles));
 await wheel(-240);const zoom=await record('orbit-wheel','orbit',[true,false]);assert.ok(zoom.orbit.angles[2]<orbitMoved.orbit.angles[2]-.01);
 await controls.uncheck();await reset();const off=await record('orbit-detached','orbit',[false,false]);vec(off.orbit.angles,start.orbit.angles);
 await drag();await wheel(-240);const offAfter=await record('orbit-detached-input','orbit',[false,false]);vec(offAfter.orbit.angles,off.orbit.angles);vec(offAfter.orbit.target,off.orbit.target);
 await choose('Universal');const freeOff=await record('free-detached','free',[false,false]);vec(freeOff.free.position,[0,2,-8]);
 await forward();const freeOffAfter=await record('free-detached-input','free',[false,false]);vec(freeOffAfter.free.position,freeOff.free.position);vec(freeOffAfter.free.rotation,freeOff.free.rotation);
 // A repeated mode selection while the information panel analogue (input off)
 // is active must preserve the pose and keep rendering without reattaching input.
 await choose('Universal');
 const repeated=await stationary();invariant(repeated,'free',[false,false]);
 vec(repeated.snapshot.free.position,freeOffAfter.free.position);vec(repeated.snapshot.free.rotation,freeOffAfter.free.rotation);
 vec(repeated.snapshot.orbit.angles,offAfter.orbit.angles);
 const nextDetached=await waitFrame(args);
 invariant(nextDetached,'free',[false,false]);assert.ok(nextDetached.frames>repeated.frames);
 vec(nextDetached.snapshot.free.position,repeated.snapshot.free.position);
 vec(nextDetached.snapshot.free.rotation,repeated.snapshot.free.rotation);
 const detachedRepeat={repeated,nextDetached};
 await controls.check();const freeStart=await record('free-attached','free',[false,true]);
 await forward();const freeMoved=await record('free-keyboard','free',[false,true]);assert.ok(changed(freeMoved.free.position,freeStart.free.position));vec(freeMoved.orbit.angles,off.orbit.angles);
 await drag();const freeLook=await record('free-look','free',[false,true]);assert.ok(changed(freeLook.free.rotation,freeMoved.free.rotation));vec(freeLook.orbit.angles,off.orbit.angles);
 const resize=await resizeAndRestore(args,args.id,'camera-navigation-free');
 const resized=await record('free-restored-buffer','free',[false,true]);vec(resized.free.position,freeLook.free.position,.01);vec(resized.free.rotation,freeLook.free.rotation,.01);
 await choose('ArcRotate');const switched=await record('orbit-return','orbit',[true,false]);vec(switched.orbit.angles,off.orbit.angles);vec(switched.free.position,resized.free.position,.01);
 await lab.getByRole('button',{name:'Сброс',exact:true}).click();
 const final=await record('reset','orbit',[true,false]);vec(final.orbit.angles,start.orbit.angles);vec(final.free.position,[0,2,-8]);
 return {states,resize,detachedRepeat};
}
module.exports={auditProjection,auditNavigation,validateProjection};
