// Permanent release client graph capture; binds emitted JavaScript to the artifact.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');

const selectorPackage=/(?:^|[\\/])node_modules[\\/](css-what|css-select|cheerio-select|cheerio|svgo|renderkid)(?=[\\/]|$)/g;

function collectClientChunks(compilation){
 const chunks=[];
 for(const chunk of compilation.chunks){
  const files=[...chunk.files].sort();
  if(!files.some(file=>/\.m?js$/.test(file)))continue;
  const seen=new Set(), identifiers=new Set(), packages=new Set();
  function visit(mod){
   if(!mod||seen.has(mod))return;
   seen.add(mod);
   for(const value of [mod.identifier(),mod.resource]){
    if(typeof value!=='string')continue;
    identifiers.add(value);
    for(const match of value.matchAll(selectorPackage))packages.add(match[1]);
   }
   // Webpack concatenated modules can hide the original resources.
   if(mod.modules&&typeof mod.modules[Symbol.iterator]==='function'){
    for(const nested of mod.modules)visit(nested);
   }
   if(mod.rootModule)visit(mod.rootModule);
  }
  for(const mod of compilation.chunkGraph.getChunkModulesIterable(chunk))visit(mod);
  assert.ok(identifiers.size,'Missing module identifiers for emitted JS chunk');
  chunks.push({id:chunk.id,files,moduleIdentifiers:[...identifiers].sort(),selectorPackages:[...packages].sort()});
 }
 assert.ok(chunks.length,'No emitted client JS chunks observed');
 return chunks;
}

module.exports=function clientGraph(){
 const output=process.env.RELEASE_GRAPH_DIR;
 assert.ok(output,'Client graph requires RELEASE_GRAPH_DIR');
 return {
  name:'academy-client-graph',
  configureWebpack(_config,isServer){
   if(isServer)return {};
   return {plugins:[{apply(compiler){
    compiler.hooks.done.tap('AcademyClientGraph',stats=>{
     assert.ok(!stats.hasErrors(),'Client compilation failed');
     const chunks=collectClientChunks(stats.compilation);
     const {hash,safeRelative}=require('./release-artifact-evidence.cjs');
     const files=[...new Set(chunks.flatMap(c=>c.files.filter(f=>/\.m?js$/.test(f))))].sort((a,b)=>a.localeCompare(b,'en'));
     const assetHashes=files.map(file=>({file:safeRelative(file),sha256:hash(fs.readFileSync(path.join(stats.compilation.outputOptions.path,file)))}));
     const matched=chunks.filter(chunk=>chunk.selectorPackages.length).map(({id,files,selectorPackages})=>({id,files,selectorPackages}));
     fs.mkdirSync(output,{recursive:true});
     fs.writeFileSync(path.join(output,'client-modules.json'),JSON.stringify({
      sha:process.env.GITHUB_SHA,chunkCount:chunks.length,matched,chunks,assetHashes
     },null,2)+'\n');
    });
   }}]};
  }
 };
};
module.exports.collectClientChunks=collectClientChunks;
