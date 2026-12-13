import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { catalogPresentation } from '../src/core/catalogPresentation.ts';
const read=p=>JSON.parse(readFileSync(new URL('../../../'+p,import.meta.url),'utf8'));
test('Babylon catalog retains the original learner-facing presentation',()=>{
 const course=read('courses/babylon/course.json'),copy=read('courses/babylon/presentation.json');
 const levels=read('courses/babylon/curriculum/levels.json').levels;
 const beginner=catalogPresentation(course.title,levels[0],copy);
 assert.equal(beginner.title,'Babylon.js — Beginner');
 assert.equal(beginner.kicker,'FOUNDATION');
 assert.match(beginner.intro,/Lunar Outpost/);
 assert.equal(beginner.searchPlaceholder,'Vector3, камеры, освещение…');
 assert.ok(beginner.note);
 const junior=catalogPresentation(course.title,levels[1],copy);
 assert.equal(junior.intro,levels[1].description);
 assert.equal(junior.note,undefined);
});
test('second course with the same level ID does not inherit Babylon presentation',()=>{
 const level={id:'beginner',title:'Beginner',description:'Independent foundation'};
 const view=catalogPresentation('Renderer',level,{searchPlaceholder:'Buffers…',levels:{}});
 assert.deepEqual(view,{title:'Renderer — Beginner',description:'Independent foundation: учебная программа Renderer, поиск, предварительные знания и прогресс',kicker:'BEGINNER',intro:'Independent foundation',note:undefined,searchPlaceholder:'Buffers…'});
});
