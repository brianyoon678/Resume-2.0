const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const motion = document.documentElement.classList.contains('motion');

// A code window and the screen it builds. render(t) shows the state at t (0 to 1),
// so the same scene can be typed by a timer or written by scrolling.
function build(stage) {
    const view = stage.querySelector('.view'), cursor = view.querySelector('.cursor');
    const lines = [...stage.querySelectorAll('.code li')].map(li => {
        const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
        const parts = [];
        while (walker.nextNode()) parts.push({ node: walker.currentNode, text: walker.currentNode.textContent });
        const el = li.dataset.show && view.querySelector(`[data-el="${li.dataset.show}"]`);
        // Each line also costs a short pause, longer when it builds something
        return { li, parts, el, length: parts.reduce((n, p) => n + p.text.length, 0), pause: el ? 26 : 6 };
    });
    const total = lines.reduce((n, l) => n + l.length + l.pause, 0);
    let pointed;

    const point = el => {
        let x = el.offsetWidth * 0.7, y = el.offsetHeight * 0.6;
        for (let node = el; node && node !== view; node = node.offsetParent) { x += node.offsetLeft; y += node.offsetTop; }
        cursor.style.translate = `${Math.min(x, view.offsetWidth - 70)}px ${y}px`;
    };

    const render = t => {
        let left = Math.round(t * total), last;
        lines.forEach(line => {
            let typed = Math.max(0, Math.min(line.length, left));
            line.li.classList.toggle('typing', left > 0 && left < line.length + line.pause);
            line.parts.forEach(p => { p.node.textContent = p.text.slice(0, Math.max(0, typed)); typed -= p.text.length; });
            if (line.el) {
                const done = left >= line.length;
                line.el.classList.toggle('in', done);
                if (done) last = line.el;
            }
            left -= line.length + line.pause;
        });
        stage.style.setProperty('--t', t.toFixed(3));
        cursor.classList.toggle('on', !!last && t < 0.999);
        if (last && last !== pointed) point(pointed = last);
    };
    render(0);
    return { render, duration: total * 13 };
}

// Type a scene at its own pace
function type({ render, duration }) {
    const start = performance.now();
    (function frame(now) {
        const t = Math.min(1, Math.max(0, (now - start) / duration));
        render(t);
        if (t < 1) requestAnimationFrame(frame);
    })(start);
}

const clamp = n => Math.min(1, Math.max(0, n));

function countUp(el) {
    const target = Number(el.dataset.count), start = performance.now();
    (function frame(now) {
        const t = Math.min(1, Math.max(0, (now - start) / 1400));
        el.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
        if (t < 1) requestAnimationFrame(frame);
    })(start);
}

// Run something once, the first time an element is on screen
function once(el, threshold, run) {
    new IntersectionObserver((hits, watcher) => {
        if (hits.some(h => h.isIntersecting)) { watcher.disconnect(); run(); }
    }, { threshold }).observe(el);
}

// Wireframe / shipped screen slider
const compare = $('.compare'), slider = compare.querySelector('input');
let touched = false;
const cut = value => compare.style.setProperty('--cut', value + '%');
slider.addEventListener('input', () => { touched = true; cut(slider.value); });

if (motion) {
    // On a roomy screen each scene is pinned and scrolling writes it.
    // Otherwise it types itself when it comes into view.
    const pinned = matchMedia('(min-width:901px) and (min-height:680px)').matches;
    document.documentElement.classList.toggle('pinned', pinned);
    const scrubbed = [];
    $$('.screen').forEach(screen => {
        const stage = screen.querySelector('.stage');
        const scene = stage && build(stage);
        if (pinned && !screen.classList.contains('hero')) scrubbed.push({ screen, scene });
        else if (scene) once(stage, 0.3, () => type(scene));
    });
    $$('.reveal').forEach(el => once(el, 0.15, () => {
        el.classList.add('in');
        el.querySelectorAll('[data-count]').forEach(countUp);
    }));

    // Loop a scene only while it is on screen
    const playing = new IntersectionObserver(entries => entries.forEach(e =>
        e.target.classList.toggle('play', e.isIntersecting)), { threshold: 0.2 });
    $$('.scene').forEach(el => playing.observe(el));

    const split = (el, pieces, className, gap) => {
        el.setAttribute('aria-label', el.textContent.trim());
        el.textContent = '';
        pieces.forEach((piece, i) => {
            const span = document.createElement('span');
            span.className = className;
            span.setAttribute('aria-hidden', 'true');
            span.textContent = piece;
            span.style.setProperty('--i', i);
            span.style.transitionDelay = i * gap + 'ms';
            el.append(span, className === 'word' ? ' ' : '');
        });
    };
    // Headlines rise word by word; the giant titles assemble letter by letter with the scroll
    $$('h2:not(.giant), .say h3').forEach(h => {
        split(h, h.textContent.trim().split(/\s+/), 'word', 90);
        once(h, 0.6, () => h.classList.add('words-in'));
    });
    $$('.giant:not(.mid)').forEach(h => split(h, [...h.textContent.trim()], 'letter', 0));

    // Everything that follows the scroll position. --e runs 0 to 1 as an element enters.
    const entering = $$('.chapter, .campus, .screen:not(.hero), .job');
    const gallery = $('.gallery'), track = gallery.querySelector('.shots'), artboards = [...track.children];
    let travel = 0;
    const measure = () => {
        // The gallery is as tall as the sideways distance it has to cover
        travel = pinned ? track.scrollWidth - innerWidth : 0;
        gallery.style.height = pinned ? travel + innerHeight + 'px' : '';
    };
    const update = () => {
        entering.forEach(el => el.style.setProperty('--e', clamp((innerHeight - el.getBoundingClientRect().top) / (innerHeight * 0.85)).toFixed(3)));
        scrubbed.forEach(({ screen, scene }) => {
            const box = screen.getBoundingClientRect();
            const t = clamp((innerHeight * 0.5 - box.top) / (innerHeight * 0.5 + (box.height - innerHeight) * 0.8));
            screen.style.setProperty('--s', t.toFixed(3));
            if (scene) scene.render(t);
            else if (!touched) {
                // Scrolling turns the wireframe into the shipped screen
                const value = 100 * (1 - clamp((t - 0.2) / 0.7));
                slider.value = value;
                cut(value);
            }
        });
        if (!pinned) return;
        track.style.translate = `${-travel * clamp(-gallery.getBoundingClientRect().top / (gallery.offsetHeight - innerHeight))}px`;
        // Artboards turn toward the middle of the screen as they pass
        artboards.forEach(li => {
            const box = li.getBoundingClientRect();
            const d = Math.max(-1, Math.min(1, (box.left + box.width / 2 - innerWidth / 2) / (innerWidth / 2)));
            li.style.transform = `perspective(900px) rotateY(${(-38 * d).toFixed(1)}deg) translateY(${(d * d * 2.5).toFixed(2)}rem)`;
        });
    };
    // Keyboard users reach off-screen artboards by scrolling to them
    if (pinned) track.addEventListener('focusin', e => {
        const li = e.target.closest('li');
        gallery.parentElement.scrollLeft = 0;
        scrollTo({ top: gallery.offsetTop + Math.min(travel, Math.max(0, li.offsetLeft + li.offsetWidth / 2 - innerWidth / 2)), behavior: 'instant' });
    });
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', () => { measure(); update(); });
    addEventListener('load', () => { measure(); update(); });
    measure();
    update();
}

// Mark the section being read in the navigation
const links = $$('nav a');
function onScroll() {
    $('.top').style.setProperty('--read', Math.min(1, scrollY / (document.documentElement.scrollHeight - innerHeight)).toFixed(3));
    let current;
    links.forEach(a => { if ($(a.hash).getBoundingClientRect().top < innerHeight * 0.4) current = a; });
    links.forEach(a => a === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Screenshot viewer
const box = $('#lightbox'), shots = $$('.shots button');
let index = 0;
function show(i) {
    index = (i + shots.length) % shots.length;
    const img = box.querySelector('img');
    img.src = shots[index].querySelector('img').src;
    img.alt = shots[index].dataset.label;
    box.querySelector('p').textContent = shots[index].dataset.label;
}
shots.forEach((b, i) => b.addEventListener('click', () => { show(i); box.showModal(); }));
box.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => show(index + Number(b.dataset.step))));
box.querySelector('.close').addEventListener('click', () => box.close());
box.addEventListener('click', e => { if (e.target === box) box.close(); });
box.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
});

$('#copy').addEventListener('click', e => {
    const button = e.currentTarget;
    const failed = () => { button.textContent = 'Select the address above to copy'; };
    if (!navigator.clipboard) return failed();
    navigator.clipboard.writeText('brianyoon678@gmail.com').then(() => { button.textContent = 'Copied'; }, failed);
});

const form = $('#contact-form'), statusLine = $('#form-status');
form.addEventListener('submit', e => {
    e.preventDefault();
    const fallback = 'The message didn’t send. Please email brianyoon678@gmail.com instead.';
    if (!window.emailjs) { statusLine.textContent = fallback; return; }
    const send = form.querySelector('[type=submit]');
    send.disabled = true;
    statusLine.textContent = 'Sending…';
    emailjs.init('2jI16tkAwYX-ardCn');
    emailjs.sendForm('service_gs9hiab', 'template_zl0apgj', form)
        .then(() => { form.reset(); statusLine.textContent = 'Thanks, your message was sent.'; },
              () => { statusLine.textContent = fallback; })
        .finally(() => { send.disabled = false; });
});

$('#year').textContent = new Date().getFullYear();
