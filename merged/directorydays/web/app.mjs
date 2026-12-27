import {mountPlaces} from './places.mjs'
import {organize,matching,parent,short,clean,bucket,hostname,ratio,csvCell} from './model.mjs'
const $=id=>document.getElementById(id), num=v=>v.toLocaleString('en-CA')
function element(tag,text,cls){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e}
function button(label,fn,cls=''){const b=element('button',label,cls);b.type='button';b.onclick=fn;return b}
const percent=(a,b)=>b?ratio(a,b).toFixed(1)+'%':'—'
async function json(file){
 const r=await fetch('./data/'+file+'.json')
 if(!r.ok)throw Error('Unavailable directory data')
 return r.json()
}
function start([d,cfg]){
 const tree=organize(d.rows),{nodes,byPath}=tree,root=byPath.get('')
 let current,pinned,page=0,results,request=0,showPlace
 const q=$('query'),pageSize=cfg.pageSize
 const label=n=>n.path?clean(n.path):'All topics'
 const valid=id=>/^\d+$/.test(id)&&nodes[id]?.links?nodes[id]:null
 const slug=()=> '#branch='+current.id+(pinned?'&compare='+pinned.id:'')
 function pick(n,scroll=false){
  current=n;q.value='';page=0;render()
  if(scroll)$('guide').scrollIntoView({block:'start'})
 }
 for(const [name,path] of Object.entries(cfg.pins)){
  const n=byPath.get(path),b=button(name,()=>pick(n))
  b.dataset.id=n.id;$('pins').append(b)
 }
 $('intro').textContent='Before search took over, volunteers organized the web into folders. Browse '+num(root.links)+' listings and see which hostnames turned up in a later ranking.'
 $('scope').textContent='The March 2015 snapshot contains '+num(root.topics)+' topics under Top. Of '+num(d.stats.top_links)+' placements, '+num(root.links)+' yielded an eligible HTTP or HTTPS hostname. The remaining '+num(d.stats.top_links-root.links)+' are omitted. The index covers '+num(root.hosts)+' distinct hosts.'
 for(let i=0;i<100;i++)$('grid').append(element('i',''))
 function folders(){
  const sort=$('order').value,query=q.value.trim(),list=$('branches')
  results=matching(tree,current,query,sort)
  list.replaceChildren()
  $('clear').hidden=!query
  const unit=sort==='alpha'?'links':sort
  $('count').textContent=num(results.length)+(query?' matches in all topics':' subfolders')+' · '+({links:'listings',ranked:'ranked hosts',hosts:'distinct hosts'})[unit]
  const max=results.reduce((m,n)=>Math.max(m,n[unit]),1)
  for(const n of results.slice(page*pageSize,(page+1)*pageSize)){
   const b=button('',()=>pick(n,true),'folder')
   const title=element('span',query?label(n):n.label)
   const meter=element('i','');meter.style.width=100*n[unit]/max+'%'
   b.append(title,element('b',num(n[unit])),meter);list.append(b)
  }
  if(!results.length)list.append(element('p',query?'No match. Try part of a name.':'This is the deepest level here. Try a hostname below or browse a parent folder.'))
  if(!results.length&&!query&&current!==root)list.append(button('↑ Up one level',()=>pick(byPath.get(parent(current.path)),true)))
  $('paging').hidden=results.length<=pageSize
  $('prev').disabled=page===0;$('next').disabled=(page+1)*pageSize>=results.length
  $('page').textContent='Page '+num(page+1)+' of '+num(Math.ceil(results.length/pageSize))
 }
 function comparison(){
  const box=$('versus');box.hidden=!pinned;box.replaceChildren()
  if(!pinned)return
  box.append(element('b','Pinned · '+label(pinned)),button('Unpin',()=>{pinned=null;render()},'text'))
  if(pinned===current){box.append(element('p','Choose any other folder above to compare.'));return}
  const stats=element('div','','pair')
  for(const entry of [pinned,current]){
   const col=element('div',''),bar=element('i','')
   bar.style.width=ratio(entry.ranked,entry.hosts)+'%'
   col.append(element('h3',label(entry)),element('strong',percent(entry.ranked,entry.hosts)),bar,
    element('span',num(entry.ranked)+' of '+num(entry.hosts)+' hosts ranked'))
   stats.append(col)
  }
  box.append(stats)
 }
 function render(){
  const n=current
  $('heading').textContent=n.label
  showPlace?.(n.path)
  $('permalink').href=slug()
  for(const btn of $('pins').children)btn.setAttribute('aria-pressed',String(+btn.dataset.id===n.id))
  $('trail').replaceChildren()
  const path=n.path?n.path.split('/'):[]
  for(let i=0;i<=path.length;i++){
   const a=byPath.get(path.slice(0,i).join('/'))
   if(i)$('trail').append(element('span','›'))
   $('trail').append(i===path.length?element('b',a.label):button(a.label,()=>pick(a),'text'))
  }
  folders()
  $('kpis').replaceChildren(...[[n.topics,'Topics'],[n.links,'Listings'],[n.hosts,'Hosts']].map(([v,l])=>{
   const div=element('div','');div.append(element('strong',num(v)),element('span',l));return div
  }))
  $('percent').textContent=percent(n.ranked,n.hosts)
  $('comparison').textContent=num(n.ranked)+' of '+num(n.hosts)+' distinct hosts appear in the December 2026 Tranco top million.'
  Array.from($('grid').children).forEach((dot,i)=>dot.classList.toggle('on',i<Math.round(ratio(n.ranked,n.hosts))))
  const end=$('breakdown');end.replaceChildren()
  const band=element('div','','band')
  const labels=element('div','','labels')
  n.suffix.forEach((v,i)=>{
   const tag=['.com','.org','.net','.ca','Other'][i],piece=element('i','','c'+i)
   piece.style.width=ratio(v,n.links)+'%';band.append(piece)
   const label=element('span','')
   label.append(element('i','','c'+i),element('b',tag),element('span',num(v)))
   labels.append(label)
  })
  end.append(band,labels)
  $('sample').replaceChildren(...n.examples.map(hostButton))
  $('pin').textContent=pinned===n?'Unpin branch':pinned?'Replace pin':'Pin to compare'
  $('context').textContent='The '+num(n.linked)+' listings on ranked hosts include repeated links. Each hostname gets one vote in the grid. A missing ranking does not prove a site closed.'
  comparison()
 }
 $('pin').onclick=()=>{pinned=pinned===current?null:current;render()}
 q.oninput=$('order').onchange=()=>{page=0;folders()}
 $('clear').onclick=()=>{q.value='';page=0;folders();q.focus()}
 for(const [id,step] of [['prev',-1],['next',1]])$(id).onclick=()=>{page+=step;folders();$('branches').firstChild.focus()}
 $('csv').onclick=()=>{
  const entries=[...new Set([current,...(pinned?[pinned]:[]),...results])]
  const data=[['branch','topics','listings','listings_on_ranked_hosts','hosts','ranked_hosts','com','org','net','ca','other'],...entries.map(n=>[label(n),n.topics,n.links,n.linked,n.hosts,n.ranked,...n.suffix])]
  download(data,'directory-days-'+d.date+'.csv')
 }
 function download(data,filename){
  const link=element('a','');link.href=URL.createObjectURL(new Blob([data.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
 }
 function hostButton(host){return button(host,()=>{
  $('host').value=host;lookup()
  $('host').focus({preventScroll:true});$('find').scrollIntoView({block:'start'})
 })}
 async function lookup(){
  const ticket=++request,host=hostname($('host').value),answer=$('answer')
  answer.replaceChildren()
  if(!host){answer.textContent='Enter a hostname such as tucows.com.';return}
  answer.textContent='Looking in the 2015 directory…'
  try{
   const key=String(bucket(host,d.shards)).padStart(2,'0')
   const res=await fetch('./data/hosts-'+key+'.bin')
   if(!res.ok)throw Error('Index unavailable')
   const json=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json()
   if(ticket!==request)return
   const entry=json[host]
   answer.replaceChildren(element('h3',host))
   if(!entry){answer.append(element('p','No exact hostname match in this edition. Try the original subdomain. Absence here says nothing about whether a site was online.'));return}
   const [links,n,ranked,...matches]=entry
   answer.append(element('strong',num(links)+' listing'+(links===1?'':'s')+' · '+num(n)+' grouped '+(n===1?'branch':'branches')),
    element('p',ranked?'An exact match in the 2026 Tranco list.':'No exact match in the 2026 Tranco list.'))
   if(n>matches.length)answer.append(element('p','Showing the first '+matches.length+' branches in directory order.'))
   for(const ix of matches)answer.append(button(label(nodes[ix])+' ↑',()=>pick(nodes[ix],true),'text match'))
   const wayback=element('a','Check the Wayback Machine for 2015 captures ↗')
   wayback.href='https://web.archive.org/web/2015*/http://'+host+'/'
   wayback.rel='noreferrer';answer.append(wayback)
  }catch{
   if(ticket===request)answer.textContent='The lookup index could not open. Try again in a current browser with gzip stream support.'
  }
 }
 $('examples').replaceChildren(...cfg.examples.map(hostButton))
 $('look').onsubmit=e=>{e.preventDefault();lookup()}
 $('host').oninput=()=>{request++;$('answer').replaceChildren()}
 const hash=()=>{
  const p=new URLSearchParams(location.hash.slice(1))
  if(current&&!p.has('branch'))return
  pinned=valid(p.get('compare'));pick(valid(p.get('branch'))||byPath.get(cfg.default))
 }
 window.addEventListener('hashchange',hash);hash()
 json('localities').then(data=>{
  if(data.date!==d.date)throw Error('Different locality edition')
  showPlace=mountPlaces(data,cfg.places,tree,pick,{$,num,button,element,percent,download,hostButton})
  showPlace(current.path)
 }).catch(e=>{
  $('placeContent').hidden=true
  $('placeIntro').textContent='Canadian place data could not open. Reload to try again.'
  console.error(e)
 })
}
Promise.all(['directory','guide'].map(json)).then(start).catch(e=>{$('heading').textContent='Unable to open directory';$('error').textContent='Reload to try again.';console.error(e)})
