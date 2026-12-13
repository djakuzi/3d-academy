import type { ProgressSnapshot } from './progressStore.ts';

const CHANGE='academy-progress-change';
type ProgressChange={courseId:string;snapshot:ProgressSnapshot};

// Resolve the browser only when called (effect or user action), never in SSR.
export function getProgressStorage(){
  return window.localStorage;
}

export function subscribeProgress(
  courseId:string,key:string,sync:()=>void,publish:(snapshot:ProgressSnapshot)=>void,
  host:EventTarget=window,
){
  const onStorage=(event:Event)=>{
    const storageEvent=event as StorageEvent;
    if(storageEvent.key===key||storageEvent.key===null)sync();
  };
  const onChange=(event:Event)=>{
    const change=(event as CustomEvent<ProgressChange>).detail;
    if(change?.courseId===courseId)publish(change.snapshot);
  };
  host.addEventListener('storage',onStorage);
  host.addEventListener(CHANGE,onChange);
  return ()=>{
    host.removeEventListener('storage',onStorage);
    host.removeEventListener(CHANGE,onChange);
  };
}

export function publishProgressChange(courseId:string,snapshot:ProgressSnapshot,host:EventTarget=window){
  host.dispatchEvent(new CustomEvent<ProgressChange>(CHANGE,{detail:{courseId,snapshot}}));
}
