const {verifySignature,approved,mp,reply,receiverMatches}=require('../../lib/payments.cjs');
const store=require('../../lib/store.cjs');const {fulfill}=require('../../lib/fulfillment.cjs');
module.exports=async(req,res)=>{
 if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(res,405,{error:'method_not_allowed'})}
 if(!process.env.MP_WEBHOOK_SECRET)return reply(res,503,{error:'not_configured'});
 if(!verifySignature(req,process.env.MP_WEBHOOK_SECRET))return reply(res,401,{error:'invalid_signature'});
 try{
  const id=req.query['data.id'];
  if(req.body?.data?.id&&req.body.data.id!==id)return reply(res,400,{error:'id_mismatch'});
  const order=await mp('/v1/orders/'+encodeURIComponent(id));
  if(order.id!==id||!await receiverMatches(order))return reply(res,403,{});
  let record=await store.read('orders/'+id+'.json');
  if(!record&&/^ast_[a-f0-9]{32}$/.test(order.external_reference||'')){
   const intent=await store.read('intents/'+order.external_reference+'.json');
   if(intent){record={...intent,orderId:id};await store.create('orders/'+id+'.json',record)}
  }
  if(!record)return reply(res,200,{received:true,processed:false});
  if(!approved(order,record))return reply(res,200,{received:true,processed:false});
  const result=await fulfill(order,record);
  return reply(res,result.retry?503:200,{received:true,processed:true,delivery:result.needsEmail?'awaiting_email':result.emailStatus});
 }catch{return reply(res,503,{error:'retry_later'})}
};
