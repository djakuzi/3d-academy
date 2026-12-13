// Classify actual emitted runtime chunks, not guessed hashed filenames.
export function classifyRuntimeChunks(graph){
 if(!Array.isArray(graph?.chunks)||graph.chunks.length===0||graph.chunkCount!==graph.chunks.length)throw Error('Missing client chunk graph');
 const babylon=new Set(),fixture=new Set();
 for(const chunk of graph.chunks){
  if(!Array.isArray(chunk.files)||!Array.isArray(chunk.moduleIdentifiers)||!chunk.moduleIdentifiers.length)throw Error('Missing client chunk evidence');
  const ids=chunk.moduleIdentifiers.map(id=>{
   if(typeof id!=='string'||!id.length)throw Error('Invalid client module identifier');
   return id.replaceAll('\\','/');
  });
  const engine=ids.some(id=>id.includes('/node_modules/@babylonjs/'));
  const probe=ids.some(id=>/\/src\/components\/courses\/FixtureRuntime\.ts(?:$|[?!| ])/.test(id));
  if(!engine&&!probe)continue;
  if(engine&&probe)throw Error('Mixed course runtime chunk');
  const files=chunk.files.filter(file=>typeof file==='string'&&/\.m?js$/.test(file));
  if(!files.length)throw Error('Runtime chunk has no emitted JS');
  for(const file of files){
   if(file.includes('\\')||file.split('/').some(part=>!part||part==='.'||part==='..'))throw Error('Unsafe runtime chunk path');
   (engine?babylon:fixture).add(file);
  }
 }
 if(!babylon.size||!fixture.size)throw Error('Missing course runtime chunks');
 for(const file of fixture)if(babylon.has(file))throw Error('Mixed course runtime asset');
 return {babylon:Array.from(babylon).sort(),fixture:Array.from(fixture).sort()};
}
