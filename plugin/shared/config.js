(function(g){
'use strict';
const audioDefaults=Object.freeze({voiceEnabled:true,bgmEnabled:true,voiceVolume:.85,bgmVolume:.30,bgmStartOffset:0,bgmFadeInMs:800});
const displayDefaults=Object.freeze({brandCN:'深度求索',brandEN:'DEEPSEEK',startText:'开始唤醒',infoHoldSeconds:2.4});
const audioKeys=Object.keys(audioDefaults),displayKeys=Object.keys(displayDefaults);
const fields={
  host:['enabled','mediaDir','userName',...displayKeys,...audioKeys],
  file:[...audioKeys,'bgmFile','userName'],
  overlay:[...displayKeys,'userName',...audioKeys],
  audio:audioKeys
};
const nonempty=value=>typeof value==='string'&&!!value.trim();
const nonnegative=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
const boolean=[value=>typeof value==='boolean','must be boolean'];
const label=[value=>nonempty(value)&&value.length<=40,'must be a nonempty string of at most 40 characters'];
const duration=[nonnegative,'must be a finite nonnegative number'];
const volume=[value=>nonnegative(value)&&value<=1,'must be a finite number between 0 and 1'];
const rules={
  enabled:boolean,voiceEnabled:boolean,bgmEnabled:boolean,
  brandCN:label,brandEN:label,startText:label,
  userName:[value=>typeof value==='string'&&value.length<=40,'must be a string of at most 40 characters'],
  infoHoldSeconds:duration,bgmStartOffset:duration,bgmFadeInMs:duration,
  voiceVolume:volume,bgmVolume:volume,
  mediaDir:[nonempty,'must be a nonempty path'],
  // The empty value still opts into automatic BGM discovery.
  bgmFile:[value=>typeof value==='string'&&!/[\\/\0]|^[A-Za-z]:|^\.{1,2}$/.test(value),'must be a filename inside the media directory']
};
function validate(source,values){
  const browser=source==='audio'||source==='overlay';
  const prefix=browser?'DeepSeek Wake: ':source==='host'?'deepseek-wake: ':'';
  if(!browser&&(!values||typeof values!=='object'||Array.isArray(values)))throw new TypeError(prefix+(source==='file'?'settings.json must contain an object':'config must be an object'));
  const settings={};
  for(const key of fields[source]){
    if(!Object.hasOwn(values??{},key))continue;
    const value=values[key];
    if(value===undefined&&!browser&&(source==='file'||!Object.hasOwn(displayDefaults,key)))continue;
    const [valid,message]=rules[key];
    // Direct mount historically accepted its text options without Host's length/type checks.
    const passthrough=source==='overlay'&&(key==='userName'||(key!=='infoHoldSeconds'&&displayKeys.includes(key)));
    if(!passthrough&&!valid(value))throw new TypeError(prefix+key+' '+message);
    settings[key]=value;
  }
  return settings;
}
function resolve(source,options){
  return {...audioDefaults,...(source==='overlay'?{...displayDefaults,userName:''}:{}),...validate(source,options)};
}
// Merge validated layers without sending Host-only controls or paths to the browser.
function mergeHost({enabled,mediaDir,...host},persisted){
  return {...displayDefaults,...audioDefaults,...persisted,...host};
}
const config={audioDefaults,validate,resolve,mergeHost};
if(typeof module==='object'&&module.exports)module.exports=config;
else g.DeepSeekWakeConfig=config;
})(globalThis);
