(function(global){
'use strict';
const clamp = x => Math.max(0, Math.min(1,x));
const smooth = x => { x=clamp(x); return x*x*(3-2*x); };
const lerp = (a,b,u) => a+(b-a)*u;
const DROP_START=.43,DROP_END=1.43;
const FADE_OUT=4.33,INFO_IN=4.56,INFO_READY=4.87;
const IDLE_FRAME_MS=1000/60;
// The four-pixel scan line is centered between reference rows 541 and 542.
const TRACK_Y=541.5,SCENE_BOTTOM=818;
function makeMesh(){
  // One irregular mesh, constructed once and retained throughout the animation.
  const g=(1+Math.sqrt(5))/2;
  const vertices=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]];
  const faces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  // Split each original edge once. The three midpoints of each face form its inner triangle.
  const baseCount=vertices.length,midpoints=new Map(),edges=[];
  function midpoint(a,b){
    const key=Math.min(a,b)*baseCount+Math.max(a,b);
    if(midpoints.has(key))return midpoints.get(key);
    const id=vertices.length;
    vertices.push(vertices[a].map((value,i)=>(value+vertices[b][i])/2));
    edges.push([a,id],[b,id]);
    midpoints.set(key,id);
    return id;
  }
  for(const [a,b,c] of faces){
    const d=midpoint(a,b),e=midpoint(b,c),f=midpoint(c,a);
    edges.push([d,e],[e,f],[f,d]);
  }
  // Preserve the vertex jitter of the previous mesh without randomizing its topology.
  let seed=3859818199;
  const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<vertices.length;i++){
    const length=Math.hypot(...vertices[i]),radial=.965+random()*.065;
    vertices[i]=Object.freeze(vertices[i].map(value=>value/length*radial+(random()-.5)*.03));
  }
  return Object.freeze({id:'wake-mesh-v4',vertices:Object.freeze(vertices),edges:Object.freeze(edges.map(Object.freeze))});
}
function makeParticles(){
  // Focused central rising particle column (~54 particles) matching 30fps reference density & 260-650 px/s velocity.
  let seed=31907;
  const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  const list=[];
  for(let i=0;i<54;i++){
    const hero=i<12;
    const spread=(random()+random()-1)*(hero?310:340);
    list.push(Object.freeze({
      bx:960+spread,
      y0:random(),
      vy:hero?340+random()*210:250+random()*270,
      sway:1.5+random()*4.5,
      freq:.8+random()*1.0,
      phase:random()*Math.PI*2,
      rot:random()*Math.PI*2,
      spin:(random()-.5)*(hero?2.6:1.2),
      rx:hero?2.2+random()*1.7:1.0+random()*1.3,
      ry:hero?1.2+random()*1.0:1.0+random()*1.3,
      alpha:hero?.76+random()*.24:.30+random()*.55,
      warm:random()<.18,
      hero
    }));
  }
  return Object.freeze(list);
}
const TIPS=Object.freeze([
  '提问时把文件名和报错贴全，比让模型盲猜十轮省理智多了。',
  '复杂重构先拆成小步验证，一步到位往往容易把“源石电路”干冒烟。',
  '随时按 Esc 可直接跳过唤醒动画，赶工的时候不必和球体客气。',
  '告诉终端“改完怎么验收”，往往比写三百字背景更管用。',
  '觉得回答跑偏了？早点打断纠偏，别等上下文塞满才想起撤退。',
  '同一份代码改三遍还不稳时，先跑一次最小复现，真相常藏在第一行堆栈里。',
  '备份 Profile 和 Git 提交是博士最后的理智防线，大改前记得先存个档。',
  '把你的自定义语音和 BGM 放进媒体目录，每次开机都有不一样的唤醒仪式感。',
  '遇到玄学 Bug 先别怀疑宇宙，八成是缓存、路径或者少了一个分号。',
  '需求越明确，代理越省心——比如顺手写明“别动这个文件”。',
  '任务卡壳时换个角度切入，有时候删掉多余的代码比继续堆补丁更快。',
  '理智归零前记得喝口水，剩下的杂活可以放心交给 DeepSeek Harness。'
]);
function pickTip(customTip){
  if(typeof customTip==='string'&&customTip.trim())return customTip.trim();
  const key='deepseek-wake:last-tip';
  let lastIndex=-1;
  try{const saved=localStorage.getItem(key);if(saved!==null)lastIndex=Number(saved);}catch(error){console.debug('DeepSeek Wake: tip read unavailable',error);}
  let index=Math.floor(Math.random()*TIPS.length);
  if(TIPS.length>1&&index===lastIndex)index=(index+1+Math.floor(Math.random()*(TIPS.length-1)))%TIPS.length;
  try{localStorage.setItem(key,String(index));}catch(error){console.debug('DeepSeek Wake: tip write unavailable',error);}
  return TIPS[index];
}
function mount(options={}){
  if(global.DeepSeekWake.active||document.getElementById('deepseek-wake'))return global.DeepSeekWake.active;
  const config={...options,...global.DeepSeekWakeConfig.resolve('overlay',options)};
  const storageKey='deepseek-wake:'+config.runId;
  if(config.runId){
    try{if(sessionStorage.getItem(storageKey))return null;}
    catch(error){console.debug('DeepSeek Wake: session read unavailable',error);}
  }
  const userName=typeof config.userName==='string'?config.userName.trim():'';
  const abort=new AbortController();
  const sampleFrames=config.debug||config.manual,frameDurations=[];
  let activeTip,root,stage,canvas,header,ctx,mesh,projected,particles,audio,previousFocus,removal,resizeObserver;
  let field,backdrop,transition,transitionUrl,font,holdTimer,nextIdleFrame=0;
  let title,startButton,startGroup,node,connection,footer,infoCard,skip,progressBar,percentLeft,percentRight,infoCaption;
  let time=-1,idleTime=0,last=0,raf=0,confirmFrame=0,done=false,visible=false,state='WAIT_VISIBLE',exitReason=null;
  let leaseTimer,leaseFailures=0,assetTimer,assetsReady=false,ready=false;
  let claimStarted=false,claimToken,claimDeadline,confirmed=false,reduced,rate,exitStart;
  let claimRetryDeadline,claimRetryTimer,claimRetryLimitTimer;
  let drawCount=0,hudScale,layout,canvasBounds,lastDragLeft,lastDragWidth;
  let frameTime,frameCy,frameRadius,frameRotation,frameDrop,frameProgress,frameDark,frameOpacity;
  let lastTitleOpacity,lastButtonOpacity,lastNodeOpacity,lastStatusOpacity,lastConnectionOpacity,lastInfo,lastTrackOpacity,lastRightOpacity;
  let leftLine,rightLine,lastPercent=0;
  const guard=callback=>(...args)=>{if(!done){try{callback(...args);}catch(error){fail(error);}}};
  const controller={get mesh(){return mesh;},get root(){return root;},start:guard(start),dispose:()=>finish('dispose'),snapshot,seek:config.manual?guard(t=>{if(!root)return;time=t;render(true);}):undefined};
  global.DeepSeekWake.active=controller;
  function snapshot(){
    return {
      ...(frameTime===undefined?{}:{time:frameTime,cy:frameCy,radius:frameRadius,rotation:frameRotation,drop:frameDrop,progress:frameProgress,node:0,meshId:mesh.id,vertexCount:mesh.vertices.length,edgeCount:mesh.edges.length,dark:frameDark,opacity:frameOpacity,reduced,infoHoldSeconds:config.infoHoldSeconds,exitStart}),
      state,exitReason,done,drawCount,visible,userName,tip:activeTip,frameDurations:[...frameDurations],layout:{...layout},audio:audio?.snapshot()
    };
  }
  function initialize(){
    const {version,files}=config.assets??global.DeepSeekWakeAssets;
    const path=(config.hostBase??'..')+'/assets/';
    transitionUrl=path+files.transition;
    activeTip=pickTip(config.tip);
    root=document.createElement('div');root.id='deepseek-wake';root.tabIndex=-1;root.style.visibility='hidden';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',config.brandCN+' · 启动动画');
    root.innerHTML=`
    <div class="wake-field" aria-hidden="true"></div>
    <img class="wake-transition" alt="">
    <div class="wake-stage"><div class="wake-scene">
      <div class="wake-backdrop" aria-hidden="true"><img class="wake-emblem" alt=""><span class="wake-backdrop-label"></span></div>
      <canvas aria-hidden="true"></canvas>
      <div class="wake-title"><h1></h1><img class="wake-title-art" alt=""><div class="wake-english"></div></div>
      <div class="wake-start-group">
        <button class="wake-start" type="button"></button>
        <div class="wake-user"><span class="wake-user-tag">玩家</span><span class="wake-user-name"></span></div>
      </div>
      <div class="wake-node"><small>终端</small><div class="wake-node-name">Harness</div><div class="wake-node-number"><sup>#</sup>0</div></div>
      <div class="wake-info" aria-hidden="true">
        <svg viewBox="0 0 1920 960" fill="none">
          <path fill="#1a1719" opacity=".44" d="M664 400L906 330V470H664Z"/>
          <path fill="#1a1719" opacity=".16" d="M1120 414H1660L1120 540Z"/>
          <path stroke="#fff" stroke-width="2" opacity=".46" d="M94 454H1390M200 576H760"/>
          <path stroke="#fff" stroke-width="2" opacity=".7" d="M1130 225H1600M1332 50V350M1332 390V715"/>
          <path stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="0 54" d="M1080 356H1300M1080 407H1300M1080 458H1300M1080 509H1300M1080 560H1300"/>
          <path fill="#fff" d="M1056 448h13v13h-13zM1302 448h13v13h-13zM1350 448h13v13h-13zM732 570h13v13h-13zM1302 570h13v13h-13zM1350 570h13v13h-13zM732 698h13v13h-13zM1056 698h13v13h-13zM1302 698h13v13h-13zM1350 698h13v13h-13z"/>
          <rect x="1376" y="434" width="43" height="43" fill="#867007" opacity=".76"/>
        </svg>
        <img class="wake-info-logo" alt=""><div class="wake-info-wordmark"></div>
      </div>
    </div></div>
    <div class="wake-progress" aria-label="连接进度">
      <div class="wake-line-left"></div><div class="wake-line-right"></div>
      <span class="wake-percent-center">0%</span><span class="wake-percent-right" aria-hidden="true">0%</span>
    </div>
    <div class="wake-connection"></div>
    <div class="wake-footer">
      <img class="wake-footer-brand" alt="DeepSeek"><span class="wake-copyright">© DEEPSEEK. All rights reserved.</span>
      <button class="wake-skip" type="button" aria-keyshortcuts="Escape">Esc / 跳过</button>
      <span class="wake-footer-version"></span>
    </div>
    <div class="wake-info-caption"><p class="wake-tip"></p></div>
    <div class="wake-header" aria-hidden="true"></div>
    <div class="wake-titlebar" aria-hidden="true"><div class="wake-drag-area"></div></div>`;

    const $=s=>root.querySelector(s);
    stage=$('.wake-stage');canvas=$('canvas');title=$('.wake-title');startButton=$('.wake-start');startGroup=$('.wake-start-group');
    node=$('.wake-node');connection=$('.wake-connection');footer=$('.wake-footer');infoCard=$('.wake-info');skip=$('.wake-skip');
    field=$('.wake-field');backdrop=$('.wake-backdrop');transition=$('.wake-transition');header=$('.wake-header');
    progressBar=$('.wake-progress');
    leftLine=$('.wake-line-left');rightLine=$('.wake-line-right');
    percentLeft=$('.wake-percent-center');percentRight=$('.wake-percent-right');infoCaption=$('.wake-info-caption');
    $('h1').textContent=config.brandCN;
    const titleArt=$('.wake-title-art'),customTitle=config.brandCN!=='深度求索';
    if(customTitle)title.classList.add('custom');else titleArt.src=path+files.title;
    root.style.setProperty('--title-chars',Array.from(config.brandCN).length);
    root.style.setProperty('--english-chars',Array.from(config.brandEN).length);
    $('.wake-english').textContent=config.brandEN;startButton.textContent=config.startText;
    if(userName){$('.wake-user-name').textContent=userName;}else{$('.wake-user').hidden=true;}
    $('.wake-tip').textContent=activeTip;
    $('.wake-emblem').src=path+files.badge+'#backdrop';
    $('.wake-backdrop-label').textContent=config.brandEN;
    $('.wake-footer-brand').src=path+files.logo;
    $('.wake-info-logo').src=path+files.badge;
    $('.wake-info-wordmark').textContent=config.brandEN;
    $('.wake-footer-version').textContent='Ver.'+version;
    connection.textContent='正在尝试与 DeepSeek Harness™ 取得神经连接';
    font=new FontFace('Wake Geometric','url("'+path+files.font+'")',{display:'swap'});
    document.fonts.add(font);
    font.load().catch(error=>console.warn('DeepSeek Wake: font unavailable',error));
    ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('DeepSeek Wake: Canvas 2D unavailable');
    mesh=makeMesh(); // The same object is retained by every IDLE / DROP / CONNECTING frame.
    projected=new Float32Array(mesh.vertices.length*3);
    particles=makeParticles();
    audio=global.DeepSeekWakeAudio.create(config);
    reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    rate=reduced?4:1;exitStart=INFO_READY+config.infoHoldSeconds*rate;
    document.body.append(root);
    removal=new MutationObserver(guard(()=>{if(!root.isConnected)finish('removed');}));
    removal.observe(document.body,{childList:true});
    removal.observe(document.documentElement,{childList:true});
    window.addEventListener('keydown',onKey,true);document.addEventListener('focusin',onFocus,true);
    window.addEventListener('resize',onResize);
    resizeObserver=new ResizeObserver(onResize);resizeObserver.observe(root,{box:'device-pixel-content-box'});
    global.navigator.windowControlsOverlay?.addEventListener('geometrychange',onResize);
    startButton.addEventListener('click',onStartClick);
    skip.addEventListener('click',onSkipClick);
    root.addEventListener('click',onRootClick);
    resize();

    // Only the title gates the first frame. The other layers can paint as they arrive.
    const settle=guard(()=>{
      clearTimeout(assetTimer);
      assetsReady=true;
      reveal();
    });
    if(customTitle){queueMicrotask(settle);return;}
    const showText=guard(()=>{title.classList.add('custom');settle();});
    assetTimer=setTimeout(showText,350);
    titleArt.decode().then(guard(()=>{
      title.classList.remove('custom');
      settle();
    }),guard(error=>{
      console.warn('DeepSeek Wake: title unavailable',error);
      showText();
    }));
  }
  function finish(reason){
    if(done)return;
    done=true;visible=false;state='DONE';exitReason=reason;
    if(global.DeepSeekWake.active===controller)global.DeepSeekWake.active=null;
    const cleanups=[
      ()=>cancelAnimationFrame(raf),()=>cancelAnimationFrame(confirmFrame),
      ()=>clearTimeout(leaseTimer),()=>clearTimeout(assetTimer),()=>clearTimeout(holdTimer),()=>abort.abort(),
      ()=>clearTimeout(claimRetryTimer),()=>clearTimeout(claimRetryLimitTimer),
      releaseClaim,()=>removal?.disconnect(),()=>resizeObserver?.disconnect(),
      ()=>window.removeEventListener('keydown',onKey,true),
      ()=>document.removeEventListener('visibilitychange',onVisibility),
      ()=>document.removeEventListener('focusin',onFocus,true),
      ()=>window.removeEventListener('resize',onResize),
      ()=>window.removeEventListener('pagehide',pagehide),
      ()=>global.navigator.windowControlsOverlay?.removeEventListener('geometrychange',onResize),
      ()=>root?.removeEventListener('click',onRootClick),
      ()=>startButton?.removeEventListener('click',onStartClick),
      ()=>skip?.removeEventListener('click',onSkipClick),
      ()=>root?.remove(),()=>audio?.dispose(reason),
      ()=>{if(canvas)canvas.width=0;},
      ()=>{if(font)document.fonts.delete(font);},
      ()=>{if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});},
      ()=>config.onDone?.(reason)
    ];
    for(const cleanup of cleanups){try{cleanup();}catch(error){console.warn('DeepSeek Wake: cleanup failed',error);}}
  }
  function fail(error){console.error('DeepSeek Wake: exiting after error',error);finish('error');}
  function start(){
    if(time>=0||done||!visible||!ready)return;
    audio.resume();
    const now=performance.now();
    if(!reduced&&!config.manual)idleTime+=(now-last)/1000;
    time=0;last=now;startButton.disabled=true;root.focus({preventScroll:true});
    render();
    if(reduced&&!config.manual)raf=requestAnimationFrame(onTick);
  }
  function key(event){
    // Own only plain overlay controls; preserve host / browser / OS shortcuts.
    if(!visible||!ready||event.ctrlKey||event.metaKey||event.altKey||!['Enter','Escape','Tab'].includes(event.key))return;
    event.stopImmediatePropagation();event.preventDefault();
    if(event.key==='Escape'||(event.key==='Enter'&&event.target===skip))finish('escape');
    else if(event.key==='Enter')start();
    else if(time<0){
      const next=event.target===startButton?skip:startButton;
      next.focus({preventScroll:true});
    }
  }
  function focus(event){if(visible&&ready&&!root.contains(event.target)) (time<0?startButton:root).focus({preventScroll:true});}
  function pagehide(){finish('pagehide');}
  function claimUpdate(action,options){
    return fetch(config.hostBase+'/claim/'+action,{method:'POST',headers:{'X-DeepSeek-Wake-Claim':claimToken},...options});
  }
  function releaseClaim(){
    if(!claimToken||confirmed)return;
    claimUpdate('release',{keepalive:true}).catch(error=>console.debug('DeepSeek Wake: claim release unavailable',error));
    claimToken=undefined;
  }
  async function acquireClaim(){
    if(done)return;
    if(document.visibilityState!=='visible'){finish('hidden');return;}
    const now=performance.now();
    if(now>=claimRetryDeadline){finish('claim-retry-timeout');return;}
    // The host issues the token after this point. Do not paint with a potentially expired claim after a renderer stall.
    claimDeadline=now+config.claimTtlMs;
    // Do not abort this on pagehide: a late token can still be released. The lease covers a lost response.
    const response=await fetch(config.hostBase+'/claim',{method:'POST',signal:AbortSignal.timeout(2000)});
    if(response.status===409){
      if(done)return;
      // An older host can return a bare 409. Only explicit pending permits a retry.
      const conflict=await response.json().catch(()=>null);
      if(done)return;
      if(conflict?.state!=='pending'){finish('already-shown');return;}
      if(document.visibilityState!=='visible'){finish('hidden');return;}
      if(performance.now()>=claimRetryDeadline){finish('claim-retry-timeout');return;}
      const hint=conflict.retryAfterMs;
      const delay=Number.isFinite(hint)?Math.max(250,Math.min(500,hint)):250;
      claimRetryTimer=setTimeout(()=>acquireClaim().catch(failIfActive),delay);
      return;
    }
    if(response.status===404||response.status===410){finish('unloaded');return;}
    if(response.status!==200)throw new Error('Host claim HTTP '+response.status);
    const {token}=await response.json();
    if(typeof token!=='string'||!token)throw new Error('Host claim returned no token');
    claimToken=token;
    if(done){releaseClaim();return;}
    if(document.visibilityState!=='visible'){finish('hidden');return;}
    const receivedAt=performance.now();
    if(receivedAt>=claimDeadline){finish('claim-lost');return;}
    if(receivedAt>=claimRetryDeadline){finish('claim-retry-timeout');return;}
    clearTimeout(claimRetryLimitTimer);
    initialize();
  }
  async function confirmClaim(){
    if(done)return;
    if(document.visibilityState!=='visible'||!root.isConnected){finish('not-visible');return;}
    if(performance.now()>=claimDeadline){finish('claim-lost');return;}
    const response=await claimUpdate('confirm',{signal:AbortSignal.any([abort.signal,AbortSignal.timeout(2000)])});
    if(done)return;
    if(response.status===409){finish('claim-lost');return;}
    if(response.status!==204)throw new Error('Host claim confirmation HTTP '+response.status);
    confirmed=true;claimToken=undefined;rememberShown();
  }
  function rememberShown(){
    if(!config.runId)return;
    try{sessionStorage.setItem(storageKey,'shown');}
    catch(error){console.debug('DeepSeek Wake: session write unavailable',error);}
  }
  const failIfActive=error=>{if(!done)fail(error);};
  async function pollLease(){
    if(done)return;
    try{
      const response=await fetch(config.hostBase+'/lease',{cache:'no-store',signal:AbortSignal.any([abort.signal,AbortSignal.timeout(2000)])});
      if(done)return;
      if(response.status===404||response.status===410){finish('unloaded');return;}
      const valid=response.headers.get('X-DeepSeek-Wake-Lease')===config.runId;
      if(response.status===200&&!valid){finish('unloaded');return;}
      if(response.status===204&&valid)leaseFailures=0;else leaseFailures++;
    }catch(error){
      if(done)return;
      leaseFailures++;
      console.debug('DeepSeek Wake: lease request failed',error);
    }
    if(leaseFailures>=3){finish('lease-timeout');return;}
    leaseTimer=setTimeout(pollLease,1000);
  }
  function showFrame(){
    last=performance.now();nextIdleFrame=last+IDLE_FRAME_MS;
    root.style.visibility='visible';render(true);
    if(done)return;
    audio.setVisible(true);schedule();
    if(time<0)root.focus({preventScroll:true});
  }
  function reveal(){
    if(done||ready||!assetsReady||document.visibilityState!=='visible')return;
    if(!root.isConnected){finish('removed');return;}
    if(claimStarted&&performance.now()>=claimDeadline){finish('claim-lost');return;}
    previousFocus=document.activeElement;
    ready=true;visible=true;
    showFrame();
    if(done)return;
    if(config.hostBase){
      // RAF callbacks precede painting. Allow a paint between callbacks before confirming.
      confirmFrame=requestAnimationFrame(guard(()=>{
        confirmFrame=requestAnimationFrame(()=>{confirmClaim().catch(failIfActive);});
      }));
    }else rememberShown();
  }
  function visibility(){
    visible=document.visibilityState==='visible';cancelAnimationFrame(raf);clearTimeout(holdTimer);
    if(!visible){
      if(claimStarted&&!confirmed){finish('hidden');return;}
      // During the static tip no frame updates the clock. Keep the time already read.
      if(!config.manual&&time>=INFO_READY&&time<exitStart){
        time=Math.min(exitStart,time+(performance.now()-last)*rate/1000);
      }
      audio?.setVisible(false);state=ready?'PAUSED':'WAIT_VISIBLE';return;
    }
    if(config.hostBase&&!claimStarted){
      claimStarted=true;
      // Leave time for another poll after a full pending lease expires.
      const retryBudget=config.claimTtlMs+1000;
      claimRetryDeadline=performance.now()+retryBudget;
      claimRetryLimitTimer=setTimeout(()=>finish('claim-retry-timeout'),retryBudget);
      leaseTimer=setTimeout(pollLease,1000);
      acquireClaim().catch(failIfActive);return;
    }
    if(ready)showFrame();else reveal();
  }
  function resize(){
    const bounds=root.getBoundingClientRect(),viewWidth=bounds.width,viewHeight=bounds.height;
    // A minimized viewport still needs a valid canvas transform and SVG viewBox.
    const width=Math.max(1,viewWidth),height=Math.max(1,viewHeight),dpr=Math.min(devicePixelRatio||1,2);
    const controls=global.navigator.windowControlsOverlay;
    const area=controls?.visible?controls.getTitlebarAreaRect():null;
    const nativeHeight=area?.height??parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dsh-windows-titlebar-height'));
    const defaultHeight=config.hostBase?40:0;
    const titlebarHeight=Math.min(Number.isFinite(nativeHeight)?nativeHeight:defaultHeight,height-1);
    const contentHeight=height-titlebarHeight;
    const dragLeft=area?Math.min(viewWidth,area.x):0;
    const dragWidth=area?Math.min(viewWidth-dragLeft,area.width):Math.max(0,viewWidth-160);
    if(dragLeft!==lastDragLeft){root.style.setProperty('--drag-left',dragLeft+'px');lastDragLeft=dragLeft;}
    if(dragWidth!==lastDragWidth){root.style.setProperty('--drag-width',dragWidth+'px');lastDragWidth=dragWidth;}
    const viewportChanged=!layout||viewWidth!==layout.width||viewHeight!==layout.height;
    const layoutChanged=viewportChanged||titlebarHeight!==layout.titlebarHeight;
    if(layoutChanged){
      // The game occupies rows 36–923. Its two 106 px bands frame a 676 px scene.
      const headerBand=contentHeight*106/888;
      const footerHeight=Math.min(Math.max(60,headerBand),contentHeight*.2);
      const headerHeight=titlebarHeight+headerBand;
      const visualHeight=height-headerHeight-footerHeight;
      const scale=Math.min(width/720,visualHeight/676);
      const centerY=headerHeight+visualHeight/2;
      const safeX=Math.min(40,Math.max(12,viewWidth*.018),viewWidth*.05);
      hudScale=Math.min(1,width/320,visualHeight/294);
      const progressY=centerY+(TRACK_Y-480)*scale;
      layout={width:viewWidth,height:viewHeight,sceneScale:scale,safeX,centerX:viewWidth/2,progressY,titlebarHeight,footerHeight};
      root.style.setProperty('--safe-x',safeX+'px');root.style.setProperty('--scene-scale',scale);
      root.style.setProperty('--hud-scale',hudScale);
      root.style.setProperty('--footer-scale',Math.min(1,width/300,footerHeight/86));
      root.style.setProperty('--footer-height',footerHeight+'px');root.style.setProperty('--titlebar-height',titlebarHeight+'px');
      root.style.setProperty('--header-height',headerHeight+'px');root.style.setProperty('--header-band',headerBand+'px');
      stage.style.transform='translateY('+(centerY-height/2)+'px) scale('+scale+')';
      // Clip to the viewport in scene coordinates. A tall window can show negative rows.
      // Wide windows only show the lower cap of the idle mesh. Its visible
      // edges and the rising particles stay within 456 px of the center.
      const w=Math.min(912,width/scale);
      const top=Math.max(-700,480+(titlebarHeight-centerY)/scale);
      canvasBounds={left:960-w/2,top,width:w,height:SCENE_BOTTOM-top};
      canvas.style.left=canvasBounds.left+'px';
      canvas.style.top=top+'px';
      canvas.style.width=w+'px';
      canvas.style.height=canvasBounds.height+'px';
      progressBar.style.top=progressY+'px';
      progressBar.style.setProperty('--label-y',scale<.75*hudScale?'100%':'-100%');
    }
    if(!config.manual&&time>=INFO_IN)return;
    const pixels=Math.min(2,layout.sceneScale*dpr);
    const nextW=Math.max(1,Math.round(canvasBounds.width*pixels));
    const nextH=Math.max(1,Math.round(canvasBounds.height*pixels));
    const widthChanged=nextW!==canvas.width,heightChanged=nextH!==canvas.height;
    if(widthChanged)canvas.width=nextW;
    if(heightChanged)canvas.height=nextH;
    if(layoutChanged||widthChanged||heightChanged){
      const sx=nextW/canvasBounds.width,sy=nextH/canvasBounds.height;
      ctx.setTransform(sx,0,0,sy,-canvasBounds.left*sx,-canvasBounds.top*sy);
      if(ready&&visible)render(true);
    }
  }
  function schedule(){
    if(done||config.manual||(time<0&&reduced))return;
    if(time>=INFO_READY&&time<exitStart){
      // No moving pixels during the reading pause. Visibility changes pause this timer too.
      holdTimer=setTimeout(()=>onTick(performance.now()),(exitStart-time)*1000/rate);
    }else raf=requestAnimationFrame(onTick);
  }
  function tick(now){
    if(done||!visible)return;
    // Use the display clock so a late callback does not distort the next frame.
    if(now<=last||(time<0&&now<nextIdleFrame-1)){
      raf=requestAnimationFrame(onTick);
      return;
    }
    const dt=(now-last)/1000;
    last=now;
    if(time<0){
      idleTime+=dt;
      // Keep the cadence across uneven refresh intervals. Skip missed frames after a stall.
      nextIdleFrame+=IDLE_FRAME_MS;
      if(nextIdleFrame<=now)nextIdleFrame=now+IDLE_FRAME_MS;
    }else time+=dt*rate;
    render();
    schedule();
  }
  function render(forceDraw=false){
    const begin=sampleFrames?performance.now():0,t=time<0?0:time;
    // Shrink just ahead of the descent, with a single acceleration and landing.
    const u=clamp((t-DROP_START)/(DROP_END-DROP_START)),lead=.2*u*(1-u);
    const drop=smooth(u+u*lead);
    const cy=lerp(-202,480,drop),radius=lerp(476,252,smooth(u+lead));
    const surge=Math.max(0,t-.4),ramp=surge<.3?surge*surge/.6:surge-.15;
    const rotation=-.2+(reduced?0:(idleTime+t)*.13+ramp*.1+drop*.37);
    const dark=smooth((t-.4)/.34),buttonOpacity=1-smooth(t/DROP_START),titleOpacity=1-smooth((t-.48)/.25);
    // Ease into each pause at 10%, 60% and 100%.
    const progress=10*smooth((t-DROP_END)/.25)+50*smooth((t-1.78)/1.12)+40*smooth((t-3.15)/.8);
    const connectionOpacity=1-smooth((t-FADE_OUT)/(INFO_IN-FADE_OUT));
    const info=smooth((t-INFO_IN)/(INFO_READY-INFO_IN)),opacity=1-smooth((t-exitStart)/.4);
    state=time<0?'IDLE':t<DROP_START?'CLICK_FEEDBACK':t<DROP_END?'TRANSITION_DROP':t<FADE_OUT?'CONNECTING':t<INFO_IN?'COMPLETE_OUT':t<exitStart?'INFO_CARD':'EXITING';
    if(opacity!==frameOpacity)root.style.opacity=opacity;
    if(titleOpacity!==lastTitleOpacity){title.style.opacity=titleOpacity;lastTitleOpacity=titleOpacity;}
    if(buttonOpacity!==lastButtonOpacity){startGroup.style.opacity=buttonOpacity;lastButtonOpacity=buttonOpacity;}
    if(frameTime===undefined||(time<0)!==(frameTime<0)){
      startGroup.style.pointerEvents=time<0?'auto':'none';
      skip.style.visibility=time<0?'visible':'hidden';
    }
    const statusOpacity=smooth((t-.54)/.32)*connectionOpacity;
    const nodeOpacity=smooth((t-.68)/.54)*connectionOpacity;
    if(statusOpacity!==lastStatusOpacity){connection.style.opacity=statusOpacity;lastStatusOpacity=statusOpacity;}
    if(nodeOpacity!==lastNodeOpacity){node.style.opacity=nodeOpacity;lastNodeOpacity=nodeOpacity;}
    if(dark!==frameDark){
      field.classList.toggle('blending',dark>0&&dark<1);
      field.style.setProperty('--dark',dark);
      header.style.setProperty('--dark',dark);
      footer.style.setProperty('--dark',dark);
    }
    if(connectionOpacity!==lastConnectionOpacity||dark!==frameDark)backdrop.style.opacity=lerp(.94,.105,dark)*connectionOpacity;
    if(connectionOpacity!==lastConnectionOpacity){
      footer.style.visibility=connectionOpacity>0?'visible':'hidden';
      field.style.opacity=canvas.style.opacity=footer.style.opacity=header.style.opacity=connectionOpacity;
      if(connectionOpacity===0&&!config.manual)canvas.width=0;
      lastConnectionOpacity=connectionOpacity;
    }
    if(info!==lastInfo){
      transition.style.opacity=infoCard.style.opacity=infoCaption.style.opacity=info;
      lastInfo=info;
    }
    const trackOpacity=smooth((t-DROP_END)/.14)*connectionOpacity;
    if(trackOpacity!==lastTrackOpacity){progressBar.style.opacity=trackOpacity;lastTrackOpacity=trackOpacity;}
    if(forceDraw||progress!==frameProgress){
      const fraction=progress/100;
      leftLine.style.transform=rightLine.style.transform='scaleX('+fraction+')';
      const offset=layout.width*fraction/2;
      percentLeft.style.transform='translateX(max('+offset+'px,1.5em))';
      percentRight.style.transform='translateX(min(-'+offset+'px,-1.5em))';
      const percent=Math.floor(progress);
      if(percent!==lastPercent){
        percentLeft.firstChild.data=percentRight.firstChild.data=percent+'%';
        lastPercent=percent;
      }
    }
    const gap=layout.width*(1-progress/100);
    const rightOpacity=smooth((gap/Math.max(hudScale,layout.sceneScale)-38)/48);
    if(rightOpacity!==lastRightOpacity){percentRight.style.opacity=rightOpacity;lastRightOpacity=rightOpacity;}
    if(time>=0&&transitionUrl){
      transition.src=transitionUrl;
      transitionUrl=null;
    }
    // In reduced motion the canvas is static outside the descent and light change.
    const redraw=forceDraw||!reduced||drop!==frameDrop||dark!==frameDark;
    frameTime=time;frameCy=cy;frameRadius=radius;frameRotation=rotation;frameDrop=drop;frameProgress=progress;frameDark=dark;frameOpacity=opacity;
    if(connectionOpacity>0&&redraw){
      ctx.clearRect(canvasBounds.left,canvasBounds.top,canvasBounds.width,canvasBounds.height);
      drawConnection(t,drop,cy,radius,rotation,dark,ramp);
      drawCount++;
    }
    if(sampleFrames){frameDurations.push(performance.now()-begin);if(frameDurations.length>600)frameDurations.shift();}
    if(t>=exitStart+.2)audio.fadeOut(Math.max(0,exitStart+.4-t));
    if(t>=exitStart+.4)finish('complete');
  }
  function drawConnection(t,drop,cy,radius,rotation,dark,ramp){
    // Compose the original Y, X, Z rotations into one matrix per frame.
    const phase=idleTime+t,rx=.36+drop*.2+(reduced?0:Math.sin(phase*.1)*.05),ry=rotation,rz=-.24+drop*.19;
    const sx=Math.sin(rx),cx=Math.cos(rx),sy=Math.sin(ry),cosY=Math.cos(ry),sz=Math.sin(rz),cz=Math.cos(rz);
    const m00=cz*cosY-sz*sx*sy,m01=-sz*cx,m02=cz*sy+sz*sx*cosY;
    const m10=sz*cosY+cz*sx*sy,m11=cz*cx,m12=sz*sy-cz*sx*cosY;
    const m20=-cx*sy,m21=sx,m22=cx*cosY;
    const {vertices,edges}=mesh;
    for(let i=0,j=0;i<vertices.length;i++,j+=3){
      const v=vertices[i];
      const wave=reduced?0:.008*Math.sin(phase*.72+i*1.73)+.005*Math.sin(phase*.39-i*.91);
      const x=v[0]*(1+wave),y=v[1]*(1-wave*.6),z=v[2]*(1+wave*.8);
      projected[j]=960+(m00*x+m01*y+m02*z)*radius;
      projected[j+1]=cy+(m10*x+m11*y+m12*z)*radius;
      projected[j+2]=m20*x+m21*y+m22*z;
    }
    const widthFactor=lerp(1.6,1,drop),cutoff=canvasBounds.top-5;
    // A moving highlight sweeps around the rim as the mesh turns.
    const angle=reduced?0:(t-DROP_END)*2.22;
    const lightX=Math.cos(angle)*dark/(2*radius),lightY=Math.sin(angle)*dark/(2*radius);
    ctx.strokeStyle='#ffda23';
    for(let edge=0;edge<edges.length;edge++){
      const pair=edges[edge],p=pair[0]*3,q=pair[1]*3;
      if(projected[p+1]<cutoff&&projected[q+1]<cutoff)continue;
      const depth=(projected[p+2]+projected[q+2]+2)/4;
      const light=(projected[p]+projected[q]-1920)*lightX+(projected[p+1]+projected[q+1]-2*cy)*lightY;
      const variation=.78+((edge*37)%23)/100;
      const alpha=(.25+depth+.42*light-.23*dark)*variation;
      if(alpha<=0)continue;
      ctx.globalAlpha=Math.min(1,alpha);
      ctx.lineWidth=lerp(1.25,4,depth)*variation*widthFactor;
      ctx.beginPath();ctx.moveTo(projected[p],projected[p+1]);ctx.lineTo(projected[q],projected[q+1]);ctx.stroke();
    }
    ctx.fillStyle='#ffe055';
    for(let j=0;j<projected.length;j+=6){
      if(projected[j+1]<cutoff)continue;
      ctx.globalAlpha=clamp(.58+projected[j+2]*.53);
      ctx.beginPath();ctx.arc(projected[j],projected[j+1],4.3,0,Math.PI*2);ctx.fill();
    }
    const motion=reduced?0:phase;
    const particlePhase=reduced?0:phase+.22*ramp;
    const stretch=1.1+dark*.22;
    ctx.fillStyle='#fff';
    for(let i=0;i<particles.length;i++){
      const p=particles[i],span=800;
      const life=(p.y0+particlePhase*p.vy/span)%1;
      const py=870-life*span;
      // Fade up at the edge of the visible scene, above the footer.
      const fade=smooth((SCENE_BOTTOM-py)/80)*smooth((1-life)/.14);
      if(fade<=.01)continue;
      const twinkle=.82+.18*Math.sin(motion*3.5+p.phase);
      const fan=(p.bx-960)*.42*life;
      const px=p.bx+fan+Math.sin(motion*p.freq+p.phase)*p.sway;
      ctx.globalAlpha=p.alpha*fade*twinkle*lerp(p.hero?.96:.42,1,dark);
      if(dark>.35)ctx.fillStyle=p.warm?'#fff8d6':'#fff';
      ctx.beginPath();
      if(p.hero){
        const angle=p.rot+motion*p.spin,sin=Math.sin(angle),cos=Math.cos(angle);
        const dx=p.rx*cos,dy=p.rx*sin,ax=p.ry*stretch*sin,ay=p.ry*stretch*cos;
        ctx.moveTo(px-dx,py-dy);ctx.lineTo(px+ax,py-ay);
        ctx.lineTo(px+dx,py+dy);ctx.lineTo(px-ax,py+ay);
      }else ctx.ellipse(px,py,p.rx,p.ry*stretch,0,0,Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  const onKey=guard(key),onFocus=guard(focus),onResize=guard(resize),onVisibility=guard(visibility),onTick=guard(tick);
  const onStartClick=guard(event=>{event.stopImmediatePropagation();start();});
  const onSkipClick=guard(event=>{event.stopImmediatePropagation();finish('escape');});
  const onRootClick=guard(event=>{audio.resume();event.stopPropagation();});
  try{
    window.addEventListener('pagehide',pagehide);
    document.addEventListener('visibilitychange',onVisibility);
    if(!config.hostBase)initialize();
    visibility();
  }catch(error){fail(error);}
  return controller;
}
global.DeepSeekWake={mount,active:null};
})(globalThis);
