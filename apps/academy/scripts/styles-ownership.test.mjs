import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

const root=new URL('../src/styles/',import.meta.url);
const read=name=>readFileSync(new URL(name,root),'utf8');
const order=[
 "tokens.css",
 "laboratory.css",
 "platform.css",
 "learning-base.css",
 "sidebar.css",
 "catalog.css",
 "lesson.css",
 "responsive.css",
 "home.css",
 "roadmap.css",
 "interactions.css",
 "pwa-panel.css",
 "learning-refinements.css",
 "installation.css"
];

test('global stylesheet is an explicit ordered entry, with every global CSS file loaded once',()=>{
 const expected=order.map(name=>"@import './"+name+"';").join('\n')+'\n';
 assert.equal(read('custom.css'),expected,'preserve cascade order; review intentional changes to the entry');
 assert.equal(new Set(order).size,order.length);
 assert.deepEqual(readdirSync(root).filter(name=>name.endsWith('.css')).sort(),['custom.css',...order].sort());
 for(const name of order){
  const content=read(name);
  assert.ok(content.trim().length,name+' must not be an empty stylesheet');
  assert.doesNotMatch(content,/^\s*@import\b/m,name+' nested import hides cascade order');
 }
});
test('font registration and semantic token definitions have a single owner',()=>{
 const definitions=/(?:^|[;{\s])--academy-[a-z0-9-]+\s*:/g;
 assert.match(read('tokens.css'),/@font-face\s*\{/);
 assert.match(read('tokens.css'),/--academy-touch-target:\s*44px/);
 for(const name of order.filter(name=>name!=='tokens.css')){
  const content=read(name);
  assert.doesNotMatch(content,/@font-face\s*\{/);
  assert.deepEqual(content.match(definitions)??[],[],name+' must consume shared tokens, not redefine them');
 }
});

test('learning version presentation owns local geometry while retaining shared interaction hooks',()=>{
 const component=readFileSync(new URL('../src/shared/LearningVersionView.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/shared/LearningVersionView.module.css',import.meta.url),'utf8');
 assert.match(component,/import styles from '\.\/LearningVersionView\.module\.css';/);
 assert.ok(component.includes('academy-learning-version ${styles.version}'));
 assert.ok(component.includes('academy-version-link ${styles.link}'));
 assert.match(css,/\.version\s*\{/);
 assert.match(css,/\.link\s*\{/);
 assert.match(css,/@media \(max-width:480px\)/);
 assert.doesNotMatch(css,/@font-face\s*\{|--academy-[a-z0-9-]+\s*:|:global\(/);
 for(const name of order)assert.doesNotMatch(read(name),/^\s*\.academy-(?:learning-version|version-link)\s*\{/m,name+' duplicates local geometry');
 assert.match(read('interactions.css'),/\.academy-version-link/);
});

test('lesson navigation owns local layout and preserves shared interaction selectors',()=>{
 const component=readFileSync(new URL('../src/features/navigation/LessonNavigation.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/features/navigation/LessonNavigation.module.css',import.meta.url),'utf8');
 assert.ok(component.includes("import styles from './LessonNavigation.module.css';"));
 assert.ok(component.includes('academy-lesson-nav ${styles.navigation}'));
 assert.ok(component.includes('academy-lesson-nav-grid ${styles.grid}'));
 assert.match(css,/\.grid\s+a:hover/);
 assert.match(css,/@media \(max-width:480px\)/);
 assert.doesNotMatch(css,/@font-face\s*\{|--academy-[a-z0-9-]+\s*:|:global\(/);
 for(const name of order.filter(name=>name!=='interactions.css'))assert.doesNotMatch(read(name),/\.academy-lesson-nav(?:-grid)?\b/,name+' duplicates navigation styles');
 assert.match(read('interactions.css'),/\.academy-lesson-nav-grid a/);
});
test('course progress owns a shared local stylesheet for loading, unavailable and loaded cards',()=>{
 const base=new URL('../src/features/progress/',import.meta.url);
 const css=readFileSync(new URL('CourseCardProgress.module.css',base),'utf8');
 for(const name of ['CourseCardProgress.tsx','CourseProgressStatus.tsx']){
  const source=readFileSync(new URL(name,base),'utf8');
  assert.ok(source.includes("import styles from './CourseCardProgress.module.css';"));
  assert.ok(source.includes('academy-course-progress ${styles.panel}'));
 }
 for(const state of ['loading','error','unavailable'])assert.ok(css.includes('[data-state="'+state+'"]'));
 assert.match(css,/@media \(max-width:560px\)/);
 assert.doesNotMatch(css,/@font-face\s*\{|--academy-[a-z0-9-]+\s*:|:global\(/);
 for(const name of order)assert.doesNotMatch(read(name),/\.academy-course-(?:progress|count|next)\b/,name+' duplicates progress styles');
});
