import {status} from './model.mjs';

// Keep the short IDs stable for shared links. Feature keys come from MDN.
export const styles = new Map([
  ['text-shadow','Text shadow'], ['border-radius','Round corners'],
  ['transform','Tilt'], ['box-shadow','Box shadow']
]);
export const rounds = [
  ['shadow','Shadow trick','safari-1.1','ie-9',['text-shadow'],false],
  ['round','Cut corners','chrome-1','firefox-3',['border-radius'],false],
  ['stack','Double shadow','firefox-3.6','firefox-4',['text-shadow','box-shadow'],false],
  ['spin','Opera rewind','opera-12.1','opera-15',['transform'],false],
  ['pill','Raised pill','ie-9','chrome-1',['border-radius','box-shadow'],true],
  ['four','All four effects','ie-8','firefox-3.5',[...styles.keys()],true]
].map(([id,label,left,right,props,prefix]) => ({id,label,left,right,props,prefix}));

export function available(db){
  return rounds.filter(r=>db.releases.has(r.left) && db.releases.has(r.right) &&
    r.props.every(prop=>Object.hasOwn(db.features,prop)));
}

export function packButton(item,answered=false){
  const q = new URLSearchParams({button:item.id,view:answered?'answer':'play'});
  if(item.id==='custom'){
    q.set('a',item.left);
    q.set('b',item.right);
    q.set('fx',item.props.join(','));
    q.set('prefix',item.prefix?'1':'0');
  }
  return '#'+q;
}

export function unpackButton(db,hash){
  const q = new URLSearchParams(hash.replace(/^#/,''));
  const key = q.get('button');
  const options = available(db);
  const valid = name => q.getAll(name).length===1;
  let item = options.find(r=>r.id===key);
  if(key==='custom' && ['a','b','fx','prefix'].every(valid)){
    const left=q.get('a'),right=q.get('b'),props=q.get('fx').split(',');
    if(db.releases.has(left) && db.releases.has(right) && left!==right &&
       props.length===new Set(props).size && ['1','0'].includes(q.get('prefix')) &&
       props.every(p=>styles.has(p) && Object.hasOwn(db.features,p))){
      item={id:key,left,right,props,prefix:q.get('prefix')==='1'};
    }
  }
  if(!item || !valid('button'))return {item:options[0],answered:false,missing:q.has('button')};
  return {item,answered:valid('view') && q.get('view')==='answer',missing:false};
}

export function grade(db,{left,right,props,prefix}){
  const sides=[left,right].map(id=>{
    const release=db.releases.get(id);
    const checks=props.map(key=>({key,...status(db,id,key,prefix)}));
    const matched=checks.filter(c=>c.on).map(c=>c.key);
    return {release,checks,matched,full:matched.length===props.length};
  });
  const answer = sides[0].full ? (sides[1].full?'both':'left') : (sides[1].full?'right':'neither');
  return {sides,answer};
}

// Same month-end rule as the time machine. Skip unchanged months but check
// removals and reintroductions. This cannot be inferred from two debut dates.
export function firstMatch(db,{left,right,props,prefix}){
  const families=new Set([left,right].map(id=>db.releases.get(id).family));
  const current=new Map();
  const releases=db.chronological.filter(r=>families.has(r.family) && r.date<=db.edition);
  for(const [i,row] of releases.entries()){
    current.set(row.family,row.id);
    const month=row.date.slice(0,7);
    if(current.size!==families.size || releases[i+1]?.date.startsWith(month)) continue;
    const ids=[...current.values()];
    if(ids.every(id=>props.every(key=>status(db,id,key,prefix).on)))return {month,ids};
  }
  return null;
}
