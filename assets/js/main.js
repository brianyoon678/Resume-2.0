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

// Wireframe / shipped screen slider
const compare = $('.compare'), slider = compare.querySelector('input');
let touched = false;
const cut = value => compare.style.setProperty('--cut', value + '%');
slider.addEventListener('input', () => { touched = true; cut(slider.value); });

if (motion) {
    // On a roomy screen the BSN scenes share one pinned frame and scrolling writes them.
    // Otherwise each scene types itself when it comes into view.
    const roomy = matchMedia('(min-width:1000px) and (min-height:640px)');
    let pinned = false;

    const reel = $('.reel'), frame = reel.querySelector('.frame');
    const slides = [...frame.querySelectorAll('.screen')];
    const scenes = slides.map(slide => build(slide.querySelector('.stage')));
    const typed = new Set();
    slides.forEach((slide, i) => once(slide.querySelector('.stage'), 0.3, () => { if (!pinned) { typed.add(i); type(scenes[i]); } }));
    $$('.screen:not(.reel .screen) .stage').forEach(stage => {
        const scene = build(stage);
        once(stage, 0.3, () => type(scene));
    });

    const dots = document.createElement('div');
    dots.className = 'dots';
    slides.forEach((slide, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.setAttribute('aria-label', slide.querySelector('h3').textContent);
        dot.addEventListener('click', () => scrollTo({ top: reel.offsetTop + (reel.offsetHeight - frame.offsetHeight) * (i + 0.8) / slides.length }));
        dots.append(dot);
    });
    frame.append(dots);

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
            span.style.transitionDelay = i * gap + 'ms';
            el.append(span, className === 'word' ? ' ' : '');
        });
        once(el, 0.6, () => el.classList.add('words-in'));
    };
    // Headlines rise word by word, the giant titles letter by letter
    $$('h2:not(.giant), .say h3').forEach(h => split(h, h.textContent.trim().split(/\s+/), 'word', 60));
    $$('.giant:not(.mid)').forEach(h => split(h, [...h.textContent.trim()], 'letter', 45));

    const sportship = $('#sportship>.screen');
    const gallery = $('.gallery'), track = gallery.querySelector('.shots'), artboards = [...track.children];
    let travel = 0;
    const measure = () => {
        pinned = roomy.matches;
        document.documentElement.classList.toggle('pinned', pinned);
        // The gallery is as tall as the sideways distance it has to cover
        travel = pinned ? Math.max(0, track.scrollWidth - innerWidth) : 0;
        gallery.style.height = pinned ? travel + innerHeight + 'px' : '';
        if (!pinned) {
            artboards.forEach(li => { li.style.transform = ''; });
            track.style.translate = '';
            slides.forEach((slide, i) => { if (!typed.has(i)) scenes[i].render(1); });
        }
    };

    // How far the page has scrolled through a section that holds something still
    const through = el => clamp((64 - el.getBoundingClientRect().top) / (el.offsetHeight - innerHeight + 64));
    // The landing stage turns with the pointer and opens further as you start to scroll
    const land = $('.land');
    land.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        land.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
        land.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
    });
    land.addEventListener('pointerleave', () => { land.style.setProperty('--mx', 0); land.style.setProperty('--my', 0); });
    $$('.toolkit .card,.show,.job').forEach(card => {
        card.classList.add('tilt');
        card.addEventListener('pointermove', e => {
            const box = card.getBoundingClientRect();
            card.style.setProperty('--rx', ((0.5 - (e.clientY - box.top) / box.height) * 6).toFixed(2) + 'deg');
            card.style.setProperty('--ry', (((e.clientX - box.left) / box.width - 0.5) * 6).toFixed(2) + 'deg');
        });
    });

    const targets = { hero: () => clamp(scrollY / (land.offsetHeight * 0.8)), reel: () => through(reel), compare: () => through(sportship), gallery: () => through(gallery) };
    const now = {};

    // Ease toward the scroll position so wheel steps don't show as jumps
    let running = false, last = 0;
    const tick = time => {
        const ease = 1 - Math.exp(-Math.min(64, time - last) / 90);
        last = time;
        let moving = false;
        const value = {};
        for (const key in targets) {
            const target = targets[key]();
            now[key] = now[key] === undefined || Math.abs(target - now[key]) < 0.0005 ? target : now[key] + (target - now[key]) * ease;
            if (now[key] !== target) moving = true;
            value[key] = now[key];
        }
        land.style.setProperty('--go', value.hero.toFixed(3));
        if (pinned) draw(value);
        running = moving;
        if (moving) requestAnimationFrame(tick);
    };
    const wake = () => {
        if (running) return;
        running = true;
        last = performance.now();
        requestAnimationFrame(tick);
    };

    const draw = value => {
        const slot = value.reel * slides.length;
        const active = Math.min(slides.length - 1, Math.floor(slot));
        // The first scene starts writing as the frame arrives, before it is held
        const arriving = clamp((innerHeight * 0.6 - reel.getBoundingClientRect().top) / (innerHeight * 0.6)) * 0.2;
        slides.forEach((slide, i) => {
            slide.classList.toggle('on', i === active);
            dots.children[i].setAttribute('aria-current', i === active);
            scenes[i].render(i < active ? 1 : i > active ? 0 : clamp((slot - i + (i ? 0.04 : arriving)) / 0.75));
        });

        // Scrolling turns the wireframe into the shipped screen
        if (!touched) {
            const shown = Math.round(100 * (1 - clamp((value.compare - 0.1) / 0.75)));
            slider.value = shown;
            cut(shown);
        }

        track.style.translate = `${-travel * value.gallery}px`;
        // Artboards turn slightly toward the middle of the screen as they pass
        const middle = innerWidth / 2, offset = track.getBoundingClientRect().left;
        artboards.forEach(li => {
            const d = Math.max(-1, Math.min(1, (offset + li.offsetLeft + li.offsetWidth / 2 - middle) / middle));
            li.style.transform = `perspective(1200px) rotateY(${(-14 * d).toFixed(2)}deg)`;
        });
    };

    // Keyboard users reach off-screen artboards by scrolling to them
    track.addEventListener('focusin', e => {
        if (!pinned) return;
        const li = e.target.closest('li');
        gallery.firstElementChild.scrollLeft = 0;
        scrollTo({ top: gallery.offsetTop + Math.min(travel, Math.max(0, li.offsetLeft + li.offsetWidth / 2 - innerWidth / 2)), behavior: 'instant' });
    });
    const reset = () => { measure(); wake(); };
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', reset);
    addEventListener('load', reset);
    reset();
}

// Mark the section being read in the navigation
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
