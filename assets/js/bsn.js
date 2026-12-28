/* BSN Pocket: four plays on one stage. The plays are one 3D scene (stage3d.js), loaded once the page is idle. The drawn 720 x 420 CSS scenes stand in where there is no WebGL or motion is turned down. Nothing plays until the section has settled on the screen. */
(() => {
  const script = document.currentScript.src;
  const section = document.querySelector('#experience');
  if (!section) return;
  const tabs = [...section.querySelectorAll('[role=tab]')];
  const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
  const stages = [...section.querySelectorAll('.court-stage')];
  const motion = document.documentElement.classList.contains('motion');
  const WAIT = 20000;               // long enough to read a part, two runs of its play
  section.style.setProperty('--wait', WAIT + 'ms');

  const size = new ResizeObserver(entries => entries.forEach(({ target, contentRect: box }) => {
    if (box.width && box.height) target.style.setProperty('--k', Math.min(box.width / 720, box.height / 420).toFixed(3));
  }));
  stages.forEach(s => size.observe(s));

  let current = 0, timer = 0, ready = false, held = false, three = null;

  // the 3D stage follows the tabs; it plays only while the section is at rest
  const stage3d = () => {
    if (!three) return;
    three.show(current, stages[current]);
    three.play(ready);
  };
  // built once the page has settled and is idle, not while someone is scrolling toward it
  const load = () => import(new URL('stage3d.js', script).href).then(m => m.mount(section)).then(made => {
    three = made;
    section.classList.add('gl');
    stage3d();
  }).catch(() => {});   // no WebGL: the drawn scenes stay
  if (motion) addEventListener('load', () => setTimeout(() => (window.requestIdleCallback || setTimeout)(load), 1200));
  const run = () => {
    clearTimeout(timer);
    section.classList.remove('counting');
    if (!ready || held || !motion) return;
    void section.offsetWidth;   // restart the progress bar
    section.classList.add('counting');
    timer = setTimeout(() => open(current + 1), WAIT);
  };
  const open = i => {
    current = (i + tabs.length) % tabs.length;
    tabs.forEach((tab, n) => {
      tab.setAttribute('aria-selected', n === current);
      tab.tabIndex = n === current ? 0 : -1;
      panels[n].classList.toggle('on', n === current);
    });
    stage3d();
    run();
  };
  tabs.forEach((tab, i) => {
    tab.tabIndex = i ? -1 : 0;
    tab.addEventListener('click', () => { held = true; ready = true; section.classList.add('ready'); open(i); });
    tab.addEventListener('keydown', e => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      held = true;
      open(current + step);
      tabs[current].focus();
    });
  });

  // start once the section fills the screen and has stopped moving; start over after it has been left
  let rest = 0, frame = 0;
  const follow = () => {
    frame = 0;
    clearTimeout(rest);
    const box = section.getBoundingClientRect(), seen = Math.min(box.bottom, innerHeight) - Math.max(box.top, 64);
    const share = seen / Math.min(box.height, innerHeight - 64);
    if (ready) {
      if (share > .4) return;
      ready = held = false;
      section.classList.remove('ready');
      open(0);
    } else if (share > (box.height > innerHeight ? .7 : .93)) {   // a phone can't hold all of it at once
      rest = setTimeout(() => {
        ready = true;
        section.classList.add('ready');
        open(current);
      }, 350);
    }
  };
  const ask = () => { frame = frame || requestAnimationFrame(follow); };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  ask();
})();
