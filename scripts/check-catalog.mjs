import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { readListing } from './appgallery-listing.mjs';

const site = new URL('../index.html', import.meta.url);
const html = await readFile(site, 'utf8');
const expected = {
  'copy-rally': ['C120326727', 'Copy Rally', 'Copy Rally'],
  'foxstep': ['C120230253', 'Лисий след', 'Foxstep'],
  'quiet-watering': ['C119951893', 'Мой уютный сад', 'Cozy Garden Days'],
  'quiet-cleaning': ['C119905503', 'Тихая уборка', 'Quiet Cleaning'],
  'quiet-mowing': ['C119866951', 'Тихий покос', 'Quiet Mowing'],
  'path-of-rain': ['C120088043', 'Дорога дождя', 'Path of Rain'],
  'suspicious-suitcase': ['C120059783', 'Подозрительный чемодан', 'Suspicious Suitcase']
};

// A store rename is informational. A different app must never supply this game's images.
const garden = { slug: 'quiet-watering', id: 'C119951893', title: 'Тихий полив', titleEn: 'Quiet Watering' };
const listing = overrides => [
  { layoutName: 'detailhiddencard', dataList: [{
    appid: garden.id, package: 'com.yauheniyakavets.quietwatering', name: 'Мой уютный сад', icon: 'icon.png', ...overrides
  }] },
  { layoutName: 'detailscreencard', dataList: [{ images: ['screen.jpg'] }] }
];
const gardenListing = readListing(listing(), garden);
assert.ok(gardenListing.renamed);
assert.deepEqual(gardenListing.media, { id: garden.id, icon: 'icon.png', images: ['screen.jpg'] });
assert.ok(readListing(listing({ name: 'Cozy Garden Days' }), garden, true).renamed);
assert.equal(readListing(listing({ name: 'Quiet watering' }), garden, true).renamed, false);
assert.throws(() => readListing(listing({ appid: 'C999' }), garden), /Unexpected AppGallery ID/);
assert.throws(() => readListing(listing({ package: 'com.example.other' }), garden), /Unexpected Android package/);

// Some Android readers cap the response in bytes, others in characters.
assert.ok(Buffer.byteLength(html) <= 256 * 1024);
const entries = [...html.matchAll(/<article\b[^>]*>(.*?)<\/article>/gis)].map(([card]) => {
  const heading = card.match(/<h[23]\b([^>]*)>(.*?)<\/h[23]>/is);
  const name = heading?.[2];
  const nameEn = heading?.[1].match(/\sdata-en="([^"]+)"/i)?.[1];
  const icon = card.match(/<img[^>]*\bclass=["']game-icon["'][^>]*\bsrc=["']\/?(assets\/[a-zA-Z0-9._/-]+)["']/)?.[1];
  const ids = [...card.matchAll(/href=["']https:\/\/appgallery\.huawei\.com\/app\/(C\d{1,15})(?:\?[^"']*)?["']/g)];
  assert.equal(ids.length, 1, name);
  const slug = card.match(/<article\b[^>]*\bid="([a-z-]+)"/)?.[1];
  assert.ok(slug && name && nameEn && !name.includes('<'));
  assert.equal(icon, 'assets/' + slug + '.png');
  assert.ok(card.includes('/game-policies/' + slug + '/privacy.html'));
  return { slug, id: ids[0][1], name, nameEn, icon };
});
assert.equal(new Set(entries.map(e => e.id)).size, entries.length);
assert.equal(new Set(entries.map(e => e.slug)).size, entries.length);
for (const [slug, [id, name, nameEn]] of Object.entries(expected)) {
  assert.ok(entries.some(e => e.slug === slug && e.id === id && e.name === name && e.nameEn === nameEn), slug);
}

const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ locale: 'ru-RU' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(site.href);
  // The WebView parses an inert template without executing any portfolio JavaScript.
  const parsed = await page.evaluate(html => {
    const template = document.createElement('template');
    template.innerHTML = html;
    return [...template.content.querySelectorAll('a[href]')].flatMap(link => {
      const url = new URL(link.getAttribute('href'), 'https://jekson0702.github.io/');
      if (url.hostname !== 'appgallery.huawei.com') return [];
      const card = link.closest('article, .game');
      return [{
        slug: card.id, id: url.pathname.split('/').pop(),
        name: card.querySelector('h2,h3').textContent.trim(),
        nameEn: card.querySelector('h2,h3').getAttribute('data-en'),
        icon: card.querySelector('.game-icon').getAttribute('src')
      }];
    });
  }, html);
  assert.deepEqual(parsed, entries);
  assert.equal(await page.locator('#quiet-watering a[href*="rustore"]').getAttribute('href'),
    'https://www.rustore.ru/catalog/app/com.yauheniyakavets.quietwatering');
  assert.equal(await page.locator('#quiet-cleaning a[href*="rustore"]').getAttribute('href'),
    'https://www.rustore.ru/catalog/app/com.quietcleaning.game');
  const media = await page.evaluate(() => appGallery);
  for (const { slug, id, icon } of entries) {
    const record = media[slug];
    assert.equal(record.id, id);
    // Recommendation clients skip oversized icons even when browsers can display them.
    const bytes = await readFile(new URL(icon, site));
    assert.ok(bytes.length <= 512 * 1024, icon);
    const png = await sharp(bytes).metadata();
    assert.ok(png.format === 'png' && png.width === png.height && png.width <= 1024, icon);
    const landscape = await page.locator('#' + slug).evaluate(el => el.hasAttribute('data-landscape'));
    for (const [prefix, urls] of [['', record.images], ['en/', record.imagesEn]]) {
      assert.ok(urls.length > 0);
      for (const i of urls.keys()) {
        const file = new URL('assets/screens/' + prefix + slug + '-' + (i + 1) + '.webp', site);
        const image = await sharp(await readFile(file)).metadata();
        assert.equal(image.width > image.height, landscape, file.href);
      }
    }
  }
  assert.equal(await page.locator('html').getAttribute('lang'), 'ru');
  const home = 'https://jekson0702.github.io/';
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), home);
  // Simulate clipboard access without overwriting the developer's clipboard.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      async writeText(text) {
        if (window.denyCopy) throw new Error('Clipboard unavailable');
        window.testAddress = text;
      }
    } });
  });
  for (const lang of ['ru', 'en']) {
    await page.locator('[data-lang=' + lang + ']').click();
    assert.equal(await page.locator('.hero').getAttribute('data-game'), 'quiet-cleaning');
    assert.equal(await page.locator('.hero h2.active').textContent(), lang === 'ru' ? 'Тихая уборка' : 'Quiet Cleaning');
    await page.locator('.hero .primary').click();
    const locale = lang === 'ru' ? 'ru_RU' : 'en_US';
    assert.deepEqual(await page.locator('#download-game .store').evaluateAll(links => links.map(a => a.href)), [
      'https://appgallery.huawei.com/app/C119905503?locale=' + locale,
      'https://www.rustore.ru/catalog/app/com.quietcleaning.game'
    ]);
    await page.keyboard.press('Escape');
    await page.locator('.steps [aria-label="Copy Rally"]').click();
    await page.locator('.hero .primary').click();
    assert.equal(await page.locator('#download-game .store').getAttribute('href'),
      'https://appgallery.huawei.com/app/C120326727?locale=' + locale);
    await page.keyboard.press('Escape');
    await page.evaluate(denied => { window.denyCopy = denied; }, lang === 'en');
    await page.locator('.contact').click();
    await page.locator('#copy-email').click();
    if (lang === 'ru') {
      assert.equal(await page.evaluate(() => window.testAddress), 'yakavets.yauheni@gmail.com');
    } else {
      assert.ok(await page.locator('.copy-help').isVisible());
      assert.ok(await page.locator('#email').evaluate(el => el.selectionEnd - el.selectionStart === el.value.length));
    }
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.fonts.ready);
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const positions = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect();
        const steps = [...document.querySelectorAll('.steps button')];
        return steps.reverse().map(step => {
          step.click();
          return [rect('.hero').height, rect('.actions').top, rect('.arrows').top, rect('#games').top];
        });
      });
      assert.equal(positions.length, entries.length);
      for (const position of positions) assert.deepEqual(position, positions[0], lang + ' ' + width);
    }
  }
  assert.equal(await page.locator('#quiet-watering h2').textContent(), expected['quiet-watering'][2]);
  assert.equal(await page.locator('.games a[href*="locale=en_US"]').count(), entries.length);
  assert.equal(await page.locator('.games a[href$="privacy-en.html"]').count(), entries.length);
  await page.locator('.hero .secondary').click();
  assert.match(await page.locator('.shot').getAttribute('src'), /screens\/en\//);
  await page.keyboard.press('ArrowRight');
  assert.ok(await page.locator('.shot').evaluate(img => img.decode().then(() => img.naturalWidth > 0)));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog:visible').count(), 0);
  const watering = page.locator('#quiet-watering');
  const details = page.locator('#game-details[open]');
  const destinations = root => root.locator('a').evaluateAll(links => links.map(link => link.href));
  for (const target of ['.game-icon', 'h2']) {
    const element = watering.locator(target);
    assert.equal(await element.evaluate(el => getComputedStyle(el).cursor), 'pointer');
    await element.click();
    assert.equal(await details.locator('h2').textContent(), expected['quiet-watering'][2]);
    assert.equal(await page.locator('#gallery[open]').count(), 0);
    await page.keyboard.press('Escape');
  }
  await watering.locator('a[href*="rustore"]').evaluate(link => {
    link.addEventListener('click', event => event.preventDefault(), { once: true });
    link.click();
  });
  assert.equal(await page.locator('dialog[open]').count(), 0);
  await page.locator('select').selectOption('rustore');
  assert.ok(await page.locator('#quiet-watering').isVisible());
  assert.equal(await page.locator('.game:visible:not(:has(a[href*="rustore"]))').count(), 0);
  await page.locator('[data-view=list]').click();
  assert.ok(await page.locator('#quiet-cleaning .privacy').isVisible());
  await watering.locator('.cover').press('Enter');
  assert.equal(await details.locator('.store').count(), 2);
  await details.locator('.previews button').nth(1).click();
  assert.equal(await page.locator('#gallery[open] .shot').getAttribute('src'), 'assets/screens/en/quiet-watering-2.webp');
  await page.keyboard.press('Escape');
  assert.ok(await details.isVisible());
  await details.locator('.close').click();
  assert.ok(await watering.locator('.cover').evaluate(el => el === document.activeElement));
  for (const lang of ['en', 'ru']) {
    await page.goto(site.href + '?lang=' + lang);
    const url = home + '?lang=' + lang;
    assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), url);
    assert.equal(await page.locator('.hero').getAttribute('data-game'), 'quiet-cleaning');
    const data = await page.locator('script[type="application/ld+json"]').evaluateAll(
      scripts => scripts.map(script => JSON.parse(script.textContent)));
    const catalog = data.find(item => item['@type'] === 'CollectionPage');
    assert.equal(catalog.url, url);
    assert.equal(catalog.inLanguage, lang);
    assert.deepEqual(catalog.hasPart.map(game => game.name), entries.map(e => lang === 'ru' ? e.name : e.nameEn));
    assert.deepEqual(catalog.hasPart.map(game => game.image), entries.map(e => home + e.icon));
    await page.setViewportSize(lang === 'ru' ? { width: 360, height: 740 } : { width: 1280, height: 800 });
    for (const { slug, icon } of entries) {
      const card = page.locator('#' + slug);
      await card.locator('.cover').click();
      assert.equal(await details.locator('h2').textContent(), await card.locator('h2').textContent());
      assert.equal(await details.locator('.kind').textContent(), await card.locator('.genre').textContent());
      assert.equal(await details.locator('.details-icon').evaluate(img => img.src), new URL(icon, site).href);
      assert.equal(await details.locator('.intro').textContent(), await card.locator('.description').textContent());
      assert.equal(await details.locator('[data-more]:visible').getAttribute('data-more'), slug);
      assert.deepEqual(await destinations(details), await destinations(card));
      assert.equal(await details.locator('.previews button').count(), media[slug][lang === 'ru' ? 'images' : 'imagesEn'].length);
      assert.ok(await details.evaluate(el => el.scrollWidth === el.clientWidth));
      await page.keyboard.press('Escape');
    }
  }
  assert.deepEqual(errors, []);
  console.log('OK: Android catalog, local images, both languages, cards, stores, gallery and contact');
} finally {
  await browser.close();
}
