// Fixed public snapshot, no network. Mood labels are acoustic proxies, not listener votes.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {norm,search} from '../music/match.mjs';
const songs=JSON.parse(readFileSync('scripts/music-fixture.json'));
const tests=[];
const rules={
 bright:t=>t.f[1]>=60, sad:t=>t.f[1]<=42,soft:t=>t.f[0]<=57,drive:t=>t.bpm>=100&&t.f[0]>=60,
 quick:t=>t.bpm>=120&&t.f[0]>=70,dance:t=>t.f[2]>=65,slow:t=>t.bpm<106,nostalgia:t=>t.f[1]<=55&&t.bpm<=120,
 acoustic:t=>t.f[3]>=40
};
function add(kind,q,expected,ok,seed){
 const {items}=search(songs,seed?'':q,seed);
 tests.push({kind,q,expected,top:items.slice(0,5).map(t=>t.title),top1:!!items.length&&ok(items[0]),top5:items.slice(0,5).some(ok)});
}
for(const [kind,groups] of Object.entries({
 emotion:{bright:'明るくなりたい|うれしい気持ち|心が弾む|ハッピーな気分|元気を出したい',sad:'切ない曲|今日は泣きたい|失恋した|さびしい気分|胸が締め付けられる',soft:'心を休めたい|静かな気持ち|ほっとしたい|穏やかな音楽|リラックス',nostalgia:'なつかしい曲|昔の友を思い出す|ノスタルジック|あの頃に戻りたい|懐かしい気分'},
 scene:{drive:'夜のドライブ|高速道路を走る|車で遠出|運転中に聴く',quick:'筋トレ中|ジョギング|ジムで汗を流す|全力疾走したい',slow:'就寝前|寝る前|ゆっくり過ごす|スローな曲',dance:'パーティー|踊れる曲|ダンスしたい|クラブで踊る',acoustic:'雨の日の生音|アコースティック|弾き語り|ピアノの音'}
})){
 for(const [k,qs] of Object.entries(groups))for(const q of qs.split('|'))add(kind,q,k,rules[k]);
}
for(const [i,q] of [[0,'しわあわせ'],[1,'クリスマス ソング'],[2,'ヒロイン'],[3,'ライラック'],[4,'ハッピーエンド'],[6,'高嶺の花子さん'],[7,'love options'],[8,'lulu'],[9,'SORANJI'],[10,'水平線'],[13,'ケセラセラ'],[15,'青と夏'],[21,'ダンスホール'],[22,'Almond Chocolate'],[25,'snooze'],[27,'Gods Plan'],[29,'Dont We'],[30,'Broken Clocks'],[35,'Christmas Tree Farm'],[43,'Man I Need']])add('title',q,songs[i].title,t=>t.sp===songs[i].sp);
for(const i of [0,1,3,7,12,16,18,22,23,24,25,26,27,28,29,31,34,35,36,43]){
 const artist=songs[i].artist;add('artist',artist.toLowerCase(),artist,t=>norm(t.artist)===norm(artist));
}
for(let i=0;i<40;i+=2){
 const seed=songs[i];
 const delta=t=>Math.hypot((t.bpm-seed.bpm)/90,...t.f.map((n,j)=>(n-seed.f[j])/100));
 const nearest=songs.filter(t=>t!==seed).sort((a,b)=>delta(a)-delta(b)).slice(0,3);
 add('similar',seed.title,nearest.map(t=>t.title),t=>nearest.includes(t),seed);
}
assert.equal(tests.length,100);
for(const k of [...new Set(tests.map(t=>t.kind)),'all']){
 const a=tests.filter(t=>k==='all'||t.kind===k);
 console.log(k,a.filter(t=>t.top1).length,a.filter(t=>t.top5).length,a.length)
}
console.log('misses',tests.filter(t=>!t.top1).map(t=>t.q));
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(tests,null,2));
