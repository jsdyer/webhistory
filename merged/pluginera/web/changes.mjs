import {trace,urlState} from './model.mjs'
const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('en-CA')
function el(tag,text,style=''){
 const n=document.createElement(tag)
 n.textContent=text
 n.className=style
 return n
}
const labels=[
 ['added','ID only in later edition'],
 ['dated','Existing ID gained a year'],
 ['movedIn','Other existing IDs moved in'],
 ['movedOut','Existing IDs moved out'],
 ['absent','ID only in earlier edition']
]
export function showChanges(transitions,editions,state,seek){
 const change=transitions.find(t=>t.to===state.edition)||transitions.find(t=>t.from===state.edition)
 $('ledger').hidden=!change
 if(!change)return
 const editionsUsed=[change.from,change.to].map(date=>editions.find(e=>e.date===date))
 $('links').replaceChildren(...editionsUsed.map(e=>{
  const a=el('a',e.date+' · SQLite ↗')
  a.href=e.source
  return a
 }))
 const mark=$('changes')
 const rows=[state.a,state.b].map(name=>({name,counts:trace(change,editions,state,name)}))
 const peak=Math.max(1,...rows.flatMap(r=>labels.map(([key])=>r.counts?.[key]||0)))
 const yr=state.year
 $('audit-year').textContent=yr
 $('audit-scope').textContent=(state.library==='both'?'Both libraries':state.library==='arcade'?'Arcade':'Theatre')+
    (state.scope?' · '+state.scope:'')+' · '+change.from+' to '+change.to
 const common=editionsUsed[0].years.filter(y=>editionsUsed[1].years.includes(y))
 for(const [id,step] of [['rewind',-1],['forward',1]]){
  const btn=$(id)
  const next=step<0?common.filter(y=>y<yr).at(-1):common.find(y=>y>yr)
  btn.disabled=!next
  btn.textContent=step<0?'← '+(next||'Earlier'):(next||'Later')+' →'
  btn.onclick=()=>{if(next)seek(next)}
 }
 $('traceLink').href=urlState(state)+'&inspect=changes'
 mark.replaceChildren(...rows.map(({name,counts},index)=>{
  const card=el('article','')
  card.append(el('h3',name))
  if(!counts){
   card.append(el('p','This year or label is outside one of the two editions. Choose another year or label.'))
   return card
  }
  const {before,after,net,kept}=counts
  const line=el('div','','delta')
  line.append(el('b',fmt(before)+' → '+fmt(after)),el('strong',(net>0?'+':'')+fmt(net)+' net'))
  card.append(line,el('p',fmt(kept)+' matched this selection in both editions.'))
  for(const [key,label] of labels){
   const plus=key!=='movedOut'&&key!=='absent',n=counts[key]
   const item=el('div','',plus?'gain':'loss')
   const meter=el('span','')
   const fill=el('i','')
   fill.style.width=(100*n/peak)+'%'
   meter.append(fill)
   item.append(el('span',label),el('b',(n?(plus?'+':'−'):'')+fmt(n)),meter)
   card.append(item)
  }
  return card
 }))
 $('traceCSV').disabled=rows.every(r=>!r.counts)
 $('traceCSV').onclick=()=>{
  const fields=['before','kept',...labels.map(row=>row[0]),'after','net']
  const table=[['from','to','library','year','by','name','scope',...fields],...rows.filter(r=>r.counts).map(({name,counts})=>
   [change.from,change.to,state.library,yr,state.by,name,state.scope||'All',...fields.map(key=>counts[key])])]
  const csv=table.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')
  const a=el('a','')
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
  a.download='plugin-era-changes-'+yr+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
}
