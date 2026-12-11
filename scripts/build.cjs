const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist');
fs.mkdirSync(out,{recursive:true});
for(const file of ['index.html','obrigado.html','checkout.js','payment-status.js'])fs.copyFileSync(path.join(root,file),path.join(out,file));
fs.cpSync(path.join(root,'assets'),path.join(out,'assets'),{recursive:true});
for(const f of fs.readdirSync(root))if(/\.(png|jpe?g|webp|svg|ico)$/i.test(f))fs.copyFileSync(path.join(root,f),path.join(out,f));
console.log('Static site built; backend and private configuration excluded.');

const {pixelId}=require('../lib/meta-config.cjs');
fs.writeFileSync(path.join(out,'meta-pixel.js'),fs.readFileSync(path.join(root,'meta-pixel.js'),'utf8').replaceAll('__META_PIXEL_ID__',pixelId()));
