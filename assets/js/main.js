const root = document.documentElement;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const motion = root.classList.contains('motion') && !!window.gsap;
if (!motion) root.classList.remove('motion');
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
let lenis;

// Which step of the BSN story is on screen
const steps = $$('.step'), scenes = $$('.scene');
function setScene(step) {
    steps.forEach(s => s.classList.toggle('on', s === step));
    scenes.forEach(s => s.classList.toggle('on', s.dataset.scene === step.dataset.scene));
}
setScene(steps[0]);
const stepWatch = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setScene(e.target)),
    { rootMargin: matchMedia('(max-width: 860px)').matches ? '-65% 0px -30% 0px' : '-48% 0px -48% 0px' });
steps.forEach(s => stepWatch.observe(s));

// Flowing colour field behind the hero
function shader() {
    const canvas = $('#fx');
    const gl = canvas.getContext('webgl', { antialias: false });
    if (!gl) return;
    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `
        precision mediump float;
        uniform vec2 r, m; uniform float t;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
        float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+7.1;a*=.5;}return v;}
        void main(){
          vec2 uv=gl_FragCoord.xy/r.y, mouse=m*vec2(r.x/r.y,1.);
          float pull=exp(-6.*distance(uv,mouse));
          vec2 q=vec2(fbm(uv*1.6+t*.06), fbm(uv*1.6-t*.05+4.));
          float f=fbm(uv*1.8+2.2*q+pull*.9);
          vec3 c=vec3(.027,.031,.047);
          c=mix(c,vec3(.36,.29,.95),smoothstep(.38,.85,f));
          c=mix(c,vec3(.10,.80,.68),smoothstep(.45,.95,q.x)*f);
          c=mix(c,vec3(1.,.35,.62),smoothstep(.55,.95,q.y)*f*.8);
          c+=pull*vec3(.18,.14,.40);
          float lines=smoothstep(.93,1.,abs(sin(f*38.)));
          gl_FragColor=vec4(c*.72+lines*.07,1.);
        }`));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const [ur, um, ut] = ['r', 'm', 't'].map(k => gl.getUniformLocation(program, k));
    const mouse = [0.7, 0.6], target = [0.7, 0.6];
    addEventListener('pointermove', e => { target[0] = e.clientX / innerWidth; target[1] = 1 - e.clientY / innerHeight; }, { passive: true });
    let visible = true, frame = 0;
    function draw(ms) {
        frame = 0;
        const w = Math.round(canvas.clientWidth * 0.5), h = Math.round(canvas.clientHeight * 0.5);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        mouse[0] += (target[0] - mouse[0]) * 0.05;
        mouse[1] += (target[1] - mouse[1]) * 0.05;
        gl.uniform2f(ur, w, h); gl.uniform2f(um, mouse[0], mouse[1]); gl.uniform1f(ut, ms / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (motion && visible) frame = requestAnimationFrame(draw);
    }
    new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && !frame) frame = requestAnimationFrame(draw);
    }).observe(canvas);
}
shader();

function animate() {
    gsap.registerPlugin(ScrollTrigger, SplitText);

    // Momentum scrolling
    if (window.Lenis) {
        lenis = new Lenis({ anchors: true });
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add(t => lenis.raf(t * 1000));
        gsap.ticker.lagSmoothing(0);
    }

    // Loader, then the hero entrance
    const chars = new SplitText('h1 .line', { type: 'chars', aria: 'none' }).chars;
    const intro = gsap.timeline({ defaults: { ease: 'power4.out' } });
    if (!root.classList.contains('seen')) {
        const n = { v: 0 };
        intro.to(n, { v: 100, duration: 1.1, ease: 'power2.inOut', onUpdate: () => { $('#count').textContent = Math.round(n.v); } })
            .to('#loader', { yPercent: -100, duration: 0.8, ease: 'power4.inOut' })
            .set('#loader', { display: 'none' });
        try { sessionStorage.setItem('seen', '1'); } catch (e) {}
    }
    intro.from(chars, { yPercent: 110, rotate: 8, duration: 1, stagger: 0.05 }, '-=0.3')
        .from('.hero-in > p', { y: 40, autoAlpha: 0, stagger: 0.1, duration: 0.8 }, '-=0.7')
        .from('#polaroid', { y: 200, rotate: -20, autoAlpha: 0, duration: 1.2 }, '-=1')
        .from('.top', { y: -60, autoAlpha: 0, duration: 0.6 }, '-=0.8');

    // Scrambling last word of the tagline
    const word = $('#scramble'), words = ['production', 'the App Store', 'real users', 'production'];
    let w = 0;
    const glyphs = 'abcdefghijklmnopqrstuvwxyz#%&*';
    const swap = () => {
        if (w >= words.length - 1) return;
        const next = words[++w], o = { p: 0 };
        gsap.to(o, { p: 1, duration: 0.8, ease: 'none', onUpdate: () => {
            word.textContent = [...next].map((c, i) => i < o.p * next.length || c === ' ' ? c : glyphs[Math.random() * glyphs.length | 0]).join('');
        }, onComplete: () => gsap.delayedCall(1.8, swap) });
    };
    gsap.delayedCall(4, swap);

    // Hero drifts apart as you leave it
    const out = { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true };
    gsap.to('h1 .line:first-child', { xPercent: -12, ease: 'none', scrollTrigger: out });
    gsap.to('h1 .line:last-child', { xPercent: 12, ease: 'none', scrollTrigger: out });
    gsap.to('#polaroid', { yPercent: -45, rotate: 18, ease: 'none', scrollTrigger: out });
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

    // Section titles rise letter by letter
    $$('.big, .huge').forEach(h => {
        const s = new SplitText(h, { type: 'chars', mask: 'chars' });
        gsap.from(s.chars, { yPercent: 110, duration: 0.9, ease: 'power4.out', stagger: 0.04,
            scrollTrigger: { trigger: h, start: 'top 90%' } });
    });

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

    // Older roles stack on top of each other
    gsap.matchMedia().add('(min-width: 861px) and (min-height: 701px)', () => {
        $$('.past').slice(0, -1).forEach(card => gsap.to(card, { scale: 0.92, filter: 'brightness(0.65)', ease: 'none',
            scrollTrigger: { trigger: card.nextElementSibling, start: 'top 45%', end: 'top 15%', scrub: true } }));
    });

    gsap.fromTo('.school > img', { yPercent: -8, scale: 1.15 }, { yPercent: 8, scale: 1, ease: 'none',
        scrollTrigger: { trigger: '.school', start: 'top bottom', end: 'bottom top', scrub: true } });

    if (fine) {
        const cursor = $('#cursor');
        const x = gsap.quickTo(cursor, 'x', { duration: 0.25, ease: 'power3' });
        const y = gsap.quickTo(cursor, 'y', { duration: 0.25, ease: 'power3' });
        addEventListener('pointermove', e => {
            x(e.clientX); y(e.clientY);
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
