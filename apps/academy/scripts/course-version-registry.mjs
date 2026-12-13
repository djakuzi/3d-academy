// Build-time verification dispatch. No renderer imports and no default
// verifier: every available course needs its own explicit policy adapter.
export function verifyCourseVersions(courses,registrations){
 if(!Array.isArray(courses)||!courses.length)throw Error('Missing course version verification scope');
 if(!Array.isArray(registrations))throw Error('Invalid release version verification registrations');
 const ids=new Set();
 for(const course of courses){
  const id=course?.descriptor?.id;
  if(typeof id!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)||/[\r\n]/.test(id)||course.descriptor.status!=='available'||ids.has(id))
   throw Error('Invalid or duplicate release version course: '+id);
  if(typeof course.version!=='string'||!course.version.trim())throw Error('Missing registered course version: '+id);
  ids.add(id);
 }
 const adapters=new Map();
 for(const registration of registrations){
  const id=registration?.courseId;
  if(!ids.has(id))throw Error('Release version adapter outside available course scope: '+id);
  if(adapters.has(id))throw Error('Duplicate release version verification adapter: '+id);
  if(typeof registration.verify!=='function')throw Error('Invalid release version verification adapter: '+id);
  adapters.set(id,registration.verify);
 }
 for(const id of ids)if(!adapters.has(id))throw Error('Missing release version verification adapter: '+id);
 // Validate the entire registry before invoking any adapter.
 for(const course of courses){
  const id=course.descriptor.id;
  const verified=adapters.get(id)(course);
  if(typeof verified!=='string'||!verified.trim()||verified!==course.version)
   throw Error('Registered course version does not match learning policy: '+id);
 }
}
