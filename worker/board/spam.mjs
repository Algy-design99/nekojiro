// Strict spam screening for reader replies (free, server-side only).
// Returns a Japanese error message when the post must be rejected, else null.
const SHORTENERS = /(?:bit\.ly|t\.co|tinyurl\.com|ow\.ly|is\.gd|cutt\.ly|rebrand\.ly|s\.id|x\.gd|qr\.ae|rb\.gy|shorturl\.at|tiny\.cc|v\.gd|bl\.ink|soo\.gd|u\.to|j\.mp|clck\.ru|vk\.cc|da\.gd|shorte\.st|adf\.ly|bc\.vc|ouo\.io|exe\.io|fc\.lc|za\.gl|gg\.gg)\b/i;
const URL_RE = /(?:https?:\/\/|www\.)[^\s<>"'）)]+/gi;
const BARE_DOMAIN_RE = /\b[a-z0-9][a-z0-9-]{1,30}\.(?:com|net|org|info|biz|xyz|top|click|link|site|online|store|shop|casino|bet|vip|loan|work|live|fun|icu|buzz|monster|quest|rest|best|pro|club|wang|xin|cc|tk|ml|ga|cf|gq|pw|su|ru|cn)\b/gi;
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_RE = /(?:\+?81[-\s]?|0)(?:[5789]0[-\s]?\d{4}[-\s]?\d{4}|\d{1,4}[-\s]\d{2,4}[-\s]\d{4})/;
const CONTACT_RE = /(line|ライン|telegram|テレグラム|whatsapp|wechat|微信|カカオ|kakao|discord|ディスコード)\s*(?:id|ｉｄ|アカウント|交換|追加|登録|で連絡|に連絡|ください|お願い)/i;
const SOLICIT_RE = /(副業|在宅ワーク|スマホで稼|簡単に稼|月収\s*\d|日給\s*\d|投資|fx|仮想通貨|暗号資産|ビットコイン|カジノ|オンラインカジノ|パチンコ攻略|出会い|セフレ|援交|パパ活|ママ活|アダルト|エロ動画|無料動画|稼げる|儲かる|高収入|借金|融資|即日融資|闇金|還付金|当選しました|プレゼント企画|フォロワー購入|いいね購入)/i;
const NG_RE = /(死ね|殺す|爆破予告|個人情報晒|住所晒|電話番号晒)/;

export function normalizeText(s) {
  return String(s || '').normalize('NFKC').replace(/[\u200b-\u200f\ufeff\u00ad]/g, '');
}

export function spamReason(name, body) {
  const n = normalizeText(name);
  const b = normalizeText(body);
  const text = n + '\n' + b;
  if (URL_RE.test(n) || BARE_DOMAIN_RE.test(n) || EMAIL_RE.test(n)) return '名前にURLや連絡先は入れられません';
  const urls = b.match(URL_RE) || [];
  const bare = (b.match(BARE_DOMAIN_RE) || []).filter(d => !urls.some(u => u.toLowerCase().includes(d.toLowerCase())));
  if (urls.length + bare.length >= 2) return 'URLは1つまでです。リンクの多い投稿は受け付けていません';
  if (SHORTENERS.test(b)) return '短縮URLを含む投稿は受け付けていません';
  if (/(?:https?:\/\/|www\.)\d{1,3}(?:\.\d{1,3}){3}/i.test(b)) return 'IPアドレスへのリンクは受け付けていません';
  if (EMAIL_RE.test(b)) return 'メールアドレスを含む投稿は受け付けていません';
  if (PHONE_RE.test(b)) return '電話番号を含む投稿は受け付けていません';
  if (CONTACT_RE.test(text)) return '外部連絡先への誘導は受け付けていません';
  if ((urls.length || bare.length) && SOLICIT_RE.test(b)) return '宣伝・勧誘とみられる投稿は受け付けていません';
  if (NG_RE.test(b)) return 'その内容は投稿できません';
  if (/(.)\1{29,}/.test(b.replace(/\s/g, ''))) return '同じ文字の繰り返しが多すぎます';
  const lines = b.split('\n').map(s => s.trim()).filter(s => s.length >= 4);
  const seen = new Map();
  for (const line of lines) { const c = (seen.get(line) || 0) + 1; if (c >= 4) return '同じ文の繰り返しが多すぎます'; seen.set(line, c); }
  return null;
}

export function bodyFingerprint(body) {
  return normalizeText(body).toLowerCase().replace(/[\s　]+/g, '');
}
