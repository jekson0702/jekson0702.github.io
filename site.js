'use strict';

const hero = document.querySelector('.hero');
const catalog = document.querySelector('.games');
const cards = [...catalog.querySelectorAll('.game')];
const filter = document.querySelector('.filter select');
const details = document.getElementById('game-details');
const previews = details.querySelector('.previews');
const viewer = document.querySelector('#gallery');
const steps = hero.querySelector('.steps');
const copy = hero.querySelector('.hero-text');
const thumbs = viewer.querySelector('.thumbs');
const titleOf = card => card.querySelector('h2').textContent;
const frame = (card, number) => 'assets/screens/' + (english ? 'en/' : '') + card.id + '-' + number + '.webp';
const total = card => appGallery[card.id][english ? 'imagesEn' : 'images'].length;
let english = false;
let selected;
let viewed;
let slide = 0;

const languageButtons = document.querySelectorAll('[data-lang]');
const texts = [...document.querySelectorAll('[data-en]')].map(el => [el, el.textContent]);
const labels = [...document.querySelectorAll('[data-label-en]')].map(el => [el, el.getAttribute('aria-label')]);
const metaTexts = [...document.querySelectorAll('meta[data-content-en]')].map(el => [el, el.content]);
const canonical = document.createElement('link');
canonical.rel = 'canonical';
const catalogSchema = document.createElement('script');
catalogSchema.type = 'application/ld+json';
document.head.append(canonical, catalogSchema);

function updateSearchMetadata(lang) {
  // Both explicit languages share one HTML file. Keep the automatic homepage at its own URL.
  const variant = new URLSearchParams(location.search).has('lang') ? lang : 'x-default';
  canonical.href = document.querySelector('link[hreflang="' + variant + '"]').href;
  for (const [el, ru] of metaTexts) el.content = english ? el.dataset.contentEn : ru;

  // Use the same localized cards as the page, without adding store links to the Android feed.
  catalogSchema.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    url: canonical.href,
    name: document.title,
    inLanguage: lang,
    hasPart: cards.map(card => ({
      '@type': 'VideoGame',
      name: titleOf(card),
      author: { '@id': new URL('/#author', canonical.href).href },
      genre: card.querySelector('.genre').textContent,
      description: card.querySelector('.description').textContent,
      gamePlatform: 'Android',
      image: new URL(card.querySelector('.game-icon').getAttribute('src'), canonical.href).href,
      sameAs: [...card.querySelectorAll('.store')].map(link => link.href)
    }))
  });
}

function chooseLanguage() {
  const explicit = new URLSearchParams(location.search).get('lang');
  if (['ru', 'en'].includes(explicit)) return explicit;
  try {
    const saved = localStorage.getItem('portfolio.language');
    if (['ru', 'en'].includes(saved)) return saved;
  } catch { /* Private browsing can disable storage. */ }
  for (const locale of navigator.languages || [navigator.language]) {
    const language = locale.split('-')[0].toLowerCase();
    if (language === 'ru' || language === 'en') return language;
  }
  return 'en';
}

function setLanguage(lang) {
  english = lang === 'en';
  document.documentElement.lang = lang;
  hero.setAttribute('aria-roledescription', english ? 'carousel' : 'карусель');
  for (const [el, ru] of texts) el.textContent = english ? el.dataset.en : ru;
  for (const [el, ru] of labels) el.setAttribute('aria-label', english ? el.dataset.labelEn : ru);
  for (const button of languageButtons) button.setAttribute('aria-pressed', button.dataset.lang === lang);
  cards.forEach((card, index) => {
    const title = titleOf(card);
    card.querySelector('.game-icon').alt = title;
    card.querySelector('.cover').setAttribute('aria-label', english ? 'About ' + title : 'Об игре «' + title + '»');
    const policy = card.querySelector('.privacy');
    policy.href = '/game-policies/' + card.id + (english ? '/privacy-en.html' : '/privacy.html');
    const galleryLink = card.querySelector('.store[href*="appgallery.huawei.com"]');
    const url = new URL(galleryLink.href);
    url.searchParams.set('locale', english ? 'en_US' : 'ru_RU');
    galleryLink.href = url.href;
    if (steps.children[index]) {
      steps.children[index].setAttribute('aria-label', title);
      card.querySelector('.image-count').lastChild.textContent = total(card);
    }
  });
  updateSearchMetadata(lang);
  if (selected) {
    buildSlides();
    feature(selected);
  }
}
setLanguage(chooseLanguage());
document.querySelector('.lang').hidden = false;
for (const button of languageButtons) {
  button.onclick = () => {
    const lang = button.dataset.lang;
    setLanguage(lang);
    try { localStorage.setItem('portfolio.language', lang); } catch { /* Use the in-page choice. */ }
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', lang);
      history.replaceState(null, '', url);
    }
  };
}

function makeButton(label, onClick) {
  const button = document.createElement('button');
  button.setAttribute('aria-label', label);
  button.addEventListener('click', onClick);
  return button;
}

function choose(buttons, index) {
  [...buttons.children].forEach((button, i) => button.setAttribute('aria-pressed', i === index));
}

// All titles share one grid row and all summaries another. The longest text
// determines each row's height, including after a resize or language change.
function buildSlides() {
  copy.replaceChildren(copy.querySelector('.platform'));
  for (const card of cards) {
    const heading = document.createElement('h2');
    heading.textContent = titleOf(card);
    heading.classList.toggle('long', heading.textContent.length > 16);
    const summary = document.createElement('p');
    summary.className = 'summary';
    summary.textContent = card.querySelector('.description').textContent;
    for (const item of [heading, summary]) {
      item.dataset.slide = card.id;
      copy.append(item);
    }
  }
}

// The hero reuses the text in the static entries. No additional store anchors
// are present in the portfolio HTML consumed by the games.
function feature(card) {
  selected = card;
  const scene = hero.querySelector('.scene');
  const wide = card.hasAttribute('data-landscape');
  const cover = Math.min(Number(card.dataset.cover), total(card));
  const poster = new Image();
  poster.src = frame(card, cover);
  poster.alt = '';
  scene.replaceChildren(poster);
  hero.classList.toggle('portrait', !wide);
  hero.dataset.game = card.id;
  if (!wide) {
    // A pair of upright screens, with an ambient backdrop sampled from the first one.
    const second = new Image();
    second.src = frame(card, cover % total(card) + 1);
    second.alt = '';
    scene.append(second);
    scene.style.backgroundImage = 'url("' + poster.src + '")';
  } else {
    scene.style.backgroundImage = '';
  }
  for (const item of copy.querySelectorAll('[data-slide]')) {
    item.classList.toggle('active', item.dataset.slide === card.id);
  }
  hero.querySelector('.kind').textContent = card.querySelector('.genre').textContent;
  choose(steps, cards.indexOf(card));
}

function showFrame(index) {
  const count = total(viewed);
  slide = (index + count) % count;
  const shot = viewer.querySelector('.shot');
  shot.src = frame(viewed, slide + 1);
  shot.alt = titleOf(viewed) + (english ? ', screenshot ' : ', скриншот ') + (slide + 1) + (english ? ' of ' : ' из ') + count;
  viewer.querySelector('.counter').textContent = (slide + 1) + ' / ' + count;
  choose(thumbs, slide);
  const active = thumbs.children[slide];
  thumbs.scrollLeft = active.offsetLeft - (thumbs.clientWidth - active.clientWidth) / 2;
}

function screenshotButtons(card, onSelect) {
  return Array.from({ length: total(card) }, (_, index) => {
    const label = (english ? 'Screenshot ' : 'Скриншот ') + (index + 1);
    const button = makeButton(label, () => onSelect(index));
    const image = new Image();
    image.src = frame(card, index + 1);
    image.alt = '';
    button.append(image);
    return button;
  });
}

const [previousPreviews, nextPreviews] = details.querySelectorAll('[data-delta]');
function updatePreviewArrows() {
  previousPreviews.disabled = previews.scrollLeft <= 1;
  nextPreviews.disabled = previews.scrollLeft + previews.clientWidth >= previews.scrollWidth - 1;
}
previews.addEventListener('scroll', updatePreviewArrows);
window.addEventListener('resize', () => {
  if (details.open) updatePreviewArrows();
});
for (const arrow of [previousPreviews, nextPreviews]) {
  arrow.onclick = () => previews.scrollBy({ left: Number(arrow.dataset.delta) * previews.clientWidth });
}

function showDetails(card) {
  details.querySelector('.details-icon').src = card.querySelector('.game-icon').src;
  details.querySelector('.kind').textContent = card.querySelector('.genre').textContent;
  details.querySelector('.intro').textContent = card.querySelector('.description').textContent;
  for (const text of details.querySelectorAll('[data-more]')) text.hidden = text.dataset.more !== card.id;
  details.classList.toggle('wide', card.hasAttribute('data-landscape'));
  const buttons = screenshotButtons(card, index => openPanel('gallery', card, index));
  for (const button of buttons) button.setAttribute('aria-haspopup', 'dialog');
  previews.replaceChildren(...buttons);
  details.showModal();
  details.scrollTop = 0;
  previews.scrollTo({ left: 0, behavior: 'instant' });
  updatePreviewArrows();
}

function openPanel(id, card, start = 0) {
  const panel = document.getElementById(id);
  if (!card) return panel.showModal();
  panel.querySelector('h2').textContent = titleOf(card);
  const links = card.querySelectorAll(panel === viewer ? '.store' : '.store, .privacy');
  panel.querySelector('.links').replaceChildren(...Array.from(links, link => link.cloneNode(true)));
  if (panel === details) return showDetails(card);
  if (panel !== viewer) return panel.showModal();
  viewed = card;
  viewer.classList.toggle('wide', card.hasAttribute('data-landscape'));
  thumbs.replaceChildren(...screenshotButtons(card, showFrame));
  viewer.showModal();
  showFrame(start);
}

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
}
for (const button of document.querySelectorAll('[data-open]')) {
  button.onclick = () => {
    const card = button.closest('.hero') ? selected : null;
    const start = card ? Math.min(+card.dataset.cover, total(card)) - 1 : 0;
    openPanel(button.dataset.open, card, start);
  };
}

const contact = document.getElementById('contact');
const email = document.getElementById('email');
const copyEmail = document.getElementById('copy-email');
const copyLabel = copyEmail.querySelector('span');
const copyHelp = contact.querySelector('.copy-help');
email.onclick = () => email.select();
copyEmail.onclick = async () => {
  try {
    await navigator.clipboard.writeText(email.value);
    if (!contact.open) return;
    copyHelp.hidden = true;
    copyLabel.textContent = english ? 'Address copied' : 'Адрес скопирован';
    copyEmail.querySelector('use').setAttribute('href', '#check');
  } catch {
    // Some embedded browsers block clipboard access. Leave the address selected.
    if (!contact.open) return;
    copyHelp.hidden = false;
    email.focus();
    email.select();
  }
};
contact.onclose = () => {
  copyHelp.hidden = true;
  copyLabel.textContent = english ? copyLabel.dataset.en : 'Скопировать адрес';
  copyEmail.querySelector('use').setAttribute('href', '#copy');
};

function controls(area, move) {
  for (const button of area.querySelectorAll('[data-delta]')) {
    button.onclick = () => move(Number(button.dataset.delta));
  }
  area.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  });
  let first;
  area.addEventListener('touchstart', event => {
    first = event.touches.length === 1 && !event.target.closest('.thumbs') ? event.touches[0] : null;
  }, { passive: true });
  area.addEventListener('touchend', event => {
    if (!first || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - first.clientX;
    const dy = event.changedTouches[0].clientY - first.clientY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.4)) move(dx < 0 ? 1 : -1);
    first = null;
  }, { passive: true });
}

function filterGames() {
  const store = filter.value;
  for (const card of cards) {
    card.hidden = !!store && !card.querySelector('.store[href*="' + store + '"]');
  }
  document.getElementById('count').textContent = cards.filter(card => !card.hidden).length;
}
filter.onchange = filterGames;
filterGames();
const layoutButtons = document.querySelectorAll('[data-view]');
for (const button of layoutButtons) {
  button.onclick = () => {
    catalog.classList.toggle('as-list', button.dataset.view === 'list');
    for (const item of layoutButtons) item.setAttribute('aria-pressed', item === button);
  };
}
document.querySelector('.tools').hidden = false;

if (typeof appGallery !== 'undefined' &&
    cards.every(card => appGallery[card.id]?.images?.length && appGallery[card.id]?.imagesEn?.length)) {
  for (const card of cards) {
    const button = makeButton(titleOf(card), () => feature(card));
    steps.append(button);
    const cover = card.querySelector('.cover');
    cover.setAttribute('aria-haspopup', 'dialog');
    // Keep the native keyboard button and extend its pointer target to the card.
    // Store and privacy links have their own destinations.
    card.onclick = event => {
      if (event.target.closest('a')) return;
      cover.focus({ preventScroll: true });
      openPanel('game-details', card);
    };
    const hint = document.createElement('span');
    hint.className = 'image-count';
    hint.innerHTML = '<svg aria-hidden="true"><use href="#images"/></svg>';
    hint.append(String(total(card)));
    cover.append(hint);
  }
  buildSlides();
  feature(cards[0]);
  controls(hero, delta => feature(cards[(cards.indexOf(selected) + delta + cards.length) % cards.length]));
  controls(viewer, delta => showFrame(slide + delta));
  hero.hidden = false;
  document.body.classList.add('interactive');
}
