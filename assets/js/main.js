const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const motion = document.documentElement.classList.contains('motion');

// Type a window's code line by line; a finished line builds its piece of the screen
function build(stage) {
    const view = stage.querySelector('.view'), cursor = view.querySelector('.cursor');
    const lines = [...stage.querySelectorAll('.code li')].map(li => {
        const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
        const parts = [];
        while (walker.nextNode()) parts.push({ node: walker.currentNode, text: walker.currentNode.textContent });
        return { li, parts, length: parts.reduce((n, p) => n + p.text.length, 0) };
    });
    lines.forEach(line => line.parts.forEach(p => { p.node.textContent = ''; }));

    const point = el => {
        let x = el.offsetWidth * 0.7, y = el.offsetHeight * 0.6;
        for (let node = el; node && node !== view; node = node.offsetParent) { x += node.offsetLeft; y += node.offsetTop; }
        cursor.style.translate = `${Math.min(x, view.offsetWidth - 70)}px ${y}px`;
        cursor.classList.add('on');
    };

    return () => {
        let i = 0, typed = 0;
        (function tick() {
            const line = lines[i];
            if (!line) return setTimeout(() => cursor.classList.remove('on'), 1600);
            line.li.classList.add('typing');
            typed += 2;
            let left = typed;
            line.parts.forEach(p => { p.node.textContent = p.text.slice(0, Math.max(0, left)); left -= p.text.length; });
            if (typed < line.length) return setTimeout(tick, 24);
            line.li.classList.remove('typing');
            const el = line.li.dataset.show && view.querySelector(`[data-el="${line.li.dataset.show}"]`);
            if (el) { el.classList.add('in'); point(el); }
            i++;
            typed = 0;
            setTimeout(tick, el ? 420 : 90);
        })();
    };
}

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
    $$('.stage').forEach(stage => once(stage, 0.3, build(stage)));
    $$('.reveal').forEach(el => once(el, 0.15, () => {
        el.classList.add('in');
        el.querySelectorAll('[data-count]').forEach(countUp);
    }));

    // Show the slider working once, unless the visitor is already using it
    once(compare, 0.5, () => {
        const start = performance.now();
        (function sweep(now) {
            if (touched) return;
            const t = Math.min(1, Math.max(0, (now - start) / 3600));
            const value = 50 + 50 * Math.sin(t * Math.PI * 2);
            slider.value = value;
            cut(value);
            if (t < 1) requestAnimationFrame(sweep);
        })(start);
    });

    // Loop a scene only while it is on screen
    const playing = new IntersectionObserver(entries => entries.forEach(e =>
        e.target.classList.toggle('play', e.isIntersecting)), { threshold: 0.2 });
    $$('.scene').forEach(el => playing.observe(el));

    // Headlines rise word by word
    $$('h2, .say h3').forEach(h => {
        const words = h.textContent.trim().split(/\s+/);
        h.setAttribute('aria-label', words.join(' '));
        h.textContent = '';
        words.forEach((word, i) => {
            const span = document.createElement('span');
            span.className = 'word';
            span.setAttribute('aria-hidden', 'true');
            span.textContent = word;
            span.style.transitionDelay = i * 90 + 'ms';
            h.append(span, ' ');
        });
        once(h, 0.6, () => h.classList.add('words-in'));
    });

    // Windows and screens swing into place as they scroll up
    const growers = $$('[data-grow]:not(.hero [data-grow])');
    const grow = () => growers.forEach(el => {
        const p = (innerHeight - el.getBoundingClientRect().top) / (innerHeight * 0.75);
        el.style.setProperty('--p', Math.min(1, Math.max(0, p)).toFixed(3));
    });
    addEventListener('scroll', grow, { passive: true });
    addEventListener('resize', grow);
    grow();
}

// Mark the section being read in the navigation
const links = $$('nav a');
function onScroll() {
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
