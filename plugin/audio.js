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
  const config=settings(options),events=[];
  let context=null,master=null,voiceGain=null,bgmGain=null,voice=null,bgm=null,bgmSource=null,requests=null;
  let visible=false,disposed=false,prepared=false,preparing=false,closed=false;
  let selected=null,voiceBuffer=null,voiceFinished=false,bgmReady=false,bgmStarted=false,fadeStarted=false;
  const log=(type,detail={})=>events.push({type,wallMs:performance.now(),audioSeconds:context?.currentTime??0,...detail});
  const errorDetails=error=>({name:error?.name,message:error?.message??String(error)});
  function failure(type,error){const detail=errorDetails(error);log(type,detail);console.warn('DeepSeek Wake audio: '+type,detail.message);}
  function clean(operation,action){
    try{action();}catch(error){log('cleanup-failed',{operation,...errorDetails(error)});}
  }
  function resume(){
    if(disposed||!visible||!context)return;
    // Chromium can leave resume() pending until a trusted gesture; animation never awaits it.
    if(context.state==='running')statechange(); // Keep an already-running context in the gesture's turn.
    context.resume().then(statechange,error=>{if(!disposed)failure('resume-rejected',error);});
    if(context.state!=='running')log('autoplay-waiting');
  }
  async function decode(item){
    let data;
    if(item.url){requests??=new AbortController();const response=await fetch(item.url,{signal:requests.signal});if(!response.ok)throw new Error('Audio HTTP '+response.status);data=await response.arrayBuffer();}
    else data=Uint8Array.from(atob(item.data.split(',')[1]),c=>c.charCodeAt(0)).buffer;
    if(disposed)throw new DOMException('Overlay disposed','AbortError');
    return context.decodeAudioData(data);
  }
  async function prepare(){
    preparing=true;
    const catalog=await (options.audioCatalog??g.DeepSeekWakeAudioReady??g.DeepSeekWakeAudioCatalog??{voices:[],bgm:null});
    if(disposed)return;
    const candidates=config.voiceEnabled?[...catalog.voices]:[],bgmItem=config.bgmEnabled?catalog.bgm:null;
    if(!candidates.length&&!bgmItem){prepared=true;preparing=false;return;}
    context=new AudioContext();master=context.createGain();master.connect(context.destination);
    voiceGain=context.createGain();voiceGain.gain.value=config.voiceVolume;voiceGain.connect(master);
    if(bgmItem){
      try{prepareBgm(bgmItem);}catch(error){failure('bgm-invalid',error);releaseBgm();}
    }
    context.addEventListener('statechange',statechange);resume();
    for(let i=candidates.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
    for(const candidate of candidates){
      try{const buffer=await decode(candidate);if(disposed)return;selected=candidate.name;voiceBuffer=buffer;log('voice-selected',{name:selected,duration:buffer.duration});break;}
      catch(error){if(disposed)return;failure('voice-invalid',error);}
    }
    if(disposed)return;
    prepared=true;preparing=false;
    if(!voiceBuffer){voiceFinished=true;log('voice-unavailable');}
    pump();
  }
  function statechange(){
    if(disposed||!visible||context.state!=='running')return;
    try{pump();}catch(error){failure('pump-failed',error);}
  }
  function pump(){
    if(disposed||!visible||!prepared||context.state!=='running')return;
    if(voiceBuffer&&!voice&&!voiceFinished){
      voice=context.createBufferSource();voice.buffer=voiceBuffer;voice.connect(voiceGain);
      voice.onended=()=>{
        if(disposed)return;
        const source=voice;voice=null;voiceBuffer=null;voiceFinished=true;
        try{source.onended=null;source.disconnect();}catch(error){failure('voice-ended-cleanup',error);}
        log('voice-ended');statechange();
      };
      voice.start();log('voice-start',{name:selected});return;
    }
    if(voiceFinished&&bgmReady&&bgm.paused&&(!fadeStarted||bgmStarted)){
      const element=bgm;
      element.play().catch(error=>{
        // pause() on hide and load() on cleanup can interrupt a pending play().
        if(bgm===element&&visible&&error.name!=='AbortError')log('bgm-start-failed',errorDetails(error));
      });
    }
  }
  function prepareBgm(item){
    const element=bgm=document.createElement('audio');
    element.preload='metadata';
    bgmGain=context.createGain();bgmGain.gain.value=0;bgmGain.connect(master);
    bgmSource=context.createMediaElementSource(element);bgmSource.connect(bgmGain);
    element.onloadedmetadata=()=>{
      if(config.bgmStartOffset>=element.duration){log('bgm-offset-out-of-range');releaseBgm();return;}
      if(config.bgmStartOffset>0)element.currentTime=config.bgmStartOffset;
      bgmReady=true;statechange();
    };
    element.onplaying=()=>{
      if(!visible||element.paused||bgmStarted||fadeStarted)return;
      bgmStarted=true;
      const now=context.currentTime;
      bgmGain.gain.setValueAtTime(0,now);bgmGain.gain.linearRampToValueAtTime(config.bgmVolume,now+config.bgmFadeInMs/1000);
      log('bgm-start',{sourceOffset:config.bgmStartOffset,convertedFileOffset:config.bgmStartOffset,fadeInMs:config.bgmFadeInMs,volume:config.bgmVolume});
    };
    element.onended=()=>{log('bgm-ended');releaseBgm();};
    element.onerror=()=>{failure('bgm-invalid',element.error);releaseBgm();};
    element.src=item.url??item.data;
  }
  function releaseBgm(){
    if(!bgm)return;
    const element=bgm,source=bgmSource;
    bgm=bgmSource=null;bgmReady=false;
    element.onloadedmetadata=element.onplaying=element.onended=element.onerror=null;
    clean('bgm.pause',()=>element.pause());
    clean('bgm.removeAttribute',()=>element.removeAttribute('src'));
    clean('bgm.load',()=>element.load()); // Abort the current resource selection and release the connection.
    clean('bgmSource.disconnect',()=>source?.disconnect());
  }
  function setVisible(value){
    visible=value;if(disposed)return;
    if(!visible){
      bgm?.pause();
      context?.suspend().catch(error=>{if(!disposed)failure('suspend-rejected',error);});
      return;
    }
    if(!config.voiceEnabled&&!config.bgmEnabled)return;
    if(!prepared&&!preparing)prepare().catch(error=>{if(!disposed)failure('prepare-failed',error);});else resume();
  }
  function fadeOut(seconds){
    if(disposed||!bgm||fadeStarted)return;
    fadeStarted=true;
    if(!bgmStarted){releaseBgm();return;}
    const now=context.currentTime;bgmGain.gain.cancelAndHoldAtTime(now);bgmGain.gain.linearRampToValueAtTime(0,now+seconds);log('bgm-fade-out',{seconds});
  }
  function dispose(reason){
    if(disposed)return;
    disposed=true;visible=false;requests?.abort();requests=null;log('stopped',{reason});
    releaseBgm();
    if(voice){
      voice.onended=null;
      clean('voice.stop',()=>voice.stop());
      clean('voice.disconnect',()=>voice.disconnect());
    }
    voice=voiceBuffer=null;
    if(context){
      clean('context.removeEventListener',()=>context.removeEventListener('statechange',statechange));
      if(master){
        clean('master.gain.cancelScheduledValues',()=>master.gain.cancelScheduledValues(context.currentTime));
        clean('master.gain.value',()=>{master.gain.value=0;});
      }
      clean('voiceGain.disconnect',()=>voiceGain?.disconnect());
      clean('bgmGain.disconnect',()=>bgmGain?.disconnect());
      clean('master.disconnect',()=>master?.disconnect());
      clean('context.close',()=>{
        context.close().then(()=>{closed=true;context=master=voiceGain=bgmGain=null;},error=>failure('close-rejected',error));
      });
    }else closed=true;
  }
  return {setVisible,resume,fadeOut,dispose,snapshot:()=>({selected,disposed,closed,visible,contextState:context?.state??'closed',activeVoices:voice?1:0,activeBgm:bgm&&bgmStarted?1:0,bgmGain:bgmGain?.gain.value??0,events:events.map(event=>({...event}))})};
}
g.DeepSeekWakeAudio={create,settings,defaults};
})(globalThis);
