import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {browserMonth,pageMonth} from '../web/eras.mjs';
import * as browserModel from '../merged/browserwars/web/model.mjs';
const {buildIndex, parseLink} = browserModel;

const load = path => JSON.parse(readFileSync(new URL(path,import.meta.url)));
const db = buildIndex(load('../merged/browserwars/web/data/compat.json'));
const weights = load('../web/data.json').metrics.bytesTotal;
test('the standard CSS comparison opens the same month and a contrasting pair', () => {
  const v = browserMonth(db,'2013-07-01','transform',128,browserModel);
  assert.equal(v.supported,2);
  assert.equal(v.available,5);
  const state = parseLink(db,'#'+v.href.split('#')[1]);
  assert.equal(state.month,'2013-07');
  assert.equal(state.feature,'transform');
  assert.equal(state.prefix,false);
  assert.notEqual(state.left,state.right);
  assert.equal(browserMonth(db,'1920-05-05','transform',53.2,browserModel),null);
});
test('last desktop median within a month, including a new record and absent samples', () => {
  const series = {fields:['p50'],rows:{'2022-02-01':[[200]],'2022-02-15':[[300]],
    '2022-02-20':[null,[500]],'2022-03-01':[[120]]}};
  const view = pageMonth(series,'2022-02','0','opacity');
  assert.equal(view.kb,300);
  assert.equal(view.speed,53.2);
  assert.equal(view.date,'2022-02-15');
  assert.match(view.href,/css=opacity/);
  assert.equal(pageMonth(series,'2021-01','56').date,undefined);
  assert.match(pageMonth(series,'2022-03','56').href,/from=2022-02-01&to=2022-03-01/);
  assert.equal(pageMonth(weights,'2004-01').date, undefined);
  assert.equal(pageMonth(weights,'2013-07','128').kb,921.65);
});
