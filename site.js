import { site, copy, text } from './site.config.js';
import { closePublicServers, openHost, openPublicServers, hideServerKeys } from './servers.js';
import { startHomeEffects } from './assets/home-effects.js';
import { startHeroMedal } from './assets/hero-medal.js';
import { closeReports, openReports } from './assets/reports.js';
import { createViewTransition } from './assets/view-transition.js';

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

const caption = document.getElementById('hero-caption');
const title = document.getElementById('hero-title');
const detail = document.getElementById('hero-detail');
const slideDuration = 3000;
let page = '';
let slideIndex = 0;
let slideAnimation;

function stopSlide() {
  slideAnimation?.cancel();
  slideAnimation = undefined;
}

function selectSlide(index) {
  stopSlide();
  slideIndex = index;
  const slide = copy.slides[site.slides[index]];
  const lines = slide.lines.map(line => text(line));
  title.style.setProperty('--hero-longest-line', Math.max(...lines.map(line => [...line].length)));
  title.replaceChildren(...lines.map((line) => {
    const span = document.createElement('span');
    span.textContent = line;
    return span;
  }));
  detail.textContent = slide.text ?? '';

  if (motion.matches || document.hidden || page !== 'home') return;
  const animation = caption.animate([
    { opacity: 0, easing: 'ease-out' },
    { opacity: 1, offset: .14, easing: 'linear' },
    { opacity: 1, offset: .91, easing: 'ease-in' },
    { opacity: 0 }
  ], { duration: slideDuration, fill: 'both' });
  slideAnimation = animation;
  animation.finished.then(() => {
    if (slideAnimation === animation) selectSlide((index + 1) % site.slides.length);
  }, () => {});
}

motion.addEventListener('change', () => {
  if (pageTransition.active && motion.matches) switchPage();
  else if (page === 'home') selectSlide(slideIndex);
});

document.addEventListener('visibilitychange', () => {
  if (pageTransition.active && document.hidden) switchPage();
  else if (page !== 'home') return;
  else if (document.hidden) stopSlide();
  else selectSlide(slideIndex);
});

const main = document.querySelector('main');
const pageTransition = createViewTransition(main);
const sections = [...main.querySelectorAll(':scope > [data-page]')];
const pageOrder = sections.map(section => section.dataset.page);
const topColorSections = [...document.querySelectorAll('[data-top-color]')];
const mobileLayout = matchMedia('(max-width: 939px)');
let topColorObserver;

function updateTopColor() {
  if (page !== 'home' || !mobileLayout.matches) return;
  const section = topColorSections.find(element => {
    const { top, bottom } = element.getBoundingClientRect();
    return top <= 1 && bottom > 1;
  });
  document.body.style.setProperty('--site-top-color', section?.dataset.topColor ?? 'var(--es-cream)');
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
  if (page === 'home') {
    selectSlide(slideIndex);
    startHeroMedal(motion);
  }
  if (page === 'host') openHost();
  if (page === 'servers') openPublicServers();
  if (page === 'reports') openReports();
}

function switchPage() {
  const slug = location.hash.slice(1);
  const next = pageOrder.includes(slug) ? slug : 'home';
  const from = pageOrder.indexOf(page);
  const to = pageOrder.indexOf(next);
  if (page === next) {
    pageTransition.cancel();
    if (page === 'home' && (motion.matches || document.hidden)) stopSlide();
    return;
  }
  return pageTransition.run(sections[from], sections[to], to - from, () => showPage(next));
}

startHomeEffects(motion);
addEventListener('hashchange', switchPage);
addEventListener('resize', observeTopColor);
switchPage();
observeTopColor();
