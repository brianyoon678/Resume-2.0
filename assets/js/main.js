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
                if (done && !line.el.classList.contains('in')) spark(line.li, line.el);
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
    let current = 0, timer, visible = false, held = false, reading = false, run = 0;

    const open = i => {
        const previous = current;
        current = (i + tabs.length) % tabs.length;
        tabs.forEach((tab, n) => {
            tab.setAttribute('aria-selected', n === current);
            tab.tabIndex = n === current ? 0 : -1;
            panels[n].classList.toggle('on', n === current);
        });
        if (previous !== current) section.dispatchEvent(new CustomEvent('turned', { detail: { from: previous, to: current } }));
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
        // a book read on a phone never turns itself
        const auto = motion && visible && !held && !reading && !(section.id === 'education' && matchMedia('(max-width: 999px)').matches);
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
    // nothing changes under the pointer while it is being looked at
    const stage = section.querySelector('.panels');
    stage.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { reading = true; schedule(); } });
    stage.addEventListener('pointerleave', () => { if (reading) { reading = false; schedule(); } });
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

// Mark the section being read, and colour the top bar for it
const links = $$('nav a');
let heading; // where a header link is taking us, so the bar doesn't flash through every colour on the way
function onScroll() {
    const under = heading || $$('main > section').filter(s => s.getBoundingClientRect().top < 64 + innerHeight * 0.2).pop();
    $('.top').dataset.at = under ? under.id : 'hero';
    $('.top').style.setProperty('--read', Math.min(1, scrollY / (document.documentElement.scrollHeight - innerHeight)).toFixed(3));
    let current;
    links.forEach(a => { if ($(a.hash).getBoundingClientRect().top < innerHeight * 0.4) current = a; });
    if (heading) current = links.find(a => a.hash === '#' + heading.id);
    if (under && under.id === 'earlier') current = links.find(a => a.hash === '#experience');
    links.forEach(a => a === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}
let arrival;
const release = () => { if (heading) { heading = null; onScroll(); } };
$$('.top a[href^="#"]').forEach(a => a.addEventListener('click', () => {
    heading = $(a.hash);
    if (!heading?.matches('main > section')) heading = null;
    clearTimeout(arrival);
    arrival = setTimeout(release, 250); // if nothing scrolls
    onScroll();
}));
addEventListener('scroll', () => {
    if (heading) { clearTimeout(arrival); arrival = setTimeout(release, 150); }
    onScroll();
}, { passive: true });
['wheel', 'touchstart'].forEach(name => addEventListener(name, release, { passive: true }));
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

// Keep the Tower in frame whatever shape the picture is
const scenery = $('.scenery');
new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect, shape = width / height;
    const span = Math.round(216 * shape);
    scenery.setAttribute('viewBox', shape < 1.45 ? `${Math.max(0, Math.min(520 - span, 192 - span / 2))} 0 ${Math.min(520, span)} 216` : '0 0 520 216');
}).observe(scenery);

// The periodic table: hover, tap or focus an element to see where it was used
(function () {
    const toolbox = $('.toolbox'), table = toolbox.querySelector('.table'), items = [...toolbox.querySelectorAll('.elements li')];
    const card = toolbox.querySelector('.specimen'), formula = toolbox.querySelector('.formula');
    let shown, taken = false, timer, molecule;

    // Bonds: curves from one element to everything built alongside it, with electrons running along them
    const SVG = 'http://www.w3.org/2000/svg', hues = { bsn: '#d11f36', sp: '#5f8f00', rad: '#7c4dff', hrm: '#a9772f', side: '#0f8a8a' };
    const bonds = table.appendChild(document.createElementNS(SVG, 'svg'));
    bonds.setAttribute('class', 'bonds');
    bonds.setAttribute('aria-hidden', 'true');
    const wide = matchMedia('(min-width: 1000px)');
    const shape = (name, attrs, parent) => {
        const node = parent.appendChild(document.createElementNS(SVG, name));
        for (const key in attrs) node.setAttribute(key, attrs[key]);
        return node;
    };
    const centre = li => {
        const b = li.querySelector('button');
        return [b.offsetLeft + b.offsetWidth / 2, b.offsetTop + b.offsetHeight / 2];
    };
    const draw = () => {
        bonds.replaceChildren();
        items.forEach(li => li.classList.remove('bonded'));
        if (!molecule || !wide.matches || !table.classList.contains('in')) return;
        molecule.forEach(([from, to, place], i) => {
            const [x1, y1] = centre(from), [x2, y2] = centre(to);
            const bend = (i % 2 ? 1 : -1) * .18;
            const d = `M${x1} ${y1}Q${(x1 + x2) / 2 - (y2 - y1) * bend} ${(y1 + y2) / 2 + (x2 - x1) * bend} ${x2} ${y2}`;
            shape('path', { d, pathLength: 1, stroke: hues[place], style: `--i:${i}` }, bonds);
            if (motion) {
                const electron = shape('circle', { r: 4, fill: hues[place] }, bonds);
                shape('animateMotion', { path: d, dur: `${1.4 + (i % 5) * .25}s`, repeatCount: 'indefinite' }, electron);
            }
            from.classList.add('bonded');
            to.classList.add('bonded');
        });
    };
    const bondsOf = item => {
        const places = item.dataset.used.split(' ');
        return items.filter(li => li !== item).map(li => {
            const shared = li.dataset.used.split(' ').find(p => places.includes(p));
            return shared && [item, li, shared];
        }).filter(Boolean);
    };
    new ResizeObserver(draw).observe(table);
    // Elements that belong together hop one after another
    const wave = lit => {
        if (motion) lit.forEach((li, i) => li.querySelector('button').animate(
            [{ translate: '0 0', scale: 1 }, { translate: '0 -22px', scale: 1.16 }, { translate: '0 0', scale: 1 }],
            { duration: 520, delay: i * 85, easing: 'cubic-bezier(.3,.7,.4,1.4)' }));
    };
    const inspect = item => {
        if (item === shown) return;
        shown = item;
        items.forEach(li => li.classList.toggle('on', li === item));
        card.className = 'specimen ' + item.dataset.group;
        const orbits = item.dataset.used.split(' ');
        card.querySelectorAll('.atom i').forEach((ring, n) => {
            ring.hidden = n >= orbits.length;
            ring.style.setProperty('--e', hues[orbits[n]] || '#999');
        });
        molecule = bondsOf(item);
        draw();
        card.querySelector('.symbol').textContent = item.querySelector('b').textContent;
        card.querySelector('h3').textContent = item.querySelector('span').textContent;
        const list = card.querySelector('ul'), uses = item.querySelector('template').content.cloneNode(true);
        if (uses.children.length) list.replaceChildren(uses);
        else list.innerHTML = '<li class="none">Part of my toolkit.</li>';
        void card.offsetWidth; // replay the entrance
        card.classList.add('swap');
    };
    const take = item => { taken = true; clearInterval(timer); card.querySelector('.result')?.remove(); inspect(item); };
    items.forEach(item => {
        const button = item.querySelector('button');
        button.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !e.buttons) take(item); });
        button.addEventListener('focus', () => take(item));
        button.addEventListener('click', () => take(item));
    });

    const buttons = [...toolbox.querySelectorAll('.legend button')];
    buttons.forEach(button => button.addEventListener('click', () => {
        const on = button.getAttribute('aria-pressed') !== 'true';
        buttons.forEach(b => b.setAttribute('aria-pressed', on && b === button));
        const { group, place } = button.dataset;
        const match = li => !on || (group ? li.dataset.group === group : li.dataset.used.split(' ').includes(place));
        items.forEach(li => li.classList.toggle('dim', !match(li)));
        const lit = items.filter(match);
        formula.textContent = on && place ? `${button.textContent} = ${lit.map(li => li.querySelector('b').textContent).join(' · ')}` : '';
        if (on) {
            take(lit[0]);
            wave(lit);
            if (place) { molecule = lit.slice(1).map((li, i) => [lit[i], li, place]); draw(); }
            else { molecule = null; draw(); }
        } else { molecule = shown && bondsOf(shown); draw(); }
    }));

    inspect(items[5]);

    // Hovering a compound previews its molecule
    buttons.filter(b => b.dataset.place).forEach(button => {
        button.addEventListener('pointerenter', e => {
            if (e.pointerType !== 'mouse') return;
            const lit = items.filter(li => li.dataset.used.split(' ').includes(button.dataset.place));
            molecule = lit.slice(1).map((li, i) => [lit[i], li, button.dataset.place]);
            draw();
            wave(lit);
        });
        button.addEventListener('pointerleave', () => {
            if (button.getAttribute('aria-pressed') === 'true') return;
            molecule = shown && bondsOf(shown);
            draw();
        });
    });

    // Drag one element onto another to react them: what have the two built together?
    if (motion && matchMedia('(pointer: fine)').matches) {
        const names = { bsn: 'BSN Pocket', sp: 'Sportship', rad: 'Radiosity Labs', hrm: 'Harry Ransom', side: 'Side projects' };
        const symbol = li => li.querySelector('b').textContent;
        let drag;
        const tileAt = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('.elements li');
        items.forEach(item => item.querySelector('button').addEventListener('pointerdown', e => {
            if (e.pointerType !== 'mouse' || e.button || !wide.matches) return;
            drag = { item, x: e.clientX, y: e.clientY };
        }));
        addEventListener('pointermove', e => {
            if (!drag) return;
            if (!drag.ghost) {
                if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
                take(drag.item);
                drag.ghost = drag.item.querySelector('button').cloneNode(true);
                drag.ghost.className = 'ghost';
                drag.ghost.style.setProperty('--hue', getComputedStyle(drag.item).getPropertyValue('--hue'));
                document.body.appendChild(drag.ghost);
            }
            drag.ghost.style.translate = `${e.clientX}px ${e.clientY}px`;
            const over = tileAt(e);
            items.forEach(li => li.classList.toggle('target', li === over && li !== drag.item));
        });
        const drop = e => {
            if (!drag) return;
            const { item, ghost } = drag, other = e.type === 'pointerup' && tileAt(e);
            drag = null;
            items.forEach(li => li.classList.remove('target'));
            ghost?.remove();
            if (!ghost || !other || other === item) return;
            const shared = item.dataset.used.split(' ').filter(p => other.dataset.used.split(' ').includes(p));
            formula.textContent = `${symbol(item)} + ${symbol(other)} → ${shared.length ? shared.map(p => names[p]).join(' · ') : 'no reaction yet'}`;
            molecule = shared.map(p => [item, other, p]);
            draw();
            // say what came out, large, where the eye already is
            card.querySelector('.result')?.remove();
            const result = document.createElement('div');
            result.className = shared.length ? 'result' : 'result none';
            result.setAttribute('aria-hidden', 'true');
            for (const [tag, text] of [
                ['p', `${symbol(item)} + ${symbol(other)}`],
                ['strong', shared.length ? shared.map(p => names[p]).join(' · ') : 'No reaction yet'],
                ['small', `${item.querySelector('span').textContent} and ${other.querySelector('span').textContent}${shared.length ? ' went into it together.' : ' have not met in a project.'}`]
            ]) result.appendChild(document.createElement(tag)).textContent = text;
            card.appendChild(result);
            if (shared.length) wave([item, other]);
            else [item, other].forEach(li => li.querySelector('button').animate(
                [{ translate: '0 0' }, { translate: '-7px 0' }, { translate: '7px 0' }, { translate: '0 0' }], 320));
        };
        addEventListener('pointerup', drop);
        addEventListener('pointercancel', drop);
    }
    // the whole table leans towards the pointer
    if (motion && matchMedia('(pointer: fine)').matches) {
        toolbox.addEventListener('pointermove', e => {
            const box = toolbox.getBoundingClientRect();
            table.style.setProperty('--ry', `${((e.clientX - box.left) / box.width - .5) * 7}deg`);
            table.style.setProperty('--rx', `${(.5 - (e.clientY - box.top) / box.height) * 6}deg`);
        });
        toolbox.addEventListener('pointerleave', () => { table.style.removeProperty('--rx'); table.style.removeProperty('--ry'); });
    }
    once(table, 0.3, () => {
        if (!motion) return;
        setTimeout(() => { table.classList.add('settled'); draw(); if (!taken) wave(items.filter(li => li.dataset.used.split(' ').includes('bsn'))); }, 1600);
        // Until someone takes over, walk through a few elements to show what the card does
        const tour = [5, 8, 12, 15, 2, 10];
        let i = 0;
        timer = setInterval(() => { if (!taken) inspect(items[tour[++i % tour.length]]); }, 2600);
    });
})();

// BSN Pocket: light travels from a finished line of code to the thing it builds
function spark(line, target) {
    if (!motion || !line.closest('.bsn') || innerWidth < 1000 || document.querySelector('.xplode')) return;
    const from = line.getBoundingClientRect(), to = target.getBoundingClientRect();
    if (from.bottom < 0 || from.top > innerHeight || !to.width) return;
    const x0 = from.left + Math.min(from.width * 0.7, 260), y0 = from.top + from.height / 2;
    const x1 = to.left + to.width / 2, y1 = to.top + to.height / 2;
    const at = (x, y, s) => `translate(${x}px,${y}px) scale(${s})`;
    const dot = document.body.appendChild(Object.assign(document.createElement('i'), { className: 'spark' }));
    // two fainter dots trail behind the bright one
    [1, 2].forEach(n => {
        const tail = document.body.appendChild(Object.assign(document.createElement('i'), { className: 'spark' }));
        tail.animate([{ transform: at(x0, y0, 0.3), opacity: 0.6 / n }, { transform: at((x0 + x1) / 2, Math.min(y0, y1) - 70, 0.9 / n), opacity: 0.6 / n }, { transform: at(x1, y1, 0.3), opacity: 0 }],
            { duration: 520, delay: n * 55, easing: 'cubic-bezier(.45,0,.35,1)', fill: 'backwards' }).onfinish = () => tail.remove();
    });
    dot.animate([{ transform: at(x0, y0, 0.4) }, { transform: at((x0 + x1) / 2, Math.min(y0, y1) - 70, 1.3) }, { transform: at(x1, y1, 0.7) }],
        { duration: 520, easing: 'cubic-bezier(.45,0,.35,1)' }).onfinish = () => {
        dot.remove();
        target.animate([{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], { duration: 420, easing: 'ease-out' });
        const ring = document.body.appendChild(Object.assign(document.createElement('i'), { className: 'ring' }));
        ring.style.left = x1 + 'px';
        ring.style.top = y1 + 'px';
        ring.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(7)', opacity: 0 }], { duration: 500, easing: 'ease-out' })
            .onfinish = () => ring.remove();
    };
}

function wipe(section) {
    const stripe = section.querySelector('.wipe');
    if (!motion || !stripe || !section.classList.contains('arrived')) return;
    stripe.classList.remove('go');
    void stripe.offsetWidth;
    stripe.classList.add('go');
}

if (motion) {
    const bsn = $('.bsn');
    once(bsn.querySelector('.intro'), 0.35, () => { bsn.classList.add('arrived'); wipe(bsn); });
    bsn.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        bsn.style.setProperty('--tilt-y', ((e.clientX / innerWidth - 0.65) * 26).toFixed(1) + 'deg');
        bsn.style.setProperty('--tilt-x', ((0.5 - e.clientY / innerHeight) * 10).toFixed(1) + 'deg');
    });
}

// Scrolling settles: once it stops with the next section well into view, glide the rest of the way
if (motion) {
    const stops = [$('.land'), ...$$('section[id]')].filter((s, i, all) => all.indexOf(s) === i);
    let timer, last = scrollY, down = true, touching = false, gliding = 0;
    const stop = () => { cancelAnimationFrame(gliding); gliding = 0; };
    const glideTo = goal => {
        const from = scrollY, way = goal - from, start = performance.now();
        const length = Math.min(900, 420 + Math.abs(way) * 0.6);
        stop();
        gliding = requestAnimationFrame(function step(now) {
            const t = clamp((now - start) / length);
            const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            scrollTo({ top: from + way * eased, behavior: 'instant' });
            gliding = t < 1 ? requestAnimationFrame(step) : 0;
        });
    };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(name => addEventListener(name, stop, { passive: true }));
    const settle = () => {
        if (touching || innerWidth < 1000 || $('#lightbox').open || document.activeElement.matches('input, textarea')) return;
        const head = 64, screen = innerHeight - head;
        // The section whose top edge is inside the screen is the one arriving (going down) or leaving (going up)
        const i = stops.findIndex(s => { const top = s.getBoundingClientRect().top - head; return top > 2 && top < screen - 2; });
        if (i < 1) return;
        const top = stops[i].getBoundingClientRect().top - head;
        let target;
        if (down && top < screen * 0.72) target = stops[i];
        else if (!down && top > screen * 0.28) target = stops[i - 1];
        if (target) glideTo(Math.max(0, target.getBoundingClientRect().top + scrollY - head));
    };
    addEventListener('scroll', () => {
        if (scrollY !== last) down = scrollY > last;
        last = scrollY;
        clearTimeout(timer);
        if (!gliding) timer = setTimeout(settle, 170);
    }, { passive: true });
    // Never fight a finger that is still on the screen
    addEventListener('touchstart', () => { touching = true; clearTimeout(timer); }, { passive: true });
    addEventListener('touchend', () => { touching = false; timer = setTimeout(settle, 170); }, { passive: true });
}

if (motion) {
    once(carousel, 0.45, () => {
        carousel.classList.add('dealt');
        setTimeout(() => carousel.classList.add('settled'), 1600);
    });
}

/* sections out of sight stop animating, so the one being read gets the whole frame */
(() => {
    const watch = new IntersectionObserver(hits => hits.forEach(h => h.target.classList.toggle('offstage', !h.isIntersecting)), { rootMargin: '80px 0px' });
    document.querySelectorAll('section').forEach(s => watch.observe(s));
})();
