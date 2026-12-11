const {mp,approved,reply,hash,receiverMatches}=require('../lib/payments.cjs');
const store=require('../lib/store.cjs');const {fulfill}=require('../lib/fulfillment.cjs');
module.exports=async(req,res)=>{
 if(req.method!=='POST')return reply(res,405,{});
 try{
  const {orderId,token}=req.body||{};
  if(typeof orderId!=='string'||!/^ORD[A-Z0-9]+$/i.test(orderId)||typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return reply(res,400,{error:'invalid_request'});
  const record=await store.read('orders/'+orderId+'.json');
  if(!record||record.tokenHash!==hash(token))return reply(res,404,{error:'not_found'});
  const order=await mp('/v1/orders/'+orderId);
  if(order.id!==record.orderId||order.external_reference!==record.reference||!await receiverMatches(order))return reply(res,403,{});
  if(['failed','cancelled','canceled','expired','refunded','charged_back'].includes(order.status)||['rejected','expired'].includes(order.status_detail))return reply(res,200,{status:'failed'});
  if(!approved(order,record))return reply(res,200,{status:'pending'});
  let result={emailStatus:'pending',needsEmail:false};
  try{result=await fulfill(order,record)}catch{console.error('fulfillment_pending')}
  let conversion=null;try{conversion=await store.read('meta/ast_Purchase_'+order.id+'.json')}catch{};
  const purchaseEventId=conversion&&Date.now()/1000-conversion.eventTime<86400?'ast_Purchase_'+order.id:null;
  return reply(res,200,{status:'approved',purchaseEventId,emailStatus:result.emailStatus,needsEmail:result.needsEmail});
 }catch{return reply(res,503,{error:'temporarily_unavailable'})}
};
