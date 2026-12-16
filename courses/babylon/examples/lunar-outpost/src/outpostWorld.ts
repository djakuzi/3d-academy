import {ArcRotateCamera,Color3,Color4,DirectionalLight,Engine,HemisphericLight,Mesh,MeshBuilder,Ray,Scene,Space,SpotLight,StandardMaterial,Vector3} from '@babylonjs/core';
import {defaults,layout,lighting,restingCenter,views,wireEmissive,type Settings} from './outpostModel.ts';
// Rendering inputs are attached only when a real canvas is supplied. NullEngine tests use the same factory.
export function createOutpost(engine:Engine,canvas?:HTMLCanvasElement){
 const scene=new Scene(engine);
 try{
  scene.clearColor=new Color4(.025,.045,.075,1);
  const target=new Vector3(0,1.1,0);
  const camera=new ArcRotateCamera('survey',-Math.PI/3,Math.PI/3,29,target,scene);
  camera.lowerRadiusLimit=12;camera.upperRadiusLimit=45;camera.lowerBetaLimit=.15;camera.upperBetaLimit=Math.PI/2;if(canvas)camera.attachControl(canvas,true);
  scene.activeCamera=camera;
  const sun=new DirectionalLight('sun',new Vector3(-1,-1,1),scene);sun.diffuse=new Color3(1,.86,.69);
  const fill=new HemisphericLight('fill',Vector3.Up(),scene);fill.diffuse=new Color3(.64,.8,1);fill.groundColor=new Color3(.16,.18,.24);
  const entrance=new SpotLight('entrance',new Vector3(-3,3.8,-1.7),new Vector3(0,-1,-.65),Math.PI/2,2,scene);entrance.diffuse=new Color3(1,.76,.4);entrance.range=12;
  function material(name:string,hex:string){const m=new StandardMaterial(name,scene);m.diffuseColor=Color3.FromHexString(hex);m.specularColor=new Color3(.15,.15,.15);return m;}
  const rock=material('regolith','#454c59'),deck=material('deck','#627483'),shell=material('shell','#829fac'),roof=material('roof','#b5c5ce'),dark=material('trim','#263d51'),solar=material('solar','#234d80'),glass=material('glass','#63b3d2'),signal=material('signal','#ffb549');
  glass.alpha=.6;glass.useSpecularOverAlpha=false;signal.emissiveColor=new Color3(.95,.42,.055);
  const structuralMaterials=[deck,shell,roof,dark,solar,glass,signal];
  function box(name:string,w:number,h:number,d:number,x:number,y:number,z:number,m:StandardMaterial){const mesh=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);mesh.position.set(x,y,z);mesh.material=m;return mesh;}
  const ground=MeshBuilder.CreateGround('terrain',{width:110,height:110},scene);ground.material=rock;ground.position.y=0;
  const {platform,habitat,lab,mast,solar:panel,rover}=layout,top=platform.height;
  box('platform',platform.width,top,platform.depth,0,top/2,0,deck);
  // A pair of low perimeter rails separates the platform from the terrain.
  box('edge-left',.15,.12,platform.depth,-platform.width/2+.1,top+.06,0,roof);
  box('edge-right',.15,.12,platform.depth,platform.width/2-.1,top+.06,0,roof);
  for(const [name,b] of [['habitat',habitat],['laboratory',lab]] as const){
    if(name==='habitat'){
      // Hollow module with an actual front doorway, rather than a door on a solid wall.
      const wall=.16,doorWidth=.9,doorHeight=1.8;
      const sideWidth=(b.width-doorWidth)/2;
      for(const sign of [-1,1]){
        box(name+'-side-'+sign,wall,b.height,b.depth,b.x+sign*(b.width-wall)/2,restingCenter(top,b.height),b.z,shell);
        box(name+'-facade-'+sign,sideWidth,b.height,wall,b.x+sign*(doorWidth/2+sideWidth/2),restingCenter(top,b.height),b.z-b.depth/2+wall/2,shell);
      }
      box(name+'-rear',b.width,b.height,wall,b.x,restingCenter(top,b.height),b.z+b.depth/2-wall/2,shell);
      box(name+'-lintel',doorWidth,b.height-doorHeight,wall,b.x,top+doorHeight+(b.height-doorHeight)/2,b.z-b.depth/2+wall/2,shell);
    }else{
      box(name,b.width,b.height,b.depth,b.x,restingCenter(top,b.height),b.z,shell);
    }
    box(name+'-roof',b.width+.3,.25,b.depth+.3,b.x,top+b.height+.125,b.z,roof);
    for(const offset of [-1.15,1.15]){
      box(name+'-window-frame-'+offset,.9,.65,.1,b.x+offset,top+1.65,b.z-b.depth/2-.04,dark);
      box(name+'-window-'+offset,.7,.45,.08,b.x+offset,top+1.65,b.z-b.depth/2-.11,glass);
    }
    for(const offset of [-1.8,1.8])box(name+'-rib-'+offset,.12,b.height,.12,b.x+offset,restingCenter(top,b.height),b.z-b.depth/2-.06,dark);
  }
  box('connection',1,1.5,1.6,-.5,restingCenter(top,1.5),0,roof);
  const door=box('airlock',.9,1.8,.16,habitat.x,restingCenter(top,1.8),-1.6,dark);
  door.setPivotPoint(new Vector3(-.45,0,0),Space.LOCAL);
  box('lab-door',.9,1.8,.16,lab.x,restingCenter(top,1.8),-1.6,dark);
  const mastMesh=MeshBuilder.CreateCylinder('mast',{height:mast.height,diameter:mast.diameter,tessellation:16},scene);
  mastMesh.position.set(mast.x,restingCenter(top,mast.height),mast.z);mastMesh.material=roof;
  const beacon=MeshBuilder.CreateSphere('beacon',{diameter:.5,segments:16},scene);beacon.position.set(mast.x,top+mast.height+.25,mast.z);beacon.material=signal;
  const antenna=MeshBuilder.CreateCylinder('antenna',{height:.18,diameter:2,tessellation:24},scene);antenna.position.set(mast.x,top+mast.height-.65,mast.z);antenna.rotation.z=Math.PI/4;antenna.material=roof;
  box('solar-support',.3,1,.3,panel.x,top+.5,panel.z,dark);
  box('solar-array',panel.width,.15,panel.depth,panel.x,top+1.075,panel.z,solar);
  for(let i=1;i<4;i++)box('solar-line-'+i,.035,.02,panel.depth,panel.x-panel.width/2+i*panel.width/4,top+1.16,panel.z,roof);
  box('solar-cross-line',panel.width,.02,.035,panel.x,top+1.16,panel.z,roof);
  box('rover-body',2,.65,1.25,rover.x,top+.65,rover.z,shell);
  box('rover-cabin',.9,.5,1,rover.x+.2,top+1.225,rover.z,glass);
  for(const x of [-.7,.7])for(const z of [-.68,.68]){
    const wheel=MeshBuilder.CreateCylinder('wheel-'+x+'-'+z,{diameter:.65,height:.28,tessellation:16},scene);
    wheel.rotation.x=Math.PI/2;wheel.position.set(rover.x+x,top+.325,rover.z+z);wheel.material=dark;
  }
  for(const x of [-7,-2,3,7])box('deck-marker-'+x,.22,.04,.5,x,top+.02,-5,signal);
  let current=defaults();
  function setView(view:Settings['view']){
    const v=views[view];camera.setTarget(target);camera.alpha=v.alpha*Math.PI/180;camera.beta=v.beta*Math.PI/180;camera.radius=v.radius;
    camera.inertialAlphaOffset=0;camera.inertialBetaOffset=0;camera.inertialRadiusOffset=0;camera.inertialPanningX=0;camera.inertialPanningY=0;
  }
  function update(p:Settings){
    if(p.view!==current.view)setView(p.view);
    const l=lighting[p.lighting];sun.intensity=l.key;fill.intensity=l.fill;entrance.intensity=l.entrance;
    door.rotation.y=p.doorOpen?Math.PI/2:0;beacon.setEnabled(p.beacon);
    // Keep diagnostic edges legible independently of the day/night preset.
    // The signal retains its own emissive color; normal shading is restored on exit.
    for(const m of structuralMaterials){
      m.wireframe=p.wireframe;
      if(m!==signal){if(p.wireframe)m.emissiveColor.set(...wireEmissive);else m.emissiveColor.set(0,0,0);}
    }
    current={...p};
  }
  setView(current.view);update(current);
  const owned=scene.meshes.filter((m):m is Mesh=>m instanceof Mesh);
  const geometries=owned.map(m=>m.geometry),materials=owned.map(m=>m.material),originalLights=[...scene.lights];
  // Read-only observation for the embedded academy runtime. Standalone main
  // does not invoke it; it does not affect the visual or interaction contract.
  function auditSnapshot(){
    door.computeWorldMatrix(true);
    const rear=scene.getMeshByName('habitat-rear');
    rear?.computeWorldMatrix(true);
    const hit=scene.pickWithRay(new Ray(new Vector3(-3,1.3,-4),Vector3.Forward()),m=>m===door||m===rear);
    return {identities:scene.meshes.length===owned.length&&owned.every((m,i)=>scene.meshes.includes(m)&&m.geometry===geometries[i]&&m.material===materials[i])&&scene.lights.length===originalLights.length&&originalLights.every(l=>scene.lights.includes(l)),
      meshCount:scene.meshes.length,cameraCount:scene.cameras.length,lightCount:scene.lights.length,
      camera:[camera.alpha,camera.beta,camera.radius],target:camera.target.asArray(),
      light:[sun.intensity,fill.intensity,entrance.intensity],doorAngle:door.rotation.y,pivot:door.getAbsolutePivotPoint().asArray(),
      apertureHit:hit?.pickedMesh?.name??null,beacon:beacon.isEnabled(),emissive:signal.emissiveColor.asArray(),
      glassAlpha:glass.alpha,wire:structuralMaterials.map(m=>m.wireframe),wireEmissive:structuralMaterials.filter(m=>m!==signal).map(m=>m.emissiveColor.asArray()),terrainWire:rock.wireframe,terrainEmissive:rock.emissiveColor.asArray(),
      parts:owned.map(m=>({id:m.uniqueId,name:m.name,vertices:m.getTotalVertices(),indices:m.getTotalIndices(),position:m.position.asArray()}))};
  }
  return {scene,update,resetView(){setView(current.view);},auditLive:true,auditSnapshot};
 }catch(error){scene.dispose();throw error;}
}
