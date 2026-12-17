// Controlled presentation exercise on the independent modular relay station.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {substitute}=require('./getting-started-fixtures.cjs');
const {relayArchitectureVariant}=require('./relay-architecture-fixture.cjs');

async function relayCameraLightVariant(data){
 const base=await relayArchitectureVariant(data);
 const lesson=await fs.readFile(path.resolve(__dirname,'../../../courses/babylon/curriculum/beginner/practice/beginner-practice-camera-light-practice.mdx'),'utf8');
 const examples=[...lesson.matchAll(/\x60\x60\x60ts\n([\s\S]*?)\n\x60\x60\x60/g)].filter(m=>m[1].includes('camera.setTarget(new Vector3(0, 1.2, 0));')&&m[1].includes('fill.intensity = 0.35;'));assert.equal(examples.length,1,'Expected one camera/light setup example');const example=examples[0];
 let main=substitute(base.main,"import { Engine }","import { Engine, Camera, Vector3, Matrix, type ArcRotateCamera, type DirectionalLight, type HemisphericLight }");
 main=substitute(main,"import { createWorld } from './world';","import { createWorld } from './world';\nimport { applyLesson } from './presentation-example';");
 const source=[
  "import { Camera, Vector3, type ArcRotateCamera, type DirectionalLight, type HemisphericLight } from '@babylonjs/core';",
  'export function applyLesson(camera:ArcRotateCamera,key:DirectionalLight,fill:HemisphericLight){',
  example[1],
  '}'
 ].join('\n');
 const originalActions='const actions:Record<string,()=>void>={tall:()=>objects.setBodyHeight(2.5),reset:()=>objects.setBodyHeight(2),facade:()=>{camera.alpha=-Math.PI/2;camera.beta=Math.PI/2;},overview:()=>{camera.alpha=-Math.PI*.37;camera.beta=Math.PI*.32;},close:()=>dispose()};';
 main=substitute(main,originalActions,[
  'const {key,fill}=world;const originalLights=[key,fill];',
  'const radians=(degrees:number)=>degrees*Math.PI/180;',
  'const settle=()=>{camera.inertialAlphaOffset=0;camera.inertialBetaOffset=0;camera.inertialRadiusOffset=0;camera.inertialPanningX=0;camera.inertialPanningY=0;};',
  'const setView=(alpha:number,beta:number,radius:number)=>{settle();camera.mode=Camera.PERSPECTIVE_CAMERA;camera.fovMode=Camera.FOVMODE_VERTICAL_FIXED;camera.fov=.8;camera.setTarget(new Vector3(0,1.4,0));camera.alpha=radians(alpha);camera.beta=radians(beta);camera.radius=radius;};',
  'const setLight=(k:number,f:number)=>{key.setEnabled(true);fill.setEnabled(true);key.direction.set(.4,-1,.6).normalize();key.intensity=k;fill.intensity=f;};',
  'const overview=()=>setView(-67,58,12.5);const both=()=>setLight(.85,.5);',
  'overview();both();',
  'const actions:Record<string,()=>void>={overview,portrait:()=>setView(-67,58,20),facade:()=>setView(-90,90,12),above:()=>setView(-65,32,13),off:()=>setLight(0,0),key:()=>setLight(.85,0),fill:()=>setLight(0,.5),both,lesson:()=>{settle();applyLesson(camera,key,fill);},close:()=>dispose()};',
  'const project=(point:Vector3)=>Vector3.Project(point,Matrix.Identity(),scene.getTransformMatrix(),camera.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight())).asArray();',
  'const projected=()=>meshes.map(mesh=>{mesh.computeWorldMatrix(true);return {name:mesh.name,corners:mesh.getBoundingInfo().boundingBox.vectorsWorld.map(project)};});',
  'const snapshotMaterials=()=>Object.values(materials).map(m=>({name:m.name,diffuse:m.diffuseColor.asArray(),specular:m.specularColor.asArray(),emissive:m.emissiveColor.asArray(),ambient:m.ambientColor.asArray(),alpha:m.alpha,disableLighting:m.disableLighting,wireframe:m.wireframe,backFaceCulling:m.backFaceCulling}));',
  'const describePresentation=()=>({architecture:describe(),camera:{alpha:camera.alpha,beta:camera.beta,radius:camera.radius,target:camera.target.asArray(),fov:camera.fov,fovMode:camera.fovMode,mode:camera.mode,vertical:camera.fovMode===Camera.FOVMODE_VERTICAL_FIXED,perspective:camera.mode===Camera.PERSPECTIVE_CAMERA,view:camera.getViewMatrix().asArray(),projection:camera.getProjectionMatrix().asArray()},lights:{key:{name:key.name,intensity:key.intensity,direction:key.direction.asArray(),diffuse:key.diffuse.asArray(),enabled:key.isEnabled()},fill:{name:fill.name,intensity:fill.intensity,direction:fill.direction.asArray(),diffuse:fill.diffuse.asArray(),ground:fill.groundColor.asArray(),enabled:fill.isEnabled()},sameReferences:scene.lights.length===2&&originalLights.every(l=>scene.lights.includes(l))},materials:snapshotMaterials(),projected:projected(),patches:{facade:project(new Vector3(0,2.06,-1.2)),side:project(new Vector3(1.2,1.3,0))}});',
  'Object.assign(window,{__qaPresentation:describePresentation});'
 ].join('\n'));
 const buttons=[['overview','Overview'],['portrait','Portrait fit'],['facade','Facade'],['above','Above'],['off','Lights 0'],['key','Key only'],['fill','Fill only'],['both','Both lights'],['lesson','Lesson example'],['close','Dispose']];
 const html=substitute(base.html,'<div aria-label="Independent architecture controls"><button id="qa-tall">Body 2.5</button><button id="qa-reset">Body 2</button><button id="qa-facade">Facade</button><button id="qa-overview">Overview</button><button id="qa-close">Dispose</button></div>','<div aria-label="Independent camera and light controls">'+buttons.map(([id,label])=>'<button id="qa-'+id+'">'+label+'</button>').join('')+'</div>');
 return {...base,id:'practice-relay-camera-light',main,html,production:false,extraSources:{...base.extraSources,'presentation-example.ts':source}};
}
module.exports={relayCameraLightVariant};
