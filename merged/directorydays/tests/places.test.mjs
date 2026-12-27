import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {places,rank,stateFor,fragment} from '../web/places-model.mjs'

const read = name=>JSON.parse(readFileSync(new URL('../web/data/'+name+'.json',import.meta.url)))
const data=read('localities'),cfg=read('guide').places
const rows=places(data),defaults=stateFor('',rows,cfg)

test('all place totals agree with the broader edition and every branch target exists',()=>{
 const directory=read('directory')
 const tree=new Map(directory.rows.map(row=>[row[0],row]))
 assert.equal(data.date,directory.date)
 assert.equal(new Set(rows.map(r=>r.id)).size,2471)
 const parents=new Set(rows.map(r=>r.base))
 assert.equal(parents.size,13)
 const sum=rows.reduce((n,r)=>n+r.listings.total,0)
 assert.equal(sum,52259)
 assert.equal(sum+data.unassigned,[...parents].reduce((n,path)=>n+tree.get(path)[2],0))
 for(const r of rows){
  assert.ok(tree.has(r.branch||r.base))
  if(r.branch){
   const folder=tree.get(r.branch)
   assert.deepEqual(r.listings,{total:folder[2],ca:folder[9],com:folder[6]})
   assert.equal(r.hosts.total,folder[4])
  }
  for(const key of ['ca','com','total'])assert.ok(r.hosts[key]<=r.listings[key])
  for(const {total,ca,com} of [r.hosts,r.listings])assert.ok(ca+com<=total&&total>0)
  assert.equal(!!r.repeat,r.hosts.total<r.listings.total)
 }
 for(const id of cfg.examples)assert.ok(rows.some(r=>r.id===id))
})

test('counts switch the leader in three folders with at least 100 listings',()=>{
 const sorted=rank(rows,defaults)
 assert.equal(sorted.length,75)
 assert.equal(sorted[0].id,'New_Brunswick/Fredericton')
 assert.deepEqual(sorted[0].listings,{total:126,ca:68,com:54})
 const r=defaults.selected
 assert.equal(r.name,'Brantford')
 assert.deepEqual(r.listings,{total:276,ca:129,com:128})
 assert.deepEqual(r.hosts,{total:242,ca:99,com:125})
 assert.deepEqual([r.repeat,r.copies],['granderie.ca',13])
 const flips={...defaults,flips:true}
 assert.deepEqual(rank(rows,flips).map(r=>r.name),['Regina','Brantford','Sudbury'])
 assert.deepEqual(rank(rows,{...flips,unit:'hosts'}).map(r=>r.name),['Sudbury','Regina','Brantford'])
})

test('accents, punctuation, region and shareable filters round trip',()=>{
 const state=stateFor('#place=New_Brunswick/Cap-Pel%C3%A9&min=1&province=New_Brunswick&name=cap+pele&sort=com&unit=hosts',rows,cfg)
 assert.deepEqual(rank(rows,state).map(r=>r.name),['Cap-Pelé'])
 assert.deepEqual(stateFor(fragment(state,cfg),rows,cfg),state)
 assert.equal(fragment(defaults,cfg),'#place=Ontario/Brantford')
 assert.deepEqual(stateFor('#place=unknown&province=fake&sort=bad&unit=nothing&min=-10',rows,cfg),defaults)
})

test('new place, exact shares, denominator tie-break, count sort and no matches',()=>{
 const extra=places({root:'',rows:[['Other','B',10001,5001,5000,10001,5001,5000],['Other','A',10000,5000,4999,10000,5000,4999],['Other','C',20000,10000,9000,20000,10000,9000]]})
 assert.deepEqual(rank(extra,defaults).map(r=>r.name),['B','C','A'])
 assert.deepEqual(rank(extra,{...defaults,metric:'total'}).map(r=>r.name),['C','B','A'])
 assert.equal(rank(extra,{...defaults,query:'unlisted'}).length,0)
})
