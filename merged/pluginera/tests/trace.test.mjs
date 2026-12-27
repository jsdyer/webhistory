import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {trace,decode} from '../web/model.mjs'
const data=JSON.parse(readFileSync(new URL('../web/data/catalogue.json',import.meta.url)))
const editions=decode(data),pair=data.transitions[0]
test('every cell on both sides reconciles to the database totals',()=>{
 for(const [side,date] of [pair.from,pair.to].entries()){
  const rows=data.editions.find(e=>e.date===date).rows
  const totals=rows.map(()=>0)
  for(const row of pair.pairs){
   assert.ok(Number.isInteger(row[2])&&row[2]>0)
   if(row[side]!==-1)totals[row[side]]+=row[2]
  }
  assert.deepEqual(totals,rows.map(r=>r[4]))
 }
})
test('new Flash dates are distinct from newly appearing IDs',()=>{
 const state={library:'arcade',by:'platform',year:2007}
 assert.deepEqual(trace(pair,editions,state,'Flash'),{before:3266,after:3965,kept:3223,dated:473,added:248,movedIn:21,movedOut:10,absent:33,net:699})
 assert.equal(trace(pair,editions,{...state,year:2018},'HTML5').dated,162)
 assert.equal(trace(pair,editions,state,'Missing'),null)
})
test('shared year, publisher and platform filters classify both sides',()=>{
 for(const library of ['arcade','theatre','both']){
  const state={library,by:'publisher',year:2007,scope:'Flash'}
  const result=trace(pair,editions,state,'Newgrounds')
  const totals=editions.map(e=>e.entries.filter(r=>r.publisher==='Newgrounds'&&r.year===2007&&r.platform==='Flash'&&(library==='both'||r.library===library)).reduce((a,r)=>a+r.count,0))
  assert.deepEqual([result.before,result.after],totals)
 }
})
