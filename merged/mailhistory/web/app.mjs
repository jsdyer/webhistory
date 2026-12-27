import {$,el,link,format,date,optionList,filterList,choose,download,setHash} from './ui.mjs'
import {amount,available,capacity,desktopBytes,messageBytes,photoFit,evaluate,select} from './model.mjs'
const d=await fetch('./quotas.json').then(r=>r.json())
const rows=d.records.slice().sort((a,b)=>a.date.localeCompare(b.date))
const volume=n=>n===null?'—':n>=1000?format(n/1000,6)+' GB':format(n,6)+' MB'
const title=r=>r.provider+' · '+r.title
const sides=['a','b']
let pair, pageDate, archive
function clearPageExample(){
  pageDate=null
  $('pageExample').hidden=true
}
async function applyPageExample(date){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return
  const original=location.hash
  try {
    archive ??= await fetch('../data.json').then(r=>r.json())
  } catch {return}
  if(original!==location.hash)return
  const bytes=desktopBytes(archive.metrics,date)
  if(bytes===null)return
  pageDate=date
  $('size').value=bytes/1000
  const back=el('a','See the page size in Web History →')
  back.href='../#metric=bytesTotal&field=p50&to='+date
  const note=$('pageExample')
  note.replaceChildren(el('strong',date+' · '+format(bytes/1000,3)+' kB per message'),
    ' · Each message uses the space of the median desktop page from that HTTP Archive crawl. ',back)
  note.hidden=false
}
function calculate(){
  const kb=amount($('size').value,.001,1e9)
  const reserve=amount($('reserve').value,0,Number($('reserve').max))
  const mb=pair.map(r=>available(r,reserve))
  const maximum=Math.max(...mb,0)
  sides.forEach((key,i)=>{
    const n=capacity(mb[i],kb)
    $('value'+key).textContent=volume(mb[i])
    $('bar'+key).style.width=(maximum?100*mb[i]/maximum:0)+'%'
    $('estimate'+key).textContent=n===null?'Check the size below':format(n)+(n===1?' message':' messages')
  })
  let summary
  if(mb.includes(null))summary='Enter shared usage between 0 and '+$('reserve').max+' GB.'
  else if(kb===null)summary='Enter a positive stored message size from 0.001 to 1,000,000,000 kB.'
  else if(!Math.min(...mb))summary='No room remains in at least one mailbox. Lower the reserved space to compare.'
  else if(mb[0]===mb[1])summary='These two mailboxes have the same available storage.'
  else {
    const [x,y]=mb[0]>mb[1]?[0,1]:[1,0]
    summary=title(pair[x])+' has '+format(mb[x]/mb[y],3)+' times as much available space as '+title(pair[y])+'.'
  }
  $('summary').textContent=summary
  drawRoll(mb)
}
function compare(ids,fromRow=false,roll=false){
  const selected=choose(ids,rows,d.pair)
  pair=selected.map(id=>rows.find(r=>r.id===id))
  const shared=pair.find(r=>r.shared)
  $('pool').hidden=!shared
  $('reserve').max=shared?String(shared.mb/1000):'15'
  for(const [i,k] of sides.entries()){
    const r=pair[i]
    $(k).value=r.id
    $('title'+k).textContent=title(r)
    $('note'+k).textContent=r.note
    $('source'+k).textContent=r.tier+' · '+date(r.date)+' ↗'
    $('source'+k).href=r.source
  }
  const hash='compare='+selected.join(',')
  const example=pageDate?'&page='+pageDate:''
  $('perma').href='#'+hash+example
  $('rollLink').href='#'+hash+'&scene=roll'
  setHash(hash+(roll?'&scene=roll':example))
  calculate()
  if(fromRow){$('compare').scrollIntoView({block:'start'});$('a').focus({preventScroll:true})}
}
for(const k of sides){
  optionList($(k),rows.map(r=>[r.id,r.date.slice(0,4)+' · '+title(r)+' · '+volume(r.mb)]))
  $(k).onchange=()=>compare(sides.map(id=>$(id).value))
}
function editSize(){
  if(pageDate){
    clearPageExample()
    compare(pair.map(r=>r.id))
  } else calculate()
}
$('size').oninput=editSize
$('reserve').oninput=calculate
for(const b of document.querySelectorAll('[data-kb]')){
  b.onclick=()=>{$('size').value=b.dataset.kb;editSize()}
}
$('reset').onclick=()=>{clearPageExample();$('size').value=50;$('reserve').value=0;compare(d.pair)}
$('shared').onclick=()=>{$('reserve').value=7;compare(['gmail-ten','gmail-pool'])}
$('upgrade').onclick=()=>compare(['hot-before','hot-upgrade'])
$('fast').onclick=()=>compare(['fast-enh04','fast-enh13'])
const yahoo=['yahoo-launch','hot-before']
const dsl=['sbc-main','sbc-family']
$('yahoo').onclick=()=>compare(yahoo)
$('dsl').onclick=()=>compare(dsl)
$('japan').onclick=()=>compare(['jp-free-before','jp-free'])
function go(id){
  $(id).scrollIntoView({block:'center'})
  $(id).focus({preventScroll:true})
}
function photoMessage(){
  const kb=amount($('photo').value,.001,1e6)
  const extra=amount($('overhead').value,0,1e5)
  return kb===null||extra===null?null:messageBytes(Math.round(kb*1000),Math.round(extra*1000))
}
function drawRoll(mb){
  const m=photoMessage()
  const count=d.roll.photos
  $('apply').disabled=$('tryFile').disabled=!m
  $('sheets').replaceChildren()
  $('rollTotal').textContent=''
  if(!m){
    $('math').textContent='Enter a photo size from 0.001 to 1,000,000 kB and an allowance from 0 to 100,000 kB.'
    return
  }
  $('math').replaceChildren(
    el('strong',format(m.bytes)+' photo bytes → '+format(m.total)+' bytes per email'),
    el('small',format(m.base64)+' Base64 bytes + '+format(m.breaks)+' for line breaks + '+format(m.extra)+' for text and headers')
  )
  pair.forEach((r,i)=>{
    const fit=photoFit(mb[i],m.total,count)
    const panel=el('article',undefined,'panel')
    panel.append(el('h3',title(r)),link(date(r.date)+' · '+volume(mb[i])+' available',r.source))
    if(fit){
      const film=el('div',undefined,'film')
      film.setAttribute('aria-hidden','true')
      for(let j=0;j<count;j++)film.append(el('span',String(j+1).padStart(2,'0'),j<fit.count?'fits':''))
      const room=fit.shortage?format(fit.shortage)+' more bytes needed for the full roll.':format(fit.remaining)+' bytes left after the full roll.'
      panel.append(el('strong',fit.count+' of '+count+' photos fit'),film,el('p',room,'explain'))
    }else panel.append(el('p','Check your shared space above.'))
    $('sheets').append(panel)
  })
  $('rollTotal').textContent='The full roll takes '+format(m.total*count/1e6,6)+' MB in '+count+' separate emails.'
}
function showRoll(ids){
  compare(ids,false,true)
  $('roll').scrollIntoView()
  $('roll').focus({preventScroll:true})
}
$('rollJump').onclick=e=>{e.preventDefault();showRoll(yahoo)}
$('firstRoll').onclick=()=>showRoll(yahoo)
$('dslRoll').onclick=()=>showRoll(dsl)
$('choosePlans').onclick=()=>go('a')
$('photo').oninput=$('overhead').oninput=calculate
for(const b of document.querySelectorAll('[data-photo]')){
  b.onclick=()=>{$('photo').value=b.dataset.photo;calculate()}
}
$('apply').onclick=()=>{
  $('size').value=photoMessage().total/1000
  editSize()
  go('size')
}
$('tryFile').onclick=()=>{
  $('file').value=photoMessage().bytes/1e6
  $('extra').value=photoMessage().extra/1000
  $('encoded').checked=true
  check()
  go('file')
}
function check(){
  const file=amount($('file').value,.000001,1e6)
  const bytes=Math.round(file*1e6)
  const encode=$('encoded').checked
  $('extra').disabled=!encode
  const headers=encode?amount($('extra').value,0,1e5):0
  const valid=file!==null&&headers!==null
  const extra=Math.round(headers*1000)
  $('fileStatus').textContent=!valid?'Check the file size (one byte to 1,000,000 MB) and text allowance (0 to 100,000 kB).':
    'Raw file '+format(bytes)+' bytes · '+(encode?'Encoded email estimate '+format(messageBytes(bytes,extra).total)+' bytes including line breaks and the allowance. Only the whole-message row uses this size.':'Using raw size only.')
  $('limits').replaceChildren(...d.attachments.map(r=>{
    const div=el('div',undefined,'limit')
    const brand=el('span',r.scope)
    brand.prepend(el('b',r.title))
    const verdict=!valid?'Check size':evaluate(r,bytes,encode,extra)
    div.append(brand,el('span',r.amount+' '+r.unit),link(date(r.date),r.source),el('strong',verdict,verdict==='Below limit'?'below':'over'))
    return div
  }))
}
$('file').oninput=$('extra').oninput=$('encoded').onchange=check
filterList($('provider'),rows.map(r=>r.provider),'Every provider')
filterList($('tier'),rows.map(r=>r.tier),'Every type')
function list(){
  const visible=select(rows,$('query').value,$('provider').value,$('tier').value)
  $('count').textContent=visible.length+' of '+rows.length+' offers'
  $('list').replaceChildren(...visible.map(r=>{
    const div=el('div',undefined,'record')
    const controls=el('span',undefined,'tools')
    for(const [i,k] of sides.entries()){
      const b=el('button','Set '+k.toUpperCase())
      b.setAttribute('aria-label','Set '+k.toUpperCase()+' to '+title(r)+' '+r.date)
      b.onclick=()=>compare(pair.map((item,j)=>i===j?r.id:item.id),true)
      controls.append(b)
    }
    div.append(el('b',title(r)),el('span',volume(r.mb)+' · '+r.tier),link(date(r.date),r.source),controls)
    return div
  }))
  if(!visible.length)$('list').append(el('p','No match. Clear your filters and try a shorter name.','explain'))
  $('list').scrollTop=0
  const fields=['date','provider','title','tier','mb','shared','note','source']
  download($('csv'),'mailbox-history',fields,visible.map(r=>fields.map(field=>r[field])))
}
$('query').oninput=$('provider').onchange=$('tier').onchange=list
$('clear').onclick=()=>{$('query').value=$('provider').value=$('tier').value='';list()}
async function route(){
  const params=new URLSearchParams(location.hash.slice(1))
  const ids=params.get('compare')?.split(',')
  if(!pair||params.get('scene')==='roll'){
    $('photo').value=d.roll.photoKB
    $('overhead').value=d.roll.extraKB
    $('reserve').value=0
  }
  if(pageDate){clearPageExample();$('size').value=50}
  if(params.get('scene')==='roll')showRoll(ids)
  else {
    const hash=location.hash
    if(params.has('page'))await applyPageExample(params.get('page'))
    if(hash===location.hash)compare(ids)
  }
}
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#compare='))route()})
await route();list();check()
document.body.dataset.ready='true'
