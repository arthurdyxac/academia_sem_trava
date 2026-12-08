const {mp,cents,PRICE}=require('./payments.cjs');
const {validEmail}=require('./email.cjs');
const store=require('./store.cjs');
async function buyer(order){
 const usable=v=>validEmail(v)&&!v.includes('*');
 const contact=await store.read('buyer-contact/'+order.id+'.json');
 if(contact?.reference===order.external_reference&&usable(contact.email))return {...order,payer:{email:contact.email}};
 const account=await mp('/users/me');
 let email=order.payer?.email;
 const reference=order.transactions?.payments?.[0]?.reference_id;
 if(!usable(email)&&reference){
  const p=await mp('/v1/payments/'+encodeURIComponent(reference));
  if(p.status!=='approved'||p.currency_id!=='BRL'||cents(p.transaction_amount)!==PRICE||p.external_reference!==order.external_reference||String(p.collector_id)!==String(order.user_id))throw Error('invalid_payment');
  email=p.payer?.email;
 }
 if(!usable(email)||email.toLowerCase()===String(account.email||'').toLowerCase())email=undefined;
 if(email){await store.create('buyer-contact/'+order.id+'.json',{orderId:order.id,reference:order.external_reference,email,source:'authenticated-provider',createdAt:new Date().toISOString()});const saved=await store.read('buyer-contact/'+order.id+'.json');email=saved.email}
 return {...order,payer:{email}};
}
module.exports={buyer};
