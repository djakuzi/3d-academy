// One public entry; underlying generators remain independently testable.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseCourseArgs,scaffoldCourse} from './scaffold-course.mjs';
import {parseCurriculumArgs,scaffoldCurriculum} from './scaffold-curriculum.mjs';
import {parseLabArgs,scaffoldLab} from './scaffold-lab.mjs';

export const help=[
 'node scripts/platform/academy.mjs course --id <id> --title <title> --description <text> --technology <name> --language <language> --version <version>',
 'node scripts/platform/academy.mjs module --course <id> --level <id> --module <id> --title <title>',
 'node scripts/platform/academy.mjs lesson --course <id> --level <id> --module <id> --id <suffix> --title <title> --outcome <text> [--outcome <text>] [--prerequisite <lesson-id>]',
 'node scripts/platform/academy.mjs lab --course <id> --lesson <lesson-id> --id <id> --title <title> --objective <text> --observation <text>',
 '',
 'All commands default to dry run. Add --apply to write planned sources. No activation or publication.',
].join('\n');

export function runAcademy(args,{root}={}){
 const [kind,...rest]=args;
 if(kind==='course'){
  const {options,apply}=parseCourseArgs(rest);
  return {applied:apply,plan:scaffoldCourse(options,{root,apply})};
 }
 if(kind==='module'||kind==='lesson'){
  const {options,apply}=parseCurriculumArgs(args);
  return {applied:apply,plan:scaffoldCurriculum(kind,options,{root,apply})};
 }
 if(kind==='lab'){
  const {options,apply}=parseLabArgs(rest);
  return {applied:apply,plan:scaffoldLab(options,{root,apply})};
 }
 throw Error('Unknown command: '+(kind??'')+'; use --help');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const args=process.argv.slice(2);
  if(args.length===1&&args[0]==='--help')console.log(help);
  else console.log(JSON.stringify(runAcademy(args),null,2));
 }catch(error){console.error(error.message);process.exitCode=1;}
}
