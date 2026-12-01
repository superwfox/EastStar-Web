import { site, copy, text } from './site.config.js';
import { closePublicServers, openHost, openPublicServers, hideServerKeys } from './servers.js';
import { projectBanner, startHomeEffects } from './assets/home-effects.js';
import { closeReports, openReports } from './assets/reports.js';

for (const element of document.querySelectorAll('[data-copy]')) element.textContent = text(element.dataset.copy);
for (const element of document.querySelectorAll('[data-brand]')) element.textContent = site.brand.name;
for (const image of document.querySelectorAll('[data-brand-image]')) image.alt = site.brand.name;
for (const link of document.querySelectorAll('[data-link]')) link.href = site.links[link.dataset.link];
document.documentElement.lang = site.locale;

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = document.getElementById('download-dialog');
const closeDownload = document.getElementById('close-download');
closeDownload.setAttribute('aria-label', text('close'));

for (const button of document.querySelectorAll('[data-download]')) {
  button.addEventListener('click', () => {
    dialog.showModal();
    if (!motion.matches) dialog.animate([
      { opacity: 0, transform: 'translateY(15px) scale(.95)' },
      { opacity: 1, transform: 'translateY(-2px) scale(1.015)', offset: .66 },
      { opacity: 1, transform: 'translateY(0) scale(1)' }
    ], { duration: 260, easing: 'cubic-bezier(.17,.87,.35,1)' });
  });
}
closeDownload.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });

const mediaFrame = document.getElementById('hero-media');
const bleed = document.getElementById('hero-bleed');
const caption = document.getElementById('hero-caption');
const heroProjection = document.getElementById('hero-projection');
const title = document.getElementById('hero-title');
const detail = document.getElementById('hero-detail');
const hero = caption.closest('.hero');
const minimumSlideTime = 3000;
const wipeAngle = 18;
const minWipeWeight = .22;
const maxWipeWeight = 1.55;
const hiddenTravelTime = 80;
const revealTime = 490;
const eraseTime = 710;

new ResizeObserver(([entry]) => {
  if (entry.contentRect.height > 0) {
    mediaFrame.closest('.home-page').style.setProperty('--hero-media-height', `${entry.contentRect.height}px`);
  }
}).observe(mediaFrame);

let page = '';
let slideIndex = 0;
let animations = [];
let slideLoad;

function clearSlideAnimations() {
  for (const animation of animations) animation.cancel();
  animations = [];
  mediaFrame.querySelector('video')?.pause();
}

function stopSlide() {
  slideLoad?.abort();
  clearSlideAnimations();
}

// The mask and slash share an 18° edge anchored at the caption midpoint.
function measureWipe() {
  const bounds = hero.getBoundingClientRect();
  const copy = caption.getBoundingClientRect();
  if (!bounds.width || !copy.height) return;
  const lean = copy.height * Math.tan(wipeAngle * Math.PI / 180) / 2;
  const start = copy.left - bounds.left;
  caption.style.setProperty('--wipe-lean', `${lean}px`);
  caption.style.setProperty('--wipe-left', `${-start - lean - 1}px`);
}
caption.style.setProperty('--wipe-angle', `${-wipeAngle}deg`);
const wipeObserver = new ResizeObserver(measureWipe);
wipeObserver.observe(caption);
wipeObserver.observe(hero);

function loadVideo(video, signal) {
  return new Promise((resolve) => {
    const listeners = new AbortController();
    const timeout = setTimeout(() => finish(0), 8000);
    function finish(duration) {
      clearTimeout(timeout);
      listeners.abort();
      resolve(duration);
    }
    const options = { once: true, signal: listeners.signal };
    video.addEventListener('loadedmetadata', () => finish(video.duration * 1000), options);
    video.addEventListener('error', () => finish(0), options);
    signal.addEventListener('abort', () => finish(0), options);
    video.load();
  });
}

async function prepareSlideMedia(media, signal) {
  if (!media?.src) return { node: null, duration: 0 };
  if (media.type === 'image') {
    const image = new Image();
    image.alt = '';
    image.src = media.src;
    try {
      await image.decode();
      return { node: image, duration: 0, backdrop: image.src };
    } catch {
      return { node: null, duration: 0 };
    }
  }
  if (media.type !== 'video') return { node: null, duration: 0 };

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.poster = media.poster ?? '';
  video.src = media.src;
  const length = await loadVideo(video, signal);
  if (Number.isFinite(length) && length > 0) return { node: video, duration: length, backdrop: video.poster };
  return prepareSlideMedia({ type: 'image', src: media.poster }, signal);
}

function animateSlide(duration, signal, mediaNode) {
  measureWipe();
  const frames = [];
  const sweeps = [
    { start: 0, length: hiddenTravelTime, toRight: true, visible: false },
    { start: hiddenTravelTime, length: revealTime, toRight: false, visible: true },
    { start: duration - eraseTime - hiddenTravelTime, length: eraseTime, toRight: true, visible: true },
    { start: duration - hiddenTravelTime, length: hiddenTravelTime, toRight: false, visible: false }
  ];
  for (const { start, length, toRight, visible } of sweeps) {
    for (let step = 0; step <= 32; step++) {
      const time = step / 32;
      const angle = 2 * Math.PI * time;
      const position = time - Math.sin(angle) / (2 * Math.PI);
      const progress = toRight ? position : 1 - position;
      const speed = visible ? (1 - Math.cos(angle)) / 2 * revealTime / length : 0;
      frames.push({
        offset: (start + time * length) / duration,
        '--wipe-progress': progress,
        '--wipe-text-progress': visible ? progress : 1,
        '--wipe-weight': maxWipeWeight - (maxWipeWeight - minWipeWeight) * speed ** 1.6,
        '--wipe-height': 1 + speed * .065,
        '--wipe-opacity': visible ? Math.min(1, (1 - progress) * 10) : 0
      });
    }
  }

  const revealEase = 'cubic-bezier(.15,.82,.29,1)';
  const wipe = caption.animate(frames, { duration, fill: 'both' });
  animations = [wipe];
  if (mediaNode) animations.push(mediaNode.animate([
    { opacity: .68, transform: 'scaleY(1.018)' },
    { opacity: 1, transform: 'scaleY(1)' }
  ], { duration: 370, easing: revealEase }));
  wipe.finished.then(() => {
    if (!signal.aborted) selectSlide((slideIndex + 1) % site.slides.length, true);
  }).catch(() => {});
}

async function selectSlide(index, holdWipe = false) {
  if (holdWipe) slideLoad?.abort();
  else stopSlide();
  slideLoad = new AbortController();
  const { signal } = slideLoad;
  const { id, media } = site.slides[index];
  const { node, duration, backdrop } = await prepareSlideMedia(media, signal);
  if (signal.aborted) return;
  clearSlideAnimations();

  slideIndex = index;
  title.replaceChildren(...copy.slides[id].lines.map((line) => {
    const span = document.createElement('span');
    span.textContent = line;
    return span;
  }));
  detail.textContent = copy.slides[id].text;
  if (node) {
    const ratio = (node.naturalWidth ?? node.videoWidth) / (node.naturalHeight ?? node.videoHeight);
    node.style.setProperty('--banner-ratio', ratio);
    bleed.style.setProperty('--banner-ratio', ratio);
  }
  mediaFrame.replaceChildren(...(node ? [node] : []));
  bleed.style.backgroundImage = backdrop ? `url(${JSON.stringify(backdrop)})` : '';
  projectBanner(heroProjection, node, motion);

  if (!motion.matches && page === 'home' && !document.hidden) {
    if (node instanceof HTMLVideoElement) node.play().catch(() => {});
    const next = site.slides[(index + 1) % site.slides.length]?.media;
    if (next?.type === 'image') new Image().src = next.src;
    animateSlide(Math.max(duration, minimumSlideTime), signal, node);
  }
}

motion.addEventListener('change', () => {
  if (pageAnimation && motion.matches) switchPage();
  else if (page === 'home') selectSlide(slideIndex);
});

document.addEventListener('visibilitychange', () => {
  if (pageAnimation && document.hidden) switchPage();
  else if (page !== 'home') return;
  else if (document.hidden) stopSlide();
  else selectSlide(slideIndex);
});

const main = document.querySelector('main');
const sections = [...main.querySelectorAll(':scope > [data-page]')];
const pageOrder = sections.map(section => section.dataset.page);
const topColor = document.querySelector('meta[name="theme-color"]');
const topColorSections = [...document.querySelectorAll('[data-top-color]')];
const mobileLayout = matchMedia(topColor.media);
let pageAnimation;
let topColorObserver;

function updateTopColor() {
  if (!mobileLayout.matches) return;
  const section = page === 'home' ? topColorSections.find(element => {
    const { top, bottom } = element.getBoundingClientRect();
    return top <= 1 && bottom > 1;
  }) : null;
  const color = section?.dataset.topColor ?? '#fef3e2';
  if (topColor.content === color && document.documentElement.style.getPropertyValue('--site-top-color') === color) return;
  topColor.content = color;
  document.documentElement.style.setProperty('--site-top-color', color);
}

function observeTopColor() {
  topColorObserver?.disconnect();
  if (!mobileLayout.matches) return;
  // Watch the top two pixels so the theme follows the section passing under the status bar.
  topColorObserver = new IntersectionObserver(updateTopColor, {
    rootMargin: `0px 0px -${Math.max(0, innerHeight - 2)}px 0px`
  });
  for (const section of topColorSections) topColorObserver.observe(section);
  updateTopColor();
}

function showPage(next) {
  if (page === 'host') hideServerKeys();
  if (page === 'reports') closeReports();
  if (page === 'servers') closePublicServers();
  stopSlide();
  page = next;
  document.body.dataset.page = page;
  for (const section of sections) section.hidden = section.dataset.page !== page;
  for (const link of document.querySelectorAll('.site-nav-links [data-page-link]')) {
    if (link.dataset.pageLink === page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = page === 'home' ? site.brand.name : `${text(page)} · ${site.brand.name}`;
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  updateTopColor();
  if (page === 'home') selectSlide(slideIndex);
  if (page === 'host') openHost();
  if (page === 'servers') openPublicServers();
  if (page === 'reports') openReports();
}

async function switchPage() {
  const slug = location.hash.slice(1);
  const next = pageOrder.includes(slug) ? slug : 'home';
  const from = pageOrder.indexOf(page);
  const to = pageOrder.indexOf(next);
  const leaving = sections[from];
  let start = { transform: 'none', opacity: 1, filter: 'blur(0px)' };
  if (pageAnimation && leaving) {
    const { transform, opacity, filter } = getComputedStyle(leaving);
    start = { transform, opacity, filter };
  }
  pageAnimation?.cancel();
  pageAnimation = null;

  if (page === next || !leaving || motion.matches || document.hidden) {
    main.classList.remove('is-switching-page');
    if (page !== next) showPage(next);
    else if (page === 'home' && (motion.matches || document.hidden)) stopSlide();
    return;
  }

  const direction = Math.sign(to - from);
  const distance = Math.min(112, Math.max(40, window.innerWidth * .075));
  main.classList.add('is-switching-page');
  let transition = leaving.animate([
    start,
    { transform: `translateX(${-direction * distance}px)`, opacity: 0, filter: 'blur(2px)' }
  ], { duration: 150, easing: 'cubic-bezier(.48,.02,.86,.55)', fill: 'both' });
  pageAnimation = transition;

  try {
    await transition.finished;
    if (pageAnimation !== transition) return;
    showPage(next);
    transition.cancel();
    transition = sections[to].animate([
      { transform: `translateX(${direction * distance}px)`, opacity: 0, filter: 'blur(2px)' },
      { transform: 'none', opacity: 1, filter: 'blur(0px)' }
    ], { duration: 290, easing: 'cubic-bezier(.16,1,.3,1)' });
    pageAnimation = transition;
    await transition.finished;
  } catch (error) {
    if (error.name !== 'AbortError') throw error;
  } finally {
    if (pageAnimation === transition) {
      pageAnimation = null;
      main.classList.remove('is-switching-page');
    }
  }
}

startHomeEffects(motion);
addEventListener('hashchange', switchPage);
addEventListener('resize', observeTopColor);
switchPage();
observeTopColor();
