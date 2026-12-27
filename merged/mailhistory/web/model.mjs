export function amount(value, min, max){
  const n=Number(value)
  return String(value).trim()&&Number.isFinite(n)&&n>=min&&n<=max?n:null
}
export function available(row,reservedGB){
  if(!row.shared)return row.mb
  if(reservedGB===null||reservedGB<0||reservedGB*1000>row.mb)return null
  return Math.round((row.mb-reservedGB*1000)*1e6)/1e6
}
export function capacity(mb,kb){
  if(mb===null||!Number.isFinite(kb)||kb<=0)return null
  return Math.floor(Math.round(mb*1e6)/Math.round(kb*1000))
}
export const encodedBytes=bytes=>Math.ceil(bytes/3)*4
export const maxBytes=r=>r.amount*(r.unit==='MiB'?1048576:1e6)
export function evaluate(row,bytes,encoding,extra=0){
  const used=encoding&&row.scope==='Whole incoming message'?messageBytes(bytes,extra).total:bytes
  return used>maxBytes(row)?'Over limit':used===maxBytes(row)?'At limit':'Below limit'
}
export function select(data,q,provider,tier){
  return data.filter(r=>(!provider||r.provider===provider)&&(!tier||tier===r.tier)&&
   [r.date,r.note,r.title,r.provider].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
}

// RFC 2045 §6.8. The final separator, if present, belongs in the allowance.
export function messageBytes(bytes,extra=0){
  const base64=encodedBytes(bytes)
  const breaks=2*Math.max(0,Math.ceil(base64/76)-1)
  return {bytes,base64,breaks,extra,total:base64+breaks+extra}
}
export function photoFit(mb,total,photos){
  if(mb===null||total<=0)return null
  const room=Math.round(mb*1e6)
  const count=Math.min(photos,Math.floor(room/total))
  return {count,remaining:room-count*total,shortage:Math.max(0,photos*total-room)}
}

// HTTP Archive measures KB in 1,024 bytes. A webmail kB here is 1,000 bytes.
export function desktopBytes(metrics,date){
  const series=metrics?.bytesTotal
  if(!series || !Object.hasOwn(series.rows,date))return null
  const kb=series.rows[date][0]?.[series.fields.indexOf('p50')]
  return Number.isFinite(kb)&&kb>0 ? Math.round(kb*1024) : null
}
