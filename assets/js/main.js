const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const motion = document.documentElement.classList.contains('motion');

// Type the component line by line; each finished line adds its piece to the phone
function writeComponent() {
    const lines = $$('.code li').map(li => {
        const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
        const parts = [];
        while (walker.nextNode()) parts.push({ node: walker.currentNode, text: walker.currentNode.textContent });
        parts.forEach(p => { p.node.textContent = ''; });
        return { li, parts, length: parts.reduce((n, p) => n + p.text.length, 0) };
    });
    let i = 0, typed = 0;
    (function tick() {
        const line = lines[i];
        if (!line) return;
        line.li.classList.add('typing');
        typed += 2;
        let left = typed;
        line.parts.forEach(p => { p.node.textContent = p.text.slice(0, Math.max(0, left)); left -= p.text.length; });
        if (typed < line.length) return setTimeout(tick, 22);
        line.li.classList.remove('typing');
        const show = line.li.dataset.show;
        if (show) $(`[data-el="${show}"]`).classList.add('in');
        i++;
        typed = 0;
        setTimeout(tick, show ? 180 : 60);
    })();
}

function countUp(el) {
    const target = Number(el.dataset.count), start = performance.now();
    (function frame(now) {
        const t = Math.min(1, Math.max(0, (now - start) / 1400));
        el.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
        if (t < 1) requestAnimationFrame(frame);
    })(start);
}

if (motion) {
    writeComponent();

    const seen = new IntersectionObserver(entries => {
        entries.filter(e => e.isIntersecting).forEach((e, i) => {
            e.target.style.transitionDelay = i * 90 + 'ms';
            e.target.classList.add('in');
            e.target.querySelectorAll('[data-count]').forEach(countUp);
            seen.unobserve(e.target);
        });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach(el => seen.observe(el));
}

// The career line fills as you scroll, lighting each stop it reaches
const rail = $('.rail i'), timeline = $('.timeline'), entries = $$('.entry');
const links = $$('nav a');
function onScroll() {
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const reach = atEnd ? innerHeight : innerHeight * 0.65;
    const box = timeline.getBoundingClientRect();
    if (motion) {
        rail.style.transform = `scaleY(${Math.min(1, Math.max(0, (reach - box.top) / box.height))})`;
        entries.forEach(entry => entry.classList.toggle('lit', entry.querySelector('.node').getBoundingClientRect().top < reach));
    }
    let current;
    links.forEach(a => { if ($(a.hash).getBoundingClientRect().top < innerHeight * 0.4) current = a; });
    links.forEach(a => a === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();

// Screenshots: arrows and a full-size viewer
const strip = $('.shots ul');
$$('[data-scroll]').forEach(b => b.addEventListener('click', () =>
    strip.scrollBy({ left: Number(b.dataset.scroll) * strip.clientWidth * 0.8 })));
if (motion) strip.style.scrollBehavior = 'smooth';

const box = $('#lightbox'), shots = $$('.shots li button');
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
