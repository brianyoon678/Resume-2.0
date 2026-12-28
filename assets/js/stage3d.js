/* BSN Pocket's four plays as one 3D scene. Every model is built here from simple shapes, and every frame is a
   pure function of the seconds since its play began, so a play can be restarted or left at any moment. */
import * as T from './vendor/three.min.js';

const RED = 0xba172b, INK = 0x1d1f1f, GREEN = 0x0f8a5f, GOLD = 0xf2b63c;
const PLAY = 10;                                    // seconds, the same as a tab stays open
const PI = Math.PI;
const clamp = n => Math.min(1, Math.max(0, n));
const seg = (t, a, b) => clamp((t - a) / (b - a));  // how far t is through a..b
const smooth = k => k * k * (3 - 2 * k);
const out = k => 1 - Math.pow(1 - k, 3);
const back = k => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);
const mix = (a, b, k) => a + (b - a) * k;
const V = (x, y, z) => new T.Vector3(x, y, z);

/* ---------- pieces ---------- */
const std = (color, extra) => new T.MeshStandardMaterial({ color, roughness: .5, metalness: .05, ...extra });
const gloss = color => new T.MeshPhysicalMaterial({ color, roughness: .28, clearcoat: 1, clearcoatRoughness: .15 });

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
const tube = (parent, points, radius, material, closed = false) =>
  mesh(parent, new T.TubeGeometry(new T.CatmullRomCurve3(points, closed), Math.max(24, points.length * 6), radius, 10, closed), material);

function paint(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  let last;
  // redrawn only when what it shows changes
  texture.show = (state = '') => {
    if (state === last) return;
    last = state;
    g.clearRect(0, 0, w, h);
    draw(g, w, h, state);
    texture.needsUpdate = true;
  };
  texture.show();
  return texture;
}
const round = (g, x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
// jersey, football, helmet and cap, flat, about 80 across
function gear(g, i, x, y) {
  g.save(); g.translate(x, y); g.lineCap = 'round';
  const red = '#ba172b', ink = '#1d1f1f';
  if (i === 0) {
    g.fillStyle = red; g.fill(new Path2D('M-18-40Q0-26 18-40L44-26 34-4 22-10V40H-22V-10L-34-4-44-26Z'));
    write(g, '12', 0, 10, 28, '#fff');
  } else if (i === 1) {
    g.rotate(-.6);
    g.beginPath(); g.ellipse(0, 0, 44, 27, 0, 0, PI * 2); g.fillStyle = '#8a3d14'; g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(-18, 0); g.lineTo(18, 0);
    for (let k = -12; k <= 12; k += 8) { g.moveTo(k, -8); g.lineTo(k, 8); }
    g.stroke();
  } else if (i === 2) {
    g.fillStyle = ink; g.fill(new Path2D('M-40 8C-40-24-16-38 6-38 30-38 42-18 40 6L12 8 6 30H-14C-32 30-40 22-40 8Z'));
    g.strokeStyle = '#8d9194'; g.lineWidth = 6; g.beginPath(); g.moveTo(14, 8); g.lineTo(44, 8); g.lineTo(40, 30); g.lineTo(6, 30); g.stroke();
    g.beginPath(); g.arc(-12, 6, 8, 0, PI * 2); g.fillStyle = '#fff'; g.fill();
  } else {
    g.fillStyle = red; g.fill(new Path2D('M-38 14C-38-20-18-32 0-32S34-20 34 14Z'));
    g.fillStyle = '#8a0f1f'; g.fill(new Path2D('M8 14H48C46 26 24 28 8 18Z'));
    g.beginPath(); g.arc(-2, -34, 6, 0, PI * 2); g.fill();
  }
  g.restore();
}
const write = (g, text, x, y, size, color, weight = 900, align = 'center') => {
  g.font = `${weight} ${size}px Figtree, Inter, system-ui, sans-serif`;
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  g.fillText(text, x, y);
};

// a pill of text that always faces the camera
function label(parent, text, bg = '#1d1f1f', fg = '#fff', height = .56) {
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = '900 56px Figtree, Inter, system-ui, sans-serif';
  const w = Math.ceil(probe.measureText(text).width) + 76, h = 108;
  const map = paint(w, h, g => { round(g, 0, 0, w, h, h / 2, bg); write(g, text, w / 2, h / 2 + 3, 56, fg); });
  const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, transparent: true }));
  sprite.renderOrder = 5;
  const size = new T.Vector2(height * w / h, height);
  sprite.pop = k => { sprite.visible = k > .001; sprite.scale.set(size.x * k, size.y * k, 1); };
  sprite.pop(1);
  parent.add(sprite);
  return sprite;
}

function slab(w, h, d, r) {
  const s = new T.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -d / 2);
  return g;
}

// a phone whose screen is drawn on a canvas
function phone(parent, draw, { w = 2.5, h = 5, body = INK } = {}) {
  const g = group(parent);
  mesh(g, slab(w, h, .22, w * .13), gloss(body));
  const screen = paint(360, Math.round(360 * (h - .24) / (w - .2)), draw);
  const face = mesh(g, new T.PlaneGeometry(w - .2, h - .24), new T.MeshBasicMaterial({ map: screen, transparent: true, toneMapped: false }), 0, 0, .18);
  face.castShadow = false;
  mesh(g, slab(w * .3, .13, .02, .06), std(0x050505), 0, h / 2 - .27, .19).castShadow = false;
  g.screen = screen;
  return g;
}

// a laptop, so the web store reads as a computer website next to the app
function laptop(parent, draw) {
  const g = group(parent);
  const metal = std(0x9aa0a5, { metalness: .65, roughness: .35 });
  mesh(g, slab(4.4, 2.9, .12, .16), gloss(0x1d1f1f));
  const screen = paint(820, 530, draw);
  mesh(g, new T.PlaneGeometry(4.18, 2.7), new T.MeshBasicMaterial({ map: screen, toneMapped: false }), 0, 0, .125).castShadow = false;
  const base = group(g, 0, -1.53, .9);
  base.rotation.x = -PI / 2;
  mesh(base, slab(4.7, 1.85, .1, .16), metal);
  const keys = paint(512, 190, (c, w, h) => {
    for (let row = 0; row < 4; row++) for (let i = 0; i < 13; i++) round(c, 12 + i * 38, 8 + row * 28, 33, 23, 5, '#2c2f30');
    round(c, 176, 126, 160, 58, 10, '#7f858a');
  });
  mesh(base, new T.PlaneGeometry(4.4, 1.65), new T.MeshBasicMaterial({ map: keys, transparent: true, toneMapped: false }), 0, 0, .11).castShadow = false;
  g.screen = screen;
  return g;
}

/* ---------- team gear ---------- */
function football(parent, s = 1) {
  const g = group(parent);
  const profile = [];
  for (let i = 0; i <= 28; i++) {
    const k = i / 28 * 2 - 1;
    profile.push(new T.Vector2(Math.max(.001, .56 * Math.pow(Math.max(0, 1 - k * k), .72)), k));
  }
  const ball = group(g);
  ball.rotation.z = PI / 2;
  mesh(ball, new T.LatheGeometry(profile, 40), std(0x8a3d14, { roughness: .62 }));
  for (const y of [-.62, .62]) mesh(ball, new T.TorusGeometry(.56 * Math.pow(1 - y * y, .72) + .004, .028, 8, 48), std(0xffffff), 0, y, 0).rotation.x = PI / 2;
  const lace = std(0xffffff);
  mesh(g, new T.BoxGeometry(.66, .05, .04), lace, 0, 0, .565);
  for (let i = -3; i <= 3; i++) mesh(g, new T.BoxGeometry(.045, .24, .05), lace, i * .1, 0, .562);
  g.scale.setScalar(s);
  return g;
}
const seam = (r, a) => Array.from({ length: 96 }, (_, i) => {
  const u = i / 96 * PI * 2, b = 1 - a;
  return V(a * Math.cos(u) + b * Math.cos(3 * u), a * Math.sin(u) - b * Math.sin(3 * u), 2 * Math.sqrt(a * b) * Math.sin(2 * u)).multiplyScalar(r);
});
function basketball(parent, s = 1) {
  const g = group(parent), black = std(0x1b1009);
  mesh(g, new T.SphereGeometry(.7, 40, 28), std(0xe2661d, { roughness: .68 }));
  mesh(g, new T.TorusGeometry(.702, .017, 8, 64), black);
  mesh(g, new T.TorusGeometry(.702, .017, 8, 64), black).rotation.y = PI / 2;
  tube(g, seam(.704, .72), .017, black, true);
  g.scale.setScalar(s);
  return g;
}
function baseball(parent, s = 1) {
  const g = group(parent);
  mesh(g, new T.SphereGeometry(.6, 40, 28), std(0xf6f2e8));
  tube(g, seam(.603, .66), .02, std(RED), true);
  g.scale.setScalar(s);
  return g;
}
function helmet(parent, s = 1, color = RED) {
  const g = group(parent), shell = gloss(color);
  shell.side = T.DoubleSide;
  mesh(g, new T.SphereGeometry(.82, 48, 20, 0, PI * 2, 0, PI * .36), shell);
  mesh(g, new T.SphereGeometry(.82, 48, 24, PI / 2 + .82, PI * 2 - 1.64, PI * .36, PI * .38), shell);
  const arc = mesh(g, new T.TorusGeometry(.826, .055, 10, 48, PI * 1.12), std(0xffffff));
  arc.rotation.set(0, -PI / 2, -.08);
  const bar = std(0xd9dde0, { metalness: .7, roughness: .3 });
  for (const [y, z] of [[-.18, 1.03], [-.44, 1.01]]) {
    tube(g, [V(-.66, y + .1, .42), V(-.45, y, .86), V(0, y - .03, z), V(.45, y, .86), V(.66, y + .1, .42)], .042, bar);
  }
  for (const x of [-.24, .24]) tube(g, [V(x, -.2, .99), V(x, -.46, .97)], .036, bar);
  for (const x of [-.8, .8]) mesh(g, new T.CylinderGeometry(.14, .14, .06, 24), std(INK), x, -.14, .06).rotation.z = PI / 2;
  g.scale.setScalar(s);
  return g;
}
function trophy(parent) {
  const g = group(parent);
  const gold = std(GOLD, { metalness: .85, roughness: .22, emissive: 0x3a2500 });
  const cup = [[0, .5], [.14, .52], [.2, .62], [.56, .92], [.68, 1.5], [.72, 1.58], [.62, 1.58], [.56, 1.1], [0, .8]].map(([x, y]) => new T.Vector2(x, y));
  gold.side = T.DoubleSide;
  mesh(g, new T.LatheGeometry(cup, 40), gold);
  mesh(g, new T.CylinderGeometry(.09, .13, .34, 20), gold, 0, .36, 0);
  mesh(g, new T.BoxGeometry(.8, .24, .6), std(INK), 0, .12, 0);
  for (const side of [-1, 1]) mesh(g, new T.TorusGeometry(.27, .055, 10, 28, PI * 1.25), gold, side * .66, 1.22, 0).rotation.z = side > 0 ? -PI * .62 : PI * .37;
  return g;
}

/* ---------- effects ---------- */
function burst(parent, color = RED) {
  const m = new T.Mesh(new T.RingGeometry(.5, .66, 48), new T.MeshBasicMaterial({ color, transparent: true, side: T.DoubleSide, depthTest: false }));
  m.renderOrder = 4;
  parent.add(m);
  m.at = k => { m.visible = k > 0 && k < 1; m.scale.setScalar(.3 + out(k) * 3); m.material.opacity = 1 - k; };
  return m;
}
function confetti(parent, count = 140) {
  const m = new T.InstancedMesh(new T.PlaneGeometry(.16, .09), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), count);
  const dummy = new T.Object3D(), color = new T.Color();
  const bits = Array.from({ length: count }, (_, i) => {
    const r = n => { const v = Math.sin((i + 1) * n) * 43758.5453; return v - Math.floor(v); };
    m.setColorAt(i, color.set([RED, INK, GOLD, 0xffffff, RED][i % 5]));
    return { vx: (r(12.9) - .5) * 9, vy: 3.5 + r(78.2) * 6, vz: (r(37.7) - .5) * 4, spin: 3 + r(4.1) * 12 };
  });
  m.frustumCulled = false;
  parent.add(m);
  m.at = (since, x, y, z) => {
    m.visible = since > 0 && since < 3;
    if (!m.visible) return;
    bits.forEach((b, i) => {
      const drag = (1 - Math.exp(-1.6 * since)) / 1.6;
      dummy.position.set(x + b.vx * drag, y + b.vy * drag - 1.9 * since * since * .7, z + b.vz * drag);
      dummy.rotation.set(since * b.spin, since * b.spin * .7, i);
      dummy.scale.setScalar(1 - seg(since, 2.2, 3));
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };
  return m;
}

/* ---------- play 1: the web store and the native app, gear thrown across the bridge ---------- */
function bridgePlay(root) {
  root.position.x = .85;           // keeps the laptop clear of the words beside it
  root.scale.setScalar(.9);
  const web = laptop(root, (g, w, h, state) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    // the browser around it
    g.fillStyle = '#e3e5e6'; g.fillRect(0, 0, w, 58);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => round(g, 22 + i * 28, 21, 16, 16, 8, c));
    round(g, 130, 12, w - 260, 34, 17, '#fff');
    write(g, 'the web store', w / 2, 30, 19, '#6d7070', 700);
    // a desktop header: brand, menu across, search and cart
    g.fillStyle = '#1d1f1f'; g.fillRect(0, 58, w, 26);
    write(g, 'More gear. Less spend.', w / 2, 72, 15, '#fff', 700);
    round(g, 26, 102, 30, 30, 6, '#ba172b');
    write(g, 'TEAM STORE', 68, 118, 22, '#1d1f1f', 900, 'left');
    ['Baseball', 'Football', 'Soccer', 'Basketball'].forEach((t, i) => write(g, t, 262 + i * 104, 118, 18, '#1d1f1f', 700, 'left'));
    round(g, w - 178, 102, 104, 32, 16, '#f4f4f4');
    round(g, w - 58, 102, 34, 32, 8, '#1d1f1f');
    if (state === '1') { round(g, w - 36, 90, 28, 28, 14, '#ba172b'); write(g, '1', w - 22, 105, 18, '#fff'); }
    // the wide banner
    g.fillStyle = '#2c2f30'; g.fillRect(0, 148, w, 150);
    write(g, 'OUTFIT YOUR TEAM', 34, 204, 44, '#fff', 900, 'left');
    round(g, 34, 244, 170, 38, 10, '#ba172b'); write(g, 'Shop uniforms', 119, 264, 18, '#fff');
    g.save(); g.translate(w - 150, 222); g.scale(1.5, 1.5); gear(g, 0, 0, 0); g.restore();
    // four products in a row
    for (let i = 0; i < 4; i++) {
      const x = 26 + i * 196;
      round(g, x, 316, 178, 122, 12, '#f4f4f4');
      gear(g, i, x + 89, 378);
      round(g, x, 450, 130, 11, 5, '#cfd1d1');
      round(g, x, 472, 178, 34, 9, '#ba172b'); write(g, 'Add to cart', x + 89, 490, 17, '#fff');
    }
  });
  // a mouse pointer that goes and presses Add to cart, which is what sends the first throw
  const arrow = new T.Shape();
  arrow.moveTo(0, 0); arrow.lineTo(0, -.46); arrow.lineTo(.11, -.36); arrow.lineTo(.19, -.53); arrow.lineTo(.28, -.49); arrow.lineTo(.2, -.33); arrow.lineTo(.34, -.32); arrow.closePath();
  const cursor = group(web);
  mesh(cursor, new T.ShapeGeometry(arrow), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 0, 0, .012).castShadow = false;
  mesh(cursor, new T.ShapeGeometry(arrow), new T.MeshBasicMaterial({ color: 0x000000 }), .03, -.025, .006).castShadow = false;
  const click = burst(web, RED);
  const nat = phone(root, (g, w, h, state) => {
    const n = Number(state || 0);
    round(g, 0, 0, w, h, 26, '#1d1f1f');
    write(g, 'THE NATIVE APP', w / 2, 74, 32, '#fff');
    write(g, 'React Native', w / 2, 108, 20, '#b7baba', 700);
    [['Cart 0', 'Cart 1', '#ba172b', '#fff'], ['Signed out', '✓ Signed in', '#fff', '#1d1f1f'], ['Team Shop locked', '✓ My Team Shop', '#fff', '#1d1f1f']].forEach((row, i) => {
      const done = n > i, y = 146 + i * 132;
      round(g, 24, y, w - 48, 112, 20, done ? row[2] : '#ffffff1f');
      write(g, done ? row[1] : row[0], w / 2, y + 58, done ? 36 : 29, done ? row[3] : '#b7baba');
    });
    for (let i = 0; i < 4; i++) round(g, 38 + i * 78, h - 94, 50, 50, 15, '#ffffff33');
  });

  // the bridge: a deck that lays itself plank by plank under two red arches
  const red = gloss(RED), steel = std(0x50555a, { metalness: .6, roughness: .4 });
  const arch = k => V(mix(-2.15, 2.75, k), -.9 + Math.sin(k * PI) * 1.9, 0);
  const planks = Array.from({ length: 17 }, (_, i) => mesh(root, new T.BoxGeometry(.3, .1, 1.3), std(i % 2 ? INK : 0x34383a), mix(-2.02, 2.62, i / 16), -.95, 0));
  const arches = [-.66, .66].map(z => {
    const g = group(root, 0, 0, z);
    tube(g, Array.from({ length: 13 }, (_, i) => arch(i / 12)), .075, red);
    for (let i = 1; i < 10; i++) {
      const p = arch(i / 10);
      mesh(g, new T.CylinderGeometry(.018, .018, p.y + .9, 8), steel, p.x, (p.y - .9) / 2, 0);
    }
    return g;
  });

  const throws = [
    { at: 1.1, ball: football(root, .62), name: 'cart', dir: 1 },
    { at: 2.9, ball: basketball(root, .72), name: 'sign-in', dir: 1 },
    { at: 4.7, ball: helmet(root, .66), name: 'team shop', dir: 1 },
    { at: 6.5, ball: baseball(root, .72), name: 'navigate', dir: -1 }
  ];
  throws.forEach(p => { p.tag = label(root, p.name, '#ba172b', '#fff', .52); p.hit = burst(root, p.dir > 0 ? RED : INK); });
  const rest = [[football, -6.6, 3.4, -2.6, .62], [basketball, 6.7, 3.6, -2.8, .68]].map(([make, x, y, z, s]) => {
    const g = make(root, s); g.position.set(x, y, z); return g;
  });

  return t => {
    const drop = out(seg(t, 0, 1.1));
    web.position.set(-4.45, mix(5.5, .4, back(seg(t, 0, 1))), 0);
    nat.position.set(4.25, mix(6.5, .55, back(seg(t, .18, 1.18))), .2);
    web.rotation.set(0, .3 + Math.sin(t * .7) * .04 + (1 - drop) * 3, 0);
    nat.rotation.set(0, -.42 - Math.sin(t * .7) * .05 - (1 - drop) * 3, 0);
    planks.forEach((p, i) => { const k = back(seg(t, .25 + i * .045, .7 + i * .045)); p.scale.set(k, k, k); });
    arches.forEach(a => { a.scale.y = back(seg(t, .5, 1.4)); a.position.y = -.9 * (1 - a.scale.y); });
    let arrived = 0;
    for (const p of throws) {
      const k = seg(t, p.at, p.at + 1.35), from = p.dir > 0 ? -3.3 : 3.2, to = p.dir > 0 ? 3.2 : -3.3;
      p.ball.visible = k > 0 && k < 1;
      const x = mix(from, to, smooth(k)), y = .6 + Math.sin(k * PI) * 2.7, z = .9 + Math.sin(k * PI) * 1.3;
      p.ball.position.set(x, y, z);
      // a football flies as a spiral; everything else tumbles
      if (p.name === 'cart') p.ball.rotation.set(t * 16, p.dir > 0 ? 0 : PI, Math.cos(k * PI) * .65);
      else if (p.name === 'team shop') p.ball.rotation.set(Math.sin(k * PI * 2) * .4, k * PI * 4, -k * .5);
      else p.ball.rotation.set(t * 7 * p.dir, t * 3, 0);
      p.tag.position.set(x, y + .95, z);
      p.tag.pop(k > 0 && k < 1 ? back(seg(k, 0, .2)) * (1 - seg(k, .9, 1)) : 0);
      p.hit.position.set(to * 1.2, .7, 1.1);
      p.hit.at(seg(t, p.at + 1.28, p.at + 1.9));
      if (p.dir > 0 && t >= p.at + 1.3) arrived++;
    }
    nat.screen.show(String(arrived));
    web.screen.show(t >= 1.05 ? '1' : '');
    // Add to cart under the first product: (115, 489) of the 820 x 530 screen
    const move = smooth(seg(t, .35, 1));
    const bx = (115 / 820 - .5) * 4.18, by = (.5 - 489 / 530) * 2.7;
    cursor.position.set(mix(1.2, bx, move), mix(.2, by, move), .14);
    cursor.scale.setScalar(1 - .2 * Math.sin(seg(t, .98, 1.18) * PI));
    click.position.set(bx, by, .15);
    const pressed = seg(t, 1.02, 1.5);
    click.visible = pressed > 0 && pressed < 1;
    click.scale.setScalar(.15 + out(pressed) * .6);
    click.material.opacity = 1 - pressed;
    for (const p of throws) if (t >= p.at + 1.3) (p.dir > 0 ? nat : web).scale.setScalar(1 + .06 * Math.sin(seg(t, p.at + 1.3, p.at + 1.65) * PI));
    if (t < 1.3) { web.scale.setScalar(1); nat.scale.setScalar(1); }
    rest.forEach((g, i) => { g.position.y = 3.2 + i * .2 + Math.sin(t * 1.3 + i * 2) * .18; g.rotation.set(t * .5 + i, t * .8, .3); g.visible = t > .9 + i * .15; });
  };
}

/* ---------- play 2: injected JavaScript reshapes three different stores, then they fold into one app ---------- */
function storesPlay(root) {
  root.position.x = .9;            // clear of the words beside it
  root.scale.setScalar(.92);
  // each store as it comes: its own layout and colours
  const own = [
    g => { round(g, 0, 62, 640, 58, 0, '#1d1f1f'); for (let i = 0; i < 6; i++) round(g, 24 + (i % 3) * 204, 140 + Math.floor(i / 3) * 132, 184, 116, 10, i % 4 ? '#e9eaea' : '#ba172b'); },
    g => { round(g, 0, 62, 150, 360, 0, '#1b3a6b'); for (let i = 0; i < 5; i++) round(g, 24, 92 + i * 56, 102, 14, 7, '#ffffff99'); for (let i = 0; i < 4; i++) { round(g, 172, 86 + i * 80, 444, 64, 10, '#e6ebf4'); round(g, 188, 98 + i * 80, 40, 40, 8, '#1b3a6b'); } },
    g => { round(g, 0, 62, 640, 180, 0, '#f2b63c'); write(g, 'SPIRIT WEAR', 320, 152, 52, '#1d1f1f'); for (let i = 0; i < 4; i++) round(g, 24 + i * 152, 262, 136, 132, 68, '#fbeac2'); }
  ];
  const stores = ['bsnsports.com', 'My Team Shop', 'Sideline Store'].map((name, i) => {
    const g = group(root);
    mesh(g, slab(3.7, 2.55, .14, .16), gloss(INK));
    const screen = paint(640, 420, (c, w, h, state) => {
      round(c, 0, 0, w, h, 18, '#fff');
      if (state === 'app') {
        // the same native-feeling shape for all three
        round(c, 0, 62, w, 70, 0, '#ba172b'); write(c, name, w / 2, 99, 34, '#fff');
        for (let k = 0; k < 3; k++) { round(c, 24 + k * 204, 154, 184, 160, 18, '#f4f4f4'); gear(c, (i + k) % 4, 116 + k * 204, 234); }
        round(c, 0, h - 82, w, 82, 0, '#1d1f1f');
        for (let k = 0; k < 4; k++) round(c, 82 + k * 138, h - 62, 42, 42, 12, k === i ? '#ba172b' : '#ffffff55');
      } else own[i](c);
      round(c, 0, 0, w, 62, 0, '#e3e5e6');
      ['#ff5f57', '#febc2e', '#28c840'].forEach((col, k) => round(c, 18 + k * 26, 23, 16, 16, 8, col));
      write(c, name, w / 2 + 30, 32, 27, '#1d1f1f', 800);
    });
    mesh(g, new T.PlaneGeometry(3.52, 2.31), new T.MeshBasicMaterial({ map: screen, transparent: true, toneMapped: false }), 0, 0, .14).castShadow = false;
    g.screen = screen;
    g.home = [V(-4.3, 1, -.5), V(0, 3.15, -1.6), V(4.3, 1, -.5)][i];
    g.turn = [.32, 0, -.32][i];
    g.hit = burst(root, RED);
    g.js = label(root, '{ JS }', '#f2b63c', '#1d1f1f', .62);
    g.at = 2.1 + i * 1.15;
    return g;
  });
  const app = phone(root, (c, w, h, state) => {
    const n = Number(state || 0);
    round(c, 0, 0, w, h, 30, '#1d1f1f');
    write(c, 'BSN POCKET', w / 2, 78, 36, '#fff');
    ['bsnsports.com', 'My Team Shop', 'Sideline Store'].forEach((name, i) => {
      const y = 140 + i * 130;
      round(c, 22, y, w - 44, 110, 20, i < n ? '#fff' : '#ffffff1a');
      write(c, i < n ? name : '· · ·', w / 2, y + 57, 30, i < n ? '#1d1f1f' : '#8d9194', 800);
    });
    for (let i = 0; i < 4; i++) round(c, 40 + i * 76, h - 92, 48, 48, 14, i === 0 && n ? '#ba172b' : '#ffffff33');
  }, { w: 2.1, h: 3.9 });
  const sealed = label(root, 'No source access', '#1d1f1f', '#fff', .55);
  const won = label(root, '✓ One app', '#0f8a5f', '#fff', .9);
  const party = confetti(root);

  return t => {
    const fold = i => smooth(seg(t, 6 + i * .38, 6.9 + i * .38));
    let inside = 0;
    stores.forEach((g, i) => {
      const come = out(seg(t, i * .18, 1.1 + i * .18)), k = fold(i);
      const flip = seg(t, g.at + .55, g.at + 1.15);
      g.position.set(mix(g.home.x * 2.2, g.home.x, come), mix(g.home.y + 4, g.home.y, come) + Math.sin(t * 1.4 + i * 2) * .08, g.home.z);
      g.position.lerp(V(0, .1, 1.3), k);
      g.rotation.set(0, g.turn * (1 - k) + Math.sin(flip * PI) * (i === 2 ? -.5 : .5), k * (i - 1) * .5);
      g.scale.setScalar(Math.max(.001, (1 + .12 * Math.sin(flip * PI)) * (1 - k * .92)));
      g.visible = come > 0 && k < 1;
      g.screen.show(flip > .5 ? 'app' : '');
      const fly = seg(t, g.at, g.at + .6);
      g.js.position.set(mix(0, g.home.x, smooth(fly)), mix(1.2, g.home.y, smooth(fly)) + Math.sin(fly * PI) * 1.1, mix(1.8, g.home.z + .7, fly));
      g.js.pop(fly > 0 && fly < 1 ? back(seg(fly, 0, .3)) : 0);
      g.hit.position.set(g.home.x, g.home.y, g.home.z + .6);
      g.hit.at(seg(t, g.at + .55, g.at + 1.3));
      if (k >= 1) inside++;
    });
    const rise = back(seg(t, .7, 1.8));
    app.position.set(0, mix(-6, -.15, rise), 1.3);
    app.rotation.set(0, Math.sin(t * .8) * .14 + smooth(seg(t, 7.4, 8.5)) * PI * 2, 0);
    app.scale.setScalar(1 + stores.reduce((n, g, i) => Math.max(n, Math.sin(seg(fold(i), .75, 1) * PI) * .09), 0));
    app.screen.show(String(inside));
    sealed.position.set(-3.5, 3.35, .5);
    sealed.pop(t < 6 ? back(seg(t, 1.2, 1.7)) : 1 - seg(t, 6, 6.3));
    won.position.set(0, 2.75, 1.9);
    won.pop(back(seg(t, 7.5, 8.05)));
    party.at(t - 7.55, 0, .8, 2);
  };
}

/* ---------- play 3: a wall of phones flips to passed, then the trophy ---------- */
function shipPlay(root) {
  const phones = Array.from({ length: 12 }, (_, i) => {
    const ios = i % 2 === 0;
    const g = phone(root, (c, w, h, state) => {
      const done = state === 'done';
      round(c, 0, 0, w, h, 30, done ? '#dff5ea' : '#fff');
      if (done) { write(c, '✓', w / 2, h / 2 - 20, 230, '#0f8a5f'); }
      else { for (let k = 0; k < 4; k++) round(c, 50, 130 + k * 110, w - 100, 70, 16, '#e9eaea'); }
      write(c, ios ? 'iOS' : 'Android', w / 2, h - 80, 54, '#1d1f1f');
    }, { w: 1.25, h: 2.25, body: ios ? INK : 0x3a3f42 });
    const col = i % 6, row = Math.floor(i / 6), a = (col - 2.5) * .2;
    g.home = V(Math.sin(a) * 7.4, 1.55 - row * 2.55, (1 - Math.cos(a)) * 7.4 - .6);
    g.turn = -a;
    g.order = col + row * 6;
    return g;
  });
  const scan = mesh(root, new T.BoxGeometry(.09, 5.3, .09), new T.MeshBasicMaterial({ color: RED }), 0, .3, 1.6);
  const glow = mesh(root, new T.PlaneGeometry(1, 5.3), new T.MeshBasicMaterial({ color: RED, transparent: true, opacity: .14, depthWrite: false }), 0, .3, 1.55);
  glow.castShadow = false;
  const steps = ['Lint', 'Build', 'Smoke tests', 'Release'].map((s, i) => {
    const off = label(root, s, '#cfd1d1', '#4a4d4d', .56), on = label(root, s, i === 3 ? '#ba172b' : '#1d1f1f', '#fff', .56);
    off.position.set(-3.9 + i * 2.6, 3.7, 0); on.position.copy(off.position);
    return { off, on, at: [.5, 1.3, 2.1, 7][i] };
  });
  const cup = trophy(root);
  const stamp = label(root, 'CLEARED TO SHIP', '#ba172b', '#fff', 1.05);
  const party = confetti(root, 180);

  return t => {
    const won = smooth(seg(t, 6.7, 7.5));
    phones.forEach((g, i) => {
      const come = back(seg(t, i * .06, .65 + i * .06));
      const flip = smooth(seg(t, 2.1 + g.order * .36, 2.75 + g.order * .36));
      g.position.set(g.home.x * (1 + won * .16), g.home.y, g.home.z - won * 1.8 + Math.sin(flip * PI) * 1.3 + (1 - come) * 7);
      g.rotation.set(0, g.turn + flip * PI * 2, 0);
      g.scale.setScalar(Math.max(.001, come));
      g.screen.show(flip > .5 ? 'done' : '');
    });
    const sweep = seg(t, 2, 6.6);
    scan.visible = glow.visible = sweep > 0 && sweep < 1;
    scan.position.x = mix(-5, 5, sweep); glow.position.x = scan.position.x - .5;
    for (const s of steps) {
      const k = seg(t, s.at, s.at + .35);
      s.on.pop(k ? back(k) : 0); s.off.pop(k >= 1 ? 0 : 1);
    }
    cup.position.set(0, mix(-7, -2.1, back(seg(t, 6.8, 7.7))), 2.4);
    cup.rotation.y = t * 1.3;
    cup.scale.setScalar(1.5);
    cup.visible = t > 6.8;
    stamp.position.set(0, 1.25, 3.4);
    const hit = seg(t, 7.5, 7.85);
    stamp.pop(t < 7.5 ? 0 : mix(2.6, 1, out(hit)));
    party.at(t - 7.6, 0, .6, 2.6);
  };
}

/* ---------- play 4: no stored password, only a pass that expires ---------- */
function keyPlay(root) {
  const block = (x, color, title, edge) => {
    const g = group(root, x, -.2, 0);
    mesh(g, slab(2.3, 2.3, 1, .3), gloss(color));
    const tag = label(g, title, edge, '#fff', .62);
    tag.position.set(0, -1.85, .6);
    return g;
  };
  root.position.x = .55;
  root.scale.setScalar(.94);
  const gh = block(-4.5, INK, 'GitHub', '#1d1f1f');
  const aws = block(0, 0x2c3033, 'AWS · Terraform', '#1d1f1f');
  // a job card on GitHub, a shield on AWS
  for (let i = 0; i < 3; i++) mesh(gh, new T.BoxGeometry(1.3 - i * .25, .18, .1), std(i ? 0xffffff : RED), -i * .12, .42 - i * .42, .58);
  const shield = new T.Shape();
  shield.moveTo(0, .7); shield.lineTo(.6, .45); shield.quadraticCurveTo(.55, -.4, 0, -.72); shield.quadraticCurveTo(-.55, -.4, -.6, .45); shield.closePath();
  mesh(aws, new T.ExtrudeGeometry(shield, { depth: .14, bevelEnabled: true, bevelSize: .04, bevelThickness: .04 }), gloss(RED), 0, 0, .55);

  const vault = group(root, 4.5, -.2, 0);
  const steel = std(0xaeb4b8, { metalness: .75, roughness: .32 });
  mesh(vault, slab(2.5, 2.5, 1.1, .28), steel);
  const inside = mesh(vault, new T.CircleGeometry(.92, 48), new T.MeshBasicMaterial({ color: 0x0f8a5f }), 0, 0, .62);
  const boxes = [-.3, .08, .46].map(y => mesh(vault, new T.BoxGeometry(.85, .24, .22), std(0xffffff), 0, y - .08, .68));
  const hinge = group(vault, -.95, 0, .86);
  const door = group(hinge, .95, 0, 0);
  mesh(door, new T.CylinderGeometry(.98, .98, .28, 56), steel).rotation.x = PI / 2;
  const wheel = group(door, 0, 0, .24);
  mesh(wheel, new T.TorusGeometry(.46, .07, 12, 48), gloss(RED));
  for (let i = 0; i < 3; i++) mesh(wheel, new T.CylinderGeometry(.045, .045, .92, 10), gloss(RED)).rotation.z = i * PI / 3;
  const vtag = label(vault, 'Encrypted, versioned', '#1d1f1f', '#fff', .56);
  vtag.position.set(0, -1.85, .8);

  const stored = label(root, '✕ saved password', '#8d9194', '#fff', .7);
  const id = label(root, 'signed ID', '#ba172b', '#fff', .66);
  const key = group(root), gold = std(GOLD, { metalness: .85, roughness: .22, emissive: 0x3a2500 });
  mesh(key, new T.TorusGeometry(.42, .13, 16, 40), gold, -.55, 0, 0);
  mesh(key, new T.BoxGeometry(1.15, .18, .16), gold, .35, 0, 0);
  for (const x of [.62, .86]) mesh(key, new T.BoxGeometry(.13, .34, .16), gold, x, -.22, 0);
  const keyTag = label(root, 'short-lived', '#0f8a5f', '#fff', .52);
  const timer = mesh(root, new T.TorusGeometry(1, .065, 8, 64), new T.MeshBasicMaterial({ color: GREEN }));
  let arcShown = 1;
  const gate = label(root, '✓ Change request approved', '#0f8a5f', '#fff', .66);
  const hits = [burst(root, RED), burst(root, GOLD), burst(root, GREEN)];
  const arc = (k, a, b, high) => V(mix(a, b, k), .4 + Math.sin(k * PI) * high, 1.2);

  return t => {
    [gh, aws, vault].forEach((g, i) => {
      const come = back(seg(t, i * .18, .8 + i * .18));
      g.position.y = mix(-6, -.2, come);
      g.rotation.set(0, (1 - come) * 4 + Math.sin(t * .8 + i) * .12 + (1 - i) * .18, 0);
    });
    const fall = seg(t, 1.3, 2.3);
    stored.position.set(mix(0, 1.6, fall), 3 - fall * fall * 7, 1.5);
    stored.material.rotation = -fall * 2.2;
    stored.pop(t > .6 && fall < 1 ? back(seg(t, .6, 1)) : 0);
    const go = seg(t, 2.1, 3.3);
    id.position.copy(arc(smooth(go), -4.5, 0, 2.6));
    id.pop(go > 0 && go < 1 ? 1 : 0);
    hits[0].position.set(0, -.2, 1.5); hits[0].at(seg(t, 3.25, 3.9));
    // AWS hands back a key, which crosses to storage and runs out
    const born = seg(t, 3.5, 4.1), fly = smooth(seg(t, 4.7, 5.9)), life = 1 - seg(t, 4.1, 8.4);
    key.position.copy(fly ? arc(fly, 0, 4.5, 2.4) : V(0, mix(-.2, 2.1, out(born)), 1.4));
    key.rotation.set(0, t * (fly > 0 && fly < 1 ? 7 : 2.2), fly > 0 && fly < 1 ? -.3 : 0);
    key.scale.setScalar(t < 3.5 || life <= 0 ? .001 : back(born) * mix(.45, 1, clamp(life * 1.6)));
    key.visible = timer.visible = t >= 3.5 && life > 0;
    keyTag.position.set(key.position.x, key.position.y + 1.35, key.position.z);
    keyTag.pop(key.visible ? back(born) : 0);
    timer.position.copy(key.position);
    const left = Math.max(.02, Math.ceil(life * 60) / 60);
    if (left !== arcShown) { arcShown = left; timer.geometry.dispose(); timer.geometry = new T.TorusGeometry(1, .065, 8, 64, PI * 2 * left); }
    hits[1].position.set(4.5, -.2, 2); hits[1].at(seg(t, 5.85, 6.5));
    const open = smooth(seg(t, 6.3, 7.2)) - smooth(seg(t, 8.5, 9.2));
    wheel.rotation.z = -(smooth(seg(t, 5.9, 6.4)) - smooth(seg(t, 9.2, 9.6))) * PI * 2;
    hinge.rotation.y = -open * 2;
    inside.visible = boxes[0].visible = boxes[1].visible = boxes[2].visible = open > .02;
    gate.position.set(0, 3.45, .8);
    gate.pop(back(seg(t, 5.2, 5.75)));
    hits[2].position.set(0, 3.45, .8); hits[2].at(seg(t, 5.3, 6));
  };
}

/* ---------- the stage ---------- */
export async function mount(section) {
  await document.fonts.load('900 56px Figtree').catch(() => {});
  const canvas = document.createElement('canvas');
  canvas.className = 'stage3d';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1.6, .1, 100);
  scene.add(new T.HemisphereLight(0xffffff, 0x8d8a86, 2.1));
  const sun = new T.DirectionalLight(0xffffff, 2);
  sun.position.set(4, 9, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 1, far: 30 });
  scene.add(sun);

  // a practice field to stand on: yard lines fading into the page, and the shadows
  const lines = paint(1024, 512, (g, w, h) => {
    for (let x = 32; x < w; x += 96) { g.fillStyle = '#1d1f1f2e'; g.fillRect(x, 0, 4, h); }
    for (let x = 80; x < w; x += 96) for (let y = 150; y < h; x += 0, y += 210) { g.fillStyle = '#1d1f1f26'; g.fillRect(x - 14, y, 28, 4); }
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w / 2);
    fade.addColorStop(0, '#000'); fade.addColorStop(1, '#0000');
    g.fillStyle = fade; g.fillRect(0, 0, w, h);
  });
  const field = new T.Mesh(new T.PlaneGeometry(22, 11), new T.MeshBasicMaterial({ map: lines, transparent: true, depthWrite: false }));
  const shade = new T.Mesh(new T.PlaneGeometry(30, 16), new T.ShadowMaterial({ opacity: .17 }));
  shade.receiveShadow = true;
  for (const m of [field, shade]) { m.rotation.x = -PI / 2; m.position.y = -2.25; scene.add(m); }
  shade.position.y = -2.24;

  // built a play at a time and compiled off the main thread where the browser can, so nothing stutters
  const rest = () => new Promise(done => setTimeout(done, 30));
  const plays = [];
  for (const make of [bridgePlay, storesPlay, shipPlay, keyPlay]) {
    const root = group(scene);
    plays.push({ root, render: make(root) });
    await rest();
  }
  if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera).catch(() => {});
  plays.forEach(p => { p.root.visible = false; });

  let index = 0, clock = 0, last = 0, raf = 0, running = false, dirty = true;
  let yaw = 0, spin = 0, held = null, px = 0, py = 0, mx = 0, my = 0;

  const draw = () => {
    const t = clock % PLAY;
    plays[index].render(t);
    // swoop in from high and wide as a play begins, then drift; the pointer leans the view
    const come = out(seg(t, 0, 1.6));
    const fit = Math.max(1, 1.62 / camera.aspect);
    const angle = mix(-.75, 0, come) + Math.sin(t / PLAY * PI * 2) * .09 + yaw + mx * .12;
    const distance = mix(21, 14.4, come) * fit;
    const height = mix(8.5, 3.2, come) - my * 1.1;
    camera.position.set(Math.sin(angle) * distance, height, Math.cos(angle) * distance);
    camera.lookAt(0, .75, 0);
    renderer.render(scene, camera);
  };
  const frame = now => {
    raf = 0;
    const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
    last = now;
    clock += dt;
    mx += (px - mx) * Math.min(1, dt * 5);
    my += (py - my) * Math.min(1, dt * 5);
    if (held === null) { yaw += spin * dt; spin *= Math.exp(-3 * dt); yaw *= Math.exp(-.9 * dt); }
    draw();
    if (running && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const still = () => { if (!running && !raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };

  const size = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    draw();
  });
  size.observe(canvas);
  document.addEventListener('visibilitychange', () => { if (running && !document.hidden && !raf) { last = 0; raf = requestAnimationFrame(frame); } });

  canvas.addEventListener('pointerdown', e => { held = e.clientX; spin = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    const box = canvas.getBoundingClientRect();
    if (e.pointerType === 'mouse') { px = (e.clientX - box.left) / box.width * 2 - 1; py = (e.clientY - box.top) / box.height * 2 - 1; }
    if (held === null) return;
    const turn = (held - e.clientX) * .006;
    yaw = Math.max(-1.2, Math.min(1.2, yaw + turn));
    spin = turn * 30;
    held = e.clientX;
  });
  const release = () => { held = null; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { px = py = 0; });

  return {
    canvas,
    // jump to a moment of the current play
    seek(t) { clock = t; draw(); },
    // put the canvas in this play's place and start it from the top
    show(i, host) {
      if (i !== index || dirty) clock = 0;
      dirty = false;
      index = i;
      plays.forEach((p, n) => { p.root.visible = n === i; });
      if (canvas.parentNode !== host) host.append(canvas);
      still();
    },
    play(on) {
      if (on === running) return;
      running = on;
      last = 0;
      if (on) { clock = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }   // over any single frame still owed
      else { cancelAnimationFrame(raf); raf = 0; clock = 1.7; yaw = spin = 0; still(); }
    }
  };
}
