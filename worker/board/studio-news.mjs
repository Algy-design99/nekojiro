import {SaxesParser} from 'saxes';

const SOURCES = [
  ['Google ニュース', 'https://news.google.com/rss?hl=ja&gl=JP&ceid=JP:ja'],
  ['NHK', 'https://www.nhk.or.jp/rss/news/cat0.xml'],
  ['Yahoo!ニュース', 'https://news.yahoo.co.jp/rss/topics/top-picks.xml'],
];
const MAX_AGE = 36 * 60 * 60 * 1000;
const MAX_BYTES = 500_000;
const STORAGE_KEY = 'latest';

function readItems(xml, source, now) {
  const parser = new SaxesParser();
  const items = [];
  let depth = 0, itemDepth = 0, field, item;
  parser.on('doctype', () => { throw Error('Unexpected RSS doctype'); });
  parser.on('opentag', ({name}) => {
    depth++;
    if (name === 'item' && !item) {
      item = {};
      itemDepth = depth;
    } else if (item && depth === itemDepth + 1 && ['title','link','pubDate'].includes(name)) {
      field = name;
      item[field] = '';
    }
  });
  function append(value) { if (field) item[field] += value; }
  parser.on('text', append);
  parser.on('cdata', append);
  parser.on('closetag', () => {
    if (depth === itemDepth + 1) field = undefined;
    if (item && depth === itemDepth) {
      const title = item.title?.replace(/\s+/g, ' ').trim().slice(0,240);
      const time = Date.parse(item.pubDate);
      if (title && time <= now && now - time <= MAX_AGE && item.link?.length <= 2500) {
        try {
          const url = new URL(item.link.trim());
          if (url.protocol === 'https:' && !url.username && !url.password) {
            url.hash = '';
            items.push({title, url:url.href, source, published_at:new Date(time).toISOString()});
          }
        } catch { /* Skip an invalid article link. */ }
      }
      item = undefined;
    }
    depth--;
  });
  parser.write(xml).close();
  return items;
}

async function readSource([source, url], now, get) {
  const response = await get(url, {
    headers:{Accept:'application/rss+xml, application/xml, text/xml'},
    signal:AbortSignal.timeout(10_000),
  });
  if (!response.ok || !response.body) throw Error(`${source}: HTTP ${response.status}`);
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let size = 0, xml = '';
  try {
    for (;;) {
      const {value,done} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw Error(`${source}: RSS too large`);
      }
      xml += decoder.decode(value,{stream:true});
    }
    return readItems(xml + decoder.decode(), source, now);
  } finally { reader.releaseLock(); }
}

export async function collectStudioNews(now, get = fetch) {
  const results = await Promise.allSettled(SOURCES.map(entry => readSource(entry,now,get)));
  const items = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
  if (!items.length) throw Error('No recent RSS articles found');
  const links = new Set(), titles = new Set();
  return items.sort((a,b) => b.published_at.localeCompare(a.published_at)).filter(item => {
    const title = item.title.normalize('NFKC').toLowerCase();
    if (links.has(item.url) || titles.has(title)) return false;
    links.add(item.url);
    titles.add(title);
    return true;
  }).slice(0,30);
}

const stub = env => env.STUDIO_NEWS.get(env.STUDIO_NEWS.idFromName('latest'));
const publicHeaders = {'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};

export async function studioNewsResponse(request, env) {
  if (request.method !== 'GET') return new Response(null,{status:405,headers:{...publicHeaders,Allow:'GET'}});
  const stored = await stub(env).fetch('https://studio-news.internal/latest');
  return new Response(stored.body,{
    status:stored.status,
    headers:{...publicHeaders,'Content-Type':'application/json; charset=utf-8'},
  });
}

export async function scheduleStudioNews(event, env) {
  const response = await stub(env).fetch('https://studio-news.internal/collect',{
    method:'POST',body:String(event.scheduledTime),
  });
  if (!response.ok) throw Error('Studio news collection failed: ' + response.status);
}

export class StudioNews {
  constructor(ctx) { this.storage = ctx.storage; }

  async fetch(request) {
    if (request.method === 'GET') {
      const latest = await this.storage.get(STORAGE_KEY);
      return latest ? Response.json(latest) : Response.json({error:'Waiting for scheduled collection'},{status:503});
    }
    const scheduled = Number(await request.text());
    const now = Date.now();
    if (!Number.isSafeInteger(scheduled) || scheduled <= 0 || scheduled > now + 60_000) return new Response(null,{status:400});
    const previous = await this.storage.get(STORAGE_KEY);
    if (Date.parse(previous?.scheduled_at) >= scheduled) return new Response(null,{status:204});

    const items = await collectStudioNews(now);
    await this.storage.transaction(async storage => {
      const latest = await storage.get(STORAGE_KEY);
      if (Date.parse(latest?.scheduled_at) >= scheduled) return;
      await storage.put(STORAGE_KEY,{
        scheduled_at:new Date(scheduled).toISOString(), updated_at:new Date().toISOString(),
        max_age_hours:36, count:items.length, items,
      });
    });
    return new Response(null,{status:204});
  }
}
