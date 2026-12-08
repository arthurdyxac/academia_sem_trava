const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const store=require('../lib/store.cjs'),p=require('../lib/payments.cjs');
const token='a'.repeat(64),record={orderId:'ORD123',reference:'ast_123',offerId:'completo',tokenHash:p.hash(token)};
const order={id:'ORD123',external_reference:record.reference,user_id:'seller',currency:'BRL',status:'processed',status_detail:'accredited',total_amount:'19.90',total_paid_amount:'19.90',payer:{email:'buyer@example.com'},transactions:{payments:[{status:'processed',status_detail:'accredited',paid_amount:'19.90',reference_id:'123'}]}};
const res=()=>({setHeader(){},status(n){this.code=n;return this},json(d){this.data=d;return this}});
function signed(){const ts=String(Date.now());return {method:'POST',query:{'data.id':order.id},headers:{'x-request-id':'test','x-signature':`ts=${ts},v1=${crypto.createHmac('sha256','test-secret').update(`id:ord123;request-id:test;ts:${ts};`).digest('hex')}`},body:{data:{id:order.id}}}}
function memory(){const map=new Map();let version=0;store.read=async k=>map.get(k)?.data||null;store.create=async(k,d)=>{if(map.has(k))return false;map.set(k,{data:structuredClone(d),etag:++version});return true};store.snapshot=async k=>structuredClone(map.get(k)||null);store.replace=async(k,d,etag)=>{if(map.get(k)?.etag!==etag)throw Error('conflict');map.set(k,{data:structuredClone(d),etag:++version})};return map}
test('payment signature and full amount/reference/currency validation',()=>{
 assert(p.verifySignature(signed(),'test-secret'));assert(!p.verifySignature(signed(),'wrong'));
 assert(p.approved(order,record));
 for(const patch of [{status:'pending'},{status:'refunded'},{currency:'USD'},{total_paid_amount:'1'},{external_reference:'other'},{transactions:{payments:[]}}])assert(!p.approved({...order,...patch},record));
 assert(!p.approved(order,{...record,offerId:'unknown'}));
});
test('secure flow, duplicate delivery, missing email, uncertain provider, and server-priced idempotent checkout',async()=>{
 process.env.MP_ACCESS_TOKEN='test';process.env.MP_WEBHOOK_SECRET='test-secret';process.env.BLOB_READ_WRITE_TOKEN='test';process.env.PRODUCT_ACCESS_URL='https://example.com/private-product';process.env.SITE_URL='https://example.com';process.env.BREVO_API_KEY='test';process.env.BREVO_SENDER_EMAIL='sender@example.com';
 let state=structuredClone(order),brevoCalls=0,orderCalls=0,mode='ok',postedOrder;
 global.fetch=async(url,options)=>{
  if(url.includes('brevo.com')){brevoCalls++;if(mode==='timeout')throw Error('timeout');return {ok:true,status:201,json:async()=>({messageId:'<test-only>'})}}
  if(url.endsWith('/users/me'))return {ok:true,json:async()=>({id:'seller',email:'seller@example.com'})};
  if(url.includes('/v1/payments/'))return {ok:true,json:async()=>({status:'approved',currency_id:'BRL',transaction_amount:19.90,external_reference:record.reference,collector_id:'seller',payer:{}})};
  if(options?.method==='POST'){orderCalls++;postedOrder=JSON.parse(options.body);return {ok:true,json:async()=>({id:'ORDNEW',external_reference:postedOrder.external_reference,checkout_url:'https://www.mercadopago.com.br/checkout/test-only'})}}
  return {ok:true,json:async()=>state};
 };
 memory();await store.create('orders/ORD123.json',record);
 const access=require('../api/access.js'),webhook=require('../api/webhook/mercadopago.js'),email=require('../lib/email.cjs');
 let r=res();await access({method:'POST',body:{orderId:'ORD123',token:'b'.repeat(64)}},r);assert.equal(r.code,404);
 state.status='pending';r=res();await access({method:'POST',body:{orderId:'ORD123',token}},r);assert.equal(r.code,403);
 r=res();await webhook(signed(),r);assert.equal(brevoCalls,0);assert.equal(r.data.processed,false);
 state=structuredClone(order);r=res();await webhook({method:'POST',headers:{},query:{}},r);assert.equal(r.code,401);
 r=res();await webhook(signed(),r);assert.equal(r.code,200);assert.equal(brevoCalls,1);assert.equal((await store.read('delivery/ORD123.json')).messageId,'<test-only>');
 r=res();await webhook(signed(),r);assert.equal(brevoCalls,1);
 r=res();await access({method:'POST',body:{orderId:'ORD123',token}},r);assert.equal(r.code,200);
 memory();await store.create('orders/ORD123.json',record);state.payer={};r=res();await webhook(signed(),r);assert.equal(r.code,200);assert.equal(r.data.delivery,'awaiting_email');assert.equal(brevoCalls,1);
 const contact=require('../api/delivery-email.js');r=res();await contact({method:'POST',headers:{origin:'https://example.com'},body:{orderId:'ORD123',token,email:'buyer@example.com'}},r);assert.equal(r.data.emailStatus,'sent');assert.equal(brevoCalls,2);
 memory();mode='timeout';await email.deliver(order);await email.deliver(order);assert.equal(brevoCalls,3);assert.equal((await store.read('delivery/ORD123.json')).status,'review_required');
 memory();mode='ok';await Promise.all([email.deliver(order),email.deliver(order)]);assert.equal(brevoCalls,4);
 memory();delete process.env.PRODUCT_ACCESS_URL;await email.deliver(order);assert.equal(brevoCalls,4);assert.equal((await store.read('delivery/ORD123.json')).reason,'missing_access_url');process.env.PRODUCT_ACCESS_URL='https://example.com/private-product';
 memory();const checkout=require('../api/checkout.js'),req={method:'POST',headers:{origin:'https://example.com','idempotency-key':crypto.randomUUID()},body:{offerId:'completo',amount:'0.01'}};
 r=res();await checkout(req,r);assert.equal(r.code,200);assert.equal(postedOrder.total_amount,'19.90');assert.equal(postedOrder.type,'online');assert.equal(postedOrder.processing_mode,'manual');assert(postedOrder.config.online.success_url.startsWith('https://example.com/obrigado#purchase='));assert.equal(postedOrder.config.online.auto_return,'approved');
 r=res();await checkout(req,r);assert.equal(r.code,200);assert.equal(orderCalls,1);
});
