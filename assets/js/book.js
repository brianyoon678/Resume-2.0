/* The UT Austin textbook: a leaf lifts from one side, crosses the spine and lands on the other,
   forward and back, so both pages change. main.js keeps the tabs; this turns the paper. */
(() => {
  const section = document.querySelector('#education');
  const book = section?.querySelector('.book');
  if (!book) return;
  const stage = book.querySelector('.panels');
  const panels = [...stage.querySelectorAll('.panel')];
  const tabs = [...book.querySelectorAll('[role=tab]')];
  const [back, next] = book.querySelectorAll('.leafer');
  const current = () => tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
  let turning = null, wanted = null;
  // asked again mid-turn: hurry this leaf down, then turn the next, so no page jumps
  const go = i => {
    if (i < 0 || i >= tabs.length) return;
    if (!turning) return tabs[i].click();
    wanted = i;
    turning.playbackRate = 3;
  };
  const ends = () => { back.style.visibility = current() ? '' : 'hidden'; next.style.visibility = current() < tabs.length - 1 ? '' : 'hidden'; };

  const aim = () => wanted ?? current();
  back.addEventListener('click', () => go(aim() - 1));
  next.addEventListener('click', () => go(aim() + 1));
  book.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    go(tabs.findIndex(t => t.id === 'tab-' + b.dataset.goto));
  }));
  // click the right-hand page to go on, the left-hand page to go back
  panels.forEach(panel => panel.querySelectorAll('.pg').forEach(page => page.addEventListener('click', () => {
    if (!String(getSelection())) go(aim() + (page.classList.contains('r') ? 1 : -1));   // not while selecting text
  })));

  const copy = page => {
    const clone = page.cloneNode(true);
    clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    return clone;
  };
  const sheet = (cls, pages, left, width) => {
    const el = document.createElement('div');
    el.className = cls;
    el.setAttribute('aria-hidden', 'true');
    el.inert = true;
    el.style.left = left;
    el.style.width = width;
    el.append(...pages);
    return el;
  };
  let flying = [];
  section.addEventListener('turned', ({ detail: { from, to } }) => {
    ends();
    book.classList.add('read');
    flying.forEach(el => el.remove());
    flying = [];
    turning = null;
    if (!document.documentElement.classList.contains('motion')) return;
    const forward = to > from;
    const spread = matchMedia('(min-width: 1000px)').matches;
    const page = (i, side) => copy(panels[i].querySelector('.pg.' + side));
    const half = 'calc(50% - 8px)', full = 'calc(100% - 16px)';
    const face = (cls, content) => {
      const el = document.createElement('div');
      el.className = 'face ' + cls;
      el.append(...content);
      return el;
    };
    let leaf;
    if (spread) {
      // the side the leaf is leaving already shows the new page; the other keeps the old one until it lands
      const under = sheet('under', [page(from, forward ? 'l' : 'r')], forward ? '8px' : '50%', half);
      leaf = sheet('flipper', [
        face('front', [page(from, forward ? 'r' : 'l')]),
        face('back', [page(to, forward ? 'l' : 'r')])
      ], forward ? '50%' : '8px', half);
      leaf.style.transformOrigin = forward ? '0 50%' : '100% 50%';
      stage.append(under, leaf);
      flying = [under, leaf];
    } else {
      // one page wide: the old page swings away, or the previous one swings back
      const sides = i => [page(i, 'l'), page(i, 'r')];
      const under = forward ? null : sheet('under', sides(from), '8px', full);
      leaf = sheet('flipper', [face('front', sides(forward ? from : to))], '8px', full);
      leaf.style.transformOrigin = '0 50%';
      flying = under ? [under, leaf] : [leaf];
      stage.append(...flying);
    }
    const turn = spread
      ? [{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${forward ? -180 : 180}deg)` }]
      : forward ? [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-100deg)' }] : [{ transform: 'rotateY(-100deg)' }, { transform: 'rotateY(0deg)' }];
    const mine = flying;
    const run = turning = leaf.animate(turn, { duration: 900, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' });
    run.finished.then(() => {
      mine.forEach(el => el.remove());
      if (turning !== run) return;
      turning = null;
      const next = wanted;
      wanted = null;
      if (next !== null && next !== current()) tabs[next].click();
    }, () => {});
  });
  ends();
})();
