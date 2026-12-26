/* The UT campus, alive. Everything is pixel art on one grid, two pixels to a unit of a 520x216 field,
   painted at four times the field so things can move by less than a pixel of the art; only the sky is
   a smooth gradient. The Tower stands in daylight, the sun goes down, the Tower lights up burnt orange
   and the fireworks start; after a while the sun comes up again, there is a daytime show, and round it goes. Point at the Tower and its bell rings and a crowd runs over.
   Scroll away and back to see the show again.
   Without motion or script the still SVG scene underneath is what shows. */
(() => {
  const section = document.querySelector('#education');
  if (!section || !document.documentElement.classList.contains('motion')) return;
  const canvas = section.querySelector('.living');
  const button = section.querySelector('.light-tower');
  const g = canvas && canvas.getContext('2d');
  if (!g) return;

  const W = 520, H = 216, TOWER = 192, S = 4;
  const names = ['campus', 'campus-night', 'tower-lit'];
  const art = {};
  const windows = [[157,166,5,13],[174,166,5,13],[191,166,5,13],[208,166,5,13],[225,166,5,13],[242,166,5,13],[259,166,5,13],[113,168,4,11],[113,186,4,7],[123,168,4,11],[123,186,4,7],[133,168,4,11],[133,186,4,7],[292,168,4,11],[292,186,4,7],[302,168,4,11],[302,186,4,7],[312,168,4,11],[312,186,4,7],[322,168,4,11],[322,186,4,7],[152,142,3,6],[163,142,3,6],[174,142,3,6],[185,142,3,6],[196,142,3,6],[207,142,3,6],[218,142,3,6],[229,142,3,6],[240,142,3,6],[251,142,3,6],[262,142,3,6],[273,142,3,6],[168,195,10,7],[188,195,10,7],[208,195,10,7],[228,195,10,7],[248,195,10,7],[182,79,4,3],[182,89,4,3],[182,99,4,3],[182,109,4,3],[182,119,4,3],[182,129,4,3],[190,79,4,3],[190,89,4,3],[190,99,4,3],[190,109,4,3],[190,119,4,3],[190,129,4,3],[198,79,4,3],[198,89,4,3],[198,99,4,3],[198,109,4,3],[198,119,4,3],[198,129,4,3]];

  // a fixed scatter, so the scene looks the same on every visit
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const order = windows.map(() => rnd());
  const stars = Array.from({ length: 90 }, () => [rnd() * W | 0, rnd() * 140 | 0, rnd() * 6.3, rnd() < .12]);
    let pointer = null, glow = 0, onTower = false, volley = 0;
  let shimmer, halo;   // where the mouse is on the art, and how lit it has made the Tower
  const near = (x, y, r) => pointer && Math.hypot(pointer.x - x, pointer.y - y) < r;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const fine = v => Math.round(v * S) / S;   // the nearest painted pixel, a quarter of a unit
  const ramp = (t, a, b) => clamp((t - a) / (b - a));
  const dot = (x, y, w, h, colour) => { g.fillStyle = colour; g.fillRect(fine(x), fine(y), w, h); };
  const layer = (img, alpha = 1, dx = 0, dy = 0) => {
    if (alpha <= 0) return;
    g.globalAlpha = alpha; g.drawImage(img, fine(dx), fine(dy), W, H); g.globalAlpha = 1;
  };

  function tint(img, colour, amount) {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.globalAlpha = amount; x.fillStyle = colour; x.fillRect(0, 0, c.width, c.height);
    return c;
  }

  /* ---- the sky: one gradient whose colours slide from day through sunset into night ---- */
  const STOPS = [0, .14, .28, .42, .56, .7, .83, 1];
  const SKY = [
    ['#4f8fd6', '#579ada', '#64a2e0', '#7bb4e8', '#95c6ee', '#c2dff5', '#eceee4', '#f3ead8'],
    ['#3b3f7e', '#4b4485', '#66498a', '#99527f', '#c9616a', '#ea8055', '#fbb558', '#ffcb6b'],
    ['#070b1f', '#090d24', '#0b1029', '#101634', '#151d40', '#1d274d', '#283460', '#2b3763']
  ].map(row => row.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))));
  function sky(dusk, night) {
    const fill = g.createLinearGradient(0, 0, 0, H);
    STOPS.forEach((at, i) => {
      const c = SKY[0][i].map((day, k) => {
        const evening = day + (SKY[1][i][k] - day) * dusk;
        return Math.round(evening + (SKY[2][i][k] - evening) * night);
      });
      fill.addColorStop(at, `rgb(${c})`);
    });
    g.fillStyle = fill;
    g.fillRect(0, 0, W, H);
  }

  // a band of one of the pictures (they are twice the field's size), from row y, `tall` units high
  const band = (img, y, tall, dx = 0, dy = 0) => g.drawImage(img, 0, y * 2, W * 2, tall * 2, dx, y + dy, W, tall);

  /* ---- clouds: pixel art on the same grid as the buildings, each drifting at its own pace ---- */
  const CELL = .5;   // one pixel of the art, in units
  // lobes as [x, y, radius] in art pixels on a 90 x 32 field, the back ones first
  const PUFFS = [[[30, 16, 13], [47, 13, 13], [61, 18, 12], [17, 22, 10], [74, 23, 9], [39, 21, 11], [55, 23, 10], [27, 25, 8]],
    [[43, 14, 13], [26, 19, 12], [58, 16, 13], [13, 24, 8], [72, 22, 10], [35, 23, 10], [50, 24, 9], [64, 25, 8]],
    [[36, 14, 14], [53, 18, 13], [21, 21, 11], [68, 22, 10], [12, 25, 7], [44, 24, 10], [30, 25, 8], [59, 25, 8]]];
  const TONES = [   // lit rim to underside: day, sunset, night
    ['#ffffff', '#f6faff', '#e4f0fc', '#cde1f7', '#b2cef0', '#98b8e4'],
    ['#fff0d6', '#ffd3a8', '#f7ac93', '#d9838e', '#a96288', '#804a7c'],
    ['#66739f', '#4b588a', '#3a4674', '#2d3861', '#222c50', '#19213f']
  ];
  const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function puffs(shape, size) {
    const cols = Math.round(90 * size / CELL), rows = Math.round(32 * size / CELL), base = Math.round(30 * size / CELL);
    const tone = new Int8Array(cols * rows).fill(-1);
    PUFFS[shape].forEach(([cx, cy, r]) => {
      for (let j = 0; j < base; j++) for (let i = 0; i < cols; i++) {
        const dx = ((i + .5) * CELL / size - cx) / r, dy = ((j + .5) * CELL / size - cy) / r, d = Math.hypot(dx, dy);
        if (d > 1) continue;
        // lit from above and a little to the left; the rim catches the most
        const lit = -.45 * dx - .9 * dy, rim = d > .82 && lit > .35;
        let v = rim ? 0 : clamp(1.9 - lit * 2.6 + Math.max(0, j / base - .62) * 7, .6, 5);
        v = Math.floor(v + (DITHER[(j % 4) * 4 + i % 4] + .5) / 16 * .9);
        tone[j * cols + i] = Math.min(5, v);
      }
    });
    // the flat underside
    for (let j = base - 4; j < base; j++) for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      if (tone[k] >= 0) tone[k] = j === base - 4 ? Math.max(tone[k], 3) : 4;
    }
    return TONES.map(colours => {
      const c = document.createElement('canvas');
      c.width = cols; c.height = rows;
      const x = c.getContext('2d');
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const v = tone[j * cols + i];
        if (v < 0) continue;
        x.fillStyle = colours[v];
        x.fillRect(i, j, 1, 1);
      }
      return c;
    });
  }
  // [where it starts, height, size, art pixels a second, shape, strength]
  const clouds = [
    [60, 34, .42, 2.3, 0, .75], [210, 58, .36, 2.9, 2, .7], [330, 24, .32, 2.1, 1, .65], [455, 66, .45, 3.3, 0, .75],
    [130, 74, .55, 4.3, 1, .9], [395, 40, .62, 5.3, 2, .95],
    [-10, 92, 1.05, 8.6, 0, 1], [270, 68, .85, 6.7, 1, 1], [450, 100, .95, 10.6, 2, 1]
  ].map(c => [...c, puffs(c[4], c[2])]);
  function drift(t, dusk, night) {
    for (const [start, y, , speed, , strength, [day, evening, dark]] of clouds) {
      const w = day.width * CELL, h = day.height * CELL;
      const x = ((start + speed * t + w) % (W + w) + W + w) % (W + w) - w;
      for (const [img, a] of [[day, 1 - night], [evening, dusk * (1 - night)], [dark, night * .85]]) {
        if (a <= .002) continue;
        g.globalAlpha = a * strength;
        g.drawImage(img, fine(x), y, w, h);
      }
    }
    g.globalAlpha = 1;
  }

  /* ---- things that live in the scene ---- */
  // a sprite drawn once from rows of letters, one letter to a pixel of the art
  function sprite(rows, palette, flip) {
    const c = document.createElement('canvas');
    c.width = rows[0].length; c.height = rows.length;
    const x = c.getContext('2d');
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (!palette[ch]) return;
      x.fillStyle = palette[ch];
      x.fillRect(flip ? c.width - 1 - i : i, j, 1, 1);
    }));
    return c;
  }
  const put = (img, x, y) => g.drawImage(img, fine(x), fine(y), img.width / 2, img.height / 2);
  // someone standing in the scene: always solid, and after dark shaded by a blue copy laid over the top
  // (fading the sprite itself would let the building show through)
  function solid(img, x, y, dim, presence = 1) {
    g.globalAlpha = presence;
    put(img, x, y);
    if (dim > 0) {
      g.globalAlpha = presence * dim * .42;
      put(img.shaded ||= tint(img, '#0e1436', 1), x, y);
    }
    g.globalAlpha = 1;
  }

  // facing right: head and body, then the legs mid-stride and passing
  const BODY = ['....HHHH....', '...HhhHHH...', '...HHHFFF...', '...HFFFeF...', '...HFFFFF...', '....fFFf....', '...sSSSS....', '..BBSSSSS...', '..BBSAASS...', '..BbSAASS...', '..BbSSFFS...', '...sSSSSS...', '...PPPPPP...'];
  const CHEER = ['.F..HHHH..F.', '.A.HhhHHH.A.', '.A.HHHFFF.A.', '.A.HFFFeF.A.', '.AAHFFFFFAA.', '..A.fFFf.A..', '..AsSSSSAA..', '...SSSSSS...', '...SSSSSS...', '...sSSSSS...', '...sSSSSS...', '...sSSSSS...', '...PPPPPP...'];
  const STRIDE = ['...PPppPP...', '..PPp..PP...', '..PP....PP..', '.PP......PP.', '.PP......PP.', 'KKK......KKK'];
  const PASS = ['....PPpp....', '....PPpp....', '....PPp.....', '....PPp.....', '....PPp.....', '....KKKK....'];
  const STAND = ['...PPppPP...', '...PP..PP...', '...PP..PP...', '...PP..PP...', '...PP..PP...', '..KKK..KKK..'];
  const HAIR = [['#4a2e1d', '#6d4730'], ['#1f1712', '#41322a'], ['#c08a3e', '#e3b466'], ['#7a3a1e', '#a3582f']];
  const SKIN = [['#f4c9a2', '#d9a47e'], ['#e0a878', '#bd8357'], ['#a8714a', '#875636']];
  const SHIRTS = [['#bf5700', '#93420a'], ['#f4f1ea', '#c9c4ba'], ['#36506b', '#243850'], ['#c4552f', '#943a1e'], ['#2f6b3c', '#1f4a32'], ['#e8a13a', '#b9782a'], ['#6b4a8a', '#4c3366'], ['#2f7d86', '#1f5960']];
  const PANTS = [['#2e3550', '#1d2236'], ['#4a3b32', '#2f251f'], ['#3f6187', '#2c4766']];
  function person(i) {
    const [H1, h] = HAIR[i % 4], [F, f] = SKIN[(i * 2 + 1) % 3], [S1, s1] = SHIRTS[i % 8], [P, p] = PANTS[(i + 1) % 3];
    const palette = { H: H1, h, F, f, e: '#241a22', S: S1, s: s1, A: s1, B: i % 2 ? '#5a3a28' : '#243042', b: i % 2 ? '#3f281c' : '#171f2d', P, p, K: '#1b141c' };
    const frames = [[BODY, STRIDE], [BODY, PASS], [BODY, STRIDE], [BODY, PASS], [BODY, STAND], [CHEER, STAND]];
    return [false, true].map(flip => frames.map(([top, legs]) => sprite([...top, ...legs], palette, flip)));
  }
  // a few who are always strolling, and a crowd that turns up when the bell rings
  const walkers = [[209, 11, 40], [210, -8, 300], [211, 7, 170], [209, -13, 450], [212, 9, 95]]
    .map(([y, speed, x], i) => ({ y, speed, home: x, x, dir: Math.sign(speed), alpha: 1, art: person(i), extra: false }));
  const crowd = Array.from({ length: 22 }, (_, i) => {
    const ground = 204 + (i * 5) % 9 + rnd();
    return { ground, y: ground, spot: TOWER, x: TOWER, dir: 1, alpha: 0, art: person(i + 5), extra: true, speed: 30 + rnd() * 34, home: rnd() * 60 };
  });
  walkers.forEach(w => { w.ground = w.y; });
  const folk = [...walkers, ...crowd];
  const DOORS = [172, 192, 212, 232, 252];   // the arches of the Main Building
  let ringing = false, rung = false, since = 0;
  const shuffled = n => Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - .5);
  // every time the bell starts, deal out afresh who turns up when, where from and where to
  function call() {
    const turn = shuffled(crowd.length), place = shuffled(crowd.length), from = shuffled(crowd.length);
    crowd.forEach((w, i) => {
      w.delay = .15 + turn[i] * .14 + Math.random() * .25;
      w.linger = Math.random() * 1.4;
      w.spot = TOWER - 52 + place[i] * 4.8 + Math.random() * 3;
      if (w.alpha > 0) return;   // still on the way out: turn back from there
      // some step out of the doors, the rest turn up all along the lawn and the walk
      const door = from[i] < 7;
      w.sx = door ? DOORS[from[i] % DOORS.length] : 56 + (from[i] - 7) * 19 + Math.random() * 14;
      w.sy = door ? 198 : w.ground;
    });
    walkers.forEach((w, i) => { w.delay = Math.random() * .9; w.spot = TOWER + (i - 2) * 17 + Math.random() * 8; });
  }
  function people(t, dt, dim) {
    if (ringing !== rung) { rung = ringing; since = 0; if (ringing) call(); }
    since += dt;
    for (const w of folk.sort((a, b) => a.y - b.y)) {   // nearer ones drawn over farther ones
      let frame = 4, lift = 0;
      const coming = ringing && since >= w.delay;
      if (coming) {
        if (w.extra && w.alpha <= 0) { w.x = w.sx; w.y = w.sy; }
        const gap = w.spot - w.x, drop = w.ground - w.y, far = Math.hypot(gap, drop);
        w.alpha = Math.min(1, w.alpha + dt * 4);
        if (far > 1) {   // running over
          const step = Math.min(far, (w.extra ? w.speed : 60) * dt) / far;
          w.dir = Math.sign(gap) || w.dir;
          w.x += gap * step; w.y += drop * step;
          frame = Math.floor(t * 12 + w.home) & 3;
        } else {         // there: some cheer and hop, the rest look up
          w.dir = w.x < TOWER ? 1 : -1;
          const jump = Math.sin(t * 7 + w.home * 1.7);
          if (jump > -.2) { frame = 5; lift = Math.max(0, jump) * 3; }
        }
      } else if (w.extra) {
        if (w.alpha <= 0) continue;
        if (ringing || since < w.linger) frame = 4;   // not their turn to move yet
        else {
          w.dir = w.x < TOWER ? -1 : 1;
          w.x += w.dir * w.speed * .6 * dt;
          w.alpha -= dt * .9;
          frame = Math.floor(t * 8 + w.home) & 3;
          if (w.alpha <= 0) continue;
        }
      } else {
        w.dir = Math.sign(w.speed);
        w.x = (w.x + w.speed * dt + 10 + W + 20) % (W + 20) - 10;
        w.y += (w.ground - w.y) * Math.min(1, dt * 4);
        frame = Math.floor(t * 7 + w.home) & 3;
        if (near(w.x, w.y, 12)) lift = Math.abs(Math.sin(t * 11)) * 6;
      }
      const bob = frame === 1 || frame === 3 ? .5 : 0;
      const presence = Math.min(1, w.alpha * 5);
      g.globalAlpha = presence * .25; dot(w.x - 2.5, w.y + 3.5, 6, 1, '#3a2214');
      solid(w.art[w.dir < 0 ? 1 : 0][frame], w.x - 3, w.y - 5.5 - bob - lift, dim, presence);
    }
    g.globalAlpha = 1;
  }

  // a longhorn ambling across the lawn, legs and tail on the move
  const HORN = [0, 1, 2, 3].map(step => {
    const c = document.createElement('canvas');
    c.width = 50; c.height = 30;
    const x = c.getContext('2d');
    const px = (a, b, w, h, colour) => { x.fillStyle = colour; x.fillRect(a, b, w, h); };
    const hide = '#bf5700', lit = '#dd7416', deep = '#8c3f00', pale = '#f6e7cf', cream = '#d9c4a0', dark = '#3a2214';
    const swing = [0, 1, 0, -1][step];
    px(3, 12, 2, 7, deep); px(2 + swing, 18, 2, 5, deep); px(1 + swing, 22, 4, 3, dark);                       // tail
    for (const [at, far, move] of [[11, 1, 2], [27, 1, 0], [7, 0, 0], [23, 0, 2]]) {                         // legs
      const stride = [-2, 0, 2, 0][(step + move) % 4];
      px(at, 20, 4, 4, far ? deep : hide); px(at + (stride >> 1), 23, 3, 4, far ? deep : hide); px(at + stride, 26, 3, 3, dark);
    }
    px(6, 10, 26, 12, hide); px(4, 12, 2, 8, hide); px(32, 12, 2, 8, hide);
    px(7, 10, 24, 2, lit); px(9, 9, 10, 1, lit); px(6, 20, 26, 2, deep);
    px(13, 13, 9, 6, pale); px(15, 12, 5, 1, pale); px(22, 15, 3, 3, pale); px(11, 17, 2, 2, pale); px(14, 19, 6, 1, cream);
    px(29, 8, 7, 9, hide); px(30, 8, 5, 1, lit);                                                               // neck
    px(32, 6, 11, 10, hide); px(33, 6, 8, 1, lit); px(39, 11, 6, 7, pale); px(40, 17, 5, 1, cream);              // head
    px(43, 13, 1, 2, dark); px(41, 16, 3, 1, dark); px(35, 9, 2, 2, dark); px(35, 9, 1, 1, '#fff');
    px(30, 7, 3, 3, deep);                                                                                     // ear
    px(27, 4, 8, 2, pale); px(22, 3, 6, 2, pale); px(20, 1, 3, 2, cream); px(19, 0, 2, 1, dark);              // horns
    px(39, 4, 7, 2, pale); px(44, 3, 4, 2, pale); px(47, 1, 2, 2, cream); px(48, 0, 2, 1, dark);
    px(35, 5, 4, 2, cream);
    return c;
  });
  // the same longhorn stood up on its hind legs: every pose is drawn from its parts, pixel by pixel
  const HIDE = '#bf5700', LIT = '#dd7416', DEEP = '#8c3f00', PALE = '#f6e7cf', CREAM = '#d9c4a0', DARK = '#3a2214';
  function canvasOf(w, h, paint) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    paint((a, b, wide, tall, colour) => { x.fillStyle = colour; x.fillRect(a, b, wide, tall); });
    return c;
  }
  // finished like the stone and the people: no outline, light from the upper left, shaded edges, grain
  function coat(img) {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), px = d.data, was = px.slice();
    const empty = (i, j) => i < 0 || j < 0 || i >= c.width || j >= c.height || !was[(j * c.width + i) * 4 + 3];
    for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
      const k = (j * c.width + i) * 4;
      if (!was[k + 3]) continue;
      let f = 1;
      if (empty(i + 1, j) || empty(i, j + 1)) f = .72;
      else if (empty(i - 1, j) || empty(i, j - 1)) f = 1.14;
      else if (empty(i + 2, j) || empty(i, j + 2)) f = .88;
      const grain = (i * 7 + j * 13 + (i * j) % 5) % 11;
      if (grain === 0) f *= 1.1; else if (grain === 5) f *= .9;
      for (let n = 0; n < 3; n++) px[k + n] = Math.min(255, was[k + n] * f);
    }
    x.putImageData(d, 0, 0);
    return c;
  }
  // a limb: square steps from the shoulder or hip to the hoof
  function limb(px, [x0, y0], [x1, y1], colour) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    const dot5 = (a, b, c) => { px(a - 1, b - 2, 3, 5, c); px(a - 2, b - 1, 5, 3, c); };
    for (let i = 0; i <= n; i++) dot5(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), colour);
    dot5(x1, y1, '#4a2e1d'); px(x1 - 1, y1 + 1, 3, 2, DARK); px(x1 - 1, y1 - 1, 2, 1, '#7a5238');
  }
  // a football, pixel by pixel at any angle: pointed ends, a white stripe near each, and the laces
  function pigskin(px, cx, cy, turn) {
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const at = (a, b) => [(a - cx) * cos + (b - cy) * sin, (b - cy) * cos - (a - cx) * sin];   // along and across it
    const half = u => Math.abs(u) > 9.5 ? -1 : 5.6 * Math.pow(1 - (u / 9.8) ** 2, .8);
    const inside = (a, b) => { const [u, v] = at(a, b); return Math.abs(v) <= half(u); };
    for (let b = Math.floor(cy - 11); b <= cy + 11; b++) for (let a = Math.floor(cx - 11); a <= cx + 11; a++) {
      const x = a + .5, y = b + .5;
      if (!inside(x, y)) continue;
      const [u, v] = at(x, y);
      let colour = !inside(x, y + 1) || !inside(x + 1, y) ? '#5a2c10' : !inside(x, y - 1) || !inside(x - 1, y) ? '#d08a52' : v < -1.5 ? '#b56a34' : v < 2 ? '#9a5122' : '#7c3d18';
      if (Math.abs(u) > 5 && Math.abs(u) < 6.8) colour = v < 2 ? '#fff' : '#d9cfc2';   // the stripes
      if (Math.abs(u) < 3.8 && v > -2.4 && v < -1.2) colour = '#fff';                  // the seam
      if (Math.abs(u) < 3.8 && v > -3.8 && v < .4 && ((u + 9) % 2.4) < 1) colour = '#fff';   // its stitches
      px(a, b, 1, 1, colour);
    }
  }
  // 44 x 48 art pixels; hands and feet are where the hooves go, sway shifts the hips, back shows the far side
  function upright({ hands, feet, sway = 0, nod = 0, back = false, ball }) {
    return coat(canvasOf(44, 48, px => {
      const cx = 22;
      limb(px, [cx - 5 + sway, 34], feet[0], DEEP); limb(px, [cx + 5 + sway, 34], feet[1], back ? DEEP : HIDE);
      // the trunk, wider at the chest than the hips
      for (let y = 20; y < 37; y++) {
        const half = y < 23 ? 8 : y < 32 ? 9 : 8, at = cx + Math.round(sway * (y - 20) / 16);
        px(at - half, y, half * 2, 1, HIDE); px(at - half, y, 3, 1, LIT); px(at + half - 3, y, 3, 1, DEEP);
        if (!back && y > 23 && y < 36) px(at - 4, y, 8, 1, PALE);
      }
      if (back) {
        px(cx - 4 + sway, 25, 6, 5, PALE); px(cx + 2 + sway, 30, 3, 3, PALE);
        limb(px, [cx + sway, 36], [cx + sway * 3, 45], HIDE);   // tail
      }
      // head
      const hy = 7 + nod;
      px(cx - 7, hy, 14, 13, HIDE); px(cx - 6, hy - 1, 12, 1, LIT); px(cx - 7, hy, 3, 13, LIT); px(cx + 4, hy, 3, 13, DEEP);
      for (const side of [-1, 1]) {
        const at = (n, w) => side < 0 ? cx - n - w : cx + n;
        px(at(7, 4), hy + 3, 4, 3, DEEP);                                           // ear
        px(at(6, 7), hy - 1, 7, 3, PALE); px(at(11, 6), hy - 3, 6, 3, PALE);          // horns
        px(at(15, 4), hy - 5, 4, 3, CREAM); px(at(18, 2), hy - 6, 2, 2, DARK);
      }
      if (!back) {
        px(cx - 2, hy, 4, 7, PALE);
        px(cx - 5, hy + 4, 3, 3, DARK); px(cx + 2, hy + 4, 3, 3, DARK); px(cx - 5, hy + 4, 1, 1, '#fff'); px(cx + 2, hy + 4, 1, 1, '#fff');
        px(cx - 5, hy + 8, 10, 6, PALE); px(cx - 4, hy + 14, 8, 1, CREAM);
        px(cx - 3, hy + 10, 2, 2, DARK); px(cx + 1, hy + 10, 2, 2, DARK); px(cx - 2, hy + 13, 4, 1, DARK);
      }
      limb(px, [cx - 8, 23], hands[0], HIDE); limb(px, [cx + 8, 23], hands[1], HIDE);
      if (ball) pigskin(px, ...ball);
    }));
  }
  const CLIMB = [
    upright({ back: true, hands: [[9, 6], [37, 20]], feet: [[13, 45], [31, 40]], sway: -1 }),
    upright({ back: true, hands: [[8, 13], [36, 13]], feet: [[14, 43], [30, 43]] }),
    upright({ back: true, hands: [[7, 20], [35, 6]], feet: [[13, 40], [31, 45]], sway: 1 }),
    upright({ back: true, hands: [[8, 13], [36, 13]], feet: [[14, 43], [30, 43]] })
  ];
  const DANCE = [
    upright({ hands: [[4, 12], [38, 31]], feet: [[13, 45], [36, 40]], sway: -3 }),
    upright({ hands: [[5, 24], [39, 24]], feet: [[14, 45], [30, 45]], nod: 2 }),
    upright({ hands: [[6, 31], [40, 12]], feet: [[8, 40], [31, 45]], sway: 3 }),
    upright({ hands: [[5, 24], [39, 24]], feet: [[14, 45], [30, 45]], nod: 2 }),
    upright({ hands: [[6, 5], [38, 5]], feet: [[9, 44], [35, 44]] }),
    upright({ hands: [[4, 16], [40, 16]], feet: [[15, 45], [29, 45]], nod: 1 })
  ];
  const THROW = [   // wound up, over the top, followed through
    upright({ hands: [[5, 22], [39, 8]], feet: [[11, 45], [33, 45]], sway: 2, ball: [36, 8, -.9] }),
    upright({ hands: [[6, 27], [30, 3]], feet: [[11, 45], [33, 45]], ball: [28, 7, -.35] }),
    upright({ hands: [[10, 30], [3, 27]], feet: [[11, 45], [33, 45]], sway: -3, nod: 2 })
  ];
  // the jump off the Tower has drawings of its own, side on, on all four legs: pushing off, stretched out
  // in the air, and reaching for the ground. front and back say how far each end is tipped down, in
  // pixels; the legs run from the belly to the hooves given
  function leaping({ front, back, fore, hind, tail }) {
    return coat(canvasOf(52, 42, px => {
      const hide = '#bf5700', lit = '#dd7416', deep = '#8c3f00', pale = '#f6e7cf', cream = '#d9c4a0', dark = '#3a2214';
      const run = ([x0, y0], [x1, y1], wide, colour) => {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        for (let i = 0; i <= n; i++) px(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), wide, wide, colour);
      };
      const leg = (hip, hoof, colour) => { run(hip, hoof, 4, colour); px(hoof[0], hoof[1] + 1, 4, 3, dark); };
      const lie = a => Math.round(back + (front - back) * Math.min(1, Math.max(0, (a - 4) / 30)));   // the slope of its back
      run([7, 17 + back], tail, 2, deep); px(tail[0] - 1, tail[1], 4, 3, dark);
      leg([13, 26 + back], hind[1], deep); leg([29, 26 + front], fore[1], deep);                        // far legs
      for (let a = 4; a < 34; a++) {   // the body, column by column
        const y = 14 + lie(a), tall = a < 6 || a > 31 ? 10 : 14, top = a < 6 || a > 31 ? y + 2 : y;
        px(a, top, 1, tall, hide); px(a, top, 1, 2, lit); px(a, top + tall - 2, 1, 2, deep);
      }
      px(13, 17 + lie(17), 9, 6, pale); px(15, 16 + lie(17), 5, 1, pale); px(22, 19 + lie(23), 3, 3, pale);
      leg([9, 27 + back], hind[0], hide); leg([25, 27 + front], fore[0], hide);                         // near legs
      const h = front;
      px(29, 12 + h, 7, 9, hide); px(32, 10 + h, 11, 10, hide); px(33, 10 + h, 8, 1, lit);
      px(39, 15 + h, 6, 7, pale); px(40, 21 + h, 5, 1, cream);
      px(43, 17 + h, 1, 2, dark); px(41, 20 + h, 3, 1, dark); px(35, 13 + h, 2, 2, dark); px(35, 13 + h, 1, 1, '#fff');
      px(30, 11 + h, 3, 3, deep);
      px(27, 8 + h, 8, 2, pale); px(22, 7 + h, 6, 2, pale); px(20, 5 + h, 3, 2, cream); px(19, 4 + h, 2, 1, dark);
      px(39, 8 + h, 7, 2, pale); px(44, 7 + h, 4, 2, pale); px(47, 5 + h, 2, 2, cream); px(48, 4 + h, 2, 1, dark);
      px(35, 9 + h, 4, 2, cream);
    }));
  }
  const JUMP = [
    leaping({ front: -4, back: 2, fore: [[31, 27], [35, 26]], hind: [[2, 36], [7, 37]], tail: [1, 28] }),
    leaping({ front: 0, back: 0, fore: [[36, 31], [40, 29]], hind: [[0, 31], [5, 30]], tail: [0, 11] }),
    leaping({ front: 3, back: -3, fore: [[31, 36], [36, 35]], hind: [[7, 29], [13, 28]], tail: [2, 4] })
  ];
  const STRIDE_R = HORN.map(coat);
  const STRIDE_L = STRIDE_R.map(img => {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(img, 0, 0);
    return c;
  });
  // end over end: each turn of the ball is its own drawing
  const BALL = Array.from({ length: 16 }, (_, n) => canvasOf(22, 22, px => pigskin(px, 11, 11, n / 16 * Math.PI * 2)));

  // where it stands on the lawn before climbing, and the roof it ends up on
  const FOOT = 158, LAWN = 209, ROOF = 133;
  const horn = { x: 300, y: LAWN, mode: 'stroll', dir: 1, time: 0, thrown: false, speed: 90, vy: 0 };
  const BAR = 1.6;   // one dance and throw
  let balls = [];
  function herd(t, dt) {
    const h = horn;
    // the mouse has left while it is up the building: it jumps straight off, from wherever it is
    if (!ringing && (h.mode === 'climb' || h.mode === 'roof')) { h.mode = 'leap'; h.time = 0; h.vy = -60; h.thrown = false; }
    const wanted = ringing;
    h.time += dt;
    const to = mode => { h.mode = mode; h.time = 0; };
    if (h.mode === 'stroll') {
      h.dir = 1; h.x += 5 * dt; h.y = LAWN - 1;
      if (h.x > W + 40) h.x = -40;
      if (wanted) { h.speed = Math.max(70, Math.abs(FOOT - h.x) / 1.4); to('come'); }
    } else if (h.mode === 'come') {
      const gap = FOOT - h.x;
      h.dir = Math.sign(gap) || h.dir;
      h.x += h.dir * Math.min(Math.abs(gap), h.speed * dt);
      if (!wanted) to('stroll');
      else if (Math.abs(FOOT - h.x) < .5) to('climb');
    } else if (h.mode === 'climb') {
      h.y -= 46 * dt;
      if (h.y <= ROOF) { h.y = ROOF; to('roof'); }
    } else if (h.mode === 'roof') {
      // a short dance, then a fistful of footballs
      const beat = h.time % BAR;
      if (beat > 1.3 && !h.thrown) {
        h.thrown = true;
        const first = Math.random() < .5 ? -1 : 1;
        for (let i = 0; i < 3; i++) {   // to both sides, each on its own arc
          const side = i === 1 ? -first : first;
          balls.push({ x: h.x - 2, y: h.y - 22, vx: side * (22 + i * 24 + Math.random() * 18), vy: -92 + i * 16 - Math.random() * 30, age: Math.random() });
        }
      }
      if (beat < 1) h.thrown = false;
    } else if (h.mode === 'leap') {
      h.vy += 620 * dt; h.y += h.vy * dt; h.x += 40 * dt; h.dir = 1;
      if (h.vy > 0 && h.y >= LAWN - 1) { h.y = LAWN - 1; to('stroll'); }   // straight onto its four legs
    }
    balls = balls.filter(q => {
      q.age += dt; q.vy += 120 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.y > 210 && q.vy > 0) { if (q.bounced) return false; q.bounced = true; q.y = 210; q.vy *= -.4; q.vx *= .6; }
      return q.x > -20 && q.x < W + 20;
    });
  }
  function longhorn(t, dim) {
    const h = horn;
    const shade = dim * (h.mode === 'stroll' ? 1 : .5);   // brighter up by the lit Tower
    if (h.mode === 'stroll' || h.mode === 'come') {
      const hop = h.mode === 'stroll' && near(h.x, h.y - 6, 16) ? Math.abs(Math.sin(t * 9)) * 7 : 0;
      solid((h.dir < 0 ? STRIDE_L : STRIDE_R)[Math.floor(t * (h.mode === 'come' ? 13 : 6)) & 3], h.x - 13, h.y - 14.5 - hop, shade);
    } else if (h.mode === 'leap') {
      solid(JUMP[h.vy < -10 ? 0 : h.vy < 170 ? 1 : 2], h.x - 13, h.y - 18, shade);
    } else {
      let img;
      if (h.mode !== 'roof') img = CLIMB[Math.floor(h.y / 5) & 3];
      else {
        const beat = h.time % BAR;
        img = beat < 1 ? DANCE[Math.floor(h.time * 7) % DANCE.length] : THROW[beat < 1.22 ? 0 : beat < 1.38 ? 1 : 2];
      }
      const bounce = h.mode === 'roof' && h.time % BAR < 1 ? Math.abs(Math.sin(h.time * Math.PI * 3)) * 1.5 : 0;
      solid(img, h.x - 11, h.y - 23.5 - bounce, shade);
    }
  }
  function footballs() {
    for (const q of balls) put(BALL[((Math.floor(q.age * 18 * Math.sign(q.vx)) % 16) + 16) % 16], q.x - 5.5, q.y - 5.5);
  }

  // wings up, level, down
  const WINGS = [['w.........w', '.ww.....ww.', '...wwbww...', '.....bb....'], ['...........', 'wwww...wwww', '....wbw....', '.....bb....'], ['...........', '....wbw....', '..wwwbbww..', 'ww.......ww']];
  const BIRDS = ['#1c2f46', '#2c4a6a'].map(colour => WINGS.map(rows => sprite(rows, { w: colour, b: colour })));
  function birds(t, alpha) {
    if (alpha <= 0) return;
    g.globalAlpha = alpha;
    for (let flock = 0; flock < 2; flock++) {
      const lead = ((t * (22 + flock * 9) + flock * 260) % (W + 140)) - 60;
      const base = flock ? 96 : 48;
      for (let i = 0; i < 7; i++) {
        const side = i % 2 ? 1 : -1, rank = Math.ceil(i / 2);
        let x = lead - rank * 9, y = base + side * rank * 5 + Math.sin(t * 2 + i) * 2;
        if (near(x, y, 46)) {
          const away = Math.hypot(x - pointer.x, y - pointer.y) || 1, push = (46 - away) / away;
          x += (x - pointer.x) * push; y += (y - pointer.y) * push;
        }
        put(BIRDS[flock][[0, 1, 2, 1][Math.floor(t * 9 + i * .9) & 3]], x - 2.5, y - 1);
      }
    }
    g.globalAlpha = 1;
  }

  /* ---- the bell: it swings in the lantern at the top of the Tower and sends out its notes ---- */
  // every position of the swing is drawn on its own, pixel by pixel, so the bell keeps its shape.
  // Down from the pin, in art pixels: [depth, half width] along the bell's side
  const SIDE = [[0, 1.5], [2.5, 2], [3, 4], [5, 5.2], [8, 5.6], [12, 6.2], [15, 7.4], [17, 9], [19, 9.4]];
  const halfAt = v => {
    if (v < 0 || v > 19) return -1;
    const n = SIDE.findIndex(([d]) => d >= v), [d0, h0] = SIDE[Math.max(0, n - 1)], [d1, h1] = SIDE[n];
    return d1 === d0 ? h1 : h0 + (h1 - h0) * (v - d0) / (d1 - d0);
  };
  const SWING = 4, LEAN = .36;   // frames to each side, and how far the last one leans (radians)
  const BELLS = Array.from({ length: SWING * 2 + 1 }, (_, n) => {
    const lean = (n - SWING) / SWING * LEAN, cos = Math.cos(lean), sin = Math.sin(lean);
    const c = document.createElement('canvas');
    c.width = 40; c.height = 28;
    const x = c.getContext('2d'), px = (a, b, colour) => { x.fillStyle = colour; x.fillRect(a, b, 1, 1); };
    // where a pixel falls on the upright bell: across from its middle, and down from the pin
    const local = (a, b) => [(a - 20) * cos + (b - 1) * sin, (b - 1) * cos - (a - 20) * sin];
    const solid = (a, b) => {
      let hits = 0;
      for (const [da, db] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) {
        const [u, v] = local(a + da, b + db);
        if (Math.abs(u) <= halfAt(v)) hits++;
      }
      return hits >= 2;
    };
    // the clapper swings behind, a beat late
    const late = -lean * .55, cx = 20 - Math.sin(lean + late) * 20.5, cy = 1 + Math.cos(lean + late) * 20.5;
    for (let b = 0; b < c.height; b++) for (let a = 0; a < c.width; a++) {
      const d = Math.hypot(a + .5 - cx, b + .5 - cy);
      if (d < 2.6) px(a, b, d > 1.7 ? '#3a2214' : a + .5 < cx && b + .5 < cy ? '#fff0c2' : '#d9963a');
    }
    for (let b = 0; b < c.height; b++) for (let a = 0; a < c.width; a++) {
      if (!solid(a, b)) continue;
      const edge = !solid(a - 1, b) || !solid(a + 1, b) || !solid(a, b - 1) || !solid(a, b + 1);
      const [u, v] = local(a + .5, b + .5), across = u / Math.max(1, halfAt(v));
      // lit from the left, with raised bands at the shoulder and the lip
      let colour = across < -.62 ? '#ffd877' : across < -.38 ? '#fff0c2' : across < .25 ? '#f2b441' : across < .65 ? '#d9962f' : '#a96a22';
      if ((v > 5.5 && v < 6.6) || (v > 14.6 && v < 15.7)) colour = across < 0 ? '#c8862c' : '#8a5418';
      if (v > 16.8) colour = across < -.3 ? '#ffe39a' : across < .4 ? '#e8a838' : '#b9782a';
      px(a, b, edge ? '#3a2214' : colour);
    }
    return c;
  });
  const NOTE = ['...nn', '...n.n', '...n..', '.nnn..', 'nnnn..', '.nn...'];
  const NOTES = ['#ffffff', '#ffd36b'].map(n => sprite(NOTE, { n }));
  let toll = 0, sound = 0;   // how far the bell has appeared, and how long it has been ringing
  function ring(dt) {
    toll = clamp(toll + (ringing ? dt * 5 : -dt * 2));
    sound = ringing ? sound + dt : toll ? sound + dt : 0;
    if (!toll) return;
    const swing = Math.sin(sound * 7) * toll;
    g.globalAlpha = toll;
    // the loggia opens up behind it
    dot(TOWER - 8, 26, 16, 16, '#241a22'); dot(TOWER - 8, 26, 16, 1.5, '#4a3628');
    dot(TOWER - 8, 26, 1.5, 16, '#f3e4c4'); dot(TOWER + 6.5, 26, 1.5, 16, '#b59a74');
    dot(TOWER - 7, 28, 14, 1, '#7a5238');
    put(BELLS[SWING + Math.round(swing * SWING)], TOWER - 10, 28);
    // the wooden yoke it hangs from, which stays put
    dot(TOWER - 6, 27, 12, 2, '#5a3a28'); dot(TOWER - 6, 27, 12, .5, '#9a6c46');
    dot(TOWER - 1, 28, 2, 1.5, '#2b2330'); dot(TOWER - .5, 28.5, 1, .5, '#c9c4ba');
    // rings of sound, and notes drifting up and away
    for (let n = 0; n < 3; n++) {
      const age = (sound * 1.1 + n / 3) % 1, r = 12 + age * 30;
      if (sound < n / 3.3) continue;
      g.globalAlpha = toll * (1 - age);
      for (let a = -.7; a <= .7; a += 1.6 / r) for (const side of [-1, 1]) dot(TOWER + side * Math.cos(a) * r, 34 + Math.sin(a) * r, 1, 1, '#fff3cf');
    }
    for (let n = 0; n < 6; n++) {
      const age = (sound * .55 + n / 6) % 1, side = n % 2 ? 1 : -1;
      if (sound < n * .3) continue;
      g.globalAlpha = toll * Math.min(1, (1 - age) * 2);
      put(NOTES[(n >> 1) & 1], TOWER + side * (14 + age * 34) - 1.5 + Math.sin(age * 9 + n) * 3, 34 - age * 22 + (n % 3) * 5);
    }
    g.globalAlpha = 1;
  }

  /* ---- fireworks ---- */
  let sparks = [], rockets = [], nextRocket = 0;
  const colours = ['#ff8a1f', '#ffc46b', '#ffffff', '#bf5700', '#ffe08a'];
  function launch(x, top) {
    rockets.push({ x: x ?? 90 + Math.random() * 200, y: 150, top: top ?? 28 + Math.random() * 56, colour: colours[Math.random() * colours.length | 0] });
  }
  function burst(r, head = 0) {   // head: seconds it has already been open
    for (const [n, speed, colour] of [[40, 66, r.colour], [26, 40, '#ffffff'], [14, 18, r.colour]]) {
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + speed, v = speed + Math.random() * 7;
        const vx = Math.cos(a) * v, vy = Math.sin(a) * v;
        sparks.push({ x: r.x + vx * head, y: r.y + vy * head, vx, vy, life: 1.5, colour });
      }
    }
  }
  function fireworks(dt) {
    rockets = rockets.filter(r => {
      r.y -= 120 * dt;
      dot(r.x, r.y, 1, 3, '#ffe9b0'); dot(r.x, r.y + 4, 1, 2, '#ff8a1f');
      if (r.y > r.top) return true;
      burst(r); return false;
    });
    sparks = sparks.filter(s => {
      s.life -= dt; s.vx *= 1 - 1.6 * dt; s.vy = s.vy * (1 - 1.6 * dt) + 22 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.life <= 0) return false;
      g.globalAlpha = clamp(s.life);
      const big = s.life > .7 ? 1.5 : 1;
      dot(s.x, s.y, big, big, s.colour);
      if (s.life > 1.1) dot(s.x + .25, s.y + .25, .5, .5, '#fff');
      if (s.life > .5) for (const back of [.04, .08]) dot(s.x - s.vx * back, s.y - s.vy * back, .5, .5, s.colour); // a short tail
      g.globalAlpha = 1;
      return true;
    });
  }

  // the moon, shaded round its lower edge and pocked with craters
  const moon = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 36;
    const x = c.getContext('2d');
    const craters = [[11, 11, 4], [24, 22, 3.5], [14, 25, 2.5], [23, 9, 2], [8, 19, 1.5], [28, 15, 1.5]];
    for (let j = 0; j < 36; j++) for (let i = 0; i < 36; i++) {
      const dx = i - 17.5, dy = j - 17.5;
      if (Math.hypot(dx, dy) > 17.8) continue;
      const hit = craters.find(([a, b, r]) => Math.hypot(i - a, j - b) <= r);
      const shade = Math.hypot(dx + 4, dy + 4) > 18.5;
      x.fillStyle = hit ? (j - hit[1] < -hit[2] * .3 ? '#bdb492' : '#d9d0b0') : shade ? '#ded5b4' : '#f6efd2';
      x.fillRect(i, j, 1, 1);
    }
    return c;
  })();

  /* ---- the daytime show: a plane towing a banner, hot air balloons, balloons let go from the lawn ---- */
  const GLYPHS = { H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'], E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'], "'": ['.##', '.##', '.#.', '#..', '...', '...', '...'], ' ': ['...', '...', '...', '...', '...', '...', '...'] };
  const WORDS = "HOOK 'EM";
  const BANNER = (() => {
    const wide = [...WORDS].reduce((n, ch) => n + GLYPHS[ch][0].length * 2 + 2, 12);
    return canvasOf(wide, 24, px => {
      px(0, 0, wide, 24, '#bf5700'); px(0, 0, wide, 2, '#dd7416'); px(0, 22, wide, 2, '#8c3f00');
      let at = 7;
      for (const ch of WORDS) {
        GLYPHS[ch].forEach((row, j) => [...row].forEach((dotted, i) => {
          if (dotted === '#') { px(at + i * 2 + 1, 6 + j * 2, 2, 2, '#8c3f00'); px(at + i * 2, 5 + j * 2, 2, 2, '#fff'); }
        }));
        at += GLYPHS[ch][0].length * 2 + 2;
      }
    });
  })();
  // the plane, nose to the left; two frames for the propeller
  const PLANE = [0, 1].map(frame => canvasOf(44, 26, px => {
    px(8, 11, 26, 8, '#f4f1ea'); px(6, 13, 2, 4, '#f4f1ea'); px(8, 11, 26, 2, '#fff'); px(8, 17, 26, 2, '#c9c4ba');
    px(34, 13, 6, 4, '#f4f1ea'); px(34, 17, 6, 1, '#c9c4ba');
    px(36, 4, 5, 9, '#bf5700'); px(36, 4, 2, 9, '#dd7416'); px(40, 6, 2, 7, '#8c3f00');       // tail fin
    px(8, 15, 28, 2, '#bf5700');                                                               // stripe
    px(14, 8, 7, 3, '#8fb8de'); px(14, 8, 3, 1, '#cfe3f2'); px(21, 9, 2, 2, '#36506b');          // cockpit
    px(16, 17, 13, 4, '#bf5700'); px(18, 21, 11, 2, '#8c3f00');                                  // wing
    px(12, 19, 2, 4, '#4a3b32'); px(10, 22, 5, 3, '#241a22');                                   // wheel
    px(4, 13, 3, 4, '#4a3b32');
    if (frame) { px(3, 5, 2, 20, '#c9c4ba'); px(3, 5, 2, 3, '#fff'); } else { px(3, 11, 2, 8, '#8a98a6'); }
  }));
  // a hot air balloon: gores of burnt orange and white, ropes and a basket
  const AIRSHIP = canvasOf(40, 56, px => {
    for (let y = 0; y < 40; y++) {
      const half = y < 24 ? Math.round(19 * Math.sqrt(1 - ((y - 19) / 20) ** 2)) : Math.round(19 * Math.sqrt(1 - (5 / 20) ** 2) - (y - 23) * .82);
      for (let x = -half; x < half; x++) {
        const gore = Math.floor((Math.asin((x + .5) / (half + .01)) / Math.PI + .5) * 5);
        const edge = x > half * .55 ? 2 : x < -half * .55 ? 0 : 1;
        px(20 + x, y, 1, 1, (gore % 2 ? ['#fff', '#f4f1ea', '#c9c4ba'] : ['#dd7416', '#bf5700', '#8c3f00'])[edge]);
      }
    }
    px(14, 40, 1, 9, '#4a2e1d'); px(25, 40, 1, 9, '#4a2e1d'); px(19, 40, 1, 9, '#6b4a34');
    px(14, 48, 12, 8, '#8a5a34'); px(14, 48, 12, 2, '#b07a48'); px(14, 54, 12, 2, '#5a3a28');
    for (let x = 16; x < 26; x += 3) px(x, 50, 1, 4, '#5a3a28');
  });
  const PARTY = [['#bf5700', '#f08a3c'], ['#f4f1ea', '#fff'], ['#e8a13a', '#ffd36b']].map(([a, b]) => canvasOf(9, 24, px => {
    px(2, 0, 5, 12, a); px(1, 1, 7, 10, a); px(0, 3, 9, 6, a); px(2, 2, 2, 3, b); px(3, 12, 3, 2, a);
    for (let y = 14; y < 24; y++) px(4 + (y % 6 < 3 ? 0 : 1), y, 1, 1, '#4a3b32');
  }));
  let flakes = [];
  const BUNCHES = [[4.5, 112], [8, 250], [11.5, 160]];   // [when, from where]
  // behind the buildings: the plane with its banner, and the big balloons
  function overhead(age) {
    if (age < 0) return;
    for (const [when, x, size] of [[1.5, 128, 1], [5, 318, .75], [7.5, 62, .6]]) {
      const up = age - when;
      if (up > 0 && up < 18) g.drawImage(AIRSHIP, fine(x + Math.sin(up * .5 + x) * 9), fine(168 - up * 13), 20 * size * 1.5, 28 * size * 1.5);
    }
    const x = W + 20 - (age - .5) * 44;
    if (age > .5 && x > -110) {
      const y = 44 + Math.sin(age * 1.7) * 3;
      put(PLANE[Math.floor(age * 16) & 1], x, y);
      g.strokeStyle = '#4a3b32'; g.lineWidth = .5;
      g.beginPath(); g.moveTo(x + 20, y + 8); g.lineTo(x + 34, y + 2); g.moveTo(x + 20, y + 8); g.lineTo(x + 34, y + 13); g.stroke();
      // the banner ripples, a column at a time
      for (let i = 0; i < BANNER.width; i += 2) {
        const wave = Math.sin(age * 7 - i * .09) * (i / BANNER.width) * 2;
        g.drawImage(BANNER, i, 0, 2, BANNER.height, fine(x + 34) + i / 2, fine(y + 1.5 + wave), 1, BANNER.height / 2);
      }
    }
  }
  // in front of everything: balloons let go by the bunch, and confetti shaken off the banner
  function festivities(age, dt) {
    if (age >= 0) {
      for (const [when, from] of BUNCHES) {
        const up = age - when;
        if (up < 0 || up > 12) continue;
        for (let i = 0; i < 7; i++) {
          const x = from + (i - 3) * (5 + up * 2.2) + Math.sin(up * 2 + i) * 2, y = 200 - up * (20 + (i % 3) * 5) + (i % 2) * 7;
          put(PARTY[i % 3], x, y);
        }
      }
      const x = W + 20 - (age - .5) * 44;
      if (age > .5 && x > -100 && x < W && Math.random() < dt * 40) {
        flakes.push({ x: x + 34 + Math.random() * 48, y: 56, sway: Math.random() * 6.3, colour: ['#bf5700', '#ffffff', '#ffc46b'][Math.random() * 3 | 0] });
      }
    }
    flakes = flakes.filter(f => {
      f.y += 26 * dt; f.sway += 4 * dt; f.x += Math.sin(f.sway) * 12 * dt;
      dot(f.x, f.y, Math.abs(Math.cos(f.sway)) > .5 ? 2 : 1, 1.5, f.colour);
      return f.y < 212;
    });
  }

  /* ---- the show: day, sunset, night, fireworks, sunrise, the day show, and round again ---- */
  const FIRST = 24, DAWN = 6, DAY = 18;   // seconds: the first evening, each sunrise, each daytime
  // where the light has got to: how red and how dark the sky is, the windows, the Tower's lamps,
  // whether it is fireworks time, the moon's height, and how far into the daytime show (below 0: not yet)
  function time(t) {
    const evening = (t, day) => ({
      dusk: ease(ramp(t, 1.2, 4.6)), night: ease(ramp(t, 3, 7)), windows: ramp(t, 4.2, 8.6), lamps: ramp(t, 5, 7),
      fire: t > 6.8, fresh: t < 16, moon: 40 - 14 * ramp(t, 3.4, 9), day
    });
    if (t < FIRST) return evening(t, -1);
    const c = (t - FIRST) % (DAWN + DAY + FIRST - 1.2);
    if (c < DAWN) return {
      dusk: 1 - ease(ramp(c, 2.2, DAWN)), night: 1 - ease(ramp(c, 0, 4)), windows: 1 - ramp(c, 0, 3.5), lamps: 1 - ramp(c, .5, 2.5),
      fire: false, fresh: false, moon: 26 + 16 * ramp(c, 0, 4), day: -1
    };
    if (c < DAWN + DAY) return { dusk: 0, night: 0, windows: 0, lamps: 0, fire: false, fresh: false, moon: 40, day: c - DAWN };
    const since = c - DAWN - DAY;
    return evening(since + 1.2, DAY + since);   // whatever is still in the air carries on into the sunset
  }
  let clock = 0, life = 0, last = 0, raf = 0, seen = false, arrived = false, ready = false;

  function draw(dt) {
    const t = clock;   // seconds since the visitor arrived
    // long, overlapping changes, so the light never stops moving between day and night
    const now = time(t), { dusk, night } = now;

    section.classList.toggle('after-dark', night > .15);
    g.setTransform(S, 0, 0, S, 0, 0);
    g.imageSmoothingEnabled = false;
    sky(dusk, night);

    if (night > 0) {
      for (const [x, y, phase, big] of stars) {
        g.globalAlpha = night * (.6 + .4 * Math.sin(life * 2.4 + phase));
        dot(x, y, big ? 1 : .5, big ? 1 : .5, '#fff');
        if (big) { dot(x - 1.5, y + .25, 4, .5, '#fff'); dot(x + .25, y - 1.5, .5, 4, '#fff'); }
      }
      // a shooting star now and then
      const s = (life % 7) / .8;
      if (s < 1) for (let i = 0; i < 10; i++) { g.globalAlpha = night * (1 - i / 10); dot(300 - s * 120 + i * 3, 16 + s * 50 - i * 1.25, 3, .5, '#fff'); }
      // moon, rising
      g.globalAlpha = night;
      const my = now.moon;
      put(moon, 117, my - 9);
      g.globalAlpha = 1;
    }

    drift(life, dusk, night);

    birds(life, 1 - night);
    overhead(now.day);

    // fireworks once the Tower is lit: a big opening, then a slower rhythm
    if (now.fire && (nextRocket -= dt) <= 0) {
      launch();
      if (now.fresh && Math.random() < .35) launch();
      nextRocket = now.fresh ? .45 + Math.random() * .45 : 1.6 + Math.random();
    }
    fireworks(dt);

    layer(art.campus);
    layer(art['campus-night'], night);
    // windows come on one at a time
    const on = now.windows * 1.12;
    windows.forEach(([x, y, w, h], i) => {
      const lit = clamp((on - order[i]) * 9);
      if (!lit) return;
      g.globalAlpha = lit;
      dot(x, y, w, h, '#ffd36b'); dot(x, y, w, 1, '#fff0c2');
      dot(x, y + (h >> 1), w, .5, '#b9782a'); dot(x + w / 2 - .5, y, .5, h, '#b9782a');
      g.globalAlpha = 1;
    });
    // the Tower lights from the ground up
    const up = now.lamps;
    if (up > 0) {
      // the light climbs with a soft edge
      const edge = Math.round((135 + 14 - up * 131) * 2) / 2, solid = Math.min(135, edge);
      for (let y = Math.max(0, edge - 14); y < solid; y += .5) {
        g.globalAlpha = (y - edge + 15) / 15;
        band(art['tower-lit'], y, .5);
      }
      g.globalAlpha = 1;
      if (solid < 135) band(art['tower-lit'], solid, 135 - solid);
    }
    // pointing at the Tower: a gold halo swells around it, the lights come on if it is still day,
    // and a band of white climbs the stone
    if (glow > 0) {
      const from = Math.round(135 - glow * 117), tall = 135 - from;
      const pulse = .75 + .25 * Math.sin(life * 5);
      for (const [r, a] of [[5, .16], [3, .3], [1, .85]]) {
        g.globalAlpha = a * glow * pulse;
        for (const [dx, dy] of [[r, 0], [-r, 0], [0, -r], [r, -r], [-r, -r]]) band(halo, from, tall, dx, dy);
      }
      g.globalAlpha = 1;
      band(art['tower-lit'], from, tall);
      const y = Math.round(134 - (life * 110) % 120);
      if (y > 18) {
        g.globalAlpha = glow;
        band(shimmer, y, 7);
        g.globalAlpha = 1;
      }
    }
    ring(dt);
    herd(life, dt);
    longhorn(life, night);
    people(life, dt, night);
    footballs();
    festivities(now.day, dt);
  }

  function frame(now) {
    const dt = Math.min(.05, last ? (now - last) / 1000 : .033);
    last = now; life += dt;
    if (arrived) clock += dt;
    const was = onTower;
    onTower = !!pointer && Math.abs(pointer.x - TOWER) < 22 && pointer.y > 12 && pointer.y < 136;
    ringing = onTower;
    // arriving sets off a burst, and staying keeps them coming
    if (onTower && !was) volley = 0;
    if (onTower && (volley -= dt) <= 0) {
      for (const side of [-1, 1]) burst({ x: TOWER + side * (34 + Math.random() * 26), y: 30 + Math.random() * 40, colour: colours[Math.random() * colours.length | 0] });
      volley = .7;
    }
    glow = clamp(glow + (onTower ? dt : -dt) * 2.4);
    canvas.classList.toggle('on-tower', onTower);
    draw(dt);
    raf = requestAnimationFrame(frame);
  }
  const play = () => { if (ready && seen && !raf) { last = 0; raf = requestAnimationFrame(frame); } };
  const pause = () => { cancelAnimationFrame(raf); raf = 0; };

  // the same framing as the still scene: keep the tower in view, anchored to the ground
  new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect();
    if (!box.height) return;
    const shape = box.width / box.height;
    canvas.style.objectPosition = `${shape < 1.45 ? clamp((TOWER - H * shape / 2) / (W - H * shape)) * 100 : 50}% 100%`;
  }).observe(canvas);

  Promise.all(names.map(name => new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => done(art[name] = img); img.onerror = fail;
    img.src = `assets/images/px-${name}.png`;
  }))).then(() => {
    shimmer = tint(art['tower-lit'], '#ffffff', .85);
    halo = tint(art['tower-lit'], '#ffd36b', 1);
    canvas.width = W * S; canvas.height = H * S;
    ready = true;
    section.classList.add('alive');
    if (button) button.hidden = false;
    draw(0);
    play();
  }).catch(() => {});

  const restart = () => { flakes = []; clock = 0; sparks = []; rockets = []; nextRocket = 0; pointer = null; ringing = false; toll = 0; rung = false; balls = []; Object.assign(horn, { x: 300, y: LAWN - 1, mode: 'stroll' }); crowd.forEach(w => { w.alpha = 0; }); };
  button?.addEventListener('click', () => {
    restart();
    if (canvas.getBoundingClientRect().top < 0) section.scrollIntoView({ behavior: 'smooth' });
    play();
  });
  const onArt = e => {
    const box = canvas.getBoundingClientRect();
    const scale = Math.max(box.width / W, box.height / H);
    const left = (W - box.width / scale) * parseFloat(canvas.style.objectPosition || '50') / 100;
    return { x: left + (e.clientX - box.left) / scale, y: H - (box.bottom - e.clientY) / scale };
  };
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') pointer = onArt(e); });
  canvas.addEventListener('pointerleave', () => { pointer = null; });
  canvas.addEventListener('click', e => {
    const p = onArt(e);
    // pressed, it bursts right there: no rocket climbing first
    burst({ x: p.x, y: clamp(p.y, 14, 130), colour: colours[Math.random() * colours.length | 0] }, .16);
  });

  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (entry.intersectionRatio > .6) arrived = true;
    if (seen) return play();
    pause();
    arrived = false;
    restart();
    if (ready) draw(0);   // leave it in daylight for next time
  }, { threshold: [0, .65] }).observe(canvas);
})();
