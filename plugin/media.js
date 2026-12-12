import {readdirSync,readFileSync,lstatSync,realpathSync} from 'node:fs';
import {lstat,open,realpath} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {homedir} from 'node:os';
import {join,resolve,relative,isAbsolute,basename,extname} from 'node:path';
import {randomUUID} from 'node:crypto';
import wakeConfig from './shared/config.js';
const types={'.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.opus':'audio/ogg','.flac':'audio/flac','.m4a':'audio/mp4'};
function expand(value){return value==='~'?homedir():/^~[\\/]/.test(value)?join(homedir(),value.slice(2)):value;}
function inside(root,file){const part=relative(root,file);return part!==''&&!part.startsWith('..')&&!isAbsolute(part);}
function resolveDirectory(mediaDir){
  const home=process.env.DSH_HOME?.trim()||join(homedir(),'.dsh');
  return resolve(expand(mediaDir??join(expand(home),'media','deepseek-wake')));
}
export function mediaDirectory(config={}){
  return resolveDirectory(wakeConfig.validate('host',{mediaDir:config.mediaDir}).mediaDir);
}
export function scanMedia(config,base,warn){
  const host=wakeConfig.validate('host',config),directory=resolveDirectory(host.mediaDir),files=new Map(),catalog={voices:[],bgm:null};
  let root;
  try{root=realpathSync(directory);}
  catch(error){
    if(error.code!=='ENOENT')warn('Audio directory unavailable: '+error.message);
    return {directory,settings:wakeConfig.mergeHost(host,{}),catalog,files};
  }
  let persisted={};
  const settingsFile=join(root,'settings.json');
  try{
    if(!lstatSync(settingsFile).isFile())throw Error('settings.json must be a regular file');
    const values=JSON.parse(readFileSync(settingsFile,'utf8').replace(/^\uFEFF/,''));
    persisted=wakeConfig.validate('file',values);
  }catch(error){if(error.code!=='ENOENT')warn('Audio settings ignored: '+error.message);}

  const settings=wakeConfig.mergeHost(host,persisted);
  function add(file,info,role){
    const mime=types[extname(file).toLowerCase()];
    if(!info.isFile()||!mime||!inside(root,file)){
      warn('Skipped unsupported or linked audio: '+basename(file));
      return;
    }
    const url=base+'/audio/'+randomUUID();
    files.set(url,{path:file,root,mime});
    const item={name:basename(file),url};
    if(role==='voice')catalog.voices.push(item);
    else catalog.bgm=item;
  }
  if(settings.bgmEnabled){
    try{
      const bgms=settings.bgmFile?[settings.bgmFile]:readdirSync(root).filter(name=>/^BGM\.[^.]+$/i.test(name)&&types[extname(name).toLowerCase()]);
      if(bgms.length>1)warn('Multiple BGM files: set bgmFile in settings.json; BGM disabled for this launch');
      if(bgms.length===1){
        const file=join(root,bgms[0]);
        add(file,lstatSync(file),'bgm');
      }
    }catch(error){warn('BGM unavailable: '+error.message);}
  }
  if(settings.voiceEnabled){
    const voice=join(root,'voice');
    try{
      if(lstatSync(voice).isSymbolicLink()||!inside(root,realpathSync(voice)))throw Error('voice must remain inside the media directory');
      // Dirents already distinguish files from links. Recheck the chosen path when opening the stream.
      for(const entry of readdirSync(voice,{withFileTypes:true}))add(join(voice,entry.name),entry,'voice');
    }catch(error){if(error.code!=='ENOENT')warn('Voice directory unavailable: '+error.message);}
  }
  return {directory,settings,catalog,files};
}
function byteRange(value,size){
  const match=/^bytes=(\d*)-(\d*)$/i.exec(value);
  if(!match||size===0)return null;
  const [,first,last]=match;
  if(!first){
    const length=Number(last);
    return length>0?[Math.max(0,size-length),size-1]:null;
  }
  const start=Number(first),end=last?Math.min(Number(last),size-1):size-1;
  return start<=end?[start,end]:null;
}
export function audioHandler(files,origin){
  return async(req,res)=>{
    const address=req.socket.remoteAddress;
    if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address)){res.writeHead(403);res.end();return;}
    if(req.headers.origin&&![origin,'dsh-app://app'].includes(req.headers.origin)){res.writeHead(403);res.end();return;}
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});res.end();return;}
    const item=files.get(new URL(req.url,'http://localhost').pathname);
    if(!item){res.writeHead(404);res.end();return;}
    let handle;
    try{
      const info=await lstat(item.path,{bigint:true}),canonical=await realpath(item.path);
      if(res.destroyed)return;
      if(info.isSymbolicLink()||!info.isFile()||!inside(item.root,canonical)||relative(item.path,canonical)!==''){res.writeHead(403);res.end();return;}
      handle=await open(canonical,'r');const actual=await handle.stat({bigint:true});
      if(res.destroyed)return;
      if(!actual.isFile()||actual.ino!==info.ino||actual.dev!==info.dev){res.writeHead(403);res.end();return;}
      const size=Number(actual.size);
      if(!Number.isSafeInteger(size))throw new RangeError('Audio file size exceeds safe stream offsets');
      const headers={'Content-Type':item.mime,'Content-Length':size,'Accept-Ranges':'bytes','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
      let status=200,start=0,end=size-1;
      // Range is defined for GET only. Reject multiple ranges instead of sending multipart responses.
      if(req.method==='GET'&&req.headers.range!==undefined){
        const range=byteRange(req.headers.range,size);
        if(!range){res.writeHead(416,{...headers,'Content-Length':0,'Content-Range':`bytes */${size}`});res.end();return;}
        [start,end]=range;
        status=206;
        headers['Content-Range']=`bytes ${start}-${end}/${size}`;
        headers['Content-Length']=end-start+1;
      }
      res.writeHead(status,headers);
      if(req.method==='HEAD'||size===0){res.end();return;}
      const stream=handle.createReadStream({start,end});
      handle=undefined; // The stream auto-closes the handle; pipeline destroys it on premature response close.
      await pipeline(stream,res);
    }catch(error){
      if(res.destroyed&&['ERR_STREAM_PREMATURE_CLOSE','ECONNRESET','EPIPE'].includes(error.code))return;
      if(!res.headersSent&&['ENOENT','EACCES','EPERM','ENOTDIR'].includes(error.code)){
        if(!res.destroyed){res.writeHead(404);res.end();}
      }else throw error;
    }
    finally{if(handle)await handle.close();}
  };
}
