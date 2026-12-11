const DEFAULT_PIXEL_ID='1515473743777990';
function pixelId(){const id=(process.env.META_PIXEL_ID||DEFAULT_PIXEL_ID).trim();if(!/^\d+$/.test(id))throw Error('invalid_meta_pixel');return id}
module.exports={pixelId,GRAPH_VERSION:'v25.0'};
