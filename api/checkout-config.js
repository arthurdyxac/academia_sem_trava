const {reply,mp}=require('../lib/payments.cjs');
const {configured}=require('../lib/catalog.cjs');
const store=require('../lib/store.cjs');
let available=false,checkedAt=0;
module.exports=async(req,res)=>{
 if(req.method!=='GET')return reply(res,405,{});
 if(Date.now()-checkedAt>60000){
  available=false;checkedAt=Date.now();
  if(configured())try{const account=await mp('/users/me');await store.read('readiness.json');available=Boolean(account.id)&&new URL(process.env.PRODUCT_ACCESS_URL).protocol==='https:'}catch{console.error('checkout_readiness_failed')}
 }
 return reply(res,200,{provider:process.env.CHECKOUT_PROVIDER==='mercadopago'&&available?'mercadopago':'kiwify',mercadoPagoAvailable:available});
};
