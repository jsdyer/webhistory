import test from 'node:test';
import assert from 'node:assert/strict';
import {sameYear, arcadeYear} from '../web/game-years.mjs';

const index = {
  browserFirst:'1995-08', browserLast:'2026-11', edition:'2026-12-20',
  games:{2018:{Flash:1091, HTML5:1573}},
  pages:{2017:{date:'2017-12-15',kb:1794.79}, 2018:{date:'2018-12-15',kb:1847.98}}
};
test('unknown years are left empty and incomplete years stop at the last release month', () => {
  assert.deepEqual(sameYear(index,1994),{});
  assert.equal(sameYear(index,1995).month,'1995-12');
  assert.equal(sameYear(index,2007).compare,undefined);
  assert.equal(sameYear(index,2026).month,'2026-11');
  assert.equal(sameYear(index,2027).month,undefined);
  assert.equal(arcadeYear(index,1994),null);
});
test('year links point at the same release year and explicit source edition', () => {
  const pick = arcadeYear(index,2018);
  assert.equal(pick.HTML5-pick.Flash,482);
  assert.match(pick.href,/year=2018&library=arcade&edition=2026-12-20$/);
  assert.match(sameYear(index,2018).compare,/from=2017-12-15&to=2018-12-15/);
  assert.equal(sameYear(index,2017).compare,sameYear(index,2018).compare);
});
