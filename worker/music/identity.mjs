import refs from './identities.json' with {type:'json'};
import blocked from './quarantine.json' with {type:'json'};
import {norm} from '../../music/match.mjs';
export const excluded=new Set(blocked);
export const reference=name=>Object.values(refs).find(r=>norm(r.name)===norm(name))?.id;
export const authentic=a=>{
 const id=reference(a.name);
 return !id||a.href==='https://open.spotify.com/artist/'+id;
};
export const consistent=h=>Array.isArray(h.artists)&&h.artists.every(a=>typeof a?.name==='string'&&authentic(a));
