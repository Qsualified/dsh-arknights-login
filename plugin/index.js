import {readFileSync} from 'node:fs';
import {userInfo} from 'node:os';
import {randomUUID} from 'node:crypto';
import {scanMedia,audioHandler} from './media.js';

export const name='deepseek-wake';
export const inject=['webServer'];
const runId=randomUUID();
const claimTtlMs=5000;
// Host process memory survives reloads / window recreation, not a cold start.
let claim={state:'idle'};

export function apply(ctx,config={}){
  if(config.enabled===false)return;
  if(config.enabled!==undefined&&typeof config.enabled!=='boolean')throw new TypeError('deepseek-wake: enabled must be boolean');
  const settings={brandCN:'深度求索',brandEN:'DEEPSEEK',startText:'开始唤醒',infoHoldSeconds:2.4,...config};
  for(const key of ['brandCN','brandEN','startText']){
    if(typeof settings[key]!=='string'||!settings[key].trim()||settings[key].length>40)throw new TypeError('deepseek-wake: '+key+' must be a nonempty string of at most 40 characters');
  }
  if(settings.userName!==undefined&&(typeof settings.userName!=='string'||settings.userName.length>40))throw new TypeError('deepseek-wake: userName must be a string of at most 40 characters');
  if(typeof settings.infoHoldSeconds!=='number'||!Number.isFinite(settings.infoHoldSeconds)||settings.infoHoldSeconds<0)throw new TypeError('deepseek-wake: infoHoldSeconds must be a finite nonnegative number');
  for(const key of ['voiceEnabled','bgmEnabled'])if(settings[key]!==undefined&&typeof settings[key]!=='boolean')throw new TypeError('deepseek-wake: '+key+' must be boolean');
  for(const key of ['voiceVolume','bgmVolume','bgmStartOffset','bgmFadeInMs'])if(settings[key]!==undefined&&(typeof settings[key]!=='number'||!Number.isFinite(settings[key])||settings[key]<0||(/Volume$/.test(key)&&settings[key]>1)))throw new TypeError('deepseek-wake: invalid '+key);
  const css=readFileSync(new URL('./overlay.css',import.meta.url),'utf8');
  const assetCode=readFileSync(new URL('./assets.js',import.meta.url),'utf8');
  const core=readFileSync(new URL('./overlay.js',import.meta.url),'utf8');
  const base='/_deepseek-wake/'+randomUUID();
  const media=scanMedia(config,base,message=>ctx.logger.warn(message));
  const audioCode='globalThis.DeepSeekWakeAudioCatalog='+JSON.stringify(media.catalog).replaceAll('<','\\u003c')+';\n'+readFileSync(new URL('./audio.js',import.meta.url),'utf8');
  let defaultUserName='Doctor';
  try{const name=userInfo().username?.trim();if(name)defaultUserName=name.slice(0,40);}catch{}
  const resolvedUserName=settings.userName!==undefined?settings.userName.trim():(media.settings.userName!==undefined?media.settings.userName.trim():defaultUserName);
  const options={...media.settings,brandCN:settings.brandCN,brandEN:settings.brandEN,startText:settings.startText,userName:resolvedUserName,infoHoldSeconds:settings.infoHoldSeconds,runId,hostBase:base,claimTtlMs};
  const script=`${audioCode}\n${core}\ntry {
    DeepSeekWake.mount({...${JSON.stringify(options).replaceAll('<','\\u003c')},loadAssets:()=>{
      ${assetCode}\nreturn globalThis.DeepSeekWakeAssets;
    }});
  } catch(error) { console.error('DeepSeek Wake bootstrap failed',error); }`;
  // Subscribers contribute rows synchronously, as required by the packaged web carrier.
  ctx.on('webserver/index-inject',table=>{
    if(claim.state==='shown')return;
    table.push({kind:'style',text:css},{kind:'script',placement:'body',text:script});
  });
  ctx.effect(()=>ctx.webServer.register({kind:'prefix',path:base+'/audio',handler:audioHandler(media.files,ctx.webServer.getOrigin())}));
  for(const [suffix,action] of [['','claim'],['/confirm','confirm'],['/release','release']]){
    ctx.effect(()=>ctx.webServer.register({kind:'exact',path:base+'/claim'+suffix,handler:(req,res)=>{
      if(req.method!=='POST'){res.writeHead(405,{Allow:'POST'});res.end();return;}
      const now=performance.now(),headers={'Cache-Control':'no-store'};
      if(claim.state==='pending'&&now>=claim.expiresAt)claim={state:'idle'};
      if(action==='claim'&&claim.state==='idle'){
        const token=randomUUID();
        claim={state:'pending',token,expiresAt:now+claimTtlMs};
        res.writeHead(200,{...headers,'Content-Type':'application/json'});res.end(JSON.stringify({token}));return;
      }
      if(action!=='claim'&&claim.state==='pending'&&req.headers['x-deepseek-wake-claim']===claim.token){
        claim={state:action==='confirm'?'shown':'idle'};
        res.writeHead(204,headers);res.end();return;
      }
      res.writeHead(409,headers);res.end();
    }}));
  }
  ctx.effect(()=>ctx.webServer.register({kind:'exact',path:base+'/lease',handler:(_req,res)=>{
    res.writeHead(204,{'Cache-Control':'no-store','X-DeepSeek-Wake-Lease':runId});res.end();
  }}));
}
