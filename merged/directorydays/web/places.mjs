import {places,rank,stateFor,fragment} from './places-model.mjs'

export function mountPlaces(data,cfg,tree,pick,ui){
 const {$,num,button,element,percent,download,hostButton}=ui
 const rows=places(data)
 const provinces=new Map(rows.map(r=>[r.region,r.province]))
 const names={listings:'listings',hosts:'distinct hostnames'}
 const defaults=()=>stateFor('',rows,cfg)
 let state,ranked,page=0
 const query=$('placeQuery'),area=$('placeProvince'),min=$('placeMinimum'),sort=$('placeSort')
 area.add(new Option('All regions',''))
 for(const [id,label] of provinces)area.add(new Option(label,id))
 for(const n of cfg.minimums)min.add(new Option(n===1?'All sizes':num(n)+' or more',n))
 $('placeIntro').textContent='Choose from '+num(rows.length)+' place folders. A single hostname can appear in many listings. Switch the count to see how much that changes the result.'
 const total=rows.reduce((sum,row)=>sum+row.listings.total,0)
 $('placeScope').textContent='On 22 March 2015, Canada’s Localities branches held '+num(total)+' listings in named place folders. We excluded '+num(data.unassigned)+' listings filed above those folders. These English-language counts reflect the directory’s uneven coverage of cities, towns and some regions. Other language branches can contain more links.'
 $('placeContent').hidden=false
 for(const id of cfg.examples){
  const entry=rows.find(row=>row.id===id)
  if(!entry)continue
  const b=button(entry.name,()=>{
   state={...defaults(),selected:entry}
   if(entry.listings.total<state.minimum)state.minimum=1
   restore()
  })
  b.dataset.place=id
  $('placePresets').append(b)
 }

 function chart(row,key){
  const group=element('div','','tally'),values=row[key],total=values.total
  group.append(element('h4',num(total)+' '+names[key]))
  const band=element('div','','band'),legend=element('div','','placeLegend')
  band.setAttribute('aria-hidden','true')
  for(const [label,count,colour] of [['.ca',values.ca,'ca'],['.com',values.com,'com'],['Other',total-values.ca-values.com,'other']]){
   const cell=element('i','',colour)
   cell.style.width=count*100/total+'%'
   band.append(cell)
   const detail=element('span','')
   detail.append(element('i','',colour),element('b',label),element('strong',num(count)),element('small',percent(count,total)))
   legend.append(detail)
  }
  group.append(band,legend)
  return group
 }

 function focusPlace(){
  $('placeName').focus({preventScroll:true})
  if(matchMedia('(max-width:850px)').matches)$('placeFeature').scrollIntoView({block:'start'})
 }
 $('placeFind').onclick=()=>{query.focus({preventScroll:true});$('placeRanks').scrollIntoView({block:'start'})}
 $('placeJump').onclick=focusPlace
 function feature(){
  const r=state.selected
  const selectedInResults=ranked.includes(r)
  const delta=r[state.unit].ca-r[state.unit].com
  const unit=names[state.unit]
  $('placeName').textContent=r.name
  $('placeArea').textContent=(selectedInResults?'':'Last viewed · ')+r.province+' · March 2015'
  $('placeLead').textContent=delta?
   (delta>0?'.ca led .com':'.com led .ca')+' by '+num(Math.abs(delta))+' '+(Math.abs(delta)===1?unit.slice(0,-1):unit)+'.':
   'Counting '+unit+', .ca and .com were tied.'
  $('placeJump').hidden=!selectedInResults
  $('placeJump').textContent='↑ '+r.name+' · '+$('placeLead').textContent
  $('placeCounts').replaceChildren(chart(r,'listings'),chart(r,'hosts'))
  const repeats=r.listings.total-r.hosts.total
  $('placeHost').hidden=!r.repeat
  if(r.repeat)$('placeHost').replaceChildren(
   hostButton(r.repeat),element('span',num(r.copies)+' listings here. Select to look up the hostname across DMOZ.'))
  $('placeRepeated').textContent=(r.flips?'The lead changes when you count each host once. ':'')+(repeats?num(repeats)+(repeats===1?' listing repeated a hostname.':' listings repeated a hostname.'):'Every listing had its own hostname.')+' Each share uses the full row total, including other endings.'
  $('placePath').textContent='Top/'+r.path
  $('placeLink').href=fragment(state,cfg)
  const branch=tree.byPath.get(r.branch),fallback=tree.byPath.get(r.base)
  $('placeBranch').textContent='Open '+(branch?r.name:r.province+' localities')+' ↑'
  $('placeBranch').onclick=()=>{
   pick(branch||fallback,true)
   $('heading').focus({preventScroll:true})
  }
  for(const b of $('placePresets').children)b.setAttribute('aria-pressed',String(b.dataset.place===r.id))
  for(const b of $('placeList').children)if(b.dataset.place)b.setAttribute('aria-pressed',String(b.dataset.place===r.id))
 }

 function showPage(){
  const list=$('placeList'),start=page*cfg.pageSize,shown=ranked.slice(start,start+cfg.pageSize)
  list.replaceChildren()
  for(const [i,r] of shown.entries()){
   const score=r[state.unit],total=score.total
   const b=button('',()=>{
    state.selected=r
    feature()
    focusPlace()
   },'placeRow')
   const label=element('span','')
   label.append(element('b',r.name),element('small',r.province))
   const right=element('span','')
   right.append(element('b',state.metric==='total'?num(total):percent(score[state.metric],total)),
    element('small',state.metric==='total'?names[state.unit]:num(score[state.metric])+' / '+num(total)))
   b.append(element('span',num(start+i+1)),label,right)
   b.dataset.place=r.id
   b.setAttribute('aria-pressed',String(r===state.selected))
   list.append(b)
  }
  if(!shown.length)list.append(element('p','No matching place. Try All sizes or clear the filters.'))
  $('placePaging').hidden=ranked.length<=cfg.pageSize
  $('placeBack').disabled=page===0
  $('placeNext').disabled=start+shown.length>=ranked.length
  $('placePage').textContent=num(start+1)+'–'+num(start+shown.length)+' of '+num(ranked.length)
 }

 function draw(follow=false){
  ranked=rank(rows,state)
  if(!follow&&ranked.length)state.selected=ranked[0]
  page=follow?Math.floor(Math.max(0,ranked.indexOf(state.selected))/cfg.pageSize):0
  $('placeMatches').textContent=num(ranked.length)+' '+(ranked.length===1?'place':'places')+' · '+(state.metric==='total'?names[state.unit]:'.'+state.metric+' share')
  $('byListings').setAttribute('aria-pressed',String(state.unit==='listings'))
  $('byHosts').setAttribute('aria-pressed',String(state.unit==='hosts'))
  $('placeCSV').disabled=!ranked.length
  showPage()
  feature()
 }

 function restore(){
  query.value=state.query
  area.value=state.region
  min.value=state.minimum
  sort.value=state.metric
  $('placeFlips').checked=state.flips
  draw(true)
 }
 function update(){
  Object.assign(state,{query:query.value,region:area.value,minimum:Number(min.value),metric:sort.value,flips:$('placeFlips').checked})
  draw()
 }
 for(const control of [area,min,sort,$('placeFlips')])control.onchange=update
 query.oninput=()=>{
  if(!state.query&&query.value)min.value='1'
  update()
 }
 $('placeReset').onclick=()=>{state=defaults();restore()}
 for(const [id,value] of [['byListings','listings'],['byHosts','hosts']]){
  $(id).onclick=()=>{state.unit=value;draw(true)}
 }
 for(const [id,step] of [['placeBack',-1],['placeNext',1]]){
  $(id).onclick=()=>{page+=step;showPage();$('placeList').firstElementChild.focus()}
 }
 $('placeCSV').onclick=()=>{
  const header=['date','region','place','source_folder','listings','ca_listings','com_listings','hosts','ca_hosts','com_hosts','repeat_host','repeat_listings']
  const exportRows=ranked.map(r=>[data.date,r.province,r.name,'Top/'+r.path,r.listings.total,r.listings.ca,r.listings.com,r.hosts.total,r.hosts.ca,r.hosts.com,r.repeat||'',r.copies||''])
  download([header,...exportRows],'directory-places-'+data.date+'.csv')
 }

 function open(){
  const params=new URLSearchParams(location.hash.slice(1))
  if(state&&!params.has('place'))return
  state=stateFor(location.hash,rows,cfg)
  if(!params.has('min')&&state.selected.listings.total<state.minimum)state.minimum=1
  restore()
  if(params.has('place')||location.hash==='#places')$('places').scrollIntoView({block:'start'})
 }
 window.addEventListener('hashchange',open)
 open()
 // Keep the general directory usable even if the supplementary file fails.
 const byBranch=new Map(rows.filter(r=>r.branch).map(r=>[r.branch,r]))
 const byProvince=new Map(rows.map(r=>[r.base,r]))
 return path=>{
  const target=$('comparePlace'),place=byBranch.get(path),province=byProvince.get(path)
  target.hidden=!place&&!province
  if(target.hidden)return
  target.textContent=place?'Compare .ca and .com in '+place.name+' ↓':'Explore places in '+province.province+' ↓'
  target.onclick=()=>{
   if(place){
    if(state.selected!==place||!ranked.includes(place)){
     state={...defaults(),selected:place}
     if(place.listings.total<state.minimum)state.minimum=1
    }
   }else{
    const region=province.region
    state={...defaults(),region,minimum:1}
    state.selected=rank(rows,state)[0]
   }
   restore()
   $('places').scrollIntoView({block:'start'})
   $('placeName').focus({preventScroll:true})
  }
 }
}
