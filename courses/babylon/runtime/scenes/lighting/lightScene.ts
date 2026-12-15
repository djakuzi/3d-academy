import { ArcRotateCamera, Camera, Color3, Color4, DirectionalLight, HemisphericLight, Mesh, MeshBuilder, PointLight, Scene, SpotLight, StandardMaterial, Vector3 } from '@babylonjs/core';
import type { SceneFactory } from '../../sceneContract';
import { unitRay, directionGuide, spotGuide, spotTeachingView, defaults, type LightParameters } from '../../../laboratories/lighting/lightModel';

import { vectorArrowhead } from '../../../laboratories/mathematics/vectorMath';

const lightScene=(spotLesson:boolean):SceneFactory<LightParameters>=>(engine,canvas)=>{
  const scene=new Scene(engine);
  try{
    scene.clearColor=new Color4(.055,.09,.13,1);
    const view=spotLesson?spotTeachingView:{alpha:-Math.PI/3,beta:Math.PI/3,radius:10,target:[0,.8,0] as [number,number,number],fov:.8};
    const camera=new ArcRotateCamera('orbit',view.alpha,view.beta,view.radius,new Vector3(...view.target),scene);
    camera.fovMode=Camera.FOVMODE_VERTICAL_FIXED;camera.fov=view.fov;
    camera.lowerRadiusLimit=5;camera.upperRadiusLimit=18;camera.attachControl(canvas,true);
    const surface=new StandardMaterial('neutral',scene);
    surface.diffuseColor=new Color3(.72,.72,.72);surface.specularColor=Color3.Black();surface.maxSimultaneousLights=4;
    const floorSurface=new StandardMaterial('floor-surface',scene);
    // Give the focused SpotLight lesson enough neutral albedo to reveal its floor footprint without adding ambient fill.
    const floorAlbedo=spotLesson ? 0.62 : 0.36;
    floorSurface.diffuseColor=new Color3(floorAlbedo,floorAlbedo,floorAlbedo);floorSurface.specularColor=Color3.Black();floorSurface.maxSimultaneousLights=4;
    const floor=MeshBuilder.CreateGround('floor',{width:10,height:10},scene);floor.material=floorSurface;
    const sphere=MeshBuilder.CreateSphere('sphere',{diameter:2,segments:24},scene);sphere.position.set(-1.6,1,0);sphere.material=surface;
    const box=MeshBuilder.CreateBox('box',{size:1.6},scene);box.position.set(1.6,.8,0);box.material=surface;
    const hemi=new HemisphericLight('hemispheric',Vector3.Up(),scene);
    const directional=new DirectionalLight('directional',new Vector3(0,-1,1),scene);
    const point=new PointLight('point',new Vector3(0,4,-2),scene);
    const spot=new SpotLight('spot',new Vector3(0,4,-2),new Vector3(0,-1,1),Math.PI/3,2,scene);
    const lights={hemispheric:hemi,directional,point,spot};
    const fill=new HemisphericLight('fill',Vector3.Up(),scene);fill.intensity=.25;fill.diffuse=new Color3(.55,.7,1);fill.groundColor=new Color3(.15,.19,.3);fill.specular=Color3.Black();
    const marker=MeshBuilder.CreateSphere('source-marker',{diameter:.2,segments:12},scene);
    const markerMat=new StandardMaterial('marker',scene);markerMat.disableLighting=true;markerMat.emissiveColor=new Color3(1,.75,.22);marker.material=markerMat;
    const guideLines=(p:LightParameters)=>{
      const [start,end]=directionGuide(p);
      return [[start,end],...vectorArrowhead(start,end)].map(line=>line.map(v=>new Vector3(...v)));
    };
    const coneLines=(p:LightParameters)=>spotGuide(p).lines.map(line=>line.map(v=>new Vector3(...v)));
    const guide=MeshBuilder.CreateLineSystem('direction-guide',{lines:guideLines(defaults()),updatable:true},scene);
    guide.color=new Color3(1,.75,.22);guide.isPickable=false;
    const cone=MeshBuilder.CreateLineSystem('spot-section-guide',{lines:coneLines(defaults('spot')),updatable:true},scene);
    cone.color=new Color3(1,.75,.22);cone.isPickable=false;cone.setEnabled(false);
    marker.isPickable=false;
    const owned=scene.meshes.filter((m):m is Mesh=>m instanceof Mesh);
    const geometry=owned.map(m=>m.geometry),materials=owned.map(m=>m.material);
    const originalLights=[...scene.lights];
    function auditSnapshot(){
      return {identities:scene.meshes.length===owned.length&&owned.every((m,i)=>scene.meshes.includes(m)&&m.geometry===geometry[i]&&m.material===materials[i])&&scene.lights.length===originalLights.length&&originalLights.every(l=>scene.lights.includes(l)),
        meshes:scene.meshes.length,lights:scene.lights.length,
        world:[floor,sphere,box].map(m=>({id:m.uniqueId,position:m.position.asArray(),vertices:m.getTotalVertices(),indices:m.getTotalIndices(),material:m.material?.uniqueId})),
        neutral:surface.diffuseColor.asArray(),specular:surface.specularColor.asArray(),
        key:Object.fromEntries(Object.entries(lights).map(([name,l])=>[name,{id:l.uniqueId,enabled:l.isEnabled(),intensity:l.intensity,diffuse:l.diffuse.asArray(),specular:l.specular.asArray()}])),
        hemi:{direction:hemi.direction.asArray(),ground:hemi.groundColor.asArray()},
        directional:directional.direction.asArray(),point:{position:point.position.asArray(),range:point.range},
        spot:{position:spot.position.asArray(),direction:spot.direction.asArray(),angle:spot.angle,exponent:spot.exponent,range:spot.range},
        fill:{id:fill.uniqueId,enabled:fill.isEnabled(),intensity:fill.intensity,diffuse:fill.diffuse.asArray()},
        marker:{enabled:marker.isEnabled(),position:marker.position.asArray()},
        guide:{enabled:guide.isEnabled(),points:Array.from(guide.getVerticesData('position')??[])},
        cone:{enabled:cone.isEnabled(),points:Array.from(cone.getVerticesData('position')??[])}};
    }
    return {scene,auditLive:true,auditSnapshot,update(p){
      const direction=new Vector3(...unitRay(p.azimuth));
      const position=new Vector3(p.x,p.height,-2);
      hemi.direction.copyFrom(direction.negate());hemi.groundColor=Color3.FromHexString(p.ground);
      directional.direction.copyFrom(direction);
      point.position.copyFrom(position);point.range=p.range;
      spot.position.copyFrom(position);spot.direction.copyFrom(direction);spot.angle=p.angle*Math.PI/180;spot.exponent=p.exponent;spot.range=p.range;
      for(const [kind,light] of Object.entries(lights)){
        light.setEnabled(kind===p.kind&&p.enabled);light.intensity=p.intensity;
        light.diffuse=Color3.FromHexString(p.color);light.specular=Color3.Black();
      }
      fill.setEnabled(p.fill);
      const local=p.kind==='point'||p.kind==='spot';
      marker.position.copyFrom(position);marker.setEnabled(local&&p.enabled);
      MeshBuilder.CreateLineSystem('direction-guide',{lines:guideLines(p),instance:guide},scene);
      guide.setEnabled(p.kind!=='point'&&p.enabled);
      MeshBuilder.CreateLineSystem('spot-section-guide',{lines:coneLines(p),instance:cone},scene);
      cone.setEnabled(p.kind==='spot'&&p.enabled);
    },resetView(){camera.setTarget(new Vector3(...view.target));camera.alpha=view.alpha;camera.beta=view.beta;camera.radius=view.radius;camera.inertialAlphaOffset=0;camera.inertialBetaOffset=0;camera.inertialRadiusOffset=0;}};
  }catch(error){scene.dispose();throw error;}
};

export const createLightScene=lightScene(false);
export const createSpotLightScene=lightScene(true);
