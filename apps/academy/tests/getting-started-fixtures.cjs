// Build disposable lesson variants from canonical MDX and standalone sources.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const source=path.resolve(__dirname,'../../../courses/babylon/examples/first-scene');
const curriculum=path.resolve(__dirname,'../../../courses/babylon/curriculum/beginner/getting-started');
// Explicit branding contract for both fixture generation and browser acceptance.
const firstSceneTitle='First Scene — Babylon.js · 3D Academy';
function substitute(text,from,to){
 assert.equal(text.split(from).length,2,'Expected a unique source fragment: '+from);
 return text.replace(from,to);
}
function snippet(text,heading){
 const start=text.indexOf('## '+heading+'\n');assert.ok(start>=0,heading);
 const match=text.slice(start).match(/\x60\x60\x60ts\n([\s\S]*?)\n\x60\x60\x60/);
 assert.ok(match,heading);return match[1];
}
async function variants(){
 const read=name=>fs.readFile(path.join(source,name),'utf8');
 const [main,world,html,css,packageJson,tsconfig,firstScene,firstMesh]=await Promise.all([
  read('src/main.ts'),read('src/world.ts'),read('index.html'),read('src/style.css'),read('package.json'),read('tsconfig.json'),
  fs.readFile(path.join(curriculum,'beginner-getting-started-first-scene.mdx'),'utf8'),
  fs.readFile(path.join(curriculum,'beginner-getting-started-first-mesh.mdx'),'utf8')
 ]);
 const carcass=snippet(firstScene,'Минимальный работающий каркас');
 const loop='engine.runRenderLoop(() => scene.render());';
 const withMeshes=extra=>substitute(carcass,loop,extra+'\n'+loop);
 const exactMesh=withMeshes([
  snippet(firstMesh,'Создание объекта'),snippet(firstMesh,'Размер при создании и после создания'),snippet(firstMesh,'Поверхность')
 ].join('\n'));
 // Independent task solution: choose two different colors and a fixed view that shows both.
 const twoCubes=withMeshes([
  "import { MeshBuilder, Color3, StandardMaterial } from '@babylonjs/core';",
  "const a = MeshBuilder.CreateBox('small', { size: 1 }, scene);",
  "const b = MeshBuilder.CreateBox('large', { size: 2 }, scene);",
  "a.position.x = -2; b.position.x = 2;",
  "const orange = new StandardMaterial('orange', scene); orange.diffuseColor = new Color3(1,.35,.08);",
  "const teal = new StandardMaterial('teal', scene); teal.diffuseColor = new Color3(.1,.7,.7);",
  "a.material = orange; b.material = teal;",
  "a.scaling.setAll(2); camera.alpha = -Math.PI / 2; camera.radius = 10;"
 ].join('\n'));
 const insertBeforeReturn=extra=>substitute(world,'    return { scene, camera, light, mesh, material };',extra+'\n    return { scene, camera, light, mesh, material };');
 const base={main,world,html};
 const secondWorld=insertBeforeReturn([
  "    const second = MeshBuilder.CreateBox('second', { size: .75 }, scene);",
  "    second.position.x = -2;",
  "    const secondMaterial = new StandardMaterial('second-surface', scene);",
  "    secondMaterial.diffuseColor = new Color3(1,.35,.08);",
  "    second.material = secondMaterial;",
  "    camera.alpha = -Math.PI / 2; camera.radius = 7;"
 ].join('\n'));
 const minimalProbe=[
  "import { StandardMaterial } from '@babylonjs/core';",
  "const qaFirst = world.mesh, qaSecond = scene.getMeshByName('second');",
  "if (!qaSecond || !(qaSecond.material instanceof StandardMaterial)) throw Error('Second mesh/material missing');",
  "const qaFirstMaterial = world.material, qaSecondMaterial = qaSecond.material;",
  "Object.assign(window, { __qaMinimal: () => ({",
  "  frames: qaFrames, loops: engine.activeRenderLoops.length, scenes: engine.scenes.length, meshes: scene.meshes.length,",
  "  separate: qaFirst.material !== qaSecond.material,",
  "  identities: qaFirst.material === qaFirstMaterial && qaSecond.material === qaSecondMaterial && scene.meshes.includes(qaFirst) && scene.meshes.includes(qaSecond),",
  "  firstColor: qaFirstMaterial.diffuseColor.asArray(), secondColor: qaSecondMaterial.diffuseColor.asArray()",
  "}), __qaChangeSecondColor: () => qaSecondMaterial.diffuseColor.set(.2,.3,.9) });"
 ].join('\n');
 const cases=[
  {id:'dev-baseline',...base},
  {id:'dev-title',...base,html:substitute(html,'<title>'+firstSceneTitle+'</title>','<title>QA — Geometry Lab</title>')},
  {id:'empty-dark',...base,main:carcass},
  {id:'empty-light',...base,main:substitute(carcass,'new Color4(0.055, 0.09, 0.13, 1)','new Color4(0.72, 0.78, 0.85, 1)')+'\nconsole.log("QA empty", scene.meshes.length, scene.activeCamera?.name);'},
  {id:'mesh-example',...base,main:exactMesh+'\n'+[
   'Object.assign(window,{__qaMeshProjection:()=>{',
   '  const matrix=scene.getTransformMatrix();',
   '  return [box,smaller].map(mesh=>{mesh.computeWorldMatrix(true);',
   '    const xs=mesh.getBoundingInfo().boundingBox.vectorsWorld.map(p=>Vector3.TransformCoordinates(p,matrix).x);',
   '    return [Math.min(...xs),Math.max(...xs)];',
   '  });',
   '}});'
  ].join('\n')},
  {id:'mesh-independent',...base,main:twoCubes},
  {id:'missing-canvas',...base,html:substitute(html,'<canvas id="renderCanvas" tabindex="0" aria-label="Первая сцена Babylon.js"></canvas>','')},
  {id:'disabled-mesh',...base,world:insertBeforeReturn('    mesh.setEnabled(false);')},
  {id:'disabled-light',...base,world:insertBeforeReturn('    light.setEnabled(false);')},
  {id:'no-loop',...base,main:substitute(main,'  engine.runRenderLoop(render);','  // Intentional exercise: no render loop.')},
  {id:'no-input',...base,world:substitute(world,'    camera.attachControl(canvas, true);','    // Intentional exercise: camera input disconnected.')},
  {id:'no-resize',...base,main:substitute(substitute(main,'const resize = () => { if (!disposed) engine.resize(); };','let resizeEntries = 0;\nconst resize = () => { resizeEntries++; if (!disposed) engine.resize(); };'),"  window.addEventListener('resize', resize);","  // Intentional exercise: omit the application resize subscription.\n  Object.assign(window,{__qaResize:()=>({entries:resizeEntries,loops:engine.activeRenderLoops.length}),__qaRestoreResize:()=>window.addEventListener('resize',resize)});")},
  {id:'second-mesh',...base,world:secondWorld,extraProbe:minimalProbe},
  {id:'second-mesh-no-loop',...base,world:secondWorld,extraProbe:minimalProbe,main:substitute(main,'  engine.runRenderLoop(render);','  // Intentional exercise: no render loop.')}
 ];
 // A read-only probe; it does not change application state or draw additional frames.
 const probe=[
  'let qaFrames = 0;',
  'scene.onAfterRenderObservable.add(() => { qaFrames++; });',
  'Object.assign(window, { __qaReadScene: () => {',
  ' const c = scene.activeCamera as unknown as {name:string;alpha:number;beta:number;radius:number};',
  ' return { frames: qaFrames, ready: scene.isReady(), camera: c?.name, orbit: [c?.alpha,c?.beta,c?.radius],',
  ' engine: {webGL: engine.webGLVersion, renderWidth: engine.getRenderWidth(), renderHeight: engine.getRenderHeight(), antialias: (canvas.getContext(engine.webGLVersion===2?"webgl2":"webgl") as WebGLRenderingContext | WebGL2RenderingContext | null)?.getContextAttributes()?.antialias ?? null, scenes: engine.scenes.length},',
  ' clear: scene.clearColor.asArray(), lights: scene.lights.map(l=>({name:l.name,enabled:l.isEnabled()})),',
  ' css: [canvas.clientWidth,canvas.clientHeight], buffer: [canvas.width,canvas.height],',
  ' meshes: scene.meshes.map(m=>{m.computeWorldMatrix(true);const b=m.getBoundingInfo().boundingBox;',
  ' return {name:m.name,enabled:m.isEnabled(),material:m.material?.name,position:m.getAbsolutePosition().asArray(),rotation:m.rotation.asArray(),scale:m.scaling.asArray(),local:b.maximum.subtract(b.minimum).asArray(),world:b.maximumWorld.subtract(b.minimumWorld).asArray(),min:b.minimumWorld.asArray(),max:b.maximumWorld.asArray()};}) };',
  '} });'
 ].join('\n');
 return {cases,css,packageJson,tsconfig,probe};
}

// Separate independent solutions for Engine & Scene. Reuse the same disposable
// projects and browser infrastructure, not the educational lab runtime.
function engineSceneVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 const aa={...base,id:'engine-aa-off',main:substitute(base.main,'new Engine(canvas, true)','new Engine(canvas, false)')};
 let main=base.main;
 const controls=String.raw`
let qaRunning = true;
let qaCompleted = 0, qaRenderEntries = 0, qaCleanup = 0, qaDisposeCalls = 0, qaEvents = 0, qaResizeEvents = 0, qaResizeEntries = 0, qaZeroSizeEntries = 0, qaSceneDisposed = 0, qaEngineDisposed = 0;
const qaScene = scene;
const qaEngine = engine;
const qaAbort = new AbortController();
let qaObserver: ResizeObserver | undefined;
const small = scene.getMeshByName('small');
if (!small) throw new Error('Second mesh not registered');
scene.onDisposeObservable.add(() => { qaSceneDisposed++; });
engine.onDisposeObservable.add(() => { qaEngineDisposed++; });
canvas.style.width = '70%';
canvas.style.height = '620px';
const qaActions: Record<string, () => void> = {
  'qa-toggle': () => small.setEnabled(!small.isEnabled()),
  'qa-pause': () => { if (!qaRunning) return; engine.stopRenderLoop(render); qaRunning = false; world.mesh.position.y = .5; },
  'qa-resume': () => { if (qaRunning) return; engine.runRenderLoop(render); qaRunning = true; },
  'qa-width': () => { canvas.style.width = canvas.style.width === '70%' ? '100%' : '70%'; },
  'qa-scale': () => { engine.setHardwareScalingLevel(engine.getHardwareScalingLevel() === 1 ? 2 : 1); resize(); },
  'qa-display': () => { canvas.style.display = canvas.style.display === 'none' ? 'block' : 'none'; },
  'qa-close': () => { dispose(); dispose(); }
};
Object.assign(window, { __qaExercise: () => ({
  completed: qaCompleted, renderEntries: qaRenderEntries, cleanup: qaCleanup, disposeCalls: qaDisposeCalls, events: qaEvents, resizeEvents: qaResizeEvents, resizeEntries: qaResizeEntries, zeroSizeEntries: qaZeroSizeEntries,
  sceneIdentity: engine.scenes.includes(qaScene) && scene === qaScene && scene.getEngine() === qaEngine,
  smallIdentity: scene.getMeshByName('small') === small,
  sceneDisposed: qaSceneDisposed, engineDisposed: qaEngineDisposed, running: qaRunning,
  loops: engine.activeRenderLoops.length, y: world.mesh.position.y
}) });
`;
 main=substitute(main,'let disposed = false;','let disposed = false;\n'+controls);
 main=substitute(main,'const render = () => { if (!disposed) scene.render(); };','const render = () => { qaRenderEntries++; if (!disposed) { scene.render(); qaCompleted++; } };');
 main=substitute(main,'const resize = () => { if (!disposed) engine.resize(); };','const resize = () => { qaResizeEntries++; if (disposed) return; if (canvas.clientWidth === 0 || canvas.clientHeight === 0) { qaZeroSizeEntries++; return; } engine.resize(); qaResizeEvents++; };');
 main=substitute(main,'function dispose() {\n  if (disposed) return;','function dispose() {\n  qaDisposeCalls++;\n  if (disposed) return;');
 main=substitute(main,"  window.removeEventListener('resize', resize);","  qaCleanup++; qaRunning = false;\n  qaAbort.abort(); qaObserver?.disconnect();");
 main=substitute(main,"  window.addEventListener('resize', resize);",String.raw`  qaObserver = new ResizeObserver(resize);
  qaObserver.observe(canvas);
  for (const [id, action] of Object.entries(qaActions)) {
    const button = document.getElementById(id);
    if (!button) throw new Error('Missing exercise control ' + id);
    button.addEventListener('click', () => { qaEvents++; action(); }, { signal: qaAbort.signal });
  }
  engine.setHardwareScalingLevel(1);
  resize();`);
 const world=substitute(base.world,'    return { scene, camera, light, mesh, material };',String.raw`    const small = MeshBuilder.CreateBox('small', { size: 1 }, scene);
    small.position.x = 2;
    const accent = new StandardMaterial('accent', scene);
    accent.diffuseColor = new Color3(1,.35,.08);
    small.material = accent;
    camera.alpha = -Math.PI / 2;
    camera.radius = 9;
    return { scene, camera, light, mesh, material };`);
 const html=substitute(base.html,'<canvas id="renderCanvas"',String.raw`<div aria-label="Engine and Scene exercise controls">
 <button id="qa-toggle">Toggle small</button>
 <button id="qa-pause">Pause</button>
 <button id="qa-resume">Resume</button>
 <button id="qa-width">Width</button>
 <button id="qa-scale">Scaling</button>
 <button id="qa-display">Hide / show canvas</button>
 <button id="qa-close">Close scene</button>
</div>
<canvas id="renderCanvas"`);
 return [aa,{id:'engine-scene-exercise',main,world,html}];
}

// Independent Mathematics exercises use the real first-scene factory, not VectorLab.
function mathematicsVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 const worldWith=extra=>substitute(base.world,'    return { scene, camera, light, mesh, material };',extra+'\n    return { scene, camera, light, mesh, material };');
 const box=(name,x,y,z,color)=>"    const "+name+" = MeshBuilder.CreateBox('"+name+"', { size: 1 }, scene);\n    "+name+".position.set("+[x,y,z].join(', ')+");\n    const "+name+"Material = new StandardMaterial('"+name+"-surface', scene);\n    "+name+"Material.diffuseColor = new Color3("+color.join(', ')+");\n    "+name+".material = "+name+"Material;";
 const controls=(world,body,buttons)=>{
  let main=substitute(base.main,"import { Engine }","import { Engine, Vector3 }");
  main=substitute(main,'let disposed = false;','let disposed = false;\nconst exerciseAbort = new AbortController();\n'+body);
  main=substitute(main,"  window.removeEventListener('resize', resize);","  exerciseAbort.abort();\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  for (const [id, action] of Object.entries(exerciseActions)) {\n    const button = document.getElementById(id);\n    if (!button) throw new Error('Missing mathematics control '+id);\n    button.addEventListener('click', action, {signal:exerciseAbort.signal});\n  }\n  window.addEventListener('resize', resize);");
  const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Mathematics exercise controls">'+buttons.map(([id,label])=>'<button id="'+id+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:720px" id="renderCanvas"');
  return {...base,main,world,html};
 };
 const space={...base,id:'math-space',world:worldWith([
  '    mesh.name = "O"; mesh.scaling.setAll(2/3);',
  box('depth',0,0,2,[1,.35,.08]),box('height',0,2,0,[.45,.5,1]),
  '    camera.setTarget(new Vector3(0,1,1)); camera.alpha = -Math.PI/4; camera.beta = Math.PI/3; camera.radius = 10;'
 ].join('\n'))};
 const axesWorld=worldWith([
  '    mesh.name = "NE"; mesh.position.set(2,0,2); mesh.scaling.setAll(2/3);',
  box('NW',-2,0,2,[1,.35,.08]),box('SW',-2,0,-2,[.45,.5,1]),box('SE',2,0,-2,[.9,.75,.2]),
  '    camera.radius = 11;'
 ].join('\n'));
 const axes={...controls(axesWorld,[
  'const exerciseActions: Record<string,()=>void> = { "qa-lift": () => { world.mesh.position.y = 2; } };'
 ].join('\n'),[['qa-lift','Lift NE']]),id:'math-axes'};
 const motionWorld=worldWith([
  '    mesh.name = "subject"; mesh.scaling.setAll(2/3);',
  box('second',1,0,2,[1,.35,.08]),
  '    // QA orientation reference: visible only during the angle exercise.',
  '    const marker = MeshBuilder.CreateSphere("angle-marker", {diameter:.36,segments:16},scene);',
  '    marker.parent=mesh; marker.position.set(.55,.93,0);',
  '    const markerMaterial=new StandardMaterial("angle-marker-surface",scene);',
  '    markerMaterial.disableLighting=true; markerMaterial.emissiveColor=new Color3(1,.35,.08); marker.material=markerMaterial; marker.setEnabled(false);',
  '    camera.radius = 11;'
 ].join('\n'));
 const motion={...controls(motionWorld,[
  'const second = scene.getMeshByName("second"); if (!second) throw Error("Second mesh missing");',
  'const spawn = new Vector3(1,0,2), copy = spawn.clone();',
  'const positionReference = second.position;',
  'let original = world.mesh.position.clone(); let step = 0;',
  'let undoEvidence: Record<string,number[]> | null = null;',
  'const offsets = [new Vector3(2,0,0),new Vector3(0,1,-1),new Vector3(-2,0,3)];',
  'const marker=scene.getMeshByName("angle-marker"); if(!marker)throw Error("Missing orientation marker");',
  'const setAngle = (value:number) => {',
  ' if(!marker.isEnabled()){marker.setEnabled(true);world.camera.setTarget(world.mesh.position.clone());world.camera.alpha=-Math.PI/3;world.camera.beta=Math.PI/3;world.camera.radius=5;}',
  ' world.mesh.rotation.y = value*Math.PI/180;',
  '};',
  'const exerciseActions: Record<string,()=>void> = {',
  ' "qa-copy": () => { copy.z=-3; second.position.copyFrom(copy); copy.z=0; },',
  ' "qa-start": () => { second.setEnabled(false); world.mesh.position.setAll(0); original=world.mesh.position.clone(); step=0; },',
  ' "qa-next": () => { const offset=offsets[step]; if(offset){world.mesh.position.addInPlace(offset); step++;} },',
  ' "qa-undo": () => {const position=world.mesh.position;const before=position.asArray();const total=position.subtract(original);const calculated=position.subtract(total);const unchanged=position.asArray();position.copyFrom(calculated);undoEvidence={before,total:total.asArray(),calculated:calculated.asArray(),unchanged,restored:position.asArray()};},',
  ' "qa-minus90":()=>setAngle(-90), "qa-zero":()=>setAngle(0), "qa-45":()=>setAngle(45), "qa-180":()=>setAngle(180)',
  '};',
  'Object.assign(window, {__qaMath:()=>{world.mesh.computeWorldMatrix(true);marker.computeWorldMatrix(true);return {spawn:spawn.asArray(),copy:copy.asArray(),identity:second.position===positionReference,original:original.asArray(),step,rotation:world.mesh.rotation.y,undoEvidence,markerEnabled:marker.isEnabled(),markerOffset:marker.getAbsolutePosition().subtract(world.mesh.getAbsolutePosition()).asArray()};}});'
 ].join('\n'),[['qa-copy','Copy position'],['qa-start','Start moves'],['qa-next','Next move'],['qa-undo','Undo moves'],['qa-minus90','−90°'],['qa-zero','0°'],['qa-45','45°'],['qa-180','180°']]),id:'math-motion'};
 return [space,axes,motion];
}


// Independent Geometry exercises use Babylon meshes and actual framebuffer
// captures. They do not import GeometryExplorer or IndexLab.
function geometryVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 function exercise(id,imports,body,buttons){
  let main=substitute(base.main,"import { Engine }","import { Engine, "+imports+" }");
  main=substitute(main,'let disposed = false;','let disposed = false;\nconst geometryAbort = new AbortController();\n'+body);
  main=substitute(main,"  window.removeEventListener('resize', resize);","  geometryAbort.abort();\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  for (const [id, action] of Object.entries(geometryActions)) {\n    const button = document.getElementById(id);\n    if (!button) throw new Error('Missing geometry control '+id);\n    button.addEventListener('click', action, {signal:geometryAbort.signal});\n  }\n  window.addEventListener('resize', resize);");
  const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Geometry exercise controls">'+buttons.map(([key,label])=>'<button id="qa-'+key+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:680px" id="renderCanvas"');
  return {...base,id,main,html};
 }
 const quad=exercise('geometry-winding','Mesh, VertexData, Color3',[
  'world.mesh.dispose();',
  'const quad = new Mesh("quad", scene);',
  'const positions = [-1,-1,0,1,-1,0,1,1,0,-1,1,0];',
  'const full = [0,1,2,0,2,3], mixed = [0,2,1,0,2,3];',
  'const material = world.material; material.disableLighting=true; material.emissiveColor=new Color3(.3,.8,.6);',
  'quad.material=material;',
  'function rebuild(indices:number[], culling:boolean){',
  ' const normals:number[]=[]; VertexData.ComputeNormals(positions,indices,normals);',
  ' const data=new VertexData(); data.positions=positions;data.indices=indices;data.normals=normals;data.applyToMesh(quad);',
  ' material.backFaceCulling=culling;',
  '}',
  'world.camera.alpha=-Math.PI/2;world.camera.beta=Math.PI/2;world.camera.radius=5;',
  'rebuild(full,false);',
  'const geometryActions:Record<string,()=>void>={',
  ' "qa-single":()=>rebuild([0,1,2],false), "qa-degenerate":()=>rebuild([0,1,2,0,2,2],false), "qa-full":()=>rebuild(full,false),',
  ' "qa-mixed":()=>rebuild(mixed,true), "qa-back":()=>{world.camera.alpha=Math.PI/2;},',
  ' "qa-front":()=>{world.camera.alpha=-Math.PI/2;},',
  ' "qa-restore":()=>{rebuild(full,false);world.camera.alpha=-Math.PI/2;material.disableLighting=false;material.emissiveColor=Color3.Black();}',
  '};',
  'Object.assign(window,{__qaGeometry:()=>({vertices:quad.getTotalVertices(),indices:Array.from(quad.getIndices()||[]),culling:material.backFaceCulling,disableLighting:material.disableLighting,emissive:material.emissiveColor.asArray(),alpha:world.camera.alpha,meshes:scene.meshes.length})});'
 ].join('\n'),[['single','One triangle'],['degenerate','Degenerate second triangle'],['full','Both triangles'],['mixed','Mixed winding'],['back','Opposite side'],['front','Initial side'],['restore','Restore']]);
 const station=exercise('geometry-station','MeshBuilder, Vector3',[
  'world.mesh.dispose();',
  'const base=MeshBuilder.CreateBox("base",{width:4,height:.4,depth:4},scene);base.position.y=.2;',
  'const mast=MeshBuilder.CreateCylinder("mast",{height:2,diameter:.4},scene);mast.position.y=1.4;',
  'const beacon=MeshBuilder.CreateSphere("beacon",{diameter:.6},scene);beacon.position.y=2.7;',
  'for(const object of [base,mast,beacon])object.material=world.material;',
  'world.camera.setTarget(new Vector3(0,1.5,0));world.camera.radius=10;world.camera.alpha=-Math.PI/2;world.camera.beta=Math.PI/2;',
  'const parts=[base,mast,beacon], geometries=parts.map(m=>m.geometry), materials=parts.map(m=>m.material);',
  'function setHeight(h:number){base.scaling.y=h/.4;base.position.y=h/2;mast.position.y=h+1;beacon.position.y=h+2.3;}',
  'const geometryActions:Record<string,()=>void>={"qa-above":()=>{world.camera.alpha=-Math.PI/3;world.camera.beta=Math.PI/3;},"qa-tall":()=>setHeight(.6),"qa-original":()=>setHeight(.4)};',
  'Object.assign(window,{__qaGeometry:()=>({identities:scene.meshes.length===3&&parts.every((m,i)=>scene.meshes.includes(m)&&m.geometry===geometries[i]&&m.material===materials[i])})});'
 ].join('\n'),[['above','Oblique view'],['tall','Base height .6'],['original','Base height .4']]);
 const detail=exercise('geometry-detail','MeshBuilder, Mesh',[
  'world.mesh.dispose();',
  'let sphere:Mesh|undefined,cylinder:Mesh|undefined;',
  'let size=2,detail=4,previousDisposed=true;',
  'let scaleSource:Mesh["geometry"]|undefined;',
  'function rebuild(nextSize:number,nextDetail:number){',
  ' const previous=[sphere,cylinder];sphere?.dispose();cylinder?.dispose();size=nextSize;detail=nextDetail;',
  ' previousDisposed=previous.every(m=>!m||(m.isDisposed()&&!scene.meshes.includes(m)));scaleSource=undefined;',
  ' sphere=MeshBuilder.CreateSphere("sphere",{diameter:size,segments:detail},scene);',
  ' cylinder=MeshBuilder.CreateCylinder("cylinder",{height:size,diameter:size,tessellation:detail},scene);',
  ' sphere.position.x=-2;cylinder.position.x=2;sphere.material=world.material;cylinder.material=world.material;',
  '}',
  'world.camera.radius=10;world.camera.alpha=-Math.PI/2;world.camera.beta=Math.PI/3;',
  'rebuild(2,4);',
  'const geometryActions:Record<string,()=>void>={"qa-16":()=>rebuild(2,16),"qa-32":()=>rebuild(2,32),"qa-small":()=>rebuild(1,16),"qa-large":()=>rebuild(3,16),"qa-scale":()=>{if(!sphere)throw new Error("Missing sphere");scaleSource=sphere.geometry;sphere.scaling.setAll(1.5);},"qa-unscale":()=>sphere?.scaling.setAll(1)};',
  'Object.assign(window,{__qaGeometry:()=>({size,detail,meshes:scene.meshes.map(m=>({name:m.name,vertices:m.getTotalVertices(),indices:m.getTotalIndices(),triangles:m.getTotalIndices()/3})),material:world.material.name,sharedMaterial:scene.materials.includes(world.material)&&scene.meshes.every(m=>m.material===world.material),previousDisposed,scaleGeometryPreserved:scaleSource!==undefined&&sphere?.geometry===scaleSource})});'
 ].join('\n'),[['16','Detail 16'],['32','Detail 32'],['small','Size 1, detail 16'],['large','Size 3, detail 16'],['scale','Scale sphere by 1.5'],['unscale','Restore sphere scale']]);
 const plane=exercise('geometry-plane','MeshBuilder, Color3',[
  'world.mesh.dispose();',
  'const plane=MeshBuilder.CreatePlane("plane",{size:2},scene);plane.material=world.material;',
  'const material=world.material;material.backFaceCulling=false;material.disableLighting=true;material.emissiveColor=new Color3(.3,.8,.6);',
  'function view(alpha:number){world.camera.inertialAlphaOffset=0;world.camera.inertialBetaOffset=0;world.camera.inertialRadiusOffset=0;world.camera.alpha=alpha;world.camera.beta=Math.PI/2;world.camera.radius=5;}',
  'view(-Math.PI/2);',
  'const geometryActions:Record<string,()=>void>={"qa-front":()=>view(-Math.PI/2),"qa-edge":()=>view(0),"qa-back":()=>view(Math.PI/2)};',
  'Object.assign(window,{__qaGeometry:()=>({vertices:plane.getTotalVertices(),indices:plane.getTotalIndices(),culling:material.backFaceCulling})});'
 ].join('\n'),[['front','Initial face'],['edge','Edge view'],['back','Opposite face']]);
 return [quad,station,detail,plane];
}


// Independent Transformations solutions. Read real Mesh data after each frame;
// do not import the academy's transform parameters or scene factories.
function transformationVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 function exercise(id,body,buttons){
  let main=substitute(base.main,"import { Engine }","import { Engine, MeshBuilder, Vector3, Axis, Space, StandardMaterial, Color3 }");
  main=substitute(main,'let disposed = false;','let disposed = false;\nconst transformAbort = new AbortController();\n'+body);
  main=substitute(main,"  window.removeEventListener('resize', resize);","  transformAbort.abort();\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  for (const [id, action] of Object.entries(transformActions)) {\n    const button = document.getElementById('qa-'+id);\n    if (!button) throw new Error('Missing transform control '+id);\n    button.addEventListener('click', action, {signal:transformAbort.signal});\n  }\n  window.addEventListener('resize', resize);");
  const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Transformations exercise controls">'+buttons.map(([key,label])=>'<button id="qa-'+key+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:680px" id="renderCanvas"');
  return {...base,id,main,html};
 }
 const layout=exercise('transform-layout',[
  'world.mesh.dispose();',
  'const objects=[-2,0,2].map((x,i)=>{const box=MeshBuilder.CreateBox("container-"+i,{width:1.6,height:1.2,depth:.9},scene);box.material=world.material;box.position.set(x,.6,0);return box;});',
  'world.camera.setTarget(new Vector3(0,.6,0));world.camera.radius=10;world.camera.alpha=-Math.PI/2;world.camera.beta=Math.PI/3;',
  'const first=objects[0]!,geometries=objects.map(m=>m.geometry);',
  'const arrange=(width:number,gap:number)=>objects.forEach((m,i)=>{m.scaling.x=width/1.6;m.position.set(-2+i*(width+gap),.6,0);});',
  'const transformActions:Record<string,()=>void>={',
  ' absolute:()=>{first.position.set(-2,.6,0);first.position.set(-2,.6,0);},',
  ' relative:()=>{first.position.x+=1;first.position.x+=1;},',
  ' wide:()=>arrange(2.2,.4),restore:()=>arrange(1.6,.4)',
  '};',
  'Object.assign(window,{__qaTransform:()=>({identities:scene.meshes.length===3&&objects.every((m,i)=>scene.meshes.includes(m)&&m.geometry===geometries[i]&&m.material===world.material)})});'
 ].join('\n'),[['absolute','Set twice'],['relative','Add twice'],['wide','Width 2.2'],['restore','Restore layout']]);
 const rotation=exercise('transform-rotation',[
  'world.mesh.dispose();',
  'const boxes=[-2,2].map((x,i)=>{const box=MeshBuilder.CreateBox("container-"+i,{width:2,height:1,depth:.5},scene);box.position.set(x,.5,0);box.material=world.material;return box;});',
  'const accent=new StandardMaterial("marker-surface",scene);accent.diffuseColor=new Color3(1,.35,.08);',
  'const markers=boxes.map((box,i)=>{const marker=MeshBuilder.CreateSphere("marker-"+i,{diameter:.2},scene);marker.parent=box;marker.position.set(1,0,0);marker.material=accent;return marker;});',
  'const second=boxes[1]!;',
  'world.camera.setTarget(new Vector3(0,.5,0));world.camera.radius=10;world.camera.alpha=-Math.PI/2;world.camera.beta=.12;',
  'const transformActions:Record<string,()=>void>={yaw90:()=>{second.rotation.y=Math.PI/2;},yawMinus90:()=>{second.rotation.y=-Math.PI/2;},yaw180:()=>{second.rotation.y=Math.PI;},restore:()=>{second.rotation.setAll(0);}};',
  'Object.assign(window,{__qaTransform:()=>boxes.map((box,i)=>{box.computeWorldMatrix(true);const marker=markers[i]!;marker.computeWorldMatrix(true);return {center:box.getAbsolutePosition().asArray(),offset:marker.getAbsolutePosition().subtract(box.getAbsolutePosition()).asArray(),rotation:box.rotation.asArray()};})});'
 ].join('\n'),[['yaw90','Yaw 90°'],['yawMinus90','Yaw −90°'],['yaw180','Yaw 180°'],['restore','Restore']]);
 const scale=exercise('transform-scale',[
  'world.mesh.dispose();',
  'const crate=MeshBuilder.CreateBox("crate",{size:1.5},scene);crate.material=world.material;crate.position.set(-2.2,.75,0);',
  'const deck=MeshBuilder.CreateBox("deck",{size:1},scene);deck.material=world.material;deck.scaling.set(4,.25,2.5);deck.position.set(2,.125,0);',
  'const geometry=crate.geometry,deckGeometry=deck.geometry;',
  'const setSize=(side:number)=>{crate.scaling.setAll(side/1.5);crate.position.y=side/2;};',
  'world.camera.setTarget(new Vector3(0,1,0));world.camera.radius=12;world.camera.alpha=-Math.PI/2;world.camera.beta=Math.PI/3;',
  'const transformActions:Record<string,()=>void>={double:()=>setSize(3),half:()=>setSize(.75),restore:()=>setSize(1.5),diagonal:()=>{deck.rotation.y=Math.PI/4;},turn:()=>{deck.rotation.y=Math.PI/2;},unturn:()=>{deck.rotation.y=0;}};',
  'Object.assign(window,{__qaTransform:()=>({sameGeometry:crate.geometry===geometry,deckSameGeometry:deck.geometry===deckGeometry,vertices:crate.getTotalVertices(),deckVertices:deck.getTotalVertices()})});'
 ].join('\n'),[['double','Double crate'],['half','Half crate'],['restore','Restore crate'],['turn','Turn deck'],['diagonal','Turn deck 45°'],['unturn','Restore deck']]);
 const motion=exercise('transform-motion',[
  'world.mesh.dispose();',
  'const transport=MeshBuilder.CreateBox("transport",{width:2,height:.6,depth:.7},scene);transport.material=world.material;',
  'const nose=MeshBuilder.CreateSphere("nose",{diameter:.2},scene);nose.parent=transport;nose.position.set(1,0,0);',
  'const accent=new StandardMaterial("nose-surface",scene);accent.diffuseColor=new Color3(1,.35,.08);nose.material=accent;',
  'const translate=(angle:number,local:boolean,start=Vector3.Zero(),distance=2)=>{transport.position.copyFrom(start);transport.rotation.set(0,angle*Math.PI/180,0);transport.computeWorldMatrix(true);transport.translate(Axis.X,distance,local?Space.LOCAL:Space.WORLD);};',
  'world.camera.radius=9;world.camera.alpha=-Math.PI/2;world.camera.beta=Math.PI/4;',
  'const transformActions:Record<string,()=>void>={world90:()=>translate(90,false),local90:()=>translate(90,true),localMinus90:()=>translate(-90,true),world0:()=>translate(0,false),local0:()=>translate(0,true),shiftWorld:()=>translate(90,false,new Vector3(3,0,1)),shiftLocal:()=>translate(90,true,new Vector3(3,0,1)),shiftNegative:()=>translate(90,true,new Vector3(3,0,1),-2)};',
  'Object.assign(window,{__qaTransform:()=>{transport.computeWorldMatrix(true);nose.computeWorldMatrix(true);return {position:transport.getAbsolutePosition().asArray(),offset:nose.getAbsolutePosition().subtract(transport.getAbsolutePosition()).asArray()};}});'
 ].join('\n'),[['world90','World +90°'],['local90','Local +90°'],['localMinus90','Local −90°'],['world0','World 0°'],['local0','Local 0°'],['shiftWorld','Offset world'],['shiftLocal','Offset local'],['shiftNegative','Offset local −2']]);
 const pivot=exercise('transform-pivot',[
  'world.mesh.dispose();',
  'const door=MeshBuilder.CreateBox("door",{width:2,height:2,depth:.15},scene);door.material=world.material;door.setPivotPoint(new Vector3(-1,0,0),Space.LOCAL);',
  'const hinge=MeshBuilder.CreateSphere("hinge",{diameter:.18},scene);hinge.position.set(-1,0,0);',
  'const accent=new StandardMaterial("hinge-surface",scene);accent.diffuseColor=new Color3(1,.35,.08);hinge.material=accent;',
  'world.camera.radius=7;world.camera.alpha=-Math.PI/3;world.camera.beta=Math.PI/4;',
  'const setAngle=(n:number)=>{door.rotation.y=n*Math.PI/180;};',
  'const transformActions:Record<string,()=>void>={open45:()=>setAngle(45),open90:()=>setAngle(90),close:()=>setAngle(0),move:()=>{setAngle(0);door.position.set(3,1,2);hinge.position.set(2,1,2);world.camera.setTarget(new Vector3(3,1,2));}};',
  'Object.assign(window,{__qaTransform:()=>{const matrix=door.computeWorldMatrix(true);return {pivot:door.getAbsolutePivotPoint().asArray(),localPivot:door.getPivotPoint().asArray(),transformedPivot:Vector3.TransformCoordinates(new Vector3(-1,0,0),matrix).asArray(),center:door.getBoundingInfo().boundingBox.centerWorld.asArray()};}});'
 ].join('\n'),[['open45','Open 45°'],['open90','Open 90°'],['close','Close'],['move','Move door']]);
 const composition=exercise('transform-composition',[
  'world.mesh.dispose();',
  'const crate=MeshBuilder.CreateBox("cargo",{width:2,height:1,depth:1},scene);crate.material=world.material;',
  'const reset=()=>{crate.position.setAll(0);crate.rotation.setAll(0);crate.scaling.setAll(1);};',
  'const assign=(reverse:boolean)=>{reset();if(reverse){crate.scaling.set(2,1,1);crate.rotation.y=Math.PI/2;crate.position.set(3,0,2);}else{crate.position.set(3,0,2);crate.rotation.y=Math.PI/2;crate.scaling.set(2,1,1);}};',
  'const showAssembly=()=>{crate.setEnabled(false);if(scene.getMeshByName("platform"))return;',
  ' const platform=MeshBuilder.CreateBox("platform",{size:1},scene);platform.scaling.set(4,.25,2.5);platform.position.y=.125;platform.material=world.material;',
  ' const mast=MeshBuilder.CreateCylinder("mast",{height:2,diameter:.3},scene);mast.position.set(-1,1.25,0);mast.material=world.material;',
  ' const door=MeshBuilder.CreateBox("airlock",{width:1.5,height:1.5,depth:.12},scene);door.position.set(.5,1,0);door.setPivotPoint(new Vector3(-.75,0,0),Space.LOCAL);door.rotation.y=Math.PI/2;door.material=world.material;',
  ' world.camera.setTarget(new Vector3(0,1,0));world.camera.radius=8;};',
  'world.camera.setTarget(new Vector3(2,0,1));world.camera.radius=10;world.camera.alpha=-Math.PI/3;world.camera.beta=Math.PI/3;',
  'const transformActions:Record<string,()=>void>={forward:()=>assign(false),reverse:()=>assign(true),assembly:showAssembly};',
  'Object.assign(window,{__qaTransform:()=>{crate.computeWorldMatrix(true);const door=scene.getMeshByName("airlock");door?.computeWorldMatrix(true);return {matrix:Array.from(crate.getWorldMatrix().clone().asArray()),point:Vector3.TransformCoordinates(new Vector3(1,0,0),crate.getWorldMatrix()).asArray(),assemblyPivot:door?.getAbsolutePivotPoint().asArray()??null};}});'
 ].join('\n'),[['forward','Assign TRS'],['reverse','Assign reversed'],['assembly','Station components']]);
 return [layout,rotation,scale,motion,pivot,composition];
}


// Independent perspective and FOV exercises from the Cameras lessons.
function cameraProjectionVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 let main=substitute(base.main,"import { Engine }","import { Engine, Camera, UniversalCamera, MeshBuilder, Vector3, StandardMaterial, Color3 }");
 const body=[
  'world.mesh.dispose();world.camera.dispose();',
  'const camera=new UniversalCamera("camera",new Vector3(0,1,0),scene);scene.activeCamera=camera;',
  'camera.mode=Camera.PERSPECTIVE_CAMERA;camera.fovMode=Camera.FOVMODE_VERTICAL_FIXED;camera.minZ=.1;camera.maxZ=30;camera.inputs.clear();',
  'const aim=(z:number)=>{camera.position.set(0,1,z);camera.setTarget(new Vector3(0,1,z+1));};',
  'const setFov=(degrees:number)=>{camera.fov=degrees*Math.PI/180;};',
  'const plate=(name:string,x:number,z:number,color:Color3)=>{const mesh=MeshBuilder.CreatePlane(name,{size:1},scene);mesh.position.set(x,1,z);const material=new StandardMaterial(name+"-surface",scene);material.disableLighting=true;material.emissiveColor=color;material.backFaceCulling=false;mesh.material=material;return mesh;};',
  'const near=plate("near",-1,4,new Color3(1,.35,.08));const far=plate("far",2,8,new Color3(.08,.85,.7));',
  'aim(0);setFov(60);',
  'const projectionAbort=new AbortController();',
  'const projectionActions:Record<string,()=>void>={fov35:()=>setFov(35),fov55:()=>setFov(55),fov80:()=>setFov(80),back:()=>{aim(-4);setFov(55);},side:()=>{aim(0);setFov(60);far.position.x=1.5;},deep:()=>{aim(0);setFov(60);far.position.set(2,1,12);},restore:()=>{aim(0);setFov(60);far.position.set(2,1,8);}};',
  'Object.assign(window,{__qaProjection:()=>({position:camera.position.asArray(),target:camera.getTarget().asArray(),fov:camera.fov,near:camera.minZ,far:camera.maxZ,vertical:camera.fovMode===Camera.FOVMODE_VERTICAL_FIXED,perspective:camera.mode===Camera.PERSPECTIVE_CAMERA,depths:[near.position.z-camera.position.z,far.position.z-camera.position.z],projection:Array.from(camera.getProjectionMatrix(true).asArray()),buffer:[engine.getRenderWidth(),engine.getRenderHeight()],attachedInputs:Object.keys(camera.inputs.attached).length})});'
 ].join('\n');
 main=substitute(main,'let disposed = false;','let disposed = false;\n'+body);
 main=substitute(main,"  window.removeEventListener('resize', resize);","  projectionAbort.abort();\n  window.removeEventListener('resize', resize);");
 main=substitute(main,"  window.addEventListener('resize', resize);","  for (const [id,action] of Object.entries(projectionActions)) {\n    const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing projection control '+id);\n    button.addEventListener('click',action,{signal:projectionAbort.signal});\n  }\n  window.addEventListener('resize', resize);");
 const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Perspective exercise controls">'+[['fov35','FOV 35°'],['fov55','FOV 55°'],['fov80','FOV 80°'],['back','Move camera back 4'],['side','Move far plate sideways'],['deep','Far depth 12'],['restore','Restore']].map(([key,label])=>'<button id="qa-'+key+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:680px" id="renderCanvas"');
 return [{...base,id:'camera-perspective',main,html}];
}


function cameraBoundsVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 function exercise(id,body,buttons,height){
  let main=substitute(base.main,"import { Engine }","import { Engine, Camera, UniversalCamera, ArcRotateCamera, MeshBuilder, Vector3, StandardMaterial, Color3 }");
  main=substitute(main,'let disposed = false;','let disposed = false;\n'+body+'\nconst boundsAbort=new AbortController();');
  main=substitute(main,"  window.removeEventListener('resize', resize);","  boundsAbort.abort();\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  for (const [id,action] of Object.entries(boundsActions)) {\n    const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing bounds control '+id);\n    button.addEventListener('click',action,{signal:boundsAbort.signal});\n  }\n  window.addEventListener('resize', resize);");
  const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Camera exercise controls">'+buttons.map(([key,label])=>'<button id="qa-'+key+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:'+height+'px;width:100%" id="renderCanvas"');
  return {...base,id,main,html};
 }
 const palette=[
  'const colors=[new Color3(1,.35,.08),new Color3(.08,.85,.7),new Color3(.18,.25,1)];',
  'const materialFor=(i:number)=>{const m=new StandardMaterial("object-"+i+"-surface",scene);m.disableLighting=true;m.diffuseColor=Color3.Black();m.emissiveColor=colors[i];m.backFaceCulling=false;return m;};'
 ];
 const ortho=exercise('camera-orthographic',[
  'world.mesh.dispose();world.camera.dispose();',
  'const camera=new ArcRotateCamera("camera",-Math.PI/2,.01,12,Vector3.Zero(),scene);scene.activeCamera=camera;camera.inputs.clear();',
  'camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=50;camera.fovMode=Camera.FOVMODE_VERTICAL_FIXED;camera.fov=Math.PI/3;',
  ...palette,
  '[-1.5,0,1.5].forEach((x,i)=>{const plate=MeshBuilder.CreatePlane("platform-"+i,{size:1},scene);plate.rotation.x=Math.PI/2;plate.position.x=x;plate.material=materialFor(i);});',
  'let span=10;',
  'const fit=()=>{const aspect=engine.getRenderWidth()/engine.getRenderHeight();camera.orthoTop=span/2;camera.orthoBottom=-span/2;camera.orthoLeft=-span*aspect/2;camera.orthoRight=span*aspect/2;};',
  'fit();scene.onBeforeRenderObservable.add(fit);',
  'const boundsActions:Record<string,()=>void>={span5:()=>{span=5;fit();},span6:()=>{span=6;fit();},span10:()=>{span=10;fit();},perspective:()=>{camera.mode=Camera.PERSPECTIVE_CAMERA;},orthographic:()=>{camera.mode=Camera.ORTHOGRAPHIC_CAMERA;fit();}};',
  'Object.assign(window,{__qaBounds:()=>({span,mode:camera.mode,ortho:camera.mode===Camera.ORTHOGRAPHIC_CAMERA,edges:[camera.orthoLeft,camera.orthoRight,camera.orthoBottom,camera.orthoTop],position:camera.position.asArray(),target:camera.target.asArray(),orbit:[camera.alpha,camera.beta,camera.radius],buffer:[engine.getRenderWidth(),engine.getRenderHeight()]})});'
 ].join('\n'),[['span5','Height 5'],['span6','Height 6'],['span10','Height 10'],['perspective','Perspective'],['orthographic','Orthographic']],600);
 const clipping=exercise('camera-clipping',[
  'world.mesh.dispose();world.camera.dispose();',
  'const camera=new UniversalCamera("camera",new Vector3(0,1,0),scene);scene.activeCamera=camera;camera.setTarget(new Vector3(0,1,1));camera.inputs.clear();',
  'camera.mode=Camera.PERSPECTIVE_CAMERA;camera.fovMode=Camera.FOVMODE_VERTICAL_FIXED;camera.fov=Math.PI/3;camera.minZ=.1;camera.maxZ=30;',
  ...palette,
  '[[-1,1,2],[0,1,8],[6,1,15]].forEach(([x,y,z],i)=>{const box=MeshBuilder.CreateBox("cube-"+i,{size:1},scene);box.position.set(x,y,z);box.material=materialFor(i);});',
  'const boundsActions:Record<string,()=>void>={two:()=>{camera.minZ=3;camera.maxZ=20;},one:()=>{camera.minZ=3;camera.maxZ=10;},partial:()=>{camera.minZ=.1;camera.maxZ=8;},restore:()=>{camera.minZ=.1;camera.maxZ=30;camera.position.set(0,1,0);camera.setTarget(new Vector3(0,1,1));},oblique:()=>{camera.position.set(5,1,3);camera.setTarget(new Vector3(0,1,8));camera.maxZ=30;},obliquePartial:()=>{camera.maxZ=Math.sqrt(50)-.25;},obliqueFull:()=>{camera.maxZ=30;}};',
  'Object.assign(window,{__qaBounds:()=>({near:camera.minZ,far:camera.maxZ,fov:camera.fov,position:camera.position.asArray(),target:camera.getTarget().asArray(),inputs:Object.keys(camera.inputs.attached).length,view:camera.getViewMatrix(true).asArray(),depths:scene.meshes.map(mesh=>{mesh.computeWorldMatrix(true);const z=mesh.getBoundingInfo().boundingBox.vectorsWorld.map(p=>Vector3.TransformCoordinates(p,camera.getViewMatrix()).z);return [Math.min(...z),Math.max(...z)];})})});'
 ].join('\n'),[['two','Near 3 / far 20'],['one','Near 3 / far 10'],['partial','Far intersects middle cube'],['restore','Restore'],['oblique','Oblique view'],['obliquePartial','Oblique clipping'],['obliqueFull','Oblique full']],540);
 return [ortho,clipping];
}


// Independent fixed camera and target exercises; no NavigationLab dependency.
function cameraViewVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 function exercise(id,body,buttons){
  let main=substitute(base.main,"import { Engine }","import { Engine, UniversalCamera, Vector3, MeshBuilder, StandardMaterial, Color3 }");
  main=substitute(main,'let disposed = false;','let disposed = false;\nconst viewAbort=new AbortController();\nlet ownEvents=0,sceneDisposals=0,engineDisposals=0;\nscene.onDisposeObservable.add(()=>{sceneDisposals++;});engine.onDisposeObservable.add(()=>{engineDisposals++;});\n'+body);
  main=substitute(main,"  window.removeEventListener('resize', resize);","  viewAbort.abort();\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  for (const [id,action] of Object.entries(viewActions)) {\n    const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing view control '+id);\n    button.addEventListener('click',()=>{ownEvents++;action();},{signal:viewAbort.signal});\n  }\n  window.addEventListener('resize', resize);");
  main+='\nObject.assign(window,{__qaViewLifecycle:()=>({ownEvents,sceneDisposals,engineDisposals,disposed,loops:engine.activeRenderLoops.length})});\n';
  const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Fixed view exercise controls">'+buttons.map(([key,label])=>'<button id="qa-'+key+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:650px" id="renderCanvas"');
  return {...base,id,main,html};
 }
 const fixed=exercise('camera-fixed-views',[
  'const original=world.camera;original.detachControl();',
  'const second=new UniversalCamera("second-camera",new Vector3(5,3,-5),scene);second.setTarget(Vector3.Zero());second.detachControl();scene.activeCamera=original;',
  'const marker=MeshBuilder.CreateBox("asymmetric-marker",{size:.65},scene);marker.position.set(1.3,-.25,.25);const accent=new StandardMaterial("accent",scene);accent.diffuseColor=new Color3(1,.35,.08);marker.material=accent;',
  'const activate=(next:typeof original|typeof second)=>{original.detachControl();second.detachControl();scene.activeCamera=next;};',
  'const viewActions:Record<string,()=>void>={first:()=>activate(original),second:()=>activate(second),restoreInput:()=>{activate(original);original.attachControl(canvas,true);},close:()=>dispose()};',
  'Object.assign(window,{__qaCameraView:()=>{const active=scene.activeCamera!;const view=active.getViewMatrix(true);return {active:active.name,position:active.position.asArray(),view:view.asArray(),forward:active.getForwardRay().direction.asArray(),cameras:scene.cameras.length,scenes:engine.scenes.length,loops:engine.activeRenderLoops.length,originalPresent:scene.cameras.includes(original),secondPresent:scene.cameras.includes(second),originalActive:active===original,secondActive:active===second};}});'
 ].join('\n'),[['first','Original view'],['second','Second view'],['restoreInput','Restore original input'],['close','Dispose']]);
 const target=exercise('camera-target',[
  'world.mesh.dispose();world.camera.dispose();',
  'const camera=new UniversalCamera("camera",new Vector3(0,2,-8),scene);camera.detachControl();scene.activeCamera=camera;',
  'const stations=[new Vector3(-2,0,0),new Vector3(2,0,0)];',
  'stations.forEach((position,i)=>{const mesh=MeshBuilder.CreateBox("station-"+i,{size:1.5},scene);mesh.position.copyFrom(position);const material=new StandardMaterial("station-"+i+"-surface",scene);material.diffuseColor=i===0?new Color3(.22,.72,.63):new Color3(1,.35,.08);mesh.material=material;});',
  'let selected=0;',
  'const aim=(index:number)=>{selected=index;camera.setTarget(stations[index]);camera.getViewMatrix(true);console.log("QA target "+JSON.stringify({direction:stations[index].subtract(camera.position).asArray(),position:camera.position.asArray()}));};',
  'aim(0);',
  'const viewActions:Record<string,()=>void>={left:()=>aim(0),right:()=>aim(1),move:()=>{camera.position.set(1,2,-8);camera.getViewMatrix(true);},close:()=>dispose()};',
  'Object.assign(window,{__qaCameraView:()=>({selected,position:camera.position.asArray(),target:stations[selected].asArray(),forward:camera.getForwardRay().direction.asArray(),view:camera.getViewMatrix(true).asArray(),cameras:scene.cameras.length,scenes:engine.scenes.length,loops:engine.activeRenderLoops.length,originalActive:scene.activeCamera===camera})});'
 ].join('\n'),[['left','Left station'],['right','Right station'],['move','Move observer without aiming'],['close','Dispose']]);
 return [fixed,target];
}


// Independent interactive camera exercises in disposable first-scene projects.
// The fixture owns input focus and lifecycle; the probe only reads state.
function cameraInputVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 function exercise(kind){
  const hasOrbit=kind!=='free',hasFree=kind!=='orbit';
  let main=substitute(base.main,"import { Engine }","import { Engine, ArcRotateCamera, UniversalCamera, Vector3, MeshBuilder, StandardMaterial, Color3 }");
  const body=[
   'world.camera.dispose();',
   ...(hasFree?[
    'world.mesh.dispose();',
    'for(const x of [-2,2])for(const z of [-2,0,2]){const mesh=MeshBuilder.CreateBox("wall-"+x+"-"+z,{width:1,height:2.5,depth:1},scene);mesh.position.set(x,1.25,z);const mat=new StandardMaterial(mesh.name+"-surface",scene);mat.diffuseColor=x<0?new Color3(.22,.72,.63):new Color3(1,.35,.08);mesh.material=mat;}',
    ...(hasOrbit?['const cargo=MeshBuilder.CreateBox("cargo",{size:1.5},scene);cargo.material=world.material;']:[])
   ]:[]),
   ...(hasOrbit?[
    'const orbit=new ArcRotateCamera("camera",-Math.PI/2,Math.PI/3,6,Vector3.Zero(),scene);',
    'orbit.lowerRadiusLimit=3;orbit.upperRadiusLimit=12;orbit.lowerBetaLimit=.2;orbit.upperBetaLimit=Math.PI/2;orbit.panningSensibility=0;orbit.inertia=.5;',
    'let orbitTarget=Vector3.Zero();',
    'const resetOrbit=()=>{orbit.setTarget(orbitTarget.clone());orbit.alpha=-Math.PI/2;orbit.beta=Math.PI/3;orbit.radius=6;orbit.inertialAlphaOffset=0;orbit.inertialBetaOffset=0;orbit.inertialRadiusOffset=0;orbit.inertialPanningX=0;orbit.inertialPanningY=0;};'
   ]:[]),
   ...(hasFree?[
    'const walk=new UniversalCamera("'+(hasOrbit?'walk':'camera')+'",new Vector3(0,1.7,-8),scene);walk.setTarget(new Vector3(0,1.7,0));walk.speed=.35;walk.inertia=.5;walk.checkCollisions=false;walk.applyGravity=false;',
    'const resetWalk=()=>{walk.position.set(0,1.7,-8);walk.setTarget(new Vector3(0,1.7,0));walk.cameraDirection.set(0,0,0);walk.cameraRotation.set(0,0);};'
   ]:[]),
   'const inputAbort=new AbortController();let ownEvents=0,sceneDisposals=0,engineDisposals=0,enabled=true;',
   'scene.onDisposeObservable.add(()=>{sceneDisposals++;});engine.onDisposeObservable.add(()=>{engineDisposals++;});',
   'let mode:"orbit"|"free"="'+(hasOrbit?'orbit':'free')+'";let owner:"orbit"|"free"|null=null;',
   'const active=()=>'+(hasOrbit&&hasFree?'mode==="orbit"?orbit:walk':hasOrbit?'orbit':'walk')+';',
   'const syncInput=()=>{'+(hasOrbit?'orbit.detachControl();':'')+(hasFree?'walk.detachControl();':'')+'owner=null;scene.activeCamera=active();if(enabled&&document.activeElement===canvas&&!disposed){active().attachControl(canvas,true);owner=mode;}canvas.tabIndex=0;};',
   'scene.activeCamera=active();engine.canvasTabIndex=0;canvas.tabIndex=0;',
   'const reset=()=>{'+(hasOrbit&&hasFree?'if(mode==="orbit")resetOrbit();else resetWalk();':hasOrbit?'resetOrbit();':'resetWalk();')+'};',
   'const inputActions:Record<string,()=>void>={reset,enable:()=>{enabled=true;syncInput();},disable:()=>{enabled=false;syncInput();},'+(hasOrbit&&hasFree?'orbit:()=>{mode="orbit";syncInput();},free:()=>{mode="free";syncInput();},':'')+(kind==='orbit'?'translated:()=>{orbitTarget=new Vector3(2,1,-3);resetOrbit();},origin:()=>{orbitTarget=Vector3.Zero();resetOrbit();},':'')+'close:()=>dispose()};',
   ...(hasOrbit?['const orbitState=()=>{orbit.getViewMatrix(true);return {id:orbit.uniqueId,position:orbit.position.asArray(),forward:orbit.getForwardRay().direction.asArray(),target:orbit.target.asArray(),angles:[orbit.alpha,orbit.beta,orbit.radius],offsets:[orbit.inertialAlphaOffset,orbit.inertialBetaOffset,orbit.inertialRadiusOffset,orbit.inertialPanningX,orbit.inertialPanningY],limits:[orbit.lowerRadiusLimit,orbit.upperRadiusLimit,orbit.lowerBetaLimit,orbit.upperBetaLimit],registered:scene.cameras.includes(orbit)};};']:[]),
   ...(hasFree?['const walkState=()=>{walk.getViewMatrix(true);return {position:walk.position.asArray(),forward:walk.getForwardRay().direction.asArray(),rotation:walk.rotation.asArray(),offsets:[...walk.cameraDirection.asArray(),...walk.cameraRotation.asArray()],collisions:walk.checkCollisions,gravity:walk.applyGravity,registered:scene.cameras.includes(walk)};};']:[]),
   'Object.assign(window,{__qaNavigation:()=>({mode,owner,enabled,focused:document.activeElement===canvas,cameras:scene.cameras.length,scenes:engine.scenes.length,loops:engine.activeRenderLoops.length,activeIsExpected:scene.activeCamera===active(),'+(hasOrbit?'orbit:orbitState(),':'')+(hasFree?'free:walkState(),':'')+'}),__qaNavigationLifecycle:()=>({ownEvents,sceneDisposals,engineDisposals,disposed,owner,loops:engine.activeRenderLoops.length})});'
  ].join('\n');
  main=substitute(main,'let disposed = false;','let disposed = false;\n'+body);
  main=substitute(main,"  window.removeEventListener('resize', resize);","  inputAbort.abort();owner=null;\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  canvas.addEventListener('focus',syncInput,{signal:inputAbort.signal});\n  canvas.addEventListener('blur',syncInput,{signal:inputAbort.signal});\n  for(const [id,action] of Object.entries(inputActions)){\n    const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing input control '+id);\n    button.addEventListener('click',()=>{ownEvents++;action();},{signal:inputAbort.signal});\n  }\n  syncInput();\n  window.addEventListener('resize', resize);");
  const buttons=[['reset','Reset view'],['enable','Enable input'],['disable','Disable input'],...(kind==='orbit'?[['translated','Translated target'],['origin','Original target']]:[]),...(hasOrbit&&hasFree?[['orbit','Inspect'],['free','Walk']]:[]),['close','Dispose']];
  let html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Camera exercise controls">'+buttons.map(([key,label])=>'<button id="qa-'+key+'">'+label+'</button>').join('')+(hasFree?'<span> No collisions or gravity. </span>':'')+'</div>\n<canvas style="height:650px" id="renderCanvas"');
  html=substitute(html,'</canvas>','</canvas><input id="qa-outside" aria-label="Outside canvas" value="abcdef">');
  return {...base,id:'camera-input-'+kind,main,html};
 }
 return ['orbit','free','combined'].map(exercise);
}


// Independent diffuse-light experiments with a fixed, nearly vertical camera.
// Sample the original rendered image inside the top faces, not a model of shading.
function pointLightVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 function exercise(kind){
  const color=kind==='color',x=color?1.5:2;
  let main=substitute(base.main,"import { Engine }","import { Engine, Camera, Vector3, Color3, PointLight, MeshBuilder, StandardMaterial }");
  const body=[
   'world.mesh.dispose();world.light.dispose();',
   'const camera=world.camera;camera.detachControl();camera.setTarget(new Vector3(0,.5,0));camera.alpha=-Math.PI/2;camera.beta=.01;camera.radius=10;camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=30;',
   'camera.orthoLeft=-3.75;camera.orthoRight=3.75;const fit=()=>{const aspect=engine.getRenderWidth()/Math.max(1,engine.getRenderHeight());camera.orthoTop=3.75/aspect;camera.orthoBottom=-camera.orthoTop;};fit();scene.onBeforeRenderObservable.add(fit);',
   'scene.ambientColor=Color3.Black();',
   'const material=new StandardMaterial("neutral",scene);material.diffuseColor='+ (color?'Color3.White()':'new Color3(.7,.7,.7)')+';material.specularColor=Color3.Black();material.emissiveColor=Color3.Black();material.ambientColor=Color3.Black();',
   ...(color?['const red=material.clone("red");red.diffuseColor=Color3.Red();']:[]),
   'const left=MeshBuilder.CreateBox("left",{size:1},scene);left.position.set(-'+x+',.5,0);left.material=material;',
   'const right=MeshBuilder.CreateBox("right",{size:1},scene);right.position.set('+x+',.5,0);right.material='+(color?'red':'material')+';',
   'const lamp=new PointLight("lamp",new Vector3('+(color?'0,3,-2':'-2,2,0')+'),scene);lamp.diffuse=Color3.White();lamp.specular=Color3.Black();lamp.intensity=1;lamp.range=10;',
   'const originalFalloff=lamp.falloffType;',
   'const lightAbort=new AbortController();',
   color?'const lightActions:Record<string,()=>void>={white:()=>{lamp.diffuse=Color3.White();lamp.intensity=1;lamp.setEnabled(true);},red:()=>{lamp.diffuse=Color3.Red();},blue:()=>{lamp.diffuse=Color3.Blue();},zero:()=>{lamp.intensity=0;},half:()=>{lamp.intensity=.5;},one:()=>{lamp.intensity=1;},double:()=>{lamp.intensity=2;},off:()=>{lamp.setEnabled(false);},enable:()=>{lamp.setEnabled(true);}};':'const lightActions:Record<string,()=>void>={left:()=>{lamp.position.set(-2,2,0);lamp.range=10;},right:()=>{lamp.position.set(2,2,0);lamp.range=10;},short:()=>{lamp.range=3;},boundary:()=>{lamp.range=1;},restore:()=>{lamp.position.set(-2,2,0);lamp.range=10;}};',
   'Object.assign(window,{__qaLighting:()=>({position:lamp.position.asArray(),diffuse:lamp.diffuse.asArray(),specular:lamp.specular.asArray(),intensity:lamp.intensity,range:lamp.range,enabled:lamp.isEnabled(),sameFalloff:lamp.falloffType===originalFalloff,sameLight:scene.lights.length===1&&scene.lights[0]===lamp,view:camera.getViewMatrix(true).asArray(),bounds:[camera.orthoLeft,camera.orthoRight,camera.orthoBottom,camera.orthoTop],surfaces:[left,right].map(mesh=>{const mat=mesh.material as StandardMaterial;return {diffuse:mat.diffuseColor.asArray(),specular:mat.specularColor.asArray(),emissive:mat.emissiveColor.asArray()};})})});'
  ].join('\n');
  main=substitute(main,'let disposed = false;','let disposed = false;\n'+body);
  main=substitute(main,"  window.removeEventListener('resize', resize);","  lightAbort.abort();\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  for(const [id,action] of Object.entries(lightActions)){const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing light control '+id);button.addEventListener('click',action,{signal:lightAbort.signal});}\n  window.addEventListener('resize', resize);");
  const buttons=color?[['white','White'],['red','Red'],['blue','Blue'],['zero','Intensity 0'],['half','Intensity .5'],['one','Intensity 1'],['double','Intensity 2'],['off','Disable'],['enable','Enable']]:[['left','Left light'],['right','Right light'],['short','Range 3'],['boundary','Range 1'],['restore','Restore']];
  const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Point light exercise controls">'+buttons.map(([id,label])=>'<button id="qa-'+id+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:600px" id="renderCanvas"');
  return {...base,id:'lighting-'+kind,main,html};
 }
 return ['point','color'].map(exercise);
}


// Independent neutral-material light exercises, with face-center pixel probes.
// The probe projects known world-space face centers, not simulated colors.
function surfaceLightVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 function exercise(kind){
  const hemi=kind==='hemispheric',directional=kind==='directional';
  let main=substitute(base.main,"import { Engine }","import { Engine, Camera, Vector3, Matrix, Color3, DirectionalLight, HemisphericLight, MeshBuilder, StandardMaterial }");
  const body=[
   'world.mesh.dispose();world.light.dispose();',
   'const camera=world.camera;camera.detachControl();camera.setTarget(new Vector3(0,.75,0));camera.alpha='+ (directional?'-Math.PI/2+.25':'-Math.PI/2')+';camera.beta=Math.PI/3;camera.radius=12;camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=40;',
   'camera.orthoLeft=-4.5;camera.orthoRight=4.5;const fit=()=>{camera.orthoTop=4.5*engine.getRenderHeight()/Math.max(1,engine.getRenderWidth());camera.orthoBottom=-camera.orthoTop;};fit();scene.onBeforeRenderObservable.add(fit);',
   'scene.ambientColor=Color3.Black();',
   'const material=new StandardMaterial("neutral",scene);material.diffuseColor=new Color3(.7,.7,.7);material.specularColor=Color3.Black();material.emissiveColor=Color3.Black();material.ambientColor=Color3.Black();',
   'const centers='+ (directional?'[-2,0,2]':'[-1.5]')+';',
   'const boxes=centers.map((x,i)=>{const box=MeshBuilder.CreateBox("cube-"+i,{size:1.5},scene);box.position.set(x,.75,0);box.material=material;return box;});',
   'const boxGeometries=boxes.map(box=>box.geometry);',
   ...(!directional?['const sphere=MeshBuilder.CreateSphere("sphere",{diameter:1.5,segments:32},scene);sphere.position.set(1.5,.75,0);sphere.material=material;']:[]),
   hemi?'const lamp=new HemisphericLight("lamp",Vector3.Up(),scene);lamp.diffuse=new Color3(.8,.9,1);lamp.groundColor=new Color3(.4,.2,.1);lamp.intensity=.8;':'const lamp=new DirectionalLight("lamp",new Vector3('+ (directional?'-1,-1,0':'0,-1,1')+').normalize(),scene);lamp.diffuse=Color3.White();lamp.intensity=1;',
   'lamp.specular=Color3.Black();',
   hemi?'const lightActions:Record<string,()=>void>={above:()=>{camera.beta=Math.PI/3;},below:()=>{camera.beta=2*Math.PI/3;},equal:()=>{lamp.groundColor=lamp.diffuse.clone();},restore:()=>{lamp.groundColor=new Color3(.4,.2,.1);camera.beta=Math.PI/3;}};':directional?'const lightActions:Record<string,()=>void>={positive:()=>{lamp.direction.set(-1,-1,0).normalize();},negative:()=>{lamp.direction.set(1,-1,0).normalize();},move:()=>{lamp.position.set(11,7,-9);},other:()=>{camera.alpha=-Math.PI/2-.25;},initialView:()=>{camera.alpha=-Math.PI/2+.25;},moveObject:()=>{boxes[1].position.z=1.25;},restoreObject:()=>{boxes[1].position.z=0;}};':'const lightActions:Record<string,()=>void>={front:()=>{lamp.direction.set(0,-1,1).normalize();},down:()=>{lamp.direction.set(0,-1,0);},back:()=>{lamp.direction.set(0,-1,-1).normalize();}};',
   'const lightAbort=new AbortController();',
   'const project=(v:Vector3)=>Vector3.Project(v,Matrix.Identity(),scene.getTransformMatrix(),camera.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight())).asArray();',
   'const patches=()=>boxes.flatMap((box,i)=>{const {x,y,z}=box.position;const faces:Record<string,Vector3>={top:new Vector3(x,y+.75,z),bottom:new Vector3(x,y-.75,z),front:new Vector3(x,y,z-.75),positiveX:new Vector3(x+.75,y,z),negativeX:new Vector3(x-.75,y,z)};const visible=camera.beta>Math.PI/2?"bottom":"top";const side='+ (directional?'camera.alpha>-Math.PI/2?"positiveX":"negativeX"':'"front"')+';return [visible,side].map(face=>({id:i+"-"+face,point:project(faces[face])}));});',
   'Object.assign(window,{__qaSurfaceLight:()=>({direction:lamp.direction.asArray(),diffuse:lamp.diffuse.asArray(),specular:lamp.specular.asArray(),intensity:lamp.intensity,'+(hemi?'ground:lamp.groundColor.asArray(),':'position:lamp.position.asArray(),')+'registered:scene.lights.length===1&&scene.lights[0]===lamp,boxIdentities:boxes.every((box,i)=>scene.getMeshByName("cube-"+i)===box&&box.geometry===boxGeometries[i]&&box.material===material),view:camera.getViewMatrix(true).asArray(),orbit:[camera.alpha,camera.beta,camera.radius],target:camera.target.asArray(),material:{diffuse:material.diffuseColor.asArray(),specular:material.specularColor.asArray(),emissive:material.emissiveColor.asArray()},patches:patches()})});'
  ].join('\n');
  main=substitute(main,'let disposed = false;','let disposed = false;\n'+body);
  main=substitute(main,"  window.removeEventListener('resize', resize);","  lightAbort.abort();\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  for(const [id,action] of Object.entries(lightActions)){const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing light control '+id);button.addEventListener('click',action,{signal:lightAbort.signal});}\n  window.addEventListener('resize', resize);");
  const buttons=hemi?[['above','Above'],['below','Below'],['equal','Equal sky and ground'],['restore','Restore']]:directional?[['positive','Light from positive X'],['negative','Light from negative X'],['move','Move light'],['other','Other side'],['initialView','Original view'],['moveObject','Move middle cube'],['restoreObject','Restore middle cube']]:[['front','Light from front'],['down','Light straight down'],['back','Light from back']];
  const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Surface light exercise controls">'+buttons.map(([id,label])=>'<button id="qa-'+id+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:600px" id="renderCanvas"');
  return {...base,id:'lighting-'+kind,main,html};
 }
 return ['light','hemispheric','directional'].map(exercise);
}


// Independent spot and combined-light exercises. Geometry is static;
// each button mutates only the existing lights.
function spotLightVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 function exercise(combined){
  let main=substitute(base.main,"import { Engine }","import { Engine, Camera, Vector3, Matrix, Color3, SpotLight, DirectionalLight, HemisphericLight, MeshBuilder, StandardMaterial }");
  const body=[
   'world.mesh.dispose();world.light.dispose();',
   'const camera=world.camera;camera.detachControl();camera.setTarget(new Vector3(0,'+(combined?'.7':'0')+',0));camera.alpha='+(combined?'-Math.PI/2+.5':'-Math.PI/2')+';camera.beta='+(combined?'Math.PI/3':'.01')+';camera.radius=20;camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=50;',
   'const span='+(combined?'10':'22')+';camera.orthoLeft=-span/2;camera.orthoRight=span/2;const fit=()=>{camera.orthoTop=span/2*engine.getRenderHeight()/Math.max(1,engine.getRenderWidth());camera.orthoBottom=-camera.orthoTop;};fit();scene.onBeforeRenderObservable.add(fit);',
   'scene.ambientColor=Color3.Black();',
   'const material=new StandardMaterial("neutral",scene);material.diffuseColor=new Color3(.7,.7,.7);material.specularColor=Color3.Black();material.emissiveColor=Color3.Black();material.ambientColor=Color3.Black();material.maxSimultaneousLights=4;',
   'const createSpot=(name:string,position:Vector3,target:Vector3,degrees:number,intensity:number)=>{const spot=new SpotLight(name,position,target.subtract(position).normalize(),degrees*Math.PI/180,2,scene);spot.diffuse=Color3.White();spot.specular=Color3.Black();spot.range=10;spot.intensity=intensity;return spot;};',
   ...(combined?[
    'const box=(name:string,width:number,height:number,depth:number,x:number,y:number,z:number)=>{const m=MeshBuilder.CreateBox(name,{width,height,depth},scene);m.position.set(x,y,z);m.material=material;return m;};',
    'box("platform",7,.25,4,0,.125,0);box("left-container",1.5,1.5,1.8,-2,1,0);box("right-container",1.5,1.5,1.8,2,1,0);box("mast",.25,2.5,.25,2.8,1.5,1.3);',
    'const configureLights=()=>{const key=new DirectionalLight("key",new Vector3(0,-1,1),scene);key.diffuse=new Color3(1,.85,.65);key.intensity=.9;key.specular=Color3.Black();const fill=new HemisphericLight("fill",Vector3.Up(),scene);fill.diffuse=new Color3(.55,.7,1);fill.groundColor=new Color3(.15,.19,.3);fill.intensity=.25;fill.specular=Color3.Black();const spot=createSpot("entrance",new Vector3(0,4,-3),Vector3.Zero(),45,.8);return {key,fill,spot};};',
    'const {key,fill,spot}=configureLights();const sources=[key,fill,spot];const apply=(count:number)=>sources.forEach((light,i)=>light.setEnabled(i<count));apply(1);',
    'const lightActions:Record<string,()=>void>={none:()=>apply(0),key:()=>apply(1),fill:()=>apply(2),all:()=>apply(3)};',
    'const project=(v:Vector3)=>Vector3.Project(v,Matrix.Identity(),scene.getTransformMatrix(),camera.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight())).asArray();',
    'const patches=()=>[{id:"entrance",point:project(new Vector3(0,.25,0))},{id:"shadow-side",point:project(new Vector3(2.75,1,0))}];'
   ]:[
    'const floor=MeshBuilder.CreateGround("floor",{width:20,height:12},scene);floor.material=material;',
    'const narrow=createSpot("narrow",new Vector3(-4,4,0),new Vector3(-4,0,0),30,1);const wide=createSpot("wide",new Vector3(4,4,0),new Vector3(4,0,0),75,1);const sources=[narrow,wide];',
    'const aim=(target:Vector3)=>{narrow.direction=target.subtract(narrow.position).normalize();};',
    'const select=(index:number)=>sources.forEach((light,i)=>light.setEnabled(i===index));select(0);',
    'const lightActions:Record<string,()=>void>={narrow:()=>{aim(new Vector3(-4,0,0));select(0);},wide:()=>select(1),tilt:()=>{aim(new Vector3(-2,0,0));select(0);},boundary:()=>{aim(new Vector3(-4,0,0));narrow.range=4;select(0);},soft:()=>{aim(new Vector3(-4,0,0));narrow.range=10;for(const light of sources){light.angle=55*Math.PI/180;light.exponent=1;}select(0);},sharp:()=>{for(const light of sources){light.exponent=8;}select(0);},restore:()=>{aim(new Vector3(-4,0,0));narrow.range=10;narrow.angle=30*Math.PI/180;wide.angle=75*Math.PI/180;for(const light of sources)light.exponent=2;select(0);}};',
    'const project=(v:Vector3)=>Vector3.Project(v,Matrix.Identity(),scene.getTransformMatrix(),camera.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight())).asArray();',
    'const patches=()=>[{id:"axis",point:project(new Vector3(-4,0,0))},{id:"off-axis",point:project(new Vector3(-2.2,0,0))}];'
   ]),
   'const lightAbort=new AbortController();',
   'Object.assign(window,{__qaSpotLight:()=>({sameLights:scene.lights.length===sources.length&&sources.every(light=>scene.lights.includes(light)),lights:sources.map(light=>({name:light.name,enabled:light.isEnabled(),intensity:light.intensity,diffuse:light.diffuse.asArray(),specular:light.specular.asArray(),...(light instanceof SpotLight?{position:light.position.asArray(),direction:light.direction.asArray(),angle:light.angle,exponent:light.exponent,range:light.range}: {})})),view:camera.getViewMatrix(true).asArray(),span,material:{diffuse:material.diffuseColor.asArray(),specular:material.specularColor.asArray(),emissive:material.emissiveColor.asArray(),maxLights:material.maxSimultaneousLights},patches:patches()})});'
  ].join('\n');
  main=substitute(main,'let disposed = false;','let disposed = false;\n'+body);
  main=substitute(main,"  window.removeEventListener('resize', resize);","  lightAbort.abort();\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  for(const [id,action] of Object.entries(lightActions)){const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing light control '+id);button.addEventListener('click',action,{signal:lightAbort.signal});}\n  window.addEventListener('resize', resize);");
  const buttons=combined?[['none','All off'],['key','Key'],['fill','Key and fill'],['all','All three']]:[['narrow','Narrow 30°'],['wide','Wide 75°'],['tilt','Tilt narrow'],['boundary','Range 4'],['soft','55° exponent 1'],['sharp','55° exponent 8'],['restore','Restore']];
  const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Spot light exercise controls">'+buttons.map(([id,label])=>'<button id="qa-'+id+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:600px" id="renderCanvas"');
  return {...base,id:combined?'lighting-combination':'lighting-spot',main,html};
 }
 return [exercise(false),exercise(true)];
}


// Independent material identity/ownership experiments. Each fixture starts from
// the canonical standalone application, not MaterialStudio.
function materialOwnershipVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 function exercise(kind){
  const standard=kind==='standard',wire=kind==='wireframe';
  let main=substitute(base.main,"import { Engine }","import { Engine, Camera, Scene, Color3, Vector3, Matrix, MeshBuilder, StandardMaterial, VertexBuffer }");
  const body=[
   'world.mesh.dispose();',
   'const camera=world.camera;camera.detachControl();camera.setTarget(new Vector3(0,.75,0));camera.alpha=-Math.PI/2;camera.beta=Math.PI/3;camera.radius=12;camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=40;',
   'camera.orthoLeft=-4;camera.orthoRight=4;const fit=()=>{camera.orthoTop=4*engine.getRenderHeight()/Math.max(1,engine.getRenderWidth());camera.orthoBottom=-camera.orthoTop;};fit();scene.onBeforeRenderObservable.add(fit);',
   'world.light.direction=Vector3.Up();world.light.diffuse=Color3.White();world.light.groundColor=Color3.White();world.light.specular=Color3.Black();world.light.intensity=.9;',
   'const centers='+(standard?'[-1.5,1.5]':'[-2,0,2]')+';const boxes=centers.map((x,i)=>{const box=MeshBuilder.CreateBox("container-"+i,{size:1.5},scene);box.position.set(x,.75,0);box.material=world.material;return box;});',
   'const counts=()=>({materials:scene.materials.length,meshes:scene.meshes.length,cameras:scene.cameras.length,lights:scene.lights.length,scenes:engine.scenes.length,loops:engine.activeRenderLoops.length});',
   'const beforeFactory=counts();',
   ...(standard?[
    'function createPanelMaterial(scene:Scene,name:string){const material=new StandardMaterial(name,scene);material.diffuseColor=new Color3(.25,.65,.6);material.specularColor=new Color3(.4,.4,.4);material.specularPower=32;material.emissiveColor=Color3.Black();material.alpha=1;return material;}',
    'const first=createPanelMaterial(scene,"panel-a"),second=createPanelMaterial(scene,"panel-b");boxes[0].material=first;boxes[1].material=second;const materials=[first,second];',
    'const applyPreset=(material:StandardMaterial,color:Color3)=>{material.diffuseColor.copyFrom(color);};',
    'const materialActions:Record<string,()=>void>={change:()=>applyPreset(first,Color3.Red()),restore:()=>applyPreset(first,new Color3(.25,.65,.6)),close:()=>dispose()};'
   ]:[
    'const paint=new StandardMaterial("paint",scene);paint.diffuseColor='+(wire?'new Color3(.8,.85,.9)':'Color3.Blue()')+';paint.specularColor=Color3.Black();paint.emissiveColor=Color3.Black();',
    'const warning=new StandardMaterial("warning",scene);warning.diffuseColor=Color3.Red();warning.specularColor=Color3.Black();warning.emissiveColor=Color3.Black();',
    'boxes[0].material=paint;boxes[1].material=paint;boxes[2].material=warning;const materials=[paint,warning];let independent:StandardMaterial|null=null;',
    'const separate=()=>{if(independent)return;const clone=paint.clone("paint-2");if(!clone)throw new Error("Cannot clone material");independent=clone;materials.push(clone);boxes[1].material=clone;};',
    ...(wire?[
     'const materialActions:Record<string,()=>void>={shared:()=>{paint.wireframe=!paint.wireframe;},separate:()=>{separate();paint.wireframe=false;independent!.wireframe=false;},single:()=>{if(!independent)throw new Error("Separate first");independent.wireframe=!independent.wireframe;},close:()=>dispose()};'
    ]:[
     'const remove=()=>{if(!boxes[1].isDisposed())boxes[1].dispose();};',
     'const release=()=>{if(independent&&scene.materials.includes(independent)&&!scene.meshes.some(mesh=>mesh.material===independent))independent.dispose();};',
     'const materialActions:Record<string,()=>void>={green:()=>{paint.diffuseColor=Color3.Green();},separate,white:()=>{if(!independent)throw new Error("Separate first");independent.diffuseColor=Color3.White();},remove,release,close:()=>dispose()};'
    ])
   ]),
   'const afterFactory=counts();',
   'const initialGeometry=boxes.map(box=>box.geometry);',
   'const initialMaterials=boxes.map(box=>box.material);',
   'const arrays=(box:typeof boxes[number])=>({positions:Array.from(box.getVerticesData(VertexBuffer.PositionKind)??[]),normals:Array.from(box.getVerticesData(VertexBuffer.NormalKind)??[]),indices:Array.from(box.getIndices()??[])});',
   'const materialAbort=new AbortController();let ownEvents=0,sceneDisposals=0,engineDisposals=0;',
   'scene.onDisposeObservable.add(()=>{sceneDisposals++;});engine.onDisposeObservable.add(()=>{engineDisposals++;});',
   'Object.assign(window,{__qaMaterial:()=>({beforeFactory,afterFactory,counts:counts(),view:camera.getViewMatrix(true).asArray(),boxes:boxes.map((box,i)=>({name:box.name,registered:scene.meshes.includes(box),disposed:box.isDisposed(),...(box.isDisposed()?{}:{sameGeometry:box.geometry===initialGeometry[i],sameMaterial:box.material===initialMaterials[i],material:box.material?.name,position:box.position.asArray(),rotation:box.rotation.asArray(),vertices:box.getTotalVertices(),indices:box.getTotalIndices(),arrays:arrays(box)})})),sameFirstTwo:!boxes[1].isDisposed()&&boxes[0].material===boxes[1].material,materials:materials.map(mat=>({name:mat.name,registered:scene.materials.includes(mat),diffuse:mat.diffuseColor.asArray(),specular:mat.specularColor.asArray(),emissive:mat.emissiveColor.asArray(),power:mat.specularPower,alpha:mat.alpha,wireframe:mat.wireframe}))}),__qaMaterialLifecycle:()=>({ownEvents,sceneDisposals,engineDisposals,disposed,loops:engine.activeRenderLoops.length})});'
  ].join('\n');
  main=substitute(main,'let disposed = false;','let disposed = false;\n'+body);
  main=substitute(main,"  window.removeEventListener('resize', resize);","  materialAbort.abort();\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  for(const [id,action] of Object.entries(materialActions)){const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing material control '+id);button.addEventListener('click',()=>{ownEvents++;action();},{signal:materialAbort.signal});}\n  window.addEventListener('resize', resize);");
  const buttons=standard?[['change','Change panel A'],['restore','Restore'],['close','Dispose']]:wire?[['shared','Toggle shared wireframe'],['separate','Separate materials'],['single','Toggle second wireframe'],['close','Dispose']]:[['green','Shared green'],['separate','Clone material'],['white','Clone white'],['remove','Dispose second mesh'],['release','Dispose unused clone'],['close','Dispose']];
  const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Material ownership controls">'+buttons.map(([id,label])=>'<button id="qa-'+id+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:600px" id="renderCanvas"');
  return {...base,id:'materials-'+kind,main,html};
 }
 return ['material','standard','wireframe'].map(exercise);
}


// Independent RGB, diffuse, and emissive exercises with real DOM input and
// fixed-camera rendered pixel evidence. No MaterialStudio dependency.
function materialColorVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 function exercise(kind){
  const color=kind==='color',diffuse=kind==='diffuse';
  let main=substitute(base.main,"import { Engine }","import { Engine, Camera, Color3, Color4, Vector3, Matrix, MeshBuilder, StandardMaterial, DirectionalLight, PointLight }");
  const body=[
   'const materialAbort=new AbortController();let ownEvents=0,sceneDisposals=0,engineDisposals=0;',
   'scene.onDisposeObservable.add(()=>{sceneDisposals++;});engine.onDisposeObservable.add(()=>{engineDisposals++;});',
   'const camera=world.camera;camera.detachControl();camera.setTarget(new Vector3(0,'+(kind==='emissive'?'1.1':'.5')+',0));camera.alpha=-Math.PI/2;camera.beta='+(kind==='emissive'?'Math.PI/3':'Math.PI/2')+';camera.radius=12;camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=40;',
   'const span='+(color?'5':diffuse?'6.5':'6')+';camera.orthoLeft=-span/2;camera.orthoRight=span/2;const fit=()=>{camera.orthoTop=span/2*engine.getRenderHeight()/Math.max(1,engine.getRenderWidth());camera.orthoBottom=-camera.orthoTop;};fit();scene.onBeforeRenderObservable.add(fit);',
   'scene.ambientColor=Color3.Black();',
   'const neutral=(name:string,diffuse:Color3)=>{const m=new StandardMaterial(name,scene);m.diffuseColor=diffuse;m.specularColor=Color3.Black();m.emissiveColor=Color3.Black();m.ambientColor=Color3.Black();return m;};',
   ...(color?[
    'world.mesh.position.set(0,.5,0);const material=world.material;material.diffuseColor=Color3.FromHexString("#408080");material.specularColor=Color3.Black();material.emissiveColor=Color3.Black();material.alpha=.65;',
    'world.light.direction=Vector3.Up();world.light.diffuse=Color3.White();world.light.groundColor=Color3.White();world.light.specular=Color3.Black();',
    'scene.clearColor=new Color4(14/255,23/255,33/255,1);',
    'const bindColor=(id:string,apply:(color:Color3)=>void)=>{const input=document.getElementById(id);if(!(input instanceof HTMLInputElement)||input.type!=="color")throw new Error("Missing color input "+id);input.addEventListener("input",event=>{const target=event.currentTarget;if(!(target instanceof HTMLInputElement))return;ownEvents++;apply(Color3.FromHexString(target.value));},{signal:materialAbort.signal});};',
    'bindColor("qa-diffuse",value=>{material.diffuseColor=value;});bindColor("qa-background",value=>{scene.clearColor=new Color4(value.r,value.g,value.b,1);});',
    'const materialActions:Record<string,()=>void>={close:()=>dispose()};',
    'const describe=()=>({diffuse:material.diffuseColor.asArray(),alpha:material.alpha,background:scene.clearColor.asArray(),sameMaterial:world.mesh.material===material,patches:[]});'
   ]:diffuse?[
    'world.mesh.dispose();world.light.dispose();',
    'const red=neutral("red",Color3.Red()),white=neutral("white",Color3.White());',
    'const left=MeshBuilder.CreateBox("red-cube",{size:1},scene);left.position.set(-1.5,.5,0);left.material=red;const right=MeshBuilder.CreateBox("white-cube",{size:1},scene);right.position.set(1.5,.5,0);right.material=white;',
    'const lamp=new DirectionalLight("lamp",new Vector3(0,-1,1).normalize(),scene);lamp.diffuse=Color3.Red();lamp.specular=Color3.Black();lamp.intensity=1;',
    'const materialActions:Record<string,()=>void>={red:()=>{lamp.diffuse=Color3.Red();},green:()=>{lamp.diffuse=Color3.Green();},white:()=>{lamp.diffuse=Color3.White();},mixed:()=>{for(const m of [red,white])m.diffuseColor.set(1,.2,.1);lamp.diffuse.set(.5,1,.25);lamp.intensity=.8;},half:()=>{lamp.intensity=.4;},reset:()=>{red.diffuseColor=Color3.Red();white.diffuseColor=Color3.White();lamp.diffuse=Color3.Red();lamp.intensity=1;},close:()=>dispose()};',
    'const project=(v:Vector3)=>Vector3.Project(v,Matrix.Identity(),scene.getTransformMatrix(),camera.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight())).asArray();',
    'const describe=()=>({direction:lamp.direction.asArray(),lightColor:lamp.diffuse.asArray(),lightSpecular:lamp.specular.asArray(),intensity:lamp.intensity,sameLight:scene.lights.length===1&&scene.lights[0]===lamp,materials:[red,white].map(m=>({diffuse:m.diffuseColor.asArray(),specular:m.specularColor.asArray(),emissive:m.emissiveColor.asArray()})),patches:[{id:"red",point:project(new Vector3(-1.5,.5,-.5))},{id:"white",point:project(new Vector3(1.5,.5,-.5))}]});'
   ]:[
    'world.mesh.dispose();world.light.dispose();',
    'const bodyMaterial=neutral("body-surface",new Color3(.7,.7,.7)),beaconMaterial=neutral("beacon-surface",Color3.Black());beaconMaterial.emissiveColor=Color3.Red();',
    'const body=MeshBuilder.CreateBox("station",{width:3,height:2,depth:2},scene);body.position.set(0,1,0);body.material=bodyMaterial;',
    'const beacon=MeshBuilder.CreateSphere("beacon",{diameter:.4,segments:24},scene);beacon.position.set(0,2.2,0);beacon.material=beaconMaterial;',
    'let lamp:PointLight|null=null;',
    'const createLamp=()=>{if(lamp)return;lamp=new PointLight("alarm",new Vector3(0,2.5,0),scene);lamp.diffuse=Color3.Red();lamp.specular=Color3.Black();lamp.intensity=1;lamp.range=5;lamp.setEnabled(false);};',
    'const apply=(emissive:boolean,enabled:boolean)=>{if(!lamp)throw new Error("Create the light first");beaconMaterial.emissiveColor=emissive?Color3.Red():Color3.Black();lamp.setEnabled(enabled);};',
    'const materialActions:Record<string,()=>void>={create:createLamp,blackOff:()=>apply(false,false),redOff:()=>apply(true,false),blackOn:()=>apply(false,true),redOn:()=>apply(true,true),close:()=>dispose()};',
    'const project=(v:Vector3)=>Vector3.Project(v,Matrix.Identity(),scene.getTransformMatrix(),camera.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight())).asArray();',
    'const describe=()=>({emissive:beaconMaterial.emissiveColor.asArray(),bodyDiffuse:bodyMaterial.diffuseColor.asArray(),bodyEmissive:bodyMaterial.emissiveColor.asArray(),bodySpecular:bodyMaterial.specularColor.asArray(),distinct:body.material!==beacon.material,lamp:lamp?{registered:scene.lights.includes(lamp),position:lamp.position.asArray(),color:lamp.diffuse.asArray(),specular:lamp.specular.asArray(),range:lamp.range,intensity:lamp.intensity,enabled:lamp.isEnabled()}:null,patches:[{id:"body",point:project(new Vector3(.9,2,-.4))},{id:"beacon",point:project(beacon.position)}]});'
   ]),
   'Object.assign(window,{__qaMaterialColor:()=>({...describe(),view:camera.getViewMatrix(true).asArray(),lights:scene.lights.length,ownEvents}),__qaMaterialColorLifecycle:()=>({ownEvents,sceneDisposals,engineDisposals,disposed,loops:engine.activeRenderLoops.length})});'
  ].join('\n');
  main=substitute(main,'let disposed = false;','let disposed = false;\n'+body);
  main=substitute(main,"  window.removeEventListener('resize', resize);","  materialAbort.abort();\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  for(const [id,action] of Object.entries(materialActions)){const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing material control '+id);button.addEventListener('click',()=>{ownEvents++;action();},{signal:materialAbort.signal});}\n  window.addEventListener('resize', resize);");
  const buttons=color?[['close','Dispose']]:diffuse?[['red','Red light'],['green','Green light'],['white','White light'],['mixed','Mixed RGB'],['half','Half intensity'],['reset','Restore original'],['close','Dispose']]:[['create','Create light'],['blackOff','Black / off'],['redOff','Red / off'],['blackOn','Black / on'],['redOn','Red / on'],['close','Dispose']];
  const inputs=color?'<label>Diffuse <input type="color" id="qa-diffuse" value="#408080"></label><label>Background <input type="color" id="qa-background" value="#0e1721"></label>':'';
  const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Material color exercise controls">'+inputs+buttons.map(([id,label])=>'<button id="qa-'+id+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:600px" id="renderCanvas"');
  return {...base,id:'materials-'+kind,main,html};
 }
 return ['color','diffuse','emissive'].map(exercise);
}


// Independent specular and alpha exercises; compare actual PNGs at a fixed view.
function materialOpticsVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 function exercise(alpha){
  let main=substitute(base.main,"import { Engine }","import { Engine, Camera, UniversalCamera, Vector3, Color3, Color4, MeshBuilder, StandardMaterial, PointLight }");
  const body=[
   'world.mesh.dispose();world.light.dispose();scene.ambientColor=Color3.Black();',
   ...(alpha?[
    'world.camera.detachControl();world.camera.dispose();const camera=new UniversalCamera("camera",Vector3.Zero(),scene);camera.setTarget(new Vector3(0,0,1));scene.activeCamera=camera;camera.minZ=.1;camera.maxZ=30;camera.mode=Camera.ORTHOGRAPHIC_CAMERA;',
    'camera.orthoTop=2;camera.orthoBottom=-2;const fit=()=>{const half=2*engine.getRenderWidth()/Math.max(1,engine.getRenderHeight());camera.orthoLeft=-half;camera.orthoRight=half;};fit();scene.onBeforeRenderObservable.add(fit);',
    'scene.clearColor=new Color4(30/255,30/255,30/255,1);',
    'const make=(name:string,hex:string)=>{const m=new StandardMaterial(name,scene);m.disableLighting=true;m.diffuseColor=Color3.Black();m.emissiveColor=Color3.FromHexString(hex);m.specularColor=Color3.Black();m.backFaceCulling=false;m.useSpecularOverAlpha=false;m.alpha=.5;return m;};',
    'const orange=make("orange","#f06e3c"),blue=make("blue","#286ed2");',
    'const front=MeshBuilder.CreatePlane("orange",{size:2},scene);front.position.set(-.5,0,4);front.material=orange;const back=MeshBuilder.CreatePlane("blue",{size:2},scene);back.position.set(.5,0,6);back.material=blue;',
    'const actions:Record<string,()=>void>={swap:()=>{const z=front.position.z;front.position.z=back.position.z;back.position.z=z;},opaque:()=>{orange.alpha=1;},half:()=>{orange.alpha=.5;blue.alpha=.5;},zero:()=>{orange.alpha=0;blue.alpha=0;},close:()=>dispose()};',
    'const describe=()=>({position:camera.position.asArray(),forward:camera.getForwardRay().direction.asArray(),ortho:[camera.orthoLeft,camera.orthoRight,camera.orthoBottom,camera.orthoTop],background:scene.clearColor.asArray(),planes:[front,back].map(mesh=>({name:mesh.name,position:mesh.position.asArray(),enabled:mesh.isEnabled(),registered:scene.meshes.includes(mesh),group:mesh.renderingGroupId})),materials:[orange,blue].map(m=>({color:m.emissiveColor.asArray(),alpha:m.alpha,unlit:m.disableLighting,specular:m.specularColor.asArray(),specularOverAlpha:m.useSpecularOverAlpha,backFaceCulling:m.backFaceCulling,alphaMode:m.alphaMode}))});'
   ]:[
    'const camera=world.camera;camera.detachControl();camera.setTarget(new Vector3(0,1,0));camera.alpha=-Math.PI/2;camera.beta=Math.PI/3;camera.radius=12;camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=40;',
    'camera.orthoLeft=-4;camera.orthoRight=4;const fit=()=>{camera.orthoTop=4*engine.getRenderHeight()/Math.max(1,engine.getRenderWidth());camera.orthoBottom=-camera.orthoTop;};fit();scene.onBeforeRenderObservable.add(fit);',
    'const make=(name:string,specular:Color3)=>{const m=new StandardMaterial(name,scene);m.diffuseColor=new Color3(.25,.6,.55);m.specularColor=specular;m.specularPower=64;m.emissiveColor=Color3.Black();m.ambientColor=Color3.Black();return m;};',
    'const matte=make("matte",Color3.Black()),shiny=make("shiny",Color3.White());',
    'const a=MeshBuilder.CreateSphere("matte",{diameter:2,segments:24},scene);a.position.set(-1.5,1,0);a.material=matte;const b=MeshBuilder.CreateSphere("shiny",{diameter:2,segments:24},scene);b.position.set(1.5,1,0);b.material=shiny;',
    'const lamp=new PointLight("key",new Vector3(0,4,-4),scene);lamp.diffuse=Color3.White();lamp.specular=Color3.White();lamp.range=15;lamp.intensity=1;',
    'const actions:Record<string,()=>void>={wide:()=>{shiny.specularPower=8;},narrow:()=>{shiny.specularPower=64;},off:()=>{lamp.specular=Color3.Black();},on:()=>{lamp.specular=Color3.White();},materialOff:()=>{shiny.specularColor=Color3.Black();},materialOn:()=>{shiny.specularColor=Color3.White();},rotate:()=>{camera.alpha=-Math.PI/2-.45;},restore:()=>{camera.alpha=-Math.PI/2;},close:()=>dispose()};',
    'const describe=()=>({orbit:[camera.alpha,camera.beta,camera.radius],target:camera.target.asArray(),light:{position:lamp.position.asArray(),diffuse:lamp.diffuse.asArray(),specular:lamp.specular.asArray(),range:lamp.range,intensity:lamp.intensity,enabled:lamp.isEnabled()},materials:[matte,shiny].map(m=>({diffuse:m.diffuseColor.asArray(),specular:m.specularColor.asArray(),power:m.specularPower,emissive:m.emissiveColor.asArray()}))});'
   ]),
   'const opticsAbort=new AbortController();let ownEvents=0,sceneDisposals=0,engineDisposals=0;',
   'scene.onDisposeObservable.add(()=>{sceneDisposals++;});engine.onDisposeObservable.add(()=>{engineDisposals++;});',
   'Object.assign(window,{__qaOptics:()=>({...describe(),view:camera.getViewMatrix(true).asArray(),lights:scene.lights.length,meshes:scene.meshes.length}),__qaOpticsLifecycle:()=>({ownEvents,sceneDisposals,engineDisposals,disposed,loops:engine.activeRenderLoops.length})});'
  ].join('\n');
  main=substitute(main,'let disposed = false;','let disposed = false;\n'+body);
  main=substitute(main,"  window.removeEventListener('resize', resize);","  opticsAbort.abort();\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  for(const [id,action] of Object.entries(actions)){const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing optics control '+id);button.addEventListener('click',()=>{ownEvents++;action();},{signal:opticsAbort.signal});}\n  window.addEventListener('resize', resize);");
  const buttons=alpha?[['swap','Swap depth'],['opaque','Opaque orange'],['half','Half transparent'],['zero','Transparent'],['close','Dispose']]:[['wide','Power 8'],['narrow','Power 64'],['off','Light specular off'],['on','Light specular on'],['materialOff','Material specular off'],['materialOn','Material specular on'],['rotate','Rotate view'],['restore','Original view'],['close','Dispose']];
  const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Material optics controls">'+buttons.map(([id,label])=>'<button id="qa-'+id+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:600px" id="renderCanvas"');
  return {...base,id:alpha?'materials-alpha':'materials-specular',main,html};
 }
 return [exercise(false),exercise(true)];
}


// Independent debugging protocols, using actual engine state and the
// canonical standalone application's render callback and lifetime.
function debuggingVariants(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 function exercise(kind){
  const inventory=kind==='inspect-objects',invisible=kind==='invisible-scene';
  let main=substitute(base.main,"import { Engine }","import { Engine, Camera, Vector3, UniversalCamera, MeshBuilder, Space }");
  const body=[
   'let completed=0,ownEvents=0,sceneDisposals=0,engineDisposals=0;',
   'const debugAbort=new AbortController();',
   'scene.onDisposeObservable.add(()=>{sceneDisposals++;});engine.onDisposeObservable.add(()=>{engineDisposals++;});',
   'const camera=world.camera;',
   ...(inventory?[
    'camera.detachControl();camera.setTarget(Vector3.Zero());camera.alpha=-Math.PI/2;camera.beta=Math.PI/3;camera.radius=8;camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=40;',
    'camera.orthoLeft=-4;camera.orthoRight=4;const fit=()=>{camera.orthoTop=4*engine.getRenderHeight()/Math.max(1,engine.getRenderWidth());camera.orthoBottom=-camera.orthoTop;};fit();scene.onBeforeRenderObservable.add(fit);',
    'world.mesh.position.x=-1.5;const second=MeshBuilder.CreateBox("box-2",{size:1.5},scene);second.position.x=1.5;second.material=world.material;',
    'const independent=world.material.clone("box-2-private");if(!independent)throw new Error("Cannot clone material");independent.useSpecularOverAlpha=false;',
    'const restoreVisibility=()=>{second.isVisible=true;second.visibility=1;second.material=world.material;independent.alpha=world.material.alpha;};',
    'const inventory=()=>scene.meshes.map(mesh=>({name:mesh.name,enabled:mesh.isEnabled(),visible:mesh.isVisible,visibility:mesh.visibility,alpha:mesh.material?.alpha,vertices:mesh.getTotalVertices(),indices:mesh.getTotalIndices(),position:mesh.position.asArray(),material:mesh.material?.name}));',
    'const describe=()=>{const rows=inventory();return {rows,found:scene.getMeshByName("box-2")!==null,sharedMaterial:scene.getMeshByName("box-2")?.material===world.material,materialRegistered:scene.materials.includes(world.material),privateRegistered:scene.materials.includes(independent),totals:[rows.length,rows.reduce((sum,m)=>sum+m.vertices,0),rows.reduce((sum,m)=>sum+m.indices,0)]};};',
    'const log=()=>console.table(inventory());',
    'const actions:Record<string,()=>void>={log,invisible:()=>{restoreVisibility();second.isVisible=false;log();},zeroVisibility:()=>{restoreVisibility();second.visibility=0;log();},zeroAlpha:()=>{restoreVisibility();second.material=independent;independent.alpha=0;log();},restoreVisibility:()=>{restoreVisibility();log();},disable:()=>{second.setEnabled(false);log();},enable:()=>{second.setEnabled(true);log();},remove:()=>{if(!second.isDisposed())second.dispose();log();},close:()=>dispose()};'
   ]:invisible?[
    'const originalAlpha=world.material.alpha,originalSpecularOverAlpha=world.material.useSpecularOverAlpha;',
    'let temporary:UniversalCamera|null=null;',
    'const wrongCamera=()=>{if(temporary)return;camera.detachControl();temporary=new UniversalCamera("away",new Vector3(0,0,-8),scene);temporary.setTarget(new Vector3(0,0,-9));scene.activeCamera=temporary;};',
    'const restoreCamera=()=>{if(!temporary)return;scene.activeCamera=camera;temporary.dispose();temporary=null;camera.attachControl(canvas,true);};',
    'const actions:Record<string,()=>void>={pause:()=>engine.stopRenderLoop(render),resume:()=>{if(!engine.activeRenderLoops.includes(render))engine.runRenderLoop(render);},away:wrongCamera,restoreCamera,transparent:()=>{world.material.alpha=0;world.material.useSpecularOverAlpha=false;},restoreMaterial:()=>{world.material.alpha=originalAlpha;world.material.useSpecularOverAlpha=originalSpecularOverAlpha;},close:()=>dispose()};',
    'const describe=()=>({completed,active:scene.activeCamera?.name,originalInput:camera.inputs.attachedToElement,cameras:scene.cameras.map(c=>({name:c.name,position:c.position.asArray(),forward:c.getForwardRay().direction.asArray()})),meshRegistered:scene.meshes.includes(world.mesh),materialRegistered:scene.materials.includes(world.material),alpha:world.material.alpha,specularOverAlpha:world.material.useSpecularOverAlpha,loops:engine.activeRenderLoops.length,sameCallback:engine.activeRenderLoops.includes(render),view:camera.getViewMatrix(true).asArray()});'
   ]:[
    'world.mesh.dispose();camera.detachControl();camera.setTarget(Vector3.Zero());camera.alpha=-Math.PI/3;camera.beta=Math.PI/3;camera.radius=8;camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=40;',
    'camera.orthoLeft=-3.5;camera.orthoRight=3.5;const fit=()=>{camera.orthoTop=3.5*engine.getRenderHeight()/Math.max(1,engine.getRenderWidth());camera.orthoBottom=-camera.orthoTop;};fit();scene.onBeforeRenderObservable.add(fit);',
    'const door=MeshBuilder.CreateBox("door",{width:2,height:2,depth:.15},scene);door.material=world.material;const hinge=new Vector3(-1,0,0);',
    'const setAngle=(degrees:number)=>{door.rotation.y=degrees*Math.PI/180;door.computeWorldMatrix(true);};',
    'const pivot=(point:Vector3)=>{setAngle(0);door.setPivotPoint(point,Space.LOCAL);door.computeWorldMatrix(true);};',
    'const describe=()=>{door.computeWorldMatrix(true);const box=door.getBoundingInfo().boundingBox;return {angle:door.rotation.y,localPivot:door.getPivotPoint().asArray(),worldPivot:door.getAbsolutePivotPoint().asArray(),hinge:Vector3.TransformCoordinates(hinge,door.getWorldMatrix()).asArray(),freeEdge:Vector3.TransformCoordinates(new Vector3(1,0,0),door.getWorldMatrix()).asArray(),center:box.centerWorld.asArray(),scale:door.scaling.asArray(),dimensions:box.maximum.subtract(box.minimum).asArray(),vertices:door.getTotalVertices(),indices:door.getTotalIndices(),parent:door.parent===null,view:camera.getViewMatrix(true).asArray()};};',
    'const actions:Record<string,()=>void>={wrong:()=>{pivot(Vector3.Zero());setAngle(90);},fix:()=>pivot(hinge),zero:()=>setAngle(0),half:()=>setAngle(45),full:()=>setAngle(90),wrongUnits:()=>{door.rotation.y=90;door.computeWorldMatrix(true);},close:()=>dispose()};'
   ]),
   'Object.assign(window,{__qaDebug:()=>({...describe(),counts:{meshes:scene.meshes.length,materials:scene.materials.length,cameras:scene.cameras.length,lights:scene.lights.length,scenes:engine.scenes.length,loops:engine.activeRenderLoops.length}}),__qaDebugLifecycle:()=>({ownEvents,completed,sceneDisposals,engineDisposals,disposed,loops:engine.activeRenderLoops.length})});'
  ].join('\n');
  main=substitute(main,'let disposed = false;','let disposed = false;\n'+body);
  main=substitute(main,'const render = () => { if (!disposed) scene.render(); };','const render = () => { if (!disposed) {scene.render();completed++;} };');
  main=substitute(main,"  window.removeEventListener('resize', resize);","  debugAbort.abort();\n  window.removeEventListener('resize', resize);");
  main=substitute(main,"  window.addEventListener('resize', resize);","  for(const [id,action] of Object.entries(actions)){const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing debug control '+id);button.addEventListener('click',()=>{ownEvents++;action();},{signal:debugAbort.signal});}\n  window.addEventListener('resize', resize);");
  const buttons=inventory?[['log','Inventory'],['invisible','isVisible false'],['zeroVisibility','visibility 0'],['zeroAlpha','Independent alpha 0'],['restoreVisibility','Restore visibility'],['disable','Disable second'],['enable','Enable second'],['remove','Dispose second'],['close','Dispose']]:invisible?[['pause','Pause'],['resume','Resume'],['away','Camera away'],['restoreCamera','Restore camera'],['transparent','Transparent'],['restoreMaterial','Restore material'],['close','Dispose']]:[['wrong','Wrong pivot, 90°'],['fix','Fix hinge'],['zero','0°'],['half','45°'],['full','90°'],['wrongUnits','Wrong units (90 radians)'],['close','Dispose']];
  const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Debug exercise controls">'+buttons.map(([id,label])=>'<button id="qa-'+id+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:600px" id="renderCanvas"');
  return {...base,id:'debugging-'+kind,main,html};
 }
 return ['inspect-objects','invisible-scene','debug-transforms'].map(exercise);
}

module.exports={firstSceneTitle,variants,substitute,engineSceneVariants,mathematicsVariants,geometryVariants,transformationVariants,cameraProjectionVariants,cameraBoundsVariants,cameraViewVariants,cameraInputVariants,pointLightVariants,surfaceLightVariants,spotLightVariants,materialOwnershipVariants,materialColorVariants,materialOpticsVariants,debuggingVariants};
