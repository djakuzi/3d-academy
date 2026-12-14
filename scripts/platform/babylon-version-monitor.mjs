import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {checkLearningVersions,projectPaths} from '../../apps/academy/scripts/curriculum/learning-versions.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
export const sources=Object.freeze({
 github:'https://api.github.com/repos/BabylonJS/Babylon.js/releases/latest',
 core:'https://registry.npmjs.org/-/package/@babylonjs%2fcore/dist-tags',
 inspector:'https://registry.npmjs.org/-/package/@babylonjs%2finspector/dist-tags',
});
const exact=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
function stable(value){
 if(typeof value!=='string'||!exact.test(value)||value.split('.').some(x=>!Number.isSafeInteger(Number(x))))throw Error('Expected exact stable version');
 return value;
}
export function compareVersions(a,b){
 const left=stable(a).split('.').map(Number),right=stable(b).split('.').map(Number);
 for(let i=0;i<3;i++)if(left[i]!==right[i])return left[i]>right[i]?1:-1;
 return 0;
}
export async function inspectSources(fetcher=fetch){
 const entries=await Promise.all(Object.entries(sources).map(async ([name,url])=>{
  try{
   const response=await fetcher(url,{headers:{Accept:'application/json','User-Agent':'3d-academy-version-monitor'},signal:AbortSignal.timeout(20000),redirect:'error'});
   if(!response.ok)throw Error('HTTP '+response.status);
   const data=await response.json();
   if(name==='github'){
    if(data.draft!==false||data.prerelease!==false||typeof data.tag_name!=='string')throw Error('Not a published stable release');
    const version=stable(data.tag_name.replace(/^v/,''));
    return [name,{url,version,tag:data.tag_name,publishedAt:data.published_at??null}];
   }
   return [name,{url,version:stable(data.latest)}];
  }catch(error){return [name,{url,error:String(error.message??error)}]}
 }));
 return Object.fromEntries(entries);
}
export function classify(pinned,observed){
 stable(pinned);
 const names=Object.keys(sources);
 if(names.some(name=>!observed[name]||observed[name].error))return {status:'source-error',candidate:null};
 let versions;
 try{versions=names.map(name=>stable(observed[name].version))}catch{return {status:'source-error',candidate:null}}
 if(new Set(versions).size!==1)return {status:'sources-disagree',candidate:null};
 const comparison=compareVersions(versions[0],pinned);
 return {status:comparison>0?'update-available':comparison===0?'current':'upstream-behind',candidate:comparison>0?versions[0]:null};
}
export function buildImpact(levels,registries,trackedPaths,projects=projectPaths){
 const modules=[],plannedLevels=[];
 const tracked=new Set(trackedPaths);
 for(const level of levels){
  if(level.status==='planned'){plannedLevels.push(level.id);continue}
  if(level.status!=='available')throw Error('Unexpected level status: '+level.id);
  const registry=registries[level.id];
  if(registry?.level!==level.id||!Array.isArray(registry.modules))throw Error('Missing available registry: '+level.id);
  for(const module of registry.modules){
   const lessons=module.lessons.filter(lesson=>lesson.status==='ready'||lesson.status==='review').map(lesson=>{
    const path='courses/babylon/curriculum/'+level.id+'/'+module.id+'/'+lesson.id+'.mdx';
    if(!tracked.has(path))throw Error('Missing tracked lesson: '+path);
    return {lessonId:lesson.id,status:lesson.status,path};
   });
   modules.push({levelId:level.id,moduleId:module.id,lessons});
  }
 }
 const groups={runtime:'courses/babylon/runtime/',laboratories:'courses/babylon/laboratories/',illustrations:'courses/babylon/assets/illustrations/',examples:'courses/babylon/examples/'};
 const reviewFiles=Object.fromEntries(Object.entries(groups).map(([name,prefix])=>[name,trackedPaths.filter(path=>path.startsWith(prefix)&&!path.endsWith('/AGENTS.md')).sort()]));
 return {classification:'potential-review-scope-not-confirmed-api-breakage',modules,plannedLevels,reviewFiles,lockedProjects:projects.map(path=>({manifest:path+'/package.json',lock:path+'/package-lock.json'})),requiredReview:['Compare release notes and pinned upstream source across the full version range','Review actual API usage, removed and deprecated APIs, migration and peer constraints','Evaluate all listed course materials and generated consumers; narrow scope with evidence','Run isolated manifest/lock candidate, audit, verify, browser, visual and independent content checks','Approve learning version and evidence separately before changing canonical policy']};
}
export async function main(){
 const sha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 if(process.env.GITHUB_SHA&&sha!==process.env.GITHUB_SHA)throw Error('Checkout SHA mismatch');
 const pinned=checkLearningVersions().babylon;
 const read=path=>JSON.parse(readFileSync(root+path,'utf8'));
 const {levels}=read('courses/babylon/curriculum/levels.json');
 const registries=Object.fromEntries(levels.filter(l=>l.status==='available').map(l=>[l.id,read('courses/babylon/curriculum/'+l.id+'/registry.json')]));
 const tracked=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
 const observed=await inspectSources();
 const state=classify(pinned,observed);
 const report={schemaVersion:1,courseId:'babylon',sha,checkedAt:new Date().toISOString(),pinned,...state,sources:observed,automaticUpgrade:false,impact:state.status==='current'?null:buildImpact(levels,registries,tracked)};
 console.log(JSON.stringify(report,null,2));
 if(['source-error','sources-disagree','upstream-behind'].includes(state.status))process.exitCode=1;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main();
