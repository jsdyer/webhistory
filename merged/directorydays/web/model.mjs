export const clean = path => path.replaceAll('_',' ').replaceAll('/',' › ')
export const short = path => clean(path.split('/').at(-1))||'All topics'
export const parent = path => path.split('/').slice(0,-1).join('/')
export const ratio = (a,b) => b ? 100*a/b : null
export function hostname(input) {
 const value=input.trim()
 if(!value||value.length>2048) return null
 try{
  const url=new URL(value.includes('://')?value:'https://'+value)
  if(!/^https?:$/.test(url.protocol)||url.username||url.password) return null
  const host=url.hostname.toLowerCase().replace(/^www\./,'').replace(/\.$/,'')
  return /^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*$/.test(host)?host:null
 }catch{return null}
}
export function bucket(host,n){
 let i=0
 for(const c of host)i=(31*i+c.charCodeAt(0))%n
 return i
}
export function organize(rows){
 const byPath=new Map(), children=new Map()
 const nodes=rows.map(([path,topics,links,linked,hosts,ranked,...tail],id)=>{
  const item={id,path,topics,links,linked,hosts,ranked,suffix:tail.slice(0,5),examples:tail.slice(5),label:short(path),index:clean(path).toLowerCase()}
  byPath.set(path,item)
  if(path){
   const p=parent(path)
   if(!children.has(p))children.set(p,[])
   children.get(p).push(item)
  }
  return item
 })
 return {nodes,byPath,children}
}
export function matching({nodes,children},item,query,sort){
 const words=query.trim().toLowerCase().replaceAll('_',' ').split(/\s+/)
 const matches=query.trim()?nodes.filter(n=>n.links&&words.every(w=>n.index.includes(w))):(children.get(item.path)||[]).filter(n=>n.links)
 return matches.sort((a,b)=> (sort==='alpha'?0:b[sort]-a[sort])||a.label.localeCompare(b.label,'en'))
}
export const csvCell=s=>'"'+(/^[=+@\-\t\r]/.test(String(s))?"'":"")+String(s).replaceAll('"','""')+'"'
