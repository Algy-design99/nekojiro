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
  let site;
  if (host === 'algy-design99.github.io' && /^\/nekojiro-rekishiita(?:\/|$)/.test(path)) {
    site = 'history';
  } else if (host === 'algy-design99.github.io' && path.startsWith('/nekojiro/')) {
    site = path.slice('/nekojiro/'.length).split('/')[0] || 'home';
    if (!/^(?:home|sites|research|board|music|signal|news|economy|portfolio|dougubako|nekojiro_dougubako_single_file_fixed\.html|work|living|food|travel|craft|kuronuma|index\.html)$/.test(site)) return;
    if (site === 'index.html') site = 'home';
    if (site.endsWith('.html')) site = 'dougubako';
  } else if (host === 'jig0u.fc2.net') {
    site = 'board';
  } else if (host === 'animer0n.blog.jp') {
    site = 'research';
  } else {
    return;
  }

  const targets = {
    board: '#bbs-header',
    history: '#p > .head',
    research: '.site-head, #blog-header, #header',
    signal: 'header.top',
    news: 'header.top, .site-header, header',
    economy: 'header#site-header',
    kuronuma: '.scene-entrance .scene-content',
    dougubako: 'header.header, .site-header, header',
  };
  const selectors = (targets[site] || 'header.site-header, header.header, header').split(', ');
  const candidates = selectors.flatMap(selector => [...document.querySelectorAll(selector)]);
  const header = candidates.find(candidate => candidate.getClientRects().length > 0) || candidates[0];
  if (!header) return;

  const page = document.documentElement;
  page.dataset.nekoSeasonSite = site;
  if (getComputedStyle(header).position === 'static') header.classList.add('neko-season-anchor');
  header.classList.add('neko-season-header');
  const trim = document.createElement('span');
  trim.className = 'neko-season-trim';
  trim.setAttribute('aria-hidden', 'true');
  header.append(trim);

  const featureSelectors = {
    home: 'main .hero',
    sites: 'main .page-intro',
    research: 'main .front-masthead',
    board: '.neko-reference-banner',
    music: 'main .hero, .hero',
    portfolio: 'main .hero',
  };
  if (featureSelectors[site]) document.querySelector(featureSelectors[site])?.classList.add('neko-season-feature');

  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'https://algy-design99.github.io/nekojiro/site-seasons.css?v=3';
  document.head.append(css);

  function showChristmasCat() {
    if (document.querySelector('.neko-christmas-mascot')) return;
    let mount, variant;
    if (site === 'home') {
      mount = document.querySelector('main .hero');
      variant = 'home';
    } else if (site === 'board') {
      mount = document.querySelector('.neko-reference-banner');
      variant = 'board';
    } else if (site === 'research') {
      mount = document.querySelector('.hero .hero-art');
      variant = 'research-art';
      if (!mount) {
        mount = document.querySelector('.front-masthead');
        variant = 'research-feature';
      }
    } else if (site === 'signal' || site === 'news') {
      mount = header.querySelector('.cat-art');
      variant = 'signal';
    } else if (site === 'portfolio') {
      mount = document.querySelector('.hero .portfolio-preview, .hero .intro-panel');
      variant = 'portfolio';
    } else if (site === 'history') {
      mount = header;
      variant = 'history';
    }
    if (!mount) {
      mount = header.querySelector('.brand, .wordmark, .logo, h1, .site-title') || header;
      variant = 'badge';
    }

    const art = document.createElement('span');
    art.className = 'neko-christmas-mascot';
    art.dataset.variant = variant;
    const cat = document.createElement('img');
    cat.addEventListener('load', () => mount.classList.add('neko-christmas-ready'), { once: true });
    cat.src = 'https://algy-design99.github.io/nekojiro/assets/nekojiro-christmas.webp';
    cat.alt = variant === 'badge' || variant === 'board' || variant === 'signal' || variant === 'research-art'
      ? '' : '赤いサンタ帽とケープを着た猫じろう';
    cat.decoding = 'async';
    mount.classList.add('neko-christmas-mount');
    mount.dataset.christmasArt = variant;
    if (variant === 'board') {
      const label = document.createElement('span');
      label.className = 'neko-christmas-board-title';
      label.textContent = header.querySelector('.bbs-title a')?.textContent.trim() || '猫じろう掲示板';
      art.append(label);
    }
    art.append(cat);
    mount.append(art);
  }

  const japanDate = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric' });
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
    if (theme === 'christmas') showChristmasCat();
  }
  update();
  setInterval(update, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  window.addEventListener('pageshow', update);
})();
