import {traffic,limits} from './cadence.mjs';
import {edition,compose,reserve} from './residents.mjs';
import {SaxesParser} from 'saxes';
import {grow,checkSource} from './topics.mjs';

const SOURCES = [
  ['Google ニュース', 'https://news.google.com/rss?hl=ja&gl=JP&ceid=JP:ja'],
  ['NHK', 'https://www.nhk.or.jp/rss/news/cat0.xml'],
  ['Yahoo!ニュース', 'https://news.yahoo.co.jp/rss/topics/top-picks.xml'],
  ['毎日新聞', 'https://mainichi.jp/rss/etc/mainichi-flash.rss'],
  ['Yahoo!ニュース（経済）', 'https://news.yahoo.co.jp/rss/topics/business.xml'],
  ['Yahoo!ニュース（スポーツ）', 'https://news.yahoo.co.jp/rss/topics/sports.xml'],
  ['Yahoo!ニュース（科学）', 'https://news.yahoo.co.jp/rss/topics/science.xml'],
  ['ITmedia NEWS', 'https://rss.itmedia.co.jp/rss/2.0/news_bursts.xml'],
  ['PC Watch', 'https://pc.watch.impress.co.jp/data/rss/1.0/pcw/feed.rdf'],
  ['GAME Watch', 'https://game.watch.impress.co.jp/data/rss/1.0/gmw/feed.rdf'],
  ['4Gamer', 'https://www.4gamer.net/rss/index.xml'],
  ['GIGAZINE', 'https://gigazine.net/news/rss_2.0/'],
  ['くるまのニュース', 'https://kuruma-news.jp/feed'],
  ['BBC News', 'https://feeds.bbci.co.uk/news/world/rss.xml', 'en'],
  ['UN News', 'https://news.un.org/feed/subscribe/en/news/all/rss.xml', 'en'],
  ['NASA', 'https://www.nasa.gov/news-release/feed/', 'en'],
];
const MAX_AGE = 36 * 60 * 60 * 1000;
const MAX_BYTES = 500_000;
const STORAGE_KEY = 'latest';
const CANDIDATE_LIMIT = 60;
const ENGLISH_LIMIT = 30;
const RESERVED_PER_SOURCE = 3;
const DUBLIN_CORE = 'http://purl.org/dc/elements/1.1/';

function readItems(xml, source, now, language) {
  const parser = new SaxesParser({xmlns:true});
  const items = [];
  let depth = 0, itemDepth = 0, field, item;
  parser.on('doctype', () => { throw Error('Unexpected RSS doctype'); });
  parser.on('opentag', ({local, uri}) => {
    depth++;
    if (local === 'item' && !item) {
      item = {};
      itemDepth = depth;
    } else if (item && depth === itemDepth + 1) {
      if (['title','link','pubDate'].includes(local) || (local === 'date' && uri === DUBLIN_CORE)) {
        field = local;
        item[field] = '';
      }
    }
  });
  function append(value) { if (field) item[field] += value; }
  parser.on('text', append);
  parser.on('cdata', append);
  parser.on('closetag', () => {
    if (depth === itemDepth + 1) field = undefined;
    if (item && depth === itemDepth) {
      const title = item.title?.replace(/\s+/g, ' ').trim().slice(0,240);
      const time = Date.parse(item.pubDate || item.date);
      if (title && time <= now && now - time <= MAX_AGE && item.link?.length <= 2500) {
        try {
          const url = new URL(item.link.trim());
          if (url.protocol === 'https:' && !url.username && !url.password) {
            url.hash = '';
            items.push({title, url:url.href, source, published_at:new Date(time).toISOString(), ...(language ? {language} : {})});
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

async function readSource([source, url, language], now, get) {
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
    return readItems(xml + decoder.decode(), source, now, language);
  } finally { reader.releaseLock(); }
}

const newestFirst = (a,b) => b.published_at.localeCompare(a.published_at);

export async function collectStudioNews(now, get = fetch, pool) {
  const results = await Promise.allSettled(SOURCES.map(entry => readSource(entry,now,get)));
  const items = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
  if (!items.length) throw Error('No recent RSS articles found');

  const isGoogle = item => item.source === 'Google ニュース';
  const links = new Set(), titles = new Set();
  const unique = items.sort((a,b) => Number(isGoogle(a)) - Number(isGoogle(b)) || newestFirst(a,b)).filter(item => {
    const url = new URL(item.url);
    if (url.hostname === 'news.yahoo.co.jp' && url.pathname.startsWith('/pickup/')) url.searchParams.delete('source');
    const title = (isGoogle(item) ? item.title.replace(/\s+-\s+[^-]+$/, '') : item.title)
      .normalize('NFKC').replace(/\s+/g, '').toLowerCase();
    if (links.has(url.href) || titles.has(title)) return false;
    links.add(url.href);
    titles.add(title);
    return true;
  }).sort(newestFirst);
  if(pool)pool.push(...unique.filter(item=>!item.language));
  return selectCandidates(unique.filter(item=>!item.language), CANDIDATE_LIMIT)
    .concat(selectCandidates(unique.filter(item=>item.language==='en'), ENGLISH_LIMIT)).sort(newestFirst);
}

function selectCandidates(items, limit) {
  // Keep quieter feeds represented when a high-volume feed publishes many headlines.
  const perSource = new Map(), reserved = [], extra = [];
  for (const item of items) {
    const count = perSource.get(item.source) || 0;
    (count < RESERVED_PER_SOURCE ? reserved : extra).push(item);
    perSource.set(item.source, count + 1);
  }
  return reserved.concat(extra).slice(0, limit);
}

const stub = env => env.STUDIO_NEWS.get(env.STUDIO_NEWS.idFromName('latest'));
const publicHeaders = {'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};

export async function topicResponse(env,id,preview=false){
  return stub(env).fetch('https://studio-news.internal/topics/'+id,{headers:{'X-Resident-Preview':preview?'1':'0'}});
}
export async function boardStatusResponse(env) {
  const res = await stub(env).fetch('https://studio-news.internal/status');
  return new Response(res.body,{status:res.status,headers:{...publicHeaders,'Content-Type':'application/json; charset=utf-8'}});
}
export async function studioNewsResponse(request, env) {
  if (request.method !== 'GET') return new Response(null,{status:405,headers:{...publicHeaders,Allow:'GET'}});
  const stored = await stub(env).fetch('https://studio-news.internal/latest');
  return new Response(stored.body,{
    status:stored.status,
    headers:{...publicHeaders,'Content-Type':'application/json; charset=utf-8'},
  });
}

export async function manualGenerateTopic(env) {
  const response = await stub(env).fetch('https://studio-news.internal/manual-generate',{method:'POST'});
  return new Response(response.body,{status:response.status,headers:{...publicHeaders,'Content-Type':'application/json; charset=utf-8'}});
}

export async function scheduleStudioNews(event, env) {
  const response = await stub(env).fetch('https://studio-news.internal/collect',{
    method:'POST',body:String(event.scheduledTime),
  });
  if (!response.ok) throw Error('Studio news collection failed: ' + response.status);
}

export class StudioNews {
  constructor(ctx,env) { this.ai=env?.AI; this.metrics=env?.BOARD_METRICS; this.storage = ctx.storage; }

  async testEdition(get=fetch){
    // Validate a new generator once, without publishing or consuming a topic slot.
    const probe='residents-check-52-v6';
    if(!this.ai||await this.storage.get(probe))return;
    const item=(await this.storage.get('topics-state'))?.recent?.[0];
    if(!item||!item.url||!item.headline)return;
    const {headline}=item;
    const excerpt=await checkSource(item,get);
    if(!excerpt)return;
    const day=Math.floor(Date.now()/86400000),hold=reserve(headline,excerpt,52,true);
    if(!this.ai||!await this.storage.transaction(async tx=>{
      if(await tx.get(probe))return false;
      const b=await tx.get('editor-budget');
      if(b?.day!==day||b.spent+hold+1500>limits.neurons)return false;
      await tx.put('editor-budget',{...b,spent:b.spent+hold});
      await tx.put(probe,'pending');return true;
    }))return;
    let cost=hold,status;
    try{
      const rows=await compose(this.ai,headline,excerpt,c=>{cost=c},{min:50,target:52,hot:true});
      status='validated-'+(rows.length+1)+'-speakers-'+new Set(rows.map(r=>r[0])).size+'-refs-'+rows.filter(r=>r[1].includes('>>')).length;
    }catch(e){
      status=/^(length|sequence|content|quote|too-long|duplicate|anchor|dialogue(-[a-z-]+)?|empty)$/.test(e.message)?e.message:'inference-error';
    }
    await this.storage.transaction(async tx=>{
      const b=await tx.get('editor-budget');
      if(b?.day===day)await tx.put('editor-budget',{...b,spent:b.spent-hold+cost,probeCost:(b.probeCost||0)+cost});
      await tx.put(probe,status+'-cost-'+cost);
    });
  }
  async fetch(request) {
    if (request.method === 'GET') {
      const path=new URL(request.url).pathname;
      if(path==='/status'){
        const state=await this.storage.get('topics-state');
        const budget=await this.storage.get('editor-budget');
        const decision=state?.decision||(state?.checked?{at:state.checked,outcome:'screened-out',reason:(state.checks||[]).join(',')||'unknown',next:state.next||0}:null);
        return Response.json({decision,next:state?.next||0,cadence:state?.cadence||null,
          budget:budget?{day:budget.day,used:budget.used||0,published:budget.published||0,spent:budget.spent||0}:null});
      }
      if(path==='/topics/index'){
        const state=await this.storage.get('topics-state');
        const ids=(state?.recent||[]).map(t=>'topic:'+t.id);
        if(!ids.length)return Response.json([]);
        const entries=await this.storage.get(ids);
        return Response.json(ids.map(k=>edition(entries.get(k))).filter(Boolean).map(t=>({
          title:t.threadTitle||t.headline,fc:t.id,gh:t.id,news:true,
          tags:[t.subject||'',t.source||''],rows:[[1,'電脳記者',t.headline],...(t.residents||[]).map((r,i)=>[i+2,'名無しさん',r[1]])]
        })));
      }
      if(path==='/topics/'){
        if(request.headers.get('X-Resident-Preview')==='1')await this.testEdition();
        const state=await this.storage.get('topics-state');
        return Response.json((state?.recent||[]).map(t=>edition(t,true)),{headers:{
          'X-Resident-Test':await this.storage.get('residents-check-52-v6')||'waiting',
          'X-Topic-Cadence':JSON.stringify(state?.cadence||{}),
          'X-Topic-Budget':JSON.stringify(await this.storage.get('editor-budget')||{}),
          'X-Topic-Check':state?.checks?.join(',')||(state?.checked?'no-candidates':'pending'),
          'X-Topic-Next':String(state?.next||0)
        }});
      }
      if(path.startsWith('/topics/')){
        const topic=edition(await this.storage.get('topic:'+path.split('/').pop()));
        return Response.json(topic||null,{status:topic?200:404});
      }
      const latest = await this.storage.get(STORAGE_KEY);
      return latest ? Response.json(latest) : Response.json({error:'Waiting for scheduled collection'},{status:503});
    }
    if (new URL(request.url).pathname === '/manual-generate') {
      const pool=[];
      await collectStudioNews(Date.now(),fetch,pool);
      await grow(this.storage,pool,Date.now(),fetch,this.ai,await traffic(this.metrics),true);
      const state=await this.storage.get('topics-state');
      const budget=await this.storage.get('editor-budget');
      return Response.json({decision:state?.decision||null,next:state?.next||0,
        latest:state?.recent?.[0]?{id:state.recent[0].id,headline:state.recent[0].headline,count:state.recent[0].count}:null,
        budget:budget?{used:budget.used||0,published:budget.published||0,spent:budget.spent||0}:null});
    }
    const scheduled = Number(await request.text());
    const now = Date.now();
    if (!Number.isSafeInteger(scheduled) || scheduled <= 0 || scheduled > now + 60_000) return new Response(null,{status:400});
    const previous = await this.storage.get(STORAGE_KEY);
    if (Date.parse(previous?.scheduled_at) >= scheduled) return new Response(null,{status:204});

    const pool=[];
    const items = await collectStudioNews(now,fetch,pool);
    await this.storage.transaction(async storage => {
      const latest = await storage.get(STORAGE_KEY);
      if (Date.parse(latest?.scheduled_at) >= scheduled) return;
      await storage.put(STORAGE_KEY,{
        scheduled_at:new Date(scheduled).toISOString(), updated_at:new Date().toISOString(),
        max_age_hours:36, count:items.length, items,
      });
    });
    try{await grow(this.storage,pool,Date.now(),fetch,this.ai,await traffic(this.metrics))}catch(e){console.error('topic update failed',e.name)}
    return new Response(null,{status:204});
  }
}
