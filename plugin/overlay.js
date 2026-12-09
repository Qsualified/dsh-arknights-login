(function(global){
'use strict';
const clamp = x => Math.max(0, Math.min(1,x));
const smooth = x => { x=clamp(x); return x*x*(3-2*x); };
const lerp = (a,b,u) => a+(b-a)*u;
const DROP_KEYS=[[0,0],[.43,0],[.63,.13],[.83,.45],[1.03,.76],[1.23,.96],[1.43,1]];
const RADIUS_KEYS=[[0,550],[.43,550],[.63,475],[.83,400],[1.03,295],[1.23,254],[1.43,252]];
// The four-pixel scan line is centered between reference rows 541 and 542.
const TRACK_Y=541.5;
function slope(points,j){
  if(j===0||j===points.length-1)return 0;
  const left=(points[j][1]-points[j-1][1])/(points[j][0]-points[j-1][0]);
  const right=(points[j+1][1]-points[j][1])/(points[j+1][0]-points[j][0]);
  return left*right>0?2*left*right/(left+right):0;
}
function curve(t,points){
  for(let i=1;i<points.length;i++) if(t<points[i][0]){
    const prev=points[i-1],next=points[i],a=prev[0],x=prev[1],b=next[0],y=next[1];
    if(x===y)return x;
    const u=clamp((t-a)/(b-a)),u2=u*u,u3=u2*u;
    return (2*u3-3*u2+1)*x+(u3-2*u2+u)*(b-a)*slope(points,i-1)+(-2*u3+3*u2)*y+(u3-u2)*(b-a)*slope(points,i);
  }
  return points[points.length-1][1];
}
function makeMesh(){
  // One irregular mesh, constructed once and retained throughout the animation.
  const g=(1+Math.sqrt(5))/2;
  const vertices=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]];
  const faces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  const midpoints=new Map(), triangles=[];
  function midpoint(a,b){
    const key=[a,b].sort((a,b)=>a-b).join(':');
    if(!midpoints.has(key)) { midpoints.set(key,vertices.length);vertices.push(vertices[a].map((v,i)=>(v+vertices[b][i])/2)); }
    return midpoints.get(key);
  }
  for(const [a,b,c] of faces){const d=midpoint(a,b),e=midpoint(b,c),f=midpoint(c,a);triangles.push([a,d,f],[b,e,d],[c,f,e],[d,e,f]);}
  let seed=14021;
  const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  const adjacency=new Map();
  triangles.forEach((face,index)=>{for(let j=0;j<3;j++){const key=[face[j],face[(j+1)%3]].sort((a,b)=>a-b).join(":");if(!adjacency.has(key))adjacency.set(key,[]);adjacency.get(key).push(index);}});
  const used=new Set();let flips=0;
  for(const [key,pair]of adjacency){
    if(flips===5)break;
    if(random()<.82||pair.some(index=>used.has(index)))continue;
    const [a,b]=key.split(":").map(Number),c=triangles[pair[0]].find(v=>v!==a&&v!==b),d=triangles[pair[1]].find(v=>v!==a&&v!==b);
    if(adjacency.has([c,d].sort((a,b)=>a-b).join(":")))continue;
    triangles[pair[0]]=[c,d,a];triangles[pair[1]]=[d,c,b];pair.forEach(index=>used.add(index));flips++;
  }
  for(let i=0;i<vertices.length;i++){
    const length=Math.hypot(...vertices[i]),unit=vertices[i].map(v=>v/length),radial=.965+random()*.065;
    vertices[i]=Object.freeze(unit.map(v=>v*radial+(random()-.5)*.03));
  }
  const edges=new Map();
  for(const f of triangles)for(let i=0;i<3;i++){
    const pair=[f[i],f[(i+1)%3]].sort((a,b)=>a-b);edges.set(pair.join(':'),Object.freeze(pair));
  }
  return Object.freeze({id:'wake-mesh-14021-v3',vertices:Object.freeze(vertices),edges:Object.freeze([...edges.values()])});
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
function makeGrainPattern(ctx){
  const grain=document.createElement('canvas');grain.width=128;grain.height=128;const g=grain.getContext('2d'),pixels=g.createImageData(128,128);let seed=20261021;
  for(let i=0;i<pixels.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const value=seed>>>24;pixels.data[i]=value;pixels.data[i+1]=value;pixels.data[i+2]=value;pixels.data[i+3]=95;}
  g.putImageData(pixels,0,0);
  return ctx.createPattern(grain,'repeat');
}
function makeGlow(ctx,color){
  // Reference scene coordinates; the paint uses the canvas transform at fill time.
  const glow=ctx.createRadialGradient(960,140,0,960,140,650);
  glow.addColorStop(0,color);glow.addColorStop(1,'#00000000');
  return glow;
}
const TIPS=Object.freeze([
  '终端提示 · 提问时把文件名和报错贴全，比让模型盲猜十轮省理智多了。',
  '终端提示 · 复杂重构先拆成小步验证，一步到位往往容易把“源石电路”干冒烟。',
  '终端提示 · 随时按 Esc 可直接跳过唤醒动画，赶工的时候不必和球体客气。',
  '终端提示 · 告诉终端“改完怎么验收”，往往比写三百字背景更管用。',
  '终端提示 · 觉得回答跑偏了？早点打断纠偏，别等上下文塞满才想起撤退。',
  '终端提示 · 同一份代码改三遍还不稳时，先跑一次最小复现，真相常藏在第一行堆栈里。',
  '终端提示 · 备份 Profile 和 Git 提交是博士最后的理智防线，大改前记得先存个档。',
  '终端提示 · 把你的自定义语音和 BGM 放进媒体目录，每次开机都有不一样的唤醒仪式感。',
  '终端提示 · 遇到玄学 Bug 先别怀疑宇宙，八成是缓存、路径或者少了一个分号。',
  '终端提示 · 需求越明确，代理越省心——比如顺手写明“别动这个文件”。',
  '终端提示 · 任务卡壳时换个角度切入，有时候删掉多余的代码比继续堆补丁更快。',
  '终端提示 · 理智归零前记得喝口水，剩下的杂活可以放心交给 DeepSeek Harness。'
]);
function pickTip(customTip){
  if(typeof customTip==='string'&&customTip.trim())return customTip.trim();
  const key='deepseek-wake:last-tip';
  let lastIndex=-1;
  try{const saved=localStorage.getItem(key);if(saved!==null)lastIndex=Number(saved);}catch{}
  let index=Math.floor(Math.random()*TIPS.length);
  if(TIPS.length>1&&index===lastIndex)index=(index+1+Math.floor(Math.random()*(TIPS.length-1)))%TIPS.length;
  try{localStorage.setItem(key,String(index));}catch{}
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
  let assets,activeTip,root,stage,canvas,header,ctx,mesh,projected,particles,grainPattern,lightGlow,darkGlow,audio,previousFocus,removal,resizeObserver;
  let title,startButton,startGroup,node,nodePanel,connection,footer,infoCard,skip,progressSvg,progressTrack,progressLine,percentLeft,percentRight,infoCaption;
  let time=-1,idleTime=0,last=0,raf=0,confirmFrame=0,done=false,visible=false,state='WAIT_VISIBLE',exitReason=null;
  let leaseTimer,leaseFailures=0,assetTimer,assetsReady=false,ready=false,backdropReady=false,transitionReady=false;
  let claimStarted=false,claimToken,claimDeadline,confirmed=false,reduced,rate,exitStart;
  let claimRetryDeadline,claimRetryTimer,claimRetryLimitTimer;
  let drawCount=0,canvasBounds,hudScale,layout,lastDragLeft,lastDragWidth;
  let frameTime,frameCy,frameRadius,frameRotation,frameDrop,frameProgress,frameDark,frameOpacity;
  let lastTitleOpacity,lastButtonOpacity,lastHudOpacity,lastFooterOpacity,lastInfo,lastTrackOpacity,lastRightOpacity;
  let lastPercent,lastLeftLabel,lastRightLabel,lastLabelY;
  const guard=callback=>(...args)=>{if(!done){try{callback(...args);}catch(error){fail(error);}}};
  const controller={get mesh(){return mesh;},get root(){return root;},start:guard(start),dispose:()=>finish('dispose'),snapshot,seek:config.manual?guard(t=>{if(!root)return;time=t;render();}):undefined};
  global.DeepSeekWake.active=controller;
  function snapshot(){
    return {
      ...(frameTime===undefined?{}:{time:frameTime,cy:frameCy,radius:frameRadius,rotation:frameRotation,drop:frameDrop,progress:frameProgress,node:0,meshId:mesh.id,vertexCount:mesh.vertices.length,edgeCount:mesh.edges.length,dark:frameDark,opacity:frameOpacity,reduced,infoHoldSeconds:config.infoHoldSeconds,exitStart}),
      state,exitReason,done,drawCount,visible,userName,tip:activeTip,frameDurations:[...frameDurations],layout:{...layout},audio:audio?.snapshot()
    };
  }
  function initialize(){
    assets=config.loadAssets?config.loadAssets():global.DeepSeekWakeAssets;
    activeTip=pickTip(config.tip);
    root=document.createElement('div');root.id='deepseek-wake';root.tabIndex=-1;root.style.visibility='hidden';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',config.brandCN+' · 启动动画');
    root.innerHTML=`
    <canvas aria-hidden="true"></canvas>
    <div class="wake-stage"><div class="wake-scene">
      <div class="wake-title"><h1></h1><img class="wake-title-art" alt=""><div class="wake-english"></div></div>
      <div class="wake-start-group"><button class="wake-start" type="button"></button><div class="wake-user"><span class="wake-user-tag">用户</span><span class="wake-user-name"></span></div></div>
      <div class="wake-node-panel"></div>
      <svg class="wake-progress-track" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true">
        <path class="wake-progress-line"/>
      </svg>
      <div class="wake-node"><small>终端</small><div class="wake-node-name">DSH</div><div class="wake-node-number"><sup>#</sup>0</div></div>
      <div class="wake-info"><img class="wake-info-logo" alt=""><div class="wake-info-wordmark"></div></div>
    </div></div>
    <svg class="wake-progress" viewBox="0 0 1920 960" aria-label="连接进度">
      <text class="wake-percent-right"></text><text class="wake-percent-center"></text>
    </svg>
    <div class="wake-connection"></div>
    <div class="wake-footer"><img class="wake-footer-brand" alt="DeepSeek"><span class="wake-copyright">©DEEPSEEK. All rights reserved</span><span class="wake-footer-version"></span></div>
    <div class="wake-info-caption"><p class="wake-tip"></p><small>©DEEPSEEK. All rights reserved</small></div>
    <div class="wake-skip">ESC / 跳过</div>`;

    const $=s=>root.querySelector(s);
    stage=$('.wake-stage');canvas=$('canvas');title=$('.wake-title');startButton=$('.wake-start');startGroup=$('.wake-start-group');
    node=$('.wake-node');nodePanel=$('.wake-node-panel');connection=$('.wake-connection');footer=$('.wake-footer');infoCard=$('.wake-info');skip=$('.wake-skip');
    progressSvg=$('.wake-progress');progressTrack=$('.wake-progress-track');progressLine=$('.wake-progress-line');
    percentLeft=$('.wake-percent-center');percentRight=$('.wake-percent-right');infoCaption=$('.wake-info-caption');
    header=document.createElement('div');header.className='wake-header';header.setAttribute('aria-hidden','true');root.append(header);
    const titlebar=document.createElement('div');titlebar.className='wake-titlebar';titlebar.setAttribute('aria-hidden','true');titlebar.innerHTML='<div class="wake-drag-area"></div>';root.append(titlebar);
    $('h1').textContent=config.brandCN;
    const titleArt=$('.wake-title-art'),customTitle=config.brandCN!=='深度求索';
    if(customTitle)title.classList.add('custom');else titleArt.src=assets.title;
    root.style.setProperty('--title-size',Math.min(136,1600/Array.from(config.brandCN).length)+'px');
    root.style.setProperty('--track-y',TRACK_Y+'px');
    $('.wake-english').textContent=config.brandEN;startButton.textContent=config.startText;
    if(userName){$('.wake-user-name').textContent=userName;}else{$('.wake-user').hidden=true;}
    $('.wake-tip').textContent=activeTip;
    $('.wake-footer-brand').src=assets.logo;$('.wake-info-logo').src=assets.badge;$('.wake-info-wordmark').textContent=config.brandEN;$('.wake-footer-version').textContent='Ver.'+assets.version;
    connection.textContent='正在尝试与 DeepSeek Harness™ 取得连接';
    ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('DeepSeek Wake: Canvas 2D unavailable');
    mesh=makeMesh(); // The same object is retained by every IDLE / DROP / CONNECTING frame.
    projected=new Float32Array(mesh.vertices.length*3);
    lightGlow=makeGlow(ctx,'#74808b38');darkGlow=makeGlow(ctx,'#9daeba65');
    particles=makeParticles();grainPattern=makeGrainPattern(ctx);audio=global.DeepSeekWakeAudio.create(config);
    reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    rate=reduced?4:1;exitStart=6.95+config.infoHoldSeconds*rate;
    document.body.append(root);
    removal=new MutationObserver(guard(()=>{if(!root.isConnected)finish('removed');}));
    removal.observe(document.body,{childList:true});
    removal.observe(document.documentElement,{childList:true});
    window.addEventListener('keydown',onKey,true);document.addEventListener('focusin',onFocus,true);
    window.addEventListener('resize',onResize);
    resizeObserver=new ResizeObserver(onResize);resizeObserver.observe(root,{box:'device-pixel-content-box'});
    global.navigator.windowControlsOverlay?.addEventListener('geometrychange',onResize);
    startButton.addEventListener('click',onStartClick);root.addEventListener('click',onRootClick);
    resize();

    let titleDecoded=customTitle;
    const titleReady=customTitle?undefined:titleArt.decode().then(()=>{
      titleDecoded=true;if(!done)title.classList.remove('custom');
    });
    const backdrop=assets.decoded.badgeBackdrop.then(ok=>{backdropReady=ok;});
    const transition=assets.decoded.transition.then(ok=>{transitionReady=ok;});
    const settle=guard(()=>{
      if(assetsReady)return;
      clearTimeout(assetTimer);
      if(!titleDecoded)title.classList.add('custom');
      assetsReady=true;reveal();
    });
    Promise.allSettled([assets.ready,titleReady,backdrop,transition]).then(settle);
    assetTimer=setTimeout(settle,1500);
  }
  function finish(reason){
    if(done)return;
    done=true;visible=false;state='DONE';exitReason=reason;
    if(global.DeepSeekWake.active===controller)global.DeepSeekWake.active=null;
    const cleanups=[
      ()=>cancelAnimationFrame(raf),()=>cancelAnimationFrame(confirmFrame),
      ()=>clearTimeout(leaseTimer),()=>clearTimeout(assetTimer),()=>abort.abort(),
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
      ()=>root?.remove(),()=>audio?.dispose(reason),
      ()=>{if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});},
      ()=>config.onDone?.(reason)
    ];
    for(const cleanup of cleanups){try{cleanup();}catch(error){console.warn('DeepSeek Wake: cleanup failed',error);}}
  }
  function fail(error){console.error('DeepSeek Wake: exiting after error',error);finish('error');}
  function start(){
    if(time>=0||done||!visible||!ready)return;
    audio.resume();
    time=0;last=performance.now();startButton.disabled=true;root.focus({preventScroll:true});
    render();
  }
  function key(event){
    // Own only plain overlay controls; preserve host / browser / OS shortcuts.
    if(!visible||!ready||event.ctrlKey||event.metaKey||event.altKey||!['Enter','Escape','Tab'].includes(event.key))return;
    event.stopImmediatePropagation();event.preventDefault();
    if(event.key==='Escape')finish('escape');
    else if(event.key==='Enter')start();
    else if(event.key==='Tab') (time<0?startButton:root).focus({preventScroll:true});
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
    last=performance.now();root.style.visibility='visible';render();
    if(done)return;
    audio.setVisible(true);if(!config.manual)raf=requestAnimationFrame(onTick);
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
    visible=document.visibilityState==='visible';cancelAnimationFrame(raf);
    if(!visible){
      if(claimStarted&&!confirmed){finish('hidden');return;}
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
    const nativeTitlebarHeight=area?.height||parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dsh-windows-titlebar-height'))||40;
    const titlebarHeight=Math.min(nativeTitlebarHeight,height-1),contentHeight=height-titlebarHeight;
    const dragLeft=area?Math.min(viewWidth,area.x):0;
    const dragWidth=area?Math.min(viewWidth-dragLeft,area.width):Math.max(0,viewWidth-160);
    if(dragLeft!==lastDragLeft){root.style.setProperty('--drag-left',dragLeft+'px');lastDragLeft=dragLeft;}
    if(dragWidth!==lastDragWidth){root.style.setProperty('--drag-width',dragWidth+'px');lastDragWidth=dragWidth;}
    const viewportChanged=!layout||viewWidth!==layout.width||viewHeight!==layout.height;
    const layoutChanged=viewportChanged||titlebarHeight!==layout.titlebarHeight;
    if(layoutChanged){
      const headerBand=contentHeight*(102/920),headerHeight=titlebarHeight+headerBand;
      const footerHeight=Math.min(Math.max(82,height*142/960),160,contentHeight*.24);
      const visualHeight=height-headerHeight-footerHeight;
      // In the reference, rows 142–817 form the central, unobscured scene.
      const scale=Math.min(width/1920,visualHeight/676);
      const sceneTop=headerHeight+(visualHeight-960*scale)/2,sceneLeft=(width-1920*scale)/2;
      const safeX=Math.min(40,Math.max(12,viewWidth*.02),viewWidth*.05);
      hudScale=Math.min(1,width/300,visualHeight/400);
      const progressY=sceneTop+TRACK_Y*scale;
      root.style.setProperty('--track-width',width/scale+'px');
      layout={width:viewWidth,height:viewHeight,sceneScale:scale,safeX,centerX:viewWidth/2,progressY,titlebarHeight,footerHeight};
      root.style.setProperty('--safe-x',safeX+'px');root.style.setProperty('--scene-scale',scale);
      root.style.setProperty('--hud-scale',hudScale);
      root.style.setProperty('--footer-scale',Math.min(1,width/240,footerHeight/82));
      root.style.setProperty('--footer-height',footerHeight+'px');root.style.setProperty('--titlebar-height',titlebarHeight+'px');
      root.style.setProperty('--header-height',headerHeight+'px');root.style.setProperty('--header-band',headerBand+'px');
      if(viewportChanged)progressSvg.setAttribute('viewBox','0 0 '+width+' '+height);
      stage.style.transform='translateY('+((headerHeight-footerHeight)/2)+'px) scale('+scale+')';
      canvasBounds={left:-sceneLeft/scale,top:-sceneTop/scale,width:width/scale,height:height/scale};
    }
    const nextW=Math.max(1,Math.round(viewWidth*dpr)),nextH=Math.max(1,Math.round(viewHeight*dpr));
    const widthChanged=nextW!==canvas.width,heightChanged=nextH!==canvas.height;
    if(widthChanged)canvas.width=nextW;
    if(heightChanged)canvas.height=nextH;
    if((layoutChanged||widthChanged||heightChanged)&&ready&&visible)render();
  }
  function tick(){
    if(done||!visible)return;
    // RAF's frame timestamp may precede the click that reset last in this frame.
    const now=performance.now();
    const dt=(now-last)/1000;last=now;
    if(time>=0)time+=dt*rate;else idleTime+=dt;
    render();
    if(!done)raf=requestAnimationFrame(onTick);
  }
  function render(){
    const begin=sampleFrames?performance.now():0,t=time<0?0:time;
    const drop=curve(t,DROP_KEYS);
    const cy=lerp(-290,480,drop),radius=curve(t,RADIUS_KEYS);
    const rotation=.27+(reduced?0:idleTime*.04+t*.18+drop*.45);
    const dark=smooth((t-.39)/.22),buttonOpacity=time<0?1:1-smooth(t/.33),titleOpacity=1-smooth((t-.40)/.25);
    const hud=smooth((t-.62)/.28),progress=100*clamp((t-1.43)/4.4);
    const connectionOpacity=1-smooth((t-6.43)/.22),info=smooth((t-6.67)/.28),opacity=1-smooth((t-exitStart)/.4);
    state=time<0?'IDLE':t<.43?'CLICK_FEEDBACK':t<1.43?'TRANSITION_DROP':t<6.43?'CONNECTING':t<6.67?'COMPLETE_OUT':t<exitStart?'INFO_CARD':'EXITING';
    if(opacity!==frameOpacity)root.style.opacity=opacity;
    const sceneTitleOpacity=titleOpacity*connectionOpacity,hudOpacity=hud*connectionOpacity,footerOpacity=(1-info)*connectionOpacity;
    if(sceneTitleOpacity!==lastTitleOpacity){title.style.opacity=sceneTitleOpacity;lastTitleOpacity=sceneTitleOpacity;}
    if(buttonOpacity!==lastButtonOpacity){startGroup.style.opacity=buttonOpacity;lastButtonOpacity=buttonOpacity;}
    if(frameTime===undefined||(time<0)!==(frameTime<0))startGroup.style.pointerEvents=time<0?'auto':'none';
    if(hudOpacity!==lastHudOpacity){node.style.opacity=hudOpacity;nodePanel.style.opacity=hudOpacity;connection.style.opacity=hudOpacity;lastHudOpacity=hudOpacity;}
    if(footerOpacity!==lastFooterOpacity){footer.style.opacity=footerOpacity;skip.style.opacity=footerOpacity;lastFooterOpacity=footerOpacity;}
    if(info!==lastInfo){infoCard.style.opacity=info;infoCaption.style.opacity=info;header.style.opacity=1-info;lastInfo=info;}
    const {width:vw,centerX,progressY}=layout;
    const end=centerX*progress/100,trackOpacity=smooth((t-1.43)/.14)*connectionOpacity;
    if(trackOpacity!==lastTrackOpacity){progressSvg.style.opacity=trackOpacity;progressTrack.style.opacity=trackOpacity;lastTrackOpacity=trackOpacity;}
    if(progress!==frameProgress){
      // The track spans the viewport but shares the panel's stacking context.
      const half=progress/2;
      progressLine.setAttribute('d',progress===100?'M0 .5H100':'M0 .5H'+half+'M100 .5H'+(100-half));
    }
    const inset=Math.min(centerX,27*hudScale);
    const leftLabel=Math.max(inset,end),rightLabel=vw-leftLabel;
    // Small scenes have insufficient space between #0 and the line for a HUD-sized label.
    const labelY=progressY+(layout.sceneScale < .75*hudScale ? 18 : -8)*hudScale;
    if(leftLabel!==lastLeftLabel){percentLeft.setAttribute('x',leftLabel);lastLeftLabel=leftLabel;}
    if(rightLabel!==lastRightLabel){percentRight.setAttribute('x',rightLabel);lastRightLabel=rightLabel;}
    if(labelY!==lastLabelY){percentLeft.setAttribute('y',labelY);percentRight.setAttribute('y',labelY);lastLabelY=labelY;}
    const percent=Math.floor(progress);
    if(percent!==lastPercent){percentLeft.textContent=percentRight.textContent=percent+'%';lastPercent=percent;}
    const rightOpacity=smooth(((rightLabel-leftLabel)/hudScale-42)/14);
    if(rightOpacity!==lastRightOpacity){percentRight.style.opacity=rightOpacity;lastRightOpacity=rightOpacity;}
    if(dark!==frameDark)root.style.setProperty('--wake-header-fill','linear-gradient(to bottom,rgba(7,5,9,'+lerp(.75,.86,dark)+') 55%,rgba(7,5,9,'+lerp(.54,.86,dark)+') calc(100% - 3px),rgba(7,5,9,'+lerp(.08,.86,dark)+') 100%)');
    if(frameDark===undefined||(dark>.5)!==(frameDark>.5))root.style.setProperty('--wake-footer-fill',dark>.5?'#080609':'linear-gradient(#605e61,#414044 40%)');
    frameTime=time;frameCy=cy;frameRadius=radius;frameRotation=rotation;frameDrop=drop;frameProgress=progress;frameDark=dark;frameOpacity=opacity;
    const {left,top,width,height}=canvasBounds,scaleX=canvas.width/width,scaleY=canvas.height/height;
    ctx.setTransform(scaleX,0,0,scaleY,-left*scaleX,-top*scaleY);
    ctx.clearRect(left,top,width,height);
    ctx.save();ctx.beginPath();ctx.rect(left,top,width,height);ctx.clip();
    const channel=Math.round(lerp(238,24,dark));ctx.fillStyle=`rgb(${channel},${channel-2},${channel+1})`;ctx.fillRect(left,top,width,height);
    if(connectionOpacity>0)drawConnection(t,drop,cy,radius,rotation,dark,connectionOpacity);
    ctx.globalAlpha=1;
    if(connectionOpacity<1){ctx.fillStyle=`rgba(0,0,0,${1-connectionOpacity})`;ctx.fillRect(left,top,width,height);}
    if(info>0){
      ctx.globalAlpha=info;
      const cover=Math.max(width/1920,height/960);
      if(transitionReady)ctx.drawImage(assets.images.transition,left+(width-1920*cover)/2,top+(height-960*cover)/2,1920*cover,960*cover);
      else{ctx.fillStyle='#59635e';ctx.fillRect(left,top,width,height);}
      ctx.fillStyle='#171e1d55';ctx.beginPath();ctx.moveTo(664,400);ctx.lineTo(906,330);ctx.lineTo(906,470);ctx.lineTo(664,470);ctx.fill();
      ctx.strokeStyle='#f8f6ec99';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(94,454);ctx.lineTo(1390,454);ctx.moveTo(1332,220);ctx.lineTo(1332,715);ctx.moveTo(200,576);ctx.lineTo(760,576);ctx.moveTo(1130,225);ctx.lineTo(1600,225);ctx.stroke();
      ctx.fillStyle='#fffde9';for(let y=350;y<610;y+=50)for(let x=1060;x<1350;x+=54){const s=(x+y)%4===0?6:2.5;ctx.fillRect(x,y,s,s);}
      ctx.globalAlpha=1;
    }
    ctx.restore();
    drawCount++;
    if(sampleFrames){frameDurations.push(performance.now()-begin);if(frameDurations.length>600)frameDurations.shift();}
    if(t>=exitStart+.2)audio.fadeOut(Math.max(0,exitStart+.4-t));
    if(t>=exitStart+.4)finish('complete');
  }
  function drawConnection(t,drop,cy,radius,rotation,dark,connectionOpacity){
    const {left,top,width,height}=canvasBounds;
    ctx.globalAlpha=connectionOpacity;
    ctx.fillStyle=dark>.5?darkGlow:lightGlow;ctx.fillRect(left,top,width,height);
    if(backdropReady){ctx.save();ctx.globalAlpha=lerp(.82,.11,dark)*connectionOpacity;ctx.drawImage(assets.images.badgeBackdrop,lerp(732.5,750,dark),lerp(137,158,dark),lerp(455,420,dark),lerp(398.67,368,dark));ctx.restore();}
    ctx.save();ctx.globalAlpha=.09;ctx.fillStyle=grainPattern;ctx.fillRect(left,top,width,height);ctx.restore();
    ctx.save();
    // Compose the original Y, X, Z rotations into one matrix per frame.
    const phase=idleTime+t,rx=.22+drop*.36+(reduced?0:Math.sin(phase*.1)*.05),ry=rotation,rz=-.13+drop*.12;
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
    const widthFactor=lerp(1.35,1,drop);
    for(let edge=0;edge<edges.length;edge++){
      const pair=edges[edge],p=pair[0]*3,q=pair[1]*3,variation=.78+((edge*37)%23)/100;
      const depth=(projected[p+2]+projected[q+2])/2;
      ctx.strokeStyle=`rgba(255,223,37,${clamp(lerp(.14,1,(depth+1)/2)*variation)})`;ctx.lineWidth=lerp(1.1,3.7,(depth+1)/2)*variation*widthFactor;
      ctx.beginPath();ctx.moveTo(projected[p],projected[p+1]);ctx.lineTo(projected[q],projected[q+1]);ctx.stroke();
    }
    for(let j=0;j<projected.length;j+=9){if(projected[j+2]>.08){ctx.fillStyle='#f2d439';ctx.beginPath();ctx.arc(projected[j],projected[j+1],3.5,0,Math.PI*2);ctx.fill();}}
    ctx.restore();
    const motion=reduced?0:phase;
    const surge=Math.max(0,t-.4),ramp=surge<.3?(surge*surge)/.6:surge-.15;
    const particlePhase=reduced?0:phase+.22*ramp;
    const stretch=1.1+dark*.22;
    for(let i=0;i<particles.length;i++){
      const p=particles[i],span=800;
      const life=((p.y0+particlePhase*p.vy/span)%1+1)%1;
      const fade=smooth(life/.10)*smooth((1-life)/.14);
      if(fade<=.01)continue;
      const twinkle=.82+.18*Math.sin(motion*3.5+p.phase);
      const fan=(p.bx-960)*.42*life;
      const px=p.bx+fan+Math.sin(motion*p.freq+p.phase)*p.sway;
      const py=870-life*span;
      const a=p.alpha*fade*twinkle*lerp(p.hero?.96:.42,1,dark);
      ctx.save();
      ctx.translate(px,py);
      ctx.rotate(p.hero?p.rot+motion*p.spin:Math.atan2(fan,span));
      ctx.fillStyle=p.warm&&dark>.35?`rgba(255,248,214,${a})`:`rgba(255,255,255,${a})`;
      if(p.hero){
        ctx.beginPath();
        ctx.moveTo(-p.rx,0);ctx.lineTo(0,-p.ry*stretch);ctx.lineTo(p.rx*1.05,.15*p.ry);ctx.lineTo(-.15*p.rx,p.ry*stretch);
        ctx.closePath();ctx.fill();
      }else{
        ctx.beginPath();ctx.ellipse(0,0,p.rx,p.ry*stretch,0,0,Math.PI*2);ctx.fill();
      }
      ctx.restore();
    }
  }
  const onKey=guard(key),onFocus=guard(focus),onResize=guard(resize),onVisibility=guard(visibility),onTick=guard(tick);
  const onStartClick=guard(event=>{event.stopImmediatePropagation();start();});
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
