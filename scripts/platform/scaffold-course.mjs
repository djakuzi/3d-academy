// Planned-course scaffold. No renderer registration, generated files or dependencies.
import {mkdirSync,lstatSync,readFileSync,writeFileSync,renameSync,rmSync,rmdirSync,realpathSync,chmodSync} from 'node:fs';
import {join,resolve,dirname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createCourseDirectory} from '../../courses/course-core.mjs';
import {loadCourseDirectory,repositoryRoot} from '../../courses/load.mjs';
import {validateAcademy} from '../../packages/learning-core/core.mjs';
import {loadCurriculum} from '../../packages/learning-core/load.mjs';

const fields=['id','title','description','technology','language','version'];
const levelIds=['beginner','junior','middle','senior','expert','boss'];
const json=value=>JSON.stringify(value,null,2)+'\n';
const read=path=>readFileSync(path,'utf8');
function stat(path){
 try{return lstatSync(path);}
 catch(error){if(error.code==='ENOENT')return null;throw error;}
}
function inputs(options){
 if(!options||Object.keys(options).some(key=>!fields.includes(key)))throw Error('Unknown course option');
 const result={};
 for(const field of fields){
  const value=options[field];
  if(typeof value!=='string'||!value.trim()||/[\r\n\0]/.test(value))throw Error('Missing or invalid --'+field);
  result[field]=value.trim();
 }
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(result.id)||result.id.length>64)throw Error('Invalid course ID');
 return result;
}
function location(root){
 if(!(root instanceof URL)||root.protocol!=='file:'||!root.pathname.endsWith('/'))throw Error('Expected explicit repository directory URL');
 const base=realpathSync(fileURLToPath(root));
 const courses=join(base,'courses'),registry=join(courses,'registry.json');
 if(!stat(courses)?.isDirectory()||!stat(registry)?.isFile())throw Error('Expected real courses directory and registry file');
 return {courses,registry};
}
export function planCourse(options,root=repositoryRoot){
 const data=inputs(options),{courses,registry}=location(root);
 const before=read(registry),existing=JSON.parse(before);
 const directory=loadCourseDirectory(root);
 if(directory.has(data.id)||stat(join(courses,data.id)))throw Error('Course already exists: '+data.id);
 const prefix='courses/'+data.id;
 const descriptor={
  schemaVersion:1,id:data.id,title:data.title,description:data.description,locale:'ru',status:'planned',
  curriculumRoot:prefix+'/curriculum',
  technology:{name:data.technology,language:data.language,versionPolicy:{path:prefix+'/learning-versions.json',key:'version'}},
  standaloneLabs:[],
 };
 const next={...existing,courses:[...existing.courses,data.id]};
 createCourseDirectory(next,[...directory.values(),descriptor]);
 const manifest={schemaVersion:1,levels:levelIds.map(id=>({
  id,title:id[0].toUpperCase()+id.slice(1),description:'Программа уровня требует разработки.',status:'planned',
 }))};
 const registries=levelIds.map(level=>({schemaVersion:1,level,modules:[]}));
 const errors=validateAcademy(manifest,registries);
 if(errors.length)throw Error(errors.join('\n'));
 const files=[
  {path:prefix+'/course.json',content:json(descriptor)},
  {path:prefix+'/learning-versions.json',content:json({version:data.version,history:[]})},
  {path:prefix+'/AGENTS.md',content:'# AGENTS — '+data.id+'\n\nКурс запланирован. Канонические материалы принадлежат этому каталогу. Соблюдать корневой AGENTS.md. Не подключать рендерер, не менять статус и не публиковать без отдельной приёмки. Не добавлять фиктивные уроки и подтверждения версии.\n'},
  {path:prefix+'/curriculum/levels.json',content:json(manifest)},
  ...registries.map(item=>({path:prefix+'/curriculum/'+item.level+'/registry.json',content:json(item)})),
 ];
 return {courseId:data.id,status:'planned',files,registry:{path:'courses/registry.json',before,after:json(next)}};
}
export function scaffoldCourse(options,{root=repositoryRoot,apply=false}={}){
 if(typeof apply!=='boolean')throw Error('Invalid apply option');
 if(!apply)return planCourse(options,root);
 const {courses,registry}=location(root),lock=join(courses,'.scaffold-course.lock');
 // Cooperative exclusive lock; other scaffold writers cannot race.
 mkdirSync(lock);
 let created=false,destination,committed=false;
 try{
  const plan=planCourse(options,root);
  destination=join(courses,plan.courseId);
  mkdirSync(destination);created=true;
  const prefix='courses/'+plan.courseId+'/';
  for(const file of plan.files){
   const target=join(destination,file.path.slice(prefix.length));
   mkdirSync(dirname(target),{recursive:true});
   writeFileSync(target,file.content,{flag:'wx'});
  }
  loadCurriculum(pathToFileURL(join(destination,'curriculum')+sep));
  if(read(registry)!==plan.registry.before)throw Error('Course registry changed during scaffold; retry');
  const staged=join(lock,'registry.json');
  writeFileSync(staged,plan.registry.after,{flag:'wx'});
  chmodSync(staged,lstatSync(registry).mode&0o777);
  // Publish the new descriptor only after its complete source has been written.
  renameSync(staged,registry);committed=true;
  return plan;
 }finally{
  if(created&&!committed)rmSync(destination,{recursive:true,force:true});
  rmSync(join(lock,'registry.json'),{force:true});
  rmdirSync(lock);
 }
}
export function parseCourseArgs(args){
 const options={};let apply=false;
 for(let i=0;i<args.length;i++){
  const arg=args[i];
  if(arg==='--apply'){if(apply)throw Error('Duplicate --apply');apply=true;continue;}
  const field=arg.startsWith('--')?arg.slice(2):'';
  if(!fields.includes(field)||Object.hasOwn(options,field))throw Error('Unknown or duplicate argument: '+arg);
  const value=args[++i];
  if(!value||value.startsWith('--'))throw Error('Missing --'+field);
  options[field]=value;
 }
 return {options,apply};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const args=process.argv.slice(2);
  if(args.length===1&&args[0]==='--help'){
   console.log('node scripts/platform/scaffold-course.mjs --id <id> --title <title> --description <description> --technology <name> --language <language> --version <version> [--apply]\nDefault: deterministic dry run. --apply: create planned course; never activates or publishes it.');
  }else{
   const {options,apply}=parseCourseArgs(args);
   console.log(json({applied:apply,plan:scaffoldCourse(options,{apply})}));
  }
 }catch(error){console.error(error.message);process.exitCode=1;}
}
