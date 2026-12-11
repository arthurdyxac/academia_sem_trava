const store=require('./store.cjs');const {hash}=require('./payments.cjs');const {site}=require('./catalog.cjs');
function context(req){const cookies=Object.fromEntries(String(req.headers.cookie||'').split(';').map(s=>s.trim().split('=')));const data={client_user_agent:String(req.headers['user-agent']||'').slice(0,1000)};for(const k of ['fbp','fbc'])if(/^fb\.\d\.\d+\.[A-Za-z0-9._-]+$/.test(cookies['_'+k]||''))data[k]=cookies['_'+k];return data}
async function track(name,record,order,email){try{
 if(!process.env.META_PIXEL_ID||!process.env.META_CAPI_ACCESS_TOKEN||!record.meta||Date.now()-Date.parse(record.createdAt)>7*86400000)return;
 const id='ast_'+name+'_'+order.id,key='meta/'+id+'.json';await store.create(key,{orderId:order.id,reference:record.reference,status:'pending',eventTime:Math.floor(Date.now()/1000)});const snap=await store.snapshot(key);if(snap.data.status==='sent'||(snap.data.lockedAt&&Date.now()-snap.data.lockedAt<60000))return;
 try{await store.replace(key,{...snap.data,lockedAt:Date.now()},snap.etag)}catch{return}
 const user_data={...record.meta,external_id:[hash(record.reference)]};if(email)user_data.em=[hash(email.trim().toLowerCase())];
 const body={data:[{event_name:name,event_id:id,event_time:snap.data.eventTime,action_source:'website',event_source_url:site()+(name==='Purchase'?'/obrigado':'/'),user_data,custom_data:{value:19.90,currency:'BRL',content_ids:['completo'],content_type:'product'}}]};
 if(process.env.VERCEL_ENV!=='production'&&process.env.META_TEST_EVENT_CODE)body.test_event_code=process.env.META_TEST_EVENT_CODE;
 const response=await fetch('https://graph.facebook.com/v25.0/'+process.env.META_PIXEL_ID+'/events',{method:'POST',headers:{Authorization:'Bearer '+process.env.META_CAPI_ACCESS_TOKEN.trim(),'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});const result=await response.json();const current=await store.snapshot(key);const accepted=response.ok&&result.events_received===1;await store.replace(key,{...current.data,status:accepted?'sent':'failed',lockedAt:0,httpStatus:response.status,errorCode:result.error?.code||null},current.etag);console.info(JSON.stringify({event:'meta_conversion',eventName:name,httpStatus:response.status,accepted,errorCode:result.error?.code||null}));
 }catch{console.error('meta_conversion_pending')}
}
module.exports={context,track};
