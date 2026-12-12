/* Interactive 3D for the portfolio (Three.js, physically based rendering).
   One canvas draws a background world (dust + hero crystal) and a full-width
   scene for every section. Each 3D object stands for real data: hover shows the
   details, click jumps to the matching card or opens the link.
   All content also stays in the HTML for readers, recruiters and ATS. */
import * as THREE from './vendor/three/three.module.min.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = innerWidth < 900;
const rand = (a, b) => a + Math.random() * (b - a);
const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

try { start(); } catch (e) { console.warn('3D unavailable', e); }

function start() {
  const canvas = document.createElement('canvas');
  canvas.id = 'world'; canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  const envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

  /* ---------- materials and helpers ---------- */
  const M = {
    chrome: new THREE.MeshStandardMaterial({ color: 0xdfe7ec, metalness: 1, roughness: 0.12 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9aa6ad, metalness: 1, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x14201c, metalness: 0.6, roughness: 0.35 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x111414, roughness: 0.92 }),
    cardboard: new THREE.MeshStandardMaterial({ color: 0xb98b5a, roughness: 0.85 }),
    tape: new THREE.MeshStandardMaterial({ color: 0xd8c29a, roughness: 0.35 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xf2c45a, metalness: 1, roughness: 0.18 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xe6ebef, metalness: 1, roughness: 0.15 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0xc8804a, metalness: 1, roughness: 0.22 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6 }),
    hazard: new THREE.MeshStandardMaterial({ color: 0xf5b301, roughness: 0.5, metalness: .2 }),
  };
  const glow = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  const glossy = c => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.25, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08 });
  const metalC = c => new THREE.MeshStandardMaterial({ color: c, metalness: 0.9, roughness: 0.2 });
  const glassMat = () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transmission: small ? 0 : 1, thickness: 1.2, ior: 1.5,
    transparent: true, opacity: small ? 0.4 : 1, clearcoat: 1, iridescence: 0.6, iridescenceIOR: 1.3,
    attenuationColor: new THREE.Color(0x4ade9b), attenuationDistance: 2.5, envMapIntensity: 2.2 });
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cyl = (rt, rb, h, m, seg = 32) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  const parcel = s => { const g = new THREE.Group(); const w = s * 1.3, h = s, d = s * 0.9;
    g.add(box(w, h, d, M.cardboard), box(w * 1.002, h * 1.004, d * 0.18, M.tape), box(w * 0.18, h * 1.006, d * 1.004, M.tape)); g.userData.h = h; return g; };
  const label = (text, { h = 0.28, color = '#ffffff', bg = 'rgba(8,18,15,.8)', border = null, weight = 700 } = {}) => {
    const fs = 64, c = document.createElement('canvas'), x = c.getContext('2d');
    x.font = `${weight} ${fs}px Inter, Arial, sans-serif`;
    const w = Math.ceil(x.measureText(text).width + fs * 0.9), H = Math.ceil(fs * 1.55);
    c.width = w; c.height = H; x.font = `${weight} ${fs}px Inter, Arial, sans-serif`;
    if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(2, 2, w - 4, H - 4, H / 2); x.fill(); if (border) { x.strokeStyle = border; x.lineWidth = 4; x.stroke(); } }
    x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, H / 2 + 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
    s.scale.set(h * w / H, h, 1); s.renderOrder = 10; return s;
  };
  const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const halo = (color, size, op = .5) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(size, size, 1); return s; };
  const lights = (scene, a = 0x4ade9b, b = 0x60a5fa) => {
    scene.environment = envTex;
    scene.add(new THREE.AmbientLight(0xffffff, 0.25));
    const k = new THREE.DirectionalLight(0xffffff, 2.4); k.position.set(4, 7, 6); scene.add(k);
    const r1 = new THREE.PointLight(a, 34, 22, 1.6); r1.position.set(-4, 2, 3); scene.add(r1);
    const r2 = new THREE.PointLight(b, 28, 22, 1.6); r2.position.set(4, -1, 3); scene.add(r2);
  };
  // a glowing grid floor, used to give each scene a ground
  const gridFloor = (color, size = 16, y = 0, op = .35) => {
    const g = new THREE.GridHelper(size, size * 2, color, color);
    g.material.transparent = true; g.material.opacity = op; g.material.depthWrite = false; g.position.y = y; return g;
  };
  // what a 3D object means: tip text + what happens on click
  const go = sel => () => { const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.remove('flash3d'); void el.offsetWidth; el.classList.add('flash3d'); };
  const open = url => () => { window.open(url, url.startsWith('mailto:') ? '_self' : '_blank', 'noopener'); };
  const nth = (sel, i) => $$(sel)[i];

  /* ---------- pointer ---------- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth * 2 - 1; mouse.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  /* =================== BACKGROUND: dust + hero crystal =================== */
  const bg = new THREE.Scene();
  bg.fog = new THREE.FogExp2(0x06100d, 0.05);
  lights(bg);
  const cam = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 120);
  cam.position.set(0, 0, 10);
  const TAN = Math.tan(THREE.MathUtils.degToRad(17.5));
  const halfW = z => TAN * cam.aspect * (10 - z);
  const VIS = 2 * 10 * TAN;
  const span = () => Math.max(1, document.documentElement.scrollHeight / innerHeight) * VIS * 0.6 + 10;
  const dustN = small ? 500 : 1300, dGeo = new THREE.BufferGeometry(), dp = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) { dp[i * 3] = rand(-12, 12); dp[i * 3 + 1] = rand(-span(), 6); dp[i * 3 + 2] = rand(-14, 3); }
  dGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dMat = new THREE.PointsMaterial({ color: 0x4ade9b, size: 0.035, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending });
  bg.add(new THREE.Points(dGeo, dMat));
  const hero = new THREE.Group();
  const crystal = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 0), glassMat());
  const coreMat = glow(0x4ade9b);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 2), coreMat);
  const coreLight = new THREE.PointLight(0x4ade9b, 18, 8, 2);
  const hHalo = halo(0x4ade9b, 6.5, .5); hHalo.position.z = -1.2;
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.045, 24, 160), M.chrome);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.025, 16, 160), M.chrome);
  ring1.rotation.x = 1.2; ring2.rotation.x = 1.75; ring2.rotation.y = 0.5;
  hero.add(hHalo, crystal, core, coreLight, ring1, ring2);
  const sats = [];
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16), i % 2 ? M.chrome : coreMat); hero.add(s); sats.push({ s, r: i % 2 ? 2.45 : 2.05, ring: i % 2 ? ring2 : ring1, a: i * 1.05 }); }
  // hero now lives in its own interactive scene (builders.hero)
  const heroBase = { x: 0, y: 0, z: 0 };
  const placeHero = () => {
    if (small) { hero.scale.setScalar(0.55); heroBase.z = -6; heroBase.x = halfW(-6) * 0.62; heroBase.y = 3.3; }
    else { hero.scale.setScalar(1.15); heroBase.z = -2.5; heroBase.x = halfW(-2.5) * 0.5; heroBase.y = 0.15; }
  };
  placeHero();
  let heroSpin = 0, drag = null;
  const heroEl = document.querySelector('.hero');
  heroEl && heroEl.addEventListener('pointerdown', e => { if (e.target.closest('a,button,input,textarea')) return; drag = e.clientX; });
  addEventListener('pointerup', () => { drag = null; });
  addEventListener('pointermove', e => { if (drag !== null) { heroSpin += (e.clientX - drag) * 0.01; drag = e.clientX; } }, { passive: true });

  /* =================== SECTION SCENES =================== */
  // each builder returns { scene, camera, update(t, st), picks: [{ obj, title, text, act }] }
  const builders = {

    /* Hero — glass core with your headline data orbiting it as moons */
    hero() {
      const FIT = 9.2;
      const s = new THREE.Scene(); lights(s, 0x4ade9b, 0x60a5fa);
      const g = new THREE.Group(); s.add(g); s.add(gridFloor(0x4ade9b, 30, -2.6, .22));
      const cMat = glassMat();
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 0), cMat);
      const cg = glow(0x4ade9b); const cc = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 2), cg);
      const cl = new THREE.PointLight(0x4ade9b, 22, 9, 2);
      const hh = halo(0x4ade9b, 6.5, .55); hh.position.z = -1.2;
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.035, 24, 220), M.chrome); r1.rotation.x = 1.42;
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.022, 16, 220), M.chrome); r2.rotation.x = 1.5; r2.rotation.y = 0.28;
      hh.position.z = -1.5; hh.scale.set(13, 13, 1);
      g.add(hh);                                              // portrait is the whole background now; rings/moons removed
      /* your portrait, rebuilt from thousands of 3D tiles */
      const portrait = new THREE.Group(); g.add(portrait);
      const N = small ? 96 : 140, SIZE = 7.0, cell = SIZE / N;
      const tile = new THREE.BoxGeometry(cell * .86, cell * .86, cell * .86);
      const pmat = new THREE.MeshStandardMaterial({ roughness: .5, metalness: .05, envMapIntensity: 1.1 });
      let inst = null; const P = []; const dummy = new THREE.Object3D();
      const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), pray = new THREE.Raycaster(), pv = new THREE.Vector2(), hit = new THREE.Vector3();
      let ptr = null, born = null;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.drawImage(img, 0, 0, N, N);
        const d = x.getImageData(0, 0, N, N).data, pts = [];
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const u = (i + .5) / N - .5, v = (j + .5) / N - .5, rr = Math.hypot(u, v);
          if (rr > .485) continue;
          const k = (j * N + i) * 4, r = d[k] / 255, gg = d[k + 1] / 255, b = d[k + 2] / 255;
          pts.push([u, v, r, gg, b, .2126 * r + .7152 * gg + .0722 * b, rr, Math.atan2(v, u)]);
        }
        inst = new THREE.InstancedMesh(tile, pmat, pts.length);
        const col = new THREE.Color();
        pts.forEach((p, n) => {
          col.setRGB(p[2], p[3], p[4], THREE.SRGBColorSpace); inst.setColorAt(n, col);
          // start on an organised swirl: each tile begins on a spiral arm matching its angle
          const arm = p[7] + p[6] * 9, rad = 5 + p[6] * 10;
          P.push({ tx: p[0] * SIZE, ty: -p[1] * SIZE, tz: p[5] * 0.6, sx: Math.cos(arm) * rad, sy: Math.sin(arm) * rad * .55, sz: -4 - p[6] * 6,
            delay: p[6] * 2.4 + rand(0, .2), dist: p[6], rx: rand(-4, 4), ry: rand(-4, 4) });
        });
        inst.instanceColor.needsUpdate = true; inst.frustumCulled = false; born = null;
        portrait.add(inst);
      };
      img.src = 'me-3d.jpg?v=1';
      const data = [
        ['AI exam platform', '1,280 users', 0x4ade9b, 'Old problem: costly, English-only exam prep. I built Aspirants Way, a free AI-powered platform on web, Android and iOS in three languages.', '#achievements .inno:nth-of-type(1)', r1, 0.0],
        ['AI news checks', 'daily', 0xfbbf24, 'Old problem: current affairs full of errors and opinion. My AI pipeline verifies and filters them every day before publishing.', '#achievements .inno:nth-of-type(2)', r2, 0.0],
        ['Smart Starter', 'IoT', 0x38bdf8, 'Old problem: village transformers overloaded by motors starting together. My starter and gateway start them one by one.', '#achievements .inno:nth-of-type(3)', r1, 2.1],
        ['3D/VR planning', 'build right', 0xa78bfa, 'Old problem: buildings planned on paper, mistakes found after spending. I plan in true-scale 3D/VR with full costing first.', '#achievements .inno:nth-of-type(4)', r2, 2.1],
        ['+20% sales', 'data-led', 0x2dd4bf, 'Old problem: a restaurant run on gut feel. A data-led turnaround on my GM placement: +20% sales, −15% time, −15% cost.', '#achievements .inno:nth-of-type(5)', r1, 4.2],
        ['7 apps', '260 releases', 0xf472b6, 'I lead by building: 3 web apps, 2 APIs and 2 mobile apps designed, built and run solo, with 260 versioned releases.', '#summary .lead-style', r2, 4.2]];
      const picks = [], moons = [];
      data.forEach(([v, n, c, text, target, ring, a0]) => {
        const m = new THREE.Group();
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 40, 28), glossy(c)); m.add(ball);
        const hl = halo(c, 1.1, .45); m.add(hl);
        const l = label(v, { h: 0.26, border: hex(c) }); l.position.y = 0.44; m.add(l);
        moons.push({ m, ring, a: a0, r: ring === r1 ? 2.75 : 3.45 });   // kept for reference, not shown
      });
      picks.push({ obj: portrait, title: 'Jagapathi Nayak Banoth', text: 'Tech-led operations manager, product founder and AI-first innovator in Manchester. Click to see how I lead.', act: go('#summary') });
      let spin = 0, dragX = null;
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80); camera.position.set(0, 0.4, 10.5); camera.lookAt(0, 0, 0);
      return { scene: s, camera, picks, fit: FIT, fixedZoom: true,
        onDown(e) { dragX = e.clientX; }, onMove(e) { ptr = e; if (dragX !== null) { spin += (e.clientX - dragX) * 0.01; dragX = e.clientX; } }, onUp() { dragX = null; },
        update(t, st) {
          spin *= 0.94;
          cr.rotation.y += 0.004 + spin * 0.05; cr.rotation.x += 0.002; cc.scale.setScalar(1 + Math.sin(t * 2) * 0.07); hh.material.opacity = .45 + Math.sin(t * 2) * .1;
          r1.rotation.z += 0.0025; r2.rotation.z -= 0.0018;
          for (const o of moons) {
            if (st.hoverObj !== o.m) o.a += (st.dt || .016) * (o.ring === r1 ? 0.35 : 0.22);
            o.m.position.set(Math.cos(o.a) * o.r, Math.sin(o.a) * o.r, 0).applyEuler(o.ring.rotation);
          }
          g.rotation.y = mouse.x * 0.12 + spin * 0.2; g.rotation.x = mouse.y * 0.06; g.position.y = 0;
          if (inst) {
            // where the cursor touches the portrait, in the portrait's own space
            let lx = 99, ly = 99;
            if (ptr) { const r = st.el.getBoundingClientRect(); if (ptr.clientX >= r.left && ptr.clientX <= r.right && ptr.clientY >= r.top && ptr.clientY <= r.bottom) {
              pv.set((ptr.clientX - r.left) / r.width * 2 - 1, -((ptr.clientY - r.top) / r.height) * 2 + 1); pray.setFromCamera(pv, camera);
              portrait.updateMatrixWorld(); const inv = portrait.matrixWorld.clone().invert(); const ro = pray.ray.clone().applyMatrix4(inv);
              if (ro.intersectPlane(plane, hit)) { lx = hit.x; ly = hit.y; } } }
            if (born === null) born = t + 0.3;                      // start the fly-in once the photo is ready
            const t0 = born;
            for (let n = 0; n < P.length; n++) {
              const q = P[n], k = ease((t - t0 - q.delay) / 1.6), ik = 1 - k;
              const dx = q.tx - lx, dy = q.ty - ly, push = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 1.1);
              const wave = Math.sin(t * 1.8 - q.dist * 16) * 0.035 * k;
              dummy.position.set(q.sx * ik + q.tx * k + dx * push * 0.25, q.sy * ik + q.ty * k + dy * push * 0.25, q.sz * ik + (q.tz + wave + push * push * 0.9) * k);
              dummy.rotation.set(q.rx * ik + push * 1.2, q.ry * ik + push * 0.8, 0);
              dummy.scale.setScalar(0.35 + 0.65 * k);
              dummy.updateMatrix(); inst.setMatrixAt(n, dummy.matrix);
            }
            inst.instanceMatrix.needsUpdate = true;
          }
        } };
    },

    /* 01 Summary — three interlocking rings: Operations · Product · AI */
    summary() {
      const FIT = 4.8;
      const s = new THREE.Scene(); lights(s, 0x4ade9b, 0xa78bfa);
      const g = new THREE.Group(); s.add(g); s.add(gridFloor(0x4ade9b, 20, -2.2, .18));
      const defs = [
        ['Operations', 0x4ade9b, [-0.62, -0.36, 0], [0.4, 0.2, 0], 'I run real operations: Amazon fulfilment and a General Manager placement, managed with KPIs and Lean. Click to see my experience.', '#experience'],
        ['Product', 0x60a5fa, [0.62, -0.36, 0], [-0.4, -0.3, 0.3], 'I turn problems into products: Aspirants Way, Smart Starter and 3D/VR planning. Click to see the innovations.', '#achievements'],
        ['AI', 0xa78bfa, [0, 0.62, 0], [0.9, 0, -0.2], 'I automate the repetitive with AI: Gemini, OpenAI and DeepSeek pipelines in production. Click to see my skills.', '#skills']];
      const picks = [];
      const rings = defs.map(([name, c, p, r, text, target]) => {
        const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.14, 40, 160), metalC(c));
        m.position.set(...p); m.rotation.set(...r); g.add(m);
        const l = label(name, { h: 0.32, border: hex(c) }); l.position.set(p[0] * 2.4, p[1] * 2.2 + (name === 'AI' ? 0.25 : -0.3), 0.6); g.add(l);
        picks.push({ obj: m, title: name, text, act: go(target) });
        return m;
      });
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 24), glow(0xffffff)), halo(0xffffff, 1.8, .4));
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60); camera.position.set(0, 0.2, 7.6); camera.lookAt(0, 0, 0);
      return { scene: s, camera, picks, fit: FIT, update(t) { g.rotation.y = Math.sin(t * .4) * .5 + mouse.x * .4; g.rotation.x = Math.sin(t * .3) * .15 + mouse.y * .2; rings.forEach((r, i) => { r.rotation.z += 0.004 * (i + 1); }); } };
    },

    /* 02 Achievements — one glossy bar per KPI, grows when you arrive */
    achievements() {
      const FIT = 9.6;
      const s = new THREE.Scene(); lights(s, 0x2dd4bf, 0x60a5fa);
      const g = new THREE.Group(); s.add(g); g.add(gridFloor(0x2dd4bf, 14, 0, .4));
      const base = box(8.6, 0.1, 2.0, M.dark); base.position.y = -0.05; g.add(base);
      const kpis = $$('#achievements .kpi');
      const data = [['1,280', 'users', 2.4, 0x4ade9b], ['71,972', 'questions', 2.9, 0x2dd4bf], ['260', 'releases', 2.0, 0x22d3ee], ['7', 'apps', 1.4, 0x38bdf8],
        ['+20%', 'sales', 1.7, 0x60a5fa], ['−15%', 'order time', 1.3, 0x818cf8], ['−15%', 'op. cost', 1.3, 0xa78bfa], ['£20k+', 'suppliers', 1.55, 0xf472b6]];
      const picks = [];
      const bars = data.map(([v, n, h, c], i) => {
        const x = -3.6 + i * 1.03;
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1, 0.62), glossy(c)); b.position.set(x, 0, 0); g.add(b);
        const top = label(v, { h: 0.34, border: hex(c) }); g.add(top);
        const name = label(n, { h: 0.2, color: '#d6efe9', bg: null, weight: 600 }); name.position.set(x, -0.28, 0.85); g.add(name);
        const card = kpis[i];
        picks.push({ obj: b, title: v + ' ' + n, text: card ? card.querySelector('span').textContent + '. Click to jump to it.' : '', act: go(card) });
        return { b, top, h, x };
      });
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60); camera.position.set(0, 2.6, 9.6); camera.lookAt(0, 1.0, 0);
      return { scene: s, camera, picks, fit: FIT, update(t, st) {
        bars.forEach((o, i) => { const k = ease((t - st.seenAt - i * 0.12) / 1.2); const h = Math.max(0.02, o.h * k); o.b.scale.y = h; o.b.position.y = h / 2; o.top.position.set(o.x, h + 0.32, 0); o.top.material.opacity = k; });
        g.rotation.y = -0.25 + Math.sin(t * .35) * .15 + mouse.x * .2; } };
    },

    /* 03 Experience — conveyor: each parcel is a role, scanned as it passes */
    experience() {
      const FIT = 9.8;
      const s = new THREE.Scene(); lights(s, 0x60a5fa, 0xf5b301);
      const g = new THREE.Group(); s.add(g); g.add(gridFloor(0x60a5fa, 18, 0, .25));
      const L = 9;
      const belt = box(L, 0.08, 1.3, M.rubber); belt.position.y = 0.7; g.add(belt);
      for (const z of [-0.72, 0.72]) { const r = box(L, 0.18, 0.08, M.hazard); r.position.set(0, 0.72, z); g.add(r); }
      for (let i = 0; i < 20; i++) { const r = cyl(0.07, 0.07, 1.4, M.chrome, 16); r.rotation.x = Math.PI / 2; r.position.set(-L / 2 + 0.25 + i * (L - 0.5) / 19, 0.6, 0); g.add(r); }
      for (const x of [-3.9, -1.3, 1.3, 3.9]) for (const z of [-0.65, 0.65]) { const l = box(0.08, 0.6, 0.08, M.steel); l.position.set(x, 0.3, z); g.add(l); }
      const arch = new THREE.Group(); g.add(arch);
      for (const z of [-0.9, 0.9]) { const p = box(0.14, 1.6, 0.14, M.hazard); p.position.set(0, 1.45, z); arch.add(p); }
      const topBar = box(0.32, 0.18, 1.95, M.dark); topBar.position.set(0, 2.25, 0); arch.add(topBar);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.4), beamMat); beam.rotation.y = Math.PI / 2; beam.position.set(0, 1.45, 0); arch.add(beam);
      const scanLight = new THREE.PointLight(0x60a5fa, 6, 4, 2); scanLight.position.set(0, 2, 0); arch.add(scanLight);
      [['Inbound', -3.2], ['Scan', 0], ['Outbound', 3.2]].forEach(([t, x]) => { const l = label(t, { h: 0.26, border: '#f5b301' }); l.position.set(x, 2.85, 0); g.add(l); });
      const jobs = $$('#experience .job');
      const roles = [['Amazon MAN1', 'Warehouse Associate, Amazon MAN1 Manchester. Sep 2024 – present, zero safety incidents.', 0],
        ['Amazon DXM2', 'Started at Amazon DXM2, then a voluntary transfer to MAN1 in July 2025.', 0],
        ['Double Zero', 'General Manager Intern (MBA placement): +20% sales, −15% order time, −15% cost.', 1],
        ['Aspirants Way', 'Founder & Full-Stack Developer: live on web, Android and iOS.', 2]];
      const picks = [];
      const parcels = Array.from({ length: 6 }, (_, i) => {
        const p = parcel(rand(0.5, 0.62)); p.userData.off = i / 6; p.rotation.y = rand(-0.15, 0.15); g.add(p);
        const r = roles[i % roles.length];
        if (i < roles.length) { const l = label(r[0], { h: 0.2, border: '#f5b301' }); l.position.y = p.userData.h / 2 + 0.22; p.add(l); picks.push({ obj: p, title: r[0], text: r[1] + ' Click for details.', act: go(jobs[r[2]]) }); }
        return p;
      });
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60); camera.position.set(2.6, 3.6, 9.6); camera.lookAt(0, 1.2, 0);
      const st0 = { hover: null };
      return { scene: s, camera, picks, fit: FIT, st0, update(t, st) {
        let flash = 0;
        const speed = st.hover ? 0 : 0.07;                       // hovering a parcel stops the belt
        st.belt = (st.belt || 0) + speed * (st.dt || 0.016);
        for (const p of parcels) {
          const u = (st.belt + p.userData.off) % 1; const x = -L / 2 + 0.45 + u * (L - 0.9);
          p.position.set(x, 0.74 + p.userData.h / 2, 0);
          if (Math.abs(x) < 0.5) flash = 1;
        }
        beamMat.opacity = .25 + flash * .45; scanLight.intensity = 4 + flash * 10; beamMat.color.set(flash ? 0x4ade9b : 0x60a5fa);
        g.rotation.y = -0.15 + mouse.x * .18 + Math.sin(t * .25) * .06; } };
    },

    /* 04 Projects — turntable: phone (app), elevated shed, circuit board */
    projects() {
      const FIT = 7.6;
      const s = new THREE.Scene(); lights(s, 0xa78bfa, 0x4ade9b);
      const g = new THREE.Group(); s.add(g); s.add(gridFloor(0xa78bfa, 20, -0.17, .2));
      const table = cyl(3.1, 3.2, 0.16, M.dark, 96); table.position.y = -0.08; g.add(table);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.03, 12, 160), glow(0xa78bfa)); rim.rotation.x = Math.PI / 2; g.add(rim);
      const phone = new THREE.Group();
      const sh = new THREE.Shape(); const W = .9, H = 1.85, R = .14, x0 = -W / 2, y0 = -H / 2;
      sh.moveTo(x0 + R, y0); sh.lineTo(x0 + W - R, y0); sh.quadraticCurveTo(x0 + W, y0, x0 + W, y0 + R); sh.lineTo(x0 + W, y0 + H - R); sh.quadraticCurveTo(x0 + W, y0 + H, x0 + W - R, y0 + H);
      sh.lineTo(x0 + R, y0 + H); sh.quadraticCurveTo(x0, y0 + H, x0, y0 + H - R); sh.lineTo(x0, y0 + R); sh.quadraticCurveTo(x0, y0, x0 + R, y0);
      const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4, curveSegments: 12 }), new THREE.MeshStandardMaterial({ color: 0x1a1d22, metalness: .8, roughness: .25 }));
      body.geometry.center(); phone.add(body);
      const sc = document.createElement('canvas'); sc.width = 360; sc.height = 740; const x = sc.getContext('2d');
      x.fillStyle = '#08130f'; x.fillRect(0, 0, 360, 740);
      const gr = x.createLinearGradient(0, 0, 360, 200); gr.addColorStop(0, '#16a36a'); gr.addColorStop(1, '#2563eb'); x.fillStyle = gr; x.beginPath(); x.roundRect(18, 40, 324, 170, 22); x.fill();
      x.fillStyle = '#fff'; x.font = '700 30px Inter, Arial'; x.fillText('Aspirants Way', 38, 92); x.font = '500 19px Inter, Arial'; x.fillText('Government exam prep', 38, 124);
      x.font = '800 44px Inter, Arial'; x.fillText('1,280', 38, 186); x.font = '500 17px Inter, Arial'; x.fillText('active aspirants', 172, 184);
      [['Daily current affairs', '#4ade9b', .82], ['Mock tests · 37 exams', '#60a5fa', .64], ['71,972 questions', '#a78bfa', .9], ['English · Hindi · Telugu', '#f472b6', .5]].forEach(([tx, c, p], i) => {
        const y = 240 + i * 110; x.fillStyle = '#10201b'; x.beginPath(); x.roundRect(18, y, 324, 92, 18); x.fill();
        x.fillStyle = '#e8f1ee'; x.font = '600 20px Inter, Arial'; x.fillText(tx, 36, y + 36); x.fillStyle = '#1f3a32'; x.beginPath(); x.roundRect(36, y + 56, 288, 12, 6); x.fill(); x.fillStyle = c; x.beginPath(); x.roundRect(36, y + 56, 288 * p, 12, 6); x.fill();
      });
      const stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace; stex.anisotropy = 8;
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(.82, 1.72), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false })); screen.position.z = 0.061; phone.add(screen);
      phone.scale.setScalar(1.15); phone.position.set(0, 1.25, 0.8); g.add(phone);
      const shed = new THREE.Group();
      for (const px of [-0.7, 0, 0.7]) for (const pz of [-0.45, 0.45]) { const p = cyl(0.045, 0.045, 0.9, M.steel, 12); p.position.set(px, 0.45, pz); shed.add(p); }
      const floor = box(1.6, 0.06, 1.05, new THREE.MeshStandardMaterial({ color: 0x8a8f86, roughness: .6, metalness: .2 })); floor.position.y = 0.92; shed.add(floor);
      for (const px of [-0.7, 0, 0.7]) for (const pz of [-0.45, 0.45]) { const p = cyl(0.035, 0.035, 0.7, M.steel, 10); p.position.set(px, 1.3, pz); shed.add(p); }
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x5b8f7a, metalness: .7, roughness: .3, side: THREE.DoubleSide });
      for (const sgn of [-1, 1]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.66), roofMat); r.rotation.x = -Math.PI / 2 + sgn * 0.5; r.position.set(0, 1.78, sgn * 0.29); shed.add(r); }
      const ramp = box(1.2, 0.03, 0.25, M.steel); ramp.rotation.z = 0.75; ramp.position.set(1.15, 0.45, 0.2); shed.add(ramp);
      shed.scale.setScalar(1.1); shed.position.set(2.15, 0, -0.2); shed.rotation.y = -0.5; g.add(shed);
      const pcb = new THREE.Group();
      const board = box(1.5, 0.05, 1.05, new THREE.MeshStandardMaterial({ color: 0x0c5c3c, roughness: .55, metalness: .1 })); board.position.y = 0.4; pcb.add(board);
      const mod = box(0.55, 0.06, 0.4, M.silver); mod.position.set(-0.3, 0.46, -0.15); pcb.add(mod);
      for (let i = 0; i < 3; i++) { const ch = box(0.22, 0.05, 0.22, new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .5 })); ch.position.set(0.25 + (i % 2) * 0.3, 0.45, -0.2 + i * 0.2); pcb.add(ch); }
      for (let i = 0; i < 10; i++) { const pin = box(0.04, 0.03, 0.06, M.gold); pin.position.set(-0.6 + i * 0.13, 0.44, 0.45); pcb.add(pin); }
      const ant = cyl(0.02, 0.02, 0.6, M.dark, 8); ant.position.set(-0.62, 0.72, -0.4); pcb.add(ant);
      const ledMat = glow(0x4ade9b); const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), ledMat); led.position.set(0.6, 0.45, 0.35); pcb.add(led);
      for (const [px, pz] of [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]]) { const st = cyl(0.03, 0.03, 0.38, M.gold, 8); st.position.set(px, 0.19, pz); pcb.add(st); }
      pcb.scale.setScalar(1.15); pcb.position.set(-2.15, 0, -0.1); pcb.rotation.y = 0.5; g.add(pcb);
      [['Aspirants Way', [0, 2.75, 0.8]], ['Elevated shed', [2.15, 2.45, -0.2]], ['Smart Starter', [-2.15, 1.35, -0.1]]].forEach(([t, p]) => { const l = label(t, { h: 0.28, border: '#a78bfa' }); l.position.set(...p); g.add(l); });
      const proj = $$('#projects .proj');
      const picks = [
        { obj: phone, title: 'Aspirants Way app', text: 'Live on web, Android and iOS: 1,280 active aspirants, 71,972 questions, 37 exams. Click to open the project.', act: go(proj[0]) },
        { obj: shed, title: 'Elevated goat & poultry shed', text: '75×50 ft steel shed planned as a true-scale 3D/VR model with full costing. Click to open the live 3D model.', act: open('https://jagapathinayak.github.io/gaot-shed/') },
        { obj: pcb, title: 'Smart Starter (in design)', text: 'ESP32-S3 motor starter with LoRa gateway to protect village transformers from overload. Click for details.', act: go(document.querySelector('#projects .proj-upcoming')) }];
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60); camera.position.set(0, 3.2, 9.4); camera.lookAt(0, 0.95, 0);
      return { scene: s, camera, picks, fit: FIT, update(t, st) { if (!st.hover) st.turn = (st.turn || 0) + (st.dt || .016) * .35; g.rotation.y = Math.sin(st.turn || 0) * 0.45 + mouse.x * .25; ledMat.color.setHSL(.4, 1, .5 + Math.sin(t * 6) * .2); } };
    },

    /* 05 Skills — neural network: inputs are my operations skills, middle is my tech, outputs are results */
    skills() {
      const FIT = 9.4;
      const s = new THREE.Scene(); lights(s, 0xfbbf24, 0x4ade9b);
      const g = new THREE.Group(); s.add(g);
      const names = [
        ['Warehouse ops', 'Health & safety', 'KPIs', 'Lean · 5S', 'Leadership'],
        ['React', 'Flutter', 'Node.js', 'MongoDB', 'Redis', 'Cloud Run', 'Docker'],
        ['Gemini', 'OpenAI', 'DeepSeek', 'LiveKit', 'Socket.io', 'Stripe', 'Twilio'],
        ['Safety', 'Speed', 'Cost', 'Growth']];
      const kinds = ['Operations skill', 'Tech stack', 'AI & integrations', 'Outcome'];
      const nodes = [], picks = [], meshes = [];
      names.forEach((col, li) => {
        const arr = [];
        col.forEach((nm, i) => {
          const p = new THREE.Vector3(-3 + li * 2, (i - (col.length - 1) / 2) * 0.62, rand(-0.4, 0.4));
          const m = new THREE.Mesh(new THREE.SphereGeometry(li === 0 || li === 3 ? 0.15 : 0.12, 28, 20), li === 0 || li === 3 ? M.gold : glossy(0xfbbf24));
          m.position.copy(p); g.add(m); arr.push(p); meshes.push(m);
          if (li === 0 || li === 3) { const l = label(nm, { h: 0.2, border: '#fbbf24' }); l.position.set(p.x + (li === 0 ? -0.95 : 0.8), p.y, p.z); g.add(l); }
          picks.push({ obj: m, title: nm, text: kinds[li] + '. Click to see the full skills list.', act: go(li === 0 || li === 3 ? '#skills .skills' : '#tech-skills') });
        });
        nodes.push(arr);
      });
      const edges = [], pos = [];
      for (let li = 0; li < nodes.length - 1; li++) for (const a of nodes[li]) for (const b of nodes[li + 1]) { edges.push([a, b]); pos.push(a.x, a.y, a.z, b.x, b.y, b.z); }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const lineMat = new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: .2 });
      g.add(new THREE.LineSegments(lg, lineMat));
      const pm = glow(0xfff1c2);
      const pulses = Array.from({ length: 34 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), pm); g.add(m); return { m, e: edges[Math.floor(Math.random() * edges.length)], t: Math.random() }; });
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60); camera.position.set(0, 0.1, 9.4);
      return { scene: s, camera, picks, fit: FIT, update(t, st) {
        const fast = st.hover ? 0.035 : 0.015;                  // hovering a skill speeds the signals up
        for (const p of pulses) { p.t += fast; if (p.t > 1) { p.t = 0; p.e = edges[Math.floor(Math.random() * edges.length)]; } p.m.position.lerpVectors(p.e[0], p.e[1], p.t); }
        lineMat.opacity = st.hover ? .38 : .2;
        g.rotation.y = Math.sin(t * .3) * .35 + mouse.x * .25; g.rotation.x = mouse.y * .12; } };
    },

    /* 06 Education — graduation cap over the degrees (books) */
    education() {
      const FIT = 6.6;
      const s = new THREE.Scene(); lights(s, 0xf472b6, 0x60a5fa);
      const g = new THREE.Group(); s.add(g); g.add(gridFloor(0xf472b6, 16, 0, .2));
      const edus = $$('#education .edu');
      const picks = [];
      [[0x1e3a8a, 2.3, 'MBA with Professional Placement', 'University of Central Lancashire, 2022 – 2024, 70%.', 0],
       [0x7f1d1d, 2.1, 'Bachelor of Commerce', 'Osmania University (City College), 2018 – 2022, 70%.', 1],
       [0x14532d, 2.2, 'Intermediate (BiPC)', 'Telangana State Model School, 2016 – 2018, 85%.', 2]].forEach(([c, w, title, text, k], i) => {
        const b = new THREE.Group(); const cover = box(w, 0.32, 1.5, new THREE.MeshStandardMaterial({ color: c, roughness: .5, metalness: .1 }));
        const pages = box(w - 0.08, 0.26, 1.42, M.white); pages.position.x = 0.03; b.add(cover, pages);
        const band = box(0.06, 0.33, 1.51, M.gold); band.position.x = -w / 2 + 0.25; b.add(band);
        b.position.set(rand(-0.1, 0.1), 0.16 + i * 0.33, 0); b.rotation.y = rand(-0.25, 0.25); g.add(b);
        picks.push({ obj: b, title, text: text + ' Click for details.', act: go(edus[k]) });
      });
      const cap = new THREE.Group();
      cap.add(box(2.1, 0.06, 2.1, new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: .45, metalness: .2 })));
      const skull = cyl(0.62, 0.7, 0.5, new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: .5 }), 48); skull.position.y = -0.27; cap.add(skull);
      const btn = cyl(0.08, 0.08, 0.05, M.gold, 20); btn.position.y = 0.05; cap.add(btn);
      const tassel = new THREE.Group(); const cord = cyl(0.015, 0.015, 1.0, M.gold, 8); cord.rotation.z = Math.PI / 2; cord.position.x = 0.5; tassel.add(cord);
      const drop = cyl(0.015, 0.015, 0.55, M.gold, 8); drop.position.set(1.0, -0.27, 0); tassel.add(drop);
      const fr = cyl(0.03, 0.09, 0.28, M.gold, 16); fr.position.set(1.0, -0.62, 0); tassel.add(fr);
      tassel.position.y = 0.06; tassel.rotation.y = -0.75; cap.add(tassel);
      cap.position.y = 2.15; cap.rotation.z = 0.12; g.add(cap);
      picks.push({ obj: cap, title: 'MBA graduate', text: 'MBA with an eight-month professional placement as General Manager Intern. Click for details.', act: go(edus[0]) });
      const l1 = label('MBA · UCLan', { h: 0.28, border: '#f472b6' }); l1.position.set(-2.0, 2.2, 0.6); g.add(l1);
      const l2 = label('BCom · Osmania', { h: 0.24, border: '#f472b6' }); l2.position.set(2.1, 0.5, 0.8); g.add(l2);
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60); camera.position.set(0, 2.3, 8.6); camera.lookAt(0, 1.2, 0);
      return { scene: s, camera, picks, fit: FIT, update(t) { cap.position.y = 2.15 + Math.sin(t * 1.3) * 0.12; cap.rotation.y = t * 0.5; tassel.rotation.z = Math.sin(t * 2) * 0.12; g.rotation.y = mouse.x * .3 + Math.sin(t * .3) * .2; } };
    },

    /* 07 Training — one medal per certificate */
    training() {
      const FIT = 8.6;
      const s = new THREE.Scene(); lights(s, 0x38bdf8, 0xfbbf24);
      const g = new THREE.Group(); s.add(g); s.add(gridFloor(0x38bdf8, 20, -1.3, .3));
      const certs = $$('#training .certs li');
      const defs = [['Warehouse Ops', M.gold, 0x38bdf8], ['Cross-dept Ops', M.silver, 0x4ade9b], ['Food Safety', M.gold, 0xf472b6], ['Placement', M.silver, 0xa78bfa], ['Tally', M.bronze, 0xfbbf24]];
      const picks = [];
      const medals = defs.map(([t, mat, rc], i) => {
        const m = new THREE.Group();
        const disc = cyl(0.55, 0.55, 0.08, mat, 64); disc.rotation.x = Math.PI / 2; m.add(disc);
        const inner = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.03, 12, 64), mat); inner.position.z = 0.045; m.add(inner);
        const star = new THREE.Mesh(new THREE.CircleGeometry(0.2, 5), mat); star.position.z = 0.05; star.rotation.z = Math.PI / 2; m.add(star);
        const rib = new THREE.MeshStandardMaterial({ color: rc, roughness: .55, side: THREE.DoubleSide });
        for (const sg of [-1, 1]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1.0), rib); r.position.set(sg * 0.18, 0.95, -0.02); r.rotation.z = sg * 0.32; m.add(r); }
        const x = -3.6 + i * 1.8; m.position.set(x, 0.1, 0); g.add(m);
        const l = label(t, { h: 0.22, border: '#38bdf8' }); l.position.set(x, -0.85, 0.3); g.add(l);
        const li = certs[i];
        picks.push({ obj: m, title: li ? li.querySelector('b').textContent : t, text: (li ? li.querySelector('span').textContent : '') + '. Click to see all certifications.', act: go(li) });
        return m;
      });
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60); camera.position.set(0, 0.5, 9.4);
      return { scene: s, camera, picks, fit: FIT, update(t, st) { medals.forEach((m, i) => { const hov = st.hoverObj === m; m.rotation.y = hov ? m.rotation.y * 0.85 : Math.sin(t * 1.1 + i * 1.3) * 1.1; m.position.y = 0.1 + Math.sin(t * 1.4 + i) * 0.08 + (hov ? 0.2 : 0); }); g.rotation.y = mouse.x * .2; } };
    },

    /* 08 Contact — globe, Manchester pin and a paper plane */
    contact() {
      const FIT = 5.8;
      const s = new THREE.Scene(); lights(s, 0x4ade9b, 0x818cf8);
      const g = new THREE.Group(); s.add(g);
      const R = 1.55;
      const globe = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), new THREE.MeshPhysicalMaterial({ color: 0x0b1f3a, metalness: .3, roughness: .25, clearcoat: 1 }));
      g.add(globe);
      const lp = [], r3 = R * 1.003;
      for (let lat = -60; lat <= 60; lat += 30) { const r = r3 * Math.cos(lat * Math.PI / 180), y = r3 * Math.sin(lat * Math.PI / 180); for (let i = 0; i < 64; i++) { const a = i / 64 * 6.283, b = (i + 1) / 64 * 6.283; lp.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(b) * r, y, Math.sin(b) * r); } }
      for (let lon = 0; lon < 180; lon += 30) { const th = lon * Math.PI / 180; const p = u => [Math.cos(u) * Math.cos(th) * r3, Math.sin(u) * r3, Math.cos(u) * Math.sin(th) * r3]; for (let i = 0; i < 64; i++) lp.push(...p(i / 64 * 6.283), ...p((i + 1) / 64 * 6.283)); }
      const lgeo = new THREE.BufferGeometry(); lgeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
      globe.add(new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({ color: 0x818cf8, transparent: true, opacity: .3 })));
      const ll = (lat, lon, r) => { const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180; return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th)); };
      const mp = ll(53.48, -2.24, R);
      const pin = new THREE.Group();
      const stem = cyl(0.02, 0.02, 0.38, M.chrome, 8); stem.position.y = 0.19; pin.add(stem);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), glow(0x4ade9b)); head.position.y = 0.42; pin.add(head);
      const ph = halo(0x4ade9b, 0.9, .7); ph.position.y = 0.42; pin.add(ph);
      pin.position.copy(mp); pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), mp.clone().normalize()); globe.add(pin);
      const face = -Math.atan2(mp.x, mp.z);
      const tag = label('Manchester, UK', { h: 0.3, border: '#4ade9b' }); tag.position.set(0, 1.95, 0.9); g.add(tag);
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .5, -.32, 0, -.25, 0, 0, -.25, 0, 0, .5, 0, 0, -.25, .32, 0, -.25, 0, 0, .5, 0, -.1, -.25, 0, 0, -.25], 3)); pg.computeVertexNormals();
      const plane = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, side: THREE.DoubleSide })); plane.scale.setScalar(1.3); g.add(plane);
      const trailN = 40, tp = new Float32Array(trailN * 3), tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3));
      g.add(new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35 })));
      const axis = new THREE.Vector3(1, 0, 0);
      const orbit = a => new THREE.Vector3(Math.cos(a) * 2.4, Math.sin(a * 2) * 0.35 + 0.3, Math.sin(a) * 2.4).applyAxisAngle(axis, 0.35);
      const picks = [
        { obj: pin, title: 'Email me', text: 'jagapathibanoth6@gmail.com · based in Manchester, UK. Click to write an email.', act: open('mailto:jagapathibanoth6@gmail.com') },
        { obj: plane, title: 'Send a message', text: 'Click to jump to the contact form.', act: go('#contact .form') },
        { obj: globe, title: 'Open to roles across the UK', text: 'Operations and people-leadership roles in Manchester and nationwide. Click to email me.', act: open('mailto:jagapathibanoth6@gmail.com') }];
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60); camera.position.set(0, 0.6, 8.4); camera.lookAt(0, 0.2, 0);
      return { scene: s, camera, picks, fit: FIT, update(t, st) {
        globe.rotation.y = face + Math.sin(t * .35) * .55; globe.rotation.x = 0.2;
        if (st.hoverObj !== plane) st.fly = (st.fly || 0) + (st.dt || .016) * .8;
        const a = st.fly || 0; plane.position.copy(orbit(a)); plane.lookAt(orbit(a + 0.05));
        for (let i = 0; i < trailN; i++) { const w = orbit(a - i * 0.03); tp[i * 3] = w.x; tp[i * 3 + 1] = w.y; tp[i * 3 + 2] = w.z; } tg.attributes.position.needsUpdate = true;
        head.scale.setScalar(1 + Math.sin(t * 4) * .15 + (st.hoverObj === pin ? .5 : 0)); g.rotation.y = mouse.x * .2; } };
    },
  };

  /* ---------- attach scenes to stages ---------- */
  const stages = $$('.stage[data-scene]').map(el => {
    const make = builders[el.dataset.scene]; if (!make) return null;
    try { const o = make(); o.el = el; o.seenAt = Infinity; o.hover = null; o.hoverObj = null; el.classList.add('live'); return o; } catch (e) { console.warn('scene', el.dataset.scene, e); return null; }
  }).filter(Boolean);

  /* ---------- interaction: hover tooltips, click actions ---------- */
  const tip = document.createElement('div'); tip.className = 'tip3d'; tip.setAttribute('role', 'status'); document.body.appendChild(tip);
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const rootOf = (st, o) => { while (o) { const p = st.picks.find(k => k.obj === o); if (p) return p; o = o.parent; } return null; };
  const pickAt = (st, e) => {
    const r = st.el.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, st.camera);
    const hits = ray.intersectObjects(st.picks.map(p => p.obj), true);
    for (const h of hits) { const p = rootOf(st, h.object); if (p) return p; }
    return null;
  };
  const setHover = (st, p, e) => {
    if (st.hover !== p) {
      if (st.hover) st.hover.obj.scale.multiplyScalar(1 / 1.08);
      if (p) p.obj.scale.multiplyScalar(1.08);
      st.hover = p; st.hoverObj = p ? p.obj : null;
    }
    st.el.style.cursor = p ? 'pointer' : '';
    if (p && e) {
      tip.innerHTML = `<b>${p.title}</b><span>${p.text}</span>`;
      const w = 280, x = Math.min(innerWidth - w - 12, e.clientX + 16), y = Math.min(innerHeight - 120, e.clientY + 16);
      tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.classList.add('on');
    } else tip.classList.remove('on');
  };
  stages.forEach(st => {
    st.el.addEventListener('pointermove', e => setHover(st, pickAt(st, e), e));
    st.el.addEventListener('pointerleave', () => setHover(st, null));
    st.el.addEventListener('click', e => { const p = pickAt(st, e); if (p) { setHover(st, null); p.act(); } });
    if (st.onDown) { st.el.addEventListener('pointerdown', e => st.onDown(e)); addEventListener('pointermove', e => st.onMove(e), { passive: true }); addEventListener('pointerup', () => st.onUp()); }
  });
  addEventListener('scroll', () => tip.classList.remove('on'), { passive: true });

  /* ---------- background accent follows the section ---------- */
  const secs = $$('.sec');
  const accent = new THREE.Color(0x4ade9b), accentT = new THREE.Color(0x4ade9b);
  const pickAccent = () => {
    const mid = innerHeight / 2; let f = null;
    for (const s of secs) { const r = s.getBoundingClientRect(); if (r.top < mid && r.bottom > mid) { f = s; break; } }
    const v = f ? getComputedStyle(f).getPropertyValue('--sa').trim() : '';
    if (v) { const [r, g, b] = v.split(',').map(Number); accentT.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); } else accentT.set(0x4ade9b);
  };
  addEventListener('scroll', pickAccent, { passive: true }); pickAccent();
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); placeHero(); });


  /* ---------- per-section colour worlds, painted behind everything ---------- */
  const THEMES = {
    top: ['#0b3a2c', '#020a08', '#4ade9b', 1], summary: ['#07301f', '#020d09', '#4ade9b', 0], achievements: ['#04303a', '#020e12', '#2dd4bf', 1],
    experience: ['#0e1d33', '#050a14', '#f5b301', 0.6], projects: ['#1d1142', '#08051a', '#a78bfa', 0],
    skills: ['#2e2006', '#0e0902', '#fbbf24', 1], education: ['#330c27', '#10030c', '#f472b6', 0],
    training: ['#052a40', '#020f18', '#38bdf8', 1], contact: ['#0e1340', '#03051a', '#818cf8', 0],
  };
  const bandMat = new THREE.ShaderMaterial({
    uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, grid: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, gx: { value: .7 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform vec3 a; uniform vec3 b; uniform vec3 c; uniform float grid; uniform vec2 res; uniform float gx;
      void main(){
        vec3 col = mix(b, a, smoothstep(0.0, 1.0, vUv.y));
        vec2 p = vUv * res; float d = distance(p, vec2(res.x * gx, res.y - min(res.y, 900.) * .38));
        col += c * 0.22 * exp(-d * d / (2.0 * pow(min(res.x, 1100.) * .32, 2.)));
        if (grid > 0.) { vec2 g = abs(fract(p / 46.) - .5); float l = 1. - smoothstep(0., .03, min(g.x, g.y)); col += c * l * .07 * grid * smoothstep(0., .5, 1. - vUv.y); }
        float edge = smoothstep(0., 60., p.y) * smoothstep(0., 60., res.y - p.y); col = mix(col * .55, col, edge);
        gl_FragColor = vec4(col, 1.);
      }`, depthTest: false, depthWrite: false });
  bandMat.toneMapped = false;
  const bandScene = new THREE.Scene(); const bandQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bandMat); bandQuad.frustumCulled = false; bandScene.add(bandQuad);
  const bandCam = new THREE.Camera();
  const themed = $$('.hero, .sec').filter(s => THEMES[s.id]).map(el => ({ el, th: THEMES[el.id] }));
  const paintBands = (W, H) => {
    for (const { el, th } of themed) {
      const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) continue;
      const top = r.top - 1, bot = r.bottom + 1;
      bandMat.uniforms.a.value.set(th[0]); bandMat.uniforms.b.value.set(th[1]); bandMat.uniforms.c.value.set(th[2]); bandMat.uniforms.grid.value = th[3];
      bandMat.uniforms.res.value.set(W, bot - top); bandMat.uniforms.gx.value = el.querySelector('.sh-l') ? .3 : .7;
      renderer.setViewport(0, H - bot, W, bot - top); renderer.setScissor(0, Math.max(0, H - bot), W, Math.min(H, bot) - Math.max(0, top));
      renderer.setScissorTest(true); renderer.render(bandScene, bandCam);
    }
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  };
  document.documentElement.classList.add('themed');

  /* ---------- render loop ---------- */
  const clock = new THREE.Clock();
  let camY = 0, last = 0;
  const frame = () => {
    if (!reduced) requestAnimationFrame(frame);
    if (document.hidden) return;
    const t = clock.getElapsedTime(), dt = Math.min(0.05, t - last); last = t;
    mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
    const W = innerWidth, H = innerHeight;
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.clear();
    paintBands(W, H);

    const max = Math.max(1, document.documentElement.scrollHeight - H);
    camY += (-(scrollY / max) * (span() - 10) - camY) * 0.08;
    cam.position.set(mouse.x * 0.6, camY - mouse.y * 0.35, 10); cam.lookAt(mouse.x * 0.15, camY - mouse.y * 0.1, 0);
    accent.lerp(accentT, 0.05); dMat.color.copy(accent); coreMat.color.copy(accent); coreLight.color.copy(accent); hHalo.material.color.copy(accent);
    hero.visible = scrollY < H * 0.85;
    if (hero.visible) {
      heroSpin *= 0.95;
      crystal.rotation.y += 0.004 + heroSpin * 0.05; crystal.rotation.x += 0.002;
      core.scale.setScalar(1 + Math.sin(t * 2) * 0.06); hHalo.material.opacity = .45 + Math.sin(t * 2) * .1;
      ring1.rotation.z += 0.003; ring2.rotation.z -= 0.002;
      hero.rotation.y = mouse.x * 0.35; hero.rotation.x = mouse.y * 0.2;
      for (const s of sats) { s.a += 0.01; s.s.position.set(Math.cos(s.a) * s.r, Math.sin(s.a) * s.r, 0).applyEuler(s.ring.rotation); }
      hero.position.set(heroBase.x, heroBase.y + Math.sin(t * 0.8) * 0.12, heroBase.z);
    }
    renderer.render(bg, cam);

    renderer.setScissorTest(true);
    for (const st of stages) {
      const r = st.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || r.width < 4 || r.height < 4) continue;
      if (st.seenAt === Infinity && r.top < H * 0.75) st.seenAt = t;
      // clip to the visible part of the screen (stages are full width)
      const x = Math.max(0, r.left), w = Math.min(W, r.right) - x;
      renderer.setViewport(r.left, H - r.bottom, r.width, r.height);
      renderer.setScissor(x, Math.max(0, H - r.bottom), w, Math.min(H, r.bottom) - Math.max(0, r.top));
      renderer.clearDepth();
      const cm = st.camera; cm.aspect = r.width / r.height;
      // frame the model on the side opposite the section title
      const wide = r.width > 900;
      const side = st.el.closest('.sh-l') ? -1 : 1;
      if (wide) cm.setViewOffset(r.width, r.height, -side * r.width * 0.22, 0, r.width, r.height); else cm.clearViewOffset();
      // zoom so the model's width fits the free side of the section (desktop) or the full width (phone)
      const visW = 2 * cm.position.length() * TAN * cm.aspect, avail = wide ? 0.5 : 0.94;
      cm.zoom = Math.min(wide ? 1.1 : 1, visW * avail / (st.fit || 6));
      if (st.fixedZoom) { if (wide) cm.zoom = 1.0; else { cm.zoom = cm.aspect * 0.95; cm.setViewOffset(r.width, r.height, 0, r.height / 2 - r.width * 0.58, r.width, r.height); } }
      cm.updateProjectionMatrix();
      st.dt = dt; st.update(t, st);
      renderer.render(st.scene, cm);
    }
  };
  frame();
  if (reduced) addEventListener('scroll', () => requestAnimationFrame(frame), { passive: true });
  document.documentElement.classList.add('webgl-on');
}
