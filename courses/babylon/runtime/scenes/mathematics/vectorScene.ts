import { ArcRotateCamera, Color3, Color4, DynamicTexture, Matrix, Mesh, MeshBuilder, Scene, StandardMaterial, Vector3 } from '@babylonjs/core';
import type { SceneFactory } from '../../sceneContract';
import { geometry, vectorArrowhead, vectorLabelScale, placeVectorLabels, type VectorLabelBounds, type Triple, type VectorParameters } from '../../../laboratories/mathematics/vectorMath';

export const createVectorScene: SceneFactory<VectorParameters> = (engine,canvas) => {
  const scene=new Scene(engine);
  try {
    scene.clearColor=new Color4(.055,.09,.13,1);
    // Keep positive axis tips and their labels inside the initial 4:3 viewport.
    const initialRadius=15;
    const axisLength=4.5;
    const camera=new ArcRotateCamera('orbit',-Math.PI/3,Math.PI/3,initialRadius,Vector3.Zero(),scene);
    camera.lowerRadiusLimit=5; camera.upperRadiusLimit=24; camera.panningSensibility=0;
    camera.attachControl(canvas,true);
    const grid:Vector3[][]=[];
    for(let i=-6;i<=6;i++){
      if(i===0)continue;
      grid.push([new Vector3(i,0,-6),new Vector3(i,0,6)],[new Vector3(-6,0,i),new Vector3(6,0,i)]);
    }
    MeshBuilder.CreateLineSystem('ground-grid',{lines:grid},scene).color=new Color3(.23,.32,.4);
    // Billboard labels use a texture owned by this scene and are never pickable.
    const labels:{mesh:Mesh;anchor:Vector3;axis:boolean}[]=[];
    const anchors=new Map<Mesh,Vector3>();
    const markers:{mesh:Mesh;radius:number}[]=[];
    function label(name:string,text:string,color:string){
      const texture=new DynamicTexture(name+'-text',{width:256,height:128},scene,false);
      texture.hasAlpha=true;
      texture.drawText(text,null,null,'bold 76px Arial',color,'transparent',true);
      const material=new StandardMaterial(name+'-label-material',scene);
      material.disableLighting=true;material.emissiveColor=Color3.White();
      material.diffuseTexture=texture;material.useAlphaFromDiffuseTexture=true;material.backFaceCulling=false;
      const plane=MeshBuilder.CreatePlane(name+'-label',{width:1.5,height:.75},scene);
      plane.material=material;plane.billboardMode=Mesh.BILLBOARDMODE_ALL;plane.isPickable=false;
      const anchor=Vector3.Zero();
      anchors.set(plane,anchor);labels.push({mesh:plane,anchor,axis:text.length>1});
      return plane;
    }
    // Use CSS pixels rather than backing-buffer pixels (device pixel ratio).
    const viewPosition=Vector3.Zero(),inverseView=Matrix.Identity();
    let labelLayout:{width:number;height:number;obstacles:VectorLabelBounds[];labels:({name:string}&VectorLabelBounds)[]}|null=null;
    const setLabelAnchor=(mesh:Mesh,position:Vector3,offsetY:number)=>{
      const anchor=anchors.get(mesh);
      if(!anchor)return;
      anchor.copyFrom(position);anchor.y+=offsetY;
      mesh.position.copyFrom(anchor);
    };
    scene.onBeforeRenderObservable.add(()=>{
      const height=canvas.clientHeight||engine.getRenderHeight();
      const width=canvas.clientWidth||engine.getRenderWidth();
      const view=camera.getViewMatrix();
      const projection=camera.getProjectionMatrix();
      const projectionX=projection.m[0]??0,projectionY=projection.m[5]??0;
      if(width<=0||height<=0||projectionX<=0||projectionY<=0)return;
      view.invertToRef(inverseView);
      const visible:{mesh:Mesh;depth:number;bounds:VectorLabelBounds}[]=[];
      for(const {mesh,anchor,axis} of labels){
        if(!mesh.isEnabled())continue;
        Vector3.TransformCoordinatesToRef(anchor,view,viewPosition);
        const depth=viewPosition.z;
        const scale=vectorLabelScale(depth,height,projectionY);
        mesh.scaling.set(scale,scale,scale);
        mesh.position.copyFrom(anchor);
        if(depth<=0||!Number.isFinite(depth))continue;
        const nominal=.75*projectionY*height*scale/(2*depth);
        // The transparent plane is twice as wide as it is high; reserve
        // conservative glyph bounds rather than its entire transparent area.
        visible.push({mesh,depth,bounds:{
          x:width/2*(1+viewPosition.x*projectionX/depth),
          y:height/2*(1-viewPosition.y*projectionY/depth),
          halfWidth:nominal*(axis ? .85 : .5),halfHeight:nominal*.4,
        }});
      }
      const obstacles:VectorLabelBounds[]=[];
      for(const {mesh,radius} of markers){
        if(!mesh.isEnabled())continue;
        Vector3.TransformCoordinatesToRef(mesh.position,view,viewPosition);
        const depth=viewPosition.z;
        if(!Number.isFinite(depth)||depth<=radius)continue;
        const x=width/2*(1+viewPosition.x*projectionX/depth);
        const y=height/2*(1-viewPosition.y*projectionY/depth);
        const halfWidth=width/2*projectionX*radius*(1+Math.abs(viewPosition.x)/depth)/(depth-radius);
        const halfHeight=height/2*projectionY*radius*(1+Math.abs(viewPosition.y)/depth)/(depth-radius);
        obstacles.push({x,y,halfWidth,halfHeight});
      }
      const placed=placeVectorLabels(visible.map(item=>item.bounds),width,height,obstacles);
      visible.forEach(({mesh,depth,bounds},i)=>{
        const target=placed[i];
        if(!target||target.x===bounds.x&&target.y===bounds.y)return;
        // Move only the billboard, at constant view-space depth. Recompute
        // from the original anchor every frame; no accumulated displacement.
        viewPosition.set((2*target.x/width-1)*depth/projectionX,
          (1-2*target.y/height)*depth/projectionY,depth);
        Vector3.TransformCoordinatesToRef(viewPosition,inverseView,mesh.position);
      });
      // Sample actual billboard positions after placement, not merely the
      // requested candidate coordinates. The browser audit reads these after rendering.
      labelLayout={width,height,obstacles,labels:visible.map(({mesh,bounds})=>{
        Vector3.TransformCoordinatesToRef(mesh.position,view,viewPosition);
        return {...bounds,name:mesh.name,x:width/2*(1+viewPosition.x*projectionX/viewPosition.z),
          y:height/2*(1-viewPosition.y*projectionY/viewPosition.z)};
      })};
    });
    const arrowLines=(from:Triple,to:Triple)=>vectorArrowhead(from,to).map(line=>line.map(p=>new Vector3(...p)));
    for(const [name,v,color] of [
      ['X',new Vector3(axisLength,0,0),new Color3(1,.4,.35)],
      ['Y',new Vector3(0,axisLength,0),new Color3(.4,.9,.5)],
      ['Z',new Vector3(0,0,axisLength),new Color3(.35,.65,1)],
    ] as const){
      const axis=MeshBuilder.CreateLines(name,{points:[v.negate(),v]},scene);axis.color=color;
      const tip=MeshBuilder.CreateLineSystem(name+'+',{lines:arrowLines([0,0,0],[v.x,v.y,v.z])},scene);
      tip.color=color;
      const axisLabel=label(name,'+'+name,name==='X'?'#ff8d80':name==='Y'?'#6cd9b4':'#83b5ff');
      setLabelAnchor(axisLabel,v.scale(.94),name==='Y'?-.35:.35);
    }
    function marker(name:string,color:Color3,diameter:number){
      const mesh=MeshBuilder.CreateSphere(name,{diameter,segments:12},scene);
      const mat=new StandardMaterial(name+'-material',scene);
      mat.disableLighting=true;mat.emissiveColor=color;mesh.material=mat;
      markers.push({mesh,radius:diameter/2});
      return mesh;
    }
    const a=marker('A',new Color3(.38,.86,.72),.25);
    const end=marker('end',new Color3(1,.67,.29),.25);
    const origin=marker('O',new Color3(.85,.89,.95),.12);
    origin.position.set(0,0,0);
    const originLabel=label('O','O','#e5edf5');setLabelAnchor(originLabel,origin.position,-.4);
    const aLabel=label('A','A','#6cd9b4');
    const bLabel=label('B','B','#ffc16b');
    const cLabel=label('C','C','#ffc16b');
    const base=MeshBuilder.CreateLines('O-A',{points:[Vector3.Zero(),new Vector3(1,2,-1)],updatable:true},scene);
    base.color=new Color3(.38,.86,.72);
    const delta=MeshBuilder.CreateLines('A-end',{points:[new Vector3(1,2,-1),new Vector3(2,0,1)],updatable:true},scene);
    delta.color=new Color3(1,.67,.29);
    const baseArrow=MeshBuilder.CreateLineSystem('O-A-arrow',{lines:arrowLines([0,0,0],[1,2,-1]),updatable:true},scene);
    baseArrow.color=base.color;
    const deltaArrow=MeshBuilder.CreateLineSystem('A-end-arrow',{lines:arrowLines([1,2,-1],[2,0,1]),updatable:true},scene);
    deltaArrow.color=delta.color;
    const projection=MeshBuilder.CreateLines('components',{points:[Vector3.Zero(),new Vector3(1,0,0),new Vector3(1,0,-1),new Vector3(1,2,-1)],updatable:true},scene);
    projection.color=new Color3(.7,.75,.8);
    const ownedMeshes=scene.meshes.filter((mesh):mesh is Mesh=>mesh instanceof Mesh);
    const ownedGeometry=ownedMeshes.map(mesh=>mesh.geometry);
    const ownedMaterials=ownedMeshes.map(mesh=>mesh.material);
    const inspect=(mesh:Mesh)=>({position:mesh.position.asArray(),enabled:mesh.isEnabled(),vertices:mesh.getTotalVertices(),points:Array.from(mesh.getVerticesData('position')??[])});
    let lastMode:VectorParameters['mode']='point';
    return {
      scene,
      auditLive:true,
      auditSnapshot(){return {
        labelLayout,
        mode:lastMode,meshCount:scene.meshes.length,
        identities:scene.meshes.length===ownedMeshes.length&&ownedMeshes.every((mesh,i)=>scene.meshes.includes(mesh)&&mesh.geometry===ownedGeometry[i]&&mesh.material===ownedMaterials[i]),
        objects:Object.fromEntries([a,end,base,delta,baseArrow,deltaArrow,projection,aLabel,bLabel,cLabel].map(mesh=>[mesh.name,inspect(mesh)]))
      };},
      update(p) {
        lastMode=p.mode;labelLayout=null;
        const g=geometry(p);
        a.position.set(...g.a);end.position.set(...g.end);
        MeshBuilder.CreateLines('O-A',{points:[Vector3.Zero(),a.position],instance:base},scene);
        MeshBuilder.CreateLines('A-end',{points:[a.position,end.position],instance:delta},scene);
        MeshBuilder.CreateLines('components',{points:[Vector3.Zero(),new Vector3(g.a[0],0,0),new Vector3(g.a[0],0,g.a[2]),a.position],instance:projection},scene);
        // Coincident endpoints share a single marker; do not draw a degenerate segment.
        const showEnd=p.mode!=='point'&&!g.coincident;
        end.setEnabled(showEnd);delta.setEnabled(showEnd);projection.setEnabled(p.mode==='point');
        MeshBuilder.CreateLineSystem('O-A-arrow',{lines:arrowLines([0,0,0],g.a),instance:baseArrow},scene);
        MeshBuilder.CreateLineSystem('A-end-arrow',{lines:arrowLines(g.a,g.end),instance:deltaArrow},scene);
        baseArrow.setEnabled((p.mode==='point'||p.mode==='sum')&&g.a.some(x=>x!==0));
        deltaArrow.setEnabled(showEnd&&(p.mode==='difference'||p.mode==='sum'));
        setLabelAnchor(aLabel,a.position,.48);
        for(const target of [bLabel,cLabel])setLabelAnchor(target,end.position,.48);
        bLabel.setEnabled(showEnd&&p.mode!=='sum');cLabel.setEnabled(showEnd&&p.mode==='sum');
      },
      resetView(){camera.setTarget(Vector3.Zero());camera.alpha=-Math.PI/3;camera.beta=Math.PI/3;camera.radius=initialRadius;camera.inertialAlphaOffset=0;camera.inertialBetaOffset=0;camera.inertialRadiusOffset=0;},
    };
  } catch(error){scene.dispose();throw error;}
};
