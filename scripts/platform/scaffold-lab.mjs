// Planning only: no TS projection, renderer registration or public lesson changes.
import {mkdirSync,lstatSync,readFileSync,writeFileSync,rmSync,rmdirSync,realpathSync,linkSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {loadCourseDirectory,repositoryRoot} from '../../courses/load.mjs';
import {loadCurriculum} from '../../packages/learning-core/load.mjs';

const fields=['course','lesson','id','title','objective','observation'];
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
function location(root){
 if(!(root instanceof URL)||root.protocol!=='file:'||!root.pathname.endsWith('/'))throw Error('Expected explicit repository directory URL');
 const base=realpathSync(fileURLToPath(root)),courses=join(base,'courses');
 directory(courses);file(join(courses,'registry.json'));
 return {base,courses};
}
function input(options){
 if(!options||Object.keys(options).some(key=>!fields.includes(key)))throw Error('Unknown laboratory option');
 const result={};
 for(const name of fields){
  const value=options[name];
  if(typeof value!=='string'||!value.trim()||/[\r\n\0]/.test(value))throw Error('Missing or invalid --'+name);
  if(['course','lesson','id'].includes(name)&&(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)||value.length>(name==='lesson'?194:64)))throw Error('Invalid --'+name);
  result[name]=value.trim();
 }
 return result;
}
export function planLab(options,root=repositoryRoot){
 const data=input(options),{courses}=location(root);
 const owner=join(courses,data.course),curriculum=join(owner,'curriculum');
 directory(owner);file(join(owner,'course.json'));directory(curriculum);file(join(curriculum,'levels.json'));
 const descriptor=loadCourseDirectory(root).get(data.course);
 if(!descriptor||descriptor.curriculumRoot!=='courses/'+data.course+'/curriculum')throw Error('Expected registered canonical curriculum root: '+data.course);
 const manifest=JSON.parse(readFileSync(join(curriculum,'levels.json'),'utf8'));
 if(!Array.isArray(manifest?.levels))throw Error('Invalid level manifest');
 for(const level of manifest.levels){
  if(typeof level?.id!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(level.id)||/[\r\n]/.test(level.id))throw Error('Invalid level ID');
  const dir=join(curriculum,level.id);
  if(directory(dir,true))file(join(dir,'registry.json'),true);
 }
 const loaded=loadCurriculum(pathToFileURL(curriculum+sep));
 const lesson=loaded.registries.flatMap(r=>r.modules.flatMap(m=>m.lessons)).find(item=>item.id===data.lesson);
 if(!lesson)throw Error('Unknown lesson: '+data.lesson);
 if(descriptor.standaloneLabs?.includes(data.id))throw Error('Laboratory ID already registered: '+data.id);
 // Plans are non-executable Markdown under a reserved planning directory,
 // deliberately outside the two-level TypeScript model projection.
 const labs=join(owner,'laboratories'),planned=join(labs,'planned');
 if(directory(labs,true))directory(planned,true);
 const path='courses/'+data.course+'/laboratories/planned/'+data.id+'.md';
 if(stat(join(planned,data.id+'.md')))throw Error('Laboratory plan already exists: '+data.id);
 const content=[
  '# '+data.title,'','Статус: planned. Не подключать к Academy до реализации и приёмки.','',
  '- ID: '+data.id,'- Курс: '+data.course,'- Урок: '+lesson.id,'',
  '## Учебная цель','',data.objective,'','## Наблюдаемый результат','',data.observation,'',
  '## Проектирование','',
  '- [ ] Предсказание, управляемые параметры, единицы измерения и начальное состояние.',
  '- [ ] Чистая модель, проверяемые расчёты и соответствие наблюдаемому коду.',
  '- [ ] Reset, граничные значения и самостоятельная задача.',
  '- [ ] При необходимости: клиентская сцена и освобождение ресурсов.',
  '- [ ] Клавиатура, touch, светлая и тёмная темы, четыре режима viewport/theme.',
  '- [ ] Независимая приёмка по стандарту урока и доказательства перед подключением.','',
 ].join('\n');
 return {courseId:data.course,lessonId:lesson.id,labId:data.id,status:'planned',files:[{path,content}]};
}
export function scaffoldLab(options,{root=repositoryRoot,apply=false}={}){
 if(typeof apply!=='boolean')throw Error('Invalid apply option');
 if(!apply)return planLab(options,root);
 const {base,courses}=location(root),lock=join(courses,'.scaffold-course.lock');
 mkdirSync(lock);
 const created=[],staged=join(lock,'lab.md');let committed=false;
 try{
  const plan=planLab(options,root);
  const labs=join(courses,plan.courseId,'laboratories'),planned=join(labs,'planned');
  for(const dir of [labs,planned])if(!directory(dir,true)){mkdirSync(dir);created.push(dir);}
  writeFileSync(staged,plan.files[0].content,{flag:'wx'});
  linkSync(staged,join(base,plan.files[0].path));committed=true;
  return plan;
 }finally{
  rmSync(staged,{force:true});
  if(!committed)for(const dir of created.reverse())rmdirSync(dir);
  rmdirSync(lock);
 }
}
export function parseLabArgs(args){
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
