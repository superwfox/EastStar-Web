import { site, copy, text } from './site.config.js';
import { openHost, openPublicServers, hideServerKeys } from './servers.js';

for (const element of document.querySelectorAll('[data-copy]')) element.textContent = text(element.dataset.copy);
for (const element of document.querySelectorAll('[data-brand]')) element.textContent = site.brand.name;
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
const sweep = document.getElementById('hero-sweep');
const slideCopy = document.getElementById('slide-copy');
const title = document.getElementById('hero-title');
const detail = document.getElementById('hero-detail');
const choices = document.getElementById('slide-choices');
const pause = document.getElementById('slide-pause');
const minimumSlideTime = 3000;
const slideButtons = site.slides.map(({ id }, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'es-shape es-button slide-choice';
  button.textContent = copy.slides[id].lines.join('');
  const progress = document.createElement('span');
  progress.className = 'slide-progress';
  progress.setAttribute('aria-hidden', 'true');
  button.append(progress);
  button.addEventListener('click', () => selectSlide(index));
  choices.append(button);
  return { button, progress };
});

let page = '';
let slideIndex = 0;
let playing = !motion.matches;
let animations = [];
let slideLoad;

function stopSlide() {
  slideLoad?.abort();
  for (const animation of animations) animation.cancel();
  animations = [];
  mediaFrame.querySelector('video')?.pause();
}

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
    image.addEventListener('error', () => image.remove(), { once: true, signal });
    return { node: image, duration: 0 };
  }
  if (media.type !== 'video') return { node: null, duration: 0 };

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.poster = media.poster ?? '';
  video.src = media.src;
  const length = await loadVideo(video, signal);
  if (Number.isFinite(length) && length > 0) return { node: video, duration: length };
  return prepareSlideMedia({ type: 'image', src: media.poster }, signal);
}

function animateSlide(duration, signal) {
  const push = 470 / duration;
  const returnAt = (duration - 1080) / duration;
  const fast = 'cubic-bezier(.14,.95,.23,1.02)';
  const slow = 'cubic-bezier(.69,.01,.21,1)';
  const options = { duration, fill: 'both' };
  animations = [
    sweep.animate([
      { transform: 'translateX(38%) skewX(-18deg) scale(1)', easing: fast },
      { transform: 'translateX(-63%) skewX(-18deg) scale(1.055)', offset: push * .52, easing: slow },
      { transform: 'translateX(-78%) skewX(-18deg) scale(1)', offset: push },
      { transform: 'translateX(-78%) skewX(-18deg) scale(1)', offset: returnAt, easing: slow },
      { transform: 'translateX(38%) skewX(-18deg) scale(1)', offset: 1 }
    ], options),
    slideCopy.animate([
      { opacity: .32, transform: 'translateX(22px) scale(.985)', easing: fast },
      { opacity: 1, transform: 'translateX(-2px) scale(1.023)', offset: push * .72, easing: slow },
      { opacity: 1, transform: 'translateX(0) scale(1)', offset: push },
      { opacity: 1, transform: 'translateX(0) scale(1)', offset: returnAt, easing: slow },
      { opacity: .32, transform: 'translateX(12px) scale(.992)', offset: 1 }
    ], options),
    slideButtons[slideIndex].progress.animate([
      { transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }
    ], options)
  ];
  animations[0].finished.then(() => {
    if (!signal.aborted) selectSlide((slideIndex + 1) % site.slides.length);
  }).catch(() => {});
}

async function selectSlide(index) {
  stopSlide();
  slideLoad = new AbortController();
  const { signal } = slideLoad;
  const { id, media } = site.slides[index];
  const { node, duration } = await prepareSlideMedia(media, signal);
  if (signal.aborted) return;

  slideIndex = index;
  title.replaceChildren(...copy.slides[id].lines.map((line) => {
    const span = document.createElement('span');
    span.textContent = line;
    return span;
  }));
  detail.textContent = copy.slides[id].text;
  mediaFrame.replaceChildren(...(node ? [node] : []));
  slideButtons.forEach(({ button }, buttonIndex) => button.setAttribute('aria-pressed', String(index === buttonIndex)));

  if (playing && page === 'home' && !document.hidden) {
    if (node instanceof HTMLVideoElement) node.play().catch(() => {});
    animateSlide(Math.max(duration, minimumSlideTime), signal);
  }
}

function showPlayback() {
  const label = text(playing ? 'pause' : 'play');
  pause.textContent = playing ? 'Ⅱ' : '▶';
  pause.setAttribute('aria-label', label);
  pause.title = label;
}

pause.addEventListener('click', () => {
  playing = !playing;
  showPlayback();
  selectSlide(slideIndex);
});

motion.addEventListener('change', () => {
  playing = !motion.matches;
  showPlayback();
  if (page === 'home') selectSlide(slideIndex);
});

document.addEventListener('visibilitychange', () => {
  if (page !== 'home') return;
  if (document.hidden) stopSlide();
  else selectSlide(slideIndex);
});

function switchPage() {
  const slug = location.hash.slice(1);
  const next = ['home', 'host', 'servers'].includes(slug) ? slug : 'home';
  if (page === next) return;
  if (page === 'host') hideServerKeys();
  stopSlide();
  page = next;
  for (const section of document.querySelectorAll('[data-page]')) section.hidden = section.dataset.page !== page;
  for (const link of document.querySelectorAll('.site-nav-links [data-page-link]')) {
    if (link.dataset.pageLink === page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = page === 'home' ? site.brand.name : `${text(page)} · ${site.brand.name}`;
  window.scrollTo(0, 0);
  if (page === 'home') selectSlide(slideIndex);
  if (page === 'host') openHost();
  if (page === 'servers') openPublicServers();
}

showPlayback();
addEventListener('hashchange', switchPage);
switchPage();
