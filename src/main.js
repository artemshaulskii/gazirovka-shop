import '@fontsource-variable/inter';
import '@fontsource-variable/unbounded';
import './style.css';
import 'lenis/dist/lenis.css';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { FLAVORS, PACKS } from './flavors.js';
import { createScene } from './scene.js';
import { makeLabelTextures } from './labelTexture.js';
import { createCan } from './can.js';
import { createBubbles } from './particles.js';
import { createIngredients } from './ingredients.js';
import { createScrollTimeline, KEYS } from './scrollTimeline.js';

gsap.registerPlugin(ScrollTrigger);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
// экранирование значений из конфига перед вставкой в innerHTML
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

/* ------------------------------------------------------------------ */
/* DOM из конфига                                                       */
/* ------------------------------------------------------------------ */
function buildFlavorPanels() {
  $('#flavorPanels').innerHTML = FLAVORS.map(
    (f, i) => `
    <article class="flavor-panel panel" data-index="${i}">
      <h3>${esc(f.name)}</h3>
      <p class="flavor-panel__tag">${esc(f.tagline)}</p>
      <p class="lead">${esc(f.desc)}</p>
      <ul class="notes">${f.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
      <div class="flavor-panel__kcal">${esc(f.kcal)} ккал · 330 мл · 0 г добавленного сахара</div>
    </article>`,
  ).join('');
  $('#flavorDots').innerHTML = FLAVORS.map(() => '<span></span>').join('');
}

const shop = { flavor: 0, pack: 1, cart: 0 };

function buildShop(onFlavor) {
  const chips = $('#flavorChips');
  chips.innerHTML = FLAVORS.map(
    (f, i) => `<button type="button" class="chip" role="radio" data-i="${i}">
      <span class="chip__dot"></span>${esc(f.name)}</button>`,
  ).join('');
  // цвет задаём через CSSOM, а не style="" в разметке — иначе его блокирует CSP (style-src 'self')
  chips.querySelectorAll('.chip__dot').forEach((dot, i) => {
    dot.style.background = FLAVORS[i].can;
  });
  const packs = $('#packs');
  packs.innerHTML = PACKS.map(
    (p, i) => `<button type="button" class="pack" role="radio" data-i="${i}">
      <span>${esc(p.count)} банок ${p.badge ? `<small>${esc(p.badge)}</small>` : ''}</span>
      <b>${p.price.toLocaleString('ru-RU')} ₽</b></button>`,
  ).join('');

  const render = () => {
    chips
      .querySelectorAll('.chip')
      .forEach((c, i) => c.setAttribute('aria-checked', String(i === shop.flavor)));
    packs
      .querySelectorAll('.pack')
      .forEach((c, i) => c.setAttribute('aria-checked', String(i === shop.pack)));
    const f = FLAVORS[shop.flavor];
    $('#buyDesc').textContent = `${f.tagline}. ${f.notes.join(', ')}.`;
    $('#buyTotal').textContent = `${PACKS[shop.pack].price.toLocaleString('ru-RU')} ₽`;
  };
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    shop.flavor = +b.dataset.i;
    render();
    onFlavor(shop.flavor);
  });
  packs.addEventListener('click', (e) => {
    const b = e.target.closest('.pack');
    if (!b) return;
    shop.pack = +b.dataset.i;
    render();
  });
  $('#addToCart').addEventListener('click', () => {
    const p = PACKS[shop.pack];
    shop.cart += p.count;
    $('#cartCount').textContent = shop.cart;
    const cartBtn = $('.nav__cart');
    cartBtn.classList.remove('bump');
    void cartBtn.offsetWidth;
    cartBtn.classList.add('bump');
    toast(`Добавлено: ${FLAVORS[shop.flavor].name}, ${p.count} банок`);
  });
  render();
}

let toastTimer;
function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2400);
}

/* ------------------------------------------------------------------ */
/* Текстовые анимации                                                   */
/* ------------------------------------------------------------------ */
function splitHeadings() {
  document.querySelectorAll('[data-split]').forEach((el) => {
    const text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    // собираем DOM через createElement/textContent, а не через innerHTML — без риска XSS
    const frag = document.createDocumentFragment();
    text.split(/\s+/).forEach((w, i) => {
      if (i > 0) frag.append(' ');
      const word = document.createElement('span');
      word.className = 'word';
      word.setAttribute('aria-hidden', 'true');
      for (const c of w) {
        const ch = document.createElement('span');
        ch.className = 'char';
        ch.textContent = c;
        word.append(ch);
      }
      frag.append(word);
    });
    el.replaceChildren(frag);
  });
}

function setupReveals() {
  if (reduced) return;
  document.querySelectorAll('[data-split]').forEach((el) => {
    gsap.from(el.querySelectorAll('.char'), {
      yPercent: 110,
      opacity: 0,
      rotate: 8,
      duration: 0.9,
      ease: 'power4.out',
      stagger: 0.018,
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });
  document.querySelectorAll('[data-reveal]').forEach((el) => {
    gsap.from(el, {
      y: 40,
      opacity: 0,
      duration: 1,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 90%' },
    });
  });
  document.querySelectorAll('[data-count]').forEach((el) => {
    const obj = { v: 0 };
    gsap.to(obj, {
      v: +el.dataset.count,
      duration: 1.6,
      ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 90%' },
      onUpdate: () => (el.textContent = Math.round(obj.v)),
    });
  });
  // hero: появление текста
  gsap.from('.hero__text > *, .hero__hint', {
    y: 30,
    opacity: 0,
    duration: 1,
    stagger: 0.1,
    delay: 0.6,
    ease: 'power3.out',
  });
  gsap.from('.hero__word', { scale: 0.8, opacity: 0, duration: 1.4, delay: 0.2, ease: 'expo.out' });
  // hero-слово уезжает при скролле
  gsap.to('.hero__word', {
    yPercent: -40,
    opacity: 0,
    ease: 'none',
    scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true },
  });
}

/* ------------------------------------------------------------------ */
/* Старт                                                                */
/* ------------------------------------------------------------------ */
async function init() {
  buildFlavorPanels();
  splitHeadings();

  const { renderer, scene, camera, lights, mobile, pixelRatio, onResize } = createScene(
    $('#webgl'),
  );
  const labels = await makeLabelTextures(FLAVORS, renderer);

  const can = createCan({ labelTextures: labels, dropCount: mobile ? 90 : 200, pixelRatio });
  scene.add(can.root);

  const bubbles = createBubbles(mobile ? 120 : 260, pixelRatio);
  scene.add(bubbles.points);

  const ingredients = createIngredients(FLAVORS, { mobile });
  scene.add(ingredients.stage);

  const timeline = createScrollTimeline();

  /* ---------- смена вкуса ---------- */
  let current = -1;
  const panels = [...document.querySelectorAll('.flavor-panel')];
  const dots = [...document.querySelectorAll('#flavorDots span')];

  function setFlavor(i, { instant = false } = {}) {
    if (i === current) return;
    const prev = current;
    current = i;
    const f = FLAVORS[i];
    can.setLabel(labels[i]);
    const d = instant ? 0 : 0.9;
    gsap.to(document.documentElement, {
      '--bg1': f.bg[0],
      '--bg2': f.bg[1],
      '--accent': f.accent,
      duration: d,
      ease: 'power2.out',
    });
    const rim = new THREE.Color(f.rim);
    gsap.to(lights.rimL.color, { r: rim.r, g: rim.g, b: rim.b, duration: d });
    gsap.to(lights.rimR.color, { r: rim.r, g: rim.g, b: rim.b, duration: d });
    can.burst.uniforms.uColor.value.set(f.accent).lerp(new THREE.Color('#ffffff'), 0.6);

    // текстовые панели вкусов
    panels.forEach((p, k) => {
      if (k === i) {
        gsap.fromTo(
          p,
          { autoAlpha: 0, y: prev < i ? 60 : -60 },
          { autoAlpha: 1, y: 0, duration: instant ? 0 : 0.7, ease: 'power3.out', overwrite: true },
        );
      } else {
        gsap.to(p, {
          autoAlpha: 0,
          y: k < i ? -60 : 60,
          duration: instant ? 0 : 0.4,
          ease: 'power2.in',
          overwrite: true,
        });
      }
    });
    dots.forEach((dEl, k) => dEl.classList.toggle('is-active', k === i));
    $('#flavorNum').textContent = String(i + 1).padStart(2, '0');
  }

  buildShop((i) => {
    if (inBuy) setFlavor(i);
  });

  /* ---------- плавный скролл ---------- */
  const lenis = new Lenis({ autoRaf: false, smoothWheel: !reduced, lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.lagSmoothing(0);

  document.querySelectorAll('[data-scroll]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      lenis.scrollTo(a.getAttribute('href'), { duration: reduced ? 0 : 1.6 });
    }),
  );

  setupReveals();

  // открытие банки в секции «Купить»
  ScrollTrigger.create({
    trigger: '#buy',
    start: 'top 30%',
    onEnter: () => can.open(),
    onLeaveBack: () => can.close(),
  });

  // кэш позиций секций
  const sections = {};
  function measure() {
    for (const id of ['flavors', 'buy']) {
      const el = document.getElementById(id);
      sections[id] = el.getBoundingClientRect().top + window.scrollY;
    }
    timeline.refresh();
  }
  ScrollTrigger.addEventListener('refresh', measure);
  onResize(() => ScrollTrigger.refresh());
  measure();

  let inBuy = false;
  function updateFlavorByScroll(scroll) {
    const vh = window.innerHeight;
    const off = (scroll - sections.flavors) / vh;
    inBuy = scroll > sections.buy - vh * 0.5;
    let target;
    if (inBuy) target = shop.flavor;
    else if (off < 0) target = 0;
    else target = Math.min(FLAVORS.length - 1, Math.round(off)); // переключение на половине оборота
    setFlavor(target);

    const inFlavors = off > -0.35 && off < 3.05;
    ingredients.groups.forEach((g, k) => {
      const want = inFlavors && k === target ? 1 : 0;
      if (g.want !== want) {
        g.want = want;
        gsap.to(g, {
          vis: want,
          duration: want ? 1.1 : 0.5,
          ease: want ? 'power2.out' : 'power2.in',
          overwrite: true,
        });
      }
    });
  }
  setFlavor(0, { instant: true });

  /* ---------- интро: банка падает сверху ---------- */
  const intro = { y: reduced ? 0 : 7, ry: reduced ? 0 : -Math.PI * 2 };
  if (!reduced) {
    gsap.to(intro, { y: 0, duration: 1.6, delay: 0.25, ease: 'elastic.out(1, 0.55)' });
    gsap.to(intro, { ry: 0, duration: 2, delay: 0.25, ease: 'power3.out' });
  }

  /* ---------- мышь ---------- */
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  window.addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  });

  /* ---------- цикл рендера ---------- */
  const pose = {};
  const smoothPose = {};
  let lastCut = -1;
  let last = performance.now() / 1000;
  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
    const now = performance.now() / 1000;
    const dt = Math.min(now - last, 0.1);
    last = now;
    const t = reduced ? 0 : now;

    const scroll = lenis.animatedScroll ?? window.scrollY;
    updateFlavorByScroll(scroll);

    timeline.poseAt(scroll, pose);
    // мягкое догоняние цели: банка плавно доезжает и замедляется, а не встаёт как вкопанная.
    // После «невидимого прыжка» сглаживание сбрасываем, чтобы банка не пролетала через экран.
    const cut = timeline.cutIndex(scroll);
    const follow = reduced || cut !== lastCut ? 1 : 1 - Math.exp(-dt * 3.5);
    lastCut = cut;
    for (const k of KEYS)
      smoothPose[k] = follow === 1 ? pose[k] : smoothPose[k] + (pose[k] - smoothPose[k]) * follow;
    const r = can.root;
    r.position.set(smoothPose.x, smoothPose.y + intro.y, smoothPose.z);
    r.rotation.set(smoothPose.rx, smoothPose.ry + intro.ry, smoothPose.rz);
    r.scale.setScalar(smoothPose.s);

    // «живое» покачивание + наклон за курсором
    mouse.sx += (mouse.x - mouse.sx) * 0.05;
    mouse.sy += (mouse.y - mouse.sy) * 0.05;
    can.tilt.position.y = Math.sin(t * 1.1) * 0.08;
    can.tilt.rotation.set(
      Math.sin(t * 0.7) * 0.04 + mouse.sy * 0.18,
      Math.sin(t * 0.5) * 0.18 + mouse.sx * 0.35,
      Math.sin(t * 0.9) * 0.03,
    );

    ingredients.stage.position.copy(r.position);
    ingredients.update(dt, t);
    can.update(dt, t);

    bubbles.uniforms.uTime.value = t;
    bubbles.uniforms.uScroll.value = scroll / window.innerHeight;

    camera.position.x += (mouse.sx * 0.3 - camera.position.x) * 0.05;
    camera.position.y += (-mouse.sy * 0.2 - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  });

  // после загрузки шрифтов вёрстка могла сдвинуться
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  window.addEventListener('load', () => ScrollTrigger.refresh());

  requestAnimationFrame(() => $('#loader').classList.add('is-hidden'));
}

init().catch((err) => {
  console.error(err);
  $('#loader').classList.add('is-hidden');
});
