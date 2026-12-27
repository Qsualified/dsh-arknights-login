(function(global){
'use strict';
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const lerp=(a,b,u)=>a+(b-a)*u;

// The worker and the main thread share the same projection, lights and particles.
function createPainter(canvas,{mesh,particles,reduced,bounds,bottom,dropEnd}){
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('DeepSeek Wake: Canvas 2D unavailable');
  const scaleX=canvas.width/bounds.width,scaleY=canvas.height/bounds.height;
  ctx.setTransform(scaleX,0,0,scaleY,-bounds.left*scaleX,-bounds.top*scaleY);
  const projected=new Float32Array(mesh.vertices.length*3);
  function draw(idleTime,t,drop,cy,radius,rotation,dark,ramp){
    ctx.clearRect(bounds.left,bounds.top,bounds.width,bounds.height);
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
    const widthFactor=lerp(1.6,1,drop),cutoff=bounds.top-5;
    // A moving highlight sweeps around the rim as the mesh turns.
    const angle=reduced?0:(t-dropEnd)*2.22;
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
      const fade=smooth((bottom-py)/80)*smooth((1-life)/.14);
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
  return draw;
}

if(typeof DedicatedWorkerGlobalScope==='undefined'){
  global.DeepSeekWakePainter=createPainter;
  return;
}

// During Desktop boot the main thread can be busy loading the workbench.
// The welcome screen has no moving DOM. Keep its canvas on the display clock.
global.onmessage=({data})=>{
  const {canvas,scene,startAt,interval,idleTime,cy,radius,rotation,speed}=data;
  const paint=createPainter(canvas,scene);
  let next=0;
  function tick(now){
    if(now>=next-1){
      const elapsed=(performance.timeOrigin+now-startAt)/1000;
      paint(idleTime+elapsed,0,0,cy,radius,rotation+elapsed*speed,0,0);
      if(!next)global.postMessage('painted');
      next+=interval;
      if(next<=now)next=now+interval;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
};
})(globalThis);
