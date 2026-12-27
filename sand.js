// Only the grooves live on this transparent layer. The moving edge of the
// same wave that delivers shells erodes their seaward side first.
window.makeSand = function makeSand(beach, ocean, onWater) {
  'use strict';
  const canvas = beach.querySelector('#writing');
  const ctx = canvas.getContext('2d');
  const {min,max,round} = Math;
  let width, height, nib, pointer, tip, lastPoint, pending;
  let bounds, lastWash = -1, idle = 0;
  function resize() {
    const w = beach.clientWidth, h = beach.clientHeight;
    if (w === width && h === height) return;
    const density = min(devicePixelRatio || 1, 2, 2560/max(w,h));
    const old = bounds && document.createElement('canvas');
    if (old) {
      old.width=canvas.width; old.height=canvas.height;
      old.getContext('2d').drawImage(canvas,0,0);
      bounds.x0 *= w/width; bounds.x1 *= w/width;
      bounds.y0 *= h/height; bounds.y1 *= h/height;
    }
    width=w; height=h;
    canvas.width=round(w*density); canvas.height=round(h*density);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    ctx.lineCap='round';
    nib = min(8,max(4.5,min(w,h)*.008));
    if (old) ctx.drawImage(old,0,0,w,h);
    pointer = null;
  }
  function coast(x) {
    return height*(ocean.edge(x/width) || ocean.base(x/width));
  }
  function clear() {
    ctx.clearRect(0,0,width,height);
    bounds=null;
  }
  function groove(to) {
    const p = lastPoint;
    // Shade the lip of the whole groove in CSS so curves stay continuous
    // even if touch samples are far apart.
    ctx.beginPath();
    ctx.moveTo(tip.x,tip.y);
    ctx.quadraticCurveTo(p.x,p.y,to.x,to.y);
    ctx.strokeStyle='#b27a43';
    ctx.lineWidth=.84*nib;
    ctx.stroke();
    const distance = Math.hypot(to.x-tip.x,to.y-tip.y);
    for (let i=0; i<distance; i+=2.1) {
      const x = tip.x+(to.x-tip.x)*i/distance;
      const y = tip.y+(to.y-tip.y)*i/distance;
      const a = Math.random()*Math.PI*2, r = nib*(.44+Math.random()*.57);
      ctx.fillStyle = Math.random()>.5 ? '#90571c8a' : '#fffbe2cc';
      ctx.fillRect(x+r*Math.sin(a),y+r*Math.cos(a),1,1);
    }
    tip = to;
    if (!bounds) bounds={x0:p.x,y0:p.y,x1:p.x,y1:p.y};
    bounds.x0=min(bounds.x0,to.x-nib); bounds.x1=max(bounds.x1,to.x+nib);
    bounds.y0=min(bounds.y0,to.y-nib); bounds.y1=max(bounds.y1,to.y+nib);
    idle=0;
  }
  function stroke(point) {
    if (point.y <= coast(point.x)+2) { tip=null; return; }
    if (!tip) {
      tip=lastPoint=point;
      groove({x:point.x+.01,y:point.y});
    } else {
      groove({x:(point.x+lastPoint.x)/2,y:(point.y+lastPoint.y)/2});
      lastPoint=point;
    }
  }
  const position = (e,rect) => ({x:e.clientX-rect.left,y:e.clientY-rect.top});
  beach.addEventListener('pointerdown',e=>{
    if (e.target!==beach || !e.isPrimary || e.button!==0) return;
    const point=position(e,beach.getBoundingClientRect());
    if (point.y <= coast(point.x)+2) {
      onWater(point.x,point.y);
      return;
    }
    beach.setPointerCapture(e.pointerId);
    pointer=e.pointerId;
    tip=null;
    pending=e.pointerType==='touch' ? {point,start:e.timeStamp} : null;
    if (!pending) stroke(point);
  });
  // Delay the first touch mark until we can distinguish a stroke from a
  // quick upward flick. A held finger can still draw in any direction.
  beach.addEventListener('touchmove',e=>{
    if (pointer!=null && e.touches.length===1 && e.cancelable) e.preventDefault();
  },{passive:false});
  beach.addEventListener('pointermove',e=>{
    if (e.pointerId===pointer) {
      const points=e.getCoalescedEvents?.();
      const rect=beach.getBoundingClientRect();
      if (pending) {
        const p=position(e,rect);
        const dx=p.x-pending.point.x, dy=p.y-pending.point.y;
        if (Math.hypot(dx,dy)<5) return;
        if (e.timeStamp-pending.start<140 && -dy>2.1*Math.abs(dx)) {
          pending=null;
          pointer=null;
          beach.releasePointerCapture(e.pointerId);
          return;
        }
        stroke(pending.point);
        pending=null;
      }
      for (const pt of points?.length ? points : [e]) stroke(position(pt,rect));
    } else if (e.pointerType==='mouse' && !e.buttons) {
      const {x,y}=position(e,beach.getBoundingClientRect());
      beach.classList.toggle('on-sand',y>coast(x)+2);
    }
  });
  function end(e) {
    if (pointer!==e.pointerId) return;
    if (pending && e.type==='pointerup') stroke(pending.point);
    pending=null;
    if (tip) groove(lastPoint);
    pointer=null;
  }
  beach.addEventListener('pointerup',end);
  beach.addEventListener('pointercancel',end);
  beach.addEventListener('lostpointercapture',end);
  document.addEventListener('keydown',e=>{
    if (e.key!=='Escape' || e.defaultPrevented || beach.querySelector('dialog[open]')) return;
    if (beach.contains(e.target) || (e.target===document.body && beach.getBoundingClientRect().bottom>innerHeight/2)) clear();
  });
  function frame(t) {
    const dt = t-lastWash;
    if (dt<.035) return;
    lastWash=t;
    if (!bounds) return;
    if (pointer==null) idle+=min(.12,dt);
    if (idle>48) { clear(); return; }
    const {x0,x1,y0,y1}=bounds;
    ctx.globalCompositeOperation='destination-out';
    if (idle>34) {
      ctx.fillStyle='rgba(0,0,0,.025)';
      ctx.fillRect(x0,y0,x1-x0,y1-y0);
    }
    // Dissolve the fringe in the foam. Fully submerged marks disappear.
    const water=new Path2D();
    water.moveTo(x0,y0-14);
    let highest=0;
    for (let x=x0; x<x1+5; x+=5) {
      const y=coast(x);
      water.lineTo(x,y);
      highest=max(highest,y);
    }
    if (highest+12>=y0) {
      water.lineTo(x1+5,y0-14);
      water.closePath();
      ctx.fillStyle='#000';
      ctx.fill(water);
      ctx.translate(0,10);
      ctx.fillStyle='rgba(0,0,0,.17)';
      ctx.fill(water);
      ctx.translate(0,-10);
    }
    ctx.globalCompositeOperation='source-over';
  }
  resize();
  return {resize,frame};
};
