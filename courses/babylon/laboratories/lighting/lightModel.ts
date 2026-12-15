export type Kind = 'hemispheric'|'directional'|'point'|'spot';
export type LightParameters = {kind:Kind;enabled:boolean;fill:boolean;intensity:number;azimuth:number;x:number;height:number;angle:number;exponent:number;range:number;color:string;ground:string};
export function defaults(kind:Kind='hemispheric',fill=false):LightParameters{
  return {kind,enabled:true,fill,intensity:1,azimuth:0,x:0,height:4,angle:55,exponent:2,range:10,color:'#ffffff',ground:'#303a50'};
}
export function ray(azimuth:number):[number,number,number]{
  const a=azimuth*Math.PI/180;return [Math.sin(a),-1,Math.cos(a)];
}
export function rgb(hex:string):[number,number,number]{
  return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255) as [number,number,number];
}
export function coneRadius(depth:number,angle:number){return depth*Math.tan(angle*Math.PI/360);}
export function lightCode(p:LightParameters){
  const direction=ray(p.azimuth).map(v=>Math.abs(v)<1e-10?0:Number(v.toFixed(5))).join(', ');
  const position='new Vector3('+p.x+', '+p.height+', -2)';
  const dir='new Vector3('+direction+').normalize()';
  const constructors:Record<Kind,string>={
    hemispheric:'new HemisphericLight("key", '+dir+'.negate(), scene)',
    directional:'new DirectionalLight("key", '+dir+', scene)',
    point:'new PointLight("key", '+position+', scene)',
    spot:'new SpotLight("key", '+position+', '+dir+', '+p.angle+' * Math.PI / 180, '+p.exponent+', scene)',
  };
  return ['const key = '+constructors[p.kind]+';','key.intensity = '+p.intensity+';','key.diffuse = Color3.FromHexString("'+p.color+'");','key.specular = Color3.Black();','key.setEnabled('+p.enabled+');',...(p.kind==='hemispheric'?['key.groundColor = Color3.FromHexString("'+p.ground+'");']:[]),...(p.kind==='point'||p.kind==='spot'?['key.range = '+p.range+';']:[]),'fill.setEnabled('+p.fill+');'].join('\n');
}

export type LightFocus='surface'|'hemispheric'|'directional'|'point'|'spot'|'color'|'combination';
export type LightVector=[number,number,number];
// Fixed teaching view for the default source position, all angle/azimuth settings.
// A user moving the source away from its default position may orbit or zoom manually.
export const spotTeachingView={alpha:-Math.PI/3,beta:Math.PI/3,radius:16,target:[0,1.3,0] as LightVector,fov:.8};
const add=(a:LightVector,b:LightVector):LightVector=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a:LightVector,s:number):LightVector=>[a[0]*s,a[1]*s,a[2]*s];
const cross=(a:LightVector,b:LightVector):LightVector=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function unitRay(azimuth:number):LightVector{
 const d=ray(azimuth);return mul(d,1/Math.hypot(...d));
}
// Only a perpendicular cross-section at axial depth 3, not a photometric boundary.
export function spotGuide(p:LightParameters):{origin:LightVector;center:LightVector;radius:number;lines:LightVector[][]}{
 const origin:LightVector=[p.x,p.height,-2],d=unitRay(p.azimuth);
 const center=add(origin,mul(d,3)),radius=coneRadius(3,p.angle);
 const raw=cross(d,[0,1,0]),u=mul(raw,1/Math.hypot(...raw)),v=cross(d,u);
 const point=(i:number)=>add(center,add(mul(u,radius*Math.cos(i*Math.PI/16)),mul(v,radius*Math.sin(i*Math.PI/16))));
 return {origin,center,radius,lines:[Array.from({length:33},(_,i)=>point(i)),...[0,8,16,24].map(i=>[origin,point(i)])]};
}
export function directionGuide(p:LightParameters):[LightVector,LightVector]{
 const d=unitRay(p.azimuth),center:LightVector=[0,1,0];
 if(p.kind==='spot'){const origin:LightVector=[p.x,p.height,-2];return [origin,add(origin,mul(d,3))];}
 if(p.kind==='hemispheric')return [center,add(center,mul(d,-2))];
 return [add(center,mul(d,-3)),center];
}
export function diffuseFactor(degrees:number){
 return Math.max(0,Math.cos(degrees*Math.PI/180));
}
