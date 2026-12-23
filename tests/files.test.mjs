import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileModel,fileCsv} from '../web/vancouver-files.mjs';
const crawl = JSON.parse(readFileSync(new URL('../web/vancouver-crawl.json',import.meta.url)));
const model = fileModel(crawl);
const total = rows => rows.reduce((n,row)=>n+row.count,0);

test('all directed file pairs reconcile, with self-matches outside the flow diagram',()=>{
  assert.equal(model.pairs.length,225);
  assert.equal(total(model.cross),2732);
  assert.equal(total(model.pairs)-total(model.cross),2606);
  assert.deepEqual(model.cross[0],{from:4,to:2,count:1664});
  assert.equal(total(model.routes(4,'out')),1684);
  assert.equal(total(model.routes(2,'in')),2326);
  assert.deepEqual(model.routes(2,'in')[0],{from:4,to:2,peer:4,count:1664});
  assert.equal(model.routes(6,'out').length,0);
  assert.equal(model.routes(7,'out').length,0);
  assert.equal(total(model.routes(7,'in')),1);
});

test('groups count full files, even when segment numbers repeat',()=>{
  assert.deepEqual(model.groups.map(g=>g.members.length),[4,2,1,1,4,3]);
  const largest = model.groups.find(g=>g.group===5);
  assert.equal(largest.compressedBytes,2726794592);
  assert.equal(largest.records,9216);
  assert.equal(largest.pre2019,1641);
  const extended = fileModel({...crawl,files:[...crawl.files,{...crawl.files[0],file:16,group:7}]});
  assert.equal(extended.groups.length,7);
  assert.equal(extended.pairs.length,256);
  assert.equal(extended.groups.at(-1).records,15029);
});

test('CSV downloads include full link matrix and all group totals',()=>{
  const inventory = fileCsv(model,'inventory').trim().split('\r\n');
  assert.equal(inventory.length,16);
  assert.ok(inventory[1].startsWith('1,1,0,241693475,15029,1160,'));
  const links = fileCsv(model,'files').trim().split('\r\n');
  assert.equal(links.length,226);
  assert.ok(links.includes('4,2,1664'));
  assert.ok(links.includes('4,4,27'));
  assert.ok(links.includes('6,2,0'));
  const groups = fileCsv(model,'groups').trim().split('\r\n');
  assert.equal(groups.length,7);
  assert.ok(groups.includes('5,4,9216,2726794592,1687,1641'));
});
