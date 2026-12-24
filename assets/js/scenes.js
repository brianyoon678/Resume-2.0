// Runs the large scenes. Everything here is skipped for reduced motion.
if (motion) {
    // Loop a scene only while it is on screen
    const playing = new IntersectionObserver(entries => entries.forEach(e =>
        e.target.classList.toggle('play', e.isIntersecting)), { threshold: 0.2 });
    $$('.scene').forEach(el => playing.observe(el));

    // Headlines rise word by word
    const rise = new IntersectionObserver(entries => entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('words-in'); rise.unobserve(e.target); }
    }), { threshold: 0.6 });
    $$('h1, h2, .feature h3').forEach(h => {
        const words = h.textContent.trim().split(/\s+/);
        h.setAttribute('aria-label', words.join(' '));
        h.textContent = '';
        words.forEach((word, i) => {
            const span = document.createElement('span');
            span.className = 'word';
            span.setAttribute('aria-hidden', 'true');
            span.textContent = word;
            span.style.transitionDelay = i * 70 + 'ms';
            h.append(span, ' ');
        });
        rise.observe(h);
    });

    // The screenshot fan opens with the scroll
    const fans = $$('[data-scrub]');
    const scrub = () => fans.forEach(el => {
        const p = (innerHeight - el.getBoundingClientRect().top) / (innerHeight * 0.8);
        el.style.setProperty('--p', Math.min(1, Math.max(0, p)).toFixed(3));
    });
    addEventListener('scroll', scrub, { passive: true });
    addEventListener('resize', scrub);
    scrub();

    // Once the last line has put its button on the phone, the build "finishes"
    const studio = $('#studio'), button = $('[data-el="cta"]');
    new MutationObserver((_, watcher) => {
        if (button.classList.contains('in')) { studio.classList.add('built'); watcher.disconnect(); }
    }).observe(button, { attributes: true, attributeFilter: ['class'] });

    // The phone turns to follow the pointer
    const phone = $('.phone');
    $('#hero').addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        phone.style.setProperty('--ry', ((e.clientX / innerWidth - 0.6) * 28).toFixed(1) + 'deg');
        phone.style.setProperty('--rx', ((0.5 - e.clientY / innerHeight) * 18).toFixed(1) + 'deg');
    });
}
