import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {hostname,organize,bucket,matching,csvCell} from '../web/model.mjs'
const data=JSON.parse(fs.readFileSync('web/data/directory.json'))
test('exact host search normalizes safely',()=>{
 assert.equal(hostname('https://WWW.Example.org/path/'),'example.org')
 assert.equal(hostname('abc.example.org'),'abc.example.org')
 for(const q of ['a','<div>','http://name:password@example.org','javascript:foo','127.0.0.1'])assert.equal(hostname(q),null)
 assert.equal(csvCell('=x'),'"\'=x"')
})
test('archive totals, checked samples and ending counts',()=>{
 const t=organize(data.rows),root=t.byPath.get('')
 assert.equal(root.links,3789421)
 assert.equal(root.hosts,2686752)
 for(const n of t.nodes){
  assert.equal(n.suffix.reduce((a,b)=>a+b,0),n.links)
  assert.ok(n.hosts<=n.links&&n.ranked<=n.hosts&&n.ranked<=n.linked&&n.linked<=n.links)
 }
 for(const [host,count]of [['angelfire.com',23347],['winamp.com',6],['tucows.com',4]]){
  const key=String(bucket(host,data.shards)).padStart(2,'0')
  const rows=JSON.parse(gunzipSync(fs.readFileSync('web/data/hosts-'+key+'.bin')))
  assert.equal(rows[host][0],count)
 }
})
test('new branches and arbitrary topic words',()=>{
 const t=organize([['',1,3],['Art',1,2],['Art/Air_Brush',1,1],['Testing',1,0]])
 assert.equal(matching(t,t.nodes[0],'','links').length,1)
 assert.equal(matching(t,t.nodes[0],'brush air','alpha')[0].id,2)
})
