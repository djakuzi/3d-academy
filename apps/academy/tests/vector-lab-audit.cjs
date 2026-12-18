// Compare actual Babylon marker positions and uploaded line vertices with
// independent arithmetic. Four modes, not just the representative sum route.
const assert=require('node:assert/strict');
const path=require('node:path');
const resource=require('./lab-resource-audit.cjs');
const routes={
 point:'vector3',difference:'position-direction',sum:'vector-add',distance:'distance'
};
const initialA=[1,2,-1],initialB=[2,0,1];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,JSON.stringify({actual:a,expected:b}));
function compare(a,b){assert.equal(a.length,b.length);a.forEach((v,i)=>near(v,b[i]));}
function validate(snapshot,mode,a,b,initial){
 const end=mode==='sum'?a.map((v,i)=>v+b[i]):b;
 const diff=end.map((v,i)=>v-a[i]);
 const showEnd=mode!=='point'&&diff.some(x=>x!==0);
 const o=snapshot.objects;
 assert.equal(snapshot.mode,mode);assert.equal(snapshot.identities,true);
 assert.equal(snapshot.meshCount,initial.meshCount);
 for(const [name,value] of Object.entries(o))assert.equal(value.vertices,initial.objects[name].vertices,name);
 compare(o.A.position,a);compare(o.end.position,end);
 compare(o['O-A'].points,[0,0,0,...a]);compare(o['A-end'].points,[...a,...end]);
 compare(o.components.points,[0,0,0,a[0],0,0,a[0],0,a[2],...a]);
 assert.equal(o.end.enabled,showEnd);assert.equal(o['A-end'].enabled,showEnd);
 assert.equal(o.components.enabled,mode==='point');
 assert.equal(o['O-A-arrow'].enabled,(mode==='point'||mode==='sum')&&a.some(v=>v!==0));
 assert.equal(o['A-end-arrow'].enabled,showEnd&&(mode==='difference'||mode==='sum'));
 assert.equal(o['B-label'].enabled,showEnd&&mode!=='sum');assert.equal(o['C-label'].enabled,showEnd&&mode==='sum');
 compare(o['A-label'].position,[a[0],a[1]+.48,a[2]]);
 if(showEnd)compare(o[mode==='sum'?'C-label':'B-label'].position,[end[0],end[1]+.48,end[2]]);
 // Each updatable arrow line has three vertices; its middle vertex is the tip.
 for(const [name,tip] of [['O-A-arrow',a],['A-end-arrow',end]]){
  const vertices=o[name].points;assert.equal(vertices.length,18);
  compare(vertices.slice(3,6),tip);compare(vertices.slice(12,15),tip);
 }
}
async function auditVectorModes({page,address,output,mode,positionCanvas}){
 const results=[];
 for(const [kind,route] of Object.entries(routes)){
  const url=address+'learn/beginner/beginner-mathematics-'+route+'/';
  assert.equal((await page.goto(url,{waitUntil:'load',timeout:45000})).status(),200);
  const lab=page.getByRole('region',{name:'Vector Laboratory',exact:true});await lab.waitFor({state:'visible'});
  await resource.installLabObserver(page);
  const canvas=lab.locator('.lab-canvas'),start=lab.getByRole('button',{name:'Запустить 3D',exact:true}),stop=lab.getByRole('button',{name:'Остановить 3D',exact:true});
  const capture=async name=>{await positionCanvas(canvas);const file=mode+'-vector-'+kind+'-'+name+'.png';await canvas.screenshot({path:path.join(output,file),animations:'disabled'});return file;};
  const mounted=async(previous=null)=>{
   await start.click();await canvas.waitFor({state:'visible'});
   await lab.locator('.lab-overlay[role=status]').waitFor({state:'hidden',timeout:60000});
   await positionCanvas(canvas);await lab.locator('.lab-canvas[data-rendered=true]').waitFor({state:'visible',timeout:30000});
   return resource.ready(page,previous);
  };
  const lastSnapshot=async id=>(await resource.events(page)).filter(e=>e.id===id&&e.phase==='parameters-applied').at(-1)?.snapshot;
  const waitSnapshot=async(id,a,b)=>{
   const end=kind==='sum'?a.map((v,i)=>v+b[i]):b;
   await page.waitForFunction(({id,a,end})=>{
    const snapshot=window.__qaLabEvents?.filter(e=>e.id===id&&e.phase==='parameters-applied').at(-1)?.snapshot;
    return snapshot&&snapshot.objects.A.position.every((v,i)=>Math.abs(v-a[i])<1e-5)&&snapshot.objects.end.position.every((v,i)=>Math.abs(v-end[i])<1e-5);
   },{id,a,end},{timeout:30000});
   return lastSnapshot(id);
  };
  const setPoint=async(key,values)=>{
   for(const [i,axis] of ['X','Y','Z'].entries()){
    const slider=lab.getByRole('slider',{name:key+' '+axis,exact:true});
    const old=Number(await slider.inputValue());
    const keypress=values[i]>old?'ArrowRight':'ArrowLeft';
    for(let n=0;n<Math.abs(values[i]-old);n++)await slider.press(keypress);
    assert.equal(Number(await slider.inputValue()),values[i]);
   }
  };
  const first=await mounted();
  const baseline=await waitSnapshot(first.id,initialA,initialB);
  validate(baseline,kind,initialA,initialB,baseline);
  await canvas.evaluate(el=>{window.__qaVectorCanvas=el;});
  const states=[];
  const renderedLabels=async(a,b)=>{
   const end=kind==='sum'?a.map((v,i)=>v+b[i]):b;
   await page.waitForFunction(({id,a,end})=>window.__qaLabEvents?.some(e=>e.id===id&&e.phase==='frame-sampled'&&e.snapshot?.labelLayout&&
    e.snapshot.objects.A.position.every((v,i)=>Math.abs(v-a[i])<1e-5)&&e.snapshot.objects.end.position.every((v,i)=>Math.abs(v-end[i])<1e-5)),{id:first.id,a,end},{timeout:30000});
   const samples=(await resource.events(page)).filter(e=>e.id===first.id&&e.phase==='frame-sampled'&&e.snapshot?.labelLayout&&
     e.snapshot.objects.A.position.every((v,i)=>Math.abs(v-a[i])<1e-5)&&e.snapshot.objects.end.position.every((v,i)=>Math.abs(v-end[i])<1e-5));
   const layout=samples.at(-1).snapshot.labelLayout;
   assert.ok(layout.width>0&&layout.height>0);
   for(const box of layout.labels)assert.ok([box.x,box.y,box.halfWidth,box.halfHeight].every(Number.isFinite));
   return layout;
  };
  const check=async(name,a,b)=>{
   await setPoint('A',a);if(kind!=='point')await setPoint('B',b);
   const snapshot=await waitSnapshot(first.id,a,b);validate(snapshot,kind,a,b,baseline);
   const end=kind==='sum'?a.map((v,i)=>v+b[i]):b;
   const delta=end.map((v,i)=>v-a[i]),format=v=>'('+v.join(', ')+')';
   const stats=[format(a),...(kind==='point'?[]:[format(end)]),...(kind==='difference'?[format(delta)]:kind==='distance'?[Math.hypot(...delta).toFixed(3)]:[])];
   assert.deepEqual(await lab.locator('.academy-stat-grid strong').allTextContents(),stats);
   // Wait for actual visible render after parameter changes before capture.
   await positionCanvas(canvas);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await canvas.evaluate(el=>el===window.__qaVectorCanvas),true);
   const layout=await renderedLabels(a,b);
   if(kind==='point'&&name==='negative-z'){
    const o=layout.labels.find(box=>box.name==='O-label'),label=layout.labels.find(box=>box.name==='A-label');
    assert.ok(o&&label,'Both labels must be present in rendered layout');
    assert.equal(layout.obstacles.length,2,'Only A and O markers are visible in point mode');
    for(const box of [o,label])for(const marker of layout.obstacles){
     assert.ok(Math.abs(box.x-marker.x)>=box.halfWidth+marker.halfWidth+3-1e-3||
       Math.abs(box.y-marker.y)>=box.halfHeight+marker.halfHeight+3-1e-3,'Projected glyph must clear visible marker');
    }
    for(const box of [o,label]){
     assert.ok(box.x-box.halfWidth>=-1e-4&&box.x+box.halfWidth<=layout.width+1e-4);
     assert.ok(box.y-box.halfHeight>=-1e-4&&box.y+box.halfHeight<=layout.height+1e-4);
    }
    assert.ok(Math.abs(o.x-label.x)>=o.halfWidth+label.halfWidth+3-1e-3||
      Math.abs(o.y-label.y)>=o.halfHeight+label.halfHeight+3-1e-3,'Projected O/A glyph bounds must not overlap');
   }
   states.push({name,a,b,snapshot,stats,layout,file:await capture(name)});
  };
  if(kind==='point'){await check('changed',[-2,3,1],initialB);await check('negative-z',[2,1,-3],initialB);await check('origin',[0,0,0],initialB);}
  else if(kind==='difference'){
   await check('changed',[-2,1,3],[1,1,-1]);await check('translated',[0,1,3],[3,1,-1]);
   await check('reversed',[3,1,-1],[0,1,3]);await check('zero',[1,1,1],[1,1,1]);
  }else if(kind==='sum'){await check('changed',[-1,1,0],[2,0,1]);await check('zero',[-1,1,0],[0,0,0]);}
  else {await check('changed',[0,0,0],[2,1,2]);await check('translated',[1,-1,1],[3,0,3]);await check('zero',[1,-1,1],[1,-1,1]);}
  await lab.getByRole('button',{name:'Сброс',exact:true}).click();
  const reset=await waitSnapshot(first.id,initialA,initialB);validate(reset,kind,initialA,initialB,baseline);
  const before=await canvas.evaluate(el=>({width:el.clientWidth,buffer:[el.width,el.height],style:el.getAttribute('style')}));
  let resized,resizeFile;
  try{
   await canvas.evaluate((el,w)=>el.style.width=Math.floor(w*.75)+'px',before.width);
   await page.waitForFunction(({id,before})=>window.__qaLabEvents?.some(e=>e.id===id&&e.phase==='resized'&&e.before[0]===before[0]&&e.buffer[0]!==before[0]),{id:first.id,before:before.buffer},{timeout:30000});
   await positionCanvas(canvas);await lab.locator('.lab-canvas[data-rendered=true]').waitFor({state:'visible',timeout:30000});
   resized=await canvas.evaluate(el=>[el.width,el.height]);assert.notEqual(resized[0],before.buffer[0]);
   assert.equal(await canvas.evaluate(el=>el===window.__qaVectorCanvas),true);
   resizeFile=await capture('resized');
  }finally{await canvas.evaluate((el,style)=>{if(style===null)el.removeAttribute('style');else el.setAttribute('style',style);},before.style);}
  await page.waitForFunction(({w,h})=>{const el=document.querySelector('[aria-label="Vector Laboratory"] .lab-canvas');return el?.width===w&&el?.height===h;},{w:before.buffer[0],h:before.buffer[1]},{timeout:30000});
  await positionCanvas(canvas);await lab.locator('.lab-canvas[data-rendered=true]').waitFor({state:'visible',timeout:30000});
  const restoredFile=await capture('restored');await stop.click();assert.equal(await canvas.count(),0);
  const release=await resource.released(page,first.id);
  const second=await mounted(first.id);assert.notEqual(second.id,first.id);assert.equal(await canvas.evaluate(el=>el!==window.__qaVectorCanvas),true);
  const reopened=await waitSnapshot(second.id,initialA,initialB);validate(reopened,kind,initialA,initialB,baseline);
  await stop.click();assert.equal(await canvas.count(),0);const secondRelease=await resource.released(page,second.id);
  results.push({kind,route,baseline,states,reset,resize:{before:before.buffer,resized,resizeFile,restoredFile},release,reopened,secondRelease,events:await resource.events(page)});
  await page.evaluate(()=>delete window.__qaVectorCanvas);
 }
 return results;
}
module.exports={auditVectorModes,validate};
