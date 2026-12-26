// Reader-asset / revenue routes guard (2026-12-22):
// article-end strip, site-income routes (incl. board and music
// below-results), and top / site-directory entrances must keep the
// note membership, YouTube and X links with journey measurement.
// The note link intentionally points at the profile page (where the
// membership is joined from) until a dedicated membership URL exists.
import fs from 'node:fs';
import assert from 'node:assert';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const contact = read('site-contact.js');
const income = read('site-income.js');
const top = read('index.html');
const sites = read('sites/index.html');

const destinations = [
  ['https://note.com/anim3r0n', 'note_membership'],
  ['https://www.youtube.com/@njirogame', 'youtube_subscribe'],
  ['https://x.com/an1m3r0', 'x_follow'],
];
for (const [url, action] of destinations) {
  assert.ok(contact.includes(url) && contact.includes(`data-journey-action="${action}"`),
    `article-end strip keeps ${action}`);
  assert.ok(top.includes(url) && top.includes(`data-journey-action="${action}"`),
    `top page keeps ${action}`);
  assert.ok(sites.includes(url) && sites.includes(`data-journey-action="${action}"`),
    `site directory keeps ${action}`);
}
assert.ok(contact.includes("reader.className = 'nj-reader'"), 'reader strip exists');
assert.ok(contact.includes('疑問のつづき'), 'membership name is shown');
for (const site of ['article', 'music', 'board', 'research']) {
  const line = income.split('\n').find((l) => l.trimStart().startsWith(site + ':['));
  assert.ok(line, `routes.${site} exists`);
  for (const [, action] of destinations) {
    assert.ok(line.includes(`'${action}'`), `routes.${site} keeps ${action}`);
  }
}
assert.ok(income.includes("document.getElementById('song-output')"),
  'music routes render below the search results');
assert.ok(income.includes('dataset.nekoRouteAfter'), 'music below-results section is marked');
// v11 puts #song-output inside the search card; a second copy above main
// read as a duplicate box, so music must place the section only once.
assert.ok(!income.includes('cloneNode'), 'music routes are not duplicated via clone');
assert.ok(income.includes("document.querySelector('.board-footer')"),
  'board routes render before the board footer');
console.log('revenue-routes: ok');
