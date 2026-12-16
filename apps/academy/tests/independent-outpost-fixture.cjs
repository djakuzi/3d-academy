// Build from the independent pre-implementation plan, never the reference outpost.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {substitute}=require('./getting-started-fixtures.cjs');

async function independentOutpostVariant(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 const plan=JSON.parse(await fs.readFile(path.join(__dirname,'fixtures/independent-outpost-plan.json'),'utf8'));
 const lesson=await fs.readFile(path.resolve(__dirname,'../../../courses/babylon/curriculum/beginner/final-project/beginner-final-project-build.mdx'),'utf8');
 const examples=[...lesson.matchAll(/\x60\x60\x60ts\n([\s\S]*?)\n\x60\x60\x60/g)].map(m=>m[1]);assert.equal(examples.length,2);
 const config='export const plan = '+JSON.stringify(plan,null,2)+' as const;\n';
 const geometry=[
  "import { MeshBuilder, Vector3, Space, type Mesh, type Scene } from '@babylonjs/core';",
  "import { plan } from './plan';",
  'export function createGeometry(scene:Scene){',
  ' const meshes:Record<string,Mesh>={};',
  ' for(const part of plan.parts){const [width,height,depth]=part.size;let mesh:Mesh;',
  '  if(part.name==="mast")mesh=MeshBuilder.CreateCylinder(part.name,{height,diameter:width,tessellation:32},scene);',
  '  else if(part.name==="beacon")mesh=MeshBuilder.CreateSphere(part.name,{diameter:width,segments:32},scene);',
  '  else if(part.name.startsWith("wheel-")){mesh=MeshBuilder.CreateCylinder(part.name,{height:depth,diameter:width,tessellation:32},scene);mesh.rotation.x=Math.PI/2;}',
  '  else mesh=MeshBuilder.CreateBox(part.name,{width,height,depth},scene);',
  '  mesh.position.set(part.center[0],part.center[1],part.center[2]);meshes[part.name]=mesh;',
  ' }',
  ' const door=meshes.door;',
  ' function setDoor(open:boolean){',
  '  door.rotation.y=0;',
  examples[1],
  '  door.computeWorldMatrix(true);',
  ' }',
  ' setDoor(false);return {meshes,door,beacon:meshes.beacon,setDoor};',
  '}'
 ].join('\n');
 const materials=[
  "import { Color3, StandardMaterial, type Scene } from '@babylonjs/core';",
  "import { plan } from './plan';",
  'export function createMaterials(scene:Scene){',
  ' const materials:Record<string,StandardMaterial>={};',
  ' for(const [name,options] of Object.entries(plan.materials)){const m=new StandardMaterial(name,scene);m.diffuseColor=Color3.FromHexString(typeof options==="string"?options:options.color);m.specularColor=Color3.Black();if(typeof options!=="string"){if("alpha" in options)m.alpha=options.alpha;if("emissive" in options)m.emissiveColor=Color3.FromHexString(options.emissive);}materials[name]=m;}',
  ' const originalEmission=Object.fromEntries(plan.wireframeMaterials.map(name=>[name,materials[name].emissiveColor.clone()]));',
  ' const setWire=(enabled:boolean)=>{for(const name of plan.wireframeMaterials){const material=materials[name];material.wireframe=enabled;if(enabled)material.emissiveColor.set(.4,.45,.5);else material.emissiveColor.copyFrom(originalEmission[name]);}};',
  ' return {materials,setWire};',
  '}'
 ].join('\n');
 const view=[
  "import { ArcRotateCamera, Camera, DirectionalLight, HemisphericLight, SpotLight, Vector3, Color3, type Scene } from '@babylonjs/core';",
  "import { plan } from './plan';",
  'export type View=keyof typeof plan.camera.presets;',
  'export function createView(scene:Scene,canvas:HTMLCanvasElement){',
  ' const radians=(v:number)=>v*Math.PI/180;',
  ' const camera=new ArcRotateCamera("camera",0,1,34,new Vector3(...plan.camera.target),scene);camera.mode=Camera.PERSPECTIVE_CAMERA;camera.fovMode=Camera.FOVMODE_VERTICAL_FIXED;camera.fov=plan.camera.fov;camera.minZ=.1;camera.maxZ=100;',
  ' camera.lowerRadiusLimit=plan.camera.limits.radius[0];camera.upperRadiusLimit=plan.camera.limits.radius[1];camera.lowerBetaLimit=radians(plan.camera.limits.beta[0]);camera.upperBetaLimit=radians(plan.camera.limits.beta[1]);camera.attachControl(canvas,true);',
  ' const setView=(name:View)=>{const p=plan.camera.presets[name];camera.inertialAlphaOffset=0;camera.inertialBetaOffset=0;camera.inertialRadiusOffset=0;camera.inertialPanningX=0;camera.inertialPanningY=0;camera.setTarget(new Vector3(...plan.camera.target));camera.alpha=radians(p.alpha);camera.beta=radians(p.beta);camera.radius=p.radius;};',
  ' const key=new DirectionalLight("key",new Vector3(...plan.lighting.directional).normalize(),scene);',
  ' const fill=new HemisphericLight("fill",new Vector3(...plan.lighting.hemispheric),scene);fill.diffuse=new Color3(.84,.9,1);',
  ' const spotPosition=new Vector3(...plan.lighting.spot.position),spotTarget=new Vector3(...plan.lighting.spot.target);',
  ' const spot=new SpotLight("entrance",spotPosition,spotTarget.subtract(spotPosition).normalize(),radians(plan.lighting.spot.angleDegrees),2,scene);spot.diffuse=new Color3(1,.88,.68);',
  ' const setNight=(night:boolean)=>{const p=night?plan.lighting.night:plan.lighting.day;key.intensity=p.key;fill.intensity=p.fill;spot.intensity=p.spot;};',
  ' setView("overview");setNight(false);return {camera,key,fill,spot,setView,setNight};',
  '}'
 ].join('\n');
 const world=[
  "import { Scene, Color4, type Engine } from '@babylonjs/core';",
  "import { createGeometry } from './geometry';",
  "import { createMaterials } from './materials';",
  "import { createView } from './view';",
  "import { plan } from './plan';",
  'export function createWorld(engine:Engine,canvas:HTMLCanvasElement){',
  ' const scene=new Scene(engine);try{scene.clearColor=new Color4(.055,.09,.13,1);',
  ' const geometry=createGeometry(scene),surface=createMaterials(scene),view=createView(scene,canvas);',
  ' for(const part of plan.parts)geometry.meshes[part.name].material=surface.materials[part.material];',
  ' return {scene,...geometry,...surface,...view};',
  ' }catch(error){scene.dispose();throw error;}',
  '}'
 ].join('\n');
 let main=substitute(base.main,"import { Engine }","import { Engine, Vector3, Space, Ray }");
 main=substitute(main,"import { createWorld } from './world';","import { createWorld } from './world';\nimport { plan } from './plan';\nimport type { View } from './view';");
 const startup='const engine = new Engine(canvas, true);\nconst world = (() => {\n  try { return createWorld(engine, canvas); }\n  catch (error) { engine.dispose(); throw error; }\n})();';
 main=substitute(main,startup,examples[0]);
 main=substitute(main,'let disposed = false;',[
  'let disposed = false;',
  'const controls=new AbortController();let completed=0,renderEntries=0,ownEvents=0,resizeCalls=0,cleanupRuns=0,disposeCalls=0,sceneDisposals=0,engineDisposals=0;',
  'scene.onDisposeObservable.add(()=>{sceneDisposals++;});engine.onDisposeObservable.add(()=>{engineDisposals++;});',
  'const {meshes,materials,door,beacon,camera,key,fill,spot}=world;',
  'const originalMeshes=Object.values(meshes),originalGeometry=originalMeshes.map(m=>m.geometry),originalMaterial=originalMeshes.map(m=>m.material),originalLights=[key,fill,spot];',
  'let night=false,open=false,lit=true,wire=false;let view:View="overview";',
  'const lifecycle=()=>({completed,renderEntries,ownEvents,resizeCalls,cleanupRuns,disposeCalls,sceneDisposals,engineDisposals,disposed,loops:engine.activeRenderLoops.length});',
  'const bounds=(m:typeof door)=>{m.computeWorldMatrix(true);const b=m.getBoundingInfo().boundingBox;return {name:m.name,min:b.minimumWorld.asArray(),max:b.maximumWorld.asArray(),position:m.position.asArray(),vertices:m.getTotalVertices(),indices:m.getTotalIndices(),material:m.material?.name,enabled:m.isEnabled()};};',
  'const read=()=>{door.computeWorldMatrix(true);const pick=scene.pickWithRay(new Ray(new Vector3(-3,1.3,-4),new Vector3(0,0,1),10),m=>m===door||m.name.startsWith("habitat-")||m.name.startsWith("facade-"));return {parts:originalMeshes.map(bounds),materials:Object.values(materials).map(m=>({name:m.name,alpha:m.alpha,diffuse:m.diffuseColor.asArray(),emissive:m.emissiveColor.asArray(),wire:m.wireframe})),pivot:{local:door.getPivotPoint().asArray(),absolute:door.getAbsolutePivotPoint().asArray(),transformed:Vector3.TransformCoordinates(new Vector3(...plan.door.localPivot),door.getWorldMatrix()).asArray(),angle:door.rotation.y,apertureHit:pick?.pickedMesh?.name??null},camera:{orbit:[camera.alpha,camera.beta,camera.radius],target:camera.target.asArray(),fov:camera.fov},lights:{key:key.intensity,fill:fill.intensity,spot:spot.intensity,spotDirection:spot.direction.asArray(),spotPosition:spot.position.asArray(),same:originalLights.every(l=>scene.lights.includes(l))},identities:originalMeshes.every((m,i)=>scene.meshes.includes(m)&&m.geometry===originalGeometry[i]&&m.material===originalMaterial[i]),sceneCount:engine.scenes.length,meshCount:scene.meshes.length,materialCount:scene.materials.length,lightCount:scene.lights.length,active:scene.getActiveMeshes().length,fps:engine.getFps(),vertices:scene.getTotalVertices(),buffer:[engine.getRenderWidth(),engine.getRenderHeight()],css:[canvas.clientWidth,canvas.clientHeight],ui:{night,open,lit,wire,view},...lifecycle()};};',
  'const choose=(name:View)=>{view=name;world.setView(name);};',
  'const actions:Record<string,()=>void>={overview:()=>choose("overview"),facade:()=>choose("facade"),above:()=>choose("above"),night:()=>{night=!night;world.setNight(night);},door:()=>{open=!open;world.setDoor(open);},half:()=>{world.setDoor(false);door.rotation.y=Math.PI/4;},beacon:()=>{lit=!lit;beacon.setEnabled(lit);},wire:()=>{wire=!wire;world.setWire(wire);},wrongPivot:()=>{open=false;world.setDoor(false);door.setPivotPoint(Vector3.Zero(),Space.LOCAL);door.rotation.y=Math.PI/2;},restorePivot:()=>{open=false;world.setDoor(false);},close:()=>dispose()};',
  'Object.assign(window,{__qaOutpost:read,__qaOutpostLife:lifecycle,__qaOutpostDispose:()=>dispose()});'
 ].join('\n'));
 main=substitute(main,'const render = () => { if (!disposed) scene.render(); };','const render = () => { renderEntries++;if (!disposed) {scene.render();completed++;} };');
 main=substitute(main,'const resize = () => { if (!disposed) engine.resize(); };','const resize = () => { resizeCalls++;if (!disposed) engine.resize(); };');
 main=substitute(main,'function dispose() {\n  if (disposed) return;\n  disposed = true;','function dispose() {\n  disposeCalls++;\n  if (disposed) return;\n  disposed = true;\n  cleanupRuns++;');
 main=substitute(main,"  window.removeEventListener('resize', resize);","  controls.abort();\n  window.removeEventListener('resize', resize);");
 main=substitute(main,'  if (!event.persisted) dispose();','  if (!event.persisted) { dispose();sessionStorage.setItem("qa-outpost-pagehide",JSON.stringify(lifecycle())); }');
 main=substitute(main,"  window.addEventListener('resize', resize);","  for(const [id,action] of Object.entries(actions)){const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing outpost control '+id);button.addEventListener('click',()=>{ownEvents++;action();},{signal:controls.signal});}\n  window.addEventListener('resize', resize);");
 const emptyWorld=[
  "import { Scene, Color4, ArcRotateCamera, Vector3, type Engine } from '@babylonjs/core';",
  'export function createWorld(engine:Engine,canvas:HTMLCanvasElement){',
  ' const scene=new Scene(engine);try{scene.clearColor=new Color4(.055,.09,.13,1);const camera=new ArcRotateCamera("camera",-Math.PI/2,Math.PI/3,10,Vector3.Zero(),scene);camera.attachControl(canvas,true);return {scene,camera};}catch(error){scene.dispose();throw error;}',
  '}'
 ].join('\n');
 let bootstrap=substitute(base.main,"import { createWorld } from './world';","import { createWorld } from './bootstrap-world';");
 bootstrap=substitute(bootstrap,startup,examples[0]);
 bootstrap=substitute(bootstrap,'let disposed = false;',[
  'let disposed = false;',
  'const controls=new AbortController();let completed=0,resizeCalls=0,sceneDisposals=0,engineDisposals=0;',
  'scene.onDisposeObservable.add(()=>{sceneDisposals++;});engine.onDisposeObservable.add(()=>{engineDisposals++;});',
  'Object.assign(window,{__qaBootstrap:()=>({completed,resizeCalls,sceneDisposals,engineDisposals,disposed,loops:engine.activeRenderLoops.length,meshCount:scene.meshes.length,sceneCount:engine.scenes.length,cameraCount:scene.cameras.length,activeCamera:scene.activeCamera?.name,css:[canvas.clientWidth,canvas.clientHeight],buffer:[engine.getRenderWidth(),engine.getRenderHeight]})});'
 ].join('\n').replace('engine.getRenderHeight]','engine.getRenderHeight()]'));
 bootstrap=substitute(bootstrap,'const render = () => { if (!disposed) scene.render(); };','const render = () => { if (!disposed) {scene.render();completed++;} };');
 bootstrap=substitute(bootstrap,'const resize = () => { if (!disposed) engine.resize(); };','const resize = () => { if (!disposed) {engine.resize();resizeCalls++;} };');
 bootstrap=substitute(bootstrap,"  window.removeEventListener('resize', resize);","  controls.abort();\n  window.removeEventListener('resize', resize);");
 bootstrap=substitute(bootstrap,"  window.addEventListener('resize', resize);","  const button=document.getElementById('qa-bootstrap-dispose');if(!button)throw new Error('Missing bootstrap control');button.addEventListener('click',dispose,{signal:controls.signal});\n  window.addEventListener('resize', resize);");
 const bootstrapHtml=substitute(substitute(base.html,'<canvas id="renderCanvas"','<button id="qa-bootstrap-dispose">Dispose empty scene</button>\n<canvas style="height:calc(100vh - 32px)" id="renderCanvas"'),'src="/src/main.ts"','src="./src/bootstrap.ts"');
 // Keep a second, deployable entry point with the same world and functional
 // controls, but no audit globals, counters, diagnostic actions or bootstrap.
 let cleanMain=substitute(base.main,startup,examples[0]);
 cleanMain=substitute(cleanMain,"import { createWorld } from './world';","import { createWorld } from './world';\\nimport type { View } from './view';".replace('\\n','\n'));
 cleanMain=substitute(cleanMain,'let disposed = false;',[
  'let disposed = false;',
  'const controls=new AbortController();',
  'let night=false,open=false,lit=true,wire=false;',
  'const choose=(view:View)=>world.setView(view);',
  'const actions:Record<string,()=>void>={overview:()=>choose("overview"),facade:()=>choose("facade"),above:()=>choose("above"),night:()=>{night=!night;world.setNight(night);},door:()=>{open=!open;world.setDoor(open);},beacon:()=>{lit=!lit;world.beacon.setEnabled(lit);},wire:()=>{wire=!wire;world.setWire(wire);},close:()=>dispose()};'
 ].join('\n'));
 cleanMain=substitute(cleanMain,"  window.removeEventListener('resize', resize);","  controls.abort();\n  window.removeEventListener('resize', resize);");
 cleanMain=substitute(cleanMain,"  window.addEventListener('resize', resize);","  for(const [id,action] of Object.entries(actions)){const button=document.getElementById(id);if(!button)throw new Error('Missing control '+id);button.addEventListener('click',action,{signal:controls.signal});}\n  window.addEventListener('resize', resize);");
 const cleanButtons=[['overview','Overview'],['facade','Facade'],['above','Above'],['night','Day / Night'],['door','Door'],['beacon','Beacon'],['wire','Wireframe'],['close','Dispose']];
 const cleanHtml=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Lunar Outpost controls">'+cleanButtons.map(([id,label])=>'<button id="'+id+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:calc(100vh - 48px)" id="renderCanvas"');
 const clean={main:cleanMain,html:cleanHtml,sources:{'plan.ts':config,'geometry.ts':geometry,'materials.ts':materials,'view.ts':view,'world.ts':world}};
 const buttons=[['overview','Overview'],['facade','Facade'],['above','Above'],['night','Day / Night'],['door','Door'],['half','Door 45°'],['beacon','Beacon'],['wire','Wireframe'],['wrongPivot','Wrong pivot'],['restorePivot','Restore pivot'],['close','Dispose']];
 const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Independent Lunar Outpost controls">'+buttons.map(([id,label])=>'<button id="qa-'+id+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:calc(100vh - 48px)" id="renderCanvas"');
 return {...base,id:'independent-lunar-outpost',main,world,html,production:true,cleanInstall:true,plan,clean,readme:'# Independent Lunar Outpost\n\nNode.js 22.12+ (22.x). npm ci / npm run dev / npm run build / npm run preview. Open /bootstrap.html in the dev server to inspect the separate empty-scene checkpoint. Geometry derives from src/plan.ts, not the canonical reference. Overview, Facade and Above choose camera presets; Day/Night, Door, Beacon and Wireframe are independent. Door 45 degrees and Wrong/Restore pivot are diagnostic controls. Dispose stops the app. Reload starts a fresh scene. See the audit JSON for measurements and screenshot references. The plan is a design; visual review is separate.\n',extraRootFiles:{'bootstrap.html':bootstrapHtml},extraSources:{'plan.ts':config,'geometry.ts':geometry,'materials.ts':materials,'view.ts':view,'bootstrap.ts':bootstrap,'bootstrap-world.ts':emptyWorld}};
}
module.exports={independentOutpostVariant};
