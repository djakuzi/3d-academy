import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {optionOrder,isCorrectAnswer,scoreAnswers,isAssessmentComplete} from '../../../packages/learning-core/assessment.mjs';
test('SSR-safe deterministic order',()=>assert.deepEqual(optionOrder('Вопрос',4,0),optionOrder('Вопрос',4,0)));
test('option identity is preserved for every attempt',()=>{for(let n=0;n<20;n++)for(const count of [2,3,4,5])assert.deepEqual(optionOrder('Вопрос',count,n).sort((a,b)=>a-b),Array.from({length:count},(_,i)=>i));});
test('correct source index appears in multiple positions',()=>{const positions=new Set(Array.from({length:20},(_,i)=>optionOrder('Вопрос '+i,3).indexOf(0)));assert.ok(positions.size>1);});

const questions=Object.freeze([
 Object.freeze({prompt:'A',options:Object.freeze(['a','b','c']),answer:1,explanation:'A'}),
 Object.freeze({prompt:'B',options:Object.freeze(['x','y']),answer:0,explanation:'B'}),
]);
test('self-check counts source option IDs regardless of display order',()=>{
 for(let attempt=0;attempt<20;attempt++){
  const answers=Object.freeze(Object.fromEntries(questions.map((q,i)=>[i,optionOrder(q.prompt,q.options.length,attempt).find(id=>id===q.answer)])));
  assert.equal(isAssessmentComplete(questions,answers),true);
  assert.equal(scoreAnswers(questions,answers),2);
 }
 assert.equal(scoreAnswers(questions,{0:0,1:0}),1);
 assert.equal(scoreAnswers(questions,{}),0);
});
test('incomplete and invalid answers cannot complete the self-check',()=>{
 for(const answers of [{},{0:1},{0:1,2:0},{0:1,1:2},{0:1,1:-1},{0:1,1:0.5},{0:'1',1:0}]){
  assert.equal(isAssessmentComplete(questions,answers),false);
 }
 assert.equal(isAssessmentComplete(questions,{0:1,1:1}),true,'wrong answers still count as submitted');
 assert.equal(isCorrectAnswer(questions[0],undefined),false);
 assert.equal(isCorrectAnswer(questions[0],1),true);
});


// The Beginner inventory is course-specific, not a platform-wide quiz quota.
// Parse only literal question arrays from canonical MDX, never execute lesson code.
const beginnerRoot=new URL('../../../courses/babylon/curriculum/beginner/',import.meta.url);
const expectedForms=JSON.parse(readFileSync(new URL('../tests/beginner-formative-checks.json',import.meta.url),'utf8'));
const registry=JSON.parse(readFileSync(new URL('registry.json',beginnerRoot),'utf8'));

function literalQuestions(expression,id){
 const source=ts.createSourceFile('questions.ts','const questions = '+expression+';',ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
 assert.deepEqual(source.parseDiagnostics,[],id+' invalid question expression');
 assert.equal(source.statements.length,1,id+' expected a single literal expression');
 const statement=source.statements[0];
 assert.ok(ts.isVariableStatement(statement),id);
 const declarations=statement.declarationList.declarations;
 assert.equal(declarations.length,1,id);
 const array=declarations[0].initializer;
 assert.ok(array&&ts.isArrayLiteralExpression(array),id+' questions must be an array literal');
 return array.elements.map(element=>{
  assert.ok(ts.isObjectLiteralExpression(element),id+' expected a question object');
  const q=Object.create(null);
  for(const property of element.properties){
   assert.ok(ts.isPropertyAssignment(property)&&ts.isIdentifier(property.name),id+' expected a literal property');
   const key=property.name.text,value=property.initializer;
   assert.ok(!Object.hasOwn(q,key),id+' duplicate property '+key);
   if(key==='options'){
    assert.ok(ts.isArrayLiteralExpression(value),id);
    q[key]=value.elements.map(option=>{assert.ok(ts.isStringLiteral(option),id);return option.text;});
   }else if(key==='answer'){
    assert.ok(ts.isNumericLiteral(value),id);
    q[key]=Number(value.text);
   }else{
    assert.ok(['prompt','explanation'].includes(key)&&ts.isStringLiteral(value),id);
    q[key]=value.text;
   }
  }
  assert.deepEqual(Object.keys(q).sort(),['answer','explanation','options','prompt'],id);
  assert.ok(q.prompt.trim()&&q.explanation.trim(),id+' missing prompt or feedback');
  assert.ok(q.options.length>=2&&q.options.every(option=>option.trim()),id+' missing options');
  assert.equal(new Set(q.options).size,q.options.length,id+' duplicate choices');
  assert.ok(Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.options.length,id+' invalid answer');
  return q;
 });
}

test('Beginner formative checks are consolidated without removing lesson progress',()=>{
 const actual={};
 let lessonCount=0;
 for(const module of registry.modules){
  for(const lesson of module.lessons){
   const id=lesson.id,source=readFileSync(new URL(module.id+'/'+id+'.mdx',beginnerRoot),'utf8');
   lessonCount++;
   const blocks=[...source.matchAll(/<KnowledgeCheck\s+questions=\{(\[[\s\S]*?\])\}\s*\/>/g)];
   const count=expectedForms[id]??0;
   assert.equal((source.match(/<KnowledgeCheck\b/g)??[]).length,blocks.length,id+' unexpected check syntax');
   assert.equal(blocks.length,count?1:0,id+' misplaced formative check');
   assert.equal((source.match(/import KnowledgeCheck from /g)??[]).length,count?1:0,id+' import mismatch');
   assert.equal((source.match(/<LessonProgress\b/g)??[]).length,1,id+' progress missing or duplicated');
   assert.ok(source.includes('<LessonProgress id="'+id+'" />'),id+' progress ID mismatch');
   if(!count)continue;
   const questions=literalQuestions(blocks[0][1],id);
   assert.equal(questions.length,count,id+' question count');
   assert.equal(new Set(questions.map(q=>q.prompt)).size,count,id+' repeated prompt');
   actual[id]=count;
   const answers=Object.fromEntries(questions.map((q,i)=>[i,q.answer]));
   assert.equal(isAssessmentComplete(questions,answers),true,id);
   assert.equal(scoreAnswers(questions,answers),count,id);
   for(const attempt of [0,1,2])for(const q of questions)
    assert.deepEqual(optionOrder(q.prompt,q.options.length,attempt).sort((a,b)=>a-b),q.options.map((_,i)=>i),id);
  }
  assert.ok(Object.hasOwn(expectedForms,module.lessons.at(-1).id),module.id+' missing concluding check');
 }
 assert.equal(lessonCount,72);
 assert.deepEqual(actual,expectedForms);
 assert.equal(Object.keys(actual).length,13);
 assert.equal(Object.values(actual).reduce((a,b)=>a+b,0),53);
});
