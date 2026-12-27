// A single scroll position controls both the live beach and the camera over
// the desk. The last frame of the beach sits inside the taped photograph.
(() => {
  'use strict';
  const main = document.querySelector('main');
  const stage = main.querySelector('.viewfinder');
  const beach = main.querySelector('#beach');
  const edge = main.querySelector('.print-edge');
  const journal = main.querySelector('#journal');
  const frame = journal.querySelector('.desk-frame');
  const camera = frame.querySelector('.desk-camera');
  const sheet = camera.querySelector('.desktop-photo');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-aspect-ratio: 11/10)');
  const wide = matchMedia('(min-aspect-ratio: 8/5)');
  const clamp = x => Math.max(0,Math.min(1,x));
  const blend = (lo,hi,p) => {
    const x=clamp((p-lo)/(hi-lo));
    return x*x*(3-2*x);
  };
  const mix = (a,b,x) => a+(b-a)*x;
  let shot, active=false, raf=0, progress=0, last=0;
  let wheel=false, wheelTime=0, velocity=0;

  // Each crop has its own photograph. Coordinates describe the centre,
  // horizontal and vertical image edges in the original artwork, in pixels.
  function measure() {
    camera.style.transform='';
    const box=sheet.getBoundingClientRect();
    const [iw,ih,cx,cy,dx,dy,ex,ey] = portrait.matches
      ? [941,1672,250,730,218,-33,30,208]
      : wide.matches ? [1983,793,749,280,232,-38,36,223]
        : [1536,1024,468,366,294,-44,38,283];
    const sx=box.width/iw, sy=box.height/ih;
    const w=beach.clientWidth, h=beach.clientHeight;
    shot = {
      w,h, x:box.left+sx*cx, y:box.top+sy*cy,
      photoW:Math.hypot(sx*dx,sy*dy), photoH:Math.hypot(sx*ex,sy*ey),
      tilt:Math.atan2(sy*dy,sx*dx),
      extent:Math.max(1,main.offsetHeight-document.documentElement.clientHeight)
    };
  }

  function pauseBeach(pause) {
    if (beach.classList.contains('in-album')===pause) return;
    beach.classList.toggle('in-album',pause);
    beach.dispatchEvent(new Event('albumchange'));
  }
  function paint(p) {
    const {w,h,x,y,photoW,photoH,tilt}=shot;
    // Keep small resting zones at both ends, so the moment controls look
    // settled their hit targets are already in the final coordinate space.
    p=clamp((p-.025)/.93);
    const flight=p>0 && p<1;
    stage.classList.toggle('in-flight',flight);
    if (stage.inert!==(p>.116)) stage.inert=p>.116;
    if (frame.inert!==(p<.80)) frame.inert=p<.80;
    // Let the live surf become a still print as the controls disappear.
    // This also keeps the wave renderer off the animated zoom path.
    pauseBeach(p>.116);
    stage.classList.toggle('past-shore',p>=.76);

    // Pan around the photo, keeping the paper beyond all four screen edges.
    const pan=blend(.185,.92,p);
    const zoom=1+(1-pan)*(portrait.matches ? 1.48 : 1.06);
    const px=mix(w/2,x,pan), py=mix(h/2,y,pan);
    camera.style.transform=p<.92 ?
      'translate3d('+(px-zoom*x)+'px,'+(py-zoom*y)+'px,0) scale('+zoom+')' : '';
    const desk=camera.style;
    desk.setProperty('--ink',blend(.34,.72,p));
    desk.setProperty('--stickers',blend(.53,.84,p));
    const tools=blend(.79,.93,p);
    desk.setProperty('--tools',tools);
    desk.setProperty('--tools-y',12*(1-tools)+'px');
    if (!flight) {
      beach.style.transform='';
      beach.style.clipPath='';
      beach.style.opacity='';
      edge.style.opacity='0';
      return;
    }

    if (p>=.76) { edge.style.opacity='0'; return; }

    // Crop instead of stretching the moving shoreline as it becomes square.
    // A temporary white paper edge merges into the actual Polaroid border.
    const close=blend(.015,.59,p);
    const angle=tilt*blend(.085,.55,p);
    const width=mix(w,photoW*zoom,close), height=mix(h,photoH*zoom,close);
    const scale=Math.max(width/w,height/h);
    const cropX=Math.max(0,(w-width/scale)/2);
    const cropY=Math.max(0,(h-height/scale)/2);
    const rotate=' rotate('+angle+'rad)';
    const mat=Math.min(w,h)*.016*blend(.035,.23,p);
    const radius=Math.min(w,h)*.024*Math.sin(Math.PI*close);
    const alpha=1-blend(.565,.73,p);
    edge.style.opacity=String(1-blend(.44,.59,p));
    const center='translate3d('+(px-w/2)+'px,'+(py-h/2)+'px,0)'+rotate;
    edge.style.borderRadius=(radius+mat*.4)/scale+'px';
    edge.style.transform=center+' scale('+((width+2*mat)/w)+','+((height+2*mat)/h)+')';

    const style=beach.style;
    style.transform=center+' scale('+scale+')';
    style.clipPath='inset('+cropY+'px '+cropX+'px round '+radius/scale+'px)';
    style.opacity=String(alpha);
    style.setProperty('--controls',1-blend(.015,.13,p));
    const title=blend(.04,.295,p);
    style.setProperty('--name',1-title);
    style.setProperty('--lift',-title*h*.054+'px');
    style.setProperty('--finds',1-blend(.12,.45,p));
  }

  function draw(now) {
    raf=0;
    const target=clamp(window.scrollY/shot.extent);
    // A critically damped spring bridges the jumps of a notched wheel.
    // Native touch/trackpad scrolling and smooth links already provide motion.
    if (wheel) {
      const dt=last ? Math.max(0,Math.min(40,now-last))/1000 : .013;
      const frequency=28, distance=progress-target;
      const decay=Math.exp(-frequency*dt);
      const slope=velocity+frequency*distance;
      progress=target+(distance+slope*dt)*decay;
      velocity=(velocity-frequency*slope*dt)*decay;
    } else progress=target;
    if (Math.abs(target-progress)<.0005 && (!wheel || Math.abs(velocity)<.02)) {
      progress=target;
      velocity=0;
    }
    last=progress===target ? 0 : now;
    paint(clamp(progress));
    if (progress!==target) queue();
  }
  function queue() {
    if (active && !raf) raf=requestAnimationFrame(draw);
  }
  function reset() {
    const enabled = !reduced.matches && window.innerHeight>=300;
    const atBook=active ? progress>.99 : window.scrollY>0 &&
      window.scrollY+innerHeight>=main.offsetHeight-2;
    cancelAnimationFrame(raf);
    last=raf=velocity=wheelTime=0; wheel=false;
    active=enabled;
    main.classList.toggle('reel',active);
    if (!active) {
      if (shot) paint(0);
      camera.style.transform='';
      stage.inert=frame.inert=false;
      pauseBeach(false);
    } else {
      measure();
      progress=clamp(window.scrollY/shot.extent);
      paint(progress);
    }
    if (atBook && window.scrollY+innerHeight<main.offsetHeight-1) {
      window.scrollTo({top:main.scrollHeight,behavior:'instant'});
    }
  }
  window.addEventListener('wheel',e=>{
    if (e.ctrlKey || !e.deltaY) return;
    if (!wheelTime || e.timeStamp-wheelTime>140) {
      wheel=e.deltaMode!==0 || Math.abs(e.deltaY)>=80;
    }
    wheelTime=e.timeStamp;
  },{passive:true});
  for (const name of ['pointerdown','keydown','touchstart']) {
    window.addEventListener(name,()=>{wheel=false; wheelTime=0;},{passive:true});
  }
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',reset);
  window.addEventListener('pageshow',reset);
  reduced.addEventListener('change',reset);
  reset();
})();
