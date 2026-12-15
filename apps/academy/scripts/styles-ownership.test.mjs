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
 "learning-visuals.css"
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

test('directory cards own layout and local interactions without importing course runtime',()=>{
 const base=new URL('../src/components/platform/',import.meta.url);
 const component=readFileSync(new URL('CourseDirectoryCards.tsx',base),'utf8');
 const css=readFileSync(new URL('CourseDirectoryCards.module.css',base),'utf8');
 assert.ok(component.includes("import styles from './CourseDirectoryCards.module.css';"));
 for(const [marker,local] of [['academy-course-directory','directory'],['academy-course-card-intro','intro'],['academy-course-meta','meta'],['academy-course-overview-link','overviewLink']])
  assert.ok(component.includes(marker+' ${styles.'+local+'}'));
 const wrapper=css.match(/\.directory > article\s*\{([^}]*)\}/)?.[1];
 assert.ok(wrapper,'directory article layout must exist');
 for(const property of ['padding','border','border-radius','background'])assert.doesNotMatch(wrapper,new RegExp('(?:^|\\n)\\s*'+property+'\\s*:'),'outer directory wrapper must not draw a card: '+property);
 assert.match(css,/\.intro\s*\{[^}]*padding:[^;]+;[^}]*border:1px solid var\(--academy-border\)/s,'course overview remains an independent card');
 for(const marker of ['article:only-child',':global(.button):focus-visible','forced-colors:active','max-width:560px','min-width:761px'])assert.ok(css.includes(marker),marker);
 assert.doesNotMatch(css,/@font-face\\s*\\{|--academy-[a-z0-9-]+\\s*:/);
 assert.ok([...css.matchAll(/:global\(([^)]+)\)/g)].every(m=>m[1]==='.button'));
 for(const name of order)assert.doesNotMatch(read(name),/\.academy-course-(?:directory|card-intro|meta|overview-link)\b/,name+' duplicates directory styles');
});
test('native install dialog owns its presentation and navbar installation remains independent',()=>{
 const base=new URL('../src/theme/Root/',import.meta.url);
 const component=readFileSync(new URL('index.tsx',base),'utf8');
 const css=readFileSync(new URL('InstallOffer.module.css',base),'utf8');
 assert.ok(component.includes("import installStyles from './InstallOffer.module.css';"));
 for(const [marker,local] of [['academy-install-dialog','dialog'],['academy-install-panel','panel'],['academy-install-close','close']])
  assert.ok(component.includes(marker+' ${installStyles.'+local+'}'));
 for(const marker of ['.dialog::backdrop','.dialog[open]','max-width: 760px','prefers-reduced-motion:reduce','safe-area-inset-bottom'])assert.ok(css.includes(marker),marker);
 assert.doesNotMatch(css,/@font-face\s*\{|--academy-[a-z0-9-]+\s*:/);
 assert.ok([...css.matchAll(/:global\(([^)]+)\)/g)].every(m=>m[1]==='.button'));
 for(const name of order)assert.doesNotMatch(read(name),/\.academy-install-(?:dialog|panel|close)\b/,name+' duplicates dialog styles');
 const navbar=readFileSync(new URL('../src/theme/NavbarItem/InstallNavbarItem.module.css',import.meta.url),'utf8');
 assert.match(navbar,/\.install\s*\{/);
});

test('installation and offline download panel owns its local styles independently of the global PWA notice',()=>{
 const base=new URL('../src/components/education/',import.meta.url);
 const component=readFileSync(new URL('InstallApplication.tsx',base),'utf8');
 const css=readFileSync(new URL('InstallApplication.module.css',base),'utf8');
 assert.ok(component.includes("import styles from './InstallApplication.module.css';"));
 for(const [marker,local] of [['academy-pwa-panel','panel'],['academy-pwa-instructions','instructions'],['academy-pwa-methods','methods'],['academy-pwa-download','download']])
  assert.ok(component.includes(marker+' ${styles.'+local+'}'));
 for(const marker of ['.panel :global(.button)','.download progress','max-width:760px','min-height:var(--academy-touch-target)','.instructions summary'])assert.ok(css.includes(marker),marker);
 assert.doesNotMatch(css,/@font-face\s*\{|--academy-[a-z0-9-]+\s*:|\.academy-pwa-notice/);
 assert.ok([...css.matchAll(/:global\(([^)]+)\)/g)].every(m=>m[1]==='.button'));
 const root=new URL('../src/theme/Root/',import.meta.url);
 const notice=readFileSync(new URL('PwaNotice.module.css',root),'utf8');
 const entry=readFileSync(new URL('index.tsx',root),'utf8');
 assert.ok(entry.includes("import noticeStyles from './PwaNotice.module.css';"));
 assert.ok(entry.includes('academy-pwa-notice ${noticeStyles.notice}'));
 assert.match(notice,/\.notice :global\(\.button\)/);
 assert.match(notice,/\.notice \{/);
 assert.doesNotMatch(notice,/@font-face\s*\{|--academy-[a-z0-9-]+\s*:/);
 assert.ok([...notice.matchAll(/:global\(([^)]+)\)/g)].every(m=>m[1]==='.button'));
 for(const name of order)assert.doesNotMatch(read(name),/\.academy-pwa-(?:panel|download|instructions|methods|notice)\b/,name+' duplicates PWA presentation');
});

test('navbar install action owns local styling for desktop and mobile',()=>{
 const base=new URL('../src/theme/NavbarItem/',import.meta.url);
 const component=readFileSync(new URL('ComponentTypes.tsx',base),'utf8');
 const css=readFileSync(new URL('InstallNavbarItem.module.css',base),'utf8');
 assert.ok(component.includes("import styles from './InstallNavbarItem.module.css';"));
 assert.ok(component.includes("'menu__link academy-install-nav':'navbar__item navbar__link academy-install-nav'"));
 assert.ok(component.includes("+' '+styles.install"));
 assert.match(css,/:global\(\.menu__link\)\.install\s*\{/);
 assert.match(css,/\.install:focus-visible/);
 assert.match(css,/min-height:var\(--academy-touch-target\)/);
 assert.doesNotMatch(css,/@font-face\s*\{|--academy-[a-z0-9-]+\s*:/);
 assert.deepEqual([...css.matchAll(/:global\(([^)]+)\)/g)].map(m=>m[1]),['.menu__link']);
 for(const name of order)assert.doesNotMatch(read(name),/\.academy-install-nav\b/,name+' duplicates install action styles');
});
test('expanded disclosure interaction stays at the end of the interaction stylesheet',()=>{
 const css=read('interactions.css');
 assert.ok(css.trimEnd().endsWith('.academy-module-toggle[aria-expanded=true] { border-end-start-radius:0; border-end-end-radius:0; --module-track:var(--academy-progress-hover-track); }'));
 assert.doesNotMatch(read('learning-visuals.css'),/\.academy-module-toggle\b/);
});
