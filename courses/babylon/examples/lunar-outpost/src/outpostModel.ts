export type View='overview'|'front'|'top';
export type Lighting='day'|'night';
export type Settings={view:View;lighting:Lighting;wireframe:boolean;doorOpen:boolean;beacon:boolean};
export const defaults=():Settings=>({view:'overview',lighting:'day',wireframe:false,doorOpen:false,beacon:true});
export const views:Record<View,{alpha:number;beta:number;radius:number}>={overview:{alpha:-65,beta:47,radius:25},front:{alpha:-90,beta:78,radius:27},top:{alpha:-90,beta:12,radius:30}};
export const lighting:Record<Lighting,{key:number;fill:number;entrance:number}>={day:{key:1.05,fill:.38,entrance:0},night:{key:.13,fill:.32,entrance:2}};
// Diagnostic emissive contribution; not an additional light source.
export const wireEmissive=[.38,.48,.58] as const;
export const layout={platform:{width:18,height:.4,depth:12},habitat:{width:4,height:2.6,depth:3,x:-3,z:0},lab:{width:4,height:2.6,depth:3,x:2,z:0},mast:{x:6,z:3,height:4,diameter:.6},solar:{x:-5,z:-3.7,width:4,depth:2},rover:{x:5,z:-3.5}};
export function outpostFootprints(){
 const {platform,habitat,lab,mast,solar,rover}=layout;
 return [
  {id:'platform',x:0,z:0,width:platform.width,depth:platform.depth},
  {id:'habitat',x:habitat.x,z:habitat.z,width:habitat.width,depth:habitat.depth},
  {id:'laboratory',x:lab.x,z:lab.z,width:lab.width,depth:lab.depth},
  {id:'connection',x:(habitat.x+habitat.width/2+lab.x-lab.width/2)/2,z:0,width:gap(habitat.x,habitat.width,lab.x,lab.width),depth:1.6},
  {id:'mast',x:mast.x,z:mast.z,width:mast.diameter,depth:mast.diameter},
  {id:'solar',x:solar.x,z:solar.z,width:solar.width,depth:solar.depth},
  {id:'rover',x:rover.x,z:rover.z,width:2,depth:1.25},
 ];
}
export function restingCenter(baseTop:number,height:number){return baseTop+height/2;}
export function gap(a:number,aw:number,b:number,bw:number){return Math.abs(a-b)-(aw+bw)/2;}
export function code(p:Settings){
 const v=views[p.view],l=lighting[p.lighting];
 return ['camera.alpha = '+v.alpha+' * Math.PI / 180;','camera.beta = '+v.beta+' * Math.PI / 180;','camera.radius = '+v.radius+';','sun.intensity = '+l.key+';','fill.intensity = '+l.fill+';','entrance.intensity = '+l.entrance+';','door.rotation.y = '+(p.doorOpen?'Math.PI / 2':'0')+';','beacon.setEnabled('+p.beacon+');','for (const material of structuralMaterials) {','  material.wireframe = '+p.wireframe+';','  if (material !== signal) {','    material.emissiveColor.set('+(p.wireframe?wireEmissive.join(', '):'0, 0, 0')+');','  }','}'].join('\n');
}
export const rubric=[
 {id:'geometry',label:'Геометрия и размеры',points:20,critical:true,evidence:'Размеры, зазоры, опоры и два ракурса.'},
 {id:'transforms',label:'Трансформации и pivot',points:15,critical:true,evidence:'Поворот двери, неизменная мировая точка петли.'},
 {id:'camera',label:'Камера и управление',points:15,critical:true,evidence:'Три ракурса, ограничения орбиты, сброс.'},
 {id:'light',label:'Освещение',points:10,critical:false,evidence:'День/ночь, объяснение ролей источников.'},
 {id:'material',label:'Материалы',points:10,critical:false,evidence:'Независимые материалы, emissive и alpha.'},
 {id:'lifecycle',label:'Жизненный цикл и сборка',points:20,critical:true,evidence:'npm run build, resize, dispose, отсутствие ошибок.'},
 {id:'diagnostics',label:'Диагностика и объяснение',points:10,critical:true,evidence:'Журнал ошибки, метрики, объяснение решений.'}
] as const;
export type Rating=0|1|2;
export type Ratings=Partial<Record<typeof rubric[number]['id'],Rating>>;
export function evaluate(ratings:Ratings){
 const score=rubric.reduce((sum,c)=>sum+c.points*(ratings[c.id]??0)/2,0);
 const missing=rubric.filter(c=>c.critical&&ratings[c.id]!==2).map(c=>c.id);
 return {score,missing,pass:score>=80&&missing.length===0};
}

export type RubricDraft={ratings:Ratings;evidence:string};
// Historical key belongs exclusively to Babylon / Beginner / Lunar Outpost.
// Keep its bytes and identity across platform upgrades; never reuse it for another project.
export const rubricStorageKey='babylon-academy:capstone:v1';
export function decodeRubricDraft(raw:string|null):RubricDraft{
 const empty:RubricDraft={ratings:{},evidence:''};
 if(!raw)return empty;
 try{
  const value:unknown=JSON.parse(raw);
  if(!value||typeof value!=='object'||!('ratings' in value)||!value.ratings||typeof value.ratings!=='object')return empty;
  const ratings:Ratings={};
  for(const criterion of rubric){
   const rating=(value.ratings as Record<string,unknown>)[criterion.id];
   if(rating===0||rating===1||rating===2)ratings[criterion.id]=rating;
  }
  return {ratings,evidence:'evidence' in value&&typeof value.evidence==='string'?value.evidence:''};
 }catch{return empty;}
}
export function reportFor(draft:RubricDraft):string{
 const result=evaluate(draft.ratings);
 return ['Lunar Outpost — самооценка',...rubric.map(c=>c.label+': '+(draft.ratings[c.id]??0)+'/2'),'Баллы: '+result.score+'/100','Критические пробелы: '+(result.missing.join(', ')||'нет'),'Результат самооценки: '+(result.pass?'порог достигнут':'требуется доработка'),'Техническая приёмка и доказательства: проверяются отдельно; числовой порог не подтверждает завершение проекта.','Доказательства: '+draft.evidence].join('\n');
}

// Orthographic plan: one scale for both axes, with +Z pointing upwards.
export function outpostPlanPoint(x:number,z:number):[number,number]{return [160+x*14,112-z*14];}
