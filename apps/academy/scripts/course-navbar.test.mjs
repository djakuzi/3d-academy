import test from 'node:test';
import assert from 'node:assert/strict';
import {courseNavigationEntries} from '../../../courses/platform-catalog.mjs';
import {loadPlatformCatalog} from '../../../courses/load.mjs';
import {courseNavigation} from '../src/core/courseNavModel.ts';

test('platform routes never implicitly select Babylon and course routes select their own links',()=>{
 const entries=courseNavigationEntries(loadPlatformCatalog());
 const first=entries[0];
 const other={...first,id:'other',title:'Other course',href:'/courses/other/',program:null,
  learn:{label:'Уроки',to:'/courses/other/learn/'},roadmap:{label:'Дорожная карта',to:'/courses/other/roadmap/'},version:{label:'Other 1.0',to:'/courses/other/versions/'}};
 const courses=[first,other];
 for(const base of ['/','/fixture/','/3d-academy/']){
  for(const path of [base,base+'courses/',base+'courses/unknown/',base+'docs/']){
   const nav=courseNavigation(courses,path,base);
   assert.equal(nav.active,null);assert.equal(nav.switcherLabel,'Курсы');
  }
  for(const path of [base+'courses/babylon/learn/beginner/example/','/courses/babylon/roadmap/']){
   const nav=courseNavigation(courses,path,base);
   assert.equal(nav.active,first);assert.equal(nav.switcherLabel,'Babylon.js');
   assert.deepEqual(nav.switcherItems,[{label:'Все курсы',to:'/courses/'},{label:'Babylon.js',to:first.href},{label:other.title,to:other.href}]);
  }
  const nav=courseNavigation(courses,base+'courses/other/',base);
  assert.equal(nav.active,other);assert.equal(nav.active.program,null);
  assert.equal(nav.active.learn.to,'/courses/other/learn/');
  assert.equal(nav.active.version.label,'Other 1.0');
 }
});
