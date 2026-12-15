import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';

// Execute the canonical entry-point body with explicit test doubles.
// Imports and Vite HMR are the only replacements; no GPU or DOM is implied.
const programs=['first-scene','lunar-outpost'].map(id=>{
 const raw=readFileSync(new URL('../../../courses/babylon/examples/'+id+'/src/main.ts',import.meta.url),'utf8');
 const imports=raw.match(/^import .*$/gm);
 assert.equal(imports.length,id==='first-scene'?3:4);
 const body=stripTypeScriptTypes(raw.replace(/^import .*$/gm,'').replaceAll('import.meta.hot','hot'));
 return {id,run:new Function('Engine','createWorld','createOutpost','defaults','document','window','ResizeObserver','hot',body)};
});
function harness(program,failAt){
 const events=[],fault=new Error('injected '+failAt),listeners=new Set();
 const canvas={},status={textContent:''},buttons=[new EventTarget()],controls=Object.fromEntries(['night','door','beacon','wire','reset'].map(k=>[k,new EventTarget()]));
 buttons[0].dataset={view:'front'};
 let callback,resizeCallback,hmr,disconnected=false,liveScene=false,liveEngine=false;
 function hit(name){events.push(name);if(name===failAt)throw fault;}
 class Target extends EventTarget{
  addEventListener(type,fn,opts){
   hit('subscribe:'+type);super.addEventListener(type,fn,opts);listeners.add(fn);
   opts?.signal?.addEventListener('abort',()=>listeners.delete(fn),{once:true});
  }
  removeEventListener(type,fn,opts){super.removeEventListener(type,fn,opts);listeners.delete(fn);}
 }
 const window=new Target(),document=new Target();
 document.visibilityState='visible';
 document.querySelector=selector=>selector==='#renderCanvas'?canvas:selector==='#status'?status:controls[selector.slice(1)]??null;
 document.querySelectorAll=()=>buttons;
 class Engine{
  static isSupported(){return true;}
  constructor(){liveEngine=true;events.push('engine');}
  runRenderLoop(fn){callback=fn;hit('start-loop');}
  stopRenderLoop(fn){if(callback===fn)callback=undefined;hit('stop-loop');}
  resize(){hit('resize');}
  dispose(){liveEngine=false;hit('engine-dispose');}
 }
 const scene={render(){hit('render');},dispose(){liveScene=false;hit('scene-dispose');}};
 const factory=()=>{hit('factory');liveScene=true;return {scene,update(){hit('update');},resetView(){hit('reset-view');}};};
 class ResizeObserver{
  constructor(fn){resizeCallback=fn;hit('observer-create');}
  observe(){hit('observe');}
  disconnect(){disconnected=true;resizeCallback=undefined;hit('disconnect');}
 }
 const hot={dispose(fn){hmr=fn;hit('hmr');}};
 const defaults=()=>({view:'overview',lighting:'day',wireframe:false,doorOpen:false,beacon:true});
 let error;
 try{program.run(Engine,factory,factory,defaults,document,window,ResizeObserver,hot);}catch(e){error=e;}
 return {events,error,status,fault,window,document,buttons,controls,
  render:()=>callback?.(),resize:()=>{window.dispatchEvent(new Event('resize'));resizeCallback?.();},
  dispose:()=>hmr?.(),state:()=>({liveScene,liveEngine,loop:!!callback,listeners:listeners.size,disconnected})};
}
for(const program of programs){
 test(program.id+': normal lifecycle and double cleanup',()=>{
  const h=harness(program);assert.equal(h.error,undefined);
  assert.equal(h.state().liveScene,true);assert.equal(h.state().loop,true);
  h.render();h.resize();assert.ok(h.events.includes('render'));assert.ok(h.events.includes('resize'));
  h.dispose();h.dispose();
  const after=[...h.events];h.render();h.resize();h.window.dispatchEvent(new Event('pagehide'));
  h.buttons[0].dispatchEvent(new Event('click'));h.controls.night.dispatchEvent(new Event('change'));
  assert.deepEqual(h.events,after);assert.equal(h.state().liveScene,false);assert.equal(h.state().liveEngine,false);
  assert.equal(h.state().loop,false);assert.equal(h.state().listeners,0);
  assert.equal(h.events.filter(x=>x==='scene-dispose').length,1);assert.equal(h.events.filter(x=>x==='engine-dispose').length,1);
  assert.ok(h.events.lastIndexOf('stop-loop')<h.events.indexOf('scene-dispose'));
  if(program.id==='lunar-outpost')assert.equal(h.state().disconnected,true);
 });
 const failurePoints=program.id==='first-scene'?['factory','subscribe:resize','subscribe:pagehide','start-loop','hmr']:
 ['factory','observer-create','observe','subscribe:pagehide','subscribe:visibilitychange','hmr','update','resize','start-loop'];
 for(const failAt of failurePoints)test(program.id+': releases startup resources on '+failAt,()=>{
  const h=harness(program,failAt);
  if(program.id==='first-scene')assert.equal(h.error,h.fault);
  else assert.match(h.status.textContent,/Ошибка запуска: injected/);
  assert.equal(h.state().liveEngine,false);assert.equal(h.state().liveScene,false);
  assert.equal(h.state().loop,false);assert.equal(h.state().listeners,0);
  assert.equal(h.events.filter(x=>x==='engine-dispose').length,1);
  assert.equal(h.events.filter(x=>x==='scene-dispose').length,failAt==='factory'?0:1);
  if(program.id==='lunar-outpost'&&!['factory','observer-create'].includes(failAt))assert.equal(h.state().disconnected,true);
 });
 test(program.id+': BFCache pagehide preserves the current instance; ordinary pagehide disposes it',()=>{
  const h=harness(program);assert.equal(h.error,undefined);
  const persisted=new Event('pagehide');Object.defineProperty(persisted,'persisted',{value:true});
  h.window.dispatchEvent(persisted);assert.equal(h.state().liveEngine,true);assert.equal(h.state().liveScene,true);assert.equal(h.state().loop,true);
  const ordinary=new Event('pagehide');Object.defineProperty(ordinary,'persisted',{value:false});
  h.window.dispatchEvent(ordinary);assert.equal(h.state().liveEngine,false);assert.equal(h.state().liveScene,false);assert.equal(h.state().loop,false);assert.equal(h.state().listeners,0);
  h.dispose();assert.equal(h.events.filter(x=>x==='scene-dispose').length,1);assert.equal(h.events.filter(x=>x==='engine-dispose').length,1);
 });
 test(program.id+': Engine is released even when Scene.dispose throws',()=>{
  const h=harness(program,'scene-dispose');assert.throws(()=>h.dispose(),/injected scene-dispose/);
  h.dispose();assert.equal(h.state().liveEngine,false);assert.equal(h.state().loop,false);
  assert.equal(h.events.filter(x=>x==='engine-dispose').length,1);
 });
}
