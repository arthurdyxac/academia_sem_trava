const {put,get}=require('@vercel/blob');
async function read(key){const result=await get(key,{access:'private',useCache:false});if(!result)return null;return new Response(result.stream).json()}
async function create(key,data){try{await put(key,JSON.stringify(data),{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/json'});return true}catch(e){const existing=await read(key);if(existing&&existing.orderId===data.orderId&&existing.reference===data.reference&&existing.tokenHash===data.tokenHash)return false;throw e}}
async function snapshot(key){const result=await get(key,{access:'private',useCache:false});if(!result)return null;return {data:await new Response(result.stream).json(),etag:result.blob.etag}}
async function replace(key,data,etag){return put(key,JSON.stringify(data),{access:'private',addRandomSuffix:false,allowOverwrite:true,ifMatch:etag,contentType:'application/json'})}
module.exports={read,create,snapshot,replace};
