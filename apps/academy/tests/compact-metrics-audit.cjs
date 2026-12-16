const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const cases=[
 {id:'camera',suffix:'cameras-fov',name:'Camera Simulator',count:6},
 {id:'material',suffix:'materials-diffuse',name:'Material Studio',count:6},
 {id:'relay',suffix:'practice-reproduce',name:'Relay Workshop',count:4,groups:[['geometry',3],['architecture',2],['camera',3],['lighting',3],['appearance',2]]},
 {id:'relay-composition',suffix:'practice-geometry-composition',name:'Relay Workshop',count:3,groups:[['geometry',3]],extra:true},
 {id:'relay-architecture',suffix:'practice-architecture-scene',name:'Relay Workshop',count:4,groups:[['geometry',3],['architecture',2]],extra:true},
 {id:'relay-presentation',suffix:'practice-camera-light-practice',name:'Relay Workshop',count:4,groups:[['camera',3],['lighting',3]],extra:true}
];
const modes=[
 {width:320,height:720,theme:'light',mobile:true},
 {width:320,height:720,theme:'dark',mobile:true},
 {width:390,height:844,theme:'light',mobile:true},
 {width:390,height:844,theme:'dark',mobile:true},
 {width:823,height:1000,theme:'light',mobile:false},
 {width:823,height:1000,theme:'dark',mobile:false},
 {width:1440,height:1000,theme:'light',mobile:false},
 {width:1440,height:1000,theme:'dark',mobile:false}
];
const casesFor=mode=>cases.filter(entry=>!entry.extra||(mode.width===390&&mode.theme==='light')||(mode.width===1440&&mode.theme==='dark'));
async function auditRelayGroups(lab,entry,mode){
 const groups=lab.locator('.relay-control-groups > fieldset');
 const data=await groups.evaluateAll(nodes=>nodes.map(node=>{
  const r=node.getBoundingClientRect();
  const inputs=[...node.querySelectorAll('input,select')];
  return {id:node.dataset.relayGroup,legend:node.querySelector('legend')?.textContent,
   height:r.height,controls:inputs.map(input=>{
    const b=input.getBoundingClientRect(),style=getComputedStyle(input);
    return {name:input.getAttribute('aria-label')||input.closest('label')?.textContent?.trim(),
     type:input.type,height:b.height,width:b.width,visible:style.visibility==='visible'&&b.width>0&&b.height>0,
     inside:b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1};
   })};
 }));
 assert.deepEqual(data.map(g=>[g.id,g.controls.length]),entry.groups,'Task-specific parameter groups');
 assert.ok(data.every(g=>g.legend&&g.controls.every(c=>c.name&&c.visible&&c.inside)));
 assert.equal(await lab.locator('.lab-controls input,.lab-controls select').count(),entry.groups.reduce((n,g)=>n+g[1],0));
 const layout=await lab.evaluate(el=>{
  const bounds=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
  const observation=el.querySelector('.relay-observation'),viewport=observation.querySelector('.lab-viewport'),diagnostics=observation.querySelector('.relay-diagnostics'),plan=diagnostics.querySelector('.relay-plan svg'),metrics=diagnostics.querySelector('.academy-stat-grid'),controls=el.querySelector('.relay-control-groups');
  return {viewport:bounds(viewport),diagnostics:bounds(diagnostics),metrics:bounds(metrics),plan:bounds(plan),controls:bounds(controls),observation:bounds(observation),plans:el.querySelectorAll('.relay-plan svg').length,metricGroups:el.querySelectorAll('.academy-stat-grid').length};
 });
 assert.equal(layout.plans,1);assert.equal(layout.metricGroups,1);
 assert.ok(layout.diagnostics.top>=layout.viewport.bottom-1&&layout.diagnostics.top-layout.viewport.bottom<=16,'Diagnostics must immediately follow scene');
 assert.ok(layout.plan.width>0&&layout.plan.height>0&&layout.plan.left>=layout.diagnostics.left-1&&layout.plan.right<=layout.diagnostics.right+1);
 assert.ok(layout.plan.top>=layout.metrics.bottom-1,'Plan follows working-scene readouts');
 if(mode.mobile)assert.ok(layout.controls.top>=layout.observation.bottom-1&&layout.controls.top-layout.observation.bottom<=24,'Controls follow compact observation group');
 else assert.ok(layout.controls.left>=layout.observation.right-1&&Math.abs(layout.controls.top-layout.observation.top)<=1,'Desktop controls stay beside scene');
 const slider=lab.locator('.lab-controls input[type=range]').first();
 const baseline=await slider.inputValue();
 const code=lab.locator('.lab-code pre code');
 const baselineCode=await code.innerText();
 const end=await slider.getAttribute('max');
 await slider.press(baseline===end?'Home':'End');
 assert.notEqual(await slider.inputValue(),baseline,'Keyboard control remains functional');
 assert.notEqual(await code.innerText(),baselineCode,'Code reflects edited parameter');
 await lab.getByRole('button',{name:'Сброс',exact:true}).click();
 assert.equal(await slider.inputValue(),baseline);
 assert.equal(await code.innerText(),baselineCode);
 if(entry.id==='relay'){
  const controls=lab.locator('.lab-controls input,.lab-controls select');
  const snapshot=()=>controls.evaluateAll(nodes=>nodes.map(n=>n.type==='checkbox'?n.checked:n.value));
  const before=await snapshot();
  const marker=lab.getByRole('img',{name:'Масштабный план станции сверху',exact:true}).locator('circle');
  const workingMarker=await marker.getAttribute('cx');
  const metrics=lab.locator('.relay-diagnostics .academy-stat-grid');
  const workingMetrics=await metrics.innerText();
  await lab.getByRole('button',{name:'Эталон',exact:true}).click();
  assert.equal(Number(await marker.getAttribute('cx')),212.5);
  assert.notEqual(await marker.getAttribute('cx'),workingMarker);
  assert.equal(await metrics.innerText(),workingMetrics,'Reference must not replace working clearances');
  assert.equal(await code.innerText(),baselineCode);
  assert.equal(await lab.locator('.lab-controls input:enabled,.lab-controls select:enabled').count(),0);
  await lab.getByRole('button',{name:'Моя сцена',exact:true}).click();
  assert.deepEqual(await snapshot(),before);
  assert.equal(await marker.getAttribute('cx'),workingMarker);
  assert.equal(await metrics.innerText(),workingMetrics);
  assert.equal(await lab.locator('.lab-controls input:enabled,.lab-controls select:enabled').count(),before.length);
 }
 return {groups:data,layout};
}
async function auditCompactMetrics(browser,address,output){
 await fs.mkdir(output,{recursive:true});
 const report={sha:process.env.GITHUB_SHA||null,rows:[]};
 try{
  for(const mode of modes){
   const context=await browser.newContext({viewport:{width:mode.width,height:mode.height},deviceScaleFactor:1,isMobile:mode.mobile,hasTouch:mode.mobile,colorScheme:mode.theme,reducedMotion:'reduce'});
   await context.addInitScript(theme=>localStorage.setItem('theme',theme),mode.theme);
   const page=await context.newPage();let errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   try{
    for(const entry of casesFor(mode)){
     errors=[];
     const row={...mode,case:entry.id};report.rows.push(row);
     const prefix=mode.width+'-'+mode.theme+'-'+entry.id;
     try{
      assert.equal((await page.goto(address+'courses/babylon/learn/beginner/beginner-'+entry.suffix+'/',{waitUntil:'load',timeout:45000})).status(),200);
      await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,mode.theme);
      await page.evaluate(()=>document.fonts.ready);
      const lab=page.getByRole('region',{name:entry.name,exact:true});
      await lab.waitFor({state:'visible'});
      assert.equal(await lab.getAttribute('data-lab-layout'),'compact-metrics');
      assert.equal(await lab.locator('.lab-canvas').count(),0,'No GPU startup for readout checks');
      const cards=lab.locator('.academy-stat-grid > div');
      assert.equal(await cards.count(),entry.count,'All numeric readouts must remain present');
      row.layout=await lab.evaluate(el=>{
       const bounds=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
       const detail=node=>({text:node.textContent.trim(),...bounds(node),overflow:node.scrollWidth>node.clientWidth+1,visible:getComputedStyle(node).visibility==='visible',font:parseFloat(getComputedStyle(node).fontSize)});
       const groups=[...el.querySelectorAll('.academy-stat-grid')];
       return {height:bounds(el).height,readoutHeight:groups.reduce((sum,node)=>sum+bounds(node).height,0),
        overflow:document.documentElement.scrollWidth>innerWidth+1,
        controls:[...el.querySelectorAll('.lab-controls input[type=range]')].map(node=>bounds(node).height),
        cards:groups.flatMap(group=>[...group.children].map(card=>{
         const value=card.querySelector(':scope > strong'),label=card.querySelector(':scope > span');
         return {display:getComputedStyle(card).display,...bounds(card),value:detail(value),label:detail(label)};
        }))};
      });
      assert.equal(row.layout.overflow,false);
      assert.equal(row.layout.cards.length,entry.count);
      for(const card of row.layout.cards){
       assert.ok(card.width>0&&card.height>0);
       for(const part of [card.value,card.label]){
        assert.ok(part.text&&part.visible&&part.width>0&&part.height>0&&!part.overflow,'A readout is clipped or missing: '+part.text);
        assert.ok(part.left>=card.left-1&&part.right<=card.right+1&&part.top>=card.top-1&&part.bottom<=card.bottom+1,'Readout outside card');
       }
       if(mode.mobile){
        assert.equal(card.display,'grid');
        assert.ok(card.value.right<=card.label.left+1,'Metric value overlaps its description');
        assert.ok(card.value.font>=16&&card.label.font>=14,'Keep readable numeric values and labels');
       }else{
        assert.equal(card.display,'block','Desktop readout layout must remain unchanged');
        assert.ok(card.value.height<=card.value.font*1.6,'Desktop metric values must stay on one line: '+card.value.text);
        assert.ok(card.value.font>=16,'Keep desktop numeric values readable');
       }
      }
      assert.ok(row.layout.controls.length>0);
      if(mode.mobile)assert.ok(row.layout.controls.every(height=>height>=43.5),'Preserve 44px range controls');
      if(entry.id==='material'||entry.groups){
       assert.equal(await lab.getAttribute('data-lab-density'),'compact-controls');
       row.controlDensity=await lab.locator('.lab-controls').evaluate(panel=>{
        const bounds=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
        const sliders=[...panel.querySelectorAll('.lab-slider')].map(label=>{
         const input=label.querySelector('input'),caption=label.querySelector('span');
         return {label:bounds(label),input:bounds(input),caption:bounds(caption),columns:getComputedStyle(label).gridTemplateColumns};
        });
        return {contentWidth:panel.clientWidth-parseFloat(getComputedStyle(panel).paddingLeft)-parseFloat(getComputedStyle(panel).paddingRight),sliders,
         inputs:[...panel.querySelectorAll('input,select')].map(node=>({name:node.getAttribute('aria-label')||node.closest('label')?.textContent?.trim(),type:node.type,...bounds(node)})),
         overflow:panel.scrollWidth>panel.clientWidth+1};
       });
       assert.equal(row.controlDensity.overflow,false);
       assert.ok(row.controlDensity.inputs.every(input=>input.name&&input.width>0&&input.height>0));
       if(mode.mobile)for(const {label,input,caption,columns} of row.controlDensity.sliders){
        assert.ok(input.height>=43.5&&input.width>=80,'Preserve usable range input');
        assert.ok(input.left>=label.left-1&&input.right<=label.right+1&&input.bottom<=label.bottom+1);
        assert.ok(caption.left>=label.left-1&&caption.right<=label.right+1);
        assert.ok(input.left>=caption.right-1||input.top>=caption.bottom-1,'Caption overlaps slider');
        if(columns.split(' ').length===2)assert.ok(input.left>=caption.right-1,'Inline slider is not separated from caption');
       }
       if(entry.id==='material'){
        assert.equal(row.controlDensity.inputs.length,11,'All material parameters remain available');
        assert.deepEqual(row.controlDensity.inputs.slice(0,3).map(input=>input.name),['Diffuse Color','Цвет источника','Основной свет'],'Current experiment leads the DOM and keyboard order');
       }
      }
      if(entry.groups){
       const relay=await auditRelayGroups(lab,entry,mode);row.groups=relay.groups;row.observation=relay.layout;
       const panel=lab.locator('.relay-control-groups');
       await panel.evaluate(el=>{
        const nav=document.querySelector('.navbar');
        window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-Math.max(0,nav?.getBoundingClientRect().bottom||0)-12,behavior:'instant'});
       });
       await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
       row.controlsFile=prefix+'-control-groups.png';
       await page.screenshot({path:path.join(output,row.controlsFile),animations:'disabled'});
      }
      const group=lab.locator('.academy-stat-grid').first();
      await group.evaluate(el=>{
       const nav=document.querySelector('.navbar');
       window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-Math.max(0,nav?.getBoundingClientRect().bottom||0)-12,behavior:'instant'});
      });
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      row.file=prefix+'-readouts.png';
      await page.screenshot({path:path.join(output,row.file),animations:'disabled'});
      assert.deepEqual(errors,[]);
      row.success=true;
     }catch(error){
      row.error=String(error.stack||error);
      try{row.failure=prefix+'-failure.png';await page.screenshot({path:path.join(output,row.failure)});}catch{}
      throw error;
     }
    }
   }finally{await context.close();}
  }
 }finally{await fs.writeFile(path.join(output,'compact-metrics.json'),JSON.stringify(report,null,2)+'\n');}
 assert.equal(report.rows.filter(row=>row.success).length,modes.reduce((sum,mode)=>sum+casesFor(mode).length,0));
 console.log('Compact laboratory metrics: '+report.rows.length+' layout cases passed.');
}
module.exports={auditCompactMetrics};
