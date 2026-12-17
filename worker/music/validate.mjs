export const uuid=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
export const titleOK=x=>typeof x==='string'&&x.trim()&&x.length<=200&&!/[\x00-\x1f]/.test(x);
export function validate(hit,a){
 const sp=hit?.href?.match(/^https:\/\/open\.spotify\.com\/track\/([a-zA-Z0-9]{22})$/)?.[1];
 if(!sp||!uuid(hit.id)||!a||a.id!==hit.id||a.href!==hit.href||!titleOK(hit.trackTitle)||!Array.isArray(hit.artists)||!hit.artists.length||!hit.artists.every(x=>titleOK(x.name)))return;
 const f=['energy','valence','danceability','acousticness','instrumentalness'].map(k=>a[k]);
 if(!f.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||!Number.isFinite(a.tempo)||a.tempo<30||a.tempo>300)return;
 const artist=hit.artists.map(x=>x.name).join(', ');
 if(artist.length>250)return;
 return {sp,popularity:Number.isFinite(hit.popularity)?hit.popularity:0,id:'sp-'+sp,title:hit.trackTitle,artist,bpm:Math.round(a.tempo),f:f.map(x=>Math.round(100*x))};
}
