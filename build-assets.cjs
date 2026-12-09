const fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'plugin/assets');
const payload={version:JSON.parse(fs.readFileSync(path.join(__dirname,'plugin/package.json'),'utf8')).version};
const dataURL=(mime,bytes)=>'data:'+mime+';base64,'+bytes.toString('base64');
const svg=name=>fs.readFileSync(path.join(base,name),'utf8').replace(/\r\n/g,'\n');
const emblem=svg('deepseek-emblem.svg');
payload.logo=dataURL('image/svg+xml',Buffer.from(svg('deepseek-official-logo.svg')));
payload.badge=dataURL('image/svg+xml',Buffer.from(emblem));
for(const [key,name,mime]of [
 ['title','deepseek-blade-title.webp','image/webp'],
 ['transition','transition-background.webp','image/webp'],
 ['font','Montserrat-Regular.woff2','font/woff2']
]){
 payload[key]=dataURL(mime,fs.readFileSync(path.join(base,name)));
}
const backdrop=emblem.replace('<svg ','<svg style="--emblem-field:rgba(255,255,255,.16);--emblem-keyline:rgba(255,255,255,.5);--emblem-rim:rgba(255,255,255,.8);--emblem-whale:#fff;--emblem-facet:rgba(255,255,255,.25)" ');
payload.badgeBackdrop=dataURL('image/svg+xml',Buffer.from(backdrop));
const script=`(function(g){
const a=${JSON.stringify(payload)};
// Observe each load immediately: the offline preview may not mount in this turn.
const unavailable=key=>error=>{console.warn('DeepSeek Wake: embedded '+key+' unavailable',error);return false;};
const face=new FontFace('Wake Geometric','url('+a.font+')',{weight:'400',style:'normal',display:'swap'});
document.fonts.add(face);
const fontReady=face.load().catch(unavailable('font'));
a.images={};a.decoded={};
for(const key of ['title','logo','badge','badgeBackdrop','transition']){
 const image=new Image();image.src=a[key];a.images[key]=image;
 a.decoded[key]=image.decode().then(()=>true,unavailable(key));
}
a.ready=Promise.all([fontReady,...Object.values(a.decoded)]);
g.DeepSeekWakeAssets=a;
})(globalThis);
`;
fs.writeFileSync(path.join(__dirname,'plugin/assets.js'),script);
console.log('Built offline visual asset module ('+Buffer.byteLength(script)+' B)');
