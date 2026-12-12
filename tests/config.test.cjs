'use strict';
const assert=require('node:assert/strict');
const {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync}=require('node:fs');
const {userInfo}=require('node:os');
const {join}=require('node:path');
const test=require('node:test');
const {runInNewContext}=require('node:vm');
const config=require('../plugin/shared/config.js');

function fixture(t){
  const directory=mkdtempSync(join(__dirname,'.config-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  return {directory,write:(name,contents)=>writeFileSync(join(directory,name),contents)};
}

test('shared audio rules agree across Host, settings.json and browser',()=>{
  assert.equal(globalThis.DeepSeekWakeConfig,undefined);
  const good={voiceEnabled:false,bgmEnabled:true,voiceVolume:0,bgmVolume:1,bgmStartOffset:1.5,bgmFadeInMs:0};
  for(const source of ['host','file','overlay','audio']){
    assert.deepEqual(config.validate(source,good),good);
    for(const [key,value] of [
      ['voiceEnabled',0],['bgmEnabled','false'],['voiceVolume',-0.1],['voiceVolume',NaN],['voiceVolume',null],
      ['bgmVolume',1.01],['bgmVolume','0.5'],['bgmFadeInMs',Infinity],['bgmFadeInMs',-1],['bgmStartOffset',-1]
    ])assert.throws(()=>config.validate(source,{[key]:value}),new RegExp(key));
  }
  assert.deepEqual(config.resolve('audio',{}),config.audioDefaults);
  assert.deepEqual(config.validate('host',{voiceVolume:undefined}),{});
  assert.throws(()=>config.resolve('audio',{voiceVolume:undefined}),/voiceVolume/);
});

test('Host text, timing and file settings honor boundaries and source ownership',()=>{
  const limit='中'.repeat(40);
  const good={enabled:true,brandCN:limit,brandEN:' Brand ',startText:'Start',userName:'',infoHoldSeconds:0,mediaDir:'~/Media'};
  assert.deepEqual(config.validate('host',{...good,bgmFile:17,unknown:1}),good);
  assert.deepEqual(config.validate('file',{userName:limit,bgmFile:'custom.flac',brandCN:null,mediaDir:7}),{userName:limit,bgmFile:'custom.flac'});
  for(const [key,value] of [
    ['enabled','true'],['brandCN',' '],['brandCN',undefined],['brandEN',limit+'1'],['startText',false],
    ['userName',limit+'1'],['userName',null],['mediaDir',' '],['mediaDir',4],['infoHoldSeconds',Infinity],['infoHoldSeconds',-1]
  ])assert.throws(()=>config.validate('host',{[key]:value}),new RegExp(key));
  for(const value of ['../test.wav','folder\\test.wav','C:test.wav','.','..','\0test.wav',null]){
    assert.throws(()=>config.validate('file',{bgmFile:value}),/bgmFile/);
  }
  assert.deepEqual(config.validate('file',{bgmFile:''}),{bgmFile:''});
  for(const value of [null,[],false,'{}'])assert.throws(()=>config.validate('file',value),/settings\.json must contain an object/);
  // These were already supported by a direct browser mount and are not Host inputs.
  assert.deepEqual(config.validate('overlay',{userName:limit+'1',brandCN:''}),{userName:limit+'1',brandCN:''});
  assert.throws(()=>config.resolve('overlay',{infoHoldSeconds:'2.4'}),/infoHoldSeconds/);
});

test('media scan resolves Host > BOM settings.json > defaults and uses the file BGM choice',async t=>{
  const {scanMedia}=await import('../plugin/media.js');
  const {directory,write}=fixture(t),warnings=[];
  write('BGM.wav','');
  write('custom.ogg','');
  write('settings.json','\uFEFF'+JSON.stringify({
    voiceEnabled:true,voiceVolume:.4,bgmVolume:.5,userName:'File User',bgmFile:'custom.ogg',brandEN:'Not a file setting'
  }));
  const {settings,catalog}=scanMedia({mediaDir:directory,voiceEnabled:false,voiceVolume:0,bgmVolume:undefined,bgmFile:'BGM.wav'},'/test',message=>warnings.push(message));
  assert.equal(settings.voiceEnabled,false);
  assert.equal(settings.voiceVolume,0);
  assert.equal(settings.bgmVolume,.5);
  assert.equal(settings.bgmFadeInMs,800);
  assert.equal(settings.userName,'File User');
  assert.equal(settings.brandEN,'DEEPSEEK');
  assert.equal(catalog.bgm.name,'custom.ogg');
  assert.deepEqual(warnings,[]);
});

test('disabled media is absent from the catalogue and the HTTP file map',async t=>{
  const {scanMedia}=await import('../plugin/media.js');
  const {directory,write}=fixture(t);
  mkdirSync(join(directory,'voice'));
  write('voice/one.wav','');
  write('BGM.flac','');
  write('settings.json',JSON.stringify({bgmEnabled:false,voiceEnabled:false}));
  const silent=scanMedia({mediaDir:directory},'/test',assert.fail);
  assert.deepEqual(silent.catalog,{voices:[],bgm:null});
  assert.equal(silent.files.size,0);
  const voice=scanMedia({mediaDir:directory,voiceEnabled:true},'/test',assert.fail);
  assert.equal(voice.files.size,1);
  assert.equal(voice.catalog.voices[0].name,'one.wav');
  assert.equal(voice.files.get(voice.catalog.voices[0].url).mime,'audio/wav');
});

test('malformed or invalid settings.json is warned about and ignored in full',async t=>{
  const {scanMedia}=await import('../plugin/media.js');
  const {directory,write}=fixture(t);
  write('BGM.wav','');
  for(const content of ['{','[]','{"bgmVolume":0.5,"voiceEnabled":42,"userName":"ignored"}','{"bgmFadeInMs":1e999}']){
    const warnings=[];
    write('settings.json',content);
    const {settings,catalog}=scanMedia({mediaDir:directory,voiceVolume:.2},'/test',message=>warnings.push(message));
    assert.equal(warnings.length,1);
    assert.match(warnings[0],/^Audio settings ignored: /);
    assert.equal(settings.voiceVolume,.2);
    assert.equal(settings.bgmVolume,.30);
    assert.equal(settings.userName,undefined);
    assert.equal(catalog.bgm.name,'BGM.wav');
  }
});

test('Host injection starts the classic config script before audio and passes resolved values',async t=>{
  const {apply}=await import('../plugin/index.js');
  const {directory,write}=fixture(t);
  write('settings.json',JSON.stringify({voiceVolume:.1,userName:' File User ',bgmEnabled:false}));
  assert.doesNotThrow(()=>apply(null,{enabled:false,voiceVolume:4}));
  assert.throws(()=>apply(null,{enabled:'false'}),/enabled/);
  assert.throws(()=>apply(null,{voiceVolume:4}),/voiceVolume/);

  function injected(host){
    const rows=[];
    apply({logger:{warn:assert.fail},on:(event,listener)=>{
      assert.equal(event,'webserver/index-inject');
      listener(rows);
    },effect:()=>{}},{mediaDir:directory,...host});
    let overlay,mounted;
    const globals={console:{error:assert.fail},get DeepSeekWake(){return overlay;},set DeepSeekWake(value){
      overlay=value;
      overlay.mount=options=>{mounted=options;};
    }};
    const script=rows.find(row=>row.kind==='script').text;
    assert.doesNotMatch(script,/<\/script>/i);
    assert.doesNotMatch(script,/data:(?:image\/webp|font\/woff2);base64,/);
    runInNewContext(script,globals);
    assert.equal(typeof globals.DeepSeekWakeAudio.create,'function');
    assert.equal(typeof globals.DeepSeekWakeConfig.resolve,'function');
    return mounted;
  }
  const options=injected({userName:'  ',voiceVolume:0,infoHoldSeconds:0,startText:'</script>'});
  assert.equal(options.userName,'');
  assert.equal(options.voiceVolume,0);
  assert.equal(options.bgmEnabled,false);
  assert.equal(options.infoHoldSeconds,0);
  assert.equal(options.startText,'</script>');
  assert.equal(Object.hasOwn(options,'mediaDir'),false);
  assert.equal(injected({}).userName,'File User');

  write('settings.json','{}');
  let defaultUserName='Doctor';
  try{defaultUserName=userInfo().username.trim().slice(0,40)||defaultUserName;}catch{}
  assert.equal(injected({}).userName,defaultUserName);
});

test('standalone classic config and audio expose matching defaults and preserve runtime options',()=>{
  const browser={};
  for(const file of ['shared/config.js','audio.js']){
    runInNewContext(readFileSync(join(__dirname,'../plugin',file),'utf8'),browser,{filename:file});
  }
  const catalog={voices:[],bgm:null};
  const options=browser.DeepSeekWakeAudio.settings({audioCatalog:catalog});
  assert.equal(options.audioCatalog,catalog);
  assert.deepEqual({...browser.DeepSeekWakeAudio.defaults},config.audioDefaults);
  assert.throws(()=>browser.DeepSeekWakeAudio.create({bgmVolume:2}),/bgmVolume/);
});
