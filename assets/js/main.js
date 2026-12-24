const root = document.documentElement;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const motion = root.classList.contains('motion') && !!window.gsap;
if (!motion) root.classList.remove('motion');
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
let lenis;

// Type a highlighted code block out character by character
function typeCode(block, speed = 14) {
    if (!motion) return;
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const parts = [];
    while (walker.nextNode()) parts.push(walker.currentNode);
    // Remember the full text once, and hold the block's height while it is retyped
    parts.forEach(n => { if (n.full === undefined) n.full = n.textContent; });
    block.style.minHeight = block.offsetHeight + 'px';
    parts.forEach(n => { n.textContent = ''; });
    cancelAnimationFrame(block.frame);
    block.classList.add('typing');
    const start = performance.now();
    const step = now => {
        let left = Math.floor((now - start) / speed);
        parts.forEach(n => { n.textContent = n.full.slice(0, Math.max(0, left)); left -= n.full.length; });
        if (left < 0) block.frame = requestAnimationFrame(step);
        else block.classList.remove('typing');
    };
    block.frame = requestAnimationFrame(step);
}

// Which step of the BSN story is on screen
const steps = $$('.step'), scenes = $$('.scene');
let current;
function setScene(step) {
    if (step === current) return;
    current = step;
    steps.forEach(s => s.classList.toggle('on', s === step));
    scenes.forEach(s => {
        const on = s.dataset.scene === step.dataset.scene;
        s.classList.toggle('on', on);
        if (on) typeCode(s.querySelector('.code'), 12);
    });
}
setScene(steps[0]);
const stepWatch = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setScene(e.target)),
    { rootMargin: matchMedia('(max-width: 860px)').matches ? '-72% 0px -22% 0px' : '-48% 0px -48% 0px' });
steps.forEach(s => stepWatch.observe(s));

// Falling code behind the hero; glyphs near the pointer light up
function rain() {
    const canvas = $('#fx'), ctx = canvas.getContext('2d');
    if (!ctx) return;
    const glyphs = '{}[]()<>/=;+-*&|!?01constletasyncawaitreturn';
    const size = 16;
    let w = 0, h = 0, drops = [];
    const mouse = { x: -999, y: -999 };
    function resize() {
        w = canvas.width = canvas.clientWidth;
        h = canvas.height = canvas.clientHeight;
        drops = Array.from({ length: Math.ceil(w / size) }, () => Math.random() * -h / size);
        ctx.fillStyle = '#0a0e14';
        ctx.fillRect(0, 0, w, h);
    }
    resize();
    addEventListener('resize', resize);
    addEventListener('pointermove', e => {
        const r = canvas.getBoundingClientRect();
        mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    }, { passive: true });
    const pick = () => glyphs[Math.random() * glyphs.length | 0];
    function paint() {
        ctx.fillStyle = 'rgba(10,14,20,.09)';
        ctx.fillRect(0, 0, w, h);
        ctx.font = size - 2 + 'px "JetBrains Mono", monospace';
        drops.forEach((y, i) => {
            const x = i * size, py = y * size;
            const near = Math.hypot(x - mouse.x, py - mouse.y) < 130;
            ctx.fillStyle = near ? '#d7ffe4' : 'rgba(74,222,128,.32)';
            ctx.fillText(pick(), x, py);
            drops[i] = py > h && Math.random() > 0.975 ? 0 : y + 1;
        });
        ctx.fillStyle = 'rgba(74,222,128,.55)';
        for (let k = 0; k < 14 && mouse.x > 0; k++) ctx.fillText(pick(), mouse.x + (Math.random() - 0.5) * 200, mouse.y + (Math.random() - 0.5) * 200);
    }
    if (!motion) { for (let i = 0; i < 60; i++) paint(); return; }
    let visible = true, frame = 0, last = 0;
    function loop(now) {
        frame = 0;
        if (now - last > 60) { paint(); last = now; }
        if (visible) frame = requestAnimationFrame(loop);
    }
    new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && !frame) frame = requestAnimationFrame(loop);
    }).observe(canvas);
}
rain();

function animate() {
    gsap.registerPlugin(ScrollTrigger, SplitText);

    // Momentum scrolling
    if (window.Lenis) {
        lenis = new Lenis({ anchors: true });
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add(t => lenis.raf(t * 1000));
        gsap.ticker.lagSmoothing(0);
    }

    // Boot sequence, then the hero entrance
    const intro = gsap.timeline({ defaults: { ease: 'power4.out' } });
    if (!root.classList.contains('seen')) {
        const lines = '$ git clone brian-yoon\n$ cd brian-yoon && npm install\n✓ react-native  ✓ typescript  ✓ java  ✓ spring-boot\n$ npm run portfolio\n> compiling experience...\n✓ ready';
        const n = { v: 0 };
        intro.to(n, { v: lines.length, duration: 1.9, ease: 'none', onUpdate: () => { $('#boot').textContent = lines.slice(0, Math.round(n.v)); } })
            .to('#loader .bar i', { scaleX: 1, duration: 1.9, ease: 'power1.inOut' }, 0)
            .to('#loader', { clipPath: 'inset(0 0 100% 0)', duration: 0.6, ease: 'power4.inOut' }, '+=0.25')
            .set('#loader', { display: 'none' });
        gsap.set('#loader', { clipPath: 'inset(0 0 0% 0)' });
        try { sessionStorage.setItem('seen', '1'); } catch (e) {}
    }
    intro.from('.hero-in > *', { x: -50, autoAlpha: 0, stagger: 0.1, duration: 0.7 })
        .from('#editor', { y: 80, rotateX: 25, autoAlpha: 0, transformPerspective: 900, duration: 1 }, '<0.1')
        .add(() => typeCode($('#editor .code'), 18), '<0.3')
        .from('.top', { y: -60, autoAlpha: 0, duration: 0.5 }, '<');

    // Scrambling last word of the tagline
    const word = $('#scramble'), words = ['production', 'the App Store', 'real users', 'production'];
    let w = 0;
    const glyphs = '01<>[]{}/#$_=';
    const swap = () => {
        if (w >= words.length - 1) return;
        const next = words[++w], o = { p: 0 };
        gsap.to(o, { p: 1, duration: 0.8, ease: 'none', onUpdate: () => {
            word.textContent = [...next].map((c, i) => i < o.p * next.length || c === ' ' ? c : glyphs[Math.random() * glyphs.length | 0]).join('');
        }, onComplete: () => gsap.delayedCall(1.8, swap) });
    };
    gsap.delayedCall(4, swap);

    // Hero layers separate as you leave it
    const out = { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true };
    gsap.to('.hero-in', { yPercent: -18, ease: 'none', scrollTrigger: out });
    gsap.to('#editor', { yPercent: -35, ease: 'none', scrollTrigger: out });
    gsap.to('#progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

    // Marquees drift, and speed up and lean with the scroll
    const rows = $$('.marquee > div').map((el, i) => ({
        el,
        tween: gsap.fromTo(el, { xPercent: i % 2 ? -50 : 0 }, { xPercent: i % 2 ? 0 : -50, duration: 28, ease: 'none', repeat: -1 })
    }));
    let boost = 0;
    gsap.ticker.add(() => {
        const v = lenis ? lenis.velocity : 0;
        boost += (Math.min(Math.abs(v) / 6, 5) - boost) * 0.1;
        rows.forEach(r => { r.tween.timeScale(1 + boost); gsap.set(r.el, { skewX: gsap.utils.clamp(-8, 8, v / 6) }); });
    });

    // Statement lights up word by word
    const statement = new SplitText('#statement', { type: 'words' });
    gsap.fromTo(statement.words, { opacity: 0.12 }, { opacity: 1, stagger: 0.1, ease: 'none',
        scrollTrigger: { trigger: '#statement', start: 'top 80%', end: 'bottom 45%', scrub: true } });

    // Section titles type themselves in, behind a block caret
    $$('.big, .huge, .prompt').forEach(h => {
        const s = new SplitText(h, { type: 'words,chars' });
        gsap.from(s.chars, { autoAlpha: 0, duration: 0.01, stagger: 0.045, ease: 'none',
            onStart: () => h.classList.add('typing'), onComplete: () => h.classList.remove('typing'),
            scrollTrigger: { trigger: h, start: 'top 88%' } });
    });

    // The skills file types itself when it comes into view
    const json = $('.json .code');
    ScrollTrigger.create({ trigger: json, start: 'top 75%', once: true, onEnter: () => typeCode(json, 7) });

    // The commit line draws down the history, and each commit slides in
    gsap.fromTo('.branch', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.log', start: 'top 70%', end: 'bottom 60%', scrub: true } });
    $$('.past').forEach(card => gsap.from(card, { x: 70, autoAlpha: 0, duration: 0.7, ease: 'power3.out',
        scrollTrigger: { trigger: card, start: 'top 82%' } }));

    // Screenshots move sideways while the section is pinned
    gsap.matchMedia().add('(min-width: 861px) and (min-height: 640px)', () => {
        const section = $('#sportship'), list = $('.track ul');
        section.classList.add('pinned');
        const distance = () => Math.max(0, list.scrollWidth - innerWidth);
        const slide = gsap.to(list, { x: () => -distance(), ease: 'none', scrollTrigger: {
            trigger: '.pin', pin: true, scrub: 0.6, start: 'top top', end: () => '+=' + distance(), invalidateOnRefresh: true } });
        $$('.track li').forEach(li => gsap.fromTo(li.firstElementChild, { rotateY: -24, y: 30 }, { rotateY: 24, y: -30, ease: 'none',
            scrollTrigger: { trigger: li, containerAnimation: slide, start: 'left right', end: 'right left', scrub: true } }));
        // Keyboard focus scrolls the pinned strip to the focused screenshot
        const onFocus = e => {
            const li = e.target.closest('li');
            if (!li || !e.target.matches(':focus-visible')) return;
            const x = gsap.utils.clamp(0, distance(), li.offsetLeft + li.offsetWidth / 2 - innerWidth / 2);
            $('.track').scrollLeft = 0;
            const y = slide.scrollTrigger.start + x;
            lenis ? lenis.scrollTo(y) : scrollTo(0, y);
        };
        list.addEventListener('focusin', onFocus);
        return () => { section.classList.remove('pinned'); list.removeEventListener('focusin', onFocus); };
    });

    // Numbers count up
    $$('[data-count]').forEach(el => {
        const n = { v: 0 };
        gsap.to(n, { v: +el.dataset.count, duration: 1.6, ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(n.v); },
            scrollTrigger: { trigger: el, start: 'top 90%' } });
    });

    gsap.set('.card', { autoAlpha: 0, y: 80 });
    ScrollTrigger.batch('.card', { start: 'top 90%', onEnter: els => gsap.to(els, { autoAlpha: 1, y: 0, stagger: 0.12, duration: 0.8, ease: 'power3.out' }) });

    gsap.fromTo('.school > img', { yPercent: -8, scale: 1.15 }, { yPercent: 8, scale: 1, ease: 'none',
        scrollTrigger: { trigger: '.school', start: 'top bottom', end: 'bottom top', scrub: true } });

    if (fine) {
        const cursor = $('#cursor');
        const x = gsap.quickTo(cursor, 'x', { duration: 0.25, ease: 'power3' });
        const y = gsap.quickTo(cursor, 'y', { duration: 0.25, ease: 'power3' });
        addEventListener('pointermove', e => {
            x(e.clientX); y(e.clientY);
            cursor.classList.add('seen');
            cursor.classList.toggle('hot', !!e.target.closest('a, button, input, textarea'));
        }, { passive: true });
        $$('.magnetic').forEach(el => {
            el.addEventListener('pointermove', e => {
                const r = el.getBoundingClientRect();
                gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.35, y: (e.clientY - r.top - r.height / 2) * 0.45, duration: 0.3 });
            });
            el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.35)' }));
        });
        $$('.card').forEach(c => c.addEventListener('pointermove', e => {
            const r = c.getBoundingClientRect();
            c.style.setProperty('--x', e.clientX - r.left + 'px');
            c.style.setProperty('--y', e.clientY - r.top + 'px');
        }));
    }
}
if (motion) document.fonts.ready.then(animate);

// Highlight the current section in the header
const links = [...document.querySelectorAll('nav a')];
function markSection() {
    let current;
    links.forEach(a => {
        if (document.querySelector(a.hash).getBoundingClientRect().top < innerHeight * 0.4) current = a;
    });
    links.forEach(a => a === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}
addEventListener('scroll', markSection, { passive: true });
markSection();

// Screenshot viewer
const box = document.getElementById('lightbox');
const shots = [...document.querySelectorAll('.track button')];
let index = 0;
function show(i) {
    index = (i + shots.length) % shots.length;
    const { full, label } = shots[index].dataset;
    const img = box.querySelector('img');
    img.src = full;
    img.alt = label;
    box.querySelector('p').textContent = label;
}
shots.forEach((b, i) => b.addEventListener('click', () => { show(i); box.showModal(); lenis && lenis.stop(); }));
box.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => show(index + Number(b.dataset.step))));
box.querySelector('.close').addEventListener('click', () => box.close());
box.addEventListener('click', e => { if (e.target === box) box.close(); });
box.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
});

box.addEventListener('close', () => lenis && lenis.start());

// Copy email
document.getElementById('copy').addEventListener('click', e => {
    const button = e.currentTarget;
    navigator.clipboard.writeText('brianyoon678@gmail.com')
        .then(() => { button.textContent = 'Copied'; })
        .catch(() => { button.textContent = 'Select the address above to copy'; });
});

// Contact form
const form = document.getElementById('contact-form');
const statusLine = document.getElementById('form-status');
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

document.getElementById('year').textContent = new Date().getFullYear();
