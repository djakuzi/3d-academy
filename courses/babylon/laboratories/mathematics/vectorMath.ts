export type Triple = [number, number, number];
export type VectorMode = 'point' | 'difference' | 'sum' | 'distance';
export type VectorParameters = { a: Triple; b: Triple; mode: VectorMode };
export const zero = (): Triple => [0, 0, 0];
export const add = (a: Triple, b: Triple): Triple => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const subtract = (a: Triple, b: Triple): Triple => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const length = (a: Triple): number => Math.hypot(...a);
export const distance = (a: Triple,b: Triple): number => length(subtract(b,a));
export const radians = (degrees:number):number => degrees*Math.PI/180;
export const degrees = (angle:number):number => angle*180/Math.PI;
export function defaults(mode: VectorMode): VectorParameters {
  return {a:[1,2,-1],b:[2,0,1],mode};
}
export function geometry(p: VectorParameters) {
  const end = p.mode === 'sum' ? add(p.a,p.b) : p.b;
  const delta=subtract(end,p.a);
  return {a:p.a,end,delta,length:length(p.a),distance:length(delta),coincident:delta.every(value=>value===0)};
}
export function vectorCode(p:VectorParameters):string {
  const a='const a = new Vector3('+p.a.join(', ')+');';
  const b='const b = new Vector3('+p.b.join(', ')+');';
  if(p.mode==='point') return a+'\nmesh.position.copyFrom(a);';
  if(p.mode==='sum') return a+'\n'+b+'\nconst end = a.add(b);';
  if(p.mode==='distance') return a+'\n'+b+'\nconst d = Vector3.Distance(a, b);';
  return a+'\n'+b+'\nconst displacement = b.subtract(a);';
}

export function handednessPoint(z:number,right:boolean):Triple {
  return [1,1,right&&z!==0?-z:z];
}
// Oblique diagram: +X right, +Y up, physical LH +Z up-right.
// Mirroring the Z convention changes its axis arrow, not the physical point.
export function handednessDiagram(p:Triple,right:boolean):[number,number] {
  const z=right?-p[2]:p[2];
  return [135+32*p[0]+19*z,111-32*p[1]-12*z];
}
export function anglePoint(angle:number,radius=76):[number,number] {
  const r=radians(angle);
  return [120+radius*Math.cos(r),100-radius*Math.sin(r)];
}
export function angleArrow(angle:number):[number,number][] {
  if(angle===0)return [];
  const tip=anglePoint(angle);
  const direction=Math.sign(angle);
  const r=radians(angle);
  const dx=-Math.sin(r)*direction,dy=-Math.cos(r)*direction;
  return [tip,[tip[0]-10*dx+5*dy,tip[1]-10*dy-5*dx],[tip[0]-10*dx-5*dy,tip[1]-10*dy+5*dx]];
}

const cross=(a:Triple,b:Triple):Triple=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const times=(a:Triple,n:number):Triple=>[a[0]*n,a[1]*n,a[2]*n];
// Two perpendicular arrowhead strokes: both point toward the actual endpoint.
// The head is shortened for small displacements and omitted for zero displacement.
export function vectorArrowhead(from:Triple,to:Triple):[Triple[],Triple[]] {
 const d=subtract(to,from),magnitude=length(d);
 if(magnitude===0)return [[to,to,to],[to,to,to]];
 const u=times(d,1/magnitude);
 const ref:Triple=Math.abs(u[1])<.9?[0,1,0]:[1,0,0];
 const raw=cross(u,ref),v=times(raw,1/length(raw)),w=cross(u,v);
 const size=Math.min(.35,magnitude*.3),base=subtract(to,times(u,size));
 return [[add(base,times(v,size*.45)),to,subtract(base,times(v,size*.45))],
         [add(base,times(w,size*.45)),to,subtract(base,times(w,size*.45))]];
}

export const handednessAxes:readonly (readonly [string,Triple,string])[]=[
 ['X',[2.7,0,0],'#ff8d80'],['Y',[0,2.7,0],'#6cd9b4'],['Z',[0,0,3.8],'#83b5ff']
];
// Place the label on the outer side of the projected marker, away from
// the central vertical axis. Physical position is invariant under LH/RH.
export function handednessMarkerLabel(p:Triple,right:boolean){
 const [x,y]=handednessDiagram(p,right),[ox]=handednessDiagram([0,0,0],right);
 return {x:x+(x<ox?-10:10),y:y-10,anchor:x<ox?'end' as const:'start' as const};
}

// A billboard of height .75 projects to .75 * projectionY * viewportHeight / (2 * depth).
// Keep its nominal height between 28 and 44 CSS pixels; the glyph occupies only part of it.
export function vectorLabelScale(depth:number,viewportHeight:number,projectionY:number):number {
  if(!Number.isFinite(depth)||!Number.isFinite(viewportHeight)||!Number.isFinite(projectionY)||depth<=0||viewportHeight<=0||projectionY<=0)return 1;
  const nominal=.75*projectionY*viewportHeight/(2*depth);
  return Math.max(28,Math.min(44,nominal))/nominal;
}


// Screen-space label bounds use CSS pixels, not the WebGL backing buffer.
// Preserve the preferred anchor whenever it fits; only move a label when
// necessary, using deterministic nearest candidates. Offscreen anchors stay
// offscreen rather than suggesting an unrelated point at the viewport edge.
export type VectorLabelBounds = { x:number; y:number; halfWidth:number; halfHeight:number };
export function placeVectorLabels(labels:readonly VectorLabelBounds[],width:number,height:number,obstacles:readonly VectorLabelBounds[]=[]):VectorLabelBounds[] {
  const placed:VectorLabelBounds[]=[];
  const padding=3;
  const overlaps=(a:VectorLabelBounds,b:VectorLabelBounds)=>
    Math.abs(a.x-b.x)<a.halfWidth+b.halfWidth+padding&&Math.abs(a.y-b.y)<a.halfHeight+b.halfHeight+padding;
  for(const label of labels){
    const {x,y,halfWidth,halfHeight}=label;
    if(![x,y,halfWidth,halfHeight,width,height].every(Number.isFinite)||halfWidth<=0||halfHeight<=0||
       x<0||x>width||y<0||y>height||width<2*(halfWidth+padding)||height<2*(halfHeight+padding)){
      placed.push({...label});continue;
    }
    const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
    let best={...label,x:clamp(x,halfWidth+padding,width-halfWidth-padding),
      y:clamp(y,halfHeight+padding,height-halfHeight-padding)};
    const cost=(candidate:VectorLabelBounds)=>{
      let collisions=0;
      for(const previous of placed)if(overlaps(candidate,previous))collisions++;
      for(const obstacle of obstacles)if(overlaps(candidate,obstacle))collisions++;
      return collisions*100000+(candidate.x-x)**2+(candidate.y-y)**2;
    };
    let bestCost=cost(best);
    // The usual, already separated case needs no candidate search.
    // Expand the bounded neighbourhood only for crowded projections.
    if(bestCost>=100000){
      const step=8;
      for(const radius of [40,64]){
        for(let dy=-radius;dy<=radius;dy+=step)for(let dx=-radius;dx<=radius;dx+=step){
          if(radius>40&&Math.abs(dx)<=40&&Math.abs(dy)<=40)continue;
          const candidate={...label,x:clamp(x+dx,halfWidth+padding,width-halfWidth-padding),
            y:clamp(y+dy,halfHeight+padding,height-halfHeight-padding)};
          const candidateCost=cost(candidate);
          if(candidateCost<bestCost){best=candidate;bestCost=candidateCost;}
        }
        if(bestCost<100000)break;
      }
    }
    placed.push(best);
  }
  return placed;
}
