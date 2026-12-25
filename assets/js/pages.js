/* One scroll, one section. A flick, a wheel notch or an arrow key glides the next section into place
   so it fills the screen exactly; the rest of that gesture, including a trackpad's momentum, is spent.
   A section holding more than the screen scrolls freely inside itself first.
   Only with a mouse or trackpad on a wide screen, and never for reduced motion. */
(() => {
  if (!document.documentElement.classList.contains('motion')) return;
  const wide = matchMedia('(min-width: 1000px) and (pointer: fine)');
  const sections = [...document.querySelectorAll('section')];
  const HEAD = 64, QUIET = 180, TIME = 700;
  const screen = () => innerHeight - HEAD;
  const limit = () => document.documentElement.scrollHeight - innerHeight;

  // where the page may rest: the top of each section, and also the bottom of one taller than the screen
  const spans = () => sections.map(s => {
    const top = Math.round(s.getBoundingClientRect().top + scrollY - HEAD);
    const from = Math.max(0, Math.min(top, limit()));
    const to = Math.max(from, Math.min(top + s.offsetHeight - screen(), limit()));
    return { from, to: to - from > 40 ? to : from };   // a few spare pixels of padding are not worth a stop
  });
  const stops = () => [...new Set(spans().flatMap(s => [s.from, s.to]).concat(limit() - (spans().at(-1).from) < screen() / 2 ? [] : [limit()]))].sort((a, b) => a - b);

  let gliding = 0, goal = null;
  const stop = () => { cancelAnimationFrame(gliding); gliding = 0; goal = null; };
  const glide = to => {
    stop();
    const from = scrollY, way = to - from, start = performance.now();
    if (Math.abs(way) < 1) return;
    goal = to;
    gliding = requestAnimationFrame(function step(now) {
      const t = Math.max(0, Math.min(1, (now - start) / TIME));
      const eased = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      scrollTo({ top: from + way * eased, behavior: 'instant' });
      if (t < 1) gliding = requestAnimationFrame(step);
      else { gliding = 0; goal = null; }
    });
  };
  const next = dir => {
    const at = goal ?? scrollY, list = stops();
    return dir > 0 ? list.find(y => y > at + 2) : list.findLast(y => y < at - 2);
  };
  // room left to scroll inside a tall section, in this direction
  const room = dir => {
    const span = spans().find(s => s.to > s.from && scrollY >= s.from - 2 && scrollY <= s.to + 2);
    return span ? Math.max(0, dir > 0 ? span.to - scrollY : scrollY - span.from) : 0;
  };
  // a box with its own scrollbar keeps the wheel while it still has somewhere to go
  const ownScroll = (el, dir) => {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      if (el.scrollHeight - el.clientHeight > 2 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)
        && (dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0)) return true;
    }
    return false;
  };

  // Two scrolls close together are one intention: the second moves on again only if it is plainly big
  const CHAIN = 1400, BIG = 600, FAST = 50;
  let spent = false, chained = false, total = 0, peak = 0, stepped = -CHAIN, seen = 0, size = 0, way = 0;
  addEventListener('wheel', e => {
    if (!wide.matches || e.ctrlKey || e.defaultPrevented || document.querySelector('dialog[open]')) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const dir = Math.sign(e.deltaY);
    if (!dir || ownScroll(e.target, dir)) return;
    const now = performance.now(), push = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 40 : 1);
    if (way && dir !== way && push < 4) return e.preventDefault();   // the flutter as fingers lift
    // a new scroll: after a pause, the other way, or pushed again harder than the dying tail of the last
    if (now - seen > QUIET || dir !== way || (now - stepped > 300 && push > size * 2 && push > 12)) {
      spent = false;
      total = peak = 0;
      chained = dir === way && now - stepped < CHAIN;
    } else if (spent && push >= 100 && push >= size && now - stepped > CHAIN) {
      spent = chained = false;               // a mouse wheel still being turned
    }
    seen = now; size = push; way = dir;
    total += push; peak = Math.max(peak, push);
    if (spent || (chained && !(total >= BIG && peak >= FAST))) return e.preventDefault();
    const inside = room(dir);
    if (inside > 2 && !gliding) {
      if (push < inside) return;              // ordinary scrolling within the section
      e.preventDefault();
      scrollTo({ top: scrollY + dir * inside, behavior: 'instant' });
    } else {
      const to = next(dir);
      if (to === undefined) return;
      e.preventDefault();
      glide(to);
    }
    spent = true; stepped = now;
  }, { passive: false });

  addEventListener('keydown', e => {
    if (!wide.matches || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || document.querySelector('dialog[open]')) return;
    if (e.target.closest?.('input, textarea, select, button, [role=tab], [contenteditable]')) return;
    const dir = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1
      : e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey) ? -1 : 0;
    if (!dir || (room(dir) > 2 && !gliding)) return;
    const to = next(dir);
    if (to === undefined) return;
    e.preventDefault();
    glide(to);
  });

  // however else the page was moved (scrollbar, find, a resize), finish on a section
  const settle = () => {
    if (!wide.matches || gliding || document.querySelector('dialog[open]') || document.activeElement?.matches('input, textarea')) return;
    if (spans().some(s => scrollY >= s.from - 2 && scrollY <= s.to + 2)) return;
    const list = stops();
    glide(list.reduce((a, b) => Math.abs(b - scrollY) < Math.abs(a - scrollY) ? b : a));
  };
  let timer = 0, held = false;
  const later = () => { clearTimeout(timer); if (!held) timer = setTimeout(settle, 250); };
  addEventListener('scroll', () => { if (!gliding) later(); }, { passive: true });
  addEventListener('pointerdown', () => { stop(); held = true; clearTimeout(timer); }, { passive: true });
  addEventListener('pointerup', () => { held = false; later(); }, { passive: true });
  addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) stop(); }, true);
  addEventListener('resize', later);
})();
