import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadUnitSuites,validateUnitSuites,selectUnitSuite} from './unit-suite.mjs';

const root=new URL('./',import.meta.url);
const manifest=()=>JSON.parse(readFileSync(new URL('test-suites.json',root),'utf8'));

test('every Academy unit test belongs to exactly one explicitly named suite',()=>{
 const suites=loadUnitSuites();
 assert.deepEqual(suites,manifest().suites);
});
test('suite inventory rejects duplicate, absent, extra and unsafe files',()=>{
 const original=manifest(),actual=original.suites.flatMap(s=>s.files);
 for(const mutate of [
  m=>m.suites[1].files.push(m.suites[0].files[0]),
  m=>m.suites[0].files.shift(),
  m=>m.suites[0].files.unshift('aaa-unknown.test.mjs'),
  m=>m.suites[0].files.unshift('../escape.test.mjs'),
  m=>m.suites[0].files.reverse(),
  m=>m.suites[0].id='unknown',
 ]){
  const copy=structuredClone(original);mutate(copy);
  assert.throws(()=>validateUnitSuites(copy,actual));
 }
 assert.throws(()=>validateUnitSuites(original,[...actual,'new.test.mjs']),/Register each new test/);
});
test('selection is exact, discoverable and does not accept arbitrary node flags',()=>{
 const suites=loadUnitSuites();
 assert.deepEqual(selectUnitSuite(['--list'],suites),{list:suites.map(s=>({id:s.id,files:s.files.length}))});
 for(const suite of suites)assert.deepEqual(selectUnitSuite([suite.id],suites),{id:suite.id,files:suite.files.map(name=>'scripts/'+name)});
 for(const args of [[],['unknown'],['--test-name-pattern'],['architecture','release'],['--list','platform']])assert.throws(()=>selectUnitSuite(args,suites));
});
test('filtered commands retain generators and never replace the full mandatory suite',()=>{
 const {scripts}=JSON.parse(readFileSync(new URL('../package.json',root),'utf8'));
 assert.equal(scripts.test,'node --experimental-strip-types --test scripts/*.test.mjs');
 assert.equal(scripts['test:suite'],'node scripts/unit-suite.mjs');
 assert.equal(scripts['pretest:suite'],'npm run pretest');
 assert.equal(scripts['test:list'],'node scripts/unit-suite.mjs --list');
 assert.match(scripts.verify,/&& npm run test &&/);
});
