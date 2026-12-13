import { changeProgress, decodeProgress, decodeCourseProgress, encodeCourseProgress, progressStorageKey, LEGACY_STORAGE_KEY, type Milestone, type Progress } from '../curriculum/progress.ts';

type StoragePort = Pick<Storage,'getItem'|'setItem'>;
export type ProgressSnapshot = {progress:Progress;storageAvailable:boolean};

export function createProgressStore(courseId:string,validIds:ReadonlySet<string>,getStorage:()=>StoragePort){
  const key=progressStorageKey(courseId);
  let snapshot:ProgressSnapshot={progress:{},storageAvailable:true};
  // Once storage fails, preserve this course's current session, not a stale disk copy.
  let fallback=false;
  function read():ProgressSnapshot {
    if(fallback)return snapshot;
    try{
      const storage=getStorage();
      const raw=storage.getItem(key);
      if(raw!==null){
        snapshot={progress:decodeCourseProgress(raw,courseId,validIds),storageAvailable:true};
      }else if(courseId==='babylon'){
        const legacy=storage.getItem(LEGACY_STORAGE_KEY);
        snapshot={progress:decodeProgress(legacy,validIds),storageAvailable:true};
        // An existing (even empty) v2 envelope is authoritative. Keep v1 intact
        // for rollback; never resurrect a reset lesson from it.
        if(legacy!==null)storage.setItem(key,encodeCourseProgress(courseId,snapshot.progress));
      }else{
        snapshot={progress:{},storageAvailable:true};
      }
    }catch{fallback=true;snapshot={...snapshot,storageAvailable:false};}
    return snapshot;
  }
  function update(id:string,milestone:Milestone|null):ProgressSnapshot{
    if(!validIds.has(id))return snapshot;
    const previous=read();
    const progress=changeProgress(previous.progress,id,milestone,validIds);
    snapshot={progress,storageAvailable:!fallback};
    if(!fallback){
      try{getStorage().setItem(key,encodeCourseProgress(courseId,progress));}
      catch{fallback=true;snapshot={progress,storageAvailable:false};}
    }
    return snapshot;
  }
  return {key,read,update};
}
