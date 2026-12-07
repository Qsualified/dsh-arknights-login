const fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'plugin/assets');
const payload={version:JSON.parse(fs.readFileSync(path.join(__dirname,'plugin/package.json'),'utf8')).version};
for(const [key,name]of Object.entries({title:'deepseek-blade-title.svg',logo:'deepseek-official-logo.svg',badge:'deepseek-emblem.svg',font:'Montserrat-Regular.ttf'})){
 const mime=name.endsWith('.svg')?'image/svg+xml':'font/ttf';
 payload[key]='data:'+mime+';base64,'+fs.readFileSync(path.join(base,name)).toString('base64');
}
const backdrop=fs.readFileSync(path.join(base,'deepseek-emblem.svg'),'utf8').replace('<svg ','<svg style="--emblem-field:rgba(255,255,255,.16);--emblem-keyline:rgba(255,255,255,.5);--emblem-rim:rgba(255,255,255,.8);--emblem-whale:#fff;--emblem-facet:rgba(255,255,255,.25)" ');
payload.badgeBackdrop='data:image/svg+xml;base64,'+Buffer.from(backdrop).toString('base64');
const script='(function(g){const a='+JSON.stringify(payload)+';const face=new FontFace("Wake Geometric","url("+a.font+")",{weight:"400",style:"normal"});document.fonts.add(face);a.face=face;a.images={};const images=["title","logo","badge","badgeBackdrop"].map(key=>{const image=new Image();image.src=a[key];a.images[key]=image;return image.decode();});a.ready=Promise.all([face.load(),...images]);g.DeepSeekWakeAssets=a;})(globalThis);';
fs.writeFileSync(path.join(__dirname,'plugin/assets.js'),script);
console.log('Built offline font and SVG asset module');
