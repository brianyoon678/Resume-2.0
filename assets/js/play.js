/* Things to do with the mouse, one for each section and drawn from what that section is about.
   Skipped on touch screens and for visitors who ask for less motion. */
(() => {
  if (!document.documentElement.classList.contains('motion') || !matchMedia('(pointer: fine)').matches) return;
  const one = (s, root = document) => root.querySelector(s);
  const all = (s, root = document) => [...root.querySelectorAll(s)];
  const make = (tag, cls, parent, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    parent.appendChild(el);
    return el;
  };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const onScreen = (el, run) => new IntersectionObserver(([e]) => run(e.isIntersecting)).observe(el);
  const hint = (section, text) => make('p', 'try', section, text).setAttribute('aria-hidden', 'true');

  // a label that rides along with the pointer, like a browser's element inspector
  const tag = make('p', 'inspect-tag', document.body);
  tag.hidden = true;
  const label = (text, e) => {
    tag.hidden = !text;
    if (!text) return;
    tag.textContent = text;
    tag.style.translate = `${e.clientX + 14}px ${e.clientY + 16}px`;
  };
  addEventListener('scroll', () => label(''), { passive: true });
  addEventListener('pointerover', e => { if (!e.target.closest('.scene3d, .bsn .stage')) label(''); }, { passive: true });

  /* ---- landing: inspect a component, see its code and its wireframe ---- */
  (() => {
    const hero = one('#hero'), scene = one('.scene3d', hero);
    if (!scene) return;
    const pieces = all('.piece', scene), lines = all('.source pre span', scene).slice(3, 9);
    const shapes = all('.blueprint svg rect:not(.bg), .blueprint svg path, .blueprint svg circle', scene);
    let parts = [], holding = false, raf = 0;
    // ease the nine-second loop to the moment it is fully apart, and hold it there
    const hold = () => {
      if (holding) return;
      holding = true;
      const loop = scene.getAnimations({ subtree: true }).filter(a => a.effect.getTiming().duration === 9000);
      const from = loop.map(a => {
        const delay = a.effect.getTiming().delay, time = a.currentTime - delay;
        a.pause();
        return { a, delay, cycle: Math.floor(time / 9000), phase: ((time % 9000) + 9000) % 9000, started: time > 0 };
      });
      const start = performance.now();
      (function ease(now) {
        const t = clamp((now - start) / 450, 0, 1), k = 1 - Math.pow(1 - t, 3);
        from.forEach(f => { if (f.started) f.a.currentTime = f.delay + f.cycle * 9000 + f.phase + (4500 - f.phase) * k; });
        if (t < 1 && holding) raf = requestAnimationFrame(ease);
      })(start);
    };
    const release = () => {
      holding = false;
      cancelAnimationFrame(raf);
      scene.getAnimations({ subtree: true }).forEach(a => a.play());
    };
    const show = i => {
      parts.forEach(el => el.classList.remove('picked'));
      parts = [];
      scene.classList.toggle('picking', i >= 0);
      if (i < 0) return;
      const top = parseFloat(pieces[i].style.top) * 11.69, bottom = top + parseFloat(pieces[i].style.height) * 11.69;
      const wires = shapes.filter(s => { const b = s.getBBox(), mid = b.y + b.height / 2; return mid >= top - 4 && mid < bottom; });
      parts = [pieces[i], lines[i], ...wires];
      parts.forEach(el => el.classList.add('picked'));
    };
    scene.addEventListener('pointerenter', hold);
    scene.addEventListener('pointerleave', () => { release(); show(-1); label(''); });
    scene.addEventListener('pointermove', e => {
      let i = pieces.indexOf(e.target);
      if (i < 0) i = lines.indexOf(e.target.closest('.source pre span'));
      show(i);
      label(i < 0 ? '' : `<${pieces[i].dataset.name} />`, e);
    });
    hint(hero, 'Point at a part of the app to inspect it');
  })();

  /* ---- UT Austin: the scene answers in campus.js; the book turns its own pages ---- */
  (() => {
    const section = one('#education'), page = one('.book .front + .leaf', section);
    if (!page) return;
    const tabs = all('[role=tab]', section);
    page.classList.add('turnable');
    page.addEventListener('click', () => {
      const now = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
      tabs[(now + 1) % tabs.length].click();
    });
    hint(section, 'Point at the Tower, click the sky, turn the page');
  })();

  hint(one('#skills'), 'Drag one element onto another to react them');

  /* ---- BSN Pocket: an X-ray scan of the phone, and code tied to what it builds ---- */
  (() => {
    const section = one('#experience');
    all('.device', section).forEach(device => {
      const ray = make('div', 'xray', device);
      ray.setAttribute('aria-hidden', 'true');
      ray.innerHTML = '<div class="shell"><b>Native shell</b><span>React Native: navigation, UI, device features</span></div>'
        + '<div class="web"><b>WebView</b><span>the BSN SPORTS web platform</span></div>'
        + '<div class="wire"><i></i><i></i><i></i><b>bridge</b></div>';
      device.addEventListener('pointermove', e => {
        const box = device.getBoundingClientRect();
        ray.style.setProperty('--y', `${((e.clientY - box.top) / box.height * 100).toFixed(1)}%`);
        ray.classList.add('on');
      });
      device.addEventListener('pointerleave', () => ray.classList.remove('on'));
    });
    all('.stage', section).forEach(stage => {
      const pairs = all('.code li[data-show]', stage).map(li => [li, one(`[data-el="${li.dataset.show}"]`, stage)]).filter(p => p[1]);
      const light = pair => pairs.forEach(p => p.forEach(el => el.classList.toggle('picked', p === pair)));
      stage.addEventListener('pointermove', e => {
        const pair = pairs.find(([li, el]) => li.contains(e.target) || (el.classList.contains('job') && el.contains(e.target)));
        light(pair);
        label(pair ? pair[1].dataset.name : '', e);
      });
      stage.addEventListener('pointerleave', () => { light(); label(''); });
    });
    hint(section, 'X-ray the phone, or point at a line of code');
  })();

  /* ---- Sportship: keep the volleyball up ---- */
  (() => {
    const court = one('#sportship');
    const ball = make('div', 'ball', court), score = make('p', 'rally', court, 'Bump the ball');
    ball.setAttribute('aria-hidden', 'true');
    score.setAttribute('aria-hidden', 'true');
    ball.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22"/><path d="M24 2c-2 9 0 17 8 22s13 8 13 8M46 22c-9-3-17-1-22 6s-11 13-11 13M8 40c7-6 9-14 8-23S12 6 12 6"/></svg>';
    const R = 24;
    let x = 0, y = 0, vx = 0, vy = 0, spin = 0, rally = 0, best = 0, live = false, seen = false, raf = 0, last = 0, cool = 0, mx = 0, mvx = 0;
    const floor = () => Math.min(court.clientHeight, innerHeight - 64) - R - 10;
    const place = () => { ball.style.transform = `translate(${x - R}px,${y - R}px) rotate(${spin}deg)`; };
    const rest = () => { x = court.clientWidth * .5; y = floor(); vx = vy = 0; live = false; place(); };
    function frame(now) {
      const dt = Math.min(.033, last ? (now - last) / 1000 : .016);
      last = now;
      cool -= dt;
      if (live) {
        vy += 1100 * dt; x += vx * dt; y += vy * dt; spin += vx * dt * 1.6;
        if (x < R || x > court.clientWidth - R) { x = clamp(x, R, court.clientWidth - R); vx *= -.8; }
        if (y < R) { y = R; vy = Math.abs(vy) * .6; }
        if (y > floor()) {
          y = floor(); live = false; vx = vy = 0;
          best = Math.max(best, rally);
          score.textContent = `Rally of ${rally} · best ${best}`;
          rally = 0;
        }
        place();
      }
      raf = seen ? requestAnimationFrame(frame) : 0;
    }
    court.addEventListener('pointermove', e => {
      const box = court.getBoundingClientRect(), px = e.clientX - box.left, py = e.clientY - box.top;
      mvx = px - mx; mx = px;
      if (cool > 0 || Math.hypot(px - x, py - y) > R + 8) return;
      cool = .25;
      live = true;
      vy = -(520 + Math.random() * 120);
      vx = clamp((x - px) * 9 + mvx * 8, -360, 360);
      rally += 1;
      score.textContent = `Rally ${rally}`;
    });
    onScreen(court, visible => {
      seen = visible;
      if (visible && !raf) { if (!live) rest(); last = 0; raf = requestAnimationFrame(frame); }
    });
    addEventListener('resize', rest);
  })();

  /* ---- earlier work: scrub the complexity chart, and upload to S3 ---- */
  (() => {
    const chart = one('.s-graph'), svg = chart && one('svg', chart);
    if (svg) {
      const NS = 'http://www.w3.org/2000/svg';
      const add = (name, attrs) => {
        const el = svg.appendChild(document.createElementNS(NS, name));
        Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
        return el;
      };
      const slow = one('.slow', svg), fast = one('.fast', svg);
      const rule = add('line', { class: 'scrub', y1: 10, y2: 190 });
      const dots = [add('circle', { class: 'scrub slow-dot', r: 7 }), add('circle', { class: 'scrub fast-dot', r: 7 })];
      const read = make('p', 'readout', chart, 'Move across the chart');
      // where a curve crosses a given x
      const at = (path, x) => {
        let low = 0, high = path.getTotalLength();
        for (let i = 0; i < 18; i++) {
          const mid = (low + high) / 2;
          if (path.getPointAtLength(mid).x < x) low = mid; else high = mid;
        }
        return path.getPointAtLength(low);
      };
      chart.addEventListener('pointermove', e => {
        const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
        const x = clamp(point.x, 41, 570), n = Math.max(1, Math.round((x - 40) / 530 * 1000));
        chart.classList.add('scrubbing');
        rule.setAttribute('x1', x); rule.setAttribute('x2', x);
        [slow, fast].forEach((path, i) => {
          const p = at(path, x);
          dots[i].setAttribute('cx', p.x); dots[i].setAttribute('cy', p.y);
        });
        read.textContent = `${n.toLocaleString('en-US')} records: O(n²) ${(n * n).toLocaleString('en-US')} steps, O(n) ${n.toLocaleString('en-US')}`;
      });
      chart.addEventListener('pointerleave', () => chart.classList.remove('scrubbing'));
    }
    const upload = one('.s-upload'), cloud = upload && one('.cloud', upload);
    if (upload) {
      let sent = 0, lastSent = 0;
      const send = e => {
        const box = upload.getBoundingClientRect(), to = cloud.getBoundingClientRect();
        const x = e.clientX - box.left, y = e.clientY - box.top;
        const file = make('b', 'file', upload);
        file.style.left = `${x - 14}px`;
        file.style.top = `${y - 14}px`;
        file.animate([
          { translate: '0 0', scale: .4, opacity: 0 },
          { translate: '0 0', scale: 1.15, opacity: 1, offset: .15 },
          { translate: `${to.left - box.left + to.width / 2 - x}px ${to.top - box.top + to.height / 2 - y}px`, scale: .35, opacity: .9 }
        ], { duration: 800, easing: 'cubic-bezier(.5,0,.3,1)' }).finished.then(() => {
          file.remove();
          cloud.textContent = `AWS S3 · ${++sent}`;
          cloud.animate([{ scale: 1.15 }, { scale: 1 }], 260);
        });
      };
      upload.addEventListener('pointermove', e => {
        if (performance.now() - lastSent < 260) return;
        lastSent = performance.now();
        send(e);
      });
      upload.addEventListener('click', send);
    }
    hint(one('#earlier'), 'Scrub the chart, or drop files into S3');
  })();

  /* ---- contact: your message is a paper plane, and it follows you ---- */
  (() => {
    const section = one('#contact'), flight = one('.flight', section);
    const plane = make('div', 'courier', section);
    plane.setAttribute('aria-hidden', 'true');
    plane.innerHTML = '<svg viewBox="0 0 24 24"><path d="M2 3 22 12 2 21l3.5-8L15 12 5.5 11Z"/></svg>';
    let x = 0, y = 0, tx = 0, ty = 0, angle = 0, active = false, raf = 0, travelled = 0;
    function frame() {
      const dx = tx - x, dy = ty - y, gap = Math.hypot(dx, dy);
      x += dx * .085; y += dy * .085;
      if (gap > 6) {
        let turn = Math.atan2(dy, dx) * 180 / Math.PI - angle;
        turn = ((turn + 540) % 360) - 180;
        angle += turn * .18;
        travelled += gap * .085;
        if (travelled > 14) {
          travelled = 0;
          const dot = make('i', 'contrail', section);
          dot.style.left = `${x}px`; dot.style.top = `${y}px`;
          dot.animate([{ opacity: .9, scale: 1 }, { opacity: 0, scale: .3 }], 900).finished.then(() => dot.remove());
        }
      }
      plane.style.transform = `translate(${x}px,${y}px) rotate(${angle}deg)`;
      raf = active ? requestAnimationFrame(frame) : 0;
    }
    const stop = () => { active = false; section.classList.remove('flying'); };
    section.addEventListener('pointermove', e => {
      if (e.target.closest('form, a, button')) return stop();   // out of the way while you write
      const box = section.getBoundingClientRect();
      tx = e.clientX - box.left - 34; ty = e.clientY - box.top + 6;
      if (!active) {
        const f = flight.getBoundingClientRect();
        if (!section.classList.contains('flown')) { x = f.left - box.left; y = f.top - box.top + f.height / 2; section.classList.add('flown'); }
        active = true;
        section.classList.add('flying');
        if (!raf) raf = requestAnimationFrame(frame);
      }
    });
    section.addEventListener('pointerleave', stop);
    hint(section, 'Fly the paper plane');
  })();
})();
