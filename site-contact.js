(() => {
  'use strict';

  const contactPage = 'https://algy-design99.github.io/nekojiro/portfolio/contact/';
  const path = location.pathname;
  const host = location.hostname;
  const root = host === 'algy-design99.github.io' && path.startsWith('/nekojiro/');
  const route = root ? path.slice('/nekojiro/'.length) : '';
  const board = root && /^board\/(?:index\.html)?$/.test(route);
  const history = /^\/nekojiro-rekishiita(?:\/|$)/.test(path);

  // Elements created below are styled only by stylesheets this script adds
  // dynamically; inserting them in the same task paints them unstyled until
  // the CSS arrives. Wait for the stylesheet before inserting them. On
  // error or after a short timeout, insert anyway so the controls still
  // appear if the CSS cannot load.
  const stylesheetReady = new Map();
  function loadStylesheet(href, marker) {
    if (stylesheetReady.has(href)) return stylesheetReady.get(href);
    const ready = new Promise(resolve => {
      let link = marker ? document.querySelector(`link[${marker}]`) : null;
      if (!link) {
        const file = href.split('/').pop().split('?')[0];
        link = [...document.querySelectorAll('link[rel~="stylesheet"]')]
          .find(el => {
            const existing = el.getAttribute('href')?.split('?')[0];
            return existing === file || existing?.endsWith('/' + file);
          });
      }
      if (link?.sheet) { resolve(); return; }
      if (!link) {
        link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        if (marker) link.setAttribute(marker, '');
        document.head.append(link);
      }
      const timer = setTimeout(resolve, 1500);
      const done = () => { clearTimeout(timer); resolve(); };
      link.addEventListener('load', done, { once: true });
      link.addEventListener('error', done, { once: true });
    });
    stylesheetReady.set(href, ready);
    return ready;
  }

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
    link.dataset.journeyAction = topic === '制作' ? 'consult_from_content' : 'contact_from_footer';
    return link;
  }

  // Returns true when the page already has a (page-styled) contact link
  // whose href only needs updating; no new element is created.
  function updateStaticContact() {
    const staticLink = document.querySelector('a[data-neko-contact]');
    if (!staticLink) return false;
    staticLink.href = contactLink(staticLink.textContent, publicURL()).href;
    return true;
  }

  function addFooterContact() {
    if (updateStaticContact()) return;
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
    if (consult) actions.append(contactLink('取材・制作を相談する', publicURL(anchor), '制作'));
    actions.append(social, status);
    target.append(actions);
  }


  const researchBase = 'https://algy-design99.github.io/nekojiro/research/';
  // Counts only. No ranking input, visitor token, tracking parameters or referrer upload.
  function readingMetrics(){
    const live=host==='animer0n.blog.jp',menu=root&&route==='research/related.html';
    const site=menu?'menu':live?'livedoor':'github';
    const article=p=>live?/^\/archives\/(\d{8})\.html$/.exec(p)?.[1]:root?/^\/nekojiro\/research\/archives\/([\w-]+\.html)$/.exec(p)?.[1]:null;
    const page=article(path);
    if(!page&&!menu&&!(live&&path.startsWith('/preview/')))return;
    const key='nekojiro-measurement-muted',pending='nj-related-next-v1';
    const params=new URLSearchParams(location.search);
    const ref=document.referrer?new URL(document.referrer):null;
    const own=ref?.origin===location.origin;
    if(params.get('neko_measure')==='owner'||(params.get('neko_measure')==='off'&&params.get('neko_owner')==='1')){
      localStorage.setItem(key,'1');
      if(localStorage.getItem(key)==='1'){
        document.title='【計測除外済み】'+document.title;
        return;
      }
    }
    if(!page&&!menu)return;
    if(params.getAll('neko_measure').some(v=>v==='off'||v==='owner')||
       (own&&['off','owner'].includes(ref.searchParams.get('neko_measure'))))sessionStorage.setItem(key,'1');
    function muted(){
      try{
        return localStorage.getItem(key)==='1'||sessionStorage.getItem(key)==='1'||
          window['ga-disable-G-JJ59JV8FLB']||navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||
          navigator.webdriver||window.top!==window||/bot\b|crawler|spider|headless/i.test(navigator.userAgent)||
          ['livedoor.blogcms.jp','nekojiro-board-posts.conf-uyy.workers.dev'].includes(ref?.hostname)||
          (own&&ref.pathname.startsWith('/preview/'));
      }catch{return true}
    }
    const raw=sessionStorage.getItem(pending);
    sessionStorage.removeItem(pending);
    if(muted())return;
    function send(event,from,items,arm){
      if(muted()||!items.length)return;
      try{
        fetch('https://nekojiro-research-search.conf-uyy.workers.dev/reading',{
          method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
          body:JSON.stringify({site,event,from,items,arm})
        }).catch(()=>{});
      }catch{}
    }
    const previous=own&&article(ref.pathname);
    let saved;
    try{saved=JSON.parse(raw)}catch{}
    if(page&&previous&&previous!==page&&performance.getEntriesByType('navigation')[0]?.type==='navigate'){
      if(saved?.from===previous&&saved.to===page&&Date.now()-saved.time<600000){
        const items=[[page,saved.pos]];
        send('arrival',previous,items,saved.arm);
        const body=document.querySelector('.reading-body');
        if(body){
          let elapsed=0,start=document.hidden?null:performance.now(),timer;
          function check(){
            clearTimeout(timer);
            const now=performance.now();
            if(start!==null)elapsed+=now-start;
            start=document.hidden?null:now;
            if(document.hidden)return;
            if(elapsed<15000){timer=setTimeout(check,Math.ceil(15000-elapsed));return}
            const rect=body.getBoundingClientRect();
            if(rect.height>0&&rect.top+rect.height/2<=window.innerHeight){
              send('read',previous,items,saved.arm);
              window.removeEventListener('scroll',check);
              document.removeEventListener('visibilitychange',check);
            }
          }
          document.addEventListener('visibilitychange',check);
          window.addEventListener('scroll',check,{passive:true});
          check();
        }
      }else send('next',previous,[[page,0]]);
    }
    const seen=new Set(),clicked=new Set();
    return (links,from,arm)=>{
      // Limit repeated reloads in one tab, without sending an identifier.
      if(!menu){
        try{
          const key='nj-exposure-v1:'+from;
          if(Date.now()-Number(sessionStorage.getItem(key))<1800000)return;
        }catch{return}
      }
      const records=new Map(links.map(([a,to],i)=>[a,[to,i+1]]));
      const visible=new Set();
      function expose(list){
        if(document.hidden)return;
        const items=[];
        for(const a of list){
          const row=records.get(a),k=from+'|'+row.join('|');
          if(!seen.has(k)){items.push(row);seen.add(k)}
        }
        if(items.length&&!menu)try{sessionStorage.setItem('nj-exposure-v1:'+from,String(Date.now()))}catch{}
        send('view',from,items,arm);
      }
      if('IntersectionObserver' in window){
        const observer=new IntersectionObserver(entries=>{
          for(const e of entries){
            if(e.isIntersecting&&e.intersectionRatio>=.5)visible.add(e.target);
            else visible.delete(e.target);
          }
          expose(visible);
        },{threshold:.5});
        for(const a of records.keys())observer.observe(a);
        document.addEventListener('visibilitychange',()=>expose(visible));
      }
      function click(e){
        if(!e.isTrusted||e.defaultPrevented||muted()||(e.type==='auxclick'&&e.button!==1))return;
        const a=e.currentTarget,row=records.get(a),k=from+'|'+row.join('|');
        expose([a]);
        if(clicked.has(k))return;
        send('click',from,[row],arm);clicked.add(k);
        if(!menu&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&e.button===0&&a.origin===location.origin){
          try{sessionStorage.setItem(pending,JSON.stringify({from,to:article(a.pathname),pos:row[1],time:Date.now(),arm}))}catch{}
        }
      }
      for(const a of records.keys()){
        a.addEventListener('click',click);
        a.addEventListener('auxclick',click);
      }
    };
  }
  let observeReading;
  try{observeReading=readingMetrics()}catch{}
  let fallbackData;
  async function directory() {
    if (!fallbackData) {
      const response=await fetch(researchBase+'related-index.json',{credentials:'omit'});
      if (!response.ok) throw Error();
      fallbackData=await response.json();
    }
    return fallbackData;
  }
  async function recommendations(page) {
    const timer=new AbortController();
    const timeout=setTimeout(()=>timer.abort(),1800);
    try {
      const site=route==='research/related.html'?'menu':host==='animer0n.blog.jp'?'livedoor':'github';
      const response=await fetch('https://nekojiro-research-search.conf-uyy.workers.dev/related?id='+encodeURIComponent(page)+'&site='+site,{
        signal:timer.signal,credentials:'omit',referrerPolicy:'no-referrer'
      });
      if(response.ok){
        const rows=await response.json();
        if(Array.isArray(rows)&&rows.length&&rows.length<=3&&rows.every(r=>Array.isArray(r)&&r.length===4)){
          const arm=response.headers.get('X-Reading-Arm');
          if(['adjusted','control'].includes(arm))rows.arm=arm;
          return rows;
        }
      }
    } catch {} finally {clearTimeout(timeout)}
    try {
      const index=await directory();
      let id=index.alias[page]||page;
      if(/^\d{8}$/.test(page)&&!index.alias[page]){
        const clean=s=>s.normalize('NFKC').replace(/\s+/g,'');
        const title=clean(document.querySelector('h1[itemprop="headline"]')?.textContent||'');
        const matches=Object.keys(index.titles).filter(k=>!index.live[k]&&clean(index.titles[k])===title);
        if(title&&matches.length===1)id=matches[0];
      }
      return (index.links[id]||[]).map(([k,tag])=>[k,index.titles[k],tag,index.live[k]]);
    } catch {return []}
  }
  function appendRecommendations(box,rows,live,from) {
    const links=[];
    for(const [file,title,topic,ld] of rows){
      if(!/^[\w-]+\.html$/.test(file)||!title||!topic)continue;
      const a=document.createElement('a'),tag=document.createElement('small');
      tag.textContent=topic;
      a.href=live&&/^\d{8}$/.test(ld)?'https://animer0n.blog.jp/archives/'+ld+'.html':researchBase+'archives/'+encodeURIComponent(file);
      a.append(tag,document.createTextNode(title));
      box.append(a);
      links.push([a,file]);
    }
    try{observeReading?.(links,from,rows.arm)}catch{}
  }
  async function renderDirectory(){
    const field=document.getElementById('related-filter');
    if(!field)return;
    const list=document.getElementById('related-list'),status=document.getElementById('related-status');
    try{
      const index=await directory();
      const keys=Object.keys(index.titles).filter(k=>index.links[k]?.length);
      const normalize=x=>x.normalize('NFKC').toLowerCase().replace(/\s/g,'');
      function draw(){
        const term=normalize(field.value);
        const hits=keys.filter(k=>normalize(index.titles[k]).includes(term));
        list.replaceChildren();
        status.textContent=hits.length?hits.length+'本の記事から選べます。':'見つかりませんでした。別の言葉でお試しください。';
        let offset=0;
        function more(){
          for(const id of hits.slice(offset,offset+20)){
            const item=document.createElement('details'),title=document.createElement('summary');
            title.textContent=index.titles[id];item.append(title);
            item.addEventListener('toggle',async()=>{
              if(!item.open||item.dataset.loaded)return;
              item.dataset.loaded='yes';
              const box=document.createElement('div');box.className='nj-related';box.textContent='読み込み中…';item.append(box);
              const rows=await recommendations(id);
              box.replaceChildren();appendRecommendations(box,rows,true,id);
              if(!box.children.length)box.textContent='関連記事を取得できませんでした。';
            });
            list.append(item);
          }
          offset+=20;
          if(offset<hits.length){
            const button=document.createElement('button');button.textContent='さらに表示';
            button.onclick=()=>{button.remove();more()};list.append(button);
          }
        }
        more();
      }
      field.addEventListener('input',draw);draw();
      const ref=/^https:\/\/animer0n\.blog\.jp\/archives\/(\d{8})\.html/.exec(document.referrer);
      const current=index.alias[ref?.[1]];
      if(current&&keys.includes(current)){field.value=index.titles[current];draw();list.querySelector('details').open=true}
    }catch{status.textContent='読み込めませんでした。調査室の検索をご利用ください。'}
  }

  function articleNavigation(contactCss) {
    const live = host === 'animer0n.blog.jp';
    if (!(live || (root && route.startsWith('research/archives/'))) ||
        !document.querySelector('.site-head .brand') || document.querySelector('.nj-bar')) return;
    // The bar / next / reader strip are styled by edition.css and
    // site-contact.css; build them only after both have arrived.
    Promise.all([
      loadStylesheet('https://algy-design99.github.io/nekojiro/edition.css?v=3', 'data-neko-edition'),
      contactCss,
    ]).then(() => {
      if (document.querySelector('.nj-bar') || !document.querySelector('.site-head')) return;
      document.body.classList.add('nj-reading');
      const header = document.querySelector('.site-head');
      header.insertAdjacentHTML('beforebegin', '<div class="nj-bar"><div class="nj-inner"><a class="nj-logo" href="https://algy-design99.github.io/nekojiro/"><img width="36" height="36" alt="" src="https://algy-design99.github.io/nekojiro/neko-mark.svg">猫じろう</a><nav aria-label="猫じろうの各サイト"><a href="https://algy-design99.github.io/nekojiro/research/">調査室</a><a href="https://algy-design99.github.io/nekojiro/board/">掲示板</a><a href="https://algy-design99.github.io/nekojiro/sites/">サイト一覧</a><a href="https://algy-design99.github.io/nekojiro/portfolio/">制作実績</a></nav></div></div>');
      const link = document.querySelector('.nj-bar nav a');
      if (live) link.href = 'https://animer0n.blog.jp/';
      link.setAttribute('aria-current', 'page');
      const body = document.querySelector('.reading-body');
      if (body) {
        const next = document.createElement('div');
        next.className = 'nj-next';
        next.innerHTML = '<a href="https://algy-design99.github.io/nekojiro/research/company-feature.html">企業と現場の記事をもっと読む →</a><a href="https://algy-design99.github.io/nekojiro/portfolio/">猫じろうの制作実績を見る →</a>';
        body.append(next);
        // Reader-asset strip (both GitHub and Livedoor editions share this
        // script). The note link goes to the profile page, which is where
        // the membership is joined from; swap in a dedicated membership
        // URL here once one is confirmed.
        if (!body.querySelector('.nj-reader')) {
          const reader = document.createElement('nav');
          reader.className = 'nj-reader';
          reader.setAttribute('aria-label','猫じろうをフォローする');
          reader.innerHTML = '<strong>この話のつづきを、受け取る</strong>'
            + '<a href="https://note.com/anim3r0n/membership" target="_blank" rel="noopener noreferrer" data-journey-action="note_membership">noteメンバーシップ「猫じろう調査室｜疑問のつづき」</a>'
            + '<a href="https://www.youtube.com/@njirogame" target="_blank" rel="noopener noreferrer" data-journey-action="youtube_subscribe">YouTube「猫じろう調査室」を登録</a>'
            + '<a href="https://x.com/an1m3r0" target="_blank" rel="noopener noreferrer" data-journey-action="x_follow">X @an1m3r0 をフォロー</a>';
          next.after(reader);
        }
        const page = live ? /^\/archives\/(\d{8})\.html$/.exec(path)?.[1] : route.split('/').pop();
        if (page) {
          const load = async () => {
            const rows = await recommendations(page);
            if (!rows.length || body.querySelector('.nj-related')) return;
            const related = document.createElement('section');
            related.className = 'nj-related';
            related.setAttribute('aria-label','関連記事');
            const heading = document.createElement('strong');
            heading.textContent = 'この話の続きに';
            related.append(heading);
            appendRecommendations(related,rows,live,page);
            next.before(related);
          };
          if ('IntersectionObserver' in window) {
            const observer = new IntersectionObserver(entries => {
              if (entries.some(e=>e.isIntersecting)) {observer.disconnect();load();}
            },{rootMargin:'1200px'});
            observer.observe(next);
          } else load();
        }
      }
    });
  }

  function render() {
    const contactCss = loadStylesheet(
      'https://algy-design99.github.io/nekojiro/site-contact.css?v=20261223',
      'data-neko-public-controls');
    articleNavigation(contactCss);
    if(root&&route==='research/related.html')renderDirectory();
    if (host === 'animer0n.blog.jp' && path === '/' && document.querySelector('.toolbar #q,ul.article-list-outer') && !document.getElementById('knowledge')) {
      const bar=document.querySelector('#q')?.closest('.toolbar')||document.querySelector('ul.article-list-outer');
      const btn=document.createElement('button');
      btn.type='button';btn.textContent='疑問から探す';
      btn.style.cssText='display:block;margin:12px 0;padding:10px 16px;border:1px solid #ccc;border-radius:999px;background:#fff;cursor:pointer';
      btn.onclick=()=>{btn.disabled=true;btn.textContent='読み込み中…';
        const script=document.createElement('script');
        script.src='https://algy-design99.github.io/nekojiro/research/knowledge.js?v=5';
        script.onload=()=>{btn.remove();const box=document.getElementById('knowledge');if(box){box.open=true;box.querySelector('input')?.focus();}};
        script.onerror=()=>{btn.disabled=false;btn.textContent='疑問から探す（再試行）';};
        document.head.append(script);};
      bar.before(btn);
    }
    // This shared script also runs in the existing Livedoor theme.
    if (host === 'animer0n.blog.jp' && /^\/archives\/\d+\.html$/.test(path)
        && !document.querySelector('script[src*="site-income.js"]')) {
      const income = document.createElement('script');
      income.src = 'https://algy-design99.github.io/nekojiro/site-income.js?v=11';
      income.dataset.site = 'article';
      income.dataset.eventsOnly = '';
      document.head.append(income);
    }
    if ((root || history) && !document.querySelector('link[rel~="icon"]')) {
      const icon = document.createElement('link');
      icon.rel = 'icon';
      icon.type = 'image/svg+xml';
      icon.href = 'https://algy-design99.github.io/nekojiro/neko-mark.svg';
      document.head.append(icon);
    }
    // A static contact link is already styled by the page; only its href
    // needs updating, so do that now. Newly created contact / share
    // elements wait for site-contact.css (see loadStylesheet).
    updateStaticContact();
    contactCss.then(() => {
      addFooterContact();
      if (host === 'jig0u.fc2.net' && /^\/blog-entry-\d+\.html$/.test(path)) {
        addShare(document.querySelector('#neko-thread .thread-body, #neko-thread, article.thread'));
      } else if (host === 'animer0n.blog.jp' && /^\/archives\/\d+\.html$/.test(path)) {
        addShare(document.querySelector('.reading-body, .article-body-inner, .article-body'), {consult:true});
      } else if (board && new URLSearchParams(location.search).has('thread')) {
        addShare(document.querySelector('#board-reading'));
      } else if (root && /^(?:research\/(?:archives\/[^/]+\.html|buying-guide\.html)|(?:food|travel|living|craft|work)\/article-[^/]+\.html)$/.test(route)) {
        addShare(document.querySelector('.reading-body, .article-body, article, main'), {consult:route.startsWith('research/archives/')});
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
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render, { once: true });
  else render();
})();

/* Give both board editions access to the related board and its production case. */
(() => {
  'use strict';
  const onGitHubBoard = location.hostname === 'algy-design99.github.io'
    && /^\/nekojiro\/board(?:\/|$)/.test(location.pathname);
  if (!onGitHubBoard && location.hostname !== 'jig0u.fc2.net') return;

  function renderBoardLinks() {
    const nav = document.querySelector('#bbs-header .bbs-nav');
    if (!nav) return;
    const destinations = [
      ['https://algy-design99.github.io/nekojiro-rekishiita/', '歴史板＠猫じろう（別サイト）', 'board_history'],
      ['https://algy-design99.github.io/nekojiro/portfolio/#writing', '掲示板・記事の制作実績', 'board_production_case'],
    ];
    for (const [url,label,action] of destinations) {
      if ([...nav.querySelectorAll('a')].some(link => link.href === url)) continue;
      const separator = document.createElement('span');
      separator.textContent = '｜';
      separator.setAttribute('aria-hidden', 'true');
      const link = document.createElement('a');
      link.href = url;
      link.textContent = label;
      link.dataset.journeyAction = action;
      nav.append(separator, link);
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderBoardLinks, { once: true });
  } else {
    renderBoardLinks();
  }
})();

/* GA4 coverage fallback + generic events.
   Pages that load site-contact.js but not site-income.js (legacy research
   articles, related menu, new pages) still get one page_view with the same
   measurement ID, so future pages are measured automatically. Pages with
   site-income.js are untouched here to avoid double counting.
   Search text is never sent; only the fact a search happened.
   GA4 enhanced measurement "Page views" (page loads + history changes)
   must stay OFF in the GA4 admin data-stream settings: while it is on,
   gtag.js sends a second, parameter-less page_view ignoring
   send_page_view:false (verified on the wire 2026-12-22). */
(() => {
  'use strict';
  const id = 'G-JJ59JV8FLB';
  const params = new URLSearchParams(location.search);
  const key = 'nekojiro-measurement-muted';
  let muted = params.get('neko_measure') === 'off' || params.get('neko_measure') === 'owner';
  try {
    if (params.get('neko_measure') === 'owner') localStorage.setItem(key, '1');
    if (params.get('neko_measure') === 'off') sessionStorage.setItem(key, '1');
    if (params.get('neko_measure') === 'on') { localStorage.removeItem(key); sessionStorage.removeItem(key); }
    if (params.get('neko_measure') !== 'on') {
      muted = muted || localStorage.getItem(key) === '1' || sessionStorage.getItem(key) === '1';
    }
  } catch {}
  const automated = navigator.webdriver === true || window.top !== window ||
    /bot\b|crawler|spider|headless/i.test(navigator.userAgent || '');
  if (muted || automated || navigator.globalPrivacyControl === true || navigator.doNotTrack === '1') {
    window['ga-disable-' + id] = true;
    return;
  }
  const path = location.pathname;
  const root = location.hostname === 'algy-design99.github.io' && path.startsWith('/nekojiro/');
  const route = root ? path.slice('/nekojiro/'.length) : '';
  const section = location.hostname === 'animer0n.blog.jp' ? 'article'
    : /\.fc2\.(net|com)$/.test(location.hostname) ? 'board'
    : route.startsWith('research/archives/') ? 'article'
    : (route.split('/')[0] || 'home').replace(/\.html$/, '') || 'home';
  const clean = new URL(location.href);
  const keep = new URLSearchParams();
  for (const name of ['thread', 'board']) {
    const value = clean.searchParams.get(name);
    if (value && /^\d+$/.test(value)) keep.set(name, value);
  }
  clean.search = keep.toString(); clean.hash = '';
  let referrer = '';
  try { if (document.referrer) referrer = new URL(document.referrer).origin; } catch {}
  const context = { site_section: section, page_location: clean.href, page_referrer: referrer };

  if (!document.querySelector('script[src*="site-income.js"]') && !window.__nekoGaLoaded) {
    window.__nekoGaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    window.gtag('js', new Date());
    window.gtag('config', id, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false, content_group: section, linker: { domains: ['algy-design99.github.io', 'animer0n.blog.jp', 'jig0u.fc2.net'] } });
    window.gtag('event', 'page_view', context);
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);
  }

  const send = (name, extra) => {
    if (typeof window.gtag === 'function' && !window['ga-disable-' + id]) {
      window.gtag('event', name, { ...context, ...extra });
    }
  };

  // Search usage, once per page per search box. Query text is never sent.
  const searched = new Set();
  document.addEventListener('input', (event) => {
    const input = event.target;
    if (!input || !/^(archive-search|board-query|board-find-query|knowledge-query|song-query|related-filter)$/.test(input.id || '')) return;
    if (!input.value || !input.value.trim() || searched.has(input.id)) return;
    searched.add(input.id);
    send('site_search', { search_box: input.id });
  }, true);

  document.addEventListener('click', (event) => {
    const a = event.target.closest && event.target.closest('a[href]');
    if (!a) return;
    let target;
    try { target = new URL(a.href, location.href); } catch { return; }
    if (!/^https?:$/.test(target.protocol)) return;
    if (a.closest('.nj-related, [class*="related"]')) {
      send('related_article_click', { link_domain: target.hostname });
      return;
    }
    if (a.closest('#neko-a8, .neko-a8, [data-neko-route]')) {
      send('house_ad_click', { link_domain: target.hostname });
      return;
    }
    // Generic outbound only; affiliate/journey/board-thread clicks are
    // already counted by site-income.js.
    if (target.origin !== location.origin && !a.dataset.journeyAction &&
        !/(^|\.)amazon\.co\.jp$|(^|\.)a8\.net$|(^|\.)moshimo\.com$/.test(target.hostname)) {
      send('outbound_click', { link_domain: target.hostname });
    }
  }, true);

  // Share actions (method only; shared text/URL are never sent).
  document.addEventListener('click', (event) => {
    const el = event.target.closest && event.target.closest('.neko-public-share button, .neko-public-share a[href]');
    if (!el) return;
    const label = (el.textContent || '').trim();
    const method = label.startsWith('X') ? 'x' : label.startsWith('LINE') ? 'line'
      : label.includes('投稿文') ? 'copy_post' : label.includes('リンクをコピー') ? 'copy_link'
      : label.includes('アプリで共有') ? 'native' : label === '共有' ? 'open' : '';
    if (method) send('share_click', { method });
  }, true);

  // Board reply submission on the GitHub edition (FC2 already sends
  // bbs_post_submit from its template; same name aggregates both editions).
  document.addEventListener('submit', (event) => {
    if (event.target && event.target.id === 'board-reply-form') send('bbs_post_submit', {});
  }, true);
})();
