import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalModel,permittedModels,aiRequestTimeout} from '../src/ai-models.mjs';
test('Argon maps only to its Gemini successor without enabling disabled models',()=>{
 assert.equal(canonicalModel('gemini','gemini-4-argon'),'gemini-4-carbon');
 assert.equal(canonicalModel('openai','gemini-4-argon'),'gemini-4-argon');
 assert.deepEqual(permittedModels('gemini',['gemini-3.8-flash','gemini-4-argon','gemini-4-carbon']),['gemini-3.8-flash','gemini-4-carbon']);
 assert.deepEqual(permittedModels('gemini',[]),[]);
 assert.deepEqual(permittedModels('gemini',['gemini-3.8-flash']),['gemini-3.8-flash']);
 assert.deepEqual(permittedModels('openai',['gpt-5.4-mini']),['gpt-5.4-mini']);
});
test('Carbon and an unresolved Gemini server default have time to answer; other models retain their limits',()=>{
 for(const model of ['gemini-4-argon','gemini-4-carbon',''])assert.equal(aiRequestTimeout('gemini',model),135000);
 assert.equal(aiRequestTimeout(undefined,''),135000);
 assert.equal(aiRequestTimeout('gemini','gemini-3.8-flash'),55000);
 assert.equal(aiRequestTimeout('openai','gpt-5.4-mini'),55000);
 assert.equal(aiRequestTimeout('openai',''),55000);
});
