(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const beach = $('#beach'), dialog = $('#detail'), letter = $('#letter');
  const motion = $('#motion'), wind = $('#wind'), sound = $('#sound');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const status = $('#status');
  const ocean = window.makeOcean($('#surf'), $('#shore'));
  const surf = new Audio('assets/surf.mp3');
  surf.loop = true;
  surf.volume = .6;
  let paused = reduce.matches, listening = false, origin;
  let time = 0, last = 0, raf;
  const beachcombing = window.makeCollection(ocean,openShell,readLetter);
  const crab = window.makeCrab(beach,ocean);
  const sand = window.makeSand(beach,ocean,(x,y)=>{
    if (!paused) ocean.ripple(x,y,time);
  });
  beachcombing.init();
  if (paused) beachcombing.finish(0);
  for (let i = 0; i < 49; i++) {
    const mote = document.createElement('i');
    const x = (i * 61.807) % 100;
    const y = (i * 7.412) % (32 + x * .16);
    if (x > 22 && x < 78 && y > 14 && y < 35) continue;
    mote.style.cssText = 'left:' + x + '%;top:' + y + '%;--r:' + (7+i%6*2.3)
      + 'px;--dur:' + (2.5+i%8*.4) + 's;--delay:-' + i*1.27 + 's';
    $('#sunlight').appendChild(mote);
  }

  let away = false;
  const stopped = () => away || beach.classList.contains('in-album') ||
    document.hidden || dialog.open || letter.open || paused;
  function frame(now) {
    if (stopped()) return;
    if (last) time += Math.min(.1,(now-last)/1000);
    last = now;
    beachcombing.frame(time);
    sand.frame(time);
    crab.frame(time);
    raf = requestAnimationFrame(frame);
  }
  function update() {
    cancelAnimationFrame(raf);
    const freeze = stopped();
    crab.freeze(freeze);
    beach.classList.toggle('frozen',freeze);
    motion.setAttribute('aria-pressed',String(paused));
    motion.setAttribute('aria-label',paused ? '播放海浪动画' : '暂停海浪动画');
    motion.title = motion.getAttribute('aria-label');
    last = 0;
    if (!freeze) raf = requestAnimationFrame(frame);
  }
  wind.addEventListener('click', () => beachcombing.blow(time,paused));
  function pauseMotion(stop) {
    paused = stop;
    update();
  }
  motion.onclick = () => pauseMotion(!paused);
  reduce.addEventListener('change', e => pauseMotion(e.matches));
  window.addEventListener('resize', () => {
    beachcombing.resize(time);
    sand.resize();
    crab.resize();
  });
  document.addEventListener('visibilitychange', () => { update(); syncAudio(); });
  beach.addEventListener('albumchange',update);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      const next = entry.intersectionRatio < .001;
      if (next!==away) { away=next; update(); }
    },{threshold:[0,.001]}).observe(beach);
  }
  update();

  // Grade the painted sea and sand together, leaving the paper, title and
  // individual finds legible. Each row maps RGB to one channel in sRGB.
  const times = [
    {id:'day',name:'白天',color:'#168dc8',matrix:[
      1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0]},
    {id:'sunset',name:'日落',color:'#a77196',matrix:[
      -.21,1.85,-.47,0,.04, .12,1.04,.11,0,-.20, .04,-.12,1.04,0,-.12]},
    {id:'blue',name:'蓝调',color:'#3358af',matrix:[
      .52,.54,.16,0,-.24, .30,.93,.10,0,-.30, .11,.52,.82,0,-.31]}
  ];
  const daylight=$('#daylight');
  let phase=0, current=times[0].matrix, change;
  daylight.onclick=()=>{
    cancelAnimationFrame(change);
    phase=(phase+1)%times.length;
    const target=times[phase], next=times[(phase+1)%times.length];
    const from=current, start=performance.now();
    beach.dataset.phase=target.id;
    daylight.title='切换到'+next.name;
    daylight.setAttribute('aria-label','现在是'+target.name+'，'+daylight.title);
    $('meta[name="theme-color"]').content=target.color;
    beach.classList.add('tinted');
    function paint(now) {
      const progress=paused || reduce.matches ? 1 : Math.min(1,Math.max(0,(now-start)/820));
      const ease=progress**2*(3-2*progress);
      current=from.map((v,i)=>v+(target.matrix[i]-v)*ease);
      $('#grade').setAttribute('values',current.join(' ')+' 0 0 0 1 0');
      if (progress<1) change=requestAnimationFrame(paint);
      else if (phase===0) beach.classList.remove('tinted');
    }
    paint(start);
  };

  function openShell(button,name) {
    origin = button;
    $('#collection').classList.add('explored');
    const large = $('#treasure');
    const rect = button.getBoundingClientRect();
    large.src = button.querySelector('.item img').src;
    $('#specimen').textContent = name;
    dialog.showModal();
    update();
    if (paused) return;
    const dest = large.getBoundingClientRect();
    const x = rect.left + rect.width/2 - dest.left - dest.width/2;
    const y = rect.top + rect.height/2 - dest.top - dest.height/2;
    const from = 'translate('+x+'px,'+y+'px) scale('+rect.width/dest.width+') rotate('+button.style.getPropertyValue('--rot')+')';
    large.animate([{transform:from},{transform:'none'}], {duration:460,easing:'cubic-bezier(.19,.82,.25,1)'});
    $('#specimen').animate([{opacity:0},{opacity:1}], {delay:120, duration:280, fill:'backwards'});
  }
  dialog.onclick = () => dialog.close();
  const notes=[
    '试着把一件烦心事写在浪花边，\n让海水替你擦掉它。\n一朵浪花不够，就再等一朵。',
    '今天的海风，分你一半。\n剩下那一半，\n我托它去送下一封信。',
    '你来得正好。\n小螃蟹刚刚举起了两只钳子，\n大概也想和你打个招呼。',
    '谢谢你绕路来看这片海。\n走之前，挑一枚喜欢的贝壳吧。\n下次来，看看还认不认得它。'
  ];
  function readLetter(button) {
    origin=button;
    $('#note').textContent=notes[Number(button.dataset.note)%notes.length];
    letter.showModal();
    update();
    if (!paused) $('.paper').animate([
      {opacity:0,transform:'translateY(28px) scale(.92) rotate(3deg)'},
      {opacity:1,transform:'translateY(0) scale(1) rotate(-1.5deg)'}
    ],{duration:420,easing:'cubic-bezier(.16,.8,.25,1)'});
  }
  $('#letter .close').onclick=()=>letter.close();
  letter.onclick=e=>{ if (e.target===letter) letter.close(); };
  dialog.onclose=letter.onclose=()=>{
    (origin.isConnected ? origin : wind).focus({preventScroll:true});
    update();
  };

  function syncAudio() {
    if (listening && !document.hidden) {
      surf.play().catch(e => {
        if (e.name === 'AbortError') return;
        listening = false;
        status.textContent = '暂时无法播放海浪声。';
        syncAudio();
      });
    } else surf.pause();
    sound.setAttribute('aria-pressed',String(listening));
    sound.setAttribute('aria-label',listening ? '关闭海浪声' : '播放海浪声');
    sound.title = sound.getAttribute('aria-label');
  }
  sound.onclick = () => { listening = !listening; syncAudio(); };
})();
