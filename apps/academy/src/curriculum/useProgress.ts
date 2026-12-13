import { useEffect, useState } from 'react';
import { useCourseContext } from './useCourseContext';
import type { CourseContext } from './courseContextModel';
import { type Milestone } from '../core/progress';
import { createProgressStore,type ProgressSnapshot } from '../platform/progressStore';
import { getProgressStorage, subscribeProgress, publishProgressChange } from '../platform/progressBrowser';

const stores=new Map<string,ReturnType<typeof createProgressStore>>();
const empty:ProgressSnapshot={progress:{},storageAvailable:true};
type ScopedSnapshot={courseId:string;snapshot:ProgressSnapshot;loaded:boolean};

export function useProgress(expectedCourseId?:string){
  const course=useCourseContext(expectedCourseId);
  return useCourseProgress(course);
}

// Explicit context also supports future platform-level course cards without
// resolving a course from the current page URL.
export function useCourseProgress(course: CourseContext){
  const courseId=course.id;
  const readyIds=course.catalog.readyIds;
  let store=stores.get(courseId);
  if(!store){
    store=createProgressStore(courseId,readyIds,getProgressStorage);
    stores.set(courseId,store);
  }
  const activeStore=store;
  const [state,setState]=useState<ScopedSnapshot>({courseId,snapshot:empty,loaded:false});
  // During a course switch the previous hook state must never render or accept edits.
  const current=state.courseId===courseId?state:{courseId,snapshot:empty,loaded:false};
  useEffect(()=>{
    const publish=(snapshot:ProgressSnapshot)=>setState({courseId,snapshot,loaded:true});
    const sync=()=>publish(activeStore.read());
    sync();
    return subscribeProgress(courseId,activeStore.key,sync,publish);
  },[activeStore,courseId]);
  function update(id:string,milestone:Milestone|null){
    if(!current.loaded||!readyIds.has(id))return;
    const next=activeStore.update(id,milestone);
    setState({courseId,snapshot:next,loaded:true});
    publishProgressChange(courseId,next);
  }
  return {courseId,...current.snapshot,loaded:current.loaded,update};
}
