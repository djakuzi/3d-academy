import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {discoverUnitTests,loadUnitSuites,validateUnitSuites,selectUnitSuite} from './unit-suite.mjs';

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
  m=>m.suites[0].files.unshift('architecture/../escape.test.mjs'),
  m=>m.suites[0].files.unshift('/absolute.test.mjs'),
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
 assert.deepEqual(selectUnitSuite(['--all'],suites),{id:'all',files:discoverUnitTests().map(name=>'scripts/'+name)});
 for(const args of [[],['unknown'],['--test-name-pattern'],['architecture','release'],['--list','platform']])assert.throws(()=>selectUnitSuite(args,suites));
});
test('filtered commands retain generators and never replace the full mandatory suite',()=>{
 const {scripts}=JSON.parse(readFileSync(new URL('../package.json',root),'utf8'));
 assert.equal(scripts.test,'node scripts/unit-suite.mjs --all');
 assert.equal(scripts['test:suite'],'node scripts/unit-suite.mjs');
 assert.equal(scripts['pretest:suite'],'npm run pretest');
 assert.equal(scripts['test:list'],'node scripts/unit-suite.mjs --list');
 assert.match(scripts.verify,/&& npm run test &&/);
});

function nestedFixture(t){
 const dir=mkdtempSync(join(tmpdir(),'academy-suite-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const root=pathToFileURL(dir+'/');
 const ids=['architecture','platform','learning','babylon','tooling','release'];
 const manifest={schemaVersion:1,suites:ids.map((id,i)=>({id,files:[i===0?'architecture/deep/first.test.mjs':id+'.test.mjs']}))};
 mkdirSync(new URL('architecture/deep/',root),{recursive:true});
 for(const {files} of manifest.suites)for(const path of files)writeFileSync(new URL(path,root),'');
 writeFileSync(new URL('test-suites.json',root),JSON.stringify(manifest));
 return {root,manifest};
}

test('root and nested tests are discovered and included once in full suite',t=>{
 const {root,manifest}=nestedFixture(t),actual=manifest.suites.flatMap(s=>s.files).sort();
 assert.deepEqual(discoverUnitTests(root),actual);
 assert.deepEqual(loadUnitSuites(root),manifest.suites);
 assert.deepEqual(selectUnitSuite(['--all'],loadUnitSuites(root)).files,actual.map(n=>'scripts/'+n));
});
test('unregistered nested file fails closed',t=>{
 const {root}=nestedFixture(t);
 writeFileSync(new URL('architecture/deep/extra.test.mjs',root),'');
 assert.throws(()=>loadUnitSuites(root),/Register each new test/);
});
test('test-named directory fails closed',t=>{
 const {root}=nestedFixture(t);
 mkdirSync(new URL('bad.test.mjs',root));
 assert.throws(()=>discoverUnitTests(root),/regular files/);
});
test('symbolic link cannot conceal or duplicate tests',t=>{
 const {root}=nestedFixture(t);
 try{symlinkSync(new URL('platform.test.mjs',root),new URL('alias.test.mjs',root));}
 catch(error){if(process.platform==='win32'&&error.code==='EPERM'){t.skip('Windows symlink permission unavailable');return;}throw error;}
 assert.throws(()=>discoverUnitTests(root),/Symbolic link/);
});
