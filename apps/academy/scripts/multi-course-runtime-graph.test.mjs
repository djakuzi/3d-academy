import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyRuntimeChunks} from './multi-course-runtime-graph.mjs';
const engine='/repo/apps/academy/node_modules/@babylonjs/core/Engines/engine.js';
const runtime='/repo/apps/academy/src/components/courses/FixtureRuntime.ts';
const chunk=(file,...moduleIdentifiers)=>({files:[file],moduleIdentifiers});
const graph=(...chunks)=>({chunkCount:chunks.length,chunks});
test('runtime classifier uses module identity rather than chunk names',()=>{
 assert.deepEqual(classifyRuntimeChunks(graph(
  chunk('assets/js/shared.js','/repo/src/shared.ts'),
  chunk('assets/js/b.js',engine),
  chunk('assets/js/a.js',engine.replaceAll('/','\\')),
  chunk('assets/js/probe.js',runtime+'?query'),
  chunk('assets/js/wrapper.js',runtime.replace('.ts','Probe.tsx')),
 )),{babylon:['assets/js/a.js','assets/js/b.js'],fixture:['assets/js/probe.js']});
});
test('runtime evidence rejects missing, mixed and unsafe chunks',()=>{
 assert.throws(()=>classifyRuntimeChunks(graph(chunk('shared.js',engine,runtime))),/Mixed course runtime/);
 assert.throws(()=>classifyRuntimeChunks(graph(chunk('engine.js',engine))),/Missing course runtime/);
 assert.throws(()=>classifyRuntimeChunks(graph(chunk('../engine.js',engine),chunk('probe.js',runtime))),/Unsafe runtime/);
 assert.throws(()=>classifyRuntimeChunks(graph(chunk('engine.css',engine),chunk('probe.js',runtime))),/no emitted JS/);
 assert.throws(()=>classifyRuntimeChunks(graph(chunk('engine.js'),chunk('probe.js',runtime))),/Missing client chunk evidence/);
});
