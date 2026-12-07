import {readdirSync,readFileSync,lstatSync,realpathSync} from 'node:fs';
import {open} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join,resolve,relative,isAbsolute,basename,extname} from 'node:path';
import {randomUUID} from 'node:crypto';
const types={'.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.opus':'audio/ogg','.flac':'audio/flac','.m4a':'audio/mp4'};
const defaults={voiceEnabled:true,bgmEnabled:true,voiceVolume:.85,bgmVolume:.30,bgmStartOffset:0,bgmFadeInMs:800};
function expand(value){return value==='~'?homedir():/^~[\\/]/.test(value)?join(homedir(),value.slice(2)):value;}
function inside(root,file){const part=relative(root,file);return part!==''&&!part.startsWith('..')&&!isAbsolute(part);}
export function mediaDirectory(config={}){
  const home=process.env.DSH_HOME?.trim()||join(homedir(),'.dsh');
  if(config.mediaDir!==undefined&&(typeof config.mediaDir!=='string'||!config.mediaDir.trim()))throw new TypeError('deepseek-wake: mediaDir must be a nonempty path');
  return resolve(expand(config.mediaDir??join(expand(home),'media','deepseek-wake')));
}
export function scanMedia(config,base,warn){
  const directory=mediaDirectory(config),settings={...defaults},files=new Map(),catalog={voices:[],bgm:null};
  let root;
  try{
    root=realpathSync(directory);
    const settingsFile=join(root,'settings.json');
    try{
      const s=lstatSync(settingsFile);if(!s.isFile()||s.isSymbolicLink())throw Error('settings.json must be a regular file');
      const values=JSON.parse(readFileSync(settingsFile,'utf8').replace(/^\uFEFF/,''));
      if(!values||Array.isArray(values)||typeof values!=='object')throw Error('settings.json must contain an object');
      for(const key of Object.keys(defaults))if(values[key]!==undefined){
        const value=values[key];if(typeof value!==typeof defaults[key]||(typeof value==='number'&&(!Number.isFinite(value)||value<0||(/Volume$/.test(key)&&value>1))))throw Error('Invalid audio setting '+key);
      }
      if(values.bgmFile!==undefined&&(typeof values.bgmFile!=='string'||basename(values.bgmFile)!==values.bgmFile||/[\\/]/.test(values.bgmFile)))throw Error('bgmFile must be a filename inside the media directory');
      if(values.userName!==undefined&&(typeof values.userName!=='string'||values.userName.length>40))throw Error('userName must be a string of at most 40 characters');
      Object.assign(settings,Object.fromEntries([...Object.keys(defaults),'bgmFile','userName'].filter(k=>values[k]!==undefined).map(k=>[k,values[k]])));
    }catch(error){if(error.code!=='ENOENT')warn('Audio settings ignored: '+error.message);}
    const add=(file,role)=>{
      const info=lstatSync(file),canonical=realpathSync(file),mime=types[extname(file).toLowerCase()];
      if(!info.isFile()||info.isSymbolicLink()||!inside(root,canonical)||!mime){warn('Skipped unsupported or linked audio: '+basename(file));return;}
      const url=base+'/audio/'+randomUUID();files.set(url,{path:canonical,root,mime});const item={name:basename(file),url};if(role==='voice')catalog.voices.push(item);else catalog.bgm=item;
    };
    const bgms=settings.bgmFile?[settings.bgmFile]:readdirSync(root).filter(name=>/^BGM\.[^.]+$/i.test(name)&&types[extname(name).toLowerCase()]).sort();
    if(bgms.length>1)warn('Multiple BGM files: set bgmFile in settings.json; BGM disabled for this launch');
    if(bgms.length===1)try{add(join(root,bgms[0]),'bgm');}catch(error){warn('BGM unavailable: '+error.message);}
    const voice=join(root,'voice');
    try{
      if(!inside(root,realpathSync(voice))||lstatSync(voice).isSymbolicLink())throw Error('voice must remain inside the media directory');
      for(const name of readdirSync(voice).sort())try{add(join(voice,name),'voice');}catch(error){warn('Voice unavailable: '+name+': '+error.message);}
    }catch(error){if(error.code!=='ENOENT')warn('Voice directory unavailable: '+error.message);}
  }catch(error){warn('Audio directory unavailable; animation stays usable: '+error.message);}
  // Persisted JSON controls audio; explicit Host plugin config takes precedence.
  for(const key of Object.keys(defaults))if(config[key]!==undefined)settings[key]=config[key];
  return {directory,settings,catalog,files};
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
      const info=lstatSync(item.path),canonical=realpathSync(item.path);
      if(info.isSymbolicLink()||!info.isFile()||!inside(item.root,canonical)){res.writeHead(403);res.end();return;}
      handle=await open(canonical,'r');const actual=await handle.stat();
      if(!actual.isFile()||actual.ino!==info.ino||actual.dev!==info.dev){res.writeHead(403);res.end();return;}
      const data=req.method==='GET'?await handle.readFile():null;
      res.writeHead(200,{'Content-Type':item.mime,'Content-Length':actual.size,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(data);
    }catch(error){if(['ENOENT','EACCES','EPERM','ENOTDIR'].includes(error.code)){res.writeHead(404);res.end();}else throw error;}
    finally{if(handle)await handle.close();}
  };
}
