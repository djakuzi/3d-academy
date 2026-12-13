// Append planned curriculum entries, never publish lessons or activate levels.
import {mkdirSync,lstatSync,readFileSync,writeFileSync,renameSync,rmSync,rmdirSync,realpathSync,chmodSync,linkSync} from 'node:fs';
import {join,resolve,dirname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {loadCourseDirectory,repositoryRoot} from '../../courses/load.mjs';
import {loadCurriculum} from '../../packages/learning-core/load.mjs';
import {validateAcademy,lessonSource} from '../../packages/learning-core/core.mjs';

const json=value=>JSON.stringify(value,null,2)+'\n';
const read=path=>readFileSync(path,'utf8');
function stat(path){
 try{return lstatSync(path);}
 catch(error){if(error.code==='ENOENT')return null;throw error;}
}
function directory(path,optional=false){
 const entry=stat(path);
 if(!entry&&optional)return false;
 if(!entry?.isDirectory())throw Error('Expected real directory: '+path);
 return true;
}
function file(path,optional=false){
 const entry=stat(path);
 if(!entry&&optional)return false;
 if(!entry?.isFile())throw Error('Expected regular file: '+path);
 return true;
}
function baseLocation(root){
 if(!(root instanceof URL)||root.protocol!=='file:'||!root.pathname.endsWith('/'))throw Error('Expected explicit repository directory URL');
 const base=realpathSync(fileURLToPath(root)),courses=join(base,'courses');
 directory(courses);file(join(courses,'registry.json'));
 return {base,courses};
}
function text(value,name){
 if(typeof value!=='string'||!value.trim()||/[\r\n\0]/.test(value))throw Error('Missing or invalid --'+name);
 return value.trim();
}
function key(value,name){
 if(typeof value!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)||/[\r\n]/.test(value)||value.length>(name==='prerequisite'?194:64))throw Error('Invalid --'+name);
 return value;
}
function optionsFor(kind,options){
 if(!['module','lesson'].includes(kind))throw Error('Expected module or lesson');
 const allowed=['course','level','module','title',...(kind==='lesson'?['id','outcome','prerequisite']:[])];
 if(!options||Object.keys(options).some(name=>!allowed.includes(name)))throw Error('Unknown curriculum option');
 const result={course:key(options.course,'course'),level:key(options.level,'level'),module:key(options.module,'module'),title:text(options.title,'title')};
 if(kind==='lesson'){
  result.id=key(options.id,'id');
  if(!Array.isArray(options.outcome)||!options.outcome.length)throw Error('At least one --outcome is required');
  result.outcomes=options.outcome.map(value=>text(value,'outcome'));
  if(options.prerequisite!==undefined&&!Array.isArray(options.prerequisite))throw Error('Invalid --prerequisite');
  result.prerequisites=(options.prerequisite??[]).map(value=>key(value,'prerequisite'));
 }
 return result;
}
export function planCurriculum(kind,options,root=repositoryRoot){
 const data=optionsFor(kind,options),{base,courses}=baseLocation(root);
 const courseRoot=join(courses,data.course);
 directory(courseRoot);file(join(courseRoot,'course.json'));
 const descriptor=loadCourseDirectory(root).get(data.course);
 const prefix='courses/'+data.course+'/curriculum';
 if(!descriptor||descriptor.curriculumRoot!==prefix)throw Error('Expected registered canonical curriculum root: '+data.course);
 const curriculum=join(base,prefix);
 directory(curriculum);file(join(curriculum,'levels.json'));
 // Reject symlinked registry paths before the canonical loader reads them.
 const manifest=JSON.parse(read(join(curriculum,'levels.json')));
 if(!Array.isArray(manifest?.levels))throw Error('Invalid level manifest');
 for(const level of manifest.levels){
  const levelDir=join(curriculum,key(level.id,'level'));
  if(directory(levelDir,true))file(join(levelDir,'registry.json'),true);
 }
 const loaded=loadCurriculum(pathToFileURL(curriculum+sep));
 const level=loaded.manifest.levels.find(item=>item.id===data.level);
 if(!level)throw Error('Unknown level: '+data.level);
 if(descriptor.status==='planned'&&level.status!=='planned')throw Error('Planned course has active level');
 const registryPath=prefix+'/'+data.level+'/registry.json',target=join(base,registryPath);
 const before=file(target,true)?read(target):null;
 const registry=before===null?{schemaVersion:1,level:data.level,modules:[]}:JSON.parse(before);
 const module=registry.modules.find(item=>item.id===data.module);
 let entry;
 if(kind==='module'){
  if(module)throw Error('Module already exists: '+data.module);
  if(stat(join(curriculum,data.level,data.module)))throw Error('Module source already exists: '+data.module);
  entry={id:data.module,title:data.title,lessons:[]};
  registry.modules.push(entry);
 }else{
  if(!module)throw Error('Unknown module: '+data.module);
  entry={id:data.level+'-'+data.module+'-'+data.id,level:data.level,module:data.module,title:data.title,status:'planned',outcomes:data.outcomes,prerequisites:data.prerequisites};
  if(loaded.registries.some(r=>r.modules.some(m=>m.lessons.some(l=>l.id===entry.id))))throw Error('Lesson already exists: '+entry.id);
  const moduleDir=join(curriculum,data.level,data.module);
  if(directory(moduleDir,true)&&stat(join(curriculum,lessonSource(entry))))throw Error('Lesson source already exists: '+entry.id);
  module.lessons.push(entry);
 }
 const registries=[...loaded.registries.filter(r=>r.level!==data.level),registry];
 const errors=validateAcademy(loaded.manifest,registries);
 if(errors.length)throw Error(errors.join('\n'));
 return {kind,courseId:data.course,levelId:data.level,entry,registry:{path:registryPath,before,after:json(registry)}};
}
export function scaffoldCurriculum(kind,options,{root=repositoryRoot,apply=false}={}){
 if(typeof apply!=='boolean')throw Error('Invalid apply option');
 if(!apply)return planCurriculum(kind,options,root);
 const {base,courses}=baseLocation(root),lock=join(courses,'.scaffold-course.lock');
 mkdirSync(lock);
 let createdDir=null,committed=false;
 const staged=join(lock,'registry.json');
 try{
  const plan=planCurriculum(kind,options,root);
  const target=join(base,plan.registry.path),parent=dirname(target);
  if(!directory(parent,true)){mkdirSync(parent);createdDir=parent;}
  writeFileSync(staged,plan.registry.after,{flag:'wx'});
  if(plan.registry.before===null){
   // link is exclusive: never replace a file created since planning.
   linkSync(staged,target);
  }else{
   if(!file(target)||read(target)!==plan.registry.before)throw Error('Registry changed during scaffold; retry');
   chmodSync(staged,lstatSync(target).mode&0o777);
   renameSync(staged,target);
  }
  committed=true;
  return plan;
 }finally{
  rmSync(staged,{force:true});
  if(createdDir&&!committed)rmdirSync(createdDir);
  rmdirSync(lock);
 }
}
export function parseCurriculumArgs(args){
 const [kind,...rest]=args;
 if(!['module','lesson'].includes(kind))throw Error('Expected module or lesson');
 const allowed=['course','level','module','title',...(kind==='lesson'?['id','outcome','prerequisite']:[])];
 const options={};let apply=false;
 for(let i=0;i<rest.length;i++){
  const arg=rest[i];
  if(arg==='--apply'){if(apply)throw Error('Duplicate --apply');apply=true;continue;}
  const field=arg.startsWith('--')?arg.slice(2):'';
  const repeated=['outcome','prerequisite'].includes(field);
  if(!allowed.includes(field)||(!repeated&&Object.hasOwn(options,field)))throw Error('Unknown or duplicate argument: '+arg);
  const value=rest[++i];
  if(!value||value.startsWith('--'))throw Error('Missing --'+field);
  if(repeated)(options[field]??=[]).push(value);else options[field]=value;
 }
 return {kind,options,apply};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const args=process.argv.slice(2);
  if(args.length===1&&args[0]==='--help'){
   console.log('node scripts/platform/scaffold-curriculum.mjs module|lesson --course <id> --level <id> --module <id> --title <title> [--id <lesson-suffix> --outcome <text> ... --prerequisite <lesson-id> ...] [--apply]\nDefault: dry run. Lessons stay planned; no MDX is generated.');
  }else{
   const {kind,options,apply}=parseCurriculumArgs(args);
   console.log(json({applied:apply,plan:scaffoldCurriculum(kind,options,{apply})}));
  }
 }catch(error){console.error(error.message);process.exitCode=1;}
}
