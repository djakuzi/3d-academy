import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

const root=new URL('./',import.meta.url);
test('every Academy unit test belongs to exactly one explicitly named suite',()=>{
 const manifest=JSON.parse(readFileSync(new URL('test-suites.json',root),'utf8'));
 assert.equal(manifest.schemaVersion,1);
 const ids=manifest.suites.map(s=>s.id);
 assert.deepEqual(ids,['architecture','platform','learning','babylon','tooling','release']);
 const files=[];
 for(const suite of manifest.suites){
  assert.ok(Array.isArray(suite.files)&&suite.files.length,suite.id);
  assert.deepEqual(suite.files,[...suite.files].sort(),suite.id+' must be deterministic');
  for(const name of suite.files){
   assert.match(name,/^[a-z0-9]+(?:-[a-z0-9]+)*\.test\.mjs$/);
   files.push(name);
  }
 }
 assert.equal(new Set(files).size,files.length,'Duplicate test suite ownership');
 const actual=readdirSync(root,{withFileTypes:true}).filter(e=>e.isFile()&&e.name.endsWith('.test.mjs')).map(e=>e.name).sort();
 assert.deepEqual(files.sort(),actual,'Register each new test exactly once');
});
