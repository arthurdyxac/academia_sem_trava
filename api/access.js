const {mp,approved,receiverMatches,hash,reply}=require('../lib/payments.cjs');
const store=require('../lib/store.cjs');
module.exports=async(req,res)=>{
  if(req.method!=='POST')return reply(res,405,{error:'method_not_allowed'});
  try{
    const {orderId,token}=req.body||{};
    if(typeof orderId!=='string'||!/^ORD[A-Z0-9]+$/i.test(orderId)||typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return reply(res,400,{error:'invalid_request'});
    const record=await store.read('orders/'+orderId+'.json');
    if(!record||record.tokenHash!==hash(token))return reply(res,404,{error:'not_found'});
    const order=await mp('/v1/orders/'+orderId);
    if(!approved(order,record)||!await receiverMatches(order))return reply(res,403,{error:'payment_not_confirmed'});
    const url=new URL(process.env.PRODUCT_ACCESS_URL);
    if(url.protocol!=='https:')throw Error('invalid_configuration');
    return reply(res,200,{url:url.href});
  }catch{return reply(res,503,{error:'temporarily_unavailable'})}
};
