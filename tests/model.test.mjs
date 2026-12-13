import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {selection,move,change,rateOk,transfer,duration,crossing,csv,nearest,line} from '../web/model.mjs';
const {metrics}=JSON.parse(readFileSync(new URL('../web/data.json',import.meta.url)));

test('desktop appears first and missing mobile values stay missing',()=>{
 const s=selection(metrics,{metric:'bytesTotal',from:'2010-11-15'});
 assert.deepEqual(s.first.values,[467.7,null]);
 assert.equal(change(null,15,'KB'),null);
 assert.equal(change(0,15,'KB'),null);
 assert.deepEqual(s.last.values,[2956.68,2617.4]);
 assert.equal(selection(metrics,{}).first.date,'2011-05-16');
});
test('request shares compare in points and permit zero',()=>{
 const s=selection(metrics,{metric:'pctHttps',field:'p25'});
 assert.equal(s.field,'percent');
 assert.deepEqual(change(0,8,'%'),{value:8,unit:'pp'});
 assert.equal(crossing(s.records,50,0).date,'2017-08-15');
 assert.equal(crossing(s.records,50,1).date,'2017-08-01');
 assert.equal(crossing(s.records,100,1),null);
 assert.equal(crossing([{values:[null,0]}],0,0),null);
});
test('transfer uses source KB and decimal kb/s, including the Slow Web handoff',()=>{
 assert.equal(rateOk(0),false);
 const t=transfer(100,51.2);
 assert.equal(t.bytes,102400);assert.equal(t.seconds,16);
 assert.equal(t.href,'https://coolcode.ca/slowweb/#transfer?amount=102400&units=B&my-line=51.2&minutes=1');
 assert.equal(transfer(null,51.2),null);
 assert.equal(transfer(100,Infinity),null);
 assert.equal(duration(61),'1 min 1 s');
});
test('new series and dates are discovered from configuration',()=>{
 const addition={rows:{'2018-02-01':[[0],null],'2020-01-02':[[10],[1]],'2025-10-16':[[12],[3]]},fields:['urls']};
 const s=selection({...metrics,extra:addition},{metric:'extra'});
 assert.equal(s.field,'urls');assert.equal(s.first.date,'2020-01-02');
 assert.equal(s.last.values[0],12);
 assert.equal(nearest(s.records,Date.parse('2020-01-01')),1);
 assert.equal(move(s,'to',0).from,'2018-02-01');
 assert.equal(move(s,'from',2).from,'2020-01-02');
});
test('links, bounds and exported rows respect the selected crawl window',()=>{
 const s=selection(metrics,{metric:'__proto__',field:'bad',from:'INVALID'});
 assert.equal(s.key,'bytesTotal');
 assert.equal(s.field,'p50');
 const t=selection(metrics,{metric:'bytesJs',field:'p90',from:'2026-10-01',to:'2026-11-01'});
 assert.equal(csv(t).trim().split('\r\n').length,3);
 assert.match(csv(t),/2026-11-01,bytesJs,p90,KB,2312.2,2137.87/);
});
test('absent client values split paths',()=>{
 assert.equal(line([{date:1,values:[1]},{date:2,values:[null]},{date:3,values:[0]}],0,x=>x,y=>y),'M1.00 1.00M3.00 0.00');
});
