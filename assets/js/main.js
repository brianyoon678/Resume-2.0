const root = document.documentElement;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const motion = root.classList.contains('motion') && !!window.gsap;
if (!motion) root.classList.remove('motion');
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
    });
}
setScene(steps[0]);
const stepWatch = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setScene(e.target)),
    { rootMargin: matchMedia('(max-width: 860px)').matches ? '-72% 0px -22% 0px' : '-48% 0px -48% 0px' });
steps.forEach(s => stepWatch.observe(s));

function animate() {
    gsap.registerPlugin(ScrollTrigger, SplitText);

    // Momentum scrolling
    if (window.Lenis) {
        lenis = new Lenis({ anchors: true });
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add(t => lenis.raf(t * 1000));
        gsap.ticker.lagSmoothing(0);
    }

    // Hero entrance, then the editor types itself once
    gsap.timeline({ defaults: { ease: 'power3.out' } })
        .from('.hero-in > *', { y: 24, autoAlpha: 0, stagger: 0.08, duration: 0.6 })
        .from('#editor', { y: 40, autoAlpha: 0, duration: 0.8 }, '<0.1')
        .add(() => typeCode($('#editor .code'), 16), '<0.3');

    gsap.to('#progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

    // Statement lights up word by word
    const statement = new SplitText('#statement', { type: 'words' });
    gsap.fromTo(statement.words, { opacity: 0.12 }, { opacity: 1, stagger: 0.1, ease: 'none',
        scrollTrigger: { trigger: '#statement', start: 'top 80%', end: 'bottom 45%', scrub: true } });

    // Section titles ease up into place
    $$('.big, .huge').forEach(h => gsap.from(h, { y: 40, autoAlpha: 0, duration: 0.7, ease: 'power3.out',
        scrollTrigger: { trigger: h, start: 'top 90%' } }));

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
