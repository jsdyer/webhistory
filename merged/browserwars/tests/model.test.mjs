import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildIndex, status, example, parseLink, fragment, comparison, exportComparison, nearest, firstUse, selectedMonth, snapshot, exportSnapshot, changes} from '../web/model.mjs';

const raw = JSON.parse(readFileSync(new URL('../web/data/compat.json', import.meta.url)));
const db = buildIndex(raw);
test('default lesson and all examples round-trip, including disabling prefixes', () => {
  for (const row of db.examples) {
    const item=example(row);
    assert.deepEqual(parseLink(db,fragment(item)),item);
    assert.ok(db.releases.has(item.left) && db.releases.has(item.right));
    assert.ok(db.features[item.feature]);
  }
  assert.equal(fragment(example(db.examples[0])), '#left=firefox-3&right=ie-8&feature=border-radius&prefix=1');
  assert.deepEqual(parseLink(db, '#left=constructor&right=ie-10.0&feature=__proto__&prefix=false'), example(db.examples[0]));
});

test('standard form wins, fallback depends on prefix setting', () => {
  const s = (id,allow) => status(db,id,'border-radius',allow);
  assert.equal(s('firefox-3',false).kind,'disabled');
  assert.equal(s('firefox-3',true).rule.prefix,'-moz-');
  assert.equal(s('firefox-4',true).kind,'standard');
  assert.equal(s('ie-8',true).on,false);
  assert.equal(s('ie-9',false).on,true);
  assert.equal(firstUse(db,'firefox','border-radius',true).version,'1');
  assert.equal(firstUse(db,'firefox','border-radius',false).version,'4');
  assert.equal(firstUse(db,'ie','rotate',true),undefined);
});

test('removals stop at the named index, later introductions restore support',()=>{
  for (const [version, expected] of [['12.1','standard'],['15','prefixed'],['23','standard']]) {
    assert.equal(status(db,'opera-'+version,'transform',true).kind,expected);
  }
  assert.equal(status(db,'opera-15','transform',false).on,false);
});

test('an extra release and property participate without altering the starter data',()=>{
  const copy=structuredClone(raw);
  copy.browsers.firefox.versions.push(['500','2099-01-01',500]);
  copy.features.extra = structuredClone(raw.features['border-radius']);
  const extended=buildIndex(copy);
  const item={left:'firefox-500',right:'ie-8',feature:'extra',prefix:true};
  assert.deepEqual(parseLink(extended,fragment(item)),item);
  assert.equal(comparison(extended,item).length,Object.keys(raw.features).length+1);
  assert.equal(status(extended,item.left,item.feature,false).on,true);
  assert.equal(nearest(extended,'firefox',item.left).id,item.left);
  assert.equal(exportComparison(extended,item).trim().split('\n').length,1+2*Object.keys(copy.features).length);
});

test('every release can be combined with every featured property',()=>{
  for (const [id,r] of db.releases) {
    assert.ok(Number.isFinite(Date.parse(r.date)));
    for (const feature of Object.keys(db.features)) {
      const a = status(db,id,feature,true);
      const b = status(db,id,feature,false);
      assert.equal(b.on, a.kind === 'standard');
      if (a.on) assert.ok(a.rule);
    }
  }
});

test('month links preserve the selected pair, allow only valid months and round-trip a timeline view', () => {
  const pair = example(db.examples[0]);
  const history = {...pair,month:'2013-07',view:'history'};
  assert.deepEqual(parseLink(db,fragment(history)),history);
  assert.equal(selectedMonth(db,pair),'2009-03');
  for (const month of ['1995-07','2000-00','2000-13','2008-3','2027-01','__proto__']) {
    assert.deepEqual(parseLink(db,'#month='+month+'&view=history'),pair);
    assert.throws(()=>snapshot(db,{...pair,month}),RangeError);
  }
  assert.deepEqual(parseLink(db,'#month=1995-08&view=anything'),{...pair,month:'1995-08'});
});

test('the first and final months exclude future releases and bound a partial edition', () => {
  const item = example(db.examples[0]);
  const first = snapshot(db,{...item,month:db.months[0]});
  assert.equal(first.available,1);
  assert.equal(first.rows.find(r=>r.family==='ie').release.id,'ie-1');
  assert.equal(first.rows.find(r=>r.family==='firefox').results,undefined);
  assert.equal(first.through,'1995-08-31');
  const end = snapshot(db,{...item,month:db.months.at(-1)});
  assert.equal(end.through,db.edition);
  assert.equal(end.rows.find(r=>r.family==='ie').release.id,'ie-11');
  assert.equal(snapshot(db,{...item,month:'2000-02'}).through,'2000-02-29');
});

test('month totals, CSV and prefix switch refer to the same dates and properties', () => {
  const item = {...example(db.examples[0]),month:'2008-12'};
  const at = snapshot(db,item);
  assert.equal(at.available,5);
  assert.equal(at.supported,3);
  const plain = snapshot(db,{...item,prefix:false});
  assert.equal(plain.supported,0);
  assert.equal(plain.rows.find(r=>r.family==='chrome').results['border-radius'].kind,'disabled');
  assert.equal(plain.rows.find(r=>r.family==='ie').release.version,'7');
  for (const r of at.rows.filter(r=>r.release)) {
    assert.equal(Object.values(r.counts).reduce((a,b)=>a+b),at.properties);
    assert.equal(Object.values(r.results).filter(x=>x.on).length,r.total);
    assert.ok(r.release.date<=at.through);
  }
  const csv = exportSnapshot(db,item);
  assert.equal(csv.trim().split('\n').length,1+at.available * at.properties);
  assert.match(csv,/"2008-12-31","Chrome","1","2008-12-11","border-radius","true","prefixed","-webkit-border-radius"/);
  assert.doesNotMatch(csv,/"Edge"/);
});

test('change jumps capture regressions and combine changes from the same month', () => {
  const events = changes(db,'transform',false);
  const regression = events.findIndex(m=>m.month==='2013-07');
  assert.ok(regression>0);
  const row = events[regression].transitions.find(t=>t.release.id==='opera-15');
  assert.equal(row.before,'standard');
  assert.equal(row.after,'disabled');
  assert.equal(events[regression+1].month,'2014-07');
  const returned = events[regression+1].transitions.map(t=>t.release.id);
  assert.ok(returned.includes('opera-23') && returned.includes('chrome-36'));
  assert.equal(changes(db,'transform',true)[regression].transitions[0].after,'prefixed');
});

test('month order follows dates, resolving ties by index and skipping intermediate changes', () => {
  const extra = structuredClone(raw);
  extra.edition = '2027-01-20';
  extra.browsers.firefox.versions.push(['700','2027-01-08',700],['500','2027-01-09',500],['600','2027-01-09',600]);
  extra.features.sample = structuredClone(extra.features.scale);
  extra.features.sample.support.firefox = [{from:'700',until:null,prefix:''}];
  const copy = buildIndex(extra);
  const item = {...example(db.examples[0]),month:'2027-01',feature:'sample'};
  const rows = snapshot(copy,item);
  assert.equal(rows.properties,Object.keys(raw.features).length+1);
  assert.equal(rows.rows.find(r=>r.family==='firefox').release.id,'firefox-600');
  assert.ok(!changes(copy,'sample',true).some(e=>e.month==='2027-01'));
  assert.equal(rows.through,extra.edition);
});
