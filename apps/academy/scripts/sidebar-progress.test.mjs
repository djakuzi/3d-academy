import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeProgress, lessonSidebarStatus } from '../src/core/sidebarProgress.ts';

const lessons = [
 {id:'a',status:'ready'}, {id:'b',status:'ready'}, {id:'c',status:'ready'},
 {id:'d',status:'ready'}, {id:'e',status:'review'}, {id:'f',status:'planned'},
];
test('module progress counts independent tasks and rubric, not reading or experiments',()=>{
 const progress={a:'studied',b:'practiced',c:'applied',d:'mastered',e:'applied',f:'mastered'};
 assert.deepEqual(summarizeProgress(lessons,progress),{ready:4,applied:2});
 assert.deepEqual(summarizeProgress(lessons,{}),{ready:4,applied:0});
 assert.deepEqual(summarizeProgress(lessons.slice(4),progress),{ready:0,applied:0});
});
test('sidebar status reflects all four milestones, review and reset',()=>{
 for(const [state,label] of [['studied','Теория'],['practiced','Эксперименты'],['applied','Задача решена'],['mastered','По рубрике']]){
  assert.deepEqual(lessonSidebarStatus(lessons[0],{a:state}),{state,label});
 }
 assert.deepEqual(lessonSidebarStatus(lessons[0],{}),{state:'unstarted',label:''});
 assert.deepEqual(lessonSidebarStatus(lessons[4],{e:'mastered'}),{state:'review',label:'На проверке'});
});
