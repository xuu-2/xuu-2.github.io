(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const beach = $('#beach'), dialog = $('#detail');
  const motion = $('#motion'), wind = $('#wind'), sound = $('#sound');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const status = $('#status');
  const ocean = window.makeOcean($('#surf'), $('#shore'));
  const surf = new Audio('assets/surf.mp3');
  surf.loop = true;
  surf.volume = .6;
  let paused = reduce.matches, listening = false, origin;
  let time = 0, last = 0, raf;
  const beachcombing = window.makeCollection(ocean,openShell);
  beachcombing.init();
  if (paused) beachcombing.finish(0);
  beach.addEventListener('pointerdown', e => {
    if (paused || e.button !== 0 || e.target !== beach) return;
    ocean.ripple(e.offsetX, e.offsetY, time);
  });
  for (let i = 0; i < 49; i++) {
    const mote = document.createElement('i');
    const x = (i * 61.807) % 100;
    const y = (i * 7.412) % (32 + x * .16);
    if (x > 22 && x < 78 && y > 14 && y < 35) continue;
    mote.style.cssText = 'left:' + x + '%;top:' + y + '%;--r:' + (7+i%6*2.3)
      + 'px;--dur:' + (2.5+i%8*.4) + 's;--delay:-' + i*1.27 + 's';
    $('#sunlight').appendChild(mote);
  }

  function frame(now) {
    if (document.hidden || dialog.open || paused) return;
    if (last) time += Math.min(.1,(now-last)/1000);
    last = now;
    beachcombing.frame(time);
    raf = requestAnimationFrame(frame);
  }
  function update() {
    cancelAnimationFrame(raf);
    const freeze = paused || dialog.open || document.hidden;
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
  window.addEventListener('resize', () => beachcombing.resize(time));
  document.addEventListener('visibilitychange', () => { update(); syncAudio(); });
  update();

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
  dialog.onclose = () => { origin.focus({preventScroll:true}); update(); };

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
