import {mkdirSync,writeFileSync,mkdtempSync,renameSync,rmSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {loadCurriculum} from '../../../../packages/learning-core/load.mjs';
import {createCourseSnapshot,courseSnapshotFile} from '../../../../packages/learning-core/snapshot.mjs';
import {loadRegisteredCourse} from '../../../../courses/load.mjs';
import {assertImplementedCourseScope} from '../implemented-course-scope.mjs';
import {generatePlatformCatalog} from './generate-platform-catalog.mjs';

const defaultOutput=new URL('../../src/curriculum/generated/',import.meta.url);

// Independent snapshot projection; it does not register Docusaurus routes.
export function writeCourseSnapshots(courses,output=defaultOutput){
 const snapshots=new Map();
 for(const {descriptor,curriculum} of courses){
  const id=descriptor.id;
  if(descriptor.status!=='available'||snapshots.has(id))throw Error('Invalid or duplicate snapshot course: '+id);
  snapshots.set(id,createCourseSnapshot(id,curriculum));
 }
 mkdirSync(output,{recursive:true});
 // Validate every input before replacing the generated course subtree.
 const staged=pathToFileURL(mkdtempSync(fileURLToPath(new URL('.curricula-',output)))+'/');
 try{
  for(const [id,snapshot] of snapshots){
   const file=new URL(courseSnapshotFile(id).slice('courses/'.length),staged);
   writeFileSync(file,JSON.stringify(snapshot)+'\n');
  }
  rmSync(new URL('courses/',output),{recursive:true,force:true});
  renameSync(staged,new URL('courses/',output));
 }finally{rmSync(staged,{recursive:true,force:true});}
 rmSync(new URL('academy.json',output),{force:true});
 return snapshots;
}

export function generateCurriculum({root,courseId,output=defaultOutput}={}){
 if(root){
  if(!courseId)throw Error('Explicit curriculum source requires course ID');
  return writeCourseSnapshots([{descriptor:{id:courseId,status:'available'},curriculum:loadCurriculum(root)}],output);
 }
 if(courseId!==undefined)throw Error('Course ID requires explicit curriculum source');
 const ids=assertImplementedCourseScope();
 const snapshots=writeCourseSnapshots(ids.map(id=>loadRegisteredCourse(id)),output);
 generatePlatformCatalog({output});
 return snapshots;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const snapshots=generateCurriculum();
 console.log('Curriculum snapshots: '+[...snapshots].map(([id,snapshot])=>id+'='+snapshot.registries.length+' registries').join(', ')+'.');
}
