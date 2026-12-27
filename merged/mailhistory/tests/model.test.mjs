import test from 'node:test'
import assert from 'node:assert/strict'
import {desktopBytes,messageBytes,photoFit,available,capacity,encodedBytes,evaluate,amount,select} from '../web/model.mjs'
test('decimal capacity and shared reserve',()=>{
 assert.equal(capacity(2,50),40)
 assert.equal(capacity(1000,50),20000)
 assert.equal(capacity(1,300),3)
 assert.equal(capacity(0,300),0)
 assert.equal(available({shared:true,mb:15000},7),8000)
 assert.equal(available({shared:true,mb:15000},16),null)
 assert.equal(available({shared:false,mb:15000},16),15000)
 assert.equal(amount('',0,15),null)
})
test('attachment and total message thresholds',()=>{
 const a={unit:'MiB',amount:10,scope:'Attachment'}
 const b={unit:'MB',amount:10,scope:'Whole incoming message'}
 assert.equal(encodedBytes(4),8)
 assert.equal(evaluate(a,10485760,true),'At limit')
 assert.equal(evaluate(a,10485761,true),'Over limit')
 assert.equal(evaluate(b,9000000,false),'Below limit')
 assert.equal(evaluate(b,9000000,true),'Over limit')
})
test('new provider can be found in notes and filtered by tier',()=>{
 const row={provider:'Example',tier:'Paid',note:'Expanded plan'}
 assert.deepEqual(select([row],'expand','Example','Paid'),[row])
 assert.deepEqual(select([row],'expand','Example','Free'),[])
})
test('MIME padding, wrapping, and non-file content',()=>{
  assert.equal(messageBytes(1).total,4)
  assert.equal(messageBytes(57).total,76)
  assert.equal(messageBytes(58).total,82)
  assert.equal(messageBytes(114,2000).total,2154)
  const r={unit:'MB',amount:50,scope:'Whole incoming message'}
  assert.equal(evaluate(r,37000000,true),'Over limit')
  assert.equal(evaluate(r,37000000,false),'Below limit')
  assert.equal(evaluate(r,1,true,49999996),'At limit')
  assert.equal(evaluate({...r,scope:'Attachment'},1,true,50000000),'Below limit')
})
test('roll of separate emails, including full and empty inboxes',()=>{
  const m=messageBytes(250000,2000)
  assert.equal(m.total,344106)
  assert.equal(photoFit(3,m.total,24).count,8)
  assert.equal(photoFit(2,m.total,24).count,5)
  assert.equal(photoFit(25,m.total,24).count,24)
  assert.equal(photoFit(null,m.total,24),null)
  assert.deepEqual(photoFit(0,5,10),{count:0,remaining:0,shortage:50})
  assert.deepEqual(photoFit(1,250000,4),{count:4,remaining:0,shortage:0})
})

test('chart links use the desktop median, omit missing rows and convert 1,024-byte KB',()=>{
 const metrics={bytesTotal:{fields:['p90','p50'],rows:{
   '2015-03-15':[[3000,1246.5],[2100,927]],
   '2017-01-01':[null,[2800,930]]
 }}}
 assert.equal(desktopBytes(metrics,'2015-03-15'),1276416)
 assert.equal(desktopBytes(metrics,'2017-01-01'),null)
 assert.equal(desktopBytes(metrics,'2015-03-16'),null)
 assert.equal(desktopBytes(metrics,'constructor'),null)
 assert.equal(desktopBytes(undefined,'2026-11-01'),null)
})
