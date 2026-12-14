import test from 'node:test';
import assert from 'node:assert/strict';
import { createCatalog } from '../../../packages/learning-core/core.mjs';
import {loadRegisteredCourse} from '../../../courses/load.mjs';
import { verifyLearningPage } from './check-learning-navigation.mjs';
import { learningVersions } from './curriculum/learning-versions.mjs';
import { deployment } from '../../../scripts/platform/deployment.mjs';

const {manifest,registries} = loadRegisteredCourse('babylon').curriculum;
const catalog = createCatalog(manifest,registries);
const level = catalog.levels.get('beginner');
const first = level.availableLessons[0];
const href = lesson => deployment.previewBasePath+'courses/babylon/learn/beginner/' + lesson.id + '/';
const category = (depth,label,children='') => '<li class="theme-doc-sidebar-item-category-level-'+depth+(depth===1?' academy-sidebar-level':'')+'"><div class="menu__list-item-collapsible"><a>'+label+'</a></div>'+children+'</li>';
function fixture({reverseModules=false,reverseLessons=false,badNext=false,badActive=false}={}) {
 const modules = level.modules.map((module,i)=>{
  let lessons = module.lessons.map((lesson,j)=>'<li><a href="'+href(lesson)+'"'+(j===0&&!badActive?' aria-current="page"':'')+'>'+lesson.title+'</a></li>');
  if(reverseLessons)lessons.reverse();
  return category(2,String(i+1).padStart(2,'0')+' / '+module.title,i===0?'<ul>'+lessons.join('')+'</ul>':'');
 });
 if(reverseModules)modules.reverse();
 return '<div class="academy-lesson-context" data-lesson-id="'+first.id+'" data-module-index="1" data-lesson-index="1" data-lesson-total="'+level.lessons.length+'"></div><div class="academy-learning-version" data-babylon-version="'+learningVersions.babylon+'"></div><ul class="theme-doc-sidebar-menu">'+category(1,level.title,'<ul>'+modules.join('')+'</ul>')+'</ul>'
   +'<div class="academy-lesson-nav-grid"><a href="'+deployment.previewBasePath+'courses/babylon/beginner/">Catalog</a><a href="'+href(level.availableLessons[badNext?2:1])+'">Next</a></div>';
}
test('rendered learning navigation accepts canonical order and rejects alphabetic, reversed or incorrect links',()=>{
 verifyLearningPage(fixture(),catalog,first);
 assert.throws(()=>verifyLearningPage(fixture({reverseModules:true}),catalog,first),/Module order/);
 assert.throws(()=>verifyLearningPage(fixture({reverseLessons:true}),catalog,first),/Lesson order/);
 assert.throws(()=>verifyLearningPage(fixture({badActive:true}),catalog,first),/Active lesson/);
 assert.throws(()=>verifyLearningPage(fixture({badNext:true}),catalog,first),/Previous\/next order/);
});
