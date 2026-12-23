// Flash-of-unstyled-content guard for the shared scripts (2026-12-23):
// site-contact.js must not insert elements styled by its dynamically
// added stylesheets before those stylesheets arrive, and site-income.js
// must insert its circulation blocks at one unified point (immediately
// before the page footer) instead of per-page fallbacks that landed
// below the footer / outside the wrap.
import fs from 'node:fs';
import assert from 'node:assert';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const contact = read('site-contact.js');
const income = read('site-income.js');

// Contact/share elements wait for site-contact.css; a static, page-styled
// contact link only gets its href updated and stays immediate.
assert.ok(contact.includes('function loadStylesheet(href, marker)'),
  'stylesheet loader exists');
assert.ok(contact.includes("link.addEventListener('load', done"),
  'insertion waits for the stylesheet load event');
assert.ok(contact.includes('setTimeout(resolve, 1500)'),
  'controls still appear if the CSS cannot load');
const render = contact.slice(contact.indexOf('function render()'));
assert.ok(render.indexOf('updateStaticContact();') <
          render.indexOf('contactCss.then(() => {'),
  'static contact href updates before the CSS wait');
assert.ok(render.indexOf('contactCss.then(() => {') <
          render.indexOf('addShare('),
  'share elements are created only after site-contact.css arrives');
assert.ok(!contact.includes("style.href = 'https://algy-design99.github.io/nekojiro/site-contact.css';"),
  'no fire-and-forget dynamic stylesheet remains');

// The article bar / next / reader strip wait for edition.css too.
assert.ok(contact.includes('Promise.all([') &&
          contact.includes("loadStylesheet('https://algy-design99.github.io/nekojiro/edition.css?v=3'"),
  'article navigation waits for edition.css');

// Income circulation blocks share one insertion point.
assert.ok(income.includes('function insertBeforeFooter(element)'),
  'unified insertion helper exists');
assert.ok(income.includes('insertBeforeFooter(share);'),
  'share strip uses the unified insertion point');
assert.ok(income.includes('insertBeforeFooter(section);'),
  'route section uses the unified insertion point');
assert.ok(!income.includes('document.body.append(share)') &&
          !income.includes('document.body.append(section)'),
  'below-footer body-append fallbacks are gone');
assert.ok(income.includes("document.querySelector('.board-footer')"),
  'board routes still render before the board footer');

// site-seasons.css was referenced nowhere in the repository and is gone.
assert.ok(!fs.existsSync(new URL('../site-seasons.css', import.meta.url)),
  'dead site-seasons.css removed');
assert.ok(!contact.includes('site-seasons') && !income.includes('site-seasons'),
  'shared scripts do not reference site-seasons.css');

console.log('flash-common: ok');
