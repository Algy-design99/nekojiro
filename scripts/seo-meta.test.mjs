// Regression guard: generated articles must carry exactly one canonical
// (their own URL) and parseable JSON-LD. A template article's SEO meta once
// leaked into every managed article, pointing all canonicals at one page.
import { readdirSync, readFileSync } from 'node:fs';
const base = 'https://algy-design99.github.io/nekojiro/research/archives/';
let checked = 0, failures = [];
for (const name of readdirSync('research/archives')) {
  if (!name.endsWith('.html')) continue;
  if (!/^\d+\.html$/.test(name) && !/^managed-.+\.html$/.test(name)) continue;
  const html = readFileSync(`research/archives/${name}`, 'utf8');
  if (html.includes('content="noindex"')) continue; // alias redirect page
  checked++;
  const canonicals = [...html.matchAll(/rel="canonical" href="([^"]+)"/g)].map(m => m[1]);
  if (canonicals.length !== 1 || canonicals[0] !== base + name)
    failures.push(`${name}: canonical ${JSON.stringify(canonicals)}`);
  const descriptions = [...html.matchAll(/name="description"/g)].length;
  if (descriptions !== 1) failures.push(`${name}: ${descriptions} descriptions`);
  const ld = html.match(/application\/ld\+json" data-seo-jsonld>([\s\S]*?)<\/script>/);
  if (!ld) failures.push(`${name}: missing JSON-LD`);
  else { try { JSON.parse(ld[1]); } catch { failures.push(`${name}: invalid JSON-LD`); } }
}
if (failures.length) { console.error(failures.slice(0, 20).join('\n')); process.exit(1); }
console.log(`seo-meta.test.mjs: ${checked} articles OK`);
