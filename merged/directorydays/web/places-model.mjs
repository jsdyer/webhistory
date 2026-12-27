const fold = s => s.normalize('NFD').replace(/\p{Mark}/gu,'').toLowerCase()
  .replace(/[^\p{Letter}\p{Number}]+/gu,' ').trim()
const readable = s => s.replaceAll('_',' ')

export function places(data) {
 return data.rows.map(([region,path,links,ca,com,hosts,hostCa,hostCom,repeat,copies])=>{
  const city = path.split('/').at(-1)
  const base = data.root+region+'/Localities'
  return {
   id:region+'/'+city, repeat,copies, flips:(ca-com)*(hostCa-hostCom)<0, province:readable(region), region, name:readable(city),
   index:fold(city+' '+region), path:base+'/'+path, base,
   branch:path.includes('/')?base+'/'+city:null,
   listings:{total:links,ca,com},hosts:{total:hosts,ca:hostCa,com:hostCom}
  }
 })
}

// Rank exact fractions, breaking ties with the larger denominator, then the folder name.
export function rank(all,{region,unit,metric,minimum,query,flips}){
 const words=fold(query).split(' ')
 return all.filter(row=>(!flips||row.flips)&&(!region||row.region===region)&&row.listings.total>=minimum&&
  words.every(word=>row.index.includes(word))).sort((a,b)=>{
   const x=a[unit],y=b[unit]
   const delta=metric==='total'?0:y[metric]*x.total-x[metric]*y.total
   return delta||y.total-x.total||a.id.localeCompare(b.id,'en')
  })
}

export function stateFor(hash,rows,cfg){
 const p=new URLSearchParams(hash.replace(/^#/,''))
 const region=p.get('province')
 return {
  selected:rows.find(r=>r.id===p.get('place'))||rows.find(r=>r.id===cfg.examples[0])||rows[0],
  metric:['ca','com','total'].includes(p.get('sort'))?p.get('sort'):'ca',
  unit:p.get('unit')==='hosts'?'hosts':'listings',
  region:rows.some(r=>r.region===region)?region:'',
  minimum:cfg.minimums.includes(+p.get('min'))?+p.get('min'):cfg.defaultMinimum,
  flips:p.get('flips')==='1',
  query:(p.get('name')||'').slice(0,90)
 }
}

export function fragment(state,cfg){
 const {selected,unit,region,metric,minimum,query}=state
 const p=new URLSearchParams({place:selected.id})
 if(unit!=='listings')p.set('unit',unit)
 if(region)p.set('province',region)
 if(metric!=='ca')p.set('sort',metric)
 if(minimum!==cfg.defaultMinimum)p.set('min',minimum)
 if(query)p.set('name',query)
 if(state.flips)p.set('flips','1')
 return '#'+p.toString().replaceAll('%2F','/')
}
