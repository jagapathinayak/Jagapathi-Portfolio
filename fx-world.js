/* Realistic 3D for the portfolio (Three.js, physically based rendering).
   One canvas: a background world (dust + hero crystal) and a separate 3D scene
   drawn into each section's stage. Decorative only; all content stays in the HTML. */
import * as THREE from './vendor/three/three.module.min.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = innerWidth < 900;
const rand = (a, b) => a + Math.random() * (b - a);
const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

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
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  const envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

  /* ---------- shared materials and helpers ---------- */
  const M = {
    chrome: new THREE.MeshStandardMaterial({ color: 0xdfe7ec, metalness: 1, roughness: 0.12 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9aa6ad, metalness: 1, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x14201c, metalness: 0.6, roughness: 0.35 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x111414, metalness: 0, roughness: 0.92 }),
    cardboard: new THREE.MeshStandardMaterial({ color: 0xb98b5a, roughness: 0.85 }),
    tape: new THREE.MeshStandardMaterial({ color: 0xd8c29a, roughness: 0.35 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xf2c45a, metalness: 1, roughness: 0.18 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xe6ebef, metalness: 1, roughness: 0.15 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0xc8804a, metalness: 1, roughness: 0.22 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6 }),
  };
  const glow = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  const glossy = c => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.25, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08 });
  const metalC = c => new THREE.MeshStandardMaterial({ color: c, metalness: 0.9, roughness: 0.2 });
  const glassMat = () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transmission: small ? 0 : 1, thickness: 1.2, ior: 1.5,
    transparent: true, opacity: small ? 0.4 : 1, clearcoat: 1, iridescence: 0.6, iridescenceIOR: 1.3,
    attenuationColor: new THREE.Color(0x4ade9b), attenuationDistance: 2.5, envMapIntensity: 2.2 });
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cyl = (rt, rb, h, m, seg = 32) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  const parcel = s => { const g = new THREE.Group(); const w = s * 1.3, h = s, d = s * 0.9;
    g.add(box(w, h, d, M.cardboard), box(w * 1.002, h * 1.004, d * 0.18, M.tape), box(w * 0.18, h * 1.006, d * 1.004, M.tape)); g.userData.h = h; return g; };
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  const label = (text, { h = 0.28, color = '#ffffff', bg = 'rgba(8,18,15,.78)', border = null, weight = 700 } = {}) => {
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
    const r1 = new THREE.PointLight(a, 30, 20, 1.6); r1.position.set(-4, 2, 3); scene.add(r1);
    const r2 = new THREE.PointLight(b, 24, 20, 1.6); r2.position.set(4, -1, 3); scene.add(r2);
  };

  /* ---------- pointer ---------- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth * 2 - 1; mouse.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  /* =================== BACKGROUND WORLD: dust + hero crystal =================== */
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
  bg.add(hero);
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
  const builders = {

    /* 01 Summary: three interlocking rings, Operations · Product · AI */
    summary() {
      const s = new THREE.Scene(); lights(s, 0x4ade9b, 0xa78bfa);
      const g = new THREE.Group(); s.add(g);
      const defs = [['Operations', 0x4ade9b, [-0.62, -0.36, 0], [0.4, 0.2, 0]], ['Product', 0x60a5fa, [0.62, -0.36, 0], [-0.4, -0.3, 0.3]], ['AI', 0xa78bfa, [0, 0.62, 0], [0.9, 0, -0.2]]];
      const rings = defs.map(([name, c, p, r]) => {
        const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.13, 40, 160), metalC(c));
        m.position.set(...p); m.rotation.set(...r); g.add(m);
        const l = label(name, { h: 0.3, border: hex(c) });
        l.position.set(p[0] * 2.4, p[1] * 2.2 + (name === 'AI' ? 0.25 : -0.3), 0.6); g.add(l);
        return m;
      });
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 24), glow(0xffffff)), halo(0xffffff, 1.6, .35));
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50); camera.position.set(0, 0, 7.4);
      return { scene: s, camera, update(t) { g.rotation.y = Math.sin(t * .4) * .5 + mouse.x * .4; g.rotation.x = Math.sin(t * .3) * .15 + mouse.y * .2; rings.forEach((r, i) => { r.rotation.z += 0.004 * (i + 1); }); } };
    },

    /* 02 Achievements: growing 3D bar chart */
    achievements() {
      const s = new THREE.Scene(); lights(s, 0x2dd4bf, 0x60a5fa);
      const g = new THREE.Group(); s.add(g);
      const base = box(6.4, 0.12, 1.9, M.dark); base.position.y = -0.06; g.add(base);
      const data = [['0', 'incidents', 0.25, 0x4ade9b], ['+20%', 'sales', 1.7, 0x2dd4bf], ['−15%', 'order time', 1.3, 0x38bdf8], ['−15%', 'op. cost', 1.3, 0x60a5fa], ['£20k+', 'suppliers', 1.55, 0xa78bfa], ['1,280', 'aspirants', 2.4, 0xf472b6]];
      const bars = data.map(([v, n, h, c], i) => {
        const x = -2.6 + i * 1.04;
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1, 0.62), glossy(c)); b.position.set(x, 0, 0); g.add(b);
        const top = label(v, { h: 0.34, border: hex(c) }); g.add(top);
        const name = label(n, { h: 0.2, color: '#cfe0da', bg: null, weight: 600 }); name.position.set(x, -0.3, 0.8); g.add(name);
        return { b, top, h, x };
      });
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50); camera.position.set(0, 2.2, 7.8); camera.lookAt(0, 0.9, 0);
      return { scene: s, camera, update(t, st) {
        bars.forEach((o, i) => { const k = ease((t - st.seenAt - i * 0.12) / 1.2); const h = Math.max(0.02, o.h * k); o.b.scale.y = h; o.b.position.y = h / 2; o.top.position.set(o.x, h + 0.32, 0); o.top.material.opacity = k; });
        g.rotation.y = -0.3 + Math.sin(t * .35) * .18 + mouse.x * .25; } };
    },

    /* 03 Experience: conveyor belt with parcels and a scanner arch */
    experience() {
      const s = new THREE.Scene(); lights(s, 0x60a5fa, 0x4ade9b);
      const g = new THREE.Group(); s.add(g);
      const L = 8;
      const belt = box(L, 0.08, 1.2, M.rubber); belt.position.y = 0.7; g.add(belt);
      for (const z of [-0.68, 0.68]) { const r = box(L, 0.18, 0.08, M.steel); r.position.set(0, 0.72, z); g.add(r); }
      for (let i = 0; i < 18; i++) { const r = cyl(0.07, 0.07, 1.3, M.chrome, 16); r.rotation.x = Math.PI / 2; r.position.set(-L / 2 + 0.25 + i * (L - 0.5) / 17, 0.6, 0); g.add(r); }
      for (const x of [-3.4, -1.1, 1.1, 3.4]) for (const z of [-0.6, 0.6]) { const l = box(0.08, 0.6, 0.08, M.steel); l.position.set(x, 0.3, z); g.add(l); }
      const arch = new THREE.Group(); g.add(arch);
      for (const z of [-0.85, 0.85]) { const p = box(0.12, 1.5, 0.12, M.dark); p.position.set(0, 1.4, z); arch.add(p); }
      const topBar = box(0.3, 0.16, 1.85, M.dark); topBar.position.set(0, 2.15, 0); arch.add(topBar);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.3), beamMat); beam.rotation.y = Math.PI / 2; beam.position.set(0, 1.4, 0); arch.add(beam);
      const scanLight = new THREE.PointLight(0x60a5fa, 6, 4, 2); scanLight.position.set(0, 1.9, 0); arch.add(scanLight);
      [['Inbound', -2.7], ['Scan', 0], ['Outbound', 2.7]].forEach(([t, x]) => { const l = label(t, { h: 0.26, border: '#60a5fa' }); l.position.set(x, 2.75, 0); g.add(l); });
      const parcels = Array.from({ length: 6 }, (_, i) => { const p = parcel(rand(0.42, 0.6)); p.userData.off = i / 6; p.rotation.y = rand(-0.2, 0.2); g.add(p); return p; });
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60); camera.position.set(2.4, 3.4, 8.4); camera.lookAt(0, 1.1, 0);
      return { scene: s, camera, update(t) {
        let flash = 0;
        for (const p of parcels) {
          const u = (t * 0.07 + p.userData.off) % 1; const x = -L / 2 + 0.4 + u * (L - 0.8);
          p.position.set(x, 0.74 + p.userData.h / 2, 0);
          if (Math.abs(x) < 0.45) flash = 1;
        }
        beamMat.opacity = .25 + flash * .45; scanLight.intensity = 4 + flash * 10; beamMat.color.set(flash ? 0x4ade9b : 0x60a5fa);
        g.rotation.y = -0.15 + mouse.x * .2 + Math.sin(t * .25) * .08; } };
    },

    /* 04 Projects: turntable with phone, elevated shed and circuit board */
    projects() {
      const s = new THREE.Scene(); lights(s, 0xa78bfa, 0x4ade9b);
      const g = new THREE.Group(); s.add(g);
      const table = cyl(2.9, 3.0, 0.16, M.dark, 96); table.position.y = -0.08; g.add(table);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.025, 12, 160), glow(0xa78bfa)); rim.rotation.x = Math.PI / 2; g.add(rim);
      // phone with the Aspirants Way app on screen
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
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(.82, 1.72), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false }));
      screen.position.z = 0.061; phone.add(screen);
      phone.scale.setScalar(1.1); phone.position.set(0, 1.2, 0.7); g.add(phone);
      // elevated shed
      const shed = new THREE.Group();
      for (const px of [-0.7, 0, 0.7]) for (const pz of [-0.45, 0.45]) { const p = cyl(0.045, 0.045, 0.9, M.steel, 12); p.position.set(px, 0.45, pz); shed.add(p); }
      const floor = box(1.6, 0.06, 1.05, new THREE.MeshStandardMaterial({ color: 0x8a8f86, roughness: .6, metalness: .2 })); floor.position.y = 0.92; shed.add(floor);
      for (const px of [-0.7, 0, 0.7]) for (const pz of [-0.45, 0.45]) { const p = cyl(0.035, 0.035, 0.7, M.steel, 10); p.position.set(px, 1.3, pz); shed.add(p); }
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x5b8f7a, metalness: .7, roughness: .3, side: THREE.DoubleSide });
      for (const sgn of [-1, 1]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.66), roofMat); r.rotation.x = -Math.PI / 2 + sgn * 0.5; r.position.set(0, 1.78, sgn * 0.29); shed.add(r); }
      const ramp = box(1.2, 0.03, 0.25, M.steel); ramp.rotation.z = 0.75; ramp.position.set(1.15, 0.45, 0.2); shed.add(ramp);
      shed.position.set(1.95, 0, -0.2); shed.rotation.y = -0.5; g.add(shed);
      // circuit board (Smart Starter)
      const pcb = new THREE.Group();
      const board = box(1.5, 0.05, 1.05, new THREE.MeshStandardMaterial({ color: 0x0c5c3c, roughness: .55, metalness: .1 })); board.position.y = 0.4; pcb.add(board);
      const mod = box(0.55, 0.06, 0.4, M.silver); mod.position.set(-0.3, 0.46, -0.15); pcb.add(mod);
      for (let i = 0; i < 3; i++) { const ch = box(0.22, 0.05, 0.22, new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .5 })); ch.position.set(0.25 + (i % 2) * 0.3, 0.45, -0.2 + i * 0.2); pcb.add(ch); }
      for (let i = 0; i < 10; i++) { const pin = box(0.04, 0.03, 0.06, M.gold); pin.position.set(-0.6 + i * 0.13, 0.44, 0.45); pcb.add(pin); }
      const ant = cyl(0.02, 0.02, 0.6, M.dark, 8); ant.position.set(-0.62, 0.72, -0.4); pcb.add(ant);
      const ledMat = glow(0x4ade9b); const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), ledMat); led.position.set(0.6, 0.45, 0.35); pcb.add(led);
      for (const [px, pz] of [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]]) { const st = cyl(0.03, 0.03, 0.38, M.gold, 8); st.position.set(px, 0.19, pz); pcb.add(st); }
      pcb.position.set(-1.95, 0, -0.1); pcb.rotation.y = 0.5; g.add(pcb);
      [['Aspirants Way', [0, 2.5, 0.7]], ['Elevated shed', [1.95, 2.25, -0.2]], ['Smart Starter', [-1.95, 1.25, -0.1]]].forEach(([t, p]) => { const l = label(t, { h: 0.26, border: '#a78bfa' }); l.position.set(...p); g.add(l); });
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60); camera.position.set(0, 3.0, 8.2); camera.lookAt(0, 0.85, 0);
      return { scene: s, camera, update(t) { g.rotation.y = Math.sin(t * 0.35) * 0.45 + mouse.x * .25; ledMat.color.setHSL(.4, 1, .5 + Math.sin(t * 6) * .2); } };
    },

    /* 05 Skills: neural network with travelling signals */
    skills() {
      const s = new THREE.Scene(); lights(s, 0xfbbf24, 0x4ade9b);
      const g = new THREE.Group(); s.add(g);
      const layers = [5, 7, 7, 4], nodes = [];
      layers.forEach((n, li) => { const col = []; for (let i = 0; i < n; i++) { const p = new THREE.Vector3(-2.4 + li * 1.6, (i - (n - 1) / 2) * 0.55, rand(-0.5, 0.5)); const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), li === 0 || li === 3 ? M.gold : glossy(0xfbbf24)); m.position.copy(p); g.add(m); col.push(p); } nodes.push(col); });
      const edges = [], pos = [];
      for (let li = 0; li < layers.length - 1; li++) for (const a of nodes[li]) for (const b of nodes[li + 1]) { edges.push([a, b]); pos.push(a.x, a.y, a.z, b.x, b.y, b.z); }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: .22 })));
      const pm = glow(0xfff1c2);
      const pulses = Array.from({ length: 26 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), pm); g.add(m); return { m, e: edges[Math.floor(Math.random() * edges.length)], t: Math.random() }; });
      [['Operations data', -2.4, -1.75], ['Decisions', 2.4, -1.3]].forEach(([t, xx, yy]) => { const l = label(t, { h: 0.24, border: '#fbbf24' }); l.position.set(xx, yy, 0.4); g.add(l); });
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50); camera.position.set(0, 0.1, 7.6);
      return { scene: s, camera, update(t) {
        for (const p of pulses) { p.t += 0.015; if (p.t > 1) { p.t = 0; p.e = edges[Math.floor(Math.random() * edges.length)]; } p.m.position.lerpVectors(p.e[0], p.e[1], p.t); }
        g.rotation.y = Math.sin(t * .3) * .45 + mouse.x * .3; g.rotation.x = mouse.y * .15; } };
    },

    /* 06 Education: graduation cap over a stack of books */
    education() {
      const s = new THREE.Scene(); lights(s, 0xf472b6, 0x60a5fa);
      const g = new THREE.Group(); s.add(g);
      [[0x1e3a8a, 2.3], [0x7f1d1d, 2.1], [0x14532d, 2.2]].forEach(([c, w], i) => {
        const b = new THREE.Group(); const cover = box(w, 0.32, 1.5, new THREE.MeshStandardMaterial({ color: c, roughness: .5, metalness: .1 }));
        const pages = box(w - 0.08, 0.26, 1.42, M.white); pages.position.x = 0.03; b.add(cover, pages);
        const band = box(0.06, 0.33, 1.51, M.gold); band.position.x = -w / 2 + 0.25; b.add(band);
        b.position.set(rand(-0.1, 0.1), 0.16 + i * 0.33, 0); b.rotation.y = rand(-0.25, 0.25); g.add(b);
      });
      const cap = new THREE.Group();
      cap.add(box(2.1, 0.06, 2.1, new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: .45, metalness: .2 })));
      const skull = cyl(0.62, 0.7, 0.5, new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: .5 }), 48); skull.position.y = -0.27; cap.add(skull);
      const btn = cyl(0.08, 0.08, 0.05, M.gold, 20); btn.position.y = 0.05; cap.add(btn);
      const tassel = new THREE.Group(); const cord = cyl(0.015, 0.015, 1.0, M.gold, 8); cord.rotation.z = Math.PI / 2; cord.position.x = 0.5; tassel.add(cord);
      const drop = cyl(0.015, 0.015, 0.55, M.gold, 8); drop.position.set(1.0, -0.27, 0); tassel.add(drop);
      const fr = cyl(0.03, 0.09, 0.28, M.gold, 16); fr.position.set(1.0, -0.62, 0); tassel.add(fr);
      tassel.position.y = 0.06; tassel.rotation.y = -0.75; cap.add(tassel);
      cap.position.y = 2.05; cap.rotation.z = 0.12; g.add(cap);
      const l1 = label('MBA · UCLan', { h: 0.26, border: '#f472b6' }); l1.position.set(-1.9, 2.1, 0.6); g.add(l1);
      const l2 = label('BCom · Osmania', { h: 0.22, border: '#f472b6' }); l2.position.set(1.95, 0.45, 0.8); g.add(l2);
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50); camera.position.set(0, 2.2, 7.6); camera.lookAt(0, 1.15, 0);
      return { scene: s, camera, update(t) { cap.position.y = 2.05 + Math.sin(t * 1.3) * 0.12; cap.rotation.y = t * 0.5; tassel.rotation.z = Math.sin(t * 2) * 0.12; g.rotation.y = mouse.x * .35 + Math.sin(t * .3) * .2; } };
    },

    /* 07 Training: spinning medals */
    training() {
      const s = new THREE.Scene(); lights(s, 0x38bdf8, 0xfbbf24);
      const g = new THREE.Group(); s.add(g);
      const medals = [['Safety', M.gold, 0x38bdf8], ['Operations', M.silver, 0x4ade9b], ['Accounting', M.bronze, 0xa78bfa]].map(([t, mat, rc], i) => {
        const m = new THREE.Group();
        const disc = cyl(0.62, 0.62, 0.08, mat, 64); disc.rotation.x = Math.PI / 2; m.add(disc);
        const inner = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.03, 12, 64), mat); inner.position.z = 0.045; m.add(inner);
        const star = new THREE.Mesh(new THREE.CircleGeometry(0.22, 5), mat); star.position.z = 0.05; star.rotation.z = Math.PI / 2; m.add(star);
        const rib = new THREE.MeshStandardMaterial({ color: rc, roughness: .55, side: THREE.DoubleSide });
        for (const sg of [-1, 1]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 1.1), rib); r.position.set(sg * 0.2, 1.05, -0.02); r.rotation.z = sg * 0.32; m.add(r); }
        m.position.set(-2.1 + i * 2.1, 0.2, 0); g.add(m);
        const l = label(t, { h: 0.26, border: '#38bdf8' }); l.position.set(-2.1 + i * 2.1, -0.85, 0.3); g.add(l);
        return m;
      });
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50); camera.position.set(0, 0.4, 7.6);
      return { scene: s, camera, update(t) { medals.forEach((m, i) => { m.rotation.y = Math.sin(t * 1.1 + i * 1.3) * 1.1; m.position.y = 0.2 + Math.sin(t * 1.4 + i) * 0.08; }); g.rotation.y = mouse.x * .25; } };
    },

    /* 08 Contact: globe with a Manchester pin and a circling paper plane */
    contact() {
      const s = new THREE.Scene(); lights(s, 0x4ade9b, 0x60a5fa);
      const g = new THREE.Group(); s.add(g);
      const R = 1.45;
      const globe = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), new THREE.MeshPhysicalMaterial({ color: 0x0a2a22, metalness: .3, roughness: .25, clearcoat: 1 }));
      g.add(globe);
      const lp = [], r3 = R * 1.003;
      for (let lat = -60; lat <= 60; lat += 30) { const r = r3 * Math.cos(lat * Math.PI / 180), y = r3 * Math.sin(lat * Math.PI / 180); for (let i = 0; i < 64; i++) { const a = i / 64 * 6.283, b = (i + 1) / 64 * 6.283; lp.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(b) * r, y, Math.sin(b) * r); } }
      for (let lon = 0; lon < 180; lon += 30) { const th = lon * Math.PI / 180; const p = u => [Math.cos(u) * Math.cos(th) * r3, Math.sin(u) * r3, Math.cos(u) * Math.sin(th) * r3]; for (let i = 0; i < 64; i++) lp.push(...p(i / 64 * 6.283), ...p((i + 1) / 64 * 6.283)); }
      const lgeo = new THREE.BufferGeometry(); lgeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
      globe.add(new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({ color: 0x4ade9b, transparent: true, opacity: .28 })));
      const ll = (lat, lon, r) => { const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180; return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th)); };
      const mp = ll(53.48, -2.24, R);
      const pin = new THREE.Group();
      const stem = cyl(0.015, 0.015, 0.35, M.chrome, 8); stem.position.y = 0.175; pin.add(stem);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16), glow(0x4ade9b)); head.position.y = 0.38; pin.add(head);
      const ph = halo(0x4ade9b, 0.8, .7); ph.position.y = 0.38; pin.add(ph);
      pin.position.copy(mp); pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), mp.clone().normalize()); globe.add(pin);
      const face = -Math.atan2(mp.x, mp.z);
      const tag = label('Manchester, UK', { h: 0.28, border: '#4ade9b' }); tag.position.set(0, 2.15, 0.5); g.add(tag);
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .5, -.32, 0, -.25, 0, 0, -.25, 0, 0, .5, 0, 0, -.25, .32, 0, -.25, 0, 0, .5, 0, -.1, -.25, 0, 0, -.25], 3)); pg.computeVertexNormals();
      const plane = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, side: THREE.DoubleSide })); g.add(plane);
      const trailN = 40, tp = new Float32Array(trailN * 3), tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3));
      g.add(new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35 })));
      const axis = new THREE.Vector3(1, 0, 0);
      const orbit = a => new THREE.Vector3(Math.cos(a) * 2.2, Math.sin(a * 2) * 0.35 + 0.3, Math.sin(a) * 2.2).applyAxisAngle(axis, 0.35);
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50); camera.position.set(0, 0.6, 7.4); camera.lookAt(0, 0.2, 0);
      return { scene: s, camera, update(t) {
        globe.rotation.y = face + Math.sin(t * .35) * .55; globe.rotation.x = 0.2;
        const a = t * 0.8; plane.position.copy(orbit(a)); plane.lookAt(orbit(a + 0.05));
        for (let i = 0; i < trailN; i++) { const w = orbit(a - i * 0.03); tp[i * 3] = w.x; tp[i * 3 + 1] = w.y; tp[i * 3 + 2] = w.z; } tg.attributes.position.needsUpdate = true;
        head.scale.setScalar(1 + Math.sin(t * 4) * .15); g.rotation.y = mouse.x * .2; } };
    },
  };

  /* ---------- attach scenes to stages ---------- */
  const stages = [...document.querySelectorAll('.stage[data-scene]')].map(el => {
    const make = builders[el.dataset.scene]; if (!make) return null;
    try { const o = make(); o.el = el; o.seenAt = Infinity; el.classList.add('live'); return o; } catch (e) { console.warn('scene', el.dataset.scene, e); return null; }
  }).filter(Boolean);

  /* ---------- section accent for the background ---------- */
  const secs = [...document.querySelectorAll('.sec')];
  const accent = new THREE.Color(0x4ade9b), accentT = new THREE.Color(0x4ade9b);
  const pickAccent = () => {
    const mid = innerHeight / 2; let f = null;
    for (const s of secs) { const r = s.getBoundingClientRect(); if (r.top < mid && r.bottom > mid) { f = s; break; } }
    const v = f ? getComputedStyle(f).getPropertyValue('--sa').trim() : '';
    if (v) { const [r, g, b] = v.split(',').map(Number); accentT.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); } else accentT.set(0x4ade9b);
  };
  addEventListener('scroll', pickAccent, { passive: true }); pickAccent();
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); placeHero(); });

  /* ---------- render loop ---------- */
  const clock = new THREE.Clock();
  let camY = 0;
  const frame = () => {
    if (!reduced) requestAnimationFrame(frame);
    if (document.hidden) return;
    const t = clock.getElapsedTime();
    mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
    const W = innerWidth, H = innerHeight;
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.clear();

    // background world
    const max = Math.max(1, document.documentElement.scrollHeight - H);
    camY += (-(scrollY / max) * (span() - 10) - camY) * 0.08;
    cam.position.set(mouse.x * 0.6, camY - mouse.y * 0.35, 10); cam.lookAt(mouse.x * 0.15, camY - mouse.y * 0.1, 0);
    accent.lerp(accentT, 0.05); dMat.color.copy(accent); coreMat.color.copy(accent); coreLight.color.copy(accent); hHalo.material.color.copy(accent);
    hero.visible = scrollY < H * 1.3;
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

    // each section's own scene, drawn into its stage
    renderer.setScissorTest(true);
    for (const st of stages) {
      const r = st.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || r.width < 4 || r.height < 4) continue;
      if (st.seenAt === Infinity && r.top < H * 0.85) st.seenAt = t;
      const x = r.left, y = H - r.bottom;
      renderer.setViewport(x, y, r.width, r.height); renderer.setScissor(x, y, r.width, r.height); renderer.clearDepth();
      st.camera.aspect = r.width / r.height;
      st.camera.zoom = 0.55 + 0.45 * Math.min(1, st.camera.aspect / 1.6);   // narrow stages pull back so the model fits
      st.camera.updateProjectionMatrix();
      st.update(t, st);
      renderer.render(st.scene, st.camera);
    }
  };
  frame();
  if (reduced) addEventListener('scroll', () => requestAnimationFrame(frame), { passive: true });
  document.documentElement.classList.add('webgl-on');
}
