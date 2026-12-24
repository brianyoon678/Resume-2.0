const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const motion = document.documentElement.classList.contains('motion');

// A code window and the screen it builds. render(t) shows the state at t (0 to 1),
// so the same scene can be typed by a timer or written by scrolling.
function build(stage) {
    const view = stage.querySelector('.view');
    const lines = [...stage.querySelectorAll('.code li')].map(li => {
        const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
        const parts = [];
        while (walker.nextNode()) parts.push({ node: walker.currentNode, text: walker.currentNode.textContent });
        const el = li.dataset.show && view.querySelector(`[data-el="${li.dataset.show}"]`);
        // Each line also costs a short pause, longer when it builds something
        return { li, parts, el, length: parts.reduce((n, p) => n + p.text.length, 0), pause: el ? 26 : 6 };
    });
    const total = lines.reduce((n, l) => n + l.length + l.pause, 0);
    let written;
    const render = t => {
        const chars = Math.round(t * total);
        // Most frames don't add a character, so leave the page alone
        if (chars === written) return;
        written = chars;
        let left = chars;
        lines.forEach(line => {
            let typed = Math.max(0, Math.min(line.length, left));
            line.li.classList.toggle('typing', left > 0 && left < line.length + line.pause);
            line.parts.forEach(p => { p.node.textContent = p.text.slice(0, Math.max(0, typed)); typed -= p.text.length; });
            if (line.el) {
                const done = left >= line.length;
                line.el.classList.toggle('in', done);
            }
            left -= line.length + line.pause;
        });
        stage.style.setProperty('--t', t.toFixed(3));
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

document.documentElement.classList.add('js');

// Tabbed sections: each shows one thing at a time and moves on by itself until the visitor takes over
$$('[data-tabs]').forEach(section => {
    const tabs = [...section.querySelectorAll('[role=tab]')];
    const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
    const scenes = motion ? panels.map(panel => panel.querySelector('.stage') && build(panel.querySelector('.stage'))) : [];
    const wait = Number(section.dataset.tabs);
    section.style.setProperty('--wait', wait + 'ms');
    let current = 0, timer, visible = false, held = false, run = 0;

    const open = i => {
        current = (i + tabs.length) % tabs.length;
        tabs.forEach((tab, n) => {
            tab.setAttribute('aria-selected', n === current);
            tab.tabIndex = n === current ? 0 : -1;
            panels[n].classList.toggle('on', n === current);
        });
        const scene = scenes[current], mine = ++run;
        if (scene && visible) {
            const start = performance.now();
            (function frame(now) {
                if (mine !== run) return;
                const t = clamp((now - start) / scene.duration);
                scene.render(t);
                if (t < 1) requestAnimationFrame(frame);
            })(start);
        }
        schedule();
    };
    const schedule = () => {
        clearTimeout(timer);
        const auto = motion && visible && !held;
        section.classList.remove('counting');
        if (!auto) return;
        void section.offsetWidth; // restart the progress bar
        section.classList.add('counting');
        timer = setTimeout(() => open(current + 1), wait);
    };

    tabs.forEach((tab, i) => {
        tab.tabIndex = i ? -1 : 0;
        tab.addEventListener('click', () => { held = true; open(i); });
        tab.addEventListener('keydown', e => {
            const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
            if (!step) return;
            e.preventDefault();
            held = true;
            open(current + step);
            tabs[current].focus();
        });
    });
    new IntersectionObserver(hits => {
        const now = hits[0].isIntersecting;
        if (now === visible) return;
        visible = now;
        if (visible) open(current);
        else schedule();
    }, { threshold: 0.35 }).observe(section.querySelector('.panels'));
});

// Screenshot carousel: the middle one is in front, neighbours lean in behind it
const carousel = $('.carousel'), slides = [...carousel.querySelectorAll('li')], caption = carousel.querySelector('.caption');
let front = 0, hovering = false;
const turn = i => {
    front = (i + slides.length) % slides.length;
    slides.forEach((slide, n) => {
        let d = (n - front + slides.length) % slides.length;
        if (d > slides.length / 2) d -= slides.length;
        slide.style.setProperty('--d', d);
        slide.style.setProperty('--a', Math.abs(d));
        slide.classList.toggle('far', Math.abs(d) > 1);
        slide.querySelector('button').tabIndex = d ? -1 : 0;
    });
    caption.textContent = slides[front].querySelector('button').dataset.label;
};
turn(0);
carousel.querySelectorAll('[data-turn]').forEach(b => b.addEventListener('click', () => { hovering = true; turn(front + Number(b.dataset.turn)); }));
carousel.addEventListener('pointerenter', () => { hovering = true; });
carousel.addEventListener('pointerleave', () => { hovering = false; });
if (motion) {
    let timer;
    new IntersectionObserver(hits => {
        clearInterval(timer);
        if (hits[0].isIntersecting) timer = setInterval(() => { if (!hovering && !$('#lightbox').open) turn(front + 1); }, 2800);
    }, { threshold: 0.3 }).observe(carousel);
}

// Skill groups light up when picked
const toolbox = $('.toolbox');
toolbox.querySelectorAll('.legend button').forEach(button => button.addEventListener('click', () => {
    const picked = button.getAttribute('aria-pressed') === 'true' ? '' : button.dataset.group;
    toolbox.querySelectorAll('.legend button').forEach(b => b.setAttribute('aria-pressed', b.dataset.group === picked));
    toolbox.querySelectorAll('.elements li').forEach(li => li.classList.toggle('dim', !!picked && li.dataset.group !== picked));
}));

if (motion) {
    $$('.reveal').forEach(el => once(el, 0.15, () => {
        el.classList.add('in');
        el.querySelectorAll('[data-count]').forEach(countUp);
    }));

    // Loop a scene only while it is on screen
    const playing = new IntersectionObserver(entries => entries.forEach(e =>
        e.target.classList.toggle('play', e.isIntersecting)), { threshold: 0.2 });
    $$('.scene').forEach(el => playing.observe(el));

    // The landing stage turns with the pointer and opens further as you start to scroll
    const land = $('.land');
    land.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        land.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
        land.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
    });
    land.addEventListener('pointerleave', () => { land.style.setProperty('--mx', 0); land.style.setProperty('--my', 0); });
    const open = () => land.style.setProperty('--go', clamp(scrollY / (land.offsetHeight * 0.8)).toFixed(3));
    addEventListener('scroll', open, { passive: true });
    open();

    // Posters lean toward the pointer
    $$('.poster').forEach(card => card.addEventListener('pointermove', e => {
        const box = card.getBoundingClientRect();
        card.style.setProperty('--rx', ((0.5 - (e.clientY - box.top) / box.height) * 4).toFixed(2) + 'deg');
        card.style.setProperty('--ry', (((e.clientX - box.left) / box.width - 0.5) * 4).toFixed(2) + 'deg');
    }));
}

// Mark the section being read, and match the header to the landing screen
const links = $$('nav a');
function onScroll() {
    $('.top').classList.toggle('over', $('.land').getBoundingClientRect().bottom > 64);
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
