const meta=require('../lib/meta.cjs');
const crypto=require('node:crypto');
const {mp,reply,hash}=require('../lib/payments.cjs');
const {OFFERS,site,configured,allowedOrigin}=require('../lib/catalog.cjs');
const store=require('../lib/store.cjs');
module.exports=async(req,res)=>{
 if(req.method!=='POST')return reply(res,405,{error:'method_not_allowed'});
 if(!allowedOrigin(req.headers.origin))return reply(res,403,{error:'invalid_origin'});
 if(!configured())return reply(res,503,{error:'checkout_unavailable'});
 const offer=OFFERS[req.body?.offerId];
 const key=req.headers['idempotency-key'];
 if(!offer||typeof key!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key))return reply(res,400,{error:'invalid_request'});
 try{
  const token=crypto.createHmac('sha256',process.env.MP_WEBHOOK_SECRET).update('ast:'+offer.id+':'+key).digest('hex');
  const reference='ast_'+hash(token).slice(0,32),path='intents/'+reference+'.json';
  await store.create(path,{orderId:reference,reference,tokenHash:hash(token),offerId:offer.id,meta:meta.context(req),createdAt:new Date().toISOString()});
  const intent=await store.read(path);
  if(Date.now()-Date.parse(intent.createdAt)>23*3600000)return reply(res,409,{error:'checkout_expired'});
  const resultKey='checkouts/'+reference+'.json',existing=await store.read(resultKey);
  if(existing){await meta.track("InitiateCheckout",intent,{id:existing.orderId});return reply(res,200,{orderId:existing.orderId,token,checkoutUrl:existing.checkoutUrl});}
  const back=p=>site()+p+'#purchase='+token;
  const order=await mp('/v1/orders',{method:'POST',headers:{'X-Idempotency-Key':key},body:JSON.stringify({type:'online',processing_mode:'manual',total_amount:offer.amount,external_reference:reference,items:[{title:offer.title,quantity:1,unit_price:offer.amount}],config:{online:{success_url:back('/obrigado'),pending_url:back('/pagamento-pendente'),failure_url:back('/pagamento-nao-concluido'),auto_return:'approved'}}})});
  const url=new URL(order.checkout_url);
  if(!/^ORD[A-Z0-9]+$/i.test(order.id)||order.external_reference!==reference||url.protocol!=='https:'||!(url.hostname==='mercadopago.com.br'||url.hostname.endsWith('.mercadopago.com.br')))throw Error('invalid_checkout');
  await store.create('orders/'+order.id+'.json',{...intent,orderId:order.id});
  await store.create(resultKey,{orderId:order.id,reference,checkoutUrl:url.href});
  await meta.track("InitiateCheckout",intent,order);
  return reply(res,200,{orderId:order.id,token,checkoutUrl:url.href});
 }catch{console.error('checkout_creation_failed');return reply(res,503,{error:'checkout_unavailable'})}
};
