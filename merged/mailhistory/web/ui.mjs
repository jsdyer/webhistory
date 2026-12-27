export const $ = id => document.getElementById(id)
export function el(tag, text, cls){
  const n = document.createElement(tag)
  if(text!==undefined) n.textContent=text
  if(cls) n.className=cls
  return n
}
export function link(text, url){
  const a=el('a',text+' ↗')
  if(!url.startsWith('https://'))throw Error('Unexpected reference')
  a.href=url
  a.target='_blank'
  a.rel='noreferrer'
  return a
}
export function optionList(element, options){
  element.replaceChildren(...options.map(([id,name])=>new Option(name,id)))
}
export function filterList(element, values, label){
  optionList(element,[['',label],...[...new Set(values)].sort().map(v=>[v,v])])
}
export function choose(ids, rows, fallback){
  return ids?.length===2 && ids.every(id=>rows.some(row=>row.id===id)) ? ids : fallback
}
export function format(n, dp=2){
  return n.toLocaleString('en-CA',{maximumFractionDigits:dp})
}
export const date = raw=>new Date(raw+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',year:'numeric',month:'short',day:'numeric'})
export function setHash(hash){
  history.replaceState(null,'','#'+hash)
}
export function download(button,filename,fields,values){
  button.disabled=!values.length
  button.onclick=()=>{
    const content=[fields,...values].map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')
    const node=el('a')
    node.download=filename+'.csv'
    node.href=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=UTF-8'}))
    node.click()
    setTimeout(()=>URL.revokeObjectURL(node.href),1000)
  }
}
