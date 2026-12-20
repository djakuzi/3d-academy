// Read-only source dependency inventory. Uses the existing locked Academy
// TypeScript and Docusaurus MDX parser. This is not a module-resolution gate.
import {execFileSync} from 'node:child_process';
import {readFileSync,lstatSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,posix} from 'node:path';
import ts from 'typescript';
import {createProcessor} from '@mdx-js/mdx';
import remarkFrontmatter from 'remark-frontmatter';

const root=fileURLToPath(new URL('../../../../',import.meta.url));
const codePattern=/\.(?:[cm]?[jt]s|[jt]sx)$/;
const mdxPattern=/\.mdx$/;
const sourcePattern=path=>codePattern.test(path)||mdxPattern.test(path);
const extensions=['.ts','.tsx','.mts','.cts','.js','.jsx','.mjs','.cjs','.json','.mdx','.css','.d.mts','.d.ts'];

export function owner(path){
 const [first,second]=path.split('/');
 if(['apps','courses','packages','scripts'].includes(first)&&second)return first+'/'+second;
 return first.includes('.')?'root':first;
}

export function scanCode(source,path){
 const ast=ts.createSourceFile(path,source,ts.ScriptTarget.Latest,true);
 const edges=[];
 const add=(node,kind,at,typeOnly=false)=>{
  const line=ast.getLineAndCharacterOfPosition(at.getStart(ast)).line+1;
  edges.push({kind,line,specifier:node&&ts.isStringLiteralLike(node)?node.text:null,typeOnly});
 };
 function visit(n){
  if(ts.isImportDeclaration(n))add(n.moduleSpecifier,'import',n,!!n.importClause?.isTypeOnly);
  else if(ts.isExportDeclaration(n)&&n.moduleSpecifier)add(n.moduleSpecifier,'re-export',n,n.isTypeOnly);
  else if(ts.isImportEqualsDeclaration(n)&&ts.isExternalModuleReference(n.moduleReference))add(n.moduleReference.expression,'import-equals',n,n.isTypeOnly);
  else if(ts.isImportTypeNode(n))add(ts.isLiteralTypeNode(n.argument)?n.argument.literal:null,'import-type',n,true);
  else if(ts.isCallExpression(n)){
   const e=n.expression;
   if(e.kind===ts.SyntaxKind.ImportKeyword)add(n.arguments[0],'dynamic-import',n);
   else if(ts.isIdentifier(e)&&e.text==='require')add(n.arguments[0],'require',n);
   else if(ts.isPropertyAccessExpression(e)&&ts.isIdentifier(e.expression)&&e.expression.text==='require'&&e.name.text==='resolve')add(n.arguments[0],'require-resolve',n);
  }
  ts.forEachChild(n,visit);
 }
 visit(ast);
 return {edges,diagnostics:ast.parseDiagnostics.map(d=>({line:ast.getLineAndCharacterOfPosition(d.start??0).line+1,message:ts.flattenDiagnosticMessageText(d.messageText,' ')}))};
}

// MDX is parsed as MDX, never scanned as prose or fenced examples. Inspect
// the ESTree programs attached to executable ESM/JS expression nodes.
export function scanMdx(source){
 const edges=[];
 try{
  const tree=createProcessor({remarkPlugins:[remarkFrontmatter]}).parse(source);
  const visited=new Set();
  function inspectJs(n,fallbackLine){
   if(!n||typeof n!=='object'||visited.has(n))return;
   visited.add(n);
   const add=(s,kind)=>edges.push({kind,line:n.loc?.start?.line??fallbackLine,specifier:s?.type==='Literal'&&typeof s.value==='string'?s.value:null,typeOnly:false});
   if(n.type==='ImportDeclaration')add(n.source,'import');
   else if((n.type==='ExportNamedDeclaration'||n.type==='ExportAllDeclaration')&&n.source)add(n.source,'re-export');
   else if(n.type==='ImportExpression')add(n.source,'dynamic-import');
   else if(n.type==='CallExpression'){
    if(n.callee?.type==='Identifier'&&n.callee.name==='require')add(n.arguments[0],'require');
    else if(n.callee?.type==='MemberExpression'&&!n.callee.computed&&n.callee.object?.name==='require'&&n.callee.property?.name==='resolve')add(n.arguments[0],'require-resolve');
   }
   for(const [key,value] of Object.entries(n)){
    if(['loc','range','start','end','comments','tokens'].includes(key))continue;
    if(Array.isArray(value))for(const child of value)inspectJs(child,fallbackLine);
    else if(value&&typeof value==='object')inspectJs(value,fallbackLine);
   }
  }
  function visit(n,line=1){
   if(!n||typeof n!=='object')return;
   const at=n.position?.start?.line??line;
   if(n.data?.estree)inspectJs(n.data.estree,at);
   for(const child of n.children??[])visit(child,at);
   for(const attr of n.attributes??[]){
    visit(attr,at);
    if(attr.value&&typeof attr.value==='object')visit(attr.value,at);
   }
  }
  visit(tree);
  return {edges,diagnostics:[]};
 }catch(error){
  return {edges,diagnostics:[{line:error.line??error.position?.start?.line??1,message:String(error.reason??error.message??error)}]};
 }
}

const generated=path=>/^(?:apps\/academy\/src\/(?:generated|curriculum\/generated)\/|apps\/documentation\/src\/generated\/)/.test(path);
function siteRoot(path){
 if(path.startsWith('apps/academy/')||path.startsWith('courses/'))return 'apps/academy';
 if(path.startsWith('apps/documentation/')||path.startsWith('docs/'))return 'apps/documentation';
 return null;
}
export function resolveEdge(source,specifier,tracked){
 if(specifier===null)return {resolution:'computed',target:null};
 const clean=specifier.split('?')[0];
 let candidate;
 if(clean.startsWith('./')||clean.startsWith('../'))candidate=posix.normalize(posix.join(posix.dirname(source),clean));
 else if(clean.startsWith('@site/')){
  const site=siteRoot(source);
  if(!site)return {resolution:'unresolved-alias',target:null};
  candidate=posix.normalize(site+'/'+clean.slice(6));
 }else if(/^@(?:theme(?:-original|-init)?|generated|docusaurus)(?:\/|$)/.test(clean))return {resolution:'framework',target:null};
 else if(clean.startsWith('node:'))return {resolution:'node',target:null};
 else if(clean.startsWith('/')||clean.startsWith('#'))return {resolution:'unresolved-alias',target:null};
 else return {resolution:'external',target:null};
 if(candidate==='..'||candidate.startsWith('../'))return {resolution:'outside-repository',target:candidate};
 if(tracked.has(candidate))return {resolution:'tracked',target:candidate};
 const options=[...extensions.map(ext=>candidate+ext),...extensions.map(ext=>candidate+'/index'+ext)];
 if(/\.m?js$/.test(candidate))options.push(candidate.replace(/\.mjs$/,'.mts').replace(/\.js$/,'.ts'),candidate.replace(/\.js$/,'.tsx'));
 const matches=[...new Set(options.filter(path=>tracked.has(path)))];
 if(matches.length===1)return {resolution:'tracked',target:matches[0]};
 if(matches.length>1)return {resolution:'ambiguous-local',target:candidate,candidates:matches.sort()};
 if(generated(candidate))return {resolution:'generated',target:candidate};
 return {resolution:'unresolved-local',target:candidate};
}

export function inventory(cwd=root){
 const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:32*1024*1024});
 const paths=git('ls-files','-z').split('\0').filter(path=>path&&existsSync(resolve(cwd,path))).sort();
 const tracked=new Set(paths),files=[],edges=[],diagnostics=[],skipped=[],byResolution={},crossOwner={};
 const sha=git('rev-parse','HEAD').trim();
 const dirtyTracked=Boolean(git('status','--porcelain','--untracked-files=no').trim());
 for(const path of paths){
  if(!sourcePattern(path))continue;
  const full=resolve(cwd,path);
  if(!lstatSync(full).isFile()){skipped.push({path,reason:'non-regular'});continue;}
  const source=readFileSync(full,'utf8');
  const result=mdxPattern.test(path)?scanMdx(source):scanCode(source,path);
  files.push({path,owner:owner(path),kind:mdxPattern.test(path)?'mdx':'code',edges:result.edges.length});
  for(const d of result.diagnostics)diagnostics.push({path,...d});
  for(const edge of result.edges){
   const resolved=resolveEdge(path,edge.specifier,tracked);
   const sourceOwner=owner(path),targetOwner=resolved.target?owner(resolved.target):null;
   edges.push({source:path,sourceOwner,...edge,...resolved,targetOwner});
   byResolution[resolved.resolution]=(byResolution[resolved.resolution]??0)+1;
   if(resolved.resolution==='tracked'&&sourceOwner!==targetOwner){
    const key=sourceOwner+' -> '+targetOwner;
    crossOwner[key]=(crossOwner[key]??0)+1;
   }
  }
 }
 return {schemaVersion:1,sha,dirtyTracked,tracked:paths.length,files,edges,diagnostics,skipped,byResolution,crossOwner,
  scopeLimits:['Tracked JS/TS/JSX/TSX and MDX executable imports only. Fenced examples, CSS imports, Markdown links, package scripts, resource URLs and generated file contents are not module edges.','Local resolution is a tracked-path approximation, not the Docusaurus/Webpack/TypeScript resolver. Computed and unresolved specifiers are reported for manual review. External and framework specifiers are not resolved to installed packages.']};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const report=inventory(),json=JSON.stringify(report,null,2)+'\n';
 if(process.argv[2]){
  writeFileSync(process.argv[2],json);
  console.log(JSON.stringify({sha:report.sha,dirtyTracked:report.dirtyTracked,tracked:report.tracked,code:report.files.filter(f=>f.kind==='code').length,mdx:report.files.filter(f=>f.kind==='mdx').length,edges:report.edges.length,diagnostics:report.diagnostics.length,skipped:report.skipped.length,byResolution:report.byResolution,crossOwner:report.crossOwner}));
 }else process.stdout.write(json);
}
