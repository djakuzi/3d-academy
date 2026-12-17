// Execute independent solutions in temporary copies of the real first-scene project.
// No canonical source file in the Babylon course is modified by this audit.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const source=path.resolve(__dirname,'../../../courses/babylon/examples/first-scene');
const output=path.resolve(process.env.QA_DIR||'test-results/qa');
const artifact=path.resolve(process.env.STANDALONE_DIR||'.');

const {firstSceneTitle,variants,substitute,engineSceneVariants,mathematicsVariants,geometryVariants,transformationVariants,cameraProjectionVariants,cameraBoundsVariants,cameraViewVariants,cameraInputVariants,pointLightVariants,surfaceLightVariants,spotLightVariants,materialOwnershipVariants,materialColorVariants,materialOpticsVariants,debuggingVariants}=require('./getting-started-fixtures.cjs');
const {relayArchitectureVariant}=require('./relay-architecture-fixture.cjs');
const {relayCameraLightVariant}=require('./relay-camera-light-fixture.cjs');
const {relayReproduceVariant}=require('./relay-reproduce-fixture.cjs');
const {independentOutpostVariant}=require('./independent-outpost-fixture.cjs');
const {auditIndependentOutpost}=require('./independent-outpost-audit.cjs');
const {auditCleanOutpost}=require('./independent-outpost-clean.cjs');
const {auditDevCheckpoints,closeEvidenceCollector,auditArchitectureTabClose}=require('./standalone-checkpoints.cjs');
async function prepare(root,data){
 await fs.writeFile(path.join(root,'package.json'),data.packageJson);
 await fs.symlink(path.join(source,'node_modules'),path.join(root,'node_modules'),'dir');
 for(const c of data.cases){
  const dir=path.join(root,c.id);await fs.mkdir(path.join(dir,'src'),{recursive:true});
  await Promise.all([
   fs.writeFile(path.join(dir,'index.html'),substitute(c.html,'src="/src/main.ts"','src="./src/main.ts"')),
   fs.writeFile(path.join(dir,'src/main.ts'),c.main+'\n'+data.probe+'\n'+(c.extraProbe||'')+'\n'),
   fs.writeFile(path.join(dir,'src/world.ts'),c.world),
   fs.writeFile(path.join(dir,'src/style.css'),data.css),
   fs.writeFile(path.join(dir,'tsconfig.json'),data.tsconfig),
   ...Object.entries(c.extraSources||{}).map(([name,content])=>fs.writeFile(path.join(dir,'src',name),content)),
   ...Object.entries(c.extraRootFiles||{}).map(([name,content])=>fs.writeFile(path.join(dir,name),content)),
   ...(c.production?[fs.writeFile(path.join(dir,'package.json'),data.packageJson)]:[])
  ]);
 }
}
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-5,actual+' != '+expected);
const vector=(actual,expected)=>{assert.equal(actual.length,expected.length);actual.forEach((v,i)=>close(v,expected[i]));};
const address=server=>'http://127.0.0.1:'+server.httpServer.address().port+'/';
async function sample(page,canvas,filename,background){
 const png=await canvas.screenshot({path:path.join(output,filename)});
 const stats=await page.evaluate(async({data,background})=>{
  const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
  const surface=document.createElement('canvas');surface.width=64;surface.height=64;
  const ctx=surface.getContext('2d');ctx.drawImage(image,0,0,64,64);
  const bytes=ctx.getImageData(0,0,64,64).data;let foreground=0,orange=0,teal=0;
  const colors=new Set();
  for(let y=2;y<62;y++)for(let x=2;x<62;x++){
   const i=(y*64+x)*4,rgb=[bytes[i],bytes[i+1],bytes[i+2]];
   colors.add(rgb.join(','));
   if(rgb.some((value,j)=>Math.abs(value-background[j])>5))foreground++;
   // Broad color dominance, not an assumption about exact lighting or GPU RGB.
   if(rgb[0]>rgb[1]*1.35&&rgb[0]>rgb[2]*1.35&&rgb[0]>45)orange++;
   if(rgb[1]>rgb[0]*1.35&&rgb[2]>rgb[0]*1.35&&rgb[1]>45&&rgb[2]>45)teal++;
  }
  return {colors:colors.size,foreground,orange,teal,center:Array.from(bytes.slice((32*64+32)*4,(32*64+32)*4+3)),width:image.width,height:image.height};
 },{data:png.toString('base64'),background});
 return {file:filename,...stats};
}
async function drag(page,canvas){
 const box=await canvas.boundingBox();assert.ok(box);
 await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();
 await page.mouse.move(box.x+box.width*.65,box.y+box.height*.58,{steps:10});await page.mouse.up();
}

 // Independent Basic Metrics exercise. The exact lesson's calculation is extracted
 // from MDX; the only adaptation is to return its table so it can be preserved.
async function metricsVariant(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 const lesson=await fs.readFile(path.resolve(__dirname,'../../../courses/babylon/curriculum/beginner/debugging/beginner-debugging-basic-metrics.mdx'),'utf8');
 const example=lesson.match(/\x60\x60\x60ts\n([\s\S]*?)\n\x60\x60\x60/);assert.ok(example);
 const calculation=substitute(example[1],'console.table({','return ({');
 let main=substitute(base.main,"import { Engine }","import { Engine, MeshBuilder, Vector3, StandardMaterial, Color3, type Mesh }");
 const body=[
  'let completed=0,ownEvents=0,sceneDisposals=0,engineDisposals=0;',
  'const metricAbort=new AbortController();',
  'scene.onDisposeObservable.add(()=>{sceneDisposals++;});engine.onDisposeObservable.add(()=>{engineDisposals++;});',
  'const camera=world.camera;camera.detachControl();camera.setTarget(new Vector3(0,.5,0));camera.alpha=-Math.PI/2;camera.beta=Math.PI/3;camera.upperRadiusLimit=30;camera.radius=18;',
  'world.mesh.position.set(0,.75,-5.2);const floor=MeshBuilder.CreateGround("floor",{width:12,height:12},scene);floor.material=world.material;',
  'const beacon=MeshBuilder.CreateSphere("beacon",{diameter:.5,segments:16},scene);beacon.position.set(0,1.75,-5.2);beacon.material=world.material;',
  'const cubeMaterial=new StandardMaterial("extras",scene);cubeMaterial.diffuseColor=new Color3(.8,.4,.15);',
  'const extra:Mesh[]=[];const baseline=[world.mesh,floor,beacon];',
  'const setCount=(count:number)=>{while(extra.length>count)extra.pop()!.dispose();while(extra.length<count){const i=extra.length;const mesh=MeshBuilder.CreateBox("extra-"+i,{size:.36},scene);mesh.position.set((i%20-9.5)*.5,.18,(Math.floor(i/20)-4.5));mesh.material=cubeMaterial;extra.push(mesh);}};',
  'const measure=()=>{'+calculation+'};',
  'type Measurement=ReturnType<typeof measure>;',
  'let last: (Measurement & {count:number;completed:number;buffer:number[];css:number[];visible:boolean;scaling:number;version:string;baselineIntact:boolean;uniqueExtraGeometry:number;extraEnabled:boolean})|null=null;',
  'const record=()=>{const m=measure();last={...m,count:extra.length,completed,buffer:[engine.getRenderWidth(),engine.getRenderHeight()],css:[canvas.clientWidth,canvas.clientHeight],visible:document.visibilityState==="visible",scaling:engine.getHardwareScalingLevel(),version:Engine.Version,baselineIntact:baseline.every(mesh=>scene.meshes.includes(mesh)&&!mesh.isDisposed()),uniqueExtraGeometry:new Set(extra.map(mesh=>mesh.geometry)).size,extraEnabled:extra.every(mesh=>mesh.isEnabled())};console.table(m);const out=document.getElementById("qa-metrics");if(out)out.textContent=JSON.stringify(last);};',
  'const actions:Record<string,()=>void>={zero:()=>setCount(0),hundred:()=>setCount(100),twohundred:()=>setCount(200),measure:record,close:()=>dispose()};',
  'Object.assign(window,{__qaMetrics:()=>({last,completed,count:extra.length,ownEvents,sceneDisposals,engineDisposals,disposed,loops:engine.activeRenderLoops.length})});'
 ].join('\n');
 main=substitute(main,'let disposed = false;','let disposed = false;\n'+body);
 main=substitute(main,'const render = () => { if (!disposed) scene.render(); };','const render = () => { if (!disposed) {scene.render();completed++;} };');
 main=substitute(main,"  window.removeEventListener('resize', resize);","  metricAbort.abort();\n  window.removeEventListener('resize', resize);");
 main=substitute(main,"  window.addEventListener('resize', resize);","  for(const [id,action] of Object.entries(actions)){const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing metrics button '+id);button.addEventListener('click',()=>{ownEvents++;action();},{signal:metricAbort.signal});}\n  window.addEventListener('resize', resize);");
 const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Independent metrics controls"><button id="qa-zero">0 cubes</button><button id="qa-hundred">100 cubes</button><button id="qa-twohundred">200 cubes</button><button id="qa-measure">Record</button><button id="qa-close">Dispose</button><pre id="qa-metrics" style="color:#e1e9ef;background:#172534;white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%;min-height:6em"></pre></div>\n<canvas style="height:550px" id="renderCanvas"');
 return {...base,id:'metrics-independent',main,html};
}


 // Practice: independent geometry factory plus the exact one-element MDX example.
async function relayGeometryVariant(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 const lesson=await fs.readFile(path.resolve(__dirname,'../../../courses/babylon/curriculum/beginner/practice/beginner-practice-geometry-composition.mdx'),'utf8');
 const example=lesson.match(/\x60\x60\x60ts\n([\s\S]*?)\n\x60\x60\x60/);assert.ok(example);
 const factory=[
  'const dimensions={deckWidth:6,deckHeight:.4,deckDepth:4,bodyWidth:2.4,bodyHeight:2,bodyDepth:2.4,mastHeight:2.5,mastDiameter:.6,beaconDiameter:.4,mastX:-2.25};',
  'export function createRelayGeometry(scene:Scene){',
  ' const d=dimensions;',
  ' const deck=MeshBuilder.CreateBox("deck",{width:d.deckWidth,height:d.deckHeight,depth:d.deckDepth},scene);deck.position.y=d.deckHeight/2;',
  ' const body=MeshBuilder.CreateBox("body",{width:d.bodyWidth,height:d.bodyHeight,depth:d.bodyDepth},scene);body.position.y=d.deckHeight+d.bodyHeight/2;',
  ' const mast=MeshBuilder.CreateCylinder("mast",{height:d.mastHeight,diameter:d.mastDiameter,tessellation:16},scene);',
  ' const beacon=MeshBuilder.CreateSphere("beacon",{diameter:d.beaconDiameter,segments:16},scene);',
  ' const update=(height:number,x:number)=>{mast.scaling.y=height/d.mastHeight;mast.position.set(x,d.deckHeight+height/2,0);beacon.position.set(x,d.deckHeight+height+d.beaconDiameter/2,0);};',
  ' update(d.mastHeight,d.mastX);return {deck,body,mast,beacon,update};',
  '}'
 ].join('\n');
 let world=substitute(base.world,"import { ArcRotateCamera,","import { Camera, ArcRotateCamera,");
 const originalMesh='    const mesh = MeshBuilder.CreateBox(\'box\', { size: 1.5 }, scene);\n    const material = new StandardMaterial(\'surface\', scene);\n    material.diffuseColor = new Color3(0.22, 0.72, 0.63);\n    mesh.material = material;\n    return { scene, camera, light, mesh, material };';
 world=substitute(world,originalMesh,[
  '    const exampleEvidence=(()=>{',example[1],
  '      try{mast.computeWorldMatrix(true);const b=mast.getBoundingInfo().boundingBox;return {position:mast.position.asArray(),min:b.minimumWorld.asArray(),max:b.maximumWorld.asArray()};}finally{mast.dispose();}',
  '    })();',
  '    const relay=createRelayGeometry(scene);',
  '    const palette=[["deck","#546475"],["body","#4796a1"],["mast","#d6a34b"],["beacon","#eb6250"]] as const;',
  '    for(const [part,hex] of palette){const m=new StandardMaterial(part+"-surface",scene);m.diffuseColor=Color3.FromHexString(hex);m.specularColor=Color3.Black();relay[part].material=m;}',
  '    camera.detachControl();camera.lowerBetaLimit=.0001;camera.setTarget(new Vector3(0,1.8,0));camera.alpha=-Math.PI/2;camera.beta=Math.PI/2;camera.radius=10;camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=40;',
  '    const fit=()=>{camera.orthoTop=2.4;camera.orthoBottom=-2.4;const half=2.4*engine.getRenderWidth()/Math.max(1,engine.getRenderHeight());camera.orthoLeft=-half;camera.orthoRight=half;};fit();scene.onBeforeRenderObservable.add(fit);',
  '    return {scene,camera,light,relay,exampleEvidence};'
 ].join('\n'))+'\n'+factory+'\n';
 let main=substitute(base.main,'let disposed = false;',[
  'let disposed = false;',
  'const relayAbort=new AbortController();let ownEvents=0,sceneDisposals=0,engineDisposals=0,completed=0;',
  'scene.onDisposeObservable.add(()=>{sceneDisposals++;});engine.onDisposeObservable.add(()=>{engineDisposals++;});',
  'const {relay,camera}=world;let height=2.5,x=-2.25;',
  'const objects=[relay.deck,relay.body,relay.mast,relay.beacon];const geometry=objects.map(mesh=>mesh.geometry);const materials=objects.map(mesh=>mesh.material);',
  'const setHeight=(h:number)=>{height=h;relay.update(height,x);};const setX=(v:number)=>{x=v;relay.update(height,x);};',
  'const side=()=>{camera.setTarget(new Vector3(0,1.8,0));camera.alpha=-Math.PI/2;camera.beta=Math.PI/2;camera.radius=10;};',
  'const top=()=>{camera.setTarget(Vector3.Zero());camera.alpha=-Math.PI/2;camera.beta=.0001;camera.radius=10;};',
  'const actions:Record<string,()=>void>={short:()=>setHeight(2.5),tall:()=>setHeight(3),side,top,leftNear:()=>setX(-1.7),leftFar:()=>setX(-2.7),leftOverlap:()=>setX(-1.69),leftOutside:()=>setX(-2.71),rightNear:()=>setX(1.7),rightFar:()=>setX(2.7),rightOverlap:()=>setX(1.69),rightOutside:()=>setX(2.71),resetX:()=>setX(-2.25),close:()=>dispose()};',
  'const bounds=(mesh:typeof relay.deck)=>{mesh.computeWorldMatrix(true);const b=mesh.getBoundingInfo().boundingBox;return {name:mesh.name,min:b.minimumWorld.asArray(),max:b.maximumWorld.asArray(),position:mesh.getAbsolutePosition().asArray(),vertices:mesh.getTotalVertices(),indices:mesh.getTotalIndices()};};',
  'const describe=()=>{const [deck,body,mast,beacon]=objects.map(bounds);const positive=mast.position[0]>=0;return {height,x,deck,body,mast,beacon,gap:positive?mast.min[0]-body.max[0]:body.min[0]-mast.max[0],edge:Math.min(mast.min[0]-deck.min[0],deck.max[0]-mast.max[0]),depthMargin:Math.min(mast.min[2]-deck.min[2],deck.max[2]-mast.max[2]),identities:objects.every((m,i)=>scene.meshes.includes(m)&&m.geometry===geometry[i]&&m.material===materials[i]),meshCount:scene.meshes.length,materialCount:scene.materials.length,sceneCount:engine.scenes.length,loops:engine.activeRenderLoops.length,example:world.exampleEvidence,orbit:[camera.alpha,camera.beta,camera.radius],target:camera.target.asArray(),view:camera.getViewMatrix(true).asArray(),projection:camera.getProjectionMatrix(true).asArray()};};',
  'Object.assign(window,{__qaRelay:describe,__qaRelayLifecycle:()=>({ownEvents,sceneDisposals,engineDisposals,completed,disposed,loops:engine.activeRenderLoops.length})});'
 ].join('\n'));
 main=substitute(main,"import { Engine }","import { Engine, Vector3 }");
 main=substitute(main,'const render = () => { if (!disposed) scene.render(); };','const render = () => { if (!disposed) {scene.render();completed++;} };');
 main=substitute(main,"  window.removeEventListener('resize', resize);","  relayAbort.abort();\n  window.removeEventListener('resize', resize);");
 main=substitute(main,"  window.addEventListener('resize', resize);","  for(const [id,action] of Object.entries(actions)){const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing relay button '+id);button.addEventListener('click',()=>{ownEvents++;action();},{signal:relayAbort.signal});}\n  window.addEventListener('resize', resize);");
 const buttons=[['short','Height 2.5'],['tall','Height 3'],['side','Side'],['top','Top'],['leftNear','Left min'],['leftFar','Left max'],['leftOverlap','Left insufficient gap'],['leftOutside','Left outside'],['rightNear','Right min'],['rightFar','Right max'],['rightOverlap','Right insufficient gap'],['rightOutside','Right outside'],['resetX','Restore X'],['close','Dispose']];
 const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Independent relay geometry controls">'+buttons.map(([id,label])=>'<button id="qa-'+id+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:550px" id="renderCanvas"');
 return {...base,id:'practice-relay-geometry',main,world,html};
}

// Reproduce the setup lesson's scratch-project instructions rather than
// silently relying on the canonical example's existing package-lock.json.
async function auditScratchSetup({root,browser,preview,report}){
 const dir=path.join(root,'scratch','first-scene');
 await fs.mkdir(dir,{recursive:true});
 const lesson=await fs.readFile(path.resolve(__dirname,'../../../courses/babylon/curriculum/beginner/getting-started/beginner-getting-started-setup.mdx'),'utf8');
 const block=lesson.split('## Если создаёте проект с нуля\n')[1]?.match(/\x60\x60\x60bash\n([\s\S]*?)\n\x60\x60\x60/);
 assert.ok(block,'Scratch setup block');
 const commands=block[1].split('\n');
 const manifest=JSON.parse(await fs.readFile(path.join(source,'package.json'),'utf8'));
 const core=manifest.dependencies['@babylonjs/core'],ts=manifest.devDependencies.typescript,vite=manifest.devDependencies.vite;
 const pkgArgs=['type=module','scripts.dev=vite','scripts.build=tsc --noEmit && vite build','scripts.preview=vite preview','engines.node='+manifest.engines.node];
 const steps=[['init','-y'],['pkg','set',...pkgArgs],['install','--save-exact','@babylonjs/core@'+core],['install','-D','--save-exact','typescript@'+ts,'vite@'+vite]];
 assert.deepEqual(commands,['mkdir first-scene','cd first-scene','npm init -y','npm pkg set type=module scripts.dev=vite "'+pkgArgs[2]+'" "'+pkgArgs[3]+'" "'+pkgArgs[4]+'"','npm install --save-exact @babylonjs/core@'+core,'npm install -D --save-exact typescript@'+ts+' vite@'+vite]);
 const evidence=report.setupFromScratch={commands,success:false,logs:[],errors:[]};
 const npm=args=>execFileSync('npm',args,{cwd:dir,encoding:'utf8',timeout:300000,maxBuffer:16*1024*1024});
 for(const step of steps)evidence.logs.push({args:step,stdout:npm(step)});
 for(const name of ['index.html','tsconfig.json','src'])await fs.cp(path.join(source,name),path.join(dir,name),{recursive:true});
 const created=JSON.parse(await fs.readFile(path.join(dir,'package.json'),'utf8'));
 const lock=JSON.parse(await fs.readFile(path.join(dir,'package-lock.json'),'utf8'));
 for(const key of ['type','engines','dependencies','devDependencies'])assert.deepEqual(created[key],manifest[key]);
 for(const key of ['dev','build','preview'])assert.equal(created.scripts[key],manifest.scripts[key]);
 assert.deepEqual(lock.packages[''].engines,manifest.engines);
 evidence.versions=Object.fromEntries(['@babylonjs/core','typescript','vite'].map(name=>[name,lock.packages['node_modules/'+name].version]));
 assert.deepEqual(evidence.versions,{'@babylonjs/core':core,typescript:ts,vite});
 evidence.cleanInstall=npm(['ci']);
 evidence.initialBuild=npm(['run','build']);
 // Exercise the lesson's controlled manifest/lock mismatch only in the scratch project.
 const manifestPath=path.join(dir,'package.json'),lockPath=path.join(dir,'package-lock.json');
 const originalManifest=await fs.readFile(manifestPath,'utf8'),originalLock=await fs.readFile(lockPath,'utf8');
 const mismatched=JSON.parse(originalManifest);
 assert.equal(mismatched.dependencies['@babylonjs/core'],'9.39.0');
 mismatched.dependencies['@babylonjs/core']='9.38.0';
 try{
  await fs.writeFile(manifestPath,JSON.stringify(mismatched,null,2)+'\n');
  let failure;
  try{npm(['ci']);}catch(error){failure=error;}
  assert.ok(failure&&Number.isInteger(failure.status)&&failure.status!==0,'Expected npm ci to reject manifest/lock mismatch');
  const diagnostic=String(failure.stdout||'')+String(failure.stderr||'');
  assert.match(diagnostic,/EUSAGE/i);
  assert.match(diagnostic,/lock file|lockfile|in sync/i);
  assert.match(diagnostic,/@babylonjs\/core@9\.39\.0/);
  assert.match(diagnostic,/@babylonjs\/core@9\.38\.0/);
  evidence.expectedLockFailure={status:failure.status,output:diagnostic};
  assert.equal(await fs.readFile(lockPath,'utf8'),originalLock,'Failed npm ci must not rewrite lock');
 }finally{await fs.writeFile(manifestPath,originalManifest);}
 evidence.restoredInstall=npm(['ci']);
 assert.equal(await fs.readFile(lockPath,'utf8'),originalLock,'Restored npm ci must not rewrite lock');
 assert.equal(JSON.parse(await fs.readFile(path.join(dir,'node_modules/@babylonjs/core/package.json'),'utf8')).version,core);
 evidence.lockUnchanged=true;
 const entry=path.join(dir,'src/main.ts'),original=await fs.readFile(entry,'utf8');
 try{
  await fs.writeFile(entry,original+"\nconst typeProbe: number = 'text';\n");
  let failure;
  try{npm(['run','build']);}catch(error){failure=error;}
  assert.ok(failure&&Number.isInteger(failure.status)&&failure.status!==0,'Expected a failed build');
  const output=String(failure.stdout||'')+String(failure.stderr||'');
  assert.match(output,/TS2322/);evidence.expectedTypeFailure={status:failure.status,output};
 }finally{await fs.writeFile(entry,original);}
 evidence.restoredBuild=npm(['run','build']);
 evidence.buildFiles=(await fs.readdir(path.join(dir,'dist','assets'))).filter(name=>name.endsWith('.js'));
 assert.ok(evidence.buildFiles.length>0);
 let server,page;
 try{
  server=await preview({root:dir,configFile:false,preview:{host:'127.0.0.1',port:0,strictPort:true}});
  page=await browser.newPage({viewport:{width:1000,height:800}});
  page.on('pageerror',error=>evidence.errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')evidence.errors.push(message.text());});
  await page.route('**/favicon.ico',route=>route.fulfill({status:204,body:''}));
  evidence.address=address(server);
  assert.equal((await page.goto(evidence.address,{waitUntil:'load'})).status(),200);
  const canvas=page.locator('#renderCanvas');await canvas.waitFor();
  let shot;
  for(let i=0;i<30;i++){await page.waitForTimeout(200);shot=await sample(page,canvas,'setup-scratch-preview.png',[14,23,33]);if(shot.foreground>50&&shot.colors>5)break;}
  assert.ok(shot.foreground>50&&shot.colors>5);evidence.file=shot;
  assert.equal(await page.title(),firstSceneTitle);assert.deepEqual(evidence.errors,[]);
  evidence.success=true;
 }finally{await page?.close();if(server)await new Promise(resolve=>server.httpServer.close(resolve));}
}

async function main(){
 await fs.mkdir(output,{recursive:true});
 const identity=JSON.parse(await fs.readFile(path.join(artifact,'release-info.json'),'utf8'));
 if(process.env.GITHUB_SHA)assert.equal(identity.sha,process.env.GITHUB_SHA);
 const data=await variants(),root=await fs.mkdtemp(path.join(os.tmpdir(),'academy-getting-started-'));
 data.cases.push(...engineSceneVariants(data),...mathematicsVariants(data),...geometryVariants(data),...transformationVariants(data),...cameraProjectionVariants(data),...cameraBoundsVariants(data),...cameraViewVariants(data),...cameraInputVariants(data),...pointLightVariants(data),...surfaceLightVariants(data),...spotLightVariants(data),...materialOwnershipVariants(data),...materialColorVariants(data),...materialOpticsVariants(data),...debuggingVariants(data),await metricsVariant(data),await relayGeometryVariant(data),await relayArchitectureVariant(data),await relayCameraLightVariant(data),relayReproduceVariant(data),await independentOutpostVariant(data));
 const report={sha:identity.sha,node:process.version,npm:execFileSync('npm',['--version'],{encoding:'utf8'}).trim(),cases:[]};
 let browser,server,previewServer;
 try{
  await prepare(root,data);
  report.typechecked=[];
  for(const c of data.cases){
   try{execFileSync(process.execPath,[path.join(source,'node_modules/typescript/bin/tsc'),'--noEmit','-p',path.join(root,c.id,'tsconfig.json')],{cwd:root,stdio:'pipe'});}
   catch(error){report.typecheckFailure={id:c.id,stdout:String(error.stdout||''),stderr:String(error.stderr||'')};throw error;}
   report.typechecked.push(c.id);
  }
  const {createServer,preview}=await import(pathToFileURL(require.resolve('vite',{paths:[source]})).href);
  server=await createServer({root,configFile:false,cacheDir:path.join(root,'.vite-cache'),server:{host:'127.0.0.1',port:0,strictPort:true,fs:{allow:[root,source]}},optimizeDeps:{entries:['*/index.html']}});
  await server.listen();
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  let baseline,baselineImage;
  for(const c of data.cases){
   const page=await browser.newPage({viewport:{width:1000,height:800}});
   const row={id:c.id,errors:[],console:[],files:[]};report.cases.push(row);
   page.on('pageerror',error=>row.errors.push(error.message));
   page.on('console',message=>{if(message.type()==='error')row.errors.push(message.text());else if(message.type()==='log')row.console.push(message.text());});
   await page.route('**/favicon.ico',route=>route.fulfill({status:204,body:''}));
   let casePreview,closeCollector;
   try{
    if(c.production){
     const dir=path.join(root,c.id);
     if(c.cleanInstall){
      await fs.copyFile(path.join(source,'package-lock.json'),path.join(dir,'package-lock.json'));
      row.cleanInstall=execFileSync('npm',['ci'],{cwd:dir,encoding:'utf8',timeout:300000,maxBuffer:16*1024*1024});
      const evidence=path.join(output,c.id+'-source');await fs.mkdir(evidence,{recursive:true});
      for(const name of ['package.json','package-lock.json','tsconfig.json','index.html','src',...Object.keys(c.extraRootFiles||{})])await fs.cp(path.join(dir,name),path.join(evidence,name),{recursive:true});
      await fs.writeFile(path.join(evidence,'README.md'),c.readme||'# Independent relay reconstruction\n\nNode.js 22.12+ (22.x). Run npm ci, npm run dev, npm run build, npm run preview. Use Geometry, Camera, Appearance in order to correct the initial hypothesis; alternate/overview compare views. Dispose releases the scene. Configuration lives in src/config.ts. QA probes expose read-only snapshots. This is a reconstruction hypothesis, not a unique inversion of an image.\n');
      row.sourceArtifact=c.id+'-source';
     }
     if(c.id==='independent-lunar-outpost')await auditDevCheckpoints({dir,browser,row,c,output,sample});
     row.productionBuild=execFileSync('npm',['run','build'],{cwd:dir,encoding:'utf8',timeout:300000,maxBuffer:16*1024*1024});
     row.buildFiles=(await fs.readdir(path.join(dir,'dist','assets'))).filter(name=>name.endsWith('.js'));assert.ok(row.buildFiles.length>0);
     row.sourceFiles=await fs.readdir(path.join(dir,'src'));
     if(c.id==='practice-relay-architecture')closeCollector=closeEvidenceCollector();
     casePreview=await preview({root:dir,configFile:false,plugins:closeCollector?[closeCollector.plugin]:[],preview:{host:'127.0.0.1',port:0,strictPort:true}});
    }
    row.address=c.production?address(casePreview):address(server)+c.id+'/index.html';
    assert.equal((await page.goto(row.address,{waitUntil:'load'})).status(),200);
    if(c.id==='missing-canvas'){
     await page.waitForFunction(()=>!document.querySelector('#renderCanvas'));
     for(let i=0;i<100&&!row.errors.length;i++)await page.waitForTimeout(100);
     assert.deepEqual(row.errors,['Canvas not found']);row.expectedFailure=true;continue;
    }
    await page.waitForFunction(()=>typeof window.__qaReadScene==='function',undefined,{timeout:60000});
    const read=()=>page.evaluate(()=>window.__qaReadScene());
    const withoutLoop=c.id==='no-loop'||c.id==='second-mesh-no-loop';
    if(!withoutLoop)await page.waitForFunction(()=>window.__qaReadScene().frames>=2,undefined,{timeout:60000});
    // A completed render loop can still contain only clearColor while its
    // material effects compile. CI #348 captured that state in materials-emissive.
    // Wait for actual scene readiness and subsequent frames, not a pixel-based retry.
    if(c.id==='materials-emissive'){
     await page.waitForFunction(()=>window.__qaReadScene().ready===true,undefined,{timeout:60000});
     const readyFrame=(await read()).frames;
     await page.waitForFunction(frame=>window.__qaReadScene().ready===true&&window.__qaReadScene().frames>=frame+3,readyFrame,{timeout:60000});
     row.readiness={readyFrame,after:(await read()).frames};
    }
    const state=await read();row.state=state;row.title=await page.title();row.browser=await page.evaluate(()=>navigator.userAgent);
    assert.equal(state.camera,'camera');assert.ok(state.css.every(v=>v>0)&&state.buffer.every(v=>v>0));
    const canvas=page.locator('#renderCanvas');
    if(withoutLoop){
     await page.waitForTimeout(500);assert.equal((await read()).frames,0);assert.equal(state.meshes.length,c.id==='no-loop'?1:2);
     if(c.id==='second-mesh-no-loop'){
      const m=await page.evaluate(()=>window.__qaMinimal());
      assert.equal(m.frames,0);assert.equal(m.loops,0);assert.equal(m.scenes,1);assert.equal(m.meshes,2);
      assert.equal(m.separate,true);assert.equal(m.identities,true);
      row.minimalApp={withoutLoop:m};
     }
    }else{
     const bg=state.clear.slice(0,3).map(v=>Math.round(v*255));
     const shot=await sample(page,canvas,c.id+'.png',bg);row.files.push(shot);
     if(c.id.startsWith('empty-')||c.id==='disabled-mesh')assert.equal(shot.foreground,0);
     else assert.ok(shot.foreground>50,'Expected rendered geometry');
     if(c.id.startsWith('empty-')){
      assert.equal(state.meshes.length,0);assert.equal(state.lights.length,1);
      const color=c.id==='empty-light'?[.72,.78,.85,1]:[.055,.09,.13,1];vector(state.clear,color);
      assert.ok(shot.center.every((v,i)=>Math.abs(v-bg[i])<=2));
      if(c.id==='empty-light')assert.ok(row.console.some(x=>x==='QA empty 0 camera'));
     }
     if(c.id==='dev-baseline'){
      baseline=state;baselineImage=await fs.readFile(path.join(output,shot.file));
      assert.equal(state.meshes.length,1);assert.equal(row.title,firstSceneTitle);
      await drag(page,canvas);
      await page.waitForFunction(initial=>{const v=window.__qaReadScene().orbit;return Math.abs(v[0]-initial[0])+Math.abs(v[1]-initial[1])>.01;},state.orbit);
      row.orbitAfterDrag=(await read()).orbit;
      row.files.push(await sample(page,canvas,c.id+'-orbit.png',bg));
     }else if(c.id==='dev-title'){
      assert.equal(row.title,'QA — Geometry Lab');assert.deepEqual(state.meshes,baseline.meshes);assert.deepEqual(state.orbit,baseline.orbit);
      assert.deepEqual(await fs.readFile(path.join(output,shot.file)),baselineImage,'Changing only HTML title must not change rendered scene');
     }else if(c.id==='no-resize'){
      const lifecycle=()=>page.evaluate(()=>window.__qaResize());
      const measure=async(name,width,height)=>{
       const previous=(await read()).frames;await page.setViewportSize({width,height});
       await page.waitForFunction(([w,h,f])=>{const s=window.__qaReadScene();return s.css[0]===w&&s.css[1]===h&&s.frames>=f+4;},[width,height,previous]);
       const s=await read(),life=await lifecycle();
       assert.deepEqual(s.meshes,state.meshes);vector(s.orbit,state.orbit);
       vector([s.engine.renderWidth,s.engine.renderHeight],s.buffer);assert.equal(life.loops,1);
       row.files.push(await sample(page,canvas,'no-resize-'+name+'.png',bg));
       return {name,css:s.css,buffer:s.buffer,life,bufferMatchesCSS:s.css.every((v,i)=>v===s.buffer[i])};
      };
      const initial=await lifecycle();assert.equal(initial.entries,0);
      row.resizeSubscription={initial:{css:state.css,buffer:state.buffer,life:initial}};
      const omitted=await measure('omitted',720,620);assert.equal(omitted.life.entries,0);
      // The lesson explicitly permits backend-driven buffer changes even without our listener.
      row.resizeSubscription.omitted=omitted;
      await page.evaluate(()=>window.__qaRestoreResize());
      const restored=await measure('restored',860,660);assert.ok(restored.life.entries>0);vector(restored.buffer,restored.css);
      row.resizeSubscription.restored=restored;
      row.resizeSubscription.original=await measure('original',1000,800);vector(row.resizeSubscription.original.buffer,state.buffer);
     }else if(c.id==='mesh-example'){
      assert.equal(state.meshes.length,2);
      const [a,b]=state.meshes;vector(a.local,[1.5,1.5,1.5]);vector(a.world,[3,3,3]);vector(b.world,[.75,.75,.75]);close(a.min[0]-b.max[0],.625);
      row.projectedX=await page.evaluate(()=>window.__qaMeshProjection());
      assert.ok(row.projectedX.flat().every(Number.isFinite));
      assert.ok(row.projectedX[1][1]<row.projectedX[0][0],'Example cubes must have nonoverlapping projected bounds');
      assert.notEqual(a.material,b.material);
      assert.ok(shot.orange>10&&shot.teal>20,'Both example cubes must be distinguishable in the rendered frame');
     }else if(c.id==='mesh-independent'){
      assert.equal(state.meshes.length,2);
      const [a,b]=state.meshes;vector(a.local,[1,1,1]);vector(b.local,[2,2,2]);vector(a.world,[2,2,2]);vector(b.world,[2,2,2]);
      vector(a.scale,[2,2,2]);vector(b.scale,[1,1,1]);close(b.min[0]-a.max[0],2);assert.notEqual(a.material,b.material);
      assert.ok(shot.orange>20&&shot.teal>20,'Both independent objects must contribute distinct colored pixels');
     }else if(c.id==='disabled-mesh'){
      assert.equal(state.meshes.length,1);assert.equal(state.meshes[0].enabled,false);assert.equal(state.lights[0].enabled,true);
     }else if(c.id==='disabled-light'){
      assert.equal(state.meshes.length,1);assert.equal(state.meshes[0].enabled,true);assert.equal(state.lights[0].enabled,false);
      assert.notDeepEqual(await fs.readFile(path.join(output,shot.file)),baselineImage);
     }else if(c.id==='no-input'){
      await drag(page,canvas);await page.waitForTimeout(500);vector((await read()).orbit,state.orbit);
     }else if(c.id==='second-mesh'){
      assert.equal(state.meshes.length,2);assert.equal(c.main,data.cases[0].main);
      const readMinimal=()=>page.evaluate(()=>window.__qaMinimal());
      const initial=await readMinimal();
      assert.equal(initial.loops,1);assert.equal(initial.scenes,1);assert.equal(initial.meshes,2);
      assert.equal(initial.separate,true);assert.equal(initial.identities,true);
      vector(initial.firstColor,[.22,.72,.63]);vector(initial.secondColor,[1,.35,.08]);
      assert.ok(shot.orange>10&&shot.teal>20,'Both independently colored meshes must be visible');
      await page.evaluate(()=>window.__qaChangeSecondColor());
      await page.waitForFunction(frame=>window.__qaMinimal().frames>frame,initial.frames);
      const after=await readMinimal();
      vector(after.firstColor,initial.firstColor);vector(after.secondColor,[.2,.3,.9]);
      assert.equal(after.loops,1);assert.equal(after.scenes,1);assert.equal(after.meshes,2);
      assert.equal(after.identities,true);assert.equal(after.separate,true);
      assert.deepEqual((await read()).meshes,state.meshes);
      row.minimalApp={initial,after};
      row.files.push(await sample(page,canvas,'second-mesh-independent-color.png',bg));
     }else if(c.id==='engine-aa-off'){
      assert.equal(state.engine.scenes,1);assert.equal(state.engine.antialias,false);
      assert.equal(state.engine.webGL,baseline.engine.webGL);assert.deepEqual(state.buffer,baseline.buffer);assert.deepEqual(state.orbit,baseline.orbit);
      assert.deepEqual(state.meshes,baseline.meshes);
      row.comparison={requested:[true,false],actual:[baseline.engine.antialias,state.engine.antialias],render:[state.engine.renderWidth,state.engine.renderHeight],pixelFiles:['dev-baseline.png',shot.file]};
     }else if(['math-space','math-axes','math-motion'].includes(c.id)){
      const readPositions=async()=>Object.fromEntries((await read()).meshes.map(m=>[m.name,m.position]));
      const awaitFrame=async()=>{
       const frames=(await read()).frames;
       await page.waitForFunction(frames=>window.__qaReadScene().frames>frames,frames);
      };
      const click=async id=>{await page.locator('#qa-'+id).click();await awaitFrame();};
      const capture=async name=>row.files.push(await sample(page,canvas,c.id+'-'+name+'.png',bg));
      const orbit=async()=>{
       const before=await read(),positions=await readPositions();
       await drag(page,canvas);
       await page.waitForFunction(initial=>{const v=window.__qaReadScene().orbit;return Math.abs(v[0]-initial[0])+Math.abs(v[1]-initial[1])>.01;},before.orbit);
       await awaitFrame();
       assert.deepEqual(await readPositions(),positions);
       const after=await read();row.orbitEvidence={before:before.orbit,after:after.orbit,positions};
       await capture('orbit');
      };
      if(c.id==='math-space'){
       const positions=await readPositions();
       assert.deepEqual(positions,{O:[0,0,0],depth:[0,0,2],height:[0,2,0]});
       vector(state.orbit,[-Math.PI/4,Math.PI/3,10]);
       row.projections={XY:Object.values(positions).map(([x,y])=>[x,y]),XZ:Object.values(positions).map(([x,y,z])=>[x,z])};
       assert.deepEqual(row.projections,{XY:[[0,0],[0,0],[0,2]],XZ:[[0,0],[0,2],[0,0]]});
       await orbit();
      }else if(c.id==='math-axes'){
       const expected={NE:[2,0,2],NW:[-2,0,2],SW:[-2,0,-2],SE:[2,0,-2]};
       assert.deepEqual(await readPositions(),expected);
       row.positionsBefore=await readPositions();
       await click('lift');assert.deepEqual(await readPositions(),{...expected,NE:[2,2,2]});
       row.positionsAfter=await readPositions();await capture('lifted');await orbit();
      }else{
       const math=()=>page.evaluate(()=>window.__qaMath());
       await click('copy');
       const copied=await math();assert.deepEqual(copied.spawn,[1,0,2]);assert.deepEqual(copied.copy,[1,0,0]);assert.equal(copied.identity,true);
       assert.deepEqual((await readPositions()).second,[1,0,-3]);
       row.copyEvidence={...copied,position:(await readPositions()).second};await capture('copied');
       await click('start');assert.deepEqual((await readPositions()).subject,[0,0,0]);
       row.moves=[];
       for(const [i,expected] of [[2,0,0],[2,1,-1],[0,1,2]].entries()){
        await click('next');assert.deepEqual((await readPositions()).subject,expected);assert.deepEqual((await math()).original,[0,0,0]);row.moves.push(expected);await capture('move-'+(i+1));
       }
       await click('undo');
       const undone=await math();
       assert.deepEqual(undone.undoEvidence,{before:[0,1,2],total:[0,1,2],calculated:[0,0,0],unchanged:[0,1,2],restored:[0,0,0]});
       assert.deepEqual((await readPositions()).subject,[0,0,0]);
       assert.deepEqual(undone.original,[0,0,0]);
       row.undoEvidence=undone.undoEvidence;await capture('undo');
       row.angles=[];
       const x=.55*2/3,y=.93*2/3,diagonal=x/Math.sqrt(2);
       for(const [button,expected,offset] of [['minus90',-Math.PI/2,[0,y,x]],['zero',0,[x,y,0]],['45',Math.PI/4,[diagonal,y,-diagonal]],['45',Math.PI/4,[diagonal,y,-diagonal]],['180',Math.PI,[-x,y,0]]]){
        await click(button);const measured=await math();close(measured.rotation,expected);
        assert.equal(measured.markerEnabled,true);vector(measured.markerOffset,offset);
        assert.deepEqual((await readPositions()).subject,[0,0,0]);
        row.angles.push({button,actual:measured.rotation,markerOffset:measured.markerOffset});
        await capture('angle-'+row.angles.length);assert.ok(row.files.at(-1).orange>0,'Orientation marker must be visible');
       }
      }





     }else if(c.id==='independent-lunar-outpost'){
      await auditIndependentOutpost({page,canvas,row,c,bg,output,identity,sample,drag,close,vector});
      await auditCleanOutpost({browser,preview,dir:path.join(root,c.id),row,c,data,output,identity,sample,bg});
     }else if(c.id==='practice-relay-reproduce'){
      const reproduce=()=>page.evaluate(()=>window.__qaReproduce());
      const life=()=>page.evaluate(()=>window.__qaReproduceLife());
      const click=id=>page.locator('#qa-'+id).click();
      const waitFrames=async()=>{const f=(await life()).completed;await page.waitForFunction(f=>window.__qaReproduceLife().completed>=f+5,f);};
      const initial=await reproduce();
      const byName=m=>Object.fromEntries(m.meshes.map(mesh=>[mesh.name,mesh]));
      const margins=m=>{const b=byName(m);return {edge:b.deck.max[0]-b.mast.max[0],body:b.mast.min[0]-b.body.max[0],roof:b.mast.min[0]-b.roof.max[0],roofY:b.roof.min[1]-b.body.max[1],mastSupport:b.mast.min[1]-b.deck.max[1],beaconContact:b.beacon.min[1]-b.mast.max[1]};};
      const invariant=m=>{
       assert.equal(m.identities,true);assert.equal(m.panelShared,true);assert.equal(m.sceneCount,1);assert.equal(m.meshCount,8);assert.equal(m.materialCount,initial.materialCount);assert.equal(m.loops,1);assert.equal(m.lights.same,true);
       for(const mesh of m.meshes){const orig=byName(initial)[mesh.name];assert.equal(mesh.vertices,orig.vertices);assert.equal(mesh.indices,orig.indices);assert.equal(mesh.material,orig.material);}
      };
      const geometry=m=>{
       const b=byName(m),g=margins(m);vector(b.deck.min,[-3,0,-2]);vector(b.deck.max,[3,.4,2]);vector(b.body.min,[-1.2,.4,-1.2]);vector(b.body.max,[1.2,2.4,1.2]);vector(b.roof.min,[-1.4,2.4,-1.4]);vector(b.roof.max,[1.4,2.7,1.4]);vector(b.mast.min,[1.7,.4,-.3]);vector(b.mast.max,[2.3,2.9,.3]);vector(b.beacon.min,[1.8,2.9,-.2]);vector(b.beacon.max,[2.2,3.3,.2]);vector(b.door.position,[0,1.075,-1.23]);vector(b['panel-left'].position,[-.8,1.75,-1.23]);vector(b['panel-right'].position,[.8,1.75,-1.23]);
       close(g.edge,.7);close(g.body,.5);close(g.roof,.3);close(g.roofY,0);close(g.mastSupport,0);close(g.beaconContact,0);
      };
      const capture=async(name,m)=>{const shot=await sample(page,canvas,c.id+'-'+name+'.png',bg);assert.ok(shot.foreground>50&&shot.colors>5);row.files.push(shot);return {name,state:m,margins:margins(m),file:shot.file};};
      row.reproduction={reference:{kind:'educational reference, separate visual-audit BEG-V071',review:'Pending side-by-side human inspection; no pixel similarity criterion'},hypotheses:['Rectangular platform with centered cuboid and overhanging roof','Mast to the right in world X, beacon tangent to mast','Door and symmetric panels on negative Z facade','Perspective view of front and side with visible roof','Directional key plus cool fill and lit beacon'],assumptions:['Known dimensions from prior lessons; not inferred exact dimensions from one projection','Initial width and roof offset are deliberate diagnostic hypotheses','Final X=2 instead of 1.75 provides additional roof clearance','Camera and illumination are independently selected approximations'],iterations:[]};
      invariant(initial);const start=margins(initial);close(start.edge,-.2);close(start.roofY,.15);
      row.reproduction.initial=await capture('initial',initial);
      await click('geometry');await waitFrames();const fixed=await reproduce();invariant(fixed);geometry(fixed);
      assert.deepEqual(fixed.camera,initial.camera);assert.deepEqual(fixed.lights,initial.lights);assert.deepEqual(fixed.materials,initial.materials);
      assert.deepEqual(fixed.config.camera,initial.config.camera);assert.deepEqual(fixed.config.appearance,initial.config.appearance);
      row.reproduction.iterations.push({...await capture('geometry',fixed),changed:['deckWidth','roofOffset','mastHeight'],reason:'Correct deck overhang, roof contact and beacon height'});
      row.reproduction.diagnosis={symptom:'Mast protrudes beyond the narrow deck; roof floats',hypothesis:'Incorrect deck width and roof offset',measurement:start,correction:{deckWidth:6,roofOffset:0},recheck:margins(fixed)};
      await click('camera');await waitFrames();const viewed=await reproduce();invariant(viewed);geometry(viewed);
      assert.deepEqual(viewed.meshes,fixed.meshes);assert.deepEqual(viewed.lights,fixed.lights);assert.deepEqual(viewed.materials,fixed.materials);
      assert.deepEqual(viewed.config.geometry,fixed.config.geometry);assert.deepEqual(viewed.config.appearance,fixed.config.appearance);
      vector(viewed.camera.orbit,[-65*Math.PI/180,56*Math.PI/180,12.5]);vector(viewed.camera.target,[0,1.4,0]);close(viewed.camera.fov,.8);
      assert.notDeepEqual(viewed.camera.view,fixed.camera.view);
      row.reproduction.iterations.push({...await capture('camera',viewed),changed:['alpha','beta','radius'],reason:'See front, right side, roof and mast from an oblique view'});
      await click('appearance');await waitFrames();const final=await reproduce();invariant(final);geometry(final);
      assert.deepEqual(final.meshes,viewed.meshes);assert.deepEqual(final.camera,viewed.camera);assert.deepEqual(final.config.geometry,viewed.config.geometry);assert.deepEqual(final.config.camera,viewed.config.camera);
      close(final.lights.key,.9);close(final.lights.fill,.4);const az=-40*Math.PI/180;vector(final.lights.direction,[Math.sin(az)/Math.SQRT2,-1/Math.SQRT2,Math.cos(az)/Math.SQRT2]);
      vector(final.materials.find(m=>m.name==='body-surface').diffuse,[82/255,127/255,150/255]);vector(final.materials.find(m=>m.name==='beacon-surface').emissive,[228/255,96/255,66/255]);
      assert.notDeepEqual(final.materials,viewed.materials);
      row.reproduction.iterations.push({...await capture('appearance',final),changed:['key','fill','azimuth','body','beacon'],reason:'Restore cool body, directional contrast and emissive beacon'});
      row.reproduction.overview=await capture('overview',final);
      row.reproduction.heightTransfer=[];
      for(const [index,[action,height]] of [['tall',3],['tall',3],['short',2.5]].entries()){
       await click(action);await waitFrames();const m=await reproduce();invariant(m);const b=byName(m),g=margins(m);
       close(m.config.geometry.mastHeight,height);vector(b.mast.position,[2,.4+height/2,0]);vector(b.mast.min,[1.7,.4,-.3]);vector(b.mast.max,[2.3,.4+height,.3]);vector(b.beacon.position,[2,.6+height,0]);vector(b.beacon.min,[1.8,.4+height,-.2]);vector(b.beacon.max,[2.2,.8+height,.2]);
       close(g.mastSupport,0);close(g.beaconContact,0);close(g.body,.5);close(g.roof,.3);close(g.edge,.7);
       for(const name of Object.keys(b).filter(n=>n!=='mast'&&n!=='beacon'))assert.deepEqual(b[name],byName(final)[name]);
       assert.deepEqual(m.camera,final.camera);assert.deepEqual(m.lights,final.lights);assert.deepEqual(m.materials,final.materials);
       row.reproduction.heightTransfer.push(await capture('height-'+index,m));
      }
      assert.deepEqual(row.reproduction.heightTransfer[0].state.meshes,row.reproduction.heightTransfer[1].state.meshes);
      assert.deepEqual(row.reproduction.heightTransfer[2].state.meshes,final.meshes);
      await click('badGap');await waitFrames();const badGap=await reproduce();invariant(badGap);
      const bad=margins(badGap);close(bad.body,.2);close(bad.roof,0);assert.ok(bad.roof<.05);close(bad.mastSupport,0);close(bad.beaconContact,0);
      assert.deepEqual(badGap.camera,final.camera);assert.deepEqual(badGap.lights,final.lights);assert.deepEqual(badGap.materials,final.materials);
      const faultShot=await capture('roof-clearance-fault',badGap);
      await click('goodGap');await waitFrames();const goodGap=await reproduce();invariant(goodGap);geometry(goodGap);assert.deepEqual(goodGap.config,final.config);assert.deepEqual(goodGap.meshes,final.meshes);
      const fixedShot=await capture('roof-clearance-restored',goodGap);assert.deepEqual(await fs.readFile(path.join(output,fixedShot.file)),await fs.readFile(path.join(output,row.reproduction.overview.file)));
      row.reproduction.clearanceDiagnosis={symptom:'Insufficient clearance between mast and roof despite valid body gap',hypothesis:'Mast X was reduced to 1.7',measurement:bad,correction:{mastX:2},recheck:margins(goodGap),files:[faultShot.file,fixedShot.file]};
      await click('alternate');await waitFrames();const alternate=await reproduce();invariant(alternate);geometry(alternate);assert.deepEqual(alternate.meshes,final.meshes);assert.deepEqual(alternate.materials,final.materials);assert.deepEqual(alternate.lights,final.lights);assert.notDeepEqual(alternate.camera.view,final.camera.view);row.reproduction.alternate=await capture('alternate',alternate);
      await click('overview');await waitFrames();const restored=await reproduce();assert.deepEqual(restored.camera,final.camera);const restoredShot=await capture('restored',restored);assert.deepEqual(await fs.readFile(path.join(output,restoredShot.file)),await fs.readFile(path.join(output,row.reproduction.overview.file)));
      await drag(page,canvas);await page.waitForFunction(v=>{const c=window.__qaReproduce().camera.orbit;return Math.abs(c[0]-v[0])+Math.abs(c[1]-v[1])>.01;},final.camera.orbit);await waitFrames();const dragged=await reproduce();invariant(dragged);geometry(dragged);assert.deepEqual(dragged.materials,final.materials);assert.deepEqual(dragged.lights,final.lights);row.reproduction.drag=await capture('dragged',dragged);
      await click('overview');await waitFrames();const before=await reproduce();await page.setViewportSize({width:820,height:650});await page.waitForFunction(old=>{const m=window.__qaReproduce();return m.buffer[0]!==old.buffer[0]&&m.resizeCalls>old.resizeCalls;},{buffer:before.buffer,resizeCalls:before.resizeCalls});await waitFrames();const resized=await reproduce();invariant(resized);geometry(resized);assert.deepEqual(resized.meshes,before.meshes);row.reproduction.resize=await capture('resized',resized);
      await click('close');const closed=await life();assert.equal(closed.disposed,true);assert.equal(closed.sceneDisposals,1);assert.equal(closed.engineDisposals,1);assert.equal(closed.loops,0);await click('close');await click('geometry');await page.evaluate(()=>window.dispatchEvent(new Event('resize')));await page.waitForTimeout(300);assert.deepEqual(await life(),closed);row.disposeEvidence={closed,after:await life()};
      await fs.writeFile(path.join(output,row.sourceArtifact,'reconstruction-report.json'),JSON.stringify({sha:identity.sha,...row.reproduction,disposeEvidence:row.disposeEvidence},null,2));
     }else if(c.id==='practice-relay-camera-light'){
      const presentation=()=>page.evaluate(()=>window.__qaPresentation());
      const life=()=>page.evaluate(()=>window.__qaArchitectureLifecycle());
      const click=id=>page.locator('#qa-'+id).click();
      const waitFrames=async()=>{const f=(await life()).completed;await page.waitForFunction(f=>window.__qaArchitectureLifecycle().completed>=f+5,f);};
      const initial=await presentation();
      const degrees=n=>n*Math.PI/180;
      const expectedDirection=[.4,-1,.6].map(v=>v/Math.hypot(.4,1,.6));
      const invariant=(m,sameSize=true)=>{
       assert.deepEqual(m.architecture.meshes,initial.architecture.meshes);assert.deepEqual(m.materials,initial.materials);
       assert.equal(m.architecture.identities,true);assert.equal(m.architecture.sceneCount,1);assert.equal(m.architecture.meshCount,8);assert.equal(m.architecture.materialCount,initial.architecture.materialCount);assert.equal(m.architecture.loops,1);assert.equal(m.lights.sameReferences,true);assert.equal(m.architecture.lightCount,2);
       if(sameSize){assert.deepEqual(m.architecture.buffer,initial.architecture.buffer);assert.deepEqual(m.architecture.css,initial.architecture.css);}
       assert.equal(m.camera.vertical,true);assert.equal(m.camera.perspective,true);close(m.camera.fov,.8);
       const [width,height]=m.architecture.buffer;
       for(const mesh of m.projected){assert.equal(mesh.corners.length,8);for(const [x,y,z] of mesh.corners){assert.ok(x>=12&&x<=width-12&&y>=12&&y<=height-12&&z>=0&&z<=1,'Projected AABB outside safe frame: '+JSON.stringify({mesh:mesh.name,x,y,z,width,height}));}}
      };
      const checkView=(m,alpha,beta,radius,target=[0,1.4,0])=>{close(m.camera.alpha,degrees(alpha));close(m.camera.beta,degrees(beta));close(m.camera.radius,radius);vector(m.camera.target,target);};
      const checkLight=(m,k,f,direction=expectedDirection)=>{close(m.lights.key.intensity,k);close(m.lights.fill.intensity,f);vector(m.lights.key.direction,direction);assert.ok(m.lights.key.enabled&&m.lights.fill.enabled);vector(m.lights.key.diffuse,initial.lights.key.diffuse);vector(m.lights.fill.diffuse,initial.lights.fill.diffuse);vector(m.lights.fill.ground,initial.lights.fill.ground);};
      const capture=async(name,m,patches=false)=>{
       const file=c.id+'-'+name+'.png',png=await canvas.screenshot({path:path.join(output,file)});row.files.push({file});
       if(!patches)return {file};
       const rgb=await page.evaluate(async({data,points,buffer})=>{
        const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
        const surface=document.createElement('canvas');surface.width=image.width;surface.height=image.height;
        const ctx=surface.getContext('2d');ctx.drawImage(image,0,0);
        return Object.fromEntries(Object.entries(points).map(([name,[px,py]])=>{
         const x=Math.round(px*image.width/buffer[0]),y=Math.round(py*image.height/buffer[1]);
         const bytes=ctx.getImageData(x-3,y-3,7,7).data;const channels=[[],[],[]];
         for(let i=0;i<bytes.length;i+=4)for(let k=0;k<3;k++)channels[k].push(bytes[i+k]);
         return [name,channels.map(c=>c.sort((a,b)=>a-b)[24])];
        }));
       },{data:png.toString('base64'),points:m.patches,buffer:m.architecture.buffer});
       return {file,rgb};
      };
      row.presentation={views:[],lighting:[]};
      for(const [name,alpha,beta,radius] of [['overview',-67,58,12.5],['facade',-90,90,12],['above',-65,32,13]]){
       await click(name);await waitFrames();const m=await presentation();invariant(m);checkView(m,alpha,beta,radius);checkLight(m,.85,.5);
       assert.deepEqual(m.lights,initial.lights);row.presentation.views.push({name,state:m,...await capture(name,m)});
      }
      assert.equal(new Set(row.presentation.views.map(v=>JSON.stringify(v.state.camera.view))).size,3);
      const viewFiles=await Promise.all(row.presentation.views.map(v=>fs.readFile(path.join(output,v.file))));assert.ok(!viewFiles[0].equals(viewFiles[1])&&!viewFiles[0].equals(viewFiles[2])&&!viewFiles[1].equals(viewFiles[2]));
      await click('overview');await waitFrames();const fixed=await presentation();
      for(const [name,k,f] of [['off',0,0],['key',.85,0],['fill',0,.5],['both',.85,.5]]){
       await click(name);await waitFrames();const m=await presentation();invariant(m);checkView(m,-67,58,12.5);checkLight(m,k,f);assert.deepEqual(m.camera,fixed.camera);assert.deepEqual(m.projected,fixed.projected);
       row.presentation.lighting.push({name,state:m,...await capture(name,m,true)});
      }
      const intensity=rgb=>rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
      const metrics=Object.fromEntries(row.presentation.lighting.map(s=>[s.name,{facade:intensity(s.rgb.facade),side:intensity(s.rgb.side)}]));
      row.presentation.luminance=metrics;
      assert.ok(metrics.key.facade>metrics.off.facade+10,'Key illuminates facade');
      assert.ok(metrics.key.facade>metrics.key.side+10,'Directional key produces face contrast');
      assert.ok(metrics.fill.side>metrics.off.side+5,'Fill illuminates shadow side');
      assert.ok(metrics.both.side>metrics.key.side+5,'Adding fill improves shadow-side readability');
      assert.ok(metrics.both.facade>metrics.key.facade+5,'Fill also contributes to lit face');
      assert.ok(metrics.both.facade>metrics.both.side+5,'Key/fill retains face contrast');
      assert.deepEqual(await fs.readFile(path.join(output,row.presentation.views[0].file)),await fs.readFile(path.join(output,row.presentation.lighting[3].file)));
      // Adapt the camera to a narrow viewport without stretching or changing the station.
      const originalViewport=page.viewportSize();
      await page.setViewportSize({width:600,height:850});
      await page.waitForFunction(old=>{const s=window.__qaPresentation().architecture;return s.buffer[0]!==old[0]&&s.buffer[0]/s.buffer[1]<.85;},initial.architecture.buffer);
      await waitFrames();const narrow=await presentation();checkView(narrow,-67,58,12.5);
      assert.deepEqual(narrow.architecture.meshes,initial.architecture.meshes);assert.deepEqual(narrow.materials,initial.materials);
      const narrowShot=await capture('portrait-original-radius',narrow);
      await click('portrait');await waitFrames();const fitted=await presentation();invariant(fitted,false);checkView(fitted,-67,58,20);checkLight(fitted,.85,.5);
      assert.deepEqual(fitted.architecture.buffer,narrow.architecture.buffer);assert.equal(fitted.camera.fov,narrow.camera.fov);
      row.presentation.portrait={original:{state:narrow,...narrowShot},fitted:{state:fitted,...await capture('portrait-fitted',fitted)}};
      await page.setViewportSize(originalViewport);
      await page.waitForFunction(old=>{const s=window.__qaPresentation().architecture;return s.buffer[0]===old[0]&&s.buffer[1]===old[1];},initial.architecture.buffer);
      await click('overview');await waitFrames();const wideRestored=await presentation();invariant(wideRestored);checkView(wideRestored,-67,58,12.5);checkLight(wideRestored,.85,.5);
      const wideShot=await capture('wide-restored',wideRestored);
      assert.deepEqual(await fs.readFile(path.join(output,wideShot.file)),viewFiles[0]);
      row.presentation.portrait.restored={state:wideRestored,...wideShot};
      // Execute the exact MDX example separately from the independent chosen setup.
      await click('lesson');await waitFrames();const lesson=await presentation();invariant(lesson);checkView(lesson,-60,55,12,[0,1.2,0]);
      checkLight(lesson,1,.35,[-.5,-Math.SQRT1_2,.5]);row.presentation.lesson={state:lesson,...await capture('lesson',lesson)};
      await click('overview');await click('both');await waitFrames();
      const before=await presentation();await drag(page,canvas);
      await page.waitForFunction(v=>{const c=window.__qaPresentation().camera;return Math.abs(c.alpha-v[0])+Math.abs(c.beta-v[1])>.01;},[before.camera.alpha,before.camera.beta]);
      await waitFrames();const moved=await presentation();
      assert.notDeepEqual(moved.camera.view,before.camera.view);assert.deepEqual(moved.architecture.meshes,before.architecture.meshes);assert.deepEqual(moved.materials,before.materials);assert.deepEqual(moved.lights,before.lights);
      row.presentation.input={before,moved,...await capture('dragged',moved)};
      await click('overview');await click('both');await waitFrames();const restored=await presentation();invariant(restored);checkView(restored,-67,58,12.5);checkLight(restored,.85,.5);
      const restore=await capture('restored',restored);assert.deepEqual(await fs.readFile(path.join(output,restore.file)),viewFiles[0]);row.presentation.restored={state:restored,...restore};
      await click('close');const closed=await life();assert.equal(closed.disposed,true);assert.equal(closed.sceneDisposals,1);assert.equal(closed.engineDisposals,1);assert.equal(closed.loops,0);
      await click('close');await click('overview');await click('key');await page.waitForTimeout(300);assert.deepEqual(await life(),closed);row.disposeEvidence={closed,after:await life()};
     }else if(c.id==='practice-relay-architecture'){
      const readArchitecture=()=>page.evaluate(()=>window.__qaArchitecture());
      const life=()=>page.evaluate(()=>window.__qaArchitectureLifecycle());
      const click=id=>page.locator('#qa-'+id).click();
      const waitFrames=async()=>{const f=(await life()).completed;await page.waitForFunction(f=>window.__qaArchitectureLifecycle().completed>=f+5,f);};
      const initial=await readArchitecture();
      assert.equal(initial.example.length,2);for(const [i,y] of [2.55,3.05].entries()){assert.equal(initial.example[i].sameScene,true);close(initial.example[i].roofY,y);}
      const check=async(height)=>{
       const m=await readArchitecture(),b=Object.fromEntries(m.meshes.map(mesh=>[mesh.name,mesh]));
       assert.deepEqual(Object.keys(b),['deck','body','roof','mast','beacon','door','panel-left','panel-right']);
       vector(b.deck.min,[-3,0,-2]);vector(b.deck.max,[3,.4,2]);
       vector(b.body.min,[-1.2,.4,-1.2]);vector(b.body.max,[1.2,.4+height,1.2]);
       vector(b.roof.min,[-1.4,.4+height,-1.4]);vector(b.roof.max,[1.4,.7+height,1.4]);vector(b.roof.position,[0,.55+height,0]);
       close(b.roof.min[1]-b.body.max[1],0);close(b.body.min[1]-b.deck.max[1],0);
       for(const axis of [0,2]){close(b.body.min[axis]-b.roof.min[axis],.2);close(b.roof.max[axis]-b.body.max[axis],.2);}
       vector(b.mast.min,[-2.55,.4,-.3]);vector(b.mast.max,[-1.95,2.9,.3]);vector(b.beacon.min,[-2.45,2.9,-.2]);vector(b.beacon.max,[-2.05,3.3,.2]);
       const gap=b.roof.min[0]-b.mast.max[0];close(gap,.55);assert.ok(gap>=.05);close(b.mast.min[0]-b.deck.min[0],.45);
       vector(b.door.position,[0,1.075,-1.23]);vector(b.door.min,[-.35,.4,-1.29]);vector(b.door.max,[.35,1.75,-1.17]);
       for(const [name,x] of [['panel-left',-.8],['panel-right',.8]]){const p=b[name];vector(p.position,[x,1.75,-1.23]);vector(p.min,[x-.21,1.54,-1.27]);vector(p.max,[x+.21,1.96,-1.19]);}
       for(const name of ['door','panel-left','panel-right']){assert.ok(b[name].min[2]<b.body.min[2]&&b[name].max[2]>b.body.min[2]);}
       close(b.body.min[2]-b.door.min[2],.09);close(b.door.max[2]-b.body.min[2],.03);close(b.body.min[2]-b['panel-left'].min[2],.07);close(b['panel-left'].max[2]-b.body.min[2],.01);
       assert.equal(m.identities,true);assert.equal(m.panelShared,true);assert.equal(m.distinctSurfaces,7);assert.equal(new Set(m.meshes.map(mesh=>mesh.material)).size,7);
       assert.equal(m.sceneCount,1);assert.equal(m.meshCount,8);assert.equal(m.materialCount,initial.materialCount);assert.equal(m.lightCount,2);assert.equal(m.loops,1);
       for(const mesh of m.meshes){const baseline=initial.meshes.find(x=>x.name===mesh.name);assert.equal(mesh.vertices,baseline.vertices);assert.equal(mesh.indices,baseline.indices);}
       return {state:m,roofGap:gap};
      };
      row.architecture={states:[],resize:[],example:initial.example};
      const capture=async name=>{const shot=await sample(page,canvas,c.id+'-'+name+'.png',bg);assert.ok(shot.foreground>50&&shot.colors>5);row.files.push(shot);return shot.file;};
      for(const [height,action] of [[2,'reset'],[2.5,'tall'],[2.5,'tall'],[2,'reset']]){
       await click(action);await click('overview');await waitFrames();const overview=await check(height);
       const overviewFile=await capture('overview-'+row.architecture.states.length);
       await click('facade');await waitFrames();const facade=await check(height);close(facade.state.orbit[0],-Math.PI/2);close(facade.state.orbit[1],Math.PI/2);
       assert.deepEqual(facade.state.meshes,overview.state.meshes);
       const facadeFile=await capture('facade-'+row.architecture.states.length);
       row.architecture.states.push({height,overview,facade,overviewFile,facadeFile});
      }
      const first=row.architecture.states[0],last=row.architecture.states.at(-1);
      for(const mode of ['overview','facade']){
       const firstTall=row.architecture.states[1][mode].state,repeatedTall=row.architecture.states[2][mode].state;
       assert.deepEqual(firstTall.meshes,repeatedTall.meshes);assert.equal(firstTall.materialCount,repeatedTall.materialCount);assert.equal(firstTall.meshCount,repeatedTall.meshCount);
      }
      for(const mode of ['overview','facade']){assert.deepEqual(first[mode].state.meshes,last[mode].state.meshes);assert.deepEqual(await fs.readFile(path.join(output,first[mode+'File'])),await fs.readFile(path.join(output,last[mode+'File'])));}
      await click('overview');await waitFrames();const before=await readArchitecture();
      await page.setViewportSize({width:820,height:650});
      await page.waitForFunction(old=>{const s=window.__qaArchitecture();return s.css[0]!==old.css[0]&&s.buffer[0]!==old.buffer[0]&&s.resizeCalls>old.resizeCalls;},{css:before.css,buffer:before.buffer,resizeCalls:before.resizeCalls});
      await waitFrames();const resized=await check(2);assert.deepEqual(resized.state.meshes,before.meshes);row.architecture.resize.push({before,resized,file:await capture('resized')});
      // A single explicit resize dispatch must reach exactly one registered handler.
      const count=(await life()).resizeCalls;await page.evaluate(()=>window.dispatchEvent(new Event('resize')));assert.equal((await life()).resizeCalls,count+1);
      await page.reload({waitUntil:'load'});
      await page.waitForFunction(()=>window.__qaArchitectureLifecycle?.().completed>=5,undefined,{timeout:60000});
      const pagehide=JSON.parse(await page.evaluate(()=>sessionStorage.getItem('qa-architecture-pagehide')));
      assert.ok(pagehide);assert.equal(pagehide.disposed,true);assert.equal(pagehide.sceneDisposals,1);assert.equal(pagehide.engineDisposals,1);assert.equal(pagehide.loops,0);
      const reopened=await check(2);assert.deepEqual(reopened.state.meshes,initial.meshes);assert.equal(reopened.state.sceneDisposals,0);assert.equal(reopened.state.engineDisposals,0);row.architecture.reload={pagehide,reopened,file:await capture('reopened')};
      await click('close');const closed=await life();assert.equal(closed.disposed,true);assert.equal(closed.sceneDisposals,1);assert.equal(closed.engineDisposals,1);assert.equal(closed.loops,0);
      await click('close');await click('tall');await page.evaluate(()=>window.dispatchEvent(new Event('resize')));await page.waitForTimeout(300);assert.deepEqual(await life(),closed);row.disposeEvidence={closed,after:await life()};
      await auditArchitectureTabClose({browser,row,c,bg,output,sample,collector:closeCollector});
     }else if(c.id==='practice-relay-geometry'){
      const relay=()=>page.evaluate(()=>window.__qaRelay());
      const click=id=>page.locator('#qa-'+id).click();
      const waitFrames=async()=>{const f=(await read()).frames;await page.waitForFunction(f=>window.__qaReadScene().frames>=f+5,f);};
      const initial=await relay();
      vector(initial.example.position,[1.75,1.65,0]);vector(initial.example.min,[1.45,.4,-.3]);vector(initial.example.max,[2.05,2.9,.3]);
      const check=async(height,x)=>{
       const m=await relay();close(m.height,height);close(m.x,x);
       vector(m.deck.min,[-3,0,-2]);vector(m.deck.max,[3,.4,2]);
       vector(m.body.min,[-1.2,.4,-1.2]);vector(m.body.max,[1.2,2.4,1.2]);
       vector(m.mast.min,[x-.3,.4,-.3]);vector(m.mast.max,[x+.3,.4+height,.3]);vector(m.mast.position,[x,.4+height/2,0]);
       vector(m.beacon.min,[x-.2,.4+height,-.2]);vector(m.beacon.max,[x+.2,.8+height,.2]);vector(m.beacon.position,[x,.6+height,0]);
       close(m.body.min[1]-m.deck.max[1],0);close(m.mast.min[1]-m.deck.max[1],0);close(m.beacon.min[1]-m.mast.max[1],0);
       close(m.gap,Math.abs(x)-1.5);close(m.edge,2.7-Math.abs(x));close(m.depthMargin,1.7);
       assert.equal(m.identities,true);assert.equal(m.meshCount,4);assert.equal(m.materialCount,initial.materialCount);assert.equal(m.sceneCount,1);assert.equal(m.loops,1);
       for(const part of ['deck','body','mast','beacon']){assert.equal(m[part].vertices,initial[part].vertices);assert.equal(m[part].indices,initial[part].indices);assert.ok(m[part].vertices>0&&m[part].indices>0);}
       return m;
      };
      row.relayGeometry={example:initial.example,interval:{min:1.7,max:2.7,minimumGap:.2},heights:[],limits:[]};
      const capture=async(name)=>{const image=await sample(page,canvas,c.id+'-'+name+'.png',bg);assert.ok(image.foreground>50);row.files.push(image);return image.file;};
      for(const [height,button] of [[2.5,'short'],[3,'tall'],[2.5,'short']]){
       await click(button);await click('side');await waitFrames();
       const side=await check(height,-2.25);vector(side.orbit,[-Math.PI/2,Math.PI/2,10]);close(side.gap,.75);close(side.edge,.45);
       const sideFile=await capture('side-'+row.relayGeometry.heights.length);
       await click('top');await waitFrames();
       const top=await check(height,-2.25);vector(top.orbit,[-Math.PI/2,.0001,10]);assert.notDeepEqual(top.view,side.view);
       for(const part of ['deck','body','mast','beacon'])assert.deepEqual(top[part],side[part]);
       const topFile=await capture('top-'+row.relayGeometry.heights.length);
       row.relayGeometry.heights.push({height,side,top,sideFile,topFile});
      }
      const first=row.relayGeometry.heights[0],last=row.relayGeometry.heights[2];
      for(const view of ['side','top']){assert.deepEqual(last[view],first[view]);assert.deepEqual(await fs.readFile(path.join(output,last[view+'File'])),await fs.readFile(path.join(output,first[view+'File'])));}
      // Both signs of X: exercise exact lesson boundaries and the adjacent 0.01-unit violations.
      for(const [button,x,valid] of [['leftNear',-1.7,true],['leftFar',-2.7,true],['leftOverlap',-1.69,false],['leftOutside',-2.71,false],['rightNear',1.7,true],['rightFar',2.7,true],['rightOverlap',1.69,false],['rightOutside',2.71,false],['resetX',-2.25,true]]){
       await click(button);await waitFrames();const m=await check(2.5,x);
       const actualValid=m.gap>=.2-1e-5&&m.edge>=-1e-5&&m.depthMargin>=-1e-5;
       assert.equal(actualValid,valid);
       assert.equal(m.gap>=.2-1e-5,Math.abs(x)>=1.7);
       assert.equal(m.edge>=-1e-5,Math.abs(x)<=2.7);
       row.relayGeometry.limits.push({button,x,valid:actualValid,gap:m.gap,edge:m.edge,file:await capture(button)});
      }
      const life=()=>page.evaluate(()=>window.__qaRelayLifecycle());await click('close');const closed=await life();
      assert.equal(closed.disposed,true);assert.equal(closed.sceneDisposals,1);assert.equal(closed.engineDisposals,1);assert.equal(closed.loops,0);
      await click('close');await click('tall');await click('resetX');await page.waitForTimeout(300);assert.deepEqual(await life(),closed);row.disposeEvidence={closed,after:await life()};
     }else if(c.id==='metrics-independent'){
      const readMetrics=()=>page.evaluate(()=>window.__qaMetrics());
      const click=id=>page.locator('#qa-'+id).click();
      row.metricsEnvironment={platform:os.platform(),arch:os.arch(),cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,browser:browser.version(),userAgent:row.browser,viewport:page.viewportSize(),renderer:'Chromium with ANGLE SwiftShader requested; not a physical GPU benchmark'};
      row.metricsSeries=[];
      let base;
      const capture=async(name,count,button)=>{
       await click(button);const before=await readMetrics();assert.equal(before.count,count);
       await page.waitForFunction(frame=>window.__qaMetrics().completed>=frame+40,before.completed,{timeout:90000});
       // A fresh, user-triggered sample; no screenshot or extra logging during warmup.
       await click('measure');const current=await readMetrics(),m=current.last;
       assert.ok(m&&m.completed>=before.completed+40);assert.equal(m.count,count);assert.ok(m.visible&&m.baselineIntact&&m.extraEnabled);
       assert.equal(m.uniqueExtraGeometry,count);assert.equal(m.meshes,3+count);
       assert.ok(Number.isFinite(m.fps)&&m.fps>0&&Number.isFinite(m.estimatedFrameInterval));close(m.estimatedFrameInterval,1000/m.fps);
       assert.ok(Number.isInteger(m.active)&&m.active>=0&&m.active<=m.meshes);
       assert.ok(Number.isInteger(m.vertices)&&Number.isInteger(m.indices)&&m.vertices>0&&m.indices>0);
       if(!base)base=m;
       assert.equal(m.vertices-base.vertices,count*24);assert.equal(m.indices-base.indices,count*36);
       assert.deepEqual(m.buffer,base.buffer);assert.deepEqual(m.css,base.css);assert.equal(m.scaling,base.scaling);assert.equal(m.version,base.version);
       assert.equal(current.loops,1);
       const display=JSON.parse(await page.locator('#qa-metrics').innerText());assert.deepEqual(display,m);
       const image=await sample(page,canvas,c.id+'-'+name+'.png',bg);row.files.push(image);
       const evidence=c.id+'-'+name+'-report.png';await page.screenshot({path:path.join(output,evidence)});row.files.push({file:evidence});
       return {count,state:m,file:image.file,report:evidence};
      };
      for(let series=1;series<=3;series++){
       const samples=[];
       for(const [count,button] of [[0,'zero'],[100,'hundred'],[200,'twohundred']])samples.push(await capture('series-'+series+'-'+count,count,button));
       row.metricsSeries.push(samples);
      }
      row.metricsReset=await capture('reset',0,'zero');
      row.metricsSummary=[0,100,200].map(count=>{
       const fps=row.metricsSeries.map(series=>series.find(sample=>sample.count===count).state.fps).sort((a,b)=>a-b);
       return {count,samples:fps,min:fps[0],median:fps[1],max:fps[2]};
      });
      assert.equal(row.metricsReset.state.meshes,base.meshes);assert.equal(row.metricsReset.state.vertices,base.vertices);assert.equal(row.metricsReset.state.indices,base.indices);
      await click('close');const closed=await readMetrics();assert.equal(closed.disposed,true);assert.equal(closed.sceneDisposals,1);assert.equal(closed.engineDisposals,1);assert.equal(closed.loops,0);
      await click('close');await click('hundred');await click('measure');await page.waitForTimeout(300);assert.deepEqual(await readMetrics(),closed);row.disposeEvidence={closed,after:await readMetrics()};
     }else if(c.id.startsWith('debugging-')){
      const readDebug=()=>page.evaluate(()=>window.__qaDebug()),initial=await readDebug();
      const click=id=>page.locator('#qa-'+id).click();
      const waitFrames=async()=>{const f=(await read()).frames;await page.waitForFunction(f=>window.__qaReadScene().frames>=f+5,f);};
      row.debugEvidence=[];
      const record=async(name,action,paused=false)=>{
       if(action)await click(action);if(!paused)await waitFrames();
       const m=await readDebug();assert.equal(m.counts.scenes,1);assert.equal(m.counts.lights,1);
       const shot=await sample(page,canvas,c.id+'-'+name+'.png',bg);row.files.push(shot);row.debugEvidence.push({name,state:m,shot});
       return {m,shot};
      };
      if(c.id==='debugging-inspect-objects'){
       const original=await record('inventory','log');
       const experiments=[];
       for(const [action,visible,visibility,alpha,shared] of [['invisible',false,1,1,true],['zeroVisibility',true,0,1,true],['zeroAlpha',true,1,0,false]]){
        const hidden=await record(action,action),second=hidden.m.rows[1];
        assert.deepEqual(hidden.m.totals,[2,48,72]);assert.equal(hidden.m.found,true);assert.equal(hidden.m.sharedMaterial,shared);
        assert.equal(second.enabled,true);assert.equal(second.visible,visible);close(second.visibility,visibility);close(second.alpha,alpha);
        assert.deepEqual(hidden.m.rows[0],original.m.rows[0]);assert.equal(hidden.m.materialRegistered,true);assert.equal(hidden.m.privateRegistered,true);
        const restored=await record(action+'-restored','restoreVisibility');
        assert.deepEqual(restored.m.rows,original.m.rows);assert.deepEqual(restored.m.totals,original.m.totals);assert.deepEqual(restored.m.counts,original.m.counts);
        assert.deepEqual(await fs.readFile(path.join(output,restored.shot.file)),await fs.readFile(path.join(output,original.shot.file)));
        experiments.push({action,hidden: hidden.m,foreground:hidden.shot.foreground});
       }
       const disabled=await record('disabled','disable'),enabled=await record('enabled','enable'),removed=await record('removed','remove');
       for(const experiment of experiments)assert.ok(Math.abs(experiment.foreground-disabled.shot.foreground)<=4,'Only second mesh should be hidden: '+experiment.action);
       row.visibilityTransfer=experiments;
       for(const entry of [original,disabled,enabled]){
        assert.deepEqual(entry.m.totals,[2,48,72]);assert.equal(entry.m.found,true);assert.equal(entry.m.sharedMaterial,true);assert.equal(entry.m.materialRegistered,true);
        assert.equal(entry.m.rows[0].enabled,true);assert.ok(entry.m.rows.every(mesh=>mesh.visible&&mesh.visibility===1&&mesh.vertices===24&&mesh.indices===36));assert.equal(entry.m.counts.cameras,1);assert.equal(entry.m.counts.loops,1);
       }
       assert.equal(original.m.rows[1].enabled,true);assert.equal(disabled.m.rows[1].enabled,false);assert.equal(enabled.m.rows[1].enabled,true);
       assert.deepEqual(removed.m.totals,[1,24,36]);assert.equal(removed.m.found,false);assert.equal(removed.m.materialRegistered,true);assert.deepEqual(removed.m.rows,[original.m.rows[0]]);
       assert.ok(original.shot.foreground>disabled.shot.foreground*1.5);assert.equal(enabled.shot.foreground,original.shot.foreground);assert.equal(removed.shot.foreground,disabled.shot.foreground);
       assert.deepEqual(await fs.readFile(path.join(output,original.shot.file)),await fs.readFile(path.join(output,enabled.shot.file)));
      }else if(c.id==='debugging-invisible-scene'){
       const original=await record('baseline');
       assert.equal(original.m.originalInput,true);assert.equal(original.m.active,'camera');assert.equal(original.m.counts.cameras,1);assert.equal(original.m.counts.meshes,1);
       for(let repeat=1;repeat<=2;repeat++){
        const paused=await record('paused-'+repeat,'pause',true);assert.equal(paused.m.loops,0);await page.waitForTimeout(500);assert.equal((await readDebug()).completed,paused.m.completed);
        const resumed=await record('resumed-'+repeat,'resume');assert.ok(resumed.m.completed>paused.m.completed);assert.equal(resumed.m.sameCallback,true);assert.equal(resumed.m.loops,1);assert.equal(resumed.shot.foreground,original.shot.foreground);
        const away=await record('away-'+repeat,'away');assert.equal(away.m.active,'away');assert.equal(away.m.originalInput,false);assert.equal(away.m.counts.cameras,2);assert.ok(away.m.completed>resumed.m.completed);vector(away.m.cameras.find(x=>x.name==='away').position,[0,0,-8]);vector(away.m.cameras.find(x=>x.name==='away').forward,[0,0,-1]);assert.equal(away.shot.foreground,0);assert.equal(away.m.meshRegistered,true);
        const restored=await record('camera-restored-'+repeat,'restoreCamera');assert.equal(restored.m.active,'camera');assert.equal(restored.m.originalInput,true);assert.equal(restored.m.counts.cameras,1);vector(restored.m.view,original.m.view);assert.equal(restored.shot.foreground,original.shot.foreground);
        const transparent=await record('transparent-'+repeat,'transparent');assert.equal(transparent.m.alpha,0);assert.equal(transparent.m.specularOverAlpha,false);assert.equal(transparent.m.meshRegistered,true);assert.equal(transparent.m.materialRegistered,true);assert.ok(transparent.m.completed>restored.m.completed);assert.equal(transparent.shot.foreground,0);
        const restoredMaterial=await record('material-restored-'+repeat,'restoreMaterial');close(restoredMaterial.m.alpha,original.m.alpha);assert.equal(restoredMaterial.m.specularOverAlpha,original.m.specularOverAlpha);assert.deepEqual(restoredMaterial.m.counts,original.m.counts);vector(restoredMaterial.m.view,original.m.view);assert.deepEqual(await fs.readFile(path.join(output,restoredMaterial.shot.file)),await fs.readFile(path.join(output,original.shot.file)));
       }
       await drag(page,canvas);await waitFrames();const moved=await readDebug();assert.notDeepEqual(moved.view,original.m.view);row.inputRestored=moved.view;
      }else{
       const original=await record('original');
       vector(original.m.hinge,[-1,0,0]);vector(original.m.worldPivot,[0,0,0]);
       for(let repeat=1;repeat<=2;repeat++){
        const wrong=await record('wrong-'+repeat,'wrong');close(wrong.m.angle,Math.PI/2);vector(wrong.m.localPivot,[0,0,0]);vector(wrong.m.worldPivot,[0,0,0]);vector(wrong.m.hinge,[0,0,1]);
        for(const [name,action,angle] of [['fixed','fix',0],['half','half',Math.PI/4],['full','full',Math.PI/2],['reset','zero',0]]){
         const fixed=await record(name+'-'+repeat,action);close(fixed.m.angle,angle);vector(fixed.m.localPivot,[-1,0,0]);vector(fixed.m.worldPivot,[-1,0,0]);vector(fixed.m.hinge,[-1,0,0]);vector(fixed.m.scale,[1,1,1]);vector(fixed.m.dimensions,[2,2,.15]);vector(fixed.m.view,original.m.view);assert.equal(fixed.m.parent,true);assert.equal(fixed.m.vertices,24);assert.equal(fixed.m.indices,36);assert.deepEqual(fixed.m.counts,original.m.counts);assert.ok(fixed.shot.foreground>50);
         vector(fixed.m.freeEdge,[-1+2*Math.cos(angle),0,-2*Math.sin(angle)]);
         if(angle===0)vector(fixed.m.center,[0,0,0]);else assert.notDeepEqual(fixed.m.center,original.m.center);
        }
        const wrongUnits=await record('wrong-units-'+repeat,'wrongUnits');close(wrongUnits.m.angle,90);
        vector(wrongUnits.m.localPivot,[-1,0,0]);vector(wrongUnits.m.worldPivot,[-1,0,0]);vector(wrongUnits.m.hinge,[-1,0,0]);
        vector(wrongUnits.m.freeEdge,[-1+2*Math.cos(90),0,-2*Math.sin(90)]);
        assert.ok(Math.hypot(wrongUnits.m.freeEdge[0]+1,wrongUnits.m.freeEdge[2]+2)>.1);
        assert.deepEqual(wrongUnits.m.counts,original.m.counts);
        const corrected=await record('units-restored-'+repeat,'full');close(corrected.m.angle,Math.PI/2);vector(corrected.m.hinge,[-1,0,0]);vector(corrected.m.freeEdge,[-1,0,-2]);assert.deepEqual(corrected.m.counts,original.m.counts);
       }
      }
      const lifecycle=()=>page.evaluate(()=>window.__qaDebugLifecycle());
      await click('close');const closed=await lifecycle();assert.equal(closed.disposed,true);assert.equal(closed.sceneDisposals,1);assert.equal(closed.engineDisposals,1);assert.equal(closed.loops,0);
      await click('close');await click(c.id==='debugging-inspect-objects'?'log':c.id==='debugging-invisible-scene'?'resume':'wrong');await page.waitForTimeout(300);assert.deepEqual(await lifecycle(),closed);row.disposeEvidence={closed,after:await lifecycle()};
     }else if(c.id==='materials-specular'||c.id==='materials-alpha'){
      const alpha=c.id==='materials-alpha',readOptics=()=>page.evaluate(()=>window.__qaOptics()),initial=await readOptics();
      const waitFrames=async()=>{const f=(await read()).frames;await page.waitForFunction(f=>window.__qaReadScene().frames>=f+5,f);};
      row.opticsEvidence=[];
      const record=async(name,action)=>{
       if(action)await page.locator('#qa-'+action).click();await waitFrames();
       const m=await readOptics(),s=await read();assert.equal(m.meshes,2);assert.equal(m.lights,alpha?0:1);
       assert.equal(s.meshes.length,2);assert.ok(s.meshes.every(mesh=>mesh.enabled));
       if(alpha){for(let i=0;i<2;i++){const mesh=s.meshes[i],original=state.meshes[i];vector(mesh.local,original.local);vector(mesh.world,original.world);vector(mesh.position.slice(0,2),original.position.slice(0,2));vector(mesh.rotation,original.rotation);assert.equal(mesh.material,original.material);}}
       else assert.deepEqual(s.meshes,state.meshes);
       const file=c.id+'-'+name+'.png',png=await canvas.screenshot({path:path.join(output,file)});
       const result={name,state:m,file};
       row.files.push({file});row.opticsEvidence.push(result);
       return {m,png,result};
      };
      if(alpha){
       const samplePatches=async image=>page.evaluate(async data=>{
        const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
        const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
        const median=(x,y)=>{const bytes=ctx.getImageData(x-3,y-3,7,7).data;const channels=[[],[],[]];for(let i=0;i<bytes.length;i+=4)for(let k=0;k<3;k++)channels[k].push(bytes[i+k]);return channels.map(c=>c.sort((a,b)=>a-b)[24]);};
        return {overlap:median(Math.round(img.width/2),Math.round(img.height/2)),orange:median(Math.round(img.width/2-img.height/4),Math.round(img.height/2)),blue:median(Math.round(img.width/2+img.height/4),Math.round(img.height/2)),background:median(10,10)};
       },image.toString('base64'));
       const states=[];
       for(const [name,action,orangeZ,blueZ,orangeAlpha,blueAlpha] of [['orange-front',null,4,6,.5,.5],['blue-front','swap',6,4,.5,.5],['opaque-behind','opaque',6,4,1,.5],['opaque-front','swap',4,6,1,.5],['zero','zero',4,6,0,0],['restored','half',4,6,.5,.5]]){
        const shot=await record(name,action),m=shot.m;
        vector(m.position,[0,0,0]);vector(m.forward,[0,0,1]);vector(m.view,initial.view);vector(m.background,[30/255,30/255,30/255,1]);close(m.ortho[2],-2);close(m.ortho[3],2);assert.ok(m.ortho[1]-m.ortho[0]>=4);
        vector(m.planes[0].position,[-.5,0,orangeZ]);vector(m.planes[1].position,[.5,0,blueZ]);
        assert.ok(m.planes.every(plane=>plane.registered&&plane.enabled&&plane.group===0));
        vector(m.materials[0].color,[240/255,110/255,60/255]);vector(m.materials[1].color,[40/255,110/255,210/255]);
        close(m.materials[0].alpha,orangeAlpha);close(m.materials[1].alpha,blueAlpha);
        for(const [i,mat] of m.materials.entries()){assert.equal(mat.unlit,true);assert.equal(mat.specularOverAlpha,false);assert.equal(mat.backFaceCulling,false);vector(mat.specular,[0,0,0]);assert.equal(mat.alphaMode,initial.materials[i].alphaMode);}
        const pixels=await samplePatches(shot.png);shot.result.pixels=pixels;states.push(pixels);
       }
       const [front,back,opaqueBehind,opaqueFront,zero,restored]=states;
       assert.ok(front.overlap[0]>back.overlap[0]+15&&back.overlap[2]>front.overlap[2]+15,'Transparent order changes overlap');
       assert.deepEqual(front.orange,back.orange);assert.deepEqual(front.blue,back.blue);
       assert.ok(opaqueBehind.overlap[2]>opaqueFront.overlap[2]+20,'Transparent front layer still contributes over opaque rear');
       assert.deepEqual(opaqueFront.overlap,opaqueFront.orange);assert.ok(opaqueFront.orange[0]>opaqueFront.orange[2]);
       for(const value of Object.values(zero))assert.deepEqual(value,zero.background);
       assert.deepEqual(front,restored);
       row.modelOverlap={orangeFront:[137.5,90,90],blueFront:[87.5,90,127.5],opaqueOrangeFront:[240,110,60],opaqueOrangeBehind:[140,110,135]};
      }else{
       const shots={};
       for(const [name,action,power,specular,angle,materialSpecular=1] of [['narrow',null,64,1,-Math.PI/2],['wide','wide',8,1,-Math.PI/2],['narrow-restored','narrow',64,1,-Math.PI/2],['off','off',64,0,-Math.PI/2],['off-wide','wide',8,0,-Math.PI/2],['off-narrow','narrow',64,0,-Math.PI/2],['on','on',64,1,-Math.PI/2],['material-off','materialOff',64,1,-Math.PI/2,0],['material-on','materialOn',64,1,-Math.PI/2],['rotated','rotate',64,1,-Math.PI/2-.45],['view-restored','restore',64,1,-Math.PI/2]]){
        const shot=await record(name,action),m=shot.m;vector(m.orbit,[angle,Math.PI/3,12]);vector(m.target,[0,1,0]);
        if(name!=='rotated')vector(m.view,initial.view);else assert.notDeepEqual(m.view,initial.view);
        vector(m.light.position,[0,4,-4]);vector(m.light.diffuse,[1,1,1]);vector(m.light.specular,[specular,specular,specular]);close(m.light.range,15);close(m.light.intensity,1);assert.equal(m.light.enabled,true);
        for(const [i,mat] of m.materials.entries()){vector(mat.diffuse,[.25,.6,.55]);vector(mat.specular,i?[materialSpecular,materialSpecular,materialSpecular]:[0,0,0]);vector(mat.emissive,[0,0,0]);close(mat.power,i?power:64);}
        shots[name]=shot;
       }
       const difference=async shot=>page.evaluate(async({data,reference})=>{
        const pixels=async encoded=>{const img=new Image();img.src='data:image/png;base64,'+encoded;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return {w:img.width,h:img.height,bytes:ctx.getImageData(0,0,img.width,img.height).data};};
        const [a,b]=await Promise.all([pixels(data),pixels(reference)]);
        if(a.w!==b.w||a.h!==b.h)throw Error('Mismatched screenshot dimensions');
        const sides=[{count:0,sum:0,minX:a.w,maxX:-1,minY:a.h,maxY:-1},{count:0,sum:0,minX:a.w,maxX:-1,minY:a.h,maxY:-1}];
        for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){const i=4*(y*a.w+x),delta=Math.max(...[0,1,2].map(k=>Math.abs(a.bytes[i+k]-b.bytes[i+k])));if(delta<=12)continue;const s=sides[Number(x>=a.w/2)];s.count++;s.sum+=delta;s.minX=Math.min(s.minX,x);s.maxX=Math.max(s.maxX,x);s.minY=Math.min(s.minY,y);s.maxY=Math.max(s.maxY,y);}
        return sides;
       },{data:shot.png.toString('base64'),reference:shots.off.png.toString('base64')});
       for(const name of ['narrow','wide','narrow-restored','off','off-wide','off-narrow','on','material-off','material-on','view-restored'])shots[name].result.difference=await difference(shots[name]);
       const narrow=shots.narrow.result.difference,wide=shots.wide.result.difference;
       assert.equal(narrow[0].count,0);assert.equal(wide[0].count,0);
       assert.ok(narrow[1].count>20&&wide[1].count>narrow[1].count*1.5,'Power 8 produces broader visible specular contribution than power 64');
       assert.deepEqual(shots['narrow-restored'].result.difference,narrow);assert.deepEqual(shots.on.result.difference,narrow);assert.deepEqual(shots['view-restored'].result.difference,narrow);
       for(const name of ['off','off-wide','off-narrow','material-off'])assert.ok(shots[name].result.difference.every(side=>side.count===0),'No visible specular contribution: '+name);
       assert.deepEqual(shots['material-on'].result.difference,narrow);
      }
      const lifecycle=()=>page.evaluate(()=>window.__qaOpticsLifecycle());
      await page.locator('#qa-close').click();const closed=await lifecycle();assert.equal(closed.disposed,true);assert.equal(closed.sceneDisposals,1);assert.equal(closed.engineDisposals,1);assert.equal(closed.loops,0);
      await page.locator(alpha?'#qa-swap':'#qa-wide').click();await page.locator('#qa-close').click();await page.waitForTimeout(300);
      assert.deepEqual(await lifecycle(),closed);row.disposeEvidence={closed,after:await lifecycle()};
     }else if(['materials-color','materials-diffuse','materials-emissive'].includes(c.id)){
      const readColor=()=>page.evaluate(()=>window.__qaMaterialColor()),initial=await readColor();
      const waitFrames=async()=>{const f=(await read()).frames;await page.waitForFunction(f=>window.__qaReadScene().frames>=f+5,f);};
      const rgbEqual=(a,b,tolerance=2)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<=tolerance,'RGB mismatch '+JSON.stringify([a,b])));
      const pure=(rgb,channel)=>{assert.ok(rgb[channel]>10,'Expected channel '+channel+' in '+rgb);assert.ok(rgb.every((value,i)=>i===channel||value<=3));};
      const dark=rgb=>assert.ok(rgb.every(v=>v<=3),'Expected black '+rgb);
      row.colorEvidence=[];
      const record=async(name,action)=>{
       if(action)await action();await waitFrames();
       const m=await readColor();vector(m.view,initial.view);assert.deepEqual((await read()).meshes,state.meshes);
       const file=c.id+'-'+name+'.png',png=await canvas.screenshot({path:path.join(output,file)});
       const pixels=await page.evaluate(async({data,patches})=>{
        const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
        const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
        const median=(x,y)=>{if(x<4||y<4||x>=img.width-4||y>=img.height-4)throw Error('Patch outside canvas');const bytes=ctx.getImageData(x-3,y-3,7,7).data;const channels=[[],[],[]];for(let i=0;i<bytes.length;i+=4)for(let k=0;k<3;k++)channels[k].push(bytes[i+k]);return channels.map(c=>c.sort((a,b)=>a-b)[24]);};
        return {background:median(10,10),center:median(Math.floor(img.width/2),Math.floor(img.height/2)),patches:Object.fromEntries(patches.map(({id,point})=>[id,median(Math.round(point[0]),Math.round(point[1]))]))};
       },{data:png.toString('base64'),patches:m.patches});
       row.files.push({file,pixels});row.colorEvidence.push({name,state:m,pixels});
       return {m,pixels};
      };
      const click=id=>()=>page.locator('#qa-'+id).click();
      if(c.id==='materials-color'){
       const original=await record('initial');
       const diffuse=await record('diffuse',()=>page.locator('#qa-diffuse').fill('#4080ff'));
       vector(diffuse.m.diffuse,[64/255,128/255,1]);vector(diffuse.m.background,original.m.background);close(diffuse.m.alpha,.65);assert.equal(diffuse.m.ownEvents,1);assert.equal(diffuse.m.sameMaterial,true);rgbEqual(diffuse.pixels.background,original.pixels.background);assert.notDeepEqual(diffuse.pixels.center,original.pixels.center);
       const background=await record('background',()=>page.locator('#qa-background').fill('#102030'));
       vector(background.m.background,[16/255,32/255,48/255,1]);vector(background.m.diffuse,diffuse.m.diffuse);close(background.m.alpha,.65);assert.equal(background.m.ownEvents,2);assert.equal(background.m.sameMaterial,true);rgbEqual(background.pixels.background,[16,32,48]);assert.equal(background.m.lights,original.m.lights);
       const input=(id,value)=>async()=>{const el=page.locator('#qa-'+id);await el.evaluate((element,value)=>{element.value=value;element.dispatchEvent(new Event('input',{bubbles:true}));},value);};
       await record('reset-diffuse',input('diffuse','#408080'));await record('reset-background',input('background','#0e1721'));
       let events=4;
       for(const [i,[id,value]] of [['background','#102030'],['background','#102030'],['diffuse','#4080ff'],['diffuse','#4080ff']].entries()){
        const next=await record('reverse-'+i,input(id,value));assert.equal(next.m.ownEvents,++events);close(next.m.alpha,.65);assert.equal(next.m.sameMaterial,true);vector(next.m.background,background.m.background);
        if(id==='diffuse'){vector(next.m.diffuse,background.m.diffuse);assert.deepEqual(next.pixels,background.pixels);}else vector(next.m.diffuse,original.m.diffuse);
       }
       for(const [i,[hex,n]] of [['#000000',0],['#ffffff',1]].entries()){
        const d=await record('extreme-diffuse-'+i,input('diffuse',hex));vector(d.m.diffuse,[n,n,n]);vector(d.m.background,background.m.background);close(d.m.alpha,.65);
        const b=await record('extreme-background-'+i,input('background',hex));vector(b.m.background,[n,n,n,1]);vector(b.m.diffuse,[n,n,n]);rgbEqual(b.pixels.background,[255*n,255*n,255*n]);close(b.m.alpha,.65);
        await record('restore-background-'+i,input('background','#102030'));
       }
      }else if(c.id==='materials-diffuse'){
       const red=await record('red'),green=await record('green',click('green')),white=await record('white',click('white')),restored=await record('red-restored',click('red'));
       for(const s of [red,green,white,restored]){
        vector(s.m.direction,[0,-Math.SQRT1_2,Math.SQRT1_2]);vector(s.m.lightSpecular,[0,0,0]);close(s.m.intensity,1);assert.equal(s.m.sameLight,true);assert.equal(s.m.lights,1);
        vector(s.m.materials[0].diffuse,[1,0,0]);vector(s.m.materials[1].diffuse,[1,1,1]);for(const m of s.m.materials){vector(m.specular,[0,0,0]);vector(m.emissive,[0,0,0]);}rgbEqual(s.pixels.background,red.pixels.background);
       }
       vector(red.m.lightColor,[1,0,0]);vector(green.m.lightColor,[0,1,0]);vector(white.m.lightColor,[1,1,1]);
       pure(red.pixels.patches.red,0);pure(red.pixels.patches.white,0);rgbEqual(red.pixels.patches.red,red.pixels.patches.white);
       dark(green.pixels.patches.red);pure(green.pixels.patches.white,1);
       pure(white.pixels.patches.red,0);assert.ok(white.pixels.patches.white.every(v=>v>10));rgbEqual(white.pixels.patches.white,[white.pixels.patches.red[0],white.pixels.patches.red[0],white.pixels.patches.red[0]]);
       assert.deepEqual(restored.pixels,red.pixels);
       const mixed=await record('mixed',click('mixed')),half=await record('half-intensity',click('half'));
       for(const [s,intensity] of [[mixed,.8],[half,.4]]){
        vector(s.m.lightColor,[.5,1,.25]);close(s.m.intensity,intensity);vector(s.m.direction,red.m.direction);assert.equal(s.m.sameLight,true);assert.equal(s.m.lights,1);
        for(const m of s.m.materials){vector(m.diffuse,[1,.2,.1]);vector(m.specular,[0,0,0]);vector(m.emissive,[0,0,0]);}
        rgbEqual(s.pixels.background,red.pixels.background);rgbEqual(s.pixels.patches.red,s.pixels.patches.white);
       }
       assert.ok(mixed.pixels.patches.red[0]>half.pixels.patches.red[0]+5&&mixed.pixels.patches.red[1]>half.pixels.patches.red[1]+3);
       row.diffuseModel=[.8,.4].map(intensity=>({intensity,product:[1,.2,.1].map((v,i)=>v*[.5,1,.25][i]*intensity)}));
       const reset=await record('mixed-restored',click('reset'));assert.deepEqual(reset.pixels,red.pixels);
      }else{
       const noLight=await record('no-light');assert.equal(noLight.m.lights,0);assert.equal(noLight.m.lamp,null);pure(noLight.pixels.patches.beacon,0);dark(noLight.pixels.patches.body);
       const created=await record('created-disabled',click('create'));assert.deepEqual(created.pixels,noLight.pixels);
       const blackOff=await record('black-off',click('blackOff')),redOff=await record('red-off',click('redOff')),blackOn=await record('black-on',click('blackOn')),redOn=await record('red-on',click('redOn')),restored=await record('red-off-restored',click('redOff'));
       for(const [s,on,emissive] of [[created,false,true],[blackOff,false,false],[redOff,false,true],[blackOn,true,false],[redOn,true,true],[restored,false,true]]){
        assert.equal(s.m.lights,1);assert.equal(s.m.lamp.registered,true);vector(s.m.lamp.position,[0,2.5,0]);vector(s.m.lamp.color,[1,0,0]);vector(s.m.lamp.specular,[0,0,0]);close(s.m.lamp.range,5);close(s.m.lamp.intensity,1);assert.equal(s.m.lamp.enabled,on);
        vector(s.m.emissive,emissive?[1,0,0]:[0,0,0]);vector(s.m.bodyDiffuse,[.7,.7,.7]);vector(s.m.bodyEmissive,[0,0,0]);vector(s.m.bodySpecular,[0,0,0]);assert.equal(s.m.distinct,true);
        if(on)pure(s.pixels.patches.body,0);else dark(s.pixels.patches.body);
        if(emissive)pure(s.pixels.patches.beacon,0);else dark(s.pixels.patches.beacon);
       }
       rgbEqual(blackOn.pixels.patches.body,redOn.pixels.patches.body);rgbEqual(redOff.pixels.patches.beacon,redOn.pixels.patches.beacon);assert.deepEqual(restored.pixels,created.pixels);
      }
      const lifecycle=()=>page.evaluate(()=>window.__qaMaterialColorLifecycle());
      await page.locator('#qa-close').click();const closed=await lifecycle();assert.equal(closed.disposed,true);assert.equal(closed.sceneDisposals,1);assert.equal(closed.engineDisposals,1);assert.equal(closed.loops,0);
      if(c.id==='materials-color'){await page.locator('#qa-diffuse').fill('#ff0000');await page.locator('#qa-background').fill('#ffffff');}
      else await page.locator(c.id==='materials-diffuse'?'#qa-green':'#qa-create').click();
      await page.locator('#qa-close').click();await page.waitForTimeout(300);assert.deepEqual(await lifecycle(),closed);row.disposeEvidence={closed,after:await lifecycle()};
     }else if(['materials-material','materials-standard','materials-wireframe'].includes(c.id)){
      const readMaterial=()=>page.evaluate(()=>window.__qaMaterial());
      const initial=await readMaterial(),standard=c.id==='materials-standard',wire=c.id==='materials-wireframe';
      const waitFrames=async()=>{const f=(await read()).frames;await page.waitForFunction(f=>window.__qaReadScene().frames>=f+4,f);};
      const mat=(state,name)=>{const found=state.materials.find(m=>m.name===name);assert.ok(found,'Missing '+name);return found;};
      row.materialEvidence=[];
      const record=async(name,action)=>{
       if(action)await page.locator('#qa-'+action).click();await waitFrames();
       const m=await readMaterial();vector(m.view,initial.view);
       assert.equal(m.counts.scenes,1);assert.equal(m.counts.loops,1);assert.equal(m.counts.cameras,1);assert.equal(m.counts.lights,1);
       for(const [i,b] of m.boxes.entries()){
        assert.equal(b.registered,!b.disposed);
        if(b.disposed)continue;
        assert.equal(b.sameGeometry,true);assert.equal(b.vertices,24);assert.equal(b.indices,36);assert.deepEqual(b.arrays,initial.boxes[i].arrays);vector(b.position,initial.boxes[i].position);vector(b.rotation,initial.boxes[i].rotation);
       }
       const file=c.id+'-'+name+'.png',png=await canvas.screenshot({path:path.join(output,file)});
       const pixels=await page.evaluate(async({data,centers,background})=>{
        const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
        const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
        const pixels=ctx.getImageData(0,0,img.width,img.height).data;
        return centers.map(center=>{
         const px=Math.round(img.width*(.5+center/8)),half=Math.floor(img.width*.11);
         let count=0;const channels=[[],[],[]];
         for(let y=Math.floor(img.height*.24);y<img.height*.76;y++)for(let x=px-half;x<=px+half;x++){
          const i=4*(y*img.width+x),rgb=Array.from(pixels.slice(i,i+3));if(rgb.some((v,k)=>Math.abs(v-background[k])>8))count++;
          if(Math.abs(x-px)<=3&&Math.abs(y-img.height/2)<=3)for(let k=0;k<3;k++)channels[k].push(rgb[k]);
         }
         return {count,rgb:channels.map(c=>c.sort((a,b)=>a-b)[Math.floor(c.length/2)])};
        });
       },{data:png.toString('base64'),centers:initial.boxes.map(b=>b.position[0]),background:bg});
       row.files.push({file,pixels});row.materialEvidence.push({name,state:m,pixels});
       return {m,pixels};
      };
      assert.equal(initial.afterFactory.materials,initial.beforeFactory.materials+2);
      for(const field of ['meshes','cameras','lights','scenes','loops'])assert.equal(initial.afterFactory[field],initial.beforeFactory[field],'Factory modified '+field);
      const original=await record('initial');
      const pure=(rgb,channel)=>{assert.ok(rgb[channel]>40);assert.ok(rgb.every((value,i)=>i===channel||value<=5));};
      if(standard){
       for(const name of ['panel-a','panel-b']){
        const m=mat(original.m,name);assert.equal(m.registered,true);vector(m.diffuse,[.25,.65,.6]);vector(m.specular,[.4,.4,.4]);vector(m.emissive,[0,0,0]);close(m.power,32);close(m.alpha,1);
       }
       assert.equal(original.m.sameFirstTwo,false);
       const changed=await record('changed','change'),repeated=await record('changed-again','change'),restored=await record('restored','restore');
       assert.deepEqual(repeated.pixels,changed.pixels);assert.deepEqual(repeated.m.materials,changed.m.materials);assert.deepEqual(repeated.m.counts,changed.m.counts);assert.ok(repeated.m.boxes.every(b=>b.sameMaterial));
       vector(mat(changed.m,'panel-a').diffuse,[1,0,0]);vector(mat(changed.m,'panel-b').diffuse,[.25,.65,.6]);assert.deepEqual(changed.pixels[1],original.pixels[1]);pure(changed.pixels[0].rgb,0);
       assert.deepEqual(restored.pixels,original.pixels);assert.ok(restored.m.boxes.every(b=>b.sameMaterial));assert.equal(restored.m.counts.materials,original.m.counts.materials);
      }else if(wire){
       assert.equal(original.m.sameFirstTwo,true);
       const shared=await record('shared','shared');assert.equal(mat(shared.m,'paint').wireframe,true);assert.equal(mat(shared.m,'warning').wireframe,false);
       for(let i=0;i<2;i++)assert.ok(shared.pixels[i].count<original.pixels[i].count*.35,'Expected sparse wireframe on shared meshes');
       assert.deepEqual(shared.pixels[2],original.pixels[2]);
       const separate=await record('separated','separate');assert.equal(separate.m.sameFirstTwo,false);assert.equal(separate.m.boxes[1].material,'paint-2');assert.equal(separate.m.counts.materials,original.m.counts.materials+1);assert.ok(separate.m.materials.every(m=>!m.wireframe));
       assert.deepEqual(separate.pixels,original.pixels);
       const single=await record('single','single');assert.equal(mat(single.m,'paint-2').wireframe,true);assert.equal(mat(single.m,'paint').wireframe,false);assert.ok(single.pixels[1].count<original.pixels[1].count*.35);assert.deepEqual(single.pixels[0],original.pixels[0]);assert.deepEqual(single.pixels[2],original.pixels[2]);
       const restored=await record('restored','single');assert.deepEqual(restored.pixels,original.pixels);assert.equal(restored.m.counts.materials,separate.m.counts.materials);
       for(let cycle=2;cycle<=3;cycle++){
        const on=await record('cycle-'+cycle+'-on','single'),off=await record('cycle-'+cycle+'-off','single');
        assert.deepEqual(on.pixels,single.pixels);assert.deepEqual(off.pixels,original.pixels);
        assert.equal(mat(on.m,'paint-2').wireframe,true);assert.ok(off.m.materials.every(m=>!m.wireframe));
        for(const s of [on,off]){assert.deepEqual(s.m.counts,separate.m.counts);assert.deepEqual(s.m.boxes.map(b=>b.material),separate.m.boxes.map(b=>b.material));assert.equal(s.m.sameFirstTwo,false);}
       }
      }else{
       assert.equal(original.m.sameFirstTwo,true);assert.equal(original.m.boxes[2].material,'warning');pure(original.pixels[0].rgb,2);pure(original.pixels[1].rgb,2);pure(original.pixels[2].rgb,0);
       const green=await record('green','green');vector(mat(green.m,'paint').diffuse,[0,1,0]);assert.equal(green.m.sameFirstTwo,true);pure(green.pixels[0].rgb,1);pure(green.pixels[1].rgb,1);
       const separated=await record('separate','separate');assert.equal(separated.m.sameFirstTwo,false);assert.equal(separated.m.boxes[1].material,'paint-2');assert.equal(separated.m.counts.materials,original.m.counts.materials+1);vector(mat(separated.m,'paint-2').diffuse,[0,1,0]);
       const white=await record('white','white');vector(mat(white.m,'paint-2').diffuse,[1,1,1]);vector(mat(white.m,'paint').diffuse,[0,1,0]);vector(mat(white.m,'warning').diffuse,[1,0,0]);assert.ok(white.pixels[1].rgb.every(v=>v>40));assert.deepEqual(white.pixels[0],green.pixels[0]);assert.deepEqual(white.pixels[2],green.pixels[2]);
       const removed=await record('removed','remove');assert.equal(removed.m.boxes[1].disposed,true);assert.equal(removed.m.counts.meshes,2);assert.equal(mat(removed.m,'paint-2').registered,true,'Mesh.dispose must not automatically dispose material');assert.equal(removed.pixels[1].count,0);
       const released=await record('released','release');assert.equal(mat(released.m,'paint-2').registered,false);assert.equal(mat(released.m,'paint').registered,true);assert.equal(mat(released.m,'warning').registered,true);assert.equal(released.m.counts.materials,original.m.counts.materials);assert.deepEqual(released.pixels,removed.pixels);
      }
      const lifecycle=()=>page.evaluate(()=>window.__qaMaterialLifecycle());
      await page.locator('#qa-close').click();const closed=await lifecycle();assert.equal(closed.disposed,true);assert.equal(closed.sceneDisposals,1);assert.equal(closed.engineDisposals,1);assert.equal(closed.loops,0);
      await page.locator('#qa-close').click();await page.locator(standard?'#qa-change':wire?'#qa-shared':'#qa-green').click();await page.waitForTimeout(300);
      assert.deepEqual(await lifecycle(),closed);row.disposeEvidence={closed,after:await lifecycle()};
     }else if(c.id==='lighting-spot'||c.id==='lighting-combination'){
      const combined=c.id==='lighting-combination',readLight=()=>page.evaluate(()=>window.__qaSpotLight());
      const initial=await readLight(),brightness=rgb=>rgb.reduce((a,b)=>a+b,0)/3;
      const waitFrames=async()=>{const f=(await read()).frames;await page.waitForFunction(f=>window.__qaReadScene().frames>=f+5,f);};
      row.spotEvidence=[];
      const record=async(name,action,count)=>{
       if(action)await page.locator('#qa-'+action).click();await waitFrames();
       const l=await readLight(),s=await read();
       assert.equal(l.sameLights,true);assert.equal(l.lights.filter(light=>light.enabled).length,count);assert.equal(s.lights.length,combined?3:2);assert.deepEqual(s.meshes,state.meshes);vector(l.view,initial.view);assert.deepEqual(l.material,initial.material);assert.equal(l.material.maxLights,4);
       for(const source of l.lights)vector(source.specular,[0,0,0]);
       const file=c.id+'-'+name+'.png',png=await canvas.screenshot({path:path.join(output,file)});
       const stats=await page.evaluate(async({data,patches,combined})=>{
        const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
        const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
        const samples=patches.map(({id,point})=>{const [x,y]=point.map(Math.round);if(x<4||y<4||x>=img.width-4||y>=img.height-4)throw Error('Patch outside canvas '+id);const data=ctx.getImageData(x-3,y-3,7,7).data;const channels=[[],[],[]];for(let i=0;i<data.length;i+=4)for(let k=0;k<3;k++)channels[k].push(data[i+k]);return {id,x,y,rgb:channels.map(c=>c.sort((a,b)=>a-b)[24])};});
        // Only the interior of the floor, excluding the blue-gray background.
        // Gray neutral material and white light permit a conservative gray mask.
        let count=0,xsum=0,ysum=0,minX=img.width,maxX=-1,minY=img.height,maxY=-1,peak=0;
        if(!combined){
         const pixels=ctx.getImageData(0,0,img.width,img.height).data;
         for(let y=Math.ceil(img.height*.08);y<img.height*.92;y++)for(let x=Math.ceil(img.width*.055);x<img.width*.945;x++){
          const i=4*(y*img.width+x),r=pixels[i],g=pixels[i+1],b=pixels[i+2];
          if(Math.max(r,g,b)-Math.min(r,g,b)>3||r<8)continue;
          count++;xsum+=x;ysum+=y;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);peak=Math.max(peak,r);
         }
        }
        return {width:img.width,height:img.height,samples,spot:combined?null:{count,centroid:count?[xsum/count,ysum/count]:null,bounds:[minX,maxX,minY,maxY],peak}};
       },{data:png.toString('base64'),patches:l.patches,combined});
       row.files.push({file,...stats});row.spotEvidence.push({name,parameters:l,...stats});return {l,...stats};
      };
      if(!combined){
       const narrow=await record('narrow',null,1),wide=await record('wide','wide',1),tilt=await record('tilt','tilt',1),restored=await record('restore','restore',1);
       for(const s of [narrow,wide,tilt,restored])for(const [i,light] of s.l.lights.entries()){
        vector(light.position,[i===0?-4:4,4,0]);vector(light.diffuse,[1,1,1]);close(light.angle,(i===0?30:75)*Math.PI/180);close(light.exponent,2);close(light.range,10);close(light.intensity,1);
       }
       vector(narrow.l.lights[0].direction,[0,-1,0]);vector(wide.l.lights[1].direction,[0,-1,0]);vector(tilt.l.lights[0].direction,[1/Math.sqrt(5),-2/Math.sqrt(5),0]);vector(restored.l.lights[0].direction,[0,-1,0]);
       assert.ok(narrow.spot.count>100&&wide.spot.count>narrow.spot.count*2,'Wider cone should illuminate more of the floor');
       assert.ok(narrow.spot.centroid[0]<narrow.width/2&&wide.spot.centroid[0]>wide.width/2);
       assert.ok(tilt.spot.count>100&&tilt.spot.centroid[0]>narrow.spot.centroid[0]+narrow.width/22*.5,'Tilt should move the illuminated area to the right');
       assert.deepEqual(restored.spot,narrow.spot);
       row.geometricRadii=[30,75].map(deg=>({degrees:deg,d3:3*Math.tan(deg*Math.PI/360),d4:4*Math.tan(deg*Math.PI/360)}));
       const boundary=await record('range-boundary','boundary',1);
       close(boundary.l.lights[0].range,4);vector(boundary.l.lights[0].direction,[0,-1,0]);assert.equal(boundary.spot.count,0);
       assert.ok(boundary.samples.every(p=>p.rgb.every(v=>v<=3)));
       const soft=await record('exponent-one','soft',1),sharp=await record('exponent-eight','sharp',1);
       for(const [sample,exponent] of [[soft,1],[sharp,8]])for(const [i,light] of sample.l.lights.entries()){
        close(light.angle,55*Math.PI/180);close(light.exponent,exponent);close(light.range,10);close(light.intensity,1);vector(light.position,[i===0?-4:4,4,0]);vector(light.direction,[0,-1,0]);
       }
       const patch=(sample,id)=>brightness(sample.samples.find(p=>p.id===id).rgb);
       assert.ok(patch(soft,'axis')>10);assert.ok(Math.abs(patch(soft,'axis')-patch(sharp,'axis'))<=3);
       assert.ok(patch(soft,'off-axis')>patch(sharp,'off-axis')+5,'Higher exponent reduces off-axis illumination');
       const final=await record('original-restored','restore',1);assert.deepEqual(final.spot,narrow.spot);
       row.exponentModel=[1,8].map(exponent=>({exponent,radius:4*Math.tan(55*Math.PI/360),edgeFactor:Math.pow(Math.cos(55*Math.PI/360),exponent)}));
      }else{
       const none=await record('none','none',0),key=await record('key','key',1),fill=await record('fill','fill',2),all=await record('all','all',3),restored=await record('key-restored','key',1);
       for(const s of [none,key,fill,all,restored]){
        const [k,f,spot]=s.l.lights;assert.deepEqual(s.l.lights.map(light=>light.name),['key','fill','entrance']);
        vector(k.diffuse,[1,.85,.65]);close(k.intensity,.9);vector(f.diffuse,[.55,.7,1]);close(f.intensity,.25);
        vector(spot.position,[0,4,-3]);vector(spot.direction,[0,-.8,.6]);close(spot.angle,Math.PI/4);close(spot.range,10);close(spot.exponent,2);close(spot.intensity,.8);
       }
       const patch=(s,id)=>brightness(s.samples.find(p=>p.id===id).rgb);
       assert.ok(none.samples.every(p=>p.rgb.every(v=>v<=3)),'All sources disabled');
       assert.ok(patch(key,'entrance')>10);assert.ok(patch(fill,'shadow-side')>patch(key,'shadow-side')+5,'Fill reveals the side');
       assert.ok(patch(all,'entrance')>patch(fill,'entrance')+5,'Entrance spot adds local light');
       assert.ok(all.samples.every(p=>p.rgb.some(v=>v<250)),'Avoid full saturation at measured points');
       assert.deepEqual(restored.samples,key.samples);
       row.modeTransfer=[];
       for(const [i,[action,count,reference]] of [['all',3,all],['none',0,none],['fill',2,fill],['key',1,key],['all',3,all],['all',3,all]].entries()){
        const next=await record('mode-'+i+'-'+count,action,count);
        assert.deepEqual(next.l.lights.map(light=>light.enabled),[0,1,2].map(index=>index<count));
        assert.deepEqual(next.samples,reference.samples);row.modeTransfer.push({count,lights:next.l.lights,samples:next.samples});
       }
      }
     }else if(['lighting-light','lighting-hemispheric','lighting-directional'].includes(c.id)){
      const readLight=()=>page.evaluate(()=>window.__qaSurfaceLight());
      const initial=await readLight(),initialAlpha=-Math.PI/2+(c.id==='lighting-directional'?.25:0);
      vector(initial.orbit,[initialAlpha,Math.PI/3,12]);vector(initial.target,[0,.75,0]);
      const waitFrames=async()=>{const f=(await read()).frames;await page.waitForFunction(f=>window.__qaReadScene().frames>=f+4,f);};
      const brightness=rgb=>rgb.reduce((a,b)=>a+b,0)/3;
      const equalRGB=(a,b,tolerance=3)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<=tolerance,'RGB difference '+JSON.stringify([a,b])));
      row.surfaceEvidence=[];
      const record=async(name,action)=>{
       if(action)await page.locator('#qa-'+action).click();await waitFrames();
       const l=await readLight(),s=await read();
       if(name==='object-translated'){
        const expected=state.meshes.map(mesh=>mesh.name==='cube-1'?{...mesh,position:[mesh.position[0],mesh.position[1],mesh.position[2]+1.25],min:[mesh.min[0],mesh.min[1],mesh.min[2]+1.25],max:[mesh.max[0],mesh.max[1],mesh.max[2]+1.25]}:mesh);
        assert.deepEqual(s.meshes,expected);
       }else assert.deepEqual(s.meshes,state.meshes);
       assert.equal(l.boxIdentities,true);assert.equal(s.lights.length,1);assert.equal(l.registered,true);vector(l.specular,[0,0,0]);vector(l.material.diffuse,[.7,.7,.7]);vector(l.material.specular,[0,0,0]);vector(l.material.emissive,[0,0,0]);
       assert.equal(l.intensity,initial.intensity);
       const expectedAlpha=['other-side','other-positive'].includes(name)?-Math.PI/2-.25:initialAlpha;
       const expectedBeta=['different-bottom','equal-bottom'].includes(name)?2*Math.PI/3:Math.PI/3;
       vector(l.orbit,[expectedAlpha,expectedBeta,12]);vector(l.target,[0,.75,0]);
       const file=c.id+'-'+name+'.png',png=await canvas.screenshot({path:path.join(output,file)});
       const patches=await page.evaluate(async({data,patches})=>{
        const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
        const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
        return patches.map(({id,point})=>{const [x,y]=point.map(Math.round);if(x<4||y<4||x>=img.width-4||y>=img.height-4)throw Error('Patch outside canvas '+id);const data=ctx.getImageData(x-3,y-3,7,7).data;const channels=[[],[],[]];for(let i=0;i<data.length;i+=4)for(let k=0;k<3;k++)channels[k].push(data[i+k]);return {id,x,y,rgb:channels.map(c=>c.sort((a,b)=>a-b)[24])};});
       },{data:png.toString('base64'),patches:l.patches});
       row.files.push({file,patches});row.surfaceEvidence.push({name,parameters:l,patches,meshes:s.meshes});
       return {l,patches:Object.fromEntries(patches.map(p=>[p.id,p.rgb]))};
      };
      if(c.id==='lighting-light'){
       const front=await record('front'),down=await record('down','down'),back=await record('back','back'),restore=await record('restore','front');
       vector(down.l.direction,[0,-1,0]);vector(down.l.view,front.l.view);assert.ok(brightness(down.patches['0-top'])>brightness(front.patches['0-top'])+5);assert.ok(brightness(down.patches['0-front'])<=3);
       vector(front.l.direction,[0,-Math.SQRT1_2,Math.SQRT1_2]);vector(back.l.direction,[0,-Math.SQRT1_2,-Math.SQRT1_2]);vector(front.l.view,back.l.view);vector(front.l.view,restore.l.view);
       assert.ok(brightness(front.patches['0-front'])>10);assert.ok(brightness(back.patches['0-front'])<=3);assert.ok(brightness(front.patches['0-top'])>10);
       equalRGB(front.patches['0-top'],back.patches['0-top']);for(const key of Object.keys(front.patches))equalRGB(front.patches[key],restore.patches[key]);
      }else if(c.id==='lighting-hemispheric'){
       const top=await record('different-top'),bottom=await record('different-bottom','below'),equalBottom=await record('equal-bottom','equal'),equalTop=await record('equal-top','above'),restore=await record('restore','restore');
       vector(top.l.direction,[0,1,0]);vector(top.l.diffuse,[.8,.9,1]);vector(top.l.ground,[.4,.2,.1]);vector(equalTop.l.ground,equalTop.l.diffuse);vector(equalBottom.l.view,bottom.l.view);vector(equalTop.l.view,top.l.view);vector(restore.l.view,top.l.view);
       const sky=top.patches['0-top'],ground=bottom.patches['0-bottom'];assert.ok(sky[2]>sky[0]&&ground[0]>ground[2]);assert.ok(brightness(sky)>brightness(ground)+10);
       equalRGB(equalTop.patches['0-top'],equalBottom.patches['0-bottom']);equalRGB(sky,equalTop.patches['0-top']);equalRGB(sky,restore.patches['0-top']);
      }else{
       const positive=await record('positive'),negative=await record('negative','negative'),moved=await record('moved','move'),other=await record('other-side','other'),otherPositive=await record('other-positive','positive'),restored=await record('original-view','initialView');
       vector(positive.l.direction,[-Math.SQRT1_2,-Math.SQRT1_2,0]);vector(negative.l.direction,[Math.SQRT1_2,-Math.SQRT1_2,0]);vector(moved.l.direction,negative.l.direction);vector(moved.l.position,[11,7,-9]);vector(moved.l.view,negative.l.view);vector(positive.l.view,negative.l.view);vector(other.l.view,otherPositive.l.view);vector(positive.l.view,restored.l.view);
       for(let i=0;i<3;i++){
        const top=i+'-top',pos=i+'-positiveX',neg=i+'-negativeX';
        assert.ok(brightness(positive.patches[pos])>10);assert.ok(brightness(negative.patches[pos])<=3);assert.ok(brightness(other.patches[neg])>10);assert.ok(brightness(otherPositive.patches[neg])<=3);
        assert.ok(brightness(positive.patches[top])>10);equalRGB(positive.patches[top],negative.patches[top]);equalRGB(positive.patches[top],positive.patches['0-top']);equalRGB(positive.patches[pos],positive.patches['0-positiveX']);
        equalRGB(negative.patches[top],moved.patches[top]);equalRGB(negative.patches[pos],moved.patches[pos]);equalRGB(positive.patches[top],restored.patches[top]);equalRGB(positive.patches[pos],restored.patches[pos]);
       }
       const translated=await record('object-translated','moveObject'),objectRestored=await record('object-restored','restoreObject');
       for(const next of [translated,objectRestored]){
        vector(next.l.view,restored.l.view);vector(next.l.position,restored.l.position);vector(next.l.direction,restored.l.direction);
        for(const key of Object.keys(restored.patches))equalRGB(next.patches[key],restored.patches[key]);
       }
       assert.ok(brightness(translated.patches['1-top'])>10&&brightness(translated.patches['1-positiveX'])>10,'Translated cube retains its illuminated faces');
      }
     }else if(c.id==='lighting-point'||c.id==='lighting-color'){
      const color=c.id==='lighting-color',x=color?1.5:2;
      const waitFrames=async()=>{const f=(await read()).frames;await page.waitForFunction(f=>window.__qaReadScene().frames>=f+4,f);};
      const lighting=()=>page.evaluate(()=>window.__qaLighting());
      const initial=await lighting();
      const click=async id=>{if(id)await page.locator('#qa-'+id).click();await waitFrames();};
      const measure=async name=>{
       const file=c.id+'-'+name+'.png',png=await canvas.screenshot({path:path.join(output,file)});
       const measured=await page.evaluate(async({data,x})=>{
        const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
        const surface=document.createElement('canvas');surface.width=img.width;surface.height=img.height;
        const ctx=surface.getContext('2d');ctx.drawImage(img,0,0);
        const patches=[-x,x].map(center=>{
         const px=Math.round(img.width*(.5+center/7.5)),py=Math.round(img.height/2);
         const values=ctx.getImageData(px-4,py-4,9,9).data;
         const channels=[[],[],[]];
         for(let i=0;i<values.length;i+=4)for(let k=0;k<3;k++)channels[k].push(values[i+k]);
         return {px,py,rgb:channels.map(c=>c.sort((a,b)=>a-b)[40])};
        });
        return {width:img.width,height:img.height,patches};
       },{data:png.toString('base64'),x});
       const result={file,...measured};row.files.push(result);return result;
      };
      const rgb=shot=>shot.patches.map(p=>p.rgb);
      const brightness=rgb=>rgb.reduce((a,b)=>a+b,0)/3;
      const verify=async(name,position,range,diffuse,intensity,enabled)=>{
       const l=await lighting(),s=await read();
       vector(l.position,position);vector(l.diffuse,diffuse);vector(l.specular,[0,0,0]);close(l.range,range);close(l.intensity,intensity);assert.equal(l.enabled,enabled);assert.equal(l.sameFalloff,true);assert.equal(l.sameLight,true);
       assert.deepEqual(s.meshes,state.meshes);assert.equal(s.meshes.length,2);assert.equal(s.lights.length,1);vector(s.meshes[0].position,[-x,.5,0]);vector(s.meshes[1].position,[x,.5,0]);for(const mesh of s.meshes)vector(mesh.world,[1,1,1]);
       vector(l.view,initial.view);vector(l.bounds,initial.bounds);assert.deepEqual(l.surfaces,initial.surfaces);
       for(const surface of l.surfaces){vector(surface.specular,[0,0,0]);vector(surface.emissive,[0,0,0]);}
       const image=await measure(name);assert.equal(image.width,1000);assert.equal(image.height,600);row.lightEvidence.push({name,parameters:l,patches:image.patches});return image;
      };
      row.lightEvidence=[];
      if(!color){
       for(const surface of initial.surfaces)vector(surface.diffuse,[.7,.7,.7]);
       const results=[];
       for(const [name,id,x,range] of [['initial',null,-2,10],['right','right',2,10],['short','short',2,3],['boundary','boundary',2,1],['restore','restore',-2,10]]){
        await click(id);const image=await verify(name,[x,2,0],range,[1,1,1],1,true);results.push(rgb(image).map(brightness));
       }
       assert.ok(results[0][0]>results[0][1]+10,'Nearer left top face should be brighter');
       assert.ok(results[1][1]>results[1][0]+10,'Moving the light must reverse brightness ordering');
       assert.ok(results[2][0]<=3,'All points on the distant cube are outside the range');assert.ok(results[2][1]>10);
       assert.ok(results[1][0]>results[2][0]+3,'Distant cube was lit at range 10');
       assert.ok(results[2][1]>results[3][1]+5,'At range 1 even the nearest point of the right cube is at the boundary');
       assert.ok(results[3].every(value=>value<=3));
       results[4].forEach((value,i)=>assert.ok(Math.abs(value-results[0][i])<=2));
       row.brightness=results;
       row.distanceModel=[10,3,1].map(range=>({range,distance:1,factor:Math.max(0,1-1/range)}));
      }else{
       vector(initial.surfaces[0].diffuse,[1,1,1]);vector(initial.surfaces[1].diffuse,[1,0,0]);
       const white=[1,1,1],red=[1,0,0],blue=[0,0,1],position=[0,3,-2];
       const values={};
       for(const [name,id,diffuse,intensity,enabled] of [['white',null,white,1,true],['red','red',red,1,true],['blue','blue',blue,1,true],['white-restored','white',white,1,true],['zero','zero',white,0,true],['half','half',white,.5,true],['one','one',white,1,true],['double','double',white,2,true],['off','off',white,2,false],['off-intensity-one','one',white,1,false],['enabled-again','enable',white,1,true]]){
        await click(id);values[name]=rgb(await verify(name,position,10,diffuse,intensity,enabled));
       }
       const pure=(rgb,channel)=>{assert.ok(rgb[channel]>10);for(let i=0;i<3;i++)if(i!==channel)assert.ok(rgb[i]<=3);};
       assert.ok(values.white[0].every(v=>v>10));pure(values.white[1],0);
       for(const value of values.red)pure(value,0);
       pure(values.blue[0],2);assert.ok(values.blue[1].every(v=>v<=3));
       assert.ok(values.zero.flat().every(v=>v<=3));assert.ok(values.off.flat().every(v=>v<=3));
       for(let i=0;i<2;i++){const channel=0;assert.ok(values.half[i][channel]>3&&values.one[i][channel]>values.half[i][channel]+3&&values.double[i][channel]>values.one[i][channel]+3);}
       assert.ok(values['off-intensity-one'].flat().every(v=>v<=3));
       assert.deepEqual(values.white,values['enabled-again']);
       assert.deepEqual(values.white,values['white-restored']);assert.deepEqual(values.white,values.one);
       row.diffusePixels=values;
      }
     }else if(c.id.startsWith('camera-input-')){
      const readNav=()=>page.evaluate(()=>window.__qaNavigation());
      const waitFrames=async(n=3)=>{const f=(await read()).frames;await page.waitForFunction(([f,n])=>window.__qaReadScene().frames>=f+n,[f,n]);};
      const click=async id=>{await page.locator('#qa-'+id).click();await waitFrames();};
      const focus=async()=>{await canvas.focus();await waitFrames();};
      const settle=async()=>{
       await page.waitForFunction(()=>{const n=window.__qaNavigation();return [n.orbit,n.free].filter(Boolean).every(s=>s.offsets.every(v=>Math.abs(v)<1e-6));},undefined,{timeout:15000});
       await waitFrames(3);
      };
      const capture=async name=>{const frame=await sample(page,canvas,c.id+'-'+name+'.png',bg);row.files.push(frame);return frame;};
      const verify=async(mode,owner)=>{
       const n=await readNav();assert.equal(n.mode,mode);assert.equal(n.owner,owner);assert.equal(n.activeIsExpected,true);assert.equal(n.scenes,1);assert.equal(n.loops,1);
       assert.equal(n.cameras,c.id.endsWith('combined')?2:1);for(const camera of [n.orbit,n.free].filter(Boolean))assert.equal(camera.registered,true);
       assert.deepEqual((await read()).meshes,state.meshes);return n;
      };
      const sameCamera=(before,after)=>{vector(before.position,after.position);vector(before.forward,after.forward);if(before.angles)vector(before.angles,after.angles);if(before.target)vector(before.target,after.target);if(before.rotation)vector(before.rotation,after.rotation);};
      const changed=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))>.01;
      const wheel=async delta=>{const r=await canvas.boundingBox();assert.ok(r);await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.wheel(0,delta);await waitFrames();};
      const walkForward=async()=>{await page.keyboard.down('ArrowUp');try{await waitFrames(8);}finally{await page.keyboard.up('ArrowUp');}await settle();};
      const focusState=()=>page.evaluate(()=>({active:document.activeElement?.id||document.activeElement?.tagName,order:Array.from(document.querySelectorAll('button,canvas,input')).map(el=>({id:el.id,tabIndex:el.tabIndex}))}));
      const tabTo=async id=>{
       const before=await focusState();await page.keyboard.press('Tab');const after=await focusState();
       (row.focusEvidence??=[]).push({expected:id,before,after});
       assert.equal(after.active,id,'Tab focus transition '+JSON.stringify({before,after}));
      };
      const orbitReset=async(target=[0,0,0])=>{
       const n=await verify('orbit',null),o=n.orbit;
       vector(o.angles,[-Math.PI/2,Math.PI/3,6]);vector(o.position,[target[0],target[1]+3,target[2]-3*Math.sqrt(3)]);vector(o.target,target);vector(o.forward,[0,-.5,Math.sqrt(3)/2]);vector(o.offsets,[0,0,0,0,0]);vector(o.limits,[3,12,.2,Math.PI/2]);
       close(Math.hypot(...o.position.map((v,i)=>v-target[i])),6);await waitFrames(12);const settled=(await readNav()).orbit;sameCamera(o,settled);assert.equal(settled.id,o.id);return n;
      };
      const freeReset=async()=>{
       const n=await verify('free',null),w=n.free;vector(w.position,[0,1.7,-8]);vector(w.forward,[0,0,1]);vector(w.offsets,[0,0,0,0,0]);assert.equal(w.collisions,false);assert.equal(w.gravity,false);await waitFrames(12);sameCamera(w,(await readNav()).free);return n;
      };
      row.navigation={initial:await readNav(),touch:{status:'not-tested',reason:'No physical touch device in Chromium CI'}};
      if(c.id==='camera-input-orbit'){
       await click('reset');const initial=await orbitReset();
       await focus();await verify('orbit','orbit');await drag(page,canvas);await settle();
       const rotated=await verify('orbit','orbit');assert.ok(changed(initial.orbit.position,rotated.orbit.position));vector(rotated.orbit.target,[0,0,0]);assert.ok(rotated.orbit.angles[1]>=.2-1e-5&&rotated.orbit.angles[1]<=Math.PI/2+1e-5);row.navigation.rotated=rotated;await capture('rotated');
       row.navigation.limits=[];
       for(const [name,delta,limit] of [['near',-1200,3],['far',1200,12]]){
        for(let k=0;k<12;k++){await wheel(delta);await settle();if(Math.abs((await readNav()).orbit.angles[2]-limit)<1e-5)break;}
        const n=await verify('orbit','orbit');close(n.orbit.angles[2],limit);vector(n.orbit.target,[0,0,0]);row.navigation.limits.push({name,state:n.orbit});await capture(name);
       }
       await wheel(-1200);await drag(page,canvas);await click('reset');row.navigation.reset=await orbitReset();await capture('reset');
       const target=[2,1,-3],cameraId=initial.orbit.id;
       row.navigation.targetResets=[];
       const recordReset=async(name,expected)=>{const n=await orbitReset(expected);assert.equal(n.orbit.id,cameraId);const frame=await capture(name);row.navigation.targetResets.push({name,expected,state:n,file:frame.file});return n;};
       await click('reset');await recordReset('origin-repeat',[0,0,0]);
       await click('translated');const translated=await recordReset('translated-target',target);
       await focus();await drag(page,canvas);await wheel(-120);await settle();const shifted=await verify('orbit','orbit');assert.equal(shifted.orbit.id,cameraId);vector(shifted.orbit.target,target);assert.ok(changed(translated.orbit.position,shifted.orbit.position));row.navigation.translatedMoved=shifted;
       await click('reset');await recordReset('translated-reset',target);
       await click('reset');await recordReset('translated-repeat',target);
       await click('origin');const restored=await recordReset('origin-restored',[0,0,0]);sameCamera(initial.orbit,restored.orbit);
      }else if(c.id==='camera-input-free'){
       const left=state.meshes.filter(m=>m.position[0]<0),right=state.meshes.filter(m=>m.position[0]>0);assert.equal(left.length,3);assert.equal(right.length,3);
       for(const mesh of left)close(mesh.max[0],-1.5);for(const mesh of right)close(mesh.min[0],1.5);close(right[0].min[0]-left[0].max[0],3);
       await click('reset');const initial=await freeReset();await page.locator('#qa-close').focus();await tabTo('renderCanvas');
       await verify('free','free');await walkForward();const moved=await verify('free','free');assert.ok(moved.free.position[2]>initial.free.position[2]+.01);row.navigation.moved=moved;await capture('forward');
       await drag(page,canvas);await settle();const turned=await verify('free','free');assert.ok(changed(moved.free.forward,turned.free.forward));row.navigation.turned=turned;await capture('turned');
       await click('reset');row.navigation.reset=await freeReset();await capture('reset');
       await focus();await tabTo('qa-outside');
       const outside=await verify('free',null);await walkForward();sameCamera(outside.free,(await readNav()).free);row.navigation.outside=await readNav();
      }else{
       row.navigation.switches=[];row.navigation.inputTrials=[];
       for(const mode of ['free','orbit','free','orbit','free','orbit']){
        await click(mode);await focus();const n=await verify(mode,mode);row.navigation.switches.push({mode,owner:n.owner,cameras:n.cameras,loops:n.loops});
       }
       for(const mode of ['orbit','free']){
        const other=mode==='orbit'?'free':'orbit';
        await click(mode);await click('reset');await click('enable');await focus();const before=await verify(mode,mode);
        if(mode==='orbit'){await drag(page,canvas);await wheel(-120);}else{await walkForward();await drag(page,canvas);}
        await settle();const moved=await verify(mode,mode);assert.ok(changed(before[mode].position,moved[mode].position)||changed(before[mode].forward,moved[mode].forward));sameCamera(before[other],moved[other]);await capture(mode+'-enabled');
        await click('disable');await focus();const blocked=await verify(mode,null);assert.equal(blocked.enabled,false);
        await drag(page,canvas);await wheel(-120);await walkForward();await settle();
        const blockedAfter=await verify(mode,null);sameCamera(blocked[mode],blockedAfter[mode]);sameCamera(blocked[other],blockedAfter[other]);await capture(mode+'-disabled');
        await click('enable');await focus();const restored=await verify(mode,mode);
        if(mode==='orbit')await drag(page,canvas);else await walkForward();
        await settle();const restoredAfter=await verify(mode,mode);assert.ok(changed(restored[mode].position,restoredAfter[mode].position)||changed(restored[mode].forward,restoredAfter[mode].forward));sameCamera(restored[other],restoredAfter[other]);await capture(mode+'-restored');
        row.navigation.inputTrials.push({mode,before,moved,blocked,blockedAfter,restored,restoredAfter});
       }
       await tabTo('qa-outside');
       const outside=await verify('free',null);await walkForward();sameCamera(outside.free,(await readNav()).free);row.navigation.outside=await readNav();
      }
      const lifecycle=()=>page.evaluate(()=>window.__qaNavigationLifecycle());
      await page.locator('#qa-close').click();const closed=await lifecycle();assert.equal(closed.disposed,true);assert.equal(closed.owner,null);assert.equal(closed.loops,0);assert.equal(closed.sceneDisposals,1);assert.equal(closed.engineDisposals,1);
      await page.locator('#qa-reset').click();await page.locator('#qa-enable').click();await page.locator('#qa-close').click();await canvas.focus();await page.keyboard.press('ArrowUp');await drag(page,canvas);await wheelAfterDispose();
      async function wheelAfterDispose(){const r=await canvas.boundingBox();assert.ok(r);await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.wheel(0,120);await page.waitForTimeout(300);}
      const afterClose=await lifecycle();assert.deepEqual(afterClose,closed);row.disposeEvidence={closed,afterClose};
     }else if(c.id==='camera-fixed-views'||c.id==='camera-target'){
      const waitFrames=async()=>{const f=(await read()).frames;await page.waitForFunction(f=>window.__qaReadScene().frames>=f+3,f);};
      const click=async id=>{await page.locator('#qa-'+id).click();await waitFrames();};
      const view=()=>page.evaluate(()=>window.__qaCameraView());
      const capture=async name=>{const frame=await sample(page,canvas,c.id+'-'+name+'.png',bg);row.files.push(frame);return frame;};
      const verifyWorld=async()=>{const s=await read();assert.deepEqual(s.meshes,state.meshes);assert.equal(s.engine.scenes,1);};
      const unchangedByDrag=async before=>{await drag(page,canvas);await waitFrames();await page.waitForTimeout(300);const after=await view();vector(after.position,before.position);vector(after.forward,before.forward);vector(after.view,before.view);await verifyWorld();};
      row.views=[];
      if(c.id==='camera-fixed-views'){
       let first,second,firstFile,secondFile;
       for(const [i,id] of ['first','second','first','second','first','second','second'].entries()){
        await click(id);const v=await view();
        assert.equal(v.active,id==='first'?'camera':'second-camera');assert.equal(v.originalActive,id==='first');assert.equal(v.secondActive,id==='second');assert.equal(v.cameras,2);assert.equal(v.scenes,1);assert.equal(v.loops,1);assert.equal(v.originalPresent,true);assert.equal(v.secondPresent,true);
        await verifyWorld();
        if(id==='second'){vector(v.position,[5,3,-5]);const len=Math.sqrt(59);vector(v.forward,[-5/len,-3/len,5/len]);}
        const frame=await capture(i+'-'+id);
        if(id==='first'){if(first){vector(v.view,first.view);}else{first=v;firstFile=frame.file;await unchangedByDrag(v);}}
        else{if(second){vector(v.view,second.view);}else{second=v;secondFile=frame.file;await unchangedByDrag(v);}}
        row.views.push({id,...v});
       }
       assert.notDeepEqual(first.view,second.view);
       assert.notDeepEqual(await fs.readFile(path.join(output,firstFile)),await fs.readFile(path.join(output,secondFile)),'Fixed viewpoints must have distinguishable images');
       await click('restoreInput');const before=await view();assert.equal(before.originalActive,true);
       await drag(page,canvas);await page.waitForFunction(p=>{const v=window.__qaCameraView().position;return Math.hypot(...v.map((x,i)=>x-p[i]))>.01;},before.position);
       await verifyWorld();row.inputRestored={before,after:await view()};await capture('input-restored');
      }else{
       for(const [i,id] of ['left','right','left'].entries()){
        await click(id);const v=await view(),x=id==='left'?-2:2;
        assert.equal(v.selected,id==='left'?0:1);vector(v.position,[0,2,-8]);vector(v.target,[x,0,0]);vector(v.forward,[x/Math.sqrt(72),-2/Math.sqrt(72),8/Math.sqrt(72)]);
        assert.equal(v.cameras,1);assert.equal(v.scenes,1);assert.equal(v.loops,1);assert.equal(v.originalActive,true);await verifyWorld();
        assert.ok(row.console.includes('QA target '+JSON.stringify({direction:[x,-2,8],position:[0,2,-8]})));
        row.views.push({id,...v});await capture(i+'-'+id);await unchangedByDrag(v);
       }
       assert.notDeepEqual(row.views[0].view,row.views[1].view);vector(row.views[0].view,row.views[2].view);
       await click('right');const aimed=await view();await capture('before-observer-move');
       await click('move');const moved=await view();vector(moved.position,[1,2,-8]);vector(moved.forward,aimed.forward);vector(moved.target,[2,0,0]);assert.notDeepEqual(moved.view,aimed.view);await verifyWorld();await capture('observer-moved');
       await click('right');const reaimed=await view();vector(reaimed.position,[1,2,-8]);vector(reaimed.forward,[1/Math.sqrt(69),-2/Math.sqrt(69),8/Math.sqrt(69)]);assert.notDeepEqual(reaimed.forward,moved.forward);
       assert.ok(row.console.includes('QA target '+JSON.stringify({direction:[1,-2,8],position:[1,2,-8]})));await verifyWorld();await capture('observer-reaimed');
       row.targetTransfer={aimed,moved,reaimed};
      }
      const lifecycle=()=>page.evaluate(()=>window.__qaViewLifecycle());
      await page.locator('#qa-close').click();const closed=await lifecycle();
      assert.equal(closed.disposed,true);assert.equal(closed.sceneDisposals,1);assert.equal(closed.engineDisposals,1);assert.equal(closed.loops,0);
      await page.locator('#qa-close').click();await page.locator(c.id==='camera-fixed-views'?'#qa-first':'#qa-left').click();
      await page.waitForTimeout(300);assert.deepEqual(await lifecycle(),closed);
      row.disposeEvidence={closed,after:await lifecycle()};
     }else if(c.id==='camera-orthographic'||c.id==='camera-clipping'){
      const waitFrames=async()=>{const f=(await read()).frames;await page.waitForFunction(f=>window.__qaReadScene().frames>=f+3,f);};
      const click=async id=>{await page.locator('#qa-'+id).click();await waitFrames();};
      const measure=async name=>{
       const file=c.id+'-'+name+'.png',png=await canvas.screenshot({path:path.join(output,file)});
       const measured=await page.evaluate(async data=>{
        const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
        const surface=document.createElement('canvas');surface.width=img.width;surface.height=img.height;
        const ctx=surface.getContext('2d');ctx.drawImage(img,0,0);const pixels=ctx.getImageData(0,0,img.width,img.height).data;
        const bounds=Array.from({length:3},()=>({minX:img.width,minY:img.height,maxX:-1,maxY:-1,count:0}));
        for(let y=0;y<img.height;y++)for(let x=0;x<img.width;x++){
         const i=(y*img.width+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];
         const k=r>150&&r>g*1.6&&r>b*2?0:g>130&&b>90&&g>r*2&&b>r*1.8?1:b>150&&b>r*2&&b>g*1.8?2:-1;
         if(k<0)continue;const box=bounds[k];box.count++;box.minX=Math.min(box.minX,x);box.minY=Math.min(box.minY,y);box.maxX=Math.max(box.maxX,x);box.maxY=Math.max(box.maxY,y);
        }
        return {width:img.width,height:img.height,objects:bounds.map(b=>({...b,width:b.count?b.maxX-b.minX+1:0,height:b.count?b.maxY-b.minY+1:0}))};
       },png.toString('base64'));
       const record={file,...measured};row.files.push(record);return record;
      };
      const bounds=()=>page.evaluate(()=>window.__qaBounds());
      const fullyVisible=(b,shot)=>assert.ok(b.count>100&&b.minX>0&&b.minY>0&&b.maxX<shot.width-1&&b.maxY<shot.height-1,'Object must be fully visible');
      if(c.id==='camera-orthographic'){
       row.orthographic=[];
       let initialMeshes,initialOrbit,initialPosition;
       for(const [name,width,span,action] of [['800-span10',800,10,null],['1200-span10',1200,10,null],['1200-span5',1200,5,'span5'],['800-span5',800,5,null],['800-span10-restored',800,10,'span10']]){
        await page.setViewportSize({width,height:800});
        await page.waitForFunction(width=>window.__qaReadScene().css[0]===width&&window.__qaReadScene().css[1]===600,width);
        if(action)await click(action);else await waitFrames();
        const p=await bounds(),s=await read();assert.equal(p.ortho,true);assert.equal(p.span,span);vector(p.buffer,s.buffer);
        const aspect=s.buffer[0]/s.buffer[1];vector(p.edges,[-span*aspect/2,span*aspect/2,-span/2,span/2]);assert.equal(s.meshes.length,3);
        s.meshes.forEach((m,i)=>{vector(m.position,[-1.5+1.5*i,0,0]);vector(m.world,[1,0,1]);assert.equal(m.enabled,true);});
        if(!initialMeshes){initialMeshes=s.meshes;initialOrbit=p.orbit;initialPosition=p.position;}else{assert.deepEqual(s.meshes,initialMeshes);vector(p.orbit,initialOrbit);vector(p.position,initialPosition);}
        const shot=await measure(name),expected=shot.height/span;
        assert.equal(shot.width,width);assert.equal(shot.height,600);
        shot.objects.forEach(b=>{fullyVisible(b,shot);assert.ok(Math.abs(b.height-expected)<=3);assert.ok(Math.abs(b.width-expected)<=3);});
        row.orthographic.push({name,parameters:p,measured:shot.objects.map(b=>[b.width,b.height]),expected});
       }
       // A 450x600 portrait buffer has the same 3:4 aspect as 600x800.
       await page.setViewportSize({width:450,height:800});
       await page.waitForFunction(()=>window.__qaReadScene().css[0]===450&&window.__qaReadScene().css[1]===600);
       await click('span5');const narrow=await bounds();vector(narrow.buffer,[450,600]);vector(narrow.edges,[-1.875,1.875,-2.5,2.5]);
       const clipped=await measure('portrait-span5');fullyVisible(clipped.objects[1],clipped);
       assert.ok(clipped.objects[0].count>100&&clipped.objects[2].count>100);assert.ok(clipped.objects[0].width<clipped.objects[1].width-5&&clipped.objects[2].width<clipped.objects[1].width-5);
       await click('span6');const fit=await bounds();vector(fit.edges,[-2.25,2.25,-3,3]);
       const fitted=await measure('portrait-span6');fitted.objects.forEach(b=>{fullyVisible(b,fitted);assert.ok(Math.abs(b.width-100)<=3&&Math.abs(b.height-100)<=3);});
       assert.deepEqual((await read()).meshes,initialMeshes);vector(fit.position,initialPosition);vector(fit.orbit,initialOrbit);
       row.portrait={clipped:{parameters:narrow,objects:clipped.objects},fitted:{parameters:fit,objects:fitted.objects}};
       await page.setViewportSize({width:800,height:800});await page.waitForFunction(()=>window.__qaReadScene().css[0]===800);await click('span10');
       await click('perspective');const p=await bounds();assert.equal(p.ortho,false);vector(p.position,initialPosition);assert.deepEqual((await read()).meshes,initialMeshes);
       const shot=await measure('perspective');shot.objects.forEach(b=>fullyVisible(b,shot));row.perspectiveComparison={parameters:p,measured:shot.objects.map(b=>[b.width,b.height])};
       await click('orthographic');const restored=await bounds();assert.equal(restored.ortho,true);vector(restored.position,initialPosition);
       const last=await measure('orthographic-restored');last.objects.forEach(b=>{fullyVisible(b,last);assert.ok(Math.abs(b.height-last.height/10)<=3);});
      }else{
       row.clipping=[];
       for(const [name,action,near,far,visibility] of [['all',null,.1,30,[true,true,true]],['two','two',3,20,[false,true,true]],['one','one',3,10,[false,true,false]],['partial','partial',.1,8,[true,true,false]],['restored','restore',.1,30,[true,true,true]]]){
        if(action)await click(action);else await waitFrames();
        const p=await bounds(),s=await read();close(p.near,near);close(p.far,far);close(p.fov,Math.PI/3);vector(p.position,[0,1,0]);vector(p.target,[0,1,1]);assert.equal(p.inputs,0);assert.equal(s.meshes.length,3);
        const depths=[[1.5,2.5],[7.5,8.5],[14.5,15.5]];
        s.meshes.forEach((m,i)=>{assert.equal(m.enabled,true);vector(m.world,[1,1,1]);vector([m.min[2],m.max[2]],depths[i]);});
        const shot=await measure(name);assert.ok(shot.width/shot.height>=16/9);
        shot.objects.forEach((b,i)=>{if(visibility[i])fullyVisible(b,shot);else assert.equal(b.count,0,'Clipped mesh must not contribute colored pixels');});
        row.clipping.push({name,parameters:p,depths,visible:shot.objects.map(b=>b.count>0),pixels:shot.objects.map(b=>b.count)});
       }
       const partial=row.clipping[3];assert.ok(partial.depths[1][0]<partial.parameters.far&&partial.parameters.far<partial.depths[1][1]);
       // The front face can occlude the cut, so unchanged coverage is not evidence against clipping.
       partial.intersectedDepthRange=partial.depths[1];
       assert.deepEqual(row.clipping[0].pixels,row.clipping[4].pixels);
       row.obliqueClipping=[];
       for(const [name,action,far] of [['oblique-full','oblique',30],['oblique-partial','obliquePartial',Math.sqrt(50)-.25],['oblique-restored','obliqueFull',30]]){
        await click(action);const p=await bounds(),s=await read();
        vector(p.position,[5,1,3]);vector(p.target,[0,1,8]);close(p.near,.1);close(p.far,far);close(p.fov,Math.PI/3);assert.equal(p.inputs,0);
        assert.deepEqual(s.meshes,state.meshes);
        const expected=s.meshes.map(m=>{const z=[];for(const x of [m.min[0],m.max[0]])for(const y of [m.min[1],m.max[1]])for(const zWorld of [m.min[2],m.max[2]])z.push((5-x+zWorld-3)/Math.sqrt(2));return [Math.min(...z),Math.max(...z)];});
        p.depths.forEach((range,i)=>vector(range,expected[i]));
        const shot=await measure(name);fullyVisible(shot.objects[1],shot);
        row.obliqueClipping.push({name,parameters:p,depths:expected,pixels:shot.objects.map(b=>b.count)});
       }
       const [full,cut,restored]=row.obliqueClipping;
       assert.ok(cut.depths[1][0]<cut.parameters.far&&cut.parameters.far<cut.depths[1][1]);
       assert.ok(cut.pixels[1]<full.pixels[1]-5,'Oblique cut must remove visible fragments of the middle cube');
       assert.deepEqual(restored.pixels,full.pixels);
       await click('restore');const p=await bounds();vector(p.position,[0,1,0]);vector(p.target,[0,1,1]);close(p.far,30);
       const final=await measure('original-view-restored');assert.deepEqual(final.objects.map(b=>b.count),row.clipping[0].pixels);
      }
     }else if(c.id==='camera-perspective'){
      const waitFrames=async()=>{const f=(await read()).frames;await page.waitForFunction(f=>window.__qaReadScene().frames>=f+3,f);};
      const click=async id=>{await page.locator('#qa-'+id).click();await waitFrames();};
      const capture=async name=>{
       const file=c.id+'-'+name+'.png',png=await canvas.screenshot({path:path.join(output,file)});
       const measured=await page.evaluate(async data=>{
        const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
        const surface=document.createElement('canvas');surface.width=image.width;surface.height=image.height;
        const ctx=surface.getContext('2d');ctx.drawImage(image,0,0);
        const pixels=ctx.getImageData(0,0,image.width,image.height).data;
        const bounds=[{minX:image.width,minY:image.height,maxX:-1,maxY:-1,count:0},{minX:image.width,minY:image.height,maxX:-1,maxY:-1,count:0}];
        for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
         const i=(y*image.width+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];
         // Exclude the dark background and mixed antialiased edge pixels.
         const k=r>150&&r>g*1.6&&r>b*2?0:g>130&&b>90&&g>r*2&&b>r*1.8?1:-1;
         if(k<0)continue;const box=bounds[k];box.count++;box.minX=Math.min(box.minX,x);box.minY=Math.min(box.minY,y);box.maxX=Math.max(box.maxX,x);box.maxY=Math.max(box.maxY,y);
        }
        return {width:image.width,height:image.height,plates:bounds.map(b=>({...b,width:b.maxX-b.minX+1,height:b.maxY-b.minY+1}))};
       },png.toString('base64'));
       const record={file,...measured};row.files.push(record);return record;
      };
      row.projection=[];
      for(const [name,action,angle,z,farX,farZ=8] of [['initial',null,60,0,2],['fov35','fov35',35,0,2],['fov55','fov55',55,0,2],['fov80','fov80',80,0,2],['back','back',55,-4,2],['side','side',60,0,1.5],['deep','deep',60,0,2,12],['restore','restore',60,0,2]]){
       if(action)await click(action);else await waitFrames();
       const p=await page.evaluate(()=>window.__qaProjection());vector(p.position,[0,1,z]);vector(p.target,[0,1,z+1]);close(p.fov,angle*Math.PI/180);close(p.near,.1);close(p.far,30);assert.equal(p.vertical,true);assert.equal(p.perspective,true);assert.equal(p.attachedInputs,0);
       vector(p.depths,[4-z,farZ-z]);
       const s=await read();assert.equal(s.meshes.length,2);vector(s.meshes[0].position,[-1,1,4]);vector(s.meshes[1].position,[farX,1,farZ]);for(const m of s.meshes){vector(m.world,[1,1,0]);assert.equal(m.enabled,true);}
       const shot=await capture(name);assert.ok(shot.width/shot.height>=4/3);
       const expected=p.depths.map(d=>shot.height/(2*d*Math.tan(p.fov/2)));
       shot.plates.forEach((b,i)=>{assert.ok(b.count>100);assert.ok(b.minX>0&&b.minY>0&&b.maxX<shot.width-1&&b.maxY<shot.height-1,'Plate must be fully visible');assert.ok(Math.abs(b.height-expected[i])<=3,'Projected height '+b.height+' expected '+expected[i]);assert.ok(Math.abs(b.width-b.height)<=3,'Square plate must preserve aspect');});
       const ratio=shot.plates[0].height/shot.plates[1].height;
       const expectedRatio=p.depths[1]/p.depths[0];
       const ratioTolerance=3*(1+expectedRatio)/Math.max(1,expected[1]-3);
       assert.ok(Math.abs(ratio-expectedRatio)<=ratioTolerance);
       row.projection.push({name,parameters:p,expectedPixels:expected,measuredPixels:shot.plates.map(b=>b.height),ratio,expectedRatio,ratioTolerance});
      }
      assert.ok(row.projection[1].measuredPixels.every((h,i)=>h>row.projection[2].measuredPixels[i]&&row.projection[2].measuredPixels[i]>row.projection[3].measuredPixels[i]));
      for(const i of [5,7])row.projection[i].measuredPixels.forEach((h,j)=>assert.ok(Math.abs(h-row.projection[0].measuredPixels[j])<=2));
      close(row.projection[6].expectedRatio,3);
      const originalViewport=page.viewportSize();row.aspectEvidence=[];
      for(const width of [1209,680,510]){
       await page.setViewportSize({width,height:900});await page.waitForFunction(width=>window.__qaReadScene().css[0]===width,width);await waitFrames();
       const p=await page.evaluate(()=>window.__qaProjection());
       const aspect=p.buffer[0]/p.buffer[1],horizontal=2*Math.atan(1/p.projection[0]),vertical=2*Math.atan(1/p.projection[5]);
       close(p.fov,Math.PI/3);close(vertical,Math.PI/3);close(horizontal,2*Math.atan(aspect*Math.tan(Math.PI/6)));
       vector(p.position,[0,1,0]);vector(p.depths,[4,8]);row.aspectEvidence.push({buffer:p.buffer,aspect,horizontalDegrees:horizontal*180/Math.PI,verticalDegrees:vertical*180/Math.PI});
       await capture('aspect-'+width);
      }
      assert.ok(row.aspectEvidence[0].horizontalDegrees>row.aspectEvidence[1].horizontalDegrees&&row.aspectEvidence[1].horizontalDegrees>row.aspectEvidence[2].horizontalDegrees);
      await page.setViewportSize(originalViewport);await waitFrames();
      await drag(page,canvas);await waitFrames();
      const p=await page.evaluate(()=>window.__qaProjection());vector(p.position,[0,1,0]);vector(p.target,[0,1,1]);
     }else if(c.id.startsWith('transform-')){
      const waitFrames=async()=>{
       const frames=(await read()).frames;await page.waitForFunction(frames=>window.__qaReadScene().frames>=frames+3,frames);
      };
      const click=async id=>{await page.locator('#qa-'+id).click();await waitFrames();};
      const capture=async name=>{const frame=await sample(page,canvas,c.id+'-'+name+'.png',bg);row.files.push(frame);return frame;};
      const mesh=async name=>{const m=(await read()).meshes.find(m=>m.name===name);assert.ok(m,name);return m;};
      const transform=()=>page.evaluate(()=>window.__qaTransform());
      const orbit=async()=>{
       const before=await read();await drag(page,canvas);
       await page.waitForFunction(before=>{const v=window.__qaReadScene().orbit;return Math.abs(v[0]-before[0])+Math.abs(v[1]-before[1])>.01;},before.orbit);
       await waitFrames();const after=await read();
       assert.deepEqual(after.meshes,before.meshes);await capture('orbit');
       return {before:before.orbit,after:after.orbit};
      };
      if(c.id==='transform-layout'){
       const check=async(width=1.6)=>{
        const a=(await read()).meshes;assert.equal(a.length,3);assert.equal((await transform()).identities,true);
        a.forEach((m,i)=>{vector(m.position,[-2+(width+.4)*i,.6,0]);vector(m.local,[1.6,1.2,.9]);vector(m.world,[width,1.2,.9]);close(m.min[1],0);close(m.max[1],1.2);});
        close(a[1].min[0]-a[0].max[0],.4);close(a[2].min[0]-a[1].max[0],.4);return a;
       };
       row.layout={initial:await check()};
       await click('absolute');await check();
       await click('relative');vector((await mesh('container-0')).position,[0,.6,0]);await capture('relative-twice');
       await click('restore');row.layout.restored=await check();await capture('restored');
       row.layout.wider=[];
       for(let i=0;i<2;i++){await click('wide');row.layout.wider.push(await check(2.2));await capture('wider-'+i);}
       row.layout.orbit=await orbit();
       await click('restore');await check();await capture('original-width');
      }else if(c.id==='transform-rotation'){
       row.rotations=[];
       for(const [i,[id,angle,offset,dims]] of [[null,0,[1,0,0],[2,1,.5]],['yaw90',Math.PI/2,[0,0,-1],[.5,1,2]],['yawMinus90',-Math.PI/2,[0,0,1],[.5,1,2]],['yaw90',Math.PI/2,[0,0,-1],[.5,1,2]],['yaw90',Math.PI/2,[0,0,-1],[.5,1,2]],['yaw180',Math.PI,[-1,0,0],[2,1,.5]],['restore',0,[1,0,0],[2,1,.5]]].entries()){
        if(id)await click(id);
        const t=await transform();vector(t[0].center,[-2,.5,0]);vector(t[1].center,[2,.5,0]);
        vector(t[0].offset,[1,0,0]);vector(t[1].offset,offset);close(t[1].rotation[1],angle);
        vector((await mesh('container-1')).world,dims);row.rotations.push(t);await capture(i+'-'+(id||'initial'));
       }
      }else if(c.id==='transform-scale'){
       row.scales=[];
       for(const [i,[id,scale]] of [[null,1],['double',2],['double',2],['half',.5],['half',.5],['restore',1]].entries()){
        if(id)await click(id);const m=await mesh('crate');vector(m.world,[1.5*scale,1.5*scale,1.5*scale]);close(m.min[1],0);close(m.max[1],1.5*scale);
        assert.deepEqual(await transform(),{sameGeometry:true,deckSameGeometry:true,vertices:24,deckVertices:24});vector(m.local,[1.5,1.5,1.5]);vector(m.scale,[scale,scale,scale]);row.scales.push({scale,mesh:m});await capture(i+'-'+(id||'initial'));
       }
       row.deck=[];
       for(const [id,dims] of [[null,[4,.25,2.5]],['turn',[2.5,.25,4]],['diagonal',[6.5/Math.SQRT2,.25,6.5/Math.SQRT2]],['unturn',[4,.25,2.5]]]){
        if(id)await click(id);const m=await mesh('deck');vector(m.world,dims);vector(m.local,[1,1,1]);vector(m.scale,[4,.25,2.5]);close(m.min[1],0);assert.equal((await transform()).deckSameGeometry,true);row.deck.push(m);await capture(id||'deck-initial');
       }
      }else if(c.id==='transform-motion'){
       row.motion=[];
       for(const [i,[id,position,offset]] of [['world90',[2,0,0],[0,0,-1]],['local90',[0,0,-2],[0,0,-1]],['local90',[0,0,-2],[0,0,-1]],['localMinus90',[0,0,2],[0,0,1]],['world0',[2,0,0],[1,0,0]],['local0',[2,0,0],[1,0,0]],['shiftWorld',[5,0,1],[0,0,-1]],['shiftLocal',[3,0,-1],[0,0,-1]],['shiftNegative',[3,0,3],[0,0,-1]],['shiftLocal',[3,0,-1],[0,0,-1]]].entries()){
        await click(id);const t=await transform();vector(t.position,position);vector(t.offset,offset);row.motion.push({id,...t});await capture(i+'-'+id);
       }
       row.motionOrbit=await orbit();
      }else if(c.id==='transform-pivot'){
       row.pivot=[];
       for(const [i,[id,center,pivot]] of [[null,[0,0,0],[-1,0,0]],['open45',[-1+Math.SQRT1_2,0,-Math.SQRT1_2],[-1,0,0]],['open90',[-1,0,-1],[-1,0,0]],['close',[0,0,0],[-1,0,0]],['move',[3,1,2],[2,1,2]],['open45',[2+Math.SQRT1_2,1,2-Math.SQRT1_2],[2,1,2]],['open90',[2,1,1],[2,1,2]],['close',[3,1,2],[2,1,2]]].entries()){
        if(id)await click(id);const t=await transform();vector(t.pivot,pivot);vector(t.localPivot,[-1,0,0]);vector(t.transformedPivot,pivot);vector(t.center,center);vector((await mesh('hinge')).position,pivot);
        row.pivot.push(t);await capture(i+'-'+(id||'closed'));
       }
      }else if(c.id==='transform-composition'){
       const check=async()=>{const m=await mesh('cargo');vector(m.position,[3,0,2]);vector(m.world,[1,1,4]);vector(m.scale,[2,1,1]);close(m.rotation[1],Math.PI/2);const t=await transform();vector(t.point,[3,0,0]);return t;};
       await click('forward');const forward=await check();await capture('forward');
       await click('reverse');const reverse=await check();vector(forward.matrix,reverse.matrix);vector(forward.point,reverse.point);await capture('reverse');
       await click('assembly');const deck=await mesh('platform'),mast=await mesh('mast'),door=await mesh('airlock');vector(deck.world,[4,.25,2.5]);close(deck.min[1],0);close(mast.min[1],deck.max[1]);close(door.min[1],deck.max[1]);vector((await transform()).assemblyPivot,[-.25,1,0]);assert.equal((await mesh('cargo')).enabled,false);
       row.composition={forward:forward.matrix,reverse:reverse.matrix,controlPoint:forward.point,assembly:[deck,mast,door],pivot:(await transform()).assemblyPivot};await capture('assembly');
      }
     }else if(c.id.startsWith('geometry-')){
      const waitFrames=async()=>{
       const frames=(await read()).frames;
       await page.waitForFunction(frames=>window.__qaReadScene().frames>=frames+3,frames);
      };
      const click=async id=>{await page.locator('#qa-'+id).click();await waitFrames();};
      const capture=async name=>{const frame=await sample(page,canvas,c.id+'-'+name+'.png',bg);row.files.push(frame);return frame;};
      const geometry=()=>page.evaluate(()=>window.__qaGeometry());
      if(c.id==='geometry-winding'){
       const full=[0,1,2,0,2,3],mixed=[0,2,1,0,2,3];
       const check=async(indices,culling)=>{const s=await geometry();assert.equal(s.vertices,4);assert.deepEqual(s.indices,indices);assert.equal(s.culling,culling);assert.equal(s.meshes,1);return s;};
       await waitFrames();const initial=await capture('full');
       assert.ok(initial.foreground>100);row.winding=[await check(full,false)];
       const half=frame=>assert.ok(frame.foreground>initial.foreground*.35&&frame.foreground<initial.foreground*.65,'Expected about half of the full quad coverage');
       await click('single');row.winding.push(await check([0,1,2],false));const single=await capture('single');half(single);
       await click('degenerate');row.winding.push(await check([0,1,2,0,2,2],false));const degenerate=await capture('degenerate');
       assert.ok(Math.abs(degenerate.foreground-single.foreground)<=4,'Degenerate second triangle must not add filled coverage');
       // Same camera, material and triangle: compare the actual rendered pixels,
       // not just the equal count of non-background samples.
       const singlePixels=await fs.readFile(path.join(output,single.file));
       const degeneratePixels=await fs.readFile(path.join(output,degenerate.file));
       assert.deepEqual(degeneratePixels,singlePixels);
       row.degenerateEvidence={single,degenerate,indices:[0,1,2,0,2,2],equalImage:true};
       await click('full');row.winding.push(await check(full,false));
       const restoredFull=await capture('full-restored');assert.ok(Math.abs(restoredFull.foreground-initial.foreground)<=4);
       await click('mixed');row.winding.push(await check(mixed,true));half(await capture('mixed-front'));
       await click('back');const back=await check(mixed,true);close(back.alpha,Math.PI/2);row.winding.push(back);half(await capture('mixed-back'));
       await click('front');const front=await check(mixed,true);close(front.alpha,-Math.PI/2);row.winding.push(front);half(await capture('mixed-front-again'));
       await click('restore');const restored=await check(full,false);assert.equal(restored.disableLighting,false);vector(restored.emissive,[0,0,0]);row.winding.push(restored);await capture('restored-material');
      }else if(c.id==='geometry-station'){
       const check=async(h=.4)=>{
        const meshes=(await read()).meshes;
        assert.deepEqual(meshes.map(m=>m.name),['base','mast','beacon']);
        const expected=[[0,h],[h,h+2],[h+2,h+2.6]];
        const centers=[h/2,h+1,h+2.3];
        meshes.forEach((m,i)=>{close(m.position[0],0);close(m.position[2],0);close(m.position[1],centers[i]);close(m.min[1],expected[i][0]);close(m.max[1],expected[i][1]);});
        assert.equal((await geometry()).identities,true);
        return meshes;
       };
       row.station={side:await check(),heightChanges:[]};close(state.orbit[1],Math.PI/2);
       for(const [button,h] of [['tall',.6],['tall',.6],['original',.4]]){
        await click(button);const meshes=await check(h);
        row.station.heightChanges.push({height:h,meshes,identities:true});await capture('base-height-'+row.station.heightChanges.length);
       }
       await click('above');row.station.oblique=await check();
       close((await read()).orbit[1],Math.PI/3);await capture('oblique');
      }else if(c.id==='geometry-plane'){
       const check=async()=>{
        const s=await read();assert.equal(s.meshes.length,1);const plane=s.meshes[0];
        assert.equal(plane.name,'plane');vector(plane.local,[2,2,0]);vector(plane.world,[2,2,0]);vector(plane.position,[0,0,0]);
        assert.deepEqual(await geometry(),{vertices:4,indices:6,culling:false});return s.orbit;
       };
       await waitFrames();const initial=await capture('front');
       assert.ok(initial.foreground>100);const front=await check();close(front[0],-Math.PI/2);
       await drag(page,canvas);
       await page.waitForFunction(before=>{const current=window.__qaReadScene().orbit;return Math.abs(current[0]-before[0])+Math.abs(current[1]-before[1])>.01;},front);
       await waitFrames();const orbit=await check();await capture('dragged');
       await click('edge');const edge=await check();close(edge[0],0);
       const edgeFrame=await capture('edge');assert.ok(edgeFrame.foreground<initial.foreground*.1,'Plane must be nearly invisible edge-on');
       await click('back');const back=await check();close(back[0],Math.PI/2);
       const backFrame=await capture('back');assert.ok(Math.abs(backFrame.foreground-initial.foreground)<initial.foreground*.1,'Both sides should render with culling disabled');
       await click('front');const restored=await check();vector(restored,front);const restoredFrame=await capture('restored');
       assert.ok(Math.abs(restoredFrame.foreground-initial.foreground)<initial.foreground*.1);
       row.plane={front,orbit,edge,back,restored,coverage:[initial.foreground,edgeFrame.foreground,backFrame.foreground,restoredFrame.foreground]};
      }else{
       row.detail=[];
       for(const [size,detail,action] of [[2,4,null],[2,16,'16'],[2,32,'32'],[1,16,'small'],[3,16,'large']]){
        if(action)await click(action);
        const actual=await geometry();assert.equal(actual.size,size);assert.equal(actual.detail,detail);
        assert.equal(actual.sharedMaterial,true);assert.equal(actual.previousDisposed,true);
        assert.deepEqual(actual.meshes.map(m=>m.name),['sphere','cylinder']);
        for(const m of actual.meshes){assert.ok(m.vertices>0&&m.indices>0);assert.equal(m.indices%3,0);assert.equal(m.triangles,m.indices/3);}
        for(const m of (await read()).meshes){close(m.world[1],size);assert.equal(m.material,actual.material);}
        row.detail.push(actual);await capture('size-'+size+'-detail-'+detail);
       }
       for(let i=0;i<2;i++){
        const values=row.detail.map(r=>r.meshes[i]);
        for(let j=1;j<3;j++){assert.ok(values[j].vertices>values[j-1].vertices);assert.ok(values[j].indices>values[j-1].indices);}
        assert.deepEqual(values[1],values[3]);assert.deepEqual(values[1],values[4]);
       }
       // Compare a rebuilt diameter-3 sphere against a scaled diameter-2 sphere.
       const readSphere=async()=>{const s=await read();assert.equal(s.meshes.length,2);return s.meshes.find(m=>m.name==='sphere');};
       const large=await readSphere();await click('16');
       const original=await readSphere();const originalCounts=await geometry();close(original.local[1],2);
       assert.equal(originalCounts.sharedMaterial,true);assert.equal(originalCounts.previousDisposed,true);
       await capture('scaling-original');
       row.scalingEvidence={large,original,steps:[]};
       for(const action of ['scale','scale','unscale']){
        await click(action);
        const sphere=await readSphere(),actual=await geometry();
        const scaled=action==='scale';
        vector(sphere.local,original.local);vector(sphere.world,scaled?large.world:original.world);
        vector(sphere.scale,scaled?[1.5,1.5,1.5]:[1,1,1]);vector(sphere.position,original.position);
        assert.deepEqual(actual.meshes,originalCounts.meshes);
        assert.equal(actual.scaleGeometryPreserved,true);assert.equal(actual.sharedMaterial,true);
        const cylinder=(await read()).meshes.find(m=>m.name==='cylinder');vector(cylinder.scale,[1,1,1]);close(cylinder.world[1],2);
        row.scalingEvidence.steps.push({action,sphere,cylinder,geometry:actual});await capture('scaling-'+row.scalingEvidence.steps.length);
       }
      }
     }else if(c.id==='engine-scene-exercise'){
      const exercise=()=>page.evaluate(()=>window.__qaExercise());
      const click=id=>page.locator('#qa-'+id).click();
      const waitFrames=async()=>{
       const current=(await exercise()).completed;
       await page.waitForFunction(current=>window.__qaExercise().completed>current,current);
      };
      assert.equal(state.meshes.length,2);assert.ok(shot.orange>10&&shot.teal>20);
      assert.equal((await exercise()).loops,1);
      const assertIdentity=async()=>{const s=await exercise();assert.equal(s.sceneIdentity,true);assert.equal(s.smallIdentity,true);};
      await assertIdentity();row.sceneEvidence=[state.meshes];
      await click('toggle');await waitFrames();
      let next=await read();assert.equal(next.meshes.length,2);assert.equal(next.meshes.find(m=>m.name==='small').enabled,false);assert.equal(next.meshes.find(m=>m.name==='box').enabled,true);
      await assertIdentity();row.sceneEvidence.push(next.meshes);
      const hidden=await sample(page,canvas,'engine-scene-disabled.png',bg);assert.equal(hidden.orange,0);assert.ok(hidden.teal>20);row.files.push(hidden);
      await click('toggle');await waitFrames();next=await read();
      assert.equal(next.meshes.length,2);assert.equal(next.meshes.find(m=>m.name==='small').enabled,true);await assertIdentity();row.sceneEvidence.push(next.meshes);
      const visible=await sample(page,canvas,'engine-scene-restored.png',bg);assert.ok(visible.orange>10);row.files.push(visible);
      await click('pause');await click('pause');
      const paused=await exercise();assert.equal(paused.loops,0);assert.equal(paused.y,.5);
      await page.waitForTimeout(1000);const later=await exercise();assert.equal(later.completed,paused.completed);assert.equal(later.renderEntries,paused.renderEntries);await assertIdentity();
      assert.equal((await read()).meshes.length,2);
      await click('resume');await click('resume');await waitFrames();await page.waitForTimeout(1000);
      const resumed=await exercise();assert.equal(resumed.loops,1);assert.ok(resumed.completed>later.completed);
      await assertIdentity();row.loopEvidence={paused,later,resumed};
      row.files.push(await sample(page,canvas,'engine-loop-resumed.png',bg));
      row.resizeEvidence=[];
      for(const [width,scale,action] of [[700,1,null],[700,2,'scale'],[1000,2,'width'],[1000,1,'scale']]){
       if(action)await click(action);
       await page.waitForFunction(([width,scale])=>{const s=window.__qaReadScene();return s.css[0]===width&&s.css[1]===620&&Math.abs(s.buffer[0]-width/scale)<=1&&Math.abs(s.buffer[1]-620/scale)<=1;},[width,scale]);
       await waitFrames();const measured=await read();
       assert.deepEqual([measured.engine.renderWidth,measured.engine.renderHeight],measured.buffer);
       row.resizeEvidence.push({widthPercent:width/10,hardwareScaling:scale,css:measured.css,buffer:measured.buffer});
       row.files.push(await sample(page,canvas,'engine-resize-'+width+'-'+scale+'.png',bg));
      }
      const viewportBefore=await page.evaluate(()=>[innerWidth,innerHeight]);
      const beforeHide=await exercise();
      await click('display');
      await page.waitForFunction(n=>window.__qaExercise().zeroSizeEntries>n,beforeHide.zeroSizeEntries);
      const hiddenSize=await read(),hiddenLife=await exercise();
      assert.deepEqual(hiddenSize.css,[0,0]);assert.equal(hiddenLife.resizeEvents,beforeHide.resizeEvents);
      // The guard skips our explicit resize; the backend may manage its own buffer.
      await click('display');
      await page.waitForFunction(n=>{const s=window.__qaReadScene();return window.__qaExercise().resizeEvents>n&&s.css[0]===1000&&s.css[1]===620&&s.buffer[0]===1000&&s.buffer[1]===620;},hiddenLife.resizeEvents);
      await waitFrames();await assertIdentity();
      const shownSize=await read();assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight]),viewportBefore);
      row.hiddenResizeEvidence={before:beforeHide,hidden:{css:hiddenSize.css,buffer:hiddenSize.buffer,life:hiddenLife},shown:{css:shownSize.css,buffer:shownSize.buffer,life:await exercise()},viewport:viewportBefore};
      row.files.push(await sample(page,canvas,'engine-resize-shown.png',bg));
      await click('close');
      const closed=await exercise();assert.equal(closed.disposeCalls,2);assert.equal(closed.cleanup,1);assert.equal(closed.sceneDisposed,1);assert.equal(closed.engineDisposed,1);assert.equal(closed.loops,0);assert.equal(closed.running,false);
      await click('close');await click('resume');await click('toggle');
      await page.evaluate(()=>{window.dispatchEvent(new Event('resize'));document.querySelector('#renderCanvas').style.width='70%';});
      await page.waitForTimeout(1000);
      const afterClose=await exercise();assert.deepEqual(afterClose,closed,'No frame, resize, or own handler after disposal');
      row.disposeEvidence={closed,afterClose};
     }
    }
    assert.deepEqual(row.errors,[]);
   }catch(error){row.failed=true;row.error=String(error);row.stack=error.stack;}
   finally{await page.close();if(casePreview)await new Promise(resolve=>casePreview.httpServer.close(resolve));}
  }
  // Serve the exact already built dist using Vite's production preview server.
  previewServer=await preview({root:source,configFile:false,build:{outDir:path.join(artifact,'first-scene')},preview:{host:'127.0.0.1',port:0,strictPort:true}});
  const page=await browser.newPage({viewport:{width:1000,height:800}});
  const row={id:'production-preview',errors:[],files:[]};report.cases.push(row);
  page.on('pageerror',error=>row.errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')row.errors.push(message.text());});
  await page.route('**/favicon.ico',route=>route.fulfill({status:204,body:''}));
  try{
   row.address=address(previewServer);assert.equal((await page.goto(row.address,{waitUntil:'load'})).status(),200);
   const canvas=page.locator('#renderCanvas');await canvas.waitFor();
   let shot;
   for(let i=0;i<30;i++){
    await page.waitForTimeout(200);shot=await sample(page,canvas,'first-scene-vite-preview.png',[14,23,33]);
    if(shot.foreground>50&&shot.colors>5)break;
   }
   assert.ok(shot.foreground>50&&shot.colors>5);row.files.push(shot);
   assert.equal(await page.title(),firstSceneTitle);assert.deepEqual(row.errors,[]);
   row.buildFiles=(await fs.readdir(path.join(artifact,'first-scene','assets'))).filter(name=>name.endsWith('.js'));
   assert.ok(row.buildFiles.length>0);
  }catch(error){row.failed=true;row.error=String(error);}
  finally{await page.close();}
  assert.deepEqual(report.cases.filter(c=>c.failed).map(c=>({id:c.id,error:c.error})),[]);
  await auditScratchSetup({root,browser,preview,report});
 }finally{
  await browser?.close();
  if(previewServer)await new Promise(resolve=>previewServer.httpServer.close(resolve));
  await server?.close();
  await fs.writeFile(path.join(output,'getting-started.json'),JSON.stringify(report,null,2));
  await fs.rm(root,{recursive:true,force:true});
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
