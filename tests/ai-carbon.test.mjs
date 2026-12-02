import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {access, readFile, writeFile, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from 'esbuild';

const carbon='gemini-4-carbon',argon='gemini-4-argon',flash='gemini-3.8-flash';
const origin='https://marcelkometz-web.github.io',family='936a916b-e153-45fb-8528-76e20d1d508d';
const user={id:'00000000-0000-4000-8000-000000000001',email_confirmed_at:'2026-01-01',is_anonymous:false};
const providerKey='test-only-carbon-provider-canary',errorCanary='PRIVATE_PROVIDER_ERROR_CANARY';
const original={fetch:globalThis.fetch,Deno:globalThis.Deno,sdk:globalThis.__carbonTestSDK,timeout:Object.getOwnPropertyDescriptor(AbortSignal,'timeout'),warn:console.warn};
const scratch=[];
const gardenSource=new URL('../../garten/supabase/functions/garden-ai/index.ts',import.meta.url);
const gardenAvailable=await access(gardenSource).then(()=>true,error=>{if(error.code==='ENOENT')return false;throw error;});
const gardenOptions=gardenAvailable?{}:{skip:'Sibling garden Edge source is unavailable in this checkout.'};
let state;
function initial(models=[carbon]){
  state={user,session:true,member:{family_id:family,preferred_ai_provider:'gemini'},caps:{blocked:false,ai:true,maintenance:false,models:{gemini:models,openai:['gpt-5.4-mini']}},key:providerKey,quota:true,rpcs:[],clients:[],authCalls:0,fetches:[],timeouts:[],warnings:[],env:{},response:()=>geminiResponse('Garten und Küche.')};
}
function geminiResponse(text,finishReason='STOP'){
  return new Response(JSON.stringify({candidates:[{finishReason,content:{parts:[{thought:true,text:'Nicht veröffentlichen.'},{text}]}}]}),{headers:{'content-type':'application/json'}});
}
function openaiResponse(text='Kurz dünsten.'){
  return new Response(JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text,annotations:[{type:'url_citation',url:'https://example.invalid/source',title:'Quelle'}]}]}]}),{headers:{'content-type':'application/json'}});
}
const sdk={createClient(url,key,options){
  state.clients.push({url,key,options});
  return {auth:{getUser:async()=>{state.authCalls++;return {data:{user:state.user},error:null};}},from(table){
    const result=()=>({data:table==='rg_members'?state.member:[],error:null});
    const query={select(){return query;},eq(){return query;},in(){return query;},maybeSingle:async()=>result(),then(ok,bad){return Promise.resolve(result()).then(ok,bad);}};
    return query;
  },rpc:async(name,args)=>{
    state.rpcs.push({name,args});
    if(name==='recipe_session_valid')return {data:state.session,error:null};
    if(name==='rg_app_capabilities')return {data:state.caps,error:null};
    if(name==='rg_get_ai_provider_key')return {data:state.key,error:null};
    if(name==='rg_claim_ai_request_v2')return {data:state.quota,error:null};
    throw new Error('Unexpected mocked RPC: '+name);
  }};
}};
globalThis.__carbonTestSDK=sdk;
globalThis.Deno={env:{get(name){return state.env[name]??({SUPABASE_URL:'https://test.example.invalid',SUPABASE_ANON_KEY:'test-public-key',SUPABASE_SERVICE_ROLE_KEY:'test-server-key'})[name];}},serve(fn){globalThis.__carbonServe=fn;}};
globalThis.fetch=async(url,options)=>{state.fetches.push({url:String(url),options,payload:JSON.parse(options.body)});return state.response();};
Object.defineProperty(AbortSignal,'timeout',{configurable:true,writable:true,value(ms){state.timeouts.push(ms);return new AbortController().signal;}});
after(async()=>{
  globalThis.fetch=original.fetch;globalThis.Deno=original.Deno;globalThis.__carbonTestSDK=original.sdk;delete globalThis.__carbonServe;
  Object.defineProperty(AbortSignal,'timeout',original.timeout);console.warn=original.warn;
  await Promise.all(scratch.map(path=>rm(path,{recursive:true,force:true})));
});
async function loadHandler(app,env={}){
  initial();state.env=env;
  const directory=await mkdtemp(join(tmpdir(),'ai-carbon-test-'));scratch.push(directory);
  const outfile=join(directory,'handler.mjs');
  const entry=app==='recipes'?new URL('../supabase/functions/recipes-ai/index.ts',import.meta.url):gardenSource;
  await build({entryPoints:[fileURLToPath(entry)],outfile,bundle:true,platform:'neutral',format:'esm',external:['npm:*'],logLevel:'silent'});
  const bundled=await readFile(outfile,'utf8');
  const injected=bundled.replace(/import\s*\{\s*createClient\s*\}\s*from\s*["']npm:[^"']+["'];/,'const {createClient}=globalThis.__carbonTestSDK;');
  assert.notEqual(injected,bundled,'the SDK import must be replaced before loading an Edge handler');
  await writeFile(outfile,injected);
  await import(pathToFileURL(outfile));
  return globalThis.__carbonServe;
}
const handlers={recipes:await loadHandler('recipes'),garden:gardenAvailable?await loadHandler('garden'):null};
function body(app,extra={}){return {mode:app==='recipes'?'chat':'question',question:'Was hilft beim Brokkoli?',provider:'gemini',model:carbon,consent:true,...extra};}
function request(value,{auth=true,requestOrigin=origin,method='POST'}={}){
  return new Request('https://test.example.invalid',{method,headers:{'Content-Type':'application/json',Origin:requestOrigin,...(auth?{Authorization:'Bearer test-jwt'}:{})},...(method==='OPTIONS'?{}:{body:JSON.stringify(value)})});
}
async function call(app,value=body(app),options){const response=await handlers[app](request(value,options));return {status:response.status,headers:response.headers,body:response.status===204?null:await response.json()};}
function claimed(){return state.rpcs.filter(call=>call.name==='rg_claim_ai_request_v2');}
function assertNoProviderAccess(){assert.equal(state.fetches.length,0);assert.equal(state.rpcs.some(call=>call.name==='rg_get_ai_provider_key'),false);assert.equal(claimed().length,0);}

test('the general family assistant uses the existing membership, model, quota and consent checks',async()=>{
  const question=body('recipes',{mode:'assistant',question:'Was gibt es heute Neues?',webSearch:true});
  initial();state.member=null;
  assert.equal((await call('recipes',question)).status,403);assertNoProviderAccess();
  initial();state.session=false;
  assert.equal((await call('recipes',question)).status,401);assertNoProviderAccess();
  initial();state.caps.ai=false;
  assert.equal((await call('recipes',question)).status,403);assertNoProviderAccess();
  initial();
  assert.equal((await call('recipes',{...question,consent:false})).status,400);assertNoProviderAccess();
  initial();state.quota=false;
  assert.equal((await call('recipes',question)).status,429);assert.equal(state.fetches.length,0);
  initial();
  assert.equal((await call('recipes',question)).status,200);
  assert.deepEqual(claimed().map(hit=>hit.args),[{provider:'gemini',model:carbon}]);
  const payload=state.fetches[0].payload;
  assert.match(payload.systemInstruction.parts[0].text,/Alltags-Assistent/);
  assert.deepEqual(payload.tools,[{google_search:{}}]);
});

for(const app of ['recipes','garden']){
  const options=app==='garden'?gardenOptions:{};
  test(`${app}: legacy and canonical selections share Carbon permission, while quota keeps the permitted policy ID`,options,async()=>{
    for(const selected of [argon,carbon])for(const permitted of [[argon],[carbon],[argon,carbon]]){
      initial(permitted);
      const result=await call(app,body(app,{model:selected}));
      assert.equal(result.status,200,JSON.stringify({selected,permitted,body:result.body}));
      assert.match(state.fetches[0].url,/\/models\/gemini-4-carbon:generateContent$/);
      assert.deepEqual(claimed().map(call=>call.args),[{provider:'gemini',model:permitted.includes(carbon)?carbon:argon}]);
      if(app==='recipes')assert.equal(result.body.model,carbon);
    }
  });
  test(`${app}: neither Carbon spelling bypasses disabled model permissions`,options,async()=>{
    for(const selected of [argon,carbon]){
      initial([flash]);
      assert.equal((await call(app,body(app,{model:selected}))).status,403);
      assertNoProviderAccess();
    }
    initial([argon,carbon]);state.caps.ai=false;
    assert.equal((await call(app)).status,403);assertNoProviderAccess();
  });
  test(`${app}: CORS, authentication and family gates stop before key retrieval or quota`,options,async()=>{
    initial();assert.equal((await call(app,body(app),{requestOrigin:'https://untrusted.example.invalid'})).status,403);
    assert.equal(state.clients.length,0);assertNoProviderAccess();
    initial();const preflight=await call(app,body(app),{method:'OPTIONS',auth:false});assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),origin);assert.equal(state.clients.length,0);assertNoProviderAccess();
    initial();assert.equal((await call(app,body(app),{auth:false})).status,401);assert.equal(state.clients.length,0);assertNoProviderAccess();
    initial();state.user=null;assert.equal((await call(app)).status,401);assertNoProviderAccess();
    initial();state.member=null;assert.equal((await call(app)).status,403);assertNoProviderAccess();
  });
  test(`${app}: exhausted quota prevents the provider request`,options,async()=>{
    initial([argon]);state.quota=false;
    assert.equal((await call(app,body(app,{model:carbon}))).status,429);
    assert.deepEqual(claimed().map(call=>call.args),[{provider:'gemini',model:argon}]);assert.equal(state.fetches.length,0);
  });
  test(`${app}: Carbon MAX_TOKENS refuses partial output without exposing it`,options,async()=>{
    initial();state.response=()=>geminiResponse('PARTIAL_ANSWER_CANARY','MAX_TOKENS');
    let result=await call(app);
    assert.equal(result.status,502);assert.equal(typeof result.body.error,'string');assert.ok(result.body.error.length>20);assert.ok(!JSON.stringify(result.body).includes('PARTIAL_ANSWER_CANARY'));
    if(app==='recipes'){
      initial();state.response=()=>geminiResponse('{"title":"Seemingly valid but incomplete recipe"}','MAX_TOKENS');
      result=await call(app,body(app,{mode:'recipe'}));assert.equal(result.status,502);assert.equal(result.body.recipe,undefined);
    }
  });
  test(`${app}: provider errors and thrown failures never reveal provider text, keys or prompts`,options,async()=>{
    for(const fail of [()=>new Response(JSON.stringify({error:{message:errorCanary+' '+providerKey}}),{status:403}),()=>{throw new Error(errorCanary+' '+providerKey);}]){
      initial();state.response=fail;
      let result;const previousWarn=console.warn;console.warn=(...args)=>state.warnings.push(args.join(' '));
      try{result=await call(app,body(app,{question:'PRIVATE_PROMPT_CANARY'}));}finally{console.warn=previousWarn;}
      assert.ok(result.status>=500);
      const visible=JSON.stringify(result.body)+' '+state.warnings.join(' ');
      for(const canary of [providerKey,errorCanary,'PRIVATE_PROMPT_CANARY'])assert.ok(!visible.includes(canary));
    }
  });
}

test('recipes: Carbon effort sets thinking separately from its 32768-token shared budget and 120-second timeout',async()=>{
  for(const [effort,thinking] of [['low','LOW'],['medium','MEDIUM'],['high','HIGH'],['invalid','MEDIUM']]){
    initial();state.response=()=>geminiResponse('{"title":"Brokkoli","category":["mittag"]}');
    const result=await call('recipes',body('recipes',{mode:'recipe',effort,image:'YQ==',history:[{role:'assistant',text:'Welche Zutaten?'}]}));
    assert.equal(result.status,200);assert.equal(result.body.recipe.title,'Brokkoli');
    const payload=state.fetches[0].payload;
    assert.ok(payload.generationConfig.maxOutputTokens>=32768);assert.deepEqual(payload.generationConfig.thinkingConfig,{thinkingLevel:thinking});assert.equal(payload.generationConfig.responseMimeType,'application/json');
    assert.deepEqual(state.timeouts,[120000]);assert.equal(payload.contents[0].role,'model');assert.deepEqual(payload.contents[1].parts[1],{inline_data:{mime_type:'image/jpeg',data:'YQ=='}});
  }
});

test('garden: all Carbon tasks use low thinking, a 32768-token budget and the longer timeout',gardenOptions,async()=>{
  const plant={name:'Tomate',variety:'Roma',category:'Gemüse',months:[3]};
  const cases=[
    [{mode:'check'},'Garten'],
    [{mode:'question'},'Regelmäßig gießen.'],
    [{mode:'scan',image:'YQ==',mimeType:'image/jpeg'},JSON.stringify(plant)],
    [{mode:'variety',name:'Tomate',variety:'Roma'},JSON.stringify({identified:true,plant})],
    [{mode:'layout',images:[{data:'YQ==',mimeType:'image/jpeg'}],knownBedIds:[],width_cm:1000,length_cm:1000},JSON.stringify({layout:{features:[]},positions:[]})],
  ];
  for(const [input,text] of cases){
    initial();state.response=()=>geminiResponse(text);
    const result=await call('garden',body('garden',input));assert.equal(result.status,200,JSON.stringify({input,body:result.body}));
    const config=state.fetches[0].payload.generationConfig;
    assert.ok(config.maxOutputTokens>=32768);assert.deepEqual(config.thinkingConfig,{thinkingLevel:'LOW'});assert.deepEqual(state.timeouts,[120000]);
    if(input.mode==='check')assert.equal(result.body.model,carbon);
  }
});

test('garden: an Argon configured default and old-policy fallback both select Carbon without broadening access',gardenOptions,async()=>{
  const configured=await loadHandler('garden',{GEMINI_MODEL:argon});
  initial([argon]);const result=await configured(request(body('garden',{model:undefined})));
  assert.equal(result.status,200);assert.match(state.fetches[0].url,/\/gemini-4-carbon:generateContent$/);assert.equal(claimed()[0].args.model,argon);
  initial([argon]);const fallback=await call('garden',body('garden',{model:undefined}));
  assert.equal(fallback.status,200);assert.match(state.fetches[0].url,/\/gemini-4-carbon:generateContent$/);assert.equal(claimed()[0].args.model,argon);
});

test('recipes: other Gemini models retain their budgets, omit Carbon thinking settings and keep short timeouts',async()=>{
  initial([flash]);await call('recipes',body('recipes',{model:flash,effort:'low',webSearch:true}));
  assert.equal(state.fetches[0].payload.generationConfig.maxOutputTokens,2048);assert.equal(state.fetches[0].payload.generationConfig.thinkingConfig,undefined);assert.deepEqual(state.timeouts,[45000]);assert.deepEqual(state.fetches[0].payload.tools,[{google_search:{}}]);
});

test('garden: other Gemini models retain their default, budget and short connection-check timeout',gardenOptions,async()=>{
  initial([flash]);const result=await call('garden',body('garden',{mode:'check',model:undefined}));
  assert.equal(result.status,200);assert.equal(result.body.model,flash);assert.equal(state.fetches[0].payload.generationConfig.maxOutputTokens,512);assert.equal(state.fetches[0].payload.generationConfig.thinkingConfig,undefined);assert.deepEqual(state.timeouts,[35000]);
});

test('recipes: OpenAI requests preserve reasoning, images, history, JSON, web search, storage and citations',async()=>{
  initial();state.response=()=>openaiResponse('{"title":"Brokkoli"}');
  let result=await call('recipes',body('recipes',{provider:'openai',model:'gpt-5.4-mini',mode:'recipe',effort:'high',image:'YQ==',history:[{role:'user',text:'Noch Gemüse da.'}]}));
  assert.equal(result.status,200);let payload=state.fetches[0].payload;
  assert.equal(state.fetches[0].url,'https://api.openai.com/v1/responses');assert.equal(payload.store,false);assert.equal(payload.model,'gpt-5.4-mini');assert.deepEqual(payload.reasoning,{effort:'high'});assert.equal(payload.max_output_tokens,8192);assert.deepEqual(payload.text,{format:{type:'json_object'}});assert.deepEqual(payload.input[0],{role:'user',content:'Noch Gemüse da.'});assert.deepEqual(payload.input[1].content[1],{type:'input_image',image_url:'data:image/jpeg;base64,YQ==',detail:'auto'});assert.deepEqual(state.timeouts,[45000]);assert.equal(payload.generationConfig,undefined);
  initial();state.response=()=>openaiResponse();result=await call('recipes',body('recipes',{provider:'openai',model:'gpt-5.4-mini',webSearch:true,effort:'low'}));
  payload=state.fetches[0].payload;assert.deepEqual(payload.tools,[{type:'web_search'}]);assert.equal(payload.max_output_tokens,2048);assert.deepEqual(result.body.sources,[{url:'https://example.invalid/source',title:'Quelle'}]);
});

test('garden: OpenAI connection checks retain storage, reasoning, output budget and timeout settings',gardenOptions,async()=>{
  initial();state.response=()=>openaiResponse('Garten');const result=await call('garden',body('garden',{provider:'openai',model:'gpt-5.4-mini',mode:'check'}));
  const payload=state.fetches[0].payload;assert.equal(result.status,200);assert.equal(payload.store,false);assert.deepEqual(payload.reasoning,{effort:'low'});assert.equal(payload.max_output_tokens,1024);assert.deepEqual(state.timeouts,[35000]);assert.equal(payload.generationConfig,undefined);
});
