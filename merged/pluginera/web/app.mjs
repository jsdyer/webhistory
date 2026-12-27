import {showChanges} from './changes.mjs'
import {decode,dimensions,normalize,counts,switches,urlState,tableRows,exportCSV,sum} from './model.mjs'

const $=id=>document.getElementById(id)
const el=(tag,text,cls)=>{
 const node=document.createElement(tag)
 if(text!==undefined)node.textContent=text
 if(cls)node.className=cls
 return node
}
const part=(tag,attrs={},text)=>{
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v)
 if(text!==undefined)node.textContent=text
 return node
}
const fmt=n=>n.toLocaleString('en-CA')
const percent=(x,n)=>!n?'—':(100*x/n).toFixed(1)+'%'
const noun=n=>n===1?'entry':'entries'
const group=l=>({both:'Both libraries',arcade:'Arcade',theatre:'Theatre'})[l]
const axis=key=>key==='publisher'?'Publisher':'Platform'
const options=(node,values,current)=>{node.replaceChildren(...values.map(v=>new Option(v,v)));node.value=current}
const hash=()=>Object.fromEntries(new URLSearchParams(location.hash.slice(1)))
const pageHref=state=>location.href.split('#')[0]+urlState(state)

function chart(container,years,series,state,seek){
 const w=Math.max(210,Math.floor(container.clientWidth)),small=w<590,h=small?205:228
 const l=small?39:51,r=12,t=12,b=h-28,step=(w-l-r)/(years.length-1||1)
 const max=Math.max(1,series.left.peak,series.right.peak)
 const scale=10**Math.max(0,Math.floor(Math.log10(max))-1)
 const top=Math.ceil(max/(4*scale))*4*scale
 const x=i=>l+i*step, y=v=>b-(b-t)*v/top
 const index=years.indexOf(state.year),point=x(index)
 const svg=part('svg',{width:'100%',height:h,viewBox:'0 0 '+w+' '+h,role:'img','aria-label':
   'Entries by release year, '+years[0]+' to '+years.at(-1)+'. '+state.year+' · '+state.a+' '+series.left.current+', '+state.b+' '+series.right.current+'. Exact values are in the table below.'})
 for(let i=0;i<=4;i++){
  const v=top*i/4
  svg.append(part('line',{x1:l,x2:w-r,y1:y(v),y2:y(v),stroke:'#504364','stroke-dasharray':i?'3 4':'none'}))
  svg.append(part('text',{x:l-6,y:y(v)+4,'text-anchor':'end'},fmt(v)))
 }
 const stride=Math.ceil(years.length/(small?5:10))
 years.forEach((v,i)=>{
  if(i%stride===0&&i<years.length-1-stride*.5||i===years.length-1){
   svg.append(part('text',{x:x(i),y:b+19,'text-anchor':i===years.length-1?'end':i===0?'start':'middle'},v))
  }
 })
 svg.append(part('rect',{x:point-5,y:t,width:10,height:b-t,fill:'#fff','fill-opacity':.055}))
 svg.append(part('line',{x1:point,x2:point,y1:t-4,y2:b,stroke:'#f8f6ff','stroke-width':1.5}))
 const dots=[]
 ;[series.left,series.right].forEach((record,i)=>{
  const c=i?'#ffae7e':'#6ef1d5'
  const path=record.values.map((v,j)=>x(j)+','+y(v)).join(' ')
  svg.append(part('polygon',{points:path+' '+x(years.length-1)+','+b+' '+l+','+b,fill:c,'fill-opacity':0.09}))
  svg.append(part('polyline',{points:path,fill:'none',stroke:c,'stroke-width':3,'stroke-linejoin':'round','stroke-dasharray':i?'8 4':'none'}))
  const cy=y(record.current),attrs={fill:c,stroke:'#1c122f','stroke-width':2}
  dots.push(i?part('rect',{...attrs,x:point-4.5,y:cy-4.5,width:9,height:9,transform:'rotate(45 '+point+' '+cy+')'}):part('circle',{...attrs,cx:point,cy,r:7}))
 })
 svg.append(...dots)
 svg.onclick=ev=>{
  const pos=ev.clientX-svg.getBoundingClientRect().left
  const i=Math.max(0,Math.min(years.length-1,Math.round((pos-l)/step)))
  seek(years[i])
 }
 container.replaceChildren(svg)
}

function present(raw){
 const editions=decode(raw)
 let state,edition,series,limit=8,buttons=[]
 const initYear=raw.presets[0].year
 let showWeb=()=>{}
 async function connect(){
  const [{sameYear},index]=await Promise.all([
   import('../game-years.mjs'), fetch('../game-years.json').then(r=>r.json())
  ])
  showWeb=year=>{
   const view=sameYear(index,year)
   const pages=$('same-pages'),browsers=$('same-browsers')
   $('same-date').textContent=view.date
    ? 'Median desktop page · '+view.date+' · '+fmt(view.kb)+' KB'
    : 'No saved HTTP Archive desktop crawl for '+year+'.'
   pages.hidden=!view.compare
   if(view.compare){
    pages.href=view.compare
    pages.textContent='Compare page sizes with '+view.other+' →'
   }
   browsers.hidden=!view.browsers
   if(view.browsers){
    browsers.href=view.browsers
    browsers.textContent='Check browser support in '+view.month+' →'
   }
   $('same-year').hidden=false
  }
  showWeb(state.year)
 }
 connect().catch(()=>{ $('same-year').hidden=true })
 function seek(year){state.year=year;draw()}
 function act(change={},scroll=false){
  state=normalize(editions,{...state,...change},initYear)
  edition=editions.find(e=>e.date===state.edition)
  const {options:labels,limits,secondary}=dimensions(edition,state.by)
  for(const id of ['by','library'])$(id).value=state[id]
  options($('edition'),editions.map(e=>e.date),edition.date)
  for(const side of ['a','b'])options($(side),labels,state[side])
  $('limitLabel').textContent=axis(secondary)
  $('scope').replaceChildren(new Option('All '+axis(secondary).toLowerCase()+'s',''),...limits.map(v=>new Option(v,v)))
  $('scope').value=state.scope
  $('leftLabel').textContent=axis(state.by)+' A';$('rightLabel').textContent=axis(state.by)+' B'
  const slider=$('year');slider.min=edition.years[0];slider.max=edition.years.at(-1)
  $('meta').textContent=edition.date+' · '+fmt(edition.total)+' records from both libraries across '+edition.platforms.length+' primary platforms. '+
   fmt(edition.totals.arcade)+' arcade and '+fmt(edition.totals.theatre)+' theatre records. '+(sum(Object.values(edition.unusual))||'No')+' non-empty date fields failed the year check.'
  $('publishers').textContent='Publisher comparison covers '+(edition.publishers.length-2)+' selected exact labels. Combined credits stay together. “Uncredited” covers blank publisher fields and “Other publisher labels” combines the rest. Publisher labels can identify portals or studios and do not count all appearances on a website.'
  for(const [button,preset] of buttons)button.setAttribute('aria-pressed',String(state.by===(preset.by||'platform')&&state.a===preset.a&&state.b===preset.b))
  limit=8
  examples()
  draw()
  if(scroll)$('console').scrollIntoView({block:'start'})
 }
 function draw(){
  const {a,b,year,by,scope,library}=state
  const years=edition.years
  series=counts(edition,state)
  const {left,right,yearTotal}=series
  $('yearVal').textContent=year
  showWeb(year)
  $('year').value=year
  $('prev').disabled=year===years[0]
  $('next').disabled=year===years.at(-1)
  $('chartTitle').textContent=group(library)+' · '+(scope?scope+' · ':'')+'Entries by release year'
  $('source').textContent='Flashpoint · '+edition.date+' ↗'
  for(const [suffix,record] of [['A',left],['B',right]]){
   $('num'+suffix).textContent=fmt(record.current)
   $('pct'+suffix).textContent=yearTotal?percent(record.current,yearTotal)+' of year':'No dated entries'
  }
  chart($('draw'),years,series,state,seek)
  const delta=left.current-right.current
  $('outcome').textContent=delta?(delta>0?a:b)+' had '+fmt(Math.abs(delta))+' more '+noun(Math.abs(delta))+' in '+year+'.':
   left.current?'Same count in '+year+'.':'No dated entries for this pair in '+year+'.'
  const changes=switches(left.values,right.values,years)
  const next=changes.find(y=>y>year)??changes.find(y=>y!==year)
  $('cross').disabled=!next
  $('cross').textContent=next?(next>year?'Next lead change · ':'Earlier lead change · ')+next:'No other lead change'
  $('cross').onclick=()=>{if(next)seek(next)}
  const previous=year-1,priorA=left.annual[previous]||0,priorB=right.annual[previous]||0
  const button=el('button','Compare with '+previous)
  button.onclick=()=>seek(previous)
  $('last').replaceChildren(button,el('span',a+' · '+fmt(priorA),'inA'),el('span',b+' · '+fmt(priorB),'inB'))
  $('last').hidden=year===years[0]
  $('basis').textContent=fmt(yearTotal)+' '+noun(yearTotal)+' in '+year+' across this selection. '+
   fmt(series.unknown)+' of '+fmt(series.total)+' records lack a usable year and stay off the chart.'
  $('permalink').href=pageHref(state)
  $('shareInfo').textContent=''
  $('rankYear').textContent=year
  $('rankTitle').textContent=(by==='publisher'?'Publishers':'Platforms')+' · '+series.ranked.length
  $('rankNote').textContent='Select a row to change one side of the chart. Counts follow your library and '+(by==='platform'?'publisher':'platform')+' filter.'
  ranks()
  coverage()
  versions()
  showChanges(raw.transitions||[],editions,state,seek)
  const tab=el('table'),head=tab.createTHead().insertRow()
  for(const label of ['Release year',a,b])head.append(el('th',label))
  const body=tab.createTBody()
  for(const [date,n,m] of tableRows(series,years)){
   const row=body.insertRow()
   if(year===date)row.className='selected'
   row.append(el('th',date),el('td',fmt(n)),el('td',fmt(m)))
  }
  $('numbers').replaceChildren(tab)
 }
 function ranks(){
  $('ranks').replaceChildren()
  for(const record of series.ranked.slice(0,limit)){
   const btn=el('button'),bar=el('i')
   bar.style.width=100*record.current/series.ranked[0].current+'%'
   if(record.name===state.a)btn.className='inA'
   if(record.name===state.b)btn.className='inB'
   btn.append(bar,el('span',record.name),el('b',fmt(record.current)))
   btn.onclick=()=>choose($('target').value,record.name,true)
   $('ranks').append(btn)
  }
  if(!series.ranked.length)$('ranks').append(el('p','No dated entries. Move the slider or clear the filter.'))
  $('more').hidden=limit>=series.ranked.length
 }
 function coverage(){
  $('coverage').replaceChildren()
  for(const [i,row] of [series.left,series.right].entries()){
   const wrapper=el('div',undefined,i?'inB':'inA')
   const dated=row.total-row.undated,track=el('div',undefined,'track'),bar=el('i')
   bar.style.width=(row.total?100*dated/row.total:0)+'%'
   track.append(bar)
   wrapper.append(el('strong',row.name+' · '+percent(dated,row.total)),track,el('p',fmt(dated)+' dated · '+fmt(row.undated)+' unknown year'))
   if(row.peakYear){
    const btn=el('button','Peak · '+row.peakYear+' ('+fmt(row.peak)+') ↑')
    btn.onclick=()=>{seek(row.peakYear);$('console').scrollIntoView()}
    wrapper.append(btn)
   }
   $('coverage').append(wrapper)
  }
 }
 function versions(){
  $('versionsIntro').textContent='Compare the two labels for '+state.year+' using each edition. Choose an edition to see its full timeline.'
  $('versions').replaceChildren()
  for(const version of editions){
   const match=counts(version,state)
   const box=el('button')
   box.setAttribute('aria-pressed',String(version===edition))
   box.append(el('b',version.date))
   if(match&&version.years.includes(state.year)){
    for(const [side,cls] of [[match.left,'inA'],[match.right,'inB']])box.append(el('span',side.name+' · '+fmt(side.current),cls))
   }else box.append(el('span','Selection outside this edition'))
   box.disabled=!match||!version.years.includes(state.year)
   box.onclick=()=>act({edition:version.date},true)
   $('versions').append(box)
  }
 }
 function examples(){
  const sel=$('examples')
  sel.replaceChildren()
  const see=$('allExamples')
  see.hidden=edition.examples.length<=8
  see.setAttribute('aria-expanded','false')
  see.textContent='See all '+edition.examples.length+' examples'
  see.onclick=()=>{
   const expand=see.getAttribute('aria-expanded')==='false'
   see.setAttribute('aria-expanded',String(expand))
   see.textContent=expand?'Show fewer examples':'See all '+edition.examples.length+' examples'
   for(const [i,item] of [...sel.children].entries())item.hidden=!expand&&i>=8
   if(!expand)sel.scrollIntoView()
  }
  for(const [y,title,platform,pub,key,library] of edition.examples){
   const card=el('article'),btn=el('button'),a=el('a','Record ↗')
   btn.append(el('small',y+' / '+platform),el('b',title),el('span',pub))
   btn.onclick=()=>act({by:'platform',a:platform,b:platform==='Flash'?'HTML5':'Flash',year:y,scope:'',library},true)
   a.setAttribute('aria-label','Flashpoint record for '+title+' ('+y+')')
   a.href='https://flashpointarchive.org/view?id='+encodeURIComponent(key)
   card.hidden=sel.children.length>=8;card.append(btn,a);sel.append(card)
  }
 }
 function choose(side,name,scroll=false){
  const other=side==='a'?'b':'a'
  act(state[other]===name?{[side]:name,[other]:state[side]}:{[side]:name},scroll)
 }
 function start(){
  state=null
  act(hash())
  if(hash().inspect==='changes')$('ledger').scrollIntoView({block:'start'})
 }
 $('app').hidden=false;$('loading').hidden=true
 for(const preset of raw.presets){
  const btn=el('button',preset.label)
  btn.onclick=()=>act({by:'platform',scope:'',library:'arcade',...preset})
  buttons.push([btn,preset])
  $('presets').append(btn)
 }
 for(const id of ['a','b'])$(id).onchange=()=>choose(id,$(id).value)
 for(const id of ['edition','library','scope'])$(id).onchange=()=>act({[id]:$(id).value})
 $('by').onchange=()=>act({by:$('by').value,scope:'',a:'',b:''})
 $('more').onclick=()=>{limit+=12;ranks()}
 $('year').oninput=()=>seek(Number($('year').value))
 $('prev').onclick=()=>seek(state.year-1)
 $('next').onclick=()=>seek(state.year+1)
 $('share').onclick=async()=>{
  try{await navigator.clipboard.writeText(pageHref(state));$('shareInfo').textContent='Comparison link copied.'}
  catch{$('shareInfo').textContent='Copy the address from “Open this comparison” to share it.'}
 }
 $('download').onclick=()=>{
  const blob=new Blob([exportCSV(state,series,edition.years)],{type:'text/csv;charset=utf-8'})
  const a=el('a');a.href=URL.createObjectURL(blob);a.download='plugin-era-'+state.edition+'-'+state.by+'.csv'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 window.addEventListener('hashchange',start)
 window.addEventListener('resize',()=>chart($('draw'),edition.years,series,state,seek))
 start()
}

fetch('./data/catalogue.json').then(resp=>{
 if(!resp.ok)throw Error('Data file unavailable')
 return resp.json()
}).then(present).catch(err=>{
 $('loading').hidden=false;$('loading').textContent='The catalogue could not be loaded. Please reload this page.'
 console.error(err)
})
