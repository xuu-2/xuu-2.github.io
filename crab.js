// This visitor runs on the beach clock, so dialogs and paused waves freeze it too.
window.makeCrab = function makeCrab(beach, ocean) {
  'use strict';
  const crab = document.createElement('button');
  crab.id = 'crab';
  crab.type = 'button';
  crab.hidden = true;
  crab.setAttribute('aria-label', '和小螃蟹打招呼');
  const tracks = document.createElement('div');
  tracks.className = 'crab-tracks';
  tracks.setAttribute('aria-hidden','true');
  beach.append(tracks,crab);
  crab.innerHTML = `
    <span class="crab-den"></span>
    <span class="crab-window">
      <svg viewBox="0 0 200 144" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="crab-coral" cx=".38" cy=".17" r=".85">
            <stop stop-color="#ffb272"/><stop offset=".43" stop-color="#ff7750"/>
            <stop offset=".76" stop-color="#f9513c"/><stop offset="1" stop-color="#b53638"/>
          </radialGradient>
          <radialGradient id="crab-chin" cy="1" r=".91">
            <stop stop-color="#ffe7a8"/><stop offset=".65" stop-color="#ffa363"/>
            <stop offset="1" stop-color="#ff8054" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="crab-leg" x2=".24" y2="1">
            <stop stop-color="#ff8650"/><stop offset=".5" stop-color="#eb4733"/>
            <stop offset="1" stop-color="#a92e35"/>
          </linearGradient>
          <radialGradient id="crab-iris" cx=".57" cy=".22" r=".83">
            <stop stop-color="#31213c"/><stop offset=".68" stop-color="#30182d"/>
            <stop offset="1" stop-color="#8a4342"/>
          </radialGradient>
          <g id="crab-foot">
            <path fill="url(#crab-leg)" d="M64 81Q15 65 15 95Q13 109 17 109Q23 88 31 89L60 96Z"/>
            <path fill="#ffb17a" d="M19 93Q22 78 33 82Q24 84 19 93"/>
          </g>
          <g id="crab-claw">
            <path fill="url(#crab-leg)" d="M66 88Q30 87 24 59L36 54Q44 73 60 71Z"/>
            <path fill="url(#crab-coral)" d="M29 70C3 71-4 36 13 20Q22 13 22 24Q21 35 29 40Q36 37 38 30C44 17 53 43 49 55Q46 68 29 70Z"/>
            <path fill="#ffd698" d="M10 43Q10 27 18 26Q13 31 10 43M34 42Q39 39 41 31Q45 39 34 42"/>
            <g fill="#ffe8b7"><ellipse cx="14" cy="39" rx="3" ry="6" transform="rotate(16 14 39)"/>
              <circle cx="15" cy="50" r="2"/><circle cx="39" cy="44" r="2.6"/></g>
          </g>
          <g id="crab-eye">
            <circle r="18.5" fill="url(#crab-coral)"/>
            <circle r="15" fill="#fff7e6"/>
            <ellipse cy=".9" rx="11.9" ry="13" fill="url(#crab-iris)"/>
            <circle cx="-4" cy="-4" r="4.6" fill="white"/>
            <circle cx="5" cy="5" r="2" fill="#fff2ca"/>
          </g>
        </defs>
        <g class="crab-legs">
          <use href="#crab-foot"/><use href="#crab-foot" x="7" y="13"/>
          <use href="#crab-foot" x="18" y="22"/><use href="#crab-foot" x="31" y="28"/>
        </g>
        <g class="crab-legs" transform="translate(200 -1) scale(-1 1)">
          <use href="#crab-foot"/><use href="#crab-foot" x="7" y="13"/>
          <use href="#crab-foot" x="18" y="22"/><use href="#crab-foot" x="31" y="28"/>
        </g>
        <g class="crab-face">
          <use class="crab-wave" href="#crab-claw"/>
          <use href="#crab-claw" transform="translate(198 3) scale(-.98 .98) rotate(-7 60 78)"/>
          <path fill="url(#crab-coral)" d="M45 79Q47 48 101 45C137 44 158 60 156 87Q154 123 100 123C61 123 40 109 45 79"/>
          <path fill="url(#crab-chin)" d="M50 83Q90 64 150 81Q155 120 100 120Q52 119 50 83"/>
          <g fill="#ffd18a">
            <circle cx="55" cy="75" r="2"/><circle cx="61" cy="72" r="1.4"/>
            <circle cx="143" cy="75" r="2"/><circle cx="137" cy="73" r="1.3"/>
            <ellipse cx="98" cy="53" rx="5" ry="2"/><circle cx="105" cy="56" r="1.4"/>
          </g>
          <g fill="#e33543" opacity=".8">
            <ellipse cx="67" cy="86" rx="12" ry="7"/><ellipse cx="133" cy="85" rx="12" ry="7"/>
          </g>
          <path d="M63 83l-2 4m8-4-2 4m8-4-2 4m56-5-2 4m8-4-2 4m8-4-2 4" stroke="#ffb9a4" stroke-width="2.7" stroke-linecap="round"/>
          <path d="M90 83Q100 86 110 82C111 99 91 100 90 83Z" fill="#682532" stroke="#682532" stroke-width="3" stroke-linejoin="round"/>
          <path d="M94 91Q100 85 107 90Q102 98 94 91" fill="#ff9484"/>
          <g class="crab-eyes"><use href="#crab-eye" x="76" y="54"/><use href="#crab-eye" x="124" y="52"/></g>
        </g>
      </svg>
    </span>`;
  for (let i=0;i<12;i++) {
    const grain = document.createElement('i');
    grain.style.setProperty('--dx', (i%2 ? 1 : -1)*(22+Math.random()*39)+'%');
    grain.style.setProperty('--dy', -(12+Math.random()*30)+'%');
    grain.style.animationDelay = (.23+.17*Math.random())+'s';
    crab.appendChild(grain);
  }

  const random = (lo,hi) => lo+(hi-lo)*Math.random();
  let next=4.2, now=0, route, x, y, size, start, stop, retreat, lastCheck, foot, paused;
  function obstacles() {
    const origin=beach.getBoundingClientRect();
    return [...beach.querySelectorAll('.shell,#bottle,#wind,#to-book,.hint')].filter(el =>
      el.offsetWidth && !el.matches('.explored .hint')).map(el=>{
        const box=el.getBoundingClientRect();
        box.x-=origin.left;
        box.y-=origin.top;
        return box;
      });
  }
  // Find a clear horizontal strip from either edge. The choice is limited
  // by both the scattered keepsakes and the local slope of the tide.
  function enter() {
    const w=beach.clientWidth, h=beach.clientHeight;
    const walls=obstacles();
    size=Math.max(65,Math.min(134, h*.164, 57+w*.048));
    let best=0;
    for (let attempt=0;attempt<2&&!route;attempt++) {
      if (attempt) size*=.81;
      for (const side of [1,-1]) {
        for (let row=h-size*.4-9; row>h*.46; row-=size*.15) {
          let run=Math.min(w*.38,size*random(1.45,3.1));
          for (const b of walls) {
            if (b.bottom<row-size*.4 || b.top>row+size*.4) continue;
            run=Math.min(run,(side===1 ? b.left : w-b.right)-size*.54-6);
          }
          for (let d=0;d<run+size*.5;d+=size*.16) {
            if (ocean.edge(side===1 ? d/w : 1-d/w)*h>row-size*.54) {
              run=d-size*.5;
              break;
            }
          }
          const merit=run*random(.7,1.2);
          if (run>size*.62 && merit>best) {
            route={edge:side===1 ? 0 : w,side,run,row,w,h};
            best=merit;
          }
        }
      }
    }
    if (!route) { next=now+1.4; return; }
    crab.style.width=size+'px';
    crab.hidden=false;
    crab.className='scuttling';
    start=lastCheck=now;
    stop=start+1+route.run/size*.46;
    retreat=stop+random(5.5,8.8);
    foot=size*.08;
  }
  function leave() {
    route=null;
    crab.hidden=true;
    tracks.replaceChildren();
    next=now+random(18,30);
  }
  function hide() {
    if (!route || paused || now>=retreat) return;
    retreat=now;
  }
  function frame(t) {
    if (paused) return;
    now=t;
    if (!route && t>=next) enter();
    if (!route) return;
    if (t>=retreat+1.4) { leave(); return; }
    if (t>=retreat) {
      if (crab.className!=='burrowing') crab.className='burrowing';
      return;
    }
    const {edge,side,w,h,run,row}=route;
    const p=Math.min(1,(t-start)/(stop-start));
    const distance=(run+.55*size)*(1-(1-p)**1.45)-.55*size;
    if (crab.className==='scuttling') {
      x=edge+side*distance;
      y=row+size*.023*Math.sin(28*p)*(1-p);
      crab.style.transform='translate('+x+'px,'+y+'px)';
      if (p>=1) crab.className='greeting';
    }
    if (distance>foot+size*.28) {
      const mark=document.createElement('i');
      mark.style.left=edge+side*foot+'px';
      mark.style.top=y+size*random(.13,.24)+'px';
      tracks.appendChild(mark);
      foot+=size*.155;
    }
    if (t-lastCheck>.12) {
      lastCheck=t;
      if (ocean.edge(Math.max(0,Math.min(1,x/w)))*h>y-size*.45 || obstacles().some(b =>
        b.left<x+size*.52 && b.right>x-size*.52 && b.bottom>y-size*.37 && b.top<y+size*.37)) hide();
    }
  }
  beach.addEventListener('pointermove',e=>{
    if (!route || e.pointerType!=='mouse' || e.buttons) return;
    const origin=beach.getBoundingClientRect();
    if (Math.hypot(e.clientX-origin.left-x,e.clientY-origin.top-y)<size*.76) hide();
  },{passive:true});
  crab.onclick=hide;
  return {
    frame,
    resize() { if (route) { leave(); next=now+2; } },
    freeze(value) { paused=value; }
  };
};
