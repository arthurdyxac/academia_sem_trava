const store=require('./store.cjs');
const {buyer}=require('./buyer.cjs');
const {deliver,validEmail}=require('./email.cjs');
async function fulfill(order,record){
 await store.create('confirmed/'+order.id+'.json',{orderId:order.id,reference:record.reference,confirmedAt:new Date().toISOString()});
 let customer;
 try{customer=await buyer(order)}catch{
  await require("./meta.cjs").track("Purchase",record,order);
  await store.create('delivery/'+order.id+'.json',{orderId:order.id,reference:record.reference,status:'pending',reason:'buyer_lookup_failed',updatedAt:new Date().toISOString()});
  console.error('delivery_buyer_lookup_failed');return {emailStatus:'pending',needsEmail:false,retry:true};
 }
 await require("./meta.cjs").track("Purchase",record,order,customer.payer?.email);
 const needsEmail=!validEmail(customer.payer?.email);
 try{
  const emailStatus=await deliver(customer);
  const state=await store.read('delivery/'+order.id+'.json');
  return {emailStatus,needsEmail:needsEmail&&emailStatus!=='sent',retry:emailStatus!=='sent'&&!needsEmail&&!['missing_brevo_configuration','missing_access_url'].includes(state?.reason)};
 }catch{console.error('delivery_pending');return {emailStatus:'pending',needsEmail,retry:true}}
}
module.exports={fulfill};
