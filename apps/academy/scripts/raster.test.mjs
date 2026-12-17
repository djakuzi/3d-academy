import test from 'node:test';
import assert from 'node:assert/strict';
import { inside, coverage, triangleAt } from '../../../courses/babylon/laboratories/introduction/rasterMath.ts';
test('point coverage handles both windings',()=>{const t=[[0,0],[1,0],[0,1]];assert.equal(inside(t,[.2,.2]),true);assert.equal(inside([...t].reverse(),[.2,.2]),true);assert.equal(inside(t,[.9,.9]),false);});
test('resolution determines sample count',()=>{assert.equal(coverage(triangleAt(0),12).length,144);assert.equal(coverage(triangleAt(0),24).length,576);});
test('translation changes raster pattern',()=>assert.notDeepEqual(coverage(triangleAt(0),12),coverage(triangleAt(.1),12)));

test('lesson practice distinguishes unchanged coverage from an added cell',()=>{
 const samples=[-.05,-.04,-.03,-.02].map(offset=>coverage(triangleAt(offset),6));
 assert.deepEqual(samples.map(cells=>cells.filter(Boolean).length),[6,6,6,7]);
 assert.deepEqual(samples[0],samples[1]);
 assert.deepEqual(samples[1],samples[2]);
 assert.equal(samples[2].filter((value,i)=>value!==samples[3][i]).length,1);
});

test('equal coverage counts can hide different raster patterns',()=>{
 const a=coverage(triangleAt(0),6),b=coverage(triangleAt(.05),6);
 assert.equal(a.filter(Boolean).length,6);assert.equal(b.filter(Boolean).length,6);
 assert.equal(a.filter((value,i)=>value!==b[i]).length,2);
});

test('graphics lesson: explained sample counts and single changed cell match the lab',()=>{
 const small=coverage(triangleAt(0),6),large=coverage(triangleAt(0),36);
 assert.equal(small.length,36);assert.equal(large.length,1296);
 assert.equal(small.filter(Boolean).length,6);assert.equal(large.filter(Boolean).length,240);
 const a=coverage(triangleAt(-.03),6),b=coverage(triangleAt(-.02),6);
 assert.deepEqual(a.flatMap((value,i)=>value===b[i]?[]:[i]),[26]);
 assert.equal(b[26],true);
});

test('graphics transfer task: new positive-offset intervals preserve or change the predicted cell',()=>{
 const at=x=>coverage(triangleAt(x),6);
 assert.deepEqual(at(.07),at(.08));
 assert.deepEqual(at(.08),at(.09));
 assert.equal(at(.07).filter(Boolean).length,7);
 const diff=(a,b)=>a.flatMap((v,i)=>v===b[i]?[]:[i]);
 assert.deepEqual(diff(at(.11),at(.12)),[20]);
 assert.equal(at(.11)[20],true);assert.equal(at(.12)[20],false);
 assert.deepEqual(diff(at(.14),at(.15)),[27]);
 assert.equal(at(.14)[27],false);assert.equal(at(.15)[27],true);
});
