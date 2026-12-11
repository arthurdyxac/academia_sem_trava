const {test}=require('node:test'),assert=require('node:assert/strict');
const store=require('../lib/store.cjs'),meta=require('../lib/meta.cjs');
test('CAPI: authenticated payment fields, privacy, persistent deduplication and safe failures',async()=>{
 process.env.META_CAPI_ACCESS_TOKEN='test-only';process.env.VERCEL_ENV='production';process.env.META_TEST_EVENT_CODE='TEST82256';
 const map=new Map();let version=0;
 store.create=async(k,d)=>{if(!map.has(k))map.set(k,{data:structuredClone(d),etag:++version})};
 store.snapshot=async k=>structuredClone(map.get(k));
 store.replace=async(k,d,etag)=>{assert.equal(map.get(k).etag,etag);map.set(k,{data:structuredClone(d),etag:++version})};
 let calls=0,body;
 global.fetch=async(url,opts)=>{calls++;assert.match(url,/1515473743777990\/events$/);body=JSON.parse(opts.body);return {ok:true,status:200,json:async()=>({events_received:1})}};
 const record={reference:'ast_test',orderId:'ORDTEST',offerId:'completo',createdAt:new Date().toISOString(),meta:{client_user_agent:'test'}};
 const order={id:'ORDTEST',external_reference:'ast_test',currency:'BRL',status:'processed',status_detail:'accredited',total_amount:'19.90',total_paid_amount:'19.90',transactions:{payments:[{status:'processed',status_detail:'accredited',paid_amount:'19.90'}]}};
 for(const patch of [{status:'pending'},{status:'cancelled'},{status:'failed'},{currency:'USD'},{total_amount:'1.00'},{external_reference:'wrong'}])await meta.track('Purchase',record,{...order,...patch});
 assert.equal(calls,0);
 await meta.track('Purchase',record,order,' BUYER@EXAMPLE.COM ');
 assert.equal(calls,1);assert.equal(body.data[0].event_id,'ast_Purchase_ORDTEST');assert.equal(body.data[0].custom_data.value,19.90);assert.equal(body.data[0].custom_data.currency,'BRL');assert.match(body.data[0].user_data.em[0],/^[a-f0-9]{64}$/);assert.equal(body.test_event_code,undefined);
 await meta.track('Purchase',record,order);assert.equal(calls,1);
 await meta.send({...body.data[0],event_name:'PageView'},{testCode:'TEST82256'});assert.equal(body.test_event_code,'TEST82256');
 assert.equal(meta.context({headers:{'sec-gpc':'1'}}),null);
 assert.equal(meta.context({headers:{'x-vercel-forwarded-for':'192.0.2.1',cookie:'_fbp=fb.1.123.456; _fbc=fb.1.123.click'}}).client_ip_address,'192.0.2.1');
 global.fetch=async()=>{throw Error('network')};await assert.doesNotReject(meta.track('InitiateCheckout',record,{id:'ORDFAIL'}));assert.equal(map.get('meta/ast_InitiateCheckout_ORDFAIL.json').data.status,'pending');
});

test('official production domains accepted, unrelated origins rejected',()=>{const {allowedOrigin}=require('../lib/catalog.cjs');assert(allowedOrigin('https://academia-sem-trava.vercel.app'));assert(allowedOrigin('https://academiasemtrava.dyxaclabs.com'));assert(!allowedOrigin('https://attacker.example'));assert(!allowedOrigin(undefined))});
