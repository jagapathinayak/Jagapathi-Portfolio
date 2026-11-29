/* 3D layer for the portfolio: star field, hero globe, card tilt,
   3D section entrances, skills sphere and footer name tilt.
   Decorative only: all real content stays in the HTML for readers and ATS. */
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0, active: false };
  addEventListener('pointermove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true;
    mouse.nx = e.clientX / innerWidth * 2 - 1; mouse.ny = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.active = false; });

  /* Accent colour of the section in the middle of the screen */
  const secs = $$('.sec');
  let accent = [74, 222, 155], accentT = [74, 222, 155];
  const pickAccent = () => {
    const mid = innerHeight / 2; let f = null;
    for (const s of secs) { const r = s.getBoundingClientRect(); if (r.top < mid && r.bottom > mid) { f = s; break; } }
    const v = f ? getComputedStyle(f).getPropertyValue('--sa').trim() : '';
    accentT = v ? v.split(',').map(Number) : [74, 222, 155];
  };
  addEventListener('scroll', pickAccent, { passive: true }); pickAccent();

  if (reduced) { document.documentElement.classList.add('fx-static'); return; }
  document.documentElement.classList.add('fx3d');

  const startFallback = () => {
  /* ---------- 1. 3D star field behind the whole page ---------- */
  const net = document.getElementById('net');
  if (net) {
    const ctx = net.getContext('2d');
    let W, H, pts = [];
    const DEPTH = 1600, FOV = 520;
    const size = () => {
      W = innerWidth; H = innerHeight;
      net.width = W * dpr; net.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.max(60, Math.min(150, W * H / 9000)));
      pts = Array.from({ length: n }, () => ({
        x: (Math.random() - .5) * W * 2.2, y: (Math.random() - .5) * H * 2.2, z: Math.random() * DEPTH,
        vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25
      }));
    };
    size(); addEventListener('resize', size);
    let camZ = 0, camZT = 0, lastY = scrollY, camX = 0, camY = 0;
    addEventListener('scroll', () => { camZT += (scrollY - lastY) * .9; lastY = scrollY; }, { passive: true });
    const proj = [];
    const frame = () => {
      requestAnimationFrame(frame);
      if (document.hidden) return;
      accent = accent.map((c, i) => c + (accentT[i] - c) * .05);
      const c = accent.map(Math.round).join(',');
      camZ += (camZT - camZ) * .08 + .35;            // drift forward slowly, rush with scroll
      camX += (mouse.nx * 60 - camX) * .04; camY += (mouse.ny * 40 - camY) * .04;
      ctx.clearRect(0, 0, W, H);
      proj.length = 0;
      for (const p of pts) {
        p.x += p.vx; p.y += p.vy;
        let z = ((p.z - camZ) % DEPTH + DEPTH) % DEPTH + 1;
        const s = FOV / z;
        const sx = W / 2 + (p.x - camX) * s, sy = H / 2 + (p.y - camY) * s;
        if (sx < -50 || sx > W + 50 || sy < -50 || sy > H + 50) continue;
        const depth = 1 - z / DEPTH;                    // 0 far .. 1 near
        proj.push({ sx, sy, depth, x: p.x, y: p.y, z });
      }
      ctx.lineWidth = 1;
      for (let i = 0; i < proj.length; i++) {
        const a = proj[i];
        for (let k = i + 1; k < proj.length; k++) {
          const b = proj[k];
          const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d < 260) {
            const al = (1 - d / 260) * Math.min(a.depth, b.depth) * .45;
            if (al > .01) { ctx.strokeStyle = `rgba(${c},${al})`; ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke(); }
          }
        }
        if (mouse.active) {
          const md = Math.hypot(a.sx - mouse.x, a.sy - mouse.y);
          if (md < 220) { ctx.strokeStyle = `rgba(${c},${(1 - md / 220) * .55 * (.4 + a.depth)})`; ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); }
        }
        const r = .4 + a.depth * 2.2;
        ctx.fillStyle = `rgba(${c},${.25 + a.depth * .7})`;
        ctx.beginPath(); ctx.arc(a.sx, a.sy, r, 0, 6.283); ctx.fill();
      }
    };
    requestAnimationFrame(frame);
  }

  /* ---------- 2. Rotating 3D network globe in the hero ---------- */
  const hero = document.querySelector('.hero');
  if (hero) {
    const cv = document.createElement('canvas');
    cv.className = 'globe'; cv.setAttribute('aria-hidden', 'true');
    hero.insertBefore(cv, hero.firstChild);
    const g = cv.getContext('2d');
    const N = 140, nodes = [];
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = ga * i;
      nodes.push([Math.cos(t) * r, y, Math.sin(t) * r]);
    }
    const edges = [];
    for (let i = 0; i < N; i++) for (let k = i + 1; k < N; k++) {
      const d = Math.hypot(nodes[i][0] - nodes[k][0], nodes[i][1] - nodes[k][1], nodes[i][2] - nodes[k][2]);
      if (d < .34) edges.push([i, k]);
    }
    const pulses = Array.from({ length: 14 }, () => ({ e: Math.floor(Math.random() * edges.length), t: Math.random() }));
    let W, H, cx, cy, R, visible = true, rotY = 0, rotX = -.35, velY = .0035, drag = null;
    const size = () => {
      const r = hero.getBoundingClientRect(); W = r.width; H = r.height;
      cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const wide = W > 920;
      cx = wide ? W * .74 : W * .78; cy = wide ? H * .42 : H * .16;
      cv.style.opacity = wide ? '1' : '.55';
      R = wide ? Math.min(H * .4, W * .26) : Math.min(W * .42, 210);
    };
    size(); addEventListener('resize', size);
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(hero);
    hero.addEventListener('pointerdown', e => { if (e.target.closest('a,button,.console')) return; drag = { x: e.clientX, y: e.clientY, ry: rotY, rx: rotX }; });
    addEventListener('pointerup', () => { drag = null; });
    addEventListener('pointermove', e => { if (drag) { rotY = drag.ry + (e.clientX - drag.x) * .006; rotX = Math.max(-1.2, Math.min(1.2, drag.rx + (e.clientY - drag.y) * .006)); } }, { passive: true });
    const project = (p, cyA, syA, cxA, sxA) => {
      let [x, y, z] = p;
      const x1 = x * cyA - z * syA, z1 = x * syA + z * cyA;      // rotate Y
      const y2 = y * cxA - z1 * sxA, z2 = y * sxA + z1 * cxA;    // rotate X
      const s = 2.4 / (2.4 + z2);
      return [cx + x1 * R * s, cy + y2 * R * s, z2, s];
    };
    const frame = () => {
      requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      if (!drag) { rotY += velY; rotX += ((-.35 + mouse.ny * .35) - rotX) * .02; rotY += mouse.nx * .002; }
      const c = accent.map(Math.round).join(',');
      const cyA = Math.cos(rotY), syA = Math.sin(rotY), cxA = Math.cos(rotX), sxA = Math.sin(rotX);
      const P = nodes.map(n => project(n, cyA, syA, cxA, sxA));
      g.clearRect(0, 0, W, H);
      // glow
      const grd = g.createRadialGradient(cx, cy, R * .2, cx, cy, R * 1.5);
      grd.addColorStop(0, `rgba(${c},.10)`); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, R * 1.5, 0, 6.283); g.fill();
      // orbit rings
      g.lineWidth = 1;
      for (let k = 0; k < 2; k++) {
        g.strokeStyle = `rgba(${c},${k ? .12 : .2})`; g.beginPath();
        for (let a = 0; a <= 64; a++) {
          const t = a / 64 * 6.283, rr = 1.25 + k * .22;
          const p = project([Math.cos(t) * rr, (k ? .25 : -.1) * Math.sin(t * 2) * .2, Math.sin(t) * rr], cyA, syA, cxA * (k ? .9 : 1), sxA);
          a ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
        }
        g.stroke();
      }
      // edges, dim on the back
      for (const [i, k] of edges) {
        const a = P[i], b = P[k], zf = (a[2] + b[2]) / 2;
        const al = zf < 0 ? .5 : .12;
        g.strokeStyle = `rgba(${c},${al})`; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      }
      // pulses travelling along edges
      for (const p of pulses) {
        p.t += .012; if (p.t > 1) { p.t = 0; p.e = Math.floor(Math.random() * edges.length); }
        const [i, k] = edges[p.e], a = P[i], b = P[k];
        const x = a[0] + (b[0] - a[0]) * p.t, y = a[1] + (b[1] - a[1]) * p.t;
        g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(x, y, 1.8, 0, 6.283); g.fill();
      }
      // nodes
      for (const a of P) {
        const front = a[2] < 0;
        g.fillStyle = front ? `rgba(${c},.95)` : `rgba(${c},.3)`;
        g.beginPath(); g.arc(a[0], a[1], (front ? 2.2 : 1.3) * a[3], 0, 6.283); g.fill();
      }
    };
    requestAnimationFrame(frame);
  }
  };
  const gl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
  if (!gl) startFallback();
  else setTimeout(() => { if (!document.documentElement.classList.contains('webgl-on')) startFallback(); }, 3000);

  {
    const hero = document.querySelector('.hero');
    const visible = true;
  // hero copy floats in 3D with the cursor and tips back as you scroll away
    const copy = hero.querySelector('.hero-copy');
    if (copy) {
      let t = 0;
      const loop = () => {
        requestAnimationFrame(loop);
        if (scrollY > hero.offsetHeight * 1.2) return;
        const sc = Math.min(1, scrollY / Math.max(1, hero.offsetHeight));
        t += ((fine ? mouse.nx : 0) - t) * .06;
        copy.style.transform = `perspective(1200px) rotateY(${t * 5}deg) rotateX(${sc * 16}deg) translateZ(${-sc * 120}px)`;
        copy.style.opacity = String(1 - sc * .6);
      };
      requestAnimationFrame(loop);
    }
  }


  /* ---------- 3. Cards tilt towards the cursor ---------- */
  if (fine) {
    const cards = $$('.kpi,.job,.proj,.skill,.edu,.techskills,.lp,.target,.form,.certs li,.factbar li,.hero-stats > *');
    cards.forEach(card => {
      card.classList.add('t3d');
      if (card.parentElement) card.parentElement.style.perspective = '1100px';
      let raf = 0;
      card.addEventListener('pointermove', e => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
          const max = r.height > 420 ? 3 : 9;            // big cards tilt less
          const ax = -py, ay = px, ang = Math.hypot(px, py) * max * 1.6;
          card.style.rotate = `${ay} ${ax} 0 ${ang}deg`;
          card.style.translate = '0 0 18px';
          card.style.setProperty('--lx', (px + .5) * 100 + '%');
          card.style.setProperty('--ly', (py + .5) * 100 + '%');
        });
      });
      card.addEventListener('pointerleave', () => { cancelAnimationFrame(raf); card.style.rotate = ''; card.style.translate = ''; });
    });
  }

  /* ---------- 4. Sections swing into place in 3D ---------- */
  {
    const list = $$('.sec, .factbar, .hero-stats');
    const pending = new Set();
    list.forEach(s => {
      const r = s.getBoundingClientRect();
      if (r.top > innerHeight * .9) {
        // tall sections swing less, so their tilt never spills over other content
        s.style.setProperty('--rx', Math.max(3, Math.min(14, 14 * innerHeight / Math.max(r.height, 1))).toFixed(1) + 'deg');
        s.classList.add('s3d'); pending.add(s);
      }
    });
    const check = () => {
      for (const s of pending) {
        // use layout position (offsetTop chain) so the tilt itself can't hide the trigger
        let y = 0, el = s; while (el) { y += el.offsetTop; el = el.offsetParent; }
        if (y - scrollY < innerHeight * .92) { s.classList.add('s3d-in'); pending.delete(s); }
      }
    };
    addEventListener('scroll', check, { passive: true }); addEventListener('resize', check); check();
    addEventListener('beforeprint', () => list.forEach(s => s.classList.add('s3d-in')));
  }

  /* ---------- 5. Spinning 3D sphere of technologies ---------- */
  const tech = document.getElementById('tech-skills');
  if (tech) {
    const words = ['React', 'Flutter', 'Node.js', 'MongoDB', 'Redis', 'Cloud Run', 'Docker', 'Gemini', 'OpenAI', 'DeepSeek', 'LiveKit',
      'Socket.io', 'TypeScript', 'Dart', 'Firebase', 'Stripe', 'Twilio', 'Passkeys', 'BullMQ', 'Material UI', 'Vite', 'Next.js',
      'Three.js', 'WebXR', 'ESP32', 'LoRa', 'Lean', '5S', 'KPIs', 'Excel', 'Prompting', 'Amazon SES', 'Tailwind', 'Python', 'Git', 'PCB'];
    const wrap = document.createElement('div');
    wrap.className = 'orb-wrap'; wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = '<div class="orb-copy"><p class="orb-k">Tech I use</p><h3>Built end to end, by me</h3><p class="orb-t">Web, mobile, cloud, AI and hardware. Drag the sphere to spin it.</p></div><div class="orb"></div>';
    tech.parentElement.insertBefore(wrap, tech);
    const orb = wrap.querySelector('.orb');
    const n = words.length, ga2 = Math.PI * (3 - Math.sqrt(5));
    const items = words.map((w, i) => {
      const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), t = ga2 * i;
      const el = document.createElement('span'); el.textContent = w; orb.appendChild(el);
      return { el, p: [Math.cos(t) * r, y, Math.sin(t) * r] };
    });
    let ry = 0, rx = .3, vy = .004, vx = 0, seen = false, d = null;
    new IntersectionObserver(es => { seen = es[0].isIntersecting; }).observe(wrap);
    orb.addEventListener('pointerdown', e => { d = { x: e.clientX, y: e.clientY }; orb.setPointerCapture(e.pointerId); });
    orb.addEventListener('pointermove', e => { if (!d) return; vy = (e.clientX - d.x) * .0009; vx = (e.clientY - d.y) * .0009; d = { x: e.clientX, y: e.clientY }; ry += vy * 4; rx += vx * 4; });
    orb.addEventListener('pointerup', () => { d = null; });
    const loop = () => {
      requestAnimationFrame(loop);
      if (!seen || document.hidden) return;
      if (!d) { vy += (.004 - vy) * .02; vx *= .96; ry += vy; rx += vx; }
      const R = orb.clientWidth * .42, c = accent.map(Math.round).join(',');
      const cY = Math.cos(ry), sY = Math.sin(ry), cX = Math.cos(rx), sX = Math.sin(rx);
      for (const it of items) {
        const [x, y, z] = it.p;
        const x1 = x * cY - z * sY, z1 = x * sY + z * cY;
        const y2 = y * cX - z1 * sX, z2 = y * sX + z1 * cX;
        const s = (z2 + 2) / 3;                                // 0.33 back .. 1 front
        it.el.style.transform = `translate(-50%,-50%) translate3d(${x1 * R}px,${y2 * R}px,${-z2 * R}px) scale(${.6 + s * .55})`;
        it.el.style.opacity = String(.18 + s * .82);
        it.el.style.zIndex = String(Math.round(s * 100));
        it.el.style.color = s > .7 ? '#fff' : `rgb(${c})`;
      }
    };
    requestAnimationFrame(loop);
  }

  /* ---------- 6. Footer name tilts in 3D ---------- */
  const giant = document.querySelector('.ft-giant');
  if (giant && fine) {
    const span = giant.querySelector('span');
    let tx = 0;
    const loop = () => {
      requestAnimationFrame(loop);
      const r = giant.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0) return;
      tx += (mouse.nx - tx) * .05;
      span.style.transform = `perspective(900px) rotateX(20deg) rotateY(${tx * 6}deg) scale(.96)`;
    };
    requestAnimationFrame(loop);
  }
})();
