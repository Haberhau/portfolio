// The room. The whole page plays in one 3D room behind the text: a white model figure, one lamp, one desk.
// At load the room is dark but for his screen, then the lamp clicks on. Scrolling moves the camera from station to station:
// the hero, what I do, each case acted out on and around the desk, the rest of the work from above, then the path,
// which rewinds to the volleyball court and plays forward to now, and at the very end he turns round to you.
// Without WebGL2 or with reduced motion none of this loads and the page stays a plain page.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const ease = t => t * t * (3 - 2 * t);
// life of a prop: rises in before `a`, sinks after `b`
const life = (f, a, b, edge = .3) => sm(f, a - edge, a) * (1 - sm(f, b, b + edge));
const N = 5;   // chapters of the path

const C = { front: 0x0d0806, path: 0x1f1109, city: 0x120a06, floor: 0x2b170c, model: 0xf1f1f1, table: 0xeeeeee, dark: 0x111110, red: 0xd82b00 };

const HOTSPOTS = [
  { ch: 0, at: V(-1.6, 2.3, 0), title: 'Youth and junior national teams', text: 'Volleyball from age ten, until my knee gave out. What stayed: training every day for something you can’t see yet.' },
  { ch: 1, at: V(.5, .95, -.04), title: 'The weekly spreadsheets', text: 'The sales numbers arrived as one emailed spreadsheet each. For six months I copied them into the reporting by hand.', link: ['How I automated it', '#case-reporting'] },
  { ch: 2, at: V(0, 1.32, -.2), title: '−90% manual work', text: 'Power Automate catches every file, Python reads what matters, the dashboards refresh daily.', link: ['Read the case', '../../projects/reporting.html'] },
  { ch: 2, at: V(-.5, 2.05, -.1), title: 'Owner of Service Cloud', text: 'Took the project over as an intern, made it mine as analyst. In red: what I own. In white: Marketing Cloud, where I build the automations.', link: ['Read the case', '../../projects/salesforce-rollout.html'] },
  { ch: 3, at: V(.42, .98, .02), title: 'MSc Big Data & Analytics, 9.23 / 10', text: 'EAE Business School, Barcelona. Twenty-five hours a week for Silhouette by day, lectures every evening.' },
  { ch: 4, at: V(.42, 1.0, .06), title: 'Porchlight, six weeks to testing', text: 'An iOS app I specified and built with AI coding agents. Alongside: Marginalia and the open-source sprintkit plugin.', link: ['Read the case', '../../projects/porchlight.html'] },
];

// The camera's stations along the page: [T, position, target, side]. T is where the page is (see toT below);
// side +1 puts the scene right of the text on wide screens, -1 left of it, 0 centred.
const KEYS = [
  [0, V(-2.3, 1.75, 2.6), V(-.05, .98, .05), 1.3],  // hero: over his shoulder, him and the lamp right of the headline
  [1, V(-3.1, 2.7, .9), V(0, .9, -.05), 1.2],       // what I do: higher, from his side
  [2, V(1.7, 1.5, 2.0), V(-.15, 1.0, -.05), 1],     // case: the spreadsheets fly into the screen
  [3, V(-2.0, 1.8, 2.6), V(0, 1.45, -.1), -1],      // case: the two clouds
  [3.5, V(-1.3, 1.5, 1.5), V(.05, 1.12, -.3), 1],   // case: the AI strategy, close on the screen's tool scorecard
  [4, V(2.5, 1.75, 1.1), V(.25, .95, .1), 1],       // case: blocks build the phone
  [5, V(.4, 5.2, 2.2), V(0, .5, 0), 0],             // more work: from above
  [6, V(3.6, 2.3, 4.6), V(0, 1.3, .2), 1],          // path: the court
  [7, V(2.3, 1.75, 2.7), V(0, .95, 0), 1],          // the intern
  [8, V(-2.4, 2.05, 2.7), V(0, 1.4, -.1), 1],       // the analyst
  [9, V(1.9, 1.45, 2.5), V(0, 1.15, -.8), 1],       // Barcelona
  [10, V(2.5, 1.75, 1.1), V(.25, .95, .1), 1],      // AI
  [11, V(3.4, 2.6, 4.4), V(0, .95, 0), 1],          // the wide look
  [12, V(-2.4, 1.45, -1.0), V(0, 1.1, .35), 1],     // contact: he turns round to you
];

export function start() {
  const root = document.documentElement, canvas = document.getElementById('room');
  const story = document.getElementById('story'), sticky = story.querySelector('.sticky');
  const items = [...story.querySelectorAll('#steps li')], chips = [...story.querySelectorAll('.chapters button')];
  const layer = story.querySelector('.spots'), pop = story.querySelector('.pop-card'), bar = story.querySelector('.progress i');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(C.front); scene.fog = new THREE.Fog(C.front, 6, 16);
  const camera = new THREE.PerspectiveCamera(36, 1, .05, 60);
  const bgFront = new THREE.Color(C.front), bgPath = new THREE.Color(C.path), bgCity = new THREE.Color(C.city);

  const matte = c => new THREE.MeshStandardMaterial({ color: c, roughness: .82 });
  const M = { model: matte(C.model), table: matte(C.table), dark: matte(C.dark), red: new THREE.MeshStandardMaterial({ color: C.red, roughness: .6 }),
              metal: new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: .45, metalness: .6 }) };
  const add = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const box = (p, w, h, d, m, x, y, z) => add(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const group = (p = scene, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  // rise out of the floor (the floor hides what is below it) or sink back into it
  const rise = (g, w, depth, base = 0) => { g.position.y = base - (1 - ease(w)) * depth; g.visible = w > .001; };

  const floor = add(scene, new THREE.PlaneGeometry(40, 40), matte(C.floor)); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  // Flat (index.html): no room colour of its own. The background is the colour of the page block beside it (the page
  // puts it in canvas.dataset.bg); the floor is invisible but still hides what sinks into it, and a catcher keeps the
  // shadows, so the desk stands on the page instead of in a box.
  const flat = root.classList.contains('look-flat');
  const pageBg = new THREE.Color(C.front), wantBg = new THREE.Color(C.front); let lastBg = '';
  if (flat) { floor.material.colorWrite = false; floor.renderOrder = -1;
    const catcher = add(scene, new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .2 }), 0, .001, 0); catcher.rotation.x = -Math.PI / 2; catcher.castShadow = false;
    scene.fog.near = 14; scene.fog.far = 40; }
  const hemi = new THREE.HemisphereLight(0xb0a090, 0x0b0806, .45); scene.add(hemi);
  const rim = new THREE.DirectionalLight(0xc8b8a8, .7); rim.position.set(-2.5, 2.4, 2.8); scene.add(rim);

  // --- The court (path, chapter 0). Lines draw themselves on the floor, a net rises, a ball hangs at the top of the block.
  const courtPts = [];
  const seg = (x1, z1, x2, z2) => courtPts.push(V(x1, .003, z1), V(x2, .003, z2));
  seg(-4.5, 0, 4.5, 0); seg(-4.5, 3, 4.5, 3); seg(-4.5, -3, 4.5, -3); seg(-4.5, -9, -4.5, 9); seg(4.5, -9, 4.5, 9); seg(-4.5, 9, 4.5, 9); seg(-4.5, -9, 4.5, -9);
  const court = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(courtPts), new THREE.LineBasicMaterial({ color: 0xeeeeee, transparent: true, opacity: .55 }));
  scene.add(court);
  const net = group();
  for (const x of [-4.8, 4.8]) add(net, new THREE.CylinderGeometry(.03, .03, 2.3, 10), M.metal, x, 1.15, 0);
  box(net, 9.6, .05, .02, M.model, 0, 2.22, 0);
  const meshTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = 'rgba(241,241,241,.4)'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(96, 9); return t; })();
  add(net, new THREE.PlaneGeometry(9.6, .9), new THREE.MeshBasicMaterial({ map: meshTex, transparent: true, side: THREE.DoubleSide, depthWrite: false }), 0, 1.75, 0).castShadow = false;
  const ball = add(scene, new THREE.SphereGeometry(.11, 24, 18), M.model, .02, 2.28, -.2);

  // --- The desk: table, chair, monitor, keyboard, mouse.
  const TY = .74, CZ = .72, SW = .58, SH = .36, SZ = -.2, SY = TY + .1 + SH / 2, SCREEN = V(0, SY, SZ + .02);
  const desk = group();
  box(desk, 1.5, .04, .78, M.table, 0, TY, 0);
  for (const x of [-.7, .7]) for (const z of [-.35, .35]) box(desk, .035, TY - .02, .035, M.table, x, (TY - .02) / 2, z);
  box(desk, .24, .012, .16, M.metal, 0, TY + .026, SZ - .02);
  box(desk, .035, .26, .025, M.metal, 0, TY + .15, SZ - .045);
  box(desk, SW + .024, SH + .024, .022, M.dark, 0, SY, SZ - .012);
  box(desk, .42, .012, .13, M.dark, -.06, TY + .026, .18);
  const mouse = add(desk, new THREE.CapsuleGeometry(.026, .04, 4, 10), M.dark, .32, TY + .033, .2); mouse.rotation.x = Math.PI / 2; mouse.scale.set(1, 1, .55);
  box(desk, .44, .04, .42, M.dark, 0, .46, CZ); box(desk, .44, .4, .03, M.dark, 0, .72, CZ + .21);
  for (const x of [-.19, .19]) for (const z of [-.18, .18]) box(desk, .025, .44, .025, M.metal, x, .22, CZ + z);
  // the screen shows what the moment is about, never charts: cells, a service console, a page of text, code
  const sc = document.createElement('canvas'); sc.width = 640; sc.height = 400; const sg = sc.getContext('2d');
  const stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace;
  add(desk, new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false }), 0, SY, SZ).castShadow = false;
  let shown = -1;
  const paintScreen = mode => {
    if (mode === shown) return; shown = mode;
    sg.fillStyle = '#fff'; sg.fillRect(0, 0, 640, 400); sg.fillStyle = '#111110'; sg.fillRect(0, 0, 640, 14);
    if (mode <= 2) {   // a spreadsheet; once automated, one column in red
      sg.strokeStyle = '#e4e4e4'; sg.lineWidth = 2;
      for (let x = 30; x <= 610; x += 58) { sg.beginPath(); sg.moveTo(x, 40); sg.lineTo(x, 380); sg.stroke(); }
      for (let y = 40; y <= 380; y += 24) { sg.beginPath(); sg.moveTo(30, y); sg.lineTo(610, y); sg.stroke(); }
      for (let r = 0; r < 14; r++) for (let c = 0; c < 10; c++) { sg.fillStyle = c === 6 && mode === 2 ? '#d82b00' : r === 0 ? '#111110' : '#c8c8c8'; sg.fillRect(36 + c * 58, 48 + r * 24, 20 + ((r * 7 + c * 13) % 26), 8); }
    } else if (mode === 3) {   // a thesis page
      sg.fillStyle = '#111110'; sg.fillRect(80, 50, 300, 22);
      for (let i = 0; i < 12; i++) { sg.fillStyle = '#c8c8c8'; sg.fillRect(80, 100 + i * 22, i % 4 === 3 ? 260 : 480, 8); }
    } else if (mode === 5) {   // a service console: open cases, the status in red where it is mine
      for (let i = 0; i < 11; i++) { const y = 40 + i * 31; sg.fillStyle = '#f1f1f1'; sg.fillRect(30, y, 580, 24);
        sg.fillStyle = '#9a9a9a'; sg.fillRect(44, y + 8, 120 + ((i * 47) % 160), 8); sg.fillStyle = i % 3 ? '#111110' : '#d82b00'; sg.fillRect(520, y + 6, 72, 12); }
    } else if (mode === 6) {   // a scorecard: AI tools in rows, the same criteria for each, one row in red
      for (let i = 0; i < 8; i++) { const y = 52 + i * 40; sg.fillStyle = i === 3 ? '#fbe3dc' : '#f1f1f1'; sg.fillRect(30, y, 580, 30);
        sg.fillStyle = '#111110'; sg.fillRect(44, y + 11, 70 + ((i * 37) % 60), 8);
        for (let c = 0; c < 6; c++) { const on = (i * 5 + c * 3) % 7 < (i === 3 ? 6 : 4); sg.fillStyle = on ? (i === 3 ? '#d82b00' : '#111110') : '#d0d0d0'; sg.beginPath(); sg.arc(300 + c * 50, y + 15, 7, 0, 7); sg.fill(); } }
    } else {   // code, a red cursor at the end
      for (let i = 0; i < 13; i++) { const ind = [0, 1, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0][i] * 28;
        sg.fillStyle = i % 5 === 0 ? '#111110' : '#9a9a9a'; sg.fillRect(40 + ind, 44 + i * 26, 60 + ((i * 53) % 220), 9);
        sg.fillStyle = '#d82b00'; if (i === 12) sg.fillRect(40 + ind + 70 + ((i * 53) % 220), 40 + i * 26, 6, 17); }
    }
    stex.needsUpdate = true;
  };

  // --- The emailed spreadsheets: a stack on the right of the desk, then into the screen, one by one.
  const papers = [...Array(10)].map(() => box(scene, .21, .004, .29, M.model, 0, 0, 0));
  const paperHome = i => V(.5 + (i % 2) * .01, TY + .024 + i * .009, -.04 + (i % 3) * .006);

  // --- Two clouds over the desk. Service Cloud in red (mine), Marketing Cloud in white.
  const clouds = group(scene, 0, 1.95, -.1);
  const cloud = (x, m) => { const g = group(clouds, x, 0, 0); [[0, 0, 0, .14], [.15, -.03, 0, .1], [-.15, -.03, .02, .1], [.07, .08, -.02, .1], [-.07, .07, .03, .09]].forEach(([a, b, c, r]) => add(g, new THREE.SphereGeometry(r, 20, 14), m, a, b, c)); return g; };
  const svc = cloud(-.5, M.red), mkt = cloud(.5, M.model);

  // --- Barcelona: a wall with a window onto the city at dusk rises behind the desk; books on the desk.
  const wc = document.createElement('canvas'); wc.width = 1024; wc.height = 768; const wg = wc.getContext('2d');
  wg.fillStyle = '#3a1f10'; wg.fillRect(0, 0, 1024, 768);
  const sky = wg.createLinearGradient(0, 120, 0, 560); sky.addColorStop(0, '#2a1408'); sky.addColorStop(.6, '#a8401c'); sky.addColorStop(1, '#f2a46b');
  wg.fillStyle = sky; wg.fillRect(160, 120, 704, 440);
  wg.fillStyle = '#1a0e07';   // the skyline: blocks, the four spires of the Sagrada Família
  for (let x = 160; x < 864; x += 34) { const h = 40 + ((x * 37) % 90); wg.fillRect(x, 560 - h, 30, h); }
  [[600, 250], [630, 220], [660, 225], [690, 260]].forEach(([x, top]) => { wg.beginPath(); wg.moveTo(x - 12, 560); wg.lineTo(x - 7, top + 30); wg.lineTo(x, top); wg.lineTo(x + 7, top + 30); wg.lineTo(x + 12, 560); wg.fill(); });
  wg.fillStyle = '#ffd9a8'; for (let i = 0; i < 60; i++) { const x = 170 + ((i * 97) % 680), y = 480 + ((i * 53) % 70); wg.fillRect(x, y, 3, 4); }
  wg.strokeStyle = '#eeeeee'; wg.lineWidth = 14; wg.strokeRect(160, 120, 704, 440); wg.lineWidth = 8; wg.beginPath(); wg.moveTo(512, 120); wg.lineTo(512, 560); wg.stroke();
  const wtex = new THREE.CanvasTexture(wc); wtex.colorSpace = THREE.SRGBColorSpace;
  const wall = group(scene, 0, 0, -1.5);
  add(wall, new THREE.BoxGeometry(3.2, 2.4, .08), new THREE.MeshStandardMaterial({ map: wtex, roughness: .9, emissive: 0xffffff, emissiveMap: wtex, emissiveIntensity: .55 }), 0, 1.2, 0);
  const books = group(scene, .42, TY + .02, .02);
  [[.24, .04, .17, 0x111110], [.22, .035, .16, 0xd82b00], [.2, .045, .15, 0xeeeeee]].reduce((y, [w, h, d, c], i) => { const b = box(books, w, h, d, matte(c), 0, y + h / 2, 0); b.rotation.y = (i - 1) * .12; return y + h; }, 0);

  // --- Building with AI: small white blocks orbit, then assemble into a phone with a light in its window.
  const blocks = [...Array(32)].map(() => box(scene, .017, .017, .012, M.model, 0, 0, 0));
  const phonePos = V(.42, TY + .02 + .075, .06);
  const phone = group(scene, phonePos.x, phonePos.y, phonePos.z); phone.rotation.x = -.18;
  box(phone, .075, .15, .008, M.dark, 0, 0, 0);
  add(phone, new THREE.PlaneGeometry(.066, .14), new THREE.MeshBasicMaterial({ color: 0xffb37a, toneMapped: false }), 0, 0, .0045).castShadow = false;
  const phoneLight = new THREE.PointLight(0xff9a5a, 0, 1.2, 2); scene.add(phoneLight);

  // --- The lamp: one pendant, one cone of light; it hangs higher while there's a court under it.
  const lamp = group(scene, 0, 1.95, .34);
  add(lamp, new THREE.CylinderGeometry(.004, .004, 4, 6), M.dark, 0, 2, 0).castShadow = false;
  add(lamp, new THREE.ConeGeometry(.17, .16, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: .5, side: THREE.DoubleSide }), 0, 0, 0).castShadow = false;
  const bulb = add(lamp, new THREE.SphereGeometry(.035, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff3dc }), 0, -.06, 0); bulb.castShadow = false;
  const spot = new THREE.SpotLight(0xffe7c4, 26, 9, .7, .8, 1.4); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -.0004;
  scene.add(spot, spot.target);
  const glow = new THREE.PointLight(0xffffff, 1, 2.2, 2); glow.position.set(0, SY, SZ + .35); scene.add(glow);

  // --- The figure: capsules between joints. Two poses (the block at the net, seated at the desk), morphed in between.
  const P = (h, k, f, ta, tb, s, e, hand, n, hd) => ({ hip: h, knee: k, foot: f, ta, tb, sh: s, el: e, hand, neck: n, head: hd });
  const pair = (x, y, z, x2 = x, y2 = y, z2 = z) => [V(-x, y, z), V(x2, y2, z2)];
  const BLOCK = P(pair(.1, .92, 0), pair(.11, .5, -.06), pair(.13, .07, 0), V(0, 1, 0), V(0, 1.36, -.02), pair(.2, 1.38, -.02), pair(.22, 1.7, -.08), pair(.15, 2.02, -.14), V(0, 1.46, -.02), V(0, 1.58, -.03));
  const SEATED = P(pair(.1, .53, .02), pair(.11, .53, -.4), pair(.12, .07, -.44), V(0, .62, .03), V(0, 1.02, -.04), pair(.19, 1.01, -.02), pair(.25, .82, -.22, .27, .83, -.24), pair(.14, .79, -.52, .3, .795, -.5), V(0, 1.1, -.05), V(0, 1.22, -.08));
  const fig = group(); const UP = V(0, 1, 0);
  const limb = r => { const o = add(fig, new THREE.CapsuleGeometry(r, .1, 6, 14), M.model); o.userData = { r, l: -1 };
    o.aim = (a, b) => { const d = b.clone().sub(a), l = Math.max(.01, d.length() - 2 * r); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(UP, d.normalize());
      if (Math.abs(l - o.userData.l) > .002) { o.geometry.dispose(); o.geometry = new THREE.CapsuleGeometry(r, l, 6, 14); o.userData.l = l; } };
    return o; };
  const L = { thigh: [limb(.068), limb(.068)], shin: [limb(.055), limb(.055)], upper: [limb(.05), limb(.05)], fore: [limb(.044), limb(.044)], torso: limb(.15), shoulders: limb(.06), neck: limb(.045) };
  const feet = [box(fig, .1, .05, .22, M.model, 0, 0, 0), box(fig, .1, .05, .22, M.model, 0, 0, 0)];
  const hands = [add(fig, new THREE.SphereGeometry(.04, 16, 12), M.model), add(fig, new THREE.SphereGeometry(.04, 16, 12), M.model)];
  const head = add(fig, new THREE.SphereGeometry(.105, 32, 24), M.model); head.scale.set(.95, 1.08, 1);
  const mix = (a, b, t) => a.clone().lerp(b, t);
  function pose(t, time) {
    const J = {}; for (const k in BLOCK) J[k] = Array.isArray(BLOCK[k]) ? BLOCK[k].map((v, i) => mix(v, SEATED[k][i], t)) : mix(BLOCK[k], SEATED[k], t);
    if (t > .99) { J.hand[1].x += Math.sin(time * 2.1) * .006; J.hand[1].z += Math.sin(time * 1.3) * .012; mouse.position.set(J.hand[1].x + .02, TY + .033, J.hand[1].z + CZ + .02); }
    else { const b = Math.sin(time * 2.4) * .02 * (1 - t); J.hand.forEach(h => h.y += b); J.el.forEach(e => e.y += b * .6); }
    [0, 1].forEach(i => { L.thigh[i].aim(J.hip[i], J.knee[i]); L.shin[i].aim(J.knee[i], J.foot[i]); L.upper[i].aim(J.sh[i], J.el[i]); L.fore[i].aim(J.el[i], J.hand[i]);
      hands[i].position.copy(J.hand[i]); feet[i].position.copy(J.foot[i]).add(V(0, -.035, -.05)); });
    L.torso.aim(J.ta, J.tb); L.shoulders.aim(J.sh[0], J.sh[1]); L.neck.aim(J.tb, J.neck); head.position.copy(J.head);
  }

  // --- Where the page is, in stations: T = 0 at the top, each [data-t] element's centre at its value, the pinned path
  // from 5.5 to 11.5 (one unit per chapter), and 12 at the very bottom. Linear in between.
  let marks = [[0, 0]];
  const measure = () => { const vh = innerHeight, top = el => el.getBoundingClientRect().top + scrollY;
    marks = [[0, 0]];
    document.querySelectorAll('[data-t]').forEach(el => marks.push([top(el) + el.offsetHeight / 2 - vh / 2, +el.dataset.t]));
    const s = top(story); marks.push([s, 5.5], [s + story.offsetHeight - vh, 11.5], [document.documentElement.scrollHeight - vh, 12]);
    marks.sort((a, b) => a[0] - b[0]); };
  const toT = y => { for (let i = 1; i < marks.length; i++) if (y <= marks[i][0]) { const [y0, t0] = marks[i - 1], [y1, t1] = marks[i]; return t0 + (t1 - t0) * clamp((y - y0) / Math.max(1, y1 - y0), 0, 1); } return 12; };
  new ResizeObserver(measure).observe(document.body);

  // The canvas fills the window (index.html) or sits in a frame beside the text: then the scene is
  // centred in its frame, and anything laid over it (hotspots, pointer lines) is offset by the frame's position.
  let W = 1, H = 1, FX = 0, FY = 0, framed = false, portrait = false, lastOX = NaN, lastOY = NaN;
  const size = () => { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; portrait = W / H < 1;
    framed = W < innerWidth - 2 || H < innerHeight - 2;
    const r = canvas.getBoundingClientRect(); FX = (r.left + r.right - W) / 2; FY = (r.top + r.bottom - H) / 2;   // the centre holds if the frame is tilted
    renderer.setPixelRatio(Math.min(devicePixelRatio, W < 700 ? 1.5 : 1.75)); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix(); lastOX = NaN; measure();
    renderer.render(scene, camera); };   // resizing wipes the canvas; draw at once so a card that moves (index.html) never shows blank
  addEventListener('resize', size); new ResizeObserver(size).observe(canvas); size();

  // --- Input: the mouse tilts the view everywhere; inside the path you can drag to look around.
  let look = { x: 0, y: 0 }, drag = null;
  addEventListener('pointermove', e => {
    if (drag) { look.x = clamp(drag.x + (e.clientX - drag.cx) / W * 2.2, -1, 1); look.y = clamp(drag.y + (e.clientY - drag.cy) / H * 1.4, -1, 1); }
    else if (e.pointerType === 'mouse') { look.x = (e.clientX / innerWidth - .5) * .6; look.y = (e.clientY / innerHeight - .5) * .6; } }, { passive: true });
  [sticky, canvas].forEach(el => el.addEventListener('pointerdown', e => { if (e.target !== el) return; drag = { cx: e.clientX, cy: e.clientY, x: look.x, y: look.y }; el.setPointerCapture(e.pointerId); closePop(); }));
  addEventListener('pointerup', () => { drag = null; }); addEventListener('pointercancel', () => { drag = null; });
  const eye = { x: 0, y: 0 };

  const storyP = () => { const r = story.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight), 0, 1); };
  chips.forEach((b, i) => b.onclick = () => { const top = story.getBoundingClientRect().top + scrollY; scrollTo({ top: top + (i + .5) / 6 * (story.offsetHeight - innerHeight), behavior: 'smooth' }); });

  // hotspots: real buttons laid over the scene, following their 3D anchor
  const spots = HOTSPOTS.map(h => { const b = document.createElement('button'); b.type = 'button'; b.className = 'spot'; b.setAttribute('aria-label', h.title); b.onclick = e => { e.stopPropagation(); openPop(h, b); }; layer.append(b); return { h, b }; });
  let popFor = null;
  function openPop(h, b) {
    popFor = h; pop.hidden = false;
    pop.querySelector('b').textContent = h.title; pop.querySelector('p').textContent = h.text;
    const a = pop.querySelector('a'); a.hidden = !h.link; if (h.link) { a.textContent = h.link[0]; a.href = h.link[1]; }
    // inside the frame when there is one (the card is position: fixed then), else inside the pinned stage
    const r = b.getBoundingClientRect(), s = (framed ? canvas : sticky).getBoundingClientRect(), o = framed ? { left: 0, top: 0 } : s;
    pop.style.left = clamp(r.left - 20, s.left + 12, s.right - pop.offsetWidth - 12) - o.left + 'px';
    pop.style.top = clamp(r.bottom + 12, s.top + (framed ? 12 : 90), s.bottom - pop.offsetHeight - 12) - o.top + 'px';
  }
  function closePop() { pop.hidden = true; popFor = null; }
  pop.querySelector('.x').onclick = closePop;
  addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });

  // pointer lines (paper look): from a phrase on the page to the thing it names in the room.
  // data-point="<name> <from T> <to T>"; the line leaves from the card's edge at the phrase's height.
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'pointers'); svg.setAttribute('aria-hidden', 'true'); document.body.append(svg);
  const POINTS = { screen: V(.12, SY + .05, SZ + .02), stack: V(.5, TY + .07, -.04), svc: V(-.5, 1.95, -.1), phone: V(.42, TY + .095, .06) };
  const sel = root.classList.contains('look-notebook') ? '[data-note]' : root.classList.contains('paper') ? '[data-point]' : null;
  const pointers = sel ? [...document.querySelectorAll(sel)].map(el => { const [name, a, b] = (el.dataset.point || el.dataset.note).split(' ');
    const g = document.createElementNS(NS, 'g'), el2 = t => document.createElementNS(NS, t);
    const casing = el2('path'), path = el2('path'), endCase = el2('circle'), end = el2('circle'), tick = el2('circle');
    casing.setAttribute('class', 'case'); endCase.setAttribute('class', 'case'); endCase.setAttribute('r', 5); end.setAttribute('r', 5); tick.setAttribute('r', 3); tick.setAttribute('class', 'tick');
    g.append(casing, endCase, path, end, tick); svg.append(g);
    return { el, card: el.classList.contains('margin') ? el : el.closest('.copy, .wrap'), at: POINTS[name], a: +a, b: +b, g, paths: [casing, path], ends: [endCase, end], tick }; }) : [];

  // the opening: dark but for the screen, the lamp flickers on, the camera eases in
  // The clock starts on the first drawn frame (class .on: the greeting comes up), so a slow load never eats the dark part. 1.9 s dark, the flicker,
  // then the room holds lit at full size for a beat before the card docks (LIT).
  let t0 = -1; const LIT = 3.6;
  const power = e => e < 1.9 ? 0 : e < 2 ? 1 : e < 2.25 ? .12 : e < 2.4 ? .85 : e < 2.6 ? .25 : 1;
  const bulbOn = new THREE.Color(0xfff3dc), bulbOff = new THREE.Color(0x2a2620);

  const centred = root.classList.contains('look-night');   // the cinema look keeps the scene in the middle, text below
  const tmp = new THREE.Vector3(), camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
  let T = toT(scrollY), lastCh = -1;
  function frame(now) {
    if (t0 < 0) { t0 = now; root.classList.add('on'); } const time = now / 1000, e = (now - t0) / 1000, p = power(e);
    if (e > LIT && !root.classList.contains('lit')) root.classList.add('lit');
    const target = toT(scrollY); T += (target - T) * .12; if (Math.abs(target - T) < 1e-4) T = target;
    const front = T < 5.5, sf = T - 5.5;

    // camera: eased between the two stations around T, pushed in at the start, tilted by the pointer
    let i = 0; while (i < KEYS.length - 2 && T > KEYS[i + 1][0]) i++;
    const k = ease(clamp((T - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]), 0, 1));
    camPos.lerpVectors(KEYS[i][1], KEYS[i + 1][1], k); camTgt.lerpVectors(KEYS[i][2], KEYS[i + 1][2], k);
    const dolly = 1 + .6 * (1 - clamp((e - .8) / 4.8, 0, 1)) ** 3;
    eye.x += (look.x - eye.x) * .06; eye.y += (look.y - eye.y) * .06;
    tmp.copy(camPos).sub(camTgt).multiplyScalar((framed ? clamp(1.25 * H / W, 1, 1.75) : portrait ? 1.6 : 1) * dolly).applyAxisAngle(UP, -eye.x * .5); tmp.y += eye.y * .6;
    camera.position.copy(camTgt).add(tmp); camera.lookAt(camTgt);
    const side = lerp(KEYS[i][3], KEYS[i + 1][3], k) * (centred || framed ? 0 : 1);
    const ox = W / H > 1.25 ? Math.round(-W * .14 * side) : 0, oy = W / H < .8 && !framed ? Math.round(H * .16) : 0;
    if (ox !== lastOX || oy !== lastOY) { if (ox || oy) camera.setViewOffset(W, H, ox, oy, W, H); else camera.clearViewOffset(); camera.updateProjectionMatrix(); lastOX = ox; lastOY = oy; }

    // the court is only there at the start of the path: the desk sinks, the court draws itself, then the desk is back
    const wCourt = front ? 0 : sm(sf, 0, .35) * (1 - sm(sf, .7, 1.05)), wDesk = 1 - wCourt, sink = (1 - ease(wDesk)) * 1.3;
    court.geometry.setDrawRange(0, 2 * Math.round(courtPts.length / 2 * wCourt)); court.visible = wCourt > .01;
    rise(net, wCourt, 2.5); ball.visible = wCourt > .3; ball.position.y = 2.28 + Math.sin(time * 2.4) * .02 - (1 - wCourt) * 2.5;
    rise(desk, wDesk, 1.3);
    lamp.position.y = lerp(3.1, 1.95, wDesk); spot.position.set(0, lamp.position.y - .07, .34); spot.target.position.set(0, 0, lerp(.2, .4, wDesk)); spot.angle = lerp(.95, .66, wDesk);
    const t = front ? 1 : 1 - sm(sf, 0, .3) * (1 - sm(sf, .78, 1.12));
    fig.position.set(0, 0, lerp(.4, CZ, t)); pose(t, time);
    head.rotation.y = !front && sf > 5 ? sm(sf, 5.1, 6.4) * 1.1 : Math.sin(time * .4) * .04;

    // the spreadsheets: the reporting case up front, the intern chapter in the path
    papers.forEach((pp, j) => { const q = front ? sm(T, 2.2 + j * .04, 2.55 + j * .04) : sm(sf, 1.75 + j * .04, 2.05 + j * .04);
      const grow = front ? ease(sm(T, 1.3, 1.6)) : 1;
      pp.visible = (front ? T > 1.3 : sf > .36) && q < .99; pp.position.copy(paperHome(j)).lerp(SCREEN, ease(q)); pp.position.y += Math.sin(q * Math.PI) * .25 - sink;
      pp.rotation.set(-q * 1.4, q * 2, 0); pp.scale.setScalar(Math.max(.001, (1 - q * .9) * grow)); });
    paintScreen(front ? (T < 1.5 ? 4 : T < 2.35 ? 1 : T < 2.75 ? 2 : T < 3.25 ? 5 : T < 3.75 ? 6 : 4) : (sf < 2 ? 1 : sf < 3 ? 2 : sf < 4 ? 3 : 4));
    const wClouds = front ? life(T, 2.75, 3.2, .25) : life(sf, 2.1, 2.95);
    clouds.visible = wClouds > .01; clouds.scale.setScalar(Math.max(.001, ease(wClouds))); clouds.position.y = 1.95 + Math.sin(time * .9) * .03;
    svc.rotation.y = time * .2; mkt.rotation.y = -time * .2;
    const wCity = front ? 0 : life(sf, 3.05, 3.95, .35); rise(wall, wCity, 2.6); books.visible = wCity > .01; books.scale.setScalar(Math.max(.001, ease(wCity)));

    // the phone: on the desk at the start (it's now), gone for the cases until the blocks build it; the same in the path
    let wAI, q, phoneS = 1;
    if (front && T < 2) { wAI = 0; q = 1; phoneS = 1 - sm(T, 1.1, 1.4); }
    else if (front) { wAI = sm(T, 3.72, 3.85); q = sm(T, 3.85, 4.2); }
    else { wAI = sf < .36 ? 0 : sm(sf, 3.9, 4.15); q = sf < .36 ? 1 : sm(sf, 4.25, 4.75); }
    blocks.forEach((b, j) => { const a = j / blocks.length * Math.PI * 2 + time * .8, r = .32 + (j % 3) * .05;
      const orbit = V(phonePos.x + Math.cos(a) * r, 1.15 + Math.sin(a * 2 + j) * .08, phonePos.z + Math.sin(a) * r);
      const slot = V(phonePos.x - .026 + (j % 4) * .0175, phonePos.y - .065 + Math.floor(j / 4) * .0185, phonePos.z);
      b.position.copy(orbit).lerp(slot, ease(q)); b.rotation.set(time * (1 - q), time * .7 * (1 - q), 0); b.visible = wAI > .01 && q < .98; b.scale.setScalar(Math.max(.001, ease(wAI))); });
    const phoneOn = q >= .98 && phoneS > .01;
    phone.visible = phoneOn; phone.scale.setScalar(Math.max(.001, phoneS)); phone.position.y = phonePos.y - sink;
    phoneLight.position.copy(phone.position).add(V(0, .02, .12)); phoneLight.intensity = phoneOn ? (.9 + Math.sin(time * 2) * .1) * phoneS : 0;

    // light and air: the lamp's power, the room warmer and browner along the path, darker in Barcelona
    spot.intensity = 26 * p; bulb.material.color.copy(bulbOff).lerp(bulbOn, p);
    hemi.intensity = (.08 + .37 * p) * lerp(1, .5, wCity) * (flat ? 1.7 : 1); rim.intensity = .1 + .6 * p;
    if (flat) { const b = canvas.dataset.bg || ''; if (b !== lastBg) { wantBg.set(b || C.front); lastBg = b; }
      pageBg.lerp(wantBg, .08); scene.background.copy(bgFront).lerp(pageBg, p); }   // dark, then the lights come on and it is the page
    else scene.background.copy(bgFront).lerp(bgPath, sm(T, 5.2, 5.9)).lerp(bgCity, wCity);
    scene.fog.color.copy(scene.background);

    // the path's captions, chips, progress, hotspots
    const ch = clamp(Math.floor(sf), 0, N - 1);
    items.forEach((li, j) => { const o = j === 0 ? 1 - sm(sf, .85, 1.1) : j === N - 1 ? sm(sf, j - .1, j + .15) : sm(sf, j - .1, j + .15) * (1 - sm(sf, j + .85, j + 1.1)); li.style.setProperty('--o', o.toFixed(3)); li.classList.toggle('on', o > .5); });
    if (ch !== lastCh) { chips.forEach((b, j) => b.toggleAttribute('aria-current', j === ch)); lastCh = ch; if (popFor && popFor.ch !== ch) closePop(); }
    bar.style.transform = `scaleX(${storyP()})`;
    spots.forEach(({ h, b }) => { const on = !front && h.ch === ch && Math.abs(sf - (ch + .5)) < .4; b.classList.toggle('on', on); b.tabIndex = on ? 0 : -1;
      if (!on) return; tmp.copy(h.at).project(camera); b.style.transform = `translate(${(tmp.x * .5 + .5) * W + FX}px, ${(-tmp.y * .5 + .5) * H + FY}px)`; });

    pointers.forEach(q => { const o = sm(T, q.a - .15, q.a) * (1 - sm(T, q.b, q.b + .15)) * p;
      q.g.style.opacity = o.toFixed(3); if (o < .01) return;
      const rs = q.el.getClientRects(), r = rs[rs.length - 1], c = q.card.getBoundingClientRect(); if (!r) { q.g.style.opacity = 0; return; }
      tmp.copy(q.at).project(camera);
      const x2 = (tmp.x * .5 + .5) * W + FX, y2 = (-tmp.y * .5 + .5) * H + FY;
      // beside the card when there's room on its right, else up from its top edge above the phrase (phones);
      // never for margin notes inline on phones, nor in a frame above the text, nor to a point outside the frame
      const side = innerWidth - c.right > 60;
      if ((!side && (framed || q.card === q.el)) || (framed && (x2 < FX || x2 > FX + W || y2 < FY || y2 > FY + H))) { q.g.style.opacity = 0; return; }
      const x1 = side ? c.right : r.left + r.width / 2, y1 = side ? r.top + r.height / 2 : c.top;
      const d = side ? `M${x1} ${y1}H${x1 + Math.min(48, Math.max(16, (x2 - x1) * .25))}L${x2} ${y2}` : `M${x1} ${y1}V${y1 - 18}L${x2} ${y2}`;
      q.paths.forEach(e => e.setAttribute('d', d)); q.ends.forEach(e => { e.setAttribute('cx', x2); e.setAttribute('cy', y2); });
      q.tick.setAttribute('cx', x1); q.tick.setAttribute('cy', y1); });

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
