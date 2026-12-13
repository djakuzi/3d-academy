import test from 'node:test';
import assert from 'node:assert/strict';
import {selectLearningVersionEvidence} from '../src/core/learningVersion.ts';

test('version evidence requires exact equality and preserves matched history order',()=>{
 const history=[
  {renderer:'1.2.2',levels:['beginner','junior'],release:'old'},
  {renderer:'1.2.3',levels:['beginner'],release:'first'},
  {renderer:'1.2.3',levels:['beginner','middle'],release:'second'},
 ];
 const original=structuredClone(history);
 const result=selectLearningVersionEvidence('1.2.3',history,entry=>entry.renderer);
 assert.deepEqual(result,{entries:[history[1],history[2]],verifiedLevels:['beginner','middle'],hasEvidence:true});
 assert.deepEqual(history,original);
 for(const version of ['1.2.4','^1.2.3','1.2.3-beta','01.2.3'])assert.deepEqual(selectLearningVersionEvidence(version,history,entry=>entry.renderer),{entries:[],verifiedLevels:[],hasEvidence:false});
});
test('independent course histories cannot lend evidence even for identical versions',()=>{
 const first=[{babylon:'1.0.0',levels:['beginner']}];
 const second=[];
 assert.equal(selectLearningVersionEvidence('1.0.0',first,entry=>entry.babylon).hasEvidence,true);
 assert.deepEqual(selectLearningVersionEvidence('1.0.0',second,entry=>entry.renderer),{entries:[],verifiedLevels:[],hasEvidence:false});
 const other=[{renderer:'1.0.0',levels:['junior']}];
 assert.deepEqual(selectLearningVersionEvidence('1.0.0',other,entry=>entry.renderer).verifiedLevels,['junior']);
});
