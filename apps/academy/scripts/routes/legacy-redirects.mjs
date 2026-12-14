// Static GitHub Pages compatibility files for historically published routes.
// No generated external JS; only exact allowlisted route targets, never URL input.
import {existsSync,readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';

const validPath=value=>typeof value==='string'&&/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/.test(value)&&!/[\r\n]/.test(value);
export function planLegacyRedirects({aliases,canonicalPaths,basePath}){
 if(!validPath(basePath)||!Array.isArray(aliases)||!Array.isArray(canonicalPaths))throw Error('Invalid redirect plan');
 const canonical=new Set(canonicalPaths);
 if(canonical.size!==canonicalPaths.length||canonicalPaths.some(p=>!validPath(p)))throw Error('Invalid canonical paths');
 const sources=new Set();
 return aliases.map(alias=>{
  const {from,to}=alias??{};
  if(!validPath(from)||!validPath(to)||from==='/'||to==='/'||from===to||canonical.has(from)||!canonical.has(to)||sources.has(from))
   throw Error('Invalid or conflicting redirect: '+from+' -> '+to);
  sources.add(from);
  return {from,to,file:from.slice(1)+'index.html',href:basePath+to.slice(1)};
 });
}
export function renderLegacyRedirect(entry){
 if(!validPath(entry?.href)||entry.href==='/')throw Error('Invalid redirect destination');
 const href=entry.href;
 // A literal same-origin path cannot be changed by query/hash input. The browser
 // preserves both, including encoded delimiters, and replace avoids history loops.
 return '<!doctype html>\n<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,follow"><title>Страница перемещена</title><link rel="canonical" href="'+href+'"></head><body><main><h1>Страница перемещена</h1><p><a id="destination" href="'+href+'">Открыть новый адрес</a></p></main><script>const destination='+JSON.stringify(href)+'+location.search+location.hash;document.getElementById("destination").setAttribute("href",destination);location.replace(destination);</script></body></html>\n';
}
function safeFile(root,path){
 const parts=path.split('/');
 let current=root;
 for(const part of parts){
  current=join(current,part);
  if(existsSync(current)&&lstatSync(current).isSymbolicLink())throw Error('Symlink in redirect path: '+path);
 }
 return current;
}
// Docusaurus registers an explicit lightweight stub so legacy internal links
// remain valid during development. Replace only that exact marked destination
// after SSR, before computing the PWA inventory. Real pages are never replaced.
export function replaceRenderedLegacyStubs(output,options){
 const root=resolve(output),plan=planLegacyRedirects(options);
 if(!lstatSync(root).isDirectory()||lstatSync(root).isSymbolicLink())throw Error('Invalid redirect output');
 // Preflight every target and source before writing a single file.
 for(const entry of plan){
  const target=safeFile(root,entry.to.slice(1)+'index.html');
  if(!existsSync(target)||!lstatSync(target).isFile())throw Error('Missing built redirect target: '+entry.to);
  const source=safeFile(root,entry.file);
  if(!existsSync(source)||!lstatSync(source).isFile())throw Error('Missing rendered redirect stub: '+entry.from);
  const html=readFileSync(source,'utf8');
  if(!html.includes('data-legacy-redirect="'+entry.to+'"')||!html.includes('href="'+entry.href+'"')||html.includes('class="lab-viewport'))throw Error('Refusing to replace non-redirect page: '+entry.from);
 }
 for(const entry of plan){
  const source=safeFile(root,entry.file);
  writeFileSync(source,renderLegacyRedirect(entry),{flag:'w'});
 }
 return plan;
}
