import {test} from 'node:test';
import assert from 'node:assert/strict';
import counts from '../web/vancouver.json' with {type:'json'};
import {summarize,windowCounts,share,exportView} from '../web/vancouver-model.mjs';

const file = summarize(counts);

test('the segment has distinct record and revisit denominators',()=>{
  assert.equal(file.allRecords,15029);
  assert.equal(file.total,1458);
  assert.equal(file.dates.length,15);
  assert.deepEqual(file.years,[['2017',602],['2018',558],['2019',298]]);
  assert.deepEqual(file.leading,[['2017-04-20',506],['2018-07-11',386]]);
  assert.equal(file.leadingCount,892);
  assert.equal(share(file.leadingCount,file.total),'61.2%');
});

test('reference windows cover dates, regardless of input order',()=>{
  assert.deepEqual(windowCounts(file,'2019'),{inside:298,outside:1160,percent:'20.4%'});
  assert.deepEqual(windowCounts(file,'2018'),{inside:856,outside:602,percent:'58.7%'});
  assert.deepEqual(windowCounts(file,'2017'),{inside:1458,outside:0,percent:'100.0%'});
  const addition = summarize({recordTypes:{revisit:7},revisitDates:{'2020-02-29':1,'2018-12-31':2,'2019-02-01':4}});
  assert.equal(windowCounts(addition,'2019').inside,5);
  assert.equal(addition.leadingCount,6);
  assert.deepEqual(addition.years,[['2018',2],['2019',4],['2020',1]]);
});

test('reject inconsistent totals and invalid counts or days',()=>{
  assert.throws(()=>summarize({...counts,recordTypes:{revisit:1457}}));
  for(const revisitDates of [{'2018-02-29':1},{'2019-01-02':-1},{'invalid':1},{'2019-01-02':1.5}]) {
    assert.throws(()=>summarize({recordTypes:{revisit:Object.values(revisitDates)[0]},revisitDates}));
  }
});

test('CSV reconciliation for each full view, including rare record types',()=>{
  for (const key of ['records','dates','years']) {
    const total = key==='records' ? 15029 : 1458;
    const rows = exportView(file,key).trim().split('\r\n').slice(1).map(row=>row.split(','));
    assert.deepEqual(rows.map(([date,n])=>[date,+n]),file[key]);
    for (const [,n,d,p] of rows) {
      assert.equal(+d,total);
      assert.equal(p,(100*n/total).toFixed(3));
      assert.ok(+p>0);
    }
  }
});

import crawl from '../web/vancouver-crawl.json' with {type:'json'};
import {formats} from '../web/vancouver-formats.mjs';

test('full edition windows, age bands and dates have the same revisit denominator',()=>{
  const all=summarize(crawl);
  assert.deepEqual(all.years,[['2017',20082],['2018',10334],['2019',5338]]);
  assert.deepEqual(all.leading,[['2017-04-20',11033],['2017-04-21',6447]]);
  assert.equal(share(all.leadingCount,all.total),'48.9%');
  assert.deepEqual(windowCounts(all,'2019'),{inside:5338,outside:30416,percent:'14.9%'});
  assert.equal(windowCounts(all,'2018').inside,15672);
  assert.equal(all.ages.length,6);
  assert.match(exportView(all,'ages'),/8 to 30,0,35754,0.000/);
  assert.throws(()=>summarize({...crawl,revisitAgeDays:{sameDay:1}}));
});

test('response sizes count complete blocks, separate from compressed file sizes',()=>{
  const {rows,total,bytes}=formats(crawl);
  assert.equal(bytes,8462451481);
  assert.equal(total,18253);
  assert.equal(rows.length,10);
  const pdf=rows.find(r=>r.key==='pdf');
  assert.equal(share(pdf.length,bytes),'72.4%');
  assert.equal(share(pdf.count,total),'22.1%');
  assert.ok(rows.find(r=>r.key==='video').length>rows.find(r=>r.key==='html').length);
  assert.throws(()=>formats({...crawl,responseFormats:{html:123}}));
  assert.throws(()=>formats({...crawl,responseBlockBytesByFormat:{}}));
});
