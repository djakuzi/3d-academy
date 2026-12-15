// Independent reconstruction, built from primitive meshes and a single editable configuration.
// Reference-image review and the 14-item educational lab gate remain separate evidence.
const assert=require('node:assert/strict');
const {substitute}=require('./getting-started-fixtures.cjs');

function relayReproduceVariant(data){
 const base=data.cases.find(c=>c.id==='dev-baseline');assert.ok(base);
 const config=[
  'export const config={',
  ' geometry:{deckWidth:4.2,deckHeight:.4,deckDepth:4,bodyWidth:2.4,bodyHeight:2,bodyDepth:2.4,roofSide:2.8,roofHeight:.3,roofOffset:.15,mastX:2,mastHeight:2,mastDiameter:.6,beaconDiameter:.4,doorWidth:.7,doorHeight:1.35,doorDepth:.12,panelSize:.42,panelDepth:.08,panelX:.8,panelY:1.75,facadeOffset:.03},',
  ' camera:{alpha:-115,beta:76,radius:14,target:[0,1.4,0] as [number,number,number],fov:.8,minZ:.1,maxZ:60},',
  ' appearance:{key:.25,fill:.9,azimuth:35,body:"#987654",beacon:false,deck:"#526476",roof:"#c6cdd3",door:"#293b50",panel:"#68b9bc",mast:"#e0b85a",beaconColor:"#e46042"}',
  '};',
  'export const geometryFix={deckWidth:6,roofOffset:0,mastHeight:2.5};',
  'export const cameraFix={alpha:-65,beta:56,radius:12.5};',
  'export const appearanceFix={key:.9,fill:.4,azimuth:-40,body:"#527f96",beacon:true};'
 ].join('\n');
 const world=[
  "import { ArcRotateCamera, Camera, Color3, Color4, DirectionalLight, HemisphericLight, MeshBuilder, Scene, StandardMaterial, Vector3, type Engine } from '@babylonjs/core';",
  "import { config } from './config';",
  'export function createWorld(engine:Engine,canvas:HTMLCanvasElement){',
  ' const scene=new Scene(engine);try{',
  ' scene.clearColor=new Color4(.055,.09,.13,1);const g=config.geometry,c=config.camera,a=config.appearance;',
  ' const deck=MeshBuilder.CreateBox("deck",{width:g.deckWidth,height:g.deckHeight,depth:g.deckDepth},scene);',
  ' const body=MeshBuilder.CreateBox("body",{width:g.bodyWidth,height:g.bodyHeight,depth:g.bodyDepth},scene);',
  ' const roof=MeshBuilder.CreateBox("roof",{width:g.roofSide,height:g.roofHeight,depth:g.roofSide},scene);',
  ' const mast=MeshBuilder.CreateCylinder("mast",{height:g.mastHeight,diameter:g.mastDiameter,tessellation:16},scene);',
  ' const beacon=MeshBuilder.CreateSphere("beacon",{diameter:g.beaconDiameter,segments:16},scene);',
  ' const door=MeshBuilder.CreateBox("door",{width:g.doorWidth,height:g.doorHeight,depth:g.doorDepth},scene);',
  ' const panelLeft=MeshBuilder.CreateBox("panel-left",{width:g.panelSize,height:g.panelSize,depth:g.panelDepth},scene),panelRight=MeshBuilder.CreateBox("panel-right",{width:g.panelSize,height:g.panelSize,depth:g.panelDepth},scene);',
  ' const objects={deck,body,roof,mast,beacon,door,panelLeft,panelRight};',
  ' const make=(name:string,hex:string)=>{const m=new StandardMaterial(name,scene);m.diffuseColor=Color3.FromHexString(hex);m.specularColor=Color3.Black();return m;};',
  ' const materials={deck:make("deck-surface",a.deck),body:make("body-surface",a.body),roof:make("roof-surface",a.roof),mast:make("mast-surface",a.mast),beacon:make("beacon-surface",a.beaconColor),door:make("door-surface",a.door),panel:make("panel-surface",a.panel)};',
  ' deck.material=materials.deck;body.material=materials.body;roof.material=materials.roof;mast.material=materials.mast;beacon.material=materials.beacon;door.material=materials.door;panelLeft.material=materials.panel;panelRight.material=materials.panel;',
  ' const initialWidth=g.deckWidth,initialHeight=g.mastHeight;',
  ' const applyGeometry=()=>{deck.scaling.x=g.deckWidth/initialWidth;deck.position.y=g.deckHeight/2;body.position.y=g.deckHeight+g.bodyHeight/2;roof.position.y=g.deckHeight+g.bodyHeight+g.roofHeight/2+g.roofOffset;mast.scaling.y=g.mastHeight/initialHeight;mast.position.set(g.mastX,g.deckHeight+g.mastHeight/2,0);beacon.position.set(g.mastX,g.deckHeight+g.mastHeight+g.beaconDiameter/2,0);const front=-g.bodyDepth/2-g.facadeOffset;door.position.set(0,g.deckHeight+g.doorHeight/2,front);panelLeft.position.set(-g.panelX,g.panelY,front);panelRight.position.set(g.panelX,g.panelY,front);};',
  ' const camera=new ArcRotateCamera("camera",0,1,c.radius,Vector3.Zero(),scene);camera.lowerRadiusLimit=7;camera.upperRadiusLimit=25;camera.lowerBetaLimit=.1;camera.upperBetaLimit=Math.PI/2;camera.attachControl(canvas,true);',
  ' const radians=(degrees:number)=>degrees*Math.PI/180;',
  ' const applyCamera=()=>{camera.inertialAlphaOffset=0;camera.inertialBetaOffset=0;camera.inertialRadiusOffset=0;camera.inertialPanningX=0;camera.inertialPanningY=0;camera.mode=Camera.PERSPECTIVE_CAMERA;camera.fovMode=Camera.FOVMODE_VERTICAL_FIXED;camera.fov=c.fov;camera.minZ=c.minZ;camera.maxZ=c.maxZ;camera.setTarget(Vector3.FromArray(c.target));camera.alpha=radians(c.alpha);camera.beta=radians(c.beta);camera.radius=c.radius;};',
  ' const key=new DirectionalLight("key",Vector3.Down(),scene);const fill=new HemisphericLight("fill",Vector3.Up(),scene);fill.diffuse=new Color3(.85,.92,1);',
  ' const applyAppearance=()=>{key.direction.set(Math.sin(radians(a.azimuth)),-1,Math.cos(radians(a.azimuth))).normalize();key.intensity=a.key;fill.intensity=a.fill;materials.body.diffuseColor=Color3.FromHexString(a.body);materials.beacon.emissiveColor=a.beacon?Color3.FromHexString(a.beaconColor):Color3.Black();};',
  ' applyGeometry();applyCamera();applyAppearance();return {scene,objects,materials,camera,key,fill,applyGeometry,applyCamera,applyAppearance};',
  ' }catch(error){scene.dispose();throw error;}',
  '}'
 ].join('\n');
 let main=substitute(base.main,"import { createWorld } from './world';","import { createWorld } from './world';\nimport { config, geometryFix, cameraFix, appearanceFix } from './config';");
 main=substitute(main,'let disposed = false;',[
  'let disposed = false;',
  'const controls=new AbortController();let completed=0,ownEvents=0,resizeCalls=0,sceneDisposals=0,engineDisposals=0;',
  'scene.onDisposeObservable.add(()=>{sceneDisposals++;});engine.onDisposeObservable.add(()=>{engineDisposals++;});',
  'const {objects,materials,camera,key,fill}=world;const meshes=Object.values(objects),geometries=meshes.map(m=>m.geometry),surfaces=meshes.map(m=>m.material);const lights=[key,fill];',
  'const lifecycle=()=>({completed,ownEvents,resizeCalls,sceneDisposals,engineDisposals,disposed,loops:engine.activeRenderLoops.length});',
  'const bounds=(mesh:typeof objects.deck)=>{mesh.computeWorldMatrix(true);const box=mesh.getBoundingInfo().boundingBox;return {name:mesh.name,min:box.minimumWorld.asArray(),max:box.maximumWorld.asArray(),position:mesh.getAbsolutePosition().asArray(),vertices:mesh.getTotalVertices(),indices:mesh.getTotalIndices(),material:mesh.material?.name};};',
  'const describe=()=>({config:structuredClone(config),meshes:meshes.map(bounds),materials:Object.values(materials).map(m=>({name:m.name,diffuse:m.diffuseColor.asArray(),emissive:m.emissiveColor.asArray(),specular:m.specularColor.asArray()})),camera:{orbit:[camera.alpha,camera.beta,camera.radius],target:camera.target.asArray(),fov:camera.fov,view:camera.getViewMatrix().asArray(),projection:camera.getProjectionMatrix().asArray()},lights:{key:key.intensity,fill:fill.intensity,direction:key.direction.asArray(),same:scene.lights.length===2&&lights.every(l=>scene.lights.includes(l))},identities:meshes.every((m,i)=>scene.meshes.includes(m)&&m.geometry===geometries[i]&&m.material===surfaces[i]),panelShared:objects.panelLeft.material===objects.panelRight.material,sceneCount:engine.scenes.length,meshCount:scene.meshes.length,materialCount:scene.materials.length,buffer:[engine.getRenderWidth(),engine.getRenderHeight()],css:[canvas.clientWidth,canvas.clientHeight],...lifecycle()});',
  'const actions:Record<string,()=>void>={geometry:()=>{Object.assign(config.geometry,geometryFix);world.applyGeometry();},camera:()=>{Object.assign(config.camera,cameraFix);world.applyCamera();},appearance:()=>{Object.assign(config.appearance,appearanceFix);world.applyAppearance();},tall:()=>{config.geometry.mastHeight=3;world.applyGeometry();},short:()=>{config.geometry.mastHeight=2.5;world.applyGeometry();},badGap:()=>{config.geometry.mastX=1.7;world.applyGeometry();},goodGap:()=>{config.geometry.mastX=2;world.applyGeometry();},alternate:()=>{Object.assign(config.camera,{alpha:-100,beta:35,radius:13});world.applyCamera();},overview:()=>{Object.assign(config.camera,cameraFix);world.applyCamera();},close:()=>dispose()};',
  'Object.assign(window,{__qaReproduce:describe,__qaReproduceLife:lifecycle});'
 ].join('\n'));
 main=substitute(main,'const render = () => { if (!disposed) scene.render(); };','const render = () => { if (!disposed) {scene.render();completed++;} };');
 main=substitute(main,'const resize = () => { if (!disposed) engine.resize(); };','const resize = () => { if (!disposed) {engine.resize();resizeCalls++;} };');
 main=substitute(main,"  window.removeEventListener('resize', resize);","  controls.abort();\n  window.removeEventListener('resize', resize);");
 main=substitute(main,"  window.addEventListener('resize', resize);","  for(const [id,action] of Object.entries(actions)){const button=document.getElementById('qa-'+id);if(!button)throw new Error('Missing reproduction control '+id);button.addEventListener('click',()=>{ownEvents++;action();},{signal:controls.signal});}\n  window.addEventListener('resize', resize);");
 const buttons=[['geometry','1 Geometry'],['camera','2 Camera'],['appearance','3 Appearance'],['tall','Mast 3'],['short','Mast 2.5'],['badGap','Mast X 1.7'],['goodGap','Restore mast X'],['alternate','Alternate view'],['overview','Overview'],['close','Dispose']];
 const html=substitute(base.html,'<canvas id="renderCanvas"','<div aria-label="Independent reconstruction controls">'+buttons.map(([id,label])=>'<button id="qa-'+id+'">'+label+'</button>').join('')+'</div>\n<canvas style="height:calc(100vh - 32px)" id="renderCanvas"');
 return {...base,id:'practice-relay-reproduce',main,world,html,production:true,cleanInstall:true,extraSources:{'config.ts':config}};
}
module.exports={relayReproduceVariant};
