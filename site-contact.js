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

  function addShare(target, { anchor = '', title = '', consult = false } = {}) {
    if (!target || target.querySelector(':scope > .neko-public-share')) return;
    const actions = document.createElement('div');
    actions.className = 'neko-public-share';
    actions.setAttribute('role', 'group');
    actions.setAttribute('aria-label', 'このページの共有');
    const data = { title: title || document.title, url: publicURL(anchor).href };
    const share = makeButton('共有');
    const copy = makeButton('リンクをコピー');
    const status = document.createElement('span');
    status.className = 'neko-public-status';
    status.setAttribute('role', 'status');
    const social = document.createElement('div');
    social.className = 'neko-public-social';
    social.hidden = true;
    const x = new URL('https://x.com/intent/tweet');
    x.searchParams.set('url', data.url);
    x.searchParams.set('text', data.title);
    const line = new URL('https://social-plugins.line.me/lineit/share');
    line.searchParams.set('url', data.url);
    for (const [label, url] of [['Xで共有', x], ['LINEで共有', line]]) {
      const link = document.createElement('a');
      link.href = url;
      link.textContent = label;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      social.append(link);
    }
    share.setAttribute('aria-expanded', 'false');
    share.addEventListener('click', async () => {
      if (navigator.share) {
        try { await navigator.share(data); return; }
        catch (error) { if (error.name === 'AbortError') return; }
      }
      social.hidden = !social.hidden;
      share.setAttribute('aria-expanded', String(!social.hidden));
    });
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(data.url);
        status.textContent = 'リンクをコピーしました';
      } catch {
        const manual = document.createElement('input');
        manual.type = 'url';
        manual.readOnly = true;
        manual.value = data.url;
        manual.setAttribute('aria-label', 'このページのURL');
        actions.querySelector('input')?.remove();
        actions.append(manual);
        manual.select();
        let copied = false;
        try { copied = document.execCommand('copy'); } catch {}
        if (copied) manual.remove();
        status.textContent = copied ? 'リンクをコピーしました' : '表示したURLを選択してコピーできます';
      }
    });
    actions.append(share, copy);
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
