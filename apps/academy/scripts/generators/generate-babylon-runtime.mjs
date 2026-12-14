// Explicit build projection. Babylon dependencies resolve from Academy's locked install.
// Canonical source lives outside the application; generated files are never committed.
import {mkdirSync,readFileSync,writeFileSync,rmSync,readdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const runtimeRoot=new URL('../../../../courses/babylon/runtime/',import.meta.url);
const sharedRoot=new URL('../../../../packages/laboratory-core/',import.meta.url);
const outputRoot=new URL('../../src/generated/babylon-runtime/',import.meta.url);
const imports=['renderGate','cleanupScope'];
export const sceneFiles=Object.freeze([
  "cameras/cameraScene.ts",
  "cameras/navigationScene.ts",
  "debugging/debugScene.ts",
  "engine-scene/frameScene.ts",
  "first-scene/scene.ts",
  "geometry/geometryScene.ts",
  "lighting/lightScene.ts",
  "materials/materialScene.ts",
  "mathematics/vectorScene.ts",
  "practice/practiceScene.ts",
  "transform/scene.ts",
  "transform/spaceScene.ts"
]);
export const demonstrationFiles=Object.freeze([
  "cameras/CameraSimulator.tsx",
  "cameras/NavigationLab.tsx",
  "debugging/BrokenScene.tsx",
  "debugging/MetricsLab.tsx",
  "engine-scene/FrameLoopLab.tsx",
  "engine-scene/LifecycleLab.tsx",
  "engine-scene/ResizeLab.tsx",
  "final-project/OutpostLab.tsx",
  "final-project/ProjectRubric.tsx",
  "first-scene/FirstSceneLab.tsx",
  "geometry/GeometryExplorer.tsx",
  "geometry/IndexLab.tsx",
  "introduction/FrameExplorer.tsx",
  "introduction/RasterLab.tsx",
  "lighting/LightStudio.tsx",
  "materials/AlphaLab.tsx",
  "materials/MaterialStudio.tsx",
  "mathematics/AngleLab.tsx",
  "mathematics/HandednessLab.tsx",
  "mathematics/VectorLab.tsx",
  "practice/RelayWorkshop.tsx",
  "transform/CompositionLab.tsx",
  "transform/SpacePivotLab.tsx",
  "transform/TransformLab.tsx"
]);
export const illustrationFiles=Object.freeze(['IsometricPrimitives.tsx','OutpostPreview.tsx','WorldSpacePreview.tsx','isometricModel.ts']);
const inside=(parent,child)=>{
 const r=relative(parent,child);
 return r===''||(!isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+sep));
};
export function projectBabylonCanvas(source){
 for(const name of imports){
  const from="'../../../packages/laboratory-core/"+name+"'";
  if(source.split(from).length!==2)throw Error('Expected one canonical shared import: '+name);
  source=source.replace(from,"'./shared/"+name+"'");
 }
 return source;
}
export function projectBabylonScene(source){
 const contract="'../../sceneContract'";
 if(source.split(contract).length!==2)throw Error('Expected one canonical scene contract import');
 return source.replaceAll("'../../../laboratories/","'../../../labs/")
  .replaceAll("'../../../examples/first-scene/src/world'","'../../../reference/first-scene/world'");
}
export function projectBabylonDemonstration(source){
 const identity="'../../LabIdentity'";
 if(source.split(identity).length!==2)throw Error('Expected one canonical lab identity import');
 return source.replaceAll("'../../../laboratories/","'../../../labs/")
  .replaceAll("'../../../examples/lunar-outpost/src/","'../../../reference/lunar-outpost/");
}
function assertInventory(dir,expected,label){
 const actual=readdirSync(dir,{recursive:true,withFileTypes:true}).filter(entry=>entry.isFile()).map(entry=>relative(fileURLToPath(dir),resolve(entry.parentPath,entry.name)).split(sep).join('/')).sort();
 if(JSON.stringify(actual)!==JSON.stringify([...expected].sort()))throw Error('Unexpected canonical '+label+' inventory');
}
export function generateBabylonRuntime({runtime=runtimeRoot,shared=sharedRoot,output=outputRoot}={}){
 const destination=resolve(fileURLToPath(output));
 for(const source of [new URL('../',runtime),shared]){
  const dir=resolve(fileURLToPath(source));
  if(inside(dir,destination)||inside(destination,dir))throw Error('Generated runtime overlaps canonical sources');
 }
 const scenes=new URL('scenes/',runtime);
 const demonstrations=new URL('demonstrations/',runtime);
 const illustrations=new URL('../assets/illustrations/',runtime);
 assertInventory(scenes,sceneFiles,'scene');
 assertInventory(demonstrations,demonstrationFiles,'demonstration');
 assertInventory(illustrations,illustrationFiles,'illustration');
 const identity=readFileSync(new URL('LabIdentity.tsx',runtime),'utf8');
 const versionImport="'../learning-versions.json'";
 if(identity.split(versionImport).length!==2)throw Error('Expected canonical version policy import');
 const versionPolicy=readFileSync(new URL('../learning-versions.json',runtime));
 // Read and validate all inputs before replacing old generated files.
 const files=[
  ['SceneCanvas.tsx',projectBabylonCanvas(readFileSync(new URL('SceneCanvas.tsx',runtime),'utf8'))],
  ['sceneContract.ts',readFileSync(new URL('sceneContract.ts',runtime))],
  ...imports.map(name=>['shared/'+name+'.ts',readFileSync(new URL(name+'.ts',shared))]),
  ...sceneFiles.map(name=>['scenes/'+name,projectBabylonScene(readFileSync(new URL(name,scenes),'utf8'))]),
  ['LabIdentity.tsx',identity.replace(versionImport,"'./learning-versions.json'")],
  ['learning-versions.json',versionPolicy],
  ...demonstrationFiles.map(name=>['demonstrations/'+name,projectBabylonDemonstration(readFileSync(new URL(name,demonstrations),'utf8'))]),
  ...illustrationFiles.map(name=>['illustrations/'+name,readFileSync(new URL(name,illustrations))]),
 ];
 rmSync(output,{recursive:true,force:true});
 for(const [path,content] of files){
  const target=new URL(path,output);
  mkdirSync(new URL('./',target),{recursive:true});
  writeFileSync(target,content);
 }
 return files.map(([path])=>path);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 console.log('Generated '+generateBabylonRuntime().length+' Babylon runtime files.');
}
