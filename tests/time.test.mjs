import {test} from 'node:test';
import assert from 'node:assert/strict';
import data from '../web/vancouver-crawl.json' with {type:'json'};
import {hourlySeries,peakWindow,hourlyCSV} from '../web/vancouver-time.mjs';

const series = hourlySeries(data);

test('the hour series covers all responses and revisits exactly once',()=>{
  assert.equal(series.total,54007);
  assert.equal(series.hours.length,73);
  assert.equal(series.hours.at(-1).utc,'2019-01-05T20');
  const reversed = Object.fromEntries(Object.entries(data.responsesAndRevisitsByHourUTC).reverse());
  assert.deepEqual(hourlySeries({...data,responsesAndRevisitsByHourUTC:reversed}),series);
});

test('hourly peaks use contiguous periods and the first tied maximum',()=>{
  assert.deepEqual(peakWindow(series,1),{first:53,count:6021});
  assert.deepEqual(peakWindow(series,6),{first:57,count:23446});
  assert.deepEqual(peakWindow(series,12),{first:52,count:37859});
  assert.deepEqual(peakWindow({hours:[0,1,2],sums:[0,2,5,7]},2),{first:0,count:5});
  assert.deepEqual(peakWindow(series,73),{first:0,count:54007});
  assert.throws(()=>peakWindow(series,74));
});

test('gaps and bad hourly totals fail validation',()=>{
  const records = {...data.responsesAndRevisitsByHourUTC};
  delete records['2019-01-04T02'];
  assert.throws(()=>hourlySeries({...data,responsesAndRevisitsByHourUTC:records}),/Missing/);
  assert.throws(()=>hourlySeries({...data,responsesAndRevisitsWithoutHour:1}),/totals/);
});

test('hourly export includes both clocks and the exact count',()=>{
  const rows = hourlyCSV(series).trim().split('\r\n');
  assert.equal(rows.length,74);
  assert.equal(rows[54],'2019-01-05T01:00:00Z,4 Jan 2019 17:00,6021');
});
