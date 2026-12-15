// Read actual scene state after completed frames, not a duplicate UI model.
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
 throw new Error('No matching completed frame: '+String(error)+' '+JSON.stringify(frame));
}
async function auditLightRuntime(args){
 const {lab}=args,states=[];
 const expected={kind:'directional',enabled:true,fill:true,intensity:1,azimuth:0,x:0,height:4,range:10,angle:55,exponent:2,color:'#ffffff',ground:'#303a50'};
 let baseline;
 function validate(s){
  const p=expected,a=p.azimuth*Math.PI/180,d=[Math.sin(a)/Math.SQRT2,-1/Math.SQRT2,Math.cos(a)/Math.SQRT2],position=[p.x,p.height,-2];
  assert.equal(s.identities,true);assert.equal(s.meshes,6);assert.equal(s.lights,5);
  vec(s.neutral,[.72,.72,.72]);vec(s.specular,[0,0,0]);
  if(baseline)assert.deepEqual(s.world,baseline.world);
  for(const [name,l] of Object.entries(s.key)){
   assert.equal(l.enabled,name===p.kind&&p.enabled);near(l.intensity,p.intensity);vec(l.diffuse,rgb(p.color));vec(l.specular,[0,0,0]);
   if(baseline)assert.equal(l.id,baseline.key[name].id);
  }
  assert.equal(s.fill.enabled,p.fill);near(s.fill.intensity,.25);vec(s.fill.diffuse,[.55,.7,1]);
  if(baseline)assert.equal(s.fill.id,baseline.fill.id);
  vec(s.hemi.direction,d.map(v=>-v));vec(s.hemi.ground,rgb(p.ground));vec(s.directional,d);
  vec(s.point.position,position);near(s.point.range,p.range);
  vec(s.spot.position,position);vec(s.spot.direction,d);near(s.spot.angle,p.angle*Math.PI/180);near(s.spot.exponent,p.exponent);near(s.spot.range,p.range);
  assert.equal(s.marker.enabled,p.enabled&&['point','spot'].includes(p.kind));vec(s.marker.position,position);
  assert.equal(s.guide.enabled,p.enabled&&p.kind!=='point');assert.equal(s.cone.enabled,p.enabled&&p.kind==='spot');
  if(p.kind==='spot'){
   const center=position.map((v,i)=>v+3*d[i]),radius=3*Math.tan(p.angle*Math.PI/360);
   vec(s.guide.points.slice(0,6),[...position,...center]);
   assert.equal(s.cone.points.length,41*3);
   for(let i=0;i<33;i++){
    const v=s.cone.points.slice(i*3,i*3+3).map((v,j)=>v-center[j]);
    near(Math.hypot(...v),radius);near(v.reduce((sum,n,j)=>sum+n*d[j],0),0);
   }
   vec(s.cone.points.slice(0,3),s.cone.points.slice(96,99));
   for(let i=0;i<4;i++){const j=99+i*6;vec(s.cone.points.slice(j,j+3),position);vec(s.cone.points.slice(j+3,j+6),s.cone.points.slice(i*24,i*24+3));}
  }
 }
 const record=async name=>{const frame=await sample(args,validate);baseline??=frame.snapshot;states.push({name,expected:{...expected},frame,file:await capture(args,'light-runtime-'+name)});};
 const toggle=async(key,label,value)=>{await lab.getByRole('checkbox',{name:label,exact:true}).setChecked(value);expected[key]=value;};
 const kind=async(value,label)=>{await lab.getByRole('button',{name:label,exact:true}).click();expected.kind=value;};
 const slider=async(key,label,value)=>{await setSlider(lab,label,value);expected[key]=value;};
 const color=async(key,label,value)=>{await lab.getByLabel(label,{exact:true}).fill(value);expected[key]=value;};
 await record('both');
 await toggle('fill','Холодный заполняющий свет',false);await record('key');
 await toggle('enabled','Основной свет',false);await record('none');
 await toggle('fill','Холодный заполняющий свет',true);await record('fill');
 await toggle('enabled','Основной свет',true);await slider('intensity','Интенсивность',0);await record('enabled-zero');
 await slider('intensity','Интенсивность',1);await color('color','Цвет света','#ff0000');await slider('azimuth','Азимут направления',90);await record('direction-red');
 await kind('hemispheric','Hemispheric');await color('ground','Цвет земли','#ff0000');await record('hemi-same');
 await color('color','Цвет света','#ffffff');await kind('point','Point');await slider('x','Положение X',-4);await record('point-left');
 await slider('x','Положение X',4);await slider('range','Дальность range',3);await record('point-right-range');
 await kind('spot','Spot');await slider('x','Положение X',0);await slider('range','Дальность range',10);await slider('azimuth','Азимут направления',0);await slider('angle','Полный угол конуса',20);await record('spot20');
 await slider('angle','Полный угол конуса',100);await record('spot100');
 await slider('angle','Полный угол конуса',55);await slider('exponent','Показатель углового затухания',1);await record('spot-exponent-1');
 await slider('exponent','Показатель углового затухания',8);await record('spot-exponent-8');
 const code=await lab.locator('.lab-code code').textContent();assert.ok(code?.includes(', 8, scene'),'Generated SpotLight code must reflect exponent=8');
 const status=await lab.getByRole('status').filter({hasText:'Угловой множитель у края'}).textContent();assert.ok(status?.includes('0.38'),'SpotLight edge angular factor must reflect angle=55° and exponent=8');
 const [low,high]=states.slice(-2).map(s=>s.frame.snapshot);
 assert.deepEqual(low.cone.points,high.cone.points,'Exponent must not alter actual cone geometry');
 assert.deepEqual(low.guide.points,high.guide.points,'Exponent must not alter actual direction guide');
 const resize=await resizeAndRestore(args,args.id,'light-runtime-spot-exponent-8');await record('spot-restored');
 await lab.getByRole('button',{name:'Сброс',exact:true}).click();Object.assign(expected,{kind:'directional',enabled:true,fill:true,intensity:1,azimuth:0,x:0,height:4,range:10,angle:55,exponent:2,color:'#ffffff',ground:'#303a50'});await record('reset');
 return {states,resize};
}
async function auditMaterialRuntime(args){
 const {lab}=args,states=[],defaults={diffuse:'#369f91',specular:'#ffffff',emissive:'#000000',power:32,alpha:.5,wireframe:false,light:true,lightColor:'#ffffff',azimuth:-45,shared:false,background:'#142333'},p={...defaults};
 let baseline;
 function validate(s){
  assert.equal(s.identities,true);assert.equal(s.meshes,11);
  if(baseline){assert.deepEqual(s.world,baseline.world);assert.equal(s.surface.id,baseline.surface.id);assert.equal(s.reference.id,baseline.reference.id);assert.equal(s.light.id,baseline.light.id);}
  assert.equal(s.sphereMaterial,s.surface.id);assert.equal(s.boxMaterial,p.shared?s.surface.id:s.reference.id);
  vec(s.surface.diffuse,rgb(p.diffuse));vec(s.surface.specular,rgb(p.specular));vec(s.surface.emissive,rgb(p.emissive));
  near(s.surface.alpha,p.alpha);near(s.surface.power,p.power);assert.equal(s.surface.wireframe,p.wireframe);assert.equal(s.surface.overAlpha,false);
  vec(s.reference.diffuse,[.7,.7,.7]);vec(s.reference.specular,[0,0,0]);near(s.reference.alpha,1);assert.equal(s.reference.wireframe,false);
  const a=p.azimuth*Math.PI/180;assert.equal(s.light.enabled,p.light);vec(s.light.color,rgb(p.lightColor));vec(s.light.position,[4*Math.sin(a),4,-4*Math.cos(a)]);near(s.light.intensity,.9);vec(s.background,[...rgb(p.background),1]);
  assert.ok(s.world.every(m=>m.enabled));const box=s.world.find(m=>m.name==='box');assert.deepEqual([box.vertices,box.indices],[24,36]);
 }
 const record=async name=>{const frame=await sample(args,validate);baseline??=frame.snapshot;states.push({name,expected:{...p},frame,file:await capture(args,'material-runtime-'+name)});};
 const toggle=async(key,label,value)=>{await lab.getByRole('checkbox',{name:label,exact:true}).setChecked(value);p[key]=value;};
 const slider=async(key,label,value)=>{await setSlider(lab,label,value);p[key]=value;};
 const color=async(key,label,value)=>{await lab.getByLabel(label,{exact:true}).fill(value);p[key]=value;};
 await record('initial');
 await slider('alpha','Alpha',0);await record('alpha0');
 await slider('alpha','Alpha',1);await record('alpha1');
 await color('diffuse','Diffuse Color','#4080ff');await record('independent-blue');
 await toggle('shared','Общий материал сферы и куба',true);await record('shared-blue');
 await color('diffuse','Diffuse Color','#00ff00');await record('shared-green');
 await toggle('shared','Общий материал сферы и куба',false);await record('independent-green');
 await slider('power','Specular Power',4);await record('power4');
 await slider('power','Specular Power',128);await record('power128');
 await color('specular','Specular Color','#000000');await toggle('light','Основной свет',false);await color('emissive','Emissive Color','#608090');await record('emissive');
 await toggle('wireframe','Wireframe',true);await toggle('shared','Общий материал сферы и куба',true);await record('shared-wire');
 await slider('alpha','Alpha',.5);await color('background','Цвет фона','#102030');await record('shared-alpha-background');
 const resize=await resizeAndRestore(args,args.id,'material-runtime');await record('restored-buffer');
 await lab.getByRole('button',{name:'Сброс',exact:true}).click();Object.assign(p,defaults);await record('reset');
 return {states,resize};
}
module.exports={auditLightRuntime,auditMaterialRuntime};
