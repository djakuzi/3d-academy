import test from 'node:test';
import assert from 'node:assert/strict';
import {subscribeProgress,publishProgressChange} from '../src/platform/progressBrowser.ts';

const storageEvent=key=>Object.assign(new Event('storage'),{key});
const snapshot={progress:{lesson:'applied'},storageAvailable:true};

test('browser progress notifications are scoped by course and storage key',()=>{
 const host=new EventTarget(),reads=[],updates=[];
 const unsubscribeA=subscribeProgress('babylon','key-a',()=>reads.push('a'),value=>updates.push(['a',value]),host);
 const unsubscribeB=subscribeProgress('other','key-b',()=>reads.push('b'),value=>updates.push(['b',value]),host);
 host.dispatchEvent(storageEvent('unrelated'));
 host.dispatchEvent(storageEvent('key-a'));
 assert.deepEqual(reads,['a']);
 host.dispatchEvent(storageEvent(null));
 assert.deepEqual(reads,['a','a','b']);
 publishProgressChange('other',snapshot,host);
 assert.deepEqual(updates,[['b',snapshot]]);
 host.dispatchEvent(new Event('academy-progress-change'));
 assert.equal(updates.length,1);
 unsubscribeA();unsubscribeB();
 host.dispatchEvent(storageEvent(null));
 publishProgressChange('other',snapshot,host);
 assert.deepEqual(reads,['a','a','b']);
 assert.deepEqual(updates,[['b',snapshot]]);
});

test('subscriptions do not eagerly read storage or publish snapshots',()=>{
 const host=new EventTarget();
 const cleanup=subscribeProgress('babylon','key-a',()=>assert.fail('unexpected read'),()=>assert.fail('unexpected publish'),host);
 cleanup();
});
