import './style.css';
import Lenis from 'lenis';
import { animate, scroll, stagger } from 'motion';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const EASE = [0.16, 1, 0.3, 1];          // expo-out, the "luxury" curve
const EASE_IO = [0.65, 0, 0.35, 1];

/* ------------------------------------------------------------------ */
/*  Smooth scroll (Lenis)                                              */
/* ------------------------------------------------------------------ */
let lenis = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1, smoothWheel: true });
  const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  window.__lenis = lenis;   // debug handle
}
// anchor links route through Lenis (or native fallback)
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length > 1) {
      const target = document.querySelector(id);
      if (target) {
        e.preventDefault();
        if (lenis) lenis.scrollTo(target, { offset: -10 });
        else target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  });
});

/* ------------------------------------------------------------------ */
/*  Split headings into masked words                                   */
/* ------------------------------------------------------------------ */
function makeWord(text, gold) {
  const outer = document.createElement('span');
  outer.className = 'word';
  const inner = document.createElement('span');
  inner.className = 'word-i' + (gold ? ' gold' : '');
  inner.textContent = text;
  outer.appendChild(inner);
  return outer;
}
function splitWords(root) {
  const nodes = [...root.childNodes];
  root.innerHTML = '';
  nodes.forEach((node) => {
    if (node.nodeType === 3) {                                   // text node
      node.textContent.split(/(\s+)/).forEach((tok) => {
        if (tok.trim() === '') root.appendChild(document.createTextNode(tok));
        else root.appendChild(makeWord(tok, false));
      });
    } else if (node.nodeType === 1) {                            // element
      if (node.tagName === 'BR') { root.appendChild(document.createElement('br')); return; }
      const gold = node.tagName === 'EM';
      node.textContent.split(/(\s+)/).forEach((tok) => {
        if (tok.trim() === '') root.appendChild(document.createTextNode(tok));
        else root.appendChild(makeWord(tok, gold));
      });
    }
  });
}
document.querySelectorAll('.split').forEach(splitWords);

/* ------------------------------------------------------------------ */
/*  Scroll-triggered animations                                        */
/* ------------------------------------------------------------------ */
function trigger(el) {
  if (el.dataset.revealed) return;
  el.dataset.revealed = '1';

  if (el.classList.contains('split')) {                          // masked word reveal
    const inners = el.querySelectorAll('.word-i');
    animate(inners, { y: ['110%', '0%'] }, { duration: 1, delay: stagger(0.055), ease: EASE });

  } else if (el.classList.contains('unmask')) {                  // image clip reveal + scale
    el.classList.add('shown');   // persists the revealed clip-path (Motion doesn't commit clip-path)
    const img = el.querySelector('img');
    if (img) animate(img,
      { clipPath: ['inset(100% 0 0 0)', 'inset(0% 0 0 0)'], scale: [1.35, 1] },
      { duration: 1.2, ease: EASE });

  } else if (el.hasAttribute('data-count')) {                    // animated counter
    const to = parseFloat(el.dataset.count);
    const dec = (String(el.dataset.count).split('.')[1] || '').length;
    const suf = el.dataset.suffix || '';
    animate(0, to, { duration: 1.8, ease: EASE, onUpdate: (v) => { el.textContent = v.toFixed(dec) + suf; } });

  } else {                                                       // fade / slide-up reveal
    animate(el, { opacity: [0, 1], y: [38, 0] }, { duration: 1, ease: EASE });
  }
}

if (reduce) {
  document.querySelectorAll('[data-count]').forEach((el) => {
    el.textContent = el.dataset.count + (el.dataset.suffix || '');
  });
} else {
  // One reliable IntersectionObserver drives every trigger (fires on initial-in-view, jumps & deep links)
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { trigger(e.target); io.unobserve(e.target); } });
  }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.split, .reveal, .unmask, [data-count]').forEach((el) => io.observe(el));
}

/* ------------------------------------------------------------------ */
/*  Parallax (scroll-linked)                                           */
/* ------------------------------------------------------------------ */
if (!reduce) {
  const hero = document.querySelector('.hero-bg');
  if (hero) scroll(animate(hero, { y: [0, 160] }, { ease: 'linear' }),
    { target: document.querySelector('.hero'), offset: ['start start', 'end start'] });

  const banner = document.querySelector('.feature-banner [data-parallax="banner"]');
  if (banner) scroll(animate(banner, { y: [-70, 70] }, { ease: 'linear' }),
    { target: document.querySelector('.feature-banner'), offset: ['start end', 'end start'] });

  const craft = document.querySelector('#craft .split-img img');
  if (craft) scroll(animate(craft, { y: [-30, 30] }, { ease: 'linear' }),
    { target: document.querySelector('#craft'), offset: ['start end', 'end start'] });
}

/* ------------------------------------------------------------------ */
/*  Scroll progress bar + sticky nav state                             */
/* ------------------------------------------------------------------ */
const progress = document.getElementById('progress');
const header = document.getElementById('header');
scroll((p, info) => {
  progress.style.width = (p * 100) + '%';
  const y = info && info.y ? info.y.current : window.scrollY;
  header.classList.toggle('scrolled', y > 40);
});

/* ------------------------------------------------------------------ */
/*  Magnetic elements                                                  */
/* ------------------------------------------------------------------ */
if (fine && !reduce) {
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const strength = parseFloat(el.dataset.magnetic) || 0.3;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) * strength;
      const y = (e.clientY - (r.top + r.height / 2)) * strength;
      animate(el, { x, y }, { duration: 0.5, ease: EASE });
    });
    el.addEventListener('pointerleave', () => {
      animate(el, { x: 0, y: 0 }, { type: 'spring', stiffness: 160, damping: 14 });
    });
  });
}

/* ------------------------------------------------------------------ */
/*  Custom cursor                                                      */
/* ------------------------------------------------------------------ */
if (fine && !reduce) {
  document.body.classList.add('has-cursor');
  const dot = document.querySelector('.cursor-dot');
  const ring = document.querySelector('.cursor-ring');
  const label = document.createElement('span');
  label.className = 'c-label';
  ring.appendChild(label);

  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
  addEventListener('pointermove', (e) => {
    mx = e.clientX; my = e.clientY;
    dot.style.transform = `translate(${mx}px, ${my}px)`;
  });
  const loop = () => {
    rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
    ring.style.transform = `translate(${rx}px, ${ry}px)`;
    requestAnimationFrame(loop);
  };
  loop();

  document.querySelectorAll('a, button, [data-cursor]').forEach((el) => {
    el.addEventListener('pointerenter', () => {
      const txt = el.getAttribute('data-cursor');
      if (txt) { label.textContent = txt; ring.classList.add('labeled'); }
      else ring.classList.add('hover');
    });
    el.addEventListener('pointerleave', () => ring.classList.remove('hover', 'labeled'));
  });
}

/* ------------------------------------------------------------------ */
/*  Interactions: FAQ, cart, mobile menu                               */
/* ------------------------------------------------------------------ */
document.querySelectorAll('.faq button').forEach((btn) => {
  btn.addEventListener('click', () => {
    const item = btn.parentElement, a = item.querySelector('.a');
    const open = item.classList.contains('open');
    document.querySelectorAll('.faq.open').forEach((o) => {
      o.classList.remove('open'); o.querySelector('.a').style.maxHeight = null;
    });
    if (!open) { item.classList.add('open'); a.style.maxHeight = a.scrollHeight + 'px'; }
  });
});

let count = 0;
const cc = document.getElementById('cartCount');
document.querySelectorAll('.add').forEach((b) => {
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    count++; cc.textContent = count;
    const orig = b.textContent;
    b.textContent = 'Added ✓'; b.classList.add('added');
    setTimeout(() => { b.textContent = orig; b.classList.remove('added'); }, 1400);
    if (!reduce) animate('#cartBtn', { scale: [1, 1.14, 1] }, { duration: 0.4, ease: EASE });
  });
});

const burger = document.getElementById('burger');
const mm = document.getElementById('mobileMenu');
burger.addEventListener('click', () => mm.classList.toggle('show'));
mm.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => mm.classList.remove('show')));
