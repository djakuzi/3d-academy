import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const read=name=>readFileSync(new URL('../src/styles/'+name,import.meta.url),'utf8');
// Read the actual global cascade, rather than treating its import entry as CSS rules.
function globalStyles(){
 const entry=read('custom.css');
 const names=Array.from(entry.matchAll(/^@import '\.\/([a-z-]+\.css)';$/gm),m=>m[1]);
 assert.equal(entry,names.map(name=>"@import './"+name+"';").join('\n')+'\n');
 assert.equal(new Set(names).size,names.length);
 assert.equal(names[0],'tokens.css');
 assert.equal(names[1],'laboratory.css');
 return names.filter(name=>name!=='tokens.css').map(read);
}
test('academy shared styles consume only declared semantic tokens',()=>{
 const tokens=read('tokens.css'),styles=globalStyles();
 const src=fileURLToPath(new URL('../src/',import.meta.url));
 const modules=readdirSync(src,{recursive:true}).filter(name=>name.endsWith('.module.css')&&!name.startsWith('generated/')&&!name.startsWith('curriculum/generated/'));
 for(const name of modules)styles.push(readFileSync(join(src,name),'utf8'));
 const declarations=new Set(Array.from(tokens.matchAll(/(--academy-[a-z0-9-]+)\s*:/g),m=>m[1]));
 assert.ok(declarations.size>=24);
 const references=new Set();
 for(const css of [tokens,...styles])for(const match of css.matchAll(/var\((--academy-[a-z0-9-]+)/g)){
  assert.ok(declarations.has(match[1]),'Undefined '+match[1]);
  references.add(match[1]);
 }
 for(const name of declarations)assert.ok(references.has(name),'Unused semantic token '+name);
 assert.ok(!/--ifm-color-primary\s*:/.test(styles.join('\n')));
 assert.match(tokens,/--academy-touch-target:\s*44px/);
 assert.match(tokens,/\[data-theme='dark'\]/);
});
test('lab viewport and axis palette are independent of reading theme',()=>{
 const tokens=read('tokens.css'),labs=read('laboratory.css');
 for(const name of ['viewport','viewport-text','viewport-overlay','axis-x','axis-y','axis-z']){
  assert.equal(Array.from(tokens.matchAll(new RegExp('--academy-'+name+'\\s*:','g'))).length,1);
  assert.ok(labs.includes('var(--academy-'+name+')'));
 }
});

test('bordered focus is inset and borderless focus remains visible',()=>{
 const css=read('interactions.css'),tokens=read('tokens.css');
 assert.ok(globalStyles().includes(css),'Interaction rules must be in the global cascade');
 assert.match(tokens,/--academy-focus-color:\s*var\(--academy-accent\)/);
 assert.match(css,/:focus-visible\s*\{\s*outline:var\(--academy-focus-width\) solid var\(--academy-focus-color\);\s*outline-offset:0;/);
 assert.match(css,/\):focus-visible\s*\{\s*border-color:var\(--academy-focus-color\);\s*outline:none;\s*box-shadow:inset/);
 assert.match(css,/@media \(forced-colors:active\)/);
 assert.match(css,/\.lab-canvas:focus-visible\s*\{\s*outline-color:var\(--academy-focus-on-viewport\)/);
 assert.doesNotMatch(css,/outline-offset:\s*3px/);
});
