// Optional owner-based unit test runner. The mandatory npm test remains unfiltered.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const scriptsRoot=new URL('./',import.meta.url);
const ids=['architecture','platform','learning','babylon','tooling','release'];
const filename=/^[a-z0-9]+(?:-[a-z0-9]+)*\.test\.mjs$/;

export function validateUnitSuites(manifest,actual){
 assert.equal(manifest?.schemaVersion,1,'Unknown unit suite schema');
 assert.ok(Array.isArray(manifest.suites),'Missing unit suites');
 assert.deepEqual(manifest.suites.map(s=>s.id),ids,'Unexpected suite owners');
 const files=[];
 for(const suite of manifest.suites){
  assert.ok(Array.isArray(suite.files)&&suite.files.length,suite.id+' must contain tests');
  assert.deepEqual(suite.files,[...suite.files].sort(),suite.id+' must be deterministic');
  for(const name of suite.files){
   assert.ok(typeof name==='string'&&filename.test(name)&&!/[\r\n]/.test(name),'Invalid test filename: '+name);
   files.push(name);
  }
 }
 assert.equal(new Set(files).size,files.length,'Duplicate test suite ownership');
 assert.deepEqual([...files].sort(),[...actual].sort(),'Register each new test exactly once');
 return manifest.suites;
}
export function loadUnitSuites(root=scriptsRoot){
 const entries=readdirSync(root,{withFileTypes:true}).filter(e=>e.name.endsWith('.test.mjs'));
 assert.ok(entries.every(e=>e.isFile()),'Unit test entries must be regular files');
 const manifest=JSON.parse(readFileSync(new URL('test-suites.json',root),'utf8'));
 return validateUnitSuites(manifest,entries.map(e=>e.name));
}
export function selectUnitSuite(args,suites){
 assert.equal(args.length,1,'Choose exactly one suite or --list');
 if(args[0]==='--list')return {list:suites.map(s=>({id:s.id,files:s.files.length}))};
 const suite=suites.find(s=>s.id===args[0]);
 assert.ok(suite,'Unknown unit suite: '+args[0]);
 return {id:suite.id,files:suite.files.map(name=>'scripts/'+name)};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const selection=selectUnitSuite(process.argv.slice(2),loadUnitSuites());
  if(selection.list)console.log(JSON.stringify(selection.list,null,2));
  else{
   console.log('Unit suite '+selection.id+': '+selection.files.length+' files');
   const result=spawnSync(process.execPath,['--experimental-strip-types','--test',...selection.files],{
    cwd:fileURLToPath(new URL('../',scriptsRoot)),stdio:'inherit',
   });
   if(result.error)throw result.error;
   if(result.signal)console.error('Unit suite terminated by '+result.signal);
   process.exitCode=result.status??1;
  }
 }catch(error){console.error(error.message);process.exitCode=1;}
}
