import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesProgressFilter, moduleIsOpen } from '../src/core/catalogDisplay.ts';

test('ordinary catalogue opens next module and respects explicit user choices',()=>{
 assert.equal(moduleIsOpen('intro','intro',false,{}),true);
 assert.equal(moduleIsOpen('geometry','intro',false,{}),false);
 assert.equal(moduleIsOpen('intro','intro',false,{intro:false}),false);
 assert.equal(moduleIsOpen('geometry','intro',false,{geometry:true}),true);
});
test('filter results open by default without overwriting ordinary expansion state',()=>{
 assert.equal(moduleIsOpen('geometry','intro',true,{}),true);
 assert.equal(moduleIsOpen('geometry','intro',true,{geometry:false}),false);
 assert.equal(moduleIsOpen('geometry','intro',false,{}),false);
});
test('unfinished means ready without independent practice, not planned or review',()=>{
 for(const status of ['studied','practiced',undefined])
  assert.equal(matchesProgressFilter({id:'a',status:'ready'},{a:status},true),true);
 for(const status of ['applied','mastered'])
  assert.equal(matchesProgressFilter({id:'a',status:'ready'},{a:status},true),false);
 for(const status of ['review','planned']){
  assert.equal(matchesProgressFilter({id:'a',status},{},true),false);
  assert.equal(matchesProgressFilter({id:'a',status},{},false),true);
 }
});
