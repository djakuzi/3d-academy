import {mkdirSync,copyFileSync,readdirSync,rmSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const labsRoot=new URL('../../../../courses/babylon/laboratories/',import.meta.url);
const outputRoot=new URL('../../src/generated/labs/',import.meta.url);

// Only canonical TypeScript models are copied, not documentation or arbitrary assets.
export function listModels(root=labsRoot){
 const files=[];
 for(const area of readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name))){
  for(const entry of readdirSync(new URL(area.name+'/',root),{withFileTypes:true}).filter(e=>e.isFile()&&e.name.endsWith('.ts')).sort((a,b)=>a.name.localeCompare(b.name))){
   files.push(area.name+'/'+entry.name);
  }
 }
 return files;
}
export function generateLabModels({root=labsRoot,output=outputRoot}={}){
 const files=listModels(root);
 if(!files.length)throw Error('No canonical lab models');
 if(output.href===root.href||root.href.startsWith(output.href))throw Error('Generated output overlaps canonical models');
 rmSync(output,{recursive:true,force:true});
 for(const path of files){
  const destination=new URL(path,output);
  mkdirSync(new URL('./',destination),{recursive:true});
  copyFileSync(new URL(path,root),destination);
 }
 return files;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 console.log('Generated '+generateLabModels().length+' lab models.');
}
