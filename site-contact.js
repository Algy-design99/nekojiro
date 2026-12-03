(() => {
  'use strict';

  const contactPage = 'https://algy-design99.github.io/nekojiro/portfolio/contact/';
  const path = location.pathname;
  const host = location.hostname;
  const root = host === 'algy-design99.github.io' && path.startsWith('/nekojiro/');
  const route = root ? path.slice('/nekojiro/'.length) : '';
  const board = root && /^board\/(?:index\.html)?$/.test(route);
  const history = /^\/nekojiro-rekishiita(?:\/|$)/.test(path);

  function publicURL(anchor = '') {
    const url = new URL(location.href);
    const allowed = new URLSearchParams();
    for (const key of ['thread', 'id', 'cat', 'category', 'board']) {
      const value = url.searchParams.get(key);
      if (value && /^[a-zA-Z0-9_.-]{1,80}$/.test(value)) allowed.set(key, value);
    }
    url.search = board || history ? allowed.toString() : '';
    url.hash = anchor;
    if (url.pathname.endsWith('/index.html')) url.pathname = url.pathname.slice(0, -10);
    return url;
  }

  function contactLink(label, url, topic = '') {
    const link = document.createElement('a');
    const dest = new URL(contactPage);
    dest.searchParams.set('from', url.href);
    if (topic) dest.searchParams.set('topic', topic);
    link.className = 'neko-public-contact';
    link.href = dest;
    link.textContent = label;
    return link;
  }

  function addFooterContact() {
    const staticLink = document.querySelector('a[data-neko-contact]');
    if (staticLink) {
      const link = contactLink(staticLink.textContent, publicURL());
      staticLink.href = link.href;
      return;
    }
    if (document.querySelector('.neko-public-contact')) return;
    let footer = document.querySelector('.board-footer, .site-foot, .site-footer, #footer, #bbs-footer');
    if (!footer) footer = [...document.querySelectorAll('footer')].find(el => !el.closest('article'));
    if (!footer) {
      footer = document.createElement('footer');
      footer.className = 'neko-public-footer-contact';
      document.body.append(footer);
    }
    footer.append(contactLink('お問い合わせ', publicURL()));
  }

  function makeButton(text) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    return button;
  }

  function publicationName() {
    if (history) return '歴史板＠猫じろう';
    if (board || host === 'jig0u.fc2.net') return '猫じろう掲示板';
    if (host === 'animer0n.blog.jp' || route.startsWith('research/')) return '猫じろう調査室';
    if (route.startsWith('portfolio/')) return 'TSUKASA ポートフォリオ';
    return document.querySelector('meta[property="og:site_name"]')?.content.trim()
      || document.querySelector('header .brand')?.textContent.replace(/\s+/g, ' ').trim()
      || '猫じろう';
  }

  function shareDetails(title, anchor) {
    const site = publicationName();
    const heading = board
      ? document.querySelector('#board-title')
      : document.querySelector('[itemprop="headline"], .reading-header h1, article h1, main h1');
    const visibleTitle = heading?.textContent.trim();
    const pageTitle = title || (visibleTitle !== '読み込み中…' && visibleTitle)
      || document.querySelector('meta[property="og:title"]')?.content || document.title;
    const cleanTitle = pageTitle.replace(/\s+/g, ' ').trim();
    const suffix = [' - ', ' | ', '｜', ' – '].find(separator => cleanTitle.endsWith(separator + site));
    const headline = suffix ? cleanTitle.slice(0, -(suffix + site).length) : cleanTitle;
    const text = headline && headline !== site ? `${headline}\n${site}` : site;
    return { text, url: publicURL(anchor).href };
  }

  async function copyShare(actions, status, value, type) {
    const label = type === 'post' ? '投稿文' : 'リンク';
    actions.querySelector('.neko-public-copy-value')?.remove();
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = `${label}をコピーしました`;
    } catch {
      const manual = document.createElement(type === 'post' ? 'textarea' : 'input');
      manual.className = 'neko-public-copy-value';
      if (type === 'link') manual.type = 'url';
      else manual.rows = 4;
      manual.readOnly = true;
      manual.value = value;
      manual.setAttribute('aria-label', type === 'post' ? '共有用の投稿文' : 'このページのURL');
      actions.append(manual);
      manual.focus();
      manual.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch {}
      if (copied) manual.remove();
      status.textContent = copied ? `${label}をコピーしました` : `表示した${label}を選択してコピーできます`;
    }
  }

  function addShare(target, { anchor = '', title = '', consult = false } = {}) {
    if (!target || target.querySelector(':scope > .neko-public-share')) return;
    const actions = document.createElement('div');
    actions.className = 'neko-public-share';
    actions.setAttribute('role', 'group');
    actions.setAttribute('aria-label', 'このページの共有');
    const share = makeButton('共有');
    const copyPost = makeButton('投稿文をコピー');
    const copy = makeButton('リンクをコピー');
    const status = document.createElement('span');
    status.className = 'neko-public-status';
    status.setAttribute('role', 'status');
    const social = document.createElement('div');
    social.className = 'neko-public-social';
    social.hidden = true;
    const destinations = [
      ['Xで共有', 'https://x.com/intent/tweet'],
      ['LINEで共有', 'https://social-plugins.line.me/lineit/share']
    ].map(([label, endpoint]) => {
      const link = document.createElement('a');
      link.textContent = label;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const setLink = () => {
        const data = shareDetails(title, anchor);
        const url = new URL(endpoint);
        url.searchParams.set('url', data.url);
        url.searchParams.set('text', data.text);
        link.href = url;
      };
      link.addEventListener('click', setLink);
      social.append(link);
      return setLink;
    });
    if (navigator.share) {
      const nativeShare = makeButton('アプリで共有');
      nativeShare.addEventListener('click', async () => {
        try { await navigator.share(shareDetails(title, anchor)); }
        catch (error) {
          if (error.name !== 'AbortError') status.textContent = 'X・LINEまたは投稿文のコピーを使えます';
        }
      });
      social.append(nativeShare);
    }
    share.setAttribute('aria-expanded', 'false');
    share.addEventListener('click', () => {
      social.hidden = !social.hidden;
      if (!social.hidden) destinations.forEach(setLink => setLink());
      share.setAttribute('aria-expanded', String(!social.hidden));
    });
    copyPost.addEventListener('click', () => {
      const data = shareDetails(title, anchor);
      return copyShare(actions, status, `${data.text}\n${data.url}`, 'post');
    });
    copy.addEventListener('click', () => copyShare(actions, status, publicURL(anchor).href, 'link'));
    actions.append(share, copyPost, copy);
    if (consult) actions.append(contactLink('制作を相談する', publicURL(anchor), '制作'));
    actions.append(social, status);
    target.append(actions);
  }

  function render() {
    if (!document.querySelector('link[data-neko-public-controls]')) {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = 'https://algy-design99.github.io/nekojiro/site-contact.css';
      style.setAttribute('data-neko-public-controls', '');
      document.head.append(style);
    }
    addFooterContact();
    if (host === 'jig0u.fc2.net' && /^\/blog-entry-\d+\.html$/.test(path)) {
      addShare(document.querySelector('#neko-thread .thread-body, #neko-thread, article.thread'));
    } else if (host === 'animer0n.blog.jp' && /^\/archives\/\d+\.html$/.test(path)) {
      addShare(document.querySelector('.reading-body, .article-body-inner, .article-body'));
    } else if (board && new URLSearchParams(location.search).has('thread')) {
      addShare(document.querySelector('#board-reading'));
    } else if (root && /^(?:research\/(?:archives\/[^/]+\.html|buying-guide\.html)|(?:food|travel|living|craft|work)\/article-[^/]+\.html)$/.test(route)) {
      addShare(document.querySelector('.reading-body, .article-body, article, main'));
    } else if (root && /^portfolio\/(?:index\.html)?$/.test(route)) {
      for (const project of document.querySelectorAll('.project[id], .migration-case[id]')) {
        addShare(project, { anchor: project.id, title: project.querySelector('h2,h3')?.textContent.trim(), consult: true });
      }
    } else if (root && route === 'portfolio/case-studies.html') {
      for (const project of document.querySelectorAll('main section[id]')) {
        addShare(project, { anchor: project.id, title: project.querySelector('h2')?.textContent.trim(), consult: true });
      }
    } else if (history) {
      for (const thread of document.querySelectorAll('.thread[id]')) {
        addShare(thread, { anchor: thread.id, title: thread.querySelector('h1,h2,h3,.thread-title')?.textContent.trim() });
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render, { once: true });
  else render();
})();

/* Shared seasonal design for public Nekojiro pages. Japan time, recurring annually. */
(() => {
  'use strict';

  const host = location.hostname;
  const path = location.pathname;
  const own = host === 'algy-design99.github.io';
  let site;
  if (own && /^\/nekojiro-rekishiita(?:\/|$)/.test(path)) site = 'history';
  else if (host === 'jig0u.fc2.net') site = 'board';
  else if (host === 'animer0n.blog.jp') site = 'research';
  else if (own && path.startsWith('/nekojiro/')) {
    site = path.slice('/nekojiro/'.length).split('/')[0] || 'home';
    if (!/^(?:home|sites|research|board|music|signal|news|economy|portfolio|dougubako|nekojiro_dougubako_single_file_fixed\.html|work|living|food|travel|craft|kuronuma|index\.html)$/.test(site)) return;
    if (site === 'index.html') site = 'home';
    if (site.endsWith('.html')) site = 'dougubako';
  } else return;

  if (site === 'board') {
    const nav = document.querySelector('#bbs-header .bbs-nav');
    const url = 'https://algy-design99.github.io/nekojiro-rekishiita/';
    if (nav && ![...nav.querySelectorAll('a')].some(link => link.href === url)) {
      const separator = document.createElement('span');
      separator.textContent = '｜';
      separator.setAttribute('aria-hidden','true');
      const link = document.createElement('a');
      link.className = 'neko-history-outlink';
      link.href = url;
      link.textContent = '歴史板＠猫じろう（別サイト）';
      nav.append(separator, link);
    }
  }

  const targets = {
    board: '#bbs-header',
    history: '#p > .head',
    research: '.site-head, #blog-header',
    signal: 'header.top',
    news: 'header.top, .site-header, header',
    economy: 'header#site-header',
    kuronuma: '.scene-entrance .scene-content',
  };
  const selectors = (targets[site] || 'header.site-header, header.header, header').split(', ');
  const header = selectors.flatMap(selector => [...document.querySelectorAll(selector)])
    .find(candidate => candidate.getClientRects().length > 0);
  if (!header) return;

  const page = document.documentElement;
  page.dataset.nekoSeasonSite = site;
  const trim = document.createElement('span');
  trim.className = 'neko-season-trim';
  trim.setAttribute('aria-hidden', 'true');
  if (getComputedStyle(header).position === 'static') header.classList.add('neko-season-anchor');
  header.append(trim);

  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'https://algy-design99.github.io/nekojiro/site-seasons.css?v=5';
  document.head.append(css);

  // Coordinates are relative to the existing artwork. Only the two transparent garments are drawn.
  const garmentDesigns = {
    home: {
      select:'main .hero > img[src$="nekojiro-banner.webp"]', width:1180, height:394, style:'crayon',
      hat:[94,55,133,100,-9], cape:[86,246,146,77,-7],
    },
    board: {
      select:'.neko-reference-banner', width:1025, height:120, style:'photo',
      hat:[95,0,135,39,-5], cape:[68,91,170,37,4],
    },
    livedoor: {
      select:'.hero-art > img[src*="2624ec0f"]', width:1200, height:372, style:'photo',
      hat:[753,40,198,115,24], cape:[565,189,171,88,-26],
    },
    signal: {
      select:'header .cat-art', width:505, height:425, style:'crayon',
      hat:[112,-2,176,112,-15], cape:[218,116,146,77,32], background:true,
    },
  };
  let fitted = false;
  function fitChristmasClothes() {
    if (fitted) return;
    const design = garmentDesigns[host === 'animer0n.blog.jp' ? 'livedoor' : site === 'news' ? 'signal' : site];
    if (!design) return;
    const artwork = document.querySelector(design.select);
    if (!artwork) return;
    const image = artwork.tagName === 'IMG';
    const frame = image ? artwork.parentElement : artwork;
    if (!frame) return;
    if (getComputedStyle(frame).position === 'static') frame.classList.add('neko-season-anchor');

    const layer = document.createElement('span');
    layer.className = 'neko-season-wardrobe';
    layer.setAttribute('aria-hidden','true');
    const surface = document.createElement('span');
    surface.className = 'neko-season-wardrobe-surface';
    for (const garment of ['hat','cape']) {
      const [x,y,w,h,turn] = design[garment];
      const piece = document.createElement('span');
      piece.className = 'neko-season-garment';
      piece.style.cssText = [
        'left:' + (x / design.width * 100) + '%', 'top:' + (y / design.height * 100) + '%',
        'width:' + (w / design.width * 100) + '%', 'height:' + (h / design.height * 100) + '%',
        'transform:rotate(' + turn + 'deg)',
        'background-image:url(https://algy-design99.github.io/nekojiro/assets/christmas-' + design.style + '-' + garment + '.webp)',
      ].join(';');
      surface.append(piece);
    }
    frame.append(layer);
    layer.append(surface);
    fitted = true;

    function offset(token, remaining) {
      if (token?.endsWith('%')) return Number.parseFloat(token) / 100 * remaining;
      if (token?.endsWith('px')) return Number.parseFloat(token);
      return (token === 'left' || token === 'top') ? 0 : (token === 'right' || token === 'bottom') ? remaining : remaining / 2;
    }
    function syncToArtwork() {
      const hostBox = frame.getBoundingClientRect();
      const box = artwork.getBoundingClientRect();
      const style = getComputedStyle(artwork);
      const borderX = image ? Number.parseFloat(style.borderLeftWidth) || 0 : 0;
      const borderY = image ? Number.parseFloat(style.borderTopWidth) || 0 : 0;
      const width = Math.max(0,image ? artwork.clientWidth : frame.clientWidth);
      const height = Math.max(0,image ? artwork.clientHeight : frame.clientHeight);
      layer.style.left = (box.left-hostBox.left-frame.clientLeft+borderX) + 'px';
      layer.style.top = (box.top-hostBox.top-frame.clientTop+borderY) + 'px';
      layer.style.width = width + 'px';
      layer.style.height = height + 'px';
      const fit = design.background ? 'cover' : image ? style.objectFit : 'fill';
      let drawnWidth=width, drawnHeight=height, left=0, top=0;
      if (fit === 'cover' || fit === 'contain' || fit === 'scale-down') {
        const sourceWidth = image ? artwork.naturalWidth || design.width : design.width;
        const sourceHeight = image ? artwork.naturalHeight || design.height : design.height;
        const ratio = fit === 'cover' ? Math.max(width/sourceWidth,height/sourceHeight)
          : Math.min(width/sourceWidth,height/sourceHeight,fit === 'scale-down' ? 1 : Infinity);
        drawnWidth=sourceWidth*ratio;
        drawnHeight=sourceHeight*ratio;
        const [x,y] = (design.background ? style.backgroundPosition : style.objectPosition).split(/\s+/);
        left=offset(x,width-drawnWidth);
        top=offset(y,height-drawnHeight);
      }
      surface.style.cssText='left:'+left+'px;top:'+top+'px;width:'+drawnWidth+'px;height:'+drawnHeight+'px';
    }
    syncToArtwork();
    if (image) artwork.addEventListener('load', syncToArtwork);
    if ('ResizeObserver' in window) {
      const watcher = new ResizeObserver(syncToArtwork);
      watcher.observe(frame);
      if (image) watcher.observe(artwork);
    } else window.addEventListener('resize', syncToArtwork);
  }

  const japanDate = new Intl.DateTimeFormat('en-US', { timeZone:'Asia/Tokyo', month:'numeric', day:'numeric' });
  function update() {
    const parts = japanDate.formatToParts(new Date());
    const month = Number(parts.find(part => part.type === 'month').value);
    const day = Number(parts.find(part => part.type === 'day').value);
    let theme = 'winter';
    if (month === 12) theme = day <= 25 ? 'christmas' : 'new-year';
    else if (month === 1 && day <= 7) theme = 'new-year';
    else if (month >= 3 && month <= 5) theme = 'spring';
    else if (month >= 6 && month <= 8) theme = 'summer';
    else if (month >= 9 && month <= 11) theme = 'autumn';
    if (page.dataset.nekoSeason !== theme) page.dataset.nekoSeason = theme;
    if (theme === 'christmas') fitChristmasClothes();
  }
  update();
  setInterval(update, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  window.addEventListener('pageshow', update);
})();
