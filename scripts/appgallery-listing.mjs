import assert from 'node:assert/strict';

// Pin each catalog entry to its Android package, independent of the store's display name.
const packages = {
  'copy-rally': 'com.yauheniyakavets.copyrally',
  'foxstep': 'com.yauheniyakavets.foxstep',
  'path-of-rain': 'com.yauheniyakavets.pathofrain',
  'suspicious-suitcase': 'com.yauheniyakavets.suspicioussuitcase',
  'quiet-watering': 'com.yauheniyakavets.quietwatering',
  'quiet-cleaning': 'com.quietcleaning.game',
  'quiet-mowing': 'com.yauheniyakavets.quietmowing'
};

export function readListing(layoutData, { slug, id, title, titleEn }, en = false) {
  const section = name => layoutData.find(row => row.layoutName === name)?.dataList?.[0];
  const app = section('detailhiddencard');
  assert.equal(app?.appid, id, `Unexpected AppGallery ID for ${slug}`);
  assert.ok(Object.hasOwn(packages, slug), `Missing Android package for ${slug}`);
  assert.equal(app.package, packages[slug], `Unexpected Android package for ${slug}`);
  assert.ok(typeof app.name === 'string' && app.name.trim(), `Missing title for ${id}`);
  const name = app.name.trim();
  if (en) assert.match(name, /[A-Za-z]/, `Missing English title for ${id}`);
  const catalogName = en ? titleEn : title;
  const images = section('detailscreencard')?.images;
  assert.ok(Array.isArray(images) && images.length > 0 && images.length <= 30, `Invalid screenshots for ${id}`);
  const renamed = name.toLowerCase() !== catalogName.toLowerCase();
  return { name, renamed, media: { id, icon: app.icon, images } };
}
