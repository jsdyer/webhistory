import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildIndex, snapshot} from '../web/model.mjs';
import {available,rounds,packButton,unpackButton,grade,firstMatch} from '../web/button-model.mjs';

const raw=JSON.parse(readFileSync(new URL('../web/data/compat.json', import.meta.url)));
const db=buildIndex(raw);

test('featured designs reproduce both, either and neither, including the Opera reversal',()=>{
  assert.deepEqual(available(db),rounds);
  assert.deepEqual(rounds.map(r=>grade(db,r).answer),['left','neither','right','left','both','right']);
  const [a,b]=grade(db,rounds[0]).sides;
  assert.deepEqual(a.matched,['text-shadow']);
  assert.deepEqual(b.matched,[]);
  assert.equal(a.release.date.slice(0,4),'2003');
  assert.equal(b.release.date.slice(0,4),'2011');
  assert.deepEqual(firstMatch(db,rounds[0]),{month:'2012-10',ids:['ie-10','safari-6']});
  const opera=rounds.find(r=>r.id==='spin');
  assert.equal(grade(db,{...opera,prefix:true}).answer,'both');
  assert.deepEqual(firstMatch(db,opera),{month:'2012-11',ids:['opera-12.1']});
});

test('the month prediction agrees with the time machine including three combined properties',()=>{
  const item={...rounds[0],id:'custom',props:['text-shadow','transform','border-radius']};
  for(const prefix of [true,false]){
    const when=firstMatch(db,{...item,prefix});
    assert.equal(when.month,prefix?'2012-10':'2015-09');
    const rows=snapshot(db,{...item,month:when.month,prefix,feature:'transform'}).rows.filter(r=>['safari','ie'].includes(r.family));
    assert.deepEqual(rows.map(r=>r.release.id).sort(),when.ids.slice().sort());
    assert.ok(rows.every(row=>item.props.every(prop=>row.results[prop].on)));
    const previous=db.months[db.months.indexOf(when.month)-1];
    assert.ok(snapshot(db,{...item,month:previous,prefix,feature:'transform'}).rows.some(r=>
      ['safari','ie'].includes(r.family) && !r.results[prefix?'text-shadow':'transform'].on));
  }
});

test('custom browser versions and all preset links round trip and keep answers optional',()=>{
  const custom={id:'custom',left:'firefox-16',right:'chrome-22',props:['transform','box-shadow'],prefix:false};
  for(const item of [...rounds,custom])for(const answered of [true,false]){
    assert.deepEqual(unpackButton(db,packButton(item,answered)),{item,answered,missing:false});
  }
  assert.equal(grade(db,custom).answer,'left');
  assert.equal(grade(db,{...custom,prefix:true}).answer,'both');
  assert.equal(packButton(rounds[0],true),'#button=shadow&view=answer');
});

test('missing releases, unsupported styles and ambiguous pairs cannot reveal another result',()=>{
  const custom=packButton({...rounds[0],id:'custom'},true);
  for(const link of ['#button=missing&view=answer',custom+'&button=shadow',custom+'&a=ie-9',custom.replace('text-shadow','constructor'),
    custom.replace('text-shadow','text-shadow,text-shadow'),custom.replace('ie-9','safari-1.1'),custom.replace('ie-9','nope')]){
    assert.deepEqual(unpackButton(db,link),{item:rounds[0],answered:false,missing:true});
  }
  const db2=buildIndex(raw);
  db2.releases.delete('safari-1.1');
  assert.equal(available(db2)[0].id,'round');
  assert.equal(unpackButton(db2,'#button=shadow&view=answer').answered,false);
  const vintage={...db,edition:'2010-01-01'};
  assert.equal(firstMatch(vintage,rounds[0]),null);
});
