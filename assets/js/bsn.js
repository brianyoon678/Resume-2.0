/* BSN Pocket's big moment: the app comes apart into its native shell, the bridge and the web store,
   messages cross between them, and it closes back into one phone. Plays on arrival, and on request.
   Everything moves by transform and opacity only, so it stays smooth. */
(() => {
  const section = document.querySelector('#experience');
  if (!section || !document.documentElement.classList.contains('motion')) return;
  const wide = matchMedia('(min-width: 1000px)');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'take-apart';
  button.textContent = '▶ Take it apart';
  section.querySelector('.role').append(button);

  let show = null, timers = [];
  const close = () => {
    if (!show) return;
    timers.forEach(clearTimeout);
    timers = [];
    section.classList.remove('apart');
    const gone = show;
    show = null;
    gone.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).finished.then(() => gone.remove(), () => gone.remove());
  };

  const play = () => {
    if (show || !wide.matches) return;
    section.classList.add('apart');
    show = document.createElement('div');
    show.className = 'xplode';
    show.setAttribute('aria-hidden', 'true');
    show.innerHTML = `
      <p class="head"><b>One app. Two worlds.</b><span>A native shell around the live web store, kept in step over one typed bridge.</span></p>
      <div class="deck">
        <div class="slab native"><h4>Native shell<small>React Native</small></h4>
          <div class="top"><span class="session">Signed out</span><span class="bag">Cart <em>0</em></span></div>
          <ul><li>Navigation</li><li>UI</li><li>Device features</li></ul><div class="dock"><i></i><i></i><i></i><i></i></div></div>
        <div class="slab link"><h4>Bridge<small>bridge.ts</small></h4><i class="spine"></i></div>
        <div class="slab web"><h4>WebView<small>the live web store</small></h4>
          <div class="goods"><i></i><i></i><i></i><i></i></div><span class="add">Add to cart</span></div>
      </div>
      <p class="skip">Click to skip</p>`;
    show.addEventListener('click', close);
    section.appendChild(show);
    const root = show;
    root.style.height = `${Math.min(section.clientHeight, innerHeight - 64)}px`;
    const deck = root.querySelector('.deck');
    const [native, link, web] = deck.children;
    const gap = Math.min(deck.clientWidth * .33, native.offsetWidth + 110);
    const apart = [`translateX(${-gap}px) rotateY(24deg)`, 'translateZ(-40px)', `translateX(${gap}px) rotateY(-24deg)`];
    const packed = ['translateZ(2px)', 'translateZ(0px)', 'translateZ(-2px)'];
    const slabs = [native, link, web];
    const move = (from, to, delay, duration) => slabs.forEach((el, i) =>
      el.animate([{ transform: from[i] }, { transform: to[i] }], { duration, delay, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }));
    root.animate([{ opacity: 0 }, { opacity: 1 }], 300);
    move(packed, apart, 350, 900);

    const later = (ms, run) => timers.push(setTimeout(run, ms));
    const bump = el => el.animate([{ scale: 1 }, { scale: 1.25 }, { scale: 1 }], 420);
    // a message leaves one side, lights the bridge as it passes, and changes something on the other
    const send = (text, toNative, arrive) => {
      const packet = document.createElement('b');
      packet.className = 'packet';
      packet.textContent = text;
      deck.appendChild(packet);
      const from = toNative ? gap : -gap, to = -from;
      const at = (x, y, s) => `translate(-50%,-50%) translate3d(${x}px,${y}px,90px) scale(${s})`;
      packet.animate([
        { transform: at(from * .8, 40, .4), opacity: 0 },
        { transform: at(from * .5, -20, 1), opacity: 1, offset: .2 },
        { transform: at(0, -60, 1.2), opacity: 1, offset: .5 },
        { transform: at(to * .8, 0, .7), opacity: 1 }
      ], { duration: 1000, easing: 'cubic-bezier(.45,0,.4,1)', fill: 'forwards' }).finished.then(() => { packet.remove(); arrive(); }, () => {});
      later(380, () => bump(link.querySelector('h4')));
    };
    later(1300, () => { bump(web.querySelector('.add')); send('{ type: "cart" }', true, () => {
      const bag = native.querySelector('.bag');
      bag.querySelector('em').textContent = '1';
      bag.classList.add('got');
      bump(bag);
    }); });
    later(2300, () => send('{ type: "auth" }', true, () => {
      const chip = native.querySelector('.session');
      chip.textContent = '✓ Signed in';
      chip.classList.add('got');
      bump(chip);
    }));
    later(3300, () => send('{ type: "nav" }', false, () => web.querySelectorAll('.goods i').forEach((tile, i) =>
      tile.animate([{ opacity: .2, translate: '30px 0' }, { opacity: 1, translate: '0 0' }], { duration: 400, delay: i * 70, fill: 'backwards' }))));
    later(4700, () => move(apart, packed, 0, 700));
    later(5500, close);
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
    pending = setTimeout(() => { pending = 0; played = true; play(); }, 500);
  }, { threshold: [0, .5, .75] }).observe(section);
})();
