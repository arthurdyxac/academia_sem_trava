const {reply,mp}=require('../lib/payments.cjs');
const {configured}=require('../lib/catalog.cjs');
const store=require('../lib/store.cjs');
let available=false,checkedAt=0,emailReady=false;
module.exports=async(req,res)=>{
 if(req.method!=='GET')return reply(res,405,{});
 if(Date.now()-checkedAt>300000){
  available=false;checkedAt=Date.now();
  if(configured())try{const account=await mp('/users/me');await store.read('readiness.json');available=Boolean(account.id)&&new URL(process.env.PRODUCT_ACCESS_URL).protocol==='https:'}catch{console.error('checkout_readiness_failed')}
  emailReady=false;
  if(process.env.BREVO_API_KEY&&process.env.BREVO_SENDER_EMAIL)try{
   const options={headers:{'api-key':process.env.BREVO_API_KEY.trim(),Accept:'application/json'},signal:AbortSignal.timeout(5000)};
   const account=await fetch('https://api.brevo.com/v3/account',options);
   if(!account.ok){
    const error=await account.json().catch(()=>({}));
    const message=String(error.message||'');
    const reason=/permission|scope|access.*denied|not authorized.*resource/i.test(message)?'credential_scope_restricted':/ip.*(authoriz|allow|block)|unrecogniz.*ip/i.test(message)?'ip_not_authorized':/key|authenticat/i.test(message)?'authentication_rejected':'provider_rejected';
    console.error(JSON.stringify({event:'brevo_configuration_check',httpStatus:account.status,code:typeof error.code==='string'?error.code.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80):null,reason}));
   }
   else{
    const details=await account.json();
    const senders=await fetch('https://api.brevo.com/v3/senders',{...options,signal:AbortSignal.timeout(5000)});
    if(senders.ok){const data=await senders.json();emailReady=details.relay?.enabled===true&&data.senders?.some(s=>s.active===true&&s.email?.toLowerCase()===process.env.BREVO_SENDER_EMAIL.trim().toLowerCase())===true;}
    console.info(JSON.stringify({event:'brevo_configuration_check',accountHttpStatus:account.status,sendersHttpStatus:senders.status,ready:emailReady}));
   }
  }catch{console.error('brevo_configuration_check_unavailable')}
 }
 return reply(res,200,{provider:'mercadopago',mercadoPagoAvailable:available,emailReady});
};
