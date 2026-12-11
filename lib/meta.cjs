const store=require('./store.cjs');
const {hash,approved}=require('./payments.cjs');
const {site,OFFERS}=require('./catalog.cjs');
const {pixelId,GRAPH_VERSION}=require('./meta-config.cjs');
const {isIP}=require('node:net');
function context(req){
 if(req.headers['sec-gpc']==='1'||req.headers.dnt==='1')return null;
 const cookies=Object.fromEntries(String(req.headers.cookie||'').split(';').map(s=>s.trim().split('=')));
 const data={client_user_agent:String(req.headers['user-agent']||'').slice(0,1000)};
 for(const k of ['fbp','fbc'])if(/^fb\.\d\.\d+\.[A-Za-z0-9._-]{1,600}$/.test(cookies['_'+k]||''))data[k]=cookies['_'+k];
 // Vercel overwrites this header at its trusted edge. Never accept an IP from JSON.
 const ip=String(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'').split(',')[0].trim();
 if(isIP(ip))data.client_ip_address=ip;
 return data;
}
async function send(event,{testCode}={}){
 const token=(process.env.META_CAPI_ACCESS_TOKEN||process.env.META_ACCESS_TOKEN||'').trim();
 if(!token)return {accepted:false,reason:'not_configured'};
 const body={data:[event]};
 const code=testCode||(process.env.VERCEL_ENV!=='production'?process.env.META_TEST_EVENT_CODE:null);
 if(code){if(!/^TEST[0-9]+$/.test(code))throw Error('invalid_test_code');body.test_event_code=code}
 const response=await fetch('https://graph.facebook.com/'+GRAPH_VERSION+'/'+pixelId()+'/events',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
 const result=await response.json();
 return {accepted:response.ok&&result.events_received===1,httpStatus:response.status,eventsReceived:result.events_received||0,errorCode:result.error?.code||null,errorSubcode:result.error?.error_subcode||null,traceId:result.fbtrace_id||result.error?.fbtrace_id||null};
}
async function track(name,record,order,email){try{
 if(!['Purchase','InitiateCheckout'].includes(name)||!record.meta||!(process.env.META_CAPI_ACCESS_TOKEN||process.env.META_ACCESS_TOKEN))return;
 if(name==='Purchase'&&!approved(order,record))return;
 if(name==='InitiateCheckout'&&Date.now()-Date.parse(record.createdAt)>7*86400000)return;
 const id='ast_'+name+'_'+order.id,key='meta/'+id+'.json';
 await store.create(key,{orderId:order.id,reference:record.reference,status:'pending',eventTime:Math.floor(Date.now()/1000)});
 const snap=await store.snapshot(key);
 if(snap.data.status==='sent'||(snap.data.lockedAt&&Date.now()-snap.data.lockedAt<60000))return;
 try{await store.replace(key,{...snap.data,lockedAt:Date.now()},snap.etag)}catch{return}
 const user_data={...record.meta,external_id:[hash(record.reference)]};
 if(email)user_data.em=[hash(email.trim().toLowerCase())];
 const offer=OFFERS[record.offerId];
 const result=await send({event_name:name,event_id:id,event_time:snap.data.eventTime,action_source:'website',event_source_url:site()+(name==='Purchase'?'/obrigado':'/'),user_data,custom_data:{value:offer.cents/100,currency:'BRL',content_ids:[offer.id],content_type:'product'}});
 const current=await store.snapshot(key);
 await store.replace(key,{...current.data,...result,status:result.accepted?'sent':'failed',lockedAt:0},current.etag);
 console.info(JSON.stringify({event:'meta_conversion',eventName:name,...result}));
 }catch{console.error('meta_conversion_pending')}
}
module.exports={context,track,send};
