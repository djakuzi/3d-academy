import {existsSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {validateAcademy} from '../../../packages/learning-core/core.mjs';
import {loadRegisteredCourse} from '../../../courses/load.mjs';
import {assertImplementedCourseScope} from './implemented-course-scope.mjs';
import {checkLearningVersions} from './curriculum/learning-versions.mjs';
import {checkEngineLearningVersions} from './curriculum/engine-learning-versions.mjs';
import {verifyCourseVersions} from './curriculum/course-version-registry.mjs';

export const releasePolicy=JSON.parse(readFileSync(new URL('../release/manifest.json',import.meta.url),'utf8'));
const slug=value=>typeof value==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)&&!/[\r\n]/.test(value);
const positive=value=>Number.isSafeInteger(value)&&value>0;

export function courseReleaseErrors(manifest,registries,requirements){
 const errors=validateAcademy(manifest,registries);
 if(errors.length)return errors;
 if(!Array.isArray(requirements)||!requirements.length)return ['Missing required levels'];
 const required=new Set();
 for(const requirement of requirements){
  if(!slug(requirement?.id)||required.has(requirement.id)||!positive(requirement.modules)||!positive(requirement.lessons)){
   errors.push('Invalid release requirement: '+requirement?.id);continue;
  }
  required.add(requirement.id);
  const registry=registries.find(r=>r.level===requirement.id);
  if(!registry||!manifest.levels.some(l=>l.id===requirement.id&&l.status==='available')){
   errors.push('Required level not available: '+requirement.id);continue;
  }
  const lessons=registry.modules.flatMap(m=>m.lessons);
  if(registry.modules.length!==requirement.modules||lessons.length!==requirement.lessons)errors.push('Release requires '+requirement.modules+' modules and '+requirement.lessons+' lessons: '+requirement.id);
  for(const lesson of lessons)if(lesson.status!=='ready')errors.push('Not ready: '+lesson.id);
 }
 for(const level of manifest.levels)if(level.status==='available'&&!required.has(level.id))errors.push('Available level outside release scope: '+level.id);
 return errors;
}

// Compare the complete available course set, never a selected course or
// a concatenated lesson count. Content readiness does not grant publication.
export function releaseErrors(courses,policy=releasePolicy){
 if(policy?.schemaVersion!==2||typeof policy.target!=='string'||!policy.target.trim()||!Array.isArray(policy.requiredCourses)||!policy.requiredCourses.length)return ['Invalid release policy'];
 if(!Array.isArray(courses)||!courses.length)return ['Missing available course set'];
 const errors=[],available=new Map(),required=new Set();
 for(const course of courses){
  const id=course?.descriptor?.id;
  if(!slug(id)||course.descriptor.status!=='available'||available.has(id)||!course.curriculum){
   errors.push('Invalid or duplicate available course: '+id);continue;
  }
  available.set(id,course.curriculum);
 }
 for(const requirement of policy.requiredCourses){
  const id=requirement?.courseId;
  if(!slug(id)||required.has(id)){
   errors.push('Invalid or duplicate release course: '+id);continue;
  }
  required.add(id);
  const curriculum=available.get(id);
  if(!curriculum){errors.push('Required course not available: '+id);continue;}
  errors.push(...courseReleaseErrors(curriculum.manifest,curriculum.registries,requirement.requiredLevels).map(error=>id+': '+error));
 }
 for(const id of available.keys())if(!required.has(id))errors.push('Available course outside release scope: '+id);
 return errors;
}
export function publicationErrors(courses,policy=releasePolicy){
 const errors=releaseErrors(courses,policy);
 if(policy?.publicationApproved!==true)errors.push('Publication not approved: '+(policy?.target??'unknown'));
 return errors;
}

// Temporary work is allowed during verification but never in a publication candidate.
export function temporaryPlanErrors(planPath=new URL('../../../plans',import.meta.url)){
 return existsSync(planPath)?['Temporary working plans must be archived and removed before publication: plans/']:[];
}

// Production verification adapters are explicit; no synthetic registrations
// or fallback verifier may grant release approval.
const releaseVersionAdapters=Object.freeze([
 Object.freeze({courseId:'babylon',verify:()=>checkLearningVersions().babylon}),
 Object.freeze({courseId:'engine',verify:()=>checkEngineLearningVersions()}),
]);
export function loadReleaseCourses(){
 const ids=assertImplementedCourseScope();
 const courses=ids.map(id=>loadRegisteredCourse(id));
 verifyCourseVersions(courses,releaseVersionAdapters);
 return courses;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const args=process.argv.slice(2);
  if(args.length>1||(args.length===1&&args[0]!=='--content-only'))throw Error('Expected no arguments (publication gate) or --content-only');
  const courses=loadReleaseCourses();
  const contentOnly=args[0]==='--content-only';
  const errors=contentOnly?releaseErrors(courses):[...publicationErrors(courses),...temporaryPlanErrors()];
  if(errors.length)throw Error(errors.join('\n'));
  console.log('Release '+(contentOnly?'content':'publication')+' gate: '+releasePolicy.target+'; '+courses.map(course=>course.descriptor.id).join(', ')+(contentOnly?' (no publication authorization).':' approved.'));
 }catch(error){console.error(error.message);process.exitCode=1;}
}
