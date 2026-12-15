const deck = document.querySelector('.deck');
const slides = [...document.querySelectorAll('#portfolio-main > .slide')];
const menu = document.getElementById('overview');
const contact = document.getElementById('contact-dialog');
const evidence = document.getElementById('evidence');
const lightbox = document.getElementById('lightbox');
const overlays = {projects: menu, contact};
const projects = Object.fromEntries(slides.filter(slide => slide.dataset.step === '1')
  .map(slide => [slide.dataset.project, slide.querySelector('h1').textContent]));
let position = -1;

function initializeDisplayScale() {
  // Chromium exposes the Windows display width independently of browser zoom.
  const browser = navigator.userAgentData;
  const isWindowsChromium = browser
    ? browser.platform === 'Windows' && !browser.mobile &&
      browser.brands.some(({brand}) => brand === 'Chromium')
    : navigator.userAgent.includes('Windows') && /\b(?:Chrome|Edg)\//.test(navigator.userAgent);
  if (!isWindowsChromium || !CSS.supports('zoom', '1') || !CSS.supports('container-type', 'size')) return;

  const root = document.documentElement;
  const referenceWidth = 1920;

  function updateDisplayScale() {
    const width = window.screen.width;
    const scale = width > 0 ? Math.min(1.5, Math.max(0.75, width / referenceWidth)) : 1;
    root.style.setProperty('--portfolio-display-scale', scale);
  }

  function watchResolution() {
    const resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    resolution.addEventListener('change', () => {
      updateDisplayScale();
      watchResolution();
    }, {once:true});
  }

  updateDisplayScale();
  window.addEventListener('resize', updateDisplayScale);
  watchResolution();
}

function move(index) {
  const slide = slides[index];
  if (slide && location.hash !== '#' + slide.id) location.hash = slide.id;
}

function selectSlide(index) {
  if (position === index) return;
  const first = position < 0;
  position = index;
  const slide = slides[index];
  for (const candidate of slides) {
    candidate.hidden = candidate !== slide;
    candidate.classList.toggle('enter', candidate === slide);
  }
  deck.dataset.current = slide.id;
  for (const project of Object.keys(projects)) {
    deck.classList.toggle('deck-' + project, project === slide.dataset.project);
  }
  const label = projects[slide.dataset.project] || slideTitle(slide);
  document.getElementById('page-count').textContent = String(index + 1).padStart(2, '0') + ' / ' + slides.length;
  document.getElementById('announcement').textContent = label + ', 전체 ' + slides.length + '장 중 ' + (index + 1) + '장';
  document.getElementById('prev').disabled = index === 0;
  document.getElementById('next').disabled = index === slides.length - 1;
  const activeChapter = slide.dataset.project ? slide.dataset.project + '-1' : slide.id;
  for (const link of document.querySelectorAll('.site-bar a')) {
    if (link.hash === '#' + activeChapter) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  if (!first) slide.querySelector('h1').focus({preventScroll:true});
  window.scrollTo(0, 0);
}

function syncPage() {
  const hash = location.hash.slice(1);
  const overlay = Object.hasOwn(overlays, hash) ? overlays[hash] : null;
  for (const dialog of document.querySelectorAll('dialog[open]')) {
    if (dialog !== overlay) dialog.close();
  }
  const requested = overlay ? history.state?.returnSlide : hash;
  const id = requested === 'experiences' ? 'skills' : requested;
  selectSlide(Math.max(0, slides.findIndex(slide => slide.id === id)));
  if (overlay && !overlay.open) overlay.showModal();
}

function openMenu(id) {
  if (!Object.hasOwn(overlays, id)) return;
  history.pushState({returnSlide:slides[position].id}, '', '#' + id);
  syncPage();
}

for (const [id, dialog] of Object.entries(overlays)) {
  document.querySelector('.site-bar a[href="#' + id + '"]').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openMenu(id);
  });
  function dismissMenu(event) {
    event.preventDefault();
    if (!dialog.open) return;
    dialog.close();
    if (history.state?.returnSlide) history.back();
    else {
      history.replaceState(null, '', '#cover');
      syncPage();
    }
  }
  dialog.addEventListener('cancel', dismissMenu);
  dialog.querySelector('form').addEventListener('submit', dismissMenu);
}

function slideTitle(slide) {
  if (slide.id === 'cover') return '표지';
  return slide.dataset.title || slide.querySelector('h1').textContent;
}

const list = document.getElementById('overview-list');
for (const [index, slide] of slides.entries()) {
  const link = document.createElement('a');
  link.href = '#' + slide.id;
  const number = document.createElement('strong');
  number.textContent = String(index + 1).padStart(2, '0');
  link.append(number, slideTitle(slide));
  list.append(link);
}

const enlargedImage = lightbox.querySelector('img');
const enlargedDiagram = lightbox.querySelector('.lightbox-diagram');
for (const button of document.querySelectorAll('.enlarge')) {
  button.addEventListener('click', () => {
    const diagram = button.querySelector('.architecture-art');
    enlargedImage.hidden = Boolean(diagram);
    enlargedDiagram.hidden = !diagram;
    if (diagram) enlargedDiagram.replaceChildren(diagram.cloneNode(true));
    else {
      const original = button.querySelector('img');
      enlargedImage.src = original.src;
      enlargedImage.alt = original.alt;
    }
    lightbox.querySelector('h2').textContent = button.closest('figure').querySelector('figcaption strong').textContent;
    lightbox.showModal();
    if (diagram) {
      enlargedDiagram.scrollLeft = diagram.matches('.keyfin-art, .drawing-art')
        ? 0
        : enlargedDiagram.scrollWidth * 0.36 - enlargedDiagram.clientWidth / 2;
      enlargedDiagram.scrollTop = 0;
    }
  });
}

document.getElementById('prev').addEventListener('click', () => move(position - 1));
document.getElementById('next').addEventListener('click', () => move(position + 1));
window.addEventListener('hashchange', syncPage);
window.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
  if (event.code === 'KeyO') return openMenu('projects');
  if (event.code === 'KeyS') {
    const source = document.getElementById('source-' + slides[position].id);
    document.getElementById('evidence-content').replaceChildren(source.content.cloneNode(true));
    evidence.showModal();
    return;
  }
  if (event.key === ' ' && event.target.closest('button,a')) return;
  let target;
  if (['ArrowRight', 'PageDown', ' '].includes(event.key)) target = position + 1;
  if (['ArrowLeft', 'PageUp'].includes(event.key)) target = position - 1;
  if (event.key === 'Home') target = 0;
  if (event.key === 'End') target = slides.length - 1;
  if (/^[1-4]$/.test(event.key)) target = slides.findIndex(slide => slide.id === slides[position].dataset.project + '-' + event.key);
  if (target === undefined || target < 0) return;
  event.preventDefault();
  move(target);
});

const surface = document.getElementById('portfolio-main');
let start;
surface.addEventListener('touchstart', event => {
  start = event.touches.length === 1 && !event.target.closest('a,button,pre') ? event.touches[0] : null;
}, {passive:true});
surface.addEventListener('touchcancel', () => { start = null; }, {passive:true});
surface.addEventListener('touchend', event => {
  if (start && !event.touches.length && event.changedTouches.length === 1) {
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > 1.35 * Math.abs(dy)) move(position + (dx < 0 ? 1 : -1));
  }
  start = null;
}, {passive:true});
initializeDisplayScale();
syncPage();
