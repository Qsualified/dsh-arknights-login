(function(global){
'use strict';
const clamp = x => Math.max(0, Math.min(1,x));
const smooth = x => { x=clamp(x); return x*x*(3-2*x); };
const lerp = (a,b,u) => a+(b-a)*u;
function curve(t,points){
  for(let i=1;i<points.length;i++) if(t<points[i][0]){
    const [a,x]=points[i-1], [b,y]=points[i];
    if(x===y)return x;
    const slope=j=>{
      if(j===0||j===points.length-1)return 0;
      const left=(points[j][1]-points[j-1][1])/(points[j][0]-points[j-1][0]);
      const right=(points[j+1][1]-points[j][1])/(points[j+1][0]-points[j][0]);
      return left*right>0?2*left*right/(left+right):0;
    };
    const u=clamp((t-a)/(b-a)),u2=u*u,u3=u2*u;
    return (2*u3-3*u2+1)*x+(u3-2*u2+u)*(b-a)*slope(i-1)+(-2*u3+3*u2)*y+(u3-u2)*(b-a)*slope(i);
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
function makeMaterial(){
  const scene=document.createElement('canvas');scene.width=1920;scene.height=960;
  const c=scene.getContext('2d');
  c.fillStyle='#59635e';c.fillRect(0,0,1920,960);
  c.save();c.filter='blur(17px)';
  c.fillStyle='#333d39';c.fillRect(70,40,340,740);c.fillStyle='#b2b7a6';c.fillRect(425,55,780,350);
  c.fillStyle='#7c8580';c.fillRect(1240,20,590,540);
  c.strokeStyle='#25302e';c.lineWidth=31;
  for(let y=180;y<790;y+=58){c.beginPath();c.moveTo(80,y+70);c.lineTo(410,y-95);c.stroke();}
  c.strokeStyle='#b5b5a4';c.lineWidth=11;c.beginPath();c.moveTo(1400,10);c.lineTo(1400,585);c.moveTo(1710,20);c.lineTo(1710,590);c.stroke();
  c.fillStyle='#384744';c.fillRect(280,405,1170,94);c.fillStyle='#262f31';c.fillRect(100,705,1650,255);
  c.strokeStyle='#3e332a';c.lineWidth=81;c.beginPath();c.moveTo(170,1030);c.lineTo(170,731);c.quadraticCurveTo(170,674,270,674);c.lineTo(1500,674);c.quadraticCurveTo(1660,674,1660,840);c.lineTo(1660,1020);c.stroke();
  c.strokeStyle='#aa773f';c.lineWidth=44;c.stroke();
  c.strokeStyle='#b0a084';c.lineWidth=10;c.beginPath();c.moveTo(170,720);c.lineTo(1460,720);c.stroke();
  c.restore();
  c.save();c.globalCompositeOperation='screen';
  for(const [x,y,rx,ry,color,alpha]of [[590,190,520,160,'#fffdf2',.95],[1710,210,280,355,'#fff2d5',1],[1390,90,180,390,'#f1d495',.6],[470,390,390,160,'#d2f0e9',.85],[1100,65,360,140,'#f9f1d8',.65],[1430,758,115,82,'#d6ebe4',.85]]){
    c.save();c.translate(x,y);c.scale(rx,ry);c.globalAlpha=alpha;
    const light=c.createRadialGradient(0,0,0,0,0,1);light.addColorStop(0,color);light.addColorStop(.3,color+'b8');light.addColorStop(1,color+'00');c.fillStyle=light;c.fillRect(-1,-1,2,2);c.restore();
  }
  c.filter='blur(22px)';c.fillStyle='#fffced';c.globalAlpha=.67;c.fillRect(450,92,630,35);c.fillRect(1730,85,56,330);c.restore();
  c.save();c.globalCompositeOperation='screen';c.filter='blur(8px)';c.globalAlpha=.6;c.fillStyle='#fff4d4';c.beginPath();c.moveTo(230,100);c.lineTo(600,44);c.lineTo(970,147);c.lineTo(720,183);c.lineTo(490,121);c.fill();
  c.globalAlpha=.48;c.fillStyle='#fff9e6';c.beginPath();c.moveTo(460,240);c.lineTo(1030,177);c.lineTo(1230,252);c.lineTo(985,279);c.lineTo(652,294);c.fill();
  c.filter='blur(3px)';c.globalAlpha=.5;c.fillStyle='#fffdf0';c.beginPath();c.moveTo(367,89);c.lineTo(632,74);c.lineTo(855,126);c.lineTo(667,136);c.fill();c.restore();
  c.save();c.filter='blur(12px)';c.strokeStyle='#1b272b99';c.lineWidth=18;for(let i=0;i<8;i++){c.beginPath();c.moveTo(92,190+i*49);c.lineTo(328,117+i*51);c.stroke();}c.restore();
  c.save();c.filter='blur(24px)';c.fillStyle='#1724256b';c.beginPath();c.moveTo(430,455);c.lineTo(1120,330);c.lineTo(1500,516);c.lineTo(940,629);c.fill();c.restore();
  const vignette=c.createRadialGradient(970,300,180,970,420,1120);vignette.addColorStop(0,'#0000');vignette.addColorStop(.65,'#070d1020');vignette.addColorStop(1,'#000b');c.fillStyle=vignette;c.fillRect(0,0,1920,960);
  const grain=document.createElement('canvas');grain.width=128;grain.height=128;const g=grain.getContext('2d'),pixels=g.createImageData(128,128);let seed=20261021;
  for(let i=0;i<pixels.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const value=seed>>>24;pixels.data[i]=value;pixels.data[i+1]=value;pixels.data[i+2]=value;pixels.data[i+3]=95;}
  g.putImageData(pixels,0,0);c.globalAlpha=.18;c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,1920,960);
  return {scene,grain};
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
  const config={brandCN:'深度求索',brandEN:'DEEPSEEK',startText:'开始唤醒',userName:'',infoHoldSeconds:2.4,...global.DeepSeekWakeAudio.defaults,...options};
  if(typeof config.infoHoldSeconds!=='number'||!Number.isFinite(config.infoHoldSeconds)||config.infoHoldSeconds<0)throw new TypeError('DeepSeek Wake: infoHoldSeconds must be a finite nonnegative number');
  global.DeepSeekWakeAudio.settings(config);
  const storageKey='deepseek-wake:'+config.runId;
  if(config.runId){
    try{if(sessionStorage.getItem(storageKey))return null;}
    catch(error){console.debug('DeepSeek Wake: session read unavailable',error);}
  }
  const userName=typeof config.userName==='string'?config.userName.trim():'';
  const abort=new AbortController();
  let assets,activeTip,root,$,stage,canvas,header,ctx,mesh,particles,material,audio,previousFocus,removal,resizeObserver;
  let time=-1,idleTime=0,last=0,raf=0,confirmFrame=0,done=false,visible=false,state='WAIT_VISIBLE',exitReason=null;
  let leaseTimer,leaseFailures=0,assetTimer,assetsReady=false,ready=false,backdropReady=false;
  let claimStarted=false,claimToken,claimDeadline,confirmed=false,reduced,rate,exitStart;
  let snapshot={},drawCount=0,frameDurations=[],canvasBounds,hudScale,layout;
  const guard=callback=>(...args)=>{if(!done){try{callback(...args);}catch(error){fail(error);}}};
  const controller={get mesh(){return mesh;},get root(){return root;},start:guard(start),dispose:()=>finish('dispose'),snapshot:()=>({...snapshot,state,exitReason,done,drawCount,visible,userName,tip:activeTip,frameDurations:[...frameDurations],layout:{...layout},audio:audio?.snapshot()}),seek:config.manual?guard(t=>{if(!root)return;time=t;render();}):undefined};
  global.DeepSeekWake.active=controller;
  function initialize(){
    assets=config.loadAssets?config.loadAssets():global.DeepSeekWakeAssets;
    // Observe the generated loader immediately, including when later initialization throws.
    const embeddedReady=Promise.allSettled([assets.ready,assets.face.loaded]);
    assets.face.display='swap'; // Use the CSS fallback stack while the font is unavailable.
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

    $=s=>root.querySelector(s);stage=$('.wake-stage');canvas=$('canvas');
    header=document.createElement('div');header.className='wake-header';header.setAttribute('aria-hidden','true');root.append(header);
    const titlebar=document.createElement('div');titlebar.className='wake-titlebar';titlebar.setAttribute('aria-hidden','true');titlebar.innerHTML='<div class="wake-drag-area"></div>';root.append(titlebar);
    $('h1').textContent=config.brandCN;
    const title=$('.wake-title'),titleArt=$('.wake-title-art'),customTitle=config.brandCN!=='深度求索';
    if(customTitle)title.classList.add('custom');else titleArt.src=assets.title;
    root.style.setProperty('--title-size',Math.min(136,1600/Array.from(config.brandCN).length)+'px');
    $('.wake-english').textContent=config.brandEN;$('.wake-start').textContent=config.startText;
    if(userName){$('.wake-user-name').textContent=userName;}else{$('.wake-user').hidden=true;}
    $('.wake-tip').textContent=activeTip;
    $('.wake-footer-brand').src=assets.logo;$('.wake-info-logo').src=assets.badge;$('.wake-info-wordmark').textContent=config.brandEN;$('.wake-footer-version').textContent='Ver.'+assets.version;
    $('.wake-connection').textContent='正在尝试与 DeepSeek Harness™ 取得连接';
    ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('DeepSeek Wake: Canvas 2D unavailable');
    mesh=makeMesh(); // The same object is retained by every IDLE / DROP / CONNECTING frame.
    particles=makeParticles();material=makeMaterial();audio=global.DeepSeekWakeAudio.create(config);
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
    $('.wake-start').addEventListener('click',onStartClick);root.addEventListener('click',onRootClick);
    resize();

    let titleDecoded=customTitle;
    const titleReady=customTitle?undefined:titleArt.decode().then(()=>{
      titleDecoded=true;if(!done)title.classList.remove('custom');
    });
    const backdrop=assets.images.badgeBackdrop.decode().then(()=>{backdropReady=true;});
    const settle=guard(()=>{
      if(assetsReady)return;
      clearTimeout(assetTimer);
      if(!titleDecoded)title.classList.add('custom');
      assetsReady=true;reveal();
    });
    Promise.allSettled([embeddedReady,titleReady,backdrop]).then(settle);
    assetTimer=setTimeout(settle,1500);
  }
  function finish(reason){
    if(done)return;
    done=true;visible=false;state='DONE';exitReason=reason;
    if(global.DeepSeekWake.active===controller)global.DeepSeekWake.active=null;
    const cleanups=[
      ()=>cancelAnimationFrame(raf),()=>cancelAnimationFrame(confirmFrame),
      ()=>clearTimeout(leaseTimer),()=>clearTimeout(assetTimer),()=>abort.abort(),
      releaseClaim,()=>removal?.disconnect(),()=>resizeObserver?.disconnect(),
      ()=>window.removeEventListener('keydown',onKey,true),
      ()=>document.removeEventListener('visibilitychange',onVisibility),
      ()=>document.removeEventListener('focusin',onFocus,true),
      ()=>window.removeEventListener('resize',onResize),
      ()=>window.removeEventListener('pagehide',pagehide),
      ()=>global.navigator.windowControlsOverlay?.removeEventListener('geometrychange',onResize),
      ()=>root?.removeEventListener('click',onRootClick),
      ()=>$?.('.wake-start')?.removeEventListener('click',onStartClick),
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
    time=0;last=performance.now();$('.wake-start').disabled=true;root.focus({preventScroll:true});
    render();
  }
  function key(event){
    // Own only plain overlay controls; preserve host / browser / OS shortcuts.
    if(!visible||!ready||event.ctrlKey||event.metaKey||event.altKey||!['Enter','Escape','Tab'].includes(event.key))return;
    event.stopImmediatePropagation();event.preventDefault();
    if(event.key==='Escape')finish('escape');
    else if(event.key==='Enter')start();
    else if(event.key==='Tab') (time<0?$('.wake-start'):root).focus({preventScroll:true});
  }
  function focus(event){if(visible&&ready&&!root.contains(event.target)) (time<0?$('.wake-start'):root).focus({preventScroll:true});}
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
    // The host issues the token after this point. Do not paint with a potentially expired claim after a renderer stall.
    claimDeadline=performance.now()+config.claimTtlMs;
    // Do not abort this on pagehide: a late token can still be released. The lease covers a lost response.
    const response=await fetch(config.hostBase+'/claim',{method:'POST',signal:AbortSignal.timeout(2000)});
    if(response.status===409){finish('already-shown');return;}
    if(response.status!==200)throw new Error('Host claim HTTP '+response.status);
    const {token}=await response.json();
    if(typeof token!=='string'||!token)throw new Error('Host claim returned no token');
    claimToken=token;
    if(done){releaseClaim();return;}
    if(document.visibilityState!=='visible'){finish('hidden');return;}
    if(performance.now()>=claimDeadline){finish('claim-lost');return;}
    initialize();
    leaseTimer=setTimeout(pollLease,1000);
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
    if(config.hostBase&&!claimStarted){claimStarted=true;acquireClaim().catch(failIfActive);return;}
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
    const headerBand=contentHeight*(102/920),headerHeight=titlebarHeight+headerBand;
    const footerHeight=Math.min(Math.max(82,height*142/960),160,contentHeight*.24);
    const visualHeight=height-headerHeight-footerHeight;
    // In the reference, rows 142–817 form the central, unobscured scene.
    const scale=Math.min(width/1920,visualHeight/676);
    const sceneTop=headerHeight+(visualHeight-960*scale)/2,sceneLeft=(width-1920*scale)/2;
    const safeX=Math.min(40,Math.max(12,viewWidth*.02),viewWidth*.05);
    hudScale=Math.min(1,width/300,visualHeight/400);
    // The four-pixel scan line is centered between reference rows 541 and 542.
    const trackY=541.5,progressY=sceneTop+trackY*scale;
    root.style.setProperty('--track-y',trackY+'px');
    root.style.setProperty('--track-width',width/scale+'px');
    layout={width:viewWidth,height:viewHeight,sceneScale:scale,safeX,centerX:viewWidth/2,progressY,titlebarHeight,footerHeight};
    root.style.setProperty('--safe-x',safeX+'px');root.style.setProperty('--scene-scale',scale);
    root.style.setProperty('--hud-scale',hudScale);
    root.style.setProperty('--footer-scale',Math.min(1,width/240,footerHeight/82));
    root.style.setProperty('--footer-height',footerHeight+'px');root.style.setProperty('--titlebar-height',titlebarHeight+'px');
    root.style.setProperty('--header-height',headerHeight+'px');root.style.setProperty('--header-band',headerBand+'px');
    const dragLeft=area?Math.min(viewWidth,area.x):0;
    const dragWidth=area?Math.min(viewWidth-dragLeft,area.width):Math.max(0,viewWidth-160);
    root.style.setProperty('--drag-left',dragLeft+'px');root.style.setProperty('--drag-width',dragWidth+'px');
    $('.wake-progress').setAttribute('viewBox','0 0 '+width+' '+height);
    stage.style.transform='translateY('+((headerHeight-footerHeight)/2)+'px) scale('+scale+')';
    canvasBounds={left:-sceneLeft/scale,top:-sceneTop/scale,width:width/scale,height:height/scale};
    canvas.width=Math.max(1,Math.round(viewWidth*dpr));canvas.height=Math.max(1,Math.round(viewHeight*dpr));
    if(ready&&visible)render();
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
    const begin=performance.now(),t=time<0?0:time;
    const drop=curve(t,[[0,0],[.43,0],[.63,.13],[.83,.45],[1.03,.76],[1.23,.96],[1.43,1]]);
    const cy=lerp(-290,480,drop),radius=curve(t,[[0,550],[.43,550],[.63,475],[.83,400],[1.03,295],[1.23,254],[1.43,252]]);
    const rotation=.27+(reduced?0:idleTime*.04+t*.18+drop*.45);
    const dark=smooth((t-.39)/.22),buttonOpacity=time<0?1:1-smooth(t/.33),titleOpacity=1-smooth((t-.40)/.25);
    const hud=smooth((t-.62)/.28),progress=100*clamp((t-1.43)/4.4);
    const connectionOpacity=1-smooth((t-6.43)/.22),info=smooth((t-6.67)/.28),opacity=1-smooth((t-exitStart)/.4);
    state=time<0?'IDLE':t<.43?'CLICK_FEEDBACK':t<1.43?'TRANSITION_DROP':t<6.43?'CONNECTING':t<6.67?'COMPLETE_OUT':t<exitStart?'INFO_CARD':'EXITING';
    snapshot={time,cy,radius,rotation,drop,progress,node:0,meshId:mesh.id,vertexCount:mesh.vertices.length,edgeCount:mesh.edges.length,dark,opacity,reduced,infoHoldSeconds:config.infoHoldSeconds,exitStart,userName,tip:activeTip};
    root.style.opacity=opacity;$('.wake-title').style.opacity=titleOpacity*connectionOpacity;
    $('.wake-start-group').style.opacity=buttonOpacity;$('.wake-start-group').style.pointerEvents=time<0?'auto':'none';
    $('.wake-node').style.opacity=hud*connectionOpacity;$('.wake-node-panel').style.opacity=hud*connectionOpacity;$('.wake-connection').style.opacity=hud*connectionOpacity;
    $('.wake-footer').style.opacity=(1-info)*connectionOpacity;$('.wake-info').style.opacity=info;$('.wake-skip').style.opacity=(1-info)*connectionOpacity;
    const {width:vw,centerX,progressY}=layout;
    const end=centerX*progress/100,trackOpacity=smooth((t-1.43)/.14)*connectionOpacity;
    $('.wake-progress').style.opacity=trackOpacity;$('.wake-progress-track').style.opacity=trackOpacity;
    // The track spans the viewport but shares the panel's stacking context.
    const half=progress/2;
    const track=progress===100?'M0 .5H100':'M0 .5H'+half+'M100 .5H'+(100-half);
    $('.wake-progress-line').setAttribute('d',track);
    const inset=Math.min(centerX,27*hudScale);
    const leftLabel=Math.max(inset,end),rightLabel=vw-leftLabel;
    // Small scenes have insufficient space between #0 and the line for a HUD-sized label.
    const labelY=progressY+(layout.sceneScale < .75*hudScale ? 18 : -8)*hudScale;
    for(const [selector,x]of [['.wake-percent-center',leftLabel],['.wake-percent-right',rightLabel]]){
      const text=$(selector);text.setAttribute('x',x);text.setAttribute('y',labelY);text.textContent=Math.floor(progress)+'%';
    }
    $('.wake-percent-right').style.opacity=smooth(((rightLabel-leftLabel)/hudScale-42)/14);
    root.style.setProperty('--wake-header-fill','linear-gradient(to bottom,rgba(7,5,9,'+lerp(.75,.86,dark)+') 55%,rgba(7,5,9,'+lerp(.54,.86,dark)+') calc(100% - 3px),rgba(7,5,9,'+lerp(.08,.86,dark)+') 100%)');
    root.style.setProperty('--wake-footer-fill',dark>.5?'#080609':'linear-gradient(#605e61,#414044 40%)');
    $('.wake-info-caption').style.opacity=info;
    header.style.opacity=1-info;
    const {left,top,width,height}=canvasBounds,scaleX=canvas.width/width,scaleY=canvas.height/height;
    ctx.setTransform(scaleX,0,0,scaleY,-left*scaleX,-top*scaleY);
    ctx.clearRect(left,top,width,height);
    ctx.save();ctx.beginPath();ctx.rect(left,top,width,height);ctx.clip();
    const channel=Math.round(lerp(238,24,dark));ctx.fillStyle=`rgb(${channel},${channel-2},${channel+1})`;ctx.fillRect(left,top,width,height);
    ctx.globalAlpha=connectionOpacity;
    const light=ctx.createRadialGradient(960,140,0,960,140,650);
    light.addColorStop(0,dark>.5?'#9daeba65':'#74808b38');light.addColorStop(1,'#00000000');ctx.fillStyle=light;ctx.fillRect(left,top,width,height);
    if(backdropReady){ctx.save();ctx.globalAlpha=lerp(.82,.11,dark)*connectionOpacity;ctx.drawImage(assets.images.badgeBackdrop,lerp(732.5,750,dark),lerp(137,158,dark),lerp(455,420,dark),lerp(398.67,368,dark));ctx.restore();}
    ctx.save();ctx.globalAlpha=.09;ctx.fillStyle=ctx.createPattern(material.grain,'repeat');ctx.fillRect(left,top,width,height);ctx.restore();
    ctx.save();
    // Project the persistent mesh. No topology replacement, second sphere or opacity switch.
    const ry=rotation,rx=.22+drop*.36+(reduced?0:Math.sin((idleTime+t)*.1)*.05),rz=-.13+drop*.12;
    const projected=mesh.vertices.map(([vx,vy,vz],i)=>{
      const phase=idleTime+t,wave=reduced?0:.008*Math.sin(phase*.72+i*1.73)+.005*Math.sin(phase*.39-i*.91);
      const x=vx*(1+wave),y=vy*(1-wave*.6),z=vz*(1+wave*.8);
      const a=x*Math.cos(ry)+z*Math.sin(ry),b=-x*Math.sin(ry)+z*Math.cos(ry);
      const c=y*Math.cos(rx)-b*Math.sin(rx),d=y*Math.sin(rx)+b*Math.cos(rx);
      return [960+(a*Math.cos(rz)-c*Math.sin(rz))*radius,cy+(a*Math.sin(rz)+c*Math.cos(rz))*radius,d];
    });
    for(let edge=0;edge<mesh.edges.length;edge++){
      const [a,b]=mesh.edges[edge],variation=.78+((edge*37)%23)/100;
      const p=projected[a],q=projected[b],depth=(p[2]+q[2])/2;
      ctx.strokeStyle=`rgba(255,223,37,${clamp(lerp(.14,1,(depth+1)/2)*variation)})`;ctx.lineWidth=lerp(1.1,3.7,(depth+1)/2)*variation*lerp(1.35,1,drop);
      ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.stroke();
    }
    for(let i=0;i<projected.length;i++){const [x,y,z]=projected[i];if(z>.08&&i%3===0){ctx.fillStyle='#f2d439';ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fill();}}
    ctx.restore();
    const motion=reduced?0:idleTime+t;
    const surge=Math.max(0,t-.4),ramp=surge<.3?(surge*surge)/.6:surge-.15;
    const particlePhase=reduced?0:idleTime+t+.22*ramp;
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
    ctx.globalAlpha=1;
    if(connectionOpacity<1){ctx.fillStyle=`rgba(0,0,0,${1-connectionOpacity})`;ctx.fillRect(left,top,width,height);}
    if(info>0){
      ctx.globalAlpha=info;
      const cover=Math.max(width/1920,height/960);
      ctx.drawImage(material.scene,left+(width-1920*cover)/2,top+(height-960*cover)/2,1920*cover,960*cover);
      ctx.fillStyle='#171e1d55';ctx.beginPath();ctx.moveTo(664,400);ctx.lineTo(906,330);ctx.lineTo(906,470);ctx.lineTo(664,470);ctx.fill();
      ctx.strokeStyle='#f8f6ec99';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(94,454);ctx.lineTo(1390,454);ctx.moveTo(1332,220);ctx.lineTo(1332,715);ctx.moveTo(200,576);ctx.lineTo(760,576);ctx.moveTo(1130,225);ctx.lineTo(1600,225);ctx.stroke();
      ctx.fillStyle='#fffde9';for(let y=350;y<610;y+=50)for(let x=1060;x<1350;x+=54){const s=(x+y)%4===0?6:2.5;ctx.fillRect(x,y,s,s);}
      ctx.globalAlpha=1;
    }
    ctx.restore();
    drawCount++;frameDurations.push(performance.now()-begin);if(frameDurations.length>600)frameDurations.shift();
    if(t>=exitStart+.2)audio.fadeOut(Math.max(0,exitStart+.4-t));
    if(t>=exitStart+.4)finish('complete');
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
