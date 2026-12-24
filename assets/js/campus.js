/* The UT campus, alive. Everything is drawn on one 520x216 pixel grid:
   the campus builds itself block by block, then loops through a day, a sunset and a
   night when the Tower lights up burnt orange under fireworks.
   Without motion or script the still SVG scene underneath is what shows. */
(() => {
  const section = document.querySelector('#education');
  if (!section || !document.documentElement.classList.contains('motion')) return;
  const canvas = section.querySelector('.living');
  const button = section.querySelector('.light-tower');
  const g = canvas && canvas.getContext('2d');
  if (!g) return;

  const W = 520, H = 216, TOWER = 192;
  const names = ['sky', 'sky-dusk', 'sky-night', 'clouds-far', 'clouds', 'campus', 'campus-night', 'tower-lit'];
  const art = {};
  const windows = [[157,166,5,13],[174,166,5,13],[191,166,5,13],[208,166,5,13],[225,166,5,13],[242,166,5,13],[259,166,5,13],[113,168,4,11],[113,186,4,7],[123,168,4,11],[123,186,4,7],[133,168,4,11],[133,186,4,7],[292,168,4,11],[292,186,4,7],[302,168,4,11],[302,186,4,7],[312,168,4,11],[312,186,4,7],[322,168,4,11],[322,186,4,7],[152,142,3,7],[163,142,3,7],[174,142,3,7],[185,142,3,7],[196,142,3,7],[207,142,3,7],[218,142,3,7],[229,142,3,7],[240,142,3,7],[251,142,3,7],[262,142,3,7],[273,142,3,7],[168,194,10,8],[188,194,10,8],[208,194,10,8],[228,194,10,8],[248,194,10,8],[182,79,4,3],[182,89,4,3],[182,99,4,3],[182,109,4,3],[182,119,4,3],[182,129,4,3],[190,79,4,3],[190,89,4,3],[190,99,4,3],[190,109,4,3],[190,119,4,3],[190,129,4,3],[198,79,4,3],[198,89,4,3],[198,99,4,3],[198,109,4,3],[198,119,4,3],[198,129,4,3]];

  // a fixed scatter, so the scene looks the same on every visit
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const order = windows.map(() => rnd());
  const stars = Array.from({ length: 90 }, () => [rnd() * W | 0, rnd() * 140 | 0, rnd() * 6.3, rnd() < .12]);
  const tiles = [];   // the blocks the campus is built from
  const tints = {};

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const steps = v => Math.round(clamp(v) * 8) / 8;   // fades move in pixel-art steps
  const ramp = (t, a, b) => clamp((t - a) / (b - a));
  const dot = (x, y, w, h, colour) => { g.fillStyle = colour; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const layer = (img, alpha = 1, dx = 0, dy = 0) => {
    if (alpha <= 0) return;
    g.globalAlpha = alpha; g.drawImage(img, Math.round(dx), Math.round(dy)); g.globalAlpha = 1;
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

  function cutTiles() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(art.campus, 0, 0);
    const size = 8;
    for (let ty = 0; ty < H; ty += size) {
      for (let tx = 0; tx < W; tx += size) {
        let data;
        try { data = x.getImageData(tx, ty, size, size).data; } catch (e) { data = null; }
        if (data && !data.some((v, i) => i % 4 === 3 && v)) continue;
        // lowest blocks land first; the tower arrives last, from the middle outwards
        const delay = (H - ty) / H * 1.7 + Math.abs(tx - TOWER) / W * .35 + rnd() * .18;
        tiles.push({ x: tx, y: ty, delay });
      }
    }
  }

  /* ---- things that live in the scene ---- */
  const walkers = [
    { y: 209, speed: 11, at: 40, shirt: '#bf5700' }, { y: 210, speed: -8, at: 300, shirt: '#ffffff' },
    { y: 211, speed: 7, at: 170, shirt: '#36506b' }, { y: 209, speed: -13, at: 450, shirt: '#c4552f' },
    { y: 212, speed: 9, at: 95, shirt: '#2f6b3c' }
  ];
  function walker(w, t, dim) {
    const x = ((w.at + w.speed * t) % (W + 20) + W + 20) % (W + 20) - 10;
    const step = Math.floor(t * 6 + w.at) % 2;
    const y = w.y - step * .4;
    g.globalAlpha = 1 - dim * .45;
    dot(x, y - 3, 2, 2, '#f0c29a'); dot(x, y - 4, 2, 1, '#4a2e1d');
    dot(x - 1, y - 1, 4, 3, w.shirt);
    dot(x + (w.speed > 0 ? -1 : 2), y - 1, 1, 2, '#5a3a28'); // backpack
    dot(x - (step ? 1 : 0), y + 2, 1, 2, '#241a22'); dot(x + 1 + (step ? 1 : 0), y + 2, 1, 2, '#241a22');
    g.globalAlpha = 1;
  }
  // a longhorn ambling across the lawn
  function longhorn(t, dim) {
    const x = Math.round(((t * 5 + 300) % (W + 80)) - 40), y = 205;
    const step = Math.floor(t * 4) % 2;
    const hide = '#bf5700', pale = '#f6e7cf', dark = '#3a2214';
    g.globalAlpha = 1 - dim * .4;
    dot(x, y - 7, 13, 6, hide); dot(x + 4, y - 6, 4, 3, pale);
    dot(x - 1, y - 6, 1, 5, dark);
    dot(x + 12, y - 9, 5, 5, hide); dot(x + 15, y - 7, 3, 3, pale);
    dot(x + 13, y - 8, 1, 1, dark);
    // the horns
    dot(x + 7, y - 11, 2, 1, pale); dot(x + 9, y - 10, 4, 1, pale); dot(x + 16, y - 10, 4, 1, pale); dot(x + 20, y - 11, 2, 1, pale);
    for (const [leg, lift] of [[1, step], [4, 1 - step], [9, step], [12, 1 - step]]) dot(x + leg, y - 1, 2, 3 - lift, dark);
    g.globalAlpha = 1;
  }
  function birds(t, alpha) {
    if (alpha <= 0) return;
    g.globalAlpha = alpha;
    for (let flock = 0; flock < 2; flock++) {
      const lead = ((t * (22 + flock * 9) + flock * 260) % (W + 140)) - 60;
      const base = flock ? 96 : 48;
      for (let i = 0; i < 7; i++) {
        const side = i % 2 ? 1 : -1, rank = Math.ceil(i / 2);
        const x = lead - rank * 9, y = base + side * rank * 5 + Math.sin(t * 2 + i) * 2;
        const up = Math.floor(t * 7 + i * .7) % 2;
        const c = flock ? '#2c4a6a' : '#1c2f46';
        dot(x, y, 1, 1, c);
        dot(x - 2, y - (up ? 1 : -1), 2, 1, c); dot(x + 1, y - (up ? 1 : -1), 2, 1, c);
      }
    }
    g.globalAlpha = 1;
  }
  // the flags over the entrance
  function flag(x, t, dim) {
    g.globalAlpha = 1 - dim * .35;
    dot(x, 112, 1, 20, '#d9d2c5'); dot(x, 111, 1, 1, '#f2b441');
    for (let i = 0; i < 13; i++) {
      const wave = Math.round(Math.sin(t * 6 - i * .7) * Math.min(2, i / 3));
      dot(x + 1 + i, 113 + wave, 1, 8, i % 5 === 4 ? '#9a4600' : '#bf5700');
      dot(x + 1 + i, 116 + wave, 1, 2, '#ffffff');
    }
    g.globalAlpha = 1;
  }

  /* ---- fireworks ---- */
  let sparks = [], rockets = [], nextRocket = 0;
  const colours = ['#ff8a1f', '#ffc46b', '#ffffff', '#bf5700', '#ffe08a'];
  function launch(x, top) {
    rockets.push({ x: x ?? 90 + Math.random() * 200, y: 150, top: top ?? 28 + Math.random() * 56, colour: colours[Math.random() * colours.length | 0] });
  }
  function burst(r) {
    for (const [n, speed, colour] of [[40, 66, r.colour], [26, 40, '#ffffff'], [14, 18, r.colour]]) {
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + speed, v = speed + Math.random() * 7;
        sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.5, colour });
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
      g.globalAlpha = steps(s.life);
      const big = s.life > .7 ? 2 : 1;
      dot(s.x, s.y, big, big, s.colour);
      if (s.life > .5) dot(s.x - s.vx * .06, s.y - s.vy * .06, 1, 1, s.colour); // a short tail
      g.globalAlpha = 1;
      return true;
    });
  }

  /* ---- the loop: build, day, sunset, night, sunrise ---- */
  const BUILD = 2.4, CYCLE = 24;
  let clock = 0, life = 0, last = 0, raf = 0, seen = false, ready = false;

  function draw(dt) {
    const built = clock >= BUILD;
    const t = built ? (clock - BUILD) % CYCLE : 0;
    // 0-6 day, 6-9 sunset, 9-20 night, 20-24 sunrise
    const dusk = steps(Math.min(ramp(t, 5.5, 7.5), 1 - ramp(t, 22, 23.5)));
    const night = steps(Math.min(ramp(t, 8, 10), 1 - ramp(t, 20, 22)));

    section.classList.toggle('after-dark', night > .5);
    g.clearRect(0, 0, W, H);
    layer(art.sky);
    layer(art['sky-dusk'], dusk);
    layer(art['sky-night'], night);

    if (night > 0) {
      for (const [x, y, phase, big] of stars) {
        g.globalAlpha = night * steps(.6 + .4 * Math.sin(life * 2.4 + phase));
        dot(x, y, 1, 1, '#fff');
        if (big) { dot(x - 1, y, 3, 1, '#fff'); dot(x, y - 1, 1, 3, '#fff'); }
      }
      // a shooting star now and then
      const s = (life % 7) / .8;
      if (s < 1) for (let i = 0; i < 10; i++) { g.globalAlpha = night * (1 - i / 10); dot(300 - s * 120 + i * 3, 16 + s * 50 - i * 1.25, 2, 1, '#fff'); }
      // moon, rising
      g.globalAlpha = night;
      const my = 40 - 14 * ramp(t, 8, 14);
      for (let y = -9; y <= 9; y++) {
        const half = Math.round(Math.sqrt(81 - y * y));
        dot(126 - half, my + y, half * 2, 1, '#f6efd2');
      }
      dot(122, my - 4, 4, 3, '#d9d0b0'); dot(129, my + 2, 3, 3, '#d9d0b0'); dot(123, my + 4, 2, 2, '#d9d0b0');
      g.globalAlpha = 1;
    }

    const far = (life * 1.4) % W, near = (life * 4.2) % W;
    for (const [name, x] of [['clouds-far', far], ['clouds', near]]) {
      for (const dx of [x, x - W]) {
        layer(art[name], 1 - Math.max(dusk, night), dx);
        layer(tints[name].dusk, dusk * (1 - night), dx);
        layer(tints[name].night, night * .7, dx);
      }
    }

    birds(life, built ? (1 - night) * steps(ramp(clock, BUILD, BUILD + .6)) : 0);

    if (night > .5) {
      if ((nextRocket -= dt) <= 0 && t > 10.5 && t < 18.5) { launch(); if (Math.random() < .35) launch(); nextRocket = .45 + Math.random() * .45; }
    }
    fireworks(dt);

    if (!built) {
      for (const tile of tiles) {
        const p = ramp(clock, tile.delay, tile.delay + .28);
        if (!p) continue;
        const drop = Math.round((1 - p) * (1 - p) * -46);
        g.drawImage(art.campus, tile.x, tile.y, 8, 8, tile.x, tile.y + drop, 8, 8);
        if (p < 1) { g.globalAlpha = .7 * (1 - p); dot(tile.x, tile.y + drop, 8, 8, '#ffd59a'); g.globalAlpha = 1; }
      }
    } else {
      layer(art.campus);
      layer(art['campus-night'], night);
      // windows come on one at a time
      const on = ramp(t, 9, 14) * (t < 21 ? 1 : 0);
      windows.forEach(([x, y, w, h], i) => {
        if (order[i] >= on) return;
        dot(x, y, w, h, '#ffd36b'); dot(x, y + (h >> 1), w, 1, '#b9782a');
      });
      // the tower lights from the ground up
      const up = ramp(t, 9.4, 11);
      if (up > 0 && night > 0) {
        const from = Math.round(135 - up * 117);
        g.globalAlpha = night;
        g.drawImage(art['tower-lit'], 0, from, W, 135 - from, 0, from, W, 135 - from);
        g.globalAlpha = 1;
        // glints around the lit stone
        for (let i = 0; i < 12; i++) {
          if (Math.sin(life * 4 + i * 1.9) < .7) continue;
          const x = TOWER + (i % 2 ? 1 : -1) * (16 + (i * 7) % 14), y = 26 + (i * 23) % 96;
          if (y < from) continue;
          dot(x - 2, y, 5, 1, '#ffd36b'); dot(x, y - 2, 1, 5, '#ffd36b'); dot(x, y, 1, 1, '#ffffff');
        }
        // beams sweeping the sky
        for (const dir of [-1, 1]) {
          const lean = dir * (.35 + .3 * Math.sin(life * 1.1 + dir));
          for (let y = 18; y >= 0; y--) {
            g.globalAlpha = night * up * (.25 + y / 30);
            const x = Math.round(TOWER + dir * 6 + (18 - y) * lean * 4 - 2), wide = 4 + Math.round((18 - y) / 2);
            for (let i = (x + y) & 1; i < wide; i += 2) dot(x + i, y, 1, 1, '#ffd59a');
          }
        }
        g.globalAlpha = 1;
      }
      const arrive = steps(ramp(clock, BUILD, BUILD + .5));
      if (arrive > 0) {
        flag(92, life, night); flag(281, life + 1.3, night);
        longhorn(life, night);
        walkers.forEach(w => walker(w, life, night));
      }
    }
  }

  function frame(now) {
    const dt = Math.min(.05, last ? (now - last) / 1000 : .016);
    last = now; clock += dt; life += dt;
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
    for (const name of ['clouds-far', 'clouds']) tints[name] = { dusk: tint(art[name], '#e8735a', .55), night: tint(art[name], '#10183a', .82) };
    cutTiles();
    ready = true;
    section.classList.add('alive');
    if (button) button.hidden = false;
    draw(0);
    play();
  }).catch(() => {});

  button?.addEventListener('click', () => {
    clock = BUILD + 9.2; sparks = []; rockets = []; nextRocket = 1.2;
    [120, 190, 265].forEach((x, i) => setTimeout(() => launch(x, 30 + i * 16), 1500 + i * 220));
    if (canvas.getBoundingClientRect().top < 0) section.scrollIntoView({ behavior: 'smooth' });
    play();
  });
  canvas.addEventListener('click', e => {
    const box = canvas.getBoundingClientRect();
    const scale = Math.max(box.width / W, box.height / H);
    const shownW = box.width / scale;
    const left = (W - shownW) * parseFloat(canvas.style.objectPosition || '50') / 100;
    launch(left + (e.clientX - box.left) / scale, clamp(H - (box.bottom - e.clientY) / scale, 14, 130));
  });

  new IntersectionObserver(([entry]) => {
    const visible = entry.isIntersecting && entry.intersectionRatio > .3;
    if (visible && !seen) { seen = true; play(); }
    else if (!entry.isIntersecting && seen) { seen = false; pause(); }
  }, { threshold: [0, .35] }).observe(canvas);
})();
