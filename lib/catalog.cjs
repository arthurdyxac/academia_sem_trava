const OFFERS=Object.freeze({completo:Object.freeze({id:'completo',title:'Academia Sem Trava — 8 materiais — Protocolo de 30 Dias',cents:1990,amount:'19.90'})});
function site(){return new URL(process.env.SITE_URL||'https://academiasemtrava.dyxaclabs.com').origin}
function configured(){return ['MP_ACCESS_TOKEN','MP_WEBHOOK_SECRET','BLOB_READ_WRITE_TOKEN','PRODUCT_ACCESS_URL'].every(k=>Boolean(process.env[k]?.trim()))}
function allowedOrigin(origin){return [site(),'https://academia-sem-trava.vercel.app','https://academiasemtrava.dyxaclabs.com'].includes(origin)}
module.exports={OFFERS,site,configured,allowedOrigin};
