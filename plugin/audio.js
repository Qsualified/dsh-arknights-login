(function(g){
'use strict';
const defaults={voiceEnabled:true,bgmEnabled:true,voiceVolume:.85,bgmVolume:.30,bgmStartOffset:0.0,bgmFadeInMs:800};
function settings(options){
  const config={...defaults,...options};
  for(const key of ['voiceEnabled','bgmEnabled'])if(typeof config[key]!=='boolean')throw new TypeError('DeepSeek Wake: '+key+' must be boolean');
  for(const key of ['voiceVolume','bgmVolume','bgmStartOffset','bgmFadeInMs']){
    if(typeof config[key]!=='number'||!Number.isFinite(config[key])||config[key]<0||(/Volume$/.test(key)&&config[key]>1))throw new TypeError('DeepSeek Wake: invalid '+key);
  }
  return config;
}
function create(options){
  const config=settings(options),events=[],requests=new AbortController();
  let context=null,master=null,voiceGain=null,bgmGain=null,voice=null,bgm=null,visible=false,disposed=false,prepared=false,catalog=null,selected=null,voiceBuffer=null,bgmBuffer=null,bgmDecode=null,preparing=false,voiceFinished=false,bgmAttempted=false,closed=false,fadeStarted=false;
  const log=(type,detail={})=>events.push({type,wallMs:performance.now(),audioSeconds:context?.currentTime??0,...detail});
  function failure(type,error){log(type,{name:error.name,message:error.message});console.warn('DeepSeek Wake audio: '+type,error.message);}
  function resume(){
    if(disposed||!visible||!context)return;
    // Chromium can leave resume() pending until a trusted gesture; animation never awaits it.
    const result=context.resume();if(context.state!=='running')log('autoplay-waiting');
    result.then(()=>{if(!disposed&&visible)pump();},error=>failure('resume-rejected',error));
  }
  async function decode(item){
    let data;
    if(item.url){const response=await fetch(item.url,{signal:requests.signal});if(!response.ok)throw new Error('Audio HTTP '+response.status);data=await response.arrayBuffer();}
    else data=Uint8Array.from(atob(item.data.split(',')[1]),c=>c.charCodeAt(0)).buffer;
    if(disposed)throw new DOMException('Overlay disposed','AbortError');
    return context.decodeAudioData(data);
  }
  async function prepare(){
    preparing=true;
    catalog=await (options.audioCatalog??g.DeepSeekWakeAudioReady??Promise.resolve(g.DeepSeekWakeAudioCatalog??{voices:[],bgm:null}));
    if(disposed)return;
    context=new AudioContext();master=context.createGain();master.connect(context.destination);
    voiceGain=context.createGain();voiceGain.gain.value=config.voiceVolume;voiceGain.connect(master);
    bgmGain=context.createGain();bgmGain.gain.value=0;bgmGain.connect(master);
    context.addEventListener('statechange',statechange);resume();
    const candidates=config.voiceEnabled?[...catalog.voices]:[];
    for(let i=candidates.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
    for(const candidate of candidates){
      try{const buffer=await decode(candidate);if(disposed)return;selected=candidate.name;voiceBuffer=buffer;log('voice-selected',{name:selected,duration:buffer.duration});break;}
      catch(error){if(disposed)return;failure('voice-invalid',error);}
    }
    if(disposed)return;
    if(config.bgmEnabled&&catalog.bgm)bgmDecode=decode(catalog.bgm).then(buffer=>buffer,error=>{if(!disposed)failure('bgm-invalid',error);return null;});
    prepared=true;preparing=false;
    if(!voiceBuffer){voiceFinished=true;log('voice-unavailable');}
    pump();
  }
  function statechange(){if(!disposed&&visible&&context.state==='running')pump();}
  function pump(){
    if(disposed||!visible||!prepared||context.state!=='running')return;
    if(voiceBuffer&&!voice&&!voiceFinished){
      voice=context.createBufferSource();voice.buffer=voiceBuffer;voice.connect(voiceGain);
      voice.onended=()=>{voice.disconnect();voice.onended=null;voice=null;voiceBuffer=null;voiceFinished=true;log('voice-ended');pump();};
      voice.start();log('voice-start',{name:selected});return;
    }
    if(voiceFinished&&!bgmAttempted){bgmAttempted=true;startBgm();}
  }
  async function startBgm(){
    if(!config.bgmEnabled||!catalog.bgm){log('bgm-unavailable');return;}
    const buffer=await bgmDecode;
    if(disposed||!buffer)return;
    bgmBuffer=buffer;
    if(config.bgmStartOffset>=bgmBuffer.duration){log('bgm-offset-out-of-range');return;}
    bgm=context.createBufferSource();bgm.buffer=bgmBuffer;bgm.connect(bgmGain);
    const now=context.currentTime;
    bgmGain.gain.setValueAtTime(0,now);bgmGain.gain.linearRampToValueAtTime(config.bgmVolume,now+config.bgmFadeInMs/1000);
    bgm.onended=()=>{bgm.disconnect();bgm.onended=null;bgm=null;bgmBuffer=null;log('bgm-ended');};
    // Default playback begins at file zero; preprocessing is explicit and offline.
    bgm.start(now,config.bgmStartOffset);
    log('bgm-start',{sourceOffset:config.bgmStartOffset,convertedFileOffset:config.bgmStartOffset,fadeInMs:config.bgmFadeInMs,volume:config.bgmVolume});
  }
  function setVisible(value){
    visible=value;if(disposed)return;
    if(!visible){if(context&&context.state==='running')context.suspend().catch(error=>failure('suspend-rejected',error));return;}
    if(!prepared&&!preparing)prepare().catch(error=>{if(!disposed)failure('prepare-failed',error);});else resume();
  }
  function fadeOut(seconds){
    if(disposed||!bgm||fadeStarted)return;
    fadeStarted=true;const now=context.currentTime;bgmGain.gain.cancelAndHoldAtTime(now);bgmGain.gain.linearRampToValueAtTime(0,now+seconds);log('bgm-fade-out',{seconds});
  }
  function dispose(reason){
    if(disposed)return;
    disposed=true;visible=false;requests.abort();log('stopped',{reason});
    for(const source of [voice,bgm])if(source){source.onended=null;source.stop();source.disconnect();}
    voice=bgm=voiceBuffer=bgmBuffer=bgmDecode=catalog=null;
    if(context){
      context.removeEventListener('statechange',statechange);master.gain.cancelScheduledValues(context.currentTime);master.gain.value=0;
      voiceGain.disconnect();bgmGain.disconnect();master.disconnect();
      context.close().then(()=>{closed=true;context=master=voiceGain=bgmGain=null;},error=>failure('close-rejected',error));
    }else closed=true;
  }
  return {setVisible,resume,fadeOut,dispose,snapshot:()=>({selected,disposed,closed,visible,contextState:context?.state??'closed',activeVoices:voice?1:0,activeBgm:bgm?1:0,bgmGain:bgmGain?.gain.value??0,events:events.map(event=>({...event}))})};
}
g.DeepSeekWakeAudio={create,settings,defaults};
})(globalThis);
