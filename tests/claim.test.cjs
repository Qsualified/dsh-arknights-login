'use strict';
const assert=require('node:assert/strict');
const {mkdtempSync,rmSync}=require('node:fs');
const {join}=require('node:path');
const test=require('node:test');
const {runInNewContext}=require('node:vm');

const TTL=5000,WAIT_LIMIT=TTL+1000;
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const noop=()=>{};
let fixtureId=0;

async function fixture(t){
  let now=0,nextTimer=0,inject;
  const timers=new Map(),routes=new Map(),requests=[];
  const mediaDir=mkdtempSync(join(__dirname,'.claim-'));
  t.after(()=>rmSync(mediaDir,{recursive:true,force:true}));
  t.mock.method(performance,'now',()=>now);
  // Each scenario gets a new Host process claim; its windows share that claim.
  const {apply}=await import('../plugin/index.js?claim-test='+ ++fixtureId);
  apply({
    logger:{warn:assert.fail},on:(event,listener)=>{
      assert.equal(event,'webserver/index-inject');inject=listener;
    },effect:register=>register(),webServer:{
      getOrigin:()=> 'http://localhost',
      register:({path,handler})=>{routes.set(path,handler);return ()=>routes.delete(path);}
    }
  },{mediaDir,userName:'Doctor',voiceEnabled:false,bgmEnabled:false});

  const claimPath=[...routes.keys()].find(path=>path.endsWith('/claim'));
  const rows=()=>{const table=[];inject(table);return table;};
  async function advance(ms){
    const until=now+ms;
    await flush();
    for(let callbacks=0;;callbacks++){
      const next=[...timers].filter(([,timer])=>timer.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];
      if(!next)break;
      assert.ok(callbacks<1000,'Too many timers fired without reaching the requested time');
      const [id,{at,callback}]=next;
      timers.delete(id);now=at;callback();await flush();
    }
    now=until;await flush();
  }
  function request(name,path,options={}){
    const method=options.method??'GET';
    const headers=Object.fromEntries(new Headers(options.headers));
    const entry={name,path,method,at:now,keepalive:options.keepalive,requestHeaders:headers};
    const handler=routes.get(path);
    if(handler){
      handler({method,headers},{
        writeHead(status,headers){entry.status=status;entry.headers=new Headers(headers);},
        end(body){entry.body=body;}
      });
    }else{
      assert.ok(path.startsWith(claimPath)||path===claimPath.replace(/claim$/,'lease'),`Unexpected route: ${path}`);
      entry.status=404;entry.headers=new Headers();
    }
    requests.push(entry);
    return entry;
  }

  function open(name,{holdAssets=false,reducedMotion=false,Worker,deliver=async(_entry,response)=>response}={}){
    const frames=new Map(),logs=[],created=[],images=[],appended=[];
    let nextFrame=0,draws=0;
    const windowEvents=events(),documentEvents=events();
    const decode=()=>holdAssets?new Promise(noop):Promise.resolve();
    const canvas={
      clearRect(){draws++;},createRadialGradient:()=>({addColorStop:noop}),
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createPattern:()=>({})
    };
    for(const method of ['setTransform','save','restore','beginPath','rect','clip','fillRect','drawImage','moveTo','lineTo','stroke','arc','fill','translate','rotate','closePath','ellipse','putImageData'])canvas[method]=noop;
    const element=tag=>({
      ...events(),tag,parent:null,children:[],style:{setProperty:noop},classList:{add:noop,remove:noop,toggle:noop},
      setAttribute:noop,focus:noop,decode,
      cloneNode(){return Object.assign(element(tag),{width:this.width,height:this.height});},
      transferControlToOffscreen(){return {width:this.width,height:this.height};},
      replaceWith(other){
        this.parent.children[this.parent.children.indexOf(this)]=other;
        other.parent=this.parent;
        this.parent=null;
      },
      getContext(type){assert.equal(tag,'canvas');assert.equal(type,'2d');return canvas;},
      getBoundingClientRect:()=>({width:1000,height:800}),
      get isConnected(){return this===body||!!this.parent?.isConnected;},
      append(child){this.children.push(child);child.parent=this;if(this===body)appended.push(child);},
      remove(){if(this.parent){this.parent.children=this.parent.children.filter(child=>child!==this);this.parent=null;}},
      set innerHTML(markup){
        // Collect queryable elements and their leading text, including progress labels.
        for(const [,tag,attrs,text] of markup.matchAll(/<([a-z][\w-]*)\b([^>]*)>([^<]*)/gi)){
          const child=element(tag);
          if(text)child.firstChild={data:text};
          child.classes=attrs.match(/\bclass="([^"]*)"/)?.[1].split(/\s+/)??[];
          this.append(child);
        }
      },
      querySelector(selector){return this.children.find(child=>selector.startsWith('.')?child.classes.includes(selector.slice(1)):child.tag===selector);}
    });
    const body=element('body');
    const document={...documentEvents,body,documentElement:element('html'),visibilityState:'visible',fonts:new Set(),
      getElementById:id=>body.children.find(child=>child.id===id)??null,
      createElement(tag){created.push(tag);return element(tag);}
    };
    const storage=new Map();
    const observer=class{observe(){}disconnect(){}};
    const globals={
      ...windowEvents,document,navigator:{},devicePixelRatio:1,performance:{now:()=>now},
      getComputedStyle:()=>({getPropertyValue:()=>''}),matchMedia:()=>({matches:reducedMotion}),
      AbortController,AbortSignal,MutationObserver:observer,ResizeObserver:observer,Worker,queueMicrotask,
      Image:class{constructor(){images.push(this);}decode(){return decode();}},
      FontFace:class{load(){return Promise.resolve();}},
      sessionStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},
      localStorage:{getItem:()=>null,setItem:noop},
      console:{error:(...args)=>logs.push(args),warn:(...args)=>logs.push(args),debug:(...args)=>logs.push(args)},
      async fetch(path,options){
        const entry=request(name,path,options);
        return deliver(entry,new Response(entry.body,{status:entry.status,headers:entry.headers}));
      },
      setTimeout(callback,delay){const id=++nextTimer;timers.set(id,{name,callback,at:now+delay});return id;},
      clearTimeout:id=>timers.delete(id),
      requestAnimationFrame(callback){const id=++nextFrame;frames.set(id,callback);return id;},
      cancelAnimationFrame:id=>frames.delete(id)
    };
    globals.window=globals;
    const script=rows().find(row=>row.kind==='script');
    assert.ok(script,'Expected Host to inject its real overlay script');
    runInNewContext(script.text,globals,{filename:`window-${name}.js`});
    const controller=globals.DeepSeekWake.active;
    assert.ok(controller,'Expected a live mount before its first claim reply');
    return {
      name,controller,document,storage,frames,logs,created,images,appended,
      get active(){return globals.DeepSeekWake.active;},get draws(){return draws;},
      get listenerCount(){return windowEvents.count()+documentEvents.count();},
      get timerCount(){return [...timers.values()].filter(timer=>timer.name===name).length;},
      hide(){document.visibilityState='hidden';documentEvents.emit('visibilitychange');},
      show(){document.visibilityState='visible';documentEvents.emit('visibilitychange');},
      close(){windowEvents.emit('pagehide');}
    };
  }
  async function frame(window){
    await advance(16);
    for(const [id,callback] of [...window.frames])if(window.frames.delete(id))callback(now);
    await flush();
  }
  return {claimPath,open,advance,frame,rows,request,unload:()=>routes.clear(),
    traffic:(window,suffix)=>requests.filter(entry=>entry.name===window.name&&entry.path===claimPath+suffix),
    requestsFor:window=>requests.filter(entry=>entry.name===window.name)
  };
}

function events(){
  const listeners=new Map();
  const key=(event,capture)=>`${event}:${capture===true}`;
  return {
    addEventListener(event,fn,capture){
      const id=key(event,capture);
      if(!listeners.has(id))listeners.set(id,new Set());
      listeners.get(id).add(fn);
    },
    removeEventListener:(event,fn,capture)=>listeners.get(key(event,capture))?.delete(fn),
    emit(event){for(const capture of [true,false])for(const fn of [...listeners.get(key(event,capture))??[]])fn();},
    count:()=>[...listeners.values()].reduce((sum,group)=>sum+group.size,0)
  };
}

function conflict(entry,state){
  assert.equal(entry.method,'POST');
  assert.equal(entry.status,409);
  assert.equal(entry.headers.get('Cache-Control'),'no-store');
  assert.match(entry.headers.get('Content-Type'),/^application\/json\b/i);
  const body=JSON.parse(entry.body);
  assert.equal(body.state,state);
  if(state==='pending')assert.equal(body.retryAfterMs,250);
  else assert.equal(body.retryAfterMs,undefined);
  assert.equal(body.token,undefined);
}

function notInitialized(window){
  assert.deepEqual(window.created,[],'No DOM/Canvas allocation without a token');
  assert.equal(window.images.length,0,'No asset initialization without a token');
  assert.deepEqual(window.appended,[]);
  assert.equal(window.controller.root,undefined);
  assert.equal(window.controller.mesh,undefined);
  assert.equal(window.controller.snapshot().drawCount,0);
  assert.equal(window.draws,0);
  assert.equal(window.frames.size,0);
  assert.equal(window.storage.size,0);
  assert.deepEqual(window.logs,[]);
}

function cleaned(window,reason){
  assert.deepEqual(window.logs,[]);
  assert.equal(window.active,null);
  assert.equal(window.controller.snapshot().done,true);
  if(reason)assert.equal(window.controller.snapshot().exitReason,reason);
  assert.deepEqual(window.document.body.children,[]);
  assert.equal(window.frames.size,0);
  assert.equal(window.document.fonts.size,0);
  assert.equal(window.timerCount,0);
  assert.equal(window.listenerCount,0);
}

async function confirmAfterPaint(host,winner){
  assert.deepEqual(winner.logs,[]);
  assert.equal(winner.active,winner.controller,'Winner continues in the same mount');
  assert.equal(winner.appended.length,1);
  assert.equal(winner.controller.root.style.visibility,'visible');
  assert.equal(winner.controller.snapshot().drawCount,1);
  assert.equal(winner.draws,1);
  assert.equal(winner.storage.size,0);
  assert.deepEqual(host.traffic(winner,'/confirm'),[]);
  await host.frame(winner);
  assert.deepEqual(host.traffic(winner,'/confirm'),[],'Confirmation must leave an opportunity to paint');
  await host.frame(winner);
  const [confirmation,...extra]=host.traffic(winner,'/confirm');
  const owned=host.traffic(winner,'').find(entry=>entry.status===200);
  assert.deepEqual(extra,[]);
  assert.equal(confirmation.method,'POST');
  assert.equal(confirmation.status,204);
  assert.equal(confirmation.requestHeaders['x-deepseek-wake-claim'],JSON.parse(owned.body).token);
  assert.deepEqual([...winner.storage.values()],['shown']);
  assert.deepEqual(host.rows(),[],'Host must stop injection once the frame is confirmed');
  assert.deepEqual(winner.logs,[]);
}

test('a click between frames keeps the idle rotation moving at the same speed',async t=>{
  const host=await fixture(t);
  const window=host.open('A');
  await flush();
  await confirmAfterPaint(host,window);
  await host.frame(window);
  const {controller}=window;
  const idle=controller.snapshot();
  assert.ok(idle.drawCount>=3,'Expected at least two idle updates in 48 ms');

  await host.advance(8);
  controller.start();
  const click=controller.snapshot();
  await host.frame(window);
  const next=controller.snapshot();
  assert.ok(click.rotation>idle.rotation);
  // The click covered half as much time as the next 16 ms display frame.
  assert.ok(Math.abs(2*(click.rotation-idle.rotation)-(next.rotation-click.rotation))<1e-9);
  controller.dispose();
  cleaned(window,'dispose');
});

test('reduced motion advances both progress labels without repainting the stationary mesh',async t=>{
  const host=await fixture(t);
  const window=host.open('A',{reducedMotion:true});
  await flush();
  await confirmAfterPaint(host,window);
  const {controller}=window;
  const left=controller.root.querySelector('.wake-percent-center').firstChild;
  const right=controller.root.querySelector('.wake-percent-right').firstChild;
  controller.start();
  assert.equal(window.draws,1);
  await host.advance(410);
  await host.frame(window);
  assert.equal(left.data,'10%');
  assert.equal(right.data,'10%');
  assert.equal(window.draws,2,'Draw the mesh at its landing position');
  await host.advance(300);
  await host.frame(window);
  assert.equal(left.data,'60%');
  assert.equal(right.data,'60%');
  assert.equal(window.draws,2,'Only the progress labels and lines have moved');
  controller.dispose();
  cleaned(window,'dispose');
});

test('idle worker hands back the same rotation and a live canvas after a stall',async t=>{
  const host=await fixture(t);
  let worker,terminated=false;
  const window=host.open('A',{Worker:class{
    constructor(url){assert.match(url,/\/scene\.js$/);worker=this;}
    postMessage(data){assert.ok(data.canvas.width>0);}
    terminate(){terminated=true;}
  }});
  await flush();
  await confirmAfterPaint(host,window);
  const {controller,frames}=window;
  const original=controller.root.querySelector('canvas');
  worker.onmessage({data:'painted'});
  const before=controller.snapshot();
  assert.equal(original.width,0);
  assert.equal(frames.size,0,'Only the worker should draw during idle');
  await host.advance(900);
  controller.start();
  assert.equal(terminated,true);
  assert.equal(controller.root.querySelector('canvas'),original);
  assert.ok(original.width>0);
  assert.ok(Math.abs(controller.snapshot().rotation-before.rotation-.9*.13)<1e-9);
  await host.frame(window);
  assert.ok(controller.snapshot().time>0);
  controller.dispose();
  cleaned(window,'dispose');
});

test('the transition loads on start and the reading pause releases the canvas without losing time on hide',async t=>{
  const host=await fixture(t);
  const window=host.open('A');
  await flush();
  await confirmAfterPaint(host,window);
  const {controller}=window;
  const {root,mesh}=controller;
  const canvas=root.querySelector('canvas');
  const background=root.querySelector('.wake-transition');
  const skip=root.querySelector('.wake-skip');
  assert.equal(skip.style.visibility,'visible');
  assert.equal(background.src,undefined);
  assert.ok(canvas.width*canvas.height<1000*800);
  assert.equal(window.document.fonts.size,1);

  controller.start();
  assert.equal(skip.style.visibility,'hidden');
  assert.match(background.src,/\/assets\/transition-background\.webp$/);
  await host.advance(1700);
  await host.frame(window);
  assert.equal(controller.mesh,mesh);
  assert.equal(controller.snapshot().progress,10);
  await host.advance(1300);
  await host.frame(window);
  assert.equal(controller.snapshot().progress,60);
  assert.equal(skip.style.visibility,'hidden');
  await host.advance(1000);
  await host.frame(window);
  assert.equal(controller.snapshot().progress,100);
  assert.equal(root.querySelector('.wake-percent-right').style.opacity,0);

  await host.advance(1000);
  await host.frame(window);
  const card=controller.snapshot();
  assert.equal(card.state,'INFO_CARD');
  assert.equal(skip.style.visibility,'hidden');
  assert.equal(window.frames.size,0);
  assert.equal(canvas.width,0);
  await host.advance(900);
  window.hide();
  await host.advance(4000);
  window.show();
  assert.ok(Math.abs(controller.snapshot().time-card.time-.9)<1e-6);
  assert.equal(controller.snapshot().drawCount,card.drawCount);
  await host.advance(1200);
  assert.equal(controller.snapshot().state,'INFO_CARD');
  await host.advance(200);
  await host.frame(window);
  assert.equal(controller.snapshot().state,'EXITING');
  await host.advance(400);
  await host.frame(window);
  cleaned(window,'complete');
});

test('waiting window takes over after the owner leaves before painting',async t=>{
  const host=await fixture(t);
  const a=host.open('A',{holdAssets:true}),b=host.open('B');
  await flush();
  assert.equal(host.traffic(a,'')[0].status,200);
  assert.equal(a.controller.snapshot().drawCount,0);
  conflict(host.traffic(b,'')[0],'pending');
  assert.equal(b.active,b.controller);
  notInitialized(b);

  a.close();await flush();
  const [release]=host.traffic(a,'/release');
  assert.equal(release.status,204);
  assert.equal(release.keepalive,true);
  cleaned(a,'pagehide');
  await host.advance(249);
  assert.equal(host.traffic(b,'').length,1);
  notInitialized(b);
  await host.advance(1);
  assert.deepEqual(host.traffic(b,'').map(entry=>entry.status),[409,200]);
  await confirmAfterPaint(host,b);
});

test('waiting window takes over an expired Host claim without a refresh',async t=>{
  const host=await fixture(t);
  let deliverA;
  const a=host.open('A',{deliver:(entry,response)=>entry.path===host.claimPath?new Promise(resolve=>{deliverA=()=>resolve(response);}):response});
  const b=host.open('B');
  await host.advance(TTL-1);
  assert.equal(host.traffic(a,'')[0].status,200);
  assert.deepEqual(host.traffic(a,'/release'),[]);
  notInitialized(a);
  notInitialized(b);
  for(const response of host.traffic(b,''))conflict(response,'pending');

  await host.advance(1);
  const attempts=host.traffic(b,'');
  assert.equal(attempts.at(-1).status,200);
  assert.equal(attempts.at(-1).at,TTL);
  for(let i=1;i<attempts.length;i++)assert.equal(attempts[i].at-attempts[i-1].at,250);

  // A's stalled renderer receives the old token while B owns the new one.
  a.close();deliverA();await flush();
  assert.equal(host.traffic(a,'/release')[0].status,409);
  notInitialized(a);cleaned(a,'pagehide');
  await confirmAfterPaint(host,b);
});

test('confirming the first frame makes a pending contender exit quietly',async t=>{
  const host=await fixture(t);
  const a=host.open('A'),b=host.open('B');
  await flush();
  conflict(host.traffic(b,'')[0],'pending');
  notInitialized(b);
  await confirmAfterPaint(host,a);
  await host.advance(250-32);
  const attempts=host.traffic(b,'');
  assert.equal(attempts.length,2);
  conflict(attempts[1],'shown');
  notInitialized(b);cleaned(b);
  const requests=host.requestsFor(b);
  await host.advance(WAIT_LIMIT);
  assert.deepEqual(host.requestsFor(b),requests,'A shown conflict is terminal');
});

for(const [action,reason] of [['hide','hidden'],['close','pagehide']]){
  test(`a waiting window stops retrying and cleans up on ${action}`,async t=>{
    const host=await fixture(t);
    const a=host.open('A',{holdAssets:true}),b=host.open('B');
    await host.advance(250);
    assert.deepEqual(host.traffic(b,'').map(entry=>entry.status),[409,409]);
    b[action]();a.close();
    if(action==='hide')b.show();
    const requests=host.requestsFor(b);
    await host.advance(WAIT_LIMIT);
    assert.deepEqual(host.requestsFor(b),requests);
    notInitialized(b);cleaned(b,reason);
  });
}

for(const slowFinalReply of [false,true]){
  test(`a visible waiter exits at the retry budget (${slowFinalReply?'last reply in flight':'sustained contention'})`,async t=>{
    const host=await fixture(t),firstAttempt=125,deadline=firstAttempt+WAIT_LIMIT;
    const a=host.open('A',{deliver:(entry,response)=>entry.path===host.claimPath?new Promise(noop):response});
    await host.advance(firstAttempt);
    let deliverLast;
    const b=host.open('B',{deliver:(entry,response)=>{
      if(slowFinalReply&&entry.path===host.claimPath&&entry.at===deadline-250){
        return new Promise(resolve=>{deliverLast=()=>resolve(response);});
      }
      return response;
    }});
    await host.advance(TTL-firstAttempt);
    // Renew the competing claim exactly when its first token expires, before B retries.
    assert.equal(host.request(a.name,host.claimPath,{method:'POST'}).status,200);
    await host.advance(deadline-TTL-1);
    assert.equal(b.active,b.controller);
    if(slowFinalReply)assert.equal(typeof deliverLast,'function');
    notInitialized(b);
    await host.advance(1);
    notInitialized(b);cleaned(b,'claim-retry-timeout');
    const attempts=host.traffic(b,'');
    assert.ok(attempts.length>2);
    for(const entry of attempts){conflict(entry,'pending');assert.ok(entry.at<deadline);}
    const requests=host.requestsFor(b);
    deliverLast?.();
    await host.advance(TTL);
    assert.deepEqual(host.requestsFor(b),requests);
    notInitialized(b);cleaned(b,'claim-retry-timeout');
  });
}

test('a waiter observes Host hot unload through the lease',async t=>{
  const host=await fixture(t);
  host.open('A',{holdAssets:true});
  const b=host.open('B');
  await host.advance(999);
  host.unload();
  await host.advance(1);
  assert.equal(host.requestsFor(b).find(entry=>entry.path.endsWith('/lease')).status,404);
  notInitialized(b);cleaned(b,'unloaded');
  const requests=host.requestsFor(b);
  await host.advance(WAIT_LIMIT);
  assert.deepEqual(host.requestsFor(b),requests);
});

test('an expired Desktop session cannot start a splash or keep it over the login page',async t=>{
  const host=await fixture(t);
  const denied=host.open('denied',{deliver:async()=>new Response(null,{status:401})});
  await flush();
  notInitialized(denied);
  cleaned(denied,'unauthorized');

  // The simulated transport rejected the response after the Host issued its token.
  await host.advance(TTL);
  const owner=host.open('owner',{deliver:async(entry,response)=>
    entry.path.endsWith('/lease')?new Response(null,{status:403}):response});
  await flush();
  assert.equal(owner.document.fonts.size,0,'Defer the progress font until after the first paint');
  await confirmAfterPaint(host,owner);
  assert.equal(owner.document.fonts.size,1);
  await host.advance(1000);
  cleaned(owner,'unauthorized');
});

for(const invalid of ['opaque','{"state":"other"}']){
  test(`a waiter exits quietly for an unrecognized 409 (${invalid})`,async t=>{
    const host=await fixture(t);
    host.open('A',{holdAssets:true});
    const b=host.open('B',{deliver:async(entry,response)=>entry.status===409?new Response(invalid,{status:409,headers:entry.headers}):response});
    await flush();
    conflict(host.traffic(b,'')[0],'pending');
    notInitialized(b);cleaned(b);
    await host.advance(WAIT_LIMIT);
    assert.equal(host.requestsFor(b).length,1);
  });
}
