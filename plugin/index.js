import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import assets from './shared/assets.js';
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
  if(config?.enabled===false)return;
  const base='/_deepseek-wake/'+randomUUID();
  const media=scanMedia(config,base,message=>ctx.logger.warn(message));
  const css=readFileSync(new URL('./overlay.css',import.meta.url),'utf8');
  const configCode=readFileSync(new URL('./shared/config.js',import.meta.url),'utf8');
  const core=readFileSync(new URL('./overlay.js',import.meta.url),'utf8');
  const audioCode=readFileSync(new URL('./audio.js',import.meta.url),'utf8');
  const options={...media.settings,runId,hostBase:base,claimTtlMs,assets,audioCatalog:media.catalog};
  if(options.userName===undefined){
    try{options.userName=userInfo().username.trim().slice(0,40)||'Doctor';}
    catch(error){ctx.logger.warn('User name unavailable: '+error.message);options.userName='Doctor';}
  }else options.userName=options.userName.trim();
  let script=`${configCode}\n${audioCode}\n${core}\ntry {
    DeepSeekWake.mount(${JSON.stringify(options).replaceAll('<','\\u003c')});
  } catch(error) { console.error('DeepSeek Wake bootstrap failed',error); }`;
  // Subscribers contribute rows synchronously, as required by the packaged web carrier.
  ctx.on('webserver/index-inject',table=>{
    if(claim.state==='shown')return;
    table.push({kind:'style',text:css},{kind:'script',placement:'body',text:script});
  });
  // Exact routes keep filesystem paths independent of request input.
  const types={webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2'};
  for(const name of Object.values(assets.files)){
    const file=new URL('./assets/'+name,import.meta.url);
    const mime=types[name.split('.').pop()];
    ctx.effect(()=>ctx.webServer.register({
      kind:'exact',path:base+'/assets/'+name,
      async handler(req,res){
        if(req.method!=='GET'&&req.method!=='HEAD'){
          res.writeHead(405,{Allow:'GET, HEAD'});res.end();return;
        }
        const bytes=await readFile(file);
        res.writeHead(200,{'Content-Type':mime,'Content-Length':bytes.length,'Cache-Control':'private, max-age=3600'});
        res.end(req.method==='HEAD'?undefined:bytes);
      }
    }));
  }
  ctx.effect(()=>ctx.webServer.register({kind:'prefix',path:base+'/audio',handler:audioHandler(media.files,ctx.webServer.getOrigin())}));
  for(const [suffix,action] of [['','claim'],['/confirm','confirm'],['/release','release']]){
    ctx.effect(()=>ctx.webServer.register({kind:'exact',path:base+'/claim'+suffix,handler:(req,res)=>{
      if(req.method!=='POST'){res.writeHead(405,{Allow:'POST'});res.end();return;}
      const now=performance.now(),headers={'Cache-Control':'no-store'};
      if(claim.state==='pending'&&now>=claim.expiresAt)claim={state:'idle'};
      if(action==='claim'){
        const jsonHeaders={...headers,'Content-Type':'application/json'};
        if(claim.state==='idle'){
          const token=randomUUID();
          claim={state:'pending',token,expiresAt:now+claimTtlMs};
          res.writeHead(200,jsonHeaders);res.end(JSON.stringify({token}));return;
        }
        const body=claim.state==='pending'?{state:'pending',retryAfterMs:250}:{state:'shown'};
        res.writeHead(409,jsonHeaders);res.end(JSON.stringify(body));return;
      }
      if(claim.state==='pending'&&req.headers['x-deepseek-wake-claim']===claim.token){
        claim={state:action==='confirm'?'shown':'idle'};
        if(action==='confirm')script=null; // No further injections in this Host.
        res.writeHead(204,headers);res.end();return;
      }
      res.writeHead(409,headers);res.end();
    }}));
  }
  ctx.effect(()=>ctx.webServer.register({kind:'exact',path:base+'/lease',handler:(_req,res)=>{
    res.writeHead(204,{'Cache-Control':'no-store','X-DeepSeek-Wake-Lease':runId});res.end();
  }}));
}
