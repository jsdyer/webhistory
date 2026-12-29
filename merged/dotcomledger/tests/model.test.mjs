import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {compare,csv,profitMap,mapComparison,ratio,selection,shareKey,validate,years} from '../web/model.mjs'
const data=JSON.parse(fs.readFileSync(new URL('../web/data/ledger.json',import.meta.url)))
const get=(value='')=>compare(data,selection(data,value))
test('published source references and examples pass validation',()=>{
  assert.equal(validate(data),data)
  assert.ok(years(data).includes(2000))
  for(const p of data.presets) assert.equal(shareKey(selection(data,shareKey(p))),shareKey(p))
})
test('signed Amazon and eBay US$100 comparison',()=>{
  const [a,b]=get('#company=amazon&vs=ebay&year=2000&metric=net').pair
  assert.equal(a.value.toFixed(2),'-51.10')
  assert.equal(b.value.toFixed(2),'11.19')
  assert.equal(a.r.revenue,2761983)
  assert.equal(a.r.net,-1411273)
  assert.equal(a.r.operating,-863880)
  assert.ok(get('#company=amazon&year=2002&metric=operating').pair[0].value>0)
  assert.ok(get('#company=amazon&year=2002&metric=net').pair[0].value<0)
})
test('extreme losses are preserved and the comparison uses matching years',()=>{
  const q=get('#company=webvan&vs=google&year=2003')
  assert.deepEqual(q.available,[1999,2000])
  assert.equal(q.pair[0].r.year,2000)
  assert.ok(q.pair[0].value < -100)
  assert.equal(ratio({net:0,revenue:1},'net'),0)
  assert.ok(get('#year=2003').ranking.every(c=>c.id!=='webvan'))
  assert.equal(get('#year=2003').ranking[0].id,'askjeeves')
})
test('arbitrary fragments cannot create records or name a prototype property',()=>{
  const a=selection(data,'#company=foo&vs=%3Cscript%3E&year=1e999&metric=constructor')
  assert.equal(a.metric,'net')
  assert.ok(Number.isInteger(a.year))
  assert.ok(!shareKey(a).includes('script'))
  const b=selection(data,'#company=ebay&vs=ebay')
  assert.notEqual(b.company,b.vs)
})
test('number of companies can grow and all observed years are exported',()=>{
  const d=structuredClone(data)
  d.companies.push({...d.companies[0],id:'example',name:'Example, Inc.'})
  validate(d)
  const q=selection(d,'#company=example&vs=ebay&year=2000')
  const rows=compare(d,q).ranking
  assert.equal(rows.length,get().ranking.length+1)
  assert.equal(q.company,'example')
  const file=csv(d)
  assert.match(file,/"Example, Inc.",2000,2761983,-863880,-1411273/)
  assert.equal(file.trim().split('\r\n').length,d.companies.flatMap(c=>c.years).length+1)
})
test('incomplete, duplicate and malformed accounting inputs fail validation',()=>{
  for(const edit of [{revenue:0},{net:null},{operating:1.2},{source:'unknown'},{year:2026}]){
    const d=structuredClone(data)
    Object.assign(d.companies[0].years[0],edit)
    assert.throws(()=>validate(d))
  }
  const d=structuredClone(data)
  d.companies.push(d.companies[0])
  assert.throws(()=>validate(d))
})
test('net and operating income are separate, including earnings outside operations',()=>{
  const [cnet,real]=get('#company=cnet&vs=realnetworks&year=1999&metric=net').pair
  assert.equal(cnet.value.toFixed(2),'371.10')
  assert.equal(ratio(cnet.r,'operating').toFixed(2),'-54.42')
  assert.equal(real.r.net,6926)
  assert.equal(real.r.operating,-3040)
  // Retain losses before preferred dividends and after discontinued operations.
  assert.equal(get('#company=infospace&year=1999').pair[0].r.net,-80202)
  assert.equal(get('#company=ivillage&year=1999').pair[0].r.net,-93001)
  assert.equal(get('#company=askjeeves&year=2003').pair[0].r.net,26049)
})
test('profit map keeps missing coverage out of the denominator',()=>{
  const {rows,columns}=profitMap(data,'net')
  assert.equal(rows.length,data.companies.length)
  assert.deepEqual(columns.map(c=>[c.year,c.profits,c.reported]),[
    [1999,6,18],[2000,3,18],[2001,3,17],[2002,3,17],[2003,8,17]
  ])
  assert.equal(rows.find(row=>row.c.id==='webvan').points.at(-1),null)
  const split=profitMap(data,'operating','split')
  assert.equal(split.hits,6)
  assert.ok(split.rows.every(row=>row.points.some(p=>p?.match && p.r.net*p.r.operating<0)))
  assert.deepEqual(split.columns.at(-1),{year:2003,profits:3,reported:6})
})
test('turnarounds require adjacent years, with a strictly positive and a strictly negative result',()=>{
  const turned=metric=>profitMap(data,metric,'recovery').rows.find(row=>row.c.id==='amazon')
  assert.equal(turned('net').points.find(p=>p?.match).r.year,2003)
  assert.equal(turned('operating').points.find(p=>p?.match).r.year,2002)
  const c={id:'custom',name:'Custom',years:[1999,2001,2002,2003,2004].map((year,i)=>({
    year,revenue:100,net:[-2,1,0,-3,2][i],operating:0
  }))}
  const d=structuredClone(data)
  d.companies.push(c)
  const row=profitMap(d,'net','recovery').rows.find(r=>r.c.id==='custom')
  assert.deepEqual(row.points.filter(p=>p?.match).map(p=>p.r.year),[2004])
  assert.ok(!profitMap(d,'net','decline').rows.some(r=>r.c.id==='custom'))
  assert.ok(!profitMap(d,'net','split').rows.some(r=>r.c.id==='custom'))
})
test('map cells keep the selected year, including after a comparison with limited coverage',()=>{
  const state=selection(data,'#company=webvan&vs=ebay&year=2000')
  const next=mapComparison(data,state,'cnet',2003)
  assert.deepEqual(next,{company:'cnet',vs:'ebay',year:2003,metric:'net'})
  for(const {c,points} of profitMap(data,'net').rows){
    for(const p of points.filter(Boolean)){
      const q=mapComparison(data,state,c.id,p.r.year)
      assert.deepEqual(selection(data,q),q)
      assert.equal(q.company,c.id)
      assert.equal(q.year,p.r.year)
    }
  }
})
