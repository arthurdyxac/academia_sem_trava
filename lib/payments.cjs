const crypto=require('node:crypto');
const PRICE=1990;
function verifySignature(req,secret){
 const id=req.query?.['data.id'],requestId=req.headers['x-request-id'],signature=req.headers['x-signature'];
 if(typeof id!=='string'||!/^ORD[A-Z0-9]+$/i.test(id)||typeof requestId!=='string'||typeof signature!=='string'||!secret)return false;
 const parts=signature.split(',').map(x=>x.trim().split('='));
 if(parts.filter(x=>x[0]==='ts').length!==1||parts.filter(x=>x[0]==='v1').length!==1)return false;
 const {ts,v1}=Object.fromEntries(parts);if(!/^\d{10,13}$/.test(ts||'')||!/^[a-f0-9]{64}$/i.test(v1||''))return false;
 const manifest=`id:${id.toLowerCase()};request-id:${requestId};ts:${ts};`;
 return crypto.timingSafeEqual(crypto.createHmac('sha256',secret).update(manifest).digest(),Buffer.from(v1,'hex'));
}
function cents(value){return (typeof value==='string'||typeof value==='number')&&/^\d+(?:\.\d{1,2})?$/.test(String(value))?Math.round(Number(value)*100):-1}
function approved(order,record){const payments=order.transactions?.payments;return record.offerId==='completo'&&order.id===record.orderId&&order.external_reference===record.reference&&order.status==='processed'&&order.status_detail==='accredited'&&order.currency==='BRL'&&cents(order.total_amount)===PRICE&&cents(order.total_paid_amount)===PRICE&&Array.isArray(payments)&&payments.length>0&&payments.every(p=>p.status==='processed'&&p.status_detail==='accredited')&&payments.reduce((sum,p)=>sum+cents(p.paid_amount),0)===PRICE;}
async function mp(path,options={}){if(!process.env.MP_ACCESS_TOKEN)throw Error('missing_configuration');const response=await fetch('https://api.mercadopago.com'+path,{...options,headers:{Authorization:`Bearer ${process.env.MP_ACCESS_TOKEN}`,'Content-Type':'application/json',...options.headers},signal:AbortSignal.timeout(5000)});if(!response.ok)throw Error('provider_unavailable');return response.json()}
function reply(res,status,data){res.setHeader('Cache-Control','no-store');return res.status(status).json(data)}
function hash(value){return crypto.createHash('sha256').update(value).digest('hex')}
async function receiverMatches(order){const account=await mp('/users/me');return String(order.user_id)===String(account.id)}
module.exports={PRICE,verifySignature,approved,cents,mp,reply,hash,receiverMatches};

