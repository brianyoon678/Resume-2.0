/* BSN Pocket's big moment, told so anyone can follow it: a web store on a browser page folds into a
   phone, becomes an iPhone app and an Android app, a football is thrown into the cart and both carts
   count it, then the phone settles into its place in the section. Plays on arrival and on request.
   The stage is drawn at 1000 x 600 and scaled to fit; everything moves by transform and opacity only. */
(() => {
  const section = document.querySelector('#experience');
  if (!section || !document.documentElement.classList.contains('motion')) return;
  const wide = matchMedia('(min-width: 1000px)');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'take-apart';
  button.textContent = '▶ Watch the play';
  section.querySelector('.role').append(button);

  // original drawings of team gear
  const art = {
    jersey: '<path fill="#e0243a" d="M22 14 34 8c3 6 9 6 12 0l12 6 12 14-11 8-5-5v39H26V31l-5 5-11-8Z"/><text x="40" y="52" fill="#fff" font-size="21" font-weight="900" text-anchor="middle">12</text>',
    ball: '<ellipse cx="40" cy="40" rx="31" ry="19" fill="#9c4a1c" transform="rotate(-35 40 40)"/><path stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" d="m30 50 20-20M32 42l6 6M37 37l6 6M42 32l6 6"/>',
    helmet: '<path fill="#1f3a8a" d="M12 46c0-20 14-32 32-32 17 0 28 12 28 28l-20 2-4 14H32c-12 0-20-4-20-12Z"/><path fill="none" stroke="#9aa6c4" stroke-width="4" d="M50 44h20v18H46M52 53h18"/><circle cx="34" cy="46" r="6" fill="#fff"/>',
    volley: '<circle cx="40" cy="40" r="28" fill="#f7c948"/><path fill="none" stroke="#1f3a8a" stroke-width="3" d="M40 12c-3 11 0 22 10 28s17 10 17 10M68 38c-11-4-22-1-28 8s-14 16-14 16M20 60c9-7 12-18 11-29S24 17 24 17"/>',
    cap: '<path fill="#0f8a5f" d="M14 48c0-18 11-28 26-28s25 10 25 28Z"/><path fill="#0b6647" d="M48 48h28c0 7-12 9-28 5Z"/><circle cx="40" cy="20" r="4" fill="#0b6647"/>',
    shoe: '<path fill="#111827" d="M10 30h16l10 12 22 6c9 2 13 6 13 12H10Z"/><path fill="#e0243a" d="M10 60h61v6H10Z"/><path stroke="#fff" stroke-width="3" stroke-linecap="round" d="m32 40-5 8M40 44l-5 7"/>'
  };
  const gear = Object.keys(art);
  const icon = name => `<svg viewBox="0 0 80 80">${art[name]}</svg>`;
  const phone = label => `<div class="handset"><div class="top"><b>BSN SPORTS</b><span class="bag">Cart <em>0</em></span></div>
    <div class="shelf">${gear.map(n => `<i>${icon(n)}</i>`).join('')}</div><span class="buy">Add to cart</span><p class="os">${label}</p></div>`;

  let show = null, timers = [];
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const close = () => {
    if (!show) return;
    clear();
    section.classList.remove('apart');
    const gone = show;
    show = null;
    gone.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).finished.then(() => gone.remove(), () => gone.remove());
  };

  const play = () => {
    if (show || !wide.matches) return;
    section.classList.add('apart');
    const root = show = document.createElement('div');
    root.className = 'xplode';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = `<i class="flood l"></i><i class="flood r"></i>
      <div class="board">
        <p class="call">A web store.</p><p class="call">Now it’s an app.</p><p class="call">On iPhone and Android.</p>
        <p class="call">Built from scratch by one engineer.</p>
        <div class="site"><div class="url"><i></i><i></i><i></i><span>the live web store</span></div></div>
        ${phone('iPhone')}${phone('Android')}
        ${gear.map(n => `<i class="flyer">${icon(n)}</i>`).join('')}
        <i class="throw">${icon('ball')}</i><i class="throw">${icon('ball')}</i>
      </div>
      <p class="skip">Click to skip</p>`;
    root.addEventListener('click', close);
    section.appendChild(root);
    const tall = Math.min(section.clientHeight, innerHeight - 64);
    root.style.height = `${tall}px`;
    const board = root.querySelector('.board');
    const k = Math.min(root.clientWidth / 1040, (tall - 30) / 600);
    board.style.scale = k;

    const one = s => root.querySelector(s), all = s => [...root.querySelectorAll(s)];
    const anim = (el, frames, duration, delay = 0, easing = 'cubic-bezier(.2,.9,.25,1)') =>
      el.animate(frames, { duration, delay, easing, fill: 'both' });
    const later = (ms, run) => timers.push(setTimeout(run, ms));
    const at = (x, y, s = 1, r = 0) => `translate(${x}px,${y}px) scale(${s}) rotate(${r}deg)`;
    const calls = all('.call'), [ios, android] = all('.handset'), site = one('.site'), flyers = all('.flyer'), balls = all('.throw');
    // where each thing starts, sits in the browser, and lands in the phone (handsets scale from their corner)
    const page = i => [225 + (i % 3) * 225, 208 + Math.floor(i / 3) * 165];
    const slot = i => [394 + (i % 2) * 112, 177 + Math.floor(i / 2) * 112];
    const say = i => calls.forEach((c, n) => {
      if (n === i) anim(c, [{ opacity: 0, transform: 'scale(1.7)' }, { opacity: 1, transform: 'scale(1)' }], 380);
      else if (n === i - 1) anim(c, [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-30px)' }], 200);
    });
    const flash = () => all('.flood').forEach(f => f.animate([{ opacity: .35 }, { opacity: 1 }, { opacity: .35 }], 450));

    anim(root, [{ opacity: 0 }, { opacity: 1 }], 220);
    flash();
    say(0);
    anim(site, [{ opacity: 0, transform: 'scale(1.25)' }, { opacity: 1, transform: 'scale(1)' }], 450, 100);
    flyers.forEach((f, i) => {
      const [x, y] = page(i);
      anim(f, [{ opacity: 0, transform: at(x, y + 60, 1.4) }, { opacity: 1, transform: at(x, y, 1.4) }], 350, 250 + i * 70);
    });

    later(1500, () => {
      say(1);
      anim(site, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.3,1.15)' }], 550);
      anim(ios, [{ opacity: 0, transform: at(380, 115, .6) }, { opacity: 1, transform: at(380, 115) }], 550);
      flyers.forEach((f, i) => {
        const [x, y] = page(i), [tx, ty] = slot(i);
        anim(f, [{ opacity: 1, transform: at(x, y, 1.4) }, { opacity: 1, transform: at((x + tx) / 2, Math.min(y, ty) - 90, 1.6, i % 2 ? 25 : -25), offset: .45 }, { opacity: 1, transform: at(tx, ty) }],
          700, 80 + i * 60, 'cubic-bezier(.5,0,.25,1)');
      });
    });
    later(2650, () => {
      flash();
      root.classList.add('stocked');
      flyers.forEach(f => f.remove());
    });
    later(3000, () => {
      say(2);
      anim(ios, [{ opacity: 1, transform: at(380, 115) }, { opacity: 1, transform: at(190, 115) }], 500);
      anim(android, [{ opacity: 0, transform: at(380, 115) }, { opacity: 1, transform: at(570, 115) }], 500);
      all('.os').forEach(p => anim(p, [{ opacity: 0, scale: .2 }, { opacity: 1, scale: 1 }], 350, 300));
    });
    // a spiral from each sideline, one into each phone's cart
    const count = h => {
      const bag = h.querySelector('.bag');
      bag.querySelector('em').textContent = '1';
      bag.classList.add('got');
      bag.animate([{ scale: 1 }, { scale: 1.7 }, { scale: 1 }], 450);
    };
    balls.forEach((ball, i) => later(3900 + i * 250, () => anim(ball, [
      { opacity: 1, transform: at(i ? 980 : -60, 480, 1.6, 0) },
      { opacity: 1, transform: at(i ? 800 : 120, 60, 2.1, i ? -540 : 540), offset: .55 },
      { opacity: 1, transform: at(i ? 710 : 330, 100, .6, i ? -1080 : 1080) }
    ], 800, 0, 'cubic-bezier(.35,.1,.6,1)')));
    later(4700, () => {
      balls[0].remove();
      flash();
      count(ios);
      later(250, () => { balls[1].remove(); count(android); });
      const colours = ['#e0243a', '#fff', '#ffd23f', '#5b7cff'];
      for (let i = 0; i < 56; i++) {
        const bit = board.appendChild(document.createElement('s'));
        bit.style.background = colours[i % colours.length];
        const a = Math.random() * Math.PI * 2, far = 160 + Math.random() * 340;
        const x = 340 + Math.cos(a) * far, y = 160 + Math.sin(a) * far * .7;
        anim(bit, [
          { opacity: 1, transform: at(340, 145, 1, 0) },
          { opacity: 1, transform: at(x, y, 1, 300), offset: .5 },
          { opacity: 0, transform: at(x, y + 190, .7, 620) }
        ], 1100 + Math.random() * 500, 0, 'cubic-bezier(.15,.7,.5,1)');
      }
    });
    later(5300, () => say(3));
    // and the phone goes home: it flies to where the section's own phone stands
    later(7000, () => {
      section.classList.remove('apart');
      const home = section.querySelector('.panel.on .view');
      if (home) {
        const to = home.getBoundingClientRect(), from = board.getBoundingClientRect();
        const s = Math.min(to.height / k / 470, 1.2);
        const x = (to.left + to.width / 2 - from.left) / k - 120 * s, y = (to.top + to.height / 2 - from.top) / k - 235 * s;
        anim(ios, [{ opacity: 1, transform: at(190, 115) }, { opacity: 1, transform: at(x, y, s) }], 650, 0, 'cubic-bezier(.6,0,.2,1)');
      }
      all('.call, .handset + .handset, .skip, .flood, .os, s').forEach(el => anim(el, [{ opacity: 0 }], 300));
      anim(root, [{ backgroundColor: '#070d20' }, { backgroundColor: '#070d2000' }], 600);
    });
    later(7700, close);
  };

  button.addEventListener('click', play);
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  let played = false, pending = 0;
  new IntersectionObserver(([hit]) => {
    // scrolling on is how you leave it: it goes once most of the section has
    if (hit.intersectionRatio < .5) {
      clearTimeout(pending);
      pending = 0;
      return close();
    }
    if (hit.intersectionRatio < .75 || played || pending || !wide.matches) return;
    pending = setTimeout(() => { pending = 0; played = true; play(); }, 250);
  }, { threshold: [0, .5, .75] }).observe(section);
})();
