// Production-only PWA inventory. No runtime dependency or external CDN.
const { readdirSync, readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { join, relative, sep } = require('node:path');
const { createHash } = require('node:crypto');
const { deflateSync } = require('node:zlib');
const {deployment}=require('../../../scripts/platform/deployment.cjs');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

function inventory(root) {
  const entries = [];
  function walk(dir) {
    for (const item of readdirSync(dir, {withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
      const file = join(dir,item.name);
      const path = relative(root,file).split(sep).join('/');
      if (item.isDirectory()) { if (!['docs','project-sources'].includes(path)) walk(file); continue; }
      if (!item.isFile() || /^(?:404(?:\/|\.html)|release-info\.json|academy-sw\.js|pwa\/inventory\.json)/.test(path) || /\.(?:map|txt)$/.test(path)) continue;
      if (!/\.(?:html|js|mjs|css|json|svg|png|jpe?g|webp|gif|ico|woff2?|ttf|wasm|glb|gltf|bin|ktx2|webmanifest)$/i.test(path)) continue;
      const bytes=readFileSync(file);
      const route=path.endsWith('index.html') ? path.slice(0,-10) : path;
      entries.push({route:route.split('/').map(encodeURIComponent).join('/'),hash:hash(bytes),size:bytes.length});
    }
  }
  walk(root);
  return entries.sort((a,b)=>a.route<b.route?-1:a.route>b.route?1:0);
}

// Small, deterministic PNG icon generator for the isometric Academy cube.
function icon(size) {
  const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b;};
  const chunk=(type,data)=>{
    const payload=Buffer.concat([Buffer.from(type),data]);
    let crc=0xffffffff;
    for(const byte of payload){crc^=byte;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    return Buffer.concat([u32(data.length),payload,u32(crc^0xffffffff)]);
  };
  const faces=[
    [[[256,96],[399,179],[256,261],[113,179]],[169,229,214]],
    [[[113,179],[256,261],[256,416],[113,333]],[50,124,120]],
    [[[256,261],[399,179],[399,333],[256,416]],[37,83,88]]
  ];
  const inside=(x,y,p)=>{let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;}return hit;};
  const pixels=Buffer.alloc(size*(size*3+1));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const face=faces.find(([p])=>inside((x+.5)*512/size,(y+.5)*512/size,p));
    const color=face?face[1]:[17,30,42];
    pixels.set(color,y*(size*3+1)+1+x*3);
  }
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',Buffer.concat([u32(size),u32(size),Buffer.from([8,2,0,0,0])])),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
}
function manifest(baseUrl=deployment.previewBasePath) {
  // Preserve the published manifest identity across the same-origin Pages path rename.
  const id=[deployment.basePath,deployment.legacyBasePath].includes(baseUrl)?deployment.legacyBasePath:baseUrl;
  return {id,name:deployment.name,short_name:deployment.name,description:'Практическое обучение 3D-графике для веб-разработчиков',lang:'ru',start_url:'../',scope:'../',display:'standalone',background_color:'#111820',theme_color:'#151e28',icons:[
    {src:'icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
    {src:'icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},
    {src:'icon-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}
  ]};
}
module.exports=function academyPwa(context,options={}){
  return {
    name:'academy-pwa',
    injectHtmlTags(){if(process.env.NODE_ENV==='development')return {};return {headTags:[
      {tagName:'link',attributes:{rel:'manifest',href:context.baseUrl+'pwa/manifest.webmanifest'}},
      {tagName:'link',attributes:{rel:'apple-touch-icon',href:context.baseUrl+'pwa/icon-192.png'}}
    ]};},
    async postBuild({outDir}){
      if(options.materializeLegacyRedirects===true){
        const {loadActiveRedirectOptions}=await import('../scripts/routes/route-manifest.mjs');
        const {replaceRenderedLegacyStubs}=await import('../scripts/routes/legacy-redirects.mjs');
        replaceRenderedLegacyStubs(outDir,loadActiveRedirectOptions(context.baseUrl));
      }
      const dir=join(outDir,'pwa');mkdirSync(dir,{recursive:true});
      writeFileSync(join(dir,'manifest.webmanifest'),JSON.stringify(manifest(context.baseUrl),null,2));
      for(const size of [192,512])writeFileSync(join(dir,'icon-'+size+'.png'),icon(size));
      const {metadata,worker}=buildWorker(outDir);
      writeFileSync(join(dir,'inventory.json'),JSON.stringify(metadata));
      writeFileSync(join(outDir,'academy-sw.js'),worker);
    }
  };
};
module.exports.inventory=inventory;
module.exports.icon=icon;
module.exports.manifest=manifest;

function buildWorker(outDir){
  const entries=inventory(outDir);
  const template=readFileSync(join(__dirname,'academy-worker.js'),'utf8');
  const version=hash(JSON.stringify(entries)+template).slice(0,24);
  const metadata={version,files:entries.length,bytes:entries.reduce((sum,e)=>sum+e.size,0)};
  return {metadata,worker:'const RELEASE = '+JSON.stringify({...metadata,entries})+';\n'+template};
}
module.exports.buildWorker=buildWorker;
