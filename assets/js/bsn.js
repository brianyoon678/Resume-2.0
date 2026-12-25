/* BSN Pocket: four plays on one stage. Each scene is drawn at 720 x 420 and scaled to fit; its motion is
   CSS, on transform and opacity. Nothing plays until the section has settled on the screen. */
(() => {
  const section = document.querySelector('#experience');
  if (!section) return;
  const tabs = [...section.querySelectorAll('[role=tab]')];
  const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
  const stages = [...section.querySelectorAll('.court-stage')];
  const motion = document.documentElement.classList.contains('motion');
  const WAIT = 10000;
  section.style.setProperty('--wait', WAIT + 'ms');

  const size = new ResizeObserver(entries => entries.forEach(({ target, contentRect: box }) => {
    if (box.width && box.height) target.style.setProperty('--k', Math.min(box.width / 720, box.height / 420).toFixed(3));
  }));
  stages.forEach(s => size.observe(s));

  let current = 0, timer = 0, ready = false, held = false;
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
