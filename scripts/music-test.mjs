import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {search,artistHeading} from '../music/match.mjs';
const rows=JSON.parse(readFileSync('music/tracks.json'));
assert(rows.length>=10);
for(const key of ['sp','id'])assert.equal(new Set(rows.map(t=>t[key])).size,rows.length);
for(const t of rows){
 assert(/^\d+$/.test(t.id)&&/^[A-Za-z0-9]{22}$/.test(t.sp)&&t.title&&t.artist);
 assert(t.bpm>=30&&t.bpm<=300&&t.f.length===5&&t.f.every(n=>Number.isInteger(n)&&n>=0&&n<=100));
 assert(search(rows,t.title).items.includes(t));
 assert(!search(rows,'',t).items.includes(t));
}
for(const q of ['夜の高速を一人で走る','雨の日にしっとり','朝から元気に','踊れる曲','切ないけどテンポは速い曲']){
 const r=search(rows,q);assert(r.items.length);console.log(q,r.items[0].title);
}
assert(search(rows,'切ないけどテンポは速い曲').items.every(t=>t.bpm>=120&&t.f[1]<55));
assert.equal(search(rows,'xyz678nohit').items.length,0);
assert.equal(search(rows,'   ').type,'empty');
console.log('tracks',rows.length);
assert(!search(rows,'帰りの電車で昔の友人を思い出したときに聴きたい音楽').labels.includes('走るリズム'));
const artistCheck=search([{title:'光（原曲歌手：宇多田ヒカル）',artist:'karaoke'},{title:'First Love',artist:'Hikaru Utada'}],'宇多田ヒカル');
assert.deepEqual(artistCheck.items.map(t=>t.artist),['Hikaru Utada']);
assert.equal(search([{title:'Hikaru Utada talks about Time',artist:'Hikaru Utada'}],'宇多田ヒカル').items.length,0);

const misuchiru=search([{title:'HANABI',artist:'Mr.Children'},{title:'足音 ～Be Strong',artist:'Mr.Children'}],'ミスチル');
assert.equal(artistHeading(misuchiru.items,'ミスチル')?.name,'Mr.Children');
assert.equal(artistHeading(misuchiru.items,'HANABI'),null);
assert.equal(artistHeading(search(rows,'夜の高速を一人で走る').items,'夜の高速を一人で走る'),null);
console.log('artist heading ok');

// 読み仮名・部分一致の回帰確認
assert.equal(search([{title:'First Love',artist:'Hikaru Utada'}],'うただ').items.length,1);
assert.equal(search([{title:'First Love',artist:'Hikaru Utada'}],'ウタダ').items.length,1);
assert.equal(search([{title:'First Love',artist:'Hikaru Utada'}],'utada').items.length,1);
assert.equal(search([{title:'HANABI',artist:'Mr.Children'}],'ミスチ').items.length,1);
assert.equal(search([{title:'First Love',artist:'Hikaru Utada'}],'うた').items.length,0);
console.log('reading partial ok');

// 自動補完された読み・略称（生成側 scripts/music-aliases.mjs）
assert.equal(search([{title:'白日',artist:'King Gnu'}],'キング').items.length,1);
assert.equal(search([{title:'高嶺の花子さん',artist:'back number'}],'バック').items.length,1);
assert.equal(search([{title:'Last Night',artist:'Morgan Wallen'}],'モーガン').items.length,1);
assert.equal(search([{title:'drivers license',artist:'Olivia Rodrigo'},{title:'Man I Need',artist:'Olivia Dean'}],'オリヴィ').items.length,0);
console.log('alias autofill ok');
