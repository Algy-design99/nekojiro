document.addEventListener('DOMContentLoaded', () => {
 const cast=[
 ['mito','みと','朝の光に、深呼吸。','まだ眠いね。ゆっくり目を覚ませる曲から始めよう。','#a7e2ce'],
 ['usada','うさだ','あの歌、なんだっけ。','覚えてるのは一行だけ？　うん、それで十分。','#d5c1ed'],
 ['enzetsu','演説','踊ったもん勝ち！','座って聴けるか、試してみる？','#ffad71'],
 ['gusun','グスン','雨音と、ふたり。','傘に当たる雨の音も、今日は伴奏にしよう。','#adcef5'],
 ['kumakichi','クマキチ','お茶が冷めるまで。','ちょっと休もうよ。あったかいの、いれといたよ。','#ffce85'],
 ['merumi','メル美','春風をひとさじ。','窓を開けたら、花びらが踊るような曲がいいな。','#ffc6ce'],
 ['majibon','マジボン','集中、開始。','まずは一曲。目の前の一つを片づけよう。','#9bd6df'],
 ['pyokota','ぴょこた','遠回りで帰ろう。','次の信号を曲がったら、どんな景色に合うかな。','#c6e496'],
 ['sasada','ササダ','夜ふかしの余白。','もう何もしない。あと一曲だけ。','#d5d2f8']]
 const hero=document.querySelector('.night .hero'),party=document.querySelector('.party'),imgs=window.nekoMusicParty
 if(!hero||!party||!imgs||cast.some(([id])=>!imgs[id]))return
 const buttons=cast.map(([id])=>document.querySelector('img[data-party="'+id+'"]').closest('button'))
 const stage=document.createElement('div')
 stage.className='radio'
 stage.innerHTML='<div class="album"><div class="disc"></div><div class="jacket"><span>TSUKASA RECORDS</span><strong></strong><img alt=""><small></small></div></div><div class="liner" aria-live="polite"><div class="station"></div><h1></h1><p></p><button type="button" class="tune"></button><a href="#song-form">曲名・歌手名で探す ↓</a></div>'
 const rail=document.createElement('nav')
 rail.className='crew';rail.ariaLabel='選曲するキャラクター'
 const q=s=>stage.querySelector(s)
 function select(n){
  const [id,name,title,line,color]=cast[n],no=String(n+1).padStart(2,'0')
  document.body.style.setProperty('--record',color)
  q('img').src=imgs[id];q('strong').textContent='✦ '+no;q('small').textContent=name+'  /  SELECTOR '+no
  q('.station').textContent='SIDE '+no+'     ／     '+name+' の選曲室'
  q('h1').textContent=title;q('p').textContent=line
  q('button').textContent=(id==='usada'?'歌詞の一節で探す':buttons[n].querySelector('b').textContent+'を探す')+'　→'
  q('button').onclick=()=>buttons[n].click()
  Array.from(rail.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(n===i)))
 }
 cast.forEach(([id,name],i)=>{
  const b=document.createElement('button');b.type='button'
  const img=new Image();img.src=imgs[id];img.alt=''
  b.append(img,name);b.onclick=()=>select(i);rail.append(b)
 })
 select(0)
 hero.replaceWith(stage,rail);party.hidden=true
})

