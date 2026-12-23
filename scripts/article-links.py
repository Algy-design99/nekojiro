"""Build a public title/keyword index only. Never request paid article bodies."""
import datetime,html,json,re,sys,time,urllib.request
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
DEST=ROOT/'research'/'article-links.json'
def page(number):
    for attempt in range(3):
        try:
            u='https://note.com/api/v2/creators/anim3r0n/contents?kind=note&page='+str(number)
            with urllib.request.urlopen(u, timeout=20) as response:
                return json.load(response)['data']
        except Exception as e:
            if attempt==2: raise RuntimeError(f'note公開一覧 {number}ページ目を取得できません。公開名・応答形式・アクセス制限を確認して再実行') from e
            time.sleep(3*(attempt+1))
def words(s):
    s=re.sub('<[^>]+>',' ',s)
    terms=re.findall(r'[ァ-ヶー]{3,18}|[一-龥々]{2,8}|[a-zA-Z][a-zA-Z0-9]{1,18}',s.lower())
    return [x for x,_ in Counter(terms).most_common(14)]
def build():
    notes={}
    for i in range(1,201):
        d=page(i)
        for n in d['contents']:
            if n['status']!='published' or n['user']['urlname']!='anim3r0n':continue
            key=n['key']
            if not re.fullmatch('n[a-f0-9]{12}',key) or n['noteUrl']!='https://note.com/anim3r0n/n/'+key:raise ValueError('note URL形式を確認')
            if not isinstance(n['price'],int) or n['price']<0:raise ValueError('note 価格欄の形式を確認')
            notes[key]=[key,html.unescape(n['name']),n['price'],words(n.get('body') or ''),bool(n.get('isLimited') or n.get('isMembershipConnected'))]
        if d['isLastPage']:break
        if not d['contents']:raise ValueError('note一覧の途中で空のページ。再実行してください')
        time.sleep(.55)
    else:raise ValueError('ページ数の上限を確認')
    # note may count the pinned post twice.
    if len(notes)<max(1,d['totalCount']-1) or page(1)['contents'][0]['key'] not in notes:
        raise ValueError('note公開数と取得件数が不一致。投稿完了後に再実行してください')
    data=json.loads((ROOT/'research/knowledge-light.json').read_bytes())
    research=[[k[:-5],v['t'],sorted(v['v'], key=v['v'].get,reverse=True)[:14]] for k,v in data.items() if re.fullmatch(r'(?:managed-(?:ld-)?)?\d+\.html',k)]
    if len(research)<500 or len(notes)<500:raise ValueError('記事一覧が不足。検索索引とnote公開一覧を確認')
    if DEST.exists():
        old=json.loads(DEST.read_bytes())
        if len(notes)<.9*len(old['note']) or len(research)<.9*len(old['research']):raise ValueError('件数が急減。削除・非公開状況を確認')
    out=dict(version=1,updated=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),note=list(notes.values()),research=research)
    DEST.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
    print('note',len(notes),'paid',sum(v[2]>0 for v in notes.values()),'research',len(research))
if __name__=='__main__':build()
