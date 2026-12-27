(() => {
  'use strict';
  const layer = document.getElementById('stickers');
  const message = document.getElementById('sticker-message');
  const reset = document.getElementById('restore');
  const key = 'mengqi.journal.stickers.1';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Centres and widths are fractions of the paper, independent of the desk crop.
  const designs = [
    ['bow','蓝格蝴蝶结', 7.6,16.5,13.2,-16],
    ['butterfly','蓝蝴蝶', 40.8,12.5,10.8,18],
    ['flowers','勿忘我', 37.8,52.9,15.6,12],
    ['lighthouse','灯塔', 11.9,80,17.6,-7],
    ['crab','小螃蟹', 33,86.4,14,9],
    ['stamp','帆船邮票', 91.25,14.4,10.7,10],
    ['starfish','海星', 57.9,78.8,9.6,-8],
    ['pearl','珍珠贝', 68.4,88.6,12.2,12],
    ['kitten','水手小猫', 85.2,77,19.3,6]
  ];
  const papers = designs.map(([id,label,x,y,w,angle],index)=>{
    const button=document.createElement('button');
    button.type='button';
    button.className='sticker';
    button.dataset.sticker=id;
    button.setAttribute('aria-label',label+'贴纸');
    button.setAttribute('aria-describedby','sticker-help');
    button.title=label+' · 拖动摆放，点一下转动';
    const image=new Image();
    image.alt='';
    image.draggable=false;
    image.loading='lazy';
    image.src='assets/journal/stickers/'+id+'.webp';
    button.style.setProperty('--sw',w+'%');
    button.append(image);
    layer.append(button);
    const initial={x,y,angle,z:index+1};
    return {id,label,button,initial,...initial};
  });
  let drag=null;
  function render(s) {
    const style=s.button.style;
    style.setProperty('--sx',s.x+'%');
    style.setProperty('--sy',s.y+'%');
    style.setProperty('--turn',s.angle+'deg');
    style.zIndex=s.z;
  }
  function front(s) {
    for (const other of papers) {
      if (other.z>s.z) other.button.style.zIndex=--other.z;
    }
    s.z=papers.length;
    s.button.style.zIndex=s.z;
  }
  function save() {
    reset.disabled=false;
    try {
      const positions=papers.map(({id,x,y,angle,z})=>[id,{x,y,angle,z}]);
      localStorage.setItem(key, JSON.stringify(Object.fromEntries(positions)));
    } catch { /* The journal also works with storage disabled. */ }
  }
  function load() {
    try {
      const saved=JSON.parse(localStorage.getItem(key));
      if (!saved) return;
      const valid=papers.every(({id})=>{
        const state=saved[id];
        if (!state) return false;
        const {x,y,angle,z}=state;
        return [x,y,angle,z].every(Number.isFinite) && x>=0 && x<=100 && y>=0 && y<=100 &&
          Math.abs(angle)<360 && Number.isInteger(z) && z>0 && z<=papers.length;
      });
      if (!valid) return;
      for (const s of papers) {
        const {x,y,angle,z}=saved[s.id];
        Object.assign(s,{x,y,angle,z});
      }
      reset.disabled=false;
    } catch { /* Fall back to the original spread. */ }
  }
  function place(s,x,y) {
    const dx=s.button.offsetWidth*50/layer.clientWidth;
    const dy=s.button.offsetHeight*50/layer.clientHeight;
    s.x=Math.max(dx,Math.min(100-dx,x));
    s.y=Math.max(dy,Math.min(100-dy,y));
    render(s);
  }
  function turn(s) {
    front(s);
    s.angle=(s.angle+15)%360;
    render(s);
    save();
  }
  function lift(s,e) {
    if (drag || e.button!==0 || !e.isPrimary) return;
    const {left,top,width,height}=layer.getBoundingClientRect();
    drag={s,id:e.pointerId,x:s.x,y:s.y,dx:e.clientX-left,dy:e.clientY-top,width,height,
      start:e.timeStamp,moved:false};
    s.button.setPointerCapture(e.pointerId);
    s.button.classList.add('held');
    document.body.classList.add('lifting');
  }
  function move(e) {
    if (!drag || e.pointerId!==drag.id) return;
    const {left,top}=layer.getBoundingClientRect();
    const dx=e.clientX-left-drag.dx, dy=e.clientY-top-drag.dy;
    if (!drag.moved && Math.hypot(dx,dy)<4) return;
    // A vertical flick back to the sea shouldn't move a sticker.
    if (!drag.moved && e.pointerType==='touch' && e.timeStamp-drag.start<150 &&
        dy>1.55*Math.abs(dx)) {
      drop(true);
      return;
    }
    if (!drag.moved) front(drag.s);
    drag.moved=true;
    place(drag.s,drag.x+100*dx/drag.width,drag.y+100*dy/drag.height);
  }
  function drop(cancel) {
    const {s,x,y,id,moved}=drag;
    drag=null;
    if (s.button.hasPointerCapture(id)) s.button.releasePointerCapture(id);
    s.button.classList.remove('held');
    document.body.classList.remove('lifting');
    if (cancel) {
      s.x=x; s.y=y; render(s);
    } else if (!moved) turn(s);
    else save();
  }
  layer.addEventListener('touchmove',e=>{
    if (drag && e.touches.length===1 && e.cancelable) e.preventDefault();
  },{passive:false});
  load();
  for (const s of papers) {
    render(s);
    s.button.addEventListener('pointerdown',e=>lift(s,e));
    s.button.addEventListener('pointermove',move);
    s.button.addEventListener('pointerup',e=>{
      if (e.pointerId===drag?.id) { move(e); drop(false); }
    });
    for (const event of ['pointercancel','lostpointercapture']) {
      s.button.addEventListener(event,e=>{ if (e.pointerId===drag?.id) drop(true); });
    }
    s.button.addEventListener('click',e=>{ if (!e.detail && !drag) turn(s); });
    s.button.addEventListener('keydown',e=>{
      if (e.key==='Escape' && drag) { e.preventDefault(); drop(true); return; }
      const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if (drag || !direction) return;
      e.preventDefault();
      const step=e.shiftKey ? 5 : 1;
      front(s);
      place(s,s.x+direction[0]*step,s.y+direction[1]*step);
      save();
    });
  }
  window.addEventListener('resize',()=>{ if (drag) drop(true); });
  reset.addEventListener('click',()=>{
    if (drag) drop(true);
    const rect=layer.getBoundingClientRect();
    for (const s of papers) {
      const dx=(s.x-s.initial.x)*rect.width/100;
      const dy=(s.y-s.initial.y)*rect.height/100;
      Object.assign(s,s.initial);
      render(s);
      if (!reduced.matches) {
        s.button.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],
          {duration:410, easing:'cubic-bezier(.18,.72,.25,1)'});
      }
    }
    try { localStorage.removeItem(key); } catch {}
    reset.disabled=true;
    message.textContent='九张贴纸都已归位。';
  });
})();
