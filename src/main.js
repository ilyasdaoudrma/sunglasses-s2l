import './style.css';
import Lenis from 'lenis';
import { animate, scroll, stagger } from 'motion';
import { initHero3D } from './hero3d.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const noMotion = reduce;   // alias — heavy effects (parallax, magnetic, cursor) check this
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
/*  Cinematic intro — scroll zooms into one lens of the (real) glasses, */
/*  then the lifestyle scene grows out of the eye and copy reveals.     */
/*  Everything is mapped from scroll progress, so it fully reverses.    */
/* ------------------------------------------------------------------ */
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const map = (v, a, b) => clamp01((v - a) / (b - a));   // remap [a,b] → [0,1]

// camera dives into the right lens, so the lens ends up centred on screen →
// the portal grows from screen centre
const FOCAL_X = 50, FOCAL_Y = 48;

const intro    = document.querySelector('.intro');
const mount    = document.getElementById('hero3d');
const portal   = document.getElementById('introPortal');
const copy     = document.getElementById('introCopy');
const reveal   = document.getElementById('introReveal');
const cue      = document.getElementById('scrollCue');

const hero3d = mount && initHero3D({ mount, src: '/s2l-assets/hero-glasses.png', reduce });
window.__hero3d = hero3d;

if (intro && hero3d) {
  portal.style.clipPath = `circle(0% at ${FOCAL_X}% ${FOCAL_Y}%)`;

  if (reduce) {
    // static, accessible fallback — no scroll choreography
    intro.style.height = '100vh';
  } else {
    const drive = (p) => {
      // DIVE: real 3D camera flies into the right lens of the textured mesh
      hero3d.setDive(p);
      mount.style.opacity = String(1 - map(p, 0.82, 0.96));

      // opening title lifts and fades as we push past it
      const out = map(p, 0, 0.26);
      copy.style.opacity = String(1 - out);
      copy.style.transform = `translateY(${-out * 70}px) scale(${1 + out * 0.4})`;

      // scroll cue fades immediately
      cue.style.opacity = String(1 - map(p, 0.02, 0.1));

      // the lens "opens": lifestyle scene grows from the eye
      const portalT = map(p, 0.4, 1);
      portal.style.opacity = String(map(p, 0.4, 0.54));
      portal.style.clipPath = `circle(${portalT * 175}% at ${FOCAL_X}% ${FOCAL_Y}%)`;

      // copy reveals inside the scene
      const rt = map(p, 0.8, 1);
      reveal.style.opacity = String(rt);
      reveal.style.transform = `translate(-50%, calc(-44% + ${(1 - rt) * 46}px))`;
      reveal.classList.toggle('live', rt > 0.9);
    };
    drive(0);
    scroll(drive, { target: intro, offset: ['start start', 'end end'] });
  }
}

/* ------------------------------------------------------------------ */
/*  Collection coverflow — pinned scroll cycles through the products    */
/* ------------------------------------------------------------------ */
const PRODUCTS = [
  { name: 'The Noir',  short: 'NOIR',  spec: 'Matte black · square silhouette', price: '$129', was: '$159', bg: '#16130f',
    desc: 'A timeless square frame cut from matte black Italian acetate — sharp, versatile and made to be worn every day.' },
  { name: 'The Amber', short: 'AMBER', spec: 'Tortoiseshell · gold hinges', price: '$139', was: '$169', bg: '#2a1a11',
    desc: 'Warm tortoiseshell acetate with gold hinges and a softened round shape — a relaxed, classic look that flatters most faces.' },
  { name: 'The Aurum', short: 'AURUM', spec: 'Gold metal · gradient lens', price: '$149', was: '$189', bg: '#241d0d',
    desc: 'A lightweight gold-metal aviator with a sunset gradient lens — a statement pair for golden-hour moments.' },
];

const collSection = document.querySelector('.coll');
const figs = [...document.querySelectorAll('.coll-fig')];
if (collSection && figs.length) {
  const stage   = document.getElementById('collStage');
  const ghost   = document.getElementById('collGhost');
  const info    = document.getElementById('collInfo');
  const elName  = document.getElementById('collName');
  const elSpec  = document.getElementById('collSpec');
  const elDesc  = document.getElementById('collDesc');
  const elPrice = document.getElementById('collPrice');
  const elCount = document.getElementById('collCount');
  const N = PRODUCTS.length;
  let active = -1;

  const render = (i, withAnim) => {
    if (i === active) return;
    active = i;
    const left = (i + N - 1) % N, right = (i + 1) % N;
    figs.forEach((f) => f.classList.remove('is-center', 'is-left', 'is-right'));
    figs[i].classList.add('is-center');
    figs[left].classList.add('is-left');
    figs[right].classList.add('is-right');

    const p = PRODUCTS[i];
    stage.style.backgroundColor = p.bg;
    elCount.textContent = String(i + 1).padStart(2, '0');
    ghost.textContent = p.short;
    elName.textContent = p.name;
    elSpec.textContent = p.spec;
    elDesc.textContent = p.desc;
    elPrice.innerHTML = `${p.price} <small>${p.was}</small>`;

    if (withAnim && !reduce) {
      animate(ghost, { opacity: [0, 1], scale: [1.05, 1] }, { duration: 0.6, ease: EASE });
      animate(info, { opacity: [0, 1], y: [16, 0] }, { duration: 0.5, ease: EASE });
    }
  };
  render(0, false);

  if (!reduce) {
    // pinned scroll position → active product
    scroll((p) => {
      render(Math.min(N - 1, Math.max(0, Math.floor(p * N))), true);
    }, { target: collSection, offset: ['start start', 'end end'] });

    // arrows / keyboard jump the scroll to a product's band
    const gotoIndex = (i) => {
      i = (i + N) % N;
      const span = collSection.offsetHeight - innerHeight;
      const y = collSection.offsetTop + ((i + 0.5) / N) * span;
      if (lenis) lenis.scrollTo(y); else window.scrollTo({ top: y, behavior: 'smooth' });
    };
    document.getElementById('collNext').addEventListener('click', () => gotoIndex(active + 1));
    document.getElementById('collPrev').addEventListener('click', () => gotoIndex(active - 1));
    addEventListener('keydown', (e) => {
      const r = collSection.getBoundingClientRect();
      if (r.top > innerHeight * 0.5 || r.bottom < innerHeight * 0.5) return;   // only when centred
      if (e.key === 'ArrowRight') gotoIndex(active + 1);
      if (e.key === 'ArrowLeft') gotoIndex(active - 1);
    });
  }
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

const burger = document.getElementById('burger');
const mm = document.getElementById('mobileMenu');
burger.addEventListener('click', () => mm.classList.toggle('show'));
mm.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => mm.classList.remove('show')));
