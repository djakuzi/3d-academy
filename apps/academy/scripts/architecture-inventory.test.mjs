import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {inventory,owner,resolveEdge,scanCode,scanMdx} from './architecture-inventory.mjs';

test('source inventory detects multiline, type-only, re-export, dynamic and computed imports',()=>{
 const source=["import type {"," X } from './types';","export * from './exports';","const a=import('./lazy');","const b=require('./cjs');","type T=import('./type').T;","const c=require.resolve('./resolved');","const d=import(variable);","// import './comment';","const sample=\"import './string'\";"].join('\n');
 const result=scanCode(source,'fixture.ts');
 assert.deepEqual(result.diagnostics,[]);
 assert.deepEqual(result.edges.map(e=>[e.kind,e.specifier,e.line,e.typeOnly]),[
  ['import','./types',1,true],['re-export','./exports',3,false],['dynamic-import','./lazy',4,false],['require','./cjs',5,false],['import-type','./type',6,true],['require-resolve','./resolved',7,false],['dynamic-import',null,8,false],
 ]);
 assert.ok(scanCode('import {','broken.ts').diagnostics.length);
});
test('MDX scanner includes executable ESM and expressions but ignores fenced code',()=>{
 const fence=String.fromCharCode(96).repeat(3);
 const source=['---','title: Lesson','---','','import {',' Thing } from "@site/src/Thing";','','export { Other } from "./other.js";','','# Lesson','',fence+'js','import "not-a-real-dependency";',fence,'','<Thing value={require("./value.js")} />','','{import("./lazy.js")}'].join('\n');
 const result=scanMdx(source);
 assert.deepEqual(result.diagnostics,[]);
 assert.deepEqual(result.edges.map(e=>[e.kind,e.specifier]),[
  ['import','@site/src/Thing'],['re-export','./other.js'],['require','./value.js'],['dynamic-import','./lazy.js'],
 ]);
 assert.ok(scanMdx('<Thing').diagnostics.length);
});
test('tracked resolver distinguishes generated, ambiguous, framework and missing paths',()=>{
 const tracked=new Set(['apps/academy/src/Thing.tsx','apps/academy/src/amb.ts','apps/academy/src/amb.js','packages/learning-core/core.mjs']);
 const source='courses/babylon/curriculum/example.mdx';
 assert.deepEqual(resolveEdge(source,'@site/src/Thing',tracked),{resolution:'tracked',target:'apps/academy/src/Thing.tsx'});
 assert.equal(resolveEdge(source,'@site/src/generated/demo',tracked).resolution,'generated');
 assert.equal(resolveEdge(source,'@site/src/amb',tracked).resolution,'ambiguous-local');
 assert.equal(resolveEdge(source,'./missing',tracked).resolution,'unresolved-local');
 assert.equal(resolveEdge(source,'@theme/Layout',tracked).resolution,'framework');
 assert.equal(resolveEdge(source,'node:fs',tracked).resolution,'node');
 assert.equal(resolveEdge(source,'react',tracked).resolution,'external');
 assert.equal(resolveEdge(source,null,tracked).resolution,'computed');
 assert.equal(resolveEdge(source,'../../../../outside',tracked).resolution,'outside-repository');
 assert.equal(owner('packages/learning-core/core.mjs'),'packages/learning-core');
});
test('inventory is deterministic, scoped to tracked files and bound to the exact Git SHA',()=>{
 const dir=mkdtempSync(join(tmpdir(),'architecture-inventory-'));
 const git=(...args)=>execFileSync('git',args,{cwd:dir,stdio:'pipe',encoding:'utf8'});
 const write=(path,data)=>{const file=join(dir,path);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,data);};
 try{
  git('init','-q');
  write('apps/academy/src/Thing.tsx','export const Thing=()=>null;');
  write('courses/babylon/curriculum/lesson.mdx','import {Thing} from "@site/src/Thing";\n\n<Thing />');
  write('README.md','Ignore import "./example";');
  git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','fixture');
  write('untracked.ts','import "ignored";');
  const r=inventory(dir);
  assert.equal(r.sha,git('rev-parse','HEAD').trim());
  assert.equal(r.dirtyTracked,false);assert.equal(r.tracked,3);assert.equal(r.files.length,2);
  assert.deepEqual(r.diagnostics,[]);assert.deepEqual(r.byResolution,{tracked:1});
  assert.deepEqual(r.crossOwner,{'courses/babylon -> apps/academy':1});
  assert.deepEqual(inventory(dir),r);
  write('apps/academy/src/Thing.tsx','export const Thing=()=>null;\n');
  assert.equal(inventory(dir).dirtyTracked,true);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
