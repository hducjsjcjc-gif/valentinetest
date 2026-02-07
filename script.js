// Персонализация: заменяйте тексты, пути к изображениям и музыке в index.html

// New script for the site built to spec: no audio, mobile-first, animations, particles
(function(){
  // Elements
  const views = Array.from(document.querySelectorAll('.view'));
  const startBtn = document.getElementById('start-btn');
  const progressBar = document.getElementById('progress-bar');
  const stepNum = document.getElementById('step-num');
  const particleLayer = document.getElementById('particle-layer');
  const bigHeart = document.getElementById('big-heart');
  const yesBtn = document.getElementById('yes-btn');
  const noBtn = document.getElementById('no-btn');
  const bgContainer = document.querySelector('.bg-hearts');
  const progressHeartsContainer = document.getElementById('progress-hearts');

  // Debug info to help trace why buttons might not bind
  console.log('VAL DEBUG: views=', views.length, 'startBtn=', !!startBtn, 'continueBtns=', document.querySelectorAll('.continue').length, 'likeBtns=', document.querySelectorAll('.like').length);
  console.log('VAL DEBUG: yesBtn=', !!yesBtn, 'noBtn=', !!noBtn);
  if(!startBtn) console.error('VAL ERROR: #start-btn not found in DOM');

  // Clear saved likes and session flags on each load per user request
  function clearSavedState(){
    try{
      Object.keys(localStorage).forEach(k=>{ if(k && k.indexOf('like-')===0) localStorage.removeItem(k); });
      sessionStorage.removeItem('yesScale'); sessionStorage.removeItem('noClicks'); sessionStorage.removeItem('noOffset');
      console.log('VAL DEBUG: cleared saved likes and session state');
    }catch(e){ console.warn('VAL WARN: clearing storage failed', e); }
  }
  clearSavedState();

  // Ensure main uses snap container for mobile full-screen slides
  const mainEl = document.querySelector('main'); if(mainEl) mainEl.classList.add('snap-container');

  // Tap helper: prefer touchstart on iOS, fallback to click
  function addTapListener(el, handler){ if(!el) return; let fired=false; el.addEventListener('touchstart', (e)=>{ fired=true; handler(e); }, {passive:true}); el.addEventListener('click', (e)=>{ if(fired) return; handler(e); }); }

  // FX canvas (iOS-friendly particle system)
  const fxCanvas = document.getElementById('fx-canvas'); let fxCtx=null; let fxW=0, fxH=0; let fxRaf=null;
  function initFxCanvas(){ if(!fxCanvas) return; fxCtx = fxCanvas.getContext('2d'); function resize(){ const dpr = Math.max(1, window.devicePixelRatio || 1); fxW = Math.floor(window.innerWidth); fxH = Math.floor(window.innerHeight); fxCanvas.style.width = fxW + 'px'; fxCanvas.style.height = fxH + 'px'; fxCanvas.width = Math.floor(fxW * dpr); fxCanvas.height = Math.floor(fxH * dpr); fxCtx.setTransform(dpr,0,0,dpr,0,0); } resize(); window.addEventListener('resize', resize, {passive:true}); }

  // Cinematic heart sequence (iOS Safari, canvas-only) — strict phase timings and steering physics
  function startCanvasSequence(originBtn){
    if(!fxCtx) return;
    cancelAnimationFrame(fxRaf); fxRaf = null;
    const rect = originBtn.getBoundingClientRect(); const ox = rect.left + rect.width/2; const oy = rect.top + rect.height/2;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const colors = ['#E85A6A','#FF9FB0','#FF6F91','#FFD1A9','#FFB6C1'];
    const N = 220; // particle count
    const particles = [];
    // center precisely at screen center for cinematic framing
    const center = {x: fxW/2, y: fxH/2};

    // Parametric heart contour generator (base size scaled to screen)
    const heartScale = Math.min(fxW,fxH)*0.03; // smaller heart for centered framing
    function heartPoint(t){ const x = 16*Math.pow(Math.sin(t),3); const y = -(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)); const s = heartScale; return {x: center.x + x*s, y: center.y + y*s}; }

    // Prepare targets: 78% contour, 22% volume — build symmetric contour and unique targets
    const contourCount = Math.floor(N * 0.78); const volumeCount = N - contourCount;
    const contourPts = [];
    // generate symmetric contour points (pair reflection) to enforce vertical symmetry
    let ci = 0;
    while(contourPts.length < contourCount){
      const t = (ci / Math.max(1, contourCount)) * Math.PI * 2;
      const p1 = heartPoint(t);
      const p2 = heartPoint((2*Math.PI - t));
      contourPts.push({x:p1.x,y:p1.y,role:'contour',t});
      if(contourPts.length < contourCount) contourPts.push({x:p2.x,y:p2.y,role:'contour',t:2*Math.PI - t});
      ci++;
    }
    // generate volume targets from contour points by moving them inward (keeps symmetry)
    const volumePts = [];
    for(let i=0;i<volumeCount;i++){
      const cp = contourPts[i % contourPts.length];
      const inward = 0.18 + Math.random()*0.6;
      const vx = center.x + (cp.x - center.x)*(1 - inward);
      const vy = center.y + (cp.y - center.y)*(1 - inward);
      volumePts.push({x:vx,y:vy,role:'volume'});
    }
    // combine and ensure at least N targets
    let allTargets = contourPts.concat(volumePts);
    let ai = 0;
    while(allTargets.length < N){ const base = contourPts[ai % contourPts.length]; const jitter = 4 + Math.random()*12; const ang = Math.random()*Math.PI*2; allTargets.push({x: base.x + Math.cos(ang)*jitter, y: base.y + Math.sin(ang)*jitter, role: base.role}); ai++; }
    // clamp targets to viewport and shuffle slightly to avoid banding
    function clamp(n,a,b){ return Math.max(a, Math.min(b, (isFinite(n)? n: a))); }
    allTargets = allTargets.map(t=>({ x: clamp(t.x, 0, fxW), y: clamp(t.y, 0, fxH), role: t.role }));
    for(let i=allTargets.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); const tmp = allTargets[i]; allTargets[i] = allTargets[j]; allTargets[j] = tmp; }

    // create particles spawned from a loose ring around the button (avoid center pile) — assign unique target per particle
    for(let i=0;i<N;i++){
      const tgt = allTargets[i] || { x: center.x, y: center.y, role: 'contour' };
      const mass = 0.8 + Math.random()*0.8;
      const angle = Math.random()*Math.PI*2;
      const rStart = 28 + Math.random()*72; const sx = ox + Math.cos(angle)*rStart; const sy = oy + Math.sin(angle)*rStart;
      particles.push({
        x: sx, y: sy, vx: (Math.random()-0.5)*2, vy: (Math.random()-0.5)*2, mass, tx: tgt.x, ty: tgt.y,
        attraction: 0.002 + Math.random()*0.01, damping: 0.02 + Math.random()*0.035,
        role: tgt.role, size: (tgt.role==='contour'? 3.6 + Math.random()*2.6 : 2.2 + Math.random()*1.6),
        hue: colors[Math.floor(Math.random()*colors.length)], lifeOffset: Math.random()*0.9, brightOffset: Math.random()*0.18
      });
    }

    // flag for one-time text assignment
    let textAssigned = false;

    // text target generator: rasterize text into points inside heart box
    function makeTextTargets(text){
      const bboxW = Math.max(160, Math.floor(heartScale * 32));
      const bboxH = Math.max(48, Math.floor(heartScale * 22));
      const off = document.createElement('canvas'); off.width = bboxW; off.height = bboxH;
      const ctxT = off.getContext('2d'); ctxT.fillStyle = 'black'; ctxT.fillRect(0,0,bboxW,bboxH);
      const fontSize = Math.floor(bboxH * 0.7);
      ctxT.fillStyle = 'white'; ctxT.font = `${fontSize}px Vollkorn, serif`; ctxT.textAlign = 'center'; ctxT.textBaseline = 'middle';
      ctxT.fillText(text, bboxW/2, bboxH/2);
      const img = ctxT.getImageData(0,0,bboxW,bboxH).data; const pts = [];
      const step = 6;
      for(let y=0;y<bboxH;y+=step){ for(let x=0;x<bboxW;x+=step){ const a = img[(y*bboxW + x)*4 + 3]; if(a > 128) pts.push({x: x - bboxW/2, y: y - bboxH/2}); }}
      const scale = (32 * heartScale) / bboxW; // map sampled canvas into heart-space
      return pts.map(p => ({ x: center.x + p.x * scale, y: center.y + p.y * scale }));
    }

    const startTime = performance.now();
    let last = startTime;

    // phase helper
    function phase(t){ // t in seconds
      if(t < 0.6) return 'silence';
      if(t < 1.1) return 'birth';
      if(t < 2.0) return 'explosion';
      if(t < 3.5) return 'attraction';
      if(t < 4.6) return 'contour';
      if(t < 5.6) return 'volume';
      return 'life';
    }

    // steering helper (force-based, smooth)
    function applySteering(p, dt, phaseName, elapsed){
      // compute desired vector toward target
      const dx = p.tx - p.x; const dy = p.ty - p.y; const dist = Math.hypot(dx,dy) || 0.0001;
      const normX = dx/dist; const normY = dy/dist;
      // max speed depends on phase and role
      let maxSpeed = (phaseName==='explosion')? (60/p.mass) : (phaseName==='birth'? 30/p.mass : 18/p.mass);
      if(phaseName==='life') maxSpeed = 8/p.mass;
      // desired velocity gradually approaches target direction
      const desiredVx = normX * maxSpeed; const desiredVy = normY * maxSpeed;
      // steering force = (desired - current) * attraction * factor
      const steerX = (desiredVx - p.vx) * (0.06 + p.attraction * (phaseName==='attraction'? 2.4:1.0));
      const steerY = (desiredVy - p.vy) * (0.06 + p.attraction * (phaseName==='attraction'? 2.4:1.0));
      p.vx += steerX * (1/p.mass);
      p.vy += steerY * (1/p.mass);
      // damping
      p.vx *= (1 - p.damping);
      p.vy *= (1 - p.damping);
      // integrate
      p.x += p.vx * (dt/16); p.y += p.vy * (dt/16);
      // small spring-back if overshoot during contour/volume
      if((phaseName==='contour' || phaseName==='volume') && dist < 4){ p.vx *= 0.5; p.vy *= 0.5; }
    }

    // heartbeat parameters
    const pulsePeriod = 1200; // ms ~1.2s
    const pulseAmp = 0.025; // ±2.5%

    // night-overlay & subtle stars for cinematic transition
    const stars = [];
    const starCount = Math.min(80, Math.floor((fxW*fxH)/30000));
    for(let i=0;i<starCount;i++){ stars.push({x:Math.random()*fxW, y:Math.random()*fxH, r: Math.random()*1.2+0.2, off: Math.random()*6000}); }

    let overlayTarget = 0.5; // target darkness
    function renderFrame(now){
      const elapsed = (now - startTime)/1000; const dt = Math.min(40, now - last); last = now;
      const ph = phase(elapsed);
      // clear
      fxCtx.clearRect(0,0,fxW,fxH);
      // overlay: darken screen progressively to night-sky during first 0.6s
      let overlayAlpha = 0;
      if(elapsed > 0){ const t = Math.min(1, elapsed / 0.6); overlayAlpha = overlayTarget * (1 - Math.pow(1-t,2)); }
      fxCtx.save(); fxCtx.fillStyle = `rgba(8,10,20,${overlayAlpha})`; fxCtx.fillRect(0,0,fxW,fxH); fxCtx.restore();
      // draw subtle stars (twinkle)
      fxCtx.save(); fxCtx.globalCompositeOperation = 'lighter';
      for(let si=0; si<stars.length; si++){ const s = stars[si]; const tw = 0.6 + 0.4*Math.sin((now + s.off)/1200); fxCtx.globalAlpha = tw*overlayAlpha; fxCtx.fillStyle = 'rgba(255,255,255,0.9)'; fxCtx.beginPath(); fxCtx.arc(s.x, s.y, s.r, 0, Math.PI*2); fxCtx.fill(); }
      fxCtx.restore();

      // update particles
      for(let i=0;i<particles.length;i++){
        const p = particles[i];
        // phase-driven behaviors
        if(ph === 'silence'){
          // minimal jitter
          p.x += (Math.random()-0.5)*0.2; p.y += (Math.random()-0.5)*0.2;
        } else if(ph === 'birth'){
          // small initial pop
          const a = Math.random()*Math.PI*2; const s = 24 + Math.random()*40; p.vx += Math.cos(a)*s*(0.02/p.mass); p.vy += Math.sin(a)*s*(0.02/p.mass) - (0.4 + Math.random()*0.8);
          p.x += p.vx * (dt/16); p.y += p.vy * (dt/16);
        } else if(ph === 'explosion'){
          // stronger inertia, random tumbling
          p.vx += (Math.random()-0.5)*(1.6/p.mass); p.vy += (Math.random()-0.5)*(1.6/p.mass);
          p.x += p.vx * (dt/16); p.y += p.vy * (dt/16);
        } else if(ph === 'attraction' || ph === 'contour' || ph === 'volume' || ph === 'life'){
            applySteering(p, dt, ph, elapsed);
            // If particle has reached its target, lock it to avoid drifting (fixes "fly up" bug)
            if(!p.locked){
              const dxT = p.tx - p.x; const dyT = p.ty - p.y; const dT = Math.hypot(dxT, dyT);
              if(dT < 3){ p.x = p.tx; p.y = p.ty; p.vx = 0; p.vy = 0; p.locked = true; p.damping = 0.2; }
            }
        }

        // heartbeat modulation after life phase
        if(elapsed >= 5.6){ const pulse = Math.sin((now + p.lifeOffset*400)/pulsePeriod * Math.PI*2); const scale = 1 + pulseAmp * pulse * (p.role==='contour'?1.0:0.6); const dx = p.x - center.x; const dy = p.y - center.y; p.x = center.x + dx*scale; p.y = center.y + dy*scale; }

        // draw particle with soft glow and stronger contour blur
        fxCtx.save(); fxCtx.globalCompositeOperation = 'lighter'; fxCtx.beginPath(); fxCtx.fillStyle = p.hue; fxCtx.globalAlpha = Math.max(0.6, 0.85 + p.brightOffset);
        fxCtx.shadowColor = p.hue; fxCtx.shadowBlur = p.role==='contour'?14:8; const pr = p.size * ( (elapsed>=5.6) ? (1 + 0.06*Math.sin((now + p.lifeOffset*200)/300)) : 1 ); fxCtx.arc(p.x, p.y, pr, 0, Math.PI*2); fxCtx.fill(); fxCtx.restore();
      }

      // reveal text between 6.2s and 7.0s
      if(elapsed > 6.2 && elapsed < 7.5){ const t = Math.min(1, (elapsed - 6.2)/0.8); showHeartText(t); }

      // Text morph disabled: do NOT reassign particles to form words
      // (keep particles targeting heart contour/volume only)

      // continue animation indefinitely (life mode is stable)
      fxRaf = requestAnimationFrame(renderFrame);
    }

    // start
    fxRaf = requestAnimationFrame((ts)=>{ last = ts; renderFrame(ts); });
  }

  // show text inside bigHeart container (no SVG, simple typographic reveal)
  function showHeartText(progress){
    if(!bigHeart) return; if(!bigHeart.classList.contains('show')){
      bigHeart.innerHTML = `<div class="heart-text-wrap"><div id="heart-line" class="heart-line">Я люблю тебя</div></div>`;
      bigHeart.classList.add('show');
      const el = document.getElementById('heart-line'); el.style.opacity = 0; el.style.transform = 'scale(0.94)'; el.style.transition = 'opacity .6s ease, transform .6s cubic-bezier(.2,.9,.2,1)';
      setTimeout(()=>{ el.style.opacity = 1; el.style.transform = 'scale(1)'; }, 40);
    }
  }

  // Fallback to DOM fireworks if canvas missing
  function startFallback(originBtn){ launchFireworks(originBtn); }

  // Delegated click handler to ensure yes clicks are captured even if direct binding failed
  document.addEventListener('click', (e)=>{
    const t = e.target;
    if(t && (t.id === 'yes-btn' || t.matches && t.matches('#yes-btn'))){
      console.log('VAL DELEGATE: yes clicked (delegated)');
      // mirror logic from direct handler
      if(yesBtn && yesBtn.disabled) return;
      if(yesBtn) { yesBtn.disabled = true; yesBtn.classList.add('pulse'); }
      if(noBtn) noBtn.disabled = true;
      slowBgHearts();
      startCanvasSequence(t);
    }
  });

  // Like and continue buttons setup
  const continueButtons = Array.from(document.querySelectorAll('.continue'));
  const likeButtons = Array.from(document.querySelectorAll('.like'));

  // State
  let index = 0; // current view index (0..6) - intro is 0, slides 1..5, final 6
  const totalSteps = 6; // per spec: show "Шаг X из 6"
  let bgHearts = [];
  let noOffset = parseInt(sessionStorage.getItem('noOffset') || '0', 10) || 0;

  // Yes/No logic persistence (session)
  let yesScale = parseFloat(sessionStorage.getItem('yesScale')) || 1;
  let noClicks = parseInt(sessionStorage.getItem('noClicks')) || 0;
  applyYesNoScales();

  // Helpers: show/hide views with fade
  function showView(idx){
    views.forEach(v=> v.classList.remove('visible','fade-in','fade-out'));
    const v = views.find(v=>parseInt(v.dataset.index,10)===idx);
    if(!v) return;
    v.classList.add('visible','fade-in');
    // ensure the chosen view is brought into view on mobile (smooth snap/scroll)
    try{ if(v.scrollIntoView) v.scrollIntoView({behavior:'smooth', block:'start'}); }catch(err){ /* ignore */ }
    // update progress (intro counts as step 1)
    const step = Math.min(Math.max(1, idx), totalSteps);
    stepNum.textContent = String(step);
    progressBar.style.width = ((step-1)/(totalSteps-1))*100 + '%';
    updateProgressHearts(step);
    // reveal continue button after delay
    const cont = v.querySelector('.continue'); if(cont){ setTimeout(()=> cont.classList.add('show'), 650); }
  }

  // Start (touch-friendly)
  if(startBtn) addTapListener(startBtn, ()=>{ console.log('VAL EVENT: start clicked'); index = 1; showView(index); });

  // Continue buttons advance
  continueButtons.forEach((btn, i)=> addTapListener(btn, ()=>{
    // determine current view index from DOM
    const v = btn.closest('.view'); const idx = parseInt(v.dataset.index,10); const next = Math.min(6, idx+1); index = next; showView(index);
  }));

  // Likes toggle (stored in localStorage)
  likeButtons.forEach((btn, i)=>{
    const v = btn.closest('.view'); const idx = v ? parseInt(v.dataset.index,10) : i+1;
    const key = `like-${idx}`;
    if(localStorage.getItem(key)==='1') btn.classList.add('liked');
    addTapListener(btn, ()=>{
      const liked = btn.classList.toggle('liked'); localStorage.setItem(key, liked? '1':'0');
      // spawn micro hearts from button
      const r = btn.getBoundingClientRect(); spawnMicroHearts(r.left + r.width/2, r.top + r.height/2, 4);
    });
  });

  // Apply persisted yes/no scales
  function applyYesNoScales(){
    if(yesBtn) yesBtn.style.transform = `scale(${yesScale})`;
    if(noBtn){ const noScale = Math.pow(0.5, noClicks); noBtn.style.transform = `scale(${noScale})`; if(noClicks>=5) noBtn.style.display='none'; }
  }

  // Handle No clicks per spec
  if(noBtn){
    addTapListener(noBtn, ()=>{
      noClicks += 1;
      // gentler growth per user request
      yesScale = yesScale * 1.25;
      // nudge 'no' button away so they don't overlap
      noOffset += 10; sessionStorage.setItem('noOffset', String(noOffset));
      noBtn.style.transform = `translateX(${noOffset}px) scale(${Math.pow(0.9, noClicks)})`;
      sessionStorage.setItem('yesScale', String(yesScale));
      sessionStorage.setItem('noClicks', String(noClicks));
      applyYesNoScales();
      // persist until end of session
      if(noClicks >= 5){
        // hide with dissolve
        noBtn.style.transition = 'opacity .6s ease, transform .6s ease'; noBtn.style.opacity = 0; setTimeout(()=> noBtn.style.display='none', 650);
      }
    });
    // on touchstart, spawn sad faces briefly
    noBtn.addEventListener('touchstart', (e)=> spawnSad(e), {passive:true});
  }

  // Handle Yes click: launch animation sequence
  if(yesBtn){
    addTapListener(yesBtn, ()=>{
      if(yesBtn.disabled) return; // prevent repeated triggers
      yesBtn.disabled = true; yesBtn.classList.add('pulse');
      if(noBtn) noBtn.disabled = true;
      // slow bg hearts slightly
      slowBgHearts();
      startCanvasSequence(yesBtn);
    });
  }

  // PARTICLE / FIREWORKS & HEART FORMATION
  // We'll create DOM particles (lighter weight) and animate with rAF.
  function launchFireworks(originBtn){
    console.log('VAL FIREWORKS: launchFireworks start');
    // Ensure particle layer is above content (in case stylesheet overrides)
    if(particleLayer) particleLayer.style.zIndex = 9999;
    // visible debug marker so user can see effect even if particles blend in
    const dbg = document.createElement('div'); dbg.id = 'debug-fire'; dbg.textContent = '❤'; dbg.style.position = 'fixed'; dbg.style.left = '50%'; dbg.style.top = '50%'; dbg.style.transform = 'translate(-50%,-50%)'; dbg.style.zIndex = 10000; dbg.style.fontSize = '48px'; dbg.style.color = '#ff4081'; dbg.style.pointerEvents = 'none'; document.body.appendChild(dbg); setTimeout(()=> dbg.remove(), 1800);
    const rect = originBtn.getBoundingClientRect(); const ox = rect.left + rect.width/2; const oy = rect.top + rect.height/2;
    const particles = [];
    const colors = ['#FFB6C1','#FFCCD5','#FF79B0','#FFD1DC','#FF9FB0'];
    // spawn 60 particles over ~300ms
    for(let i=0;i<60;i++){
      setTimeout(()=>{
        const el = document.createElement('div'); el.className='p-heart'; el.style.position='fixed'; el.style.left = ox+'px'; el.style.top = oy+'px'; el.style.width='14px'; el.style.height='14px'; el.style.background = colors[Math.floor(Math.random()*colors.length)]; el.style.borderRadius='6px'; el.style.opacity='1'; el.style.zIndex = 45; el.style.transform = 'translate(-50%,-50%)'; particleLayer.appendChild(el);
        const angle = Math.random()*Math.PI*2; const speed = 2 + Math.random()*4; const vx = Math.cos(angle)*speed; const vy = Math.sin(angle)*speed - (1+Math.random()*2);
        particles.push({el,x:ox,y:oy,vx,vy,life: 140 + Math.random()*80});
        // debug: mark particle spawn
        // console.log('VAL FIREWORKS: spawned particle', particles.length);
      }, i*35);
    }

    // animate particles
    let formingTriggered = false;
    function step(){
      for(let i=particles.length-1;i>=0;i--){
        const p = particles[i]; p.vy += 0.06; p.x += p.vx; p.y += p.vy; p.life--;
        p.el.style.left = p.x + 'px'; p.el.style.top = p.y + 'px'; p.el.style.opacity = Math.max(0, p.life/220);
        // small rotation/scale
        const s = 0.8 + (p.life%10)/50; p.el.style.transform = `translate(-50%,-50%) scale(${s})`;
        if(p.life <= 0){ p.el.remove(); particles.splice(i,1); }
      }
      // after many particles exist, trigger formation once
      if(!formingTriggered && particles.length > 30){ formingTriggered = true; console.log('VAL FIREWORKS: triggering formHeartFromParticles'); setTimeout(()=> formHeartFromParticles(particles), 700); }
      if(particles.length>0) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function formHeartFromParticles(existingParticles){
    console.log('VAL FORM: formHeartFromParticles start, existingParticles=', existingParticles.length);
    // compute heart contour points
    const cx = window.innerWidth/2;
    const cy = window.innerHeight/2 - 30;
    const scale = Math.min(window.innerWidth, window.innerHeight) * 0.06;
    const N = Math.max(40, existingParticles.length);
    const targets = [];
    for(let i=0;i<N;i++){
      const t = (i/N)*Math.PI*2;
      const x = 16*Math.pow(Math.sin(t),3);
      const y = -(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));
      targets.push({x: cx + x*scale, y: cy + y*scale});
    }

    // create movers array to animate toward targets
    const movers = [];
    for(let i=0;i<N;i++){
      let el;
      // reuse existing particle element if available
      if(existingParticles[i] && existingParticles[i].el && document.body.contains(existingParticles[i].el)){
        el = existingParticles[i].el;
      } else {
        el = document.createElement('div');
        el.className = 'p-heart';
        el.style.position = 'fixed';
        el.style.width = '10px';
        el.style.height = '10px';
        el.style.borderRadius = '6px';
        el.style.zIndex = 9999;
        particleLayer.appendChild(el);
        // place initially random
        el.style.left = (Math.random()*window.innerWidth) + 'px';
        el.style.top = (Math.random()*window.innerHeight) + 'px';
      }
      movers.push({el, x:parseFloat(el.style.left), y:parseFloat(el.style.top), tx:targets[i].x, ty:targets[i].y});
    }

    // animate to targets over ~2s
    let steps = 90;
    let t = 0;
    function animate(){
      t++;
      movers.forEach(m=>{
        m.x += (m.tx - m.x) * 0.12;
        m.y += (m.ty - m.y) * 0.12;
        m.el.style.left = m.x + 'px';
        m.el.style.top = m.y + 'px';
        m.el.style.opacity = Math.min(1, t/steps);
      });
      if(t < steps) requestAnimationFrame(animate);
      else {
        console.log('VAL FORM: formation complete');
        // after forming, pull background hearts to center
        pullBgHeartsToCenter();
        showBigHeart();
      }
    }
    requestAnimationFrame(animate);
  }

  function showBigHeart(){
    console.log('VAL BIGHEART: showBigHeart start');
    // create SVG heart inside bigHeart container
    bigHeart.innerHTML = `
      <svg width="320" height="320" viewBox="0 0 24 24" class="heart-svg" style="filter:drop-shadow(0 8px 20px rgba(255,64,129,0.18));"> 
        <path d="M12 21s-7.5-4.94-10-8.5C-1 6.5 4 2 7.5 5.5 9.2 7.12 12 9.5 12 9.5s2.8-2.38 4.5-4C20 2 25 6.5 22 12.5 19.5 16.06 12 21 12 21z" fill="url(#g)" stroke="#fff" stroke-width="0.6"/>
        <defs><linearGradient id="g"><stop offset="0%" stop-color="#FFB6C1"/><stop offset="100%" stop-color="#FF79B0"/></linearGradient></defs>
      </svg>
      <div class="heart-text" id="heart-text"></div>
    `;
    bigHeart.classList.add('show');
    // pulse animation using CSS
    bigHeart.style.animation = 'pulseBig 2s ease-in-out infinite';
    // typewriter text
    const msg = 'Я ЛЮБЛЮ ТЕБЯ'; const container = document.getElementById('heart-text'); container.style.opacity=0; container.style.transform='scale(0.95)';
    // show letter by letter
    let i=0; function type(){ if(i<=msg.length){ container.textContent = msg.slice(0,i); container.style.opacity=1; container.style.transform='scale(1)'; i++; setTimeout(type, 160); } else { // final screen text
        setTimeout(()=>{ const final = document.createElement('div'); final.className='final-salute'; final.textContent = 'С Днём Святого Валентина!'; final.style.textAlign='center'; final.style.marginTop='12px'; final.style.fontFamily='Vollkorn, serif'; final.style.color='#8B5A5A'; bigHeart.appendChild(final); }, 900); }
    }
    type();
  }

  // PROGRESS HEARTS
  function initProgressHearts(){
    if(!progressHeartsContainer) return;
    progressHeartsContainer.innerHTML = '';
    for(let i=1;i<=totalSteps;i++){ const ph = document.createElement('div'); ph.className='ph'; ph.dataset.step = i; progressHeartsContainer.appendChild(ph); }
  }
  function updateProgressHearts(step){ if(!progressHeartsContainer) return; const nodes = Array.from(progressHeartsContainer.children); nodes.forEach((n,i)=>{ if(i < step) n.classList.add('filled'); else n.classList.remove('filled'); }); }

  // BACKGROUND HEARTS
  function createBgHearts(){
    if(!bgContainer) return;
    const count = window.innerWidth < 420 ? 10 : 18;
    const colors = ['#ff4081','#ff79b0','#ff5252','#ff80ab'];
    bgContainer.innerHTML = '';
    bgHearts = [];
    for(let i=0;i<count;i++){
      const el = document.createElement('div'); el.className = 'bg-heart heart';
      const size = 10 + Math.random()*20; el.style.width = size + 'px'; el.style.height = size + 'px';
      el.style.left = Math.random()*100 + '%'; el.style.top = Math.random()*100 + '%';
      el.style.background = colors[Math.floor(Math.random()*colors.length)];
      el.style.transform = `rotate(${Math.random()*360}deg)`;
      const dur = 10 + Math.random()*15; el.style.animation = `${Math.random()>0.5? 'floatPathA':'floatPathB'} ${dur}s linear infinite`;
      if(Math.random()<0.35) el.classList.add('shine');
      bgContainer.appendChild(el); bgHearts.push(el);
    }
  }

  function slowBgHearts(){ bgHearts.forEach(h=>{ h.style.animationDuration = (parseFloat(getComputedStyle(h).animationDuration) * 1.8) + 's'; }); }
  function pullBgHeartsToCenter(){ const cx = window.innerWidth/2; const cy = window.innerHeight/2; bgHearts.forEach(h=>{ const r = h.getBoundingClientRect(); const lx = r.left + r.width/2; const ly = r.top + r.height/2; const dx = cx - lx; const dy = cy - ly; h.style.transition = 'transform 1.2s ease, opacity 1s ease'; h.style.transform = `translate(${dx}px, ${dy}px) scale(0.15)`; h.style.opacity = '0.9'; }); }

  // Micro hearts for likes
  function spawnMicroHearts(x,y,count=4){ const colors = ['#FFB6C1','#FF79B0','#FF4081']; for(let i=0;i<count;i++){ const h = document.createElement('div'); h.className='micro-heart'; h.style.left = x+'px'; h.style.top = y+'px'; h.style.background = colors[Math.floor(Math.random()*colors.length)]; document.body.appendChild(h); const vx = (Math.random()-0.5)*40; const vy = -60 - Math.random()*40; h.animate([{transform:`translate(${0}px,0) scale(1)`, opacity:1},{transform:`translate(${vx}px,${vy}px) scale(0.6)`, opacity:0}], {duration:700+Math.random()*300, easing:'cubic-bezier(.2,.8,.2,1)'}); setTimeout(()=>h.remove(),1200); }
  }

  // Sad faces on no hover
  function spawnSad(e){ const x = e.clientX; const y = e.clientY; const s = document.createElement('div'); s.className='sad-fly'; s.style.left = x+'px'; s.style.top = y+'px'; s.textContent='☹️'; document.body.appendChild(s); const tx = x + (Math.random()*120-60); const ty = y - 80 - Math.random()*60; s.animate([{transform:'translate(-50%,-50%)',opacity:1},{transform:`translate(${tx-x}px,${ty-y}px)`,opacity:0}], {duration:900, easing:'cubic-bezier(.2,.8,.2,1)'}); setTimeout(()=>s.remove(),1000); }

  // Cursor heart and hover hearts
  function initCursorHeart(){ if(window.matchMedia('(pointer:fine)').matches){ const c = document.createElement('div'); c.id='cursor-heart'; c.innerHTML = `<svg viewBox="0 0 24 24"><path fill="#ff79b0" d="M12 21s-7.5-4.94-10-8.5C-1 6.5 4 2 7.5 5.5 9.2 7.12 12 9.5 12 9.5s2.8-2.38 4.5-4C20 2 25 6.5 22 12.5 19.5 16.06 12 21 12 21z"/></svg>`; document.body.appendChild(c); window.addEventListener('mousemove', (ev)=>{ c.style.left = ev.clientX + 'px'; c.style.top = ev.clientY + 'px'; }); } }

  // Hover small hearts on text
  function attachHoverHearts(){ const targets = document.querySelectorAll('.text, .title, .intro-title, .brand'); targets.forEach(t=>{ t.addEventListener('touchstart', (e)=>{ const rect = t.getBoundingClientRect(); const cx = rect.left + rect.width/2; const cy = rect.top + rect.height/2; spawnMicroHearts(cx, cy, 6); }, {passive:true}); }); }

  // add simple CSS for heart pulse
  const style = document.createElement('style');
  style.textContent = `
@keyframes pulseBig {
  0% { transform: translate(-50%,-50%) scale(1); }
  50% { transform: translate(-50%,-50%) scale(1.04); }
  100% { transform: translate(-50%,-50%) scale(1); }
}
`;
  document.head.appendChild(style);

  // initial view
  // initialize UI extras
  initProgressHearts();
  createBgHearts();
  initFxCanvas();
  attachHoverHearts();
  showView(0);

  // Ensure continue buttons for intro and each view are shown when visible
  document.addEventListener('transitionend', ()=>{});

})();

/*
Notes for customization:
- Replace images under assets/photos/ with recommended 800x600 for desktop.
- Replace background audio at assets/audio/music.mp3 (MP3, 2-3 minutes recommended).
- Change secret message in script where indicated.
*/
