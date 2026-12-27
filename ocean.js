// Coastal cross-section sampled every 22 units from the painted shoreline.
// Wave height, foam and sun reflections use the same 1672 x 941 coordinates.
window.makeOcean = function makeOcean(canvas, sheet) {
  'use strict';
  const profile = [379,391,396,399,394,397,437,447,457,462,460,473,474,488,493,491,
    490,483,474,462,461,463,468,469,491,498,507,506,511,519,546,554,566,571,570,581,
    590,594,587,583,573,568,568,557,562,563,569,586,587,602,613,626,634,632,641,651,
    651,643,654,652,652,643,638,617,617,615,623,628,627,618,631,641,641,642,632,633,633];
  const W = 1672, H = 941, TAU = Math.PI * 2;
  const {sin, cos, min, max, floor} = Math;
  const coast = x => {
    const u = min(75.99, max(0, x / 22));
    const i = floor(u);
    return profile[i] + (profile[i+1] - profile[i]) * (u-i);
  };
  const ctx = canvas.getContext('2d', {alpha:false});
  const swash = document.createElement('canvas');
  swash.width = W; swash.height = H;
  const paint = swash.getContext('2d');
  let ready = false;
  let lastDraw = -1, width = 0, height = 0, startX, view, density;

  // The upper water, leading foam and a short transparent wet margin form
  // one textured surface. The beach beneath stays fixed as the wave recedes.
  function init() {
    if (!sheet.naturalWidth || ready) return;
    paint.drawImage(sheet,0,0,W,H);
    const mask = document.createElement('canvas');
    mask.width = W;
    mask.height = H;
    const alpha = mask.getContext('2d');
    for (let x=0; x<W; x+=2) {
      const line = coast(x);
      const edge = alpha.createLinearGradient(0,line+9,0,line+75);
      edge.addColorStop(0,'white');
      edge.addColorStop(.5,'rgba(255,255,255,.48)');
      edge.addColorStop(1,'transparent');
      alpha.fillStyle = edge;
      alpha.fillRect(x,0,2,H);
    }
    paint.globalCompositeOperation = 'destination-in';
    paint.drawImage(mask,0,0);
    prepareLace();
    ready = true;
    lastDraw = -1;
    draw(0);
    canvas.parentElement.classList.add('ready');
  }

  // A wave travels along the shore before reaching its full run-up. Distances
  // returned by this interface are fractions of the viewport, including when
  // the canvas crops the sides of the artwork on a portrait phone.
  const clamp = n => max(0, min(1, n));
  const smooth = n => clamp(n)**2 * (3 - 2*clamp(n));
  const base = u => coast(startX + view*u)/H;
  function newWave(start, kind, continuing=false) {
    const intro = kind === 'intro';
    const quiet = kind === 'ambient';
    const direction = Math.random() < .5 ? 1 : -1;
    const seed = Math.random()*TAU;
    const rise = (intro ? 1.35 : 1.85) + .38*Math.random();
    const fall = (intro ? 2.2 : 2.8) + .55*Math.random();
    const span = view/W;
    const delay = u => .12 + (intro ? .38 : .69)*span*(direction > 0 ? u : 1-u)
      + .085*sin(u*11*span+seed);
    const peak = u => min(.868, base(u) + (quiet ? .127 : .18+.024*span)
      + .031*sin(seed+u*9*span) + .016*cos(20*u*span-seed));
    const phase = (u,t) => {
      const dt = t - start - delay(u);
      return dt < rise ? dt/rise : 1+(dt-rise)/fall;
    };
    return { start, kind, direction, peak, phase, end:start+rise+fall+.91,
      previous: continuing ? front.slice() : null };
  }

  function ambient(x,t) {
    // Long swell and shorter cross waves. The changing phase and amplitude
    // shift the point where each successive wave starts breaking.
    const angle = .83*t - .00145*x + .42*sin(.007*x-.5*t)
      + .58*sin(.37*t+.002*x) + .25*cos(.014*x+.24*t);
    const surge = .5 + .5*sin(angle + .35*sin(angle+1.2));
    const size = 76 + 12*cos(.42*t + x*.003) + 9*sin(.011*x-.27*t);
    return -86 + size*surge + 7*sin(1.75*t+x*.009)
      + 4*sin(x*.024-t*1.91) + 2.2*cos(.067*x+t*2.53);
  }
  function level(u,t,wave) {
    const x = startX + view*u;
    let normal = coast(x) + ambient(x,t);
    if (!wave) return normal;
    if (wave.previous) {
      normal += (sample(wave.previous,u)-normal)*(1-smooth((t-wave.start)/1.7));
    }
    const p = wave.phase(u,t);
    const weight = smooth(p <= 1 ? p : 2-p);
    const wash = H*wave.peak(u) + 6*sin(x*.018+t*2.3) + 4*sin(x*.04-t*1.45);
    return normal + weight*(wash-normal);
  }

  // Keep the wet boundary separate from the foam. When the front recedes,
  // the last high-water mark lingers and then drains slowly into the sand.
  const N = 360;
  const front = new Float32Array(N+1), wet = new Float32Array(N+1);
  const lag = new Float32Array(N+1);
  const sample = (field,u) => {
    const pos = clamp(u)*N;
    const i = min(N-1,floor(pos));
    return field[i] + (field[i+1]-field[i])*(pos-i);
  };
  const edge = u => sample(front,u)/H;
  function updateFront(t, wave, dt) {
    const drain = Math.exp(-dt*.36), trail = Math.exp(-dt*2.7);
    for (let i=0; i<=N; ++i) {
      const y = level(i/N,t,wave);
      front[i] = y;
      wet[i] = y + max(0, wet[i]-y)*drain;
      lag[i] = y + max(0, lag[i]-y)*trail;
    }
  }

  // A second translucent breaker breaks up and dissolves at its own speed.
  // Only use the painted foam band, with the sand feathered to transparency.
  const lace = document.createElement('canvas');
  lace.width = W; lace.height = 110;
  const trace = lace.getContext('2d');
  function prepareLace() {
    for (let i=0;i<W;i++) {
      trace.drawImage(sheet,i,coast(i)-88,1,110,i,0,1,110);
    }
    trace.globalCompositeOperation = 'destination-in';
    const ramp = trace.createLinearGradient(0,0,0,110);
    ramp.addColorStop(0,'transparent');
    ramp.addColorStop(.42,'rgba(255,255,255,.45)');
    ramp.addColorStop(.72,'white');
    ramp.addColorStop(.8,'rgba(255,255,255,.8)');
    ramp.addColorStop(.89,'transparent');
    trace.fillStyle=ramp;
    trace.fillRect(0,0,W,110);
  }
  const sheen = document.createElement('canvas');
  sheen.width=4; sheen.height=128;
  const film = sheen.getContext('2d');
  const tint = film.createLinearGradient(0,0,0,128);
  tint.addColorStop(0,'transparent');
  tint.addColorStop(.09,'rgba(65,139,164,.18)');
  tint.addColorStop(.25,'rgba(96,141,151,.21)');
  tint.addColorStop(.72,'rgba(157,117,79,.17)');
  tint.addColorStop(.89,'rgba(184,138,99,.125)');
  tint.addColorStop(.96,'rgba(255,247,224,.065)');
  tint.addColorStop(1,'transparent');
  film.fillStyle=tint; film.fillRect(0,0,4,128);

  let seed = 7341;
  const rand = () => (seed = seed*16807 % 2147483647)/2147483647;
  // Foamy eddies have a short lifetime, are advected up the beach
  // and lose buoyancy on the backwash.
  const spray = Array.from({length: 980}, () => ({
    x: rand()*W, size: .55+2.4*rand()**3, offset: rand(), life: 1.8+rand()*2.4,
    band: rand()**2*60, speed: 5+rand()*9
  }));
  const caustics = Array.from({length:380},() => {
    const x = rand()*W;
    return {x,y:rand()*(coast(x)-155), phase:TAU*rand(), speed:1.6+rand()*2.5, r:1+rand()*3.9};
  });
  function reflections(t) {
    ctx.fillStyle = '#fffefa';
    for (const c of caustics) {
      const a = c.speed*t + c.phase;
      const flare = sin(a) + .47*cos(a*1.7);
      if (flare < .86) continue;
      ctx.globalAlpha = (flare-.86)*1.32;
      const x = c.x+7*cos(.21*a), y = c.y+6*sin(.45*a);
      ctx.beginPath();
      ctx.ellipse(x,y,c.r,.46*c.r,.38*sin(a),0,TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = .95;
    for (const b of spray) {
      const age = (t/b.life + b.offset)%1;
      const x = b.x + sin(age*4+b.offset*8)*b.speed;
      if (x<startX || x>startX+view) continue;
      const u = (x-startX)/view;
      const leading = sample(front,u);
      const remnant = sample(wet,u) - leading;
      const y = leading + remnant * age**2 - b.band - 25*(1-age)**2 + b.speed*age;
      ctx.globalAlpha = (.66-.24*age)*sin(age*Math.PI);
      ctx.beginPath();
      ctx.arc(x,y,b.size*(.5+age),0,TAU);
      if (b.size < 1.5) ctx.fill();
      else ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // A tap on open water sends a small, decaying wave packet outwards.
  // Keep the rings circular even when the artwork is cropped on a phone.
  let ripples = [];
  function ripple(x, y, now) {
    if (!ready || y/height*H >= edge(x/width)*H - 24) return;
    ripples.push({x:x/width, y:y/height, start:now});
    if (ripples.length>5) ripples.shift();
    lastDraw = -1;
  }
  function drawRipples(t) {
    ripples = ripples.filter(r => t-r.start < 1.62);
    if (!ripples.length) return;
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    for (const r of ripples) {
      const elapsed = t-r.start;
      for (let i=0;i<3;i++) {
        const age = (elapsed-i*.146)/1.32;
        if (age < 0 || age > 1) continue;
        const radius = min(116, width*.19)*Math.pow(age,.76);
        const alpha = (1-age)**1.6 * (1-.17*i);
        ctx.beginPath();
        for (let j=0;j<=80;j++) {
          const a=j/80*TAU;
          const rad=radius*(1+.018*sin(5*a+t*3)+.025*cos(7*a-t*5));
          ctx.lineTo(r.x*width+cos(a)*rad, r.y*height+sin(a)*rad+age*8);
        }
        ctx.closePath();
        ctx.strokeStyle = 'rgba(177,244,255,'+alpha*.25+')';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,247,'+alpha+')';
        ctx.lineWidth = 2.1-i*.33;
        ctx.stroke();
      }
    }
  }
  function resize() {
    const {clientWidth:w,clientHeight:h} = canvas;
    if (w === width && h === height) return;
    width = w; height = h;
    density = min(window.devicePixelRatio || 1, 1.8, 2400/max(w,h));
    canvas.width = Math.round(w*density);
    canvas.height = Math.round(h*density);
    view = W * min(1, w/(1.23*h));
    startX = (W-view)/2;
    wet.fill(0); lag.fill(0);
    lastDraw = -1;
  }
  function draw(t, wave = null, force = false) {
    if (!ready) return;
    if (!force && lastDraw >= 0 && t-lastDraw < .023) return;
    const dt = lastDraw < 0 ? 0 : max(0,t-lastDraw);
    lastDraw = t;
    updateFront(t,wave,dt);
    const cw = canvas.width, ch = canvas.height;
    ctx.setTransform(1,0,0,1,0,0);
    // This bed remains motionless even at the lowest point of a backwash.
    ctx.drawImage(sheet,startX,H*.375,view,H*.625,0,0,cw,ch);
    ctx.setTransform(1,0,0,ch/H,0,0);

    const step = max(1, Math.round(cw/810));
    for (let px=0;px<cw;px+=step) {
      const u = px/cw;
      const x = startX + u*view;
      // Longshore drift carries the surface sideways as the front turns.
      // Anchor the texture near the outer edges to avoid exposing a seam.
      const slide = 12*sin(t*.88+x*.005)+6*cos(t*.59-x*.013);
      const sourceX = x + slide*min(1,x/72,(W-x)/72);
      const shore = coast(sourceX);
      const edge = sample(front,u);
      const wetEdge = sample(wet,u);
      const distance = edge-shore;
      const w = min(step,cw-px);
      const sx = w/cw*view;

      // The deeper water rolls well ahead of the breaker. Keep most of
      // the foam band's thickness as it moves over the gently sloping bed.
      const roll = 6*sin(t*1.21+x*.007) + 3.4*sin(t*.96-x*.024);
      const shoulder = shore-164;
      const crest = shore-57;
      const a = shoulder + .65*distance + roll;
      const b = crest + .94*distance + 4.2*cos(.028*x+t*1.8);
      ctx.drawImage(swash,sourceX,0,sx,shoulder,px,-10,w,a+11);
      ctx.drawImage(swash,sourceX,shoulder,sx,107,px,a,w,b-a+1);
      ctx.drawImage(swash,sourceX,crest,sx,131,px,b,w,edge-b+74);

      const wash = wetEdge - edge;
      if (wash>1) {
        ctx.globalAlpha = min(1,wash/48);
        ctx.drawImage(sheen,px,edge-11,w,wash+23+sin(.051*x)*3);
        ctx.globalAlpha = min(.33, wash*.006);
        ctx.drawImage(lace,x,0,sx,110,px,sample(lag,u)-30,w,40);
        ctx.globalAlpha = 1;
      }
      // Separate patches of white water spill down the face of the swell.
      // Their position advances towards shore, even during backwash.
      const cycle = t*.225-.00038*x+.06*sin(.008*x+t*.45);
      const life = cycle - floor(cycle);
      const spread = .5+.5*sin(.009*x-.9*t+.71*sin(x*.017));
      const behind = 26 + (1-life)*(143+distance*.36) + 7*sin(.018*x-t);
      ctx.globalAlpha = (.08+.22*spread)*sin(Math.PI*life)**2;
      ctx.drawImage(lace,x,0,sx,110,px,edge-behind-51,w,66);
      ctx.globalAlpha = 1;
    }
    ctx.setTransform(cw/view,0,0,ch/H,-startX*cw/view,0);
    reflections(t);
    drawRipples(t);
  }
  resize();
  sheet.addEventListener('load', init,{once:true});
  if (sheet.complete) init();
  return {draw, ripple, resize, base, edge, newWave};
};
