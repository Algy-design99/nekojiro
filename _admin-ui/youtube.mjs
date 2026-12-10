const embedOrigin = 'https://www.youtube-nocookie.com';
const youtubeHosts = new Set(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com','youtube-nocookie.com','youtu.be']);

export function youtubeEmbed(value) {
  let url;
  try { url = new URL(value.trim().replace(/^\/\//, 'https://')); } catch { return null; }
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password || url.port || !youtubeHosts.has(url.hostname)) return null;
  const id = url.hostname === 'youtu.be' ? url.pathname.match(/^\/([\w-]{11})\/?$/)?.[1] :
    url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})\/?$/)?.[1];
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  const start = url.searchParams.get('start') || url.searchParams.get('t') || '';
  const seconds = /^\d{1,7}$/.test(start) ? Number(start) : 0;
  return embedOrigin + '/embed/' + id + (seconds > 0 ? '?start=' + seconds : '');
}

export function youtubeFrameAttributes(src) {
  return {
    src, title:'YouTube 動画', loading:'lazy', width:'560', height:'315',
    style:'display:block;width:100%;max-width:960px;height:auto;aspect-ratio:16/9;border:0',
    referrerpolicy:'strict-origin-when-cross-origin', allow:'encrypted-media; picture-in-picture; fullscreen',
    allowfullscreen:'',
  };
}

export function normalizeYoutube(documentBody) {
  const replace = (node, url) => {
    const frame = node.ownerDocument.createElement('iframe');
    for (const [name, value] of Object.entries(youtubeFrameAttributes(url))) frame.setAttribute(name, value);
    node.replaceWith(frame);
  };
  for (const frame of documentBody.querySelectorAll('iframe')) {
    const url = youtubeEmbed(frame.getAttribute('src') || '');
    if (url) replace(frame, url);
    else frame.remove();
  }
  for (const node of [...documentBody.childNodes]) {
    if (node.nodeType !== 3) continue;
    const url = youtubeEmbed(node.nodeValue || '');
    if (url) replace(node, url);
  }
  for (const node of documentBody.querySelectorAll('p,div')) {
    if (node.closest('pre,code')) continue;
    const link = node.childElementCount === 1 ? node.firstElementChild : null;
    if (node.children.length && (link?.localName !== 'a' || node.textContent.trim() !== link.textContent.trim())) continue;
    const url = youtubeEmbed(link?.getAttribute('href') || node.textContent.trim());
    if (url) replace(node, url);
  }
}
