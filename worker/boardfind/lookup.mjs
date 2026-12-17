export function lookup(data,id){
 const v=data.graph[id];if(!v)return {people:[],topics:[]};
 return {people:v.people.map(p=>({...p,targets:p.targets.map(([id,no])=>({id,no,title:data.titles[id]}))})),topics:v.topics.map(t=>({...t,title:data.titles[t.id]}))};
}
