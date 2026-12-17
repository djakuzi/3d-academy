import { ArcRotateCamera, Color3, Color4, DynamicTexture, Mesh, MeshBuilder, Scene, StandardMaterial, Vector3 } from '@babylonjs/core';
import type { SceneFactory } from '../../sceneContract';
import { geometry, vectorArrowhead, vectorLabelScale, type Triple, type VectorParameters } from '../../../laboratories/mathematics/vectorMath';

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
    const labels:Mesh[]=[];
    function label(name:string,text:string,color:string){
      const texture=new DynamicTexture(name+'-text',{width:256,height:128},scene,false);
      texture.hasAlpha=true;
      texture.drawText(text,null,null,'bold 76px Arial',color,'transparent',true);
      const material=new StandardMaterial(name+'-label-material',scene);
      material.disableLighting=true;material.emissiveColor=Color3.White();
      material.diffuseTexture=texture;material.useAlphaFromDiffuseTexture=true;material.backFaceCulling=false;
      const plane=MeshBuilder.CreatePlane(name+'-label',{width:1.5,height:.75},scene);
      plane.material=material;plane.billboardMode=Mesh.BILLBOARDMODE_ALL;plane.isPickable=false;
      labels.push(plane);
      return plane;
    }
    // Use CSS pixels rather than backing-buffer pixels (device pixel ratio).
    const viewPosition=Vector3.Zero();
    scene.onBeforeRenderObservable.add(()=>{
      const height=canvas.clientHeight||engine.getRenderHeight();
      const view=camera.getViewMatrix();
      const projectionY=camera.getProjectionMatrix().m[5]??0;
      for(const mesh of labels){
        if(!mesh.isEnabled())continue;
        Vector3.TransformCoordinatesToRef(mesh.position,view,viewPosition);
        const scale=vectorLabelScale(viewPosition.z,height,projectionY);
        mesh.scaling.set(scale,scale,scale);
      }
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
      axisLabel.position.copyFrom(v.scale(.94));axisLabel.position.y+=name==='Y'?-.35:.35;
    }
    function marker(name:string,color:Color3,diameter:number){
      const mesh=MeshBuilder.CreateSphere(name,{diameter,segments:12},scene);
      const mat=new StandardMaterial(name+'-material',scene);
      mat.disableLighting=true;mat.emissiveColor=color;mesh.material=mat;
      return mesh;
    }
    const a=marker('A',new Color3(.38,.86,.72),.25);
    const end=marker('end',new Color3(1,.67,.29),.25);
    const origin=marker('O',new Color3(.85,.89,.95),.12);
    origin.position.set(0,0,0);
    const originLabel=label('O','O','#e5edf5');originLabel.position.set(0,-.4,0);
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
      auditSnapshot(){return {
        mode:lastMode,meshCount:scene.meshes.length,
        identities:scene.meshes.length===ownedMeshes.length&&ownedMeshes.every((mesh,i)=>scene.meshes.includes(mesh)&&mesh.geometry===ownedGeometry[i]&&mesh.material===ownedMaterials[i]),
        objects:Object.fromEntries([a,end,base,delta,baseArrow,deltaArrow,projection,aLabel,bLabel,cLabel].map(mesh=>[mesh.name,inspect(mesh)]))
      };},
      update(p) {
        lastMode=p.mode;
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
        aLabel.position.copyFrom(a.position);aLabel.position.y+=.48;
        for(const target of [bLabel,cLabel]){target.position.copyFrom(end.position);target.position.y+=.48;}
        bLabel.setEnabled(showEnd&&p.mode!=='sum');cLabel.setEnabled(showEnd&&p.mode==='sum');
      },
      resetView(){camera.setTarget(Vector3.Zero());camera.alpha=-Math.PI/3;camera.beta=Math.PI/3;camera.radius=initialRadius;camera.inertialAlphaOffset=0;camera.inertialBetaOffset=0;camera.inertialRadiusOffset=0;},
    };
  } catch(error){scene.dispose();throw error;}
};
