import {readdirSync,readFileSync} from 'node:fs';

const docsRoot=new URL('../../../docs/',import.meta.url);
export function listProjectDocs(root=docsRoot){
 const routes=[];
 function walk(dir,prefix=''){
  for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
   const source=prefix+entry.name;
   if(entry.isDirectory())walk(new URL(entry.name+'/',dir),source+'/');
   else if(entry.isFile()&&entry.name.endsWith('.md')&&entry.name!=='AGENTS.md'){
    const text=readFileSync(new URL(entry.name,dir),'utf8');
    const frontmatter=/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)?.[1];
    const slug=/^slug: (\/(?:[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*)?)\s*$/m.exec(frontmatter??'')?.[1];
    if(!slug)throw Error('Missing explicit project doc slug: '+source);
    routes.push({id:'project-doc:'+source,url:'docs'+slug+(slug==='/'?'':'/'),source,scope:'project'});
   }
  }
 }
 walk(root);
 if(new Set(routes.map(r=>r.url)).size!==routes.length)throw Error('Duplicate project documentation slug');
 if(!routes.some(r=>r.url==='docs/'))throw Error('Missing project documentation home');
 return routes;
}
