const root = document.documentElement;

// Theme toggle
document.getElementById('theme').addEventListener('click', () => {
    const dark = root.dataset.theme
        ? root.dataset.theme === 'dark'
        : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
});

// Fade each block in once
const reveals = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(el => io.observe(el));
} else {
    reveals.forEach(el => el.classList.add('in'));
}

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
const shots = [...document.querySelectorAll('.gallery button')];
let index = 0;
function show(i) {
    index = (i + shots.length) % shots.length;
    const { full, label } = shots[index].dataset;
    const img = box.querySelector('img');
    img.src = full;
    img.alt = label;
    box.querySelector('p').textContent = label;
}
shots.forEach((b, i) => b.addEventListener('click', () => { show(i); box.showModal(); }));
box.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => show(index + Number(b.dataset.step))));
box.querySelector('.close').addEventListener('click', () => box.close());
box.addEventListener('click', e => { if (e.target === box) box.close(); });
box.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
});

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
