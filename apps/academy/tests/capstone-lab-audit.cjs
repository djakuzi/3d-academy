// Capstone reference scenes are not the independent learner submissions.
const assert=require('node:assert/strict');
const resource=require('./lab-resource-audit.cjs');
const {setSlider,capture,resizeAndRestore}=require('./geometry-transform-lab-audit.cjs');
const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-5,a+' != '+b);
const vec=(a,b)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>near(v,b[i]));};
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
async function sample(args,validate){
 const page=args.canvas.page();await args.positionCanvas(args.canvas);
 const read=async()=>(await resource.events(page)).filter(e=>e.id===args.id&&e.phase==='frame-sampled').at(-1);
 const first=(await read())?.frames??0,deadline=Date.now()+30000;
 let frame,error;
 do{
  frame=await read();
  if(frame?.frames>first)try{assert.equal(frame.loops,1);validate(frame.snapshot);return frame;}catch(e){error=e;}
  await page.waitForTimeout(100);
 }while(Date.now()<deadline);
 throw new Error('No matching capstone frame: '+String(error)+' '+JSON.stringify(frame));
}
async function auditRelayRuntime(args){
 const {lab}=args,states=[];
 const initial={baseWidth:4,towerHeight:1.5,towerX:-1.5,roofWidth:2,roofY:2.8,alpha:-90,beta:75,radius:9,key:.5,fill:0,azimuth:45,bodyColor:'#bb7555',beacon:false};
 const reference={baseWidth:6,towerHeight:2.5,towerX:1.75,roofWidth:2.8,roofY:2.55,alpha:-60,beta:55,radius:12,key:1,fill:.35,azimuth:-45,bodyColor:'#527f96',beacon:true};
 const work={...initial};
 let expected=work,baseline;
 function validate(s){
  const p=expected;
  assert.equal(s.identities,true);assert.equal(s.meshCount,9);assert.equal(s.lightCount,2);assert.equal(s.cameraCount,1);assert.equal(s.input,false);
  vec(s.camera,[p.alpha*Math.PI/180,p.beta*Math.PI/180,p.radius]);vec(s.target,[0,1.2,0]);near(s.fov,.8);
  vec(s.light,[p.key,p.fill]);vec(s.direction,[Math.sin(p.azimuth*Math.PI/180)/Math.SQRT2,-1/Math.SQRT2,Math.cos(p.azimuth*Math.PI/180)/Math.SQRT2]);vec(s.bodyColor,rgb(p.bodyColor));
  if(baseline)assert.deepEqual(s.parts.map(m=>[m.id,m.name,m.vertices,m.indices]),baseline.parts.map(m=>[m.id,m.name,m.vertices,m.indices]));
  const part=(name,min,max,enabled=true)=>{const m=s.parts.find(m=>m.name===name);assert.ok(m,name);vec(m.min,min);vec(m.max,max);assert.equal(m.enabled,enabled);};
  part('base',[-p.baseWidth/2,0,-2],[p.baseWidth/2,.4,2]);
  part('body',[-1.2,.4,-1.2],[1.2,2.4,1.2]);
  part('roof',[-p.roofWidth/2,p.roofY-.15,-p.roofWidth/2],[p.roofWidth/2,p.roofY+.15,p.roofWidth/2]);
  part('tower',[p.towerX-.3,.4,-.3],[p.towerX+.3,.4+p.towerHeight,.3]);
  // Use exact center and vertical support for the sphere; discrete latitude
  // rings need not have exact analytic extrema along every horizontal axis.
  const b=s.parts.find(m=>m.name==='beacon');assert.ok(b);
  near((b.min[0]+b.max[0])/2,p.towerX);near(b.min[1],.4+p.towerHeight);near(b.max[1],.8+p.towerHeight);assert.equal(b.enabled,p.beacon);
 }
 const record=async name=>{const frame=await sample(args,validate);baseline??=frame.snapshot;states.push({name,expected:{...expected},frame,file:await capture(args,'relay-runtime-'+name)});return frame.snapshot;};
 const slider=async(key,label,value)=>{await setSlider(lab,label,value);work[key]=value;};
 const reset=lab.getByRole('button',{name:'Сброс',exact:true});
 await record('initial');
 await slider('baseWidth','Ширина платформы',6);
 await slider('towerHeight','Высота мачты',2.5);
 await slider('towerX','Мачта X',1.75);
 await slider('roofWidth','Сторона крыши',2.8);
 await slider('roofY','Крыша Y',2.55);
 const edited=await record('geometry');
 const beforeControls=await lab.locator('.lab-controls input,.lab-controls select').evaluateAll(nodes=>nodes.map(n=>n.type==='checkbox'?n.checked:n.value));
 await lab.getByRole('button',{name:'Эталон',exact:true}).click();expected=reference;
 const ref=await record('reference');
 assert.equal(await lab.locator('.lab-controls input:enabled,.lab-controls select:enabled').count(),0);
 await lab.getByRole('button',{name:'Моя сцена',exact:true}).click();expected=work;
 const returned=await record('working-restored');assert.deepEqual(returned,edited);
 assert.deepEqual(await lab.locator('.lab-controls input,.lab-controls select').evaluateAll(nodes=>nodes.map(n=>n.type==='checkbox'?n.checked:n.value)),beforeControls);
 await slider('alpha','Alpha камеры',-60);await slider('beta','Beta камеры',55);await slider('radius','Радиус камеры',12);
 await slider('key','Основной свет',1);await slider('fill','Заполняющий свет',.35);await slider('azimuth','Азимут света',-45);
 await lab.getByRole('combobox',{name:'Цвет корпуса',exact:true}).selectOption('#527f96');work.bodyColor='#527f96';
 await lab.getByRole('checkbox',{name:'Маяк',exact:true}).check();work.beacon=true;
 const solved=await record('solved');assert.deepEqual(solved,ref);
 await lab.getByRole('button',{name:'Проверить композицию',exact:true}).click();
 await lab.getByRole('status').filter({hasText:'Выполнено 14 из 14 требований.'}).waitFor();
 const resize=await resizeAndRestore(args,args.id,'relay-runtime-solved');
 const restored=await record('resized-restored');assert.deepEqual(restored,solved);
 await reset.click();Object.assign(work,initial);await record('reset');
 return {states,resize};
}
async function auditOutpostRuntime(args){
 const {lab}=args,states=[],p={view:'overview',night:false,door:false,beacon:true,wire:false};
 const views={overview:[-65,47,25],front:[-90,78,27],top:[-90,12,30]};
 let baseline;
 function validate(s){
  assert.equal(s.identities,true);assert.equal(s.meshCount,47);assert.equal(s.cameraCount,1);assert.equal(s.lightCount,3);
  const [a,b,r]=views[p.view];vec(s.camera,[a*Math.PI/180,b*Math.PI/180,r]);vec(s.target,[0,1.1,0]);
  vec(s.light,p.night?[.13,.32,2]:[1.05,.38,0]);near(s.doorAngle,p.door?Math.PI/2:0);
  vec(s.pivot,[-3.45,1.3,-1.6]);assert.equal(s.apertureHit,p.door?'habitat-rear':'airlock');
  assert.equal(s.beacon,p.beacon);vec(s.emissive,[.95,.42,.055]);near(s.glassAlpha,.6);
  assert.deepEqual(s.wire,Array(7).fill(p.wire));assert.equal(s.terrainWire,false);
  assert.equal(s.wireEmissive.length,6);for(const rgb of s.wireEmissive)vec(rgb,p.wire?[.38,.48,.58]:[0,0,0]);vec(s.terrainEmissive,[0,0,0]);
  if(baseline)assert.deepEqual(s.parts,baseline.parts);
 }
 const record=async name=>{const frame=await sample(args,validate);baseline??=frame.snapshot;states.push({name,expected:{...p},frame,file:await capture(args,'outpost-runtime-'+name)});return frame.snapshot;};
 const choose=async(key,value,label)=>{await lab.getByRole('button',{name:label,exact:true}).click();p[key]=value;};
 const toggle=async(key,value,label)=>{await lab.getByRole('checkbox',{name:label,exact:true}).setChecked(value);p[key]=value;};
 await record('initial');
 await choose('view','front','Фасад');await record('front-closed');
 await toggle('door',true,'Открыть шлюз');await record('front-open');
 await choose('view','top','Сверху');await record('top-open');
 await choose('view','overview','Обзор');await choose('night',true,'Ночь');await record('night');
 await toggle('beacon',false,'Маяк');await record('beacon-off');
 await toggle('wire',true,'Wireframe');const wire=await record('wire');
 const resize=await resizeAndRestore(args,args.id,'outpost-runtime-wire');
 const restored=await record('resized-restored');assert.deepEqual(restored,wire);
 await choose('night',false,'День');await record('wire-day');
 await choose('night',true,'Ночь');assert.deepEqual(await record('wire-night-return'),wire);
 await toggle('wire',false,'Wireframe');await record('night-solid-restored');
 await lab.getByRole('button',{name:'Сброс',exact:true}).click();
 Object.assign(p,{view:'overview',night:false,door:false,beacon:true,wire:false});await record('reset');
 return {states,resize};
}
module.exports={auditRelayRuntime,auditOutpostRuntime};
