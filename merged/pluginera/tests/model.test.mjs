import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {decode,normalize,counts,switches,tableRows,sum,urlState,exportCSV} from '../web/model.mjs'
const data=JSON.parse(fs.readFileSync('web/data/catalogue.json'))
const editions=decode(data),latest=editions.find(e=>e.date==='2026-12-20')
const config=params=>normalize(editions,{edition:latest.date,...params},2018)

test('default comparison reconciles saved figures and uses the whole selected year',()=>{
 const state=config({})
 const {left,right,yearTotal,total,unknown}=counts(latest,state)
 assert.deepEqual([state.a,state.b,state.year],['Flash','HTML5',2018])
 assert.deepEqual([left.current,right.current,yearTotal],[1091,1573,2676])
 assert.deepEqual([left.annual[2017],right.annual[2017]],[1531,1375])
 assert.equal(left.peakYear,2011)
 assert.equal(right.peakYear,2021)
 assert.equal(left.peak,6254)
 assert.equal(left.undated,76038)
 assert.equal(total,187459)
 assert.equal(unknown,95520)
 assert.ok(switches(left.values,right.values,latest.years).includes(2018))
})
test('all snapshots, libraries and publisher buckets count every source row exactly once',()=>{
 for(const e of editions){
  for(const [lib,n] of Object.entries(e.totals)){
   for(const by of ['platform','publisher']){
    const state=config({by,library:lib})
    const series=counts(e,state)
    assert.equal(series.total,n)
    assert.equal(series.total-series.unknown,sum(e.years.map(y=>counts(e,{...state,year:y}).yearTotal)))
    for(const row of [series.left,series.right])assert.equal(row.undated+sum(row.values),row.total)
   }
  }
  assert.equal(counts(e,config({library:'both'})).total,e.total)
 }
})
test('a platform and publisher slice count the same records in both directions',()=>{
 const filtered=counts(latest,config({scope:'Newgrounds',year:2007})).left
 const reverse=counts(latest,config({by:'publisher',scope:'Flash',year:2007})).left
 assert.deepEqual(filtered.values,reverse.values)
 assert.ok(filtered.current>0)
 const pair=counts(latest,config({by:'publisher',year:2007}))
 assert.deepEqual([pair.left.current,pair.right.current],[497,464])
})
test('missing years remain in totals, absent years stay zero and counts vary with edition',()=>{
 const state=config({})
 const early=editions.find(e=>e.date==='2024-03-20')
 const before=counts(early,state)
 assert.deepEqual([before.left.current,before.right.current],[997,1337])
 const blank=counts(latest,config({a:'Shockwave',year:2023}))
 assert.equal(blank.left.current,0)
 const table=tableRows(before,early.years)
 assert.equal(table.at(-2)[0],'Unknown')
 assert.equal(table.at(-1)[1],before.left.total)
 assert.ok(exportCSV(state,before,early.years).includes('"997","1337"'))
})
test('lead changes skip ties and any number of blank years',()=>{
 assert.deepEqual(switches([0,4,0,3,2],[0,3,0,3,8],[1,2,3,4,5]),[5])
})
test('a newly configured platform and publisher are selectable and shareable',()=>{
 const e=structuredClone(latest)
 e.platforms.push('Test Lab');e.publishers.push('Example & Co.')
 e.entries.push({platform:'Test Lab',publisher:'Example & Co.',library:'arcade',year:2009,count:11})
 const state=normalize([e],{a:'Test Lab',b:'Test Lab',scope:'Example & Co.',year:2009},2018)
 assert.notEqual(state.a,state.b)
 assert.deepEqual(Object.fromEntries(new URLSearchParams(urlState(state).slice(1))).scope,'Example & Co.')
 assert.equal(counts(e,state).left.current,11)
 const invalid=config({year:'not a year',a:'<a>',scope:'unknown',by:'wat'})
 assert.deepEqual(invalid,config({}))
})
