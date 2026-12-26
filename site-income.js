(function () {
 'use strict';
 const source = document.currentScript;
 if (!source) return;
 const base = new URL('.', source.src);
 const site = source.dataset.site;
 const analyticsOnly = source.hasAttribute('data-analytics-only');
 const eventsOnly = source.hasAttribute('data-events-only');
 const id = 'G-JJ59JV8FLB';
 const fc2 = /\.fc2\.(net|com)$/.test(location.hostname);
 const parameters = new URLSearchParams(location.search);
 const ref = parameters.get('ref');
 const boardSource = ['fc2-board','github-board'].includes(ref) ? ref : '';
 const origin = boardSource || (fc2 ? 'fc2-' + site : (location.hostname==='animer0n.blog.jp' ? 'livedoor-' : 'github-') + site);
 const hasSiteLinks = !analyticsOnly || ['dougubako','rekishiita'].includes(site);
 const route = parameters.get('via');
 const medium = parameters.get('utm_medium');
 const sourceName = parameters.get('utm_source');
 const campaign = parameters.get('utm_campaign');
 const social = medium === 'social' && sourceName === 'x' && ['profile','article','guide'].includes(campaign);
 const via = ['board-home','board-thread','buying-guide'].includes(route) ? route : '';
 const boardPage = (url) => {
  const fc2Thread = /\.fc2\.(net|com)$/.test(url.hostname) &&
    url.pathname.match(/^\/blog-entry-(\d+)\.html$/);
  const githubBoard = url.origin === base.origin && url.pathname === new URL('board/', base).pathname;
  const thread = githubBoard ? url.searchParams.get('thread') : '';
  const board = githubBoard ? url.searchParams.get('board') : '';
  const suffix = /^\d+$/.test(thread || '') ? '?thread=' + thread :
    /^\d+$/.test(board || '') ? '?board=' + board :
    githubBoard && url.searchParams.get('archive') === '1' ? '?archive=1' : '';
  return {
   url: url.origin + url.pathname + suffix,
   threadId: fc2Thread ? fc2Thread[1] : suffix.startsWith('?thread=') ? thread : ''
  };
 };
 const currentPage = boardPage(new URL(location.href));
 const comparisonLabels = {
  '16180626': '買い替える部品・構成例を見る',
  '16181190': '比較に使った新品GPUを見る',
  '16178973': '録画用SSDの候補を見る',
 };
 const comparisonId = location.pathname.match(/\/(?:managed-ld-)?(16180626|16181190|16178973)\.html$/)?.[1];
 const comparison = Boolean(comparisonId);
 function affiliatePartner(host) {
  return /(^|\.)amazon\.co\.jp$|^(?:amzn\.to|amzn\.asia|link\.amazon)$/.test(host) ? 'amazon'
    : /(^|\.)a8\.net$/.test(host) ? 'a8' : /(^|\.)moshimo\.com$/.test(host) ? 'moshimo'
      : host === 'coconala.com' ? 'coconala' : '';
 }
 const productCards = '.amazon,.nekojiro-amazon-card,.neko-ssd-product,#buying-options';
 const article = comparison ? document.querySelector('.reading-body > article,.article-body-inner,.entry-body,.reading-body') : null;
 const usedInventory = comparisonId === '16181190' && article && [...article.querySelectorAll('a[href]')].find(link =>
  link.hostname === 'www.janpara.co.jp' && link.pathname === '/sale/search/result/' &&
  link.textContent?.trim() === 'じゃんぱらで中古RTX 5060の在庫を見る');
 function productLinks() {
  const cards = [...document.querySelectorAll(productCards)].filter(card => [...card.querySelectorAll('a[href]')]
    .some(anchor => affiliatePartner(anchor.hostname)==='amazon'));
  if (!article) return cards;
  const offers = new Set();
  for (const link of article.querySelectorAll('a[href]')) {
   if (affiliatePartner(link.hostname)!=='amazon') continue;
   const card = link.closest(productCards);
   if (card) offers.add(card);
   else if (link.querySelector('img') || /\/(?:dp|gp\/product)\//i.test(link.pathname)) offers.add(link);
  }
  return [...offers];
 }
 const products = ['article','buying-guide','research'].includes(site) || comparison ? productLinks() : [];
 // Review visits can be muted for one tab or for this browser on the current origin.
 const measurement = parameters.get('neko_measure');
 const key = 'nekojiro-measurement-muted';
 let muteMeasurement = measurement === 'off' || measurement === 'owner';
 try {
  if (measurement === 'owner') localStorage.setItem(key,'1');
  if (measurement === 'on') localStorage.removeItem(key);
  if (measurement !== 'on') muteMeasurement ||= localStorage.getItem(key) === '1';
 } catch {}
 try {
  if (measurement === 'off') sessionStorage.setItem(key,'1');
  if (measurement === 'on') sessionStorage.removeItem(key);
  if (measurement !== 'on') muteMeasurement ||= sessionStorage.getItem(key) === '1';
 } catch {}
 if (navigator.webdriver === true || window.top !== window || /bot\b|crawler|spider|headless/i.test(navigator.userAgent || '')) muteMeasurement = true;
 if (muteMeasurement) window['ga-disable-' + id] = true;
 // Microsoft Clarity (free) on major GitHub pages only. Same mute rules as
 // GA4: review access (?neko_measure=off/owner, stored mute), automated
 // browsers, GPC/DNT never load it. Board post bodies, comments and form
 // fields are masked before the tag loads and as they are added.
 if (!muteMeasurement && !window.__nekoClarityLoaded &&
     location.hostname === 'algy-design99.github.io' &&
     ['home','research','board','music','portfolio','sites'].includes(site) &&
     navigator.globalPrivacyControl !== true && navigator.doNotTrack !== '1') {
  window.__nekoClarityLoaded = true;
  const mask = root => {
   root.querySelectorAll?.('#neko-original-posts,#neko-comment-list,#board-live-comments,.board-thread-content,form,input,textarea,select,[contenteditable="true"]')
    .forEach(el => el.setAttribute('data-clarity-mask','true'));
  };
  mask(document);
  if (site === 'board' && window.MutationObserver) {
   new MutationObserver(records => records.forEach(r => r.addedNodes.forEach(n => {
    if (n.nodeType === 1) { mask(n); if (n.matches?.('form,input,textarea,select')) n.setAttribute('data-clarity-mask','true'); }
   }))).observe(document.documentElement,{childList:true,subtree:true});
  }
  window.clarity = window.clarity || function () {
   (window.clarity.q = window.clarity.q || []).push(arguments);
  };
  window.clarity('consentv2',{ad_Storage:'denied',analytics_Storage:'granted'});
  const clarityScript = document.createElement('script');
  clarityScript.async = true;
  clarityScript.src = 'https://www.clarity.ms/tag/zwlv70wlu1';
  document.head.append(clarityScript);
 }
 if (!muteMeasurement && !window.__nekoGaLoaded && navigator.globalPrivacyControl !== true && navigator.doNotTrack !== '1') {
  window.__nekoGaLoaded = true;
  window.dataLayer = window.dataLayer || [];
  const tag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag = tag;
  tag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  tag('js',new Date());
  let pageReferrer = '';
  try { if (document.referrer) pageReferrer = new URL(document.referrer).origin; } catch {}
  // Exactly one page_view per page: the explicit event below (with
  // site_section/entry_source and a query-free page_location). The config
  // automatic page_view stays off for every variant, analytics-only
  // included. NOTE: GA4 enhanced measurement "Page views" (page loads +
  // history changes) must also be OFF in the GA4 admin data-stream
  // settings; while it is on, gtag.js embeds an __ccd_em_page_view tag
  // that sends a second, parameter-less page_view (live dl, query string
  // included) ignoring send_page_view:false. Verified on the wire
  // 2026-12-22: config-only with send_page_view:false still emitted one
  // ep-less page_view (gtm fragment za208 vs za200 for explicit events).
  tag('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,
   content_group:site,
   linker:{domains:['algy-design99.github.io','animer0n.blog.jp','jig0u.fc2.net']},
   ...(analyticsOnly ? {page_location:currentPage.url,page_referrer:pageReferrer} : {}),
   ...(social ? {campaign_source:sourceName,campaign_medium:medium,campaign_name:campaign} : {})});
  const context = {site_section:site,entry_source:social ? 'x-'+campaign : origin,entry_route:via,page_location:currentPage.url,page_referrer:pageReferrer,
   ...(site === 'board' && currentPage.threadId ? {source_thread_id:currentPage.threadId} : {})};
  const pendingClickKey = 'nekojiro-pending-thread-click';
  try {
   const saved = JSON.parse(sessionStorage.getItem(pendingClickKey));
   sessionStorage.removeItem(pendingClickKey);
   if (saved?.event?.link_url === currentPage.url && Date.now() - saved.at < 30000) {
    tag('event','thread_link_click',saved.event);
   }
  } catch {}
  if (!eventsOnly) tag('event','page_view',context);
  const stage = comparison ? 'comparison_article_view' : ({
   portfolio:'service_page_view', contact:'contact_page_view', 'buying-guide':'comparison_guide_view',
  })[site];
  if (stage) tag('event',stage,context);
  let offerSeen = false;
  let comparisonClick = false;
  let inventoryClick = false;
  const recordOffer = () => {
   if (offerSeen) return;
   offerSeen = true;
   tag('event','product_offer_view',context);
  };
  if (products.length && 'IntersectionObserver' in window) {
   const offers=new IntersectionObserver(entries => {
    if (!entries.some(entry=>entry.isIntersecting && (entry.intersectionRatio ?? 0) >= 0.15)) return;
    recordOffer();
    offers.disconnect();
   },{threshold:0.15});
   products.forEach(card=>offers.observe(card));
  }
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.append(script);
  if (site === 'board' && currentPage.threadId && 'IntersectionObserver' in window) {
   const body = document.getElementById('neko-original-posts');
   const comments = document.getElementById('neko-comments');
   const seen = new Set();
   let lastReply;
   const record = (event) => {
    if (seen.has(event)) return;
    seen.add(event);
    tag('event',event,context);
   };
   const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
     if (!entry.isIntersecting) continue;
     if (entry.target === lastReply) record('thread_last_reply_reached');
     if (entry.target === comments) record('thread_comments_reached');
     observer.unobserve(entry.target);
    }
   });
   const observeLastReply = () => {
    if (!body || seen.has('thread_last_reply_reached')) return;
    const replies = body.querySelectorAll('.res,[id^="res"],[id^="neko-res-"]');
    const next = replies[replies.length - 1];
    if (!next || next === lastReply) return;
    if (lastReply) observer.unobserve(lastReply);
    lastReply = next;
    observer.observe(lastReply);
   };
   if (body) {
    observeLastReply();
    if (!lastReply) {
     const updates = new MutationObserver(() => {
      observeLastReply();
      if (lastReply) updates.disconnect();
     });
     updates.observe(body,{childList:true,subtree:true});
    }
   }
   if (comments) {
    observer.observe(comments);
    comments.addEventListener('focusin',event => {
     if (event.target.matches('textarea')) record('thread_comment_input_start');
    });
   }
  }
  document.addEventListener('click',event => {
   const a = event.target.closest?.('a[href]');
   if (!a) return;
   const target = new URL(a.href, location.href);
   if (a === usedInventory && !inventoryClick) {
    inventoryClick = true;
    tag('event','comparison_used_inventory_click',{...context,link_domain:target.hostname});
   }
   const journeyAction = a.dataset.journeyAction;
   if (/^[a-z][a-z0-9_]{1,45}$/.test(journeyAction || '')) {
    tag('event','journey_click',{...context,journey_action:journeyAction,link_domain:target.hostname});
    if (journeyAction.startsWith('consult_')) tag('event','contact_intent_click',context);
    if (journeyAction === 'contact_form_open') tag('event','contact_form_open',context);
   }
   if (currentPage.threadId && site === 'board' && /^https?:$/.test(target.protocol)) {
    const destination = boardPage(target);
    if (destination.url !== currentPage.url) {
     const clickData = {
      ...context,
      link_url:destination.url,link_domain:target.hostname,
      outbound:target.origin !== location.origin
     };
     const nextPageUsesTag = target.origin === location.origin &&
       (fc2 || target.pathname === new URL('board/', base).pathname);
     const ordinaryClick = !event.defaultPrevented && event.button === 0 &&
       !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey &&
       (!a.target || a.target === '_self') && !a.hasAttribute('download');
     let sendFromNextPage = false;
     if (nextPageUsesTag && ordinaryClick) {
      try {
       sessionStorage.setItem(pendingClickKey,JSON.stringify({at:Date.now(),event:clickData}));
       sendFromNextPage = true;
      } catch {}
     }
     if (!sendFromNextPage) tag('event','thread_link_click',clickData);
    }
   }
   const partner = affiliatePartner(a.hostname.toLowerCase());
   if (partner) {
    const productId=partner==='amazon' ? target.pathname.match(/\/(?:dp|gp\/product)\/([a-z0-9]{10})(?:\/|$)/i)?.[1] : '';
    const inOffer = products.some(offer => offer === a || offer.contains(a));
    const placement=a.closest(productCards) || inOffer ? 'product_card' : 'editorial_link';
    const productContext = {...context,partner,placement,...(productId ? {product_id:productId.toUpperCase()} : {})};
    tag('event','affiliate_click',productContext);
    if (partner==='amazon' && !comparison) tag('event','amazon_product_click',productContext);
    if (partner==='amazon' && comparison && inOffer && !comparisonClick) {
     // A product interaction also establishes exposure if the observer has not fired yet.
     recordOffer();
     comparisonClick = true;
     tag('event','amazon_product_click',productContext);
    }
    if (partner==='coconala') tag('event','service_marketplace_click',context);
   }
   else if (a.closest('[data-neko-route],.board-guides') || a.classList.contains('cta') && site==='buying-guide') {
    tag('event','guide_click',{...context,destination:a.pathname});
   }
  });
 }
 if (comparison) {
  const heading=document.querySelector('.reading-header h1,.reading-sheet h1[itemprop="headline"],h1.article-title,h1.entry-title');
  const first=products.find(card=>article?.contains(card));
  if (first && heading && !document.querySelector('[data-comparison-shortcut]')) {
   const mark=document.createElement('span');
   mark.id='neko-product-options';
   first.before(mark);
   const shortcut=document.createElement('p');
   shortcut.dataset.comparisonShortcut='';
   shortcut.className='neko-purchase-shortcut';
   const link=document.createElement('a');
   link.href='#neko-product-options';
   link.textContent=comparisonLabels[comparisonId];
   link.dataset.journeyAction='product_options_jump';
   shortcut.append(link, '（広告リンクを含みます）');
   if (usedInventory) {
    usedInventory.id ||= 'neko-used-inventory';
    const inventoryShortcut = document.createElement('a');
    inventoryShortcut.href = '#'+usedInventory.id;
    inventoryShortcut.textContent = '中古の在庫リンクを見る';
    inventoryShortcut.dataset.journeyAction = 'used_inventory_jump';
    shortcut.append(' ／ ',inventoryShortcut);
   }
   heading.after(shortcut);
  }
 }
 if (!hasSiteLinks || eventsOnly) return;
 if (site === 'buying-guide' && boardSource) {
  for (const link of document.querySelectorAll('.cta[href]')) {
   const target = new URL(link.href);
   if (target.origin !== location.origin || !target.pathname.startsWith(new URL('research/',base).pathname)) continue;
   target.searchParams.set('ref',boardSource);
   target.searchParams.set('via','buying-guide');
   link.href = target.href;
  }
 }

 // One insertion point for the circulation blocks below: immediately
 // before the page footer, wherever that footer lives (inside .wrap,
 // inside #bbs, or a direct child of body). Previously the share strip
 // only recognised a body-level footer and fell back to the end of body
 // (below the footer, outside the wrap), while the route section used a
 // different rule, so the two blocks landed in different places per page.
 function pageFooter() {
  return document.querySelector('.board-footer') ||
   [...document.querySelectorAll('.site-footer,.site-foot,.footer,#footer,#bbs-footer')]
    .find(e => !e.closest('article')) ||
   [...document.querySelectorAll('footer')].filter(e => !e.closest('article')).pop() ||
   null;
 }
 function insertBeforeFooter(element) {
  const footer = pageFooter();
  if (footer) footer.before(element);
  else (document.querySelector('main') || document.body).append(element);
 }

 // Share + next-question circulation (buzz-ready): X share and research/board/music cross-links.
 if (['article','research','board','music','portfolio','home','sites'].includes(site) && !document.querySelector('[data-neko-share]')) {
  const share=document.createElement('nav');share.dataset.nekoShare='';share.setAttribute('aria-label','シェアと次の一問');
  const clean=new URL(location.href);clean.searchParams.delete('neko_measure');
  const x=document.createElement('a');
  x.href='https://twitter.com/intent/tweet?text='+encodeURIComponent(document.title)+'&url='+encodeURIComponent(clean.href);
  x.target='_blank';x.rel='noopener noreferrer';x.textContent='Xでシェア';x.dataset.journeyAction='share_x';
  const next=document.createElement('a');next.href=new URL('research/',base).href;next.textContent='次の一問を探す';next.dataset.journeyAction='next_question';
  const board=document.createElement('a');board.href=new URL('board/',base).href;board.textContent='掲示板をのぞく';board.dataset.journeyAction='circulation_board';
  const music=document.createElement('a');music.href=new URL('music/',base).href;music.textContent='気分で曲を探す';music.dataset.journeyAction='circulation_music';
  share.append(x,next,board,music);
  share.style.cssText='display:flex;gap:10px;flex-wrap:wrap;justify-content:center;max-width:1000px;margin:20px auto;padding:12px 16px;font:15px/1.6 system-ui,sans-serif';
  share.querySelectorAll('a').forEach(a=>a.style.cssText='padding:6px 14px;border:1px solid #aabbb7;border-radius:999px;color:#164d67;text-decoration:none;background:#f4f8f6');
  insertBeforeFooter(share);
 }
 const routes = {
  article:[['買う前の比較ガイド','research/buying-guide.html'],['調査記事の制作相談','portfolio/#writing'],['noteメンバーシップ「疑問のつづき」','https://note.com/anim3r0n/membership','note_membership'],['YouTube「猫じろう調査室」を登録','https://www.youtube.com/@njirogame','youtube_subscribe'],['X @an1m3r0 をフォロー','https://x.com/an1m3r0','x_follow']],
  rekishiita:[['定期預金6.08％の背景を調査室で読む','research/archives/14981596.html'],['調査記事・記事制作のご相談','portfolio/#writing']],
  music:[['配信・録画機材の選び方','research/buying-guide.html#capture'],['音楽サイトの制作事例','portfolio/case-studies.html#music'],['noteメンバーシップ「疑問のつづき」','https://note.com/anim3r0n/membership','note_membership'],['YouTube「猫じろう調査室」を登録','https://www.youtube.com/@njirogame','youtube_subscribe'],['X @an1m3r0 をフォロー','https://x.com/an1m3r0','x_follow']],
  board:[['買う前の比較ガイド','research/buying-guide.html'],['noteメンバーシップ「疑問のつづき」','https://note.com/anim3r0n/membership','note_membership'],['YouTube「猫じろう調査室」を登録','https://www.youtube.com/@njirogame','youtube_subscribe'],['X @an1m3r0 をフォロー','https://x.com/an1m3r0','x_follow']],
  portfolio:[['制作の依頼・相談','https://coconala.com/services/4528114'],['猫じろう調査室の比較ガイド','research/buying-guide.html']],
  research:[['用途から探す・買う前の比較ガイド','research/buying-guide.html'],['noteメンバーシップ「疑問のつづき」','https://note.com/anim3r0n/membership','note_membership'],['YouTube「猫じろう調査室」を登録','https://www.youtube.com/@njirogame','youtube_subscribe'],['X @an1m3r0 をフォロー','https://x.com/an1m3r0','x_follow']],
  work:[['制作事例を見る','portfolio/'],['制作の依頼・相談','https://coconala.com/services/4528114']],
  food:[['手作り豆腐の仕組みと道具','research/archives/managed-1795609330614.html'],['お茶の歴史を読む','research/archives/15930697.html']],
  living:[['通販の価格と販売店を比較する','research/buying-guide.html#shopping']],
  travel:[['旅行・地域の記事を探す','research/'],['地域の記事制作のご相談','portfolio/#writing']],
  craft:[['制作事例を見る','portfolio/'],['道具を買う前の比較ガイド','research/buying-guide.html']],
  dougubako:[['配信・録画機材の選び方','research/buying-guide.html#capture'],['制作の依頼・相談','https://coconala.com/services/4528114']],
  kuronuma:[['黒沼幻司の関連スレッドを探す','board/?q=黒沼幻司'],['創作サイトの制作実績・ご相談','portfolio/']],
  home:[['用途から探す・買う前の比較ガイド','research/buying-guide.html'],['制作実績と依頼窓口','portfolio/']],
  sites:[['買う前の比較ガイド','research/buying-guide.html'],['制作実績と依頼窓口','portfolio/']],
  news:[['猫じろう情報局を見る','signal/'],['ニュースサイトの制作事例','portfolio/case-studies.html#signal']]
 };
 if (!routes[site] || document.querySelector('[data-neko-route]') || ['home','sites'].includes(site) ||
    (site==='portfolio' && document.getElementById('selected'))) return;
 const section = document.createElement('nav');
 section.dataset.nekoRoute = '';
 section.setAttribute('aria-label','関連記事と制作実績');
 const heading = document.createElement('h2');
 heading.textContent = '関連記事・制作実績';
 const list = document.createElement('ul');
 for (const [label,path,action] of routes[site]) {
  const url = new URL(path,base);
  if (boardSource && path === 'research/buying-guide.html') {
   url.searchParams.set('ref',boardSource);
   if (via) url.searchParams.set('via',via);
  }
  const a = document.createElement('a');
  const item = document.createElement('li');
  a.href = url.href;
  a.textContent = label;
  if (action) {
   a.dataset.journeyAction = action;
   a.target = '_blank';
   a.rel = 'noopener noreferrer';
  }
  if (url.hostname === 'coconala.com') a.textContent += '（外部サービス）';
  item.append(a);
  list.append(item);
 }
 const disclosure = document.createElement('small');
 disclosure.textContent = 'リンク先の記事やサービスには広告・アフィリエイトリンクを含む場合があります。';
 section.append(heading,list,disclosure);
 section.style.cssText='box-sizing:border-box;max-width:1000px;margin:24px auto;padding:14px 18px;border:1px solid #aabbb7;border-radius:8px;background:#f4f8f6;color:#203b32;font:15px/1.6 system-ui,sans-serif';
 heading.style.cssText='font-size:17px;margin:0 0 6px;color:inherit';
 list.style.cssText='padding-left:1.3em;margin:0 0 6px';
 section.querySelectorAll('a').forEach(a=>a.style.color='#164d67');
 if (site === 'portfolio' && document.getElementById('works')) {
  const works = document.getElementById('works');
  const scope = document.getElementById('scope');
  const approach = document.getElementById('approach');
  const profile = document.getElementById('profile');
  const hero = document.querySelector('main .hero');
  if (hero && scope && works) {
   hero.after(scope,works);
   const previewData = [
    {key:'market', id:'economy', label:'株価', name:'TSUKASA MARKET DESK', question:'値動きとニュースを一度に見る', text:'価格、チャート、ヒートマップを同じ画面に。気になる動きがあれば、その場でニュースを開けます。'},
    {key:'news', id:'signal', label:'ニュース', name:'TSUKASA SIGNAL', question:'ニュース・天気・地震を行き来する', text:'国内外のニュース、天気、地震を分けて配置。位置の分かる情報は地図からも見られます。'},
    {key:'music', id:'music', label:'音楽', name:'TSUKASA MUSIC', question:'ランキングから次の一曲を探す', text:'聴かれている曲を一覧で見渡し、気になった曲から視聴先へ進めます。'}
   ];
   const panel = hero.querySelector('.intro-panel');
   const items = previewData.map(project => ({
    ...project, image: document.querySelector('#work-'+project.key+' .project-shot img')
   })).filter(project => project.image);
   if (panel && items.length) {
    hero.classList.add('portfolio-preview-hero');
    const styles = document.createElement('style');
    styles.textContent = [
     '.portfolio-preview-hero{gap:clamp(20px,4vw,55px)!important;padding:clamp(24px,5vw,62px) 0 30px!important;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr)!important}',
     '.portfolio-preview-hero h1{line-height:1.22!important;margin-bottom:12px!important}',
     '.portfolio-preview-hero .hero-link{margin-top:16px!important}',
     '.portfolio-preview{min-width:0;border-radius:18px;background:#142a26;color:#f4f8f6;padding:14px;box-shadow:0 14px 32px rgba(20,42,38,.18)}',
     '.portfolio-preview h2{font-size:15px;margin:0 0 10px;color:#fff}',
     '.portfolio-preview-buttons{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:10px}',
     '.portfolio-preview button{min-height:40px;padding:5px 12px;border:1px solid #78978d;border-radius:7px;background:transparent;color:#fff;font:inherit;cursor:pointer}',
     '.portfolio-preview button[aria-pressed=true]{background:#def0df;color:#16342b;font-weight:700}',
     '.portfolio-preview a:focus-visible,.portfolio-preview button:focus-visible{outline:2px solid #ffc861;outline-offset:2px}',
     '.portfolio-preview figure{margin:0;background:#0d1c19;border-radius:9px;overflow:hidden}',
     '.portfolio-preview img{display:block;width:100%;aspect-ratio:16/8;object-fit:cover;object-position:top}',
     '.portfolio-preview h3{font-size:18px;margin:10px 0 4px;color:#fff}',
     '.portfolio-preview p{font-size:13px;margin:0 0 10px;color:#e2eee8}',
     '.portfolio-preview-links{display:flex;gap:7px;flex-wrap:wrap}',
     '.portfolio-preview-links a{display:inline-flex;align-items:center;min-height:41px;padding:4px 10px;border-radius:6px;background:#ecf5ef;color:#18332a;font-weight:700;text-decoration:none}',
     '.portfolio-preview-links a:hover{text-decoration:underline}',
     '@media(max-width:740px){.portfolio-preview-hero{grid-template-columns:minmax(0,1fr)!important}.portfolio-preview img{aspect-ratio:16/9}}'
    ].join('');
    document.head.append(styles);
    hero.querySelector('#hero-title').textContent='作ったサイトを、触って見る。';
    hero.querySelector('.hero-lead').textContent='ニュースを追う、相場を見る、次の一曲を探す。実際に使える画面から、作れるものを確かめてください。';
    panel.className='portfolio-preview';
    panel.dataset.nekoRoute='';
    panel.setAttribute('aria-label','サイトのプレビュー');
    const title=document.createElement('h2');
    title.textContent='見たい画面を選ぶ';
    const buttons=document.createElement('div');
    buttons.className='portfolio-preview-buttons';
    const figure=document.createElement('figure');
    const image=document.createElement('img');
    figure.append(image);
    const caption=document.createElement('div');
    caption.setAttribute('aria-live','polite');
    const name=document.createElement('h3');
    const description=document.createElement('p');
    caption.append(name,description);
    const links=document.createElement('div');
    links.className='portfolio-preview-links';
    const open=document.createElement('a');
    open.textContent='公開サイトを開く';
    const details=document.createElement('a');
    details.textContent='制作事例を読む';
    links.append(open,details);
    panel.replaceChildren(title,buttons,figure,caption,links);
    function select(item) {
     for(const b of buttons.children)b.setAttribute('aria-pressed',String(b.value===item.id));
     image.src=item.image.getAttribute('src');
     image.alt=item.name+'の公開画面';
     name.textContent=item.question;
     description.textContent=item.text;
     open.href=new URL(item.id+'/',base).href;
     details.href=new URL('portfolio/case-studies.html#'+item.id,base).href;
    }
    for(const item of items){
     const button=document.createElement('button');
     button.type='button';
     button.value=item.id;
     button.textContent=item.label;
     button.addEventListener('click',()=>select(item));
     buttons.append(button);
    }
    select(items[0]);
   }

   if (approach && profile) profile.before(approach);
   document.querySelectorAll('main .section-head h2 > span, main .scope-no, main .hero .eyebrow').forEach(item=>item.hidden=true);
   const menu=document.querySelector('nav[aria-label="ページ内メニュー"]');
   if(menu)menu.replaceChildren(...[['できること','#scope'],['制作実績','#works'],['記事制作','#writing'],['プロフィール','#profile'],['依頼・相談','https://coconala.com/services/4528114']].map(([label,href])=>{
    const link=document.createElement('a');link.textContent=label;link.href=href;return link;
   }));
   const cta=document.createElement('a');
   cta.href='https://coconala.com/services/4528114';
   cta.textContent='依頼・相談';
   cta.className='hero-link';
   cta.style.marginInlineStart='12px';
   if (!document.getElementById('selected')) hero.querySelector('a[href="#works"]')?.after(cta);
   for(const [project,fragment] of [['market','economy'],['news','signal'],['music','music']]){
    const card=document.getElementById('work-'+project);
    if(!card)continue;
    const live = new URL(fragment+'/',base).href;
    for(const link of card.querySelectorAll('a[href*="/portfolio/'+project+'/"]'))link.href=live;
    const primary = [...card.querySelectorAll('a')].find(link=>link.href===live&&!link.classList.contains('project-shot'));
    const details = document.createElement('a');
    details.href=new URL('portfolio/case-studies.html#'+fragment,base).href;
    details.textContent='制作事例を見る';
    details.style.marginInlineStart='10px';
    if(primary)primary.after(details);
    else card.append(details);
   }
   disclosure.hidden=true;
   scope.after(section);
   heading.textContent='制作のご相談';
   section.setAttribute('aria-label','制作のご相談');
   list.lastElementChild?.remove();
   section.style.margin='0 0 22px';
   return;
  }
 }
 if (site === 'music') {
  const main = document.querySelector('main');
  if (main) {
   heading.textContent = '配信の道具・このサイトの制作事例';
   section.setAttribute('aria-label',heading.textContent);
   list.style.cssText='display:flex;gap:8px 18px;flex-wrap:wrap;list-style:none;padding:0;margin:0 0 4px';
   // Search is the main act on this page, so the routes sit once, under
   // the search results, where a listener who just found a song reaches
   // the end of the page flow. (v11 puts #song-output inside the search
   // card, so a second copy above main read as a duplicate.)
   const output = document.getElementById('song-output');
   if (output) {
    section.dataset.nekoRouteAfter = '';
    section.style.cssText+=';max-width:none;width:auto;margin:16px 0';
    output.after(section);
   } else {
    section.style.cssText+=';max-width:none;margin:12px auto;width:min(96%,1280px)';
    main.before(section);
   }
   return;
  }
 }
 insertBeforeFooter(section);
})();
