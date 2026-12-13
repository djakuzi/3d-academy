import { Component, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import CourseProgressStatus from './CourseProgressStatus';
import type { CourseCardProgressProps } from './CourseCardProgress';

// A rendering error in personal data must not remove the course overview link.
class ProgressBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<CourseProgressStatus state="error"/>:this.props.children;}
}

// Keep the public directory available during SSR, hydration and chunk failure.
// Load the curriculum and local progress only on the client.
export default function CourseProgressSlot(props:CourseCardProgressProps){
 const [View,setView]=useState<ComponentType<CourseCardProgressProps>|null>(null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  let active=true;
  import('./CourseCardProgress').then(module=>{if(active)setView(()=>module.default);})
   .catch(()=>{if(active)setFailed(true);});
  return ()=>{active=false;};
 },[]);
 if(View)return <ProgressBoundary key={props.courseId}><View {...props}/></ProgressBoundary>;
 return <CourseProgressStatus state={failed?'error':'loading'}/>;
}
