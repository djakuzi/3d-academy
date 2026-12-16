const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');

async function auditIndependentOutpost({page,canvas,row,c,bg,output,identity,sample,drag,close,vector}){
 const plan=c.plan;
 const read=()=>page.evaluate(()=>window.__qaOutpost());
 const life=()=>page.evaluate(()=>window.__qaOutpostLife());
 const click=id=>page.locator('#qa-'+id).click();
 const waitFrames=async()=>{const n=(await life()).completed;await page.waitForFunction(n=>window.__qaOutpostLife().completed>=n+5,n,{timeout:60000});};
 const initial=await read(),byName=s=>Object.fromEntries(s.parts.map(p=>[p.name,p]));
 const initialParts=byName(initial),initialEmission=Object.fromEntries(initial.materials.map(m=>[m.name,m.emissive]));
 const expectedBounds=p=>({min:p.center.map((n,i)=>n-p.size[i]/2),max:p.center.map((n,i)=>n+p.size[i]/2)});
 const invariant=s=>{assert.equal(s.meshCount,23);assert.equal(s.sceneCount,1);assert.equal(s.lightCount,3);assert.equal(s.loops,1);assert.equal(s.identities,true);assert.equal(s.lights.same,true);assert.equal(s.materialCount,initial.materialCount);for(const p of s.parts){assert.equal(p.vertices,initialParts[p.name].vertices);assert.equal(p.indices,initialParts[p.name].indices);assert.equal(p.material,initialParts[p.name].material);}};
 const fixedGeometry=s=>{const b=byName(s);for(const p of plan.parts.filter(p=>p.name!=='door')){const e=expectedBounds(p);vector(b[p.name].min,e.min);vector(b[p.name].max,e.max);}};
 const checkDoor=(s,angle)=>{const theta=angle*Math.PI/180;close(s.pivot.angle,theta);vector(s.pivot.local,plan.door.localPivot);vector(s.pivot.absolute,[-3.45,1.3,-1.56]);vector(s.pivot.transformed,[-3.45,1.3,-1.56]);const hinge=s.pivot.absolute,points=[];for(const dx of [0,.9])for(const dz of [-.06,.06])points.push([hinge[0]+dx*Math.cos(theta)+dz*Math.sin(theta),hinge[2]-dx*Math.sin(theta)+dz*Math.cos(theta)]);const b=byName(s).door;vector(b.min,[Math.min(...points.map(p=>p[0])),.4,Math.min(...points.map(p=>p[1]))]);vector(b.max,[Math.max(...points.map(p=>p[0])),2.2,Math.max(...points.map(p=>p[1]))]);};
 const checkView=(s,name)=>{const v=plan.camera.presets[name];vector(s.camera.orbit,[v.alpha*Math.PI/180,v.beta*Math.PI/180,v.radius]);vector(s.camera.target,plan.camera.target);close(s.camera.fov,plan.camera.fov);};
 const checkModes=(s,night,open,lit,wire)=>{invariant(s);fixedGeometry(s);assert.deepEqual(s.ui,{night,open,lit,wire,view:s.ui.view});const p=night?plan.lighting.night:plan.lighting.day;close(s.lights.key,p.key);close(s.lights.fill,p.fill);close(s.lights.spot,p.spot);assert.equal(byName(s).beacon.enabled,lit);for(const m of s.materials){const diagnostic=wire&&plan.wireframeMaterials.includes(m.name);assert.equal(m.wire,diagnostic);vector(m.emissive,diagnostic?[.4,.45,.5]:initialEmission[m.name]);}checkDoor(s,open?90:0);};
 const capture=async(name,s)=>{const img=await sample(page,canvas,c.id+'-'+name+'.png',bg);assert.ok(img.foreground>50&&img.colors>5);row.files.push(img);return {name,state:s,file:img.file};};
 row.outpost={planSchema:plan.schema,views:[],door:[],cycles:[],resize:[],metrics:[]};
 invariant(initial);fixedGeometry(initial);checkModes(initial,false,false,true,false);
 assert.equal(initial.pivot.apertureHit,'door');close(initial.materials.find(m=>m.name==='window').alpha,.5);
 assert.ok(initial.materials.find(m=>m.name==='beacon').emissive.some(x=>x>0));
 const direction=plan.lighting.spot.target.map((v,i)=>v-plan.lighting.spot.position[i]),length=Math.hypot(...direction);
 vector(initial.lights.spotPosition,plan.lighting.spot.position);vector(initial.lights.spotDirection,direction.map(v=>v/length));
 for(const name of Object.keys(plan.camera.presets)){
  await click(name);await waitFrames();const preset=await read();checkView(preset,name);row.outpost.views.push(await capture(name,preset));
  await drag(page,canvas);await page.waitForFunction(o=>window.__qaOutpost().camera.orbit.some((v,i)=>Math.abs(v-o[i])>.01),preset.camera.orbit);await waitFrames();const moved=await read();invariant(moved);fixedGeometry(moved);assert.notDeepEqual(moved.camera.orbit,preset.camera.orbit);
  await click(name);await waitFrames();const restored=await read();checkView(restored,name);const shot=await capture(name+'-restored',restored);assert.deepEqual(await fs.readFile(path.join(output,shot.file)),await fs.readFile(path.join(output,row.outpost.views.at(-1).file)));
 }
 await click('facade');await waitFrames();const closed=await read();row.outpost.door.push(await capture('door-closed',closed));checkDoor(closed,0);
 await click('half');await waitFrames();const half=await read();checkDoor(half,45);row.outpost.door.push(await capture('door-half',half));
 await click('door');await waitFrames();const opened=await read();checkDoor(opened,90);assert.equal(opened.pivot.apertureHit,'habitat-back');row.outpost.door.push(await capture('door-open',opened));
 await click('above');await waitFrames();row.outpost.door.push(await capture('door-open-above',await read()));await click('door');await click('overview');await waitFrames();
 for(let cycle=0;cycle<5;cycle++){
  const states=[];for(const [button,night,open,lit,wire] of [['night',true,false,true,false],['door',true,true,true,false],['beacon',true,true,false,false],['wire',true,true,false,true],['night',false,true,false,true],['door',false,false,false,true],['beacon',false,false,true,true],['wire',false,false,true,false]]){
   await click(button);await waitFrames();const s=await read();checkModes(s,night,open,lit,wire);checkView(s,'overview');states.push({button,state:s});if(cycle===0)await capture('cycle-'+states.length+'-'+button,s);
  }
  row.outpost.cycles.push(states);
 }
 await click('facade');await click('wrongPivot');await waitFrames();const wrong=await read();assert.ok(Math.hypot(...wrong.pivot.transformed.map((v,i)=>v-[-3.45,1.3,-1.56][i]))>.1);
 const wrongShot=await capture('wrong-pivot',wrong);
 await click('restorePivot');await waitFrames();const corrected=await read();checkDoor(corrected,0);assert.equal(corrected.pivot.apertureHit,'door');const correctedShot=await capture('correct-pivot',corrected);
 row.outpost.diagnosis={symptom:'Door rotates around center instead of hinge',hypothesis:'Pivot is zero',measurement:wrong.pivot,correction:'Restore local pivot and closed rotation',recheck:corrected.pivot,files:[wrongShot.file,correctedShot.file]};
 await click('overview');await waitFrames();const before=await read();await page.setViewportSize({width:820,height:650});await page.waitForFunction(old=>{const s=window.__qaOutpost();return s.buffer[0]!==old.buffer[0]&&s.resizeCalls>old.resizeCalls;},{buffer:before.buffer,resizeCalls:before.resizeCalls});await waitFrames();const resized=await read();checkModes(resized,false,false,true,false);row.outpost.resize.push({before,after:resized,file:(await capture('resized',resized)).file});
 for(let i=0;i<3;i++){await waitFrames();const m=await read();assert.ok(Number.isFinite(m.fps)&&m.fps>0);row.outpost.metrics.push({fps:m.fps,vertices:m.vertices,active:m.active,meshCount:m.meshCount,buffer:m.buffer});}
 await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.__qaOutpostLife?.().completed>=5,undefined,{timeout:60000});const pagehide=JSON.parse(await page.evaluate(()=>sessionStorage.getItem('qa-outpost-pagehide')));assert.ok(pagehide);assert.equal(pagehide.sceneDisposals,1);assert.equal(pagehide.engineDisposals,1);assert.equal(pagehide.loops,0);const reopened=await read();checkModes(reopened,false,false,true,false);checkView(reopened,'overview');row.outpost.reopen={pagehide,...await capture('reopened',reopened)};
 // The reload creates a fresh instance with zero input/resize counters.
 // Exercise its actual handlers before verifying that cleanup removes them.
 await click('overview');
 await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
 await waitFrames();
 const beforeDispose=await life();row.disposeEvidence={before:beforeDispose};assert.equal(beforeDispose.disposeCalls,0);assert.equal(beforeDispose.cleanupRuns,0);assert.ok(beforeDispose.renderEntries>0&&beforeDispose.resizeCalls>0&&beforeDispose.ownEvents>0);
 await page.evaluate(()=>window.__qaOutpostDispose());const first=await life();assert.equal(first.disposed,true);assert.equal(first.sceneDisposals,1);assert.equal(first.engineDisposals,1);assert.equal(first.loops,0);assert.equal(first.cleanupRuns,1);assert.equal(first.disposeCalls,1);
 await page.evaluate(()=>window.__qaOutpostDispose());const end=await life();assert.deepEqual(end,{...first,disposeCalls:2});
 await click('close');await click('night');await page.evaluate(async()=>{window.dispatchEvent(new Event('resize'));await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
 assert.deepEqual(await life(),end);row.disposeEvidence={before:beforeDispose,first,closed:end,after:await life(),directCalls:2,postCleanupFrames:2};
 await fs.writeFile(path.join(output,row.sourceArtifact,'outpost-build-report.json'),JSON.stringify({sha:identity.sha,browser:row.browser,source:row.sourceArtifact,build:row.productionBuild,report:row.outpost,cleanup:row.disposeEvidence,errors:row.errors},null,2));
}
module.exports={auditIndependentOutpost};
