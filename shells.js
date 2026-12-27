// The view owns persistent finds. A tide adds its own arrivals and only
// removes the shells that the returning water actually carries back out.
window.makeCollection = function makeCollection(ocean, onPick, readLetter) {
  'use strict';
  const root = document.querySelector('#collection');
  const wind = document.querySelector('#wind');
  const message = document.querySelector('#status');
  const hint = new Image();
  hint.className = 'hint';
  hint.alt = '点一点贝壳';
  hint.src = 'assets/pick.svg';
  const finds = {
    star:   {name:'珊瑚海星', size:.87, angle:-8},
    pink:   {name:'桃粉扇贝', size:1.07, angle:-10},
    spiral: {name:'丁香螺', size:.76, angle:-24},
    conch:  {name:'金色海螺', size:1.09, angle:13},
    blue:   {name:'碧海贝', size:.87, angle:21},
    auger:  {name:'条纹塔螺', size:.88, angle:-12},
    bottle: {name:'漂流瓶', size:1.12, angle:0}
  };
  const types = Object.keys(finds).filter(id=>id!=='bottle');
  for (const id of Object.keys(finds)) {
    const img = new Image();
    img.src = 'assets/' + id + '.webp';
  }
  const random = (a,b) => a+(b-a)*Math.random();
  const pick = list => list[Math.floor(Math.random()*list.length)];
  const clamp = n => Math.min(1,Math.max(0,n));
  const ease = n => clamp(n)**2 * (3-2*clamp(n));
  const {min,max,hypot,sin} = Math;
  let w, h, unit, limits, capacity;
  let shells = [], wave = null, incoming = [], outgoing = [];
  let nextSwell = 0, pending = false;
  let tidesUntilLetter = 1, letterIndex = 0;
  const isShell = s => s.id!=='bottle';
  function measure() {
    w = root.clientWidth;
    h = root.clientHeight;
    const aspect = w/h;
    unit = aspect <= .8 ? min(w*.18,h*.112) : aspect<=1.2 ?
      min(w*.116,h*.135) : min(w*.084,h*.145);
    capacity = w<650 || h<500 ? 5 : 6;
    const box = wind.getBoundingClientRect(), origin = root.getBoundingClientRect();
    // Leave room for the button at rest, even when it is being pressed.
    limits = {left:box.left-origin.left-9, right:box.right-origin.left+9, top:box.top-origin.top-10};
  }
  function make(id) {
    const item = finds[id];
    const button = document.createElement('button');
    const bottle = id==='bottle';
    if (bottle) button.id='bottle';
    else button.className = 'shell';
    button.type = 'button';
    button.dataset.id = id;
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-label','拾起'+item.name);
    button.innerHTML = '<span class="item"><img alt="" draggable="false"></span>';
    const image = button.querySelector('img');
    image.src = 'assets/'+id+'.webp';
    if (bottle) button.addEventListener('click', () => readLetter(button));
    else button.addEventListener('click', () => onPick(button,item.name));
    const other = shells.find(s=>s.id===id);
    const rotation = bottle ? random(-24,26) : other ? other.rotation+pick([-1,1])*random(52,116) : item.angle + random(-61,65);
    button.style.setProperty('--rot',rotation+'deg');
    return {id,button,image,rotation, scale:bottle ? item.size : item.size*random(.78,1.12), age:0,
      spin:(bottle ? 25 : random(36,94))*pick([-1,1]), slip:random(-1,1), lag:random(.015,.13)};
  }

  function free(x,y,r,others,pad) {
    if (x<r+5 || x>w-r-5 || y>h-r-7) return false;
    if (hypot(max(0,limits.left-x,x-limits.right), max(0,limits.top-y)) < r) return false;
    return others.every(s => hypot(s.x-x,s.y-y) >= s.r+r+pad);
  }

  // Sample the shape of the accessible sand. Prioritize empty patches on a
  // sparse beach, then allow pairs and small clusters away from the controls.
  function place(s,others,arriving,preferred) {
    s.r = max(23,unit*s.scale*.5);
    let best = null, score = -Infinity;
    const keep = others.filter(o=>!outgoing.includes(o));
    const group = keep.length>=2 && Math.random()<.32;
    if (preferred && preferred.y>=ocean.base(preferred.x/w)*h-4 &&
        free(preferred.x,preferred.y,s.r,others,5)) best = preferred;
    for (let pass=0; !best && pass<3; ++pass) {
      if (pass===2) s.r = max(23,s.r*.82);
      const pad = pass===0 ? max(9,unit*.23) : 4;
      const margin = s.r + (pass===0 ? max(10,.038*w) : 6);
      for (let i=0; i<(pass===0 ? 78 : 240); ++i) {
        const x = random(margin,w-margin), u = x/w;
        const low = ocean.base(u)*h + s.r*(pass<2 ? .6 : .26);
        const reach = arriving && wave ? wave.peak(u)*h : .925*h;
        const high = min(h-s.r-max(8,h*.044), reach + (pass===0 ? .014 : .075)*h);
        if (high < low) continue;
        const y = random(low,high);
        if (!free(x,y,s.r,others,pad)) continue;
        const near = min(...keep.map(o => hypot(x-o.x,y-o.y)),.55*w);
        const rise = min(...keep.map(o => Math.abs(y-o.y)),.17*h);
        const spread = keep.length<2 ? 2.2 : group ? -.28 : .56;
        const space = near/w * spread + .88*rise/h;
        const merit = Math.random() + space - (preferred ? 6*hypot((preferred.x-x)/w,(preferred.y-y)/h) : 0);
        if (merit > score) { best = {x,y}; score = merit; }
      }
    }
    if (!best) return false;
    s.x=best.x; s.y=best.y;
    s.button.style.setProperty('--x',s.x+'px');
    s.button.style.setProperty('--y',s.y+'px');
    s.button.style.setProperty('--diameter',(2*s.r)+'px');
    return true;
  }
  function add(arriving) {
    const unused = types.filter(id=>!shells.some(s=>s.id===id));
    const id = !shells.length ? 'pink' : pick(unused.length ? unused :
      outgoing.filter(isShell).map(s=>s.id).filter(id=>!incoming.some(s=>s.id===id)));
    if (!id) return false;
    const s=make(id);
    // An incoming shell needs clear sand even before the backwash starts.
    if (!place(s,shells,arriving)) return false;
    if (arriving) incoming.push(s);
    shells.push(s);
    root.appendChild(s.button);
    return true;
  }
  function setHint() {
    hint.remove();
    if (root.closest('.explored')) return;
    const origin = root.getBoundingClientRect();
    for (const s of shells) {
      s.button.appendChild(hint);
      const b = hint.getBoundingClientRect();
      b.x-=origin.left;
      b.y-=origin.top;
      const outside = b.left<6 || b.right>w-6 || b.bottom>h-6;
      const onControl = b.top < h && b.bottom > limits.top && b.right>limits.left && b.left<limits.right;
      const crowded = shells.some(o => o!==s && hypot(max(0,b.left-o.x,o.x-b.right),max(0,b.top-o.y,o.y-b.bottom)) < o.r+6);
      if (!outside && !onControl && !crowded) return;
    }
    hint.remove();
  }

  // Only a lobe of the advancing wave has to reach each find. A dry shell
  // further up the beach normally stays exactly where the last tide left it.
  function reachFinds() {
    const targets = incoming.concat(outgoing);
    const peak = wave.peak;
    wave.peak = u => {
      let y = peak(u);
      for (const s of targets) {
        const dx = (s.x-u*w) / max(.11*w,1.4*s.r);
        const rise = (s.y+min(12,s.r*.33))/h - peak(s.x/w);
        if (rise>0) y=max(y,peak(u)+rise*Math.exp(-dx*dx));
      }
      return min(.93,y);
    };
  }
  function begin(now,kind,continuing=false) {
    measure();
    wave = ocean.newWave(now,kind,continuing);
    hint.remove();
    incoming=[]; outgoing=[];
    let n;
    if (kind==='intro') {
      add(false);
      add(false);
      n=pick([2,3,3]);
    } else {
      const ordinary = shells.filter(isShell);
      const count = ordinary.length;
      // Nearer, smaller finds are easier to dislodge. Older ones also have
      // a chance so that a heavy shell doesn't stay forever.
      const rank = ordinary.map(s => ({
        s, weight:(wave.peak(s.x/w)*h-s.y)/h + random(-.065,.065)
          + .029*min(s.age,8) - .032*s.scale
      })).sort((a,b)=>b.weight-a.weight);
      const take = max(0,min(count-2,kind==='ambient' ? 1 : pick(count>=5 ? [1,2,2,3] : [1,1,2])));
      outgoing=rank.slice(0,take).map(r=>r.s);
      const keep=count-outgoing.length;
      const bottle=shells.find(s=>!isShell(s));
      if (bottle && bottle.age>=1 && (bottle.age>=2 || Math.random()<.55)) {
        outgoing.push(bottle);
        tidesUntilLetter=pick([2,3,4]);
      } else if (!bottle && --tidesUntilLetter<=0) {
        const letter=make('bottle');
        if (place(letter,shells,true) || place(letter,shells,false)) {
          letter.button.dataset.note=letterIndex++;
          incoming.push(letter);
          shells.push(letter);
          root.appendChild(letter.button);
        }
      }
      const room=capacity-(shells.length-outgoing.length);
      n=min(room,max(3-keep, kind==='ambient' ? pick([1,1,2]) : pick([1,2,2,3])));
    }
    for (let i=0; i<n; ++i) if (!add(true)) break;
    if (!incoming.some(isShell) && kind!=='intro') {
      // On a very narrow screen a crowded beach can require a smaller wash.
      outgoing=outgoing.filter((s,i)=>!isShell(s) || i===0);
      const available=shells.filter(s=>!outgoing.includes(s));
      const s=make(pick(types.filter(id=>!available.some(o=>o.id===id))));
      if (place(s,available,true)) {
        incoming.push(s); shells.push(s); root.appendChild(s.button);
      } else outgoing=outgoing.filter(s=>!isShell(s));
    }
    if (shells.filter(isShell).length-outgoing.filter(isShell).length<3) {
      const spare=max(0,shells.filter(isShell).length-3);
      outgoing=outgoing.filter((s,i)=>!isShell(s) || i<spare);
    }
    reachFinds();
    for (const s of incoming) {
      s.button.inert = true;
      s.button.style.opacity='0';
    }
  }

  function finish(now) {
    if (!wave) return;
    pending = false;
    for (const s of outgoing) s.button.remove();
    shells = shells.filter(s=>!outgoing.includes(s));
    for (const s of shells) {
      const b = s.button;
      if (!incoming.includes(s)) ++s.age;
      b.style.removeProperty('transform');
      b.style.removeProperty('opacity');
      s.image.style.removeProperty('mask-image');
      b.inert = false;
    }
    if (wave.kind==='wind' || incoming.some(s=>!isShell(s))) {
      const note=incoming.some(s=>!isShell(s)) ? '海浪送来了一只漂流瓶，点开读信。' : '';
      message.textContent = note+'冲上来'+incoming.filter(isShell).length+'枚贝壳，退潮带走'+outgoing.filter(isShell).length+'枚。';
    }
    wave=null;
    incoming=[]; outgoing=[];
    nextSwell=now+random(16,27);
    wind.removeAttribute('aria-busy');
    document.querySelector('.gust').classList.remove('run');
    setHint();
  }
  // Let the real foam and water show through the wet side of a find. The
  // mask tracks the local slope as well as the shell's own rotation.
  function submerge(s,dx=0,dy=0,turn=0) {
    const x = s.x + dx, y = s.y + dy;
    const depth = ocean.edge(x/w)*h-y;
    // Mask the image itself so a rotated conch can extend outside its
    // button without being cut off at the button's square boundary.
    const style = s.image.style;
    if (depth < -1.55*s.r) {
      if (style.maskImage) style.removeProperty('mask-image');
      return;
    }
    const slope = h*(ocean.edge((x+s.r)/w)-ocean.edge((x-s.r)/w))/(2*s.r);
    const angle = 180 + Math.atan(slope)*180/Math.PI - turn - s.rotation;
    const f = 50 + 50*depth/(s.r*(1+Math.abs(slope)));
    style.maskImage = 'linear-gradient('+angle.toFixed(1)+'deg,rgba(0,0,0,.75) '+
      (f-46).toFixed(1)+'%,rgba(0,0,0,.43) '+(f-14).toFixed(1)+'%,black '+(f+9).toFixed(1)+'%)';
  }
  function drift(s,t,arriving) {
    const u = s.x/w;
    const phase = wave.phase(u,t);
    const b = s.button;
    // Use the actual local waterline rather than a fixed travel distance.
    // Rolling friction stops a find as soon as it runs aground.
    const p = clamp(arriving ? (phase-.32*s.lag)/.98 : (phase-1-s.lag)/(.91-s.lag));
    const progress = ease(p);
    const loose = arriving ? 1-progress : progress;
    const along = sin(p*Math.PI)*s.slip;
    const dx = min(w*.087,h*.124) * (.55*wave.direction+.72*s.slip)*loose
      + along*s.r*.79;
    const front = ocean.edge((s.x+dx)/w)*h;
    const travel = max(0,s.y-front);
    const lifted = clamp((front-s.y+s.r)/s.r);
    const dy = arriving ? -travel*(1-ease((p-.82)/.18)) - h*.133*loose**2 :
      -travel*ease(p*4) - h*.128*progress + s.r*.14*lifted*(1-progress);
    const turn = s.spin*(loose+.21*sin(7*p)*p*(1-p)) + 8*along + 5*lifted;
    const visible = arriving ? ease((p-.025)/.54) : 1-ease((p-.12)/.83);
    b.inert = visible<.77 || (!arriving && p>0);
    b.style.opacity=String(visible);
    b.style.transform='translate('+dx+'px,'+dy+'px) rotate('+turn+'deg) scale('+(1-.22*loose)+')';
    submerge(s,dx,dy,turn);
  }
  function draw(now,force=false) {
    if (pending && readyForWind(now)) blow(now,false);
    if (wave && now>=wave.end) finish(now);
    ocean.draw(now,wave,force);
    for (const s of shells) {
      if (incoming.includes(s)) drift(s,now,true);
      else if (outgoing.includes(s)) drift(s,now,false);
      else submerge(s);
    }
  }
  function resize(now) {
    const oldW=w,oldH=h;
    if (oldW===root.clientWidth && oldH===root.clientHeight) return;
    finish(now);
    measure();
    ocean.resize();
    const placed=[];
    for (const s of shells) {
      const target = {x:s.x*w/oldW,y:s.y*h/oldH};
      if (placed.length<capacity && place(s,placed,false,target)) placed.push(s);
      else s.button.remove();
    }
    shells=placed;
    while (shells.filter(isShell).length<3 && add(false)) {}
    setHint();
    draw(now,true);
  }
  function readyForWind(now) {
    if (!wave) return true;
    return incoming.every(s=>wave.phase(s.x/w,now)>1.06) &&
      outgoing.every(s=>wave.phase(s.x/w,now)>1.9);
  }
  function blow(now,paused) {
    if (wave?.kind==='wind' && !paused) return;
    // A gesture during the opening or an unprompted swell takes over the
    // existing waterline after any moving finds have reached the sand.
    if (!paused && !readyForWind(now)) {
      pending = true;
      wind.setAttribute('aria-busy','true');
      return;
    }
    const continuing = Boolean(wave);
    if (wave) finish(now);
    root.classList.add('explored');
    begin(now,'wind',continuing);
    if (paused) {
      finish(now);
      draw(now,true);
    } else {
      wind.setAttribute('aria-busy','true');
      document.querySelector('.gust').classList.add('run');
    }
  }
  function frame(now) {
    if (!wave && now>=nextSwell && !root.querySelector(':focus-visible') &&
        !(matchMedia('(hover:hover)').matches && root.querySelector(':hover'))) {
      begin(now,'ambient');
    }
    draw(now);
  }
  return {init:()=>begin(0,'intro'), blow, frame, resize, finish};
};
