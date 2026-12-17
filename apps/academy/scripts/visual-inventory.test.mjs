import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseInventory} from '../tests/visual-audit.cjs';
import {loadRouteManifest} from './routes/route-manifest.mjs';
const source=readFileSync(new URL('../tests/fixtures/beginner-visual-placements.md',import.meta.url),'utf8');
test('visual capture inventory has stable unique placement IDs and valid source routes',()=>{
 const entries=parseInventory(source);
 assert.equal(entries.length,75);
 assert.equal(entries.filter(x=>x.kind==='mermaid').length,0);
 assert.deepEqual(entries.filter(x=>x.kind==='inline').map(x=>x.id),['BEG-V002','BEG-V003','BEG-V005','BEG-V007','BEG-V008','BEG-V017','BEG-V018','BEG-V041','BEG-V064','BEG-V065','BEG-V068','BEG-V075']);
 assert.equal(entries.filter(x=>x.kind==='component').length,63);
 const routes=new Set(loadRouteManifest().filter(r=>r.source?.endsWith('.mdx')&&!r.redirectTo).map(r=>r.url));
 for(const entry of entries)assert.ok(routes.has(entry.route),entry.id+' must reference a canonical lesson route: '+entry.route);
 // The inventory is the source of placement kinds, but its assertions must also track MDX.
 const registry=JSON.parse(readFileSync(new URL('../../../courses/babylon/curriculum/beginner/registry.json',import.meta.url),'utf8'));
 for(const module of registry.modules)for(const lesson of module.lessons){
  const placements=entries.filter(x=>x.route==='courses/babylon/learn/beginner/'+lesson.id+'/');
  const mdx=readFileSync(new URL('../../../courses/babylon/curriculum/beginner/'+module.id+'/'+lesson.id+'.mdx',import.meta.url),'utf8');
  assert.equal(placements.filter(x=>x.kind==='mermaid').length,(mdx.match(/^```mermaid\s*$/gm)||[]).length,lesson.id+' Mermaid count');
  assert.equal(placements.filter(x=>x.kind==='inline').length,(mdx.match(/<svg\b[^>]*\brole="img"/g)||[]).length,lesson.id+' inline SVG count');
 }
});
test('malformed or missing inventory rows fail instead of silently reducing coverage',()=>{
 assert.throws(()=>parseInventory(source.replace('| BEG-V001 |','| BEG-V001 | invalid |')),/Unrecognized inventory row/);
 assert.throws(()=>parseInventory(source.replace(/^\| BEG-V002 \|.*$/m,'')),/Missing or reordered placement ID/);
 assert.throws(()=>parseInventory(source.replace(/^\| BEG-V00[23] \|.*$/gm,'')),/Missing inventory placements/);
});
