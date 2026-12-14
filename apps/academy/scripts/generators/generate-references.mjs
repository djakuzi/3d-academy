import {mkdirSync,readFileSync,writeFileSync,rmSync,realpathSync,existsSync} from 'node:fs';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve,relative,isAbsolute,sep,dirname,basename} from 'node:path';

const examplesRoot = new URL('../../../../courses/babylon/examples/', import.meta.url);
const outputRoot = new URL('../../src/generated/reference/', import.meta.url);
export const referenceFiles = [
  ['first-scene/src/world.ts', 'first-scene/world.ts'],
  ['lunar-outpost/src/outpostModel.ts', 'lunar-outpost/outpostModel.ts'],
  ['lunar-outpost/src/outpostWorld.ts', 'lunar-outpost/outpostWorld.ts'],
];

export function generateReferences({root=examplesRoot,output=outputRoot}={}) {
  const sourceRoot=realpathSync(fileURLToPath(root));
  function resolveExisting(path){
    if(existsSync(path))return realpathSync(path);
    return resolve(resolveExisting(dirname(path)),basename(path));
  }
  const destinationRoot=resolveExisting(resolve(fileURLToPath(output)));
  const inside=(parent,child)=>{
    const rel=relative(parent,child);
    return rel===''||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep));
  };
  if(inside(sourceRoot,destinationRoot)||inside(destinationRoot,sourceRoot))
    throw Error('Generated reference output overlaps canonical examples');
  // Read every input first; failed validation must preserve the previous output.
  const files=referenceFiles.map(([source,target])=>[target,readFileSync(new URL(source,root))]);
  rmSync(output,{recursive:true,force:true});
  for(const [target,bytes] of files){
    const destination=new URL(target,output);
    mkdirSync(new URL('./',destination),{recursive:true});
    writeFileSync(destination,bytes);
  }
  return referenceFiles.length;
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  console.log('Generated '+generateReferences()+' reference scene files.');
}
